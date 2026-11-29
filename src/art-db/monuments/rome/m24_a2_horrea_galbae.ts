// Bespoke Tiny Glade 3D Monument Blueprints — Rome Shard m24 (Regio XIII Aventinus / Emporium / Via Ostiensis)
// Landmarks:
//   1. `a2-horrea-galbae`   — Horrea Galbana (the warehouses of Galba, 108 BCE – 1885 CE)
//   2. `a2-monte-testaccio` — Monte Testaccio (Mons Testaceus, hill of broken Baetican amphorae, 150 – 2100 CE)
//   3. `a2-pyramid-cestius` — Pyramid of Gaius Cestius (Sepulcrum C. Cestii Epulonis, 12 BCE – 2100 CE)

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import {
  FACADE,
  mix,
  PAVING,
  shade,
  SURF,
  type Solid,
} from "@/worlds/cities/engine/solids";

// -------------------------------------------------------------------------------------------------
// 1. HORREA GALBANA (`a2-horrea-galbae`)
//    Three parallel oblong arcaded courtyards (Forma Urbis Romae fr. 24a-d) enclosed by 140+
//    fireproof barrel-vaulted opus reticulatum / opus testaceum cellae, Emporium gatehouses,
//    Tomb of Servius Sulpicius Galba (cos. 108 BCE), Sacellum Genii Horreorum, and lacus basins.
// -------------------------------------------------------------------------------------------------

