// The five helmets, in neck-bone space: the head is an upright cylinder of radius 0.138 centred at
// y = HEAD_CENTER_Y, its face toward +Z. A helmet is a bowl standing 12 mm off the skull on its lining,
// with everything a real one has: brow band, hinged cheek guards tied under the chin, a neck guard,
// rivets, and a crest built strand by strand. The wearer's head is swapped for the bare-crowned one
// (see `setWornGear`), so no hair comes through the bowl.
import * as THREE from "three";
import type { HelmetId } from "@/components/rome-hud/combatCatalog";
import { BoneGeometryBuilder, HEAD_CENTER_Y } from "../romanCharacterRig";
import {
  clamp,
  col,
  finishGeometry,
  GearSculptor,
  lerp,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_TEXTILE,
  MAT_WOOD_Z,
  PAL,
  smoothstep,
  toneHex,
  vnoise,
  type V3,
} from "./gearKit";

const HC = HEAD_CENTER_Y;
const HEAD_R = 0.138;

interface Dome {
  /** outer radius of the bowl wall */
  R: number;
  /** height where the wall turns into the crown */
  y0: number;
  /** height of the crown above y0 */
  H: number;
  /** superellipse exponent: 2 a round crown, more a flatter top with a quicker shoulder */
  n: number;
}

function domeR(d: Dome, y: number): number {
  if (y <= d.y0) return d.R;
  const k = Math.min(1, (y - d.y0) / d.H);
  return d.R * Math.pow(Math.max(0, 1 - Math.pow(k, d.n)), 1 / d.n);
}

/** point on a ring round the head: theta 0 is the face (+Z), +theta turns to the wearer's left (+X) */
function ring(theta: number, r: number, y: number): V3 {
  return [r * Math.sin(theta), y, r * Math.cos(theta)];
}

function wrapPi(a: number): number {
  let x = a % (Math.PI * 2);
  if (x > Math.PI) x -= Math.PI * 2;
  if (x < -Math.PI) x += Math.PI * 2;
  return x;
}

interface BowlSpec {
  dome: Dome;
  /** lower edge of the bowl at each angle */
  rimY: (theta: number) => number;
  /** embossing: metres added to the radius */
  emboss?: (theta: number, y: number) => number;
  color: string;
  bright: string;
  dark: string;
  mat: number;
  thickness?: number;
  lining?: string;
}

function buildBowl(g: GearSculptor, s: BowlSpec, nu = 40, nv = 14): void {
  const d = s.dome;
  const yTop = d.y0 + d.H;
  const base = col(s.color);
  const bright = col(s.bright);
  const dark = col(s.dark);
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const th = u * Math.PI * 2;
      const yr = s.rimY(wrapPi(th));
      const y = yTop - (yTop - yr) * Math.pow(1 - v, d.n);
      const r = domeR(d, y) + (s.emboss ? s.emboss(wrapPi(th), y) : 0) * smoothstep(0.0, 0.06, 1 - v);
      out.set(r * Math.sin(th), y, r * Math.cos(th));
    },
    {
      color: s.color,
      materialType: s.mat,
      closeU: true,
      thickness: s.thickness ?? 0.006,
      innerColor: s.lining ?? PAL.leatherDark,
      plumMask: 0.12,
      brushStrength: 0.6,
      edgeBevel: 0.9,
      edgeWidth: 0.05,
      paint: (u, v) => {
        // the crown is rubbed brighter than the brow; each hammer course its own tone
        const th = u * Math.PI * 2;
        const tone = vnoise(th * 2.2, v * 5, 17);
        return base.clone().lerp(bright, smoothstep(0.35, 1, v) * 0.35 + tone * 0.18).lerp(dark, (1 - smoothstep(0.0, 0.16, v)) * 0.3);
      },
      crease: (u, v) => {
        const th = wrapPi(u * Math.PI * 2);
        const yr = s.rimY(th);
        const y = yTop - (yTop - yr) * Math.pow(1 - v, d.n);
        if (!s.emboss) return 0;
        // shade gathers in the hollows beside the embossing
        const e0 = s.emboss(th, y);
        const e1 = s.emboss(th, y - 0.007);
        const e2 = s.emboss(th, y + 0.007);
        return -clamp((Math.max(e1, e2) - e0) * 160, 0, 0.7);
      },
    }
  );
}

/** A rolled edge binding along part of the rim. */
function rimBinding(g: GearSculptor, s: BowlSpec, th0: number, th1: number, color: string, bright: string, r = 0.0042, mat = MAT_BRONZE): void {
  const n = Math.max(6, Math.round(Math.abs(th1 - th0) / 0.12));
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const th = lerp(th0, th1, i / n);
    const y = s.rimY(wrapPi(th));
    pts.push(ring(th, domeR(s.dome, y) - 0.002, y));
  }
  g.cord(pts, r, { color, topColor: bright, materialType: mat, segs: n, sides: 4, plumMask: 0.12, bevelBoost: 1.3 });
}

/** The felt arming cap that shows as a soft roll under the brow and round the temples. */
function liningRoll(g: GearSculptor, s: BowlSpec, th0: number, th1: number, color: string = PAL.felt): void {
  const n = 22;
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const th = lerp(th0, th1, i / n);
    pts.push(ring(th, HEAD_R + 0.0075, s.rimY(wrapPi(th)) - 0.0035));
  }
  g.cord(pts, 0.0075, { color, bottomColor: toneHex(color, -0.08), materialType: MAT_TEXTILE, segs: n, sides: 5, plumMask: 0.2, topCreaseAO: 0.35 });
}

interface CheekSpec {
  /** front edge angle at height fraction v (0 jaw .. 1 hinge) */
  front: (v: number) => number;
  rear: (v: number) => number;
  yBot: number;
  yTop: number;
  color: string;
  bright: string;
  mat: number;
  /** raised bosses [u, v, radius] */
  bosses?: readonly (readonly [number, number, number])[];
  bossColor?: string;
  hinge?: boolean;
  tie?: boolean;
}

