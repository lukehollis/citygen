// Inventory items: the catalog's "currency" category: the purse, the coins of Rome from the weighed bronze
// of the kings to the Commune's silver penny, the tokens of the dole and the arena, and the goods that
// passed for money (salt, bullion, dye, silk, incense). See ./itemKit for the conventions every item follows.
//
// Coins are the game's money and are seen constantly, so each is drawn as one large coin standing with its
// obverse to the viewer among a few fellows, and told from the others by metal, thickness and device. A
// device is real low relief (see `pillow`, `stroke`, `legend`): painted devices smear to blotches.
import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import type { PartColorSpec } from "../romanCharacterRig";
import {
  clamp,
  col,
  leaf,
  lerp,
  MAT_BRONZE,
  MAT_EARTH,
  MAT_GLASS,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_SKIN_CLAY,
  MAT_TEXTILE,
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
  LAID_X,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;

type P2 = readonly [number, number];

// --- a piece's own frame ------------------------------------------------------------------------------

type Turn = readonly ["x" | "y" | "z", number];
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const _fv = new THREE.Vector3();
const _fq = new THREE.Quaternion();
const _fe = new THREE.Euler();

/**
 * Where a piece sits and how it is turned. A coin, a token or a shell is modelled in its own space (a
 * coin's face is its XY plane, +Z out of the obverse) and everything on it is placed through its frame.
 */
class Frame {
  /** Euler XYZ of the frame, for a part's `rot` */
  readonly rot: V3;
  constructor(
    readonly pos: V3,
    readonly q: THREE.Quaternion
  ) {
    const e = new THREE.Euler().setFromQuaternion(q, "XYZ");
    this.rot = [e.x, e.y, e.z];
  }
  /** `turns` are applied in the order given: the first is the piece's own, the last the world's */
  static of(pos: V3, ...turns: Turn[]): Frame {
    const q = new THREE.Quaternion();
    for (const [axis, a] of turns) q.premultiply(_fq.setFromAxisAngle(AXES[axis], a));
    return new Frame(pos, q);
  }
  /** a point of the piece, in the item's space */
  p(x: number, y: number, z = 0): V3 {
    _fv.set(x, y, z).applyQuaternion(this.q);
    return [this.pos[0] + _fv.x, this.pos[1] + _fv.y, this.pos[2] + _fv.z];
  }
  /** a direction of the piece, in the item's space */
  d(x: number, y: number, z: number): V3 {
    _fv.set(x, y, z).applyQuaternion(this.q);
    return [_fv.x, _fv.y, _fv.z];
  }
  /** Euler XYZ of a part turned by `local` in the piece's own space */
  r(local: V3): V3 {
    _fq.setFromEuler(_fe.set(local[0], local[1], local[2], "XYZ")).premultiply(this.q);
    _fe.setFromQuaternion(_fq, "XYZ");
    return [_fe.x, _fe.y, _fe.z];
  }
  /** a frame within this one: moved to `at`, then turned in its own space */
  local(at: V3, ...turns: Turn[]): Frame {
    const q = new THREE.Quaternion();
    for (const [axis, a] of turns) q.premultiply(_fq.setFromAxisAngle(AXES[axis], a));
    return new Frame(this.p(at[0], at[1], at[2]), this.q.clone().multiply(q));
  }
}

// --- outlines -----------------------------------------------------------------------------------------

/** A smooth closed curve through `pts`, u in 0..1 (it passes through point i at u = i / n). */
function closedCurve(pts: readonly P2[]): (u: number) => [number, number] {
  const n = pts.length;
  return (u) => {
    const f = (((u % 1) + 1) % 1) * n;
    const i = Math.floor(f) % n;
    const t = f - Math.floor(f);
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const t2 = t * t;
    const t3 = t2 * t;
    const w0 = -0.5 * t3 + t2 - 0.5 * t;
    const w1 = 1.5 * t3 - 2.5 * t2 + 1;
    const w2 = -1.5 * t3 + 2 * t2 + 0.5 * t;
    const w3 = 0.5 * t3 - 0.5 * t2;
    return [p0[0] * w0 + p1[0] * w1 + p2[0] * w2 + p3[0] * w3, p0[1] * w0 + p1[1] * w1 + p2[1] * w2 + p3[1] * w3];
  };
}

/** The same with straight sides (cross arms, steps, bars). */
function closedPoly(pts: readonly P2[]): (u: number) => [number, number] {
  const n = pts.length;
  return (u) => {
    const f = (((u % 1) + 1) % 1) * n;
    const i = Math.floor(f) % n;
    const t = f - Math.floor(f);
    const a = pts[i];
    const b = pts[(i + 1) % n];
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  };
}

/** A rectangle with rounded corners, walked evenly along its edge, counter-clockwise from the middle of its right side. */
function roundRect(hx: number, hy: number, r: number): (u: number) => [number, number] {
  const sx = hx - r;
  const sy = hy - r;
  const arc = (Math.PI / 2) * r;
  const legs = [sy, arc, 2 * sx, arc, 2 * sy, arc, 2 * sx, arc, sy];
  const total = legs.reduce((a, b) => a + b, 0);
  return (u) => {
    let d = (((u % 1) + 1) % 1) * total;
    let k = 0;
    while (k < legs.length - 1 && d > legs[k]) d -= legs[k++];
    const t = legs[k] > 0 ? d / legs[k] : 0;
    const a = t * (Math.PI / 2);
    switch (k) {
      case 0:
        return [hx, t * sy];
      case 1:
        return [sx + Math.cos(a) * r, sy + Math.sin(a) * r];
      case 2:
        return [sx - t * 2 * sx, hy];
      case 3:
        return [-sx - Math.sin(a) * r, sy + Math.cos(a) * r];
      case 4:
        return [-hx, sy - t * 2 * sy];
      case 5:
        return [-sx - Math.cos(a) * r, -sy - Math.sin(a) * r];
      case 6:
        return [-sx + t * 2 * sx, -hy];
      case 7:
        return [sx + Math.sin(a) * r, -sy - Math.cos(a) * r];
      default:
        return [hx, -sy + t * sy];
    }
  };
}

// --- plates: anything cut, cast or pressed flat with an outline of its own -------------------------------

interface PlateAt {
  /** -1 the back face, 0 the edge, 1 the front face */
  face: -1 | 0 | 1;
  /** 0 on the outline .. 1 at the centre */
  t: number;
  u: number;
  /** -1 back .. 1 front */
  s: number;
  x: number;
  y: number;
}

interface PlateSpec extends PartColorSpec {
  /** the outline at u (0..1), counter-clockwise seen from the front, in the plate's own XY plane */
  outline: (u: number) => readonly [number, number];
  nu: number;
  thick: number;
  centre?: P2;
  /** rings of the front face from the edge inward (t); a relief that steps wants two rings close together */
  rings?: readonly number[];
  backRings?: readonly number[];
  /** rows up the edge between the faces (default 2), and how much of the thickness they span (default 0.62: a soft edge) */
  edgeRows?: number;
  edgeSpan?: number;
  /** scale of the front face against the back (the draught of an ingot from an open mould) */
  taper?: number;
  /** by ring `morph` (t) the rings have left the outline for this cleaner shape (a broken block's stamp is whole) */
  inner?: (u: number) => readonly [number, number];
  morph?: number;
  /** height added to the front (back) face */
  front?: (x: number, y: number, t: number, u: number) => number;
  back?: (x: number, y: number, t: number, u: number) => number;
  /** share added to an edge point's distance from the centre (roughness, a bite, a nick) */
  edge?: (u: number, s: number) => number;
  /** the whole plate bent: metres along its normal at a point */
  bend?: (x: number, y: number) => number;
  paint?: (a: PlateAt) => THREE.Color | null;
  crease?: (a: PlateAt) => number;
  bevel?: (a: PlateAt) => number;
}

/**
 * A solid plate: an outline given thickness, its two faces closed to the centre in rings (scaled copies of
 * the outline, so a border, a sunk panel or a rim is one ring's worth of relief), its edge chamfered.
 */
function plate(g: GearSculptor, o: PlateSpec): void {
  const c = o.centre ?? [0, 0];
  const rings = o.rings ?? [0.05, 0.4, 0.75];
  const backRings = o.backRings ?? [0.05, 0.5];
  const edgeRows = Math.max(2, o.edgeRows ?? 2);
  const taper = o.taper ?? 1;
  const st: { face: -1 | 0 | 1; t: number; s: number }[] = [{ face: -1, t: 1, s: -1 }];
  for (let i = backRings.length - 1; i >= 0; i--) st.push({ face: -1, t: backRings[i], s: -1 });
  const span = o.edgeSpan ?? 0.62;
  for (let k = 0; k < edgeRows; k++) st.push({ face: 0, t: 0, s: lerp(-span, span, k / (edgeRows - 1)) });
  for (const t of rings) st.push({ face: 1, t, s: 1 });
  st.push({ face: 1, t: 1, s: 1 });
  const nv = st.length - 1;
  const where = (u: number, v: number): PlateAt => {
    const a = st[Math.round(v * nv)];
    let [ox, oy] = o.outline(u);
    if (o.inner && a.face !== 0) {
      const [ix, iy] = o.inner(u);
      const k = smoothstep(0, o.morph ?? 0.3, a.t);
      ox = lerp(ox, ix, k);
      oy = lerp(oy, iy, k);
    }
    const k = (1 - a.t) * lerp(1, taper, a.s * 0.5 + 0.5) * (a.face === 0 && o.edge ? 1 + o.edge(u, a.s) : 1);
    return { face: a.face, t: a.t, u, s: a.s, x: c[0] + (ox - c[0]) * k, y: c[1] + (oy - c[1]) * k };
  };
  g.patch(
    o.nu,
    nv,
    (u, v, out) => {
      const a = where(u, v);
      let z = (a.s * o.thick) / 2;
      if (a.face === 1 && o.front) z += o.front(a.x, a.y, a.t, u);
      if (a.face === -1 && o.back) z -= o.back(a.x, a.y, a.t, u);
      if (o.bend) z += o.bend(a.x, a.y);
      out.set(a.x, a.y, z);
    },
    {
      plumMask: 0.15,
      ...o,
      closeU: true,
      paint: o.paint ? (u, v) => o.paint!(where(u, v)) : undefined,
      crease: o.crease ? (u, v) => o.crease!(where(u, v)) : undefined,
      bevel: (u, v) => {
        const a = where(u, v);
        return o.bevel ? o.bevel(a) : a.face === 0 || a.t < 0.1 ? 0.7 : 0.14;
      },
    }
  );
}

// --- low relief: what a die cuts, a mould casts or a carver leaves standing ------------------------------

interface Relief {
  /** height of the relief above the face */
  h: number;
  color: string;
  /** the rubbed top and the toned foot (default: lighter and darker tones of `color`) */
  top?: string;
  foot?: string;
  mat: number;
  /** how dark the foot's crease is (bronze goes green there; gold must not) */
  recess?: number;
  /** the face's height in the frame (default 0) */
  z?: number;
  centre?: P2;
  nu?: number;
  rows?: number;
  /** how square the shoulder is (default 2.4; 1 is a cone) */
  steep?: number;
  /** share added to the height at a point: locks of hair, feathers, folds */
  ripple?: (u: number, v: number, x: number, y: number) => number;
  straight?: boolean;
}

/**
 * A raised shape on a face: its outline swells up to a flat-topped cushion, dark where it meets the field
 * and rubbed bright on top. A profile head, a wing, a cross arm, a ship's prow are each one or two of these.
 */
function pillow(g: GearSculptor, F: Frame, pts: readonly P2[], o: Relief): void {
  const n = pts.length;
  const at = o.straight ? closedPoly(pts) : closedCurve(pts);
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const w = a[0] * b[1] - b[0] * a[1];
    area += w;
    cx += (a[0] + b[0]) * w;
    cy += (a[1] + b[1]) * w;
  }
  area /= 2;
  const c = o.centre ?? [cx / (6 * area), cy / (6 * area)];
  const z0 = o.z ?? 0;
  const steep = o.steep ?? 2.4;
  const rows = o.rows ?? 4;
  const BASE = col(o.color);
  const TOP = col(o.top ?? toneHex(o.color, 0.08));
  const FOOT = col(o.foot ?? toneHex(o.color, -0.14));
  g.patch(
    o.nu ?? (o.straight ? n : n * 2),
    rows,
    (u, v, out) => {
      const [x, y] = at(u);
      const k = 1 - v;
      const px = c[0] + (x - c[0]) * k;
      const py = c[1] + (y - c[1]) * k;
      const rise = 1 - Math.pow(Math.max(0, k), steep);
      // the outline itself is sunk into the face, so no gap shows under the skirt
      out.set(px, py, z0 + (v === 0 ? -o.h * 0.3 : o.h * rise * (1 + (o.ripple ? o.ripple(u, v, px, py) : 0))));
    },
    {
      color: o.color,
      materialType: o.mat,
      closeU: true,
      flip: area < 0,
      pos: F.pos,
      rot: F.rot,
      plumMask: 0.1,
      paint: (u, v, p) => {
        const c2 = v < 0.5 ? FOOT.clone().lerp(BASE, v * 2) : BASE.clone().lerp(TOP, (v - 0.5) * 2);
        if (o.ripple) c2.multiplyScalar(1 + 0.9 * o.ripple(u, v, p.x, p.y));
        return c2;
      },
      crease: (_u, v) => -(o.recess ?? 0.2) * (1 - smoothstep(0, 0.45, v)),
      bevel: (_u, v) => 0.14 + 0.72 * smoothstep(0.3, 0.8, v),
    }
  );
}

/** A raised stroke from a to b on a face: a letter's limb, a numeral, a ray, a ground line. */
function stroke(g: GearSculptor, F: Frame, a: P2, b: P2, w: number, h: number, spec: PartColorSpec, z = 0): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  g.slab(Math.hypot(dx, dy) + w * 0.6, w, h * 1.3, { plumMask: 0.1, bevelBoost: 3.6, ...spec, pos: F.p((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + h * 0.35), rot: F.r([0, 0, Math.atan2(dy, dx)]) });
}

/** Letters as a die-cutter punches them: straight strokes only, on a unit box (x0, y0, x1, y1). */
const GLYPHS: Record<string, readonly (readonly [number, number, number, number])[]> = {
  A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.25, 0.4, 0.75, 0.4]],
  B: [[0.1, 0, 0.1, 1], [0.1, 1, 0.9, 0.76], [0.9, 0.76, 0.1, 0.5], [0.1, 0.5, 0.95, 0.25], [0.95, 0.25, 0.1, 0]],
  C: [[0.95, 0.88, 0.35, 1], [0.35, 1, 0.05, 0.5], [0.05, 0.5, 0.35, 0], [0.35, 0, 0.95, 0.12]],
  D: [[0.1, 0, 0.1, 1], [0.1, 1, 0.95, 0.5], [0.95, 0.5, 0.1, 0]],
  E: [[0.1, 0, 0.1, 1], [0.1, 1, 0.9, 1], [0.1, 0.5, 0.7, 0.5], [0.1, 0, 0.9, 0]],
  F: [[0.1, 0, 0.1, 1], [0.1, 1, 0.9, 1], [0.1, 0.5, 0.7, 0.5]],
  G: [[0.95, 0.88, 0.35, 1], [0.35, 1, 0.05, 0.5], [0.05, 0.5, 0.35, 0], [0.35, 0, 0.95, 0.12], [0.95, 0.12, 0.95, 0.45]],
  H: [[0.1, 0, 0.1, 1], [0.9, 0, 0.9, 1], [0.1, 0.5, 0.9, 0.5]],
  I: [[0.5, 0, 0.5, 1]],
  L: [[0.15, 0, 0.15, 1], [0.15, 0, 0.9, 0]],
  M: [[0, 0, 0.12, 1], [0.12, 1, 0.5, 0.25], [0.5, 0.25, 0.88, 1], [0.88, 1, 1, 0]],
  N: [[0.1, 0, 0.1, 1], [0.1, 1, 0.9, 0], [0.9, 0, 0.9, 1]],
  O: [[0.5, 1, 0.05, 0.5], [0.05, 0.5, 0.5, 0], [0.5, 0, 0.95, 0.5], [0.95, 0.5, 0.5, 1]],
  P: [[0.1, 0, 0.1, 1], [0.1, 1, 0.9, 0.76], [0.9, 0.76, 0.1, 0.5]],
  Q: [[0.5, 1, 0.05, 0.5], [0.05, 0.5, 0.5, 0], [0.5, 0, 0.95, 0.5], [0.95, 0.5, 0.5, 1], [0.6, 0.25, 1, 0]],
  R: [[0.1, 0, 0.1, 1], [0.1, 1, 0.9, 0.76], [0.9, 0.76, 0.1, 0.5], [0.4, 0.5, 0.95, 0]],
  S: [[0.9, 0.88, 0.4, 1], [0.4, 1, 0.1, 0.74], [0.1, 0.74, 0.9, 0.28], [0.9, 0.28, 0.6, 0], [0.6, 0, 0.1, 0.12]],
  T: [[0.5, 0, 0.5, 1], [0, 1, 1, 1]],
  V: [[0, 1, 0.5, 0], [0.5, 0, 1, 1]],
  X: [[0, 0, 1, 1], [0, 1, 1, 0]],
  "·": [[0.4, 0.45, 0.6, 0.45]],
  "+": [[0.5, 0.05, 0.5, 0.95], [0.05, 0.5, 0.95, 0.5]],
  "*": [[0.5, 0, 0.5, 1], [0, 0.5, 1, 0.5], [0.15, 0.15, 0.85, 0.85], [0.15, 0.85, 0.85, 0.15]],
};

interface Lettering extends PartColorSpec {
  /** stroke width as a share of the letter's height (default 0.17) */
  weight?: number;
  /** relief in metres (default a sixth of the height) */
  relief?: number;
  z?: number;
}

/** One letter standing on `at` (the middle of its foot), its head turned `ang` from +Y. */
function glyph(g: GearSculptor, F: Frame, ch: string, at: P2, ang: number, size: number, o: Lettering): void {
  const segs = GLYPHS[ch];
  if (!segs) return;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const w = size * 0.62;
  const put = (gx: number, gy: number): [number, number] => {
    const x = (gx - 0.5) * w;
    const y = gy * size;
    return [at[0] + x * ca - y * sa, at[1] + x * sa + y * ca];
  };
  for (const s of segs) stroke(g, F, put(s[0], s[1]), put(s[2], s[3]), size * (o.weight ?? 0.17), o.relief ?? size * 0.16, o, o.z ?? 0);
}

/** A legend round a coin: letters with their feet to the centre, read clockwise from `from` to `to` (radians from the top). */
function legend(g: GearSculptor, F: Frame, text: string, radius: number, from: number, to: number, size: number, o: Lettering): void {
  const n = text.length;
  for (let i = 0; i < n; i++) {
    const th = lerp(from, to, n === 1 ? 0.5 : i / (n - 1));
    glyph(g, F, text[i], [Math.sin(th) * radius, Math.cos(th) * radius], -th, size, o);
  }
}

/** A line of letters centred on `at`. */
function textLine(g: GearSculptor, F: Frame, text: string, at: P2, size: number, pitch: number, o: Lettering): void {
  const n = text.length;
  for (let i = 0; i < n; i++) glyph(g, F, text[i], [at[0] + (i - (n - 1) / 2) * pitch, at[1]], 0, size, o);
}

// --- coin metals ---------------------------------------------------------------------------------------

interface Metal {
  base: string;
  /** the rubbed high points */
  bright: string;
  /** the toned field and the foot of the relief */
  dark: string;
  mat: number;
  /** how far its recesses are creased: bronze goes green there, gold and silver must not */
  recess: number;
}

