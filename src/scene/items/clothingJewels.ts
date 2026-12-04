// Inventory items: the small things of dress in the catalog's "clothing" category (brooches, a ring, an
// amulet, hairpins, a necklace, earrings, a mirror, a pilgrim's badge), modelled apart from the garments
// in ./clothing. Built at display scale from the parts a goldsmith makes: wire, sheet, collets, hinges, a
// pin and its catch, granulation, a chain of links. Small things rest on or in something (a scrap of cloth,
// a rolled cushion, a neck-form, a rail) so they read at 56 px without the support outshouting them.
// See ./itemKit for the conventions every item follows.
import * as THREE from "three";
import {
  aimZ,
  clamp,
  col,
  ITEM_PAL,
  LAID_X,
  lerp,
  MAT_BRONZE,
  MAT_GLASS,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_TEXTILE,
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

// --- metals: old gold with brighter rubbed edges, cool silver tarnished in the recesses ------------------
const GOLD = "#a08b5a";
const GOLD_HI = "#bfa977";
const GOLD_LO = "#6e5d38";
const SILVER = "#8f969a";
const SILVER_HI = "#c3c9cb";
const SILVER_LO = "#586064";
const BRONZE = "#6e5232";
const VERDIGRIS = "#6f8f78";

type Spec = Parameters<GearSculptor["rod"]>[4];

/** Old gold: its own tone each part, brighter where hands and cloth have rubbed it. */
function gold(g: GearSculptor, o: Partial<Spec> = {}): Spec {
  return { color: g.tone(GOLD, 0.03), topColor: GOLD_HI, bottomColor: GOLD_LO, materialType: MAT_BRONZE, plumMask: 0.15, ...o };
}
function silver(g: GearSculptor, o: Partial<Spec> = {}): Spec {
  return { color: g.tone(SILVER, 0.025), topColor: SILVER_HI, bottomColor: SILVER_LO, materialType: MAT_METAL, plumMask: 0.15, ...o };
}

/** A local frame (origin, x, y, z unit vectors) to build a flat piece in its own plane and set it on a slope. */
class Frame {
  readonly o: THREE.Vector3;
  readonly x: THREE.Vector3;
  readonly y: THREE.Vector3;
  readonly z: THREE.Vector3;
  constructor(o: V3, x: V3, y: V3) {
    this.o = new THREE.Vector3(...o);
    this.x = new THREE.Vector3(...x).normalize();
    this.y = new THREE.Vector3(...y).normalize();
    this.z = new THREE.Vector3().crossVectors(this.x, this.y).normalize();
  }
  p(a: number, b: number, c: number): V3 {
    const v = this.o.clone().addScaledVector(this.x, a).addScaledVector(this.y, b).addScaledVector(this.z, c);
    return [v.x, v.y, v.z];
  }
  /** Euler that turns a lathe's +Y onto the frame's +Z (its face normal) */
  lathe(flipped = false): V3 {
    const n = flipped ? this.z.clone().negate() : this.z;
    const zz = new THREE.Vector3().crossVectors(this.x, n);
    const m = new THREE.Matrix4().makeBasis(this.x, n, zz);
    const e = new THREE.Euler().setFromRotationMatrix(m, "XYZ");
    return [e.x, e.y, e.z];
  }
  /** Euler that turns a unit blob's x onto the frame's radial direction at angle a (y tangential, z the normal) */
  radial(a: number): V3 {
    const rx = this.x.clone().multiplyScalar(Math.cos(a)).addScaledVector(this.y, Math.sin(a));
    const ry = this.x.clone().multiplyScalar(-Math.sin(a)).addScaledVector(this.y, Math.cos(a));
    const m = new THREE.Matrix4().makeBasis(rx, ry, this.z);
    const e = new THREE.Euler().setFromRotationMatrix(m, "XYZ");
    return [e.x, e.y, e.z];
  }
  /** a point in the frame, for a ring whose hole axis is the frame's z */
  axisZ(): V3 {
    return [this.z.x, this.z.y, this.z.z];
  }
}

/** A scrap of cloth or leather under a small thing: its edge puckered, hemmed and stitched. */
function pad(g: GearSculptor, cx: number, cz: number, w: number, d: number, color: string, mat = MAT_TEXTILE, hem = "#d8cbb0"): number {
  const top = 0.012;
  g.patch(
    22,
    16,
    (u, v, out) => {
      const x = (u - 0.5) * w;
      const z = (v - 0.5) * d;
      // a soft rounded corner and a puckered, slightly rising edge
      const e = Math.max(Math.abs(u - 0.5) * 2, Math.abs(v - 0.5) * 2);
      const rise = 0.004 * smoothstep(0.7, 1, e) + 0.0028 * Math.sin(u * 13 + v * 7) * smoothstep(0.3, 1, e);
      const k = 1 - 0.1 * Math.pow(Math.max(0, e - 0.82) * 5.5, 2);
      out.set(cx + x * k, top * 0.95 + rise, cz + z * k);
    },
    {
      color,
      bottomColor: toneHex(color, -0.06),
      materialType: mat,
      thickness: top * 0.9,
      flip: true,
      plumMask: 0.2,
      paint: (u, v) => {
        const c = col(color);
        const e = Math.max(Math.abs(u - 0.5) * 2, Math.abs(v - 0.5) * 2);
        // a woven or tooled grain, dark where it has been pressed by the thing it holds
        c.multiplyScalar(0.94 + 0.12 * vnoise(u * 22, v * 18, 5) - 0.05 * (1 - smoothstep(0.1, 0.6, e)));
        c.lerp(col(hem), smoothstep(0.84, 0.87, e) * (1 - smoothstep(0.9, 0.93, e)) * 0.85);
        return c;
      },
    }
  );
  // the stitches that hold the hem: short pale slabs round the border
  const n = Math.round((w + d) * 38);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const per = 2 * (w + d);
    let s = t * per;
    let x: number;
    let z: number;
    const hw = w * 0.5 * 0.88;
    const hd = d * 0.5 * 0.88;
    if (s < w) {
      x = -hw + (s / w) * 2 * hw;
      z = -hd;
    } else if ((s -= w) < d) {
      x = hw;
      z = -hd + (s / d) * 2 * hd;
    } else if ((s -= d) < w) {
      x = hw - (s / w) * 2 * hw;
      z = hd;
    } else {
      s -= w;
      x = -hw;
      z = hd - (s / d) * 2 * hd;
    }
    g.slab(0.012, 0.0016, 0.0026, { color: g.tone(hem, 0.04), materialType: MAT_HAIR, pos: [cx + x, top + 0.0012, cz + z], rot: [0, ((i % 2) - 0.5) * 0.3 + (Math.abs(x) > Math.abs(z) * (hw / hd) ? 0 : Math.PI / 2), 0], plumMask: 0.1 });
  }
  return top;
}

/** A chain of small links hung between two points, alternate links turned a quarter. */
function chain(g: GearSculptor, a: V3, b: V3, n: number, R: number, r: number, spec: Spec): void {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p: V3 = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    g.ring(p, i % 2 ? [1, 0, 0] : [0, 0, 1], R, r, { ...spec, color: g.tone(spec.color, 0.03), sides: 4, segs: 8, scale: [1, 1.5, 1] });
  }
}

/** a granule of gold */
function bead(g: GearSculptor, p: V3, r: number, spec: Spec): void {
  g.blob(p, [r, r, r], { ...spec, color: g.tone(spec.color, 0.03), segs: 6 });
}

/** A cord through points, with the thread's own tone. */
function thread(g: GearSculptor, pts: V3[], r: number, color: string, mat = MAT_HAIR): void {
  g.cord(pts, r, { color: g.tone(color, 0.04), bottomColor: toneHex(color, -0.08), materialType: mat, plumMask: 0.2, sides: 5 });
}

// ---------------------------------------------------------------------------------------------------
// gold_fibula: the heavy crossbow brooch: a crossbar with three onion knobs, a ridged bow, a foot with its catch

