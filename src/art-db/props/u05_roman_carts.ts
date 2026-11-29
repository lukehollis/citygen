// Tiny Glade Central Art Database — Urban Prop Shard u05: Roman Plaustrum & Two-Wheel Market Handcart
// Procedural 3D matte-gouache street vehicles (`handcart` & `ox-cart`) with chamfered oak joinery,
// spoked & solid tympana disc wheels with forged iron tyres, slatted side-rails, annona grain sacks,
// Dressel terracotta amphorae/jars, and Lex Iulia Municipalis dusk-glowing bronze road lanterns.

import type { BufferGeometry } from "three";
import { TG_ROMAN_PALETTE } from "../kit/tgCityKit";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "../types";

type Vec3 = [number, number, number];

const PAL = {
  oakHoney: "#9a7149",
  oakSeasoned: TG_ROMAN_PALETTE.agedOak,
  oakWarm: "#87613e",
  oakDark: TG_ROMAN_PALETTE.darkTimber,
  oakPale: "#ae855b",
  ironForged: "#3f3e42",
  ironRivets: "#57555a",
  bronzeLamp: TG_ROMAN_PALETTE.agedBronze,
  lanternMica: "#ffd68c",
  sackOat: "#d8c7a3",
  sackFlax: "#cbb68d",
  sackWheat: "#dfd2b4",
  hempCord: "#8b7049",
  strawBed: "#d7b669",
  wickerBasket: "#b58b4e",
  corkPitch: "#614533",
  leatherYoke: "#6b4730",
  terracottaWine: "#c96e46",
  terracottaOil: "#d4844e",
  terracottaOlla: "#b85c3a",
  terracottaPale: "#de9761",
  madderStamp: TG_ROMAN_PALETTE.awningMadder,
  ochreStamp: TG_ROMAN_PALETTE.awningSaffron,
  oliveFruit: "#5b7338",
  figPlum: "#6e404e",
} as const;

/** Oriented 3D box centered at `(cx, cy, cz)` with Euler XYZ rotations (CCW outward winding). */
function addOrientedBox(
  g: TgGeoBuilder,
  cx: number, cy: number, cz: number,
  sx: number, sy: number, sz: number,
  rotX: number, rotY: number, rotZ: number,
  hex: string, glow = 0.0
): void {
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const cxR = Math.cos(rotX), sxR = Math.sin(rotX);
  const cyR = Math.cos(rotY), syR = Math.sin(rotY);
  const czR = Math.cos(rotZ), szR = Math.sin(rotZ);
  const pt = (lx: number, ly: number, lz: number): Vec3 => {
    const y1 = ly * cxR - lz * sxR, z1 = ly * sxR + lz * cxR;
    const x2 = lx * cyR + z1 * syR, z2 = -lx * syR + z1 * cyR;
    return [cx + x2 * czR - y1 * szR, cy + x2 * szR + y1 * czR, cz + z2];
  };
  const b0 = pt(-hx, -hy, -hz), b1 = pt(hx, -hy, -hz), b2 = pt(hx, -hy, hz), b3 = pt(-hx, -hy, hz);
  const t0 = pt(-hx, hy, -hz), t1 = pt(hx, hy, -hz), t2 = pt(hx, hy, hz), t3 = pt(-hx, hy, hz);
  g.quad(b3, b2, t2, t3, hex, 1.0, glow);
  g.quad(b1, b0, t0, t1, hex, 0.91, glow);
  g.quad(b2, b1, t1, t2, hex, 0.97, glow);
  g.quad(b0, b3, t3, t0, hex, 0.93, glow);
  g.quad(t3, t2, t1, t0, hex, 1.07, glow);
  g.quad(b0, b1, b2, b3, hex, 0.78, glow);
}

/** Chamfered oak plank or sill aligned along X with base at `baseY` (CCW outward winding). */
function addChamferedPlankX(
  g: TgGeoBuilder,
  cx: number, baseY: number, cz: number,
  lenX: number, thickY: number, widZ: number, bevel: number, hex: string
): void {
  const x0 = cx - lenX * 0.5, x1 = cx + lenX * 0.5;
  const y0 = baseY, y1 = baseY + thickY;
  const z0 = cz - widZ * 0.5, z1 = cz + widZ * 0.5;
  const by = Math.min(bevel, thickY * 0.34), bz = Math.min(bevel, widZ * 0.34);
  const ring: [number, number][] = [
    [y0, z1 - bz], [y0, z0 + bz], [y0 + by, z0], [y1 - by, z0],
    [y1, z0 + bz], [y1, z1 - bz], [y1 - by, z1], [y0 + by, z1],
  ];
  const shades = [0.78, 0.85, 0.93, 1.03, 1.08, 1.04, 0.97, 0.87];
  const midY = (y0 + y1) * 0.5;
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    const [yi, zi] = ring[i], [yj, zj] = ring[j];
    g.quad([x0, yi, zi], [x0, yj, zj], [x1, yj, zj], [x1, yi, zi], hex, shades[i]);
    g.tri(x1, midY, cz, x1, yi, zi, x1, yj, zj, hex, 0.96);
    g.tri(x0, midY, cz, x0, yj, zj, x0, yi, zi, hex, 0.92);
  }
}