/** Gold leans ochre and never tarnishes green. */
const GOLD: Metal = { base: "#93794c", bright: "#bfa86f", dark: "#573f23", mat: MAT_BRONZE, recess: 0.1 };
/** Silver is a cool grey, toned dark in every recess. */
const SILVER: Metal = { base: "#9aa1a4", bright: "#cfd4d3", dark: "#454c53", mat: MAT_METAL, recess: 0.12 };
/** Orichalcum, the brass of the sestertius: paler and greener than gold. */
const ORICHALCUM: Metal = { base: "#827650", bright: "#aba070", dark: "#443b24", mat: MAT_BRONZE, recess: 0.35 };
/** Copper: a dull red-brown, green in the letters. */
const COPPER: Metal = { base: "#5d3d35", bright: "#85604f", dark: "#37221b", mat: MAT_BRONZE, recess: 0.5 };
/** Cast bronze of the early Republic: brown, pitted, green wherever damp has sat. */
const AES: Metal = { base: "#806c49", bright: "#aa976c", dark: "#4d412e", mat: MAT_BRONZE, recess: 0.75 };

/** A relief in a coin's own metal: this piece's tone, rubbed bright on top, toned at the foot. */
function raised(g: GearSculptor, m: Metal, h: number, dl = 0): Relief {
  return { h, color: g.tone(toneHex(m.base, dl), 0.02), top: m.bright, foot: toneHex(m.dark, -0.07), mat: m.mat, recess: m.recess };
}
function lettering(m: Metal): Lettering {
  return { color: mixHex(m.base, m.bright, 0.55), materialType: m.mat };
}

// --- the flan: the blank a coin is struck or cast on -----------------------------------------------------

interface FlanSpec {
  R: number;
  /** thickness */
  T: number;
  m: Metal;
  seed: number;
  segs?: number;
  /** how far from round, as a share of the radius (hand-cut blanks are never round) */
  off?: number;
  /** edge cracks from the blow of the die, as turns (0..1) round the flan */
  cracks?: readonly number[];
  /** a cast coin's raised border: its height, and how far in it reaches (t) */
  rim?: number;
  rimIn?: number;
  /** unevenness of the faces, metres */
  rough?: number;
  /** a thin flan is never flat: metres of bend across it */
  bent?: number;
}

function flanRadius(o: FlanSpec, segs: number): (u: number) => number {
  const off = o.off ?? 0.03;
  return (u) => {
    const th = u * TAU;
    let k = 1 + off * (0.55 * Math.sin(th * 2 + o.seed) + 0.3 * Math.sin(th * 3 + o.seed * 2.3) + 0.6 * (ringNoise(th, 1.6, 0, o.seed) - 0.5));
    for (const c of o.cracks ?? []) {
      let d = Math.abs(u - c);
      d = Math.min(d, 1 - d);
      k -= 0.085 * Math.max(0, 1 - (d * segs) / 1.4);
    }
    return o.R * k;
  };
}

function flan(g: GearSculptor, F: Frame, o: FlanSpec, lod = 0): void {
  const m = o.m;
  const segs = lod ? 28 : o.segs ?? 60;
  const rad = flanRadius(o, segs);
  const B = col(g.tone(m.base, 0.025));
  const D = col(m.dark);
  const L = col(m.bright);
  const rough = o.rough ?? 0.0012;
  const rim = o.rim ?? 0;
  const rimIn = o.rimIn ?? 0.2;
  const face =
    (seed: number) =>
    (x: number, y: number, t: number): number =>
      rough * (vnoise(x * 18 + 3, y * 18 + 3, seed) - 0.5) * 2 * smoothstep(0, 0.2, t) + rim * smoothstep(0.02, 0.06, t) * (1 - smoothstep(rimIn * 0.8, rimIn * 1.25, t));
  const rings = rim ? [0.035, 0.07, rimIn * 0.8, rimIn * 1.25, 0.62] : lod ? [0.06, 0.5] : [0.05, 0.3, 0.65];
  const bent = o.bent ?? 0;
  plate(g, {
    outline: (u) => {
      const r = rad(u);
      return [Math.cos(u * TAU) * r, Math.sin(u * TAU) * r];
    },
    nu: segs,
    thick: o.T,
    rings,
    backRings: rings,
    front: face(o.seed),
    back: face(o.seed + 5),
    bend: bent ? (x, y) => bent * (Math.sin((x / o.R) * 1.9 + o.seed) * 0.6 + Math.sin((y / o.R) * 2.3 + o.seed * 1.7) * 0.4) : undefined,
    color: m.base,
    materialType: m.mat,
    pos: F.pos,
    rot: F.rot,
    plumMask: 0.1,
    paint: (a) => {
      const n = vnoise(a.x * 13 + o.seed, a.y * 13, o.seed + 2);
      const c = B.clone();
      // the edge is handled bright; where face meets edge dirt sits, so stacked coins part with a dark line
      if (a.face === 0) return c.lerp(L, 0.25 + 0.4 * n);
      if (a.t < 0.08) return c.lerp(D, 0.3 + 0.3 * n);
      // the field tones darker than anything raised on it; a cast rim is rubbed
      c.lerp(D, 0.5 + 0.35 * n);
      if (rim && a.t < rimIn) c.lerp(L, 0.6);
      return c;
    },
    crease: (a) => (a.face !== 0 && a.t > 0.1 && !(rim && a.t < rimIn) ? -m.recess * (0.35 + 0.5 * vnoise(a.x * 21, a.y * 21, o.seed + 7)) : 0),
    bevel: (a) => (a.face === 0 ? 0.85 : a.t < 0.08 || (rim > 0 && a.t < rimIn) ? 0.7 : 0.14),
  });
}

// --- devices -------------------------------------------------------------------------------------------

/**
 * What a die cuts. Called with a frame whose origin is the die's centre on the face and whose +Z is out
 * of the face; `off` is where the die sat on the flan (a hand-struck coin is never centred), so a border
 * can run off the edge.
 */
type Die = (g: GearSculptor, F: Frame, c: Coinage, lod: number, off: P2) => void;

interface Coinage extends FlanSpec {
  obverse?: Die;
  reverse?: Die;
  /** how far off the flan's centre the obverse die struck (x, y) */
  die?: P2;
}

/** The border of dots a die carries; where the die ran off the flan the dots are lost. Far coins get a plain raised line. */
function border(g: GearSculptor, F: Frame, c: Coinage, lod: number, off: P2, at = 0.92, n = 44): void {
  const m = c.m;
  const R = c.R;
  if (lod) {
    g.ring(F.p(0, 0, 0), F.d(0, 0, 1), R * at, R * 0.024, { color: g.tone(m.base, 0.02), topColor: m.bright, materialType: m.mat, plumMask: 0.1, sides: 4, segs: 26, bevelBoost: 2.4 });
    return;
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * R * at;
    const y = Math.sin(a) * R * at;
    if (Math.hypot(x + off[0], y + off[1]) > R * 0.95) continue;
    g.rivet(F.p(x, y, -R * 0.006), F.d(0, 0, 1), R * 0.033, { color: g.tone(m.base, 0.025), topColor: m.bright, materialType: m.mat, plumMask: 0.1, height: R * 0.036, bevelBoost: 2.2 });
  }
}

/** A plain raised circle (the inner line of a medieval penny, the rim of a shield). */
function lineRing(g: GearSculptor, F: Frame, m: Metal, radius: number, r: number, at: P2 = [0, 0], segs = 40): void {
  g.ring(F.p(at[0], at[1], 0), F.d(0, 0, 1), radius, r, { color: g.tone(m.base, 0.02), topColor: m.bright, materialType: m.mat, plumMask: 0.1, sides: 4, segs, bevelBoost: 2.6 });
}

// A head in profile, facing right, in units of its own height (crown to chin is about 1.1): the outline
// a die-cutter draws first. Counter-clockwise from the back of the neck's cut.
const HEAD: readonly P2[] = [
  [-0.34, -0.7],
  [-0.08, -0.8],
  [0.2, -0.67],
  [0.13, -0.54],
  [0.1, -0.44],
  [0.25, -0.42],
  [0.38, -0.39],
  [0.44, -0.3],
  [0.4, -0.21],
  [0.43, -0.15],
  [0.365, -0.105],
  [0.425, -0.06],
  [0.39, 0],
  [0.545, 0.02],
  [0.48, 0.12],
  [0.41, 0.25],
  [0.425, 0.33],
  [0.39, 0.46],
  [0.28, 0.58],
  [0.08, 0.68],
  [-0.16, 0.67],
  [-0.36, 0.56],
  [-0.48, 0.36],
  [-0.5, 0.14],
  [-0.44, -0.06],
  [-0.32, -0.22],
  [-0.27, -0.42],
  [-0.29, -0.58],
];
/** Short Roman hair: a cap from the brow over the crown to the nape, cut round the ear. */
const HAIR: readonly P2[] = [
  [0.38, 0.46],
  [0.31, 0.6],
  [0.09, 0.71],
  [-0.17, 0.7],
  [-0.39, 0.59],
  [-0.52, 0.37],
  [-0.54, 0.13],
  [-0.47, -0.08],
  [-0.34, -0.25],
  [-0.22, -0.2],
  [-0.15, -0.06],
  [-0.02, -0.03],
  [0.03, 0.12],
  [0.12, 0.28],
  [0.25, 0.4],
];
const BEARD: readonly P2[] = [
  [0.07, -0.49],
  [0.22, -0.55],
  [0.39, -0.5],
  [0.47, -0.33],
  [0.43, -0.2],
  [0.34, -0.18],
  [0.28, -0.26],
  [0.16, -0.22],
  [0.06, -0.06],
  [-0.03, -0.1],
  [0, -0.32],
];
/** Roma's helmet: a bowl with a peak over the brow and a guard flared over the nape. */
const HELMET: readonly P2[] = [
  [0.41, 0.33],
  [0.53, 0.4],
  [0.44, 0.5],
  [0.3, 0.64],
  [0.06, 0.74],
  [-0.2, 0.72],
  [-0.42, 0.58],
  [-0.54, 0.36],
  [-0.56, 0.1],
  [-0.62, -0.1],
  [-0.67, -0.25],
  [-0.46, -0.22],
  [-0.3, -0.1],
  [-0.12, 0.02],
  [0.02, 0.14],
  [0.16, 0.26],
  [0.3, 0.32],
];
const WING: readonly P2[] = [
  [-0.02, 0.22],
  [-0.1, 0.46],
  [-0.28, 0.66],
  [-0.54, 0.8],
  [-0.46, 0.58],
  [-0.32, 0.4],
  [-0.14, 0.22],
];
/** The line a wreath follows from the nape over the ear to the brow. */
const LAUREL: readonly P2[] = [
  [-0.47, -0.02],
  [-0.43, 0.2],
  [-0.31, 0.4],
  [-0.13, 0.53],
  [0.08, 0.58],
  [0.28, 0.54],
];

interface Bust {
  /** metres to one head-unit */
  s: number;
  at: P2;
  facing: 1 | -1;
  h: number;
  crown: "laurel" | "bare" | "roma";
  beard?: boolean;
  drape?: boolean;
}

function bust(g: GearSculptor, F: Frame, m: Metal, lod: number, b: Bust): void {
  const map = (p: P2): [number, number] => [b.at[0] + b.facing * p[0] * b.s, b.at[1] + p[1] * b.s];
  const all = (ps: readonly P2[]): [number, number][] => ps.map(map);
  const dense = (n: number): number => (lod ? n : n * 2);
  const s = b.s;
  if (b.drape) {
    // a cloak pinned on the far shoulder, its folds cut off by the edge of the die
    pillow(g, F, all([[-0.56, -0.98], [0.34, -0.98], [0.3, -0.78], [0.12, -0.6], [-0.2, -0.56], [-0.42, -0.68]]), { ...raised(g, m, b.h * 0.6, -0.02), ripple: (u) => 0.3 * Math.sin(u * TAU * 5 + 1) });
  }
  pillow(g, F, all(HEAD), { ...raised(g, m, b.h * 0.72), centre: map([-0.04, 0.06]), nu: dense(HEAD.length) });
  if (b.drape && !lod) {
    for (const [x0, x1] of [
      [-0.4, -0.3],
      [-0.18, -0.02],
      [0.05, 0.24],
    ] as const) {
      stroke(g, F, map([x0, -0.68]), map([x1, -0.96]), 0.035 * s, b.h * 0.9, { color: g.tone(m.base, 0.03), materialType: m.mat });
    }
    g.blob(F.p(...map([-0.3, -0.62]), b.h * 0.7), [0.06 * s, 0.06 * s, b.h * 0.5], { color: m.bright, materialType: m.mat, rot: F.rot, segs: 7, plumMask: 0.1, bevelBoost: 2.5 });
  }
  if (b.beard) pillow(g, F, all(BEARD), { ...raised(g, m, b.h * 0.98, -0.03), nu: dense(BEARD.length), ripple: (u, v) => 0.22 * Math.sin(u * TAU * 8 + v * 4) * smoothstep(0, 0.3, v) });
  if (b.crown === "roma") {
    pillow(g, F, all(HELMET), { ...raised(g, m, b.h * 1.05, 0.01), nu: dense(HELMET.length), centre: map([-0.14, 0.34]) });
    pillow(g, F, all(WING), { ...raised(g, m, b.h * 0.5, 0.03), z: b.h * 0.9, nu: dense(WING.length), ripple: (u, v) => 0.5 * Math.sin(u * TAU * 7) * smoothstep(0, 0.4, v) });
    if (!lod) {
      // the griffin's comb along the crown, the peak's edge, three locks down the neck, an ear-drop, a necklace
      for (let i = 0; i < 6; i++) {
        const a = lerp(0.35, 2.5, i / 5);
        const p = map([-0.08 + Math.cos(a) * 0.5, 0.26 + Math.sin(a) * 0.5]);
        leaf(g, F.p(p[0], p[1], b.h * 0.5), F.d(b.facing * Math.cos(a), Math.sin(a), 0), F.d(0, 0, 1), 0.12 * s, 0.09 * s, g.tone(m.base, 0.03), { tip: m.bright, curl: 0, mat: m.mat, thick: 0.03 * s });
      }
      stroke(g, F, map([0.24, 0.335]), map([0.52, 0.405]), 0.035 * s, b.h * 1.35, { color: m.bright, materialType: m.mat });
      for (const [x0, x1, y1] of [
        [-0.4, -0.5, -0.62],
        [-0.33, -0.38, -0.7],
        [-0.26, -0.27, -0.6],
      ] as const) {
        g.cord([F.p(...map([x0, -0.2]), b.h * 0.5), F.p(...map([(x0 + x1) / 2 - 0.03, -0.42]), b.h * 0.6), F.p(...map([x1, y1]), b.h * 0.4)], 0.032 * s, { color: g.tone(m.base, 0.03), topColor: m.bright, materialType: m.mat, plumMask: 0.1, segs: 6, sides: 5, bevelBoost: 1.8 });
      }
      g.blob(F.p(...map([-0.08, -0.16]), b.h * 0.8), [0.03 * s, 0.05 * s, b.h * 0.4], { color: m.bright, materialType: m.mat, rot: F.rot, segs: 6, plumMask: 0.1, bevelBoost: 2.5 });
      for (let i = 0; i < 5; i++) {
        const p = map([lerp(-0.28, 0.12, i / 4), -0.7 - 0.05 * Math.sin((i / 4) * Math.PI)]);
        g.rivet(F.p(p[0], p[1], b.h * 0.6), F.d(0, 0, 1), 0.028 * s, { color: m.bright, materialType: m.mat, plumMask: 0.1, bevelBoost: 2.2 });
      }
    }
  } else {
    pillow(g, F, all(HAIR), {
      ...raised(g, m, b.h, -0.035),
      centre: map([-0.2, 0.34]),
      nu: dense(HAIR.length),
      rows: 5,
      // locks combed forward from the crown
      ripple: (u, v) => 0.24 * Math.sin(u * TAU * 10 + v * 6) * smoothstep(0, 0.25, v) * (1 - smoothstep(0.85, 1, v)),
    });
  }
  if (!lod) {
    // the eye under its brow, and the ear
    g.blob(F.p(...map([0.27, 0.27]), b.h * 0.7), [0.05 * s, 0.028 * s, b.h * 0.32], { color: m.dark, materialType: m.mat, rot: F.rot, segs: 6, plumMask: 0.1 });
    stroke(g, F, map([0.2, 0.33]), map([0.37, 0.34]), 0.03 * s, b.h * 1.0, { color: g.tone(m.base, 0.02), materialType: m.mat });
    if (b.crown !== "roma") g.blob(F.p(...map([-0.07, 0.07]), b.h * 0.74), [0.05 * s, 0.08 * s, b.h * 0.4], { color: g.tone(m.base, 0.02), topColor: m.bright, materialType: m.mat, rot: F.rot, segs: 6, plumMask: 0.1, bevelBoost: 2.5 });
  }
  if (b.crown === "laurel") {
    // the wreath: pairs of leaves from the nape forward, tied behind with two ends flying
    const n = lod ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const f = (i / (n - 1)) * (LAUREL.length - 1) * 0.999;
      const k = Math.floor(f);
      const p0 = map(LAUREL[k]);
      const p1 = map(LAUREL[k + 1]);
      const p: P2 = [lerp(p0[0], p1[0], f - k), lerp(p0[1], p1[1], f - k)];
      const dir = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      for (const side of [-1, 1] as const) {
        const a = dir + side * 0.6;
        leaf(g, F.p(p[0], p[1], b.h * 0.95), F.d(Math.cos(a), Math.sin(a), 0.03), F.d(0, 0, 1), 0.2 * s, 0.085 * s, g.tone(mixHex(m.base, m.bright, 0.45), 0.03), { tip: m.bright, curl: 0, mat: m.mat, thick: 0.028 * s });
      }
    }
    if (!lod) {
      g.blob(F.p(...map([-0.49, -0.05]), b.h * 0.8), [0.045 * s, 0.045 * s, b.h * 0.45], { color: m.bright, materialType: m.mat, rot: F.rot, segs: 6, plumMask: 0.1, bevelBoost: 2.5 });
      stroke(g, F, map([-0.5, -0.08]), map([-0.6, -0.34]), 0.035 * s, b.h * 0.7, { color: g.tone(m.base, 0.03), materialType: m.mat });
      stroke(g, F, map([-0.47, -0.1]), map([-0.44, -0.38]), 0.035 * s, b.h * 0.7, { color: g.tone(m.base, 0.03), materialType: m.mat });
    }
  }
}

// --- the dies of each coin ---------------------------------------------------------------------------------

/** The laureate head of Augustus, his name and descent round it. */
const aureusObverse: Die = (g, F, c, lod, off) => {
  border(g, F, c, lod, off);
  bust(g, F, c.m, lod, { s: c.R * 0.84, at: [-c.R * 0.02, c.R * 0.03], facing: 1, h: c.R * 0.085, crown: "laurel" });
  if (!lod) legend(g, F, "CAESAR·AVGVSTVS·DIVI·F", c.R * 0.7, -2.42, 2.42, c.R * 0.15, lettering(c.m));
};
/** The shield of valour the Senate voted him: CL·V, and S P Q R over it. */
const aureusReverse: Die = (g, F, c) => {
  const R = c.R;
  const m = c.m;
  lineRing(g, F, m, R * 0.92, R * 0.022);
  const disc: P2[] = [];
  for (let i = 0; i < 14; i++) disc.push([Math.cos((i / 14) * TAU) * R * 0.46, Math.sin((i / 14) * TAU) * R * 0.46 - R * 0.08]);
  pillow(g, F, disc, { ...raised(g, m, R * 0.05), steep: 5 });
  lineRing(g, F.local([0, 0, R * 0.05]), m, R * 0.4, R * 0.025, [0, -R * 0.08], 28);
  textLine(g, F, "CL·V", [0, -R * 0.2], R * 0.24, R * 0.19, { ...lettering(m), z: R * 0.05, relief: R * 0.03 });
  legend(g, F, "S·P·Q·R", R * 0.62, -0.8, 0.8, R * 0.18, lettering(m));
};

