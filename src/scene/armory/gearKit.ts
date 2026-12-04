// Sculpting kit for wearable gear. Every piece of armour and every weapon is built from these few
// tools so the whole wardrobe shares one hand: chunky forms with soft edges, real construction
// (plates, rivets, straps, boards, cords), colour that differs piece to piece, and wear that sits
// where a cause puts it (the kit writes it per vertex; the gouache shader paints it).
import * as THREE from "three";
import {
  BoneGeometryBuilder,
  evalUpperTorsoHalfExtents,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_MAIL,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_PAINT,
  MAT_SKIN_CLAY,
  MAT_TEXTILE,
  MAT_WOOD_Z,
  sampleRoundedRectContour,
  type PartColorSpec,
} from "../romanCharacterRig";

export {
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_MAIL,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_PAINT,
  MAT_SKIN_CLAY,
  MAT_TEXTILE,
  MAT_WOOD_Z,
};

export type V3 = [number, number, number];

/**
 * One quiet, related palette for all gear: iron greys that lean blue, brass and bronze that lean ochre
 * (never orange), madder and woad dulled as real dyes are, leathers from tan to near-black, pale bone,
 * linen and ash. The one saturated note a figure carries is its crest or its shield field.
 */
export const PAL = {
  // iron and steel
  iron: "#6f777f",
  ironBright: "#a2abb3",
  ironDark: "#4a5057",
  steel: "#8a939b",
  steelBright: "#bcc4ca",
  // brass (yellow, for fittings) and bronze (browner, for cast and hammered armour)
  brass: "#ac9658",
  brassBright: "#cdbb84",
  brassDark: "#78693c",
  bronze: "#9b8052",
  bronzeBright: "#bfa573",
  bronzeDark: "#6b563a",
  gilt: "#c8a552",
  giltBright: "#e6cd8a",
  tin: "#b7bcbc",
  tinBright: "#d8dcda",
  // dyes
  madder: "#93382e",
  madderBright: "#ad4a3c",
  madderDark: "#66241d",
  woad: "#47627c",
  woadBright: "#5f7f9c",
  woadDark: "#30455a",
  tyrian: "#6c3046",
  tyrianDark: "#4a1f31",
  saffron: "#c99a44",
  weld: "#d6b65a",
  // hide
  leather: "#6b452b",
  leatherLight: "#8c5f3b",
  leatherDark: "#452a18",
  rawhide: "#a98860",
  blackened: "#2f2622",
  // timber, bone, fibre
  ash: "#a57d52",
  ashBright: "#c29a6c",
  oak: "#7a5634",
  oakDark: "#5a3d24",
  walnut: "#4c3322",
  bone: "#e2d5ba",
  boneBright: "#f1e8d4",
  boneShade: "#c2b294",
  linen: "#d9ccb1",
  linenShade: "#b6a586",
  linenDark: "#94835f",
  hemp: "#bfa87c",
  hempDark: "#93794d",
  wool: "#c9b89a",
  felt: "#b9a98c",
  skin: "#dfb08e",
  lead: "#70747a",
  horsehair: "#8a2f27",
  horsehairDark: "#5c1c18",
} as const;

const _c = new THREE.Color();
const _c2 = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };

/** A colour in the renderer's working (linear) space, for per-vertex paint. */
export function col(hex: string): THREE.Color {
  return new THREE.Color(hex);
}

export function mixHex(a: string, b: string, t: number): string {
  _c.set(a);
  _c2.set(b);
  _c.lerp(_c2, t);
  return `#${_c.getHexString()}`;
}

/** The same colour a little lighter or darker and a touch warmer or cooler: one piece's own tone. */
export function toneHex(hex: string, dl: number, dh = 0, ds = 0): string {
  _c.set(hex);
  _c.getHSL(_hsl);
  _c.setHSL(
    (_hsl.h + dh + 1) % 1,
    Math.max(0, Math.min(1, _hsl.s + ds)),
    Math.max(0, Math.min(1, _hsl.l + dl))
  );
  return `#${_c.getHexString()}`;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth value noise in 2D, 0..1 (for hand-made irregularity in forms and paint). */
export function vnoise(x: number, y: number, seed = 0): number {
  const h = (ix: number, iy: number) => {
    let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + 1, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h(ix, iy), h(ix + 1, iy), ux), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), ux), uy);
}

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _va = new THREE.Vector3();
const _vb = new THREE.Vector3();
const _vc = new THREE.Vector3();
const UNIT_Y = new THREE.Vector3(0, 1, 0);
const UNIT_Z = new THREE.Vector3(0, 0, 1);

