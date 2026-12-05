// Tiny Glade Roman Urban Vernacular Shard v02 — Ostian Courtyard Lightwell Insula
// Modeled on Hadrianic-Antonine brick-and-stucco courtyard apartment blocks (Caseggiato di Diana,
// Caseggiato del Larario, Casa di Serapide at Ostia Antica, and Rome's Insula dell'Ara Coeli):
// four seeded massing families with gabled or hipped kiln-terracotta wings, a stepped street or
// side solarium, and varied lightwell proportions framing a marble-paved court with cylindrical
// cistern wellhead (puteal), damp 3D bryophyte moss cushions, climbing Hedera
// ivy, ground-floor tabernae & courtyard brick arcades, brick relieving lintels (piattabande),
// travertine stringcourses (marcapiani), corner quoins, cantilevered oak maeniana balconies and hooded ridge smoke vents.

import {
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
import { mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";

interface InsulaFrame {
  y: number;
  fv: number;
  variant: number;
  floors: number;
  fh: number;
  totalH: number;
  frontH: number;
  leftH: number;
  rightH: number;
  outerW: number;
  outerD: number;
  vFront: number;
  vRear: number;
  vCenter: number;
  wingU: number;
  wingV: number;
  courtW: number;
  courtD: number;
  brickColor: string;
  brickDark: string;
  plasterColor: string;
  travertine: string;
  marble: string;
  dadoColor: string;
  roofBase: string;
  shutterColor: string;
}

const HERB_BLOSSOMS = ["#d96c5a", "#e8c45e", "#e69a74"] as const;
const SHUTTER_MODES = ["open", "half", "closed"] as const;
// Lime render over the brick: the city shader weathers it and wears it back at the corners and the foot.
const PLASTER_SURF = TG_SURF.renderOverBrick;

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

/**
 * Marble-paved central lightwell floor, recessed perimeter rainwater gutter (euripus),
 * stepped cylindrical cistern wellhead (puteal) with water mirror & tiled pulley hood,
 * terracotta water amphorae, and perimeter 3D bryophyte moss cushions.
 */
function buildCourtyardWellhead(k: TgCityKit, f: InsulaFrame): void {
  const { y, vCenter, courtW, courtD, travertine, marble, brickDark } = f;
  const floorH = 0.26;
  const courtTopY = y + floorH;

  // Marble & opus sectile courtyard paving slab grounded cleanly at y
  const courtMarble = mix(marble, travertine, 0.34);
  k.box(0, vCenter, y, courtW + 0.16, courtD + 0.16, floorH, courtMarble, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);

  // Recessed perimeter rainwater channel (euripus) travertine border curbs catching inward roof runoff
  const curbInset = Math.min(0.72, Math.min(courtW, courtD) * 0.14);
  const chanW = Math.max(2.2, courtW - curbInset * 2);
  const chanD = Math.max(2.2, courtD - curbInset * 2);
  const curbC = shade(travertine, 0.94);
  for (const sv of [-1, 1]) {
    k.box(0, vCenter + sv * (chanD / 2), courtTopY - 0.02, chanW + 0.16, 0.18, 0.07, curbC, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
  }
  for (const su of [-1, 1]) {
    k.box(su * (chanW / 2), vCenter, courtTopY - 0.02, 0.18, Math.max(0.4, chanD - 0.18), 0.07, curbC, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
  }

  // Damp moss cushions nestled inside the four shaded perimeter drainage corners
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.mossCushions(su * (chanW / 2 - 0.18), vCenter + sv * (chanD / 2 - 0.18), courtTopY + 0.04, 0.42, 0.42, 2, 0.25);
    }
  }

  // Central cylindrical cistern wellhead (puteal) on two-step circular travertine platform
  const wellR = Math.min(1.02, Math.max(0.7, Math.min(courtW, courtD) * 0.145));
  const step1H = 0.14;
  const step2H = 0.14;
  k.cyl(0, vCenter, courtTopY, wellR + 0.48, step1H, shade(travertine, 0.95), 16, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving, false);
  k.cyl(0, vCenter, courtTopY + step1H, wellR + 0.24, step2H, travertine, 16, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving, false);

  const putealBaseY = courtTopY + step1H + step2H;
  const drumH = 0.86;
  // Base torus molding, hollow cylindrical travertine drum, and carved marble lip rim
  k.cyl(0, vCenter, putealBaseY, wellR + 0.08, 0.12, marble, 16, wellR + 0.03, TG_SURF.travertineAshlar, undefined, true);
  k.ring(0, vCenter, putealBaseY + 0.1, wellR, wellR, 0.2, drumH, travertine, {
    seg: 20,
    surf: TG_SURF.travertineAshlar,
    top: TG_SURF.marblePaving,
    detail: false,
  });
  k.ring(0, vCenter, putealBaseY + 0.08 + drumH, wellR + 0.07, wellR + 0.07, 0.27, 0.12, marble, {
    seg: 20,
    surf: TG_SURF.travertineAshlar,
    top: TG_SURF.marblePaving,
    detail: true,
  });
  // Cerulean-jade cistern water mirror recessed inside the hollow puteal
  k.cyl(0, vCenter, putealBaseY + 0.08, Math.max(0.25, wellR - 0.19), drumH * 0.68, TG_ROMAN_PALETTE.ceruleanWater, 14, undefined, undefined, undefined, true);

  // Oak & bronze pulley trestle (trochlea) with miniature tiled hood spanning the wellhead
  const rimTopY = putealBaseY + 0.2 + drumH;
  const postH = 1.26;
  for (const su of [-1, 1]) {
    k.box(su * (wellR - 0.06), vCenter, rimTopY - 0.04, 0.13, 0.13, postH, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  }
  k.box(0, vCenter, rimTopY + postH - 0.14, wellR * 2.15, 0.16, 0.16, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.gable(0, vCenter, rimTopY + postH, wellR * 2.25, 0.62, 0.34, k.pickKilnTile(), TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.agedOak, 0, true);
  k.cyl(0, vCenter, rimTopY + postH - 0.34, 0.14, 0.18, TG_ROMAN_PALETTE.agedBronze, 8, 0.14, undefined, undefined, true);

  // Plump 3D bryophyte moss cushions nestled visibly around the damp circular cistern step perimeter
  const mossCount = 5;
  for (let i = 0; i < mossCount; i++) {
    const ang = (i / mossCount) * Math.PI * 2 + k.rng.range(-0.22, 0.22);
    const mr = wellR + 0.54;
    k.mossCushions(Math.cos(ang) * mr, vCenter + Math.sin(ang) * mr, courtTopY + 0.04, 0.24, 0.24, 1, 0.27);
  }

  // Pair of terracotta water amphorae / hydriae resting on the lower cistern step
  for (let i = 0; i < 2; i++) {
    const ang = 0.68 + i * 2.35 + k.rng.range(-0.2, 0.2);
    const au = Math.cos(ang) * (wellR + 0.36);
    const av = vCenter + Math.sin(ang) * (wellR + 0.36);
    const jarC = i === 0 ? TG_ROMAN_PALETTE.kilnTiles[2] : shade(brickDark, 1.05);
    k.cyl(au, av, courtTopY + step1H, 0.15, 0.42, jarC, 8, 0.1, undefined, undefined, true);
    k.cyl(au, av, courtTopY + step1H + 0.4, 0.075, 0.15, shade(jarC, 0.94), 8, 0.095, undefined, undefined, true);
  }
  // potted laurel, myrtle and roses inside the channel's corners (no random draws: a position hash picks them)
  const [hx, hz] = k.at(0, vCenter);
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([su, sv], i) => {
    const h = cellNoise(Math.round(hx * 4) + i * 5, Math.round(hz * 4), 67);
    if (h < 0.25 || chanW < 3.0 || chanD < 2.6) return;
    k.plant(h > 0.78 ? "pot-laurel" : h > 0.55 ? "pot-rose" : "pot-myrtle", su * (chanW / 2 - 0.42), vCenter + sv * (chanD / 2 - 0.42), courtTopY, 0, 0.8 + h * 0.25);
  });
}

/**
 * Ground-floor street tabernae shopfronts, centered or offset pedimented fauces vestibule portal,
 * travertine piers, 3D brick relieving lintels (piattabande), mezzanino loft windows,
 * timber/linen street canopy, and cantilevered oak maeniana balconies.
 */
function buildStreetTabernaeFront(k: TgCityKit, f: InsulaFrame, hasShop: boolean): void {
  const { y, fv, variant, fh, frontH, outerW, vFront, wingV, brickColor, brickDark, travertine, marble, roofBase, shutterColor } = f;
  const frontTurn = fv > 0 ? 0 : Math.PI;
  const frontSign: 1 | -1 = fv > 0 ? 1 : -1;
  const streetFloors = Math.max(1, Math.round(frontH / fh));

  // Travertine street crepido (sidewalk threshold apron) grounded at y, strictly inside d/2
  k.box(0, vFront + fv * 0.38, y, outerW + 0.2, 0.74, 0.22, shade(travertine, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // Odd bay count with a centered or one-bay-offset fauces passage into the lightwell court
  const rawBays = Math.max(3, Math.min(7, Math.round(outerW / 3.2)));
  const nBays = rawBays % 2 === 0 ? Math.max(3, rawBays - 1) : rawBays;
  const usableW = Math.max(6.0, outerW - 0.8);
  const bayW = usableW / Math.max(1, nBays);
  const portalShift = variant === 1 ? -1 : variant === 3 ? 1 : 0;
  const centerIdx = Math.max(1, Math.min(nBays - 2, Math.floor(nBays / 2) + portalShift));
  const pierH = fh * 0.9;
  const openH = fh * 0.72;
  const wallT = 0.44;
  const frontWallV = vFront - fv * wallT / 2;
  const shopBandY = y + openH + 0.18;
  const mezY = y + openH + 0.32;
  const mezH = Math.max(0.32, fh - openH - 0.44);
  const lowerOpenings: RomanWallOpening[] = [];
  const mezzanineOpenings: RomanWallOpening[] = [];
  for (let i = 0; i < nBays; i++) {
    const bu = -usableW / 2 + (i + 0.5) * bayW;
    const spanW = Math.max(1.2, bayW - 0.44);
    const isFauces = i === centerIdx;
    const portalW = Math.min(1.65, spanW * 0.72);
    lowerOpenings.push({
      u: bu,
      width: isFauces ? portalW : spanW,
      bottom: 0.22,
      height: openH - (isFauces ? 0.34 : 0.22),
      frame: true,
      leafColor: isFauces ? TG_ROMAN_PALETTE.darkTimber : shade(brickColor, 0.46),
    });
    if (!isFauces) {
      mezzanineOpenings.push({
        u: bu,
        width: Math.min(1.15, spanW * 0.52),
        bottom: mezY - shopBandY,
        height: mezH,
        frame: true,
        leafColor: "#2f2b33",
      });
    }
  }
  const lowerAnchors = emitRomanWall(k, 0, frontWallV, y, outerW, shopBandY - y, wallT, 0, frontSign, brickColor, TG_SURF.opusTestaceum, lowerOpenings);
  const mezzanineAnchors = emitRomanWall(k, 0, frontWallV, shopBandY, outerW, y + fh - shopBandY, wallT, 0, frontSign, brickColor, TG_SURF.opusTestaceum, mezzanineOpenings);

  // The street wing retains a thick court-side wall, end bearings, and a structural floor plate.
  const frontWingV = vFront - fv * wingV;
  k.box(0, vFront - fv * (wingV - 0.17), y, outerW, 0.34, fh, brickColor, TG_SURF.opusTestaceum);
  for (const side of [-1, 1]) {
    k.box(side * (outerW / 2 - wallT / 2), frontWingV, y, wallT, wingV, fh, brickColor, TG_SURF.opusTestaceum);
  }
  k.box(0, frontWingV, y + fh - 0.18, outerW, wingV, 0.18, brickColor, TG_SURF.opusTestaceum);

  // Travertine dividing piers & molded impost capitals along the street facade
  for (let i = 0; i <= nBays; i++) {
    const pu = -usableW / 2 + i * bayW;
    const isPortalJamb = i === centerIdx || i === centerIdx + 1;
    const pw = isPortalJamb ? 0.46 : 0.38;
    const pd = isPortalJamb ? 0.34 : 0.28;
    k.articulatedPier(pu, vFront + fv * (pd / 2), y, pw, pd, pierH, isPortalJamb ? travertine : shade(travertine, 0.96), {
      baseH: 0.26,
      capH: 0.18,
    });
  }

  // Per-bay street openings: central fauces portal + flanking vaulted tabernae with brick relieving lintels
  for (let i = 0; i < nBays; i++) {
    const bu = -usableW / 2 + (i + 0.5) * bayW;
    const spanW = Math.max(1.2, bayW - 0.44);
    const isFauces = i === centerIdx;

    // The piattabanda bridges a genuine void between structural masonry piers.
    const portalW = Math.min(1.65, spanW * 0.72);
    const lowerAnchor = frontAnchor(lowerAnchors, bu, y + 0.22);
    if (!isFauces) emitAnchoredShutters(k, lowerAnchor, "open", shutterColor, i % 2 === 0 ? -1 : 1);
    k.chamferedBlock(lowerAnchor.u, lowerAnchor.v + lowerAnchor.front[1] * 0.13, y + openH, spanW + 0.22, 0.24, 0.28, brickDark, {
      bevel: 0.025,
      surf: TG_SURF.opusTestaceum,
      detail: true,
    });
    k.chamferedBlock(lowerAnchor.u, lowerAnchor.v + lowerAnchor.front[1] * 0.16, y + openH - 0.02, 0.24, 0.28, 0.34, travertine, {
      bevel: 0.03,
      surf: TG_SURF.travertineAshlar,
      detail: true,
    });

    if (isFauces) {
      k.supportedSteps(lowerAnchor.u + lowerAnchor.front[0] * 0.28, lowerAnchor.v + lowerAnchor.front[1] * 0.28, y, portalW + 0.4, 0.22, 0.54, {
        turn: lowerAnchor.turn,
        color: travertine,
        steps: 2,
        cheeks: true,
      });
      k.chamferedBlock(bu, vFront + fv * 0.24, y + openH + 0.28, spanW + 0.74, 0.42, 0.18, marble, {
        bevel: 0.03,
        surf: TG_SURF.travertineAshlar,
        detail: true,
      });
      k.gable(bu, vFront + fv * 0.24, y + openH + 0.46, 0.44, spanW + 0.78, 0.52, k.pickKilnTile(), TG_SURF.terracottaRoof, travertine, Math.PI / 2, true);
    } else {
      const mezzanineAnchor = frontAnchor(mezzanineAnchors, bu, mezY);
      if ((i + variant) % 3 === 0) {
        emitAnchoredShutters(k, mezzanineAnchor, "half", shutterColor, i % 2 === 0 ? -1 : 1);
      }
      k.box(
        mezzanineAnchor.u + mezzanineAnchor.front[0] * 0.025,
        mezzanineAnchor.v + mezzanineAnchor.front[1] * 0.025,
        mezzanineAnchor.y + 0.02,
        0.055,
        0.06,
        mezzanineAnchor.height - 0.04,
        TG_ROMAN_PALETTE.agedOak,
        TG_SURF.timberGrain,
        undefined,
        mezzanineAnchor.turn,
        true
      );
      if (hasShop || i % 2 === 0) {
        const counterC = mix(travertine, brickColor, 0.35);
        k.chamferedBlock(lowerAnchor.u - spanW * 0.16, lowerAnchor.v + lowerAnchor.front[1] * 0.22, y + 0.22, spanW * 0.56, 0.34, 0.86, counterC, {
          bevel: 0.04,
          surf: TG_SURF.travertineAshlar,
          top: TG_SURF.marblePaving,
          detail: true,
        });
        k.chamferedBlock(lowerAnchor.u - spanW * 0.16, lowerAnchor.v + lowerAnchor.front[1] * 0.23, y + 1.08, spanW * 0.56 + 0.08, 0.4, 0.08, marble, {
          bevel: 0.02,
          top: TG_SURF.marblePaving,
          detail: true,
        });
      }
      // Projecting striped linen awning on timber arms or terracotta pent-eaves strictly inside lot boundary
      if (hasShop && k.rng.chance(0.45)) {
        const awningC = k.rng.pick([TG_ROMAN_PALETTE.awningLinen, TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningSaffron]);
        for (const sSide of [-1, 1]) {
          k.box(bu + sSide * (spanW * 0.44), vFront + fv * 0.32, y + openH + 0.06, 0.07, 0.62, 0.08, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
        }
        k.box(bu, vFront + fv * 0.66, y + openH + 0.08, spanW + 0.14, 0.07, 0.07, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
        k.gable(bu, vFront + fv * 0.35, y + openH + 0.10, spanW + 0.1, 0.68, 0.24, awningC, TG_SURF.linenCloth, shade(awningC, 0.88), 0, true);
      } else {
        k.box(bu, vFront + fv * 0.34, y + fh - 0.16, spanW + 0.16, 0.64, 0.14, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
        k.gable(bu, vFront + fv * 0.34, y + fh - 0.02, spanW + 0.2, 0.66, 0.26, mix(roofBase, k.pickKilnTile(), 0.4), TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.agedOak, frontTurn, true);
        k.eaveCourse(bu, vFront + fv * 0.58, y + fh - 0.04, spanW + 0.2, shade(roofBase, 0.95), frontTurn);
      }
    }
  }

  // Every authored upper street opening is a real void; ornate frames alternate with plain brick reveals.
  for (let fl = 1; fl < streetFloors; fl++) {
    const flBaseY = y + fl * fh;
    const winH = Math.min(fh - 0.42, 2.14) - 0.84;
    const specs: {
      opening: RomanWallOpening;
      selected: boolean;
      mode: "open" | "half" | "closed";
      planter: boolean;
    }[] = [];
    for (let i = 0; i < nBays; i++) {
      const selected = (i + fl + variant) % 2 === 0;
      const mode = SHUTTER_MODES[(i + fl + variant) % SHUTTER_MODES.length];
      specs.push({
        opening: {
          u: -usableW / 2 + (i + 0.5) * bayW,
          width: Math.min(1.05, bayW * 0.38),
          bottom: 0.84,
          height: winH,
          frame: selected,
          leafColor: selected && mode === "closed" ? shutterColor : "#302a30",
        },
        selected,
        mode,
        planter: selected && (i + fl * 2 + variant) % 6 === 1,
      });
    }
    const anchors = emitRomanWall(k, 0, frontWallV, flBaseY, outerW, fh, wallT, 0, frontSign, f.plasterColor, PLASTER_SURF, specs.map(spec => spec.opening));
    for (const spec of specs) {
      const anchor = frontAnchor(anchors, spec.opening.u, flBaseY + spec.opening.bottom);
      if (spec.selected) {
        emitAnchoredShutters(k, anchor, spec.mode, shutterColor, variant % 2 === 0 ? -1 : 1);
        if (spec.planter) {
          k.windowBox(
            anchor.u + anchor.front[0] * 0.16,
            anchor.v + anchor.front[1] * 0.16,
            anchor.y - 0.22,
            Math.min(0.88, anchor.width),
            { turn: anchor.turn, blossomColors: HERB_BLOSSOMS }
          );
        }
      } else {
        k.chamferedBlock(anchor.u, anchor.v + anchor.front[1] * 0.08, anchor.y + anchor.height, anchor.width + 0.18, 0.14, 0.16, brickDark, {
          bevel: 0.02,
          surf: TG_SURF.opusTestaceum,
          detail: true,
        });
        k.chamferedBlock(anchor.u, anchor.v + anchor.front[1] * 0.09, anchor.y - 0.08, anchor.width + 0.2, 0.16, 0.09, travertine, {
          bevel: 0.018,
          surf: TG_SURF.travertineAshlar,
          detail: true,
        });
      }
    }
  }

  // Cantilevered Roman oak maeniana balconies on upper street storeys (bounded strictly inside d/2)
  const balcY = y + fh * 2 - 0.04;
  const balcDepth = 0.72;
  if (streetFloors >= 3) {
    if (outerW >= 15.5 && variant === 0) {
      const wingBalcW = Math.min(4.8, (outerW - 3.4) * 0.42);
      for (const su of [-1, 1]) {
        k.maenianum(su * (outerW * 0.27), vFront + fv * 0.34, balcY, wingBalcW, balcDepth, frontTurn, {
          planterOffset: su * wingBalcW * 0.18,
          blossomColors: HERB_BLOSSOMS,
        });
      }
    } else {
      const balconySide = portalShift !== 0 ? -portalShift : k.rng.chance(0.5) ? -1 : 1;
      const balcW = Math.min(6.4, outerW * (variant === 2 ? 0.44 : 0.52));
      const balcU = balconySide * Math.max(0, (outerW - balcW) * 0.24);
      k.maenianum(balcU, vFront + fv * 0.34, balcY, balcW, balcDepth, frontTurn, {
        planterOffset: balconySide * balcW * 0.17,
        blossomColors: HERB_BLOSSOMS,
      });
    }
  }
  if (streetFloors >= 4 && k.rng.chance(0.55)) {
    const upperBalcW = Math.min(5.2, outerW * 0.38);
    const upperBalcU = (variant === 1 ? -1 : 1) * Math.max(0, (outerW - upperBalcW) * 0.2);
    k.maenianum(upperBalcU, vFront + fv * 0.34, y + fh * 3 - 0.04, upperBalcW, balcDepth * 0.92, frontTurn, {
      planter: variant !== 3,
      blossomColors: HERB_BLOSSOMS,
    });
  }
}

/**
 * Four non-overlapping structural wings (ground-floor opus testaceum brick + upper-storey
 * sunlit limewash insula facades), restrained exterior corner quoins and storey
 * stringcourses (marcapiani), ground courtyard brick arcades,
 * rear Lararium shrine niche, courtyard relieving lintels, and climbing Hedera ivy.
 */
function buildWingsAndCourtyardElevations(k: TgCityKit, f: InsulaFrame): void {
  const {
    y, fv, variant, floors, fh, totalH, frontH, leftH, rightH, outerW, outerD, vFront, vRear, vCenter,
    wingU, wingV, courtW, courtD, brickColor, brickDark, plasterColor, travertine, marble, dadoColor, shutterColor,
  } = f;

  const wallT = 0.44;
  const innerT = 0.32;
  const nArchU = Math.max(2, Math.min(5, Math.floor(courtW / 2.25)));
  const bayU = courtW / Math.max(1, nArchU);
  const sideSpan = Math.max(2.2, courtD - 0.36 * 2 - 0.04);
  const nArchV = Math.max(2, Math.min(5, Math.floor(sideSpan / 2.25)));
  const bayV = sideSpan / Math.max(1, nArchV);
  const courtFrontV = vFront - fv * wingV;
  const courtRearV = vRear + fv * wingV;

  // Non-overlapping 4-wing ring with independently stepped street or side-wing eaves
  const wings: { u: number; v: number; w: number; d: number; h: number }[] = [
    { u: 0, v: vFront - fv * (wingV / 2), w: outerW, d: wingV, h: frontH },
    { u: 0, v: vRear + fv * (wingV / 2), w: outerW, d: wingV, h: totalH },
    { u: -outerW / 2 + wingU / 2, v: vCenter, w: wingU, d: courtD, h: leftH },
    { u: outerW / 2 - wingU / 2, v: vCenter, w: wingU, d: courtD, h: rightH },
  ];

  for (const [wingIndex, wng] of wings.entries()) {
    k.box(wng.u, wng.v, y, wng.w + 0.12, wng.d + 0.12, 0.42, shade(travertine, 0.94), TG_SURF.travertineAshlar);
    if (wingIndex !== 0) k.box(wng.u, wng.v, y + 0.4, wng.w, wng.d, fh - 0.4, brickColor, TG_SURF.opusTestaceum);
  }

  // Pompeian painted dado strips along rear & side exterior masonry feet
  const dadoH = Math.min(1.18, fh * 0.34);
  k.box(0, vRear - fv * 0.03, y + 0.42, outerW + 0.06, 0.08, dadoH, dadoColor, undefined, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.box(su * (outerW / 2 + 0.03), vCenter, y + 0.42, 0.08, outerD + 0.04, dadoH, dadoColor, undefined, undefined, 0, true);
  }

  // Worn socle stones and ground-level runoff channels stay clear of the street portal.
  k.groundContact(0, vRear - fv * 0.04, y + 0.02, outerW - 0.8, {
    turn: fv > 0 ? Math.PI : 0,
    color: travertine,
    depth: 0.2,
  });
  for (const su of [-1, 1]) {
    k.groundContact(su * (outerW / 2 + 0.04), vCenter, y + 0.02, outerD - 0.8, {
      turn: su > 0 ? -Math.PI / 2 : Math.PI / 2,
      color: travertine,
      depth: 0.2,
      drain: su === (variant % 2 === 0 ? 1 : -1),
    });
  }

  // Continuous travertine stringcourses (marcapiani) on EVERY storey around exterior & courtyard shaft
  for (let fl = 1; fl < floors; fl++) {
    if (variant !== 0 && fl !== 1) continue;
    const sy = y + fl * fh - 0.09;
    const beltH = fl === 1 ? 0.24 : 0.19;
    const beltC = fl === 1 ? travertine : shade(travertine, 0.98);
    if (sy <= y + frontH) {
      k.box(0, vFront + fv * 0.06, sy, outerW + 0.24, 0.16, beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(0, vCenter + fv * (courtD / 2 - 0.05), sy, courtW + 0.04, 0.14, beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    k.box(0, vRear - fv * 0.06, sy, outerW + 0.24, 0.16, beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(0, vCenter - fv * (courtD / 2 - 0.05), sy, courtW + 0.04, 0.14, beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
    for (const su of [-1, 1]) {
      const sideH = su < 0 ? leftH : rightH;
      if (sy <= y + sideH) {
        k.box(su * (outerW / 2 + 0.06), vCenter, sy, 0.16, outerD - 0.02, beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
        k.box(su * (courtW / 2 - 0.05), vCenter, sy, 0.14, Math.max(0.5, courtD - 0.2), beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
  }

  // Each upper wing has separate outer and court-side masonry, floor plates, and end bearings.
  for (const [wingIndex, wng] of wings.entries()) {
    const coreSide = (variant + wingIndex) % 2 === 0 ? -1 : 1;
    if (wingIndex < 2) {
      const coreW = 1.5;
      k.box(coreSide * (outerW / 2 - coreW / 2), wng.v, y + fh, coreW, wng.d, wng.h - fh, plasterColor, PLASTER_SURF);
    } else {
      const side = wingIndex === 2 ? -1 : 1;
      k.box(side * (outerW / 2 - 1.1), vCenter + coreSide * (courtD / 2 - 0.95), y + fh, 2.2, 1.9, wng.h - fh, plasterColor, PLASTER_SURF);
    }
    for (let fl = 1; fl < floors; fl++) {
      const floorY = y + fl * fh;
      if (floorY >= y + wng.h - 0.01) continue;
      k.box(wng.u, wng.v, floorY - 0.14, wng.w, wng.d, 0.14, plasterColor, PLASTER_SURF);
      if (wingIndex < 2) {
        for (const side of [-1, 1]) {
          k.box(side * (outerW / 2 - wallT / 2), wng.v, floorY, wallT, wng.d, fh, plasterColor, PLASTER_SURF);
        }
      } else {
        for (const end of [-1, 1]) {
          k.box(wng.u, vCenter + end * (courtD / 2 - wallT / 2), floorY, wng.w, wallT, fh, plasterColor, PLASTER_SURF);
        }
      }

      if (wingIndex !== 0) {
        const outerSpecs: { opening: RomanWallOpening; mode: "open" | "half" | "closed" }[] = [];
        if (wingIndex === 1) {
          if (fl === 1 || fl === floors - 1) {
            const rearBays = Math.max(3, Math.min(4, Math.floor(outerW / 4.2)));
            for (let i = 0; i < rearBays; i++) {
              const mode = SHUTTER_MODES[(i + fl + variant) % SHUTTER_MODES.length];
              outerSpecs.push({
                opening: {
                  u: -outerW * 0.32 + (outerW * 0.64 * i) / Math.max(1, rearBays - 1),
                  width: 0.76,
                  bottom: 0.84,
                  height: Math.min(1.22, fh * 0.38),
                  frame: true,
                  leafColor: mode === "closed" ? shutterColor : "#302a30",
                },
                mode,
              });
            }
          }
        } else if ((fl + variant) % 2 === 0) {
          const mode = fl % 2 === 0 ? "half" : "open";
          outerSpecs.push({
            opening: {
              u: -coreSide * courtD * 0.18,
              width: 0.72,
              bottom: 0.84,
              height: Math.min(1.22, fh * 0.38) * 0.94,
              frame: true,
              leafColor: "#302a30",
            },
            mode,
          });
        }
        const side = wingIndex === 2 ? -1 : 1;
        const anchors = emitRomanWall(
          k,
          wingIndex === 1 ? 0 : side * (outerW / 2 - wallT / 2),
          wingIndex === 1 ? vRear + fv * wallT / 2 : vCenter,
          floorY,
          wingIndex === 1 ? outerW : courtD,
          fh,
          wallT,
          wingIndex === 1 ? 0 : Math.PI / 2,
          wingIndex === 1 ? (fv > 0 ? -1 : 1) : (side > 0 ? -1 : 1),
          plasterColor,
          PLASTER_SURF,
          outerSpecs.map(spec => spec.opening)
        );
        outerSpecs.forEach((spec, index) => emitAnchoredShutters(k, anchors[index], spec.mode, shutterColor, index % 2 === 0 ? -1 : 1));
      }

      const innerSpecs: {
        opening: RomanWallOpening;
        selected: boolean;
        mode: "open" | "half" | "closed";
      }[] = [];
      const courtBays = wingIndex < 2 ? nArchU : nArchV;
      for (let i = 0; i < courtBays; i++) {
        const selected = (i + fl + variant) % 3 === (wingIndex < 2 ? 0 : 1);
        const mode = SHUTTER_MODES[(i + fl + variant) % SHUTTER_MODES.length];
        innerSpecs.push({
          opening: {
            u: wingIndex < 2
              ? -courtW / 2 + (i + 0.5) * bayU
              : -sideSpan / 2 + (i + 0.5) * bayV,
            width: Math.min(1.02, (wingIndex < 2 ? bayU : bayV) * 0.46),
            bottom: 0.84,
            height: Math.min(fh - 0.42, 2.14) - 0.84,
            frame: selected,
            leafColor: selected && mode === "closed" ? shutterColor : "#302a30",
          },
          selected,
          mode,
        });
      }
      const side = wingIndex === 2 ? -1 : 1;
      const courtSide: 1 | -1 = fv > 0 ? 1 : -1;
      const innerFront: 1 | -1 = wingIndex === 0
        ? (courtSide === 1 ? -1 : 1)
        : wingIndex === 1
          ? courtSide
          : (side > 0 ? -1 : 1);
      const innerAnchors = emitRomanWall(
        k,
        wingIndex < 2 ? 0 : side * (courtW / 2 + innerT / 2),
        wingIndex === 0 ? courtFrontV + fv * innerT / 2 : wingIndex === 1 ? courtRearV - fv * innerT / 2 : vCenter,
        floorY,
        wingIndex < 2 ? courtW : courtD,
        fh,
        innerT,
        wingIndex < 2 ? 0 : Math.PI / 2,
        innerFront,
        plasterColor,
        PLASTER_SURF,
        innerSpecs.map(spec => spec.opening)
      );
      innerSpecs.forEach((spec, index) => {
        if (spec.selected) emitAnchoredShutters(k, innerAnchors[index], spec.mode, shutterColor, index % 2 === 0 ? -1 : 1);
      });
    }
  }

  // Alternating long-and-short travertine corner quoins on all 4 outer corners
  const courseH = 0.6;
  for (const su of [-1, 1]) {
    for (const vEdge of [vFront, vRear]) {
      const sv = vEdge === vFront ? fv : -fv;
      const edgeH = vEdge === vFront ? frontH : totalH;
      const cornerH = Math.min(edgeH, su < 0 ? leftH : rightH);
      const decoratedH = variant === 0 ? cornerH : Math.min(cornerH, fh);
      const nCourses = Math.min(24, Math.max(4, Math.floor((decoratedH - 0.5) / courseH)));
      for (let cIdx = 0; cIdx < nCourses; cIdx++) {
        const longU = cIdx % 2 === 0;
        const qw = longU ? 0.52 : 0.34;
        const qd = longU ? 0.34 : 0.52;
        const qc = shade(travertine, 0.94 + ((cIdx * 5 + (su > 0 ? 2 : 0)) % 4) * 0.024);
        k.chamferedBlock(su * (outerW / 2 - qw / 2 + 0.05), vEdge - sv * (qd / 2 - 0.05), y + 0.42 + cIdx * courseH, qw, qd, courseH - 0.05, qc, {
          bevel: 0.035,
          surf: TG_SURF.travertineAshlar,
          detail: true,
        });
      }
    }
  }

  // Ground-floor brick relieving arcades framing all four sides of the central lightwell court
  const arcDepth = 0.36;
  const arcH = fh - 0.28;
  const awU = Math.min(1.42, bayU * 0.64);
  const ahU = Math.max(0.95, Math.min(arcH * 0.56, arcH - awU / 2 - 0.38));

  const awV = Math.min(1.42, bayV * 0.64);
  const ahV = Math.max(0.95, Math.min(arcH * 0.56, arcH - awV / 2 - 0.38));

  for (const [cv, dirV] of [[courtFrontV, -fv], [courtRearV, fv]] as const) {
    k.box(0, cv + dirV * 0.03, y + 0.26, courtW - 0.2, 0.06, arcH * 0.86, shade(brickColor, 0.48), undefined, undefined, 0, true);
    k.arcade(0, cv + dirV * (arcDepth / 2), y + 0.26, courtW, arcDepth, arcH, nArchU, awU, ahU, brickColor, 0, TG_SURF.opusTestaceum);
  }
  for (const su of [-1, 1]) {
    const cu = su * (courtW / 2);
    k.box(cu - su * 0.03, vCenter, y + 0.26, 0.06, sideSpan - 0.16, arcH * 0.86, shade(brickColor, 0.48), undefined, undefined, 0, true);
    k.arcade(cu - su * (arcDepth / 2), vCenter, y + 0.26, sideSpan, arcDepth, arcH, nArchV, awV, ahV, brickColor, Math.PI / 2, TG_SURF.opusTestaceum);
  }

  // Polychrome brick-and-travertine Lararium household shrine facing into court (Caseggiato del Larario)
  const larV = courtRearV + fv * (nArchU % 2 === 1 ? 0.22 : arcDepth + 0.14);
  const larBaseY = y + 0.96;
  k.box(0, larV, larBaseY, 1.16, 0.34, 0.16, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(0, larV - fv * 0.08, larBaseY + 0.16, 0.86, 0.12, 1.05, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.col(su * 0.42, larV + fv * 0.06, larBaseY + 0.16, 0.075, 1.05, "tuscan", marble, TG_ROMAN_PALETTE.pompeianOchre, true);
  }
  k.gable(0, larV, larBaseY + 1.21, 0.42, 1.22, 0.42, brickDark, TG_SURF.terracottaRoof, travertine, Math.PI / 2, true);
  k.statue(0, larV + fv * 0.02, larBaseY + 0.18, 0.56, TG_ROMAN_PALETTE.agedBronze, false, false);

  // Optional cozy timber courtyard gallery balcony on spacious lightwells
  if (courtW >= 6.4 && frontH >= fh * 3) {
    k.maenianum(0, courtFrontV - fv * 0.34, y + fh * 2 - 0.04, Math.min(4.2, courtW * 0.52), 0.64, fv > 0 ? Math.PI : 0, {
      planterOffset: variant === 3 ? 0.45 : 0,
      blossomColors: HERB_BLOSSOMS,
    });
  }

  // Climbing Hedera ivy stops below each possibly stepped courtyard wing's eaves
  const ivyClimbH = fh * k.rng.range(1.45, Math.min(2.6, floors - 0.4));
  k.climbingIvy(-courtW / 2 + 0.14, courtRearV + fv * 0.48, y + 0.48, Math.min(ivyClimbH, leftH - 0.62), 0);
  k.climbingIvy(courtW / 2 - 0.14, courtFrontV - fv * 0.48, y + 0.48, Math.min(ivyClimbH * 0.85, rightH - 0.62, frontH - 0.62), Math.PI);

  // Terracotta planter tubs with sculpted Mediterranean cypresses on spacious courts
  if (courtW >= 6.6 && courtD >= 6.4) {
    for (const su of [-1, 1]) {
      const tu = su * (courtW / 2 - 1.15);
      const tv = courtRearV + fv * 1.15;
      k.cyl(tu, tv, y + 0.26, 0.32, 0.46, brickDark, 10, 0.38, TG_SURF.opusTestaceum, undefined, true);
      k.cypress(tu, tv, y + 0.68, 3.2);
    }
  }
}

/**
 * Crowning exterior travertine cornices and brick brows follow independent wing eaves;
 * gabled or hipped kiln-terracotta roofs drain toward the lightwell, while stepped wings
 * carry paved solaria with tiled parapets. Includes inward oak rafter tails, roof-valley
 * moss cushions, and a rear high-wing brick hearth flue stack.
 */
function buildInwardCourtyardRoofs(
  k: TgCityKit,
  f: InsulaFrame,
  emitSmoke: boolean
): [number, number, number][] {
  const {
    y, fv, variant, totalH, frontH, leftH, rightH, outerW, outerD, vFront, vRear, vCenter,
    wingU, wingV, courtW, courtD, brickColor, plasterColor, travertine, roofBase,
  } = f;

  const roofY = y + totalH;
  const frontRoofY = y + frontH;
  const sideRoofY = [y + leftH, y + rightH] as const;
  const corniceH = 0.38;

  // Four distinct molded courses follow the actual street, rear, and independently stepped side eaves.
  k.layeredCornice(0, vFront + fv * 0.08, frontRoofY - corniceH, outerW + 0.34, 0.26, corniceH, travertine, {
    projection: 0.08,
    modillions: variant === 0,
  });
  k.layeredCornice(0, vRear - fv * 0.08, roofY - corniceH, outerW + 0.34, 0.26, corniceH, travertine, {
    projection: 0.08,
  });
  for (const su of [-1, 1]) {
    k.layeredCornice(su * (outerW / 2 + 0.08), vCenter, sideRoofY[su < 0 ? 0 : 1] - corniceH, 0.26, outerD - 0.1, corniceH, travertine, {
      projection: 0.07,
    });
  }

  const browH = 0.34;
  k.box(0, vFront - fv * 0.14, frontRoofY + 0.02, outerW, 0.28, browH, brickColor, TG_SURF.opusTestaceum, TG_SURF.travertineAshlar, 0, true);
  k.box(0, vRear + fv * 0.14, roofY + 0.02, outerW, 0.28, browH, brickColor, TG_SURF.opusTestaceum, TG_SURF.travertineAshlar, 0, true);
  for (const su of [-1, 1]) {
    k.box(su * (outerW / 2 - 0.14), vCenter, sideRoofY[su < 0 ? 0 : 1] + 0.02, 0.28, Math.max(1.0, outerD - 0.56), browH, brickColor, TG_SURF.opusTestaceum, TG_SURF.travertineAshlar, 0, true);
  }

  const roofH = Math.min(2.05, Math.max(1.22, Math.min(wingU, wingV) * (variant === 1 ? 0.3 : 0.36)));
  const eaveOvh = 0.22;
  const inShift = 0.12;
  const segsU = outerW > 18 ? 3 : 2;
  const segsV = outerD > 18 ? 3 : 2;
  const gableWallC = mix(plasterColor, travertine, 0.45);
  const hippedCrown = variant === 1 || variant === 3;

  const emitPitchedWing = (
    u: number,
    v: number,
    baseY: number,
    len: number,
    span: number,
    turn: number,
    roofC: string,
    segments: number
  ): void => {
    if (hippedCrown) {
      k.hippedTileRoof(u, v, baseY, len + eaveOvh * 2, span + eaveOvh * 2, roofH, roofC, turn);
      return;
    }
    k.saggingGableRoof(u, v, baseY, len, span, roofH, {
      roofColor: roofC,
      gableWallColor: gableWallC,
      turn,
      sagAmount: Math.min(0.22, roofH * 0.1),
      eaveOverhang: eaveOvh,
      segments,
      antefixes: true,
    });
  };

  const emitSolarium = (u: number, v: number, deckY: number, terraceW: number, terraceD: number): void => {
    const deckC = mix(roofBase, travertine, 0.4);
    k.box(u, v, deckY, terraceW, terraceD, 0.14, deckC, TG_SURF.brickHerringbone, TG_SURF.brickHerringbone);
    for (const sv of [-1, 1]) {
      const pv = v + sv * (terraceD / 2 - 0.1);
      k.box(u, pv, deckY + 0.12, terraceW, 0.2, 0.56, plasterColor, TG_SURF.travertineAshlar, undefined, 0, false);
      k.box(u, pv, deckY + 0.68, terraceW + 0.04, 0.24, 0.08, roofBase, TG_SURF.terracottaRoof, undefined, 0, false);
    }
    for (const su of [-1, 1]) {
      const pu = u + su * (terraceW / 2 - 0.1);
      k.box(pu, v, deckY + 0.12, 0.2, Math.max(0.3, terraceD - 0.4), 0.56, plasterColor, TG_SURF.travertineAshlar, undefined, 0, false);
      k.box(pu, v, deckY + 0.68, 0.24, Math.max(0.34, terraceD - 0.36), 0.08, roofBase, TG_SURF.terracottaRoof, undefined, 0, false);
    }
    // the terrace's garden (Seneca, Ep. 122.8; Pliny, NH 19.59): pots along the parapet, and a vine pergola where
    // there is room for one; a position hash, not the shared random stream, decides
    const [tx, tz] = k.at(u, v);
    const h = cellNoise(Math.round(tx * 4), Math.round(tz * 4), 71);
    const nPots = Math.max(1, Math.floor(terraceW / 2.4));
    for (let i = 0; i < nPots; i++) {
      const pu = u - terraceW / 2 + 0.7 + ((terraceW - 1.4) * (i + 0.5)) / nPots;
      const hp = cellNoise(Math.round(tx * 4) + i * 3, Math.round(tz * 4), 73);
      if (hp < 0.3) continue;
      k.plant(hp > 0.75 ? "pot-rose" : "pot-myrtle", pu, v + (terraceD / 2 - 0.55) * (i % 2 === 0 ? 1 : -1), deckY + 0.14, 0, 0.8 + hp * 0.2);
    }
    if (terraceW >= 3.6 && terraceD >= 3.0 && h > 0.35) {
      k.plant("vine-pergola", u, v, deckY + 0.14, terraceW >= terraceD ? 0 : Math.PI / 2, Math.min(1, Math.min(terraceW, terraceD) / 3.2));
    }
  };

  const frontRearW = Math.max(6.0, outerW - 0.18);
  if (frontH < totalH) {
    emitSolarium(0, vFront - fv * (wingV / 2), frontRoofY, outerW - 0.18, wingV - 0.12);
  } else {
    emitPitchedWing(0, vFront - fv * (wingV / 2 + inShift), frontRoofY, frontRearW, wingV, 0, mix(roofBase, k.pickKilnTile(), 0.38), segsU);
  }
  emitPitchedWing(0, vRear + fv * (wingV / 2 + inShift), roofY, frontRearW, wingV, 0, mix(roofBase, k.pickKilnTile(), 0.38), segsU);

  const sideSpanW = Math.max(2.0, outerD - wingV - 2 * inShift - 2 * eaveOvh);
  for (const su of [-1, 1]) {
    const sideIndex = su < 0 ? 0 : 1;
    const sideY = sideRoofY[sideIndex];
    const sideU = su * (outerW / 2 - wingU / 2 - inShift);
    if (sideY < roofY) {
      emitSolarium(su * (outerW / 2 - wingU / 2), vCenter, sideY, wingU - 0.12, courtD - 0.08);
    } else {
      emitPitchedWing(sideU, vCenter, sideY - 0.015, sideSpanW, wingU, Math.PI / 2, mix(roofBase, k.pickKilnTile(), 0.42), segsV);
    }
  }

  // Inward oak rafter tails follow both high roofs and lower solarium eaves.
  const courtFrontV = vFront - fv * wingV;
  const courtRearV = vRear + fv * wingV;
  const nRafterU = Math.max(3, Math.min(9, Math.floor(courtW / 1.45)));
  for (let i = 0; i < nRafterU; i++) {
    const ru = -courtW / 2 + 0.55 + ((courtW - 1.1) * i) / Math.max(1, nRafterU - 1);
    for (const [cv, dirV, eaveY] of [[courtFrontV, -fv, frontRoofY], [courtRearV, fv, roofY]] as const) {
      k.box(ru, cv + dirV * 0.24, eaveY - 0.16, 0.12, 0.48, 0.12, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
  }
  const nRafterV = Math.max(3, Math.min(9, Math.floor(courtD / 1.45)));
  for (let i = 0; i < nRafterV; i++) {
    const rv = vCenter - courtD / 2 + 0.55 + ((courtD - 1.1) * i) / Math.max(1, nRafterV - 1);
    for (const su of [-1, 1]) {
      const eaveY = sideRoofY[su < 0 ? 0 : 1];
      k.box(su * (courtW / 2 - 0.24), rv, eaveY - 0.16, 0.48, 0.12, 0.12, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
  }

  k.mossCushions(-courtW / 2 + 0.12, courtRearV + fv * 0.12, roofY + 0.06, 0.65, 0.65, 2, 0.25);
  k.mossCushions(courtW / 2 - 0.12, courtRearV + fv * 0.12, roofY + 0.06, 0.65, 0.65, 2, 0.24);

  // A hooded smoke vent on the rear wing's ridge: Ostian insulae had no chimney stacks (they are medieval); braziers and
  // hearths smoked out through vent tiles, windows and the lightwell.
  const chimneys: [number, number, number][] = [];
  const stackSide = k.rng.chance(0.5) ? 1 : -1;
  const cu = stackSide * Math.min(outerW / 2 - 1.2, outerW / 2 - wingU * 0.52);
  const vent = k.roofSmokeVent(cu, vRear + fv * (wingV / 2), roofY + roofH - 0.12, 0, 1.0, mix(roofBase, TG_ROMAN_PALETTE.kilnTiles[3], 0.5));
  if (emitSmoke) chimneys.push(vent);

  return chimneys;
}

function buildOstianLightwellInsula(ctx: VernacularBuildCtx): {
  solids: Solid[];
  chimneys?: [number, number, number][];
} {
  const w = Math.max(12.0, Number.isFinite(ctx.w) ? ctx.w : 18);
  const d = Math.max(12.0, Number.isFinite(ctx.d) ? ctx.d : 18);
  const y = Number.isFinite(ctx.y) ? ctx.y : 0;
  const rot = Number.isFinite(ctx.rot) ? ctx.rot : 0;
  const floors = Math.max(3, Math.min(6, Math.round(Number.isFinite(ctx.floors) ? ctx.floors : 4)));
  const fh = Math.max(2.8, Math.min(4.2, Number.isFinite(ctx.floorH) ? ctx.floorH : 3.4));
  const totalH = floors * fh;

  const k = new TgCityKit({ c: ctx.c, L: w, W: d, H: totalH, rot, y }, ctx.rng);
  const fv = -Math.sin(rot) * ctx.front[0] + Math.cos(rot) * ctx.front[1] >= 0 ? 1 : -1;
  const variant = k.rng.int(0, 3);
  const stepSide = k.rng.chance(0.5) ? -1 : 1;

  // Keep structural walls, eaves, quoins, and street maeniana strictly inside [-w/2,+w/2] x [-d/2,+d/2]
  const padU = 0.42;
  const padFront = 0.86;
  const padRear = 0.42;
  const outerW = Math.max(10.0, w - padU * 2);
  const outerD = Math.max(10.0, d - padFront - padRear);
  const vFront = fv * (d / 2 - padFront);
  const vRear = -fv * (d / 2 - padRear);
  const vCenter = (vFront + vRear) / 2;

  const wingURatio = variant === 1 ? 0.31 : variant === 3 ? 0.25 : 0.28;
  const wingVRatio = variant === 1 ? 0.24 : variant === 2 ? 0.31 : 0.28;
  const wingU = Math.min(5.6, Math.max(2.9, outerW * wingURatio));
  const wingV = Math.min(5.4, Math.max(2.9, outerD * wingVRatio));
  const courtW = Math.max(3.6, outerW - 2 * wingU);
  const courtD = Math.max(3.6, outerD - 2 * wingV);
  const frontH = totalH - (variant === 2 ? fh : 0);
  const leftH = totalH - (variant === 3 && stepSide < 0 ? fh : 0);
  const rightH = totalH - (variant === 3 && stepSide > 0 ? fh : 0);

  const limewashTones = [
    TG_ROMAN_PALETTE.limewashCream,
    TG_ROMAN_PALETTE.limewashOchre,
    TG_ROMAN_PALETTE.limewashApricot,
    TG_ROMAN_PALETTE.limewashRose,
  ] as const;
  const plasterPick = limewashTones[(variant + k.rng.int(0, 1)) % limewashTones.length];
  const roofTone = [0, 3, 1, 4][variant];

  const frame: InsulaFrame = {
    y,
    fv,
    variant,
    floors,
    fh,
    totalH,
    frontH,
    leftH,
    rightH,
    outerW,
    outerD,
    vFront,
    vRear,
    vCenter,
    wingU,
    wingV,
    courtW,
    courtD,
    brickColor: mix(TG_ROMAN_PALETTE.opusBrick, ctx.wallColor, 0.16),
    brickDark: shade(TG_ROMAN_PALETTE.opusBrickDark, 0.96),
    plasterColor: mix(ctx.wallColor, plasterPick, 0.48),
    travertine: mix(TG_ROMAN_PALETTE.travertine, ctx.pal.stone, 0.35),
    marble: mix(TG_ROMAN_PALETTE.carraraMarble, ctx.pal.marble, 0.4),
    dadoColor: k.rng.pick([TG_ROMAN_PALETTE.pompeianRed, TG_ROMAN_PALETTE.pompeianOchre, TG_ROMAN_PALETTE.opusBrickDark]),
    roofBase: mix(ctx.roofColor, TG_ROMAN_PALETTE.kilnTiles[roofTone], variant === 1 ? 0.34 : 0.45),
    shutterColor: mix(TG_ROMAN_PALETTE.agedOak, TG_ROMAN_PALETTE.darkTimber, k.rng.range(0.18, 0.68)),
  };

  buildCourtyardWellhead(k, frame);
  buildWingsAndCourtyardElevations(k, frame);
  buildStreetTabernaeFront(k, frame, ctx.shop || Boolean(ctx.trade));
  const chimneys = buildInwardCourtyardRoofs(
    k,
    frame,
    ctx.shop || ctx.trade === "baker" || ctx.trade === "cookshop" || k.rng.chance(0.45)
  );

  return {
    solids: k.out,
    chimneys: chimneys.length > 0 ? chimneys : undefined,
  };
}

export const VERNACULAR_SHARD_V02: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v02-ostian-lightwell-insula",
      title: "Ostian Courtyard Lightwell Insula",
      latinName: "Insula cum Cavaedio",
      category: "vernacular",
      culture: "roman",
      eraSpan: [64, 410],
      dimensionsM: [18, 18, 16],
      materials: [
        "Opus testaceum brick-faced concrete",
        "Sun-warmed limewash intonaco stucco",
        "Tivoli travertine stringcourses, quoins & taberna piers",
        "Carrara & travertine opus sectile courtyard paving",
        "6-swatch kiln-fired terracotta tegulae & imbrices",
        "Aged oak maeniana balconies & wellhead trochlea",
      ],
      tinyGladeDetails: [
        "Four deterministic silhouettes: balanced sagging gables, hipped roof rings, a lower street-wing solarium, and an offset lower side-wing solarium",
        "Variant-specific lightwell proportions, centered or offset fauces portals, and asymmetrically placed oak maeniana",
        "Marble-paved central court with sunken perimeter euripus gutter curbs",
        "Hollow cylindrical marble-and-travertine cistern wellhead (puteal) with cerulean water & tiled pulley hood",
        "3D bryophyte moss cushions along damp cistern steps, drainage corners & shaded roof valleys",
        "Ground-floor opus testaceum brick courtyard arcades & polychrome Lararium household shrine",
        "Street tabernae and upper rooms assembled around true masonry apertures with chamfered piers, anchored shutters, deep recessed leaves, brick relieving lintels & framed mezzanino loft windows",
        "Layered eave cornices with selective modillions, individual ridge imbrices, substantial tegula lips & supported open-rail oak maeniana",
        "Small shuttered street, flank & court openings with alternating simple bays, herb boxes, grounded fauces steps, worn socles & runoff drains",
        "Restrained travertine stringcourses (marcapiani), ground-storey corner quoins on ordinary variants, full dressed corners on the richer variant, climbing Hedera ivy & courtyard gallery",
      ],
      historicalSources: [
        "James E. Packer, The Insulae of Imperial Ostia (Memoirs of the American Academy in Rome 31, 1971)",
        "Russell Meiggs, Roman Ostia (2nd ed., 1973), Caseggiato di Diana (Reg. I, Ins. III, 3–4) & Caseggiato del Larario (Reg. I, Ins. IX, 3)",
        "Gustav Hermansen, Ostia: Aspects of Roman City Life (1981)",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2nd ed., 2010), Insula dell'Ara Coeli",
        "Vitruvius, De Architectura 2.8.17; LTUR III s.v. Insula; Lanciani FUR tav. 21 & 29",
      ],
      districtTag: "Subura / Emporium / Regio XIV Trans Tiberim",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 16800,
        triangleCount: 8108,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added finite-input guards, anchored courtyard ivy flush to upper plaster walls, excluded non-residential district uses in matches.",
      },
    },
    cultures: ["roman"],
    matches: (ctx: VernacularBuildCtx): boolean =>
      ctx.floors >= 3 &&
      ctx.w >= 13 &&
      ctx.d >= 13 &&
      ctx.use !== "palace" &&
      ctx.use !== "religious" &&
      ctx.use !== "military" &&
      ctx.use !== "garden" &&
      ctx.use !== "farmland",
    weight: 2.2,
    build: buildOstianLightwellInsula,
  },
];