/** Roma in her winged helmet, the mark of ten asses behind her. */
const denariusObverse: Die = (g, F, c, lod, off) => {
  border(g, F, c, lod, off, 0.91, 40);
  bust(g, F, c.m, lod, { s: c.R * 0.82, at: [c.R * 0.1, c.R * 0.02], facing: 1, h: c.R * 0.09, crown: "roma" });
  glyph(g, F, "X", [-c.R * 0.66, -c.R * 0.2], 0, c.R * 0.26, { ...lettering(c.m), weight: 0.2, relief: c.R * 0.04 });
};
/** A horse at the gallop, facing right, for the Twins. */
const HORSE: readonly P2[] = [
  [-0.52, 0.02],
  [-0.38, 0.1],
  [-0.3, 0.17],
  [-0.1, 0.18],
  [0.02, 0.2],
  [0.1, 0.36],
  [0.2, 0.48],
  [0.31, 0.46],
  [0.41, 0.34],
  [0.36, 0.28],
  [0.26, 0.33],
  [0.2, 0.2],
  [0.25, 0.08],
  [0.42, 0.06],
  [0.55, 0],
  [0.5, -0.07],
  [0.34, -0.03],
  [0.18, -0.06],
  [-0.1, -0.06],
  [-0.2, -0.12],
  [-0.32, -0.26],
  [-0.46, -0.34],
  [-0.5, -0.27],
  [-0.38, -0.1],
  [-0.37, 0.02],
];
/** The Dioscuri riding, a star over each, ROMA below the ground line. */
const denariusReverse: Die = (g, F, c) => {
  const R = c.R;
  const m = c.m;
  lineRing(g, F, m, R * 0.92, R * 0.022);
  for (const [dx, dy, h] of [
    [0.14, 0.1, 0.035],
    [-0.08, 0.02, 0.06],
  ] as const) {
    const map = (p: P2): [number, number] => [(dx + p[0] * 1.02) * R, (dy + p[1] * 1.02) * R];
    pillow(g, F, HORSE.map(map), { ...raised(g, m, R * h), centre: map([0, 0.06]) });
    // the rider: body, head, a cloak flying behind, a spear couched
    g.blob(F.p(...map([-0.06, 0.32]), R * h), [0.07 * R, 0.13 * R, R * 0.03], { color: g.tone(m.base, 0.02), topColor: m.bright, materialType: m.mat, rot: F.r([0, 0, -0.25]), segs: 7, plumMask: 0.1, bevelBoost: 2.4 });
    g.blob(F.p(...map([-0.01, 0.49]), R * h), [0.05 * R, 0.055 * R, R * 0.03], { color: m.bright, materialType: m.mat, rot: F.rot, segs: 7, plumMask: 0.1, bevelBoost: 2.4 });
    stroke(g, F, map([-0.12, 0.38]), map([-0.36, 0.44]), 0.035 * R, R * h * 0.9, { color: g.tone(m.base, 0.03), materialType: m.mat });
    stroke(g, F, map([-0.3, 0.22]), map([0.5, 0.3]), 0.02 * R, R * h * 1.2, { color: m.bright, materialType: m.mat });
    glyph(g, F, "*", map([0.02, 0.6]), 0, R * 0.13, { ...lettering(m), weight: 0.14 });
  }
  stroke(g, F, [-R * 0.62, -R * 0.4], [R * 0.62, -R * 0.4], R * 0.03, R * 0.03, { color: m.bright, materialType: m.mat });
  textLine(g, F, "ROMA", [0, -R * 0.66], R * 0.18, R * 0.16, lettering(m));
};

/** Hadrian: bearded, laureate, cloaked, on the broad flan of the sestertius. */
const sestertiusObverse: Die = (g, F, c, lod, off) => {
  border(g, F, c, lod, off, 0.93, 52);
  bust(g, F, c.m, lod, { s: c.R * 0.84, at: [-c.R * 0.01, c.R * 0.06], facing: 1, h: c.R * 0.1, crown: "laurel", beard: true, drape: true });
  if (!lod) legend(g, F, "HADRIANVS·AVG·COS·III·P·P", c.R * 0.73, -2.3, 2.3, c.R * 0.13, lettering(c.m));
};
/** The oak wreath for citizens saved, and the Senate's S C. */
const sestertiusReverse: Die = (g, F, c, lod) => {
  const R = c.R;
  const m = c.m;
  lineRing(g, F, m, R * 0.93, R * 0.022);
  const n = lod ? 12 : 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.1;
    const up = a > Math.PI ? 1 : -1;
    for (const side of [-1, 1] as const) {
      const dir = a + (Math.PI / 2) * up + side * 0.7;
      leaf(g, F.p(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7, R * 0.01), F.d(Math.cos(dir), Math.sin(dir), 0.03), F.d(0, 0, 1), R * 0.2, R * 0.1, g.tone(mixHex(m.base, m.bright, 0.4), 0.03), { tip: m.bright, curl: 0, mat: m.mat, thick: 0.03 * R });
    }
  }
  textLine(g, F, "S·C", [0, -R * 0.2], R * 0.44, R * 0.3, { ...lettering(m), weight: 0.2, relief: R * 0.045 });
};

/** Claudius, bare-headed, facing left: the small change of the early Empire. */
const asObverse: Die = (g, F, c, lod, off) => {
  border(g, F, c, lod, off, 0.92, 38);
  bust(g, F, c.m, lod, { s: c.R * 0.86, at: [c.R * 0.03, c.R * 0.03], facing: -1, h: c.R * 0.09, crown: "bare" });
  if (!lod) legend(g, F, "TI·CLAVDIVS·CAESAR·AVG", c.R * 0.7, -2.42, 2.42, c.R * 0.15, lettering(c.m));
};
/** The Senate's mark, large, the moneyer's name round it. */
const asReverse: Die = (g, F, c, lod) => {
  const R = c.R;
  const m = c.m;
  lineRing(g, F, m, R * 0.92, R * 0.022);
  textLine(g, F, "SC", [0, -R * 0.3], R * 0.6, R * 0.5, { ...lettering(m), weight: 0.2, relief: R * 0.05 });
  if (!lod) legend(g, F, "P·P·IMP·TR·P", R * 0.7, -1.2, 1.2, R * 0.14, lettering(m));
};

/** The emperor facing, crowned with pearls, the orb and cross in his hand: the stiff, bright style of the East. */
const solidusObverse: Die = (g, F, c, lod, off) => {
  const R = c.R;
  const m = c.m;
  border(g, F, c, lod, off, 0.93, 56);
  const h = R * 0.06;
  const oval = (cx: number, cy: number, rx: number, ry: number, n = 12): P2[] => {
    const out: P2[] = [];
    for (let i = 0; i < n; i++) out.push([cx + Math.cos((i / n) * TAU) * rx, cy + Math.sin((i / n) * TAU) * ry]);
    return out;
  };
  // shoulders in a cuirass, the cloak pinned on his right
  pillow(
    g,
    F,
    [
      [-0.6, -0.72],
      [0.6, -0.72],
      [0.56, -0.38],
      [0.3, -0.2],
      [0, -0.16],
      [-0.3, -0.2],
      [-0.56, -0.38],
    ].map(([x, y]) => [x * R, y * R] as P2),
    { ...raised(g, m, h * 0.75, -0.02) }
  );
  pillow(g, F, oval(0, -R * 0.14, R * 0.11, R * 0.12, 8), raised(g, m, h * 0.7));
  // hair in two bunches, the face between
  for (const sx of [-1, 1] as const) pillow(g, F, oval(sx * R * 0.25, R * 0.12, R * 0.085, R * 0.17, 10), { ...raised(g, m, h * 0.9, -0.03), ripple: (u) => 0.3 * Math.sin(u * TAU * 5) });
  pillow(g, F, oval(0, R * 0.14, R * 0.2, R * 0.25, 14), raised(g, m, h * 1.15));
  // the diadem: a band, a row of pearls, a cross over the brow, strings of pearls hanging by the cheeks
  pillow(
    g,
    F,
    [
      [-0.27, 0.29],
      [0.27, 0.29],
      [0.3, 0.4],
      [0.14, 0.47],
      [-0.14, 0.47],
      [-0.3, 0.4],
    ].map(([x, y]) => [x * R, y * R] as P2),
    { ...raised(g, m, h * 1.5, 0.02) }
  );
  if (!lod) {
    const L = lettering(m);
    for (let i = 0; i < 7; i++) g.rivet(F.p(lerp(-0.24, 0.24, i / 6) * R, R * 0.345, h * 1.4), F.d(0, 0, 1), R * 0.03, { color: m.bright, materialType: m.mat, plumMask: 0.1, bevelBoost: 2.2 });
    stroke(g, F, [0, R * 0.46], [0, R * 0.64], R * 0.035, h, L);
    stroke(g, F, [-R * 0.06, R * 0.57], [R * 0.06, R * 0.57], R * 0.035, h, L);
    for (const sx of [-1, 1] as const) for (let i = 0; i < 3; i++) g.rivet(F.p(sx * R * 0.345, R * (0.24 - i * 0.075), 0), F.d(0, 0, 1), R * 0.028, { color: m.bright, materialType: m.mat, plumMask: 0.1, bevelBoost: 2.2 });
    // eyes wide, a long nose, a small mouth
    for (const sx of [-1, 1] as const) {
      g.blob(F.p(sx * R * 0.085, R * 0.19, h * 1.15), [R * 0.04, R * 0.028, h * 0.4], { color: m.dark, materialType: m.mat, rot: F.rot, segs: 6, plumMask: 0.1 });
      stroke(g, F, [sx * R * 0.04, R * 0.245], [sx * R * 0.14, R * 0.25], R * 0.022, h * 1.5, { color: g.tone(m.base, 0.02), materialType: m.mat });
    }
    stroke(g, F, [0, R * 0.2], [0, R * 0.06], R * 0.03, h * 1.6, { color: m.bright, materialType: m.mat });
    stroke(g, F, [-R * 0.05, -R * 0.005], [R * 0.05, -R * 0.005], R * 0.022, h * 1.4, { color: m.dark, materialType: m.mat });
    // folds of the cloak, its brooch, and the orb with its cross
    for (const [x0, y0, x1, y1] of [
      [0.5, -0.4, 0.1, -0.7],
      [0.34, -0.26, -0.1, -0.68],
      [0.16, -0.2, -0.3, -0.6],
    ] as const) {
      stroke(g, F, [x0 * R, y0 * R], [x1 * R, y1 * R], R * 0.03, h * 1.0, { color: g.tone(m.base, 0.03), materialType: m.mat });
    }
    g.rivet(F.p(R * 0.36, -R * 0.27, h * 0.7), F.d(0, 0, 1), R * 0.05, { color: m.bright, materialType: m.mat, plumMask: 0.1, bevelBoost: 2.2 });
    g.blob(F.p(-R * 0.4, -R * 0.36, h), [R * 0.1, R * 0.1, h * 0.9], { color: g.tone(m.base, 0.02), topColor: m.bright, materialType: m.mat, rot: F.rot, segs: 8, plumMask: 0.1, bevelBoost: 2.2 });
    stroke(g, F, [-R * 0.4, -R * 0.26], [-R * 0.4, -R * 0.08], R * 0.03, h, L);
    stroke(g, F, [-R * 0.46, -R * 0.15], [-R * 0.34, -R * 0.15], R * 0.03, h, L);
    legend(g, F, "D·N·IVSTINIANVS·PP·AVG", R * 0.72, -2.35, 2.35, R * 0.135, L);
  }
};
/** The cross on its steps: VICTORIA AVGGG round it, the mint of Constantinople below. */
const solidusReverse: Die = (g, F, c, lod) => {
  const R = c.R;
  const m = c.m;
  lineRing(g, F, m, R * 0.93, R * 0.02);
  const h = R * 0.05;
  const bar = (x0: number, y0: number, x1: number, y1: number, hh = h): void =>
    pillow(
      g,
      F,
      [
        [x0 * R, y0 * R],
        [x1 * R, y0 * R],
        [x1 * R, y1 * R],
        [x0 * R, y1 * R],
      ],
      { ...raised(g, m, hh), straight: true, nu: 8, rows: 3, steep: 4 }
    );
  bar(-0.045, -0.26, 0.045, 0.56);
  bar(-0.27, 0.22, 0.27, 0.31);
  bar(-0.12, 0.54, 0.12, 0.62);
  bar(-0.3, 0.14, -0.23, 0.39);
  bar(0.23, 0.14, 0.3, 0.39);
  bar(-0.2, -0.33, 0.2, -0.25, h * 0.9);
  bar(-0.32, -0.41, 0.32, -0.33, h * 0.8);
  bar(-0.44, -0.49, 0.44, -0.41, h * 0.7);
  if (!lod) {
    legend(g, F, "VICTORIA·AVGGG", R * 0.72, -1.9, 1.9, R * 0.135, lettering(m));
    textLine(g, F, "CONOB", [0, -R * 0.72], R * 0.14, R * 0.13, lettering(m));
  }
};

/** Half of Janus: one bearded face in profile, closed down the middle of the head. */
const JANUS_FACE: readonly P2[] = [
  [-0.08, -0.8],
  [0.13, -0.78],
  [0.11, -0.5],
  [0.22, -0.53],
  [0.38, -0.47],
  [0.46, -0.32],
  [0.43, -0.2],
  [0.41, -0.15],
  [0.36, -0.11],
  [0.41, -0.06],
  [0.38, 0],
  [0.52, 0.03],
  [0.46, 0.12],
  [0.4, 0.26],
  [0.41, 0.33],
  [0.38, 0.46],
  [0.3, 0.56],
  [0.1, 0.64],
  [-0.08, 0.66],
  [-0.08, 0.3],
  [-0.08, -0.2],
];
const JANUS_HAIR: readonly P2[] = [
  [0.33, 0.5],
  [0.2, 0.66],
  [-0.08, 0.75],
  [-0.36, 0.66],
  [-0.49, 0.5],
  [-0.4, 0.4],
  [-0.3, 0.3],
  [-0.2, 0.1],
  [-0.14, -0.2],
  [-0.08, -0.42],
  [-0.02, -0.2],
  [0.04, 0.1],
  [0.14, 0.3],
  [0.24, 0.4],
];
/** Janus of the two faces, cast, not struck: soft, heavy relief with no border but the mould's own rim. */
const aesGraveObverse: Die = (g, F, c, lod) => {
  const R = c.R;
  const m = c.m;
  const s = R * 0.74;
  const h = R * 0.1;
  const at: P2 = [R * 0.06, R * 0.02];
  for (const side of [1, -1] as const) {
    const map = (p: P2): [number, number] => [at[0] + (side === 1 ? p[0] : -0.16 - p[0]) * s, at[1] + p[1] * s];
    pillow(g, F, JANUS_FACE.map(map), { ...raised(g, m, h * 0.75), centre: map([0.12, 0]), nu: lod ? JANUS_FACE.length : JANUS_FACE.length * 2, steep: 1.9 });
    pillow(g, F, BEARD.map(map), { ...raised(g, m, h, -0.03), steep: 1.9, ripple: (u, v) => 0.25 * Math.sin(u * TAU * 7 + v * 3) * smoothstep(0, 0.3, v) });
    if (!lod) g.blob(F.p(...map([0.27, 0.27]), h * 0.72), [0.055 * s, 0.035 * s, h * 0.3], { color: m.dark, materialType: m.mat, rot: F.rot, segs: 6, plumMask: 0.1 });
  }
  const map = (p: P2): [number, number] => [at[0] + p[0] * s, at[1] + p[1] * s];
  pillow(g, F, JANUS_HAIR.map(map), { ...raised(g, m, h * 1.1, -0.03), centre: map([-0.08, 0.45]), rows: 5, steep: 1.9, ripple: (u, v) => 0.26 * Math.sin(u * TAU * 9 + v * 5) * smoothstep(0, 0.3, v) * (1 - smoothstep(0.8, 1, v)) });
  // the mark of value: one as
  stroke(g, F, [-R * 0.1, -R * 0.74], [R * 0.22, -R * 0.74], R * 0.07, R * 0.05, { color: mixHex(m.base, m.bright, 0.5), materialType: m.mat });
};
/** The prow of a warship, facing right. */
const PROW: readonly P2[] = [
  [-0.66, -0.12],
  [-0.2, -0.18],
  [0.2, -0.18],
  [0.5, -0.14],
  [0.74, -0.12],
  [0.56, -0.03],
  [0.5, 0.08],
  [0.62, 0.14],
  [0.5, 0.2],
  [0.47, 0.36],
  [0.36, 0.52],
  [0.22, 0.5],
  [0.31, 0.38],
  [0.33, 0.22],
  [0.2, 0.18],
  [-0.66, 0.2],
];
/** The prow of a galley, for Rome's first fleet, and the mark of the as over it. */
const aesGraveReverse: Die = (g, F, c, lod) => {
  const R = c.R;
  const m = c.m;
  const h = R * 0.085;
  const map = (p: P2): [number, number] => [(p[0] * 0.98 - 0.02) * R, (p[1] - 0.12) * R];
  pillow(g, F, PROW.map(map), { ...raised(g, m, h), centre: map([0, 0.02]), steep: 1.9 });
  // the fighting deck, the wales along the hull, the eye that sees the way
  pillow(
    g,
    F,
    (
      [
        [-0.56, 0.2],
        [-0.1, 0.2],
        [-0.1, 0.36],
        [-0.56, 0.36],
      ] as P2[]
    ).map(map),
    { ...raised(g, m, h * 0.8, -0.02), straight: true, nu: 8, steep: 3 }
  );
  if (!lod) {
    for (const y of [0.1, -0.04]) stroke(g, F, map([-0.6, y]), map([0.42, y]), R * 0.035, h * 1.3, { color: mixHex(m.base, m.bright, 0.5), materialType: m.mat });
    g.rivet(F.p(...map([0.34, 0.03]), h * 0.9), F.d(0, 0, 1), R * 0.045, { color: m.bright, materialType: m.mat, plumMask: 0.1, bevelBoost: 2.2 });
  }
  stroke(g, F, [0, R * 0.5], [0, R * 0.76], R * 0.07, R * 0.05, { color: mixHex(m.base, m.bright, 0.5), materialType: m.mat });
};

