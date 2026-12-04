// What gear is found in out in the city: the iron-bound strongbox, the soldier's weapon rack, the packing
// crate with its straw, and the trophy altar. Built with the same kit and drawn with the same material as
// the gear itself, standing on the ground at the origin (y up, front toward +Z).
import * as THREE from "three";
import { BoneGeometryBuilder } from "../romanCharacterRig";
import {
  col,
  finishGeometry,
  GearSculptor,
  lerp,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_SKIN_CLAY,
  PAL,
  smoothstep,
  toneHex,
  vnoise,
  type V3,
} from "./gearKit";

export type GearCacheKind = "chest" | "rack" | "crate" | "altar";

export interface GearCacheGeometry {
  body: THREE.BufferGeometry;
  /** the strongbox lid, centred on its own middle so it can be lifted and tipped back */
  lid: THREE.BufferGeometry | null;
  /** where the found piece hovers */
  displayY: number;
}

/** One board: its own tone, darker end grain, the arris rubbed. Grain along the long side. */
function board(g: GearSculptor, w: number, h: number, d: number, pos: V3, color: string, rot: V3 = [0, 0, 0]): void {
  g.box(w, h, d, Math.min(w, h, d) * 0.16, {
    color: g.tone(color, 0.045),
    bottomColor: toneHex(color, -0.07),
    materialType: MAT_ORGANIC,
    pos,
    rot,
    plumMask: 0.85,
    bevelBoost: 1.1,
    bottomHemMud: 0.25,
  });
}

function ironStrap(g: GearSculptor, pts: readonly V3[], up: V3 | ((t: number) => V3), width: number, nails: readonly V3[], nailN: V3): void {
  g.ribbon(pts, up, width, 0.007, { color: g.tone(PAL.ironDark, 0.03), materialType: MAT_METAL, plumMask: 0.6, samples: pts.length - 1, polyline: true, crown: 0.12 });
  for (const n of nails) g.rivet(n, nailN, width * 0.2, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.4 });
}

