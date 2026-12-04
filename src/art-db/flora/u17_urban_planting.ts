// Tiny Glade Central Art Database — Flora Shard U17
// Planting of the dense Roman quarters, drawn as instanced foliage props near the camera (never meshed citywide):
// wall-foot weeds (pellitory-of-the-wall, red valerian, caper and wall grasses in the joints of the brick and kerbs),
// climbing ivy (Hedera helix) on crooked woody runners with individual cordate leaves, terracotta pots of myrtle, box,
// rosemary and roses at the doorsteps, a clipped laurel in a dolium-pot, and vine pergolas (Vitis vinifera on chestnut
// posts) in the light courts. All are Old World plants attested in Roman gardens (Pliny NH 12-21; the garden paintings
// of the Villa of Livia at Prima Porta and the House of the Vettii; Jashemski, The Gardens of Pompeii, 1979-93), so none
// fails the pre-1492 rule. Pots follow the planted terracotta *ollae perforatae* found in Pompeian garden soil.

import type { BufferGeometry } from "three";
import { makeRng, type Rng } from "@/worlds/cities/engine/rng";
import { TG_ROMAN_PALETTE } from "../kit/tgCityKit";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { TinyGladeArtAssetMeta, UrbanPropBlueprint } from "../types";

type V3 = [number, number, number];

const IVY_DARK = ["#2f5226", "#38602c", "#3f6a30"] as const;
const IVY_FRESH = ["#5a8a3b", "#6f9a42", "#86a84a"] as const;
const GRASS = ["#7c9a40", "#8fab4a", "#6c8c3b", "#a3b955", "#b4bf62"] as const;
const PELLITORY = ["#5a7f37", "#68893c", "#789842"] as const;
const ACANTHUS = ["#4e7a3a", "#5b8640", "#689247"] as const;
const ACANTHUS_FLOWER = ["#d9cfe0", "#b9a3c4", "#e8e0d8"] as const;
const VALERIAN = ["#c4506a", "#d06a7e", "#b8465f"] as const;
const POT_CLAY = ["#c2683f", "#b9603b", "#cc774c", "#ad5636"] as const;
const MYRTLE = ["#3e6431", "#486f36", "#557c3b"] as const;
const ROSE = ["#d9566a", "#e07c86", "#f0d4c8", "#c8414f"] as const;
const LAUREL = ["#40683a", "#4a7340", "#557d45"] as const;
const VINE = ["#5e8f3a", "#6d9b40", "#7ea548", "#4f7d33"] as const;
const GRAPE = ["#4b2f4e", "#5a3a5c", "#6b8a3a"] as const;
const STEM = "#5a4632";
const CHESTNUT = "#6e5038";

/** A flat-ish leaf: a cordate/lanceolate fan of triangles around its midrib. */
function leaf(g: TgGeoBuilder, base: V3, dir: V3, normal: V3, len: number, width: number, hex: string, cordate: boolean, shadeF = 1): void {
  const side: V3 = [
    dir[1] * normal[2] - dir[2] * normal[1],
    dir[2] * normal[0] - dir[0] * normal[2],
    dir[0] * normal[1] - dir[1] * normal[0],
  ];
  const at = (t: number, s: number, lift: number): V3 => [
    base[0] + dir[0] * t * len + side[0] * s * width + normal[0] * lift,
    base[1] + dir[1] * t * len + side[1] * s * width + normal[1] * lift,
    base[2] + dir[2] * t * len + side[2] * s * width + normal[2] * lift,
  ];
  const tip = at(1, 0, len * 0.05);
  const mid = at(0.45, 0, len * 0.08);
  const l = at(cordate ? 0.3 : 0.45, -0.5, 0);
  const r = at(cordate ? 0.3 : 0.45, 0.5, 0);
  const lb = cordate ? at(0.02, -0.28, len * 0.02) : at(0.12, -0.15, 0);
  const rb = cordate ? at(0.02, 0.28, len * 0.02) : at(0.12, 0.15, 0);
  const tris: [V3, V3, V3][] = [[base, lb, l], [base, l, mid], [mid, l, tip], [base, mid, r], [base, r, rb], [mid, tip, r]];
  // (one winding: the foliage material is two-sided)
  for (const [a, b, c] of tris) g.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], hex, shadeF, -1);
}

