// Inventory items: the catalog's "shields" category that no figure carries in the hand: seven shields
// from the Iron Age hide buckler to the commune's kite, the legion's eagle and troop flag, and the horn.
// They sit in one bar with the shields a figure does carry (`../armory/shields`), so they are built the
// same way: a board of planks or layers, a painted face worn at the rim and the foot, a bound edge with
// its nails or stitches, a boss on its flange, and a grip and carrying strap behind.
// A shield stands upright on its lower rim and faces +Z. See ./itemKit for the conventions.
import * as THREE from "three";
import {
  aimY,
  clamp,
  col,
  ITEM_PAL,
  leaf,
  lerp,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_PAINT,
  MAT_TEXTILE,
  mixHex,
  orb,
  PAL,
  shaftProfile,
  smoothstep,
  toneHex,
  turned,
  vnoise,
  type GearSculptor,
  type ItemSet,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;
const HORN = mixHex("#ac9658", "#9b8052", 0.55);
const SHIELD_VIEW = { yaw: -0.5, pitch: 0.12 } as const;

// --- painting helpers (metres on the developed face: x across, y up from the board's middle) ---------

function sdSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): { d: number; t: number } {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const t = clamp((wx * vx + wy * vy) / (vx * vx + vy * vy || 1e-9), 0, 1);
  return { d: Math.hypot(wx - vx * t, wy - vy * t), t };
}

/** soft-edged coverage of a shape whose signed distance is d (negative inside) */
function cover(d: number, soft = 0.0045): number {
  return 1 - smoothstep(-soft, soft, d);
}

function wrapPi(a: number): number {
  let x = a % TAU;
  if (x > Math.PI) x -= TAU;
  if (x < -Math.PI) x += TAU;
  return x;
}

/** Map the unit square [-1,1]^2 onto a superellipse of exponent n (2 an ellipse, 6 a rounded rectangle). */
function squircle(xs: number, ys: number, n: number): [number, number] {
  const ax = Math.abs(xs);
  const ay = Math.abs(ys);
  const rInf = Math.max(ax, ay);
  if (rInf < 1e-6) return [0, 0];
  const rN = Math.pow(Math.pow(ax, n) + Math.pow(ay, n), 1 / n);
  const k = rInf / rN;
  return [xs * k, ys * k];
}


/** The shield-painter's old gold: a gilt or brass that has lost its first brightness (never a yellow sheet). */
const OLD_GOLD = "#a08b5a";
const OLD_GOLD_B = "#bfa977";
const OLD_GOLD_D = "#6e5d38";

/**
 * A painted face as it is after a campaign: the colour sun-faded, chipped to the bare board along the rim in
 * a crisp uneven line (where blows and the ground met it), and dark with grime and hand-oil round the boss.
 */
function aged(c: THREE.Color, xm: number, ym: number, dE: number, o: { wood: THREE.Color; boss?: number; seed?: number; fade?: number; chip?: number }): THREE.Color {
  const s = o.seed ?? 3;
  const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  c.lerp(_grey.setRGB(l, l, l), o.fade ?? 0.1);
  const reach = 0.003 + (o.chip ?? 0.024) * Math.pow(vnoise(xm * 26 + s, ym * 26, s + 4), 1.4) * (0.35 + 0.65 * vnoise(xm * 5, ym * 5, s));
  c.lerp(o.wood, (1 - smoothstep(reach - 0.0012, reach, dE)) * 0.92);
  if (o.boss) c.multiplyScalar(1 - 0.34 * (1 - smoothstep(o.boss, o.boss * 1.9, Math.hypot(xm, ym))) * (0.7 + 0.3 * vnoise(xm * 14, ym * 14, s + 2)));
  return c;
}
const _grey = new THREE.Color();

// --- boards -------------------------------------------------------------------------------------------

/** The curve of a board: where a point of its developed face stands, `depth` metres behind the face. */
interface Surf {
  at(xm: number, ym: number, depth: number, out: THREE.Vector3): THREE.Vector3;
  normal(xm: number, ym: number): V3;
}

/** A board bent round an upright cylinder of radius R, its middle at height cy and its apex at z0. */
function bentSurf(R: number, cy: number, z0: number): Surf {
  return {
    at: (xm, ym, depth, out) => {
      const a = xm / R;
      const rr = R - depth;
      return out.set(rr * Math.sin(a), cy + ym, rr * Math.cos(a) - R + z0);
    },
    normal: (xm) => {
      const a = xm / R;
      return [Math.sin(a), 0, Math.cos(a)];
    },
  };
}

/** A dished round: `sag(r)` is how far the face has fallen back at radius r from its apex. */
function dishedSurf(sag: (r: number) => number, cy: number, z0: number): Surf {
  const normal = (xm: number, ym: number): V3 => {
    const r = Math.hypot(xm, ym);
    if (r < 1e-5) return [0, 0, 1];
    const r0 = Math.max(0, r - 0.002);
    const s = (sag(r + 0.002) - sag(r0)) / (r + 0.002 - r0);
    const l = Math.hypot(s, 1);
    return [(s * xm) / r / l, (s * ym) / r / l, 1 / l];
  };
  return {
    at: (xm, ym, depth, out) => {
      const n = normal(xm, ym);
      return out.set(xm - n[0] * depth, cy + ym - n[1] * depth, z0 - sag(Math.hypot(xm, ym)) - n[2] * depth);
    },
    normal,
  };
}

interface Board extends Surf {
  thick: number;
  /** a round board is developed as rings about its middle, and closes on itself */
  closeU: boolean;
  /** patch parameters -> metres on the developed face, and metres in from the rim */
  metres(u: number, v: number): [number, number, number];
  /** a point of the rim at t in 0..1 round it, `inset` metres inside the edge */
  rimAt(t: number, inset?: number): [number, number];
}

/** An oval or a rounded rectangle (n = 2 an ellipse, more a squarer board). The rim starts at the lower left. */
function ovalBoard(surf: Surf, halfW: number, halfH: number, n: number, thick: number): Board {
  return {
    ...surf,
    thick,
    closeU: false,
    metres: (u, v) => {
      const xs = u * 2 - 1;
      const ys = v * 2 - 1;
      const [mx, my] = squircle(xs, ys, n);
      const l = Math.hypot(mx, my);
      const reach = l < 1e-6 ? Math.min(halfW, halfH) : Math.hypot(mx * halfW, my * halfH) / l;
      return [mx * halfW, my * halfH, (1 - Math.max(Math.abs(xs), Math.abs(ys))) * reach];
    },
    rimAt: (t, inset = 0) => {
      const q = (((t % 1) + 1) % 1) * 4;
      const side = Math.floor(q);
      const f = q - side;
      const xs = side === 0 ? lerp(-1, 1, f) : side === 1 ? 1 : side === 2 ? lerp(1, -1, f) : -1;
      const ys = side === 0 ? -1 : side === 1 ? lerp(-1, 1, f) : side === 2 ? 1 : lerp(1, -1, f);
      const [mx, my] = squircle(xs, ys, n);
      return [mx * (halfW - inset), my * (halfH - inset)];
    },
  };
}

/** A round board (or one cut by hand: `radius` may vary with the angle). The rim starts at the top, clockwise. */
function roundBoard(surf: Surf, radius: number | ((th: number) => number), thick: number): Board {
  const Rf = typeof radius === "number" ? () => radius : radius;
  return {
    ...surf,
    thick,
    closeU: true,
    metres: (u, v) => {
      const th = Math.PI / 2 - u * TAU;
      const R = Rf(th);
      return [Math.cos(th) * R * v, Math.sin(th) * R * v, R * (1 - v)];
    },
    rimAt: (t, inset = 0) => {
      const th = Math.PI / 2 - t * TAU;
      const R = Rf(th) - inset;
      return [Math.cos(th) * R, Math.sin(th) * R];
    },
  };
}

/** The kite: a round head drawn down to a blunt point. The rim starts at the point and climbs the right side. */
function kiteBoard(surf: Surf, halfW: number, halfH: number, thick: number): Board {
  // rows crowd toward the head so its arch is round, not a gable
  const rise = (s: number): number => (s < 0.5 ? s * 1.2 : 0.6 + 0.4 * (1 - Math.pow(1 - (s - 0.5) / 0.5, 2)));
  const width = (v: number): number => (v <= 0.64 ? 0.08 + 0.92 * Math.pow(v / 0.64, 0.86) : Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.64) / 0.36, 2.3))));
  return {
    ...surf,
    thick,
    closeU: false,
    metres: (u, s) => {
      const v = rise(s);
      const xs = u * 2 - 1;
      const hw = halfW * width(v);
      return [xs * hw, lerp(-halfH, halfH, v), Math.min((1 - Math.abs(xs)) * hw, (1 - v) * halfH * 1.6 + 0.0001, v * halfH * 2 + (1 - Math.abs(xs)) * hw)];
    },
    rimAt: (t, inset = 0) => {
      const q = ((t % 1) + 1) % 1;
      const s = q < 0.5 ? q * 2 : (1 - q) * 2;
      const v = rise(s);
      const k = 1 - inset / halfW;
      return [(q < 0.5 ? 1 : -1) * halfW * width(v) * k, lerp(-halfH, halfH, v) * (1 - inset / halfH)];
    },
  };
}

const _p = new THREE.Vector3();
/** A point of the board's face, `lift` metres proud of it (negative: behind it). */
function onBoard(b: Surf, xm: number, ym: number, lift = 0): V3 {
  b.at(xm, ym, -lift, _p);
  return [_p.x, _p.y, _p.z];
}
function back(n: V3): V3 {
  return [-n[0], -n[1], -n[2]];
}

interface FaceSpec {
  nu: number;
  nv: number;
  color: string;
  mat?: number;
  paint: (xm: number, ym: number, dEdge: number) => THREE.Color;
  /** knock (positive: paint chipped to the ground) and shade (negative: grime) */
  wear: (xm: number, ym: number, dEdge: number) => number;
  /** metres the face stands proud of the board (embossing, a pressed boss) */
  relief?: (xm: number, ym: number, dEdge: number) => number;
}

/** The painted face of a board. */
function boardFace(g: GearSculptor, b: Board, s: FaceSpec): void {
  g.patch(
    s.nu,
    s.nv,
    (u, v, out) => {
      const [xm, ym, dE] = b.metres(u, v);
      b.at(xm, ym, s.relief ? -s.relief(xm, ym, dE) : 0, out);
    },
    {
      color: s.color,
      materialType: s.mat ?? MAT_PAINT,
      closeU: b.closeU,
      plumMask: 0.25,
      brushStrength: 0.9,
      edgeBevel: 0.5,
      edgeWidth: 0.03,
      bevel: b.closeU ? (_u, v) => 0.12 + 0.4 * smoothstep(0.9, 1, v) : undefined,
      paint: (u, v) => {
        const [xm, ym, dE] = b.metres(u, v);
        return s.paint(xm, ym, dE);
      },
      crease: (u, v) => {
        const [xm, ym, dE] = b.metres(u, v);
        return s.wear(xm, ym, dE);
      },
    }
  );
}

/** The back: boards glued edge to edge, each its own tone, dark in the joints (or `paint` for a lined one). */
function boardBack(g: GearSculptor, b: Board, nu: number, nv: number, o: { base: string; plankW?: number; mat?: number; paint?: (xm: number, ym: number, dEdge: number) => THREE.Color }): void {
  const base = col(o.base);
  const dark = col(toneHex(o.base, -0.12));
  const light = col(toneHex(o.base, 0.05));
  const plankW = o.plankW ?? 0.05;
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const [xm, ym] = b.metres(u, v);
      b.at(xm, ym, b.thick, out);
    },
    {
      color: o.base,
      materialType: o.mat ?? MAT_ORGANIC,
      closeU: b.closeU,
      flip: true,
      plumMask: 0.3,
      edgeBevel: 0.3,
      bevel: b.closeU ? () => 0.14 : undefined,
      paint: (u, v) => {
        const [xm, ym, dE] = b.metres(u, v);
        if (o.paint) return o.paint(xm, ym, dE);
        const k = Math.floor((xm + 10) / plankW);
        const f = (xm + 10) / plankW - k;
        const c = base.clone().lerp(vnoise(k * 1.9, 4.1, 5) > 0.5 ? dark : light, vnoise(k * 3.7, 1.3, 11) * 0.8);
        if (f < 0.14 || f > 0.86) c.multiplyScalar(0.66);
        // hand sweat and oil where the arm lies
        return c.multiplyScalar(1 - 0.18 * Math.exp(-(xm * xm + ym * ym) / 0.012));
      },
      crease: (u, v) => {
        const [, , dE] = b.metres(u, v);
        return -0.35 * (1 - smoothstep(0, 0.05, dE));
      },
    }
  );
}

