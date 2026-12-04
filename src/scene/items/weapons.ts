// Inventory items: the catalog's "weapons" category: the arms no figure wears (the worn ones are built in
// ../armory). See ./itemKit for the conventions every item follows.
//
// Blades and shafted arms are posed as the gear icons pose them: built standing along +Y with a flat toward
// the viewer (+Z), then leant 45 degrees so the point is up and toward +X, the lowest point on the table.
// A long arm is a portrait of its head: the head a quarter to a third of the length, the shaft stout.
import * as THREE from "three";
import { BoneGeometryBuilder, type PartColorSpec } from "../romanCharacterRig";
import {
  aimY,
  clamp,
  col,
  GearSculptor,
  mixHex,
  ITEM_REST_Y,
  lerp,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_TEXTILE,
  MAT_WOOD_Z,
  PAL,
  ringNoise,
  smoothstep,
  toneHex,
  turned,
  vnoise,
  type BladeSection,
  type ItemSet,
  type ItemView,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;
/** a taper that can never go negative at the very tip (floating point puts 1 - x a hair below zero) */
const ppow = (x: number, p: number): number => Math.pow(Math.max(0, x), p);

/** The view every leaning arm is drawn from, the same as the worn weapons' icons. */
const ARM: ItemView = { yaw: 0, pitch: 0.05 };
/** The lean itself: a piece's own +Y (its point) carried up and to the right. */
const LEAN = Math.PI / 4;
/** In a leaning piece's own space, the way a thong or a pennon hangs (the world's down). */
const hangOf = (lean: number): V3 => [Math.sin(lean), -Math.cos(lean), 0];
const HANG = hangOf(LEAN);

// colours the two palettes have no word for (dulled, and kin to their neighbours)
const C = {
  /** old vine wood: grey-brown, stringy */
  vine: "#7a5a40",
  vineDark: "#4c3626",
  vineLight: "#a07e5c",
  /** cornel, the javelin wood: a dark red-brown, close and hard */
  cornel: "#80523f",
  cornelDark: "#4f3128",
  cornelLight: "#a37661",
  /** seasoned ash and oak as they come out under the grade: quiet greyed browns, never orange */
  ashQ: "#9d835f",
  ashQDark: "#765e43",
  ashQLight: "#bda580",
  oakQ: "#765a42",
  oakQDark: "#4f3b2b",
  oakQLight: "#98795a",
  /** hide tanned and handled: dull umber rather than the palette's orange-leaning browns */
  hideQ: "#6a4b36",
  hideQLight: "#8a6a50",
  hideQDark: "#41301f",
  /** raw hide, pale and dry, dulled from the palette's */
  rawQ: "#9a8368",
  /** bronze that has lain in the ground: green in the crevices */
  patina: "#6c7b5e",
  /** a grip of bone stained with madder */
  stained: "#6e3a30",
  stainedLight: "#86493b",
  stainedDark: "#562822",
  /** very pale seasoned ash */
  paleAsh: "#cdab7f",
  /** lead, and the pale bloom it grows */
  leadPale: "#a4a7a4",
  leadDark: "#53575c",
  /** feather greys */
  goose: "#d8d0c0",
  gooseDark: "#8f8676",
} as const;

// --- posing -----------------------------------------------------------------------------------------

/**
 * A builder that holds everything built into it, turned and moved as one, until it is flushed into the
 * item's own builder. It lets a piece be modelled upright in its own space and then leant, and lets the
 * whole be set down on the table once its extent is known.
 */
class PoseBuilder extends BoneGeometryBuilder {
  readonly box = new THREE.Box3();
  private readonly held: { geo: THREE.BufferGeometry; spec: PartColorSpec }[] = [];
  private readonly turn = new THREE.Quaternion();
  private readonly move = new THREE.Vector3();

  private readonly k: number;

  constructor(rot: V3, pos: V3, k = 1) {
    super(ITEM_REST_Y);
    this.k = k;
    this.turn.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], "XYZ"));
    this.move.set(pos[0], pos[1], pos[2]);
  }

  override addGeometry(src: THREE.BufferGeometry, spec: PartColorSpec): void {
    // a rigid pose composes with a part's own move, turn and scale: only the first two change
    const p = new THREE.Vector3(spec.pos?.[0] ?? 0, spec.pos?.[1] ?? 0, spec.pos?.[2] ?? 0).multiplyScalar(this.k).applyQuaternion(this.turn).add(this.move);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(spec.rot?.[0] ?? 0, spec.rot?.[1] ?? 0, spec.rot?.[2] ?? 0, "XYZ")).premultiply(this.turn);
    const e = new THREE.Euler().setFromQuaternion(q, "XYZ");
    const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3((spec.scale?.[0] ?? 1) * this.k, (spec.scale?.[1] ?? 1) * this.k, (spec.scale?.[2] ?? 1) * this.k));
    const pos = src.getAttribute("position");
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) this.box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m));
    this.held.push({ geo: src, spec: { ...spec, pos: [p.x, p.y, p.z], rot: [e.x, e.y, e.z], scale: [(spec.scale?.[0] ?? 1) * this.k, (spec.scale?.[1] ?? 1) * this.k, (spec.scale?.[2] ?? 1) * this.k] } });
  }

  flush(target: BoneGeometryBuilder, offset: V3): void {
    for (const { geo, spec } of this.held) {
      const p = spec.pos as V3;
      target.addGeometry(geo, { ...spec, pos: [p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]] }, true);
    }
    this.held.length = 0;
  }
}

/**
 * Build a piece in its own upright space and add it leant (or turned any way). With `settle` (the
 * default) the whole is then set down: lowest point on the table, centred on the origin.
 */
function posed(g: GearSculptor, build: (w: GearSculptor) => void, o: { rot?: V3; pos?: V3; settle?: boolean; scale?: number } = {}): void {
  const pb = new PoseBuilder(o.rot ?? [0, 0, -LEAN], o.pos ?? [0, 0, 0], o.scale ?? 1);
  build(new GearSculptor(pb, 1 + Math.floor(g.rnd() * 99991)));
  const b = pb.box;
  pb.flush(g.b, (o.settle ?? true) ? [-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2] : [0, 0, 0]);
}

// --- tubes with a surface of their own: gnarled wood, plied cord ----------------------------------------

interface TubeSpec extends PartColorSpec {
  sides?: number;
  /** flatten the section along its facing axis (1 is round) */
  flat?: number;
  /** the way angle 0 of the section faces where the tube starts (default +Z, the viewer) */
  face?: V3;
  /** leave the ends open (they are buried in something) */
  open?: boolean;
  /** metres added to the radius at t along and angle th round */
  relief?: (t: number, th: number) => number;
  paint?: (t: number, th: number, p: THREE.Vector3) => THREE.Color | null;
  crease?: (t: number, th: number) => number;
  bevel?: (t: number, th: number) => number;
}

/**
 * A tube along any path, sampled directly (never through a fitted curve), with per-vertex paint, relief
 * and wear, and flat caps. The section is carried along the path without twisting.
 */
function tube(g: GearSculptor, rows: number, at: (t: number, out: THREE.Vector3) => void, radius: number | ((t: number) => number), spec: TubeSpec): void {
  const rf = typeof radius === "number" ? (): number => radius : radius;
  const centre: THREE.Vector3[] = [];
  for (let j = 0; j <= rows; j++) {
    const p = new THREE.Vector3();
    at(j / rows, p);
    centre.push(p);
  }
  const N: THREE.Vector3[] = [];
  const B: THREE.Vector3[] = [];
  const T = new THREE.Vector3();
  let prev = new THREE.Vector3(spec.face?.[0] ?? 0, spec.face?.[1] ?? 0, spec.face?.[2] ?? 1);
  for (let j = 0; j <= rows; j++) {
    T.subVectors(centre[Math.min(rows, j + 1)], centre[Math.max(0, j - 1)]).normalize();
    const n = prev.clone().addScaledVector(T, -prev.dot(T));
    if (n.lengthSq() < 1e-8) n.set(T.y, T.z, T.x).addScaledVector(T, -(T.y * T.x + T.z * T.y + T.x * T.z));
    n.normalize();
    N.push(n);
    B.push(new THREE.Vector3().crossVectors(T, n));
    prev = n;
  }
  const cap = spec.open ? 0 : 1;
  const nv = rows + cap * 2;
  const sides = spec.sides ?? 6;
  const flat = spec.flat ?? 1;
  const rowOf = (v: number): number => clamp(Math.round(v * nv) - cap, 0, rows);
  const onCap = (v: number): boolean => {
    const j = Math.round(v * nv);
    return cap === 1 && (j === 0 || j === nv);
  };
  g.patch(
    sides,
    nv,
    (u, v, out) => {
      const j = rowOf(v);
      const t = j / rows;
      const th = u * TAU;
      const r = onCap(v) ? 0 : Math.max(0, rf(t) + (spec.relief ? spec.relief(t, th) : 0));
      out.copy(centre[j]).addScaledVector(N[j], Math.cos(th) * r * flat).addScaledVector(B[j], Math.sin(th) * r);
    },
    {
      ...spec,
      closeU: true,
      paint: spec.paint ? (u, v, p) => spec.paint!(rowOf(v) / rows, u * TAU, p) : undefined,
      crease: spec.crease ? (u, v) => spec.crease!(rowOf(v) / rows, u * TAU) : undefined,
      bevel: (u, v) => (spec.bevel ? spec.bevel(rowOf(v) / rows, u * TAU) : 0.22),
    }
  );
}

/** A tube through points (a smooth curve is fitted), for limbs, thongs and loops that need paint. */
function limb(g: GearSculptor, pts: readonly V3[], radius: number | ((t: number) => number), spec: TubeSpec & { rows?: number }): void {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal");
  curve.arcLengthDivisions = Math.max(200, pts.length * 30);
  tube(g, spec.rows ?? pts.length * 4, (t, out) => curve.getPointAt(t, out), radius, spec);
}

/**
 * Plied cord: two or three strands laid round one another along a path, each its own tone. Thick enough
 * to show its lay at 300 px; at 56 px it is one line of the strands' mean.
 */
function rope(g: GearSculptor, pts: readonly V3[], R: number, o: { colors: readonly string[]; pitch?: number; mat?: number; up?: V3; taper?: (t: number) => number }): void {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal");
  curve.arcLengthDivisions = Math.max(200, pts.length * 30);
  const len = curve.getLength();
  const pitch = o.pitch ?? R * 5.5;
  const n = Math.max(10, Math.ceil((len / pitch) * 7));
  const centre: THREE.Vector3[] = [];
  for (let j = 0; j <= n; j++) centre.push(curve.getPointAt(j / n));
  const N: THREE.Vector3[] = [];
  const B: THREE.Vector3[] = [];
  const T = new THREE.Vector3();
  let prev = new THREE.Vector3(o.up?.[0] ?? 0, o.up?.[1] ?? 1, o.up?.[2] ?? 0);
  for (let j = 0; j <= n; j++) {
    T.subVectors(centre[Math.min(n, j + 1)], centre[Math.max(0, j - 1)]).normalize();
    const nn = prev.clone().addScaledVector(T, -prev.dot(T));
    if (nn.lengthSq() < 1e-8) nn.set(T.y, T.z, T.x).addScaledVector(T, -(T.y * T.x + T.z * T.y + T.x * T.z));
    nn.normalize();
    N.push(nn);
    B.push(new THREE.Vector3().crossVectors(T, nn));
    prev = nn;
  }
  const plies = o.colors.length;
  const tp = o.taper ?? ((): number => 1);
  for (let k = 0; k < plies; k++) {
    tube(
      g,
      n,
      (t, out) => {
        const j = Math.round(t * n);
        const ph = ((t * len) / pitch) * TAU + (k / plies) * TAU;
        const off = R * 0.46 * tp(t);
        out.copy(centre[j]).addScaledVector(N[j], Math.cos(ph) * off).addScaledVector(B[j], Math.sin(ph) * off);
      },
      (t) => R * 0.62 * tp(t),
      { color: o.colors[k], materialType: o.mat ?? MAT_HAIR, sides: 4, plumMask: 0.2, bevel: () => 0.3 }
    );
  }
}

// --- timber -------------------------------------------------------------------------------------------

interface HaftSpec {
  color: string;
  dark?: string;
  light?: string;
  seed: number;
  /** radius at the top, when the shaft tapers */
  r1?: number;
  segs?: number;
  /** stretches the hand has polished pale: [from, to] heights */
  polish?: readonly (readonly [number, number])[];
}

/**
 * A hand-shaved shaft along +Y: never a ruled cylinder. Nine facets left by the drawknife, each its own
 * tone, the grain in long streaks down its length, a few pale cut scars and dark knots, rubbed pale where
 * a hand rides.
 */