function buildHorreaGalbae(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(8, ctx.p.W);
  const H = Math.max(4.5, ctx.p.H);
  const { y } = ctx.p;

  // Inset perimeter so quoins, cornices, ramps, and kiln-tile eaves remain strictly inside [-L/2, L/2] x [-W/2, W/2]
  const margin = Math.max(1.2, Math.min(2.4, Math.min(L, W) * 0.03));
  const effL = Math.max(6, L - margin * 2);
  const effW = Math.max(6, W - margin * 2);

  const brickMain = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const tufaWarm = TG_ROMAN_PALETTE.anisTufa;
  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;

  // 1. Raised dry granary podium curb (Vitruvius 6.6.4) & opus spicatum herringbone brick courtyard floor
  const plinthH = Math.min(0.65, H * 0.055);
  k.box(
    0,
    0,
    y,
    effL + 0.4,
    effW + 0.4,
    plinthH,
    travWarm,
    TG_SURF.travertineAshlar,
    TG_SURF.brickHerringbone
  );
  const yTop = y + plinthH;

  // Longitudinal layout along u: Outer West Wing | West Court | Spine 1 | Central Court | Spine 2 | East Court | Outer East Wing
  const outerWingW = Math.max(1.2, effL * 0.084);
  const spineWingW = Math.max(1.5, effL * 0.106);
  const totalCourtU = Math.max(3.0, effL - outerWingW * 2 - spineWingW * 2);
  const courtW = totalCourtU / 3;

  // Transverse ranges along v (rear Aventine range at -v, Emporium front range at +v)
  const endWingD = Math.max(1.4, effW * 0.104);
  const courtD = Math.max(3.0, effW - endWingD * 2);

  const uWestOuter = -effL / 2 + outerWingW / 2;
  const uEastOuter = effL / 2 - outerWingW / 2;
  const uSpineWest = -(courtW / 2 + spineWingW / 2);
  const uSpineEast = courtW / 2 + spineWingW / 2;
  const courtCentersU = [-(courtW + spineWingW), 0, courtW + spineWingW] as const;

  const vRear = -effW / 2 + endWingD / 2;
  const vFront = effW / 2 - endWingD / 2;

  const bodyH = (H - plinthH) * 0.72;
  const vaultRise = Math.max(1.15, (H - plinthH) * 0.17);
  const clerestoryH = Math.max(0.95, (H - plinthH) * 0.14);

  const horreaSurf = makeFacadeSurf(
    FACADE.insula,
    Math.max(3.2, bodyH / 2),
    yTop,
    3.6,
    true
  );

  // Helper: multi-bay fireproof barrel-vaulted cellae range (matching `roof: "vault"` & 140 ground-floor rooms)
  const buildVaultedRangeAlongV = (
    cu: number,
    rangeW: number,
    rangeLenV: number,
    wallColor: string,
    withClerestory: boolean
  ): void => {
    k.quoinedWallBox(cu, 0, yTop, rangeW, rangeLenV, bodyH, {
      wallColor,
      quoinColor: trav,
      dadoColor: shade(TG_ROMAN_PALETTE.pompeianRed, 0.92),
      surf: horreaSurf,
      floors: 2,
    });

    // Projecting travertine vault-springing cornice belt
    k.box(
      cu,
      0,
      yTop + bodyH - 0.22,
      rangeW + 0.34,
      rangeLenV + 0.28,
      0.26,
      trav,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );

    // Transverse Roman concrete/terracotta barrel vaults over individual cellae bays (~12-16 bays per long wing)
    const nVaults = Math.max(5, Math.min(16, Math.round(rangeLenV / 8.2)));
    const bayD = rangeLenV / Math.max(1, nVaults);
    for (let i = 0; i < nVaults; i++) {
      const bv = -rangeLenV / 2 + (i + 0.5) * bayD;
      const vColor = mix(
        TG_ROMAN_PALETTE.kilnTiles[i % 6],
        tufaWarm,
        0.24
      );
      // Vault axis runs along u (`turn = 0`: `w` along u = rangeW, `d` arch span along v = bayD * 0.94)
      k.vault(
        cu,
        bv,
        yTop + bodyH,
        rangeW + 0.18,
        bayD * 0.94,
        vaultRise,
        vColor,
        0,
        TG_SURF.terracottaRoof,
        8
      );
    }

    // Ventilated central grain-drying monitor clerestory + Tiny Glade sagging 6-swatch kiln roof
    if (withClerestory) {
      const monW = rangeW * 0.52;
      const monLen = rangeLenV * 0.86;
      const monY = yTop + bodyH + vaultRise * 0.62;
      k.box(
        cu,
        0,
        monY,
        monW,
        monLen,
        clerestoryH,
        mix(brickMain, TG_ROMAN_PALETTE.limewashOchre, 0.35),
        TG_SURF.opusReticulatum
      );
      k.saggingGableRoof(
        cu,
        0,
        monY + clerestoryH,
        monLen,
        monW,
        Math.max(0.85, monW * 0.22),
        {
          roofColor: k.pickKilnTile(),
          gableWallColor: travWarm,
          turn: Math.PI / 2,
          eaveOverhang: 0.34,
          segments: 4,
          antefixes: true,
        }
      );
    }
  };

  // 2. Four longitudinal cellae wings enclosing & dividing the three long courtyards
  buildVaultedRangeAlongV(
    uWestOuter,
    outerWingW,
    courtD + 0.4,
    mix(brickMain, tufaWarm, 0.28),
    false
  );
  buildVaultedRangeAlongV(
    uEastOuter,
    outerWingW,
    courtD + 0.4,
    mix(brickMain, tufaWarm, 0.28),
    false
  );
  buildVaultedRangeAlongV(uSpineWest, spineWingW, courtD + 0.4, brickMain, true);
  buildVaultedRangeAlongV(uSpineEast, spineWingW, courtD + 0.4, brickMain, true);

  // 3. Rear Aventine transverse cellae range (-v) with barrel vaults & exterior opus testaceum buttresses
  k.quoinedWallBox(0, vRear, yTop, effL, endWingD, bodyH, {
    wallColor: shade(brickMain, 0.96),
    quoinColor: trav,
    dadoColor: shade(TG_ROMAN_PALETTE.pompeianOchre, 0.9),
    surf: horreaSurf,
    floors: 2,
  });
  const nRearVaults = Math.max(6, Math.min(18, Math.round(effL / 10.5)));
  const rearBayU = (effL - outerWingW * 1.4) / Math.max(1, nRearVaults);
  for (let i = 0; i < nRearVaults; i++) {
    const bu =
      -(effL - outerWingW * 1.4) / 2 + (i + 0.5) * rearBayU;
    k.vault(
      bu,
      vRear,
      yTop + bodyH,
      endWingD + 0.16,
      rearBayU * 0.94,
      vaultRise,
      mix(TG_ROMAN_PALETTE.kilnTiles[(i + 2) % 6], tufaWarm, 0.2),
      Math.PI / 2,
      TG_SURF.terracottaRoof,
      8
    );
  }
  // Rear Aventine street wall brick pilaster buttresses
  const nButt = Math.max(6, Math.min(16, Math.round(effL / 13)));
  for (let i = 0; i < nButt; i++) {
    const bu = -effL * 0.44 + (effL * 0.88 * i) / Math.max(1, nButt - 1);
    k.box(
      bu,
      -effW / 2 - 0.18,
      yTop,
      0.95,
      0.55,
      bodyH * 0.92,
      brickDark,
      TG_SURF.opusTestaceum,
      undefined,
      0,
      true
    );
  }

  // 4. Front Emporium / Via Ostiensis range (+v), pierced by 3 monumental vaulted courtyard portae
  const gateOpenW = Math.min(courtW * 0.34, 8.8);
  const frontCuts = [
    -effL / 2,
    courtCentersU[0] - gateOpenW / 2,
    courtCentersU[0] + gateOpenW / 2,
    courtCentersU[1] - gateOpenW * 0.58,
    courtCentersU[1] + gateOpenW * 0.58,
    courtCentersU[2] - gateOpenW / 2,
    courtCentersU[2] + gateOpenW / 2,
    effL / 2,
  ];

  for (let seg = 0; seg < 4; seg++) {
    const u0 = frontCuts[seg * 2];
    const u1 = frontCuts[seg * 2 + 1];
    const segW = Math.max(2.4, u1 - u0);
    const segMidU = (u0 + u1) / 2;

    k.quoinedWallBox(segMidU, vFront, yTop, segW, endWingD, bodyH, {
      wallColor: brickMain,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      surf: horreaSurf,
      floors: 2,
    });

    // Sagging 6-swatch kiln terracotta roof over front Emporium tabernae & horrea offices
    k.saggingGableRoof(
      segMidU,
      vFront,
      yTop + bodyH,
      segW - 0.4,
      endWingD,
      Math.max(1.25, endWingD * 0.15),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: travWarm,
        eaveOverhang: 0.36,
        segments: 3,
        antefixes: true,
      }
    );

    // Exterior Emporium street-level tabernae travertine arcade
    const nExtBays = Math.max(2, Math.round(segW / 4.8));
    const extArchH = Math.max(2.6, bodyH * 0.48);
    const extArchW = Math.min(
      (segW / Math.max(1, nExtBays)) * 0.64,
      (extArchH - 0.7) * 1.25
    );
    k.arcade(
      segMidU,
      effW / 2 + 0.22,
      yTop,
      segW - 0.3,
      0.65,
      extArchH,
      nExtBays,
      extArchW,
      Math.min(extArchH * 0.56, extArchH - extArchW / 2 - 0.35),
      travWarm,
      0,
      TG_SURF.travertineAshlar
    );
  }

  // Four corner bastion-like granary pavilions with hipped/gabled kiln roofs
  for (const [cu, cv] of [
    [uWestOuter, vRear],
    [uEastOuter, vRear],
    [uWestOuter, vFront],
    [uEastOuter, vFront],
  ] as const) {
    const pavH = bodyH + vaultRise * 0.75;
    k.quoinedWallBox(cu, cv, yTop, outerWingW + 0.3, endWingD + 0.3, pavH, {
      wallColor: mix(brickMain, travWarm, 0.18),
      quoinColor: trav,
      floors: 2,
    });
    k.saggingGableRoof(
      cu,
      cv,
      yTop + pavH,
      outerWingW + 0.1,
      endWingD + 0.1,
      Math.max(1.4, Math.min(outerWingW, endWingD) * 0.2),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: trav,
        eaveOverhang: 0.34,
        segments: 2,
        antefixes: true,
      }
    );
  }

  // 5. Three Monumental Vaulted Courtyard Gatehouses (+v Emporium front) & Cart Loading Ramps
  for (let cIdx = 0; cIdx < 3; cIdx++) {
    const gu = courtCentersU[cIdx];
    const isCenter = cIdx === 1;
    const gw = isCenter ? gateOpenW * 1.38 : gateOpenW * 1.24;
    const gh = isCenter ? (H - plinthH) * 0.82 : bodyH + vaultRise * 0.35;
    const openW = Math.min(gw * 0.54, Math.max(0.8, (gh - 1.1) * 1.15));
    const springH = Math.max(0.9, Math.min(gh * 0.56, gh - openW / 2 - 0.35));

    // Travertine ashlar portal arch spanning the entrance passage
    k.arcade(
      gu,
      vFront,
      yTop,
      gw,
      endWingD + 0.4,
      gh,
      1,
      openW,
      springH,
      isCenter ? trav : travWarm,
      0,
      TG_SURF.grandAshlar
    );

    // Coffered concrete barrel vault over the entry carriageway
    k.vault(
      gu,
      vFront,
      yTop + gh * 0.78,
      endWingD + 0.44,
      gw * 0.92,
      vaultRise * 0.88,
      brickDark,
      Math.PI / 2,
      TG_SURF.terracottaRoof,
      8
    );

    if (isCenter) {
      // Imperial Lex Horreorum / Cura Annonae pedimented travertine attic over the central Porta Galbana
      k.pedimentedRoof(
        gu,
        vFront,
        yTop + gh,
        endWingD + 0.1,
        gw + 0.2,
        Math.max(0.65, H * 0.075),
        {
          marbleColor: trav,
          friezeColor: TG_ROMAN_PALETTE.pompeianRed,
          roofColor: k.pickKilnTile(),
          pitch: 0.14,
          acroteria: true,
          turn: Math.PI / 2,
        }
      );
    } else {
      k.saggingGableRoof(
        gu,
        vFront,
        yTop + gh,
        gw,
        endWingD + 0.1,
        Math.max(0.85, gw * 0.14),
        {
          roofColor: k.pickKilnTile(),
          gableWallColor: trav,
          eaveOverhang: 0.28,
          segments: 2,
        }
      );
    }

    // Basalt (silex) cart ramp stepping from street ground `y` onto `yTop`
    const rampD = Math.min(0.95, margin * 0.75);
    k.box(
      gu,
      effW / 2 + rampD * 0.45,
      y,
      openW * 1.1,
      rampD,
      plinthH * 0.58,
      TG_ROMAN_PALETTE.silexBasalt,
      TG_SURF.silexBasalt,
      TG_SURF.silexBasalt
    );
  }

  // 6. Interior Courtyards (Areae I, II, III): Travertine Portico Arcades, Tally Maeniana & Archaeological Features
  const portDepth = Math.min(3.2, courtW * 0.11);
  const portH = Math.max(3.2, bodyH * 0.52);
  const nCourtArcs = Math.max(5, Math.min(18, Math.round(courtD / 6.4)));
  const courtArchW = Math.min(
    (courtD / Math.max(1, nCourtArcs)) * 0.66,
    (portH - 0.75) * 1.25
  );
  const courtArchSpring = Math.max(
    1.1,
    Math.min(portH * 0.55, portH - courtArchW / 2 - 0.35)
  );

  for (let cIdx = 0; cIdx < 3; cIdx++) {
    const cu = courtCentersU[cIdx];

    // Silex basalt central wagon track down each courtyard
    k.box(
      cu,
      0,
      yTop + 0.01,
      Math.min(5.2, courtW * 0.26),
      courtD - 1.2,
      0.08,
      TG_ROMAN_PALETTE.silexBasalt,
      TG_SURF.silexBasalt,
      TG_SURF.silexBasalt,
      0,
      true
    );

    // Flanking west & east travertine/brick portico arcades shielding the 140 ground-floor cellae doors
    for (const side of [-1, 1] as const) {
      const pu = cu + side * (courtW / 2 - portDepth * 0.68);
      k.arcade(
        pu,
        0,
        yTop,
        courtD - 0.8,
        0.68,
        portH,
        nCourtArcs,
        courtArchW,
        courtArchSpring,
        travWarm,
        Math.PI / 2,
        TG_SURF.travertineAshlar
      );
      // Pentice terracotta portico eaves ledge
      k.box(
        cu + side * (courtW / 2 - portDepth / 2),
        0,
        yTop + portH,
        portDepth,
        courtD - 0.4,
        0.34,
        k.pickKilnTile(),
        TG_SURF.terracottaRoof
      );

      // Cantilevered oak horrearii tally balconies (maeniana) overlooking courtyard loading bays
      for (const mv of [-courtD * 0.26, courtD * 0.26]) {
        k.maenianum(
          cu + side * (courtW / 2 - 0.65),
          mv,
          yTop + bodyH * 0.64,
          Math.min(4.2, courtD * 0.08),
          1.15,
          side < 0 ? Math.PI / 2 : -Math.PI / 2
        );
      }
    }

    if (cIdx === 1) {
      // CENTRAL COURT: Attested Sacellum Genii Horreorum Galbanorum facing the central Porta Galbana (+v)
      const shW = Math.min(6.2, courtW * 0.28);
      const shD = Math.min(8.2, courtD * 0.12);
      const shPodH = Math.min(0.95, bodyH * 0.14);
      // Molded travertine podium + front marble stairs on +v
      k.box(cu, 0, yTop, shW + 0.4, shD + 0.4, shPodH * 0.25, shade(trav, 0.94), TG_SURF.travertineAshlar);
      k.box(cu, -shD * 0.1, yTop + shPodH * 0.25, shW, shD * 0.8, shPodH * 0.75, trav, TG_SURF.grandAshlar, TG_SURF.marblePaving);
      for (let st = 0; st < 3; st++) {
        const stFrac = (st + 1) / 3;
        k.box(
          cu,
          shD * 0.38 - st * (shD * 0.06),
          yTop,
          shW * 0.72,
          shD * 0.22 * (1 - st * 0.25),
          shPodH * stFrac,
          TG_ROMAN_PALETTE.carraraMarble,
          undefined,
          TG_SURF.marblePaving
        );
      }
      const shTopY = yTop + shPodH;
      const shColH = Math.max(2.2, bodyH * 0.36);
      k.box(
        cu,
        -shD * 0.18,
        shTopY,
        shW * 0.82,
        shD * 0.52,
        shColH,
        TG_ROMAN_PALETTE.limewashCream,
        TG_SURF.grandAshlar
      );
      k.colRow(
        cu - shW * 0.36,
        shD * 0.22,
        cu + shW * 0.36,
        shD * 0.22,
        4,
        shTopY,
        shColH,
        Math.min(0.24, shW * 0.045),
        "corinthian",
        TG_ROMAN_PALETTE.carraraMarble
      );
      k.pedimentedRoof(cu, -shD * 0.02, shTopY + shColH, shD * 0.84, shW * 0.9, 0.55, {
        marbleColor: TG_ROMAN_PALETTE.carraraMarble,
        roofColor: k.pickKilnTile(),
        pitch: 0.19,
        acroteria: true,
        turn: Math.PI / 2,
      });
      // Bronze statue of the Genius Horreorum with cornucopia on axis before the +v shrine steps
      k.statue(
        cu,
        shDOffset(courtD, 0.11),
        yTop,
        Math.min(2.3, bodyH * 0.32),
        TG_ROMAN_PALETTE.giltBronze,
        false,
        true
      );

      // Sacred courtyard cypresses & umbrella stone pine shading the central administrative court
      k.cypress(cu - shW * 0.82, -shD * 0.65, yTop, Math.min(9.2, H * 0.78));
      k.cypress(cu + shW * 0.82, -shD * 0.65, yTop, Math.min(8.8, H * 0.75));
      k.stonePine(cu + courtW * 0.18, -courtD * 0.28, yTop, Math.min(11.0, H * 0.92));
    } else {
      // FLANKING COURTS: Brick fire-prevention water basins (lacus), dolia/amphora racks & weighing tables
      const lacW = Math.min(4.8, courtW * 0.24);
      const lacD = Math.min(7.4, courtD * 0.1);
      for (const lv of [-courtD * 0.22, courtD * 0.22]) {
        k.box(
          cu,
          lv,
          yTop,
          lacW,
          lacD,
          0.72,
          trav,
          TG_SURF.travertineAshlar
        );
        k.box(
          cu,
          lv,
          yTop + 0.58,
          lacW - 0.55,
          lacD - 0.55,
          0.18,
          TG_ROMAN_PALETTE.ceruleanWater,
          { k: SURF.plain },
          { k: SURF.plain },
          0,
          true
        );
        k.mossCushions(cu - lacW * 0.43, lv, yTop + 0.72, 0.2, lacD * 0.78, 4, 0.24);
      }

      // Terracotta dolia & wine/oil storage jar clusters staged in courtyard center
      for (let dIdx = 0; dIdx < 5; dIdx++) {
        const dv = -3.6 + dIdx * 1.8;
        for (const du of [-0.95, 0.95]) {
          k.cyl(
            cu + du,
            dv,
            yTop,
            0.52,
            1.18,
            TG_ROMAN_PALETTE.kilnTiles[(dIdx + cIdx) % 6],
            10,
            0.34,
            TG_SURF.terracottaRoof,
            undefined,
            true
          );
        }
      }
    }
  }

  // 7. Tomb of Servius Sulpicius Galba (cos. 108 BCE, excavated 1885 free-standing before the Emporium front of Horrea Galbana)
  const tombD = Math.min(1.75, Math.max(0.95, margin * 0.74));
  const tombV = Math.min(W / 2 - tombD * 0.55, effW / 2 + 0.62 + tombD * 0.5);
  const tombU = -(gateOpenW * 0.95);
  k.box(tombU, tombV, y, 2.9, tombD, 0.55, TG_ROMAN_PALETTE.peperino, TG_SURF.rusticAshlar);
  k.box(tombU, tombV, y + 0.55, 2.35, tombD * 0.8, 2.1, trav, TG_SURF.grandAshlar);
  k.box(tombU, tombV, y + 2.65, 2.6, tombD * 0.9, 0.32, shade(trav, 1.04), TG_SURF.travertineAshlar);
  k.statue(tombU, tombV, y + 2.97, 1.85, TG_ROMAN_PALETTE.agedBronze, false, false);

  // 8. Tiny Glade bryophyte moss cushions in damp courtyard corners & climbing Hedera ivy along Emporium walls
  k.climbingIvy(uWestOuter - outerWingW / 2, -courtD * 0.18, yTop, bodyH * 0.72, Math.PI);
  k.climbingIvy(uEastOuter + outerWingW / 2, courtD * 0.16, yTop, bodyH * 0.68, 0);
  k.climbingIvy(courtCentersU[0] - gateOpenW * 0.8, effW / 2, yTop, bodyH * 0.58, Math.PI / 2);
  k.mossCushions(uWestOuter + outerWingW / 2 + 0.45, vFront - endWingD / 2 - 0.6, yTop + 0.04, 0.5, 1.4, 4, 0.32);
  k.mossCushions(uEastOuter - outerWingW / 2 - 0.45, vRear + endWingD / 2 + 0.6, yTop + 0.04, 0.5, 1.4, 4, 0.32);

  return k.out;
}