function rimPts(b: Board, t0: number, t1: number, n: number, inset = 0, depth = b.thick * 0.5): V3[] {
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const [xm, ym] = b.rimAt(lerp(t0, t1, i / n), inset);
    pts.push(onBoard(b, xm, ym, -depth));
  }
  return pts;
}

interface RimRun {
  t0: number;
  t1: number;
  color: string;
  bright?: string;
  mat: number;
}

/** The edge binding, in lengths that lap: a rolled strip of metal, or rawhide shrunk on wet. */
function bindRim(g: GearSculptor, b: Board, runs: readonly RimRun[], extra = 0.0042): void {
  for (const r of runs) {
    const n = Math.max(8, Math.round((r.t1 - r.t0) * 84));
    g.cord(rimPts(b, r.t0 - 0.006, r.t1 + 0.006, n), b.thick * 0.5 + extra, {
      color: g.tone(r.color, 0.03),
      topColor: r.bright,
      materialType: r.mat,
      segs: n + 2,
      sides: 6,
      plumMask: 0.25,
      bevelBoost: r.mat === MAT_LEATHER ? 0.9 : 1.25,
      bottomCreaseAO: 0.2,
    });
  }
}

/** Nails through the binding, on the face. */
function rimNails(g: GearSculptor, b: Board, t0: number, t1: number, count: number, inset: number, r: number, color: string, mat = MAT_BRONZE): void {
  for (let i = 0; i < count; i++) {
    const [xm, ym] = b.rimAt(lerp(t0, t1, (i + 0.5) / count), inset);
    g.rivet(onBoard(b, xm, ym, 0.0005), b.normal(xm, ym), r, { color, materialType: mat, plumMask: 0.1, height: r * 0.62 });
  }
}

/** Thong stitches whipped over a hide edge, on the face and the back. */
function rimStitches(g: GearSculptor, b: Board, t0: number, t1: number, count: number, color: string, len = 0.02, slant = 0.006, r = 0.0026): void {
  for (let i = 0; i < count; i++) {
    const t = lerp(t0, t1, (i + 0.5) / count);
    const [x0, y0] = b.rimAt(t, 0.001);
    const [x1, y1] = b.rimAt(t + slant, len);
    const tone = g.tone(color, 0.05);
    g.rod(onBoard(b, x0, y0, 0.0048), onBoard(b, x1, y1, 0.0016), r, r, { color: tone, materialType: MAT_LEATHER, plumMask: 0.15, sides: 4 });
    g.rod(onBoard(b, x0, y0, -(b.thick + 0.0048)), onBoard(b, x1, y1, -(b.thick + 0.0016)), r, r, { color: tone, materialType: MAT_LEATHER, plumMask: 0.15, sides: 4 });
  }
}

/** A batten or strap lying on the back of the board between two points of the developed face. */
function backBatten(g: GearSculptor, b: Board, a: readonly [number, number], c: readonly [number, number], width: number, thick: number, color: string, mat: number): void {
  const n = 10;
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) pts.push(onBoard(b, lerp(a[0], c[0], i / n), lerp(a[1], c[1], i / n), -b.thick));
  g.ribbon(pts, (t) => back(b.normal(lerp(a[0], c[0], t), lerp(a[1], c[1], t))), width, thick, { color, materialType: mat, plumMask: 0.3, samples: n, polyline: true });
}

/** The grip behind the boss: a bar for the fist, bound in hide, on two iron brackets riveted to the board. */
function gripBar(g: GearSculptor, b: Board, ym: number, halfSpan: number, standoff: number, wood: string = PAL.oak): void {
  const mid = onBoard(b, 0, ym, -(b.thick + standoff));
  const A: V3 = [-halfSpan, mid[1], mid[2]];
  const B: V3 = [halfSpan, mid[1], mid[2]];
  g.cord([A, mid, B], 0.0135, { color: wood, materialType: MAT_ORGANIC, segs: 6, sides: 8, plumMask: 0.2 });
  const turns = 7;
  for (let i = 0; i < turns; i++) {
    g.ring([lerp(-halfSpan * 0.72, halfSpan * 0.72, i / (turns - 1)), mid[1], mid[2]], [1, 0, 0], 0.0148, 0.0044, { color: g.tone(PAL.leather, 0.05), materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 10 });
  }
  for (const sx of [-1, 1] as const) {
    const foot = onBoard(b, sx * (halfSpan + 0.034), ym, -b.thick);
    const end: V3 = [sx * halfSpan, mid[1], mid[2]];
    const elbow: V3 = [sx * (halfSpan + 0.014), mid[1], mid[2]];
    g.rod(end, elbow, 0.008, 0.0088, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.2, sides: 6 });
    g.rod(elbow, foot, 0.0085, 0.0098, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.2, sides: 6 });
    g.rivet(foot, back(b.normal(sx * (halfSpan + 0.034), ym)), 0.011, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.2, height: 0.005 });
  }
}

/** A carrying strap hung from two points of the back, sagging under its own weight. */
function slungStrap(g: GearSculptor, b: Board, a: readonly [number, number], c: readonly [number, number], sag: number, out: number, width: number, color: string): void {
  const n = 12;
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s = Math.sin(Math.PI * t);
    pts.push(onBoard(b, lerp(a[0], c[0], t), lerp(a[1], c[1], t) - sag * s, -(b.thick + 0.003 + out * s)));
  }
  g.ribbon(pts, (t) => back(b.normal(lerp(a[0], c[0], t), lerp(a[1], c[1], t))), width, 0.005, { color, materialType: MAT_LEATHER, plumMask: 0.3, samples: 24 });
  for (const q of [a, c]) {
    g.ring(onBoard(b, q[0], q[1], -(b.thick + 0.006)), [1, 0, 0], 0.011, 0.003, { color: PAL.iron, materialType: MAT_METAL, plumMask: 0.2, sides: 5, segs: 10 });
    g.rivet(onBoard(b, q[0], q[1] + 0.014, -b.thick), back(b.normal(q[0], q[1])), 0.007, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.2 });
  }
}

/** A boss turned or raised round its own axis, standing on the face at the board's middle. */
function boss(g: GearSculptor, b: Board, profile: readonly [number, number][], segs: number, color: string, bright: string, dark: string, mat: number, lift = 0): void {
  g.lathe(profile, segs, { color, topColor: bright, bottomColor: dark, materialType: mat, pos: onBoard(b, 0, 0, lift), rot: aimY([0, 0, 1]), plumMask: 0.15, bevelBoost: 1.2, bottomCreaseAO: 0.55 });
}

/** A ring of rivets or studs round the board's middle. */
function studRing(g: GearSculptor, b: Board, count: number, radius: number, r: number, color: string, bright: string, mat: number, phase = 0, lift = 0.0005, height?: number): void {
  for (let k = 0; k < count; k++) {
    const a = (k / count) * TAU + phase;
    const xm = Math.cos(a) * radius;
    const ym = Math.sin(a) * radius;
    g.rivet(onBoard(b, xm, ym, lift), b.normal(xm, ym), r, { color: g.tone(color, 0.03), topColor: bright, materialType: mat, plumMask: 0.1, height });
  }
}

// --- the pole of a standard ---------------------------------------------------------------------------

/** A silver disc on the front of a pole: a dished phalera with its beaded border and its boss. */
function phalera(g: GearSculptor, y: number, r: number, z: number, color: string, bright: string, mat: number): void {
  g.lathe(
    [
      [0, 0],
      [r, 0],
      [r, 0.007],
      [r * 0.9, 0.011],
      [r * 0.8, 0.006],
      [r * 0.58, 0.008],
      [r * 0.5, 0.017],
      [r * 0.3, 0.025],
      [r * 0.12, 0.028],
      [0, 0.029],
    ],
    18,
    { color, topColor: bright, bottomColor: toneHex(color, -0.12), materialType: mat, pos: [0, y, z], rot: aimY([0, 0, 1]), plumMask: 0.15, bevelBoost: 1.3, bottomCreaseAO: 0.5 }
  );
  // the beading of the border, and the clamp that holds the disc to the pole
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    g.rivet([Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, z + 0.01], [0, 0, 1], r * 0.085, { color: bright, materialType: mat, plumMask: 0.1 });
  }
  g.ring([0, y, 0], [0, 1, 0], 0.019, 0.0055, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 6, segs: 12 });
}

