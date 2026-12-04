// Tools: baker, miller, cobbler, weaver, cook, trader and herdsman tools. See .agents/skills/tiny-glade-wearable-gear/references/item_modelling_guide.md.
//
// Two kinds of pose. Long single tools (peel, shears, ladle, yoke, crook) are posed as the gear icons pose
// arms: built along their own +Y from the butt, then leant 45 degrees in the XY plane with the working end
// up and toward +X, seen from the front. Everything else sits on the table as a small still life.
import * as THREE from "three";
import {
  clamp,
  coin,
  coinStack,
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
  MAT_SKIN_CLAY,
  MAT_TEXTILE,
  MAT_WOOD_Z,
  orb,
  PAL,
  ringNoise,
  smoothstep,
  toneHex,
  turned,
  vnoise,
  wicker,
  type GearSculptor,
  type ItemSet,
  type PatchSpec,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;

// colours the two palettes have no word for: all dulled, all neighbours of ones they have
const LAVA = "#5b5a5c"; // Mayen and Orvieto millstone lava, a little warmer than ITEM_PAL.basalt
const LAVA_WORN = "#7c7873";
const WILLOW = "#b79a62"; // peeled osier
const WILLOW_RED = "#7c5638"; // osier woven with its bark on
const PLASTER = "#bdb299"; // a gypsum mould
const PLASTER_DARK = "#8a7e68";
const WET_CLAY = "#9a8468";
const WOOD = "#9d8a68"; // ash and elm, grey-brown rather than orange
const WOOD_L = "#bba982"; // hand-polished
const WOOD_D = "#7a6648";
const WOOD_DK = "#54442f";
const WOOD_GREY = "#8f8b7e"; // weathered end grain
const TAN = "#a9794c"; // oak-bark tanned sole leather
const TAN_FLESH = "#c69d6c"; // its paler flesh side and cut edges
const SACKING = "#b9a57e";

const hump = (x: number, c: number, w: number): number => Math.exp(-Math.pow((x - c) / w, 2));
/** signed angle from `a0`, wrapped to -PI..PI */
const wrap = (th: number, a0 = 0): number => Math.atan2(Math.sin(th - a0), Math.cos(th - a0));

// --- frames: a part modelled along its own axes, set down anywhere ------------------------------------

interface Frame {
  /** a point of the tool's own coordinates, in the item's */
  at: (p: V3) => V3;
  dir: (d: V3) => V3;
  /** Euler XYZ for a part turned by `r` in the tool's own coordinates */
  rot: (r?: V3) => V3;
  /** `pos` and `rot` for a part modelled directly in the tool's own coordinates */
  own: { pos: V3; rot: V3 };
}

/** Own +Y lies along `along`, own +Z as near `face` as that allows, own origin at `origin`. */
function frame(along: V3, face: V3, origin: V3): Frame {
  const y = new THREE.Vector3(along[0], along[1], along[2]).normalize();
  const z = new THREE.Vector3(face[0], face[1], face[2]);
  z.addScaledVector(y, -z.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  const v = new THREE.Vector3();
  const q2 = new THREE.Quaternion();
  const e = new THREE.Euler();
  const dir = (d: V3): V3 => {
    v.set(d[0], d[1], d[2]).applyQuaternion(q);
    return [v.x, v.y, v.z];
  };
  const at = (p: V3): V3 => {
    const d = dir(p);
    return [origin[0] + d[0], origin[1] + d[1], origin[2] + d[2]];
  };
  const rot = (r?: V3): V3 => {
    if (r) q2.setFromEuler(e.set(r[0], r[1], r[2], "XYZ")).premultiply(q);
    else q2.copy(q);
    e.setFromQuaternion(q2, "XYZ");
    return [e.x, e.y, e.z];
  };
  return { at, dir, rot, own: { pos: [origin[0], origin[1], origin[2]], rot: rot() } };
}

/** The pose of an arm on its icon: butt at `origin`, working end up and toward +X, its face to the viewer. */
const lean = (origin: V3): Frame => frame([1, 1, 0], [0, 0, 1], origin);

function curveOf(pts: readonly V3[]): (t: number) => V3 {
  const c = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    "centripetal"
  );
  const v = new THREE.Vector3();
  return (t) => {
    c.getPointAt(clamp(t, 0, 1), v);
    return [v.x, v.y, v.z];
  };
}

// --- swept work: staves, yokes, crooks, anything whittled from a pole ------------------------------------

type Part = Omit<PatchSpec, "paint" | "crease" | "bevel" | "closeU" | "thickness" | "flip" | "innerColor">;

interface SweepSpec extends Part {
  sides?: number;
  segs?: number;
  /** the section's second axis is as near this as the path allows (default +Z) */
  ref?: V3;
  /** squash of the section along `ref` */
  flat?: number;
  paint?: (t: number, phi: number, p: THREE.Vector3) => THREE.Color | null;
  crease?: (t: number, phi: number) => number;
  bevel?: (t: number, phi: number) => number;
}

/**
 * A pole along `path` with a radius of its own at every point round it and a paint of its own: what
 * `g.cord` cannot give a carved stave (knots, flats, bark, the polish of a hand). Its ends are rounded.
 * `phi` runs round the section: 0 is across the path in the plane square to `ref`, PI / 2 is `ref`.
 */
function sweep(g: GearSculptor, path: (t: number) => V3, radius: (t: number, phi: number) => number, o: SweepSpec): void {
  const nu = o.sides ?? 8;
  const nv = o.segs ?? 24;
  const cap = 2;
  const rows = nv + cap * 2;
  const ref = new THREE.Vector3(...(o.ref ?? [0, 0, 1]));
  const flat = o.flat ?? 1;
  const C = new THREE.Vector3();
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const where = (v: number): { t: number; k: number; push: number } => {
    const j = Math.round(v * rows);
    if (j < cap) {
      const a = (j / cap) * HALF_PI;
      return { t: 0, k: Math.sin(a), push: -Math.cos(a) };
    }
    if (j > rows - cap) {
      const a = ((rows - j) / cap) * HALF_PI;
      return { t: 1, k: Math.sin(a), push: Math.cos(a) };
    }
    return { t: (j - cap) / nv, k: 1, push: 0 };
  };
  g.patch(
    nu,
    rows,
    (u, v, out) => {
      const { t, k, push } = where(v);
      const a = path(Math.max(0, t - 0.002));
      const b = path(Math.min(1, t + 0.002));
      const c = path(t);
      C.set(c[0], c[1], c[2]);
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      B.copy(ref).addScaledVector(T, -ref.dot(T));
      if (B.lengthSq() < 1e-8) B.set(1, 0, 0).addScaledVector(T, -T.x);
      B.normalize();
      N.crossVectors(B, T);
      const phi = u * TAU;
      const r = radius(t, phi) * k;
      out
        .copy(C)
        .addScaledVector(N, Math.cos(phi) * r)
        .addScaledVector(B, Math.sin(phi) * r * flat)
        .addScaledVector(T, push * radius(t, 0) * 0.7);
    },
    {
      ...o,
      closeU: true,
      paint: o.paint ? (u, v, p) => o.paint!(where(v).t, u * TAU, p) : undefined,
      crease: o.crease ? (u, v) => o.crease!(where(v).t, u * TAU) : undefined,
      bevel: (u, v) => (o.bevel ? o.bevel(where(v).t, u * TAU) : 0.18),
    }
  );
}

// --- boards: anything sawn or cut flat (a peel's blade, a sole, a rib, a base) ----------------------------

interface BoardSpec extends Part {
  /** where the columns across the board stand, -1..1 (default: `nu` even ones) */
  cols?: readonly number[];
  nu?: number;
  nv: number;
  thick: number;
  innerColor?: string;
  /** the centre line's offset across, at v along */
  mid?: (v: number) => number;
  /** the face's height above the board's own plane at x across, v along, column i */
  lift?: (x: number, v: number, i: number) => number;
  paint?: (x: number, y: number, v: number, i: number) => THREE.Color | null;
  crease?: (x: number, y: number, v: number, i: number) => number;
  bevel?: (x: number, v: number) => number;
  /** rows crowd toward the far end by this power (1 is even) */
  ease?: number;
}

/**
 * A flat piece in its own XY plane, its face to +Z and its thickness behind it: `half(v)` is its
 * half-width at v along its length from y0 to y1. Solid, so it has a back and edges.
 */
function board(g: GearSculptor, y0: number, y1: number, half: (v: number) => number, o: BoardSpec): void {
  const nu = o.cols ? o.cols.length - 1 : o.nu ?? 8;
  const colAt = (u: number): number => Math.round(u * nu);
  const across = (i: number): number => (o.cols ? o.cols[i] : (i / nu) * 2 - 1);
  const along = (v: number): number => (o.ease ? 1 - Math.pow(1 - v, o.ease) : v);
  g.patch(
    nu,
    o.nv,
    (u, vv, out) => {
      const v = along(vv);
      const i = colAt(u);
      const x = (o.mid ? o.mid(v) : 0) + across(i) * half(v);
      out.set(x, lerp(y0, y1, v), o.lift ? o.lift(x, v, i) : 0);
    },
    {
      ...o,
      thickness: o.thick,
      paint: o.paint ? (u, vv, p) => o.paint!(p.x, p.y, along(vv), colAt(u)) : undefined,
      crease: o.crease ? (u, vv, p) => o.crease!(p.x, p.y, along(vv), colAt(u)) : undefined,
      bevel: o.bevel ? (u, vv) => o.bevel!(across(colAt(u)), along(vv)) : undefined,
    }
  );
}

/**
 * Columns for a board glued up from planks: a tight triple of columns at every joint, so the joint is a
 * crisp dark line and not a smear across a wide cell.
 */
function plankCols(planks: number, inner: number): { cols: number[]; joint: boolean[]; plank: number[] } {
  const cols: number[] = [-1];
  const joint: boolean[] = [false];
  const plank: number[] = [0];
  const e = 0.022;
  for (let b = 0; b < planks; b++) {
    const l = -1 + (2 * b) / planks;
    const r = -1 + (2 * (b + 1)) / planks;
    for (let k = 1; k <= inner; k++) {
      cols.push(lerp(l, r, k / (inner + 1)));
      joint.push(false);
      plank.push(b);
    }
    if (b < planks - 1) {
      cols.push(r - e, r, r + e);
      joint.push(false, true, false);
      plank.push(b, b, b + 1);
    } else {
      cols.push(1);
      joint.push(false);
      plank.push(b);
    }
  }
  return { cols, joint, plank };
}

/** Timber as paint on a sawn face: long streaks along the grain, each board its own run of them. */
function boardGrain(base: string, seed: number, dark = toneHex(base, -0.1), light = toneHex(base, 0.08)): (across: number, along: number) => THREE.Color {
  const B = col(base);
  const D = col(dark);
  const L = col(light);
  return (a, s) =>
    B.clone()
      .lerp(D, smoothstep(0.3, 0.8, vnoise(a * 95, s * 2.6, seed)) * 0.6)
      .lerp(L, smoothstep(0.5, 0.9, vnoise(a * 150 + 9, s * 3.4, seed + 5)) * 0.5);
}

/** Timber as paint round a pole: streaks that run its length and meet themselves round it. */
function poleGrain(base: string, seed: number, dark = toneHex(base, -0.1), light = toneHex(base, 0.08)): (phi: number, along: number) => THREE.Color {
  const B = col(base);
  const D = col(dark);
  const L = col(light);
  return (phi, s) =>
    B.clone()
      .lerp(D, smoothstep(0.3, 0.8, ringNoise(phi, 1.5, s * 2.2, seed)) * 0.6)
      .lerp(L, smoothstep(0.5, 0.9, ringNoise(phi, 2.6, s * 3.1, seed + 5)) * 0.5);
}

// --- cordage, chain and hooks -----------------------------------------------------------------------------

/** Laid rope: a cord whose strands show as a slow swell along it. */
function rope(g: GearSculptor, pts: readonly V3[], r: number, color: string, o: { segs?: number; lay?: number; mat?: number } = {}): void {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
  const turns = len / (r * (o.lay ?? 3.2));
  g.cord(pts, (t) => r * (1 + 0.16 * Math.sin(t * turns * TAU)), {
    color: g.tone(color, 0.04),
    bottomColor: toneHex(color, -0.08),
    materialType: o.mat ?? MAT_HAIR,
    segs: o.segs ?? Math.max(pts.length * 4, Math.round(turns * 3)),
    sides: 6,
    plumMask: 0.2,
  });
}

/** A fine chain from a to b: links read as beads on a line at this size. */
function chain(g: GearSculptor, a: V3, b: V3, r: number, color: string, sag = 0): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const links = Math.max(4, Math.round(len / (r * 4.6)));
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
  g.cord([a, mid, b], (t) => r * (0.62 + 0.62 * Math.pow(Math.abs(Math.sin(t * links * Math.PI)), 0.7)), {
    color: g.tone(color, 0.04),
    topColor: toneHex(color, 0.08),
    materialType: MAT_BRONZE,
    segs: links * 4,
    sides: 5,
    plumMask: 0.1,
    bevelBoost: 1.4,
  });
}

// ============================================================================================================

/**
 * The baker's peel. What names it: the broad thin blade with a scored loaf riding on it, its leading
 * edge charred by the oven floor.
 */