/** Z-axis annular ring or solid disc (wheels, tyres, felloe rims, hubs) with CCW outward winding. */
function addZRing(
  g: TgGeoBuilder,
  cx: number, cy: number, z0: number, z1: number,
  rIn: number, rOut: number, segs: number, hex: string, faceShade = 1.0
): void {
  const n = Math.max(8, segs);
  const hollow = rIn > 0.002;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const o0a: Vec3 = [cx + c0 * rOut, cy + s0 * rOut, z0];
    const o1a: Vec3 = [cx + c1 * rOut, cy + s1 * rOut, z0];
    const o0b: Vec3 = [cx + c0 * rOut, cy + s0 * rOut, z1];
    const o1b: Vec3 = [cx + c1 * rOut, cy + s1 * rOut, z1];
    g.quad(o0a, o1a, o1b, o0b, hex, (0.9 + 0.14 * s0) * faceShade);
    if (hollow) {
      const i0a: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, z0];
      const i1a: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, z0];
      const i0b: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, z1];
      const i1b: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, z1];
      g.quad(i0b, i1b, i1a, i0a, hex, (0.88 - 0.08 * s0) * faceShade);
      g.quad(i0b, o0b, o1b, i1b, hex, 1.02 * faceShade);
      g.quad(i0a, i1a, o1a, o0a, hex, 0.94 * faceShade);
    } else {
      g.tri(cx, cy, z1, o0b[0], o0b[1], o0b[2], o1b[0], o1b[1], o1b[2], hex, 1.01 * faceShade);
      g.tri(cx, cy, z0, o1a[0], o1a[1], o1a[2], o0a[0], o0a[1], o0a[2], hex, 0.93 * faceShade);
    }
  }
}

/** Vertical Y-axis revolved solid (vessels, sacks, baskets, produce, lanterns) with CCW outward winding. */
function addLatheY(
  g: TgGeoBuilder,
  cx: number, baseY: number, cz: number,
  profile: [number, number][], segs: number, hex: string,
  opts: { rowColors?: string[]; scaleX?: number; scaleZ?: number; yaw?: number; lobeAmp?: number; glow?: number } = {}
): void {
  const n = Math.max(6, segs);
  const sx = opts.scaleX ?? 1.0, sz = opts.scaleZ ?? 1.0;
  const cyaw = Math.cos(opts.yaw ?? 0), syaw = Math.sin(opts.yaw ?? 0);
  const lobe = opts.lobeAmp ?? 0, glow = opts.glow ?? 0;

  const ringPt = (yOff: number, rad: number, idx: number): Vec3 => {
    const a = (idx / n) * Math.PI * 2;
    const mod = 1.0 + lobe * Math.cos(a * 2.0 + 0.4);
    const lx = Math.cos(a) * rad * sx * mod;
    const lz = -Math.sin(a) * rad * sz * mod;
    return [cx + lx * cyaw - lz * syaw, baseY + yOff, cz + lx * syaw + lz * cyaw];
  };

  for (let r = 0; r < profile.length - 1; r++) {
    const [y0, r0] = profile[r], [y1, r1] = profile[r + 1];
    const rowHex = opts.rowColors?.[r] ?? hex;
    for (let i = 0; i < n; i++) {
      const iNext = (i + 1) % n;
      const sh = 0.93 + 0.1 * Math.cos((i / n) * Math.PI * 2 - 0.7);
      const p0 = ringPt(y0, r0, i), p1 = ringPt(y0, r0, iNext);
      const q0 = ringPt(y1, r1, i), q1 = ringPt(y1, r1, iNext);
      if (r0 > 0.001 && r1 > 0.001) {
        g.quad(p0, p1, q1, q0, rowHex, sh, glow);
      } else if (r1 > 0.001) {
        g.tri(cx, baseY + y0, cz, q1[0], q1[1], q1[2], q0[0], q0[1], q0[2], rowHex, sh, glow);
      } else if (r0 > 0.001) {
        g.tri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], cx, baseY + y1, cz, rowHex, sh, glow);
      }
    }
  }
  const [yBot, rBot] = profile[0];
  if (rBot > 0.002) {
    for (let i = 0; i < n; i++) {
      const p0 = ringPt(yBot, rBot, i), p1 = ringPt(yBot, rBot, (i + 1) % n);
      g.tri(cx, baseY + yBot, cz, p1[0], p1[1], p1[2], p0[0], p0[1], p0[2], hex, 0.78, glow);
    }
  }
  const [yTop, rTop] = profile[profile.length - 1];
  if (rTop > 0.002) {
    const topHex = opts.rowColors?.[profile.length - 1] ?? hex;
    for (let i = 0; i < n; i++) {
      const q0 = ringPt(yTop, rTop, i), q1 = ringPt(yTop, rTop, (i + 1) % n);
      g.tri(cx, baseY + yTop, cz, q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], topHex, 1.06, glow);
    }
  }
}

/** Shared turned oak nave hub (`modiolus`), twin iron bands (`armillae`), washer & linchpin (`epixylon`). */
function addWheelHub(
  g: TgGeoBuilder,
  cx: number, cy: number, cz: number,
  sideSign: 1 | -1, hubR: number, inLen: number, outLen: number,
  oakMain: string, oakDark: string
): void {
  const hubIn = sideSign > 0 ? cz - inLen : cz - outLen;
  const hubOut = sideSign > 0 ? cz + outLen : cz + inLen;
  addZRing(g, cx, cy, hubIn, hubOut, 0, hubR, 12, oakDark, 1.0);
  addZRing(g, cx, cy, cz - inLen * 0.82, cz + inLen * 0.82, hubR * 0.96, hubR * 1.12, 12, oakMain, 1.02);
  addZRing(g, cx, cy, hubIn + 0.012, hubIn + 0.034, hubR * 0.98, hubR * 1.06, 12, PAL.ironForged, 1.0);
  addZRing(g, cx, cy, hubOut - 0.034, hubOut - 0.012, hubR * 0.98, hubR * 1.06, 12, PAL.ironForged, 1.0);

  const tipZ0 = sideSign > 0 ? hubOut : hubIn - 0.034;
  const tipZ1 = sideSign > 0 ? hubOut + 0.034 : hubIn;
  const pinZ = sideSign > 0 ? hubOut + 0.02 : hubIn - 0.02;
  addZRing(g, cx, cy, tipZ0, tipZ1, 0, hubR * 0.46, 8, oakDark, 0.95);
  addZRing(
    g, cx, cy,
    sideSign > 0 ? hubOut : hubIn - 0.01,
    sideSign > 0 ? hubOut + 0.01 : hubIn,
    hubR * 0.44, hubR * 0.72, 10, PAL.ironForged, 1.0
  );
  addOrientedBox(g, cx, cy + 0.008, pinZ, hubR * 0.17, hubR * 1.24, 0.016, 0, 0, 0.05 * sideSign, PAL.ironRivets);
}