export const ITEMS: ItemSet = {
  // The shield of the Republic's legions: a tall curved oval of glued strips faced in linen, a wooden
  // spine swelling to a barleycorn boss with an iron plate across it, iron binding at head and foot.
  scutum_republican: {
    view: SHIELD_VIEW,
    build: (g) => {
      const H = 0.286;
      const W = 0.172;
      const b = ovalBoard(bentSurf(0.285, H + 0.009, 0.022), W, H, 2.3, 0.014);
      const LINEN = col("#d8ccb2");
      const LINEN_D = col("#b5a686");
      const LINEN_L = col(PAL.boneBright);
      const RED = col(PAL.madder);
      const RED_D = col(PAL.madderDark);
      const DUST = col("#7a6649");
      const WOODC = col(PAL.ash);
      // four madder wings swept from the boss: the old sign of Jupiter's bolt, brushed in flat colour
      const wings = (xm: number, ym: number): number => {
        const ax = Math.abs(xm);
        const ay = Math.abs(ym);
        let m = 0;
        for (let k = 0; k < 3; k++) {
          const th = 0.22 + 0.4 * k;
          const len = 0.135 - 0.03 * k;
          const s = sdSeg(ax, ay, 0.04 + Math.sin(th) * 0.02, 0.105 + Math.cos(th) * 0.02, 0.04 + Math.sin(th) * len, 0.105 + Math.cos(th) * len);
          m = Math.max(m, cover(s.d - lerp(0.017, 0.007, s.t)));
        }
        return m;
      };
      boardFace(g, b, {
        nu: 36,
        nv: 62,
        color: "#d8ccb2",
        paint: (xm, ym, dE) => {
          const c = LINEN.clone()
            .lerp(LINEN_D, vnoise(xm * 7 + 3, ym * 5, 4) * 0.5)
            .lerp(LINEN_L, smoothstep(0.55, 0.95, vnoise(xm * 12, ym * 4, 9)) * 0.45);
          // the linen is laid in widths: a faint lap every hand's breadth
          c.multiplyScalar(1 - 0.07 * smoothstep(0.86, 1, Math.abs(((ym + 1) / 0.095) % 1) * 2 - 1 < 0 ? 0 : (((ym + 1) / 0.095) % 1) * 2 - 1));
          const wav = (vnoise(xm * 22, ym * 22, 2) - 0.5) * 0.004;
          c.lerp(RED, cover(Math.abs(dE - 0.04 + wav) - 0.009, 0.004) * 0.95);
          c.lerp(RED.clone().lerp(RED_D, vnoise(xm * 30, ym * 30, 7) * 0.5), wings(xm, ym));
          // grey with the dust of the march toward the foot
          c.lerp(DUST, smoothstep(-0.14, -0.285, ym) * 0.5 * (0.55 + 0.45 * vnoise(xm * 20, ym * 20, 6)));
          return aged(c, xm, ym, dE, { wood: WOODC, boss: 0.07, seed: 5, fade: 0.14 });
        },
        wear: (xm, ym, dE) => {
          const rim = (1 - smoothstep(0, 0.045, dE)) * 0.6;
          const foot = smoothstep(-0.18, -0.28, ym) * 0.35;
          const scuff = smoothstep(0.72, 0.93, vnoise(xm * 13 + 5, ym * 8, 21)) * 0.5;
          const spineDirt = -0.5 * (1 - smoothstep(0.0, 0.014, Math.abs(Math.abs(xm) - 0.022))) * (1 - smoothstep(0.24, 0.27, Math.abs(ym)));
          return clamp(rim + foot + scuff, 0, 0.9) + spineDirt;
        },
      });
      boardBack(g, b, 16, 24, { base: PAL.ash, plankW: 0.046 });
      // the spina: one rib of oak from head to foot, carved fat in the middle over the hand
      const spineHalf = (v: number): number => (0.013 + 0.024 * Math.exp(-Math.pow((v - 0.5) / 0.125, 2))) * (0.55 + 0.45 * smoothstep(0, 0.07, Math.min(v, 1 - v)));
      const spineHigh = (v: number): number => (0.013 + 0.034 * Math.exp(-Math.pow((v - 0.5) / 0.115, 2))) * (0.25 + 0.75 * smoothstep(0, 0.07, Math.min(v, 1 - v)));
      const L = H - 0.022;
      const OAK = col(PAL.oak);
      const OAK_L = col(PAL.ash);
      const OAK_D = col(PAL.oakDark);
      g.patch(
        6,
        32,
        (u, v, out) => {
          const x = u * 2 - 1;
          b.at(x * spineHalf(v), lerp(-L, L, v), -spineHigh(v) * Math.pow(Math.max(0, 1 - x * x), 0.55), out);
        },
        {
          color: PAL.oak,
          materialType: MAT_ORGANIC,
          plumMask: 0.2,
          paint: (u, v) => OAK.clone().lerp(OAK_L, Math.pow(Math.max(0, 1 - Math.pow(u * 2 - 1, 2)), 2) * (0.35 + 0.4 * vnoise(u * 3, v * 40, 3))).lerp(OAK_D, (1 - smoothstep(0, 0.3, Math.min(u, 1 - u) * 2)) * 0.7),
          bevel: (u) => 0.15 + 0.6 * Math.pow(Math.max(0, 1 - Math.pow(u * 2 - 1, 2)), 3),
          crease: (u) => -0.5 * (1 - smoothstep(0, 0.25, Math.min(u, 1 - u) * 2)),
        }
      );
      // the iron boss plate: beaten over the barleycorn, its two wings nailed to the board
      const plateW = 0.092;
      const plateH = 0.058;
      const IRON = col(PAL.iron);
      const IRON_B = col(PAL.ironBright);
      const IRON_D = col(PAL.ironDark);
      const plateLift = (xm: number, ym: number): number => {
        const v = (ym + L) / (2 * L);
        const x = clamp(xm / (spineHalf(v) + 0.008), -1, 1);
        return 0.004 + (spineHigh(v) + 0.003) * Math.pow(Math.max(0, 1 - x * x), 0.6);
      };
      g.patch(
        18,
        10,
        (u, v, out) => {
          const [mx, my] = squircle(u * 2 - 1, v * 2 - 1, 5);
          b.at(mx * plateW, my * plateH, -plateLift(mx * plateW, my * plateH), out);
        },
        {
          color: PAL.iron,
          materialType: MAT_METAL,
          thickness: 0.004,
          innerColor: PAL.ironDark,
          plumMask: 0.15,
          edgeWidth: 0.1,
          edgeBevel: 1.0,
          paint: (u, v) => IRON.clone().lerp(IRON_B, Math.exp(-Math.pow((u - 0.5) / 0.12, 2)) * 0.55).lerp(IRON_D, vnoise(u * 9, v * 7, 5) * 0.4),
          crease: (u) => -0.55 * Math.exp(-Math.pow((Math.abs(u - 0.5) - 0.2) / 0.05, 2)),
        }
      );
      for (const sx of [-1, 1] as const) {
        for (const sy of [-1, 1] as const) {
          g.rivet(onBoard(b, sx * 0.072, sy * 0.036, 0.0045), b.normal(sx * 0.072, 0), 0.0072, { color: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1 });
        }
      }
      // iron binding at head and foot, where a blow or the ground meets it; the sides in stitched rawhide
      bindRim(g, b, [
        { t0: 0.02, t1: 0.23, color: PAL.iron, bright: PAL.ironBright, mat: MAT_METAL },
        { t0: 0.52, t1: 0.73, color: PAL.iron, bright: PAL.ironBright, mat: MAT_METAL },
        { t0: 0.23, t1: 0.52, color: PAL.rawhide, mat: MAT_LEATHER },
        { t0: 0.73, t1: 1.02, color: PAL.rawhide, mat: MAT_LEATHER },
      ]);
      rimNails(g, b, 0.03, 0.22, 6, 0.012, 0.0055, PAL.ironBright, MAT_METAL);
      rimNails(g, b, 0.53, 0.72, 6, 0.012, 0.0055, PAL.ironBright, MAT_METAL);
      rimStitches(g, b, 0.245, 0.505, 13, PAL.leatherLight);
      rimStitches(g, b, 0.745, 1.005, 13, PAL.leatherLight);
      // back: two cross strips, the grip across the hollow of the boss, a strap to sling it on the march
      for (const ym of [-0.17, 0.17]) backBatten(g, b, [-0.13, ym], [0.13, ym], 0.028, 0.009, PAL.oak, MAT_ORGANIC);
      gripBar(g, b, 0, 0.05, 0.03);
      slungStrap(g, b, [-0.1, 0.2], [0.1, 0.2], 0.16, 0.03, 0.024, PAL.leather);
    },
  },

  // The round shield of the first class in the old phalanx: a deep bowl of wood faced in one sheet of
  // hammered bronze, a flat cabled rim, the owner's whirl painted on it; inside, the arm band and the grip.
  clipeus_archaic: {
    view: SHIELD_VIEW,
    build: (g) => {
      const R = 0.272;
      const rb = (R * 24) / 28;
      const D = 0.072;
      const sag = (r: number): number => {
        const q = r / rb;
        return q < 1 ? D * (0.22 * q * q + 0.78 * Math.pow(q, 5)) : D + (r - rb) * 0.06;
      };
      const b = roundBoard(dishedSurf(sag, R + 0.006, 0.05), R, 0.012);
      const BRZ = col(mixHex(PAL.bronze, PAL.bronzeDark, 0.3));
      const BRZ_B = col(mixHex(PAL.bronzeBright, PAL.bronze, 0.4));
      const BRZ_D = col(PAL.bronzeDark);
      const VERD = col("#6d8672");
      const RED = col(PAL.madderDark);
      const RED_L = col(PAL.madder);
      // three blades turning about the middle
      const whirl = (xm: number, ym: number): number => {
        const r = Math.hypot(xm, ym);
        if (r > 0.2) return 0;
        const k = clamp((r - 0.035) / 0.16, 0, 1);
        const a = wrapPi(Math.atan2(ym, xm) - 1.1 - k * 1.5);
        const third = TAU / 3;
        const f = Math.abs(((a + TAU + third / 2) % third) - third / 2);
        return Math.max(cover(r - 0.05), cover((f - lerp(0.6, 0.03, Math.pow(k, 0.85))) * Math.max(r, 0.03), 0.005) * (1 - smoothstep(0.185, 0.198, r)));
      };
      boardFace(g, b, {
        nu: 96,
        nv: 44,
        color: PAL.bronze,
        mat: MAT_BRONZE,
        paint: (xm, ym) => {
          const r = Math.hypot(xm, ym);
          const th = Math.atan2(ym, xm);
          // planished in courses round the bowl; the shoulder is rubbed bright, the angle of the rim holds the dark
          const c = BRZ.clone()
            .lerp(BRZ_B, smoothstep(0.1, 0.21, r) * (1 - smoothstep(0.215, 0.232, r)) * 0.45 + vnoise(xm * 9, ym * 9, 3) * 0.2)
            .lerp(BRZ_D, (1 - smoothstep(0, 0.012, Math.abs(r - rb - 0.004))) * 0.6 + vnoise(xm * 5 + 2, ym * 5, 8) * 0.22);
          if (r > rb + 0.008) {
            // the rim's cable: a twist punched into the flat
            const tw = ((th / TAU) * 28 + r * 22 + 100) % 1;
            c.lerp(tw < 0.5 ? BRZ_B : BRZ_D, 0.5);
          }
          // verdigris gathered in the angle of the rim and the cordons, in patches with an edge
          const vd = smoothstep(0.58, 0.64, vnoise(xm * 17 + 4, ym * 17, 21)) * (smoothstep(0.17, 0.24, r) * 0.9 + 0.1);
          c.lerp(VERD, vd * 0.7);
          const w = whirl(xm, ym);
          return c.lerp(RED.clone().lerp(RED_L, vnoise(xm * 24, ym * 24, 5) * 0.55), w * 0.94 * (1 - vd * 0.35));
        },
        wear: (xm, ym) => {
          const r = Math.hypot(xm, ym);
          // paint knocked off the crown of the bowl, grime in the angle of the rim
          const knock = whirl(xm, ym) * smoothstep(0.62, 0.9, vnoise(xm * 16, ym * 16, 12)) * 0.7;
          return knock + smoothstep(0.26, 0.272, r) * 0.5 - 0.6 * (1 - smoothstep(0, 0.01, Math.abs(r - rb - 0.003)));
        },
      });
      // inside: the wood lined in thin hide, dark with the arm's sweat
      const HIDE = col(PAL.leatherLight);
      const HIDE_D = col(PAL.leatherDark);
      boardBack(g, b, 42, 12, {
        base: PAL.leatherLight,
        mat: MAT_LEATHER,
        paint: (xm, ym) => {
          const r = Math.hypot(xm, ym);
          return (r > rb ? BRZ.clone().lerp(BRZ_D, 0.35) : HIDE.clone().lerp(HIDE_D, 0.25 + 0.5 * Math.exp(-(xm * xm + ym * ym) / 0.014) + vnoise(xm * 8, ym * 8, 6) * 0.3));
        },
      });
      bindRim(g, b, [
        { t0: 0, t1: 0.34, color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE },
        { t0: 0.34, t1: 0.67, color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE },
        { t0: 0.67, t1: 1, color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE },
      ], 0.003);
      // raised cordons either side of the cabled flat
      for (const [rr, lift] of [
        [rb + 0.005, 0.001],
        [R - 0.008, 0.001],
      ] as const) {
        const pts: V3[] = [];
        for (let i = 0; i <= 48; i++) {
          const a = (i / 46) * TAU;
          pts.push(onBoard(b, Math.cos(a) * rr, Math.sin(a) * rr, lift));
        }
        g.cord(pts, 0.0036, { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 48, sides: 4, plumMask: 0.15, bevelBoost: 1.3 });
      }
      // the porpax: a broad bronze band the forearm passes through, on two palmette plates
      const band: V3[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        band.push(onBoard(b, lerp(-0.07, 0.07, t), 0, -(b.thick + 0.002 + 0.062 * Math.sin(Math.PI * t))));
      }
      g.ribbon(band, (t) => [Math.cos(Math.PI * t) * 0.9, 0, -Math.sin(Math.PI * t) - 0.1], 0.07, 0.005, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.15, samples: 20, bevelBoost: 1.2 });
      for (const sx of [-1, 1] as const) {
        g.box(0.03, 0.11, 0.006, 0.002, { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, pos: onBoard(b, sx * 0.082, 0, -(b.thick + 0.003)), plumMask: 0.15, bevelBoost: 1.3 });
        for (const sy of [-1, 1] as const) g.rivet(onBoard(b, sx * 0.082, sy * 0.04, -(b.thick + 0.006)), [0, 0, -1], 0.006, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // the antilabe: a cord grip by the rim for the hand, and the cord carried round the bowl on rings
      const ringsAt: V3[] = [];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + 0.52;
        const p = onBoard(b, Math.cos(a) * 0.2, Math.sin(a) * 0.2, -(b.thick + 0.004));
        ringsAt.push(p);
        g.ring(p, [Math.cos(a), Math.sin(a), 0], 0.009, 0.0028, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
      }
      for (let k = 0; k < 6; k++) {
        const p0 = ringsAt[k];
        const p1 = ringsAt[(k + 1) % 6];
        const mid: V3 = [(p0[0] + p1[0]) * 0.46, (p0[1] + p1[1]) / 2 - 0.012 + (R + 0.006) * 0.0, (p0[2] + p1[2]) / 2 - 0.016];
        g.cord([p0, mid, p1], 0.0042, { color: g.tone(PAL.hemp, 0.05), bottomColor: PAL.hempDark, materialType: MAT_HAIR, segs: 8, sides: 5, plumMask: 0.25 });
      }
    },
  },

  // The Thracian's little shield: a near-square board bent hard round the arm, green with a red lozenge,
  // bound in bronze with a plate at each corner and a round boss.
  parmula_thraex: {
    view: SHIELD_VIEW,
    build: (g) => {
      const W = 0.188;
      const H = 0.208;
      const b = ovalBoard(bentSurf(0.205, H + 0.008, 0.045), W, H, 5.2, 0.013);
      const GREEN = col("#5d6a48");
      const GREEN_D = col("#3e4932");
      const GREEN_L = col("#78845c");
      const OCHRE = col(mixHex(PAL.weld, PAL.leather, 0.28));
      const RED = col(PAL.madder);
      const RED_D = col(PAL.madderDark);
      const CREAM = col(PAL.boneBright);
      const WOODC = col(PAL.ash);
      const loz = (xm: number, ym: number): number => (Math.abs(xm) / 0.112 + Math.abs(ym) / 0.14 - 1) * 0.087;
      boardFace(g, b, {
        nu: 40,
        nv: 44,
        color: "#5d6a48",
        paint: (xm, ym, dE) => {
          const c = GREEN.clone()
            .lerp(GREEN_D, vnoise(xm * 7 + 1, ym * 6, 14) * 0.55 + smoothstep(-0.08, -0.2, ym) * 0.25)
            .lerp(GREEN_L, smoothstep(0.6, 0.95, vnoise(xm * 13, ym * 5, 9)) * 0.4);
          const wav = (vnoise(xm * 22, ym * 22, 6) - 0.5) * 0.004;
          c.lerp(OCHRE, cover(Math.abs(dE - 0.036 + wav) - 0.006, 0.0035));
          // the lozenge: madder, ruled round in ochre, a cream dart off each point
          const d = loz(xm, ym);
          c.lerp(RED.clone().lerp(RED_D, vnoise(xm * 26, ym * 26, 3) * 0.5), cover(d));
          c.lerp(OCHRE, cover(Math.abs(d) - 0.0065, 0.0035));
          const ax = Math.abs(xm);
          const ay = Math.abs(ym);
          const dart = Math.min(sdSeg(ax, ay, 0.128, 0, 0.158, 0).d - lerp(0.011, 0.002, sdSeg(ax, ay, 0.128, 0, 0.158, 0).t), sdSeg(ax, ay, 0, 0.156, 0, 0.184).d - lerp(0.011, 0.002, sdSeg(ax, ay, 0, 0.156, 0, 0.184).t));
          c.lerp(CREAM, cover(dart, 0.0035) * 0.9);
          return aged(c, xm, ym, dE, { wood: WOODC, boss: 0.05, seed: 17, fade: 0.14, chip: 0.02 });
        },
        wear: (xm, ym, dE) => {
          const rim = (1 - smoothstep(0, 0.04, dE)) * 0.55;
          const scuff = smoothstep(0.7, 0.92, vnoise(xm * 14 + 9, ym * 9, 33)) * 0.55;
          const r = Math.hypot(xm, ym);
          return clamp(rim + scuff + smoothstep(-0.12, -0.2, ym) * 0.3, 0, 0.9) - 0.5 * (1 - smoothstep(0, 0.014, Math.abs(r - 0.062)));
        },
      });
      boardBack(g, b, 18, 18, { base: PAL.oak, plankW: 0.05 });
      bindRim(g, b, [
        { t0: 0, t1: 0.25, color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE },
        { t0: 0.25, t1: 0.5, color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE },
        { t0: 0.5, t1: 0.75, color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE },
        { t0: 0.75, t1: 1, color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE },
      ]);
      rimNails(g, b, 0, 1, 24, 0.016, 0.0052, PAL.bronzeBright);
      // corner plates: a leaf of bronze folded over each corner, three nails in it
      for (const sx of [-1, 1] as const) {
        for (const sy of [-1, 1] as const) {
          g.patch(
            5,
            5,
            (u, v, out) => {
              // a quarter disc tucked into the corner
              const a = (u * Math.PI) / 2;
              const rr = 0.012 + v * 0.05;
              const xm = sx * (W - 0.012 - rr * Math.cos(a) * 0.999);
              const ym = sy * (H - 0.012 - rr * Math.sin(a) * 0.999);
              b.at(sx * Math.min(Math.abs(xm), W - 0.006), sy * Math.min(Math.abs(ym), H - 0.006), -0.0035, out);
            },
            { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, thickness: 0.0035, flip: sx * sy > 0, plumMask: 0.15, edgeBevel: 1.0, edgeWidth: 0.2 }
          );
          for (const [dx, dy] of [
            [0.03, 0.03],
            [0.052, 0.022],
            [0.022, 0.052],
          ] as const) {
            g.rivet(onBoard(b, sx * (W - dx), sy * (H - dy), 0.0035), b.normal(sx * (W - dx), 0), 0.0045, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
          }
        }
      }
      // round boss on a flange, eight rivets
      boss(
        g,
        b,
        [
          [0, 0],
          [0.066, 0],
          [0.066, 0.004],
          [0.054, 0.006],
          [0.05, 0.013],
          [0.045, 0.034],
          [0.03, 0.05],
          [0.012, 0.057],
          [0, 0.058],
        ],
        18,
        PAL.bronze,
        PAL.bronzeBright,
        PAL.bronzeDark,
        MAT_BRONZE
      );
      studRing(g, b, 8, 0.059, 0.0052, PAL.bronzeBright, PAL.bronzeBright, MAT_BRONZE, 0.39, 0.004);
      for (const ym of [-0.13, 0.13]) backBatten(g, b, [-0.15, ym], [0.15, ym], 0.026, 0.008, PAL.oakDark, MAT_ORGANIC);
      gripBar(g, b, 0, 0.045, 0.036);
      // the arm loop beside the grip
      slungStrap(g, b, [-0.12, 0.05], [-0.12, -0.07], 0.0, 0.05, 0.03, PAL.leatherLight);
    },
  },

  // The skirmisher's target: a small round of boards under thick ox-hide, pressed into two raised rings,
  // a bronze boss in the middle and two rings of bronze studs.
  cetra_auxiliary: {
    view: SHIELD_VIEW,
    build: (g) => {
      const R = 0.236;
      const b = roundBoard(dishedSurf((r) => 0.036 * Math.pow(r / R, 2), R + 0.008, 0.02), R, 0.016);
      const HIDE = col(PAL.leather);
      const HIDE_L = col(PAL.leatherLight);
      const HIDE_D = col(PAL.leatherDark);
      const rib = (r: number): number => 0.0052 * (Math.exp(-Math.pow((r - 0.088) / 0.009, 2)) + Math.exp(-Math.pow((r - 0.156) / 0.009, 2)) + 0.8 * Math.exp(-Math.pow((r - 0.214) / 0.009, 2)));
      boardFace(g, b, {
        nu: 64,
        nv: 30,
        color: PAL.leather,
        mat: MAT_LEATHER,
        relief: (xm, ym) => rib(Math.hypot(xm, ym)),
        paint: (xm, ym) => {
          const r = Math.hypot(xm, ym);
          // the hide is dark with oil; each raised ring is rubbed pale, each hollow keeps the dubbin
          return HIDE.clone()
            .lerp(HIDE_D, vnoise(xm * 9, ym * 9, 5) * 0.55 + 0.25 * smoothstep(0.1, -0.2, ym))
            .lerp(HIDE_L, clamp(rib(r) * 150, 0, 0.75) + smoothstep(0.62, 0.9, vnoise(xm * 16 + 3, ym * 16, 9)) * 0.3);
        },
        wear: (xm, ym) => {
          const r = Math.hypot(xm, ym);
          const hollow = -0.45 * (1 - clamp(rib(r) * 220, 0, 1)) * smoothstep(0.06, 0.09, r) * (0.6 + 0.4 * vnoise(xm * 12, ym * 12, 2));
          return hollow + clamp(rib(r) * 120, 0, 0.6) + smoothstep(0.22, 0.236, r) * 0.4;
        },
      });
      boardBack(g, b, 36, 10, { base: PAL.ash, plankW: 0.058 });
      // the hide is drawn over the edge and laced at the back; the edge is a rawhide welt, stitched
      bindRim(g, b, [
        { t0: 0, t1: 0.5, color: PAL.rawhide, mat: MAT_LEATHER },
        { t0: 0.5, t1: 1, color: PAL.rawhide, mat: MAT_LEATHER },
      ], 0.0036);
      rimStitches(g, b, 0, 1, 34, PAL.linenShade, 0.018, 0.008);
      boss(
        g,
        b,
        [
          [0, 0],
          [0.062, 0],
          [0.062, 0.004],
          [0.05, 0.007],
          [0.046, 0.014],
          [0.036, 0.038],
          [0.02, 0.056],
          [0.012, 0.062],
          [0.013, 0.07],
          [0.007, 0.076],
          [0, 0.077],
        ],
        16,
        PAL.bronze,
        PAL.bronzeBright,
        PAL.bronzeDark,
        MAT_BRONZE,
        0.002
      );
      studRing(g, b, 6, 0.055, 0.0048, PAL.bronzeBright, PAL.bronzeBright, MAT_BRONZE, 0.2, 0.005);
      studRing(g, b, 8, 0.122, 0.0135, PAL.bronze, PAL.bronzeBright, MAT_BRONZE, TAU / 16, 0.002, 0.011);
      studRing(g, b, 16, 0.186, 0.0085, PAL.bronze, PAL.bronzeBright, MAT_BRONZE, 0, 0.002, 0.007);
      // back: a single batten, the grip, and the long strap that slings it behind the shoulder
      backBatten(g, b, [0, -0.2], [0, -0.06], 0.03, 0.008, PAL.oak, MAT_ORGANIC);
      backBatten(g, b, [0, 0.06], [0, 0.2], 0.03, 0.008, PAL.oak, MAT_ORGANIC);
      gripBar(g, b, 0, 0.046, 0.032);
      slungStrap(g, b, [-0.15, 0.1], [0.15, 0.1], 0.2, 0.03, 0.022, PAL.leatherDark);
    },
  },

  // The broad dished round of the late field army: crimson, a gilded sun about the iron boss and a
  // dog-toothed gold border, its edge in stitched rawhide.
  scutum_late_round: {
    view: SHIELD_VIEW,
    build: (g) => {
      const R = 0.282;
      const b = roundBoard(dishedSurf((r) => 0.56 - Math.sqrt(Math.max(1e-6, 0.56 * 0.56 - r * r)), R + 0.008, 0.045), R, 0.012);
      const CRIM = col(mixHex(PAL.madder, PAL.tyrian, 0.3));
      const CRIM_D = col(mixHex(PAL.madderDark, PAL.tyrianDark, 0.3));
      const CRIM_L = col(PAL.madderBright);
      const GOLD = col(OLD_GOLD);
      const GOLD_D = col(OLD_GOLD_D);
      const GOLD_B = col(OLD_GOLD_B);
      const CREAM = col(PAL.boneBright);
      const WOODC = col(PAL.ash);
      const WOAD = col(PAL.woadDark);
      const sun = (xm: number, ym: number): number => {
        const r = Math.hypot(xm, ym);
        if (r > 0.185) return 0;
        const rays = 12;
        const f = Math.abs((((Math.atan2(ym, xm) / TAU) * rays + 100.5) % 1) - 0.5);
        const half = lerp(0.03, 0.001, clamp((r - 0.108) / 0.068, 0, 1));
        return Math.max(cover(r - 0.112, 0.003), r < 0.18 ? cover(f * ((TAU * r) / rays) - half, 0.0035) : 0);
      };
      boardFace(g, b, {
        nu: 96,
        nv: 28,
        color: PAL.madder,
        paint: (xm, ym, dE) => {
          const r = Math.hypot(xm, ym);
          const th = Math.atan2(ym, xm);
          const c = CRIM.clone()
            .lerp(CRIM_D, vnoise(xm * 7, ym * 7, 5) * 0.5)
            .lerp(CRIM_L, smoothstep(0.6, 0.95, vnoise(xm * 14, ym * 14, 8)) * 0.3);
          // the sun: a gilt disc and twelve flames, shaded on one side, a blue ring where the boss sits
          const s = sun(xm, ym);
          c.lerp(GOLD.clone().lerp(GOLD_D, 0.5 + 0.5 * Math.sin(th * 12 + 1.2)).lerp(GOLD_B, vnoise(xm * 40, ym * 40, 3) * 0.35), s);
          c.lerp(WOAD, cover(Math.abs(r - 0.082) - 0.008, 0.003));
          // a cream line, then the border: gold, its inner edge cut in dog's teeth
          const wav = (vnoise(th * 9 + 40, r * 40, 4) - 0.5) * 0.003;
          c.lerp(CREAM, cover(Math.abs(r - 0.206 + wav) - 0.0042, 0.003) * 0.9);
          const tooth = Math.abs((((th / TAU) * 24 + 100) % 1) - 0.5) * 2;
          c.lerp(GOLD.clone().lerp(GOLD_D, vnoise(xm * 30, ym * 30, 11) * 0.5), cover(0.226 + tooth * 0.016 - r, 0.003));
          return aged(c, xm, ym, dE, { wood: WOODC, boss: 0.075, seed: 8, fade: 0.16 });
        },
        wear: (xm, ym) => {
          const r = Math.hypot(xm, ym);
          const rim = smoothstep(0.235, 0.28, r) * 0.6;
          const scuff = smoothstep(0.7, 0.92, vnoise(xm * 13 + 2, ym * 13, 41)) * 0.5;
          return clamp(rim + scuff + smoothstep(-0.16, -0.27, ym) * 0.3, 0, 0.9) - 0.5 * (1 - smoothstep(0, 0.012, Math.abs(r - 0.072)));
        },
      });
      boardBack(g, b, 40, 10, { base: PAL.ashBright, plankW: 0.06 });
      bindRim(g, b, [
        { t0: 0, t1: 0.25, color: PAL.rawhide, mat: MAT_LEATHER },
        { t0: 0.25, t1: 0.5, color: PAL.rawhide, mat: MAT_LEATHER },
        { t0: 0.5, t1: 0.75, color: PAL.rawhide, mat: MAT_LEATHER },
        { t0: 0.75, t1: 1, color: PAL.rawhide, mat: MAT_LEATHER },
      ], 0.0036);
      rimStitches(g, b, 0, 1, 40, PAL.leatherDark, 0.016, 0.006);
      // the iron boss of the late shops: a steep dome with a button, a broad flange, six rivets
      boss(
        g,
        b,
        [
          [0, 0],
          [0.07, 0],
          [0.07, 0.004],
          [0.054, 0.006],
          [0.05, 0.014],
          [0.046, 0.04],
          [0.034, 0.06],
          [0.016, 0.071],
          [0.008, 0.073],
          [0.009, 0.082],
          [0, 0.085],
        ],
        18,
        PAL.iron,
        PAL.ironBright,
        PAL.ironDark,
        MAT_METAL
      );
      studRing(g, b, 6, 0.062, 0.0058, PAL.ironBright, PAL.steelBright, MAT_METAL, 0.3, 0.004);
      // back: the long iron grip riveted across the boss hole, and the shoulder strap
      backBatten(g, b, [-0.2, 0], [0.2, 0], 0.024, 0.006, PAL.iron, MAT_METAL);
      for (const xm of [-0.18, -0.09, 0.09, 0.18]) g.rivet(onBoard(b, xm, 0, -(b.thick + 0.006)), [0, 0, -1], 0.007, { color: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1 });
      gripBar(g, b, 0, 0.048, 0.03);
      slungStrap(g, b, [-0.17, 0.13], [0.17, 0.13], 0.22, 0.03, 0.024, PAL.leather);
    },
  },

  // A herdsman's buckler from before the city: two thicknesses of ox-hide boiled hard and sewn together
  // with thong, cut by eye, a split oak stave lashed across the face to stiffen it and to hold by.
  buckler_boiled_hide: {
    view: SHIELD_VIEW,
    build: (g) => {
      const R0 = 0.228;
      const Rf = (th: number): number => R0 * (1 + 0.05 * Math.sin(2 * th + 0.7) + 0.032 * Math.sin(3 * th + 2.1) + 0.018 * Math.sin(5 * th + 0.4));
      const b = roundBoard(dishedSurf((r) => 0.05 * Math.pow(r / R0, 2), R0 * 1.06 + 0.006, 0.03), Rf, 0.012);
      const RAW = col(PAL.rawhide);
      const RAW_L = col("#c7ab80");
      const BOILED = col("#6f5236");
      const SCORCH = col("#43301f");
      const inner = (r: number): number => 1 - smoothstep(0.128, 0.138, r);
      boardFace(g, b, {
        nu: 60,
        nv: 26,
        color: PAL.rawhide,
        mat: MAT_LEATHER,
        // the upper hide: a smaller round sewn on over the hand
        relief: (xm, ym) => 0.005 * inner(Math.hypot(xm * 0.94, ym * 1.06)),
        paint: (xm, ym, dE) => {
          const r = Math.hypot(xm, ym);
          // boiling left it mottled: horn-pale where it is thin, brown where the fat stayed, scorched at the edge
          const c = RAW.clone()
            .lerp(BOILED, smoothstep(0.3, 0.75, vnoise(xm * 6 + 4, ym * 6, 3)) * 0.8)
            .lerp(RAW_L, smoothstep(0.55, 0.9, vnoise(xm * 11, ym * 11 + 7, 5)) * 0.6)
            .lerp(SCORCH, (1 - smoothstep(0.0, 0.05, dE)) * 0.55 * (0.5 + 0.5 * vnoise(xm * 18, ym * 18, 8)));
          // the upper hide came off another beast
          c.lerp(BOILED, inner(Math.hypot(xm * 0.94, ym * 1.06)) * 0.4);
          return c.multiplyScalar(1 - 0.12 * smoothstep(0.1, 0.0, r));
        },
        wear: (xm, ym, dE) => {
          const r = Math.hypot(xm * 0.94, ym * 1.06);
          const step = -0.55 * (1 - smoothstep(0, 0.012, Math.abs(r - 0.138)));
          return step + (1 - smoothstep(0, 0.03, dE)) * 0.45 + smoothstep(0.7, 0.92, vnoise(xm * 15, ym * 15, 13)) * 0.45;
        },
      });
      const FLESH = col("#b89c74");
      const FLESH_D = col("#8a6f4c");
      boardBack(g, b, 30, 10, { base: "#b89c74", mat: MAT_LEATHER, paint: (xm, ym) => FLESH.clone().lerp(FLESH_D, vnoise(xm * 9, ym * 9, 4) * 0.6 + 0.4 * Math.exp(-(xm * xm + ym * ym) / 0.01)) });
      // the two hides are whipped together round the edge with a broad thong, and the upper one sewn down
      bindRim(g, b, [
        { t0: 0, t1: 0.34, color: "#6f5236", mat: MAT_LEATHER },
        { t0: 0.34, t1: 0.67, color: "#6f5236", mat: MAT_LEATHER },
        { t0: 0.67, t1: 1, color: "#6f5236", mat: MAT_LEATHER },
      ], 0.003);
      rimStitches(g, b, 0, 1, 26, PAL.bone, 0.026, 0.012, 0.0034);
      for (let k = 0; k < 20; k++) {
        const a0 = (k / 20) * TAU;
        const a1 = a0 + 0.17;
        const rr = 0.118;
        if (Math.abs(Math.sin(a0)) < 0.2 && Math.abs(Math.sin(a1)) < 0.25) continue;
        g.rod(onBoard(b, (Math.cos(a0) * rr) / 0.94, (Math.sin(a0) * rr) / 1.06, 0.0066), onBoard(b, (Math.cos(a1) * rr) / 0.94, (Math.sin(a1) * rr) / 1.06, 0.0066), 0.003, 0.003, { color: g.tone(PAL.bone, 0.05), materialType: MAT_LEATHER, plumMask: 0.15, sides: 4 });
      }
      // the stave: half a split oak pole, flat to the hide, its bark side out, fat over the hand
      const half = (t: number): number => (0.017 + 0.011 * Math.exp(-Math.pow((t - 0.5) / 0.12, 2))) * (0.5 + 0.5 * smoothstep(0, 0.06, Math.min(t, 1 - t)));
      const high = (t: number): number => (0.02 + 0.014 * Math.exp(-Math.pow((t - 0.5) / 0.12, 2))) * (0.3 + 0.7 * smoothstep(0, 0.05, Math.min(t, 1 - t)));
      const SPAN = 0.205;
      const OAK = col(PAL.oak);
      const OAK_L = col(PAL.ashBright);
      const OAK_D = col(PAL.walnut);
      g.patch(
        28,
        6,
        (u, v, out) => {
          const y = v * 2 - 1;
          b.at(lerp(-SPAN, SPAN, u), y * half(u) + 0.006 * Math.sin(u * 9), -(0.005 + high(u) * Math.pow(Math.max(0, 1 - y * y), 0.5)), out);
        },
        {
          color: PAL.oak,
          materialType: MAT_ORGANIC,
          plumMask: 0.2,
          // the grain runs along the stave: streaks, a knot, the ends split pale
          paint: (u, v) => OAK.clone().lerp(OAK_D, vnoise(u * 3, v * 9, 4) * 0.6 + (1 - smoothstep(0, 0.3, Math.min(v, 1 - v) * 2)) * 0.5).lerp(OAK_L, (1 - smoothstep(0, 0.06, Math.min(u, 1 - u))) * 0.7 + smoothstep(0.6, 0.9, vnoise(u * 5 + 2, v * 14, 9)) * 0.35),
          bevel: (_u, v) => 0.15 + 0.5 * Math.pow(Math.max(0, 1 - Math.pow(v * 2 - 1, 2)), 3),
          crease: (_u, v) => -0.55 * (1 - smoothstep(0, 0.25, Math.min(v, 1 - v) * 2)),
        }
      );
      // four lashings of wet rawhide through the hides, each three turns, and a bronze pin through the middle
      for (const xm of [-0.165, -0.085, 0.085, 0.165]) {
        const t = (xm + SPAN) / (2 * SPAN);
        for (let k = -1; k <= 1; k++) {
          const x = xm + k * 0.0085;
          const hw = half(t) + 0.006;
          const yOff = 0.006 * Math.sin(t * 9);
          g.cord([onBoard(b, x, yOff - hw, 0.004), onBoard(b, x + 0.002, yOff - hw * 0.5, 0.007 + high(t) * 0.86), onBoard(b, x + 0.003, yOff, 0.0085 + high(t)), onBoard(b, x + 0.004, yOff + hw * 0.5, 0.007 + high(t) * 0.86), onBoard(b, x + 0.005, yOff + hw, 0.004)], 0.0036, {
            color: g.tone(PAL.bone, 0.05),
            bottomColor: PAL.boneShade,
            materialType: MAT_LEATHER,
            segs: 8,
            sides: 5,
            plumMask: 0.2,
          });
        }
      }
      g.rivet(onBoard(b, 0, 0.004, 0.005 + high(0.5) - 0.002), [0, 0, 1], 0.0105, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.007 });
      // behind: a second half-stave for the fist, held by the same lashings, and a thong to sling it
      const gz = onBoard(b, 0, 0, -(b.thick + 0.03));
      g.cord(
        [
          [-0.1, gz[1], gz[2] + 0.012],
          [0, gz[1], gz[2]],
          [0.1, gz[1], gz[2] + 0.012],
        ],
        0.014,
        { color: PAL.oak, bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, segs: 8, sides: 7, plumMask: 0.2 }
      );
      for (const sx of [-1, 1] as const) {
        for (let k = 0; k < 3; k++) {
          const x = sx * (0.085 + k * 0.008);
          g.ring([x, gz[1], gz[2] + 0.014], [1, 0, 0], 0.017, 0.0036, { color: g.tone(PAL.bone, 0.05), materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 10 });
        }
      }
      slungStrap(g, b, [-0.13, 0.11], [0.13, 0.11], 0.17, 0.03, 0.014, "#6f5236");
    },
  },

  // The long shield of the commune's militia: a teardrop of limewood under gessoed hide, crimson with
  // the gold cross of the Senate, a little iron boss, the rivets of its arm straps showing through.
  medieval_kite_shield: {
    view: SHIELD_VIEW,
    build: (g) => {
      const H = 0.296;
      const W = 0.172;
      const b = kiteBoard(bentSurf(0.34, H + 0.006, 0.03), W, H, 0.014);
      const CRIM = col("#84282a");
      const CRIM_D = col("#571a1c");
      const CRIM_L = col(PAL.madderBright);
      const GOLD = col(OLD_GOLD);
      const GOLD_D = col(OLD_GOLD_D);
      const GOLD_B = col(OLD_GOLD_B);
      const WOODC = col(PAL.ash);
      const GESSO = col(PAL.bone);
      const crossY = 0.105;
      const cross = (xm: number, ym: number): number => Math.max(cover(Math.abs(xm) - 0.027, 0.0035), cover(Math.abs(ym - crossY) - 0.027, 0.0035));
      boardFace(g, b, {
        nu: 30,
        nv: 56,
        color: "#84282a",
        paint: (xm, ym, dE) => {
          const c = CRIM.clone()
            .lerp(CRIM_D, vnoise(xm * 7 + 1, ym * 5, 14) * 0.5 + smoothstep(-0.1, -0.29, ym) * 0.3)
            .lerp(CRIM_L, smoothstep(0.6, 0.95, vnoise(xm * 12, ym * 4, 9)) * 0.35);
          // the cross runs to the edge; its gold is laid in strokes, dark along its lower and left edges
          const m = cross(xm, ym);
          const shade = Math.max(cover(Math.abs(xm + 0.021) - 0.006, 0.003) * (Math.abs(ym - crossY) > 0.027 ? 1 : 0), cover(Math.abs(ym - crossY + 0.021) - 0.006, 0.003) * (Math.abs(xm) > 0.027 ? 1 : 0));
          c.lerp(GOLD.clone().lerp(GOLD_B, vnoise(xm * 9, ym * 30, 3) * 0.6).lerp(GOLD_D, shade * 0.75), m);
          // a narrow gold line inside the rim
          c.lerp(GOLD, cover(Math.abs(dE - 0.022) - 0.0045, 0.003) * 0.85 * smoothstep(-0.27, -0.2, ym));
          // chips to the gesso where blows landed
          c.lerp(GESSO, smoothstep(0.83, 0.9, vnoise(xm * 21 + 3, ym * 17, 31)) * 0.75 * (1 - smoothstep(0.02, 0.09, dE) * 0.6));
          return aged(c, xm, ym, dE, { wood: WOODC, seed: 12, fade: 0.14, chip: 0.02 });
        },
        wear: (xm, ym, dE) => {
          const rim = (1 - smoothstep(0, 0.04, dE)) * 0.6;
          const point = smoothstep(-0.2, -0.29, ym) * 0.4;
          const scuff = smoothstep(0.72, 0.92, vnoise(xm * 12 + 9, ym * 8, 33)) * 0.45;
          return clamp(rim + point + scuff, 0, 0.9);
        },
      });
      boardBack(g, b, 14, 26, { base: PAL.ashBright, plankW: 0.056 });
      bindRim(g, b, [
        { t0: 0, t1: 0.3, color: PAL.rawhide, mat: MAT_LEATHER },
        { t0: 0.3, t1: 0.5, color: PAL.rawhide, mat: MAT_LEATHER },
        { t0: 0.5, t1: 0.7, color: PAL.rawhide, mat: MAT_LEATHER },
        { t0: 0.7, t1: 1, color: PAL.rawhide, mat: MAT_LEATHER },
      ], 0.0036);
      rimNails(g, b, 0.02, 0.98, 34, 0.004, 0.0046, PAL.ironBright, MAT_METAL);
      // the boss: small, more ornament than guard by now
      boss(
        g,
        b,
        [
          [0, 0],
          [0.04, 0],
          [0.04, 0.004],
          [0.03, 0.006],
          [0.027, 0.02],
          [0.016, 0.032],
          [0, 0.036],
        ],
        14,
        PAL.iron,
        PAL.ironBright,
        PAL.ironDark,
        MAT_METAL
      );
      g.lathe(
        [
          [0, 0],
          [0.04, 0],
          [0.04, 0.004],
          [0.03, 0.006],
          [0.027, 0.02],
          [0.016, 0.032],
          [0, 0.036],
        ],
        14,
        { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: onBoard(b, 0, crossY, 0), rot: aimY([0, 0, 1]), plumMask: 0.15, bevelBoost: 1.2, bottomCreaseAO: 0.55 }
      );
      // rivets of the enarmes and the guige, clenched over roves on the face
      const rivetsAt: [number, number][] = [
        [-0.085, 0.175],
        [0.085, 0.175],
        [-0.075, 0.03],
        [-0.03, 0.03],
        [0.04, 0.03],
        [0.085, 0.03],
        [-0.04, -0.07],
        [0.04, -0.07],
      ];
      for (const [xm, ym] of rivetsAt) g.rivet(onBoard(b, xm, ym, 0.0005), b.normal(xm, ym), 0.0068, { color: PAL.ironBright, topColor: PAL.steelBright, materialType: MAT_METAL, plumMask: 0.1 });
      // back: a quilted pad for the forearm, two arm straps, and the guige with its buckle
      g.patch(
        8,
        8,
        (u, v, out) => {
          const [mx, my] = squircle(u * 2 - 1, v * 2 - 1, 4);
          const puff = 0.012 * Math.pow(Math.max(0, 1 - Math.max(Math.abs(mx), Math.abs(my))), 0.4) * (0.75 + 0.25 * Math.cos(mx * 6) * Math.cos(my * 6));
          b.at(mx * 0.07, -0.02 + my * 0.085, b.thick + 0.003 + puff, out);
        },
        { color: PAL.linenShade, bottomColor: PAL.linenDark, materialType: MAT_TEXTILE, flip: true, plumMask: 0.15, edgeBevel: 0.3 }
      );
      for (const ym of [0.03, -0.07]) {
        const loop: V3[] = [];
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          loop.push(onBoard(b, lerp(-0.075, 0.075, t), ym, -(b.thick + 0.004 + 0.05 * Math.sin(Math.PI * t))));
        }
        g.ribbon(loop, (t) => [Math.cos(Math.PI * t) * 0.9, 0, -Math.sin(Math.PI * t) - 0.1], 0.028, 0.005, { color: g.tone(PAL.leather, 0.04), materialType: MAT_LEATHER, plumMask: 0.3, samples: 20 });
      }
      slungStrap(g, b, [-0.085, 0.175], [0.085, 0.175], 0.2, 0.035, 0.022, PAL.leatherDark);
      g.buckle(onBoard(b, 0.06, 0.07, -(b.thick + 0.034)), [0, 0, -1], [0.5, -0.86, 0], 0.03, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.15 });
    },
  },

  // The eagle of a legion, the head of its staff: gilded, wings raised, Jupiter's bolt in its claws, a
  // wreath about a silver disc under its perch and a second disc below.
  aquila_standard: {
    view: { yaw: 0.32, pitch: 0.1 },
    build: (g) => {
      const GILT = col(OLD_GOLD);
      const GILT_B = col(OLD_GOLD_B);
      const GILT_D = col(OLD_GOLD_D);
      const gold = { materialType: MAT_BRONZE, plumMask: 0.12 } as const;
      // the staff, and the iron shoe where this length of it ends
      g.lathe(shaftProfile(0, 0.252, 0.0145, 3, 8), 8, { color: PAL.oak, topColor: PAL.ash, bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, plumMask: 0.2 });
      g.lathe(
        [
          [0, 0],
          [0.019, 0],
          [0.02, 0.012],
          [0.017, 0.016],
        ],
        8,
        { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.2, bevelBoost: 1.2 }
      );
      phalera(g, 0.066, 0.046, 0.013, PAL.tin, PAL.tinBright, MAT_METAL);
      // the wreathed disc: laurel in pairs up both sides from a tie at the foot, a silver face within
      const wy = 0.18;
      phalera(g, wy, 0.037, 0.013, PAL.tin, PAL.tinBright, MAT_METAL);
      for (const side of [-1, 1] as const) {
        for (let k = 0; k < 8; k++) {
          const a = -Math.PI / 2 + side * (0.22 + (k / 8) * (Math.PI - 0.34));
          const root: V3 = [Math.cos(a) * 0.05, wy + Math.sin(a) * 0.05, 0.018];
          const tan: V3 = [-Math.sin(a) * side, Math.cos(a) * side, 0];
          const out: V3 = [Math.cos(a), Math.sin(a), 0];
          for (const lean of [-0.55, 0.75]) {
            leaf(g, root, [tan[0] + out[0] * lean, tan[1] + out[1] * lean, 0.12], [0, 0, 1], 0.036, 0.017, g.tone(OLD_GOLD, 0.05), { tip: OLD_GOLD_B, mat: MAT_BRONZE, curl: 0.1, thick: 0.004 });
          }
        }
      }
      g.blob([0, wy - 0.052, 0.02], [0.011, 0.008, 0.008], { color: OLD_GOLD, topColor: OLD_GOLD_B, ...gold, segs: 8 });
      // the perch: a turned capital on the staff head
      g.lathe(
        [
          [0, 0.246],
          [0.019, 0.246],
          [0.022, 0.254],
          [0.017, 0.258],
          [0.026, 0.266],
          [0.036, 0.269],
          [0.037, 0.276],
          [0.03, 0.279],
          [0, 0.279],
        ],
        12,
        { color: OLD_GOLD, topColor: OLD_GOLD_B, bottomColor: OLD_GOLD_D, ...gold, bevelBoost: 1.3, bottomCreaseAO: 0.4 }
      );
      // the thunderbolt: a grip, a twisted bundle tapering either way, a barbed dart above and below each end
      const by = 0.293;
      g.blob([0, by, 0], [0.017, 0.0155, 0.0155], { color: OLD_GOLD, topColor: OLD_GOLD_B, ...gold, segs: 10 });
      for (const sx of [-1, 1] as const) {
        turned(
          g,
          [
            [0.0125, 0.01],
            [0.018, 0.04],
            [0.0145, 0.074],
            [0.008, 0.098],
            [0, 0.116],
          ],
          {
            color: g.tone(OLD_GOLD, 0.03),
            ...gold,
            segs: 12,
            rows: 14,
            wobble: 0,
            pos: [0, by, 0],
            rot: aimY([sx, 0, 0]),
            relief: (v, th) => 0.003 * Math.sin(th * 4 + v * 9) * (1 - v),
            paint: (v, th) => GILT.clone().lerp(GILT_B, clamp(0.5 + 0.5 * Math.sin(th * 4 + v * 9), 0, 1) * 0.6).lerp(GILT_D, clamp(0.5 - 0.5 * Math.sin(th * 4 + v * 9), 0, 1) * 0.5),
            crease: (v, th) => -0.5 * clamp(-Math.sin(th * 4 + v * 9), 0, 1),
          }
        );
        g.ring([sx * 0.012, by, 0], [1, 0, 0], 0.0145, 0.0036, { color: OLD_GOLD_B, ...gold, sides: 5, segs: 10 });
        for (const sy of [-1, 1] as const) {
          leaf(g, [sx * 0.03, by + sy * 0.006, 0.004], [sx * 0.86, sy * 0.5, 0.05], [0, 0, 1], 0.066, 0.015, g.tone(OLD_GOLD, 0.04), { tip: OLD_GOLD_B, mat: MAT_BRONZE, curl: 0, thick: 0.005 });
        }
      }
      // the bird. Body: a deep breast laid over with rows of feathers
      const bodyC: V3 = [0, 0.378, -0.004];
      orb(g, bodyC, [0.05, 0.07, 0.05], {
        color: OLD_GOLD,
        ...gold,
        nu: 30,
        nv: 18,
        bump: (th, ph) => {
          const row = Math.floor(ph * 9);
          const fy = ph * 9 - row;
          const fx = (((th / TAU) * 10 + (row % 2) * 0.5) % 1 + 1) % 1;
          return 0.07 * (1 - fy) * Math.pow(Math.sin(Math.PI * fx), 0.6) * Math.sin(Math.PI * clamp(ph, 0, 1));
        },
        paint: (th, ph) => {
          const row = Math.floor(ph * 9);
          const fy = ph * 9 - row;
          const fx = (((th / TAU) * 10 + (row % 2) * 0.5) % 1 + 1) % 1;
          return GILT.clone()
            .lerp(GILT_B, (1 - fy) * Math.sin(Math.PI * fx) * 0.7)
            .lerp(GILT_D, smoothstep(0.55, 1, fy) * 0.55 + (1 - Math.sin(Math.PI * fx)) * 0.3);
        },
        crease: (_th, ph) => -0.5 * smoothstep(0.6, 1, ph * 9 - Math.floor(ph * 9)),
      });
      // legs feathered to the foot, the toes shut round the bolt
      for (const sx of [-1, 1] as const) {
        g.cord(
          [
            [sx * 0.026, 0.335, 0.004],
            [sx * 0.025, 0.318, 0.006],
            [sx * 0.022, by + 0.014, 0.004],
          ],
          (t) => lerp(0.017, 0.008, t),
          { color: g.tone(OLD_GOLD, 0.03), topColor: OLD_GOLD_B, ...gold, segs: 5, sides: 7 }
        );
        for (const dx of [-0.007, 0, 0.007]) {
          g.ring([sx * 0.022 + dx, by, 0.001], [1, 0, 0], 0.0172, 0.0034, { color: OLD_GOLD_B, ...gold, sides: 4, segs: 9 });
        }
      }
      // neck and head: the head turned to its own right, the heavy brow, the hooked beak
      g.cord(
        [
          [0, 0.425, 0],
          [0.004, 0.446, 0.006],
          [0.012, 0.464, 0.01],
        ],
        (t) => lerp(0.034, 0.025, t),
        { color: OLD_GOLD, topColor: OLD_GOLD_B, bottomColor: OLD_GOLD_D, ...gold, segs: 5, sides: 9 }
      );
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU;
        leaf(g, [Math.cos(a) * 0.026, 0.45, 0.004 + Math.sin(a) * 0.026], [Math.cos(a) * 0.5, -1, Math.sin(a) * 0.5], [Math.cos(a), 0.3, Math.sin(a)], 0.034, 0.018, g.tone(OLD_GOLD, 0.05), { tip: OLD_GOLD_B, mat: MAT_BRONZE, curl: -0.1, thick: 0.004 });
      }
      const headC: V3 = [0.018, 0.474, 0.012];
      orb(g, headC, [0.031, 0.026, 0.026], {
        color: OLD_GOLD,
        ...gold,
        nu: 14,
        nv: 9,
        paint: (_th, ph) => GILT.clone().lerp(GILT_B, smoothstep(0.5, 1, ph) * 0.6).lerp(GILT_D, (1 - smoothstep(0, 0.4, ph)) * 0.4),
      });
      g.blade({
        color: OLD_GOLD_B,
        ...gold,
        segs: 7,
        section: "diamond",
        frame: (t) => {
          const a = -0.1 - t * 1.25;
          return { c: [headC[0] + 0.024 + 0.034 * Math.sin(t * 1.4), headC[1] - 0.002 - 0.02 * t * t, headC[2]], w: [-Math.sin(a), Math.cos(a), 0], th: [0, 0, 1] };
        },
        halfWidth: (t) => lerp(0.0125, 0.0015, Math.pow(t, 1.3)),
        halfThick: (t) => lerp(0.0105, 0.0015, t),
        edgeBevel: 0.6,
        paint: (t) => GILT_B.clone().lerp(GILT_D, smoothstep(0.55, 1, t) * 0.6),
      });
      for (const sz of [-1, 1] as const) {
        g.rivet([headC[0] + 0.012, headC[1] + 0.004, headC[2] + sz * 0.0235], [0.15, 0.1, sz], 0.0052, { color: PAL.blackened, materialType: MAT_METAL, plumMask: 0.1, height: 0.003 });
        g.cord(
          [
            [headC[0] - 0.004, headC[1] + 0.011, headC[2] + sz * 0.022],
            [headC[0] + 0.012, headC[1] + 0.0125, headC[2] + sz * 0.0245],
            [headC[0] + 0.025, headC[1] + 0.006, headC[2] + sz * 0.017],
          ],
          0.0038,
          { color: OLD_GOLD_B, ...gold, segs: 5, sides: 4 }
        );
      }
      // wings raised: the arm, then three rows of feathers fanned from it, the long ones standing
      for (const s of [-1, 1] as const) {
        const S: V3 = [s * 0.036, 0.425, -0.016];
        const Wr: V3 = [s * 0.098, 0.488, -0.026];
        g.cord([S, [s * 0.07, 0.468, -0.02], Wr, [s * 0.108, 0.52, -0.03]], (t) => lerp(0.017, 0.007, t), { color: g.tone(OLD_GOLD, 0.03), topColor: OLD_GOLD_B, bottomColor: OLD_GOLD_D, ...gold, segs: 9, sides: 7 });
        const rows: readonly { n: number; a0: number; a1: number; l0: number; l1: number; w: number; z: number; tone: string }[] = [
          { n: 9, a0: -1.0, a1: 1.5, l0: 0.07, l1: 0.118, w: 0.03, z: -0.012, tone: OLD_GOLD },
          { n: 7, a0: -0.75, a1: 1.3, l0: 0.046, l1: 0.066, w: 0.026, z: -0.002, tone: mixHex(OLD_GOLD, OLD_GOLD_B, 0.35) },
          { n: 6, a0: -0.5, a1: 1.15, l0: 0.028, l1: 0.036, w: 0.021, z: 0.006, tone: OLD_GOLD_B },
        ];
        for (const r of rows) {
          for (let i = 0; i < r.n; i++) {
            const f = i / (r.n - 1);
            const k = Math.min(1, f * 1.25);
            const root: V3 = [lerp(S[0], Wr[0], k) + s * 0.004, lerp(S[1], Wr[1], k) + (f > 0.8 ? (f - 0.8) * 0.11 : 0), lerp(S[2], Wr[2], k) + r.z];
            const a = lerp(r.a0, r.a1, Math.pow(f, 0.85));
            leaf(g, root, [s * Math.cos(a), Math.sin(a), -0.08], [0, 0, 1], lerp(r.l0, r.l1, f), r.w, g.tone(r.tone, 0.045), { tip: OLD_GOLD_B, mat: MAT_BRONZE, curl: 0.05, thick: 0.0048 });
          }
        }
      }
      // the tail, fanned down behind the bolt
      for (let i = 0; i < 5; i++) {
        const f = i / 4 - 0.5;
        leaf(g, [f * 0.03, 0.332, -0.036], [f * 0.75, -1, -0.32], [0, 0.3, 1], 0.078, 0.027, g.tone(OLD_GOLD, 0.045), { tip: OLD_GOLD_D, mat: MAT_BRONZE, curl: 0.06, thick: 0.005 });
      }
    },
  },

  // The flag of a detachment: a square of madder cloth hung from a crossbar under a spearhead, its legion's
  // numeral in a gilt wreath, a gold fringe, and a weighted strap from each end of the bar.
  vexillum_banner: {
    view: { yaw: 0.3, pitch: 0.1 },
    build: (g) => {
      const barY = 0.462;
      const barZ = 0.017;
      // the staff and its spearhead
      g.lathe(shaftProfile(0, 0.516, 0.013, 5, 10), 8, { color: PAL.ash, topColor: PAL.ashBright, bottomColor: PAL.oak, materialType: MAT_ORGANIC, plumMask: 0.2 });
      g.lathe(
        [
          [0, 0.5],
          [0.0165, 0.5],
          [0.0175, 0.508],
          [0.015, 0.512],
          [0.0135, 0.536],
          [0.0085, 0.548],
          [0, 0.55],
        ],
        8,
        { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.15, bevelBoost: 1.2 }
      );
      g.blade({
        color: PAL.steel,
        materialType: MAT_METAL,
        segs: 10,
        section: "midrib",
        frame: (t) => ({ c: [0, 0.542 + 0.078 * t, 0], w: [1, 0, 0], th: [0, 0, 1] }),
        halfWidth: (t) => Math.max(0.0012, 0.021 * Math.pow(Math.sin(Math.PI * clamp(t * 0.86 + 0.14, 0, 1)), 0.75)),
        halfThick: (t) => lerp(0.0068, 0.0014, t),
        plumMask: 0.12,
        edgeBevel: 0.9,
        bevelAlong: (t) => 0.25 * t,
        creaseAlong: (t) => -0.4 * (1 - smoothstep(0, 0.2, t)),
      });
      // the crossbar, lashed to the staff and slung from its head by a cord
      g.lathe(shaftProfile(-0.172, 0.172, 0.0105, 7, 8), 8, { color: PAL.oak, topColor: PAL.ash, materialType: MAT_ORGANIC, pos: [0, barY, barZ], rot: aimY([1, 0, 0]), plumMask: 0.2 });
      for (const sx of [-1, 1] as const) {
        g.lathe(
          [
            [0, 0],
            [0.013, 0],
            [0.0135, 0.012],
            [0.011, 0.015],
            [0.0145, 0.022],
            [0.012, 0.03],
            [0, 0.033],
          ],
          8,
          { color: OLD_GOLD, topColor: OLD_GOLD_B, bottomColor: OLD_GOLD_D, materialType: MAT_BRONZE, pos: [sx * 0.166, barY, barZ], rot: aimY([sx, 0, 0]), plumMask: 0.12, bevelBoost: 1.3 }
        );
        g.cord(
          [
            [0, 0.506, 0.012],
            [sx * 0.07, 0.492, 0.02],
            [sx * 0.15, barY + 0.012, barZ],
          ],
          0.0032,
          { color: g.tone(PAL.hempDark, 0.04), materialType: MAT_HAIR, segs: 8, sides: 4, plumMask: 0.2 }
        );
      }
      for (const lean of [-1, 1] as const) {
        g.ring([0, barY, barZ * 0.5], [1, lean, 0.2], 0.022, 0.0036, { color: g.tone(PAL.hemp, 0.04), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 12 });
      }
      // the cloth: wool, heavy enough to hang in slow folds
      const top = barY - 0.006;
      const bot = 0.196;
      const halfW = 0.14;
      const MADDER = col(PAL.madder);
      const MADDER_D = col(PAL.madderDark);
      const MADDER_B = col(PAL.madderBright);
      const GOLD = col(OLD_GOLD);
      const GOLD_D = col(OLD_GOLD_D);
      const GOLD_B = col(OLD_GOLD_B);
      const fold = (u: number, v: number): number => (0.012 * Math.sin(u * Math.PI * 3.2 + 0.5) + 0.006 * Math.sin(u * Math.PI * 7 + 2)) * Math.pow(1 - v, 0.8) + 0.012 * Math.sin(Math.PI * u) * (1 - v);
      const cy = (top + bot) / 2 - 0.004;
      g.patch(
        42,
        34,
        (u, v, out) => out.set(lerp(-halfW, halfW, u) * (1 - 0.03 * (1 - v) * Math.abs(u - 0.5)), lerp(bot, top, v) + 0.004 * Math.sin(u * Math.PI * 3.2 + 0.5) * (1 - v), barZ + 0.0135 + fold(u, v)),
        {
          color: PAL.madder,
          materialType: MAT_TEXTILE,
          thickness: 0.0045,
          innerColor: PAL.madderDark,
          plumMask: 0.3,
          brushStrength: 0.8,
          edgeBevel: 0.4,
          edgeWidth: 0.02,
          paint: (u, v, p) => {
            const xm = (u - 0.5) * 2 * halfW;
            const ym = lerp(bot, top, v) - cy;
            // lighter on the crown of each fold, sun-bleached toward the top
            const c = MADDER.clone()
              .lerp(MADDER_D, clamp(0.45 - fold(u, v) * 26, 0, 0.8) * 0.6 + vnoise(xm * 9, ym * 9, 3) * 0.2)
              .lerp(MADDER_B, clamp(fold(u, v) * 30, 0, 0.5) + smoothstep(0.7, 1, v) * 0.2);
            // a woven gold border all round, the numeral of the tenth in a wreath
            const edge = Math.min(halfW - Math.abs(xm), lerp(bot, top, v) - bot, top - lerp(bot, top, v) + 0.03);
            const gold = GOLD.clone().lerp(GOLD_D, vnoise(p.x * 60, p.y * 60, 7) * 0.5).lerp(GOLD_B, clamp(fold(u, v) * 30, 0, 0.4));
            c.lerp(gold, cover(Math.abs(edge - 0.02) - 0.0075, 0.003));
            const r = Math.hypot(xm, ym);
            const ang = Math.atan2(ym, xm);
            c.lerp(gold, cover(Math.abs(r - 0.083) - (0.0055 + 0.0095 * Math.pow(Math.abs(Math.sin(ang * 9)), 1.5)), 0.003));
            const x1 = sdSeg(xm, ym, -0.03, -0.042, 0.03, 0.042).d;
            const x2 = sdSeg(xm, ym, 0.03, -0.042, -0.03, 0.042).d;
            c.lerp(gold, cover(Math.min(x1, x2) - 0.0085, 0.003));
            return c;
          },
          crease: (u, v) => clamp(-0.3 + fold(u, v) * 22, -0.5, 0.3) + (1 - smoothstep(0, 0.05, v)) * 0.3,
        }
      );
      // the sleeve sewn round the bar
      g.cord(
        [
          [-halfW, barY, barZ],
          [0, barY, barZ],
          [halfW, barY, barZ],
        ],
        0.0152,
        { color: PAL.madder, topColor: PAL.madderBright, bottomColor: PAL.madderDark, materialType: MAT_TEXTILE, segs: 8, sides: 8, plumMask: 0.3 }
      );
      for (let k = 0; k < 9; k++) g.slab(0.004, 0.012, 0.004, { color: PAL.linen, materialType: MAT_HAIR, pos: [lerp(-halfW + 0.015, halfW - 0.015, k / 8), barY - 0.016, barZ + 0.012], rot: [0, 0, 0.5], plumMask: 0.1 });
      // the fringe: twisted gold thread, each tassel its own length
      const N = 26;
      for (let k = 0; k < N; k++) {
        const u = (k + 0.5) / N;
        const x = lerp(-halfW, halfW, u) * (1 - 0.03 * Math.abs(u - 0.5));
        const z = barZ + 0.0115 + fold(u, 0);
        const y = bot + 0.004 * Math.sin(u * Math.PI * 3.2 + 0.5);
        const len = 0.036 + g.rnd() * 0.01;
        g.cord(
          [
            [x, y + 0.004, z],
            [x + (g.rnd() - 0.5) * 0.004, y - len * 0.5, z + 0.002],
            [x + (g.rnd() - 0.5) * 0.008, y - len, z + (g.rnd() - 0.5) * 0.006],
          ],
          (t) => lerp(0.0046, 0.0034, t),
          { color: g.tone(OLD_GOLD, 0.06), topColor: OLD_GOLD_B, bottomColor: OLD_GOLD_D, materialType: MAT_HAIR, segs: 3, sides: 4, plumMask: 0.15 }
        );
      }
      // a strap from each end of the bar, a bronze ivy leaf to weight it
      for (const sx of [-1, 1] as const) {
        const x = sx * 0.158;
        g.ribbon(
          [
            [x, barY + 0.012, barZ + 0.004],
            [x, barY, barZ + 0.014],
            [x + sx * 0.004, 0.38, barZ + 0.018],
            [x + sx * 0.007, 0.3, barZ + 0.014],
          ],
          [0, 0, 1],
          0.02,
          0.004,
          { color: g.tone(PAL.madderDark, 0.03), materialType: MAT_LEATHER, plumMask: 0.3, samples: 14 }
        );
        g.ring([x + sx * 0.007, 0.293, barZ + 0.016], [0, 0, 1], 0.008, 0.0026, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
        leaf(g, [x + sx * 0.007, 0.286, barZ + 0.016], [sx * 0.05, -1, 0], [0, 0, 1], 0.05, 0.034, g.tone(PAL.brass, 0.03), { tip: PAL.brassBright, mat: MAT_BRONZE, curl: 0.04, thick: 0.006 });
      }
    },
  },

  // The great horn that carries orders down the line: a tube of sheet brass in jointed lengths, bent in a
  // hoop round the player's body, braced across with a turned oak bar that rests on his shoulder.
  cornu_horn: {
    view: { yaw: 0.3, pitch: 0.1 },
    build: (g) => {
      const R = 0.228;
      const C: V3 = [-0.012, R + 0.014, 0];
      const at = (deg: number, z = 0): THREE.Vector3 => new THREE.Vector3(C[0] + Math.cos((deg * Math.PI) / 180) * R, C[1] + Math.sin((deg * Math.PI) / 180) * R, z);
      // the mouthpiece hooks in toward the lips; the hoop runs down, round and over; the bell looks ahead
      const ctrl: THREE.Vector3[] = [new THREE.Vector3(C[0] + 0.118, C[1] + 0.082, 0.004), new THREE.Vector3(C[0] + 0.172, C[1] + 0.074, 0.002), new THREE.Vector3(C[0] + 0.214, C[1] + 0.04, 0)];
      for (let d = 0; d >= -270; d -= 15) ctrl.push(at(d, d < -200 ? ((-200 - d) / 70) * 0.012 : 0));
      ctrl.push(new THREE.Vector3(C[0] + 0.062, C[1] + R + 0.006, 0.022), new THREE.Vector3(C[0] + 0.12, C[1] + R + 0.016, 0.04));
      const curve = new THREE.CatmullRomCurve3(ctrl, false, "centripetal");
      const radius = (s: number): number => lerp(0.0078, 0.0215, Math.pow(s, 1.25));
      const BRASS = [HORN, toneHex(HORN, 0.03, 0.005), toneHex(HORN, -0.035, -0.006), mixHex(HORN, PAL.bronze, 0.4), toneHex(HORN, 0.015), mixHex(HORN, PAL.bronze, 0.25)];
      const joints = [0, 0.085, 0.27, 0.45, 0.63, 0.81, 1];
      const P = new THREE.Vector3();
      const T = new THREE.Vector3();
      for (let k = 0; k < joints.length - 1; k++) {
        const s0 = joints[k];
        const s1 = joints[k + 1];
        const pts: V3[] = [];
        const n = k === 0 ? 5 : 11;
        for (let i = 0; i <= n; i++) {
          curve.getPointAt(lerp(s0, s1, i / n), P);
          pts.push([P.x, P.y, P.z]);
        }
        g.cord(pts, (t) => radius(lerp(s0, s1, t)), { color: BRASS[k], topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: n * 2, sides: 9, plumMask: 0.15, bevelBoost: 1.1 });
        // a ferrule over each joint, a moulding either side of it
        if (k > 0) {
          curve.getPointAt(s0, P);
          curve.getTangentAt(s0, T);
          const r = radius(s0);
          g.lathe(
            [
              [r + 0.001, -0.012],
              [r + 0.004, -0.01],
              [r + 0.0025, -0.006],
              [r + 0.0055, 0],
              [r + 0.0025, 0.006],
              [r + 0.004, 0.01],
              [r + 0.001, 0.012],
            ],
            10,
            { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [P.x, P.y, P.z], rot: aimY([T.x, T.y, T.z]), plumMask: 0.12, bevelBoost: 1.4 }
          );
        }
      }
      // the bell: flared, its lip rolled over a wire, a band chased round the throat
      curve.getPointAt(1, P);
      curve.getTangentAt(1, T);
      const BR = col(HORN);
      const BR_B = col(PAL.bronzeBright);
      const BR_D = col(PAL.bronzeDark);
      turned(
        g,
        [
          [0.0215, -0.004],
          [0.024, 0.026],
          [0.032, 0.054],
          [0.05, 0.08],
          [0.078, 0.098],
          [0.09, 0.103],
        ],
        {
          color: HORN,
          materialType: MAT_BRONZE,
          segs: 24,
          rows: 20,
          wobble: 0,
          thickness: 0.004,
          innerColor: toneHex(PAL.bronzeDark, -0.04),
          pos: [P.x, P.y, P.z],
          rot: aimY([T.x, T.y, T.z]),
          plumMask: 0.15,
          paint: (v) => BR.clone().lerp(BR_B, smoothstep(0.55, 1, v) * 0.5).lerp(BR_D, (1 - smoothstep(0, 0.12, Math.abs(v - 0.3))) * 0.5),
          crease: (v) => -0.5 * (1 - smoothstep(0, 0.05, Math.abs(v - 0.3))),
        }
      );
      g.ring([P.x + T.x * 0.103, P.y + T.y * 0.103, P.z + T.z * 0.103], [T.x, T.y, T.z], 0.09, 0.0048, { color: PAL.bronzeBright, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.12, sides: 6, segs: 24, bevelBoost: 1.3 });
      for (const h of [0.022, 0.034]) g.ring([P.x + T.x * h, P.y + T.y * h, P.z + T.z * h], [T.x, T.y, T.z], 0.0245 + (h - 0.022) * 0.22, 0.003, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.12, sides: 5, segs: 14 });
      // the mouthpiece: a cup cast in bronze, pushed onto the lead pipe
      curve.getPointAt(0, P);
      curve.getTangentAt(0, T);
      g.lathe(
        [
          [0, 0.03],
          [0.0105, 0.034],
          [0.0145, 0.03],
          [0.0135, 0.022],
          [0.0085, 0.013],
          [0.009, 0],
          [0.0105, -0.01],
          [0.0085, -0.014],
        ],
        10,
        { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [P.x, P.y, P.z], rot: aimY([-T.x, -T.y, -T.z]), plumMask: 0.12, bevelBoost: 1.4 }
      );
      // the brace: turned oak, a baluster in the middle for the shoulder, a bronze socket and a
      // cord whipping where each end is tied to the tube
      const A = at(118, 0.004);
      const B = at(-62, 0);
      const dir: V3 = [B.x - A.x, B.y - A.y, B.z - A.z];
      const len = Math.hypot(dir[0], dir[1], dir[2]);
      const ux: V3 = [dir[0] / len, dir[1] / len, dir[2] / len];
      const OAK = col(PAL.oak);
      const OAK_L = col(PAL.ash);
      const OAK_D = col(PAL.oakDark);
      turned(
        g,
        [
          [0.0105, 0.012],
          [0.011, len * 0.3],
          [0.0095, len * 0.36],
          [0.016, len * 0.4],
          [0.012, len * 0.44],
          [0.021, len * 0.5],
          [0.012, len * 0.56],
          [0.016, len * 0.6],
          [0.0095, len * 0.64],
          [0.011, len * 0.7],
          [0.0105, len - 0.012],
        ],
        {
          color: PAL.oak,
          materialType: MAT_ORGANIC,
          segs: 12,
          rows: 44,
          wobble: 0.01,
          pos: [A.x, A.y, A.z + 0.001],
          rot: aimY(ux),
          plumMask: 0.2,
          paint: (v, th) => OAK.clone().lerp(OAK_L, smoothstep(0.42, 0.58, 1 - Math.abs(v - 0.5) * 4) * 0.5 + 0.2 * Math.max(0, Math.cos(th))).lerp(OAK_D, vnoise(v * 30, Math.cos(th) * 2, 3) * 0.4),
        }
      );
      for (const [q, sgn] of [
        [A, 1],
        [B, -1],
      ] as const) {
        const p: V3 = [q.x + ux[0] * sgn * 0.012, q.y + ux[1] * sgn * 0.012, q.z + ux[2] * sgn * 0.012];
        g.lathe(
          [
            [0.0125, 0],
            [0.0145, 0.004],
            [0.0135, 0.03],
            [0.016, 0.034],
            [0.0125, 0.04],
          ],
          10,
          { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: p, rot: aimY([ux[0] * sgn, ux[1] * sgn, ux[2] * sgn]), plumMask: 0.12, bevelBoost: 1.3 }
        );
        // the whipping: turns of waxed cord round tube and socket
        const tang: V3 = [-ux[1], ux[0], 0];
        for (let k = -2; k <= 2; k++) {
          g.ring([q.x + tang[0] * k * 0.0062, q.y + tang[1] * k * 0.0062, q.z], tang, 0.0205, 0.0034, { color: g.tone(PAL.hempDark, 0.05), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 12 });
        }
      }
    },
  },
};

// the palette of things in this file that neither kit palette names
void ITEM_PAL;