/** A cross with spread arms. */
function crossPattee(g: GearSculptor, F: Frame, m: Metal, r: number, h: number): void {
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts: P2[] = [
      [-0.07, 0.02],
      [0.07, 0.02],
      [0.3, 1],
      [-0.3, 1],
    ].map(([x, y]) => [(x * ca - y * sa) * r, (x * sa + y * ca) * r] as P2);
    pillow(g, F, pts, { ...raised(g, m, h), straight: true, nu: 8, rows: 3, steep: 3.5 });
  }
  g.rivet(F.p(0, 0, h * 0.6), F.d(0, 0, 1), r * 0.14, { color: m.bright, materialType: m.mat, plumMask: 0.1, bevelBoost: 2.2 });
}
/** The cross of the Commune's penny in its ring, Rome's boast round it, a pellet and a star in the angles. */
const denaroObverse: Die = (g, F, c, lod) => {
  const R = c.R;
  const m = c.m;
  lineRing(g, F, m, R * 0.91, R * 0.022, [0, 0], 44);
  lineRing(g, F, m, R * 0.56, R * 0.02, [0, 0], 32);
  crossPattee(g, F, m, R * 0.5, R * 0.05);
  if (!lod) {
    g.rivet(F.p(R * 0.2, R * 0.2, 0), F.d(0, 0, 1), R * 0.05, { color: m.bright, materialType: m.mat, plumMask: 0.1, bevelBoost: 2.2 });
    g.rivet(F.p(-R * 0.2, -R * 0.2, 0), F.d(0, 0, 1), R * 0.05, { color: m.bright, materialType: m.mat, plumMask: 0.1, bevelBoost: 2.2 });
    glyph(g, F, "*", [-R * 0.21, R * 0.13], 0, R * 0.15, { ...lettering(m), weight: 0.16 });
    legend(g, F, "+ROMA·CAPVT·MVNDI·", R * 0.615, 0, TAU * (17 / 18), R * 0.22, { ...lettering(m), weight: 0.15 });
  }
};
/** The comb of Provins that the Senate's pennies copied, an S over it. */
const denaroReverse: Die = (g, F, c, lod) => {
  const R = c.R;
  const m = c.m;
  lineRing(g, F, m, R * 0.91, R * 0.022, [0, 0], 44);
  lineRing(g, F, m, R * 0.56, R * 0.02, [0, 0], 32);
  const L = lettering(m);
  stroke(g, F, [-R * 0.34, R * 0.02], [R * 0.34, R * 0.02], R * 0.08, R * 0.045, L);
  for (let i = 0; i < 6; i++) stroke(g, F, [lerp(-0.3, 0.3, i / 5) * R, 0], [lerp(-0.3, 0.3, i / 5) * R, -R * 0.36], R * 0.04, R * 0.04, L);
  glyph(g, F, "S", [0, R * 0.14], 0, R * 0.3, { ...L, weight: 0.18 });
  if (!lod) legend(g, F, "+SENATVS·P·Q·R·", R * 0.615, 0, TAU * (14 / 15), R * 0.22, { ...L, weight: 0.15 });
};

// --- coins on the table -------------------------------------------------------------------------------------

/** A whole coin in its frame: the flan, and the faces asked for. */
function mint(g: GearSculptor, F: Frame, c: Coinage, lod = 0, faces: "both" | "obverse" | "reverse" | "none" = "both"): void {
  flan(g, F, c, lod);
  const d = c.die ?? [0, 0];
  if ((faces === "both" || faces === "obverse") && c.obverse) c.obverse(g, F.local([d[0], d[1], c.T / 2]), c, lod, d);
  if ((faces === "both" || faces === "reverse") && c.reverse) c.reverse(g, F.local([0, 0, 0], ["y", Math.PI]).local([-d[0] * 0.4, d[1] * 0.6, c.T / 2]), c, lod, [-d[0] * 0.4, d[1] * 0.6]);
}

/** The frame of a coin stood on its edge at `foot` (x, z on the table), leant back by `lean`, turned by `yaw`, rolled by `roll`. */
function standing(c: Coinage, foot: P2, lean: number, yaw = 0, roll = 0): Frame {
  const cy = c.R * (1 + (c.off ?? 0.03) * 1.1) * Math.cos(lean) + (c.T / 2) * Math.sin(lean) + c.T * 0.12;
  const back = c.R * Math.sin(lean) - (c.T / 2) * Math.cos(lean);
  return Frame.of([foot[0] - Math.sin(yaw) * back, cy, foot[1] - Math.cos(yaw) * back], ["z", roll], ["x", -lean], ["y", yaw]);
}

/** A coin lying flat, its underside at height y, one face up. */
function lying(g: GearSculptor, c: Coinage, at: V3, spin: number, up: "obverse" | "reverse" | "blank", lod = 1): void {
  const F = Frame.of([at[0], at[1] + c.T / 2 + (c.rough ?? 0.0012) + (c.bent ?? 0) * 1.2, at[2]], ["z", spin], ["x", up === "reverse" ? Math.PI / 2 : -Math.PI / 2]);
  mint(g, F, c, lod, up === "blank" ? "none" : up);
}

/** A coin fallen against something: one edge on the table, tipped up by `tilt` toward the compass direction `toward`. */
function tipped(g: GearSculptor, c: Coinage, low: P2, tilt: number, toward: number, spin: number, up: "obverse" | "reverse", lod = 1): void {
  // lying flat, then its +X side lifted, then turned so +X points `toward`
  const cx = c.R * Math.cos(tilt);
  const cy = c.R * Math.sin(tilt) + (c.T / 2) * Math.cos(tilt) + 0.002;
  const F = Frame.of([low[0] + Math.cos(toward) * cx, cy, low[1] - Math.sin(toward) * cx], ["z", spin], ["x", up === "reverse" ? Math.PI / 2 : -Math.PI / 2], ["z", tilt], ["y", toward]);
  mint(g, F, c, lod, up);
}

/** A stack of coins, each a little off the one below; the top one shows a face. Returns the height reached. */
function stack(g: GearSculptor, c: Coinage, at: P2, count: number, top: "obverse" | "reverse", y0 = 0): number {
  let y = y0;
  for (let i = 0; i < count; i++) {
    const a = g.rnd() * TAU;
    const d = c.R * 0.07 * g.rnd();
    lying(g, { ...c, seed: c.seed + i * 3.1, cracks: i % 2 ? [g.rnd()] : [] }, [at[0] + Math.cos(a) * d, y, at[1] + Math.sin(a) * d], g.rnd() * TAU, i === count - 1 ? top : "blank");
    y += c.T * 1.02;
  }
  return y;
}


/** Where the top front edge of a support `high` stands so that a coin leant by `lean` from `footZ` rests its back on it. */
function restZ(c: Coinage, footZ: number, lean: number, high: number): number {
  const cy = c.R * Math.cos(lean) + (c.T / 2) * Math.sin(lean);
  const cz = footZ - (c.R * Math.sin(lean) - (c.T / 2) * Math.cos(lean));
  return cz - c.T / (2 * Math.cos(lean)) + (cy - high) * Math.tan(lean);
}

// The seven coins. Each is told from the others by its metal first, then its thickness, then its device.
const AUREUS: Coinage = { R: 0.13, T: 0.024, m: GOLD, seed: 3, off: 0.028, cracks: [0.87], die: [0.004, -0.003], obverse: aureusObverse, reverse: aureusReverse };
const DENARIUS: Coinage = { R: 0.14, T: 0.018, m: SILVER, seed: 11, off: 0.045, cracks: [0.13, 0.58], die: [-0.008, 0.005], obverse: denariusObverse, reverse: denariusReverse };
const SESTERTIUS: Coinage = { R: 0.185, T: 0.036, m: ORICHALCUM, seed: 17, off: 0.022, cracks: [0.42], die: [0.003, 0.004], obverse: sestertiusObverse, reverse: sestertiusReverse };
const AS: Coinage = { R: 0.15, T: 0.026, m: COPPER, seed: 23, off: 0.04, cracks: [0.2, 0.71], die: [0.009, 0.004], obverse: asObverse, reverse: asReverse };
const SOLIDUS: Coinage = { R: 0.15, T: 0.011, m: GOLD, seed: 31, off: 0.02, cracks: [], die: [-0.003, 0.002], bent: 0.0012, obverse: solidusObverse, reverse: solidusReverse };
const AES_GRAVE: Coinage = { R: 0.15, T: 0.05, m: AES, seed: 41, off: 0.025, rim: 0.007, rimIn: 0.13, rough: 0.003, obverse: aesGraveObverse, reverse: aesGraveReverse };
const DENARO: Coinage = { R: 0.15, T: 0.008, m: SILVER, seed: 53, off: 0.05, cracks: [0.33], bent: 0.0022, obverse: denaroObverse, reverse: denaroReverse };

/** The same coin at pocket size, for a purse's spill. */
function small(c: Coinage, R: number, seed: number): Coinage {
  return { ...c, R, T: (c.T * R) / c.R, seed, rough: 0.0004, cracks: [], die: [0, 0], bent: 0 };
}

// --- yarn, wool, rope: strands with plies and threads --------------------------------------------------------

interface StrandSpec extends PartColorSpec {
  r: number | ((t: number) => number);
  /** plies twisted together, and how deep the groove between them is (share of the radius) */
  plies?: number;
  groove?: number;
  /** turns of twist along the strand */
  twist?: number;
  /** fine threads showing round the strand, and their depth */
  threads?: number;
  fine?: number;
  segs?: number;
  sides?: number;
  dark?: string;
  light?: string;
}

/** A strand along a path: plied, twisted, its threads showing; dark in the grooves, light on the crowns. */
function strand(g: GearSculptor, pts: readonly V3[], o: StrandSpec): void {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    "centripetal"
  );
  const segs = o.segs ?? pts.length * 5;
  const sides = o.sides ?? 16;
  const fr = curve.computeFrenetFrames(segs, false);
  const P: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) P.push(curve.getPointAt(i / segs));
  const rf = typeof o.r === "number" ? () => o.r as number : o.r;
  const plies = o.plies ?? 2;
  const groove = o.groove ?? 0.24;
  const twist = o.twist ?? 3;
  const threads = o.threads ?? 8;
  const fine = o.fine ?? 0.05;
  const BASE = col(o.color);
  const DARK = col(o.dark ?? toneHex(o.color, -0.12));
  const LIGHT = col(o.light ?? toneHex(o.color, 0.1));
  const ply = (u: number, v: number): number => 0.5 - 0.5 * Math.cos(plies * (u * TAU + twist * v * TAU));
  const thread = (u: number, v: number): number => Math.cos(threads * u * TAU + twist * v * TAU * 2.5);
  g.patch(
    sides,
    segs,
    (u, v, out) => {
      const i = Math.round(v * segs);
      const a = u * TAU;
      const end = Math.sqrt(clamp(Math.min(v, 1 - v) / 0.035, 0.02, 1));
      const rr = rf(v) * end * (1 - groove * Math.pow(ply(u, v), 2) + fine * thread(u, v));
      out.copy(P[i]).addScaledVector(fr.normals[i], Math.cos(a) * rr).addScaledVector(fr.binormals[i], Math.sin(a) * rr);
    },
    {
      plumMask: 0.2,
      materialType: MAT_HAIR,
      ...o,
      closeU: true,
      paint: (u, v) =>
        BASE.clone()
          .lerp(DARK, Math.pow(ply(u, v), 2) * 0.85)
          .lerp(LIGHT, Math.max(0, thread(u, v)) * 0.45 * (1 - ply(u, v))),
      crease: (u, v) => -0.3 * Math.pow(ply(u, v), 3),
      bevel: (u, v) => 0.15 + 0.4 * Math.max(0, thread(u, v)) * (1 - ply(u, v)),
    }
  );
}

interface Dye {
  base: string;
  dark: string;
  light: string;
}

/**
 * A skein of dyed yarn lying from a to b: the hank folded and twisted on itself, fat in the middle, an
 * eye at each end, tied round with a thread of undyed linen.
 */
function skein(g: GearSculptor, a: V3, b: V3, R: number, dye: Dye, o: { twist?: number; lift?: number; tieAt?: number } = {}): void {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  d.normalize();
  const side = new THREE.Vector3(-d.z, 0, d.x).normalize();
  const pts: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const sway = Math.sin(t * Math.PI * 2) * R * 0.25;
    const lift = Math.sin(t * Math.PI) * (o.lift ?? 0);
    pts.push([lerp(a[0], b[0], t) + side.x * sway, lerp(a[1], b[1], t) + lift, lerp(a[2], b[2], t) + side.z * sway]);
  }
  const base = g.tone(dye.base, 0.03);
  strand(g, pts, { r: (t) => R * (0.62 + 0.38 * Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.7)), color: base, dark: dye.dark, light: dye.light, plies: 2, groove: 0.3, twist: o.twist ?? 2.4, threads: 8, fine: 0.06, segs: 44, sides: 16 });
  // the eyes: the loop the twist leaves at each end
  for (const [p, s] of [
    [a, -1],
    [b, 1],
  ] as const) {
    const c: V3 = [p[0] + d.x * s * R * 0.62, p[1] + d.y * s * R * 0.62, p[2] + d.z * s * R * 0.62];
    g.ring(c, [side.x * 0.25, 1, side.z * 0.25], R * 0.46, R * 0.22, { color: g.tone(dye.base, 0.03), topColor: dye.light, bottomColor: dye.dark, materialType: MAT_HAIR, plumMask: 0.2, sides: 7, segs: 14 });
  }
  // the tie: three turns of linen thread and its knot
  const tt = o.tieAt ?? 0.5;
  const m: V3 = [lerp(a[0], b[0], tt), lerp(a[1], b[1], tt) + Math.sin(tt * Math.PI) * (o.lift ?? 0), lerp(a[2], b[2], tt)];
  for (const k of [-1, 0, 1]) {
    g.ring([m[0] + d.x * k * 0.008, m[1] + d.y * k * 0.008, m[2] + d.z * k * 0.008], [d.x, d.y, d.z], R * 0.9, 0.0036, { color: g.tone(PAL.linen, 0.04), materialType: MAT_HAIR, plumMask: 0.15, sides: 5, segs: 16 });
  }
  g.blob([m[0], m[1] + R * 0.93, m[2]], [0.009, 0.007, 0.009], { color: PAL.linen, materialType: MAT_HAIR, plumMask: 0.15, segs: 6 });
  for (const s of [-1, 1] as const) leaf(g, [m[0], m[1] + R * 0.93, m[2]], [side.x * s + d.x * 0.4, 0.5, side.z * s + d.z * 0.4], [0, 1, 0], 0.035, 0.008, PAL.linen, { curl: -0.5 });
}

// --- blocks ------------------------------------------------------------------------------------------------

const MADDER: Dye = { base: "#8c3d34", dark: "#5f2823", light: "#a95a4c" };
const SAFFRON: Dye = { base: "#9c7d3d", dark: "#725826", light: "#bda468" };
const WOAD: Dye = { base: "#506880", dark: "#364a5f", light: "#7790a4" };
const PURPLE: Dye = { base: "#743450", dark: PAL.tyrianDark, light: "#9a5876" };
/** Eastern silk: a dulled sea-green that shines pale on every fold. */
const SILK = { base: "#6f9f98", dark: "#44706d", light: "#bfdcd2" };

// --- tokens, tesserae and ingots: flat things cut or cast with an outline of their own -------------------------

/** Dulled lead: blue-grey, chalky where it has oxidised. */
const LEADM: Metal = { base: "#4f5a66", bright: "#8593a0", dark: "#2c353f", mat: MAT_EARTH, recess: 0.15 };
/** Ivory worked flat: warm cream, yellowed at the edges and where hands held it. */
const IVORY: Metal = { base: "#d9ccb0", bright: "#eee5cf", dark: "#a69677", mat: MAT_ORGANIC, recess: 0.2 };
const INK = "#4a3a2c";

function ovalPts(cx: number, cy: number, rx: number, ry: number, rot = 0, n = 8): P2[] {
  const out: P2[] = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}

interface Tok {
  hx: number;
  hy: number;
  r: number;
  T: number;
  m: Metal;
  seed: number;
  /** pale oxide or salts that bloom on the surface */
  bloom?: string;
  /** the device on the face, drawn in the face's frame (origin the middle of the face, +Z out) */
  device?: (g: GearSculptor, Ff: Frame, tk: Tok) => void;
  /** metres by which the corner at 45 degrees is knocked off */
  chip?: number;
}

/** A square or oblong piece with soft corners, an uneven outline, a raised border and a dished face. */
function token(g: GearSculptor, F: Frame, tk: Tok, faceUp = true): void {
  const rr = roundRect(tk.hx, tk.hy, tk.r);
  const m = tk.m;
  const B = col(g.tone(m.base, 0.025));
  const D = col(m.dark);
  const L = col(m.bright);
  const BL = col(tk.bloom ?? m.bright);
  const outline = (u: number): [number, number] => {
    const [x, y] = rr(u);
    const k = 1 + 0.035 * (ringNoise(u * TAU, 2.2, 0, tk.seed) - 0.5) * 2;
    let kk = k;
    if (tk.chip) {
      const d = Math.abs(u - 0.62);
      kk -= (tk.chip / tk.hx) * Math.max(0, 1 - d / 0.035);
    }
    return [x * kk, y * kk];
  };
  const rough = 0.0008;
  plate(g, {
    outline,
    nu: 64,
    thick: tk.T,
    rings: [0.035, 0.08, 0.16, 0.28, 0.42, 0.6, 0.8],
    backRings: [0.04, 0.4, 0.7],
    taper: 0.97,
    front: (x, y, t) => rough * (vnoise(x * 25 + tk.seed, y * 25, tk.seed + 1) - 0.5) * 2 * smoothstep(0, 0.2, t) + tk.T * 0.035 * smoothstep(0.03, 0.07, t) * (1 - smoothstep(0.1, 0.17, t)),
    back: (x, y, t) => rough * (vnoise(x * 25 + 9, y * 25, tk.seed + 4) - 0.5) * 2 * smoothstep(0, 0.2, t),
    color: m.base,
    materialType: m.mat,
    pos: F.pos,
    rot: F.rot,
    plumMask: 0.12,
    paint: (a) => {
      const n = vnoise(a.x * 14 + tk.seed, a.y * 14, tk.seed + 2);
      const c = B.clone();
      if (a.face === 0) return c.lerp(L, 0.2 + 0.35 * n);
      if (a.t < 0.07) return c.lerp(D, 0.28 + 0.3 * n);
      c.lerp(D, 0.2 + 0.3 * n);
      if (a.t < 0.17) c.lerp(L, 0.45);
      c.lerp(BL, smoothstep(0.6, 0.74, vnoise(a.x * 23 + 5, a.y * 23, tk.seed + 7)) * 0.6);
      return c;
    },
    crease: (a) => (a.face !== 0 && a.t > 0.17 ? -m.recess * (0.2 + 0.4 * vnoise(a.x * 19, a.y * 19, tk.seed + 8)) : 0),
    bevel: (a) => (a.face === 0 ? 0.8 : a.t < 0.17 ? 0.6 : 0.1),
  });
  if (faceUp && tk.device) tk.device(g, F.local([0, 0, tk.T / 2 + 0.0008]), tk);
}

function tokenLying(g: GearSculptor, tk: Tok, at: V3, spin: number, up = true): void {
  token(g, Frame.of([at[0], at[1] + tk.T / 2, at[2]], ["z", spin], ["x", -Math.PI / 2]), tk, up);
}

/** A stack of blank pieces, each a little off the one before, topped by one showing its face; returns the height. */
function tokenStack(g: GearSculptor, tk: Tok, at: P2, count: number, top?: Tok): number {
  let y = 0;
  for (let i = 0; i < count; i++) {
    const last = i === count - 1 && top;
    tokenLying(g, last ? top : { ...tk, seed: tk.seed + i * 5 }, [at[0] + (g.rnd() - 0.5) * 0.014, y, at[1] + (g.rnd() - 0.5) * 0.012], (g.rnd() - 0.5) * 0.12, Boolean(last));
    y += tk.T * 1.03;
  }
  return y;
}

/** A piece stood on its lower edge and leant back against what stands behind it. */
function tokenLeaning(g: GearSculptor, tk: Tok, foot: P2, lean: number, yaw: number): void {
  const F = standing({ R: tk.hy, T: tk.T, off: 0, m: tk.m, seed: tk.seed }, foot, lean, yaw, 0);
  token(g, F, tk, true);
}

/** An ear of wheat on a face: a stem, paired grains, and the beard. */
function wheatEar(g: GearSculptor, Ff: Frame, x: number, y0: number, len: number, o: PartColorSpec & { h: number }): void {
  stroke(g, Ff, [x, y0], [x, y0 + len], len * 0.07, o.h, o);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = 0.34 + (i / (n - 1)) * 0.52;
    const y = y0 + len * t;
    const gl = len * (0.15 - i * 0.008);
    for (const s of [-1, 1] as const) {
      pillow(g, Ff, ovalPts(x + s * gl * 0.62, y + gl * 0.35, gl * 0.55, gl * 1.08, s * 0.42, 8), { h: o.h * 1.6, color: o.color, top: o.topColor, foot: o.bottomColor, mat: o.materialType ?? MAT_METAL, steep: 2, rows: 3, nu: 12 });
    }
  }
  for (const s of [-1, 0, 1] as const) stroke(g, Ff, [x, y0 + len * 0.9], [x + s * len * 0.12, y0 + len * 1.12], len * 0.018, o.h * 0.7, o);
}

