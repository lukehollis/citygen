// Central Tiny Glade Art Database — Rome Monument Shard m50
// Trastevere & Tiber Island Sacred Landmarks (Regio XIV Trans Tiberim & Insula Tiberina):
//   1. Santa Maria in Trastevere (`a4-santa-maria-trastevere`)
//   2. San Crisogono (`a4-san-crisogono`)
//   3. Santa Cecilia in Trastevere (`a4-santa-cecilia`)
//   4. Temple of Aesculapius on the Tiber Island (`a4-aesculapius`)

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

function giltCross(k: TgCityKit, u: number, v: number, y: number, h = 1.75): void {
  const g = TG_ROMAN_PALETTE.giltBronze;
  k.cyl(u, v, y, 0.18, 0.36, g, 8, 0.14, undefined, undefined, true);
  k.box(u, v, y + 0.32, 0.13, 0.13, h, g, undefined, undefined, 0, true);
  k.box(u, v, y + 0.32 + h * 0.62, 0.13, h * 0.56, 0.13, g, undefined, undefined, 0, true);
}

/**
 * 12th-century Roman Romanesque brick campanile: travertine socle, quoined lower shaft, sawtooth stringcourses,
 * stacked 4-sided arched bifore/trifore belfries with marble mullion colonnettes, optional Madonna mosaic
 * aedicula, and either a low kiln pyramid cap or San Crisogono's steep pyramidal spire.
 */
