// Inventory items: the catalog's "medicine" category (the bath, the surgeon, the apothecary and the
// perfumer). The category is full of small vessels, so each differs from the others and from the table
// ware in ./drink in outline, in material and in how it is closed.
// See ./itemKit for the conventions every item follows.
import * as THREE from "three";
import {
  aimY,
  clamp,
  claySkin,
  col,
  ITEM_PAL,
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
  MAT_SKIN_CLAY,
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

/** Colours the two palettes have no word for: dull and related to their neighbours, like them. */
const C = {
  verdigris: "#7c9482",
  white: "#f1f0e6",
  // the phial
  emeraldDeep: "#2f5244",
  emeraldLight: "#8db59a",
  theriac: "#27332b",
  // poppies
  pod: "#b7a880",
  podDark: "#8b7b58",
  poppyRed: "#9c463c",
  // the bundle
  rosemary: "#77846a",
  rosemaryDark: "#5f6d55",
  rosemaryPale: "#8f9a7c",
  sage: "#9ba58b",
  sagePale: "#b6bca4",
  twig: "#7a6a50",
  straw: "#a99b70",
  // saffron and its pouch
  saffron: "#93301f",
  saffronDark: "#732419",
  saffronBright: "#a43c26",
  saffronTip: "#b58a4a",
  goldHide: "#b0935c",
  goldHideDark: "#80653a",
  goldHideLight: "#c9af7c",
  // rose water
  rose: "#bd8d86",
  roseDeep: "#9a6260",
  roseWater: "#d3b2a8",
  // lead glaze
  glaze: "#71875f",
  glazeDeep: "#4c6045",
  glazePale: "#9aaa80",
  glazeBreak: "#8b7748",
  salve: "#dcd6b4",
  // banded alabaster
  honeyStone: "#cda868",
  stoneVein: "#a37e52",
  // coarse workshop clay
  crock: "#8b644b",
  crockDark: "#68493a",
  crockLight: "#a88063",
  chalk: "#d8d2c4",
  // the tonic bottle
  paleClay: "#d9c3a2",
  paleClayDark: "#bea27e",
  paleClayLight: "#e8dac0",
  redSlip: "#9a6a50",
  cork: "#b89466",
  willow: "#869066",
  willowPale: "#a7ae88",
  // resins
  myrrh: "#8a5230",
  myrrhDark: "#6e3f26",
  myrrhLight: "#a56c3a",
  gum: "#c4a46c",
  gumLight: "#d9c08e",
  nard: "#5e4832",
  nardHair: "#84704c",
  soot: "#352c26",
} as const;

/** signed angle from `c` round to `th`, in -PI..PI */
const arc = (th: number, c: number): number => Math.atan2(Math.sin(th - c), Math.cos(th - c));
const gauss = (x: number, w: number): number => Math.exp(-(x * x) / (w * w));
const v3 = (p: readonly number[]): THREE.Vector3 => new THREE.Vector3(p[0], p[1], p[2]);
const arr = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

/** The window's light down the side of a glass vessel, as a glass-painter puts it in. */
function glint(th: number, at: number, y: number, y0: number, y1: number, width = 0.15): number {
  return gauss(arc(th, at), width) * smoothstep(y0, y0 + 0.03, y) * (1 - smoothstep(y1 - 0.03, y1, y));
}

/** A fine chain along a path: round links, each turned a quarter to the one before, each its own tone. */
function chain(g: GearSculptor, pts: readonly V3[], linkR: number, wire: number, color: string): void {
  const curve = new THREE.CatmullRomCurve3(pts.map(v3), false, "centripetal");
  const n = Math.max(2, Math.round(curve.getLength() / (linkR * 1.5)));
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    curve.getPointAt(i / n, P);
    curve.getTangentAt(i / n, T);
    N.set(0, 1, 0);
    if (Math.abs(T.y) > 0.9) N.set(1, 0, 0);
    N.addScaledVector(T, -N.dot(T)).normalize();
    B.crossVectors(T, N);
    const ax = i % 2 === 0 ? N : B;
    g.ring(arr(P), arr(ax), linkR, wire, { color: g.tone(color, 0.05), materialType: MAT_BRONZE, plumMask: 0.15, sides: 4, segs: 8 });
  }
}

/** A cord tied round a neck of radius r: the turn, the knot on the side `at`, and its two cut ends hanging. */
function tied(g: GearSculptor, o: V3, y: number, r: number, at: number, color: string, wire = 0.0038, drop = 0.045): void {
  g.ring([o[0], o[1] + y, o[2]], [0, 1, 0], r + wire * 0.5, wire, { color, materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 16 });
  const nx = Math.sin(at);
  const nz = Math.cos(at);
  const k: V3 = [o[0] + nx * (r + wire * 1.5), o[1] + y, o[2] + nz * (r + wire * 1.5)];
  g.blob(k, [wire * 2, wire * 1.6, wire * 2], { color: toneHex(color, -0.05), materialType: MAT_HAIR, plumMask: 0.2, segs: 6 });
  for (const s of [-1, 1] as const) {
    g.cord(
      [k, [k[0] + nz * s * drop * 0.3 + nx * drop * 0.2, k[1] - drop * 0.45, k[2] - nx * s * drop * 0.3 + nz * drop * 0.2], [k[0] + nz * s * drop * 0.42 + nx * drop * 0.16, k[1] - drop, k[2] - nx * s * drop * 0.42 + nz * drop * 0.16]],
      wire * 0.85,
      { color: g.tone(color, 0.04), materialType: MAT_HAIR, plumMask: 0.2, sides: 4 }
    );
  }
}

/**
 * A dried poppy capsule standing on `base` along `dir`: the swollen pod, its neck, and the flat rayed
 * crown that names it. `s` is the pod's radius; it is 2.5 s long.
 */
function poppyHead(g: GearSculptor, base: V3, dir: V3, s: number, seed: number): void {
  const POD = col(g.tone(C.pod, 0.04));
  const DARK = col(C.podDark);
  const PALE = col(toneHex(C.pod, 0.08));
  const lobes = 9;
  const podMask = (v: number): number => smoothstep(0.2, 0.34, v) * (1 - smoothstep(0.56, 0.66, v));
  const crown = (v: number): number => smoothstep(0.7, 0.76, v) * (1 - smoothstep(0.9, 0.97, v));
  turned(
    g,
    [
      [0.14 * s, 0],
      [0.25 * s, 0.1 * s],
      [0.16 * s, 0.24 * s],
      [0.62 * s, 0.52 * s],
      [0.97 * s, 0.98 * s],
      [1.0 * s, 1.42 * s],
      [0.8 * s, 1.86 * s],
      [0.42 * s, 2.1 * s],
      [0.36 * s, 2.2 * s],
      [0.76 * s, 2.3 * s],
      [0.8 * s, 2.38 * s],
      [0.34 * s, 2.5 * s],
      [0, 2.54 * s],
    ],
    {
      color: C.pod,
      materialType: MAT_ORGANIC,
      segs: lobes * 3,
      rows: 36,
      wobble: 0.03,
      pos: base,
      rot: aimY(dir),
      plumMask: 0.15,
      // the crown is scalloped, one lobe a ray; the pod is faintly ribbed under each
      relief: (v, th) => 0.1 * s * crown(v) * Math.cos(th * lobes) + 0.025 * s * podMask(v) * Math.cos(th * lobes),
      paint: (v, th, y) => {
        const c = POD.clone().lerp(DARK, 0.55 * ringNoise(th, 2.2, y * 40, seed) + 0.5 * smoothstep(0.22, 0.05, v));
        c.lerp(PALE, podMask(v) * 0.4 * Math.max(0, Math.cos(th * lobes)));
        // the rays of the crown, dark between the lobes, and its dark middle
        return c.lerp(DARK, smoothstep(0.7, 0.78, v) * (0.35 + 0.5 * smoothstep(0.1, -0.5, Math.cos(th * lobes))) + 0.4 * smoothstep(0.93, 1, v));
      },
      crease: (v) => -0.5 * smoothstep(0.6, 0.67, v) * (1 - smoothstep(0.7, 0.74, v)),
    }
  );
}

/** A small stiff leaf of few facets (a rosemary needle, a sepal): `leaf` is six rings long, this is three. */
function needle(g: GearSculptor, root: THREE.Vector3, dir: THREE.Vector3, len: number, width: number, color: string): void {
  const f = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  f.addScaledVector(dir, -f.dot(dir)).normalize();
  const w = new THREE.Vector3().crossVectors(dir, f);
  g.blade({
    color,
    materialType: MAT_HAIR,
    segs: 3,
    section: "diamond",
    frame: (t) => ({ c: [root.x + dir.x * len * t, root.y + dir.y * len * t, root.z + dir.z * len * t], w: arr(w), th: arr(f) }),
    halfWidth: (t) => Math.max(0.0008, (width / 2) * Math.sin(Math.PI * clamp(t * 0.85 + 0.12, 0, 1))),
    halfThick: () => width * 0.16,
    plumMask: 0.12,
    edgeBevel: 0.3,
  });
}

/**
 * A rolled strip of cloth, built as the strip itself wound on a spiral, so the end of the roll shows its
 * turns. `axis` is the roll's axle; the strip leaves the last turn through `tail` and lies outer face down.
 * A roll on its side starts and ends its winding underneath, so a tail leaves it along the table.
 */
function clothRoll(g: GearSculptor, c: V3, axis: V3, R: number, width: number, turns: number, color: string, tail: readonly V3[] = []): void {
  const A = v3(axis).normalize();
  const E1 = new THREE.Vector3(0, 1, 0);
  if (Math.abs(A.y) > 0.9) E1.set(1, 0, 0);
  E1.addScaledVector(A, -E1.dot(A)).normalize();
  const E2 = new THREE.Vector3().crossVectors(A, E1);
  const core = R * 0.2;
  const pitch = (R - core) / turns;
  const thick = pitch * 0.76;
  const per = 10;
  const pts: V3[] = [];
  for (let k = 0; k <= turns * per; k++) {
    const phi = (k / per) * TAU;
    const r = core + (pitch * phi) / TAU - thick;
    const a = phi + Math.PI;
    pts.push([c[0] + (E1.x * Math.cos(a) + E2.x * Math.sin(a)) * r, c[1] + (E1.y * Math.cos(a) + E2.y * Math.sin(a)) * r, c[2] + (E1.z * Math.cos(a) + E2.z * Math.sin(a)) * r]);
  }
  const onRoll = pts.length;
  for (const p of tail) pts.push(p);
  const C0 = v3(c);
  const d = new THREE.Vector3();
  const BASE = col(color);
  const SHADE = col(toneHex(color, -0.07));
  g.ribbon(
    pts,
    (_t, p) => {
      d.copy(p).sub(C0);
      d.addScaledVector(A, -d.dot(A));
      return d.length() > R * 1.03 ? [0, -1, 0] : arr(d);
    },
    width,
    thick,
    {
      color,
      materialType: MAT_TEXTILE,
      plumMask: 0.2,
      samples: onRoll * 2 + tail.length * 5,
      crown: 0.12,
      // the weave runs in soft bars along the strip
      paint: (t) => BASE.clone().lerp(SHADE, 0.5 + 0.5 * Math.sin(t * 190) * vnoise(t * 40, 1, 3)),
    }
  );
}

/** How near the wall of a honeycomb cell the point is: 0 in a cell's middle, 1 on the wall. Cells are `s` across. */
function comb(x: number, z: number, s: number): number {
  const R3 = 1.7320508;
  const m = (a: number, b: number): number => ((a % b) + b) % b;
  const px = x / s;
  const pz = z / s;
  const ax = m(px, 1) - 0.5;
  const az = m(pz, R3) - R3 / 2;
  const bx = m(px - 0.5, 1) - 0.5;
  const bz = m(pz - R3 / 2, R3) - R3 / 2;
  const near = ax * ax + az * az < bx * bx + bz * bz;
  const gx = Math.abs(near ? ax : bx);
  const gz = Math.abs(near ? az : bz);
  return Math.max(gx, gx * 0.5 + gz * 0.8660254) * 2;
}

/** A moulded cake of beeswax: poured into a dish, so its foot is the smaller face; `print` stamps comb on its top. */
function waxCake(g: GearSculptor, pos: V3, rot: V3, seed: number, print: boolean): void {
  const hex = toneHex(ITEM_PAL.beeswax, (seed % 3) * 0.02 - 0.03, 0, -0.06);
  const WAX = col(hex);
  const DEEP = col(toneHex(hex, -0.14, -0.012));
  const BLOOM = col(toneHex(hex, 0.12, 0, -0.16));
  turned(
    g,
    [
      [0, 0],
      [0.122, 0],
      [0.134, 0.005],
      [0.146, 0.026],
      [0.15, 0.042],
      [0.146, 0.05],
      [0.12, 0.051],
      [0, 0.051],
    ],
    {
      color: hex,
      materialType: MAT_SKIN_CLAY,
      segs: 40,
      rows: 24,
      wobble: 0.01,
      pos,
      rot,
      plumMask: 0.15,
      // poured in two goes: a line where the second met the first; bloom where hands have not rubbed it
      paint: (_v, th, y) => WAX.clone().lerp(DEEP, 0.35 * ringNoise(th, 2, y * 30, seed) + 0.4 * gauss(y - 0.02, 0.004)).lerp(BLOOM, 0.5 * smoothstep(0.5, 0.85, ringNoise(th, 3.1, y * 22, seed + 4))),
      crease: (_v, _th, y) => -0.4 * gauss(y - 0.02, 0.004),
    }
  );
  if (!print) return;
  // the printed face: comb cells pressed in, their walls standing, a plain border round them
  const wall = (x: number, z: number): number => Math.max(smoothstep(0.62, 0.9, comb(x + seed * 0.013, z, 0.052)), smoothstep(0.118, 0.128, Math.hypot(x, z)));
  g.patch(
    72,
    24,
    (u, v, out) => {
      const th = u * TAU;
      const r = v * 0.147;
      const x = Math.sin(th) * r;
      const z = Math.cos(th) * r;
      out.set(x, 0.0475 + 0.0055 * wall(x, z) - 0.004 * smoothstep(0.136, 0.147, r), z);
    },
    {
      color: hex,
      materialType: MAT_SKIN_CLAY,
      closeU: true,
      flip: true,
      pos,
      rot,
      plumMask: 0.15,
      paint: (u, v) => {
        const th = u * TAU;
        const w = wall(Math.sin(th) * v * 0.147, Math.cos(th) * v * 0.147);
        return WAX.clone().lerp(DEEP, (1 - w) * 0.75).lerp(BLOOM, w * 0.45);
      },
      crease: (u, v) => {
        const th = u * TAU;
        return -0.55 * (1 - wall(Math.sin(th) * v * 0.147, Math.cos(th) * v * 0.147));
      },
      bevel: (u, v) => {
        const th = u * TAU;
        return 0.15 + 0.6 * wall(Math.sin(th) * v * 0.147, Math.cos(th) * v * 0.147);
      },
    }
  );
}

