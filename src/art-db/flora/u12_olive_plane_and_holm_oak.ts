// Central Tiny Glade Art Database — Flora Shard U12
// Mediterranean Silvery Olive (`olive`), Forum Plane Tree (`plane`), & Palatine Holm Oak (`holm_oak`).
// Watertight outward-CCW gnarled trunks, exfoliating bark plates, root buttresses, and pillowy
// spherical-normal gouache crowns built via `TgGeoBuilder` with silhouette-locked LOD 0 / LOD 1.

import type { BufferGeometry } from "three";
import { makeRng, type Rng } from "@/worlds/cities/engine/rng";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { FloraSpeciesBlueprint } from "../types";

type Vec3 = [number, number, number];
type TriIdx = [number, number, number];

interface UnitMesh {
  verts: Vec3[];
  faces: TriIdx[];
}

interface NormalRegion {
  startVertex: number;
  endVertex: number;
  puffCenter: Vec3;
  crownCenter: Vec3;
  crownBlend: number;
}

interface PuffSpec {
  center: Vec3;
  radii: Vec3;
  hex: string;
  seed: number;
  detailed: boolean;
  flatBottom: number;
  crownBlend?: number;
  wobbleAmp?: number;
}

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

class GouacheTreeBuilder {
  private readonly geo = new TgGeoBuilder();
  private readonly regions: NormalRegion[] = [];
  private cursor = 0;
  private crownCenter: Vec3 = [0, 3, 0];
  private inFoliage = false;

  constructor(
    private readonly halfX: number,
    private readonly halfZ: number,
    private readonly maxY: number
  ) {}

  private clampPt(p: Vec3, r: number): Vec3 {
    const lx = Math.max(0.1, this.halfX - r);
    const lz = Math.max(0.1, this.halfZ - r);
    return [
      Math.max(-lx, Math.min(lx, p[0])),
      Math.max(0, Math.min(Math.max(0.1, this.maxY - r), p[1])),
      Math.max(-lz, Math.min(lz, p[2])),
    ];
  }