/** Euler XYZ that turns +Y onto `dir` (cylinders, cones, lathes). */
export function aimY(dir: V3): V3 {
  _va.set(dir[0], dir[1], dir[2]).normalize();
  _q.setFromUnitVectors(UNIT_Y, _va);
  _e.setFromQuaternion(_q, "XYZ");
  return [_e.x, _e.y, _e.z];
}
/** Euler XYZ that turns +Z onto `dir` (tori, discs). */
export function aimZ(dir: V3): V3 {
  _va.set(dir[0], dir[1], dir[2]).normalize();
  _q.setFromUnitVectors(UNIT_Z, _va);
  _e.setFromQuaternion(_q, "XYZ");
  return [_e.x, _e.y, _e.z];
}

export interface PatchSpec extends PartColorSpec {
  /** solid wall thickness, grown inward (against the patch normal) */
  thickness?: number;
  /** the patch closes on itself in u (a band round a limb, a bowl) */
  closeU?: boolean;
  /** turn the faces over when the parameterisation winds the other way */
  flip?: boolean;
  /** per-vertex paint in working space; null keeps the part gradient */
  paint?: (u: number, v: number, p: THREE.Vector3) => THREE.Color | null;
  /** per-vertex crease (negative: recess that gathers oxide and shade) or knock (positive: rubbed, chipped) */
  crease?: (u: number, v: number, p: THREE.Vector3) => number;
  /** per-vertex edge polish; by default the open borders of the patch are rubbed */
  bevel?: (u: number, v: number) => number;
  /** how far in from an open border the rubbed edge reaches, in patch units */
  edgeWidth?: number;
  edgeBevel?: number;
  /** colour of the inside of a shell (linings, the back of a plate) */
  innerColor?: string;
}

export type BladeSection = "diamond" | "lozenge" | "fuller" | "midrib" | "backed" | "flat";

export interface BladeSpec extends PartColorSpec {
  segs: number;
  /** centre line and frame at t in 0..1: point, width axis, thickness axis (unit) */
  frame: (t: number) => { c: V3; w: V3; th: V3 };
  halfWidth: (t: number) => number;
  halfThick: (t: number) => number;
  section: BladeSection;
  /** polish of the honed edges (1 = bright) */
  edgeBevel?: number;
  /** extra polish along the length (a honed end, a worn tip) */
  bevelAlong?: (t: number) => number;
  /** crease along the length (oxide near a guard, a socket) */
  creaseAlong?: (t: number) => number;
  paint?: (t: number, w: number) => THREE.Color | null;
}

/** [w, thickness, edge polish, crease] round the section, counter-clockwise looking along the blade. */
const SECTIONS: Record<BladeSection, readonly (readonly [number, number, number, number])[]> = {
  diamond: [
    [1, 0, 1, 0],
    [0, 1, 0.3, 0],
    [-1, 0, 1, 0],
    [0, -1, 0.3, 0],
  ],
  lozenge: [
    [1, 0, 1, 0],
    [0.42, 1, 0.22, 0],
    [-0.42, 1, 0.22, 0],
    [-1, 0, 1, 0],
    [-0.42, -1, 0.22, 0],
    [0.42, -1, 0.22, 0],
  ],
  fuller: [
    [1, 0, 1, 0],
    [0.5, 1, 0.3, 0],
    [0.2, 1, 0.34, 0],
    [0, 0.5, 0.05, -0.6],
    [-0.2, 1, 0.34, 0],
    [-0.5, 1, 0.3, 0],
    [-1, 0, 1, 0],
    [-0.5, -1, 0.3, 0],
    [-0.2, -1, 0.34, 0],
    [0, -0.5, 0.05, -0.6],
    [0.2, -1, 0.34, 0],
    [0.5, -1, 0.3, 0],
  ],
  midrib: [
    [1, 0, 1, 0],
    [0.26, 0.42, 0.1, -0.25],
    [0, 1, 0.55, 0],
    [-0.26, 0.42, 0.1, -0.25],
    [-1, 0, 1, 0],
    [-0.26, -0.42, 0.1, -0.25],
    [0, -1, 0.55, 0],
    [0.26, -0.42, 0.1, -0.25],
  ],
  // one honed edge (+w), a thick flat back (-w)
  backed: [
    [1, 0, 1, 0],
    [0.1, 0.8, 0.2, 0],
    [-1, 1, 0.45, 0],
    [-1, -1, 0.45, 0],
    [0.1, -0.8, 0.2, 0],
  ],
  // a flat bar with eased corners (tangs, bars, staves)
  flat: [
    [1, 0.55, 0.6, 0],
    [0.8, 1, 0.5, 0],
    [-0.8, 1, 0.5, 0],
    [-1, 0.55, 0.6, 0],
    [-1, -0.55, 0.6, 0],
    [-0.8, -1, 0.5, 0],
    [0.8, -1, 0.5, 0],
    [1, -0.55, 0.6, 0],
  ],
};

