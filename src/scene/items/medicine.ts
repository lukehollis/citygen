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
  mixHex,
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
  saffron: "#86392a",
  saffronDark: "#732419",
  saffronBright: "#964332",
  saffronTip: "#b58a4a",
  goldHide: "#7a6545",
  goldHideDark: "#51412b",
  goldHideLight: "#978061",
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
  myrrh: "#69402e",
  myrrhDark: "#4d2e22",
  myrrhLight: "#7d5238",
  gum: "#d8cc9c",
  gumLight: "#e8e0be",
  nard: "#5e4832",
  nardHair: "#84704c",
  soot: "#352c26",
} as const;

/** signed angle from `c` round to `th`, in -PI..PI */
// dulled for the graded studio: brimstone and wax came out lemon
const SULF_HEX = "#8f8456";
const BEES_HEX = "#c3a76f";
// the bronze recipe the writing items use: umber body, ochre where rubbed, sage where damp sits
const BRZ_UMBER = mixHex(PAL.bronze, PAL.bronzeDark, 0.7);
const BRZ_OCHRE = mixHex(PAL.bronze, PAL.bronzeBright, 0.12);
const BRZ_SHADE = toneHex(PAL.bronzeDark, -0.1);
const BRZ_SAGE = "#8aa998";
const arc = (th: number, c: number): number => Math.atan2(Math.sin(th - c), Math.cos(th - c));
const gauss = (x: number, w: number): number => Math.exp(-(x * x) / (w * w));
const v3 = (p: readonly number[]): THREE.Vector3 => new THREE.Vector3(p[0], p[1], p[2]);
const arr = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

/** The window's light down the side of a glass vessel, as a glass-painter puts it in. */
function glint(th: number, at: number, y: number, y0: number, y1: number, width = 0.15): number {
  return gauss(arc(th, at), width) * smoothstep(y0, y0 + 0.03, y) * (1 - smoothstep(y1 - 0.03, y1, y));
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
  const SHADE = col(toneHex(color, -0.15));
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
      // the weave runs in soft bars along the strip, and the turns buried in the roll are in shade
      paint: (t) => BASE.clone().lerp(SHADE, clamp(0.4 + 0.45 * Math.sin(t * 190) * vnoise(t * 40, 1, 3) + 0.3 * (1 - smoothstep(0, 0.5, t)), 0, 1)),
    }
  );
  // the cut edge of every layer, seen on the roll's ends: a darker line between one turn and the next
  const EDGE = toneHex(color, -0.38);
  for (const side of [-1, 1]) {
    const line: V3[] = [];
    for (let k = per; k <= turns * per; k++) {
      const phi = (k / per) * TAU;
      const r = core + (pitch * phi) / TAU - thick * 0.5;
      const a = phi + Math.PI;
      const w = side * (width / 2 + 0.0004);
      line.push([
        c[0] + (E1.x * Math.cos(a) + E2.x * Math.sin(a)) * r + A.x * w,
        c[1] + (E1.y * Math.cos(a) + E2.y * Math.sin(a)) * r + A.y * w,
        c[2] + (E1.z * Math.cos(a) + E2.z * Math.sin(a)) * r + A.z * w,
      ]);
    }
    g.cord(line, 0.0015, { color: EDGE, materialType: MAT_TEXTILE, segs: line.length * 2, sides: 4, plumMask: 0.2, creaseSunMask: -0.4 });
  }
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
  const hex = toneHex(BEES_HEX, (seed % 3) * 0.02 - 0.03, 0, -0.06);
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
      paint: (_v, th, y) => WAX.clone().lerp(DEEP, 0.35 * ringNoise(th, 2, y * 30, seed) + 0.4 * gauss(y - 0.02, 0.004) + 0.5 * smoothstep(0.034, 0.05, y)).lerp(BLOOM, 0.5 * smoothstep(0.5, 0.85, ringNoise(th, 3.1, y * 22, seed + 4))),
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
      out.set(x, 0.0475 + 0.0065 * wall(x, z) - 0.004 * smoothstep(0.136, 0.147, r), z);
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
        return WAX.clone().lerp(DEEP, (1 - w) * 0.55).lerp(BLOOM, w * 0.3);
      },
      crease: (u, v) => {
        const th = u * TAU;
        return -0.45 * (1 - wall(Math.sin(th) * v * 0.147, Math.cos(th) * v * 0.147));
      },
      bevel: (u, v) => {
        const th = u * TAU;
        return 0.15 + 0.6 * wall(Math.sin(th) * v * 0.147, Math.cos(th) * v * 0.147);
      },
    }
  );
}

/** The strigil's bronze: a dark oxidised umber on the back, rubbed warm in the channel, bright at the lips. */
// (the studio's light and grade lift bronze toward ochre: these are judged on the sheet, not the hex)
const STRIGIL = {
  back: "#37312c",
  backDark: "#272320",
  verd: "#5d766a",
  rub: "#544638",
  lip: "#a08a64",
  grime: "#2b2521",
} as const;

/**
 * A gutter swept along a spine: the strigil's blade. The section is a closed loop (the convex back from
 * one lip to the other, a rounded lip, the hollow channel back again, the other lip), so the blade is a
 * solid you can see from every side, and each vertex knows whether it is back, lip or channel.
 * `frame(t)` gives the centre, the width axis `w` and the axis `o` the channel opens toward; `hw` is the
 * half width, `depth` how deep the channel is, `th` the metal's thickness, all in metres at t.
 */
