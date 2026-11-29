// Rome Hero Monument Shard `m42` — Area Sacra di Largo Argentina (Temple D) & The Pompeian Complex
// Landmarks: `a4-temple-d`, `a4-curia-pompey`, `a4-theatre-pompey`, `a4-porticus-pompey`
// Sculpted with Tiny Glade 10x painterly craft via `TgCityKit` composites, grounded at `ctx.p.y`
// and strictly bounded within each landmark's `[-L/2, +L/2] x [-W/2, +W/2]` local footprint.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/** Sunlit Mediterranean plane tree (*Platanus orientalis*) with layered pillowy foliage canopies. */
function buildPlaneTree(k: TgCityKit, u: number, v: number, y: number, h: number): void {
  const trunkH = h * 0.48;
  k.cyl(u, v, y, h * 0.036, trunkH, "#9c886e", 7, h * 0.024, TG_SURF.timberGrain, undefined, true);
  k.dome(u, v, y + trunkH * 0.9, h * 0.32, h * 0.34, "#587d3a", 9, TG_SURF.shrubFoliage, true);
  k.dome(u + h * 0.14, v + h * 0.08, y + trunkH * 0.96, h * 0.22, h * 0.25, "#6a9144", 8, TG_SURF.shrubFoliage, true);
  k.dome(u - h * 0.12, v - h * 0.1, y + trunkH * 0.92, h * 0.21, h * 0.23, "#4d7033", 8, TG_SURF.shrubFoliage, true);
}