function buildChest(): GearCacheGeometry {
  const b = new BoneGeometryBuilder(0);
  const g = new GearSculptor(b, 811);
  const W = 0.96;
  const H = 0.5;
  const D = 0.58;
  const y0 = 0.07;
  // bun feet
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      g.lathe(
        [
          [0, 0],
          [0.05, 0.004],
          [0.064, 0.03],
          [0.052, 0.062],
          [0.03, 0.074],
        ],
        9,
        { color: PAL.oakDark, topColor: PAL.oak, materialType: MAT_ORGANIC, pos: [sx * (W / 2 - 0.08), 0, sz * (D / 2 - 0.08)], plumMask: 1, bottomHemMud: 0.5 }
      );
    }
  }
  // the carcase: boards on edge, front and back, and upright boards at the ends
  const boards = 4;
  for (let i = 0; i < boards; i++) {
    const y = y0 + (H / boards) * (i + 0.5);
    for (const sz of [-1, 1] as const) board(g, W, H / boards - 0.004, 0.036, [0, y, sz * (D / 2 - 0.018)], PAL.oak);
  }
  for (const sx of [-1, 1] as const) {
    for (let i = 0; i < 3; i++) {
      board(g, 0.036, H, (D - 0.07) / 3 - 0.004, [sx * (W / 2 - 0.018), y0 + H / 2, lerp(-(D - 0.07) / 3, (D - 0.07) / 3, i / 2)], PAL.oakDark);
    }
  }
  board(g, W - 0.06, 0.03, D - 0.06, [0, y0 + 0.015, 0], PAL.oakDark);
  // three iron straps round the body, nailed
  for (const x of [-0.33, 0, 0.33]) {
    for (const sz of [-1, 1] as const) {
      const z = sz * (D / 2 + 0.001);
      ironStrap(
        g,
        [
          [x, y0 + 0.01, z],
          [x, y0 + H * 0.5, z],
          [x, y0 + H, z],
        ],
        [0, 0, sz],
        0.062,
        [0.12, 0.3, 0.44].map((yy) => [x, y0 + yy, z + sz * 0.007] as V3),
        [0, 0, sz]
      );
    }
  }
  // corner irons
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      g.box(0.05, H * 0.96, 0.05, 0.008, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, pos: [sx * (W / 2 - 0.012), y0 + H / 2, sz * (D / 2 - 0.012)], plumMask: 0.6, bevelBoost: 1.3 });
    }
  }
  // lock plate with its keyhole, and a ring handle on each end
  g.box(0.13, 0.15, 0.012, 0.004, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [0.165, y0 + H - 0.1, D / 2 + 0.008], plumMask: 0.3, bevelBoost: 1.4 });
  g.box(0.016, 0.04, 0.006, 0.002, { color: PAL.blackened, materialType: MAT_LEATHER, pos: [0.165, y0 + H - 0.112, D / 2 + 0.015], plumMask: 0.1 });
  for (const [dx, dy] of [
    [-0.045, 0.055],
    [0.045, 0.055],
    [-0.045, -0.055],
    [0.045, -0.055],
  ] as const) {
    g.rivet([0.165 + dx, y0 + H - 0.1 + dy, D / 2 + 0.014], [0, 0, 1], 0.008, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.2 });
  }
  for (const sx of [-1, 1] as const) {
    g.box(0.012, 0.07, 0.11, 0.004, { color: PAL.ironDark, materialType: MAT_METAL, pos: [sx * (W / 2 + 0.006), y0 + H * 0.62, 0], plumMask: 0.5 });
    g.ring([sx * (W / 2 + 0.022), y0 + H * 0.52, 0], [sx, 0, 0], 0.045, 0.008, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.5, sides: 6, segs: 14 });
  }

  // the lid: coopered boards over two shaped ends, strapped to match, a hasp hanging in front
  const bl = new BoneGeometryBuilder(0.6);
  const gl = new GearSculptor(bl, 812);
  const LW = W + 0.04;
  const LD = D + 0.04;
  const staves = 7;
  const rise = 0.085;
  for (let i = 0; i < staves; i++) {
    const a0 = lerp(-1, 1, i / staves);
    const a1 = lerp(-1, 1, (i + 1) / staves);
    const am = (a0 + a1) / 2;
    const z = (am * LD) / 2;
    const y = rise * (1 - am * am) - 0.035;
    const tilt = Math.atan2(-2 * rise * am, LD / 2);
    gl.box(LW, 0.034, LD / staves + 0.004, 0.006, { color: gl.tone(PAL.oakDark, 0.05), topColor: PAL.oak, materialType: MAT_ORGANIC, pos: [0, y, z], rot: [-tilt, 0, 0], plumMask: 0.3, bevelBoost: 1.1 });
  }
  // the two shaped ends the staves are nailed to: cut to the lid's own curve
  for (const sx of [-1, 1] as const) {
    gl.patch(
      10,
      2,
      (u, v, out) => {
        const a = lerp(-1, 1, u);
        const top = rise * (1 - a * a) - 0.035 - 0.012;
        out.set(sx * (LW / 2 - 0.006), lerp(-0.066, top, v), (a * (LD - 0.02)) / 2);
      },
      { color: PAL.oakDark, topColor: PAL.oak, materialType: MAT_ORGANIC, thickness: 0.026, flip: sx > 0, plumMask: 0.3, edgeBevel: 0.4 }
    );
  }
  for (const x of [-0.33, 0, 0.33]) {
    const pts: V3[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = lerp(-1, 1, i / 10);
      pts.push([x, rise * (1 - a * a) - 0.035 + 0.018, (a * LD) / 2]);
    }
    gl.ribbon(pts, (t) => [0, 1, lerp(-1, 1, t) * 0.5], 0.062, 0.007, { color: gl.tone(PAL.ironDark, 0.03), materialType: MAT_METAL, plumMask: 0.3, samples: 10, polyline: true, crown: 0.12 });
    for (const a of [-0.6, 0, 0.6]) gl.rivet([x, rise * (1 - a * a) - 0.035 + 0.026, (a * LD) / 2], [0, 1, a * 0.5], 0.012, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.2 });
  }
  gl.box(0.05, 0.11, 0.012, 0.004, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [0.165, -0.085, LD / 2 + 0.004], plumMask: 0.2, bevelBoost: 1.4 });
  return { body: finishGeometry(b, "GearCache_chest"), lid: finishGeometry(bl, "GearCache_chest_lid"), displayY: 1.15 };
}