function onion(g: GearSculptor, p: V3, dir: 1 | -1, k: number): void {
  // a faceted bulb with gadroons, a neck and a button, turned about the crossbar's axis
  turned(
    g,
    [
      [0.011 * k, 0],
      [0.019 * k, 0.005 * k],
      [0.027 * k, 0.017 * k],
      [0.026 * k, 0.029 * k],
      [0.017 * k, 0.04 * k],
      [0.01 * k, 0.046 * k],
      [0.013 * k, 0.05 * k],
      [0.009 * k, 0.058 * k],
      [0, 0.06 * k],
    ],
    {
      color: g.tone(GOLD, 0.025),
      topColor: GOLD_HI,
      bottomColor: GOLD_LO,
      materialType: MAT_BRONZE,
      segs: 16,
      rows: 18,
      wobble: 0,
      plumMask: 0.15,
      pos: p,
      rot: dir > 0 ? LAID_X : [0, 0, Math.PI / 2],
      relief: (v, th) => (v > 0.2 && v < 0.78 ? 0.0028 * k * Math.pow(Math.abs(Math.sin(th * 4)), 0.8) : 0),
      crease: (v, th) => -0.25 * Math.pow(Math.max(0, 1 - Math.abs(Math.sin(th * 4)) * 5), 2) * (v > 0.2 && v < 0.78 ? 1 : 0),
    }
  );
}

function goldFibula(g: GearSculptor): void {
  const PY = pad(g, 0, 0.045, 0.44, 0.4, "#3a4854", MAT_TEXTILE, "#a89c80");
  const cz = -0.105;
  const cy = PY + 0.03;
  // the crossbar: a hollow tube, ringed where the pieces meet, with a knob at each end
  g.rod([-0.128, cy, cz], [0.128, cy, cz], 0.0165, 0.0165, { ...gold(g), sides: 10 });
  for (const x of [-0.108, -0.082, 0.082, 0.108]) g.ring([x, cy, cz], [1, 0, 0], 0.0168, 0.0042, { ...gold(g), sides: 5, segs: 12 });
  onion(g, [-0.128, cy, cz], -1, 1.35);
  onion(g, [0.128, cy, cz], 1, 1.35);
  // the head of the bow clasps the crossbar: a collar with its own bead and rivet
  g.box(0.075, 0.036, 0.04, 0.008, { ...gold(g), pos: [0, cy + 0.007, cz + 0.004] });
  g.ring([0, cy, cz], [1, 0, 0], 0.0215, 0.0058, { ...gold(g), sides: 5, segs: 14 });
  // the bow: a chunky six-sided bar, arched, thickest at the crown, falling to the foot
  const bow: V3[] = [
    [0, cy + 0.012, cz + 0.012],
    [0, cy + 0.04, cz + 0.05],
    [0, cy + 0.05, cz + 0.095],
    [0, cy + 0.032, cz + 0.15],
    [0, PY + 0.012, cz + 0.2],
    [0, PY + 0.008, cz + 0.232],
  ];
  const bowCurve = new THREE.CatmullRomCurve3(bow.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const bowR = (t: number): number => 0.0165 + 0.0085 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05));
  g.cord(bow, bowR, { ...gold(g), sides: 6, segs: 36 });
  // crisp ribs: a raised ring each side of a dark groove, so the eye counts them
  for (let i = 0; i < 9; i++) {
    const t = 0.08 + i * 0.1;
    const q = bowCurve.getPoint(t);
    const d = bowCurve.getTangent(t);
    const r = bowR(t);
    g.ring([q.x, q.y, q.z], [d.x, d.y, d.z], r + 0.0008, 0.0046, { ...gold(g, { color: GOLD_HI }), sides: 5, segs: 12 });
    const q2 = bowCurve.getPoint(t + 0.04);
    g.ring([q2.x, q2.y, q2.z], [d.x, d.y, d.z], bowR(t + 0.04) - 0.0008, 0.0024, { color: "#4a3d28", materialType: MAT_METAL, sides: 4, segs: 12, plumMask: 0.1 });
  }
  // a row of granules down each flank
  for (let i = 0; i < 12; i++) {
    const q = bowCurve.getPoint(0.07 + i * 0.075);
    for (const s2 of [-1, 1]) bead(g, [s2 * (bowR(0.07 + i * 0.075) + 0.001), q.y, q.z], 0.0032, gold(g, { color: GOLD_HI }));
  }
  // three garnets in gold collets on the crown, the one red note
  for (const t of [0.28, 0.5, 0.72]) {
    const q = bowCurve.getPoint(t);
    const r = bowR(t);
    g.lathe([[0, 0], [0.0155, 0], [0.0155, 0.006], [0.012, 0.0095], [0, 0.0095]], 12, { ...gold(g, { color: GOLD_HI }), pos: [0, q.y + r - 0.002, q.z], plumMask: 0.15 });
    g.blob([0, q.y + r + 0.0065, q.z], [0.0112, 0.006, 0.0112], { color: "#6b2a2a", topColor: "#9a4a46", bottomColor: "#431a1a", materialType: MAT_GLASS, segs: 9, plumMask: 0.1 });
  }
  // the foot: a catch plate with its lip, and a bulb at the end like the others
  g.box(0.05, 0.016, 0.062, 0.005, { ...gold(g), pos: [0, PY + 0.008, cz + 0.255] });
  g.box(0.05, 0.026, 0.01, 0.003, { ...gold(g), pos: [0, PY + 0.018, cz + 0.289] });
  onion(g, [0, PY + 0.014, cz + 0.255], 1, 0.0);
  g.rivet([0, PY + 0.017, cz + 0.255], [0, 1, 0], 0.005, { ...gold(g, { color: GOLD_HI }) });
  // the pin, lying under the bow's edge and into the catch
  g.rod([0.034, cy - 0.004, cz + 0.02], [0.03, PY + 0.014, cz + 0.28], 0.0058, 0.0026, { color: "#8f979b", topColor: "#c3c9cb", bottomColor: "#4f565a", materialType: MAT_METAL, sides: 6, plumMask: 0.15 });
  g.ring([0.034, cy - 0.004, cz + 0.02], [0, 0, 1], 0.0085, 0.0028, { ...gold(g), sides: 5, segs: 10 });
}

// ---------------------------------------------------------------------------------------------------
// bronze_fibula: the arched bow brooch seen in profile: spring coil, beaded bow, long pin, catch

function bronzeFibula(g: GearSculptor): void {
  const PY = pad(g, 0, 0.0, 0.44, 0.27, "#cdc2a4", MAT_TEXTILE, "#8a7c5c");
  const bz = 0;
  const cb = (hex = BRONZE, o: Partial<Spec> = {}): Spec => ({ color: g.tone(hex, 0.03), topColor: "#a98a52", bottomColor: toneHex(hex, -0.1), materialType: MAT_BRONZE, plumMask: 0.18, ...o });
  const coil: V3 = [-0.155, PY + 0.048, bz];
  // the spring: seven turns of wire on an iron axle with a bead at each end, the thing that names a bow fibula
  for (let i = 0; i < 8; i++) g.ring([coil[0], coil[1], (i - 3.5) * 0.0125], [0, 0, 1], 0.04, 0.0072, { ...cb(), sides: 6, segs: 18 });
  g.rod([coil[0], coil[1], -0.06], [coil[0], coil[1], 0.06], 0.0055, 0.0055, { ...cb("#58564f"), materialType: MAT_METAL, sides: 5 });
  for (const s2 of [-1, 1]) g.blob([coil[0], coil[1], s2 * 0.066], [0.0125, 0.0125, 0.01], { ...cb("#58564f"), materialType: MAT_METAL, segs: 7 });
  // the bow: a fat arch with a flat leaf-shaped crown, rising from the coil and falling to a long foot
  const B = (t: number): V3 => [lerp(-0.125, 0.15, t), lerp(PY + 0.085, PY + 0.04, t) + 0.1 * Math.sin(Math.PI * Math.pow(t, 0.85)), bz];
  const pts: V3[] = [];
  for (let i = 0; i <= 16; i++) pts.push(B(i / 16));
  g.cord(pts, (t) => 0.0095 + 0.0065 * Math.sin(Math.PI * Math.pow(t, 0.9)), { ...cb(BRONZE, { color: BRONZE }), sides: 8, segs: 48 });
  // transverse ribs on the crown, and a swelling each side of it
  for (let k = 0; k < 7; k++) {
    const t = 0.3 + k * 0.065;
    const p = B(t);
    const q = B(t + 0.02);
    g.ring(p, [q[0] - p[0], q[1] - p[1], 0], 0.0178, 0.0032, { ...cb(BRONZE, { color: toneHex(BRONZE, 0.06) }), sides: 5, segs: 12 });
  }
  for (const t of [0.17, 0.82]) g.blob(B(t), [0.0185, 0.0185, 0.0185], { ...cb(), segs: 9 });
  // the foot: a big folded catch plate with its hook, and a bead at the end of the bow
  const foot = B(1);
  g.box(0.05, 0.034, 0.036, 0.006, { ...cb(), pos: [foot[0] + 0.022, foot[1] - 0.008, bz] });
  g.box(0.012, 0.04, 0.036, 0.004, { ...cb(), pos: [foot[0] + 0.05, foot[1] + 0.002, bz] });
  g.blob([foot[0] + 0.058, foot[1] + 0.026, bz], [0.011, 0.011, 0.011], { ...cb(), segs: 8 });
  // the pin, running from the spring along the table and into the catch
  g.rod([coil[0] + 0.02, PY + 0.0095, bz + 0.0], [foot[0] + 0.03, PY + 0.0095, bz], 0.0052, 0.0022, { ...cb("#6b6a62"), materialType: MAT_METAL, sides: 6 });
  // verdigris where the bow was buried: crisp-edged crusts in the hollows
  for (const [t, s2, k] of [
    [0.12, 1, 1.2],
    [0.22, -1, 0.9],
    [0.6, 1, 1],
    [0.88, -1, 0.8],
  ] as const) {
    const p = B(t);
    g.blob([p[0], p[1] + 0.002, bz + s2 * 0.009], [0.012 * k, 0.0042, 0.0052], { color: g.tone(VERDIGRIS, 0.03), materialType: MAT_BRONZE, plumMask: 0.1, segs: 6 });
  }
  g.blob([coil[0] + 0.012, coil[1] - 0.02, 0.034], [0.01, 0.0058, 0.0075], { color: VERDIGRIS, materialType: MAT_BRONZE, plumMask: 0.1, segs: 6 });
  // a loose thread of linen: the brooch is what held the cloak shut
  thread(g, [[0.2, PY + 0.003, 0.1], [0.13, PY + 0.003, 0.125], [0.07, PY + 0.003, 0.095], [0.0, PY + 0.003, 0.115]], 0.0036, "#ddd2b8");
}

