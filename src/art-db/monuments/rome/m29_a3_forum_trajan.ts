// Central Tiny Glade Art Database — Rome Monument Shard m29
// Imperial Fora Apex Complex (107–113 CE, Apollodorus of Damascus):
//   1. Forum of Trajan (`a3-forum-trajan`) — Area Fori, flanking porticoes & semicircular exedrae,
//      Arcus Traiani triumphal gateway, and the gilded Equus Traiani equestrian monument
//   2. Basilica Ulpia (`a3-basilica-ulpia`) — Five-aisle grey Egyptian granite & Carrara marble hall,
//      gilded bronze nave roof (Pausanias 5.12.6), triple Forum porches, and twin terminal apses
//   3. Trajan's Column (`a3-trajan-column`) — 100-Roman-foot centenaria column of Carrara drums,
//      Dacian-arms funerary pedestal, 23-turn helical frieze, viewing balcony, and gilded Trajan

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

const MONS_CLAUDIANUS_GRANITE = "#94928b";
const PAVONAZZETTO = "#e8e0d8";
const DARK_BRONZE_DOOR = "#3e3124";
const RELIEF_SHADOW = "#d7cebe";

// -------------------------------------------------------------------------------------------------
// 1. Forum of Trajan (`a3-forum-trajan`)
// -------------------------------------------------------------------------------------------------