function gutter(
  g: GearSculptor,
  nv: number,
  frame: (t: number) => { c: THREE.Vector3; w: THREE.Vector3; o: THREE.Vector3; hw: number; depth: number; th: number },
  spec: {
    paint: (kind: "back" | "lip" | "channel", x: number, t: number, p: THREE.Vector3) => THREE.Color;
    crease: (kind: "back" | "lip" | "channel", x: number, t: number) => number;
  }
): void {
  const NB = 10;
  // section points: [x across (-1..1 of the outer half width), o (metres along o), kind]
  type Sec = { x: number; kind: "back" | "lip" | "channel"; outer: boolean; bead: boolean };
  const sec: Sec[] = [];
  // points crowd toward the lips (where the section turns fastest), so the rubbed bright edge stays a
  // narrow line and does not bleed across the back's shoulder
  const across = (i: number): number => -Math.cos((Math.PI * i) / NB);
  for (let i = 0; i <= NB; i++) sec.push({ x: across(i), kind: "back", outer: true, bead: false });
  sec.push({ x: 1, kind: "lip", outer: false, bead: true });
  for (let i = 0; i <= NB; i++) sec.push({ x: -across(i), kind: i === 0 || i === NB ? "lip" : "channel", outer: false, bead: false });
  sec.push({ x: -1, kind: "lip", outer: false, bead: true });
  const nu = sec.length;
  const at = (u: number): Sec => sec[Math.round(u * nu) % nu];
  const place = (s: Sec, t: number, out: THREE.Vector3): THREE.Vector3 => {
    const f = frame(t);
    const prof = (x: number): number => Math.pow(Math.max(0, 1 - x * x), 0.8);
    let w: number;
    let o: number;
    if (s.bead) {
      w = Math.sign(s.x) * (f.hw + f.th * 0.5);
      o = f.th * 0.4;
    } else if (s.outer) {
      w = s.x * (f.hw + f.th);
      o = -(f.depth + f.th) * prof(s.x);
    } else {
      w = s.x * f.hw;
      o = -f.depth * prof(s.x);
    }
    return out.copy(f.c).addScaledVector(f.w, w).addScaledVector(f.o, o);
  };
  g.patch(nu, nv, (u, v, out) => void place(at(u), v, out), {
    color: STRIGIL.back,
    materialType: MAT_BRONZE,
    closeU: true,
    flip: true,
    plumMask: 0.15,
    paint: (u, v, p) => {
      const s = at(u);
      return spec.paint(s.kind, s.x, v, p);
    },
    crease: (u, v) => {
      const s = at(u);
      return spec.crease(s.kind, s.x, v);
    },
    bevel: (u) => {
      const s = at(u);
      return s.kind === "lip" ? (s.bead ? 1.0 : 0.6) : s.kind === "channel" ? 0.1 : 0.05;
    },
  });
}

