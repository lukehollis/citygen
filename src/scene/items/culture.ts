// Inventory items: the catalog's "culture" category (honours, the household shrine, lamps, music, games,
// the theatre, a toy and a relic). See ./itemKit for the conventions every item follows.
import * as THREE from "three";
import type { PartColorSpec } from "../romanCharacterRig";
import {
  aimY,
  clamp,
  col,
  ITEM_PAL,
  LAID_X,
  LAID_Z,
  leaf,
  lerp,
  MAT_BRONZE,
  MAT_EARTH,
  MAT_GLASS,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_PAINT,
  MAT_SKIN_CLAY,
  MAT_TEXTILE,
  MAT_WOOD_Z,
  mixHex,
  orb,
  PAL,
  ringNoise,
  smoothstep,
  toneHex,
  turned,
  vnoise,
  type GearSculptor,
  type ItemSet,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;

// colours the two palettes have no word for: all dulled and related to their neighbours
const CUL = {
  /** oak leaves a season old: yellower and browner than bay */
  oakLeaf: ["#84875a", "#74784c", "#959062", "#686b45", "#a39766"],
  bay: [ITEM_PAL.leaf, ITEM_PAL.leafDark, ITEM_PAL.olive, "#6b7d57", ITEM_PAL.herb],
  /** a small flame: dull yellow, paler at its heart, brown where it leaves the wick */
  flame: "#d4b872",
  flameCore: "#f3ead0",
  flameFoot: "#a8743a",
  ember: "#b86a34",
  emberDeep: "#8a3a26",
  ash: "#8d8780",
  horn: "#d3ba84",
  hornGlow: "#ead9a4",
  hornDark: "#9a7848",
  tortoise: "#9a6a36",
  tortoiseDark: "#3c2619",
  cane: "#a7a572",
  caneDark: "#837d50",
  caneGreen: "#8a9560",
  boneAged: "#d5c49c",
  carnelian: "#a4442f",
  carnelianBright: "#c9694a",
  obsidian: "#2a2a30",
  obsidianGlint: "#5a5f6c",
  giallo: "#c8b184",
  bardiglio: "#aeb0ae",
  flesh: "#e2cfae",
  hairPaint: "#4b3427",
  /** old gold over a whole surface: dull, with a brighter rim (never a yellow sheet) */
  oldGold: "#a38b58",
  oldGoldB: "#c2aa72",
  silverOld: "#9b9a92",
  silverBright: "#c3c2b8",
  wax: "#bba57c",
  lampRed: "#7e4f40",
  lampClay: "#a98a76",
  lampDark: "#583329",
} as const;

// --- helpers ------------------------------------------------------------------------------------------

/** One span of a curve through p1 and p2 that never passes outside them (the kit's own, which it keeps to itself). */
function span(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const minmod = (a: number, b: number): number => (a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b);
  const m1 = minmod(p1 - p0, p2 - p1);
  const m2 = minmod(p2 - p1, p3 - p2);
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2;
}

/** A value along a row of n numbers at fractional index f: straight, or a curve that never overshoots. */
function along(get: (i: number) => number, n: number, f: number, smooth: boolean): number {
  const i = Math.min(n - 2, Math.max(0, Math.floor(f)));
  const t = f - i;
  const b = get(i);
  const c = get(i + 1);
  if (!smooth) return lerp(b, c, t);
  const a = i === 0 ? 2 * b - c : get(i - 1);
  const d = i === n - 2 ? 2 * c - b : get(i + 2);
  return span(a, b, c, d, t);
}

/** The angle folded to -pi..pi, so 0 is the side that faces +Z. */
function wrap(th: number): number {
  return Math.atan2(Math.sin(th), Math.cos(th));
}

/** A bell: 1 at x = c, falling off over width w. */
function bell(x: number, c: number, w: number): number {
  const d = (x - c) / w;
  return Math.exp(-d * d);
}

interface Place {
  /** a point of the piece's own space on the table */
  p: (x: number, y: number, z: number) => V3;
  /** a direction */
  d: (x: number, y: number, z: number) => V3;
  pos: V3;
  rot: V3;
}

/** Where a tilted or turned assembly stands: every part of it is given through this one placement. */
function placed(pos: V3, rot: V3): Place {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], "XYZ"));
  const t = new THREE.Vector3();
  return {
    pos,
    rot,
    p: (x, y, z) => {
      t.set(x, y, z).applyMatrix4(m);
      return [t.x + pos[0], t.y + pos[1], t.z + pos[2]];
    },
    d: (x, y, z) => {
      t.set(x, y, z).applyMatrix4(m);
      return [t.x, t.y, t.z];
    },
  };
}

interface RevolvedSpec extends PartColorSpec {
  segs?: number;
  rows?: number;
  smooth?: boolean;
  /** metres along the surface's own normal (so it works on a dish's floor as well as on a wall) */
  bump?: (v: number, th: number, r: number, y: number) => number;
  paint?: (v: number, th: number, r: number, y: number) => THREE.Color | null;
  crease?: (v: number, th: number, r: number, y: number) => number;
  /** polish on top of the automatic rubbed ridges */
  rub?: (v: number, th: number, r: number, y: number) => number;
}

/**
 * A surface of revolution whose profile may turn back over a rim and run down the inside, so a dish or a
 * lamp is one skin with a real inside; relief stands along the surface normal. Ridges are rubbed and
 * recesses hold oxide, as on the kit's `turned`.
 */
function revolved(g: GearSculptor, profile: readonly (readonly [number, number])[], spec: RevolvedSpec): void {
  const n = profile.length;
  const segs = spec.segs ?? 24;
  const rows = spec.rows ?? (n - 1) * 3;
  const smooth = spec.smooth ?? true;
  const at = (v: number): [number, number] => {
    const f = clamp(v, 0, 1) * (n - 1);
    return [Math.max(0, along((i) => profile[i][0], n, f, smooth)), along((i) => profile[i][1], n, f, smooth)];
  };
  const h = 0.5 / rows;
  // the profile's own normal, and how sharply it turns there (+ a ridge, - a recess)
  const frame = (v: number): [number, number, number, number, number] => {
    const [r0, y0] = at(v - h);
    const [r1, y1] = at(v);
    const [r2, y2] = at(v + h);
    const l = Math.hypot(r2 - r0, y2 - y0) || 1e-6;
    const nr = (y2 - y0) / l;
    const ny = -(r2 - r0) / l;
    const turn = ((r1 - (r0 + r2) / 2) * nr + (y1 - (y0 + y2) / 2) * ny) / (l * 0.5);
    return [r1, y1, nr, ny, turn];
  };
  g.patch(
    segs,
    rows,
    (u, v, out) => {
      const th = u * TAU;
      const [r, y, nr, ny] = frame(v);
      const b = spec.bump && r > 1e-5 ? spec.bump(v, th, r, y) : 0;
      const R = Math.max(0, r + nr * b);
      out.set(Math.sin(th) * R, y + ny * b, Math.cos(th) * R);
    },
    {
      ...spec,
      closeU: true,
      paint: spec.paint
        ? (u, v) => {
            const [r, y] = at(v);
            return spec.paint!(v, u * TAU, r, y);
          }
        : undefined,
      bevel: (u, v) => {
        const [r, y, , , turn] = frame(v);
        return clamp(0.12 + Math.max(0, turn) * 2.4 + (spec.rub ? spec.rub(v, u * TAU, r, y) : 0), 0.08, 1);
      },
      crease: (u, v) => {
        const [r, y, , , turn] = frame(v);
        return -clamp(Math.max(0, -turn) * 2, 0, 0.7) + (spec.crease ? spec.crease(v, u * TAU, r, y) : 0);
      },
    }
  );
}

interface HullRow {
  y: number;
  /** half-width along x and half-depth along z of the section at this height */
  a: number;
  b: number;
  x?: number;
  z?: number;
}

interface HullSpec extends PartColorSpec {
  nu?: number;
  /** samples between one row and the next (default 3) */
  sub?: number;
  /** the section's squareness: 2 an ellipse, 4 a box with round corners */
  n?: number;
  smooth?: boolean;
  /** only this span of angle (an open shell: a veil, a hood); give it `thickness` */
  arc?: readonly [number, number];
  thickness?: number;
  innerColor?: string;
  /** metres outward at angle theta (0 faces +Z) and height fraction v */
  bump?: (th: number, v: number, y: number) => number;
  paint?: (th: number, v: number, p: THREE.Vector3) => THREE.Color | null;
  crease?: (th: number, v: number, p: THREE.Vector3) => number;
  rub?: (th: number, v: number, y: number) => number;
}

/**
 * A closed body lofted through sections stacked up +Y (a box, a torso, a bust, a bar), capped flat at
 * both ends. Each section is an ellipse or a round-cornered box; its corners and its cap edges are rubbed.
 */
function hull(g: GearSculptor, rowsIn: readonly HullRow[], spec: HullSpec): void {
  const open = Boolean(spec.arc);
  const rows: HullRow[] = open ? [...rowsIn] : [{ ...rowsIn[0], a: 1e-4, b: 1e-4 }, ...rowsIn, { ...rowsIn[rowsIn.length - 1], a: 1e-4, b: 1e-4 }];
  const m = rows.length;
  const nu = spec.nu ?? 20;
  const nv = (m - 1) * (spec.sub ?? 3);
  const smooth = spec.smooth ?? true;
  const e = 2 / (spec.n ?? 2);
  const th0 = spec.arc?.[0] ?? 0;
  const th1 = spec.arc?.[1] ?? TAU;
  const row = (v: number): [number, number, number, number, number] => {
    const f = clamp(v, 0, 1) * (m - 1);
    return [
      along((i) => rows[i].y, m, f, smooth),
      Math.max(0, along((i) => rows[i].a, m, f, smooth)),
      Math.max(0, along((i) => rows[i].b, m, f, smooth)),
      along((i) => rows[i].x ?? 0, m, f, smooth),
      along((i) => rows[i].z ?? 0, m, f, smooth),
    ];
  };
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const th = lerp(th0, th1, u);
      const [y, a, b, x0, z0] = row(v);
      const s = Math.sin(th);
      const c = Math.cos(th);
      const bm = spec.bump ? spec.bump(th, v, y) : 0;
      out.set(x0 + Math.sign(s) * Math.pow(Math.abs(s), e) * a + s * bm, y, z0 + Math.sign(c) * Math.pow(Math.abs(c), e) * b + c * bm);
    },
    {
      ...spec,
      closeU: !open,
      paint: spec.paint ? (u, v, p) => spec.paint!(lerp(th0, th1, u), v, p) : undefined,
      crease: spec.crease ? (u, v, p) => spec.crease!(lerp(th0, th1, u), v, p) : undefined,
      bevel: (u, v) => {
        const th = lerp(th0, th1, u);
        const corner = e < 0.9 ? Math.pow(Math.abs(Math.sin(2 * th)), 3) : 0;
        const f = v * (m - 1);
        const edge = open ? 1 - smoothstep(0, 0.06, Math.min(u, 1 - u, v, 1 - v)) : Math.max(0, 1 - Math.abs(f - 1) * 1.6, 1 - Math.abs(f - (m - 2)) * 1.6);
        return clamp(0.14 + corner * 0.5 + edge * 0.55 + (spec.rub ? spec.rub(th, v, row(v)[0]) : 0), 0.08, 1);
      },
    }
  );
}

interface PiercedSpec extends PartColorSpec {
  thickness: number;
  /** the colour of the back and of every cut edge */
  inner: string;
  /** true where the sheet is cut away (asked at the middle of each cell of the mesh) */
  hole: (u: number, v: number) => boolean;
  paint?: (u: number, v: number, p: THREE.Vector3) => THREE.Color;
  crease?: (u: number, v: number) => number;
  rub?: (u: number, v: number) => number;
}

/**
 * A curved sheet with real openings cut through it (a mask's eyes and mouth): a front, a back a wall's
 * thickness behind it, and a cut edge round every opening and round the sheet, so it is whole from both
 * sides and what lies behind shows through. The kit's `patch` cannot leave cells out.
 */
function pierced(g: GearSculptor, nu: number, nv: number, fn: (u: number, v: number, out: THREE.Vector3) => void, spec: PiercedSpec): void {
  const cols = nu + 1;
  const rows = nv + 1;
  const n = cols * rows;
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      fn(i / nu, j / nv, a);
      P.set([a.x, a.y, a.z], (j * cols + i) * 3);
    }
  }
  const get = (i: number, j: number, out: THREE.Vector3): THREE.Vector3 => {
    const k = (clamp(j, 0, nv) * cols + clamp(i, 0, nu)) * 3;
    return out.set(P[k], P[k + 1], P[k + 2]);
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      du.subVectors(get(i + 1, j, a), get(i - 1, j, b));
      dv.subVectors(get(i, j + 1, a), get(i, j - 1, b));
      a.crossVectors(du, dv);
      if (a.lengthSq() < 1e-16) a.set(0, 0, 1);
      a.normalize();
      N.set([a.x, a.y, a.z], (j * cols + i) * 3);
    }
  }
  const open: boolean[] = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) open.push(spec.hole((i + 0.5) / nu, (j + 0.5) / nv));
  const gone = (i: number, j: number): boolean => i < 0 || j < 0 || i >= nu || j >= nv || open[j * nu + i];
  const pos: number[] = [];
  const nor: number[] = [];
  const bev: number[] = [];
  const tint: number[] = [];
  const crease: number[] = [];
  const idx: number[] = [];
  const base = col(spec.color);
  const inner = col(spec.inner);
  const p = new THREE.Vector3();
  for (let layer = 0; layer < 2; layer++) {
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = (j * cols + i) * 3;
        const s = layer === 0 ? 1 : -1;
        p.set(P[k] - (layer ? N[k] * spec.thickness : 0), P[k + 1] - (layer ? N[k + 1] * spec.thickness : 0), P[k + 2] - (layer ? N[k + 2] * spec.thickness : 0));
        pos.push(p.x, p.y, p.z);
        nor.push(N[k] * s, N[k + 1] * s, N[k + 2] * s);
        const u = i / nu;
        const v = j / nv;
        // a vertex on the lip of an opening, or on the sheet's own edge, is rubbed
        const rim = gone(i - 1, j - 1) || gone(i, j - 1) || gone(i - 1, j) || gone(i, j);
        bev.push(layer ? 0.12 : clamp(0.14 + (rim ? 0.55 : 0) + (spec.rub ? spec.rub(u, v) : 0), 0.08, 1));
        const c = layer ? inner : spec.paint ? spec.paint(u, v, p) : base;
        tint.push(c.r, c.g, c.b);
        crease.push(layer ? -0.3 : spec.crease ? spec.crease(u, v) : 0);
      }
    }
  }
  const wall = (p0: number, q0: number): void => {
    // the cut edge between front vertices p0 -> q0 (in the cell's own turn) and the two behind them
    get(q0 % cols, Math.floor(q0 / cols), a).sub(get(p0 % cols, Math.floor(p0 / cols), b));
    b.set(N[p0 * 3] + N[q0 * 3], N[p0 * 3 + 1] + N[q0 * 3 + 1], N[p0 * 3 + 2] + N[q0 * 3 + 2]);
    a.cross(b).normalize();
    const s = pos.length / 3;
    for (const k of [p0, q0, p0 + n, q0 + n]) {
      pos.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
      nor.push(a.x, a.y, a.z);
      bev.push(k < n ? 0.75 : 0.15);
      tint.push(inner.r, inner.g, inner.b);
      crease.push(k < n ? 0.1 : -0.3);
    }
    idx.push(s + 1, s, s + 2, s + 1, s + 2, s + 3);
  };
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      if (open[j * nu + i]) continue;
      const a0 = j * cols + i;
      const b0 = a0 + 1;
      const c0 = a0 + cols + 1;
      const d0 = a0 + cols;
      idx.push(a0, b0, c0, a0, c0, d0, a0 + n, c0 + n, b0 + n, a0 + n, d0 + n, c0 + n);
      if (gone(i, j - 1)) wall(a0, b0);
      if (gone(i + 1, j)) wall(b0, c0);
      if (gone(i, j + 1)) wall(c0, d0);
      if (gone(i - 1, j)) wall(d0, a0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bev, 1));
  geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
  geo.setAttribute("aCrease", new THREE.Float32BufferAttribute(crease, 1));
  geo.setIndex(idx);
  g.b.addGeometry(geo, spec, true);
}

/**
 * A chain along a path: oval links of drawn wire, each turned a quarter from the last and reaching into
 * its neighbours. `pitch` is the spacing of the links, `w` a link's half-width, `wire` its radius.
 */
function chain(g: GearSculptor, pts: readonly V3[], pitch: number, w: number, wire: number, spec: PartColorSpec): void {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])),
    false,
    "centripetal"
  );
  const len = curve.getLength();
  const n = Math.max(2, Math.round(len / pitch));
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const L = len / n / 2 + wire * 1.1;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    curve.getPointAt(t, P);
    curve.getTangentAt(t, T);
    A.set(0.31, 0.22, 0.93).cross(T).normalize();
    B.crossVectors(T, A);
    const S = i % 2 ? A : B;
    const loop: V3[] = [];
    for (let k = 0; k <= 8; k++) {
      const a = (k / 8) * TAU;
      const ct = Math.cos(a) * L;
      const cs = Math.sin(a) * w;
      loop.push([P.x + T.x * ct + S.x * cs, P.y + T.y * ct + S.y * cs, P.z + T.z * ct + S.z * cs]);
    }
    g.cord(loop, wire, { plumMask: 0.15, bevelBoost: 1.3, ...spec, color: g.tone(spec.color, 0.035), segs: 8, sides: 4 });
  }
}

