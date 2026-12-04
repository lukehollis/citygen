// Tiny Glade Roman Urban Vernacular Shard v01 — Subura Five-Story Brick & Limewash Tenement Insula
// Modeled after the Insula dell'Ara Coeli (Capitoline foot, early 2nd c. CE), Casa di Diana at Ostia,
// and Severan Forma Urbis Romae fragments along the Clivus Suburanus & Argiletum (Regio IV):
// opus testaceum brick ground-floor tabernae with travertine jamb piers, mezzanine pergula windows,
// sloped terracotta pent roof (protectum), limewashed cenacula with travertine quoins & stringcourses,
// staggered cantilevered oak maenianum balconies with terracotta flowerboxes (hortuli), four
// deterministic gable/hip and recessed-or-offset attic silhouettes, central cortile cistern
// lightwell on deep lots, and hooded terracotta smoke vents on the ridge (no medieval chimney stacks).

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import {
  buildRomanWindowedWall,
  type RomanWallOpening,
} from "@/art-db/kit/windowedWall";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { cellNoise } from "@/worlds/cities/engine/rng";
import { FACADE, mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";

const LIMEWASH_TONES = [
  TG_ROMAN_PALETTE.limewashCream,
  TG_ROMAN_PALETTE.limewashOchre,
  TG_ROMAN_PALETTE.limewashApricot,
  TG_ROMAN_PALETTE.limewashRose,
] as const;

const DADO_TONES = [
  TG_ROMAN_PALETTE.pompeianRed,
  TG_ROMAN_PALETTE.pompeianOchre,
  TG_ROMAN_PALETTE.opusBrickDark,
] as const;

const AWNING_TONES = [
  TG_ROMAN_PALETTE.awningMadder,
  TG_ROMAN_PALETTE.awningSaffron,
  TG_ROMAN_PALETTE.awningWoad,
  TG_ROMAN_PALETTE.awningLinen,
] as const;

const BLOSSOM_TONES = ["#d96c5a", "#e8c45e", "#e69a74", "#c95848"] as const;
// Lime render over the brick: the city shader weathers it and wears it back at the corners and the foot.
const PLASTER_SURF = TG_SURF.renderOverBrick;
const SHUTTER_MODES = ["open", "half", "closed"] as const;

interface LocalRomanAnchor {
  u: number;
  v: number;
  y: number;
  width: number;
  height: number;
  turn: number;
  front: [number, number];
}

function emitRomanWall(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  width: number,
  height: number,
  thickness: number,
  turn: number,
  front: 1 | -1,
  color: string,
  surf: Surface,
  openings: RomanWallOpening[]
): LocalRomanAnchor[] {
  const result = buildRomanWindowedWall({
    c: k.at(u, v),
    y,
    width,
    height,
    thickness,
    rot: k.p.rot + turn,
    front,
    color,
    surf,
    openings,
  });
  k.out.push(...result.solids);
  const cs = Math.cos(k.p.rot);
  const sn = Math.sin(k.p.rot);
  return result.anchors.map(anchor => {
    const dx = anchor.c[0] - k.p.c[0];
    const dz = anchor.c[1] - k.p.c[1];
    return {
      u: dx * cs + dz * sn,
      v: -dx * sn + dz * cs,
      y: anchor.y,
      width: anchor.width,
      height: anchor.height,
      turn: anchor.rot - k.p.rot,
      front: [
        anchor.front[0] * cs + anchor.front[1] * sn,
        -anchor.front[0] * sn + anchor.front[1] * cs,
      ],
    };
  });
}

/** The four corners of a rectangle of half-sides hu, hv about the origin. */
function corners4(hu: number, hv: number): [number, number][] {
  return [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]];
}

function frontAnchor(anchors: LocalRomanAnchor[], u: number, y: number): LocalRomanAnchor {
  const anchor = anchors.find(candidate => Math.abs(candidate.u - u) < 0.01 && Math.abs(candidate.y - y) < 0.01);
  if (!anchor) throw new Error("Missing authored Roman opening anchor");
  return anchor;
}

function emitAnchoredShutters(
  k: TgCityKit,
  anchor: LocalRomanAnchor,
  mode: "open" | "half" | "closed",
  color: string,
  halfSide: -1 | 1 = 1
): void {
  if (mode === "closed") return;
  const leafW = Math.min(0.34, anchor.width * 0.38);
  const cs = Math.cos(anchor.turn);
  const sn = Math.sin(anchor.turn);
  for (const side of [-1, 1] as const) {
    if (mode === "half" && side !== halfSide) continue;
    const offset = side * (anchor.width / 2 + leafW / 2 + 0.1);
    k.chamferedBlock(
      anchor.u + offset * cs + anchor.front[0] * 0.035,
      anchor.v + offset * sn + anchor.front[1] * 0.035,
      anchor.y + 0.025,
      leafW,
      0.07,
      anchor.height - 0.05,
      shade(color, side > 0 ? 1.03 : 0.96),
      { bevel: 0.015, surf: TG_SURF.timberGrain, turn: anchor.turn, detail: true }
    );
  }
}

/** Alternating long-and-short travertine corner quoins locking all four exterior building angles. */
function emitExteriorQuoins(
  k: TgCityKit,
  bodyV: number,
  bodyW: number,
  bodyD: number,
  baseY: number,
  height: number,
  quoinColor: string
): void {
  if (height < 1.6) return;
  const courseH = 0.56;
  const nCourses = Math.min(24, Math.max(1, Math.floor((height - 0.16) / courseH)));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let idx = 0; idx < nCourses; idx++) {
        const longU = idx % 2 === 0;
        const qw = longU ? 0.52 : 0.32;
        const qd = longU ? 0.32 : 0.52;
        const qu = sx * (bodyW / 2 - qw / 2 + 0.045);
        const qv = bodyV + sz * (bodyD / 2 - qd / 2 + 0.045);
        const qc = shade(quoinColor, 0.94 + ((idx * 7 + sx + sz + 4) % 5) * 0.024);
        k.chamferedBlock(qu, qv, baseY + 0.08 + idx * courseH, qw, qd, courseH - 0.05, qc, {
          bevel: 0.035,
          surf: TG_SURF.travertineAshlar,
          detail: true,
        });
      }
    }
  }
}

