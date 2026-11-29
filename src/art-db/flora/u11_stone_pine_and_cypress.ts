// Tiny Glade Central Art Database — Flora Shard U11
// Seven-Hills Umbrella Stone Pine (`stone_pine`, *Pinus pinea*) & Spindle Cypress (`cypress`, *Cupressus sempervirens*)
// Watertight outward-CCW sinuous warm-barked trunks, gnarled root buttresses with bryophyte moss cushions,
// candelabra/fastigiate limbs, and multi-tier spherical-normal gouache canopies (`lod === 0` lush, `lod === 1` compact).

import type { BufferGeometry } from "three";
import { makeRng, type Rng } from "@/worlds/cities/engine/rng";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { FloraSpeciesBlueprint } from "../types";

type Vec3 = readonly [number, number, number];
type TriIdx = readonly [number, number, number];
interface BoundSpec { readonly halfSpan: number; readonly maxH: number }
interface UnitMesh { readonly verts: readonly Vec3[]; readonly faces: readonly TriIdx[] }
interface NormalRegion {
  readonly startVertex: number;
  readonly endVertex: number;
  readonly puffCenter: Vec3;
  readonly crownCenter: Vec3;
  readonly crownBlend: number;
}
interface CypressTierSpec {
  readonly fracY: number;
  readonly count: number;
  readonly ringR: number;
  readonly puffR: number;
  readonly puffH: number;
  readonly palette: readonly string[];
}

const GOLDEN_ANGLE = 2.399963229728653;
const PUFF_WOBBLE_MAX = 1.17;
const PUFF_FLAT_BOTTOM = 0.62;
const PINE_BOUNDS: BoundSpec = { halfSpan: 6.4, maxH: 15.2 };
const CYPRESS_BOUNDS: BoundSpec = { halfSpan: 1.6, maxH: 14.4 };

// Calibrated for `TgGeoBuilder` linear vertex colors so canopies glow as warm Tiny Glade Mediterranean gouache
const PINE_PALETTE = {
  rootBark: "#ae8566",
  bark: ["#c49876", "#b88c6c", "#cfa482", "#be9271"] as const,
  boughBark: ["#d1a685", "#bf9373", "#c89d7c"] as const,
  cone: "#b38763",
  moss: ["#a2c462", "#b4d470", "#92b554"] as const,
  shade: ["#84a068", "#7d9962", "#8ca86f"] as const,
  mid: ["#9db976", "#a8c480", "#94b06f", "#a2be7b"] as const,
  lit: ["#bbd68a", "#c8e096", "#b1cc82", "#c1db90"] as const,
} as const;

const CYPRESS_PALETTE = {
  rootBark: "#9f8774",
  bark: ["#ae9580", "#baa18b", "#a48b78"] as const,
  moss: ["#99be5c", "#abd06a", "#8ab050"] as const,
  base: ["#76966e", "#80a176", "#7a9b71"] as const,
  mid: ["#8aad7e", "#94b886", "#83a677"] as const,
  upper: ["#a2c28e", "#aecc98", "#9abc87"] as const,
  tip: ["#bbd6a0", "#c8e0ac", "#b2ce98"] as const,
} as const;

function norm3(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z);
  return len < 1e-6 ? [0, 1, 0] : [x / len, y / len, z / len];
}

function outwardFace(verts: readonly Vec3[], a: number, b: number, c: number): TriIdx {
  const va = verts[a], vb = verts[b], vc = verts[c];
  const e1x = vb[0] - va[0], e1y = vb[1] - va[1], e1z = vb[2] - va[2];
  const e2x = vc[0] - va[0], e2y = vc[1] - va[1], e2z = vc[2] - va[2];
  const nx = e1y * e2z - e1z * e2y;
  const ny = e1z * e2x - e1x * e2z;
  const nz = e1x * e2y - e1y * e2x;
  const dot = nx * (va[0] + vb[0] + vc[0]) + ny * (va[1] + vb[1] + vc[1]) + nz * (va[2] + vb[2] + vc[2]);
  return dot >= 0 ? [a, b, c] : [a, c, b];
}