  limb(a: Vec3, b: Vec3, r0: number, r1: number, hex: string, sides = 6): void {
    const s = Math.max(4, Math.round(sides));
    const ra = Math.max(0.025, r0), rb = Math.max(0.02, r1);
    const pa = this.clampPt(a, ra), pb = this.clampPt(b, rb);
    if (Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]) < 1e-3) return;
    this.geo.limb(pa, pb, ra, rb, hex, s);
  }

  capTip(prev: Vec3, tip: Vec3, r: number, hex: string, sides = 5): void {
    const s = Math.max(4, Math.round(sides));
    const rad = Math.max(0.02, r);
    const pt = this.clampPt(tip, rad);
    const d = norm3(pt[0] - prev[0], pt[1] - prev[1], pt[2] - prev[2]);
    const ref: Vec3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm3(d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]);
    const v = norm3(d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]);
    const apex = this.clampPt([pt[0] + d[0] * rad * 1.15, pt[1] + d[1] * rad * 1.15, pt[2] + d[2] * rad * 1.15], 0.01);
    const ring: Vec3[] = [];
    for (let i = 0; i < s; i++) {
      const ang = (i / s) * Math.PI * 2;
      const cs = Math.cos(ang) * rad, sn = Math.sin(ang) * rad;
      ring.push([pt[0] + u[0] * cs + v[0] * sn, Math.max(0, pt[1] + u[1] * cs + v[1] * sn), pt[2] + u[2] * cs + v[2] * sn]);
    }
    for (let i = 0; i < s; i++) {
      const p0 = ring[i], p1 = ring[(i + 1) % s];
      this.geo.tri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], apex[0], apex[1], apex[2], hex, 0.98);
    }
  }

  spline(pts: readonly Vec3[], radii: readonly number[], bark: readonly string[], sides: number, cap = true): void {
    const n = Math.min(pts.length, radii.length) - 1;
    if (n < 1) return;
    const bLen = Math.max(1, bark.length);
    for (let i = 0; i < n; i++) {
      this.limb(pts[i], pts[i + 1], radii[i], radii[i + 1], bark[i % bLen], sides);
    }
    if (cap) this.capTip(pts[n - 1], pts[n], radii[n], bark[(n - 1) % bLen], Math.max(4, sides - 1));
  }

  rootButtresses(
    count: number,
    topR: number,
    topY: number,
    spreadRange: [number, number],
    rTop: number,
    rTip: number,
    bark: readonly string[],
    sides: number,
    rng: Rng
  ): void {
    const n = Math.max(1, count);
    const bLen = Math.max(1, bark.length);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.range(-0.24, 0.24);
      const sp = rng.range(spreadRange[0], spreadRange[1]);
      this.limb(
        [Math.cos(a) * topR, topY, Math.sin(a) * topR],
        [Math.cos(a) * sp, rTip * 1.03, Math.sin(a) * sp],
        rTop,
        rTip,
        bark[i % bLen],
        sides
      );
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

  puff(spec: PuffSpec): void {
    if (!this.inFoliage) this.beginFoliage(spec.center);
    const mesh = spec.detailed ? ICO_NEAR : ICO_FAR;
    const [cx, cy, cz] = spec.center;
    const [rx, ry, rz] = spec.radii;
    const amp = spec.wobbleAmp ?? 0.11;
    const seed = spec.seed;

    const pts: Vec3[] = mesh.verts.map(([ux, uy, uz]) => {
      const w1 = Math.sin(ux * 3.1 + seed) * Math.cos(uz * 2.9 - seed * 0.7);
      const w2 = Math.cos(uy * 3.4 + seed * 1.3) * Math.sin((ux - uz) * 2.5 + seed * 0.4);
      const wob = 1.0 + amp * w1 + amp * 0.52 * w2;
      const ys = uy < -0.2 ? -0.2 + (uy + 0.2) * spec.flatBottom : uy;
      return [
        Math.max(-this.halfX, Math.min(this.halfX, cx + ux * rx * wob)),
        Math.max(0, Math.min(this.maxY, cy + ys * ry * wob)),
        Math.max(-this.halfZ, Math.min(this.halfZ, cz + uz * rz * wob)),
      ];
    });

    const startVertex = this.cursor;
    for (const [ia, ib, ic] of mesh.faces) {
      const pa = pts[ia], pb = pts[ib], pc = pts[ic];
      const up = (mesh.verts[ia][1] + mesh.verts[ib][1] + mesh.verts[ic][1]) / 3;
      const shadeF = 0.91 + 0.13 * Math.max(0, Math.min(1, up * 0.5 + 0.5));
      this.geo.tri(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], pc[0], pc[1], pc[2], spec.hex, shadeF, 0);
      this.cursor += 3;
    }

    this.regions.push({
      startVertex,
      endVertex: this.cursor,
      puffCenter: spec.center,
      crownCenter: this.crownCenter,
      crownBlend: spec.crownBlend ?? 0.4,
    });
  }

  basalMoss(count: number, startAngle: number, radius: number, puffR: [number, number], colors: readonly string[], seedBase: number): void {
    const n = Math.max(1, count);
    const cLen = Math.max(1, colors.length);
    for (let i = 0; i < n; i++) {
      const a = startAngle + (i / n) * Math.PI * 2 + 0.35;
      this.puff({
        center: [Math.cos(a) * radius, puffR[1] * 0.72, Math.sin(a) * radius],
        radii: [puffR[0], puffR[1], puffR[0] * 0.93],
        hex: colors[i % cLen],
        seed: seedBase + i * 2.1,
        detailed: false,
        flatBottom: 0.48,
        crownBlend: 0.08,
      });
    }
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
        const n = norm3(lp[0] * lb + lc[0] * cb, Math.max(-0.26, lp[1] * lb + lc[1] * cb + 0.22), lp[2] * lb + lc[2] * cb);
        norm.setXYZ(i, n[0], n[1], n[2]);
      }
    }
    norm.needsUpdate = true;
    out.computeBoundingBox();
    out.computeBoundingSphere();
    return out;
  }
}

function treeRngs(baseSeed: number, variant: number): { main: Rng; detail: Rng } {
  const safeVar = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) : 0;
  const s = baseSeed + safeVar * 131;
  return { main: makeRng(s), detail: makeRng(s + 7919) };
}

function isNearLod(lod: number): boolean {
  return (Number.isFinite(lod) ? lod : 0) < 1;
}

// -----------------------------------------------------------------------------
// 1. Mediterranean Silvery Olive (`Olea europaea`) — 6.4 × 6.4 × 6.2 m
// -----------------------------------------------------------------------------

const OLIVE_BARK = ["#c8bda9", "#b7a992", "#d4cab8"] as const;
const OLIVE_SHADE = ["#a5b687", "#9bad7f"] as const;
const OLIVE_MID = ["#bcc99d", "#c6d3aa"] as const;
const OLIVE_SILVER = ["#d5e0c2", "#dfe8cd"] as const;