function buildCheeks(g: GearSculptor, c: CheekSpec): void {
  const rAt = (u: number, v: number): number =>
    HEAD_R + 0.0135 +
    // the plate bellies over the cheek and flares off the throat at its rear lower corner
    0.006 * Math.sin(Math.PI * u) * Math.sin(Math.PI * clamp(v, 0, 1)) +
    0.012 * smoothstep(0.55, 1, u) * (1 - smoothstep(0.0, 0.45, v));
  for (const side of [1, -1] as const) {
    g.patch(
      8,
      12,
      (u, v, out) => {
        const th = side * lerp(c.front(v), c.rear(v), u);
        const y = lerp(c.yBot, c.yTop, v);
        const r = rAt(u, v);
        out.set(r * Math.sin(th), y, r * Math.cos(th));
      },
      {
        color: c.color,
        topColor: c.bright,
        materialType: c.mat,
        thickness: 0.005,
        innerColor: PAL.felt,
        flip: side < 0,
        plumMask: 0.15,
        edgeBevel: 1.0,
        edgeWidth: 0.14,
        brushStrength: 0.6,
        crease: (u, v) => -0.45 * (1 - smoothstep(0.0, 0.1, Math.abs(Math.min(u, 1 - u, v) - 0.17))) * (v < 0.9 ? 1 : 0),
      }
    );
    const at = (u: number, v: number, lift = 0.002): V3 => {
      const th = side * lerp(c.front(v), c.rear(v), u);
      return ring(th, rAt(u, v) + lift, lerp(c.yBot, c.yTop, v));
    };
    const nrm = (u: number, v: number): V3 => {
      const th = side * lerp(c.front(v), c.rear(v), u);
      return [Math.sin(th), 0, Math.cos(th)];
    };
    for (const [u, v, r] of c.bosses ?? []) {
      g.rivet(at(u, v), nrm(u, v), r, { color: c.bossColor ?? PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
    if (c.hinge !== false) {
      // hinge: a brass leaf on the plate, its knuckle on the bowl
      const hp = at(0.5, 0.97, 0.003);
      const hn = nrm(0.5, 0.97);
      g.box(0.034, 0.016, 0.006, 0.002, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: hp, rot: [0, side * lerp(c.front(1), c.rear(1), 0.5), 0], plumMask: 0.1, bevelBoost: 1.3 });
      g.cord(
        [
          at(0.3, 1.02, 0.005),
          at(0.5, 1.02, 0.005),
          at(0.7, 1.02, 0.005),
        ],
        0.0042,
        { color: PAL.brassDark, topColor: PAL.brass, materialType: MAT_BRONZE, segs: 4, sides: 6, plumMask: 0.1 }
      );
      g.rivet([hp[0] + hn[0] * 0.003, hp[1], hp[2] + hn[2] * 0.003], hn, 0.0042, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
    if (c.tie !== false) {
      // tie ring at the jaw and the thong running to the knot under the chin
      const tp = at(0.42, 0.06, 0.004);
      g.ring(tp, nrm(0.42, 0.06), 0.0075, 0.0022, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
      g.cord(
        [
          tp,
          ring(side * 0.55, HEAD_R + 0.012, c.yBot - 0.012),
          ring(side * 0.2, HEAD_R + 0.008, c.yBot - 0.026),
          [0, c.yBot - 0.03, HEAD_R + 0.007],
        ],
        0.0032,
        { color: PAL.leather, materialType: MAT_LEATHER, segs: 10, sides: 5, plumMask: 0.2 }
      );
    }
  }
  if (c.tie !== false) {
    // the knot, and the two ends hanging
    g.blob([0, c.yBot - 0.031, HEAD_R + 0.008], [0.008, 0.0065, 0.0065], { color: PAL.leatherLight, materialType: MAT_LEATHER, segs: 6, plumMask: 0.2 });
    for (const sx of [-1, 1] as const) {
      g.cord(
        [
          [0, c.yBot - 0.033, HEAD_R + 0.008],
          [sx * 0.012, c.yBot - 0.05, HEAD_R + 0.013],
          [sx * 0.016, c.yBot - 0.068, HEAD_R + 0.011],
        ],
        (t) => lerp(0.0032, 0.0022, t),
        { color: PAL.leather, materialType: MAT_LEATHER, segs: 5, sides: 5, plumMask: 0.2 }
      );
    }
  }
}

interface NeckGuardSpec {
  /** half-width of the guard round the back, radians either side of theta = pi */
  halfSpan: number;
  /** how far it stands out from the bowl */
  reach: number;
  /** how far it drops over that reach */
  drop: number;
  ribs: number;
  color: string;
  bright: string;
  mat: number;
  edge?: string;
}

function buildNeckGuard(g: GearSculptor, s: BowlSpec, n: NeckGuardSpec): void {
  const d = s.dome;
  const th0 = Math.PI - n.halfSpan;
  const th1 = Math.PI + n.halfSpan;
  const point = (u: number, v: number, out: THREE.Vector3): THREE.Vector3 => {
    const th = lerp(th0, th1, u);
    const y0 = s.rimY(wrapPi(th));
    // the guard is widest at the nape and tapers cleanly into the bowl at its ends without collapsing to zero-area walls
    const taper = 0.08 + 0.92 * Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.55);
    const reach = n.reach * taper;
    const rib = n.ribs > 0 ? 0.003 * Math.sin(v * Math.PI * n.ribs) * smoothstep(0.05, 0.3, v) * (1 - smoothstep(0.75, 1, v)) : 0;
    const r = domeR(d, y0) - 0.002 + reach * Math.pow(v, 0.85);
    const y = y0 + 0.004 - n.drop * taper * Math.pow(v, 1.25) + rib;
    return out.set(r * Math.sin(th), y, r * Math.cos(th));
  };
  g.patch(22, 8, point, {
    color: n.color,
    topColor: n.bright,
    materialType: n.mat,
    thickness: 0.0055,
    innerColor: PAL.leatherDark,
    flip: true,
    plumMask: 0.15,
    edgeBevel: 1.0,
    edgeWidth: 0.12,
    brushStrength: 0.6,
    crease: (_u, v) => (n.ribs > 0 ? -0.4 * Math.max(0, -Math.sin(v * Math.PI * n.ribs)) * smoothstep(0.05, 0.3, v) : 0),
  });
  // rolled edge and three rivets
  const p = new THREE.Vector3();
  const edge: V3[] = [];
  for (let i = 0; i <= 20; i++) {
    point(i / 20, 1, p);
    edge.push([p.x, p.y - 0.002, p.z]);
  }
  g.cord(edge, 0.0045, { color: n.edge ?? PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, segs: 40, sides: 6, plumMask: 0.12, bevelBoost: 1.3 });
  for (const u of [0.3, 0.5, 0.7]) {
    point(u, 0.72, p);
    g.rivet([p.x, p.y + 0.002, p.z], [0, 1, 0], 0.0058, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
}

/** A point on the crown along a great arc: `across` false runs brow-to-nape, true runs ear-to-ear. */
function crownArcPoint(d: Dome, s: number, across: boolean, lift: number): { p: V3; n: V3 } {
  // s in -1..1 over the top; the arc starts and ends partway down the shoulder
  const a = (s * Math.PI) / 2;
  const yTop = d.y0 + d.H;
  const y = yTop - d.H * Math.pow(Math.abs(Math.sin(a)), d.n);
  const r = domeR(d, y) * Math.sign(s);
  // surface normal of the superellipse, good enough from the gradient
  const k = clamp((y - d.y0) / d.H, 0, 1);
  const gy = Math.pow(k, d.n - 1) / d.H;
  const gr = Math.pow(Math.abs(r) / d.R, d.n - 1) / d.R;
  const gl = Math.hypot(gy, gr) || 1;
  const ny = gy / gl || (s === 0 ? 1 : 0);
  const nr = (gr / gl) * Math.sign(s);
  const P: V3 = across ? [r + nr * lift, y + ny * lift, 0] : [0, y + ny * lift, -r - nr * lift];
  const N: V3 = across ? [nr, ny, 0] : [0, ny, -nr];
  if (s === 0) return { p: across ? [0, yTop + lift, 0] : [0, yTop + lift, 0], n: [0, 1, 0] };
  return { p: P, n: N };
}

interface CrestSpec {
  across: boolean;
  /** arc extent: from -s0 (brow or left ear) to +s1 (nape or right ear), each 0..1 */
  s0: number;
  s1: number;
  /** strand length at the middle and at the ends */
  len: number;
  lenEnd: number;
  /** how far the strands lean back along the arc (fore-and-aft crests sweep to the nape) */
  sweep: number;
  hair: string;
  hairTip: string;
  box: string;
  boxMat: number;
  rows: number;
  count: number;
  width: number;
  /** the crest box stands this high on its fork */
  stand: number;
}

function buildCrest(g: GearSculptor, d: Dome, c: CrestSpec): void {
  // crest box: a curved timber channel that holds the hair, on two brass forks
  const boxPts: V3[] = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const s = lerp(-c.s0, c.s1, i / N);
    boxPts.push(crownArcPoint(d, s, c.across, c.stand).p);
  }
  g.ribbon(
    boxPts,
    (t) => crownArcPoint(d, lerp(-c.s0, c.s1, t), c.across, 0).n,
    c.width,
    0.016,
    { color: c.box, materialType: c.boxMat, plumMask: 0.12, samples: N * 2, crown: 0.1 }
  );
  // brass strap along each side of the box, and the forks that carry it
  for (const fs of [-0.55, 0.55]) {
    const s = fs < 0 ? -c.s0 * 0.55 : c.s1 * 0.55;
    const foot = crownArcPoint(d, s, c.across, -0.002);
    const top = crownArcPoint(d, s, c.across, c.stand + 0.004);
    g.rod(foot.p, top.p, 0.0085, 0.0062, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 6 });
    g.lathe(
      [
        [0.016, 0],
        [0.015, 0.004],
        [0.008, 0.007],
      ],
      8,
      { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: foot.p, rot: aimFrom(foot.n), plumMask: 0.1, bevelBoost: 1.3 }
    );
  }
  // the body of the crest: packed hair seen as a mass, so the strands over it never show daylight
  const HAIR_D = col(toneHex(c.hair, -0.06));
  const HAIR_T = col(c.hair);
  const coreLen = (t: number): number => lerp(c.lenEnd, c.len, Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.6)) * 0.86;
  g.blade({
    color: c.hair,
    materialType: MAT_HAIR,
    segs: 22,
    section: "flat",
    frame: (t) => {
      const q = crownArcPoint(d, lerp(-c.s0, c.s1, t), c.across, c.stand + 0.01);
      const h = coreLen(t);
      // lean back with the sweep
      const ahead = crownArcPoint(d, Math.min(1, lerp(-c.s0, c.s1, t) + 0.05), c.across, c.stand + 0.01).p;
      const tx = ahead[0] - q.p[0];
      const ty = ahead[1] - q.p[1];
      const tz = ahead[2] - q.p[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      const sw = c.sweep * 0.5;
      const wx = q.n[0] + (tx / tl) * sw;
      const wy = q.n[1] + (ty / tl) * sw;
      const wz = q.n[2] + (tz / tl) * sw;
      const wl = Math.hypot(wx, wy, wz) || 1;
      return {
        c: [q.p[0] + (wx / wl) * h * 0.5, q.p[1] + (wy / wl) * h * 0.5, q.p[2] + (wz / wl) * h * 0.5],
        w: [wx / wl, wy / wl, wz / wl],
        th: c.across ? [0, 0, 1] : [1, 0, 0],
      };
    },
    halfWidth: (t) => coreLen(t) * 0.5,
    halfThick: () => c.width * 0.36,
    plumMask: 0.15,
    edgeBevel: 0.05,
    brushStrength: 1.0,
    paint: (_t, w) => HAIR_D.clone().lerp(HAIR_T, smoothstep(-0.2, 1, w)),
  });
  // the hair: rows of strands, each its own red, long in the middle, the tips paler
  const hair = c.hair;
  for (let row = 0; row < c.rows; row++) {
    const off = c.rows === 1 ? 0 : lerp(-c.width * 0.32, c.width * 0.32, row / (c.rows - 1));
    for (let i = 0; i < c.count; i++) {
      const f = (i + 0.5 + (row % 2) * 0.5) / c.count;
      if (f > 1) continue;
      const s = lerp(-c.s0, c.s1, f);
      const base = crownArcPoint(d, s, c.across, c.stand + 0.012);
      const mid = Math.sin(Math.PI * f);
      const len = lerp(c.lenEnd, c.len, Math.pow(mid, 0.6)) * (0.9 + g.rnd() * 0.2);
      // tangent along the arc, for the backward sweep
      const ahead = crownArcPoint(d, Math.min(1, s + 0.05), c.across, c.stand + 0.012).p;
      const tx = ahead[0] - base.p[0];
      const ty = ahead[1] - base.p[1];
      const tz = ahead[2] - base.p[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      const sw = c.sweep * len;
      const side: V3 = c.across ? [0, 0, 1] : [1, 0, 0];
      const b0: V3 = [base.p[0] + side[0] * off, base.p[1] + side[1] * off, base.p[2] + side[2] * off];
      const fan = off * 0.9;
      const tip: V3 = [
        b0[0] + base.n[0] * len + (tx / tl) * sw + side[0] * fan,
        b0[1] + base.n[1] * len + (ty / tl) * sw + side[1] * fan,
        b0[2] + base.n[2] * len + (tz / tl) * sw + side[2] * fan,
      ];
      const midP: V3 = [
        lerp(b0[0], tip[0], 0.55) + base.n[0] * len * 0.06,
        lerp(b0[1], tip[1], 0.55) + base.n[1] * len * 0.06,
        lerp(b0[2], tip[2], 0.55) + base.n[2] * len * 0.06,
      ];
      const tone = g.tone(hair, 0.055);
      g.cord([b0, midP, tip], (t) => lerp(0.012, 0.004, t), {
        color: tone,
        topColor: c.hairTip,
        bottomColor: toneHex(tone, -0.07),
        materialType: MAT_HAIR,
        segs: 2,
        sides: 3,
        plumMask: 0.15,
        brushStrength: 1.0,
      });
    }
  }
}

function aimFrom(n: V3): V3 {
  const v = new THREE.Vector3(n[0], n[1], n[2]).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
  const e = new THREE.Euler().setFromQuaternion(q, "XYZ");
  return [e.x, e.y, e.z];
}

/** Embossed "eyebrows" on the brow and stepped ribs on the occiput: the mark of the Imperial helmets. */
function imperialEmboss(theta: number, y: number): number {
  const a = Math.abs(theta);
  let e = 0;
  if (a > 0.06 && a < 0.8) {
    const yArc = 0.262 + 0.02 * Math.sin((Math.PI * (a - 0.06)) / 0.74);
    e += 0.0045 * Math.exp(-Math.pow((y - yArc) / 0.0062, 2));
    e += 0.003 * Math.exp(-Math.pow((y - yArc - 0.016) / 0.0055, 2)) * smoothstep(0.1, 0.3, a);
  }
  if (a > 2.05) {
    const w = smoothstep(2.05, 2.4, a);
    for (const yr of [0.176, 0.198]) e += 0.004 * w * Math.exp(-Math.pow((y - yr) / 0.0055, 2));
  }
  return e;
}

function imperialRimY(theta: number): number {
  const a = Math.abs(theta);
  // brow high, dropping round the temple to the nape, with the cut-out arched over each ear
  const base = lerp(0.238, 0.142, smoothstep(0.55, 2.5, a));
  const ear = 0.03 * Math.exp(-Math.pow((a - 1.52) / 0.2, 2));
  return base + ear;
}

function buildImperial(g: GearSculptor, centurion: boolean): void {
  const dome: Dome = { R: 0.157, y0: 0.215, H: 0.118, n: 2.4 };
  const iron = centurion ? PAL.tin : PAL.iron;
  const bowl: BowlSpec = {
    dome,
    rimY: imperialRimY,
    emboss: imperialEmboss,
    color: iron,
    bright: centurion ? PAL.tinBright : PAL.ironBright,
    dark: centurion ? PAL.iron : PAL.ironDark,
    mat: MAT_METAL,
  };
  buildBowl(g, bowl);
  liningRoll(g, bowl, -1.25, 1.25);
  // brass edging right round the rim
  rimBinding(g, bowl, -Math.PI, Math.PI, PAL.brass, PAL.brassBright);
  // the brow guard: a stout bar standing off the forehead, riveted at the temples
  const browY = 0.252;
  const browPts: V3[] = [];
  for (let i = 0; i <= 14; i++) {
    const th = lerp(-1.12, 1.12, i / 14);
    const out = 0.006 + 0.024 * Math.pow(Math.cos((th / 1.12) * (Math.PI / 2)), 0.6);
    browPts.push(ring(th, domeR(dome, browY) + out, browY - 0.004 * Math.cos(th)));
  }
  g.ribbon(browPts, [0, 1, 0], 0.03, 0.009, { color: iron, materialType: MAT_METAL, plumMask: 0.12, samples: 28, crown: 0.12 });
  // its brass face strip
  const facePts: V3[] = browPts.map((q) => [q[0] * 1.012, q[1] + 0.0045, q[2] * 1.012 + 0.002]);
  g.cord(facePts, 0.0048, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, segs: 28, sides: 6, plumMask: 0.1, bevelBoost: 1.3 });
  for (const side of [-1, 1] as const) {
    g.rivet(ring(side * 1.12, domeR(dome, browY) + 0.003, browY + 0.002), [Math.sin(side * 1.12), 0.2, Math.cos(side * 1.12)], 0.0085, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    // ear guard: a small brass flange round the cut-out
    const ear: V3[] = [];
    for (let i = 0; i <= 8; i++) {
      const th = side * lerp(1.22, 1.82, i / 8);
      const y = imperialRimY(th) + 0.002;
      ear.push(ring(th, domeR(dome, y) + 0.008 * Math.sin((Math.PI * i) / 8), y));
    }
    g.ribbon(ear, (t) => [Math.sin(side * lerp(1.22, 1.82, t)), 0.25, Math.cos(side * lerp(1.22, 1.82, t))], 0.012, 0.004, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, samples: 12 });
  }
  buildNeckGuard(g, bowl, { halfSpan: 1.25, reach: 0.078, drop: 0.036, ribs: 2, color: iron, bright: bowl.bright, mat: MAT_METAL });
  // carrying handle on the neck guard
  g.ring([0, 0.118, -(domeR(dome, 0.142) + 0.05)], [1, 0, 0], 0.012, 0.0028, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
  buildCheeks(g, {
    front: (v) => 0.62 + 0.1 * Math.sin(v * Math.PI * 2) * (1 - v) + 0.2 * (1 - smoothstep(0, 0.35, v)),
    rear: (v) => 1.36 - 0.26 * (1 - smoothstep(0, 0.5, v)),
    yBot: 0.052,
    yTop: 0.214,
    color: iron,
    bright: bowl.bright,
    mat: MAT_METAL,
    bosses: [
      [0.5, 0.74, 0.0085],
      [0.34, 0.42, 0.006],
      [0.66, 0.42, 0.006],
    ],
  });
  // decorative brass bosses on the bowl
  for (const side of [-1, 1] as const) {
    g.rivet(ring(side * 0.95, domeR(dome, 0.288) + 0.001, 0.288), [Math.sin(side * 0.95), 0.5, Math.cos(side * 0.95)], 0.0095, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  if (centurion) {
    // the centurion's crest runs ear to ear so his men can find him
    buildCrest(g, dome, {
      across: true,
      s0: 0.62,
      s1: 0.62,
      len: 0.105,
      lenEnd: 0.07,
      sweep: 0,
      hair: PAL.horsehair,
      hairTip: PAL.madderBright,
      box: PAL.walnut,
      boxMat: MAT_WOOD_Z,
      rows: 3,
      count: 30,
      width: 0.04,
      stand: 0.016,
    });
  } else {
    buildCrest(g, dome, {
      across: false,
      s0: 0.42,
      s1: 0.6,
      len: 0.072,
      lenEnd: 0.045,
      sweep: 0.35,
      hair: PAL.horsehair,
      hairTip: PAL.madderBright,
      box: PAL.walnut,
      boxMat: MAT_WOOD_Z,
      rows: 3,
      count: 24,
      width: 0.036,
      stand: 0.014,
    });
  }
}

function buildMontefortino(g: GearSculptor): void {
  // The old Republican helmet: one piece of beaten bronze, a tall crown with its knob, a short neck
  // flange, a cabled rim, and cheek pieces with three bosses.
  const dome: Dome = { R: 0.158, y0: 0.212, H: 0.134, n: 2.2 };
  const rimY = (theta: number): number => lerp(0.232, 0.168, smoothstep(0.7, 2.4, Math.abs(theta)));
  const bowl: BowlSpec = { dome, rimY, color: PAL.bronze, bright: PAL.bronzeBright, dark: PAL.bronzeDark, mat: MAT_BRONZE };
  buildBowl(g, bowl, 44, 16);
  liningRoll(g, bowl, -1.3, 1.3);
  // cabled rim: two cords twisted, shown as a row of slanting beads
  const beads = 46;
  for (let i = 0; i < beads; i++) {
    const th = (i / beads) * Math.PI * 2 - Math.PI;
    const y = rimY(wrapPi(th));
    const p = ring(th, domeR(dome, y) + 0.001, y + 0.001);
    g.blob(p, [0.0078, 0.0052, 0.0078], { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 5, plumMask: 0.1, rot: [0.5, -th, 0] });
  }
  buildNeckGuard(g, bowl, { halfSpan: 1.0, reach: 0.04, drop: 0.012, ribs: 0, color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE, edge: PAL.bronzeDark });
  // crest knob, turned, drilled for the plume
  const yTop = dome.y0 + dome.H;
  g.lathe(
    [
      [0.02, -0.004],
      [0.014, 0.004],
      [0.011, 0.012],
      [0.017, 0.022],
      [0.019, 0.03],
      [0.014, 0.038],
      [0.007, 0.041],
    ],
    10,
    { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [0, yTop - 0.003, 0], plumMask: 0.1, bevelBoost: 1.3, bottomCreaseAO: 0.4 }
  );
  // a horsehair tail from the knob, falling down the back
  const strands = 44;
  for (let i = 0; i < strands; i++) {
    const a = (i / strands) * Math.PI * 2 * 3.1;
    const spread = 0.5 + g.rnd() * 0.6;
    const back = 0.115 + g.rnd() * 0.05;
    const len = 0.17 + g.rnd() * 0.07;
    const sx = Math.cos(a) * 0.035 * spread;
    const sz = Math.sin(a) * 0.02 * spread;
    const tone = g.tone(PAL.blackened, 0.04);
    g.cord(
      [
        [sx * 0.15, yTop + 0.036, sz * 0.15],
        [sx * 0.7, yTop + 0.07 + g.rnd() * 0.02, sz - back * 0.35],
        [sx * 1.2, yTop + 0.03, sz - back * 1.15],
        [sx * 1.5, yTop + 0.04 - len, sz - back * 1.6 - 0.02],
      ],
      (t) => lerp(0.0105, 0.0036, t),
      { color: tone, topColor: toneHex(PAL.leatherDark, 0.04), materialType: MAT_HAIR, segs: 6, sides: 3, plumMask: 0.15 }
    );
  }
  buildCheeks(g, {
    front: (v) => 0.6 + 0.16 * (1 - smoothstep(0, 0.4, v)) + 0.06 * Math.sin(v * Math.PI * 3) * (1 - v),
    rear: (v) => 1.3 - 0.22 * (1 - smoothstep(0, 0.5, v)),
    yBot: 0.056,
    yTop: 0.208,
    color: PAL.bronze,
    bright: PAL.bronzeBright,
    mat: MAT_BRONZE,
    bosses: [
      [0.5, 0.78, 0.0125],
      [0.3, 0.46, 0.0125],
      [0.7, 0.46, 0.0125],
    ],
    bossColor: PAL.bronzeBright,
  });
}

interface VisorSpec {
  color: string;
  bright: string;
  mat: number;
  yTop: number;
  yBot: number;
  /** round eye grilles (thraex) or square lattices (murmillo) */
  round: boolean;
}

/** The gladiator's face guard: two plates meeting on the nose, each pierced by an eye grille. */
function buildVisor(g: GearSculptor, v: VisorSpec): void {
  const r = HEAD_R + 0.017;
  const span = 1.18;
  const eyeTh0 = 0.07;
  const eyeTh1 = 0.56;
  const eyeY0 = 0.142;
  const eyeY1 = 0.222;
  const plate = (th0: number, th1: number, y0: number, y1: number, side: 1 | -1, flare = 0): void => {
    g.patch(
      Math.max(2, Math.round((th1 - th0) / 0.14)),
      Math.max(2, Math.round((y1 - y0) / 0.02)),
      (u, w, out) => {
        const th = side * lerp(th0, th1, u);
        const y = lerp(y0, y1, w);
        const rr = r + flare * (1 - w) * (1 - w);
        out.set(rr * Math.sin(th), y, rr * Math.cos(th));
      },
      {
        color: v.color,
        topColor: v.bright,
        materialType: v.mat,
        thickness: 0.005,
        innerColor: PAL.leatherDark,
        flip: side < 0,
        plumMask: 0.15,
        edgeBevel: 0.9,
        edgeWidth: 0.16,
        brushStrength: 0.6,
      }
    );
  };
  for (const side of [1, -1] as const) {
    // chin and mouth plate, flaring off the throat
    plate(0, span, v.yBot, eyeY0, side, 0.016);
    // outer cheek, beside the grille
    plate(eyeTh1, span, eyeY0, v.yTop, side);
    // nose strip and the lintel over the eye
    plate(0, eyeTh0, eyeY0, v.yTop, side);
    plate(eyeTh0, eyeTh1, eyeY1, v.yTop, side);
    // the grille
    const cTh = (eyeTh0 + eyeTh1) / 2;
    const cY = (eyeY0 + eyeY1) / 2;
    const at = (th: number, y: number, lift = 0.003): V3 => ring(side * th, r + lift, y);
    if (v.round) {
      const rad = 0.039;
      const loop: V3[] = [];
      for (let i = 0; i <= 18; i++) {
        const a = (i / 16) * Math.PI * 2;
        loop.push(at(cTh + (Math.cos(a) * rad) / r, cY + Math.sin(a) * rad));
      }
      g.cord(loop, 0.0048, { color: v.bright, materialType: v.mat, segs: 36, sides: 6, plumMask: 0.1, bevelBoost: 1.3 });
      // corners of the square opening filled with plate
      for (const [ta, tb, ya, yb] of [
        [eyeTh0, eyeTh0 + 0.1, eyeY0, eyeY0 + 0.022],
        [eyeTh1 - 0.1, eyeTh1, eyeY0, eyeY0 + 0.022],
        [eyeTh0, eyeTh0 + 0.1, eyeY1 - 0.022, eyeY1],
        [eyeTh1 - 0.1, eyeTh1, eyeY1 - 0.022, eyeY1],
      ] as const) {
        plate(ta, tb, ya, yb, side);
      }
      // pierced with rings of round holes: shown as a lattice of fine bars
      for (let k = -2; k <= 2; k++) {
        const off = (k / 2.6) * rad;
        const half = Math.sqrt(Math.max(1e-6, rad * rad - off * off));
        g.rod(at(cTh + off / r, cY - half, 0.001), at(cTh + off / r, cY + half, 0.001), 0.0024, 0.0024, { color: v.color, materialType: v.mat, plumMask: 0.1, sides: 4 });
        g.rod(at(cTh - half / r, cY + off, 0.002), at(cTh + half / r, cY + off, 0.002), 0.0024, 0.0024, { color: v.color, materialType: v.mat, plumMask: 0.1, sides: 4 });
      }
    } else {
      for (let k = 1; k <= 4; k++) {
        const th = lerp(eyeTh0, eyeTh1, k / 5);
        g.rod(at(th, eyeY0 - 0.002, 0.001), at(th, eyeY1 + 0.002, 0.001), 0.0032, 0.0032, { color: v.bright, materialType: v.mat, plumMask: 0.1, sides: 5 });
      }
      for (let k = 1; k <= 3; k++) {
        const y = lerp(eyeY0, eyeY1, k / 4);
        const bar: V3[] = [];
        for (let i = 0; i <= 5; i++) bar.push(at(lerp(eyeTh0 - 0.01, eyeTh1 + 0.01, i / 5), y, 0.0025));
        g.cord(bar, 0.003, { color: v.bright, materialType: v.mat, segs: 8, sides: 5, plumMask: 0.1 });
      }
    }
    // hinge pins at the temple, a row of rivets down the outer edge
    for (const y of [0.1, 0.16, 0.2]) {
      g.rivet(at(span - 0.07, y, 0.0045), [Math.sin(side * (span - 0.07)), 0, Math.cos(side * (span - 0.07))], 0.0052, { color: v.bright, materialType: v.mat, plumMask: 0.1 });
    }
  }
  // the closing bar down the nose, and the catch at the chin
  g.cord(
    [
      [0, v.yTop - 0.004, r + 0.0045],
      [0, lerp(v.yTop, v.yBot, 0.5), r + 0.0055],
      [0, v.yBot + 0.006, r + 0.012],
    ],
    0.0058,
    { color: v.bright, materialType: v.mat, segs: 10, sides: 6, plumMask: 0.1, bevelBoost: 1.3 }
  );
  g.rivet([0, v.yBot + 0.03, r + 0.011], [0, 0, 1], 0.008, { color: v.bright, materialType: v.mat, plumMask: 0.1 });
}

function buildBrim(g: GearSculptor, dome: Dome, y: number, reach: (theta: number) => number, droop: number, color: string, bright: string, mat: number): void {
  const point = (u: number, v: number, out: THREE.Vector3): THREE.Vector3 => {
    const th = u * Math.PI * 2;
    const re = reach(wrapPi(th));
    const r = domeR(dome, y) - 0.003 + re * v;
    // the brim rises a little from the bowl and rolls down at its edge
    const yy = y + 0.006 * Math.sin(v * Math.PI * 0.6) - droop * re * 10 * v * v * 0.1 - (v > 0.85 ? (v - 0.85) * 0.03 : 0);
    return out.set(r * Math.sin(th), yy, r * Math.cos(th));
  };
  g.patch(44, 5, point, {
    color,
    topColor: bright,
    materialType: mat,
    closeU: true,
    thickness: 0.0055,
    innerColor: toneHex(color, -0.1),
    flip: true,
    plumMask: 0.15,
    brushStrength: 0.6,
    bevel: (_u, v) => 0.14 + 0.8 * smoothstep(0.7, 1, v),
    crease: (_u, v) => -0.5 * (1 - smoothstep(0.0, 0.18, v)),
  });
}

function buildMurmillo(g: GearSculptor): void {
  // The murmillo's great helmet: a broad brim, a visor of two plates with lattice eye grilles, and a
  // tall box crest like the back fin of the fish he is named for.
  const dome: Dome = { R: 0.158, y0: 0.222, H: 0.112, n: 2.5 };
  const brimY = 0.232;
  const bowl: BowlSpec = { dome, rimY: () => brimY - 0.006, color: PAL.bronze, bright: PAL.bronzeBright, dark: PAL.bronzeDark, mat: MAT_BRONZE };
  buildBowl(g, bowl, 44, 14);
  buildBrim(g, dome, brimY, (th) => 0.058 + 0.016 * Math.cos(th) + 0.01 * Math.cos(th * 2), 0.5, PAL.bronze, PAL.bronzeBright, MAT_BRONZE);
  // back and sides below the brim: a deep skirt guarding the neck
  g.patch(
    26,
    6,
    (u, v, out) => {
      const th = lerp(1.18, Math.PI * 2 - 1.18, u);
      const y = lerp(0.07, brimY - 0.004, v);
      const r = HEAD_R + 0.017 + 0.02 * (1 - v) * (1 - v) * smoothstep(0.0, 0.5, Math.sin(Math.PI * u));
      out.set(r * Math.sin(th), y, r * Math.cos(th));
    },
    { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, thickness: 0.005, innerColor: PAL.leatherDark, plumMask: 0.15, edgeBevel: 0.9, edgeWidth: 0.12, brushStrength: 0.6 }
  );
  buildVisor(g, { color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE, yTop: brimY - 0.004, yBot: 0.04, round: false });
  // box crest: a hollow bronze fin, straight in front, curving down to the nape
  const finPts: V3[] = [];
  const finN = 14;
  for (let i = 0; i <= finN; i++) {
    const s = lerp(-0.52, 0.78, i / finN);
    finPts.push(crownArcPoint(dome, s, false, -0.004).p);
  }
  const finH = (t: number): number => 0.026 + 0.05 * Math.pow(Math.sin(Math.PI * clamp(t * 0.82 + 0.12, 0, 1)), 0.7);
  g.blade({
    color: PAL.bronze,
    materialType: MAT_BRONZE,
    segs: finN,
    section: "flat",
    frame: (t) => {
      const f = clamp(t, 0, 1) * finN;
      const i = Math.min(finN - 1, Math.floor(f));
      const a = finPts[i];
      const bq = finPts[i + 1];
      const k = f - i;
      const h = finH(t);
      const nrm = crownArcPoint(dome, lerp(-0.52, 0.78, t), false, 0).n;
      return { c: [0, lerp(a[1], bq[1], k) + nrm[1] * h * 0.5, lerp(a[2], bq[2], k) + nrm[2] * h * 0.5], w: nrm, th: [1, 0, 0] };
    },
    halfWidth: (t) => finH(t) * 0.5,
    halfThick: () => 0.011,
    plumMask: 0.12,
    edgeBevel: 0.7,
    brushStrength: 0.6,
    paint: (t, w) => col(PAL.bronze).lerp(col(PAL.bronzeBright), smoothstep(0.3, 1, w) * 0.5).lerp(col(PAL.bronzeDark), smoothstep(0.2, -1, w) * 0.4 + (1 - smoothstep(0, 0.1, t)) * 0.2),
    creaseAlong: () => 0,
  });
  // plume along the top of the fin: natural horsehair with madder tips
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 26; i++) {
      const t = (i + 0.5 + (row % 2) * 0.5) / 26;
      if (t > 1) continue;
      const s = lerp(-0.5, 0.76, t);
      const base = crownArcPoint(dome, s, false, finH(t) - 0.006);
      const len = 0.035 + 0.03 * Math.sin(Math.PI * t) + g.rnd() * 0.012;
      const off = (row - 1) * 0.009;
      const tone = g.tone(PAL.bone, 0.05);
      g.cord(
        [
          [off, base.p[1], base.p[2]],
          [off * 1.6, base.p[1] + base.n[1] * len * 0.6, base.p[2] + base.n[2] * len * 0.6 - 0.008],
          [off * 2.4, base.p[1] + base.n[1] * len, base.p[2] + base.n[2] * len - 0.03],
        ],
        (q) => lerp(0.013, 0.004, q),
        { color: tone, topColor: PAL.madder, bottomColor: PAL.boneShade, materialType: MAT_HAIR, segs: 2, sides: 3, plumMask: 0.15 }
      );
    }
  }
  // rivets where the fin is sweated to the bowl
  for (const s of [-0.4, -0.1, 0.25, 0.6]) {
    const q = crownArcPoint(dome, s, false, 0.004);
    for (const sx of [-1, 1] as const) {
      g.rivet([sx * 0.013, q.p[1], q.p[2]], [sx, 0.3, 0], 0.005, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
  }
}

function buildThraex(g: GearSculptor): void {
  // The Thracian's helmet: brimmed and visored like the murmillo's, but its crest sweeps forward into
  // a griffin's head, with a fan of dyed feathers behind it.
  const dome: Dome = { R: 0.157, y0: 0.222, H: 0.114, n: 2.3 };
  const brimY = 0.232;
  const bowl: BowlSpec = { dome, rimY: () => brimY - 0.006, color: PAL.bronze, bright: PAL.bronzeBright, dark: PAL.bronzeDark, mat: MAT_BRONZE };
  buildBowl(g, bowl, 44, 14);
  buildBrim(g, dome, brimY, (th) => 0.05 + 0.012 * Math.cos(th) + 0.016 * Math.pow(Math.max(0, -Math.cos(th)), 2), 0.5, PAL.bronze, PAL.bronzeBright, MAT_BRONZE);
  g.patch(
    26,
    6,
    (u, v, out) => {
      const th = lerp(1.18, Math.PI * 2 - 1.18, u);
      const y = lerp(0.075, brimY - 0.004, v);
      const r = HEAD_R + 0.017 + 0.018 * (1 - v) * (1 - v) * smoothstep(0.0, 0.5, Math.sin(Math.PI * u));
      out.set(r * Math.sin(th), y, r * Math.cos(th));
    },
    { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, thickness: 0.005, innerColor: PAL.leatherDark, plumMask: 0.15, edgeBevel: 0.9, edgeWidth: 0.12, brushStrength: 0.6 }
  );
  buildVisor(g, { color: PAL.bronze, bright: PAL.bronzeBright, mat: MAT_BRONZE, yTop: brimY - 0.004, yBot: 0.045, round: true });
  // the crest: a flat bronze neck rising from the crown and curling forward
  const yTop = dome.y0 + dome.H;
  const N = 18;
  const cy: number[] = [yTop - 0.012];
  const cz: number[] = [-0.03];
  const ang: number[] = [];
  const total = 0.235;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // starts leaning back, stands up, then hooks forward and down
    const a = lerp(0.35, -2.25, Math.pow(t, 1.15));
    ang.push(a);
    if (i > 0) {
      cy.push(cy[i - 1] + Math.cos(ang[i - 1]) * (total / N));
      cz.push(cz[i - 1] - Math.sin(ang[i - 1]) * (total / N));
    }
  }
  const sample = (arr: number[], t: number): number => {
    const f = clamp(t, 0, 1) * N;
    const i = Math.min(N - 1, Math.floor(f));
    return lerp(arr[i], arr[i + 1], f - i);
  };
  const BRZ = col(PAL.bronze);
  const BRZ_B = col(PAL.bronzeBright);
  const BRZ_D = col(PAL.bronzeDark);
  g.blade({
    color: PAL.bronze,
    materialType: MAT_BRONZE,
    segs: N,
    section: "flat",
    frame: (t) => {
      const a = sample(ang, t);
      // width axis: across the neck, in the fore-and-aft plane
      return { c: [0, sample(cy, t), sample(cz, t)], w: [0, Math.sin(a), Math.cos(a)], th: [1, 0, 0] };
    },
    halfWidth: (t) => lerp(0.03, 0.017, smoothstep(0, 0.7, t)) + 0.006 * smoothstep(0.82, 1, t),
    halfThick: (t) => lerp(0.012, 0.0095, t),
    plumMask: 0.12,
    edgeBevel: 0.7,
    brushStrength: 0.6,
    paint: (t, w) => BRZ.clone().lerp(BRZ_B, smoothstep(0.2, 1, Math.abs(w)) * 0.45).lerp(BRZ_D, (1 - smoothstep(0, 0.12, t)) * 0.4),
  });
  // feathered scale-lines down the neck (the griffin's mane), as raised ridges
  for (let k = 2; k < N - 3; k += 2) {
    const t = k / N;
    const a = sample(ang, t);
    const hw = lerp(0.03, 0.017, smoothstep(0, 0.7, t));
    for (const sx of [-1, 1] as const) {
      g.rod(
        [sx * 0.0125, sample(cy, t) - Math.sin(a) * hw * 0.8, sample(cz, t) - Math.cos(a) * hw * 0.8],
        [sx * 0.0125, sample(cy, t) + Math.sin(a) * hw * 0.8, sample(cz, t) + Math.cos(a) * hw * 0.8],
        0.0026,
        0.0026,
        { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 4 }
      );
    }
  }
  // the griffin's head: skull, hooked beak, eye and ear tufts
  const hy = sample(cy, 1);
  const hz = sample(cz, 1);
  const ha = sample(ang, 1);
  const fwd: V3 = [0, Math.cos(ha), -Math.sin(ha)];
  g.blob([0, hy + fwd[1] * 0.012, hz + fwd[2] * 0.012], [0.019, 0.022, 0.026], { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 10, plumMask: 0.1, rot: [-ha, 0, 0] });
  g.blade({
    color: PAL.bronzeBright,
    materialType: MAT_BRONZE,
    segs: 6,
    section: "diamond",
    frame: (t) => {
      const a = ha - t * 0.9;
      return { c: [0, hy + fwd[1] * (0.03 + 0.03 * t) - 0.012 * t * t, hz + fwd[2] * (0.03 + 0.03 * t) - 0.004 * t], w: [0, Math.sin(a), Math.cos(a)], th: [1, 0, 0] };
    },
    halfWidth: (t) => lerp(0.014, 0.0015, t),
    halfThick: (t) => lerp(0.012, 0.0015, t),
    plumMask: 0.1,
    edgeBevel: 0.6,
  });
  for (const sx of [-1, 1] as const) {
    g.rivet([sx * 0.0185, hy + fwd[1] * 0.014 + 0.004, hz + fwd[2] * 0.014], [sx, 0.1, 0], 0.0048, { color: PAL.madder, topColor: PAL.madderBright, plumMask: 0.1 });
    g.blade({
      color: PAL.bronzeBright,
      materialType: MAT_BRONZE,
      segs: 4,
      section: "diamond",
      frame: (t) => ({ c: [sx * (0.012 + 0.006 * t), hy + 0.012 + 0.03 * t, hz + 0.014 + 0.014 * t], w: [0, 0, 1], th: [1, 0, 0] }),
      halfWidth: (t) => lerp(0.008, 0.001, t),
      halfThick: (t) => lerp(0.005, 0.001, t),
      plumMask: 0.1,
    });
  }
  // feathers: a fan behind the crest and one at each temple, each built as a vane on its quill
  const feather = (root: V3, dir: V3, bend: V3, len: number, color: string, tip: string): void => {
    const C = col(color);
    const T = col(tip);
    const side = new THREE.Vector3().crossVectors(new THREE.Vector3(...dir), new THREE.Vector3(...bend)).normalize();
    const wAxis = new THREE.Vector3(...bend).normalize();
    g.blade({
      color,
      materialType: MAT_HAIR,
      segs: 8,
      section: "diamond",
      frame: (t) => ({
        c: [root[0] + dir[0] * len * t + bend[0] * len * 0.22 * t * t, root[1] + dir[1] * len * t + bend[1] * len * 0.22 * t * t, root[2] + dir[2] * len * t + bend[2] * len * 0.22 * t * t],
        w: [wAxis.x, wAxis.y, wAxis.z],
        th: [side.x, side.y, side.z],
      }),
      halfWidth: (t) => Math.max(0.0012, 0.019 * Math.pow(Math.sin(Math.PI * clamp(t * 0.9 + 0.08, 0, 1)), 0.6)),
      halfThick: (t) => lerp(0.0042, 0.0012, t),
      plumMask: 0.12,
      edgeBevel: 0.15,
      paint: (t, w) => C.clone().lerp(T, smoothstep(0.6, 1, t)).multiplyScalar(1 - 0.18 * (1 - Math.abs(w))),
    });
  };
  for (let i = 0; i < 7; i++) {
    const f = i / 6 - 0.5;
    const root: V3 = [f * 0.05, yTop - 0.004, -0.045 - Math.abs(f) * 0.012];
    feather(root, [f * 0.55, 0.92, -0.38 - Math.abs(f) * 0.1], [0, -0.2, -1], 0.15 - Math.abs(f) * 0.05, i % 2 === 0 ? PAL.madder : PAL.bone, i % 2 === 0 ? PAL.madderDark : PAL.boneShade);
  }
  for (const sx of [-1, 1] as const) {
    feather([sx * (domeR(dome, 0.27) + 0.002), 0.262, -0.01], [sx * 0.3, 0.92, -0.25], [sx * 0.6, -0.1, -0.8], 0.13, PAL.bone, PAL.madder);
    g.lathe(
      [
        [0.012, 0],
        [0.0105, 0.016],
        [0.007, 0.022],
      ],
      7,
      { color: PAL.bronzeBright, materialType: MAT_BRONZE, pos: [sx * (domeR(dome, 0.262) - 0.001), 0.25, -0.008], rot: [-0.25, 0, -sx * 0.3], plumMask: 0.1 }
    );
  }
}

export function buildHelmetGeometry(id: HelmetId): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(1.2);
  const g = new GearSculptor(b, id.length * 17 + id.charCodeAt(6));
  switch (id) {
    case "galea_imperialis":
      buildImperial(g, false);
      break;
    case "galea_centurionis":
      buildImperial(g, true);
      break;
    case "galea_montefortino":
      buildMontefortino(g);
      break;
    case "cassis_murmillo":
      buildMurmillo(g);
      break;
    case "cassis_thraex":
      buildThraex(g);
      break;
  }
  return finishGeometry(b, `Helmet_${id}`);
}

export const HELMET_HEAD_CENTER_Y = HC;
