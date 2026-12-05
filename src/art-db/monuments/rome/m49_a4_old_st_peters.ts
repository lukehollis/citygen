// Tiny Glade 3D Monument Shard M49 — Vatican & Borgo (Ager Vaticanus / Regio XIV)
// Bespoke blueprints: Old St Peter's Basilica, Mausoleum of Hadrian, Castel Sant'Angelo, Meta Romuli.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint } from "@/art-db/types";
import { FACADE, mix, shade } from "@/worlds/cities/engine/solids";

/** Emits a crisp run of Roman brick/travertine fortress merlons along `(u0,v0) -> (u1,v1)`. */
function addBattlements(
  k: TgCityKit,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  y: number,
  depth: number,
  color: string,
  spacing = 3.0
): void {
  const len = Math.hypot(u1 - u0, v1 - v0);
  if (len < 1.2) return;
  const count = Math.max(2, Math.floor(len / Math.max(1, spacing)));
  const ang = Math.atan2(v1 - v0, u1 - u0);
  const mw = Math.min(1.35, (len / count) * 0.56);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    k.box(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, y, mw, depth, 1.15, shade(color, 0.96 + (i % 3) * 0.025), TG_SURF.opusTestaceum, undefined, ang, true);
  }
}

export const MONUMENT_SHARD_M49: MonumentBlueprint[] = [
  // 1. OLD ST PETER'S BASILICA (333–1609 CE)
  {
    meta: {
      id: "monument:rome:a4-old-st-peters",
      title: "Old St Peter's Basilica",
      latinName: "Basilica Sancti Petri in Vaticano",
      category: "monument",
      culture: "roman",
      eraSpan: [333, 1609],
      landmarkIds: ["a4-old-st-peters"],
      dimensionsM: [120, 64, 32],
      materials: [
        "Opus testaceum Roman brick",
        "Travertine quoins and cornices",
        "Reused Imperial Corinthian spolia marble",
        "6-swatch kiln terracotta roof tiles",
        "Gilded bronze and mosaic east pediment",
      ],
      tinyGladeDetails: [
        "Constantinian five-aisled stepped basilican nave with upper clerestory arcades",
        "Continuous projecting western transept (bema) and semicircular brick apse",
        "Quadriporticus Paradise atrium with central bronze Pigna cantharus fountain",
        "Medieval brick campanile with twin belfry arcades and Papal Loggia balcony",
        "Sagging kiln-terracotta roofs with antefixes, cypresses, ivy, and moss cushions",
      ],
      historicalSources: [
        "Krautheimer, Corpus Basilicarum Christianarum Romae V (1977), pp. 165-279",
        "Krautheimer, Rome: Profile of a City, 312-1308 (1980)",
        "Liber Pontificalis, Vita Silvestri XXXIV.16-18 (Duchesne I, 176)",
        "Tiberio Alfarano, De Basilicae Vaticanae antiquissima et nova structura (1571/1590)",
        "Lanciani, Forma Urbis Romae (FUR), Tav. 14",
      ],
      districtTag: "Ager Vaticanus / Borgo",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 27384,
        triangleCount: 12724,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded clerestory, outer aisle, gatehouse, and campanile belfry with deep shadowed interior openings and marble bifora mullions; verified Constantinian 5-aisled T-plan, Paradise Pigna atrium, 120×64×32m bounds, y-grounding, and CBCR V / Alfarano / Lanciani FUR citations.",
      },
    },
    build(ctx) {
      const k = new TgCityKit(ctx.p, ctx.rng);
      const { L, W, H, y } = ctx.p;
      const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.55);
      const trav = TG_ROMAN_PALETTE.travertine;
      const marble = TG_ROMAN_PALETTE.carraraMarble;
      const roofBase = TG_ROMAN_PALETTE.kilnTiles[2];
      const baseH = Math.max(0.8, H * 0.045);
      const top = y + baseH;

      // Constantinian vaulted terracing platform + monumental east approach steps
      k.box(0, 0, y, L * 0.98, W * 0.96, baseH * 0.55, shade(trav, 0.94), TG_SURF.travertineAshlar);
      k.box(-L * 0.02, 0, y + baseH * 0.55, L * 0.91, W * 0.93, baseH * 0.45, trav, TG_SURF.grandAshlar, TG_SURF.marblePaving);
      const stairRun = L * 0.055;
      for (let i = 0; i < 5; i++) {
        const run = stairRun * (1 - i / 5);
        k.box(L * 0.435 + run / 2, 0, y, run, W * 0.48, (baseH * (i + 1)) / 5, shade(marble, 0.96 + i * 0.008), undefined, TG_SURF.marblePaving);
      }

      // Semicircular western apse (Memoria Apostoli) with brick pilasters & terracotta half-dome
      const apseR = Math.min(W * 0.14, L * 0.072);
      const apseU = -L * 0.412;
      const apseH = H * 0.56;
      k.cyl(apseU, 0, top, apseR, apseH, brick, 20, undefined, TG_SURF.opusTestaceum);
      k.cyl(apseU, 0, top + apseH - 0.55, apseR + 0.35, 0.55, trav, 20, undefined, TG_SURF.travertineAshlar);
      k.dome(apseU, 0, top + apseH, apseR + 0.25, apseR * 0.42, k.pickKilnTile(), 18, TG_SURF.terracottaRoof);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * 0.65 + (i / 4) * Math.PI * 0.7;
        k.box(apseU + Math.cos(a) * (apseR + 0.18), Math.sin(a) * (apseR + 0.18), top, 0.55, 0.55, apseH - 0.5, shade(trav, 0.95), TG_SURF.travertineAshlar, undefined, a, true);
      }

      // Continuous projecting western transept (bema), terminal exedrae & crossing cross
      const transL = L * 0.125;
      const transU = apseU + apseR * 0.35 + transL / 2;
      const transW = W * 0.84;
      const transH = H * 0.66;
      const transRoofH = Math.min(H * 0.2, transL * 0.38);
      k.quoinedWallBox(transU, 0, top, transL, transW, transH, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2 });
      k.saggingGableRoof(transU, 0, top + transH, transW - 0.8, transL, transRoofH, { roofColor: roofBase, gableWallColor: brick, turn: Math.PI / 2, eaveOverhang: 0.42, segments: 3, antefixes: true });
      for (const sv of [-1, 1]) {
        const exV = sv * (transW / 2 + W * 0.025);
        k.box(transU, exV, top, transL * 0.76, W * 0.05, transH * 0.62, shade(brick, 0.95), TG_SURF.opusTestaceum);
        k.hip(transU, exV, top + transH * 0.62, transL * 0.8, W * 0.055, transL * 0.14, k.pickKilnTile());
      }
      const crossY = top + transH + transRoofH - 0.15;
      k.cyl(transU, 0, crossY, 0.35, 0.6, trav, 8, 0.25, undefined, undefined, true);
      k.box(transU, 0, crossY + 0.55, 0.22, 0.22, 2.5, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
      k.box(transU, 0, crossY + 2.05, 0.2, 1.35, 0.22, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);

      // Five-aisled Constantinian basilican body (clerestory nave + stepped double side aisles)
      const transEast = transU + transL / 2;
      const naveEast = L * 0.14;
      const naveL = Math.max(12, naveEast - transEast);
      const naveU = (transEast + naveEast) / 2;
      const naveW = W * 0.28;
      const naveH = H * 0.71;
      k.quoinedWallBox(naveU, 0, top, naveL, naveW, naveH, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 3 });
      const clereH = Math.max(3.6, naveH * 0.31);
      const clereBays = Math.max(6, Math.round(naveL / 5.4));
      const clereAw = Math.min((naveL / Math.max(1, clereBays)) * 0.48, clereH * 0.56);
      const clereAh = Math.max(0.6, clereH - clereAw / 2 - 0.85);
      for (const sv of [-1, 1]) {
        k.box(naveU, sv * (naveW / 2 - 0.14), top + naveH - clereH - 0.25, naveL - 1.6, 0.24, clereH - 0.4, "#2d2429", undefined, undefined, 0, true);
        k.arcade(naveU, sv * (naveW / 2 - 0.3), top + naveH - clereH - 0.45, naveL - 1.2, 0.75, clereH, clereBays, clereAw, clereAh, shade(brick, 1.04), 0, TG_SURF.opusTestaceum);
      }
      k.saggingGableRoof(naveU, 0, top + naveH, naveL, naveW, H * 0.21, { roofColor: roofBase, gableWallColor: TG_ROMAN_PALETTE.limewashOchre, eaveOverhang: 0.46, segments: 4, antefixes: true });
      // Golden mosaic east clerestory front facing the Paradise atrium
      k.box(naveEast + 0.12, 0, top + naveH * 0.52, 0.32, naveW * 0.76, naveH * 0.42, TG_ROMAN_PALETTE.pompeianOchre, undefined, undefined, 0, true);
      k.box(naveEast + 0.2, 0, top + naveH * 0.62, 0.26, naveW * 0.52, naveH * 0.24, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);

      const innerW = W * 0.135;
      const outerW = W * 0.125;
      const innerH = naveH * 0.6;
      const outerH = naveH * 0.41;
      const aisleBays = Math.max(6, Math.round(naveL / 5.2));
      const aisleAw = Math.min((naveL / Math.max(1, aisleBays)) * 0.46, outerH * 0.34);
      for (const sv of [-1, 1]) {
        const iv = sv * (naveW / 2 + innerW / 2);
        k.box(naveU, iv, top, naveL * 0.99, innerW, innerH, shade(brick, 0.97), TG_SURF.opusTestaceum);
        k.box(naveU, iv, top + innerH - 0.35, naveL, innerW + 0.35, 0.35, trav, TG_SURF.travertineAshlar);
        k.saggingGableRoof(naveU, iv, top + innerH, naveL * 0.99, innerW, innerW * 0.22, { roofColor: k.pickKilnTile(), gableWallColor: brick, eaveOverhang: 0.3, segments: 3 });

        const ov = sv * (naveW / 2 + innerW + outerW / 2);
        k.box(naveU, ov, top, naveL * 0.98, outerW, outerH, shade(brick, 0.94), TG_SURF.opusTestaceum);
        k.box(naveU, sv * (naveW / 2 + innerW + outerW - 0.14), top + outerH * 0.36, naveL * 0.9, 0.22, outerH * 0.5, "#2d2429", undefined, undefined, 0, true);
        k.arcade(naveU, sv * (naveW / 2 + innerW + outerW - 0.3), top + outerH * 0.34, naveL * 0.94, 0.7, outerH * 0.56, aisleBays, aisleAw, Math.max(0.5, outerH * 0.56 - aisleAw / 2 - 0.65), shade(brick, 0.98), 0, TG_SURF.opusTestaceum);
        k.saggingGableRoof(naveU, ov, top + outerH, naveL * 0.98, outerW, outerW * 0.22, { roofColor: k.pickKilnTile(), gableWallColor: shade(brick, 0.94), eaveOverhang: 0.3, segments: 3 });
      }

      // East narthex portico fronted by reused Corinthian spolia columns
      const narthexD = L * 0.055;
      const narthexEast = naveEast + narthexD;
      const narthexW = W * 0.78;
      const narthexH = naveH * 0.38;
      k.box(naveEast + narthexD / 2, 0, top + narthexH - 0.85, narthexD + 0.4, narthexW, 0.85, trav, TG_SURF.grandAshlar);
      k.colRow(narthexEast - 0.45, -narthexW / 2 + 1.4, narthexEast - 0.45, narthexW / 2 - 1.4, 10, top, narthexH - 0.85, 0.46, "corinthian", marble, TG_ROMAN_PALETTE.gialloAntico);
      k.saggingGableRoof(naveEast + narthexD / 2, 0, top + narthexH, narthexW, narthexD, narthexD * 0.28, { roofColor: k.pickKilnTile(), gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.3, segments: 3 });

      // Quadriporticus Paradise atrium + Bronze Pigna Cantharus + East Gatehouse & Campanile
      const atriumEast = L * 0.43;
      const atriumL = Math.max(10, atriumEast - narthexEast);
      const atriumU = (narthexEast + atriumEast) / 2;
      const atriumW = W * 0.78;
      const clD = Math.min(4.8, W * 0.08);
      const clH = narthexH * 0.76;
      k.box(atriumU, 0, top, atriumL - 1.5, atriumW - 1.5, 0.22, marble, undefined, TG_SURF.opusSectileSquare);
      for (const sv of [-1, 1]) {
        const cv = sv * (atriumW / 2 - clD / 2);
        k.box(atriumU, sv * (atriumW / 2 - 0.45), top, atriumL, 0.9, clH, brick, TG_SURF.opusTestaceum);
        k.colRow(narthexEast + 1.5, sv * (atriumW / 2 - clD + 0.55), atriumEast - clD - 0.8, sv * (atriumW / 2 - clD + 0.55), Math.max(4, Math.round(atriumL / 3.8)), top, clH - 0.65, 0.34, "ionic", marble);
        k.box(atriumU, cv, top + clH - 0.65, atriumL, clD, 0.65, trav, TG_SURF.travertineAshlar);
        k.saggingGableRoof(atriumU, cv, top + clH, atriumL, clD, clD * 0.26, { roofColor: k.pickKilnTile(), gableWallColor: brick, eaveOverhang: 0.26, segments: 2 });
      }
      // East gatehouse (Santa Maria in Turri) + Papal Loggia of Blessings
      const gateU = atriumEast - clD / 2;
      const gateH = clH * 1.48;
      k.box(gateU, 0, top, clD, atriumW, gateH, brick, makeFacadeSurf(FACADE.townhouse, gateH / 2, top, 4.2, true));
      k.box(atriumEast - 0.08, 0, top + 0.05, 0.24, atriumW * 0.52, clH * 0.84, "#2c2328", undefined, undefined, 0, true);
      k.arcade(atriumEast - 0.2, 0, top, atriumW * 0.56, 1.1, clH * 0.92, 3, Math.min(atriumW * 0.13, clH * 0.52), Math.max(0.8, clH * 0.45), trav, Math.PI / 2, TG_SURF.grandAshlar);
      k.maenianum(atriumEast + 0.55, 0, top + clH * 0.96, atriumW * 0.24, 1.35, -Math.PI / 2);
      k.saggingGableRoof(gateU, 0, top + gateH, atriumW, clD + 0.4, clD * 0.34, { roofColor: roofBase, gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.32, segments: 3 });

      // Central bronze Pigna (pinecone) Cantharus baldachin fountain
      const pignaR = Math.min(4.2, atriumL * 0.16, atriumW * 0.09);
      k.cyl(atriumU, 0, top + 0.22, pignaR * 1.15, 0.85, trav, 8, undefined, TG_SURF.travertineAshlar);
      k.cyl(atriumU, 0, top + 0.32, pignaR * 0.92, 0.72, TG_ROMAN_PALETTE.ceruleanWater, 8);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        k.col(atriumU + Math.cos(a) * pignaR * 0.88, Math.sin(a) * pignaR * 0.88, top + 1.05, 0.22, pignaR * 1.15, "corinthian", TG_ROMAN_PALETTE.porphyry, undefined, false);
      }
      k.bellConicalRoof(atriumU, 0, top + 1.05 + pignaR * 1.15, pignaR * 1.02, pignaR * 0.72, TG_ROMAN_PALETTE.agedBronze, TG_SURF.metalDome, 8, TG_ROMAN_PALETTE.giltBronze);
      k.dome(atriumU, 0, top + 1.05, pignaR * 0.34, pignaR * 0.65, TG_ROMAN_PALETTE.giltBronze, 10, TG_SURF.metalDome, true);

      // Medieval Romanesque brick campanile on the NE atrium corner
      const campW = Math.min(8.2, W * 0.13);
      const campH = H * 1.06;
      const campU = atriumEast - campW * 0.55;
      const campV = -(atriumW / 2 - campW * 0.45);
      k.quoinedWallBox(campU, campV, top, campW, campW, campH * 0.66, { wallColor: mix(brick, TG_ROMAN_PALETTE.opusBrickDark, 0.25), quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 3 });
      const belfryY = top + campH * 0.66;
      const belfryTierH = campH * 0.14;
      for (let tier = 0; tier < 2; tier++) {
        const ty = belfryY + tier * belfryTierH;
        const bw = campW * 0.92;
        const aw = Math.min(bw * 0.26, belfryTierH * 0.5);
        const ah = Math.max(0.5, belfryTierH - aw / 2 - 0.65);
        k.box(campU, campV, ty, campW * 0.82, campW * 0.82, belfryTierH, "#2c2326");
        for (const sv of [-1, 1]) {
          k.arcade(campU, campV + sv * (campW * 0.45), ty, bw, 0.55, belfryTierH, 2, aw, ah, brick, 0, TG_SURF.opusTestaceum);
          k.col(campU, campV + sv * (campW * 0.48), ty + 0.12, 0.15, ah + 0.18, "plain", marble, undefined, true);
          k.arcade(campU + sv * (campW * 0.45), campV, ty, bw, 0.55, belfryTierH, 2, aw, ah, brick, Math.PI / 2, TG_SURF.opusTestaceum);
          k.col(campU + sv * (campW * 0.48), campV, ty + 0.12, 0.15, ah + 0.18, "plain", marble, undefined, true);
        }
        k.box(campU, campV, ty + belfryTierH - 0.28, campW + 0.45, campW + 0.45, 0.3, trav, TG_SURF.travertineAshlar);
      }
      k.pyr(campU, campV, belfryY + belfryTierH * 2, campW + 0.7, campW + 0.7, campH * 0.14, k.pickKilnTile(), TG_SURF.terracottaRoof);
      k.cyl(campU, campV, belfryY + belfryTierH * 2 + campH * 0.14, 0.16, 1.8, TG_ROMAN_PALETTE.giltBronze, 6, 0.04, undefined, undefined, true);

      // Tiny Glade Mediterranean cypresses, climbing ivy & bryophyte moss cushions
      for (const su of [-1, 1]) {
        for (const sv of [-1, 1]) {
          k.cypress(atriumU + su * (atriumL * 0.28), sv * (atriumW * 0.28), top + 0.22, Math.min(8.5, H * 0.26));
        }
      }
      for (const sv of [-1, 1]) k.cypress(apseU - apseR * 0.2, sv * (apseR + 4.5), top, Math.min(9.2, H * 0.28));
      k.climbingIvy(apseU - apseR * 0.85, -apseR * 0.55, top + 0.5, apseH * 0.48, -Math.PI * 0.72);
      k.climbingIvy(campU - campW * 0.52, campV, top + 0.6, campH * 0.34, Math.PI);
      k.mossCushions(atriumU, 0, top + 1.08, pignaR * 1.4, pignaR * 1.4, 5, 0.36);
      k.mossCushions(naveU, -(naveW / 2 + innerW + outerW + 0.2), top + 0.1, naveL * 0.55, 0.6, 5, 0.44);

      return k.out;
    },
  },

  // 2. MAUSOLEUM OF HADRIAN (139–590 CE)
  {
    meta: {
      id: "monument:rome:a4-mausoleum-hadrian",
      title: "Mausoleum of Hadrian",
      latinName: "Moles Hadriani (Sepulcrum Hadriani)",
      category: "monument",
      culture: "roman",
      eraSpan: [139, 590],
      landmarkIds: ["a4-mausoleum-hadrian"],
      dimensionsM: [64, 64, 45],
      materials: [
        "Parian and Carrara marble revetment",
        "Travertine crepidoma and entablatures",
        "Cast bronze equestrian corner groups",
        "Gilded bronze solar quadriga of Hadrian",
        "Sacred tumulus earth, cypresses, and stone pines",
      ],
      tinyGladeDetails: [
        "Square marble-revetted podium with engaged Corinthian pilasters and bucrania frieze",
        "Four corner bronze equestrian groups (equi aenei) atop carved marble pedestals",
        "Peripteral Corinthian rotunda drum crowned with Procopius's marble statuary ring",
        "Terraced hanging tumulus garden planted with spindle cypresses and stone pines",
        "Stepped marble tholos cupola topped with a gilded bronze triumphal quadriga",
      ],
      historicalSources: [
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), pp. 336-338",
        "Historia Augusta, Vita Hadriani 19.11 & Vita Antonini Pii 5.1",
        "Procopius, De Bello Gothico I.22.12-25 (Parian marble facing & rooftop statues)",
        "LTUR III (1996), pp. 222-225, s.v. Mausoleum Hadriani",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 410-415",
      ],
      districtTag: "Ager Vaticanus / Pons Aelius",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 29615,
        triangleCount: 13799,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed river-portal classical pediment orientation (turn=0 so triangular tympanum faces +u toward Pons Aelius); verified 64×64×45m bounds, y-grounding, Parian marble drum, cypress/pine tumulus, summit quadriga, and Procopius / Platner-Ashby / LTUR citations.",
      },
    },
    build(ctx) {
      const k = new TgCityKit(ctx.p, ctx.rng);
      const { L, W, H, y } = ctx.p;
      const S = Math.min(L, W);
      const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.65);
      const trav = TG_ROMAN_PALETTE.travertine;
      const plinthH = Math.max(0.85, H * 0.028);
      const podW = S * 0.89;
      const podH = H * 0.225;
      const podTop = y + plinthH + podH;

      // Stepped marble crepidoma plinth + bronze precinct bollards
      k.box(0, 0, y, S * 0.96, S * 0.96, plinthH * 0.55, shade(trav, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
      k.box(0, 0, y + plinthH * 0.55, S * 0.93, S * 0.93, plinthH * 0.45, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
      for (let i = -3; i <= 3; i++) {
        const off = (i / 3) * (S * 0.465);
        for (const sgn of [-1, 1]) {
          k.cyl(sgn * S * 0.465, off, y + plinthH * 0.55, 0.24, 1.2, TG_ROMAN_PALETTE.agedBronze, 6, 0.18, undefined, undefined, true);
          if (Math.abs(i) < 3) k.cyl(off, sgn * S * 0.465, y + plinthH * 0.55, 0.24, 1.2, TG_ROMAN_PALETTE.agedBronze, 6, 0.18, undefined, undefined, true);
        }
      }

      // Square Parian-marble podium (Basis Quadrata), engaged pilasters, river portal & equestrian corners
      k.box(0, 0, y + plinthH, podW, podW, podH * 0.86, marble, TG_SURF.grandAshlar);
      k.box(0, 0, y + plinthH + podH * 0.82, podW + 0.5, podW + 0.5, podH * 0.09, shade(marble, 0.92), TG_SURF.travertineAshlar);
      k.box(0, 0, y + plinthH + podH * 0.91, podW + 1.3, podW + 1.3, podH * 0.09, shade(marble, 1.04), TG_SURF.grandAshlar, TG_SURF.marblePaving);
      for (const sgn of [-1, 1]) {
        const edge = sgn * (podW / 2 + 0.22);
        k.colRow(-podW * 0.44, edge, podW * 0.44, edge, 7, y + plinthH, podH * 0.84, 0.36, "corinthian", shade(marble, 1.02));
        k.colRow(edge, -podW * 0.44, edge, podW * 0.44, 7, y + plinthH, podH * 0.84, 0.36, "corinthian", shade(marble, 1.02));
        k.box(0, sgn * (podW / 2 + 0.14), y + plinthH + podH * 0.45, podW * 0.28, 0.24, podH * 0.22, TG_ROMAN_PALETTE.gialloAntico, undefined, undefined, 0, true);
      }
      const doorW = Math.min(5.2, S * 0.09);
      const doorH = podH * 0.58;
      k.box(podW / 2 + 0.42, 0, y + plinthH, 0.85, doorW + 2.2, doorH + 1.35, shade(marble, 1.03), TG_SURF.grandAshlar);
      k.box(podW / 2 + 0.68, 0, y + plinthH + 0.15, 0.42, doorW, doorH, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
      k.gable(podW / 2 + 0.56, 0, y + plinthH + doorH + 1.3, 1.5, doorW + 2.6, 1.55, marble, TG_SURF.grandAshlar, shade(marble, 0.95), 0);
      for (let i = 0; i < 4; i++) {
        k.box(podW / 2 + S * (0.015 + i * 0.008), 0, y, S * 0.009, doorW + 2.4, plinthH * (1 - i * 0.22), shade(marble, 0.97), undefined, TG_SURF.marblePaving);
      }
      for (const su of [-1, 1]) {
        for (const sv of [-1, 1]) {
          k.statue(su * podW * 0.44, sv * podW * 0.44, podTop, Math.max(3.5, H * 0.095), TG_ROMAN_PALETTE.agedBronze, true, true);
        }
      }

      // Great Parian-marble rotunda drum + peripteral Corinthian arcade + Procopius statuary ring
      const drumR = S * 0.375;
      const drumH = H * 0.355;
      const drumTop = podTop + drumH;
      k.cyl(0, 0, podTop, drumR + 0.85, 1.25, shade(marble, 0.96), 36, drumR + 0.35, TG_SURF.grandAshlar);
      k.cyl(0, 0, podTop + 1.25, drumR, drumH - 2.25, marble, 36, undefined, TG_SURF.grandAshlar);
      k.ellipseArcadeTier(0, 0, podTop + 1.25, drumR + 0.3, drumR + 0.3, drumH - 2.25, 24, 1.15, shade(marble, 1.02), { archW: 0.52, archH: 0.5, order: "corinthian", colColor: marble, surf: TG_SURF.grandAshlar });
      k.ring(0, 0, drumTop - 1.05, drumR + 1.05, drumR + 1.05, 1.75, 1.05, shade(marble, 1.05), { seg: 36, surf: TG_SURF.grandAshlar, top: TG_SURF.marblePaving });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        k.statue(Math.cos(a) * (drumR + 0.25), Math.sin(a) * (drumR + 0.25), drumTop, Math.max(2.5, H * 0.066), i % 4 === 0 ? TG_ROMAN_PALETTE.giltBronze : marble, false, false);
      }

      // Terraced hanging tumulus garden planted with spindle cypresses & umbrella stone pines
      const moundH = H * 0.155;
      const moundTop = drumTop + moundH;
      // Internal concrete core drum supporting the upper tumulus tiers & summit tholos
      k.cyl(0, 0, drumTop, drumR * 0.86, moundH + 0.1, shade(trav, 0.9), 24, drumR * 0.36, TG_SURF.opusTestaceum);
      for (let t = 0; t < 3; t++) {
        const rBot = drumR * (0.94 - (t / 3) * 0.56);
        const rTop = drumR * (0.94 - ((t + 1) / 3) * 0.56);
        const ty = drumTop + (t / 3) * moundH;
        const th = moundH / 3;
        k.cyl(0, 0, ty, rBot, th * 0.32, trav, 28, rBot * 0.98, TG_SURF.travertineAshlar);
        k.cyl(0, 0, ty + th * 0.28, rBot * 0.97, th * 0.78, t % 2 === 0 ? "#5a7c34" : "#67883c", 28, rTop, TG_SURF.shrubFoliage);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.15;
        const cr = drumR * (i % 2 === 0 ? 0.74 : 0.58);
        k.cypress(Math.cos(a) * cr, Math.sin(a) * cr, drumTop + (i % 2 === 0 ? moundH * 0.24 : moundH * 0.52), H * 0.16);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        k.stonePine(Math.cos(a) * drumR * 0.66, Math.sin(a) * drumR * 0.66, drumTop + moundH * 0.34, H * 0.195);
      }

      // Summit marble tholos cupola belvedere + gilded bronze triumphal quadriga of Hadrian
      const tholosR = drumR * 0.32;
      const tholosH = H * 0.082;
      k.cyl(0, 0, moundTop - 0.3, tholosR * 1.12, 0.85, trav, 24, undefined, TG_SURF.grandAshlar);
      k.cyl(0, 0, moundTop + 0.55, tholosR * 0.82, tholosH, marble, 24, undefined, TG_SURF.grandAshlar);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        k.col(Math.cos(a) * tholosR, Math.sin(a) * tholosR, moundTop + 0.55, 0.26, tholosH, "corinthian", marble);
      }
      k.steppedDome(0, 0, moundTop + 0.55 + tholosH, tholosR * 1.04, H * 0.062, { stepCount: 3, domeColor: marble, stepColor: shade(trav, 1.02), seg: 24 });
      k.quadriga(0, 0, moundTop + 0.55 + tholosH + H * 0.048, Math.min(4.6, S * 0.072), 0, TG_ROMAN_PALETTE.giltBronze);

      // Cozy Tiny Glade ivy & bryophyte moss cushions
      k.climbingIvy(-podW / 2 - 0.1, -podW * 0.22, y + plinthH + 0.4, podH * 0.62, Math.PI);
      k.climbingIvy(podW * 0.2, -podW / 2 - 0.1, y + plinthH + 0.4, podH * 0.55, -Math.PI / 2);
      k.mossCushions(0, -podW * 0.44, podTop + 0.05, podW * 0.5, 1.4, 5, 0.45);
      k.mossCushions(-podW * 0.44, 0, podTop + 0.05, 1.4, podW * 0.5, 4, 0.42);

      return k.out;
    },
  },

  // 3. CASTEL SANT'ANGELO (590–2100 CE)
  {
    meta: {
      id: "monument:rome:a4-castel-santangelo",
      title: "Castel Sant'Angelo",
      latinName: "Castellum Sancti Angeli (Arx Hadriani)",
      category: "monument",
      culture: "renaissance",
      eraSpan: [590, 2100],
      landmarkIds: ["a4-castel-santangelo"],
      dimensionsM: [125.5, 120.1, 48],
      materials: [
        "Weathered Roman opus testaceum brick core",
        "Travertine bastions, cordons, and Renaissance loggias",
        "Warm ochre limewash Papal apartments",
        "6-swatch kiln terracotta tiled roofs",
        "Verdigris and gilded bronze Archangel Michael",
      ],
      tinyGladeDetails: [
        "Four Sangallo corner Evangelist bastions with conical-roofed sentry bartizans",
        "Elevated Passetto di Borgo brick escape viaduct on the western flank",
        "Stripped Hadrianic brick drum crowned by the machicolated Giretto corbel gallery",
        "Bramante's Loggia of Julius II and Renaissance Papal Apartments around Cortile dell'Angelo",
        "Summit Terrazza dell'Angelo with winged bronze Archangel Michael sheathing his sword",
      ],
      historicalSources: [
        "Krautheimer, Rome: Profile of a City, 312-1308 (1980), pp. 262-265",
        "Liber Pontificalis, Vita Gregorii Magni LXVI (Plague of 590 apparition)",
        "Antonio & Giuliano da Sangallo, Pentagonal Bastion Fortifications (1492-1545)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 410-415",
        "Lanciani, Forma Urbis Romae (FUR), Tav. 14",
      ],
      districtTag: "Borgo / Ponte Sant'Angelo",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 24997,
        triangleCount: 11539,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed asymmetric merlon battlement alignment on the -v and -u Sangallo curtain ramparts; verified 125.5×120.1×48m bounds, Passetto di Borgo, 4 Evangelist bastions with bartizans, Giretto gallery, Papal apartments, bronze Archangel Michael, and citations.",
      },
    },
    build(ctx) {
      const k = new TgCityKit(ctx.p, ctx.rng);
      const { L, W, H, y } = ctx.p;
      const S = Math.min(L, W);
      const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.55);
      const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
      const trav = TG_ROMAN_PALETTE.travertine;
      const lime = TG_ROMAN_PALETTE.limewashOchre;
      const roofBase = TG_ROMAN_PALETTE.kilnTiles[2];
      const glacisH = 0.6;
      const curtH = H * 0.22;
      const curtY = y + glacisH;

      // Outer cobble glacis & sunlit green defensive bailey garden
      k.box(0, 0, y, L * 0.96, W * 0.96, glacisH, TG_ROMAN_PALETTE.peperino, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
      k.gardenBed(0, 0, curtY, L * 0.74, W * 0.74, { earthHeight: 0.18, density: 0.6 });

      // Four battered Sangallo brick curtain ramparts + battlements + corner Evangelist bastions
      const cU = L * 0.37;
      const cV = W * 0.37;
      const cT = Math.min(5.2, S * 0.045);
      for (const sv of [-1, 1]) {
        k.frustum(0, sv * cV, curtY, L * 0.72, cT * 1.28, curtH, L * 0.705, cT, brick, TG_SURF.opusTestaceum);
        k.box(0, sv * cV, curtY + curtH - 0.5, L * 0.72 + 0.4, cT + 0.5, 0.5, trav, TG_SURF.travertineAshlar);
        addBattlements(k, -L * 0.32, sv * (cV + cT * 0.3), L * 0.32, sv * (cV + cT * 0.3), curtY + curtH, 0.85, brick, 3.2);
      }
      for (const su of [-1, 1]) {
        k.frustum(su * cU, 0, curtY, cT * 1.28, W * 0.72, curtH, cT, W * 0.705, brick, TG_SURF.opusTestaceum);
        k.box(su * cU, 0, curtY + curtH - 0.5, cT + 0.5, W * 0.72 + 0.4, 0.5, trav, TG_SURF.travertineAshlar);
        addBattlements(k, su * (cU + cT * 0.3), -W * 0.32, su * (cU + cT * 0.3), W * 0.32, curtY + curtH, 0.85, brick, 3.2);
      }
      const bastR = S * 0.08;
      for (const su of [-1, 1]) {
        for (const sv of [-1, 1]) {
          const bu = su * L * 0.392;
          const bv = sv * W * 0.392;
          k.cyl(bu, bv, curtY, bastR, curtH * 1.06, shade(brick, 0.96), 8, bastR * 0.88, TG_SURF.opusTestaceum);
          k.cyl(bu, bv, curtY + curtH * 1.02, bastR * 0.93, 0.55, trav, 8, undefined, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
          k.ring(bu, bv, curtY + curtH * 1.07, bastR * 0.88, bastR * 0.88, 1.2, 1.15, brick, { seg: 8, surf: TG_SURF.opusTestaceum });
          const tu = bu + su * bastR * 0.62;
          const tv = bv + sv * bastR * 0.62;
          k.cyl(tu, tv, curtY + curtH * 0.88, 1.35, 3.2, trav, 10, 1.25, TG_SURF.travertineAshlar, undefined, true);
          k.bellConicalRoof(tu, tv, curtY + curtH * 0.88 + 3.2, 1.55, 2.3, k.pickKilnTile(), TG_SURF.terracottaRoof, 10);
        }
      }

      // Bridge-facing Gatehouse (Torrione di Alessandro VI) + western Passetto di Borgo escape viaduct
      const gateW = Math.min(15, W * 0.14);
      const gateH = curtH * 1.28;
      k.arcade(cU + 1.2, 0, curtY, gateW, 3.6, gateH, 1, gateW * 0.34, Math.max(2.0, gateH * 0.44), trav, Math.PI / 2, TG_SURF.rusticAshlar);
      for (const sv of [-1, 1]) {
        k.cyl(cU + 1.6, sv * (gateW * 0.48), curtY, 2.6, gateH * 1.06, brickDark, 12, 2.45, TG_SURF.opusTestaceum);
        k.bellConicalRoof(cU + 1.6, sv * (gateW * 0.48), curtY + gateH * 1.06, 2.75, 3.1, k.pickKilnTile(), TG_SURF.terracottaRoof, 12);
      }
      k.box(cU + 3.05, 0, curtY + gateH * 0.76, 0.3, 2.2, 2.6, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);

      const passLen = L * 0.1;
      const passU = -cU - passLen / 2;
      const passV = -W * 0.12;
      const passH = curtH * 1.04;
      k.arcade(passU, passV, curtY, passLen, 3.6, passH * 0.72, 2, passLen * 0.28, Math.max(1.5, passH * 0.34), brick, 0, TG_SURF.opusTestaceum);
      k.box(passU, passV, curtY + passH * 0.72, passLen, 4.0, passH * 0.32, shade(brick, 0.95), TG_SURF.opusTestaceum);
      k.saggingGableRoof(passU, passV, curtY + passH * 1.04, passLen, 4.1, 1.5, { roofColor: k.pickKilnTile(), gableWallColor: brick, eaveOverhang: 0.28, segments: 2 });

      // Stripped Hadrianic square brick podium + colossal cylindrical drum + loggias & Giretto gallery
      const podW = S * 0.54;
      const podH = H * 0.265;
      const podTop = curtY + podH;
      k.quoinedWallBox(0, 0, curtY, podW, podW, podH, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2 });
      k.box(0, 0, podTop - 0.6, podW + 0.9, podW + 0.9, 0.65, trav, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);

      const drumR = S * 0.252;
      const drumH = H * 0.35;
      const drumTop = podTop + drumH;
      k.cyl(0, 0, podTop, drumR + 0.6, 1.4, trav, 36, drumR, TG_SURF.travertineAshlar);
      k.cyl(0, 0, podTop + 1.4, drumR, drumH - 5.4, mix(brick, brickDark, 0.22), 36, undefined, TG_SURF.opusTestaceum);
      k.ring(0, 0, podTop + drumH * 0.48, drumR + 0.35, drumR + 0.35, 0.75, 0.65, trav, { seg: 36, surf: TG_SURF.travertineAshlar });
      const logW = Math.min(13.5, drumR * 0.45);
      const logH = drumH * 0.3;
      const logY = podTop + drumH * 0.5;
      for (const su of [-1, 1]) {
        k.arcade(su * (drumR - 0.5), 0, logY, logW, 2.2, logH, 3, Math.min(logW * 0.22, logH * 0.48), Math.max(1.2, logH * 0.44), trav, Math.PI / 2, TG_SURF.grandAshlar);
        k.saggingGableRoof(su * (drumR - 0.4), 0, logY + logH, logW + 0.6, 2.5, 1.3, { roofColor: roofBase, gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.25, segments: 2 });
      }
      const girettoH = 4.2;
      k.ellipseArcadeTier(0, 0, drumTop - girettoH, drumR + 0.65, drumR + 0.65, girettoH, 32, 1.3, brick, { archW: 0.44, archH: 0.34, surf: TG_SURF.opusTestaceum });
      k.ring(0, 0, drumTop - 0.25, drumR + 1.4, drumR + 1.4, 2.6, 0.85, k.pickKilnTile(), { seg: 36, surf: TG_SURF.terracottaRoof });

      // Papal Renaissance Apartments around Cortile dell'Angelo + Terrazza & Bronze Archangel Michael
      const aptH = H * 0.185;
      const aptTop = drumTop + aptH;
      const aptSpan = drumR * 1.18;
      const wingD = drumR * 0.34;
      k.box(0, 0, drumTop, aptSpan * 0.9, aptSpan * 0.9, 0.45, trav, undefined, TG_SURF.marblePaving);
      for (const su of [-1, 1]) {
        const wu = su * (aptSpan * 0.34);
        k.quoinedWallBox(wu, 0, drumTop, wingD, aptSpan, aptH, { wallColor: lime, quoinColor: trav, surf: makeFacadeSurf(FACADE.townhouse, aptH / 2, drumTop, 3.6, true), floors: 2 });
        k.saggingGableRoof(wu, 0, aptTop, aptSpan, wingD, wingD * 0.26, { roofColor: k.pickKilnTile(), gableWallColor: lime, turn: Math.PI / 2, eaveOverhang: 0.36, segments: 3, antefixes: true });
      }
      for (const sv of [-1, 1]) {
        const wv = sv * (aptSpan * 0.38);
        k.quoinedWallBox(0, wv, drumTop, aptSpan * 0.42, wingD * 0.85, aptH * 0.88, { wallColor: TG_ROMAN_PALETTE.limewashCream, quoinColor: trav, surf: makeFacadeSurf(FACADE.townhouse, aptH * 0.44, drumTop, 3.4, true), floors: 2 });
        k.saggingGableRoof(0, wv, drumTop + aptH * 0.88, aptSpan * 0.42, wingD * 0.85, wingD * 0.22, { roofColor: k.pickKilnTile(), gableWallColor: TG_ROMAN_PALETTE.limewashCream, eaveOverhang: 0.28, segments: 2 });
      }
      k.maenianum(aptSpan * 0.34 + wingD / 2 + 0.55, 0, drumTop + aptH * 0.48, 6.2, 1.3, -Math.PI / 2);

      const terW = drumR * 0.58;
      const terH = H * 0.055;
      const terTop = aptTop + terH;
      k.box(0, 0, aptTop - 0.5, terW, terW, terH + 0.5, trav, TG_SURF.grandAshlar, TG_SURF.marblePaving);
      k.arcade(-terW * 0.38, terW * 0.36, terTop, 3.2, 0.7, 3.2, 1, 1.3, 1.35, trav, 0, TG_SURF.travertineAshlar, true);
      k.cyl(-terW * 0.38, terW * 0.36, terTop + 1.5, 0.42, 0.75, TG_ROMAN_PALETTE.agedBronze, 8, 0.2, undefined, undefined, true);
      const pedH = H * 0.03;
      k.box(0, 0, terTop, 3.4, 3.4, pedH, shade(trav, 1.03), TG_SURF.grandAshlar, undefined, 0, true);
      const angY = terTop + pedH;
      const angH = Math.max(3.6, H * 0.095);
      const bronze = TG_ROMAN_PALETTE.verdigris;
      k.cyl(0, 0, angY, angH * 0.16, angH * 0.66, bronze, 8, angH * 0.11, undefined, undefined, true);
      k.dome(0, 0, angY + angH * 0.66, angH * 0.09, angH * 0.16, bronze, 8, undefined, true);
      for (const sv of [-1, 1]) {
        k.box(-angH * 0.16, sv * angH * 0.34, angY + angH * 0.42, angH * 0.16, angH * 0.56, angH * 0.46, shade(bronze, 0.92), undefined, undefined, sv * 0.38, true);
      }
      k.box(angH * 0.18, angH * 0.08, angY + angH * 0.52, angH * 0.07, angH * 0.07, angH * 0.52, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0.25, true);

      // Tiny Glade bailey pines, cypresses, climbing ivy & moss cushions
      for (const su of [-1, 1]) {
        for (const sv of [-1, 1]) {
          k.stonePine(su * L * 0.3, sv * W * 0.3, curtY + 0.24, Math.min(11.5, H * 0.24));
          k.cypress(su * L * 0.33, sv * W * 0.18, curtY + 0.24, Math.min(9.0, H * 0.19));
        }
      }
      k.climbingIvy(-drumR - 0.1, drumR * 0.18, podTop + 0.8, drumH * 0.46, Math.PI);
      k.climbingIvy(passU, passV - 2.05, curtY + 0.5, passH * 0.64, -Math.PI / 2);
      k.mossCushions(0, -podW * 0.48, podTop + 0.08, podW * 0.5, 1.5, 5, 0.48);
      k.mossCushions(cU * 0.8, -cV * 0.8, curtY + curtH + 0.06, 6.0, 6.0, 4, 0.42);

      return k.out;
    },
  },

  // 4. META ROMULI — THE PYRAMID OF THE BORGO (-20–1499 CE)
  {
    meta: {
      id: "monument:rome:a4-meta-romuli",
      title: "Meta Romuli (Pyramid of the Borgo)",
      latinName: "Meta Romuli (Sepulcrum Scipionis / Terebinthus Neronis)",
      category: "monument",
      culture: "roman",
      eraSpan: [-20, 1499],
      landmarkIds: ["a4-meta-romuli"],
      dimensionsM: [29, 29, 40],
      materials: [
        "Gleaming Luna (Carrara) marble revetment slabs",
        "Travertine crepidoma podium and cornice",
        "Roman opus testaceum brick-faced concrete core",
        "Fluted Corinthian marble memorial columns",
        "Cast and gilded bronze funerary door and urn finial",
      ],
      tinyGladeDetails: [
        "Steep Augustan funerary pyramid built in 5 finely stepped Luna-marble ashlar frustum tiers",
        "Pedimented Via Cornelia burial-chamber portal with bronze doors and Corinthian columns",
        "Twin freestanding Corinthian memorial columns with bronze urns and funerary altars",
        "Monumental Roman epigraphic titulus plaques and gilded apex acroterion sphere",
        "Sentinel Mediterranean cypresses, shaded Hedera ivy climbs, and plinth moss cushions",
      ],
      historicalSources: [
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), p. 340 (Meta Romuli)",
        "Lanciani, The Destruction of Ancient Rome (1899), pp. 210-212 (1499 demolition under Alexander VI)",
        "LTUR III (1996), pp. 247-248, s.v. Meta Romuli (P. Liverani)",
        "Filarete Bronze Doors of St Peter's (1445) & Giotto Stefaneschi Triptych (c. 1320)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), p. 413",
      ],
      districtTag: "Ager Vaticanus / Borgo (Via Cornelia)",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 4484,
        triangleCount: 2118,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed Via Cornelia burial-chamber portal pediment orientation (turn=0 so triangular tympanum faces +u); verified 29×29×40m Augustan pyramid frusta, memorial Corinthian columns, funerary altars, cypresses, ivy, moss, and Liverani LTUR / Lanciani citations.",
      },
    },
    build(ctx) {
      const k = new TgCityKit(ctx.p, ctx.rng);
      const { L, W, H, y } = ctx.p;
      const S = Math.min(L, W);
      const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.72);
      const trav = TG_ROMAN_PALETTE.travertine;
      const plinthH = 0.72;
      const podH = H * 0.135;
      const podTop = y + podH;

      // Travertine funerary precinct pavement, boundary curbs & molded marble podium
      k.box(0, 0, y, S * 0.96, S * 0.96, plinthH, shade(trav, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
      for (const sgn of [-1, 1]) {
        k.box(0, sgn * (S * 0.468), y + plinthH, S * 0.94, 0.42, 0.45, trav, TG_SURF.travertineAshlar, undefined, 0, true);
        k.box(sgn * (S * 0.468), 0, y + plinthH, 0.42, S * 0.94, 0.45, trav, TG_SURF.travertineAshlar, undefined, 0, true);
      }
      k.box(0, 0, y + plinthH, S * 0.87, S * 0.87, 0.65, shade(trav, 0.98), TG_SURF.grandAshlar);
      k.box(0, 0, y + plinthH + 0.65, S * 0.83, S * 0.83, Math.max(1.2, podH - plinthH - 1.3), marble, TG_SURF.grandAshlar);
      k.box(0, 0, podTop - 0.65, S * 0.88, S * 0.88, 0.65, shade(marble, 1.04), TG_SURF.grandAshlar, TG_SURF.marblePaving);

      // Via Cornelia (+u) burial-chamber portal aedicula + short marble steps
      const doorW = Math.min(3.4, S * 0.12);
      const doorH = Math.max(2.6, podH * 0.62);
      k.box(S * 0.425, 0, y + plinthH, 1.05, doorW + 1.5, doorH + 0.85, shade(marble, 1.02), TG_SURF.grandAshlar);
      k.box(S * 0.445, 0, y + plinthH + 0.12, 0.42, doorW, doorH, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
      for (const sv of [-1, 1]) k.col(S * 0.445, sv * (doorW * 0.64), y + plinthH, 0.24, doorH + 0.55, "corinthian", marble, undefined, true);
      k.gable(S * 0.435, 0, y + plinthH + doorH + 0.85, 1.4, doorW + 2.1, 1.25, marble, TG_SURF.grandAshlar, shade(marble, 0.94), 0);
      for (let i = 0; i < 3; i++) {
        k.box(S * (0.448 + i * 0.013), 0, y, S * 0.014, doorW + 1.8, plinthH * (1 - i * 0.25), shade(marble, 0.97), undefined, TG_SURF.marblePaving);
      }

      // Steep Luna-marble pyramid shaft in 5 coursed tapering frusta + pyramidion & gilt finial
      const pyrBase = S * 0.79;
      const pyrH = H * 0.84;
      const tiers = 5;
      const frustumFrac = 0.82;
      for (let i = 0; i < tiers; i++) {
        const t0 = (i / tiers) * frustumFrac;
        const t1 = ((i + 1) / tiers) * frustumFrac;
        const w0 = pyrBase * (1 - t0);
        const w1 = pyrBase * (1 - t1);
        const ty = podTop + t0 * pyrH;
        k.frustum(0, 0, ty, w0, w0, (t1 - t0) * pyrH, w1, w1, shade(marble, 0.955 + i * 0.015), TG_SURF.grandAshlar);
        if (i === 1 || i === 3) k.box(0, 0, ty, w0 + 0.24, w0 + 0.24, 0.18, shade(trav, 1.03), TG_SURF.travertineAshlar, undefined, 0, true);
      }
      const apexBaseY = podTop + frustumFrac * pyrH;
      const apexW = pyrBase * (1 - frustumFrac);
      const apexH = pyrH * (1 - frustumFrac);
      k.pyr(0, 0, apexBaseY, apexW, apexW, apexH, shade(marble, 1.04), TG_SURF.grandAshlar);
      k.cyl(0, 0, apexBaseY + apexH - 0.15, 0.34, 0.55, TG_ROMAN_PALETTE.giltBronze, 10, 0.22, TG_SURF.metalDome, undefined, true);
      k.dome(0, 0, apexBaseY + apexH + 0.32, 0.42, 0.62, TG_ROMAN_PALETTE.giltBronze, 10, TG_SURF.metalDome, true);

      // Commemorative Roman epigraphic titulus plaques (+u & -u) + weathered brick-core reveal
      const plaqueOff = (pyrBase * 0.86) / 2 + 0.05;
      for (const su of [-1, 1]) {
        k.box(su * plaqueOff, 0, podTop + pyrH * 0.14, 0.26, S * 0.28, H * 0.075, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);
      }
      k.box(-pyrBase * 0.44, -pyrBase * 0.28, podTop + 0.35, 1.35, 1.9, 1.6, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum, undefined, 0, true);

      // Twin Corinthian memorial columns with bronze funerary urns + carved altars (arae)
      const colH = Math.min(8.2, H * 0.2);
      for (const sv of [-1, 1]) {
        const cu = S * 0.41;
        const cv = sv * (S * 0.395);
        k.box(cu, cv, y + plinthH, 1.55, 1.55, 1.35, trav, TG_SURF.travertineAshlar, undefined, 0, true);
        k.col(cu, cv, y + plinthH + 1.35, 0.38, colH, "corinthian", marble);
        k.cyl(cu, cv, y + plinthH + 1.35 + colH, 0.34, 0.85, TG_ROMAN_PALETTE.agedBronze, 8, 0.18, undefined, undefined, true);
        k.box(S * 0.42, sv * (S * 0.2), y + plinthH, 1.1, 1.1, 1.25, shade(marble, 0.98), TG_SURF.travertineAshlar, undefined, 0, true);
        k.box(S * 0.42, sv * (S * 0.2), y + plinthH + 1.25, 1.28, 1.28, 0.26, shade(marble, 1.04), undefined, undefined, 0, true);
      }

      // Tiny Glade sentinel cypresses, shaded Hedera ivy climbs & bryophyte moss cushions
      const cypH = Math.min(9.2, H * 0.23);
      for (const sv of [-1, 1]) {
        k.cypress(-S * 0.405, sv * (S * 0.405), y + plinthH, cypH);
        k.cypress(-S * 0.06, sv * (S * 0.425), y + plinthH, cypH * 0.86);
      }
      k.climbingIvy(-S * 0.42, -S * 0.22, y + plinthH + 0.4, podH * 0.82, Math.PI);
      k.climbingIvy(-S * 0.2, -S * 0.42, y + plinthH + 0.4, podH * 0.78, -Math.PI / 2);
      k.mossCushions(-S * 0.34, -S * 0.34, podTop + 0.06, 2.4, 2.4, 4, 0.4);
      k.mossCushions(S * 0.32, -S * 0.43, y + plinthH + 0.08, 3.2, 0.8, 4, 0.36);

      return k.out;
    },
  },
];