/** Monumental framed Roman sanctuary / curia doorway (*porta*) facing `+u`. */
function buildRomanPortal(
  k: TgCityKit,
  frontU: number,
  y: number,
  doorW: number,
  doorH: number,
  frameColor: string,
  leafColor: string,
  withTimberSurf: boolean
): void {
  k.box(frontU + 0.15, 0, y, 0.34, doorW + 1.04, doorH + 0.64, frameColor, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(frontU + 0.24, 0, y + doorH + 0.48, 0.54, doorW + 1.54, 0.4, shade(frameColor, 1.04), undefined, undefined, 0, true);
  k.box(frontU + 0.28, 0, y + 0.08, 0.2, doorW, doorH, leafColor, withTimberSurf ? TG_SURF.timberGrain : undefined, undefined, 0, true);
}

// --------------------------------------------------------------------------------------------------
// 1. Largo Argentina Temple D (Aedes Larum Permarinorum, 179 BC)
// --------------------------------------------------------------------------------------------------

function buildLargoArgentinaTempleD(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const stucco = TG_ROMAN_PALETTE.limewashCream;
  const order = ctx.order;

  k.box(0, 0, y, L, W, 0.22, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const floorY = y + 0.22;

  // High Republican podium shifted slightly west to reserve eastern court (+u) for the sacrificial altar
  const altarZone = Math.min(4.6, L * 0.115);
  const podL = Math.max(8, L - altarZone - 1.2);
  const podW = Math.max(6, W - 1.4);
  const podU = -altarZone * 0.5;
  const podH = Math.max(2.5, Math.min(4.0, H * 0.21));
  const { topY, stairDepth } = k.steppedPodium(podU, 0, floorY, podL, podW, podH, {
    stoneColor: tufa, marbleColor: trav, frontStairs: true, stairWidthFrac: 0.72, parotidStatues: true,
  });

  const deckBack = podU - podL * 0.5;
  const deckFront = podU + podL * 0.5 - stairDepth;
  const deckL = Math.max(6, deckFront - deckBack);
  const entH = Math.max(1.3, H * 0.12);
  const roofW = Math.max(5, podW - 1.2);
  const colH = Math.max(4.5, H - podH - entH - roofW * 0.165 - 0.35);

  // Hexastyle Corinthian pronaos (6 front columns + 2 deep flank returns with ochre collars)
  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const colSpanV = Math.max(2.4, podW - 2.0);
  const sp = colSpanV / Math.max(1, nFront - 1);
  const colR = Math.min(0.72, Math.max(0.32, sp * 0.165));
  const frontColU = deckFront - Math.max(0.85, colR * 1.4);

  k.colRow(frontColU, -colSpanV * 0.5, frontColU, colSpanV * 0.5, nFront, topY, colH, colR, order, stucco, TG_ROMAN_PALETTE.pompeianOchre);
  for (let bay = 1; bay <= 2; bay++) {
    const ru = frontColU - sp * 0.92 * bay;
    if (ru <= deckBack + 3.5) break;
    for (const sv of [-1, 1]) k.col(ru, sv * colSpanV * 0.5, topY, colR, colH, order, stucco, TG_ROMAN_PALETTE.pompeianOchre);
  }

  // Broad Republican cella (distinctive wide footprint of Temple D) + engaged pseudoperipteral columns
  const pronaosD = Math.min(deckL * 0.36, sp * 2.15 + 0.6);
  const cellaL = Math.max(4.5, deckL - pronaosD - 0.9);
  const cellaW = Math.max(4.5, podW - 2.2);
  const cellaU = deckBack + 0.65 + cellaL * 0.5;
  const cellaFront = cellaU + cellaL * 0.5;
  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: mix(tufa, stucco, 0.32), quoinColor: trav, dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.grandAshlar, floors: 1, quoins: true,
  });

  const nSide = Math.max(3, Math.round(cellaL / Math.max(2.4, sp)));
  for (const sv of [-1, 1]) {
    k.colRow(deckBack + 1.0, sv * (cellaW * 0.5 + 0.08), cellaFront - 0.6, sv * (cellaW * 0.5 + 0.08), nSide, topY, colH, colR * 0.82, order, stucco);
  }
  k.colRow(deckBack + 0.55, -cellaW * 0.36, deckBack + 0.55, cellaW * 0.36, 4, topY, colH, colR * 0.8, order, stucco);

  // Bronze cella portal & L. Aemilius Regillus's gilded naval dedication tablet (*tabula aenea*)
  const doorW = Math.min(cellaW * 0.28, 4.4);
  const doorH = colH * 0.68;
  buildRomanPortal(k, cellaFront, topY, doorW, doorH, marble, TG_ROMAN_PALETTE.darkTimber, true);
  k.box(cellaFront + 0.34, 0, topY + doorH + 1.08, 0.16, Math.min(3.2, doorW * 0.72), 0.78, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);

  // Classical entablature, sculpted tympanum, kiln terracotta gable roof, antefixes & Victory apex
  const apexY = k.pedimentedRoof((deckBack + deckFront) * 0.5, 0, topY + colH, deckL - 1.2, roofW, entH, {
    marbleColor: trav, friezeColor: shade(tufa, 1.04), roofColor: k.pickKilnTile(), pitch: 0.165, acroteria: true, apexQuadriga: false,
  });
  k.statue(deckFront - 0.35, 0, apexY - 0.18, Math.min(2.6, W * 0.12), TG_ROMAN_PALETTE.giltBronze, false, false);

  const nAnt = Math.max(4, Math.min(12, Math.round(deckL / 2.6)));
  for (let i = 0; i < nAnt; i++) {
    const au = deckBack + 1.0 + ((deckL - 2.0) * i) / Math.max(1, nAnt - 1);
    for (const sv of [-1, 1]) {
      k.box(au, sv * (roofW * 0.5 + 0.52), topY + colH + entH, 0.24, 0.16, 0.34, TG_ROMAN_PALETTE.kilnTiles[0], undefined, undefined, 0, true);
    }
  }

  // Eastern Republican tufa sacrificial altar (*ara Larum Permarinorum*) + moss, ivy & cypresses
  const altarU = Math.min(L * 0.5 - 1.6, podU + podL * 0.5 + altarZone * 0.48);
  k.box(altarU, 0, floorY, 2.7, 3.6, 0.32, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
  k.box(altarU, 0, floorY + 0.32, 1.9, 2.6, 1.15, tufa, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(altarU, 0, floorY + 1.47, 2.15, 2.9, 0.24, shade(trav, 1.04), undefined, undefined, 0, true);
  k.cyl(altarU, 0, floorY + 1.71, 0.38, 0.22, TG_ROMAN_PALETTE.agedBronze, 10, 0.28, undefined, undefined, true);

  k.mossCushions(deckBack + 0.6, 0, floorY + 0.04, 1.2, podW * 0.72, 6, 0.44);
  k.mossCushions(altarU, 0, floorY + 0.04, 2.4, 3.8, 4, 0.34);
  for (const sv of [-1, 1]) {
    k.climbingIvy(deckBack - 0.06, sv * (podW * 0.32), floorY, podH * 0.9, Math.PI);
    k.cypress(L * 0.5 - 1.7, sv * (W * 0.5 - 1.7), floorY, Math.min(8.8, H * 0.52));
  }

  return k.out;
}

// --------------------------------------------------------------------------------------------------
// 2. Curia of Pompey (Curia Pompei, 55 BC — Site of Caesar's Assassination, 44 BC)
// --------------------------------------------------------------------------------------------------

function buildCuriaOfPompey(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const roofC = k.pickKilnTile();

  k.box(0, 0, y, L, W, 0.2, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const floorY = y + 0.2;

  // Massive Republican Anio tufa foundation podium behind Largo Argentina Temples B & C
  const podL = Math.max(8, L - 1.2);
  const podW = Math.max(6, W - 1.4);
  const podH = Math.max(2.0, Math.min(3.0, H * 0.19));
  const { topY, stairDepth } = k.steppedPodium(0, 0, floorY, podL, podW, podH, {
    stoneColor: tufa, marbleColor: trav, frontStairs: true, stairWidthFrac: 0.68, parotidStatues: true,
  });

  const deckBack = -podL * 0.5;
  const deckFront = podL * 0.5 - stairDepth;
  const deckL = Math.max(6, deckFront - deckBack);
  const porchD = Math.min(4.2, deckL * 0.25);
  const apseR = Math.min(3.1, Math.max(1.6, Math.min(W * 0.16, deckL * 0.15)));
  const hallBack = deckBack + apseR + 0.35; // Guarantees rear apse dome stays strictly within [-L/2, +L/2]
  const hallFront = Math.max(hallBack + 4.5, deckFront - porchD);
  const hallL = Math.max(4.5, hallFront - hallBack);
  const hallCenterU = (hallBack + hallFront) * 0.5;
  const hallW = Math.max(5.5, podW - 1.4);
  const entH = Math.max(0.85, H * 0.075);
  const roofH = Math.max(2.2, hallW * 0.17);
  const wallH = Math.max(5.2, H - podH - entH - roofH - 0.3);

  // Senate meeting hall (*aula*) in Anio tufa ashlar with travertine quoins, crimson dado & clerestory
  k.quoinedWallBox(hallCenterU, 0, topY, hallL, hallW, wallH, {
    wallColor: mix(tufa, TG_ROMAN_PALETTE.limewashOchre, 0.22), quoinColor: trav,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed, surf: TG_SURF.grandAshlar, floors: 2, quoins: true,
  });

  const clereH = wallH * 0.34;
  const clereBays = Math.max(3, Math.round(hallL / 2.6));
  const clereSpan = Math.max(2.4, hallL - 1.4);
  const clereAw = Math.min((clereSpan / Math.max(1, clereBays)) * 0.56, Math.max(0.35, (clereH - 0.55) * 1.2));
  const clereAh = Math.max(0.25, Math.min(clereH * 0.52, clereH - clereAw * 0.5 - 0.34));
  for (const sv of [-1, 1]) {
    k.arcade(
      hallCenterU, sv * (hallW * 0.5 - 0.22), topY + wallH * 0.58, clereSpan, 0.7, clereH,
      clereBays, clereAw, clereAh,
      shade(trav, 0.98), 0, TG_SURF.travertineAshlar, true
    );
  }

  // Projecting semicircular tribunal apse (-u) crowned by a terracotta half-dome
  k.cyl(hallBack, 0, topY, apseR, wallH * 0.86, shade(tufa, 1.03), 18, undefined, TG_SURF.grandAshlar);
  k.cyl(hallBack, 0, topY + wallH * 0.84, apseR + 0.22, 0.34, trav, 18, undefined, TG_SURF.travertineAshlar, undefined, true);
  k.dome(hallBack, 0, topY + wallH * 0.86, apseR + 0.12, apseR * 0.54, roofC, 18, TG_SURF.terracottaRoof);

  // Front *tetrastyle in antis* portico, bronze Senate doors, *alba senatoria* & Statue of Pompey
  const actualPorchD = Math.max(2.2, deckFront - hallFront);
  for (const sv of [-1, 1]) {
    k.box(hallFront + actualPorchD * 0.5, sv * (hallW * 0.5 - 0.52), topY, actualPorchD, 1.04, wallH, tufa, TG_SURF.grandAshlar);
  }
  const frontColU = deckFront - 0.72;
  k.colRow(frontColU, -hallW * 0.36, frontColU, hallW * 0.36, 4, topY, wallH, Math.min(0.55, W * 0.026), "corinthian", marble);

  const doorW = Math.min(hallW * 0.28, 4.2);
  buildRomanPortal(k, hallFront, topY, doorW, wallH * 0.66, marble, TG_ROMAN_PALETTE.agedBronze, false);
  for (const sv of [-1, 1]) {
    k.box(hallFront + 0.26, sv * (doorW * 0.5 + 1.6), topY + 1.2, 0.22, 1.35, 1.9, marble, TG_SURF.travertineAshlar, undefined, 0, true);
  }

  const statU = hallFront + actualPorchD * 0.46;
  k.box(statU, 0, topY, 1.55, 1.55, 0.42, TG_ROMAN_PALETTE.porphyry, TG_SURF.grandAshlar, undefined, 0, true);
  k.statue(statU, 0, topY + 0.42, Math.min(3.0, wallH * 0.42), marble, false, true);

  // Molded travertine entablature, Tiny Glade sagging 6-swatch terracotta roof & gilt Senate finial
  const roofSpanU = Math.max(6, deckFront - hallBack);
  const roofCenterU = (hallBack + deckFront) * 0.5;
  k.box(roofCenterU, 0, topY + wallH, roofSpanU + 0.2, hallW + 0.3, entH * 0.55, trav, TG_SURF.grandAshlar);
  k.box(roofCenterU, 0, topY + wallH + entH * 0.55, roofSpanU + 0.65, hallW + 0.75, entH * 0.45, shade(marble, 0.98), TG_SURF.travertineAshlar);
  k.saggingGableRoof(roofCenterU, 0, topY + wallH + entH, roofSpanU - 0.3, hallW - 0.2, roofH, {
    roofColor: roofC, gableWallColor: trav, sagAmount: 0.24, eaveOverhang: 0.44, segments: 3, antefixes: true,
  });

  k.box(deckFront + 0.15, 0, topY + wallH + entH + 0.16, 0.24, hallW * 0.44, roofH * 0.44, shade(marble, 0.95), undefined, undefined, 0, true);
  k.statue(deckFront + 0.05, 0, topY + wallH + entH + roofH - 0.12, 1.85, TG_ROMAN_PALETTE.giltBronze, false, false);
  for (const sv of [-1, 1]) {
    k.box(deckFront + 0.12, sv * (hallW * 0.5 + 0.12), topY + wallH + entH, 0.54, 0.54, 0.42, marble, undefined, undefined, 0, true);
    k.cyl(deckFront + 0.12, sv * (hallW * 0.5 + 0.12), topY + wallH + entH + 0.42, 0.2, 0.78, TG_ROMAN_PALETTE.giltBronze, 6, 0.06, undefined, undefined, true);
  }

  k.mossCushions(hallBack - apseR * 0.4, 0, floorY + 0.04, 1.5, podW * 0.72, 6, 0.42);
  for (const sv of [-1, 1]) {
    k.climbingIvy(hallBack + 0.5, sv * (hallW * 0.5 + 0.06), topY, wallH * 0.65, sv > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    k.cypress(-L * 0.5 + 1.5, sv * (W * 0.5 - 1.5), floorY, Math.min(8.2, H * 0.58));
  }

  return k.out;
}

// --------------------------------------------------------------------------------------------------
// 3. Theatre of Pompey and the Temple of Venus Victrix (Theatrum Pompei, 55 BC)
// --------------------------------------------------------------------------------------------------

function buildTheatreOfPompey(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const trav = TG_ROMAN_PALETTE.travertine;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const roofC = k.pickKilnTile();

  k.box(0, 0, y, L * 0.98, W * 0.98, 0.28, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const baseY = y + 0.28;

  // Three superimposed travertine arcaded cavea tiers (Tuscan, Ionic with statues, Corinthian)
  const rz = W * 0.445;
  const rx = Math.min(L * 0.375, rz * 1.12);
  const caveaU = L * 0.08;
  const caveaH = H * 0.68;
  const tiers = Math.max(2, Math.min(3, ctx.lm?.levels ?? 3));
  const tierH = caveaH / Math.max(1, tiers);
  const wallD = Math.min(3.0, rz * 0.056);
  const bays = Math.max(16, Math.min(34, Math.round((Math.PI * (rx + rz) * 0.5) / 5.4)));
  const tierOrders: readonly ("tuscan" | "ionic" | "corinthian")[] = ["tuscan", "ionic", "corinthian"];

  for (let t = 0; t < tiers; t++) {
    k.ellipseArcadeTier(caveaU, 0, baseY + t * tierH, rx, rz, tierH, bays, wallD, shade(trav, 0.99 + t * 0.02), {
      a0: Math.PI * 0.5, a1: Math.PI * 1.5, archW: 0.6, archH: 0.54,
      order: tierOrders[Math.min(2, t)], colColor: shade(marble, 0.96), statuesInArches: t === 1, surf: TG_SURF.grandAshlar,
    });
  }

  // Crowning *porticus in summa cavea*, linen *velarium* shade ring & perimeter timber masts
  const summitY = baseY + caveaH;
  k.ring(caveaU, 0, summitY, rx + 0.35, rz + 0.35, wallD * 1.35, 1.4, shade(marble, 0.97), {
    a0: Math.PI * 0.5, a1: Math.PI * 1.5, seg: 32, surf: TG_SURF.grandAshlar,
  });
  k.ring(caveaU, 0, summitY + 0.25, rx - wallD * 0.6, rz - wallD * 0.6, Math.min(rx, rz) * 0.2, 0.32, TG_ROMAN_PALETTE.awningLinen, {
    a0: Math.PI * 0.54, a1: Math.PI * 1.46, seg: 28, surf: TG_SURF.linenCloth, detail: true,
  });
  const mastCount = Math.min(24, bays);
  for (let m = 0; m <= mastCount; m++) {
    const a = Math.PI * 0.52 + (Math.PI * 0.96 * m) / Math.max(1, mastCount);
    if (Math.abs(a - Math.PI) < 0.22) continue;
    k.cyl(caveaU + Math.cos(a) * (rx + 0.35), Math.sin(a) * (rz + 0.35), summitY - 1.2, 0.16, 4.4, TG_ROMAN_PALETTE.agedOak, 5, 0.11, TG_SURF.timberGrain, undefined, true);
  }

  // Stepped marble *cavea* seating (*ima, media, summa*) with two *praecinctiones* & *opus sectile* orchestra
  const seatDepth = Math.min(rx, rz) * 0.58;
  const rows = 12;
  for (let i = 0; i < rows; i++) {
    const frac = i / Math.max(1, rows);
    const walkway = i === 4 || i === 8;
    k.ring(
      caveaU, 0, baseY, rx - wallD * 0.85 - seatDepth * frac, rz - wallD * 0.85 - seatDepth * frac,
      seatDepth / rows + 0.45, 1.6 + (caveaH - 2.8) * (1 - frac),
      walkway ? shade(tufa, 1.08) : shade(marble, 0.99 - frac * 0.045),
      { a0: Math.PI * 0.5, a1: Math.PI * 1.5, seg: 28, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving }
    );
  }
  const orchR = Math.max(6, Math.min(rx, rz) - wallD - seatDepth - 0.6);
  k.ring(caveaU, 0, baseY, orchR + 1.1, orchR + 1.1, 1.1, 1.85, TG_ROMAN_PALETTE.porphyry, {
    a0: Math.PI * 0.5, a1: Math.PI * 1.5, seg: 24, surf: TG_SURF.grandAshlar,
  });
  k.cyl(caveaU, 0, baseY, orchR, 0.32, shade(marble, 0.96), 24, undefined, undefined, TG_SURF.opusSectileSquare);
  k.cyl(caveaU, 0, baseY + 0.32, orchR * 0.34, 0.08, TG_ROMAN_PALETTE.gialloAntico, 16, undefined, undefined, TG_SURF.marblePaving, true);

  // Iconic Temple of Venus Victrix crowning the -u apex of the cavea (FUR fr. 39)
  const templeL = Math.min(26, L * 0.175);
  const templeW = Math.min(21, W * 0.19);
  const venusApseR = Math.min(4.2, templeW * 0.21);
  const templeU = Math.max(-L * 0.5 + templeL * 0.5 + venusApseR + 0.8, caveaU - rx - templeL * 0.16);
  k.quoinedWallBox(templeU, 0, baseY, templeL, templeW, caveaH, {
    wallColor: trav, quoinColor: shade(trav, 1.05), surf: TG_SURF.grandAshlar, floors: 3, quoins: true,
  });
  k.box(templeU, 0, summitY, templeL + 1.2, templeW + 1.2, 1.1, shade(marble, 0.98), TG_SURF.grandAshlar, TG_SURF.marblePaving);

  const shrineY = summitY + 1.1;
  const shrineRemainH = Math.max(7.5, H - (shrineY - y));
  const shrineEntH = Math.max(1.3, shrineRemainH * 0.15);
  const shrineColH = Math.max(4.4, shrineRemainH - shrineEntH - (templeW - 1.4) * 0.17);
  const shrineFrontU = templeU + templeL * 0.5 - 1.1;
  k.colRow(shrineFrontU, -templeW * 0.42, shrineFrontU, templeW * 0.42, 6, shrineY, shrineColH, 0.52, "corinthian", marble);
  for (const sv of [-1, 1]) k.col(shrineFrontU - 3.2, sv * templeW * 0.42, shrineY, 0.52, shrineColH, "corinthian", marble);
  k.quoinedWallBox(templeU - templeL * 0.22 + 0.8, 0, shrineY, templeL * 0.56, templeW * 0.78, shrineColH, {
    wallColor: marble, quoinColor: trav, dadoColor: TG_ROMAN_PALETTE.pompeianRed, surf: TG_SURF.grandAshlar, floors: 1, quoins: true,
  });
  k.cyl(templeU - templeL * 0.5 + 0.6, 0, shrineY, venusApseR, shrineColH * 0.88, marble, 14, undefined, TG_SURF.grandAshlar);
  k.dome(templeU - templeL * 0.5 + 0.6, 0, shrineY + shrineColH * 0.88, venusApseR, venusApseR * 0.58, TG_ROMAN_PALETTE.giltBronze, 14, TG_SURF.metalDome);
  const venusApexY = k.pedimentedRoof(templeU, 0, shrineY + shrineColH, templeL - 1.0, templeW - 1.4, shrineEntH, {
    marbleColor: marble, friezeColor: TG_ROMAN_PALETTE.gialloAntico, roofColor: roofC, pitch: 0.17, acroteria: true, apexQuadriga: false,
  });
  k.statue(shrineFrontU + 0.6, 0, venusApexY - 0.15, 2.8, TG_ROMAN_PALETTE.giltBronze, false, false);

  // Flanking *summa cavea* shrine cupolas of Honos & Virtus
  for (const sa of [-0.46, 0.46]) {
    const a = Math.PI + sa;
    const su = caveaU + Math.cos(a) * (rx - 2.6);
    const sv = Math.sin(a) * (rz - 2.6);
    k.cyl(su, sv, summitY + 0.2, 3.1, 4.4, marble, 12, undefined, TG_SURF.grandAshlar, undefined, true);
    k.bellConicalRoof(su, sv, summitY + 4.6, 3.3, 2.6, roofC, TG_SURF.terracottaRoof, 12, TG_ROMAN_PALETTE.giltBronze);
  }

  // Raised *pulpitum* stage, 3-storey polychrome *scaenae frons* & recessed curved *valva regia*
  const stageU = caveaU + Math.min(10.5, L * 0.07);
  const stageD = Math.min(11.5, L * 0.078);
  const scaenaU = stageU + stageD * 0.5 + 3.2;
  const scaenaW = rz * 1.76;
  const scaenaH = caveaH * 0.96;
  const regiaR = Math.min(5.2, rz * 0.11);
  const scaenaWingW = Math.max(4.0, scaenaW * 0.5 - (regiaR - 0.6));
  k.box(stageU, 0, baseY, stageD, rz * 1.62, 1.65, marble, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  for (const sv of [-1, 1]) {
    k.box(scaenaU, sv * (regiaR - 0.6 + scaenaWingW * 0.5), baseY, 6.4, scaenaWingW, scaenaH, shade(trav, 1.02), TG_SURF.grandAshlar);
  }
  k.ring(scaenaU - 3.2, 0, baseY + 1.65, regiaR, regiaR, 1.8, scaenaH - 2.0, shade(marble, 0.95), {
    a0: -Math.PI * 0.46, a1: Math.PI * 0.46, seg: 16, surf: TG_SURF.grandAshlar,
  });
  const scaenaColors = [marble, TG_ROMAN_PALETTE.cipollino, TG_ROMAN_PALETTE.gialloAntico] as const;
  const scTierH = (scaenaH - 2.4) / 3;
  const wingSpan = Math.max(2.0, scaenaW * 0.44 - regiaR - 0.8);
  for (let st = 0; st < 3; st++) {
    const sy = baseY + 1.65 + st * scTierH;
    for (const side of [-1, 1]) {
      k.colRow(scaenaU - 3.6, side * (regiaR + 1.2), scaenaU - 3.6, side * (scaenaW * 0.44), 5, sy, scTierH * 0.84, Math.max(0.32, 0.48 - st * 0.06), "corinthian", scaenaColors[st]);
      k.box(scaenaU - 3.4, side * (regiaR + 1.0 + wingSpan * 0.5), sy + scTierH * 0.84, 1.8, wingSpan, scTierH * 0.16, shade(marble, 1.03), TG_SURF.grandAshlar);
    }
    if (st < 2) k.statue(scaenaU - 4.2, 0, sy + 0.2, Math.min(3.0, scTierH * 0.36), st === 0 ? TG_ROMAN_PALETTE.giltBronze : marble, false, true);
  }
  k.saggingGableRoof(scaenaU - 0.6, 0, baseY + scaenaH, scaenaW + 0.6, 8.4, 3.2, {
    roofColor: roofC, gableWallColor: trav, turn: Math.PI * 0.5, sagAmount: 0.25, segments: 4, antefixes: true,
  });

  // Flanking *versurae* side pavilions + double-tier *postscaenium* loggia facing the Porticus
  const postU = Math.min(L * 0.5 - 4.2, scaenaU + Math.min(18, L * 0.12));
  const postL = Math.max(6, postU - (scaenaU + 3.2));
  const postMidU = scaenaU + 3.2 + postL * 0.5;
  for (const sv of [-1, 1]) {
    const vv = sv * (rz - 4.8);
    k.quoinedWallBox(postMidU - 1.5, vv, baseY, postL + 4.8, 9.2, caveaH * 0.72, {
      wallColor: trav, quoinColor: shade(trav, 1.05), surf: TG_SURF.grandAshlar, floors: 2, quoins: true,
    });
    k.saggingGableRoof(postMidU - 1.5, vv, baseY + caveaH * 0.72, postL + 4.4, 9.0, 2.2, { roofColor: roofC, gableWallColor: trav, segments: 2 });
  }
  const postSpan = scaenaW * 0.76;
  const postBays = Math.max(8, Math.round(postSpan / 4.6));
  k.arcade(postU, 0, baseY, postSpan, 2.4, caveaH * 0.34, postBays, (postSpan / Math.max(1, postBays)) * 0.62, caveaH * 0.22, trav, Math.PI * 0.5, TG_SURF.grandAshlar);
  k.arcade(postU, 0, baseY + caveaH * 0.34, postSpan, 2.2, caveaH * 0.3, postBays, (postSpan / Math.max(1, postBays)) * 0.58, caveaH * 0.19, shade(trav, 1.04), Math.PI * 0.5, TG_SURF.travertineAshlar);
  k.saggingGableRoof(postU - 1.2, 0, baseY + caveaH * 0.64, postSpan, 4.6, 1.8, { roofColor: roofC, gableWallColor: trav, turn: Math.PI * 0.5, segments: 3 });

  k.mossCushions(templeU - templeL * 0.5 - 0.6, 0, baseY + 0.06, 1.6, templeW * 0.8, 7, 0.55);
  for (const sv of [-1, 1]) {
    k.climbingIvy(templeU - templeL * 0.45, sv * (templeW * 0.5 + 0.08), baseY, caveaH * 0.48, sv > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    k.stonePine(-L * 0.5 + 5.5, sv * (W * 0.5 - 6.0), baseY, 13.5);
    k.cypress(-L * 0.5 + 11.5, sv * (W * 0.5 - 4.2), baseY, 10.0);
  }

  return k.out;
}

// --------------------------------------------------------------------------------------------------
// 4. Portico of Pompey (Porticus Pompei / Hecatostylum, 55 BC)
// --------------------------------------------------------------------------------------------------

function buildPorticoOfPompey(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const roofC = k.pickKilnTile();
  const order = ctx.order;

  k.box(0, 0, y, L, W, 0.32, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const baseY = y + 0.32;

  const wingD = Math.min(13.0, Math.min(L, W) * 0.105);
  const styloH = 0.52;
  const deckY = baseY + styloH;
  const colH = Math.max(5.2, H * 0.65);
  const entH = Math.max(0.95, H * 0.12);
  const roofH = Math.max(1.8, Math.min(3.0, H - colH - entH));
  const colR = Math.min(0.46, Math.max(0.28, colH * 0.055));
  const frescoSurf = makeFacadeSurf(FACADE.temple, colH, deckY, 5.2, true);

  // North & South double-aisled Corinthian quadriporticus wings + FUR alternating exedrae
  const longLen = Math.max(16, L - 2.4);
  const nLongCols = Math.max(12, Math.min(40, Math.round(longLen / 4.8)));
  const exR = Math.min(4.2, wingD * 0.34);
  for (const sv of [-1, 1]) {
    const wingV = sv * (W * 0.5 - wingD * 0.5 - 0.8);
    const outerV = sv * (W * 0.5 - 1.35);
    const innerColV = sv * (W * 0.5 - wingD - 0.15);
    const midColV = sv * (W * 0.5 - wingD * 0.55 - 0.6);

    k.box(0, wingV, baseY, longLen, wingD + 0.6, styloH, shade(marble, 0.97), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.box(0, outerV, deckY, longLen, 1.1, colH + entH, shade(trav, 0.98), frescoSurf);
    k.box(0, outerV - sv * 0.58, deckY + 0.04, longLen - 2.0, 0.14, 1.6, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);

    const exCenterV = sv * (W * 0.5 - exR - 0.65);
    for (const exFrac of [-0.32, 0, 0.32]) {
      k.cyl(exFrac * longLen, exCenterV, deckY, exR, colH + entH * 0.6, shade(marble, 0.96), 16, undefined, TG_SURF.grandAshlar);
      k.dome(exFrac * longLen, exCenterV, deckY + colH + entH * 0.6, exR + 0.12, exR * 0.38, roofC, 14, TG_SURF.terracottaRoof);
    }
    for (const rectFrac of [-0.16, 0.16]) {
      k.quoinedWallBox(rectFrac * longLen, sv * (W * 0.5 - 3.0), deckY, 9.5, 4.0, colH + entH * 0.5, {
        wallColor: shade(trav, 1.02), quoinColor: marble, surf: TG_SURF.grandAshlar, floors: 1, quoins: true,
      });
    }

    k.colRow(-longLen * 0.46, innerColV, longLen * 0.46, innerColV, nLongCols, deckY, colH, colR, order, marble);
    k.colRow(-longLen * 0.44, midColV, longLen * 0.44, midColV, Math.max(8, Math.round(nLongCols * 0.65)), deckY, colH, colR * 0.92, order, cipollino);
    k.box(0, wingV, deckY + colH, longLen + 0.4, wingD + 0.6, entH, marble, TG_SURF.grandAshlar);
    k.saggingGableRoof(0, wingV, deckY + colH + entH, longLen - 0.6, wingD - 0.4, roofH, {
      roofColor: roofC, gableWallColor: marble, sagAmount: 0.22, eaveOverhang: 0.42, segments: 5, antefixes: true,
    });
  }

  // East & West short wings + monumental axial Propylaea pavilions (strictly inside ±L/2)
  const shortLen = Math.max(12, W - wingD * 2 - 2.0);
  const nShortCols = Math.max(8, Math.min(28, Math.round(shortLen / 4.8)));
  for (const su of [-1, 1]) {
    const wingU = su * (L * 0.5 - wingD * 0.5 - 0.8);
    const outerU = su * (L * 0.5 - 1.35);
    const innerColU = su * (L * 0.5 - wingD - 0.15);

    k.box(wingU, 0, baseY, wingD + 0.6, shortLen, styloH, shade(marble, 0.97), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.box(outerU, 0, deckY, 1.1, shortLen, colH + entH, shade(trav, 0.98), frescoSurf);
    k.colRow(innerColU, -shortLen * 0.46, innerColU, shortLen * 0.46, nShortCols, deckY, colH, colR, order, marble);
    k.box(wingU, 0, deckY + colH, wingD + 0.6, shortLen + 0.4, entH, marble, TG_SURF.grandAshlar);
    k.saggingGableRoof(wingU, 0, deckY + colH + entH, shortLen - 0.6, wingD - 0.4, roofH, {
      roofColor: roofC, gableWallColor: marble, turn: Math.PI * 0.5, sagAmount: 0.2, eaveOverhang: 0.42, segments: 4, antefixes: true,
    });

    const propW = Math.min(24, shortLen * 0.24);
    const propH = colH + 2.0;
    const propRoofL = Math.max(5.0, wingD - 1.4);
    k.box(wingU, 0, deckY, wingD + 0.4, propW, propH, shade(marble, 0.98), TG_SURF.grandAshlar);
    k.colRow(innerColU - su * 0.85, -propW * 0.4, innerColU - su * 0.85, propW * 0.4, 6, deckY, propH, colR * 1.15, "corinthian", giallo);
    const propApex = k.pedimentedRoof(wingU, 0, deckY + propH, propRoofL, propW - 0.8, entH * 1.15, {
      marbleColor: marble, friezeColor: giallo, roofColor: shade(roofC, 0.94), pitch: 0.18, acroteria: true, apexQuadriga: false,
    });
    if (su > 0) k.quadriga(wingU, 0, propApex - 0.15, 3.6, 0, TG_ROMAN_PALETTE.giltBronze);
    else k.statue(wingU, 0, propApex - 0.15, 3.0, TG_ROMAN_PALETTE.giltBronze, false, false);
  }

  // Central Public Garden (*Nemus Pompei*): Axial Promenades, Parterres, *Euripus* Pools & Plane Trees
  const courtL = Math.max(20, L - wingD * 2 - 4.0);
  const courtW = Math.max(16, W - wingD * 2 - 4.0);
  const axialW = Math.min(14, courtW * 0.14);
  const crossW = Math.min(16, courtL * 0.12);
  k.box(0, 0, baseY + 0.02, courtL, axialW, 0.16, shade(marble, 0.98), undefined, TG_SURF.opusSectileSquare);
  k.box(0, 0, baseY + 0.02, crossW, courtW, 0.16, shade(marble, 0.98), undefined, TG_SURF.opusSectileSquare);

  const quadL = Math.max(8, (courtL - crossW) * 0.5 - 3.6);
  const quadW = Math.max(6, (courtW - axialW) * 0.5 - 3.6);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const qu = su * (crossW * 0.5 + 1.8 + quadL * 0.5);
      const qv = sv * (axialW * 0.5 + 1.8 + quadW * 0.5);
      k.box(qu, qv, baseY, quadL, quadW, 0.34, trav, TG_SURF.travertineAshlar);
      k.box(qu, qv, baseY + 0.22, quadL - 1.1, quadW - 1.1, 0.22, "#63873a", TG_SURF.shrubFoliage, TG_SURF.mossVelvet);

      const poolL = quadL * 0.68;
      const poolW = Math.min(8.5, quadW * 0.3);
      k.box(qu, qv, baseY + 0.32, poolL + 1.2, poolW + 1.2, 0.42, marble, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
      k.box(qu, qv, baseY + 0.46, poolL, poolW, 0.18, TG_ROMAN_PALETTE.ceruleanWater);
      k.cyl(qu, qv, baseY + 0.64, 1.5, 0.55, marble, 12, 1.2, TG_SURF.grandAshlar, undefined, true);
      k.cyl(qu, qv, baseY + 1.19, 0.95, 0.85, TG_ROMAN_PALETTE.agedBronze, 10, 0.45, undefined, undefined, true);
      k.mossCushions(qu, qv + sv * (poolW * 0.5 + 0.45), baseY + 0.44, poolL * 0.65, 0.7, 4, 0.38);

      // Twin avenues of shady plane trees (*platanis opacis*, Propertius 2.32.13)
      const nTrees = Math.max(3, Math.min(6, Math.round(quadL / 13.5)));
      for (let ti = 0; ti < nTrees; ti++) {
        const tu = qu - quadL * 0.3 + (quadL * 0.6 * ti) / Math.max(1, nTrees - 1);
        for (const rowS of [-1, 1]) {
          const tv = qv + rowS * (poolW * 0.5 + Math.max(3.8, (quadW - poolW) * 0.22));
          buildPlaneTree(k, tu, tv, baseY + 0.42, 9.2 + ((ti + (su > 0 ? 1 : 0)) % 3) * 1.0);
        }
      }
      k.stonePine(qu + su * (quadL * 0.42), qv + sv * (quadW * 0.4), baseY + 0.42, 10.8);
      k.statue(qu - su * (quadL * 0.22), sv * (axialW * 0.5 + 0.6), baseY + 0.18, 3.2, su === sv ? marble : TG_ROMAN_PALETTE.agedBronze, false, true);
    }
  }

  // Central Garden Fountain Rotunda at (0, 0) flanked by cypresses & grounded linen pergola benches
  const hubR = Math.min(7.2, Math.min(axialW, crossW) * 0.48);
  k.cyl(0, 0, baseY + 0.14, hubR + 0.9, 0.48, marble, 20, undefined, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.cyl(0, 0, baseY + 0.44, hubR, 0.24, TG_ROMAN_PALETTE.ceruleanWater, 20);
  k.cyl(0, 0, baseY + 0.62, hubR * 0.34, 1.3, marble, 14, hubR * 0.26, TG_SURF.grandAshlar);
  k.statue(0, 0, baseY + 1.92, 3.8, TG_ROMAN_PALETTE.giltBronze, false, false);
  k.mossCushions(0, 0, baseY + 0.48, hubR * 1.4, hubR * 1.4, 6, 0.42);

  for (const [du, dv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const bu = du * (crossW * 0.48);
    const bv = dv * (axialW * 0.48);
    const pu = bu + du * 2.4;
    k.cypress(bu, bv, baseY + 0.18, 8.6);
    k.box(pu, bv, baseY + 0.18, 2.8, 1.4, 0.52, trav, TG_SURF.travertineAshlar, undefined, 0, true);
    for (const px of [-1.45, 1.45]) {
      for (const pz of [-0.95, 0.95]) {
        k.cyl(pu + px, bv + pz, baseY + 0.18, 0.08, 2.65, TG_ROMAN_PALETTE.agedOak, 5, 0.07, TG_SURF.timberGrain, undefined, true);
      }
    }
    k.gable(pu, bv, baseY + 2.8, 3.4, 2.4, 0.55, du > 0 ? TG_ROMAN_PALETTE.awningMadder : TG_ROMAN_PALETTE.awningSaffron, TG_SURF.linenCloth, undefined, 0, true);
  }

  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.climbingIvy(su * (L * 0.5 - 2.0), sv * (W * 0.5 - 1.35), baseY, colH * 0.58, sv > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    }
  }

  return k.out;
}

// --------------------------------------------------------------------------------------------------
// Exported Monument Blueprint Shard (`m42`)
// --------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M42: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-temple-d",
      title: "Largo Argentina Temple D (the Lares Permarini?)",
      latinName: "Aedes Larum Permarinorum (Templum D)",
      category: "monument",
      culture: "roman",
      eraSpan: [-179, 2100],
      landmarkIds: ["a4-temple-d"],
      dimensionsM: [40, 21, 17],
      materials: ["Anio tufa ashlar podium & cella", "Tivoli travertine orthostates & paving", "Stuccoed Corinthian columns", "6-swatch Campanian kiln terracotta roof"],
      tinyGladeDetails: ["Molded podium with parotid bronze statues", "Wide pseudoperipteral cella with quoins, crimson dado & gilded naval tabula aenea", "Eastern tufa sacrificial altar (ara)", "Moss cushions, rear-podium climbing ivy & flanking cypresses"],
      historicalSources: ["Livy 40.52.4-6; Macrobius, Sat. 1.10.10", "Lanciani FUR pl. 21; Platner-Ashby, s.v. Lares Permarini", "LTUR III, pp. 174-175 (F. Coarelli)", "Claridge, Rome: An Oxford Archaeological Guide, pp. 244-246"],
      districtTag: "Campus Martius (Area Sacra di Largo Argentina)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 10332,
        triangleCount: 5048,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Shifted climbing ivy onto the rear tufa podium wall clear of engaged corner columns and aligned metadata with sculpted parotid bronzes & Regillus naval tablet; verified pseudoperipteral cella and bounds.",
      },
    },
    build: buildLargoArgentinaTempleD,
  },
  {
    meta: {
      id: "monument:rome:a4-curia-pompey",
      title: "Curia of Pompey (where Caesar was killed)",
      latinName: "Curia Pompei",
      category: "monument",
      culture: "roman",
      eraSpan: [-55, 2100],
      landmarkIds: ["a4-curia-pompey"],
      dimensionsM: [24, 21, 14],
      materials: ["Anio tufa ashlar podium & hall walls", "Tivoli travertine quoins & clerestory arcades", "Carrara marble tetrastyle portico & Statue of Pompey", "Sagging 6-swatch kiln terracotta gable roof"],
      tinyGladeDetails: ["Republican tufa podium with parotid stairs", "Vestibule Statue of Pompey on porphyry plinth & alba senatoria", "Arcaded clerestory flanks & rear apse terracotta half-dome", "Sagging ridge tiles with antefixes, moss cushions, ivy & cypresses"],
      historicalSources: ["Suetonius, Jul. 80-82 & Aug. 31.5; Cassius Dio 44.16, 47.19", "Plutarch, Caesar 66", "Lanciani FUR pl. 21; Platner-Ashby, p. 146", "LTUR I, pp. 334-335; Claridge, Rome, p. 243"],
      districtTag: "Campus Martius (Complex of Pompey)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 7172,
        triangleCount: 3348,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added defensive clerestory arcade arch-span clamping for scale invariance; verified tetrastyle-in-antis framing of Pompey's statue, rear apse clearance inside -L/2, and sagging terracotta roof.",
      },
    },
    build: buildCuriaOfPompey,
  },
  {
    meta: {
      id: "monument:rome:a4-theatre-pompey",
      title: "Theatre of Pompey and the Temple of Venus Victrix",
      latinName: "Theatrum Pompei et Aedes Veneris Victricis",
      category: "monument",
      culture: "roman",
      eraSpan: [-55, 1300],
      landmarkIds: ["a4-theatre-pompey"],
      dimensionsM: [150, 110, 45],
      materials: ["Tivoli travertine 3-tier arcaded cavea & substruction", "Carrara, cipollino & giallo antico scaenae frons", "Porphyry orchestra balteus & linen velarium", "Kiln terracotta roofs with gilt bronze acroteria"],
      tinyGladeDetails: ["3-tier Tuscan/Ionic/Corinthian travertine arcades with statues", "Temple of Venus Victrix atop the summa cavea with gilt apse dome", "Recessed valva regia exedra, polychrome colonnades & postscaenium", "Honos & Virtus cupolas, moss plinths, ivy, pines & cypresses"],
      historicalSources: ["Pliny, NH 36.115; Vitruvius 3.3.2 & 5.9.1; Tertullian, De Spect. 10.5", "Forma Urbis Romae fr. 39a-c (Lanciani FUR pl. 21)", "Platner-Ashby, pp. 515-517; LTUR V, pp. 35-38", "Claridge, Rome, pp. 239-242"],
      districtTag: "Campus Martius (Complex of Pompey)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 55206,
        triangleCount: 25636,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Split the scaenae frons back wall into flanking wings so the FUR fr. 39a-c curved marble Valva Regia exedra is genuinely recessed and open to the cavea; verified Venus Victrix apex temple, Honos & Virtus cupolas, and bounds.",
      },
    },
    build: buildTheatreOfPompey,
  },
  {
    meta: {
      id: "monument:rome:a4-porticus-pompey",
      title: "Portico of Pompey",
      latinName: "Porticus Pompei (Hecatostylum)",
      category: "monument",
      culture: "roman",
      eraSpan: [-55, 1100],
      landmarkIds: ["a4-porticus-pompey"],
      dimensionsM: [180, 135, 12],
      materials: ["Carrara, cipollino & giallo antico Corinthian colonnades", "Tivoli travertine stylobate & frescoed pinacotheca walls", "Sagging 6-swatch kiln terracotta quadriporticus roofs", "Cerulean Euripus reflecting basins & Mediterranean plane trees"],
      tinyGladeDetails: ["Double-aisled quadriporticus with alternating FUR exedrae", "Axial triumphal propylaea crowned with a gilt bronze quadriga", "Twin avenues of layered plane trees flanking four Euripus fountains", "Central fountain rotunda, Fourteen Nations statuary, pergolas & ivy"],
      historicalSources: ["Vitruvius 5.9.1; Propertius 2.32.11-16", "Pliny, NH 35.59, 35.114, 36.41; Ovid, Ars Am. 1.67", "Forma Urbis Romae fr. 37-39; Platner-Ashby, pp. 428-429", "LTUR IV, pp. 148-149; Claridge, Rome, p. 242"],
      districtTag: "Campus Martius (Complex of Pompey)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 70252,
        triangleCount: 33966,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Separated the four corner stonePines from the outermost plane-tree avenue trunks (9.2m clearance, zero canopy clipping); verified FUR alternating exedrae, axial quadriga propylaea, Euripus pools, and strict bounds.",
      },
    },
    build: buildPorticoOfPompey,
  },
];