function buildRack(): GearCacheGeometry {
  const b = new BoneGeometryBuilder(0);
  const g = new GearSculptor(b, 821);
  // two trestle ends pegged to a ground rail, with two rails across; spare shafts lean in it
  for (const sx of [-1, 1] as const) {
    const x = sx * 0.5;
    board(g, 0.09, 0.07, 0.56, [x, 0.035, 0], PAL.oakDark);
    for (const sz of [-1, 1] as const) {
      // splayed legs meeting at the top
      g.rod([x, 0.06, sz * 0.22], [x, 1.16, sz * 0.03], 0.034, 0.028, { color: g.tone(PAL.oak, 0.04), bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, plumMask: 0.9, sides: 7, bottomHemMud: 0.3 });
    }
    g.box(0.07, 0.07, 0.12, 0.014, { color: PAL.oakDark, topColor: PAL.oak, materialType: MAT_ORGANIC, pos: [x, 1.17, 0], plumMask: 0.3 });
    // hide lashing at the crossing
    for (const dy of [0, 0.014, 0.028]) g.ring([x, 1.1 + dy, 0], [0, 1, 0], 0.046, 0.007, { color: g.tone(PAL.rawhide, 0.04), materialType: MAT_LEATHER, plumMask: 0.3, sides: 5, segs: 12, scale: [0.8, 1.25, 1] });
  }
  for (const [y, z] of [
    [0.56, 0.115],
    [1.02, 0.045],
  ] as const) {
    for (const sz of [-1, 1] as const) {
      g.rod([-0.6, y, sz * z], [0.6, y, sz * z], 0.024, 0.024, { color: g.tone(PAL.ash, 0.04), materialType: MAT_ORGANIC, plumMask: 0.7, sides: 7 });
      // pegs driven through the legs
      for (const sx of [-1, 1] as const) g.rod([sx * 0.5, y, sz * z - sz * 0.03], [sx * 0.5, y, sz * z + sz * 0.045], 0.011, 0.009, { color: PAL.oakDark, materialType: MAT_ORGANIC, plumMask: 0.5, sides: 5 });
    }
  }
  // notched rest on the top rail: a row of pegs
  for (let i = 0; i < 5; i++) {
    const x = lerp(-0.34, 0.34, i / 4);
    g.rod([x, 1.03, -0.045], [x, 1.1, -0.06], 0.012, 0.009, { color: PAL.oakDark, materialType: MAT_ORGANIC, plumMask: 0.3, sides: 5 });
  }
  // two spare spear shafts leaning in the rack, and a coil of thong on a peg
  for (const [x, lean, len] of [
    [-0.26, 0.05, 1.5],
    [0.2, -0.04, 1.42],
  ] as const) {
    g.rod([x, 0.04, 0.2], [x + lean, len, -0.03], 0.016, 0.013, { color: g.tone(PAL.ashBright, 0.04), bottomColor: PAL.ash, materialType: MAT_ORGANIC, plumMask: 0.6, sides: 7 });
    g.lathe(
      [
        [0.013, 0],
        [0.018, 0.006],
        [0.014, 0.05],
        [0, 0.12],
      ],
      6,
      { color: PAL.iron, topColor: PAL.steelBright, materialType: MAT_METAL, pos: [x + lean, len - 0.005, -0.03], rot: [-0.16, 0, -lean * 0.6], plumMask: 0.2 }
    );
  }
  for (let i = 0; i < 3; i++) g.ring([0.42, 0.9 - i * 0.012, 0.14 + i * 0.004], [0.1, 0.15, 1], 0.055 - i * 0.004, 0.0065, { color: g.tone(PAL.leather, 0.04), materialType: MAT_LEATHER, plumMask: 0.4, sides: 5, segs: 14, scale: [1, 1.5, 1] });
  return { body: finishGeometry(b, "GearCache_rack"), lid: null, displayY: 1.24 };
}

