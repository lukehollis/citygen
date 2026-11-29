// Tiny Glade Roman Urban Vernacular Shard v02 — Ostian Courtyard Lightwell Insula
// Modeled on Hadrianic-Antonine brick-and-stucco courtyard apartment blocks (Caseggiato di Diana,
// Caseggiato del Larario, Casa di Serapide at Ostia Antica, and Rome's Insula dell'Ara Coeli):
// four inward-sloping 6-swatch sagging kiln terracotta wings framing a marble-paved central lightwell
// court with cylindrical cistern wellhead (puteal), damp 3D bryophyte moss cushions, climbing Hedera
// ivy, ground-floor tabernae & courtyard brick arcades, brick relieving lintels (piattabande),
// travertine stringcourses (marcapiani), corner quoins, and cantilevered oak maeniana balconies.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

interface InsulaFrame {
  y: number;
  fv: number;
  floors: number;
  fh: number;
  totalH: number;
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
}

/**
 * Ground-floor street tabernae shopfronts, central pedimented fauces vestibule portal,
 * travertine piers, 3D brick relieving lintels (piattabande), mezzanino loft windows,
 * timber/linen street canopy, and cantilevered oak maeniana balconies.
 */
function buildStreetTabernaeFront(k: TgCityKit, f: InsulaFrame, hasShop: boolean): void {
  const { y, fv, floors, fh, outerW, vFront, brickColor, brickDark, travertine, marble, roofBase } = f;
  const frontTurn = fv > 0 ? 0 : Math.PI;

  // Travertine street crepido (sidewalk threshold apron) grounded at y, strictly inside d/2
  k.box(0, vFront + fv * 0.38, y, outerW + 0.2, 0.74, 0.22, shade(travertine, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // Odd bay count so the central bay is always the arched fauces passage into the lightwell court
  const rawBays = Math.max(3, Math.min(7, Math.round(outerW / 3.2)));
  const nBays = rawBays % 2 === 0 ? Math.max(3, rawBays - 1) : rawBays;
  const usableW = Math.max(6.0, outerW - 0.8);
  const bayW = usableW / Math.max(1, nBays);
  const centerIdx = Math.floor(nBays / 2);
  const pierH = fh * 0.9;
  const openH = fh * 0.72;

  // Travertine dividing piers & molded impost capitals along the street facade
  for (let i = 0; i <= nBays; i++) {
    const pu = -usableW / 2 + i * bayW;
    const isPortalJamb = i === centerIdx || i === centerIdx + 1;
    const pw = isPortalJamb ? 0.46 : 0.38;
    const pd = isPortalJamb ? 0.34 : 0.28;
    k.box(pu, vFront + fv * (pd / 2), y, pw, pd, pierH, isPortalJamb ? travertine : shade(travertine, 0.96), TG_SURF.travertineAshlar);
    k.box(pu, vFront + fv * (pd / 2 + 0.03), y + openH - 0.06, pw + 0.14, pd + 0.1, 0.14, marble, TG_SURF.travertineAshlar, undefined, 0, true);
  }

  // Per-bay street openings: central fauces portal + flanking vaulted tabernae with brick relieving lintels
  for (let i = 0; i < nBays; i++) {
    const bu = -usableW / 2 + (i + 0.5) * bayW;
    const spanW = Math.max(1.2, bayW - 0.44);
    const isFauces = i === centerIdx;

    // Deep recessed interior shadow reveal
    k.box(bu, vFront + fv * 0.04, y + 0.22, spanW, 0.12, openH - 0.22, isFauces ? "#31241d" : shade(brickColor, 0.46), undefined, undefined, 0, true);
    // 3D Opus Testaceum brick flat-arch relieving lintel (piattabanda) & travertine keystone
    k.box(bu, vFront + fv * 0.13, y + openH, spanW + 0.22, 0.24, 0.28, brickDark, TG_SURF.opusTestaceum, undefined, 0, true);
    k.box(bu, vFront + fv * 0.16, y + openH - 0.02, 0.24, 0.28, 0.34, travertine, TG_SURF.travertineAshlar, undefined, 0, true);

    if (isFauces) {
      // Recessed oak double doors & street-facing triangular aedicula pediment (ridge perpendicular to street)
      k.box(bu, vFront + fv * 0.08, y + 0.22, Math.min(1.65, spanW * 0.72), 0.1, openH - 0.34, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
      k.box(bu, vFront + fv * 0.24, y + openH + 0.28, spanW + 0.74, 0.42, 0.18, marble, TG_SURF.travertineAshlar, undefined, 0, true);
      k.gable(bu, vFront + fv * 0.24, y + openH + 0.46, 0.44, spanW + 0.78, 0.52, k.pickKilnTile(), TG_SURF.terracottaRoof, travertine, Math.PI / 2, true);
    } else {
      // Mezzanino (shop loft) casement slot directly above the brick relieving lintel
      const mezY = y + openH + 0.32;
      const mezH = Math.max(0.32, fh - openH - 0.44);
      k.box(bu, vFront + fv * 0.07, mezY, Math.min(1.15, spanW * 0.52), 0.1, mezH, "#2f2b33", undefined, undefined, 0, true);
      if (hasShop || i % 2 === 0) {
        k.box(bu - spanW * 0.16, vFront + fv * 0.22, y + 0.22, spanW * 0.56, 0.34, 0.86, mix(travertine, brickColor, 0.35), TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
      }
      // Projecting striped linen awning or terracotta pent-eaves strictly inside lot boundary
      if (hasShop && k.rng.chance(0.45)) {
        const awningC = k.rng.pick([TG_ROMAN_PALETTE.awningLinen, TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningSaffron]);
        k.box(bu, vFront + fv * 0.35, y + openH + 0.18, spanW + 0.1, 0.66, 0.12, awningC, TG_SURF.linenCloth, undefined, 0, true);
      } else {
        k.box(bu, vFront + fv * 0.34, y + fh - 0.16, spanW + 0.16, 0.64, 0.14, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
        k.gable(bu, vFront + fv * 0.34, y + fh - 0.02, spanW + 0.2, 0.66, 0.26, mix(roofBase, k.pickKilnTile(), 0.4), TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.agedOak, frontTurn, true);
      }
    }
  }

  // Upper-storey street brick relieving lintels & travertine window sills aligned to facade bays
  for (let fl = 1; fl < floors; fl++) {
    const flBaseY = y + fl * fh;
    const lintelY = flBaseY + Math.min(fh - 0.42, 2.14);
    for (let i = 0; i < nBays; i++) {
      const bu = -usableW / 2 + (i + 0.5) * bayW;
      k.box(bu, vFront + fv * 0.08, lintelY, Math.min(1.22, bayW * 0.44), 0.14, 0.22, brickDark, TG_SURF.opusTestaceum, undefined, 0, true);
      k.box(bu, vFront + fv * 0.09, flBaseY + 0.84, Math.min(1.28, bayW * 0.46), 0.16, 0.1, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }

  // Cantilevered Roman oak maeniana balconies on upper street storeys (bounded strictly inside d/2)
  const balcY = y + fh * 2 - 0.04;
  const balcDepth = 0.72;
  if (outerW >= 15.5) {
    const wingBalcW = Math.min(4.8, (outerW - 3.4) * 0.42);
    for (const su of [-1, 1]) {
      k.maenianum(su * (outerW * 0.27), vFront + fv * 0.34, balcY, wingBalcW, balcDepth, frontTurn);
    }
  } else {
    k.maenianum(0, vFront + fv * 0.34, balcY, Math.min(6.4, outerW * 0.52), balcDepth, frontTurn);
  }
  if (floors >= 4 && k.rng.chance(0.55)) {
    k.maenianum(0, vFront + fv * 0.34, y + fh * 3 - 0.04, Math.min(5.2, outerW * 0.38), balcDepth * 0.92, frontTurn);
  }
}

/**
 * Four non-overlapping structural wings (ground-floor opus testaceum brick + upper-storey
 * sunlit limewash insula facades), exterior alternating corner quoins, continuous storey
 * stringcourses (marcapiani) on exterior & courtyard faces, ground courtyard brick arcades,
 * rear Lararium shrine niche, courtyard relieving lintels, and climbing Hedera ivy.
 */
function buildWingsAndCourtyardElevations(k: TgCityKit, f: InsulaFrame): void {
  const {
    y, fv, floors, fh, totalH, outerW, outerD, vFront, vRear, vCenter,
    wingU, wingV, courtW, courtD, brickColor, brickDark, plasterColor, travertine, marble, dadoColor,
  } = f;

  const upperH = Math.max(fh, totalH - fh);
  const upperSurf = makeFacadeSurf(FACADE.insula, fh, y + fh, 3.05, false);

  // Non-overlapping 4-wing ring: front & rear span full outerW; sides span courtD cleanly between them
  const wings: { u: number; v: number; w: number; d: number }[] = [
    { u: 0, v: vFront - fv * (wingV / 2), w: outerW, d: wingV },
    { u: 0, v: vRear + fv * (wingV / 2), w: outerW, d: wingV },
    { u: -outerW / 2 + wingU / 2, v: vCenter, w: wingU, d: courtD },
    { u: outerW / 2 - wingU / 2, v: vCenter, w: wingU, d: courtD },
  ];

  for (const wng of wings) {
    k.box(wng.u, wng.v, y, wng.w + 0.12, wng.d + 0.12, 0.42, shade(travertine, 0.94), TG_SURF.travertineAshlar);
    k.box(wng.u, wng.v, y + 0.4, wng.w, wng.d, fh - 0.4, brickColor, TG_SURF.opusTestaceum);
    k.box(wng.u, wng.v, y + fh, wng.w, wng.d, upperH, plasterColor, upperSurf);
  }

  // Pompeian painted dado strips along rear & side exterior masonry feet
  const dadoH = Math.min(1.18, fh * 0.34);
  k.box(0, vRear - fv * 0.03, y + 0.42, outerW + 0.06, 0.08, dadoH, dadoColor, undefined, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.box(su * (outerW / 2 + 0.03), vCenter, y + 0.42, 0.08, outerD + 0.04, dadoH, dadoColor, undefined, undefined, 0, true);
  }

  // Continuous travertine stringcourses (marcapiani) on EVERY storey around exterior & courtyard shaft
  for (let fl = 1; fl < floors; fl++) {
    const sy = y + fl * fh - 0.09;
    const beltH = fl === 1 ? 0.24 : 0.19;
    const beltC = fl === 1 ? travertine : shade(travertine, 0.98);
    k.box(0, vFront + fv * 0.06, sy, outerW + 0.24, 0.16, beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(0, vRear - fv * 0.06, sy, outerW + 0.24, 0.16, beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
    for (const su of [-1, 1]) {
      k.box(su * (outerW / 2 + 0.06), vCenter, sy, 0.16, outerD - 0.02, beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    for (const sv of [-1, 1]) {
      k.box(0, vCenter + sv * (courtD / 2 - 0.05), sy, courtW + 0.04, 0.14, beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    for (const su of [-1, 1]) {
      k.box(su * (courtW / 2 - 0.05), vCenter, sy, 0.14, Math.max(0.5, courtD - 0.2), beltH, beltC, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }

  // Alternating long-and-short travertine corner quoins on all 4 outer corners
  const courseH = 0.6;
  const nCourses = Math.min(24, Math.max(4, Math.floor((totalH - 0.5) / courseH)));
  for (const su of [-1, 1]) {
    for (const vEdge of [vFront, vRear]) {
      const sv = vEdge === vFront ? fv : -fv;
      for (let cIdx = 0; cIdx < nCourses; cIdx++) {
        const longU = cIdx % 2 === 0;
        const qw = longU ? 0.52 : 0.34;
        const qd = longU ? 0.34 : 0.52;
        const qc = shade(travertine, 0.94 + ((cIdx * 5 + (su > 0 ? 2 : 0)) % 4) * 0.024);
        k.box(su * (outerW / 2 - qw / 2 + 0.05), vEdge - sv * (qd / 2 - 0.05), y + 0.42 + cIdx * courseH, qw, qd, courseH - 0.05, qc, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
  }

  // Ground-floor brick relieving arcades framing all four sides of the central lightwell court
  const arcDepth = 0.36;
  const arcH = fh - 0.28;
  const nArchU = Math.max(2, Math.min(5, Math.floor(courtW / 2.25)));
  const bayU = courtW / Math.max(1, nArchU);
  const awU = Math.min(1.42, bayU * 0.64);
  const ahU = Math.max(0.95, Math.min(arcH * 0.56, arcH - awU / 2 - 0.38));

  const sideSpan = Math.max(2.2, courtD - arcDepth * 2 - 0.04);
  const nArchV = Math.max(2, Math.min(5, Math.floor(sideSpan / 2.25)));
  const bayV = sideSpan / Math.max(1, nArchV);
  const awV = Math.min(1.42, bayV * 0.64);
  const ahV = Math.max(0.95, Math.min(arcH * 0.56, arcH - awV / 2 - 0.38));

  const courtFrontV = vFront - fv * wingV;
  const courtRearV = vRear + fv * wingV;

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

  // Upper-storey courtyard brick relieving lintels & travertine window sills facing the lightwell
  for (let fl = 1; fl < floors; fl++) {
    const lintelY = y + fl * fh + Math.min(fh - 0.42, 2.14);
    const sillY = y + fl * fh + 0.84;
    for (let i = 0; i < nArchU; i++) {
      const lu = -courtW / 2 + (i + 0.5) * bayU;
      for (const [cv, dirV] of [[courtFrontV, -fv], [courtRearV, fv]] as const) {
        k.box(lu, cv + dirV * 0.06, lintelY, Math.min(1.16, bayU * 0.52), 0.12, 0.2, brickDark, TG_SURF.opusTestaceum, undefined, 0, true);
        k.box(lu, cv + dirV * 0.07, sillY, Math.min(1.22, bayU * 0.55), 0.14, 0.09, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
    for (let i = 0; i < nArchV; i++) {
      const lv = vCenter - sideSpan / 2 + (i + 0.5) * bayV;
      for (const su of [-1, 1]) {
        const cu = su * (courtW / 2);
        k.box(cu - su * 0.06, lv, lintelY, 0.12, Math.min(1.16, bayV * 0.52), 0.2, brickDark, TG_SURF.opusTestaceum, undefined, 0, true);
        k.box(cu - su * 0.07, lv, sillY, 0.14, Math.min(1.22, bayV * 0.55), 0.09, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
  }

  // Optional cozy timber courtyard gallery balcony on spacious lightwells
  if (courtW >= 6.4) {
    k.maenianum(0, courtFrontV - fv * 0.34, y + fh * 2 - 0.04, Math.min(4.2, courtW * 0.52), 0.64, fv > 0 ? Math.PI : 0);
  }

  // Climbing Hedera ivy twining up two opposite courtyard walls (hugging plaster above ground arcade)
  const ivyClimbH = fh * k.rng.range(1.45, Math.min(2.6, floors - 0.4));
  k.climbingIvy(-courtW / 2 + 0.14, courtRearV + fv * 0.48, y + 0.48, ivyClimbH, 0);
  k.climbingIvy(courtW / 2 - 0.14, courtFrontV - fv * 0.48, y + 0.48, ivyClimbH * 0.85, Math.PI);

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
 * Crowning exterior travertine cornice, stepped outer brick brow, four inward-sloping
 * 6-swatch sagging kiln terracotta wings (compluviate drainage toward the lightwell),
 * inward oak rafter eaves, roof valley moss cushions, and brick hearth flue stack.
 */
function buildInwardCourtyardRoofs(
  k: TgCityKit,
  f: InsulaFrame,
  emitSmoke: boolean
): [number, number, number][] {
  const {
    y, fv, totalH, outerW, outerD, vFront, vRear, vCenter,
    wingU, wingV, courtW, courtD, brickColor, brickDark, plasterColor, travertine, roofBase,
  } = f;

  const roofY = y + totalH;
  const corniceH = 0.24;

  // Crowning exterior travertine cornice belt (remains >= 0.22m strictly inside lot bounds)
  k.box(0, vFront + fv * 0.08, roofY - corniceH, outerW + 0.34, 0.26, corniceH, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(0, vRear - fv * 0.08, roofY - corniceH, outerW + 0.34, 0.26, corniceH, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.box(su * (outerW / 2 + 0.08), vCenter, roofY - corniceH, 0.26, outerD - 0.1, corniceH, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  }

  // Low outer brick attic brow wall above fascia line framing the inward-pouring roof ring
  const browH = 0.34;
  k.box(0, vFront - fv * 0.14, roofY + 0.02, outerW, 0.28, browH, brickColor, TG_SURF.opusTestaceum, TG_SURF.travertineAshlar, 0, true);
  k.box(0, vRear + fv * 0.14, roofY + 0.02, outerW, 0.28, browH, brickColor, TG_SURF.opusTestaceum, TG_SURF.travertineAshlar, 0, true);
  for (const su of [-1, 1]) {
    k.box(su * (outerW / 2 - 0.14), vCenter, roofY + 0.02, 0.28, Math.max(1.0, outerD - 0.56), browH, brickColor, TG_SURF.opusTestaceum, TG_SURF.travertineAshlar, 0, true);
  }

  // Four inward-shifted 6-swatch sagging kiln terracotta wings draining into the central court
  const roofH = Math.min(2.05, Math.max(1.22, Math.min(wingU, wingV) * 0.36));
  const eaveOvh = 0.22;
  const inShift = 0.12;
  const segsU = outerW > 18 ? 3 : 2;
  const segsV = outerD > 18 ? 3 : 2;
  const gableWallC = mix(plasterColor, travertine, 0.45);

  const frontRearW = Math.max(6.0, outerW - 0.18);
  for (const wingVPos of [vFront - fv * (wingV / 2 + inShift), vRear + fv * (wingV / 2 + inShift)]) {
    k.saggingGableRoof(0, wingVPos, roofY, frontRearW, wingV, roofH, {
      roofColor: mix(roofBase, k.pickKilnTile(), 0.38),
      gableWallColor: gableWallC,
      turn: 0,
      sagAmount: Math.min(0.22, roofH * 0.1),
      eaveOverhang: eaveOvh,
      segments: segsU,
      antefixes: true,
    });
  }

  const sideSpanW = Math.max(2.0, outerD - wingV - 2 * inShift - 2 * eaveOvh);
  for (const su of [-1, 1]) {
    k.saggingGableRoof(su * (outerW / 2 - wingU / 2 - inShift), vCenter, roofY - 0.015, sideSpanW, wingU, roofH - 0.015, {
      roofColor: mix(roofBase, k.pickKilnTile(), 0.42),
      gableWallColor: gableWallC,
      turn: Math.PI / 2,
      sagAmount: Math.min(0.2, roofH * 0.095),
      eaveOverhang: eaveOvh,
      segments: segsV,
      antefixes: true,
    });
  }

  // Exposed aged-oak inward eaves rafter tails along all 4 courtyard roof edges
  const courtFrontV = vFront - fv * wingV;
  const courtRearV = vRear + fv * wingV;
  const nRafterU = Math.max(3, Math.min(9, Math.floor(courtW / 1.45)));
  for (let i = 0; i < nRafterU; i++) {
    const ru = -courtW / 2 + 0.55 + ((courtW - 1.1) * i) / Math.max(1, nRafterU - 1);
    for (const [cv, dirV] of [[courtFrontV, -fv], [courtRearV, fv]] as const) {
      k.box(ru, cv + dirV * 0.24, roofY - 0.16, 0.12, 0.48, 0.12, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
  }
  const nRafterV = Math.max(3, Math.min(9, Math.floor(courtD / 1.45)));
  for (let i = 0; i < nRafterV; i++) {
    const rv = vCenter - courtD / 2 + 0.55 + ((courtD - 1.1) * i) / Math.max(1, nRafterV - 1);
    for (const su of [-1, 1]) {
      k.box(su * (courtW / 2 - 0.24), rv, roofY - 0.16, 0.48, 0.12, 0.12, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
  }

  // Shaded moss cushions along two inner roof valley corners
  k.mossCushions(-courtW / 2 + 0.12, courtRearV + fv * 0.12, roofY + 0.06, 0.65, 0.65, 2, 0.25);
  k.mossCushions(courtW / 2 - 0.12, courtRearV + fv * 0.12, roofY + 0.06, 0.65, 0.65, 2, 0.24);

  // Brick hearth / cookshop terracotta-capped flue stack on rear corner wing
  const chimneys: [number, number, number][] = [];
  const stackSide = k.rng.chance(0.5) ? 1 : -1;
  const cu = stackSide * (outerW / 2 - wingU * 0.52);
  const cv = vRear + fv * (wingV * 0.52);
  const stackH = roofH + 1.05;
  k.box(cu, cv, roofY + 0.15, 0.72, 0.72, stackH, brickDark, TG_SURF.opusTestaceum, undefined, 0, true);
  k.box(cu, cv, roofY + 0.15 + stackH, 0.86, 0.86, 0.14, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.cyl(cu, cv, roofY + 0.29 + stackH, 0.2, 0.34, TG_ROMAN_PALETTE.kilnTiles[2], 8, 0.16, undefined, undefined, true);
  if (emitSmoke) {
    const [wx, wz] = k.at(cu, cv);
    chimneys.push([wx, roofY + 0.65 + stackH, wz]);
  }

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

  // Keep structural walls, eaves, quoins, and street maeniana strictly inside [-w/2,+w/2] x [-d/2,+d/2]
  const padU = 0.42;
  const padFront = 0.86;
  const padRear = 0.42;
  const outerW = Math.max(10.0, w - padU * 2);
  const outerD = Math.max(10.0, d - padFront - padRear);
  const vFront = fv * (d / 2 - padFront);
  const vRear = -fv * (d / 2 - padRear);
  const vCenter = (vFront + vRear) / 2;

  const wingU = Math.min(5.2, Math.max(2.9, outerW * 0.28));
  const wingV = Math.min(5.2, Math.max(2.9, outerD * 0.28));
  const courtW = Math.max(3.6, outerW - 2 * wingU);
  const courtD = Math.max(3.6, outerD - 2 * wingV);

  const plasterPick = k.rng.pick([
    TG_ROMAN_PALETTE.limewashCream,
    TG_ROMAN_PALETTE.limewashOchre,
    TG_ROMAN_PALETTE.limewashApricot,
    TG_ROMAN_PALETTE.limewashRose,
  ]);

  const frame: InsulaFrame = {
    y,
    fv,
    floors,
    fh,
    totalH,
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
    dadoColor: k.rng.pick([TG_ROMAN_PALETTE.pompeianRed, TG_ROMAN_PALETTE.pompeianOchre]),
    roofBase: mix(ctx.roofColor, k.pickKilnTile(), 0.45),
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
        "Four inward-shifted 6-swatch sagging kiln terracotta wings draining into the central lightwell",
        "Marble-paved central court with sunken perimeter euripus gutter curbs",
        "Hollow cylindrical marble-and-travertine cistern wellhead (puteal) with cerulean water & tiled pulley hood",
        "3D bryophyte moss cushions along damp cistern steps, drainage corners & shaded roof valleys",
        "Ground-floor opus testaceum brick courtyard arcades & polychrome Lararium household shrine",
        "Street tabernae with travertine piers, 3D brick relieving lintels (piattabande) & mezzanino loft windows",
        "Continuous travertine stringcourses (marcapiani), alternating corner quoins, climbing Hedera ivy & oak maeniana",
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
