// Inventory items: the catalog's "armor" category that no figure wears: five helmets from the early
// Empire's Coolus to the barbuta, and three pieces of the old Republic's and the arena's harness.
// They sit in one bar with the helmets and cuirasses a figure does wear (`../armory/helmets`,
// `../armory/cuirasses`), so they are built the same way: a bowl raised off an unseen head on its lining,
// plate with real thickness at every rim, hinged cheek pieces tied under the chin, a neck guard, rivets,
// each part its own tone. A helmet sits level as if worn, its face toward +Z. See ./itemKit.
import * as THREE from "three";
import {
  aimY,
  clamp,
  col,
  leaf,
  lerp,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_TEXTILE,
  mixHex,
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
const HELM_VIEW = { yaw: 0.62, pitch: 0.16 } as const;
const HARNESS_VIEW = { yaw: 0.5, pitch: 0.14 } as const;
/** the unseen head a helmet is raised round, at display scale */
const HR = 0.165;
/** the late helmet's plate: a dulled steel grey, not tinned white; its ridge a worn brass */
const SPANG = mixHex(PAL.tin, PAL.iron, 0.55);
const SPANG_G = mixHex(PAL.brass, PAL.bronze, 0.7);
const SPANG_GB = mixHex(PAL.brassBright, PAL.bronzeBright, 0.6);
/** the coolus bowl: a brass leaning to bronze, so the whole helmet is not one yellow sheet */
const COOLUS = mixHex(PAL.brass, PAL.bronze, 0.85);
const COOLUS_B = mixHex(PAL.brassBright, PAL.bronzeBright, 0.8);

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

/** point on a ring round the head: theta 0 is the face (+Z), +theta turns toward +X */
function ring(theta: number, r: number, y: number): V3 {
  return [r * Math.sin(theta), y, r * Math.cos(theta)];
}
function radial(theta: number, up = 0): V3 {
  return [Math.sin(theta), up, Math.cos(theta)];
}

function wrapPi(a: number): number {
  let x = a % TAU;
  if (x > Math.PI) x -= TAU;
  if (x < -Math.PI) x += TAU;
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
  /** part of the round only (a half bowl): start and end angle */
  span?: readonly [number, number];
  seed?: number;
  /** verdigris (or rust) gathered low on the bowl in crisp-edged patches */
  patina?: string;
}

/** Bronze green in the angle of a rim and the hollows of a recess: sage, never a bright paint. */
const VERDIGRIS = "#6d8672";

function buildBowl(g: GearSculptor, s: BowlSpec, nu = 44, nv = 16): void {
  const d = s.dome;
  const yTop = d.y0 + d.H;
  const base = col(s.color);
  const bright = col(s.bright);
  const dark = col(s.dark);
  const pat = s.patina ? col(s.patina) : null;
  const th0 = s.span?.[0] ?? 0;
  const th1 = s.span?.[1] ?? TAU;
  const seed = s.seed ?? 17;
  const yAt = (th: number, v: number): number => yTop - (yTop - s.rimY(wrapPi(th))) * Math.pow(1 - v, d.n);
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const th = lerp(th0, th1, u);
      const y = yAt(th, v);
      const r = domeR(d, y) + (s.emboss ? s.emboss(wrapPi(th), y) : 0) * smoothstep(0.0, 0.06, 1 - v);
      out.set(r * Math.sin(th), y, r * Math.cos(th));
    },
    {
      color: s.color,
      materialType: s.mat,
      closeU: !s.span,
      thickness: s.thickness ?? 0.011,
      innerColor: s.lining ?? PAL.leatherDark,
      plumMask: 0.12,
      brushStrength: 0.6,
      edgeBevel: 0.9,
      edgeWidth: 0.05,
      paint: (u, v) => {
        // the crown is rubbed brighter than the brow; each hammer course its own tone
        const th = lerp(th0, th1, u);
        const tone = ringNoise(th, 2.2, v * 5, seed);
        const c = base
          .clone()
          .lerp(bright, smoothstep(0.35, 1, v) * 0.35 + tone * 0.2)
          .lerp(dark, (1 - smoothstep(0.0, 0.16, v)) * 0.3 + smoothstep(0.55, 0.9, ringNoise(th, 4.3, v * 9, seed + 5)) * 0.22);
        // verdigris gathers low on the bowl, in patches with an edge
        if (pat) c.lerp(pat, smoothstep(0.6, 0.66, ringNoise(th, 5.2, v * 8, seed + 13)) * (1 - smoothstep(0.08, 0.62, v)) * 0.7);
        return c;
      },
      crease: (u, v) => {
        if (!s.emboss) return 0;
        const th = wrapPi(lerp(th0, th1, u));
        const y = yAt(th, v);
        // shade gathers in the hollows beside the embossing
        const e0 = s.emboss(th, y);
        const e1 = s.emboss(th, y - 0.008);
        const e2 = s.emboss(th, y + 0.008);
        return -clamp((Math.max(e1, e2) - e0) * 160, 0, 0.7);
      },
    }
  );
}

/** A rolled edge or binding along part of the rim. */
function rimBinding(g: GearSculptor, s: BowlSpec, th0: number, th1: number, color: string, bright: string, r = 0.0052, mat = MAT_BRONZE): void {
  const n = Math.max(6, Math.round(Math.abs(th1 - th0) / 0.11));
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const th = lerp(th0, th1, i / n);
    const y = s.rimY(wrapPi(th));
    pts.push(ring(th, domeR(s.dome, y) - (s.thickness ?? 0.011) * 0.5, y));
  }
  g.cord(pts, r + (s.thickness ?? 0.011) * 0.5, { color, topColor: bright, materialType: mat, segs: n, sides: 5, plumMask: 0.12, bevelBoost: mat === MAT_LEATHER ? 0.8 : 1.3 });
}

/** The felt arming cap that shows as a soft roll under the brow and round the temples. */
function liningRoll(g: GearSculptor, s: BowlSpec, th0: number, th1: number, color: string = PAL.felt): void {
  const n = 22;
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const th = lerp(th0, th1, i / n);
    pts.push(ring(th, HR + 0.006, s.rimY(wrapPi(th)) - 0.006));
  }
  g.cord(pts, 0.0095, { color, bottomColor: toneHex(color, -0.08), materialType: MAT_TEXTILE, segs: n, sides: 5, plumMask: 0.2, topCreaseAO: 0.35 });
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
  /** a brass hinge, or a strip of leather sewn to plate and bowl */
  hang?: "hinge" | "leather";
  /** leather edging stitched round the plate */
  edged?: string;
}