function buildCrate(): GearCacheGeometry {
  const b = new BoneGeometryBuilder(0);
  const g = new GearSculptor(b, 831);
  const S = 0.78;
  const H = 0.66;
  // slats on four sides with gaps, battens at the corners and round the rim, straw standing out of the top
  const slats = 5;
  for (let k = 0; k < 4; k++) {
    const yaw = (k * Math.PI) / 2;
    const cx = Math.sin(yaw) * (S / 2 - 0.014);
    const cz = Math.cos(yaw) * (S / 2 - 0.014);
    for (let i = 0; i < slats; i++) {
      const y = 0.03 + (H / slats) * (i + 0.5);
      board(g, S - 0.06, H / slats - 0.018, 0.024, [cx, y, cz], i % 2 ? PAL.ash : PAL.ashBright, [0, yaw, 0]);
    }
    // corner battens and a diagonal brace
    const ex = Math.sin(yaw + Math.PI / 4) * (S / 2) * Math.SQRT2 * 0.985;
    const ez = Math.cos(yaw + Math.PI / 4) * (S / 2) * Math.SQRT2 * 0.985;
    board(g, 0.07, H + 0.04, 0.07, [ex, 0.02 + H / 2, ez], PAL.oak, [0, yaw, 0]);
    g.box(0.05, Math.hypot(S - 0.14, H - 0.1), 0.018, 0.004, {
      color: g.tone(PAL.oak, 0.04),
      materialType: MAT_ORGANIC,
      pos: [Math.sin(yaw) * (S / 2 + 0.006), 0.03 + H / 2, Math.cos(yaw) * (S / 2 + 0.006)],
      rot: [0, yaw, Math.atan2(S - 0.14, H - 0.1) * (k % 2 ? 1 : -1)],
      plumMask: 0.8,
    });
  }
  board(g, S - 0.05, 0.03, S - 0.05, [0, 0.03, 0], PAL.oakDark);
  // rope handles
  for (const sx of [-1, 1] as const) {
    g.cord(
      [
        [sx * (S / 2 + 0.006), H * 0.66, -0.11],
        [sx * (S / 2 + 0.07), H * 0.5, -0.05],
        [sx * (S / 2 + 0.07), H * 0.5, 0.05],
        [sx * (S / 2 + 0.006), H * 0.66, 0.11],
      ],
      0.013,
      { color: PAL.hemp, bottomColor: PAL.hempDark, materialType: MAT_ORGANIC, segs: 14, sides: 6, plumMask: 0.6 }
    );
  }
  // straw packing: a mound of it, strands standing proud and spilling over one side
  g.blob([0, H - 0.02, 0], [S / 2 - 0.06, 0.09, S / 2 - 0.06], { color: PAL.weld, topColor: toneHex(PAL.weld, 0.06), bottomColor: PAL.hempDark, materialType: MAT_HAIR, segs: 12, plumMask: 0.2 });
  for (let i = 0; i < 46; i++) {
    const a = g.rnd() * Math.PI * 2;
    const r = Math.sqrt(g.rnd()) * (S / 2 - 0.05);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const out = 0.05 + g.rnd() * 0.12;
    const spill = r > S / 2 - 0.14 ? 1 : 0;
    g.cord(
      [
        [x, H + 0.02, z],
        [x + Math.cos(a) * out * 0.5, H + 0.07 + g.rnd() * 0.05 - spill * 0.03, z + Math.sin(a) * out * 0.5],
        [x + Math.cos(a) * out * (1 + spill), H + 0.05 + g.rnd() * 0.07 - spill * 0.14, z + Math.sin(a) * out * (1 + spill)],
      ],
      (t) => lerp(0.006, 0.003, t),
      { color: g.tone(PAL.weld, 0.07), materialType: MAT_HAIR, segs: 4, sides: 4, plumMask: 0.15 }
    );
  }
  // the lid, prised off and leaning against the crate
  for (let i = 0; i < 4; i++) {
    g.box(S / 4 - 0.01, 0.022, S, 0.005, { color: g.tone(PAL.ash, 0.05), materialType: MAT_ORGANIC, pos: [lerp(-S * 0.375, S * 0.375, i / 3), 0.33, S / 2 + 0.11], rot: [1.22, 0, 0], plumMask: 0.9, bottomHemMud: 0.3 });
  }
  for (const y of [0.12, 0.56]) g.box(S, 0.05, 0.024, 0.005, { color: PAL.oak, materialType: MAT_ORGANIC, pos: [0, y, S / 2 + 0.06 + (y > 0.3 ? 0.085 : 0.0) + 0.045], rot: [1.22 - Math.PI / 2, 0, 0], plumMask: 0.9 });
  return { body: finishGeometry(b, "GearCache_crate"), lid: null, displayY: 1.14 };
}