function buildOliveGeometry(variant: number, lod: number): BufferGeometry {
  const safeVariant = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) : 0;
  const near = isNearLod(lod);
  const { main: rng, detail } = treeRngs(4109, safeVariant);
  const t = new GouacheTreeBuilder(3.2, 3.2, 6.2);
  const tSides = near ? 7 : 5, bSides = near ? 5 : 4;

  // Grounded flared foot seated cleanly at y = 0.0
  t.limb([0, 0, 0], [0, 0.34, 0], 0.44, 0.36, OLIVE_BARK[1], tSides);
  t.rootButtresses(near ? 5 : 3, 0.22, 0.56, [0.54, 0.74], 0.14, 0.075, OLIVE_BARK, bSides, detail);

  // Twisted S-curved veteran bole + helical woody cords
  const leanA = rng.range(0, Math.PI * 2), leanR = rng.range(0.14, 0.24);
  const midX = Math.cos(leanA) * leanR * 0.72, midZ = Math.sin(leanA) * leanR * 0.72;
  const forkX = Math.cos(leanA + 0.55) * leanR, forkZ = Math.sin(leanA + 0.55) * leanR;
  const forkY = rng.range(2.05, 2.28);

  t.spline(
    [[0, 0.28, 0], [midX, 0.98, midZ], [midX * 0.55 - forkZ * 0.25, 1.62, midZ * 0.55 + forkX * 0.25], [forkX, forkY, forkZ]],
    [0.36, 0.31, 0.27, 0.23], OLIVE_BARK, tSides, false
  );

  if (near) {
    for (let rib = 0; rib < 2; rib++) {
      const a0 = leanA + rib * Math.PI + detail.range(-0.3, 0.3);
      t.spline(
        [
          [Math.cos(a0) * 0.31, 0.14, Math.sin(a0) * 0.31],
          [midX + Math.cos(a0 + 0.55) * 0.25, 0.85, midZ + Math.sin(a0 + 0.55) * 0.25],
          [forkX * 0.85 + Math.cos(a0 + 1.15) * 0.19, 1.56, forkZ * 0.85 + Math.sin(a0 + 1.15) * 0.19],
          [forkX + Math.cos(a0 + 1.4) * 0.13, forkY - 0.1, forkZ + Math.sin(a0 + 1.4) * 0.13],
        ],
        [0.13, 0.11, 0.09, 0.07], [OLIVE_BARK[2], OLIVE_BARK[0]], 4, false
      );
    }
    const ka = leanA - 1.25;
    t.spline([[midX * 0.7, 1.48, midZ * 0.7], [midX * 0.7 + Math.cos(ka) * 0.42, 1.72, midZ * 0.7 + Math.sin(ka) * 0.42]], [0.085, 0.038], [OLIVE_BARK[2]], 4, true);
  }

  // Four diverging crooked scaffold boughs + elbow sub-limbs
  const boughTips: Vec3[] = [], subTips: Vec3[] = [];
  for (let i = 0; i < 4; i++) {
    const az = (i / 4) * Math.PI * 2 + leanA * 0.4 + rng.range(-0.24, 0.24);
    const reach = rng.range(1.32, 1.56), tipY = forkY + rng.range(1.22, 1.58);
    const elbow: Vec3 = [forkX + Math.cos(az + 0.18) * reach * 0.56, forkY + (tipY - forkY) * 0.58, forkZ + Math.sin(az + 0.18) * reach * 0.56];
    const tip: Vec3 = [forkX + Math.cos(az) * reach, tipY, forkZ + Math.sin(az) * reach];
    t.spline([[forkX, forkY - 0.12, forkZ], elbow, tip], [0.165, 0.115, 0.068], OLIVE_BARK, bSides, true);
    boughTips.push(tip);
    if (near) {
      for (const side of [-1, 1]) {
        const subAz = az + side * detail.range(0.38, 0.6);
        const subLen = detail.range(0.55, 0.78);
        const subEnd: Vec3 = [elbow[0] + Math.cos(subAz) * subLen, elbow[1] + detail.range(0.52, 0.88), elbow[2] + Math.sin(subAz) * subLen];
        t.spline([elbow, subEnd], [0.08, 0.04], [OLIVE_BARK[0]], 4, true);
        subTips.push(subEnd);
      }
    }
  }

  // Airy olive-silver pillowy gouache canopy
  t.beginFoliage([forkX * 0.5, 4.1, forkZ * 0.5]);
  t.puff({ center: [forkX * 0.35, 4.42, forkZ * 0.35], radii: [1.34, 0.96, 1.28], hex: OLIVE_MID[0], seed: 1.7 + safeVariant, detailed: near, flatBottom: 0.58, crownBlend: 0.42 });
  t.puff({ center: [forkX * 0.25 + 0.26, 4.88, forkZ * 0.25 - 0.16], radii: [1.04, 0.76, 1.0], hex: OLIVE_SILVER[0], seed: 4.3 + safeVariant, detailed: near, flatBottom: 0.62, crownBlend: 0.46 });

  for (let i = 0; i < boughTips.length; i++) {
    const bt = boughTips[i];
    t.puff({
      center: [bt[0] * 1.02, bt[1] + 0.32, bt[2] * 1.02],
      radii: [rng.range(0.86, 1.02), rng.range(0.68, 0.84), rng.range(0.84, 1.0)],
      hex: i % 2 === 0 ? OLIVE_MID[1] : OLIVE_SHADE[0],
      seed: 11.1 + i * 2.7 + safeVariant,
      detailed: near,
      flatBottom: 0.56,
      crownBlend: 0.4,
    });
  }

  if (near) {
    for (let i = 0; i < subTips.length; i++) {
      const st = subTips[i], up = i % 2 === 0;
      t.puff({
        center: [st[0], st[1] + (up ? 0.34 : 0.14), st[2]],
        radii: [detail.range(0.6, 0.76), detail.range(0.45, 0.62), detail.range(0.58, 0.74)],
        hex: up ? OLIVE_SILVER[i % OLIVE_SILVER.length] : OLIVE_SHADE[i % OLIVE_SHADE.length],
        seed: 23.4 + i * 1.9 + safeVariant,
        detailed: false,
        flatBottom: 0.55,
        crownBlend: 0.44,
      });
    }
    const btCount = Math.max(1, boughTips.length);
    for (let i = 0; i < 6; i++) {
      const bt = boughTips[i % btCount], da = detail.range(0, Math.PI * 2);
      t.puff({
        center: [bt[0] + Math.cos(da) * 0.42, bt[1] - 0.08, bt[2] + Math.sin(da) * 0.42],
        radii: [0.13, 0.15, 0.13],
        hex: i % 3 === 0 ? "#7a6e82" : "#d0d989",
        seed: 41.2 + i,
        detailed: false,
        flatBottom: 0.85,
        crownBlend: 0.15,
        wobbleAmp: 0.05,
      });
    }
    t.basalMoss(3, leanA, 0.42, [0.26, 0.16], ["#b8ce74", "#a8c166"], 61.5);
  }
  return t.finalize();
}