// ---------------------------------------------------------------------------------------------------
// gold_signet_ring: a hoop that flares into broad shoulders and an oval bezel with a carnelian intaglio,
// stood on a rolled velvet cushion

function signetRing(g: GearSculptor): void {
  const rollR = 0.056;
  const ri = 0.116;
  const th = 0.024;
  const ro = ri + th;
  const yc = rollR * 2 + ri;
  const s = 0.75; // the bezel's turn about the hoop: up and toward the viewer
  const e = (psi: number): V3 => [0, Math.cos(s + psi), Math.sin(s + psi)];
  // the cushion: a roll of dark velvet gathered at both ends with a cord
  turned(
    g,
    [
      [0, 0],
      [0.04, 0.01],
      [0.053, 0.05],
      [rollR, 0.17],
      [0.053, 0.29],
      [0.04, 0.33],
      [0, 0.34],
    ],
    {
      color: "#4a5640",
      bottomColor: "#323c2c",
      materialType: MAT_TEXTILE,
      segs: 22,
      rows: 14,
      wobble: 0.03,
      plumMask: 0.2,
      pos: [-0.17, rollR, 0],
      rot: LAID_X,
      relief: (v, thh) => 0.004 * Math.sin(thh * 3 + v * 9) * smoothstep(0.1, 0.4, v) * (1 - smoothstep(0.7, 0.95, v)),
      paint: (v, thh, y) => {
        const c = col("#4d5a42");
        c.multiplyScalar(0.92 + 0.14 * ringNoise(thh, 3, y * 18, 4));
        // the nap lies the other way along a worn stripe where fingers have lifted the ring on and off
        c.lerp(col("#6b7a5a"), 0.25 * smoothstep(0.55, 0.9, ringNoise(thh, 2, y * 9, 8)));
        return c;
      },
    }
  );
  for (const x of [-0.147, 0.147]) {
    g.ring([x, rollR, 0], [1, 0, 0], 0.044, 0.0042, { color: g.tone("#c9b88a", 0.03), materialType: MAT_HAIR, sides: 5, segs: 16, plumMask: 0.2 });
    // the cord's two ends hang as a tassel
    g.cord([[x, rollR + 0.044, 0.004], [x + Math.sign(x) * 0.008, rollR + 0.052, 0.03], [x + Math.sign(x) * 0.016, rollR + 0.03, 0.058]], 0.0034, { color: "#c9b88a", materialType: MAT_HAIR, sides: 5, plumMask: 0.2 });
    g.blob([x + Math.sign(x) * 0.016, rollR + 0.024, 0.064], [0.0075, 0.011, 0.0075], { color: g.tone("#b9a878", 0.04), materialType: MAT_HAIR, segs: 6, plumMask: 0.2 });
  }
  // the hoop: a band whose width and weight swell toward the bezel
  g.patch(
    64,
    6,
    (u, v, out) => {
      const psi = (u > 0.5 ? u - 1 : u) * TAU;
      const w = 0.046 + 0.034 * (1 - smoothstep(0.2, 1.0, Math.abs(psi)));
      const rad = ro - 0.004 * Math.pow((v - 0.5) * 2, 2) + 0.013 * (1 - smoothstep(0.2, 1.1, Math.abs(psi)));
      const q = e(psi);
      out.set((v - 0.5) * w, yc + q[1] * rad, q[2] * rad);
    },
    {
      ...gold(g),
      closeU: true,
      thickness: th,
      plumMask: 0.15,
      crease: (u, v) => 0.1 * Math.pow(Math.abs(v - 0.5) * 2, 3) - 0.15 * (u > 0.45 && u < 0.55 ? 0 : 0),
      paint: (u, v) => {
        // worn bright along the shoulders where thumb and cloth touch it, dull in the hollow of the hoop
        const c = col(GOLD);
        c.lerp(col(GOLD_HI), 0.28 * Math.pow(Math.abs(v - 0.5) * 2, 2) + 0.12 * ringNoise(u * TAU, 4, v * 6, 3));
        return c;
      },
    }
  );
  // the bezel: a collet with a beaded rim round a flat stone, on a frame set in the hoop's top
  const d = e(0);
  const f = new Frame([0, yc + d[1] * (ro - 0.001), d[2] * (ro - 0.001)], [1, 0, 0], [0, d[2], -d[1]]);
  const rot = f.lathe();
  g.lathe(
    [
      [0, 0],
      [0.066, 0],
      [0.065, 0.006],
      [0.061, 0.011],
      [0.052, 0.013],
      [0.048, 0.02],
      [0, 0.02],
    ],
    28,
    { ...gold(g), pos: f.p(0, 0, 0), rot, scale: [1.3, 1, 1], plumMask: 0.15, bevelBoost: 1.5 }
  );
  // the carnelian: a flat bevelled stone, the red the one saturated note
  g.lathe(
    [
      [0, 0.0185],
      [0.049, 0.0185],
      [0.05, 0.0225],
      [0.04, 0.029],
      [0, 0.029],
    ],
    28,
    { color: "#5f2c25", topColor: "#7b4034", bottomColor: "#3f1c17", materialType: MAT_GLASS, pos: f.p(0, 0, 0), rot, scale: [1.3, 1, 1], plumMask: 0.1, bevelBoost: 1.2 }
  );
  // granulation round the collet
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + 0.1;
    bead(g, f.p(Math.cos(a) * 0.0825, Math.sin(a) * 0.064, 0.012), 0.0042, gold(g, { color: GOLD_HI }));
  }
  // the intaglio: a laurel sprig cut in the stone, drawn as dark proud lines (a painted hairline would not exist)
  const IN = "#2f100c";
  const lp = (a: number, b: number): V3 => f.p(a, b, 0.0295);
  const stem: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    stem.push(lp(lerp(-0.06, 0.06, t), -0.022 + 0.04 * Math.sin(Math.PI * t)));
  }
  g.cord(stem, 0.0028, { color: IN, materialType: MAT_METAL, sides: 4, plumMask: 0.1, segs: 24 });
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const cx = lerp(-0.06, 0.06, t);
    const cy2 = -0.022 + 0.04 * Math.sin(Math.PI * t);
    const slope = Math.atan2(0.04 * Math.PI * Math.cos(Math.PI * t), 0.12);
    for (const sgn of [-1, 1]) g.blob(lp(cx + Math.cos(slope + sgn * 0.9) * 0.009, cy2 + Math.sin(slope + sgn * 0.9) * 0.009), [0.0105, 0.0042, 0.003], { color: IN, materialType: MAT_METAL, segs: 5, plumMask: 0.1, rot: f.radial(slope + sgn * 0.9) });
  }
}