/** Spoked Roman wheel (`rota radiata`) grounded cleanly at `y = cy - radius`. */
function addSpokedWheel(
  g: TgGeoBuilder,
  cx: number, cy: number, cz: number, radius: number, rimW: number,
  sideSign: 1 | -1, spokeCount: number, oakHex: string, darkOakHex: string
): void {
  const z0 = cz - rimW * 0.5, z1 = cz + rimW * 0.5;
  const tyreT = 0.022, felloeT = 0.062;

  // Forged iron outer tyre (`canthus`) + 12 half-step cheek clamps (12 % 4 === 0, always > y = 0)
  addZRing(g, cx, cy, z0 - 0.003, z1 + 0.003, radius - tyreT, radius, 20, PAL.ironForged, 1.0);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    const rc = radius - tyreT * 0.65;
    addOrientedBox(g, cx + Math.cos(a) * rc, cy + Math.sin(a) * rc, cz, 0.018, 0.02, rimW + 0.012, 0, 0, a, PAL.ironRivets);
  }
  // Stepped oak felloe rim (`apsis`) & inner chamfer lip
  addZRing(g, cx, cy, z0 + 0.002, z1 - 0.002, radius - tyreT - felloeT, radius - tyreT + 0.001, 20, oakHex, 1.0);
  addZRing(g, cx, cy, cz - rimW * 0.34, cz + rimW * 0.34, radius - tyreT - felloeT - 0.014, radius - tyreT - felloeT + 0.002, 20, darkOakHex, 0.96);

  // Tapered oak spokes (`radii`)
  const nSpokes = Math.max(6, spokeCount);
  const rHub = 0.085, rRim = radius - tyreT - felloeT + 0.005;
  for (let i = 0; i < nSpokes; i++) {
    const a = (i / nSpokes) * Math.PI * 2 + 0.18;
    const ca = Math.cos(a), sa = Math.sin(a);
    g.limb([cx + ca * rHub, cy + sa * rHub, cz], [cx + ca * rRim, cy + sa * rRim, cz], 0.021, 0.016, i % 2 === 0 ? oakHex : PAL.oakWarm, 6);
  }
  addWheelHub(g, cx, cy, cz, sideSign, 0.092, 0.055, 0.095, oakHex, darkOakHex);
}

/** Heavy Roman solid plank-built disc wheel (`rota tympanata`) with bolted `subscudes` cross-battens. */
function addTympanumWheel(
  g: TgGeoBuilder,
  cx: number, cy: number, cz: number, radius: number, discW: number,
  sideSign: 1 | -1, oakMain: string, oakLight: string, oakDark: string
): void {
  const z0 = cz - discW * 0.5, z1 = cz + discW * 0.5;
  const tyreT = 0.03, woodR = radius - tyreT;

  addZRing(g, cx, cy, z0 - 0.005, z1 + 0.005, woodR, radius, 20, PAL.ironForged, 1.0);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    const rs = woodR + tyreT * 0.32;
    addOrientedBox(g, cx + Math.cos(a) * rs, cy + Math.sin(a) * rs, cz, 0.022, 0.024, discW + 0.018, 0, 0, a, PAL.ironRivets);
  }
  // Laminated oak disc body + recessed rim bevel + proud central king-plank + lunette cheek reliefs
  addZRing(g, cx, cy, z0 + 0.006, z1 - 0.006, 0.08, woodR + 0.002, 20, oakMain, 1.0);
  addZRing(g, cx, cy, z0 + 0.002, z1 - 0.002, woodR - 0.055, woodR + 0.002, 20, oakDark, 0.96);
  addOrientedBox(g, cx, cy, cz, radius * 0.44, woodR * 1.84, discW + 0.004, 0, 0, 0, oakLight);
  for (const sx of [-1, 1]) {
    addOrientedBox(g, cx + sx * radius * 0.46, cy, cz, radius * 0.22, radius * 0.46, discW + 0.002, 0, 0, 0, oakDark);
  }
  // Twin bolted transverse oak cross-battens (`subscudes`) with forged iron bolt heads
  for (const sy of [-1, 1]) {
    const by = cy + sy * radius * 0.37;
    addOrientedBox(g, cx, by, cz, radius * 1.48, 0.095, discW + 0.036, 0, 0, 0, oakDark);
    for (const bx of [-0.52, -0.18, 0.18, 0.52]) {
      addOrientedBox(g, cx + bx * radius, by, cz, 0.026, 0.026, discW + 0.052, 0, 0, 0, PAL.ironForged);
    }
  }
  addWheelHub(g, cx, cy, cz, sideSign, 0.118, 0.07, 0.115, oakMain, oakDark);
}