/** A tapered grass blade bending away from its tuft's centre. */
function blade(g: TgGeoBuilder, x: number, y: number, z: number, ang: number, h: number, lean: number, hex: string): void {
  const dx = Math.cos(ang), dz = Math.sin(ang);
  const w = 0.012 + h * 0.035;
  const px = -dz * w, pz = dx * w;
  const midX = x + dx * lean * 0.45, midZ = z + dz * lean * 0.45;
  const tipX = x + dx * lean, tipZ = z + dz * lean;
  const quad: [V3, V3, V3, V3] = [[x - px, y, z - pz], [x + px, y, z + pz], [midX + px * 0.6, y + h * 0.55, midZ + pz * 0.6], [midX - px * 0.6, y + h * 0.55, midZ - pz * 0.6]];
  const [a, b, c, d] = quad;
  g.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], hex, 1, -1);
  g.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], hex, 1, -1);
  g.tri(d[0], d[1], d[2], c[0], c[1], c[2], tipX, y + h, tipZ, hex, 1.08, -1);
}

/** A clump of wall-foot growth: grasses with pellitory rosettes, and red valerian or caper on some variants. */
function wallWeeds(g: TgGeoBuilder, rng: Rng, spread: number, height: number, flowers: boolean): void {
  const blades = Math.round(16 + spread * 34);
  for (let i = 0; i < blades; i++) {
    const r = Math.sqrt(rng()) * spread;
    const a = rng() * Math.PI * 2;
    // the clump hugs the wall behind it (local -z): it spreads along the wall and out from it
    const x = Math.cos(a) * r, z = Math.abs(Math.sin(a)) * r * 0.6 + 0.02;
    blade(g, x, 0, z, a + (rng() - 0.5) * 0.8, height * (0.45 + rng() * 0.7), height * (0.15 + rng() * 0.25), GRASS[Math.floor(rng() * GRASS.length)]);
  }
  const rosettes = Math.round(2 + spread * 5);
  for (let i = 0; i < rosettes; i++) {
    const cx = (rng() - 0.5) * spread * 1.6, cz = 0.04 + rng() * spread * 0.5, cy = rng() * height * 0.35;
    const n = 5 + Math.floor(rng() * 3);
    const hex = PELLITORY[Math.floor(rng() * PELLITORY.length)];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rng();
      const dir: V3 = [Math.cos(a) * 0.85, 0.5, Math.sin(a) * 0.85];
      const ln = Math.hypot(dir[0], dir[1], dir[2]);
      leaf(g, [cx, cy, cz], [dir[0] / ln, dir[1] / ln, dir[2] / ln], [0, 1, 0], 0.07 + rng() * 0.05, 0.05, hex, false);
    }
  }
  if (flowers) {
    const heads = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < heads; i++) {
      const x = (rng() - 0.5) * spread * 1.4, z = 0.05 + rng() * spread * 0.4, h = height * (0.8 + rng() * 0.6);
      const tx = x + (rng() - 0.5) * 0.08;
      const tz = z + 0.04;
      g.limb([x, 0, z], [tx, h, tz], 0.008, 0.006, "#6c8a3e", 4, -1, 8);
      g.foliagePuff(tx, h, tz, 0.05, 0.035, 0.05, VALERIAN[Math.floor(rng() * VALERIAN.length)], 3, 6, i + 1, -1);
    }
  }
}

/** Bear's breech (Acanthus mollis), wild on every Roman wall foot and ruin: big arching lobed leaves and a flower spike. */
function acanthus(g: TgGeoBuilder, rng: Rng): void {
  const n = 8 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    // the rosette fans away from the wall behind it (local -z)
    const a = -Math.PI * 0.05 + (i / (n - 1)) * Math.PI * 1.1 + (rng() - 0.5) * 0.25;
    const len = 0.45 + rng() * 0.25;
    const dir: V3 = [Math.cos(a) * 0.8, 0.55, Math.sin(a) * 0.8];
    const ln = Math.hypot(dir[0], dir[1], dir[2]);
    const hex = ACANTHUS[Math.floor(rng() * ACANTHUS.length)];
    // each leaf in two lobed halves along its midrib, arching over
    const d: V3 = [dir[0] / ln, dir[1] / ln, dir[2] / ln];
    leaf(g, [0, 0.02, 0.06], d, [0, 1, 0], len * 0.55, len * 0.45, hex, false);
    const mid: V3 = [d[0] * len * 0.5, 0.02 + d[1] * len * 0.5, 0.06 + d[2] * len * 0.5];
    const d2: V3 = [d[0] * 1.15, d[1] * 0.2 - 0.25, d[2] * 1.15];
    const l2 = Math.hypot(d2[0], d2[1], d2[2]);
    leaf(g, mid, [d2[0] / l2, d2[1] / l2, d2[2] / l2], [0, 1, 0], len * 0.55, len * 0.4, hex, false, 1.06);
  }
  const spikes = rng() < 0.6 ? 1 + Math.floor(rng() * 2) : 0;
  for (let i = 0; i < spikes; i++) {
    const x = (rng() - 0.5) * 0.25, z = 0.12 + rng() * 0.1, h = 0.75 + rng() * 0.35;
    g.limb([x, 0, z], [x, h, z], 0.018, 0.012, "#6d7f3e", 5, -1, 8);
    for (let k = 0; k < 7; k++) {
      const y = h * (0.45 + k * 0.075);
      g.foliagePuff(x, y, z, 0.045 - k * 0.003, 0.04, 0.045 - k * 0.003, ACANTHUS_FLOWER[k % ACANTHUS_FLOWER.length], 3, 6, i * 9 + k, -1);
    }
  }
}