/** A small flame as a painter puts it in: a leaf of dull yellow, pale at its heart, bent by the draught. */
function flame(g: GearSculptor, p: V3, h: number, lean: V3 = [0.14, 0, 0.1]): void {
  const F = col(CUL.flame);
  const C = col(CUL.flameCore);
  const D = col(CUL.flameFoot);
  turned(
    g,
    [
      [0, 0],
      [h * 0.17, h * 0.05],
      [h * 0.235, h * 0.2],
      [h * 0.2, h * 0.4],
      [h * 0.11, h * 0.64],
      [h * 0.035, h * 0.88],
      [0, h],
    ],
    {
      color: CUL.flame,
      materialType: MAT_GLASS,
      segs: 8,
      rows: 12,
      wobble: 0,
      oval: [1, 0.8],
      pos: p,
      rot: lean,
      plumMask: 0.05,
      paint: (v) => F.clone().lerp(D, 1 - smoothstep(0, 0.22, v)).lerp(C, bell(v, 0.3, 0.3) * 0.9),
    }
  );
}

/** An oak leaf: four round lobes a side on a short stalk, a pale midrib, its edges a little dry. */
function oakLeaf(g: GearSculptor, root: V3, dir: V3, face: V3, len: number, width: number, color: string, curl = 0.1): void {
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  const f = new THREE.Vector3(face[0], face[1], face[2]);
  f.addScaledVector(d, -f.dot(d)).normalize();
  const w = new THREE.Vector3().crossVectors(d, f).normalize();
  const C = col(color);
  const RIB = col(toneHex(color, 0.1, 0.01));
  const DRY = col(toneHex(color, -0.02, -0.03, 0.05));
  g.blade({
    color,
    materialType: MAT_HAIR,
    segs: 18,
    section: "diamond",
    frame: (t) => ({
      c: [root[0] + d.x * len * t + f.x * len * curl * t * t, root[1] + d.y * len * t + f.y * len * curl * t * t, root[2] + d.z * len * t + f.z * len * curl * t * t],
      w: [w.x, w.y, w.z],
      th: [f.x, f.y, f.z],
    }),
    halfWidth: (t) => {
      if (t < 0.1) return width * 0.05;
      const env = Math.pow(Math.max(0, Math.sin(Math.PI * clamp((t - 0.1) * 0.98 + 0.1, 0, 1))), 0.55);
      const lobe = 0.72 + 0.28 * Math.cos((t - 0.1) * TAU * 4.4 + Math.PI);
      return Math.max(0.0008, (width / 2) * env * lobe);
    },
    halfThick: (t) => lerp(width * 0.07, width * 0.025, t),
    plumMask: 0.12,
    edgeBevel: 0.3,
    paint: (t, ww) => C.clone().lerp(RIB, (1 - Math.abs(ww)) * 0.55).lerp(DRY, Math.abs(ww) * smoothstep(0.4, 1, t) * 0.6),
  });
}

/** An acorn on its stalk: the scaly cup of bronze, the nut gilded. */
function acorn(g: GearSculptor, p: V3, dir: V3, s: number): void {
  const rot = aimY(dir);
  const sc = (pts: readonly (readonly [number, number])[]): [number, number][] => pts.map(([r, y]) => [r * s, y * s]);
  turned(
    g,
    sc([
      [0.003, 0],
      [0.011, 0.003],
      [0.0145, 0.011],
      [0.015, 0.018],
      [0.0125, 0.0195],
    ]),
    { color: g.tone(PAL.bronzeDark, 0.03), topColor: PAL.bronze, materialType: MAT_BRONZE, segs: 10, rows: 6, wobble: 0.03, pos: p, rot, plumMask: 0.15, relief: (v, th) => 0.0014 * s * Math.sin(th * 5 + v * 9) * Math.sin(v * 12) }
  );
  turned(
    g,
    sc([
      [0.0118, 0.016],
      [0.0128, 0.026],
      [0.011, 0.038],
      [0.0055, 0.046],
      [0.0016, 0.05],
      [0, 0.0505],
    ]),
    { color: g.tone(PAL.gilt, 0.03), topColor: PAL.giltBright, bottomColor: PAL.brass, materialType: MAT_BRONZE, segs: 10, rows: 8, wobble: 0.01, pos: p, rot, plumMask: 0.1, bevelBoost: 1.4 }
  );
}

/** Beads strung on a cord round a closed path, each its own tone; every `mark`-th is a larger marker bead. */
function beadLoop(g: GearSculptor, at: (t: number) => V3, count: number, r: number, color: string, mark: number, markColor: string): void {
  const path: V3[] = [];
  for (let i = 0; i <= 48; i++) {
    const p = at(i / 48);
    path.push([p[0], r * 0.95, p[2]]);
  }
  g.cord(path, r * 0.24, { color: PAL.hempDark, materialType: MAT_HAIR, segs: 96, sides: 4, plumMask: 0.2 });
  for (let i = 0; i < count; i++) {
    const big = i % mark === 0;
    const rr = big ? r * 1.38 : r * (0.92 + 0.16 * g.rnd());
    const p = at((i + 0.5) / count);
    const c = big ? g.tone(markColor, 0.03) : g.tone(color, 0.05);
    g.blob([p[0], rr, p[2]], [rr, rr * 0.92, rr], { color: c, topColor: toneHex(c, 0.1), bottomColor: toneHex(c, -0.08), materialType: big ? MAT_GLASS : MAT_ORGANIC, plumMask: 0.15, segs: 10, bevelBoost: 2.2 });
  }
}

/** A cabochon in its collet: a domed stone held by a rubbed gold rim. */
function cabochon(g: GearSculptor, p: V3, r: number, color: string, bright: string): void {
  g.ring([p[0], p[1] + r * 0.18, p[2]], [0, 1, 0], r * 1.12, r * 0.26, { color: g.tone(PAL.gilt, 0.03), topColor: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 12, bevelBoost: 1.6 });
  const C = col(color);
  const B = col(bright);
  orb(g, [p[0], p[1] + r * 0.15, p[2]], [r, r * 0.72, r], {
    color,
    materialType: MAT_GLASS,
    nu: 10,
    nv: 7,
    plumMask: 0.1,
    // the stone's own light: a pale window on the side the lamp is
    paint: (th, ph) => C.clone().lerp(B, bell(wrap(th + 0.9), 0, 0.7) * smoothstep(0.55, 0.85, ph) * 0.85),
  });
}