/** A broken lump (sulphur, chalk, resin): a few-sided stone, pale on its upper faces. */
function lump(g: GearSculptor, c: V3, r: V3, color: string, seed: number, mat: number = MAT_EARTH, sit?: number): void {
  const tone = g.tone(color, 0.045);
  const BASE = col(tone);
  const TOP = col(toneHex(tone, 0.09));
  const LOW = col(toneHex(tone, -0.1));
  orb(g, c, r, {
    color: tone,
    materialType: mat,
    nu: 10,
    nv: 7,
    sit,
    plumMask: 0.15,
    bump: (th, ph) => 0.36 * (ringNoise(th, 1.5, ph * 3.2, seed) - 0.5) + 0.12 * Math.sin(th * 3 + seed),
    paint: (th, ph) => BASE.clone().lerp(TOP, smoothstep(0.45, 0.95, ph) * (0.5 + 0.5 * ringNoise(th, 2.4, ph * 5, seed + 2))).lerp(LOW, smoothstep(0.4, 0.05, ph) * 0.8),
  });
}

export const ITEMS: ItemSet = {
  // The bather's kit: a bronze scraper, its channelled blade hooked round, threaded with a flask of oil
  // on the ring it is carried to the baths by.
  bronze_strigil: {
    view: { yaw: 0.25, pitch: 0.66 },
    build: (g) => {
      const BRZ = col(PAL.bronze);
      const BRZ_B = col(PAL.bronzeBright);
      const BRZ_D = col(PAL.bronzeDark);
      const VERD = col(C.verdigris);
      // the scraper lies on its side, its handle end riding up on the ring
      const lift = (z: number): number => 0.1 * Math.max(0, z + 0.02);
      const spine = new THREE.CatmullRomCurve3(
        (
          [
            [0.124, 0.0],
            [0.118, -0.045],
            [0.098, -0.088],
            [0.055, -0.12],
            [-0.02, -0.138],
            [-0.12, -0.133],
            [-0.21, -0.103],
            [-0.272, -0.056],
          ] as const
        ).map(([x, z]) => new THREE.Vector3(x, 0, z)),
        false,
        "centripetal"
      );
      const W = 0.054;
      const P = new THREE.Vector3();
      const T = new THREE.Vector3();
      const Q = new THREE.Vector3();
      const widthAt = (u: number): number => (u > 0.86 ? W * Math.sqrt(Math.max(0.03, 1 - Math.pow((u - 0.86) / 0.14, 2))) : lerp(0.038, W, smoothstep(0, 0.22, u)));
      // the blade is a gutter: its back swells away from the inside of the hook
      const skin = (u: number, v: number, out: THREE.Vector3): void => {
        spine.getPointAt(u, P);
        spine.getTangentAt(u, T);
        const s = 2 * v - 1;
        const d = 0.017 * smoothstep(0.04, 0.3, u) * (1 - s * s);
        const w = widthAt(u);
        out.set(P.x - T.z * d, lift(P.z) + (W - w) * 0.5 * smoothstep(0.8, 1, u) + v * w, P.z + T.x * d);
      };
      const inside = (u: number, v: number, p: THREE.Vector3): boolean => {
        skin(u, v, Q);
        return Q.distanceToSquared(p) > 1e-7;
      };
      g.patch(40, 8, skin, {
        color: PAL.bronze,
        materialType: MAT_BRONZE,
        thickness: 0.005,
        plumMask: 0.2,
        bevelBoost: 1.2,
        paint: (u, v, p) => {
          const s = 2 * v - 1;
          const hollow = 1 - s * s;
          // the channel holds oil and scrapings and goes dark and green; its two lips are scraped bright
          if (inside(u, v, p)) {
            return BRZ.clone()
              .lerp(BRZ_D, hollow * 0.8)
              .lerp(VERD, hollow * 0.55 * smoothstep(0.4, 0.75, vnoise(u * 16, 2, 7)))
              .lerp(BRZ_B, smoothstep(0.7, 1, Math.abs(s)) * 0.8);
          }
          return BRZ.clone()
            .lerp(BRZ_B, 0.5 * vnoise(u * 9, v * 3, 4) + 0.3 * smoothstep(0.75, 1, Math.abs(s)))
            .lerp(VERD, 0.4 * smoothstep(0.35, 0, v) * smoothstep(0.4, 0.8, vnoise(u * 12, 5, 9)));
        },
        crease: (u, v, p) => (inside(u, v, p) ? -0.5 * (1 - (2 * v - 1) * (2 * v - 1)) : 0),
      });
      // two mouldings where the handle becomes the blade
      for (const u of [0.035, 0.075]) {
        spine.getPointAt(u, P);
        spine.getTangentAt(u, T);
        g.box(0.012, 0.047, 0.017, 0.004, { color: g.tone(PAL.bronze), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, pos: [P.x, 0.021 + lift(P.z), P.z], rot: [0, Math.atan2(-T.z, T.x), 0], plumMask: 0.2, bevelBoost: 1.4 });
      }
      // the handle: the strap doubled back on itself into a long loop and soldered to the back of the blade
      const loop: V3[] = (
        [
          [0.12, -0.035],
          [0.131, 0.05],
          [0.142, 0.14],
          [0.16, 0.172],
          [0.183, 0.148],
          [0.176, 0.06],
          [0.164, -0.02],
          [0.142, -0.078],
        ] as const
      ).map(([x, z]) => [x, 0.02 + lift(z), z]);
      g.ribbon(loop, (_t, p) => [p.x - 0.152, 0, p.z - 0.05], 0.038, 0.006, {
        color: g.tone(PAL.bronze),
        materialType: MAT_BRONZE,
        plumMask: 0.2,
        closed: true,
        samples: 48,
        bevelBoost: 1.2,
        // polished by the hand along its two long sides
        paint: (t) => BRZ.clone().lerp(BRZ_B, 0.55 * Math.pow(Math.abs(Math.sin(t * TAU)), 2)),
      });
      for (const z of [-0.07, -0.05]) g.rivet([0.151 - (z + 0.07) * 0.3, 0.02, z], [1, 0, -0.35], 0.006, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      // the carrying ring, through the handle's loop
      g.ring([0.212, 0.0125, 0.2], [0.03, 1, 0.04], 0.075, 0.0085, { color: PAL.brass, topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, plumMask: 0.2, sides: 7, segs: 30, bevelBoost: 1.3 });

      // the oil flask: a globe of sea-green glass with a disc lip and two ears, half full
      const AX = -0.06;
      const AZ = 0.1;
      const GLASS = col(ITEM_PAL.glass);
      const PALE = col(ITEM_PAL.glassLight);
      const DEEP = col(ITEM_PAL.glassDeep);
      const OIL = col("#a89a4e");
      turned(
        g,
        [
          [0, 0.006],
          [0.03, 0.004],
          [0.062, 0.03],
          [0.084, 0.078],
          [0.08, 0.126],
          [0.05, 0.16],
          [0.027, 0.172],
          [0.022, 0.188],
          [0.03, 0.198],
          [0.052, 0.201],
          [0.054, 0.209],
          [0.03, 0.213],
          [0.012, 0.213],
        ],
        {
          color: ITEM_PAL.glass,
          materialType: MAT_GLASS,
          segs: 26,
          rows: 40,
          wobble: 0.008,
          pos: [AX, 0, AZ],
          plumMask: 0.4,
          cuts: [0.1, 0.106],
          paint: (_v, th, y) => {
            const c = y < 0.1 ? GLASS.clone().lerp(OIL, 0.8) : y < 0.106 ? PALE.clone() : GLASS.clone().lerp(PALE, 0.45);
            c.lerp(DEEP, smoothstep(0.15, 0.19, y) * 0.5 * (1 - smoothstep(0.196, 0.2, y)) + smoothstep(0.03, 0, y) * 0.6);
            return c.lerp(col(C.white), glint(th, -0.8, y, 0.03, 0.16) * 0.65);
          },
        }
      );
      for (const sx of [-1, 1] as const) {
        g.cord(
          [
            [AX + sx * 0.046, 0.158, AZ],
            [AX + sx * 0.068, 0.178, AZ],
            [AX + sx * 0.06, 0.198, AZ],
            [AX + sx * 0.036, 0.2, AZ],
          ],
          0.008,
          { color: ITEM_PAL.glassDeep, topColor: ITEM_PAL.glassLight, materialType: MAT_GLASS, segs: 10, sides: 6, plumMask: 0.4 }
        );
      }
      // a bronze stopper, a wire collar under the lip, and the chain that hangs the flask from the ring
      turned(
        g,
        [
          [0.012, 0.206],
          [0.02, 0.215],
          [0.012, 0.223],
          [0.017, 0.233],
          [0.008, 0.241],
          [0, 0.242],
        ],
        { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, segs: 10, rows: 10, wobble: 0, pos: [AX, 0, AZ], plumMask: 0.15 }
      );
      g.ring([AX, 0.186, AZ], [0, 1, 0], 0.0265, 0.0035, { color: PAL.bronze, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5, segs: 14 });
      chain(
        g,
        [
          [AX + 0.03, 0.188, AZ + 0.006],
          [AX + 0.064, 0.16, AZ + 0.01],
          [AX + 0.094, 0.092, AZ + 0.02],
          [AX + 0.107, 0.03, AZ + 0.035],
          [0.085, 0.0135, 0.16],
          [0.135, 0.0145, 0.19],
        ],
        0.0095,
        0.003,
        PAL.brass
      );
    },
  },

  // The surgeon's roll, opened: a bronze-handled scalpel with its iron blade, spring forceps with their
  // sliding ring, and a spatula probe, held under a strap on linen backed with hide.
  surgical_scalpel: {
    view: { yaw: 0.75, pitch: 0.95 },
    build: (g) => {
      const LIN = col(PAL.linen);
      const LIN_S = col(PAL.linenShade);
      const HIDE = col(PAL.leather);
      const HIDE_L = col(PAL.leatherLight);
      const HIDE_D = col(PAL.leatherDark);
      const X0 = -0.19;
      const X1 = 0.26;
      const ZH = 0.17;
      const clothY = (x: number, z: number): number => 0.0095 + 0.003 * vnoise(x * 9, z * 9, 3) + 0.014 * Math.pow(smoothstep(0.19, 0.26, x), 2) * (0.5 + 0.5 * Math.sin(z * 14));
      g.patch(
        26,
        18,
        (u, v, out) => {
          const x = lerp(X0, X1, u);
          const z = lerp(ZH, -ZH, v);
          out.set(x, clothY(x, z), z);
        },
        {
          color: PAL.linen,
          materialType: MAT_TEXTILE,
          thickness: 0.0065,
          innerColor: PAL.leather,
          plumMask: 0.2,
          paint: (u, v, p) => {
            // bound round its edge with a strip of hide; inside it the linen keeps the bars of its rolling
            const edge = Math.min((1 - u) * (X1 - X0), v * ZH * 2, (1 - v) * ZH * 2);
            if (edge < 0.017) return HIDE.clone().lerp(HIDE_D, 0.5 * vnoise(p.x * 40, p.z * 40, 2));
            const c = LIN.clone().lerp(LIN_S, 0.35 * vnoise(p.x * 14, p.z * 6, 5) + 0.3 * Math.pow(Math.abs(Math.sin((p.x + 0.02) * 30)), 8));
            // rust where the iron blade has lain
            return c.lerp(col("#a88a68"), 0.45 * gauss(Math.hypot(p.x + 0.1, (p.z + 0.1) * 0.6), 0.045));
          },
          crease: (_u, _v, p) => -0.3 * Math.pow(Math.abs(Math.sin((p.x + 0.02) * 30)), 8),
        }
      );
      // stitches holding the binding along the two long edges
      for (let k = 0; k < 15; k++) {
        const x = lerp(X0 + 0.04, X1 - 0.025, k / 14);
        for (const sz of [-1, 1] as const) g.slab(0.012, 0.003, 0.004, { color: PAL.boneBright, materialType: MAT_HAIR, pos: [x, clothY(x, sz * (ZH - 0.01)) + 0.0012, sz * (ZH - 0.01)], plumMask: 0.1 });
      }
      // the inner end, still rolled: hide outside, linen within, turn on turn
      const RR = 0.05;
      turned(
        g,
        [
          [0, -ZH],
          [0.013, -ZH],
          [0.026, -ZH],
          [0.039, -ZH],
          [RR - 0.003, -ZH],
          [RR, -ZH + 0.004],
          [RR, -0.06],
          [RR, 0.06],
          [RR, ZH - 0.004],
          [RR - 0.003, ZH],
          [0.039, ZH],
          [0.026, ZH],
          [0.013, ZH],
          [0, ZH],
        ],
        {
          color: PAL.leather,
          materialType: MAT_LEATHER,
          segs: 26,
          rows: 39,
          smooth: false,
          wobble: 0.02,
          pos: [-0.215, RR + 0.002, 0],
          rot: LAID_Z,
          plumMask: 0.25,
          paint: (_v, th, y, r) => {
            if (Math.abs(y) > ZH - 0.002) {
              const f = (((r / 0.0115 - th / TAU) % 1) + 1) % 1;
              return f < 0.42 ? HIDE_D.clone() : LIN.clone().lerp(LIN_S, 0.4);
            }
            return HIDE.clone().lerp(HIDE_L, 0.6 * smoothstep(0.45, 0.8, ringNoise(th, 3, y * 12, 4))).lerp(HIDE_D, 0.5 * smoothstep(ZH - 0.03, ZH, Math.abs(y)));
          },
        }
      );
      // the thongs that tie the roll shut, loose on the table
      for (const [sz, pts] of [
        [
          1,
          [
            [0.258, 0.016, 0.03],
            [0.288, 0.008, 0.07],
            [0.27, 0.006, 0.14],
            [0.215, 0.006, 0.2],
          ],
        ],
        [
          -1,
          [
            [0.258, 0.016, -0.03],
            [0.292, 0.008, -0.06],
            [0.283, 0.006, -0.13],
            [0.296, 0.006, -0.185],
          ],
        ],
      ] as [number, V3[]][]) {
        g.cord(pts, 0.0045, { color: g.tone(PAL.leatherDark, 0.04), topColor: PAL.leather, materialType: MAT_LEATHER, segs: 16, sides: 5, plumMask: 0.25 });
        g.blob(pts[3], [0.007, 0.006, 0.007], { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.25, segs: 6, rot: [0, sz, 0] });
      }

      // --- the scalpel: iron blade, bronze grip, and the leaf-shaped blunt dissector at its other end
      const SX = -0.085;
      const SY = 0.0215;
      g.box(0.03, 0.017, 0.09, 0.004, { color: g.tone(PAL.bronze), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [SX, SY, 0.01], plumMask: 0.2, bevelBoost: 1.3 });
      for (const z of [-0.031, -0.015, 0.051]) g.box(0.036, 0.021, 0.009, 0.003, { color: g.tone(PAL.brass), topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [SX, SY, z], plumMask: 0.2, bevelBoost: 1.5 });
      const STEEL = col(PAL.steel);
      const STEEL_B = col(PAL.steelBright);
      const STEEL_D = col(PAL.ironDark);
      const belly = (t: number): number => Math.max(0.0015, (0.012 + 0.018 * Math.sin(Math.PI * clamp(t * 1.08, 0, 1))) * (1 - 0.97 * Math.pow(t, 4)));
      g.blade({
        color: PAL.steel,
        materialType: MAT_METAL,
        segs: 16,
        section: "backed",
        // the back is straight; the edge bellies out and sweeps up to the point
        frame: (t) => ({ c: [SX + 0.013 - belly(t), SY - 0.002, -0.04 - 0.125 * t], w: [-1, 0, 0], th: [0, 1, 0] }),
        halfWidth: belly,
        halfThick: (t) => lerp(0.0065, 0.0025, t),
        plumMask: 0.15,
        edgeBevel: 1,
        paint: (t, w) => STEEL.clone().lerp(STEEL_B, smoothstep(0.2, 1, w) * 0.7).lerp(STEEL_D, smoothstep(0.25, 0, t) * 0.6 + 0.3 * smoothstep(0.55, 0.8, vnoise(t * 9, w * 3, 6))),
        creaseAlong: (t) => -0.4 * smoothstep(0.2, 0, t),
      });
      g.blade({
        color: g.tone(PAL.bronze),
        materialType: MAT_BRONZE,
        segs: 12,
        section: "lozenge",
        frame: (t) => ({ c: [SX, SY - 0.002, 0.052 + 0.108 * t], w: [1, 0, 0], th: [0, 1, 0] }),
        halfWidth: (t) => 0.005 + 0.013 * Math.pow(Math.sin(Math.PI * clamp((t - 0.1) / 0.92, 0, 1)), 0.7),
        halfThick: (t) => lerp(0.005, 0.003, t),
        plumMask: 0.2,
        edgeBevel: 0.9,
      });

      // --- the forceps: two sprung arms from one head, toothed at the tips, a ring to lock them shut
      const FX = 0.04;
      const FY = 0.0235;
      const spread = (t: number): number => 0.006 + 0.021 * Math.sin(Math.PI * clamp(0.93 * t + 0.02, 0, 1));
      for (const sx of [-1, 1] as const) {
        g.blade({
          color: g.tone(PAL.bronze, 0.03),
          materialType: MAT_BRONZE,
          segs: 16,
          section: "flat",
          frame: (t) => ({ c: [FX + sx * spread(t), FY, 0.075 - 0.24 * t], w: [0, 1, 0], th: [sx, 0, 0] }),
          halfWidth: (t) => lerp(0.0095, 0.007, t),
          halfThick: (t) => lerp(0.006, 0.0045, t),
          plumMask: 0.2,
          edgeBevel: 0.8,
          bevelAlong: (t) => 0.4 * gauss(t - 0.5, 0.2),
        });
        g.slab(0.006, 0.013, 0.007, { color: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [FX + sx * (spread(1) - 0.004), FY, -0.164], plumMask: 0.15 });
      }
      g.box(0.023, 0.021, 0.03, 0.005, { color: g.tone(PAL.bronze), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, pos: [FX, FY, 0.086], plumMask: 0.2, bevelBoost: 1.3 });
      turned(
        g,
        [
          [0.009, 0],
          [0.0125, 0.006],
          [0.007, 0.013],
          [0.0135, 0.024],
          [0.009, 0.034],
          [0.004, 0.04],
          [0, 0.041],
        ],
        { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, segs: 10, rows: 12, wobble: 0, pos: [FX, FY, 0.099], rot: LAID_Z, plumMask: 0.15 }
      );
      g.ring([FX, FY, -0.035], [0, 0, 1], 0.028, 0.0036, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5, segs: 16, scale: [1.34, 0.6, 1] });

      // --- the probe: an olive point at one end, a spatula at the other, beads turned on its shaft
      const PX = 0.155;
      const PY = 0.019;
      g.rod([PX, PY, -0.14], [PX, PY, 0.064], 0.0058, 0.0068, { color: g.tone(PAL.brass), materialType: MAT_BRONZE, plumMask: 0.2, sides: 7 });
      g.blob([PX, PY, -0.15], [0.0095, 0.0095, 0.018], { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.15, segs: 8 });
      for (const z of [-0.045, -0.027, 0.066]) g.blob([PX, PY, z], [0.0105, 0.0105, 0.007], { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.15, segs: 8 });
      g.blade({
        color: g.tone(PAL.brass),
        materialType: MAT_BRONZE,
        segs: 12,
        section: "lozenge",
        frame: (t) => ({ c: [PX, PY - 0.002, 0.064 + 0.1 * t], w: [1, 0, 0], th: [0, 1, 0] }),
        halfWidth: (t) => 0.005 + 0.012 * Math.pow(Math.sin(Math.PI * clamp((t - 0.08) / 0.94, 0, 1)), 0.6),
        halfThick: (t) => lerp(0.005, 0.0028, t),
        plumMask: 0.2,
        edgeBevel: 0.9,
      });

      // the strap they are slipped under, stitched down between them
      const ST = 0.03;
      g.ribbon(
        (
          [
            [-0.16, 0.0125],
            [-0.135, 0.0125],
            [-0.108, 0.018],
            [-0.085, 0.0325],
            [-0.062, 0.018],
            [-0.04, 0.0125],
            [-0.005, 0.0125],
            [0.012, 0.02],
            [0.04, 0.036],
            [0.068, 0.02],
            [0.088, 0.0125],
            [0.125, 0.0125],
            [0.14, 0.019],
            [0.155, 0.0285],
            [0.17, 0.019],
            [0.188, 0.0125],
            [0.215, 0.0125],
          ] as const
        ).map(([x, y]) => [x, y, ST] as V3),
        [0, 1, 0],
        0.046,
        0.0042,
        { color: PAL.leatherLight, materialType: MAT_LEATHER, plumMask: 0.25, samples: 68, paint: (t) => HIDE_L.clone().lerp(HIDE, 0.5 * vnoise(t * 30, 2, 8)) }
      );
      for (const x of [-0.15, -0.047, -0.012, 0.097, 0.117, 0.203]) {
        for (const dz of [-0.014, 0.014]) g.slab(0.011, 0.003, 0.004, { color: PAL.boneBright, materialType: MAT_HAIR, pos: [x, 0.0185, ST + dz], plumMask: 0.1 });
      }
    },
  },

  // The apothecary's mortar: veined white marble with four lugs cut from the block, one channelled to
  // pour, herbs bruised green in it, the pestle stood against its rim.
  apothecary_mortar: {
    view: { yaw: 0.5, pitch: 0.55 },
    build: (g) => {
      const MARBLE = col(ITEM_PAL.marble);
      const VEIN = col(ITEM_PAL.marbleVein);
      const WARM = col(ITEM_PAL.travertine);
      const GREEN = col(ITEM_PAL.herb);
      const GREEN_D = col(ITEM_PAL.leafDark);
      const vein = (th: number, y: number): number => {
        const a = Math.sin(th * 2 + y * 22 + 2.4 * ringNoise(th, 1.3, y * 7, 5));
        const b = Math.sin(th * 3 - y * 15 + 3 * ringNoise(th, 2, y * 5, 9) + 1);
        return Math.max(1 - smoothstep(0, 0.14, Math.abs(a)), 0.6 * (1 - smoothstep(0, 0.1, Math.abs(b))));
      };
      const IN = 8.3 / 13;
      turned(
        g,
        [
          [0, 0.004],
          [0.085, 0.004],
          [0.098, 0.012],
          [0.125, 0.05],
          [0.165, 0.115],
          [0.186, 0.17],
          [0.194, 0.2],
          [0.192, 0.212],
          [0.172, 0.216],
          [0.158, 0.208],
          [0.14, 0.16],
          [0.1, 0.105],
          [0.05, 0.08],
          [0, 0.076],
        ],
        {
          color: ITEM_PAL.marble,
          materialType: MAT_EARTH,
          segs: 48,
          rows: 58,
          wobble: 0.005,
          plumMask: 0.2,
          paint: (v, th, y) => {
            const c = MARBLE.clone().lerp(WARM, 0.45 * ringNoise(th, 1.4, y * 6, 2)).lerp(VEIN, vein(th, y) * 0.8);
            // the bowl is stained green where the herbs are ground, deepest at the bottom
            if (v > IN) c.lerp(GREEN, smoothstep(0.215, 0.12, y) * 0.55).lerp(GREEN_D, smoothstep(0.14, 0.08, y) * 0.4);
            // and the foot is grey with the bench
            return c.lerp(VEIN, smoothstep(0.03, 0, y) * (v < 0.3 ? 0.5 : 0));
          },
          crease: (v, _th, y) => (v > IN ? -0.3 * smoothstep(0.2, 0.09, y) : 0),
        }
      );
      // four lugs to hold it by; the one toward us is cut with a pouring channel
      for (let k = 0; k < 4; k++) {
        const a = -0.3 + (k * TAU) / 4;
        const p: V3 = [Math.sin(a) * 0.203, 0.194, Math.cos(a) * 0.203];
        g.box(0.088, 0.044, 0.052, 0.01, { color: g.tone(ITEM_PAL.marble, 0.02), bottomColor: ITEM_PAL.marbleVein, materialType: MAT_EARTH, pos: p, rot: [0, a, 0], plumMask: 0.2, taper: { bottomScaleX: 0.72, bottomScaleZ: 0.55 } });
        if (k === 0) g.slab(0.022, 0.006, 0.05, { color: toneHex(ITEM_PAL.marbleVein, -0.12), materialType: MAT_EARTH, pos: [p[0], 0.2135, p[2]], rot: [0, a, 0], plumMask: 0.1 });
      }
      // the bruised herbs: a wet green mash, torn leaves still whole on top of it
      orb(g, [0, 0.102, 0], [0.122, 0.034, 0.122], {
        color: ITEM_PAL.herb,
        materialType: MAT_HAIR,
        nu: 24,
        nv: 10,
        plumMask: 0.15,
        bump: (th, ph) => 0.25 * (ringNoise(th, 3, ph * 6, 3) - 0.5),
        paint: (_th, _ph, p) => GREEN.clone().lerp(GREEN_D, smoothstep(0.35, 0.7, vnoise(p.x * 40, p.z * 40, 6))).lerp(col(ITEM_PAL.leaf), 0.5 * smoothstep(0.6, 0.85, vnoise(p.x * 55 + 3, p.z * 55, 11))),
      });
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4 + 0.4;
        const r = 0.03 + 0.05 * g.rnd();
        leaf(g, [Math.sin(a) * r - 0.02, 0.134 - r * 0.12, Math.cos(a) * r + 0.01], [Math.sin(a * 1.7 + 1), 0.12, Math.cos(a * 1.7 + 1)], [0, 1, 0], 0.04 + 0.02 * g.rnd(), 0.02, k % 2 ? ITEM_PAL.leaf : ITEM_PAL.leafDark, { curl: 0.2 });
      }
      // a sprig thrown over the rim, waiting its turn
      const sprig: V3[] = [
        [-0.05, 0.14, 0.02],
        [-0.115, 0.185, 0.07],
        [-0.158, 0.228, 0.105],
        [-0.2, 0.225, 0.135],
        [-0.235, 0.19, 0.16],
      ];
      g.cord(sprig, (t) => lerp(0.005, 0.003, t), { color: C.twig, materialType: MAT_ORGANIC, segs: 14, sides: 5, plumMask: 0.15 });
      const sc = new THREE.CatmullRomCurve3(sprig.map(v3));
      for (let k = 0; k < 6; k++) {
        const t = 0.42 + 0.11 * k;
        const p = sc.getPoint(Math.min(1, t));
        const tn = sc.getTangent(Math.min(1, t));
        for (const s of [-1, 1] as const) {
          leaf(g, arr(p), [tn.x * 0.5 - tn.z * s * 0.8, 0.25, tn.z * 0.5 + tn.x * s * 0.8], [0, 1, 0], 0.05 - k * 0.003, 0.024, k % 2 ? ITEM_PAL.leaf : ITEM_PAL.herb, { tip: ITEM_PAL.leafDark, curl: -0.15 });
        }
      }
      // the pestle: a marble club, its working end stained, leant in the bowl
      const dir: V3 = [0.693, 0.632, -0.347];
      const PES = col(toneHex(ITEM_PAL.travertine, 0.03));
      turned(
        g,
        [
          [0, 0],
          [0.03, 0.006],
          [0.041, 0.03],
          [0.036, 0.062],
          [0.024, 0.1],
          [0.019, 0.2],
          [0.022, 0.25],
          [0.027, 0.264],
          [0.02, 0.278],
          [0, 0.282],
        ],
        {
          color: ITEM_PAL.travertine,
          materialType: MAT_EARTH,
          segs: 16,
          rows: 30,
          wobble: 0.012,
          pos: [0.005, 0.092, 0.017],
          rot: aimY(dir),
          plumMask: 0.2,
          paint: (_v, th, y) => PES.clone().lerp(VEIN, 0.5 * ringNoise(th, 2, y * 14, 7)).lerp(GREEN, smoothstep(0.085, 0.03, y) * 0.75),
        }
      );
    },
  },

  // The great antidote in a phial: a square bottle of deep green glass, corked, capped with red wax
  // that has run down the neck, the apothecary's cord and label round it.
  theriac_vial: {
    view: { yaw: 0.6, pitch: 0.36 },
    build: (g) => {
      const A = 0.062;
      const sq = (th: number): number => 1 / Math.pow(Math.pow(Math.abs(Math.cos(th)), 6) + Math.pow(Math.abs(Math.sin(th)), 6), 1 / 6);
      const body = (v: number): number => smoothstep(0.08, 0.2, v) * (1 - smoothstep(0.42, 0.58, v));
      const GREEN = col(ITEM_PAL.emerald);
      const DEEP = col(C.emeraldDeep);
      const LIGHT = col(C.emeraldLight);
      const DRUG = col(C.theriac);
      turned(
        g,
        [
          [0, 0.01],
          [0.04, 0.004],
          [0.058, 0.004],
          [A, 0.014],
          [A, 0.12],
          [A, 0.225],
          [0.055, 0.25],
          [0.03, 0.262],
          [0.026, 0.285],
          [0.026, 0.318],
          [0.04, 0.328],
          [0.04, 0.338],
          [0.027, 0.342],
        ],
        {
          color: ITEM_PAL.emerald,
          materialType: MAT_GLASS,
          segs: 48,
          rows: 46,
          wobble: 0.004,
          plumMask: 0.4,
          cuts: [0.162, 0.169],
          // blown into a square mould
          relief: (v, th) => body(v) * A * (sq(th) - 1),
          paint: (v, th, y) => {
            const corner = ((sq(th) - 1) / 0.26) * body(v);
            // the drug stands dark in it to two thirds; above that the glass is empty and pale
            const c = y < 0.162 ? GREEN.clone().lerp(DRUG, 0.78) : y < 0.169 ? LIGHT.clone() : GREEN.clone().lerp(LIGHT, 0.5);
            c.lerp(DEEP, corner * 0.6 + smoothstep(0.24, 0.3, y) * 0.5 + smoothstep(0.03, 0, y) * 0.5);
            // light on the face turned to the window, and a line of it down the near corner
            c.lerp(LIGHT, 0.45 * gauss(arc(th, -1.25), 0.3) * body(v));
            return c.lerp(col(C.white), 0.7 * gauss(arc(th, -0.62), 0.07) * smoothstep(0.02, 0.05, y) * (1 - smoothstep(0.2, 0.235, y)));
          },
        }
      );
      // cork, and the wax cap pressed over it with a seal
      turned(
        g,
        [
          [0.022, 0.326],
          [0.025, 0.346],
          [0.023, 0.36],
          [0, 0.364],
        ],
        { color: C.cork, bottomColor: toneHex(C.cork, -0.1), materialType: MAT_ORGANIC, segs: 10, rows: 6, wobble: 0.04, plumMask: 0.15 }
      );
      const WAX = col(ITEM_PAL.waxRed);
      const WAX_D = col(toneHex(ITEM_PAL.waxRed, -0.08));
      turned(
        g,
        [
          [0.044, 0.31],
          [0.047, 0.324],
          [0.045, 0.342],
          [0.036, 0.364],
          [0.03, 0.374],
          [0.022, 0.37],
          [0.012, 0.376],
          [0, 0.375],
        ],
        {
          color: ITEM_PAL.waxRed,
          materialType: MAT_SKIN_CLAY,
          segs: 20,
          rows: 20,
          wobble: 0.05,
          plumMask: 0.15,
          relief: (v, th) => (v < 0.25 ? 0.004 * Math.sin(th * 5 + 1) : 0),
          paint: (v, th, y) => WAX.clone().lerp(WAX_D, 0.6 * ringNoise(th, 3, y * 30, 3) + 0.5 * smoothstep(0.86, 0.95, v)),
        }
      );
      // where the wax ran before it set
      for (const [a, len, r] of [
        [-0.9, 0.07, 0.009],
        [0.5, 0.045, 0.0075],
        [2.4, 0.058, 0.008],
        [-2.2, 0.035, 0.007],
      ] as const) {
        const x = Math.sin(a);
        const z = Math.cos(a);
        g.cord(
          [
            [x * 0.04, 0.316, z * 0.04],
            [x * 0.034, 0.316 - len * 0.5, z * 0.034],
            [x * (len > 0.05 ? 0.04 : 0.032), 0.316 - len, z * (len > 0.05 ? 0.04 : 0.032)],
          ],
          (t) => r * (0.7 + 0.5 * t),
          { color: g.tone(ITEM_PAL.waxRed, 0.03), materialType: MAT_SKIN_CLAY, segs: 6, sides: 6, plumMask: 0.15 }
        );
      }
      // the cord under the lip, and the label it carries down the front
      tied(g, [0, 0, 0], 0.298, 0.027, 0.1, PAL.hempDark, 0.004, 0.03);
      g.cord(
        [
          [-0.01, 0.296, 0.03],
          [-0.02, 0.268, 0.046],
          [-0.023, 0.236, 0.068],
          [-0.022, 0.2, 0.0715],
        ],
        0.003,
        { color: PAL.hempDark, materialType: MAT_HAIR, segs: 10, sides: 4, plumMask: 0.2 }
      );
      g.box(0.064, 0.082, 0.005, 0.002, { color: ITEM_PAL.papyrus, topColor: toneHex(ITEM_PAL.papyrus, 0.04), bottomColor: ITEM_PAL.papyrusDark, materialType: MAT_TEXTILE, pos: [-0.016, 0.157, 0.0725], rot: [0.02, 0.03, 0.08], plumMask: 0.15 });
      for (const [dy, w] of [
        [0.012, 0.042],
        [-0.004, 0.034],
        [-0.02, 0.04],
      ] as const) {
        g.slab(w, 0.0055, 0.002, { color: ITEM_PAL.ink, materialType: MAT_TEXTILE, pos: [-0.016 - dy * 0.08, 0.157 + dy, 0.0756], rot: [0.02, 0.03, 0.08], plumMask: 0.1 });
      }
      g.blob([-0.02, 0.19, 0.0755], [0.011, 0.01, 0.004], { color: ITEM_PAL.waxRed, materialType: MAT_SKIN_CLAY, plumMask: 0.15, segs: 8 });
    },
  },

  // A bunch of physic herbs dried for the winter: rosemary and grey sage, poppy heads and a few field
  // poppies gone papery, tied at the waist with twine.
  dried_herbs_bundle: {
    view: { yaw: 0.35, pitch: 0.8 },
    build: (g) => {
      const TIE: V3 = [0.1, 0.046, 0];
      const kinds = ["rosemary", "sage", "pod", "rosemary", "bloom", "sage", "rosemary", "pod", "rosemary", "sage", "bloom", "rosemary"] as const;
      const n = kinds.length;
      const N1 = new THREE.Vector3();
      const N2 = new THREE.Vector3();
      const D = new THREE.Vector3();
      kinds.forEach((kind, i) => {
        const a = lerp(-0.5, 0.5, i / (n - 1)) + (g.rnd() - 0.5) * 0.06;
        const high = kind === "pod" || kind === "bloom";
        const e = high ? 0.2 + g.rnd() * 0.14 : -0.05 + g.rnd() * 0.28;
        const L = (kind === "sage" ? 0.29 : kind === "rosemary" ? 0.35 : 0.32) + g.rnd() * 0.04;
        // each stalk crosses the others under the twine: what fans left at the top was cut on the right
        const at: V3 = [TIE[0], TIE[1] + (e - 0.1) * 0.07, TIE[2] + a * 0.04];
        const tip: V3 = [at[0] - Math.cos(a) * Math.cos(e) * L, Math.max(0.03, at[1] + Math.sin(e) * L), at[2] + Math.sin(a) * Math.cos(e) * L];
        const mid: V3 = [(at[0] + tip[0]) / 2, (at[1] + tip[1]) / 2 + 0.012, (at[2] + tip[2]) / 2];
        const butt: V3 = [TIE[0] + 0.12 + g.rnd() * 0.05, 0.014 + g.rnd() * 0.018, TIE[2] + a * 0.04 - a * 0.09];
        const pts = [butt, at, mid, tip];
        const stalk = kind === "rosemary" ? C.twig : kind === "sage" ? "#8c8a68" : C.straw;
        g.cord(pts, (t) => lerp(0.0058, 0.003, t), { color: g.tone(stalk, 0.04), materialType: MAT_ORGANIC, segs: 12, sides: 5, plumMask: 0.15 });
        const curve = new THREE.CatmullRomCurve3(pts.map(v3));
        const frameAt = (t: number): { p: THREE.Vector3; tn: THREE.Vector3 } => {
          const p = curve.getPoint(t);
          const tn = curve.getTangent(t);
          N1.set(0, 1, 0).addScaledVector(tn, -tn.y).normalize();
          N2.crossVectors(tn, N1);
          return { p, tn };
        };
        if (kind === "rosemary") {
          // needles in pairs all the way up, turning as they go
          for (let k = 0; k < 13; k++) {
            const { p, tn } = frameAt(lerp(0.46, 0.99, k / 12));
            for (const s of [0, Math.PI]) {
              const phi = k * 2.4 + s + i;
              D.copy(tn).multiplyScalar(0.7).addScaledVector(N1, Math.cos(phi) * 0.7).addScaledVector(N2, Math.sin(phi) * 0.7);
              if (p.y + D.y * 0.04 < 0.02) D.y = Math.abs(D.y);
              D.normalize();
              needle(g, p, D, 0.03 + 0.012 * g.rnd(), 0.009, [C.rosemary, C.rosemaryDark, C.rosemaryPale][(k + i) % 3]);
            }
          }
        } else if (kind === "sage") {
          // broad grey leaves in pairs, curled as they dried
          for (let k = 0; k < 5; k++) {
            const { p, tn } = frameAt(lerp(0.5, 0.98, k / 4));
            for (const s of [-1, 1] as const) {
              D.copy(tn).multiplyScalar(0.55).addScaledVector(N2, s * 0.8).addScaledVector(N1, 0.25);
              if (p.y + D.y * 0.07 < 0.025) D.y = Math.abs(D.y) + 0.1;
              leaf(g, arr(p), arr(D), [0, 1, 0.2 * s], 0.085 - k * 0.008, 0.036 - k * 0.003, k % 2 ? C.sage : toneHex(C.sage, -0.04), { tip: C.sagePale, curl: 0.22 });
            }
          }
        } else if (kind === "pod") {
          const { tn } = frameAt(1);
          poppyHead(g, tip, arr(tn), 0.031, i);
        } else {
          // a field poppy: four papery petals fallen half shut round a dark middle
          const { tn } = frameAt(1);
          g.blob(tip, [0.011, 0.011, 0.011], { color: ITEM_PAL.charcoal, materialType: MAT_HAIR, plumMask: 0.15, segs: 6 });
          for (let k = 0; k < 4; k++) {
            const phi = k * (TAU / 4) + i;
            D.copy(tn).multiplyScalar(0.75).addScaledVector(N1, Math.cos(phi) * 0.7).addScaledVector(N2, Math.sin(phi) * 0.7);
            const face: V3 = [tn.x - D.x * 0.3, tn.y - D.y * 0.3 + 0.01, tn.z - D.z * 0.3];
            leaf(g, tip, arr(D), face, 0.052, 0.05, g.tone(C.poppyRed, 0.03), { tip: toneHex(C.poppyRed, -0.08), curl: 0.35, thick: 0.002 });
          }
        }
      });
      // three turns of twine and its bow
      for (const dx of [-0.012, 0, 0.012]) {
        g.ring([TIE[0] + dx, TIE[1] + 0.002, TIE[2]], [1, 0, 0], 0.034 - Math.abs(dx) * 0.1, 0.0048, { color: g.tone(PAL.hemp, 0.04), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 14 });
      }
      g.blob([TIE[0], TIE[1] + 0.04, 0.012], [0.01, 0.008, 0.01], { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, segs: 6 });
      for (const [sx, end] of [
        [-1, [0.06, 0.008, 0.11]],
        [1, [0.15, 0.008, 0.1]],
      ] as [number, V3][]) {
        g.cord(
          [
            [TIE[0], TIE[1] + 0.04, 0.012],
            [TIE[0] + sx * 0.02, TIE[1] + 0.03, 0.045],
            [(TIE[0] + end[0]) / 2 + sx * 0.01, 0.014, 0.08],
            end,
          ],
          0.0038,
          { color: g.tone(PAL.hemp, 0.04), materialType: MAT_HAIR, segs: 12, sides: 4, plumMask: 0.2 }
        );
      }
    },
  },

  // Dressings for the surgeon: strips of linen in rolls, one standing pinned shut with a brooch, one
  // let run across the table, a small one of unbleached cloth beside them.
  linen_bandages: {
    view: { yaw: 0.45, pitch: 0.55 },
    build: (g) => {
      // the standing roll
      const AC: V3 = [-0.14, 0.076, -0.06];
      clothRoll(g, AC, [0, 1, 0], 0.066, 0.146, 5, ITEM_PAL.togaWhite);
      // the one unrolling: its strip runs out in a soft wave and ends frayed
      const BC: V3 = [0.07, 0.065, -0.03];
      const BA: V3 = [-0.64, 0, 0.77];
      const run = (s: number, y: number, side = 0): V3 => [BC[0] + 0.77 * s + BA[0] * side, y, BC[2] + 0.64 * s + BA[2] * side];
      clothRoll(g, BC, BA, 0.062, 0.13, 5, PAL.linen, [run(0.05, 0.012), run(0.09, 0.022), run(0.125, 0.034, 0.004), run(0.16, 0.017, 0.008), run(0.195, 0.012, 0.01), run(0.225, 0.016, 0.01)]);
      for (let k = 0; k < 6; k++) {
        const side = lerp(-0.055, 0.055, k / 5) + 0.01;
        g.cord([run(0.224, 0.011, side), run(0.24, 0.008 + 0.004 * (k % 2), side + 0.004), run(0.252 + 0.008 * g.rnd(), 0.005, side - 0.003 + 0.01 * g.rnd())], 0.0022, { color: PAL.linenShade, materialType: MAT_HAIR, sides: 3, segs: 4, plumMask: 0.15 });
      }
      // the small roll of unbleached cloth
      clothRoll(g, [-0.075, 0.046, 0.125], [0.3, 0, 0.95], 0.043, 0.1, 4, PAL.hemp);

      // the brooch that keeps the standing roll shut: bow, spring, pin and catch
      const a = -0.25;
      const n: V3 = [Math.sin(a), 0, Math.cos(a)];
      const t: V3 = [Math.cos(a), 0, -Math.sin(a)];
      const at = (out: number, up: number, side = 0): V3 => [AC[0] + n[0] * (0.067 + out) + t[0] * side, AC[1] + up, AC[2] + n[2] * (0.067 + out) + t[2] * side];
      g.cord([at(0.004, 0.044), at(0.022, 0.03), at(0.03, 0.004), at(0.016, -0.03), at(0.004, -0.044)], (u) => lerp(0.0062, 0.0036, u), { color: PAL.brass, topColor: PAL.brassBright, bottomColor: PAL.bronze, materialType: MAT_BRONZE, segs: 16, sides: 6, plumMask: 0.15, bevelBoost: 1.3 });
      for (const s of [-0.009, -0.003, 0.003, 0.009]) g.ring(at(0.006, 0.047, s), t, 0.0075, 0.0026, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 4, segs: 8 });
      g.rod(at(0.002, 0.046), at(0.002, -0.052), 0.0024, 0.0016, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5 });
      g.blob(at(0.028, 0.012), [0.0085, 0.0085, 0.0085], { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.15, segs: 8 });
      g.slab(0.012, 0.016, 0.008, { color: PAL.bronze, materialType: MAT_BRONZE, pos: at(0.005, -0.046), rot: [0, a, 0], plumMask: 0.15 });
    },
  },

  // A salve of poppy and willow in a little green-glazed pot, its lid set down against it, the bone
  // spatula stood in the ointment and two dried poppy heads beside it to say what is inside.
  opium_poppy_jar: {
    view: { yaw: 0.5, pitch: 0.44 },
    build: (g) => {
      const JX = -0.04;
      const JZ = -0.03;
      const GL = col(C.glaze);
      const GL_D = col(C.glazeDeep);
      const GL_P = col(C.glazePale);
      const GL_B = col(C.glazeBreak);
      const clay = claySkin(ITEM_PAL.buff, { dark: ITEM_PAL.buffDark, seed: 14 });
      // the glaze was poured: it stops short of the foot in a wavering line and runs down in tongues
      const glazeTo = (th: number): number => 0.066 - 0.04 * Math.pow(Math.max(0, Math.sin(th * 2.5 + 1)), 4) - 0.014 * ringNoise(th, 3, 1, 5);
      const dots = (v: number, th: number): number => gauss(v - 0.44, 0.035) * Math.pow(Math.max(0, Math.cos(th * 14)), 3);
      turned(
        g,
        [
          [0, 0.004],
          [0.07, 0.004],
          [0.082, 0.012],
          [0.075, 0.022],
          [0.11, 0.07],
          [0.128, 0.125],
          [0.118, 0.175],
          [0.092, 0.2],
          [0.086, 0.215],
          [0.1, 0.228],
          [0.1, 0.238],
          [0.088, 0.24],
        ],
        {
          color: C.glaze,
          materialType: MAT_EARTH,
          segs: 56,
          rows: 46,
          wobble: 0.012,
          thickness: 0.008,
          innerColor: C.glazeDeep,
          pos: [JX, 0, JZ],
          plumMask: 0.2,
          // a row of pellets of clay pressed on round the belly, and two lines scored under the neck
          relief: (v, th) => 0.0065 * dots(v, th) - 0.002 * (gauss(v - 0.63, 0.012) + gauss(v - 0.68, 0.012)),
          paint: (v, th, y, r) => {
            const edge = glazeTo(th);
            if (y < edge) return clay(v, th, y, r);
            // thick and dark where it pooled, thin and brown where it broke over an edge
            const c = GL.clone().lerp(GL_D, 0.6 * ringNoise(th, 2.2, y * 9, 3) + 0.5 * smoothstep(edge + 0.03, edge, y) + 0.5 * (gauss(v - 0.63, 0.014) + gauss(v - 0.68, 0.014)));
            return c.lerp(GL_P, dots(v, th) * 0.8 + 0.3 * smoothstep(0.5, 0.85, ringNoise(th, 4, y * 14, 8))).lerp(GL_B, smoothstep(0.9, 0.97, v) * 0.7);
          },
        }
      );
      // the ointment: pale, flecked with seed, a finger's scoop gone from it
      const SALVE = col(C.salve);
      orb(g, [JX, 0.196, JZ], [0.085, 0.016, 0.085], {
        color: C.salve,
        materialType: MAT_SKIN_CLAY,
        nu: 22,
        nv: 8,
        plumMask: 0.15,
        bump: (th, ph) => -0.55 * gauss(arc(th, 2.4), 0.6) * smoothstep(0.5, 0.9, ph) * (1 - smoothstep(0.93, 1, ph)),
        paint: (_th, _ph, p) => SALVE.clone().lerp(col(ITEM_PAL.impasto), 0.75 * smoothstep(0.72, 0.8, vnoise(p.x * 170, p.z * 170, 4))).lerp(col(C.glazePale), 0.3 * vnoise(p.x * 30, p.z * 30, 6)),
      });
      // a bone spatula left standing in it
      g.blade({
        color: PAL.bone,
        materialType: MAT_ORGANIC,
        segs: 10,
        section: "flat",
        frame: (t) => ({ c: [JX - 0.03 + 0.085 * t, 0.2 + 0.15 * t, JZ - 0.01 - 0.05 * t], w: [0.5, 0, 0.86], th: [0.75, -0.42, -0.5] }),
        halfWidth: (t) => 0.009 + 0.008 * gauss(t - 0.12, 0.2) + 0.004 * gauss(t - 0.97, 0.06),
        halfThick: () => 0.0035,
        plumMask: 0.15,
        edgeBevel: 0.6,
        paint: (t) => col(PAL.bone).lerp(SALVE, smoothstep(0.3, 0.1, t) * 0.8).lerp(col(PAL.boneShade), smoothstep(0.6, 1, t) * 0.5),
      });

      // the lid, leant on the pot: a flanged disc with a turned knob
      const ld: V3 = [0.55, 0.5, 0.67];
      turned(
        g,
        [
          [0, 0.002],
          [0.07, 0.002],
          [0.076, -0.01],
          [0.083, -0.01],
          [0.085, 0.002],
          [0.104, 0.004],
          [0.104, 0.013],
          [0.07, 0.03],
          [0.03, 0.04],
          [0.021, 0.05],
          [0.031, 0.064],
          [0.022, 0.075],
          [0, 0.077],
        ],
        {
          color: C.glaze,
          materialType: MAT_EARTH,
          segs: 32,
          rows: 36,
          wobble: 0.012,
          pos: [0.066, 0.094, 0.1],
          rot: aimY(ld),
          plumMask: 0.2,
          paint: (v, th, y, r) => (v < 0.36 ? clay(v, th, y, r) : GL.clone().lerp(GL_D, 0.6 * ringNoise(th, 2.5, y * 30, 6) + 0.4 * smoothstep(0.05, 0.03, r)).lerp(GL_B, 0.6 * smoothstep(0.1, 0.104, r) + 0.5 * smoothstep(0.85, 0.95, v))),
        }
      );

      // two poppy heads on their stalks, laid across each other in front
      poppyHead(g, [-0.2, 0.046, 0.06], [0.75, 0, 0.66], 0.043, 3);
      g.cord(
        [
          [-0.2, 0.046, 0.06],
          [-0.235, 0.03, 0.02],
          [-0.262, 0.012, -0.05],
        ],
        (t) => lerp(0.007, 0.0055, t),
        { color: C.straw, bottomColor: C.podDark, materialType: MAT_ORGANIC, segs: 8, sides: 5, plumMask: 0.15 }
      );
      poppyHead(g, [-0.1, 0.037, 0.205], [-0.86, 0.04, 0.1], 0.034, 8);
      g.cord(
        [
          [-0.1, 0.037, 0.205],
          [-0.05, 0.024, 0.21],
          [0.01, 0.011, 0.232],
        ],
        (t) => lerp(0.006, 0.005, t),
        { color: g.tone(C.straw, 0.03), bottomColor: C.podDark, materialType: MAT_ORGANIC, segs: 8, sides: 5, plumMask: 0.15 }
      );
    },
  },

  // Saffron from Cilicia: a small pouch of yellow hide, stitched up one side and drawn with a thong,
  // tipped over so the red threads have spilled from its mouth.
  saffron_pouch: {
    view: { yaw: 0.4, pitch: 0.5 },
    build: (g) => {
      const HIDE = col(C.goldHide);
      const HIDE_D = col(C.goldHideDark);
      const HIDE_L = col(C.goldHideLight);
      const axis = new THREE.Vector3(0.588, -0.107, 0.802).normalize();
      const origin = new THREE.Vector3(-0.135, 0.117, -0.158);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
      const prof = new THREE.SplineCurve(
        (
          [
            [0, 0],
            [0.062, 0.008],
            [0.106, 0.05],
            [0.12, 0.11],
            [0.106, 0.17],
            [0.062, 0.214],
            [0.037, 0.236],
            [0.035, 0.25],
            [0.05, 0.274],
            [0.068, 0.294],
          ] as const
        ).map(([r, y]) => new THREE.Vector2(r, y))
      );
      const P2 = new THREE.Vector2();
      const NECK = 0.79;
      const pleat = (v: number): number => 0.2 * gauss(v - NECK, 0.2) + 0.16 * smoothstep(NECK, 1, v);
      const FOLDS = 9;
      // the bag is soft: it lies flat where the table holds it up
      const skin = (u: number, v: number, out: THREE.Vector3): void => {
        const th = u * TAU;
        prof.getPoint(v, P2);
        const r = Math.max(0, P2.x) * (1 + pleat(v) * Math.sin(th * FOLDS) + 0.05 * Math.sin(th * 2 + v * 5) * Math.sin(v * Math.PI));
        out.set(Math.sin(th) * r, P2.y, Math.cos(th) * r).applyQuaternion(q).add(origin);
        if (out.y < 0.004) out.y = 0.004 - (0.004 - out.y) * 0.04;
      };
      g.patch(54, 34, skin, {
        color: C.goldHide,
        materialType: MAT_LEATHER,
        closeU: true,
        thickness: 0.006,
        innerColor: toneHex(C.goldHideDark, -0.08),
        plumMask: 0.25,
        paint: (u, v, p) => {
          const th = u * TAU;
          const fold = Math.sin(th * FOLDS) * pleat(v) * 5;
          // rubbed pale on the swell of the belly, dark with handling in the gathers and round the neck
          return HIDE.clone()
            .lerp(HIDE_L, 0.6 * smoothstep(0.5, 0.85, vnoise(p.x * 22, p.z * 22 + p.y * 9, 3)) * (1 - smoothstep(0.55, 0.75, v)))
            .lerp(HIDE_D, clamp(-fold, 0, 0.8) + 0.45 * gauss(v - NECK, 0.1) + 0.3 * vnoise(p.x * 9, p.y * 9 + p.z * 5, 8));
        },
        crease: (u, v) => -clamp(-Math.sin(u * TAU * FOLDS) * pleat(v) * 4, 0, 0.6),
      });
      // the side seam, uppermost, and its stitches
      const S = new THREE.Vector3();
      const S2 = new THREE.Vector3();
      // which way round the bag is up
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q.clone().invert());
      const uTop = (Math.atan2(up.x, up.z) / TAU + 1) % 1;
      const seam: V3[] = [];
      for (let k = 0; k <= 12; k++) {
        skin(uTop, lerp(0.06, 0.74, k / 12), S);
        seam.push([S.x, S.y + 0.003, S.z]);
      }
      g.cord(seam, 0.0048, { color: C.goldHideDark, topColor: C.goldHide, materialType: MAT_LEATHER, segs: 30, sides: 5, plumMask: 0.25 });
      for (let k = 0; k < 11; k++) {
        const v = lerp(0.1, 0.7, k / 10);
        skin(uTop - 0.012, v, S);
        skin(uTop + 0.012, v, S2);
        g.rod([S.x, S.y + 0.005, S.z], [S2.x, S2.y + 0.005, S2.z], 0.0024, 0.0024, { color: PAL.boneBright, materialType: MAT_HAIR, plumMask: 0.1, sides: 4 });
      }
      // the drawing thong round the neck, its two knotted ends fallen on the table
      const neckAt = origin.clone().addScaledVector(axis, 0.245);
      g.ring(arr(neckAt), arr(axis), 0.041, 0.0055, { color: PAL.leatherDark, topColor: PAL.leather, materialType: MAT_LEATHER, plumMask: 0.25, sides: 6, segs: 18 });
      for (const [side, end] of [
        [-1, [-0.115, 0.007, 0.17]],
        [1, [0.2, 0.007, -0.02]],
      ] as [number, V3][]) {
        const start: V3 = [neckAt.x + side * 0.03, neckAt.y + 0.03, neckAt.z - side * 0.02];
        g.cord([start, [(start[0] + end[0]) / 2 + side * 0.01, 0.03, (start[2] + end[2]) / 2], [end[0] - side * 0.02, 0.008, end[2] + 0.012], end], 0.0045, { color: g.tone(PAL.leatherDark, 0.04), topColor: PAL.leather, materialType: MAT_LEATHER, segs: 14, sides: 5, plumMask: 0.25 });
        g.blob(end, [0.009, 0.007, 0.009], { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.25, segs: 6 });
      }

      // the saffron: a heap spilled before the mouth, and loose threads on it and round it
      const mouth = origin.clone().addScaledVector(axis, 0.27);
      const SAF = col(C.saffron);
      const SAF_D = col(C.saffronDark);
      const pile: V3 = [mouth.x + 0.07, 0.01, mouth.z + 0.085];
      orb(g, [mouth.x - 0.012, mouth.y - 0.022, mouth.z - 0.016], [0.05, 0.036, 0.05], { color: C.saffronDark, materialType: MAT_HAIR, nu: 12, nv: 8, plumMask: 0.15, bump: (th, ph) => 0.25 * (ringNoise(th, 3, ph * 5, 2) - 0.5) });
      orb(g, pile, [0.1, 0.034, 0.08], {
        color: C.saffron,
        materialType: MAT_HAIR,
        nu: 22,
        nv: 10,
        sit: 0.2,
        plumMask: 0.15,
        bump: (th, ph) => 0.3 * (ringNoise(th, 4, ph * 6, 5) - 0.5),
        paint: (_th, _ph, p) => SAF.clone().lerp(SAF_D, smoothstep(0.3, 0.7, vnoise(p.x * 60, p.z * 60, 9))),
      });
      const tones = [C.saffron, C.saffronBright, C.saffronDark, C.saffron, C.saffronBright, C.saffronTip];
      for (let k = 0; k < 74; k++) {
        // most lie on the heap, some have run out across the table, a few still hang in the mouth
        const inMouth = k % 9 === 0;
        const far = k % 4 === 1;
        const a = g.rnd() * TAU;
        const rho = Math.sqrt(g.rnd()) * (far ? 1.45 : 0.9);
        const x = inMouth ? mouth.x + (g.rnd() - 0.5) * 0.05 : pile[0] + Math.cos(a) * rho * 0.1;
        const z = inMouth ? mouth.z + 0.01 + (g.rnd() - 0.5) * 0.04 : pile[2] + Math.sin(a) * rho * 0.08;
        const y = inMouth ? mouth.y - 0.03 + g.rnd() * 0.02 : 0.006 + 0.034 * Math.sqrt(Math.max(0, 1 - rho * rho));
        const b = g.rnd() * TAU;
        const len = 0.03 + 0.03 * g.rnd();
        const bend = (g.rnd() - 0.5) * 1.2;
        g.cord(
          [
            [x - Math.cos(b) * len * 0.5, Math.max(0.004, y - (inMouth ? 0 : 0.003)), z - Math.sin(b) * len * 0.5],
            [x + Math.cos(b + bend) * len * 0.08, y + 0.004 + 0.006 * g.rnd(), z + Math.sin(b + bend) * len * 0.08],
            [x + Math.cos(b + bend * 0.6) * len * 0.5, Math.max(0.004, y - (inMouth ? 0.012 : 0.002)), z + Math.sin(b + bend * 0.6) * len * 0.5],
          ],
          (t) => lerp(0.0036, 0.002, t),
          { color: tones[k % tones.length], materialType: MAT_HAIR, segs: 4, sides: 4, plumMask: 0.12 }
        );
      }
    },
  },

  // Myrrh oil in an alabastron: a slender flask of banded honey alabaster, round-bottomed, so it stands
  // in a bronze ring stand; a wide flat lip to spread the oil, a wrapped plug tied in its mouth.
  alabaster_perfume: {
    view: { yaw: 0.5, pitch: 0.34 },
    build: (g) => {
      const ALA = col(ITEM_PAL.alabaster);
      const HONEY = col(C.honeyStone);
      const WHITE = col("#f2ecdc");
      const VEIN = col(C.stoneVein);
      turned(
        g,
        [
          [0, 0.03],
          [0.026, 0.034],
          [0.05, 0.055],
          [0.066, 0.1],
          [0.072, 0.16],
          [0.066, 0.24],
          [0.05, 0.32],
          [0.034, 0.375],
          [0.027, 0.4],
          [0.026, 0.418],
          [0.04, 0.426],
          [0.06, 0.43],
          [0.062, 0.438],
          [0.04, 0.444],
          [0.016, 0.444],
        ],
        {
          color: ITEM_PAL.alabaster,
          materialType: MAT_EARTH,
          segs: 30,
          rows: 70,
          wobble: 0.006,
          plumMask: 0.2,
          paint: (_v, th, y) => {
            // the stone's own bands, lying a little aslant and wandering: honey, milk, and thin brown veins
            const w = y + 0.014 * Math.sin(th * 2 + 0.7) + 0.02 * (ringNoise(th, 1.5, y * 6, 4) - 0.5);
            const a = 0.5 + 0.5 * Math.sin(w * 92);
            const b = 0.5 + 0.5 * Math.sin(w * 150 + 1.3);
            const c = ALA.clone().lerp(HONEY, smoothstep(0.4, 0.75, a) * 0.9).lerp(WHITE, smoothstep(0.7, 0.95, 1 - a) * 0.7).lerp(VEIN, smoothstep(0.8, 0.96, b) * 0.55);
            // oil has crept from the lip and darkened the stone down one side
            return c.lerp(VEIN, 0.55 * gauss(arc(th, -0.2), 0.22 + (0.43 - y)) * smoothstep(0.26, 0.42, y) * (1 - smoothstep(0.425, 0.432, y)));
          },
        }
      );
      // two small lugs under the neck, as the shape has had since it was made in Egypt
      for (const sx of [-1, 1] as const) orb(g, [sx * 0.046, 0.35, 0], [0.011, 0.017, 0.012], { color: ITEM_PAL.alabaster, topColor: C.honeyStone, materialType: MAT_EARTH, nu: 8, nv: 6, plumMask: 0.2 });
      // the plug: a wad wrapped in linen, tied round with cord
      turned(
        g,
        [
          [0.015, 0.438],
          [0.021, 0.45],
          [0.031, 0.462],
          [0.028, 0.477],
          [0.013, 0.488],
          [0, 0.49],
        ],
        { color: PAL.linen, topColor: PAL.linenShade, materialType: MAT_TEXTILE, segs: 16, rows: 14, wobble: 0.04, plumMask: 0.2, relief: (v, th) => 0.003 * Math.sin(th * 8) * smoothstep(0.1, 0.5, v) }
      );
      tied(g, [0, 0, 0], 0.452, 0.021, 0.3, PAL.hempDark, 0.0034, 0.05);
      // the stand: a ring on three bowed legs with paw feet, a second ring tying the legs below
      const RY = 0.074;
      const RR = 0.061;
      g.ring([0, RY, 0], [0, 1, 0], RR, 0.0075, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.2, sides: 6, segs: 24, bevelBoost: 1.3 });
      g.ring([0, 0.03, 0], [0, 1, 0], 0.088, 0.0042, { color: PAL.bronzeDark, topColor: PAL.bronze, materialType: MAT_BRONZE, plumMask: 0.2, sides: 5, segs: 24 });
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.15;
        const at = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
        g.cord([at(RR + 0.004, RY + 0.004), at(RR + 0.026, 0.056), at(0.088, 0.03), at(0.094, 0.012), at(0.104, 0.006)], (t) => lerp(0.0085, 0.0065, t), { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 14, sides: 6, plumMask: 0.2, bevelBoost: 1.2 });
        g.blob(at(0.108, 0.0075), [0.012, 0.0075, 0.012], { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.2, segs: 8 });
        g.rivet(at(RR + 0.0075, RY), [Math.sin(a), 0.2, Math.cos(a)], 0.006, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
    },
  },

  // For the bath: a sea sponge full of holes, with the cord it hangs to dry by, and a grey pumice stone
  // worn flat on the face that does the rubbing.
  pumice_sponge: {
    view: { yaw: 0.5, pitch: 0.46 },
    build: (g) => {
      // the holes: big vents on top and round the sides, each a direction, a width and a depth
      const dirOf = (th: number, ph: number): V3 => [Math.sin(ph * Math.PI) * Math.sin(th), -Math.cos(ph * Math.PI), Math.sin(ph * Math.PI) * Math.cos(th)];
      const holes: { d: V3; rad: number; depth: number }[] = [];
      for (let k = 0; k < 30; k++) {
        const big = k % 5 === 0;
        holes.push({ d: dirOf(g.rnd() * TAU, 0.3 + 0.68 * g.rnd()), rad: big ? 0.26 + 0.08 * g.rnd() : 0.11 + 0.1 * g.rnd(), depth: big ? 0.3 : 0.14 + 0.1 * g.rnd() });
      }
      const pit = (list: typeof holes, d: V3): number => {
        let m = 0;
        for (const h of list) {
          const dist = Math.hypot(d[0] - h.d[0], d[1] - h.d[1], d[2] - h.d[2]);
          m = Math.max(m, h.depth * (1 - smoothstep(h.rad * 0.5, h.rad, dist)));
        }
        return m;
      };
      const SP = col(ITEM_PAL.sponge);
      const SP_L = col(toneHex(ITEM_PAL.sponge, 0.09, 0, -0.06));
      const SP_D = col("#6f5836");
      orb(g, [-0.06, 0.122, -0.03], [0.17, 0.13, 0.15], {
        color: ITEM_PAL.sponge,
        materialType: MAT_HAIR,
        nu: 64,
        nv: 40,
        sit: 0.88,
        plumMask: 0.15,
        // lobed like a thing that grew, then eaten into by its vents
        bump: (th, ph) => 0.09 * Math.sin(th * 3 + 1) * Math.sin(ph * Math.PI * 2 + 0.5) + 0.07 * (ringNoise(th, 2.6, ph * 5, 2) - 0.5) - pit(holes, dirOf(th, ph)),
        paint: (th, ph, p) => {
          const m = pit(holes, dirOf(th, ph));
          return SP.clone()
            .lerp(SP_L, 0.6 * smoothstep(0.45, 0.8, vnoise(p.x * 24, p.y * 24 + p.z * 17, 5)))
            .multiplyScalar(vnoise(p.x * 130, p.y * 130 + p.z * 90, 7) > 0.6 ? 0.86 : 1)
            .lerp(SP_D, clamp(m * 4.2, 0, 0.92));
        },
        crease: (th, ph) => -clamp(pit(holes, dirOf(th, ph)) * 4, 0, 0.7),
      });
      // its cord, looped through a vent and left lying over it
      g.cord(
        [
          [-0.1, 0.236, 0.02],
          [-0.02, 0.258, 0.03],
          [0.06, 0.225, 0.045],
          [0.105, 0.14, 0.07],
          [0.1, 0.04, 0.12],
          [0.06, 0.008, 0.17],
          [-0.02, 0.008, 0.185],
          [-0.07, 0.008, 0.15],
        ],
        0.0055,
        { color: g.tone(PAL.hemp, 0.03), bottomColor: PAL.hempDark, materialType: MAT_HAIR, segs: 36, sides: 5, plumMask: 0.2 }
      );
      g.blob([-0.1, 0.236, 0.02], [0.011, 0.009, 0.011], { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, segs: 6 });

      // the pumice: light grey froth of stone, pitted all over, one face rubbed flat and pale
      const pits: typeof holes = [];
      for (let k = 0; k < 34; k++) pits.push({ d: dirOf(g.rnd() * TAU, 0.2 + 0.78 * g.rnd()), rad: 0.09 + 0.09 * g.rnd(), depth: 0.05 + 0.05 * g.rnd() });
      const flat: V3 = [-0.25, 0.86, 0.44];
      const worn = (d: V3): number => smoothstep(0.72, 0.9, d[0] * flat[0] + d[1] * flat[1] + d[2] * flat[2]);
      const PU = col(ITEM_PAL.pumice);
      const PU_L = col(toneHex(ITEM_PAL.pumice, 0.08));
      const PU_D = col("#6c6862");
      orb(g, [0.17, 0.066, 0.115], [0.1, 0.07, 0.08], {
        color: ITEM_PAL.pumice,
        materialType: MAT_EARTH,
        nu: 40,
        nv: 26,
        sit: 0.86,
        plumMask: 0.15,
        bump: (th, ph) => {
          const d = dirOf(th, ph);
          const w = worn(d);
          return 0.1 * Math.sin(th * 2 + 0.6) * Math.sin(ph * Math.PI) + 0.1 * (ringNoise(th, 2.2, ph * 4, 6) - 0.5) - pit(pits, d) * (1 - w * 0.6) - 0.14 * w;
        },
        paint: (th, ph, p) => {
          const d = dirOf(th, ph);
          return PU.clone()
            .lerp(PU_D, 0.4 * vnoise(p.x * 30, p.y * 30 + p.z * 21, 3) + clamp(pit(pits, d) * 9, 0, 0.8))
            .lerp(PU_L, worn(d) * 0.7);
        },
        crease: (th, ph) => -clamp(pit(pits, dirOf(th, ph)) * 8, 0, 0.6),
      });
      // a crumb broken from it
      lump(g, [0.06, 0.018, 0.2], [0.03, 0.02, 0.024], ITEM_PAL.pumice, 5, MAT_EARTH, 0.7);
    },
  },

  // The physician's cupping vessels: bells of hammered bronze, warmed over a flame and set on the skin
  // to draw. One stands on its mouth, a smaller lies on its side, black inside from the burning lint.
  cupping_vessel: {
    view: { yaw: 0.5, pitch: 0.4 },
    build: (g) => {
      const BRZ = col(PAL.bronze);
      const BRZ_B = col(PAL.bronzeBright);
      const BRZ_D = col(PAL.bronzeDark);
      const SOOT = col(C.soot);
      const VERD = col(C.verdigris);
      const cup = (k: number, pos: V3, rot: V3 | undefined, seed: number): void => {
        // the marks of the planishing hammer, in rows round the body
        const facet = (v: number, th: number): number => Math.sin(th * 15 + Math.floor(v * 11) * 1.9 + seed) * Math.sin(v * 11 * Math.PI);
        const hammered = (v: number): number => smoothstep(0.34, 0.46, v) * (1 - smoothstep(0.86, 0.95, v));
        const cordon = (v: number): number => gauss(v - 0.27, 0.02) + gauss(v - 0.33, 0.016);
        turned(
          g,
          (
            [
              [0.088, 0.004],
              [0.093, 0.012],
              [0.08, 0.03],
              [0.07, 0.07],
              [0.084, 0.12],
              [0.11, 0.18],
              [0.115, 0.235],
              [0.096, 0.29],
              [0.056, 0.325],
              [0.02, 0.338],
              [0, 0.34],
            ] as const
          ).map(([r, y]) => [r * k, y * k] as const),
          {
            color: PAL.bronze,
            materialType: MAT_BRONZE,
            segs: 60,
            rows: 44,
            wobble: 0.004,
            thickness: 0.006 * k,
            innerColor: C.soot,
            pos,
            rot,
            plumMask: 0.2,
            bevelBoost: 1.2,
            relief: (v, th) => k * (0.0035 * cordon(v) - 0.0022 * hammered(v) * Math.max(0, facet(v, th))),
            paint: (v, th, y) => {
              const f = facet(v, th) * hammered(v);
              // bright where hands and cloths rub the swell of it, dark in the hammer marks, sooted and
              // heat-stained at the mouth, green in the neck
              return BRZ.clone()
                .lerp(BRZ_B, clamp(0.35 - f * 0.45, 0, 0.8) * smoothstep(0.3, 0.6, v) + 0.6 * cordon(v) + 0.3 * ringNoise(th, 2, y * 9, seed))
                .lerp(BRZ_D, clamp(f * 0.6, 0, 0.6) + 0.35 * ringNoise(th, 3.3, y * 7, seed + 5))
                .lerp(VERD, 0.45 * gauss(v - 0.2, 0.05) * smoothstep(0.4, 0.75, ringNoise(th, 4, 2, seed + 2)))
                .lerp(SOOT, 0.75 * smoothstep(0.1, 0.0, v) + 0.3 * smoothstep(0.2, 0.08, v) * ringNoise(th, 3, 1, seed + 8));
            },
            crease: (v) => -0.35 * gauss(v - 0.2, 0.05),
          }
        );
      };
      // the large one, mouth down, with the ring it hangs from in the surgeon's case
      const AX = -0.095;
      const AZ = -0.025;
      cup(1, [AX, 0, AZ], undefined, 1);
      g.ring([AX, 0.348, AZ], [1, 0, 0.3], 0.014, 0.0055, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 6, segs: 12 });
      g.ring([AX + 0.012, 0.352, AZ + 0.03], [0.25, 0.55, 0.8], 0.03, 0.0048, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 6, segs: 18, bevelBoost: 1.3 });
      // the small one on its side, its mouth toward us
      const mouthDir: V3 = [0.17, -0.1, 0.98];
      cup(0.8, [0.17, 0.079, 0.1], aimY([-mouthDir[0], -mouthDir[1], -mouthDir[2]]), 4);
      // a twist of the lint that is lit inside it, half burnt
      const LINT = col(PAL.linen);
      orb(g, [0.02, 0.022, 0.19], [0.045, 0.026, 0.034], {
        color: PAL.linen,
        materialType: MAT_HAIR,
        nu: 16,
        nv: 10,
        sit: 0.7,
        plumMask: 0.15,
        bump: (th, ph) => 0.3 * (ringNoise(th, 3, ph * 5, 3) - 0.5) + 0.15 * Math.sin(th * 5 + ph * 9),
        paint: (th, ph, p) => LINT.clone().lerp(col(PAL.linenShade), 0.6 * vnoise(p.x * 60, p.z * 60, 2)).lerp(SOOT, smoothstep(0.02, -0.03, p.x - 0.02 + (ringNoise(th, 2, ph, 4) - 0.5) * 0.02) * 0.9),
      });
      for (let k = 0; k < 5; k++) {
        const a = 0.6 + k * 0.5;
        g.cord(
          [
            [0.04 + 0.01 * Math.cos(a), 0.03, 0.19 + 0.012 * Math.sin(a)],
            [0.062 + 0.01 * k, 0.03 + 0.01 * (k % 2), 0.186 + 0.014 * Math.sin(a * 2)],
            [0.08 + 0.008 * k, 0.012, 0.178 + 0.02 * Math.sin(a * 3)],
          ],
          0.0026,
          { color: PAL.linenShade, materialType: MAT_HAIR, segs: 4, sides: 3, plumMask: 0.15 }
        );
      }
    },
  },

  // The fuller's pot of sulphur for bleaching cloth over its fumes: a coarse crock heaped with yellow
  // brimstone and lumps of white fuller's earth, crusted yellow where it has spilled down the side.
  sulfur_pot: {
    view: { yaw: 0.5, pitch: 0.46 },
    build: (g) => {
      const clay = claySkin(C.crock, { dark: C.crockDark, light: C.crockLight, seed: 19, sootTo: 0.07 });
      const SUL = col(ITEM_PAL.sulfur);
      const SUL_L = col(toneHex(ITEM_PAL.sulfur, 0.09, 0, -0.08));
      const SUL_D = col(toneHex(ITEM_PAL.sulfur, -0.12, -0.01));
      const CHALK = col(C.chalk);
      const runs: readonly (readonly [number, number])[] = [
        [-0.75, 0.15],
        [0.25, 0.085],
        [1.7, 0.12],
        [-2.3, 0.07],
        [3.0, 0.1],
      ];
      turned(
        g,
        [
          [0, 0.004],
          [0.085, 0.004],
          [0.098, 0.014],
          [0.112, 0.07],
          [0.135, 0.16],
          [0.15, 0.215],
          [0.152, 0.232],
          [0.17, 0.244],
          [0.172, 0.262],
          [0.156, 0.268],
        ],
        {
          color: C.crock,
          materialType: MAT_EARTH,
          segs: 44,
          rows: 44,
          wobble: 0.022,
          thickness: 0.012,
          innerColor: C.crockDark,
          plumMask: 0.2,
          // the ridges the potter's fingers left: a pot nobody troubled to smooth
          relief: (v) => 0.0022 * Math.sin(v * 48) * smoothstep(0.12, 0.3, v) * (1 - smoothstep(0.62, 0.72, v)),
          paint: (v, th, y, r) => {
            const c = clay(v, th, y, r);
            // brimstone has melted and run from the rim, and dusted the shoulder; chalky hands have held the belly
            let run = 0;
            for (const [a, len] of runs) run = Math.max(run, gauss(arc(th, a), 0.13 + 0.25 * (0.262 - y)) * (1 - smoothstep(len * 0.6, len, 0.262 - y)));
            c.lerp(CHALK, 0.4 * smoothstep(0.55, 0.85, ringNoise(th, 2.4, y * 8, 6)) * gauss(y - 0.14, 0.06));
            return c.lerp(SUL, clamp(run * 0.95 + 0.6 * smoothstep(0.236, 0.262, y) * ringNoise(th, 5, 1, 2), 0, 0.92));
          },
        }
      );
      for (const sx of [-1, 1] as const) {
        g.cord(
          [
            [sx * 0.146, 0.196, 0.036],
            [sx * 0.186, 0.21, 0.02],
            [sx * 0.186, 0.21, -0.02],
            [sx * 0.146, 0.196, -0.036],
          ],
          0.0135,
          { color: g.tone(C.crock, 0.03), bottomColor: C.crockDark, materialType: MAT_EARTH, segs: 10, sides: 7, plumMask: 0.2, bottomCreaseAO: 0.3 }
        );
      }
      // the heap: powder and crumbs below, broken lumps of brimstone on top, each its own yellow
      orb(g, [0, 0.262, 0], [0.146, 0.062, 0.146], {
        color: ITEM_PAL.sulfur,
        materialType: MAT_EARTH,
        nu: 26,
        nv: 12,
        plumMask: 0.15,
        bump: (th, ph) => 0.14 * (ringNoise(th, 4, ph * 7, 3) - 0.5),
        paint: (_th, _ph, p) => SUL.clone().lerp(SUL_D, smoothstep(0.35, 0.7, vnoise(p.x * 50, p.z * 50, 4))).lerp(SUL_L, 0.6 * smoothstep(0.6, 0.85, vnoise(p.x * 70 + 9, p.z * 70, 12))),
      });
      const heapY = (rho: number): number => 0.262 + 0.062 * Math.sqrt(Math.max(0, 1 - Math.pow(rho / 0.146, 2)));
      const spots: readonly (readonly [number, number, number, boolean])[] = [
        [0.3, 0.02, 0.046, false],
        [1.5, 0.075, 0.04, false],
        [2.7, 0.085, 0.036, true],
        [3.6, 0.06, 0.042, false],
        [4.5, 0.09, 0.034, false],
        [5.5, 0.08, 0.04, false],
        [0.9, 0.105, 0.03, false],
        [2.1, 0.035, 0.034, false],
        [5.0, 0.03, 0.03, true],
        [3.1, 0.112, 0.028, false],
        [-0.3, 0.108, 0.03, true],
        [4.05, 0.115, 0.026, false],
      ];
      spots.forEach(([a, rho, r, white], k) => {
        const lift = rho < 0.05 ? 0.018 : 0;
        lump(g, [Math.sin(a) * rho, heapY(rho) + r * 0.42 + lift, Math.cos(a) * rho], [r, r * (0.72 + 0.2 * g.rnd()), r * (0.82 + 0.3 * g.rnd())], white ? C.chalk : ITEM_PAL.sulfur, k + 2);
      });
      // three that rolled off, and the wooden paddle the fuller ladles it with
      lump(g, [0.11, 0.022, 0.21], [0.034, 0.026, 0.03], ITEM_PAL.sulfur, 21, MAT_EARTH, 0.75);
      lump(g, [0.205, 0.016, 0.125], [0.024, 0.019, 0.022], ITEM_PAL.sulfur, 22, MAT_EARTH, 0.75);
      lump(g, [-0.06, 0.017, 0.215], [0.026, 0.02, 0.022], C.chalk, 23, MAT_EARTH, 0.75);
      g.blade({
        color: PAL.ash,
        materialType: MAT_ORGANIC,
        segs: 12,
        section: "flat",
        frame: (t) => ({ c: [0.02 + 0.16 * t, 0.275 + 0.16 * t, -0.03 - 0.1 * t], w: [0.3, 0, 0.954], th: [-0.67, 0.7, 0.21] }),
        halfWidth: (t) => lerp(0.03, 0.011, smoothstep(0.2, 0.42, t)) + 0.004 * gauss(t - 1, 0.06),
        halfThick: (t) => lerp(0.005, 0.0075, smoothstep(0.2, 0.42, t)),
        plumMask: 0.2,
        edgeBevel: 0.6,
        paint: (t) => col(PAL.ash).lerp(SUL, smoothstep(0.42, 0.15, t) * 0.75).lerp(col(PAL.oak), smoothstep(0.7, 1, t) * 0.5),
      });
    },
  },

  // Beeswax as the beekeeper sells it: cakes poured in a dish and stamped with comb, two stacked and a
  // third leant on them to show its face.
  beehive_wax: {
    view: { yaw: 0.45, pitch: 0.44 },
    build: (g) => {
      waxCake(g, [-0.04, 0, -0.035], [0, 0.3, 0], 1, false);
      waxCake(g, [-0.052, 0.0515, -0.028], [0, 1.1, 0], 2, true);
      const d: V3 = [0.45, 0.42, 0.79];
      waxCake(g, [0.126, 0.118, 0.035], aimY(d), 3, true);
      // crumbs broken from an edge
      lump(g, [-0.13, 0.011, 0.15], [0.02, 0.012, 0.016], ITEM_PAL.beeswax, 3, MAT_SKIN_CLAY, 0.7);
      lump(g, [-0.085, 0.009, 0.175], [0.013, 0.009, 0.012], ITEM_PAL.beeswax, 4, MAT_SKIN_CLAY, 0.7);
    },
  },

  // A draught against fever: willow bark and mint boiled down, in a small sharp-shouldered bottle of
  // pale clay, its cork tied down to two lugs, a sprig of the willow under the cord to say what it is.
  willow_tonic: {
    view: { yaw: 0.6, pitch: 0.38 },
    build: (g) => {
      const clay = claySkin(C.paleClay, {
        dark: C.paleClayDark,
        light: C.paleClayLight,
        seed: 31,
        bands: [
          { y0: 0.142, y1: 0.15, color: C.redSlip },
          { y0: 0.158, y1: 0.178, color: C.redSlip, every: 12, duty: 0.45 },
          { y0: 0.186, y1: 0.194, color: C.redSlip },
        ],
      });
      const STAIN = col("#7c744a");
      turned(
        g,
        [
          [0, 0.008],
          [0.045, 0.004],
          [0.062, 0.004],
          [0.066, 0.012],
          [0.058, 0.022],
          [0.1, 0.07],
          [0.128, 0.118],
          [0.124, 0.134],
          [0.08, 0.18],
          [0.04, 0.215],
          [0.03, 0.24],
          [0.028, 0.3],
          [0.03, 0.33],
          [0.044, 0.342],
          [0.044, 0.356],
          [0.03, 0.36],
        ],
        {
          color: C.paleClay,
          materialType: MAT_EARTH,
          segs: 48,
          rows: 60,
          wobble: 0.014,
          plumMask: 0.2,
          cuts: clay.cuts,
          paint: (v, th, y, r) => {
            // the draught has run from the lip and dried green-brown down the neck and shoulder
            const run = gauss(arc(th, -0.2), 0.14 + (0.36 - y) * 0.45) * smoothstep(0.12, 0.3, y);
            return clay(v, th, y, r).lerp(STAIN, clamp(run * 0.6 * (0.7 + 0.5 * ringNoise(th, 6, y * 30, 3)), 0, 0.7));
          },
        }
      );
      // two pierced lugs on the shoulder, and the cord from one over the cork to the other
      for (const sx of [-1, 1] as const) g.ring([sx * 0.058, 0.207, 0], [0, 0, 1], 0.012, 0.0055, { color: g.tone(C.paleClay, 0.03), bottomColor: C.paleClayDark, materialType: MAT_EARTH, plumMask: 0.2, sides: 6, segs: 12 });
      turned(
        g,
        [
          [0.024, 0.346],
          [0.029, 0.366],
          [0.027, 0.384],
          [0.012, 0.39],
          [0, 0.39],
        ],
        { color: C.cork, bottomColor: toneHex(C.cork, -0.1), materialType: MAT_ORGANIC, segs: 12, rows: 8, wobble: 0.04, plumMask: 0.15 }
      );
      g.cord(
        [
          [-0.06, 0.214, 0],
          [-0.042, 0.3, 0],
          [-0.03, 0.372, 0],
          [-0.012, 0.394, 0],
          [0.012, 0.394, 0],
          [0.03, 0.372, 0],
          [0.042, 0.3, 0],
          [0.06, 0.214, 0],
        ],
        0.0036,
        { color: PAL.hemp, bottomColor: PAL.hempDark, materialType: MAT_HAIR, segs: 30, sides: 5, plumMask: 0.2 }
      );
      tied(g, [0, 0, 0], 0.292, 0.03, 0.2, PAL.hempDark, 0.0038, 0.04);
      // the willow sprig: a red-brown withy and its long narrow leaves, grey beneath
      const twig: V3[] = [
        [-0.012, 0.25, 0.036],
        [-0.03, 0.31, 0.04],
        [-0.062, 0.385, 0.05],
        [-0.105, 0.445, 0.058],
        [-0.15, 0.475, 0.06],
      ];
      g.cord(twig, (t) => lerp(0.0048, 0.0026, t), { color: "#8a5e44", materialType: MAT_ORGANIC, segs: 16, sides: 5, plumMask: 0.15 });
      const tc = new THREE.CatmullRomCurve3(twig.map(v3));
      for (let k = 0; k < 8; k++) {
        const t = 0.18 + k * 0.115;
        const p = tc.getPoint(Math.min(1, t));
        const tn = tc.getTangent(Math.min(1, t));
        const s = k % 2 ? 1 : -1;
        leaf(g, arr(p), [tn.x * 0.55 + s * 0.75, tn.y * 0.55 - 0.1, tn.z * 0.55 + 0.25], [0.1 * s, 0.3, 1], 0.1 - k * 0.006, 0.02, k % 3 ? C.willow : toneHex(C.willow, -0.05), { tip: C.willowPale, curl: -0.25 });
      }
      // two leaves of mint tucked in with it
      for (const s of [-1, 1] as const) leaf(g, [0.012, 0.268, 0.034], [0.5 * s + 0.3, 0.55, 0.5], [0, 0.2, 1], 0.05, 0.03, s > 0 ? ITEM_PAL.leaf : ITEM_PAL.herb, { tip: ITEM_PAL.leafDark, curl: -0.2 });
      // a curl of the bark on the table
      const BARK = col("#7a6248");
      g.patch(
        14,
        6,
        (u, v, out) => {
          const a = lerp(-1.9, 2.6, u);
          const r = 0.02 + 0.004 * u;
          out.set(0.105 + Math.sin(a) * r + v * 0.05, 0.026 - Math.cos(a) * r, 0.135 + v * 0.085 - Math.sin(a) * r * 0.5);
        },
        { color: "#7a6248", materialType: MAT_ORGANIC, thickness: 0.004, innerColor: "#c9ad84", plumMask: 0.2, paint: (u, v) => BARK.clone().lerp(col(PAL.oakDark), 0.6 * vnoise(u * 5, v * 14, 4)) }
      );
    },
  },

  // Rose water in a sprinkler: a ribbed bulb of pale glass with a long neck pinched at its foot, so the
  // scent comes a drop at a time from the funnel mouth; petals steeping in it, a bud and petals beside.
  rose_water_flask: {
    view: { yaw: 0.5, pitch: 0.36 },
    build: (g) => {
      const GLASS = col("#dbe7df");
      const DEEP = col(ITEM_PAL.glass);
      const WATER = col(C.roseWater);
      const PETAL = col(C.roseDeep);
      const bulb = (v: number): number => smoothstep(0.05, 0.16, v) * (1 - smoothstep(0.36, 0.44, v));
      const rib = (v: number, th: number): number => Math.cos(th * 12 + v * 7);
      turned(
        g,
        [
          [0, 0.012],
          [0.04, 0.005],
          [0.07, 0.012],
          [0.102, 0.06],
          [0.108, 0.11],
          [0.09, 0.165],
          [0.05, 0.2],
          [0.024, 0.215],
          [0.017, 0.228],
          [0.021, 0.245],
          [0.02, 0.33],
          [0.021, 0.4],
          [0.03, 0.425],
          [0.052, 0.45],
          [0.056, 0.458],
          [0.05, 0.462],
        ],
        {
          color: "#dbe7df",
          materialType: MAT_GLASS,
          segs: 48,
          rows: 62,
          wobble: 0.006,
          plumMask: 0.4,
          cuts: [0.128, 0.134],
          // blown in a ribbed mould and twisted as it was drawn out
          relief: (v, th) => 0.0045 * bulb(v) * rib(v, th),
          paint: (v, th, y) => {
            const c = y < 0.128 ? GLASS.clone().lerp(WATER, 0.85) : y < 0.134 ? col(C.white) : GLASS.clone();
            // petals turning in the water
            if (y < 0.124) c.lerp(PETAL, 0.8 * smoothstep(0.6, 0.68, ringNoise(th, 3.4, y * 26, 5)) * smoothstep(0.012, 0.03, y));
            c.lerp(DEEP, 0.3 * bulb(v) * Math.max(0, -rib(v, th)) + 0.5 * gauss(y - 0.226, 0.014) + 0.35 * smoothstep(0.44, 0.46, y));
            return c.lerp(col(C.white), 0.35 * bulb(v) * Math.pow(Math.max(0, rib(v, th)), 3) + 0.7 * glint(th, -1.05, y, 0.03, 0.42, 0.12));
          },
        }
      );
      // the inside of the funnel
      turned(
        g,
        [
          [0, 0.424],
          [0.016, 0.427],
          [0.047, 0.452],
          [0.051, 0.461],
        ],
        { color: ITEM_PAL.glassDeep, topColor: ITEM_PAL.glassLight, materialType: MAT_GLASS, segs: 24, rows: 8, wobble: 0, flip: true, plumMask: 0.4 }
      );
      // a thread of deeper glass trailed up the neck, and a collar of it at the pinch
      const trail: V3[] = [];
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * TAU * 5;
        trail.push([Math.sin(a) * 0.0235, 0.252 + (k / 40) * 0.14, Math.cos(a) * 0.0235]);
      }
      g.cord(trail, 0.0036, { color: ITEM_PAL.glassDeep, topColor: ITEM_PAL.glass, materialType: MAT_GLASS, segs: 90, sides: 5, plumMask: 0.4 });
      g.ring([0, 0.228, 0], [0, 1, 0], 0.02, 0.0048, { color: ITEM_PAL.glassDeep, materialType: MAT_GLASS, plumMask: 0.4, sides: 6, segs: 16 });
      g.ring([0, 0.446, 0], [0, 1, 0], 0.05, 0.0038, { color: ITEM_PAL.glassLight, materialType: MAT_GLASS, plumMask: 0.4, sides: 5, segs: 22 });
      // petals fallen at its foot
      for (const [x, z, a, s] of [
        [0.12, 0.1, 0.4, 1],
        [0.15, 0.045, 1.5, 0.85],
        [0.075, 0.14, -0.7, 0.9],
        [0.175, 0.11, 2.6, 0.75],
      ] as const) {
        leaf(g, [x, 0.006, z], [Math.cos(a), 0.12, Math.sin(a)], [0, 1, 0], 0.05 * s, 0.045 * s, g.tone(C.rose, 0.04), { tip: C.roseDeep, curl: 0.3, mat: MAT_SKIN_CLAY, thick: 0.0022 });
      }
      // and a dried bud on its stalk, two leaves still on it
      const stem: V3[] = [
        [-0.2, 0.008, 0.07],
        [-0.15, 0.012, 0.11],
        [-0.1, 0.022, 0.14],
        [-0.065, 0.028, 0.155],
      ];
      g.cord(stem, 0.0042, { color: "#7b7a55", materialType: MAT_ORGANIC, segs: 12, sides: 5, plumMask: 0.15 });
      const bd: V3 = [0.86, 0.14, 0.42];
      turned(
        g,
        [
          [0.008, 0],
          [0.016, 0.006],
          [0.026, 0.022],
          [0.024, 0.042],
          [0.012, 0.06],
          [0, 0.066],
        ],
        {
          color: C.roseDeep,
          materialType: MAT_SKIN_CLAY,
          segs: 15,
          rows: 14,
          wobble: 0.04,
          pos: [-0.065, 0.028, 0.155],
          rot: aimY(bd),
          plumMask: 0.15,
          // the petals wrapped over one another
          relief: (v, th) => 0.0028 * Math.sin(th * 5 + v * 9) * smoothstep(0.15, 0.4, v),
          paint: (v, th) => col(C.roseDeep).lerp(col(C.rose), 0.5 + 0.5 * Math.sin(th * 5 + v * 9)).lerp(col("#7b7a55"), smoothstep(0.2, 0.05, v)),
        }
      );
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        const side = new THREE.Vector3(Math.cos(a) * 0.3 - 0.42 * Math.sin(a) * 0.5, Math.sin(a) * 0.8, Math.cos(a) * -0.6);
        needle(g, new THREE.Vector3(-0.062, 0.0285, 0.156), new THREE.Vector3(bd[0] * 0.75 + side.x * 0.5, bd[1] * 0.75 + Math.abs(side.y) * 0.5, bd[2] * 0.75 + side.z * 0.5).normalize(), 0.03, 0.012, ITEM_PAL.leafDark);
      }
      leaf(g, [-0.14, 0.014, 0.115], [-0.2, 0.25, 0.9], [0, 1, 0], 0.06, 0.034, ITEM_PAL.leaf, { tip: ITEM_PAL.leafDark, curl: -0.25 });
      leaf(g, [-0.155, 0.013, 0.105], [0.55, 0.3, -0.75], [0, 1, 0], 0.052, 0.03, ITEM_PAL.leafDark, { tip: ITEM_PAL.leaf, curl: -0.2 });
    },
  },

  // Aromatics for the censer and the sickroom: tears of myrrh and pale gum heaped in a footed brass
  // dish with a beaded rim, a few hairy spikes of nard laid on them.
  incense_resins: {
    view: { yaw: 0.5, pitch: 0.52 },
    build: (g) => {
      const BR = col(PAL.brass);
      const BR_B = col(PAL.brassBright);
      const BR_D = col(PAL.brassDark);
      const N = 17;
      const beads = (v: number): number => gauss(v - 12.2 / N, 0.022);
      const gadroon = (v: number): number => smoothstep(8.6 / N, 9.6 / N, v) * (1 - smoothstep(10.6 / N, 11.4 / N, v));
      const IN = 13.6 / N;
      turned(
        g,
        [
          [0, 0.004],
          [0.07, 0.004],
          [0.086, 0.008],
          [0.08, 0.018],
          [0.045, 0.035],
          [0.028, 0.06],
          [0.035, 0.075],
          [0.026, 0.088],
          [0.06, 0.1],
          [0.13, 0.125],
          [0.185, 0.16],
          [0.2, 0.168],
          [0.205, 0.176],
          [0.197, 0.182],
          [0.18, 0.176],
          [0.12, 0.14],
          [0.05, 0.122],
          [0, 0.118],
        ],
        {
          color: PAL.brass,
          materialType: MAT_BRONZE,
          segs: 64,
          rows: 51,
          wobble: 0,
          plumMask: 0.2,
          bevelBoost: 1.2,
          // gadroons beaten up under the bowl, a row of beads round the rim
          relief: (v, th) => 0.0045 * gadroon(v) * Math.pow(Math.abs(Math.sin(th * 8)), 0.7) + 0.004 * beads(v) * Math.pow(Math.abs(Math.sin(th * 16)), 1.5),
          paint: (v, th, y) => {
            const g8 = gadroon(v) * Math.pow(Math.abs(Math.sin(th * 8)), 0.7);
            const c = BR.clone()
              .lerp(BR_B, clamp(g8 * 0.7 + beads(v) * Math.pow(Math.abs(Math.sin(th * 16)), 1.5) * 0.8 + 0.3 * ringNoise(th, 2.2, y * 12, 3), 0, 0.85))
              .lerp(BR_D, gadroon(v) * (1 - g8) * 0.7 + 0.5 * gauss(v - 5 / N, 0.05) + 0.3 * ringNoise(th, 3.1, y * 8, 7));
            // resin has melted to the dish where the heap sits
            return v > IN ? c.lerp(col(C.myrrhDark), 0.35 + 0.4 * smoothstep(0.17, 0.13, y)) : c;
          },
          crease: (v, th) => -0.5 * gadroon(v) * (1 - Math.pow(Math.abs(Math.sin(th * 8)), 0.7)),
        }
      );
      // the heap: each tear its own colour, the myrrh red-brown, the gum pale and clouded
      const resin = (c: V3, r: V3, color: string, seed: number): void => {
        const tone = g.tone(color, 0.04);
        const BASE = col(tone);
        const GLOW = col(toneHex(tone, 0.12, 0.01));
        const CRUST = col(toneHex(tone, -0.1));
        orb(g, c, r, {
          color: tone,
          materialType: MAT_GLASS,
          nu: 12,
          nv: 8,
          plumMask: 0.25,
          bump: (th, ph) => 0.3 * (ringNoise(th, 1.7, ph * 3.4, seed) - 0.5) + 0.1 * Math.sin(th * 2 + seed),
          // light comes through the top of a tear; its skin is dusty and dark where it was handled
          paint: (th, ph) => BASE.clone().lerp(GLOW, smoothstep(0.45, 0.95, ph) * 0.8).lerp(CRUST, 0.7 * smoothstep(0.5, 0.8, ringNoise(th, 3, ph * 6, seed + 3))),
        });
      };
      const kinds = [C.myrrh, C.myrrhLight, C.gum, C.myrrhDark, C.myrrh, C.gumLight, C.myrrhLight];
      let k = 0;
      for (const [count, rho, y, size] of [
        [9, 0.088, 0.168, 0.036],
        [6, 0.048, 0.196, 0.036],
        [2, 0.016, 0.228, 0.034],
      ] as const) {
        for (let i = 0; i < count; i++, k++) {
          const a = (i / count) * TAU + k * 0.37;
          const rr = rho * (0.85 + 0.3 * g.rnd());
          const s = size * (0.8 + 0.4 * g.rnd());
          resin([Math.sin(a) * rr, y + (g.rnd() - 0.5) * 0.008, Math.cos(a) * rr], [s, s * (0.7 + 0.25 * g.rnd()), s * (0.8 + 0.3 * g.rnd())], kinds[k % kinds.length], k + 1);
        }
      }
      // a tear that fell beside the foot
      resin([0.165, 0.02, 0.15], [0.028, 0.02, 0.024], C.myrrh, 31);
      resin([0.118, 0.014, 0.2], [0.018, 0.014, 0.016], C.gum, 32);
      // spikenard: the dried root-spikes, each a dark spindle in its own coat of hair
      for (const [a, rho, y, yaw] of [
        [-0.75, 0.118, 0.186, 0.5],
        [-0.35, 0.128, 0.181, 1.3],
        [-1.15, 0.134, 0.183, -0.2],
      ] as const) {
        const c: V3 = [Math.sin(a) * rho, y, Math.cos(a) * rho];
        const dx = Math.cos(yaw);
        const dz = -Math.sin(yaw);
        g.blob(c, [0.036, 0.011, 0.012], { color: g.tone(C.nard, 0.04), topColor: C.nardHair, materialType: MAT_HAIR, plumMask: 0.2, segs: 8, rot: [0, yaw, 0.12] });
        for (let i = 0; i < 9; i++) {
          const t = lerp(-0.8, 0.9, i / 8);
          const side = i % 2 ? 1 : -1;
          g.cord(
            [
              [c[0] + dx * t * 0.03, y + 0.004, c[2] + dz * t * 0.03],
              [c[0] + dx * (t * 0.03 + 0.014) - dz * side * 0.012, y + 0.014, c[2] + dz * (t * 0.03 + 0.014) + dx * side * 0.012],
              [c[0] + dx * (t * 0.03 + 0.034) - dz * side * 0.018, y + 0.012 + 0.006 * (i % 3), c[2] + dz * (t * 0.03 + 0.034) + dx * side * 0.018],
            ],
            (u) => lerp(0.0028, 0.0012, u),
            { color: g.tone(C.nardHair, 0.05), materialType: MAT_HAIR, segs: 4, sides: 3, plumMask: 0.15 }
          );
        }
      }
    },
  },
};