/** A climbing ivy patch on a wall at local z = 0 (leaves toward +z): forking woody runners with discrete leaves. */
function ivyPatch(g: TgGeoBuilder, rng: Rng, width: number, height: number): void {
  const runners = 2 + Math.floor(rng() * 2);
  const leafPts: { p: V3; t: number }[] = [];
  for (let r = 0; r < runners; r++) {
    let x = (r - (runners - 1) / 2) * width * 0.32 + (rng() - 0.5) * 0.12;
    let y = 0;
    const top = height * (0.6 + rng() * 0.4);
    let thick = 0.035;
    while (y < top) {
      const nx = x + (rng() - 0.5) * 0.36, ny = Math.min(top, y + 0.22 + rng() * 0.18);
      g.limb([x, y, 0.03], [nx, ny, 0.03], thick, thick * 0.85, STEM, 4);
      // side forks spread the patch sideways along the wall
      if (rng() < 0.45) {
        const fx = nx + (rng() < 0.5 ? -1 : 1) * (0.18 + rng() * 0.3), fy = ny + rng() * 0.15;
        g.limb([nx, ny, 0.03], [fx, fy, 0.03], thick * 0.7, thick * 0.4, STEM, 4);
        for (let k = 0; k < 3; k++) leafPts.push({ p: [nx + (fx - nx) * (k + 1) / 3, ny + (fy - ny) * (k + 1) / 3, 0.05], t: fy / height });
      }
      for (let k = 0; k < 2; k++) leafPts.push({ p: [x + (nx - x) * (k + 0.5) / 2, y + (ny - y) * (k + 0.5) / 2, 0.05], t: ny / height });
      x = nx; y = ny; thick *= 0.93;
    }
  }
  for (const { p, t } of leafPts) {
    for (let k = 0; k < 2; k++) {
      const a = rng() * Math.PI * 2;
      const dir: V3 = [Math.cos(a) * 0.9, Math.sin(a) * 0.9 - 0.25, 0.3];
      const ln = Math.hypot(dir[0], dir[1], dir[2]);
      const young = t + (rng() - 0.5) * 0.3 > 0.72;
      const pal = young ? IVY_FRESH : IVY_DARK;
      const size = (young ? 0.07 : 0.1) + rng() * 0.05;
      leaf(g, [p[0] + (rng() - 0.5) * 0.08, p[1] + (rng() - 0.5) * 0.08, p[2] + rng() * 0.04], [dir[0] / ln, dir[1] / ln, dir[2] / ln], [0.15, 0.1, 0.98], size, size * 0.95, pal[Math.floor(rng() * pal.length)], true);
    }
  }
}

/** A tapered terracotta garden pot with a rolled rim (class 3 kiln terracotta + recessed soil). */
function pot(g: TgGeoBuilder, x: number, z: number, h: number, r: number, hex: string): void {
  g.cylinder(x, 0, z, r * 0.72, r, h * 0.86, hex, 10, 0, 3);
  g.cylinder(x, h * 0.86, z, r * 1.08, r * 1.08, h * 0.14, hex, 10, 0, 3);
  g.cylinder(x, h * 0.84, z, r * 0.90, r * 0.90, h * 0.10, "#4a3326", 10, 0, 0);
}

