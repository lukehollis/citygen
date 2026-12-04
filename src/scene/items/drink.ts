// Inventory items: the catalog's "drink" category (wine, oil and water, and the vessels of the table and
// the kitchen). This is the exemplar category: read it before modelling another one.
// See ./itemKit for the conventions every item follows.
import * as THREE from "three";
import {
  clamp,
  claySkin,
  col,
  ITEM_PAL,
  LAID_X,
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
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;

/** A cork driven into a mouth of radius r at height y, sealed over with pitch or wax. */
function stopper(g: GearSculptor, y: number, r: number, seal: string | null): void {
  turned(
    g,
    [
      [r * 0.82, y - r * 0.5],
      [r * 0.9, y + r * 0.25],
      [r * 0.84, y + r * 0.62],
      [0, y + r * 0.7],
    ],
    { color: "#b89466", bottomColor: "#8f6f48", materialType: MAT_ORGANIC, segs: 10, rows: 5, wobble: 0.04, plumMask: 0.15 }
  );
  if (seal) {
    // the seal runs down over the lip in tongues
    turned(
      g,
      [
        [r * 1.22, y - r * 0.3],
        [r * 1.26, y + r * 0.05],
        [r * 1.0, y + r * 0.5],
        [r * 0.5, y + r * 0.86],
        [0, y + r * 0.9],
      ],
      { color: seal, bottomColor: toneHex(seal, -0.05), materialType: MAT_EARTH, segs: 12, rows: 6, wobble: 0.06, plumMask: 0.15, relief: (v, th) => (v < 0.3 ? r * 0.16 * Math.max(0, Math.sin(th * 4 + 1)) : 0) }
    );
  }
}

/** A handle pulled from a strap of clay: thick where it joins, flattened along its run. */
function strapHandle(g: GearSculptor, pts: readonly V3[], r: number, color: string, mat = MAT_EARTH): void {
  g.cord(pts, (t) => r * (1 + 0.28 * Math.pow(Math.abs(t - 0.5) * 2, 2)), { color: g.tone(color, 0.03), bottomColor: toneHex(color, -0.07), materialType: mat, segs: Math.max(10, pts.length * 4), sides: 7, plumMask: 0.15, bottomCreaseAO: 0.35 });
}

/** Three splayed legs and a ring: the stand a pointed amphora is carried and kept in. */
function tripodStand(g: GearSculptor, ringY: number, ringR: number): void {
  g.ring([0, ringY, 0], [0, 1, 0], ringR, 0.011, { color: PAL.oak, topColor: PAL.ash, materialType: MAT_ORGANIC, plumMask: 0.3, sides: 6, segs: 18 });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    g.rod([Math.sin(a) * ringR * 1.02, ringY + 0.006, Math.cos(a) * ringR * 1.02], [Math.sin(a) * ringR * 1.75, 0, Math.cos(a) * ringR * 1.75], 0.011, 0.014, { color: g.tone(PAL.oak, 0.04), bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, plumMask: 0.4, sides: 6 });
    // a hide lashing where each leg meets the ring
    g.ring([Math.sin(a) * ringR * 1.02, ringY + 0.002, Math.cos(a) * ringR * 1.02], [Math.cos(a), 0, -Math.sin(a)], 0.016, 0.0045, { color: g.tone(PAL.rawhide, 0.04), materialType: MAT_LEATHER, plumMask: 0.3, sides: 5, segs: 10 });
  }
}

/** The staves of coopered work as paint: each stave its own tone, dark in the joints. */
function stavePaint(count: number, base: string, seed: number): (v: number, th: number, y: number) => THREE.Color {
  const B = col(base);
  const D = col(toneHex(base, -0.1));
  const L = col(toneHex(base, 0.06));
  return (_v, th, y) => {
    const a = ((th / TAU) * count + 100) % count;
    const i = Math.floor(a);
    const f = a - i;
    const c = B.clone().lerp(vnoise(i * 3.1, seed, seed) > 0.5 ? L : D, vnoise(i * 1.7, seed * 2.3, seed + 1) * 0.8);
    c.multiplyScalar(1 + 0.05 * Math.sin(y * 70 + i * 2.1));
    if (f < 0.07 || f > 0.93) c.multiplyScalar(0.55);
    return c;
  };
}