export interface RibbonSpec extends PartColorSpec {
  /** samples along the path (a smooth curve is fitted through the points) */
  samples?: number;
  closed?: boolean;
  /** crown of the top face as a share of the thickness */
  crown?: number;
  /** straight segments through the points instead of a fitted curve */
  polyline?: boolean;
  paint?: (t: number) => THREE.Color | null;
}

/**
 * The sculptor wraps one bone's geometry builder. All positions are in that bone's space.
 */
export class GearSculptor {
  readonly rnd: () => number;
  constructor(readonly b: BoneGeometryBuilder, seed = 1) {
    this.rnd = mulberry(seed * 7919 + 13);
  }

  /** a tone of `hex` unique to the next piece (plates, scales, boards, straps each get their own) */
  tone(hex: string, amount = 0.035): string {
    return toneHex(hex, (this.rnd() - 0.5) * 2 * amount, (this.rnd() - 0.5) * 0.012);
  }

  // --- parametric surface -------------------------------------------------------------------------

  patch(nu: number, nv: number, fn: (u: number, v: number, out: THREE.Vector3) => void, spec: PatchSpec): void {
    const cols = nu + 1;
    const rows = nv + 1;
    const n = cols * rows;
    const P = new Float32Array(n * 3);
    const tmp = new THREE.Vector3();
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        fn(i / nu, j / nv, tmp);
        const k = (j * cols + i) * 3;
        P[k] = tmp.x;
        P[k + 1] = tmp.y;
        P[k + 2] = tmp.z;
      }
    }
    const closeU = Boolean(spec.closeU);
    const at = (i: number, j: number, out: THREE.Vector3) => {
      let ii = i;
      if (closeU) ii = ((i % nu) + nu) % nu;
      else ii = clamp(i, 0, nu);
      const jj = clamp(j, 0, nv);
      const k = (jj * cols + ii) * 3;
      return out.set(P[k], P[k + 1], P[k + 2]);
    };
    const N = new Float32Array(n * 3);
    const du = new THREE.Vector3();
    const dv = new THREE.Vector3();
    const a = new THREE.Vector3();
    const bb = new THREE.Vector3();
    const sign = spec.flip ? -1 : 1;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        at(i + 1, j, a);
        at(i - 1, j, bb);
        du.subVectors(a, bb);
        at(i, j + 1, a);
        at(i, j - 1, bb);
        dv.subVectors(a, bb);
        a.crossVectors(du, dv);
        if (a.lengthSq() < 1e-16) {
          // a pole or a pinched seam: borrow the neighbour row's normal
          at(i + 1, j + (j === 0 ? 1 : -1), a);
          at(i - 1, j + (j === 0 ? 1 : -1), bb);
          du.subVectors(a, bb);
          a.crossVectors(du, dv);
        }
        if (a.lengthSq() < 1e-16) {
          a.set(0, 1, 0);
        } else {
          a.normalize();
        }
        a.multiplyScalar(sign);
        const k = (j * cols + i) * 3;
        N[k] = a.x;
        N[k + 1] = a.y;
        N[k + 2] = a.z;
      }
    }

    const thick = spec.thickness ?? 0;
    const layers = thick > 0 ? 2 : 1;
    const pos: number[] = [];
    const nor: number[] = [];
    const bev: number[] = [];
    const tint: number[] = [];
    const crease: number[] = [];
    const idx: number[] = [];
    const hasPaint = Boolean(spec.paint) || Boolean(spec.innerColor);
    const hasCrease = Boolean(spec.crease);
    const ew = spec.edgeWidth ?? 0.07;
    const eb = spec.edgeBevel ?? 0.85;
    const base = col(spec.color);
    const inner = spec.innerColor ? col(spec.innerColor) : null;
    const p = new THREE.Vector3();

    const pushVert = (i: number, j: number, layer: number, nx: number, ny: number, nz: number) => {
      const k = (j * cols + i) * 3;
      const u = i / nu;
      const v = j / nv;
      const ox = layer === 0 ? 0 : -N[k] * thick;
      const oy = layer === 0 ? 0 : -N[k + 1] * thick;
      const oz = layer === 0 ? 0 : -N[k + 2] * thick;
      p.set(P[k] + ox, P[k + 1] + oy, P[k + 2] + oz);
      pos.push(p.x, p.y, p.z);
      nor.push(nx, ny, nz);
      let edge = 0;
      if (spec.bevel) edge = spec.bevel(u, v);
      else {
        const dEdge = Math.min(closeU ? 1 : Math.min(u, 1 - u), Math.min(v, 1 - v));
        edge = 0.12 + (eb - 0.12) * (1 - smoothstep(0, ew, dEdge));
      }
      bev.push(edge);
      if (hasPaint) {
        const c = layer === 1 && inner ? inner : spec.paint ? spec.paint(u, v, p) ?? base : base;
        tint.push(c.r, c.g, c.b);
      }
      if (hasCrease) crease.push(spec.crease!(u, v, p) + (layer === 1 ? -0.25 : 0));
      return pos.length / 3 - 1;
    };

    // faces
    const uCount = closeU ? nu : nu;
    for (let layer = 0; layer < layers; layer++) {
      const start = pos.length / 3;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const k = (j * cols + i) * 3;
          const s = layer === 0 ? 1 : -1;
          pushVert(i, j, layer, N[k] * s, N[k + 1] * s, N[k + 2] * s);
        }
      }
      for (let j = 0; j < nv; j++) {
        for (let i = 0; i < uCount; i++) {
          const a0 = start + j * cols + i;
          const b0 = a0 + 1;
          const c0 = a0 + cols + 1;
          const d0 = a0 + cols;
          const front = (layer === 0) !== Boolean(spec.flip);
          if (front) idx.push(a0, b0, c0, a0, c0, d0);
          else idx.push(a0, c0, b0, a0, d0, c0);
        }
      }
    }

    // walls round the open borders of a shell
    if (thick > 0) {
      const wall = (cells: [number, number][], outward: (i: number, j: number, out: THREE.Vector3) => void, rev: boolean) => {
        const start = pos.length / 3;
        const o = new THREE.Vector3();
        for (const [i, j] of cells) {
          outward(i, j, o);
          if (o.lengthSq() < 1e-10) {
            const k = (j * cols + i) * 3;
            o.set(N[k], N[k + 1], N[k + 2]);
            if (o.lengthSq() < 1e-10) o.set(0, 1, 0);
          }
          o.normalize();
          pushVert(i, j, 0, o.x, o.y, o.z);
          pushVert(i, j, 1, o.x, o.y, o.z);
        }
        for (let k = 0; k < cells.length - 1; k++) {
          const a0 = start + k * 2;
          const b0 = a0 + 1;
          const c0 = a0 + 3;
          const d0 = a0 + 2;
          const front = rev !== Boolean(spec.flip);
          if (front) idx.push(a0, b0, c0, a0, c0, d0);
          else idx.push(a0, c0, b0, a0, d0, c0);
        }
      };
      const rowCells = (j: number): [number, number][] => Array.from({ length: cols }, (_, i) => [i, j] as [number, number]);
      const colCells = (i: number): [number, number][] => Array.from({ length: rows }, (_, j) => [i, j] as [number, number]);
      wall(rowCells(0), (i, j, o) => { at(i, j, a); at(i, j + 1, bb); o.subVectors(a, bb); }, false);
      wall(rowCells(nv), (i, j, o) => { at(i, j, a); at(i, j - 1, bb); o.subVectors(a, bb); }, true);
      if (!closeU) {
        wall(colCells(0), (i, j, o) => { at(i, j, a); at(i + 1, j, bb); o.subVectors(a, bb); }, true);
        wall(colCells(nu), (i, j, o) => { at(i, j, a); at(i - 1, j, bb); o.subVectors(a, bb); }, false);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bev, 1));
    if (hasPaint) geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
    if (hasCrease) geo.setAttribute("aCrease", new THREE.Float32BufferAttribute(crease, 1));
    geo.setIndex(idx);
    this.b.addGeometry(geo, spec, true);
  }

  // --- blades -------------------------------------------------------------------------------------

  blade(spec: BladeSpec): void {
    const sec = SECTIONS[spec.section];
    const m = sec.length;
    const rings = spec.segs + 1;
    const pos: number[] = [];
    const nor: number[] = [];
    const bev: number[] = [];
    const crease: number[] = [];
    const tint: number[] = [];
    const idx: number[] = [];
    const eb = spec.edgeBevel ?? 1.0;
    const W = new THREE.Vector3();
    const T = new THREE.Vector3();
    const C = new THREE.Vector3();
    const base = col(spec.color);
    for (let r = 0; r < rings; r++) {
      const t = r / spec.segs;
      const f = spec.frame(t);
      C.set(f.c[0], f.c[1], f.c[2]);
      W.set(f.w[0], f.w[1], f.w[2]);
      T.set(f.th[0], f.th[1], f.th[2]);
      const hw = Math.max(1e-5, spec.halfWidth(t));
      const ht = Math.max(1e-5, spec.halfThick(t));
      for (let k = 0; k < m; k++) {
        const p0 = sec[k];
        const p1 = sec[(k + 1) % m];
        // facet normal in the section plane, from the true (scaled) edge
        const ex = (p1[0] - p0[0]) * hw;
        const ey = (p1[1] - p0[1]) * ht;
        const nl = Math.hypot(ex, ey) || 1;
        const nx = ey / nl;
        const ny = -ex / nl;
        for (const pt of [p0, p1]) {
          _va.copy(C).addScaledVector(W, pt[0] * hw).addScaledVector(T, pt[1] * ht);
          pos.push(_va.x, _va.y, _va.z);
          _vb.set(0, 0, 0).addScaledVector(W, nx).addScaledVector(T, ny).normalize();
          nor.push(_vb.x, _vb.y, _vb.z);
          bev.push(0.1 + pt[2] * eb + (spec.bevelAlong ? spec.bevelAlong(t) : 0));
          crease.push(pt[3] + (spec.creaseAlong ? spec.creaseAlong(t) : 0));
          const c = spec.paint ? spec.paint(t, pt[0]) ?? base : base;
          tint.push(c.r, c.g, c.b);
        }
      }
    }
    // The section is wound for a frame whose width x thickness axes point along the blade; when a caller's
    // frame is the other hand, turn the faces over so they always look outward.
    const f0 = spec.frame(0);
    const f1 = spec.frame(Math.min(1, 1 / spec.segs));
    W.set(f0.w[0], f0.w[1], f0.w[2]);
    T.set(f0.th[0], f0.th[1], f0.th[2]);
    C.set(f1.c[0] - f0.c[0], f1.c[1] - f0.c[1], f1.c[2] - f0.c[2]);
    const rightHanded = _va.crossVectors(W, T).dot(C) >= 0;
    for (let r = 0; r < rings - 1; r++) {
      for (let k = 0; k < m; k++) {
        const a0 = (r * m + k) * 2;
        const b0 = a0 + 1;
        const d0 = ((r + 1) * m + k) * 2;
        const c0 = d0 + 1;
        if (rightHanded) idx.push(a0, b0, c0, a0, c0, d0);
        else idx.push(a0, c0, b0, a0, d0, c0);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bev, 1));
    geo.setAttribute("aCrease", new THREE.Float32BufferAttribute(crease, 1));
    geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
    geo.setIndex(idx);
    this.b.addGeometry(geo, spec, true);
  }

  /** A straight blade along +Z from z0, the common case: edges up and down (±Y), flats to the sides (±X). */
  straightBlade(
    z0: number,
    length: number,
    halfWidth: (t: number) => number,
    halfThick: (t: number) => number,
    section: BladeSection,
    spec: PartColorSpec & {
      segs?: number;
      edgeBevel?: number;
      paint?: BladeSpec["paint"];
      bevelAlong?: BladeSpec["bevelAlong"];
      creaseAlong?: BladeSpec["creaseAlong"];
    }
  ): void {
    this.blade({
      ...spec,
      segs: spec.segs ?? 14,
      section,
      halfWidth,
      halfThick,
      frame: (t) => ({ c: [0, 0, z0 + length * t], w: [0, 1, 0], th: [-1, 0, 0] }),
    });
  }

  // --- straps, bands, cords -----------------------------------------------------------------------

  /**
   * A strap lying on a surface: `pts` run along its underside, `up` is the surface normal there.
   * The top face is crowned and its two edges are rubbed.
   */
  ribbon(pts: readonly V3[], up: V3 | ((t: number, p: THREE.Vector3) => V3), width: number, thick: number, spec: RibbonSpec): void {
    const samples = spec.polyline ? pts.length - 1 : spec.samples ?? Math.max(8, pts.length * 4);
    const curve = spec.polyline
      ? null
      : new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])), Boolean(spec.closed), "centripetal");
    const count = samples + 1;
    const crown = (spec.crown ?? 0.22) * thick;
    const pos: number[] = [];
    const nor: number[] = [];
    const bev: number[] = [];
    const tint: number[] = [];
    const idx: number[] = [];
    const P = new THREE.Vector3();
    const Tn = new THREE.Vector3();
    const U = new THREE.Vector3();
    const S = new THREE.Vector3();
    const base = col(spec.color);
    // ring layout (9 verts): bottom-left, bottom-right | right side lo, hi | top r-edge, r-in, l-in, l-edge | left side hi, lo
    const ringSize = 10;
    for (let i = 0; i < count; i++) {
      const t = i / samples;
      if (curve) {
        curve.getPoint(spec.closed ? t % 1 : t, P);
        curve.getTangent(spec.closed ? t % 1 : t, Tn);
      } else {
        const q = pts[i];
        P.set(q[0], q[1], q[2]);
        const qa = pts[Math.max(0, i - 1)];
        const qb = pts[Math.min(pts.length - 1, i + 1)];
        Tn.set(qb[0] - qa[0], qb[1] - qa[1], qb[2] - qa[2]).normalize();
      }
      const u = typeof up === "function" ? up(t, P) : up;
      U.set(u[0], u[1], u[2]);
      U.addScaledVector(Tn, -U.dot(Tn)).normalize();
      S.crossVectors(Tn, U).normalize();
      const hw = width / 2;
      const c = spec.paint ? spec.paint(t) ?? base : base;
      const put = (sx: number, uy: number, nx: number, ny: number, b: number) => {
        _va.copy(P).addScaledVector(S, sx).addScaledVector(U, uy);
        pos.push(_va.x, _va.y, _va.z);
        _vb.set(0, 0, 0).addScaledVector(S, nx).addScaledVector(U, ny).normalize();
        nor.push(_vb.x, _vb.y, _vb.z);
        bev.push(b);
        tint.push(c.r, c.g, c.b);
      };
      put(-hw, 0, 0, -1, 0.1); // 0 bottom
      put(hw, 0, 0, -1, 0.1); // 1
      put(hw, 0, 1, 0, 0.2); // 2 right side
      put(hw, thick, 1, 0, 0.75); // 3
      put(hw, thick, 0.35, 1, 0.9); // 4 top
      put(hw * 0.55, thick + crown, 0.1, 1, 0.14); // 5
      put(-hw * 0.55, thick + crown, -0.1, 1, 0.14); // 6
      put(-hw, thick, -0.35, 1, 0.9); // 7
      put(-hw, thick, -1, 0, 0.75); // 8 left side
      put(-hw, 0, -1, 0, 0.2); // 9
    }
    const quad = (a0: number, b0: number, c0: number, d0: number) => idx.push(a0, b0, c0, a0, c0, d0);
    for (let i = 0; i < count - 1; i++) {
      const r0 = i * ringSize;
      const r1 = (i + 1) * ringSize;
      quad(r0 + 1, r0 + 0, r1 + 0, r1 + 1); // bottom
      quad(r0 + 2, r1 + 2, r1 + 3, r0 + 3); // right
      quad(r0 + 4, r1 + 4, r1 + 5, r0 + 5); // top
      quad(r0 + 5, r1 + 5, r1 + 6, r0 + 6);
      quad(r0 + 6, r1 + 6, r1 + 7, r0 + 7);
      quad(r0 + 8, r1 + 8, r1 + 9, r0 + 9); // left
    }
    if (!spec.closed) {
      // end caps (flat fans)
      for (const end of [0, count - 1]) {
        const r0 = end * ringSize;
        const startV = pos.length / 3;
        const dir = end === 0 ? -1 : 1;
        // recompute tangent for the cap normal
        const ia = Math.max(0, end - 1);
        const ib = Math.min(count - 1, end + 1);
        _va.set(pos[ib * ringSize * 3] - pos[ia * ringSize * 3], pos[ib * ringSize * 3 + 1] - pos[ia * ringSize * 3 + 1], pos[ib * ringSize * 3 + 2] - pos[ia * ringSize * 3 + 2])
          .normalize()
          .multiplyScalar(dir);
        for (const k of [0, 1, 3, 5, 6, 7]) {
          const s = (r0 + k) * 3;
          pos.push(pos[s], pos[s + 1], pos[s + 2]);
          nor.push(_va.x, _va.y, _va.z);
          bev.push(0.5);
          const ts = (r0 + k) * 3;
          tint.push(tint[ts], tint[ts + 1], tint[ts + 2]);
        }
        for (let k = 1; k < 5; k++) {
          if (end === 0) idx.push(startV, startV + k + 1, startV + k);
          else idx.push(startV, startV + k, startV + k + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bev, 1));
    geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
    geo.setIndex(idx);
    this.b.addGeometry(geo, spec, true);
  }

  /** A round cord, rod or thong through points (smooth), with rounded ends. */
  cord(pts: readonly V3[], radius: number | ((t: number) => number), spec: PartColorSpec & { segs?: number; sides?: number; flattenZ?: number }): void {
    const rf = typeof radius === "number" ? () => radius : radius;
    this.b.addTube(pts as [number, number, number][], rf, spec.segs ?? Math.max(4, pts.length * 2), spec.sides ?? 5, spec);
  }

  /** A straight tapered rod between two points. */
  rod(a: V3, b: V3, r0: number, r1: number, spec: PartColorSpec & { sides?: number }): void {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    const geo = new THREE.CylinderGeometry(r1, r0, len, spec.sides ?? 8, 1, false);
    this.b.addGeometry(
      geo,
      { ...spec, pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: aimY([dx, dy, dz]) },
      true
    );
  }

  /** A domed rivet or stud standing on a surface. */
  rivet(p: V3, n: V3, r: number, spec: PartColorSpec & { height?: number }): void {
    const h = spec.height ?? r * 0.7;
    // a rivet head is a few millimetres across: six facets and a crown are all the eye can use
    const pts: [number, number][] = [
      [r * 1.02, 0],
      [r * 0.78, h * 0.72],
      [0, h],
    ];
    this.b.addLathe(pts, 6, { bevelBoost: 1.5, ...spec, pos: p, rot: aimY(n) });
  }

  /** A row of rivets along a path. */
  rivets(pts: readonly V3[], n: V3 | ((p: V3) => V3), r: number, spec: PartColorSpec & { height?: number }): void {
    for (const p of pts) this.rivet(p, typeof n === "function" ? n(p) : n, r, spec);
  }

  /** A ring (buckle loop, tie ring, link). `axis` is the hole's axis. */
  ring(p: V3, axis: V3, R: number, r: number, spec: PartColorSpec & { arc?: number; sides?: number; segs?: number }): void {
    const geo = new THREE.TorusGeometry(R, r, spec.sides ?? 5, spec.segs ?? 12, spec.arc ?? Math.PI * 2);
    this.b.addGeometry(geo, { bevelBoost: 1.2, ...spec, pos: p, rot: aimZ(axis) }, true);
  }

  /** An ellipsoid (pommels, knots, weights, padding rolls). */
  blob(p: V3, radii: V3, spec: PartColorSpec & { segs?: number }): void {
    const geo = new THREE.SphereGeometry(1, spec.segs ?? 10, Math.max(5, Math.round((spec.segs ?? 10) * 0.6)));
    this.b.addGeometry(geo, { ...spec, pos: p, scale: radii }, true);
  }

  /** A chamfered block (the builder's own), kept here so pieces read from one vocabulary. */
  box(w: number, h: number, d: number, bevel: number, spec: Parameters<BoneGeometryBuilder["addBlock"]>[4]): void {
    // one chamfer course is enough on fittings this small (108 triangles, not the builder's default 300)
    this.b.addBlock(w, h, d, bevel, { segs: 1, ...spec });
  }

  /** A plain slab for trims too small to show a chamfer (a strip's bound end, a tongue, a keyhole). */
  slab(w: number, h: number, d: number, spec: PartColorSpec): void {
    this.b.addGeometry(new THREE.BoxGeometry(w, h, d), spec, true);
  }

  lathe(pts: readonly [number, number][], segs: number, spec: Parameters<BoneGeometryBuilder["addLathe"]>[2]): void {
    this.b.addLathe(pts, segs, spec);
  }

  /** A small buckle: a D-shaped brass frame with its tongue, lying on a surface. */
  buckle(p: V3, n: V3, along: V3, size: number, spec: PartColorSpec): void {
    _va.set(n[0], n[1], n[2]).normalize();
    _vb.set(along[0], along[1], along[2]);
    _vb.addScaledVector(_va, -_vb.dot(_va)).normalize();
    _vc.crossVectors(_va, _vb).normalize();
    const N: V3 = [_va.x, _va.y, _va.z];
    const A: V3 = [_vb.x, _vb.y, _vb.z];
    const S: V3 = [_vc.x, _vc.y, _vc.z];
    const at = (a: number, s: number, h: number): V3 => [
      p[0] + A[0] * a + S[0] * s + N[0] * h,
      p[1] + A[1] * a + S[1] * s + N[1] * h,
      p[2] + A[2] * a + S[2] * s + N[2] * h,
    ];
    const r = size * 0.12;
    const hgt = r * 1.1;
    this.cord(
      [at(-size * 0.5, -size * 0.42, hgt), at(size * 0.1, -size * 0.5, hgt), at(size * 0.55, 0, hgt), at(size * 0.1, size * 0.5, hgt), at(-size * 0.5, size * 0.42, hgt)],
      r,
      { materialType: MAT_BRONZE, bevelBoost: 1.3, ...spec, segs: 14, sides: 5 }
    );
    this.rod(at(-size * 0.5, -size * 0.42, hgt), at(-size * 0.5, size * 0.42, hgt), r * 0.9, r * 0.9, { materialType: MAT_BRONZE, ...spec, sides: 5 });
    this.rod(at(-size * 0.5, 0, hgt * 1.3), at(size * 0.52, 0, hgt * 1.5), r * 0.7, r * 0.45, { materialType: MAT_BRONZE, ...spec, sides: 5 });
  }
}