function pottedShrub(g: TgGeoBuilder, rng: Rng, flowering: boolean): void {
  const potH = 0.42 + rng() * 0.12, potR = 0.2 + rng() * 0.05;
  pot(g, 0, 0, potH, potR, POT_CLAY[Math.floor(rng() * POT_CLAY.length)]);
  // Woody shrub stems rising from the pot soil into the foliage crown (prevents any floating gap!)
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2 + rng() * 0.6;
    const tipR = 0.04 + rng() * 0.06;
    g.limb(
      [Math.cos(a) * 0.02, potH * 0.86, Math.sin(a) * 0.02],
      [Math.cos(a) * tipR, potH + 0.16 + rng() * 0.06, Math.sin(a) * tipR],
      0.024,
      0.014,
      CHESTNUT,
      5,
      -1,
      4,
    );
  }
  const leafHex = MYRTLE[Math.floor(rng() * MYRTLE.length)];
  const puffs = 3 + Math.floor(rng() * 2);
  for (let i = 0; i < puffs; i++) {
    const a = (i / puffs) * Math.PI * 2 + rng();
    const rr = i === 0 ? 0 : 0.09 + rng() * 0.05;
    g.foliagePuff(Math.cos(a) * rr, potH + 0.12 + rng() * 0.11, Math.sin(a) * rr, 0.21 + rng() * 0.05, 0.18 + rng() * 0.05, 0.21 + rng() * 0.05, leafHex, 4, 8, i + 3, -1);
  }
  if (flowering) {
    const hex = ROSE[Math.floor(rng() * ROSE.length)];
    for (let i = 0; i < 7; i++) {
      const a = rng() * Math.PI * 2, rr = 0.11 + rng() * 0.11;
      g.foliagePuff(Math.cos(a) * rr, potH + 0.16 + rng() * 0.18, Math.sin(a) * rr, 0.045, 0.04, 0.045, hex, 3, 6, i + 11, -1);
    }
  }
}

function pottedLaurel(g: TgGeoBuilder, rng: Rng): void {
  const potH = 0.62, potR = 0.3;
  pot(g, 0, 0, potH, potR, POT_CLAY[Math.floor(rng() * POT_CLAY.length)]);
  g.limb([0, potH * 0.92, 0], [0.02, potH + 0.75, 0.01], 0.035, 0.028, CHESTNUT, 5, -1, 4);
  const hex = LAUREL[Math.floor(rng() * LAUREL.length)];
  // a clipped topiary ball of bay laurel (Pliny describes the topiarius' clipped box and laurel)
  g.foliagePuff(0.02, potH + 1.05, 0.01, 0.42, 0.4, 0.42, hex, 6, 10, 7, -1);
  g.foliagePuff(0.12, potH + 1.2, -0.08, 0.22, 0.2, 0.22, LAUREL[2], 4, 8, 9, -1);
}

const BOX_FLOWERS = ["#7a5aa8", "#d9566a", "#f2ece0", "#e8a33a", "#c8414f"] as const;
const BOX_LEAVES = ["#4f7a36", "#5d8a3a", "#6c9440", "#456f33"] as const;

/**
 * The planting of a window box or balcony box, 1 m long on local x: mounds of small-leaved herbs (myrtle, thyme, rue),
 * violets, roses, Madonna lilies and marigolds, and periwinkle trailing over both rims. Pliny (NH 19.59) tells of the
 * urban poor's gardens in their windows.
 */