function breadPeel(g: GearSculptor): void {
  const F = lean([-0.306, 0.016, 0]);
  const PALE = col(WOOD_L);
  const SOOT = col(ITEM_PAL.charcoal);
  const FLOUR = col(ITEM_PAL.flour);
  const pole = poleGrain(WOOD, 3, WOOD_D, WOOD_L);

  // the handle: a pommel to stop the hand, the shaft polished pale where the two hands slide
  turned(
    g,
    [
      [0, 0],
      [0.017, 0.004],
      [0.022, 0.022],
      [0.019, 0.044],
      [0.0142, 0.068],
      [0.0148, 0.26],
      [0.0138, 0.42],
      [0.0132, 0.5],
    ],
    {
      ...F.own,
      color: WOOD,
      materialType: MAT_WOOD_Z,
      segs: 10,
      rows: 44,
      wobble: 0.035,
      plumMask: 0.15,
      paint: (_v, th, y) =>
        pole(th, y)
          .lerp(PALE, 0.6 * (hump(y, 0.17, 0.06) + hump(y, 0.37, 0.05)))
          .lerp(col(WOOD_DK), 0.5 * smoothstep(0.05, 0, y))
          .lerp(col(WOOD_GREY), 0.5 * smoothstep(0.1, 0.02, y) * ringNoise(th, 5, y * 30, 3))
          .lerp(FLOUR, 0.35 * smoothstep(0.36, 0.5, y) * ringNoise(th, 3, y * 40, 2)),
      crease: (_v, _th, y) => 0.3 * (hump(y, 0.17, 0.06) + hump(y, 0.37, 0.05)),
    }
  );

  // the blade: three thin boards, glued and battened, thinned to nothing at the leading edge
  const P = plankCols(3, 4);
  const planks = [boardGrain(g.tone(WOOD_L, -0.02), 11, WOOD), boardGrain(g.tone(WOOD_L, 0.04), 12, WOOD), boardGrain(g.tone(WOOD_L, -0.04), 13, WOOD)];
  const half = (v: number): number => {
    const shoulder = lerp(0.024, 0.1, Math.pow(smoothstep(0, 0.17, v), 0.75));
    const corner = v > 0.9 ? Math.sqrt(Math.max(0, 1 - Math.pow(((v - 0.9) / 0.1) * 0.62, 2))) : 1;
    return (shoulder + 0.008 * v) * corner;
  };
  const Y0 = 0.47;
  const Y1 = 0.8;
  board(g, Y0, Y1, half, {
    ...F.own,
    cols: P.cols,
    nv: 30,
    ease: 1.35,
    thick: 0.014,
    color: WOOD,
    materialType: MAT_WOOD_Z,
    plumMask: 0.15,
    edgeBevel: 0.9,
    lift: (_x, v, i) => 0.007 - 0.0095 * smoothstep(0.82, 1, v) - (P.joint[i] ? 0.0016 : 0),
    paint: (x, y, v, i) => {
      const c = planks[P.plank[i]](x, y);
      if (P.joint[i]) c.multiplyScalar(0.5);
      // flour worked into the grain where the loaves ride; the lip burnt black by the oven floor
      c.lerp(FLOUR, 0.45 * smoothstep(0.76, 0.79, vnoise(x * 34, y * 34, 7)) * hump(v, 0.5, 0.3));
      // the scorch is a crisp tongue-edged band at the lip, with a thin brown haze behind it
      const edge = v + 0.1 * (vnoise(x * 40, y * 26, 4) - 0.5) + 0.35 * Math.abs(x);
      c.lerp(col(WOOD_DK), 0.4 * smoothstep(0.62, 0.8, edge));
      return c.lerp(SOOT, 0.92 * smoothstep(0.84, 0.86, edge));
    },
    crease: (_x, _y, v, i) => (P.joint[i] ? -0.6 : 0) + 0.35 * smoothstep(0.9, 1, v),
  });

  // the handle is let onto the blade's face as a tongue and held with two clenched nails
  g.blade({
    ...F.own,
    color: g.tone(WOOD, 0.03),
    materialType: MAT_WOOD_Z,
    segs: 12,
    section: "flat",
    frame: (t) => ({ c: [0, lerp(0.455, 0.615, t), 0.0075 + lerp(0.0075, 0.003, t)], w: [1, 0, 0], th: [0, 0, 1] }),
    halfWidth: (t) => lerp(0.0135, 0.021, smoothstep(0, 0.22, t)) * (1 - 0.72 * smoothstep(0.6, 1, t)),
    halfThick: (t) => lerp(0.0078, 0.003, t),
    plumMask: 0.15,
    edgeBevel: 0.8,
    paint: (t) => pole(1.2, 0.46 + t * 0.16).lerp(PALE, 0.25),
  });
  for (const y of [0.505, 0.565]) {
    g.rivet(F.at([0, y, 0.0075 + lerp(0.015, 0.008, (y - 0.455) / 0.16)]), F.dir([0, 0, 1]), 0.0075, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1, height: 0.004 });
  }
  // a rawhide binding where the round shaft is cut down to the tongue
  for (let k = 0; k < 4; k++) {
    g.ring(F.at([0, 0.432 + k * 0.0085, 0]), F.dir([0, 1, 0]), 0.0152, 0.0048, { color: g.tone(PAL.rawhide, 0.05), materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 12 });
  }

  // a round loaf scored in eight, as every Pompeian loaf is, dusted with the flour it was shaped in
  const CRUST = col(ITEM_PAL.crust);
  const CRUST_D = col(ITEM_PAL.crustDark);
  const CRUMB = col(ITEM_PAL.crumb);
  const score = (th: number): number => Math.pow(Math.abs(Math.cos(th * 4)), 14);
  orb(g, [0, 0.026, 0], [0.079, 0.044, 0.079], {
    pos: F.at([0, 0.664, 0.007]),
    rot: F.rot([HALF_PI, 0, 0]),
    color: ITEM_PAL.crust,
    materialType: MAT_EARTH,
    nu: 32,
    nv: 16,
    sit: 0.58,
    plumMask: 0.15,
    bump: (th, ph) => {
      const top = smoothstep(0.52, 0.7, ph);
      return -0.13 * score(th) * top * (1 - 0.5 * smoothstep(0.9, 1, ph)) + 0.05 * (1 - score(th)) * top - 0.12 * smoothstep(0.9, 1, ph) - 0.07 * hump(ph, 0.5, 0.05);
    },
    paint: (th, ph, p) => {
      const top = smoothstep(0.5, 0.72, ph);
      const c = CRUST.clone().lerp(CRUST_D, 0.75 * top * (1 - score(th)) * (0.6 + 0.4 * vnoise(p.x * 40, p.z * 40, 3)));
      c.lerp(CRUMB, 0.85 * score(th) * top);
      c.lerp(CRUST_D, 0.5 * hump(ph, 0.5, 0.05));
      return c.lerp(FLOUR, 0.45 * top * smoothstep(0.5, 0.8, vnoise(p.x * 60, p.z * 60, 9)));
    },
    crease: (th, ph) => -0.5 * score(th) * smoothstep(0.52, 0.7, ph) - 0.4 * hump(ph, 0.5, 0.05),
  });

  // a thong through the pommel to hang it by the oven mouth, fallen on the table
  const butt = F.at([0, 0.024, 0]);
  g.cord(
    [
      [butt[0] - 0.004, butt[1], 0.02],
      [butt[0] + 0.04, 0.012, 0.05],
      [butt[0] + 0.1, 0.006, 0.045],
      [butt[0] + 0.125, 0.006, 0.0],
      [butt[0] + 0.095, 0.006, -0.04],
      [butt[0] + 0.04, 0.012, -0.045],
      [butt[0] - 0.004, butt[1], -0.02],
    ],
    0.0042,
    { color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, segs: 28, sides: 5, plumMask: 0.2 }
  );
}

/**
 * The hand mill. What names it: two dark lava drums, one on the other, a bright ring of flour at the
 * seam between them and an upright handle.
 */
function handQuern(g: GearSculptor): void {
  const STONE = col(LAVA);
  const STONE_D = col(ITEM_PAL.basaltDark);
  const STONE_L = col(LAVA_WORN);
  const FLOUR = col(ITEM_PAL.flour);
  const pits = (th: number, y: number, seed: number): number => smoothstep(0.7, 0.73, ringNoise(th, 23, y * 90, seed));

  // flour fallen round the foot, thickest toward the viewer where the miller sweeps it out
  turned(
    g,
    [
      [0.17, 0.002],
      [0.215, 0.016],
      [0.245, 0.01],
      [0.268, 0.002],
    ],
    {
      color: ITEM_PAL.flour,
      bottomColor: toneHex(ITEM_PAL.flour, -0.06),
      materialType: MAT_EARTH,
      segs: 44,
      rows: 6,
      wobble: 0.03,
      plumMask: 0.1,
      relief: (v, th) => smoothstep(0.2, 1, v) * (0.028 * (ringNoise(th, 2.6, 0, 3) - 0.6) + 0.012 * (ringNoise(th, 9, 0, 5) - 0.5)),
      paint: (_v, th, y) => FLOUR.clone().multiplyScalar(0.9 + 0.1 * ringNoise(th, 7, y * 200, 2)),
    }
  );

  // the bed stone (meta): dark vesicular lava, every bubble a built dimple with a raised rim, the top edge worn smooth
  const vesicle = (th: number, y: number, seed: number): number => ringNoise(th, 34, y * 150, seed);
  turned(
    g,
    [
      [0.196, 0],
      [0.212, 0.005],
      [0.216, 0.04],
      [0.213, 0.078],
      [0.2, 0.088],
      [0.1, 0.094],
    ],
    {
      color: LAVA,
      materialType: MAT_EARTH,
      segs: 84,
      rows: 30,
      wobble: 0.01,
      plumMask: 0.25,
      relief: (v, th) => {
        const n = vesicle(th, v * 0.09, 2);
        const worn = smoothstep(0.78, 0.9, v);
        const pit = smoothstep(0.66, 0.74, n) * (1 - worn);
        const rim = hump(n, 0.64, 0.035) * (1 - worn);
        return (-0.0042 * pit + 0.0022 * rim) * smoothstep(0, 0.12, v);
      },
      paint: (v, th, y) => {
        const n = vesicle(th, y, 2);
        const worn = smoothstep(0.78, 0.9, v);
        const c = STONE.clone().lerp(STONE_D, 0.55 * smoothstep(0.66, 0.74, n) * (1 - worn) + 0.12 * ringNoise(th, 3, y * 9, 4));
        c.lerp(STONE_L, 0.5 * hump(n, 0.64, 0.035) * (1 - worn) + 0.55 * worn);
        // flour spilled in one crisp-edged fan down the front face from the seam
        const fan = smoothstep(0.55, 0.5, Math.abs(wrap(th, 0.7)) + 0.35 * (1 - y / 0.09) * ringNoise(th, 9, 0, 9)) * smoothstep(0.03, 0.05, y);
        return c.lerp(FLOUR, clamp(0.88 * fan, 0, 0.9));
      },
      crease: (_v, th, y) => 0.4 * smoothstep(0.6, 0.9, ringNoise(th, 7, 0, 12)) * smoothstep(0.06, 0.085, y),
    }
  );

  // the flour itself, squeezed out all round between the stones
  turned(
    g,
    [
      [0.19, 0.084],
      [0.222, 0.087],
      [0.228, 0.094],
      [0.222, 0.101],
      [0.19, 0.104],
    ],
    {
      color: ITEM_PAL.flour,
      materialType: MAT_EARTH,
      segs: 56,
      rows: 8,
      wobble: 0.02,
      plumMask: 0.1,
      relief: (_v, th) => 0.013 * (ringNoise(th, 5, 0, 5) - 0.42) + 0.006 * (ringNoise(th, 17, 0, 6) - 0.5),
      paint: (_v, th, y) => FLOUR.clone().multiplyScalar(0.9 + 0.12 * ringNoise(th, 13, y * 300, 3)),
    }
  );

  // the runner (catillus): the Mayen stones' upright tooling round it, a raised rim, a dished hopper
  const GROOVES = 20;
  const groove = (th: number): number => Math.pow(Math.max(0, Math.cos(th * GROOVES)), 6);
  const side = (y: number): number => smoothstep(0.104, 0.112, y) * (1 - smoothstep(0.186, 0.196, y));
  turned(
    g,
    [
      [0.196, 0.098],
      [0.214, 0.103],
      [0.218, 0.15],
      [0.216, 0.196],
      [0.206, 0.212],
      [0.188, 0.214],
      [0.172, 0.202],
      [0.075, 0.172],
      [0.05, 0.168],
      [0.045, 0.145],
      [0.043, 0.118],
    ],
    {
      color: LAVA,
      materialType: MAT_EARTH,
      segs: 80,
      rows: 22,
      wobble: 0.01,
      plumMask: 0.25,
      cuts: [0.106, 0.194],
      relief: (v, th) => (v > 0.08 && v < 0.32 ? -0.0042 * groove(th) : 0) + 0.002 * (ringNoise(th, 29, v * 31, 4) - 0.5),
      paint: (v, th, y) => {
        const up = v > 0.36;
        const c = STONE.clone().lerp(STONE_D, 0.2 * ringNoise(th, 3, y * 9, 14) + 0.7 * pits(th, y, 16));
        c.lerp(STONE_D, 0.7 * groove(th) * side(y));
        // the rim and the lip of the eye are worn pale by hands and by the grain poured over them
        c.lerp(STONE_L, 0.55 * (hump(v, 0.45, 0.07) + hump(v, 0.8, 0.05)) + 0.3 * (1 - groove(th)) * side(y) * ringNoise(th, 9, y * 30, 3));
        c.lerp(FLOUR, (up ? 0.32 * smoothstep(0.74, 0.77, ringNoise(th, 9, y * 30, 21)) : 0) + 0.7 * smoothstep(0.116, 0.1, y) * (0.5 + 0.5 * ringNoise(th, 8, 0, 2)));
        return v > 0.86 ? c.lerp(col("#1c1a1a"), smoothstep(0.86, 0.95, v)) : c;
      },
      crease: (v, th, y) => -0.55 * groove(th) * side(y) + 0.35 * hump(v, 0.45, 0.06),
    }
  );
  // the eye's dark floor, the iron rynd across it that carries the stone on its spindle
  turned(g, [[0.044, 0.12], [0, 0.12]], { color: "#1c1a1a", materialType: MAT_EARTH, segs: 12, rows: 1, wobble: 0, smooth: false, plumMask: 0.1 });
  g.box(0.11, 0.009, 0.02, 0.003, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, pos: [0, 0.166, 0], rot: [0, 0.5, 0], plumMask: 0.2, bevelBoost: 1.3 });
  turned(g, [[0.011, 0.16], [0.012, 0.176], [0.007, 0.182], [0, 0.184]], { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, segs: 8, rows: 4, wobble: 0, plumMask: 0.1 });

  // wheat poured in the hopper, heaped to one side of the eye, and a few grains strayed up the slope
  const WHEAT = col(ITEM_PAL.wheat);
  const WHEAT_D = col(ITEM_PAL.wheatDark);
  orb(g, [-0.062, 0.178, 0.03], [0.082, 0.026, 0.07], {
    color: ITEM_PAL.wheat,
    materialType: MAT_HAIR,
    nu: 22,
    nv: 10,
    sit: 0.3,
    plumMask: 0.12,
    bump: (th, ph) => 0.16 * (vnoise(th * 5, ph * 9, 3) - 0.5),
    paint: (th, ph) => WHEAT.clone().lerp(WHEAT_D, smoothstep(0.35, 0.7, vnoise(th * 9, ph * 22, 5)) * 0.8),
  });
  for (let k = 0; k < 16; k++) {
    const a = 1.9 + g.rnd() * 3.6;
    const r = 0.07 + g.rnd() * 0.095;
    const y = 0.17 + (r - 0.07) * 0.31;
    g.blob([Math.sin(a) * r, y + 0.004, Math.cos(a) * r], [0.0085, 0.0045, 0.005], { color: g.tone(k % 3 ? ITEM_PAL.wheat : ITEM_PAL.wheatDark, 0.05), materialType: MAT_HAIR, rot: [0, g.rnd() * 3, 0], segs: 6, plumMask: 0.1 });
  }

  // the handle: an ash peg set in a hole in the runner and run in with lead, bright where it is gripped
  const hx = 0.142;
  const hz = 0.082;
  const peg = poleGrain(PAL.ash, 7, PAL.oak, PAL.ashBright);
  turned(
    g,
    [
      [0.019, -0.006],
      [0.0185, 0.03],
      [0.0165, 0.085],
      [0.018, 0.135],
      [0.0215, 0.16],
      [0.017, 0.18],
      [0, 0.186],
    ],
    {
      color: PAL.ash,
      materialType: MAT_ORGANIC,
      pos: [hx, 0.205, hz],
      rot: [0.05, 0, -0.07],
      segs: 12,
      rows: 26,
      wobble: 0.03,
      plumMask: 0.15,
      paint: (_v, th, y) => peg(th, y).lerp(col(PAL.ashBright), 0.65 * smoothstep(0.06, 0.13, y)).lerp(col(PAL.oakDark), 0.6 * smoothstep(0.035, 0, y)),
      crease: (_v, _th, y) => 0.4 * smoothstep(0.08, 0.15, y),
    }
  );
  turned(
    g,
    [
      [0.03, 0.206],
      [0.031, 0.213],
      [0.024, 0.219],
      [0.019, 0.218],
    ],
    { color: PAL.lead, topColor: PAL.tin, materialType: MAT_METAL, pos: [hx, 0, hz], segs: 12, rows: 5, wobble: 0.08, plumMask: 0.2 }
  );
}

/**
 * The shoemaker's bench. What names it: the half-moon knife with its bright edge and the bone-handled
 * awl, laid on a sole cut from tanned hide.
 */