// -----------------------------------------------------------------------------
// 2. Forum Plane Tree (`Platanus orientalis`) — 16.8 × 16.8 × 20.0 m
// -----------------------------------------------------------------------------

const PLANE_BARK = ["#e2dac5", "#beb79d", "#d3cab0", "#aaa388"] as const;
const PLANE_SHADE = ["#91ac5d", "#9bb765"] as const;
const PLANE_MID = ["#aec96e", "#b8d376"] as const;
const PLANE_LIT = ["#cbe086", "#d6e892"] as const;

function buildPlaneGeometry(variant: number, lod: number): BufferGeometry {
  const safeVariant = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) : 0;
  const near = isNearLod(lod);
  const { main: rng, detail } = treeRngs(7321, safeVariant);
  const t = new GouacheTreeBuilder(8.4, 8.4, 20.0);
  const tSides = near ? 8 : 5, bSides = near ? 6 : 4;

  // Civic root pedestal seated cleanly at y = 0.0 + five monumental buttress spurs
  t.limb([0, 0, 0], [0, 0.72, 0], 0.86, 0.7, PLANE_BARK[1], tSides);
  t.rootButtresses(near ? 5 : 4, 0.42, 1.95, [1.12, 1.38], 0.28, 0.14, PLANE_BARK, bSides, detail);

  // Stately 5-tier swaying columnar trunk with exfoliating camouflage bark
  const swayA = rng.range(0, Math.PI * 2), swayR = rng.range(0.18, 0.34);
  const forkY = rng.range(6.6, 7.3);
  const forkX = Math.cos(swayA) * swayR, forkZ = Math.sin(swayA) * swayR;

  t.spline(
    [[0, 0.62, 0], [forkX * 0.28, 2.25, forkZ * 0.28], [forkX * 0.64, 3.95, forkZ * 0.64], [forkX * 0.88, 5.45, forkZ * 0.88], [forkX, forkY, forkZ]],
    [0.7, 0.63, 0.57, 0.53, 0.49], PLANE_BARK, tSides, false
  );

  if (near) {
    for (let i = 0; i < 6; i++) {
      const a = detail.range(0, Math.PI * 2), y0 = detail.range(1.1, 5.4);
      const frac = y0 / Math.max(1, forkY), rad = 0.64 - frac * 0.12;
      const cx = forkX * frac, cz = forkZ * frac;
      t.limb(
        [cx + Math.cos(a) * rad, y0, cz + Math.sin(a) * rad],
        [cx + Math.cos(a + 0.12) * (rad - 0.02), y0 + detail.range(0.75, 1.35), cz + Math.sin(a + 0.12) * (rad - 0.02)],
        0.11, 0.09, i % 2 === 0 ? PLANE_BARK[0] : PLANE_BARK[3], 4
      );
    }
  }

  // Central ascending leader + five sweeping cathedral-vault shade boughs
  const leaderMid: Vec3 = [forkX * 0.7, forkY + 3.4, forkZ * 0.7];
  const leaderTop: Vec3 = [forkX * 0.35 + rng.range(-0.38, 0.38), forkY + 6.9, forkZ * 0.35 + rng.range(-0.38, 0.38)];
  t.spline([[forkX, forkY - 0.25, forkZ], leaderMid, leaderTop], [0.36, 0.24, 0.13], PLANE_BARK, bSides, true);

  const elbows: Vec3[] = [], boughTips: Vec3[] = [], sprigs: Vec3[] = [];
  for (let i = 0; i < 5; i++) {
    const az = (i / 5) * Math.PI * 2 + swayA * 0.35 + rng.range(-0.2, 0.2);
    const reach = rng.range(3.9, 4.6), rise = rng.range(3.6, 5.0);
    const elbow: Vec3 = [forkX + Math.cos(az) * reach * 0.56, forkY + rise * 0.56, forkZ + Math.sin(az) * reach * 0.56];
    const tip: Vec3 = [forkX + Math.cos(az + rng.range(-0.12, 0.12)) * reach, forkY + rise, forkZ + Math.sin(az + rng.range(-0.12, 0.12)) * reach];
    t.spline([[forkX, forkY - 0.35, forkZ], elbow, tip], [0.32, 0.21, 0.12], [PLANE_BARK[i % PLANE_BARK.length], PLANE_BARK[(i + 2) % PLANE_BARK.length]], bSides, true);
    elbows.push(elbow);
    boughTips.push(tip);
    if (near) {
      const upAz = az + detail.range(-0.25, 0.25);
      const upEnd: Vec3 = [elbow[0] + Math.cos(upAz) * detail.range(1.25, 1.75), elbow[1] + detail.range(2.6, 3.7), elbow[2] + Math.sin(upAz) * detail.range(1.25, 1.75)];
      t.spline([elbow, upEnd], [0.16, 0.08], [PLANE_BARK[0]], 4, true);
      sprigs.push(upEnd);
      const outAz = az + (i % 2 === 0 ? 0.34 : -0.34);
      const outEnd: Vec3 = [tip[0] + Math.cos(outAz) * detail.range(1.05, 1.35), tip[1] + detail.range(0.65, 1.3), tip[2] + Math.sin(outAz) * detail.range(1.05, 1.35)];
      t.spline([tip, outEnd], [0.11, 0.055], [PLANE_BARK[2]], 4, true);
      sprigs.push(outEnd);
    }
  }

  // Grand multi-tier sunlit chartreuse-emerald civic shade canopy
  t.beginFoliage([forkX * 0.4, 13.8, forkZ * 0.4]);
  t.puff({ center: [leaderTop[0], 16.45, leaderTop[2]], radii: [3.2, 2.7, 3.1], hex: PLANE_LIT[0], seed: 2.1 + safeVariant, detailed: near, flatBottom: 0.56, crownBlend: 0.42 });
  t.puff({ center: [leaderMid[0], 14.2, leaderMid[2]], radii: [3.7, 2.6, 3.6], hex: PLANE_MID[0], seed: 6.4 + safeVariant, detailed: near, flatBottom: 0.52, crownBlend: 0.4 });
  t.puff({ center: [leaderTop[0] - 1.35, 15.6, leaderTop[2] + 1.15], radii: [2.4, 2.0, 2.34], hex: PLANE_LIT[1], seed: 29.3 + safeVariant, detailed: near, flatBottom: 0.56, crownBlend: 0.44 });

  for (let i = 0; i < boughTips.length; i++) {
    const bt = boughTips[i];
    t.puff({
      center: [bt[0] * 1.02, bt[1] + 0.95, bt[2] * 1.02],
      radii: [rng.range(2.2, 2.45), rng.range(1.72, 2.1), rng.range(2.15, 2.42)],
      hex: i % 2 === 0 ? PLANE_MID[1] : PLANE_SHADE[0],
      seed: 14.5 + i * 3.1 + safeVariant,
      detailed: near,
      flatBottom: 0.5,
      crownBlend: 0.38,
    });
  }

  if (near) {
    for (let i = 0; i < sprigs.length; i++) {
      const sp = sprigs[i], up = i % 2 === 0;
      t.puff({
        center: [sp[0], sp[1] + (up ? 0.7 : 0.4), sp[2]],
        radii: up ? [detail.range(1.85, 2.2), detail.range(1.45, 1.8), detail.range(1.8, 2.15)] : [detail.range(1.4, 1.65), detail.range(1.1, 1.38), detail.range(1.38, 1.62)],
        hex: up ? PLANE_LIT[i % PLANE_LIT.length] : PLANE_SHADE[i % PLANE_SHADE.length],
        seed: 37.2 + i * 2.3 + safeVariant,
        detailed: up,
        flatBottom: 0.52,
        crownBlend: 0.42,
      });
    }
    for (let i = 0; i < elbows.length; i++) {
      const eb = elbows[i];
      t.puff({ center: [eb[0] * 1.08, eb[1] - 0.58, eb[2] * 1.08], radii: [0.22, 0.24, 0.22], hex: "#d5bc7e", seed: 71.1 + i, detailed: false, flatBottom: 0.9, crownBlend: 0.12, wobbleAmp: 0.04 });
    }
    t.basalMoss(4, swayA, 0.92, [0.46, 0.26], ["#b2ca6e", "#9db85d"], 83.4);
  }
  return t.finalize();
}