/** The two cheek pieces and the thong that ties them under the chin. */
function buildCheeks(g: GearSculptor, c: CheekSpec): void {
  const rAt = (u: number, v: number): number =>
    HR + 0.018 +
    // the plate bellies over the cheek and flares off the throat at its rear lower corner
    0.008 * Math.sin(Math.PI * u) * Math.sin(Math.PI * clamp(v, 0, 1)) +
    0.014 * smoothstep(0.55, 1, u) * (1 - smoothstep(0.0, 0.45, v));
  const base = col(c.color);
  const bright = col(c.bright);
  for (const side of [1, -1] as const) {
    g.patch(
      8,
      12,
      (u, v, out) => {
        const th = side * lerp(c.front(v), c.rear(v), u);
        const r = rAt(u, v);
        out.set(r * Math.sin(th), lerp(c.yBot, c.yTop, v), r * Math.cos(th));
      },
      {
        color: c.color,
        materialType: c.mat,
        thickness: 0.008,
        innerColor: PAL.felt,
        flip: side < 0,
        plumMask: 0.15,
        edgeBevel: 1.0,
        edgeWidth: 0.14,
        brushStrength: 0.6,
        paint: (u, v) => base.clone().lerp(bright, Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * 0.4 + vnoise(u * 4 + side, v * 6, 23) * 0.2),
        // a line chased inside the border
        crease: (u, v) => -0.45 * (1 - smoothstep(0.0, 0.1, Math.abs(Math.min(u, 1 - u, v) - 0.17))) * (v < 0.9 ? 1 : 0),
      }
    );
    const at = (u: number, v: number, lift = 0.002): V3 => ring(side * lerp(c.front(v), c.rear(v), u), rAt(u, v) + lift, lerp(c.yBot, c.yTop, v));
    const nrm = (u: number, v: number): V3 => radial(side * lerp(c.front(v), c.rear(v), u));
    for (const [u, v, r] of c.bosses ?? []) {
      g.rivet(at(u, v), nrm(u, v), r, { color: c.bossColor ?? PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
    if (c.edged) {
      // the edging: a strip of leather folded over the plate's edge, down the front, round the jaw, up the back
      const edge: V3[] = [];
      for (let i = 0; i <= 8; i++) edge.push(at(0, 1 - i / 8, -0.002));
      for (let i = 1; i <= 6; i++) edge.push(at(i / 6, 0, -0.002));
      for (let i = 1; i <= 8; i++) edge.push(at(1, i / 8, -0.002));
      g.cord(edge, 0.0056, { color: g.tone(c.edged, 0.03), materialType: MAT_LEATHER, segs: 40, sides: 5, plumMask: 0.2 });
    }
    if ((c.hang ?? "hinge") === "hinge") {
      // hinge: a brass leaf on the plate, its knuckle on the bowl
      const hp = at(0.5, 0.96, 0.004);
      const hn = nrm(0.5, 0.96);
      g.box(0.042, 0.02, 0.008, 0.0025, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: hp, rot: [0, side * lerp(c.front(1), c.rear(1), 0.5), 0], plumMask: 0.1, bevelBoost: 1.3 });
      g.cord([at(0.26, 1.02, 0.006), at(0.5, 1.02, 0.006), at(0.74, 1.02, 0.006)], 0.0052, { color: PAL.brassDark, topColor: PAL.brass, materialType: MAT_BRONZE, segs: 4, sides: 6, plumMask: 0.1 });
      for (const du of [-0.14, 0.14]) {
        const q = at(0.5 + du, 0.955, 0.008);
        g.rivet(q, hn, 0.0046, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
    } else {
      // a strip of leather riveted to the bowl and sewn to the plate
      const strap: V3[] = [at(0.5, 0.86, 0.001), at(0.5, 1.0, 0.004), at(0.5, 1.16, 0.004)];
      g.ribbon(strap, () => nrm(0.5, 1), 0.05, 0.005, { color: g.tone(PAL.leather, 0.04), materialType: MAT_LEATHER, plumMask: 0.25, samples: 6 });
      for (const du of [-0.22, 0.22]) {
        g.rivet(at(0.5 + du, 1.13, 0.009), nrm(0.5, 1), 0.005, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
        g.slab(0.004, 0.014, 0.004, { color: PAL.linen, materialType: MAT_HAIR, pos: at(0.5 + du, 0.9, 0.0065), rot: [0, side * lerp(c.front(1), c.rear(1), 0.5), 0.3], plumMask: 0.1 });
      }
    }
    // tie ring at the jaw and the thong running to the knot under the chin
    const tp = at(0.42, 0.07, 0.005);
    g.ring(tp, nrm(0.42, 0.07), 0.009, 0.0027, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
    g.cord([tp, ring(side * 0.55, HR + 0.014, c.yBot - 0.014), ring(side * 0.2, HR + 0.01, c.yBot - 0.031), [0, c.yBot - 0.036, HR + 0.008]], 0.0039, { color: PAL.leather, materialType: MAT_LEATHER, segs: 10, sides: 5, plumMask: 0.2 });
  }
  // the knot, and the two ends hanging
  g.blob([0, c.yBot - 0.037, HR + 0.01], [0.0098, 0.008, 0.008], { color: PAL.leatherLight, materialType: MAT_LEATHER, segs: 6, plumMask: 0.2 });
  for (const sx of [-1, 1] as const) {
    g.cord(
      [
        [0, c.yBot - 0.04, HR + 0.01],
        [sx * 0.014, c.yBot - 0.06, HR + 0.016],
        [sx * 0.019, c.yBot - 0.08, HR + 0.013],
      ],
      (t) => lerp(0.0039, 0.0027, t),
      { color: PAL.leather, materialType: MAT_LEATHER, segs: 5, sides: 5, plumMask: 0.2 }
    );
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
  rivets?: readonly number[];
}

/** A neck guard drawn out of the bowl's back rim. Returns the point of its edge at u (0..1 across). */
function buildNeckGuard(g: GearSculptor, s: BowlSpec, n: NeckGuardSpec): (u: number, v: number) => V3 {
  const d = s.dome;
  const th0 = Math.PI - n.halfSpan;
  const th1 = Math.PI + n.halfSpan;
  const point = (u: number, v: number, out: THREE.Vector3): THREE.Vector3 => {
    const th = lerp(th0, th1, u);
    const y0 = s.rimY(wrapPi(th));
    // the guard is widest at the nape and runs into the bowl at its ends
    const taper = Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.55);
    const reach = n.reach * taper;
    const rib = n.ribs > 0 ? 0.004 * Math.sin(v * Math.PI * n.ribs) * smoothstep(0.05, 0.3, v) * (1 - smoothstep(0.75, 1, v)) : 0;
    const r = domeR(d, y0) - 0.003 + reach * Math.pow(v, 0.85);
    const y = y0 + 0.005 - n.drop * taper * Math.pow(v, 1.25) + rib;
    return out.set(r * Math.sin(th), y, r * Math.cos(th));
  };
  const base = col(n.color);
  const bright = col(n.bright);
  g.patch(24, 8, point, {
    color: n.color,
    materialType: n.mat,
    thickness: 0.0075,
    innerColor: toneHex(n.color, -0.14),
    flip: true,
    plumMask: 0.15,
    edgeBevel: 1.0,
    edgeWidth: 0.12,
    brushStrength: 0.6,
    paint: (u, v) => base.clone().lerp(bright, smoothstep(0.3, 1, v) * 0.35 + vnoise(u * 7, v * 3, 31) * 0.2),
    crease: (_u, v) => (n.ribs > 0 ? -0.4 * Math.max(0, -Math.sin(v * Math.PI * n.ribs)) * smoothstep(0.05, 0.3, v) : -0.4 * (1 - smoothstep(0, 0.14, v))),
  });
  const p = new THREE.Vector3();
  const edge: V3[] = [];
  for (let i = 0; i <= 22; i++) {
    point(i / 22, 1, p);
    edge.push([p.x, p.y - 0.0035, p.z]);
  }
  g.cord(edge, 0.0058, { color: n.edge ?? PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, segs: 44, sides: 6, plumMask: 0.12, bevelBoost: 1.3 });
  for (const u of n.rivets ?? [0.3, 0.5, 0.7]) {
    point(u, 0.72, p);
    g.rivet([p.x, p.y + 0.002, p.z], [0, 1, 0], 0.007, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  return (u, v) => {
    point(u, v, p);
    return [p.x, p.y, p.z];
  };
}

/** A point on the crown along the arc from brow (s = -1) over the top to the nape (s = +1). */
function crownArc(d: Dome, s: number, lift: number): { p: V3; n: V3 } {
  const yTop = d.y0 + d.H;
  if (Math.abs(s) < 1e-6) return { p: [0, yTop + lift, 0], n: [0, 1, 0] };
  const a = (s * Math.PI) / 2;
  const y = yTop - d.H * Math.pow(Math.abs(Math.sin(a)), d.n);
  const r = domeR(d, y) * Math.sign(s);
  // surface normal of the superellipse, from its gradient
  const k = clamp((y - d.y0) / d.H, 0, 1);
  const gy = Math.pow(k, d.n - 1) / d.H;
  const gr = Math.pow(Math.abs(r) / d.R, d.n - 1) / d.R;
  const gl = Math.hypot(gy, gr) || 1;
  const ny = gy / gl;
  const nr = (gr / gl) * Math.sign(s);
  return { p: [0, y + ny * lift, -r - nr * lift], n: [0, ny, -nr] };
}

/** A dark opening with a raised lip round it: an eye hole punched through plate, seen against the dark inside. */
function eyeHole(g: GearSculptor, p: V3, n: V3, r: number, lip: string, lipBright: string, mat: number): void {
  g.lathe(
    [
      [0, 0.0012],
      [r * 0.96, 0.0012],
      [r, 0],
    ],
    12,
    { color: "#191513", materialType: MAT_LEATHER, pos: p, rot: aimY(n), plumMask: 0.05, brushStrength: 0.2 }
  );
  g.ring([p[0] + n[0] * 0.002, p[1] + n[1] * 0.002, p[2] + n[2] * 0.002], n, r + 0.003, 0.0052, { color: lip, topColor: lipBright, materialType: mat, plumMask: 0.1, sides: 6, segs: 16, bevelBoost: 1.3 });
}

// --- an unseen limb -------------------------------------------------------------------------------------

/** A frame along a limb: centre, direction, and the two axes of its section (out toward +Z, and across). */
interface LimbFrame {
  c: THREE.Vector3;
  t: THREE.Vector3;
  out: THREE.Vector3;
  side: THREE.Vector3;
}

function limbFrame(curve: THREE.CatmullRomCurve3, s: number): LimbFrame {
  const c = curve.getPointAt(clamp(s, 0, 1));
  const t = curve.getTangentAt(clamp(s, 0, 1)).normalize();
  const out = new THREE.Vector3(0, 0, 1);
  out.addScaledVector(t, -out.dot(t)).normalize();
  const side = new THREE.Vector3().crossVectors(out, t).normalize();
  return { c, t, out, side };
}

function limbPt(f: LimbFrame, phi: number, r: number, along = 0): V3 {
  return [
    f.c.x + (f.out.x * Math.cos(phi) + f.side.x * Math.sin(phi)) * r + f.t.x * along,
    f.c.y + (f.out.y * Math.cos(phi) + f.side.y * Math.sin(phi)) * r + f.t.y * along,
    f.c.z + (f.out.z * Math.cos(phi) + f.side.z * Math.sin(phi)) * r + f.t.z * along,
  ];
}
function limbNormal(f: LimbFrame, phi: number): V3 {
  return [f.out.x * Math.cos(phi) + f.side.x * Math.sin(phi), f.out.y * Math.cos(phi) + f.side.y * Math.sin(phi), f.out.z * Math.cos(phi) + f.side.z * Math.sin(phi)];
}

export const ITEMS: ItemSet = {
  // The soldier's helmet of Augustus' day: a round bowl spun from one disc of brass, a flat guard for
  // the neck, a bar across the brow to stop a downward cut, a turned knob for the crest, hinged cheeks.
  galea_coolus: {
    view: HELM_VIEW,
    build: (g) => {
      const c = 0.232;
      const dome: Dome = { R: 0.188, y0: c + 0.03, H: 0.152, n: 2.1 };
      const rimY = (theta: number): number => c + lerp(0.05, 0.0, smoothstep(0.6, 2.5, Math.abs(theta)));
      const bowl: BowlSpec = { dome, rimY, color: COOLUS, bright: COOLUS_B, dark: PAL.bronzeDark, mat: MAT_BRONZE, seed: 5, patina: VERDIGRIS };
      buildBowl(g, bowl, 44, 16);
      liningRoll(g, bowl, -1.3, 1.3);
      // the rim is turned out and hammered back on itself
      rimBinding(g, bowl, -2.05, 2.05, toneHex(COOLUS, -0.02), COOLUS_B, 0.004);
      // spinning marks: fine rings chased round the bowl low down
      for (const dy of [0.012, 0.022]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 40; i++) {
          const th = lerp(-2.0, 2.0, i / 40);
          const y = rimY(th) + dy;
          pts.push(ring(th, domeR(dome, y) + 0.0006, y));
        }
        g.cord(pts, 0.0021, { color: PAL.brassDark, materialType: MAT_BRONZE, segs: 40, sides: 3, plumMask: 0.3 });
      }
      // the brow reinforce: a stout bar standing off the forehead, riveted at the temples
      const browY = c + 0.07;
      const browPts: V3[] = [];
      for (let i = 0; i <= 14; i++) {
        const th = lerp(-1.16, 1.16, i / 14);
        const out = 0.005 + 0.03 * Math.pow(Math.cos((th / 1.16) * (Math.PI / 2)), 0.6);
        browPts.push(ring(th, domeR(dome, browY) + out, browY - 0.006 * Math.cos(th)));
      }
      g.ribbon(browPts, [0, 1, 0], 0.038, 0.012, { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.12, samples: 28, crown: 0.14 });
      for (const side of [-1, 1] as const) {
        g.rivet(ring(side * 1.16, domeR(dome, browY) + 0.003, browY + 0.004), radial(side * 1.16, 0.3), 0.011, { color: PAL.brassBright, topColor: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // the neck guard: broad and nearly flat, a ring under it to hang the helmet from the pack
      const guard = buildNeckGuard(g, bowl, { halfSpan: 1.12, reach: 0.105, drop: 0.016, ribs: 0, color: COOLUS, bright: COOLUS_B, mat: MAT_BRONZE, edge: PAL.bronze, rivets: [0.5] });
      const hang = guard(0.5, 0.6);
      g.ring([hang[0], hang[1] - 0.016, hang[2]], [1, 0, 0], 0.014, 0.0034, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 12 });
      // the crest knob: turned, slotted across for the crest's pin
      const yTop = dome.y0 + dome.H;
      g.lathe(
        [
          [0.03, -0.006],
          [0.021, 0.004],
          [0.013, 0.012],
          [0.012, 0.022],
          [0.02, 0.031],
          [0.022, 0.04],
          [0.017, 0.05],
          [0.007, 0.054],
          [0, 0.054],
        ],
        12,
        { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [0, yTop - 0.003, 0], plumMask: 0.1, bevelBoost: 1.3, bottomCreaseAO: 0.4 }
      );
      g.slab(0.05, 0.007, 0.0045, { color: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [0, yTop + 0.049, 0], plumMask: 0.3 });
      buildCheeks(g, {
        front: (v) => 0.6 + 0.17 * (1 - smoothstep(0, 0.4, v)) + 0.07 * Math.sin(v * Math.PI * 3) * (1 - v),
        rear: (v) => 1.3 - 0.22 * (1 - smoothstep(0, 0.5, v)),
        yBot: c - 0.14,
        yTop: c + 0.012,
        color: toneHex(COOLUS, -0.02),
        bright: COOLUS_B,
        mat: MAT_BRONZE,
        bosses: [[0.5, 0.56, 0.012]],
        bossColor: PAL.bronze,
      });
    },
  },

  // The pursuer's helmet: smooth as an egg so the net slides off it, a low fin for a crest, the face
  // shut behind a visor with two small round eye holes, a flange to turn a blow off the shoulders.
  cassis_secutor: {
    view: HELM_VIEW,
    build: (g) => {
      const c = 0.2;
      const yBrow = c + 0.07;
      const crownR = (y: number): number => 0.19 * Math.pow(Math.max(0, 1 - Math.pow(clamp((y - yBrow) / 0.142, 0, 1), 2.2)), 1 / 2.2);
      const profile: [number, number][] = [
        [0.236, 0.0],
        [0.24, 0.007],
        [0.226, 0.016],
        [0.186, 0.04],
        [0.175, 0.085],
        [0.182, 0.14],
        [0.19, c - 0.03],
        [0.19, yBrow],
      ];
      for (let i = 1; i <= 8; i++) {
        const y = yBrow + (0.142 * (1 - Math.pow(1 - i / 8, 1.7)));
        profile.push([i === 8 ? 0 : crownR(y), y]);
      }
      const N = profile.length - 1;
      const OZ = 1.05;
      const OX = 0.95;
      const BRZ = col(mixHex(PAL.bronze, PAL.bronzeDark, 0.22));
      const BRZ_B = col(mixHex(PAL.bronzeBright, PAL.bronze, 0.35));
      const BRZ_D = col(PAL.bronzeDark);
      const VERD = col(VERDIGRIS);
      // the visor: the face plate stands a plate's thickness proud of the bowl, from the neck to the brow
      const visor = (v: number, th: number): number => {
        const a = Math.abs(wrapPi(th));
        return smoothstep(1.24, 1.14, a) * smoothstep(3.2 / N, 3.9 / N, v) * smoothstep(7.5 / N, 6.9 / N, v);
      };
      turned(g, profile, {
        color: PAL.bronze,
        materialType: MAT_BRONZE,
        segs: 56,
        rows: 40,
        wobble: 0,
        thickness: 0.011,
        innerColor: PAL.leatherDark,
        oval: [OX, OZ],
        plumMask: 0.12,
        brushStrength: 0.6,
        relief: (v, th) => 0.0055 * visor(v, th) - 0.034 * smoothstep(1.6 / N, 0, v) * Math.pow(Math.max(0, Math.cos(th)), 2),
        paint: (v, th, y) =>
          BRZ.clone()
            .lerp(BRZ_B, smoothstep(c, c + 0.2, y) * 0.4 + ringNoise(th, 2.4, y * 9, 4) * 0.22 + 0.25 * visor(v, th) * Math.pow(Math.max(0, Math.cos(th)), 4))
            .lerp(BRZ_D, smoothstep(0.55, 0.9, ringNoise(th, 4.1, y * 14, 9)) * 0.3 + (1 - smoothstep(0, 0.05, y)) * 0.25)
            .lerp(VERD, smoothstep(0.6, 0.66, ringNoise(th, 5.4, y * 22, 21)) * (1 - smoothstep(0.03, 0.17, y)) * 0.7),
        crease: (v, th) => {
          const e = visor(v, th);
          // dirt in the step where the visor meets the bowl; dents knocked bright on the crown
          return -0.6 * (e > 0.02 && e < 0.98 ? 1 : 0) + 0.4 * smoothstep(0.72, 0.9, ringNoise(th, 6, v * 20, 13)) * smoothstep(0.5, 0.8, v);
        },
      });
      const surf = (th: number, y: number, lift: number): V3 => {
        const r = (y >= yBrow ? crownR(y) : 0.19) + lift;
        return [Math.sin(th) * r * OX, y, Math.cos(th) * r * OZ];
      };
      // the two eye holes, each with its turned-out lip
      for (const side of [-1, 1] as const) {
        const th = side * 0.31;
        eyeHole(g, surf(th, c + 0.022, 0.0062), radial(th), 0.0205, PAL.bronze, PAL.bronzeBright, MAT_BRONZE);
        // the visor's hinge at the temple and its row of rivets down the edge
        const hth = side * 1.19;
        g.box(0.03, 0.04, 0.009, 0.0025, { color: g.tone(PAL.brass, 0.03), topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: surf(hth, c + 0.045, 0.004), rot: [0, hth, 0], plumMask: 0.1, bevelBoost: 1.3 });
        g.cord([surf(hth, c + 0.07, 0.01), surf(hth, c + 0.045, 0.01), surf(hth, c + 0.02, 0.01)], 0.0052, { color: PAL.brassDark, topColor: PAL.brass, materialType: MAT_BRONZE, segs: 4, sides: 6, plumMask: 0.1 });
        for (const y of [c - 0.1, c - 0.065, c - 0.03]) g.rivet(surf(side * 1.06, y, 0.0058), radial(side * 1.06), 0.0062, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // the catch that shuts the two halves of the visor: a pin through two loops under the chin
      for (const y of [c - 0.085, c - 0.06]) g.ring(surf(0, y, 0.008), [0, 1, 0], 0.008, 0.003, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
      g.rod(surf(0, c - 0.1, 0.014), surf(0, c - 0.045, 0.014), 0.0034, 0.0034, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1, sides: 5 });
      // the seam where the halves meet, down the nose
      g.cord([surf(0, yBrow - 0.006, 0.0065), surf(0, c, 0.0068), surf(0, c - 0.04, 0.0068)], 0.003, { color: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 8, sides: 4, plumMask: 0.3 });
      // the fin: a low plain blade of bronze from brow to nape, brazed to the crown
      const finN = 16;
      const finH = (t: number): number => 0.008 + 0.034 * Math.pow(Math.sin(Math.PI * clamp(t * 0.9 + 0.06, 0, 1)), 0.6);
      const arc = (t: number): { p: V3; n: V3 } => {
        const a = lerp(-1.12, 1.3, t);
        const y = yBrow + 0.142 * Math.pow(Math.max(0, Math.cos(a)), 1 / 1.1) * 0.999;
        const yy = Math.min(y, yBrow + 0.1415);
        const r = crownR(yy);
        const ny = Math.cos(a);
        const nz = -Math.sin(a);
        return { p: [0, yy, -Math.sign(a) * r * OZ], n: [0, ny, nz] };
      };
      g.blade({
        color: PAL.bronze,
        materialType: MAT_BRONZE,
        segs: finN,
        section: "flat",
        frame: (t) => {
          const q = arc(t);
          const h = finH(t);
          return { c: [0, q.p[1] + q.n[1] * (h * 0.5 - 0.004), q.p[2] + q.n[2] * (h * 0.5 - 0.004)], w: q.n, th: [1, 0, 0] };
        },
        halfWidth: (t) => finH(t) * 0.5 + 0.004,
        halfThick: () => 0.0085,
        plumMask: 0.12,
        edgeBevel: 0.8,
        brushStrength: 0.6,
        paint: (t, w) => BRZ.clone().lerp(BRZ_B, smoothstep(0.2, 1, w) * 0.55).lerp(BRZ_D, smoothstep(0.1, -1, w) * 0.45 + (1 - smoothstep(0, 0.1, Math.min(t, 1 - t))) * 0.2),
      });
      // the padded lining shows at the neck
      const pad: V3[] = [];
      for (let i = 0; i <= 26; i++) {
        const th = (i / 24) * TAU;
        pad.push([Math.sin(th) * 0.166 * OX, 0.044, Math.cos(th) * 0.166 * OZ]);
      }
      g.cord(pad, 0.011, { color: PAL.linenShade, bottomColor: PAL.linenDark, materialType: MAT_TEXTILE, segs: 30, sides: 5, plumMask: 0.2 });
    },
  },

  // The challenger's helmet: a soldier's bowl with no brim, a broad neck guard, and the face shut behind
  // a visor of two plates with a round pierced grille over each eye; a feather at each temple.
  cassis_provocator: {
    view: HELM_VIEW,
    build: (g) => {
      const c = 0.156;
      const dome: Dome = { R: 0.188, y0: c + 0.05, H: 0.142, n: 2.4 };
      const rimY = (theta: number): number => c + lerp(0.078, -0.03, smoothstep(1.25, 2.5, Math.abs(theta)));
      const bowl: BowlSpec = { dome, rimY, color: PAL.iron, bright: PAL.ironBright, dark: PAL.ironDark, mat: MAT_METAL, seed: 8 };
      buildBowl(g, bowl, 44, 16);
      rimBinding(g, bowl, 1.2, TAU - 1.2, SPANG_G, SPANG_GB, 0.004);
      // the brow band: a broad strip of brass riveted round the front, a line chased along it
      const browY = c + 0.094;
      const band: V3[] = [];
      for (let i = 0; i <= 20; i++) {
        const th = lerp(-1.3, 1.3, i / 20);
        band.push(ring(th, domeR(dome, browY) + 0.0005, browY));
      }
      g.ribbon(band, (t) => radial(lerp(-1.3, 1.3, t)), 0.03, 0.006, { color: g.tone(SPANG_G, 0.03), topColor: SPANG_GB, materialType: MAT_BRONZE, plumMask: 0.12, samples: 30, crown: 0.2 });
      for (let k = 0; k < 7; k++) {
        const th = lerp(-1.2, 1.2, k / 6);
        g.rivet(ring(th, domeR(dome, browY) + 0.0075, browY), radial(th), 0.0058, { color: SPANG_GB, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      buildNeckGuard(g, bowl, { halfSpan: 1.36, reach: 0.118, drop: 0.058, ribs: 2, color: PAL.iron, bright: PAL.ironBright, mat: MAT_METAL });
      // the visor: two plates from the temples, meeting on a bar down the nose, flaring off the throat
      const vr = HR + 0.024;
      const span = 1.22;
      const yTop = c + 0.076;
      const yBot = 0.006;
      const IRON = col(PAL.iron);
      const IRON_B = col(PAL.ironBright);
      const IRON_D = col(PAL.ironDark);
      const visorR = (y: number): number => vr + 0.03 * Math.pow(clamp((c - 0.06 - y) / 0.09, 0, 1), 2);
      for (const side of [1, -1] as const) {
        g.patch(
          12,
          12,
          (u, w, out) => {
            const th = side * lerp(0.012, span, u);
            const y = lerp(yBot, yTop, w);
            const rr = visorR(y);
            out.set(rr * Math.sin(th), y, rr * Math.cos(th));
          },
          {
            color: g.tone(PAL.iron, 0.03),
            materialType: MAT_METAL,
            thickness: 0.009,
            innerColor: PAL.leatherDark,
            flip: side < 0,
            plumMask: 0.15,
            edgeBevel: 0.9,
            edgeWidth: 0.1,
            brushStrength: 0.6,
            paint: (u, w) => IRON.clone().lerp(IRON_B, Math.sin(Math.PI * w) * (1 - u) * 0.4 + vnoise(u * 5 + side, w * 5, 3) * 0.2).lerp(IRON_D, (1 - smoothstep(0, 0.15, w)) * 0.35),
          }
        );
        const at = (th: number, y: number, lift = 0.003): V3 => ring(side * th, visorR(y) + lift, y);
        // the grille: a disc of brass pierced in rings of holes, in a turned frame
        const eTh = 0.34;
        const eY = c + 0.02;
        const eR = 0.047;
        const ec = at(eTh, eY, 0.001);
        const en = radial(side * eTh);
        g.lathe(
          [
            [0, 0.0045],
            [eR * 0.5, 0.004],
            [eR * 0.92, 0.002],
            [eR, 0],
          ],
          16,
          { color: PAL.bronzeDark, topColor: SPANG_G, materialType: MAT_BRONZE, pos: ec, rot: aimY(en), plumMask: 0.15 }
        );
        g.ring([ec[0] + en[0] * 0.003, ec[1], ec[2] + en[2] * 0.003], en, eR + 0.002, 0.0062, { color: SPANG_G, topColor: SPANG_GB, materialType: MAT_BRONZE, plumMask: 0.1, sides: 6, segs: 20, bevelBoost: 1.3 });
        const tx: V3 = [Math.cos(side * eTh), 0, -Math.sin(side * eTh)];
        const hole = (dx: number, dy: number, r: number): void => {
          g.lathe(
            [
              [0, 0.0006],
              [r, 0.0006],
              [r * 1.05, 0],
            ],
            7,
            { color: "#191513", materialType: MAT_LEATHER, pos: [ec[0] + tx[0] * dx + en[0] * 0.0048, ec[1] + dy, ec[2] + tx[2] * dx + en[2] * 0.0048], rot: aimY(en), plumMask: 0.05 }
          );
        };
        hole(0, 0, 0.0075);
        for (let k = 0; k < 6; k++) hole(Math.cos((k / 6) * TAU) * eR * 0.4, Math.sin((k / 6) * TAU) * eR * 0.4, 0.0068);
        for (let k = 0; k < 11; k++) hole(Math.cos((k / 11) * TAU + 0.3) * eR * 0.74, Math.sin((k / 11) * TAU + 0.3) * eR * 0.74, 0.0058);
        // hinge at the temple, rivets down the outer edge
        g.box(0.032, 0.042, 0.009, 0.0025, { color: g.tone(SPANG_G, 0.03), topColor: SPANG_GB, materialType: MAT_BRONZE, pos: at(span - 0.02, c + 0.05, 0.004), rot: [0, side * (span - 0.02), 0], plumMask: 0.1, bevelBoost: 1.3 });
        g.cord([at(span + 0.01, c + 0.074, 0.008), at(span + 0.01, c + 0.05, 0.008), at(span + 0.01, c + 0.026, 0.008)], 0.0052, { color: PAL.bronzeDark, topColor: SPANG_G, materialType: MAT_BRONZE, segs: 4, sides: 6, plumMask: 0.1 });
        for (const y of [c - 0.1, c - 0.062, c - 0.024]) g.rivet(at(span - 0.08, y, 0.003), radial(side * (span - 0.08)), 0.0062, { color: SPANG_GB, materialType: MAT_BRONZE, plumMask: 0.1 });
        // the feather: a quill pushed into a brass socket at the temple
        const sth = side * 1.42;
        const root = ring(sth, domeR(dome, c + 0.12) + 0.004, c + 0.118);
        g.lathe(
          [
            [0.012, -0.012],
            [0.0135, 0.0],
            [0.012, 0.03],
            [0.0145, 0.034],
            [0.009, 0.036],
          ],
          8,
          { color: SPANG_G, topColor: SPANG_GB, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: root, rot: [-0.32, 0, -side * 0.2], plumMask: 0.1, bevelBoost: 1.3 }
        );
        leaf(g, [root[0] + side * 0.006, root[1] + 0.03, root[2] - 0.01], [side * 0.22, 1, -0.36], [side, 0.1, 0.25], 0.215, 0.056, PAL.bone, { tip: PAL.madder, curl: -0.16, thick: 0.006 });
      }
      // the closing bar down the nose and the catch at the chin
      g.cord(
        [
          [0, yTop - 0.004, vr + 0.006],
          [0, lerp(yTop, yBot, 0.55), vr + 0.0075],
          [0, yBot + 0.008, visorR(yBot) + 0.006],
        ],
        0.0072,
        { color: SPANG_G, topColor: SPANG_GB, materialType: MAT_BRONZE, segs: 10, sides: 6, plumMask: 0.1, bevelBoost: 1.3 }
      );
      g.rivet([0, yBot + 0.04, visorR(yBot + 0.04) + 0.012], [0, 0, 1], 0.0095, { color: SPANG_GB, materialType: MAT_BRONZE, plumMask: 0.1 });
      // the lining at the throat
      const pad: V3[] = [];
      for (let i = 0; i <= 14; i++) {
        const th = lerp(-1.2, 1.2, i / 14);
        pad.push(ring(th, HR + 0.012 + 0.03, yBot + 0.004));
      }
      g.cord(pad, 0.008, { color: PAL.linenShade, bottomColor: PAL.linenDark, materialType: MAT_TEXTILE, segs: 20, sides: 5, plumMask: 0.2 });
    },
  },

  // The ridge helmet of the late field army: two half bowls of silvered iron riveted under a raised gilt
  // ridge, a nasal, and a neck guard and cheek pieces hung on leather instead of hinged.
  spangenhelm_late: {
    view: HELM_VIEW,
    build: (g) => {
      const c = 0.232;
      const dome: Dome = { R: 0.186, y0: c + 0.04, H: 0.15, n: 2.15 };
      // the rim arches over each eye and runs level round the back
      const rimY = (theta: number): number => {
        const a = Math.abs(theta);
        return c + lerp(0.036, 0.008, smoothstep(1.3, 2.6, a)) + 0.024 * Math.exp(-Math.pow((a - 0.42) / 0.2, 2));
      };
      const half = (th0: number, th1: number, color: string, seed: number): BowlSpec => ({ dome, rimY, color, bright: PAL.steelBright, dark: PAL.iron, mat: MAT_METAL, span: [th0, th1], seed });
      const left = half(0.012, Math.PI - 0.012, SPANG, 3);
      const right = half(Math.PI + 0.012, TAU - 0.012, toneHex(SPANG, -0.04, 0.01), 12);
      buildBowl(g, left, 22, 16);
      buildBowl(g, right, 22, 16);
      // the ridge: a gilt strip with a standing spine, riveted through both halves
      const s0 = -0.8;
      const s1 = 0.9;
      const GILT = col(SPANG_G);
      const GILT_B = col(SPANG_GB);
      const GILT_D = col(PAL.brassDark);
      const flange: V3[] = [];
      for (let i = 0; i <= 18; i++) flange.push(crownArc(dome, lerp(s0, s1, i / 18), 0.0005).p);
      g.ribbon(flange, (t) => crownArc(dome, lerp(s0, s1, t), 0).n, 0.05, 0.005, { color: SPANG_G, topColor: SPANG_GB, materialType: MAT_BRONZE, plumMask: 0.12, samples: 36, crown: 0.1 });
      const spineH = (t: number): number => 0.01 + 0.016 * Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.5);
      g.blade({
        color: SPANG_G,
        materialType: MAT_BRONZE,
        segs: 20,
        section: "flat",
        frame: (t) => {
          const q = crownArc(dome, lerp(s0, s1, t), 0.004);
          const h = spineH(t);
          return { c: [0, q.p[1] + q.n[1] * h * 0.5, q.p[2] + q.n[2] * h * 0.5], w: q.n, th: [1, 0, 0] };
        },
        halfWidth: (t) => spineH(t) * 0.5 + 0.002,
        halfThick: () => 0.0085,
        plumMask: 0.12,
        edgeBevel: 0.9,
        brushStrength: 0.6,
        paint: (_t, w) => GILT.clone().lerp(GILT_B, smoothstep(0.2, 1, w) * 0.6).lerp(GILT_D, smoothstep(0, -1, w) * 0.5),
      });
      for (let k = 0; k < 7; k++) {
        const q = crownArc(dome, lerp(s0 + 0.08, s1 - 0.08, k / 6), 0.005);
        for (const sx of [-1, 1] as const) g.rivet([sx * 0.018, q.p[1], q.p[2]], [sx * 0.2, q.n[1], q.n[2]], 0.0052, { color: PAL.steelBright, materialType: MAT_METAL, plumMask: 0.1 });
      }
      // the nasal: a gilt T riveted to the brow, its bar down the nose
      const browTop = crownArc(dome, s0 + 0.03, 0.006).p;
      g.blade({
        color: SPANG_G,
        materialType: MAT_BRONZE,
        segs: 8,
        section: "flat",
        frame: (t) => ({ c: [0, lerp(browTop[1], c - 0.05, t), lerp(-browTop[2] + 0.004, HR + 0.036, Math.pow(t, 0.6)) * 1.0], w: [1, 0, 0], th: [0, 0.2, 1] }),
        halfWidth: (t) => lerp(0.016, 0.0115, t) + 0.03 * Math.exp(-Math.pow((t - 0.26) / 0.07, 2)),
        halfThick: () => 0.0052,
        plumMask: 0.12,
        edgeBevel: 0.9,
        paint: (t, w) => GILT.clone().lerp(GILT_B, (1 - Math.abs(w)) * 0.5).lerp(GILT_D, smoothstep(0.75, 1, t) * 0.3),
      });
      for (const sx of [-1, 1] as const) g.rivet([sx * 0.032, lerp(browTop[1], c - 0.05, 0.26), domeR(dome, c + 0.05) + 0.012], [0, 0, 1], 0.0052, { color: PAL.steelBright, materialType: MAT_METAL, plumMask: 0.1 });
      // the lining is sewn in through a row of holes round the rim: its leather edge shows, and the thread
      rimBinding(g, left, 0.14, Math.PI - 0.03, PAL.leather, PAL.leatherLight, 0.0032, MAT_LEATHER);
      rimBinding(g, right, Math.PI + 0.03, TAU - 0.14, PAL.leatherDark, PAL.leather, 0.0032, MAT_LEATHER);
      for (let k = 0; k < 34; k++) {
        const th = 0.22 + (k / 33) * (TAU - 0.44);
        const y = rimY(wrapPi(th)) + 0.011;
        g.slab(0.0042, 0.0125, 0.0042, { color: g.tone(PAL.linen, 0.05), materialType: MAT_HAIR, pos: ring(th, domeR(dome, y) + 0.001, y), rot: [0, th, 0.35], plumMask: 0.1 });
      }
      // the neck guard: its own plate, hung a finger below the bowl on two buckled straps
      const ng = (u: number, v: number, out: THREE.Vector3): THREE.Vector3 => {
        const th = lerp(Math.PI - 1.0, Math.PI + 1.0, u);
        const taper = Math.pow(Math.sin(Math.PI * clamp(u * 0.9 + 0.05, 0, 1)), 0.4);
        const y = c - 0.012 - 0.078 * v * taper;
        const r = HR + 0.024 + 0.05 * Math.pow(v, 1.6);
        return out.set(r * Math.sin(th), y, r * Math.cos(th));
      };
      const TIN = col(SPANG);
      const TIN_B = col(PAL.steelBright);
      g.patch(20, 8, ng, {
        color: g.tone(SPANG, 0.03),
        materialType: MAT_METAL,
        thickness: 0.008,
        innerColor: PAL.leatherDark,
        flip: true,
        plumMask: 0.15,
        edgeBevel: 1.0,
        edgeWidth: 0.12,
        brushStrength: 0.6,
        paint: (u, v) => TIN.clone().lerp(TIN_B, v * 0.4 + vnoise(u * 6, v * 3, 9) * 0.2),
        crease: (_u, v) => -0.4 * (1 - smoothstep(0, 0.12, Math.abs(v - 0.5))),
      });
      const p = new THREE.Vector3();
      for (const u of [0.3, 0.7]) {
        ng(u, 0.3, p);
        const th = lerp(Math.PI - 1.0, Math.PI + 1.0, u);
        const top = ring(th, domeR(dome, c + 0.03) + 0.002, c + 0.03);
        g.ribbon([[p.x, p.y, p.z], ring(th, HR + 0.028, c - 0.004), top], () => radial(th), 0.024, 0.0045, { color: g.tone(PAL.leather, 0.04), materialType: MAT_LEATHER, plumMask: 0.25, samples: 8 });
        g.rivet([top[0], top[1] - 0.006, top[2]], radial(th), 0.0058, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
        g.buckle([p.x * 1.03, p.y + 0.006, p.z * 1.03], radial(th), [0, -1, 0], 0.024, { color: PAL.brass, topColor: PAL.brassBright });
      }
      buildCheeks(g, {
        front: (v) => 0.56 + 0.2 * (1 - smoothstep(0, 0.45, v)),
        rear: (v) => 1.5 - 0.3 * (1 - smoothstep(0, 0.55, v)) - 0.12 * Math.exp(-Math.pow((v - 0.8) / 0.14, 2)),
        yBot: c - 0.142,
        yTop: c + 0.0,
        color: toneHex(SPANG, -0.02),
        bright: PAL.steelBright,
        mat: MAT_METAL,
        hang: "leather",
        edged: PAL.leather,
      });
    },
  },

  // The Italian barbuta: one piece of steel raised from crown to shoulder, the face open in a T, a keel
  // over the skull, the opening stiffened with a riveted border, brass-capped rivets for the lining.
  medieval_barbuta: {
    view: HELM_VIEW,
    build: (g) => {
      const c = 0.208;
      // radius of the shell at a height above the head's middle
      const wallR = (dy: number): number => (dy > 0.05 ? 0.19 * Math.pow(Math.max(0, 1 - Math.pow(clamp((dy - 0.05) / 0.152, 0, 1), 2.05)), 1 / 2.05) : lerp(0.19, 0.181, smoothstep(0.04, -0.12, dy)) + 0.026 * Math.pow(clamp((-0.12 - dy) / 0.088, 0, 1), 1.8));
      // half-angle of the face opening: the eye slot, then the slit down over nose and mouth
      const open = (dy: number): number => {
        const eye = 0.64 * Math.pow(Math.max(0, 1 - Math.pow((dy - 0.02) / 0.03, 2)), 0.42);
        const slit = dy < 0.01 ? 0.2 + 0.07 * smoothstep(-0.08, -0.208, dy) : 0;
        return Math.max(eye, slit);
      };
      // rows crowd round the eye slot so its corners are cut clean
      const rowY = (v: number): number => (v < 0.3 ? lerp(-0.208, -0.012, v / 0.3) : v < 0.56 ? lerp(-0.012, 0.052, (v - 0.3) / 0.26) : 0.052 + 0.15 * (1 - Math.pow(1 - (v - 0.56) / 0.44, 1.9)));
      const STEEL = col(mixHex(PAL.ironDark, PAL.iron, 0.45));
      const STEEL_B = col(PAL.steelBright);
      const STEEL_D = col(mixHex(PAL.ironDark, PAL.blackened, 0.45));
      const keel = (th: number): number => Math.exp(-Math.pow(Math.sin(th) / 0.085, 2));
      g.patch(
        56,
        42,
        (u, v, out) => {
          const dy = rowY(v);
          const o = open(dy);
          const th = lerp(o, TAU - o, u);
          const r = wallR(dy) * (1 + 0.035 * Math.abs(Math.cos(th)) * smoothstep(0.2, 0, dy - 0.05)) + 0.005 * keel(th) * smoothstep(0.03, 0.09, dy);
          out.set(r * Math.sin(th), c + dy, r * Math.cos(th) * 1.04);
        },
        {
          color: PAL.iron,
          materialType: MAT_METAL,
          thickness: 0.012,
          innerColor: PAL.leatherDark,
          plumMask: 0.12,
          brushStrength: 0.6,
          paint: (u, v) => {
            const dy = rowY(v);
            const o = open(dy);
            const th = lerp(o, TAU - o, u);
            // left black from the hammer, the keel and the swell of the skull rubbed bright
            return STEEL.clone()
              .lerp(STEEL_B, keel(th) * smoothstep(0.03, 0.1, dy) * 0.6 + smoothstep(0.1, 0.2, dy) * 0.25 + ringNoise(th, 2.3, dy * 8, 6) * 0.18)
              .lerp(STEEL_D, smoothstep(0.5, 0.9, ringNoise(th, 3.7, dy * 12, 11)) * 0.5 + (1 - smoothstep(-0.208, -0.15, dy)) * 0.3);
          },
          bevel: (u, v) => {
            const dy = rowY(v);
            const atOpening = open(dy) > 0.01 ? 1 - smoothstep(0, 0.03, Math.min(u, 1 - u)) : 0;
            return 0.12 + 0.75 * Math.max(atOpening, 1 - smoothstep(0, 0.03, v));
          },
          crease: (u, v) => 0.3 * smoothstep(0.7, 0.9, ringNoise(lerp(0, TAU, u), 5, v * 14, 19)) * smoothstep(0.5, 0.8, v),
        }
      );
      const edgeAt = (side: 1 | -1, dy: number, lift: number): V3 => {
        const th = side * open(dy);
        const r = wallR(dy) * (1 + 0.035 * Math.abs(Math.cos(th)) * smoothstep(0.2, 0, dy - 0.05)) + lift;
        return [r * Math.sin(th), c + dy, r * Math.cos(th) * 1.04];
      };
      // the border riveted round the opening, and its rivets
      for (const side of [1, -1] as const) {
        const pts: V3[] = [];
        for (const dy of [-0.204, -0.16, -0.11, -0.06, -0.022, -0.009, -0.004, 0.006, 0.02, 0.034, 0.044, 0.049, 0.0505]) pts.push(edgeAt(side, dy, 0.002));
        g.cord(pts, 0.0072, { color: g.tone(PAL.steel, 0.03), topColor: PAL.steelBright, bottomColor: PAL.iron, materialType: MAT_METAL, segs: 44, sides: 6, plumMask: 0.12, bevelBoost: 1.3 });
        for (const dy of [-0.18, -0.13, -0.08, -0.035]) {
          const q = edgeAt(side, dy, 0.003);
          const th = side * (open(dy) + 0.085);
          g.rivet([Math.sin(th) * Math.hypot(q[0], q[2] / 1.04) * 1.004, q[1], Math.cos(th) * Math.hypot(q[0], q[2] / 1.04) * 1.044], radial(th), 0.0058, { color: PAL.steelBright, materialType: MAT_METAL, plumMask: 0.1 });
        }
      }
      // the lining rivets: a row of brass caps round the brow, and the leather they hold showing at the rim
      for (let k = 0; k < 14; k++) {
        const th = 0.34 + (k / 13) * (TAU - 0.68);
        g.rivet([Math.sin(th) * (wallR(0.078) + 0.001), c + 0.078, Math.cos(th) * (wallR(0.078) + 0.001) * 1.04], radial(th, 0.2), 0.0068, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      const hem: V3[] = [];
      for (let i = 0; i <= 30; i++) {
        const th = lerp(0.3, TAU - 0.3, i / 30);
        const r = wallR(-0.208) * (1 + 0.035 * Math.abs(Math.cos(th))) - 0.01;
        hem.push([r * Math.sin(th), 0.008, r * Math.cos(th) * 1.04]);
      }
      g.cord(hem, 0.008, { color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, segs: 40, sides: 5, plumMask: 0.25 });
      // the chin strap, hanging in the opening, buckled
      g.ribbon(
        [
          [-0.15, c - 0.12, 0.06],
          [-0.09, c - 0.185, 0.115],
          [0, c - 0.2, 0.135],
          [0.09, c - 0.185, 0.115],
          [0.15, c - 0.12, 0.06],
        ],
        (t) => [Math.sin((t - 0.5) * 1.6), -0.3, 1],
        0.02,
        0.0045,
        { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.25, samples: 18 }
      );
      g.buckle([0.045, c - 0.196, 0.134], [0.2, -0.2, 1], [1, 0, 0], 0.026, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL });
    },
  },

  // The heart guard of the Republic's poorer soldiers: a hand's-breadth square of bronze beaten up into
  // a boss and a border, on a hide pad, hung on two belts that cross behind and buckle at the ribs.
  pectorale_bronze: {
    view: HARNESS_VIEW,
    build: (g) => {
      const yc = 0.118;
      const half = 0.108;
      const zf = 0.11;
      const R = 0.42;
      const plate = (xm: number, ym: number, lift: number, out: THREE.Vector3): THREE.Vector3 => {
        const a = xm / R;
        return out.set((R + lift) * Math.sin(a), yc + ym, (R + lift) * Math.cos(a) - R + zf);
      };
      const emboss = (xm: number, ym: number): number => {
        const [dx, dy] = [half - Math.abs(xm), half - Math.abs(ym)];
        const dE = Math.min(dx, dy);
        const r = Math.hypot(xm, ym);
        const cx = Math.abs(xm) - 0.068;
        const cy = Math.abs(ym) - 0.068;
        return (
          0.0045 * Math.exp(-Math.pow((dE - 0.016) / 0.0065, 2)) +
          0.009 * Math.pow(Math.max(0, 1 - Math.pow(r / 0.04, 2)), 0.5) +
          0.0045 * Math.exp(-Math.pow((r - 0.057) / 0.006, 2)) +
          0.0055 * Math.exp(-(cx * cx + cy * cy) / 0.00013)
        );
      };
      const BRZ = col(mixHex(PAL.bronze, PAL.bronzeDark, 0.25));
      const BRZ_B = col(mixHex(PAL.bronzeBright, PAL.bronze, 0.3));
      const BRZ_D = col(PAL.bronzeDark);
      const VERD = col(VERDIGRIS);
      g.patch(
        46,
        46,
        (u, v, out) => {
          const [mx, my] = [lerp(-half, half, u), lerp(-half, half, v)];
          plate(mx, my, emboss(mx, my), out);
        },
        {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          thickness: 0.0065,
          innerColor: PAL.bronzeDark,
          plumMask: 0.12,
          brushStrength: 0.6,
          edgeBevel: 1.0,
          edgeWidth: 0.05,
          // bright on the high relief where a sleeve rubs it, dark in the ground of the pattern
          paint: (u, v) => {
            const [mx, my] = [lerp(-half, half, u), lerp(-half, half, v)];
            const e = emboss(mx, my);
            return BRZ.clone()
              .lerp(BRZ_B, clamp(e * 110, 0, 0.75) + vnoise(mx * 14, my * 14, 4) * 0.15)
              .lerp(BRZ_D, clamp(0.4 - e * 120, 0, 0.4) + smoothstep(0.55, 0.9, vnoise(mx * 22 + 3, my * 22, 8)) * 0.3 + smoothstep(-0.02, -0.108, my) * 0.2)
              // verdigris in the ground of the pattern and at the rim
              .lerp(VERD, smoothstep(0.62, 0.68, vnoise(mx * 26 + 7, my * 26, 41)) * clamp(0.45 - e * 120, 0, 0.45) * 1.5);
          },
          crease: (u, v) => {
            const [mx, my] = [lerp(-half, half, u), lerp(-half, half, v)];
            return -clamp(0.55 - emboss(mx, my) * 160, 0, 0.55);
          },
        }
      );
      const P = new THREE.Vector3();
      const on = (xm: number, ym: number, lift: number): V3 => {
        plate(xm, ym, lift, P);
        return [P.x, P.y, P.z];
      };
      // the pad: thick hide a finger wider than the plate all round, the plate sewn to it through holes
      const pad = half + 0.014;
      const HIDE = col(PAL.leather);
      const HIDE_D = col(PAL.leatherDark);
      g.patch(
        10,
        10,
        (u, v, out) => {
          plate(lerp(-pad, pad, u), lerp(-pad, pad, v), -0.007, out);
        },
        {
          color: PAL.leather,
          materialType: MAT_LEATHER,
          thickness: 0.008,
          innerColor: PAL.leatherDark,
          plumMask: 0.25,
          edgeBevel: 0.8,
          edgeWidth: 0.12,
          paint: (u, v) => HIDE.clone().lerp(HIDE_D, vnoise(u * 7, v * 7, 3) * 0.6),
        }
      );
      for (let k = 0; k < 9; k++) {
        const f = lerp(-half + 0.012, half - 0.012, k / 8);
        for (const [xm, ym, rz] of [
          [f, half - 0.006, Math.PI / 2],
          [f, -half + 0.006, Math.PI / 2],
          [half - 0.006, f, 0],
          [-half + 0.006, f, 0],
        ] as const) {
          g.slab(0.012, 0.0036, 0.0036, { color: g.tone(PAL.linen, 0.05), materialType: MAT_HAIR, pos: on(xm, ym, 0.0052), rot: [0, xm / R, rz], plumMask: 0.1 });
        }
      }
      // four rivets on the corner bosses, and a ring at each upper corner for the belts
      for (const sx of [-1, 1] as const) {
        for (const sy of [-1, 1] as const) g.rivet(on(sx * 0.068, sy * 0.068, 0.0095), [sx * 0.16, 0, 1], 0.0058, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // the unseen chest the harness lies on
      const A = 0.158;
      const B = 0.108;
      const up = (_t: number, p: THREE.Vector3): V3 => [p.x / (A * A), Math.max(0, p.y - 0.3) * 60, p.z / (B * B)];
      for (const sx of [-1, 1] as const) {
        const tone = g.tone(sx > 0 ? PAL.leather : PAL.leatherLight, 0.03);
        // a belt: up from the plate's upper corner, over the shoulder, across the back, round the far ribs
        const pts: V3[] = [on(sx * 0.082, half + 0.012, -0.004), [sx * 0.1, 0.305, 0.082], [sx * 0.108, 0.362, 0.006], [sx * 0.094, 0.322, -0.078], [0, 0.198, -B - 0.002], [-sx * 0.104, 0.108, -0.082], [-sx * (A + 0.002), 0.062, 0.0], [-sx * 0.136, 0.048, 0.074]];
        g.ribbon(pts, up, 0.032, 0.0055, { color: tone, materialType: MAT_LEATHER, plumMask: 0.25, samples: 44, crown: 0.15 });
        // its tongue passes a buckle on a short strap riveted to the plate's lower corner
        const bk = on(-sx * 0.118, -half + 0.02, 0.0);
        g.ribbon([on(-sx * 0.07, -half + 0.022, 0.006), on(-sx * 0.1, -half + 0.021, 0.004), bk], () => [-sx * 0.3, 0, 1], 0.03, 0.005, { color: g.tone(PAL.leatherDark, 0.03), materialType: MAT_LEATHER, plumMask: 0.25, samples: 8 });
        g.rivet(on(-sx * 0.078, -half + 0.022, 0.011), [0, 0, 1], 0.0062, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
        g.buckle([-sx * 0.128, 0.05, 0.088], [-sx * 0.55, 0, 0.83], [-sx * 0.83, 0, -0.55], 0.036, { color: PAL.brass, topColor: PAL.brassBright });
        g.ribbon(
          [
            [-sx * 0.124, 0.05, 0.094],
            [-sx * 0.098, 0.046, 0.112],
            [-sx * 0.07, 0.03, 0.118],
          ],
          () => [-sx * 0.3, 0, 1],
          0.026,
          0.005,
          { color: tone, materialType: MAT_LEATHER, plumMask: 0.25, samples: 8 }
        );
        // the upper ring and the belt's end sewn back through it
        g.ring(on(sx * 0.082, half + 0.008, 0.002), [1, 0, 0], 0.013, 0.0036, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 12 });
        g.box(0.03, 0.02, 0.007, 0.002, { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, pos: on(sx * 0.082, half - 0.012, 0.006), rot: [0, (sx * 0.082) / R, 0], plumMask: 0.1, bevelBoost: 1.3 });
        for (const dy of [0.03, 0.045]) g.slab(0.02, 0.0034, 0.0034, { color: PAL.linen, materialType: MAT_HAIR, pos: [sx * 0.086, yc + half + dy, 0.106 - dy * 0.12], rot: [0.1, 0, 0], plumMask: 0.1 });
      }
    },
  },

  // The sword arm's sleeve of iron: a run of lames from shoulder to knuckles, each lapping the one above,
  // riveted to three leathers inside and tied round the arm with thongs. Shown as worn, the elbow eased.
  manica_armguard: {
    view: { yaw: 0.42, pitch: 0.14 },
    build: (g) => {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.07, 0.6, 0), new THREE.Vector3(-0.056, 0.475, 0), new THREE.Vector3(-0.022, 0.325, 0), new THREE.Vector3(0.05, 0.185, 0), new THREE.Vector3(0.112, 0.077, 0), new THREE.Vector3(0.138, 0.03, 0)], false, "centripetal");
      const armR = (s: number): number => lerp(0.082, 0.05, smoothstep(0.05, 0.95, s)) + 0.008 * Math.exp(-Math.pow((s - 0.5) / 0.08, 2));
      const lames = 15;
      const s0 = 0.085;
      const s1 = 0.9;
      const step = (s1 - s0) / lames;
      const phiMax = 1.95;
      const IRON_B = col(PAL.ironBright);
      const IRON_D = col(PAL.ironDark);
      // the padded sleeve the lames are worn over
      g.patch(
        14,
        26,
        (u, v, out) => {
          const s = lerp(0.03, 0.93, v);
          const f = limbFrame(curve, s);
          const q = limbPt(f, lerp(-Math.PI, Math.PI, u), armR(s) - 0.008 + 0.003 * Math.abs(Math.sin(v * 26 * Math.PI)));
          out.set(q[0], q[1], q[2]);
        },
        {
          color: PAL.linenShade,
          bottomColor: PAL.linenDark,
          materialType: MAT_TEXTILE,
          closeU: true,
          flip: true,
          thickness: 0.006,
          innerColor: PAL.linenDark,
          plumMask: 0.15,
          edgeBevel: 0.3,
          crease: (_u, v) => -0.35 * (1 - Math.abs(Math.sin(v * 26 * Math.PI))),
        }
      );
      // the shoulder plate: broader than the rest, its upper edge rolled
      const lame = (sa: number, sb: number, extra: number, tone: string, seed: number, phi = phiMax): void => {
        g.patch(
          14,
          3,
          (u, v, out) => {
            const s = lerp(sa, sb, v);
            const f = limbFrame(curve, s);
            const ph = lerp(-phi, phi, u);
            // its upper edge lies over the lame above, its lower edge is tucked under the lame below
            const q = limbPt(f, ph, armR(s) + 0.004 + extra + 0.0075 * (1 - v) - 0.004 * Math.pow(Math.abs(u * 2 - 1), 3));
            out.set(q[0], q[1], q[2]);
          },
          {
            color: tone,
            materialType: MAT_METAL,
            thickness: 0.0062,
            innerColor: PAL.leatherDark,
            flip: true,
            plumMask: 0.14,
            brushStrength: 0.6,
            edgeBevel: 1.0,
            edgeWidth: 0.2,
            paint: (u, v) => col(tone).lerp(IRON_B, Math.exp(-Math.pow((u - 0.42) / 0.16, 2)) * 0.45 + vnoise(u * 8, seed * 3.1, seed) * 0.15).lerp(IRON_D, v * 0.5 + smoothstep(0.6, 0.9, vnoise(u * 11 + 4, seed * 1.7, seed + 3)) * 0.3),
            crease: (_u, v) => -0.5 * smoothstep(0.6, 1, v),
          }
        );
      };
      lame(0.012, s0 + step * 0.35, 0.01, g.tone(PAL.iron, 0.03), 40, 2.2);
      for (let i = 0; i < lames; i++) {
        const sa = s0 + i * step;
        lame(sa, sa + step * 1.42, 0, g.tone(i % 2 ? PAL.iron : mixHex(PAL.iron, PAL.steel, 0.5), 0.035), i);
        // the rivets of the three leathers, brass-headed
        const f = limbFrame(curve, sa + step * 0.45);
        for (const ph of [-1.45, 0, 1.45]) g.rivet(limbPt(f, ph, armR(sa) + 0.0105), limbNormal(f, ph), 0.0054, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // the hand plate: one broad lame over the knuckles
      lame(s1 + step * 0.2, 0.995, -0.002, g.tone(PAL.steel, 0.03), 60, 1.5);
      // the brass edging of the shoulder plate
      const roll: V3[] = [];
      for (let i = 0; i <= 16; i++) {
        const f = limbFrame(curve, 0.012);
        roll.push(limbPt(f, lerp(-2.2, 2.2, i / 16), armR(0.012) + 0.02));
      }
      g.cord(roll, 0.0058, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, segs: 32, sides: 6, plumMask: 0.12, bevelBoost: 1.3 });
      // thongs tie it shut round the inside of the arm, each knotted with its ends hanging
      for (const s of [0.14, 0.34, 0.56, 0.78]) {
        const f = limbFrame(curve, s);
        const r = armR(s) + 0.006;
        const tie: V3[] = [];
        for (let i = 0; i <= 8; i++) tie.push(limbPt(f, lerp(phiMax - 0.08, TAU - phiMax + 0.08, i / 8), r - 0.004));
        g.cord(tie, 0.0038, { color: g.tone(PAL.leather, 0.05), materialType: MAT_LEATHER, segs: 12, sides: 5, plumMask: 0.2 });
        const k = limbPt(f, Math.PI, r - 0.002);
        g.blob(k, [0.008, 0.007, 0.007], { color: PAL.leatherLight, materialType: MAT_LEATHER, segs: 6, plumMask: 0.2 });
        for (const d of [-1, 1] as const) {
          g.cord([k, [k[0] + d * 0.012, k[1] - 0.022, k[2] - 0.008], [k[0] + d * 0.016, k[1] - 0.046, k[2] - 0.004]], (t) => lerp(0.0036, 0.0025, t), { color: PAL.leather, materialType: MAT_LEATHER, segs: 5, sides: 4, plumMask: 0.2 });
        }
        for (const ph of [phiMax - 0.12, -(phiMax - 0.12)]) g.ring(limbPt(f, ph, r + 0.003), limbNormal(f, ph + Math.PI / 2), 0.0078, 0.0026, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
      }
    },
  },

  // The net-man's only armour: a tall plate of bronze on the left shoulder, wrapped round the upper arm
  // below and flared out above to guard neck and face, a trident beaten up on it, strapped under the arm.
  galerus_shoulder: {
    view: HARNESS_VIEW,
    build: (g) => {
      const top = 0.5;
      const armR = 0.09;
      const phiMax = (v: number): number => 1.72 * Math.pow(Math.sin(Math.PI * clamp(v * 0.86 + 0.07, 0, 1)), 0.2);
      // the plate's radius: close on the arm, then leaning out from the shoulder to a rolled lip
      const plateR = (y: number): number => armR + 0.012 + 0.012 * smoothstep(0.27, 0.36, y) + 0.06 * Math.pow(clamp((y - 0.36) / 0.14, 0, 1), 2.1);
      const BRZ = col(mixHex(PAL.bronze, PAL.bronzeDark, 0.3));
      const BRZ_B = col(mixHex(PAL.bronzeBright, PAL.bronze, 0.4));
      const BRZ_D = col(PAL.bronzeDark);
      const VERD = col(VERDIGRIS);
      // the trident and the medallion ring, beaten up from behind
      const emboss = (x: number, y: number): number => {
        const ring = 0.004 * Math.exp(-Math.pow((Math.hypot(x, y - 0.355) - 0.07) / 0.006, 2));
        const border = 0.0045 * Math.exp(-Math.pow((0.5 - 0.022 - y) / 0.007, 2)) + 0.004 * Math.exp(-Math.pow((y - 0.03) / 0.007, 2));
        return ring + border;
      };
      g.patch(
        36,
        36,
        (u, v, out) => {
          const y = lerp(0.006, top, v);
          const th = lerp(-phiMax(v), phiMax(v), u);
          const r = plateR(y) + emboss(th * plateR(y), y);
          out.set(r * Math.sin(th), y, r * Math.cos(th));
        },
        {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          thickness: 0.0075,
          innerColor: PAL.bronzeDark,
          plumMask: 0.12,
          brushStrength: 0.6,
          edgeBevel: 1.0,
          edgeWidth: 0.05,
          paint: (u, v) => {
            const y = lerp(0.006, top, v);
            const th = lerp(-phiMax(v), phiMax(v), u);
            const e = emboss(th * plateR(y), y);
            // the flare is rubbed bright where it has turned blows; the arm part is dull with handling
            return BRZ.clone()
              .lerp(BRZ_B, clamp(e * 130, 0, 0.7) + smoothstep(0.3, 0.5, y) * 0.3 + vnoise(th * 5, y * 12, 4) * 0.18)
              .lerp(BRZ_D, smoothstep(0.55, 0.9, vnoise(th * 7 + 3, y * 18, 9)) * 0.3 + (1 - smoothstep(0, 0.1, y)) * 0.3)
              // verdigris in the hollow of the flare and along the foot, in patches with an edge
              .lerp(VERD, smoothstep(0.6, 0.66, vnoise(th * 9 + 5, y * 24, 31)) * Math.max(1 - smoothstep(0.02, 0.2, y), smoothstep(0.38, 0.47, y) * 0.6) * 0.7);
          },
          crease: (u, v) => {
            const y = lerp(0.006, top, v);
            const th = lerp(-phiMax(v), phiMax(v), u);
            const x = th * plateR(y);
            const e0 = emboss(x, y);
            return -clamp((Math.max(emboss(x, y - 0.008), emboss(x, y + 0.008), emboss(x - 0.008, y), emboss(x + 0.008, y)) - e0) * 170, 0, 0.6);
          },
        }
      );
      const on = (th: number, y: number, lift: number): V3 => ring(th, plateR(y) + lift, y);
      // the trident: shaft, crossbar and three barbed tines, soldered on in the round
      const tri = { color: PAL.bronzeBright, topColor: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, bevelBoost: 1.3 } as const;
      const X = (x: number, y: number): number => x / plateR(y);
      g.cord([on(X(0, 0.3), 0.3, 0.003), on(X(0, 0.35), 0.35, 0.003), on(X(0, 0.375), 0.375, 0.003)], 0.0056, { ...tri, segs: 6, sides: 5 });
      g.cord([on(X(-0.034, 0.385), 0.385, 0.003), on(X(-0.03, 0.372), 0.372, 0.003), on(X(0, 0.368), 0.368, 0.003), on(X(0.03, 0.372), 0.372, 0.003), on(X(0.034, 0.385), 0.385, 0.003)], 0.0052, { ...tri, segs: 10, sides: 5 });
      for (const x of [-0.034, 0, 0.034]) {
        g.cord([on(X(x, 0.37), 0.376, 0.003), on(X(x, 0.4), 0.4, 0.003), on(X(x, 0.416), 0.416, 0.003)], (t) => lerp(0.005, 0.0022, t), { ...tri, segs: 6, sides: 5 });
        for (const d of [-1, 1] as const) g.cord([on(X(x, 0.41), 0.412, 0.003), on(X(x + d * 0.009, 0.4), 0.4, 0.003)], (t) => lerp(0.0032, 0.0016, t), { ...tri, segs: 3, sides: 4 });
      }
      // the rim: rolled over a wire all round
      const rim: V3[] = [];
      for (let i = 0; i <= 30; i++) rim.push(on(phiMax(i / 30) + 0.004, lerp(0.006, top, i / 30), -0.003));
      for (let i = 1; i <= 16; i++) rim.push(on(lerp(phiMax(1), -phiMax(1), i / 16), top + 0.002, -0.003));
      for (let i = 1; i <= 30; i++) rim.push(on(-phiMax(1 - i / 30) - 0.004, lerp(top, 0.006, i / 30), -0.003));
      for (let i = 1; i <= 16; i++) rim.push(on(lerp(-phiMax(0), phiMax(0), i / 16), 0.006, -0.003));
      g.cord(rim, 0.0078, { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 120, sides: 6, plumMask: 0.12, bevelBoost: 1.3 });
      // rivets that hold the lining, round the edge
      for (let k = 0; k < 9; k++) {
        const v = lerp(0.08, 0.92, k / 8);
        for (const sgn of [-1, 1] as const) g.rivet(on(sgn * (phiMax(v) - 0.14), lerp(0.006, top, v), 0.0005), radial(sgn * (phiMax(v) - 0.14)), 0.0056, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // the lining: quilted linen, showing behind
      g.patch(
        16,
        12,
        (u, v, out) => {
          const y = lerp(0.02, top - 0.02, v);
          const th = lerp(-phiMax(v) + 0.06, phiMax(v) - 0.06, u);
          const r = plateR(y) - 0.0085 - 0.004 * Math.abs(Math.sin(u * 8 * Math.PI)) * Math.abs(Math.sin(v * 6 * Math.PI));
          out.set(r * Math.sin(th), y, r * Math.cos(th));
        },
        { color: PAL.linenShade, bottomColor: PAL.linenDark, materialType: MAT_TEXTILE, flip: true, thickness: 0.004, innerColor: PAL.linenDark, plumMask: 0.15, edgeBevel: 0.3 }
      );
      // two straps under the arm, buckled, and the long strap that passes across the chest to the far armpit
      for (const y of [0.09, 0.2]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 14; i++) {
          const th = lerp(phiMax(y / top) - 0.1, TAU - phiMax(y / top) + 0.1, i / 14);
          pts.push(ring(th, armR + 0.004 + 0.012 * Math.cos(th), y + 0.01 * Math.sin((i / 14) * Math.PI)));
        }
        g.ribbon(pts, (t) => radial(lerp(phiMax(y / top) - 0.1, TAU - phiMax(y / top) + 0.1, t)), 0.028, 0.005, { color: g.tone(PAL.leather, 0.04), materialType: MAT_LEATHER, plumMask: 0.25, samples: 24 });
        g.buckle(ring(Math.PI - 0.5, armR + 0.004, y + 0.008), radial(Math.PI - 0.5), [Math.cos(Math.PI - 0.5), 0, -Math.sin(Math.PI - 0.5)], 0.03, { color: PAL.brass, topColor: PAL.brassBright });
        for (const sgn of [-1, 1] as const) g.rivet(on(sgn * (phiMax(y / top) - 0.3), y, 0.0005), radial(sgn * (phiMax(y / top) - 0.3)), 0.0072, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      g.ribbon(
        [on(-1.2, 0.31, -0.012), [-0.16, 0.28, -0.03], [-0.22, 0.17, -0.1], [-0.16, 0.06, -0.17], [-0.03, 0.03, -0.19], [0.1, 0.07, -0.15], [0.14, 0.2, -0.07], on(1.25, 0.31, -0.012)],
        (_t, p) => [p.x * 0.5, 0.5, p.z * 0.5 - 0.02],
        0.026,
        0.005,
        { color: g.tone(PAL.leatherDark, 0.04), materialType: MAT_LEATHER, plumMask: 0.25, samples: 40 }
      );
    },
  },
};