function buildForumOfTrajan(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(48, ctx.p.L);
  const W = Math.max(32, ctx.p.W);
  const y = ctx.p.y;
  const { carraraMarble: carrara, travertine, gialloAntico: giallo, porphyry, giltBronze: gilt, agedBronze: bronze } =
    TG_ROMAN_PALETTE;
  const roofBase = TG_ROMAN_PALETTE.kilnTiles[1];

  // Grounded travertine foundation apron & Carrara opus-sectile esplanade
  const baseH = 0.56;
  k.box(0, 0, y, L - 0.4, W - 0.4, baseH * 0.55, shade(travertine, 0.94), TG_SURF.travertineAshlar);
  k.box(0, 0, y + baseH * 0.55, L - 1.2, W - 1.2, baseH * 0.45, carrara, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);
  const deckY = y + baseH;

  // Flanking porticoes inset so twin central semicircular exedrae bulge outward strictly inside [-L/2,+L/2] x [-W/2,+W/2]
  const exBulge = Math.min(11.2, W * 0.092);
  const portD = Math.min(12.2, W * 0.102);
  const backV = W / 2 - 0.85 - exBulge;
  const portCenterV = backV - portD / 2;
  const portFrontV = backV - portD;
  const gateD = Math.min(11.5, L * 0.056);
  const gateU = L / 2 - gateD / 2 - 1.5;
  const rearD = Math.min(8.5, L * 0.044);
  const rearU = -L / 2 + rearD / 2 + 1.3;
  const portSpanU0 = rearU + rearD / 2 + 0.4;
  const portSpanU1 = gateU - gateD / 2 - 0.4;
  const exRx = Math.min(22.5, (portSpanU1 - portSpanU0) * 0.145);

  // Ceremonial axial processional paving bands (giallo antico & porphyry opus-sectile runners)
  const piazzaL = Math.max(12, portSpanU1 - portSpanU0 - 2.0);
  const piazzaW = Math.max(10, portFrontV * 2 - 2.4);
  const piazzaMidU = (portSpanU0 + portSpanU1) / 2;
  k.box(piazzaMidU, 0, deckY, piazzaL, Math.min(7.5, piazzaW * 0.14), 0.09, mix(carrara, giallo, 0.34), undefined, TG_SURF.marblePaving);
  k.box(0, 0, deckY, Math.min(7.0, piazzaL * 0.06), piazzaW, 0.08, mix(carrara, porphyry, 0.18), undefined, TG_SURF.marblePaving);
  for (const sv of [-1, 1]) {
    k.box(piazzaMidU, sv * (portFrontV - 0.95), deckY, piazzaL, 1.1, 0.14, shade(travertine, 0.97), undefined, TG_SURF.marblePaving);
  }

  // Twin flanking porticoes & central semicircular exedrae (Packer 1997; Lanciani FUR tav. 22)
  const styloH = 0.78;
  const colH = 8.4;
  const entH = 1.65;
  const atticH = 2.6;
  const roofH = Math.min(2.6, portD * 0.22);

  for (const sv of [-1, 1]) {
    const wings: [number, number][] = [
      [portSpanU0, -exRx - 1.2],
      [exRx + 1.2, portSpanU1],
    ];
    for (const [u0, u1] of wings) {
      const wLen = u1 - u0;
      if (wLen < 6) continue;
      const midU = (u0 + u1) / 2;
      const colY = deckY + styloH;
      const attY = colY + colH + entH;
      const attV = sv * (portFrontV + 0.75);

      // Stepped stylobate, back ashlar wall with porphyry dado, and pavonazzetto Corinthian colonnade
      k.box(midU, sv * portCenterV, deckY, wLen, portD + 1.1, styloH * 0.5, shade(travertine, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
      k.box(midU, sv * portCenterV, deckY + styloH * 0.5, wLen - 0.3, portD + 0.3, styloH * 0.5, giallo, undefined, TG_SURF.marblePaving);
      k.box(midU, sv * (backV - 0.55), colY, wLen, 1.1, colH + entH, shade(carrara, 0.95), TG_SURF.grandAshlar);
      k.box(midU, sv * (backV - 1.14), colY, wLen - 0.4, 0.16, 1.65, porphyry, undefined, undefined, 0, true);

      const nCols = Math.max(4, Math.min(24, Math.round(wLen / 3.9)));
      k.colRow(u0 + 1.1, sv * (portFrontV + 0.7), u1 - 1.1, sv * (portFrontV + 0.7), nCols, colY, colH, 0.46, "corinthian", PAVONAZZETTO, giallo);

      // Entablature, cornice, and sculpted Attic parapet bearing Dacian captive statues & bronze clipei shields
      k.box(midU, sv * portCenterV, colY + colH, wLen + 0.2, portD + 0.2, entH * 0.55, carrara, TG_SURF.grandAshlar);
      k.box(midU, sv * portCenterV, colY + colH + entH * 0.55, wLen + 0.55, portD + 0.65, entH * 0.45, shade(carrara, 1.04));
      k.box(midU, attV, attY, wLen, 1.05, atticH, shade(carrara, 0.97), TG_SURF.grandAshlar);
      k.box(midU, attV, attY + atticH, wLen + 0.35, 1.35, 0.34, shade(carrara, 1.04));

      const nDacians = Math.max(3, Math.min(12, Math.round(wLen / 6.8)));
      const dacSpan = Math.max(0, wLen - 4.8);
      for (let i = 0; i < nDacians; i++) {
        const du = u0 + 2.4 + (dacSpan * i) / Math.max(1, nDacians - 1);
        k.statue(du, sv * (portFrontV + 0.2), attY + 0.12, 2.35, i % 2 === 0 ? PAVONAZZETTO : giallo, false, false);
        if (i < nDacians - 1) {
          const shieldU = du + dacSpan / (2 * Math.max(1, nDacians - 1));
          k.box(shieldU, sv * (portFrontV + 0.16), attY + atticH * 0.3, 1.05, 0.16, 1.05, gilt, undefined, undefined, 0, true);
          k.box(shieldU, sv * (portFrontV + 0.1), attY + atticH * 0.42, 0.52, 0.14, 0.52, bronze, undefined, undefined, 0, true);
        }
      }

      // Cozy Tiny Glade sagging 6-swatch kiln terracotta roof behind the attic parapet
      k.saggingGableRoof(midU, sv * (portCenterV + 0.35), attY + 0.15, wLen - 0.6, portD - 1.1, roofH, {
        roofColor: roofBase,
        gableWallColor: carrara,
        eaveOverhang: 0.35,
        segments: wLen > 45 ? 3 : 2,
        antefixes: true,
      });
    }

    // Monumental central semicircular exedra (`u = 0`) + tetrastyle giallo antico pedimented screen
    const exY = deckY + styloH;
    const exH = colH + entH + atticH * 0.88;
    const a0 = sv > 0 ? 0 : Math.PI;
    const a1 = sv > 0 ? Math.PI : Math.PI * 2;
    k.ring(0, sv * backV, deckY, exRx, exBulge, exBulge - 0.5, styloH, shade(travertine, 0.96), {
      a0, a1, seg: 28, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
    });
    k.ring(0, sv * backV, exY, exRx, exBulge, 1.55, exH, shade(TG_ROMAN_PALETTE.opusBrick, 1.04), {
      a0, a1, seg: 28, surf: TG_SURF.opusTestaceum,
    });
    k.ring(0, sv * backV, exY + exH - 0.45, exRx + 0.35, exBulge + 0.35, 2.2, 0.65, shade(carrara, 1.04), {
      a0, a1, seg: 28, surf: TG_SURF.grandAshlar,
    });
    k.ring(0, sv * backV, exY + exH + 0.2, exRx + 0.15, exBulge + 0.15, exBulge * 0.48, 1.25, roofBase, {
      a0, a1, seg: 24, surf: TG_SURF.terracottaRoof,
    });
    k.ring(0, sv * backV, exY + exH + 1.35, exRx * 0.78, exBulge * 0.62, exBulge * 0.36, 1.05, TG_ROMAN_PALETTE.kilnTiles[2], {
      a0, a1, seg: 20, surf: TG_SURF.terracottaRoof,
    });

    const screenW = Math.min(exRx * 1.42, 26);
    k.box(0, sv * portCenterV, deckY, screenW + 2.4, portD + 1.2, styloH, giallo, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.colRow(-screenW * 0.46, sv * (portFrontV + 0.65), screenW * 0.46, sv * (portFrontV + 0.65), 6, exY, colH + 0.8, 0.58, "corinthian", giallo);
    k.pedimentedRoof(0, sv * portCenterV, exY + colH + 0.8, portD + 0.4, screenW, entH * 1.15, {
      marbleColor: carrara,
      friezeColor: shade(giallo, 0.96),
      roofColor: TG_ROMAN_PALETTE.kilnTiles[0],
      pitch: 0.15,
      acroteria: true,
      turn: sv > 0 ? Math.PI / 2 : -Math.PI / 2,
    });
    k.statue(0, sv * (backV + exBulge * 0.22), exY, 3.8, bronze, false, true);

    // Sheltered Quirinal/Capitoline pocket gardens, climbing ivy & damp plinth moss
    for (const su of [-1, 1]) {
      const gardenU = su * (exRx + 7.5);
      const gardenV = sv * (backV + exBulge * 0.48);
      if (Math.abs(gardenU) < portSpanU1 - 6.0) {
        if (exBulge >= 8.5) k.stonePine(gardenU, gardenV, deckY, Math.min(9.2, exBulge * 0.8));
        else k.cypress(gardenU, gardenV, deckY, 7.6);
        k.cypress(gardenU + su * 5.2, gardenV, deckY, 7.8);
      }
      const ivyAng = sv > 0 ? Math.PI / 2 + su * 0.65 : -Math.PI / 2 - su * 0.65;
      k.climbingIvy(Math.cos(ivyAng) * (exRx - 0.2), sv * backV + Math.sin(ivyAng) * (exBulge - 0.2), deckY, Math.min(7.5, exH * 0.55), ivyAng);
      k.mossCushions(su * (exRx + 2.5), sv * (portFrontV - 0.5), deckY, 2.8, 1.4, 3, 0.38);
    }
  }

  // Monumental Triumphal Entrance Gateway (`Arcus Traiani`, RIC II 655) at `+u`
  const archSpanW = Math.min(26.5, piazzaW * 0.44);
  const archH = 12.8;
  const archAtticH = 4.2;
  k.arcade(gateU, 0, deckY, archSpanW, gateD, archH, 1, archSpanW * 0.34, archH * 0.56, carrara, Math.PI / 2, TG_SURF.grandAshlar);
  for (const sv of [-1, 1]) {
    for (const dv of [0.28, 0.46]) {
      for (const side of [-1, 1]) {
        const cu = gateU + side * (gateD / 2 + 0.65);
        const cv = sv * archSpanW * dv;
        k.box(cu, cv, deckY, 1.3, 1.3, 2.2, shade(travertine, 0.97), TG_SURF.travertineAshlar, undefined, 0, false);
        k.col(cu, cv, deckY + 2.2, 0.44, archH - 2.4, "corinthian", giallo);
      }
    }
    k.statue(gateU - gateD / 2 - 0.35, sv * archSpanW * 0.37, deckY + 2.4, 2.8, gilt, false, false);
  }
  k.box(gateU, 0, deckY + archH, gateD + 1.0, archSpanW + 1.0, 0.9, shade(carrara, 1.04));
  k.box(gateU, 0, deckY + archH + 0.9, gateD - 0.2, archSpanW, archAtticH, shade(carrara, 0.98), TG_SURF.grandAshlar);
  k.box(gateU, 0, deckY + archH + 0.9 + archAtticH, gateD + 0.8, archSpanW + 0.8, 0.6, shade(carrara, 1.05));
  for (const side of [-1, 1]) {
    k.box(gateU + side * (gateD / 2), 0, deckY + archH + 1.4, 0.24, archSpanW * 0.46, archAtticH * 0.65, RELIEF_SHADOW, undefined, undefined, 0, true);
  }
  k.quadriga(gateU, 0, deckY + archH + 1.5 + archAtticH, 4.8, 0, gilt);
  for (const sv of [-1, 1]) {
    k.statue(gateU, sv * archSpanW * 0.38, deckY + archH + 1.5 + archAtticH, 3.4, gilt, false, false);
  }

  // Entrance flanking colonnaded wings & paired cerulean-water marble fountains
  for (const sv of [-1, 1]) {
    const wingV0 = archSpanW / 2 + 0.5;
    const wingV1 = backV - 0.5;
    const wingW = wingV1 - wingV0;
    if (wingW <= 4.5) continue;
    const midV = sv * (wingV0 + wingW / 2);
    k.box(gateU - gateD * 0.1, midV, deckY, gateD * 0.88, wingW + 0.2, styloH, shade(travertine, 0.97), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.box(gateU + 0.8, midV, deckY, 1.4, wingW, colH + entH, shade(carrara, 0.95), TG_SURF.grandAshlar);
    k.colRow(gateU - gateD * 0.36, sv * (wingV0 + 1.2), gateU - gateD * 0.36, sv * (wingV1 - 1.2), Math.max(3, Math.round(wingW / 4.2)), deckY + styloH, colH, 0.44, "corinthian", PAVONAZZETTO);
    k.box(gateU - gateD * 0.1, midV, deckY + styloH + colH, gateD * 0.8, wingW, entH, carrara, TG_SURF.grandAshlar);
    k.saggingGableRoof(gateU - gateD * 0.1, midV, deckY + styloH + colH + entH, wingW - 0.6, gateD * 0.72, 1.85, {
      roofColor: roofBase, gableWallColor: carrara, turn: Math.PI / 2, eaveOverhang: 0.3, segments: 2,
    });
    const fU = gateU - gateD * 0.85;
    k.box(fU, midV, deckY, 4.2, 5.4, 0.65, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(fU, midV, deckY + 0.42, 3.5, 4.7, 0.28, TG_ROMAN_PALETTE.ceruleanWater, undefined, undefined, 0, true);
    k.mossCushions(fU, midV, deckY + 0.1, 4.6, 5.6, 3, 0.32);
  }

  // Opposite (`-u`) ceremonial colonnade terrace & honorific statues of Dacian generals (`summi viri`)
  const screenSpan = Math.max(12, portFrontV * 2);
  k.box(rearU, 0, deckY, rearD, screenSpan, 0.65, shade(travertine, 0.97), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.colRow(rearU + rearD * 0.34, -screenSpan * 0.46, rearU + rearD * 0.34, screenSpan * 0.46, Math.max(6, Math.min(20, Math.round(screenSpan / 4.6))), deckY + 0.65, colH * 0.92, 0.44, "corinthian", carrara);
  k.box(rearU + rearD * 0.1, 0, deckY + 0.65 + colH * 0.92, rearD * 0.72, screenSpan, entH * 0.88, carrara, TG_SURF.grandAshlar);
  for (const fv of [-0.34, -0.14, 0.14, 0.34]) {
    k.statue(rearU + rearD * 0.85, fv * screenSpan, deckY, 3.6, bronze, false, true);
  }

  // Colossal gilded bronze Equestrian Statue of Trajan (`Equus Traiani`, Amm. Marc. 16.10.15)
  const eqU = L * 0.08;
  k.box(eqU, 0, deckY, 10.6, 7.6, 0.45, shade(travertine, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(eqU, 0, deckY + 0.45, 9.2, 6.2, 0.45, carrara, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(eqU, 0, deckY + 0.9, 7.2, 4.6, 4.2, carrara, TG_SURF.grandAshlar);
  k.box(eqU, 0, deckY + 1.5, 7.36, 3.1, 2.6, giallo, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.box(eqU, sv * 2.34, deckY + 1.7, 4.8, 0.16, 2.1, bronze, undefined, undefined, 0, true);
  }
  k.box(eqU, 0, deckY + 5.1, 8.0, 5.4, 0.65, shade(carrara, 1.05));
  k.statue(eqU, 0, deckY + 5.75, 7.4, gilt, true, false);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.cyl(eqU + su * 4.5, sv * 3.1, deckY + 0.45, 0.24, 1.55, bronze, 6, 0.34, undefined, undefined, true);
    }
  }
  k.mossCushions(eqU - 4.2, -3.2, deckY, 2.4, 1.6, 3, 0.34);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 2. Basilica Ulpia (`a3-basilica-ulpia`)
// -------------------------------------------------------------------------------------------------

function buildBasilicaUlpia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(54, ctx.p.L);
  const W = Math.max(26, ctx.p.W);
  const H = Math.max(16, ctx.p.H || 25);
  const y = ctx.p.y;
  const { carraraMarble: carrara, travertine, gialloAntico: giallo, giltBronze: gilt, agedBronze: bronze, leadDome: leadRoof } =
    TG_ROMAN_PALETTE;
  const bronzeRoof = mix(gilt, "#d7b35d", 0.35);
  const tileRoof = TG_ROMAN_PALETTE.kilnTiles[1];

  // Plan geometry strictly inside [-L/2,+L/2] x [-W/2,+W/2]: five-aisle rectangular hall along u
  // with twin terminal apses at +/-u, shifted slightly toward -v so triple Forum porches project on +v
  const hallL = L * 0.72;
  const apseR = Math.max(6.0, L / 2 - hallL / 2 - 1.0);
  const apseRz = Math.min(apseR, W * 0.37);
  const bodyW = W * 0.78;
  const bodyV = -W * 0.04;
  const forumFaceV = bodyV + bodyW / 2;
  const rearFaceV = bodyV - bodyW / 2;

  // Stepped 3-course giallo antico & Carrara marble crepidoma
  const podH = 1.35;
  k.box(0, bodyV, y, hallL + 1.2, bodyW + 1.6, podH * 0.36, shade(travertine, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, bodyV, y + podH * 0.36, hallL + 0.5, bodyW + 0.8, podH * 0.34, giallo, undefined, TG_SURF.marblePaving);
  k.box(0, bodyV, y + podH * 0.7, hallL, bodyW, podH * 0.3, carrara, undefined, TG_SURF.marblePaving);
  const topY = y + podH;

  const aisleT1H = H * 0.34;
  const aisleT2H = H * 0.25;
  const aisleTotalH = aisleT1H + aisleT2H;
  const naveW = bodyW * 0.44;
  const aisleW = Math.max(4.5, (bodyW - naveW) / 2);
  const naveH = H * 0.82;
  const naveRoofH = Math.max(2.6, naveW * 0.185);

  // Towering central clerestory nave & Pausanias's famed gilded bronze tile roof (Pausanias 5.12.6)
  k.box(0, bodyV, topY, hallL - 1.6, naveW, naveH, shade(carrara, 0.97), makeFacadeSurf(FACADE.townhouse, Math.max(3.6, (naveH - aisleTotalH) * 0.95), topY + aisleTotalH, 5.2, false));
  const nClereCols = Math.max(8, Math.min(28, Math.round(hallL / 5.4)));
  for (const sv of [-1, 1]) {
    const cv = bodyV + sv * (naveW / 2 + 0.18);
    k.colRow(-hallL * 0.46, cv, hallL * 0.46, cv, nClereCols, topY + aisleTotalH + 0.4, naveH - aisleTotalH - 1.1, 0.34, "corinthian", giallo);
  }
  k.box(0, bodyV, topY + naveH - 0.65, hallL - 0.6, naveW + 0.9, 0.7, shade(carrara, 1.04), TG_SURF.grandAshlar);
  k.box(0, bodyV, topY + naveH + 0.05, hallL + 0.2, naveW + 1.5, 0.55, shade(carrara, 1.06));
  const naveRoofY = topY + naveH + 0.6;
  k.gable(0, bodyV, naveRoofY, hallL + 0.4, naveW + 1.6, naveRoofH, bronzeRoof, TG_SURF.metalDome, carrara);
  k.box(0, bodyV, naveRoofY + naveRoofH - 0.15, hallL + 0.6, 0.56, 0.38, gilt, TG_SURF.metalDome, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.cyl(su * (hallL / 2 + 0.1), bodyV, naveRoofY + naveRoofH, 0.36, 1.45, gilt, 8, 0.08, undefined, undefined, true);
  }

  // Double peristyle aisles: Mons Claudianus grey Egyptian granite lower order & Carrara/giallo upper gallery
  const nLongCols = Math.max(10, Math.min(32, Math.round(hallL / 4.8)));
  for (const sv of [-1, 1]) {
    const aisleMidV = bodyV + sv * (naveW / 2 + aisleW / 2);
    const outerV = bodyV + sv * (bodyW / 2 - 0.65);
    const innerColV = bodyV + sv * (naveW / 2 + aisleW * 0.46);
    const t2Y = topY + aisleT1H + 0.15;
    const parY = t2Y + aisleT2H + 0.05;

    k.box(0, aisleMidV, topY, hallL - 2.6, aisleW - 1.6, aisleTotalH, shade(carrara, 0.94), TG_SURF.grandAshlar);
    k.arcade(0, bodyV + sv * (bodyW / 2 - 1.7), topY, hallL - 2.0, 1.2, aisleT1H, Math.max(8, Math.round(hallL / 5.5)), 3.1, aisleT1H * 0.62, shade(carrara, 0.93), 0, TG_SURF.grandAshlar);
    k.colRow(-hallL / 2 + 1.4, outerV, hallL / 2 - 1.4, outerV, nLongCols, topY, aisleT1H - 0.5, 0.46, "corinthian", MONS_CLAUDIANUS_GRANITE);
    k.colRow(-hallL / 2 + 2.8, innerColV, hallL / 2 - 2.8, innerColV, Math.max(6, Math.round(nLongCols * 0.72)), topY, aisleT1H - 0.5, 0.42, "corinthian", MONS_CLAUDIANUS_GRANITE);
    k.box(0, outerV, topY + aisleT1H - 0.5, hallL + 0.4, 1.85, 0.65, shade(carrara, 1.03), TG_SURF.grandAshlar);

    k.colRow(-hallL / 2 + 1.4, outerV, hallL / 2 - 1.4, outerV, nLongCols, t2Y, aisleT2H - 0.55, 0.36, "ionic", carrara, giallo);
    k.box(0, outerV, t2Y + aisleT2H - 0.55, hallL + 0.6, 1.95, 0.6, shade(carrara, 1.05));
    k.box(0, outerV, parY, hallL, 0.9, 1.65, shade(carrara, 0.97), TG_SURF.grandAshlar);
    for (let i = 0; i < 9; i++) {
      const pu = -hallL * 0.42 + (hallL * 0.84 * i) / 8;
      k.box(pu, outerV + sv * 0.49, parY + 0.36, 0.92, 0.14, 0.92, gilt, undefined, undefined, 0, true);
      k.box(pu, outerV + sv * 0.54, parY + 0.52, 0.46, 0.12, 0.46, bronze, undefined, undefined, 0, true);
    }
    k.saggingGableRoof(0, aisleMidV - sv * 0.2, topY + aisleTotalH + 0.2, hallL - 1.4, aisleW - 0.9, Math.max(1.5, aisleW * 0.14), {
      roofColor: tileRoof, gableWallColor: carrara, eaveOverhang: 0.32, segments: 3, antefixes: true,
    });
  }

  // Iconic triple projecting Forum porches on +v (RIC II 616): central quadriga porch & twin legionary porches
  const porchD = Math.max(3.4, Math.min(5.8, W / 2 - forumFaceV - 1.55));
  const porchV = forumFaceV + porchD / 2;
  const mainPW = Math.min(22.0, hallL * 0.175);
  k.box(0, porchV, y, mainPW + 1.2, porchD + 0.4, podH, giallo, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  for (let s = 0; s < 4; s++) {
    k.box(0, forumFaceV + porchD + 0.22 + s * 0.32, y, mainPW * 0.86, 0.42, (podH * (4 - s)) / 4, shade(carrara, 0.98), undefined, TG_SURF.marblePaving);
  }
  k.colRow(-mainPW * 0.42, forumFaceV + porchD - 0.45, mainPW * 0.42, forumFaceV + porchD - 0.45, 4, topY, aisleT1H * 1.15, 0.56, "corinthian", giallo);
  const mainPedTop = k.pedimentedRoof(0, porchV, topY + aisleT1H * 1.15, porchD + 0.4, mainPW, 1.55, {
    marbleColor: carrara, friezeColor: shade(giallo, 0.96), roofColor: bronzeRoof, pitch: 0.14, acroteria: true, turn: Math.PI / 2,
  });
  k.box(0, porchV, mainPedTop - 0.65, mainPW * 0.56, porchD * 0.72, 1.45, carrara, TG_SURF.grandAshlar);
  k.quadriga(0, porchV + 0.3, mainPedTop + 0.8, 4.4, Math.PI / 2, gilt);

  const sidePW = Math.min(13.5, hallL * 0.105);
  for (const su of [-1, 1]) {
    const pu = su * hallL * 0.31;
    k.box(pu, porchV - 0.25, y, sidePW + 0.8, porchD, podH, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.colRow(pu - sidePW * 0.38, forumFaceV + porchD - 0.65, pu + sidePW * 0.38, forumFaceV + porchD - 0.65, 4, topY, aisleT1H * 1.02, 0.46, "corinthian", giallo);
    k.box(pu, porchV - 0.25, topY + aisleT1H * 1.02, sidePW + 0.6, porchD + 0.5, 1.35, carrara, TG_SURF.grandAshlar);
    k.box(pu, porchV - 0.25, topY + aisleT1H * 1.02 + 1.35, sidePW * 0.86, porchD * 0.78, 2.2, shade(carrara, 0.98), TG_SURF.grandAshlar);
    k.statue(pu, porchV - 0.1, topY + aisleT1H * 1.02 + 3.55, 3.6, gilt, true, false);
  }

  // Rear (`-v`) portal facing Trajan's Column & the twin Greek and Latin Ulpian Libraries
  const rearPorchD = Math.min(2.6, Math.max(1.4, W / 2 + rearFaceV - 0.8));
  k.box(0, rearFaceV - rearPorchD / 2, y, mainPW * 0.78, rearPorchD, podH, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.colRow(-mainPW * 0.32, rearFaceV - rearPorchD + 0.4, mainPW * 0.32, rearFaceV - rearPorchD + 0.4, 4, topY, aisleT1H, 0.46, "corinthian", MONS_CLAUDIANUS_GRANITE);
  k.box(0, rearFaceV - 0.15, topY, mainPW * 0.34, 0.35, aisleT1H * 0.68, DARK_BRONZE_DOOR, undefined, undefined, 0, true);
  k.box(0, rearFaceV - rearPorchD / 2, topY + aisleT1H, mainPW * 0.82, rearPorchD + 0.4, 1.25, carrara, TG_SURF.grandAshlar);

  // Twin monumental semicircular terminal apses (`tribunalia`) at +/-u with stepped bronze-and-lead half-domes
  const apseH = aisleTotalH + 1.8;
  for (const su of [-1, 1]) {
    const cu = su * (hallL / 2);
    const a0 = su > 0 ? -Math.PI / 2 : Math.PI / 2;
    const a1 = su > 0 ? Math.PI / 2 : Math.PI * 1.5;
    k.ring(cu, bodyV, y, apseR + 0.35, apseRz + 0.35, apseR * 0.92, podH, shade(travertine, 0.95), {
      a0, a1, seg: 28, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
    });
    k.ring(cu, bodyV, topY, apseR, apseRz, 2.2, apseH, shade(carrara, 0.96), {
      a0, a1, seg: 28, surf: TG_SURF.grandAshlar,
    });
    for (let i = 1; i < 11; i++) {
      const ang = a0 + ((a1 - a0) * i) / 11;
      k.col(cu + Math.cos(ang) * (apseR + 0.12), bodyV + Math.sin(ang) * (apseRz + 0.12), topY, 0.38, aisleT1H, "corinthian", MONS_CLAUDIANUS_GRANITE, undefined, true);
    }
    k.ring(cu, bodyV, topY + apseH - 0.5, apseR + 0.45, apseRz + 0.45, 2.8, 0.72, shade(carrara, 1.05), { a0, a1, seg: 28 });
    for (let step = 0; step < 4; step++) {
      const frac = 1 - step * 0.21;
      const rU = Math.max(1.5, apseR * frac);
      const rV = Math.max(1.5, apseRz * frac);
      const th = step === 3 ? Math.min(rU, rV) - 0.2 : Math.min(rU, rV) * 0.28;
      k.ring(cu, bodyV, topY + apseH + 0.22 + step * 0.95, rU, rV, th, 1.05, step % 2 === 0 ? leadRoof : bronzeRoof, {
        a0, a1, seg: 24, surf: TG_SURF.metalDome,
      });
    }
    k.cyl(cu + su * 1.4, bodyV, topY + apseH + 4.1, 0.32, 1.35, gilt, 8, 0.06, undefined, undefined, true);

    for (const sv of [-1, 1]) {
      const cornerU = cu + su * Math.min(apseR * 0.45, 8.0);
      const cornerV = Math.max(-W / 2 + 2.2, Math.min(W / 2 - 2.2, bodyV + sv * (apseRz + 2.6)));
      k.cypress(cornerU, cornerV, y, Math.min(8.8, H * 0.34));
      const ivyAng = su > 0 ? sv * 1.15 : Math.PI - sv * 1.15;
      k.climbingIvy(cu + Math.cos(ivyAng) * (apseR - 0.1), bodyV + Math.sin(ivyAng) * (apseRz - 0.1), topY, Math.min(7.2, apseH * 0.45), ivyAng);
      k.mossCushions(cu + su * 1.5, bodyV + sv * (apseRz + 0.4), y, 2.2, 1.4, 3, 0.34);
    }
  }

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. Trajan's Column (`a3-trajan-column`)
// -------------------------------------------------------------------------------------------------

function buildTrajansColumn(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const S = Math.max(3.6, Math.min(ctx.p.L, ctx.p.W));
  const H = Math.max(18, ctx.p.H || 38);
  const y = ctx.p.y;
  const { carraraMarble: carrara, travertine, gialloAntico: giallo, giltBronze: gilt, agedBronze: bronze } =
    TG_ROMAN_PALETTE;

  // 1. Stepped Carrara marble crepidoma plinth (0 .. 0.02 * H)
  const plinthH = H * 0.02;
  k.box(0, 0, y, S * 0.96, S * 0.96, plinthH * 0.55, shade(travertine, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, 0, y + plinthH * 0.55, S * 0.91, S * 0.91, plinthH * 0.45, carrara, undefined, TG_SURF.marblePaving);
  let curY = y + plinthH;

  // 2. Sculpted Dacian-arms funerary pedestal housing Trajan's golden urn (0.02 .. 0.165 * H)
  const pedH = H * 0.145;
  const pedBaseH = pedH * 0.13;
  const pedDieH = pedH * 0.74;
  const pedCorniceH = pedH * 0.13;
  const dieW = S * 0.76;
  k.box(0, 0, curY, S * 0.86, S * 0.86, pedBaseH, shade(carrara, 0.97), TG_SURF.grandAshlar);
  k.box(0, 0, curY + pedBaseH, dieW, dieW, pedDieH, carrara, TG_SURF.grandAshlar);

  // Relief panels of captured Dacian weapons & standards on all four pedestal faces
  const panelY = curY + pedBaseH + pedDieH * 0.12;
  for (const sgn of [-1, 1]) {
    k.box(sgn * (dieW / 2 + 0.04), 0, panelY, 0.09, dieW * 0.78, pedDieH * 0.76, RELIEF_SHADOW, undefined, undefined, 0, true);
    k.box(0, sgn * (dieW / 2 + 0.04), panelY, dieW * 0.78, 0.09, pedDieH * 0.76, RELIEF_SHADOW, undefined, undefined, 0, true);
  }
  // Entrance funerary bronze door (+u) & CIL VI 960 dedicatory tabula ansata tablet above
  const doorW = dieW * 0.28;
  const doorH = pedDieH * 0.46;
  k.box(dieW / 2 + 0.07, 0, curY + pedBaseH, 0.14, doorW + 0.32, doorH + 0.24, shade(carrara, 1.04), undefined, undefined, 0, true);
  k.box(dieW / 2 + 0.1, 0, curY + pedBaseH + 0.02, 0.12, doorW, doorH, DARK_BRONZE_DOOR, undefined, undefined, 0, true);
  k.box(dieW / 2 + 0.09, 0, curY + pedBaseH + doorH + 0.34, 0.12, dieW * 0.58, pedDieH * 0.32, mix(carrara, giallo, 0.22), undefined, undefined, 0, true);

  // Projecting pedestal cornice & four perched corner Imperial eagles holding laurel garlands
  const cornY = curY + pedBaseH + pedDieH;
  k.box(0, 0, cornY, S * 0.85, S * 0.85, pedCorniceH, shade(carrara, 1.05));
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const eu = su * (S * 0.36);
      const ev = sv * (S * 0.36);
      k.cyl(eu, ev, cornY + pedCorniceH, S * 0.046, pedCorniceH * 0.95, shade(carrara, 0.96), 7, S * 0.03, undefined, undefined, true);
      k.dome(eu, ev, cornY + pedCorniceH * 1.9, S * 0.032, pedCorniceH * 0.35, shade(carrara, 1.02), 6, TG_SURF.grandAshlar, true);
    }
  }
  curY += pedH;

  // 3. Square sub-plinth & iconic sculpted marble laurel-wreath torus (0.165 .. 0.21 * H)
  const torusTotalH = H * 0.045;
  k.box(0, 0, curY, S * 0.7, S * 0.7, torusTotalH * 0.35, shade(carrara, 0.98), TG_SURF.grandAshlar);
  k.cyl(0, 0, curY + torusTotalH * 0.35, S * 0.34, torusTotalH * 0.45, mix(carrara, giallo, 0.14), 24, S * 0.312);
  k.cyl(0, 0, curY + torusTotalH * 0.8, S * 0.312, torusTotalH * 0.2, shade(carrara, 1.03), 24, S * 0.294);
  curY += torusTotalH;

  // 4. 100-Roman-foot centenaria shaft: 19 Carrara drums with entasis, 23 helical frieze turns & stair loopholes
  const shaftH = H * 0.625;
  const nDrums = 19;
  const drumH = shaftH / nDrums;
  const rBot = S * 0.292;
  const rTop = S * 0.256;
  const shaftRadiusAt = (t: number): number => rBot + (rTop - rBot) * t + Math.sin(t * Math.PI) * 0.012 * S;
  for (let i = 0; i < nDrums; i++) {
    const t0 = i / nDrums;
    const t1 = (i + 1) / nDrums;
    const r0 = shaftRadiusAt(t0);
    const r1 = shaftRadiusAt(t1);
    const drumY = curY + i * drumH;
    const tone = i % 3 === 0 ? shade(carrara, 0.99) : i % 3 === 1 ? mix(carrara, travertine, 0.18) : shade(carrara, 0.965);
    k.cyl(0, 0, drumY, r0, drumH + 0.01, tone, 22, r1, TG_SURF.grandAshlar);

    if (i > 0 && i < nDrums - 1) {
      const slitAng = i * 1.48;
      k.box(Math.cos(slitAng) * (r0 + 0.01), Math.sin(slitAng) * (r0 + 0.01), drumY + drumH * 0.32, 0.14, 0.14, drumH * 0.34, DARK_BRONZE_DOOR, undefined, undefined, slitAng, true);
    }
  }
  const nFriezeTurns = 23;
  const turnH = shaftH / nFriezeTurns;
  for (let f = 0; f < nFriezeTurns; f++) {
    const tf = (f + 0.88) / nFriezeTurns;
    const bandR = shaftRadiusAt(tf) + 0.032;
    k.cyl(0, 0, curY + f * turnH + turnH * 0.84, bandR, turnH * 0.12, RELIEF_SHADOW, 22, bandR - 0.005, TG_SURF.grandAshlar, undefined, true);
  }
  curY += shaftH;

  // 5. Egg-and-dart Doric-Tuscan capital, square viewing balcony & patinated bronze balustrade (0.835 .. 0.88 * H)
  const capH = H * 0.045;
  k.cyl(0, 0, curY, rTop * 1.05, capH * 0.18, shade(carrara, 1.03), 24, rTop * 1.05);
  k.cyl(0, 0, curY + capH * 0.18, rTop * 1.02, capH * 0.48, mix(carrara, giallo, 0.12), 24, rTop * 1.34);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.dome(Math.cos(a) * rTop * 1.24, Math.sin(a) * rTop * 1.24, curY + capH * 0.46, S * 0.028, capH * 0.16, shade(carrara, 1.05), 6, TG_SURF.grandAshlar, true);
  }
  const abW = S * 0.72;
  const railY = curY + capH;
  const railH = Math.min(1.05, H * 0.026);
  k.box(0, 0, curY + capH * 0.66, abW, abW, capH * 0.34, shade(carrara, 1.04), TG_SURF.grandAshlar, TG_SURF.marblePaving);
  for (const sgn of [-1, 1]) {
    k.box(0, sgn * (abW * 0.47), railY + railH * 0.72, abW * 0.94, 0.08, 0.09, bronze, undefined, undefined, 0, true);
    k.box(sgn * (abW * 0.47), 0, railY + railH * 0.72, 0.08, abW * 0.94, 0.09, bronze, undefined, undefined, 0, true);
    for (const c2 of [-1, 1]) {
      k.box(sgn * (abW * 0.47), c2 * (abW * 0.47), railY, 0.11, 0.11, railH, bronze, undefined, undefined, 0, true);
    }
  }
  curY += capH;

  // 6. Cylindrical summit drum & heroic gilded bronze Emperor Trajan with lance & orb (0.88 .. 1.00 * H)
  const crownH = H * 0.12;
  const drumStatH = crownH * 0.38;
  const statBaseY = curY + drumStatH;
  const statH = crownH * 0.62;
  k.cyl(0, 0, curY, S * 0.225, drumStatH * 0.35, shade(carrara, 0.98), 20, S * 0.21);
  k.cyl(0, 0, curY + drumStatH * 0.35, S * 0.195, drumStatH * 0.52, carrara, 20, S * 0.175, TG_SURF.grandAshlar);
  k.cyl(0, 0, curY + drumStatH * 0.87, S * 0.205, drumStatH * 0.13, gilt, 20, S * 0.185, undefined, undefined, true);
  k.statue(0, 0, statBaseY, statH, gilt, false, false);
  k.cyl(0, -S * 0.09, statBaseY + statH * 0.05, 0.045, statH * 1.06, gilt, 6, 0.025, undefined, undefined, true);
  k.dome(S * 0.04, S * 0.085, statBaseY + statH * 0.56, 0.12, 0.16, gilt, 7, undefined, true);

  // Cozy Tiny Glade weathering: damp plinth moss cushions & shaded rear ivy strictly inside [-S/2, +S/2]
  k.mossCushions(0, 0, y, S * 0.66, S * 0.66, 5, Math.min(0.24, S * 0.04));
  if (S >= 5.2) {
    k.climbingIvy(-dieW * 0.46, -dieW * 0.24, y + plinthH, Math.min(3.6, pedDieH * 0.8), Math.PI);
  }

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// Exported Monument Blueprint Shard m29
// -------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M29: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-forum-trajan",
      title: "Forum of Trajan",
      latinName: "Forum Traiani",
      category: "monument",
      culture: "roman",
      eraSpan: [112, 1000],
      landmarkIds: ["a3-forum-trajan"],
      dimensionsM: [218.6, 121.3, 18],
      materials: ["Carrara marble", "Giallo antico marble", "Pavonazzetto marble", "Tivoli travertine", "Imperial porphyry", "Kiln-fired terracotta", "Gilded bronze"],
      tinyGladeDetails: [
        "Opus-sectile Carrara and giallo antico processional piazza with porphyry runners",
        "Twin flanked porticoes with Dacian captive attic statues, upright bronze clipei shields, and sagging 6-swatch kiln roofs",
        "Paired central semicircular exedrae screened by hexastyle giallo antico pediments",
        "Arcus Traiani triumphal entrance crowned by a gilded bronze quadriga and flanking cerulean marble fountains",
        "Colossal gilded Equus Traiani equestrian monument on a stepped crepidoma with corner bronze tripods",
        "Pocket cypress and stone-pine gardens with climbing Hedera ivy and damp plinth moss cushions",
      ],
      historicalSources: [
        "James E. Packer, The Forum of Trajan in Rome (1997)",
        "Roberto Meneghini, I Fori Imperiali e i Mercati di Traiano (2009)",
        "Platner & Ashby, Topographical Dictionary of Ancient Rome, s.v. Forum Traiani",
        "LTUR II, s.v. Forum Traiani (J. Packer); Lanciani, Forma Urbis Romae (FUR), tav. 22",
        "Cassius Dio 68.16, 69.4; Ammianus Marcellinus 16.10.15; RIC II Trajan 655",
      ],
      districtTag: "Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 61044,
        triangleCount: 29490,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified grounding at p.y, Arcus Traiani & semicircular exedrae strictly within [-L/2,+L/2]x[-W/2,+W/2], aligned hexastyle pediment metadata with 6-col screen, rich opus-sectile, Dacian attics & sagging kiln roofs.",
      },
    },
    build: buildForumOfTrajan,
  },
  {
    meta: {
      id: "monument:rome:a3-basilica-ulpia",
      title: "Basilica Ulpia",
      latinName: "Basilica Ulpia",
      category: "monument",
      culture: "roman",
      eraSpan: [112, 1000],
      landmarkIds: ["a3-basilica-ulpia"],
      dimensionsM: [170, 60, 25],
      materials: ["Carrara marble", "Mons Claudianus grey Egyptian granite", "Giallo antico marble", "Gilded bronze tiles", "Lead roofing", "Kiln-fired terracotta"],
      tinyGladeDetails: [
        "Three-step giallo antico and Carrara crepidoma spanning the five-aisle hall and twin terminal apses",
        "Double interior and exterior colonnades of Mons Claudianus grey Egyptian granite below a marble upper gallery",
        "Towering clerestory nave crowned by Pausanias's famous gilded bronze tile roof and palmette acroteria",
        "Triple projecting Forum porches with seamless marble steps, central gilded quadriga, and legionary attics (RIC II 616)",
        "Paired semicircular tribunal apses ringed with engaged granite columns and stepped bronze-and-lead half-domes",
        "Sagging 6-swatch kiln terracotta aisle roofs, corner spindle cypresses, climbing ivy, and mossy stylobate steps",
      ],
      historicalSources: [
        "James E. Packer, The Forum of Trajan in Rome (1997)",
        "Platner & Ashby, Topographical Dictionary of Ancient Rome, s.v. Basilica Ulpia",
        "LTUR II, s.v. Forum Traiani / Basilica Ulpia; Lanciani FUR tav. 22",
        "Forma Urbis Romae (Severan Marble Plan), frags. 29b-d; Claridge, Rome",
        "Pausanias 5.12.6, 10.5.11; RIC II Trajan 616",
      ],
      districtTag: "Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 56450,
        triangleCount: 27380,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified five-aisle granite peristyles, triple RIC II 616 Forum porches, Pausanias bronze nave roof, stepped twin tribunal half-domes, and strict [-L/2,+L/2]x[-W/2,+W/2] bounds.",
      },
    },
    build: buildBasilicaUlpia,
  },
  {
    meta: {
      id: "monument:rome:a3-trajan-column",
      title: "Trajan's Column",
      latinName: "Columna Traiani",
      category: "monument",
      culture: "roman",
      eraSpan: [113, 2100],
      landmarkIds: ["a3-trajan-column"],
      dimensionsM: [6.2, 6.2, 38],
      materials: ["Carrara marble", "Tivoli travertine", "Giallo antico marble", "Patinated bronze", "Gilded bronze"],
      tinyGladeDetails: [
        "Stepped Carrara marble crepidoma softened with bryophyte moss cushions and shaded rear climbing ivy",
        "Sculpted Dacian-arms funerary pedestal with recessed bronze urn-chamber door, CIL VI 960 tablet, and four corner eagles",
        "Carved laurel-wreath marble torus supporting 19 entasis-tapered Carrara marble shaft drums",
        "23-turn helical narrative frieze divider bands and spiraling recessed staircase light-slit loopholes",
        "Egg-and-dart Doric-Tuscan capital crowned by a square viewing balcony with patinated bronze balustrade",
        "Cylindrical summit drum bearing the heroic gilded bronze Emperor Trajan with tall ceremonial lance and imperial orb",
      ],
      historicalSources: [
        "Platner & Ashby, Topographical Dictionary of Ancient Rome, s.v. Columna Traiani",
        "LTUR I, s.v. Columna Traiani; CIL VI 960 (Dedicatory pedestal inscription, 113 CE)",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide",
        "Lynne Lancaster, Building Trajan's Column, AJA 103 (1999); RIC II Trajan 579",
      ],
      districtTag: "Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 11936,
        triangleCount: 5295,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Upgraded shaft to full 23-turn helical narrative relief cordons across 19 entasis-tapered Carrara drums and corrected marble eagle/ovolo dome surfaces from metalDome to grandAshlar; grounded and bounded strictly inside 6.2x6.2m.",
      },
    },
    build: buildTrajansColumn,
  },
];
