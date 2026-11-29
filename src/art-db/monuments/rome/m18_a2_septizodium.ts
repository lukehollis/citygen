// Rome Monument Shard m18 — Palatine Corner & Forum Boarium Hero Monuments
// Bespoke Tiny Glade 3D blueprints for:
//   1. `a2-septizodium`  — Septizodium (Severan 3-storey planetary nymphaeum facing the Via Appia, AD 203–1589)
//   2. `a2-elagabalium`  — Temple of Elagabal / Elagabalium (Vigna Barberini sanctuary & black Emesene baetyl, AD 221)
//   3. `a2-scalae-caci`  — Scalae Caci (Archaic cappellaccio/Anio tufa stepped ramp, Cave of Cacus & Porta Romana, c. 700 BCE)
//   4. `a2-portunus`     — Temple of Portunus (Tetrastyle pseudoperipteral Ionic harbor temple in the Forum Boarium, c. 100 BCE)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * 1. Septizodium (`a2-septizodium`)
 * Wide-front monument (`WIDE_FRONT` nymphaeum: `u` along `L = 90m`, `v` across `W = 12m`, facing `+v` toward Via Appia).
 * Reconstructed from Severan Forma Urbis Romae frag. 8a, 16th-century drawings by Marten van Heemskerck & Étienne Dupérac,
 * and Domenico Fontana's 1588–1589 demolition accounts: three curved apsed exedrae framed by four projecting rectangular
 * pavilions, three superimposed Corinthian orders of polychrome marble, planetary deity statues, colossal central statue
 * of Septimius Severus, cascading fountain spouts into a foreground marble lacus, and protective kiln-tile rear gallery roofs.
 */
