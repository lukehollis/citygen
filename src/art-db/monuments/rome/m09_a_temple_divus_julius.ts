// Rome Hero Monument Shard m09 — Forum Romanum Imperial Cult & Signis Receptis Triumphal Arches
// Bespoke Tiny Glade 3D blueprints for:
// 1. `a-temple-divus-julius` — Temple of the Deified Julius Caesar (Aedes Divi Iulii, 29 BCE)
// 2. `a-arch-augustus` — Arch of Augustus / Parthian Arch (Arcus Augusti, 19 BCE)
// 3. `a-arch-tiberius` — Arch of Tiberius (Arcus Tiberii, 16 CE)
// 4. `a-arch-septimius-severus` — Arch of Septimius Severus (Arcus Septimii Severi, 203 CE)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * Adds alternating long-and-short Tiny Glade ashlar corner quoins on the four vertical edges
 * of a rectangular pier or wall block without occluding central arch openings.
 */
function addCornerQuoins(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  w: number,
  d: number,
  h: number,
  quoinColor: string
): void {
  if (h < 1.8 || w < 1.2 || d < 1.2) return;
  const courseH = Math.max(0.46, Math.min(0.64, h / 12));
  const nCourses = Math.max(2, Math.min(18, Math.floor((h - 0.16) / courseH)));
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      for (let cIdx = 0; cIdx < nCourses; cIdx++) {
        const longU = cIdx % 2 === 0;
        const qw = Math.min(w * 0.28, longU ? 0.52 : 0.34);
        const qd = Math.min(d * 0.28, longU ? 0.34 : 0.52);
        const lu = u + su * (w / 2 - qw / 2 + 0.03);
        const lv = v + sv * (d / 2 - qd / 2 + 0.03);
        const qc = shade(quoinColor, 0.94 + ((cIdx * 5 + su + sv + 4) % 5) * 0.022);
        k.box(
          lu,
          lv,
          y + 0.08 + cIdx * courseH,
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
}

/**
 * Adds a projecting sculpted keystone console and Victory spandrel medallions on both `+v` and `-v`
 * facades of a triumphal archway centered at `(u, 0)`.
 */
function addArchwaySculpture(
  k: TgCityKit,
  u: number,
  pierDepth: number,
  baseY: number,
  archW: number,
  springH: number,
  marble: string,
  accentColor: string
): void {
  const crownY = baseY + springH + archW * 0.5;
  const keyH = Math.max(0.42, archW * 0.16);
  const keyW = Math.max(0.32, archW * 0.11);
  for (const sv of [-1, 1]) {
    const faceV = sv * (pierDepth / 2 + 0.07);
    // Stepped keystone console & divinity relief bust
    k.box(
      u,
      faceV,
      crownY - keyH * 0.35,
      keyW * 0.82,
      0.16,
      keyH * 0.55,
      shade(marble, 1.03),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    k.box(
      u,
      faceV + sv * 0.03,
      crownY + keyH * 0.15,
      keyW * 1.12,
      0.2,
      keyH * 0.5,
      shade(marble, 1.06),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    // Extrados archivolt molding bar above crown
    k.box(
      u,
      faceV - sv * 0.02,
      crownY - 0.08,
      archW * 0.52,
      0.12,
      0.16,
      shade(marble, 0.95),
      undefined,
      undefined,
      0,
      true
    );
    // Winged Victory spandrel reliefs flanking the arch haunches
    for (const su of [-1, 1]) {
      const spU = u + su * archW * 0.38;
      const spY = baseY + springH + archW * 0.24;
      k.box(
        spU,
        faceV,
        spY,
        Math.max(0.28, archW * 0.14),
        0.14,
        Math.max(0.34, archW * 0.16),
        accentColor,
        undefined,
        undefined,
        0,
        true
      );
    }
  }
}

/**
 * Sculpts a Roman gilt-bronze legionary aquila standard (*signum militare*) with phalerae discs
 * and spread-winged eagle finial (for the *signis receptis* arches of Augustus and Tiberius).
 */
function addAquilaStandard(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  totalH: number
): void {
  const h = Math.max(1.4, totalH);
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  // Standard shaft
  k.cyl(u, v, y, 0.055, h * 0.86, bronze, 6, 0.045, undefined, undefined, true);
  // Phalerae honor medallions along shaft
  for (let i = 0; i < 3; i++) {
    const py = y + h * (0.28 + i * 0.16);
    k.cyl(u, v, py, 0.13, 0.08, gilt, 8, undefined, undefined, undefined, true);
  }
  // Crossbar vexillum tabula
  k.box(
    u,
    v,
    y + h * 0.74,
    0.52,
    0.09,
    0.1,
    gilt,
    undefined,
    undefined,
    0,
    true
  );
  // Perched legionary eagle (*aquila*) with raised wings
  k.cyl(u, v, y + h * 0.84, 0.11, h * 0.12, gilt, 7, 0.08, undefined, undefined, true);
  k.box(
    u,
    v,
    y + h * 0.89,
    0.58,
    0.12,
    h * 0.08,
    shade(gilt, 1.06),
    undefined,
    undefined,
    0,
    true
  );
}

/**
 * Sculpts a captured bronze warship prow (*rostrum*) projecting along `+u` for the Rostra ad Divi Iulii.
 */
function addActiumShipRam(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  prowLen: number,
  color: string
): void {
  const len = Math.max(0.45, prowLen);
  // Timber-and-bronze mounting socket
  k.box(
    u + len * 0.22,
    v,
    y,
    len * 0.44,
    0.34,
    0.42,
    TG_ROMAN_PALETTE.agedBronze,
    undefined,
    undefined,
    0,
    true
  );
  // Tapered bronze triple-fin ram beak
  k.frustum(
    u + len * 0.62,
    v,
    y + 0.05,
    len * 0.56,
    0.28,
    0.32,
    len * 0.28,
    0.12,
    color,
    undefined,
    0,
    true
  );
  // Horizontal ramming blades
  k.box(
    u + len * 0.72,
    v,
    y + 0.18,
    len * 0.48,
    0.32,
    0.07,
    shade(color, 1.08),
    undefined,
    undefined,
    0,
    true
  );
}

// ---------------------------------------------------------------------------------------------------
// 1. Temple of the Deified Julius Caesar (Aedes Divi Iulii, dedicated 18 August 29 BCE)
// ---------------------------------------------------------------------------------------------------

function buildTempleDivusJulius(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const safeL = Math.max(12, L);
  const safeW = Math.max(10, W);
  const safeH = Math.max(9, H);

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const roofBase = k.pickKilnTile();

  // --- A. Grounded Travertine Precinct Plinth (within [-L/2, +L/2] x [-W/2, +W/2]) ---
  const socleH = safeH * 0.042;
  k.box(
    0,
    0,
    y,
    safeL * 0.96,
    safeW * 0.94,
    socleH,
    shade(travertine, 0.94),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // --- B. Front Lower Podium: Rostra ad Divi Iulii + Semicircular Cremation Altar Exedra ---
  // Dedicated by Octavian with bronze prows captured at Actium (31 BCE) and a semicircular niche
  // framing the circular cremation altar on the spot where Caesar's body was burned in 44 BCE.
  const rostraH = safeH * 0.165;
  const rostraTopY = y + socleH + rostraH;
  const rostraBackU = safeL * 0.12;
  const rostraFrontU = safeL * 0.455;
  const rostraW = safeW * 0.88;
  const nicheRx = Math.max(1.6, safeL * 0.135);
  const nicheRz = Math.max(1.8, safeW * 0.185);
  const nicheWallTh = Math.max(0.55, nicheRx * 0.28);

  // Solid rear deck of the Rostra behind the semicircular altar exedra
  const rearDeckStartU = rostraBackU;
  const rearDeckEndU = rostraFrontU - nicheRx;
  const rearDeckL = Math.max(0.8, rearDeckEndU - rearDeckStartU);
  k.box(
    (rearDeckStartU + rearDeckEndU) * 0.5,
    0,
    y + socleH,
    rearDeckL,
    rostraW,
    rostraH * 0.86,
    tufa,
    TG_SURF.grandAshlar
  );
  k.box(
    (rearDeckStartU + rearDeckEndU) * 0.5,
    0,
    y + socleH + rostraH * 0.86,
    rearDeckL + 0.25,
    rostraW + 0.3,
    rostraH * 0.14,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Left and right projecting Rostra wings flanking the central semicircular altar hemicycle
  const wingSpanV = Math.max(1.2, (rostraW - nicheRz * 2) * 0.5);
  const wingLenU = Math.max(1.0, nicheRx);
  const wingCenterU = rostraFrontU - wingLenU * 0.5;
  for (const sv of [-1, 1]) {
    const wingV = sv * (nicheRz + wingSpanV * 0.5);
    k.box(
      wingCenterU,
      wingV,
      y + socleH,
      wingLenU,
      wingSpanV,
      rostraH * 0.86,
      travertine,
      TG_SURF.grandAshlar
    );
    addCornerQuoins(
      k,
      wingCenterU,
      wingV,
      y + socleH,
      wingLenU,
      wingSpanV,
      rostraH * 0.86,
      marble
    );
    k.box(
      wingCenterU,
      wingV,
      y + socleH + rostraH * 0.86,
      wingLenU + 0.28,
      wingSpanV + 0.28,
      rostraH * 0.14,
      shade(marble, 0.99),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );

    // Two tiers of Actium bronze warship beaks (*rostra*) projecting along +u
    const nRams = Math.max(2, Math.min(4, Math.round(wingSpanV / 1.9)));
    const prowLen = Math.min(0.95, safeL * 0.032);
    for (let rIdx = 0; rIdx < nRams; rIdx++) {
      const t = nRams === 1 ? 0.5 : (rIdx + 0.5) / nRams;
      const rv = wingV - wingSpanV * 0.38 + t * wingSpanV * 0.76;
      addActiumShipRam(
        k,
        rostraFrontU,
        rv,
        y + socleH + rostraH * 0.28,
        prowLen,
        TG_ROMAN_PALETTE.agedBronze
      );
      if (rIdx % 2 === 0) {
        addActiumShipRam(
          k,
          rostraFrontU,
          rv,
          y + socleH + rostraH * 0.58,
          prowLen * 0.88,
          TG_ROMAN_PALETTE.giltBronze
        );
      }
    }

    // Marble balustrade (*plutei*) & orator statues atop the outer Rostra Julia wings
    k.box(
      wingCenterU,
      sv * (rostraW * 0.5 - 0.18),
      rostraTopY,
      wingLenU * 0.86,
      0.26,
      0.88,
      marble,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    k.statue(
      rostraFrontU - 0.85,
      wingV,
      rostraTopY,
      Math.min(2.3, safeH * 0.13),
      sv > 0 ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.agedBronze,
      false,
      true
    );

    // Lateral flank stairs ascending onto the Rostra ad Divi Iulii (as excavated on N & S flanks)
    const latSteps = 6;
    const latStairLen = Math.min(3.2, rearDeckL * 0.78);
    const latStairW = Math.min(1.35, (safeW * 0.94 - rostraW) * 0.48 + 0.65);
    for (let sIdx = 0; sIdx < latSteps; sIdx++) {
      const sh = (rostraH * (sIdx + 1)) / Math.max(1, latSteps);
      const run = latStairLen * (1 - sIdx / Math.max(1, latSteps));
      k.box(
        rostraBackU + latStairLen - run * 0.5,
        sv * (rostraW * 0.5 + latStairW * 0.38),
        y + socleH,
        run,
        latStairW,
        sh,
        shade(marble, 0.97),
        undefined,
        TG_SURF.marblePaving
      );
    }
  }

  // Semicircular curved ashlar exedra wall framing Caesar's cremation altar (opens toward +u)
  k.ring(
    rostraFrontU,
    0,
    y + socleH,
    nicheRx + nicheWallTh * 0.45,
    nicheRz + nicheWallTh * 0.35,
    nicheWallTh,
    rostraH,
    shade(travertine, 0.97),
    {
      a0: Math.PI * 0.5,
      a1: Math.PI * 1.5,
      seg: 24,
      surf: TG_SURF.grandAshlar,
      top: TG_SURF.marblePaving,
    }
  );

  // Semicircular marble pavement inside the altar niche + the Round Altar of Caesar's Cremation
  const altarU = rostraFrontU - nicheRx * 0.48;
  const altarR = Math.min(1.15, nicheRx * 0.3);
  k.cyl(
    altarU,
    0,
    y + socleH,
    altarR * 1.38,
    0.22,
    travertine,
    18,
    undefined,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.cyl(
    altarU,
    0,
    y + socleH + 0.22,
    altarR,
    Math.min(1.25, rostraH * 0.44),
    tufa,
    18,
    altarR * 0.95,
    TG_SURF.rusticAshlar,
    TG_SURF.marblePaving
  );
  k.cyl(
    altarU,
    0,
    y + socleH + 0.22 + Math.min(1.25, rostraH * 0.44),
    altarR * 1.08,
    0.18,
    marble,
    18,
    undefined,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving,
    true
  );
  // Laurel wreath & Ides of March floral tribute resting on the round altar
  const altarTopY = y + socleH + 0.4 + Math.min(1.25, rostraH * 0.44);
  k.ring(altarU, 0, altarTopY, altarR * 0.72, altarR * 0.72, altarR * 0.32, 0.18, TG_ROMAN_PALETTE.mossCrown, {
    seg: 14,
    surf: TG_SURF.mossVelvet,
    detail: true,
  });
  for (let fIdx = 0; fIdx < 5; fIdx++) {
    const fa = (fIdx / 5) * Math.PI * 2;
    const fc = fIdx % 2 === 0 ? TG_ROMAN_PALETTE.pompeianRed : TG_ROMAN_PALETTE.awningSaffron;
    k.dome(
      altarU + Math.cos(fa) * altarR * 0.56,
      Math.sin(fa) * altarR * 0.56,
      altarTopY + 0.14,
      0.14,
      0.12,
      fc,
      6,
      TG_SURF.shrubFoliage,
      true
    );
  }

  // --- C. Upper Temple Podium & Pronaos Access Stairs ---
  const upperPodExtraH = safeH * 0.115;
  const upperPodTotalH = rostraH + upperPodExtraH;
  const podTopY = y + socleH + upperPodTotalH;
  const upperPodBackU = -safeL * 0.465;
  const upperPodFrontU = safeL * 0.145;
  const upperPodL = Math.max(4, upperPodFrontU - upperPodBackU);
  const upperPodCenterU = (upperPodBackU + upperPodFrontU) * 0.5;
  const upperPodW = safeW * 0.78;

  // Concrete-and-tufa core faced in travertine & Luna marble with corner quoins
  k.box(
    upperPodCenterU,
    0,
    y + socleH,
    upperPodL,
    upperPodW,
    upperPodTotalH * 0.86,
    travertine,
    TG_SURF.grandAshlar
  );
  addCornerQuoins(
    k,
    upperPodCenterU,
    0,
    y + socleH,
    upperPodL,
    upperPodW,
    upperPodTotalH * 0.86,
    marble
  );
  // Molded upper podium cornice & Luna marble stylobate
  k.box(
    upperPodCenterU,
    0,
    y + socleH + upperPodTotalH * 0.86,
    upperPodL + 0.45,
    upperPodW + 0.45,
    upperPodTotalH * 0.14,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Central marble stairs rising from the Rostra terrace up to the pycnostyle pronaos
  const upperStairD = Math.max(1.4, Math.min(2.6, safeL * 0.085));
  const upperStairW = upperPodW * 0.68;
  const nUpperSteps = 7;
  for (let i = 0; i < nUpperSteps; i++) {
    const sh = (upperPodExtraH * (i + 1)) / Math.max(1, nUpperSteps);
    const run = upperStairD * (1 - i / Math.max(1, nUpperSteps));
    k.box(
      upperPodFrontU + upperStairD - run * 0.5,
      0,
      rostraTopY,
      run,
      upperStairW,
      sh,
      shade(marble, 0.98),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // --- D. Pycnostyle Hexastyle Prostyle Ionic Superstructure (Vitruvius 3.3.2) ---
  const entH = safeH * 0.095;
  const roofH = Math.max(1.9, upperPodW * 0.165);
  const colH = Math.max(3.8, safeH * 0.435);
  const nFrontCols = 6;
  const colSpanV = upperPodW - 1.5;
  const intercol = colSpanV / Math.max(1, nFrontCols - 1);
  // Pycnostyle = tight 1.5-diameter spacing => plump classical column shafts!
  const colR = Math.min(0.68, Math.max(0.36, intercol * 0.2));

  const frontColU = upperPodFrontU - 0.85;
  // Front row of 6 pycnostyle Ionic columns
  k.colRow(
    frontColU,
    -colSpanV * 0.5,
    frontColU,
    colSpanV * 0.5,
    nFrontCols,
    podTopY,
    colH,
    colR,
    "ionic",
    marble
  );
  // Deep prostyle return columns (2 bays deep on flanks before the cella antae)
  const midPronaosU = frontColU - intercol * 0.95;
  const innerPronaosU = frontColU - intercol * 1.85;
  for (const sv of [-1, 1]) {
    const flankV = sv * colSpanV * 0.5;
    k.col(midPronaosU, flankV, podTopY, colR, colH, "ionic", marble);
    if (innerPronaosU > upperPodBackU + upperPodL * 0.52) {
      k.col(innerPronaosU, flankV, podTopY, colR, colH, "ionic", marble);
    }
  }

  // Wide marble cella behind the pronaos
  const cellaFrontU = Math.min(frontColU - intercol * 2.1, upperPodFrontU - upperPodL * 0.36);
  const cellaBackU = upperPodBackU + 0.75;
  const cellaL = Math.max(3.2, cellaFrontU - cellaBackU);
  const cellaCenterU = (cellaBackU + cellaFrontU) * 0.5;
  const cellaW = upperPodW - 1.4;

  k.quoinedWallBox(cellaCenterU, 0, podTopY, cellaL, cellaW, colH, {
    wallColor: shade(marble, 0.97),
    quoinColor: travertine,
    dadoColor: shade(TG_ROMAN_PALETTE.pompeianRed, 0.92),
    surf: TG_SURF.grandAshlar,
    floors: 2,
    quoins: true,
  });

  // Engaged Ionic flank pilasters/half-columns along the exterior cella walls
  const nFlankCols = Math.max(3, Math.round(cellaL / Math.max(1.8, intercol)));
  for (const sv of [-1, 1]) {
    k.colRow(
      cellaBackU + 0.45,
      sv * (cellaW * 0.5 + 0.08),
      cellaFrontU - 0.35,
      sv * (cellaW * 0.5 + 0.08),
      nFlankCols,
      podTopY,
      colH,
      colR * 0.82,
      "ionic",
      marble
    );
  }

  // Monumental bronze cella portal (wide doors engineered so Caesar's cult statue was visible from the Forum)
  const doorW = Math.min(cellaW * 0.34, 4.8);
  const doorH = colH * 0.72;
  k.box(
    cellaFrontU + 0.16,
    0,
    podTopY,
    0.34,
    doorW + 1.05,
    doorH + 0.65,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontU + 0.28,
    0,
    podTopY + doorH + 0.52,
    0.52,
    doorW + 1.45,
    0.38,
    shade(marble, 1.05),
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    cellaFrontU + 0.26,
    0,
    podTopY + 0.08,
    0.2,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.agedBronze
  );
  // Gilt-bronze door stile & ring-bosses
  k.box(
    cellaFrontU + 0.37,
    0,
    podTopY + 0.12,
    0.06,
    0.14,
    doorH - 0.12,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );

  // --- E. Ionic Entablature, Sidus Iulium Pediment, & 6-Swatch Sagging Kiln Roof ---
  const entY = podTopY + colH;
  const roofSpanL = upperPodL - 0.4;
  const roofSpanW = upperPodW - 0.2;
  const roofCenterU = upperPodCenterU + 0.15;

  // Three-fascia Ionic architrave, Victory scrollwork frieze, and projecting dentil cornice
  k.box(
    roofCenterU,
    0,
    entY,
    roofSpanL,
    roofSpanW,
    entH * 0.42,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    roofCenterU,
    0,
    entY + entH * 0.42,
    roofSpanL + 0.16,
    roofSpanW + 0.16,
    entH * 0.34,
    mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.22)
  );
  k.box(
    roofCenterU,
    0,
    entY + entH * 0.76,
    roofSpanL + 0.78,
    roofSpanW + 0.78,
    entH * 0.24,
    shade(marble, 1.04)
  );

  // Signature Tiny Glade 3-span sagging kiln terracotta roof with marble pediment triangles & antefixes
  const roofBaseY = entY + entH;
  k.saggingGableRoof(roofCenterU, 0, roofBaseY, roofSpanL, roofSpanW, roofH, {
    roofColor: roofBase,
    gableWallColor: marble,
    eaveOverhang: 0.36,
    sagAmount: Math.min(0.24, roofH * 0.08),
    segments: 3,
    antefixes: true,
  });

  // Sculpted tympanum panels + the famous *Sidus Iulium* (Julian Star/Comet) on the front pediment
  const frontPedU = roofCenterU + roofSpanL * 0.5 + 0.38;
  const backPedU = roofCenterU - roofSpanL * 0.5 - 0.38;
  for (const pu of [frontPedU, backPedU]) {
    k.box(
      pu,
      0,
      roofBaseY + 0.14,
      0.2,
      roofSpanW * 0.46,
      roofH * 0.42,
      shade(marble, 0.94),
      undefined,
      undefined,
      0,
      true
    );
  }
  // Radiant gilt-bronze Julian Star (*Sidus Iulium*) emblem on the Forum-facing tympanum
  const starY = roofBaseY + roofH * 0.42;
  k.box(
    frontPedU + 0.12,
    0,
    starY - 0.32,
    0.12,
    0.68,
    0.68,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    frontPedU + 0.14,
    0,
    starY - 0.09,
    0.1,
    1.45,
    0.18,
    shade(TG_ROMAN_PALETTE.giltBronze, 1.08),
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    frontPedU + 0.14,
    0,
    starY - 0.56,
    0.1,
    0.18,
    1.12,
    shade(TG_ROMAN_PALETTE.giltBronze, 1.08),
    undefined,
    undefined,
    0,
    true
  );

  // Corner gilt-bronze acroteria & apex cult statue of Divus Julius
  for (const su of [-1, 1]) {
    const au = roofCenterU + su * (roofSpanL * 0.5 + 0.25);
    for (const sv of [-1, 1]) {
      const av = sv * (roofSpanW * 0.5 + 0.22);
      k.box(au, av, roofBaseY, 0.56, 0.56, 0.44, marble, undefined, undefined, 0, true);
      k.cyl(au, av, roofBaseY + 0.44, 0.24, 0.88, TG_ROMAN_PALETTE.giltBronze, 6, 0.07, undefined, undefined, true);
    }
  }
  k.statue(
    roofCenterU + roofSpanL * 0.5,
    0,
    roofBaseY + roofH * 0.9,
    Math.min(2.5, safeH * 0.135),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    false
  );

  // --- F. Cozy Tiny Glade Botanical Weathering (Moss Cushions & Climbing Hedera Ivy) ---
  k.mossCushions(upperPodBackU + 1.2, -upperPodW * 0.44, y + socleH + 0.04, 2.2, 0.7, 5, 0.36);
  k.mossCushions(rostraFrontU - nicheRx * 0.85, nicheRz * 0.72, y + socleH + 0.04, 1.2, 0.8, 4, 0.3);
  k.climbingIvy(
    upperPodBackU - 0.04,
    upperPodW * 0.24,
    y + socleH + 0.15,
    upperPodTotalH * 0.85,
    Math.PI
  );
  k.climbingIvy(
    cellaCenterU - cellaL * 0.22,
    -upperPodW * 0.5 - 0.04,
    y + socleH + 0.15,
    upperPodTotalH * 0.78,
    -Math.PI * 0.5
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. Arch of Augustus / Parthian Arch (Arcus Augusti, 19 BCE)
// ---------------------------------------------------------------------------------------------------

function buildArchAugustus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  // `triumphal_arch` is WIDE_FRONT: `L` spans `u`, `W` is depth along `v`, primary facade faces `+v`.
  const safeL = Math.max(11, L);
  const safeW = Math.max(4.2, W);
  const safeH = Math.max(9, H);

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;

  // --- A. Travertine Foundation Socle & Via Sacra Marble Paving Apron ---
  const socleH = safeH * 0.065;
  k.box(
    0,
    0,
    y,
    safeL * 0.98,
    safeW * 0.96,
    socleH * 0.45,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.silexBasalt,
    TG_SURF.silexBasalt
  );
  // Three travertine foundation pier pads (matching Nedergaard / Richter excavated foundations)
  const centerBayW = safeL * 0.42;
  const sideWingW = safeL * 0.265;
  const sideWingU = centerBayW * 0.5 + sideWingW * 0.5;
  const pierD = safeW * 0.66;
  const sidePierD = safeW * 0.56;

  k.box(
    0,
    0,
    y + socleH * 0.45,
    centerBayW + 0.4,
    pierD + 0.7,
    socleH * 0.55,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  for (const su of [-1, 1]) {
    k.box(
      su * sideWingU,
      0,
      y + socleH * 0.45,
      sideWingW + 0.3,
      sidePierD + 0.55,
      socleH * 0.55,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // --- B. Tall Vaulted Central Corinthian Bay (RIC I² Augustus 131-137 tripartite scheme) ---
  const mainBodyY = y + socleH;
  const centerBodyH = safeH * 0.56;
  const centerArchW = Math.min(centerBayW * 0.54, (centerBodyH - 0.9) * 1.15);
  const centerSpringH = Math.max(0.6, Math.min(centerBodyH * 0.54, centerBodyH - centerArchW * 0.5 - 0.38));

  k.arcade(
    0,
    0,
    mainBodyY,
    centerBayW,
    pierD,
    centerBodyH,
    1,
    centerArchW,
    centerSpringH,
    marble,
    0,
    TG_SURF.grandAshlar
  );
  addCornerQuoins(k, 0, 0, mainBodyY, centerBayW, pierD, centerBodyH, travertine);
  addArchwaySculpture(
    k,
    0,
    pierD,
    mainBodyY,
    centerArchW,
    centerSpringH,
    marble,
    giallo
  );

  // Engaged Corinthian columns on pedestals flanking the central archway on +v and -v facades
  const pedH = centerBodyH * 0.22;
  const colH = centerBodyH * 0.72;
  const colR = Math.min(0.36, safeW * 0.055);
  const centerColU = centerBayW * 0.39;
  const centerColV = pierD * 0.5 + Math.min(0.42, safeW * 0.075);

  for (const sv of [-1, 1]) {
    for (const su of [-1, 1]) {
      const cu = su * centerColU;
      const cv = sv * centerColV;
      k.box(
        cu,
        cv,
        mainBodyY,
        colR * 2.7,
        colR * 2.5,
        pedH,
        shade(marble, 0.96),
        TG_SURF.travertineAshlar
      );
      k.col(cu, cv, mainBodyY + pedH, colR, colH, "corinthian", marble);
      // Resaulted entablature projection over each Corinthian column
      k.box(
        cu,
        cv,
        mainBodyY + pedH + colH,
        colR * 2.8,
        colR * 2.7,
        centerBodyH * 0.06 + safeH * 0.065,
        shade(marble, 1.04),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Central entablature + inscribed Augustan attic (*SENATVS POPVLVSQVE ROMANVS IMP CAESARI AVGVSTO*)
  const centerEntY = mainBodyY + centerBodyH;
  const centerEntH = safeH * 0.065;
  k.box(
    0,
    0,
    centerEntY,
    centerBayW + 0.55,
    pierD + 0.65,
    centerEntH,
    shade(marble, 1.04),
    TG_SURF.grandAshlar
  );

  const atticY = centerEntY + centerEntH;
  const atticH = safeH * 0.165;
  k.box(
    0,
    0,
    atticY,
    centerBayW * 0.96,
    pierD * 0.94,
    atticH * 0.84,
    shade(marble, 0.98),
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    atticY + atticH * 0.84,
    centerBayW + 0.42,
    pierD + 0.45,
    atticH * 0.16,
    shade(marble, 1.05),
    TG_SURF.grandAshlar
  );
  for (const sv of [-1, 1]) {
    const tabV = sv * (pierD * 0.47 + 0.07);
    k.box(
      0,
      tabV,
      atticY + atticH * 0.16,
      centerBayW * 0.68,
      0.12,
      atticH * 0.54,
      mix(marble, giallo, 0.28),
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      0,
      tabV + sv * 0.04,
      atticY + atticH * 0.38,
      centerBayW * 0.56,
      0.06,
      0.14,
      TG_ROMAN_PALETTE.giltBronze,
      undefined,
      undefined,
      0,
      true
    );
  }

  // Crowning gilt-bronze triumphal quadriga of Augustus facing +v (turn = Math.PI / 2)
  const atticTopY = atticY + atticH;
  const quadScale = Math.min(2.15, safeH * 0.145, (centerBayW * 0.62) / 1.45);
  k.quadriga(0, 0, atticTopY, quadScale, Math.PI * 0.5, TG_ROMAN_PALETTE.giltBronze);

  // --- C. Two Flanking Lower Pedimented Parthian Bays + Fasti Consulares & Parthian Standard-Bearers ---
  const wingBodyH = safeH * 0.41;
  const wingEntH = safeH * 0.055;
  const wingRoofH = Math.max(0.68, sideWingW * 0.18);
  const wingOpenW = sideWingW * 0.48;
  const wingOpenH = wingBodyH * 0.78;
  const wingPillarW = (sideWingW - wingOpenW) * 0.5;

  for (const su of [-1, 1]) {
    const wu = su * sideWingU;

    // Trabeated (flat-linteled) lateral passage: inner & outer ashlar piers + flat architrave lintel
    for (const psu of [-1, 1]) {
      const pu = wu + psu * (wingOpenW * 0.5 + wingPillarW * 0.5);
      k.box(
        pu,
        0,
        mainBodyY,
        wingPillarW,
        sidePierD,
        wingBodyH,
        shade(marble, 0.98),
        TG_SURF.grandAshlar
      );
      if (psu === su) {
        addCornerQuoins(k, pu, 0, mainBodyY, wingPillarW, sidePierD, wingBodyH, travertine);
      }
      // Engraved *Fasti Consulares et Triumphales* marble tablets mounted in the side bays!
      for (const sv of [-1, 1]) {
        k.box(
          pu,
          sv * (sidePierD * 0.5 + 0.05),
          mainBodyY + wingBodyH * 0.18,
          wingPillarW * 0.66,
          0.08,
          wingBodyH * 0.58,
          mix(marble, travertine, 0.45),
          undefined,
          undefined,
          0,
          true
        );
      }
    }
    // Flat stone lintel spanning the trabeated side passage
    k.box(
      wu,
      0,
      mainBodyY + wingOpenH,
      sideWingW,
      sidePierD,
      wingBodyH - wingOpenH,
      marble,
      TG_SURF.grandAshlar
    );

    // Doric/Tuscan columns framing the outer edge of each side wing on +v and -v
    const outerColU = wu + su * (sideWingW * 0.5 - colR * 1.15);
    const sideColV = sidePierD * 0.5 + Math.min(0.32, safeW * 0.055);
    const sidePedH = wingBodyH * 0.2;
    for (const sv of [-1, 1]) {
      k.box(
        outerColU,
        sv * sideColV,
        mainBodyY,
        colR * 2.3,
        colR * 2.2,
        sidePedH,
        travertine,
        TG_SURF.travertineAshlar
      );
      k.col(
        outerColU,
        sv * sideColV,
        mainBodyY + sidePedH,
        colR * 0.88,
        wingBodyH - sidePedH,
        "tuscan",
        marble
      );
    }

    // Side wing entablature + triangular pedimented kiln-tile roof (pediments facing +v and -v via turn = Math.PI / 2)
    const wingEntY = mainBodyY + wingBodyH;
    k.box(
      wu,
      0,
      wingEntY,
      sideWingW + 0.24,
      sidePierD + 0.48,
      wingEntH,
      shade(marble, 1.03),
      TG_SURF.grandAshlar
    );
    const wingRoofY = wingEntY + wingEntH;
    k.saggingGableRoof(
      wu,
      0,
      wingRoofY,
      sidePierD + 0.18,
      sideWingW - 0.12,
      wingRoofH,
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: marble,
        turn: Math.PI * 0.5,
        eaveOverhang: 0.18,
        sagAmount: 0.08,
        segments: 2,
        antefixes: true,
      }
    );

    // Acroterial pedestal + Parthian warrior statue returning Crassus's recovered *aquila* standard!
    const parthianBaseY = wingRoofY + wingRoofH * 0.88;
    k.box(
      wu,
      0,
      parthianBaseY,
      0.92,
      0.92,
      0.34,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    k.statue(
      wu - su * 0.14,
      0,
      parthianBaseY + 0.34,
      Math.min(2.1, safeH * 0.145),
      TG_ROMAN_PALETTE.agedBronze,
      false,
      false
    );
    addAquilaStandard(
      k,
      wu + su * 0.28,
      0.12,
      parthianBaseY + 0.34,
      Math.min(2.45, safeH * 0.175)
    );
  }

  // --- D. Cozy Tiny Glade Moss & Climbing Ivy Details ---
  k.mossCushions(-sideWingU, -sidePierD * 0.45, y + socleH + 0.02, 1.4, 0.6, 4, 0.28);
  k.mossCushions(sideWingU, sidePierD * 0.45, wingEntH + mainBodyY + wingBodyH + 0.02, 1.1, 0.5, 3, 0.24);
  k.climbingIvy(
    -safeL * 0.47,
    0,
    mainBodyY + 0.12,
    wingBodyH * 0.78,
    Math.PI
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. Arch of Tiberius (Arcus Tiberii, 16 CE — Recovery of Varus's Teutoburg Eagles by Germanicus)
// ---------------------------------------------------------------------------------------------------

function buildArchTiberius(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  // Compact single-archway monument astride the Sacra Via beside the Basilica Julia (`9m x 6.3m x 12m`).
  const safeL = Math.max(6.5, L);
  const safeW = Math.max(4.5, W);
  const safeH = Math.max(8.5, H);

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const peperino = TG_ROMAN_PALETTE.peperino;

  // --- A. Stepped Travertine & Sacra Via Foundation Socle (as shown on Arch of Constantine frieze) ---
  const roadH = safeH * 0.03;
  const stepBandH = safeH * 0.065;
  const baseTopY = y + roadH + stepBandH;

  k.box(
    0,
    0,
    y,
    safeL * 0.96,
    safeW * 0.96,
    roadH,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.silexBasalt,
    TG_SURF.silexBasalt
  );

  // Two low marble steps rising from the Sacra Via across the central roadbed and pier bases
  const nSteps = 3;
  for (let i = 0; i < nSteps; i++) {
    const frac = i / Math.max(1, nSteps);
    k.box(
      0,
      0,
      y + roadH + frac * stepBandH,
      safeL * (0.94 - frac * 0.06),
      safeW * (0.92 - frac * 0.14),
      stepBandH / Math.max(1, nSteps) + 0.02,
      i === 0 ? travertine : shade(marble, 0.97),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // --- B. Single-Fornix Luna Marble Arch Body with Engaged Corinthian Order ---
  const bodyW = safeL * 0.86;
  const pierD = safeW * 0.66;
  const bodyH = safeH * 0.54;
  const archW = Math.min(bodyW * 0.42, (bodyH - 0.8) * 1.15);
  const springH = Math.max(0.55, Math.min(bodyH * 0.55, bodyH - archW * 0.5 - 0.36));

  k.arcade(
    0,
    0,
    baseTopY,
    bodyW,
    pierD,
    bodyH,
    1,
    archW,
    springH,
    marble,
    0,
    TG_SURF.grandAshlar
  );
  addCornerQuoins(k, 0, 0, baseTopY, bodyW, pierD, bodyH, travertine);
  addArchwaySculpture(
    k,
    0,
    pierD,
    baseTopY,
    archW,
    springH,
    marble,
    TG_ROMAN_PALETTE.gialloAntico
  );

  // Engaged Corinthian columns on tall pedestals flanking the single passage (2 per facade) + Germanicus relief panels
  const pedH = bodyH * 0.23;
  const colH = bodyH * 0.71;
  const colR = Math.min(0.34, safeW * 0.052);
  const outerColU = bodyW * 0.41;
  const innerPilU = archW * 0.5 + colR * 0.95;
  const colV = pierD * 0.5 + Math.min(0.36, safeW * 0.06);

  for (const sv of [-1, 1]) {
    for (const su of [-1, 1]) {
      const cu = su * outerColU;
      const cv = sv * colV;
      k.box(
        cu,
        cv,
        baseTopY,
        colR * 2.6,
        colR * 2.4,
        pedH,
        travertine,
        TG_SURF.travertineAshlar
      );
      k.col(cu, cv, baseTopY + pedH, colR, colH, "corinthian", marble);
      // Resaulted entablature cap over each Corinthian column
      k.box(
        cu,
        cv,
        baseTopY + pedH + colH,
        colR * 2.7,
        colR * 2.6,
        bodyH * 0.06 + safeH * 0.065,
        shade(marble, 1.04),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );

      // Impost pilaster framing the archway jamb
      k.box(
        su * innerPilU,
        sv * (pierD * 0.5 + 0.05),
        baseTopY,
        colR * 1.1,
        0.12,
        springH,
        shade(marble, 1.02),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );

      // Framed Germanic campaign trophy relief panel on each pier between jamb and outer column
      const panelU = su * ((outerColU + innerPilU) * 0.5);
      const panelW = Math.max(0.28, Math.abs(outerColU - innerPilU) - colR * 2.1);
      if (panelW > 0.3) {
        k.box(
          panelU,
          sv * (pierD * 0.5 + 0.06),
          baseTopY + pedH + 0.35,
          panelW,
          0.12,
          colH * 0.56,
          mix(marble, peperino, 0.22),
          undefined,
          undefined,
          0,
          true
        );
      }
    }
  }

  // --- C. Projecting Entablature, Dedicatory Attic, & Tiberius/Germanicus Quadriga + Varus Eagles ---
  const entY = baseTopY + bodyH;
  const entH = safeH * 0.065;
  k.box(
    0,
    0,
    entY,
    bodyW + 0.55,
    pierD + 0.62,
    entH * 0.45,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    entY + entH * 0.45,
    bodyW + 0.72,
    pierD + 0.78,
    entH * 0.55,
    shade(marble, 1.05),
    TG_SURF.grandAshlar
  );

  const atticY = entY + entH;
  const atticH = safeH * 0.165;
  k.box(
    0,
    0,
    atticY,
    bodyW * 0.95,
    pierD * 0.92,
    atticH * 0.82,
    shade(marble, 0.98),
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    atticY + atticH * 0.82,
    bodyW + 0.46,
    pierD + 0.48,
    atticH * 0.18,
    shade(marble, 1.05),
    TG_SURF.grandAshlar
  );

  // Framed *OB RECEPTA SIGNA CVM VARO AMISSA* inscription tablet on +v and -v attic faces
  for (const sv of [-1, 1]) {
    const faceV = sv * (pierD * 0.46 + 0.07);
    k.box(
      0,
      faceV,
      atticY + atticH * 0.15,
      bodyW * 0.66,
      0.12,
      atticH * 0.52,
      mix(marble, travertine, 0.35),
      undefined,
      undefined,
      0,
      true
    );
    for (const rowOff of [0.28, 0.46]) {
      k.box(
        0,
        faceV + sv * 0.04,
        atticY + atticH * rowOff,
        bodyW * 0.54,
        0.05,
        0.1,
        TG_ROMAN_PALETTE.giltBronze,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Crowning triumphal quadriga facing +v + two recovered Teutoburg *aquila* standards at the attic corners
  const topY = atticY + atticH;
  const quadScale = Math.min(1.85, safeH * 0.14, (bodyW * 0.52) / 1.45);
  k.quadriga(0, 0, topY, quadScale, Math.PI * 0.5, TG_ROMAN_PALETTE.giltBronze);
  for (const su of [-1, 1]) {
    const cornerU = su * bodyW * 0.38;
    k.box(
      cornerU,
      0,
      topY,
      0.68,
      0.68,
      0.28,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    addAquilaStandard(k, cornerU, 0, topY + 0.28, Math.min(2.05, safeH * 0.16));
  }

  // --- D. Cozy Tiny Glade Moss Cushions & Climbing Ivy ---
  k.mossCushions(-bodyW * 0.42, -pierD * 0.45, baseTopY + 0.02, 1.1, 0.6, 4, 0.26);
  k.mossCushions(bodyW * 0.36, pierD * 0.38, topY + 0.02, 1.0, 0.5, 3, 0.22);
  k.climbingIvy(
    bodyW * 0.5 + 0.03,
    -pierD * 0.18,
    baseTopY + 0.1,
    bodyH * 0.68,
    0
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 4. Arch of Septimius Severus (Arcus Septimii Severi, 203 CE — CIL VI 1033 & Geta Damnatio Memoriae)
// ---------------------------------------------------------------------------------------------------

function buildArchSeptimiusSeverus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  // Grand triple-bay Pentelic marble arch at the NW head of the Forum (`23.3m x 11.2m x 20.9m`).
  const safeL = Math.max(15, L);
  const safeW = Math.max(7, W);
  const safeH = Math.max(14, H);

  // Pentelic marble has a warm ivory-golden patina compared to cold Carrara white
  const pentelic = mix(ctx.marble || TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.travertineWarm, 0.22);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;

  // --- A. Travertine Foundation Plinth & Capitoline Approach Steps ---
  const plinthH = safeH * 0.058;
  const bodyW = safeL * 0.92;
  const pierD = safeW * 0.68;

  k.box(
    0,
    0,
    y,
    safeL * 0.96,
    safeW * 0.92,
    plinthH * 0.42,
    shade(travertine, 0.93),
    TG_SURF.travertineAshlar,
    TG_SURF.silexBasalt
  );
  k.box(
    0,
    0,
    y + plinthH * 0.42,
    bodyW + 0.5,
    pierD + 0.75,
    plinthH * 0.58,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Steps on the Forum-facing (+v) side leading into the three vaulted passages
  const stepRunD = Math.min(1.35, (safeW * 0.92 - pierD) * 0.42);
  for (let sIdx = 0; sIdx < 4; sIdx++) {
    const sh = (plinthH * 0.58 * (sIdx + 1)) / 4;
    const run = stepRunD * (1 - sIdx / 4);
    k.box(
      0,
      pierD * 0.5 + 0.36 + run * 0.5,
      y + plinthH * 0.42,
      bodyW * 0.84,
      run,
      sh,
      shade(pentelic, 0.97),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // --- B. Triple-Bay Pentelic Marble Body (Central Coffered Vault + 2 Lower Flanking Arches) ---
  const mainY = y + plinthH;
  const bodyH = safeH * 0.535;
  const centerSecW = bodyW * 0.42;
  const sideSecW = (bodyW - centerSecW) * 0.5;
  const sideSecU = centerSecW * 0.5 + sideSecW * 0.5;

  const centerArchW = Math.min(centerSecW * 0.64, (bodyH - 1.1) * 1.15);
  const centerSpringH = Math.max(0.8, Math.min(bodyH * 0.55, bodyH - centerArchW * 0.5 - 0.42));

  // Central vaulted triumphal archway
  k.arcade(
    0,
    0,
    mainY,
    centerSecW,
    pierD,
    bodyH,
    1,
    centerArchW,
    centerSpringH,
    pentelic,
    0,
    TG_SURF.grandAshlar
  );
  addArchwaySculpture(
    k,
    0,
    pierD,
    mainY,
    centerArchW,
    centerSpringH,
    pentelic,
    giallo
  );

  // Two lower flanking side archways + the four great Parthian War narrative relief panels above them!
  const sideArchZoneH = bodyH * 0.62;
  const sideUpperZoneH = bodyH - sideArchZoneH;
  const sideArchW = Math.min(sideSecW * 0.48, (sideArchZoneH - 0.7) * 1.12);
  const sideSpringH = Math.max(0.55, Math.min(sideArchZoneH * 0.56, sideArchZoneH - sideArchW * 0.5 - 0.34));

  for (const su of [-1, 1]) {
    const wu = su * sideSecU;
    k.arcade(
      wu,
      0,
      mainY,
      sideSecW,
      pierD,
      sideArchZoneH,
      1,
      sideArchW,
      sideSpringH,
      pentelic,
      0,
      TG_SURF.grandAshlar
    );
    addArchwaySculpture(
      k,
      wu,
      pierD,
      mainY,
      sideArchW,
      sideSpringH,
      pentelic,
      shade(pentelic, 0.93)
    );

    // Upper masonry over side bays carrying the narrow triumphal procession frieze + great Parthian war relief panels
    k.box(
      wu,
      0,
      mainY + sideArchZoneH,
      sideSecW,
      pierD,
      sideUpperZoneH,
      pentelic,
      TG_SURF.grandAshlar
    );

    for (const sv of [-1, 1]) {
      const faceV = sv * (pierD * 0.5 + 0.08);
      // Narrow horizontal triumphal-procession frieze immediately above the side arch
      k.box(
        wu,
        faceV,
        mainY + sideArchZoneH + sideUpperZoneH * 0.06,
        sideSecW * 0.62,
        0.14,
        sideUpperZoneH * 0.14,
        mix(pentelic, giallo, 0.32),
        undefined,
        undefined,
        0,
        true
      );
      // Great narrative relief panel (Sieges of Nisibis, Edessa, Seleucia, and Ctesiphon) in 2 carved registers
      const reliefW = sideSecW * 0.62;
      const reliefH = sideUpperZoneH * 0.66;
      const reliefY = mainY + sideArchZoneH + sideUpperZoneH * 0.24;
      k.box(
        wu,
        faceV,
        reliefY,
        reliefW,
        0.16,
        reliefH,
        shade(pentelic, 0.94),
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      k.box(
        wu,
        faceV + sv * 0.04,
        reliefY + reliefH * 0.48,
        reliefW * 0.94,
        0.08,
        0.1,
        mix(pentelic, giallo, 0.38),
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Alternating ashlar quoins on the outer end piers
  addCornerQuoins(k, 0, 0, mainY, bodyW, pierD, bodyH, travertine);

  // --- C. Eight Detached Composite Columns on Tall Parthian-Captive Pedestals + Resaulted Entablature ---
  const pedH = bodyH * 0.26;
  const colH = bodyH * 0.68;
  const colR = Math.min(0.46, safeW * 0.044);
  const colPositionsU = [
    -bodyW * 0.455,
    -centerSecW * 0.435,
    centerSecW * 0.435,
    bodyW * 0.455,
  ];
  const colOutV = pierD * 0.5 + Math.min(0.72, (safeW * 0.48 - pierD * 0.5) * 0.58);
  const entH = safeH * 0.062;
  const entY = mainY + bodyH;

  for (const sv of [-1, 1]) {
    for (const cu of colPositionsU) {
      const cv = sv * colOutV;
      const pedW = colR * 2.85;
      const pedD = colR * 2.75;
      // Grounded projecting travertine sub-pedestal plinth rising cleanly from y to mainY (eliminates stair/plinth overhang)
      k.box(
        cu,
        cv,
        y,
        pedW * 1.18,
        pedD * 1.18,
        plinthH,
        shade(travertine, 0.96),
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving
      );
      // Tall pedestal base + die with sculpted Parthian captive relief + pedestal cap
      k.box(
        cu,
        cv,
        mainY,
        pedW * 1.12,
        pedD * 1.12,
        pedH * 0.16,
        travertine,
        TG_SURF.travertineAshlar
      );
      k.box(
        cu,
        cv,
        mainY + pedH * 0.16,
        pedW,
        pedD,
        pedH * 0.7,
        pentelic,
        TG_SURF.grandAshlar
      );
      // Sculpted Parthian prisoner relief boss on the front face of each pedestal
      k.box(
        cu,
        cv + sv * (pedD * 0.5 + 0.05),
        mainY + pedH * 0.24,
        pedW * 0.64,
        0.1,
        pedH * 0.52,
        mix(pentelic, giallo, 0.35),
        undefined,
        undefined,
        0,
        true
      );
      k.box(
        cu,
        cv,
        mainY + pedH * 0.86,
        pedW * 1.14,
        pedD * 1.14,
        pedH * 0.14,
        shade(pentelic, 1.04),
        TG_SURF.grandAshlar
      );

      // Detached Composite column shaft & capital (normalized to fluted Corinthian in solid renderer)
      k.col(cu, cv, mainY + pedH, colR, colH, "composite", shade(pentelic, 1.02));

      // Bold Severan resaulted entablature block projecting forward over each detached column!
      k.box(
        cu,
        cv,
        mainY + pedH + colH,
        pedW * 1.1,
        pedD * 1.15,
        bodyH * 0.06 + entH,
        shade(pentelic, 1.04),
        TG_SURF.grandAshlar
      );
    }
  }

  // Main continuous entablature & dentil cornice across the arch body
  k.box(
    0,
    0,
    entY,
    bodyW + 0.65,
    pierD + 0.68,
    entH * 0.52,
    pentelic,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    entY + entH * 0.52,
    bodyW + 0.92,
    pierD + 0.92,
    entH * 0.48,
    shade(pentelic, 1.05),
    TG_SURF.grandAshlar
  );

  // --- D. Monumental Attic with CIL VI 1033 Inscription & Geta's Damnatio Memoriae Erasure ---
  const atticY = entY + entH;
  const atticH = safeH * 0.205;
  k.box(
    0,
    0,
    atticY,
    bodyW * 0.98,
    pierD * 0.96,
    atticH * 0.84,
    shade(pentelic, 0.99),
    TG_SURF.grandAshlar
  );
  // End pilasters framing the attic corners
  for (const su of [-1, 1]) {
    k.box(
      su * bodyW * 0.47,
      0,
      atticY,
      colR * 2.2,
      pierD * 0.99,
      atticH * 0.84,
      shade(pentelic, 1.02),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }
  // Bold crowning attic cornice
  k.box(
    0,
    0,
    atticY + atticH * 0.84,
    bodyW + 0.78,
    pierD + 0.78,
    atticH * 0.16,
    shade(pentelic, 1.05),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Recessed inscription tablet (`CIL VI 1033`) on both +v (Forum) and -v (Capitoline) faces,
  // explicitly sculpting the chiseled *damnatio memoriae* rasura band on Line 4 where Caracalla
  // erased his murdered brother Geta's name in 212 CE!
  const tabW = bodyW * 0.74;
  const tabH = atticH * 0.58;
  const tabBaseY = atticY + atticH * 0.14;
  for (const sv of [-1, 1]) {
    const faceV = sv * (pierD * 0.48 + 0.06);
    // Molded frame + sunken Pentelic tablet
    k.box(
      0,
      faceV,
      tabBaseY - 0.08,
      tabW + 0.36,
      0.14,
      tabH + 0.16,
      shade(pentelic, 1.04),
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      0,
      faceV + sv * 0.04,
      tabBaseY,
      tabW,
      0.1,
      tabH,
      shade(pentelic, 0.93),
      undefined,
      undefined,
      0,
      true
    );
    // 6 lines of gilt-bronze imperial titulature; Line 4 (index 3 from top -> 0-based r=2 from bottom)
    // sits over a darker chiseled rasura trough where Geta's name was hacked out!
    const nLines = 6;
    for (let lineIdx = 0; lineIdx < nLines; lineIdx++) {
      // lineFromTop: 0..5 (line 3 = 4th line from top = Geta's erased line!)
      const lineFromTop = nLines - 1 - lineIdx;
      const ly = tabBaseY + tabH * (0.1 + (lineIdx / Math.max(1, nLines)) * 0.8);
      if (lineFromTop === 3) {
        // Chiseled *damnatio memoriae* scar trough in darker pitted stone + re-cut bronze letters
        k.box(
          0,
          faceV + sv * 0.08,
          ly - 0.04,
          tabW * 0.9,
          0.07,
          tabH * 0.13,
          shade(travertine, 0.76),
          undefined,
          undefined,
          0,
          true
        );
      }
      k.box(
        0,
        faceV + sv * 0.1,
        ly,
        tabW * (lineFromTop === 5 ? 0.72 : 0.86),
        0.05,
        tabH * 0.065,
        lineFromTop === 3
          ? shade(TG_ROMAN_PALETTE.agedBronze, 1.08)
          : TG_ROMAN_PALETTE.giltBronze,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // --- E. Crowning Imperial Bronze Chariot Group + Flanking Equestrian & Trophy Statues ---
  const roofTopY = atticY + atticH;
  const quadScale = Math.min(2.75, safeH * 0.13, (centerSecW * 0.75) / 1.45);
  k.quadriga(0, 0, roofTopY, quadScale, Math.PI * 0.5, TG_ROMAN_PALETTE.giltBronze);

  // Flanking equestrian escorts (Caracalla / Geta on horseback on Severan coins of 204 CE) & outer corner foot-soldiers
  for (const su of [-1, 1]) {
    k.statue(
      su * (bodyW * 0.24),
      0.15,
      roofTopY,
      Math.min(2.35, safeH * 0.112),
      TG_ROMAN_PALETTE.giltBronze,
      true,
      false
    );
    k.statue(
      su * (bodyW * 0.43),
      0,
      roofTopY,
      Math.min(2.1, safeH * 0.1),
      TG_ROMAN_PALETTE.agedBronze,
      false,
      true
    );
  }

  // --- F. Cozy Tiny Glade Weathering (Moss Cushions & Medieval-Survival Climbing Ivy) ---
  k.mossCushions(-bodyW * 0.42, -pierD * 0.48, y + plinthH + 0.02, 2.0, 0.8, 5, 0.34);
  k.mossCushions(bodyW * 0.36, -pierD * 0.38, roofTopY + 0.02, 1.8, 0.7, 4, 0.28);
  k.climbingIvy(
    -bodyW * 0.5 - 0.03,
    -pierD * 0.16,
    mainY + 0.14,
    bodyH * 0.74,
    Math.PI
  );
  k.climbingIvy(
    bodyW * 0.32,
    -pierD * 0.5 - 0.03,
    mainY + 0.14,
    sideArchZoneH * 0.82,
    -Math.PI * 0.5
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// Exported Monument Blueprint Shard m09
// ---------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M09: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-temple-divus-julius",
      title: "Temple of the Deified Julius Caesar",
      latinName: "Aedes Divi Iulii",
      category: "monument",
      culture: "roman",
      eraSpan: [-29, 2100],
      landmarkIds: ["a-temple-divus-julius"],
      dimensionsM: [30, 26, 18],
      materials: [
        "Luna Carrara marble",
        "Tiburtine travertine",
        "Aniene tufa & opus caementicium core",
        "Actium bronze warship rams (rostra)",
        "Kiln-fired terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Projecting Rostra ad Divi Iulii speakers' platform with two tiers of captured Actium bronze ship beaks",
        "Open semicircular exedra framing Caesar's circular cremation altar with laurel wreath and Ides of March blossoms",
        "Vitruvian pycnostyle hexastyle Ionic porch on a double-tiered marble podium with lateral flank stairs",
        "Radiant gilt-bronze Sidus Iulium (Julian Comet) pediment emblem and 3-span sagging 6-swatch kiln terracotta roof with antefixes",
        "Alternating travertine corner quoins, 3D bryophyte moss cushions, and climbing Hedera ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 3.3.2 (pycnostyle proportions of Aedes Divi Iulii)",
        "Cassius Dio 51.22.2–3 (dedication 18 August 29 BCE & Actium rostra)",
        "Platner-Ashby (1929), A Topographical Dictionary of Ancient Rome, pp. 286–289",
        "LTUR III, s.v. 'Iulius, Divus, Aedes' (P. Gros)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 99–101",
        "Lanciani, Forma Urbis Romae (FUR), pl. 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 12509,
        triangleCount: 6109,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified Vitruvian pycnostyle hexastyle Ionic proportions, open semicircular cremation altar exedra with Ides of March blossoms, two-tier Actium bronze rostra, Sidus Iulium pediment star, strict TS, grounding, and bounds.",
      },
    },
    build: buildTempleDivusJulius,
  },
  {
    meta: {
      id: "monument:rome:a-arch-augustus",
      title: "Arch of Augustus (Parthian arch)",
      latinName: "Arcus Augusti (Arcus Parthicus)",
      category: "monument",
      culture: "roman",
      eraSpan: [-19, 1546],
      landmarkIds: ["a-arch-augustus"],
      dimensionsM: [17.5, 6, 14],
      materials: [
        "Luna Carrara marble",
        "Tiburtine travertine foundations",
        "Giallo Antico relief inlays",
        "Gilt & aged Parthian/Augustan bronze",
        "Kiln terracotta side-wing pediment tiles",
      ],
      tinyGladeDetails: [
        "Historically accurate tripartite stepped Augustan silhouette: tall vaulted Corinthian center bay flanked by lower trabeated Tuscan side wings",
        "Crowning gilt-bronze imperial quadriga of Augustus flanked on side pediments by Parthian standard-bearers returning Crassus's Carrhae aquila eagles",
        "Engraved Fasti Consulares et Triumphales marble tablets mounted on the lateral passageway piers",
        "Pedimented sagging kiln-tile roofs on the flanking wings, alternating corner quoins, moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "Cassius Dio 54.8.3 (19 BCE Parthian arch celebrating recovery of Carrhae standards)",
        "RIC I² Augustus 131–137 / Denarius of L. Vinicius (16 BCE coin elevation)",
        "Platner-Ashby (1929), A Topographical Dictionary of Ancient Rome, pp. 34–35",
        "LTUR I, s.v. 'Arcus Augusti (a. 19 a.C.)' (E. Nedergaard)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 101–102",
        "Lanciani, Forma Urbis Romae (FUR), pl. 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 7508,
        triangleCount: 3642,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified RIC I² tripartite elevation (vaulted central Corinthian bay + pedimented trabeated Tuscan side wings), Fasti tablets, Parthian aquila standard-bearers, strict TS, WIDE_FRONT grounding, and bounds.",
      },
    },
    build: buildArchAugustus,
  },
  {
    meta: {
      id: "monument:rome:a-arch-tiberius",
      title: "Arch of Tiberius",
      latinName: "Arcus Tiberii",
      category: "monument",
      culture: "roman",
      eraSpan: [16, 1500],
      landmarkIds: ["a-arch-tiberius"],
      dimensionsM: [9, 6.3, 12],
      materials: [
        "Luna Carrara marble",
        "Tiburtine travertine stepped socle",
        "Via Sacra silex basalt paving",
        "Gilt & patinated Roman bronze",
      ],
      tinyGladeDetails: [
        "Stepped travertine-and-marble foundation above the silex-paved Sacra Via (matching the Arch of Constantine Forum frieze)",
        "Single barrel-vaulted passage framed by engaged Corinthian columns on pedestals with resaulted entablature blocks",
        "Sculpted Germanic campaign trophy panels, Victory spandrels, and OB RECEPTA SIGNA attic inscription",
        "Gilt-bronze triumphal quadriga of Tiberius flanked by two recovered Teutoburg legionary aquila standards",
        "Alternating travertine ashlar quoins, damp plinth moss cushions, and climbing Hedera ivy",
      ],
      historicalSources: [
        "Tacitus, Annales 2.41 (dedication 16 CE for Germanicus's recovery of Varus's eagles)",
        "Relief of the Oratio on the Arch of Constantine (depicting single-bay Arch of Tiberius beside Basilica Julia)",
        "Platner-Ashby (1929), A Topographical Dictionary of Ancient Rome, p. 45",
        "LTUR I, s.v. 'Arcus Tiberii (Forum)' (F. Coarelli)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), p. 88",
        "Lanciani, Forma Urbis Romae (FUR), pl. 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 5164,
        triangleCount: 2488,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified single-fornix Arch of Constantine relief profile, stepped Sacra Via socle, Germanic trophy panels, recovered Teutoburg aquilae, strict TS, grounding, and compact 9x6.3x12m bounds.",
      },
    },
    build: buildArchTiberius,
  },
  {
    meta: {
      id: "monument:rome:a-arch-septimius-severus",
      title: "Arch of Septimius Severus",
      latinName: "Arcus Septimii Severi",
      category: "monument",
      culture: "roman",
      eraSpan: [203, 2100],
      landmarkIds: ["a-arch-septimius-severus"],
      dimensionsM: [23.3, 11.2, 20.9],
      materials: [
        "Warm Pentelic & Proconnesian marble",
        "Tiburtine travertine foundation plinth",
        "Giallo Antico sculpted relief accents",
        "Gilt & aged Severan bronze statuary",
      ],
      tinyGladeDetails: [
        "Monumental triple-bay Pentelic marble body on a stepped travertine plinth at the head of the Forum Romanum",
        "Eight detached Composite columns on tall Parthian-captive relief pedestals with bold resaulted entablatures",
        "Four great multi-register Parthian War siege relief panels (Nisibis, Edessa, Seleucia, Ctesiphon) and Mars/Victory spandrels",
        "CIL VI 1033 attic inscription featuring the darker chiseled 4th-line damnatio memoriae scar where Caracalla erased Geta's name in 212 CE",
        "Crowning gilt-bronze imperial chariot group flanked by two equestrian statues, corner trophy soldiers, moss cushions, and medieval-survival climbing ivy",
      ],
      historicalSources: [
        "CIL VI 1033 (dedicatory attic inscription of 203 CE & 212 CE damnatio memoriae rasura of Geta)",
        "Brilliant, The Arch of Septimius Severus in the Roman Forum, MAAR 29 (1967)",
        "Platner-Ashby (1929), A Topographical Dictionary of Ancient Rome, pp. 43–44",
        "LTUR I, s.v. 'Arcus Septimii Severi (Forum)' (R. Brilliant)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 75–79",
        "Lanciani, Forma Urbis Romae (FUR), pls. 22 & 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 10115,
        triangleCount: 4895,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Verified triple-bay Pentelic marble body, CIL VI 1033 Geta damnatio memoriae rasura line, and 4 Parthian siege relief panels. Added grounded travertine sub-pedestal plinths under all 8 detached Composite columns to eliminate plinth overhang.",
      },
    },
    build: buildArchSeptimiusSeverus,
  },
];