// ---------------------------------------------------------------------------------------------------
// bulla_amulet: the lentoid gold locket on its cord, sunk a little in a tasselled cushion

function bulla(g: GearSculptor): void {
  const tilt = 0.95;
  // the cushion: a puffed oval, quilted by the ties that hold its stuffing
  turned(
    g,
    [
      [0, 0],
      [0.15, 0],
      [0.185, 0.014],
      [0.19, 0.032],
      [0.15, 0.048],
      [0.06, 0.053],
      [0, 0.046],
    ],
    {
      color: "#4a2431",
      bottomColor: "#331822",
      materialType: MAT_TEXTILE,
      segs: 28,
      rows: 14,
      wobble: 0.025,
      plumMask: 0.2,
      oval: [1, 0.78],
      relief: (v, th) => (v > 0.7 ? -0.006 * Math.exp(-Math.pow(Math.abs(Math.sin(th * 2)) * 4, 2)) * 0 : 0),
      paint: (v, th, y) => {
        const c = col("#4e2735");
        c.multiplyScalar(0.9 + 0.2 * ringNoise(th, 3, y * 24, 2));
        // a gilt braid round the seam
        c.lerp(col("#b9a06a"), smoothstep(0.02, 0.0, Math.abs(y - 0.026)) * 0.9);
        return c;
      },
      cuts: [0.0245, 0.0275],
    }
  );
  const f = new Frame([0, 0.047 + Math.cos(tilt) * 0.135 - 0.004 + 0.0, 0.065], [1, 0, 0], [0, Math.cos(tilt), -Math.sin(tilt)]);
  const Rb = 0.135;
  const dome: [number, number][] = [
    [0, 0.07],
    [0.03, 0.069],
    [0.06, 0.064],
    [0.09, 0.054],
    [0.115, 0.038],
    [0.13, 0.016],
    [0.136, 0],
  ];
  const hAt = (r: number): number => {
    for (let i = 0; i < dome.length - 1; i++) {
      if (r <= dome[i + 1][0]) return lerp(dome[i][1], dome[i + 1][1], (r - dome[i][0]) / Math.max(1e-6, dome[i + 1][0] - dome[i][0]));
    }
    return 0;
  };
  // two convex shells and the seam where they were soldered; each is chased with a ring of flutes, so light runs round it
  // the cushion's piping: a gilt cord sewn round the seam
  g.ring([0, 0.027, 0], [0, 1, 0], 0.19, 0.0072, { color: "#b3996a", materialType: MAT_HAIR, sides: 5, segs: 48, scale: [1, 0.78, 1], plumMask: 0.2 });
  for (const back of [false, true]) {
    turned(g, dome.map(([r, h]) => [r, h] as [number, number]).reverse(), {
      ...gold(g),
      pos: f.p(0, 0, 0),
      rot: f.lathe(back),
      segs: 40,
      rows: 18,
      wobble: 0,
      plumMask: 0.15,
      relief: (v, th) => (v > 0.1 && v < 0.6 ? 0.0062 * Math.pow(Math.abs(Math.sin(th * 12)), 0.8) * Math.sin(Math.PI * (v - 0.1) / 0.5) : 0),
      paint: (v, th, y, r) => {
        const c = col(GOLD);
        c.lerp(col(GOLD_HI), 0.28 * (1 - smoothstep(0.0, 0.08, r)) + 0.2 * ringNoise(th, 3, r * 30, 7));
        // engraved circles with a crisp dark edge, and a band of darker gold where the beaded ring sits
        c.lerp(col(GOLD_LO), smoothstep(0.0034, 0.0016, Math.abs(r - 0.088)) * 0.85 + smoothstep(0.0034, 0.0016, Math.abs(r - 0.126)) * 0.85);
        c.lerp(col("#7e6c42"), smoothstep(0.1, 0.108, r) * (1 - smoothstep(0.124, 0.13, r)) * 0.55);
        // dirt gathered at the seam
        c.lerp(col("#5b4a2a"), smoothstep(0.128, 0.136, r) * 0.6);
        return c;
      },
      cuts: [],
    });
  }
  g.ring(f.p(0, 0, 0), f.axisZ(), 0.137, 0.0082, { ...gold(g, { color: "#4f4229" }), materialType: MAT_METAL, sides: 6, segs: 40 });
  // twisted wire along the seam: a row of tiny beads each side
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    for (const zz of [-0.0085, 0.0085]) bead(g, f.p(Math.cos(a) * 0.1375, Math.sin(a) * 0.1375, zz), 0.0042, gold(g, { color: GOLD_HI }));
  }
  // embossed work: a beaded circle, a ring of dots, and a rosette of eight petals round a boss
  g.ring(f.p(0, 0, hAt(0.098) + 0.001), f.axisZ(), 0.098, 0.0042, { ...gold(g, { color: GOLD_HI }), sides: 5, segs: 40 });
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * TAU;
    bead(g, f.p(Math.cos(a) * 0.116, Math.sin(a) * 0.116, hAt(0.116) + 0.002), 0.0046, gold(g, { color: g.tone(GOLD_HI, 0.04) }));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const pr = 0.047;
    g.blob(f.p(Math.cos(a) * pr, Math.sin(a) * pr, hAt(pr) + 0.003), [0.027, 0.0125, 0.0085], { ...gold(g), segs: 7, rot: f.radial(a) });
  }
  g.blob(f.p(0, 0, hAt(0) + 0.002), [0.02, 0.02, 0.0125], { ...gold(g, { color: GOLD_HI }), segs: 10 });
  // the lug at the top and the ring the cord runs through
  g.rod(f.p(0, Rb - 0.004, 0), f.p(0, Rb + 0.016, 0), 0.0165, 0.012, { ...gold(g), sides: 10 });
  g.ring(f.p(0, Rb + 0.026, 0), [f.x.x, f.x.y, f.x.z], 0.0125, 0.0052, { ...gold(g), sides: 6, segs: 14 });
  // the cord: red wool twisted, up over the shoulder and down to coil on the cushion's side
  const P0 = f.p(0, Rb + 0.03, 0);
  const cord: V3[] = [P0, [P0[0] + 0.03, P0[1] + 0.02, P0[2] - 0.03], [0.11, P0[1] - 0.02, P0[2] - 0.06], [0.2, 0.09, -0.07], [0.235, 0.04, 0.0], [0.215, 0.014, 0.09], [0.15, 0.011, 0.16], [0.09, 0.011, 0.175], [0.06, 0.011, 0.15], [0.085, 0.011, 0.13], [0.12, 0.011, 0.15]];
  g.cord(cord, 0.0062, { color: "#8a3a33", bottomColor: "#5c2420", materialType: MAT_HAIR, sides: 6, segs: 60, plumMask: 0.2 });
  // the twist: pale wraps at intervals
  for (let i = 3; i < cord.length - 2; i++) g.ring([(cord[i][0] + cord[i + 1][0]) / 2, (cord[i][1] + cord[i + 1][1]) / 2, (cord[i][2] + cord[i + 1][2]) / 2], [cord[i + 1][0] - cord[i][0], cord[i + 1][1] - cord[i][1], cord[i + 1][2] - cord[i][2]], 0.0064, 0.0016, { color: "#c9b88a", materialType: MAT_HAIR, sides: 4, segs: 8, plumMask: 0.2 });
  g.blob([0.12, 0.012, 0.15], [0.012, 0.01, 0.012], { color: "#8a3a33", materialType: MAT_HAIR, segs: 6, plumMask: 0.2 });
}

// ---------------------------------------------------------------------------------------------------
// ivory_hairpins: a double comb standing in its oak rest, two pins laid on a leather scrap