function cobblerAwl(g: GearSculptor): void {
  const HIDE = col("#8b6d4d"); // dull vegetable-tanned sole leather, not orange
  const HIDE_L = col("#b09a76");
  const HIDE_D = col("#5a4531");
  const HIDE_EDGE = col("#3f2f20");

  // a sole blank, cut out and its edge pricked for the first row of stitches
  const S = frame([1, 0, -0.34], [0, 1, 0], [-0.215, 0, 0.085]);
  const LEN = 0.45;
  const soleHalf = (v: number): number => {
    const heel = 0.052 * Math.sqrt(clamp(1 - Math.pow(1 - v / 0.16, 2), 0.03, 1));
    const body = lerp(0.052, 0.04, smoothstep(0.12, 0.4, v)) + 0.036 * smoothstep(0.38, 0.72, v);
    const toe = Math.sqrt(clamp(1 - Math.pow((v - 0.74) / 0.26, 2), 0.02, 1));
    return v < 0.16 ? heel : v > 0.74 ? body * toe : body;
  };
  const soleMid = (v: number): number => 0.016 * Math.sin(Math.PI * smoothstep(0.2, 1, v));
  const soleLift = (x: number, v: number): number => 0.009 + 0.012 * smoothstep(0.8, 1, v) + 0.006 * smoothstep(0.2, 0, v) + 14 * Math.pow(Math.max(0, Math.abs(x - soleMid(v)) - soleHalf(v) * 0.6), 2);
  board(g, 0, LEN, soleHalf, {
    ...S.own,
    nu: 14,
    nv: 50,
    thick: 0.009,
    mid: soleMid,
    color: TAN,
    innerColor: TAN_FLESH,
    materialType: MAT_LEATHER,
    plumMask: 0.25,
    edgeBevel: 0.9,
    edgeWidth: 0.1,
    lift: (x, v) => soleLift(x, v),
    paint: (x, y, v) => {
      const e = clamp(1 - Math.abs(x - soleMid(v)) / Math.max(0.01, soleHalf(v)), 0, 1);
      // grain side: handled dark in the waist, scuffed pale, the cut edge showing the paler core
      const grain = HIDE.clone().lerp(HIDE_D, 0.25 * vnoise(x * 22, y * 22, 5) + 0.3 * hump(v, 0.36, 0.14));
      // scuffed tread: crisp pale scrapes across the ball and heel, a darker worn heel patch
      const tread = Math.pow(Math.max(0, Math.sin(y * 150)), 6) * (smoothstep(0.55, 0.8, v) + smoothstep(0.2, 0.05, v)) * smoothstep(0.3, 0.45, e);
      grain.lerp(HIDE_L, 0.55 * smoothstep(0.7, 0.74, vnoise(x * 50 + 3, y * 50, 8)) + 0.5 * tread);
      grain.lerp(HIDE_D, 0.6 * smoothstep(0.18, 0.08, v) * smoothstep(0.3, 0.5, vnoise(x * 18, y * 18, 2)));
      // the edge is dyed and burnished dark, with a paler cut face right at the rim
      grain.lerp(HIDE_EDGE, 0.85 * smoothstep(0.26, 0.17, e));
      return grain.lerp(HIDE_L, 0.7 * smoothstep(0.05, 0, e));
    },
  });
  // the awl holes: a row pricked round the forepart, a hand's breadth done
  for (let k = 0; k < 15; k++) {
    const v = lerp(0.47, 0.99, k / 14);
    const side = k < 11 ? 1 : -1;
    const vv = k < 11 ? v : lerp(0.99, 0.8, (k - 11) / 3);
    const x = soleMid(vv) + side * Math.max(0, soleHalf(vv) - 0.012) * (vv > 0.97 ? 0.3 : 1);
    g.slab(0.005, 0.0016, 0.005, { color: "#2e2218", materialType: MAT_LEATHER, pos: S.at([x, vv * LEN - (vv > 0.97 ? 0.012 : 0), soleLift(x, vv) + 0.0004]), rot: S.rot([HALF_PI, 0, 0.6]), plumMask: 0.1 });
  }

  // the half-moon knife (the round knife of every saddler since): forged black, the curved edge honed bright
  const tiltK = 0.085;
  const K = frame([-0.5, Math.sin(tiltK) * 1.12, -1], [0, 1, 0], [-0.06, 0.036, 0.04]);
  const R = 0.108;
  const IRON = col(PAL.ironDark);
  const IRON_B = col(PAL.steelBright);
  g.patch(
    22,
    7,
    (u, v, out) => {
      const x = (u - 0.5) * 2 * R;
      const arc = Math.sqrt(Math.max(0, 1 - Math.pow(x / R, 2)));
      // a crescent: the back a shallow arc, the edge a deep one, the horns swept to points
      out.set(x, -lerp(0.012 + 0.03 * arc, 0.004 + 0.1 * arc, v), 0.002);
    },
    {
      ...K.own,
      thickness: 0.004,
      flip: true,
      color: PAL.ironDark,
      materialType: MAT_METAL,
      plumMask: 0.1,
      bevelBoost: 1.3,
      paint: (u, v) => IRON.clone().lerp(col(PAL.iron), 0.5 * vnoise(u * 9, v * 4, 3)).lerp(IRON_B, smoothstep(0.62, 0.8, v) * 0.95),
      bevel: (_u, v) => 0.15 + 0.85 * smoothstep(0.66, 0.9, v),
      crease: (u, v) => -0.3 * smoothstep(0.35, 0, v) * (0.5 + 0.5 * vnoise(u * 14, 2, 7)),
    }
  );
  // the tang drawn up out of the back, a brass ferrule, a boxwood handle swelling to fill the palm
  g.blade({
    ...K.own,
    color: PAL.ironDark,
    materialType: MAT_METAL,
    segs: 5,
    section: "flat",
    frame: (t) => ({ c: [0, lerp(-0.03, 0.03, t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
    halfWidth: (t) => lerp(0.024, 0.009, smoothstep(0, 0.7, t)),
    halfThick: () => 0.0042,
    plumMask: 0.1,
    edgeBevel: 0.6,
  });
  const box = poleGrain("#b08a55", 5, PAL.oak, "#c9a877");
  turned(
    g,
    [
      [0.012, 0.022],
      [0.0165, 0.034],
      [0.019, 0.07],
      [0.0175, 0.105],
      [0.021, 0.135],
      [0.0225, 0.15],
      [0.016, 0.164],
      [0, 0.167],
    ],
    {
      ...K.own,
      color: "#b08a55",
      materialType: MAT_WOOD_Z,
      segs: 12,
      rows: 24,
      wobble: 0.02,
      plumMask: 0.15,
      paint: (_v, th, y) => box(th, y).lerp(col("#c9a877"), 0.5 * hump(y, 0.08, 0.03)).lerp(col(PAL.oakDark), 0.35 * smoothstep(0.045, 0.03, y)),
    }
  );
  turned(g, [[0.0125, 0.02], [0.0182, 0.024], [0.0186, 0.04], [0.0172, 0.043]], { ...K.own, color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, segs: 12, rows: 5, wobble: 0, plumMask: 0.1, bevelBoost: 1.3 });

  // the awl: a pear of turned bone ringed with cut lines, a bronze collar, a spike ground to a diamond point
  const tiltA = 0.085;
  const A = frame([-0.86, -Math.sin(tiltA) * 1.2, -0.86], [0, 1, 0], [0.225, 0.041, 0.2]);
  const BONE = col(PAL.bone);
  const BONE_D = col(PAL.boneShade);
  turned(
    g,
    [
      [0, 0],
      [0.02, 0.006],
      [0.034, 0.03],
      [0.037, 0.058],
      [0.03, 0.09],
      [0.02, 0.118],
      [0.017, 0.14],
    ],
    {
      ...A.own,
      color: PAL.bone,
      materialType: MAT_ORGANIC,
      segs: 16,
      rows: 26,
      wobble: 0.01,
      plumMask: 0.12,
      cuts: [0.076, 0.082, 0.094, 0.1],
      relief: (v) => -0.0014 * (hump(v, 0.565, 0.02) + hump(v, 0.69, 0.02)),
      paint: (_v, th, y) => {
        const cut = (y > 0.076 && y < 0.082) || (y > 0.094 && y < 0.1);
        return BONE.clone()
          .lerp(BONE_D, 0.6 * ringNoise(th, 2.2, y * 9, 4) + (cut ? 0.5 : 0))
          .lerp(col(PAL.oak), cut ? 0.55 : 0.18 * smoothstep(0.03, 0, y))
          .lerp(col(PAL.boneBright), 0.5 * hump(y, 0.05, 0.02));
      },
      crease: (_v, _th, y) => ((y > 0.076 && y < 0.082) || (y > 0.094 && y < 0.1) ? -0.4 : 0.25 * hump(y, 0.05, 0.025)),
    }
  );
  turned(g, [[0.0175, 0.132], [0.0205, 0.136], [0.0205, 0.152], [0.015, 0.158], [0.01, 0.16]], { ...A.own, color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 12, rows: 6, wobble: 0, plumMask: 0.1, bevelBoost: 1.3 });
  g.blade({
    ...A.own,
    color: PAL.iron,
    materialType: MAT_METAL,
    segs: 12,
    section: "diamond",
    frame: (t) => ({ c: [0.006 * Math.sin(t * Math.PI) * t, lerp(0.156, 0.365, t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
    halfWidth: (t) => lerp(0.0085, 0.0012, Math.pow(t, 0.8)),
    halfThick: (t) => lerp(0.0085, 0.0012, Math.pow(t, 0.8)),
    plumMask: 0.1,
    edgeBevel: 0.8,
    bevelAlong: (t) => 0.5 * smoothstep(0.6, 1, t),
    paint: (t) => col(PAL.iron).lerp(col(PAL.steelBright), 0.3 + 0.6 * smoothstep(0.5, 1, t)),
  });

  // a paring cut from the edge, curled as leather curls
  const pare: V3[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * 5.2;
    const r = 0.03 - i * 0.0013;
    pare.push([0.15 + Math.cos(a) * r + i * 0.004, 0.004 + r + Math.sin(a) * r * 0.9, -0.1 - i * 0.004]);
  }
  g.ribbon(pare, (t) => [-Math.cos(t * 5.2), -Math.sin(t * 5.2), 0], 0.017, 0.0035, { color: TAN_FLESH, bottomColor: TAN, materialType: MAT_LEATHER, plumMask: 0.2, samples: 30 });
}

/**
 * Spring shears, forged in one piece. What names it: two long triangular blades standing open in a V
 * on the round bow that springs them, a lock of fleece caught where they cross.
 */
function woolShears(g: GearSculptor): void {
  const F = lean([-0.283, 0.019, 0]);
  const BRZ = col(PAL.iron);
  const BRZ_B = col(PAL.ironBright);
  const BRZ_D = col(PAL.ironDark);

  // the spring: one strip from blade to blade, bent round into the bow, twisted a quarter turn at each
  // shoulder so the bow bends flat-wise and the blades shut edge to edge
  const R = 0.074;
  const cy = 0.086;
  const run: V3[] = [
    [-0.052, 0.385, 0],
    [-0.045, 0.3, 0],
    [-0.035, 0.215, 0],
  ];
  for (let k = 0; k <= 10; k++) {
    const a = ((118 + (k / 10) * 304) * Math.PI) / 180;
    run.push([Math.cos(a) * R, cy + Math.sin(a) * R, 0]);
  }
  run.push([0.035, 0.215, 0], [0.045, 0.3, 0], [0.052, 0.385, 0]);
  const spring = curveOf(run);
  const T = new THREE.Vector3();
  const W = new THREE.Vector3();
  const TH = new THREE.Vector3();
  g.blade({
    ...F.own,
    color: PAL.iron,
    materialType: MAT_METAL,
    segs: 64,
    section: "flat",
    frame: (t) => {
      const a = spring(t - 0.004);
      const b = spring(t + 0.004);
      T.set(b[0] - a[0], b[1] - a[1], 0).normalize();
      const turn = HALF_PI * smoothstep(0.015, 0.11, Math.min(t, 1 - t));
      W.set(-T.y * Math.cos(turn), T.x * Math.cos(turn), Math.sin(turn));
      TH.crossVectors(T, W);
      return { c: spring(t), w: [W.x, W.y, W.z], th: [TH.x, TH.y, TH.z] };
    },
    halfWidth: (t) => lerp(0.0165, 0.024, hump(t, 0.5, 0.2)),
    halfThick: (t) => lerp(0.0062, 0.0046, hump(t, 0.5, 0.25)),
    plumMask: 0.12,
    edgeBevel: 0.9,
    // dark and green inside the bow where no hand reaches, bright on the shoulders
    paint: (t) => BRZ.clone().lerp(BRZ_D, 0.75 * hump(t, 0.5, 0.2)).lerp(BRZ_B, 0.5 * (hump(t, 0.06, 0.05) + hump(t, 0.94, 0.05)) + 0.35 * smoothstep(0.7, 0.74, vnoise(t * 90, 2, 5))),
    creaseAlong: (t) => -0.45 * hump(t, 0.5, 0.16),
  });

  // the blades: thick-backed, hollow-ground to the inner edge, the left lying over the right
  for (const s of [-1, 1] as const) {
    const s0: V3 = [s * 0.069, 0.385, 0];
    const tip: V3 = [s * 0.043, 0.78, 0];
    const len = Math.hypot(tip[0] - s0[0], tip[1] - s0[1]);
    const d: V3 = [(tip[0] - s0[0]) / len, (tip[1] - s0[1]) / len, 0];
    const n: V3 = [-s * d[1], s * d[0], 0];
    const hw = (t: number): number => lerp(0.0165, 0.039, smoothstep(0, 0.15, t)) * Math.pow(Math.max(0, 1 - Math.max(0, t - 0.12) / 0.88), 0.92) + 0.0012;
    g.blade({
      ...F.own,
      color: PAL.iron,
      materialType: MAT_METAL,
      segs: 26,
      section: "backed",
      frame: (t) => ({ c: [s0[0] + d[0] * len * t + n[0] * hw(t), s0[1] + d[1] * len * t + n[1] * hw(t), -s * 0.0052], w: n, th: [0, 0, 1] }),
      halfWidth: hw,
      halfThick: (t) => lerp(0.0058, 0.0026, t),
      plumMask: 0.12,
      edgeBevel: 1,
      bevelAlong: (t) => 0.2 * smoothstep(0.7, 1, t),
      creaseAlong: (t) => -0.4 * smoothstep(0.14, 0, t),
      // the ground bevel is the brightest thing on it; the flat keeps its brown skin from the forge
      paint: (t, w) =>
        BRZ.clone()
          .lerp(BRZ_D, 0.55 * smoothstep(0.2, 0, t) + (w < 0 ? 0.35 * vnoise(t * 9, s * 3, 4) : 0))
          .lerp(BRZ_B, w > 0.5 ? 0.95 : 0.2 * smoothstep(0.7, 0.74, vnoise(t * 40, w * 5, 8))),
    });
  }

  // each arm is bound with a thong where the fingers and the heel of the hand squeeze
  for (const [t0, t1] of [
    [0.105, 0.2],
    [0.8, 0.895],
  ] as const) {
    const hide = g.tone(PAL.leather, 0.05);
    const H = col(hide);
    sweep(g, (t) => spring(lerp(t0, t1, t)), (t) => 0.0098 * (1 + 0.1 * Math.sin(t * TAU * 8)), {
      ...F.own,
      color: hide,
      materialType: MAT_LEATHER,
      sides: 10,
      segs: 32,
      flat: 2.15,
      plumMask: 0.25,
      paint: (t, phi) => H.clone().multiplyScalar(0.82 + 0.3 * Math.pow(Math.abs(Math.sin(t * TAU * 8)), 2) + 0.12 * Math.sin(phi)),
      bevel: (t) => 0.2 + 0.6 * Math.pow(Math.abs(Math.sin(t * TAU * 8)), 4),
    });
  }

  // a lock of fleece caught in the throat of the blades
  const FLEECE = col(ITEM_PAL.togaWhite);
  const FLEECE_D = col(PAL.wool);
  for (const [x, y, z, r] of [
    [0.004, 0.452, 0.012, 0.034],
    [-0.022, 0.426, 0.014, 0.024],
    [0.026, 0.43, 0.01, 0.022],
    [0.002, 0.492, 0.008, 0.02],
  ] as const) {
    orb(g, [x, y, z], [r, r * 0.92, r * 0.62], {
      ...F.own,
      color: ITEM_PAL.togaWhite,
      materialType: MAT_HAIR,
      nu: 14,
      nv: 9,
      plumMask: 0.15,
      bump: (th, ph) => 0.22 * (vnoise(Math.cos(th) * 3 + x * 90, ph * 7 + Math.sin(th) * 3, 3) - 0.5),
      paint: (th, ph) => FLEECE.clone().lerp(FLEECE_D, 0.7 * vnoise(Math.cos(th) * 4 + y * 50, ph * 9 + Math.sin(th) * 4, 5)),
      crease: (th, ph) => -0.3 * smoothstep(0.55, 0.3, vnoise(Math.cos(th) * 4 + y * 50, ph * 9 + Math.sin(th) * 4, 5)),
    });
  }
}

/**
 * The weaver's two sticks. What names it: the bone shuttle fat with red yarn, and the spindle with its
 * clay whorl and its cone of spun thread.
 */
function loomShuttle(g: GearSculptor): void {
  const BONE = col(PAL.bone);
  const BONE_D = col(PAL.boneShade);
  const BONE_B = col(PAL.boneBright);
  const RED = col(PAL.madder);
  const RED_B = col(PAL.madderBright);
  const RED_D = col(PAL.madderDark);

  // the shuttle: a rib of bone scraped flat, pointed and a little upturned at both ends, resting on its yarn
  const S = frame([1, 0, 0.2], [0, 1, 0], [-0.25, 0.0255, 0.03]);
  const LEN = 0.5;
  const half = (v: number): number => 0.0225 * Math.pow(Math.sin(Math.PI * clamp(v, 0.012, 0.988)), 0.42);
  const lift = (v: number): number => 0.0065 + 0.034 * Math.pow(Math.abs(2 * v - 1), 4);
  board(g, 0, LEN, half, {
    ...S.own,
    nu: 6,
    nv: 44,
    thick: 0.013,
    color: PAL.bone,
    materialType: MAT_ORGANIC,
    plumMask: 0.12,
    edgeBevel: 0.9,
    edgeWidth: 0.12,
    lift: (x, v) => lift(v) - 22 * x * x,
    paint: (x, y, v) =>
      BONE.clone()
        .lerp(BONE_D, 0.55 * smoothstep(0.3, 0.8, vnoise(x * 120, y * 5, 3)) + 0.35 * smoothstep(0.75, 1, Math.abs(2 * v - 1)))
        .lerp(BONE_B, 0.5 * hump(Math.abs(2 * v - 1), 0.55, 0.12)),
    crease: (_x, _y, v) => 0.3 * hump(Math.abs(2 * v - 1), 0.55, 0.12),
  });
  // cut lines across each end and a row of ring-and-dot, the bone-worker's one ornament
  for (const e of [-1, 1] as const) {
    for (const d of [0.118, 0.132, 0.215]) {
      const v = 0.5 + e * (0.5 - d);
      g.slab(half(v) * 1.9, 0.0022, 0.0016, { color: WOOD_DK, materialType: MAT_ORGANIC, pos: S.at([0, v * LEN, lift(v) + 0.0004]), rot: S.rot(), plumMask: 0.1 });
    }
    for (const d of [0.15, 0.174, 0.198]) {
      const v = 0.5 + e * (0.5 - d);
      const p = S.at([0, v * LEN, lift(v) + 0.0006]);
      g.ring(p, S.dir([0, 0, 1]), 0.0062, 0.0014, { color: WOOD_DK, materialType: MAT_ORGANIC, plumMask: 0.1, sides: 3, segs: 9 });
      g.slab(0.003, 0.003, 0.0014, { color: WOOD_DK, materialType: MAT_ORGANIC, pos: p, rot: S.rot(), plumMask: 0.1 });
    }
  }
  // the weft: madder-red wool wound round and round the middle, every turn a ridge
  const TURNS = 24;
  const wind = (v: number, th: number): number => Math.sin(v * TURNS * TAU + th);
  turned(
    g,
    [
      [0, 0.128],
      [0.017, 0.136],
      [0.031, 0.175],
      [0.039, 0.23],
      [0.04, 0.27],
      [0.032, 0.325],
      [0.018, 0.364],
      [0, 0.372],
    ],
    {
      ...S.own,
      color: PAL.madder,
      materialType: MAT_HAIR,
      segs: 20,
      rows: 84,
      wobble: 0.03,
      oval: [1, 0.6],
      plumMask: 0.2,
      relief: (v, th) => 0.0021 * wind(v, th),
      paint: (v, th, y) =>
        RED.clone()
          .lerp(RED_B, 0.75 * smoothstep(-0.2, 0.9, wind(v, th)))
          .lerp(RED_D, 0.8 * smoothstep(0.2, -0.9, wind(v, th)) + 0.3 * ringNoise(th, 2, y * 30, 4)),
      crease: (v, th) => -0.35 * smoothstep(0, -1, wind(v, th)),
    }
  );
  // its loose end, run off across the table
  rope(
    g,
    [S.at([0.02, 0.34, 0.02]), S.at([0.045, 0.35, -0.004]), [0.09, 0.006, 0.17], [0.15, 0.005, 0.2], [0.2, 0.005, 0.175], [0.215, 0.005, 0.14], [0.19, 0.005, 0.12]],
    0.0042,
    PAL.madder,
    { lay: 2.6 }
  );

  // the spindle, laid down on its whorl: a peeled stick, a notch at the top for the half-hitch
  const tilt = 0.097;
  const P = frame([0.97, -tilt, -0.24], [0, 1, 0], [-0.235, 0.0535, -0.035]);
  const stick = poleGrain(WOOD, 6, WOOD_D, WOOD_L);
  turned(
    g,
    [
      [0, 0],
      [0.0065, 0.008],
      [0.0095, 0.09],
      [0.0085, 0.3],
      [0.006, 0.452],
      [0.0078, 0.464],
      [0.0042, 0.471],
      [0.0072, 0.479],
      [0, 0.49],
    ],
    { ...P.own, color: WOOD, materialType: MAT_WOOD_Z, segs: 9, rows: 36, wobble: 0.03, plumMask: 0.12, paint: (_v, th, y) => stick(th, y).lerp(col(WOOD_L), 0.4 * smoothstep(0.3, 0.44, y)) }
  );
  // the whorl: a bicone of fired clay, cut round with two lines and worn at its belly
  turned(
    g,
    [
      [0.0105, 0.048],
      [0.03, 0.052],
      [0.0465, 0.071],
      [0.03, 0.09],
      [0.0105, 0.094],
    ],
    {
      ...P.own,
      color: ITEM_PAL.terracotta,
      materialType: MAT_EARTH,
      segs: 20,
      rows: 14,
      wobble: 0.02,
      smooth: false,
      plumMask: 0.2,
      cuts: [0.058, 0.061, 0.081, 0.084],
      paint: (_v, th, y) => {
        const cut = (y > 0.058 && y < 0.061) || (y > 0.081 && y < 0.084);
        return col(ITEM_PAL.terracotta)
          .lerp(col(ITEM_PAL.terracottaDark), 0.5 * ringNoise(th, 2, y * 20, 3) + (cut ? 0.6 : 0))
          .lerp(col(ITEM_PAL.terracottaLight), 0.6 * hump(y, 0.071, 0.006));
      },
      crease: (_v, _th, y) => 0.4 * hump(y, 0.071, 0.005),
    }
  );
  // the cop: undyed thread wound on above the whorl in a cone
  const CREAM = col(ITEM_PAL.togaWhite);
  const CREAM_D = col(PAL.linenShade);
  const lay = (v: number, th: number): number => Math.sin(v * 20 * TAU + th * 2);
  turned(
    g,
    [
      [0.011, 0.094],
      [0.031, 0.1],
      [0.0365, 0.125],
      [0.031, 0.17],
      [0.021, 0.23],
      [0.012, 0.29],
      [0.009, 0.305],
    ],
    {
      ...P.own,
      color: ITEM_PAL.togaWhite,
      materialType: MAT_HAIR,
      segs: 18,
      rows: 60,
      wobble: 0.03,
      plumMask: 0.15,
      relief: (v, th) => 0.0016 * lay(v, th),
      paint: (v, th, y) => CREAM.clone().lerp(CREAM_D, 0.75 * smoothstep(0.3, -0.9, lay(v, th)) + 0.25 * ringNoise(th, 2, y * 20, 6)),
      crease: (v, th) => -0.25 * smoothstep(0, -1, lay(v, th)),
    }
  );
  // the thread climbs the stick in an open spiral to the notch, then runs off to the fleece it is drawn from
  const spiral: V3[] = [];
  for (let k = 0; k <= 12; k++) {
    const a = k * 1.25;
    spiral.push(P.at([Math.cos(a) * 0.0105, 0.3 + k * 0.014, Math.sin(a) * 0.0105]));
  }
  g.cord(spiral, 0.0026, { color: ITEM_PAL.togaWhite, materialType: MAT_HAIR, segs: 60, sides: 4, plumMask: 0.1 });
  const top = P.at([0, 0.47, 0.006]);
  g.cord([top, [top[0] + 0.012, 0.03, top[2] + 0.05], [0.2, 0.05, 0.0], [0.175, 0.07, 0.025]], 0.0026, { color: ITEM_PAL.togaWhite, materialType: MAT_HAIR, segs: 20, sides: 4, plumMask: 0.1 });
  const FL = col(ITEM_PAL.togaWhite);
  const FL_D = col(PAL.wool);
  for (const [x, y, z, r] of [
    [0.15, 0.036, 0.03, 0.05],
    [0.19, 0.03, 0.062, 0.038],
    [0.108, 0.028, 0.052, 0.034],
    [0.16, 0.062, 0.04, 0.03],
  ] as const) {
    orb(g, [x, y, z], [r, r * 0.74, r * 0.82], {
      color: ITEM_PAL.togaWhite,
      materialType: MAT_HAIR,
      nu: 16,
      nv: 10,
      sit: 0.9,
      plumMask: 0.15,
      bump: (th, ph) => 0.2 * (vnoise(Math.cos(th) * 3 + x * 70, ph * 7 + Math.sin(th) * 3, 2) - 0.5),
      paint: (th, ph) => FL.clone().lerp(FL_D, 0.7 * vnoise(Math.cos(th) * 4 + x * 60, ph * 9 + Math.sin(th) * 4, 8)),
      crease: (th, ph) => -0.3 * smoothstep(0.55, 0.3, vnoise(Math.cos(th) * 4 + x * 60, ph * 9 + Math.sin(th) * 4, 8)),
    });
  }
}

/** A fish laid along its frame's +Y from tail root to snout, its back to the frame's +Z. */
function fish(g: GearSculptor, F: Frame, len: number, c: { back: string; flank: string; belly: string; fin: string; seed: number }): void {
  const k = len / 0.26;
  const BACK = col(c.back);
  const FLANK = col(c.flank);
  const BELLY = col(c.belly);
  turned(
    g,
    [
      [0, 0],
      [0.011 * k, 0.006 * k],
      [0.014 * k, 0.03 * k],
      [0.03 * k, 0.085 * k],
      [0.041 * k, 0.15 * k],
      [0.04 * k, 0.195 * k],
      [0.03 * k, 0.232 * k],
      [0.014 * k, 0.254 * k],
      [0, 0.26 * k],
    ],
    {
      ...F.own,
      color: c.flank,
      materialType: MAT_METAL,
      segs: 18,
      rows: 26,
      wobble: 0.01,
      oval: [0.44, 1],
      plumMask: 0.15,
      brushStrength: 0.5,
      paint: (_v, th, y) => {
        const up = Math.cos(th);
        const t = y / len;
        // dark along the back, bright on the flank, white under; the gill cover a darker plate
        const col0 = FLANK.clone().lerp(BACK, smoothstep(0.25, 0.85, up)).lerp(BELLY, smoothstep(-0.2, -0.85, up));
        col0.multiplyScalar(0.9 + 0.2 * ringNoise(th, 7, y * 60, c.seed));
        col0.lerp(BACK, 0.4 * hump(t, 0.8, 0.012) * smoothstep(-0.7, 0.2, up));
        return col0.lerp(col("#3a3432"), smoothstep(0.975, 1, t));
      },
      crease: (_v, _th, y) => -0.45 * hump(y / len, 0.8, 0.012),
    }
  );
  // forked tail, a back fin, a breast fin laid against the flank
  for (const sz of [-1, 1] as const) {
    leaf(g, F.at([0, 0.012 * k, 0]), F.dir([0, -1, sz * 0.8]), F.dir([1, 0, 0]), 0.062 * k, 0.03 * k, c.fin, { tip: toneHex(c.fin, -0.08), curl: 0.02, mat: MAT_ORGANIC, thick: 0.003 });
  }
  leaf(g, F.at([0, 0.17 * k, 0.036 * k]), F.dir([0, -1, 0.42]), F.dir([1, 0, 0]), 0.06 * k, 0.026 * k, c.fin, { curl: 0.02, mat: MAT_ORGANIC, thick: 0.003 });
  for (const sx of [-1, 1] as const) {
    leaf(g, F.at([sx * 0.0165 * k, 0.185 * k, -0.01 * k]), F.dir([sx * 0.25, -1, -0.5]), F.dir([sx, 0, 0]), 0.04 * k, 0.018 * k, c.fin, { curl: 0.1, mat: MAT_ORGANIC, thick: 0.002 });
    // the eye: a dark bead in a pale ring
    g.blob(F.at([sx * 0.0128 * k, 0.228 * k, 0.008 * k]), [0.0058 * k, 0.0058 * k, 0.0058 * k], { color: "#e9e2c9", materialType: MAT_GLASS, segs: 8, plumMask: 0.1 });
    g.blob(F.at([sx * 0.0165 * k, 0.228 * k, 0.008 * k]), [0.003 * k, 0.003 * k, 0.003 * k], { color: "#1f1c1c", materialType: MAT_GLASS, segs: 6, plumMask: 0.1 });
  }
}

/**
 * The fisherman's creel. What names it: a bellied wicker basket, its lid thrown back, a silver bass laid in it on wet leaves.
 */
function fishCreel(g: GearSculptor): void {
  const OV: [number, number] = [1, 0.74];
  const WK = wicker(22, 12, 0.0068, [WILLOW, toneHex(WILLOW, -0.08), PAL.hemp, toneHex(WILLOW, 0.06)]);
  const BARK = col(WILLOW_RED);
  // the body: peeled osier woven on twenty-two stakes, two bands of rods left in their red bark
  turned(
    g,
    [
      [0, 0.008],
      [0.126, 0.008],
      [0.15, 0.014],
      [0.184, 0.075],
      [0.197, 0.15],
      [0.186, 0.224],
      [0.167, 0.27],
      [0.16, 0.294],
    ],
    {
      color: WILLOW,
      materialType: MAT_ORGANIC,
      segs: 66,
      rows: 36,
      wobble: 0.012,
      oval: OV,
      plumMask: 0.2,
      relief: (v, th) => (v > 0.15 ? WK.relief(v, th) : 0),
      paint: (v, th) => {
        const c = WK.paint(v, th);
        const row = Math.floor(v * 12);
        return row === 5 || row === 6 || row === 10 ? c.lerp(BARK, 0.78) : c;
      },
      crease: (v, th) => (v > 0.15 ? -0.35 * (1 - clamp(WK.relief(v, th) / 0.0068, 0, 1)) : 0),
    }
  );
  // the dark inside
  turned(
    g,
    [
      [0, 0.03],
      [0.12, 0.034],
      [0.186, 0.14],
      [0.178, 0.23],
      [0.156, 0.292],
    ],
    { color: toneHex(WILLOW_RED, -0.12), topColor: toneHex(WILLOW, -0.16), materialType: MAT_ORGANIC, segs: 24, rows: 10, wobble: 0.01, oval: OV, flip: true, plumMask: 0.3 }
  );
  // foot and rim borders: rods laid down three behind one, a rope of willow
  const border = (y: number, r: number, fat: number, seed: number): void => {
    const B = col(g.tone(WILLOW, 0.04));
    const D = col(toneHex(WILLOW, -0.14));
    turned(
      g,
      [
        [r - fat * 0.7, y - fat * 0.5],
        [r + fat * 0.2, y - fat],
        [r + fat, y],
        [r + fat * 0.2, y + fat],
        [r - fat * 0.7, y + fat * 0.5],
      ],
      {
        color: WILLOW,
        materialType: MAT_ORGANIC,
        segs: 44,
        rows: 6,
        wobble: 0.01,
        oval: OV,
        plumMask: 0.2,
        relief: (v, th) => 0.0035 * Math.sin(th * 22 + v * 7 + seed),
        paint: (v, th) => B.clone().lerp(D, smoothstep(0.2, -0.8, Math.sin(th * 22 + v * 7 + seed))),
        crease: (v, th) => -0.4 * smoothstep(0, -1, Math.sin(th * 22 + v * 7 + seed)),
      }
    );
  };
  border(0.012, 0.142, 0.011, 0);
  border(0.302, 0.158, 0.0115, 2);

  // the lid: a woven dish on its own border, hinged with two withy loops, thrown back
  const open = 1.08;
  const HINGE: V3 = [0, 0.312, -0.125];
  const L = frame([0, Math.cos(open), -Math.sin(open)], [0, Math.sin(open), Math.cos(open)], [HINGE[0], HINGE[1] + 0.128 * Math.sin(open), HINGE[2] + 0.128 * Math.cos(open) - 0.006]);
  const LW = wicker(18, 6, 0.0052, [WILLOW, toneHex(WILLOW, -0.08), PAL.hemp]);
  turned(
    g,
    [
      [0, 0.03],
      [0.05, 0.029],
      [0.11, 0.02],
      [0.15, 0.008],
      [0.166, 0],
    ],
    {
      ...L.own,
      color: WILLOW,
      innerColor: toneHex(WILLOW, -0.1),
      materialType: MAT_ORGANIC,
      segs: 54,
      rows: 12,
      wobble: 0.012,
      oval: OV,
      thickness: 0.008,
      plumMask: 0.2,
      relief: (v, th) => (v > 0.12 ? LW.relief(v, th) : 0),
      paint: (v, th) => (Math.floor(v * 6) === 4 ? LW.paint(v, th).lerp(BARK, 0.78) : LW.paint(v, th)),
      crease: (v, th) => (v > 0.12 ? -0.35 * (1 - clamp(LW.relief(v, th) / 0.0052, 0, 1)) : 0),
    }
  );
  turned(
    g,
    [
      [0.158, -0.008],
      [0.17, -0.01],
      [0.177, -0.002],
      [0.17, 0.007],
      [0.158, 0.004],
    ],
    {
      ...L.own,
      color: WILLOW,
      materialType: MAT_ORGANIC,
      segs: 36,
      rows: 6,
      wobble: 0.01,
      oval: OV,
      plumMask: 0.2,
      relief: (v, th) => 0.003 * Math.sin(th * 18 + v * 7),
      paint: (v, th) => col(WILLOW).lerp(col(toneHex(WILLOW, -0.14)), smoothstep(0.2, -0.8, Math.sin(th * 18 + v * 7))),
    }
  );
  // the knob to lift it by
  turned(g, [[0.012, 0.028], [0.011, 0.044], [0.02, 0.052], [0.017, 0.062], [0, 0.065]], { ...L.own, color: PAL.oak, topColor: PAL.ash, materialType: MAT_ORGANIC, segs: 10, rows: 8, wobble: 0.03, plumMask: 0.2 });
  for (const sx of [-1, 1] as const) {
    g.ring([sx * 0.062, 0.313, -0.128], [1, 0, 0.1 * sx], 0.017, 0.0048, { color: g.tone(WILLOW_RED, 0.04), materialType: MAT_ORGANIC, plumMask: 0.2, sides: 5, segs: 12 });
  }

  // wet leaves over the catch, and the catch
  const leaves: [V3, V3, number][] = [
    [[-0.05, 0.31, 0.06], [-0.5, 0.25, 1], 0.15],
    [[0.03, 0.31, 0.07], [0.35, 0.2, 1], 0.14],
    [[0.09, 0.31, 0.03], [1, 0.25, 0.45], 0.15],
  ];
  for (const [root, dir, len] of leaves) {
    leaf(g, root, dir, [0, 1, 0], len, 0.058, g.tone(ITEM_PAL.leafDark, 0.04), { tip: ITEM_PAL.leaf, curl: -0.45, thick: 0.004 });
  }
  // a bass on its side across the mouth, head out over the rim
  fish(g, frame([-0.78, 0.07, 0.6], [0.6, 0, 0.78], [0.118, 0.338, -0.058]), 0.31, { back: "#555f52", flank: ITEM_PAL.fishSilver, belly: "#dcd9cb", fin: "#6f7870", seed: 3 });
  // lugs of twisted withy and the shoulder strap, fallen in a loop on the table
  for (const sx of [-1, 1] as const) {
    g.ring([sx * 0.172, 0.268, 0], [0, 0, 1], 0.02, 0.0058, { color: g.tone(WILLOW_RED, 0.04), materialType: MAT_ORGANIC, plumMask: 0.2, sides: 6, segs: 12 });
  }
  g.ribbon(
    [
      [-0.178, 0.262, 0.006],
      [-0.245, 0.2, 0.04],
      [-0.262, 0.07, 0.11],
      [-0.2, 0.014, 0.19],
      [-0.01, 0.008, 0.235],
      [0.19, 0.014, 0.19],
      [0.262, 0.07, 0.11],
      [0.245, 0.2, 0.04],
      [0.178, 0.262, 0.006],
    ],
    (t) => [Math.sin((t - 0.5) * 2.4), 0.6, 0.7],
    0.026,
    0.005,
    { color: PAL.leather, materialType: MAT_LEATHER, plumMask: 0.3, samples: 40, paint: (t) => col(PAL.leather).lerp(col(PAL.leatherLight), 0.5 * vnoise(t * 14, 1, 3)) }
  );
  // the toggle that keeps the lid shut: a peg on a cord under the rim
  g.rod([-0.026, 0.262, 0.146], [0.026, 0.262, 0.147], 0.0065, 0.0065, { color: PAL.ashBright, bottomColor: PAL.oak, materialType: MAT_ORGANIC, plumMask: 0.15, sides: 6 });
  g.cord(
    [
      [0, 0.292, 0.126],
      [0.004, 0.276, 0.143],
      [0, 0.262, 0.148],
    ],
    0.003,
    { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2 }
  );
}

/**
 * The cook-shop ladle. What names it: a deep round bowl seen from its mouth, wine in it, on a long
 * strap handle that ends in a swan's neck.
 */
function bronzeLadle(g: GearSculptor): void {
  const F = lean([-0.262, 0.002, 0]);
  const BRZ = col(PAL.bronze);
  const BRZ_B = col(PAL.bronzeBright);
  const BRZ_D = col(PAL.bronzeDark);
  const tilt = 0.4;
  const R = 0.092;
  const mouth: V3 = [0, 0.64, R * Math.sin(tilt)];
  const axis: V3 = [0, -Math.sin(tilt), Math.cos(tilt)];
  const B = frame(F.dir(axis), F.dir([0, 1, 0]), F.at(mouth));

  // the bowl, raised from a disc with the hammer: sooted below, bright at the lip
  turned(
    g,
    [
      [0, -0.094],
      [0.034, -0.09],
      [0.064, -0.072],
      [0.085, -0.042],
      [0.092, -0.014],
      [0.0925, -0.002],
      [0.097, 0.004],
    ],
    {
      ...B.own,
      color: PAL.bronze,
      materialType: MAT_BRONZE,
      segs: 36,
      rows: 26,
      wobble: 0.006,
      plumMask: 0.15,
      relief: (v, th) => 0.0012 * (ringNoise(th, 13, v * 17, 4) - 0.5),
      paint: (_v, th, y) =>
        BRZ.clone()
          .lerp(BRZ_B, 0.4 * ringNoise(th, 11, y * 150, 2) + 0.5 * smoothstep(-0.01, 0.004, y))
          .lerp(BRZ_D, 0.3 * ringNoise(th, 3, y * 20, 6) + 0.45 * smoothstep(0.7, 0.73, ringNoise(th, 26, y * 260, 12)))
          // verdigris in a crisp-edged tide below the lip where the wine stood
          .lerp(col("#6b8566"), 0.7 * smoothstep(0.58, 0.6, ringNoise(th, 5, y * 40, 14) + 4 * Math.min(0.15, Math.abs(y + 0.03))) * smoothstep(-0.07, -0.05, y) * smoothstep(0, -0.012, y))
          .lerp(col(ITEM_PAL.charcoal), 0.75 * smoothstep(-0.045, -0.09, y) * (0.6 + 0.4 * ringNoise(th, 5, y * 30, 8))),
      crease: (_v, _th, y) => -0.5 * hump(y, -0.006, 0.005),
    }
  );
  // its inside, tinned as every cooking bronze was, the tin worn through where the stew is stirred
  const TIN = col(PAL.tin);
  turned(
    g,
    [
      [0, -0.088],
      [0.032, -0.084],
      [0.06, -0.067],
      [0.08, -0.04],
      [0.087, -0.014],
      [0.0895, 0],
      [0.097, 0.0045],
    ],
    {
      ...B.own,
      color: PAL.tin,
      materialType: MAT_METAL,
      segs: 36,
      rows: 20,
      wobble: 0.006,
      flip: true,
      plumMask: 0.15,
      paint: (v, th, y) =>
        TIN.clone()
          .lerp(col(PAL.tinBright), 0.5 * smoothstep(0.75, 1, v))
          .lerp(BRZ, 0.85 * smoothstep(0.5, 0.75, ringNoise(th, 4, y * 40, 3) + 0.3 * hump(v, 0.9, 0.08)))
          .lerp(col(ITEM_PAL.wine), 0.55 * smoothstep(-0.03, -0.045, y)),
      crease: (v) => 0.3 * smoothstep(0.9, 1, v),
    }
  );
  // a mouthful of wine left in it
  turned(g, [[0.0745, -0.046], [0, -0.046]], { ...B.own, color: ITEM_PAL.wine, topColor: toneHex(ITEM_PAL.wine, 0.05), materialType: MAT_GLASS, segs: 24, rows: 2, wobble: 0, smooth: false, plumMask: 0.1 });

  // the handle: a strap, wide and flat for the thumb at the top, beaten thicker at its mouldings
  const HY0 = 0.078;
  const HY1 = 0.552;
  g.blade({
    ...F.own,
    color: PAL.bronze,
    materialType: MAT_BRONZE,
    segs: 64,
    section: "flat",
    frame: (t) => ({ c: [0, lerp(HY0, HY1, t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
    halfWidth: (t) => lerp(0.0098, 0.014, t) + 0.013 * smoothstep(0.84, 1, t) - 0.003 * smoothstep(0.1, 0, t),
    halfThick: () => 0.0056,
    plumMask: 0.12,
    edgeBevel: 0.9,
    paint: (t, w) =>
      BRZ.clone()
        // rubbed ochre where the thumb and fingers ride, brightest down the crown of the strap
        .lerp(BRZ_B, 0.65 * hump(t, 0.5, 0.2) * (1 - 0.7 * Math.abs(w)) + 0.4 * smoothstep(0.6, 0.64, vnoise(t * 60, w * 3, 3)) * hump(t, 0.45, 0.25))
        // dark recesses along both edges and in every hammer dimple
        .lerp(BRZ_D, 0.6 * smoothstep(0.55, 0.95, Math.abs(w)) + 0.5 * smoothstep(0.72, 0.75, vnoise(t * 90, w * 4 + 5, 7)) + 0.5 * smoothstep(0.86, 1, t) + 0.4 * smoothstep(0.12, 0, t))
        // a crisp-edged green bloom in the angle by the lower collars
        .lerp(col("#6b8566"), 0.6 * smoothstep(0.5, 0.52, vnoise(t * 40, w * 6, 9)) * (hump(t, 0.2, 0.05) + hump(t, 0.9, 0.04))),
    creaseAlong: (t) => -0.4 * smoothstep(0.9, 1, t),
  });
  // mouldings: a pair of collars and a bead below the grip, one collar above
  const collar = (y: number, fat: number): void => {
    turned(
      g,
      [
        [0.0105, -0.0055],
        [0.0105 + fat, -0.0032],
        [0.0105 + fat, 0.0032],
        [0.0105, 0.0055],
      ],
      { pos: F.at([0, y, 0]), rot: F.rot(), color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 14, rows: 4, wobble: 0, smooth: false, oval: [1, 0.62], plumMask: 0.1, bevelBoost: 1.5 }
    );
  };
  collar(0.2, 0.0075);
  collar(0.222, 0.0055);
  collar(0.468, 0.0075);
  collar(0.112, 0.006);
  g.blob(F.at([0, 0.211, 0]), [0.0125, 0.0052, 0.0085], { rot: F.rot(), color: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 8, plumMask: 0.1 });

  // the handle forks to clasp the rim, each arm ending in a bud and riveted through
  const e1: V3 = [1, 0, 0];
  const e2: V3 = [0, Math.cos(tilt), Math.sin(tilt)];
  const rim = (phi: number, out: number, up = 0): V3 => {
    const r = R + out;
    return [mouth[0] + r * Math.sin(phi) * e1[0] + up * axis[0], mouth[1] - r * Math.cos(phi) * e2[1] + up * axis[1], mouth[2] - r * Math.cos(phi) * e2[2] + up * axis[2]];
  };
  for (const s of [-1, 1] as const) {
    g.cord([[s * 0.012, HY1 - 0.012, 0.002], rim(s * 0.2, 0.008, -0.004), rim(s * 0.5, 0.0085, -0.004), rim(s * 0.84, 0.0085, -0.004)], (t) => lerp(0.0085, 0.0048, t), {
      ...F.own,
      color: PAL.bronze,
      topColor: PAL.bronzeBright,
      bottomColor: PAL.bronzeDark,
      materialType: MAT_BRONZE,
      segs: 16,
      sides: 6,
      plumMask: 0.12,
      bevelBoost: 1.3,
    });
    g.blob(F.at(rim(s * 0.9, 0.009, -0.004)), [0.0085, 0.0085, 0.0085], { color: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 8, plumMask: 0.1 });
    g.rivet(F.at(rim(s * 0.42, 0.012, 0.001)), F.dir(axis), 0.0058, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }

  // the swan's neck: the strap drawn out round, bent back in a hook to hang on the pot's rim, a bird's
  // head on the end of it looking back up the handle
  g.cord(
    [
      [0, 0.095, 0],
      [0, 0.058, 0],
      [-0.012, 0.026, 0],
      [-0.04, 0.008, 0],
      [-0.07, 0.014, 0],
      [-0.088, 0.04, 0],
      [-0.084, 0.07, 0],
    ],
    (t) => lerp(0.0092, 0.0064, t),
    { ...F.own, color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 30, sides: 7, plumMask: 0.12, bevelBoost: 1.2 }
  );
  g.blob(F.at([-0.08, 0.084, 0]), [0.0115, 0.0155, 0.0105], { rot: F.rot([0, 0, -0.3]), color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 10, plumMask: 0.1, bevelBoost: 1.3 });
  turned(
    g,
    [
      [0.0075, 0],
      [0.0062, 0.012],
      [0.0048, 0.024],
      [0, 0.029],
    ],
    { pos: F.at([-0.075, 0.094, 0]), rot: F.rot([0, 0, -0.62]), color: PAL.bronzeBright, bottomColor: PAL.bronze, materialType: MAT_BRONZE, segs: 8, rows: 5, wobble: 0, oval: [1, 0.55], plumMask: 0.1, bevelBoost: 1.4 }
  );
  for (const sz of [-1, 1] as const) g.rivet(F.at([-0.081, 0.088, sz * 0.0095]), F.dir([0, 0, sz]), 0.0028, { color: PAL.bronzeDark, materialType: MAT_BRONZE, plumMask: 0.1 });
}

/**
 * The banker's coin balance on its stand. What names it: the level beam and its two hanging pans, gold
 * in one, weights in the other.
 */
function balanceScales(g: GearSculptor): void {
  const BRS = col(PAL.brass);
  const BRS_B = col(PAL.brassBright);
  const BRS_D = col(PAL.brassDark);

  // the stand: a walnut foot of two boards with a moulded plinth, a turned column, a swan-neck bracket
  const BASE = frame([1, 0, 0], [0, 1, 0], [-0.165, 0, 0]);
  const P = plankCols(2, 3);
  const walnut = [boardGrain(g.tone(PAL.walnut, 0.03), 4, toneHex(PAL.walnut, -0.07), PAL.oak), boardGrain(g.tone(PAL.oakDark, 0.03), 9, PAL.walnut, PAL.oak)];
  board(g, 0, 0.33, () => 0.08, {
    ...BASE.own,
    cols: P.cols,
    nv: 12,
    thick: 0.022,
    color: PAL.walnut,
    materialType: MAT_ORGANIC,
    plumMask: 0.2,
    edgeBevel: 1,
    edgeWidth: 0.05,
    lift: (_x, _v, i) => 0.022 - (P.joint[i] ? 0.0012 : 0),
    paint: (x, y, _v, i) => {
      const c = walnut[P.plank[i]](x, y);
      return P.joint[i] ? c.multiplyScalar(0.55) : c;
    },
  });
  board(g, 0.016, 0.314, () => 0.066, {
    ...BASE.own,
    nu: 4,
    nv: 10,
    thick: 0.012,
    color: PAL.oak,
    materialType: MAT_ORGANIC,
    plumMask: 0.2,
    edgeBevel: 1,
    edgeWidth: 0.06,
    lift: () => 0.034,
    paint: (x, y) => walnut[1](x + 0.3, y + 0.7).lerp(col(PAL.oak), 0.35),
  });
  const CX = 0;
  const CZ = -0.042;
  const column = poleGrain(PAL.oak, 12, PAL.walnut, PAL.ash);
  turned(
    g,
    [
      [0.031, 0.034],
      [0.035, 0.041],
      [0.03, 0.05],
      [0.02, 0.056],
      [0.0165, 0.072],
      [0.0225, 0.098],
      [0.0245, 0.128],
      [0.017, 0.18],
      [0.013, 0.26],
      [0.012, 0.362],
      [0.0175, 0.372],
      [0.0125, 0.383],
      [0.0125, 0.43],
      [0.0185, 0.439],
      [0.0185, 0.447],
      [0.012, 0.454],
    ],
    {
      color: PAL.oak,
      materialType: MAT_ORGANIC,
      pos: [CX, 0, CZ],
      segs: 14,
      rows: 44,
      wobble: 0.004,
      plumMask: 0.2,
      paint: (_v, th, y) => column(th, y * 0.5).lerp(col(PAL.ash), 0.4 * (hump(y, 0.128, 0.02) + hump(y, 0.372, 0.006) + hump(y, 0.443, 0.006))),
    }
  );
  turned(g, [[0.0128, 0.452], [0.0165, 0.456], [0.0165, 0.466], [0.011, 0.472], [0.007, 0.474]], { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [CX, 0, CZ], segs: 14, rows: 6, wobble: 0, plumMask: 0.1, bevelBoost: 1.3 });
  g.cord(
    [
      [CX, 0.47, CZ],
      [CX, 0.512, CZ],
      [CX, 0.538, CZ + 0.014],
      [CX, 0.546, CZ + 0.038],
      [CX, 0.534, CZ + 0.057],
      [CX, 0.512, CZ + 0.06],
      [CX, 0.497, CZ + 0.052],
      [CX, 0.498, CZ + 0.041],
    ],
    (t) => lerp(0.0078, 0.0042, t),
    { color: PAL.brass, topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, segs: 30, sides: 7, plumMask: 0.12, bevelBoost: 1.2 }
  );

  // the balance: a ring on the hook, the shears hung from it, the beam on its pin, the tongue between
  const BZ = CZ + 0.05;
  const HOOK_Y = 0.5;
  g.ring([CX, HOOK_Y - 0.0105, BZ], [0, 0, 1], 0.014, 0.0034, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 6, segs: 16 });
  const PIN_Y = 0.412;
  g.box(0.02, 0.012, 0.036, 0.003, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [CX, 0.471, BZ], plumMask: 0.1, bevelBoost: 1.4 });
  for (const sz of [-1, 1] as const) {
    for (const sx of [-1, 1] as const) {
      g.rod([CX + sx * 0.0082, 0.467, BZ + sz * 0.0155], [CX + sx * 0.0056, PIN_Y + 0.004, BZ + sz * 0.0155], 0.0024, 0.0024, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5 });
    }
    g.rivet([CX, PIN_Y, BZ + sz * 0.0145], [0, 0, sz], 0.0085, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.005 });
  }
  const beta = 0.1;
  const BM = frame([Math.cos(beta), Math.sin(beta), 0], [0, 0, 1], [CX, PIN_Y, BZ]);
  const arm: [number, number][] = [
    [0.0115, 0.012],
    [0.0085, 0.02],
    [0.0075, 0.06],
    [0.0062, 0.14],
    [0.0052, 0.186],
    [0.009, 0.191],
    [0.009, 0.197],
    [0.005, 0.201],
    [0.0046, 0.213],
    [0, 0.217],
  ];
  turned(g, [...arm.map(([r, y]) => [r, -y] as [number, number]).reverse(), ...arm], {
    ...BM.own,
    color: PAL.brass,
    materialType: MAT_BRONZE,
    segs: 10,
    rows: 40,
    wobble: 0,
    plumMask: 0.12,
    paint: (_v, th, y) => BRS.clone().lerp(BRS_B, 0.6 * (hump(Math.abs(y), 0.194, 0.006) + hump(y, 0, 0.014)) + 0.3 * Math.max(0, Math.cos(th))).lerp(BRS_D, 0.5 * hump(Math.abs(y), 0.203, 0.005) + 0.35 * ringNoise(th, 2, y * 20, 3)),
  });
  g.blade({
    ...BM.own,
    color: PAL.brass,
    materialType: MAT_BRONZE,
    segs: 6,
    section: "diamond",
    frame: (t) => ({ c: [-lerp(0.006, 0.058, t), 0, 0], w: [0, 1, 0], th: [0, 0, 1] }),
    halfWidth: (t) => lerp(0.0062, 0.0009, t),
    halfThick: (t) => lerp(0.0032, 0.0009, t),
    plumMask: 0.1,
    edgeBevel: 1,
    paint: () => BRS_B.clone(),
  });

  // two pans on three chains each, hung from a ring through each end of the beam
  for (const s of [-1, 1] as const) {
    const end = BM.at([0, s * 0.207, 0]);
    g.ring([end[0], end[1] - 0.0115, end[2]], [0, 0, 1], 0.0092, 0.0027, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 12 });
    const top: V3 = [end[0], end[1] - 0.021, end[2]];
    const RP = 0.078;
    const pan: V3 = [end[0], end[1] - 0.021 - 0.2, end[2]];
    const dish = g.tone(PAL.brass, 0.03);
    const D = col(dish);
    turned(
      g,
      [
        [0, 0],
        [0.03, 0.0006],
        [0.058, 0.0075],
        [0.074, 0.019],
        [RP, 0.0215],
      ],
      {
        color: dish,
        innerColor: PAL.brassBright,
        materialType: MAT_BRONZE,
        pos: pan,
        segs: 22,
        rows: 8,
        wobble: 0.004,
        thickness: 0.0034,
        plumMask: 0.15,
        // turned on the lathe: the tool's rings show under it, the rim is handled bright
        paint: (v, th, y) => D.clone().lerp(BRS_D, 0.4 * ringNoise(th, 3, y * 60, 4 + s) + 0.3 * Math.pow(Math.sin(v * 38), 2)).lerp(BRS_B, 0.6 * smoothstep(0.85, 1, v)),
      }
    );
    for (const a of [Math.PI, Math.PI / 3.1, -Math.PI / 3.1]) {
      const lug: V3 = [pan[0] + Math.sin(a) * (RP - 0.002), pan[1] + 0.024, pan[2] + Math.cos(a) * (RP - 0.002)];
      chain(g, top, lug, 0.0027, PAL.brassDark);
      g.ring([lug[0], lug[1] - 0.004, lug[2]], [Math.cos(a), 0, -Math.sin(a)], 0.0055, 0.0019, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, sides: 4, segs: 8 });
    }
    if (s < 0) {
      // three aurei: two lying, one leant on them
      coin(g, [pan[0] - 0.014, pan[1] + 0.0045, pan[2] + 0.012], 0.027, 0.0052, { color: PAL.gilt, bright: PAL.giltBright, rot: [0, 0.4, 0] });
      coin(g, [pan[0] - 0.008, pan[1] + 0.0098, pan[2] + 0.006], 0.027, 0.0052, { color: PAL.gilt, bright: PAL.giltBright, rot: [0, 2.1, 0] });
      coin(g, [pan[0] + 0.03, pan[1] + 0.008, pan[2] - 0.004], 0.027, 0.0052, { color: PAL.gilt, bright: PAL.giltBright, rot: [0.35, 0.3, 0.75] });
    } else {
      // two of the nest of weights, each stamped with its dot
      for (const [dx, dz, r] of [
        [-0.018, 0.008, 0.021],
        [0.026, -0.006, 0.015],
      ] as const) {
        turned(
          g,
          [
            [0, 0.003],
            [r * 0.7, 0.003],
            [r, r * 0.45],
            [r * 0.72, r * 0.86],
            [r * 0.3, r * 0.88],
            [0, r * 0.8],
          ],
          { color: g.tone(PAL.bronzeDark, 0.03), topColor: PAL.bronze, materialType: MAT_BRONZE, pos: [pan[0] + dx, pan[1] + 0.002, pan[2] + dz], segs: 14, rows: 8, wobble: 0, smooth: false, plumMask: 0.15, bevelBoost: 1.4 }
        );
        g.rivet([pan[0] + dx, pan[1] + 0.002 + r * 0.82, pan[2] + dz], [0, 1, 0], r * 0.2, { color: PAL.tinBright, materialType: MAT_METAL, plumMask: 0.1, height: 0.0015 });
      }
    }
  }

  // on the foot: denarii counted into a pile, an aureus leant against it, the rest of the weights
  coinStack(g, [0.098, 0.046, 0.03], 5, 0.024, 0.0046, { color: PAL.tin, bright: PAL.tinBright, mat: MAT_METAL });
  coin(g, [0.058, 0.046, 0.05], 0.024, 0.0046, { color: PAL.tin, bright: PAL.tinBright, mat: MAT_METAL, rot: [0, 1.2, 0] });
  coin(g, [0.128, 0.05, 0.044], 0.026, 0.005, { color: PAL.gilt, bright: PAL.giltBright, rot: [1.05, 0.5, 0] });
  for (const [x, r] of [
    [-0.125, 0.021],
    [-0.085, 0.0165],
    [-0.054, 0.012],
  ] as const) {
    turned(
      g,
      [
        [0, 0],
        [r * 0.7, 0],
        [r, r * 0.45],
        [r * 0.72, r * 0.86],
        [r * 0.3, r * 0.88],
        [0, r * 0.8],
      ],
      { color: g.tone(PAL.bronzeDark, 0.04), topColor: PAL.bronze, materialType: MAT_BRONZE, pos: [x, 0.046, 0.04], segs: 14, rows: 8, wobble: 0, smooth: false, plumMask: 0.15, bevelBoost: 1.4 }
    );
  }
}

/**
 * The market steelyard on its gallows. What names it: one long notched bar hung off-centre, a sack on
 * the hooks at its short end, a pear of bronze slid along the long one.
 */
function steelyardScale(g: GearSculptor): void {
  const BRZ = col(PAL.bronze);
  const BRZ_B = col(PAL.bronzeBright);
  const BRZ_D = col(PAL.bronzeDark);
  const SH = -0.012; // the whole thing a little left, so the picture balances

  // the gallows: a cross foot, a post tenoned into it, an arm tenoned through the post and pegged, a brace
  const PX = 0.232 + SH;
  g.box(0.21, 0.034, 0.064, 0.008, { color: g.tone(WOOD_D, 0.04), topColor: WOOD, bottomColor: WOOD_DK, materialType: MAT_WOOD_Z, pos: [PX - 0.012, 0.017, 0], plumMask: 0.3 });
  g.box(0.064, 0.03, 0.2, 0.008, { color: g.tone(WOOD_D, 0.04), topColor: WOOD, bottomColor: WOOD_DK, materialType: MAT_WOOD_Z, pos: [PX, 0.015, 0], plumMask: 0.3 });
  g.box(0.036, 0.515, 0.036, 0.006, { color: g.tone(WOOD_D, 0.03), topColor: WOOD, bottomColor: WOOD_DK, materialType: MAT_ORGANIC, pos: [PX, 0.034 + 0.2575, 0], plumMask: 0.2 });
  for (const sx of [-1, 1] as const) {
    g.box(0.022, 0.1, 0.022, 0.004, { color: g.tone(WOOD_DK, 0.04), topColor: WOOD_D, materialType: MAT_ORGANIC, pos: [PX + sx * 0.04, 0.07, 0], rot: [0, 0, sx * 0.72], plumMask: 0.2 });
  }
  const ARM_Y = 0.508;
  const ARM_X0 = -0.165 + SH;
  g.box(PX + 0.04 - ARM_X0, 0.03, 0.03, 0.006, { color: g.tone(WOOD, 0.04), topColor: WOOD_L, bottomColor: WOOD_D, materialType: MAT_WOOD_Z, pos: [(PX + 0.04 + ARM_X0) / 2, ARM_Y, 0], plumMask: 0.2 });
  g.rod([PX, ARM_Y, -0.024], [PX, ARM_Y, 0.026], 0.0062, 0.0062, { color: WOOD_L, materialType: MAT_ORGANIC, plumMask: 0.15, sides: 6 });
  g.box(0.022, 0.165, 0.022, 0.004, { color: g.tone(WOOD_D, 0.04), topColor: WOOD, materialType: MAT_ORGANIC, pos: [PX - 0.066, ARM_Y - 0.07, 0], rot: [0, 0, 0.785], plumMask: 0.2 });

  // from a staple under the arm an S-hook, and on it the steelyard by its fulcrum ring
  const FX = -0.088 + SH;
  const BY = 0.378;
  const iron = { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.12 } as const;
  g.ring([FX, ARM_Y - 0.019, 0], [0, 0, 1], 0.011, 0.0034, { ...iron, sides: 5, segs: 12 });
  g.cord(
    [
      [FX, ARM_Y - 0.014, -0.01],
      [FX, ARM_Y - 0.026, 0.0],
      [FX, ARM_Y - 0.04, 0.008],
      [FX, ARM_Y - 0.062, 0.004],
      [FX, ARM_Y - 0.078, -0.006],
      [FX, ARM_Y - 0.091, 0.0],
      [FX, ARM_Y - 0.084, 0.01],
    ],
    0.0038,
    { ...iron, segs: 24, sides: 6 }
  );
  const beta = 0.055;
  const BM = frame([Math.cos(beta), Math.sin(beta), 0], [0, 0, 1], [FX, BY, 0]);
  g.ring(BM.at([-0.03, 0, 0]), [0, 0, 1], 0.0125, 0.0034, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 6, segs: 14 });
  g.box(0.014, 0.012, 0.007, 0.002, { color: PAL.bronze, materialType: MAT_BRONZE, pos: BM.at([-0.014, 0, 0]), rot: BM.rot(), plumMask: 0.1, bevelBoost: 1.3 });

  // the short arm: cast round and stout, three lugs on it for the two fulcrums and the load
  turned(
    g,
    [
      [0, -0.124],
      [0.0085, -0.12],
      [0.0125, -0.111],
      [0.0085, -0.102],
      [0.0098, -0.094],
      [0.011, -0.03],
      [0.0142, -0.014],
      [0.0142, 0.012],
      [0.0098, 0.02],
      [0, 0.024],
    ],
    {
      ...BM.own,
      color: PAL.bronze,
      materialType: MAT_BRONZE,
      segs: 14,
      rows: 30,
      wobble: 0,
      plumMask: 0.12,
      paint: (_v, th, y) => BRZ.clone().lerp(BRZ_B, 0.5 * (hump(y, -0.111, 0.006) + hump(y, 0, 0.012)) + 0.25 * Math.max(0, Math.cos(th))).lerp(BRZ_D, 0.45 * ringNoise(th, 2, y * 25, 5)),
    }
  );
  // the long arm: a square bar set on edge, notched for the pounds along its upper edge, a knob on its end
  const NOTCHES = 54;
  g.blade({
    ...BM.own,
    color: PAL.bronze,
    materialType: MAT_BRONZE,
    segs: NOTCHES,
    section: "diamond",
    frame: (t) => ({ c: [0, lerp(0.012, 0.282, t), 0], w: [-1, 0, 0], th: [0, 0, 1] }),
    halfWidth: (t) => lerp(0.0092, 0.0078, t),
    halfThick: (t) => lerp(0.0092, 0.0078, t),
    plumMask: 0.12,
    edgeBevel: 0.8,
    paint: (t, w) => {
      const k = Math.round(t * NOTCHES);
      const five = k % 15 === 0;
      const tick = k % 3 === 0 && k > 3;
      const c = BRZ.clone().lerp(BRZ_B, w > 0.5 ? 0.55 : 0).lerp(BRZ_D, 0.3 * vnoise(t * 14, 1, 3));
      return tick && (w > 0.5 || (five && w > -0.5)) ? c.lerp(col("#2c2520"), 0.85) : c;
    },
  });
  turned(g, [[0.006, 0.276], [0.0115, 0.284], [0.0125, 0.292], [0.007, 0.3], [0, 0.303]], { ...BM.own, color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 12, rows: 8, wobble: 0, plumMask: 0.1, bevelBoost: 1.3 });

  // the idle fulcrum: a second ring and hook for heavy loads, hanging under the bar
  const idle = BM.at([0.027, -0.05, 0]);
  g.ring(idle, [0, 0, 1], 0.011, 0.003, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 12 });
  g.cord(
    [
      [idle[0], idle[1] - 0.008, 0],
      [idle[0], idle[1] - 0.036, 0],
      [idle[0] + 0.01, idle[1] - 0.052, 0],
      [idle[0] + 0.024, idle[1] - 0.046, 0],
      [idle[0] + 0.026, idle[1] - 0.032, 0],
    ],
    (t) => lerp(0.0042, 0.0026, t),
    { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 18, sides: 6, plumMask: 0.12 }
  );

  // the load: a ring under the short end, two chains, two hooks through the rope round a sack's neck
  const load = BM.at([0.025, -0.11, 0]);
  g.ring(load, [0, 0, 1], 0.0115, 0.0032, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 12 });
  const SX = load[0];
  const NECK = 0.252;
  for (const s of [-1, 1] as const) {
    const foot: V3 = [SX + s * 0.03, NECK + 0.034, 0];
    chain(g, [SX, load[1] - 0.01, 0], foot, 0.003, PAL.bronzeDark);
    g.cord(
      [foot, [foot[0] + s * 0.004, NECK + 0.014, 0], [foot[0] - s * 0.004, NECK - 0.004, 0.004], [foot[0] - s * 0.018, NECK - 0.002, 0.008], [foot[0] - s * 0.02, NECK + 0.01, 0.008]],
      (t) => lerp(0.0044, 0.0026, t),
      { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 16, sides: 6, plumMask: 0.12 }
    );
  }
  const CLOTH = col(SACKING);
  const CLOTH_D = col(toneHex(SACKING, -0.12));
  const CLOTH_L = col(PAL.linen);
  const SY = 0.158;
  orb(g, [SX, SY, 0], [0.078, 0.092, 0.066], {
    color: SACKING,
    materialType: MAT_TEXTILE,
    nu: 26,
    nv: 16,
    plumMask: 0.25,
    // full of grain: it sags into its own bottom and pulls in long folds to the neck
    bump: (th, ph) => 0.1 * smoothstep(0.75, 0.2, ph) - 0.2 * smoothstep(0.7, 1, ph) + 0.05 * Math.sin(th * 7 + 1) * smoothstep(0.45, 0.9, ph) + 0.05 * (vnoise(Math.cos(th) * 2, ph * 4 + Math.sin(th) * 2, 3) - 0.5),
    paint: (th, ph, p) =>
      CLOTH.clone()
        .lerp(CLOTH_D, 0.5 * smoothstep(0.1, -0.9, Math.sin(th * 7 + 1)) * smoothstep(0.45, 0.9, ph) + 0.3 * vnoise(p.x * 20, p.y * 20, 6))
        .lerp(CLOTH_L, 0.45 * smoothstep(0.5, 0.9, vnoise(p.x * 34 + 2, p.y * 34, 8)))
        // the merchant's mark, daubed on in red ochre
        .lerp(col(PAL.madder), Math.abs(wrap(th, 0.25)) < 0.34 && ph > 0.42 && ph < 0.5 ? 0.75 : Math.abs(wrap(th, 0.25)) < 0.07 && ph > 0.32 && ph < 0.6 ? 0.75 : 0),
    crease: (th, ph) => -0.22 * smoothstep(0, -1, Math.sin(th * 7 + 1)) * smoothstep(0.5, 0.9, ph),
  });
  turned(
    g,
    [
      [0.03, NECK - 0.026],
      [0.019, NECK - 0.006],
      [0.018, NECK + 0.004],
      [0.03, NECK + 0.02],
      [0.04, NECK + 0.03],
    ],
    {
      color: SACKING,
      innerColor: toneHex(SACKING, -0.16),
      materialType: MAT_TEXTILE,
      pos: [SX, 0, 0],
      segs: 28,
      rows: 10,
      wobble: 0.04,
      thickness: 0.004,
      plumMask: 0.25,
      relief: (v, th) => 0.006 * Math.sin(th * 7 + 1) * (0.4 + v),
      paint: (_v, th) => CLOTH.clone().lerp(CLOTH_D, 0.55 * smoothstep(0.1, -0.9, Math.sin(th * 7 + 1))),
    }
  );
  // the sack's own seam: a dark linen thread run up the front, crossed by stitches every finger
  const seam: V3[] = [];
  for (let k = 0; k <= 10; k++) {
    const dy = lerp(-0.07, 0.066, k / 10);
    const x = SX - 0.032 + 0.006 * Math.sin(k * 0.9);
    const rr = 1 - Math.pow((x - SX) / 0.078, 2) - Math.pow(dy / 0.092, 2);
    seam.push([x, SY + dy, 0.066 * Math.sqrt(Math.max(0.02, rr)) + 0.003]);
  }
  g.cord(seam, 0.0016, { color: PAL.hempDark, materialType: MAT_HAIR, segs: 30, sides: 4, plumMask: 0.15 });
  for (let k = 1; k < 10; k++) {
    const q = seam[k];
    g.slab(0.014, 0.0022, 0.0014, { color: PAL.hempDark, materialType: MAT_HAIR, pos: [q[0], q[1], q[2] + 0.001], rot: [0, 0, k % 2 ? 0.5 : -0.5], plumMask: 0.1 });
  }
  // a patch sewn over a worn corner
  g.slab(0.034, 0.03, 0.0035, { color: toneHex(SACKING, 0.06), materialType: MAT_TEXTILE, pos: [SX + 0.034, SY - 0.044, 0.0485], rot: [-0.55, 0.45, 0.2], plumMask: 0.2 });
  for (const dy of [-0.004, 0.003]) g.ring([SX, NECK + dy, 0], [0, 1, 0], 0.021, 0.0042, { color: g.tone(PAL.hempDark, 0.04), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 14 });
  g.blob([SX + 0.004, NECK + 0.0, 0.021], [0.0095, 0.007, 0.0075], { color: g.tone(PAL.hempDark, 0.05), materialType: MAT_HAIR, segs: 8, plumMask: 0.2 });
  for (const sx of [-1, 1] as const) {
    g.cord([[SX + 0.004, NECK - 0.002, 0.023], [SX + 0.004 + sx * 0.012, NECK - 0.02, 0.03], [SX + 0.004 + sx * 0.02, NECK - 0.04, 0.026]], 0.0028, { color: g.tone(PAL.hempDark, 0.05), materialType: MAT_HAIR, segs: 10, sides: 4, plumMask: 0.2 });
  }

  // the poise: a pear of bronze run with lead, hung from a loop that slides along the bar
  const slide = BM.at([0, 0.168, 0]);
  g.ring(slide, BM.dir([0, 1, 0]), 0.0155, 0.0034, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 14 });
  g.ring([slide[0], slide[1] - 0.026, 0], [0, 0, 1], 0.0095, 0.003, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 12 });
  const cordon = (y: number): number => hump(y, -0.03, 0.004) + hump(y, -0.036, 0.003);
  turned(
    g,
    [
      [0, -0.098],
      [0.014, -0.096],
      [0.033, -0.076],
      [0.04, -0.052],
      [0.034, -0.026],
      [0.02, -0.01],
      [0.011, -0.004],
      [0.0085, 0.004],
      [0.0125, 0.009],
      [0.0075, 0.015],
      [0, 0.017],
    ],
    {
      color: PAL.bronze,
      materialType: MAT_BRONZE,
      pos: [slide[0], slide[1] - 0.05, 0],
      segs: 20,
      rows: 34,
      wobble: 0,
      plumMask: 0.15,
      paint: (_v, th, y) => BRZ.clone().lerp(BRZ_B, 0.6 * hump(y, -0.052, 0.012) * (0.5 + 0.5 * Math.max(0, Math.cos(th - 0.6))) + 0.5 * cordon(y)).lerp(BRZ_D, 0.5 * ringNoise(th, 2.4, y * 30, 9) + 0.5 * smoothstep(-0.08, -0.098, y)),
      crease: (_v, _th, y) => -0.4 * hump(y, -0.004, 0.006),
    }
  );
}

/**
 * The porter's yoke. What names it: a bowed pole with a padded middle for the shoulder and a rope sling
 * with its hook at each knobbed end.
 */
function porterYoke(g: GearSculptor): void {
  const F = lean([-0.262, 0.012, 0]);
  const LEN = 0.77;
  const path = (t: number): V3 => [-0.07 * Math.sin(Math.PI * t) + 0.012 * Math.sin(Math.PI * t * 3), LEN * t, 0];
  const tangent = (t: number): V3 => {
    const a = path(t - 0.01);
    const b = path(t + 0.01);
    return [b[0] - a[0], b[1] - a[1], 0];
  };
  const r0 = (t: number): number =>
    lerp(0.0135, 0.0215, Math.pow(Math.sin(Math.PI * t), 0.7)) * (1 + 0.5 * (hump(t, 0.025, 0.022) + hump(t, 0.975, 0.022)) - 0.26 * (hump(t, 0.078, 0.014) + hump(t, 0.922, 0.014)));
  const ash = poleGrain(WOOD, 5, WOOD_D, WOOD_L);
  const PALE = col(WOOD_L);
  const GRIME = col(WOOD_DK);
  // the pole: riven ash, drawn down toward the ends, a knob left on each to stop the sling
  sweep(g, path, (t, phi) => r0(t) * (1 + 0.05 * (ringNoise(phi, 1.4, t * 9, 3) - 0.5)), {
    ...F.own,
    color: WOOD,
    materialType: MAT_WOOD_Z,
    sides: 10,
    segs: 64,
    plumMask: 0.15,
    paint: (t, phi) =>
      ash(phi, t * LEN)
        // the shoulder dip is rubbed to a pale polish; bark scabs and a knot or two elsewhere
        .lerp(col("#4a3b2a"), 0.85 * smoothstep(0.64, 0.67, ringNoise(phi, 2.4, t * 24, 6)) * (1 - smoothstep(0.3, 0.38, Math.abs(t - 0.5))))
        .lerp(PALE, 0.55 * (hump(t, 0.3, 0.07) + hump(t, 0.7, 0.07)) + 0.4 * hump(t, 0.5, 0.2))
        .lerp(GRIME, 0.6 * (hump(t, 0.078, 0.03) + hump(t, 0.922, 0.03)) + 0.5 * smoothstep(0.03, 0, t))
        .lerp(col(WOOD_GREY), 0.8 * (smoothstep(0.05, 0.012, t) + smoothstep(0.95, 0.988, t)) * ringNoise(phi, 3, t * 40, 8)),
    crease: (t) => -0.3 * (hump(t, 0.078, 0.014) + hump(t, 0.922, 0.014)),
    bevel: (t) => 0.18 + 0.5 * (hump(t, 0.025, 0.02) + hump(t, 0.975, 0.02)),
  });

  // split end grain at both knobs: a grey cap and a check driven in
  for (const [tt, sgn] of [[0.004, 1], [0.996, -1]] as const) {
    g.ring(F.at(path(tt)), F.dir(tangent(tt)), r0(tt) * 0.8, 0.0085, { color: WOOD_GREY, materialType: MAT_WOOD_Z, plumMask: 0.15, sides: 6, segs: 12 });
    g.slab(0.0024, 0.03, 0.0036, { color: WOOD_DK, materialType: MAT_WOOD_Z, pos: F.at([path(tt)[0] + 0.006, path(tt)[1] + sgn * 0.012, 0.012]), rot: F.rot([0, 0, 0]), plumMask: 0.1 });
  }
  // the pad: a sheepskin folded round the middle, fleece out, lashed on with three thongs
  const FLEECE = col(ITEM_PAL.togaWhite);
  const FLEECE_D = col(PAL.wool);
  const T0 = 0.395;
  const T1 = 0.605;
  sweep(g, (t) => path(lerp(T0, T1, t)), (t, phi) => (r0(lerp(T0, T1, t)) + 0.0125) * (1 + 0.2 * (ringNoise(phi, 3.2, t * 14, 7) - 0.5) - 0.2 * (hump(t, 0.2, 0.03) + hump(t, 0.5, 0.03) + hump(t, 0.8, 0.03))), {
    ...F.own,
    color: ITEM_PAL.togaWhite,
    materialType: MAT_HAIR,
    sides: 14,
    segs: 30,
    plumMask: 0.15,
    paint: (t, phi) => FLEECE.clone().lerp(FLEECE_D, 0.75 * ringNoise(phi, 4.1, t * 18, 5)),
    crease: (t, phi) => -0.3 * smoothstep(0.55, 0.3, ringNoise(phi, 4.1, t * 18, 5)) - 0.3 * (hump(t, 0.2, 0.03) + hump(t, 0.5, 0.03) + hump(t, 0.8, 0.03)),
  });
  for (const k of [0.2, 0.5, 0.8]) {
    const t = lerp(T0, T1, k);
    g.ring(F.at(path(t)), F.dir(tangent(t)), r0(t) + 0.0115, 0.0042, { color: g.tone(PAL.leather, 0.05), materialType: MAT_LEATHER, plumMask: 0.25, sides: 5, segs: 16 });
  }
  // a split bound up with rawhide, shrunk on wet
  for (let k = 0; k < 5; k++) {
    const t = 0.235 + k * 0.0115;
    g.ring(F.at(path(t)), F.dir(tangent(t)), r0(t) + 0.0015, 0.0044, { color: g.tone(PAL.rawhide, 0.05), materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 12 });
  }

  // the slings. Each is hitched in the neck under its knob.
  const hitch = (t: number): void => {
    for (const dt of [-0.009, 0, 0.009]) {
      g.ring(F.at(path(t + dt)), F.dir(tangent(t + dt)), r0(t + dt) + 0.004, 0.0056, { color: g.tone(PAL.hemp, 0.05), materialType: MAT_HAIR, plumMask: 0.2, sides: 6, segs: 14 });
    }
  };
  const ironHook = (p: V3, flat: boolean): void => {
    // an eye, a shank, a hook: forged from one rod
    const pts: V3[] = flat
      ? [p, [p[0] + 0.03, p[1], p[2] + 0.006], [p[0] + 0.055, p[1], p[2] + 0.028], [p[0] + 0.05, p[1], p[2] + 0.052], [p[0] + 0.028, p[1], p[2] + 0.058], [p[0] + 0.014, p[1], p[2] + 0.046]]
      : [p, [p[0], p[1] - 0.034, p[2]], [p[0] + 0.012, p[1] - 0.06, p[2]], [p[0] + 0.036, p[1] - 0.066, p[2]], [p[0] + 0.052, p[1] - 0.048, p[2]], [p[0] + 0.05, p[1] - 0.026, p[2]]];
    g.cord(pts, (t) => lerp(0.0068, 0.0034, t), { color: "#6e5446", topColor: PAL.iron, bottomColor: "#4e3a2e", materialType: MAT_METAL, segs: 22, sides: 6, plumMask: 0.12, bevelBoost: 1.2 });
    g.ring(flat ? [p[0] - 0.008, p[1], p[2]] : [p[0], p[1] + 0.008, p[2]], flat ? [0, 1, 0] : [0, 0, 1], 0.0095, 0.0034, { color: "#6e5446", topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.12, sides: 5, segs: 12 });
  };
  // the upper one hangs: a doubled rope whipped together above the hook
  hitch(0.922);
  const up = F.at(path(0.922));
  const low: V3 = [up[0] + 0.004, up[1] - 0.2, 0];
  rope(g, [[up[0] - 0.012, up[1] - 0.012, 0.014], [up[0] - 0.012, up[1] - 0.09, 0.012], [low[0] - 0.004, low[1] + 0.04, 0.004], [low[0] - 0.003, low[1], 0.002]], 0.0058, PAL.hemp);
  rope(g, [[up[0] + 0.012, up[1] - 0.018, -0.012], [up[0] + 0.014, up[1] - 0.09, -0.01], [low[0] + 0.005, low[1] + 0.04, -0.003], [low[0] + 0.003, low[1], -0.002]], 0.0058, PAL.hemp);
  for (let k = 0; k < 4; k++) g.ring([low[0], low[1] + 0.008 + k * 0.007, 0], [0, 1, 0], 0.0088, 0.0036, { color: g.tone(PAL.hempDark, 0.04), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 10 });
  ironHook([low[0], low[1] - 0.012, 0], false);
  // the lower one lies coiled on the ground by the foot of the pole
  hitch(0.078);
  const dn = F.at(path(0.078));
  const CX = dn[0] + 0.15;
  const CZ = 0.06;
  const coil: V3[] = [
    [dn[0] + 0.012, dn[1] - 0.012, 0.014],
    [dn[0] + 0.04, 0.012, 0.045],
  ];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI + i * 0.47;
    const r = 0.07 - i * 0.0006;
    coil.push([CX + Math.cos(a) * r, 0.007 + (i / 40) * 0.03, CZ + Math.sin(a) * r * 0.9]);
  }
  rope(g, coil, 0.0066, PAL.hemp, { segs: 170 });
  const tail = coil[coil.length - 1];
  ironHook([tail[0] + 0.012, tail[1] + 0.006, tail[2]], true);
}

/** One half of a lamp mould lying in its frame: +Y out of the face, the nozzle toward +X. */
function mouldHalf(g: GearSculptor, M: Frame, upper: boolean, seed: number): void {
  const A = 0.118;
  const Bz = 0.088;
  const H = 0.062;
  const sdf = (x: number, z: number): number => {
    const body = Math.hypot(x + 0.014, z) - 0.06;
    const tx = clamp(x, 0.03, 0.09);
    const nozzle = Math.hypot(x - tx, z) - lerp(0.024, 0.029, (tx - 0.03) / 0.06);
    const lug = Math.hypot(x + 0.086, z) - 0.017;
    // a smooth union, so the nozzle runs out of the body without a nick
    const k = 0.012;
    const a = Math.min(body, lug);
    const h = clamp(0.5 + (0.5 * (nozzle - a)) / k, 0, 1);
    return lerp(nozzle, a, h) - k * h * (1 - h);
  };
  const depth = (x: number, z: number): number => {
    const s = clamp(-sdf(x, z) / (upper ? 0.02 : 0.03), 0, 1);
    let d = (upper ? 0.021 : 0.026) * (1 - (1 - s) * (1 - s));
    if (upper) {
      // the lamp's sunk discus with its rosette and its ridge, all cut backwards
      const r = Math.hypot(x + 0.014, z);
      const a = Math.atan2(z, x + 0.014);
      d -= 0.009 * smoothstep(0.04, 0.012, r) - 0.0045 * hump(r, 0.044, 0.0045) + 0.0028 * Math.cos(a * 8) * hump(r, 0.024, 0.009);
    }
    return d;
  };
  const STONE = col(PLASTER);
  const STONE_D = col(PLASTER_DARK);
  const SLIP = col(WET_CLAY);
  // a cast block of gypsum: crisp arrises, one corner knocked off, the sides smeared where wet clay was pressed
  g.box(2 * A, H, 2 * Bz, 0.007, { ...M.own, pos: M.at([0, H / 2 - 0.0004, 0]), color: g.tone(PLASTER, 0.02), topColor: toneHex(PLASTER, 0.05), bottomColor: PLASTER_DARK, materialType: MAT_EARTH, plumMask: 0.2, bevelBoost: 1.5 });
  for (const [cx, cz, r] of [
    [A - 0.004, Bz - 0.004, 0.016],
    [-A + 0.006, -Bz + 0.003, 0.011],
    [A - 0.003, -Bz * 0.3, 0.008],
  ] as const) {
    g.blob(M.at([cx, H - 0.002, cz]), [r, 0.0045, r * 0.8], { rot: M.rot(), color: PLASTER_DARK, materialType: MAT_EARTH, segs: 7, plumMask: 0.1 });
  }
  for (const sx of [-1, 1] as const) {
    g.blob(M.at([sx * A * 0.55, H * 0.45, Bz + 0.0006]), [0.02, 0.012, 0.0022], { rot: M.rot(), color: WET_CLAY, materialType: MAT_SKIN_CLAY, segs: 8, plumMask: 0.15 });
  }
  const fa = A - 0.006;
  const fb = (Bz / A) * fa;
  g.patch(
    34,
    26,
    (u, v, out) => {
      const sx = u * 2 - 1;
      const sz = v * 2 - 1;
      const x = fa * sx * Math.sqrt(1 - (sz * sz) / 2);
      const z = fb * sz * Math.sqrt(1 - (sx * sx) / 2);
      const rr = Math.hypot(x / fa, z / fb);
      out.set(x, H + 0.0012 - depth(x, z) - 0.0045 * smoothstep(0.86, 1, rr), z);
    },
    {
      ...M.own,
      flip: true,
      color: PLASTER,
      materialType: MAT_EARTH,
      plumMask: 0.2,
      paint: (_u, _v, p) => {
        const d = depth(p.x, p.z);
        const near = clamp(1 + sdf(p.x, p.z) / 0.02, 0, 1);
        return STONE.clone()
          .lerp(STONE_D, 0.2 * vnoise(p.x * 24, p.z * 24, seed + 1) + 0.5 * smoothstep(0.74, 0.76, vnoise(p.x * 70, p.z * 70, seed + 8)))
          // slip dried in the hollow and smeared out over its lip by every lamp pulled from it
          .lerp(SLIP, clamp(d / 0.02, 0, 1) * 0.8 + 0.4 * near * near * vnoise(p.x * 40, p.z * 40, seed + 3));
      },
      crease: (_u, _v, p) => -0.55 * clamp(depth(p.x, p.z) / 0.022, 0, 1) + 0.3 * hump(sdf(p.x, p.z), 0.004, 0.004),
      bevel: () => 0.15,
    }
  );
  // keys: three pegs on one half that seat in three sockets of the other
  for (const [x, z] of [
    [-0.108, 0.036],
    [0.012, -0.076],
    [0.104, 0.04],
  ] as const) {
    if (upper) g.blob(M.at([x, H - 0.001, z]), [0.0105, 0.0035, 0.0105], { rot: M.rot(), color: "#4a4038", materialType: MAT_EARTH, segs: 8, plumMask: 0.1 });
    else g.blob(M.at([x, H, z]), [0.0105, 0.009, 0.0105], { rot: M.rot(), color: g.tone(PLASTER, 0.03), topColor: toneHex(PLASTER, 0.05), materialType: MAT_EARTH, segs: 8, plumMask: 0.15 });
  }
}

/**
 * The lamp-maker's mould. What names it: the two halves laid open, each with a lamp-shaped hollow, and
 * the lamp that came out of them.
 */
function potterRibMold(g: GearSculptor): void {
  mouldHalf(g, frame([0, 1, 0], [-0.42, 0, 1], [-0.165, 0, -0.1]), false, 3);
  mouldHalf(g, frame([0, 1, 0], [0.36, 0, 1], [0.17, 0, -0.085]), true, 11);

  // the lamp: round body, a short round nozzle, a ring handle, the discus sunk and moulded with a rosette
  const LAMP = frame([0, 1, 0], [-0.5, 0, 1], [-0.022, 0, 0.142]);
  const RED = col(ITEM_PAL.samian);
  const RED_D = col(ITEM_PAL.samianDark);
  const BODY = col(ITEM_PAL.terracottaLight);
  const nose = (v: number, th: number): number => 0.056 * smoothstep(0.52, 0.2, Math.abs(wrap(th, HALF_PI))) * smoothstep(0.08, 0.26, v) * (1 - smoothstep(0.56, 0.7, v));
  turned(
    g,
    [
      [0, 0.003],
      [0.032, 0.003],
      [0.038, 0.007],
      [0.056, 0.018],
      [0.063, 0.031],
      [0.059, 0.043],
      [0.051, 0.049],
      [0.046, 0.048],
      [0.04, 0.041],
      [0.016, 0.036],
      [0.0085, 0.036],
      [0.0065, 0.03],
      [0, 0.03],
    ],
    {
      ...LAMP.own,
      color: ITEM_PAL.samian,
      materialType: MAT_EARTH,
      segs: 56,
      rows: 40,
      wobble: 0.01,
      plumMask: 0.2,
      relief: nose,
      paint: (v, th, y, r) => {
        const disc = v > 0.66 && v < 0.82;
        const petal = disc ? smoothstep(-0.2, 0.6, Math.cos(th * 8)) : 0;
        return RED.clone()
          .lerp(RED_D, 0.5 * ringNoise(th, 3, y * 30, 5) + (disc ? 0.6 * (1 - petal) : 0))
          // the slip rubbed through to the body on the shoulder ridge and the nozzle's edge
          .lerp(BODY, 0.6 * hump(v, 0.5, 0.035) + (disc ? 0.35 * petal : 0) + 0.3 * smoothstep(0.1, 0.118, r) * smoothstep(0.03, 0.042, y))
          .lerp(col("#231f1e"), v > 0.9 ? 1 : 0);
      },
      crease: (v) => 0.4 * hump(v, 0.5, 0.03) - 0.4 * hump(v, 0.63, 0.03),
    }
  );
  // the wick hole in the nozzle, and the pierced ring handle luted on behind
  g.blob(LAMP.at([0.1, 0.0455, 0]), [0.0125, 0.003, 0.0125], { rot: LAMP.rot(), color: "#231f1e", materialType: MAT_EARTH, segs: 10, plumMask: 0.1 });
  g.ring(LAMP.at([0.1, 0.045, 0]), LAMP.dir([0, 1, 0]), 0.0135, 0.0036, { color: ITEM_PAL.terracottaLight, materialType: MAT_EARTH, plumMask: 0.15, sides: 5, segs: 14 });
  g.ring(LAMP.at([-0.07, 0.036, 0]), LAMP.dir([0, 0, 1]), 0.0185, 0.0078, { color: g.tone(ITEM_PAL.samian, 0.03), topColor: ITEM_PAL.terracottaLight, materialType: MAT_EARTH, plumMask: 0.2, sides: 7, segs: 16 });

  // the rib: a kidney of boxwood with a thumb hole, its working edge loaded with wet clay
  const RIB = frame([1, 0, 0.5], [0, 1, 0], [0.105, 0, 0.115]);
  const ribGrain = boardGrain("#b39160", 8, PAL.oak, "#cdb07e");
  board(g, 0, 0.15, (v) => 0.034 * Math.pow(Math.sin(Math.PI * clamp(v, 0.03, 0.97)), 0.5), {
    ...RIB.own,
    nu: 8,
    nv: 20,
    thick: 0.0075,
    mid: (v) => 0.016 * Math.sin(Math.PI * v),
    color: "#b39160",
    materialType: MAT_ORGANIC,
    plumMask: 0.15,
    edgeBevel: 0.9,
    edgeWidth: 0.12,
    lift: () => 0.0085,
    paint: (x, y, v) => ribGrain(x, y).lerp(col(WET_CLAY), 0.85 * smoothstep(0.012, 0.03, x - 0.016 * Math.sin(Math.PI * v)) * (0.6 + 0.4 * vnoise(x * 60, y * 40, 3))),
  });
  g.blob(RIB.at([0.006, 0.075, 0.0086]), [0.0095, 0.0095, 0.0016], { rot: RIB.rot(), color: "#3a2f28", materialType: MAT_ORGANIC, segs: 8, plumMask: 0.1 });
  // a lump of the clay itself, thumbed
  const CLAY = col(WET_CLAY);
  orb(g, [0.215, 0.026, 0.165], [0.042, 0.034, 0.038], {
    color: WET_CLAY,
    materialType: MAT_SKIN_CLAY,
    nu: 16,
    nv: 10,
    sit: 0.75,
    plumMask: 0.2,
    bump: (th, ph) => 0.14 * (vnoise(Math.cos(th) * 2 + 3, ph * 4 + Math.sin(th) * 2, 4) - 0.5) - 0.22 * hump(ph, 0.86, 0.1) * Math.max(0, Math.cos(th - 1)),
    paint: (th, ph) => CLAY.clone().multiplyScalar(0.88 + 0.24 * vnoise(Math.cos(th) * 3, ph * 6 + Math.sin(th) * 3, 2)),
  });
}

/**
 * The shepherd's crook. What names it: the hook, cheated large, on a knotty staff; a sheep bell tied
 * under it.
 */
function shepherdCrook(g: GearSculptor): void {
  const F = lean([-0.262, 0.014, 0]);
  const R = 0.074;
  const NECK = 0.585;
  const pts: V3[] = [
    [0, 0, 0],
    [0.004, 0.15, 0],
    [-0.004, 0.32, 0],
    [0.003, 0.47, 0],
    [0, NECK, 0],
  ];
  for (let k = 1; k <= 12; k++) {
    const a = Math.PI - (k / 12) * 3.75;
    const rr = R * (1 + 0.1 * smoothstep(8, 12, k));
    pts.push([R + Math.cos(a) * rr, NECK + Math.sin(a) * rr, 0]);
  }
  const last = pts[pts.length - 1];
  pts.push([last[0] + 0.034, last[1] - 0.012, 0]);
  const path = curveOf(pts);
  const SHAFT = 0.59; // the share of the path that is straight staff
  const knots: [number, number, number][] = [
    [0.13, 1.2, 0.5],
    [0.27, 4.0, 0.42],
    [0.41, 2.4, 0.5],
    [0.52, 5.2, 0.36],
    [0.7, 1.9, 0.3],
  ];
  const knot = (t: number, phi: number): number => {
    let k = 0;
    for (const [kt, kp, s] of knots) k += s * Math.exp(-(Math.pow((t - kt) / 0.013, 2) + Math.pow(wrap(phi, kp) / 0.7, 2)));
    return k;
  };
  const r0 = (t: number): number => lerp(0.0205, 0.0162, smoothstep(0, SHAFT, t)) * lerp(1, 0.86, smoothstep(SHAFT, 0.95, t)) * (1 + 0.32 * hump(t, 0.99, 0.02));
  const wood = poleGrain(WOOD, 9, WOOD_DK, WOOD_L);
  const PALE = col(WOOD_L);
  const DARK = col(WOOD_DK);
  // one seasoned stem, the crook steamed round at its head: knots where the side shoots were trimmed,
  // polished by the hand below the crook, dark and scuffed at the foot
  sweep(g, path, (t, phi) => r0(t) * (1 + 0.34 * knot(t, phi) + 0.06 * (ringNoise(phi, 1.3, t * 14, 4) - 0.5)), {
    ...F.own,
    color: WOOD,
    materialType: MAT_WOOD_Z,
    sides: 10,
    segs: 96,
    plumMask: 0.15,
    paint: (t, phi) =>
      wood(phi, t * 0.9)
        // bark left in crisp scabs along the lower staff, and none where the hand has rubbed it away
        .lerp(col("#4a3b2a"), 0.9 * smoothstep(0.62, 0.65, ringNoise(phi, 2.6, t * 26, 5)) * smoothstep(0.1, 0.2, t) * (1 - smoothstep(0.34, 0.4, t)) )
        .lerp(DARK, clamp(0.85 * knot(t, phi) + 0.3 * smoothstep(0.07, 0, t), 0, 0.9))
        // the hand-polished zone is oiled darker honey with a pale rubbed crown; the butt has gone grey and split
        .lerp(col("#6d5a3d"), 0.6 * hump(t, 0.47, 0.07))
        .lerp(PALE, 0.35 * hump(t, 0.47, 0.03) + 0.45 * smoothstep(0.8, 0.97, t))
        .lerp(col(WOOD_GREY), 0.8 * smoothstep(0.045, 0.01, t) * ringNoise(phi, 3, t * 40, 8)),
    crease: (t, phi) => 0.3 * hump(t, 0.47, 0.05) - 0.3 * knot(t, phi),
    bevel: (t, phi) => 0.18 + 0.5 * knot(t, phi) + 0.5 * hump(t, 0.99, 0.02),
  });
  // the butt: grey end grain with two checks split into it, an iron ferrule worn at the lip
  const bt = F.at(path(0.004));
  g.ring(bt, F.dir([0, 1, 0]), r0(0) * 0.8, 0.0075, { color: WOOD_GREY, materialType: MAT_WOOD_Z, plumMask: 0.15, sides: 6, segs: 12 });
  for (const [ang, ln] of [[0.4, 0.034], [2.3, 0.024]] as const) {
    g.slab(0.0022, ln, 0.0034, { color: WOOD_DK, materialType: MAT_WOOD_Z, pos: F.at([Math.cos(ang) * r0(0) * 0.8, 0.012, Math.sin(ang) * r0(0) * 0.8]), rot: F.rot([0, 0, 0]), plumMask: 0.1 });
  }
  // where the crook was scarfed onto the staff: a rawhide lashing, wrapped tight, and a whittled peg through it
  for (let k = 0; k < 6; k++) {
    const t = 0.578 + k * 0.0075;
    g.ring(F.at(path(t)), F.dir([0, 1, 0]), r0(t) + 0.0028, 0.0046, { color: g.tone(PAL.rawhide, 0.05), materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 12 });
  }
  const pg = path(0.6);
  g.rod(F.at([pg[0] - 0.026, pg[1], -0.004]), F.at([pg[0] + 0.026, pg[1], 0.004]), 0.0062, 0.0062, { color: WOOD_L, materialType: MAT_ORGANIC, plumMask: 0.15, sides: 6 });
  // two trimmed stubs, cut ends pale
  for (const [t, phi] of [
    [0.2, 2.9],
    [0.345, 0.5],
  ] as const) {
    const p = path(t);
    const d: V3 = [-Math.cos(phi) * 0.8, 0.6, Math.sin(phi) * 0.8];
    g.rod(F.at([p[0] + d[0] * 0.012, p[1] + d[1] * 0.012, d[2] * 0.012]), F.at([p[0] + d[0] * 0.034, p[1] + d[1] * 0.034, d[2] * 0.034]), 0.0085, 0.0068, { color: WOOD_D, topColor: WOOD_L, materialType: MAT_ORGANIC, plumMask: 0.15, sides: 6 });
  }
  // the grip: a thong whipped round below the crook, its end left as a wrist loop
  const G0 = 0.33;
  const G1 = 0.395;
  const hide = g.tone(PAL.leather, 0.04);
  sweep(g, (t) => path(lerp(G0, G1, t)), (t) => (r0(lerp(G0, G1, t)) + 0.0036) * (1 + 0.1 * Math.sin(t * TAU * 9)), {
    ...F.own,
    color: hide,
    materialType: MAT_LEATHER,
    sides: 10,
    segs: 36,
    plumMask: 0.25,
    paint: (t) => col(hide).multiplyScalar(0.8 + 0.34 * Math.pow(Math.abs(Math.sin(t * TAU * 9)), 2)),
    bevel: (t) => 0.2 + 0.6 * Math.pow(Math.abs(Math.sin(t * TAU * 9)), 4),
  });
  const grip = F.at(path(G0));
  g.cord(
    [
      [grip[0] + 0.012, grip[1] - 0.012, 0.016],
      [grip[0] + 0.035, grip[1] - 0.06, 0.02],
      [grip[0] + 0.03, grip[1] - 0.105, 0.004],
      [grip[0] + 0.012, grip[1] - 0.07, -0.014],
      [grip[0] + 0.004, grip[1] - 0.018, -0.014],
    ],
    0.004,
    { color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, segs: 22, sides: 5, plumMask: 0.25 }
  );
  // a bronze sheep bell on a thong under the crook, its iron clapper showing
  const tie = F.at(path(0.555));
  g.ring([tie[0], tie[1], 0], F.dir([0, 1, 0]), 0.02, 0.0038, { color: PAL.rawhide, materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 14 });
  const bx = tie[0] + 0.02;
  const by = tie[1] - 0.05;
  g.cord(
    [
      [tie[0] + 0.012, tie[1] - 0.014, 0.012],
      [bx, by + 0.012, 0.004],
      [bx, by, 0],
    ],
    0.003,
    { color: PAL.rawhide, materialType: MAT_LEATHER, segs: 10, sides: 5, plumMask: 0.2 }
  );
  g.ring([bx, by - 0.004, 0], [0, 0, 1], 0.0085, 0.003, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
  turned(
    g,
    [
      [0.0285, -0.064],
      [0.03, -0.058],
      [0.026, -0.04],
      [0.022, -0.024],
      [0.014, -0.014],
      [0, -0.011],
    ],
    {
      color: PAL.bronze,
      innerColor: PAL.bronzeDark,
      materialType: MAT_BRONZE,
      pos: [bx, by, 0],
      segs: 18,
      rows: 14,
      wobble: 0.01,
      thickness: 0.003,
      plumMask: 0.15,
      paint: (_v, th, y) => col(PAL.bronze).lerp(col(PAL.bronzeBright), 0.5 * smoothstep(-0.05, -0.064, y) + 0.3 * Math.max(0, Math.cos(th - 0.5))).lerp(col(PAL.bronzeDark), 0.4 * ringNoise(th, 2.2, y * 30, 6)),
    }
  );
  g.blob([bx + 0.004, by - 0.066, 0.002], [0.0075, 0.009, 0.0075], { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, segs: 8, plumMask: 0.12 });
}

export const CRAFT: ItemSet = {
  bread_peel: { view: { yaw: 0, pitch: 0.05 }, build: breadPeel },
  hand_quern: { view: { yaw: 0.5, pitch: 0.46 }, build: handQuern },
  cobbler_awl: { view: { yaw: 0.75, pitch: 0.7 }, build: cobblerAwl },
  wool_shears: { view: { yaw: 0.28, pitch: 0.05 }, build: woolShears },
  loom_shuttle: { view: { yaw: 0.8, pitch: 0.7 }, build: loomShuttle },
  fish_creel: { view: { yaw: 0.42, pitch: 0.46 }, build: fishCreel },
  bronze_ladle: { view: { yaw: 0, pitch: 0.05 }, build: bronzeLadle },
  balance_scales: { view: { yaw: 0.2, pitch: 0.18 }, build: balanceScales },
  steelyard_scale: { view: { yaw: 0.16, pitch: 0.16 }, build: steelyardScale },
  porter_yoke: { view: { yaw: 0, pitch: 0.05 }, build: porterYoke },
  potter_rib_mold: { view: { yaw: 0, pitch: 0.6 }, build: potterRibMold },
  shepherd_crook: { view: { yaw: 0, pitch: 0.05 }, build: shepherdCrook },
};
