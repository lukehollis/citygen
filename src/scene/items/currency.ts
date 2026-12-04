// Inventory items: the catalog's "currency" category: the purse, the coins of Rome from the weighed bronze
// of the kings to the Commune's silver penny, the tokens of the dole and the arena, and the goods that
// passed for money (salt, bullion, dye, silk, incense). See ./itemKit for the conventions every item follows.
//
// Coins are the game's money and are seen constantly, so each is drawn as one large coin standing with its
// obverse to the viewer among a few fellows, and told from the others by metal, thickness and device. A
// device is real low relief (see `pillow`, `stroke`, `legend`): painted devices smear to blotches.
import * as THREE from "three";
import type { PartColorSpec } from "../romanCharacterRig";
import {
  clamp,
  col,
  ITEM_PAL,
  leaf,
  lerp,
  MAT_BRONZE,
  MAT_EARTH,
  MAT_GLASS,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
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
const GOLD: Metal = { base: "#b8974f", bright: "#dfc98f", dark: "#77592c", mat: MAT_BRONZE, recess: 0.1 };
/** Silver is a cool grey, toned dark in every recess. */
const SILVER: Metal = { base: "#b3b8b9", bright: "#e0e3e1", dark: "#555b61", mat: MAT_METAL, recess: 0.12 };
/** Orichalcum, the brass of the sestertius: paler and greener than gold. */
const ORICHALCUM: Metal = { base: "#b7ab6c", bright: "#dbd3a2", dark: "#76693a", mat: MAT_BRONZE, recess: 0.3 };
/** Copper: a dull red-brown, green in the letters. */
const COPPER: Metal = { base: "#925b46", bright: "#bd8870", dark: "#5a3528", mat: MAT_BRONZE, recess: 0.5 };
/** Cast bronze of the early Republic: brown, pitted, green wherever damp has sat. */
const AES: Metal = { base: "#806c49", bright: "#aa976c", dark: "#4d412e", mat: MAT_BRONZE, recess: 0.75 };
/** Lead: soft blue-grey, chalky where it has oxidised. */
const LEAD: Metal = { base: "#777b7f", bright: "#adb2b2", dark: "#4b4f54", mat: MAT_METAL, recess: 0.25 };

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
  const cy = c.R * (1 + (c.off ?? 0.03) * 0.5) * Math.cos(lean) + (c.T / 2) * Math.sin(lean);
  const back = c.R * Math.sin(lean) - (c.T / 2) * Math.cos(lean);
  return Frame.of([foot[0] - Math.sin(yaw) * back, cy, foot[1] - Math.cos(yaw) * back], ["z", roll], ["x", -lean], ["y", yaw]);
}