function ivoryHairpins(g: GearSculptor): void {
  const IV = "#cdb88a";
  const ivory = (o: Partial<Spec> = {}): Spec => ({ color: g.tone(IV, 0.03), topColor: "#f2ead4", bottomColor: "#c4b48f", materialType: MAT_ORGANIC, plumMask: 0.2, ...o });
  // the rest: two rails and two end blocks of oak
  const hy = 0.036;
  for (const z of [-0.0185, 0.0185]) g.box(0.34, hy, 0.02, 0.004, { color: g.tone(PAL.oak, 0.03), topColor: PAL.ash, bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, pos: [0, hy / 2, z], plumMask: 0.3 });
  for (const x of [-0.18, 0.18]) g.box(0.032, hy + 0.008, 0.074, 0.005, { color: g.tone(PAL.oak, 0.03), topColor: PAL.ash, bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, pos: [x, (hy + 0.008) / 2, 0], plumMask: 0.3 });
  // the comb: coarse teeth below, the bar, fine teeth above
  const y0 = 0.016;
  const yb0 = 0.108;
  const yb1 = 0.162;
  const yTop = 0.222;
  for (let i = 0; i < 14; i++) {
    const x = -0.143 + i * 0.022;
    g.rod([x, y0, 0], [x, yb0 + 0.004, 0], 0.0042, 0.0076, { ...ivory(), sides: 6 });
  }
  for (let i = 0; i < 28; i++) {
    const x = -0.1458 + i * 0.0108;
    const lean = Math.sin(i * 1.7) * 0.0012;
    g.rod([x + lean, yTop, 0], [x, yb1 - 0.004, 0], 0.0019, 0.0043, { ...ivory({ color: g.tone(IV, 0.04) }), sides: 4 });
  }
  g.box(0.318, yb1 - yb0, 0.0175, 0.006, { ...ivory(), pos: [0, (yb0 + yb1) / 2, 0] });
  // carved: a medallion between two arcades of three arches, each arch a dark recess with a pale frame
  const yc = (yb0 + yb1) / 2;
  g.ring([0, yc, 0.0092], [0, 0, 1], 0.0165, 0.0027, { ...ivory({ color: "#c2ac80" }), sides: 5, segs: 20 });
  g.blob([0, yc, 0.0098], [0.007, 0.007, 0.003], { ...ivory({ color: "#c2ac80" }), segs: 6 });
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const x = sx * (0.052 + k * 0.034);
      g.slab(0.019, 0.026, 0.0026, { color: "#5e4a2e", materialType: MAT_ORGANIC, pos: [x, yc - 0.004, 0.0089], plumMask: 0.1 });
      g.blob([x, yc + 0.009, 0.0089], [0.0095, 0.0075, 0.0026], { color: "#5e4a2e", materialType: MAT_ORGANIC, segs: 8, plumMask: 0.1 });
    }
  }
  // the bar's end knobs and the dark grime where it was gripped
  for (const sx of [-1, 1]) g.blob([sx * 0.158, yc, 0], [0.0075, (yb1 - yb0) * 0.47, 0.0088], { ...ivory({ color: "#d9cba9" }), segs: 8 });
  // the pins, laid on a scrap of tooled leather
  const PY = pad(g, 0.0, 0.135, 0.4, 0.16, "#5a4636", MAT_LEATHER, "#b9a07a");
  // one: a pearl head on a gold cup, a ringed ivory shaft
  const h1: V3 = [-0.162, PY + 0.027, 0.12];
  const t1: V3 = [0.15, PY + 0.0025, 0.15];
  g.rod(h1, t1, 0.0078, 0.0018, { ...ivory(), sides: 7 });
  for (const t of [0.12, 0.2, 0.28]) {
    const p: V3 = [lerp(h1[0], t1[0], t), lerp(h1[1], t1[1], t), lerp(h1[2], t1[2], t)];
    g.ring(p, [t1[0] - h1[0], t1[1] - h1[1], t1[2] - h1[2]], 0.0072 - t * 0.008, 0.0022, { ...gold(g), sides: 4, segs: 10 });
  }
  g.lathe([[0.007, 0], [0.016, 0.008], [0.017, 0.012], [0.0, 0.012]], 12, { ...gold(g), pos: [h1[0] + 0.004, h1[1] + 0.0, h1[2]], rot: [0, 0, Math.PI / 2 + 0.05], plumMask: 0.15 });
  g.blob([h1[0] - 0.024, h1[1] + 0.001, h1[2]], [0.0265, 0.0265, 0.0265], { color: ITEM_PAL.pearl, topColor: "#faf4e8", bottomColor: "#bdb4a4", materialType: MAT_GLASS, segs: 12, plumMask: 0.1 });
  // two: an ivory shaft with a carved pine-cone head and gold bands
  const h2: V3 = [0.162, PY + 0.03, 0.152];
  const t2: V3 = [-0.14, PY + 0.0025, 0.12];
  g.rod(h2, t2, 0.0082, 0.0018, { ...ivory({ color: g.tone("#d8c9a4", 0.03) }), sides: 7 });
  for (const t of [0.14, 0.34]) {
    const p: V3 = [lerp(h2[0], t2[0], t), lerp(h2[1], t2[1], t), lerp(h2[2], t2[2], t)];
    g.ring(p, [t2[0] - h2[0], t2[1] - h2[1], t2[2] - h2[2]], 0.0078 - t * 0.008, 0.0022, { ...gold(g), sides: 4, segs: 10 });
  }
  // a carved pomegranate finial: round body, a gold band at the neck, a crown of five sepals
  turned(g, [[0.0, 0], [0.012, 0.002], [0.022, 0.012], [0.025, 0.025], [0.02, 0.037], [0.012, 0.042], [0.015, 0.047], [0.008, 0.056], [0.0, 0.058]], {
    ...ivory({ color: g.tone("#e0d0a8", 0.02) }),
    segs: 20,
    rows: 22,
    wobble: 0.01,
    pos: [h2[0] - 0.006, h2[1], h2[2]],
    scale: [1.45, 1.45, 1.45],
    rot: LAID_X,
    relief: (v, th) => (v > 0.62 ? 0.006 * Math.pow(Math.max(0, Math.sin(th * 5)), 1.5) * smoothstep(0.62, 0.9, v) : 0),
    crease: (v, th) => (v > 0.1 && v < 0.6 ? -0.25 * Math.pow(Math.max(0, 1 - Math.abs(Math.sin(th * 4)) * 5), 2) : 0),
  });
  g.ring([h2[0] + 0.004, h2[1], h2[2]], [1, 0, 0], 0.016, 0.0034, { ...gold(g), sides: 5, segs: 12 });
}

// ---------------------------------------------------------------------------------------------------
// amber_necklace: a graduated strand of honey beads over a leather-covered neck form, one raw nugget for a pendant