// -----------------------------------------------------------------------------
// 3. Palatine Holm Oak (`Quercus ilex`) — 10.4 × 10.4 × 10.6 m
// -----------------------------------------------------------------------------

const HOLM_BARK = ["#9c8975", "#8a7764", "#ab9883"] as const;
const HOLM_DEEP = ["#769257", "#7f9c5e"] as const;
const HOLM_MID = ["#8eab67", "#98b570"] as const;
const HOLM_LIT = ["#acc77f", "#b9d28b"] as const;

function buildHolmOakGeometry(variant: number, lod: number): BufferGeometry {
  const safeVariant = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) : 0;
  const near = isNearLod(lod);
  const { main: rng, detail } = treeRngs(9257, safeVariant);
  const t = new GouacheTreeBuilder(5.2, 5.2, 10.6);
  const tSides = near ? 7 : 5, bSides = near ? 5 : 4;

  // Grounded stout veteran trunk foot at y = 0.0 + muscular Palatine root knees
  t.limb([0, 0, 0], [0, 0.44, 0], 0.62, 0.5, HOLM_BARK[1], tSides);
  t.rootButtresses(near ? 5 : 4, 0.3, 1.02, [0.84, 1.06], 0.21, 0.1, HOLM_BARK, bSides, detail);

  // Short burly leaning trunk rising to low Mediterranean oak fork
  const leanA = rng.range(0, Math.PI * 2), leanR = rng.range(0.16, 0.3);
  const forkY = rng.range(2.75, 3.15);
  const forkX = Math.cos(leanA) * leanR, forkZ = Math.sin(leanA) * leanR;

  t.spline(
    [[0, 0.36, 0], [forkX * 0.46, 1.25, forkZ * 0.46], [forkX * 0.85, 2.15, forkZ * 0.85], [forkX, forkY, forkZ]],
    [0.5, 0.44, 0.4, 0.36], HOLM_BARK, tSides, false
  );

  const coreTop: Vec3 = [forkX * 0.45, forkY + 3.25, forkZ * 0.45];
  t.spline([[forkX, forkY - 0.2, forkZ], [forkX * 0.65, forkY + 1.65, forkZ * 0.65], coreTop], [0.27, 0.19, 0.1], HOLM_BARK, bSides, true);

  // Four low-forking muscular horizontal-spreading limbs + secondary dome ribs
  const boughTips: Vec3[] = [], secTips: Vec3[] = [];
  for (let i = 0; i < 4; i++) {
    const az = (i / 4) * Math.PI * 2 + leanA * 0.5 + rng.range(-0.22, 0.22);
    const reach = rng.range(2.45, 2.95), rise = rng.range(1.95, 2.7);
    const elbow: Vec3 = [forkX + Math.cos(az) * reach * 0.58, forkY + rise * 0.46, forkZ + Math.sin(az) * reach * 0.58];
    const tip: Vec3 = [forkX + Math.cos(az + rng.range(-0.14, 0.14)) * reach, forkY + rise, forkZ + Math.sin(az + rng.range(-0.14, 0.14)) * reach];
    t.spline([[forkX, forkY - 0.22, forkZ], elbow, tip], [0.24, 0.17, 0.1], [HOLM_BARK[0], HOLM_BARK[2]], bSides, true);
    boughTips.push(tip);
    if (near) {
      const lowAz = az + (i % 2 === 0 ? 0.42 : -0.42);
      const lowEnd: Vec3 = [elbow[0] + Math.cos(lowAz) * detail.range(1.05, 1.35), elbow[1] + detail.range(0.45, 0.92), elbow[2] + Math.sin(lowAz) * detail.range(1.05, 1.35)];
      t.spline([elbow, lowEnd], [0.12, 0.055], [HOLM_BARK[1]], 4, true);
      secTips.push(lowEnd);
      const hiAz = az - (i % 2 === 0 ? 0.25 : -0.25);
      const hiEnd: Vec3 = [elbow[0] + Math.cos(hiAz) * detail.range(0.72, 1.1), elbow[1] + detail.range(2.1, 2.75), elbow[2] + Math.sin(hiAz) * detail.range(0.72, 1.1)];
      t.spline([elbow, hiEnd], [0.13, 0.06], [HOLM_BARK[0]], 4, true);
      secTips.push(hiEnd);
    }
  }

  // Dense, plush evergreen Palatine holm-oak dome
  t.beginFoliage([forkX * 0.35, 6.4, forkZ * 0.35]);
  t.puff({ center: [coreTop[0], 6.85, coreTop[2]], radii: [2.38, 1.98, 2.32], hex: HOLM_MID[0], seed: 3.3 + safeVariant, detailed: near, flatBottom: 0.68, crownBlend: 0.44 });
  t.puff({ center: [coreTop[0] + 0.3, 8.32, coreTop[2] - 0.22], radii: [1.85, 1.62, 1.8], hex: HOLM_LIT[0], seed: 8.7 + safeVariant, detailed: near, flatBottom: 0.66, crownBlend: 0.48 });

  for (let i = 0; i < boughTips.length; i++) {
    const bt = boughTips[i];
    t.puff({
      center: [bt[0] * 1.02, bt[1] + 0.65, bt[2] * 1.02],
      radii: [rng.range(1.42, 1.56), rng.range(1.28, 1.5), rng.range(1.4, 1.54)],
      hex: i % 2 === 0 ? HOLM_DEEP[0] : HOLM_MID[1],
      seed: 17.6 + i * 2.9 + safeVariant,
      detailed: near,
      flatBottom: 0.64,
      crownBlend: 0.42,
    });
  }
  for (let i = 0; i < 2; i++) {
    const sa = leanA + i * Math.PI + 0.85;
    t.puff({ center: [Math.cos(sa) * 1.58, 7.62, Math.sin(sa) * 1.58], radii: [1.54, 1.36, 1.5], hex: i === 0 ? HOLM_LIT[1] : HOLM_MID[0], seed: 31.2 + i * 4.1 + safeVariant, detailed: near, flatBottom: 0.66, crownBlend: 0.46 });
  }

  if (near) {
    for (let i = 0; i < secTips.length; i++) {
      const st = secTips[i], up = i % 2 === 1;
      t.puff({
        center: [st[0], st[1] + (up ? 0.52 : 0.24), st[2]],
        radii: up ? [detail.range(1.2, 1.44), detail.range(1.02, 1.24), detail.range(1.18, 1.4)] : [detail.range(1.12, 1.34), detail.range(0.9, 1.1), detail.range(1.1, 1.32)],
        hex: up ? HOLM_LIT[i % HOLM_LIT.length] : HOLM_DEEP[i % HOLM_DEEP.length],
        seed: 44.8 + i * 2.1 + safeVariant,
        detailed: up,
        flatBottom: 0.64,
        crownBlend: 0.44,
      });
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + leanA;
      t.puff({ center: [Math.cos(a) * 3.1, 6.2 + (i % 2) * 0.85, Math.sin(a) * 3.1], radii: [0.15, 0.17, 0.15], hex: "#c7c381", seed: 67.3 + i, detailed: false, flatBottom: 0.85, crownBlend: 0.18, wobbleAmp: 0.05 });
    }
    t.basalMoss(4, leanA, 0.66, [0.34, 0.2], ["#acc76d", "#99b55c"], 91.2);
  }
  return t.finalize();
}

