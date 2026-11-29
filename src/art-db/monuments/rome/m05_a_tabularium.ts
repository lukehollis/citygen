// Rome Monument Shard m05 — Western Forum Romanum & Capitoline Foot
// Bespoke Tiny Glade 3D blueprints for:
//   1. `a-tabularium`      — Tabularium (State Record Office of Q. Lutatius Catulus, 78 BC)
//   2. `a-carcer`          — Carcer and Tullianum (Mamertine Prison & Scalae Gemoniae, c. 600 BC)
//   3. `a-basilica-porcia` — Basilica Porcia (Cato the Elder's First Roman Basilica, 184–52 BC)

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// ============================================================================
// 1. TABULARIUM (`a-tabularium`) — 72m × 45m × 26m (`type: "portico"`, WIDE_FRONT)
//    Local frame: `u` runs SW (-L/2, Veiovis notch) to NE (+L/2, toward Concord/Carcer);
//                 `+v` (+W/2) faces SE down onto the Forum Romanum;
//                 `-v` (-W/2) rises onto the Capitoline Asylum / Campidoglio saddle.
// ============================================================================

function buildTabularium(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(24, ctx.p.L);
  const W = Math.max(18, ctx.p.W);
  const H = Math.max(14, ctx.p.H);
  const y = ctx.p.y;

  // Authentic Catulan 78 BC lithic palette (Delbrueck 1907; Claridge 2010):
  // Lapis Gabinus (sperone) & peperino substructure, Anio tufa inner walls, Tiburtine travertine capitals/imposts
  const gabineStone = mix(
    TG_ROMAN_PALETTE.peperino,
    TG_ROMAN_PALETTE.anisTufa,
    0.34
  );
  const anioTufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.65);
  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.5);

  // Vertical stratification across the 26m Capitoline substructure & archive superstructure
  const socleH = Math.max(0.9, H * 0.055);
  const subH = H * 0.385;
  const galH = H * 0.28;
  const upWallH = H * 0.195;
  const roofH = Math.max(1.4, H * 0.085);

  const y1 = y + socleH; // Top of rock-cut Capitoline socle
  const y2 = y1 + subH; // Floor of surviving 11-bay Tuscan/Doric gallery
  const y3 = y2 + galH; // Stylobate of upper Corinthian portico & state archive halls

  // --- 1. Capitoline Rock-Cut Foundation Plinth & SW Re-Entrant Notch of Veiovis ---
  // Continuous lower foundation course grounded at `y`, bounded strictly inside [-L/2, +L/2] x [-W/2, +W/2]
  k.box(
    0,
    0,
    y,
    L - 0.8,
    W - 0.8,
    socleH * 0.54,
    shade(gabineStone, 0.86),
    TG_SURF.rusticAshlar,
    TG_SURF.travertineAshlar
  );

  // Upper socle step along the full Forum front (+v) and NE Capitoline half, leaving SW Veiovis terrace recessed
  const frontDepth = W * 0.54;
  const vFrontBlock = W / 2 - 0.7 - frontDepth / 2;
  k.box(
    0,
    vFrontBlock,
    y + socleH * 0.54,
    L - 1.4,
    frontDepth,
    socleH * 0.46,
    shade(gabineStone, 0.92),
    TG_SURF.rusticAshlar,
    TG_SURF.travertineAshlar
  );

  // Rear Capitoline Asylum platform (u > -L * 0.20, sparing the famous SW re-entrant notch for the Temple of Veiovis)
  const notchL = L * 0.28;
  const rearMainL = L - 1.4 - notchL;
  const rearMainU = -L / 2 + 0.7 + notchL + rearMainL / 2;
  const rearDepth = W - 1.4 - frontDepth;
  const vRearBlock = -W / 2 + 0.7 + rearDepth / 2;
  k.box(
    rearMainU,
    vRearBlock,
    y + socleH * 0.54,
    rearMainL,
    Math.max(3.0, rearDepth + 0.4),
    socleH * 0.46 + subH * 0.42,
    shade(gabineStone, 0.9),
    TG_SURF.rusticAshlar,
    TG_SURF.marblePaving
  );

  // --- 2. Tier 1: Battered Lapis Gabinus Substructure & Via Pervia Corridor ---
  const subW = L - 1.8;
  const subD = frontDepth - 0.6;
  k.frustum(
    0,
    vFrontBlock - 0.1,
    y1,
    subW,
    subD,
    subH * 0.91,
    subW - 0.7,
    Math.max(4.0, subD - 0.65),
    gabineStone,
    TG_SURF.rusticAshlar
  );

  // Alternating peperino/travertine ashlar buttress strips marking the 11 structural vault bays
  const nBays = Math.max(5, Math.min(13, Math.round(L / 6.5))); // 72 / 6.5 => 11 bays!
  const galSpanW = L - 2.4;
  const bayW = galSpanW / Math.max(1, nBays);
  const vSubFace = vFrontBlock - 0.1 + subD / 2 - 0.22;

  for (let i = 0; i <= nBays; i++) {
    const bu = -galSpanW / 2 + i * bayW;
    const isCorner = i === 0 || i === nBays;
    k.box(
      bu,
      vSubFace,
      y1 + 0.08,
      isCorner ? 0.95 : 0.52,
      0.42,
      subH * 0.89,
      shade(gabineStone, isCorner ? 1.05 : 0.96),
      TG_SURF.grandAshlar,
      undefined,
      0,
      !isCorner
    );
  }

  // Horizontal mid-height ashlar stringcourse & 6 narrow Via Pervia light-slot windows (`fenestellae`)
  k.box(
    0,
    vFrontBlock - 0.1,
    y1 + subH * 0.46,
    subW - 0.2,
    subD - 0.1,
    0.34,
    shade(trav, 0.95),
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );

  for (let i = 0; i < nBays; i++) {
    const bu = -galSpanW / 2 + (i + 0.5) * bayW;
    if (i % 2 === 1) {
      // Narrow rectangular window embrasures lighting the internal Via Pervia passage
      k.box(
        bu,
        vSubFace + 0.08,
        y1 + subH * 0.53,
        Math.min(0.85, bayW * 0.18),
        0.28,
        Math.max(1.1, subH * 0.16),
        "#2d2926",
        undefined,
        undefined,
        0,
        true
      );
      k.box(
        bu,
        vSubFace + 0.12,
        y1 + subH * 0.53 + Math.max(1.1, subH * 0.16),
        Math.min(1.25, bayW * 0.26),
        0.34,
        0.26,
        trav,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Famous NE Forum postern doorway (leading to the 67 rock-cut steps into the Tabularium)
  const posternU = -galSpanW / 2 + (nBays - 1.5) * bayW;
  const posternH = Math.min(4.2, subH * 0.42);
  k.box(
    posternU,
    vSubFace + 0.16,
    y1,
    Math.min(2.3, bayW * 0.42),
    0.46,
    posternH + 0.55,
    trav,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    posternU,
    vSubFace + 0.26,
    y1 + 0.08,
    Math.min(1.55, bayW * 0.28),
    0.32,
    posternH,
    TG_ROMAN_PALETTE.darkTimber,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );
  // Flat lintel & semicircular travertine relieving arch extrados over the postern
  k.vault(
    posternU,
    vSubFace + 0.18,
    y1 + posternH + 0.55,
    0.44,
    Math.min(2.2, bayW * 0.4),
    0.68,
    travWarm,
    Math.PI / 2,
    TG_SURF.travertineAshlar,
    8,
    true
  );

  // Heavy projecting travertine podium cornice crowning the substructure
  k.box(
    0,
    vFrontBlock - 0.12,
    y2 - subH * 0.09,
    subW + 0.1,
    subD + 0.1,
    subH * 0.09,
    trav,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // --- 3. Tier 2: Surviving 11-Bay Doric/Tuscan Arcaded Gallery Facing the Forum ---
  const galArcH = galH * 0.83;
  const ent1H = galH * 0.17;
  const vGalArcade = W / 2 - 1.85;

  // Deep shadowy vaulted gallery interior & spine wall behind the open arches
  const spineDepth = Math.max(4.5, subD - 4.4);
  k.box(
    0,
    vFrontBlock - 1.4,
    y2,
    galSpanW - 1.2,
    spineDepth,
    galArcH,
    shade(anioTufa, 0.78),
    TG_SURF.grandAshlar
  );

  // 11 open peperino/Gabine-stone round arches (`arcade`) along the Forum front (+v)
  const galAw = Math.max(0.5, Math.min(bayW * 0.58, (galArcH - 0.55) * 1.4));
  const galAh = Math.max(0.35, Math.min(galArcH * 0.63, galArcH - galAw * 0.5 - 0.34));
  k.arcade(
    0,
    vGalArcade,
    y2,
    galSpanW,
    1.5,
    galArcH,
    nBays,
    galAw,
    galAh,
    gabineStone,
    0,
    TG_SURF.grandAshlar
  );

  // Return 3-bay gallery arcades on the SW (-u) and NE (+u) flanks
  const nSideBays = 3;
  const sideGalLen = Math.min(subD - 1.4, bayW * 3.1);
  const sideAw = Math.max(
    0.45,
    Math.min((sideGalLen / Math.max(1, nSideBays)) * 0.56, (galArcH - 0.55) * 1.4)
  );
  const sideAh = Math.max(0.35, Math.min(galArcH * 0.62, galArcH - sideAw * 0.5 - 0.34));
  for (const su of [-1, 1]) {
    k.arcade(
      su * (galSpanW / 2 - 0.65),
      vGalArcade - sideGalLen / 2 + 0.6,
      y2,
      sideGalLen,
      1.3,
      galArcH,
      nSideBays,
      sideAw,
      sideAh,
      gabineStone,
      Math.PI / 2,
      TG_SURF.grandAshlar
    );
  }

  // 12 Engaged Tuscan half-columns with travertine capitals/bases & continuous plinth blocks
  const colR1 = Math.min(0.42, bayW * 0.072);
  const vCol1 = vGalArcade + 0.72;
  k.colRow(
    -galSpanW / 2 + 0.35,
    vCol1,
    galSpanW / 2 - 0.35,
    vCol1,
    nBays + 1,
    y2 + 0.32,
    galArcH - 0.32,
    colR1,
    "tuscan",
    mix(gabineStone, trav, 0.45)
  );
  for (let i = 0; i <= nBays; i++) {
    const cu = -galSpanW / 2 + 0.35 + ((galSpanW - 0.7) * i) / Math.max(1, nBays);
    k.box(
      cu,
      vCol1,
      y2,
      colR1 * 2.5,
      colR1 * 2.2,
      0.34,
      trav,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }

  // Doric/Tuscan Entablature: travertine architrave, triglyph-metope frieze, and mutule cornice
  k.box(
    0,
    vFrontBlock - 0.15,
    y2 + galArcH,
    galSpanW + 0.3,
    subD - 0.3,
    ent1H * 0.38,
    trav,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    vFrontBlock - 0.15,
    y2 + galArcH + ent1H * 0.38,
    galSpanW + 0.4,
    subD - 0.2,
    ent1H * 0.36,
    shade(gabineStone, 0.98),
    TG_SURF.travertineAshlar
  );
  const nTriglyphs = nBays * 2 + 1;
  for (let i = 0; i < nTriglyphs; i++) {
    const tu =
      -galSpanW / 2 + 0.35 + ((galSpanW - 0.7) * i) / Math.max(1, nTriglyphs - 1);
    k.box(
      tu,
      vGalArcade + 0.86,
      y2 + galArcH + ent1H * 0.36,
      0.32,
      0.22,
      ent1H * 0.38,
      trav,
      undefined,
      undefined,
      0,
      true
    );
  }
  k.box(
    0,
    vFrontBlock - 0.15,
    y2 + galArcH + ent1H * 0.74,
    galSpanW + 0.85,
    subD + 0.2,
    ent1H * 0.26,
    shade(trav, 1.04),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // --- 4. Tier 3: Upper Corinthian Portico & State Archive Halls (Tabulae Publicae) ---
  const paraH = Math.max(0.55, upWallH * 0.14);
  const col2H = upWallH * 0.68;
  const ent2H = upWallH * 0.18;
  const hallW = galSpanW - 1.6;
  const hallD = Math.max(7.0, subD - 3.6);
  const vHallCenter = vFrontBlock - 0.75;

  // Continuous travertine balustrade/stylobate along the upper Forum loggia
  k.box(
    0,
    vGalArcade - 0.35,
    y3,
    galSpanW - 0.4,
    1.15,
    paraH,
    travWarm,
    TG_SURF.travertineAshlar
  );

  // Quoined Anio-tufa State Record Hall (`quoinedWallBox`) storing bronze laws & senatus consulta
  k.quoinedWallBox(0, vHallCenter, y3, hallW, hallD, upWallH, {
    wallColor: anioTufa,
    quoinColor: trav,
    dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
    surf: makeFacadeSurf(FACADE.temple, upWallH, y3, bayW, true),
    floors: 1,
    quoins: true,
  });

  // Upper 12-column Corinthian colonnade (`order: "corinthian"`) overlooking the Forum Romanum
  const vCol2 = vGalArcade - 0.32;
  const colR2 = Math.min(0.36, bayW * 0.062);
  k.colRow(
    -hallW / 2 + 0.4,
    vCol2,
    hallW / 2 - 0.4,
    vCol2,
    nBays + 1,
    y3 + paraH,
    col2H,
    colR2,
    "corinthian",
    marble
  );

  // Bronze statues of Roman censors & magistrates standing between the upper Corinthian columns
  for (let i = 1; i < nBays; i += 3) {
    const su = -galSpanW / 2 + (i + 0.5) * bayW;
    k.statue(
      su,
      vCol2 - 0.12,
      y3 + paraH,
      Math.min(2.2, col2H * 0.54),
      i % 2 === 0 ? TG_ROMAN_PALETTE.agedBronze : TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );
  }

  // Upper Corinthian entablature belt
  const yEnt2 = y3 + paraH + col2H;
  k.box(
    0,
    vFrontBlock - 0.5,
    yEnt2,
    hallW + 0.8,
    hallD + 2.2,
    ent2H * 0.55,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    vFrontBlock - 0.5,
    yEnt2 + ent2H * 0.55,
    hallW + 1.4,
    hallD + 2.8,
    ent2H * 0.45,
    shade(marble, 1.04),
    TG_SURF.travertineAshlar
  );

  // Sculpted 5-segment Tiny Glade sagging 6-swatch kiln terracotta roof over the main archive range
  const yRoofMain = y3 + upWallH;
  k.saggingGableRoof(0, vFrontBlock - 0.5, yRoofMain, hallW + 0.4, hallD + 1.8, roofH, {
    roofColor: ctx.roof,
    gableWallColor: anioTufa,
    sagAmount: Math.min(0.26, roofH * 0.1),
    eaveOverhang: 0.4,
    segments: 5,
    antefixes: true,
  });

  // --- 5. Capitoline Saddle Upper Archive Wings & Aerarium Pavilion (-v side) ---
  const yAsylum = y + socleH + subH * 0.42;
  const wingH = yRoofMain - yAsylum - 0.4;
  const wingW = Math.min(11.5, rearMainL * 0.26);
  const wingLen = Math.max(6.0, rearDepth - 1.2);
  const vWing = -W / 2 + 1.3 + wingLen / 2;

  for (const side of [-1, 1]) {
    const uWing =
      side < 0
        ? rearMainU - rearMainL / 2 + wingW / 2 + 0.4
        : rearMainU + rearMainL / 2 - wingW / 2 - 0.4;

    k.quoinedWallBox(uWing, vWing, yAsylum, wingW, wingLen, wingH, {
      wallColor: mix(anioTufa, TG_ROMAN_PALETTE.limewashOchre, 0.35),
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      surf: makeFacadeSurf(FACADE.office, wingH / 2, yAsylum, 3.6, true),
      floors: 2,
      quoins: true,
    });

    k.saggingGableRoof(
      uWing,
      vWing,
      yAsylum + wingH,
      wingLen - 0.4,
      wingW - 0.2,
      roofH * 0.88,
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: anioTufa,
        turn: Math.PI / 2,
        eaveOverhang: 0.34,
        segments: 3,
        antefixes: true,
      }
    );
  }

  // Interior Capitoline Asylum peristyle colonnade framing the archive court
  const courtSpan = Math.max(4.0, rearMainL - wingW * 2 - 2.4);
  const nCourtCols = Math.max(3, Math.round(courtSpan / 3.8));
  const vCourtCol = -W / 2 + 2.1;
  k.colRow(
    rearMainU - courtSpan / 2,
    vCourtCol,
    rearMainU + courtSpan / 2,
    vCourtCol,
    nCourtCols,
    yAsylum,
    wingH * 0.52,
    0.34,
    "tuscan",
    travWarm
  );
  k.box(
    rearMainU,
    vCourtCol,
    yAsylum + wingH * 0.52,
    courtSpan + 1.0,
    1.5,
    0.58,
    trav,
    TG_SURF.travertineAshlar
  );
  k.statue(
    rearMainU,
    vWing,
    yAsylum,
    2.8,
    TG_ROMAN_PALETTE.giltBronze,
    false,
    true
  );

  // --- 6. SW Re-Entrant Precinct of Veiovis ("Inter Duos Lucos", Vitruvius 4.8.4) ---
  const uNotch = -L / 2 + 1.1 + (notchL - 1.2) / 2;
  const vNotch = -W / 2 + 1.2 + Math.max(3.5, rearDepth - 1.2) / 2;
  const notchFloorH = socleH * 0.46 + 0.35;

  k.box(
    uNotch,
    vNotch,
    y + socleH * 0.54,
    Math.max(4.0, notchL - 1.4),
    Math.max(4.0, rearDepth - 1.0),
    notchFloorH,
    travWarm,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  const yVeiovis = y + socleH * 0.54 + notchFloorH;
  const shrineW = Math.min(8.6, notchL * 0.48);
  const shrineD = Math.min(5.2, rearDepth * 0.38);
  if (shrineW >= 3.5 && shrineD >= 2.8) {
    const shrinePodH = 1.15;
    const shrineColH = 3.2;
    k.box(
      uNotch - 0.6,
      vNotch + 0.6,
      yVeiovis,
      shrineW,
      shrineD,
      shrinePodH,
      trav,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.box(
      uNotch - 0.6,
      vNotch + 0.9,
      yVeiovis + shrinePodH,
      shrineW - 0.6,
      shrineD * 0.66,
      shrineColH,
      marble,
      TG_SURF.grandAshlar
    );
    // Transverse tetrastyle pronaos facing the Asylum (-v), per Vitruvius 4.8.4
    k.colRow(
      uNotch - 0.6 - shrineW * 0.32,
      vNotch + 0.6 - shrineD * 0.42,
      uNotch - 0.6 + shrineW * 0.32,
      vNotch + 0.6 - shrineD * 0.42,
      4,
      yVeiovis + shrinePodH,
      shrineColH,
      0.24,
      "ionic",
      marble
    );
    k.saggingGableRoof(
      uNotch - 0.6,
      vNotch + 0.7,
      yVeiovis + shrinePodH + shrineColH,
      shrineW - 0.2,
      shrineD,
      1.25,
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: marble,
        eaveOverhang: 0.28,
        segments: 2,
        antefixes: true,
      }
    );
  }

  // Sacred grove trees ("inter duos lucos") nestled inside the SW Capitoline notch
  k.cypress(
    -L / 2 + 2.8,
    -W / 2 + 2.8,
    yVeiovis,
    Math.min(8.8, H * 0.34)
  );
  k.stonePine(
    uNotch + Math.min(3.6, notchL * 0.2),
    -W / 2 + 4.6,
    yVeiovis,
    Math.min(8.6, H * 0.33)
  );

  // --- 7. Tiny Glade Bryophyte Moss Cushions & Climbing Hedera Ivy ---
  k.mossCushions(-L * 0.32, vSubFace + 0.25, y1, 5.5, 0.8, 5, 0.42);
  k.mossCushions(L * 0.28, vSubFace + 0.25, y1, 5.0, 0.8, 5, 0.4);
  k.mossCushions(uNotch, vNotch - 1.5, yVeiovis, 4.0, 2.5, 4, 0.36);

  // Ivy runs on the solid battered Lapis Gabinus piers (away from Via Pervia windows & postern)
  k.climbingIvy(
    -galSpanW / 2 + bayW * 0.5,
    vSubFace + 0.16,
    y1 + 0.2,
    subH * 0.78,
    Math.PI / 2
  );
  k.climbingIvy(
    galSpanW / 2 - bayW * 0.5,
    vSubFace + 0.16,
    y1 + 0.2,
    subH * 0.72,
    Math.PI / 2
  );
  k.climbingIvy(
    -subW / 2 - 0.04,
    vFrontBlock,
    y1 + 0.2,
    subH * 0.82,
    Math.PI
  );

  return k.out;
}

// ============================================================================
// 2. CARCER AND TULLIANUM (`a-carcer`) — 12m × 11m × 7m (`type: "building"`)
//    Local frame: `+u` (+L/2) faces East (95°) onto the Comitium / Clivus Argentarius;
//                 `-u` (-L/2) cuts into the rocky Capitoline foot;
//                 `-v` (-W/2) carries the grim stepped flight of the Scalae Gemoniae.
// ============================================================================

function buildCarcerTullianum(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(7, ctx.p.L);
  const W = Math.max(7, ctx.p.W);
  const H = Math.max(5, ctx.p.H);
  const y = ctx.p.y;

  // Archaic 6th c. BC cappellaccio/Grotta Oscura tufa & consular AD 21-40 Tiburtine travertine front
  const cappellaccio = mix(
    TG_ROMAN_PALETTE.peperino,
    TG_ROMAN_PALETTE.silexBasalt,
    0.34
  );
  const grottaTufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.62);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const trav = TG_ROMAN_PALETTE.travertine;

  // Reserve a flanking strip along `-v` for the foot of the Scalae Gemoniae ("Stairs of Mourning")
  const stairW = Math.min(1.9, W * 0.18);
  const vStair = -W / 2 + 0.4 + stairW / 2;
  const bodyW = W - stairW - 1.35;
  const vBody = stairW / 2 + 0.1;
  const bodyL = L - 2.0;

  const socleH = Math.max(0.85, H * 0.18);
  const cellH = H * 0.56;
  const parapetH = H * 0.13;
  const y1 = y + socleH;
  const y2 = y1 + cellH;

  // --- 1. Grounded Cappellaccio Foundation Slab & Scalae Gemoniae Flight (-v) ---
  k.box(
    0,
    0,
    y,
    L - 0.5,
    W - 0.5,
    0.32,
    shade(cappellaccio, 0.88),
    TG_SURF.rusticAshlar,
    TG_SURF.silexBasalt
  );

  // 9 worn peperino steps of the Scalae Gemoniae ascending along the southern (-v) flank toward the Capitol (-u)
  const nSteps = 9;
  const stairSpanL = bodyL - 0.4;
  const maxStairH = socleH + cellH * 0.58;
  for (let i = 0; i < nSteps; i++) {
    const frac = (i + 1) / Math.max(1, nSteps);
    const sh = 0.32 + (maxStairH - 0.32) * frac;
    const stepLen = stairSpanL / Math.max(1, nSteps);
    const su = stairSpanL / 2 - (i + 0.5) * stepLen;
    k.box(
      su,
      vStair,
      y,
      stepLen + 0.04,
      stairW - 0.22,
      sh,
      shade(peperino, 0.94 + (i % 3) * 0.025),
      TG_SURF.rusticAshlar,
      TG_SURF.travertineAshlar
    );
  }
  // Low battered tufa outer cheek-wall bordering the Scalae Gemoniae
  k.frustum(
    -0.2,
    -W / 2 + 0.42,
    y + 0.32,
    stairSpanL,
    0.36,
    socleH + cellH * 0.34,
    stairSpanL - 0.2,
    0.28,
    cappellaccio,
    TG_SURF.rusticAshlar
  );

  // --- 2. Battered Archaic Tufa Substructure & Subterranean Tullianum Spring Basin ---
  k.frustum(
    -0.15,
    vBody,
    y + 0.32,
    bodyL + 0.2,
    bodyW + 0.2,
    socleH - 0.32,
    bodyL - 0.2,
    bodyW - 0.2,
    cappellaccio,
    TG_SURF.rusticAshlar
  );

  // Small rock-cut spring seepage basin (`tullius` water jet memory) outside the NE Clivus plinth corner
  const springU = Math.min(L / 2 - 0.52, bodyL / 2 + 0.28);
  const springV = vBody + bodyW / 2 - 1.05;
  k.ring(springU, springV, y + 0.32, 0.44, 0.44, 0.16, 0.42, peperino, {
    seg: 12,
    surf: TG_SURF.rusticAshlar,
    detail: true,
  });
  k.cyl(
    springU,
    springV,
    y + 0.32,
    0.28,
    0.34,
    TG_ROMAN_PALETTE.ceruleanWater,
    10,
    undefined,
    undefined,
    undefined,
    true
  );

  // --- 3. Upper Vaulted Carcer Cell (`opus quadratum` of Grotta Oscura & Anio Tufa) ---
  const cellL = bodyL - 0.5;
  const cellW = bodyW - 0.45;
  k.quoinedWallBox(-0.2, vBody, y1, cellL, cellW, cellH, {
    wallColor: grottaTufa,
    quoinColor: peperino,
    surf: TG_SURF.rusticAshlar,
    floors: 1,
    quoins: true,
  });

  // Heavy rusticated peperino wall pilasters & high iron-barred prison slit windows (`fenestrae clathratae`)
  for (const sv of [-1, 1]) {
    const flankV = vBody + sv * (cellW / 2 + 0.06);
    for (let b = -1; b <= 1; b++) {
      const bu = -0.2 + b * (cellL * 0.32);
      k.box(
        bu,
        flankV,
        y1,
        0.48,
        0.22,
        cellH,
        peperino,
        TG_SURF.rusticAshlar,
        undefined,
        0,
        true
      );
    }
    // Narrow barred slit embrasures high under the vault springing
    for (const wu of [-cellL * 0.16, cellL * 0.16]) {
      k.box(
        -0.2 + wu,
        flankV,
        y1 + cellH * 0.64,
        0.72,
        0.24,
        0.62,
        "#252220",
        undefined,
        undefined,
        0,
        true
      );
      for (const barOff of [-0.18, 0, 0.18]) {
        k.box(
          -0.2 + wu + barOff,
          flankV + sv * 0.05,
          y1 + cellH * 0.64,
          0.06,
          0.18,
          0.62,
          "#4a4542",
          undefined,
          undefined,
          0,
          true
        );
      }
    }
  }

  // --- 4. Surviving Consular Travertine Facade (+u, C. Vibius Rufinus & M. Cocceius Nerva, CIL VI.1539) ---
  const uFront = -0.2 + cellL / 2 + 0.22;
  const frontScreenW = cellW + 0.16;

  // Rusticated travertine screen wall & low voussoir-arched prison portal (`arcade` turned along v)
  k.arcade(
    uFront,
    vBody,
    y1,
    frontScreenW,
    0.52,
    cellH * 0.82,
    1,
    Math.min(2.1, frontScreenW * 0.3),
    cellH * 0.44,
    trav,
    Math.PI / 2,
    TG_SURF.grandAshlar
  );

  // Deep dark prison threshold & iron-bound oak door recessed inside the travertine arch
  k.box(
    uFront - 0.16,
    vBody,
    y1 + 0.06,
    0.26,
    Math.min(1.9, frontScreenW * 0.28),
    cellH * 0.56,
    TG_ROMAN_PALETTE.darkTimber,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );
  // Three heavy travertine threshold steps descending to the Comitium forecourt (+u)
  const entryStepD = Math.min(0.85, L / 2 - uFront - 0.28);
  if (entryStepD > 0.25) {
    for (let s = 0; s < 3; s++) {
      const run = entryStepD * (1 - s / 3);
      k.box(
        uFront + 0.24 + run / 2,
        vBody,
        y + 0.32,
        run,
        Math.min(2.8, frontScreenW * 0.42),
        (socleH - 0.32) * ((s + 1) / 3),
        shade(trav, 0.96 + s * 0.02),
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving
      );
    }
  }

  // Four engaged Tuscan travertine pilasters framing the consular facade
  for (const frac of [-0.42, -0.19, 0.19, 0.42]) {
    k.col(
      uFront + 0.22,
      vBody + frac * frontScreenW,
      y1,
      0.22,
      cellH * 0.82,
      "tuscan",
      trav,
      undefined,
      true
    );
  }

  // Projecting inscribed travertine fascia band (CIL VI.1539) & heavy crowning cornice
  k.box(
    uFront + 0.08,
    vBody,
    y1 + cellH * 0.82,
    0.68,
    frontScreenW + 0.28,
    cellH * 0.11,
    shade(trav, 1.03),
    TG_SURF.grandAshlar
  );
  k.box(
    -0.2,
    vBody,
    y2 - cellH * 0.07,
    cellL + 0.72,
    cellW + 0.48,
    cellH * 0.07,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.travertineAshlar
  );

  // --- 5. Flat Stone Terrace Parapet, Extrados Barrel Vault (`camera`) & Tullianum Shaft Grate ---
  // Perimeter ashlar parapet walls preserving the severe flat-topped prison silhouette (`roof: "flat"`)
  const pTh = 0.46;
  k.box(
    -0.2,
    vBody,
    y2,
    cellL + 0.2,
    cellW + 0.2,
    0.22,
    shade(peperino, 0.94),
    TG_SURF.travertineAshlar,
    TG_SURF.cobbleCourt
  );
  for (const sv of [-1, 1]) {
    k.box(
      -0.2,
      vBody + sv * (cellW / 2 - pTh / 2 + 0.08),
      y2 + 0.22,
      cellL + 0.2,
      pTh,
      parapetH,
      shade(grottaTufa, 0.95),
      TG_SURF.rusticAshlar,
      TG_SURF.travertineAshlar
    );
  }
  for (const su of [-1, 1]) {
    k.box(
      -0.2 + su * (cellL / 2 - pTh / 2 + 0.08),
      vBody,
      y2 + 0.22,
      pTh,
      cellW + 0.2,
      parapetH,
      su > 0 ? trav : shade(grottaTufa, 0.95),
      TG_SURF.grandAshlar,
      TG_SURF.travertineAshlar
    );
  }

  // Stone barrel-vault extrados (`camera lapideis fornicibus iuncta`, Sallust Cat. 55) cleanly clear of rear watch-post
  const vaultU = 1.15;
  k.vault(
    vaultU,
    vBody,
    y2 + 0.2,
    cellL * 0.46,
    cellW - pTh * 2 - 0.3,
    H * 0.14,
    peperino,
    0,
    TG_SURF.rusticAshlar,
    10
  );

  // Circular stone curb & iron grate echoing the archaic corbelled Tullianum tholos & drop-shaft (`foramen`)
  const oculusU = vaultU;
  const oculusR = Math.min(1.25, cellW * 0.19);
  k.ring(oculusU, vBody, y2 + H * 0.11, oculusR, oculusR, 0.34, 0.36, trav, {
    seg: 16,
    surf: TG_SURF.travertineAshlar,
  });
  k.cyl(
    oculusU,
    vBody,
    y2 + H * 0.11,
    oculusR - 0.3,
    0.24,
    "#2c2826",
    14,
    undefined,
    undefined,
    undefined,
    true
  );

  // Compact Capitoline Rear Custodia Watch-Post (-u) with Tiny Glade 6-swatch kiln terracotta roof
  const postL = Math.min(3.1, cellL * 0.32);
  const postW = Math.min(4.2, cellW * 0.58);
  const postU = -0.2 - cellL / 2 + postL / 2 + 0.48;
  const postV = vBody - cellW / 2 + postW / 2 + 0.48;
  const postWallH = H * 0.16;

  k.quoinedWallBox(postU, postV, y2 + 0.22, postL, postW, postWallH, {
    wallColor: grottaTufa,
    quoinColor: trav,
    surf: TG_SURF.rusticAshlar,
    floors: 1,
    quoins: true,
  });
  k.saggingGableRoof(
    postU,
    postV,
    y2 + 0.22 + postWallH,
    postW - 0.1,
    postL - 0.1,
    Math.max(0.65, H * 0.1),
    {
      roofColor: ctx.roof,
      gableWallColor: grottaTufa,
      turn: Math.PI / 2,
      eaveOverhang: 0.24,
      segments: 2,
      antefixes: true,
    }
  );

  // Bronze Roman magistrate / praetor urbanus standard sentinel at the Scalae Gemoniae parapet head
  k.statue(
    -0.2 + cellL / 2 - 0.4,
    vBody - cellW / 2 + 0.35,
    y2 + 0.22 + parapetH,
    Math.min(1.65, H * 0.22),
    TG_ROMAN_PALETTE.agedBronze,
    false,
    false
  );

  // --- 6. Damp Capitoline Foot Moss Cushions & Ancient Climbing Hedera Ivy ---
  k.mossCushions(springU, springV - 0.45, y + 0.34, 0.65, 1.1, 4, 0.24);
  k.mossCushions(0, vStair, y + socleH * 0.6, 2.4, 0.8, 4, 0.3);

  k.climbingIvy(
    -0.2 - cellL / 2 - 0.04,
    vBody + cellW * 0.16,
    y1,
    cellH * 0.85,
    Math.PI
  );
  k.climbingIvy(
    -0.2 - cellL * 0.24,
    vBody + cellW / 2 + 0.04,
    y1,
    cellH * 0.78,
    Math.PI / 2
  );

  return k.out;
}

// ============================================================================
// 3. BASILICA PORCIA (`a-basilica-porcia`) — 40m × 18m × 14m (`type: "basilica"`, WIDE_FRONT)
//    Local frame: `u` runs along the 40m length (-L/2 Tribunal end to +L/2 street end);
//                 `+v` (+W/2) faces SSW (200°) onto the Comitium beside the Curia Hostilia;
//                 `-v` (-W/2) backs toward the Lautumiae tufa quarries.
// ============================================================================

function buildBasilicaPorcia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(18, ctx.p.L);
  const W = Math.max(10, ctx.p.W);
  const H = Math.max(9, ctx.p.H);
  const y = ctx.p.y;

  // Mid-Republican 184 BC Catonian palette (Livy 39.44.7; Vitruvius 5.1.4-5; Steinby LTUR I.187):
  // Anio/Grotta Oscura tufa ashlar, grey Alban peperino order, First-Style ochre stucco & Pompeian red dado
  const tufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.68);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const trav = TG_ROMAN_PALETTE.travertineWarm;
  const ochreStucco = TG_ROMAN_PALETTE.limewashOchre;
  const redDado = TG_ROMAN_PALETTE.pompeianRed;

  const podH = Math.max(0.85, H * 0.08);
  const aisleH = H * 0.45;
  const naveWallH = H * 0.73;
  const naveRoofH = Math.max(1.5, H * 0.19);

  const yTop = y + podH;

  // --- 1. Stepped Tufa & Peperino Crepidoma Opening onto the Comitium (+v) ---
  const stepN = 3;
  const stairRun = Math.min(1.5, W * 0.09);
  for (let i = 0; i < stepN; i++) {
    const sh = (podH * (i + 1)) / Math.max(1, stepN);
    const inset = (i / Math.max(1, stepN)) * stairRun;
    k.box(
      0,
      -inset * 0.35,
      y,
      L - 0.8 - inset * 0.8,
      W - 0.8 - inset,
      sh,
      i === stepN - 1 ? trav : shade(peperino, 0.92 + i * 0.04),
      TG_SURF.travertineAshlar,
      TG_SURF.opusSectileSquare
    );
  }

  // --- 2. Ground-Storey Portico Arcade, Engaged Tuscan Order & Cato's Four Tabernae ---
  const uHall = 0.85;
  const hallL = L - 3.8;
  const hallW = W - 2.4;
  const nBays = Math.max(5, Math.min(11, Math.round(hallL / 4.1))); // ~9 bays
  const bayW = hallL / Math.max(1, nBays);

  // Recessed main basilica aisle body (`quoinedWallBox`) with Pompeian-red Republican dado
  k.quoinedWallBox(uHall, -0.35, yTop, hallL - 1.4, hallW - 1.5, aisleH, {
    wallColor: tufa,
    quoinColor: peperino,
    dadoColor: redDado,
    surf: makeFacadeSurf(FACADE.domus, aisleH, yTop, bayW, true),
    floors: 1,
    quoins: true,
  });

  // Open Republican tufa portico arcade along the Comitium front (+v)
  const vFrontArc = hallW / 2 - 0.55;
  const arcH = aisleH * 0.86;
  k.arcade(
    uHall,
    vFrontArc,
    yTop,
    hallL,
    1.1,
    arcH,
    nBays,
    bayW * 0.6,
    arcH * 0.56,
    tufa,
    0,
    TG_SURF.grandAshlar
  );

  // Engaged Tuscan columns (`nBays + 1`) in peperino with Catonian red-stuccoed lower shafts
  const vFrontCol = vFrontArc + 0.48;
  const colR = Math.min(0.34, bayW * 0.08);
  k.colRow(
    uHall - hallL / 2 + 0.3,
    vFrontCol,
    uHall + hallL / 2 - 0.3,
    vFrontCol,
    nBays + 1,
    yTop,
    arcH,
    colR,
    "tuscan",
    peperino,
    redDado
  );

  // Cato's Four Tabernae (`quattuor tabernae`, Livy 39.44.7) in the 2 outermost bays on each end:
  // Oak argentariae counters & madder/saffron sun awnings tucked inside the outer arches
  const tabernaBayIndices = [0, 1, nBays - 2, nBays - 1];
  for (let idx = 0; idx < tabernaBayIndices.length; idx++) {
    const bi = tabernaBayIndices[idx];
    if (bi < 0 || bi >= nBays) continue;
    const bu = uHall - hallL / 2 + (bi + 0.5) * bayW;
    k.box(
      bu,
      vFrontArc - 0.15,
      yTop,
      bayW * 0.48,
      0.72,
      0.92,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain,
      undefined,
      0,
      true
    );
    const awningC =
      idx % 2 === 0
        ? TG_ROMAN_PALETTE.awningMadder
        : TG_ROMAN_PALETTE.awningSaffron;
    k.gable(
      bu,
      vFrontArc + 0.25,
      yTop + arcH * 0.64,
      bayW * 0.56,
      0.85,
      0.34,
      awningC,
      TG_SURF.linenCloth,
      awningC,
      0,
      true
    );
  }

  // Engaged peperino Tuscan pilasters on the narrow ends & rear Lautumiae wall (-v)
  const nEndCols = Math.max(3, Math.round(hallW / 4.2));
  for (const su of [-1, 1]) {
    k.colRow(
      uHall + su * (hallL / 2 - 0.55),
      -hallW / 2 + 0.8,
      uHall + su * (hallL / 2 - 0.55),
      hallW / 2 - 1.1,
      nEndCols,
      yTop,
      arcH,
      colR * 0.88,
      "tuscan",
      peperino
    );
  }

  // Continuous peperino & travertine Doric/Tuscan aisle entablature
  k.box(
    uHall,
    -0.1,
    yTop + arcH,
    hallL + 0.5,
    hallW + 0.2,
    aisleH - arcH,
    peperino,
    TG_SURF.travertineAshlar,
    TG_SURF.travertineAshlar
  );

  // --- 3. Signature Historical Detail: Cantilevered Oak Maeniana Overlooking the Comitium ---
  // Built on the site of C. Maenius's atrium (Livy 39.44.7), origin of `maeniana` Comitium balconies!
  const yBalcony = yTop + aisleH + 0.08;
  const balcV = vFrontArc + 0.12;
  const balcDepth = Math.min(1.05, W / 2 - balcV - 0.18);
  if (balcDepth >= 0.65) {
    for (const uFrac of [-0.28, 0, 0.28]) {
      k.maenianum(
        uHall + uFrac * hallL,
        balcV,
        yBalcony,
        Math.min(3.4, bayW * 0.82),
        balcDepth,
        0
      );
    }
  }

  // --- 4. Side Aisle Kiln-Terracotta Roofs & Plebeian Tribunes' West Tribunal (-u) ---
  const naveL = hallL * 0.8;
  const naveW = hallW * 0.52;
  const aisleStripD = Math.max(2.0, (hallW - naveW) / 2 + 0.6);

  for (const sv of [-1, 1]) {
    const vAisleRoof = sv * (naveW / 2 + aisleStripD / 2 - 0.35);
    k.saggingGableRoof(
      uHall,
      vAisleRoof,
      yTop + aisleH,
      hallL - 0.4,
      aisleStripD,
      Math.max(0.85, aisleStripD * 0.28),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: tufa,
        eaveOverhang: 0.28,
        segments: 4,
        antefixes: true,
      }
    );
  }

  // Projecting Tribunal Exedra at the `-u` end where the Tribunes of the Plebs held court (Plut. Cato Min. 5)
  const tribL = Math.min(2.2, Math.max(1.4, L / 2 + uHall - hallL / 2 - 0.85));
  const tribW = naveW * 0.88;
  const tribH = aisleH * 1.12;
  const uTrib = uHall - hallL / 2 - tribL * 0.32;
  k.quoinedWallBox(uTrib, -0.1, yTop, tribL, tribW, tribH, {
    wallColor: ochreStucco,
    quoinColor: peperino,
    dadoColor: redDado,
    surf: TG_SURF.travertineAshlar,
    floors: 1,
    quoins: true,
  });
  k.saggingGableRoof(
    uTrib,
    -0.1,
    yTop + tribH,
    tribW - 0.2,
    tribL,
    Math.max(0.9, tribW * 0.16),
    {
      roofColor: k.pickKilnTile(),
      gableWallColor: ochreStucco,
      turn: Math.PI / 2,
      eaveOverhang: 0.22,
      segments: 2,
      antefixes: true,
    }
  );

  // --- 5. Vitruvian Clerestory Nave (`Testudo`, Vitruvius 5.1.5) & Sagging Kiln-Tile Roof ---
  const clerestoryBaseY = yTop + aisleH * 0.88;
  const clerestoryH = Math.max(2.6, naveWallH - aisleH * 0.88);
  const pluteumH = clerestoryH * 0.24;
  const clerestoryOpenH = clerestoryH * 0.58;
  const clerestoryEntH = clerestoryH * 0.18;
  const nClerestoryBays = Math.max(5, nBays - 2);
  const cBayW = naveL / Math.max(1, nClerestoryBays);

  // Inner shadowy nave core & Vitruvian `pluteum` parapet belt
  k.quoinedWallBox(
    uHall,
    -0.1,
    clerestoryBaseY,
    naveL - 0.8,
    naveW - 0.9,
    clerestoryH,
    {
      wallColor: shade(ochreStucco, 0.9),
      quoinColor: peperino,
      surf: TG_SURF.travertineAshlar,
      floors: 1,
      quoins: true,
    }
  );
  k.box(
    uHall,
    -0.1,
    clerestoryBaseY,
    naveL + 0.2,
    naveW + 0.2,
    pluteumH,
    trav,
    TG_SURF.travertineAshlar
  );

  // Open clerestory window arcades & Ionic gallery colonnettes along both long flanks (+v and -v)
  const clerAw = Math.max(0.38, Math.min(cBayW * 0.54, (clerestoryOpenH - 0.52) * 1.38));
  const clerAh = Math.max(
    0.24,
    Math.min(clerestoryOpenH * 0.56, clerestoryOpenH - clerAw * 0.5 - 0.32)
  );
  for (const sv of [-1, 1]) {
    const vCler = -0.1 + sv * (naveW / 2 - 0.28);
    k.arcade(
      uHall,
      vCler,
      clerestoryBaseY + pluteumH,
      naveL,
      0.65,
      clerestoryOpenH,
      nClerestoryBays,
      clerAw,
      clerAh,
      ochreStucco,
      0,
      TG_SURF.travertineAshlar
    );
    k.colRow(
      uHall - naveL / 2 + 0.3,
      vCler + sv * 0.24,
      uHall + naveL / 2 - 0.3,
      vCler + sv * 0.24,
      nClerestoryBays + 1,
      clerestoryBaseY + pluteumH,
      clerestoryOpenH,
      0.2,
      "ionic",
      peperino
    );
  }

  // Crowning clerestory cornice & 5-segment Tiny Glade sagging 6-swatch kiln terracotta roof
  const yNaveEnt = clerestoryBaseY + pluteumH + clerestoryOpenH;
  k.box(
    uHall,
    -0.1,
    yNaveEnt,
    naveL + 0.7,
    naveW + 0.7,
    clerestoryEntH,
    shade(trav, 1.03),
    TG_SURF.grandAshlar
  );

  k.saggingGableRoof(
    uHall,
    -0.1,
    clerestoryBaseY + clerestoryH,
    naveL + 0.3,
    naveW + 0.4,
    naveRoofH,
    {
      roofColor: ctx.roof,
      gableWallColor: ochreStucco,
      sagAmount: Math.min(0.26, naveRoofH * 0.1),
      eaveOverhang: 0.4,
      segments: 5,
      antefixes: true,
    }
  );

  // --- 6. Bronze Censor Statue of Cato the Elder & Cozy Tiny Glade Moss/Ivy ---
  k.statue(
    uHall + hallL * 0.36,
    W / 2 - 1.15,
    yTop,
    Math.min(2.4, aisleH * 0.38),
    TG_ROMAN_PALETTE.agedBronze,
    false,
    true
  );

  // Bryophyte moss cushions & climbing Hedera ivy on the shady rear Lautumiae quarry plinth (-v)
  k.mossCushions(uHall - hallL * 0.28, -hallW / 2 - 0.18, yTop, 4.2, 0.55, 5, 0.34);
  k.mossCushions(uHall + hallL * 0.25, -hallW / 2 - 0.18, yTop, 3.8, 0.55, 4, 0.32);

  k.climbingIvy(
    uHall - hallL * 0.22,
    -hallW / 2 + 0.32,
    yTop,
    aisleH * 0.82,
    -Math.PI / 2
  );
  k.climbingIvy(
    uHall + hallL / 2 - 0.65,
    -hallW * 0.15,
    yTop,
    aisleH * 0.75,
    0
  );

  return k.out;
}

// ============================================================================
// EXPORTED MONUMENT SHARD m05
// ============================================================================

export const MONUMENT_SHARD_M05: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-tabularium",
      title: "Tabularium (state record office)",
      latinName: "Tabularium et Substructio in Capitolio",
      category: "monument",
      culture: "roman",
      eraSpan: [-78, 2100],
      landmarkIds: ["a-tabularium"],
      dimensionsM: [72, 45, 26],
      materials: [
        "Lapis Gabinus (sperone) opus quadratum",
        "Peperino (lapis Albanus)",
        "Anio tufa",
        "Tiburtine travertine",
        "Kiln terracotta imbrex & tegula tiles",
      ],
      tinyGladeDetails: [
        "Battered Lapis Gabinus substructure with Via Pervia fenestellae & postern relieving arch",
        "11-bay surviving Tuscan/Doric Forum gallery with travertine triglyph-metope frieze",
        "Upper Corinthian loggia with bronze censor statues & quoined state archive ranges",
        "SW re-entrant sanctuary notch ('inter duos lucos') with transverse-porch Veiovis shrine, cypress & stone pine",
        "Multi-segment 6-swatch sagging kiln-terracotta roofs with antefixes, bryophyte moss & Hedera ivy",
      ],
      historicalSources: [
        "CIL VI.1313–1314 & VI.40904 (Q. Lutatius Catulus & architect L. Cornelius, 78 BC)",
        "Platner-Ashby (1929), Topographical Dictionary of Ancient Rome, pp. 506–508 ('Tabularium')",
        "Mura Sommella in Steinby (ed.), LTUR V (1999), pp. 17–20 ('Tabularium')",
        "Delbrueck (1907), Hellenistische Bauten in Latium I, pp. 23–46",
        "Lanciani, Forma Urbis Romae (1901), Sheet 22; Claridge, Rome (2010), pp. 84–86, 263–265",
        "Vitruvius, De Architectura 4.8.4 (adjacent transverse Temple of Veiovis inter duos lucos)",
      ],
      districtTag: "Forum Romanum / Capitoline",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 20390,
        triangleCount: 9836,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified 11-bay Catulan Tuscan gallery, SW Veiovis re-entrant notch, and WIDE_FRONT orientation; added scale-safe arcade clamping on front and return galleries and moved SW climbing ivy cleanly onto the outer battered Lapis Gabinus face.",
      },
    },
    build: buildTabularium,
  },
  {
    meta: {
      id: "monument:rome:a-carcer",
      title: "Carcer and Tullianum (the Mamertine prison)",
      latinName: "Carcer Mamertinus et Tullianum",
      category: "monument",
      culture: "roman",
      eraSpan: [-600, 2100],
      landmarkIds: ["a-carcer"],
      dimensionsM: [12, 11, 7],
      materials: [
        "Cappellaccio & Grotta Oscura archaic tufa",
        "Anio & Monteverde tufa opus quadratum",
        "Peperino ashlar",
        "Tiburtine travertine consular facade",
        "Forged iron prison grilles & kiln terracotta sentry roof",
      ],
      tinyGladeDetails: [
        "Flanking stepped flight of the Scalae Gemoniae ('Stairs of Mourning') ascending the Capitoline foot",
        "Consular travertine screen facade (C. Vibius Rufinus & M. Cocceius Nerva) with engaged Tuscan pilasters & low voussoir portal",
        "Flat ashlar terrace parapet enclosing the stone barrel-vault extrados ('camera') & circular Tullianum foramen grate",
        "Subterranean Tullianum spring seepage basin ('tullius'), high iron-barred slit windows & rear custodia guard shelter",
        "Damp Capitoline bryophyte moss cushions & climbing Hedera ivy on 6th-century BC tufa courses",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 1.33.8 (foundation under Ancus Marcius above the Forum)",
        "Sallust, Bellum Catilinae 55.3–4 (eyewitness description of the vaulted sunken Tullianum)",
        "CIL VI.1539 (travertine facade inscription of C. Vibius Rufinus & M. Cocceius Nerva)",
        "Platner-Ashby (1929), Topographical Dictionary of Ancient Rome, pp. 99–100 ('Carcer')",
        "Coarelli in Steinby (ed.), LTUR I (1993), pp. 236–239 ('Carcer'); Claridge, Rome (2010), pp. 71–73",
        "Lanciani, Forma Urbis Romae (1901), Sheet 22",
      ],
      districtTag: "Forum Romanum / Capitoline",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 5257,
        triangleCount: 2526,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Unburied the Tullianum spring basin onto the exposed NE forecourt slab, separated the rooftop stone barrel-vault extrados cleanly from the rear custodia watch-post, and flipped both inverted ivy offsets onto the outer tufa walls.",
      },
    },
    build: buildCarcerTullianum,
  },
  {
    meta: {
      id: "monument:rome:a-basilica-porcia",
      title: "Basilica Porcia",
      latinName: "Basilica Porcia in Lautumiis",
      category: "monument",
      culture: "roman",
      eraSpan: [-184, -52],
      landmarkIds: ["a-basilica-porcia"],
      dimensionsM: [40, 18, 14],
      materials: [
        "Anio & Grotta Oscura tufa opus quadratum",
        "Alban peperino Tuscan & Ionic columns",
        "First-Style ochre limewash & Pompeian-red stucco",
        "Aged oak timber trusses & maeniana balconies",
        "6-swatch kiln terracotta tiles & antefixes",
      ],
      tinyGladeDetails: [
        "Stepped tufa & peperino crepidoma opening onto the Comitium with 9-bay Tuscan arcade",
        "Cato's four purchased tabernae ('quattuor tabernae') with oak argentariae counters & madder/saffron linen awnings",
        "Three cantilevered oak maeniana viewing balconies recalling C. Maenius's atrium & plebeian tribunes",
        "Vitruvian two-tier clerestory testudo nave with pluteum parapet, Ionic colonnettes & projecting west Tribunal exedra",
        "5-segment sagging 6-swatch kiln-terracotta roofs with antefixes, bronze statue of Cato, moss & Lautumiae ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 39.44.7 (built 184 BC by M. Porcius Cato from the atria of Maenius & Titius and four tabernae)",
        "Plutarch, Cato Maior 19.3 & Cato Minor 5.1; Asconius, In Milonianam 33C (burned 52 BC at Clodius's funeral)",
        "Vitruvius, De Architectura 5.1.4–5 (Republican civil basilica clerestory & pluteum proportions)",
        "Platner-Ashby (1929), Topographical Dictionary of Ancient Rome, p. 82 ('Basilica Porcia')",
        "Steinby in LTUR I (1993), p. 187 ('Basilica Porcia'); Claridge, Rome (2010), pp. 69–71",
        "Lanciani, Forma Urbis Romae (1901), Sheet 22",
      ],
      districtTag: "Forum Romanum / Comitium",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 15881,
        triangleCount: 7667,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified Cato's four tabernae, cantilevered Comitium maeniana, west Tribunal exedra, and WIDE_FRONT orientation; clamped clerestory arcade dimensions against inversion and seated rear Lautumiae moss cleanly on the crepidoma ledge.",
      },
    },
    build: buildBasilicaPorcia,
  },
];