function haft(w: GearSculptor, y0: number, y1: number, r: number, o: HaftSpec): void {
  const n = Math.max(5, Math.round((y1 - y0) / 0.06));
  const prof: [number, number][] = [[0, y0]];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    prof.push([lerp(r, o.r1 ?? r, t) * (1 + (vnoise(t * 4.3, o.seed * 1.7, o.seed) - 0.5) * 0.07), lerp(y0, y1, t)]);
  }
  prof.push([0, y1]);
  const B = col(o.color);
  const D = col(o.dark ?? toneHex(o.color, -0.12));
  const L = col(o.light ?? toneHex(o.color, 0.1));
  const FACETS = 9;
  // two or three knots where a side shoot was shaved off, and a few scars the drawknife left
  const knots: [number, number][] = [];
  for (let k = 0; k < 3; k++) knots.push([vnoise(k * 3.7, o.seed, 2) * TAU, lerp(y0, y1, 0.15 + 0.7 * vnoise(k * 1.9, o.seed + 3, 4))]);
  const knotAt = (th: number, y: number): number => {
    let s = 0;
    for (const [a, ky] of knots) {
      const d = Math.atan2(Math.sin(th - a), Math.cos(th - a));
      s += Math.exp(-(d * d) / 0.05 - Math.pow((y - ky) / 0.012, 2));
    }
    return s;
  };
  const rAtY = (y: number): number => lerp(r, o.r1 ?? r, clamp((y - y0) / Math.max(1e-4, y1 - y0), 0, 1));
  turned(w, prof, {
    color: o.color,
    materialType: MAT_WOOD_Z,
    segs: o.segs ?? FACETS,
    rows: (n + 2) * 3,
    wobble: 0.018,
    plumMask: 0.12,
    brushStrength: 0.6,
    relief: (_v, th) => 0.0011 * knotAt(th, lerp(y0, y1, _v)),
    paint: (_v, th, y) => {
      // each facet of the shaft is its own stripe of grain: a tone of its own, drifting slowly along it
      const nf = o.segs ?? FACETS;
      const f = Math.round((th / TAU) * nf) % nf;
      const ft = vnoise(f * 7.3 + 0.5, o.seed, 1) - 0.5;
      const c = B.clone();
      c.lerp(D, clamp(0.4 + ft * 1.5 + (vnoise(f * 3.1, y * 11, o.seed + 2) - 0.5) * 0.9, 0, 1) * 0.8);
      c.lerp(L, smoothstep(0.55, 0.9, ringNoise(th, 3.6, y * 9, o.seed + 7)) * 0.55 + clamp(-ft * 1.2, 0, 0.4));
      // a scar: a short pale cut across the grain
      c.lerp(L, 0.5 * smoothstep(0.86, 0.93, ringNoise(th, 6, y * 70, o.seed + 13)));
      c.lerp(D, Math.min(1, knotAt(th, y)) * 0.8);
      for (const [a, b] of o.polish ?? []) c.lerp(L, 0.5 * smoothstep(a - 0.02, a + 0.02, y) * (1 - smoothstep(b - 0.02, b + 0.02, y)));
      return c;
    },
    });
  // built, not painted: two checks the seasoning split along the grain, and a pair of shaved-off knots
  // with their pale cut faces, all on the side toward the viewer where they can be seen
  const span = y1 - y0;
  for (let k = 0; k < 2; k++) {
    const a = (vnoise(k * 5.3 + 1, o.seed, 8) - 0.5) * 1.5 + (k ? 0.5 : -0.4);
    const yc = y0 + span * (0.22 + 0.5 * vnoise(k * 2.1 + 4, o.seed + 1, 3));
    const len = Math.min(0.1, span * 0.2);
    const pts: V3[] = [];
    for (let i = 0; i <= 5; i++) {
      const yy = yc + (i / 5 - 0.5) * len;
      const aa = a + 0.05 * Math.sin(i * 1.7 + k + o.seed);
      const rr = rAtY(yy) + 0.0003;
      pts.push([Math.sin(aa) * rr, yy, Math.cos(aa) * rr]);
    }
    w.cord(pts, (t) => 0.0008 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05, 0, 1)) + 0.0002, { color: toneHex(o.dark ?? o.color, -0.06), materialType: MAT_WOOD_Z, segs: 10, sides: 4, plumMask: 0.1 });
  }
  for (let k = 0; k < 2; k++) {
    const a = (k ? 0.75 : -0.6) + (vnoise(k * 3.3, o.seed, 6) - 0.5) * 0.4;
    const yk = y0 + span * (k ? 0.64 : 0.31);
    const rr = rAtY(yk);
    const kr = Math.max(0.0035, rr * 0.27);
    w.blob([Math.sin(a) * rr, yk, Math.cos(a) * rr], [kr * 1.15, kr * 1.5, kr * 0.5], { color: o.dark ?? toneHex(o.color, -0.08), topColor: o.light ?? toneHex(o.color, 0.1), materialType: MAT_WOOD_Z, rot: [0, a, 0], segs: 7, plumMask: 0.1 });
  }
}

/** A whipped binding round a shaft, turn by turn: hide, rawhide, cord or sinew. */
function whipping(w: GearSculptor, y0: number, y1: number, r: number, o: { color: string; light?: string; dark?: string; mat?: number; pitch?: number; proud?: number; scale?: V3 }): void {
  const turns = Math.max(2, Math.round((y1 - y0) / (o.pitch ?? 0.013)));
  const h = (y1 - y0) / turns / 2;
  const proud = o.proud ?? 0.0042;
  const gp: [number, number][] = [[r, y0]];
  for (let i = 0; i < turns; i++) {
    const y = lerp(y0, y1, (i + 0.5) / turns);
    gp.push([r + proud * 0.3, y - h * 0.85], [r + proud, y], [r + proud * 0.3, y + h * 0.85]);
  }
  gp.push([r, y1]);
  w.lathe(gp, 10, { color: o.color, topColor: o.light ?? toneHex(o.color, 0.07), bottomColor: o.dark ?? toneHex(o.color, -0.09), materialType: o.mat ?? MAT_LEATHER, scale: o.scale, bevelBoost: 1.2, plumMask: 0.12 });
}

/** A strap wound round a shaft in a long spiral (two of them, opposite hands, make a cross-lashing). */
function spiral(w: GearSculptor, y0: number, y1: number, r: number, turns: number, phase: number, width: number, thick: number, spec: PartColorSpec): void {
  const n = Math.max(12, Math.round(Math.abs(turns) * 16));
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = phase + t * turns * TAU;
    pts.push([Math.sin(a) * r, lerp(y0, y1, t), Math.cos(a) * r]);
  }
  w.ribbon(pts, (_t, p) => [p.x, 0, p.z], width, thick, { ...spec, samples: n, polyline: true });
}

/** A thong's loose end, hanging. */
function tail(w: GearSculptor, from: V3, hang: V3, len: number, r: number, spec: PartColorSpec, sway = 0.25): void {
  const side: V3 = [-hang[1], hang[0], 0];
  w.cord(
    [
      from,
      [from[0] + hang[0] * len * 0.45 + side[0] * len * sway, from[1] + hang[1] * len * 0.45 + side[1] * len * sway, from[2] + 0.004],
      [from[0] + hang[0] * len + side[0] * len * sway * 0.4, from[1] + hang[1] * len + side[1] * len * sway * 0.4, from[2] + 0.002],
    ],
    (t) => r * (1 - 0.25 * t),
    { plumMask: 0.12, ...spec, segs: 8, sides: 5 }
  );
}

// --- iron and bronze ----------------------------------------------------------------------------------

const STEEL = col(PAL.steel);
const STEEL_BRIGHT = col(PAL.steelBright);
const IRON_DARK = col(PAL.ironDark);
const BRONZE = col("#8b7549");
const BRONZE_BRIGHT = col("#b39d68");
const BRONZE_DARK = col("#5d4a31");

/**
 * Forged steel as it comes off the grindstone: a cool mid grey on the flats with the hammer's facets and
 * pits left in it, the bevels ground bright to a clean line at the edge, the end by the guard or socket
 * dark with scale and tempered to a straw-brown that cools to blue, the point polished.
 */
function steelPaint(seed: number, scaleTo = 0.12): (t: number, w: number) => THREE.Color {
  const FLAT = col("#69737d");
  const EDGE = col("#bcc4ca");
  const STRAW = col("#8a7a62");
  return (t, w) => {
    const a = Math.abs(w);
    // flats cool, bevels bright; the step between them is steep so the facet reads as a ground face
    const c = FLAT.clone().lerp(EDGE, smoothstep(0.5, 0.98, a) * 0.95 + smoothstep(0.78, 1, t) * 0.12);
    // hammer facets and pits, large and low on the flats
    c.multiplyScalar(0.9 + 0.2 * vnoise(t * 14, w * 1.6 + 4, seed) + 0.06 * (vnoise(t * 3, w * 7 + 1, seed + 5) - 0.5));
    c.lerp(IRON_DARK, smoothstep(0.84, 0.92, vnoise(t * 26, w * 4 + 9, seed + 7)) * 0.4 * (1 - a));
    // the tempering colours: straw near the heavy end, then blue-grey, then bright
    c.lerp(STRAW, (1 - smoothstep(0.02, scaleTo * 2.4, t)) * 0.45 * (1 - a * 0.6));
    return c.lerp(IRON_DARK, (1 - smoothstep(0, scaleTo, t)) * 0.55);
  };
}

/** Iron fittings share one spec: forged grey, edges rubbed bright, dark underneath. */
const IRON_FIT = { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, bevelBoost: 1.3, plumMask: 0.1 } as const;
const BRONZE_FIT = { color: "#8b7549", topColor: "#b39d68", bottomColor: "#5d4a31", materialType: MAT_BRONZE, bevelBoost: 1.3, plumMask: 0.1 } as const;
const BRASS_FIT = { color: PAL.brass, topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, bevelBoost: 1.4, plumMask: 0.1 } as const;

/** A forged socket along +Y: a cone of iron drawn down onto the shaft, its mouth thickened, pinned through. */
function socket(w: GearSculptor, y0: number, y1: number, r0: number, r1: number, fit: PartColorSpec = IRON_FIT): void {
  w.lathe(
    [
      [r0 * 0.98, y0],
      [r0 * 1.17, y0 + 0.004],
      [r0 * 1.13, y0 + 0.013],
      [r0 * 1.0, y0 + 0.018],
      [lerp(r0, r1, 0.55), lerp(y0, y1, 0.6)],
      [r1, y1],
    ],
    10,
    { ...fit, bottomCreaseAO: 0.45 }
  );
  // the pin that holds the head, its ends clenched over on both faces
  for (const sz of [-1, 1] as const) w.rivet([0, y0 + 0.03, sz * r0 * 0.97], [0, 0, sz], 0.0048, { ...fit, color: fit.topColor ?? fit.color });
}

/** A butt along +Y ending at `y0` (the shaft's foot): a cone to plant the arm and keep the end from splitting. */
function butt(w: GearSculptor, y0: number, len: number, r: number, fit: PartColorSpec = IRON_FIT): void {
  w.lathe(
    [
      [0, y0 - len],
      [r * 0.3, y0 - len * 0.8],
      [r * 0.66, y0 - len * 0.36],
      [r * 1.04, y0 - len * 0.08],
      [r * 1.15, y0 + 0.002],
      [r * 1.12, y0 + 0.01],
      [r * 0.98, y0 + 0.014],
    ],
    9,
    { ...fit, bottomCreaseAO: 0.2 }
  );
}

/** A plain band round a shaft (a ferrule, a ring of bronze), with a rubbed crown. */
function band(w: GearSculptor, y: number, half: number, r: number, proud: number, fit: PartColorSpec, scale?: V3): void {
  w.lathe(
    [
      [r, y - half],
      [r + proud, y - half * 0.6],
      [r + proud * 1.15, y],
      [r + proud, y + half * 0.6],
      [r, y + half],
    ],
    10,
    { ...fit, scale }
  );
}

/** A blade along +Y from y0: its edges to the left and right (±X), a flat to the viewer. */
function upBlade(
  w: GearSculptor,
  y0: number,
  length: number,
  halfWidth: (t: number) => number,
  halfThick: (t: number) => number,
  section: BladeSection,
  spec: PartColorSpec & { segs?: number; edgeBevel?: number; paint?: (t: number, ww: number) => THREE.Color | null; bevelAlong?: (t: number) => number; creaseAlong?: (t: number) => number }
): void {
  w.blade({ ...spec, segs: spec.segs ?? 16, section, halfWidth, halfThick, frame: (t) => ({ c: [0, y0 + length * t, 0], w: [1, 0, 0], th: [0, 0, 1] }) });
}

/**
 * A line that starts up +Y from `origin` and turns clockwise (toward +X) by `angle(t)` as it goes: the
 * spine a curved blade is hung on. `at(t, off)` is the point `off` metres to the inside of the bend.
 */
function sweep(origin: V3, len: number, angle: (t: number) => number, n = 64): { at: (t: number, off?: number, z?: number) => V3; inward: (t: number) => V3 } {
  const xs = [origin[0]];
  const ys = [origin[1]];
  for (let i = 1; i <= n; i++) {
    const a = angle((i - 0.5) / n);
    xs.push(xs[i - 1] + (Math.sin(a) * len) / n);
    ys.push(ys[i - 1] + (Math.cos(a) * len) / n);
  }
  const s = (arr: number[], t: number): number => {
    const f = clamp(t, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(f));
    return lerp(arr[i], arr[i + 1], f - i);
  };
  return {
    at: (t, off = 0, z = 0) => {
      const a = angle(t);
      return [s(xs, t) + Math.cos(a) * off, s(ys, t) - Math.sin(a) * off, origin[2] + z];
    },
    inward: (t) => {
      const a = angle(t);
      return [Math.cos(a), -Math.sin(a), 0];
    },
  };
}

/**
 * A flight on a shaft: a thin vane standing out from `root` (a point on the shaft's surface) along
 * `axis`, its quill pale against the shaft, its web cut square behind and swept in front.
 */
function vane(
  w: GearSculptor,
  root: V3,
  axis: V3,
  out: V3,
  len: number,
  width: number,
  o: { color: string; tip?: string; quill?: string; mat?: number; thick?: number; shape?: (t: number) => number }
): void {
  const A = new THREE.Vector3(axis[0], axis[1], axis[2]).normalize();
  const O = new THREE.Vector3(out[0], out[1], out[2]);
  O.addScaledVector(A, -O.dot(A)).normalize();
  const TH = new THREE.Vector3().crossVectors(A, O);
  const BASE = col(o.color);
  const TIP = col(o.tip ?? toneHex(o.color, -0.09));
  const QUILL = col(o.quill ?? PAL.bone);
  const shape = o.shape ?? ((t: number): number => Math.pow(Math.sin(Math.PI * clamp(t * 0.8 + 0.18, 0, 1)), 0.55));
  const hw = (t: number): number => Math.max(0.0008, (width / 2) * shape(t));
  w.blade({
    color: o.color,
    materialType: o.mat ?? MAT_HAIR,
    segs: 9,
    section: "diamond",
    plumMask: 0.1,
    edgeBevel: 0.18,
    frame: (t) => {
      const h = hw(t);
      return { c: [root[0] + A.x * len * t + O.x * h, root[1] + A.y * len * t + O.y * h, root[2] + A.z * len * t + O.z * h], w: [O.x, O.y, O.z], th: [TH.x, TH.y, TH.z] };
    },
    halfWidth: hw,
    halfThick: () => o.thick ?? 0.0015,
    // the web is barred: darker toward its trailing end and its outer edge, split here and there
    paint: (t, ww) => (ww < -0.5 ? QUILL.clone() : BASE.clone().lerp(TIP, clamp((1 - t) * 0.5 + (ww > 0.5 ? 0.35 : 0) + (Math.sin(t * 19) > 0.55 ? 0.3 : 0), 0, 1))),
  });
}