// -----------------------------------------------------------------------------
// Exported Central Art Database Flora Shard `u12`
// -----------------------------------------------------------------------------

export const FLORA_SHARD_U12: FloraSpeciesBlueprint[] = [
  {
    meta: {
      id: "flora:rome:u12-olive",
      title: "Mediterranean Silvery Olive",
      latinName: "Olea europaea",
      category: "flora",
      culture: "roman",
      eraSpan: [-580, 2100],
      dimensionsM: [6.4, 6.4, 6.2],
      materials: [
        "Gnarled silver-ash & furrowed taupe olivewood bark",
        "Bicolored lance-leaf olive foliage (warm Mediterranean sage & silvery-glaucous bloom)",
        "Ripening green-gold & dusk-violet olive drupes",
        "Bryophyte root-collar moss cushions",
      ],
      tinyGladeDetails: [
        "Helically braided twin-ribbed veteran trunk with flared root buttresses seated cleanly at y = 0",
        "Four diverging crooked scaffold boughs & elbow limbs framing airy sunlit gaps",
        "Pillowy spherical-normal gouache crown clouds in olive-silver, warm sage, and sunlit lichen-cream",
        "Clustered ripening drupe berries, weathered deadwood spur, and basal moss cushions (LOD 0)",
      ],
      historicalSources: [
        "Pliny the Elder, Natural History 15.1 (introduction of Olea to Italy after Tarquinius Priscus, citing Fenestella) & 15.77–78 (sacred olive beside the fig and vine near Lacus Curtius in the Forum Romanum)",
        "Cato the Elder, De Agri Cultura 6, 44–45 & Columella, De Re Rustica 5.8–9 (Roman olive-grove cultivation and pruning)",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. 'Lacus Curtius'",
        "LTUR (E. M. Steinby, ed., 1993–2000), s.v. 'Ficus, Olea, Vitis' & 'Lacus Curtius'",
        "Wilhelmina F. Jashemski, The Gardens of Pompeii, Herculaneum and the Villas Destroyed by Vesuvius (1979–1993)",
      ],
      districtTag: "Forum Romanum, Aventine & Campagna Hills",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 3534,
        triangleCount: 1178,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Watertight outward-CCW braided olive bole, capped limbs, and crown-blended spherical-normal icosphere clouds; added finite guards on variant/lod parameters; flush y = 0 footing and strictly bounded within 6.4 x 6.4 x 6.2 m.",
      },
    },
    treeKind: "olive",
    buildGeometry: (variant, lod) => buildOliveGeometry(variant, lod),
  },
  {
    meta: {
      id: "flora:rome:u12-plane",
      title: "Forum Plane Tree",
      latinName: "Platanus orientalis",
      category: "flora",
      culture: "roman",
      eraSpan: [-200, 2100],
      dimensionsM: [16.8, 16.8, 20.0],
      materials: [
        "Exfoliating mottled camouflage platanus bark (creamy buff, lichen-grey, and olive-tan plates)",
        "Broad palmately lobed summer canopy in sunlit chartreuse-emerald and cool portico shade",
        "Pendulous spherical ochre achene seed-balls",
        "Damp riverside & portico root-flare moss cushions",
      ],
      tinyGladeDetails: [
        "Five monumental spreading root buttresses grounded cleanly at y = 0 with damp moss cushions",
        "Stately 5-tier columnar bole clad in alternating exfoliated pale-cream & olive-taupe bark plates",
        "High-clearance cathedral vault fork (y = 6.6–7.3 m) arching into five grand shade boughs",
        "Billowing multi-tier spherical-normal gouache domes with dangling golden-ochre seed-balls (LOD 0)",
      ],
      historicalSources: [
        "Pliny the Elder, Natural History 12.6–12 (importation of Platanus orientalis to Italy and veneration for its broad summer shade)",
        "Vitruvius, De Architectura 5.9.5 (open-air ambulationes and viridaria planted with shade trees behind colonnaded porticoes)",
        "Propertius, Elegies 2.32.11–14 & Martial, Epigrams 2.14, 3.19 (shady plane-tree groves of the Porticus Pompeia in the Campus Martius)",
        "Lanciani, Forma Urbis Romae (1893–1901) & Severan Marble Plan frags. 37–39 (planted double avenues of Porticus Pompeia & Templum Pacis)",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2nd ed., 2010), Campus Martius & Forum of Peace",
      ],
      districtTag: "Campus Martius, Forum Pacis & Tiber Embankment",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 5406,
        triangleCount: 1802,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Watertight outward-CCW exfoliating-bark bole, five vaulted shade boughs, pendulous ochre seed-balls, and spherical-normal chartreuse-emerald gouache canopy; hardened finite variant/lod guards; bounded within 16.8 x 16.8 x 20.0 m.",
      },
    },
    treeKind: "plane",
    buildGeometry: (variant, lod) => buildPlaneGeometry(variant, lod),
  },
  {
    meta: {
      id: "flora:rome:u12-holm-oak",
      title: "Palatine Holm Oak",
      latinName: "Quercus ilex",
      category: "flora",
      culture: "roman",
      eraSpan: [-1000, 2100],
      dimensionsM: [10.4, 10.4, 10.6],
      materials: [
        "Deeply furrowed dark Mediterranean umber-charcoal Quercus ilex bark",
        "Dense sclerophyllous evergreen foliage in deep Palatine emerald, forest-olive shade, and warm sunlit sage shoots",
        "Velvety chartreuse bryophyte root-collar moss cushions",
        "Subtle olive-bronze acorn & spring-flush crown accents",
      ],
      tinyGladeDetails: [
        "Burly, leaning veteran trunk with five muscular radial root knees anchored cleanly at y = 0",
        "Low-forking (y = 2.75–3.15 m) heavy horizontal-sweeping limbs beneath a dense rounded dome",
        "Tightly overlapped spherical-normal gouache evergreen pillows with sunlit crest lift and cool shadow depth",
        "Plump basal bryophyte moss pillows and outer-twig acorn clusters (LOD 0)",
      ],
      historicalSources: [
        "Varro, De Lingua Latina 5.49, 5.152 (ancient sacred oak, beech, and laurel groves of the Seven Hills)",
        "Pliny the Elder, Natural History 16.237 (venerable holm oak on the Vatican hill older than Rome itself)",
        "Horace, Odes 3.13 & Epistles 1.16.9–10 (shady evergreen ilex groves of Latium and Sabine hillsides)",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. 'Lucus' & 'Palatinus Mons'; LTUR (1993–2000), s.v. 'Palatium'",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2nd ed., 2010), The Palatine & Farnese Gardens",
      ],
      districtTag: "Palatine Hill, Aventine & Horti Farnesiani",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 4626,
        triangleCount: 1542,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Watertight outward-CCW Palatine holm oak with five muscular root knees, low-forking evergreen dome, acorn clusters, and crown-blended spherical normals; hardened finite variant/lod guards; bounded within 10.4 x 10.4 x 10.6 m.",
      },
    },
    treeKind: "holm_oak",
    buildGeometry: (variant, lod) => buildHolmOakGeometry(variant, lod),
  },
];