function boxPlanting(g: TgGeoBuilder, rng: Rng): void {
  const clumps = 4;
  for (let c = 0; c < clumps; c++) {
    const cx = -0.4 + (c / (clumps - 1)) * 0.8 + (rng() - 0.5) * 0.05;
    const hex = BOX_LEAVES[Math.floor(rng() * BOX_LEAVES.length)];
    const h = 0.12 + rng() * 0.12;
    for (let i = 0; i < 8; i++) {
      const a = rng() * Math.PI * 2, rr = rng() * 0.07;
      const base: V3 = [cx + Math.cos(a) * rr, rng() * h, Math.sin(a) * rr * 0.8];
      const dir: V3 = [Math.cos(a) * 0.7, 0.55 + rng() * 0.3, Math.sin(a) * 0.7];
      const ln = Math.hypot(dir[0], dir[1], dir[2]);
      leaf(g, base, [dir[0] / ln, dir[1] / ln, dir[2] / ln], [0, 1, 0], 0.05 + rng() * 0.035, 0.035, hex, false);
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = -0.44 + rng() * 0.88, z = (rng() - 0.5) * 0.12;
    const hex = BOX_FLOWERS[Math.floor(rng() * BOX_FLOWERS.length)];
    const tx = x + (rng() - 0.5) * 0.04;
    const th = 0.20 + rng() * 0.12;
    g.limb([x, 0, z], [tx, th, z], 0.006, 0.005, "#5f7f3a", 4, -1, 8);
    g.foliagePuff(tx, th + 0.015, z, 0.035, 0.03, 0.035, hex, 3, 6, i + 5, -1);
  }
  // Periwinkle trailing ONLY over outer (+Z) window-box rim (never clipping back into backing wall!)
  for (let t = 0; t < 3; t++) {
    const x0 = -0.34 + t * 0.34 + (rng() - 0.5) * 0.08;
    let p: V3 = [x0, 0.02, 0.12];
    const len = 0.20 + rng() * 0.22;
    for (let k = 0; k < 4; k++) {
      const q: V3 = [p[0] + (rng() - 0.5) * 0.04, p[1] - len / 4, p[2] + 0.02];
      g.limb(p, q, 0.006, 0.005, "#4d6f33", 3, -1, 8);
      leaf(g, q, [0.2, -0.3, 0.93], [0, 0.3, 1], 0.045, 0.034, BOX_LEAVES[(k + t) % BOX_LEAVES.length], false);
      if (k === 3) g.foliagePuff(q[0], q[1], q[2] + 0.02, 0.02, 0.02, 0.02, "#6f6fc0", 2, 5, k + t * 7, -1);
      p = q;
    }
  }
}

/** A vine pergola over a court: four chestnut posts, beams, and a canopy of Vitis leaves with hanging grapes. */
function vinePergola(g: TgGeoBuilder, rng: Rng): void {
  const w = 2.6, d = 2.2, h = 2.35;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.limb([sx * w / 2, 0, sz * d / 2], [sx * w / 2, h, sz * d / 2], 0.07, 0.06, CHESTNUT, 5, 0, 4);
  }
  for (const sz of [-1, 1]) g.box(0, h - 0.04, sz * d / 2, w + 0.4, 0.1, 0.1, TG_ROMAN_PALETTE.agedOak, 0, 0, 4);
  for (let i = 0; i < 5; i++) g.box(-w / 2 + (w * i) / 4, h + 0.06, 0, 0.07, 0.07, d + 0.4, TG_ROMAN_PALETTE.darkTimber, 0, 0, 4);
  // the vine climbs one post and spreads over the beams
  g.limb([w / 2 - 0.08, 0, d / 2 - 0.08], [w / 2 - 0.2, h * 0.6, d / 2 - 0.05], 0.05, 0.04, STEM, 5, 0, 4);
  g.limb([w / 2 - 0.2, h * 0.6, d / 2 - 0.05], [w / 2 - 0.1, h + 0.1, d / 2 - 0.1], 0.04, 0.03, STEM, 5, 0, 4);
  const leaves = 150;
  for (let i = 0; i < leaves; i++) {
    const x = (rng() - 0.5) * (w + 0.3), z = (rng() - 0.5) * (d + 0.3);
    const y = h + 0.1 + rng() * 0.18 - Math.max(0, Math.abs(x) - w / 2) * 0.8;
    const a = rng() * Math.PI * 2;
    const dir: V3 = [Math.cos(a), -0.15 + rng() * 0.3, Math.sin(a)];
    const ln = Math.hypot(dir[0], dir[1], dir[2]);
    const size = 0.13 + rng() * 0.07;
    leaf(g, [x, y, z], [dir[0] / ln, dir[1] / ln, dir[2] / ln], [0, 1, 0], size, size * 1.05, VINE[Math.floor(rng() * VINE.length)], true);
  }
  // a few trailing tendrils of leaves over the beam ends, and bunches of grapes hanging through
  for (let i = 0; i < 9; i++) {
    const x = (rng() - 0.5) * w, z = (rng() - 0.5) * d;
    const hex = GRAPE[Math.floor(rng() * GRAPE.length)];
    for (let k = 0; k < 6; k++) {
      g.foliagePuff(x + (rng() - 0.5) * 0.06, h - 0.05 - k * 0.045 - rng() * 0.02, z + (rng() - 0.5) * 0.06, 0.03, 0.03, 0.03, hex, 3, 5, i * 7 + k, -1);
    }
  }
}