function shDOffset(courtD: number, frac: number): number {
  return Math.min(9.5, courtD * frac);
}

// -------------------------------------------------------------------------------------------------
// 2. MONTE TESTACCIO (`a2-monte-testaccio`)
//    Mons Testaceus: artificial 35 m engineered hill of ~53 million broken Baetican Dressel-20
//    olive-oil amphorae stacked in battered muri-di-anfore retaining terraces dusted with white
//    quicklime (calx), switchback mule-cart ramps, basal grotti wine vaults, Annona tally lodge,
//    grassy turf crown, stone pines & cypresses, and the medieval Carnival summit cross.
// -------------------------------------------------------------------------------------------------

function buildMonteTestaccio(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(8, ctx.p.W);
  const H = Math.max(5, ctx.p.H);
  const { y } = ctx.p;

  const sherdPalette = [
    TG_ROMAN_PALETTE.kilnTiles[0],
    TG_ROMAN_PALETTE.limewashApricot,
    TG_ROMAN_PALETTE.kilnTiles[1],
    TG_ROMAN_PALETTE.limewashOchre,
    TG_ROMAN_PALETTE.kilnTiles[2],
    TG_ROMAN_PALETTE.opusBrick,
  ] as const;
  const quicklime = TG_ROMAN_PALETTE.limewashCream;
  const turfDark = TG_ROMAN_PALETTE.mossCrown;
  const turfLight = TG_ROMAN_PALETTE.mossVelvet;

  // 1. Compacted terracotta-sherd talus apron at ground level (strictly inside [-L/2, L/2] x [-W/2, W/2])
  const apronH = Math.max(0.55, H * 0.025);
  k.frustum(
    0,
    0,
    y,
    L * 0.94,
    W * 0.92,
    apronH,
    L * 0.89,
    W * 0.87,
    mix(sherdPalette[0], TG_ROMAN_PALETTE.anisTufa, 0.35),
    { k: SURF.paving, s: PAVING.earth, a: 0.9 }
  );

  // 2. Coalescing stepped amphora-terrace platforms (Rodríguez Almeida 1984: Western Main Platform + Eastern Platform + River Spur)
  //    Each tier is built with battered muri-di-anfore retaining slopes and thin white quicklime (calx) sanitary layers.
  const lobes = [
    {
      // Main Western-Central Testaccio summit ridge (rises to full H)
      u: -L * 0.055,
      v: -W * 0.015,
      baseW: L * 0.76,
      baseD: W * 0.82,
      topW: L * 0.21,
      topD: W * 0.23,
      maxHFrac: 0.9,
      tiers: 7,
      rot: 0.04,
    },
    {
      // Secondary Eastern platform lobe (coalesces into long saddle ridge)
      u: L * 0.145,
      v: W * 0.025,
      baseW: L * 0.58,
      baseD: W * 0.72,
      topW: L * 0.17,
      topD: W * 0.19,
      maxHFrac: 0.8,
      tiers: 6,
      rot: -0.05,
    },
    {
      // Northwestern Emporium shoulder spur
      u: -L * 0.19,
      v: W * 0.06,
      baseW: L * 0.44,
      baseD: W * 0.58,
      topW: L * 0.14,
      topD: W * 0.16,
      maxHFrac: 0.66,
      tiers: 5,
      rot: 0.09,
    },
  ] as const;

  for (let lIdx = 0; lIdx < lobes.length; lIdx++) {
    const lb = lobes[lIdx];
    const totalLobeH = H * lb.maxHFrac - apronH;
    const tierH = totalLobeH / Math.max(1, lb.tiers);

    for (let t = 0; t < lb.tiers; t++) {
      const f0 = t / Math.max(1, lb.tiers);
      const f1 = (t + 1) / Math.max(1, lb.tiers);
      // Slight bench setback between consecutive retaining walls (gradoni)
      const benchIn = t > 0 ? 0.022 : 0;
      const w0 = lb.baseW + (lb.topW - lb.baseW) * f0 - lb.baseW * benchIn;
      const d0 = lb.baseD + (lb.topD - lb.baseD) * f0 - lb.baseD * benchIn;
      const w1 = lb.baseW + (lb.topW - lb.baseW) * f1;
      const d1 = lb.baseD + (lb.topD - lb.baseD) * f1;
      const ty = y + apronH + t * tierH;

      const isUpperTurf = t >= lb.tiers - 2;
      const sherdC = sherdPalette[(t + lIdx * 2) % sherdPalette.length];
      const tierColor = isUpperTurf
        ? mix(sherdC, t === lb.tiers - 1 ? turfLight : turfDark, 0.58)
        : sherdC;

      // Battered amphora-sherd terrace lift
      k.frustum(
        lb.u,
        lb.v,
        ty,
        w0,
        d0,
        tierH * 0.88,
        w1 * 1.02,
        d1 * 1.02,
        tierColor,
        isUpperTurf ? TG_SURF.mossVelvet : TG_SURF.opusTestaceum,
        lb.rot
      );

      // White quicklime (calx) sanitary deodorizing & cementing stratum + amphora-rim bench curb
      const capColor =
        t === lb.tiers - 1
          ? turfLight
          : mix(quicklime, sherdC, t % 2 === 0 ? 0.32 : 0.48);
      k.frustum(
        lb.u,
        lb.v,
        ty + tierH * 0.88,
        w1 * 1.02,
        d1 * 1.02,
        tierH * 0.13,
        w1,
        d1,
        capColor,
        t === lb.tiers - 1 ? TG_SURF.mossVelvet : TG_SURF.rusticAshlar,
        lb.rot
      );
    }
  }

  // 3. Rounded Grassy Turf Summit Crowns & Medieval Carnival Saddle Meadow (reaching exact `y + H`)
  const mainTopY = y + H * 0.9;
  k.dome(
    -L * 0.055,
    -W * 0.015,
    mainTopY - 0.35,
    Math.min(L * 0.11, W * 0.14),
    H * 0.085,
    turfLight,
    16,
    TG_SURF.mossVelvet
  );
  k.dome(
    L * 0.145,
    W * 0.025,
    y + H * 0.8 - 0.3,
    Math.min(L * 0.09, W * 0.12),
    H * 0.075,
    turfDark,
    14,
    TG_SURF.mossVelvet
  );
  // Grassy saddle bridge uniting the two crests where Carnival games & processions gathered
  k.frustum(
    L * 0.045,
    W * 0.005,
    y + H * 0.72,
    L * 0.24,
    W * 0.18,
    H * 0.12,
    L * 0.16,
    W * 0.12,
    mix(turfDark, turfLight, 0.5),
    TG_SURF.mossVelvet
  );

  // Historic Croce di Monte Testaccio (travertine stepped Carnival & Via Crucis summit cross reaching `y + H`)
  const crossU = -L * 0.055;
  const crossV = -W * 0.015;
  const crossBaseY = y + H * 0.945;
  const crossTotalH = Math.max(2.2, H * 0.055);
  k.box(
    crossU,
    crossV,
    crossBaseY,
    2.2,
    2.2,
    crossTotalH * 0.28,
    TG_ROMAN_PALETTE.travertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    crossU,
    crossV,
    crossBaseY + crossTotalH * 0.28,
    0.36,
    0.36,
    crossTotalH * 0.72,
    TG_ROMAN_PALETTE.carraraMarble,
    TG_SURF.grandAshlar
  );
  k.box(
    crossU,
    crossV,
    crossBaseY + crossTotalH * 0.72,
    1.35,
    0.32,
    0.32,
    TG_ROMAN_PALETTE.carraraMarble,
    TG_SURF.grandAshlar
  );

  // 4. Switchback Pack-Mule Haulage Ramps (Clivi) ascending the +v flank with tufa retaining curbs
  const rampSegs = 6;
  for (let r = 0; r < rampSegs; r++) {
    const t0 = r / rampSegs;
    const ru = L * 0.26 - t0 * L * 0.38;
    const rv = W * 0.36 - t0 * W * 0.21;
    const ry = y + apronH + t0 * (H * 0.64);
    const rw = L * 0.095;
    const rd = Math.max(3.2, W * 0.048);
    const rh = (H * 0.64) / rampSegs + 0.55;
    k.box(
      ru,
      rv,
      ry,
      rw,
      rd,
      rh,
      mix(quicklime, TG_ROMAN_PALETTE.anisTufa, 0.45),
      TG_SURF.rusticAshlar,
      TG_SURF.cobbleCourt,
      0.16
    );
    // Stacked Dressel-20 amphora retaining curb along outer ramp edge
    k.box(
      ru,
      rv + rd * 0.44,
      ry + rh,
      rw * 0.94,
      0.55,
      0.62,
      TG_ROMAN_PALETTE.kilnTiles[r % 6],
      TG_SURF.opusTestaceum,
      undefined,
      0.16,
      true
    );
  }

  // 5. Basal Grotti Wine Vaults (cut into the porous cool amphora-sherd base around Via di Monte Testaccio)
  const grottiH = Math.max(3.4, H * 0.13);
  for (const sideV of [-1, 1] as const) {
    const gv = sideV * (W * 0.415);
    for (const guFrac of [-0.24, 0.0, 0.22]) {
      const gu = guFrac * L;
      const gw = Math.min(18, L * 0.095);
      const nArches = 3;
      const aw = Math.min((gw / nArches) * 0.62, (grottiH - 0.8) * 1.2);
      const ah = Math.max(1.2, Math.min(grottiH * 0.54, grottiH - aw / 2 - 0.35));
      k.arcade(
        gu,
        gv,
        y + apronH * 0.4,
        gw,
        2.4,
        grottiH,
        nArches,
        aw,
        ah,
        TG_ROMAN_PALETTE.opusBrickDark,
        0,
        TG_SURF.opusTestaceum
      );
      k.box(
        gu,
        gv,
        y + apronH * 0.4 + grottiH,
        gw + 0.5,
        2.7,
        0.42,
        TG_ROMAN_PALETTE.travertineWarm,
        TG_SURF.travertineAshlar
      );
      k.climbingIvy(
        gu - gw * 0.38,
        gv + sideV * 1.2,
        y + apronH,
        grottiH * 0.85,
        sideV > 0 ? Math.PI / 2 : -Math.PI / 2
      );
    }
  }

  // 6. Roman Annona Olearia Fiscal Tally & Tituli-Picti Inspection Lodge on the open Emporium apron (+u, +v)
  const lodgeU = L * 0.38;
  const lodgeV = W * 0.42;
  const lodgeW = Math.min(14, L * 0.075);
  const lodgeD = Math.min(9.5, W * 0.075);
  const lodgeH = Math.min(5.2, H * 0.16);
  k.quoinedWallBox(lodgeU, lodgeV, y + apronH * 0.5, lodgeW, lodgeD, lodgeH, {
    wallColor: TG_ROMAN_PALETTE.limewashOchre,
    quoinColor: TG_ROMAN_PALETTE.travertine,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    floors: 1,
  });
  k.saggingGableRoof(
    lodgeU,
    lodgeV,
    y + apronH * 0.5 + lodgeH,
    lodgeW,
    lodgeD,
    Math.max(1.3, lodgeD * 0.22),
    {
      roofColor: k.pickKilnTile(),
      gableWallColor: TG_ROMAN_PALETTE.travertineWarm,
      eaveOverhang: 0.38,
      segments: 2,
      antefixes: true,
    }
  );
  // Globular Baetican Dressel-20 olive-oil amphorae stacked beside the tally lodge
  for (let aIdx = 0; aIdx < 6; aIdx++) {
    const au = lodgeU - lodgeW * 0.72 - (aIdx % 3) * 1.15;
    const av = lodgeV + (aIdx < 3 ? -1.1 : 1.1);
    k.cyl(
      au,
      av,
      y + apronH * 0.65,
      0.46,
      0.98,
      sherdPalette[aIdx % sherdPalette.length],
      9,
      0.24,
      TG_SURF.terracottaRoof,
      undefined,
      true
    );
  }

  // Exact stepped amphora-terrace surface height across the 3 coalescing lobes so trees & moss sit cleanly on the slope
  const lobeSurfaceY = (pu: number, pv: number): number => {
    let bestY = y + apronH;
    for (const lb of lobes) {
      const cRot = Math.cos(-lb.rot);
      const sRot = Math.sin(-lb.rot);
      const dx = pu - lb.u;
      const dz = pv - lb.v;
      const lu = Math.abs(dx * cRot - dz * sRot);
      const lv = Math.abs(dx * sRot + dz * cRot);
      const bHalfU = lb.baseW * 0.5;
      const bHalfV = lb.baseD * 0.5;
      if (lu > bHalfU || lv > bHalfV) continue;
      const tHalfU = lb.topW * 0.5;
      const tHalfV = lb.topD * 0.5;
      const fu = Math.min(1, (bHalfU - lu) / Math.max(0.5, bHalfU - tHalfU));
      const fv = Math.min(1, (bHalfV - lv) / Math.max(0.5, bHalfV - tHalfV));
      const f = Math.max(0, Math.min(fu, fv));
      const surfY = y + apronH + f * (H * lb.maxHFrac - apronH);
      if (surfY > bestY) bestY = surfY;
    }
    return bestY;
  };

  // 7. Umbrella Stone Pines, Spindle Cypresses & Turf Moss Cushions grounded accurately on the stepped terraces
  for (const [tu, tv, th] of [
    [-L * 0.13, W * 0.09, Math.min(11.5, H * 0.34)],
    [L * 0.19, -W * 0.08, Math.min(10.8, H * 0.32)],
    [-L * 0.26, -W * 0.14, Math.min(12.2, H * 0.35)],
  ] as const) {
    k.stonePine(tu, tv, lobeSurfaceY(tu, tv) - 0.12, th);
  }
  for (const [cu, cv, ch] of [
    [L * 0.04, -W * 0.12, Math.min(8.8, H * 0.26)],
    [-L * 0.01, W * 0.13, Math.min(8.2, H * 0.24)],
    [L * 0.28, W * 0.12, Math.min(9.0, H * 0.27)],
    [-L * 0.31, W * 0.18, Math.min(8.6, H * 0.25)],
  ] as const) {
    k.cypress(cu, cv, lobeSurfaceY(cu, cv) - 0.12, ch);
  }

  k.mossCushions(-L * 0.06, 0, lobeSurfaceY(-L * 0.06, 0) + 0.04, L * 0.14, W * 0.14, 7, 0.55);
  k.mossCushions(L * 0.14, W * 0.02, lobeSurfaceY(L * 0.14, W * 0.02) + 0.04, L * 0.12, W * 0.12, 6, 0.5);
  k.mossCushions(0, W * 0.24, lobeSurfaceY(0, W * 0.24) + 0.04, L * 0.18, W * 0.06, 6, 0.48);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. PYRAMID OF GAIUS CESTIUS (`a2-pyramid-cestius`)
//    Sepulcrum C. Cestii Epulonis (18–12 BCE): 100-Roman-foot square travertine krepis, steep
//    Nubian-proportioned Luna (Carrara) marble ashlar pyramid (125 Roman feet = 36.4 m), incised
//    CIL VI 1374 titulus panels on East & West faces, Western tomb portal, twin detached fluted
//    Corinthian corner columns, twin Messalla Corvinus bronze portrait statues (CIL VI 1375),
//    Aurelianic brick wall abutments (271–275 CE), and Protestant Cemetery cypresses.
// -------------------------------------------------------------------------------------------------

function buildPyramidOfCestius(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(6, ctx.p.L);
  const W = Math.max(6, ctx.p.W);
  const H = Math.max(6, ctx.p.H);
  const { y } = ctx.p;

  const carrara = TG_ROMAN_PALETTE.carraraMarble;
  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const brick = TG_ROMAN_PALETTE.opusBrick;

  // 1. Squared Travertine Ashlar Foundation Platform (Krepis) & Molded Luna Marble Socle
  const podH = Math.min(2.45, H * 0.068);
  k.box(
    0,
    0,
    y,
    L * 0.96,
    W * 0.96,
    podH * 0.28,
    shade(trav, 0.93),
    TG_SURF.travertineAshlar
  );
  k.box(
    0,
    0,
    y + podH * 0.28,
    L * 0.92,
    W * 0.92,
    podH * 0.54,
    trav,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    y + podH * 0.82,
    L * 0.94,
    W * 0.94,
    podH * 0.18,
    mix(carrara, trav, 0.25),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  const podTop = y + podH;

  // Access steps on the Via Ostiensis / Western front (+u) rising from `y` to `podTop`
  const stairW = W * 0.24;
  const stairRun = L * 0.055;
  for (let s = 0; s < 4; s++) {
    const frac = (s + 1) / 4;
    k.box(
      L * 0.47 - (stairRun * frac) / 2,
      0,
      y,
      stairRun * (1.15 - s * 0.2),
      stairW,
      podH * frac,
      travWarm,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // 2. Steep Nubian-Style Carrara (Luna) Marble Pyramid (`podTop` to `y + H`)
  //    Base `0.76 * L` leaves a clean travertine perimeter terrace for the 4 corner pedestals & statues
  //    with >1.0 m clear air gap while maintaining Cestius's iconic ~68-70 deg Meroitic steepness.
  const pyrBaseL = L * 0.76;
  const pyrBaseW = W * 0.76;
  const pyrH = H - podH;

  // Molded Luna marble orthostate foot collar
  const footH = pyrH * 0.045;
  k.frustum(
    0,
    0,
    podTop,
    pyrBaseL * 1.025,
    pyrBaseW * 1.025,
    footH,
    pyrBaseL * (1 - 0.045),
    pyrBaseW * (1 - 0.045),
    mix(carrara, travWarm, 0.22),
    TG_SURF.grandAshlar
  );

  // Gradated Luna marble ashlar bands (weathered warm ivory below -> bright sunlit Carrara at the apex)
  const bands: readonly [number, number, string][] = [
    [0.045, 0.26, mix(carrara, travWarm, 0.16)],
    [0.26, 0.5, mix(carrara, travWarm, 0.09)],
    [0.5, 0.74, shade(carrara, 0.99)],
  ];
  for (const [t0, t1, col] of bands) {
    k.frustum(
      0,
      0,
      podTop + pyrH * t0,
      pyrBaseL * (1 - t0),
      pyrBaseW * (1 - t0),
      pyrH * (t1 - t0),
      pyrBaseL * (1 - t1),
      pyrBaseW * (1 - t1),
      col,
      TG_SURF.grandAshlar
    );
  }

  // Razor-sharp upper Luna marble pyramidion reaching `y + H`
  const apexBaseFrac = 0.74;
  k.pyr(
    0,
    0,
    podTop + pyrH * apexBaseFrac,
    pyrBaseL * (1 - apexBaseFrac),
    pyrBaseW * (1 - apexBaseFrac),
    pyrH * (1 - apexBaseFrac),
    shade(carrara, 1.03),
    TG_SURF.grandAshlar
  );

  // 3. Flush Slope-Matched Epigraphic Titulus Friezes on East (-u) & West (+u) Faces (CIL VI 1374:
  //    C. CESTIVS L. F. POB. EPVLO PR. TR. PL. VII VIR EPVLONVM / OPVS ABSOLVTVM DIEBVS CCCXXX)
  const insT0 = 0.29;
  const insT1 = 0.365;
  k.frustum(
    0,
    0,
    podTop + pyrH * insT0,
    pyrBaseL * (1 - insT0) + 0.14,
    pyrBaseW * 0.38,
    pyrH * (insT1 - insT0),
    pyrBaseL * (1 - insT1) + 0.14,
    pyrBaseW * 0.34,
    shade(carrara, 0.95),
    TG_SURF.grandAshlar,
    0,
    true
  );
  // Incised bronze-shadowed epigraphic letter lines inside the East & West inscription frames
  const lineT0 = 0.312;
  const lineT1 = 0.344;
  k.frustum(
    0,
    0,
    podTop + pyrH * lineT0,
    pyrBaseL * (1 - lineT0) + 0.18,
    pyrBaseW * 0.32,
    pyrH * (lineT1 - lineT0),
    pyrBaseL * (1 - lineT1) + 0.18,
    pyrBaseW * 0.29,
    mix(TG_ROMAN_PALETTE.peperino, TG_ROMAN_PALETTE.agedBronze, 0.4),
    undefined,
    0,
    true
  );

  // 4. Recessed Western Sepulchral Chamber Portal (+u front) bonded deeply into the 68-degree marble slope
  const doorW = Math.min(1.65, W * 0.062);
  const doorH = Math.min(2.65, pyrH * 0.082);
  const doorU = pyrBaseL / 2 - 0.06;
  // Molded Luna marble portal architrave & cornice anchored solidly into the pyramid slope
  k.box(
    doorU - 0.35,
    0,
    podTop,
    1.45,
    doorW + 0.68,
    doorH + 0.42,
    carrara,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    doorU - 0.26,
    0,
    podTop + doorH + 0.36,
    1.56,
    doorW + 0.96,
    0.26,
    shade(carrara, 1.03),
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  // Dark shadowed crypt doorway reveal
  k.box(
    doorU + 0.16,
    0,
    podTop + 0.05,
    0.42,
    doorW,
    doorH,
    shade(TG_ROMAN_PALETTE.silexBasalt, 0.55),
    undefined,
    undefined,
    0,
    true
  );

  // 5. Four Corner Pedestals: Two Re-erected Fluted Corinthian Columns on West (+u) Corners & Two Weathered Stumps on East (-u)
  const cornerU = L * 0.435;
  const cornerV = W * 0.435;
  const pedW = Math.min(1.25, L * 0.046);
  const pedH = Math.min(1.85, H * 0.052);
  const colH = Math.min(6.2, H * 0.172);
  const colR = Math.min(0.36, L * 0.013);

  for (const su of [-1, 1] as const) {
    for (const sv of [-1, 1] as const) {
      const cu = su * cornerU;
      const cv = sv * cornerV;
      // Molded travertine & Luna marble detached corner pedestal
      k.box(cu, cv, podTop, pedW * 1.18, pedW * 1.18, pedH * 0.22, trav, TG_SURF.travertineAshlar);
      k.box(cu, cv, podTop + pedH * 0.22, pedW, pedW, pedH * 0.62, carrara, TG_SURF.grandAshlar);
      k.box(cu, cv, podTop + pedH * 0.84, pedW * 1.14, pedW * 1.14, pedH * 0.16, shade(carrara, 1.03), TG_SURF.grandAshlar);

      if (su > 0) {
        // Full standing fluted Corinthian columns of Luna marble flanking the Western front (re-erected 1663)
        k.col(cu, cv, podTop + pedH, colR, colH, "corinthian", carrara);
      } else {
        // Archaeological ruined column drum stumps on the Eastern cemetery corners
        k.col(
          cu,
          cv,
          podTop + pedH,
          colR,
          colH * 0.36,
          "plain",
          mix(carrara, travWarm, 0.2)
        );
      }
    }
  }

  // 6. Two Honorary Bronze Statues of Gaius Cestius on Inscribed Messalla Corvinus Bases (CIL VI 1375, Capitoline Museums)
  for (const sv of [-1, 1] as const) {
    k.statue(
      L * 0.425,
      sv * W * 0.185,
      podTop,
      Math.min(2.65, H * 0.076),
      TG_ROMAN_PALETTE.agedBronze,
      false,
      true
    );
  }

  // 7. Aurelianic Brick Curtain-Wall Abutments (271–275 CE, Mura Aureliane bonding into ±v flanks, strictly inside [-W/2, W/2])
  const wallStubL = L * 0.22;
  const wallStubD = W * 0.1;
  const wallStubH = Math.min(11.8, H * 0.325);
  for (const sv of [-1, 1] as const) {
    const wv = sv * (W * 0.435);
    const wu = -L * 0.03;
    k.frustum(
      wu,
      wv,
      y,
      wallStubL,
      wallStubD * 1.06,
      wallStubH,
      wallStubL * 0.94,
      wallStubD * 0.92,
      brick,
      TG_SURF.opusTestaceum
    );
    // Travertine wall-walk stringcourse & Roman brick merlons
    k.box(
      wu,
      wv,
      y + wallStubH,
      wallStubL * 0.98,
      wallStubD,
      0.34,
      travWarm,
      TG_SURF.travertineAshlar
    );
    for (const mu of [-wallStubL * 0.28, wallStubL * 0.28]) {
      k.box(
        wu + mu,
        wv,
        y + wallStubH + 0.34,
        wallStubL * 0.26,
        wallStubD * 0.48,
        0.95,
        TG_ROMAN_PALETTE.opusBrickDark,
        TG_SURF.opusTestaceum,
        undefined,
        0,
        true
      );
    }
    // Climbing Hedera ivy clinging to the Aurelianic brick-to-marble seam
    k.climbingIvy(
      wu + wallStubL * 0.44,
      wv,
      podTop,
      wallStubH * 0.62,
      0
    );
  }

  // 8. Protestant Cemetery Spindle Cypresses, Vertical Krepis Climbing Ivy & Damp Travertine Plinth Moss
  k.cypress(-L * 0.31, -W * 0.43, podTop, Math.min(9.4, H * 0.26));
  k.cypress(-L * 0.31, W * 0.43, podTop, Math.min(8.8, H * 0.245));
  k.climbingIvy(-L * 0.46, W * 0.16, y + 0.15, Math.max(1.2, podH * 0.9), Math.PI);
  k.mossCushions(-L * 0.42, 0, podTop + 0.08, L * 0.08, W * 0.42, 5, 0.34);
  k.mossCushions(L * 0.42, W * 0.31, podTop + 0.08, L * 0.08, W * 0.14, 3, 0.3);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// EXPORTED SHARD REGISTRY (`MONUMENT_SHARD_M24`)
// -------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M24: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-horrea-galbae",
      title: "Horrea Galbana (the warehouses of Galba)",
      latinName: "Horrea Galbana (Horrea Sulpicia)",
      category: "monument",
      culture: "roman",
      eraSpan: [-108, 1885],
      landmarkIds: ["a2-horrea-galbae"],
      dimensionsM: [200, 155, 12],
      materials: [
        "Opus testaceum Roman brick",
        "Opus reticulatum Aniene tufa",
        "Travertine ashlar porticos & quoins",
        "Opus spicatum herringbone brick paving",
        "Extradosed concrete barrel vaults & kiln terracotta tiles",
      ],
      tinyGladeDetails: [
        "Three parallel Severan Marble Plan arcaded courtyards enclosed by multi-bay barrel-vaulted cellae",
        "Sagging 6-swatch kiln terracotta roofs over grain-drying clerestories, gatehouses, and corner pavilions",
        "Central courtyard Sacellum Genii Horreorum Galbanorum with gilt-bronze Genius statue & cypresses",
        "Flanking courtyard travertine lacus fire-safety water basins with moss cushions & stacked dolia",
        "Tomb of Servius Sulpicius Galba (cos. 108 BCE) at the Emporium front, oak maeniana, and climbing ivy",
      ],
      historicalSources: [
        "Lanciani FUR pl. 40-41 (Severan Forma Urbis Romae fr. 24a-d)",
        "Platner-Ashby 1929, pp. 261-262 (Horrea Galbana)",
        "LTUR III, pp. 40-42, s.v. Horrea Galbana (F. Coarelli)",
        "Vitruvius, De Architectura 6.6.4 (granary orientation & raised dry floors)",
        "Claridge Rome 2010; G. Rickman, Roman Granaries and Store Buildings (1971); CIL VI 338, 9972",
      ],
      districtTag: "Emporium / Regio XIII Aventinus",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 54282,
        triangleCount: 24396,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "CRITICAL FIX: moved Tomb of Servius Sulpicius Galba out of the front warehouse wall onto the free-standing Emporium forecourt grounded at y; moved buried corner-pavilion moss into inner courtyard corners & lacus moss onto damp stone rim.",
      },
    },
    build: buildHorreaGalbae,
  },
  {
    meta: {
      id: "monument:rome:a2-monte-testaccio",
      title: "Monte Testaccio (the hill of broken amphorae)",
      latinName: "Mons Testaceus",
      category: "monument",
      culture: "roman",
      eraSpan: [150, 2100],
      landmarkIds: ["a2-monte-testaccio"],
      dimensionsM: [250, 150, 35],
      materials: [
        "Guadalquivir (Baetican) Dressel 20 terracotta amphora sherds (testae)",
        "White quicklime (calx) sanitary cementing strata",
        "Opus testaceum brick basal grotti wine vaults",
        "Meadow turf, Mediterranean stone pines & spindle cypresses",
      ],
      tinyGladeDetails: [
        "Twin-lobed coalescing stepped muri-di-anfore retaining terraces streaked with pale quicklime layers",
        "Switchback pack-mule haulage ramp (clivus) curbed with stacked Dressel-20 amphora rims",
        "Arched brick-and-sherd basal grotti wine cellars draped in climbing Hedera ivy",
        "Roman Annona Olearia fiscal tituli-picti inspection lodge with sagging 6-swatch kiln roof",
        "Overgrown grassy Carnival meadow saddle, umbrella stone pines, cypresses, and travertine summit cross",
      ],
      historicalSources: [
        "E. Rodríguez Almeida, Il Monte Testaccio: ambiente, storia, materiali (Rome, 1984)",
        "Platner-Ashby 1929, pp. 351-352 (Mons Testaceus)",
        "LTUR III, pp. 282-283, s.v. Mons Testaceus (G. Maischberger)",
        "Claridge Rome 2010, pp. 404-406; H. Dressel, CIL XV (tituli picti)",
        "Lanciani FUR pl. 44",
      ],
      districtTag: "Testaccio / Emporium (Regio XIII Aventinus)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 13073,
        triangleCount: 6023,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "CRITICAL FIX: added exact 3-lobe frustum terrain surface sampler so all 3 stone pines, 4 cypresses & terrace moss sit cleanly on the amphora slopes (instead of buried 4-8m); moved Annona Olearia tally lodge out of Lobe 1 onto the open Emporium apron.",
      },
    },
    build: buildMonteTestaccio,
  },
  {
    meta: {
      id: "monument:rome:a2-pyramid-cestius",
      title: "Pyramid of Gaius Cestius",
      latinName: "Sepulcrum C. Cestii Epulonis",
      category: "monument",
      culture: "roman",
      eraSpan: [-12, 2100],
      landmarkIds: ["a2-pyramid-cestius"],
      dimensionsM: [29.5, 29.5, 36.4],
      materials: [
        "Luna (Carrara) white marble ashlar slabs",
        "Travertine foundation krepis & corner pedestals",
        "Opus testaceum Aurelianic brick wall abutments",
        "Aged Roman bronze portrait statuary",
      ],
      tinyGladeDetails: [
        "Steep 68-degree Nubian-proportioned Luna marble ashlar pyramid with subtle weathered course gradation",
        "Slope-matched East and West CIL VI 1374 epigraphic titulus panels & recessed Western tomb portal",
        "Detached fluted Corinthian Luna marble columns on Western corner pedestals & Eastern ruined column drums",
        "Twin bronze portrait statues of Gaius Cestius on Messalla Corvinus pedestals (CIL VI 1375)",
        "Aurelianic brick curtain-wall abutments with merlons, Protestant Cemetery cypresses, moss & climbing ivy",
      ],
      historicalSources: [
        "Platner-Ashby 1929, pp. 478-479 (Sepulcrum C. Cestii)",
        "LTUR IV, pp. 278-279, s.v. Sepulcrum C. Cestii (C. Krause)",
        "Claridge Rome 2010, pp. 406-408 (Pyramid of Gaius Cestius)",
        "Lanciani FUR pl. 41; CIL VI 1374 & 1375",
      ],
      districtTag: "Via Ostiensis / Regio XIII Aventinus",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 5313,
        triangleCount: 2535,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Extended Western tomb portal backing deeply into the 68-degree marble slope to eliminate any gap behind the lintel; relocated vertical climbing ivy from the sloped marble face onto the vertical rear travertine krepis plinth.",
      },
    },
    build: buildPyramidOfCestius,
  },
];