export const ITEMS: ItemSet = {
  // The bather's kit: a bronze strigil, its long channelled blade hooked round from a looped handle,
  // lying on its side as it falls on a bench, and the sea-green glass oil flask tied to it by a thong
  // run through the handle's loop.
  bronze_strigil: {
    view: { yaw: 0.2, pitch: 0.62 },
    build: (g) => {
      const BACK = col(STRIGIL.back);
      const BACK_D = col(STRIGIL.backDark);
      const VERD = col(STRIGIL.verd);
      const RUB = col(STRIGIL.rub);
      const LIP = col(STRIGIL.lip);
      const GRIME = col(STRIGIL.grime);
      const OX = -0.01;
      const OZ = -0.11;
      // --- the blade (ligula). Its spine in plan leaves the handle heading -X and turns round toward +Z
      // through 125 degrees, the bend tightest a little past the middle; the channel opens toward the
      // inside of the bend. Lying on a bench it rolls onto its back until the channel looks half up.
      const L = 0.31;
      const SWEEP = 2.18;
      const N = 64;
      const spinePts: THREE.Vector3[] = [new THREE.Vector3(OX, 0, OZ)];
      {
        const ks: number[] = [];
        let ksum = 0;
        for (let i = 0; i < N; i++) {
          const k = 0.3 + Math.pow(Math.sin(Math.PI * Math.min(1, ((i + 0.5) / N) * 1.1)), 1.2);
          ks.push(k);
          ksum += k;
        }
        let x = OX;
        let z = OZ;
        let phi = Math.PI;
        for (let i = 0; i < N; i++) {
          phi -= (ks[i] / ksum) * SWEEP;
          x += Math.cos(phi) * (L / N);
          z += Math.sin(phi) * (L / N);
          spinePts.push(new THREE.Vector3(x, 0, z));
        }
      }
      const spine = new THREE.CatmullRomCurve3(spinePts, false, "centripetal");
      const HW = 0.025;
      const HW0 = 0.0085;
      const D0 = 0.013;
      const TH = 0.0042;
      const TILT = 0.48;
      const halfW = (t: number): number => {
        const grow = lerp(HW0, HW * (1 - 0.1 * t), smoothstep(0, 0.28, t));
        return t > 0.86 ? grow * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.86) / 0.14, 2))) : grow;
      };
      const Y = new THREE.Vector3(0, 1, 0);
      const frame = (t: number): { c: THREE.Vector3; w: THREE.Vector3; o: THREE.Vector3; hw: number; depth: number; th: number } => {
        const c = spine.getPointAt(clamp(t, 0, 1));
        const T = spine.getTangentAt(clamp(t, 0, 1));
        const k = new THREE.Vector3(T.z, 0, -T.x).normalize();
        const a = TILT * smoothstep(0.02, 0.22, t);
        const o = k.clone().multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a));
        const w = Y.clone().multiplyScalar(Math.cos(a)).addScaledVector(k, -Math.sin(a));
        const hw = halfW(t);
        const depth = D0 * (hw / HW) * (0.55 + 0.45 * smoothstep(0, 0.3, t));
        const th = TH * Math.min(1, hw / (0.35 * HW));
        // it rests on the bench: the lowest point of the section touches y = 0
        let lowest = 0;
        for (let i = 0; i <= 20; i++) {
          const x = -1 + i / 10;
          lowest = Math.min(lowest, w.y * x * (hw + th) - o.y * (depth + th) * Math.pow(Math.max(0, 1 - x * x), 0.8));
        }
        // (the root stands a little proud, so its collar clears the bench)
        c.y = -lowest + 0.0004 + 0.0025 * (1 - smoothstep(0, 0.12, t));
        return { c, w, o, hw, depth, th };
      };
      // the patina: dark umber bronze, and green crust in islands with a crisp, darker rim, more of it
      // where the bronze lay damp (`damp` 0..1)
      const patina = (p: THREE.Vector3, damp: number): THREE.Color => {
        const c = BACK.clone().lerp(BACK_D, 0.2 + 0.5 * vnoise(p.x * 22, p.z * 22 + p.y * 9, 4));
        // (broad islands with a soft-edged rim: finer noise than the mesh carries stair-steps the edge)
        const n = vnoise(p.x * 26 + 3, p.z * 26 + p.y * 40, 9) * 0.86 + vnoise(p.x * 55, p.z * 55 + p.y * 45, 2) * 0.14;
        const edge = 0.62 - 0.2 * damp;
        c.lerp(BACK_D, 0.55 * smoothstep(edge - 0.08, edge - 0.01, n));
        return c.lerp(VERD, smoothstep(edge - 0.02, edge + 0.05, n) * (0.8 + 0.2 * vnoise(p.x * 60, p.z * 60, 6)));
      };
      gutter(g, 60, frame, {
        paint: (kind, x, t, p) => {
          // the back: damp toward the root and along the low lip that touches the bench
          if (kind === "back") return patina(p, 0.55 * (1 - smoothstep(0.1, 0.45, t)) + 0.5 * smoothstep(0.2, -0.9, x));
          if (kind === "lip") return LIP.clone().lerp(RUB, 0.4 * vnoise(t * 40, x, 3));
          // the channel: patinated like the back but kept warmer by skin and oil, rubbed toward the lips,
          // the scrapings gathered dark down its middle in streaks
          const c = patina(p, 0.05).lerp(RUB, 0.45).lerp(LIP, 0.3 * smoothstep(0.6, 0.97, Math.abs(x)));
          const streak = smoothstep(0.6, 0.1, Math.abs(x)) * (0.4 + 0.45 * vnoise(t * 26, 1.5, 5));
          return c.lerp(GRIME, streak * smoothstep(0.06, 0.22, t) * 0.85);
        },
        // a patina is matte: the back is rougher (and holds a little green) where it is not rubbed
        crease: (kind, x) => (kind === "channel" ? -0.15 * smoothstep(0.6, 0.1, Math.abs(x)) : kind === "back" ? -0.3 * smoothstep(0.95, 0.6, Math.abs(x)) : 0),
      });
      // --- the root: a moulded collar where the handle's strip is soldered to the blade, and a palmette
      // chased on the back of the blade
      const RY = frame(0).c.y;
      for (const [t, w, h, d] of [
        [0.0, 0.011, 0.03, 0.019],
        [0.05, 0.006, 0.026, 0.015],
      ] as const) {
        const f = frame(t);
        g.box(w, h, d, 0.003, { color: g.tone(STRIGIL.back, 0.03), topColor: STRIGIL.rub, bottomColor: STRIGIL.backDark, materialType: MAT_BRONZE, pos: [f.c.x, Math.max(f.c.y, h / 2 + 0.0002), f.c.z - 0.0015], plumMask: 0.15, bevelBoost: 1.2 });
      }
      leaf(g, [OX - 0.022, RY, OZ - 0.0058], [-1, 0, 0.06], [0, 0, 1], 0.05, 0.02, STRIGIL.rub, { tip: STRIGIL.back, curl: 0.12, mat: MAT_BRONZE, thick: 0.0016 });
      // --- the handle (capulus): the strip runs out from the blade, bends round and runs back, a loop the
      // fingers go through. Its far end rides up on the thong.
      const G = 0.023;
      const LH = 0.165;
      const CX = OX + LH - G;
      const lift = (x: number): number => 0.006 * smoothstep(OX + 0.09, OX + LH, x);
      const SW = 2 * (HW0 + TH);
      const HTH = 0.0042;
      const hp: THREE.Vector3[] = [];
      const run = (x: number, side: number): number => side * lerp(0.004, G, smoothstep(OX + 0.004, OX + 0.034, x));
      const hy = (x: number): number => SW / 2 + 0.0003 + lift(x);
      for (const x of [0.004, 0.018, 0.034, 0.07, 0.11]) hp.push(new THREE.Vector3(OX + x, hy(OX + x), OZ + run(OX + x, -1)));
      for (let i = 0; i <= 8; i++) {
        const th = -Math.PI / 2 + (i / 8) * Math.PI;
        const x = CX + G * Math.cos(th);
        hp.push(new THREE.Vector3(x, hy(x), OZ + G * Math.sin(th)));
      }
      for (const x of [0.11, 0.07, 0.034, 0.018, 0.004]) hp.push(new THREE.Vector3(OX + x, hy(OX + x), OZ + run(OX + x, 1)));
      const handle = new THREE.CatmullRomCurve3(hp, false, "centripetal");
      // the strip in section is the blade's own section with no hollow: a flat bar with rounded edges,
      // its outer face patinated, its inner face and both edges rubbed by the fingers
      gutter(
        g,
        56,
        (t) => {
          const T = handle.getTangentAt(t);
          return { c: handle.getPointAt(t), w: Y.clone(), o: new THREE.Vector3().crossVectors(T, Y).normalize(), hw: SW / 2 - HTH, depth: 0.0006, th: HTH };
        },
        {
          paint: (kind, _x, t, p) => {
            const grip = Math.pow(Math.sin(Math.PI * t), 0.5);
            if (kind === "back") return patina(p, 0.35 + 0.5 * (1 - smoothstep(0.03, 0.12, Math.min(t, 1 - t)))).lerp(RUB, 0.12 * grip * smoothstep(0.45, 0.7, vnoise(t * 30, 2, 8)));
            if (kind === "lip") return LIP.clone().lerp(RUB, 0.55 + 0.3 * (1 - grip));
            return patina(p, 0.2).lerp(RUB, 0.35 * grip);
          },
          crease: (kind) => (kind === "back" ? -0.28 : kind === "channel" ? -0.15 : 0),
        }
      );
      for (const s of [-1, 1] as const) g.rivet([OX + 0.024, hy(OX + 0.024), OZ + s * (run(OX + 0.024, 1) + HTH)], [0, 0, s], 0.0042, { color: STRIGIL.lip, materialType: MAT_BRONZE, plumMask: 0.1 });

      // --- the oil flask (aryballos): a globe of sea-green blown glass, a short neck, the rim folded out
      // flat, two loop handles from shoulder to rim; turned so one handle faces the strigil
      const FX = 0.085;
      const FZ = 0.075;
      const FYAW = 0.55;
      const FS = 0.8;
      const fpt = (x: number, y: number, z: number): V3 => [FX + (Math.cos(FYAW) * x + Math.sin(FYAW) * z) * FS, y * FS, FZ + (-Math.sin(FYAW) * x + Math.cos(FYAW) * z) * FS];
      const GL = col("#4e7f72");
      const GD = col(ITEM_PAL.glassDeep);
      const GLL = col(ITEM_PAL.glassLight);
      const OIL = col("#66724c");
      const WEATHER = col("#c3cdbe");
      turned(
        g,
        [
          [0, 0.004],
          [0.02, 0.002],
          [0.04, 0.01],
          [0.054, 0.03],
          [0.058, 0.052],
          [0.054, 0.074],
          [0.042, 0.091],
          [0.024, 0.101],
          [0.015, 0.106],
          [0.0135, 0.118],
          [0.016, 0.123],
          [0.032, 0.126],
          [0.034, 0.13],
          [0.029, 0.133],
          [0.011, 0.131],
          [0, 0.127],
        ],
        {
          color: "#4e7f72",
          materialType: MAT_GLASS,
          segs: 24,
          rows: 40,
          wobble: 0.01,
          pos: [FX, 0, FZ],
          rot: [0, FYAW, 0],
          scale: [FS, FS, FS],
          plumMask: 0.3,
          paint: (_v, th, y, r) => {
            const c = GL.clone();
            // the oil seen through the wall darkens the lower belly
            c.lerp(OIL, 0.3 * (1 - smoothstep(0.03, 0.06, y)));
            // glass thick and dark at the foot and in the neck
            c.lerp(GD, 0.5 * smoothstep(0.02, 0, y) + 0.45 * smoothstep(0.09, 0.105, y) * (1 - smoothstep(0.12, 0.124, y)));
            // the window's light down one side, and the fire-polished rim
            c.lerp(GLL, glint(th, -0.9, y, 0.03, 0.09, 0.09) * 0.55 + 0.4 * smoothstep(0.124, 0.13, y) * smoothstep(0.012, 0.02, r));
            // the burial's weathering: whitish iridescent flakes
            c.lerp(WEATHER, 0.3 * smoothstep(0.8, 0.83, ringNoise(th, 6, y * 50, 6)) * (1 - smoothstep(0.1, 0.12, y)));
            // the mouth, dark down into the neck
            return c.lerp(col("#2c3530"), smoothstep(0.016, 0.008, r) * smoothstep(0.124, 0.129, y));
          },
        }
      );
      for (const s of [-1, 1] as const) {
        g.cord(
          [fpt(s * 0.047, 0.087, 0), fpt(s * 0.064, 0.1, 0), fpt(s * 0.06, 0.117, 0), fpt(s * 0.034, 0.1235, 0)],
          (t) => (0.0068 - 0.0018 * t + 0.0015 * Math.exp(-t * 12)) * FS,
          { color: ITEM_PAL.glassDeep, topColor: ITEM_PAL.glass, materialType: MAT_GLASS, segs: 12, sides: 6, plumMask: 0.3 }
        );
      }
      // --- the thong: a loop of dark leather through the near handle and the strigil's handle, knotted
      const E = fpt(0.059, 0.106, 0);
      const K = fpt(0.075, 0.088, 0.01);
      const xEnd = CX + G;
      g.cord(
        [
          K,
          [E[0], E[1] + 0.008, E[2]],
          fpt(0.05, 0.11, -0.004),
          fpt(0.062, 0.096, -0.012),
          [K[0] + 0.02, 0.05, K[2] - 0.02],
          [K[0] + 0.024, 0.016, K[2] - 0.04],
          [xEnd + 0.016, 0.0045, OZ + 0.035],
          [xEnd + 0.01, 0.0036, OZ + 0.006],
          [xEnd - 0.006, 0.0034, OZ - 0.002],
          [xEnd - 0.02, 0.0045, OZ + 0.002],
          [CX - 0.012, 0.034, OZ + G + 0.002],
          [CX - 0.02, 0.0065, OZ + G + 0.018],
          [lerp(CX - 0.02, K[0] - 0.01, 0.5), 0.0045, lerp(OZ + G + 0.018, K[2] - 0.03, 0.5)],
          [K[0] - 0.01, 0.0045, K[2] - 0.03],
          [K[0] - 0.007, 0.018, K[2] - 0.014],
          [K[0] - 0.004, 0.05, K[2] - 0.004],
          K,
        ],
        0.0028,
        { color: PAL.leatherDark, topColor: PAL.leather, materialType: MAT_LEATHER, segs: 60, sides: 5, plumMask: 0.2 }
      );
      g.blob(K, [0.0065, 0.0055, 0.0065], { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.2, segs: 7 });
      for (const s of [-1, 1] as const) {
        g.cord([K, [K[0] + 0.008 + s * 0.003, K[1] - 0.012, K[2] + s * 0.006], [K[0] + 0.011 + s * 0.005, K[1] - 0.024, K[2] + s * 0.009]], (t) => lerp(0.0026, 0.0018, t), { color: g.tone(PAL.leatherDark, 0.04), materialType: MAT_LEATHER, segs: 6, sides: 4, plumMask: 0.2 });
      }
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
      // (warm off-white, never chalk: the studio lifts pale cloth)
      clothRoll(g, AC, [0, 1, 0], 0.066, 0.146, 5, "#d8ccb3");
      // a tie of twine round the top of the roll, knotted, its ends hanging
      const TIE = "#857256";
      const ty = AC[1] + 0.056;
      const tr = 0.0685;
      const tie: V3[] = [];
      for (let k = 0; k <= 24; k++) {
        const a = (k / 24) * TAU + 1.2;
        tie.push([AC[0] + Math.cos(a) * tr, ty + 0.0015 * Math.sin(a * 3), AC[2] + Math.sin(a) * tr]);
      }
      g.cord(tie, 0.0024, { color: TIE, materialType: MAT_HAIR, segs: 60, sides: 5, plumMask: 0.2 });
      const kn: V3 = [AC[0] + Math.cos(1.2) * (tr + 0.003), ty, AC[2] + Math.sin(1.2) * (tr + 0.003)];
      g.blob(kn, [0.0055, 0.0045, 0.0055], { color: toneHex(TIE, -0.05), materialType: MAT_HAIR, plumMask: 0.2, segs: 6 });
      for (const [dx, dz, dy] of [
        [0.012, 0.004, -0.03],
        [-0.004, 0.012, -0.038],
      ] as const) {
        g.cord([kn, [kn[0] + dx * 0.6, kn[1] - 0.008, kn[2] + dz * 0.6 + 0.004], [kn[0] + dx, kn[1] + dy, kn[2] + dz + 0.006]], 0.0018, { color: TIE, materialType: MAT_HAIR, segs: 8, sides: 4, plumMask: 0.2 });
      }
      // the one unrolling: its strip runs out in a soft wave and ends frayed
      const BC: V3 = [0.07, 0.065, -0.03];
      const BA: V3 = [-0.64, 0, 0.77];
      const run = (s: number, y: number, side = 0): V3 => [BC[0] + 0.77 * s + BA[0] * side, y, BC[2] + 0.64 * s + BA[2] * side];
      clothRoll(g, BC, BA, 0.062, 0.13, 5, "#cbbd9f", [run(0.05, 0.012), run(0.09, 0.022), run(0.125, 0.034, 0.004), run(0.16, 0.017, 0.008), run(0.195, 0.012, 0.01), run(0.225, 0.016, 0.01), run(0.27, 0.024, 0.0), run(0.31, 0.014, -0.012), run(0.35, 0.012, -0.006)]);
      for (let k = 0; k < 6; k++) {
        const side = lerp(-0.055, 0.055, k / 5) + 0.01;
        g.cord([run(0.35, 0.011, side - 0.012), run(0.366, 0.008 + 0.004 * (k % 2), side - 0.008), run(0.378 + 0.008 * g.rnd(), 0.005, side - 0.015 + 0.01 * g.rnd())], 0.0022, { color: PAL.linenShade, materialType: MAT_HAIR, sides: 3, segs: 4, plumMask: 0.15 });
      }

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
          segs: 42,
          rows: 34,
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
          segs: 24,
          rows: 26,
          wobble: 0.012,
          pos: [0.066, 0.094, 0.1],
          rot: aimY(ld),
          plumMask: 0.2,
          paint: (v, th, y, r) => (v < 0.36 ? clay(v, th, y, r) : GL.clone().lerp(GL_D, 0.6 * ringNoise(th, 2.5, y * 30, 6) + 0.4 * smoothstep(0.05, 0.03, r)).lerp(GL_B, 0.6 * smoothstep(0.1, 0.104, r) + 0.5 * smoothstep(0.85, 0.95, v))),
        }
      );

      // two poppy heads on their stalks, laid across each other in front
      poppyHead(g, [-0.14, 0.046, 0.12], [0.75, 0, 0.66], 0.043, 3);
      g.cord(
        [
          [-0.14, 0.046, 0.12],
          [-0.175, 0.03, 0.09],
          [-0.2, 0.012, 0.04],
        ],
        (t) => lerp(0.007, 0.0055, t),
        { color: C.straw, bottomColor: C.podDark, materialType: MAT_ORGANIC, segs: 8, sides: 5, plumMask: 0.15 }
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
      const pleat = (v: number): number => 0.26 * gauss(v - NECK, 0.22) + 0.2 * smoothstep(NECK, 1, v) + 0.035 * Math.sin(v * 9) + 0.16 * (1 - smoothstep(0, 0.22, v));
      const FOLDS = 7;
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
      // two side seams, as a bag cut from one hide has: the one uppermost and the one on its back
      for (const [off, tag] of [[0, 0], [0.5, 1]] as const) {
        const seam: V3[] = [];
        for (let k = 0; k <= 12; k++) {
          skin(uTop + off, lerp(0.06, 0.74, k / 12), S);
          seam.push([S.x, S.y + 0.003, S.z]);
        }
        g.cord(seam, 0.0055, { color: g.tone(C.goldHideDark, 0.03), topColor: C.goldHide, materialType: MAT_LEATHER, segs: 30, sides: 5, plumMask: 0.25 });
        for (let k = 0; k < 11; k++) {
          const v = lerp(0.1, 0.7, k / 10);
          skin(uTop + off - 0.012, v, S);
          skin(uTop + off + 0.012, v, S2);
          g.rod([S.x, S.y + 0.005, S.z], [S2.x, S2.y + 0.005, S2.z], 0.0026, 0.0026, { color: tag ? PAL.bone : PAL.boneBright, materialType: MAT_HAIR, plumMask: 0.1, sides: 4 });
        }
      }
      // gathered at the bottom too: the round of hide puckered into a star of folds round a tied knot,
      // seen from behind
      for (let k = 0; k < FOLDS; k++) {
        const pts: V3[] = [];
        for (let j = 0; j <= 6; j++) {
          skin((k + 0.5) / FOLDS, lerp(0.015, 0.3, j / 6), S);
          pts.push([S.x, S.y + 0.002, S.z]);
        }
        g.cord(pts, (t) => lerp(0.0016, 0.0042, t), { color: g.tone(C.goldHideDark, 0.04), materialType: MAT_LEATHER, segs: 12, sides: 4, plumMask: 0.25 });
      }
      skin(0, 0.0, S);
      g.ring([S.x, Math.max(S.y, 0.02), S.z], arr(axis), 0.02, 0.0045, { color: PAL.leatherDark, topColor: PAL.leather, materialType: MAT_LEATHER, plumMask: 0.25, sides: 6, segs: 14 });
      g.blob([S.x - axis.x * 0.008, Math.max(S.y, 0.02), S.z - axis.z * 0.008], [0.011, 0.01, 0.011], { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.25, segs: 7 });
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
      for (let k = 0; k < 52; k++) {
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
            const w = y + 0.014 * Math.sin(th * 2 + 0.7) + 0.05 * (ringNoise(th, 1.5, y * 6, 4) - 0.5) + 0.012 * Math.sin(th * 3 + y * 20);
            const a = 0.5 + 0.5 * Math.sin(w * 58);
            const b = 0.5 + 0.5 * Math.sin(w * 101 + 1.3);
            const c = ALA.clone().lerp(HONEY, smoothstep(0.2, 0.9, a) * 0.42).lerp(WHITE, smoothstep(0.6, 1, 1 - a) * 0.3).lerp(VEIN, smoothstep(0.82, 0.98, b) * 0.2);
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
      // a sea sponge: a great many small pores, and a few chimney-like oscula on its crown
      for (let k = 0; k < 90; k++) holes.push({ d: dirOf(g.rnd() * TAU, 0.15 + 0.8 * g.rnd()), rad: 0.055 + 0.05 * g.rnd(), depth: 0.05 + 0.06 * g.rnd() });
      for (let k = 0; k < 4; k++) holes.push({ d: dirOf(k * 1.7 + 0.4, 0.12 + 0.09 * g.rnd()), rad: 0.15, depth: 0.34 });
      const pit = (list: typeof holes, d: V3): number => {
        let m = 0;
        for (const h of list) {
          const dist = Math.hypot(d[0] - h.d[0], d[1] - h.d[1], d[2] - h.d[2]);
          m = Math.max(m, h.depth * (1 - smoothstep(h.rad * 0.5, h.rad, dist)));
        }
        return m;
      };
      const SPH = "#a28050";
      const SP = col(SPH);
      const SP_L = col(toneHex(SPH, 0.07, 0, -0.04));
      const SP_D = col("#4f3b24");
      orb(g, [-0.06, 0.122, -0.03], [0.17, 0.13, 0.15], {
        color: SPH,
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
            .lerp(SP_D, clamp(m * 5, 0, 0.95));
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
      for (let k = 0; k < 60; k++) pits.push({ d: dirOf(g.rnd() * TAU, 0.2 + 0.78 * g.rnd()), rad: 0.07 + 0.07 * g.rnd(), depth: 0.05 + 0.06 * g.rnd() });
      const flat: V3 = [-0.25, 0.86, 0.44];
      const worn = (d: V3): number => smoothstep(0.72, 0.9, d[0] * flat[0] + d[1] * flat[1] + d[2] * flat[2]);
      const PU = col("#c4bfb6");
      const PU_L = col("#dcd8d0");
      const PU_D = col("#6c6862");
      orb(g, [0.2, 0.09, 0.14], [0.15, 0.1, 0.12], {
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
    },
  },

  // The physician's cupping vessels: bells of hammered bronze, warmed over a flame and set on the skin
  // to draw. One stands on its mouth, a smaller lies on its side, black inside from the burning lint.
  cupping_vessel: {
    view: { yaw: 0.5, pitch: 0.4 },
    build: (g) => {
      // a cucurbitula: smooth bell of bronze, thick rolled rim, a ring on its crown. Umber in the shade,
      // ochre-brown in the light, green where the damp sits in the hollows.
      const UMBER = col(BRZ_SHADE);
      const OCHRE = col(BRZ_UMBER);
      const LIGHT = col(BRZ_OCHRE);
      const VERD = col(BRZ_SAGE);
      const SOOT = col(C.soot);
      const cup = (k: number, pos: V3, rot: V3 | undefined, axis: V3, seed: number): void => {
        turned(
          g,
          (
            [
              [0.086, 0.002],
              [0.094, 0.012],
              [0.108, 0.05],
              [0.12, 0.1],
              [0.115, 0.15],
              [0.09, 0.2],
              [0.05, 0.23],
              [0.017, 0.245],
              [0, 0.248],
            ] as const
          ).map(([r, y]) => [r * k, y * k] as const),
          {
            color: BRZ_UMBER,
            materialType: MAT_BRONZE,
            segs: 40,
            rows: 30,
            wobble: 0.003,
            thickness: 0.007 * k,
            innerColor: C.soot,
            pos,
            rot,
            plumMask: 0.2,
            bevelBoost: 1.2,
            paint: (v, th, y) => {
              // the shoulder takes the light; the crown and the foot of the wall go dark
              const lit = smoothstep(0.25, 0.55, v) * (1 - smoothstep(0.7, 0.95, v));
              const c = UMBER.clone().lerp(OCHRE, 0.45 + 0.35 * ringNoise(th, 2, y * 8, seed)).lerp(LIGHT, lit * 0.55 * smoothstep(0.35, 0.7, ringNoise(th, 1.5, 3, seed + 1)));
              // patina collects in the hollow under the rim and round the crown ring
              c.lerp(VERD, 0.9 * smoothstep(0.26, 0.1, v) * smoothstep(0.4, 0.46, ringNoise(th, 2, 2, seed + 4)) + 0.55 * smoothstep(0.86, 0.97, v) * smoothstep(0.3, 0.6, ringNoise(th, 3, 7, seed + 6)));
              return c.lerp(SOOT, 0.5 * smoothstep(0.08, 0, v));
            },
          }
        );
        // the thick rolled rim, a torus laid on the lip
        g.ring([pos[0], pos[1], pos[2]], axis, 0.092 * k, 0.0105 * k, { color: BRZ_UMBER, topColor: BRZ_OCHRE, materialType: MAT_BRONZE, plumMask: 0.15, sides: 8, segs: 32, bevelBoost: 1.1 });
      };
      // the standing one, mouth down on the table, with its suspension ring
      const AX = -0.13;
      const AZ = -0.04;
      cup(1.3, [AX, 0.016, AZ], undefined, [0, 1, 0], 1);
      g.ring([AX, 0.016 + 0.248 * 1.3 + 0.014, AZ], [1, 0, 0.3], 0.02, 0.0075, { color: BRZ_UMBER, topColor: BRZ_OCHRE, materialType: MAT_BRONZE, plumMask: 0.15, sides: 6, segs: 14 });
      // the small one on its side, mouth toward us, black inside from the burnt lint
      const mouthDir: V3 = [0.17, -0.1, 0.98];
      const kk = 1.05;
      cup(kk, [0.24, 0.125, 0.12], aimY([-mouthDir[0], -mouthDir[1], -mouthDir[2]]), mouthDir, 4);
      // the spirit lamp that warms them: a squat bronze oil lamp with a short nozzle and a wick
      turned(
        g,
        [
          [0, 0.004],
          [0.036, 0.004],
          [0.05, 0.018],
          [0.046, 0.034],
          [0.03, 0.04],
          [0.014, 0.036],
        ],
        { color: BRZ_UMBER, materialType: MAT_BRONZE, segs: 24, rows: 14, wobble: 0.003, thickness: 0.005, innerColor: C.soot, pos: [-0.04, 0, 0.27], plumMask: 0.2, paint: (v, th, y) => UMBER.clone().lerp(OCHRE, 0.5 + 0.4 * ringNoise(th, 2, y * 20, 9)).lerp(VERD, 0.3 * smoothstep(0.2, 0, v)) }
      );
      g.cord([[-0.04, 0.03, 0.27], [-0.018, 0.032, 0.302], [0.006, 0.03, 0.332]], 0.0065, { color: "#8a6a40", materialType: MAT_BRONZE, segs: 8, sides: 6, plumMask: 0.15 });
      g.cord([[0.006, 0.03, 0.332], [0.012, 0.034, 0.34]], 0.0022, { color: PAL.linenShade, materialType: MAT_HAIR, segs: 3, sides: 3, plumMask: 0.15 });
    },
  },

  // The fuller's pot of sulphur for bleaching cloth over its fumes: a coarse crock heaped with yellow
  // brimstone and lumps of white fuller's earth, crusted yellow where it has spilled down the side.
  sulfur_pot: {
    view: { yaw: 0.5, pitch: 0.46 },
    build: (g) => {
      const clay = claySkin(C.crock, { dark: C.crockDark, light: C.crockLight, seed: 19, sootTo: 0.07 });
      const SUL = col("#7a7250");
      const SUL_L = col(toneHex(SULF_HEX, 0.09, 0, -0.08));
      const SUL_D = col(toneHex(SULF_HEX, -0.12, -0.01));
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
      // brimstone: a skim of dull powder in the crock and a few broken, angular pieces, darker in the cracks
      orb(g, [0, 0.252, 0], [0.148, 0.026, 0.148], {
        color: "#7a7250",
        materialType: MAT_EARTH,
        nu: 24,
        nv: 8,
        plumMask: 0.15,
        bump: (th, ph) => 0.2 * (ringNoise(th, 4, ph * 7, 3) - 0.5),
        paint: (_th, _ph, p) => SUL.clone().lerp(SUL_D, smoothstep(0.35, 0.7, vnoise(p.x * 50, p.z * 50, 4))).lerp(SUL_L, 0.5 * smoothstep(0.6, 0.85, vnoise(p.x * 70 + 9, p.z * 70, 12))),
      });
      // crystalline lumps: few facets, a grey-white bloom on the upper faces, dark in the crevices
      const BLOOM = col("#cfcdb8");
      const shard = (pos: V3, size: V3, rot: V3, hex: string, k: number): void => {
        const tone = g.tone(hex, 0.05);
        const BASE = col(tone);
        const DARK = col(toneHex(tone, -0.18, -0.01));
        orb(g, pos, size, {
          color: tone,
          materialType: MAT_EARTH,
          nu: 6,
          nv: 4,
          rot,
          sit: 0.8,
          plumMask: 0.15,
          bump: (th, ph) => 0.5 * (ringNoise(th, 1.2, ph * 2.6, k + 3) - 0.5) + 0.2 * Math.sin(th * 3 + k),
          paint: (th, ph) => BASE.clone().lerp(DARK, smoothstep(0.45, 0.05, ph) * 0.8 + 0.35 * smoothstep(0.6, 0.85, ringNoise(th, 3, ph * 4, k + 7))).lerp(BLOOM, smoothstep(0.55, 0.95, ph) * 0.45 * smoothstep(0.3, 0.7, ringNoise(th, 2.2, ph * 3, k + 1))),
        });
      };
      shard([-0.06, 0.31, 0.01], [0.1, 0.075, 0.085], [0.3, 0.5, 0.2], SULF_HEX, 1);
      shard([0.06, 0.305, 0.03], [0.085, 0.07, 0.09], [-0.2, 1.1, 0.3], SULF_HEX, 2);
      shard([0.0, 0.3, -0.085], [0.08, 0.06, 0.07], [0.5, 0.2, -0.4], SULF_HEX, 3);
      shard([0.1, 0.285, -0.06], [0.05, 0.045, 0.05], [0.1, 0.8, 0.6], C.chalk, 4);
      shard([0.2, 0.04, 0.17], [0.06, 0.045, 0.05], [0.2, 0.6, 0.1], SULF_HEX, 5);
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
      // a wedge cut from a fourth cake, to show it is solid all through: a pale, close-grained face
      // inside a darker skin
      const CUT = toneHex(BEES_HEX, 0.1, 0, -0.04);
      g.box(0.15, 0.05, 0.1, 0.007, { color: toneHex(BEES_HEX, -0.12), topColor: toneHex(BEES_HEX, 0.16, 0, -0.06), bottomColor: toneHex(BEES_HEX, -0.2), materialType: MAT_SKIN_CLAY, pos: [-0.01, 0.025, 0.2], rot: [0, 0.18, 0], plumMask: 0.15, bevelBoost: 1.1 });
      g.box(0.138, 0.036, 0.004, 0.0015, { color: CUT, topColor: toneHex(CUT, 0.04), materialType: MAT_SKIN_CLAY, pos: [-0.003, 0.028, 0.2495], rot: [0, 0.18, 0], plumMask: 0.15 });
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
      const resin = (c: V3, r: V3, color: string, seed: number, yaw = 0): void => {
        // a tear: round and glossy at the fat end, drawn out to a soft point, a glint on its shoulder
        const R = Math.min(r[1], r[2]) * 0.95;
        const len = r[0] * 1.5;
        const dx = Math.cos(yaw);
        const dz = Math.sin(yaw);
        const tilt = 0.25 * Math.sin(seed * 1.7);
        const a: V3 = [c[0] - dx * len * 0.3, c[1], c[2] - dz * len * 0.3];
        const b: V3 = [c[0] + dx * len * 0.7, c[1] + tilt * R, c[2] + dz * len * 0.7];
        const m: V3 = [(a[0] + b[0]) / 2, c[1] + R * 0.1, (a[2] + b[2]) / 2];
        g.cord([a, m, b], (t) => R * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.62))), 0.7) + 0.0006, {
          color: g.tone(color, 0.03),
          topColor: toneHex(color, 0.1, 0, -0.05),
          bottomColor: toneHex(color, -0.12),
          materialType: MAT_GLASS,
          segs: 12,
          sides: 10,
          plumMask: 0.25,
        });
        g.blob([a[0] + dx * len * 0.12, c[1] + R * 0.55, a[2] + dz * len * 0.12], [R * 0.2, R * 0.12, R * 0.2], { color: "#fbf4da", materialType: MAT_GLASS, plumMask: 0.1, segs: 6 });
      };
      const kinds = [C.myrrh, C.gum, C.myrrhLight, C.gumLight, C.myrrhDark, C.gum];
      let k = 0;
      for (const [count, rho, y, size] of [
        [6, 0.09, 0.172, 0.034],
        [4, 0.05, 0.198, 0.032],
        [1, 0.006, 0.226, 0.032],
      ] as const) {
        for (let i = 0; i < count; i++, k++) {
          const a = (i / count) * TAU + k * 0.37;
          const rr = rho * (0.85 + 0.3 * g.rnd());
          const s = size * (0.8 + 0.4 * g.rnd());
          // tears: long, uneven drops, never spheres, lying every which way
          resin([Math.sin(a) * rr, y + (g.rnd() - 0.5) * 0.008, Math.cos(a) * rr], [s * 1.25, s * (0.55 + 0.2 * g.rnd()), s * (0.7 + 0.2 * g.rnd())], kinds[k % kinds.length], k + 1, g.rnd() * TAU);
        }
      }
      // one pale tear fallen beside the foot
      resin([0.16, 0.02, 0.15], [0.03, 0.018, 0.02], C.gum, 32, 0.6);
    },
  },
};