/** Travertine perimeter stringcourse ring (hollow on cortile blocks so the lightwell stays open). */
function emitPerimeterBand(
  k: TgCityKit,
  bodyV: number,
  bodyW: number,
  bodyD: number,
  y: number,
  bandH: number,
  stoneColor: string,
  hasCortile: boolean,
  articulated = false
): void {
  const pad = 0.18;
  const emit = (u: number, v: number, w: number, d: number): void => {
    if (articulated) {
      k.layeredCornice(u, v, y, w, d, bandH, stoneColor, { projection: 0.1 });
    } else {
      k.chamferedBlock(u, v, y, w, d, bandH, stoneColor, {
        bevel: 0.025,
        surf: TG_SURF.travertineAshlar,
        detail: true,
      });
    }
  };
  if (!hasCortile) {
    emit(0, bodyV, bodyW + pad, bodyD + pad);
    return;
  }
  const stripT = 0.36;
  for (const sv of [-1, 1]) {
    emit(0, bodyV + sv * (bodyD / 2 + pad * 0.5 - stripT / 2), bodyW + pad, stripT);
  }
  for (const su of [-1, 1]) {
    emit(su * (bodyW / 2 + pad * 0.5 - stripT / 2), bodyV, stripT, Math.max(0.5, bodyD + pad - stripT * 2));
  }
}

/** Ground-floor Pompeian painted plaster dado applied cleanly to rear & flank exterior walls. */
function emitExteriorDado(
  k: TgCityKit,
  bodyV: number,
  bodyW: number,
  bodyD: number,
  vRear: number,
  fv: number,
  baseY: number,
  dadoH: number,
  dadoC: string
): void {
  const t = 0.1;
  // Rear exterior dado band tucked cleanly behind the stone corner quoins
  k.box(0, vRear + fv * 0.02, baseY, Math.max(1.0, bodyW - 0.08), t, dadoH, dadoC, undefined, undefined, 0, true);
  // Left & right flank exterior dado bands
  for (const su of [-1, 1]) {
    k.box(su * (bodyW / 2 - 0.02), bodyV, baseY, t, Math.max(1.0, bodyD - 0.4), dadoH, dadoC, undefined, undefined, 0, true);
  }
}