function buildAltar(): GearCacheGeometry {
  const b = new BoneGeometryBuilder(0);
  const g = new GearSculptor(b, 841);
  // a small travertine altar: stepped base, a shaft carved with a wreath, a cornice with its two bolsters,
  // a bronze dish on top; damp and moss at the foot
  const STONE = col("#d6cab2");
  const STONE_D = col("#a99c84");
  const MOSS = col("#8d9a72");
  const paint = (y: number, x: number, z: number): THREE.Color => {
    const n = vnoise(x * 9 + z * 5, y * 11, 3);
    return STONE.clone().lerp(STONE_D, n * 0.5 + smoothstep(0.35, 0.0, y) * 0.35).lerp(MOSS, smoothstep(0.2, 0.02, y) * smoothstep(0.35, 0.8, vnoise(x * 6, z * 6, 9)) * 0.7);
  };
  const course = (w: number, h: number, y: number, bevel: number): void => {
    g.patch(
      16,
      4,
      (u, v, out) => {
        // a square course with eased corners
        const a = u * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const k = 1 / Math.pow(Math.pow(Math.abs(c), 8) + Math.pow(Math.abs(s), 8), 1 / 8);
        const r = (w / 2) * k * (1 - bevel * Math.pow(Math.abs(v - 0.5) * 2, 4));
        out.set(s * r, y + h * v, c * r);
      },
      { color: "#d6cab2", materialType: MAT_SKIN_CLAY, closeU: true, plumMask: 1, brushStrength: 1.0, edgeBevel: 0.35, bottomHemMud: 0.3, paint: (_u, _v, p) => paint(p.y, p.x, p.z) }
    );
    // the top face, cut to the same eased square
    g.patch(
      16,
      2,
      (u, v, out) => {
        const a = u * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const k = 1 / Math.pow(Math.pow(Math.abs(c), 8) + Math.pow(Math.abs(s), 8), 1 / 8);
        const r = (w / 2) * k * (1 - bevel) * v;
        out.set(s * r, y + h, c * r);
      },
      { color: "#d0c4ab", materialType: MAT_SKIN_CLAY, closeU: true, flip: true, plumMask: 0.6, brushStrength: 1.0, edgeBevel: 0.3 }
    );
  };
  course(0.9, 0.12, 0, 0.03);
  course(0.78, 0.09, 0.12, 0.05);
  course(0.6, 0.56, 0.21, 0.01);
  course(0.72, 0.07, 0.77, 0.06);
  course(0.84, 0.1, 0.84, 0.03);
  // the wreath on the front of the shaft: a ring of leaves in low relief, tied with a ribbon
  const leaves = 16;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2;
    const x = Math.cos(a) * 0.13;
    const y = 0.49 + Math.sin(a) * 0.13;
    g.blob([x, y, 0.302], [0.034, 0.016, 0.01], { color: i % 2 ? "#c3b79e" : "#cfc4ac", materialType: MAT_SKIN_CLAY, segs: 7, plumMask: 0.4, rot: [0, 0, a + Math.PI / 2 + 0.5] });
  }
  for (const sx of [-1, 1] as const) {
    g.ribbon(
      [
        [0, 0.36, 0.305],
        [sx * 0.04, 0.32, 0.306],
        [sx * 0.07, 0.27, 0.305],
      ],
      [0, 0, 1],
      0.03,
      0.006,
      { color: "#c9bda4", materialType: MAT_SKIN_CLAY, plumMask: 0.4, samples: 5 }
    );
  }
  // bolsters on the cornice
  for (const sx of [-1, 1] as const) {
    g.lathe(
      [
        [0, -0.38],
        [0.05, -0.37],
        [0.058, -0.2],
        [0.05, 0],
        [0.058, 0.2],
        [0.05, 0.37],
        [0, 0.38],
      ],
      10,
      { color: "#d2c6ae", bottomColor: "#b8ab92", materialType: MAT_SKIN_CLAY, pos: [sx * 0.35, 0.985, 0], rot: [Math.PI / 2, 0, 0], plumMask: 0.4 }
    );
  }
  // bronze offering dish
  g.lathe(
    [
      [0, 0.0],
      [0.09, 0.004],
      [0.2, 0.03],
      [0.25, 0.062],
      [0.255, 0.07],
      [0.24, 0.068],
      [0.19, 0.04],
      [0.08, 0.016],
      [0, 0.014],
    ],
    18,
    { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [0, 0.94, 0], plumMask: 0.2, bevelBoost: 1.2, bottomCreaseAO: 0.5 }
  );
  return { body: finishGeometry(b, "GearCache_altar"), lid: null, displayY: 1.38 };
}

export function buildGearCacheGeometry(kind: GearCacheKind): GearCacheGeometry {
  switch (kind) {
    case "chest":
      return buildChest();
    case "rack":
      return buildRack();
    case "crate":
      return buildCrate();
    case "altar":
      return buildAltar();
  }
}