/** Three flights round a shaft along `axis` at `foot`: two splayed to the viewer's left and right, one behind. */
function fletch(w: GearSculptor, foot: V3, axis: V3, shaftR: number, len: number, width: number, o: Parameters<typeof vane>[6], spin = 0): void {
  const A = new THREE.Vector3(axis[0], axis[1], axis[2]).normalize();
  const e1 = new THREE.Vector3(0, 0, 1);
  e1.addScaledVector(A, -e1.dot(A)).normalize();
  const e2 = new THREE.Vector3().crossVectors(A, e1);
  for (let k = 0; k < 3; k++) {
    const a = spin + Math.PI / 6 + (k * TAU) / 3;
    // angle 0 is e2 (to the side), a quarter turn on is e1 (to the viewer)
    const ox = e2.x * Math.cos(a) + e1.x * Math.sin(a);
    const oy = e2.y * Math.cos(a) + e1.y * Math.sin(a);
    const oz = e2.z * Math.cos(a) + e1.z * Math.sin(a);
    vane(w, [foot[0] + ox * shaftR * 0.8, foot[1] + oy * shaftR * 0.8, foot[2] + oz * shaftR * 0.8], axis, [ox, oy, oz], len, width, { ...o, color: w.tone(o.color, 0.04) });
  }
}

// --- the items ------------------------------------------------------------------------------------------

/** One caltrop: four square-forged spikes welded at a knot of iron, standing on three with the fourth up. */
function caltrop(g: GearSculptor, x: number, z: number, s: number, yaw: number, seed: number): void {
  const k = Math.sqrt(8) / 3;
  const cy = s / 3 + 0.0015;
  const dirs: V3[] = [[0, 1, 0]];
  for (let i = 0; i < 3; i++) dirs.push([k * Math.cos(yaw + (i * TAU) / 3), -1 / 3, k * Math.sin(yaw + (i * TAU) / 3)]);
  const DARK = col(toneHex(PAL.ironDark, -0.04));
  const MID = col(g.tone("#59616a", 0.05));
  const RUST = col("#5f4636");
  dirs.forEach((d, i) => {
    const D = new THREE.Vector3(d[0], d[1], d[2]);
    const W = new THREE.Vector3(d[1], d[2], d[0]);
    W.addScaledVector(D, -W.dot(D)).normalize();
    const TH = new THREE.Vector3().crossVectors(D, W);
    const twist = 0.5 + vnoise(i * 3.1, seed, 5) * 0.9;
    // each spike was drawn out square under the hammer, so its faces are a little twisted and uneven
    g.blade({
      color: PAL.iron,
      materialType: MAT_METAL,
      segs: 14,
      section: "lozenge",
      plumMask: 0.1,
      edgeBevel: 0.9,
      brushStrength: 0.5,
      frame: (t) => {
        const a = t * twist;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const bend = 0.006 * Math.sin(t * Math.PI) * (vnoise(i * 1.7, seed * 2.3, 3) - 0.5) * (s / 0.15);
        return {
          c: [x + d[0] * s * t + W.x * bend, cy + d[1] * s * t + W.y * bend, z + d[2] * s * t + W.z * bend],
          w: [W.x * ca + TH.x * sa, W.y * ca + TH.y * sa, W.z * ca + TH.z * sa],
          th: [TH.x * ca - W.x * sa, TH.y * ca - W.y * sa, TH.z * ca - W.z * sa],
        };
      },
      // each spike drawn square then ground to a point: a thick shank, hammer-flat steps, a long fine tip
      halfWidth: (t) => Math.max(0.0009, s * 0.125 * ppow(1 - t, 0.78) * (1 + 0.1 * Math.sign(Math.sin(t * 17 + i))) * (1 + 0.1 * (vnoise(t * 6, i + seed, 9) - 0.5))),
      halfThick: (t) => Math.max(0.0009, s * 0.115 * ppow(1 - t, 0.78) * (1 + 0.1 * Math.sign(Math.sin(t * 17 + i + 2))) * (1 + 0.1 * (vnoise(t * 6 + 3, i + seed, 4) - 0.5))),
      bevelAlong: (t) => smoothstep(0.72, 1, t) * 0.9,
      creaseAlong: (t) => -(1 - smoothstep(0, 0.2, t)) * 0.8,
      paint: (t, w) => {
        const flat = Math.floor(t * 8.5) % 2 ? 1 : 0;
        const c = DARK.clone().lerp(MID, smoothstep(0.04, 0.3, t));
        // hammer flats: every other step a shade lighter on the face, bright on the ridges
        c.multiplyScalar(0.9 + 0.14 * flat + 0.16 * Math.abs(w));
        // rust sits in the crotch where the spikes meet, with a crisp edge, and creeps a little out each spike
        const reach = 0.2 + 0.1 * vnoise(i * 2.3, seed, 7);
        c.lerp(RUST, (1 - smoothstep(reach - 0.012, reach, t)) * 0.78);
        // the sharpened point: ground bright from a clean line
        return c.lerp(STEEL_BRIGHT, smoothstep(0.76, 0.8, t) * (0.65 + 0.3 * Math.abs(w)));
      },
    });
  });
  // the weld: a knot of iron where the two bent bars were hammered into one, scale and rust in its folds
  g.blob([x, cy, z], [s * 0.17, s * 0.16, s * 0.17], { color: "#5a4a42", topColor: PAL.iron, bottomColor: PAL.blackened, materialType: MAT_METAL, segs: 8, plumMask: 0.1, bottomCreaseAO: 0.6, creaseSunMask: -0.35 });
}

/** One bolt for the scorpio along +Y from its tail at y = 0: a four-sided iron head socketed on a stout ash shaft, three wooden vanes let into slots. */
function scorpioBolt(w: GearSculptor, seed: number): void {
  const wood = w.tone(C.ashQ, 0.04);
  haft(w, 0, 0.375, 0.0175, { color: wood, dark: C.ashQDark, light: C.ashQLight, seed, r1: 0.0195, segs: 12 });
  // tail: shaved to a waist where the string's claw takes it, bound with sinew so the slots cannot split it
  whipping(w, 0.008, 0.03, 0.0172, { color: PAL.linenShade, mat: MAT_HAIR, pitch: 0.007, proud: 0.0026 });
  whipping(w, 0.158, 0.182, 0.018, { color: PAL.linenShade, mat: MAT_HAIR, pitch: 0.007, proud: 0.0026 });
  // vanes of thin board, each its own tone, their grain along the bolt
  fletch(w, [0, 0.034, 0], [0, 1, 0], 0.0175, 0.124, 0.074, {
    color: w.tone(C.oakQ, 0.05),
    tip: C.oakQDark,
    quill: C.oakQDark,
    mat: MAT_WOOD_Z,
    thick: 0.0032,
    shape: (t) => (t < 0.12 ? lerp(0.55, 1, t / 0.12) : t > 0.55 ? lerp(1, 0.08, ppow((t - 0.55) / 0.45, 1.3)) : 1),
  });
  // the head: a socket drawn round the shaft, then a square pyramid, its four faces ground bright
  socket(w, 0.345, 0.425, 0.0198, 0.0165);
  w.lathe(
    [
      [0.0165, 0.418],
      [0.0335, 0.44],
      [0.031, 0.452],
      [0.0, 0.565],
    ],
    4,
    { color: PAL.steel, topColor: PAL.steelBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, rot: [0, Math.PI / 4 + 0.35, 0], bevelBoost: 1.7, plumMask: 0.1, bottomCreaseAO: 0.35 }
  );
}

/** The tail of an arrow standing in a quiver: shaft, nock, three flights and their bindings. */
function arrowTail(w: GearSculptor, p0: V3, p1: V3, feather: string, spin: number): void {
  const ax: V3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const len = Math.hypot(ax[0], ax[1], ax[2]);
  const u: V3 = [ax[0] / len, ax[1] / len, ax[2] / len];
  const along = (d: number): V3 => [p1[0] - u[0] * d, p1[1] - u[1] * d, p1[2] - u[2] * d];
  w.rod(p0, p1, 0.0052, 0.0048, { color: w.tone(C.paleAsh, 0.04), bottomColor: PAL.ash, materialType: MAT_WOOD_Z, plumMask: 0.1, sides: 6 });
  // the nock: a plug of horn with its slot
  w.rod(along(0.004), along(-0.012), 0.0062, 0.0056, { color: PAL.boneShade, topColor: PAL.bone, materialType: MAT_ORGANIC, plumMask: 0.1, sides: 6 });
  fletch(w, along(0.128), u, 0.005, 0.108, 0.058, { color: feather, tip: toneHex(feather, -0.12), quill: PAL.bone }, spin);
  for (const d of [0.134, 0.016]) w.ring(along(d), u, 0.0058, 0.0024, { color: PAL.linen, materialType: MAT_HAIR, plumMask: 0.1, sides: 4, segs: 7 });
}