function buildSuburaTallInsula(ctx: VernacularBuildCtx): {
  solids: Solid[];
  chimneys?: [number, number, number][];
} {
  const L = Math.max(5.2, Number.isFinite(ctx.w) ? ctx.w : 16);
  const W = Math.max(5.0, Number.isFinite(ctx.d) ? ctx.d : 14);
  const floors = Math.max(4, Math.min(6, Math.round(Number.isFinite(ctx.floors) ? ctx.floors : 5)));
  const fh = Math.max(2.7, Math.min(4.0, Number.isFinite(ctx.floorH) ? ctx.floorH : 3.4));
  const y0 = Number.isFinite(ctx.y) ? ctx.y : 0;
  const totalWallH = floors * fh;

  const rot = Number.isFinite(ctx.rot) ? ctx.rot : 0;
  const k = new TgCityKit(
    { c: ctx.c, L, W, H: totalWallH, rot, y: y0 },
    ctx.rng
  );
  const fv = -Math.sin(rot) * ctx.front[0] + Math.cos(rot) * ctx.front[1] >= 0 ? 1 : -1;
  const frontTurn = fv > 0 ? 0 : Math.PI;
  const frontNormalAngle = fv > 0 ? Math.PI / 2 : -Math.PI / 2;
  const variant = k.rng.int(0, 3);
  const stairSide = k.rng.chance(0.5) ? -1 : 1;

  // Four coherent skyline families: street gable, hipped crown, recessed attic, and offset attic step.
  const wallTone = LIMEWASH_TONES[(variant + k.rng.int(0, 1)) % LIMEWASH_TONES.length];
  const roofTone = [0, 3, 1, 4][variant];
  const brickC = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.opusBrickDark, k.rng.range(0.08, 0.44));
  const travertineC = mix(TG_ROMAN_PALETTE.travertine, TG_ROMAN_PALETTE.travertineWarm, k.rng.range(0.0, 0.55));
  const upperWallC = mix(wallTone, ctx.wallColor, 0.34);
  const atticWallC = shade(mix(upperWallC, variant === 3 ? TG_ROMAN_PALETTE.limewashOchre : TG_ROMAN_PALETTE.limewashCream, 0.28), 1.02);
  const dadoC = k.rng.pick(DADO_TONES);
  const roofBaseC = mix(TG_ROMAN_PALETTE.kilnTiles[roofTone], ctx.roofColor, variant === 1 ? 0.16 : 0.24);
  const awningC = k.rng.pick(AWNING_TONES);
  const shutterC = mix(TG_ROMAN_PALETTE.agedOak, TG_ROMAN_PALETTE.darkTimber, k.rng.range(0.15, 0.65));

  // Strict lot-bounded setbacks keeping eaves, quoins, pent roof & maeniana inside [-L/2, +L/2] x [-W/2, +W/2]
  const eavePadU = Math.min(0.46, L * 0.065);
  const rearSetback = Math.min(0.46, W * 0.065);
  const frontSetback = Math.min(1.28, W * 0.145);

  const bodyW = Math.max(3.4, L - eavePadU * 2);
  const bodyD = Math.max(3.2, W - frontSetback - rearSetback);
  const bodyV = -fv * ((frontSetback - rearSetback) / 2);
  const vFront = bodyV + fv * (bodyD / 2);
  const vRear = bodyV - fv * (bodyD / 2);
  const roofOverhang = Math.max(0.12, Math.min(0.34, Math.min(eavePadU, rearSetback) - 0.1));

  // Roman vertical storey stratification: lofty vaulted taberna + pergula, mid cenacula, lower attic subtegulanea
  const groundH = fh * 1.18;
  const atticH = fh * 0.86;
  const midFloors = Math.max(1, floors - 2);
  const midTotalH = Math.max(fh, totalWallH - groundH - atticH);
  const midFloorH = midTotalH / Math.max(1, midFloors);
  const yGroundTop = y0 + groundH;
  const yMidTop = yGroundTop + midTotalH;
  const yTop = yMidTop + atticH;

  // Deep wide Subura lots wrap an open paved cortile lightwell (Insula dell'Ara Coeli / Casa di Diana)
  const wingT = Math.max(3.15, Math.min(4.1, Math.min(bodyW, bodyD) * 0.32));
  const courtW = bodyW - 2 * wingT;
  const courtD = bodyD - 2 * wingT;
  const hasCortile = bodyW >= 11.2 && bodyD >= 10.2 && courtW >= 3.0 && courtD >= 2.6;

  const hasSteppedAttic = variant >= 2;
  const atticScaleU = variant === 2 ? (hasCortile ? 0.86 : 0.76) : variant === 3 ? (hasCortile ? 0.78 : 0.68) : 1;
  const atticScaleV = variant === 2 ? (hasCortile ? 0.86 : 0.74) : 1;
  const atticW = (bodyW - 0.16) * atticScaleU;
  const atticD = (bodyD - 0.16) * atticScaleV;
  const atticU = variant === 3 ? stairSide * ((bodyW - 0.16) - atticW) * 0.5 : 0;
  const atticV = variant === 2 ? bodyV - fv * ((bodyD - 0.16) - atticD) * 0.5 : bodyV;
  const atticFront = atticV + fv * atticD * 0.5;
  const atticRear = atticV - fv * atticD * 0.5;
  const atticWingT = hasCortile
    ? Math.max(2.35, Math.min(wingT - 0.08, Math.min(atticW, atticD) * 0.32))
    : 0;

  // 1. Grounded travertine foundation plinth & street threshold apron seated cleanly at y0
  const apronExtra = Math.min(0.56, Math.max(0.24, frontSetback - 0.22));
  k.box(0, bodyV + fv * (apronExtra * 0.5 - 0.05), y0, bodyW + 0.16, bodyD + apronExtra + 0.1, 0.34, shade(travertineC, 0.94), TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);

  const midSurf = makeFacadeSurf(FACADE.insula, midFloorH, yGroundTop, 2.95, false);
  const atticSurf = makeFacadeSurf(FACADE.insula, atticH, yMidTop, 2.55, false);

  if (hasCortile) {
    const sideD = Math.max(0.6, bodyD - 2 * wingT + 0.08);
    const wings: [number, number, number, number][] = [
      [0, vFront - fv * (wingT / 2), bodyW, wingT],
      [0, vRear + fv * (wingT / 2), bodyW, wingT],
      [-(bodyW / 2 - wingT / 2), bodyV, wingT, sideD],
      [bodyW / 2 - wingT / 2, bodyV, wingT, sideD],
    ];
    for (const [wingIndex, [wu, wv, ww, wd]] of wings.entries()) {
      if (wingIndex !== 0) k.box(wu, wv, y0, ww, wd, groundH, brickC, TG_SURF.opusTestaceum);
      if (hasSteppedAttic) {
        k.box(wu, wv, yMidTop, ww - 0.08, wd - 0.08, 0.14, mix(roofBaseC, travertineC, 0.42), TG_SURF.brickHerringbone, TG_SURF.brickHerringbone);
      }
    }
    const inset = 0.08;
    const aWingT = Math.max(2.25, atticWingT - inset);
    const aSideD = Math.max(0.5, atticD - 2 * inset - 2 * aWingT + 0.08);
    const atticWings: [number, number, number, number][] = [
      [atticU, atticFront - fv * (inset + aWingT / 2), atticW - inset * 2, aWingT],
      [atticU, atticRear + fv * (inset + aWingT / 2), atticW - inset * 2, aWingT],
      [atticU - (atticW / 2 - inset - aWingT / 2), atticV, aWingT, aSideD],
      [atticU + (atticW / 2 - inset - aWingT / 2), atticV, aWingT, aSideD],
    ];
    for (const [wu, wv, ww, wd] of atticWings) {
      k.box(wu, wv, yMidTop, ww, wd, atticH, atticWallC, atticSurf);
    }
  } else {
    if (hasSteppedAttic) {
      k.box(0, bodyV, yMidTop, bodyW - 0.08, bodyD - 0.08, 0.14, mix(roofBaseC, travertineC, 0.42), TG_SURF.brickHerringbone, TG_SURF.brickHerringbone);
    }
    k.box(atticU, atticV, yMidTop, atticW, atticD, atticH, atticWallC, atticSurf);
  }

  if (hasSteppedAttic) {
    const parapetY = yMidTop + 0.12;
    for (const sv of [-1, 1]) {
      if (variant === 2 && sv === -fv) continue;
      const pv = bodyV + sv * (bodyD / 2 - 0.14);
      const exposedW = variant === 3 ? bodyW - atticW - 0.18 : bodyW - 0.12;
      const parapetU = variant === 3 ? -stairSide * (bodyW - exposedW) * 0.5 : 0;
      k.box(parapetU, pv, parapetY, exposedW, 0.24, 0.58, atticWallC, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(parapetU, pv, parapetY + 0.58, exposedW + 0.06, 0.3, 0.08, roofBaseC, TG_SURF.terracottaRoof, undefined, 0, true);
    }
    for (const su of [-1, 1]) {
      if (variant === 3 && su === stairSide) continue;
      const pu = su * (bodyW / 2 - 0.14);
      k.box(pu, bodyV, parapetY, 0.24, bodyD - 0.56, 0.58, atticWallC, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(pu, bodyV, parapetY + 0.58, 0.3, bodyD - 0.5, 0.08, roofBaseC, TG_SURF.terracottaRoof, undefined, 0, true);
    }
  }

  // Exterior Pompeian dado on flank/rear walls (never obstructing the central cortile) & travertine quoins
  emitExteriorDado(k, bodyV, bodyW, bodyD, vRear, fv, y0 + 0.34, Math.min(1.02, groundH * 0.26), dadoC);
  emitExteriorQuoins(k, bodyV, bodyW, bodyD, y0 + 0.34, variant === 0 ? groundH + midTotalH - 0.34 : groundH - 0.34, travertineC);

  // Projecting travertine belt cornice above ground tabernae, mid-floor stringcourses, and attic belt
  emitPerimeterBand(k, bodyV, bodyW, bodyD, yGroundTop - 0.18, 0.3, travertineC, hasCortile, variant === 0);
  if (hasCortile && variant === 0) {
    for (let fl = 1; fl < midFloors; fl++) {
      emitPerimeterBand(k, bodyV, bodyW, bodyD, yGroundTop + fl * midFloorH - 0.08, 0.18, travertineC, true);
    }
  }
  emitPerimeterBand(
    k,
    bodyV,
    bodyW,
    bodyD,
    yMidTop - 0.12,
    variant === 0 ? 0.32 : 0.18,
    variant === 0 ? shade(travertineC, 0.96) : mix(travertineC, upperWallC, 0.42),
    hasCortile,
    variant === 0
  );

  // Exposed dark-oak rafter-tail corbels running beneath the front & rear eaves
  const nRafters = Math.max(4, Math.min(14, Math.round(atticW / 1.35)));
  for (let i = 0; i < nRafters; i++) {
    const ru = atticU - atticW / 2 + 0.45 + ((atticW - 0.9) * i) / Math.max(1, nRafters - 1);
    for (const side of [-1, 1]) {
      k.box(ru, atticV + side * (atticD / 2 + 0.04), yTop - 0.2, 0.14, 0.3, 0.16, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
  }
  for (const side of [-1, 1]) {
    k.layeredCornice(atticU, atticV + side * (atticD / 2 + 0.02), yTop - 0.38, atticW + 0.08, 0.16, 0.36, travertineC, {
      projection: 0.1,
      modillions: variant === 0 && side === fv,
    });
    k.layeredCornice(atticU + side * (atticW / 2 + 0.02), atticV, yTop - 0.38, 0.16, atticD - 0.12, 0.36, travertineC, {
      projection: 0.08,
    });
  }

  // 2. Central Cortile Lightwell (paved court, brick rear loggia arcade, travertine cistern puteal, moss & ivy)
  if (hasCortile) {
    k.box(0, bodyV, y0, courtW + 0.12, courtD + 0.12, 0.36, "#cfc3ad", TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
    if (courtW >= 4.2) {
      const nInnerArch = Math.max(2, Math.min(4, Math.round(courtW / 2.2)));
      const innerBay = courtW / Math.max(1, nInnerArch);
      const innerAw = Math.min(1.45, innerBay * 0.62);
      const innerAh = Math.max(0.8, Math.min(groundH * 0.56, groundH - innerAw / 2 - 0.48));
      k.arcade(0, bodyV - fv * (courtD / 2 - 0.26), y0 + 0.35, courtW - 0.2, 0.42, groundH - 0.44, nInnerArch, innerAw, innerAh, shade(brickC, 0.94), 0, TG_SURF.opusTestaceum, true);
    }
    const putR = Math.min(0.86, Math.min(courtW, courtD) * 0.19);
    k.cyl(0, bodyV, y0 + 0.35, putR * 1.18, 0.2, shade(travertineC, 0.93), 8, putR * 1.12, TG_SURF.travertineAshlar, undefined, true);
    k.cyl(0, bodyV, y0 + 0.53, putR, 0.68, travertineC, 10, putR * 0.96, TG_SURF.travertineAshlar, undefined, true);
    k.cyl(0, bodyV, y0 + 0.97, putR * 0.76, 0.26, TG_ROMAN_PALETTE.ceruleanWater, 10, putR * 0.76, undefined, undefined, true);
    k.mossCushions(0, bodyV, y0 + 0.38, putR * 2.2, putR * 2.2, 5, 0.25);
    k.climbingIvy(-(courtW / 2 - 0.34), bodyV - fv * (courtD / 2 - 0.14), y0 + 0.38, Math.min(7.0, groundH + midFloorH * 1.1), frontNormalAngle);
    // potted bay and myrtle at the lightwell's corners (no random draws: a position hash picks them)
    if (courtW >= 3.4 && courtD >= 3.0) {
      const [hx, hz] = k.at(0, bodyV);
      corners4(courtW / 2 - 0.45, courtD / 2 - 0.45).forEach(([cu, cv], i) => {
        const h = cellNoise(Math.round(hx * 4) + i * 7, Math.round(hz * 4), 61);
        if (h < 0.35) return;
        k.plant(h > 0.8 ? "pot-laurel" : h > 0.6 ? "pot-rose" : "pot-myrtle", cu, bodyV + cv, y0 + 0.36, 0, 0.85 + h * 0.2);
      });
    }
  }

  // 3. Street-Front Opus Testaceum Tabernae, Travertine Jamb Piers, Terracotta Pent Roof & Mezzanine Pergulae
  const stairBayW = bodyW >= 8.0 ? 1.65 : 0;
  const shopSpanW = Math.max(2.4, bodyW - 0.68 - stairBayW);
  const nShops = Math.max(1, Math.min(5, Math.round(shopSpanW / 2.95)));
  const shopStartU = stairSide < 0 ? -bodyW / 2 + 0.34 + stairBayW : -bodyW / 2 + 0.34;
  const shopBayW = shopSpanW / Math.max(1, nShops);
  const shopH = groundH * 0.6;
  const pierD = Math.min(0.36, frontSetback * 0.35);
  const pierCenterV = vFront + fv * (pierD * 0.5);
  const pentD = Math.min(1.04, Math.max(0.5, frontSetback - 0.2));
  const pentY = y0 + shopH + 0.22;
  const pentH = Math.min(0.34, pentD * 0.34);
  const hasFoodShop =
    ctx.trade === "thermopolium" ||
    ctx.trade === "caupona" ||
    ctx.trade === "pistrinum" ||
    ctx.trade === "baker" ||
    ctx.trade === "cookshop" ||
    ctx.trade === "tavern" ||
    k.rng.chance(0.45);

  const wallT = 0.44;
  const frontWallV = vFront - fv * wallT / 2;
  const stairU = stairSide < 0 ? -bodyW / 2 + 0.34 + stairBayW * 0.5 : bodyW / 2 - 0.34 - stairBayW * 0.5;
  const stairDoorW = 1.02;
  const stairDoorH = Math.min(2.25, shopH * 0.92);
  const lowerOpenings: RomanWallOpening[] = [];
  const mezzanineOpenings: RomanWallOpening[] = [];
  const pergulaY = pentY + pentH + 0.08;
  const pergulaH = Math.min(0.54, yGroundTop - 0.26 - pergulaY);
  for (let i = 0; i < nShops; i++) {
    const bu = shopStartU + (i + 0.5) * shopBayW;
    const openW = Math.max(1.1, shopBayW - 0.48);
    lowerOpenings.push({
      u: bu,
      width: openW,
      bottom: 0.26,
      height: shopH - 0.24,
      frame: true,
      leafColor: "#291e1a",
    });
    if (pergulaH >= 0.28) {
      mezzanineOpenings.push({
        u: bu,
        width: openW * 0.54,
        bottom: pergulaY - pentY,
        height: pergulaH,
        frame: true,
        leafColor: "#302830",
      });
    }
  }
  if (stairBayW > 0) {
    lowerOpenings.push({
      u: stairU,
      width: stairDoorW,
      bottom: 0.28,
      height: stairDoorH,
      frame: true,
      leafColor: TG_ROMAN_PALETTE.darkTimber,
    });
  }
  const lowerAnchors = emitRomanWall(k, 0, frontWallV, y0, bodyW, pentY - y0, wallT, 0, fv, brickC, TG_SURF.opusTestaceum, lowerOpenings);
  const mezzanineAnchors = emitRomanWall(k, 0, frontWallV, pentY, bodyW, yGroundTop - pentY, wallT, 0, fv, brickC, TG_SURF.opusTestaceum, mezzanineOpenings);

  // Thick inner/rear walls, end walls, and floor plates preserve the building's structural volume.
  if (hasCortile) {
    const frontWingV = vFront - fv * wingT / 2;
    k.box(0, vFront - fv * (wingT - 0.17), y0, bodyW, 0.34, groundH, brickC, TG_SURF.opusTestaceum);
    for (const side of [-1, 1]) {
      k.box(side * (bodyW / 2 - wallT / 2), frontWingV, y0, wallT, wingT, groundH, brickC, TG_SURF.opusTestaceum);
    }
    k.box(0, frontWingV, yGroundTop - 0.18, bodyW, wingT, 0.18, brickC, TG_SURF.opusTestaceum);
  } else {
    k.box(0, vRear + fv * wallT / 2, y0, bodyW, wallT, groundH, brickC, TG_SURF.opusTestaceum);
    for (const side of [-1, 1]) {
      k.box(side * (bodyW / 2 - wallT / 2), bodyV, y0, wallT, bodyD - wallT * 2, groundH, brickC, TG_SURF.opusTestaceum);
    }
    k.box(0, bodyV, yGroundTop - 0.18, bodyW, bodyD, 0.18, brickC, TG_SURF.opusTestaceum);
  }

  for (let i = 0; i < nShops; i++) {
    const bu = shopStartU + (i + 0.5) * shopBayW;
    const openW = Math.max(1.1, shopBayW - 0.48);

    const shopAnchor = frontAnchor(lowerAnchors, bu, y0 + 0.26);
    emitAnchoredShutters(k, shopAnchor, "open", shutterC, i % 2 === 0 ? -1 : 1);
    k.chamferedBlock(shopAnchor.u, shopAnchor.v + shopAnchor.front[1] * 0.22, y0, openW + 0.18, 0.42, 0.28, shade(travertineC, 0.96), {
      bevel: 0.035,
      surf: TG_SURF.travertineAshlar,
      detail: true,
    });

    if (pergulaH >= 0.28) {
      const pergulaAnchor = frontAnchor(mezzanineAnchors, bu, pergulaY);
      if ((i + variant) % 3 === 0) {
        emitAnchoredShutters(k, pergulaAnchor, "half", shutterC, i % 2 === 0 ? -1 : 1);
      }
      k.box(
        pergulaAnchor.u + pergulaAnchor.front[0] * 0.025,
        pergulaAnchor.v + pergulaAnchor.front[1] * 0.025,
        pergulaAnchor.y + 0.02,
        0.055,
        0.06,
        pergulaAnchor.height - 0.04,
        TG_ROMAN_PALETTE.agedOak,
        TG_SURF.timberGrain,
        undefined,
        pergulaAnchor.turn,
        true
      );
    }

    // Thermopolium marble counter and clustered terracotta amphorae.
    const foodBay = stairSide < 0 ? 0 : nShops - 1;
    if ((hasFoodShop && i === foodBay) || (nShops >= 3 && i === nShops - 1 - foodBay && k.rng.chance(0.55))) {
      const cntW = Math.min(1.65, openW * 0.56);
      k.chamferedBlock(shopAnchor.u - 0.12, shopAnchor.v + shopAnchor.front[1] * 0.22, y0 + 0.26, cntW, 0.34, 0.84, dadoC, { bevel: 0.045, detail: true });
      k.chamferedBlock(shopAnchor.u - 0.12, shopAnchor.v + shopAnchor.front[1] * 0.23, y0 + 1.1, cntW + 0.08, 0.4, 0.09, TG_ROMAN_PALETTE.carraraMarble, {
        bevel: 0.025,
        top: TG_SURF.marblePaving,
        detail: true,
      });
    }
    if (k.rng.chance(0.52) && frontSetback >= 0.72) {
      const sideSign = i % 2 === 0 ? 1 : -1;
      const jarU = bu + openW * 0.3 * sideSign;
      const jarV = vFront + fv * Math.min(0.46, frontSetback - 0.32);
      k.cyl(jarU, jarV, y0 + 0.28, 0.18, 0.56, TG_ROMAN_PALETTE.kilnTiles[2], 8, 0.11, TG_SURF.terracottaRoof, undefined, true);
      k.cyl(jarU - 0.24 * sideSign, jarV - fv * 0.06, y0 + 0.28, 0.14, 0.42, TG_ROMAN_PALETTE.kilnTiles[0], 7, 0.09, TG_SURF.terracottaRoof, undefined, true);
    }
  }

  // Chamfered plinths, substantial shafts, and impost caps divide the ground-floor tabernae.
  for (let i = 0; i <= nShops; i++) {
    const pu = shopStartU + i * shopBayW;
    k.articulatedPier(pu, pierCenterV, y0, 0.44, pierD, shopH + 0.22, travertineC, {
      baseH: 0.32,
      capH: 0.2,
    });
  }

  // Dedicated street stairwell ostium entrance to the upper tenement flats
  if (stairBayW > 0) {
    const anchor = frontAnchor(lowerAnchors, stairU, y0 + 0.28);
    k.supportedSteps(anchor.u + anchor.front[0] * 0.25, anchor.v + anchor.front[1] * 0.25, y0, stairDoorW + 0.38, 0.28, 0.5, {
      turn: anchor.turn,
      color: travertineC,
      steps: 2,
      cheeks: frontSetback >= 0.9,
    });
  }

  // 4. Terracotta Pent Roof (Protectum) on Oak Knee-Braces + Sun-Bleached Striped Linen Shop Awning
  const pentW = Math.min(bodyW - 0.12, shopSpanW + 0.5);
  const pentU = shopStartU + shopSpanW * 0.5;
  const pentV = vFront + fv * (pentD * 0.5);

  k.box(pentU, pentV, pentY - 0.12, pentW, pentD * 0.92, 0.14, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  const nCorbels = Math.max(3, Math.min(10, Math.round(pentW / 1.9)));
  for (let i = 0; i < nCorbels; i++) {
    const cu = pentU - pentW / 2 + 0.3 + ((pentW - 0.6) * i) / Math.max(1, nCorbels - 1);
    k.box(cu, vFront + fv * (pentD * 0.42), pentY - 0.44, 0.14, pentD * 0.78, 0.34, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }
  const pentSegs = pentW > 7 ? 2 : 1;
  const pentSegW = pentW / pentSegs;
  for (let s = 0; s < pentSegs; s++) {
    const segU = pentU + (s - (pentSegs - 1) / 2) * pentSegW;
    k.gable(segU, pentV, pentY + 0.02, pentSegW + 0.03, pentD, pentH, mix(roofBaseC, k.pickKilnTile(), 0.35), TG_SURF.terracottaRoof, travertineC, 0, true);
    k.ridgeTiles(segU, pentV, pentY + pentH - 0.01, pentSegW, shade(roofBaseC, 0.9), 0);
  }
  k.eaveCourse(pentU, vFront + fv * (pentD - 0.09), pentY, pentW, shade(roofBaseC, 0.96), frontTurn);
  if (ctx.shop || k.rng.chance(0.65)) {
    const awBay = Math.min(nShops - 1, k.rng.int(0, Math.max(0, nShops - 1)));
    const awU = shopStartU + (awBay + 0.5) * shopBayW;
    const awD = Math.min(0.88, pentD * 0.86);
    const awW = Math.max(1.2, shopBayW * 0.84);
    for (const sSide of [-1, 1]) {
      k.box(awU + sSide * (awW * 0.44), vFront + fv * (awD * 0.45 + 0.04), pentY - 0.34, 0.07, awD * 0.88, 0.08, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
    k.box(awU, vFront + fv * (awD + 0.04), pentY - 0.32, awW + 0.08, 0.07, 0.07, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    k.gable(awU, vFront + fv * (awD * 0.5 + 0.04), pentY - 0.30, awW, awD, 0.24, awningC, TG_SURF.linenCloth, shade(awningC, 0.88), 0, true);
  }

  // 5. Staggered Cantilevered Oak Maenianum Balconies with Flowerboxes & Travertine Corbel Pads
  const balcD = Math.min(0.98, Math.max(0.48, frontSetback - 0.24));
  const balcV = vFront + fv * (balcD * 0.5 - 0.04);

  const balc2W = Math.max(2.3, Math.min(bodyW * 0.62, shopSpanW * 0.82));
  const balc2U = Math.max(-bodyW / 2 + balc2W / 2 + 0.25, Math.min(bodyW / 2 - balc2W / 2 - 0.25, pentU));
  const balc2Y = yGroundTop + 0.14;

  const facadeBays = Math.max(2, Math.min(3, nShops));
  const facadeSpan = bodyW - 1.2;
  const outerSideD = hasCortile ? Math.max(0.6, bodyD - 2 * wingT + 0.08) : bodyD - wallT * 2;
  for (let fl = 0; fl < midFloors; fl++) {
    const floorY = yGroundTop + fl * midFloorH;
    const winH = Math.min(1.28, midFloorH * 0.42);
    const winBottom = Math.min(0.88, midFloorH * 0.27);
    const frontSpecs: {
      opening: RomanWallOpening;
      mode: "open" | "half" | "closed";
      planter: boolean;
    }[] = [];
    if (fl === 0) {
      frontSpecs.push({
        opening: {
          u: balc2U,
          width: 0.96,
          bottom: balc2Y + 0.2 - floorY,
          height: Math.min(1.92, midFloorH * 0.66),
          frame: true,
          leafColor: TG_ROMAN_PALETTE.darkTimber,
        },
        mode: "closed",
        planter: false,
      });
    }
    for (let i = 0; i < facadeBays; i++) {
      const wu = -facadeSpan / 2 + (facadeSpan * (i + 0.5)) / facadeBays;
      if (fl === 0 && Math.abs(wu - balc2U) < balc2W / 2 + 0.42) continue;
      const mode = SHUTTER_MODES[(i + fl + variant) % SHUTTER_MODES.length];
      frontSpecs.push({
        opening: {
          u: wu,
          width: Math.min(0.88, facadeSpan / facadeBays * 0.38),
          bottom: winBottom,
          height: winH,
          frame: true,
          leafColor: mode === "closed" ? shutterC : "#302a30",
        },
        mode,
        planter: (i + fl * 2 + variant) % 5 === 1,
      });
    }
    const frontAnchors = emitRomanWall(k, 0, frontWallV, floorY, bodyW, midFloorH, wallT, 0, fv, upperWallC, PLASTER_SURF, frontSpecs.map(spec => spec.opening));
    for (const spec of frontSpecs) {
      const anchor = frontAnchor(frontAnchors, spec.opening.u, floorY + spec.opening.bottom);
      emitAnchoredShutters(k, anchor, spec.mode, shutterC, variant % 2 === 0 ? -1 : 1);
      if (spec.planter) {
        k.windowBox(
          anchor.u + anchor.front[0] * 0.16,
          anchor.v + anchor.front[1] * 0.16,
          anchor.y - 0.22,
          Math.min(0.82, anchor.width * 1.05),
          { turn: anchor.turn, blossomColors: BLOSSOM_TONES }
        );
      }
    }

    const rearSpecs: { opening: RomanWallOpening; mode: "open" | "half" | "closed" }[] = [];
    if (fl === 0 || fl === midFloors - 1) {
      for (let i = 0; i < 2; i++) {
        const mode = SHUTTER_MODES[(i + fl + variant + 1) % SHUTTER_MODES.length];
        rearSpecs.push({
          opening: {
            u: -bodyW * 0.32 + bodyW * 0.64 * i,
            width: 0.74,
            bottom: winBottom,
            height: winH * 0.92,
            frame: true,
            leafColor: mode === "closed" ? shutterC : "#302a30",
          },
          mode,
        });
      }
    }
    const rearAnchors = emitRomanWall(k, 0, vRear + fv * wallT / 2, floorY, bodyW, midFloorH, wallT, 0, fv > 0 ? -1 : 1, upperWallC, PLASTER_SURF, rearSpecs.map(spec => spec.opening));
    rearSpecs.forEach((spec, index) => emitAnchoredShutters(k, rearAnchors[index], spec.mode, shutterC, index % 2 === 0 ? -1 : 1));

    for (const side of [-1, 1] as const) {
      const selected = (fl + variant) % 2 === 0 && side === (fl % 2 === 0 ? -1 : 1);
      const mode = fl % 2 === 0 ? "open" : "half";
      const sideOffset = (fl % 2 === 0 ? -1 : 1) * outerSideD * 0.18;
      const openings: RomanWallOpening[] = selected ? [{
        u: sideOffset,
        width: 0.72,
        bottom: winBottom,
        height: winH * 0.9,
        frame: true,
        leafColor: "#302a30",
      }] : [];
      const anchors = emitRomanWall(
        k,
        side * (bodyW / 2 - wallT / 2),
        bodyV,
        floorY,
        outerSideD,
        midFloorH,
        wallT,
        Math.PI / 2,
        side > 0 ? -1 : 1,
        upperWallC,
        PLASTER_SURF,
        openings
      );
      if (selected) emitAnchoredShutters(k, anchors[0], mode, shutterC, side);
    }

    if (hasCortile) {
      const frontWingV = vFront - fv * wingT / 2;
      const rearWingV = vRear + fv * wingT / 2;
      k.box(0, vFront - fv * (wingT - 0.16), floorY, bodyW, 0.32, midFloorH, upperWallC, midSurf);
      k.box(0, vRear + fv * (wingT - 0.16), floorY, bodyW, 0.32, midFloorH, upperWallC, midSurf);
      for (const side of [-1, 1]) {
        k.box(side * (courtW / 2 + 0.16), bodyV, floorY, 0.32, outerSideD, midFloorH, upperWallC, midSurf);
        k.box(side * (bodyW / 2 - wallT / 2), frontWingV, floorY, wallT, wingT, midFloorH, brickC, TG_SURF.opusTestaceum);
        k.box(side * (bodyW / 2 - wallT / 2), rearWingV, floorY, wallT, wingT, midFloorH, brickC, TG_SURF.opusTestaceum);
        k.box(side * (bodyW / 2 - wingT / 2), bodyV, floorY - 0.14, wingT, outerSideD, 0.14, upperWallC, PLASTER_SURF);
      }
      k.box(0, frontWingV, floorY - 0.14, bodyW, wingT, 0.14, upperWallC, PLASTER_SURF);
      k.box(0, rearWingV, floorY - 0.14, bodyW, wingT, 0.14, upperWallC, PLASTER_SURF);
    } else {
      k.box(0, bodyV, floorY - 0.14, bodyW, bodyD, 0.14, upperWallC, PLASTER_SURF);
    }
  }

  k.maenianum(balc2U, balcV, balc2Y, balc2W, balcD, frontTurn, {
    planterOffset: variant % 2 === 0 ? -balc2W * 0.18 : balc2W * 0.18,
    blossomColors: BLOSSOM_TONES,
  });
  if (midFloors >= 2) {
    const balc3Y = yGroundTop + midFloorH + 0.1;
    const balc3D = balcD * 0.9;
    const balc3V = vFront + fv * (balc3D * 0.5 - 0.04);
    if (bodyW >= 11.4 && variant === 0) {
      const twinW = Math.max(2.3, Math.min(3.6, bodyW * 0.25));
      for (const side of [-1, 1]) {
        const tu = side * (bodyW * 0.29);
        k.maenianum(tu, balc3V, balc3Y, twinW, balc3D, frontTurn, {
          planterOffset: side * twinW * 0.18,
          blossomColors: BLOSSOM_TONES,
        });
      }
    } else {
      const offW = Math.max(2.2, Math.min(3.8, bodyW * 0.44));
      const offU = stairSide * Math.min(bodyW * 0.22, Math.max(0, bodyW / 2 - offW / 2 - 0.3));
      k.maenianum(offU, balc3V, balc3Y, offW, balc3D, frontTurn, {
        planter: (variant + midFloors) % 2 === 0,
        blossomColors: BLOSSOM_TONES,
      });
    }
  }

  if (midFloors >= 3) {
    const balc4Y = yGroundTop + midFloorH * 2 + 0.1;
    const balc4W = Math.max(2.2, Math.min(3.4, bodyW * 0.28));
    const balc4D = balcD * 0.8;
    const balc4V = vFront + fv * (balc4D * 0.5 - 0.04);
    const balc4U = -stairSide * Math.min(bodyW * 0.14, Math.max(0, bodyW / 2 - balc4W / 2 - 0.4));
    k.maenianum(balc4U, balc4V, balc4Y, balc4W, balc4D, frontTurn, {
      planterOffset: -stairSide * balc4W * 0.16,
      blossomColors: BLOSSOM_TONES,
    });
  }

  // Ground-contact wear and narrow drains follow the masonry feet without crossing door approaches.
  for (const side of [-1, 1]) {
    k.groundContact(side * (bodyW / 2 + 0.04), bodyV, y0 + 0.02, Math.max(1.2, bodyD - 0.7), {
      turn: side > 0 ? -Math.PI / 2 : Math.PI / 2,
      color: travertineC,
      depth: 0.2,
      drain: side === stairSide,
    });
  }
  k.groundContact(0, vRear - fv * 0.04, y0 + 0.02, Math.max(1.4, bodyW - 0.9), {
    turn: frontTurn + Math.PI,
    color: travertineC,
    depth: 0.18,
  });

  // 6. Full gables, hipped crowns, or smaller attic roofs above exposed solarium terraces
  let mainRoofH: number;
  const hippedCrown = variant === 1 || variant === 2;
  const emitMainRoof = (
    u: number,
    v: number,
    roofY: number,
    len: number,
    span: number,
    roofH: number,
    turn: number,
    roofC: string,
    antefixes: boolean
  ): void => {
    if (hippedCrown) {
      k.hippedTileRoof(u, v, roofY, len + roofOverhang * 2, span + roofOverhang * 2, roofH, roofC, turn);
      return;
    }
    k.saggingGableRoof(u, v, roofY, len, span, roofH, {
      roofColor: roofC,
      gableWallColor: atticWallC,
      turn,
      eaveOverhang: roofOverhang,
      segments: len > 11.5 ? 3 : 2,
      antefixes,
    });
  };

  if (hasCortile) {
    const rWingT = atticWingT;
    mainRoofH = Math.max(1.05, Math.min(1.95, rWingT * (variant === 1 ? 0.3 : 0.38)));
    emitMainRoof(atticU, atticFront - fv * (atticWingT / 2), yTop, atticW, rWingT, mainRoofH, 0, roofBaseC, true);
    emitMainRoof(atticU, atticRear + fv * (atticWingT / 2), yTop, atticW, rWingT, mainRoofH, 0, mix(roofBaseC, k.pickKilnTile(), 0.38), false);
    const sideRidgeSpan = Math.max(1.2, atticD - atticWingT - 2 * roofOverhang);
    for (const side of [-1, 1]) {
      emitMainRoof(atticU + side * (atticW / 2 - atticWingT / 2), atticV, yTop - 0.015, sideRidgeSpan, rWingT, mainRoofH - 0.015, Math.PI / 2, mix(roofBaseC, k.pickKilnTile(), 0.42), false);
    }
  } else {
    const alongStreet = atticW >= atticD * 0.85;
    const span = alongStreet ? atticD : atticW;
    const len = alongStreet ? atticW : atticD;
    mainRoofH = Math.max(1.15, Math.min(2.45, span * (variant === 1 ? 0.23 : 0.28)));
    emitMainRoof(atticU, atticV, yTop, len, span, mainRoofH, alongStreet ? 0 : Math.PI / 2, roofBaseC, true);
  }

  // 7. Smoke vents on the ridge: an insula had no chimney stacks (they are medieval); its braziers and hearths smoked
  // out through hooded vent tiles, windows and the lightwell. The vent sits on the main roof's ridge.
  const chimneys: [number, number, number][] = [];
  const ridgeY = yTop + mainRoofH - 0.12;
  const ventTile = mix(roofBaseC, TG_ROMAN_PALETTE.kilnTiles[3], 0.5);
  if (hasCortile) {
    // the wing roofs' ridges run along u, half a wing in from the front and rear
    const ridgeHalf = hippedCrown ? Math.max(0, (atticW - atticWingT) / 2 - 0.6) : atticW / 2 - 1.2;
    const ventOff = -stairSide * Math.min(ridgeHalf, Math.max(0.6, atticW * 0.26));
    chimneys.push(k.roofSmokeVent(atticU + ventOff, atticRear + fv * (atticWingT / 2), ridgeY, 0, 1.0, ventTile));
    if (bodyW >= 13.0 && k.rng.chance(0.58)) {
      chimneys.push(k.roofSmokeVent(atticU - ventOff * 0.6, atticFront - fv * (atticWingT / 2), ridgeY, 0, 0.85, mix(roofBaseC, TG_ROMAN_PALETTE.kilnTiles[2], 0.5)));
    }
  } else if (hippedCrown) {
    // a hip's ridge runs along its longer side between the hips; a square hip has only its apex
    const alongStreet = atticW >= atticD * 0.85;
    const len = alongStreet ? atticW : atticD;
    const span = alongStreet ? atticD : atticW;
    const off = Math.min(Math.max(0, (len - span) / 2 - 0.5), 1.4) * (stairSide > 0 ? -1 : 1);
    chimneys.push(k.roofSmokeVent(alongStreet ? atticU + off : atticU, alongStreet ? atticV : atticV + off, ridgeY, alongStreet ? 0 : Math.PI / 2, 1.0, ventTile));
  } else {
    const alongStreet = atticW >= atticD * 0.85;
    const len = alongStreet ? atticW : atticD;
    const off = Math.min(len / 2 - 1.2, Math.max(0.6, len * 0.22)) * (stairSide > 0 ? -1 : 1);
    chimneys.push(k.roofSmokeVent(alongStreet ? atticU + off : atticU, alongStreet ? atticV : atticV + off, ridgeY, alongStreet ? 0 : Math.PI / 2, 1.0, ventTile));
  }

  // 8. Cozy Tiny Glade Botanical Accents (Damp Plinth Moss Cushions & Climbing Hedera Ivy)
  k.mossCushions(stairSide * (bodyW / 2 - 0.82), vFront + fv * Math.min(0.28, frontSetback * 0.35), y0 + 0.34, 0.56, 0.22, 3, 0.22);
  k.mossCushions(-stairSide * (bodyW / 2 - 0.78), vFront + fv * Math.min(0.32, pentD * 0.45), pentY + 0.04, 0.46, 0.24, 2, 0.2);
  if (frontSetback >= 0.76 && bodyW >= 5.2) {
    k.climbingIvy(stairSide * Math.max(0, bodyW / 2 - 0.92), vFront, y0 + 0.36, Math.min(6.2, groundH + midFloorH * 0.7), frontNormalAngle);
  }

  const solids: Solid[] = k.out;
  return { solids, chimneys };
}

export const VERNACULAR_SHARD_V01: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v01-subura-insula-tall",
      title: "Subura Five-Story Brick & Limewash Tenement Insula",
      latinName: "Insula Suburana (Cenacula et Tabernae)",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-50, 476],
      dimensionsM: [16, 14, 19.6],
      materials: [
        "Opus testaceum fired brick (ground tabernae & kitchen flue stack)",
        "Tivoli travertine ashlar (foundation plinth, jamb piers, corner quoins, stringcourses, cortile puteal)",
        "Warm Roman limewash intonaco plaster & Pompeian ochre/red painted dado",
        "6-swatch kiln-fired terracotta tegulae & imbrices roof tiles",
        "Aged oak beams, knee-brace corbels & cantilevered maenianum balcony joinery",
        "Sun-bleached plant-dyed striped linen shop awnings (vela)",
      ],
      tinyGladeDetails: [
        "Opus testaceum ground-floor tabernae with deep framed reveals, folded shutters, chamfered travertine piers, and mezzanine pergula loft windows",
        "Sloped kiln-terracotta pent roof (protectum) on oak knee-braces with discrete ridge imbrices, striped linen awnings, marble-topped counters, and terracotta amphorae",
        "Staggered cantilevered oak maenianum balconies with stepped corbels, open balustrades, and blooming terracotta herb boxes (hortuli)",
        "Ground-storey travertine corner quoins, Pompeian exterior dado, and quiet floor belts; full-height dressed masonry is reserved for the richer variant",
        "Four deterministic silhouettes: sagging street gables, hipped crowns, centered recessed attics, and offset attic steps with tiled solarium terraces",
        "Layered eave cornices, exposed oak rafter tails, antefixes, individual ridge tiles, and terracotta-capped parapets without a generic roof dormer",
        "Small shuttered cenacula windows assembled as true masonry apertures with anchored leaves and plant boxes, grounded stair thresholds, worn socles, and narrow runoff drains",
        "Central cobble-paved cortile lightwell with brick loggia arcade and travertine rainwater cistern wellhead (on lots >= 13m)",
        "Hooded terracotta ridge smoke vents (no chimney stacks: Roman insulae vented braziers through roof tiles and the lightwell)",
        "3D bryophyte moss cushions on damp travertine ledges and climbing Hedera ivy flanking the stairwell entrance",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 2.8.17 (multi-storey brick-faced concrete Roman insulae)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), Insula dell'Ara Coeli (pp. 262-264)",
        "Lanciani, Forma Urbis Romae (1893-1901), pl. 22-23 (Subura & Clivus Suburanus taberna blocks)",
        "Steinby (ed.), LTUR III (1996), s.v. Insula Ara Coeli & Subura",
        "Platner & Ashby, Topographical Dictionary of Ancient Rome (1929), s.v. Subura & Argiletum",
        "Strabo, Geography 5.3.7; Tacitus, Annals 15.43; Juvenal, Satire 3.190-202 (70/60 Roman foot height limits & attic cenacula)",
      ],
      districtTag: "Subura",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 10508,
        triangleCount: 5080,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Sanitized TgCityKit frame inputs, expanded Mused food-trade detection, nudged cortile side-wing roofs to eliminate valley Z-fighting.",
      },
    },
    cultures: ["roman"],
    matches: (ctx: VernacularBuildCtx) =>
      ctx.floors >= 4 &&
      ctx.density >= 0.7 &&
      ctx.w >= 6.0 &&
      ctx.d >= 5.5 &&
      ctx.use !== "palace" &&
      ctx.use !== "religious" &&
      ctx.use !== "military" &&
      ctx.use !== "garden" &&
      ctx.use !== "farmland",
    weight: 2.5,
    build: buildSuburaTallInsula,
  },
];