function buildIcosphere(subdivide: boolean): UnitMesh {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: Vec3[] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const verts: Vec3[] = raw.map(([x, y, z]) => norm3(x, y, z));
  const base: TriIdx[] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  if (!subdivide) {
    return { verts, faces: base.map(([a, b, c]) => outwardFace(verts, a, b, c)) };
  }
  const cache = new Map<string, number>();
  const mid = (i: number, j: number): number => {
    const key = i < j ? `${i}:${j}` : `${j}:${i}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const vi = verts[i], vj = verts[j];
    const idx = verts.length;
    verts.push(norm3(vi[0] + vj[0], vi[1] + vj[1], vi[2] + vj[2]));
    cache.set(key, idx);
    return idx;
  };
  const faces: TriIdx[] = [];
  for (const [a, b, c] of base) {
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    faces.push(
      outwardFace(verts, a, ab, ca),
      outwardFace(verts, b, bc, ab),
      outwardFace(verts, c, ca, bc),
      outwardFace(verts, ab, bc, ca)
    );
  }
  return { verts, faces };
}

const ICO_FAR = buildIcosphere(false);
const ICO_NEAR = buildIcosphere(true);

function normalizeVariant(variant: number): number {
  return Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) : 0;
}

function isDistantLod(lod: number): boolean {
  return (Number.isFinite(lod) ? lod : 0) >= 1;
}

function clampPoint(p: Vec3, radius: number, bounds: BoundSpec): Vec3 {
  const pad = Math.max(0.02, radius) + 0.02;
  const maxR = Math.max(0.05, bounds.halfSpan - pad);
  const distXZ = Math.hypot(p[0], p[2]);
  const scaleXZ = distXZ > maxR ? maxR / Math.max(1e-4, distXZ) : 1.0;
  const y = Math.min(bounds.maxH - pad, Math.max(pad, p[1]));
  return [p[0] * scaleXZ, y, p[2] * scaleXZ];
}

class ConiferGouacheBuilder {
  private readonly geo = new TgGeoBuilder();
  private readonly regions: NormalRegion[] = [];
  private cursor = 0;
  private crownCenter: Vec3 = [0, 8, 0];
  private inFoliage = false;

  constructor(private readonly bounds: BoundSpec) {}

  groundedCollar(rBottom: number, rTop: number, height: number, hex: string, sides: number): void {
    const s = Math.max(4, Math.trunc(sides));
    const safeRB = Math.min(this.bounds.halfSpan - 0.04, Math.max(0.03, rBottom));
    const safeRT = Math.min(this.bounds.halfSpan - 0.04, Math.max(0.02, rTop));
    const safeH = Math.min(this.bounds.maxH - 0.05, Math.max(0.12, height));
    this.geo.limb([0, 0, 0], [0, safeH, 0], safeRB, safeRT, hex, s);
  }

  limb(a: Vec3, end: Vec3, r0: number, r1: number, hex: string, sides: number, cap = false): Vec3 {
    const s = Math.max(4, Math.trunc(sides));
    const safeR0 = Math.max(0.02, r0);
    const safeR1 = Math.max(0.015, r1);
    const pA = clampPoint(a, safeR0, this.bounds);
    const pB = clampPoint(end, safeR1, this.bounds);
    this.geo.limb([pA[0], pA[1], pA[2]], [pB[0], pB[1], pB[2]], safeR0, safeR1, hex, s);
    if (cap) this.capTip(pA, pB, safeR1, hex, s);
    return pB;
  }

  capTip(prev: Vec3, tip: Vec3, r: number, hex: string, sides: number): void {
    const s = Math.max(4, Math.trunc(sides));
    const rad = Math.max(0.015, r);
    const d = norm3(tip[0] - prev[0], tip[1] - prev[1], tip[2] - prev[2]);
    const ref: Vec3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm3(d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]);
    const v = norm3(d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]);
    const apex = clampPoint([tip[0] + d[0] * rad * 1.15, tip[1] + d[1] * rad * 1.15, tip[2] + d[2] * rad * 1.15], 0.01, this.bounds);
    const ring: Vec3[] = [];
    for (let i = 0; i < s; i++) {
      const ang = (i / s) * Math.PI * 2;
      const cs = Math.cos(ang) * rad, sn = Math.sin(ang) * rad;
      ring.push([tip[0] + u[0] * cs + v[0] * sn, Math.max(0, tip[1] + u[1] * cs + v[1] * sn), tip[2] + u[2] * cs + v[2] * sn]);
    }
    for (let i = 0; i < s; i++) {
      const p0 = ring[i], p1 = ring[(i + 1) % s];
      this.geo.tri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], apex[0], apex[1], apex[2], hex, 0.98);
    }
  }

  beginFoliage(crownCenter: Vec3): void {
    this.crownCenter = crownCenter;
    if (this.inFoliage) return;
    const snap = this.geo.build();
    this.cursor = snap.getAttribute("position").count;
    snap.dispose();
    this.inFoliage = true;
  }

  puff(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    hex: string,
    detailed: boolean,
    seed: number,
    crownBlend = 0.4
  ): void {
    if (!this.inFoliage) this.beginFoliage([cx, cy, cz]);
    const safeRx = Math.min(rx, (this.bounds.halfSpan * 0.92) / PUFF_WOBBLE_MAX);
    const safeRz = Math.min(rz, (this.bounds.halfSpan * 0.92) / PUFF_WOBBLE_MAX);
    const safeRy = Math.min(ry, (this.bounds.maxH * 0.45) / PUFF_WOBBLE_MAX);
    const maxCenterR = Math.max(0.0, this.bounds.halfSpan - Math.max(safeRx, safeRz) * PUFF_WOBBLE_MAX - 0.02);
    const distXZ = Math.hypot(cx, cz);
    const scaleXZ = distXZ > maxCenterR ? maxCenterR / Math.max(1e-4, distXZ) : 1.0;
    const minY = safeRy * PUFF_WOBBLE_MAX * PUFF_FLAT_BOTTOM + 0.015;
    const maxY = this.bounds.maxH - safeRy * PUFF_WOBBLE_MAX - 0.02;
    const px = cx * scaleXZ;
    const py = Math.min(Math.max(minY, maxY), Math.max(minY, cy));
    const pz = cz * scaleXZ;

    const mesh = detailed ? ICO_NEAR : ICO_FAR;
    const pts: Vec3[] = mesh.verts.map(([ux, uy, uz]) => {
      const w1 = Math.sin(ux * 3.1 + seed) * Math.cos(uz * 2.9 - seed * 0.7);
      const w2 = Math.cos(uy * 3.4 + seed * 1.3) * Math.sin((ux - uz) * 2.5 + seed * 0.4);
      const wob = 1.0 + 0.11 * w1 + 0.055 * w2;
      const ys = uy < -0.2 ? -0.2 + (uy + 0.2) * PUFF_FLAT_BOTTOM : uy;
      return [
        Math.max(-this.bounds.halfSpan, Math.min(this.bounds.halfSpan, px + ux * safeRx * wob)),
        Math.max(0, Math.min(this.bounds.maxH, py + ys * safeRy * wob)),
        Math.max(-this.bounds.halfSpan, Math.min(this.bounds.halfSpan, pz + uz * safeRz * wob)),
      ];
    });

    const startVertex = this.cursor;
    for (const [ia, ib, ic] of mesh.faces) {
      const pa = pts[ia], pb = pts[ib], pc = pts[ic];
      const up = (mesh.verts[ia][1] + mesh.verts[ib][1] + mesh.verts[ic][1]) / 3;
      const shadeF = 0.91 + 0.13 * Math.max(0, Math.min(1, up * 0.5 + 0.5));
      this.geo.tri(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], pc[0], pc[1], pc[2], hex, shadeF, 0);
      this.cursor += 3;
    }

    this.regions.push({
      startVertex,
      endVertex: this.cursor,
      puffCenter: [px, py, pz],
      crownCenter: this.crownCenter,
      crownBlend,
    });
  }

  finalize(): BufferGeometry {
    const out = this.geo.build();
    const pos = out.getAttribute("position");
    const norm = out.getAttribute("normal");
    const total = pos.count;
    for (const r of this.regions) {
      const end = Math.min(total, r.endVertex);
      const [pcx, pcy, pcz] = r.puffCenter;
      const [ccx, ccy, ccz] = r.crownCenter;
      const cb = r.crownBlend, lb = 1 - cb;
      for (let i = r.startVertex; i < end; i++) {
        const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const lp = norm3(vx - pcx, vy - pcy, vz - pcz);
        const lc = norm3(vx - ccx, vy - ccy, vz - ccz);
        const n = norm3(
          lp[0] * lb + lc[0] * cb,
          Math.max(-0.26, lp[1] * lb + lc[1] * cb + 0.22),
          lp[2] * lb + lc[2] * cb
        );
        norm.setXYZ(i, n[0], n[1], n[2]);
      }
    }
    norm.needsUpdate = true;
    out.computeBoundingBox();
    out.computeBoundingSphere();
    return out;
  }
}

function addRootFlare(
  b: ConiferGouacheBuilder,
  baseR: number,
  rootCount: number,
  rootHex: string,
  rng: Rng
): number {
  b.groundedCollar(baseR * 1.38, baseR * 1.02, Math.max(0.48, baseR * 1.65), rootHex, 8);
  const count = Math.max(3, rootCount);
  const baseAng = rng() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const ang = baseAng + (i / count) * Math.PI * 2 + rng.range(-0.24, 0.24);
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const reach = baseR * rng.range(1.92, 2.42);
    const gripH = baseR * rng.range(2.1, 2.75);
    const tipR = baseR * 0.16;
    b.limb([cosA * baseR * 0.52, gripH, sinA * baseR * 0.52], [cosA * reach, tipR + 0.03, sinA * reach], baseR * 0.42, tipR, rootHex, 5);
  }
  return baseAng;
}

function addBasalMoss(
  b: ConiferGouacheBuilder,
  baseR: number,
  baseAng: number,
  mossCount: number,
  mossPalette: readonly string[],
  rng: Rng
): void {
  const safeMoss = Math.max(1, mossCount);
  for (let i = 0; i < mossCount; i++) {
    const ang = baseAng + ((i + 0.5) / safeMoss) * Math.PI * 2 + rng.range(-0.22, 0.22);
    const dist = baseR * rng.range(1.08, 1.56);
    const mr = baseR * rng.range(0.55, 0.84);
    const mh = mr * rng.range(0.48, 0.64);
    b.puff(Math.cos(ang) * dist, mh * 0.85, Math.sin(ang) * dist, mr, mh, mr * rng.range(0.86, 1.14), rng.pick(mossPalette), false, 11 + i * 7.3, 0.08);
  }
}

function buildSinuousSpine(
  b: ConiferGouacheBuilder,
  startY: number,
  height: number,
  segments: number,
  rBottom: number,
  rTop: number,
  leanX: number,
  leanZ: number,
  swayAmp: number,
  swayPhase: number,
  barkPalette: readonly string[],
  sides: number,
  bounds: BoundSpec
): Vec3[] {
  const n = Math.max(1, Math.trunc(segments));
  const pts: Vec3[] = [[0, Math.max(0.12, startY), 0]];
  const spanY = Math.max(0.5, height - pts[0][1]);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const sCurve = Math.sin(t * Math.PI * 1.35 + swayPhase) * swayAmp * Math.sin(t * Math.PI * 0.85);
    const px = leanX * t * t + sCurve * Math.cos(swayPhase * 0.6);
    const pz = leanZ * t * t + sCurve * Math.sin(swayPhase * 0.6);
    pts.push(clampPoint([px, pts[0][1] + spanY * t, pz], rTop, bounds));
  }
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    const r0 = rBottom * (1 - t0) + rTop * t0;
    const r1 = rBottom * (1 - t1) + rTop * t1;
    const a: Vec3 = i === 0 ? pts[0] : [pts[i][0], Math.max(0.12, pts[i][1] - 0.06), pts[i][2]];
    b.limb(a, pts[i + 1], r0, r1, barkPalette[i % barkPalette.length], sides);
  }
  return pts;
}

// --- 1. Seven-Hills Umbrella Stone Pine (`Pinus pinea`) ----------------------------------------------

function buildStonePineGeometry(variant: number, lod: number): BufferGeometry {
  const vIdx = normalizeVariant(variant);
  const far = isDistantLod(lod);
  const archetype = vIdx % 3;
  const rng = makeRng(11011 + vIdx * 173 + (far ? 7 : 0));
  const b = new ConiferGouacheBuilder(PINE_BOUNDS);

  const totalH = archetype === 0 ? 14.75 : archetype === 1 ? 14.55 : 14.85;
  const trunkTopY = archetype === 2 ? totalH * 0.53 : totalH * 0.61;
  const trunkR = 0.39 + rng.range(-0.02, 0.03);
  const leanAng = rng() * Math.PI * 2;
  const leanMag = archetype === 1 ? 0.52 : 0.32;
  const leanX = Math.cos(leanAng) * leanMag;
  const leanZ = Math.sin(leanAng) * leanMag;
  const swayPhase = rng() * Math.PI * 2;

  if (far) {
    b.groundedCollar(trunkR * 1.25, trunkR * 0.96, 0.72, PINE_PALETTE.rootBark, 6);
    const spine = buildSinuousSpine(
      b, 0.25, trunkTopY, 2, trunkR, trunkR * 0.58, leanX, leanZ, 0.24, swayPhase, PINE_PALETTE.bark, 5, PINE_BOUNDS
    );
    const crownBase = spine[spine.length - 1];
    const crownY = totalH * 0.83;
    const tips: Vec3[] = [];
    for (let i = 0; i < 3; i++) {
      const ang = leanAng + (i / 3) * Math.PI * 2 + 0.35;
      const tip: Vec3 = [crownBase[0] + Math.cos(ang) * 2.55, crownY - 0.15, crownBase[2] + Math.sin(ang) * 2.55];
      tips.push(b.limb(crownBase, tip, trunkR * 0.42, trunkR * 0.16, PINE_PALETTE.boughBark[i], 4, true));
    }
    b.beginFoliage([crownBase[0], crownY + 0.35, crownBase[2]]);
    for (let i = 0; i < tips.length; i++) {
      b.puff(tips[i][0] * 1.06, crownY + 0.12 + (i % 2) * 0.24, tips[i][2] * 1.06, 2.35, 1.08, 2.35, PINE_PALETTE.mid[i % PINE_PALETTE.mid.length], false, 2.1 + i * 3.1 + vIdx, 0.42);
    }
    b.puff(crownBase[0], crownY + 0.95, crownBase[2], 2.65, 1.18, 2.65, PINE_PALETTE.lit[vIdx % PINE_PALETTE.lit.length], false, 17.4 + vIdx, 0.46);
    return b.finalize();
  }

  // Lush `lod === 0` Seven-Hills Roman Umbrella Stone Pine
  const rootAng = addRootFlare(b, trunkR, 5, PINE_PALETTE.rootBark, rng);
  const spine = buildSinuousSpine(
    b, 0.28, trunkTopY, 5, trunkR * 1.02, trunkR * 0.56, leanX, leanZ,
    archetype === 1 ? 0.38 : 0.26, swayPhase, PINE_PALETTE.bark, 6, PINE_BOUNDS
  );
  const forkNode = spine[spine.length - 1];
  const umbrellaBaseY = totalH * 0.78;

  // Self-pruned historic bark stubs along the sun-baked bare lower trunk
  for (let i = 0; i < 3; i++) {
    const anchor = spine[Math.min(spine.length - 2, Math.max(1, i + 1))];
    const stubAng = leanAng + i * GOLDEN_ANGLE + 0.6;
    const stubLen = rng.range(0.42, 0.68);
    b.limb(
      anchor,
      [anchor[0] + Math.cos(stubAng) * stubLen, anchor[1] + stubLen * 0.45, anchor[2] + Math.sin(stubAng) * stubLen],
      trunkR * 0.24, trunkR * 0.1, PINE_PALETTE.rootBark, 4, true
    );
  }

  // Candelabra primary boughs & forked secondary limbs reaching directly into the umbrella canopy
  const boughCount = archetype === 2 ? 6 : 5;
  const boughTips: { pos: Vec3; tierLift: number }[] = [];

  for (let i = 0; i < boughCount; i++) {
    const ang = leanAng + (i / boughCount) * Math.PI * 2 + rng.range(-0.22, 0.22);
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const isUpperTerrace = archetype === 1 && i < 2;
    const isCoDominant = archetype === 2 && i === 0;
    const startNode = i % 2 === 0 ? forkNode : spine[Math.max(1, spine.length - 2)];
    const targetTipY =
      umbrellaBaseY + 0.28 + (isUpperTerrace ? 0.68 : isCoDominant ? 0.52 : rng.range(-0.08, 0.32));
    const totalRise = Math.max(1.6, targetTipY - startNode[1]);
    const midReach = isCoDominant ? 1.85 : rng.range(1.62, 2.18);

    const elbow = b.limb(
      startNode,
      [startNode[0] + cosA * midReach, startNode[1] + totalRise * 0.62, startNode[2] + sinA * midReach],
      trunkR * (isCoDominant ? 0.56 : 0.46), trunkR * 0.27,
      PINE_PALETTE.boughBark[i % PINE_PALETTE.boughBark.length], 5
    );

    for (const side of [-1, 1]) {
      const subAng = ang + side * rng.range(0.28, 0.48);
      const subReach = rng.range(1.25, 1.78);
      const tip = b.limb(
        elbow,
        [elbow[0] + Math.cos(subAng) * subReach, targetTipY + rng.range(-0.12, 0.18), elbow[2] + Math.sin(subAng) * subReach],
        trunkR * 0.23, trunkR * 0.11,
        PINE_PALETTE.boughBark[(i + (side > 0 ? 1 : 0)) % PINE_PALETTE.boughBark.length], 4, true
      );
      boughTips.push({ pos: tip, tierLift: isUpperTerrace ? 0.72 : 0.0 });
    }

    // Sculpted watertight ovoid Pinus pinea strobilus cone hanging beneath alternate candelabra elbows
    if (i % 2 === 0) {
      const coneTopY = Math.max(0.5, elbow[1] - 0.12);
      b.limb([elbow[0], coneTopY, elbow[2]], [elbow[0], coneTopY - 0.13, elbow[2]], 0.04, 0.1, PINE_PALETTE.cone, 5);
      b.limb([elbow[0], coneTopY - 0.13, elbow[2]], [elbow[0], coneTopY - 0.27, elbow[2]], 0.1, 0.04, PINE_PALETTE.cone, 5, true);
    }
  }

  // Begin spherical-normal gouache foliage & basal moss cushions
  b.beginFoliage([forkNode[0], umbrellaBaseY + 0.75, forkNode[2]]);
  addBasalMoss(b, trunkR, rootAng, 4, PINE_PALETTE.moss, rng);

  // Tier 1: Cool deep pine-olive under-canopy shadow pads nestled right on the candelabra forks
  for (let i = 0; i < 5; i++) {
    const ang = leanAng + (i / 5) * Math.PI * 2 + 0.28;
    const rad = rng.range(1.45, 2.22);
    b.puff(
      forkNode[0] + Math.cos(ang) * rad, umbrellaBaseY - 0.12 + rng.range(-0.16, 0.2), forkNode[2] + Math.sin(ang) * rad,
      rng.range(1.55, 1.85), rng.range(0.74, 0.88), rng.range(1.55, 1.85),
      PINE_PALETTE.shade[i % PINE_PALETTE.shade.length], true, 3.4 + i * 2.7 + vIdx, 0.36
    );
  }

  // Tier 2: Broad scalloped Mediterranean umbrella rim puffs anchored on outer secondary forks
  const rimCount = 7;
  for (let i = 0; i < rimCount; i++) {
    const tipRef = boughTips[Math.floor((i * boughTips.length) / rimCount) % Math.max(1, boughTips.length)];
    const ang = leanAng + (i / rimCount) * Math.PI * 2 + rng.range(-0.14, 0.14);
    const rad = rng.range(2.62, 3.4);
    const px = forkNode[0] * 0.45 + tipRef.pos[0] * 0.55 + Math.cos(ang) * (rad * 0.38);
    const pz = forkNode[2] * 0.45 + tipRef.pos[2] * 0.55 + Math.sin(ang) * (rad * 0.38);
    const py = umbrellaBaseY + 0.56 + tipRef.tierLift * 0.55 + rng.range(-0.18, 0.26);
    b.puff(
      px, py, pz, rng.range(1.72, 2.02), rng.range(0.86, 1.08), rng.range(1.68, 1.98),
      PINE_PALETTE.mid[i % PINE_PALETTE.mid.length], true, 19.2 + i * 4.1 + vIdx * 1.7, 0.42
    );
  }

  // Tier 3: Sun-warmed gouache crown pillows completing the iconic domed-flat Roman parasol
  const crownCount = archetype === 1 ? 5 : 4;
  for (let i = 0; i < crownCount; i++) {
    const isApex = i === 0;
    const ang = leanAng + i * GOLDEN_ANGLE;
    const rad = isApex ? 0.25 : rng.range(1.35, 2.12);
    const px = forkNode[0] + Math.cos(ang) * rad + (archetype === 1 && isApex ? leanX * 0.65 : 0);
    const pz = forkNode[2] + Math.sin(ang) * rad + (archetype === 1 && isApex ? leanZ * 0.65 : 0);
    const py = umbrellaBaseY + (isApex ? 1.54 : rng.range(1.12, 1.42)) + (archetype === 1 && i <= 1 ? 0.32 : 0);
    const rHoriz = isApex ? rng.range(2.15, 2.45) : rng.range(1.58, 1.92);
    b.puff(
      px, py, pz, rHoriz, isApex ? rng.range(1.05, 1.24) : rng.range(0.82, 1.02), rHoriz * rng.range(0.92, 1.08),
      PINE_PALETTE.lit[i % PINE_PALETTE.lit.length], true, 41.5 + i * 5.3 + vIdx * 2.3, 0.48
    );
  }

  return b.finalize();
}

// --- 2. Seven-Hills Spindle Cypress (`Cupressus sempervirens`) ---------------------------------------

function buildCypressGeometry(variant: number, lod: number): BufferGeometry {
  const vIdx = normalizeVariant(variant);
  const far = isDistantLod(lod);
  const archetype = vIdx % 3;
  const rng = makeRng(22037 + vIdx * 197 + (far ? 11 : 0));
  const b = new ConiferGouacheBuilder(CYPRESS_BOUNDS);

  const totalH = archetype === 2 ? 14.1 : archetype === 1 ? 13.75 : 13.95;
  const trunkR = 0.23 + rng.range(-0.015, 0.02);
  const windAng = rng() * Math.PI * 2;
  const tipLeanX = Math.cos(windAng) * (archetype === 2 ? 0.34 : 0.24);
  const tipLeanZ = Math.sin(windAng) * (archetype === 2 ? 0.34 : 0.24);
  const swayPhase = rng() * Math.PI * 2;

  const spineOffset = (t: number): [number, number] => {
    const bend = t * t;
    const wave = Math.sin(t * Math.PI * 1.4 + swayPhase) * 0.08 * Math.sin(t * Math.PI);
    return [
      tipLeanX * bend + wave * Math.cos(windAng + 1.2),
      tipLeanZ * bend + wave * Math.sin(windAng + 1.2),
    ];
  };

  if (far) {
    b.groundedCollar(trunkR * 1.15, trunkR * 0.72, 2.2, CYPRESS_PALETTE.rootBark, 5);
    b.beginFoliage([tipLeanX * 0.35, totalH * 0.52, tipLeanZ * 0.35]);
    const farTiers: readonly [number, number, number, string][] = [
      [0.24, 1.02, 2.15, CYPRESS_PALETTE.base[vIdx % CYPRESS_PALETTE.base.length]],
      [0.48, 0.94, 2.35, CYPRESS_PALETTE.mid[vIdx % CYPRESS_PALETTE.mid.length]],
      [0.72, 0.68, 2.1, CYPRESS_PALETTE.upper[vIdx % CYPRESS_PALETTE.upper.length]],
      [0.91, 0.34, 1.22, CYPRESS_PALETTE.tip[vIdx % CYPRESS_PALETTE.tip.length]],
    ];
    for (let i = 0; i < farTiers.length; i++) {
      const [frac, rad, ry, hex] = farTiers[i];
      const [ox, oz] = spineOffset(frac);
      b.puff(ox, totalH * frac, oz, rad, ry, rad, hex, false, 5.5 + i * 4.2 + vIdx, 0.36);
    }
    return b.finalize();
  }

  // Lush `lod === 0` Roman Spindle Cypress
  const rootAng = addRootFlare(b, trunkR, 3, CYPRESS_PALETTE.rootBark, rng);
  const spine = buildSinuousSpine(
    b, 0.2, totalH * 0.76, 4, trunkR * 0.98, trunkR * 0.3, tipLeanX * 0.72, tipLeanZ * 0.72,
    0.09, swayPhase, CYPRESS_PALETTE.bark, 5, CYPRESS_BOUNDS
  );

  // Steeply ascending fastigiate interior branches hugging the core trunk
  for (let i = 0; i < 4; i++) {
    const anchor = spine[Math.min(spine.length - 2, Math.max(1, i))];
    const ang = windAng + i * GOLDEN_ANGLE;
    const reach = 0.36 - i * 0.04;
    b.limb(
      anchor,
      [anchor[0] + Math.cos(ang) * reach, anchor[1] + 2.15, anchor[2] + Math.sin(ang) * reach],
      trunkR * 0.32, trunkR * 0.12, CYPRESS_PALETTE.bark[i % CYPRESS_PALETTE.bark.length], 4, true
    );
  }

  b.beginFoliage([tipLeanX * 0.35, totalH * 0.54, tipLeanZ * 0.35]);
  addBasalMoss(b, trunkR, rootAng, 3, CYPRESS_PALETTE.moss, rng);

  // Central core column puffs prevent sky-gaps through the flame belly
  for (const coreFrac of [0.27, 0.46, 0.64]) {
    const [cx, cz] = spineOffset(coreFrac);
    const coreR = 0.72 - (coreFrac - 0.25) * 0.55;
    b.puff(cx, totalH * coreFrac, cz, coreR, 1.35, coreR, CYPRESS_PALETTE.base[0], false, 8.1 + coreFrac * 19, 0.32);
  }

  // Sculpted 5-tier helically staggered gouache flame tufts
  const tiers: readonly CypressTierSpec[] = [
    { fracY: 0.17, count: 3, ringR: 0.24, puffR: 0.64, puffH: 1.02, palette: CYPRESS_PALETTE.base },
    { fracY: 0.33, count: 4, ringR: 0.32, puffR: 0.78, puffH: 1.38, palette: CYPRESS_PALETTE.mid },
    { fracY: 0.51, count: 4, ringR: 0.25, puffR: 0.68, puffH: 1.35, palette: CYPRESS_PALETTE.mid },
    { fracY: 0.69, count: 3, ringR: 0.17, puffR: 0.54, puffH: 1.24, palette: CYPRESS_PALETTE.upper },
    { fracY: 0.84, count: 2, ringR: 0.09, puffR: 0.38, puffH: 1.06, palette: CYPRESS_PALETTE.tip },
  ];

  for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
    const tier = tiers[tIdx];
    const [sx, sz] = spineOffset(tier.fracY);
    const bellyScale = archetype === 1 && tIdx === 1 ? 1.1 : archetype === 2 ? 0.94 : 1.0;

    for (let i = 0; i < tier.count; i++) {
      const ang = windAng + tIdx * GOLDEN_ANGLE + (i / tier.count) * Math.PI * 2 + rng.range(-0.18, 0.18);
      const rOff = tier.ringR * bellyScale * rng.range(0.86, 1.12);
      const px = sx + Math.cos(ang) * rOff;
      const pz = sz + Math.sin(ang) * rOff;
      const py = totalH * tier.fracY + rng.range(-0.24, 0.26);
      b.puff(
        px, py, pz,
        tier.puffR * bellyScale * rng.range(0.9, 1.08),
        tier.puffH * rng.range(0.92, 1.08),
        tier.puffR * bellyScale * rng.range(0.9, 1.08),
        tier.palette[(i + tIdx) % tier.palette.length],
        true, 14.7 + tIdx * 9.3 + i * 3.1 + vIdx, 0.38
      );
    }
  }

  // Wind-kissed apex flame finial + variant-specific plumed shoulder or twin-tip sentinel character
  const [apexX, apexZ] = spineOffset(0.94);
  b.puff(apexX, totalH * 0.94, apexZ, 0.25, 0.84, 0.25, CYPRESS_PALETTE.tip[1], true, 63.2 + vIdx, 0.44);

  if (archetype === 1) {
    const plumeAng = windAng + 2.15;
    const [sx, sz] = spineOffset(0.62);
    b.puff(
      sx + Math.cos(plumeAng) * 0.44, totalH * 0.63, sz + Math.sin(plumeAng) * 0.44,
      0.42, 1.18, 0.42, CYPRESS_PALETTE.upper[1], true, 77.4 + vIdx, 0.4
    );
  } else if (archetype === 2) {
    const twinAng = windAng - 1.4;
    b.puff(
      apexX + Math.cos(twinAng) * 0.24, totalH * 0.89, apexZ + Math.sin(twinAng) * 0.24,
      0.24, 0.78, 0.24, CYPRESS_PALETTE.tip[0], false, 89.1 + vIdx, 0.42
    );
  }

  return b.finalize();
}

export const FLORA_SHARD_U11: FloraSpeciesBlueprint[] = [
  {
    meta: {
      id: "flora:rome:u11-stone-pine",
      title: "Seven-Hills Umbrella Stone Pine",
      latinName: "Pinus pinea (Pinus domestica)",
      category: "flora",
      culture: "roman",
      eraSpan: [-1000, 2100],
      dimensionsM: [12.8, 12.8, 15.2],
      materials: [
        "Fissured cinnamon-russet Pinus pinea bark plates",
        "Spherical-normal three-tone Mediterranean pine-olive gouache needles",
        "Velvety basal bryophyte root-collar moss",
        "Ovoid woody strobili pine cones",
      ],
      tinyGladeDetails: [
        "Grounded outward-CCW root collar with 5 gnarled radiating buttresses and mossy root-hollow cushions",
        "Sinuous multi-segment warm-barked shaft with self-pruned branch stubs",
        "Candelabra primary and forked secondary limbs cradling the underside of the parasol crown",
        "3-tier watertight icosphere spherical-normal gouache umbrella puffs (cool shade underside, scalloped rim, golden-hour crown)",
        "3 botanical silhouettes across variants plus compact lod === 1 distant parasol",
      ],
      historicalSources: [
        "Pliny the Elder, Naturalis Historia 15.35–36 & 16.107 (pinus domestica and nuclei pinei)",
        "Virgil, Eclogues 7.65 ('fraxinus in silvis pulcherrima, pinus in hortis')",
        "Columella, De Re Rustica 5.10 & 11.2 (Roman estate groves and timber)",
        "W. F. Jashemski, The Gardens of Pompeii (1979–1993) — carbonized Pinus pinea cones and pollen",
        "LTUR III s.v. Horti Sallustiani & Horti Lucullani; Claridge Rome (Palatine & Via Appia)",
      ],
      districtTag: "Palatine, Aventine, Horti Sallustiani & Via Appia",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 5301,
        triangleCount: 1767,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded from inward-winding cylinder/UV-sphere puffs to watertight outward-CCW subdivided icospheres with crown-blended spherical normals and linear-calibrated Mediterranean pine-olive & cinnamon-bark gouache pigments; flush y = 0 root collar, bounded within 12.8 x 12.8 x 15.2 m.",
      },
    },
    treeKind: "stone_pine",
    buildGeometry: buildStonePineGeometry,
  },
  {
    meta: {
      id: "flora:rome:u11-cypress",
      title: "Seven-Hills Spindle Cypress",
      latinName: "Cupressus sempervirens var. stricta",
      category: "flora",
      culture: "roman",
      eraSpan: [-1000, 2100],
      dimensionsM: [3.2, 3.2, 14.4],
      materials: [
        "Silvered-umber fibrous Cupressus sempervirens bark",
        "Spherical-normal deep viridian-to-sunlit-sage scale-needle tufts",
        "Basal bryophyte root-collar moss cushions",
      ],
      tinyGladeDetails: [
        "Grounded outward-CCW flared trunk collar with 3 subtle root buttresses and mossy earth cuffs",
        "Sinuous inner stem with steeply ascending fastigiate branches hugging the shaft",
        "5 helically staggered watertight icosphere gouache flame tiers transitioning from cool viridian skirt to golden-sage spire",
        "Variant-specific sculptural shoulder plume and twin-tip sentinel finials",
        "Compact 4-bead tapered flame silhouette for lod === 1 distant horizons",
      ],
      historicalSources: [
        "Pliny the Elder, Naturalis Historia 16.139–142 (metae-shaped fastigiate cypresses and sacred groves)",
        "Strabo, Geographica 5.3.8 (evergreen cypresses crowning the Mausoleum of Augustus)",
        "Vitruvius, De Architectura 2.9.13 (rot-resistant cupressus carpentry)",
        "W. F. Jashemski, The Gardens of Pompeii (1979) — Cupressus sempervirens root-cavity casts",
        "Platner-Ashby & LTUR III s.v. Mausoleum Augusti & Horti Maecenatis; Lanciani FUR",
      ],
      districtTag: "Campus Martius (Mausoleum Augusti), Esquiline Horti & Sacred Groves",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 4842,
        triangleCount: 1614,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded from inward-winding cylinder/UV-sphere puffs to watertight outward-CCW icosphere flame tiers with crown-blended spherical normals and linear-calibrated viridian-to-sage gouache hues; grounded at y = 0 and bounded strictly within 3.2 x 3.2 x 14.4 m.",
      },
    },
    treeKind: "cypress",
    buildGeometry: buildCypressGeometry,
  },
];