// --- ingots ---------------------------------------------------------------------------------------------------

interface IngotSpec {
  outline: (u: number) => readonly [number, number];
  T: number;
  m: Metal;
  seed: number;
  taper: number;
  /** the face's height at (x, y) before the stamp: dishing, ripples of cooling, blisters */
  face?: (x: number, y: number, t: number) => number;
  paint?: (a: PlateAt, base: THREE.Color) => THREE.Color | null;
  tint?: string;
}

function ingot(g: GearSculptor, F: Frame, o: IngotSpec): void {
  const m = o.m;
  const B = col(g.tone(o.tint ?? m.base, 0.025));
  const D = col(m.dark);
  const L = col(m.bright);
  plate(g, {
    outline: o.outline,
    nu: 72,
    thick: o.T,
    rings: [0.03, 0.09, 0.22, 0.5, 0.8],
    backRings: [0.04, 0.4],
    edgeRows: 3,
    edgeSpan: 0.7,
    taper: o.taper,
    front: (x, y, t) => (o.face ? o.face(x, y, t) : 0),
    back: (x, y, t) => 0.0016 * (vnoise(x * 18 + 4, y * 18, o.seed + 5) - 0.5) * smoothstep(0, 0.2, t),
    color: m.base,
    materialType: m.mat,
    pos: F.pos,
    rot: F.rot,
    plumMask: 0.12,
    paint: (a) => {
      const n = vnoise(a.x * 11 + o.seed, a.y * 11, o.seed + 2);
      const c = B.clone();
      if (a.face === 0) return c.lerp(D, 0.5 + 0.3 * n).lerp(L, 0.8 * smoothstep(0.3, 0.6, a.s) * smoothstep(0.6, 0.72, vnoise(a.x * 22 + 3, a.y * 22, o.seed + 13)));
      const p = o.paint ? o.paint(a, c) : null;
      if (p) return p;
      c.lerp(D, 0.1 + 0.35 * n);
      if (a.t < 0.14) c.lerp(L, 0.5 * (1 - a.t / 0.14));
      return c;
    },
    crease: (a) => (a.face !== 0 && a.t > 0.12 ? -m.recess * (0.25 + 0.55 * vnoise(a.x * 17, a.y * 17, o.seed + 8)) : 0),
    bevel: (a) => (a.face === 0 ? 0.8 : a.t < 0.12 ? 0.55 : 0.18),
  });
}

/** The inside of a pot's mouth for a dye, a dribble's reach at an angle (crisp-edged tongues). */
function tongueReach(th: number, seed: number): number {
  return 0.02 + 0.075 * Math.pow(smoothstep(0.46, 0.58, ringNoise(th, 2.6, 0, seed)), 1.0);
}

/** A murex: a spiny whelk with a long canal and a spire, lying with its aperture toward the viewer (+Z of its frame). */
function murex(g: GearSculptor, F: Frame, s: number): void {
  const SH = "#c9b48c";
  const SH_D = "#7a5c3c";
  const SH_L = "#e4d6b4";
  const body = (a: number): V3 => [0.004 * s, (0.04 + Math.cos(a) * 0.04) * s, Math.sin(a) * 0.04 * s];
  orb(g, F.p(0, 0.04 * s, 0), [0.052 * s, 0.04 * s, 0.04 * s], {
    color: SH,
    materialType: MAT_EARTH,
    nu: 22,
    nv: 14,
    sit: 0.45,
    rot: F.rot,
    plumMask: 0.15,
    bump: (th, ph) => 0.07 * Math.pow(Math.max(0, Math.cos(th * 3)), 3) * Math.sin(ph * Math.PI) + 0.025 * Math.sin(ph * Math.PI * 4),
    paint: (th, ph) => {
      const band = smoothstep(0.55, 0.62, Math.sin(ph * Math.PI * 5 + 0.7));
      return col(SH).lerp(col(SH_D), band * 0.7).lerp(col(SH_L), smoothstep(0.7, 0.9, ringNoise(th, 2, ph * 4, 3)) * 0.4);
    },
    crease: () => -0.1,
  });
  // the spire: whorls dwindling away from the body, each with its own tone and a small knob on its shoulder
  for (let i = 1; i <= 4; i++) {
    const r = (0.034 - i * 0.0065) * s;
    const c = F.p(-(0.036 + i * 0.019) * s, (0.043 + i * 0.002) * s, 0);
    g.blob(c, [0.015 * s, r, r], { color: g.tone(i % 2 ? SH : SH_L, 0.03), materialType: MAT_EARTH, plumMask: 0.15, segs: 9 });
  }
  // the canal: a long tapering beak, curving away
  g.cord([F.p(0.04 * s, 0.036 * s, 0.002 * s), F.p(0.085 * s, 0.03 * s, 0.006 * s), F.p(0.13 * s, 0.022 * s, 0.014 * s)], (t) => (0.0145 - 0.0095 * t) * s, { color: g.tone(SH, 0.03), materialType: MAT_EARTH, plumMask: 0.15, sides: 7, segs: 10 });
  // the spines: two rows of them standing from the ribs of the body whorl
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + 0.2;
    for (const [x, len] of [
      [-0.006, 0.02],
      [0.024, 0.024],
    ] as const) {
      const b0 = body(a);
      const b1 = body(a);
      const base = F.p(x * s, b0[1], b0[2]);
      const out = F.p(x * s + 0.003 * s, (0.04 + Math.cos(a) * (0.04 + len)) * s, Math.sin(a) * (0.04 + len) * s);
      void b1;
      if (base[1] < 0.012 * s || out[1] < 0.004) continue;
      g.rod(base, out, 0.0058 * s, 0.0009 * s, { color: g.tone("#b69e74", 0.03), bottomColor: SH_D, materialType: MAT_EARTH, plumMask: 0.15, sides: 5 });
    }
  }
  // the aperture: the mouth, stained with the dye it made, ringed by its pale lip
  g.blob(F.p(0.012 * s, 0.036 * s, 0.034 * s), [0.021 * s, 0.018 * s, 0.009 * s], { color: "#5a2a44", materialType: MAT_EARTH, plumMask: 0.15, segs: 9 });
  g.ring(F.p(0.012 * s, 0.036 * s, 0.037 * s), F.d(0, 0, 1), 0.021 * s, 0.0055 * s, { color: SH_L, materialType: MAT_EARTH, plumMask: 0.15, sides: 5, segs: 14, scale: [1, 0.85, 1] });
}