function buildRomanesqueCampanile(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  tw: number,
  totalH: number,
  opts: {
    brickColor: string;
    roofColor: string;
    belfryTiers: number;
    openingsPerFace: number;
    steepSpire?: boolean;
    mosaicAedicula?: boolean;
  }
): void {
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const brick = opts.brickColor;
  const tiers = Math.max(2, Math.min(4, opts.belfryTiers));
  const openings = Math.max(2, Math.min(3, opts.openingsPerFace));
  const capFrac = opts.steepSpire ? 0.24 : 0.11;
  const shaftH = totalH * (1 - capFrac);
  const baseH = shaftH * 0.44;
  const tierH = (shaftH - baseH) / tiers;

  k.box(u, v, y, tw + 0.36, tw + 0.36, 0.85, shade(trav, 0.94), TG_SURF.travertineAshlar);
  k.quoinedWallBox(u, v, y + 0.85, tw, tw, baseH - 0.85, {
    wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2, quoins: true,
  });

  const bayW = tw / openings;
  const archW = Math.min(bayW * 0.54, tierH * 0.52);
  const archH = Math.max(0.35, Math.min(tierH * 0.44, tierH - archW * 0.5 - 0.4));
  const coreW = Math.max(1.2, tw - 0.92);
  const faceOff = tw * 0.5 - 0.22;
  const colH = Math.max(0.6, archH + archW * 0.18);
  const colR = Math.max(0.09, Math.min(0.16, tw * 0.028));

  for (let t = 0; t < tiers; t++) {
    const ty = y + baseH + t * tierH;
    k.box(u, v, ty - 0.16, tw + 0.38, tw + 0.38, 0.26, trav, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(u, v, ty + 0.1, tw + 0.2, tw + 0.2, 0.14, shade(brick, 0.88), TG_SURF.opusTestaceum, undefined, 0, true);
    k.box(u, v, ty + 0.1, coreW, coreW, tierH - 0.22, shade(TG_ROMAN_PALETTE.darkTimber, 0.62));
    for (const s of [-1, 1]) {
      k.arcade(u, v + s * faceOff, ty + 0.1, tw, 0.44, tierH - 0.16, openings, archW, archH, brick, 0, TG_SURF.opusTestaceum);
      k.arcade(u + s * faceOff, v, ty + 0.1, tw, 0.44, tierH - 0.16, openings, archW, archH, brick, Math.PI / 2, TG_SURF.opusTestaceum);
      for (let m = 1; m < openings; m++) {
        const off = -tw * 0.5 + bayW * m;
        k.col(u + off, v + s * (faceOff + 0.04), ty + 0.18, colR, colH, "ionic", marble, undefined, true);
        k.col(u + s * (faceOff + 0.04), v + off, ty + 0.18, colR, colH, "ionic", marble, undefined, true);
      }
    }
  }

  const topY = y + shaftH;
  k.box(u, v, topY - 0.2, tw + 0.52, tw + 0.52, 0.34, shade(trav, 1.03), TG_SURF.travertineAshlar);
  if (opts.mosaicAedicula) {
    const aedU = u + tw * 0.5 + 0.14;
    const aedY = topY - Math.min(2.6, tierH * 0.85);
    k.box(aedU, v, aedY, 0.34, tw * 0.46, 1.75, trav, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(aedU + 0.08, v, aedY + 0.2, 0.22, tw * 0.34, 1.32, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
    k.box(aedU + 0.14, v, aedY + 0.45, 0.14, tw * 0.16, 0.82, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
    k.gable(aedU + 0.06, v, aedY + 1.75, 0.52, tw * 0.54, 0.58, opts.roofColor, TG_SURF.terracottaRoof, trav, 0, true);
  }

  const capH = totalH - shaftH;
  if (opts.steepSpire) {
    k.box(u, v, topY + 0.14, tw + 0.32, tw + 0.32, 0.26, shade(opts.roofColor, 0.88), TG_SURF.terracottaRoof);
    k.pyr(u, v, topY + 0.4, tw + 0.62, tw + 0.62, capH - 0.4, opts.roofColor, TG_SURF.terracottaRoof);
  } else {
    k.pyr(u, v, topY + 0.14, tw + 0.58, tw + 0.58, capH, opts.roofColor, TG_SURF.terracottaRoof);
  }
  giltCross(k, u, v, topY + capH + (opts.steepSpire ? 0.02 : 0.12), 1.65);
}

/**
 * Three-aisled Roman Early Christian / Romanesque brick basilica hall: lesene-ribbed semicircular apse
 * conch, arched clerestory gallery, quoined side aisles, and sagging 6-swatch kiln terracotta gable roofs.
 */
function buildBasilicaHall(
  k: TgCityKit,
  o: {
    baseY: number; apseCenterU: number; apseR: number; naveCenterU: number; naveL: number;
    naveW: number; aisleW: number; naveH: number; aisleH: number;
    brick: string; gableWall: string; tile: string; aisleDado?: string; baySpacing?: number;
  }
): void {
  const trav = TG_ROMAN_PALETTE.travertine;
  const apseH = o.naveH * 0.76;

  // Semicircular brick apse with travertine plinth, radial lesene pilasters, cornice & terracotta conch
  k.cyl(o.apseCenterU, 0, o.baseY, o.apseR + 0.34, 0.72, shade(trav, 0.93), 18, o.apseR + 0.24, TG_SURF.travertineAshlar);
  k.cyl(o.apseCenterU, 0, o.baseY + 0.72, o.apseR, apseH - 1.12, o.brick, 18, undefined, TG_SURF.opusTestaceum);
  for (let i = 0; i < 7; i++) {
    const ang = Math.PI * 0.62 + (i / 6) * (Math.PI * 0.76);
    k.box(o.apseCenterU + Math.cos(ang) * (o.apseR - 0.04), Math.sin(ang) * (o.apseR - 0.04), o.baseY + 0.72, 0.38, 0.38, apseH - 1.08, shade(o.brick, 0.92), TG_SURF.opusTestaceum, undefined, ang, true);
  }
  k.cyl(o.apseCenterU, 0, o.baseY + apseH - 0.4, o.apseR + 0.3, 0.42, shade(trav, 1.03), 18, o.apseR + 0.36, TG_SURF.travertineAshlar);
  k.dome(o.apseCenterU, 0, o.baseY + apseH, o.apseR + 0.32, Math.max(2.1, o.apseR * 0.46), shade(o.tile, 0.95), 18, TG_SURF.terracottaRoof);

  // Tall central nave with recessed clerestory window arcades & twin lower quoined aisles
  const clereY = o.baseY + o.aisleH + 0.45;
  const clereH = Math.max(2.4, o.naveH - o.aisleH - 0.45);
  const bays = Math.max(4, Math.min(12, Math.round(o.naveL / (o.baySpacing ?? 4.1))));
  const aw = Math.min((o.naveL / bays) * 0.47, clereH * 0.44);
  const ah = Math.max(0.36, Math.min(clereH * 0.44, clereH - aw * 0.5 - 0.4));

  k.box(o.naveCenterU, 0, o.baseY, o.naveL, o.naveW, o.aisleH + 0.45, o.brick, TG_SURF.opusTestaceum);
  k.box(o.naveCenterU, 0, clereY, Math.max(2, o.naveL - 0.9), Math.max(2, o.naveW - 0.72), clereH - 0.12, "#2c242c");
  for (const su of [-1, 1]) {
    k.box(o.naveCenterU + su * (o.naveL * 0.5 - 0.24), 0, clereY, 0.48, o.naveW - 0.2, clereH, o.brick, TG_SURF.opusTestaceum);
  }
  for (const sv of [-1, 1]) {
    k.arcade(o.naveCenterU, sv * (o.naveW * 0.5 - 0.28), clereY, o.naveL, 0.56, clereH, bays, aw, ah, o.brick, 0, TG_SURF.opusTestaceum);
    const aisleV = sv * (o.naveW * 0.5 + o.aisleW * 0.5);
    k.quoinedWallBox(o.naveCenterU, aisleV, o.baseY, o.naveL, o.aisleW, o.aisleH, {
      wallColor: shade(o.brick, 0.97), quoinColor: trav, dadoColor: o.aisleDado, surf: TG_SURF.opusTestaceum, floors: 2, quoins: true,
    });
    k.saggingGableRoof(o.naveCenterU, aisleV, o.baseY + o.aisleH, o.naveL - 0.1, o.aisleW - 0.1, Math.min(2.2, o.aisleW * 0.21), {
      roofColor: shade(o.tile, 0.96), gableWallColor: o.gableWall, eaveOverhang: 0.32, segments: 3,
    });
  }
  k.box(o.naveCenterU, 0, o.baseY + o.naveH - 0.34, o.naveL + 0.36, o.naveW + 0.54, 0.36, trav, TG_SURF.travertineAshlar);
  k.saggingGableRoof(o.naveCenterU, 0, o.baseY + o.naveH, o.naveL + 0.16, o.naveW + 0.1, Math.min(4.4, o.naveW * 0.24), {
    roofColor: o.tile, gableWallColor: o.gableWall, eaveOverhang: 0.36, segments: 3, antefixes: true,
  });
}

// =================================================================================================
// 1. SANTA MARIA IN TRASTEVERE (`a4-santa-maria-trastevere`)
// =================================================================================================

const SANTA_MARIA_TRASTEVERE: MonumentBlueprint = {
  meta: {
    id: "monument:rome:a4-santa-maria-trastevere",
    title: "Santa Maria in Trastevere",
    latinName: "Basilica Sanctae Mariae trans Tiberim (Titulus Callixti)",
    category: "monument",
    culture: "roman",
    eraSpan: [340, 2100],
    landmarkIds: ["a4-santa-maria-trastevere"],
    dimensionsM: [74.3, 39.3, 24],
    materials: ["Roman opus testaceum brick", "Tivoli travertine", "Cipollino & granite spolia columns", "Gold-ground facade mosaic", "Kiln terracotta tiles"],
    tinyGladeDetails: [
      "12th-century gilt facade mosaic frieze of the Virgin & Ten Maidens",
      "5-bay arcaded entrance portico with Ionic spolia columns & balustrade saint statues",
      "Continuous Romanesque transept & lesene-ribbed semicircular apse conch",
      "3-tier trifore brick campanile with marble mullions & Madonna mosaic aedicula",
      "Sagging 6-swatch kiln roofs with antefixes, cypresses, Hedera ivy & plinth moss",
    ],
    historicalSources: [
      "Richard Krautheimer, Corpus Basilicarum Christianarum Romae III (1967), pp. 65-71",
      "Liber Pontificalis, Vita Iulii I (337-352) & Vita Innocentii II (1130-1143)",
      "Dale Kinney, Santa Maria in Trastevere from Its Founding to 1215 (1975)",
      "Amanda Claridge, Rome: An Oxford Archaeological Guide (2010)",
    ],
    districtTag: "Trastevere (Regio XIV Trans Tiberim)",
    audit: {
      passed: true,
      auditedBy: "critic-c09",
      vertexCount: 26298,
      triangleCount: 12188,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Fixed Madonna mosaic aedicula gable orientation on campanile (turn=0 facing +u), recessed clerestory window core and 5-bay narthex portico loggia with dark interior shadow & bronze portal; verified 74.3×39.3×24m bounds, y-grounding, and CBCR III / Kinney / LP citations.",
    },
  },
  build(ctx: MonumentBuildCtx): Solid[] {
    const k = new TgCityKit(ctx.p, ctx.rng);
    const { L, W, H, y } = ctx.p;
    const halfL = L * 0.5;
    const halfW = W * 0.5;
    const brick = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.limewashApricot, 0.22);
    const warmPlaster = TG_ROMAN_PALETTE.limewashOchre;
    const trav = TG_ROMAN_PALETTE.travertine;
    const marble = TG_ROMAN_PALETTE.carraraMarble;
    const tile = k.pickKilnTile();

    const terraceH = 0.58;
    k.box(0, 0, y, L - 0.9, W - 0.9, terraceH, shade(trav, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    const baseY = y + terraceH;

    const narthexD = Math.min(6.4, L * 0.088);
    const stepRun = Math.min(2.1, L * 0.032);
    const narthexFrontU = halfL - 0.55 - stepRun;
    const facadeU = narthexFrontU - narthexD;
    const apseR = Math.min(W * 0.19, L * 0.095);
    const apseCenterU = -halfL + 0.78 + apseR;
    const transeptD = Math.min(10.6, L * 0.145);
    const transeptCenterU = apseCenterU + transeptD * 0.45;
    const transeptFrontU = transeptCenterU + transeptD * 0.5;
    const transeptBackU = transeptCenterU - transeptD * 0.5;
    const naveL = Math.max(8, facadeU - transeptFrontU);
    const naveCenterU = transeptFrontU + naveL * 0.5;
    const naveW = W * 0.41;
    const aisleW = Math.max(3.6, (W - 2.4 - naveW) * 0.5);
    const naveH = H * 0.76;
    const aisleH = H * 0.44;
    const transeptW = W - 2.1;

    // Three-aisled basilica hall, apse & continuous Romanesque transept
    buildBasilicaHall(k, { baseY, apseCenterU, apseR, naveCenterU, naveL, naveW, aisleW, naveH, aisleH, brick, gableWall: warmPlaster, tile });
    k.quoinedWallBox(transeptCenterU, 0, baseY, transeptD, transeptW, naveH * 0.94, {
      wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 3, quoins: true,
    });
    k.saggingGableRoof(transeptCenterU, 0, baseY + naveH * 0.94, transeptW - 0.1, transeptD - 0.1, Math.min(4.2, transeptD * 0.34), {
      roofColor: mix(tile, TG_ROMAN_PALETTE.kilnTiles[2], 0.4), gableWallColor: shade(brick, 1.03), turn: Math.PI / 2, eaveOverhang: 0.36, segments: 3, antefixes: true,
    });

    // Iconic 12th-century gilded mosaic upper facade (Virgin & Child flanked by Ten Maidens)
    const facScreenW = naveW + 0.5;
    k.box(facadeU + 0.28, 0, baseY + aisleH, 0.65, facScreenW, naveH - aisleH, warmPlaster, TG_SURF.travertineAshlar);
    for (const fv of [-naveW * 0.24, 0, naveW * 0.24]) {
      k.box(facadeU + 0.62, fv, baseY + aisleH + 1.1, 0.22, 1.35, 2.55, trav, undefined, undefined, 0, true);
      k.box(facadeU + 0.68, fv, baseY + aisleH + 1.28, 0.16, 0.98, 2.18, "#2b2530", undefined, undefined, 0, true);
    }
    const mosaicY = baseY + naveH - 2.65;
    k.box(facadeU + 0.64, 0, mosaicY, 0.22, facScreenW - 0.8, 2.05, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
    k.box(facadeU + 0.72, 0, mosaicY + 0.22, 0.14, facScreenW * 0.18, 1.62, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
    for (let i = -4; i <= 4; i++) {
      if (i === 0) continue;
      const robe = Math.abs(i) % 2 === 0 ? TG_ROMAN_PALETTE.limewashCream : TG_ROMAN_PALETTE.awningWoad;
      k.box(facadeU + 0.72, (i / 5) * (facScreenW * 0.44), mosaicY + 0.3, 0.12, 0.48, 1.38, robe, undefined, undefined, 0, true);
    }
    k.box(facadeU + 0.6, 0, baseY + naveH - 0.18, 0.42, facScreenW + 0.6, 0.36, shade(trav, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
    giltCross(k, facadeU + 0.62, 0, baseY + naveH + Math.min(4.4, naveW * 0.24), 1.85);

    // 5-bay arcaded entrance portico (Narthex) with Ionic spolia columns, balustrade statues & steps
    const narW = Math.min(W - 4.4, naveW + aisleW * 1.15);
    const narH = aisleH * 0.82;
    const narCenterU = facadeU + narthexD * 0.5;
    const narAw = Math.min((narW / 5) * 0.58, narH * 0.58);
    const narAh = Math.max(0.45, Math.min(narH * 0.54, narH - narAw * 0.5 - 0.4));
    k.box(facadeU + narthexD * 0.18, 0, baseY, narthexD * 0.36, narW - 0.5, narH * 0.94, shade(warmPlaster, 0.95), TG_SURF.travertineAshlar);
    k.box(narCenterU - narthexD * 0.08, 0, baseY + 0.05, narthexD * 0.35, narW - 1.1, narH * 0.86, "#32292d", undefined, undefined, 0, true);
    k.box(facadeU + narthexD * 0.36, 0, baseY + 0.05, 0.24, Math.min(3.2, narW * 0.14), narH * 0.68, TG_ROMAN_PALETTE.agedBronze, TG_SURF.timberGrain, undefined, 0, true);
    k.arcade(narthexFrontU - 0.36, 0, baseY, narW, 0.78, narH, 5, narAw, narAh, trav, Math.PI / 2, TG_SURF.travertineAshlar);
    k.colRow(narthexFrontU + 0.08, -narW * 0.36, narthexFrontU + 0.08, narW * 0.36, 4, baseY, narH * 0.88, 0.32, "ionic", TG_ROMAN_PALETTE.cipollino);
    k.box(narCenterU, 0, baseY + narH, narthexD + 0.3, narW + 0.5, 0.42, shade(trav, 1.04), TG_SURF.travertineAshlar);
    k.box(narthexFrontU - 0.2, 0, baseY + narH + 0.42, 0.38, narW + 0.2, 0.88, trav, TG_SURF.travertineAshlar, undefined, 0, true);
    for (const frac of [-0.36, -0.12, 0.12, 0.36]) {
      k.statue(narthexFrontU - 0.15, frac * narW, baseY + narH + 1.3, 1.85, marble, false, false);
    }
    for (let s = 0; s < 4; s++) {
      k.box(narthexFrontU + (s + 0.5) * (stepRun / 4), 0, y, stepRun / 4 + 0.04, narW * 0.86, (terraceH * (4 - s)) / 4, shade(marble, 0.97), undefined, TG_SURF.marblePaving);
    }

    // 12th-century brick campanile on right (+v) shoulder with Madonna mosaic aedicula
    const campW = Math.min(6.2, W * 0.16);
    const campU = facadeU - campW * 0.48;
    const campV = halfW - 0.95 - campW * 0.5;
    buildRomanesqueCampanile(k, campU, campV, baseY, campW, H * 1.46, {
      brickColor: brick, roofColor: tile, belfryTiers: 3, openingsPerFace: 3, mosaicAedicula: true,
    });

    // Storytelling foliage & damp masonry weathering
    k.cypress(narthexFrontU - 1.5, -(narW * 0.5 + 1.7), baseY, 8.6);
    k.cypress(transeptBackU - 1.4, -(halfW - 2.8), baseY, 9.2);
    k.climbingIvy(naveCenterU - naveL * 0.25, -(naveW * 0.5 + aisleW) - 0.05, baseY, aisleH * 0.78, -Math.PI / 2);
    k.climbingIvy(campU - campW * 0.5, campV - campW * 0.22, baseY, H * 0.42, Math.PI);
    k.mossCushions(apseCenterU - apseR * 0.55, 0, baseY + 0.05, 2.8, apseR * 1.2, 6, 0.46);
    k.mossCushions(naveCenterU, -(naveW * 0.5 + aisleW) - 0.25, baseY + 0.05, naveL * 0.5, 0.55, 5, 0.36);

    return k.out;
  },
};

// =================================================================================================
// 2. SAN CRISOGONO (`a4-san-crisogono`)
// =================================================================================================

const SAN_CRISOGONO: MonumentBlueprint = {
  meta: {
    id: "monument:rome:a4-san-crisogono",
    title: "San Crisogono",
    latinName: "Basilica Sancti Chrysogoni (Titulus Chrysogoni)",
    category: "monument",
    culture: "roman",
    eraSpan: [320, 2100],
    landmarkIds: ["a4-san-crisogono"],
    dimensionsM: [63.1, 37.6, 20],
    materials: ["Roman opus testaceum brick", "Tivoli travertine", "Reused Egyptian granite Ionic columns", "Ochre limewash", "Kiln terracotta tiles"],
    tinyGladeDetails: [
      "Elevated tufa & travertine crypt plinth over the buried 4th-century church with crypt light-wells",
      "4-column Ionic granite portico flanked by quoined travertine piers, crest & acroterial urns",
      "Scrolled architectural volutes & triangular pedimented facade over the clerestory brick nave",
      "Signature steep-spired 12th-century brick campanile with 3 tiers of marble-mullioned bifore",
      "Sagging 6-swatch kiln roofs, climbing ivy on crypt flanks & sanctuary umbrella stone pine",
    ],
    historicalSources: [
      "Richard Krautheimer, Corpus Basilicarum Christianarum Romae I (1937), pp. 144-164",
      "Maurizio Mesnard, La basilique de Saint Chrysogone à Rome (1935)",
      "LTUR (Lexicon Topographicum Urbis Romae) V, s.v. Titulus Chrysogoni",
      "Rodolfo Lanciani, Forma Urbis Romae (FUR), Tav. 28; Amanda Claridge, Rome (2010)",
    ],
    districtTag: "Trastevere (Regio XIV Trans Tiberim)",
    audit: {
      passed: true,
      auditedBy: "critic-c09",
      vertexCount: 20989,
      triangleCount: 9757,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Fixed main facade triangular pediment orientation (turn=0 facing +u), recessed clerestory openings via shadowed core, and pulled flank cypress strictly inside the crypt plinth bounds; verified 63.1×37.6×20m bounds, steep-spired campanile, and CBCR I / LTUR / Lanciani FUR citations.",
    },
  },
  build(ctx: MonumentBuildCtx): Solid[] {
    const k = new TgCityKit(ctx.p, ctx.rng);
    const { L, W, H, y } = ctx.p;
    const halfL = L * 0.5;
    const halfW = W * 0.5;
    const brick = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.opusBrickDark, 0.25);
    const ochre = TG_ROMAN_PALETTE.limewashOchre;
    const trav = TG_ROMAN_PALETTE.travertine;
    const marble = TG_ROMAN_PALETTE.carraraMarble;
    const tile = k.pickKilnTile();

    // Raised sanctuary crypt plinth over the buried 4th-century basilica with arched light-well recesses
    const cryptH = 1.2;
    k.box(0, 0, y, L - 0.9, W - 0.9, cryptH, shade(TG_ROMAN_PALETTE.anisTufa, 0.92), TG_SURF.rusticAshlar, TG_SURF.cobbleCourt);
    for (const sv of [-1, 1]) {
      for (let i = -3; i <= 2; i++) {
        k.box(i * (L * 0.11), sv * (halfW - 0.44), y + 0.35, 1.35, 0.16, 0.58, "#292226", undefined, undefined, 0, true);
        k.box(i * (L * 0.11), sv * (halfW - 0.43), y + 0.92, 1.6, 0.2, 0.14, trav, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
    const baseY = y + cryptH;

    const stepRun = Math.min(2.6, L * 0.044);
    const portD = Math.min(6.0, L * 0.098);
    const portFrontU = halfL - 0.55 - stepRun;
    const facadeU = portFrontU - portD;
    const apseR = Math.min(W * 0.18, L * 0.098);
    const apseCenterU = -halfL + 0.8 + apseR;
    const naveL = Math.max(8, facadeU - apseCenterU);
    const naveCenterU = apseCenterU + naveL * 0.5;
    const naveW = W * 0.42;
    const aisleW = Math.max(3.4, (W - 2.6 - naveW) * 0.5);
    const naveH = H * 0.78;
    const aisleH = H * 0.45;

    buildBasilicaHall(k, {
      baseY, apseCenterU, apseR, naveCenterU, naveL, naveW, aisleW, naveH, aisleH,
      brick, gableWall: ochre, tile, aisleDado: shade(TG_ROMAN_PALETTE.anisTufa, 0.94), baySpacing: 4.3,
    });

    // Monumental travertine-and-ochre facade with scrolled wing volutes & triangular pediment
    k.box(facadeU + 0.35, 0, baseY + aisleH, 0.72, naveW + 0.6, naveH - aisleH, ochre, TG_SURF.travertineAshlar);
    for (const sv of [-1, 1]) {
      k.box(facadeU + 0.76, sv * (naveW * 0.42), baseY + aisleH, 0.38, 0.92, naveH - aisleH, trav, TG_SURF.travertineAshlar, undefined, 0, true);
      k.frustum(facadeU + 0.35, sv * (naveW * 0.5 + aisleW * 0.34), baseY + aisleH, 0.65, aisleW * 0.66, (naveH - aisleH) * 0.58, 0.65, 0.45, trav, TG_SURF.travertineAshlar, 0, true);
      k.cyl(facadeU + 0.55, sv * (naveW * 0.48), baseY + naveH + 0.2, 0.32, 1.15, trav, 8, 0.14, undefined, undefined, true);
    }
    k.box(facadeU + 0.76, 0, baseY + aisleH + 1.15, 0.22, 2.35, 3.1, trav, undefined, undefined, 0, true);
    k.box(facadeU + 0.82, 0, baseY + aisleH + 1.35, 0.16, 1.85, 2.65, "#2a242e", undefined, undefined, 0, true);
    const pedH = Math.min(3.8, naveW * 0.22);
    k.gable(facadeU + 0.48, 0, baseY + naveH, 0.95, naveW + 1.1, pedH, trav, TG_SURF.travertineAshlar, shade(ochre, 1.03), 0);
    giltCross(k, facadeU + 0.55, 0, baseY + naveH + pedH, 1.65);

    // 4-column Ionic granite portico (Soria / medieval loggia) framed by quoined travertine piers
    const portW = Math.min(W - 4.2, naveW + aisleW * 1.1);
    const portH = aisleH * 0.88;
    const portCenterU = facadeU + portD * 0.5;
    const pierW = Math.max(2.2, portW * 0.16);
    k.box(portCenterU, 0, baseY + portH - 0.85, portD, portW, 0.85, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    for (const sv of [-1, 1]) {
      k.quoinedWallBox(portCenterU, sv * (portW * 0.5 - pierW * 0.5), baseY, portD - 0.1, pierW, portH - 0.85, {
        wallColor: trav, quoinColor: shade(trav, 1.04), surf: TG_SURF.grandAshlar, floors: 1, quoins: true,
      });
      k.cyl(portFrontU - 0.35, sv * (portW * 0.44), baseY + portH + 0.2, 0.28, 1.05, marble, 8, 0.14, undefined, undefined, true);
    }
    const colSpanV = Math.max(2.0, portW * 0.5 - pierW - 0.85);
    k.colRow(portFrontU - 0.5, -colSpanV, portFrontU - 0.5, colSpanV, 4, baseY, portH - 0.85, 0.38, "ionic", "#9f948b");
    k.box(portFrontU - 0.32, 0, baseY + portH, 0.42, portW + 0.25, 0.72, shade(trav, 1.03), TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(portFrontU - 0.25, 0, baseY + portH + 0.72, 0.48, 2.2, 1.05, trav, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(portFrontU - 0.04, 0, baseY + portH + 0.95, 0.16, 0.72, 0.64, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
    for (let s = 0; s < 5; s++) {
      k.box(portFrontU + (s + 0.5) * (stepRun / 5), 0, y, stepRun / 5 + 0.04, portW * 0.78, (cryptH * (5 - s)) / 5, shade(marble, 0.97), undefined, TG_SURF.marblePaving);
    }

    // Iconic steep-spired 12th-century brick campanile on the left (-v) shoulder
    const campW = Math.min(5.8, W * 0.155);
    const campU = facadeU - campW * 0.52;
    const campV = -(halfW - 0.95 - campW * 0.5);
    buildRomanesqueCampanile(k, campU, campV, baseY, campW, H * 1.65, {
      brickColor: brick, roofColor: tile, belfryTiers: 3, openingsPerFace: 2, steepSpire: true,
    });

    // Storytelling foliage & crypt masonry weathering (strictly clear of portico & footprint edges)
    k.cypress(portFrontU - 1.8, Math.min(halfW - 1.5, portW * 0.5 + 1.2), baseY, 8.2);
    k.stonePine(apseCenterU + 0.5, halfW - 3.6, baseY, 6.8);
    k.climbingIvy(naveCenterU - naveL * 0.18, naveW * 0.5 + aisleW + 0.05, y + 0.1, cryptH + aisleH * 0.75, Math.PI / 2);
    k.climbingIvy(campU, campV - campW * 0.5 - 0.04, baseY, H * 0.46, -Math.PI / 2);
    k.mossCushions(apseCenterU - apseR * 0.55, 0, baseY + 0.05, 2.4, apseR * 1.1, 5, 0.44);
    k.mossCushions(naveCenterU, naveW * 0.5 + aisleW + 0.3, baseY + 0.05, naveL * 0.48, 0.5, 5, 0.36);

    return k.out;
  },
};

// =================================================================================================
// 3. SANTA CECILIA IN TRASTEVERE (`a4-santa-cecilia`)
// =================================================================================================

const SANTA_CECILIA: MonumentBlueprint = {
  meta: {
    id: "monument:rome:a4-santa-cecilia",
    title: "Santa Cecilia in Trastevere",
    latinName: "Basilica Sanctae Caeciliae trans Tiberim (Titulus Caeciliae)",
    category: "monument",
    culture: "roman",
    eraSpan: [450, 2100],
    landmarkIds: ["a4-santa-cecilia"],
    dimensionsM: [53.3, 24.4, 20],
    materials: ["Early Christian opus testaceum brick", "Warm cream limewash", "Tivoli travertine & Carrara marble", "Cosmatesque porphyry & gold mosaic", "Kiln terracotta tiles"],
    tinyGladeDetails: [
      "3-bay street entrance gatehouse & walled quadriporticus garden atrium before the church",
      "Centerpiece ancient Roman Carrara marble cantharus vase fountain in cerulean water basin",
      "Ionic-columned narthex inlaid with porphyry-and-gilt Cosmatesque mosaic frieze",
      "Slender 12th-century brick campanile anchoring the right shoulder with 3 bifore tiers",
      "Sagging 6-swatch kiln roofs, cloister garden cypresses, Hedera ivy & mossy fountain rim",
    ],
    historicalSources: [
      "Richard Krautheimer, Corpus Basilicarum Christianarum Romae I (1937), pp. 94-112",
      "Liber Pontificalis, Vita Paschalis I (817-824)",
      "Neda Parmegiani & Alberto Pronti, S. Cecilia in Trastevere: Nuovi scavi e ricerche (2004)",
      "Amanda Claridge, Rome: An Oxford Archaeological Guide (2010)",
    ],
    districtTag: "Trastevere (Regio XIV Trans Tiberim)",
    audit: {
      passed: true,
      auditedBy: "critic-c09",
      vertexCount: 18732,
      triangleCount: 8632,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Fixed gatehouse central attic pediment orientation (turn=0 facing +u) and upgraded clerestory with deep recessed window core; verified 53.3×24.4×20m bounds, garden atrium with marble cantharus fountain, Cosmatesque narthex frieze, campanile, and CBCR I / LP citations.",
    },
  },
  build(ctx: MonumentBuildCtx): Solid[] {
    const k = new TgCityKit(ctx.p, ctx.rng);
    const { L, W, H, y } = ctx.p;
    const halfL = L * 0.5;
    const halfW = W * 0.5;
    const brick = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.limewashRose, 0.28);
    const cream = TG_ROMAN_PALETTE.limewashCream;
    const trav = TG_ROMAN_PALETTE.travertine;
    const marble = TG_ROMAN_PALETTE.carraraMarble;
    const tile = k.pickKilnTile();

    const plinthH = 0.45;
    k.box(0, 0, y, L - 0.8, W - 0.8, plinthH, shade(trav, 0.94), TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
    const baseY = y + plinthH;

    const gateD = Math.min(4.0, L * 0.078);
    const gateU = halfL - 0.72 - gateD * 0.5;
    const atriumLen = Math.min(13.6, L * 0.255);
    const narthexFrontU = gateU - gateD * 0.5 - atriumLen;
    const narthexD = Math.min(4.4, L * 0.085);
    const facadeU = narthexFrontU - narthexD;
    const apseR = Math.min(W * 0.2, L * 0.092);
    const apseCenterU = -halfL + 0.76 + apseR;
    const naveL = Math.max(8, facadeU - apseCenterU);
    const naveCenterU = apseCenterU + naveL * 0.5;
    const naveW = W * 0.45;
    const aisleW = Math.max(2.6, (W - 2.0 - naveW) * 0.5);
    const naveH = H * 0.76;
    const aisleH = H * 0.45;

    // 1. 3-bay Atrium Entrance Gatehouse (+u) with gabled attic pavilion & gilt emblem
    const gateW = W - 1.5;
    const gateH = Math.min(7.8, H * 0.39);
    const gateAw = Math.min((gateW / 3) * 0.52, gateH * 0.58);
    const gateAh = Math.max(0.45, Math.min(gateH * 0.54, gateH - gateAw * 0.5 - 0.4));
    k.arcade(gateU, 0, baseY, gateW, gateD, gateH, 3, gateAw, gateAh, cream, Math.PI / 2, TG_SURF.travertineAshlar);
    k.box(gateU, 0, baseY + gateH, gateD + 0.3, gateW + 0.3, 0.34, trav, TG_SURF.travertineAshlar);
    k.box(gateU, 0, baseY + gateH + 0.34, gateD * 0.88, gateW * 0.42, 2.3, cream, TG_SURF.travertineAshlar);
    k.gable(gateU, 0, baseY + gateH + 2.64, gateD * 0.92, gateW * 0.44, 1.45, trav, TG_SURF.travertineAshlar, shade(cream, 1.04), 0);
    k.box(gateU + gateD * 0.46, 0, baseY + gateH + 1.05, 0.16, 0.95, 0.95, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
    k.saggingGableRoof(gateU, 0, baseY + gateH + 0.34, gateW - 0.1, gateD - 0.1, 1.35, {
      roofColor: shade(tile, 0.96), gableWallColor: cream, turn: Math.PI / 2, eaveOverhang: 0.24, segments: 2,
    });

    // 2. Walled Atrium Garden Forecourt & Centerpiece Ancient Marble Cantharus Fountain
    const atriumCenterU = narthexFrontU + atriumLen * 0.5;
    const courtW = W - 2.6;
    k.box(atriumCenterU, 0, baseY, atriumLen - 0.4, courtW * 0.32, 0.14, marble, undefined, TG_SURF.opusSectileSquare);
    for (const sv of [-1, 1]) {
      const wallV = sv * (halfW - 0.92);
      k.box(atriumCenterU, wallV, baseY, atriumLen + 0.2, 0.65, gateH * 0.68, cream, TG_SURF.travertineAshlar);
      k.saggingGableRoof(atriumCenterU, wallV, baseY + gateH * 0.68, atriumLen, 0.85, 0.42, {
        roofColor: tile, gableWallColor: cream, eaveOverhang: 0.16, segments: 2,
      });
      k.gardenBed(atriumCenterU, sv * (courtW * 0.33), baseY, atriumLen * 0.72, courtW * 0.24, {
        curb: true,
        curbColor: trav,
        curbHeight: 0.22,
        earthHeight: 0.12,
        density: 0.95,
      });
      k.cypress(atriumCenterU - atriumLen * 0.24, sv * (courtW * 0.33), baseY + 0.2, 6.4);
      k.cypress(atriumCenterU + atriumLen * 0.24, sv * (courtW * 0.33), baseY + 0.2, 6.0);
    }
    const fR = Math.min(2.6, courtW * 0.13);
    k.cyl(atriumCenterU, 0, baseY, fR + 0.35, 0.32, trav, 12, fR + 0.28, TG_SURF.travertineAshlar);
    k.ring(atriumCenterU, 0, baseY + 0.32, fR, fR, 0.42, 0.72, marble, { seg: 16, surf: TG_SURF.travertineAshlar });
    k.cyl(atriumCenterU, 0, baseY + 0.32, fR - 0.36, 0.56, TG_ROMAN_PALETTE.ceruleanWater, 16);
    k.cyl(atriumCenterU, 0, baseY + 0.32, 0.44, 1.35, marble, 12, 0.34, TG_SURF.grandAshlar);
    k.cyl(atriumCenterU, 0, baseY + 1.67, 0.34, 0.92, shade(marble, 1.04), 12, 0.82, undefined, undefined, true);
    k.cyl(atriumCenterU, 0, baseY + 2.59, 0.82, 0.32, marble, 12, 0.56, undefined, undefined, true);

    // 3. Ionic-Columned Narthex Portico with Cosmatesque Porphyry & Gold Mosaic Frieze
    const narW = Math.min(W - 2.4, naveW + aisleW * 1.18);
    const narH = aisleH * 0.78;
    const narCenterU = facadeU + narthexD * 0.5;
    k.box(narCenterU, 0, baseY + narH - 1.15, narthexD, narW, 1.15, cream, TG_SURF.travertineAshlar);
    for (const sv of [-1, 1]) {
      k.box(narCenterU, sv * (narW * 0.5 - 0.85), baseY, narthexD - 0.2, 1.7, narH - 1.15, brick, TG_SURF.opusTestaceum);
    }
    k.colRow(narthexFrontU - 0.45, -(narW * 0.5 - 2.5), narthexFrontU - 0.45, narW * 0.5 - 2.5, 4, baseY, narH - 1.15, 0.3, "ionic", marble);
    k.box(narthexFrontU + 0.08, 0, baseY + narH - 0.92, 0.16, narW - 0.6, 0.72, TG_ROMAN_PALETTE.porphyry, undefined, undefined, 0, true);
    for (let i = -3; i <= 3; i++) {
      k.box(narthexFrontU + 0.14, (i / 3.5) * (narW * 0.36), baseY + narH - 0.76, 0.12, 0.44, 0.44, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
    }
    k.saggingGableRoof(narCenterU, 0, baseY + narH, narW - 0.1, narthexD - 0.1, 1.15, {
      roofColor: tile, gableWallColor: cream, turn: Math.PI / 2, eaveOverhang: 0.26, segments: 2,
    });

    // 4. Early Christian 9th-Century Basilica Body, Upper Facade & Slender 12th-Century Campanile
    buildBasilicaHall(k, { baseY, apseCenterU, apseR, naveCenterU, naveL, naveW, aisleW, naveH, aisleH, brick, gableWall: cream, tile, baySpacing: 3.9 });
    k.box(facadeU + 0.22, 0, baseY + aisleH, 0.54, naveW + 0.4, naveH - aisleH, cream, TG_SURF.travertineAshlar);
    k.box(facadeU + 0.54, 0, baseY + aisleH + 1.2, 0.18, 1.85, 2.55, "#2b2530", undefined, undefined, 0, true);

    const campW = Math.min(4.6, W * 0.19);
    const campU = facadeU + narthexD * 0.46;
    const campV = halfW - 0.85 - campW * 0.5;
    buildRomanesqueCampanile(k, campU, campV, baseY, campW, H * 1.48, {
      brickColor: brick, roofColor: tile, belfryTiers: 3, openingsPerFace: 2,
    });

    // Storytelling ivy & damp moss around fountain and apse
    k.climbingIvy(atriumCenterU, -(halfW - 1.25), baseY, gateH * 0.56, Math.PI / 2);
    k.climbingIvy(campU - campW * 0.5, campV, baseY, H * 0.42, Math.PI);
    k.mossCushions(atriumCenterU, 0, baseY + 0.05, fR * 2.1, fR * 2.1, 6, 0.34);
    k.mossCushions(apseCenterU - apseR * 0.52, 0, baseY + 0.05, 2.0, apseR * 1.1, 5, 0.38);

    return k.out;
  },
};

// =================================================================================================
// 4. TEMPLE OF AESCULAPIUS ON THE TIBER ISLAND (`a4-aesculapius`)
// =================================================================================================

const TEMPLE_OF_AESCULAPIUS: MonumentBlueprint = {
  meta: {
    id: "monument:rome:a4-aesculapius",
    title: "Temple of Aesculapius on the Tiber Island",
    latinName: "Aedes Aesculapii in Insula Tiberina",
    category: "monument",
    culture: "roman",
    eraSpan: [-291, 998],
    landmarkIds: ["a4-aesculapius"],
    dimensionsM: [30, 18, 16],
    materials: ["Anio tufa ashlar", "Tivoli travertine", "Lime-stuccoed Ionic columns", "Pompeian stucco dado", "Campanian kiln terracotta"],
    tinyGladeDetails: [
      "Republican Anio tufa & travertine stepped podium with parotid cheek-walls & bronze votive statues",
      "Tetrastyle Ionic pronaos (4 columns across front) & pseudoperipteral cella half-columns",
      "Forecourt sacred healing spring puteal (cerulean water) & sacrificial altar with gilt brazier",
      "Twin shaded forecourt incubation porticoes (abata) under sagging kiln-tile roofs",
      "Tiber Island trireme ship-prow terrace edge, sacred cypresses, cella ivy & river-mist moss",
    ],
    historicalSources: [
      "Livy, Ab Urbe Condita 10.47 & Periochae 11 (dedication 291 BCE)",
      "Ovid, Metamorphoses 15.622-744 & Fasti 1.290-294",
      "Samuel Ball Platner & Thomas Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Aesculapius, Aedes",
      "LTUR I, s.v. Aesculapius, Aedes, Insula Tiberina; Lanciani, Forma Urbis Romae pl. 28",
    ],
    districtTag: "Insula Tiberina (Regio XIV)",
    audit: {
      passed: true,
      auditedBy: "critic-c09",
      vertexCount: 10714,
      triangleCount: 5192,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Verified exact rome.json tetrastyle Ionic Anio-tufa temple (4 front columns, -291 to 998 CE, 30×18×16m), y-grounding, stepped podium with parotid bronze statues, sacred healing spring puteal, incubation abata porticoes, ship-prow edge, and Livy / Ovid / Platner-Ashby / LTUR / Lanciani FUR citations.",
    },
  },
  build(ctx: MonumentBuildCtx): Solid[] {
    const k = new TgCityKit(ctx.p, ctx.rng);
    const { L, W, H, y } = ctx.p;
    const halfL = L * 0.5;
    const halfW = W * 0.5;
    const tufa = TG_ROMAN_PALETTE.anisTufa;
    const trav = TG_ROMAN_PALETTE.travertine;
    const marble = TG_ROMAN_PALETTE.carraraMarble;
    const tile = k.pickKilnTile();

    // River-sanctuary travertine platform & sculpted trireme ship-prow cutwater edge at +u
    const platH = 0.52;
    k.box(0, 0, y, L - 0.9, W - 0.9, platH, shade(trav, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.frustum(halfL - 0.95, 0, y, 1.0, W - 1.4, platH + 0.14, 0.72, W * 0.62, shade(trav, 1.02), TG_SURF.grandAshlar);
    k.box(-halfL + 0.72, 0, y + platH, 0.52, W - 1.2, 0.72, shade(tufa, 0.95), TG_SURF.rusticAshlar);
    const baseY = y + platH;

    // High Republican tufa & travertine podium shifted aft to frame the forecourt healing sanctuary
    const podL = L * 0.67;
    const podW = W * 0.68;
    const podU = -L * 0.095;
    const podH = Math.max(2.1, H * 0.185);
    const { topY, stairDepth } = k.steppedPodium(podU, 0, baseY, podL, podW, podH, {
      stoneColor: tufa, marbleColor: trav, frontStairs: true, stairWidthFrac: 0.7, parotidStatues: true,
    });

    // Tetrastyle Ionic prostyle temple (exact rome.json: 4 Ionic columns across front)
    const bodyL = podL - stairDepth - 0.3;
    const bodyW = podW - 0.5;
    const bodyU = podU - stairDepth * 0.5;
    const bodyFrontU = bodyU + bodyL * 0.5;
    const bodyBackU = bodyU - bodyL * 0.5;
    const entH = H * 0.14;
    const roofH = bodyW * 0.19;
    const colH = Math.max(4.8, H - platH - podH - entH - roofH);
    const colR = Math.min(0.56, bodyW * 0.046);
    const colMarginV = Math.max(0.75, colR * 1.6);
    const frontColU = bodyFrontU - colR * 1.45;
    const porchDepth = bodyL * 0.34;

    k.colRow(frontColU, -bodyW * 0.5 + colMarginV, frontColU, bodyW * 0.5 - colMarginV, 4, topY, colH, colR, "ionic", trav);
    for (const sv of [-1, 1]) {
      k.col(frontColU - porchDepth * 0.48, sv * (bodyW * 0.5 - colMarginV), topY, colR, colH, "ionic", trav);
    }

    // Anio tufa cella with Pompeian painted dado, engaged pseudoperipteral Ionic half-columns & bronze door
    const cellaL = bodyL - porchDepth;
    const cellaW = bodyW - 1.1;
    const cellaU = bodyBackU + cellaL * 0.5;
    const cellaFrontU = cellaU + cellaL * 0.5;
    k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
      wallColor: tufa, quoinColor: trav, dadoColor: TG_ROMAN_PALETTE.pompeianRed, surf: TG_SURF.rusticAshlar, floors: 1, quoins: true,
    });
    for (const sv of [-1, 1]) {
      const engV = sv * (cellaW * 0.5 + 0.06);
      k.colRow(bodyBackU + 0.9, engV, cellaFrontU - 0.5, engV, 4, topY, colH, colR * 0.84, "ionic", shade(trav, 0.97));
    }
    const doorW = Math.min(cellaW * 0.32, 3.2);
    const doorH = colH * 0.72;
    k.box(cellaFrontU + 0.14, 0, topY, 0.32, doorW + 0.85, doorH + 0.62, trav, TG_SURF.grandAshlar, undefined, 0, true);
    k.box(cellaFrontU + 0.22, 0, topY + doorH + 0.45, 0.48, doorW + 1.35, 0.36, shade(trav, 1.04), undefined, undefined, 0, true);
    k.box(cellaFrontU + 0.24, 0, topY + 0.08, 0.18, doorW, doorH, TG_ROMAN_PALETTE.agedBronze, TG_SURF.timberGrain, undefined, 0, true);

    const apexY = k.pedimentedRoof(bodyU, 0, topY + colH, bodyL, bodyW, entH, {
      marbleColor: trav, friezeColor: shade(tufa, 1.02), roofColor: tile, pitch: 0.19, acroteria: true,
    });
    k.statue(bodyFrontU + 0.25, 0, apexY - 0.12, 2.25, TG_ROMAN_PALETTE.giltBronze, false, false);

    // Forecourt Sanctuary: Sacred Healing Spring Puteal, Sacrificial Altar & Twin Incubation Porticoes (Abata)
    const foreStartU = podU + podL * 0.5 + 0.85;
    const foreEndU = halfL - 1.35;
    const foreU = (foreStartU + foreEndU) * 0.5;
    const foreLen = Math.max(2.4, foreEndU - foreStartU);

    k.cyl(foreU - 0.95, 0, baseY, 1.18, 0.92, marble, 14, 1.12, TG_SURF.travertineAshlar);
    k.cyl(foreU - 0.95, 0, baseY + 0.12, 0.82, 0.74, TG_ROMAN_PALETTE.ceruleanWater, 14);
    k.box(foreU + 1.18, 0, baseY, 1.24, 2.1, 0.28, shade(trav, 0.96), TG_SURF.travertineAshlar);
    k.box(foreU + 1.18, 0, baseY + 0.28, 0.98, 1.72, 0.92, marble, TG_SURF.grandAshlar);
    k.cyl(foreU + 1.18, 0, baseY + 1.2, 0.32, 0.26, TG_ROMAN_PALETTE.giltBronze, 8, 0.4, undefined, undefined, true);

    const abataD = Math.min(2.0, W * 0.115);
    const abataH = Math.min(4.2, H * 0.27);
    for (const sv of [-1, 1]) {
      const av = sv * (halfW - 0.8 - abataD * 0.5);
      k.box(foreU, av + sv * (abataD * 0.5 - 0.22), baseY, foreLen, 0.44, abataH, shade(tufa, 0.97), TG_SURF.rusticAshlar);
      k.colRow(foreU - foreLen * 0.44, av - sv * (abataD * 0.5 - 0.26), foreU + foreLen * 0.44, av - sv * (abataD * 0.5 - 0.26), 4, baseY, abataH - 0.32, 0.2, "ionic", trav);
      k.box(foreU, av, baseY + abataH - 0.32, foreLen + 0.16, abataD + 0.12, 0.34, trav, TG_SURF.travertineAshlar);
      k.saggingGableRoof(foreU, av, baseY + abataH, foreLen, abataD, 0.78, {
        roofColor: shade(tile, 0.95), gableWallColor: trav, eaveOverhang: 0.2, segments: 2,
      });
    }

    // Sacred island cypresses, river-mist plinth moss & cella ivy
    for (const sv of [-1, 1]) {
      k.cypress(-halfL + 1.9, sv * (halfW - 1.65), baseY, 7.4);
      k.climbingIvy(bodyBackU + 1.4, sv * (cellaW * 0.5 + 0.12), topY, colH * 0.58, sv * (Math.PI / 2));
      k.mossCushions(podU, sv * (podW * 0.5 + 0.42), baseY + 0.05, podL * 0.55, 0.5, 5, 0.34);
    }
    k.mossCushions(foreU - 0.95, 0, baseY + 0.05, 2.6, 2.6, 5, 0.32);

    return k.out;
  },
};

export const MONUMENT_SHARD_M50: MonumentBlueprint[] = [
  SANTA_MARIA_TRASTEVERE,
  SAN_CRISOGONO,
  SANTA_CECILIA,
  TEMPLE_OF_AESCULAPIUS,
];