export const ITEMS: ItemSet = {
  // The Mainz sword of the Augustan frontier: broad shoulders, a waist, then half its length drawn out to
  // a long point. Ivory pommel and guard, a ribbed grip of madder-stained bone, silvered collars between.
  gladius_mainz: {
    view: ARM,
    build: (g) =>
      posed(g, (w) => {
        const TIN = { color: PAL.tin, topColor: PAL.tinBright, bottomColor: PAL.iron, materialType: MAT_METAL, bevelBoost: 1.5, plumMask: 0.1 } as const;
        const IVORY = col(PAL.bone);
        const IVORY_SHADE = col(PAL.boneShade);
        const ivory = (seed: number) => (_v: number, th: number, y: number): THREE.Color => IVORY.clone().lerp(IVORY_SHADE, 0.15 + 0.55 * smoothstep(0.35, 0.8, ringNoise(th, 1.4, y * 60, seed)));
        // the tang's end peened over a silvered button
        w.lathe(
          [
            [0, 0],
            [0.008, 0.001],
            [0.0115, 0.008],
            [0.008, 0.016],
            [0, 0.016],
          ],
          8,
          TIN
        );
        // pommel: a flattened ball turned from ivory, a waist line scribed round it
        turned(
          w,
          [
            [0, 0.012],
            [0.02, 0.015],
            [0.034, 0.03],
            [0.0385, 0.047],
            [0.0375, 0.05],
            [0.0385, 0.053],
            [0.034, 0.068],
            [0.021, 0.082],
            [0.013, 0.086],
          ],
          { color: PAL.bone, materialType: MAT_ORGANIC, segs: 18, rows: 24, wobble: 0.006, oval: [1.08, 0.86], plumMask: 0.12, paint: ivory(3) }
        );
        // silvered collar between pommel and grip
        band(w, 0.0895, 0.0055, 0.0135, 0.0075, TIN, [1.1, 1, 0.9]);
        // grip: four finger ridges, eight-sided like the bone originals, stained with madder and handled dark
        const gp: [number, number][] = [[0.0135, 0.094]];
        for (let i = 0; i < 4; i++) {
          const a = lerp(0.096, 0.212, i / 4);
          const b = lerp(0.096, 0.212, (i + 1) / 4);
          gp.push([0.0148, a + 0.002], [0.0196, lerp(a, b, 0.5)], [0.0148, b - 0.002]);
        }
        gp.push([0.0135, 0.214]);
        w.lathe(gp, 8, { color: C.stained, topColor: C.stainedLight, bottomColor: C.stainedDark, materialType: MAT_ORGANIC, scale: [1.14, 1, 0.88], bevelBoost: 1.3, plumMask: 0.12, brushStrength: 0.7 });
        // a second collar under the guard
        band(w, 0.2145, 0.0045, 0.0135, 0.0065, TIN, [1.1, 1, 0.9]);
        // guard: a half-oval block of ivory, wide across the edges, flat toward the blade
        const gh = 0.06;
        turned(
          w,
          [
            [0, 0.215],
            [gh * 0.6, 0.216],
            [gh * 0.9, 0.224],
            [gh, 0.236],
            [gh, 0.247],
            [gh * 0.95, 0.252],
            [0, 0.252],
          ],
          { color: PAL.bone, materialType: MAT_ORGANIC, segs: 20, rows: 18, wobble: 0.004, oval: [1, 0.5], plumMask: 0.12, paint: ivory(8) }
        );
        // the silvered plate the blade's shoulders bear on
        w.lathe(
          [
            [0, 0.252],
            [gh * 0.87, 0.252],
            [gh * 0.89, 0.2568],
            [0, 0.2568],
          ],
          18,
          { ...TIN, scale: [1, 1, 0.46] }
        );
        // the blade: shoulders, waist, belly, then the long point; a strong rib from guard to tip
        upBlade(
          w,
          0.2555,
          0.5,
          (t) => {
            const wob = 1 + (vnoise(t * 7, 5.1, 3) - 0.5) * 0.035;
            const body = 0.0435 - 0.0105 * Math.sin(Math.PI * clamp(t / 0.5, 0, 1));
            const tip = t < 0.5 ? 1 : ppow(1 - (t - 0.5) / 0.5, 0.92);
            return Math.max(0.0012, body * tip * wob);
          },
          (t) => lerp(0.0108, 0.0058, t) * (t < 0.94 ? 1 : ((1 - t) / 0.06) * 0.8 + 0.2),
          "midrib",
          { color: PAL.steel, materialType: MAT_METAL, segs: 26, edgeBevel: 1.0, plumMask: 0.1, brushStrength: 0.5, paint: steelPaint(4, 0.1), creaseAlong: (t) => -(1 - smoothstep(0, 0.1, t)) * 0.5 }
        );
      }),
  },

  // The Iberian falcata: one edge, the blade pitched forward and swelling to a belly before the point,
  // fullers along its thick back; the hilt hooks round the hand into a horse's head chained to the guard.
  falcata: {
    view: ARM,
    build: (g) =>
      posed(g, (w) => {
        const HORN = col(PAL.walnut);
        const HORN_DARK = col(PAL.blackened);
        const HORN_LIGHT = col(PAL.oak);
        // grip: horn scales pinned to the tang, swelling to fill the palm
        tube(
          w,
          14,
          (t, out) => out.set(-0.003 * Math.sin(t * Math.PI), lerp(0.172, 0.052, t), 0),
          (t) => 0.0172 + 0.0026 * Math.sin(t * Math.PI),
          {
            color: PAL.walnut,
            materialType: MAT_ORGANIC,
            sides: 10,
            flat: 0.74,
            plumMask: 0.12,
            paint: (t, th) => HORN.clone().lerp(HORN_DARK, 0.2 + 0.6 * smoothstep(0.3, 0.75, ringNoise(th, 1.6, t * 5, 4))).lerp(HORN_LIGHT, smoothstep(0.6, 0.9, ringNoise(th, 3.2, t * 9, 9)) * 0.55),
            bevel: (t) => 0.25 + 0.4 * Math.sin(t * Math.PI),
          }
        );
        // the tang shows as an iron strip between the scales, front and back
        for (const sx of [-1, 1] as const) w.slab(0.004, 0.116, 0.008, { color: PAL.iron, materialType: MAT_METAL, pos: [sx * 0.0178, 0.112, 0], plumMask: 0.1 });
        for (const sz of [-1, 1] as const) {
          for (const y of [0.146, 0.112, 0.078]) w.rivet([-0.001, y, sz * 0.0135], [0, 0, sz], 0.0046, { ...BRONZE_FIT });
        }
        // the pommel: the tang bent forward and back up toward the guard, cast over in bronze as a horse's neck and head
        const neck = sweep([-0.002, 0.058, 0], 0.168, (t) => Math.PI - 0.2 - 2.75 * smoothstep(0.0, 0.92, t), 48);
        const neckR = (t: number): number => (t < 0.62 ? lerp(0.0165, 0.0185, t / 0.62) : t < 0.8 ? lerp(0.0185, 0.0205, (t - 0.62) / 0.18) : lerp(0.0205, 0.0115, (t - 0.8) / 0.2));
        tube(
          w,
          26,
          (t, out) => {
            const p = neck.at(t);
            out.set(p[0], p[1], p[2]);
          },
          neckR,
          {
            color: PAL.bronze,
            materialType: MAT_BRONZE,
            sides: 10,
            flat: 0.72,
            plumMask: 0.12,
            paint: (t, th) => BRONZE.clone().lerp(BRONZE_BRIGHT, 0.25 + 0.4 * Math.max(0, Math.cos(th))).lerp(BRONZE_DARK, 0.5 * smoothstep(0.5, 0.85, ringNoise(th, 1.8, t * 6, 6))),
            crease: (t) => -0.45 * Math.exp(-Math.pow((t - 0.6) / 0.04, 2)),
            bevel: (t) => 0.3 + 0.5 * smoothstep(0.7, 1, t),
          }
        );
        // mane: a cropped crest down the outside of the neck
        for (let i = 0; i < 6; i++) {
          const t = lerp(0.12, 0.56, i / 5);
          const p = neck.at(t, -(neckR(t) + 0.0015));
          const n = neck.inward(t);
          w.box(0.011, 0.0085, 0.012, 0.002, { ...BRONZE_FIT, color: w.tone(PAL.bronzeDark, 0.04), pos: p, rot: [0, 0, Math.atan2(n[1], n[0]) + Math.PI / 2] });
        }
        // ears laid back, an eye on each cheek, a band round the muzzle
        for (const sz of [-1, 1] as const) {
          const e = neck.at(0.69, -0.019);
          const n = neck.inward(0.69);
          w.lathe(
            [
              [0.0052, 0],
              [0.0042, 0.008],
              [0, 0.02],
            ],
            5,
            { ...BRONZE_FIT, pos: [e[0], e[1], sz * 0.0085], rot: aimY([-n[0] * 0.8 + 0.2, -n[1] * 0.8 - 0.5, sz * 0.25]) }
          );
          const eye = neck.at(0.8, -0.004);
          w.rivet([eye[0], eye[1], sz * 0.0136], [0, 0, sz], 0.0036, { color: PAL.blackened, materialType: MAT_METAL, plumMask: 0.1 });
        }
        const muzzle = neck.at(0.93);
        w.ring(muzzle, neck.inward(0.93).map((v, i) => (i === 0 ? -neck.inward(0.93)[1] : i === 1 ? neck.inward(0.93)[0] : v)) as V3, 0.0125, 0.0028, { ...IRON_FIT, sides: 5, segs: 10, scale: [1, 0.76, 1] });
        // guard: a bronze bolster, its forward end drawn down into a lug for the chain
        w.box(0.062, 0.021, 0.03, 0.006, { ...BRONZE_FIT, pos: [0.006, 0.181, 0] });
        w.blob([0.04, 0.171, 0], [0.0085, 0.0095, 0.008], { ...BRONZE_FIT, segs: 8 });
        for (const sz of [-1, 1] as const) w.rivet([0.006, 0.181, sz * 0.015], [0, 0, sz], 0.0044, { ...BRONZE_FIT, color: PAL.bronzeBright });
        // the chain that closes the hilt round the knuckles: links from the horse's mouth to the guard
        const m = neck.at(1.0);
        const links = 6;
        for (let i = 0; i < links; i++) {
          const t = (i + 0.5) / links;
          const bow = 0.012 * Math.sin(t * Math.PI);
          const p: V3 = [lerp(m[0], 0.042, t) + bow, lerp(m[1], 0.164, t), 0];
          w.ring(p, i % 2 ? [1, 0.2, 0] : [0, 0, 1], 0.0072, 0.0021, { ...BRONZE_FIT, color: w.tone(PAL.bronze, 0.05), sides: 4, segs: 8, rot: undefined });
        }
        // the blade
        const spine = sweep([0.0, 0.19, 0], 0.5, (t) => -0.07 + 0.5 * smoothstep(0.12, 0.92, t));
        const tipB = (t: number): number => (t < 0.8 ? 1 : ppow(1 - (t - 0.8) / 0.2, 0.55));
        const tipE = (t: number): number => (t < 0.7 ? 1 : ppow(1 - (t - 0.7) / 0.3, 0.62));
        const back = (t: number): number => -lerp(0.022, 0.019, t) * tipB(t);
        const edge = (t: number): number => Math.max(0.0012, (0.026 - 0.0105 * Math.sin(Math.PI * clamp(t / 0.5, 0, 1)) + 0.036 * smoothstep(0.28, 0.66, t)) * tipE(t));
        const thick = (t: number): number => lerp(0.0098, 0.0048, t) * (t < 0.94 ? 1 : ((1 - t) / 0.06) * 0.8 + 0.2);
        w.blade({
          color: PAL.steel,
          materialType: MAT_METAL,
          segs: 30,
          section: "backed",
          plumMask: 0.1,
          brushStrength: 0.5,
          frame: (t) => ({ c: spine.at(t, (edge(t) + back(t)) / 2), w: spine.inward(t), th: [0, 0, 1] }),
          halfWidth: (t) => (edge(t) - back(t)) / 2,
          halfThick: thick,
          // honed bright along the one edge and round the belly, left dark with scale along the back
          paint: (t, ww) =>
            STEEL.clone()
              .lerp(STEEL_BRIGHT, smoothstep(0.0, 1, ww) * 0.7 + smoothstep(0.8, 1, t) * 0.2)
              .multiplyScalar(0.93 + 0.14 * vnoise(t * 12, ww * 1.4, 6))
              .lerp(IRON_DARK, (1 - smoothstep(0, 0.1, t)) * 0.5 + smoothstep(-0.2, -1, ww) * 0.32),
          creaseAlong: (t) => -(1 - smoothstep(0, 0.1, t)) * 0.5,
        });
        // two fullers cut along the back on each face
        for (const sz of [-1, 1] as const) {
          for (const [off, t0, t1] of [
            [0.0075, 0.04, 0.8],
            [0.0145, 0.06, 0.7],
          ] as const) {
            tube(
              w,
              22,
              (t, out) => {
                const tt = lerp(t0, t1, t);
                const p = spine.at(tt, back(tt) + off, sz * (thick(tt) * 0.93 + 0.0002));
                out.set(p[0], p[1], p[2]);
              },
              (t) => 0.0021 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05, 0, 1)) + 0.0006,
              { color: PAL.ironDark, materialType: MAT_METAL, sides: 5, flat: 0.4, face: [0, 0, sz], plumMask: 0.1, creaseSunMask: -0.7, bevel: () => 0.05 }
            );
          }
        }
      }),
  },

  // The skirmisher's light javelin: a slim cornel shaft, a small point on a thin iron shank, and the
  // amentum, the knotted throwing thong that spins it off the fingers.
  verutum: {
    view: { yaw: 0, pitch: 0.05 },
    build: (g) => {
      const HV = hangOf(0.36);
      return posed(g, (w) => {
        const R = 0.0135;
        haft(w, 0, 0.535, R, { color: C.cornel, dark: C.cornelDark, light: C.cornelLight, seed: 11, r1: 0.0125, polish: [[0.2, 0.34]] });
        butt(w, 0.0, 0.04, R * 0.98);
        // the head: a socket, a thin square shank, a small leaf with a rib
        socket(w, 0.505, 0.6, 0.0138, 0.0078);
        w.lathe(
          [
            [0.0078, 0.592],
            [0.0086, 0.6],
            [0.0064, 0.612],
            [0.0058, 0.7],
            [0.0074, 0.712],
          ],
          4,
          { ...IRON_FIT, rot: [0, Math.PI / 4, 0] }
        );
        upBlade(
          w,
          0.704,
          0.135,
          (t) => Math.max(0.001, 0.0045 + 0.0195 * Math.sin(Math.PI * ppow(clamp(t * 0.9 + 0.1, 0, 1), 0.66)) * (t < 0.97 ? 1 : (1 - t) / 0.03)),
          (t) => lerp(0.0078, 0.003, t),
          "midrib",
          { color: PAL.steel, materialType: MAT_METAL, segs: 14, plumMask: 0.1, brushStrength: 0.5, paint: steelPaint(7, 0.16), creaseAlong: (t) => -(1 - smoothstep(0, 0.16, t)) * 0.5 }
        );
        // the amentum: hide whipped round the point of balance, its loop hanging for two fingers
        whipping(w, 0.252, 0.296, R, { color: C.hideQDark, light: C.hideQ, pitch: 0.011, proud: 0.0046 });
        const top: V3 = [R * 0.9, 0.29, 0.006];
        const bot: V3 = [R * 0.9, 0.258, -0.004];
        limb(
          w,
          [
            top,
            [top[0] + HV[0] * 0.045 + 0.016, top[1] + HV[1] * 0.045 + 0.02, 0.01],
            [top[0] + HV[0] * 0.105 + 0.012, top[1] + HV[1] * 0.105 + 0.004, 0.006],
            [bot[0] + HV[0] * 0.1 - 0.012, bot[1] + HV[1] * 0.1 - 0.016, 0.0],
            [bot[0] + HV[0] * 0.04 - 0.012, bot[1] + HV[1] * 0.04 - 0.018, -0.004],
            bot,
          ],
          0.0052,
          { color: C.hideQ, topColor: C.hideQLight, materialType: MAT_LEATHER, sides: 6, flat: 0.62, rows: 30, plumMask: 0.15, bevel: () => 0.55 }
        );
        // the knot that sets the loop's length, and its two cut ends
        w.blob([R + 0.004, 0.274, 0.008], [0.0085, 0.0095, 0.0075], { color: C.hideQDark, topColor: C.hideQ, materialType: MAT_LEATHER, segs: 7, plumMask: 0.15 });
        tail(w, [R + 0.004, 0.268, 0.012], HV, 0.04, 0.0034, { color: C.hideQDark, materialType: MAT_LEATHER }, -0.5);
      }, { rot: [0, 0, -0.36], scale: 0.82 });
    },
  },

  // The late legion's hand dart: a barbed iron head on a shank, a spindle of lead cast round the join of
  // shank and shaft, and stiff flights behind.
  plumbata: {
    view: ARM,
    build: (g) =>
      posed(g, (w) => {
        const LEAD = col(PAL.lead);
        const LEAD_PALE = col(C.leadPale);
        const LEAD_DARK = col(C.leadDark);
        haft(w, 0, 0.36, 0.0118, { color: C.ashQ, dark: C.ashQDark, light: C.ashQLight, seed: 19, r1: 0.0128, segs: 10, polish: [[0.19, 0.3]] });
        // the nock end, swollen so the fingers do not slip, and the sinew that binds the flights
        turned(
          w,
          [
            [0, -0.006],
            [0.01, -0.004],
            [0.0145, 0.006],
            [0.0125, 0.016],
            [0.0118, 0.02],
          ],
          { color: C.oakQ, topColor: C.ashQ, materialType: MAT_WOOD_Z, segs: 10, rows: 8, wobble: 0.02, plumMask: 0.12 }
        );
        fletch(w, [0, 0.03, 0], [0, 1, 0], 0.012, 0.128, 0.07, {
          color: C.goose,
          tip: C.gooseDark,
          quill: PAL.bone,
          thick: 0.002,
          shape: (t) => (t < 0.1 ? lerp(0.5, 1, t / 0.1) : t > 0.5 ? lerp(1, 0.1, ppow((t - 0.5) / 0.5, 1.25)) : 1),
        });
        whipping(w, 0.02, 0.036, 0.012, { color: PAL.madder, light: PAL.madderBright, dark: PAL.madderDark, mat: MAT_HAIR, pitch: 0.006, proud: 0.0024 });
        whipping(w, 0.152, 0.17, 0.0122, { color: PAL.madder, light: PAL.madderBright, dark: PAL.madderDark, mat: MAT_HAIR, pitch: 0.006, proud: 0.0024 });
        // the lead: poured in a two-part mould round shank and shaft, so it keeps a seam, sinks and a pale bloom
        const seam = (th: number): number => Math.exp(-Math.pow(Math.atan2(Math.sin(th - 0.55), Math.cos(th - 0.55)) / 0.1, 2));
        turned(
          w,
          [
            [0.0128, 0.318],
            [0.019, 0.326],
            [0.033, 0.352],
            [0.0395, 0.384],
            [0.036, 0.414],
            [0.022, 0.444],
            [0.0105, 0.458],
          ],
          {
            color: PAL.lead,
            materialType: MAT_METAL,
            segs: 20,
            rows: 22,
            wobble: 0.03,
            plumMask: 0.12,
            brushStrength: 0.9,
            relief: (v, th) => 0.0022 * seam(th) * Math.sin(Math.PI * v) - 0.0032 * smoothstep(0.72, 0.9, ringNoise(th, 2.6, v * 4, 12)),
            paint: (v, th) =>
              LEAD.clone()
                .lerp(LEAD_PALE, smoothstep(0.42, 0.8, ringNoise(th, 2.2, v * 5, 5)) * 0.7 + seam(th) * 0.4)
                .lerp(LEAD_DARK, smoothstep(0.6, 0.9, ringNoise(th, 3.1, v * 7, 21)) * 0.6),
            crease: (v, th) => -0.5 * smoothstep(0.72, 0.9, ringNoise(th, 2.6, v * 4, 12)),
          }
        );
        // iron shank out of the lead
        w.lathe(
          [
            [0.0092, 0.45],
            [0.0072, 0.47],
            [0.0064, 0.555],
            [0.0078, 0.565],
          ],
          6,
          IRON_FIT
        );
        // the head: a short square point, and two barbs drawn back from it so it cannot be pulled out
        upBlade(
          w,
          0.555,
          0.105,
          (t) => Math.max(0.0009, (t < 0.14 ? lerp(0.0075, 0.019, t / 0.14) : 0.019 * ppow(1 - (t - 0.14) / 0.86, 0.9)) + 0.0006),
          (t) => lerp(0.0085, 0.0022, t),
          "diamond",
          { color: PAL.steel, materialType: MAT_METAL, segs: 12, plumMask: 0.1, brushStrength: 0.5, paint: steelPaint(9, 0.2), bevelAlong: (t) => smoothstep(0.6, 1, t) * 0.5 }
        );
        for (const sx of [-1, 1] as const) {
          w.blade({
            color: PAL.steel,
            materialType: MAT_METAL,
            segs: 8,
            section: "diamond",
            plumMask: 0.1,
            frame: (t) => ({ c: [sx * (0.012 + 0.03 * t), 0.578 - 0.062 * t + 0.01 * t * t, 0], w: [0.86, sx * 0.5, 0], th: [0, 0, 1] }),
            halfWidth: (t) => Math.max(0.0008, lerp(0.0105, 0.001, ppow(t, 0.8))),
            halfThick: (t) => lerp(0.0052, 0.0012, t),
            bevelAlong: (t) => smoothstep(0.5, 1, t) * 0.6,
            paint: (t, ww) => STEEL.clone().lerp(STEEL_BRIGHT, Math.abs(ww) * 0.55 + t * 0.35),
          });
        }
      }),
  },

  // The slinger's funda: a plaited wool pouch in which a lead glans sits, a cord from each end of it (one
  // finishing in the finger loop, the other in the release knot), and three more glandes heaped beside it.
  funda: {
    view: { yaw: 0.0, pitch: 0.68 },
    build: (g) => {
      const WOOL = col(PAL.wool);
      const WOOL_SHADE = col(PAL.linenDark);
      const RED = col(PAL.madder);
      const BLUE = col(PAL.woad);
      // the pouch: a long diamond of plaited wool, cupped deep so a bullet seats in it, its edges bound
      const cx = 0;
      const cz = -0.06;
      const half = 0.145;
      const wide = (a: number): number => 0.01 + 0.088 * ppow(1 - Math.abs(a), 0.78);
      const cradle = (a: number, b: number, out: THREE.Vector3): void => {
        const wd = wide(a);
        out.set(cx + a * half, 0.008 + 0.05 * b * b * ppow(wd / 0.098, 0.9) + 0.006 * Math.abs(a), cz + b * wd - 0.014 * a * a);
      };
      g.patch(
        36,
        14,
        (u, v, out) => cradle(u * 2 - 1, v * 2 - 1, out),
        {
          color: PAL.wool,
          materialType: MAT_TEXTILE,
          thickness: 0.007,
          innerColor: PAL.linenDark,
          flip: true,
          plumMask: 0.15,
          // plaited in bold chevrons: natural wool, madder and woad, a dark seat worn in the middle
          paint: (u, v) => {
            const a = u * 2 - 1;
            const b = v * 2 - 1;
            const k = Math.floor((Math.abs(a) * 7.5 + Math.abs(b) * 1.6 + 8) % 4);
            const c = k === 1 ? RED.clone() : k === 3 ? BLUE.clone() : WOOL.clone();
            c.multiplyScalar(0.9 + 0.2 * vnoise(a * 9, b * 4, 3));
            c.lerp(WOOL_SHADE, 0.5 * (1 - Math.abs(b)) * (1 - Math.abs(a) * 0.8));
            return c;
          },
          crease: (_u, v) => -0.35 * (1 - Math.abs(v * 2 - 1)),
          bevel: (u, v) => 0.2 + 0.6 * smoothstep(0.7, 1, Math.abs(v * 2 - 1)) + 0.2 * smoothstep(0.8, 1, Math.abs(u * 2 - 1)),
        }
      );
      // a bound welt round the pouch's rim
      for (const sb of [-1, 1] as const) {
        const rim: V3[] = [];
        const p = new THREE.Vector3();
        for (let i = 0; i <= 18; i++) {
          cradle(lerp(-1, 1, i / 18), sb, p);
          rim.push([p.x, p.y + 0.0025, p.z]);
        }
        g.cord(rim, 0.0058, { color: g.tone(PAL.madderDark, 0.03), materialType: MAT_HAIR, segs: 44, sides: 5, plumMask: 0.2 });
      }
      // the cords' roots: the pouch drawn in and whipped in woad
      const R = 0.0118;
      const endL = new THREE.Vector3();
      const endR = new THREE.Vector3();
      cradle(-1, 0, endL);
      cradle(1, 0, endR);
      for (const e of [endL, endR]) g.blob([e.x + (e.x < 0 ? 0.004 : -0.004), e.y + 0.004, e.z], [0.016, 0.0125, 0.013], { color: g.tone(PAL.woadDark, 0.03), topColor: PAL.woad, materialType: MAT_HAIR, segs: 8, plumMask: 0.2 });
      // two plied cords laid out in loose curves, the pouch's weight pulling them straight at the roots
      const cordY = R * 0.95;
      const plies = [g.tone(PAL.wool, 0.03), g.tone(PAL.hempDark, 0.03), g.tone(PAL.wool, 0.03), g.tone(PAL.madderDark, 0.03)] as const;
      rope(
        g,
        [
          [endL.x - 0.006, endL.y + 0.002, endL.z],
          [-0.2, cordY + 0.004, cz - 0.004],
          [-0.255, cordY, cz + 0.05],
          [-0.25, cordY, cz + 0.115],
          [-0.19, cordY, cz + 0.157],
        ],
        R,
        { colors: plies }
      );
      rope(
        g,
        [
          [endR.x + 0.006, endR.y + 0.002, endR.z],
          [0.2, cordY + 0.004, cz - 0.008],
          [0.25, cordY, cz + 0.045],
          [0.225, cordY, cz + 0.105],
          [0.165, cordY, cz + 0.135],
        ],
        R,
        { colors: plies }
      );
      // the finger loop: the left cord's end turned back on itself and whipped
      const loop: V3[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * TAU;
        loop.push([-0.15 - Math.cos(a) * 0.04, cordY, cz + 0.17 + Math.sin(a) * 0.027]);
      }
      rope(g, loop, R * 0.9, { colors: plies });
      g.blob([-0.19, cordY + 0.002, cz + 0.157], [0.0155, 0.0125, 0.0135], { color: g.tone(PAL.madderDark, 0.03), topColor: PAL.madder, materialType: MAT_HAIR, segs: 8, plumMask: 0.2 });
      // the release knot and the frayed end beyond it
      g.blob([0.172, cordY + 0.004, cz + 0.137], [0.0185, 0.015, 0.0175], { color: g.tone(PAL.wool, 0.03), bottomColor: PAL.hempDark, materialType: MAT_HAIR, segs: 9, plumMask: 0.2 });
      for (let i = 0; i < 6; i++) {
        const a = -0.6 + i * 0.24;
        g.cord(
          [
            [0.184, cordY + 0.002, cz + 0.14],
            [0.15 + Math.cos(a) * 0.012, 0.007, cz + 0.165 + Math.sin(a) * 0.012],
            [0.125 + Math.cos(a) * 0.02, 0.003, cz + 0.185 + Math.sin(a) * 0.03],
          ],
          0.0028,
          { color: g.tone(PAL.wool, 0.05), materialType: MAT_HAIR, segs: 5, sides: 4, plumMask: 0.2 }
        );
      }
      // glandes: lead cast in a two-part mould, pointed at both ends, a thunderbolt raised on one face
      const LEAD = col("#5f6469");
      const LEAD_PALE = col("#9a9e9f");
      const LEAD_DARK = col("#383c42");
      const SL = 0.1;
      const SR = 0.0275;
      const bullet = (x: number, y: number, z: number, yaw: number, roll: number, seed: number, lie = 0): void => {
        const mark = (v: number, th: number): number => {
          const a = Math.atan2(Math.sin(th - roll), Math.cos(th - roll));
          const zig = 0.34 * Math.sign(Math.sin(v * Math.PI * 4));
          return Math.exp(-Math.pow((a - zig) / 0.3, 2)) * smoothstep(0.2, 0.3, v) * (1 - smoothstep(0.7, 0.8, v));
        };
        const seam = (th: number): number => Math.pow(Math.abs(Math.cos(th - roll - 1.57)), 40);
        turned(
          g,
          [
            [0, -SL * 0.5],
            [SR * 0.38, -SL * 0.41],
            [SR * 0.8, -SL * 0.22],
            [SR, 0],
            [SR * 0.8, SL * 0.22],
            [SR * 0.38, SL * 0.41],
            [0, SL * 0.5],
          ],
          {
            color: PAL.lead,
            materialType: MAT_METAL,
            segs: 20,
            rows: 24,
            wobble: 0.01,
            oval: [1, 0.9],
            pos: [x, y, z],
            rot: aimY([Math.cos(yaw), lie, Math.sin(yaw)]),
            plumMask: 0.12,
            brushStrength: 0.9,
            relief: (v, th) => 0.0022 * mark(v, th) + 0.0018 * seam(th) * Math.sin(Math.PI * v),
            paint: (v, th) =>
              LEAD.clone()
                .lerp(LEAD_PALE, smoothstep(0.4, 0.8, ringNoise(th, 2.1, v * 4, seed)) * 0.55 + mark(v, th) * 0.75)
                .lerp(LEAD_DARK, smoothstep(0.62, 0.9, ringNoise(th, 3.3, v * 6, seed + 9)) * 0.5 + seam(th) * 0.45),
          }
        );
      };
      // the one in the pouch, the three heaped in front (two on the table touching, one nested on top of them)
      bullet(0.0, 0.037, cz + 0.004, 0, 1.4, 3, 0.0);
      bullet(-0.04, SR * 1.04, cz + 0.2, 0.18, 1.3, 8);
      bullet(0.04, SR * 1.04, cz + 0.208 + SR * 0.15, -0.14, 1.5, 11);
    },
  },

  // A quiver of stitched ox-hide, capped at the foot and banded with bronze-studded straps, its carrying
  // strap hanging, a sheaf of war arrows standing in it with their crimson flights up.
  sagittae_quiver: {
    view: ARM,
    build: (g) => {
      const lean = 0.6;
      const hang = hangOf(lean);
      posed(
        g,
        (w) => {
          const HIDE = col(C.hideQ);
          const HIDE_LIGHT = col(C.hideQLight);
          const HIDE_DARK = col(C.hideQDark);
          const seamAt = 0.75;
          const off = (th: number): number => Math.atan2(Math.sin(th - seamAt), Math.cos(th - seamAt));
          // the body: one hide rolled and sewn up the front, scuffed pale on its swell, dark with handling at the mouth
          turned(
            w,
            [
              [0.052, 0.03],
              [0.054, 0.08],
              [0.058, 0.2],
              [0.064, 0.34],
              [0.07, 0.415],
              [0.073, 0.43],
            ],
            {
              color: C.hideQ,
              materialType: MAT_LEATHER,
              segs: 28,
              rows: 30,
              wobble: 0.02,
              thickness: 0.006,
              innerColor: PAL.blackened,
              plumMask: 0.25,
              relief: (_v, th) => 0.0035 * Math.exp(-Math.pow(off(th) / 0.09, 2)),
              paint: (v, th, y) =>
                HIDE.clone()
                  .lerp(HIDE_LIGHT, smoothstep(0.4, 0.8, ringNoise(th, 2.2, y * 9, 4)) * 0.6)
                  .lerp(HIDE_DARK, smoothstep(0.55, 0.9, ringNoise(th, 1.4, y * 5, 11)) * 0.5 + smoothstep(0.8, 1, v) * 0.35 + Math.exp(-Math.pow(off(th) / 0.05, 2)) * 0.5),
              crease: (_v, th) => -0.5 * Math.exp(-Math.pow(off(th) / 0.04, 2)),
            }
          );
          // the seam's stitches in waxed linen, crossing the join
          for (let i = 0; i < 15; i++) {
            const y = lerp(0.07, 0.4, i / 14);
            const r = lerp(0.054, 0.069, (y - 0.03) / 0.385) + 0.0035;
            w.slab(0.02, 0.0046, 0.004, { color: PAL.linen, materialType: MAT_HAIR, pos: [Math.sin(seamAt) * r, y, Math.cos(seamAt) * r], rot: [0, seamAt, (i % 2 ? 1 : -1) * 0.5], plumMask: 0.1 });
          }
          // the foot: a cap of thick dark hide moulded over the end and stitched on
          turned(
            w,
            [
              [0, 0],
              [0.04, 0.002],
              [0.056, 0.014],
              [0.0585, 0.05],
              [0.06, 0.086],
              [0.0565, 0.09],
            ],
            { color: C.hideQDark, topColor: C.hideQ, materialType: MAT_LEATHER, segs: 24, rows: 16, wobble: 0.02, plumMask: 0.25, crease: (v) => (v > 0.9 ? -0.4 : 0) }
          );
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU;
            w.slab(0.0045, 0.013, 0.004, { color: PAL.linen, materialType: MAT_HAIR, pos: [Math.sin(a) * 0.0605, 0.076, Math.cos(a) * 0.0605], rot: [0, a, 0], plumMask: 0.1 });
          }
          w.rivet([0, 0.001, 0], [0, -1, 0], 0.012, { ...BRASS_FIT, height: 0.007 });
          // two straps round the body, studded with bronze, each carrying a ring for the shoulder strap
          for (const [y, r] of [
            [0.15, 0.0575],
            [0.345, 0.0655],
          ] as const) {
            turned(
              w,
              [
                [r, y - 0.016],
                [r + 0.0045, y - 0.013],
                [r + 0.0052, y + 0.013],
                [r + 0.001, y + 0.016],
              ],
              { color: w.tone(C.hideQDark, 0.03), materialType: MAT_LEATHER, segs: 28, rows: 4, smooth: false, wobble: 0.015, plumMask: 0.25 }
            );
            for (let i = 0; i < 10; i++) {
              const a = (i / 10) * TAU + 0.3;
              w.rivet([Math.sin(a) * (r + 0.005), y, Math.cos(a) * (r + 0.005)], [Math.sin(a), 0, Math.cos(a)], 0.0056, { ...BRASS_FIT });
            }
            w.ring([r + 0.019, y, 0.012], [0, 0, 1], 0.014, 0.0042, { ...BRASS_FIT, sides: 6, segs: 12 });
          }
          // the mouth: a rolled welt
          w.ring([0, 0.43, 0], [0, 1, 0], 0.0725, 0.0062, { color: w.tone(C.hideQDark, 0.03), topColor: C.hideQ, materialType: MAT_LEATHER, plumMask: 0.25, sides: 6, segs: 26 });
          // the shoulder strap, hanging slack between its two rings
          const a0: V3 = [0.0875, 0.345, 0.012];
          const b0: V3 = [0.0795, 0.15, 0.012];
          w.ribbon(
            [
              a0,
              [a0[0] + hang[0] * 0.07 + 0.012, a0[1] + hang[1] * 0.07 + 0.012, 0.016],
              [a0[0] + hang[0] * 0.17 + 0.006, a0[1] + hang[1] * 0.17 - 0.03, 0.022],
              [b0[0] + hang[0] * 0.2, b0[1] + hang[1] * 0.2 + 0.03, 0.022],
              [b0[0] + hang[0] * 0.1 + 0.004, b0[1] + hang[1] * 0.1 - 0.016, 0.016],
              b0,
            ],
            [0, 0, 1],
            0.021,
            0.0052,
            { color: C.hideQ, materialType: MAT_LEATHER, plumMask: 0.25, samples: 30, paint: (t) => HIDE.clone().lerp(HIDE_LIGHT, 0.5 * Math.sin(t * Math.PI)) }
          );
          // its buckle
          w.buckle([a0[0] + hang[0] * 0.115 + 0.01, a0[1] + hang[1] * 0.115 - 0.006, 0.026], [0, 0, 1], [hang[0], hang[1], 0], 0.03, { ...BRASS_FIT });
          // the arrows: seven standing in it, fanned a little, flights of crimson-dyed goose
          const sheaf: readonly [number, number, number][] = [
            [-0.042, -0.012, 0.215],
            [-0.022, 0.022, 0.178],
            [0.0, -0.022, 0.232],
            [0.014, 0.026, 0.196],
            [0.03, -0.008, 0.222],
            [0.046, 0.016, 0.168],
            [-0.006, 0.004, 0.25],
          ];
          sheaf.forEach(([x, z, h], i) => {
            arrowTail(w, [x * 0.6, 0.28, z * 0.6], [x * 1.55, 0.43 + h, z * 1.5], w.tone(i % 3 === 1 ? PAL.madderBright : PAL.madder, 0.04), i * 0.7);
          });
        },
        { rot: [0, 0, -lean] }
      );
    },
  },

  // The boxer's caestus: a sleeve of ox-hide bound round with strap after strap from wrist to knuckles,
  // a fleece lining turned out at the cuff, and over the knuckles a heavy band set with iron spikes.
  caestus: {
    view: { yaw: 0.3, pitch: 0.34 },
    build: (g) =>
      posed(
        g,
        (w) => {
          const HIDE_DARK = col(C.hideQDark);
          const rAt = (y: number): number => lerp(0.06, 0.074, smoothstep(0, 0.3, y));
          // the sleeve beneath: a hollow of hide, dark inside
          turned(
            w,
            [
              [rAt(0), 0],
              [rAt(0.08), 0.08],
              [rAt(0.17), 0.17],
              [rAt(0.26), 0.26],
              [rAt(0.34), 0.34],
            ],
            { color: C.hideQ, materialType: MAT_LEATHER, segs: 24, rows: 18, wobble: 0.02, thickness: 0.007, innerColor: C.hideQDark, plumMask: 0.25 }
          );
          // the wraps: one broad strap wound up from the wrist, each turn laid just short of the last, in
          // bands of raw and dark hide as they were cut from different skins
          const wrap = (y0: number, y1: number, turns: number, phase: number, width: number, thick: number, lift: number, hand: number, tones: readonly string[]): void => {
            const n = Math.round(turns * 18);
            const pts: V3[] = [];
            for (let i = 0; i <= n; i++) {
              const t = i / n;
              const y = lerp(y0, y1, t);
              const a = phase + hand * t * turns * TAU;
              const r = rAt(y) + lift;
              pts.push([Math.sin(a) * r, y, Math.cos(a) * r]);
            }
            const tc = tones.map((h) => col(h));
            w.ribbon(pts, (_t, p) => [p.x, 0, p.z], width, thick, {
              color: tones[0],
              materialType: MAT_LEATHER,
              plumMask: 0.25,
              samples: n,
              polyline: true,
              crown: 0.5,
              paint: (t) => {
                const k = Math.floor(t * turns * 0.9 + 0.5) % tc.length;
                return tc[k].clone().multiplyScalar(0.92 + 0.16 * vnoise(t * 30, 3, 6)).lerp(HIDE_DARK, 0.18 * smoothstep(0.55, 0.9, vnoise(t * 17, 8, 2)));
              },
            });
          };
          wrap(0.02, 0.26, 7.2, 0.4, 0.034, 0.0085, 0.0035, 1, [C.rawQ, C.hideQLight, C.hideQ, C.rawQ, C.hideQ]);
          // a second, narrower lashing crossed over the first the other way
          wrap(0.04, 0.25, 2.6, 2.2, 0.016, 0.0065, 0.0145, -1, [C.hideQDark, C.hideQDark]);
          // its stitches: waxed linen through the lashing's edge
          for (let i = 0; i < 22; i++) {
            const t = i / 21;
            const a = 2.2 - t * 2.6 * TAU;
            const y = lerp(0.04, 0.25, t);
            const r = rAt(y) + 0.0185;
            w.slab(0.0072, 0.0026, 0.0026, { color: PAL.linen, materialType: MAT_HAIR, pos: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, a, 0.4], plumMask: 0.1 });
          }
          // the cuff: fleece lining turned out, each lock its own tone
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * TAU + g.rnd() * 0.1;
            const r = rAt(0) + 0.0028 + g.rnd() * 0.003;
            w.blob([Math.sin(a) * r, 0.012 + g.rnd() * 0.006, Math.cos(a) * r], [0.0125 + g.rnd() * 0.004, 0.0165 + g.rnd() * 0.004, 0.0125], { color: w.tone(PAL.wool, 0.06), topColor: PAL.boneBright, bottomColor: PAL.linenDark, materialType: MAT_HAIR, segs: 6, plumMask: 0.2 });
          }
          // the knuckle band: a thick roll of hide, an iron strip over it riveted at both edges, and the spikes
          const rb = rAt(0.31);
          band(w, 0.305, 0.042, rb, 0.012, { color: C.hideQDark, topColor: C.hideQLight, materialType: MAT_LEATHER, plumMask: 0.25, bevelBoost: 1.2 });
          band(w, 0.305, 0.023, rb + 0.012, 0.0085, { ...IRON_FIT, color: w.tone(PAL.iron, 0.03) });
          for (let i = 0; i < 26; i++) {
            const a = (i / 26) * TAU;
            for (const yy of [0.272, 0.338]) {
              const r = rb + 0.0122;
              w.slab(0.0095, 0.0032, 0.0032, { color: PAL.linen, materialType: MAT_HAIR, pos: [Math.sin(a) * r, yy, Math.cos(a) * r], rot: [0, a, 0], plumMask: 0.1 });
            }
          }
          // four iron spikes, fanned from the front to the top (post-lay), each on its own boss
          [0, 0.4, 0.8, 1.2].forEach((phi) => {
            const d: V3 = [-Math.sin(phi), 0.04, Math.cos(phi)];
            const r0 = rb + 0.019;
            const base: V3 = [d[0] * r0, 0.305, d[2] * r0];
            w.lathe(
              [
                [0.0235, 0],
                [0.021, 0.008],
                [0.0135, 0.016],
                [0.0115, 0.024],
                [0.0055, 0.07],
                [0, 0.088],
              ],
              4,
              { color: w.tone(PAL.iron, 0.04), topColor: PAL.steelBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: base, rot: aimY(d), bevelBoost: 1.7, plumMask: 0.1, bottomCreaseAO: 0.5 }
            );
          });
          // rivets along the iron strip between the spikes
          for (const phi of [0.2, 0.6, 1.0, 1.4, -0.2]) {
            for (const yy of [0.288, 0.322]) {
              const d: V3 = [-Math.sin(phi), 0, Math.cos(phi)];
              w.rivet([d[0] * (rb + 0.0205), yy, d[2] * (rb + 0.0205)], d, 0.0048, { ...IRON_FIT, color: PAL.ironBright });
            }
          }
          // the two thong ends, twisted rolls of hide lying out on the table from under the wraps, each ending in a knot
          const tx = rAt(0.31) + 0.012 + 0.0085 - 0.0088;
          for (const hand of [-1, 1] as const) {
            const pts: V3[] = [
              [rAt(0) + 0.002, 0.03, hand * 0.014],
              [tx - 0.01, -0.02, hand * 0.04],
              [tx, -0.07, hand * 0.075],
              [tx, -0.115, hand * 0.05 + hand * 0.012],
              [tx, -0.15, hand * 0.07],
            ];
            rope(w, pts, 0.0082, { colors: [C.hideQDark, C.rawQ], mat: MAT_LEATHER, pitch: 0.011, up: [1, 0, 0] });
            w.blob([tx, -0.158, hand * 0.072], [0.0105, 0.0105, 0.0105], { color: C.hideQDark, topColor: C.hideQLight, materialType: MAT_LEATHER, segs: 7, plumMask: 0.2 });
            for (const k of [-1, 1] as const) w.cord([[tx, -0.165, hand * 0.072], [tx, -0.18, hand * 0.072 + k * 0.008], [tx, -0.196, hand * 0.072 + k * 0.014]], 0.0034, { color: C.rawQ, materialType: MAT_LEATHER, segs: 5, sides: 4, plumMask: 0.2 });
          }
        },
        { rot: [0, 0, -Math.PI / 2] }
      ),
  },

  // The centurion's vine staff: a gnarled stock of old vine wood, swollen at every node, twisting a little
  // as it grows and bowed by the years; bark hangs off it in strips toward the head, the pruned shoots left
  // as stubs; a polished dark grip with a wrist loop, a brass ferrule and a brass cap.
  vitis_centurionis: {
    view: ARM,
    build: (g) =>
      posed(g, (w) => {
        const VINE = col(C.vine);
        const VINE_DARK = col(C.vineDark);
        const VINE_LIGHT = col(C.vineLight);
        const top = 0.76;
        const nodes = [0.3, 0.4, 0.5, 0.61, 0.72, 0.83, 0.93];
        const crook = (t: number): number => smoothstep(0.22, 0.34, t);
        // the bow: straight through the grip, then a long lean to one side and back
        const bow = (t: number): number => 0.045 * Math.sin(Math.PI * clamp((t - 0.26) / 0.74, 0, 1));
        const path = (t: number, out: THREE.Vector3): THREE.Vector3 => {
          const k = crook(t);
          return out.set(bow(t) + k * (0.011 * Math.sin(t * 15.5 + 0.4) + 0.005 * Math.sin(t * 37 + 1.7)), t * top, k * 0.006 * Math.sin(t * 21 + 2.1));
        };
        const knot = (t: number): number => {
          let s = 0;
          for (const n of nodes) s += Math.exp(-Math.pow((t - n) / 0.017, 2));
          return s;
        };
        const radius = (t: number): number => lerp(0.0162, 0.0205, t) + 0.0105 * knot(t);
        // two furrows spiral up the stock as the vine's own twist
        const TW = 2;
        const spin = (t: number, th: number): number => 0.5 - 0.5 * Math.sin(th * TW + t * 38);
        tube(w, 120, (t, out) => path(t, out), radius, {
          color: C.vine,
          materialType: MAT_WOOD_Z,
          sides: 14,
          plumMask: 0.12,
          brushStrength: 0.6,
          relief: (t, th) => -0.0036 * spin(t, th) * crook(t) + 0.0012 * (ringNoise(th, 2.4, t * 30, 3) - 0.5),
          paint: (t, th) => {
            const furrow = spin(t, th);
            return VINE.clone()
              .lerp(VINE_DARK, furrow * 0.7 * crook(t) + knot(t) * 0.45 + smoothstep(0.5, 0.85, ringNoise(th, 1.5, t * 6, 7)) * 0.3)
              .lerp(VINE_LIGHT, (1 - furrow) * 0.5 * crook(t) + smoothstep(0.55, 0.9, ringNoise(th, 3.1, t * 12, 12)) * 0.25 + knot(t) * 0.15 * (1 - furrow));
          },
          crease: (t, th) => -0.5 * knot(t) * spin(t, th) - 0.25 * spin(t, th) * crook(t),
          bevel: (t) => 0.2 + 0.55 * knot(t),
        });
        // bark peeling off in strips from the third node to the head: each a curl of dark outer bark, lifting free at its far end
        const p = new THREE.Vector3();
        const strips: readonly [number, number, number, number][] = [
          [0.42, 0.66, 0.3, 0.0],
          [0.5, 0.78, 2.4, 0.6],
          [0.56, 0.84, 4.3, 1.2],
          [0.64, 0.92, 5.4, 0.2],
          [0.7, 0.97, 1.5, 1.0],
        ];
        strips.forEach(([t0, t1, a, curl], si) => {
          const pts: V3[] = [];
          for (let i = 0; i <= 9; i++) {
            const t = lerp(t0, t1, i / 9);
            path(t, p);
            const lift = 0.0012 + 0.0095 * Math.pow(i / 9, 2.2) * (0.6 + curl * 0.5);
            const r = radius(t) + lift;
            const aa = a + 0.18 * Math.sin(i * 0.9 + si) + (i / 9) * 0.35 * curl;
            pts.push([p.x + Math.sin(aa) * r, p.y, p.z + Math.cos(aa) * r]);
          }
          w.ribbon(pts, (_t, q) => [q.x - bow(q.y / top), 0, q.z], 0.0105, 0.0026, { color: w.tone("#4a3a2d", 0.04), topColor: "#6a5646", materialType: MAT_WOOD_Z, plumMask: 0.12, samples: 18, crown: 0.4 });
        });
        // pruned shoots: a stub at every other knot, its cut face pale
        nodes.forEach((n, i) => {
          if (i % 2 === 1 && i !== 5) return;
          path(n + 0.004, p);
          const side = i % 4 === 0 ? 1 : -1;
          const dir: V3 = [side * 0.82, 0.5, i % 3 === 0 ? 0.28 : -0.2];
          const r = radius(n) * 0.9;
          const a: V3 = [p.x + dir[0] * r * 0.7, p.y + dir[1] * r * 0.7, p.z + dir[2] * r * 0.7];
          const b: V3 = [a[0] + dir[0] * 0.026, a[1] + dir[1] * 0.026, a[2] + dir[2] * 0.026];
          w.rod(a, b, 0.0098, 0.0078, { color: w.tone(C.vineDark, 0.04), topColor: C.vine, materialType: MAT_WOOD_Z, plumMask: 0.12, sides: 7 });
          w.lathe(
            [
              [0.0078, 0],
              [0.006, 0.0022],
              [0, 0.0028],
            ],
            7,
            { color: C.vineLight, topColor: PAL.ashBright, materialType: MAT_WOOD_Z, pos: b, rot: aimY(dir), plumMask: 0.1 }
          );
        });
        // brass ferrule on the foot, brass cap on the head with a turned button
        w.lathe(
          [
            [0, -0.014],
            [0.0105, -0.008],
            [0.0182, 0.006],
            [0.0188, 0.036],
            [0.0172, 0.04],
          ],
          12,
          BRASS_FIT
        );
        path(1, p);
        const rt = radius(1);
        w.lathe(
          [
            [rt * 1.02, -0.034],
            [rt * 1.12, -0.03],
            [rt * 1.12, -0.022],
            [rt * 1.04, -0.018],
            [rt * 1.06, 0.004],
            [rt * 0.86, 0.016],
            [rt * 0.42, 0.022],
            [rt * 0.46, 0.03],
            [0, 0.035],
          ],
          12,
          { ...BRASS_FIT, pos: [p.x, p.y, p.z] }
        );
        // the grip: a sleeve of dark wood handled to a polish, swelling in the middle, a bright rubbed crown, brass bands at both ends
        w.lathe(
          [
            [0.0176, 0.05],
            [0.0208, 0.056],
            [0.0222, 0.09],
            [0.0236, 0.13],
            [0.0222, 0.17],
            [0.0208, 0.2],
            [0.0176, 0.206],
          ],
          12,
          { color: "#33241b", topColor: "#7a5a43", bottomColor: "#241810", materialType: MAT_WOOD_Z, bevelBoost: 1.5, plumMask: 0.12 }
        );
        band(w, 0.052, 0.005, 0.0195, 0.0035, BRASS_FIT);
        band(w, 0.204, 0.005, 0.0195, 0.0035, BRASS_FIT);
        const hang = HANG;
        limb(
          w,
          [
            [0.02, 0.058, 0.006],
            [0.02 + hang[0] * 0.05 + 0.02, 0.058 + hang[1] * 0.05 + 0.024, 0.008],
            [0.02 + hang[0] * 0.115 + 0.014, 0.052 + hang[1] * 0.115 + 0.006, 0.004],
            [0.02 + hang[0] * 0.11 - 0.012, 0.046 + hang[1] * 0.11 - 0.016, 0.0],
            [0.02 + hang[0] * 0.045 - 0.008, 0.048 + hang[1] * 0.045 - 0.014, -0.004],
            [0.02, 0.05, -0.004],
          ],
          0.0048,
          { color: C.hideQ, topColor: C.hideQLight, materialType: MAT_LEATHER, sides: 6, flat: 0.62, rows: 28, plumMask: 0.15, bevel: () => 0.5 }
        );
      }),
  },

  // A war club: an oak billet swelling to a knotted head, bound with three forged iron bands and set with
  // rows of square iron studs; the handle wrapped in hide above a swollen pommel.
  clava_iron: {
    view: ARM,
    build: (g) =>
      posed(g, (w) => {
        const OAK = col(C.oakQ);
        const OAK_DARK = col(C.oakQDark);
        const OAK_LIGHT = col(C.ashQ);
        const prof: [number, number][] = [
          [0, 0],
          [0.02, 0.003],
          [0.031, 0.018],
          [0.029, 0.036],
          [0.0205, 0.056],
          [0.0205, 0.12],
          [0.0225, 0.22],
          [0.03, 0.3],
          [0.046, 0.39],
          [0.062, 0.48],
          [0.07, 0.56],
          [0.068, 0.62],
          [0.054, 0.668],
          [0.028, 0.69],
          [0, 0.694],
        ];
        const clubR = (y: number): number => {
          for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) return lerp(prof[i - 1][0], prof[i][0], (y - prof[i - 1][1]) / Math.max(1e-5, prof[i][1] - prof[i - 1][1]));
          return 0;
        };
        // knots: where boughs were lopped the billet stands proud and the grain swirls dark round them
        const knots: readonly [number, number][] = [
          [0.9, 0.44],
          [3.6, 0.52],
          [5.3, 0.4],
          [2.2, 0.6],
          [0.2, 0.635],
          [4.5, 0.64],
        ];
        const knot = (th: number, y: number): number => {
          let s = 0;
          for (const [a, ky] of knots) {
            const d = Math.atan2(Math.sin(th - a), Math.cos(th - a));
            s += Math.exp(-(d * d) / 0.07 - Math.pow((y - ky) / 0.03, 2));
          }
          return s;
        };
        turned(w, prof, {
          color: C.oakQ,
          materialType: MAT_WOOD_Z,
          segs: 22,
          rows: 62,
          wobble: 0.03,
          plumMask: 0.12,
          brushStrength: 0.6,
          relief: (v, th) => {
            const y = v * 0.694;
            return y > 0.3 ? 0.007 * knot(th, y) : 0;
          },
          paint: (_v, th, y) =>
            OAK.clone()
              .lerp(OAK_DARK, smoothstep(0.35, 0.75, ringNoise(th, 3.2, y * 6, 5)) * 0.75 + knot(th, y) * 0.55)
              .lerp(OAK_LIGHT, smoothstep(0.52, 0.85, ringNoise(th, 5.4, y * 12, 14)) * 0.55 + smoothstep(0.66, 0.7, y) * 0.3),
          crease: (_v, th, y) => -0.35 * knot(th, y),
        });
        // the bands: iron hoops shrunk on hot, each with its lapped and riveted join
        for (const y of [0.385, 0.5, 0.612]) {
          const r0 = clubR(y - 0.014);
          const r1 = clubR(y + 0.014);
          turned(
            w,
            [
              [r0 + 0.001, y - 0.015],
              [r0 + 0.0062, y - 0.012],
              [r1 + 0.0062, y + 0.012],
              [r1 + 0.001, y + 0.015],
            ],
            { ...IRON_FIT, color: w.tone(PAL.iron, 0.03), segs: 22, rows: 4, smooth: false, wobble: 0.012 }
          );
          const rm = clubR(y) + 0.0062;
          w.box(0.03, 0.026, 0.005, 0.0015, { ...IRON_FIT, color: PAL.ironDark, pos: [Math.sin(0.5) * rm, y, Math.cos(0.5) * rm], rot: [0, 0.5, 0] });
          for (const da of [-0.14, 0.14]) w.rivet([Math.sin(0.5 + da) * (rm + 0.002), y, Math.cos(0.5 + da) * (rm + 0.002)], [Math.sin(0.5), 0, Math.cos(0.5)], 0.0046, { ...IRON_FIT, color: PAL.ironBright });
        }
        // the studs: square pyramids of iron driven in between the bands, two staggered rows of seven
        [0.443, 0.556].forEach((y, row) => {
          for (let i = 0; i < 7; i++) {
            const a = ((i + row * 0.5) / 7) * TAU + 0.22;
            const r = clubR(y) - 0.002;
            w.lathe(
              [
                [0.0135, 0],
                [0.0125, 0.005],
                [0.0045, 0.02],
                [0, 0.027],
              ],
              4,
              { color: w.tone(PAL.iron, 0.04), topColor: PAL.steelBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [Math.sin(a) * r, y, Math.cos(a) * r], rot: aimY([Math.sin(a), 0.08, Math.cos(a)]), bevelBoost: 1.6, plumMask: 0.1, bottomCreaseAO: 0.5 }
            );
          }
        });
        // one more on the crown
        w.lathe(
          [
            [0.016, 0],
            [0.014, 0.006],
            [0.005, 0.022],
            [0, 0.03],
          ],
          4,
          { color: PAL.iron, topColor: PAL.steelBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [0, 0.688, 0], rot: [0, 0.6, 0], bevelBoost: 1.6, plumMask: 0.1 }
        );
        // the handle: hide whipped round it, a thong through the pommel for the wrist
        whipping(w, 0.064, 0.2, 0.0212, { color: C.hideQ, light: C.hideQLight, dark: C.hideQDark, pitch: 0.0135, proud: 0.0046 });
        limb(
          w,
          [
            [0.024, 0.03, 0.01],
            [0.024 + HANG[0] * 0.05 + 0.02, 0.03 + HANG[1] * 0.05 + 0.022, 0.012],
            [0.024 + HANG[0] * 0.12 + 0.014, 0.026 + HANG[1] * 0.12 + 0.004, 0.006],
            [0.024 + HANG[0] * 0.115 - 0.014, 0.02 + HANG[1] * 0.115 - 0.018, 0.0],
            [0.024 + HANG[0] * 0.045 - 0.01, 0.022 + HANG[1] * 0.045 - 0.016, -0.006],
            [0.024, 0.024, -0.008],
          ],
          0.0052,
          { color: PAL.rawhide, topColor: PAL.bone, materialType: MAT_LEATHER, sides: 6, flat: 0.62, rows: 28, plumMask: 0.15, bevel: () => 0.5 }
        );
        w.rod([-0.033, 0.027, 0], [0.033, 0.027, 0], 0.0045, 0.0045, { ...IRON_FIT, sides: 6 });
      }),
  },

  // The Dacian falx: a long two-handed haft and a scythe blade that hooks forward, honed on the inside of
  // its curve; the tang let into the split haft under iron collars.
  falx_dacica: {
    view: ARM,
    build: (g) =>
      posed(g, (w) => {
        haft(w, 0, 0.44, 0.0205, { color: C.oakQ, dark: C.oakQDark, light: C.oakQLight, seed: 23, r1: 0.019, segs: 12 });
        // butt: an iron shoe
        butt(w, 0.0, 0.03, 0.0205);
        // two grips, a hand's breadth apart
        whipping(w, 0.04, 0.14, 0.0208, { color: C.hideQDark, light: C.hideQ, pitch: 0.0125, proud: 0.0044 });
        whipping(w, 0.22, 0.31, 0.0202, { color: C.hideQDark, light: C.hideQ, pitch: 0.0125, proud: 0.0044 });
        tail(w, [0.02, 0.04, 0.006], HANG, 0.05, 0.0034, { color: C.hideQDark, materialType: MAT_LEATHER }, 0.3);
        // the langets: the tang's two cheeks run down the haft, riveted through
        for (const sz of [-1, 1] as const) {
          w.box(0.017, 0.105, 0.0045, 0.0015, { ...IRON_FIT, pos: [0, 0.392, sz * 0.0195] });
          for (const y of [0.356, 0.392]) w.rivet([0, y, sz * 0.0215], [0, 0, sz], 0.0052, { ...IRON_FIT, color: PAL.ironBright });
        }
        // two collars shrunk over haft and tang
        band(w, 0.418, 0.0085, 0.0198, 0.0058, IRON_FIT);
        band(w, 0.444, 0.008, 0.0192, 0.0062, { ...IRON_FIT, color: PAL.ironDark });
        // the blade
        const spine = sweep([0, 0.44, 0], 0.4, (t) => 1.62 * ppow(smoothstep(0.0, 1.0, t), 1.25), 72);
        const wd = (t: number): number => (0.03 + 0.03 * smoothstep(0.04, 0.42, t)) * (t < 0.5 ? 1 : ppow(1 - (t - 0.5) / 0.5, 0.78)) + 0.0012;
        const thick = (t: number): number => lerp(0.0115, 0.0045, t) * (t < 0.95 ? 1 : ((1 - t) / 0.05) * 0.8 + 0.2);
        w.blade({
          color: PAL.steel,
          materialType: MAT_METAL,
          segs: 34,
          section: "backed",
          plumMask: 0.1,
          brushStrength: 0.5,
          frame: (t) => ({ c: spine.at(t, wd(t) * 0.12), w: spine.inward(t), th: [0, 0, 1] }),
          halfWidth: (t) => wd(t) / 2,
          halfThick: thick,
          paint: (t, ww) =>
            STEEL.clone()
              .lerp(STEEL_BRIGHT, smoothstep(0.0, 1, ww) * 0.75 + smoothstep(0.85, 1, t) * 0.2)
              .multiplyScalar(0.93 + 0.14 * vnoise(t * 14, ww * 1.4, 2))
              .lerp(IRON_DARK, (1 - smoothstep(0, 0.1, t)) * 0.5 + smoothstep(-0.1, -1, ww) * 0.4),
          creaseAlong: (t) => -(1 - smoothstep(0, 0.09, t)) * 0.5,
        });
        // a groove under the back, as the smith's fuller left it
        for (const sz of [-1, 1] as const) {
          tube(
            w,
            26,
            (t, out) => {
              const tt = lerp(0.05, 0.72, t);
              const p = spine.at(tt, wd(tt) * 0.12 - wd(tt) * 0.5 + 0.0085, sz * (thick(tt) * 0.93 + 0.0002));
              out.set(p[0], p[1], p[2]);
            },
            (t) => 0.0022 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05, 0, 1)) + 0.0006,
            { color: PAL.ironDark, materialType: MAT_METAL, sides: 5, flat: 0.4, face: [0, 0, sz], plumMask: 0.1, creaseSunMask: -0.7, bevel: () => 0.05 }
          );
        }
      }),
  },

  // The auxiliary's lancea: a leaf-bladed head on a long socket, an ash shaft, and under the head a
  // swallow-tailed pennon of madder cloth edged with saffron.
  lancea: {
    view: ARM,
    build: (g) =>
      posed(g, (w) => {
        const R = 0.0168;
        haft(w, 0, 0.545, R, { color: C.ashQ, dark: C.ashQDark, light: C.ashQLight, seed: 31, r1: 0.0158, polish: [[0.12, 0.3]] });
        butt(w, 0.0, 0.045, R);
        socket(w, 0.505, 0.625, 0.0172, 0.0105);
        // a moulding where socket meets blade
        band(w, 0.622, 0.006, 0.0102, 0.0042, IRON_FIT);
        upBlade(
          w,
          0.618,
          0.2,
          (t) => Math.max(0.001, 0.0075 + 0.0315 * Math.sin(Math.PI * ppow(clamp(t * 0.94 + 0.06, 0, 1), 0.78)) * (t < 0.97 ? 1 : (1 - t) / 0.03)),
          (t) => lerp(0.0112, 0.0042, t),
          "lozenge",
          { color: PAL.steel, materialType: MAT_METAL, segs: 20, plumMask: 0.1, brushStrength: 0.5, paint: steelPaint(13, 0.14), creaseAlong: (t) => -(1 - smoothstep(0, 0.14, t)) * 0.55 }
        );
        // the pennon: tied to the shaft at two points, hanging, its fly cut to a swallow tail
        const RED = col(PAL.madder);
        const RED_DARK = col(PAL.madderDark);
        const GOLD = col(PAL.saffron);
        const hoistTop = 0.492;
        const hoist = 0.118;
        const fly = 0.215;
        const dir: V3 = [0.571, -0.821, 0];
        w.patch(
          18,
          10,
          (u, v, out) => {
            const edgeward = Math.abs(v * 2 - 1);
            const f = u * fly * (0.56 + 0.44 * Math.pow(edgeward, 1.3));
            const ripple = 0.013 * Math.sin(u * 8.5 + v * 1.8) * smoothstep(0, 0.35, u) + 0.006 * Math.sin(v * 5 + u * 3) * u;
            out.set(R * 0.6 + dir[0] * f, hoistTop - v * hoist + dir[1] * f - 0.012 * u * (1 - v), 0.006 + ripple);
          },
          {
            color: PAL.madder,
            materialType: MAT_TEXTILE,
            thickness: 0.0028,
            innerColor: PAL.madderDark,
            plumMask: 0.12,
            paint: (u, v) => {
              const edgeward = Math.abs(v * 2 - 1);
              const c = RED.clone().lerp(RED_DARK, 0.3 * (0.5 + 0.5 * Math.sin(u * 8.5 + v * 1.8 + 1.2)) * smoothstep(0, 0.35, u));
              if (edgeward > 0.68 || u < 0.07) c.lerp(GOLD, 0.9);
              return c;
            },
            edgeBevel: 0.3,
          }
        );
        for (const y of [hoistTop - 0.004, hoistTop - hoist + 0.004]) {
          w.ring([0, y, 0], [0, 1, 0], R + 0.0015, 0.0032, { color: PAL.saffron, materialType: MAT_HAIR, plumMask: 0.1, sides: 5, segs: 12 });
          w.blob([R * 0.8, y, R * 0.75], [0.006, 0.006, 0.005], { color: PAL.saffron, materialType: MAT_HAIR, segs: 6, plumMask: 0.1 });
        }
        // rawhide binding under the socket
        whipping(w, 0.4705, 0.503, R * 0.985, { color: PAL.rawhide, dark: C.hideQ, pitch: 0.008, proud: 0.003 });
      }),
  },

  // The heavy horseman's contus: a long narrow head made to punch through mail, a dark shaft ringed with
  // bronze, two rawhide grips for the two hands that level it, a bronze knob to balance it.
  contus: {
    view: { yaw: -0.1, pitch: 0.16 },
    build: (g) => {
      const HC = hangOf(1.2);
      return posed(g, (w) => {
        const R = 0.02;
        haft(w, 0, 0.5, R, { color: C.oakQDark, dark: toneHex(C.oakQDark, -0.07), light: C.oakQ, seed: 41, r1: 0.0188 });
        // counterweight: a bronze knob with a short spike
        w.lathe(
          [
            [0, -0.056],
            [0.006, -0.046],
            [0.0095, -0.03],
            [0.02, -0.024],
            [0.0285, -0.01],
            [0.0285, 0.002],
            [0.0225, 0.012],
            [0.0225, 0.02],
            [0.0196, 0.024],
          ],
          12,
          { ...BRONZE_FIT, bottomCreaseAO: 0.2 }
        );
        // the two grips
        whipping(w, 0.052, 0.152, R * 0.995, { color: PAL.rawhide, light: PAL.bone, dark: C.hideQLight, pitch: 0.0125, proud: 0.0046 });
        whipping(w, 0.24, 0.34, R * 0.97, { color: PAL.rawhide, light: PAL.bone, dark: C.hideQLight, pitch: 0.0125, proud: 0.0046 });
        tail(w, [R, 0.24, 0.008], HC, 0.045, 0.0034, { color: PAL.rawhide, materialType: MAT_LEATHER }, 0.35);
        // bronze rings: a pair between the hands, a pair below the socket
        for (const y of [0.186, 0.207, 0.385, 0.412]) band(w, y, 0.0062, R * 0.97, 0.0052, { ...BRONZE_FIT, color: w.tone(PAL.bronze, 0.04) });
        // the socket: long, with a bronze ring at its mouth
        socket(w, 0.45, 0.585, 0.0198, 0.0118);
        band(w, 0.457, 0.007, 0.0225, 0.004, BRONZE_FIT);
        band(w, 0.584, 0.006, 0.0115, 0.004, IRON_FIT);
        // the head: four faces, a short shoulder, then one long taper
        upBlade(
          w,
          0.58,
          0.27,
          (t) => Math.max(0.0009, (t < 0.11 ? lerp(0.0105, 0.0185, t / 0.11) : 0.0185 * ppow(1 - (t - 0.11) / 0.89, 0.8)) + 0.0006),
          (t) => Math.max(0.0009, (t < 0.11 ? lerp(0.0105, 0.0135, t / 0.11) : 0.0135 * ppow(1 - (t - 0.11) / 0.89, 0.85)) + 0.0005),
          "diamond",
          { color: PAL.steel, materialType: MAT_METAL, segs: 22, plumMask: 0.1, brushStrength: 0.5, edgeBevel: 0.9, paint: steelPaint(17, 0.1), creaseAlong: (t) => -(1 - smoothstep(0, 0.1, t)) * 0.5, bevelAlong: (t) => smoothstep(0.7, 1, t) * 0.4 }
        );
      }, { rot: [0, 0, -1.2], scale: 0.76 });
    },
  },

  // Two bolts for the scorpio, crossed and tied: short, heavy, a square pyramid of iron on each, three
  // wooden vanes let into the tail.
  scorpio_bolt: {
    view: ARM,
    build: (g) =>
      posed(g, (w) => {
        const spread = 0.23;
        const crossY = 0.215;
        [-1, 1].forEach((side, i) => {
          posed(w, (b) => scorpioBolt(b, 5 + i * 9), { rot: [0, i * 1.1, side * spread], pos: [side * -Math.sin(spread) * crossY * -1, crossY * (1 - Math.cos(spread)), side * 0.0215], settle: false });
        });
        // a hank of hemp round the pair where they cross, knotted, its ends hanging
        for (let k = 0; k < 4; k++) {
          w.ring([0, crossY - 0.012 + k * 0.008, 0], [0.1 * (k % 2 ? 1 : -1), 1, 0], 0.036, 0.0038, { color: w.tone(PAL.hemp, 0.05), materialType: MAT_HAIR, plumMask: 0.15, sides: 5, segs: 16, scale: [0.72, 1.18, 1] });
        }
        w.blob([0.012, crossY, 0.044], [0.009, 0.009, 0.007], { color: PAL.hempDark, topColor: PAL.hemp, materialType: MAT_HAIR, segs: 7, plumMask: 0.15 });
        tail(w, [0.012, crossY - 0.004, 0.046], HANG, 0.07, 0.0034, { color: PAL.hemp, materialType: MAT_HAIR }, 0.3);
        tail(w, [0.014, crossY, 0.046], HANG, 0.05, 0.0034, { color: PAL.hempDark, materialType: MAT_HAIR }, -0.35);
      }),
  },

  // Tribuli: three caltrops of forged iron, each four spikes from one welded knot, standing on three with
  // the fourth up, as they land however they are thrown.
  caltrop_tribulus: {
    view: { yaw: 0.3, pitch: 0.42 },
    build: (g) => {
      caltrop(g, -0.12, -0.14, 0.15, 2.9, 8);
      caltrop(g, 0.17, -0.12, 0.14, 1.75, 13);
      caltrop(g, -0.01, 0.06, 0.27, 0.5, 3);
    },
  },

  // The hill clans' spear of the early Iron Age: a leaf of cast bronze with a hollow rib and a moulded
  // socket, lashed to a pale ash shaft with crossed rawhide.
  bronze_spear_archaic: {
    view: ARM,
    build: (g) =>
      posed(g, (w) => {
        const R = 0.019;
        haft(w, 0, 0.575, R, { color: "#957b58", dark: "#6e5840", light: "#b09770", seed: 53, r1: 0.0178, polish: [[0.14, 0.32]] });
        // the foot: no metal, only a rawhide whipping to keep it from splitting
        whipping(w, 0.014, 0.058, R, { color: PAL.rawhide, dark: C.hideQ, pitch: 0.011, proud: 0.004 });
        // the socket: cast in one with the blade, two raised mouldings, a bronze peg through it
        const BRZ_UMBER = mixHex(PAL.bronze, PAL.bronzeDark, 0.7);
        const BRZ_OCHRE = mixHex(PAL.bronze, PAL.bronzeBright, 0.12);
        const BRZ_SHADE = toneHex(PAL.bronzeDark, -0.1);
        const VERDIGRIS = "#8aa998";
        const PATINA = col(VERDIGRIS);
        const CAST = col(BRZ_UMBER);
        const OCHRE = col(BRZ_OCHRE);
        const cast = (seed: number) => (t: number, ww: number): THREE.Color => {
          const c = CAST.clone().multiplyScalar(0.5 + 0.1 * vnoise(t * 10, ww * 1.5 + 2, seed));
          // rubbed to ochre along the rib and the two edges, where hands and weather have worn the skin
          c.lerp(OCHRE, smoothstep(0.7, 0.95, Math.abs(ww)) * 0.6 + (Math.abs(ww) < 0.1 ? 0.5 : 0) + smoothstep(0.82, 1, t) * 0.2);
          c.multiplyScalar(0.85);
          // crisp sage patina in the hollows beside the rib near the socket
          c.lerp(PATINA, (1 - smoothstep(0.2, 0.215, t)) * smoothstep(0.2, 0.22, Math.abs(ww)) * (1 - smoothstep(0.5, 0.52, Math.abs(ww))) * 0.85);
          return c.lerp(col(BRZ_SHADE), (1 - smoothstep(0, 0.1, t)) * 0.4);
        };
        w.lathe(
          [
            [0.0196, 0.535],
            [0.0252, 0.538],
            [0.0258, 0.548],
            [0.0222, 0.553],
            [0.0212, 0.578],
            [0.024, 0.582],
            [0.024, 0.589],
            [0.0196, 0.594],
            [0.0168, 0.625],
            [0.0135, 0.655],
          ],
          12,
          { color: BRZ_UMBER, topColor: BRZ_OCHRE, bottomColor: BRZ_SHADE, materialType: MAT_BRONZE, bevelBoost: 1.4, plumMask: 0.1, bottomCreaseAO: 0.4 }
        );
        // sage patina in the grooves between the mouldings and at the mouth, with crisp edges
        for (const [y, h] of [[0.5655, 0.0095], [0.5365, 0.0022], [0.5915, 0.0028]] as const) band(w, y, h, 0.0212, 0.0007, { color: VERDIGRIS, topColor: "#a8c0b0", materialType: MAT_BRONZE, plumMask: 0.1 });
        for (const sz of [-1, 1] as const) w.rivet([0, 0.566, sz * 0.0205], [0, 0, sz], 0.0052, { ...BRONZE_FIT, color: PAL.bronzeBright });
        // the blade: a broad leaf, the socket carried up it as a round rib to the point
        upBlade(
          w,
          0.632,
          0.205,
          (t) => Math.max(0.001, 0.0085 + 0.047 * Math.sin(Math.PI * ppow(clamp(t * 0.93 + 0.07, 0, 1), 0.64)) * (t < 0.97 ? 1 : (1 - t) / 0.03)),
          (t) => lerp(0.0142, 0.0048, t),
          "midrib",
          { color: BRZ_UMBER, materialType: MAT_BRONZE, segs: 22, plumMask: 0.1, brushStrength: 0.6, edgeBevel: 0.45, paint: cast(6), creaseAlong: (t) => -(1 - smoothstep(0, 0.14, t)) * 0.5 }
        );
        // the lashing: rawhide put on wet, whipped below, crossed up the shaft, whipped again under the socket
        whipping(w, 0.4, 0.43, R * 0.96, { color: PAL.rawhide, light: PAL.bone, dark: C.hideQ, pitch: 0.0095, proud: 0.0042 });
        for (const hand of [-1, 1] as const) spiral(w, 0.428, 0.512, R * 0.955, hand * 1.5, hand * 0.4, 0.0105, 0.0034, { color: w.tone(PAL.rawhide, 0.04), materialType: MAT_LEATHER, plumMask: 0.12 });
        whipping(w, 0.508, 0.537, R * 0.95, { color: PAL.rawhide, light: PAL.bone, dark: C.hideQ, pitch: 0.0095, proud: 0.0046 });
        // the knot, and two ends left long
        w.blob([R * 0.7, 0.412, R * 0.8], [0.008, 0.0085, 0.007], { color: PAL.rawhide, bottomColor: C.hideQ, materialType: MAT_LEATHER, segs: 7, plumMask: 0.15 });
        tail(w, [R * 0.8, 0.41, R * 0.8], HANG, 0.085, 0.0038, { color: PAL.rawhide, materialType: MAT_LEATHER }, 0.3);
        tail(w, [R * 0.8, 0.414, R * 0.7], HANG, 0.06, 0.0038, { color: toneHex(PAL.rawhide, -0.05), materialType: MAT_LEATHER }, -0.25);
      }),
  },
};