/** Plump hand-tied woven hemp Roman grain sack (`saccus frumentarius`) with painted merchant stripe. */
function addGrainSack(
  g: TgGeoBuilder,
  cx: number, baseY: number, cz: number, radius: number, height: number,
  yaw: number, linenHex: string, stripeHex: string
): void {
  addLatheY(
    g, cx, baseY, cz,
    [
      [0.0, radius * 0.78], [height * 0.14, radius * 0.98], [height * 0.38, radius * 1.04],
      [height * 0.56, radius * 0.98], [height * 0.74, radius * 0.78], [height * 0.85, radius * 0.34],
      [height * 0.91, radius * 0.28], [height * 1.0, radius * 0.44],
    ],
    12, linenHex,
    {
      rowColors: [linenHex, linenHex, stripeHex, linenHex, linenHex, PAL.hempCord, linenHex, linenHex],
      scaleX: 1.12, scaleZ: 0.9, yaw, lobeAmp: 0.07,
    }
  );
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (const sx of [-1, 1]) {
    addOrientedBox(
      g, cx + sx * radius * 0.96 * cy, baseY + height * 0.14, cz + sx * radius * 0.96 * sy,
      radius * 0.24, height * 0.18, radius * 0.24, 0.12, -yaw, -0.35 * sx, linenHex
    );
  }
}

/** Sculpted Roman terracotta vessel (`dressel20` oil jar, `dressel2_4` wine amphora, or market `olla`). */
function addTerracottaVessel(
  g: TgGeoBuilder,
  cx: number, baseY: number, cz: number, height: number,
  kind: "dressel20" | "dressel2_4" | "olla", clayHex: string, yaw = 0
): void {
  const profiles: Record<"dressel20" | "dressel2_4" | "olla", [number, number][]> = {
    dressel20: [
      [0.0, 0.12], [0.14, 0.28], [0.42, 0.37], [0.68, 0.33],
      [0.82, 0.14], [0.93, 0.125], [0.99, 0.165], [1.0, 0.09],
    ],
    dressel2_4: [
      [0.0, 0.055], [0.16, 0.14], [0.46, 0.235], [0.64, 0.225],
      [0.72, 0.092], [0.93, 0.088], [0.98, 0.118], [1.0, 0.068],
    ],
    olla: [
      [0.0, 0.22], [0.22, 0.36], [0.56, 0.42], [0.82, 0.3], [0.93, 0.34], [1.0, 0.26],
    ],
  };
  const prof = profiles[kind].map(([fy, fr]): [number, number] => [fy * height, fr * height]);
  const colors = prof.map((_, idx) => (idx >= prof.length - 2 ? PAL.corkPitch : clayHex));
  addLatheY(g, cx, baseY, cz, prof, 12, clayHex, { rowColors: colors, yaw });

  if (kind === "olla") return;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const hSpec =
    kind === "dressel20"
      ? { rOut: 0.25, y0: 0.68, yPeak: 0.86, rNeck: 0.13, yNeck: 0.9, rad: 0.025 }
      : { rOut: 0.185, y0: 0.65, yPeak: 0.9, rNeck: 0.095, yNeck: 0.92, rad: 0.02 };
  for (const s of [-1, 1]) {
    const p0: Vec3 = [cx + s * height * hSpec.rOut * cy, baseY + height * hSpec.y0, cz + s * height * hSpec.rOut * sy];
    const p1: Vec3 = [cx + s * height * hSpec.rOut * cy, baseY + height * hSpec.yPeak, cz + s * height * hSpec.rOut * sy];
    const p2: Vec3 = [cx + s * height * hSpec.rNeck * cy, baseY + height * hSpec.yNeck, cz + s * height * hSpec.rNeck * sy];
    g.limb(p0, p1, height * hSpec.rad, height * hSpec.rad, clayHex, 6);
    g.limb(p1, p2, height * hSpec.rad, height * hSpec.rad * 0.95, clayHex, 6);
  }
}

/** Small CCW plump produce/bread dome nestled inside a wicker market basket (`corbis`). */
function addProduceMound(
  g: TgGeoBuilder,
  cx: number, baseY: number, cz: number, rx: number, ry: number, rz: number, hex: string
): void {
  addLatheY(
    g, cx, baseY, cz,
    [[0.0, 0.72], [ry * 0.35, 1.0], [ry * 0.72, 0.82], [ry, 0.001]],
    8, hex, { scaleX: rx, scaleZ: rz }
  );
}

/** Hanging Pompeian bronze lantern (`laterna`) with dusk-glowing mica/horn chamber (`glow = 0.72`). */
function addHangingLantern(
  g: TgGeoBuilder,
  mountX: number, mountY: number, mountZ: number, outZ: 1 | -1
): void {
  const lz = mountZ + outZ * 0.085;
  g.limb([mountX, mountY, mountZ], [mountX, mountY + 0.075, lz], 0.011, 0.009, PAL.ironForged, 6);
  g.limb([mountX, mountY + 0.075, lz], [mountX, mountY + 0.02, lz], 0.008, 0.007, PAL.ironForged, 6);
  addLatheY(g, mountX, mountY - 0.055, lz, [[0, 0.068], [0.032, 0.056], [0.062, 0.024], [0.075, 0.01]], 8, PAL.bronzeLamp);
  addLatheY(g, mountX, mountY - 0.165, lz, [[0, 0.048], [0.11, 0.048]], 8, PAL.lanternMica, { glow: 0.72 });
  addLatheY(g, mountX, mountY - 0.195, lz, [[0, 0.038], [0.02, 0.062], [0.034, 0.058]], 8, PAL.bronzeLamp);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const rx = mountX + Math.cos(a) * 0.053, rz = lz + Math.sin(a) * 0.053;
    g.limb([rx, mountY - 0.168, rz], [rx, mountY - 0.052, rz], 0.005, 0.005, PAL.bronzeLamp, 4);
  }
}