function amberNecklace(g: GearSculptor): void {
  // a pad of dark velvet, its hem couched with gilt thread, for honey to glow against
  const PY = pad(g, 0, 0.0, 0.43, 0.38, "#3a2d27", MAT_TEXTILE, "#8f7a52");
  // the strand lies as it was laid down: an open loop, the front belly sagging, the two ends meeting at the clasp
  const at = (a: number): [number, number] => {
    const sx = Math.sin(a);
    const cz = -Math.cos(a);
    return [sx * 0.195, cz * (cz > 0 ? 0.125 : 0.15) - 0.02];
  };
  const N = 19;
  const honey = ["#5c2a1d", "#7b3b23", "#a06a2e", "#c28f42", "#8a4f28", "#b27a36"];
  const bR = (a: number): number => 0.0105 + 0.0135 * Math.pow(Math.sin(a / 2), 2.2);
  const thr: V3[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = 0.14 + (i / 40) * (TAU - 0.28);
    const [x, z] = at(a);
    thr.push([x, PY + 0.012, z]);
  }
  g.cord(thr, 0.0052, { color: "#cdbb94", materialType: MAT_HAIR, sides: 4, segs: 90, plumMask: 0.2 });
  for (let i = 0; i < N; i++) {
    const a = 0.2 + ((i + 0.5) / N) * (TAU - 0.4);
    const [x, z] = at(a);
    const R = bR(a) * (0.72 + 0.6 * g.rnd());
    const c = honey[Math.floor(g.rnd() * honey.length)];
    g.blob([x, PY + R * 0.9, z], [R * (1 + 0.1 * g.rnd()), R * (0.88 + 0.08 * g.rnd()), R * (1 + 0.1 * g.rnd())], {
      color: c,
      topColor: toneHex(c, 0.16),
      bottomColor: toneHex(c, -0.16),
      materialType: MAT_GLASS,
      segs: 10,
      plumMask: 0.1,
    });
    // a pinprick of gold between the larger beads
    if (i % 4 === 2) bead(g, [x, PY + 0.006, z], 0.0042, gold(g));
  }
  // the clasp at the back: a hook and an eye
  const [bx, bz] = at(0.0);
  g.ring([bx - 0.016, PY + 0.01, bz], [0, 1, 0], 0.0105, 0.003, { ...gold(g), sides: 5, segs: 14 });
  g.ring([bx + 0.016, PY + 0.01, bz], [0, 1, 0], 0.0105, 0.003, { ...gold(g), sides: 5, segs: 14 });
  g.rod([bx - 0.006, PY + 0.01, bz], [bx + 0.006, PY + 0.01, bz], 0.003, 0.003, { ...gold(g), sides: 5 });
  // the pendant: a raw nugget in a gold cap hanging from the belly, with a fly caught in it
  const [fx, fz] = at(Math.PI);
  const R0 = bR(Math.PI);
  g.ring([fx, PY + 0.01, fz + R0 + 0.012], [0, 1, 0], 0.0105, 0.003, { ...gold(g), sides: 5, segs: 14 });
  const pz = fz + R0 + 0.065;
  orb(g, [fx, PY + 0.03, pz], [0.036, 0.03, 0.046], {
    nu: 16,
    nv: 12,
    color: "#b27836",
    materialType: MAT_GLASS,
    sit: 0.5,
    bump: (th, ph) => 0.12 * (ringNoise(th, 1.8, ph * 3, 9) - 0.5) + 0.05 * Math.sin(th * 2 + ph * 5),
    paint: (th, ph) => {
      const c = col("#9a6e34");
      c.lerp(col("#b99454"), smoothstep(0.35, 0.75, ringNoise(th, 1.6, ph * 4, 5)) * 0.5);
      c.lerp(col("#8a5a24"), (1 - smoothstep(0.0, 0.5, ph)) * 0.5);
      // a crisp cloudy band cut across it
      c.lerp(col("#d6bb7c"), smoothstep(0.03, 0.0, Math.abs(ph - 0.62 - 0.1 * Math.sin(th * 3))) * 0.6);
      return c;
    },
  });
  g.blob([fx + 0.008, PY + 0.056, pz + 0.01], [0.0105, 0.0032, 0.0048], { color: "#2f241c", materialType: MAT_METAL, segs: 5, plumMask: 0.1, rot: [0, 0.5, 0] });
  g.cord([[fx + 0.003, PY + 0.056, pz - 0.001], [fx + 0.012, PY + 0.0565, pz + 0.018]], 0.0016, { color: "#2f241c", materialType: MAT_METAL, sides: 4, plumMask: 0.1 });
  g.lathe([[0.016, 0], [0.013, 0.011], [0.006, 0.019], [0, 0.02]], 10, { ...gold(g), pos: [fx, PY + 0.034, pz - 0.034], rot: [Math.PI / 2 + 0.2, 0, 0] });
  g.cord([[fx, PY + 0.011, fz + R0 + 0.02], [fx, PY + 0.02, pz - 0.034]], 0.0028, { ...gold(g), sides: 5 });
}

// ---------------------------------------------------------------------------------------------------
// emerald_earrings: a pair of gold crescents hung with chains, an emerald and two pearls each, on a little rail

function emeraldEarrings(g: GearSculptor): void {
  const oak = (): Spec => ({ color: g.tone(PAL.oak, 0.03), topColor: PAL.ash, bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, plumMask: 0.3 });
  // the rail: a turned foot, a post, and a bar with turned knobs
  turned(g, [[0, 0], [0.085, 0], [0.088, 0.008], [0.07, 0.016], [0.03, 0.026], [0.012, 0.045], [0.011, 0.31], [0.0, 0.312]], { ...oak(), segs: 22, rows: 20, wobble: 0.01 });
  g.rod([-0.19, 0.315, 0], [0.19, 0.315, 0], 0.0075, 0.0075, { ...oak(), sides: 8 });
  for (const sx of [-1, 1]) g.blob([sx * 0.195, 0.315, 0], [0.013, 0.013, 0.013], { ...oak(), segs: 8 });
  g.blob([0, 0.318, 0], [0.016, 0.014, 0.016], { ...oak(), segs: 8 });
  for (const sx of [-1, 1]) {
    const x0 = sx * 0.108;
    const lunY = 0.268;
    // the ear wire: a hook over the rail
    g.ring([x0, 0.315, 0], [1, 0, 0], 0.0105, 0.0025, { ...gold(g), sides: 5, segs: 14, arc: Math.PI * 1.3 });
    g.rod([x0, 0.3055, 0.0105], [x0, lunY + 0.04, 0.003], 0.0026, 0.0026, { ...gold(g), sides: 5 });
    // the crescent: swollen at the belly, drawn out to fine tips, with a row of granules along its lower edge
    const lun: V3[] = [];
    const LR = 0.066;
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI + 0.38 + (i / 14) * (Math.PI - 0.76);
      lun.push([x0 + Math.cos(a) * LR, lunY + 0.012 + Math.sin(a) * LR * 0.8, 0]);
    }
    g.cord(lun, (t) => 0.0034 + 0.0108 * Math.pow(Math.sin(Math.PI * t), 0.8), { ...gold(g), sides: 8, segs: 42 });
    for (let i = 1; i < 14; i++) {
      const p = lun[i];
      if (i % 2 === 0) bead(g, [p[0], p[1] - 0.0135 * Math.sin(Math.PI * (i / 14)) - 0.0035, 0.0], 0.0034, gold(g, { color: GOLD_HI }));
      else bead(g, [p[0], p[1], 0.0115 * Math.sin(Math.PI * (i / 14)) + 0.0013], 0.0032, gold(g, { color: GOLD_HI }));
    }
    for (const t of [lun[0], lun[14]]) g.blob([t[0], t[1] + 0.002, 0], [0.0062, 0.0062, 0.0062], { ...gold(g, { color: GOLD_HI }), segs: 6 });
    // a green stone set at the belly of the crescent
    g.blob([x0, lunY + 0.012 - LR * 0.8 + 0.0, 0.009], [0.011, 0.0075, 0.005], { color: ITEM_PAL.emerald, topColor: "#8dbf9f", bottomColor: "#2f5640", materialType: MAT_GLASS, segs: 8, plumMask: 0.1 });
    // three chains hang from the belly and the sides: the long one carries the emerald, the short pair a pearl each
    const belly: V3 = [x0, lunY + 0.012 - LR * 0.8 - 0.013, 0];
    chain(g, belly, [x0, 0.148, 0], 5, 0.0069, 0.0023, gold(g));
    for (const side of [-1, 1]) {
      const a0: V3 = [x0 + side * 0.034, lunY + 0.012 - Math.sqrt(Math.max(0, LR * LR - 0.034 * 0.034)) * 0.8 - 0.012, 0];
      chain(g, a0, [x0 + side * 0.04, 0.178, 0], 3, 0.0055, 0.002, gold(g));
      g.lathe([[0.0075, 0], [0.012, 0.005], [0.009, 0.011], [0, 0.011]], 10, { ...gold(g), pos: [x0 + side * 0.04, 0.178 - 0.003, 0], rot: [Math.PI, 0, 0], plumMask: 0.15 });
      g.blob([x0 + side * 0.04, 0.178 - 0.0235, 0], [0.0175, 0.0175, 0.0175], { color: g.tone(ITEM_PAL.pearl, 0.02), topColor: "#faf4e8", bottomColor: "#b7ad9c", materialType: MAT_GLASS, segs: 12, plumMask: 0.1 });
    }
    // the emerald: a long step-cut drop in a gold cap and claws
    g.lathe([[0.0105, 0], [0.0155, 0.0045], [0.0135, 0.012], [0.0, 0.0145]], 10, { ...gold(g), pos: [x0, 0.148 + 0.003, 0], plumMask: 0.15 });
    g.ring([x0, 0.149, 0], [0, 1, 0], 0.01, 0.0021, { ...gold(g), sides: 4, segs: 10 });
    g.lathe(
      [
        [0.0, 0],
        [0.0095, 0.003],
        [0.0215, 0.016],
        [0.0225, 0.04],
        [0.0185, 0.062],
        [0.0095, 0.078],
        [0.0, 0.082],
      ],
      6,
      { color: "#41735a", topColor: "#6fa384", bottomColor: "#27493a", materialType: MAT_GLASS, pos: [x0, 0.1445, 0], rot: [Math.PI, 0, 0.3], scale: [1, 1, 0.62], plumMask: 0.1, bevelBoost: 1.8 }
    );
    g.ring([x0, 0.1195, 0], [0, 1, 0], 0.0215, 0.0024, { ...gold(g), sides: 4, segs: 14 });
  }
}