/** A coin lying flat, its underside at height y, one face up. */
function lying(g: GearSculptor, c: Coinage, at: V3, spin: number, up: "obverse" | "reverse" | "blank", lod = 1): void {
  const F = Frame.of([at[0], at[1] + c.T / 2, at[2]], ["z", spin], ["x", up === "reverse" ? Math.PI / 2 : -Math.PI / 2]);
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
const AUREUS: Coinage = { R: 0.15, T: 0.024, m: GOLD, seed: 3, off: 0.028, cracks: [0.87], die: [0.004, -0.003], obverse: aureusObverse, reverse: aureusReverse };
const DENARIUS: Coinage = { R: 0.15, T: 0.018, m: SILVER, seed: 11, off: 0.045, cracks: [0.13, 0.58], die: [-0.008, 0.005], obverse: denariusObverse, reverse: denariusReverse };
const SESTERTIUS: Coinage = { R: 0.15, T: 0.036, m: ORICHALCUM, seed: 17, off: 0.022, cracks: [0.42], die: [0.003, 0.004], obverse: sestertiusObverse, reverse: sestertiusReverse };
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
  const len = d.length();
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
    g.ring(c, [side.x * 0.25, 1, side.z * 0.25], R * 0.6, R * 0.3, { color: g.tone(dye.base, 0.03), topColor: dye.light, bottomColor: dye.dark, materialType: MAT_HAIR, plumMask: 0.2, sides: 7, segs: 14 });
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

const MADDER: Dye = { base: "#9a4136", dark: "#6a2a24", light: "#b85e4e" };
const SAFFRON: Dye = { base: "#c49a4a", dark: "#93702e", light: "#dcbd78" };
const WOAD: Dye = { base: "#56708a", dark: "#384c62", light: "#7d95aa" };
const PURPLE: Dye = { base: "#743450", dark: PAL.tyrianDark, light: "#9a5876" };
/** Eastern silk: a dulled sea-green that shines pale on every fold. */
const SILK = { base: "#6f9f98", dark: "#44706d", light: "#bfdcd2" };

export const ITEMS: ItemSet = {
  // The marsupium: a round of hide drawn up on its thong, slumped with the weight in it, the rims of the
  // coins pressing through, a few of them spilt at its foot.
  purse: {
    view: { yaw: 0.5, pitch: 0.36 },
    build: (g) => {
      const Z0 = -0.06;
      const HIDE = col(PAL.leather);
      const LIGHT = col(PAL.leatherLight);
      const DARK = col(PAL.leatherDark);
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
          color: PAL.leather,
          materialType: MAT_LEATHER,
          segs: 60,
          rows: 40,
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
          color: PAL.leather,
          materialType: MAT_LEATHER,
          segs: 60,
          rows: 12,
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
      const top = stack(g, AUREUS, [-0.08, restZ(AUREUS, 0.09, 0.33, AUREUS.T * 4.08) - AUREUS.R], 4, "reverse");
      mint(g, standing(AUREUS, [0.02, 0.09], 0.33, 0.06, 0.05), AUREUS);
      lying(g, { ...AUREUS, seed: 7, cracks: [0.5] }, [-0.215, 0, 0.14], 2.2, "obverse");
      void top;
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
    view: { yaw: 0.32, pitch: 0.32 },
    build: (g) => {
      const c = SOLIDUS;
      const n = 6;
      const zs = restZ(c, 0.1, 0.42, c.T * n * 1.02);
      // a leaning pile: each a little further over than the last
      for (let i = 0; i < n; i++) lying(g, { ...c, seed: 33 + i, bent: 0.0006 }, [-0.07 + i * 0.006 + (g.rnd() - 0.5) * 0.012, i * c.T * 1.02, zs - c.R - 0.03 + i * 0.006], g.rnd() * TAU, i === n - 1 ? "reverse" : "blank");
      mint(g, standing(c, [0.02, 0.1], 0.42, 0.05, -0.04), c);
      lying(g, { ...c, seed: 39 }, [0.2, 0, 0.16], 0.4, "reverse");
    },
  },

  // Aes rude: before there were coins, bronze was money by weight. Rough pieces broken from a cast cake,
  // green where they lay in the ground, bright where they were last chopped.
  aes_rude: {
    view: { yaw: 0.5, pitch: 0.4 },
    build: (g) => {
      const SKIN = col("#6f5d42");
      const SKIN_D = col("#4a3e2e");
      const VERD = col("#7c9c88");
      const FRESH = col("#a98360");
      const FRESH_L = col("#c9a67e");
      const lump = (centre: V3, radii: V3, seed: number, cuts: number, yaw: number): void => {
        const rnd = (k: number): number => vnoise(k * 7.31 + seed * 3.7, seed * 1.3 + k, seed);
        // the planes it broke along: the first two are fresh chops
        const planes: { n: THREE.Vector3; d: number }[] = [];
        for (let k = 0; k < cuts; k++) {
          const a = rnd(k) * TAU + yaw;
          const e = lerp(-0.25, 0.9, rnd(k + 20));
          planes.push({ n: new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).normalize(), d: lerp(0.62, 0.9, rnd(k + 40)) });
        }
        const dir = new THREE.Vector3();
        const cutAt = (th: number, ph: number): { r: number; k: number } => {
          const s = Math.sin(ph * Math.PI);
          dir.set(Math.sin(th) * s, -Math.cos(ph * Math.PI), Math.cos(th) * s);
          let r = 1 + 0.16 * (vnoise(dir.x * 2.2 + seed, dir.y * 2.2 + dir.z * 1.7, seed) - 0.5) * 2;
          let k = -1;
          for (let i = 0; i < planes.length; i++) {
            const c = dir.dot(planes[i].n);
            if (c > 0.05 && planes[i].d / c < r) {
              r = planes[i].d / c;
              k = i;
            }
          }
          return { r, k };
        };
        orb(g, centre, radii, {
          color: "#6f5d42",
          materialType: MAT_BRONZE,
          nu: 30,
          nv: 20,
          sit: 0.7,
          plumMask: 0.2,
          rot: [0, yaw, 0],
          bump: (th, ph) => {
            const { r, k } = cutAt(th, ph);
            // the skin is pitted and blistered as it cooled; a break is clean
            return r - 1 + (k < 0 ? 0.05 * (vnoise(th * 9, ph * 16, seed + 3) - 0.5) : 0.012 * (vnoise(th * 14, ph * 22, seed + 5) - 0.5));
          },
          paint: (th, ph, p) => {
            const { k } = cutAt(th, ph);
            const n = vnoise(p.x * 40 + seed, p.y * 40 + p.z * 31, seed + 1);
            if (k >= 0 && k < 2) return FRESH.clone().lerp(FRESH_L, n * 0.8);
            const c = SKIN.clone().lerp(SKIN_D, n * 0.7);
            return c.lerp(VERD, smoothstep(0.45, 0.8, vnoise(p.x * 17 + 3, p.y * 17 + p.z * 13, seed + 9)) * (k < 0 ? 0.85 : 0.45));
          },
          crease: (th, ph) => {
            const { k } = cutAt(th, ph);
            return k >= 0 && k < 2 ? 0.25 : -0.55 * vnoise(th * 5, ph * 9, seed + 7);
          },
        });
      };
      lump([-0.03, 0.105, -0.02], [0.17, 0.15, 0.14], 2, 5, 0.3);
      lump([0.17, 0.062, 0.1], [0.1, 0.09, 0.085], 5, 4, 2.1);
      lump([-0.16, 0.05, 0.14], [0.085, 0.072, 0.07], 9, 4, 4.0);
      lump([0.03, 0.036, 0.19], [0.058, 0.052, 0.05], 13, 3, 5.2);
      // chips from the chopping
      for (const [x, z, r] of [
        [0.11, 0.24, 0.02],
        [-0.07, 0.25, 0.016],
        [0.22, -0.02, 0.018],
      ] as const) {
        orb(g, [x, r * 0.6, z], [r * 1.3, r, r], { color: "#a98360", topColor: "#c9a67e", materialType: MAT_BRONZE, nu: 7, nv: 5, sit: 0.6, plumMask: 0.2, bump: (th, ph) => 0.25 * (vnoise(th * 2, ph * 4, x * 90) - 0.5) });
      }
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
        const F = Frame.of([x, y + c.T / 2 + Math.sin(tilt) * c.R * 0.5, z], ["z", i * 1.7], ["x", -Math.PI / 2], ["z", tilt], ["y", toward]);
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
};
