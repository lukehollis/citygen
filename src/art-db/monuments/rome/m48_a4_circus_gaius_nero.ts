// Central Tiny Glade Art Database — Rome Monument Shard m48
// Ager Vaticanus Ensemble:
//   1. a4-circus-gaius-nero — Circus of Gaius and Nero (Circus Gai et Neronis, AD 40–320)
//   2. a4-vatican-obelisk   — Vatican Obelisk (Obeliscus Vaticanus, AD 37–1586)
//   3. a4-trophy-gaius      — Vatican Necropolis & Shrine of St Peter (Tropaeum Gaii, AD 160–320)

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, PAVING, shade, SURF, type Solid } from "@/worlds/cities/engine/solids";

const HARENA_SAND = "#e2cfa2";
const ASWAN_GRANITE = "#b8715c";
const ASWAN_GRANITE_WARM = "#c47d67";
const BICHROME_YELLOW_BRICK = "#c98b55";

// -------------------------------------------------------------------------------------------------
// 1. Circus of Gaius and Nero (`a4-circus-gaius-nero`)
// -------------------------------------------------------------------------------------------------

function buildCircusGaiusNero(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const len = Math.max(80, L);
  const wid = Math.max(32, W);
  const h = Math.max(10, H);

  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const tufaBrick = mix(tufa, TG_ROMAN_PALETTE.opusBrick, 0.28);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  const standDepth = Math.min(wid * 0.24, 18.5);
  const wallD = Math.min(2.4, standDepth * 0.16);
  const margin = 0.95;
  const sphendoneOuterR = wid / 2 - margin;
  const sphendoneArcR = Math.max(6, sphendoneOuterR - wallD * 0.5);
  const eu = -len / 2 + sphendoneOuterR;
  const carceresDepth = Math.min(11.5, len * 0.045);
  const carceresU = len / 2 - carceresDepth / 2 - 0.55;
  const straightEndU = carceresU - carceresDepth / 2 - 0.8;
  const straightLen = Math.max(20, straightEndU - eu);
  const straightMidU = (eu + straightEndU) / 2;
  const arenaHalfW = Math.max(5, wid / 2 - standDepth);

  // Trackbed (harena) grounded cleanly at y, plus chalk starting line (alba linea)
  const earthSurf = { k: SURF.paving, s: PAVING.earth, a: 1.2 };
  k.box(straightMidU, 0, y, straightLen + carceresDepth * 0.55, arenaHalfW * 2 + 1.2, 0.26, HARENA_SAND, undefined, earthSurf);
  k.cyl(eu, 0, y, arenaHalfW + 0.6, 0.26, HARENA_SAND, 28, undefined, undefined, earthSurf);
  k.box(straightEndU - 14, 0, y + 0.24, 0.65, arenaHalfW * 1.9, 0.06, marble, undefined, undefined, 0, true);

  // Two-tier arcaded tufa & brick-concrete straight stands (cavea) + sagging terracotta summit portico
  const socleH = 0.72;
  const tier1H = h * 0.43;
  const tier2H = h * 0.35;
  const corniceY = y + socleH + tier1H + tier2H + 0.2;
  const galleryH = Math.max(1.8, h * 0.15);
  const nBays = Math.max(8, Math.min(52, Math.round(straightLen / 9.2)));
  const bayW = straightLen / Math.max(1, nBays);
  const pulL = Math.min(26, straightLen * 0.14);

  for (const side of [-1, 1]) {
    const outerFaceV = side * (wid / 2 - margin - wallD / 2);
    const turn = side > 0 ? 0 : Math.PI;
    const wingRanges: [number, number][] =
      side > 0
        ? [[eu, straightMidU - pulL / 2 - 1.2], [straightMidU + pulL / 2 + 1.2, straightEndU]]
        : [[eu, straightMidU], [straightMidU, straightEndU]];

    k.box(straightMidU, outerFaceV, y, straightLen + 0.3, wallD + 0.35, socleH, shade(travertine, 0.94), TG_SURF.travertineAshlar);
    k.arcade(straightMidU, outerFaceV, y + socleH, straightLen, wallD, tier1H, nBays, bayW * 0.58, Math.max(1.2, tier1H - bayW * 0.34 - 0.45), tufa, turn, TG_SURF.rusticAshlar);
    k.box(straightMidU, outerFaceV, y + socleH + tier1H - 0.12, straightLen + 0.36, wallD + 0.42, 0.38, travertine, TG_SURF.travertineAshlar);
    k.arcade(straightMidU, outerFaceV, y + socleH + tier1H + 0.22, straightLen, wallD * 0.92, tier2H, nBays, bayW * 0.54, Math.max(1.0, tier2H - bayW * 0.32 - 0.42), tufaBrick, turn, TG_SURF.opusTestaceum);
    k.box(straightMidU, outerFaceV, corniceY, straightLen + 0.45, wallD + 0.52, 0.44, shade(travertine, 1.04), TG_SURF.travertineAshlar);

    // Engaged Tuscan (lower) and Ionic (upper) pier columns + climbing ivy accents
    const colStep = Math.max(2, Math.round(nBays / 14));
    const colV = outerFaceV + side * (wallD * 0.44);
    for (let i = 0; i <= nBays; i += colStep) {
      const cu = eu + i * bayW;
      k.col(cu, colV, y + socleH, 0.34, tier1H - 0.16, "tuscan", shade(travertine, 0.98), undefined, true);
      k.col(cu, colV, y + socleH + tier1H + 0.24, 0.3, tier2H - 0.12, "ionic", shade(travertine, 1.02), undefined, true);
    }
    for (const ivyFrac of [0.16, 0.52, 0.84]) {
      const ivyU = eu + straightLen * ivyFrac;
      k.climbingIvy(ivyU, outerFaceV + side * (wallD * 0.5), y + 0.4, tier1H * 0.95, side > 0 ? Math.PI / 2 : -Math.PI / 2);
      k.mossCushions(ivyU, outerFaceV + side * (wallD * 0.45), y + socleH + 0.02, 2.4, 0.5, 3, 0.32);
    }

    // Stepped marble & travertine interior cavea seating (upper rows open cleanly around the Imperial Pulvinar)
    const seatSteps = 5;
    const seatSpan = Math.max(2.5, standDepth - wallD);
    const podWallH = Math.min(2.4, h * 0.18);
    for (let s = 0; s < seatSteps; s++) {
      const frac = s / seatSteps;
      const stepV = side * (arenaHalfW + seatSpan * (1 - (s + 0.5) / seatSteps));
      const stepH = podWallH + (corniceY - y - podWallH) * (1 - frac * 0.84);
      const seatC = s === 2 ? shade(travertine, 0.93) : shade(marble, 0.98 - frac * 0.04);
      if (side > 0 && s < 3) {
        for (const [u0, u1] of wingRanges) {
          if (u1 - u0 > 2) k.box((u0 + u1) / 2, stepV, y, u1 - u0, seatSpan / seatSteps + 0.35, stepH, seatC, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
        }
      } else {
        k.box(straightMidU, stepV, y, straightLen, seatSpan / seatSteps + 0.35, stepH, seatC, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
      }
    }
    k.box(straightMidU, side * (arenaHalfW + 0.45), y, straightLen, 0.9, podWallH + 0.55, shade(marble, 0.95), TG_SURF.grandAshlar);

    // Summit colonnade (porticus in summa cavea) under undulating 6-swatch kiln terracotta roofs
    const galD = Math.min(5.2, standDepth * 0.32);
    const galV = side * (wid / 2 - margin - galD / 2 - 0.15);
    const galColV = galV - side * (galD * 0.42);
    const galRoofY = corniceY + 0.44 + galleryH;
    // Continuous marble gallery stylobate supporting the inner summit colonnade across the full galD depth
    k.box(straightMidU, galV, corniceY, straightLen + 0.4, galD + 0.4, 0.46, shade(travertine, 1.03), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    for (const [u0, u1] of wingRanges) {
      const wLen = u1 - u0;
      if (wLen < 12) continue;
      const halfSpan = wLen / 2;
      for (let r = 0; r < 2; r++) {
        const su = u0 + (r + 0.5) * halfSpan;
        k.colRow(su - halfSpan * 0.46, galColV, su + halfSpan * 0.46, galColV, 6, corniceY + 0.44, galleryH, 0.24, "corinthian", marble);
        k.box(su, outerFaceV, corniceY + 0.44, halfSpan - 0.3, 0.75, galleryH, tufaBrick, TG_SURF.opusTestaceum);
        k.saggingGableRoof(su, galV, galRoofY, halfSpan - 0.4, galD, galD * 0.24, {
          roofColor: k.pickKilnTile(),
          gableWallColor: travertine,
          eaveOverhang: 0.28,
          segments: 3,
          antefixes: true,
        });
      }
    }
  }

  // Imperial Pulvinar (private garden loge of Caligula & Nero) on grounded travertine podium over the +v flank
  const pulD = Math.min(standDepth * 0.68, 11.2);
  const pulV = arenaHalfW + standDepth * 0.52;
  const pulBaseY = y + h * 0.54;
  const pulColH = h * 0.48;
  k.box(straightMidU, pulV, y, pulL + 0.4, pulD + 0.4, h * 0.54, shade(travertine, 0.94), TG_SURF.grandAshlar);
  k.box(straightMidU, pulV, pulBaseY, pulL, pulD, h * 0.12, giallo, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(straightMidU, pulV + pulD * 0.26, pulBaseY + h * 0.12, pulL * 0.88, pulD * 0.42, pulColH, TG_ROMAN_PALETTE.limewashCream, TG_SURF.travertineAshlar);
  k.box(straightMidU, pulV + pulD * 0.04, pulBaseY + h * 0.14, pulL * 0.86, 0.18, pulColH * 0.36, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
  k.colRow(straightMidU - pulL * 0.42, pulV - pulD * 0.42, straightMidU + pulL * 0.42, pulV - pulD * 0.42, 6, pulBaseY + h * 0.12, pulColH, 0.36, "corinthian", marble);
  k.box(straightMidU, pulV - pulD * 0.45, pulBaseY + h * 0.12 + pulColH - 1.0, pulL * 0.9, 0.28, 0.95, TG_ROMAN_PALETTE.awningMadder, TG_SURF.linenCloth, undefined, 0, true);
  k.pedimentedRoof(straightMidU, pulV, pulBaseY + h * 0.12 + pulColH, pulD, pulL, h * 0.14, {
    marbleColor: marble,
    friezeColor: giallo,
    roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
    pitch: 0.14,
    acroteria: true,
    turn: Math.PI / 2,
  });
  for (const su of [-1, 1]) {
    k.statue(straightMidU + su * (pulL * 0.46), pulV - pulD * 0.42, pulBaseY + h * 0.12, 2.7, TG_ROMAN_PALETTE.agedBronze, false, false);
  }

  // Curved Sphendone (-u) with two-tier arcaded shell, stepped seating rings & Porta Triumphalis
  k.ellipseArcadeTier(eu, 0, y + socleH, sphendoneArcR, sphendoneArcR, tier1H, 14, wallD, tufa, {
    a0: Math.PI / 2, a1: Math.PI * 1.5, order: "tuscan", colColor: travertine, surf: TG_SURF.rusticAshlar,
  });
  k.ellipseArcadeTier(eu, 0, y + socleH + tier1H + 0.15, sphendoneArcR, sphendoneArcR, tier2H, 14, wallD * 0.92, tufaBrick, {
    a0: Math.PI / 2, a1: Math.PI * 1.5, order: "ionic", colColor: shade(travertine, 1.03), surf: TG_SURF.opusTestaceum,
  });
  k.ring(eu, 0, y, sphendoneArcR + wallD * 0.5 + 0.15, sphendoneArcR + wallD * 0.5 + 0.15, wallD + 0.5, socleH, shade(travertine, 0.94), {
    a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 26, surf: TG_SURF.travertineAshlar,
  });
  for (let s = 0; s < 5; s++) {
    const frac = s / 5;
    const rOuter = Math.max(arenaHalfW + 1, sphendoneArcR - wallD * 0.55 - (standDepth - wallD) * frac);
    const stepH = 2.4 + (corniceY - y - 2.4) * (1 - frac * 0.84);
    k.ring(eu, 0, y, rOuter, rOuter, (standDepth - wallD) / 5 + 0.45, stepH, shade(marble, 0.98 - frac * 0.04), {
      a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 24, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
    });
  }

  // Porta Triumphalis breaking the apex of the sphendone, crowned with a gilt-bronze quadriga
  const portaU = eu - sphendoneArcR + 2.2;
  const portaH = h * 1.12;
  k.arcade(portaU, 0, y, 13.5, 5.4, portaH * 0.74, 1, 5.4, portaH * 0.42, travertine, Math.PI / 2, TG_SURF.grandAshlar);
  k.box(portaU, 0, y + portaH * 0.74, 6.0, 14.4, portaH * 0.26, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  for (const sv of [-4.6, 4.6]) {
    k.col(portaU - 2.8, sv, y + 0.2, 0.4, portaH * 0.7, "corinthian", marble, undefined, true);
  }
  k.quadriga(portaU, 0, y + portaH, 3.6, 0, gilt);

  // Starting gates (carceres), magistrate tribunal & twin quoined oppidum corner towers at +u
  const towerW = Math.max(6.2, carceresDepth - 1.4);
  const towerD = Math.min(standDepth * 0.82, 13.8);
  const towerH = h * 1.24;
  const carceresW = Math.max(arenaHalfW * 2 + 2.4, (wid / 2 - margin - towerD - 0.15) * 2 + 0.6);
  const gateH = h * 0.58;
  k.arcade(carceresU, 0, y, carceresW, 5.2, gateH, 12, (carceresW / 12) * 0.62, gateH * 0.6, travertine, Math.PI / 2, TG_SURF.travertineAshlar);
  k.box(carceresU, 0, y + gateH, 5.8, carceresW + 0.6, 0.55, shade(travertine, 1.04), TG_SURF.travertineAshlar);
  const tribW = Math.min(16, carceresW * 0.3);
  k.box(carceresU, 0, y + gateH + 0.55, 6.2, tribW, h * 0.34, marble, TG_SURF.grandAshlar);
  k.colRow(carceresU - 3.0, -tribW * 0.42, carceresU - 3.0, tribW * 0.42, 4, y + gateH + 0.55, h * 0.32, 0.32, "corinthian", giallo);
  k.quadriga(carceresU, 0, y + gateH + 0.55 + h * 0.34, 3.8, Math.PI, gilt);

  for (const side of [-1, 1]) {
    const tv = side * (wid / 2 - margin - towerD / 2 - 0.15);
    k.quoinedWallBox(carceresU, tv, y, towerW, towerD, towerH, {
      wallColor: tufa, quoinColor: travertine, dadoColor: TG_ROMAN_PALETTE.pompeianOchre, surf: TG_SURF.rusticAshlar, floors: 3,
    });
    k.maenianum(carceresU - towerW / 2 - 0.55, tv, y + towerH * 0.6, towerD * 0.52, 1.1, Math.PI / 2);
    k.saggingGableRoof(carceresU, tv, y + towerH, towerD * 0.96, towerW * 0.96, towerW * 0.28, {
      roofColor: TG_ROMAN_PALETTE.kilnTiles[1], gableWallColor: travertine, turn: Math.PI / 2, eaveOverhang: 0.28, segments: 2, antefixes: true,
    });
  }

  // Central Spina (Euripus): water basins, lap-counter gantries (ova et delphini), shrines & triple-cone metae
  const spU = straightMidU - len * 0.015;
  const spL = Math.min(straightLen * 0.6, len * 0.5);
  const spW = Math.min(7.0, arenaHalfW * 0.28);
  k.box(spU, 0, y + 0.26, spL, spW + 0.7, 0.48, shade(travertine, 0.95), TG_SURF.travertineAshlar);
  k.box(spU, 0, y + 0.74, spL - 0.4, spW, 1.32, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  const spTopY = y + 2.06;

  // Twin sunken cerulean euripus water basins & central stepped obelisk-axis marble podium
  const basinL = Math.max(12, spL * 0.24);
  for (const su of [-1, 1]) {
    const bu = spU + su * (spL * 0.26);
    k.box(bu, 0, spTopY, basinL, spW * 0.66, 0.24, TG_ROMAN_PALETTE.ceruleanWater, undefined, undefined, 0, true);
    k.mossCushions(bu, spW * 0.36, spTopY + 0.05, basinL * 0.7, 0.4, 4, 0.3);
  }
  k.box(spU, 0, spTopY, 6.8, spW * 0.88, 0.65, travertine, TG_SURF.travertineAshlar);
  k.box(spU, 0, spTopY + 0.65, 5.4, spW * 0.72, 1.15, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);

  // Two miniature spina aediculae (Shrines of Victoria & Consus) & ova/delphini lap-counter frames
  for (const su of [-1, 1]) {
    const au = spU + su * (spL * 0.14);
    k.colRow(au - 2.1, -1.6, au + 2.1, -1.6, 2, spTopY, 3.8, 0.26, "corinthian", marble);
    k.colRow(au - 2.1, 1.6, au + 2.1, 1.6, 2, spTopY, 3.8, 0.26, "corinthian", marble);
    k.saggingGableRoof(au, 0, spTopY + 3.8, 5.2, 4.0, 1.15, {
      roofColor: TG_ROMAN_PALETTE.kilnTiles[0], gableWallColor: marble, eaveOverhang: 0.24, segments: 1,
    });
    k.statue(au, 0, spTopY, 2.5, gilt, false, false);

    const gu = spU + su * (spL * 0.35);
    k.colRow(gu - 3.0, 0, gu + 3.0, 0, 2, spTopY, 4.4, 0.32, "corinthian", giallo);
    k.box(gu, 0, spTopY + 4.4, 7.0, 1.1, 0.52, marble, TG_SURF.grandAshlar);
    for (let idx = 0; idx < 7; idx++) {
      const cu = gu - 2.7 + (idx * 5.4) / 6;
      if (su > 0) {
        k.box(cu, 0, spTopY + 4.92, 0.42, 0.24, 0.56, gilt, undefined, undefined, 0, true);
      } else {
        k.dome(cu, 0, spTopY + 4.92, 0.24, 0.46, marble, 8, { k: SURF.plain }, true);
      }
    }
  }

  // Twin semicircular metae turning-post platforms with 3 tall gilded bronze cones each
  const metaR = Math.min(3.8, spW * 0.56);
  for (const su of [-1, 1]) {
    const mu = spU + su * (spL / 2 + metaR + 0.6);
    k.cyl(mu, 0, y + 0.26, metaR, 2.0, marble, 16, undefined, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    for (let m = -1; m <= 1; m++) {
      const mv = m * (metaR * 0.48);
      k.cyl(mu, mv, y + 2.26, 0.68, 5.6, gilt, 10, 0.14);
      k.dome(mu, mv, y + 7.86, 0.24, 0.38, gilt, 8, TG_SURF.metalDome, true);
    }
  }

  // Horti Agrippinae garden stone pines & spindle cypresses tucked into sphendone outer corner spandrels
  const cornerU = -len / 2 + 9.2;
  const cornerV = wid / 2 - 9.2;
  if (cornerU < eu - 4 && cornerV > 8) {
    for (const side of [-1, 1]) {
      k.stonePine(cornerU, side * cornerV, y, 11.2);
      k.cypress(cornerU + 5.2, side * (cornerV + 2.6), y, 8.8);
      k.cypress(cornerU - 3.6, side * (cornerV - 4.4), y, 7.6);
      k.mossCushions(cornerU + 1.4, side * (cornerV - 1.2), y + 0.05, 4.5, 4.5, 4, 0.46);
    }
  }

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 2. Vatican Obelisk (`a4-vatican-obelisk`)
// -------------------------------------------------------------------------------------------------

function buildVaticanObelisk(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const h = Math.max(12, H);
  const footSpan = Math.max(2.6, Math.min(L, W));

  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // 3-stepped travertine crepidoma grounded cleanly at y, strictly bounded in [-footSpan/2, +footSpan/2]
  const crepH = h * 0.075;
  const stepH = crepH / 3;
  const stepWidths = [footSpan * 0.98, footSpan * 0.84, footSpan * 0.72] as const;
  for (let i = 0; i < 3; i++) {
    k.box(0, 0, y + i * stepH, stepWidths[i], stepWidths[i], stepH + 0.02, shade(travertine, 0.93 + i * 0.03), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }

  // Molded Carrara marble pedestal die with CIL VI 882 inscription tablets & crowning cornice
  const dieY = y + crepH;
  const dieH = h * 0.145;
  const dieW = footSpan * 0.62;
  const baseMoldH = dieH * 0.16;
  const capCorniceH = dieH * 0.18;
  const bodyH = dieH - baseMoldH - capCorniceH;

  k.box(0, 0, dieY, dieW * 1.12, dieW * 1.12, baseMoldH, shade(travertine, 1.02), TG_SURF.travertineAshlar);
  k.box(0, 0, dieY + baseMoldH, dieW, dieW, bodyH, marble, TG_SURF.grandAshlar);

  const panelW = dieW * 0.68;
  const panelH = bodyH * 0.64;
  const panelY = dieY + baseMoldH + bodyH * 0.18;
  for (const s of [-1, 1]) {
    k.box(s * (dieW / 2 + 0.03), 0, panelY, 0.08, panelW, panelH, shade(porphyry, 1.18), undefined, undefined, 0, true);
    k.box(0, s * (dieW / 2 + 0.03), panelY, panelW, 0.08, panelH, shade(porphyry, 1.18), undefined, undefined, 0, true);
  }

  const corniceY = dieY + baseMoldH + bodyH;
  k.box(0, 0, corniceY, dieW * 1.15, dieW * 1.15, capCorniceH * 0.62, shade(marble, 1.03), TG_SURF.travertineAshlar);
  k.box(0, 0, corniceY + capCorniceH * 0.62, dieW * 1.02, dieW * 1.02, capCorniceH * 0.38, travertine, undefined, TG_SURF.marblePaving);

  // Four historic Roman cast-bronze astragali (knucklebone cushion-blocks) elevating the monolith
  const astragalY = dieY + dieH;
  const astragalH = Math.max(0.32, h * 0.022);
  const shaftBot = Math.min(Math.max(1.55, h * 0.095), footSpan * 0.56);
  const shaftTop = shaftBot * 0.63;
  const astOff = shaftBot * 0.34;
  const astSize = Math.max(0.24, shaftBot * 0.24);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(su * astOff, sv * astOff, astragalY, astSize, astSize, astragalH, bronze, undefined, undefined, 0, false);
    }
  }
  k.box(0, 0, astragalY, shaftBot * 0.48, shaftBot * 0.48, astragalH, shade(TG_ROMAN_PALETTE.peperino, 0.7), undefined, undefined, 0, false);

  // Uninscribed (anepigraphic) monolithic pink-red Aswan granite shaft, pyramidion & antique gilt palla
  const shaftY = astragalY + astragalH;
  const pyrH = h * 0.078;
  const globeH = h * 0.052;
  const shaftH = Math.max(4, h - crepH - dieH - astragalH - pyrH - globeH);

  k.frustum(0, 0, shaftY, shaftBot, shaftBot, shaftH, shaftTop, shaftTop, ASWAN_GRANITE, TG_SURF.grandAshlar);
  k.box(0, 0, shaftY + shaftH - 0.14, shaftTop * 1.05, shaftTop * 1.05, 0.16, gilt, undefined, undefined, 0, true);
  k.pyr(0, 0, shaftY + shaftH, shaftTop, shaftTop, pyrH, ASWAN_GRANITE_WARM, TG_SURF.grandAshlar);

  const apexY = shaftY + shaftH + pyrH;
  const stemH = globeH * 0.32;
  const globeR = Math.max(0.26, Math.min(0.54, shaftTop * 0.36));
  k.cyl(0, 0, apexY - 0.06, globeR * 0.34, stemH + 0.08, bronze, 10, globeR * 0.22, undefined, undefined, true);
  k.cyl(0, 0, apexY + stemH, globeR * 0.56, globeR * 0.55, gilt, 14, globeR, TG_SURF.metalDome, undefined, true);
  k.dome(0, 0, apexY + stemH + globeR * 0.52, globeR, globeR * 0.92, gilt, 14, TG_SURF.metalDome, true);

  // Exposed corner bronze bollards on Step 1 terrace, crepidoma step moss & pedestal ivy tendrils
  const bollardOff = footSpan * 0.455;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.cyl(su * bollardOff, sv * bollardOff, y + stepH, footSpan * 0.032, stepH * 0.85, bronze, 8, footSpan * 0.024, undefined, undefined, true);
    }
  }
  const mossR = Math.min(0.18, footSpan * 0.055);
  k.mossCushions(-footSpan * 0.455, -footSpan * 0.14, y + stepH + 0.02, footSpan * 0.04, footSpan * 0.38, 3, mossR);
  k.mossCushions(footSpan * 0.39, footSpan * 0.14, y + stepH * 2 + 0.02, footSpan * 0.04, footSpan * 0.32, 3, mossR * 0.9);
  if (footSpan >= 4.4) {
    k.climbingIvy(dieW / 2, 0, dieY, dieH * 0.88, 0);
  } else {
    const ivyR = footSpan * 0.058;
    for (let i = 0; i < 5; i++) {
      const frac = i / 4;
      k.dome(dieW / 2 + ivyR * 0.35, Math.sin(frac * 4.1) * (dieW * 0.16), dieY + frac * dieH * 0.85, ivyR * (1.1 - frac * 0.25), ivyR * 1.15, shade(TG_ROMAN_PALETTE.ivyLeaf, 0.92 + frac * 0.16), 7, TG_SURF.ivyFoliage, true);
    }
  }

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. Vatican Necropolis & Shrine of St Peter ('Trophy of Gaius') (`a4-trophy-gaius`)
// -------------------------------------------------------------------------------------------------

function buildTrophyOfGaiusNecropolis(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const len = Math.max(28, L);
  const wid = Math.max(14, W);
  const h = Math.max(4.5, H);

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const redWall = TG_ROMAN_PALETTE.pompeianRed;
  const limewash = TG_ROMAN_PALETTE.limewashCream;
  const oak = TG_ROMAN_PALETTE.darkTimber;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // Terraced precinct apron, silex-basalt via sepulcralis & north Mons Vaticanus retaining wall
  const terraceH = 0.24;
  k.box(0, 0, y, len - 0.8, wid - 0.8, terraceH, shade(travertine, 0.88), TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);

  const laneV = -wid * 0.025;
  const laneW = Math.max(3.4, wid * 0.17);
  k.box(0, laneV, y + terraceH, len - 1.4, laneW, 0.14, TG_ROMAN_PALETTE.silexBasalt, undefined, TG_SURF.silexBasalt);
  for (const sv of [-1, 1]) {
    const curbV = laneV + sv * (laneW / 2 + 0.2);
    k.box(0, curbV, y + terraceH, len - 1.4, 0.36, 0.28, travertine, TG_SURF.travertineAshlar);
    k.mossCushions(0, curbV, y + terraceH + 0.28, len * 0.72, 0.22, 5, 0.26);
  }
  k.box(0, wid / 2 - 0.75, y + terraceH, len - 1.2, 0.65, h * 0.42, mix(brickDark, TG_ROMAN_PALETTE.anisTufa, 0.45), TG_SURF.opusTestaceum);

  // Helper: 2nd-century Roman bichrome brick house-tomb (mausoleum) facing the funerary lane
  const buildHouseTomb = (u: number, v: number, w: number, d: number, wallH: number, faceSign: number, variant: number): void => {
    const socleH = 0.38;
    const baseY = y + terraceH;
    const wallC = variant % 3 === 0 ? brick : variant % 3 === 1 ? BICHROME_YELLOW_BRICK : brickDark;
    const dadoC = variant % 2 === 0 ? shade(brickDark, 0.9) : TG_ROMAN_PALETTE.pompeianOchre;

    k.box(u, v, baseY, w + 0.28, d + 0.28, socleH, shade(travertine, 0.94), TG_SURF.travertineAshlar);
    k.quoinedWallBox(u, v, baseY + socleH, w, d, wallH, {
      wallColor: wallC, quoinColor: travertine, dadoColor: dadoC, surf: TG_SURF.opusTestaceum, floors: 1, quoins: true,
    });

    const frontV = v + faceSign * (d / 2 + 0.06);
    const doorW = Math.min(1.85, w * 0.24);
    const doorH = Math.min(2.35, wallH * 0.62);
    k.box(u, frontV + faceSign * 0.12, baseY, doorW + 0.75, 0.46, socleH, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
    k.box(u, frontV, baseY + socleH, doorW + 0.42, 0.22, doorH + 0.28, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(u, frontV + faceSign * 0.05, baseY + socleH, doorW, 0.16, doorH, oak, TG_SURF.timberGrain, undefined, 0, true);
    k.box(u, frontV + faceSign * 0.08, baseY + socleH + doorH + 0.36, doorW * 1.08, 0.16, 0.56, marble, undefined, undefined, 0, true);
    for (const su of [-1, 1]) {
      k.box(u + su * (w * 0.36), frontV, baseY + socleH, 0.36, 0.22, wallH * 0.96, shade(travertine, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
      if (w >= 7.5) {
        k.box(u + su * (w * 0.24), frontV + faceSign * 0.04, baseY + socleH + doorH * 0.62, 0.48, 0.12, 0.78, shade(oak, 0.72), undefined, undefined, 0, true);
      }
    }

    const roofY = baseY + socleH + wallH;
    if (variant === 2) {
      k.box(u, v, roofY, w + 0.24, d + 0.24, 0.28, travertine, TG_SURF.travertineAshlar);
      k.vault(u, v, roofY + 0.24, d - 0.4, w - 0.5, Math.min(1.55, w * 0.2), TG_ROMAN_PALETTE.kilnTiles[3], Math.PI / 2, TG_SURF.terracottaRoof, 10);
    } else {
      k.saggingGableRoof(u, v, roofY, d, w, Math.min(1.65, w * 0.21), {
        roofColor: k.pickKilnTile(), gableWallColor: shade(wallC, 1.04), turn: Math.PI / 2, eaveOverhang: 0.28, segments: 2, antefixes: true,
      });
    }
    if (variant % 2 === 0) {
      k.climbingIvy(u + w / 2, v, baseY + 0.2, wallH * 0.85, 0);
    }
  };

  // South row (5 brick mausolea facing +v) & flanking North row (3 brick mausolea facing -v)
  const tombD = Math.min(7.4, wid * 0.295);
  const southV = laneV - laneW / 2 - 0.55 - tombD / 2;
  const northV = laneV + laneW / 2 + 0.55 + tombD / 2;
  const tombW = Math.min(9.4, len * 0.155);
  const southCenters = [-0.39, -0.195, 0, 0.195, 0.39] as const;
  for (let i = 0; i < southCenters.length; i++) {
    buildHouseTomb(southCenters[i] * len, southV, tombW * (i === 2 ? 0.92 : 1.0), tombD, h * (0.58 + (i % 3) * 0.06), 1, i);
  }
  buildHouseTomb(-0.39 * len, northV, tombW * 0.96, tombD * 0.96, h * 0.62, -1, 1);
  buildHouseTomb(0.195 * len, northV, tombW, tombD * 0.96, h * 0.68, -1, 0);
  buildHouseTomb(0.39 * len, northV, tombW * 0.96, tombD * 0.96, h * 0.6, -1, 3);

  // Open Courtyard of Campo P, Stepped Clivus, Red Wall (Muro Rosso) & Trophy of Gaius (Tropaeum Gaii)
  const courtU = -len * 0.098;
  const courtL = len * 0.32;
  const courtD = Math.min(wid * 0.36, wid / 2 - (laneV + laneW / 2 + 0.8) - 1.0);
  const courtV = laneV + laneW / 2 + 0.55 + courtD / 2;
  const courtY = y + terraceH + 0.34;

  k.box(courtU, courtV, y + terraceH, courtL, courtD, 0.34, shade(travertine, 0.98), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(courtU - courtL * 0.16, courtV - courtD / 2 + 0.28, courtY, courtL * 0.62, 0.45, 1.05, brick, TG_SURF.opusTestaceum);
  k.box(courtU - courtL * 0.16, courtV - courtD / 2 + 0.28, courtY + 1.05, courtL * 0.64, 0.56, 0.16, travertine, TG_SURF.travertineAshlar);

  const clivusU = courtU - courtL / 2 + 1.35;
  const clivusSteps = 6;
  for (let s = 0; s < clivusSteps; s++) {
    const sv = courtV - courtD / 2 + 0.8 + (s * (courtD - 1.6)) / Math.max(1, clivusSteps - 1);
    k.box(clivusU, sv, y + terraceH, 2.1, (courtD - 1.2) / clivusSteps + 0.12, 0.24 * (s + 1), shade(travertine, 0.97), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }

  // Red Wall (Muro Rosso, c. AD 160) with waterproof Pompeian red plaster & returned north wing
  const redWallU = courtU - courtL * 0.26;
  const redWallH = h * 0.72;
  k.box(redWallU, courtV + 0.15, courtY, 0.72, courtD * 0.88, redWallH, redWall);
  k.box(redWallU, courtV + 0.15, courtY + redWallH, 0.92, courtD * 0.9, 0.22, travertine, TG_SURF.travertineAshlar);
  k.box(courtU + courtL * 0.1, courtV + courtD / 2 - 0.35, courtY, courtL * 0.74, 0.62, redWallH * 0.82, shade(redWall, 0.94));
  k.box(courtU + courtL * 0.1, courtV + courtD / 2 - 0.35, courtY + redWallH * 0.82, courtL * 0.76, 0.78, 0.2, travertine, TG_SURF.travertineAshlar);
  k.mossCushions(redWallU, courtV + 0.15, courtY + redWallH + 0.22, 0.45, courtD * 0.72, 4, 0.26);

  // Two-tier marble aedicula of the Trophy of Gaius (colonnettes, travertine mensa, canopy & Graffiti Wall)
  const shrineU = redWallU + 1.15;
  const shrineV = courtV + 0.2;
  const colH = 1.52;
  k.box(shrineU + 0.3, shrineV, courtY, 2.35, 2.2, 0.24, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(shrineU + 0.35, shrineV, courtY + 0.24, 1.6, 1.45, 0.08, TG_ROMAN_PALETTE.porphyry, undefined, TG_SURF.opusSectileSquare, 0, true);
  k.box(redWallU + 0.52, shrineV, courtY + 0.24, 0.42, 1.9, colH, shade(redWall, 0.72));
  for (const sv of [-0.72, 0.72]) {
    k.col(shrineU + 0.42, shrineV + sv, courtY + 0.24, 0.13, colH, "corinthian", marble, undefined, true);
  }
  const mensaY = courtY + 0.24 + colH;
  k.box(shrineU + 0.08, shrineV, mensaY, 1.42, 2.05, 0.18, shade(travertine, 1.03), TG_SURF.grandAshlar, TG_SURF.marblePaving);

  const upperH = 1.38;
  k.box(redWallU + 0.56, shrineV, mensaY + 0.18, 0.5, 1.72, upperH, shade(redWall, 0.82));
  for (const sv of [-0.78, 0.78]) {
    k.box(shrineU - 0.18, shrineV + sv, mensaY + 0.18, 0.26, 0.22, upperH, marble, TG_SURF.grandAshlar, undefined, 0, true);
  }
  k.dome(shrineU - 0.32, shrineV, mensaY + 0.62, 0.22, 0.32, gilt, 10, TG_SURF.metalDome, true);
  const canopyY = mensaY + 0.18 + upperH;
  k.box(shrineU - 0.04, shrineV, canopyY, 1.56, 2.18, 0.2, marble, TG_SURF.grandAshlar);
  k.gable(shrineU - 0.04, shrineV, canopyY + 0.2, 1.66, 2.28, 0.68, TG_ROMAN_PALETTE.kilnTiles[0], TG_SURF.terracottaRoof, marble, 0);

  // Graffiti Wall (Muro G) pale limewash buttress wing & Campo P carved marble sarcophagus/cippus
  k.box(shrineU + 0.12, shrineV + 1.42, courtY, 1.45, 0.48, h * 0.56, limewash, TG_SURF.travertineAshlar);
  k.box(shrineU + 0.12, shrineV + 1.42, courtY + h * 0.56, 1.55, 0.58, 0.14, travertine, undefined, undefined, 0, true);
  k.box(courtU + courtL * 0.3, courtV + 0.6, courtY, 1.95, 0.92, 0.82, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.gable(courtU + courtL * 0.3, courtV + 0.6, courtY + 0.82, 2.02, 0.98, 0.32, shade(marble, 0.96), TG_SURF.travertineAshlar, marble, 0, true);
  k.box(courtU + courtL * 0.14, courtV - 1.15, courtY, 0.78, 0.78, 1.05, travertine, TG_SURF.travertineAshlar, undefined, 0, true);

  // Funerary spindle cypresses, umbrella stone pine in the east ambitus gap, climbing ivy & moss
  k.cypress(courtU + courtL * 0.42, courtV + courtD * 0.28, courtY, Math.min(7.2, h * 1.15));
  k.cypress(courtU + courtL * 0.36, courtV - courtD * 0.22, courtY, Math.min(6.4, h * 1.04));
  k.cypress(-0.29 * len, northV + tombD * 0.24, y + terraceH, Math.min(6.8, h * 1.1));
  k.stonePine(courtU + courtL / 2 + 1.5, northV + tombD * 0.18, y + terraceH, Math.min(7.6, h * 1.24));
  k.climbingIvy(redWallU + 0.36, courtV - courtD * 0.28, courtY, redWallH * 0.78, 0);
  k.mossCushions(clivusU, courtV, courtY + 0.2, 1.4, courtD * 0.55, 4, 0.28);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// Exported Rome Monument Shard `m48`
// -------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M48: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-circus-gaius-nero",
      title: "Circus of Gaius and Nero",
      latinName: "Circus Gai et Neronis",
      category: "monument",
      culture: "roman",
      eraSpan: [40, 320],
      landmarkIds: ["a4-circus-gaius-nero"],
      dimensionsM: [540, 90, 15],
      materials: [
        "Anio tufa ashlar",
        "opus testaceum brick-faced concrete",
        "travertine stringcourses and imposts",
        "Carrara marble & Giallo Antico",
        "kiln-fired terracotta roof tiles",
        "gilt bronze",
      ],
      tinyGladeDetails: [
        "Two-tier arcaded Anio tufa and brick-concrete cavea with engaged Tuscan and Ionic columns",
        "Sagging 6-swatch kiln terracotta summit portico roofs (porticus in summa cavea) with antefixes",
        "Imperial garden pulvinar with Corinthian colonnade, crimson-madder velarium, and pedimented roof",
        "Curved sphendone broken by a quadriga-crowned Porta Triumphalis and 12-bay vaulted carceres with quoined oppidum towers",
        "Marble spina with cerulean euripus basins, ova et delphini lap counters, twin shrines, and triple-cone gilt metae",
        "Horti Agrippinae umbrella stone pines, spindle cypresses, climbing Hedera ivy, and damp plinth moss cushions",
      ],
      historicalSources: [
        "Pliny the Elder, Naturalis Historia 16.201, 36.74",
        "Tacitus, Annales 14.14, 15.44",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Circus Gai et Neronis",
        "LTUR I (1993), s.v. Circus Gai et Neronis (P. Liverani)",
        "Lanciani, Forma Urbis Romae (FUR), Tav. 14",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), Vatican area",
      ],
      districtTag: "Ager Vaticanus (Horti Agrippinae)",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 80120,
        triangleCount: 36468,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Aligned sphendone arcade centerline flush with straight flank arcades, carved upper cavea seating cleanly around the grounded Imperial Pulvinar podium, bridged the 12-bay carceres flush into the twin quoined oppidum towers, and preserved central spina plinth for a4-vatican-obelisk.",
      },
    },
    build: buildCircusGaiusNero,
  },
  {
    meta: {
      id: "monument:rome:a4-vatican-obelisk",
      title: "Vatican obelisk in the Circus of Gaius and Nero",
      latinName: "Obeliscus Vaticanus",
      category: "monument",
      culture: "roman",
      eraSpan: [37, 1586],
      landmarkIds: ["a4-vatican-obelisk"],
      dimensionsM: [3, 3, 25.5],
      materials: [
        "Aswan red syenite granite",
        "travertine crepidoma",
        "Carrara marble pedestal die",
        "porphyry inscription panels",
        "cast & gilt bronze",
      ],
      tinyGladeDetails: [
        "Uninscribed (anepigraphic) monolithic pink-red Aswan granite shaft with steep pyramidion",
        "Antique gilt-bronze solar globe (palla) crowning the apex prior to Sixtus V's 1586 relocation",
        "Four historic Roman cast-bronze astragali knucklebone cushion-blocks elevating the shaft above the cornice",
        "Three-stepped travertine crepidoma and molded Carrara marble die bearing CIL VI 882 dedicatory tablets",
        "Bronze corner bollard studs, bryophyte moss cushions on step seams, and climbing ivy tendrils on the die",
      ],
      historicalSources: [
        "Pliny the Elder, Naturalis Historia 16.201–202, 36.70–74",
        "CIL VI 882 (Caligula's imperial dedication to Divus Augustus and Tiberius)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Obeliscus Vaticanus",
        "LTUR III (1996), s.v. Obeliscus Vaticanus",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), St Peter's Square",
      ],
      districtTag: "Ager Vaticanus (Circus Gai et Neronis)",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 2609,
        triangleCount: 1227,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Recalibrated 3-step crepidoma widths so all 4 bronze corner bollards stand exposed on the Step 1 terrace and moss cushions sit visibly on exposed Step 1 & Step 2 treads; verified anepigraphic granite shaft, 4 bronze astragali, and antique gilt palla.",
      },
    },
    build: buildVaticanObelisk,
  },
  {
    meta: {
      id: "monument:rome:a4-trophy-gaius",
      title: "Vatican necropolis and the shrine of St Peter ('Trophy of Gaius')",
      latinName: "Necropolis Vaticana et Tropaeum Gaii",
      category: "monument",
      culture: "roman",
      eraSpan: [160, 320],
      landmarkIds: ["a4-trophy-gaius"],
      dimensionsM: [60, 25, 6],
      materials: [
        "opus testaceum red and bichrome yellow brick",
        "Pompeian red waterproof plaster (Muro Rosso)",
        "travertine jambs, thresholds, and mensa slab",
        "Carrara marble colonnettes and tabulae ansatae",
        "silex basalt paving",
        "kiln-fired terracotta tiles",
      ],
      tinyGladeDetails: [
        "Silex-basalt funerary street (via sepulcralis) flanked by 8 individual 2nd-century bichrome brick house-tombs",
        "Quoined brick mausolea with travertine doorways, marble tabulae ansatae plaques, sagging kiln roofs, and a barrel-vaulted arcosolium",
        "Open paved courtyard of Campo P with stepped travertine clivus and waterproof Pompeian-red retaining wall (Muro Rosso)",
        "Two-tier marble aedicula of the Trophy of Gaius with paired Corinthian colonnettes, projecting travertine mensa, pedimented canopy, and limewash Graffiti Wall (Muro G)",
        "Carved marble sarcophagus, cippus altar, funerary spindle cypresses, umbrella stone pine, climbing Hedera ivy, and curbstone moss cushions",
      ],
      historicalSources: [
        "Eusebius, Historia Ecclesiastica 2.25.7 (Presbyter Gaius, c. AD 200)",
        "Liber Pontificalis 34.16 (Life of Silvester I)",
        "J. M. C. Toynbee & J. B. Ward-Perkins, The Shrine of St. Peter and the Vatican Excavations (1956)",
        "B. M. Apollonj Ghetti et al., Esplorazioni sotto la Confessione di San Pietro in Vaticano (1951)",
        "LTUR IV (1999), s.v. Sepulcrum: Petrus / Necropolis Vaticana",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), Vatican Necropolis",
      ],
      districtTag: "Ager Vaticanus (Mons Vaticanus)",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 13802,
        triangleCount: 6700,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Trimmed lower Tropaeum Gaii niche backing flush under the projecting travertine mensa slab to eliminate Z-fighting; verified 8 bichrome brick house-tombs, Campo P clivus, Muro Rosso, Muro G, and zero-overlap bounds.",
      },
    },
    build: buildTrophyOfGaiusNecropolis,
  },
];