function meta(id: string, title: string, latinName: string, dims: [number, number, number], materials: string[], details: string[]): TinyGladeArtAssetMeta {
  return {
    id: `flora:rome:${id}`,
    title,
    latinName,
    category: "flora",
    culture: "roman",
    eraSpan: [-200, 1500],
    dimensionsM: dims,
    materials,
    tinyGladeDetails: details,
    historicalSources: [
      "Pliny the Elder, Natural History 12-21 (garden plants, topiary, vines)",
      "W. F. Jashemski, The Gardens of Pompeii, Herculaneum and the Villas Destroyed by Vesuvius (1979-1993): planting pots and pergolas",
      "Garden paintings of the Villa of Livia, Prima Porta (Museo Nazionale Romano)",
    ],
    districtTag: "Subura, Trastevere and every dense quarter",
  };
}

function blueprint(m: TinyGladeArtAssetMeta, propKindId: string, view: number, build: (g: TgGeoBuilder, rng: Rng) => void): UrbanPropBlueprint {
  return {
    meta: m,
    propKindId,
    slot: "street",
    viewDistanceM: view,
    castShadow: false,
    buildGeometry: (variant = 0) => {
      const g = new TgGeoBuilder();
      build(g, makeRng(0x9e3779b1 ^ (propKindId.length * 7919 + variant * 104729)));
      return g.build() as BufferGeometry;
    },
  };
}

export const FLORA_SHARD_U17: UrbanPropBlueprint[] = [
  blueprint(meta("u17-wall-weeds", "Wall-foot pellitory, grasses and red valerian", "Parietaria et herbae parietum", [0.7, 0.4, 0.5],
    ["Parietaria judaica rosettes", "wall grasses", "Centranthus ruber flower heads"], ["clustered at wall feet and corners, never uniform tufts", "two-sided blades and leaves"]),
  "wall-weeds", 120, (g, rng) => wallWeeds(g, rng, 0.42, 0.46, true)),
  blueprint(meta("u17-wall-grass", "Wall-foot and kerb grass tufts", "Herbae", [0.45, 0.3, 0.3], ["wall grasses", "Parietaria judaica"], ["kerb and wall-joint tufts"]),
    "wall-grass", 100, (g, rng) => wallWeeds(g, rng, 0.3, 0.32, false)),
  blueprint(meta("u17-wall-acanthus", "Bear's breech at a wall foot", "Acanthus mollis", [1.2, 0.8, 1.1], ["Acanthus mollis leaves", "mauve and white flower spike"],
    ["arching lobed leaves fanned away from the wall", "flower spikes on some"]),
  "wall-acanthus", 140, acanthus),
  blueprint(meta("u17-wall-ivy", "Ivy climbing a house wall", "Hedera helix", [1.4, 0.2, 2.8], ["Hedera helix", "woody runners"],
    ["forking woody runners with individual cordate leaves", "dark mature leaves low, fresh growth at the tips"]),
  "wall-ivy", 160, (g, rng) => ivyPatch(g, rng, 1.2, 2.8)),
  blueprint(meta("u17-pot-myrtle", "Terracotta pot of myrtle, box or rosemary", "Olla cum myrto", [0.5, 0.5, 0.9], ["terracotta olla", "Myrtus communis"], ["rolled rim, dark soil", "pillowy shrub puffs"]),
    "pot-myrtle", 110, (g, rng) => pottedShrub(g, rng, false)),
  blueprint(meta("u17-pot-rose", "Terracotta pot of Gallic roses", "Olla cum rosa", [0.5, 0.5, 0.95], ["terracotta olla", "Rosa gallica"], ["flowering puffs over the shrub"]),
    "pot-rose", 110, (g, rng) => pottedShrub(g, rng, true)),
  blueprint(meta("u17-pot-laurel", "Clipped bay laurel in a dolium-pot", "Laurus in dolio", [0.8, 0.8, 1.9], ["terracotta dolium-pot", "Laurus nobilis"], ["topiary ball on a clean stem"]),
    "pot-laurel", 140, pottedLaurel),
  blueprint(meta("u17-vine-pergola", "Vine pergola in a light court", "Pergula vitis", [3.0, 2.6, 2.6], ["chestnut posts", "oak beams", "Vitis vinifera"],
    ["individual vine leaves over the beams", "hanging grape bunches"]),
  "vine-pergola", 220, vinePergola),
  blueprint(meta("u17-box-planting", "Window and balcony box planting", "Hortulus in fenestra", [1.0, 0.3, 0.45],
    ["myrtle, thyme and rue", "violets, roses, Madonna lilies, marigolds", "periwinkle"], ["herb mounds of real leaves", "flowers on stems", "trailing stems over both rims"]),
  "box-planting", 120, boxPlanting),
];