// ---------------------------------------------------------------------------------------------------
// silver_mirror: a polished silver disc with a laurel wreath of gold at the rim and a turned baluster handle

function silverMirror(g: GearSculptor): void {
  const handleTop = 0.2;
  const R = 0.164;
  const cy = handleTop + R - 0.004;
  // the handle: a turned baluster with gilt collars, standing on its own foot
  turned(
    g,
    ([
      [0.046, 0],
      [0.048, 0.007],
      [0.034, 0.016],
      [0.017, 0.03],
      [0.0165, 0.04],
      [0.027, 0.054],
      [0.029, 0.068],
      [0.02, 0.082],
      [0.0125, 0.094],
      [0.0125, 0.112],
      [0.02, 0.124],
      [0.02, 0.134],
      [0.0115, 0.148],
      [0.0165, 0.172],
    ] as [number, number][]).map(([r, h]) => [r * 1.1, h * 1.163] as [number, number]),

    {
      color: SILVER,
      topColor: SILVER_HI,
      bottomColor: SILVER_LO,
      materialType: MAT_METAL,
      segs: 24,
      rows: 40,
      wobble: 0,
      plumMask: 0.15,
      paint: (v, th, y) => {
        const c = col(SILVER);
        c.multiplyScalar(0.93 + 0.1 * ringNoise(th, 3, y * 30, 5));
        // tarnish gathers in the necks with a crisp tide line
        const neck = Math.min(Math.abs(y - 0.0465), Math.abs(y - 0.109), Math.abs(y - 0.172));
        c.lerp(col("#59605f"), smoothstep(0.011, 0.006, neck) * 0.65);
        return c;
      },
    }
  );
  for (const [y, rr] of [[0.0552, 0.0248], [0.1006, 0.0182], [0.138, 0.016], [0.16, 0.0204]] as const) g.ring([0, y, 0], [0, 1, 0], rr, 0.004, { ...gold(g), sides: 5, segs: 20 });
  // the disc: a thin lens, bright in the middle and tarnished toward the rim, a cord of beading round it
  turned(
    g,
    [
      [0, 0],
      [0.152, 0],
      [0.162, 0.004],
      [R, 0.009],
      [0.161, 0.014],
      [0.15, 0.0165],
      [0, 0.0165],
    ],
    {
      color: SILVER,
      topColor: SILVER_HI,
      bottomColor: SILVER_LO,
      materialType: MAT_METAL,
      segs: 56,
      rows: 14,
      wobble: 0,
      plumMask: 0.12,
      pos: [0, cy, 0],
      rot: [Math.PI / 2, 0, 0],
      cuts: [0.0155],
      paint: (v, th, y, r) => {
        const front = y > 0.0155;
        const c = col(front ? "#848c90" : "#7d8487");
        const x = r * Math.sin(th);
        const wy = -r * Math.cos(th);
        if (front) {
          // a bright pool of sky in the middle, then a pale diagonal sheen across it
          c.lerp(col("#b9c0c2"), (1 - smoothstep(0.02, 0.13, r)) * 0.75);
          c.lerp(col("#dfe4e4"), smoothstep(0.035, 0.0, Math.abs(x * 0.7 + wy * 0.7 - 0.03)) * 0.5);
        }
        // tarnish with an edge: patches that have blued toward the rim
        const tar = smoothstep(0.1, 0.16, r) * smoothstep(0.52, 0.56, ringNoise(th, 3.2, r * 22, 4));
        c.lerp(col("#6e7679"), tar * 0.7);
        c.multiplyScalar(0.96 + 0.07 * ringNoise(th, 6, r * 40, 2));
        return c;
      },
    }
  );
  // an engraved ring inside the wreath and a second inside that: built lines, laid a hair proud
  g.ring([0, cy, 0.0175], [0, 0, 1], 0.118, 0.0016, { color: "#6f7679", materialType: MAT_METAL, sides: 4, segs: 64, plumMask: 0.1 });
  g.ring([0, cy, 0.0175], [0, 0, 1], 0.112, 0.001, { color: "#7e8588", materialType: MAT_METAL, sides: 4, segs: 64, plumMask: 0.1 });
  // beaded rim
  g.ring([0, cy, 0.0085], [0, 0, 1], 0.1645, 0.0065, { ...silver(g, { color: SILVER_HI }), sides: 6, segs: 64 });
  // the laurel wreath: a gilt stem round the rim, leaves in pairs all running one way, and berries
  g.ring([0, cy, 0.0175], [0, 0, 1], 0.1385, 0.0032, { ...gold(g), sides: 5, segs: 64 });
  const L = 22;
  for (let i = 0; i < L; i++) {
    const a = (i / L) * TAU;
    const root: V3 = [Math.cos(a) * 0.1385, cy + Math.sin(a) * 0.1385, 0.0185];
    const tan: V3 = [-Math.sin(a), Math.cos(a), 0];
    const out: V3 = [Math.cos(a), Math.sin(a), 0];
    for (const side of [1, -1]) {
      const dir: V3 = [tan[0] * 0.86 + out[0] * 0.5 * side, tan[1] * 0.86 + out[1] * 0.5 * side, 0.03];
      g.blade({
        color: g.tone(GOLD, 0.03),
        topColor: GOLD_HI,
        bottomColor: GOLD_LO,
        materialType: MAT_BRONZE,
        plumMask: 0.15,
        segs: 4,
        section: "midrib",
        frame: (t) => ({ c: [root[0] + dir[0] * 0.034 * t, root[1] + dir[1] * 0.034 * t, root[2] + 0.0025 * Math.sin(t * 3)], w: [-dir[1], dir[0], 0], th: [0, 0, 1] }),
        halfWidth: (t) => 0.0021 + 0.0074 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)),
        halfThick: () => 0.0016,
        edgeBevel: 0.4,
      });
    }
    if (i % 3 === 0) bead(g, [root[0] + out[0] * 0.0, root[1] + out[1] * 0.0, 0.0215], 0.0046, gold(g, { color: GOLD_HI }));
  }
  // a gilt ribbon tying the wreath at the foot, where it meets the handle
  g.box(0.032, 0.018, 0.008, 0.003, { ...gold(g), pos: [0, cy - 0.1405 - 0.0, 0.0215] });
  // the back: a chased rosette, to be seen when the mirror is turned
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.blob([Math.cos(a) * 0.045, cy + Math.sin(a) * 0.045, -0.002], [0.026, 0.0115, 0.004], { ...silver(g, { color: SILVER_HI }), segs: 7, rot: [0, 0, a] });
  }
  g.blob([0, cy, -0.003], [0.026, 0.026, 0.006], { ...silver(g, { color: SILVER_HI }), segs: 10 });
  g.ring([0, cy, -0.0006], [0, 0, 1], 0.09, 0.0022, { ...silver(g, { color: SILVER_LO }), sides: 4, segs: 56 });
  g.ring([0, cy, -0.0006], [0, 0, 1], 0.125, 0.0026, { ...silver(g, { color: SILVER_LO }), sides: 4, segs: 56 });
}

// ---------------------------------------------------------------------------------------------------
// pilgrim_badge: a cast lead scallop with the crossed keys of St Peter, sewn to the front of a felt cap