/**
 * Roman Two-Wheel Market Handcart (`propKindId: 'handcart'`, `slot: 'street'`).
 * Bounded strictly within `[-1.25, +1.25] x [0, 1.24] x [-0.69, +0.69]`, grounded at `y = 0`.
 */
function buildMarketHandcartGeometry(variant = 0): BufferGeometry {
  const g = new TgGeoBuilder();
  const v = (Number.isFinite(variant) ? Math.abs(Math.floor(variant)) : 0) % 3;
  const oakMain = v === 1 ? PAL.oakWarm : PAL.oakSeasoned;
  const oakAccent = v === 2 ? PAL.oakPale : PAL.oakHoney;
  const stampA = v === 1 ? PAL.ochreStamp : PAL.madderStamp;
  const stampB = v === 1 ? PAL.madderStamp : PAL.ochreStamp;

  const axleX = -0.2, wheelR = 0.43, trackHalfZ = 0.5;
  addSpokedWheel(g, axleX, wheelR, -trackHalfZ, wheelR, 0.068, -1, 8, oakMain, PAL.oakDark);
  addSpokedWheel(g, axleX, wheelR, trackHalfZ, wheelR, 0.068, 1, 8, oakMain, PAL.oakDark);

  // Squared oak axle-tree (`axis`), bolster blocks & forged iron U-straps
  g.box(axleX, wheelR - 0.042, 0, 0.088, 0.084, trackHalfZ * 2.02, PAL.oakDark);
  for (const sz of [-0.35, 0.35]) {
    g.box(axleX, wheelR + 0.042, sz, 0.12, 0.055, 0.09, oakMain);
    g.box(axleX, wheelR - 0.046, sz, 0.1, 0.145, 0.024, PAL.ironForged);
  }

  // Chamfered oak side-sills (`longarii`), cross-bearers & 6 individually shaded deck planks
  const sillBaseY = wheelR + 0.092, deckBaseY = sillBaseY + 0.062, deckTopY = deckBaseY + 0.04;
  for (const sz of [-0.35, 0.35]) {
    addChamferedPlankX(g, -0.23, sillBaseY, sz, 1.42, 0.066, 0.072, 0.012, PAL.oakDark);
  }
  for (const bx of [-0.86, -0.2, 0.4]) {
    g.box(bx, sillBaseY + 0.01, 0, 0.064, 0.054, 0.84, oakMain);
  }
  const plankSwatches = [oakAccent, oakMain, PAL.oakPale, oakMain, oakAccent, PAL.oakWarm];
  const plankPitch = 0.8 / Math.max(1, plankSwatches.length);
  for (let i = 0; i < plankSwatches.length; i++) {
    addChamferedPlankX(g, -0.24, deckBaseY, -0.4 + (i + 0.5) * plankPitch, 1.36, 0.04, plankPitch - 0.008, 0.008, plankSwatches[i]);
  }

  // Mortised oak corner/side posts (`stipes`), slatted side-rails, headboard & hinged tailgate
  for (const sz of [-1, 1]) {
    for (const px of [-0.9, -0.24, 0.42]) {
      g.box(px, sillBaseY, sz * 0.392, 0.056, 0.47, 0.052, PAL.oakDark);
      g.box(px, sillBaseY + 0.47, sz * 0.392, 0.044, 0.022, 0.042, oakAccent);
    }
    addChamferedPlankX(g, -0.24, deckTopY + 0.095, sz * 0.414, 1.38, 0.072, 0.028, 0.006, oakAccent);
    addChamferedPlankX(g, -0.24, deckTopY + 0.255, sz * 0.414, 1.38, 0.076, 0.03, 0.006, oakMain);
    g.limb([-0.24, deckTopY + 0.03, sz * 0.405], [0.42, deckTopY + 0.27, sz * 0.405], 0.014, 0.014, PAL.oakWarm, 4);
  }
  for (const hy of [deckTopY + 0.09, deckTopY + 0.245]) {
    g.box(0.42, hy, 0, 0.032, 0.078, 0.8, oakAccent);
    g.box(-0.9, hy, 0, 0.032, 0.074, 0.78, oakMain);
  }
  for (const sz of [-0.26, 0.26]) {
    g.box(-0.922, deckTopY + 0.04, sz, 0.012, 0.28, 0.028, PAL.ironForged);
  }

  // Twin upswept pulling shafts (`stivae`) & grounded resting props (`fulcra`, base at y = 0.0)
  for (const sz of [-1, 1]) {
    g.limb([0.44, sillBaseY + 0.034, sz * 0.35], [1.19, 0.72, sz * 0.295], 0.028, 0.022, oakMain, 8);
    g.limb([1.06, 0.692, sz * 0.305], [1.21, 0.724, sz * 0.294], 0.024, 0.02, PAL.leatherYoke, 8);
    g.limb([0.52, sillBaseY + 0.048, sz * 0.34], [0.56, 0.024, sz * 0.34], 0.022, 0.02, PAL.oakDark, 6);
    g.box(0.56, 0.0, sz * 0.34, 0.072, 0.028, 0.064, PAL.oakDark);
    g.limb([0.54, 0.34, sz * 0.34], [0.74, 0.61, sz * 0.325], 0.014, 0.013, oakAccent, 5);
  }
  g.box(0.75, 0.59, 0, 0.046, 0.038, 0.66, oakAccent);

  // Market cargo: straw bedding, grain sacks, Campanian wine amphora, market ollae & wicker basket
  g.box(-0.22, deckTopY, 0, 1.18, 0.024, 0.68, PAL.strawBed);
  addGrainSack(g, -0.58, deckTopY + 0.012, -0.15, 0.2, 0.45, 0.25, PAL.sackOat, stampA);
  addGrainSack(g, -0.5, deckTopY + 0.012, 0.16, 0.185, 0.4, -0.35, PAL.sackFlax, stampB);
  addTerracottaVessel(g, 0.1, deckTopY + 0.012, -0.17, 0.56, "dressel2_4", PAL.terracottaWine, 0.4);
  addTerracottaVessel(g, 0.16, deckTopY + 0.012, 0.16, 0.34, "olla", PAL.terracottaOil, -0.2);
  addTerracottaVessel(g, -0.14, deckTopY + 0.012, 0.18, 0.27, "olla", PAL.terracottaOlla, 0.7);
  // Hemp lashing steadying the tall wine amphora & folded linen merchant cloth over front rail + wheel chock
  g.limb([0.41, deckTopY + 0.27, -0.37], [0.1, deckTopY + 0.39, -0.17], 0.01, 0.01, PAL.hempCord, 5);
  g.limb([0.1, deckTopY + 0.39, -0.17], [-0.23, deckTopY + 0.27, -0.39], 0.01, 0.01, PAL.hempCord, 5);
  g.box(0.42, deckTopY + 0.31, 0.16, 0.09, 0.035, 0.28, PAL.sackWheat);
  g.box(0.45, deckTopY + 0.19, 0.16, 0.028, 0.14, 0.26, PAL.sackWheat);
  g.box(0.456, deckTopY + 0.20, 0.16, 0.022, 0.024, 0.26, stampA);
  g.box(axleX + 0.19, 0.0, trackHalfZ, 0.11, 0.068, 0.088, PAL.oakDark);

  addLatheY(
    g, -0.14, deckTopY + 0.012, -0.17,
    [[0.0, 0.135], [0.14, 0.175], [0.21, 0.185], [0.23, 0.165]],
    10, PAL.wickerBasket
  );
  addProduceMound(g, -0.18, deckTopY + 0.225, -0.2, 0.068, 0.072, 0.062, PAL.oliveFruit);
  addProduceMound(g, -0.09, deckTopY + 0.228, -0.14, 0.064, 0.068, 0.058, PAL.figPlum);
  addProduceMound(g, -0.15, deckTopY + 0.23, -0.12, 0.062, 0.065, 0.056, PAL.terracottaPale);

  // Dusk-glowing bronze lantern (`laterna`) on front-right corner stake
  addHangingLantern(g, 0.44, sillBaseY + 0.45, 0.415, 1);
  return g.build();
}