export const ITEMS: ItemSet = {
  // A Campanian wine amphora in its carrying stand: pointed foot, long neck, two long handles, the cork
  // pitched over, the merchant's painted label on the shoulder.
  falernian_amphora: (g) => {
    const RED = col(ITEM_PAL.samianDark);
    const clay = claySkin(ITEM_PAL.terracotta, { light: ITEM_PAL.terracottaLight, dark: ITEM_PAL.terracottaDark, seed: 3 });
    turned(
      g,
      [
        [0, 0.012],
        [0.02, 0.016],
        [0.025, 0.05],
        [0.03, 0.085],
        [0.07, 0.15],
        [0.1, 0.24],
        [0.106, 0.33],
        [0.098, 0.39],
        [0.066, 0.428],
        [0.04, 0.445],
        [0.036, 0.5],
        [0.037, 0.53],
        [0.05, 0.538],
        [0.05, 0.562],
        [0.036, 0.566],
      ],
      {
        color: ITEM_PAL.terracotta,
        materialType: MAT_EARTH,
        segs: 22,
        rows: 44,
        plumMask: 0.2,
        paint: (v, th, y, r) => {
          const c = clay(v, th, y, r);
          // the titulus pictus: three short lines of red brushwork on the shoulder, facing the buyer
          const a = Math.atan2(Math.sin(th), Math.cos(th));
          if (Math.abs(a) < 0.55 && y > 0.335 && y < 0.4) {
            const row = Math.floor((y - 0.335) / 0.0215);
            const fy = ((y - 0.335) / 0.0215) % 1;
            const span = [0.5, 0.34, 0.42][row] ?? 0;
            const ink = Math.abs(a) < span && fy > 0.25 && fy < 0.75 && vnoise(a * 30 + row * 7, 1, 4) > 0.36 ? 1 : 0;
            c.lerp(RED, ink * 0.85);
          }
          // pitch run down from the seal
          c.lerp(col(ITEM_PAL.pitch), smoothstep(0.5, 0.56, y) * 0.5 * smoothstep(0.4, 0.8, ringNoise(th, 3, 1, 8)));
          return c;
        },
        crease: (_v, th, y) => (y < 0.2 ? 0.35 * smoothstep(0.55, 0.9, ringNoise(th, 2, y * 12, 5)) : 0),
      }
    );
    for (const sx of [-1, 1] as const) {
      strapHandle(
        g,
        [
          [sx * 0.036, 0.518, 0],
          [sx * 0.07, 0.535, 0],
          [sx * 0.098, 0.5, 0],
          [sx * 0.098, 0.44, 0],
          [sx * 0.086, 0.4, 0],
        ],
        0.0125,
        ITEM_PAL.terracotta
      );
    }
    stopper(g, 0.562, 0.036, ITEM_PAL.pitch);
    tripodStand(g, 0.13, 0.062);
  },

  // A country wine pitcher: pear-bodied, a pinched pouring lip, one handle, a band of red slip.
  sabine_wine_jug: {
    view: { yaw: 0.9 },
    build: (g) => {
      turned(
        g,
        [
          [0.05, 0],
          [0.056, 0.006],
          [0.05, 0.016],
          [0.09, 0.07],
          [0.118, 0.16],
          [0.108, 0.24],
          [0.066, 0.3],
          [0.05, 0.335],
          [0.052, 0.36],
          [0.07, 0.392],
        ],
        {
          color: ITEM_PAL.buff,
          materialType: MAT_EARTH,
          segs: 24,
          rows: 36,
          thickness: 0.007,
          innerColor: ITEM_PAL.wine,
          plumMask: 0.2,
          // the lip is pinched forward into a spout
          relief: (v, th) => (v > 0.86 ? 0.03 * smoothstep(0.86, 1, v) * Math.exp(-Math.pow(Math.atan2(Math.sin(th), Math.cos(th)) / 0.42, 2)) : 0),
          paint: claySkin(ITEM_PAL.buff, {
            dark: ITEM_PAL.buffDark,
            seed: 6,
            bands: [
              { y0: 0.185, y1: 0.236, color: ITEM_PAL.samian },
              { y0: 0.246, y1: 0.252, color: ITEM_PAL.samianDark },
              { y0: 0.166, y1: 0.172, color: ITEM_PAL.samianDark },
              { y0: 0.372, y1: 0.4, color: ITEM_PAL.samian },
            ],
          }),
        }
      );
      strapHandle(
        g,
        [
          [0, 0.382, -0.062],
          [0, 0.415, -0.1],
          [0, 0.37, -0.15],
          [0, 0.29, -0.15],
          [0, 0.24, -0.112],
        ],
        0.0125,
        ITEM_PAL.buff
      );
      // wine standing in the neck
      turned(g, [[0, 0.344], [0.046, 0.344]], { color: ITEM_PAL.wine, materialType: MAT_GLASS, segs: 12, rows: 1, wobble: 0, smooth: false, plumMask: 0.1 });
    },
  },

  // Honeyed wine in a glass flask kept in its wicker jacket, corked and sealed with red wax.
  mulsum_flask: (g) => {
    const GLASS = col(ITEM_PAL.glassLight);
    const HONEY = col(ITEM_PAL.honey);
    const profile: [number, number][] = [
      [0, 0.004],
      [0.07, 0.006],
      [0.115, 0.06],
      [0.128, 0.13],
      [0.105, 0.2],
      [0.05, 0.255],
      [0.03, 0.29],
      [0.028, 0.345],
      [0.036, 0.372],
    ];
    turned(g, profile, {
      color: ITEM_PAL.glass,
      materialType: MAT_GLASS,
      segs: 22,
      rows: 30,
      wobble: 0.006,
      plumMask: 0.5,
      // the mulsum shows amber through the glass up to the shoulder
      paint: (_v, th, y) => GLASS.clone().lerp(HONEY, (1 - smoothstep(0.2, 0.25, y)) * 0.85).multiplyScalar(0.92 + 0.12 * Math.max(0, Math.cos(th - 0.9))),
    });
    const w = wicker(22, 9, 0.0055, [ITEM_PAL.wheat, ITEM_PAL.wheatDark, PAL.hemp, PAL.hempDark]);
    turned(
      g,
      [
        [0.074, 0.0],
        [0.119, 0.058],
        [0.133, 0.13],
        [0.112, 0.196],
        [0.1, 0.208],
      ],
      { color: ITEM_PAL.wheat, materialType: MAT_HAIR, segs: 44, rows: 27, wobble: 0.01, thickness: 0.004, innerColor: ITEM_PAL.wheatDark, plumMask: 0.25, relief: (v, th) => w.relief(v, th), paint: (v, th) => w.paint(v, th) }
    );
    // the jacket's plaited rim and foot
    for (const [y, r] of [
      [0.21, 0.1],
      [0.004, 0.08],
    ] as const) {
      g.ring([0, y, 0], [0, 1, 0], r, 0.0085, { color: g.tone(PAL.hemp, 0.03), materialType: MAT_HAIR, plumMask: 0.25, sides: 6, segs: 22 });
    }
    stopper(g, 0.372, 0.03, ITEM_PAL.waxRed);
    // a cord round the neck with the vintner's tag
    g.ring([0, 0.31, 0], [0, 1, 0], 0.032, 0.004, { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 14 });
    g.cord(
      [
        [0.02, 0.308, 0.026],
        [0.05, 0.27, 0.05],
        [0.062, 0.238, 0.07],
      ],
      0.0028,
      { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2 }
    );
    g.box(0.05, 0.034, 0.004, 0.0015, { color: ITEM_PAL.papyrus, bottomColor: ITEM_PAL.papyrusDark, materialType: MAT_TEXTILE, pos: [0.068, 0.222, 0.076], rot: [0.25, 0.5, 0.2], plumMask: 0.15 });
  },

  // The soldier's canteen for sour wine: a hide-covered flask, stitched round its edge, slung on a strap.
  posca_canteen: {
    view: { yaw: 0.35 },
    build: (g) => {
      const HIDE = col(PAL.leather);
      const HIDE_L = col(PAL.leatherLight);
      const HIDE_D = col(PAL.leatherDark);
      orb(g, [0, 0.165, 0], [0.155, 0.16, 0.062], {
        color: PAL.leather,
        materialType: MAT_LEATHER,
        nu: 26,
        nv: 16,
        sit: 0.97,
        plumMask: 0.3,
        // scuffed pale on the belly where it rubs the hip, dark with handling toward the neck
        paint: (th, ph, p) => HIDE.clone().lerp(HIDE_L, Math.pow(Math.abs(Math.cos(th)), 6) * 0.6 * (0.5 + 0.5 * vnoise(p.x * 30, p.y * 30, 2))).lerp(HIDE_D, smoothstep(0.62, 0.95, ph) * 0.6 + vnoise(p.x * 14, p.y * 14, 7) * 0.25),
        crease: (th) => -0.5 * Math.pow(Math.abs(Math.sin(th)), 10),
      });
      // the seam: a welt round the edge and its stitches
      const seam: V3[] = [];
      for (let i = 0; i <= 30; i++) {
        const a = (i / 28) * TAU;
        seam.push([Math.sin(a) * 0.156, 0.165 + Math.cos(a) * 0.158, 0]);
      }
      g.cord(seam, 0.0075, { color: PAL.leatherDark, topColor: PAL.leather, materialType: MAT_LEATHER, segs: 56, sides: 6, plumMask: 0.3 });
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU + 0.1;
        if (Math.cos(a) > 0.93) continue;
        for (const sz of [-1, 1] as const) {
          g.slab(0.0045, 0.016, 0.0045, { color: PAL.linen, materialType: MAT_HAIR, pos: [Math.sin(a) * 0.146, 0.165 + Math.cos(a) * 0.148, sz * 0.02], rot: [0, 0, -a], plumMask: 0.1 });
        }
      }
      // two straps crossed over each face hold the carrying strap's rings, pinned with a bronze boss
      for (const sz of [-1, 1] as const) {
        for (const a of [0.75, -0.75]) {
          const pts: V3[] = [];
          for (let i = 0; i <= 10; i++) {
            const t = lerp(-1, 1, i / 10);
            const x = Math.sin(a) * t * 0.14;
            const y = 0.165 + Math.cos(a) * t * 0.14;
            const bulge = Math.sqrt(Math.max(0, 1 - Math.pow(Math.hypot(x, y - 0.165) / 0.158, 2)));
            pts.push([x, y, sz * (0.062 * bulge + 0.002)]);
          }
          g.ribbon(pts, [0, 0, sz], 0.022, 0.005, { color: g.tone(PAL.leatherDark, 0.03), materialType: MAT_LEATHER, plumMask: 0.3, samples: 10, polyline: true });
        }
        g.rivet([0, 0.165, sz * 0.069], [0, 0, sz], 0.016, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.008 });
      }
      // neck, and a turned wooden stopper on a thong
      turned(
        g,
        [
          [0.034, 0.315],
          [0.03, 0.34],
          [0.036, 0.36],
          [0.034, 0.368],
        ],
        { color: PAL.leatherDark, topColor: PAL.leather, materialType: MAT_LEATHER, segs: 12, rows: 6, plumMask: 0.3 }
      );
      turned(
        g,
        [
          [0.022, 0.362],
          [0.026, 0.38],
          [0.036, 0.386],
          [0.03, 0.404],
          [0, 0.41],
        ],
        { color: PAL.ash, topColor: PAL.ashBright, materialType: MAT_ORGANIC, segs: 10, rows: 8, wobble: 0.01, plumMask: 0.15 }
      );
      g.cord(
        [
          [0.03, 0.395, 0],
          [0.07, 0.37, 0.02],
          [0.075, 0.33, 0.03],
        ],
        0.003,
        { color: PAL.rawhide, materialType: MAT_LEATHER, plumMask: 0.2 }
      );
      // two lugs and the shoulder strap, fallen in a loop on the table
      for (const sx of [-1, 1] as const) {
        g.ring([sx * 0.118, 0.292, 0], [0, 0, 1], 0.022, 0.0065, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.2, sides: 6, segs: 12 });
      }
      g.ribbon(
        [
          [-0.13, 0.3, 0.004],
          [-0.178, 0.25, 0.02],
          [-0.186, 0.13, 0.05],
          [-0.15, 0.03, 0.105],
          [-0.02, 0.014, 0.135],
          [0.13, 0.03, 0.11],
          [0.186, 0.13, 0.05],
          [0.178, 0.25, 0.02],
          [0.13, 0.3, 0.004],
        ],
        (t) => [Math.sin((t - 0.5) * 2.4), 0.6, 0.7],
        0.024,
        0.005,
        { color: PAL.leather, materialType: MAT_LEATHER, plumMask: 0.3, samples: 36 }
      );
    },
  },

  // A silver two-handled wine cup on its foot, a vine worked round the bowl, wine in it.
  wine_goblet: {
    view: { yaw: 0.3, pitch: 0.36 },
    build: (g) => {
      const SIL = col(PAL.tin);
      const SIL_B = col(PAL.tinBright);
      const SIL_D = col(PAL.ironDark);
      // gadroons round the lower bowl, a plain polished band above them, a row of beads under the lip
      const vine = (v: number, th: number): number => {
        if (v < 0.62) return 0.0065 * Math.pow(Math.abs(Math.sin(th * 9)), 0.7) * smoothstep(0.04, 0.2, v) * (1 - smoothstep(0.5, 0.62, v));
        if (v > 0.84 && v < 0.93) return 0.003 * Math.sin(((v - 0.84) / 0.09) * Math.PI);
        return 0;
      };
      turned(
        g,
        [
          [0.07, 0],
          [0.074, 0.006],
          [0.06, 0.012],
          [0.022, 0.03],
          [0.015, 0.06],
          [0.022, 0.082],
          [0.03, 0.09],
        ],
        { color: PAL.tin, topColor: PAL.tinBright, bottomColor: PAL.iron, materialType: MAT_METAL, segs: 22, rows: 20, wobble: 0, plumMask: 0.2 }
      );
      turned(
        g,
        [
          [0.03, 0.088],
          [0.075, 0.104],
          [0.104, 0.16],
          [0.11, 0.24],
          [0.11, 0.3],
          [0.116, 0.308],
        ],
        {
          color: PAL.tin,
          materialType: MAT_METAL,
          segs: 72,
          rows: 34,
          wobble: 0,
          thickness: 0.006,
          innerColor: "#b6975a",
          plumMask: 0.2,
          relief: vine,
          // polished on the high relief, tarnished black in the ground of the pattern
          paint: (v, th) => SIL.clone().lerp(SIL_B, clamp(vine(v, th) * 130, 0, 0.75) + 0.3 * smoothstep(0.62, 0.8, v) * (1 - smoothstep(0.82, 0.86, v))).lerp(SIL_D, v < 0.62 ? clamp(0.55 - vine(v, th) * 110, 0, 0.55) * smoothstep(0.04, 0.2, v) : 0),
          crease: (v, th) => (v < 0.62 ? -clamp(0.5 - vine(v, th) * 100, 0, 0.5) * smoothstep(0.04, 0.2, v) : 0),
        }
      );
      // the wine, its surface catching the light toward the far wall
      turned(g, [[0.106, 0.272], [0, 0.272]], { color: ITEM_PAL.wine, materialType: MAT_GLASS, segs: 20, rows: 3, wobble: 0, smooth: false, plumMask: 0.1, paint: (_v, th) => col(ITEM_PAL.wine).lerp(col("#a8545a"), 0.45 * smoothstep(0.3, 1, Math.cos(th - 2.6))) });
      for (const sx of [-1, 1] as const) {
        // ring handle, the thumb plate level with the lip, a spur under for the finger
        g.ring([sx * 0.139, 0.262, 0], [0, 0, 1], 0.026, 0.0088, { color: g.tone(PAL.tin, 0.04), topColor: PAL.tinBright, materialType: MAT_METAL, plumMask: 0.2, sides: 8, segs: 18 });
        // the thumb plate: an oval tab soldered level with the lip
        g.blob([sx * 0.141, 0.302, 0], [0.031, 0.0048, 0.021], { color: g.tone(PAL.tin, 0.03), topColor: PAL.tinBright, bottomColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.2, segs: 12, bevelBoost: 1.2 });
        g.rivet([sx * 0.124, 0.306, 0], [0, 1, 0], 0.0075, { color: PAL.tinBright, materialType: MAT_METAL, plumMask: 0.2, height: 0.004 });
        g.cord(
          [
            [sx * 0.136, 0.236, 0],
            [sx * 0.15, 0.212, 0],
            [sx * 0.144, 0.196, 0],
          ],
          (t) => lerp(0.007, 0.003, t),
          { color: PAL.tin, materialType: MAT_METAL, plumMask: 0.2 }
        );
      }
    },
  },

  // A red-gloss table bowl from a Gaulish mould: a plain lip, a border of eggs, and round the belly a
  // frieze of ringed medallions with a rosette in each and a bead-row between: the fine ware of the Empire.
  samian_bowl: {
    view: { pitch: 0.24, yaw: 0.3 },
    build: (g) => {
      const GLOSS = col(ITEM_PAL.samian);
      const DEEP = col(ITEM_PAL.samianDark);
      const WORN = col(ITEM_PAL.terracottaLight);
      turned(
        g,
        [
          [0.062, 0],
          [0.074, 0],
          [0.074, 0.016],
          [0.062, 0.024],
          [0.105, 0.042],
          [0.165, 0.09],
          [0.19, 0.15],
          [0.194, 0.19],
          [0.203, 0.199],
          [0.2, 0.21],
        ],
        {
          color: ITEM_PAL.samian,
          materialType: MAT_EARTH,
          segs: 44,
          rows: 30,
          wobble: 0.004,
          thickness: 0.009,
          innerColor: ITEM_PAL.samianDark,
          plumMask: 0.2,
          cuts: [0.085, 0.16, 0.186],
          // the frieze zone is a shade deeper where the mould held the slip; the gloss is rubbed through to
          // the pale body on the foot ring and the lip
          paint: (_v, th, y) =>
            GLOSS.clone()
              .lerp(DEEP, (y > 0.085 && y < 0.16 ? 0.5 : y < 0.186 && y >= 0.16 ? 0.25 : 0) + ringNoise(th, 2, y * 12, 4) * 0.18)
              .lerp(WORN, (y < 0.018 ? 0.5 : 0) + smoothstep(0.2, 0.21, y) * 0.45),
          crease: (v) => (v < 0.1 || v > 0.96 ? 0.5 : 0),
        }
      );
      // the wall's own radius and outward lean at a height, to seat the moulded parts on it
      const wall = (y: number): number => (y < 0.15 ? lerp(0.165, 0.19, clamp((y - 0.09) / 0.06, 0, 1)) + 0.003 * Math.sin(clamp((y - 0.09) / 0.06, 0, 1) * Math.PI) : lerp(0.19, 0.194, clamp((y - 0.15) / 0.04, 0, 1)));
      const RELIEF = { materialType: MAT_EARTH, plumMask: 0.2, bevelBoost: 1.5 } as const;
      // a cordon over and under the frieze, and the border of eggs
      for (const y of [0.16, 0.086]) g.ring([0, y, 0], [0, 1, 0], wall(y) + 0.001, 0.003, { ...RELIEF, color: g.tone(ITEM_PAL.samian, 0.03), topColor: ITEM_PAL.terracottaLight, sides: 5, segs: 40 });
      for (let k = 0; k < 38; k++) {
        const a = (k / 38) * TAU;
        const r = wall(0.173) + 0.001;
        orb(g, [Math.sin(a) * r, 0.173, Math.cos(a) * r], [0.0078, 0.0105, 0.0055], { ...RELIEF, color: g.tone(ITEM_PAL.samian, 0.05), topColor: ITEM_PAL.terracottaLight, nu: 6, nv: 4, rot: [0, a, 0] });
      }
      // nine medallions: a raised ring, a rosette of five beads in it, a column of beads between
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU + 0.12;
        const y = 0.122;
        const r = wall(y) + 0.0015;
        const out: V3 = [Math.sin(a) * 0.92, -0.38, Math.cos(a) * 0.92];
        const c: V3 = [Math.sin(a) * r, y, Math.cos(a) * r];
        g.ring(c, out, 0.027, 0.0036, { ...RELIEF, color: g.tone(ITEM_PAL.samian, 0.05), topColor: ITEM_PAL.terracottaLight, sides: 5, segs: 16 });
        orb(g, [c[0] + out[0] * 0.002, c[1] + out[1] * 0.002, c[2] + out[2] * 0.002], [0.007, 0.007, 0.005], { ...RELIEF, color: ITEM_PAL.terracottaLight, nu: 6, nv: 4, rot: [0, a, 0] });
        for (let m = 0; m < 5; m++) {
          const b = (m / 5) * TAU;
          // petals round the centre, in the plane of the wall
          const dx = Math.cos(b) * 0.014;
          const dy = Math.sin(b) * 0.014;
          orb(g, [c[0] + Math.cos(a) * dx + out[0] * 0.001, c[1] + dy * 0.92, c[2] - Math.sin(a) * dx + out[2] * 0.001 + dy * 0.0], [0.0052, 0.0052, 0.004], { ...RELIEF, color: g.tone(ITEM_PAL.samian, 0.07), topColor: ITEM_PAL.terracottaLight, nu: 5, nv: 3, rot: [0, a, 0] });
        }
        const a2 = a + TAU / 18;
        for (const yy of [0.1, 0.116, 0.132, 0.147]) {
          const r2 = wall(yy) + 0.001;
          orb(g, [Math.sin(a2) * r2, yy, Math.cos(a2) * r2], [0.0048, 0.0058, 0.0042], { ...RELIEF, color: g.tone(ITEM_PAL.samian, 0.04), topColor: ITEM_PAL.terracottaLight, nu: 5, nv: 3, rot: [0, a2, 0] });
        }
      }
    },
  },

  // A Spanish oil amphora: a great round belly, a short neck, two stout handles, standing in a grommet
  // of old rope, the oil crept down one side.
  olive_oil_amphora: (g) => {
    const clay = claySkin(ITEM_PAL.buffDark, { light: ITEM_PAL.buff, dark: toneHex(ITEM_PAL.buffDark, -0.08), seed: 9 });
    const OIL = col("#6e5a34");
    turned(
      g,
      [
        [0, 0.012],
        [0.022, 0.016],
        [0.03, 0.04],
        [0.1, 0.085],
        [0.168, 0.17],
        [0.186, 0.26],
        [0.166, 0.345],
        [0.1, 0.4],
        [0.056, 0.42],
        [0.05, 0.455],
        [0.066, 0.468],
        [0.066, 0.49],
        [0.046, 0.494],
      ],
      {
        color: ITEM_PAL.buffDark,
        materialType: MAT_EARTH,
        segs: 26,
        rows: 40,
        wobble: 0.016,
        plumMask: 0.2,
        paint: (v, th, y, r) => {
          const c = clay(v, th, y, r);
          // oil has run from the mouth and soaked the clay dark down one flank
          const run = Math.exp(-Math.pow(Math.atan2(Math.sin(th - 0.7), Math.cos(th - 0.7)) / (0.16 + (0.47 - y) * 0.5), 2));
          return c.lerp(OIL, clamp(run * smoothstep(0.06, 0.4, y) * (0.85 + 0.3 * ringNoise(th, 9, y * 30, 3)), 0, 0.9));
        },
      }
    );
    for (const sx of [-1, 1] as const) {
      strapHandle(
        g,
        [
          [sx * 0.05, 0.45, 0],
          [sx * 0.092, 0.468, 0],
          [sx * 0.128, 0.44, 0],
          [sx * 0.138, 0.39, 0],
          [sx * 0.126, 0.37, 0],
        ],
        0.017,
        ITEM_PAL.buffDark
      );
      // the potter's stamp on the handle
      g.slab(0.012, 0.004, 0.03, { color: toneHex(ITEM_PAL.buffDark, -0.1), materialType: MAT_EARTH, pos: [sx * 0.115, 0.468, 0], rot: [0, 0, -sx * 0.5], plumMask: 0.1 });
    }
    stopper(g, 0.49, 0.045, null);
    // the grommet: three turns of worn rope
    for (let k = 0; k < 3; k++) {
      g.ring([0, 0.016 + k * 0.022, 0], [0, 1, 0], 0.108 - k * 0.012 + (k === 1 ? 0.006 : 0), 0.0135, { color: g.tone(PAL.hemp, 0.05), materialType: MAT_HAIR, plumMask: 0.3, sides: 7, segs: 24 });
    }
  },

  // A small glass cruet of oil for the table: a handle of drawn glass, a stopper on a loop.
  oil_cruet: {
    view: { yaw: 0.9 },
    build: (g) => {
      const GLASS = col(ITEM_PAL.glassLight);
      const OIL = col(ITEM_PAL.oil);
      turned(
        g,
        [
          [0, 0.004],
          [0.075, 0.006],
          [0.105, 0.04],
          [0.115, 0.14],
          [0.09, 0.23],
          [0.04, 0.29],
          [0.03, 0.33],
          [0.03, 0.385],
          [0.052, 0.41],
          [0.05, 0.418],
        ],
        {
          color: ITEM_PAL.glass,
          materialType: MAT_GLASS,
          segs: 24,
          rows: 36,
          wobble: 0.008,
          plumMask: 0.5,
          paint: (_v, th, y) =>
            GLASS.clone()
              .lerp(OIL, (1 - smoothstep(0.17, 0.19, y)) * 0.8)
              .lerp(col(ITEM_PAL.glassDeep), smoothstep(0.26, 0.4, y) * 0.35)
              .lerp(col("#f6f6ea"), Math.exp(-Math.pow(Math.atan2(Math.sin(th + 0.2), Math.cos(th + 0.2)) / 0.14, 2)) * smoothstep(0.03, 0.08, y) * (1 - smoothstep(0.2, 0.26, y)) * 0.6),
        }
      );
      // drawn handle: thick at the shoulder, thinned to a fold at the neck
      g.cord(
        [
          [0, 0.2, -0.104],
          [0, 0.27, -0.14],
          [0, 0.36, -0.12],
          [0, 0.385, -0.06],
          [0, 0.375, -0.03],
        ],
        (t) => lerp(0.016, 0.008, t),
        { color: ITEM_PAL.glassDeep, topColor: ITEM_PAL.glassLight, materialType: MAT_GLASS, segs: 18, sides: 7, plumMask: 0.5 }
      );
      turned(
        g,
        [
          [0.026, 0.4],
          [0.03, 0.43],
          [0.04, 0.44],
          [0.03, 0.47],
          [0, 0.476],
        ],
        { color: ITEM_PAL.glassDeep, topColor: ITEM_PAL.glassLight, materialType: MAT_GLASS, segs: 10, rows: 8, wobble: 0, plumMask: 0.5 }
      );
      // trailed thread round the neck
      for (const y of [0.34, 0.352]) g.ring([0, y, 0], [0, 1, 0], 0.032, 0.0045, { color: ITEM_PAL.glassLight, materialType: MAT_GLASS, plumMask: 0.5, sides: 5, segs: 14 });
    },
  },

  // A water jar for the fountain: two handles to lift it, one to pour, painted in bands and tongues.
  water_hydria: {
    view: { yaw: 0.75 },
    build: (g) => {
      turned(
        g,
        [
          [0.07, 0],
          [0.078, 0.008],
          [0.06, 0.03],
          [0.1, 0.085],
          [0.155, 0.19],
          [0.165, 0.27],
          [0.135, 0.335],
          [0.07, 0.365],
          [0.056, 0.39],
          [0.058, 0.43],
          [0.086, 0.458],
          [0.088, 0.468],
        ],
        {
          color: ITEM_PAL.terracotta,
          materialType: MAT_EARTH,
          segs: 52,
          rows: 34,
          thickness: 0.007,
          innerColor: ITEM_PAL.terracottaDark,
          plumMask: 0.2,
          paint: claySkin(ITEM_PAL.terracotta, {
            light: ITEM_PAL.terracottaLight,
            seed: 12,
            bands: [
              { y0: 0, y1: 0.034, color: ITEM_PAL.pitch },
              { y0: 0.1, y1: 0.108, color: ITEM_PAL.pitch },
              { y0: 0.2, y1: 0.228, color: ITEM_PAL.pitch },
              { y0: 0.236, y1: 0.242, color: ITEM_PAL.slip },
              { y0: 0.296, y1: 0.348, color: ITEM_PAL.pitch, every: 26, duty: 0.5 },
              { y0: 0.352, y1: 0.36, color: ITEM_PAL.pitch },
              { y0: 0.44, y1: 0.47, color: ITEM_PAL.pitch },
            ],
          }),
          // the slip is worn from the belly where the jar is hugged
          crease: (_v, th, y) => (y > 0.16 && y < 0.3 ? 0.4 * smoothstep(0.5, 0.9, ringNoise(th, 3, y * 20, 6)) : 0),
        }
      );
      for (const sx of [-1, 1] as const) {
        strapHandle(
          g,
          [
            [sx * 0.158, 0.25, 0.05],
            [sx * 0.2, 0.266, 0.04],
            [sx * 0.214, 0.274, 0],
            [sx * 0.2, 0.266, -0.04],
            [sx * 0.158, 0.25, -0.05],
          ],
          0.0125,
          ITEM_PAL.pitch
        );
      }
      strapHandle(
        g,
        [
          [0, 0.452, -0.08],
          [0, 0.47, -0.125],
          [0, 0.41, -0.16],
          [0, 0.34, -0.15],
          [0, 0.318, -0.128],
        ],
        0.013,
        ITEM_PAL.pitch
      );
    },
  },

  // A bronze well bucket: raised bands round it, ears riveted on, a bail to carry it by.
  bronze_situla: {
    view: { yaw: 0.4 },
    build: (g) => {
      const BRZ = col(PAL.brass);
      const BRZ_B = col(PAL.brassBright);
      const BRZ_D = col(PAL.bronzeDark);
      const cordon = (v: number): number => 0.004 * (Math.exp(-Math.pow((v - 0.3) / 0.018, 2)) + Math.exp(-Math.pow((v - 0.62) / 0.018, 2)) + Math.exp(-Math.pow((v - 0.66) / 0.012, 2)));
      turned(
        g,
        [
          [0, 0.004],
          [0.095, 0.004],
          [0.104, 0.014],
          [0.118, 0.12],
          [0.14, 0.26],
          [0.15, 0.32],
          [0.14, 0.345],
          [0.15, 0.366],
        ],
        {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          segs: 32,
          rows: 40,
          wobble: 0.004,
          thickness: 0.006,
          innerColor: PAL.bronzeDark,
          plumMask: 0.25,
          relief: (v) => cordon(v),
          paint: (v, th, y) => BRZ.clone().lerp(BRZ_B, clamp(cordon(v) * 260, 0, 0.9) + ringNoise(th, 3, y * 9, 2) * 0.45 + 0.3 * smoothstep(0.9, 1, v)).lerp(BRZ_D, smoothstep(0.12, 0, y) * 0.5),
          // water has stood in it: green where the bands meet the wall and round the foot
          crease: (v) => -0.5 * (Math.exp(-Math.pow((v - 0.25) / 0.02, 2)) + Math.exp(-Math.pow((v - 0.57) / 0.02, 2))) - 0.5 * smoothstep(0.1, 0, v),
        }
      );
      for (const sx of [-1, 1] as const) {
        g.box(0.012, 0.07, 0.07, 0.005, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, pos: [sx * 0.152, 0.362, 0], plumMask: 0.2, bevelBoost: 1.3 });
        g.ring([sx * 0.154, 0.402, 0], [0, 0, 1], 0.018, 0.006, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.2, sides: 6, segs: 12 });
        for (const dz of [-0.022, 0.022]) g.rivet([sx * 0.159, 0.345, dz], [sx, 0, 0], 0.0075, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // the bail, twisted from square rod, hooked through the ears and swung a little to one side
      const bail: V3[] = [];
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI;
        bail.push([Math.cos(a) * 0.154, 0.402 + Math.sin(a) * 0.175, Math.sin(a) * 0.05]);
      }
      g.cord(bail, (t) => 0.0085 * (1 + 0.18 * Math.sin(t * 60)), { color: PAL.bronzeDark, topColor: PAL.bronze, materialType: MAT_BRONZE, segs: 44, sides: 6, plumMask: 0.2, bevelBoost: 1.3 });
    },
  },

  // A storage jar big enough to stand in: coarse, heavy-rimmed, an old crack held with lead clamps, its
  // wooden lid leant against it.
  ceramic_dolium: {
    view: { yaw: 0.25 },
    build: (g) => {
      const clay = claySkin(ITEM_PAL.terracottaLight, { dark: ITEM_PAL.terracotta, light: ITEM_PAL.buff, seed: 15 });
      const DARK = ITEM_PAL.pitch;
      const crackAt = (y: number): number => 0.34 + 0.05 * Math.sin(y * 31) + 0.02 * Math.sin(y * 97);
      turned(
        g,
        [
          [0, 0.004],
          [0.075, 0.004],
          [0.1, 0.02],
          [0.185, 0.13],
          [0.215, 0.25],
          [0.19, 0.36],
          [0.135, 0.41],
          [0.128, 0.425],
          [0.156, 0.436],
          [0.158, 0.458],
          [0.134, 0.464],
        ],
        {
          color: ITEM_PAL.terracottaLight,
          materialType: MAT_EARTH,
          segs: 30,
          rows: 44,
          wobble: 0.022,
          thickness: 0.014,
          // pitched inside to keep the wine: black to the lip
          innerColor: "#33282a",
          plumMask: 0.25,
          paint: clay,
        }
      );
      // where the jar's wall is at a height, to lay things on it
      const wall = (y: number): number => {
        const P = [[0.1, 0.02], [0.185, 0.13], [0.215, 0.25], [0.19, 0.36], [0.135, 0.41]];
        for (let k = 1; k < P.length; k++) if (y <= P[k][1]) return lerp(P[k - 1][0], P[k][0], smoothstep(0, 1, (y - P[k - 1][1]) / (P[k][1] - P[k - 1][1])) * 0.35 + ((y - P[k - 1][1]) / (P[k][1] - P[k - 1][1])) * 0.65) + 0.004;
        return 0.139;
      };
      const on = (a: number, y: number, lift = 0): V3 => [Math.sin(a) * (wall(y) + lift), y, Math.cos(a) * (wall(y) + lift)];
      // the crack the clamps hold: a line that a painted hair could not show at this size, so it is built
      {
        const pts: V3[] = [];
        for (let k = 0; k <= 16; k++) {
          const y = lerp(0.115, 0.352, k / 16);
          pts.push(on(crackAt(y) + (k % 2 ? 0.012 : -0.012), y, -0.0015));
        }
        g.cord(pts, 0.0034, { color: DARK, materialType: MAT_EARTH, segs: 32, sides: 4, plumMask: 0.1 });
        // a short branch where it started, at a flaw under the shoulder
        g.cord([on(crackAt(0.3), 0.3, -0.0015), on(crackAt(0.3) - 0.06, 0.318, -0.0015), on(crackAt(0.3) - 0.1, 0.345, -0.0015)], 0.0026, { color: DARK, materialType: MAT_EARTH, segs: 6, sides: 4, plumMask: 0.1 });
      }
      // its measure cut in the shoulder before firing: XXX amphorae
      for (let n = 0; n < 3; n++) {
        const a = -0.66 + n * 0.19;
        for (const s of [-1, 1] as const) {
          g.cord([on(a - 0.065 * s, 0.3, 0.0025), on(a, 0.33, 0.0035), on(a + 0.065 * s, 0.36, 0.0025)], 0.0036, { color: ITEM_PAL.terracottaDark, materialType: MAT_EARTH, segs: 4, sides: 4, plumMask: 0.15 });
        }
      }
      // pitch that ran over the lip when the lining was poured: short runs down the rim's face, each ending in a bead
      for (const [a, len] of [
        [-0.55, 0.012],
        [-0.2, 0.02],
        [0.06, 0.014],
        [0.5, 0.022],
        [0.95, 0.012],
        [-1.1, 0.018],
      ] as const) {
        const at = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
        g.cord([at(0.146, 0.4635), at(0.1585, 0.459), at(0.1605, 0.459 - len * 0.5), at(0.1595, 0.459 - len)], 0.0034, { color: ITEM_PAL.pitch, materialType: MAT_EARTH, segs: 8, sides: 5, plumMask: 0.1 });
        g.blob(at(0.1598, 0.459 - len), [0.005, 0.0062, 0.0036], { color: ITEM_PAL.pitch, materialType: MAT_EARTH, segs: 6, plumMask: 0.1, rot: [0, a, 0] });
      }
      // lead clamps across the crack: a bar let into two drilled holes
      for (const y of [0.17, 0.235, 0.3]) {
        const a = crackAt(y);
        const r = y < 0.25 ? lerp(0.2, 0.216, (y - 0.17) / 0.08) : lerp(0.216, 0.207, (y - 0.25) / 0.05);
        const p: V3 = [Math.sin(a) * (r + 0.004), y, Math.cos(a) * (r + 0.004)];
        g.box(0.062, 0.016, 0.008, 0.003, { color: g.tone(PAL.lead, 0.04), topColor: PAL.tin, materialType: MAT_METAL, pos: p, rot: [0, a, 0.1], plumMask: 0.2, bevelBoost: 1.2 });
        for (const d of [-0.024, 0.024]) {
          g.rivet([p[0] + Math.cos(a) * d, y, p[2] - Math.sin(a) * d], [Math.sin(a), 0, Math.cos(a)], 0.009, { color: PAL.lead, topColor: PAL.tin, materialType: MAT_METAL, plumMask: 0.2, height: 0.008 });
        }
      }
      // the lid: a round of boards held by two battens, leant on the jar's flank
      const lid = new THREE.Euler(-1.02, 0.5, 0);
      const at = (x: number, y: number, z: number): V3 => {
        const v = new THREE.Vector3(x, y, z).applyEuler(lid);
        return [v.x - 0.215, v.y + 0.128, v.z + 0.175];
      };
      const BOARD = col(PAL.ash);
      const BOARD_D = col(PAL.oak);
      turned(
        g,
        [
          [0, 0],
          [0.122, 0],
          [0.128, 0.009],
          [0.122, 0.018],
          [0, 0.018],
        ],
        {
          color: PAL.ash,
          materialType: MAT_WOOD_Z,
          segs: 36,
          rows: 8,
          smooth: false,
          wobble: 0.004,
          pos: at(0, 0, 0),
          rot: [lid.x, lid.y, lid.z],
          plumMask: 0.3,
          // four boards across, each its own tone, a dark joint between
          paint: (_v, th, _y, r) => {
            const x = Math.sin(th) * r;
            const f = (x + 0.128) / 0.064;
            const c = BOARD.clone().lerp(BOARD_D, vnoise(Math.floor(f) * 3.7, 2, 11) * 0.7);
            return f - Math.floor(f) < 0.1 ? c.multiplyScalar(0.5) : c;
          },
        }
      );
      for (const dz of [-0.06, 0.06]) {
        g.box(0.21, 0.014, 0.028, 0.005, { color: g.tone(PAL.oak, 0.05), topColor: PAL.ash, materialType: MAT_ORGANIC, pos: at(0, 0.025, dz), rot: [lid.x, lid.y, lid.z], plumMask: 0.3 });
        for (const dx of [-0.07, 0, 0.07]) g.rivet(at(dx, 0.033, dz), at(0, 1, 0).map((q, n) => q - at(0, 0, 0)[n]) as V3, 0.006, { color: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.2 });
      }
    },
  },

  // A Gallic wine cask on its chocks: oak staves, bound with split hazel, bunged, a tap driven in its head.
  oak_wine_barrel: {
    view: { yaw: 0.7, pitch: 0.36 },
    build: (g) => {
      const R = 0.17;
      const cy = R + 0.045;
      const staves = stavePaint(16, PAL.oak, 5);
      /** the cask's radius along its length: the staves and every hoop sit on this one curve */
      const bilge = (x: number): number => R - 0.74 * x * x;
      const staveProfile: [number, number][] = [[bilge(0.25) - 0.006, -0.25]];
      for (let k = 0; k <= 12; k++) staveProfile.push([bilge(-0.243 + k * 0.0405), -0.243 + k * 0.0405]);
      staveProfile.push([bilge(0.25) - 0.006, 0.25]);
      turned(
        g,
        staveProfile,
        {
          color: PAL.oak,
          materialType: MAT_ORGANIC,
          segs: 48,
          rows: 26,
          wobble: 0.004,
          thickness: 0.012,
          innerColor: PAL.oakDark,
          pos: [0, cy, 0],
          rot: LAID_X,
          plumMask: 0.3,
          // each stave is flat across: the cask is faceted, not round
          relief: (_v, th) => -0.0035 * Math.pow(Math.abs(Math.sin((th / TAU) * 16 * Math.PI)), 0.5),
          paint: (v, th, y) => staves(v, th, y * 0.4),
          crease: (_v, th) => -0.5 * Math.pow(Math.abs(Math.cos((th / TAU) * 16 * Math.PI)), 14),
        }
      );
      // heads: boards across, set in from the chime
      const HEAD = col(PAL.ash);
      const HEAD_D = col(PAL.oakDark);
      for (const sx of [-1, 1] as const) {
        g.patch(
          14,
          3,
          (u, v, out) => {
            const a = u * TAU;
            out.set(sx * 0.236, cy + Math.cos(a) * 0.117 * v, Math.sin(a) * 0.117 * v * sx);
          },
          {
            color: PAL.ash,
            materialType: MAT_ORGANIC,
            closeU: true,
            thickness: 0.012,
            innerColor: PAL.oakDark,
            plumMask: 0.3,
            paint: (_u, _v, p) => {
              const k = Math.floor((p.z + 1) / 0.062);
              const f = (p.z + 1) / 0.062 - k;
              const c = HEAD.clone().lerp(HEAD_D, vnoise(k * 2.3, 3, 7) * 0.6);
              return f < 0.08 || f > 0.92 ? c.multiplyScalar(0.55) : c;
            },
            crease: (_u, v) => -0.6 * smoothstep(0.75, 1, v),
          }
        );
      }
      // hoops of split hazel, bundled three at each chime and two either side of the bilge, each a
      // half-round band seated on the staves, each bundle's overlapped ends bound with withy
      const HOOPS = [-0.218, -0.2, -0.182, -0.094, -0.076, 0.076, 0.094, 0.182, 0.2, 0.218];
      HOOPS.forEach((x, k) => {
        const seat = (dx: number): number => bilge(x + dx) - 0.001;
        turned(
          g,
          [
            [seat(-0.0085), -0.0085],
            [seat(-0.005) + 0.007, -0.005],
            [seat(0.005) + 0.007, 0.005],
            [seat(0.0085), 0.0085],
          ],
          { color: g.tone(k % 2 ? PAL.walnut : PAL.oakDark, 0.06), topColor: PAL.oak, materialType: MAT_ORGANIC, segs: 32, rows: 4, smooth: false, wobble: 0.004, pos: [x, cy, 0], rot: LAID_X, plumMask: 0.3 }
        );
      });
      for (const x of [-0.2, -0.085, 0.085, 0.2]) {
        const rr = bilge(x) + 0.006;
        g.ring([x, cy + rr * 0.55, rr * 0.83], [0.2, 0.83, -0.55], 0.014, 0.0034, { color: PAL.hemp, materialType: MAT_HAIR, plumMask: 0.2, sides: 4, segs: 8 });
      }
      // bung, and a wooden tap in the head
      turned(
        g,
        [
          [0.02, cy + R - 0.008],
          [0.024, cy + R + 0.01],
          [0.02, cy + R + 0.02],
          [0, cy + R + 0.022],
        ],
        { color: PAL.ashBright, materialType: MAT_ORGANIC, segs: 10, rows: 6, wobble: 0.02, plumMask: 0.2 }
      );
      g.rod([0.232, cy - 0.07, 0], [0.31, cy - 0.076, 0], 0.012, 0.01, { color: PAL.ash, bottomColor: PAL.oak, materialType: MAT_ORGANIC, plumMask: 0.2, sides: 7 });
      g.rod([0.288, cy - 0.05, 0], [0.288, cy - 0.105, 0], 0.006, 0.006, { color: PAL.oakDark, materialType: MAT_ORGANIC, plumMask: 0.2, sides: 6 });
      g.box(0.012, 0.014, 0.05, 0.003, { color: PAL.oakDark, materialType: MAT_ORGANIC, pos: [0.288, cy - 0.046, 0], plumMask: 0.2 });
      // chocks
      for (const x of [-0.15, 0.15]) {
        for (const sz of [-1, 1] as const) {
          g.box(0.06, 0.06, 0.1, 0.01, { color: g.tone(PAL.oakDark, 0.04), topColor: PAL.oak, materialType: MAT_ORGANIC, pos: [x, 0.062, sz * 0.12], rot: [sz * 0.5, 0, 0], plumMask: 0.5, taper: { topScaleZ: 0.5 } });
        }
        g.box(0.05, 0.022, 0.34, 0.006, { color: PAL.oakDark, materialType: MAT_WOOD_Z, pos: [x, 0.011, 0], plumMask: 0.5 });
      }
    },
  },

  // A tavern tankard built like a little cask: staves, two hoops, a pegged handle.
  wooden_tankard: {
    view: { yaw: 0.9 },
    build: (g) => {
      const staves = stavePaint(12, PAL.ash, 8);
      turned(
        g,
        [
          [0, 0.004],
          [0.112, 0.004],
          [0.118, 0.014],
          [0.105, 0.2],
          [0.1, 0.32],
          [0.103, 0.335],
        ],
        {
          color: PAL.ash,
          materialType: MAT_ORGANIC,
          segs: 36,
          rows: 24,
          wobble: 0.004,
          thickness: 0.011,
          innerColor: PAL.walnut,
          plumMask: 0.3,
          relief: (_v, th) => -0.003 * Math.pow(Math.abs(Math.sin((th / TAU) * 12 * Math.PI)), 0.5),
          paint: (v, th, y) => staves(v, th, y).multiplyScalar(1 - 0.2 * smoothstep(0.1, 0, y)),
          crease: (_v, th) => -0.5 * Math.pow(Math.abs(Math.cos((th / TAU) * 12 * Math.PI)), 14),
        }
      );
      for (const [y, r] of [
        [0.07, 0.116],
        [0.265, 0.104],
      ] as const) {
        turned(
          g,
          [
            [r + 0.001, y - 0.014],
            [r + 0.006, y - 0.01],
            [r + 0.005, y + 0.01],
            [r, y + 0.014],
          ],
          { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 28, rows: 5, wobble: 0, plumMask: 0.2 }
        );
        g.rivet([0, y, r + 0.006], [0, 0, 1], 0.006, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // handle: a bent branch pegged through two staves
      g.cord(
        [
          [0, 0.275, -0.1],
          [0, 0.3, -0.16],
          [0, 0.2, -0.2],
          [0, 0.09, -0.17],
          [0, 0.075, -0.112],
        ],
        (t) => 0.017 * (1 + 0.25 * Math.pow(Math.abs(t - 0.5) * 2, 2)),
        { color: PAL.oak, topColor: PAL.ash, bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, segs: 20, sides: 7, plumMask: 0.3 }
      );
      for (const y of [0.275, 0.078]) g.rod([0, y, -0.094], [0, y, -0.125], 0.007, 0.007, { color: PAL.ashBright, materialType: MAT_ORGANIC, plumMask: 0.2, sides: 6 });
      // ale to the brim
      turned(g, [[0, 0.3], [0.092, 0.3]], { color: "#7a5a30", materialType: MAT_GLASS, segs: 14, rows: 1, wobble: 0, smooth: false, plumMask: 0.1 });
    },
  },

  // The cooking pot of every hearth: round-bellied, sooted black below, its lid sat a little askew.
  cooking_olla: (g) => {
    turned(
      g,
      [
        [0, 0.004],
        [0.06, 0.004],
        [0.13, 0.055],
        [0.168, 0.15],
        [0.152, 0.235],
        [0.11, 0.275],
        [0.108, 0.29],
        [0.134, 0.312],
        [0.136, 0.322],
      ],
      {
        color: ITEM_PAL.terracotta,
        materialType: MAT_EARTH,
        segs: 28,
        rows: 36,
        wobble: 0.02,
        thickness: 0.008,
        innerColor: ITEM_PAL.terracottaDark,
        plumMask: 0.2,
        paint: claySkin(ITEM_PAL.terracotta, { dark: ITEM_PAL.terracottaDark, seed: 21, sootTo: 0.3 }),
        // combed lines from the potter's tool round the shoulder
        relief: (v) => (v > 0.55 && v < 0.72 ? 0.0016 * Math.sin(v * 420) : 0),
      }
    );
    for (const sx of [-1, 1] as const) {
      g.cord(
        [
          [sx * 0.148, 0.245, 0.03],
          [sx * 0.185, 0.262, 0.016],
          [sx * 0.185, 0.262, -0.016],
          [sx * 0.148, 0.245, -0.03],
        ],
        0.012,
        { color: ITEM_PAL.terracottaDark, materialType: MAT_EARTH, segs: 10, sides: 6, plumMask: 0.2 }
      );
    }
    // lid with its knob, pushed aside to let the steam out
    turned(
      g,
      [
        [0.124, 0],
        [0.12, 0.01],
        [0.07, 0.04],
        [0.03, 0.052],
        [0.024, 0.068],
        [0.036, 0.082],
        [0.03, 0.094],
        [0, 0.096],
      ],
      {
        color: ITEM_PAL.terracottaLight,
        materialType: MAT_EARTH,
        segs: 24,
        rows: 20,
        wobble: 0.015,
        thickness: 0.008,
        innerColor: ITEM_PAL.terracottaDark,
        // one edge dropped into the mouth, the other resting up on the rim
        pos: [-0.036, 0.305, 0.008],
        rot: [0.04, 0, -0.2],
        plumMask: 0.2,
        paint: claySkin(ITEM_PAL.terracottaLight, { dark: ITEM_PAL.terracotta, seed: 22 }),
      }
    );
  },

  // A kitchen grinding bowl: a heavy hooked flange to grip, a spout worked out of it, sharp grit fired
  // into its wall, and its wooden pestle. One surface from the foot, round the flange and down the inside.
  mortarium_bowl: {
    view: { pitch: 0.5, yaw: 0.45 },
    build: (g) => {
      const clay = claySkin(ITEM_PAL.buff, { dark: ITEM_PAL.buffDark, seed: 27 });
      const WORN = col(ITEM_PAL.buffDark);
      const spout = (th: number): number => Math.exp(-Math.pow(Math.atan2(Math.sin(th), Math.cos(th)) / 0.19, 2));
      const PROFILE: [number, number][] = [
        [0, 0.004],
        [0.086, 0.004],
        [0.1, 0.016],
        [0.17, 0.06],
        [0.206, 0.086],
        // under the flange, which droops as it goes out
        [0.236, 0.084],
        [0.262, 0.07],
        [0.274, 0.076],
        [0.27, 0.094],
        // over the top of it to the bead round the mouth
        [0.242, 0.112],
        [0.224, 0.12],
        [0.21, 0.115],
        // the inside
        [0.19, 0.094],
        [0.14, 0.056],
        [0.07, 0.024],
        [0, 0.02],
      ];
      const inside = 11 / (PROFILE.length - 1);
      turned(g, PROFILE, {
        color: ITEM_PAL.buff,
        materialType: MAT_EARTH,
        segs: 44,
        rows: 52,
        wobble: 0.01,
        plumMask: 0.2,
        // the spout: the flange and the bead pulled out together into a lip
        relief: (v, th) => 0.034 * spout(th) * smoothstep(0.28, 0.42, v) * (1 - smoothstep(0.7, 0.78, v)),
        paint: (v, th, y, r) => {
          const c = clay(v, th, y, r);
          if (v < inside) return c;
          // the inside: darker with what was ground in it, worn smooth and pale again in the middle
          return c.multiplyScalar(0.84).lerp(WORN, smoothstep(0.86, 1, v) * 0.5);
        },
        crease: (v) => (v > inside ? -0.3 * smoothstep(0.8, 1, v) : 0),
      });
      // trituration grit: sharp white and dark stone pressed into the wall before firing, standing proud
      const GRITS = [ITEM_PAL.slip, ITEM_PAL.travertine, toneHex(ITEM_PAL.buffDark, -0.1), ITEM_PAL.travertine, ITEM_PAL.basalt, ITEM_PAL.slip, toneHex(ITEM_PAL.buffDark, -0.16)] as const;
      for (let k = 0; k < 150; k++) {
        const a = g.rnd() * TAU;
        const t = 0.12 + 0.82 * Math.sqrt(g.rnd());
        const r = t < 0.5 ? lerp(0.07, 0.14, t / 0.5) : lerp(0.14, 0.19, (t - 0.5) / 0.5);
        const y = (t < 0.5 ? lerp(0.024, 0.056, t / 0.5) : lerp(0.056, 0.094, (t - 0.5) / 0.5)) + 0.0015;
        const sz = 0.003 + g.rnd() * 0.003;
        g.slab(sz, sz * 0.6, sz * (0.7 + g.rnd() * 0.6), { color: GRITS[k % GRITS.length], materialType: MAT_EARTH, pos: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [g.rnd() * 0.8, a + g.rnd() * 2, -0.55 + g.rnd() * 0.3], plumMask: 0.1 });
      }
      // the potter's name stamped on the flange either side of the spout
      for (const a of [-0.5, 0.5]) {
        g.slab(0.046, 0.003, 0.016, { color: toneHex(ITEM_PAL.buffDark, -0.06), materialType: MAT_EARTH, pos: [Math.sin(a) * 0.252, 0.107, Math.cos(a) * 0.252], rot: [0.55 * Math.cos(a), a, -0.55 * Math.sin(a)], plumMask: 0.1 });
      }
      // pestle, leaning in the bowl against the rim
      turned(
        g,
        [
          [0, -0.01],
          [0.026, 0],
          [0.032, 0.03],
          [0.02, 0.07],
          [0.016, 0.2],
          [0.021, 0.225],
          [0, 0.234],
        ],
        { color: PAL.ash, topColor: PAL.ashBright, bottomColor: PAL.oak, materialType: MAT_ORGANIC, segs: 12, rows: 20, wobble: 0.015, pos: [-0.04, 0.052, 0.02], rot: [0.2, 0, -1.02], plumMask: 0.2 }
      );
    },
  },

  // A hand-built jug of the hill villages, long before the wheel: dark, burnished, its shoulder cut with
  // a zigzag rubbed white, a handle looped high.
  impasto_pitcher: {
    view: { yaw: 0.85 },
    build: (g) => {
      const DARK = col(ITEM_PAL.impasto);
      const DEEP = col(ITEM_PAL.impastoDark);
      const SHEEN = col("#7b6a5c");
      const WHITE = col(ITEM_PAL.slip);
      turned(
        g,
        [
          [0, 0.004],
          [0.065, 0.004],
          [0.12, 0.07],
          [0.142, 0.16],
          [0.118, 0.25],
          [0.07, 0.3],
          [0.064, 0.34],
          [0.078, 0.372],
        ],
        {
          color: ITEM_PAL.impasto,
          materialType: MAT_EARTH,
          segs: 60,
          rows: 44,
          wobble: 0.035,
          thickness: 0.009,
          innerColor: ITEM_PAL.impastoDark,
          plumMask: 0.2,
          paint: (_v, th, y) => {
            // burnished in upright strokes with a pebble; fire-clouded where it sat in the embers
            const c = DARK.clone().lerp(DEEP, ringNoise(th, 2, y * 8, 3) * 0.7).lerp(SHEEN, smoothstep(0.55, 0.9, ringNoise(th, 26, y * 3, 9)) * 0.45);
            // a band of dog-tooth triangles cut round the shoulder and rubbed full of white paste
            if (y > 0.196 && y < 0.266) {
              const f = ((th / TAU) * 10 + 100) % 1;
              const tri = Math.abs(f - 0.5) * 2;
              const inTooth = y > 0.206 && y < 0.206 + tri * 0.05;
              const border = y < 0.204 || y > 0.259;
              if (inTooth || border) c.lerp(WHITE, 0.82 * (0.75 + 0.25 * ringNoise(th, 30, y * 70, 2)));
            }
            return c;
          },
        }
      );
      strapHandle(
        g,
        [
          [0, 0.36, -0.07],
          [0, 0.45, -0.1],
          [0, 0.47, -0.16],
          [0, 0.38, -0.19],
          [0, 0.27, -0.16],
          [0, 0.235, -0.128],
        ],
        0.014,
        ITEM_PAL.impasto
      );
      // two knobs on the shoulder, the horned look of the hut-urn people's pots
      for (const sx of [-1, 1] as const) {
        orb(g, [sx * 0.118, 0.262, 0.04], [0.016, 0.018, 0.016], { color: ITEM_PAL.impasto, materialType: MAT_EARTH, nu: 8, nv: 6, plumMask: 0.2 });
      }
    },
  },

  // A beaker of blown glass from Alexandria: pale sea-green, its sides pushed in while hot, a thread
  // trailed round the lip.
  blown_glass_beaker: {
    view: { yaw: 0.4, pitch: 0.34 },
    build: (g) => {
      const PALE = col(ITEM_PAL.glassLight);
      const MID = col(ITEM_PAL.glass);
      const DEEP = col(ITEM_PAL.glassDeep);
      const dent = (v: number, th: number): number => -0.02 * Math.pow(Math.max(0, Math.cos(th * 2 + 0.6)), 8) * Math.exp(-Math.pow((v - 0.48) / 0.2, 2));
      turned(
        g,
        [
          [0, 0.004],
          [0.066, 0.004],
          [0.074, 0.012],
          [0.06, 0.026],
          [0.07, 0.06],
          [0.1, 0.15],
          [0.106, 0.23],
          [0.094, 0.292],
          [0.098, 0.31],
          [0.112, 0.33],
        ],
        {
          color: ITEM_PAL.glass,
          materialType: MAT_GLASS,
          segs: 40,
          rows: 40,
          wobble: 0.008,
          thickness: 0.0045,
          cuts: [0.215],
          innerColor: ITEM_PAL.glassDeep,
          plumMask: 0.6,
          relief: dent,
          // thin and pale in the wall, deep-coloured where the glass is thick at the foot and in the dents
          paint: (v, th, y) =>
            MID.clone()
              .lerp(PALE, smoothstep(0.15, 0.8, v) * 0.7)
              .lerp(DEEP, clamp(-dent(v, th) * 55, 0, 0.75) + smoothstep(0.2, 0.05, v) * 0.8)
              // the wine seen through the wall, up to where it stands
              .lerp(col("#6e2630"), y < 0.215 && y > 0.03 ? 0.9 : 0)
              // the window's light down one side, as a glass-painter puts it in
              .lerp(col("#f4f8f2"), Math.exp(-Math.pow(Math.atan2(Math.sin(th + 0.9), Math.cos(th + 0.9)) / 0.16, 2)) * smoothstep(0.1, 0.3, v) * (1 - smoothstep(0.8, 0.95, v)) * (y < 0.215 ? 0.3 : 0.7)),
        }
      );
      // trails of glass wound on under the lip and round the foot
      for (const [y, r] of [
        [0.298, 0.0955],
        [0.286, 0.0965],
        [0.03, 0.062],
      ] as const) {
        g.ring([0, y, 0], [0, 1, 0], r, 0.0038, { color: ITEM_PAL.glassLight, materialType: MAT_GLASS, plumMask: 0.6, sides: 5, segs: 30 });
      }
      // the wine's surface inside
      turned(g, [[0.1, 0.215], [0, 0.215]], { color: ITEM_PAL.wine, materialType: MAT_GLASS, segs: 20, rows: 2, wobble: 0, smooth: false, plumMask: 0.1 });
      // prunts: blobs of deep blue glass dropped on between the dents
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.5 - 0.3;
        for (const [y, r] of [
          [0.1, 0.086],
          [0.155, 0.102],
          [0.212, 0.106],
        ] as const) {
          orb(g, [Math.sin(a) * r, y, Math.cos(a) * r], [0.014, 0.014, 0.009], { color: "#4e6f86", topColor: "#7d9cb0", materialType: MAT_GLASS, nu: 8, nv: 6, plumMask: 0.5, rot: [0, a, 0] });
        }
      }
    },
  },

  // A lidded pewter flagon of the medieval city: grey and soft, dented, its thumb-piece worn bright.
  pewter_flagon: {
    view: { yaw: 0.95 },
    build: (g) => {
      const PEW = col(PAL.lead);
      const PEW_B = col(PAL.tin);
      const PEW_D = col(PAL.ironDark);
      const band = (v: number): number => 0.004 * (Math.exp(-Math.pow((v - 0.16) / 0.02, 2)) + Math.exp(-Math.pow((v - 0.56) / 0.016, 2)) + Math.exp(-Math.pow((v - 0.6) / 0.012, 2)));
      turned(
        g,
        [
          [0, 0.004],
          [0.104, 0.004],
          [0.112, 0.016],
          [0.1, 0.04],
          [0.088, 0.17],
          [0.074, 0.31],
          [0.076, 0.36],
          [0.082, 0.372],
        ],
        {
          color: PAL.lead,
          materialType: MAT_METAL,
          segs: 32,
          rows: 40,
          wobble: 0.012,
          plumMask: 0.25,
          // soft metal: a dent in the belly, the bands rubbed
          relief: (v, th) => band(v) - 0.008 * Math.exp(-(Math.pow(Math.atan2(Math.sin(th - 0.5), Math.cos(th - 0.5)) / 0.3, 2) + Math.pow((v - 0.36) / 0.08, 2))),
          paint: (v, th, y) => PEW.clone().lerp(PEW_B, clamp(band(v) * 200, 0, 0.6) + ringNoise(th, 3, y * 10, 4) * 0.25).lerp(PEW_D, ringNoise(th, 2, y * 6, 8) * 0.35),
        }
      );
      // domed lid on its hinge, with the thumb-piece
      turned(
        g,
        [
          [0.086, 0.37],
          [0.086, 0.382],
          [0.06, 0.402],
          [0.022, 0.412],
          [0.018, 0.424],
          [0.026, 0.438],
          [0.016, 0.45],
          [0, 0.452],
        ],
        { color: PAL.lead, topColor: PAL.tin, materialType: MAT_METAL, segs: 24, rows: 22, wobble: 0.006, plumMask: 0.25 }
      );
      g.box(0.03, 0.026, 0.022, 0.006, { color: PAL.lead, topColor: PAL.tin, materialType: MAT_METAL, pos: [0, 0.376, -0.09], plumMask: 0.2, bevelBoost: 1.3 });
      g.blade({
        color: PAL.tin,
        materialType: MAT_METAL,
        segs: 6,
        section: "flat",
        frame: (t) => ({ c: [0, 0.39 + 0.05 * t, -0.094 - 0.02 * t * t], w: [1, 0, 0], th: [0, 0.3, 1] }),
        halfWidth: (t) => lerp(0.012, 0.02, Math.sin(Math.PI * t)),
        halfThick: () => 0.006,
        plumMask: 0.2,
        edgeBevel: 0.9,
      });
      // handle: a broad strap, hollow-backed
      g.cord(
        [
          [0, 0.356, -0.082],
          [0, 0.37, -0.15],
          [0, 0.27, -0.2],
          [0, 0.14, -0.175],
          [0, 0.09, -0.1],
          [0, 0.07, -0.13],
        ],
        (t) => lerp(0.018, 0.011, t),
        { color: PAL.lead, topColor: PAL.tin, bottomColor: PAL.ironDark, materialType: MAT_METAL, segs: 26, sides: 7, plumMask: 0.25, flattenZ: 0.6 }
      );
    },
  },
};