export const ITEMS: ItemSet = {
  // The marsupium: a round of hide drawn up on its thong, slumped with the weight in it, the rims of the
  // coins pressing through, a few of them spilt at its foot.
  purse: {
    view: { yaw: 0.5, pitch: 0.36 },
    build: (g) => {
      const Z0 = -0.06;
      const HIDE = col("#58392a");
      const LIGHT = col("#765643");
      const DARK = col("#352218");
      const PLEATS = 12;
      const pleat = (th: number): number => 0.5 + 0.5 * Math.cos(th * PLEATS + 0.5 * Math.sin(th * 3));
      // three coins inside press their rims through the hide
      const lumps: readonly (readonly [number, number, number])[] = [
        [0.35, 0.34, 0.3],
        [-1.1, 0.44, 0.27],
        [1.7, 0.26, 0.3],
        [-2.6, 0.36, 0.3],
      ];
      const press = (v: number, th: number): number => {
        let s = 0;
        for (const [a, vv, w] of lumps) {
          const da = Math.atan2(Math.sin(th - a), Math.cos(th - a));
          s += 1 - smoothstep(0.6, 1, Math.hypot(da / w, (v - vv) / 0.12));
        }
        return Math.min(1, s);
      };
      turned(
        g,
        [
          [0, 0.004],
          [0.09, 0.004],
          [0.15, 0.028],
          [0.176, 0.085],
          [0.168, 0.15],
          [0.128, 0.21],
          [0.08, 0.25],
          [0.054, 0.272],
          [0.05, 0.29],
        ],
        {
          color: "#58392a",
          materialType: MAT_LEATHER,
          segs: 44,
          rows: 30,
          wobble: 0.02,
          pos: [0, 0, Z0],
          plumMask: 0.3,
          // gathered to the neck in pleats, slumped to one side, the coins showing through
          relief: (v, th) => -0.024 * smoothstep(0.42, 0.95, v) * pleat(th) + 0.009 * press(v, th) + 0.014 * Math.cos(th - 2.2) * Math.sin(Math.PI * clamp(v * 1.25, 0, 1)),
          paint: (v, th, y) => {
            const c = HIDE.clone();
            // scuffed pale where the coins rub from inside and on the belly, dark in the pleats and where it sits
            c.lerp(LIGHT, press(v, th) * 0.6 + 0.4 * smoothstep(0.5, 0.9, ringNoise(th, 2.2, y * 9, 4)) * (1 - smoothstep(0.45, 0.8, v)));
            c.lerp(DARK, smoothstep(0.45, 1, v) * pleat(th) * 0.8 + (1 - smoothstep(0, 0.12, v)) * 0.55 + 0.25 * ringNoise(th, 3, y * 14, 9));
            return c;
          },
          crease: (v, th) => -0.6 * smoothstep(0.5, 0.95, v) * pleat(th),
        }
      );
      // the mouth above the thong: a ruff of pleats, the flesh side showing inside
      turned(
        g,
        [
          [0.05, 0.286],
          [0.06, 0.3],
          [0.088, 0.326],
          [0.112, 0.352],
          [0.12, 0.368],
        ],
        {
          color: "#58392a",
          materialType: MAT_LEATHER,
          segs: 44,
          rows: 10,
          wobble: 0.03,
          thickness: 0.007,
          innerColor: PAL.rawhide,
          pos: [0, 0, Z0],
          plumMask: 0.3,
          relief: (v, th) => 0.024 * v * (0.5 - pleat(th)) * 2,
          paint: (v, th) => HIDE.clone().lerp(DARK, pleat(th) * 0.7 * (1 - v * 0.4)).lerp(LIGHT, (1 - pleat(th)) * v * 0.5),
          crease: (v, th) => -0.5 * pleat(th) * (1 - v),
        }
      );
      turned(
        g,
        [
          [0, 0.3],
          [0.058, 0.302],
        ],
        { color: PAL.blackened, materialType: MAT_LEATHER, segs: 14, rows: 1, wobble: 0, smooth: false, pos: [0, 0, Z0], plumMask: 0.3 }
      );
      // the thong: twice round the neck, knotted in front, its two ends hanging with a knot in each
      const THONG = { color: g.tone(PAL.rawhide, 0.03), bottomColor: PAL.leatherLight, materialType: MAT_LEATHER, plumMask: 0.2 };
      for (const [y, r] of [
        [0.278, 0.058],
        [0.289, 0.055],
      ] as const) {
        g.ring([0, y, Z0], [0.03, 1, 0.02], r, 0.006, { ...THONG, sides: 6, segs: 28 });
      }
      const kx = Math.sin(0.55) * 0.062;
      const kz = Math.cos(0.55) * 0.062 + Z0;
      g.blob([kx, 0.284, kz], [0.015, 0.012, 0.012], { ...THONG, segs: 7 });
      const ends: V3[][] = [
        [
          [kx, 0.284, kz],
          [kx + 0.03, 0.262, kz + 0.035],
          [kx + 0.045, 0.2, kz + 0.078],
          [kx + 0.06, 0.12, kz + 0.115],
          [kx + 0.085, 0.045, kz + 0.14],
          [kx + 0.125, 0.012, kz + 0.19],
        ],
        [
          [kx, 0.284, kz],
          [kx - 0.03, 0.27, kz + 0.035],
          [kx - 0.06, 0.215, kz + 0.07],
          [kx - 0.075, 0.15, kz + 0.105],
          [kx - 0.085, 0.1, kz + 0.125],
        ],
      ];
      for (const pts of ends) {
        g.cord(pts, 0.0052, { ...THONG, segs: 22, sides: 6 });
        const e = pts[pts.length - 1];
        g.blob(e, [0.01, 0.009, 0.01], { ...THONG, segs: 6 });
      }
      // the spill: a denarius on an as, an aureus, a sestertius tipped against the bag
      lying(g, small(AS, 0.062, 5), [-0.105, 0, 0.215 + Z0], 0.4, "obverse");
      tipped(g, small(DENARIUS, 0.055, 6), [-0.17, 0.255 + Z0], 0.2, Math.PI * 1.95, 0.9, "obverse");
      lying(g, small(AUREUS, 0.056, 7), [0.045, 0, 0.275 + Z0], -0.5, "obverse");
      tipped(g, small(SESTERTIUS, 0.068, 8), [0.2, 0.12 + Z0], 0.95, Math.PI * 0.72, 0.3, "obverse");
    },
  },

  // The aureus of Augustus: thick struck gold, his laureate head, leant on a short stack of its fellows.
  gold_aureus: {
    view: { yaw: 0.34, pitch: 0.3 },
    build: (g) => {
      const c = AUREUS;
      const n = 7;
      const footZ = 0.085;
      const lean = 0.3;
      const zs = restZ(c, footZ, lean, c.T * n * 1.02);
      stack(g, c, [0.0, zs - c.R], n, "reverse");
      mint(g, standing(c, [0.0, footZ], lean, 0.05, 0.04), c);
      lying(g, { ...c, seed: 7, cracks: [0.5] }, [0.2, 0, 0.14], 2.2, "obverse");
    },
  },

  // The denarius of the Republic: silver, Roma helmeted and the X of ten asses, toned black in its hollows.
  silver_denarius: {
    view: { yaw: 0.3, pitch: 0.3 },
    build: (g) => {
      const c = DENARIUS;
      const zs = restZ(c, 0.1, 0.36, c.T * 2.04);
      lying(g, { ...c, seed: 12, cracks: [0.7] }, [0.06, 0, zs - c.R + 0.012], 0.6, "blank");
      lying(g, { ...c, seed: 13, cracks: [0.2] }, [0.1, c.T * 1.02, zs - c.R - 0.01], 2.5, "reverse");
      mint(g, standing(c, [-0.02, 0.1], 0.36, -0.05, -0.07), c);
      lying(g, { ...c, seed: 14, cracks: [0.4, 0.9] }, [0.21, 0, 0.15], 1.1, "reverse");
    },
  },

  // The sestertius: a broad heavy piece of pale brass, Hadrian bearded and cloaked, the unit Rome counted in.
  brass_sestertius: {
    view: { yaw: 0.38, pitch: 0.3 },
    build: (g) => {
      const c = SESTERTIUS;
      stack(g, c, [0.07, restZ(c, 0.09, 0.3, c.T * 3.06) - c.R], 3, "reverse");
      mint(g, standing(c, [-0.02, 0.09], 0.3, 0.08, 0.04), c);
    },
  },

  // The as: red copper small change, Claudius bare-headed, green in the letters, on a spill of its like.
  copper_as: {
    view: { yaw: 0.3, pitch: 0.32 },
    build: (g) => {
      const c = AS;
      const zs = restZ(c, 0.08, 0.38, c.T * 2.04);
      stack(g, c, [-0.05, zs - c.R], 2, "reverse");
      mint(g, standing(c, [0.02, 0.08], 0.38, 0.04, 0.09), c);
      lying(g, { ...c, seed: 25, cracks: [0.1] }, [-0.2, 0, 0.16], 0.3, "reverse");
      tipped(g, { ...c, seed: 26, cracks: [0.6] }, [-0.36, 0.06], 0.2, Math.PI * 1.9, 2, "obverse");
    },
  },

  // The solidus: thin, broad, bright gold; the emperor faces you, crowned, the cross and orb in his hand.
  gold_solidus: {
    view: { yaw: 0.32, pitch: 0.42 },
    build: (g) => {
      const c: Coinage = { ...SOLIDUS, R: 0.086, T: 0.0085, rough: 0.0005 };
      // the dish: a bronze patera, shallow, with a rolled rim and a short flat handle, green in its foot ring
      const BZ = col("#3f392a");
      const BZ_D = col("#262619");
      turned(
        g,
        [
          [0, 0.0],
          [0.12, 0.0],
          [0.13, 0.004],
          [0.16, 0.014],
          [0.19, 0.034],
          [0.205, 0.056],
          [0.208, 0.06],
        ],
        {
          color: "#3f392a",
          materialType: MAT_BRONZE,
          segs: 26,
          rows: 12,
          wobble: 0.008,
          thickness: 0.01,
          innerColor: "#4a4130",
          pos: [0, 0, 0.0],
          plumMask: 0.12,
          paint: (v, th, y) => {
            const c2 = BZ.clone().lerp(BZ_D, 0.35 * ringNoise(th, 2, y * 9, 4));
            c2.lerp(col("#6f8a72"), smoothstep(0.55, 0.8, ringNoise(th, 4, y * 25, 8)) * (1 - smoothstep(0.1, 0.5, v)) * 0.6);
            c2.lerp(col("#9a8250"), smoothstep(0.86, 0.98, v) * 0.85);
            return c2;
          },
          crease: (v) => -0.25 * (1 - smoothstep(0, 0.2, v)),
        }
      );
      // the rim rolled over, so the wall's edge is a bead and not a film
      g.ring([0, 0.06, 0], [0, 1, 0], 0.2, 0.0065, { color: "#9a8250", materialType: MAT_BRONZE, sides: 6, segs: 40, plumMask: 0.12 });
      // a concentric groove in the floor of it
      g.ring([0, 0.0035, 0], [0, 1, 0], 0.1, 0.0022, { color: "#5c5038", materialType: MAT_BRONZE, sides: 4, segs: 36, plumMask: 0.12 });
      // the handle, flat, with a hanging hole, on the rim at the back
      g.box(0.07, 0.008, 0.048, 0.003, { color: g.tone("#7b6a47", 0.03), topColor: "#a5905f", materialType: MAT_BRONZE, pos: [0, 0.055, -0.236], plumMask: 0.12 });
      g.box(0.03, 0.008, 0.04, 0.003, { color: g.tone("#7b6a47", 0.03), materialType: MAT_BRONZE, pos: [0, 0.052, -0.212], plumMask: 0.12 });
      // the coins in it: laid in a heap, each a little tilted, the dish's slope tipping them toward the middle
      const tilted = (at: V3, spin: number, tx: number, tz: number, seed: number, up: "obverse" | "reverse", lod = 1): void => {
        const F = Frame.of([at[0], at[1] + c.T / 2, at[2]], ["z", spin], ["x", up === "reverse" ? Math.PI / 2 : -Math.PI / 2], ["x", tx], ["z", tz]);
        mint(g, F, { ...c, seed, bent: 0.0005 }, lod, up);
      };
      // a loose spill: thin discs slid over one another at every tilt, the top ones showing the emperor's bust
      const floor: readonly (readonly [number, number, number, number, number, number])[] = [
        [-0.07, 0.01, -0.01, 0.06, -0.08, 1],
        [0.07, 0.012, -0.04, -0.07, 0.1, 1],
        [0.05, 0.022, 0.05, 0.12, -0.16, 1],
      ];
      floor.forEach(([x, y, z, tx, tz, lod], i) => tilted([x, y, z], i * 1.9, tx, tz, 33 + i, i % 2 ? "reverse" : "obverse", lod));
      {
        const big: Coinage = { ...c, R: 0.118, T: 0.0105 };
        const F = Frame.of([0.0, 0.07, 0.0], ["z", 0.0], ["x", -Math.PI / 2], ["x", 0.5], ["z", -0.08]);
        mint(g, F, { ...big, seed: 41 }, 0, "obverse");
      }
      // one laid up the far slope of the dish, facing the viewer, one fallen over the near rim onto the table
      tilted([0.02, 0.05, -0.115], 0.2, 0.5, 0.0, 47, "obverse", 1);
      lying(g, { ...c, seed: 51 }, [-0.25, 0, 0.12], 0.7, "obverse", 1);
    },
  },

  // Aes rude: before there were coins, bronze was money by weight. Rough pieces broken from a cast cake,
  // green where they lay in the ground, bright where they were last chopped.
  aes_rude: {
    view: { yaw: 0.5, pitch: 0.4 },
    build: (g) => {
      const SKIN_HEX = "#4b423b";
      const SKIN = col(SKIN_HEX);
      const SKIN_B = col("#2f2b29");
      const VERD = col("#34443b");
      const OCHRE = col("#7f6a47");
      const CUT = col("#86605a");
      const CUT_L = col("#94695f");
      const hash = (a: number, b: number): number => {
        const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
        return x - Math.floor(x);
      };
      const qk = (v: THREE.Vector3): string => `${Math.round(v.x * 4000)},${Math.round(v.y * 4000)},${Math.round(v.z * 4000)}`;
      // A broken lump: a hard convex hull of a few hash-seeded points on a squashed ellipsoid (some pushed in).
      // `cut` clips the cloud with a plane and ring-fills it, so the hull has one large flat fracture polygon.
      // Edges are rubbed only where neighbouring faces meet at more than 25 degrees, as a soft 5 mm falloff.
      const hull = (cx: number, cz: number, radii: V3, seed: number, nPts: number, yaw: number, cut?: V3) => {
        let pts: THREE.Vector3[] = [];
        for (let k = 0; k < nPts; k++) {
          const a = hash(k, seed) * TAU;
          const e = Math.asin(lerp(-0.7, 1, hash(k + 50, seed + 1)));
          const rr = k % 5 === 4 ? lerp(0.62, 0.78, hash(k, seed + 2)) : lerp(0.86, 1.04, hash(k, seed + 3));
          pts.push(new THREE.Vector3(Math.cos(a) * Math.cos(e) * radii[0] * rr, Math.sin(e) * radii[1] * rr, Math.sin(a) * Math.cos(e) * radii[2] * rr));
        }
        let cutN: THREE.Vector3 | null = null;
        let cutC = new THREE.Vector3();
        if (cut) {
          cutN = new THREE.Vector3(...cut).normalize();
          const support = Math.hypot(radii[0] * cutN.x, radii[1] * cutN.y, radii[2] * cutN.z);
          const dCut = support * 0.58;
          pts = pts.filter((q) => q.dot(cutN as THREE.Vector3) <= dCut - 0.004);
          cutC = cutN.clone().multiplyScalar(dCut);
          const u = new THREE.Vector3().crossVectors(cutN, new THREE.Vector3(0, 1, 0)).normalize();
          const v = new THREE.Vector3().crossVectors(cutN, u).normalize();
          const na = 7;
          for (let k = 0; k < na; k++) {
            const a = ((k + hash(k, seed + 11) * 0.5) / na) * TAU;
            const ra = lerp(0.8, 1.0, hash(k, seed + 12));
            pts.push(cutC.clone().addScaledVector(u, Math.cos(a) * radii[0] * 0.78 * ra).addScaledVector(v, Math.sin(a) * radii[1] * 0.74 * ra));
          }
        }
        const raw = new ConvexGeometry(pts);
        const rp = raw.getAttribute("position") as THREE.BufferAttribute;
        let minY = Infinity;
        for (let i2 = 0; i2 < rp.count; i2++) minY = Math.min(minY, rp.getY(i2));
        const nFace = Math.floor(rp.count / 3);
        const T: THREE.Vector3[][] = [];
        const faceN: THREE.Vector3[] = [];
        const edgeFaces = new Map<string, number[]>();
        for (let f = 0; f < nFace; f++) {
          const P3 = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(rp, f * 3 + k));
          T.push(P3);
          faceN.push(new THREE.Vector3().subVectors(P3[1], P3[0]).cross(new THREE.Vector3().subVectors(P3[2], P3[0])).normalize());
          for (let k = 0; k < 3; k++) {
            const a = qk(P3[k]);
            const b = qk(P3[(k + 1) % 3]);
            const key = a < b ? `${a}|${b}` : `${b}|${a}`;
            const arr = edgeFaces.get(key);
            if (arr) arr.push(f);
            else edgeFaces.set(key, [f]);
          }
        }
        // faces within 3 degrees share one plane and one tone
        const group: number[] = new Array(nFace).fill(-1);
        let nGroups = 0;
        for (let f = 0; f < nFace; f++) {
          if (group[f] >= 0) continue;
          for (let f2 = f; f2 < nFace; f2++) if (group[f2] < 0 && faceN[f].dot(faceN[f2]) > 0.9986) group[f2] = nGroups;
          nGroups++;
        }
        const pos: number[] = [];
        const nor: number[] = [];
        const tint: number[] = [];
        const bev: number[] = [];
        const cre: number[] = [];
        const push = (v: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, b: number): void => {
          pos.push(v.x, v.y, v.z);
          nor.push(n.x, n.y, n.z);
          const cc = b > 0 ? c.clone().lerp(OCHRE, b * (0.15 + 0.6 * smoothstep(-0.1, 0.8, n.y))) : c;
          tint.push(cc.r, cc.g, cc.b);
          bev.push(b);
          cre.push(-0.3 * (1 - smoothstep(0, 0.07, v.y - minY)));
        };
        for (let f = 0; f < nFace; f++) {
          const P = T[f];
          const n = faceN[f];
          const ctr = P[0].clone().add(P[1]).add(P[2]).divideScalar(3);
          const isCut = !!cutN && n.dot(cutN) > 0.9986;
          let c: THREE.Color;
          if (isCut) c = CUT.clone().lerp(CUT_L, hash(group[f], seed) * 0.4);
          else {
            c = SKIN.clone().lerp(SKIN_B, 0.1 + 0.7 * hash(group[f], seed + 7));
            if (n.y < 0.2 && ctr.y - minY < radii[1] * 0.9 && hash(group[f], seed + 9) > 0.6) c.lerp(VERD, 0.5);
          }
          const hard: boolean[] = [0, 1, 2].map((k) => {
            const a = qk(P[k]);
            const b = qk(P[(k + 1) % 3]);
            const arr = edgeFaces.get(a < b ? `${a}|${b}` : `${b}|${a}`) ?? [];
            const other = arr.find((q) => q !== f);
            return other !== undefined && n.dot(faceN[other]) < Math.cos((25 * Math.PI) / 180);
          });
          const nIn = [0, 1, 2].map((k) => n.clone().cross(new THREE.Vector3().subVectors(P[(k + 1) % 3], P[k])).normalize());
          const inr = Math.min(...[0, 1, 2].map((k) => Math.abs(ctr.clone().sub(P[k]).dot(nIn[k]))));
          const w = Math.min(0.005, 0.4 * inr);
          const Q = [0, 1, 2].map((k) => {
            const ia = (k + 2) % 3;
            const oa = hard[ia] ? w : 0;
            const ob = hard[k] ? w : 0;
            const na = nIn[ia];
            const nb = nIn[k];
            const d = na.dot(nb);
            const det = 1 - d * d;
            if (det < 1e-5) return P[k].clone();
            const al = (oa - d * ob) / det;
            const be = (ob - d * oa) / det;
            return P[k].clone().addScaledVector(na, al).addScaledVector(nb, be);
          });
          const mk = [0, 1, 2].map((k) => (hard[(k + 2) % 3] || hard[k] ? 0.6 : 0));
          for (let k = 0; k < 3; k++) {
            const k3 = (k + 1) % 3;
            push(P[k], n, c, mk[k]);
            push(P[k3], n, c, mk[k3]);
            push(Q[k3], n, c, 0);
            push(P[k], n, c, mk[k]);
            push(Q[k3], n, c, 0);
            push(Q[k], n, c, 0);
          }
          push(Q[0], n, c, 0);
          push(Q[1], n, c, 0);
          push(Q[2], n, c, 0);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
        geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
        geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bev, 1));
        geo.setAttribute("aCrease", new THREE.Float32BufferAttribute(cre, 1));
        const py = -minY + 0.003;
        g.b.addGeometry(geo, { color: SKIN_HEX, materialType: MAT_METAL, plumMask: 0.15, bevelBoost: 1.1, pos: [cx, py, cz], rot: [0, yaw, 0] }, true);
        raw.dispose();
        if (!cutN) return null;
        const up = new THREE.Vector3(0, 1, 0);
        return { c: cutC.clone().applyAxisAngle(up, yaw).add(new THREE.Vector3(cx, py, cz)), n: cutN.clone().applyAxisAngle(up, yaw) };
      };
      const fr = hull(-0.03, -0.02, [0.19, 0.15, 0.16], 2, 12, -0.15, [0.15, 0.25, 1]);
      hull(0.21, 0.09, [0.1, 0.09, 0.085], 5, 10, 2.1);
      hull(-0.19, 0.13, [0.075, 0.066, 0.07], 9, 9, 4.0);
      // scratches: fine cuts the chisel left, lying flush on the flat fracture
      if (fr) {
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), fr.n);
        const G = new Frame([fr.c.x + fr.n.x * 0.0012, fr.c.y + fr.n.y * 0.0012, fr.c.z + fr.n.z * 0.0012], q);
        for (let k = 0; k < 16; k++) {
          const L = 0.025 + g.rnd() * 0.045;
          g.slab(L, 0.0016, 0.0012, { color: k % 3 ? "#503632" : "#a98378", pos: G.p((g.rnd() - 0.5) * 0.08, (g.rnd() - 0.5) * 0.07, 0), rot: G.r([0, 0, 0.5 + (g.rnd() - 0.5) * 0.4]), plumMask: 0.1 });
        }
      }
      // the sprue: the stub of the runner the metal came down, snapped off rough, the same dark bronze as the skin
      g.rod([-0.14, 0.15, -0.08], [-0.21, 0.215, -0.11], 0.026, 0.02, { color: SKIN_HEX, materialType: MAT_METAL, plumMask: 0.2, sides: 6, bevelBoost: 1.6 });
      g.blob([-0.21, 0.216, -0.11], [0.021, 0.014, 0.021], { color: "#5c5047", materialType: MAT_METAL, plumMask: 0.15, segs: 6 });
      // chips from the chopping
      hull(0.1, 0.26, [0.028, 0.024, 0.026], 13, 8, 1.0);
      hull(0.28, -0.03, [0.024, 0.02, 0.022], 17, 8, 2.2);
    },
  },

  // Aes grave: the as when an as was a pound of bronze. Cast, not struck: thick as a biscuit, Janus of
  // the two faces soft in the mould's relief, the stubs of the pouring channel still on its edge.
  aes_grave: {
    view: { yaw: 0.36, pitch: 0.3 },
    build: (g) => {
      const c = AES_GRAVE;
      const zs = restZ(c, 0.1, 0.42, c.T * 1.0);
      lying(g, { ...c, seed: 43 }, [-0.1, 0, zs - c.R], 0.5, "reverse", 0);
      const F = standing(c, [0.03, 0.1], 0.42, 0.04, 0.12);
      mint(g, F, c);
      // where the metal ran in and on to the next mould: two stubs on the edge, snapped off rough
      for (const a of [0.9, 0.9 + Math.PI]) {
        const r0 = c.R * 0.97;
        const r1 = c.R * 1.07;
        g.rod(F.p(Math.cos(a) * r0, Math.sin(a) * r0, 0), F.p(Math.cos(a) * r1, Math.sin(a) * r1, 0), 0.02, 0.016, { color: g.tone(AES.base, 0.03), topColor: AES.bright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 7, bevelBoost: 1.6 });
        g.blob(F.p(Math.cos(a) * r1, Math.sin(a) * r1, 0), [0.015, 0.012, 0.015], { color: "#a98360", materialType: MAT_BRONZE, plumMask: 0.1, segs: 6, bevelBoost: 2 });
      }
    },
  },

  // The provisino of the Roman Senate: a thin little silver penny, never flat, clipped at the edge, the
  // cross on one side; and among them one gold florin of Florence, which did the city's real business.
  medieval_denari: {
    view: { yaw: 0.3, pitch: 0.34 },
    build: (g) => {
      const c = DENARO;
      // a heap of pennies, each lying on the last at its own angle
      const heap: readonly (readonly [number, number, number, number, number])[] = [
        [-0.13, 0, -0.13, 0, 0],
        [0.07, 0, -0.16, 0, 0],
        [-0.03, 0.01, -0.09, 0.1, 1.2],
        [-0.16, 0.012, -0.02, 0.13, 3.3],
        [0.1, 0.012, -0.06, 0.12, 5.2],
        [-0.02, 0.026, -0.12, 0.08, 2.4],
      ];
      heap.forEach(([x, y, z, tilt, toward], i) => {
        const F = Frame.of([x, y + c.T / 2 + Math.sin(tilt) * c.R * 0.5 + 0.005, z], ["z", i * 1.7], ["x", -Math.PI / 2], ["z", tilt], ["y", toward]);
        mint(g, F, { ...c, seed: 55 + i * 2, cracks: [(i * 0.37) % 1] }, 1, i % 2 ? "obverse" : "reverse");
      });
      const lean = 0.5;
      mint(g, standing(c, [0.03, 0.1], lean, 0.03, 0.06), c);
      // the florin: the lily of Florence
      const fl: Coinage = { R: 0.1, T: 0.012, m: GOLD, seed: 71, off: 0.015, rough: 0.0006 };
      const F = Frame.of([-0.2, fl.T / 2, 0.15], ["z", 0.4], ["x", -Math.PI / 2]);
      flan(g, F, fl, 1);
      const face = F.local([0, 0, fl.T / 2]);
      lineRing(g, face, GOLD, fl.R * 0.9, fl.R * 0.03, [0, 0], 26);
      const R = fl.R;
      const petal = (pts: readonly P2[], h: number): void =>
        pillow(
          g,
          face,
          pts.map(([x, y]) => [x * R, y * R] as P2),
          { ...raised(g, GOLD, R * h), nu: pts.length * 2, rows: 3 }
        );
      petal(
        [
          [0, -0.1],
          [0.12, 0.2],
          [0, 0.62],
          [-0.12, 0.2],
        ],
        0.08
      );
      for (const sx of [-1, 1] as const)
        petal(
          [
            [sx * 0.06, -0.1],
            [sx * 0.2, 0.12],
            [sx * 0.42, 0.34],
            [sx * 0.58, 0.2],
            [sx * 0.5, 0.02],
            [sx * 0.34, 0.14],
            [sx * 0.18, -0.08],
          ],
          0.06
        );
      stroke(g, face, [-R * 0.24, -R * 0.16], [R * 0.24, -R * 0.16], R * 0.09, R * 0.07, lettering(GOLD));
      for (const sx of [-0.14, 0, 0.14]) stroke(g, face, [sx * R, -R * 0.2], [sx * R * 2.1, -R * 0.52], R * 0.07, R * 0.05, lettering(GOLD));
    },
  },
  // The salarium: salt pressed in a mould into a loaf, bound in bands of Tiber reed, a corner knocked off
  // to show the white crystal inside the grey crust.
  salt_cake: {
    view: { yaw: 0.5, pitch: 0.38 },
    build: (g) => {
      const T = 0.13;
      const hx = 0.17;
      const hz = 0.105;
      const rr = roundRect(hx, hz, 0.03);
      const SALT = col("#e2ddd0");
      const CRUST = col("#bdb5a4");
      const GREY = col("#8d877b");
      plate(g, {
        outline: (u) => {
          const [x, y] = rr(u);
          const k = 1 + 0.03 * (ringNoise(u * TAU, 2.4, 0, 3) - 0.5) * 2;
          return [x * k, y * k];
        },
        nu: 56,
        thick: T,
        rings: [0.02, 0.06, 0.14, 0.4, 0.75],
        backRings: [0.04, 0.4],
        edgeRows: 5,
        edgeSpan: 0.8,
        taper: 0.92,
        edge: (u, s) => 0.02 * (vnoise(u * 34, s * 3, 5) - 0.5),
        front: (x, y, t) => 0.005 * (vnoise(x * 12, y * 12, 7) - 0.5) * smoothstep(0, 0.2, t) + 0.0045 * (vnoise(x * 48, y * 48, 8) - 0.5),
        color: "#e2ddd0",
        materialType: MAT_EARTH,
        pos: [0, T / 2, 0],
        rot: [-Math.PI / 2, 0, 0],
        plumMask: 0.12,
        paint: (a) => {
          const n = vnoise(a.x * 16 + 2, a.y * 16, 4);
          const speck = vnoise(a.x * 120, a.y * 120, 6);
          const c = SALT.clone().lerp(CRUST, 0.2 + 0.35 * n);
          // grey damp where the loaf sat on a wet shelf, white glitter where crystals face the light
          c.lerp(GREY, smoothstep(0.62, 0.8, vnoise(a.x * 9, a.y * 9, 10)) * 0.55 * (1 - a.t));
          c.lerp(col("#f4f1e8"), smoothstep(0.68, 0.9, speck) * 0.7);
          if (a.face === 0) c.lerp(CRUST, 0.3);
          return c;
        },
        crease: (a) => (a.t > 0.12 ? -0.35 * vnoise(a.x * 24, a.y * 24, 9) : 0),
        bevel: (a) => (a.face === 0 ? 0.7 : 0.35),
      });
      // two bands of reed, each five stalks laid side by side right round the loaf, its own tone apiece
      const dz = hz * 0.96 + 0.011;
      const loop: V3[] = [];
      const hy0 = 0.012;
      const hy1 = T - 0.008;
      const rad = 0.02;
      const corner = (cy: number, cz: number, a0: number): void => {
        for (let k = 0; k <= 3; k++) {
          const a = a0 + (k / 3) * (Math.PI / 2);
          loop.push([0, cy + Math.sin(a) * rad, cz + Math.cos(a) * rad]);
        }
      };
      corner(hy1 - rad, dz - rad, 0);
      corner(hy1 - rad, -dz + rad, Math.PI / 2);
      corner(hy0 + rad, -dz + rad, Math.PI);
      corner(hy0 + rad, dz - rad, Math.PI * 1.5);
      const around = (x: number, off: number): V3[] => loop.map(([, y, z]) => [x, y + Math.sign(y - T / 2) * off, z + Math.sign(z) * off] as V3);
      for (const bx of [-0.085, 0.085]) {
        for (let i = -2; i <= 2; i++) {
          const x = bx + i * 0.0185;
          g.ribbon(
            around(x, (i % 2 ? 0 : 0.0016)),
            (_t, p) => {
              const ny = p.y - T / 2;
              const nz = p.z;
              const l = Math.hypot(ny / 0.7, nz) || 1;
              return [0, ny / 0.7 / l, nz / l];
            },
            0.0172,
            0.0052,
            { closed: true, samples: 56, color: g.tone(i % 2 ? "#85775a" : "#917f5d", 0.05), topColor: "#a8966f", bottomColor: "#53482f", materialType: MAT_HAIR, plumMask: 0.15, crown: 0.5 }
          );
        }
        // the twine round the middle of the band and its knot, on the front
        const tw = around(bx, 0.0068);
        g.cord([...tw, tw[0]], 0.0034, { color: g.tone("#8a7a52", 0.04), materialType: MAT_HAIR, plumMask: 0.15, segs: 48, sides: 5 });
        g.blob([bx, hy1 - 0.036, dz + 0.0085], [0.011, 0.01, 0.007], { color: "#8a7a52", materialType: MAT_HAIR, plumMask: 0.15, segs: 7 });
        for (const s of [-1, 1] as const) g.cord([[bx, hy1 - 0.036, dz + 0.009], [bx + s * 0.014, hy1 - 0.05, dz + 0.012], [bx + s * 0.018, hy1 - 0.066, dz + 0.011]], 0.0026, { color: "#8a7a52", materialType: MAT_HAIR, plumMask: 0.15, sides: 4 });
      }
      // crystal grain: the cubes of salt standing proud on the crust, each a tilted glassy block
      let placed = 0;
      for (let tries = 0; tries < 400 && placed < 110; tries++) {
        const x = (g.rnd() - 0.5) * 2 * (hx - 0.03);
        const z = (g.rnd() - 0.5) * 2 * (hz * 0.82 - 0.02);
        if (Math.abs(Math.abs(x) - 0.085) < 0.052) continue;
        const sz = 0.007 + g.rnd() * 0.009;
        placed++;
        g.slab(sz * 1.2, sz * 0.8, sz, { color: g.tone(g.rnd() < 0.4 ? "#f3f0e6" : "#dfe3e0", 0.03), topColor: "#ffffff", materialType: MAT_GLASS, plumMask: 0.1, pos: [x, T - 0.0045 + sz * 0.3, z], rot: [(g.rnd() - 0.5) * 0.9, g.rnd() * 3, (g.rnd() - 0.5) * 0.9] });
      }
      // crumbs knocked off at the corner, lumps with a clean white fracture
      for (const [x, z, r, sd] of [
        [0.215, 0.07, 0.024, 3],
        [0.185, 0.14, 0.015, 5],
        [0.25, 0.1, 0.011, 8],
        [-0.2, 0.15, 0.013, 11],
      ] as const) {
        orb(g, [x, r * 0.55, z], [r * 1.3, r * 0.9, r], { color: "#ece8de", materialType: MAT_EARTH, nu: 9, nv: 6, sit: 0.5, plumMask: 0.12, bump: (th, ph) => 0.25 * (ringNoise(th, 2, ph * 4 + sd, sd) - 0.5) });
      }
    },
  },

  // The tessera frumentaria: a square of lead stamped with an ear of wheat, the dole's proof of right to
  // grain; leant on a few of its fellows, one lying face up.
  annona_token: {
    view: { yaw: 0.32, pitch: 0.34 },
    build: (g) => {
      const base: Tok = { hx: 0.12, hy: 0.12, r: 0.02, T: 0.034, m: LEADM, seed: 61, bloom: "#dcdfd8", chip: 0.02 };
      const m = LEADM;
      const relief = (h: number): PartColorSpec & { h: number } => ({ color: mixHex(m.base, m.bright, 0.75), topColor: m.bright, bottomColor: m.dark, materialType: m.mat, h });
      const edgeLine = (Ff: Frame, hx: number, hy: number): void => {
        const o = lettering(m);
        for (const [a, b] of [
          [[-hx, -hy], [hx, -hy]],
          [[hx, -hy], [hx, hy]],
          [[hx, hy], [-hx, hy]],
          [[-hx, hy], [-hx, -hy]],
        ] as const)
          stroke(g, Ff, a as P2, b as P2, 0.0055, 0.0034, o);
      };
      const ear: Tok = {
        ...base,
        seed: 67,
        device: (gg, Ff) => {
          edgeLine(Ff, 0.09, 0.09);
          wheatEar(gg, Ff, 0, -0.08, 0.18, relief(0.0095));
        },
      };
      const modius: Tok = {
        ...base,
        seed: 71,
        device: (gg, Ff) => {
          edgeLine(Ff, 0.09, 0.09);
          textLine(gg, Ff, "FRV", [0, -0.08], 0.026, 0.024, { ...lettering(m), relief: 0.0035 });
          // the measure the dole was given by: a tapering tub with its two iron bands
          const o: Relief = { h: 0.0045, color: mixHex(m.base, m.bright, 0.4), top: m.bright, foot: m.dark, mat: m.mat };
          pillow(gg, Ff, [[-0.05, -0.05], [0.05, -0.05], [0.064, 0.026], [-0.064, 0.026]], { ...o, straight: true, steep: 4 });
          for (const y of [-0.028, 0.004]) stroke(gg, Ff, [-0.056 - y * 0.12, y], [0.056 + y * 0.12, y], 0.0065, 0.003, { color: m.dark, materialType: m.mat }, 0.003);
          for (const x of [-0.034, 0, 0.034]) stroke(gg, Ff, [x, 0.03], [x * 1.4, 0.07], 0.0045, 0.0035, lettering(m));
        },
      };
      const footZ = 0.1;
      const lean = 0.36;
      const high = base.T * 3.09;
      const stackZ = restZ({ R: base.hy, T: base.T, off: 0, m, seed: 1 }, footZ, lean, high) - base.hy;
      tokenStack(g, base, [-0.05, stackZ], 3, modius);
      tokenLeaning(g, ear, [0.035, footZ], lean, 0.05);
      tokenLying(g, { ...base, seed: 83, chip: 0 }, [-0.2, 0, 0.17], 0.55, false);
      tokenLying(g, { ...ear, seed: 89, chip: 0.012 }, [0.165, 0, 0.215], -0.3, true);
    },
  },

  // The tessera of the amphitheatre: ivory, a gate drawn in ink and the numbers of the tier and the seat,
  // with a hole to string it by.
  arena_tessera: {
    view: { yaw: 0.3, pitch: 0.34 },
    build: (g) => {
      const m = IVORY;
      const base: Tok = { hx: 0.155, hy: 0.105, r: 0.026, T: 0.016, m, seed: 91, bloom: "#f2ead6" };
      const ink = { color: INK, materialType: m.mat, plumMask: 0.1 };
      const arch = (Ff: Frame, gg: GearSculptor): void => {
        const r = 0.066;
        const cy = -0.008;
        const pts: P2[] = [[r, -0.082]];
        for (let i = 0; i <= 10; i++) {
          const a = (i / 10) * Math.PI;
          pts.push([Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
        pts.push([-r, -0.082]);
        pillow(gg, Ff, pts, { h: 0.0045, color: INK, top: "#4d3b2e", foot: "#34281f", mat: m.mat, straight: true, steep: 5, nu: pts.length, rows: 3, recess: 0.05 });
        // the keystone and the jambs and lintel of the gate
        stroke(gg, Ff, [-0.092, -0.082], [-0.092, 0.07], 0.01, 0.004, ink);
        stroke(gg, Ff, [0.092, -0.082], [0.092, 0.07], 0.01, 0.004, ink);
        stroke(gg, Ff, [-0.1, 0.074], [0.1, 0.074], 0.009, 0.004, ink);
        stroke(gg, Ff, [-0.098, -0.09], [0.098, -0.09], 0.007, 0.003, ink);
        gg.slab(0.02, 0.022, 0.006, { color: "#3a2c22", pos: Ff.p(0, cy + r + 0.007, 0.001), rot: Ff.rot, plumMask: 0.1 });
      };
      const gate: Tok = {
        ...base,
        seed: 93,
        device: (gg, Ff) => {
          arch(Ff, gg);
          // the string hole, bored near the top corner
          pillow(gg, Ff, ovalPts(-0.122, 0.074, 0.009, 0.009, 0, 8), { h: 0.0025, color: "#2c211a", top: "#3c2d22", foot: "#1d1511", mat: m.mat, steep: 5, rows: 2 });
        },
      };
      const seats: Tok = {
        ...base,
        seed: 97,
        device: (gg, Ff) => {
          textLine(gg, Ff, "XIV", [0, 0.012], 0.07, 0.056, { color: INK, materialType: m.mat, weight: 0.17, relief: 0.004 });
          stroke(gg, Ff, [-0.1, -0.05], [0.1, -0.05], 0.007, 0.0035, ink);
          textLine(gg, Ff, "CVN", [0, -0.082], 0.026, 0.024, { color: INK, materialType: m.mat, relief: 0.003 });
        },
      };
      const upper: Tok = {
        ...base,
        seed: 95,
        device: (gg, Ff) => {
          textLine(gg, Ff, "CVN", [0, 0.03], 0.05, 0.04, { color: INK, materialType: m.mat, relief: 0.004 });
          stroke(gg, Ff, [-0.09, -0.012], [0.09, -0.012], 0.007, 0.0035, ink);
          textLine(gg, Ff, "IV", [0, -0.068], 0.04, 0.034, { color: INK, materialType: m.mat, relief: 0.004 });
        },
      };
      const footZ = 0.09;
      const lean = 0.38;
      const high = base.T * 2.06;
      const stackZ = restZ({ R: base.hy, T: base.T, off: 0, m, seed: 1 }, footZ, lean, high) - base.hy;
      tokenStack(g, base, [0.06, stackZ], 2, upper);
      tokenLeaning(g, gate, [-0.015, footZ], lean, 0.04);
      tokenLying(g, { ...seats, seed: 99, hx: 0.14, hy: 0.095 }, [-0.1, 0, 0.215], 0.12, true);
    },
  },

  // A bar of treasury silver as it came from the open mould: dished, ripple-marked where it cooled, the
  // stamp of the mint sunk in its face. A second leans across the first.
  silver_ingot: {
    view: { yaw: 0.45, pitch: 0.42 },
    build: (g) => {
      const m: Metal = { base: "#46515c", bright: "#b4c0c8", dark: "#14191e", mat: MAT_METAL, recess: 0.35 };
      const L = 0.4;
      const W = 0.2;
      const T = 0.07;
      const bar = (seed: number, L2: number, W2: number, stampText: string): { out: (u: number) => [number, number]; stamp: (Ff: Frame) => void } => {
        const rr = roundRect(L2 / 2, W2 / 2, 0.026);
        return {
          out: (u) => {
            const [x, y] = rr(u);
            const k = 1 + 0.03 * (ringNoise(u * TAU, 2, 0, seed) - 0.5) * 2;
            // the sides of a mould are drawn a little inward at the middle
            return [x * k, y * k * (1 - 0.035 * Math.cos((x / (L2 / 2)) * Math.PI * 0.5 + 0.2))];
          },
          stamp: (Ff) => {
            // a stamp: a sunk-and-raised cartouche with the letters of the issue and a punch mark
            const hw = L2 * 0.17;
            const hh = W2 * 0.17;
            const lt = lettering(m);
            for (const [a, b] of [
              [[-hw, -hh], [hw, -hh]],
              [[hw, -hh], [hw, hh]],
              [[hw, hh], [-hw, hh]],
              [[-hw, hh], [-hw, -hh]],
            ] as const)
              stroke(g, Ff, a as P2, b as P2, 0.0075, 0.0045, { ...lt, color: m.dark });
            textLine(g, Ff, stampText, [0, -hh * 0.5], hh * 1.05, hw * 0.46, { ...lt, relief: 0.0035 });
            g.ring(Ff.p(-hw * 1.6, 0, 0.0018), Ff.d(0, 0, 1), W2 * 0.05, 0.0034, { color: m.dark, materialType: m.mat, sides: 4, segs: 14 });
          },
        };
      };
      const make = (F: Frame, seed: number, L2: number, W2: number, txt: string): void => {
        const b = bar(seed, L2, W2, txt);
        ingot(g, F, {
          outline: b.out,
          T,
          m,
          seed,
          taper: 0.88,
          face: (x, y, t) => {
            // dished from the cooling, ringed with ripples, the stamp's panel sunk below the field
            const dish = -0.004 * smoothstep(0.1, 0.4, t);
            const ripple = 0.0014 * Math.sin(Math.hypot(x * 0.8, y * 1.6) * 230 + vnoise(x * 6, y * 6, seed) * 5) * smoothstep(0.2, 0.5, t);
            const hw = L2 * 0.2;
            const hh = W2 * 0.2;
            const inPanel = (1 - smoothstep(hw * 0.8, hw * 1.1, Math.abs(x))) * (1 - smoothstep(hh * 0.8, hh * 1.1, Math.abs(y)));
            return dish + ripple - 0.004 * inPanel + 0.0016 * (vnoise(x * 40, y * 40, seed + 3) - 0.5);
          },
          paint: (a, c) => {
            // tarnished dark in the dish and ripple troughs, bright on the rim the hand held
            const n = vnoise(a.x * 13 + seed, a.y * 13, seed + 6);
            // tarnish lies in patches with an edge, black in the dish; the rim the hand held is bright
            const trough = 0.5 - 0.5 * Math.sin(Math.hypot(a.x * 0.8, a.y * 1.6) * 230 + vnoise(a.x * 6, a.y * 6, seed) * 5);
            c.lerp(col("#171c21"), (smoothstep(0.5, 0.54, vnoise(a.x * 16 + 2, a.y * 16, seed + 9)) * 0.7 + smoothstep(0.55, 0.8, trough) * 0.45) * smoothstep(0.1, 0.3, a.t));
            c.lerp(col(m.dark), 0.3 + 0.3 * n * smoothstep(0.1, 0.5, a.t));
            c.lerp(col(m.bright), 0.9 * (1 - smoothstep(0.03, 0.07, a.t)) * smoothstep(0.62, 0.72, vnoise(a.x * 24 + 7, a.y * 24, seed + 12)));
            return c;
          },
        });
        b.stamp(F.local([0, 0, T / 2 - 0.004 + 0.0016]));
      };
      const F1 = Frame.of([0.0, T / 2, 0.01], ["z", 0.05], ["x", -Math.PI / 2]);
      make(F1, 3, L, W, "IMP");
      // the second, shorter, laid across the first and a little askew
      const F2 = Frame.of([-0.01, T * 1.45, 0.0], ["z", -0.5], ["x", -Math.PI / 2]);
      make(F2, 9, 0.34, 0.17, "AVG");
    },
  },

  // An oxhide ingot: the copper of Cyprus cast as a hide with a handle at each corner, blistered and green
  // where the damp lay; a smaller one laid across it.
  copper_oxhide_ingot: {
    view: { yaw: 0.5, pitch: 0.3 },
    build: (g) => {
      const m: Metal = { base: "#4c3a33", bright: "#76594a", dark: "#2e211b", mat: MAT_METAL, recess: 0.08 };
      const quad: P2[] = [
        [0.185, 0],
        [0.192, 0.05],
        [0.225, 0.08],
        [0.265, 0.085],
        [0.285, 0.1],
        [0.285, 0.15],
        [0.27, 0.172],
        [0.225, 0.175],
        [0.19, 0.14],
        [0.1, 0.112],
        [0, 0.105],
      ];
      const half = [...quad, ...quad.slice(1, -1).reverse().map(([x, y]) => [-x, y] as P2)];
      const left = [...half.slice(1, -1).map(([x, y]) => [-x, -y] as P2)];
      const hide: P2[] = [...quad.slice(0, -1), ...[...quad].reverse().map(([x, y]) => [-x, y] as P2), ...quad.slice(1, -1).map(([x, y]) => [-x, -y] as P2), ...[...quad].reverse().slice(0, -1).map(([x, y]) => [x, -y] as P2)];
      void half;
      void left;
      const T = 0.06;
      const VERD = col("#6f8d78");
      const make = (F: Frame, s: number, seed: number, stamp = false): void => {
        const sx = 0.02;
        const sy = 0.0;
        const pts = hide.map(([x, y]) => [x * s, y * s] as P2);
        const curve = closedCurve(pts);
        ingot(g, F, {
          outline: curve,
          T,
          m,
          seed,
          taper: 0.9,
          face: (x, y, t) => {
            // blisters where gas was trapped, a low lip all round, one dished panel between the handles
            const bl = smoothstep(0.62, 0.8, vnoise(x * 70 / s, y * 70 / s, seed)) * 0.0042;
            return bl + 0.0022 * (vnoise(x * 24, y * 24, seed + 2) - 0.5) + 0.006 * smoothstep(0.02, 0.06, t) * (1 - smoothstep(0.08, 0.16, t)) + 0.009 * smoothstep(0.12, 0.6, t) - (stamp ? 0.006 * (1 - smoothstep(0.036, 0.046, Math.hypot(x - sx, y - sy))) : 0);
          },
          paint: (a, c) => {
            const n = vnoise(a.x * 10 / s + seed, a.y * 10 / s, seed + 4);
            c.lerp(col(m.dark), 0.15 + 0.3 * n);
            // verdigris in the hollows beside the handles and along the waist, tongues with an edge
            const waist = smoothstep(0.55, 0.9, vnoise(a.x * 14 / s + 3, a.y * 14 / s, seed + 9) + 0.25 * Math.abs(a.x) / (0.25 * s) * 0.7);
            const edgeMask = 1 - smoothstep(0.12, 0.3, a.t);
            c.lerp(VERD, smoothstep(0.7, 0.74, vnoise(a.x * 9 / s + 2, a.y * 9 / s + 5, seed + 11)) * 0.8 * edgeMask * (0.5 + 0.5 * waist));
            // verdigris also gathers in the bubbles
            c.lerp(VERD, smoothstep(0.78, 0.82, vnoise(a.x * 70 / s, a.y * 70 / s, seed)) * 0.7);
            if (stamp) c.lerp(col("#1f1510"), 0.8 * (1 - smoothstep(0.034, 0.04, Math.hypot(a.x - sx, a.y - sy))));
            // the handles are rubbed bright by every hand that dragged them
            c.lerp(col(m.bright), 0.65 * smoothstep(0.8 * s * 0.2, 0.9 * s * 0.24, Math.hypot(a.x, a.y * 1.3)) * (1 - 0.3 * n));
            return c;
          },
        });
      };
      // one lies at the back; the other stands on its lower edge, leant on it so its whole outline shows
      const sL = 0.82;
      const sS = 0.78;
      const lean = 0.62;
      const hyS = 0.175 * sS;
      const footZ = 0.12;
      const zEdge = restZ({ R: hyS, T, off: 0, m, seed: 1 }, footZ, lean, T * 0.98);
      make(Frame.of([0.0, T / 2, zEdge - 0.175 * sL], ["z", 0.04], ["x", -Math.PI / 2]), sL, 7);
      const FS = standing({ R: hyS, T, off: 0, m, seed: 1 }, [0.0, footZ], lean, 0.05, 0);
      make(FS, sS, 13, true);
      // the stamp of the foundry sunk in its face: a cross standing from the floor of a round recess
      const Ff = FS.local([0.02, 0.0, T * 0.5 + 0.0045]);
      stroke(g, Ff, [-0.026, 0], [0.026, 0], 0.008, 0.004, { color: "#a9836c", materialType: MAT_BRONZE });
      stroke(g, Ff, [0, -0.026], [0, 0.026], 0.008, 0.004, { color: "#a9836c", materialType: MAT_BRONZE });
    },
  },

  // The pot of Tyrian purple: alabaster, sealed with wax and cord, a dribble of the dye dried at its lip, and
  // beside it the murex shells it came from and a hank dyed in it.
  tyrian_purple_dye: {
    view: { yaw: 0.45, pitch: 0.38 },
    build: (g) => {
      const ALA = col("#e4d9bf");
      const ALA_D = col("#b8a583");
      const ALA_V = col("#c9a98d");
      const DYE = col("#5f2c47");
      const DYE_L = col("#7f4663");
      const X = -0.03;
      const Z = -0.04;
      const top = 0.285;
      turned(
        g,
        [
          [0, 0],
          [0.07, 0],
          [0.088, 0.018],
          [0.104, 0.07],
          [0.108, 0.125],
          [0.094, 0.185],
          [0.06, 0.232],
          [0.043, 0.256],
          [0.052, 0.272],
          [0.058, top - 0.006],
          [0.053, top],
        ],
        {
          color: "#e4d9bf",
          materialType: MAT_EARTH,
          segs: 36,
          rows: 34,
          wobble: 0.01,
          thickness: 0.009,
          innerColor: "#4a2438",
          pos: [X, 0, Z],
          plumMask: 0.15,
          paint: (v, th, y) => {
            // banded stone: warm veins down it, polished pale on the shoulder
            const vein = smoothstep(0.35, 0.8, ringNoise(th, 1.7, y * 11 + Math.sin(y * 18) * 0.4, 5));
            const c = ALA.clone().lerp(ALA_D, 0.25 * ringNoise(th, 3, y * 6, 2)).lerp(ALA_V, vein * 0.5);
            c.multiplyScalar(1 + 0.04 * Math.sin(y * 70 + ringNoise(th, 1.2, y * 9, 4) * 4));
            // the dye dried in tongues from the lip, black at the lip and fading to a clean edge below
            const reach = tongueReach(th, 8);
            const d = (top - 0.016 - y) / reach;
            if (y > top - 0.07) {
              const m = (1 - smoothstep(0.92, 1.0, d)) * smoothstep(-0.2, 0.05, top - y);
              c.lerp(DYE_L, m * 0.9).lerp(DYE, m * (1 - smoothstep(0, 0.5, d)));
            }
            return c;
          },
          crease: (v) => -0.2 * smoothstep(0.88, 1, v),
        }
      );
      // the stopper: a disc of alabaster set in the neck, a wax seal pressed on it with the cord's bight
      turned(
        g,
        [
          [0, top - 0.004],
          [0.056, top - 0.004],
          [0.062, top + 0.008],
          [0.054, top + 0.016],
          [0.02, top + 0.02],
          [0, top + 0.02],
        ],
        { color: "#d6c9ac", materialType: MAT_EARTH, segs: 28, rows: 8, wobble: 0.01, pos: [X, 0, Z], plumMask: 0.15 }
      );
      turned(
        g,
        [
          [0, top + 0.017],
          [0.036, top + 0.017],
          [0.042, top + 0.026],
          [0.036, top + 0.036],
          [0.014, top + 0.04],
          [0, top + 0.04],
        ],
        {
          color: "#6d2d42",
          materialType: MAT_SKIN_CLAY,
          segs: 26,
          rows: 8,
          wobble: 0.03,
          pos: [X, 0, Z],
          plumMask: 0.15,
          relief: (v, th) => 0.004 * Math.sin(th * 3.2) * (1 - v),
        }
      );
      // the seal's device: a murex shell pressed in the wax
      g.slab(0.026, 0.005, 0.004, { color: "#47202f", pos: [X, top + 0.041, Z], plumMask: 0.1 });
      g.slab(0.005, 0.005, 0.02, { color: "#47202f", pos: [X, top + 0.041, Z], plumMask: 0.1 });
      // the cord from the seal, down over the lid and the neck to a lug on each shoulder
      for (const s of [-1, 1] as const) {
        g.ring([X + s * 0.1, 0.168, Z], [1, 0, 0], 0.014, 0.0045, { color: g.tone("#d6c9ac", 0.02), materialType: MAT_EARTH, sides: 6, segs: 14, plumMask: 0.15 });
        g.cord(
          [
            [X + s * 0.012, top + 0.032, Z + 0.004],
            [X + s * 0.05, top + 0.014, Z + 0.006],
            [X + s * 0.062, top - 0.02, Z + 0.016],
            [X + s * 0.07, 0.232, Z + 0.032],
            [X + s * 0.092, 0.19, Z + 0.036],
            [X + s * 0.104, 0.17, Z + 0.016],
          ],
          0.0034,
          { color: g.tone("#c9b88e", 0.04), materialType: MAT_HAIR, plumMask: 0.15, sides: 5, segs: 30 }
        );
      }
      // two murex shells fallen at its foot
      murex(g, Frame.of([0.09, 0, 0.12], ["y", 0.35]), 1.75);
      // a hank of wool dyed in it, folded in front of the pot
      skein(g, [-0.26, 0.026, 0.1], [-0.095, 0.026, 0.16], 0.026, PURPLE, { twist: 2.2, tieAt: 0.5 });
    },
  },

  // Madder, saffron and woad: three skeins of wool newly dyed, each tied with a linen thread, laid two and one.
  madder_dye_bundle: {
    view: { yaw: 0.4, pitch: 0.4 },
    build: (g) => {
      const R = 0.042;
      skein(g, [-0.175, R * 0.95, -0.055], [0.175, R * 0.95, -0.045], R, MADDER, { twist: 2.6, tieAt: 0.46 });
      skein(g, [-0.17, R * 0.95, 0.055], [0.18, R * 0.95, 0.06], R, SAFFRON, { twist: 2.2, tieAt: 0.55 });
      skein(g, [-0.18, R * 2.5, 0.0], [0.17, R * 2.5, 0.01], R * 0.95, WOAD, { twist: 3.0, tieAt: 0.4, lift: 0.004 });
    },
  },

  // A bolt of silk from the East: a roll with the sea-green cloth wound on a core, its gold selvedges
  // showing in the layers of the end, a tail drawn out and let fall in folds that catch the light.
  silk_bolt: {
    view: { yaw: -1.0, pitch: 0.4 },
    build: (g) => {
      const R = 0.072;
      const Lr = 0.3;
      const cy = R + 0.003;
      const x0 = -Lr / 2;
      const GOLD_S = col("#b69a58");
      const BASE = col(SILK.base);
      const DARK = col(SILK.dark);
      const LIGHT = col(SILK.light);
      // the wound cloth: the side of the roll, selvedge stripes running round it near each end, one fine
      // stripe in from each, and the faint overlap seam spiralling along
      turned(
        g,
        [
          [0.0, 0],
          [R * 0.985, 0],
          [R, 0.004],
          [R, Lr - 0.004],
          [R * 0.985, Lr],
          [0.0, Lr],
        ],
        {
          color: SILK.base,
          materialType: MAT_TEXTILE,
          segs: 40,
          rows: 8,
          wobble: 0.006,
          smooth: false,
          rot: LAID_X,
          pos: [x0, cy, 0],
          plumMask: 0.25,
          cuts: [0.012, 0.03, 0.04, 0.052, Lr - 0.052, Lr - 0.04, Lr - 0.03, Lr - 0.012],
          relief: (_v, th) => 0.0012 * Math.sin(th * 5 + 1),
          paint: (v, th, y) => {
            const e = Math.min(y, Lr - y);
            const c = BASE.clone().lerp(DARK, 0.25 * ringNoise(th, 2, y * 4, 3));
            // the sheen: pale where the cloth faces the light
            c.lerp(LIGHT, 0.55 * smoothstep(0.1, 0.9, 0.5 + 0.5 * Math.cos(th - 0.9)) * (0.6 + 0.4 * ringNoise(th, 3, y * 7, 5)));
            if (e > 0.012 && e < 0.03) c.lerp(GOLD_S, 0.95);
            if (e > 0.04 && e < 0.052) c.lerp(DARK, 0.8);
            // a lengthwise crease where the roll has been handled
            c.multiplyScalar(1 - 0.12 * smoothstep(0.7, 0.95, ringNoise(th * 3.1, 4, y * 20, 8)));
            return c;
          },
          crease: (_v, th) => -0.15 * smoothstep(0.7, 0.95, ringNoise(th * 3.1, 4, 0, 8)),
        }
      );
      // each end: the layers of cloth spiralling in to the core, the gold edge of each a thin line
      const cap = (x: number, dir: 1 | -1, nv: number, nu: number): void => {
        const pitch = 0.0105;
        g.patch(
          nu,
          nv,
          (u, v, out) => {
            const th = u * TAU;
            const r = v * R * 0.985;
            const s = r / pitch - u;
            const ridge = 0.0016 * (0.5 - 0.5 * Math.cos(s * TAU)) + 0.0012 * Math.min(1, v * 8);
            out.set(x + dir * ridge, cy + Math.cos(th) * r, Math.sin(th) * r);
          },
          {
            color: SILK.base,
            materialType: MAT_TEXTILE,
            closeU: true,
            flip: dir === -1,
            plumMask: 0.25,
            paint: (u, v) => {
              const r = v * R * 0.985;
              const s = r / pitch - u;
              const f = s - Math.floor(s);
              const c = BASE.clone().lerp(DARK, 0.45 * (1 - smoothstep(0, 0.35, f)));
              // the gold selvedge of each turn is the thin line at its edge
              c.lerp(GOLD_S, 0.95 * smoothstep(0.8, 0.86, f) * (1 - smoothstep(0.94, 0.99, f)));
              c.lerp(LIGHT, 0.3 * smoothstep(0.3, 0.7, f) * (1 - smoothstep(0.8, 0.86, f)));
              // the core: a bamboo rod
              if (r < 0.012) return col("#8a7a52");
              return c;
            },
            crease: (u, v) => {
              const s = (v * R) / pitch - u;
              return -0.2 * (1 - smoothstep(0, 0.12, s - Math.floor(s)));
            },
            bevel: () => 0.2,
          }
        );
      };
      cap(x0 + Lr, 1, 52, 48);
      cap(x0, -1, 22, 28);
      // a wooden core pin standing from the end, where the roll was spun
      g.cord(
        [
          [x0 + Lr + 0.002, cy, 0],
          [x0 + Lr + 0.02, cy, 0],
        ],
        0.0075,
        { color: "#8a7a52", materialType: MAT_ORGANIC, plumMask: 0.15, sides: 6 }
      );
      // the tail: drawn off the underside of the roll and let fall forward in soft folds, an edge lifting
      const W = Lr * 0.98;
      const Tl = 0.2;
      g.patch(
        22,
        16,
        (u, v, out) => {
          const x = x0 + Lr / 2 + (u - 0.5) * W;
          const s = v * Tl;
          const fold = 0.011 * Math.sin(s * 34 + Math.sin(u * 7) * 1.2) * smoothstep(0.05, 0.4, v);
          const lift = 0.016 * smoothstep(0.7, 1, v) * (0.5 + 0.5 * Math.sin(u * 9 + 1));
          const rise = 0.004 + (1 - smoothstep(0, 0.22, v)) * 0.002;
          out.set(x, Math.max(0.0015, rise + Math.abs(fold) * 1.2 + lift), s + 0.002);
        },
        {
          color: SILK.base,
          materialType: MAT_TEXTILE,
          thickness: 0.0035,
          innerColor: SILK.dark,
          plumMask: 0.25,
          paint: (u, v) => {
            const e = Math.min(u, 1 - u) * W;
            const c = BASE.clone();
            const fold = Math.sin(v * 0.2 * 34 * 5 + Math.sin(u * 7) * 1.2);
            c.lerp(LIGHT, 0.55 * smoothstep(0.2, 0.9, fold) * smoothstep(0.05, 0.4, v)).lerp(DARK, 0.35 * smoothstep(0.2, 0.9, -fold) * smoothstep(0.05, 0.4, v));
            if (e > 0.012 && e < 0.03) c.lerp(GOLD_S, 0.95);
            if (e > 0.04 && e < 0.052) c.lerp(DARK, 0.8);
            // the cut end: a narrow hem, then raw threads
            c.lerp(col("#d9ccb1"), smoothstep(0.96, 1, v) * 0.6);
            return c;
          },
        }
      );
      // the paper band round the middle, tied, and its tag with the merchant's seal
      g.ring([x0 + Lr * 0.5, cy, 0], [1, 0, 0], R * 1.012, 0.0055, { color: "#a98860", materialType: MAT_LEATHER, plumMask: 0.15, sides: 6, segs: 40 });
      g.slab(0.052, 0.04, 0.004, { color: "#d9ccb1", pos: [x0 + Lr * 0.5, cy - R * 0.55, R * 0.88], rot: [-0.55, 0, 0.1], plumMask: 0.15 });
      g.blob([x0 + Lr * 0.5, cy - R * 0.58, R * 0.9 + 0.004], [0.0105, 0.0105, 0.006], { color: "#7a2d33", materialType: MAT_SKIN_CLAY, plumMask: 0.15, segs: 8 });
    },
  },

  // The arcula turis: a cedar casket inlaid in ivory and ebony, its brass at every corner, the lid thrown
  // back on a heap of frankincense tears with a few of dark myrrh among them.
  frankincense_chest: {
    view: { yaw: 0.4, pitch: 0.42 },
    build: (g) => {
      const W = 0.4;
      const H = 0.17;
      const D = 0.26;
      const t = 0.014;
      const CEDAR = "#7b543b";
      const CEDAR_D = "#5f3f2a";
      const wood = (hex: string, extra: Record<string, unknown> = {}) => ({ color: g.tone(hex, 0.035), topColor: toneHex(hex, 0.07), bottomColor: toneHex(hex, -0.1), materialType: MAT_ORGANIC, plumMask: 0.15, bevelBoost: 1.5, ...extra });
      // the carcass: base, four walls, each a board
      g.box(W, t, D, 0.004, { ...wood(CEDAR_D), pos: [0, t / 2, 0] });
      g.box(W, H, t, 0.004, { ...wood(CEDAR), pos: [0, H / 2, D / 2 - t / 2] });
      g.box(W, H, t, 0.004, { ...wood(CEDAR), pos: [0, H / 2, -D / 2 + t / 2] });
      for (const s of [-1, 1] as const) g.box(t, H, D - 2 * t, 0.004, { ...wood(CEDAR_D), pos: [s * (W / 2 - t / 2), H / 2, 0] });
      // the front: an inlaid frame of ebony and ivory strips round a lozenge
      const fz = D / 2 + 0.0012;
      const IV = "#e0d4b8";
      const EB = "#3a2d26";
      for (const [x, y, w, h, c] of [
        [0, 0.014, W - 0.04, 0.012, EB],
        [0, H - 0.028, W - 0.04, 0.012, EB],
        [-(W / 2 - 0.02), H / 2 - 0.007, 0.012, H - 0.054, EB],
        [W / 2 - 0.02, H / 2 - 0.007, 0.012, H - 0.054, EB],
        [0, 0.03, W - 0.07, 0.007, IV],
        [0, H - 0.044, W - 0.07, 0.007, IV],
      ] as const)
        g.slab(w, h, 0.0035, { color: g.tone(c, 0.03), pos: [x, y + 0.007, fz], materialType: MAT_ORGANIC, plumMask: 0.12 });
      // a diamond of ivory and ebony pieces
      for (const [dx, c, r] of [
        [0, IV, 0.034],
        [0, EB, 0.022],
        [0, IV, 0.011],
      ] as const)
        g.slab(r * 1.4, r * 1.4, 0.0035, { color: g.tone(c, 0.03), pos: [dx, H / 2 - 0.004, fz + (r < 0.03 ? 0.0012 : 0) + (r < 0.02 ? 0.0012 : 0)], rot: [0, 0, Math.PI / 4], materialType: MAT_ORGANIC, plumMask: 0.12 });
      for (const s of [-1, 1] as const) for (const k of [0.07, 0.11]) g.slab(0.012, 0.012, 0.0035, { color: g.tone(IV, 0.03), pos: [s * k * 1.4, H / 2 - 0.004, fz], rot: [0, 0, Math.PI / 4], materialType: MAT_ORGANIC, plumMask: 0.12 });
      // brass: a strap at each front corner, the lock plate and its hasp
      const BR = { color: g.tone(PAL.brass, 0.03), topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, plumMask: 0.1 };
      for (const s of [-1, 1] as const) {
        g.box(0.018, H - 0.004, 0.005, 0.0015, { ...BR, color: g.tone(PAL.brass, 0.03), pos: [s * (W / 2 - 0.006), H / 2, D / 2 + 0.0018] });
        g.box(0.005, H - 0.004, 0.018, 0.0015, { ...BR, color: g.tone(PAL.brass, 0.03), pos: [s * (W / 2 + 0.0004), H / 2, D / 2 - 0.006] });
        g.rivets([[s * (W / 2 - 0.006), 0.024, D / 2 + 0.0045], [s * (W / 2 - 0.006), H - 0.024, D / 2 + 0.0045], [s * (W / 2 - 0.006), H / 2, D / 2 + 0.0045]], [0, 0, 1], 0.0034, { ...BR, color: PAL.brassBright });
      }
      g.box(0.04, 0.05, 0.005, 0.002, { ...BR, color: g.tone(PAL.brass, 0.03), pos: [0, H - 0.026, D / 2 + 0.0035] });
      g.slab(0.008, 0.016, 0.004, { color: "#2a2018", pos: [0, H - 0.032, D / 2 + 0.007], plumMask: 0.1 });
      // the contents: a heap of resin tears level with the rim
      const heapY = H - 0.034;
      orb(g, [0, heapY, 0.004], [W / 2 - 0.03, 0.04, D / 2 - 0.03], { color: "#6a5028", materialType: MAT_EARTH, nu: 24, nv: 12, plumMask: 0.12, bump: (th, ph) => 0.1 * (ringNoise(th, 3, ph * 5, 4) - 0.5) });
      // tears of resin: glossy drops, each a round belly with a pinched tail where it hung from the bark
      for (let i = 0; i < 46; i++) {
        const a = g.rnd() * TAU;
        const rr = Math.sqrt(g.rnd());
        const x = Math.cos(a) * rr * (W / 2 - 0.05);
        const z = Math.sin(a) * rr * (D / 2 - 0.05) + 0.004;
        const y = heapY + 0.044 * (1 - rr * rr) * 0.8 + 0.008;
        const r = 0.011 + g.rnd() * 0.008;
        const myrrh = g.rnd() < 0.16;
        const pick = g.rnd();
        const hex = myrrh ? "#74382a" : pick < 0.4 ? "#c8993d" : pick < 0.75 ? "#d8b458" : "#e2d08e";
        const spec = { color: hex, topColor: myrrh ? "#b0654a" : "#f3e6b0", bottomColor: myrrh ? "#401f18" : "#8d6a26", materialType: MAT_GLASS, plumMask: 0.05, bevelBoost: 1.4 };
        g.blob([x, y, z], [r, r * 0.88, r], { ...spec, segs: 8 });
        const dx = g.rnd() - 0.5;
        const dz = g.rnd() - 0.5;
        g.rod([x, y + r * 0.5, z], [x + dx * r * 1.2, y + r * 1.35, z + dz * r * 1.2], r * 0.6, r * 0.18, { ...spec, sides: 6 });
      }
      // the lid thrown back on its hinge: a board with an inlaid panel, its inner face lined with ivory
      const hinge = Frame.of([0, H, -D / 2 + 0.002], ["x", -1.78]);
      const lt = 0.026;
      g.box(W, lt, D, 0.005, { ...wood(CEDAR), pos: hinge.p(0, lt / 2, D / 2), rot: hinge.rot });
      g.slab(W - 0.05, 0.004, D - 0.05, { color: g.tone("#a98860", 0.04), pos: hinge.p(0, -0.0008, D / 2), rot: hinge.rot, materialType: MAT_ORGANIC, plumMask: 0.12 });
      g.slab(0.07, 0.003, 0.07, { color: g.tone(IV, 0.03), pos: hinge.p(0, -0.0045, D / 2 - 0.01), rot: hinge.r([0, Math.PI / 4, 0]), materialType: MAT_ORGANIC, plumMask: 0.12 });
      g.slab(0.044, 0.003, 0.044, { color: EB, pos: hinge.p(0, -0.0058, D / 2 - 0.01), rot: hinge.r([0, Math.PI / 4, 0]), materialType: MAT_ORGANIC, plumMask: 0.12 });
      g.slab(W - 0.07, 0.003, 0.012, { color: EB, pos: hinge.p(0, -0.004, D / 2 + 0.03), rot: hinge.rot, plumMask: 0.12 });
      for (const s of [-1, 1] as const) g.ring(hinge.p(s * (W / 2 - 0.05), 0.0, 0), hinge.d(1, 0, 0), 0.007, 0.0035, { ...BR, color: g.tone(PAL.brass, 0.03), sides: 5, segs: 10 });
    },
  },
};