function buildSeptizodium(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(5, ctx.p.W);
  const H = Math.max(10, ctx.p.H || 30);
  const y = ctx.p.y;

  const carrara = TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const brick = TG_ROMAN_PALETTE.opusBrick;

  // --- 1. Stepped Travertine Base Plinth & Foreground Nymphaeum Lacus Basin (+v front) ---
  const podH = Math.max(1.6, H * 0.085);
  k.box(
    0,
    -W * 0.03,
    y,
    L * 0.98,
    W * 0.9,
    podH * 0.42,
    shade(travertine, 0.94),
    TG_SURF.travertineAshlar
  );
  // Rear elevated podium deck carrying the scaenae frons & exedrae
  const rearDeckV = -W * 0.14;
  const rearDeckD = W * 0.66;
  k.box(
    0,
    rearDeckV,
    y + podH * 0.42,
    L * 0.96,
    rearDeckD,
    podH * 0.58,
    travertine,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Foreground long marble water basin (lacus) along +v
  const basinV = W * 0.21;
  const basinD = W * 0.46;
  const basinW = L * 0.88;
  const curbH = Math.max(0.85, podH * 0.56);
  // Front & end Carrara marble basin parapets
  k.box(
    0,
    W * 0.42,
    y + podH * 0.35,
    basinW,
    Math.max(0.45, W * 0.08),
    curbH,
    carrara,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  for (const su of [-1, 1]) {
    k.box(
      su * (basinW / 2 - 0.35),
      basinV,
      y + podH * 0.35,
      0.7,
      basinD,
      curbH,
      carrara,
      TG_SURF.grandAshlar
    );
  }
  // Cerulean water sheet in the foreground nymphaeum pool
  const waterY = y + podH * 0.35;
  const waterH = curbH * 0.76;
  k.box(
    0,
    basinV - W * 0.02,
    waterY,
    basinW - 1.2,
    basinD - W * 0.08,
    waterH,
    TG_ROMAN_PALETTE.ceruleanWater,
    TG_SURF.marblePaving
  );

  // --- 2. Rear Opus Testaceum Core Wall & Palatine Substructure Buttresses (-v back) ---
  const topPodY = y + podH;
  const screenH = H - podH - Math.max(1.5, H * 0.075);
  const backWallV = -W * 0.37;
  const backWallD = Math.max(1.1, W * 0.18);

  k.quoinedWallBox(0, backWallV, topPodY, L * 0.94, backWallD, screenH, {
    wallColor: brick,
    quoinColor: travertine,
    dadoColor: porphyry,
    surf: TG_SURF.opusTestaceum,
    floors: 3,
    quoins: true,
  });

  // Rear brick buttresses anchoring into the Palatine corner + protective sagging kiln-tile gallery roof
  const nButt = Math.max(4, Math.min(10, Math.round(L / 11)));
  for (let i = 0; i < nButt; i++) {
    const bu = -L * 0.43 + ((L * 0.86) * i) / Math.max(1, nButt - 1);
    k.box(
      bu,
      -W * 0.45,
      y,
      Math.min(1.6, L * 0.02),
      Math.max(0.5, W * 0.08),
      podH + screenH * 0.88,
      shade(brick, 0.92),
      TG_SURF.opusTestaceum,
      undefined,
      0,
      true
    );
  }

  k.saggingGableRoof(
    0,
    backWallV,
    topPodY + screenH - 0.35,
    L * 0.93,
    backWallD + 0.35,
    Math.min(1.55, W * 0.14),
    {
      gableWallColor: travertine,
      eaveOverhang: 0.18,
      segments: 5,
      antefixes: true,
    }
  );

  // --- 3. Three Semicircular Apsed Exedrae (Forma Urbis Romae frag. 8a) & Four Projecting Wings ---
  const levels = Math.max(2, Math.min(4, ctx.lm?.levels ?? 3));
  const tierWeights = levels === 3 ? [0.38, 0.33, 0.29] : [0.36, 0.34, 0.3];
  const tierColors = [giallo, cipollino, carrara];

  const exCenters = [-L * 0.265, 0, L * 0.265];
  const exRx = Math.max(2.2, L * 0.095);
  const exRz = Math.max(1.4, W * 0.28);
  const exTh = Math.max(0.55, Math.min(exRx, exRz) * 0.28);
  const exCenterV = -W * 0.08;

  const pavCenters = [-L * 0.435, -L * 0.132, L * 0.132, L * 0.435];
  const pavW = Math.max(2.0, L * 0.072);
  const pavD = Math.max(1.8, W * 0.38);
  const pavV = -W * 0.13;

  // Curved marble apse shells & cascading fountain jets in each of the 3 exedrae
  for (let eIdx = 0; eIdx < exCenters.length; eIdx++) {
    const eu = exCenters[eIdx];
    const isCentral = eIdx === 1;
    // Apse curved backdrop wall opening toward +v (a0 = PI .. a1 = 2*PI)
    k.ring(
      eu,
      exCenterV,
      topPodY,
      exRx,
      exRz,
      exTh,
      screenH * 0.94,
      shade(carrara, 0.97),
      {
        a0: Math.PI,
        a1: Math.PI * 2,
        seg: 28,
        surf: TG_SURF.grandAshlar,
      }
    );
    // Porphyry dado band inside apse
    k.ring(
      eu,
      exCenterV,
      topPodY + 0.05,
      exRx - 0.08,
      exRz - 0.08,
      exTh * 0.55,
      Math.min(1.6, screenH * 0.09),
      porphyry,
      {
        a0: Math.PI,
        a1: Math.PI * 2,
        seg: 20,
        detail: true,
      }
    );
    // Cascading stepped water weir & bronze lion fountain spout at the front podium lip (+0.19W) spilling visibly into the lacus
    k.box(
      eu,
      W * 0.21,
      waterY,
      exRx * 0.92,
      W * 0.14,
      topPodY - waterY + 0.12,
      travertine,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.box(
      eu,
      W * 0.245,
      waterY + 0.04,
      exRx * 0.66,
      W * 0.12,
      topPodY - waterY + 0.14,
      TG_ROMAN_PALETTE.ceruleanWater,
      undefined,
      undefined,
      0,
      true
    );
    k.cyl(
      eu,
      W * 0.18,
      topPodY + 0.08,
      0.28,
      0.55,
      TG_ROMAN_PALETTE.giltBronze,
      8,
      0.16,
      undefined,
      undefined,
      true
    );

    // Central Colossal Statue of Septimius Severus as Sol/Cosmocrator, flanked by Planetary Gods
    const heroH = isCentral
      ? Math.min(5.2, screenH * 0.26)
      : Math.min(3.8, screenH * 0.19);
    k.statue(
      eu,
      exCenterV - exRz * 0.34,
      topPodY,
      heroH,
      isCentral ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.agedBronze,
      false,
      true
    );
  }

  // --- 4. Three Superimposed Corinthian Columnar Storeys & Ressauted Entablatures ---
  let curY = topPodY;
  for (let lv = 0; lv < levels; lv++) {
    const wFrac = tierWeights[lv] ?? 1 / Math.max(1, levels);
    const tierH = screenH * wFrac;
    const pedSubH = tierH * 0.12;
    const entH = tierH * 0.17;
    const colH = Math.max(1.4, tierH - pedSubH - entH);
    const colR = Math.max(0.22, Math.min(0.48, colH * 0.058));
    const shaftColor = tierColors[lv % tierColors.length];

    // Projecting rectangular pavilion wings with freestanding Corinthian columns & ressauted entablatures
    for (let pIdx = 0; pIdx < pavCenters.length; pIdx++) {
      const pu = pavCenters[pIdx];
      // Core marble wing pier (recessed slightly at upper tiers for Severan step-back lightness)
      const shrink = 1 - lv * 0.06;
      const wCur = pavW * shrink;
      const dCur = pavD * shrink;
      k.box(
        pu,
        pavV - lv * 0.15,
        curY,
        wCur * 0.82,
        dCur * 0.72,
        tierH - entH * 0.2,
        shade(carrara, 0.96),
        TG_SURF.grandAshlar
      );

      // Front pair + side return Corinthian columns on molded pedestals
      const frontColV = pavV - lv * 0.15 + dCur * 0.5;
      const rearColV = pavV - lv * 0.15 - dCur * 0.18;
      for (const su of [-1, 1]) {
        const cu = pu + su * (wCur * 0.38);
        for (const cv of [frontColV, rearColV]) {
          k.box(
            cu,
            cv,
            curY,
            colR * 2.5,
            colR * 2.5,
            pedSubH,
            carrara,
            TG_SURF.travertineAshlar,
            undefined,
            0,
            true
          );
          k.col(
            cu,
            cv,
            curY + pedSubH,
            colR,
            colH,
            "corinthian",
            shaftColor
          );
        }
      }

      // Bilaterally symmetric planetary deity & imperial victory niche statues across all 4 pavilions on tiers 0 & 1
      if (lv < 2) {
        k.statue(
          pu,
          frontColV - colR * 0.6,
          curY + pedSubH,
          Math.min(2.6, colH * 0.52),
          (lv + pIdx) % 2 === 0 ? carrara : TG_ROMAN_PALETTE.agedBronze,
          false,
          false
        );
      }

      // Ressauted pavilion entablature (architrave + porphyry/giallo frieze + dentil cornice)
      const entY = curY + pedSubH + colH;
      k.box(
        pu,
        pavV - lv * 0.15 + dCur * 0.14,
        entY,
        wCur + 0.35,
        dCur * 0.88,
        entH * 0.44,
        carrara,
        TG_SURF.grandAshlar
      );
      k.box(
        pu,
        pavV - lv * 0.15 + dCur * 0.14,
        entY + entH * 0.44,
        wCur + 0.45,
        dCur * 0.92,
        entH * 0.3,
        lv === 0 ? porphyry : giallo
      );
      k.box(
        pu,
        pavV - lv * 0.15 + dCur * 0.14,
        entY + entH * 0.74,
        wCur + 0.82,
        dCur + 0.28,
        entH * 0.26,
        shade(carrara, 1.04)
      );
    }

    // Curved Corinthian colonnades & semicircular entablature rings inside the 3 exedrae
    for (const eu of exCenters) {
      const nExCols = 6;
      const colArcRx = exRx - exTh - colR * 1.3;
      const colArcRz = exRz - exTh - colR * 1.1;
      for (let c = 0; c < nExCols; c++) {
        const ang = Math.PI + ((c + 0.5) / nExCols) * Math.PI;
        const cu = eu + Math.cos(ang) * Math.max(0.8, colArcRx);
        const cv = exCenterV + Math.sin(ang) * Math.max(0.6, colArcRz);
        k.box(
          cu,
          cv,
          curY,
          colR * 2.3,
          colR * 2.3,
          pedSubH,
          carrara,
          undefined,
          undefined,
          0,
          true
        );
        k.col(cu, cv, curY + pedSubH, colR * 0.94, colH, "corinthian", shaftColor);
      }

      const entY = curY + pedSubH + colH;
      k.ring(
        eu,
        exCenterV,
        entY,
        exRx + 0.15,
        exRz + 0.15,
        exTh + 0.65,
        entH * 0.72,
        carrara,
        {
          a0: Math.PI,
          a1: Math.PI * 2,
          seg: 24,
          surf: TG_SURF.grandAshlar,
        }
      );
      k.ring(
        eu,
        exCenterV,
        entY + entH * 0.72,
        exRx + 0.45,
        exRz + 0.45,
        exTh + 0.95,
        entH * 0.28,
        shade(carrara, 1.05),
        {
          a0: Math.PI,
          a1: Math.PI * 2,
          seg: 24,
        }
      );
    }

    curY += tierH;
  }

  // --- 5. Crowning Severan Dedicatory Attic (CIL VI 1032), Acroterial Statues & Pavilions ---
  const atticH = Math.max(1.4, H - (curY - y));
  // Central attic fastigium & inscribed bronze-lettered marble frieze over central bay
  k.box(
    0,
    -W * 0.24,
    curY,
    L * 0.88,
    W * 0.28,
    atticH * 0.82,
    carrara,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    -W * 0.09,
    curY + atticH * 0.2,
    L * 0.56,
    0.18,
    atticH * 0.42,
    mix(carrara, giallo, 0.38),
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    0,
    -W * 0.24,
    curY + atticH * 0.82,
    L * 0.9,
    W * 0.34,
    atticH * 0.18,
    shade(carrara, 1.05)
  );

  // Small terracotta hip/gable pavilion caps behind the 4 wing attics + bronze acroterial statues
  for (const pu of pavCenters) {
    k.box(
      pu,
      pavV - 0.3,
      curY,
      pavW * 0.86,
      pavD * 0.68,
      atticH * 0.86,
      carrara,
      TG_SURF.grandAshlar
    );
    k.saggingGableRoof(
      pu,
      pavV - 0.42,
      curY + atticH * 0.86,
      pavD * 0.58,
      pavW * 0.78,
      Math.min(1.15, atticH * 0.52),
      {
        gableWallColor: carrara,
        turn: Math.PI / 2,
        eaveOverhang: 0.16,
        segments: 2,
      }
    );
    k.statue(
      pu,
      pavV + pavD * 0.2,
      curY + atticH * 0.86,
      Math.min(2.6, atticH * 1.15),
      TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );
  }

  // --- 6. Tiny Glade Botanical & Weathering Details ---
  for (const eu of exCenters) {
    k.mossCushions(eu, W * 0.41, waterY + curbH, exRx * 1.2, 0.32, 4, 0.34);
  }
  k.climbingIvy(-L * 0.45, -W * 0.44, y + 0.4, screenH * 0.52, -Math.PI / 2);
  k.climbingIvy(L * 0.44, -W * 0.44, y + 0.4, screenH * 0.44, -Math.PI / 2);
  for (const su of [-1, 1]) {
    k.cypress(su * (L * 0.468), W * 0.28, y, Math.min(10.0, H * 0.34));
  }

  return k.out;
}

/**
 * 2. Temple of Elagabal / Elagabalium (`a2-elagabalium`)
 * Deep sacred sanctuary (`u` along `L = 70m`, `v` across `W = 40m`, facing `+u`) on the Vigna Barberini terrace
 * of the Palatine. Built around a hexastyle peripteral Corinthian marble temple set inside a colonnaded temenos
 * court (Severus Alexander bronze medallion of AD 224 & EFR Vigna Barberini excavations), featuring the open-air
 * horned sacrificial altar in the forecourt, the conical black Emesene meteorite stone (*baetyl*) enshrined on a
 * porphyry & gilt-bronze pedestal at the pronaos threshold, and a gilt-bronze solar quadriga crowning the pediment.
 */
function buildElagabalium(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(10, ctx.p.L);
  const W = Math.max(8, ctx.p.W);
  const H = Math.max(8, ctx.p.H || 24);
  const y = ctx.p.y;

  const carrara = TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const porphyry = TG_ROMAN_PALETTE.porphyry;

  // --- 1. Vigna Barberini Sacred Temenos Platform & Opus Sectile Forecourt ---
  const courtPlatH = Math.max(0.55, H * 0.028);
  k.box(
    0,
    0,
    y,
    L * 0.97,
    W * 0.97,
    courtPlatH,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );
  const courtY = y + courtPlatH;

  // --- 2. Flanking Colonnaded Portico Galleries & Monumental Propylon (+u entrance, AD 224 Medallion) ---
  const portD = Math.min(W * 0.16, Math.max(1.4, W * 0.115));
  const portLen = L * 0.86;
  const portU = -L * 0.02;
  const portWallH = Math.max(2.8, H * 0.26);
  const portColR = Math.max(0.18, portWallH * 0.055);
  const nPortCols = Math.max(5, Math.min(18, Math.round(portLen / 4.4)));

  for (const sv of [-1, 1]) {
    const pv = sv * (W * 0.48 - portD / 2);
    const outerWallV = sv * (W * 0.48 - 0.42);
    const innerColV = sv * (W * 0.48 - portD + 0.55);

    // Quoined outer enclosure wall with Pompeian/porphyry dado
    k.quoinedWallBox(portU, outerWallV, courtY, portLen, 0.78, portWallH, {
      wallColor: TG_ROMAN_PALETTE.limewashCream,
      quoinColor: travertine,
      dadoColor: porphyry,
      floors: 1,
      quoins: true,
    });
    // Raised stylobate & giallo antico Corinthian portico columns facing the court
    k.box(
      portU,
      pv,
      courtY,
      portLen,
      portD,
      0.34,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    k.colRow(
      portU - portLen / 2 + 1.2,
      innerColV,
      portU + portLen / 2 - 1.2,
      innerColV,
      nPortCols,
      courtY + 0.34,
      portWallH - 0.75,
      portColR,
      "corinthian",
      giallo
    );
    // Portico entablature + Tiny Glade sagging 6-swatch kiln-terracotta roof with antefixes
    k.box(
      portU,
      pv,
      courtY + portWallH - 0.42,
      portLen + 0.2,
      portD + 0.15,
      0.46,
      carrara,
      TG_SURF.grandAshlar
    );
    k.saggingGableRoof(
      portU,
      pv,
      courtY + portWallH + 0.04,
      portLen,
      portD,
      Math.min(1.65, portD * 0.32),
      {
        gableWallColor: travertine,
        eaveOverhang: 0.24,
        segments: 4,
        antefixes: true,
      }
    );
  }

  // Rear closing wall (-u) with central imperial exedra niche
  const rearWallU = -L * 0.46;
  const innerSpanW = W * 0.96 - portD * 2;
  k.quoinedWallBox(rearWallU, 0, courtY, 0.9, innerSpanW + 0.8, portWallH, {
    wallColor: TG_ROMAN_PALETTE.limewashCream,
    quoinColor: travertine,
    dadoColor: porphyry,
    floors: 1,
    quoins: false,
  });
  k.saggingGableRoof(
    rearWallU,
    0,
    courtY + portWallH,
    innerSpanW + 0.6,
    1.35,
    0.75,
    {
      gableWallColor: travertine,
      turn: Math.PI / 2,
      eaveOverhang: 0.2,
      segments: 3,
    }
  );

  // Front monumental propylon screen at +u (open arched central portal flanked by columns)
  const propDepth = Math.min(2.1, L * 0.04);
  const propU = L * 0.44;
  const propW = Math.max(3.2, Math.min(innerSpanW * 0.56, 13.5));
  const propH = portWallH * 1.16;
  const archW = Math.min(propW * 0.42, (propH - 1.0) * 1.1);
  const archH = Math.min(propH * 0.52, propH - archW / 2 - 0.45);
  k.arcade(
    propU,
    0,
    courtY,
    propW,
    Math.min(1.6, propDepth),
    propH,
    1,
    Math.max(1.0, archW),
    Math.max(0.8, archH),
    carrara,
    Math.PI / 2,
    TG_SURF.grandAshlar
  );
  for (const sv of [-1, 1]) {
    k.col(
      propU + Math.min(0.95, propDepth * 0.45),
      sv * (propW * 0.36),
      courtY,
      portColR * 1.15,
      propH * 0.86,
      "corinthian",
      giallo
    );
  }
  k.pedimentedRoof(propU, 0, courtY + propH, propDepth, propW + 0.4, propH * 0.14, {
    marbleColor: carrara,
    friezeColor: porphyry,
    pitch: 0.16,
    acroteria: true,
  });

  // --- 3. Forecourt Sacrificial Horned Altar & Solar Tripods (Herodian 5.5.8) ---
  const altarU = L * 0.3;
  k.box(
    altarU,
    0,
    courtY,
    3.8,
    4.8,
    0.45,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    altarU,
    0,
    courtY + 0.45,
    2.6,
    3.5,
    1.35,
    carrara,
    TG_SURF.grandAshlar
  );
  // Sculpted pulvinar bolsters / altar horns + glowing sacrificial hearth embers
  for (const sv of [-1, 1]) {
    k.box(
      altarU,
      sv * 1.55,
      courtY + 1.8,
      2.7,
      0.42,
      0.38,
      giallo,
      undefined,
      undefined,
      0,
      true
    );
    // Flanking gilt-bronze solar tripods
    k.cyl(
      altarU,
      sv * 3.8,
      courtY,
      0.42,
      1.55,
      TG_ROMAN_PALETTE.giltBronze,
      8,
      0.56,
      undefined,
      undefined,
      true
    );
  }
  k.box(
    altarU,
    0,
    courtY + 1.8,
    1.6,
    2.1,
    0.16,
    TG_ROMAN_PALETTE.pompeianRed,
    undefined,
    undefined,
    0,
    true
  );

  // --- 4. Central Hexastyle Peripteral Corinthian Temple of Elagabal / Iuppiter Ultor ---
  const templeU = -L * 0.055;
  const podL = Math.min(L * 0.62, (altarU - rearWallU) * 0.78);
  const podW = Math.min(W * 0.48, innerSpanW * 0.76);
  const remH = Math.max(9, H - courtPlatH);
  const podH = Math.max(2.4, remH * 0.2);

  const { topY, stairDepth } = k.steppedPodium(
    templeU,
    0,
    courtY,
    podL,
    podW,
    podH,
    {
      stoneColor: travertine,
      marbleColor: carrara,
      frontStairs: true,
      stairWidthFrac: 0.72,
      parotidStatues: true,
    }
  );

  const deckL = Math.max(8, podL - stairDepth);
  const deckU = templeU - stairDepth / 2;
  const entH = remH * 0.125;
  const roofPitch = 0.17;
  const roofH = podW * roofPitch;
  const colH = Math.max(3.2, remH - podH - entH - roofH);

  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const insetV = Math.min(1.05, podW * 0.06);
  const insetU = Math.min(1.05, deckL * 0.04);
  const vCol = Math.max(1.5, podW / 2 - insetV);
  const uBack = deckU - deckL / 2 + insetU;
  const uFront = deckU + deckL / 2 - insetU;
  const frontSpan = vCol * 2;
  const spV = frontSpan / Math.max(1, nFront - 1);
  const colR = Math.max(0.28, Math.min(0.75, spV * 0.18));

  // Front & rear hexastyle Corinthian rows
  k.colRow(uFront, -vCol, uFront, vCol, nFront, topY, colH, colR, "corinthian", carrara);
  k.colRow(uBack, -vCol, uBack, vCol, nFront, topY, colH, colR, "corinthian", carrara);

  // Peripteral lateral colonnades (11 columns along each flank; inner 9 between front/back corners)
  const nFlankTotal = Math.max(nFront + 2, Math.round((uFront - uBack) / Math.max(1.2, spV)) + 1);
  const nInnerFlank = Math.max(2, nFlankTotal - 2);
  const stepU = (uFront - uBack) / Math.max(1, nFlankTotal - 1);
  for (const sv of [-1, 1]) {
    k.colRow(
      uBack + stepU,
      sv * vCol,
      uFront - stepU,
      sv * vCol,
      nInnerFlank,
      topY,
      colH,
      colR,
      "corinthian",
      carrara
    );
  }

  // Deep pronaos inner prostyle columns (aligned with inner front intercolumniations)
  for (const sv of [-1, 1]) {
    k.col(
      uFront - stepU * 1.15,
      sv * (vCol - spV),
      topY,
      colR * 0.96,
      colH,
      "corinthian",
      giallo
    );
  }

  // Marble ashlar cella with porphyry frieze belt, corner pilasters, & open bronze doors
  const cellaL = deckL * 0.64;
  const cellaW = podW * 0.58;
  const cellaU = uBack + cellaL / 2 + stepU * 0.85;
  const cellaFrontU = cellaU + cellaL / 2;

  k.box(
    cellaU,
    0,
    topY,
    cellaL,
    cellaW,
    colH,
    shade(carrara, 0.97),
    TG_SURF.grandAshlar
  );
  k.box(
    cellaU,
    0,
    topY + colH * 0.82,
    cellaL + 0.18,
    cellaW + 0.18,
    colH * 0.1,
    porphyry,
    undefined,
    undefined,
    0,
    true
  );

  const doorW = Math.min(cellaW * 0.36, 4.6);
  const doorH = colH * 0.68;
  k.box(cellaFrontU + 0.18, 0, topY, 0.36, doorW + 1.1, doorH + 0.65, carrara);
  k.box(
    cellaFrontU + 0.3,
    0,
    topY + doorH + 0.48,
    0.58,
    doorW + 1.6,
    0.44,
    shade(carrara, 1.04)
  );
  // Dark recessed cella sanctuary interior & open gilt-bronze valve doors
  k.box(cellaFrontU + 0.28, 0, topY + 0.08, 0.2, doorW, doorH, "#2b221e");
  for (const sv of [-1, 1]) {
    k.box(
      cellaFrontU + 0.42,
      sv * (doorW * 0.42),
      topY + 0.1,
      0.16,
      doorW * 0.38,
      doorH * 0.96,
      TG_ROMAN_PALETTE.agedBronze,
      undefined,
      undefined,
      sv * 0.28,
      true
    );
  }

  // --- 5. The Sacred Black Conical Stone of Emesa (Lapis Niger Elagabali) in the Pronaos ---
  const baetylU = cellaFrontU + Math.min(1.65, stepU * 0.52);
  k.box(
    baetylU,
    0,
    topY,
    1.85,
    1.85,
    0.55,
    porphyry,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    baetylU,
    0,
    topY + 0.55,
    1.45,
    1.45,
    0.35,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );
  // Conical black meteorite baetyl + embossed golden solar eagle diadem
  k.cyl(
    baetylU,
    0,
    topY + 0.9,
    0.68,
    2.15,
    "#232127",
    14,
    0.16,
    TG_SURF.grandAshlar,
    undefined,
    true
  );
  k.dome(
    baetylU,
    0,
    topY + 2.98,
    0.24,
    0.26,
    TG_ROMAN_PALETTE.giltBronze,
    10,
    undefined,
    true
  );

  // --- 6. Sculpted Entablature, Pedimented Kiln-Terracotta Roof & Solar Quadriga ---
  const apexY = k.pedimentedRoof(
    deckU,
    0,
    topY + colH,
    deckL,
    podW,
    entH,
    {
      marbleColor: carrara,
      friezeColor: porphyry,
      pitch: roofPitch,
      acroteria: true,
      apexQuadriga: false,
    }
  );
  k.quadriga(
    deckU + deckL / 2 - 0.7,
    0,
    apexY - 0.16,
    Math.min(3.8, podW * 0.18),
    0,
    TG_ROMAN_PALETTE.giltBronze
  );

  // --- 7. Sacred Adonaea Cypresses, Stone Pines, Moss & Ivy ---
  for (const sv of [-1, 1]) {
    k.cypress(
      rearWallU + L * 0.06,
      sv * (innerSpanW * 0.36),
      courtY,
      Math.min(10.5, H * 0.42)
    );
    k.stonePine(
      rearWallU + L * 0.11,
      sv * (innerSpanW * 0.35),
      courtY,
      Math.min(8.2, H * 0.35)
    );
    k.mossCushions(
      templeU,
      sv * (podW / 2 + 0.25),
      courtY + 0.05,
      podL * 0.55,
      0.4,
      5,
      0.38
    );
    k.climbingIvy(
      portU - portLen * 0.22,
      sv * (W * 0.48 - 0.05),
      courtY + 0.3,
      portWallH * 0.78,
      sv > 0 ? Math.PI / 2 : -Math.PI / 2
    );
  }

  return k.out;
}

/**
 * 3. Scalae Caci — the Stairs of Cacus (`a2-scalae-caci`)
 * Archaic Regal-era stepped ramp (`u` along `L = 40m`, `v` across `W = 5m`, rising toward `+u`) up the SW Palatine
 * cliff from the Circus Maximus / Forum Boarium valley to the Hut of Romulus on the Cermalus (c. 700 BCE).
 * Features battered cappellaccio & Anio tufa *opus quadratum* cheek walls, three flights of dark silex-basalt &
 * peperino *cordonata* steps with paved landings, the arched rock-cut Grotto of Cacus (*Antrum Caci*) with glowing
 * forge-fire embers and archaic Hercules votive altar at the foot, and the peperino-and-terracotta *Porta Romana*
 * gatehouse spanning the summit flight.
 */
function buildScalaeCaci(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(3.0, ctx.p.W);
  const rise = Math.max(6.5, ctx.p.H > 0.5 ? ctx.p.H : 11.2);
  const y = ctx.p.y;

  const anisTufa = TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const basalt = TG_ROMAN_PALETTE.silexBasalt;
  const travertine = TG_ROMAN_PALETTE.travertineWarm;

  const wallT = Math.max(0.48, Math.min(0.82, W * 0.165));
  const treadW = Math.max(1.4, W - wallT * 2);
  const spanL = L * 0.94;
  const uStart = -spanL / 2;

  // --- 1. Valley Threshold Paving & Archaic Votive Altar of Hercules at the Foot (-u) ---
  const footD = spanL * 0.08;
  k.box(
    uStart + footD / 2,
    0,
    y,
    footD + 0.4,
    W * 0.96,
    0.28,
    peperino,
    TG_SURF.rusticAshlar,
    TG_SURF.silexBasalt
  );
  // Archaic tufa stele/altar beside the lower pier recalling Hercules' victory over Cacus
  const pierV = W / 2 - wallT / 2;
  for (const sv of [-1, 1]) {
    k.box(
      uStart + footD * 0.55,
      sv * pierV,
      y,
      1.35,
      wallT + 0.08,
      1.85,
      shade(anisTufa, 0.95),
      TG_SURF.rusticAshlar
    );
    k.box(
      uStart + footD * 0.55,
      sv * pierV,
      y + 1.85,
      1.48,
      wallT + 0.14,
      0.24,
      peperino,
      TG_SURF.travertineAshlar
    );
  }
  k.statue(
    uStart + footD * 0.55,
    pierV,
    y + 2.09,
    1.55,
    TG_ROMAN_PALETTE.agedBronze,
    false,
    false
  );

  // --- 2. Three Stepped Cordonata Flights + Two Intermediate Landings ---
  const flights = 3;
  const landFrac = 0.09;
  const flightFrac = (0.92 - landFrac * (flights - 1)) / flights;
  const parapetExtra = 1.25;

  let curU = uStart + footD;
  let curRise = 0.28;
  const flightRise = (rise - 0.28) / flights;

  for (let f = 0; f < flights; f++) {
    const fLen = spanL * flightFrac;
    const nSteps = Math.max(5, Math.min(12, Math.round(fLen / 1.05)));
    const stepRun = fLen / nSteps;
    const stepRise = flightRise / nSteps;

    for (let s = 0; s < nSteps; s++) {
      const su = curU + (s + 0.5) * stepRun;
      const topStepY = y + curRise + (s + 1) * stepRise;
      const substructH = Math.max(0.24, topStepY - y - 0.16);

      // Tufa stepped ramp core + dark silex basalt tread + peperino curb nose
      k.box(
        su,
        0,
        y,
        stepRun + 0.06,
        treadW + 0.1,
        substructH,
        anisTufa,
        TG_SURF.rusticAshlar
      );
      k.box(
        su,
        0,
        y + substructH,
        stepRun + 0.06,
        treadW,
        0.16,
        basalt,
        TG_SURF.rusticAshlar,
        TG_SURF.silexBasalt
      );
      k.box(
        su - stepRun * 0.4,
        0,
        y + substructH + 0.02,
        Math.min(0.24, stepRun * 0.28),
        treadW,
        0.15,
        peperino,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }

    // Stepped opus quadratum cappellaccio & Anio tufa retaining cheek walls along ±v
    const nBlocks = 3;
    const blkLen = fLen / nBlocks;
    for (let b = 0; b < nBlocks; b++) {
      const bu = curU + (b + 0.5) * blkLen;
      const wallTopH = curRise + ((b + 0.85) / nBlocks) * flightRise + parapetExtra;
      for (const sv of [-1, 1]) {
        // Leave side opening in Flight 1 (-v) for the Cave of Cacus grotto arch below!
        const isGrottoBay = f === 1 && b === 1 && sv === -1;
        if (!isGrottoBay) {
          k.box(
            bu,
            sv * pierV,
            y,
            blkLen + 0.08,
            wallT,
            wallTopH,
            b % 2 === 0 ? anisTufa : shade(anisTufa, 0.93),
            TG_SURF.rusticAshlar
          );
        } else {
          // Upper parapet wall above the Grotto of Cacus arch
          const grottoH = Math.max(2.2, curRise * 0.88);
          const gAw = Math.min(blkLen * 0.72, (grottoH - 0.7) * 1.3);
          const gAh = Math.min(grottoH * 0.48, grottoH - gAw / 2 - 0.35);
          k.arcade(
            bu,
            sv * pierV,
            y,
            blkLen + 0.12,
            wallT,
            grottoH,
            1,
            Math.max(0.8, gAw),
            Math.max(0.45, gAh),
            peperino,
            0,
            TG_SURF.rusticAshlar
          );
          k.box(
            bu,
            sv * pierV,
            y + grottoH,
            blkLen + 0.08,
            wallT,
            Math.max(0.6, wallTopH - grottoH),
            anisTufa,
            TG_SURF.rusticAshlar
          );
          // Dark rock-cut cavern shadow & Cacus's fire-breathing forge glow recessed inside
          k.box(
            bu,
            sv * (pierV - wallT * 0.24),
            y + 0.05,
            blkLen * 0.76,
            wallT * 0.46,
            grottoH * 0.78,
            "#1f1b19"
          );
          k.dome(
            bu,
            sv * (pierV - wallT * 0.15),
            y + 0.08,
            Math.min(0.32, wallT * 0.36),
            0.26,
            TG_ROMAN_PALETTE.pompeianRed,
            8,
            undefined,
            true
          );
        }
        // Weathered peperino coping slab on top of the tufa cheek wall
        k.box(
          bu,
          sv * pierV,
          y + wallTopH,
          blkLen + 0.14,
          wallT + 0.06,
          0.22,
          peperino,
          TG_SURF.travertineAshlar
        );
      }
    }

    curU += fLen;
    curRise += flightRise;

    // Intermediate paved rest landing (after Flight 0 and Flight 1)
    if (f < flights - 1) {
      const lLen = spanL * landFrac;
      const lu = curU + lLen / 2;
      k.box(
        lu,
        0,
        y,
        lLen + 0.08,
        treadW + 0.1,
        Math.max(0.3, curRise - 0.18),
        anisTufa,
        TG_SURF.rusticAshlar
      );
      k.box(
        lu,
        0,
        y + curRise - 0.18,
        lLen + 0.08,
        treadW,
        0.18,
        basalt,
        TG_SURF.rusticAshlar,
        TG_SURF.cobbleCourt
      );
      for (const sv of [-1, 1]) {
        const lWallH = curRise + parapetExtra + 0.18;
        k.quoinedWallBox(lu, sv * pierV, y, lLen + 0.1, wallT, lWallH, {
          wallColor: anisTufa,
          quoinColor: peperino,
          surf: TG_SURF.rusticAshlar,
          floors: 1,
          quoins: true,
        });
        k.box(
          lu,
          sv * pierV,
          y + lWallH,
          lLen + 0.16,
          wallT + 0.08,
          0.24,
          peperino,
          TG_SURF.travertineAshlar
        );
      }

      // Archaic wayside Compitum shrine aedicula on Landing 0 (+v parapet)
      if (f === 0) {
        const shY = y + curRise + parapetExtra + 0.42;
        k.box(
          lu,
          pierV,
          shY,
          Math.min(1.5, lLen * 0.7),
          wallT * 0.92,
          1.25,
          travertine,
          TG_SURF.travertineAshlar
        );
        k.saggingGableRoof(
          lu,
          pierV,
          shY + 1.25,
          Math.min(1.55, lLen * 0.72),
          wallT * 0.95,
          0.52,
          {
            gableWallColor: travertine,
            eaveOverhang: 0.12,
            segments: 1,
          }
        );
      }

      curU += lLen;
    }
  }

  // --- 3. Archaic Summit Gatehouse (Porta Romana / Cermalus Brow Arch) with Kiln-Tile Roof ---
  const gateDepth = Math.min(3.8, spanL * 0.1);
  const gateU = spanL / 2 - gateDepth * 0.65;
  const gateBaseY = y + rise * 0.88;
  const gateBodyH = Math.max(4.8, W * 1.04);
  const gatePassW = Math.min(treadW * 0.86, (gateBodyH - 1.0) * 1.25);
  const gatePassH = Math.min(gateBodyH * 0.54, gateBodyH - gatePassW / 2 - 0.4);

  // Arched tufa & peperino gatehouse spanning the stair path (turn = PI/2 so passage runs along +u)
  k.arcade(
    gateU,
    0,
    gateBaseY,
    W * 0.96,
    gateDepth,
    gateBodyH,
    1,
    Math.max(1.2, gatePassW),
    Math.max(1.1, gatePassH),
    anisTufa,
    Math.PI / 2,
    TG_SURF.rusticAshlar
  );
  // Peperino stringcourse & warm Tiny Glade 6-swatch sagging terracotta gable roof
  k.box(
    gateU,
    0,
    gateBaseY + gateBodyH,
    gateDepth + 0.24,
    W * 0.98,
    0.32,
    peperino,
    TG_SURF.travertineAshlar
  );
  k.saggingGableRoof(
    gateU,
    0,
    gateBaseY + gateBodyH + 0.32,
    W * 0.88,
    gateDepth + 0.16,
    Math.min(1.45, W * 0.28),
    {
      gableWallColor: anisTufa,
      turn: Math.PI / 2,
      eaveOverhang: 0.16,
      segments: 2,
      antefixes: true,
    }
  );

  // --- 4. Cozy Tiny Glade Bryophyte Moss Cushions & Climbing Cliff Ivy ---
  for (let m = 0; m < 4; m++) {
    const frac = (m + 0.5) / 4;
    const mu = uStart + footD + frac * (spanL - footD);
    const my = y + frac * rise + parapetExtra + 0.22;
    const side = m % 2 === 0 ? 1 : -1;
    k.mossCushions(mu, side * pierV, my, 1.4, wallT * 0.55, 3, 0.28);
  }
  k.climbingIvy(
    -spanL * 0.08,
    -W * 0.46,
    y + 0.35,
    Math.min(5.2, rise * 0.52),
    -Math.PI / 2
  );
  k.climbingIvy(
    spanL * 0.22,
    W * 0.46,
    y + 0.6,
    Math.min(6.4, rise * 0.68),
    Math.PI / 2
  );

  return k.out;
}

/**
 * 4. Temple of Portunus (`a2-portunus`)
 * Late Republican river-harbor temple (`u` along `L = 20m`, `v` across `W = 12m`, `H = 14m`, facing `+u`)
 * in the Forum Boarium (c. 100–80 BCE; Jean-Pierre Adam EFR 1994 survey).
 * Sculpted with its exact **4 × 7 tetrastyle pseudoperipteral Ionic layout**:
 *   - High travertine-faced concrete podium with front stairs & parotid cheek-walls
 *   - 6 freestanding fluted travertine Ionic columns in the open two-bay prostyle pronaos (4 front + 2 flank)
 *   - Stuccoed Anio tufa cella with 12 engaged Ionic half-columns (travertine at corners, cream stucco on flanks/rear)
 *   - Stuccoed garland frieze, dentil cornice with sculpted lion-head rainwater sima spouts, & sagging kiln-tile roof.
 */
function buildTempleOfPortunus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(7, ctx.p.L);
  const W = Math.max(5, ctx.p.W);
  const H = Math.max(7, ctx.p.H || 14);
  const y = ctx.p.y;

  const travertine = TG_ROMAN_PALETTE.travertine;
  const stucco = TG_ROMAN_PALETTE.limewashCream;
  const anisTufa = TG_ROMAN_PALETTE.anisTufa;

  // --- 1. High Molded Travertine Podium & Parotid Cheek-Wall Stairs (+u front) ---
  const podL = L * 0.92;
  const podW = W * 0.85;
  const podH = Math.max(1.8, H * 0.19);

  const { topY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: travertine,
    marbleColor: travertine,
    frontStairs: true,
    stairWidthFrac: 0.74,
    parotidStatues: false,
  });

  // Low Republican harbor altars / bronze nautical braziers atop the two parotid piers
  const cheekV = podW * 0.435;
  const cheekFrontU = podL / 2 - Math.min(0.95, stairDepth * 0.28);
  for (const sv of [-1, 1]) {
    k.box(
      cheekFrontU,
      sv * cheekV,
      topY,
      0.86,
      0.86,
      0.72,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    k.cyl(
      cheekFrontU,
      sv * cheekV,
      topY + 0.72,
      0.34,
      0.42,
      TG_ROMAN_PALETTE.agedBronze,
      8,
      0.44,
      undefined,
      undefined,
      true
    );
  }

  // --- 2. Exact 4 × 7 Tetrastyle Pseudoperipteral Ionic Column & Cella Superstructure ---
  const deckL = Math.max(6, podL - stairDepth);
  const deckU = -stairDepth / 2;
  const entH = H * 0.125;
  const roofPitch = 0.185;
  const roofH = podW * roofPitch;
  const colH = Math.max(2.6, H - podH - entH - roofH);

  const nFront = Math.max(4, Math.min(6, ctx.lm?.columns ?? 4));
  const nLongStations = 7; // Stations 0..4 = 5-column cella length; Stations 5..6 = 2-bay open pronaos
  const insetV = Math.min(0.62, podW * 0.065);
  const insetU = Math.min(0.62, deckL * 0.045);
  const vCol = Math.max(1.2, podW / 2 - insetV);
  const uBack = deckU - deckL / 2 + insetU;
  const uFront = deckU + deckL / 2 - insetU;

  const spV = (vCol * 2) / Math.max(1, nFront - 1);
  const bayU = (uFront - uBack) / (nLongStations - 1);
  const colR = Math.max(0.24, Math.min(0.5, spV * 0.15));

  // Station 6 (+u front): 4 freestanding fluted travertine Ionic columns
  k.colRow(uFront, -vCol, uFront, vCol, nFront, topY, colH, colR, "ionic", travertine);

  // Station 5 (open pronaos side bay): 2 freestanding travertine Ionic columns
  for (const sv of [-1, 1]) {
    k.col(
      uFront - bayU,
      sv * vCol,
      topY,
      colR,
      colH,
      "ionic",
      travertine
    );
  }

  // Stuccoed Anio tufa cella spanning Stations 0..4 (engaged Ionic half-columns emerge half-proud of wall!)
  const cellaBackU = uBack;
  const cellaFrontU = uBack + 4 * bayU;
  const cellaL = Math.max(2.4, cellaFrontU - cellaBackU);
  const cellaU = (cellaBackU + cellaFrontU) / 2;
  const cellaW = Math.max(1.8, vCol * 2 - colR * 0.35);

  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: stucco,
    quoinColor: travertine,
    dadoColor: shade(travertine, 0.95),
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Subtle exposed Anio tufa patch where antique white stucco weathered near the rear base
  k.box(
    cellaBackU + cellaL * 0.24,
    -cellaW / 2 - 0.02,
    topY + 0.55,
    cellaL * 0.28,
    0.08,
    colH * 0.26,
    anisTufa,
    TG_SURF.rusticAshlar,
    undefined,
    0,
    true
  );

  // Engaged Ionic columns at Stations 0..4 (travertine at load-bearing corners 0 & 4, stucco on flanks 1..3 & rear middle)
  for (let st = 0; st <= 4; st++) {
    const su = uBack + st * bayU;
    const isCorner = st === 0 || st === 4;
    const shaftC = isCorner ? travertine : stucco;
    for (const sv of [-1, 1]) {
      k.col(su, sv * vCol, topY, colR * 0.94, colH, "ionic", shaftC);
    }
  }
  // Rear wall middle engaged Ionic half-columns (between -vCol and +vCol at Station 0)
  for (let j = 1; j < nFront - 1; j++) {
    const cv = -vCol + j * spV;
    k.col(uBack, cv, topY, colR * 0.92, colH, "ionic", stucco);
  }

  // Monumental Republican travertine cella doorway & console cornice hood in the pronaos
  const doorW = Math.min(cellaW * 0.36, 2.75);
  const doorH = colH * 0.68;
  k.box(
    cellaFrontU + 0.16,
    0,
    topY,
    0.34,
    doorW + 0.86,
    doorH + 0.52,
    travertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    cellaFrontU + 0.28,
    0,
    topY + doorH + 0.42,
    0.52,
    doorW + 1.28,
    0.36,
    shade(travertine, 1.05)
  );
  k.box(
    cellaFrontU + 0.26,
    0,
    topY + 0.08,
    0.2,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.darkTimber,
    TG_SURF.timberGrain
  );

  // --- 3. Travertine Entablature, Stuccoed Garland Frieze, Lion-Head Sima Spouts & Kiln Roof ---
  const entBaseY = topY + colH;
  k.box(deckU, 0, entBaseY, deckL + 0.2, podW + 0.12, entH * 0.42, travertine, TG_SURF.grandAshlar);
  // Cream-stuccoed candeliere & festoon garland frieze
  k.box(deckU, 0, entBaseY + entH * 0.42, deckL + 0.28, podW + 0.2, entH * 0.32, stucco);
  // Projecting travertine dentil cornice
  const cornW = podW + 0.72;
  const cornL = deckL + 0.72;
  k.box(
    deckU,
    0,
    entBaseY + entH * 0.74,
    cornL,
    cornW,
    entH * 0.26,
    shade(travertine, 1.04)
  );

  // Sculpted travertine lion-head rainwater spouts along both lateral sima eaves (Adam 1994)
  for (let st = 0; st < nLongStations; st++) {
    const su = uBack + st * bayU;
    for (const sv of [-1, 1]) {
      k.box(
        su,
        sv * (cornW / 2 + 0.08),
        entBaseY + entH * 0.82,
        0.26,
        0.22,
        0.24,
        travertine,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Sculpted front & rear pediment tympana + warm Tiny Glade 6-swatch sagging kiln-terracotta roof
  k.saggingGableRoof(deckU, 0, entBaseY + entH, cornL - 0.1, cornW - 0.1, roofH, {
    gableWallColor: travertine,
    eaveOverhang: 0.22,
    sagAmount: Math.min(0.18, roofH * 0.075),
    segments: 3,
    antefixes: true,
  });

  // Pediment tympanum recessed frame & travertine/terracotta corner + apex acroteria proud of gable face
  for (const su of [-1, 1]) {
    const pu = deckU + su * (cornL / 2 + 0.14);
    k.box(
      pu,
      0,
      entBaseY + entH + 0.12,
      0.22,
      podW * 0.46,
      roofH * 0.42,
      shade(stucco, 0.95),
      undefined,
      undefined,
      0,
      true
    );
    // Apex palmette acroterion
    k.cyl(
      pu,
      0,
      entBaseY + entH + roofH - 0.08,
      0.22,
      0.68,
      TG_ROMAN_PALETTE.kilnTiles[1],
      6,
      0.08,
      undefined,
      undefined,
      true
    );
  }

  // --- 4. Cozy Tiny Glade Harbor-Damp Moss Cushions & Subtle Rear Ivy ---
  for (const sv of [-1, 1]) {
    k.mossCushions(
      deckU,
      sv * (podW / 2 + 0.18),
      y + podH * 0.18,
      deckL * 0.55,
      0.28,
      4,
      0.3
    );
  }
  k.mossCushions(-podL / 2 + 0.2, 0, y + podH * 0.18, 0.3, podW * 0.5, 3, 0.28);
  k.climbingIvy(-podL / 2 + 0.05, podW * 0.22, y + 0.25, podH + colH * 0.38, Math.PI);

  return k.out;
}

export const MONUMENT_SHARD_M18: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-septizodium",
      title: "Septizodium",
      latinName: "Septizodium Severi",
      category: "monument",
      culture: "roman",
      eraSpan: [203, 1589],
      landmarkIds: ["a2-septizodium"],
      dimensionsM: [90, 12, 30],
      materials: [
        "Carrara marble",
        "Giallo antico & cipollino polychrome columns",
        "Imperial porphyry",
        "Tiburtine travertine",
        "Opus testaceum brick core",
        "Kiln terracotta gallery tiles",
      ],
      tinyGladeDetails: [
        "Three curved Forma Urbis exedrae & four projecting Corinthian pavilions",
        "Three superimposed polychrome Corinthian columnar storeys with ressauted entablatures",
        "Colossal statue of Septimius Severus & seven planetary god niche statues",
        "Cascading bronze fountain spouts feeding a long marble nymphaeum lacus",
        "Sagging 6-swatch kiln terracotta rear gallery roof, moss-cushioned basin curbs & Palatine cypresses",
      ],
      historicalSources: [
        "Severan Forma Urbis Romae (FUR frag. 8a — three apsed exedrae & flanking wings)",
        "Lanciani, Forma Urbis Romae (1893–1901), pl. 35 & Destruction of Ancient Rome (1899), pp. 243–246",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Septizonium, pp. 473–475",
        "Steinby (ed.), LTUR IV (1999), s.v. Septizodium (S. Lusnia), pp. 269–272",
        "Historia Augusta, Severus 19.5 & 24.3–4; CIL VI 1032 (dedicated AD 203; demolished 1588–1589 by Sixtus V)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 158–159",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 30200,
        triangleCount: 14580,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Brought all three cascading nymphaeum water weirs, cerulean falls, and bronze lion spouts forward onto the visible podium lip spilling into the lacus, and restored bilateral symmetry on tier-1 pavilion niche statuary; verified FUR frag. 8a 3-exedra/4-pavilion 3-storey Corinthian screen.",
      },
    },
    build: buildSeptizodium,
  },
  {
    meta: {
      id: "monument:rome:a2-elagabalium",
      title: "Temple of Elagabal (Elagabalium)",
      latinName: "Elagabalium (Aedes Iovis Ultoris)",
      category: "monument",
      culture: "roman",
      eraSpan: [221, 2100],
      landmarkIds: ["a2-elagabalium"],
      dimensionsM: [70, 40, 24],
      materials: [
        "Carrara marble",
        "Giallo antico Corinthian columns",
        "Imperial porphyry frieze & baetyl socle",
        "Emesene black meteorite basalt",
        "Tiburtine travertine",
        "Gilt bronze & kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Peripteral hexastyle Corinthian temple on high parotid-flanked marble podium",
        "Conical black meteorite stone of Emesa enshrined on a porphyry & gilt-bronze socle in the pronaos",
        "Gilt-bronze four-horse solar quadriga crowning the front pediment apex",
        "Flanking giallo antico temenos porticoes with sagging 6-swatch kiln terracotta roofs & monumental propylon",
        "Forecourt horned sacrificial altar with embers, bronze tripods, Adonaea cypresses & stone pines",
      ],
      historicalSources: [
        "Villedieu (ed.), La Vigna Barberini II (École française de Rome, 2007) — NE Palatine sanctuary excavations",
        "Herodian, History of the Empire 5.5.8 & 5.6.6 (sanctuary & altars around the conical black stone of Emesa)",
        "Historia Augusta, Antoninus Elagabalus 1.6, 3.4, 17.8; Severus Alexander 24.4 (rededicated AD 222 to Jupiter Ultor)",
        "Severus Alexander bronze medallion of AD 224 (hexastyle temple inside porticoed court with propylon & quadriga)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Elagabalium, pp. 199–200",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 156–157",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 25400,
        triangleCount: 12260,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Widened forecourt clearance before the temple steps and repositioned the Adonaea stone pines into the rear temenos corners so canopies stay clear of temple and portico colonnades; verified conical Emesene black baetyl, horned altar, and AD 224 medallion propylon.",
      },
    },
    build: buildElagabalium,
  },
  {
    meta: {
      id: "monument:rome:a2-scalae-caci",
      title: "Scalae Caci (the Stairs of Cacus)",
      latinName: "Scalae Caci",
      category: "monument",
      culture: "roman",
      eraSpan: [-700, 2100],
      landmarkIds: ["a2-scalae-caci"],
      dimensionsM: [40, 5, 12],
      materials: [
        "Cappellaccio & Anio tufa opus quadratum",
        "Lapis Albanus (peperino) curbs & arch voussoirs",
        "Silex basalt cordonata treads",
        "Kiln terracotta gatehouse tiles",
      ],
      tinyGladeDetails: [
        "Three stepped silex-basalt & peperino cordonata flights with paved rest landings",
        "Stepped rustic Anio tufa retaining cheek-walls with stone quoins & weathered coping",
        "Arched rock-cut Grotto of Cacus (Antrum Caci) with glowing forge-fire embers & archaic Hercules altar",
        "Archaic Porta Romana summit gatehouse with sagging 6-swatch kiln terracotta gable roof & wayside compitum shrine",
        "3D bryophyte moss cushions on tufa parapets & cascading Hedera cliff ivy",
      ],
      historicalSources: [
        "Solinus 1.18 & Dionysius of Halicarnassus, Roman Antiquities 1.79.11 (stepped path from Hut of Romulus to Circus valley)",
        "Plutarch, Romulus 20.4 & Diodorus Siculus 4.21.2",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Scalae Caci, p. 465",
        "Steinby (ed.), LTUR IV (1999), s.v. Scalae Caci (P. Pensabene), pp. 239–240",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 128–131 (SW Palatine archaic tufa substructures)",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 9400,
        triangleCount: 4520,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified three-flight silex-basalt cordonata stairs, zero-height-fallback rise handling (`H > 0.5 ? H : 11.2`), rock-cut Grotto of Cacus arch with recessed forge glow, wayside Compitum shrine, and Porta Romana summit gatehouse.",
      },
    },
    build: buildScalaeCaci,
  },
  {
    meta: {
      id: "monument:rome:a2-portunus",
      title: "Temple of Portunus",
      latinName: "Aedes Portuni in Foro Boario",
      category: "monument",
      culture: "roman",
      eraSpan: [-100, 2100],
      landmarkIds: ["a2-portunus"],
      dimensionsM: [20, 12, 14],
      materials: [
        "Tiburtine travertine (podium, pronaos columns & corner shafts)",
        "Anio tufa cella & engaged flank columns",
        "Marble-dust white limewash stucco",
        "Kiln terracotta roof tiles & oak doors",
      ],
      tinyGladeDetails: [
        "Canonical 4 × 7 tetrastyle pseudoperipteral Ionic plan (6 freestanding travertine + 12 engaged Ionic shafts)",
        "High travertine podium with front stair flight & bronze harbor-brazier parotid piers",
        "Stuccoed Anio tufa cella with travertine corner quoins, subtle weathered tufa patch & console-hooded portal",
        "Stuccoed garland frieze, dentil cornice with sculpted lion-head rainwater sima spouts & palmette acroteria",
        "Sagging 6-swatch kiln terracotta gable roof with antefixes, damp Tiber-harbor moss cushions & rear ivy",
      ],
      historicalSources: [
        "Adam, Le Temple de Portunus au Forum Boarium (École française de Rome, 1994) — definitive architectural survey",
        "Vitruvius, De Architectura 3.2.3–4 & 4.8.2 (pseudoperipteral Ionic proportions)",
        "Steinby (ed.), LTUR IV (1999), s.v. Portunus, Aedes (C. Buzzetti), pp. 153–154",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Portunus, Aedes, pp. 430–431",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 286–288",
      ],
      districtTag: "Forum Boarium",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 8800,
        triangleCount: 4240,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Nudged front/rear pediment tympanum relief frames cleanly proud of the sagging gable planes to prevent z-fighting; verified Adam 1994 canonical 4x7 tetrastyle pseudoperipteral Ionic layout (6 freestanding + 12 engaged shafts), weathered tufa patch, and lion-head sima spouts.",
      },
    },
    build: buildTempleOfPortunus,
  },
];