function pilgrimBadge(g: GearSculptor): void {
  // a scrap of felt cut from a hat, the badge sewn to it and propped on a roll of the same felt
  const PY = pad(g, 0, 0.0, 0.42, 0.34, "#5a4636", MAT_HAIR, "#b9a07a");
  const rollR = 0.042;
  const rc: V3 = [0, PY + rollR - 0.004, -0.07];
  turned(
    g,
    [
      [0, 0],
      [0.03, 0.006],
      [rollR, 0.04],
      [rollR + 0.002, 0.18],
      [rollR, 0.32],
      [0.03, 0.354],
      [0, 0.36],
    ],
    {
      color: "#4f3d2f",
      bottomColor: "#352920",
      materialType: MAT_HAIR,
      segs: 18,
      rows: 14,
      wobble: 0.03,
      plumMask: 0.2,
      pos: [-0.18, rc[1], rc[2]],
      rot: LAID_X,
      paint: (v, th, y) => {
        const c = col("#54402f");
        c.multiplyScalar(0.9 + 0.2 * ringNoise(th, 3, y * 20, 4));
        // the felt's lapped seam: a lighter edge with a cleanly cut boundary
        c.lerp(col("#6e5842"), smoothstep(0.88, 0.9, Math.cos(th - 0.4)) * 0.5);
        return c;
      },
    }
  );
  for (const x of [-0.155, 0.155]) g.ring([x, rc[1], rc[2]], [1, 0, 0], rollR - 0.001, 0.004, { color: g.tone("#b9a07a", 0.04), materialType: MAT_HAIR, sides: 5, segs: 14, plumMask: 0.2 });
  // the badge's frame: tilted up on the roll, hinge end on the felt
  const beta = 0.6;
  const up: V3 = [0, Math.sin(beta), -Math.cos(beta)];
  const n = new THREE.Vector3(0, Math.cos(beta), Math.sin(beta));
  const FLO = -0.062;
  const R = 0.15;
  const hinge: V3 = [0, PY + 0.0015, 0.058];
  const f = new Frame([hinge[0], hinge[1] + up[1] * -FLO + n.y * 0.0125, hinge[2] + up[2] * -FLO + n.z * 0.0125], [1, 0, 0], up);
  const rib = (phi: number): number => 0.5 + 0.5 * Math.cos(phi * 20.5);
  g.patch(
    56,
    10,
    (u, v, out) => {
      const phi = (u - 0.5) * 2.9;
      const rr = v * R * (1 - 0.06 * (1 - rib(phi)) * smoothstep(0.7, 1, v));
      const px = rr * Math.sin(phi);
      const py = rr * Math.cos(phi) + FLO;
      const pz = 0.014 * Math.sqrt(Math.max(0, 1 - v * v)) + 0.0065 * rib(phi) * smoothstep(0.08, 0.4, v) + 0.003;
      const p = f.p(px, py, pz);
      out.set(p[0], p[1], p[2]);
    },
    {
      color: "#6a7885",
      topColor: "#8d9aa6",
      bottomColor: "#38424b",
      materialType: MAT_METAL,
      thickness: 0.011,
      plumMask: 0.15,
      crease: (u, v) => -0.5 * (1 - rib((u - 0.5) * 2.9)) * smoothstep(0.1, 0.5, v) + 0.4 * smoothstep(0.9, 1, v),
      paint: (u, v) => {
        const c = col("#66737f");
        c.lerp(col("#93a0ab"), 0.6 * rib((u - 0.5) * 2.9) * smoothstep(0.1, 0.5, v));
        c.lerp(col("#35404a"), 0.75 * (1 - smoothstep(0.0, 0.25, v)) + 0.45 * (1 - rib((u - 0.5) * 2.9)) * smoothstep(0.15, 0.4, v));
        // lead oxidises white and chalky in a crust that has an edge
        c.lerp(col("#9aa49f"), smoothstep(0.62, 0.66, ringNoise(u * TAU, 3, v * 5, 9)) * 0.3);
        return c;
      },
    }
  );
  const LD = "#7d8a96";
  // the hinge of the scallop and its two ears
  g.box(0.05, 0.026, 0.0185, 0.004, { color: g.tone(LD, 0.03), topColor: "#b2b5b3", materialType: MAT_METAL, pos: f.p(0, FLO + 0.005, 0.007), rot: f.lathe(), plumMask: 0.15 });
  for (const sx of [-1, 1]) g.blob(f.p(sx * 0.034, FLO + 0.012, 0.007), [0.026, 0.0165, 0.0095], { color: g.tone(LD, 0.03), topColor: "#b2b5b3", materialType: MAT_METAL, segs: 7, plumMask: 0.15, rot: f.radial(sx * 0.3) });
  // the crossed keys, bow down, bit up, one laid over the other
  const key = (sx: number, z: number, hex: string): void => {
    const b = f.p(-sx * 0.052, -0.012, z);
    const t = f.p(sx * 0.048, 0.088, z);
    const dir: V3 = [t[0] - b[0], t[1] - b[1], t[2] - b[2]];
    const tone = (): Spec => ({ color: g.tone(hex, 0.03), topColor: "#d0d3d1", bottomColor: "#6c7073", materialType: MAT_METAL, plumMask: 0.15 });
    g.rod(b, t, 0.0105, 0.0105, { ...tone(), sides: 7 });
    g.ring(f.p(-sx * 0.058, -0.03, z), f.axisZ(), 0.0225, 0.0082, { ...tone(), sides: 6, segs: 14 });
    for (const q of [0.25, 0.5]) g.ring([lerp(b[0], t[0], q), lerp(b[1], t[1], q), lerp(b[2], t[2], q)], dir, 0.0128, 0.0036, { ...tone(), sides: 4, segs: 10 });
    // the bit: a stepped flag with teeth
    g.box(0.02, 0.044, 0.014, 0.002, { ...tone(), pos: f.p(sx * 0.044, 0.066, z), rot: f.lathe() });
    g.box(0.044, 0.016, 0.014, 0.002, { ...tone(), pos: f.p(sx * 0.044 + sx * 0.012, 0.0825, z), rot: f.lathe() });
    for (const k of [0, 1]) g.slab(0.01, 0.012, 0.014, { color: g.tone(hex, 0.03), materialType: MAT_METAL, pos: f.p(sx * 0.044 + sx * (0.012 + k * 0.013), 0.066, z), plumMask: 0.12, rot: f.lathe() });
  };
  key(1, 0.0345, "#8f9ba5");
  key(-1, 0.0455, "#a8b3bc");
  // sewing lugs at the shoulders, and the linen thread that holds them to the felt
  for (const sx of [-1, 1]) {
    g.ring(f.p(sx * 0.118, -0.03, 0.008), f.axisZ(), 0.0095, 0.0036, { color: g.tone(LD, 0.03), topColor: "#b2b5b3", materialType: MAT_METAL, sides: 5, segs: 12, plumMask: 0.15 });
    thread(g, [f.p(sx * 0.118, -0.03, 0.0125), f.p(sx * 0.122, -0.022, 0.002), f.p(sx * 0.13, -0.02, -0.01), f.p(sx * 0.126, -0.038, -0.012), f.p(sx * 0.118, -0.03, 0.0105)], 0.0028, "#d9ccb1");
  }
  g.ring(f.p(0, R + FLO - 0.005, 0.012), f.axisZ(), 0.0085, 0.0034, { color: g.tone(LD, 0.03), topColor: "#b2b5b3", materialType: MAT_METAL, sides: 5, segs: 12, plumMask: 0.15 });
  thread(g, [f.p(0, R + FLO - 0.005, 0.0155), f.p(0.006, R + FLO + 0.002, 0.003), f.p(-0.004, R + FLO + 0.006, -0.01), f.p(0, R + FLO - 0.01, 0.003)], 0.0028, "#d9ccb1");
}

export const JEWELS: ItemSet = {
  gold_fibula: { build: goldFibula, view: { yaw: 0.3, pitch: 0.72 } },
  bronze_fibula: { build: bronzeFibula, view: { yaw: 0.35, pitch: 0.4 } },
  gold_signet_ring: signetRing,
  bulla_amulet: bulla,
  ivory_hairpins: { build: ivoryHairpins, view: { yaw: 0.25, pitch: 0.42 } },
  amber_necklace: amberNecklace,
  emerald_earrings: { build: emeraldEarrings, view: { yaw: 0.2, pitch: 0.3 } },
  silver_mirror: { build: silverMirror, view: { yaw: 0.35, pitch: 0.3 } },
  pilgrim_badge: { build: pilgrimBadge, view: { yaw: 0.2, pitch: 0.55 } },
};

void aimZ;
void clamp;
void MAT_METAL;