/**
 * Roman Plaustrum Solid-Wheel Freight Ox-Cart (`propKindId: 'ox-cart'`, `slot: 'street'`).
 * Bounded strictly within `[-1.80, +1.80] x [0, 1.56] x [-0.91, +0.91]`, grounded at `y = 0`.
 */
function buildPlaustrumOxCartGeometry(variant = 0): BufferGeometry {
  const g = new TgGeoBuilder();
  const v = (Number.isFinite(variant) ? Math.abs(Math.floor(variant)) : 0) % 3;
  const oakMain = v === 1 ? PAL.oakWarm : PAL.oakSeasoned;
  const oakLight = v === 2 ? PAL.oakPale : PAL.oakHoney;
  const oakDark = PAL.oakDark;

  const axleX = -0.42, wheelR = 0.56, trackHalfZ = 0.72;
  addTympanumWheel(g, axleX, wheelR, -trackHalfZ, wheelR, 0.092, -1, oakMain, oakLight, oakDark);
  addTympanumWheel(g, axleX, wheelR, trackHalfZ, wheelR, 0.092, 1, oakMain, oakLight, oakDark);

  // Massive oak axle-tree (`axis`), saddle bolster (`scabellum`) & iron U-clamps
  g.box(axleX, wheelR - 0.058, 0, 0.125, 0.116, trackHalfZ * 2.02, oakDark);
  g.box(axleX, wheelR + 0.058, 0, 0.145, 0.075, 1.14, oakMain);
  for (const sz of [-0.48, 0.48]) {
    g.box(axleX, wheelR - 0.062, sz, 0.14, 0.2, 0.032, PAL.ironForged);
  }

  // Heavy chamfered oak side-sills, cross-bearers & 7 individually shaded deck planks
  const sillBaseY = wheelR + 0.13, deckBaseY = sillBaseY + 0.07, deckTopY = deckBaseY + 0.052;
  for (const sz of [-0.48, 0.48]) {
    addChamferedPlankX(g, -0.58, sillBaseY, sz, 2.08, 0.082, 0.094, 0.015, oakDark);
  }
  for (const bx of [-1.52, -0.88, -0.22, 0.38]) {
    g.box(bx, sillBaseY + 0.01, 0, 0.078, 0.064, 1.16, oakMain);
  }
  const deckColors = [oakLight, oakMain, PAL.oakPale, oakMain, oakLight, PAL.oakWarm, oakMain];
  const pStep = 1.1 / Math.max(1, deckColors.length);
  for (let i = 0; i < deckColors.length; i++) {
    addChamferedPlankX(g, -0.58, deckBaseY, -0.55 + (i + 0.5) * pStep, 2.04, 0.052, pStep - 0.008, 0.01, deckColors[i]);
  }

  // Mortised side-stakes (`stipes`), 3-tier slatted `crates` rails, corner irons & drop-pin tailgate
  for (const sz of [-1, 1]) {
    for (const px of [-1.54, -0.9, -0.24, 0.4]) {
      g.box(px, sillBaseY, sz * 0.54, 0.068, 0.6, 0.062, oakDark);
      g.box(px, sillBaseY + 0.6, sz * 0.54, 0.056, 0.026, 0.05, oakLight);
      g.limb([px, sillBaseY + 0.04, sz * 0.575], [px, deckTopY + 0.22, sz * 0.555], 0.018, 0.014, oakMain, 5);
    }
    addChamferedPlankX(g, -0.57, deckTopY + 0.085, sz * 0.568, 2.04, 0.078, 0.032, 0.007, oakLight);
    addChamferedPlankX(g, -0.57, deckTopY + 0.245, sz * 0.568, 2.04, 0.078, 0.032, 0.007, oakMain);
    addChamferedPlankX(g, -0.57, deckTopY + 0.405, sz * 0.568, 2.04, 0.082, 0.036, 0.008, oakLight);
  }
  for (const ry of [deckTopY + 0.085, deckTopY + 0.245, deckTopY + 0.4]) {
    g.box(0.4, ry, 0, 0.038, 0.08, 1.1, oakLight);
    g.box(-1.54, ry, 0, 0.038, 0.076, 1.08, oakMain);
  }
  for (const sz of [-0.55, 0.55]) {
    g.box(-1.58, deckTopY + 0.14, sz, 0.022, 0.34, 0.028, PAL.ironForged);
    g.box(0.435, deckTopY + 0.32, sz, 0.024, 0.12, 0.042, PAL.ironForged);
  }

  // V-hounds, central draught pole (`temo`), grounded braced rest-prop & carved ox yoke (`iugum`)
  for (const sz of [-1, 1]) {
    g.limb([0.32, sillBaseY + 0.035, sz * 0.43], [0.88, 0.772, sz * 0.03], 0.038, 0.032, oakDark, 6);
    g.box(axleX + 0.24, 0.0, sz * trackHalfZ, 0.14, 0.088, 0.115, oakDark);
  }
  g.limb([0.16, sillBaseY + 0.03, 0], [1.71, 0.84, 0], 0.048, 0.036, oakMain, 8);
  g.limb([1.06, 0.77, 0], [1.08, 0.03, 0], 0.03, 0.026, oakDark, 6);
  g.limb([1.07, 0.42, 0], [0.80, 0.76, 0], 0.018, 0.016, oakMain, 5);
  g.box(1.08, 0.0, 0, 0.1, 0.034, 0.11, oakDark);

  const yokeX = 1.56, yokeY = 0.865;
  g.box(yokeX, yokeY, 0, 0.095, 0.085, 1.32, oakLight);
  g.box(yokeX, yokeY - 0.02, 0, 0.12, 0.125, 0.16, oakDark);
  g.limb([yokeX, yokeY - 0.06, 0], [yokeX, yokeY + 0.175, 0], 0.015, 0.012, PAL.ironForged, 6);
  for (const sz of [-0.38, 0.38]) {
    g.box(yokeX, yokeY + 0.08, sz, 0.09, 0.042, 0.26, oakMain);
    g.box(yokeX, yokeY - 0.022, sz, 0.105, 0.028, 0.24, PAL.leatherYoke);
    for (const dz of [-0.14, 0.14]) {
      g.limb([yokeX, yokeY + 0.03, sz + dz], [yokeX, yokeY - 0.23, sz + dz * 0.88], 0.014, 0.012, oakDark, 5);
    }
    g.limb([yokeX, yokeY - 0.23, sz - 0.12], [yokeX, yokeY - 0.23, sz + 0.12], 0.012, 0.012, PAL.hempCord, 5);
  }

  // Annona grain sacks, rear timber divider rack, Dressel 20 oil & Dressel 2-4 wine jars, hemp lashings
  g.box(-0.56, deckTopY, 0, 1.88, 0.026, 0.98, PAL.strawBed);
  addGrainSack(g, 0.06, deckTopY + 0.014, -0.25, 0.22, 0.48, 0.15, PAL.sackOat, PAL.madderStamp);
  addGrainSack(g, 0.04, deckTopY + 0.014, 0.25, 0.22, 0.46, -0.22, PAL.sackFlax, PAL.ochreStamp);
  addGrainSack(g, -0.32, deckTopY + 0.014, -0.02, 0.23, 0.44, 0.78, PAL.sackWheat, PAL.madderStamp);
  addGrainSack(g, -0.04, deckTopY + 0.34, 0.0, 0.21, 0.37, -0.45, PAL.sackOat, PAL.ochreStamp);

  g.box(-0.98, deckTopY + 0.28, 0, 0.044, 0.044, 1.06, oakDark);
  addTerracottaVessel(g, -1.25, deckTopY + 0.014, -0.24, 0.62, "dressel20", PAL.terracottaOil, 0.3);
  addTerracottaVessel(g, -1.26, deckTopY + 0.014, 0.24, 0.6, "dressel20", PAL.terracottaPale, -0.5);
  addTerracottaVessel(g, -0.76, deckTopY + 0.014, 0.24, 0.67, "dressel2_4", PAL.terracottaWine, 0.45);
  addTerracottaVessel(g, -0.76, deckTopY + 0.014, -0.24, 0.44, "olla", PAL.terracottaOlla, -0.2);

  for (const side of [-1, 1]) {
    g.limb([0.36, deckTopY + 0.42, side * 0.56], [-0.04, deckTopY + 0.7, 0.0], 0.011, 0.011, PAL.hempCord, 5);
    g.limb([-0.04, deckTopY + 0.7, 0.0], [-0.46, deckTopY + 0.42, -side * 0.56], 0.011, 0.011, PAL.hempCord, 5);
  }

  // Dusk-glowing bronze lantern (`laterna`) on front-left headboard corner stake
  addHangingLantern(g, 0.42, sillBaseY + 0.58, -0.555, -1);
  return g.build();
}