export const ITEMS: ItemSet = {
  // The triumphator's crown: two boughs of bay bound at the nape with a crimson fillet whose ends hang,
  // the leaves in pairs laid one over the next, the tips almost meeting at the brow.
  laurel_wreath: {
    view: { yaw: 0, pitch: 1.02 },
    build: (g) => {
      const R = 0.168;
      const ZC = -0.05;
      for (const k of [-1, 1] as const) {
        const stem: V3[] = [];
        for (let i = 0; i <= 18; i++) {
          const a = k * lerp(-0.14, Math.PI - 0.1, i / 18);
          stem.push([Math.sin(a) * R, 0.014 + 0.004 * Math.sin(i * 1.3), ZC + Math.cos(a) * R]);
        }
        g.cord(stem, (t) => lerp(0.0085, 0.0032, t), { color: g.tone(PAL.oak, 0.03), topColor: PAL.ash, materialType: MAT_ORGANIC, segs: 44, sides: 5, plumMask: 0.25 });
        const N = 13;
        for (let i = 0; i < N; i++) {
          const f = i / (N - 1);
          const a = k * lerp(0.2, Math.PI - 0.14, f);
          const O: V3 = [Math.sin(a), 0, Math.cos(a)];
          const T: V3 = [k * Math.cos(a), 0, -k * Math.sin(a)];
          const S: V3 = [O[0] * R, 0.02, ZC + O[2] * R];
          const size = lerp(1, 0.7, f * f);
          // a pair of leaves either side of the stem, and one laid over them
          for (const [side, lift, spread] of [
            [1, 0.2, 0.62],
            [-1, 0.26, 0.55],
            [0, 0.5, 0],
          ] as const) {
            const sp = spread + (g.rnd() - 0.5) * 0.18;
            const c = Math.cos(sp);
            const s = Math.sin(sp) * side;
            const dir: V3 = [T[0] * c + O[0] * s, lift + (g.rnd() - 0.5) * 0.1, T[2] * c + O[2] * s];
            const face: V3 = [O[0] * side * 0.55, 1, O[2] * side * 0.55];
            const hue = CUL.bay[Math.floor(g.rnd() * CUL.bay.length)];
            leaf(g, [S[0] + O[0] * side * 0.006, S[1] + (side === 0 ? 0.01 : 0), S[2] + O[2] * side * 0.006], dir, face, 0.098 * size * (0.9 + 0.2 * g.rnd()), 0.035 * size, g.tone(hue, 0.03), { curl: side === 0 ? -0.14 : 0.06, thick: 0.004 });
          }
          // bay berries, gilded for the triumph, in twos where a pair of leaves springs
          if (i % 3 === 1) {
            for (const q of [0, 1]) {
              g.blob([S[0] + O[0] * (0.016 + q * 0.012) + T[0] * q * 0.012, 0.03 - q * 0.006, S[2] + O[2] * (0.016 + q * 0.012) + T[2] * q * 0.012], [0.0085, 0.0085, 0.0085], { color: g.tone(PAL.gilt, 0.03), topColor: PAL.giltBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, plumMask: 0.1, segs: 7, bevelBoost: 2 });
            }
          }
        }
      }
      // the fillet: four turns round the crossed stems, a knot, and its two ends lying where they fell
      const zb = ZC + R;
      const MAD = col(PAL.madder);
      const MAD_D = col(PAL.madderDark);
      const MAD_B = col(PAL.madderBright);
      for (let j = 0; j < 4; j++) {
        g.ring([lerp(-0.024, 0.024, j / 3), 0.016, zb + 0.001], [1, 0, (j - 1.5) * 0.12], 0.0155, 0.0048, { color: g.tone(PAL.madder, 0.035), topColor: PAL.madderBright, materialType: MAT_TEXTILE, plumMask: 0.2, sides: 5, segs: 10 });
      }
      g.blob([0, 0.031, zb + 0.01], [0.019, 0.012, 0.015], { color: PAL.madder, topColor: PAL.madderBright, bottomColor: PAL.madderDark, materialType: MAT_TEXTILE, plumMask: 0.2, segs: 8 });
      for (const s of [-1, 1] as const) {
        const tail: V3[] = [
          [s * 0.008, 0.028, zb + 0.016],
          [s * 0.024, 0.021, zb + 0.042],
          [s * 0.052, 0.008, zb + 0.076],
          [s * 0.044, 0.004, zb + 0.114],
          [s * 0.07, 0.004, zb + 0.148],
        ];
        g.ribbon(tail, (t) => [s * 0.55 * Math.sin(t * 6.5), 1, 0], 0.026, 0.0034, {
          color: PAL.madder,
          materialType: MAT_TEXTILE,
          plumMask: 0.2,
          samples: 22,
          // silk catches the light on each turn of its fall and is dark in the fold after it
          paint: (t) => MAD.clone().lerp(MAD_D, 0.5 + 0.5 * Math.sin(t * 13 + 1)).lerp(MAD_B, smoothstep(0.6, 1, Math.sin(t * 13 - 0.6)) * 0.6),
        });
        // each end is cut to a swallow-tail
        for (const q of [-1, 1] as const) {
          leaf(g, [s * 0.068, 0.0052, zb + 0.144], [s * 0.45 + q * 0.42, 0, 1], [0, 1, 0], 0.036, 0.017, g.tone(PAL.madder, 0.03), { mat: MAT_TEXTILE, curl: 0, thick: 0.003, tip: PAL.madderBright });
        }
      }
    },
  },

  // The corona civica: oak leaves and their acorns bound on a hoop of twigs, for a citizen's life saved.
  civic_oak_crown: {
    view: { yaw: 0.4, pitch: 0.82 },
    build: (g) => {
      const R = 0.176;
      // the hoop: two oak twigs wound round each other
      for (const ph of [0, Math.PI]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * TAU;
          const rr = R + 0.007 * Math.cos(a * 9 + ph);
          pts.push([Math.sin(a) * rr, 0.02 + 0.007 * Math.sin(a * 9 + ph), Math.cos(a) * rr]);
        }
        g.cord(pts, 0.0075, { color: g.tone(PAL.oak, 0.04), topColor: PAL.ash, bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, segs: 80, sides: 5, plumMask: 0.25 });
      }
      const N = 15;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU + (g.rnd() - 0.5) * 0.1;
        const O: V3 = [Math.sin(a), 0, Math.cos(a)];
        const T: V3 = [Math.cos(a), 0, -Math.sin(a)];
        const S: V3 = [O[0] * R, 0.026, O[2] * R];
        // a spray of three broad leaves, all sweeping the same way round the hoop
        for (const [side, lift, spread] of [
          [1, 0.2, 0.86],
          [-1, 0.3, 0.72],
          [0, 0.62, 0.05],
        ] as const) {
          const sp = spread + (g.rnd() - 0.5) * 0.25;
          const c = Math.cos(sp);
          const s = Math.sin(sp) * (side === 0 ? 1 : side);
          const dir: V3 = [T[0] * c + O[0] * s, lift + (g.rnd() - 0.5) * 0.14, T[2] * c + O[2] * s];
          const face: V3 = [O[0] * side * 0.5, 1, O[2] * side * 0.5];
          const hue = CUL.oakLeaf[Math.floor(g.rnd() * CUL.oakLeaf.length)];
          oakLeaf(g, [S[0] + O[0] * side * 0.008, S[1] + (side === 0 ? 0.012 : 0), S[2] + O[2] * side * 0.008], dir, face, 0.112 * (0.88 + 0.24 * g.rnd()), 0.062, g.tone(hue, 0.03), side === 0 ? -0.16 : 0.08);
        }
        // acorns in pairs on every other spray, standing out of the leaves
        if (i % 2 === 0) {
          for (const q of [-1, 1] as const) {
            const base: V3 = [S[0] + O[0] * 0.012 * q + T[0] * 0.02, 0.034, S[2] + O[2] * 0.012 * q + T[2] * 0.02];
            const dir: V3 = [O[0] * q * 0.7 + T[0] * 0.35, 0.75, O[2] * q * 0.7 + T[2] * 0.35];
            g.rod([S[0], 0.026, S[2]], base, 0.0028, 0.0028, { color: PAL.oakDark, materialType: MAT_ORGANIC, sides: 4, plumMask: 0.2 });
            acorn(g, base, dir, 1.12);
          }
        }
      }
      // where the twigs' ends meet they are whipped with a hide thong
      for (let j = 0; j < 4; j++) {
        const a = Math.PI + (j - 1.5) * 0.055;
        g.ring([Math.sin(a) * R, 0.021, Math.cos(a) * R], [Math.cos(a), 0, -Math.sin(a)], 0.0165, 0.0042, { color: g.tone(PAL.rawhide, 0.04), materialType: MAT_LEATHER, plumMask: 0.25, sides: 5, segs: 10 });
      }
    },
  },

  // A libation dish: raised bronze, a boss in its middle to hold it by, tongues beaten round the bowl,
  // and the cast handle ending in a ram's head. Wine has dried dark round the boss.
  bronze_patera: {
    view: { yaw: -0.6, pitch: 0.74 },
    build: (g) => {
      const X0 = -0.115;
      const BR = col(PAL.bronze);
      const BB = col(PAL.bronzeBright);
      const BD = col(PAL.bronzeDark);
      const WINE = col("#55342c");
      // the tongues stand on the inside wall only (the profile runs up the outside, over the lip, down the inside)
      const tongue = (v: number, th: number, r: number): number => (v > 0.5 && r > 0.064 && r < 0.156 ? Math.pow(Math.abs(Math.sin(th * 11)), 0.55) * smoothstep(0.064, 0.085, r) * (1 - smoothstep(0.14, 0.156, r)) : 0);
      revolved(
        g,
        [
          [0, 0.006],
          [0.052, 0.004],
          [0.058, 0],
          [0.066, 0],
          [0.07, 0.008],
          [0.105, 0.016],
          [0.15, 0.034],
          [0.17, 0.05],
          [0.176, 0.057],
          [0.172, 0.062],
          [0.164, 0.056],
          [0.142, 0.038],
          [0.1, 0.022],
          [0.064, 0.016],
          [0.052, 0.016],
          [0.044, 0.022],
          [0.034, 0.036],
          [0.014, 0.045],
          [0, 0.046],
        ],
        {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          segs: 66,
          rows: 54,
          pos: [X0, 0, 0],
          plumMask: 0.2,
          bump: (v, th, r) => 0.0042 * tongue(v, th, r),
          paint: (v, th, r, y) => {
            const t = tongue(v, th, r);
            const c = BR.clone().lerp(BB, clamp(t * 0.7 + (v > 0.5 && r < 0.04 ? 0.6 : 0) + bell(r, 0.174, 0.006) * 0.6, 0, 0.85));
            c.lerp(BD, (v > 0.5 && r > 0.064 && r < 0.156 ? (1 - t) * 0.6 : 0) + ringNoise(th, 2.2, y * 20, 3) * 0.22);
            // the last libation dried in the angle round the boss
            return v > 0.5 ? c.lerp(WINE, bell(r, 0.056, 0.014) * (0.45 + 0.4 * ringNoise(th, 3, 1, 5))) : c;
          },
          crease: (v, th, r) => (v > 0.5 ? -0.5 * (1 - tongue(v, th, r)) * smoothstep(0.064, 0.085, r) * (1 - smoothstep(0.14, 0.156, r)) - 0.45 * bell(r, 0.056, 0.01) : 0),
          rub: (v, _th, r) => (v > 0.5 && r < 0.03 ? 0.5 : 0),
        }
      );
      // the handle's plate, lapped round the wall under the lip and riveted
      g.lathe(
        [
          [0.166, 0.028],
          [0.181, 0.034],
          [0.185, 0.048],
          [0.18, 0.06],
          [0.172, 0.063],
        ],
        10,
        { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [X0, 0, 0], thetaStart: Math.PI / 2 - 0.4, thetaLength: 0.8, plumMask: 0.2, bevelBoost: 1.3 }
      );
      for (const sz of [-1, 1] as const) g.rivet([X0 + 0.176, 0.05, sz * 0.056], [0.9, 0.3, sz * 0.3], 0.0065, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      // the handle: a fluted shaft between two collars
      const hx = X0 + 0.174;
      turned(
        g,
        [
          [0.024, 0],
          [0.026, 0.006],
          [0.021, 0.014],
          [0.0185, 0.022],
          [0.0195, 0.085],
          [0.0185, 0.146],
          [0.022, 0.154],
          [0.0245, 0.162],
          [0.02, 0.17],
        ],
        {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          segs: 27,
          rows: 30,
          wobble: 0,
          pos: [hx, 0.043, 0],
          rot: LAID_X,
          plumMask: 0.2,
          relief: (v, th) => (v > 0.16 && v < 0.84 ? -0.0028 * (0.5 - 0.5 * Math.cos(th * 9)) : 0),
          // bright where the hand has held it, dark down the flutes
          paint: (v, th) => BR.clone().lerp(BB, v > 0.16 && v < 0.84 ? 0.55 * (0.5 + 0.5 * Math.cos(th * 9)) : 0.35).lerp(BD, v > 0.16 && v < 0.84 ? 0.6 * (0.5 - 0.5 * Math.cos(th * 9)) : 0),
          crease: (v, th) => (v > 0.16 && v < 0.84 ? -0.5 * (0.5 - 0.5 * Math.cos(th * 9)) : 0),
        }
      );
      // the ram's head: brow, long muzzle, the horns curled close beside the cheeks, ears under them
      const ex = hx + 0.17;
      orb(g, [ex + 0.022, 0.047, 0], [0.034, 0.03, 0.031], {
        color: PAL.bronze,
        materialType: MAT_BRONZE,
        nu: 14,
        nv: 10,
        plumMask: 0.2,
        // the fleece between the horns is cast in tight curls
        bump: (th, ph) => (ph > 0.55 ? 0.07 * Math.sin(th * 7) * Math.sin(ph * 30) : 0),
        paint: (th, ph) => BR.clone().lerp(BB, smoothstep(0.5, 0.9, ph) * 0.6).lerp(BD, ph > 0.55 ? 0.3 - 0.3 * Math.sin(th * 7) * Math.sin(ph * 30) : 0),
      });
      orb(g, [0, 0, 0], [0.036, 0.021, 0.02], {
        color: PAL.bronze,
        materialType: MAT_BRONZE,
        nu: 12,
        nv: 8,
        pos: [ex + 0.052, 0.037, 0],
        rot: [0, 0, -0.42],
        plumMask: 0.2,
        paint: (th, ph) => BR.clone().lerp(BB, smoothstep(0.5, 1, ph) * 0.75).lerp(BD, bell(wrap(th - Math.PI / 2), 0, 0.5) * 0.5),
      });
      for (const sz of [-1, 1] as const) {
        const horn: V3[] = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const ang = Math.PI * 0.55 + t * Math.PI * 2.3;
          const rho = lerp(0.03, 0.009, t);
          horn.push([ex + 0.014 + Math.cos(ang) * rho, 0.05 + Math.sin(ang) * rho, sz * (0.03 + 0.012 * t)]);
        }
        g.cord(horn, (t) => lerp(0.0105, 0.0032, t) * (1 + 0.16 * Math.sin(t * 46)), { color: g.tone(PAL.bronzeBright, 0.03), bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 40, sides: 6, plumMask: 0.15, bevelBoost: 1.5 });
        leaf(g, [ex + 0.012, 0.04, sz * 0.03], [-0.3, -0.5, sz], [1, 0.3, 0], 0.026, 0.014, PAL.bronze, { mat: MAT_BRONZE, curl: 0.2, thick: 0.004, tip: PAL.bronzeBright });
        g.rivet([ex + 0.046, 0.05, sz * 0.0175], [0.2, 0.5, sz], 0.004, { color: PAL.blackened, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.002 });
      }
    },
  },

  // A censer hung on its three chains from an iron crook: a gilded bowl on a foot, the coals alight in
  // it, an open-work lid that rides up the chains, and a fourth chain to lift it by.
  incense_acerra: {
    view: { yaw: 0.5, pitch: 0.26 },
    build: (g) => {
      const Z = 0.06;
      const Y0 = 0.04;
      const zs = Z - 0.17;
      const GILT = col(CUL.oldGold);
      const GILT_B = col(CUL.oldGoldB);
      const BRZ_D = col(PAL.bronzeDark);
      // the stand: a forged crook on three feet
      g.cord(
        [
          [0, 0.03, zs],
          [0, 0.2, zs],
          [0, 0.39, zs],
          [0, 0.455, zs + 0.025],
          [0, 0.492, zs + 0.085],
          [0, 0.488, zs + 0.14],
          [0, 0.466, zs + 0.168],
          [0, 0.452, zs + 0.176],
          [0, 0.446, zs + 0.168],
        ],
        (t) => lerp(0.0085, 0.0048, t),
        { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, segs: 30, sides: 5, plumMask: 0.2, bevelBoost: 1.3 }
      );
      turned(
        g,
        [
          [0.008, 0.2],
          [0.016, 0.208],
          [0.016, 0.218],
          [0.008, 0.226],
        ],
        { color: PAL.iron, materialType: MAT_METAL, segs: 8, rows: 6, wobble: 0, pos: [0, 0, zs], plumMask: 0.2 }
      );
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + Math.PI;
        const s = Math.sin(a);
        const c = Math.cos(a);
        g.cord(
          [
            [0, 0.036, zs],
            [s * 0.035, 0.04, zs + c * 0.035],
            [s * 0.07, 0.022, zs + c * 0.07],
            [s * 0.085, 0.006, zs + c * 0.085],
          ],
          (t) => lerp(0.008, 0.006, t),
          { color: g.tone(PAL.ironDark, 0.03), topColor: PAL.iron, materialType: MAT_METAL, segs: 12, sides: 5, plumMask: 0.2 }
        );
        g.blob([s * 0.088, 0.007, zs + c * 0.088], [0.011, 0.007, 0.011], { color: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.2, segs: 7 });
      }
      // the bowl: gadrooned below, a plain band under the rim where the heat has browned the gilding
      const gad = (v: number, th: number): number => (v > 0.42 && v < 0.74 ? Math.pow(Math.abs(Math.sin(th * 8)), 0.6) * Math.sin(((v - 0.42) / 0.32) * Math.PI) : 0);
      turned(
        g,
        [
          [0, 0.008],
          [0.04, 0.004],
          [0.046, 0],
          [0.053, 0],
          [0.054, 0.008],
          [0.034, 0.02],
          [0.034, 0.03],
          [0.066, 0.044],
          [0.097, 0.074],
          [0.105, 0.104],
          [0.1, 0.12],
          [0.105, 0.126],
          [0.105, 0.134],
        ],
        {
          color: CUL.oldGold,
          materialType: MAT_BRONZE,
          segs: 36,
          rows: 30,
          wobble: 0,
          thickness: 0.006,
          innerColor: ITEM_PAL.pitch,
          pos: [0, Y0, Z],
          plumMask: 0.2,
          relief: (v, th) => 0.0045 * gad(v, th),
          paint: (v, th, y) => GILT.clone().lerp(GILT_B, clamp(gad(v, th) * 0.7 + bell(v, 0.97, 0.03) * 0.6, 0, 0.8)).lerp(BRZ_D, (v > 0.42 && v < 0.74 ? (1 - gad(v, th)) * 0.55 : 0) + smoothstep(0.7, 0.92, v) * 0.5 * (0.6 + 0.4 * ringNoise(th, 4, y * 30, 2)) + (v < 0.25 ? 0.35 : 0)),
          crease: (v, th) => (v > 0.42 && v < 0.74 ? -0.5 * (1 - gad(v, th)) : 0),
        }
      );
      // the coals: charcoal under grey ash, alight where the draught reaches
      const EMB = col(CUL.ember);
      const EMB_D = col(CUL.emberDeep);
      const ASH = col(CUL.ash);
      orb(g, [0, Y0 + 0.118, Z], [0.094, 0.036, 0.094], {
        color: ITEM_PAL.charcoal,
        materialType: MAT_EARTH,
        nu: 22,
        nv: 9,
        plumMask: 0.1,
        bump: (th, ph) => 0.22 * (vnoise(Math.sin(th) * 4 + 9, Math.cos(th) * 4 + ph * 5, 3) - 0.5),
        paint: (th, ph, p) => {
          const n = vnoise(p.x * 60 + 3, p.z * 60, 7);
          return col(ITEM_PAL.charcoal).lerp(ASH, smoothstep(0.5, 0.75, n) * 0.7).lerp(EMB_D, smoothstep(0.38, 0.5, 1 - n) * 0.9).lerp(EMB, smoothstep(0.6, 0.78, 1 - n) * smoothstep(0.5, 0.8, ph));
        },
      });
      // the lid: a band, nine ribs, a hoop, a cap and its knob
      turned(
        g,
        [
          [0.108, 0.136],
          [0.111, 0.142],
          [0.106, 0.152],
          [0.1, 0.157],
        ],
        { color: g.tone(CUL.oldGold, 0.02), topColor: CUL.oldGoldB, materialType: MAT_BRONZE, segs: 40, rows: 6, wobble: 0, thickness: 0.005, innerColor: ITEM_PAL.pitch, pos: [0, Y0, Z], plumMask: 0.2 }
      );
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU + 0.2;
        const s = Math.sin(a);
        const c = Math.cos(a);
        const rib: V3[] = (
          [
            [0.101, 0.156],
            [0.09, 0.186],
            [0.066, 0.218],
            [0.032, 0.242],
          ] as const
        ).map(([r, y]) => [s * r, Y0 + y, Z + c * r]);
        // soot has blacked the ribs over the coals; the gilding shows where they are handled, low down
        g.cord(rib, (t) => lerp(0.0064, 0.0052, t), { color: g.tone(PAL.bronze, 0.03), topColor: PAL.blackened, bottomColor: CUL.oldGold, materialType: MAT_BRONZE, segs: 12, sides: 5, plumMask: 0.2, bevelBoost: 1.3 });
      }
      g.ring([0, Y0 + 0.19, Z], [0, 1, 0], 0.088, 0.0052, { color: g.tone(PAL.bronze, 0.03), topColor: CUL.oldGold, materialType: MAT_BRONZE, plumMask: 0.2, sides: 5, segs: 30 });
      turned(
        g,
        [
          [0.034, 0.238],
          [0.036, 0.245],
          [0.024, 0.258],
          [0.011, 0.264],
          [0.012, 0.272],
          [0.017, 0.28],
          [0.011, 0.29],
          [0, 0.293],
        ],
        { color: CUL.oldGold, topColor: CUL.oldGoldB, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 14, rows: 16, wobble: 0, pos: [0, Y0, Z], plumMask: 0.2, bevelBoost: 1.3 }
      );
      g.ring([0, Y0 + 0.302, Z], [1, 0, 0], 0.0105, 0.0032, { color: CUL.oldGold, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5, segs: 10 });
      // the bell the chains are gathered in, and the ring it hangs by
      turned(
        g,
        [
          [0.03, 0.388],
          [0.032, 0.394],
          [0.024, 0.406],
          [0.01, 0.414],
          [0.008, 0.424],
          [0, 0.426],
        ],
        { color: CUL.oldGold, topColor: CUL.oldGoldB, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 14, rows: 12, wobble: 0, thickness: 0.004, innerColor: PAL.bronzeDark, pos: [0, 0, Z], plumMask: 0.2 }
      );
      g.ring([0, 0.446, Z], [0, 0, 1], 0.02, 0.0048, { color: g.tone(CUL.oldGold, 0.02), topColor: CUL.oldGoldB, materialType: MAT_BRONZE, plumMask: 0.15, sides: 6, segs: 16, bevelBoost: 1.4 });
      // three chains from lugs on the rim, through eyes on the lid, to the bell; one from the lid's knob
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.62;
        const s = Math.sin(a);
        const c = Math.cos(a);
        g.ring([s * 0.113, Y0 + 0.128, Z + c * 0.113], [c, 0, -s], 0.0095, 0.0034, { color: CUL.oldGold, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5, segs: 10 });
        g.ring([s * 0.116, Y0 + 0.148, Z + c * 0.116], [0, 1, 0], 0.008, 0.003, { color: CUL.oldGold, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5, segs: 10 });
        chain(
          g,
          [
            [s * 0.114, Y0 + 0.136, Z + c * 0.114],
            [s * 0.072, Y0 + 0.24, Z + c * 0.072],
            [s * 0.026, 0.39, Z + c * 0.026],
          ],
          0.032,
          0.0068,
          0.0026,
          { color: CUL.oldGold, topColor: CUL.oldGoldB, materialType: MAT_BRONZE }
        );
      }
      chain(
        g,
        [
          [0, Y0 + 0.31, Z],
          [0.004, 0.37, Z],
          [0, 0.392, Z],
        ],
        0.019,
        0.006,
        0.0024,
        { color: CUL.oldGold, topColor: CUL.oldGoldB, materialType: MAT_BRONZE }
      );
      // a crust of soot round the inside of the bowl's lip
      g.ring([0, Y0 + 0.131, Z], [0, 1, 0], 0.097, 0.004, { color: ITEM_PAL.pitch, materialType: MAT_EARTH, plumMask: 0.1, sides: 4, segs: 30 });
    },
  },

  // The household's guardian in bronze: a youth dancing on his toes in a short girt tunic, a horn of
  // wine held high in one hand and the dish it pours into in the other, on a round moulded base.
  lar_figurine: {
    view: { yaw: 0.42, pitch: 0.2 },
    build: (g) => {
      const BR = col(PAL.bronze);
      const BB = col(PAL.bronzeBright);
      const BD = col(PAL.bronzeDark);
      const bronze = (hi: number, lo: number): THREE.Color => BR.clone().lerp(BB, clamp(hi, 0, 0.85)).lerp(BD, clamp(lo, 0, 0.85));
      const limb = { materialType: MAT_BRONZE, plumMask: 0.2, bevelBoost: 1.5 } as const;
      // the base: a turned spool, its mouldings rubbed bright
      turned(
        g,
        [
          [0, 0],
          [0.09, 0],
          [0.096, 0.005],
          [0.094, 0.014],
          [0.079, 0.021],
          [0.075, 0.034],
          [0.085, 0.044],
          [0.088, 0.05],
          [0.083, 0.056],
          [0, 0.058],
        ],
        { color: g.tone(PAL.bronzeDark, 0.02), topColor: PAL.bronze, materialType: MAT_BRONZE, segs: 30, rows: 30, wobble: 0, plumMask: 0.2, bevelBoost: 1.4 }
      );
      // legs: he stands on the toes of his left foot, the right crossed lightly before it
      const legs: readonly { hip: V3; knee: V3; ankle: V3; toe: V3 }[] = [
        { hip: [0.027, 0.272, 0], knee: [0.03, 0.186, 0.012], ankle: [0.024, 0.1, -0.004], toe: [0.03, 0.064, 0.03] },
        { hip: [-0.027, 0.272, 0.004], knee: [-0.047, 0.19, 0.042], ankle: [-0.05, 0.106, 0.022], toe: [-0.048, 0.064, 0.054] },
      ];
      for (const L of legs) {
        g.cord([L.hip, L.knee, L.ankle], (t) => lerp(0.028, 0.0165, smoothstep(0, 0.5, t)) + 0.0065 * bell(t, 0.7, 0.13) - 0.006 * smoothstep(0.84, 1, t), { ...limb, color: g.tone(PAL.bronze, 0.02), topColor: PAL.bronze, bottomColor: PAL.bronzeDark, segs: 20, sides: 8 });
        // the knee, rubbed
        g.blob(L.knee, [0.0175, 0.0185, 0.0185], { ...limb, color: PAL.bronzeBright, segs: 8 });
        // a soft boot to the calf with a rolled top, the foot stretched down on its toes
        const cx = lerp(L.knee[0], L.ankle[0], 0.42);
        const cy = lerp(L.knee[1], L.ankle[1], 0.42);
        const cz = lerp(L.knee[2], L.ankle[2], 0.42);
        g.ring([cx, cy, cz], [L.knee[0] - L.ankle[0], L.knee[1] - L.ankle[1], L.knee[2] - L.ankle[2]], 0.0205, 0.0058, { ...limb, color: g.tone(PAL.bronzeBright, 0.02), sides: 5, segs: 12 });
        g.cord([L.ankle, [lerp(L.ankle[0], L.toe[0], 0.6), lerp(L.ankle[1], L.toe[1], 0.55), lerp(L.ankle[2], L.toe[2], 0.6)], L.toe], (t) => lerp(0.0135, 0.0095, t), { ...limb, color: PAL.bronze, bottomColor: PAL.bronzeDark, segs: 8, sides: 7 });
        g.blob([L.toe[0], L.toe[1] + 0.002, L.toe[2] + 0.004], [0.011, 0.008, 0.014], { ...limb, color: PAL.bronze, segs: 7 });
      }
      // the skirt of the tunic, swung out by the dance: deep folds, the hem flying up on his right
      const swing = (th: number): number => 0.014 * Math.sin(th - 1.2);
      const fold = (th: number, v: number): number => Math.sin(th * 9 + v * 2.6 + 0.5 * Math.sin(th * 2));
      g.patch(
        40,
        14,
        (u, v, out) => {
          const th = u * TAU;
          const r = lerp(0.043, 0.108, Math.pow(v, 0.72)) + 0.0125 * v * fold(th, v) + swing(th) * v * 1.6;
          const y = lerp(0.322, 0.2 + swing(th) * 1.3 + 0.006 * Math.sin(th * 9 + 1), v);
          out.set(0.004 + Math.sin(th) * r * 1.08 - 0.012 * v * v, y, Math.cos(th) * r * 0.86);
        },
        {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          closeU: true,
          thickness: 0.005,
          innerColor: PAL.bronzeDark,
          plumMask: 0.2,
          paint: (u, v) => bronze(0.3 * Math.max(0, fold(u * TAU, v)) * smoothstep(0.1, 0.5, v), 0.45 * Math.max(0, -fold(u * TAU, v)) * smoothstep(0.1, 0.4, v) + 0.12 * (1 - v)),
          crease: (u, v) => -0.6 * Math.max(0, -fold(u * TAU, v)) * smoothstep(0.1, 0.4, v),
          bevel: (u, v) => clamp(0.15 + 0.6 * Math.max(0, fold(u * TAU, v)) * v + 0.5 * smoothstep(0.9, 1, v), 0, 1),
        }
      );
      // the body under the tunic: waist, ribs, chest, the shoulders tilted with the lifted arm
      hull(
        g,
        [
          { y: 0.312, a: 0.04, b: 0.033, x: 0.004 },
          { y: 0.345, a: 0.047, b: 0.036, x: 0.006 },
          { y: 0.38, a: 0.056, b: 0.039, x: 0.006, z: 0.003 },
          { y: 0.402, a: 0.058, b: 0.035, x: 0.004, z: 0.002 },
          { y: 0.416, a: 0.034, b: 0.027, x: 0.003 },
        ],
        {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          nu: 24,
          sub: 4,
          n: 2.5,
          plumMask: 0.2,
          // the cloth is drawn across the chest in slanting folds from the girdle to the left shoulder
          bump: (th, v, y) => 0.0028 * Math.sin(th * 3 + y * 130) * bell(v, 0.5, 0.3),
          paint: (th, _v, p) => bronze(0.6 * Math.max(0, Math.sin(th * 3 + p.y * 130)) + 0.3 * bell(wrap(th), 0, 0.8), 0.6 * Math.max(0, -Math.sin(th * 3 + p.y * 130))),
          crease: (th, _v, p) => -0.45 * Math.max(0, -Math.sin(th * 3 + p.y * 130)),
        }
      );
      // the girdle: a twisted sash, knotted on the hip, its two ends flying
      turned(
        g,
        [
          [0.041, 0.3],
          [0.049, 0.305],
          [0.051, 0.314],
          [0.048, 0.323],
          [0.041, 0.327],
        ],
        { color: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 20, rows: 8, wobble: 0, oval: [1.02, 0.84], pos: [0.004, 0, 0], plumMask: 0.2, relief: (_v, th) => 0.0022 * Math.sin(th * 14), paint: (_v, th) => bronze(0.5 + 0.4 * Math.sin(th * 14), 0.5 * Math.max(0, -Math.sin(th * 14))), bevelBoost: 1.4 }
      );
      g.blob([0.05, 0.313, 0.02], [0.012, 0.012, 0.012], { ...limb, color: PAL.bronzeBright, segs: 8 });
      for (const [dx, dy, dz, len] of [
        [0.7, -0.55, 0.5, 0.062],
        [1, -0.1, 0.1, 0.05],
      ] as const) {
        leaf(g, [0.054, 0.312, 0.022], [dx, dy, dz], [0, 0.3, 1], len, 0.02, g.tone(PAL.bronze, 0.03), { mat: MAT_BRONZE, curl: 0.25, thick: 0.004, tip: PAL.bronzeBright });
      }
      // arms: the right lifted high with the horn, the left held out with the dish
      const rSh: V3 = [-0.053, 0.4, 0.002];
      const rEl: V3 = [-0.106, 0.426, 0.018];
      const rWr: V3 = [-0.104, 0.492, 0.04];
      const lSh: V3 = [0.06, 0.396, 0.004];
      const lEl: V3 = [0.097, 0.338, 0.022];
      const lWr: V3 = [0.1, 0.31, 0.082];
      const arm = (t: number): number => lerp(0.0175, 0.0125, smoothstep(0, 0.5, t)) + 0.0035 * bell(t, 0.66, 0.12) - 0.003 * smoothstep(0.85, 1, t);
      g.cord([rSh, rEl, rWr], arm, { ...limb, color: g.tone(PAL.bronze, 0.02), topColor: PAL.bronzeBright, segs: 18, sides: 8 });
      g.cord([lSh, lEl, lWr], arm, { ...limb, color: g.tone(PAL.bronze, 0.02), bottomColor: PAL.bronzeDark, segs: 18, sides: 8 });
      // short sleeves, cut wide
      for (const [sh, el] of [
        [rSh, rEl],
        [lSh, lEl],
      ] as const) {
        const d: V3 = [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]];
        turned(
          g,
          [
            [0.019, -0.012],
            [0.024, 0.012],
            [0.029, 0.03],
            [0.0305, 0.036],
          ],
          { color: g.tone(PAL.bronze, 0.02), materialType: MAT_BRONZE, segs: 14, rows: 6, wobble: 0.02, thickness: 0.004, innerColor: PAL.bronzeDark, pos: sh, rot: aimY(d), plumMask: 0.2, relief: (v, th) => 0.0022 * v * Math.sin(th * 6), paint: (v, th) => bronze(0.5 * Math.max(0, Math.sin(th * 6)) * v + 0.3 * smoothstep(0.85, 1, v), 0.5 * Math.max(0, -Math.sin(th * 6)) * v) }
        );
      }
      g.blob([rWr[0] + 0.002, rWr[1] + 0.014, rWr[2] + 0.004], [0.0135, 0.0155, 0.0135], { ...limb, color: PAL.bronze, segs: 8 });
      g.blob([lWr[0] + 0.002, lWr[1] - 0.004, lWr[2] + 0.014], [0.013, 0.011, 0.015], { ...limb, color: PAL.bronze, segs: 8 });
      // the rhyton: a horn of gilded bronze, its mouth up, its point a goat's head from which the wine runs
      const horn: V3[] = [
        [-0.07, 0.474, 0.106],
        [-0.086, 0.486, 0.078],
        [-0.101, 0.505, 0.048],
        [-0.113, 0.538, 0.024],
        [-0.118, 0.572, 0.012],
      ];
      g.cord(horn, (t) => lerp(0.0075, 0.0225, Math.pow(t, 1.25)), { color: PAL.gilt, topColor: PAL.giltBright, bottomColor: PAL.brass, materialType: MAT_BRONZE, segs: 22, sides: 9, plumMask: 0.12, bevelBoost: 1.6 });
      g.ring([-0.1185, 0.577, 0.011], [-0.12, 0.92, -0.3], 0.0225, 0.0045, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 14, bevelBoost: 1.6 });
      g.blob([-0.1185, 0.577, 0.011], [0.018, 0.005, 0.018], { color: PAL.bronzeDark, materialType: MAT_BRONZE, plumMask: 0.3, segs: 8, rot: [0.3, 0, 0.13] });
      g.blob([-0.066, 0.47, 0.113], [0.0095, 0.0095, 0.0125], { color: PAL.gilt, topColor: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, segs: 7, bevelBoost: 1.6 });
      for (const sx of [-1, 1] as const) g.cord([[-0.068 + sx * 0.006, 0.478, 0.108], [-0.07 + sx * 0.013, 0.49, 0.102], [-0.072 + sx * 0.012, 0.494, 0.092]], (t) => lerp(0.0032, 0.0016, t), { color: PAL.giltBright, materialType: MAT_BRONZE, segs: 6, sides: 4, plumMask: 0.1 });
      // the patera in his left hand, tilted to catch the wine
      revolved(
        g,
        [
          [0, 0],
          [0.02, 0.001],
          [0.037, 0.009],
          [0.042, 0.016],
          [0.039, 0.0175],
          [0.022, 0.008],
          [0.012, 0.008],
          [0.008, 0.013],
          [0, 0.014],
        ],
        { color: PAL.gilt, topColor: PAL.giltBright, bottomColor: PAL.brass, materialType: MAT_BRONZE, segs: 16, rows: 16, pos: [0.106, 0.312, 0.118], rot: [0.62, 0, -0.25], plumMask: 0.12, bevelBoost: 1.5 }
      );
      // neck and head: turned toward the lifted horn, the chin up
      g.rod([0.003, 0.41, 0.001], [-0.002, 0.444, 0.008], 0.017, 0.0155, { ...limb, color: PAL.bronze, sides: 9 });
      const head = placed([-0.004, 0.47, 0.012], [-0.2, -0.42, 0.1]);
      const face = (th: number, ph: number): number => {
        const a = wrap(th);
        return (
          -0.07 * bell(Math.abs(a), 0.36, 0.2) * bell(ph, 0.56, 0.05) + // eye hollows
          0.05 * bell(a, 0, 0.5) * bell(ph, 0.63, 0.04) + // brow
          0.07 * bell(Math.abs(a), 0.5, 0.25) * bell(ph, 0.42, 0.08) + // cheeks
          0.09 * bell(a, 0, 0.3) * bell(ph, 0.24, 0.07) - // chin
          0.1 * smoothstep(0.5, 1.4, Math.abs(a)) * (1 - smoothstep(0.1, 0.4, ph)) // jaw drawn in toward the neck
        );
      };
      orb(g, [0, 0, 0], [0.036, 0.043, 0.039], {
        color: PAL.bronze,
        materialType: MAT_BRONZE,
        nu: 26,
        nv: 16,
        pos: head.pos,
        rot: head.rot,
        plumMask: 0.2,
        bump: face,
        paint: (th, ph) => {
          const a = wrap(th);
          return bronze(0.5 * bell(Math.abs(a), 0.5, 0.25) * bell(ph, 0.42, 0.08) + 0.5 * bell(a, 0, 0.4) * bell(ph, 0.66, 0.05) + 0.4 * bell(a, 0, 0.3) * bell(ph, 0.24, 0.07), 0.8 * bell(Math.abs(a), 0.36, 0.17) * bell(ph, 0.56, 0.04) + 0.6 * bell(a, 0, 0.22) * bell(ph, 0.345, 0.018));
        },
        crease: (th, ph) => -0.6 * bell(Math.abs(wrap(th)), 0.36, 0.17) * bell(ph, 0.56, 0.04) - 0.5 * bell(wrap(th), 0, 0.22) * bell(ph, 0.345, 0.018),
      });
      // nose, and the lips as two small rolls
      g.cord([head.p(0, 0.012, 0.037), head.p(0, 0.0, 0.0455), head.p(0, -0.0065, 0.044)], (t) => lerp(0.0045, 0.0068, t), { ...limb, color: PAL.bronzeBright, segs: 6, sides: 6 });
      g.blob(head.p(0, -0.0155, 0.0375), [0.0085, 0.0032, 0.004], { ...limb, color: PAL.bronze, segs: 6, rot: head.rot });
      // hair: a thick cap of curls, a row of bigger ones round the brow, long locks on the neck
      orb(g, [0, 0, 0], [0.041, 0.043, 0.044], {
        color: PAL.bronzeDark,
        materialType: MAT_BRONZE,
        nu: 22,
        nv: 14,
        pos: head.p(0, 0.011, -0.01),
        rot: head.rot,
        plumMask: 0.2,
        bump: (th, ph) => 0.085 * Math.sin(th * 9 + Math.sin(ph * 14) * 1.5) * Math.sin(ph * 19),
        paint: (th, ph) => bronze(0.75 * Math.max(0, Math.sin(th * 9 + Math.sin(ph * 14) * 1.5) * Math.sin(ph * 19)), 0.75 * Math.max(0, -Math.sin(th * 9 + Math.sin(ph * 14) * 1.5) * Math.sin(ph * 19))),
        crease: (th, ph) => -0.5 * Math.max(0, -Math.sin(th * 9 + Math.sin(ph * 14) * 1.5) * Math.sin(ph * 19)),
      });
      for (let i = 0; i < 9; i++) {
        const a = lerp(-1.75, 1.75, i / 8);
        const up = 0.027 - 0.016 * Math.pow(Math.abs(a) / 1.75, 1.6);
        g.blob(head.p(Math.sin(a) * 0.036, up, Math.cos(a) * 0.034 + 0.001), [0.0095, 0.0085, 0.0085], { ...limb, color: i % 2 ? PAL.bronze : PAL.bronzeBright, bottomColor: PAL.bronzeDark, segs: 7 });
      }
      for (const sx of [-1, 1] as const) {
        g.cord([head.p(sx * 0.034, -0.004, -0.018), head.p(sx * 0.036, -0.03, -0.022), head.p(sx * 0.03, -0.05, -0.014)], (t) => 0.0078 * (1 + 0.25 * Math.sin(t * 16)) * lerp(1, 0.6, t), { ...limb, color: PAL.bronze, bottomColor: PAL.bronzeDark, segs: 12, sides: 6 });
      }
    },
  },

  // A votive head from a healing shrine, pressed in a mould as one closed piece of clay: the veil drawn up
  // over the hair and rolled round the face, brow, nose and lips in low relief, the back left rough with
  // its vent hole; red paint on the lips, brows and veil edge, the white slip clinging in the hollows.
  votive_terracotta: {
    view: { yaw: 0.3, pitch: 0.3 },
    build: (g) => {
      const CLAY = col(ITEM_PAL.terracotta);
      const CLAY_L = col(ITEM_PAL.terracottaLight);
      const CLAY_D = col(ITEM_PAL.terracottaDark);
      const SLIP = col(ITEM_PAL.slip);
      const RED = col(ITEM_PAL.samian);
      const HAIR = col(ITEM_PAL.impasto);
      const FY = 0.22;
      const FS = 1.45;
      /** where on the front of the shell a vertex is: x across, taken at the shell's own width */
      const fx = (th: number, y: number): number => Math.sin(th) * (y < 0.12 ? 0.12 : y > 0.3 ? 0.07 : 0.08);
      const front = (th: number): number => smoothstep(0.1, 0.55, Math.cos(th));
      const ovalD = (X: number, Y: number): number => Math.hypot(X / 0.043, (Y - 0.285) / 0.07);
      const feat = (th: number, y0: number): { h: number; lip: number; brow: number; hair: number; rim: number; inner: number } => {
        const X = fx(th, y0) / FS;
        const y = 0.285 + (y0 - FY) / FS;
        const F = front(th);
        const d = ovalD(X, y);
        const inner = smoothstep(1.05, 0.85, d) * F;
        const rim = bell(d, 1.12, 0.14) * F;
        const nose = bell(X, 0, 0.0075 + 0.004 * smoothstep(0.272, 0.255, y)) * smoothstep(0.252, 0.268, y) * smoothstep(0.31, 0.29, y) * (0.5 + 0.5 * smoothstep(0.29, 0.258, y));
        const browR = bell(y, 0.304 - 0.003 * (Math.abs(X) / 0.04), 0.0065) * smoothstep(0.004, 0.012, Math.abs(X)) * smoothstep(0.045, 0.03, Math.abs(X));
        const socket = bell(Math.abs(X), 0.0185, 0.0085) * bell(y, 0.291, 0.0055);
        const lid = bell(Math.abs(X), 0.0185, 0.011) * bell(y, 0.296, 0.005);
        const upper = bell(X, 0, 0.0155) * bell(y, 0.2495, 0.004);
        const lower = bell(X, 0, 0.0135) * bell(y, 0.24, 0.0048);
        const slit = bell(X, 0, 0.018) * bell(y, 0.2452, 0.0019);
        const chin = bell(X, 0, 0.016) * bell(y, 0.22, 0.011);
        const cheek = bell(Math.abs(X), 0.025, 0.012) * bell(y, 0.27, 0.025);
        const h = 1.5 * F * (-0.0035 * inner + 0.0055 * rim + 0.0125 * nose + 0.0032 * browR - 0.0032 * socket + 0.0022 * lid + 0.0034 * upper + 0.0038 * lower - 0.0022 * slit + 0.0042 * chin + 0.0028 * cheek);
        return { h, lip: clamp((upper + lower) * F, 0, 1), brow: clamp(browR * F, 0, 1), hair: smoothstep(0.322, 0.335, y) * inner * 0 + smoothstep(0.0, 1, F * smoothstep(0.31, 0.33, y) * smoothstep(1.2, 0.95, d)), rim: clamp(rim, 0, 1), inner };
      };
      const rough = (th: number, y: number): number => (1 - front(th)) * (1 - smoothstep(0.34, 0.1, Math.abs(wrap(th - Math.PI)))) * 0 + (1 - smoothstep(-0.3, 0.2, Math.cos(th))) * 0.004 * (vnoise(Math.sin(th) * 9 + 4, y * 60, 2) - 0.5);
      const skin = (p: THREE.Vector3, th: number, y: number): THREE.Color => {
        const f = feat(th, y);
        const c = CLAY.clone().lerp(CLAY_D, vnoise(p.x * 9 + 3, p.y * 9 + p.z * 5, 4) * 0.5).lerp(CLAY_L, smoothstep(0.5, 0.85, vnoise(p.x * 14, p.y * 14 + p.z * 9, 6)) * 0.5);
        // slip clings in the hollows beside the nose, under the brow and in the veil's folds, rubbed from the high places
        const slip = clamp(smoothstep(0.68, 0.8, vnoise(p.x * 13 + 7, p.y * 13 + p.z * 9, 5)) * 0.22 * (1 - front(th)) + f.brow * 0.0, 0, 0.25);
        c.lerp(SLIP, slip);
        // fired darker toward the foot, and on the back where the flame reached it
        c.lerp(CLAY_D, clamp((1 - smoothstep(0.0, 0.14, y)) * 0.6 + (1 - front(th)) * 0.18, 0, 0.7));
        c.lerp(HAIR, clamp(f.hair * 0.9, 0, 0.9));
        c.lerp(RED, clamp((f.lip * 0.85 + f.brow * 0.8 + f.rim * 0.8) * (1 - 0.45 * smoothstep(0.6, 0.8, vnoise(p.x * 40 + 2, p.y * 40, 3))), 0, 0.9));
        // paint rubbed through to bare clay on the brow ridge, the nose tip and the veil's folds
        c.lerp(CLAY_L, clamp(f.brow * 0.5 + smoothstep(0.012, 0.02, f.h) * 0.4, 0, 0.5));
        return c;
      };
      const rows: HullRow[] = [
        { y: 0.0000, a: 0.124, b: 0.076 },
        { y: 0.0096, a: 0.131, b: 0.081 },
        { y: 0.0520, a: 0.127, b: 0.078 },
        { y: 0.0840, a: 0.104, b: 0.07 },
        { y: 0.1200, a: 0.082, b: 0.066 },
        { y: 0.1600, a: 0.076, b: 0.069 },
        { y: 0.2080, a: 0.08, b: 0.076 },
        { y: 0.2560, a: 0.081, b: 0.081 },
        { y: 0.2920, a: 0.068, b: 0.07 },
        { y: 0.3160, a: 0.03, b: 0.034 },
      ];
      hull(g, rows, {
        color: ITEM_PAL.terracotta,
        materialType: MAT_EARTH,
        nu: 72,
        sub: 7,
        n: 2.2,
        plumMask: 0.2,
        bump: (th, _v, y) => feat(th, y).h + rough(th, y) + 0.0022 * Math.sin(th * 6) * smoothstep(0.1, 0.2, y) * (1 - front(th)) * smoothstep(0.34, 0.2, y) + 0.006 * Math.max(0, Math.sin(y * 52 + 1.4 * Math.sin(th * 2))) * (1 - front(th)) * smoothstep(0.04, 0.09, y) * smoothstep(0.26, 0.2, y),
        paint: (th, _v, p) => skin(p, th, p.y),
        crease: (th, _v, p) => -0.5 * clamp(bell(Math.abs(fx(th, p.y)) / FS, 0.0185, 0.0085) * bell(0.285 + (p.y - FY) / FS, 0.291, 0.0055) * front(th) + bell(fx(th, p.y) / FS, 0, 0.016) * bell(0.285 + (p.y - FY) / FS, 0.2452, 0.002) * front(th), 0, 1) - 0.25 * (1 - front(th)) * Math.max(0, Math.sin(th * 6)),
        rub: (th, _v, y) => 0.5 * feat(th, y).rim + 0.3 * clamp(feat(th, y).h * 80, 0, 1),
      });
      // the painted irises, set on the lids
      for (const sx of [-1, 1] as const) {
        const X = sx * 0.0185 * FS;
        const y = FY + (0.291 - 0.285) * FS;
        g.blob([X, y, 0.0752], [0.0062, 0.0062, 0.0022], { color: ITEM_PAL.impastoDark, materialType: MAT_EARTH, plumMask: 0.1, segs: 10 });
      }
      // the vent hole pierced through the back, its rim pinched up, dark inside
      g.ring([0, 0.17, -0.0705], [0, 0, -1], 0.0185, 0.0055, { color: g.tone(ITEM_PAL.terracottaLight, 0.02), materialType: MAT_EARTH, plumMask: 0.2, sides: 5, segs: 14, bevelBoost: 1.4 });
      g.lathe([[0, 0], [0.0175, 0.001]], 12, { color: ITEM_PAL.pitch, materialType: MAT_EARTH, pos: [0, 0.17, -0.0718], rot: [-Math.PI / 2, 0, 0], plumMask: 0.1 });
    },
  },

  // A clay lamp from a two-part mould: a rosette pressed in its sunk top round the filling hole, a
  // nozzle between two volutes with its wick alight and the clay sooted black, a pierced lug to carry it by.
  roman_oil_lamp: {
    view: { yaw: -0.62, pitch: 0.58 },
    build: (g) => {
      const R = 0.152;
      const X0 = -0.04;
      const SLIPC = col(CUL.lampRed);
      const DEEP = col(CUL.lampDark);
      const BODY = col(CUL.lampClay);
      const SOOT = col(ITEM_PAL.pitch);
      const profile: readonly (readonly [number, number])[] = [
        [0, 0.004],
        [0.4, 0.002],
        [0.47, 0],
        [0.54, 0],
        [0.57, 0.008],
        [0.9, 0.032],
        [1, 0.054],
        [0.975, 0.07],
        [0.87, 0.084],
        [0.7, 0.091],
        [0.645, 0.089],
        [0.61, 0.074],
        [0.32, 0.064],
        [0.1, 0.062],
        [0.07, 0.056],
        [0, 0.056],
      ];
      const n = profile.length;
      const rows = 46;
      const at = (v: number): [number, number] => {
        const f = clamp(v, 0, 1) * (n - 1);
        return [Math.max(0, along((i) => profile[i][0], n, f, true)), along((i) => profile[i][1], n, f, true)];
      };
      /** the nozzle: the wall drawn out toward +X, more the nearer the rim */
      const NOZ = 0.66;
      const nozzle = (th: number): number => Math.exp(-Math.pow(Math.abs(wrap(th - Math.PI / 2)) / 0.36, 2.4));
      const top = (v: number): boolean => v > 0.52;
      const petal = (v: number, th: number, rho: number): number => (top(v) && rho > 0.1 && rho < 0.58 ? Math.pow(Math.max(0, Math.cos(th * 4)), 0.7) * Math.sin(((rho - 0.1) / 0.48) * Math.PI) : 0);
      const ovolo = (v: number, th: number, rho: number): number => (top(v) && rho > 0.72 && rho < 0.9 ? Math.pow(Math.abs(Math.sin(th * 9)), 1.4) * Math.sin(((rho - 0.72) / 0.18) * Math.PI) * (1 - nozzle(th)) : 0);
      const WICK: V3 = [R * 0.92 * (1 + NOZ * smoothstep(0.6, 1, 0.92)), 0.085, 0];
      g.patch(
        72,
        rows,
        (u, v, out) => {
          const th = u * TAU;
          const [rho, y] = at(v);
          const r = R * rho * (1 + NOZ * nozzle(th) * smoothstep(0.6, 1, rho));
          // the nozzle's top is flat: it does not follow the shoulder's fall
          const flat = top(v) ? nozzle(th) * smoothstep(0.7, 0.9, rho) * (0.088 - y) : 0;
          out.set(Math.sin(th) * r, y + flat + 0.0052 * petal(v, th, rho) + 0.003 * ovolo(v, th, rho), Math.cos(th) * r);
        },
        {
          color: CUL.lampRed,
          materialType: MAT_EARTH,
          closeU: true,
          pos: [X0, 0, 0],
          plumMask: 0.2,
          paint: (u, v, p) => {
            const th = u * TAU;
            const [rho] = at(v);
            const hi = petal(v, th, rho) + ovolo(v, th, rho);
            const c = SLIPC.clone().lerp(DEEP, ringNoise(th, 2.2, p.y * 20, 4) * 0.45 + (top(v) && rho < 0.6 ? (1 - petal(v, th, rho)) * 0.55 : 0));
            // the slip is rubbed through to the body on the shoulder's ridge, the relief and the foot
            c.lerp(BODY, clamp(hi * 0.55 + bell(rho, 0.69, 0.035) * (top(v) ? 0.6 : 0) + (v < 0.3 ? bell(rho, 0.55, 0.05) * 0.6 : 0), 0, 0.75) * (0.6 + 0.4 * ringNoise(th, 6, p.y * 40, 8)));
            // soot: black round the wick hole, smoked back along the nozzle and up one shoulder
            const d = Math.hypot(p.x - WICK[0], p.z);
            c.lerp(SOOT, clamp((1 - smoothstep(0.016, 0.075, d)) * 0.95 + (1 - smoothstep(0.02, 0.16, d)) * 0.35, 0, 0.96) * (top(v) || rho > 0.9 ? 1 : 0.4));
            return top(v) && rho < 0.085 ? SOOT.clone() : c;
          },
          crease: (u, v) => {
            const th = u * TAU;
            const [rho] = at(v);
            return (top(v) && rho < 0.6 ? -0.5 * (1 - petal(v, th, rho)) * smoothstep(0.1, 0.2, rho) : 0) - 0.4 * (top(v) ? bell(rho, 0.615, 0.02) : 0) + 0.35 * (petal(v, th, rho) + ovolo(v, th, rho));
          },
          bevel: (u, v) => {
            const [rho] = at(v);
            return clamp(0.14 + (top(v) ? bell(rho, 0.69, 0.03) * 0.7 : 0) + bell(rho, 0.55, 0.03) * (v < 0.3 ? 0.6 : 0) + 0.5 * petal(v, u * TAU, rho), 0.1, 1);
          },
        }
      );
      // the wick hole's raised rim, the wick, the flame
      g.ring([X0 + WICK[0], WICK[1] + 0.002, 0], [0, 1, 0], 0.0185, 0.0055, { color: ITEM_PAL.pitch, topColor: ITEM_PAL.impasto, materialType: MAT_EARTH, plumMask: 0.15, sides: 5, segs: 14 });
      g.lathe(
        [
          [0, 0],
          [0.016, 0.0005],
        ],
        10,
        { color: "#15110f", materialType: MAT_EARTH, pos: [X0 + WICK[0], WICK[1] + 0.0025, 0], plumMask: 0.1 }
      );
      g.cord(
        [
          [X0 + WICK[0] - 0.004, WICK[1], 0],
          [X0 + WICK[0] + 0.002, WICK[1] + 0.012, 0.001],
          [X0 + WICK[0] + 0.008, WICK[1] + 0.02, 0.002],
        ],
        0.0052,
        { color: ITEM_PAL.charcoal, topColor: ITEM_PAL.pitch, materialType: MAT_HAIR, segs: 6, sides: 5, plumMask: 0.1 }
      );
      flame(g, [X0 + WICK[0] + 0.006, WICK[1] + 0.016, 0.001], 0.074, [0.1, 0, -0.16]);
      // volutes where the nozzle springs from the body
      for (const sz of [-1, 1] as const) {
        const vx = X0 + R * 1.04;
        const vz = sz * R * 0.42;
        g.ring([vx, 0.084, vz], [0, 1, 0], 0.0135, 0.0052, { color: g.tone(CUL.lampRed, 0.02), topColor: CUL.lampClay, materialType: MAT_EARTH, plumMask: 0.2, sides: 5, segs: 12, bevelBoost: 1.5 });
        g.rivet([vx, 0.084, vz], [0, 1, 0], 0.0075, { color: CUL.lampClay, materialType: MAT_EARTH, plumMask: 0.2, height: 0.006 });
      }
      // the lug at the back: a ring of clay, grooved, the slip gone where a finger goes through
      for (const dz of [-0.0075, 0.0075]) {
        g.ring([X0 - R * 0.99, 0.078, dz], [0, 0, 1], 0.031, 0.0105, { color: g.tone(CUL.lampRed, 0.02), topColor: CUL.lampClay, bottomColor: CUL.lampDark, materialType: MAT_EARTH, plumMask: 0.2, sides: 7, segs: 18, bevelBoost: 1.5 });
      }
    },
  },

  // A watchman's lantern: horn panes in a bronze cage on three feet, a domed lid pierced for the smoke
  // that rides up between two uprights, a twisted bail to carry it and chains so the lid is never lost.
  bronze_lantern: {
    view: { yaw: 0.5, pitch: 0.22 },
    build: (g) => {
      const HORN = col(CUL.horn);
      const GLOW = col(CUL.hornGlow);
      const HORN_D = col(CUL.hornDark);
      const SMOKE = col("#5a4632");
      const brz = { materialType: MAT_BRONZE, plumMask: 0.2, bevelBoost: 1.3 } as const;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.5;
        orb(g, [Math.sin(a) * 0.088, 0.014, Math.cos(a) * 0.088], [0.021, 0.016, 0.021], { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, nu: 10, nv: 6, sit: 0.85, plumMask: 0.2 });
      }
      turned(
        g,
        [
          [0, 0.022],
          [0.1, 0.022],
          [0.113, 0.028],
          [0.115, 0.04],
          [0.106, 0.048],
          [0.1, 0.058],
          [0.1, 0.066],
          [0.094, 0.068],
        ],
        { ...brz, color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, segs: 36, rows: 22, wobble: 0 }
      );
      // the horn: scraped thin, lit from inside, browner where each sheet thickens and where smoke has stained it
      turned(
        g,
        [
          [0.091, 0.064],
          [0.093, 0.12],
          [0.093, 0.22],
          [0.091, 0.276],
        ],
        {
          color: CUL.horn,
          materialType: MAT_GLASS,
          segs: 48,
          rows: 14,
          wobble: 0.004,
          plumMask: 0.1,
          paint: (v, th, y) => {
            const pane = (((th / TAU) * 6 + 0.5) % 1) - 0.5;
            const lit = bell(pane, 0, 0.26) * bell(y, 0.15, 0.07);
            return HORN.clone().lerp(GLOW, lit * 0.9).lerp(HORN_D, (0.5 + 0.5 * Math.sin(th * 23 + y * 40)) * 0.28 * (1 - lit) + ringNoise(th, 5, y * 12, 6) * 0.25).lerp(SMOKE, smoothstep(0.7, 1, v) * 0.6);
          },
        }
      );
      // six glazing bars between the panes
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + TAU / 12;
        g.slab(0.013, 0.214, 0.006, { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [Math.sin(a) * 0.0955, 0.17, Math.cos(a) * 0.0955], rot: [0, a, 0], plumMask: 0.2, bevelBoost: 3 });
      }
      turned(
        g,
        [
          [0.094, 0.272],
          [0.101, 0.276],
          [0.103, 0.286],
          [0.098, 0.292],
        ],
        { ...brz, color: g.tone(PAL.bronze, 0.02), topColor: PAL.bronzeBright, segs: 36, rows: 8, wobble: 0 }
      );
      // the lid: a dome with its rim, holes punched in two rows, a knob with a ring
      turned(
        g,
        [
          [0.106, 0.29],
          [0.11, 0.296],
          [0.103, 0.303],
          [0.094, 0.326],
          [0.068, 0.356],
          [0.034, 0.373],
          [0.013, 0.378],
          [0.012, 0.386],
          [0.018, 0.394],
          [0.012, 0.404],
          [0, 0.407],
        ],
        {
          ...brz,
          color: PAL.bronze,
          segs: 40,
          rows: 30,
          wobble: 0,
          // smoke has browned the crown; the rim is bright where a thumb lifts it
          paint: (v, th, y) => col(PAL.bronze).lerp(col(PAL.bronzeBright), bell(v, 0.1, 0.08) * 0.7 + ringNoise(th, 3, y * 20, 2) * 0.25).lerp(col(PAL.bronzeDark), smoothstep(0.3, 0.7, v) * 0.6),
        }
      );
      const dome = (y: number): number => 0.103 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 0.3) / 0.08, 2)));
      for (const [y, count, off] of [
        [0.322, 9, 0.1],
        [0.35, 7, 0.4],
      ] as const) {
        for (let k = 0; k < count; k++) {
          const a = (k / count) * TAU + off;
          const r = dome(y);
          g.rivet([Math.sin(a) * r * 0.985, y, Math.cos(a) * r * 0.985], [Math.sin(a) * 0.7, 0.72, Math.cos(a) * 0.7], 0.0078, { color: "#1c1512", materialType: MAT_EARTH, plumMask: 0.1, height: 0.0012 });
        }
      }
      g.ring([0, 0.414, 0], [0, 0, 1], 0.0105, 0.0034, { ...brz, color: PAL.bronzeBright, sides: 5, segs: 10 });
      // two uprights riveted to the base, an eye at the top of each
      for (const sx of [-1, 1] as const) {
        g.box(0.008, 0.37, 0.022, 0.003, { ...brz, color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, pos: [sx * 0.121, 0.225, 0] });
        g.box(0.02, 0.014, 0.026, 0.004, { ...brz, color: PAL.bronze, pos: [sx * 0.113, 0.046, 0] });
        g.box(0.02, 0.012, 0.024, 0.004, { ...brz, color: PAL.bronze, pos: [sx * 0.112, 0.283, 0] });
        for (const y of [0.046, 0.283]) g.rivet([sx * 0.126, y, 0], [sx, 0, 0], 0.0055, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
        g.ring([sx * 0.121, 0.42, 0], [0, 0, 1], 0.0125, 0.0045, { ...brz, color: PAL.bronzeBright, sides: 5, segs: 12 });
        // a chain from the eye to a lug on the lid's rim
        g.ring([sx * 0.108, 0.3, 0.012], [0, 0, 1], 0.0065, 0.0026, { ...brz, color: PAL.bronze, sides: 4, segs: 8 });
        chain(
          g,
          [
            [sx * 0.121, 0.408, 0.004],
            [sx * 0.132, 0.35, 0.016],
            [sx * 0.11, 0.306, 0.013],
          ],
          0.0165,
          0.0054,
          0.0021,
          { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE }
        );
      }
      // the bail: square rod twisted, hooked through the eyes, swung a little to one side; a ring to hang it
      const bail: V3[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI;
        bail.push([Math.cos(a) * 0.121, 0.42 + Math.sin(a) * 0.122, Math.sin(a) * 0.036]);
      }
      g.cord(bail, (t) => 0.0068 * (1 + 0.2 * Math.sin(t * 70)), { ...brz, color: PAL.bronzeDark, topColor: PAL.bronze, segs: 48, sides: 5 });
      g.ring([0, 0.56, 0.038], [0, 0.2, 1], 0.017, 0.0042, { ...brz, color: PAL.bronzeBright, sides: 5, segs: 14 });
      chain(
        g,
        [
          [0, 0.538, 0.036],
          [0.016, 0.47, 0.022],
          [0, 0.424, 0.002],
        ],
        0.0165,
        0.0054,
        0.0021,
        { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE }
      );
    },
  },

  // A brass candlestick of the middle ages: a broad turned foot, a knop to hold it by, a pan for the
  // drips, and a taper of beeswax burnt a third down, its wax run and set down one side.
  beeswax_candle: {
    view: { yaw: 0.5, pitch: 0.24 },
    build: (g) => {
      const BRS = col(CUL.oldGold);
      const BRS_B = col(CUL.oldGoldB);
      const BRS_D = col(PAL.bronzeDark);
      const WAX = col(CUL.wax);
      const WAX_L = col("#e6cf8c");
      const WAX_D = col("#b08c40");
      const brassPaint = (v: number, th: number, y: number): THREE.Color => BRS.clone().lerp(BRS_B, ringNoise(th, 3, y * 24, 3) * 0.5).lerp(BRS_D, ringNoise(th, 5, y * 40, 7) * 0.3);
      turned(
        g,
        [
          [0, 0.004],
          [0.096, 0],
          [0.104, 0],
          [0.108, 0.007],
          [0.104, 0.015],
          [0.086, 0.022],
          [0.064, 0.038],
          [0.04, 0.056],
          [0.024, 0.068],
          [0.019, 0.086],
          [0.017, 0.104],
          [0.03, 0.118],
          [0.035, 0.132],
          [0.03, 0.146],
          [0.017, 0.158],
          [0.015, 0.178],
          [0.018, 0.196],
        ],
        { color: CUL.oldGold, materialType: MAT_BRONZE, segs: 32, rows: 60, wobble: 0, plumMask: 0.2, bevelBoost: 1.3, paint: brassPaint }
      );
      // the pan, hammered up from sheet: its lip bright, old wax in the angle
      turned(
        g,
        [
          [0.016, 0.192],
          [0.05, 0.198],
          [0.082, 0.206],
          [0.094, 0.218],
          [0.097, 0.226],
        ],
        { color: CUL.oldGold, materialType: MAT_BRONZE, segs: 32, rows: 12, wobble: 0.006, thickness: 0.0045, innerColor: PAL.bronzeDark, plumMask: 0.2, bevelBoost: 1.3, paint: brassPaint }
      );
      turned(
        g,
        [
          [0.02, 0.2],
          [0.025, 0.206],
          [0.027, 0.232],
          [0.031, 0.25],
          [0.032, 0.256],
          [0.027, 0.258],
        ],
        { color: g.tone(CUL.oldGold, 0.02), materialType: MAT_BRONZE, segs: 20, rows: 14, wobble: 0, plumMask: 0.2, bevelBoost: 1.4, paint: brassPaint }
      );
      // the taper: hand-dipped, a little bent, the runs of wax standing on it
      const TOP = 0.462;
      const runs: readonly [number, number, number][] = [
        [0.9, 0.3, 0.3],
        [2.2, 0.58, 0.22],
        [-0.6, 0.72, 0.2],
      ];
      const run = (v: number, th: number): number => {
        let m = 0;
        for (const [a, from, w] of runs) m = Math.max(m, bell(wrap(th - a), 0, w) * smoothstep(from, from + 0.08, v) * (1 - smoothstep(0.93, 0.98, v)));
        return m;
      };
      turned(
        g,
        [
          [0.0215, 0.25],
          [0.021, 0.3],
          [0.0198, 0.38],
          [0.0185, 0.44],
          [0.0175, TOP - 0.006],
          [0.0155, TOP],
          [0.008, TOP - 0.004],
          [0, TOP - 0.005],
        ],
        {
          color: CUL.wax,
          materialType: MAT_SKIN_CLAY,
          segs: 22,
          rows: 34,
          wobble: 0.02,
          plumMask: 0.15,
          relief: (v, th) => 0.0045 * run(v, th),
          paint: (v, th, y) => WAX.clone().lerp(WAX_L, run(v, th) * 0.6 + smoothstep(0.84, 0.96, v) * 0.5).lerp(WAX_D, ringNoise(th, 3, y * 30, 5) * 0.3 + (1 - smoothstep(0, 0.12, v)) * 0.3),
        }
      );
      // each run ends in a bead; one has reached the pan and pooled there
      for (const [a, from] of runs) {
        const y = lerp(0.25, TOP, from);
        g.blob([Math.sin(a) * 0.0235, y, Math.cos(a) * 0.0235], [0.0072, 0.0105, 0.0072], { color: "#cdb57e", bottomColor: CUL.wax, materialType: MAT_SKIN_CLAY, plumMask: 0.15, segs: 7 });
      }
      orb(g, [0.02, 0.262, 0.012], [0.03, 0.012, 0.026], { color: "#c9b078", materialType: MAT_SKIN_CLAY, nu: 12, nv: 6, sit: 0.4, plumMask: 0.15, bump: (th) => 0.2 * Math.sin(th * 3 + 1) });
      g.cord(
        [
          [0.03, 0.262, 0.02],
          [0.05, 0.224, 0.034],
          [0.066, 0.212, 0.044],
        ],
        (t) => lerp(0.007, 0.0095, t),
        { color: "#c9b078", bottomColor: CUL.wax, materialType: MAT_SKIN_CLAY, segs: 10, sides: 6, plumMask: 0.15 }
      );
      // wick and flame
      g.cord(
        [
          [0, TOP - 0.006, 0],
          [0.001, TOP + 0.008, 0],
          [0.005, TOP + 0.016, 0.002],
        ],
        0.0032,
        { color: ITEM_PAL.charcoal, materialType: MAT_HAIR, segs: 6, sides: 4, plumMask: 0.1 }
      );
      flame(g, [0.003, TOP + 0.01, 0.001], 0.078);
    },
  },

  // A cithara: a walnut sound box faced with tortoiseshell, two arms of ivory, the yoke with a hide collar
  // and a peg for each of seven gut strings, a bridge, a bronze string-bar, and the plectrum on its cord.
  lyre_cithara: {
    view: { yaw: 0.34, pitch: 0.2 },
    build: (g) => {
      const WAL = col(PAL.walnut);
      const OAK = col(PAL.oak);
      const TOR = col(CUL.tortoise);
      const TOR_D = col(CUL.tortoiseDark);
      const TOR_L = col(ITEM_PAL.honey);
      const IV = col(ITEM_PAL.ivory);
      const IV_D = col(CUL.boneAged);
      const boxW = (y: number): number => lerp(0.1, 0.142, smoothstep(0, 0.23, y));
      hull(
        g,
        [
          { y: 0, a: 0.098, b: 0.041 },
          { y: 0.01, a: 0.104, b: 0.046 },
          { y: 0.11, a: 0.124, b: 0.05 },
          { y: 0.2, a: 0.14, b: 0.047 },
          { y: 0.236, a: 0.142, b: 0.041 },
          { y: 0.25, a: 0.132, b: 0.034 },
        ],
        {
          color: PAL.walnut,
          materialType: MAT_ORGANIC,
          nu: 36,
          sub: 3,
          n: 4.6,
          plumMask: 0.25,
          paint: (_th, _v, p) => WAL.clone().lerp(OAK, 0.25 + 0.45 * vnoise(p.x * 9 + p.z * 13, p.y * 70, 3)),
        }
      );
      // the back, seen from behind: five boards of walnut each its own grain and length, two cross-battens
      // pinned through them, and a cord loop to hang the box by
      for (let i = 0; i < 5; i++) {
        const x = lerp(-0.092, 0.092, i / 4);
        const y0 = 0.022 + 0.008 * g.rnd();
        const y1 = 0.228 - 0.01 * g.rnd();
        g.box(0.0455, y1 - y0, 0.012, 0.003, { color: g.tone(i % 2 ? PAL.oak : PAL.walnut, 0.05), topColor: PAL.oak, materialType: MAT_WOOD_Z, pos: [x, (y0 + y1) / 2, -0.047], plumMask: 0.2, bevelBoost: 1.5 });
      }
      for (const by of [0.06, 0.19]) {
        g.box(0.2 - 0.0004 * by, 0.017, 0.007, 0.0025, { color: g.tone(PAL.oakDark, 0.03), topColor: PAL.oak, materialType: MAT_WOOD_Z, pos: [0, by, -0.0575], plumMask: 0.2, bevelBoost: 1.4 });
        for (const bx of [-0.082, -0.027, 0.027, 0.082]) g.rivet([bx, by, -0.0612], [0, 0, -1], 0.0036, { color: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.15 });
      }
      g.cord([[-0.04, 0.19, -0.062], [-0.05, 0.13, -0.078], [0, 0.092, -0.084], [0.05, 0.13, -0.078], [0.04, 0.19, -0.062]], 0.0038, { color: PAL.hempDark, topColor: PAL.hemp, materialType: MAT_HAIR, segs: 30, sides: 5, plumMask: 0.2 });
      // the face: a sheet of tortoiseshell let into the front, clouded amber and brown
      g.patch(
        20,
        18,
        (u, v, out) => {
          const y = lerp(0.03, 0.216, v);
          const w = boxW(y) - 0.02;
          out.set(lerp(-w, w, u), y, 0.0495 + 0.0045 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
        },
        {
          color: CUL.tortoise,
          materialType: MAT_GLASS,
          thickness: 0.005,
          innerColor: PAL.walnut,
          plumMask: 0.15,
          edgeWidth: 0.05,
          paint: (_u, _v, p) => {
            const n = vnoise(p.x * 24 + 4, p.y * 19, 5);
            return TOR.clone().lerp(TOR_D, smoothstep(0.42, 0.62, n) * 0.92).lerp(TOR_L, smoothstep(0.62, 0.8, 1 - n) * 0.55);
          },
        }
      );
      // bone stringing round the face
      const fr = (y: number, s: number): V3 => [s * (boxW(y) - 0.016), y, 0.052];
      for (const [a, b] of [
        [fr(0.026, -1), fr(0.026, 1)],
        [fr(0.22, -1), fr(0.22, 1)],
        [fr(0.026, -1), fr(0.22, -1)],
        [fr(0.026, 1), fr(0.22, 1)],
      ] as const) {
        g.rod(a, b, 0.0036, 0.0036, { color: g.tone(PAL.bone, 0.02), materialType: MAT_ORGANIC, sides: 4, plumMask: 0.15, bevelBoost: 2 });
      }
      // the arms: sawn ivory, swelling above the box and curling out at the top
      for (const sx of [-1, 1] as const) {
        const curve = new THREE.CatmullRomCurve3(
          [
            [0.112, 0.215],
            [0.146, 0.292],
            [0.158, 0.372],
            [0.143, 0.452],
            [0.132, 0.52],
            [0.146, 0.556],
          ].map(([x, y]) => new THREE.Vector3(sx * x, y, 0)),
          false,
          "centripetal"
        );
        const P = new THREE.Vector3();
        const T = new THREE.Vector3();
        g.blade({
          color: ITEM_PAL.ivory,
          materialType: MAT_ORGANIC,
          segs: 22,
          section: "flat",
          frame: (t) => {
            curve.getPoint(t, P);
            curve.getTangent(t, T);
            return { c: [P.x, P.y, P.z], w: [-T.y, T.x, 0], th: [0, 0, 1] };
          },
          halfWidth: (t) => lerp(0.031, 0.0135, smoothstep(0, 0.85, t)) * (1 + 0.3 * bell(t, 0.3, 0.14)) * (1 - 0.5 * smoothstep(0.93, 1, t)),
          halfThick: (t) => lerp(0.021, 0.0115, t),
          plumMask: 0.15,
          edgeBevel: 0.7,
          // yellowed toward the box where hands and oil have been, a darker line down each sawn edge
          paint: (t, w) => IV.clone().lerp(IV_D, (1 - smoothstep(0, 0.45, t)) * 0.7 + Math.abs(w) * 0.25 + 0.2 * vnoise(t * 14, w * 2 + sx, 4)),
          creaseAlong: (t) => -0.35 * (1 - smoothstep(0, 0.12, t)),
        });
        g.blob([sx * 0.147, 0.558, 0], [0.013, 0.011, 0.012], { color: PAL.bone, topColor: PAL.boneBright, materialType: MAT_ORGANIC, plumMask: 0.15, segs: 8 });
        // a bronze shoe where the arm is let into the box
        g.box(0.074, 0.018, 0.058, 0.005, { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [sx * 0.114, 0.246, 0], rot: [0, 0, -sx * 0.42], plumMask: 0.2, bevelBoost: 1.3 });
        for (const dz of [-0.018, 0.018]) g.rivet([sx * 0.118, 0.248, 0.03], [0, 0.2, 1], 0.0048, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, pos: [0, 0, dz] });
      }
      // the yoke, a knob turned on each end
      const YY = 0.468;
      g.rod([-0.2, YY, 0.003], [0.2, YY, 0.003], 0.0105, 0.0105, { color: g.tone(PAL.oak, 0.03), topColor: PAL.ash, materialType: MAT_ORGANIC, sides: 9, plumMask: 0.25 });
      for (const sx of [-1, 1] as const) {
        g.lathe(
          [
            [0.0105, 0],
            [0.0215, 0.004],
            [0.0235, 0.012],
            [0.015, 0.021],
            [0, 0.023],
          ],
          12,
          { color: g.tone(PAL.oak, 0.03), topColor: PAL.ashBright, materialType: MAT_ORGANIC, pos: [sx * 0.198, YY, 0.003], rot: [0, 0, -sx * (Math.PI / 2)], plumMask: 0.25, bevelBoost: 1.4 }
        );
      }
      // seven strings: knotted at the bar, over the bridge, each to its collar of hide and its peg
      for (let i = 0; i < 7; i++) {
        const x = lerp(-0.078, 0.078, i / 6);
        const xb = lerp(-0.05, 0.05, i / 6);
        g.ring([x, YY, 0.003], [1, 0, 0], 0.0138, 0.0058, { color: g.tone(PAL.rawhide, 0.06), materialType: MAT_LEATHER, plumMask: 0.25, sides: 5, segs: 10 });
        g.rod([x, YY + 0.006, 0], [x + 0.004, YY + 0.04, -0.012], 0.0044, 0.0036, { color: g.tone(PAL.bone, 0.03), topColor: PAL.boneBright, materialType: MAT_ORGANIC, sides: 5, plumMask: 0.15 });
        const gut = { color: i % 2 ? "#e9dfc6" : "#dccfae", materialType: MAT_ORGANIC, sides: 4, plumMask: 0.1, bevelBoost: 2.4 } as const;
        g.rod([xb, 0.044, 0.062], [xb * 1.04, 0.09, 0.0685], 0.002, 0.002, gut);
        g.rod([xb * 1.04, 0.09, 0.0685], [x, YY - 0.004, 0.0185], 0.002, 0.002, gut);
        g.blob([xb, 0.04, 0.064], [0.0042, 0.0042, 0.0042], { color: "#dccfae", materialType: MAT_ORGANIC, plumMask: 0.1, segs: 5 });
      }
      g.box(0.128, 0.013, 0.015, 0.004, { color: PAL.bone, topColor: PAL.boneBright, bottomColor: PAL.boneShade, materialType: MAT_ORGANIC, pos: [0, 0.087, 0.061], plumMask: 0.15, bevelBoost: 1.4 });
      g.box(0.126, 0.022, 0.011, 0.004, { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [0, 0.04, 0.057], plumMask: 0.2, bevelBoost: 1.3 });
      // the plectrum: a tongue of bone on a red cord tied to the string-bar
      leaf(g, [0.062, 0.0065, 0.112], [1, 0, 0.25], [0, 1, 0], 0.076, 0.03, PAL.bone, { mat: MAT_ORGANIC, curl: 0.04, thick: 0.0055, tip: PAL.boneBright });
      g.cord(
        [
          [0.064, 0.008, 0.113],
          [0.03, 0.005, 0.128],
          [-0.012, 0.005, 0.112],
          [0.012, 0.006, 0.086],
          [0.05, 0.02, 0.068],
          [0.058, 0.036, 0.062],
        ],
        0.003,
        { color: PAL.madder, topColor: PAL.madderBright, materialType: MAT_HAIR, segs: 30, sides: 5, plumMask: 0.15 }
      );
    },
  },

  // A shepherd's syrinx: seven canes cut in steps and stopped with wax, bound to two laths with thong.
  panpipes_syrinx: {
    view: { yaw: 0.36, pitch: 0.98 },
    build: (g) => {
      const N = 7;
      const R = 0.0218;
      const Z0 = -0.205;
      const CANE = col(CUL.cane);
      const CANE_D = col(CUL.caneDark);
      const CANE_G = col(CUL.caneGreen);
      const NODE = col("#6f6038");
      const pipeX = (i: number): number => (i - (N - 1) / 2) * R * 1.96;
      for (let i = 0; i < N; i++) {
        const len = lerp(0.44, 0.24, Math.pow(i / (N - 1), 0.9));
        const node = [0.32 + 0.1 * g.rnd(), 0.74 + 0.1 * g.rnd()];
        const tone = g.rnd();
        const seed = 3 + i * 5;
        turned(
          g,
          [
            [R * 0.95, 0],
            [R, 0.006],
            [R, len * 0.5],
            [R * 0.97, len - 0.004],
            [R * 0.9, len],
          ],
          {
            color: CUL.cane,
            materialType: MAT_ORGANIC,
            segs: 12,
            rows: 18,
            wobble: 0.025,
            thickness: 0.0045,
            innerColor: "#2b2119",
            pos: [pipeX(i), R + 0.001, Z0],
            rot: LAID_Z,
            plumMask: 0.2,
            relief: (v) => 0.0017 * (bell(v, node[0], 0.018) + bell(v, node[1], 0.018)),
            // each cane its own straw, a brown ring at every joint, green left in the grain, breath-dark at the lip
            paint: (v, th, y) =>
              CANE.clone()
                .lerp(CANE_D, tone * 0.6 + 0.25 * ringNoise(th, 2, y * 9, seed))
                .lerp(CANE_G, smoothstep(0.5, 0.8, ringNoise(th, 3, y * 4, seed + 1)) * 0.45)
                .lerp(NODE, clamp(bell(v, node[0], 0.012) + bell(v, node[1], 0.012), 0, 0.8) + (1 - smoothstep(0, 0.05, v)) * 0.45),
            crease: (v) => -0.4 * (bell(v, node[0] + 0.02, 0.012) + bell(v, node[1] + 0.02, 0.012)),
          }
        );
        // the swollen joints of the cane, each a ring a hair proud, and the pipe's cut lip
        for (const nz of node) g.ring([pipeX(i), R + 0.001, Z0 + nz * len], [0, 0, 1], R * 1.0, 0.0028, { color: g.tone("#6f6038", 0.04), materialType: MAT_ORGANIC, plumMask: 0.2, sides: 5, segs: 12, bevelBoost: 1.4 });
        g.ring([pipeX(i), R + 0.001, Z0 + 0.0015], [0, 0, 1], R * 0.97, 0.0022, { color: g.tone(CUL.caneDark, 0.04), materialType: MAT_ORGANIC, plumMask: 0.2, sides: 5, segs: 12 });
        // the wax that stops the foot of each pipe
        g.blob([pipeX(i), R + 0.001, Z0 + len - 0.003], [R * 0.84, R * 0.84, 0.0075], { color: g.tone("#75633f", 0.03), topColor: "#8e7a52", materialType: MAT_SKIN_CLAY, plumMask: 0.15, segs: 8 });
        // wax pressed into the joints between the pipes under the lip, where it seals them to each other
        if (i < N - 1) g.blob([pipeX(i) + R * 0.98, R * 1.55, Z0 + 0.03], [0.006, 0.006, 0.022], { color: g.tone("#75633f", 0.03), materialType: MAT_SKIN_CLAY, plumMask: 0.15, segs: 6 });
      }
      // two laths across, each lashed down between every pair of pipes with a turn of thong
      for (const [zb, last] of [
        [Z0 + 0.075, N - 1],
        [Z0 + 0.19, N - 1],
      ] as const) {
        const x0 = pipeX(0) - R * 0.7;
        const x1 = pipeX(last) + R * 0.7;
        g.box(x1 - x0, 0.0075, 0.024, 0.003, { color: g.tone("#6a5636", 0.03), topColor: "#8a7248", materialType: MAT_SKIN_CLAY, pos: [(x0 + x1) / 2, R * 2 + 0.0045, zb], rot: [0, Math.PI / 2, 0], plumMask: 0.2, bevelBoost: 1.3 });
        for (let i = 0; i <= last + 1; i++) {
          const x = i === 0 ? x0 + 0.006 : i === last + 1 ? x1 - 0.006 : pipeX(i) - R * 0.98;
          for (const dx of [-0.0045, 0.0045]) {
            g.ring([x + dx, R * 2 - 0.002, zb], [1, 0, dx * 20], 0.0155, 0.0036, { color: g.tone(PAL.hempDark, 0.05), topColor: PAL.hemp, materialType: MAT_HAIR, plumMask: 0.25, sides: 5, segs: 10 });
          }
        }
        // the thong's knot and its two ends
        g.blob([x1 - 0.002, R * 2 + 0.009, zb + 0.004], [0.008, 0.006, 0.008], { color: PAL.leatherLight, materialType: MAT_LEATHER, plumMask: 0.25, segs: 6 });
        for (const dz of [-1, 1] as const) {
          g.cord(
            [
              [x1 - 0.002, R * 2 + 0.008, zb + 0.004],
              [x1 + 0.018, R * 1.6, zb + dz * 0.014],
              [x1 + 0.024, 0.006, zb + dz * 0.03],
              [x1 + 0.04, 0.004, zb + dz * 0.036],
            ],
            0.003,
            { color: PAL.leather, materialType: MAT_LEATHER, segs: 12, sides: 4, plumMask: 0.25 }
          );
        }
      }
    },
  },

  // The tavern's games: two bone dice, their pips drilled as ring and dot and filled with red, and four
  // knucklebones of sheep, polished by hands.
  bone_dice_knucklebones: {
    view: { yaw: 0.5, pitch: 0.5 },
    build: (g) => {
      const BONE = col(ITEM_PAL.ivory);
      const BONE_D = col(CUL.boneAged);
      const BONE_DD = col("#a98f62");
      const SPOTS: readonly (readonly (readonly [number, number])[])[] = [
        [],
        [[0, 0]],
        [
          [-1, -1],
          [1, 1],
        ],
        [
          [-1, -1],
          [0, 0],
          [1, 1],
        ],
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ],
        [
          [-1, -1],
          [1, -1],
          [0, 0],
          [-1, 1],
          [1, 1],
        ],
        [
          [-1, -1],
          [1, -1],
          [-1, 0],
          [1, 0],
          [-1, 1],
          [1, 1],
        ],
      ];
      // each face: its value, its outward normal, and the two axes its pips are laid out on
      const FACES: readonly { n: V3; u: V3; v: V3; value: number }[] = [
        { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1], value: 5 },
        { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], value: 2 },
        { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], value: 3 },
        { n: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0], value: 4 },
        { n: [1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], value: 1 },
        { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], value: 6 },
      ];
      const die = (pos: V3, rot: V3, size: number): void => {
        const at = placed(pos, rot);
        const h = size / 2;
        g.box(size, size, size, size * 0.13, { color: g.tone(ITEM_PAL.ivory, 0.02), topColor: PAL.boneBright, bottomColor: CUL.boneAged, materialType: MAT_ORGANIC, pos, rot, plumMask: 0.15, bevelBoost: 1.3 });
        for (const f of FACES) {
          const N = at.d(f.n[0], f.n[1], f.n[2]);
          for (const [a, b] of SPOTS[f.value]) {
            const d = size * 0.27;
            const q: V3 = [f.n[0] * (h + 0.0004) + f.u[0] * a * d + f.v[0] * b * d, f.n[1] * (h + 0.0004) + f.u[1] * a * d + f.v[1] * b * d, f.n[2] * (h + 0.0004) + f.u[2] * a * d + f.v[2] * b * d];
            const P = at.p(q[0], q[1], q[2]);
            // a ring and a dot, cut with a centre-bit and rubbed full of red
            g.ring(P, N, size * 0.086, size * 0.027, { color: g.tone(PAL.madderDark, 0.03), materialType: MAT_PAINT, plumMask: 0.1, sides: 4, segs: 9, scale: [1, 1, 0.3] });
            g.rivet(P, N, size * 0.034, { color: PAL.madderDark, materialType: MAT_PAINT, plumMask: 0.1, height: size * 0.008 });
          }
        }
      };
      die([-0.105, 0.052, -0.07], [0, 0.32, 0], 0.104);
      die([0.03, 0.05, -0.1], [Math.PI / 2, 0, 0.75], 0.1);
      // an astragalus: two knuckles at each end with the groove of the joint between them, a waist, a hollow back
      const talus = (pos: V3, rot: V3, s: number, seed: number): void => {
        const shape = (th: number, ph: number): { h: number; pit: number } => {
          const sn = Math.sin(ph * Math.PI);
          const X = Math.sin(th) * sn;
          const Zz = Math.cos(th) * sn;
          const ends = smoothstep(0.4, 0.95, Math.abs(X));
          const groove = ends * bell(Zz, 0, 0.3);
          const waist = bell(X, 0, 0.32) * Math.pow(Math.abs(Zz), 1.5);
          const hollow = bell(X, 0, 0.42) * bell(Zz, 0, 0.5) * smoothstep(0.5, 0.85, ph);
          return { h: -0.3 * groove - 0.2 * waist - 0.34 * hollow + 0.1 * ends * (1 - bell(Zz, 0, 0.3)) + 0.05 * (vnoise(X * 3 + seed, Zz * 3 + ph * 4, seed) - 0.5), pit: clamp(groove + hollow * 0.9 + waist * 0.4, 0, 1) };
        };
        orb(g, [0, 0, 0], [0.066 * s, 0.031 * s, 0.038 * s], {
          color: ITEM_PAL.ivory,
          materialType: MAT_ORGANIC,
          nu: 24,
          nv: 14,
          pos,
          rot,
          plumMask: 0.15,
          bump: (th, ph) => shape(th, ph).h,
          // yellow-brown in the hollows where grease gathers, pale and bright on the knuckles
          paint: (th, ph) => {
            const f = shape(th, ph);
            return BONE.clone().lerp(BONE_D, 0.3 + 0.4 * vnoise(th * 3 + seed, ph * 9, seed + 2)).lerp(BONE_DD, f.pit * 0.75).lerp(col(PAL.boneBright), clamp(f.h * 6, 0, 0.6));
          },
          crease: (th, ph) => -0.5 * shape(th, ph).pit,
        });
      };
      talus([-0.125, 0.027, 0.085], [0, 0.5, 0], 1, 3);
      talus([0.0, 0.034, 0.075], [Math.PI / 2, 0, 0.9], 0.95, 8);
      talus([0.13, 0.027, 0.02], [Math.PI, -0.7, 0], 1.02, 13);
      talus([0.105, 0.03, 0.135], [0.5 * Math.PI, 0, -0.5], 0.9, 21);
    },
  },

  // Latrunculi mid-game: squares of two marbles set in a bed inside a walnut frame, glass counters of
  // white and black on them, one black hemmed between two whites, the taken pieces beside the board.
  latrunculi_board: {
    view: { yaw: 0.42, pitch: 0.74 },
    build: (g) => {
      const N = 8;
      const CELL = 0.05;
      const HALF = (N * CELL) / 2;
      const ZC = -0.02;
      // the bed the squares are set in shows as the dark lines between them
      g.slab(HALF * 2 + 0.006, 0.03, HALF * 2 + 0.006, { color: ITEM_PAL.basaltDark, materialType: MAT_EARTH, pos: [0, 0.017, ZC], plumMask: 0.2 });
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const pale = (i + j) % 2 === 0;
          const c = g.tone(pale ? CUL.giallo : CUL.bardiglio, 0.035);
          g.slab(CELL - 0.0045, 0.008, CELL - 0.0045, { color: c, topColor: toneHex(c, 0.03), materialType: MAT_EARTH, pos: [-HALF + (i + 0.5) * CELL, 0.0345 + 0.0006 * ((i * 7 + j * 3) % 3), ZC - HALF + (j + 0.5) * CELL], plumMask: 0.15, bevelBoost: 2.2 });
        }
      }
      // the frame: four boards, the long ones lapped over the short, a bronze stud in each corner
      const FW = 0.036;
      const out = HALF + FW;
      for (const s of [-1, 1] as const) {
        g.box(out * 2, 0.046, FW, 0.006, { color: g.tone(PAL.walnut, 0.03), topColor: PAL.oak, bottomColor: PAL.walnut, materialType: MAT_ORGANIC, pos: [0, 0.023, ZC + s * (HALF + FW / 2)], rot: [0, 0, 0], plumMask: 0.25, bevelBoost: 1.3 });
        g.box(FW, 0.044, HALF * 2, 0.006, { color: g.tone(PAL.walnut, 0.03), topColor: PAL.oak, bottomColor: PAL.walnut, materialType: MAT_WOOD_Z, pos: [s * (HALF + FW / 2), 0.022, ZC], plumMask: 0.25, bevelBoost: 1.3 });
        for (const t of [-1, 1] as const) g.rivet([s * (HALF + FW / 2), 0.046, ZC + t * (HALF + FW / 2)], [0, 1, 0], 0.0095, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.005 });
      }
      // counters: drops of glass, flat underneath
      const counter = (x: number, y: number, z: number, white: boolean, rot?: V3): void => {
        const c = white ? g.tone(ITEM_PAL.pearl, 0.02) : g.tone(CUL.obsidian, 0.02);
        g.lathe(
          [
            [0, 0],
            [0.019, 0],
            [0.0215, 0.004],
            [0.018, 0.0105],
            [0.009, 0.0148],
            [0, 0.0158],
          ],
          12,
          { color: c, topColor: white ? "#f7f3ea" : CUL.obsidianGlint, bottomColor: white ? "#cfc7b6" : "#17171b", materialType: MAT_GLASS, pos: [x, y, z], rot, plumMask: 0.1, bevelBoost: 1.6 }
        );
      };
      const sq = (i: number, j: number): [number, number] => [-HALF + (i + 0.5) * CELL, ZC - HALF + (j + 0.5) * CELL];
      const WHITE: readonly (readonly [number, number])[] = [
        [0, 6],
        [1, 7],
        [2, 5],
        [3, 4],
        [5, 4],
        [4, 6],
        [6, 6],
        [7, 7],
        [5, 2],
      ];
      const BLACK: readonly (readonly [number, number])[] = [
        [0, 1],
        [1, 0],
        [2, 2],
        [4, 4],
        [3, 1],
        [6, 1],
        [7, 2],
        [5, 0],
        [1, 3],
      ];
      for (const [i, j] of WHITE) {
        const [x, z] = sq(i, j);
        counter(x + (g.rnd() - 0.5) * 0.008, 0.039, z + (g.rnd() - 0.5) * 0.008, true);
      }
      for (const [i, j] of BLACK) {
        const [x, z] = sq(i, j);
        counter(x + (g.rnd() - 0.5) * 0.008, 0.039, z + (g.rnd() - 0.5) * 0.008, false);
      }
      // the taken pieces, set down off the board
      const zf = ZC + out + 0.034;
      counter(0.1, 0, zf, false);
      counter(0.146, 0, zf + 0.008, false);
      counter(0.122, 0.0145, zf + 0.004, true, [0.2, 0, 0.12]);
      counter(-0.15, 0, zf + 0.004, true);
    },
  },

  // A tragic mask of painted terracotta: the high onkos of hair in rolled locks, brows drawn up in grief,
  // the eyes and the wide mouth cut right through. It stands on its chin and side locks against a strut.
  tragic_mask: {
    view: { yaw: 0.36, pitch: 0.16 },
    build: (g) => {
      const at = placed([0, 0.034, 0.012], [-0.16, 0, 0]);
      const H = 0.27;
      const D = 0.08;
      const FLESH = col(CUL.flesh);
      const FLESH_D = col("#cdb48e");
      const CLAY = col(ITEM_PAL.terracotta);
      const RED = col(ITEM_PAL.samian);
      const widthAt = (v: number): number => lerp(0.058, 0.106, smoothstep(0, 0.42, v)) * (1 - 0.1 * smoothstep(0.75, 1, v));
      const depth = (s: number, v: number): number => D * Math.pow(Math.max(0, 1 - s * s), 0.62) * (0.72 + 0.28 * Math.sin(Math.PI * clamp(v * 0.9 + 0.05, 0, 1)));
      /** how far inside an eye hole (X, Y) is: > 0 inside, about -1 a lid's width outside */
      const eye = (X: number, Y: number): number => {
        const dx = Math.abs(X) - 0.047;
        const dy = Y - 0.158;
        // the long axis falls toward the temple: the outer corners droop
        const a = dx * Math.cos(0.3) - dy * Math.sin(0.3);
        const b = dx * Math.sin(0.3) + dy * Math.cos(0.3);
        return 1 - Math.hypot(a / 0.032, b / 0.019);
      };
      /** the same for the mouth: a wide opening, arched above, its corners dragged down */
      const mouth = (X: number, Y: number): number => {
        const mx = Math.abs(X) / 0.05;
        const topY = 0.088 - 0.032 * mx * mx;
        const botY = 0.03 + 0.012 * mx * mx;
        return Math.min((Y - botY) / 0.008, (topY - Y) / 0.008, (1 - mx) / 0.16);
      };
      const browY = (X: number): number => 0.184 + 0.027 * (1 - clamp(Math.abs(X) / 0.088, 0, 1));
      const relief = (X: number, Y: number): { h: number; worn: number; deep: number; lip: number } => {
        const ax = Math.abs(X);
        const tipness = smoothstep(0.202, 0.118, Y);
        const nose = Y > 0.1 && Y < 0.205 ? (0.3 + 0.7 * tipness) * smoothstep(0.1, 0.112, Y) * Math.exp(-Math.pow(X / (0.0105 + 0.007 * tipness), 2)) : 0;
        const wings = bell(ax, 0.0175, 0.008) * bell(Y, 0.114, 0.009);
        const brow = bell(Y, browY(X), 0.0095) * smoothstep(0.006, 0.02, ax) * (1 - smoothstep(0.082, 0.098, ax));
        const furrow = bell(X, 0, 0.006) * bell(Y, 0.2, 0.016);
        const lines = (bell(Y, 0.229 + 0.006 * Math.cos(X * 34), 0.0045) + bell(Y, 0.246 + 0.005 * Math.cos(X * 30 + 1), 0.0045)) * (1 - smoothstep(0.06, 0.085, ax));
        const e = eye(X, Y);
        const lid = bell(e, -0.3, 0.26);
        const cheek = bell(ax, 0.06, 0.026) * bell(Y, 0.112, 0.03);
        const fold = Y > 0.058 && Y < 0.118 ? bell(ax - (0.022 + (0.118 - Y) * 0.56), 0, 0.006) : 0;
        const lip = bell(mouth(X, Y), -0.55, 0.5);
        const chin = bell(X, 0, 0.03) * bell(Y, 0.012, 0.014);
        return {
          h: 0.038 * nose + 0.011 * wings + 0.012 * brow - 0.004 * furrow - 0.0036 * lines + 0.0065 * lid + 0.009 * cheek - 0.005 * fold + 0.0115 * lip + 0.009 * chin,
          worn: clamp(nose * 0.9 + brow * 0.8 + cheek * 0.5 + chin * 0.6 + lip * 0.3, 0, 1),
          deep: clamp(furrow + lines + fold + bell(e, -0.75, 0.2) * 0.5, 0, 1),
          lip,
        };
      };
      pierced(
        g,
        40,
        44,
        (u, v, out) => {
          const s = u * 2 - 1;
          const X = s * widthAt(v);
          const Y = v * H;
          out.set(X, Y, depth(s, v) + relief(X, Y).h);
        },
        {
          color: CUL.flesh,
          materialType: MAT_EARTH,
          pos: at.pos,
          rot: at.rot,
          plumMask: 0.2,
          thickness: 0.009,
          inner: ITEM_PAL.terracottaDark,
          hole: (u, v) => {
            const X = (u * 2 - 1) * widthAt(v);
            const Y = v * H;
            return eye(X, Y) > 0.2 || mouth(X, Y) > 0.5;
          },
          // flesh colour brushed over the fired clay, gone from everything that stands out; red on the lips
          paint: (u, v, p) => {
            const X = (u * 2 - 1) * widthAt(v);
            const Y = v * H;
            const f = relief(X, Y);
            const c = FLESH.clone().lerp(FLESH_D, vnoise(p.x * 16, p.y * 16, 4) * 0.5 + f.deep * 0.6);
            c.lerp(RED, clamp(f.lip * 0.75 + bell(Math.abs(X), 0.06, 0.02) * bell(Y, 0.112, 0.022) * 0.3, 0, 0.8));
            return c.lerp(CLAY, clamp(f.worn * 0.75 * (0.5 + 0.7 * vnoise(p.x * 40, p.y * 40, 9)) + smoothstep(0.55, 0.75, vnoise(p.x * 22 + 5, p.y * 22, 12)) * 0.4, 0, 0.85));
          },
          crease: (u, v) => {
            const X = (u * 2 - 1) * widthAt(v);
            const f = relief(X, v * H);
            return -0.6 * f.deep + 0.45 * f.worn;
          },
          rub: (u, v) => {
            const X = (u * 2 - 1) * widthAt(v);
            return 0.6 * relief(X, v * H).worn;
          },
        }
      );
      // smooth rims round the cut openings: a rolled cord of clay laid over the grid's steps
      const onFace = (X: number, Y: number): V3 => at.p(X, Y, depth(X / widthAt(Y / H), Y / H) + relief(X, Y).h + 0.0012);
      const rimSpec = { color: g.tone(CUL.flesh, 0.02), topColor: "#efdfc0", bottomColor: ITEM_PAL.terracotta, materialType: MAT_EARTH, plumMask: 0.2, bevelBoost: 1.6 } as const;
      for (const sx of [-1, 1] as const) {
        const loop: V3[] = [];
        for (let k = 0; k <= 20; k++) {
          const tt = (k / 20) * TAU;
          const aa = Math.cos(tt) * 0.032 * 0.84;
          const bb = Math.sin(tt) * 0.019 * 0.84;
          const dx = aa * Math.cos(0.3) + bb * Math.sin(0.3);
          const dy = -aa * Math.sin(0.3) + bb * Math.cos(0.3);
          loop.push(onFace(sx * (0.047 + dx), 0.158 + dy));
        }
        g.cord(loop, 0.0046, { ...rimSpec, segs: 44, sides: 6 });
      }
      const ml: V3[] = [];
      for (let k = 0; k <= 14; k++) {
        const mx = -0.93 + (1.86 * k) / 14;
        ml.push(onFace(mx * 0.05, 0.088 - 0.032 * mx * mx - 0.0045));
      }
      for (let k = 14; k >= 0; k--) {
        const mx = -0.93 + (1.86 * k) / 14;
        ml.push(onFace(mx * 0.05, 0.03 + 0.012 * mx * mx + 0.003));
      }
      ml.push(ml[0]);
      g.cord(ml, 0.0052, { ...rimSpec, color: g.tone(CUL.flesh, 0.02), bottomColor: ITEM_PAL.samian, segs: 70, sides: 6 });
      // the brows, modelled on and painted dark: drawn up to the middle, as the grieving hero's are
      for (const sx of [-1, 1] as const) {
        const pts: V3[] = [];
        for (let i = 0; i <= 6; i++) {
          const X = sx * lerp(0.011, 0.092, i / 6);
          const Y = browY(X) + 0.002;
          const v = Y / H;
          pts.push(at.p(X, Y, depth(X / widthAt(v), v) + relief(X, Y).h + 0.001));
        }
        g.cord(pts, (t) => 0.0062 * (1 - 0.45 * t), { color: CUL.hairPaint, topColor: ITEM_PAL.terracottaDark, materialType: MAT_EARTH, segs: 14, sides: 5, plumMask: 0.2, bevelBoost: 1.5 });
      }
      // the onkos: a tall arched body of hair over the brow, faced with rolled locks, more hanging by the cheeks
      const HAIR = col(CUL.hairPaint);
      orb(g, [0, 0, 0], [0.12, 0.108, 0.072], {
        color: CUL.hairPaint,
        materialType: MAT_EARTH,
        nu: 20,
        nv: 12,
        pos: at.p(0, 0.3, -0.008),
        rot: at.rot,
        plumMask: 0.2,
        bump: (th, ph) => 0.16 * bell(wrap(th), 0, 0.7) * smoothstep(0.55, 1, ph),
        paint: (_th, _ph, p) => HAIR.clone().lerp(CLAY, smoothstep(0.55, 0.8, vnoise(p.x * 20, p.y * 20 + p.z * 11, 6)) * 0.5),
      });
      const lock = (pts: V3[], r: number, tone: number): void => {
        const c = toneHex(CUL.hairPaint, tone);
        g.cord(pts, (t) => r * (1 + 0.1 * Math.sin(t * 13 + tone * 90)) * (1 - 0.3 * smoothstep(0.8, 1, t)), { color: c, topColor: mixHex(c, ITEM_PAL.terracotta, 0.4), bottomColor: toneHex(c, -0.04), materialType: MAT_EARTH, segs: 12, sides: 6, plumMask: 0.2, bevelBoost: 1.6 });
      };
      // seven great rolled locks up the front of the onkos
      for (let i = 0; i < 7; i++) {
        const fx = lerp(-1, 1, i / 6);
        const f2 = fx * fx;
        lock(
          [at.p(fx * 0.098, 0.262 - 0.02 * f2, 0.066 * Math.sqrt(1 - 0.7 * f2) + 0.008), at.p(fx * 0.1, 0.33 - 0.03 * f2, 0.077 - 0.045 * f2), at.p(fx * 0.082, 0.398 - 0.05 * f2, 0.046 - 0.04 * f2), at.p(fx * 0.06, 0.414 - 0.05 * f2, -0.02)],
          0.0205,
          (g.rnd() - 0.5) * 0.05
        );
      }
      // and two heavy side locks a cheek, ending in curls
      for (const sx of [-1, 1] as const) {
        for (let j = 0; j < 2; j++) {
          const x = sx * (0.112 + 0.02 * j);
          lock([at.p(x * 0.92, 0.262 - 0.01 * j, 0.012 - 0.012 * j), at.p(x, 0.19, -0.004 - 0.012 * j), at.p(x * 1.03, 0.115, -0.008 - 0.012 * j), at.p(x * 0.97, 0.062 + 0.02 * j, -0.004 - 0.012 * j)], 0.0185, (g.rnd() - 0.5) * 0.05);
        }
      }
      // the back of the head: a closed hollow shell of clay painted dark, and the cord that ties it on
      const backRows: HullRow[] = [0, 0.04, 0.11, 0.2, 0.26, 0.295, 0.318].map((y) => {
        const w = widthAt(y / H) + 0.003;
        const k = y < 0.03 ? 0.7 : y > 0.28 ? 0.85 : 1;
        return { y, a: w * (y > 0.3 ? 0.5 : 1), b: w * 0.95 * k * (y > 0.3 ? 0.5 : 1), z: -0.002 };
      });
      hull(g, backRows, {
        color: "#4a392f",
        materialType: MAT_EARTH,
        nu: 22,
        sub: 3,
        n: 2.2,
        arc: [Math.PI / 2 - 0.08, (3 * Math.PI) / 2 + 0.08],
        thickness: 0.008,
        innerColor: "#2b211b",
        pos: at.pos,
        rot: at.rot,
        plumMask: 0.2,
        paint: (_th, _v, p) => col("#4a392f").lerp(col("#6a5040"), smoothstep(0.5, 0.8, vnoise(p.x * 25 + 3, p.y * 25 + p.z * 11, 8)) * 0.5),
      });
      g.cord([at.p(-0.108, 0.15, -0.004), at.p(-0.092, 0.15, -0.085), at.p(0, 0.15, -0.123), at.p(0.092, 0.15, -0.085), at.p(0.108, 0.15, -0.004)], 0.0042, { color: PAL.hempDark, topColor: PAL.hemp, materialType: MAT_HAIR, segs: 36, sides: 5, plumMask: 0.2 });
      for (const sx of [-1, 1] as const) g.ring(at.p(sx * 0.108, 0.15, -0.004), at.d(1, 0, 0), 0.0075, 0.0028, { color: g.tone(ITEM_PAL.terracottaDark, 0.03), materialType: MAT_EARTH, plumMask: 0.2, sides: 5, segs: 10 });
      // the block it stands on
      g.box(0.15, 0.03, 0.11, 0.005, { color: g.tone(PAL.oak, 0.03), topColor: PAL.ash, materialType: MAT_ORGANIC, pos: [0, 0.015, -0.01], plumMask: 0.25, bevelBoost: 1.4 });
    },
  },


  // A whipping top: turned ash banded in madder and woad, an iron peg in its point, lying where it fell
  // with the whip that drives it, the thong still wound twice round its waist.
  wooden_spinning_top: {
    view: { yaw: -0.35, pitch: 0.4 },
    build: (g) => {
      const R = 0.112;
      const LC = 0.166;
      const tilt = Math.atan2(LC, R);
      const at = placed([-0.125, 0.011, -0.03], [0, 0, -tilt]);
      const ASH = col(PAL.ash);
      const ASH_L = col(PAL.ashBright);
      const MADDER = col(PAL.madder);
      const WOAD = col(PAL.woad);
      const BONEC = col(PAL.bone);
      const profile: readonly (readonly [number, number])[] = [
        [0.011, 0.016],
        [0.03, 0.045],
        [0.066, 0.096],
        [0.1, 0.146],
        [R, LC],
        [0.1145, 0.19],
        [0.113, 0.238],
        [0.102, 0.26],
        [0.064, 0.273],
        [0.024, 0.277],
        [0.022, 0.288],
        [0.028, 0.298],
        [0.022, 0.311],
        [0, 0.315],
      ];
      // painted bands, by height along the top: [from, to, colour]
      const bands: readonly [number, number, THREE.Color][] = [
        [0.058, 0.082, WOAD],
        [0.1, 0.14, MADDER],
        [0.174, 0.196, MADDER],
        [0.2, 0.208, BONEC],
        [0.212, 0.244, WOAD],
        [0.262, 0.271, MADDER],
      ];
      turned(g, profile, {
        color: PAL.ash,
        materialType: MAT_ORGANIC,
        segs: 40,
        rows: 56,
        wobble: 0.004,
        pos: at.pos,
        rot: at.rot,
        plumMask: 0.2,
        cuts: bands.flatMap(([a, b]) => [a, b]),
        // grooves the turner cut either side of the bands
        relief: (v) => -0.0022 * (bell(v, 0.305, 0.008) + bell(v, 0.5, 0.008) + bell(v, 0.72, 0.008)),
        paint: (_v, th, y) => {
          const c = ASH.clone().lerp(ASH_L, ringNoise(th, 2, y * 30, 3) * 0.5);
          for (const [a, b, bc] of bands) {
            if (y < a || y > b) continue;
            // the paint is knocked off in flakes where the top has skidded on stone: most at its widest
            const flake = smoothstep(0.52, 0.66, ringNoise(th, 7, y * 60, 11) + bell(y, LC, 0.03) * 0.3);
            c.lerp(bc, 0.92 * (1 - flake * 0.9));
          }
          return c;
        },
        crease: (_v, th, y) => 0.5 * smoothstep(0.5, 0.7, ringNoise(th, 7, y * 60, 11)) * bell(y, LC + 0.01, 0.05) - 0.3 * bell(y, 0.279, 0.006),
      });
      // the iron peg in its point
      turned(
        g,
        [
          [0, 0],
          [0.0055, 0.004],
          [0.0095, 0.014],
          [0.0125, 0.02],
        ],
        { color: PAL.ironDark, topColor: PAL.iron, bottomColor: PAL.ironBright, materialType: MAT_METAL, segs: 10, rows: 6, wobble: 0, pos: at.pos, rot: at.rot, plumMask: 0.2, bevelBoost: 1.5 }
      );
      // the whip: a hazel switch, the thong whipped to its end
      const sA: V3 = [-0.21, 0.011, 0.165];
      const sB: V3 = [0.17, 0.011, 0.128];
      g.cord([sA, [-0.02, 0.012, 0.152], sB], (t) => lerp(0.0105, 0.0062, t), { color: g.tone(PAL.oak, 0.03), topColor: PAL.ash, materialType: MAT_ORGANIC, segs: 20, sides: 6, plumMask: 0.25 });
      for (let j = 0; j < 4; j++) {
        const t = 0.9 + j * 0.022;
        g.ring([lerp(sA[0], sB[0], t), 0.0115, lerp(sA[2], sB[2], t) - 0.001], [1, 0, -0.1], 0.0082, 0.0026, { color: g.tone(PAL.rawhide, 0.04), materialType: MAT_LEATHER, plumMask: 0.25, sides: 4, segs: 8 });
      }
      // the thong: from the switch across the table, up onto the top and twice round it
      const thong: V3[] = [
        [0.168, 0.014, 0.128],
        [0.19, 0.005, 0.09],
        [0.15, 0.004, 0.05],
        [0.07, 0.004, 0.075],
        [0.0, 0.004, 0.1],
      ];
      const turns = 2.1;
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const a = 0.9 + t * turns * TAU;
        const y = lerp(0.118, 0.142, t);
        const r = lerp(0.08, 0.098, t) + 0.0045;
        thong.push(at.p(Math.cos(a) * r, y, Math.sin(a) * r));
      }
      g.cord(thong, 0.0036, { color: PAL.rawhide, topColor: toneHex(PAL.rawhide, 0.05), bottomColor: PAL.leather, materialType: MAT_LEATHER, segs: 120, sides: 5, plumMask: 0.25 });
    },
  },

  // A paternoster of the Roman middle ages laid on the table: a loop of thirty boxwood-brown beads on a
  // hemp cord with a bone pater every tenth, the cord's tail running down through three beads to a small
  // cross of dark wood, its arms capped in old silver, a carnelian at the crossing and a gilt edge.
  rosary_cross: {
    view: { yaw: 0, pitch: 0.95 },
    build: (g) => {
      const BR = 0.0165;
      const CY = -0.105;
      const RX = 0.17;
      const RZ = 0.122;
      // the loop falls a little out of true, sagging where the tail pulls it
      const at = (t: number): V3 => {
        const a = t * TAU;
        const k = 1 + 0.045 * Math.sin(a * 2 + 0.7) + 0.03 * Math.sin(a * 3) + 0.05 * bell(wrap(a - Math.PI), 0, 0.9);
        return [Math.sin(a) * RX * k, 0, CY - Math.cos(a) * RZ * k];
      };
      beadLoop(g, at, 30, BR, "#5e4430", 10, "#cfc3a4");
      // the tail: the cord from the loop's foot through three beads and a bone pater to the cross
      const foot = at(0.5);
      const tz0 = foot[2] + 0.004;
      g.cord([[foot[0], BR * 0.95, tz0], [0, BR * 0.95, tz0 + 0.05], [0, BR * 0.95, tz0 + 0.115], [0, 0.011, tz0 + 0.16]], 0.0032, { color: PAL.hempDark, materialType: MAT_HAIR, segs: 20, sides: 4, plumMask: 0.2 });
      for (let i = 0; i < 3; i++) {
        const z = tz0 + 0.026 + i * 0.027;
        const c = g.tone("#5e4430", 0.05);
        g.blob([0, BR, z], [BR, BR * 0.92, BR], { color: c, topColor: toneHex(c, 0.1), bottomColor: toneHex(c, -0.08), materialType: MAT_ORGANIC, plumMask: 0.15, segs: 7, bevelBoost: 2.2 });
      }
      g.blob([0, BR * 1.38, tz0 + 0.11], [BR * 1.38, BR * 1.3, BR * 1.38], { color: "#cfc3a4", topColor: "#e0d6bb", bottomColor: "#a89d82", materialType: MAT_GLASS, plumMask: 0.15, segs: 8, bevelBoost: 2.2 });
      // the cross: dark wood, arms capped in worn silver, laid flat
      const CZ = tz0 + 0.16 + 0.075;
      const W = 0.028;
      const Y0 = 0.0115;
      const T = 0.019;
      const LEN = 0.15;
      const ARM = 0.118;
      const SIL = CUL.silverOld;
      const wood = (w: number, d: number, x: number, z: number, rot: V3 = [0, 0, 0]): void => g.box(w, T, d, 0.004, { color: g.tone(PAL.walnut, 0.04), topColor: PAL.oakDark, materialType: MAT_WOOD_Z, pos: [x, Y0, z], rot, plumMask: 0.2, bevelBoost: 1.4 });
      wood(W, LEN, 0, CZ);
      g.box(ARM, T, W, 0.004, { color: g.tone(PAL.walnut, 0.04), topColor: PAL.oakDark, materialType: MAT_WOOD_Z, pos: [0, Y0, CZ - 0.016], plumMask: 0.2, bevelBoost: 1.4 });
      const cap = (w: number, d: number, x: number, z: number): void => g.box(w, T + 0.004, d, 0.0035, { color: g.tone(SIL, 0.03), topColor: CUL.silverBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [x, Y0, z], plumMask: 0.15, bevelBoost: 1.5 });
      cap(W + 0.004, 0.022, 0, CZ - LEN / 2 + 0.011);
      cap(W + 0.004, 0.022, 0, CZ + LEN / 2 - 0.011);
      cap(0.022, W + 0.004, -ARM / 2 + 0.011, CZ - 0.016);
      cap(0.022, W + 0.004, ARM / 2 - 0.011, CZ - 0.016);
      // a gilt edge: two thin strips down the upright's top face
      for (const s of [-1, 1] as const) g.slab(0.0026, 0.0018, LEN - 0.05, { color: CUL.oldGold, topColor: CUL.oldGoldB, materialType: MAT_BRONZE, pos: [s * (W / 2 - 0.0032), Y0 + T / 2 + 0.0006, CZ + 0.002], plumMask: 0.15 });
      for (const s of [-1, 1] as const) g.slab(ARM - 0.05, 0.0018, 0.0026, { color: CUL.oldGold, topColor: CUL.oldGoldB, materialType: MAT_BRONZE, pos: [0, Y0 + T / 2 + 0.0006, CZ - 0.016 + s * (W / 2 - 0.0032)], plumMask: 0.15 });
      cabochon(g, [0, Y0 + T / 2, CZ - 0.016], 0.0105, CUL.carnelian, CUL.carnelianBright);
      // the hanging eye the cord is knotted through
      g.ring([0, Y0, CZ - LEN / 2 - 0.004], [0, 1, 0], 0.0075, 0.0026, { color: SIL, topColor: CUL.silverBright, materialType: MAT_METAL, plumMask: 0.15, sides: 5, segs: 10 });
    },
  },
};