// --- body contours the armour is fitted to ---------------------------------------------------------

export const TORSO_CORNER_R = 0.038;

/**
 * A point on the chest's rounded-rectangle contour pushed `offset` metres out, in chest-bone space.
 * s: 0 front centre, 0.25 left side (+X), 0.5 back centre, 0.75 right side.
 */
export function torsoPoint(s: number, y: number, offset: number, out: THREE.Vector3, halfExtentsFn: (y: number) => [number, number] = evalUpperTorsoHalfExtents): THREE.Vector3 {
  const [hw, hd] = halfExtentsFn(y);
  const [x, z, nx, nz] = sampleRoundedRectContour(s, hw, hd, TORSO_CORNER_R);
  return out.set(x + nx * offset, y, z + nz * offset);
}

export function torsoNormal(s: number, y: number, halfExtentsFn: (y: number) => [number, number] = evalUpperTorsoHalfExtents): V3 {
  const [hw, hd] = halfExtentsFn(y);
  const [, , nx, nz] = sampleRoundedRectContour(s, hw, hd, TORSO_CORNER_R);
  return [nx, 0, nz];
}

/** Lower torso (pelvis bone space): 0.344 x 0.156 x 0.186 block centred a little below the pivot. */
export function pelvisHalfExtents(): [number, number] {
  return [0.176, 0.097];
}

