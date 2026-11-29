// Central Tiny Glade Art Database — Linear Shard L04 (Roman Aqueducts)
// Bespoke Tiny Glade procedural blueprints for:
//   1. Aqua Marcia, Tepula & Julia (`a5-aqua-marcia`, 144-33 BC) — Anio tufa triple-specus & Porta Tiburtina
//   2. Aqua Virgo (`a5-aqua-virgo`, 19 BC / AD 46) — Claudian rusticated travertine arcade & Via Lata arch
//   3. Aqua Antoniniana (`a5-aqua-antoniniana`, AD 212, + `*` Roman aqueduct fallback) — Severan kiln-brick
//      arcade & marble-clad Via Appia pedimented crossing ("Arch of Drusus")

import { TgCityKit, TG_ROMAN_PALETTE, TG_SURF } from "@/art-db/kit/tgCityKit";
import type { LinearMonumentBlueprint, LinearSample } from "@/art-db/types";
import type { Placed } from "@/worlds/cities/engine/landmarks";
import type { Rng } from "@/worlds/cities/engine/rng";
import { mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";

interface AqueductSegment {
  mid: [number, number];
  len: number;
  rot: number;
  baseY: number;
  topY: number;
}

interface PierStyle {
  plinthColor: string;
  shaftColor: string;
  impostColor: string;
  shaftSurf: Surface;
  plinthSurf: Surface;
  buttressColor?: string;
  engagedColumns?: boolean;
  brickBands?: boolean;
  ivySide?: number;
  moss?: boolean;
}

function appendSolids(dst: Solid[], src: readonly Solid[]): void {
  for (let i = 0; i < src.length; i++) dst.push(src[i]);
}

/**
 * Computes a continuous Roman hydraulic crest profile (`libramentum`, Vitruvius VIII.6.1):
 * stays razor-level (with a subtle 0.18% flow gradient) across valleys up to 10.5 m deep,
 * and smoothly bridges rolling urban terrain without jagged vertical steps.
 */
function buildAqueductSegments(samples: LinearSample[], height: number): AqueductSegment[] {
  if (samples.length < 2) return [];
  const effH = Math.max(4.5, Number.isFinite(height) && height > 0 ? height : 10);
  const n = samples.length;

  let minY = Infinity;
  let maxY = -Infinity;
  const distAcc: number[] = [0];
  for (let i = 0; i < n; i++) {
    const sy = Number.isFinite(samples[i].y) ? samples[i].y : 0;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
    if (i > 0) {
      distAcc.push(
        distAcc[i - 1] +
          Math.hypot(samples[i].p[0] - samples[i - 1].p[0], samples[i].p[1] - samples[i - 1].p[1])
      );
    }
  }

  const crests: number[] = new Array<number>(n);
  if (maxY - minY <= 10.5) {
    const levelTop = Math.max(minY + effH, maxY + Math.max(4.6, effH * 0.62));
    const totalDist = Math.max(1, distAcc[n - 1]);
    const totalDrop = Math.min(0.28, totalDist * 0.0018);
    for (let i = 0; i < n; i++) crests[i] = levelTop - (distAcc[i] / totalDist) * totalDrop;
  } else {
    for (let i = 0; i < n; i++) crests[i] = (Number.isFinite(samples[i].y) ? samples[i].y : minY) + effH;
    const minClear = Math.max(4.8, effH * 0.65);
    const maxRise = Math.max(effH + 14, effH * 2.05);
    for (let pass = 0; pass < 6; pass++) {
      const next = crests.slice();
      for (let i = 1; i < n - 1; i++) {
        const avg = 0.25 * crests[i - 1] + 0.5 * crests[i] + 0.25 * crests[i + 1];
        const sy = Number.isFinite(samples[i].y) ? samples[i].y : minY;
        next[i] = Math.min(sy + maxRise, Math.max(sy + minClear, avg));
      }
      for (let i = 0; i < n; i++) crests[i] = next[i];
    }
  }

  const segs: AqueductSegment[] = [];
  for (let i = 1; i < n; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    const dx = b.p[0] - a.p[0];
    const dz = b.p[1] - a.p[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.45) continue;
    const ay = Number.isFinite(a.y) ? a.y : minY;
    const by = Number.isFinite(b.y) ? b.y : minY;
    segs.push({
      mid: [(a.p[0] + b.p[0]) * 0.5, (a.p[1] + b.p[1]) * 0.5],
      len,
      rot: Math.atan2(dz, dx),
      baseY: Math.min(ay, by) - 0.45,
      topY: (crests[i - 1] + crests[i]) * 0.5,
    });
  }
  return segs;
}

function makeSegKit(seg: AqueductSegment, effW: number, rng: Rng): TgCityKit {
  const placed: Placed = {
    c: seg.mid,
    L: seg.len,
    W: effW,
    H: Math.max(1, seg.topY - seg.baseY),
    rot: seg.rot,
    y: seg.baseY,
  };
  return new TgCityKit(placed, rng);
}

/** Grounded Roman pier with stepped plinth, chamfered transition, imposts, optional pilasters/columns, moss & ivy. */
function sculptPier(
  k: TgCityKit,
  pierU: number,
  baseY: number,
  arcadeTopY: number,
  springY: number,
  pierW: number,
  bodyD: number,
  effW: number,
  style: PierStyle
): void {
  const h = Math.max(1.2, arcadeTopY - baseY);
  const plinthH = Math.min(1.1, h * 0.16);
  const plinthD = Math.min(effW * 0.96, bodyD + 0.42);
  const plinthW = pierW + 0.36;

  k.box(pierU, 0, baseY, plinthW, plinthD, plinthH * 0.72, style.plinthColor, style.plinthSurf);
  k.frustum(
    pierU, 0, baseY + plinthH * 0.72, plinthW, plinthD, plinthH * 0.32,
    pierW + 0.14, Math.min(effW * 0.88, bodyD + 0.16), shade(style.plinthColor, 1.03), style.plinthSurf
  );
  k.box(pierU, 0, baseY + plinthH, pierW + 0.08, bodyD + 0.08, Math.max(0.4, h - plinthH), style.shaftColor, style.shaftSurf);

  const impY = Math.max(baseY + plinthH + 0.4, Math.min(arcadeTopY - 0.55, springY));
  k.box(pierU, 0, impY - 0.14, pierW + 0.28, Math.min(effW * 0.94, bodyD + 0.32), 0.26, style.impostColor, TG_SURF.travertineAshlar, undefined, 0, true);

  if (style.buttressColor) {
    const buttH = Math.max(0.6, impY - (baseY + plinthH));
    for (const sv of [-1, 1]) {
      k.box(pierU, sv * (bodyD * 0.5 + 0.08), baseY + plinthH, pierW * 0.68, 0.2, buttH, style.buttressColor, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  if (style.engagedColumns && impY - (baseY + plinthH) >= 2.2) {
    const colR = Math.min(0.24, effW * 0.072);
    for (const sv of [-1, 1]) {
      k.col(pierU, sv * Math.min(effW * 0.41, bodyD * 0.5 + colR * 0.45), baseY + plinthH, colR, impY - (baseY + plinthH) - 0.08, "tuscan", shade(style.shaftColor, 1.03), undefined, true);
    }
  }
  if (style.brickBands) {
    const bandCount = Math.min(5, Math.floor((impY - baseY - plinthH - 0.6) / 2.1));
    for (let bIdx = 1; bIdx <= bandCount; bIdx++) {
      k.box(pierU, 0, baseY + plinthH + bIdx * 2.1, pierW + 0.16, Math.min(effW * 0.86, bodyD + 0.14), 0.14, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }
  if (style.moss) k.mossCushions(pierU, 0, baseY + plinthH + 0.02, pierW * 0.85, Math.min(effW * 0.52, bodyD * 0.62), 2, 0.22);
  if (style.ivySide && h >= 3.2) {
    const side = style.ivySide > 0 ? 1 : -1;
    k.climbingIvy(pierU, side * Math.min(effW * 0.34, bodyD * 0.46), baseY + plinthH + 0.15, Math.min(h * 0.64, 5.2), side > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
}

/** Single-tier or adaptive two-tier Roman masonry arches with sculpted travertine keystones. */
function sculptArcadeSpan(
  k: TgCityKit,
  baseY: number,
  arcadeH: number,
  len: number,
  bodyD: number,
  effW: number,
  wallColor: string,
  wallSurf: Surface,
  keystoneColor: string,
  twoTierAt = 15.5
): number {
  if (arcadeH < 2.8) {
    k.box(0, 0, baseY, len + 0.08, bodyD, Math.max(0.6, arcadeH), wallColor, wallSurf);
    return baseY + arcadeH * 0.6;
  }
  const nBays = Math.max(1, Math.round(len / 10.5));
  const tiers = arcadeH > twoTierAt ? 2 : 1;
  const tierH = arcadeH / tiers;
  let lowerSpringY = baseY + tierH * 0.48;

  for (let t = 0; t < tiers; t++) {
    const ty = baseY + t * tierH;
    const td = t === 0 ? bodyD : Math.max(1.4, bodyD * 0.86);
    const tBays = t === 0 ? nBays : Math.min(nBays * 2, Math.max(1, Math.round(len / 6.2)));
    const tBay = len / Math.max(1, tBays);
    const aw = Math.max(0.85, Math.min(tBay * 0.64, tierH * 0.72));
    const maxAh = tierH - aw * 0.5 - 0.48;
    const ah = Math.max(0.45, Math.min(tierH * 0.48, maxAh));

    if (maxAh >= 0.45 && aw >= 0.8) {
      k.arcade(0, 0, ty, len + 0.08, td, tierH + 0.04, tBays, aw, ah, t === 0 ? wallColor : shade(wallColor, 1.03), 0, wallSurf);
      if (t === 0) lowerSpringY = ty + ah;
      const crownY = ty + ah + aw * 0.5;
      for (let b = 0; b < tBays; b++) {
        k.box(-len * 0.5 + tBay * (b + 0.5), 0, crownY - 0.14, Math.min(0.48, aw * 0.14), Math.min(effW * 0.88, td + 0.18), 0.42, keystoneColor, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    } else {
      k.box(0, 0, ty, len + 0.08, td, tierH + 0.04, wallColor, wallSurf);
    }
    if (tiers === 2 && t === 0) {
      k.box(0, 0, ty + tierH - 0.16, len + 0.16, Math.min(effW * 0.96, bodyD + 0.34), 0.34, keystoneColor, TG_SURF.travertineAshlar);
    }
  }
  return lowerSpringY;
}

/** Miniature Roman aqueduct inspection shaft (*puteus*) with sagging 6-swatch terracotta roof. */
function sculptPuteusKiosk(k: TgCityKit, u: number, baseY: number, effW: number, wallColor: string, roofColor: string): void {
  const kw = Math.min(2.2, effW * 0.72);
  const kd = Math.min(effW * 0.74, 2.25);
  k.box(u, 0, baseY, kw + 0.24, kd + 0.2, 0.18, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u, 0, baseY + 0.18, kw, kd, 1.05, wallColor, TG_SURF.travertineAshlar, undefined, 0, true);
  k.saggingGableRoof(u, 0, baseY + 1.23, kw, kd - 0.18, 0.58, {
    roofColor,
    gableWallColor: TG_ROMAN_PALETTE.travertine,
    segments: 2,
    eaveOverhang: 0.12,
  });
}

/** Open spring-fed settling trough (*piscina limaria*) exposing gleaming cerulean water atop the specus. */
function sculptOpenWaterTrough(k: TgCityKit, u: number, baseY: number, spanU: number, troughD: number, curbColor: string): void {
  k.box(u, 0, baseY, spanU, troughD * 0.54, 0.18, TG_ROMAN_PALETTE.ceruleanWater, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.box(u, sv * (troughD * 0.38), baseY, spanU + 0.06, troughD * 0.24, 0.32, curbColor, TG_SURF.travertineAshlar, undefined, 0, true);
  }
}

// --- 1. Aqua Marcia, Tepula & Julia (`a5-aqua-marcia`, 144-33 BC) ---------------------------------

const AQUA_MARCIA_BP: LinearMonumentBlueprint = {
  meta: {
    id: "linear:rome:a5-aqua-marcia",
    title: "Aqua Marcia, Tepula & Julia",
    latinName: "Aqua Marcia, Tepula et Iulia (Triplex Specus)",
    category: "linear",
    culture: "roman",
    eraSpan: [-140, 537],
    landmarkIds: ["a5-aqua-marcia"],
    dimensionsM: [72, 3, 10],
    materials: [
      "Anio tufa ashlar (opus quadratum)", "Peperino volcanic stone plinths",
      "Tivoli travertine imposts & Augustan crossing arch", "Opus reticulatum & opus testaceum upper channels",
      "6-swatch kiln terracotta specus cap",
    ],
    tinyGladeDetails: [
      "Three stacked water channels (Marcia, Tepula, Julia) in distinct historic masonry",
      "Arch of Augustus over Via Tiburtina (Porta Tiburtina, 5 BC) with bucrania frieze & triple CIL VI 1244-1246 attic",
      "Severan brick reinforcing pier buttresses & travertine arch keystones",
      "Sagging kiln-terracotta upper roof cap, open piscina limaria settling trough & puteus kiosks",
      "Calcareous sinter-damp bryophyte moss cushions & climbing Hedera ivy",
    ],
    historicalSources: [
      "Frontinus, De Aquis Urbis Romae 7-9", "Pliny the Elder, NH 31.41",
      "T. Ashby, The Aqueducts of Ancient Rome (1935)", "Platner-Ashby, Topographical Dictionary of Ancient Rome",
      "CIL VI 1244-1246 (Porta Tiburtina Augustan Arch)", "LTUR I, Aqua Marcia / Aqua Tepula / Aqua Iulia",
    ],
    districtTag: "Esquilinus — Porta Tiburtina to Viminal",
    audit: {
      passed: true,
      auditedBy: "critic-c10",
      vertexCount: 8732,
      triangleCount: 4098,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Inset terminal start/end piers flush beneath aqueduct envelope; verified triple stacked Marcia/Tepula/Julia masonry, Porta Tiburtina CIL VI 1244-1246 attic with bucrania, sagging roof & Frontinus 7-9.",
    },
  },
  linearKind: "aqueduct",
  landmarkIds: ["a5-aqua-marcia"],
  buildLinear(samples, width, height, pal, rng, lm) {
    const segs = buildAqueductSegments(samples, height);
    if (segs.length === 0) return [];

    const effW = Math.max(2.2, Number.isFinite(width) && width > 0 ? width : 3.0);
    const bodyD = effW * 0.74;
    const tufaBase = lm?.color ?? mix(TG_ROMAN_PALETTE.anisTufa, pal.stone, 0.16);
    const travertine = TG_ROMAN_PALETTE.travertine;
    const peperino = TG_ROMAN_PALETTE.peperino;
    const midIdx = Math.floor(segs.length / 2);
    const out: Solid[] = [];
    let prevWasHero = false;

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const k = makeSegKit(seg, effW, rng);
      const specusTotalH = Math.min(3.05, Math.max(2.1, (seg.topY - seg.baseY) * 0.3));
      const specusBaseY = seg.topY - specusTotalH;
      const arcadeH = Math.max(1.2, specusBaseY - seg.baseY);
      const pierW = Math.min(2.3, Math.max(1.2, seg.len * 0.24));
      const isPortaTiburtina = i === midIdx && seg.len >= 4.0 && arcadeH >= 3.6;

      if (isPortaTiburtina) {
        // Hero Setpiece: Arch of Augustus over the Via Tiburtina (5 BC, Porta Tiburtina)
        const archD = Math.min(effW * 0.84, bodyD + 0.26);
        const aw = Math.max(1.4, Math.min(seg.len * 0.64, arcadeH * 0.8));
        const ah = Math.max(0.55, Math.min(arcadeH * 0.44, arcadeH - aw * 0.5 - 0.55));
        k.arcade(0, 0, seg.baseY, seg.len + 0.08, archD, arcadeH + 0.04, 1, aw, ah, travertine, 0, TG_SURF.grandAshlar);

        for (const su of [-1, 1]) {
          const ju = su * Math.min(seg.len * 0.41, aw * 0.5 + 0.75);
          k.box(su * seg.len * 0.5, 0, seg.baseY, pierW * 0.72, Math.min(effW * 0.92, archD + 0.16), arcadeH, shade(travertine, 0.96), TG_SURF.grandAshlar);
          k.box(ju, 0, seg.baseY, 1.35, Math.min(effW * 0.96, archD + 0.28), 1.15, shade(travertine, 0.95), TG_SURF.grandAshlar);
          for (const sv of [-1, 1]) {
            k.col(ju, sv * Math.min(effW * 0.42, archD * 0.5 + 0.06), seg.baseY + 1.15, Math.min(0.24, effW * 0.072), Math.max(1.4, arcadeH - 1.35), "ionic", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
          }
        }
        // Architrave + sculpted bucrania frieze + triple-zone CIL VI 1244-1246 marble attic
        k.box(0, 0, specusBaseY - 0.34, seg.len + 0.26, Math.min(effW * 0.98, archD + 0.36), 0.36, shade(travertine, 1.04), TG_SURF.travertineAshlar);
        const nBuc = Math.max(4, Math.min(9, Math.round(seg.len / 1.45)));
        for (let b = 0; b < nBuc; b++) {
          const bu = -seg.len * 0.42 + (seg.len * 0.84 * b) / Math.max(1, nBuc - 1);
          k.box(bu, 0, specusBaseY - 0.26, 0.28, Math.min(effW * 0.96, archD + 0.34), 0.22, TG_ROMAN_PALETTE.carraraMarble, undefined, undefined, 0, true);
        }
        const zoneH = (specusTotalH - 0.38) / 3;
        const zoneColors = [TG_ROMAN_PALETTE.carraraMarble, travertine, shade(TG_ROMAN_PALETTE.carraraMarble, 0.97)];
        for (let z = 0; z < 3; z++) {
          const zy = specusBaseY + z * zoneH;
          k.box(0, 0, zy, seg.len * 0.96, archD + 0.06, zoneH - 0.08, zoneColors[z], TG_SURF.grandAshlar);
          k.box(0, 0, zy + zoneH - 0.09, seg.len + 0.16, Math.min(effW * 0.96, archD + 0.24), 0.11, shade(travertine, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
        }
        k.box(0, 0, seg.topY - 0.36, seg.len + 0.24, Math.min(effW * 0.98, archD + 0.32), 0.36, shade(travertine, 1.05), TG_SURF.travertineAshlar);
        for (const su of [-1, 1]) k.cyl(su * (seg.len * 0.4), 0, seg.topY, 0.22, 0.72, TG_ROMAN_PALETTE.giltBronze, 8, 0.08, undefined, undefined, true);
        prevWasHero = true;
      } else {
        // Standard Anio Tufa Arcade carrying the Triple Specus (Marcia / Tepula / Julia)
        const springY = sculptArcadeSpan(k, seg.baseY, arcadeH, seg.len, bodyD, effW, tufaBase, TG_SURF.grandAshlar, travertine, 15.5);
        const pierStyle: PierStyle = {
          plinthColor: peperino,
          shaftColor: shade(tufaBase, 0.96),
          impostColor: travertine,
          shaftSurf: TG_SURF.grandAshlar,
          plinthSurf: TG_SURF.rusticAshlar,
          buttressColor: i % 3 === 1 ? TG_ROMAN_PALETTE.opusBrickDark : undefined,
          ivySide: i % 2 === 0 ? 1 : -1,
          moss: true,
        };
        const startPierU = i === 0 ? -seg.len * 0.5 + pierW * 0.38 : -seg.len * 0.5;
        if (!prevWasHero) sculptPier(k, startPierU, seg.baseY, specusBaseY, springY, pierW, bodyD, effW, pierStyle);
        if (i === segs.length - 1) sculptPier(k, seg.len * 0.5 - pierW * 0.38, seg.baseY, specusBaseY, springY, pierW, bodyD, effW, { ...pierStyle, buttressColor: undefined, ivySide: undefined });
        prevWasHero = false;

        k.box(0, 0, specusBaseY - 0.14, seg.len + 0.14, Math.min(effW * 0.94, bodyD + 0.3), 0.2, travertine, TG_SURF.travertineAshlar);
        const hMarcia = specusTotalH * 0.36;
        k.box(0, 0, specusBaseY + 0.06, seg.len + 0.1, bodyD + 0.04, hMarcia, tufaBase, TG_SURF.travertineAshlar);
        k.box(0, 0, specusBaseY + 0.06 + hMarcia, seg.len + 0.14, bodyD + 0.16, 0.1, travertine, TG_SURF.travertineAshlar, undefined, 0, true);

        const yTepula = specusBaseY + 0.16 + hMarcia;
        const hTepula = specusTotalH * 0.24;
        k.box(0, 0, yTepula, seg.len + 0.08, bodyD * 0.92, hTepula, mix(peperino, TG_ROMAN_PALETTE.anisTufa, 0.45), TG_SURF.opusReticulatum);
        k.box(0, 0, yTepula + hTepula, seg.len + 0.12, bodyD * 0.98, 0.09, travertine, undefined, undefined, 0, true);

        const yJulia = yTepula + hTepula + 0.09;
        const hJulia = Math.max(0.38, specusTotalH * 0.22);
        k.box(0, 0, yJulia, seg.len + 0.08, bodyD * 0.84, hJulia, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum);

        if (i === 0) {
          sculptOpenWaterTrough(k, 0, yJulia + hJulia, seg.len * 0.86, bodyD * 0.82, travertine);
        } else {
          const roofH = Math.max(0.42, seg.topY - (yJulia + hJulia));
          k.saggingGableRoof(0, 0, yJulia + hJulia, seg.len + 0.04, Math.min(effW * 0.72, bodyD * 0.82), roofH, {
            roofColor: k.pickKilnTile(), gableWallColor: travertine, segments: 2, eaveOverhang: 0.12, sagAmount: 0.08,
          });
          if (i === 1 || (i > 2 && i % 6 === 0 && i !== midIdx)) {
            sculptPuteusKiosk(k, -seg.len * 0.32, yJulia + hJulia + roofH * 0.52, effW, travertine, k.pickKilnTile());
          }
        }
        if (i % 2 === 1) k.mossCushions(0, 0, specusBaseY + 0.06, seg.len * 0.45, bodyD * 0.65, 2, 0.2);
      }
      appendSolids(out, k.out);
    }
    return out;
  },
};

// --- 2. Aqua Virgo — Campus Martius Arcade (`a5-aqua-virgo`, 19 BC / AD 46) ----------------------

const AQUA_VIRGO_BP: LinearMonumentBlueprint = {
  meta: {
    id: "linear:rome:a5-aqua-virgo",
    title: "Aqua Virgo (Campus Martius Arcade)",
    latinName: "Aqua Virgo (Arcus Claudii in Campo Martio)",
    category: "linear",
    culture: "roman",
    eraSpan: [-19, 1600],
    landmarkIds: ["a5-aqua-virgo"],
    dimensionsM: [72, 3, 8],
    materials: [
      "Bossed rustic Tivoli travertine (opus quadratum)", "Carrara marble inscription attic & Corinthian capitals",
      "Vaulted travertine & concrete specus", "Gilt-bronze triumphal quadriga & acroteria",
      "6-swatch kiln terracotta puteus hoods",
    ],
    tinyGladeDetails: [
      "Claudian rusticated travertine piers with engaged Tuscan half-columns (Via del Nazareno order)",
      "Triumphal Arch of Claudius (AD 46-52) with paired Corinthian columns, CIL VI 1252 attic & bronze quadriga",
      "Vaulted travertine specus alternating with open spring-water inspection troughs",
      "Downstream castellum divisorium fountain hood feeding toward Baths of Agrippa",
      "Spring-cooled bryophyte moss cushions & trailing Hedera ivy",
    ],
    historicalSources: [
      "Frontinus, De Aquis Urbis Romae 10, 22", "Cassius Dio 54.11.7",
      "CIL VI 920 & 1252 (Arcus Claudii, Via Lata & Via del Nazareno)",
      "Platner-Ashby, Topographical Dictionary of Ancient Rome (Aqua Virgo)",
      "LTUR I, Aqua Virgo & Arcus Claudii", "A. Claridge, Rome: An Oxford Archaeological Guide",
    ],
    districtTag: "Campus Martius — Via del Nazareno to Thermae Agrippae",
    audit: {
      passed: true,
      auditedBy: "critic-c10",
      vertexCount: 9588,
      triangleCount: 4512,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 10,
      notes: "Inset terminal piers flush inside envelope & projected downstream Castellum Divisorium marble basins & bronze waterspouts proud of pier faces for full visibility; verified Arch of Claudius CIL VI 920/1252.",
    },
  },
  linearKind: "aqueduct",
  landmarkIds: ["a5-aqua-virgo"],
  buildLinear(samples, width, height, pal, rng, lm) {
    const segs = buildAqueductSegments(samples, height);
    if (segs.length === 0) return [];

    const effW = Math.max(2.2, Number.isFinite(width) && width > 0 ? width : 3.0);
    const bodyD = effW * 0.72;
    const travertine = lm?.color ?? mix(TG_ROMAN_PALETTE.travertine, pal.stone, 0.14);
    const marble = TG_ROMAN_PALETTE.carraraMarble;
    const midIdx = Math.floor(segs.length / 2);
    const out: Solid[] = [];
    let prevWasHero = false;

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const k = makeSegKit(seg, effW, rng);
      const specusH = Math.min(2.3, Math.max(1.75, (seg.topY - seg.baseY) * 0.28));
      const entabY = seg.topY - specusH;
      const arcadeH = Math.max(1.2, entabY - seg.baseY);
      const pierW = Math.min(2.25, Math.max(1.15, seg.len * 0.23));
      const isClaudianArch = i === midIdx && seg.len >= 4.0 && arcadeH >= 3.4;

      if (isClaudianArch) {
        // Hero Setpiece: Triumphal Arch of Claudius over Via Lata / Via del Nazareno (AD 46-52)
        const archD = Math.min(effW * 0.82, bodyD + 0.24);
        const aw = Math.max(1.4, Math.min(seg.len * 0.62, arcadeH * 0.8));
        const ah = Math.max(0.55, Math.min(arcadeH * 0.44, arcadeH - aw * 0.5 - 0.5));
        k.arcade(0, 0, seg.baseY, seg.len + 0.08, archD, arcadeH + 0.04, 1, aw, ah, travertine, 0, TG_SURF.grandAshlar);

        for (const su of [-1, 1]) {
          const cu = su * Math.min(seg.len * 0.41, aw * 0.5 + 0.72);
          k.box(su * seg.len * 0.5, 0, seg.baseY, pierW * 0.7, Math.min(effW * 0.92, archD + 0.14), arcadeH, shade(travertine, 0.96), TG_SURF.grandAshlar);
          k.box(cu, 0, seg.baseY, 1.38, Math.min(effW * 0.98, archD + 0.44), 1.05, shade(travertine, 0.96), TG_SURF.grandAshlar);
          for (const sv of [-1, 1]) {
            k.col(cu, sv * Math.min(effW * 0.42, archD * 0.5 + 0.14), seg.baseY + 1.05, Math.min(0.24, effW * 0.072), Math.max(1.4, arcadeH - 1.25), "corinthian", marble, undefined, true);
          }
        }
        k.box(0, 0, entabY - 0.12, seg.len + 0.24, Math.min(effW * 0.96, archD + 0.34), 0.34, marble, TG_SURF.grandAshlar);
        k.box(0, 0, entabY + 0.22, seg.len + 0.36, Math.min(effW * 0.99, archD + 0.46), 0.24, shade(marble, 1.04), TG_SURF.travertineAshlar);

        const atticY = entabY + 0.46;
        const atticH = Math.max(1.2, seg.topY - atticY + 0.35);
        k.box(0, 0, atticY, seg.len * 0.94, archD + 0.06, atticH, travertine, TG_SURF.grandAshlar);
        k.box(0, 0, atticY + 0.22, seg.len * 0.62, archD + 0.18, atticH * 0.62, marble, TG_SURF.marblePaving, undefined, 0, true);
        k.box(0, 0, atticY + atticH, seg.len * 0.98, Math.min(effW * 0.96, archD + 0.28), 0.24, shade(marble, 1.04), TG_SURF.travertineAshlar);

        const crownY = atticY + atticH + 0.24;
        k.quadriga(0, 0, crownY, Math.min(2.45, effW * 0.8), Math.PI / 2, TG_ROMAN_PALETTE.giltBronze);
        for (const su of [-1, 1]) k.statue(su * (seg.len * 0.38), 0, crownY, 1.75, TG_ROMAN_PALETTE.agedBronze, false, true);
        prevWasHero = true;
      } else {
        // Claudian Rusticated Travertine Arcade (Via del Nazareno order)
        const springY = sculptArcadeSpan(k, seg.baseY, arcadeH, seg.len, bodyD, effW, travertine, TG_SURF.rusticAshlar, marble, 14.5);
        const pierStyle: PierStyle = {
          plinthColor: shade(travertine, 0.94),
          shaftColor: travertine,
          impostColor: marble,
          shaftSurf: TG_SURF.rusticAshlar,
          plinthSurf: TG_SURF.grandAshlar,
          engagedColumns: true,
          ivySide: i % 2 === 1 ? 1 : -1,
          moss: true,
        };
        const startPierU = i === 0 ? -seg.len * 0.5 + pierW * 0.38 : -seg.len * 0.5;
        if (!prevWasHero) sculptPier(k, startPierU, seg.baseY, entabY, springY, pierW, bodyD, effW, pierStyle);
        if (i === segs.length - 1) sculptPier(k, seg.len * 0.5 - pierW * 0.38, seg.baseY, entabY, springY, pierW, bodyD, effW, { ...pierStyle, ivySide: undefined });
        prevWasHero = false;

        k.box(0, 0, entabY - 0.1, seg.len + 0.14, Math.min(effW * 0.92, bodyD + 0.28), 0.26, marble, TG_SURF.travertineAshlar);
        const wallH = specusH * 0.52;
        k.box(0, 0, entabY + 0.16, seg.len + 0.1, bodyD + 0.04, wallH, travertine, TG_SURF.grandAshlar);

        const vaultH = Math.max(0.45, seg.topY - (entabY + 0.16 + wallH));
        if (i % 3 === 1) {
          sculptOpenWaterTrough(k, 0, entabY + 0.16 + wallH, seg.len * 0.9, bodyD * 0.92, marble);
        } else {
          k.vault(0, 0, entabY + 0.16 + wallH, seg.len + 0.1, bodyD * 0.94, vaultH, shade(travertine, 1.03), 0, TG_SURF.travertineAshlar, 8);
          for (const sv of [-1, 1]) k.box(0, sv * (bodyD * 0.46), entabY + 0.16 + wallH, seg.len + 0.12, 0.22, 0.24, marble, TG_SURF.travertineAshlar, undefined, 0, true);
          if (i === 0 || (i > 1 && i % 5 === 0 && i !== midIdx)) {
            sculptPuteusKiosk(k, -seg.len * 0.3, entabY + 0.16 + wallH + vaultH * 0.42, effW, travertine, k.pickKilnTile());
          }
        }
        // Downstream Castellum Divisorium fountain terminal toward the Baths of Agrippa
        if (i === segs.length - 1) {
          const castU = seg.len * 0.34;
          const castW = Math.min(2.8, seg.len * 0.35);
          const castD = Math.min(effW * 0.92, bodyD + 0.36);
          const basinD = Math.max(0.32, effW * 0.48 - bodyD * 0.5);
          const basinV = bodyD * 0.5 + basinD * 0.5;
          k.box(castU, 0, entabY, castW, castD, specusH + 0.55, travertine, TG_SURF.grandAshlar);
          k.hip(castU, 0, entabY + specusH + 0.55, castW + 0.24, Math.min(effW * 0.98, castD + 0.2), 0.85, k.pickKilnTile(), TG_SURF.terracottaRoof);
          for (const sv of [-1, 1]) {
            k.box(castU, sv * basinV, seg.baseY + 0.45, castW * 0.78, basinD, 0.58, marble, TG_SURF.travertineAshlar, undefined, 0, true);
            k.box(castU, sv * basinV, seg.baseY + 0.98, castW * 0.64, basinD * 0.68, 0.1, TG_ROMAN_PALETTE.ceruleanWater, undefined, undefined, 0, true);
            k.box(castU, sv * (bodyD * 0.5 + 0.1), seg.baseY + 1.48, 0.22, 0.26, 0.16, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
            k.mossCushions(castU, sv * basinV, seg.baseY + 1.04, castW * 0.52, basinD * 0.55, 2, 0.18);
          }
        }
      }
      appendSolids(out, k.out);
    }
    return out;
  },
};

// --- 3. Aqua Antoniniana & Default Roman Aqueduct (`a5-aqua-antoniniana`, `*`) -------------------

const AQUA_ANTONINIANA_BP: LinearMonumentBlueprint = {
  meta: {
    id: "linear:rome:a5-aqua-antoniniana",
    title: "Aqua Antoniniana (Baths of Caracalla Branch)",
    latinName: "Aqua Antoniniana (Rivus Marcius & Arcus Drusi)",
    category: "linear",
    culture: "roman",
    eraSpan: [212, 537],
    landmarkIds: ["a5-aqua-antoniniana", "*"],
    dimensionsM: [72, 3, 12],
    materials: [
      "Severan opus testaceum kiln-fired brick", "Horizontal bipedales bonding courses",
      "Tivoli travertine plinths & impost blocks", "Carrara & Numidian giallo antico marble on Via Appia crossing",
      "6-swatch kiln terracotta roof tiles",
    ],
    tinyGladeDetails: [
      "Tall 12m Severan kiln-brick arcade with travertine imposts & bipedales brick stringcourses",
      "Marble-clad Via Appia crossing arch ('Arch of Drusus') with paired Numidian columns & triangular pediment",
      "Barrel-vaulted brick specus with sagging kiln-terracotta inspection pavilions & terminal bath castellum",
      "Adaptive two-tier valley arcade & material support for default '*' Roman aqueducts",
      "Warm brick-foot bryophyte moss cushions & climbing Hedera ivy",
    ],
    historicalSources: [
      "Platner-Ashby, Topographical Dictionary of Ancient Rome (Aqua Antoniniana & Arcus Drusi)",
      "R. Lanciani, Forma Urbis Romae (FUR) pl. 46", "T. Ashby, The Aqueducts of Ancient Rome (1935)",
      "A. Claridge, Rome: An Oxford Archaeological Guide (Arch of Drusus / Via Appia)",
      "LTUR I, Aqua Antoniniana & Arcus: Via Appia",
    ],
    districtTag: "Regio I Porta Capena — Via Appia to Thermae Antoninianae",
    audit: {
      passed: true,
      auditedBy: "critic-c10",
      vertexCount: 9086,
      triangleCount: 4242,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Inset terminal start/end piers flush beneath aqueduct envelope; verified Severan opus testaceum brick bands, Arch of Drusus Via Appia pediment & Numidian columns, Baths castellum & Lanciani FUR pl. 46.",
    },
  },
  linearKind: "aqueduct",
  landmarkIds: ["a5-aqua-antoniniana", "*"],
  buildLinear(samples, width, height, pal, rng, lm) {
    const segs = buildAqueductSegments(samples, height);
    if (segs.length === 0) return [];

    const effW = Math.max(2.2, Number.isFinite(width) && width > 0 ? width : 3.0);
    const bodyD = effW * 0.74;
    const isBrick = !lm || lm.id === "a5-aqua-antoniniana" || lm.material === "brick" || lm.material === "concrete";
    const mainColor =
      lm?.color ??
      (isBrick
        ? TG_ROMAN_PALETTE.opusBrick
        : lm?.material === "tufa"
          ? mix(TG_ROMAN_PALETTE.anisTufa, pal.stone, 0.2)
          : mix(TG_ROMAN_PALETTE.travertine, pal.stone, 0.25));
    const mainSurf: Surface = isBrick
      ? TG_SURF.opusTestaceum
      : lm?.material === "tufa"
        ? TG_SURF.grandAshlar
        : TG_SURF.travertineAshlar;
    const travertine = TG_ROMAN_PALETTE.travertine;
    const marble = TG_ROMAN_PALETTE.carraraMarble;
    const midIdx = Math.floor(segs.length / 2);
    const out: Solid[] = [];
    let prevWasHero = false;

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const k = makeSegKit(seg, effW, rng);
      const specusH = Math.min(2.65, Math.max(1.9, (seg.topY - seg.baseY) * 0.24));
      const specusBaseY = seg.topY - specusH;
      const arcadeH = Math.max(1.2, specusBaseY - seg.baseY);
      const pierW = Math.min(2.35, Math.max(1.2, seg.len * 0.23));
      const isArchOfDrusus = i === midIdx && seg.len >= 4.0 && arcadeH >= 3.8;

      if (isArchOfDrusus) {
        // Hero Setpiece: Caracalla's Marble Via Appia Crossing ("Arch of Drusus", c. AD 212)
        const archD = Math.min(effW * 0.8, bodyD + 0.18);
        const aw = Math.max(1.5, Math.min(seg.len * 0.58, arcadeH * 0.72));
        const ah = Math.max(0.65, Math.min(arcadeH * 0.45, arcadeH - aw * 0.5 - 0.65));
        k.arcade(0, 0, seg.baseY, seg.len + 0.08, archD, arcadeH + 0.04, 1, aw, ah, marble, 0, TG_SURF.grandAshlar);

        const colSpanU = Math.min(seg.len * 0.39, aw * 0.5 + 0.76);
        const colR = Math.min(0.22, effW * 0.068);
        const pedH = Math.min(2.2, arcadeH * 0.24);
        for (const su of [-1, 1]) {
          k.box(su * seg.len * 0.5, 0, seg.baseY, pierW * 0.72, Math.min(effW * 0.9, archD + 0.12), arcadeH, shade(travertine, 0.97), TG_SURF.grandAshlar);
          k.box(su * colSpanU, 0, seg.baseY, 1.48, Math.min(effW * 0.96, archD + 0.46), pedH, travertine, TG_SURF.grandAshlar);
          for (const sv of [-1, 1]) {
            k.col(su * colSpanU, sv * Math.min(effW * 0.42, archD * 0.5 + 0.12), seg.baseY + pedH, colR, Math.max(1.6, arcadeH - pedH - 0.22), "corinthian", TG_ROMAN_PALETTE.gialloAntico, undefined, true);
          }
        }
        const pedW = Math.min(seg.len * 0.88, colSpanU * 2 + 1.35);
        const pedDepth = Math.min(effW * 0.94, archD + 0.36);
        k.box(0, 0, specusBaseY - 0.24, pedW + 0.2, pedDepth, 0.32, marble, TG_SURF.grandAshlar);
        k.box(0, 0, specusBaseY + 0.08, pedW + 0.34, Math.min(effW * 0.98, pedDepth + 0.14), 0.18, shade(marble, 1.04), TG_SURF.travertineAshlar);
        k.gable(0, 0, specusBaseY + 0.26, pedDepth, pedW, Math.min(1.65, pedW * 0.2), k.pickKilnTile(), TG_SURF.terracottaRoof, marble, Math.PI / 2);

        const atticH = Math.max(0.85, seg.topY - (specusBaseY + 0.26));
        k.box(0, 0, specusBaseY + 0.26, seg.len + 0.08, bodyD * 0.78, atticH, mainColor, mainSurf);
        k.box(0, 0, seg.topY - 0.16, seg.len + 0.14, bodyD * 0.88, 0.2, travertine, TG_SURF.travertineAshlar);
        for (const su of [-1, 1]) k.statue(su * (pedW * 0.42), 0, seg.topY + 0.04, 1.65, TG_ROMAN_PALETTE.agedBronze, false, true);
        prevWasHero = true;
      } else {
        // Tall Severan Kiln-Brick Arcade (or adaptive 2-tier Roman aqueduct fallback)
        const springY = sculptArcadeSpan(k, seg.baseY, arcadeH, seg.len, bodyD, effW, mainColor, mainSurf, travertine, 15.0);
        const pierStyle: PierStyle = {
          plinthColor: travertine,
          shaftColor: shade(mainColor, 0.95),
          impostColor: travertine,
          shaftSurf: mainSurf,
          plinthSurf: TG_SURF.grandAshlar,
          brickBands: isBrick,
          ivySide: i % 2 === 0 ? -1 : 1,
          moss: true,
        };
        const startPierU = i === 0 ? -seg.len * 0.5 + pierW * 0.38 : -seg.len * 0.5;
        if (!prevWasHero) sculptPier(k, startPierU, seg.baseY, specusBaseY, springY, pierW, bodyD, effW, pierStyle);
        if (i === segs.length - 1) sculptPier(k, seg.len * 0.5 - pierW * 0.38, seg.baseY, specusBaseY, springY, pierW, bodyD, effW, { ...pierStyle, ivySide: undefined });
        prevWasHero = false;

        k.box(0, 0, specusBaseY - 0.12, seg.len + 0.14, Math.min(effW * 0.94, bodyD + 0.3), 0.22, travertine, TG_SURF.travertineAshlar);
        const chanH = specusH * 0.52;
        k.box(0, 0, specusBaseY + 0.1, seg.len + 0.1, bodyD + 0.02, chanH, shade(mainColor, 1.04), mainSurf);

        const vaultH = Math.max(0.5, seg.topY - (specusBaseY + 0.1 + chanH));
        if (i === 0) {
          sculptOpenWaterTrough(k, 0, specusBaseY + 0.1 + chanH, seg.len * 0.86, bodyD * 0.88, travertine);
        } else {
          k.vault(0, 0, specusBaseY + 0.1 + chanH, seg.len + 0.1, bodyD * 0.92, vaultH, shade(mainColor, 0.94), 0, mainSurf, 8);
          for (const sv of [-1, 1]) k.box(0, sv * (bodyD * 0.45), specusBaseY + 0.1 + chanH, seg.len + 0.12, 0.2, 0.2, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
          if (i === 1 || (i > 2 && i % 5 === 0 && i !== midIdx)) {
            sculptPuteusKiosk(k, -seg.len * 0.28, specusBaseY + 0.1 + chanH + vaultH * 0.45, effW, shade(mainColor, 1.06), k.pickKilnTile());
          }
        }
        if (i % 2 === 1) k.mossCushions(0, 0, specusBaseY + 0.1, seg.len * 0.42, bodyD * 0.62, 2, 0.21);

        // Terminal Baths of Caracalla cistern headworks (*castellum*) at downstream end
        if (i === segs.length - 1) {
          const headU = seg.len * 0.32;
          const headW = Math.min(3.0, seg.len * 0.36);
          const headD = Math.min(effW * 0.94, bodyD + 0.36);
          k.box(headU, 0, specusBaseY, headW, headD, specusH + 0.45, mainColor, mainSurf);
          k.box(headU, 0, specusBaseY + specusH + 0.38, headW + 0.18, Math.min(effW * 0.98, headD + 0.16), 0.16, travertine, TG_SURF.travertineAshlar);
          k.saggingGableRoof(headU, 0, specusBaseY + specusH + 0.54, headW, headD - 0.18, 0.78, {
            roofColor: k.pickKilnTile(), gableWallColor: travertine, segments: 2, eaveOverhang: 0.12, antefixes: true,
          });
        }
      }
      appendSolids(out, k.out);
    }
    return out;
  },
};

export const LINEAR_SHARD_L04: LinearMonumentBlueprint[] = [
  AQUA_MARCIA_BP,
  AQUA_VIRGO_BP,
  AQUA_ANTONINIANA_BP,
];
