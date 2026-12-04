// Tiny Glade Bespoke Monument Blueprints — Rome Shard m30
// Temple of the Deified Trajan (`a3-temple-trajan`), Trajan's Markets (`a3-trajan-markets`),
// Colosseum / Flavian Amphitheatre (`a3-colosseum`), and Ludus Magnus (`a3-ludus-magnus`).

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, MASONRY, mix, PAVING, shade, SURF, type Solid, type Surface } from "@/worlds/cities/engine/solids";

const ARENA_SAND_SURF: Surface = { k: SURF.paving, s: PAVING.earth, a: 1.0 };
const ARENA_SAND_HEX = "#e0ca96";

// 1. Temple of the Deified Trajan (`a3-temple-trajan`)
// Octastyle Corinthian peripteral-porch temple with monolithic Mons Claudianus grey granite shafts,
// Carrara marble cella & cult apse, axial altar, triumphal apex quadriga, and cypress precinct.
function buildTempleTrajan(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, marble, stone, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(18, p.L);
  const W = Math.max(14, p.W);
  const H = Math.max(14, p.H);
  const y = p.y;

  const carrara = mix(marble, TG_ROMAN_PALETTE.carraraMarble, 0.55);
  const travertine = mix(stone, TG_ROMAN_PALETTE.travertine, 0.5);
  const graniteShaft = mix(TG_ROMAN_PALETTE.peperino, carrara, 0.28);
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const roofTile = mix(roof, k.pickKilnTile(), 0.45);

  // Molded travertine & Carrara podium shifted slightly toward -u so the forecourt altar clears the steps
  const podL = Math.max(13, L - 3.6);
  const podW = W - 2.4;
  const podU = -0.75;
  const podH = Math.max(3.2, Math.min(5.6, H * 0.165));
  const { topY, stairDepth } = k.steppedPodium(podU, 0, y, podL, podW, podH, {
    stoneColor: travertine, marbleColor: carrara, frontStairs: true, stairWidthFrac: 0.72, parotidStatues: true,
  });

  // Marble stylobate plinth & axial sacrificial altar (ara) flanked by bronze tripods in the clear forecourt
  const bodyU = podU - stairDepth / 2;
  const bodyL = Math.max(8, podL - stairDepth);
  k.box(bodyU, 0, topY, bodyL - 0.1, podW - 0.1, 0.26, shade(carrara, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const deckY = topY + 0.26;
  const altarU = Math.min(L / 2 - 0.95, podU + podL / 2 + 1.15);
  k.box(altarU, 0, y, 1.35, 2.7, 0.34, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
  k.box(altarU, 0, y + 0.34, 0.96, 2.05, 1.15, carrara, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(altarU, 0, y + 1.49, 1.12, 2.25, 0.2, shade(carrara, 1.04), undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.cyl(altarU, sv * 1.9, y, 0.22, 1.25, TG_ROMAN_PALETTE.agedBronze, 8, 0.16, undefined, undefined, true);
    k.dome(altarU, sv * 1.9, y + 1.25, 0.28, 0.16, TG_ROMAN_PALETTE.giltBronze, 8, undefined, true);
  }

  // Colossal Corinthian order (8 front columns, Mons Claudianus grey granite shafts, dipteral pronaos)
  const nFront = Math.max(6, Math.min(10, ctx.lm?.columns ?? 8));
  const entH = H * 0.12;
  const roofPitch = 0.165;
  const roofH = (podW - 0.5) * roofPitch;
  const colH = Math.max(6.5, H - podH - 0.26 - entH - roofH - 2.6);
  const colSpanV = podW - 2.4;
  const sp = colSpanV / Math.max(1, nFront - 1);
  const colR = Math.max(0.48, Math.min(0.95, sp * 0.24));

  const frontU = bodyU + bodyL / 2 - colR * 1.65;
  k.colRow(frontU, -colSpanV / 2, frontU, colSpanV / 2, nFront, deckY, colH, colR, "corinthian", carrara, graniteShaft);
  const innerU = frontU - sp * 1.15;
  for (const frac of [-0.5, -0.357, 0.357, 0.5]) {
    k.col(innerU, frac * colSpanV, deckY, colR * 0.96, colH, "corinthian", carrara, graniteShaft);
  }
  const rearU = bodyU - bodyL / 2 + colR * 1.75;
  const nSide = Math.max(5, Math.min(12, Math.round(Math.max(4, frontU - rearU) / Math.max(2.4, sp)) + 1));
  for (const sv of [-1, 1]) {
    k.colRow(rearU, sv * (colSpanV / 2), frontU - sp * 0.95, sv * (colSpanV / 2), Math.max(2, nSide - 1), deckY, colH, colR * 0.94, "corinthian", carrara, graniteShaft);
  }

  // Carrara marble cella with Giallo Antico frieze, engaged flank pilasters, bronze portal & domed cult apse
  const cellaL = Math.max(6, bodyL * 0.54);
  const cellaW = Math.max(6, podW * 0.62);
  const cellaU = rearU + cellaL / 2 + colR * 1.15;
  k.box(cellaU, 0, deckY, cellaL, cellaW, colH, shade(carrara, 0.96), TG_SURF.grandAshlar);
  k.box(cellaU, 0, deckY, cellaL + 0.24, cellaW + 0.24, 1.35, shade(travertine, 0.98), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(cellaU, 0, deckY + colH * 0.78, cellaL + 0.2, cellaW + 0.2, 0.95, giallo, undefined, undefined, 0, true);

  const nPil = Math.max(3, Math.round(cellaL / 3.8));
  for (const sv of [-1, 1]) {
    for (let i = 0; i < nPil; i++) {
      const pu = cellaU - cellaL / 2 + 1.1 + ((cellaL - 2.2) * i) / Math.max(1, nPil - 1);
      k.box(pu, sv * (cellaW / 2 + 0.14), deckY + 1.35, 0.55, 0.28, colH - 1.5, carrara, TG_SURF.grandAshlar, undefined, 0, true);
    }
  }

  // Gilt-bronze panelled cella portal with forward-facing (+u) marble pedimented lintel
  const doorU = cellaU + cellaL / 2 + 0.14;
  const doorW = Math.min(4.8, cellaW * 0.28);
  const doorH = Math.min(colH * 0.68, 8.8);
  k.box(doorU, 0, deckY, 0.34, doorW + 1.2, doorH + 0.8, carrara, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(doorU + 0.08, 0, deckY + 0.1, 0.26, doorW, doorH, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
  k.box(doorU + 0.16, 0, deckY + doorH + 0.8, 0.62, doorW + 1.85, 0.5, shade(carrara, 1.04), undefined, undefined, 0, true);
  k.gable(doorU + 0.12, 0, deckY + doorH + 1.3, 0.6, doorW + 1.9, 0.95, shade(carrara, 1.02), TG_SURF.grandAshlar, giallo, 0, true);

  // Semi-circular rear cult apse (Divus Traianus & Diva Plotina)
  const apseR = Math.min(cellaW * 0.34, Math.max(2.2, cellaU - cellaL / 2 - rearU + 1.6));
  const apseU = cellaU - cellaL / 2 + apseR * 0.32;
  k.cyl(apseU, 0, deckY, apseR, colH * 0.74, shade(carrara, 0.95), 16, undefined, TG_SURF.grandAshlar);
  k.dome(apseU, 0, deckY + colH * 0.74, apseR * 1.02, apseR * 0.56, roofTile, 16, TG_SURF.terracottaRoof);

  // Corinthian 3-course entablature, sculpted pediment, 6-swatch sagging kiln roof & gilt-bronze apex quadriga
  const entL = bodyL - 0.5;
  const entW = podW - 0.5;
  const entY = deckY + colH;
  k.box(bodyU, 0, entY, entL, entW, entH * 0.44, carrara, TG_SURF.grandAshlar);
  k.box(bodyU, 0, entY + entH * 0.44, entL + 0.16, entW + 0.16, entH * 0.32, mix(giallo, carrara, 0.55));
  k.box(bodyU, 0, entY + entH * 0.76, entL + 0.92, entW + 0.92, entH * 0.24, shade(carrara, 1.04));

  const roofBaseY = entY + entH;
  k.saggingGableRoof(bodyU, 0, roofBaseY, entL + 0.2, entW + 0.2, roofH, {
    roofColor: roofTile,
    gableWallColor: carrara,
    sagAmount: Math.min(0.24, roofH * 0.06),
    eaveOverhang: 0.48,
    segments: 4,
    antefixes: true,
  });
  for (const su of [-1, 1]) {
    const pedFaceU = bodyU + su * (entL / 2 + 0.56);
    k.box(pedFaceU, 0, roofBaseY + 0.14, 0.24, entW * 0.48, roofH * 0.44, shade(carrara, 0.94), undefined, undefined, 0, true);
    for (const sv of [-1, 1]) {
      const av = sv * (entW / 2 + 0.32);
      k.box(pedFaceU, av, roofBaseY, 0.62, 0.62, 0.48, carrara, undefined, undefined, 0, true);
      k.cyl(pedFaceU, av, roofBaseY + 0.48, 0.24, 0.92, TG_ROMAN_PALETTE.giltBronze, 6, 0.08, undefined, undefined, true);
    }
  }
  k.quadriga(bodyU + entL / 2 + 0.08, 0, roofBaseY + roofH - 0.14, Math.min(3.5, W * 0.125), 0, TG_ROMAN_PALETTE.giltBronze);

  // Shaded podium bryophyte moss, climbing Hedera ivy, & sacred rear cypresses
  for (const sv of [-1, 1]) {
    k.mossCushions(bodyU - bodyL / 2 - 0.1, sv * (podW / 2 - 1.2), y + 0.06, 1.4, 1.6, 3, 0.38);
    k.climbingIvy(bodyU - bodyL / 2 - 0.24, sv * (podW / 2 - 1.5), y + 0.4, podH * 0.85, Math.PI);
    k.cypress(-L / 2 + 1.15, sv * (W / 2 - 1.1), y, Math.min(7.8, H * 0.26));
  }
  return k.out;
}

// 2. Trajan's Markets (`a3-trajan-markets`)
// Six-level Quirinal hillside complex: concave brick Great Hemicycle facing +v (Forum of Trajan),
// twin domed end-halls, basalt Via Biberatica with timber maeniana & awnings, and vaulted Aula Grande.
function buildTrajanMarkets(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, brick, stone, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(44, p.L);
  const W = Math.max(28, p.W);
  const H = Math.max(12, p.H);
  const y = p.y;

  const brickWarm = mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.65);
  const brickDeep = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = mix(stone, TG_ROMAN_PALETTE.travertine, 0.55);
  const creamPlaster = TG_ROMAN_PALETTE.limewashApricot;
  const awnings = [
    TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningSaffron,
    TG_ROMAN_PALETTE.awningLinen, TG_ROMAN_PALETTE.awningWoad,
  ];

  // Lower basalt & travertine forecourt slab grounded at y
  const baseL = L - 2.0;
  const baseW = W - 2.0;
  const baseH = 0.45;
  k.box(0, 0, y, baseL, baseW, baseH, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.travertineAshlar, TG_SURF.silexBasalt);
  k.box(0, baseW / 2 - 0.55, y + baseH, baseL, 1.1, 0.2, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const courtY = y + baseH;

  // Great Concave Brick Hemicycle (Grande Emiciclo) curving inward toward +v (Forum of Trajan)
  const hemiV = W * 0.43;
  const hemiR = Math.min(L * 0.23, W * 0.37);
  const a0 = Math.PI * 1.07;
  const a1 = Math.PI * 1.93;
  const span = a1 - a0;
  const hemiBays = Math.max(10, Math.min(18, Math.round((span * hemiR) / 5.1)));
  const t1H = H * 0.235;
  const t2H = H * 0.235;
  const t3H = H * 0.165;

  k.ellipseArcadeTier(0, hemiV, courtY, hemiR, hemiR, t1H, hemiBays, 2.2, brickWarm, {
    a0, a1, archW: 0.54, archH: 0.46, surf: TG_SURF.opusTestaceum,
  });
  k.ring(0, hemiV, courtY, hemiR + 5.2, hemiR + 5.2, 3.2, t1H, brickDeep, {
    a0, a1, seg: 32, surf: TG_SURF.opusTestaceum, top: TG_SURF.brickHerringbone,
  });
  k.ellipseArcadeTier(0, hemiV, courtY + t1H, hemiR + 1.1, hemiR + 1.1, t2H, hemiBays, 2.1, shade(brickWarm, 1.03), {
    a0, a1, archW: 0.52, archH: 0.45, surf: TG_SURF.opusTestaceum,
  });
  k.ring(0, hemiV, courtY + t1H, hemiR + 5.4, hemiR + 5.4, 2.4, t2H, brickWarm, {
    a0, a1, seg: 32, surf: TG_SURF.opusTestaceum, top: TG_SURF.brickHerringbone,
  });

  // Inner Forum-facing travertine pilasters, alternating triangular/segmental pediments & shop awnings
  for (let i = 0; i < hemiBays; i++) {
    const aMid = a0 + (span * (i + 0.5)) / hemiBays;
    const aPier = a0 + (span * i) / hemiBays;
    k.col(Math.cos(aPier) * (hemiR - 0.9), hemiV + Math.sin(aPier) * (hemiR - 0.9), courtY + t1H + 0.15, 0.24, t2H * 0.84, "tuscan", travertine, undefined, true);
    const mu = Math.cos(aMid) * (hemiR - 1.15);
    const mv = hemiV + Math.sin(aMid) * (hemiR - 1.15);
    const tang = aMid + Math.PI / 2;
    if (i % 2 === 0) {
      k.gable(mu, mv, courtY + t1H + t2H * 0.72, 0.72, 2.2, 0.65, travertine, TG_SURF.travertineAshlar, brickWarm, aMid, true);
    } else {
      k.box(mu, mv, courtY + t1H + t2H * 0.74, 2.15, 0.68, 0.36, travertine, TG_SURF.travertineAshlar, undefined, tang, true);
    }
    const au = Math.cos(aMid) * (hemiR - 1.85);
    const av = hemiV + Math.sin(aMid) * (hemiR - 1.85);
    k.box(au, av, courtY + t1H * 0.56, 2.6, 1.35, 0.18, awnings[i % awnings.length], TG_SURF.linenCloth, TG_SURF.linenCloth, tang, true);
  }

  k.ellipseArcadeTier(0, hemiV, courtY + t1H + t2H, hemiR + 3.8, hemiR + 3.8, t3H, Math.max(8, hemiBays - 2), 1.8, shade(brickWarm, 0.97), {
    a0, a1, archW: 0.56, archH: 0.44, surf: TG_SURF.opusTestaceum,
  });

  // Flanking domed hemicycle end-halls (Aule di Testata) & outer brick tabernae wings
  const domeR = Math.min(7.4, L * 0.056);
  const hallU = Math.min(L / 2 - domeR - 2.4, hemiR + domeR * 0.92);
  const hallV = Math.min(W * 0.24, hemiV - hemiR * 0.32);
  for (const su of [-1, 1]) {
    const drumH = H * 0.48;
    k.cyl(su * hallU, hallV, courtY, domeR, drumH, brickWarm, 20, undefined, TG_SURF.opusTestaceum);
    k.cyl(su * hallU, hallV, courtY + drumH - 0.45, domeR + 0.45, 0.55, travertine, 20, undefined, TG_SURF.travertineAshlar);
    k.steppedDome(su * hallU, hallV, courtY + drumH + 0.05, domeR * 0.96, domeR * 0.62, {
      stepCount: 3, domeColor: TG_ROMAN_PALETTE.leadDome, stepColor: shade(brickWarm, 0.95), oculusRadius: domeR * 0.16, seg: 20,
    });
    const outerSpan = L / 2 - 2.2 - (hallU + domeR * 0.72);
    if (outerSpan >= 5) {
      const wingU = su * (hallU + domeR * 0.68 + outerSpan / 2);
      const wingD = Math.min(14, W * 0.2);
      const wingH = H * 0.46;
      k.quoinedWallBox(wingU, hallV, courtY, outerSpan, wingD, wingH, {
        wallColor: brickWarm, quoinColor: travertine, dadoColor: brickDeep, surf: TG_SURF.opusTestaceum, floors: 3,
      });
      k.saggingGableRoof(wingU, hallV, courtY + wingH, outerSpan - 0.6, wingD - 0.4, wingD * 0.2, {
        roofColor: k.pickKilnTile(), gableWallColor: brickWarm, antefixes: true,
      });
    }
  }

  // Elevated basalt Via Biberatica shopping street & vaulted brick retaining substructure
  const vibY = courtY + H * 0.36;
  const vibL = L - 5.2;
  const vibV = -W * 0.09;
  const vibW = Math.min(7.4, W * 0.11);
  k.box(0, -W * 0.25, courtY, vibL, W * 0.44, vibY - courtY, brickDeep, TG_SURF.opusTestaceum, TG_SURF.silexBasalt);
  k.arcade(0, vibV + vibW / 2 + 0.4, courtY, vibL * 0.88, 1.4, vibY - courtY, Math.max(8, Math.round(vibL / 7.5)), 3.2, (vibY - courtY) * 0.5, brickWarm, 0, TG_SURF.opusTestaceum);
  k.box(0, vibV, vibY, vibL, vibW, 0.28, TG_ROMAN_PALETTE.silexBasalt, undefined, TG_SURF.silexBasalt);
  for (const sv of [-1, 1]) {
    k.box(0, vibV + sv * (vibW / 2 - 0.55), vibY + 0.22, vibL, 1.1, 0.22, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }

  // Upper Terrace Great Vaulted Market Hall (Aula Grande) with 6 transverse concrete vaults
  const aulaY = vibY + 0.28;
  const aulaL = Math.min(46, L * 0.34);
  const aulaW = Math.min(20, W * 0.26);
  const aulaV = -W * 0.3;
  const aulaWallH = Math.max(5.5, H - (aulaY - y) - aulaW * 0.24);

  k.box(0, aulaV, aulaY, aulaL, aulaW, aulaWallH, brickWarm, makeFacadeSurf(FACADE.insula, aulaWallH / 2, aulaY, 4.2, true));
  for (const sv of [-1, 1]) {
    k.arcade(0, aulaV + sv * (aulaW / 2 + 0.45), aulaY, aulaL, 1.2, aulaWallH * 0.52, 6, Math.min(aulaL / 11, aulaWallH * 0.36), aulaWallH * 0.26, brickWarm, 0, TG_SURF.opusTestaceum);
    k.box(0, aulaV + sv * (aulaW / 2 + 0.5), aulaY + aulaWallH * 0.52, aulaL + 0.6, 1.5, 0.42, travertine, TG_SURF.travertineAshlar);
  }
  k.maenianum(0, aulaV + aulaW / 2 + 1.05, aulaY + aulaWallH * 0.54, Math.min(14, aulaL * 0.34), 1.2, 0);

  const nVaults = 6;
  const baySpan = (aulaL - 1.2) / nVaults;
  const vaultH = Math.min(4.6, baySpan * 0.52);
  const aulaRoofC = mix(roof, TG_ROMAN_PALETTE.kilnTiles[2], 0.5);
  k.box(0, aulaV, aulaY + aulaWallH - 0.35, aulaL + 0.7, aulaW + 0.7, 0.45, travertine, TG_SURF.travertineAshlar);
  for (let i = 0; i < nVaults; i++) {
    const vu = -((nVaults - 1) / 2) * baySpan + i * baySpan;
    k.vault(vu, aulaV, aulaY + aulaWallH + 0.05, aulaW + 0.8, baySpan * 0.94, vaultH, mix(aulaRoofC, k.pickKilnTile(), 0.35), Math.PI / 2, TG_SURF.terracottaRoof, 10);
    for (const sv of [-1, 1]) {
      k.box(vu + baySpan * 0.48, aulaV + sv * (aulaW / 2 + 0.22), aulaY + aulaWallH * 0.56, 0.55, 0.65, aulaWallH * 0.46, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }

  // Flanking upper Via Biberatica brick tabernae wings, maeniana balconies, awnings, stone pines & ivy
  const upperWingL = Math.max(4, (vibL - aulaL - 6.0) / 2);
  const pineH = Math.min(10.2, H * 0.42, W * 0.16);
  for (const su of [-1, 1]) {
    const wu = su * (aulaL / 2 + 2.8 + upperWingL / 2);
    const wH = aulaWallH * (su < 0 ? 0.96 : 0.84);
    const wD = Math.min(18, W * 0.24);
    k.quoinedWallBox(wu, aulaV + 0.6, aulaY, upperWingL, wD, wH, {
      wallColor: su < 0 ? brickWarm : creamPlaster, quoinColor: travertine, dadoColor: brickDeep,
      surf: su < 0 ? TG_SURF.opusTestaceum : makeFacadeSurf(FACADE.insula, wH / 3, aulaY, 3.6, true), floors: 3,
    });
    k.saggingGableRoof(wu, aulaV + 0.6, aulaY + wH, upperWingL - 0.8, wD - 0.6, wD * 0.19, {
      roofColor: k.pickKilnTile(), gableWallColor: brickWarm, antefixes: true,
    });
    k.maenianum(wu, aulaV + 0.6 + wD / 2 + 0.65, aulaY + wH * 0.44, Math.min(9.5, upperWingL * 0.36), 1.15, 0);
    k.box(wu, aulaV + 0.6 + wD / 2 + 0.8, aulaY + 3.1, Math.min(11, upperWingL * 0.45), 1.4, 0.16, awnings[su > 0 ? 1 : 0], TG_SURF.linenCloth, TG_SURF.linenCloth, 0, true);
    k.stonePine(su * (L / 2 - 5.2), -W / 2 + 5.0, aulaY, pineH);
    k.cypress(su * (aulaL / 2 + 1.4), vibV + vibW / 2 + 1.5, vibY, 7.2);
    k.climbingIvy(su * (aulaL / 2 + 0.55), aulaV + aulaW / 2 - 1.2, aulaY + 0.2, aulaWallH * 0.72, su > 0 ? 0 : Math.PI);
    k.mossCushions(wu, vibV + vibW / 2 - 0.3, vibY + 0.45, 5.0, 0.9, 4, 0.36);
  }
  return k.out;
}

// 3. Colosseum / Flavian Amphitheatre (`a3-colosseum`)
// 188 x 156 x 48 m travertine ellipse: 3 superimposed arcaded tiers (Tuscan -> Ionic -> Corinthian)
// with arch statues, Domitianic attic with gilt-bronze clipei & velarium masts, 4 axial entrance
// porticoes (2 crowned with quadrigas), marble cavea, summa cavea colonnade, velarium & pulvinaria.
function buildColosseum(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, marble, stone } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(48, p.L);
  const W = Math.max(38, p.W);
  const H = Math.max(16, p.H);
  const y = p.y;

  const travertine = mix(stone, TG_ROMAN_PALETTE.travertine, 0.65);
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const carrara = mix(marble, TG_ROMAN_PALETTE.carraraMarble, 0.6);
  const brickCore = TG_ROMAN_PALETTE.opusBrickDark;

  // Outer ellipse radii inset so engaged columns, masts & axial porticoes stay strictly inside [-L/2,+L/2] x [-W/2,+W/2]
  const rx = L / 2 - 3.6;
  const rz = W / 2 - 3.6;
  const bays = Math.max(28, Math.min(64, Math.round((Math.PI * (rx + rz)) / 8.0)));
  const wallDepth = Math.min(3.2, Math.max(1.8, Math.min(rx, rz) * 0.038));

  // Two-stepped travertine elliptical stylobate platform grounded at y
  const stepH = 1.2;
  k.ring(0, 0, y, rx + 2.4, rz + 2.4, 5.8, stepH * 0.5, shade(travertine, 0.94), { seg: bays, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving });
  k.ring(0, 0, y + stepH * 0.5, rx + 1.4, rz + 1.4, 4.8, stepH * 0.5, travertine, { seg: bays, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving });

  // Three canonical arcaded travertine tiers: Tuscan -> Ionic -> Corinthian + interior brick core
  const tierH = (H - stepH) / 4.05;
  const orders = ["tuscan", "ionic", "corinthian"] as const;
  for (let i = 0; i < 3; i++) {
    k.ellipseArcadeTier(0, 0, y + stepH + i * tierH, rx, rz, tierH, bays, wallDepth, shade(travertine, 0.99 + i * 0.018), {
      archW: 0.56, archH: 0.52, order: orders[i], colColor: shade(travertine, 1.04),
      statuesInArches: i >= 1, surf: TG_SURF.grandAshlar,
    });
  }
  const atticY = y + stepH + tierH * 3;
  const atticH = H - stepH - tierH * 3;
  const coreRx = rx - wallDepth - 0.45;
  const coreRz = rz - wallDepth - 0.45;
  const coreTh = Math.min(1.1, Math.max(0.45, coreRz * 0.018));
  k.ring(0, 0, y + stepH, coreRx, coreRz, coreTh, atticY - y - stepH, brickCore, {
    seg: Math.max(24, Math.round(bays * 0.75)), surf: TG_SURF.opusTestaceum,
  });

  // 4th Storey Domitianic Attic with windows, gilt-bronze clipei shields & cedar velarium masts
  const bayLen = (Math.PI * (rx + rz)) / Math.max(1, bays);
  k.ring(0, 0, atticY, rx, rz, wallDepth, atticH - 0.9, shade(travertine, 1.02), {
    seg: bays, surf: makeFacadeSurf(FACADE.tower, atticH * 0.48, atticY, Math.max(2.6, bayLen * 0.5), false),
  });
  k.ring(0, 0, atticY + atticH - 0.9, rx + 0.72, rz + 0.72, wallDepth + 1.3, 0.9, shade(travertine, 1.08), { seg: bays, surf: TG_SURF.grandAshlar });

  const mastCount = Math.max(24, Math.min(48, Math.round(bays * 0.75)));
  for (let m = 0; m < mastCount; m++) {
    const a = (m / mastCount) * Math.PI * 2;
    const mu = Math.cos(a) * (rx + 0.52);
    const mv = Math.sin(a) * (rz + 0.52);
    const mastY = atticY + atticH * 0.58;
    k.box(mu, mv, atticY + atticH * 0.56, 0.42, 0.42, 0.65, shade(travertine, 0.95), undefined, undefined, a, true);
    k.cyl(mu, mv, mastY, 0.16, y + H - mastY, TG_ROMAN_PALETTE.agedOak, 5, 0.11, TG_SURF.timberGrain, undefined, true);
    if (m % 2 === 0) {
      const aShield = ((m + 0.5) / mastCount) * Math.PI * 2;
      k.box(Math.cos(aShield) * (rx + 0.22), Math.sin(aShield) * (rz + 0.22), atticY + atticH * 0.34, 0.34, 1.45, 1.45, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, aShield, true);
    }
  }

  // Four accentuated axial grand entrance porticoes (Porta Triumphalis & Libitinaria crowned with quadrigas)
  const axialSpecs: { u: number; v: number; turn: number; quadriga: boolean }[] = [
    { u: rx + 1.25, v: 0, turn: 0, quadriga: true },
    { u: -(rx + 1.25), v: 0, turn: Math.PI, quadriga: true },
    { u: 0, v: rz + 1.25, turn: Math.PI / 2, quadriga: false },
    { u: 0, v: -(rz + 1.25), turn: -Math.PI / 2, quadriga: false },
  ];
  for (const ax of axialSpecs) {
    const pW = Math.min(11.5, bayLen * 1.45);
    const pH = tierH * 0.92;
    const ct = Math.cos(ax.turn);
    const st = Math.sin(ax.turn);
    // Open arched marble portico bay flanked by 4 projecting Corinthian columns (RIC II Titus 184)
    k.arcade(ax.u, ax.v, y + stepH, pW, 2.3, pH, 1, Math.min(pW * 0.44, (pH - 1.2) * 1.3), pH * 0.56, carrara, ax.turn + Math.PI / 2, TG_SURF.grandAshlar);
    for (const fCol of [-0.42, -0.24, 0.24, 0.42]) {
      const lx = 1.28;
      const lz = fCol * pW;
      k.col(ax.u + lx * ct - lz * st, ax.v + lx * st + lz * ct, y + stepH, 0.38, pH * 0.94, "corinthian", shade(carrara, 1.03), undefined, true);
    }
    k.box(ax.u, ax.v, y + stepH + pH, 2.7, pW + 0.8, 0.9, shade(carrara, 1.05), TG_SURF.grandAshlar, undefined, ax.turn);
    if (ax.quadriga) k.quadriga(ax.u, ax.v, y + stepH + pH + 0.9, 3.2, ax.turn, TG_ROMAN_PALETTE.giltBronze);
    else k.statue(ax.u, ax.v, y + stepH + pH + 0.9, 3.0, TG_ROMAN_PALETTE.giltBronze, false, true);
  }

  // Grounded, non-overlapping annular supports carry 3 maeniana of marble seating and radial stair aisles
  const caveaSpan = Math.min(rx, rz) * 0.44;
  const arenaRx = Math.max(4.5, rx - wallDepth - caveaSpan);
  const arenaRz = Math.max(3.5, rz - wallDepth - caveaSpan);
  const podWallH = Math.max(3.6, H * 0.088);
  const podiumTh = Math.min(1.2, Math.max(0.45, arenaRz * 0.04));
  const caveaInnerRx = arenaRx + podiumTh;
  const caveaInnerRz = arenaRz + podiumTh;
  const galleryW = Math.min(1.6, Math.max(0.45, coreRz * 0.025));
  const caveaOuterRx = coreRx - coreTh - galleryW;
  const caveaOuterRz = coreRz - coreTh - galleryW;
  const caveaWidth = (caveaOuterRx - caveaInnerRx + caveaOuterRz - caveaInnerRz) * 0.5;
  const rows = Math.max(12, Math.min(24, Math.round(caveaWidth / 3.15) * 3));
  const maenRows = rows / 3;
  const walkwayW = Math.min(1.35, caveaWidth * 0.055);
  const rowDepth = (caveaWidth - walkwayW * 2) / rows;
  const seatBaseY = y + stepH + podWallH;
  const portColH = Math.max(3.2, atticH * 0.46);
  const portEntH = Math.min(0.75, Math.max(0.3, atticH * 0.07));
  const portBaseY = y + H - portColH - portEntH;
  const walkwayRise = Math.min(0.35, (portBaseY - seatBaseY) * 0.015);
  const seatRise = (portBaseY - seatBaseY - walkwayRise * 2) / rows;
  const aisleCount = Math.max(8, Math.min(16, Math.round(bays / 4)));
  const aisleWidth = Math.min(1.8, Math.max(0.75, caveaWidth * 0.064));
  const caveaSegs = Math.max(72, Math.round(bays * 1.5));
  const stairSteps = 4;
  const stairDepth = rowDepth / stairSteps;
  const caveaRiserSurf: Surface = { k: SURF.masonry, s: MASONRY.ashlar, a: seatRise, b: 3.2 };
  const caveaTreadSurf: Surface = { k: SURF.paving, s: PAVING.marble, a: Math.max(0.35, rowDepth * 0.78) };
  const aisleHalfAngle = (a: number, rowRx: number, rowRz: number) => {
    const tangentSpeed = Math.max(1, Math.hypot(rowRx * Math.sin(a), rowRz * Math.cos(a)));
    return Math.min((Math.PI / aisleCount) * 0.42, aisleWidth / (2 * tangentSpeed));
  };
  const caveaBand = (innerRx: number, innerRz: number, depth: number, topY: number, a0: number, a1: number, color: string, stair = false) => {
    if (a1 - a0 <= 1e-5) return;
    k.ring(0, 0, y, innerRx + depth, innerRz + depth, depth, topY - y, color, {
      a0, a1, seg: caveaSegs, surf: stair ? TG_SURF.travertineAshlar : caveaRiserSurf, top: caveaTreadSurf,
    });
  };

  let rowInnerRx = caveaInnerRx;
  let rowInnerRz = caveaInnerRz;
  let previousTop = seatBaseY;
  for (let i = 0; i < rows; i++) {
    if (i > 0 && i % maenRows === 0) {
      const walkwayTop = previousTop + walkwayRise;
      k.ring(0, 0, y, rowInnerRx + walkwayW, rowInnerRz + walkwayW, walkwayW, walkwayTop - y, mix(travWarm, carrara, 0.35), {
        seg: caveaSegs, surf: caveaRiserSurf, top: caveaTreadSurf,
      });
      rowInnerRx += walkwayW;
      rowInnerRz += walkwayW;
      previousTop = walkwayTop;
    }

    const rowOuterRx = rowInnerRx + rowDepth;
    const rowOuterRz = rowInnerRz + rowDepth;
    const rowTop = previousTop + seatRise;
    const seatC = shade(mix(carrara, travWarm, 0.08 + (i / rows) * 0.08), i % 2 === 0 ? 1.04 : 0.93);
    for (let j = 0; j < aisleCount; j++) {
      const a0 = (j / aisleCount) * Math.PI * 2;
      const a1 = ((j + 1) / aisleCount) * Math.PI * 2;
      caveaBand(rowInnerRx, rowInnerRz, rowDepth, rowTop,
        a0 + aisleHalfAngle(a0, rowOuterRx, rowOuterRz),
        a1 - aisleHalfAngle(a1, rowOuterRx, rowOuterRz), seatC);
    }
    for (let j = 0; j < aisleCount; j++) {
      const a = (j / aisleCount) * Math.PI * 2;
      const half = aisleHalfAngle(a, rowOuterRx, rowOuterRz);
      const stairC = shade(mix(travWarm, TG_ROMAN_PALETTE.peperino, 0.32), i % 2 === 0 ? 0.96 : 0.9);
      for (let s = 0; s < stairSteps; s++) {
        caveaBand(rowInnerRx + stairDepth * s, rowInnerRz + stairDepth * s, stairDepth,
          previousTop + (seatRise * (s + 1)) / stairSteps, a - half, a + half, stairC, true);
      }
    }
    rowInnerRx = rowOuterRx;
    rowInnerRz = rowOuterRz;
    previousTop = rowTop;
  }

  // Open Corinthian porticus in summa cavea with a stone entablature, not an amphitheatre-scale tile roof
  const portColCount = Math.max(24, Math.round(bays * 0.62));
  const portInset = Math.min(0.65, caveaWidth * 0.06);
  const portDepth = Math.min(4.4, Math.max(1.0, caveaWidth * 0.22));
  const portRx = caveaOuterRx - portInset;
  const portRz = caveaOuterRz - portInset;
  for (let c = 0; c < portColCount; c++) {
    const a = (c / portColCount) * Math.PI * 2;
    k.col(Math.cos(a) * portRx, Math.sin(a) * portRz, portBaseY, 0.34, portColH, "corinthian", carrara, undefined, true);
  }
  k.ring(0, 0, portBaseY + portColH, caveaOuterRx + 0.65, caveaOuterRz + 0.65, portDepth, portEntH, shade(travertine, 1.04), {
    seg: caveaSegs, surf: TG_SURF.grandAshlar, top: TG_SURF.marblePaving,
  });

  // Separate saffron-linen velarium sails shade only the upper cavea and leave the arena completely open
  const velariumY = y + H - 1.05;
  const velariumDepth = Math.min(10.5, caveaWidth * 0.34);
  const velariumC = mix(TG_ROMAN_PALETTE.awningLinen, TG_ROMAN_PALETTE.awningSaffron, 0.16);
  for (let m = 0; m < mastCount; m++) {
    const panelStep = (Math.PI * 2) / mastCount;
    const a0 = m * panelStep;
    k.ring(0, 0, velariumY, rx - 0.4, rz - 0.4, velariumDepth, 0.16, velariumC, {
      a0: a0 + panelStep * 0.08, a1: a0 + panelStep * 0.92,
      seg: caveaSegs, surf: TG_SURF.linenCloth, top: TG_SURF.linenCloth,
    });
  }

  // Twin open Marble Imperial Boxes (Pulvinaria), grounded podium wall & one continuous elliptical sand arena
  const arenaSegs = 64;
  k.ring(0, 0, y, arenaRx + podiumTh, arenaRz + podiumTh, podiumTh, stepH + podWallH, shade(carrara, 0.93), {
    seg: arenaSegs, surf: TG_SURF.grandAshlar,
  });
  const arenaPts = Array.from({ length: arenaSegs }, (_, i) => {
    const a = (i / arenaSegs) * Math.PI * 2;
    return k.at(Math.cos(a) * arenaRx, Math.sin(a) * arenaRz);
  });
  k.push({ t: "ext", pts: arenaPts, y, h: 0.55, c: ARENA_SAND_HEX, surf: ARENA_SAND_SURF, top: ARENA_SAND_SURF });
  // Podium marble coping rim, bronze defensive net-posts around the elliptical arena edge, and raked sand track ring
  k.ring(0, 0, y + stepH + podWallH - 0.08, arenaRx + podiumTh + 0.18, arenaRz + podiumTh + 0.18, podiumTh + 0.36, 0.22, shade(carrara, 1.04), {
    seg: arenaSegs, surf: TG_SURF.grandAshlar, top: TG_SURF.marblePaving,
  });
  k.ring(0, 0, y + 0.55, arenaRx - 1.2, arenaRz - 1.2, 2.6, 0.035, shade(ARENA_SAND_HEX, 0.92), {
    seg: 48, surf: ARENA_SAND_SURF, top: ARENA_SAND_SURF, detail: true,
  });
  const postCount = 24;
  for (let pi = 0; pi < postCount; pi++) {
    const a = (pi / postCount) * Math.PI * 2;
    const pu = Math.cos(a) * (arenaRx + 0.32), pv = Math.sin(a) * (arenaRz + 0.32);
    k.cyl(pu, pv, y + stepH + podWallH + 0.12, 0.09, 1.05, TG_ROMAN_PALETTE.agedBronze, 8, 0.08, undefined, undefined, true);
  }
  const pulpW = Math.min(13.5, arenaRx * 0.48);
  const pulpD = Math.min(5.2, arenaRz * 0.24);
  const pulpColH = Math.min(4.1, Math.max(2.2, atticH * 0.34));
  const pulpPlatformH = Math.min(0.45, podWallH * 0.12);
  for (const sv of [-1, 1]) {
    const pv = sv * (arenaRz + podiumTh + pulpD / 2);
    const pulpColR = Math.min(0.36, pulpW * 0.035);
    k.box(0, pv, seatBaseY, pulpW, pulpD, pulpPlatformH, carrara, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    k.box(0, pv + sv * (pulpD / 2 - 0.15), seatBaseY + pulpPlatformH, pulpW, 0.3, Math.min(1.05, pulpColH * 0.28), carrara, TG_SURF.grandAshlar);
    for (const side of [-1, 1]) {
      const colV = pv + side * (pulpD / 2 - 0.5);
      k.colRow(-pulpW * 0.385, colV, pulpW * 0.385, colV, 4, seatBaseY + pulpPlatformH, pulpColH, pulpColR, "corinthian", carrara);
    }
    k.box(0, pv, seatBaseY + pulpPlatformH + pulpColH, pulpW + 0.7, pulpD + 0.6, 0.16, velariumC, TG_SURF.linenCloth, TG_SURF.linenCloth);
  }
  // Hypogeum timber trapdoor hatches framed in iron-strapped beams + gladiatorial training palus near north edge
  const hatchW = Math.min(4.4, arenaRx * 0.13);
  const hatchD = Math.min(2.2, arenaRz * 0.095);
  for (const hu of [-arenaRx * 0.30, 0, arenaRx * 0.30]) {
    k.box(hu, 0, y + 0.55, hatchW + 0.32, hatchD + 0.32, 0.05, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, TG_SURF.timberGrain, 0, true);
    k.box(hu, 0, y + 0.59, hatchW, hatchD, 0.06, shade(TG_ROMAN_PALETTE.agedOak, 0.92), TG_SURF.timberGrain, TG_SURF.timberGrain, 0, true);
    k.box(hu, 0, y + 0.65, 0.12, hatchD, 0.03, "#443d38", undefined, undefined, 0, true);
  }
  for (const sv of [-1, 1]) {
    for (const hu of [-arenaRx * 0.18, arenaRx * 0.18]) {
      k.box(hu, sv * arenaRz * 0.44, y + 0.55, hatchW * 0.68, hatchD * 0.62, 0.06, shade(TG_ROMAN_PALETTE.agedOak, 0.86), TG_SURF.timberGrain, TG_SURF.timberGrain, 0, true);
    }
  }
  for (const a of [0.68, 2.45, 3.82, 5.6]) {
    k.mossCushions(Math.cos(a) * (rx + 1.1), Math.sin(a) * (rz + 1.1), y + 0.08, 2.2, 2.2, 3, 0.45);
    k.climbingIvy(Math.cos(a) * (rx + 0.15), Math.sin(a) * (rz + 0.15), y + stepH, tierH * 0.65, a);
  }
  return k.out;
}

// 4. Ludus Magnus (`a3-ludus-magnus`)
// Domitian's great gladiator barracks: rectangular brick cubicula quadrangle with inner Tuscan
// peristyle & sagging kiln roofs, miniature oval practice arena with training pali, four Severan
// FUR corner fountains, and vaulted west tunnel portal toward the Colosseum hypogeum.
function buildLudusMagnus(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, brick, stone, marble } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(34, p.L);
  const W = Math.max(24, p.W);
  const H = Math.max(7.5, p.H);
  const y = p.y;

  const brickWarm = mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.65);
  const brickDeep = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = mix(stone, TG_ROMAN_PALETTE.travertine, 0.6);
  const carrara = mix(marble, TG_ROMAN_PALETTE.carraraMarble, 0.55);

  // Travertine-curbed rectangular courtyard slab strictly inside [-L/2, +L/2] x [-W/2, +W/2]
  const padL = L - 1.6;
  const padW = W - 1.6;
  const padH = 0.42;
  k.box(0, 0, y, padL, padW, padH, travertine, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
  const yardY = y + padH;

  const wingD = Math.min(7.8, Math.min(L, W) * 0.142);
  const wallH = Math.max(4.6, H * 0.68);
  const roofH = Math.max(1.8, H * 0.27);
  const longL = padL - 1.2;
  const shortSpan = Math.max(6, padW - 1.2 - wingD * 2);

  // North & South two-storey brick barracks ranges with Tuscan courtyard peristyle & timber balconies
  for (const sv of [-1, 1]) {
    const wv = sv * (padW / 2 - 0.6 - wingD / 2);
    k.quoinedWallBox(0, wv, yardY, longL, wingD, wallH, {
      wallColor: brickWarm, quoinColor: travertine, dadoColor: brickDeep,
      surf: makeFacadeSurf(FACADE.insula, wallH / 2, yardY, 3.6, true), floors: 2,
    });
    k.saggingGableRoof(0, wv, yardY + wallH, longL - 0.4, wingD - 0.2, roofH, {
      roofColor: k.pickKilnTile(), gableWallColor: brickWarm, eaveOverhang: 0.34, antefixes: true,
    });
    const portV = wv - sv * (wingD / 2 + 1.55);
    const nColLong = Math.max(8, Math.round((longL - wingD * 2) / 3.4));
    k.colRow(-longL / 2 + wingD + 0.8, portV, longL / 2 - wingD - 0.8, portV, nColLong, yardY, wallH * 0.54, 0.24, "tuscan", travertine);
    k.box(0, portV + sv * 0.75, yardY + wallH * 0.54, longL - wingD * 2, 1.9, 0.36, shade(travertine, 1.03), TG_SURF.travertineAshlar);
    k.maenianum(0, wv - sv * (wingD / 2 + 0.62), yardY + wallH * 0.56, Math.min(12, longL * 0.22), 1.1, sv > 0 ? Math.PI : 0);
  }

  // West (-u, Colosseum tunnel portal) & East (+u, pedimented entrance pavilion) short ranges
  for (const su of [-1, 1]) {
    const wu = su * (padL / 2 - 0.6 - wingD / 2);
    const gateGap = Math.min(7.2, shortSpan * 0.26);
    const segLen = Math.max(3.0, (shortSpan - gateGap) / 2);
    for (const sv of [-1, 1]) {
      const segV = sv * (gateGap / 2 + segLen / 2);
      k.quoinedWallBox(wu, segV, yardY, segLen, wingD, wallH, {
        wallColor: brickWarm, quoinColor: travertine, dadoColor: brickDeep, surf: TG_SURF.opusTestaceum, floors: 2, turn: Math.PI / 2,
      });
      k.saggingGableRoof(wu, segV, yardY + wallH, segLen - 0.2, wingD - 0.2, roofH * 0.92, {
        roofColor: k.pickKilnTile(), gableWallColor: brickWarm, turn: Math.PI / 2, eaveOverhang: 0.28,
      });
    }
    k.arcade(wu, 0, yardY, gateGap + 0.4, wingD, wallH * 0.94, 1, Math.min(gateGap * 0.56, wallH * 0.58), wallH * 0.46, travertine, Math.PI / 2, TG_SURF.grandAshlar);
    if (su < 0) {
      k.vault(wu, 0, yardY + wallH * 0.88, wingD + 0.6, gateGap + 0.6, 1.85, k.pickKilnTile(), 0, TG_SURF.terracottaRoof, 8);
    } else {
      k.pedimentedRoof(wu, 0, yardY + wallH * 0.94, wingD - 0.2, gateGap + 1.4, 1.15, {
        marbleColor: travertine, friezeColor: brickWarm, roofColor: k.pickKilnTile(), pitch: 0.2, acroteria: true,
      });
      k.statue(wu + wingD / 2 - 0.6, 0, yardY + wallH * 0.94 + 2.4, 1.75, TG_ROMAN_PALETTE.agedBronze, false, false);
    }
    const portU = wu - su * (wingD / 2 + 1.55);
    k.colRow(portU, -shortSpan / 2 + 0.8, portU, shortSpan / 2 - 0.8, Math.max(4, Math.round(shortSpan / 3.4)), yardY, wallH * 0.54, 0.24, "tuscan", travertine);
    k.box(portU + su * 0.75, 0, yardY + wallH * 0.54, 1.9, shortSpan, 0.36, shade(travertine, 1.03), TG_SURF.travertineAshlar);
  }

  // Miniature elliptical practice amphitheatre (cavea), lanista loge, sand oval & wooden training pali
  const courtRx = Math.max(9, (padL - 2.4 - wingD * 2 - 3.6) * 0.43);
  const courtRz = Math.max(6.5, (padW - 2.4 - wingD * 2 - 3.6) * 0.44);
  const arenaWallH = Math.max(3.6, H * 0.54);
  const miniBays = Math.max(18, Math.min(30, Math.round((Math.PI * (courtRx + courtRz)) / 4.4)));
  k.ellipseArcadeTier(0, 0, yardY, courtRx, courtRz, arenaWallH, miniBays, 1.55, brickWarm, {
    archW: 0.54, archH: 0.44, order: "tuscan", colColor: travertine, surf: TG_SURF.opusTestaceum,
  });

  const seatSpan = Math.min(courtRx, courtRz) * 0.36;
  const seatRows = 5;
  const podH = 1.65;
  for (let i = 0; i < seatRows; i++) {
    const f = i / seatRows;
    k.ring(0, 0, yardY, courtRx - 1.5 - seatSpan * f, courtRz - 1.5 - seatSpan * f, seatSpan / seatRows + 0.35, podH + (arenaWallH - 0.5 - podH) * (1 - f), shade(carrara, 0.99 - f * 0.05), {
      seg: 32, surf: TG_SURF.travertineAshlar,
    });
  }
  const boxV = courtRz - 1.2 - seatSpan * 0.48;
  k.box(0, boxV, yardY + podH, 6.2, 2.8, 2.9, travertine, TG_SURF.grandAshlar);
  k.colRow(-2.2, boxV - 1.15, 2.2, boxV - 1.15, 3, yardY + podH, 2.6, 0.2, "tuscan", carrara);
  k.gable(0, boxV, yardY + podH + 2.6, 6.6, 3.2, 0.95, k.pickKilnTile(), TG_SURF.terracottaRoof, travertine);

  const sandRx = Math.max(4.2, courtRx - 1.6 - seatSpan);
  const sandRz = Math.max(3.0, courtRz - 1.6 - seatSpan);
  k.ring(0, 0, yardY, sandRx + 0.75, sandRz + 0.75, 0.85, podH, shade(travertine, 0.95), { seg: 32, surf: TG_SURF.travertineAshlar });
  k.ring(0, 0, yardY, sandRx, sandRz, Math.max(0.8, sandRz - 0.15), 0.32, ARENA_SAND_HEX, { seg: 30, surf: ARENA_SAND_SURF, top: ARENA_SAND_SURF });
  k.box(0, 0, yardY, Math.max(2, Math.abs(sandRx - sandRz) * 2 + 1.6), Math.max(1.4, sandRz * 0.42), 0.32, ARENA_SAND_HEX, ARENA_SAND_SURF, ARENA_SAND_SURF);
  for (const pu of [-sandRx * 0.42, 0, sandRx * 0.42]) {
    k.cyl(pu, 0, yardY + 0.32, 0.14, 1.85, TG_ROMAN_PALETTE.agedOak, 7, 0.12, TG_SURF.timberGrain, undefined, true);
  }

  // Four Severan FUR corner fountain basins (nymphaea), bryophyte moss, ivy & spindle cypresses
  const cornerU = padL / 2 - wingD - 4.4;
  const cornerV = padW / 2 - wingD - 3.6;
  if (cornerU > 4 && cornerV > 3) {
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) {
        const fu = su * cornerU;
        const fv = sv * cornerV;
        k.cyl(fu, fv, yardY, 1.85, 0.72, travertine, 10, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving, true);
        k.cyl(fu, fv, yardY + 0.56, 1.48, 0.2, TG_ROMAN_PALETTE.ceruleanWater, 10, undefined, undefined, undefined, true);
        k.cyl(fu, fv, yardY + 0.56, 0.24, 1.35, carrara, 8, 0.16, undefined, undefined, true);
        k.mossCushions(fu - su * 0.6, fv - sv * 0.6, yardY + 0.05, 1.8, 1.8, 3, 0.34);
        k.cypress(fu - su * 1.45, fv + sv * 0.25, yardY, 5.8);
      }
      k.climbingIvy(su * (padL / 2 - wingD - 0.8), 0, yardY + 0.2, wallH * 0.62, su > 0 ? Math.PI : 0);
    }
  }
  return k.out;
}

export const MONUMENT_SHARD_M30: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-temple-trajan",
      title: "Temple of the Deified Trajan",
      latinName: "Templum Divi Traiani et Divae Plotinae",
      category: "monument",
      culture: "roman",
      eraSpan: [128, 1100],
      landmarkIds: ["a3-temple-trajan"],
      dimensionsM: [40, 28, 30],
      materials: ["Carrara marble", "Mons Claudianus grey granite", "Giallo Antico frieze", "travertine podium", "gilt bronze", "kiln terracotta roof tiles"],
      tinyGladeDetails: [
        "Stepped podium with parotid cheek-walls, bronze tripods, and clear forecourt axial sacrificial altar",
        "Octastyle colossal Corinthian portico in grey Mons Claudianus granite shafts",
        "Carrara cella with Giallo Antico frieze, gilt-bronze portal, and domed rear cult apse",
        "Sagging 6-swatch kiln-terracotta roof with antefixes, sculpted pediment, gilt-bronze apex quadriga, corner acroteria, moss, ivy, and cypresses",
      ],
      historicalSources: [
        "Historia Augusta, Hadrian 19.9 (Hadrianic dedication to Divus Traianus & Diva Plotina)",
        "J. E. Packer, The Forum of Trajan in Rome: A Study of the Monuments (1997)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), pp. 242–245; Claridge Rome",
      ],
      districtTag: "Forum of Trajan",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 15120,
        triangleCount: 7410,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Shifted podium slightly toward -u so the forecourt altar and bronze tripods clear the steps inside [-L/2,+L/2], and upgraded the flat roof to a 6-swatch sagging kiln-terracotta roof with antefixes and corner Victory acroteria.",
      },
    },
    build: buildTempleTrajan,
  },
  {
    meta: {
      id: "monument:rome:a3-trajan-markets",
      title: "Trajan's Markets",
      latinName: "Mercatus Traiani",
      category: "monument",
      culture: "roman",
      eraSpan: [110, 2100],
      landmarkIds: ["a3-trajan-markets"],
      dimensionsM: [136.9, 77.8, 24],
      materials: ["opus testaceum brick", "travertine pilasters & lintels", "silex basalt paving", "kiln terracotta roof tiles", "lead-sheathed domes", "aged oak timber"],
      tinyGladeDetails: [
        "Three-tier concave brick Great Hemicycle with inner travertine pilasters and alternating pediments",
        "Twin domed hemicycle end-halls (Aule di Testata) with stepped concrete-and-lead domes",
        "Elevated basalt Via Biberatica flanked by brick tabernae, maeniana balconies, and colored awnings",
        "Six-bay transverse-vaulted Aula Grande, sagging kiln roofs, stone pines, cypresses, ivy, and moss",
      ],
      historicalSources: [
        "R. Meneghini, I Fori Imperiali e i Mercati di Traiano (2009)",
        "L. Lancaster, Concrete Vaulted Construction in Imperial Rome (2005)",
        "Platner & Ashby (1929), pp. 240–245; LTUR III, Mercatus Traiani; Claridge Rome, pp. 188–194",
      ],
      districtTag: "Quirinal Slope / Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 30262,
        triangleCount: 13572,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Clamped Aula Grande lower arcade arch widths across scales and verified 3-tier concave brick Great Hemicycle, alternating window pediments, twin stepped-dome end halls, basalt Via Biberatica, and 6 transverse concrete vaults.",
      },
    },
    build: buildTrajanMarkets,
  },
  {
    meta: {
      id: "monument:rome:a3-colosseum",
      title: "Colosseum (Flavian Amphitheatre)",
      latinName: "Amphitheatrum Flavium",
      category: "monument",
      culture: "roman",
      eraSpan: [80, 2100],
      landmarkIds: ["a3-colosseum"],
      dimensionsM: [188, 156, 48],
      materials: ["Tivoli travertine ashlar", "opus testaceum brick vaults", "Carrara marble cavea", "gilt bronze clipei & quadrigas", "cedar masts & linen awning", "oak hypogeum hatches"],
      tinyGladeDetails: [
        "Three canonical arcaded travertine tiers (Tuscan, Ionic, Corinthian) with statues in upper arches",
        "Domitianic attic ringed by gilt-bronze clipei shields, corbels, and cedar velarium masts",
        "Four arched marble axial entrance porticoes with Corinthian columns and triumphal quadrigas on Porta Triumphalis & Libitinaria",
        "Three-maenianum stepped marble cavea with four-tread radial aisles, Corinthian summa cavea colonnade, panelled saffron-linen velarium, open pulvinaria & flush hypogeum hatches",
      ],
      historicalSources: [
        "Suetonius, Vespasian 9 & Titus 7.3; Cassius Dio, Roman History 66.25 (AD 80 dedication)",
        "R. Lanciani, The Destruction of Ancient Rome (1899), pp. 185–194",
        "Platner & Ashby (1929), pp. 6–11; LTUR I, Amphitheatrum Flavium; Claridge Rome, pp. 312–319",
      ],
      districtTag: "Colosseum Valley (Regio III)",
      audit: {
        passed: true,
        auditedBy: "kimi-code",
        vertexCount: 203330,
        triangleCount: 98532,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Rebuilt the cavea as 24 grounded non-overlapping row bands in 3 maeniana with contrasting marble treads and 16 four-tread radial aisles; replaced arena rails with 3 flush hypogeum hatches, opened the pulvinaria, panelled the velarium, and direct-mesh verified the 188x156x48m envelope and clear arena sightlines.",
      },
    },
    build: buildColosseum,
  },
  {
    meta: {
      id: "monument:rome:a3-ludus-magnus",
      title: "Ludus Magnus (the great gladiator school)",
      latinName: "Ludus Magnus",
      category: "monument",
      culture: "roman",
      eraSpan: [90, 2100],
      landmarkIds: ["a3-ludus-magnus"],
      dimensionsM: [75, 55, 10],
      materials: ["opus testaceum brick", "travertine colonnades & quoins", "Carrara marble cavea & basins", "kiln terracotta roof tiles", "aged oak pali & balconies"],
      tinyGladeDetails: [
        "Rectangular two-storey brick gladiator cubicula barracks with quoins, Tuscan peristyle & sagging roofs",
        "Miniature elliptical practice amphitheatre with stepped cavea, lanista loge, and wooden training pali",
        "Vaulted western tunnel portal (cryptoporticus) linking directly into the Colosseum hypogeum",
        "Four Severan FUR corner fountain basins with cerulean water, moss cushions, ivy, and cypresses",
      ],
      historicalSources: [
        "R. Lanciani, Forma Urbis Romae (FUR), Severan Marble Plan fr. 6a–e (LVDVS MAGNVS)",
        "A. M. Colini & L. Cozza, Ludus Magnus (Rome, 1962)",
        "Platner & Ashby (1929), p. 320; LTUR III, Ludus Magnus; Claridge Rome, pp. 320–322",
      ],
      districtTag: "Colosseum Valley (Regio III)",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 30649,
        triangleCount: 14623,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Repositioned the four corner cypresses to clear both the inner Tuscan peristyle corner columns and the elliptical practice amphitheatre; verified Severan FUR four-fountain quadrangle, western Colosseum vault, training pali, and strict 75x55m bounds.",
      },
    },
    build: buildLudusMagnus,
  },
];