export const PROP_SHARD_U05: UrbanPropBlueprint[] = [
  {
    meta: {
      id: "prop:rome:u05-handcart",
      title: "Roman Two-Wheel Market Handcart",
      latinName: "Plaustrum Minus / Carrus Mercatorius",
      category: "prop",
      culture: "roman",
      eraSpan: [-500, 500],
      dimensionsM: [2.5, 1.38, 1.24],
      materials: [
        "Seasoned Apennine oak",
        "Forged iron tyres & linchpins",
        "Woven hemp sackcloth",
        "Campanian kiln terracotta",
        "Woven willow wicker",
        "Cast bronze lantern",
      ],
      tinyGladeDetails: [
        "Chamfered individually-shaded oak deck planks & mortised corner stakes",
        "8-spoke oak rotae radiatae with forged iron tyres, rivet clamps & banded nave hubs",
        "Twin upswept leather-wrapped pulling shafts with grounded wooden rest-props",
        "Plump hemp-tied annona grain sacks with madder/ochre merchant stripes",
        "Dressel 2-4 wine amphora, terracotta market ollae & wicker produce basket on straw",
        "Dusk-glowing Pompeian bronze laterna for Lex Iulia Municipalis night deliveries",
      ],
      historicalSources: [
        "Lex Iulia Municipalis (Tabula Heracleensis, CIL I² 593, 45 BCE, lines 56-67)",
        "Vitruvius, De Architectura 10.9.1-4 (Roman wheel, nave & axle geometry)",
        "K. D. White, Farm Equipment of the Roman World (Cambridge, 1975), pp. 102-115",
        "R. Lanciani, Forma Urbis Romae (FUR); S. B. Platner & T. Ashby, Topographical Dictionary of Ancient Rome (Forum Holitorium, Forum Boarium)",
        "A. Claridge, Rome: An Oxford Archaeological Guide (2010), Emporium & Subura trade",
      ],
      districtTag: "Forum Holitorium & Subura Streets",
      audit: {
        passed: true,
        auditedBy: "critic-c15",
        vertexCount: 14040,
        triangleCount: 4680,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified strict outward CCW winding across spoked wheels, chamfered planks, and lathe cargo; added finite-variant guard, fixed sack ear yaw, joined resting props cleanly to shafts, and added amphora lashing, draped merchant cloth, and grounded wheel chock.",
      },
    },
    propKindId: "handcart",
    slot: "street",
    floatOnWater: false,
    castShadow: true,
    viewDistanceM: 700,
    buildGeometry: (variant = 0) => buildMarketHandcartGeometry(variant),
  },
  {
    meta: {
      id: "prop:rome:u05-plaustrum",
      title: "Roman Plaustrum Solid-Wheel Ox-Cart",
      latinName: "Plaustrum Maius (Rotae Tympanatae)",
      category: "prop",
      culture: "roman",
      eraSpan: [-600, 600],
      dimensionsM: [3.6, 1.82, 1.56],
      materials: [
        "Heavy seasoned oak beams",
        "Forged iron tyres, bolts & yoke-pin",
        "Tanned ox-yoke leather",
        "Unbleached annona grain sacks",
        "Baetican & Campanian terracotta amphorae",
        "Braided hemp cargo cordage",
      ],
      tinyGladeDetails: [
        "Solid laminated 3-plank oak tympana disc wheels with bolted subscudes cross-battens",
        "Forged iron tyres with perimeter clamp studs & stepped iron-hooped nave hubs",
        "Heavy chamfered oak chassis, 3-tier slatted crates side-rails & drop-pin tailgate",
        "V-hound central draught pole (temo), braced grounded fulcrum prop & carved double-arch ox yoke (iugum)",
        "Pyramid of 4 tied annona wheat sacks lashed with criss-crossed hemp cordage",
        "Rear timber cradle holding Baetican Dressel 20 oil amphorae, Dressel 2-4 wine jar, grounded wheel chocks & dusk-glowing bronze lantern",
      ],
      historicalSources: [
        "Cato the Elder, De Agri Cultura 10.2, 11.1, 62; Varro, De Re Rustica 1.19-22",
        "Virgil, Georgics 1.163 & 2.444 (tympana plaustris solid-wheel freight carts)",
        "Trajan's Column (Rome, 113 CE, scenes XL, XLIX, CVI) & Ostia Isola Sacra reliefs",
        "K. D. White, Greek and Roman Technology (1984), ch. 9; E. Poehler, Traffic Systems of Pompeii (2017)",
        "LTUR II (Emporium, Horrea Galbae, Portus Tiberinus) & Platner-Ashby (Forum Boarium)",
      ],
      districtTag: "Emporium, Forum Boarium & Via Ostiensis",
      audit: {
        passed: true,
        auditedBy: "critic-c15",
        vertexCount: 17046,
        triangleCount: 5682,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified outward CCW geometry, tympanum wheel clearances, and bounds within [-1.80,1.80]x[-0.91,0.91]x[0,1.56]; raised V-hound mortise into draught pole centerline, braced fulcrum prop, added grounded oak wheel chocks, and guarded finite variants.",
      },
    },
    propKindId: "ox-cart",
    slot: "street",
    floatOnWater: false,
    castShadow: true,
    viewDistanceM: 800,
    buildGeometry: (variant = 0) => buildPlaustrumOxCartGeometry(variant),
  },
];