/** A rounded-rectangle limb section (arms, thighs, shins): point and outward normal at angle-like s. */
export function limbPoint(s: number, halfW: number, halfD: number, cornerR: number, offset: number): { x: number; z: number; nx: number; nz: number } {
  const [x, z, nx, nz] = sampleRoundedRectContour(s, halfW, halfD, cornerR);
  return { x: x + nx * offset, z: z + nz * offset, nx, nz };
}

/** Close a builder into the one geometry a bone mounts (the armoury shares it between wearers). */
export function finishGeometry(b: BoneGeometryBuilder, name: string): THREE.BufferGeometry {
  const tracked: THREE.BufferGeometry[] = [];
  const mesh = b.buildMesh(name, new THREE.MeshBasicMaterial(), tracked);
  const geo = mesh.geometry;
  (mesh.material as THREE.Material).dispose();
  const nAttr = geo.getAttribute("normal");
  if (nAttr) {
    for (let i = 0; i < nAttr.count; i++) {
      const nx = nAttr.getX(i);
      const ny = nAttr.getY(i);
      const nz = nAttr.getZ(i);
      const l2 = nx * nx + ny * ny + nz * nz;
      if (!Number.isFinite(l2) || l2 < 1e-8) {
        nAttr.setXYZ(i, 0, 1, 0);
      }
    }
    nAttr.needsUpdate = true;
  }
  geo.computeBoundingBox();
  return geo;
}

/** Profile of a shaft turned by hand: never a ruled cylinder. Returns lathe points along +Y from y0 to y1. */
export function shaftProfile(y0: number, y1: number, radius: number, seed: number, steps = 10, swell = 0.06): [number, number][] {
  const pts: [number, number][] = [[0, y0]];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = radius * (1 + (vnoise(t * 4.3, seed * 1.7, seed) - 0.5) * swell * 2);
    pts.push([r, lerp(y0, y1, t)]);
  }
  pts.push([0, y1]);
  return pts;
}
