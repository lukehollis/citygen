// Inventory items: the catalog's "writing" category (tablets, book-rolls, codices, seals, bronze deeds and
// the marble plan of the city). See ./itemKit for the conventions every item follows.
//
// Two habits of this file. Writing is never letters: a line of script is a row of short ink strokes
// (`script`), a heading is a row of bolder ones, and the one saturated note an item carries is its seal,
// its rubric or its title tag. And a flat thing is never laid down, where the icon's view would see only
// its edge: it stands on its own fold or its rolls, or it leans on a block, so its face is what is seen.
import * as THREE from "three";
import {
  aimY,
  clamp,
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
  mixHex,
  orb,
  PAL,
  ringNoise,
  smoothstep,
  toneHex,
  turned,
  vnoise,
  type GearSculptor,
  type ItemSet,
  type PatchSpec,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;

// Colours the palettes have no word for, dulled and related to their neighbours.
const SEPIA = "#4b3a2e"; // soot and gall ink dried on the page
const RUBRIC = "#9c3a2e"; // minium: headings and rubrics
const AZURE = "#4c6788"; // azurite as a scriptorium lays it
const VERDIGRIS = "#8aa998"; // the green that grows in engraved bronze
const VERDIGRIS_DEEP = "#5f8473";
const BOXWOOD = "#9a8a68";
const CEDAR = "#8a5a40";
const WAX_SCRATCH = "#b3a07c"; // the pale wood a stylus bares under black wax
const MARBLE_COOL = "#dcdeda";
const MARBLE_VEIN = "#a9b0b3";
const SEAL = "#9a2d2a"; // crimson sealing wax
const SEAL_DARK = "#6e1f1e";
const WEATHERED = "#857a68"; // a board left out of doors


// Bronze as it lies in a Roman hand: umber-brown, ochre where it was rubbed, green in the recesses.
const BRZ_UMBER = mixHex(PAL.bronze, PAL.bronzeDark, 0.7);
const BRZ_OCHRE = mixHex(PAL.bronze, PAL.bronzeBright, 0.12);
const BRZ_SHADE = toneHex(PAL.bronzeDark, -0.1);

/** Raised capitals along y = `y` of a rig: each letter is a few slabs (stems, bars, feet) standing proud of the plate. */
function capitals(g: GearSculptor, G: Rig, x0: number, x1: number, y: number, h: number, z: number, color: string, mat: number): void {
  const w = h * 0.62;
  const st = h * 0.27;
  const slab = (cx: number, cy: number, sw: number, sh: number, rot = 0): void => {
    g.slab(sw, sh, 0.0075, { color: g.tone(color, 0.04), topColor: toneHex(color, 0.24), materialType: mat, pos: G.p(cx, cy, z + 0.00375), rot: G.r([0, 0, rot]), plumMask: 0.1, bevelBoost: 1.2 });
  };
  let x = x0;
  while (x < x1 - w) {
    const k = Math.floor(g.rnd() * 7);
    const c = x + w / 2;
    if (k === 0) slab(c, y, st, h); // I
    else if (k === 1) {
      slab(x + st / 2, y, st, h);
      slab(c, y - h / 2 + st / 2, w, st); // L
    } else if (k === 2) {
      slab(c, y, st, h);
      slab(c, y + h / 2 - st / 2, w, st); // T
    } else if (k === 3) {
      slab(x + st / 2, y, st, h);
      for (const f of [-1, 0, 1]) slab(c + st * 0.4, y + f * (h / 2 - st / 2), w - st, st); // E
    } else if (k === 4) {
      slab(x + st / 2, y, st, h);
      slab(x + w - st / 2, y, st, h);
      slab(c, y + h / 2 - st / 2, w, st);
      slab(c, y - h / 2 + st / 2, w, st); // O
    } else if (k === 5) {
      slab(c - w * 0.2, y, st, h * 1.06, 0.26);
      slab(c + w * 0.2, y, st, h * 1.06, -0.26); // V
    } else {
      slab(x + st / 2, y, st, h);
      slab(x + w - st / 2, y, st, h);
      slab(c, y, w, st); // H
    }
    x += w + h * 0.3;
    if (g.rnd() < 0.18) x += h * 0.55;
  }
}

// --- placing parts ------------------------------------------------------------------------------------

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/**
 * A local frame inside an item: a leaning board, a leaf of a tablet, a hinged lid. Parts are laid out in
 * the frame's own coordinates and the rig turns them into the item's.
 */
class Rig {
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  constructor(
    readonly pos: V3,
    readonly rot: V3 = [0, 0, 0]
  ) {
    this.q.setFromEuler(_e.set(rot[0], rot[1], rot[2], "XYZ"));
  }
  /** a point of the frame, in item space */
  p(x: number, y: number, z: number): V3 {
    this.v.set(x, y, z).applyQuaternion(this.q);
    return [this.pos[0] + this.v.x, this.pos[1] + this.v.y, this.pos[2] + this.v.z];
  }
  /** a direction of the frame, in item space */
  d(x: number, y: number, z: number): V3 {
    this.v.set(x, y, z).applyQuaternion(this.q);
    return [this.v.x, this.v.y, this.v.z];
  }
  /** the Euler turn of a part that is itself turned by `local` inside the frame */
  r(local?: V3): V3 {
    if (!local) return this.rot;
    _q.setFromEuler(_e.set(local[0], local[1], local[2], "XYZ")).premultiply(this.q);
    _e.setFromQuaternion(_q, "XYZ");
    return [_e.x, _e.y, _e.z];
  }
  child(pos: V3, rot: V3 = [0, 0, 0]): Rig {
    return new Rig(this.p(pos[0], pos[1], pos[2]), this.r(rot));
  }
  /** for geometry whose points are given in the frame's coordinates (patches, turned work) */
  get place(): { pos: V3; rot: V3 } {
    return { pos: this.pos, rot: this.rot };
  }
}

const HOME = new Rig([0, 0, 0]);

// --- writing ------------------------------------------------------------------------------------------

interface ScriptSpec {
  x0: number;
  x1: number;
  /** height of the first line, and the drop from line to line */
  top: number;
  pitch: number;
  lines: number;
  /** height of a stroke */
  h: number;
  /** the written surface: its local z at (x, y) */
  z: number | ((x: number, y: number) => number);
  color: string | ((line: number, word: number) => string);
  /** shortest stroke, longest stroke, gap */
  word?: [number, number, number];
  left?: (line: number, y: number) => number;
  right?: (line: number, y: number) => number;
  /** how far short of the margin a line may stop, as a share of its length */
  ragged?: number;
  /** the last line runs only this share of the width */
  lastTo?: number;
  mat?: number;
  proud?: number;
  /** colour of a dark recess cut under every stroke, so the stroke stands raised in a groove */
  under?: string;
  topColor?: string;
  depth?: number;
}

/**
 * Lines of script on a rig's local surface: each word one short stroke of ink, no two the same length,
 * the hand wandering a little off the line. Never letters.
 */
function script(g: GearSculptor, G: Rig, s: ScriptSpec): void {
  const zf = typeof s.z === "number" ? (): number => s.z as number : s.z;
  const [w0, w1, gap] = s.word ?? [s.h * 2.2, s.h * 6, s.h * 1.3];
  for (let i = 0; i < s.lines; i++) {
    const y = s.top - i * s.pitch;
    let x = s.left ? s.left(i, y) : s.x0;
    let end = s.right ? s.right(i, y) : s.x1;
    end -= (end - x) * (s.ragged ?? 0.1) * g.rnd();
    if (i === s.lines - 1 && s.lastTo !== undefined) end = x + (end - x) * s.lastTo;
    let k = 0;
    while (x < end - w0) {
      const w = Math.min(lerp(w0, w1, g.rnd()), end - x);
      const xc = x + w / 2;
      const yc = y + (g.rnd() - 0.5) * s.h * 0.3;
      const slopeX = (zf(xc + 0.004, yc) - zf(xc - 0.004, yc)) / 0.008;
      const slopeY = (zf(xc, yc + 0.004) - zf(xc, yc - 0.004)) / 0.008;
      const sh = s.h * (0.8 + 0.4 * g.rnd());
      if (s.under) g.slab(w + s.h * 0.5, sh * 1.7, 0.0012, { color: s.under, materialType: s.mat ?? MAT_SKIN_CLAY, pos: G.p(xc, yc, zf(xc, yc) + 0.0004), rot: G.r([Math.atan(slopeY), -Math.atan(slopeX), 0]), plumMask: 0.1 });
      g.slab(w, sh, s.depth ?? 0.0012, {
        topColor: s.topColor,
        color: typeof s.color === "string" ? s.color : s.color(i, k),
        materialType: s.mat ?? MAT_SKIN_CLAY,
        pos: G.p(xc, yc, zf(xc, yc) + (s.proud ?? 0.0005) + (s.under ? 0.0012 : 0)),
        rot: G.r([Math.atan(slopeY), -Math.atan(slopeX), 0]),
        plumMask: 0.1,
      });
      x += w + gap * (0.7 + 0.6 * g.rnd());
      k++;
    }
  }
}

/** One straight stroke on a rig's local plane: an incised line, a ruled border, a tooled fillet. */
function cut(g: GearSculptor, G: Rig, x0: number, y0: number, x1: number, y1: number, z: number, width: number, color: string, mat = MAT_SKIN_CLAY): void {
  g.slab(Math.hypot(x1 - x0, y1 - y0), width, 0.0012, { color, materialType: mat, pos: G.p((x0 + x1) / 2, (y0 + y1) / 2, z), rot: G.r([0, 0, Math.atan2(y1 - y0, x1 - x0)]), plumMask: 0.1 });
}

// --- sheets, plates, rolls ----------------------------------------------------------------------------

/** The unit square mapped to a rectangle w by h about the origin with its corners nipped to radius r. */
function roundRect(u: number, v: number, w: number, h: number, r: number): [number, number] {
  let x = (u - 0.5) * w;
  let y = (v - 0.5) * h;
  const cx = w / 2 - r;
  const cy = h / 2 - r;
  const dx = Math.abs(x) - cx;
  const dy = Math.abs(y) - cy;
  if (dx > 0 && dy > 0) {
    const d = Math.hypot(dx, dy);
    if (d > r) {
      x = Math.sign(x) * (cx + (dx / d) * r);
      y = Math.sign(y) * (cy + (dy / d) * r);
    }
  }
  return [x, y];
}

/** A rectangular plate standing on y = 0 of its rig, its face at local z and `thick` deep behind it. */
function tabula(g: GearSculptor, G: Rig, w: number, h: number, z: number, thick: number, nu: number, nv: number, corner: number, spec: PatchSpec): void {
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const [x, y] = roundRect(u, v, w, h, corner);
      out.set(x, y + h / 2, z);
    },
    { ...spec, ...G.place, thickness: thick }
  );
}

/**
 * A plate of any outline that can be seen whole from `c` (a broken slab, a gable): its face at local z,
 * `thick` deep. `outline(t)` runs once round clockwise as seen from the front.
 */
function plate(g: GearSculptor, G: Rig, c: readonly [number, number], outline: (t: number) => [number, number], z: number, thick: number, nu: number, nv: number, spec: PatchSpec): void {
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const [x, y] = outline(u % 1);
      out.set(c[0] + (x - c[0]) * v, c[1] + (y - c[1]) * v, z);
    },
    { ...spec, ...G.place, closeU: true, thickness: thick }
  );
}

/** A closed polygon walked by its perimeter, with the broken edges (`jag` metres) of a thing snapped off. */
function polyOutline(pts: readonly (readonly [number, number])[], jag: (x: number, y: number) => number, seed: number): (t: number) => [number, number] {
  const n = pts.length;
  const lens = pts.map((p, i) => Math.hypot(pts[(i + 1) % n][0] - p[0], pts[(i + 1) % n][1] - p[1]));
  const total = lens.reduce((a, b) => a + b, 0);
  return (t) => {
    let d = (((t % 1) + 1) % 1) * total;
    let i = 0;
    while (i < n - 1 && d > lens[i]) d -= lens[i++];
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const f = clamp(d / lens[i], 0, 1);
    const x = lerp(a[0], b[0], f);
    const y = lerp(a[1], b[1], f);
    const j = jag(x, y);
    return [x + (ringNoise(t * TAU, 11, 0, seed) - 0.5) * j, y + (ringNoise(t * TAU, 11, 3, seed + 5) - 0.5) * j];
  };
}

/** Parchment: cream, faintly mottled where the hair grew, yellowed and thumbed toward its edges. */
function vellum(base: string, seed: number, edge = 0.5): (u: number, v: number, p: THREE.Vector3) => THREE.Color {
  const B = col(base);
  const D = col(toneHex(base, -0.13, -0.008));
  const L = col(toneHex(base, 0.035));
  return (u, v, p) => {
    const e = Math.min(u, 1 - u, v, 1 - v);
    const c = B.clone().lerp(L, smoothstep(0.4, 0.8, vnoise(p.x * 17, p.y * 17, seed)) * 0.6);
    c.lerp(D, (1 - smoothstep(0, 0.16, e)) * edge * (0.5 + 0.5 * vnoise(u * 9, v * 9, seed + 3)) + smoothstep(0.6, 0.9, vnoise(p.x * 8 + 4, p.y * 8, seed + 7)) * 0.28);
    return c;
  };
}

/** Papyrus: strips laid side by side, each its own straw tone, the joins a shade darker. `t` runs across the strips. */
function papyrusTone(t: number, strips: number, seed: number): THREE.Color {
  const a = t * strips;
  const i = Math.floor(a);
  const f = a - i;
  const k = vnoise(i * 3.7, seed * 1.3, seed);
  const c = col(ITEM_PAL.papyrus).lerp(col(k > 0.5 ? toneHex(ITEM_PAL.papyrus, 0.05) : ITEM_PAL.papyrusDark), Math.abs(k - 0.5) * 1.3);
  return f < 0.16 ? c.multiplyScalar(0.86) : c;
}

/**
 * A rolled book standing on end (or laid, with `rot`): the wound sheet with its fibres running up the
 * roll, and every turn of it a ring on the two ends.
 */
function bookRoll(g: GearSculptor, at: V3, r: number, y0: number, y1: number, seed: number, base: string, o: { rot?: V3; core?: number; segs?: number; rows?: number } = {}): void {
  const B = col(base);
  const D = col(toneHex(base, -0.13));
  const L = col(toneHex(base, 0.05));
  const E = col(toneHex(base, -0.3, 0, -0.06));
  const core = o.core ?? 0;
  turned(
    g,
    [
      [core, y0],
      [r, y0],
      [r, y1],
      [core, y1],
    ],
    {
      color: base,
      materialType: MAT_TEXTILE,
      segs: o.segs ?? 18,
      rows: o.rows ?? 36,
      smooth: false,
      wobble: 0.03,
      pos: at,
      rot: o.rot,
      plumMask: 0.15,
      paint: (v, th, y, rr) => {
        if (v < 0.3334 || v > 0.6666) return B.clone().lerp(E, 0.25 + (Math.sin((rr / r) * TAU * 3.4 + seed) > 0 ? 0.5 : 0));
        const k = ringNoise(th, 9, y * 2, seed);
        return B.clone()
          .lerp(k > 0.5 ? L : D, Math.abs(k - 0.5) * 1.2)
          .lerp(D, (1 - smoothstep(0, 0.035, Math.min(y - y0, y1 - y))) * 0.55);
      },
      crease: (v) => (v < 0.3334 || v > 0.6666 ? -0.3 : 0),
    }
  );
}

/** A knob turned on the end of a roll's rod: `up` is +1 for the top end, -1 for the foot it stands on. */
function umbilicus(g: GearSculptor, x: number, z: number, y: number, up: 1 | -1, color: string): void {
  const k = (r: number, dy: number): [number, number] => [r, y + up * dy];
  const pts: [number, number][] = [k(0.011, -0.004), k(0.011, 0.01), k(0.021, 0.016), k(0.026, 0.027), k(0.02, 0.039), k(0.009, 0.044), k(0, 0.045)];
  if (up < 0) pts.reverse();
  turned(g, pts, { color: g.tone(color, 0.03), topColor: toneHex(color, 0.07), bottomColor: toneHex(color, -0.06), materialType: MAT_ORGANIC, segs: 14, rows: 16, wobble: 0.01, pos: [x, 0, z], plumMask: 0.2 });
}

// --- props a leaning thing rests on -------------------------------------------------------------------

/** A block standing behind a thing that leans back by `lean` from a foot at z = `footZ`: its top front edge takes the weight. */
function restBlock(g: GearSculptor, footZ: number, lean: number, w: number, h: number, d: number, o: { x?: number; color?: string; mat?: number } = {}): void {
  const color = o.color ?? PAL.oak;
  g.box(w, h, d, 0.008, {
    color: g.tone(color, 0.04),
    topColor: toneHex(color, 0.06),
    bottomColor: toneHex(color, -0.08),
    materialType: o.mat ?? MAT_ORGANIC,
    pos: [o.x ?? 0, h / 2, footZ - h * Math.tan(lean) - d / 2 - 0.003],
    plumMask: 0.3,
  });
}

/** A prop hinged to the back of a leaning board at (x, y) of its rig, its foot on the table behind. */
function strut(g: GearSculptor, G: Rig, x: number, y: number, color: string): void {
  const a = G.p(x, y, -0.006);
  const f: V3 = [a[0], 0.009, a[2] - a[1] * 0.42];
  const d: V3 = [a[0] - f[0], a[1] - f[1], a[2] - f[2]];
  g.box(0.036, Math.hypot(d[0], d[1], d[2]), 0.014, 0.004, {
    color: g.tone(color, 0.04),
    bottomColor: toneHex(color, -0.08),
    materialType: MAT_ORGANIC,
    pos: [(a[0] + f[0]) / 2, (a[1] + f[1]) / 2, (a[2] + f[2]) / 2],
    rot: aimY(d),
    plumMask: 0.3,
  });
  g.box(0.056, 0.024, 0.012, 0.003, { color: PAL.leatherDark, materialType: MAT_LEATHER, pos: G.p(x, y + 0.004, -0.006), rot: G.rot, plumMask: 0.3 });
}

// --- small things several items share -----------------------------------------------------------------

/** A bronze stylus from its point at `a` to the flat eraser at `b`, lying on the table. */
function stylus(g: GearSculptor, a: V3, b: V3, r: number): void {
  const ax = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const w = new THREE.Vector3().crossVectors(ax, new THREE.Vector3(0, 1, 0)).normalize();
  const th = new THREE.Vector3().crossVectors(w, ax).normalize();
  const BRZ = col(PAL.bronze);
  const BRZ_B = col(PAL.bronzeBright);
  g.blade({
    color: PAL.bronze,
    materialType: MAT_BRONZE,
    segs: 22,
    section: "lozenge",
    frame: (t) => ({ c: [a[0] + ax.x * t, a[1] + ax.y * t, a[2] + ax.z * t], w: [w.x, w.y, w.z], th: [th.x, th.y, th.z] }),
    // a needle point, a swelling grip with two turned collars, a neck, then the eraser spread flat
    halfWidth: (t) => (t < 0.28 ? r * lerp(0.1, 1, t / 0.28) : t < 0.8 ? r * (1 + 0.28 * Math.exp(-Math.pow((t - 0.36) / 0.02, 2)) + 0.28 * Math.exp(-Math.pow((t - 0.74) / 0.02, 2))) : t < 0.86 ? r * 0.7 : r * lerp(0.7, 2.6, (t - 0.86) / 0.14)),
    halfThick: (t) => (t < 0.28 ? r * lerp(0.1, 1, t / 0.28) : t < 0.86 ? r : r * lerp(1, 0.08, (t - 0.86) / 0.14)),
    plumMask: 0.15,
    edgeBevel: 0.7,
    bevelAlong: (t) => (t < 0.12 || t > 0.9 ? 0.5 : 0),
    paint: (t) => BRZ.clone().lerp(BRZ_B, t < 0.2 ? 0.7 : 0.25 + 0.3 * vnoise(t * 9, 1, 3)),
  });
}

/** A reed pen from its cut nib at `a` to its butt at `b`: straw-pale cane, a dark node or two, the nib black with ink. */
function reedPen(g: GearSculptor, a: V3, b: V3, r: number): void {
  const at = (t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const cane = g.tone("#9c7c4a", 0.03);
  // the split nib: two prongs with the slit between them showing dark
  {
    const perp: V3 = [0, 0, 1];
    for (const sgn of [-1, 1]) {
      const o = (t: number): V3 => [lerp(a[0], b[0], t) + perp[0] * sgn * r * 0.2 * (1 - t * 6), lerp(a[1], b[1], t), lerp(a[2], b[2], t) + sgn * r * 0.2 * (1 - Math.min(1, t * 8))];
      g.rod(o(0), o(0.07), r * 0.1, r * 0.55, { color: "#17130f", materialType: MAT_ORGANIC, plumMask: 0.15, sides: 5 });
    }
  }
  g.rod(at(0.07), at(0.2), r * 0.6, r, { color: cane, bottomColor: ITEM_PAL.ink, materialType: MAT_ORGANIC, plumMask: 0.15, sides: 7 });
  g.rod(at(0.2), b, r, r * 0.92, { color: cane, topColor: toneHex(cane, 0.05), materialType: MAT_ORGANIC, plumMask: 0.15, sides: 7 });
  const axis: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  for (const t of [0.46, 0.8]) g.ring(at(t), axis, r * 1.08, r * 0.42, { color: "#5e4630", materialType: MAT_ORGANIC, plumMask: 0.15, sides: 5, segs: 8 });
  g.blob(b, [r * 0.9, r * 0.9, r * 0.9], { color: toneHex(cane, -0.1), materialType: MAT_ORGANIC, plumMask: 0.15, segs: 6 });
}

/** One half of a split tally stick along its rig's +x, notched across its top edge. */
interface Notch {
  x: number;
  w: number;
  d: number;
  flat?: boolean;
}
function tallyHalf(g: GearSculptor, G: Rig, o: { x0: number; x1: number; side: 1 | -1; thick: number; h: number; notches: readonly Notch[]; unsplitFrom?: number; seed: number }): void {
  interface Station {
    x: number;
    d: number;
    k: number;
    cut: boolean;
  }
  const st: Station[] = [
    { x: o.x0, d: 0, k: 0.02, cut: true },
    { x: o.x0 + 1e-4, d: 0, k: 0.9, cut: true },
    { x: o.x0 + 0.006, d: 0, k: 1, cut: false },
    { x: o.x1 - 0.006, d: 0, k: 1, cut: false },
    { x: o.x1 - 1e-4, d: 0, k: 0.9, cut: true },
    { x: o.x1, d: 0, k: 0.02, cut: true },
  ];
  for (const n of o.notches) {
    if (n.x - n.w / 2 < o.x0 + 0.012 || n.x + n.w / 2 > o.x1 - 0.012) continue;
    const e = 3e-4;
    st.push({ x: n.x - n.w / 2, d: 0, k: 1, cut: false }, { x: n.x - n.w / 2 + e, d: 0, k: 1, cut: true });
    if (n.flat) st.push({ x: n.x - n.w / 2 + 0.004, d: n.d, k: 1, cut: true }, { x: n.x + n.w / 2 - 0.004, d: n.d, k: 1, cut: true });
    else st.push({ x: n.x, d: n.d, k: 1, cut: true });
    st.push({ x: n.x + n.w / 2 - e, d: 0, k: 1, cut: true }, { x: n.x + n.w / 2, d: 0, k: 1, cut: false });
  }
  if (o.unsplitFrom !== undefined) st.push({ x: o.unsplitFrom - 2e-4, d: 0, k: 1, cut: false }, { x: o.unsplitFrom + 2e-4, d: 0, k: 1, cut: false });
  for (let x = o.x0 + 0.03; x < o.x1 - 0.02; x += 0.03) {
    if (!o.notches.some((n) => Math.abs(n.x - x) < n.w / 2 + 0.004)) st.push({ x, d: 0, k: 1, cut: false });
  }
  st.sort((a, b) => a.x - b.x);
  // round the section: [across (0 the split face .. 1 the bark), up (0 .. 1), is the top edge]
  const sec: readonly (readonly [number, number, boolean])[] = [
    [0, 0, false],
    [0.5, 0, false],
    [1, 0.1, false],
    [1.05, 0.5, false],
    [0.95, 0.9, true],
    [0.5, 1, true],
    [0, 1, true],
    [0, 0.5, false],
  ];
  const OAK = col(PAL.oak);
  const OAK_D = col(PAL.oakDark);
  const OAK_L = col(PAL.ash);
  const FRESH = col(PAL.ashBright);
  const SPLIT = col(toneHex(PAL.ashBright, 0.03));
  const nv = st.length - 1;
  const station = (v: number): Station => st[clamp(Math.round(v * nv), 0, nv)];
  const section = (u: number): readonly [number, number, boolean] => sec[Math.round(u * 8) % 8];
  g.patch(
    8,
    nv,
    (u, v, out) => {
      const s = station(v);
      const [a, b, top] = section(u);
      const whole = o.unsplitFrom !== undefined && s.x > o.unsplitFrom;
      const z0 = whole ? -o.side * o.thick : 0;
      const zc = (z0 + o.side * o.thick) / 2;
      // a stick is never straight: it bows a little along its length
      const bow = 0.004 * Math.sin(((s.x - o.x0) / (o.x1 - o.x0)) * Math.PI + o.seed);
      const z = lerp(z0, o.side * o.thick, a / 1.05) * 1.05;
      const y = b * o.h - (top ? s.d : 0);
      out.set(s.x, o.h / 2 + (y - o.h / 2) * s.k + bow, zc + (z - zc) * s.k);
    },
    {
      ...G.place,
      color: PAL.oak,
      materialType: MAT_ORGANIC,
      closeU: true,
      flip: o.side > 0,
      plumMask: 0.25,
      paint: (u, v, p) => {
        const s = station(v);
        const [a, , top] = section(u);
        const whole = o.unsplitFrom !== undefined && s.x > o.unsplitFrom;
        if (s.k < 0.95) return OAK_L.clone().lerp(OAK_D, 0.35);
        if (top && s.cut) return FRESH.clone().lerp(OAK, s.d > 0 ? 0.3 : 0);
        if (a === 0 && !whole) return SPLIT.clone().lerp(OAK_L, vnoise(p.x * 7, p.y * 80, o.seed) * 0.7);
        return OAK.clone()
          .lerp(OAK_D, vnoise(p.x * 9, p.y * 60 + a * 3, o.seed + 2) * 0.75)
          .lerp(OAK_L, smoothstep(0.55, 0.9, vnoise(p.x * 5, 2, o.seed + 6)) * 0.4);
      },
      crease: (u, v) => {
        const s = station(v);
        return section(u)[2] && s.d > 0 ? -0.35 : 0;
      },
      bevel: (u, v) => {
        const s = station(v);
        const [a, b] = section(u);
        return s.k < 1 || (a > 0.9 && (b < 0.2 || b > 0.8)) ? 0.7 : 0.14;
      },
    }
  );
}

export const ITEMS: ItemSet = {
  // The notebook of every clerk and schoolboy: two boxwood leaves hinged with cord, each hollowed and filled
  // with black wax, the day's accounts scratched through to the pale wood, the bronze stylus laid before it.
  tablet: {
    view: { yaw: 0.25, pitch: 0.38 },
    build: (g) => {
      const W = 0.2;
      const H = 0.32;
      const T = 0.02;
      const BW = 0.026;
      const hinge: V3 = [0, 0, -0.075];
      const WAXC = col(ITEM_PAL.wax);
      const WAX_L = col("#5a4a40");
      for (const sx of [-1, 1] as const) {
        const G = new Rig(hinge, [0, -sx * 0.5, 0]);
        const xc = sx * (W / 2 + 0.005);
        const wood = g.tone(BOXWOOD, 0.03);
        g.box(W, H, T - 0.007, 0.004, { color: toneHex(wood, -0.05), bottomColor: toneHex(wood, -0.12), materialType: MAT_ORGANIC, pos: G.p(xc, H / 2, -0.007 - (T - 0.007) / 2), rot: G.rot, plumMask: 0.25 });
        // the raised border the wax is poured inside, rubbed pale along its edges by the hand
        for (const ex of [-1, 1]) {
          g.box(BW, H, 0.009, 0.003, { color: g.tone(wood, 0.025), bottomColor: toneHex(wood, -0.08), materialType: MAT_ORGANIC, pos: G.p(xc + (ex * (W - BW)) / 2, H / 2, -0.0035), rot: G.rot, plumMask: 0.25, bevelBoost: 1.3 });
        }
        for (const ey of [-1, 1]) {
          g.box(W - 2 * BW, BW, 0.009, 0.003, { color: g.tone(wood, 0.025), materialType: MAT_ORGANIC, pos: G.p(xc, H / 2 + (ey * (H - BW)) / 2, -0.0035), rot: G.rot, plumMask: 0.25, bevelBoost: 1.3 });
        }
        // the wax: black, greyed where the flat of the stylus has smoothed old lines away
        g.patch(
          10,
          14,
          (u, v, out) => {
            out.set(xc + (u - 0.5) * (W - 2 * BW + 0.004), BW - 0.002 + v * (H - 2 * BW + 0.004), -0.0062);
          },
          {
            ...G.place,
            color: ITEM_PAL.wax,
            materialType: MAT_SKIN_CLAY,
            plumMask: 0.15,
            paint: (u, v) => WAXC.clone().lerp(WAX_L, smoothstep(0.45, 0.8, vnoise(u * 5 + sx, v * 7, 4)) * 0.8),
            crease: (u, v) => -0.3 * (1 - smoothstep(0, 0.12, Math.min(u, 1 - u, v, 1 - v))),
            bevel: () => 0.12,
          }
        );
        script(g, G, {
          x0: xc - (W / 2 - BW - 0.012),
          x1: xc + (W / 2 - BW - 0.012),
          top: H - BW - 0.022,
          pitch: 0.0215,
          lines: sx < 0 ? 12 : 7,
          h: 0.0048,
          z: -0.0062,
          color: (i) => (i % 5 === 4 ? toneHex(WAX_SCRATCH, -0.06) : WAX_SCRATCH),
          word: [0.012, 0.03, 0.007],
          ragged: 0.25,
          lastTo: 0.5,
        });
        // the owner's name inked on the back of the outer leaf
        if (sx > 0) script(g, G.child([xc, 0, -T - 0.0002], [0, Math.PI, 0]), { x0: -0.06, x1: 0.06, top: H * 0.62, pitch: 0.024, lines: 2, h: 0.007, z: 0, color: SEPIA, word: [0.02, 0.045, 0.01], lastTo: 0.6 });
      }
      // three loops of waxed cord through the drilled edges make the hinge
      for (const y of [0.055, 0.16, 0.265]) {
        g.ring([hinge[0], y, hinge[2] - 0.006], [0, 1, 0], 0.013, 0.0042, { color: g.tone(PAL.hemp, 0.04), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 12 });
      }
      // the thong that ties the pair shut, hanging loose from the hinge
      g.cord(
        [
          [0.002, 0.16, hinge[2] + 0.008],
          [0.006, 0.07, hinge[2] + 0.014],
          [0.014, 0.008, hinge[2] + 0.04],
          [0.06, 0.005, 0.02],
          [0.03, 0.005, 0.075],
          [-0.05, 0.005, 0.1],
        ],
        0.0036,
        { color: PAL.rawhide, materialType: MAT_LEATHER, plumMask: 0.2, segs: 26 }
      );
      g.blob([-0.054, 0.006, 0.101], [0.008, 0.006, 0.008], { color: PAL.rawhide, materialType: MAT_LEATHER, plumMask: 0.2, segs: 6 });
      stylus(g, [-0.17, 0.0085, 0.135], [0.15, 0.0085, 0.115], 0.0085);
    },
  },

  // A book of the old kind: papyrus wound on two cedar rods, opened at two columns of script between the
  // read part and the part to come, the crimson title tag hanging from the top of the roll.
  papyrus_scroll: {
    view: { yaw: 0.3, pitch: 0.36 },
    build: (g) => {
      const Y0 = 0.042;
      const Y1 = 0.33;
      const L = { x: -0.165, r: 0.045 };
      const R = { x: 0.17, r: 0.03 };
      const zAt = (x: number): number => {
        const u = clamp((x - L.x) / (R.x - L.x), 0, 1);
        return lerp(-L.r, -R.r, u) - 0.02 * Math.sin(Math.PI * u) + 0.004 * Math.sin(u * 9);
      };
      const STAIN = col("#9a8258");
      // the open sheet, written side to the reader: the strips of the recto run the length of the roll
      g.patch(
        36,
        28,
        (u, v, out) => {
          const x = lerp(L.x, R.x, u);
          const fray = (v === 0 || v === 1 ? 1 : 0) * 0.005 * (vnoise(u * 34, v * 3, 5) - 0.3);
          out.set(x, lerp(Y0 + 0.004, Y1 - 0.004, v) + (v === 0 ? fray : -fray), zAt(x));
        },
        {
          color: ITEM_PAL.papyrus,
          materialType: MAT_TEXTILE,
          thickness: 0.004,
          innerColor: ITEM_PAL.papyrusDark,
          plumMask: 0.15,
          paint: (u, v) => {
            const c = papyrusTone(v, 14, 6);
            // the pasted joins of sheet to sheet, a water stain in one corner, the edges browned and frayed
            if (Math.abs(u - 0.36) < 0.016 || Math.abs(u - 0.74) < 0.016) c.multiplyScalar(0.9);
            c.lerp(STAIN, smoothstep(0.55, 0.2, Math.hypot((u - 0.9) * 1.2, v - 0.05)) * 0.5);
            return c.lerp(STAIN, (1 - smoothstep(0, 0.07, Math.min(v, 1 - v))) * 0.55);
          },
        }
      );
      for (const [x0, x1, n] of [
        [-0.108, -0.006, 14],
        [0.016, 0.128, 9],
      ] as const) {
        script(g, HOME, { x0, x1, top: 0.305, pitch: 0.0168, lines: n, h: 0.0046, z: (x) => zAt(x), color: SEPIA, word: [0.008, 0.022, 0.006], lastTo: 0.55 });
      }
      bookRoll(g, [L.x, 0, 0], L.r, Y0, Y1, 3, ITEM_PAL.papyrus, { core: 0.011 });
      bookRoll(g, [R.x, 0, 0], R.r, Y0 + 0.002, Y1 - 0.003, 8, toneHex(ITEM_PAL.papyrus, -0.03), { core: 0.011 });
      for (const roll of [L, R]) {
        umbilicus(g, roll.x, 0, Y1, 1, CEDAR);
        umbilicus(g, roll.x, 0, Y0, -1, CEDAR);
      }
      // the title tag: a slip stained crimson, pasted to the roll's edge so it hangs clear on the shelf
      g.cord(
        [
          [L.x - 0.03, Y1 - 0.004, 0.028],
          [L.x - 0.052, Y1 + 0.006, 0.034],
          [L.x - 0.068, Y1 - 0.03, 0.036],
        ],
        0.0022,
        { color: PAL.linen, materialType: MAT_HAIR, plumMask: 0.15 }
      );
      const TAG = new Rig([L.x - 0.072, Y1 - 0.075, 0.036], [0, 0.3, 0.12]);
      g.box(0.042, 0.09, 0.005, 0.002, { color: PAL.madder, topColor: PAL.madderBright, bottomColor: PAL.madderDark, materialType: MAT_TEXTILE, pos: TAG.pos, rot: TAG.rot, plumMask: 0.15 });
      for (const y of [0.018, 0.002, -0.014]) cut(g, TAG, -0.012, y, 0.01 + (y > 0 ? 0.003 : -0.004), y, 0.0032, 0.0045, ITEM_PAL.parchment);
    },
  },

  // The book-bucket carried behind an advocate: a round leather box, lid thrown back on its strap, five
  // rolls standing in it with their title tags hung over the rim.
  scroll_case_capsa: {
    view: { yaw: 0.45, pitch: 0.36 },
    build: (g) => {
      const R = 0.125;
      const HB = 0.25;
      const HIDE = col(PAL.leather);
      const HIDE_L = col(PAL.leatherLight);
      const HIDE_D = col(PAL.leatherDark);
      const hide = (th: number, y: number): THREE.Color =>
        HIDE.clone()
          .lerp(HIDE_L, smoothstep(0.5, 0.85, ringNoise(th, 5, y * 22, 3)) * 0.55)
          .lerp(HIDE_D, ringNoise(th, 2.2, y * 8, 8) * 0.5);
      turned(
        g,
        [
          [0, 0.004],
          [R - 0.012, 0.004],
          [R - 0.002, 0.012],
          [R, 0.04],
          [R + 0.002, 0.13],
          [R, HB - 0.01],
          [R + 0.003, HB],
        ],
        {
          color: PAL.leather,
          materialType: MAT_LEATHER,
          segs: 30,
          rows: 20,
          wobble: 0.012,
          thickness: 0.009,
          innerColor: PAL.leatherDark,
          plumMask: 0.3,
          paint: (_v, th, y) => hide(th, y).lerp(HIDE_D, smoothstep(0.06, 0, y) * 0.5),
        }
      );
      // a stitched band round the mouth and another round the foot
      for (const [y0, y1] of [
        [HB - 0.05, HB - 0.006],
        [0.01, 0.05],
      ] as const) {
        turned(
          g,
          [
            [R + 0.002, y0],
            [R + 0.007, y0 + 0.004],
            [R + 0.007, y1 - 0.004],
            [R + 0.002, y1],
          ],
          { color: g.tone(PAL.leatherDark, 0.03), topColor: PAL.leather, materialType: MAT_LEATHER, segs: 36, rows: 6, smooth: false, wobble: 0.012, plumMask: 0.3 }
        );
        for (let i = 0; i < 30; i++) {
          const a = (i / 30) * TAU + 0.1;
          for (const y of [y0 + 0.008, y1 - 0.008]) {
            g.slab(0.012, 0.0035, 0.003, { color: PAL.linen, materialType: MAT_HAIR, pos: [Math.sin(a) * (R + 0.0085), y, Math.cos(a) * (R + 0.0085)], rot: [0, a, 0], plumMask: 0.1 });
          }
        }
      }
      // the side seam, laced with a thong
      const seamA = 1.05;
      g.cord(
        [
          [Math.sin(seamA) * (R + 0.004), 0.052, Math.cos(seamA) * (R + 0.004)],
          [Math.sin(seamA) * (R + 0.006), 0.13, Math.cos(seamA) * (R + 0.006)],
          [Math.sin(seamA) * (R + 0.004), HB - 0.052, Math.cos(seamA) * (R + 0.004)],
        ],
        0.004,
        { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.3 }
      );
      for (let k = 0; k < 7; k++) {
        const y = 0.064 + k * 0.021;
        g.slab(0.02, 0.004, 0.004, { color: PAL.rawhide, materialType: MAT_LEATHER, pos: [Math.sin(seamA) * (R + 0.007), y, Math.cos(seamA) * (R + 0.007)], rot: [0, seamA, k % 2 ? 0.5 : -0.5], plumMask: 0.15 });
      }
      // lock plate and the hasp that drops over it
      g.box(0.05, 0.052, 0.006, 0.002, { color: PAL.brass, topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, pos: [0, 0.13, R + 0.004], plumMask: 0.15, bevelBoost: 1.3 });
      g.slab(0.008, 0.016, 0.002, { color: PAL.blackened, materialType: MAT_METAL, pos: [0, 0.124, R + 0.0075], plumMask: 0.1 });
      for (const [ex, ey] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        g.rivet([ex * 0.018, 0.13 + ey * 0.019, R + 0.007], [0, 0, 1], 0.004, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      g.ribbon(
        [
          [0, HB - 0.012, R + 0.008],
          [0, HB - 0.06, R + 0.009],
          [0, 0.158, R + 0.009],
        ],
        [0, 0, 1],
        0.024,
        0.004,
        { color: g.tone(PAL.leatherDark, 0.03), materialType: MAT_LEATHER, plumMask: 0.3, samples: 6 }
      );
      g.ring([0, 0.15, R + 0.012], [0, 0, 1], 0.011, 0.0035, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5, segs: 10 });
      // the lid, thrown back on its hinge strap: its hollow faces the reader
      const LID = new Rig([0, HB + 0.005, -(R + 0.004)], [-1.85, 0, 0]);
      turned(
        g,
        [
          [R + 0.012, -0.03],
          [R + 0.014, -0.004],
          [R + 0.006, 0.006],
          [R * 0.5, 0.02],
          [0, 0.024],
        ],
        {
          color: PAL.leather,
          materialType: MAT_LEATHER,
          segs: 28,
          rows: 12,
          wobble: 0.012,
          thickness: 0.008,
          innerColor: toneHex(PAL.leatherDark, 0.03),
          pos: LID.p(0, 0, R + 0.004),
          rot: LID.rot,
          plumMask: 0.3,
          paint: (_v, th, y) => hide(th, y + 1),
        }
      );
      g.ribbon([[0, HB - 0.07, -(R + 0.007)], [0, HB + 0.002, -(R + 0.014)], LID.p(0, 0.014, 0.06)], [0, 0.3, -1], 0.034, 0.004, { color: g.tone(PAL.leatherDark, 0.03), materialType: MAT_LEATHER, plumMask: 0.3, samples: 8 });
      g.cord([LID.p(-0.034, 0.022, R + 0.004), LID.p(-0.02, 0.05, R + 0.004), LID.p(0.02, 0.05, R + 0.004), LID.p(0.034, 0.022, R + 0.004)], 0.006, { color: PAL.leatherDark, topColor: PAL.leather, materialType: MAT_LEATHER, plumMask: 0.3, segs: 12, sides: 6 });
      // the rolls, each wound to its own thickness, the tallest in the middle
      const rolls: readonly (readonly [number, number, number, number])[] = [
        [-0.045, -0.045, 0.036, 0.385],
        [0.05, -0.04, 0.033, 0.36],
        [0.002, 0.004, 0.026, 0.405],
        [-0.055, 0.045, 0.033, 0.335],
        [0.045, 0.05, 0.034, 0.35],
      ];
      rolls.forEach(([x, z, r, top], k) => {
        bookRoll(g, [x, 0, z], r, 0.15, top, k * 3 + 1, g.tone(ITEM_PAL.papyrus, 0.045), { segs: 14, rows: 18, core: 0.009 });
        turned(
          g,
          [
            [0.009, top - 0.004],
            [0.009, top + 0.006],
            [0.015, top + 0.011],
            [0.013, top + 0.021],
            [0, top + 0.024],
          ],
          { color: k % 2 ? CEDAR : PAL.bone, topColor: k % 2 ? toneHex(CEDAR, 0.06) : PAL.boneBright, materialType: MAT_ORGANIC, segs: 10, rows: 10, wobble: 0.01, pos: [x, 0, z], plumMask: 0.2 }
        );
      });
      // three title tags hung out over the rim on their threads
      for (const [k, a, color] of [
        [3, -0.62, ITEM_PAL.parchment],
        [4, 0.42, PAL.madder],
        [1, 1.5, PAL.linen],
      ] as const) {
        const [x, z, r, top] = rolls[k];
        const out: V3 = [Math.sin(a), 0, Math.cos(a)];
        g.cord(
          [
            [x + out[0] * r * 0.9, top - 0.004, z + out[2] * r * 0.9],
            [out[0] * (R + 0.004), HB + 0.01, out[2] * (R + 0.004)],
            [out[0] * (R + 0.014), HB - 0.03, out[2] * (R + 0.014)],
          ],
          0.002,
          { color: PAL.linen, materialType: MAT_HAIR, plumMask: 0.15 }
        );
        const TAG = new Rig([out[0] * (R + 0.013), HB - 0.062, out[2] * (R + 0.013)], [0, a, k === 4 ? 0.1 : -0.08]);
        g.box(0.034, 0.066, 0.004, 0.0015, { color, bottomColor: toneHex(color, -0.08), materialType: MAT_TEXTILE, pos: TAG.pos, rot: TAG.rot, plumMask: 0.15 });
        for (const y of [0.014, 0, -0.014]) cut(g, TAG, -0.01, y, 0.009, y, 0.0028, 0.0038, color === PAL.madder ? ITEM_PAL.parchment : SEPIA);
      }
      // rings at the sides and the shoulder strap, fallen in a loop on the table
      for (const sx of [-1, 1] as const) {
        g.box(0.01, 0.04, 0.034, 0.003, { color: PAL.leatherDark, materialType: MAT_LEATHER, pos: [sx * (R + 0.006), 0.196, 0], plumMask: 0.3 });
        g.ring([sx * (R + 0.02), 0.186, 0], [0, 0, 1], 0.017, 0.005, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.2, sides: 6, segs: 12 });
      }
      g.ribbon(
        [
          [-(R + 0.022), 0.172, 0.004],
          [-(R + 0.055), 0.11, 0.03],
          [-(R + 0.045), 0.03, 0.085],
          [-0.085, 0.008, 0.175],
          [0.02, 0.006, 0.2],
          [0.115, 0.008, 0.165],
          [R + 0.045, 0.03, 0.08],
          [R + 0.055, 0.11, 0.03],
          [R + 0.022, 0.172, 0.004],
        ],
        (t) => [Math.sin((t - 0.5) * 2.4), 0.6, 0.7],
        0.024,
        0.005,
        { color: PAL.leather, materialType: MAT_LEATHER, plumMask: 0.3, samples: 36 }
      );
    },
  },

  // The new kind of book: parchment gatherings sewn on thongs between two boards, bound in crimson
  // leather, brass at the corners, a gilt boss on each, two straps to clasp it shut.
  parchment_codex: {
    view: { yaw: -0.62, pitch: 0.36 },
    build: (g) => {
      const WB = 0.25;
      const HB = 0.35;
      const TB = 0.016;
      const TT = 0.07;
      const zf = TT / 2;
      const HIDE = mixHex(PAL.madder, PAL.madderDark, 0.45);
      const RED = col(HIDE);
      const RED_D = col(toneHex(HIDE, -0.07));
      const TAN = col(PAL.leatherLight);
      const bands = [0.14, 0.38, 0.62, 0.86].map((f) => f * HB);
      for (const sz of [1, -1] as const) {
        const G = new Rig([0, 0, sz * zf], [0, sz > 0 ? 0 : Math.PI, 0]);
        const spine = -sz; // the local side the spine is on
        tabula(g, G, WB, HB, TB, TB, 12, 16, 0.012, {
          color: HIDE,
          materialType: MAT_LEATHER,
          plumMask: 0.25,
          // the dye rubbed through to the tan hide at the corners and along the edges, dark where hands hold it
          paint: (u, v, p) => {
            const e = Math.min(u, 1 - u, v, 1 - v);
            const corner = (1 - smoothstep(0, 0.22, Math.min(u, 1 - u))) * (1 - smoothstep(0, 0.16, Math.min(v, 1 - v)));
            return RED.clone()
              .lerp(RED_D, vnoise(p.x * 9, p.y * 9, 3) * 0.7)
              .lerp(TAN, clamp((1 - smoothstep(0, 0.08, e)) * 0.45 * (0.4 + 0.6 * vnoise(u * 14, v * 14, 5)) + corner * 0.5, 0, 0.7));
          },
        });
        // blind-tooled fillets: a frame, and a lozenge about the centre boss
        const tool = toneHex(HIDE, -0.11);
        const z = TB + 0.0004;
        const fx = WB / 2 - 0.04;
        const fy0 = 0.04;
        const fy1 = HB - 0.04;
        for (const d of [0, 0.008]) {
          cut(g, G, -fx + d, fy0 + d, fx - d, fy0 + d, z, 0.003, tool, MAT_LEATHER);
          cut(g, G, -fx + d, fy1 - d, fx - d, fy1 - d, z, 0.003, tool, MAT_LEATHER);
          cut(g, G, -fx + d, fy0 + d, -fx + d, fy1 - d, z, 0.003, tool, MAT_LEATHER);
          cut(g, G, fx - d, fy0 + d, fx - d, fy1 - d, z, 0.003, tool, MAT_LEATHER);
        }
        for (const [ax, ay, bx, by] of [
          [0, fy1 - 0.008, fx - 0.008, HB / 2],
          [fx - 0.008, HB / 2, 0, fy0 + 0.008],
          [0, fy0 + 0.008, -fx + 0.008, HB / 2],
          [-fx + 0.008, HB / 2, 0, fy1 - 0.008],
        ] as const) {
          cut(g, G, ax, ay, bx, by, z, 0.003, tool, MAT_LEATHER);
        }
        // brass corners folded round the board, a gilt boss on each to keep the leather off the desk
        for (const ex of [-1, 1] as const) {
          for (const ey of [-1, 1] as const) {
            const cx = ex * (WB / 2 - 0.021);
            const cy = HB / 2 + ey * (HB / 2 - 0.021);
            g.box(0.05, 0.05, TB + 0.007, 0.004, { color: g.tone(PAL.brass, 0.03), topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, pos: G.p(cx, cy, TB / 2), rot: G.rot, plumMask: 0.15, bevelBoost: 1.3 });
            g.rivet(G.p(cx - ex * 0.004, cy - ey * 0.004, TB + 0.003), G.d(0, 0, 1), 0.013, { color: PAL.gilt, topColor: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.011 });
          }
        }
        g.box(0.046, 0.046, 0.004, 0.0015, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: G.p(0, HB / 2, TB + 0.0015), rot: G.r([0, 0, Math.PI / 4]), plumMask: 0.15, bevelBoost: 1.3 });
        g.rivet(G.p(0, HB / 2, TB + 0.003), G.d(0, 0, 1), 0.019, { color: PAL.gilt, topColor: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.015 });
        // the sewing thongs laced into the board show as ridges under the leather
        for (const y of bands) {
          g.box(0.05, 0.014, 0.006, 0.003, { color: toneHex(HIDE, 0.05), materialType: MAT_LEATHER, pos: G.p(spine * (WB / 2 - 0.03), y, TB), rot: G.rot, plumMask: 0.25, bevelBoost: 1.4 });
        }
      }
      // the gatherings: seven of them, each its own skin, the fore-edge hollowed by the binder's plough
      const WT = WB - 0.016;
      const HT = HB - 0.016;
      for (let k = 0; k < 7; k++) {
        const hollow = 1 - Math.pow((k - 3) / 3, 2);
        const tone = g.tone(ITEM_PAL.parchment, 0.045);
        g.box(WT, HT - (k % 2) * 0.003, TT / 7 - 0.0012, 0.003, { color: tone, topColor: toneHex(tone, -0.07), bottomColor: toneHex(tone, -0.1), materialType: MAT_TEXTILE, pos: [-0.006 - 0.005 * hollow, 0.008 + HT / 2, -zf + (k + 0.5) * (TT / 7)], plumMask: 0.15 });
      }
      // the spine: leather drawn over the four thongs, rubbed tan on every band
      g.patch(
        8,
        44,
        (u, v, out) => {
          const y = v * HB;
          let rib = 0;
          for (const b of bands) rib += Math.exp(-Math.pow((y - b) / 0.009, 2));
          out.set(-WB / 2 - 0.002 - (0.013 + 0.006 * rib) * Math.sin(Math.PI * clamp(u, 0.02, 0.98)), 0.004 + y * 0.98, lerp(-(zf + TB), zf + TB, u));
        },
        {
          color: HIDE,
          materialType: MAT_LEATHER,
          thickness: 0.012,
          plumMask: 0.25,
          paint: (_u, v) => {
            let rib = 0;
            for (const b of bands) rib += Math.exp(-Math.pow((v * HB - b) / 0.009, 2));
            return RED.clone().lerp(RED_D, 0.5).lerp(TAN, clamp(rib * 0.6 + (1 - smoothstep(0, 0.04, Math.min(v, 1 - v))) * 0.5, 0, 0.7));
          },
          crease: (_u, v) => {
            let groove = 0;
            for (const b of bands) groove += Math.exp(-Math.pow((Math.abs(v * HB - b) - 0.014) / 0.005, 2));
            return -0.4 * groove;
          },
        }
      );
      // headbands
      for (const y of [0.008 + HT + 0.001, 0.009]) {
        g.cord(
          [
            [-WB / 2 + 0.01, y, -zf + 0.004],
            [-WB / 2 + 0.006, y, 0],
            [-WB / 2 + 0.01, y, zf - 0.004],
          ],
          0.0055,
          { color: PAL.linen, topColor: PAL.madder, materialType: MAT_HAIR, plumMask: 0.15, segs: 8 }
        );
      }
      // two clasps: a strap from the back board round the fore-edge to a pin on the front
      for (const y of [0.1, 0.25]) {
        g.ribbon(
          [
            [WB / 2 - 0.075, y, -(zf + TB + 0.001)],
            [WB / 2 - 0.02, y, -(zf + TB + 0.002)],
            [WB / 2 + 0.005, y, -zf * 0.6],
            [WB / 2 + 0.005, y, zf * 0.6],
            [WB / 2 - 0.02, y, zf + TB + 0.002],
            [WB / 2 - 0.05, y, zf + TB + 0.002],
          ],
          (t) => {
            const a = lerp(-Math.PI / 2, Math.PI / 2, smoothstep(0.12, 0.88, t));
            return [Math.cos(a), 0, Math.sin(a)];
          },
          0.024,
          0.004,
          { color: g.tone(PAL.leatherDark, 0.03), materialType: MAT_LEATHER, plumMask: 0.3, samples: 20 }
        );
        g.box(0.032, 0.03, 0.005, 0.0015, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [WB / 2 - 0.06, y, zf + TB + 0.007], plumMask: 0.15, bevelBoost: 1.3 });
        g.rivet([WB / 2 - 0.066, y, zf + TB + 0.009], [0, 0, 1], 0.006, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
        g.box(0.03, 0.03, 0.004, 0.0015, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [WB / 2 - 0.078, y, -(zf + TB + 0.005)], plumMask: 0.15, bevelBoost: 1.3 });
        g.rivet([WB / 2 - 0.078, y, -(zf + TB + 0.007)], [0, 0, -1], 0.005, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
    },
  },

  // The scribe's kit: a cast bronze pot of soot ink, its little lid tipped back, a run of ink down its
  // side, a reed pen standing in the well and another cut and ready beside it.
  inkwell_reed_pen: {
    view: { yaw: 0.5, pitch: 0.4 },
    build: (g) => {
      const BRZ = col(mixHex(PAL.bronze, PAL.bronzeDark, 0.75));
      const BRZ_B = col(mixHex(PAL.bronze, PAL.bronzeBright, 0.1));
      const BRZ_D = col(PAL.bronzeDark);
      const INKC = col(ITEM_PAL.ink);
      const SILVER = col(PAL.tin);
      const off = (th: number, a: number): number => Math.atan2(Math.sin(th - a), Math.cos(th - a));
      turned(
        g,
        [
          [0, 0.004],
          [0.094, 0.004],
          [0.105, 0.01],
          [0.107, 0.024],
          [0.099, 0.033],
          [0.099, 0.05],
          [0.104, 0.055],
          [0.104, 0.062],
          [0.099, 0.067],
          [0.1, 0.095],
          [0.099, 0.123],
          [0.104, 0.128],
          [0.104, 0.135],
          [0.099, 0.14],
          [0.099, 0.152],
          [0.107, 0.16],
          [0.109, 0.178],
          [0.1, 0.19],
          [0.07, 0.195],
          [0.046, 0.19],
          [0.037, 0.182],
          [0.035, 0.12],
          [0.035, 0.08],
          [0, 0.078],
        ],
        {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          segs: 48,
          rows: 92,
          wobble: 0,
          plumMask: 0.2,
          paint: (_v, th, y, r) => {
            const c = BRZ.clone()
              .lerp(BRZ_B, ringNoise(th, 3, y * 9, 2) * 0.4 + 0.1 * smoothstep(0.15, 0.2, y))
              .lerp(BRZ_D, ringNoise(th, 2, y * 5, 7) * 0.4 + smoothstep(0.04, 0, y) * 0.4);
            if (y > 0.152 && y < 0.19) c.lerp(BRZ_B, 0.55); // the shoulder ring, rubbed ochre
            if (y < 0.034) c.lerp(BRZ_D, 0.5);
            // a band of silver wire let into the wall between the two mouldings: a running dog-tooth
            if (y > 0.076 && y < 0.114 && r > 0.09) {
              const f = ((th / TAU) * 14 + 100) % 1;
              if (y - 0.078 < Math.abs(f - 0.5) * 2 * 0.034 && y > 0.078) c.lerp(SILVER, 0.8);
            }
            // inside the well, round its lip, and where a loaded pen has dripped down the wall: ink
            if (r < 0.05 && y > 0.07) c.lerp(INKC, 0.92);
            c.lerp(INKC, clamp(smoothstep(0.075, 0.045, r) * (y > 0.17 ? 1 : 0) + Math.exp(-Math.pow(off(th, 0.5) / (0.07 + (0.2 - y) * 0.25), 2)) * smoothstep(0.03, 0.17, y) * (r > 0.06 ? 0.85 : 0), 0, 0.92));
            return c;
          },
        }
      );
      turned(g, [[0, 0.1], [0.036, 0.1]], { color: ITEM_PAL.ink, materialType: MAT_GLASS, segs: 12, rows: 1, wobble: 0, smooth: false, plumMask: 0.1 });
      // the lid on its hinge, tipped back, its underside black
      const LID = new Rig([-0.03, 0.197, -0.05], [-1.9, 0.5, 0]);
      turned(
        g,
        [
          [0, 0],
          [0.046, 0],
          [0.05, 0.004],
          [0.046, 0.009],
          [0.02, 0.012],
          [0.011, 0.018],
          [0.016, 0.026],
          [0.008, 0.032],
          [0, 0.033],
        ],
        { color: PAL.bronze, materialType: MAT_BRONZE, segs: 20, rows: 24, wobble: 0, scale: [1.55, 1.55, 1.55], pos: LID.p(0, 0, 0.05), rot: LID.rot, plumMask: 0.2, paint: (v) => (v < 0.15 ? INKC.clone().lerp(BRZ_D, 0.3) : BRZ.clone().lerp(BRZ_B, 0.3 + 0.4 * smoothstep(0.6, 1, v))) }
      );
      g.rod(LID.p(-0.02, 0.002, 0), LID.p(0.02, 0.002, 0), 0.006, 0.006, { color: PAL.bronzeDark, topColor: PAL.bronze, materialType: MAT_BRONZE, plumMask: 0.2, sides: 6 });
      // two rings to hang it from the belt
      for (const sx of [-1, 1] as const) {
        g.box(0.014, 0.03, 0.03, 0.004, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, pos: [sx * 0.108, 0.168, 0], plumMask: 0.2, bevelBoost: 1.3 });
        g.ring([sx * 0.124, 0.152, 0], [0, 0, 1], 0.018, 0.005, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.2, sides: 6, segs: 12 });
      }
      reedPen(g, [-0.022, 0.098, 0.006], [0.172, 0.418, -0.02], 0.0095);
      reedPen(g, [-0.185, 0.0095, 0.165], [0.13, 0.0095, 0.185], 0.009);
    },
  },

  // A letter of favour: a folded sheet tied across with cord, the knot buried under a great seal of
  // crimson wax pressed with the patron's signet, the ribbon ends hanging below.
  wax_seal: {
    view: { yaw: 0.4, pitch: 0.4 },
    build: (g) => {
      const W = 0.36;
      const H = 0.24;
      const T = 0.028;
      const LEAN = 0.55;
      const G = new Rig([0, 0, 0.05], [-LEAN, 0, 0]);
      const face = (x: number, y: number): number => T + 0.007 * Math.cos((x / W) * Math.PI) * Math.sin(clamp(y / H, 0, 1) * Math.PI);
      const skin = vellum(ITEM_PAL.parchment, 4, 0.55);
      g.patch(
        18,
        12,
        (u, v, out) => {
          const [x, y] = roundRect(u, v, W, H, 0.01);
          out.set(x, y + H / 2, face(x, y + H / 2));
        },
        { ...G.place, color: ITEM_PAL.parchment, materialType: MAT_TEXTILE, thickness: T, plumMask: 0.15, paint: skin }
      );
      // the upper third folded down over the rest: its edge is what the seal holds shut
      const flapY = (x: number): number => H * 0.5 - 0.014 * Math.cos((x / W) * Math.PI);
      g.patch(
        18,
        5,
        (u, v, out) => {
          const x = (u - 0.5) * (W - 0.004);
          const y = lerp(flapY(x), H - 0.002, v);
          out.set(x, y, face(x, y) + 0.0035);
        },
        { ...G.place, color: toneHex(ITEM_PAL.parchment, 0.02), materialType: MAT_TEXTILE, thickness: 0.003, plumMask: 0.15, paint: vellum(toneHex(ITEM_PAL.parchment, 0.02), 9, 0.4), crease: (_u, v) => (v < 0.2 ? 0.3 : 0) }
      );
      // the leaves of the fold show at the two ends
      for (const sx of [-1, 1] as const) {
        for (const z of [T * 0.36, T * 0.68]) cut(g, G.child([sx * (W / 2 + 0.0004), 0, 0], [0, (sx * Math.PI) / 2, 0]), -sx * z - 0.001, 0.012, -sx * z - 0.001, H - 0.012, 0, 0.0028, toneHex(ITEM_PAL.parchment, -0.2));
      }
      // address in two hands
      script(g, G, { x0: -0.16, x1: -0.085, top: 0.205, pitch: 0.02, lines: 2, h: 0.0052, z: (x, y) => face(x, y) + 0.0035, color: SEPIA, word: [0.012, 0.03, 0.007], lastTo: 0.7 });
      script(g, G, { x0: 0.085, x1: 0.16, top: 0.068, pitch: 0.02, lines: 2, h: 0.0052, z: face, color: SEPIA, word: [0.012, 0.03, 0.007], lastTo: 0.6 });
      // cord: once round the packet, once down its face, crossing under the wax
      const sy = H * 0.47;
      g.cord(
        [G.p(-W / 2 - 0.004, sy, -0.003), G.p(-W / 2 - 0.005, sy, T + 0.002), G.p(-0.08, sy, face(-0.08, sy) + 0.006), G.p(0.08, sy, face(0.08, sy) + 0.006), G.p(W / 2 + 0.005, sy, T + 0.002), G.p(W / 2 + 0.004, sy, -0.003)],
        0.0042,
        { color: g.tone(PAL.hemp, 0.03), bottomColor: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, segs: 24 }
      );
      g.cord([G.p(0.004, H + 0.004, T * 0.4), G.p(0.004, H - 0.01, T + 0.008), G.p(0, sy, face(0, sy) + 0.007), G.p(-0.004, 0.012, T + 0.006), G.p(-0.004, 0.001, T * 0.6)], 0.0042, {
        color: g.tone(PAL.hemp, 0.03),
        bottomColor: PAL.hempDark,
        materialType: MAT_HAIR,
        plumMask: 0.2,
        segs: 20,
      });
      // the ribbon ends, out from under the wax and off the foot of the letter onto the table
      const foot = G.p(0, 0, T);
      for (const [x0, x1, x2] of [
        [-0.016, -0.05, -0.085],
        [0.018, 0.034, 0.05],
      ] as const) {
        g.ribbon(
          [G.p(x0, sy - 0.02, face(x0, sy) + 0.005), G.p(lerp(x0, x1, 0.5), 0.05, T + 0.006), G.p(x1, 0.006, T + 0.004), [x1 * 1.1, 0.004, foot[2] + 0.04], [x2, 0.003, foot[2] + (x0 < 0 ? 0.105 : 0.085)]],
          (t) => (t < 0.55 ? G.d(0, 0, 1) : [0, 1, 0.2]),
          0.03,
          0.003,
          { color: g.tone(PAL.madderDark, 0.03), materialType: MAT_TEXTILE, plumMask: 0.15, samples: 18 }
        );
      }
      // the seal: a cake of wax squeezed out round the signet, the device standing in its hollow
      const S = G.child([0, sy, face(0, sy) + 0.006]);
      const WAX = col(SEAL);
      const WAX_D = col(SEAL_DARK);
      const WAX_L = col(toneHex(SEAL, 0.07));
      turned(
        g,
        [
          [0, 0],
          [0.056, 0],
          [0.065, 0.005],
          [0.064, 0.012],
          [0.053, 0.0175],
          [0.045, 0.013],
          [0.041, 0.008],
          [0, 0.0085],
        ],
        {
          color: SEAL,
          materialType: MAT_SKIN_CLAY,
          segs: 30,
          rows: 28,
          wobble: 0.04,
          pos: S.pos,
          rot: S.r([Math.PI / 2, 0, 0]),
          plumMask: 0.15,
          relief: (v, th) => (v < 0.5 ? 0.009 * (ringNoise(th, 2.6, 0, 3) - 0.35) * smoothstep(0, 0.2, v) : 0),
          paint: (v, th, _y, r) => WAX.clone().lerp(WAX_D, (r < 0.043 && v > 0.7 ? 0.55 : 0) + ringNoise(th, 3, v * 4, 5) * 0.3).lerp(WAX_L, v > 0.5 && v < 0.66 ? 0.5 : 0),
        }
      );
      // the device: a wreath of pellets about a standing bird
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU + 0.2;
        g.blob(S.p(Math.sin(a) * 0.03, Math.cos(a) * 0.03, 0.009), [0.0048, 0.0048, 0.003], { color: toneHex(SEAL, 0.05), materialType: MAT_SKIN_CLAY, rot: S.rot, plumMask: 0.15, segs: 6 });
      }
      g.blob(S.p(0, -0.002, 0.0095), [0.008, 0.013, 0.0035], { color: toneHex(SEAL, 0.06), materialType: MAT_SKIN_CLAY, rot: S.rot, plumMask: 0.15, segs: 8 });
      for (const sx of [-1, 1] as const) {
        g.blob(S.p(sx * 0.012, 0.004, 0.0095), [0.009, 0.0045, 0.003], { color: toneHex(SEAL, 0.06), materialType: MAT_SKIN_CLAY, rot: S.r([0, 0, sx * 0.5]), plumMask: 0.15, segs: 6 });
      }
      g.blob(S.p(0.003, 0.014, 0.0095), [0.0045, 0.0045, 0.003], { color: toneHex(SEAL, 0.06), materialType: MAT_SKIN_CLAY, rot: S.rot, plumMask: 0.15, segs: 6 });
      // a drop that fell beside it
      g.blob(G.p(0.094, sy - 0.05, face(0.094, sy - 0.05) + 0.002), [0.011, 0.009, 0.004], { color: SEAL_DARK, topColor: SEAL, materialType: MAT_SKIN_CLAY, rot: G.rot, plumMask: 0.15, segs: 7 });
      restBlock(g, 0.05, LEAN, 0.15, 0.1, 0.07);
    },
  },

  // The news of the street: a rough sheet nailed to a weathered board at a crossroads, the heading
  // daubed in red, the rest in a bold black hand, one corner torn loose and curling.
  gossip_scroll: {
    view: { yaw: 0.45, pitch: 0.36 },
    build: (g) => {
      const G = new Rig([0, 0, 0.03], [-0.2, 0, 0]);
      const TP = 0.022;
      const board = mixHex(PAL.oak, WEATHERED, 0.55);
      g.box(0.15, 0.44, TP, 0.006, { color: g.tone(board, 0.04), topColor: toneHex(board, 0.07), bottomColor: toneHex(board, -0.09), materialType: MAT_ORGANIC, pos: G.p(-0.077, 0.22, TP / 2), rot: G.rot, plumMask: 0.3, bevelBoost: 1.2 });
      g.box(0.15, 0.425, TP, 0.006, { color: g.tone(board, 0.04), topColor: toneHex(board, 0.05), bottomColor: toneHex(board, -0.1), materialType: MAT_ORGANIC, pos: G.p(0.077, 0.2125, TP / 2), rot: G.r([0, 0, -0.012]), plumMask: 0.3, bevelBoost: 1.2 });
      for (const y of [0.085, 0.35]) {
        g.box(0.29, 0.036, 0.016, 0.004, { color: g.tone(PAL.oakDark, 0.04), materialType: MAT_ORGANIC, pos: G.p(0, y, -0.008), rot: G.rot, plumMask: 0.3 });
        for (const x of [-0.135, 0.135]) g.rivet(G.p(x, y, TP), G.d(0, 0, 1), 0.007, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.15 });
      }
      strut(g, G, 0, 0.35, PAL.oakDark);
      // the sheet
      const X0 = -0.118;
      const SW = 0.236;
      const Y0 = 0.07;
      const SH = 0.335;
      const curl = (u: number, v: number): number => clamp((u - 0.45) / 0.55, 0, 1) * clamp((0.42 - v) / 0.42, 0, 1);
      const curl2 = (u: number, v: number): number => clamp((0.3 - u) / 0.3, 0, 1) * clamp((0.2 - v) / 0.2, 0, 1);
      const sz = (x: number, y: number): number => {
        const u = (x - X0) / SW;
        const v = (y - Y0) / SH;
        return TP + 0.003 + 0.085 * Math.pow(curl(u, v), 1.6) + 0.03 * Math.pow(curl2(u, v), 1.5) + 0.003 * Math.sin(u * 7 + v * 5);
      };
      const PAP_D = col(ITEM_PAL.papyrusDark);
      const RUST = col("#8a5f44");
      const GREY = col("#b3a78c");
      g.patch(
        26,
        28,
        (u, v, out) => {
          const tear = 0.03 * Math.exp(-Math.pow((v - 0.66) / 0.035, 2)) * smoothstep(0.7, 1, u);
          const ragX = (u === 0 || u === 1 ? 1 : 0) * 0.006 * (vnoise(v * 26, u, 3) - 0.5);
          const ragY = (v === 0 || v === 1 ? 1 : 0) * 0.006 * (vnoise(u * 26, v, 7) - 0.5);
          const x = X0 + u * SW - tear + ragX;
          const y = Y0 + v * SH + ragY + 0.035 * Math.pow(curl(u, v), 2);
          out.set(x, y, sz(X0 + u * SW, Y0 + v * SH));
        },
        {
          ...G.place,
          color: ITEM_PAL.papyrus,
          materialType: MAT_TEXTILE,
          thickness: 0.003,
          innerColor: ITEM_PAL.papyrusDark,
          plumMask: 0.15,
          paint: (u, v) => {
            // sun-greyed, rain-streaked from the top edge, rust run down from each nail
            const c = papyrusTone(u, 11, 4).lerp(GREY, 0.35);
            c.lerp(PAP_D, smoothstep(0.45, 0.85, vnoise(u * 16, v * 1.6, 8)) * 0.45 * smoothstep(0.2, 1, v));
            for (const nu of [0.08, 0.92]) c.lerp(RUST, Math.exp(-Math.pow((u - nu) / 0.045, 2)) * smoothstep(0.55, 0.97, v) * 0.75);
            return c.lerp(PAP_D, (1 - smoothstep(0, 0.07, Math.min(u, 1 - u, v, 1 - v))) * 0.5);
          },
        }
      );
      for (const x of [-0.098, 0.098]) g.rivet(G.p(x, Y0 + SH - 0.014, TP + 0.005), G.d(0, 0, 1), 0.0085, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.15, height: 0.006 });
      const right = (_i: number, y: number): number => {
        const v = (y - Y0) / SH;
        return v > 0.4 ? 0.096 : X0 + SW * Math.min(0.9, 0.45 + 0.1 / Math.max(0.02, (0.42 - v) / 0.42));
      };
      script(g, G, { x0: -0.092, x1: 0.092, top: 0.362, pitch: 0.034, lines: 2, h: 0.016, z: sz, color: (i, k) => toneHex(RUBRIC, (k % 2) * 0.03 - i * 0.02), word: [0.03, 0.06, 0.013], ragged: 0.05, lastTo: 0.75, proud: 0.0006 });
      script(g, G, { x0: -0.096, x1: 0.096, top: 0.292, pitch: 0.027, lines: 7, h: 0.0085, z: sz, color: (i, k) => toneHex(ITEM_PAL.ink, ((i + k) % 3) * 0.03), word: [0.018, 0.044, 0.01], right, ragged: 0.12, lastTo: 0.6, proud: 0.0006 });
      // a hank of the twine the criers tie their bundles with, hung on the nail
      g.cord(
        [G.p(0.1, Y0 + SH - 0.014, TP + 0.011), G.p(0.128, 0.36, TP + 0.012), G.p(0.136, 0.27, TP + 0.008), G.p(0.128, 0.2, TP + 0.008), G.p(0.118, 0.27, TP + 0.012), G.p(0.106, 0.37, TP + 0.014)],
        0.0032,
        { color: g.tone(PAL.hemp, 0.03), materialType: MAT_HAIR, plumMask: 0.2, segs: 24 }
      );
    },
  },

  // A veteran's discharge: two bronze leaves wired face to face, the witnesses' seven seals in a row
  // down the back under their bronze cover, their names engraved either side.
  military_diploma: {
    view: { yaw: 0.45, pitch: 0.4 },
    build: (g) => {
      const W = 0.3;
      const H = 0.36;
      const T = 0.011;
      const LEAN = 0.4;
      const G = new Rig([0, 0, 0.06], [-LEAN, 0, 0]);
      const BRS = col(mixHex(PAL.bronze, PAL.bronzeDark, 0.78));
      const BRS_B = col(mixHex(PAL.bronze, PAL.bronzeBright, 0.2));
      const BRS_D = col(toneHex(PAL.bronzeDark, -0.06));
      const GRN = col(VERDIGRIS_DEEP);
      const brass = (seed: number): PatchSpec["paint"] => (u, v, p) => {
        const e = Math.min(u, 1 - u, v, 1 - v);
        return BRS.clone()
          .lerp(BRS_B, smoothstep(0.35, 0.8, vnoise(p.x * 9, p.y * 9, seed)) * 0.6)
          .lerp(BRS_D, (1 - smoothstep(0, 0.14, e)) * 0.5 + smoothstep(0.6, 0.9, vnoise(p.x * 6 + 3, p.y * 6, seed + 4)) * 0.4)
          .lerp(GRN, smoothstep(0.5, 0.75, vnoise(p.x * 11 + 7, p.y * 11, seed + 9)) * 0.7 * (0.35 + 0.65 * (1 - smoothstep(0, 0.2, e))));
      };
      // the inner leaf, slipped a little askew behind the outer one
      const GB = G.child([0.03, 0.02, 0], [0, 0, -0.07]);
      tabula(g, GB, W, H, T, T, 12, 14, 0.008, { color: mixHex(PAL.bronze, PAL.bronzeDark, 0.78), materialType: MAT_BRONZE, plumMask: 0.2, paint: brass(11), crease: (u, v) => -0.3 * (1 - smoothstep(0, 0.1, Math.min(u, 1 - u, v, 1 - v))) });
      const BK = GB.child([0, 0, 0], [0, Math.PI, 0]);
      const DARK = toneHex(PAL.bronzeDark, -0.08);
      script(g, BK, { x0: -0.128, x1: 0.128, top: 0.33, pitch: 0.0205, lines: 15, h: 0.0042, z: 0, color: BRZ_OCHRE, under: BRZ_SHADE, depth: 0.003, topColor: toneHex(BRZ_OCHRE, 0.2), mat: MAT_BRONZE, word: [0.01, 0.028, 0.006], lastTo: 0.5 });
      // the outer leaf
      const z0 = 2 * T + 0.002;
      tabula(g, G, W, H, z0, T, 12, 14, 0.008, { color: mixHex(PAL.bronze, PAL.bronzeDark, 0.78), materialType: MAT_BRONZE, plumMask: 0.2, paint: brass(2), crease: (u, v) => -0.3 * (1 - smoothstep(0, 0.1, Math.min(u, 1 - u, v, 1 - v))) });
      for (const [ax, ay, bx, by] of [
        [-0.138, 0.012, 0.138, 0.012],
        [-0.138, H - 0.012, 0.138, H - 0.012],
        [-0.138, 0.012, -0.138, H - 0.012],
        [0.138, 0.012, 0.138, H - 0.012],
      ] as const) {
        cut(g, G, ax, ay, bx, by, z0 + 0.0004, 0.0028, DARK, MAT_BRONZE);
      }
      for (const [x0, x1] of [
        [-0.128, -0.042],
        [0.042, 0.128],
      ] as const) {
        script(g, G, { x0, x1, top: 0.332, pitch: 0.0212, lines: 15, h: 0.0042, z: z0, color: BRZ_OCHRE, under: BRZ_SHADE, depth: 0.003, topColor: toneHex(BRZ_OCHRE, 0.2), mat: MAT_BRONZE, word: [0.01, 0.026, 0.006], ragged: 0.3 });
      }
      // the binding wire, twisted, and the seals pressed over it
      g.cord([G.p(0, 0.335, z0 + 0.003), G.p(0.002, 0.2, z0 + 0.003), G.p(-0.001, 0.08, z0 + 0.003), G.p(0, 0.022, z0 + 0.003), G.p(0.004, 0.004, z0 - T * 0.6)], (t) => 0.0034 * (1 + 0.25 * Math.sin(t * 90)), {
        color: PAL.bronzeBright,
        bottomColor: PAL.bronzeDark,
        materialType: MAT_BRONZE,
        plumMask: 0.15,
        segs: 40,
        sides: 5,
      });
      for (let i = 0; i < 7; i++) {
        const y = 0.312 - i * 0.043;
        if (y > 0.15) continue;
        orb(g, G.p((i % 2 ? 1 : -1) * 0.002, y, z0 + 0.004), [0.019, 0.0185, 0.008], {
          color: g.tone("#7c3b31", 0.04),
          topColor: "#96493b",
          materialType: MAT_SKIN_CLAY,
          rot: G.rot,
          nu: 10,
          nv: 6,
          plumMask: 0.15,
          bump: (th) => 0.1 * Math.sin(th * 3 + i),
        });
        g.blob(G.p(0, y, z0 + 0.0105), [0.008, 0.008, 0.003], { color: "#65291f", materialType: MAT_SKIN_CLAY, rot: G.rot, plumMask: 0.15, segs: 6 });
      }
      // the cover: a bronze trough soldered over the upper seals, its foot torn away to show the last three
      g.box(0.054, 0.2, 0.02, 0.005, { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: G.p(0, 0.243, z0 + 0.01), rot: G.rot, plumMask: 0.2, bevelBoost: 1.3 });
      for (const sx of [-1, 1] as const) {
        g.box(0.012, 0.2, 0.004, 0.0015, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, pos: G.p(sx * 0.031, 0.243, z0 + 0.002), rot: G.rot, plumMask: 0.2 });
        for (const y of [0.165, 0.243, 0.32]) g.rivet(G.p(sx * 0.031, y, z0 + 0.004), G.d(0, 0, 1), 0.0042, { color: PAL.tin, materialType: MAT_METAL, plumMask: 0.1 });
      }
      // seal bumps down the cover, and the wire's two loops through the plates' edge
      for (const y of [0.19, 0.243, 0.296]) g.blob(G.p(0, y, z0 + 0.0215), [0.015, 0.015, 0.005], { color: g.tone(BRZ_OCHRE, 0.03), topColor: toneHex(BRZ_OCHRE, 0.08), materialType: MAT_BRONZE, rot: G.rot, plumMask: 0.15, segs: 8 });
      for (const y of [0.09, 0.27]) g.ring(G.p(-W / 2 - 0.004, y, T + 0.002), G.d(0, 1, 0), 0.011, 0.0032, { color: BRZ_OCHRE, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5, segs: 12 });
      // crisp rims: a light rubbed fillet round the outer plate's edge
      for (const ey of [-1, 1] as const) g.box(W + 0.004, 0.006, 0.005, 0.0015, { color: BRZ_OCHRE, topColor: toneHex(BRZ_OCHRE, 0.2), materialType: MAT_BRONZE, pos: G.p(0, H / 2 + ey * (H / 2 - 0.002), z0 + T / 2 + 0.0005), rot: G.rot, plumMask: 0.15 });
      for (const ex of [-1, 1] as const) g.box(0.006, H, 0.005, 0.0015, { color: BRZ_OCHRE, topColor: toneHex(BRZ_OCHRE, 0.2), materialType: MAT_BRONZE, pos: G.p(ex * (W / 2 - 0.001), H / 2, z0 + T / 2 + 0.0005), rot: G.rot, plumMask: 0.15 });
      restBlock(g, 0.06, LEAN, 0.17, 0.12, 0.08);
    },
  },

  // The oldest ledger there is: an oak stick notched for each measure owed, then split down its length,
  // one half to the creditor and one to the debtor, so the notches must agree when the two are laid together.
  tally_stick: {
    view: { yaw: 0.25, pitch: 0.5 },
    build: (g) => {
      const LEAN = 0.38;
      const notches: Notch[] = [
        { x: 0.05, w: 0.03, d: 0.018, flat: true },
        { x: 0.095, w: 0.03, d: 0.018, flat: true },
        { x: 0.14, w: 0.03, d: 0.018, flat: true },
        { x: 0.185, w: 0.016, d: 0.014 },
        { x: 0.21, w: 0.016, d: 0.014 },
        { x: 0.235, w: 0.016, d: 0.014 },
        { x: 0.26, w: 0.016, d: 0.014 },
        { x: 0.295, w: 0.01, d: 0.008 },
        { x: 0.313, w: 0.01, d: 0.008 },
        { x: 0.331, w: 0.01, d: 0.008 },
        { x: 0.349, w: 0.01, d: 0.008 },
        { x: 0.367, w: 0.01, d: 0.008 },
      ];
      // the stock, with the unsplit grip the creditor keeps, leaning on a billet of the same oak
      const STOCK = new Rig([-0.235, 0, -0.03], [0, 0.05, LEAN]);
      tallyHalf(g, STOCK, { x0: 0, x1: 0.5, side: -1, thick: 0.03, h: 0.052, notches, unsplitFrom: 0.405, seed: 3 });
      // the hole in the grip and its thong
      const hole = STOCK.p(0.468, 0.026, 0);
      g.ring(hole, STOCK.d(0, 0, 1), 0.024, 0.0042, { color: PAL.rawhide, materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 14 });
      g.cord([STOCK.p(0.468, 0.0, 0.034), STOCK.p(0.45, -0.04, 0.05), STOCK.p(0.46, -0.085, 0.04)], 0.0036, { color: PAL.rawhide, materialType: MAT_LEATHER, plumMask: 0.2 });
      // the foil, lying split face up in front of it
      const FOIL = new Rig([-0.2, 0.031, 0.125], [Math.PI / 2, 0, -0.14]);
      tallyHalf(g, FOIL, { x0: 0.02, x1: 0.395, side: 1, thick: 0.03, h: 0.052, notches, seed: 9 });
      // the billet
      const bx = -0.235 + 0.05 / Math.tan(LEAN / 2) - 0.004;
      const BARK = col(PAL.walnut);
      const BARK_L = col(mixHex(PAL.oak, WEATHERED, 0.5));
      const HEART = col(PAL.ashBright);
      turned(
        g,
        [
          [0, -0.1],
          [0.043, -0.1],
          [0.05, -0.094],
          [0.05, 0.094],
          [0.043, 0.1],
          [0, 0.1],
        ],
        {
          color: PAL.walnut,
          materialType: MAT_ORGANIC,
          segs: 20,
          rows: 30,
          smooth: false,
          wobble: 0.04,
          pos: [bx, 0.05, -0.02],
          rot: LAID_Z,
          plumMask: 0.3,
          relief: (v, th) => (v > 0.22 && v < 0.78 ? 0.004 * (ringNoise(th, 7, v * 5, 4) - 0.5) : 0),
          paint: (v, th, y, r) => {
            // sawn ends show the rings of the heartwood; the bark is furrowed and lichened
            if (v < 0.2 || v > 0.8) return HEART.clone().lerp(col(PAL.oak), 0.25 + (Math.sin(r * 420) > 0 ? 0.3 : 0));
            return BARK.clone().lerp(BARK_L, smoothstep(0.4, 0.75, ringNoise(th, 7, y * 12, 4)) * 0.7);
          },
        }
      );
    },
  },

  // The reckoner's pocket abacus: a bronze plate slotted in two registers, a bead for five above and four
  // for the ones below in every column, the fractions of the as at the right.
  abacus_roman: {
    view: { yaw: 0.45, pitch: 0.4 },
    build: (g) => {
      const W = 0.46;
      const H = 0.3;
      const T = 0.014;
      const LEAN = 0.45;
      const G = new Rig([0, 0, 0.05], [-LEAN, 0, 0]);
      const BRZ = col(BRZ_UMBER);
      const BRZ_B = col(BRZ_OCHRE);
      const BRZ_D = col(BRZ_SHADE);
      const GRN = col(VERDIGRIS_DEEP);
      tabula(g, G, W, H, T, T, 22, 14, 0.018, {
        color: BRZ_UMBER,
        materialType: MAT_BRONZE,
        plumMask: 0.2,
        // thumbed bright down the columns, dull toward the rim
        paint: (u, v, p) =>
          BRZ.clone()
            .lerp(BRZ_B, smoothstep(0.3, 0.8, vnoise(p.x * 8, p.y * 8, 3)) * 0.5)
            .lerp(BRZ_D, (1 - smoothstep(0, 0.16, Math.min(u, 1 - u, v, 1 - v))) * 0.55 + smoothstep(0.62, 0.9, vnoise(p.x * 5 + 2, p.y * 5, 9)) * 0.4)
            .lerp(GRN, smoothstep(0.55, 0.8, vnoise(p.x * 12 + 3, p.y * 12, 5)) * 0.45 * (0.3 + 0.7 * (1 - smoothstep(0, 0.2, Math.min(u, 1 - u, v, 1 - v))))),
        crease: (u, v) => -0.35 * (1 - smoothstep(0, 0.08, Math.min(u, 1 - u, v, 1 - v))),
      });
      // a raised rim
      for (const ey of [-1, 1] as const) g.box(W - 0.02, 0.013, 0.007, 0.003, { color: g.tone(BRZ_UMBER, 0.03), topColor: BRZ_OCHRE, materialType: MAT_BRONZE, pos: G.p(0, H / 2 + ey * (H / 2 - 0.0085), T + 0.002), rot: G.rot, plumMask: 0.2, bevelBoost: 1.3 });
      for (const ex of [-1, 1] as const) g.box(0.013, H - 0.03, 0.007, 0.003, { color: g.tone(BRZ_UMBER, 0.03), topColor: BRZ_OCHRE, materialType: MAT_BRONZE, pos: G.p(ex * (W / 2 - 0.0085), H / 2, T + 0.002), rot: G.rot, plumMask: 0.2, bevelBoost: 1.3 });
      const SLOT = "#2b2620";
      const bead = (x: number, y: number): void => {
        g.lathe(
          [
            [0.0128, 0],
            [0.0128, 0.0045],
            [0.0105, 0.0095],
            [0.005, 0.012],
            [0, 0.0125],
          ],
          8,
          { color: g.tone(mixHex(BRZ_UMBER, BRZ_OCHRE, 0.4), 0.05), topColor: toneHex(BRZ_OCHRE, 0.05), bottomColor: BRZ_SHADE, materialType: MAT_BRONZE, pos: G.p(x, y, T + 0.0005), rot: G.r([Math.PI / 2, 0, 0]), plumMask: 0.1, bevelBoost: 1.6 }
        );
      };
      const slot = (x: number, y0: number, y1: number): void => {
        g.slab(0.0105, y1 - y0, 0.0012, { color: SLOT, materialType: MAT_METAL, pos: G.p(x, (y0 + y1) / 2, T + 0.0003), rot: G.rot, plumMask: 0.1 });
        for (const y of [y0, y1]) g.slab(0.015, 0.004, 0.0016, { color: PAL.bronzeDark, materialType: MAT_BRONZE, pos: G.p(x, y, T + 0.0004), rot: G.rot, plumMask: 0.1 });
      };
      // a sum half cast: the ones below pushed up to the bar are counted, and so is a five drawn down to it
      const ones = [2, 4, 1, 3, 0, 2, 4, 1];
      const fives = [1, 0, 1, 1, 0, 0, 1, 0];
      for (let k = 0; k < 8; k++) {
        const x = -0.192 + k * 0.047;
        slot(x, 0.034, 0.166);
        slot(x, 0.212, 0.268);
        for (let i = 0; i < 4; i++) bead(x, i < ones[k] ? 0.166 - 0.0135 - i * 0.027 : 0.034 + 0.0135 + (3 - i) * 0.027);
        bead(x, fives[k] ? 0.212 + 0.0135 : 0.268 - 0.0135);
        // the column's numeral, cut on the bar between the registers
        const marks = (k % 3) + 1;
        for (let m = 0; m < marks; m++) {
          const mx = x + (m - (marks - 1) / 2) * 0.007;
          cut(g, G, mx - (m % 2 ? 0.003 : 0), 0.181, mx + (m % 2 ? 0.003 : 0), 0.197, T + 0.0004, 0.0028, SLOT, MAT_BRONZE);
        }
      }
      // the fractions: three short slots
      for (const [y0, y1, n] of [
        [0.212, 0.268, 1],
        [0.122, 0.178, 1],
        [0.034, 0.1, 2],
      ] as const) {
        slot(0.196, y0, y1);
        for (let i = 0; i < n; i++) bead(0.196, y0 + 0.0135 + i * 0.027);
      }
      // a thong through the corner to hang it at the belt
      g.ring(G.p(-0.2, H - 0.002, T / 2), G.d(1, 0, 0), 0.017, 0.004, { color: PAL.rawhide, materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 14 });
      g.cord([G.p(-0.2, H + 0.014, T / 2), G.p(-0.225, H + 0.02, T / 2 - 0.01), G.p(-0.25, H - 0.03, T / 2 - 0.016), G.p(-0.246, H - 0.08, T / 2 - 0.012)], 0.0036, { color: PAL.rawhide, materialType: MAT_LEATHER, plumMask: 0.2 });
      g.blob(G.p(-0.246, H - 0.084, T / 2 - 0.012), [0.007, 0.008, 0.007], { color: PAL.rawhide, materialType: MAT_LEATHER, plumMask: 0.2, segs: 6 });
      restBlock(g, 0.05, LEAN, 0.2, 0.11, 0.075);
    },
  },

  // A grant under the leaden seal: a broad skin of parchment, its first line drawn out tall, the wheel
  // and the monogram at its foot, the foot folded up and the bulla hung from it on crimson silk.
  parchment_charter: {
    view: { yaw: 0.35, pitch: 0.4 },
    build: (g) => {
      const LEAN = 0.2;
      const G = new Rig([0, 0, -0.07], [-LEAN, 0, 0]);
      const HH = 0.31;
      // a skin kept rolled stands in a shallow curve, its upper corners coming forward
      const zs = (x: number, y: number): number => 0.012 + (1.3 + 0.5 * clamp(y / HH, 0, 1)) * x * x + 11 * Math.pow(x, 4) * (0.6 + 0.4 * clamp(y / HH, 0, 1)) - 0.0025 * (Math.exp(-Math.pow((x - 0.085) / 0.008, 2)) + Math.exp(-Math.pow((x + 0.085) / 0.008, 2)) + Math.exp(-Math.pow((y - 0.168) / 0.008, 2)));
      const yb = (x: number): number => -Math.tan(LEAN) * zs(x, 0);
      const skin = vellum(ITEM_PAL.parchment, 7, 0.4);
      const FOLD = col(toneHex(ITEM_PAL.parchment, -0.12));
      g.patch(
        40,
        24,
        (u, v, out) => {
          const x = (u - 0.5) * 0.5;
          const y = lerp(yb(x), HH + 0.004 * Math.sin(u * 11), v);
          out.set(x, y, zs(x, y));
        },
        {
          ...G.place,
          color: ITEM_PAL.parchment,
          materialType: MAT_TEXTILE,
          thickness: 0.004,
          innerColor: toneHex(ITEM_PAL.parchment, -0.09, -0.01),
          plumMask: 0.15,
          // it has lain folded in a chest: the old creases are grey
          paint: (u, v, p) => skin(u, v, p).lerp(FOLD, clamp(Math.exp(-Math.pow((p.x - 0.085) / 0.011, 2)) + Math.exp(-Math.pow((p.x + 0.085) / 0.011, 2)) + Math.exp(-Math.pow((p.y - 0.168) / 0.011, 2)), 0, 1) * 0.55),
        }
      );
      // the plica: the foot folded up double to take the cords
      g.patch(
        40,
        3,
        (u, v, out) => {
          const x = (u - 0.5) * 0.498;
          const y = lerp(yb(x), 0.043 + 0.002 * Math.sin(u * 17), v);
          out.set(x, y, zs(x, y) + 0.0045);
        },
        { ...G.place, color: toneHex(ITEM_PAL.parchment, -0.04, -0.01), materialType: MAT_TEXTILE, thickness: 0.004, plumMask: 0.15, paint: vellum(toneHex(ITEM_PAL.parchment, -0.05, -0.01), 12, 0.3) }
      );
      // the first line in tall drawn-out letters
      for (let x = -0.212; x < 0.21; ) {
        const tall = 0.02 * (0.8 + 0.3 * g.rnd());
        cut(g, G, x, 0.286 - tall / 2, x + (g.rnd() - 0.5) * 0.002, 0.286 + tall / 2, zs(x, 0.286) + 0.0006, 0.0026, SEPIA);
        x += g.rnd() < 0.16 ? 0.016 : 0.0062 + g.rnd() * 0.003;
      }
      script(g, G, { x0: -0.214, x1: 0.214, top: 0.252, pitch: 0.0198, lines: 8, h: 0.0044, z: zs, color: SEPIA, word: [0.011, 0.03, 0.007], ragged: 0.04, lastTo: 0.7 });
      script(g, G, { x0: -0.07, x1: 0.075, top: 0.058, pitch: 0.02, lines: 1, h: 0.0044, z: zs, color: SEPIA, word: [0.011, 0.026, 0.007] });
      // the rota and the monogram
      const nrm = (x: number, y: number): V3 => G.d(-(zs(x + 0.004, y) - zs(x - 0.004, y)) / 0.008, 0, 1);
      for (const r of [0.027, 0.017]) g.ring(G.p(-0.15, 0.084, zs(-0.15, 0.084) + 0.0008), nrm(-0.15, 0.084), r, 0.0015, { color: SEPIA, materialType: MAT_SKIN_CLAY, plumMask: 0.1, sides: 4, segs: 20 });
      const RO = G.child([-0.15, 0.084, zs(-0.15, 0.084) + 0.0008], [0, 0.2, 0]);
      cut(g, RO, -0.016, 0, 0.016, 0, 0, 0.0026, SEPIA);
      cut(g, RO, 0, -0.016, 0, 0.016, 0, 0.0026, SEPIA);
      const MO = G.child([0.15, 0.084, zs(0.15, 0.084) + 0.0008], [0, -0.2, 0]);
      for (const [ax, ay, bx, by] of [
        [-0.014, -0.022, -0.014, 0.022],
        [0.014, -0.022, 0.014, 0.022],
        [-0.014, 0, 0.014, 0],
        [-0.014, 0.022, 0.014, -0.022],
        [0, -0.026, 0, 0.026],
      ] as const) {
        cut(g, MO, ax, ay, bx, by, 0, 0.003, SEPIA);
      }
      // the bulla: struck lead, the two apostles' heads either side of a cross, a ring of pellets round them
      const B = new Rig([0.012, 0.047, 0.115], [0.5, 0, 0.12]);
      const LEAD = col(PAL.lead);
      const LEAD_L = col("#b4b7b6");
      const LEAD_D = col(PAL.ironDark);
      turned(
        g,
        [
          [0, -0.012],
          [0.05, -0.012],
          [0.059, -0.006],
          [0.061, 0],
          [0.059, 0.006],
          [0.053, 0.011],
          [0.046, 0.008],
          [0, 0.008],
        ],
        {
          color: PAL.lead,
          materialType: MAT_METAL,
          segs: 36,
          rows: 28,
          wobble: 0.035,
          pos: B.pos,
          rot: B.rot,
          plumMask: 0.2,
          relief: (v, th) => (v > 0.6 && v < 0.82 ? 0.0028 * Math.pow(Math.abs(Math.sin(th * 13)), 2) : 0),
          // lead goes white in the hollows and dark where it is handled
          paint: (v, th, _y, r) => LEAD.clone().lerp(LEAD_L, (r < 0.047 && v > 0.8 ? 0.5 : 0) + ringNoise(th, 4, v * 3, 3) * 0.35).lerp(LEAD_D, ringNoise(th, 2.3, v * 2, 9) * 0.4),
        }
      );
      for (const sx of [-1, 1] as const) g.blob(B.p(sx * 0.023, 0.0095, 0.003), [0.0115, 0.0045, 0.016], { color: PAL.lead, topColor: PAL.tin, materialType: MAT_METAL, rot: B.rot, plumMask: 0.2, segs: 8 });
      g.slab(0.0055, 0.004, 0.04, { color: PAL.tin, materialType: MAT_METAL, pos: B.p(0, 0.0095, 0), rot: B.rot, plumMask: 0.2 });
      g.slab(0.02, 0.004, 0.0055, { color: PAL.tin, materialType: MAT_METAL, pos: B.p(0, 0.0095, -0.009), rot: B.rot, plumMask: 0.2 });
      // silk cords: out through the plica, down across the table, in at the head of the bulla and out at its foot
      const zp = zs(0, 0.022) + 0.005;
      for (const [sx, color] of [
        [-1, PAL.madder],
        [1, toneHex(PAL.madder, -0.06)],
      ] as const) {
        g.cord([G.p(sx * 0.009, 0.024, zp), G.p(sx * 0.013, 0.006, zp + 0.012), [sx * 0.02, 0.006, 0.0], [sx * 0.022 + 0.006, 0.014, 0.036], B.p(sx * 0.007, 0, -0.058)], 0.0046, { color: g.tone(color, 0.03), bottomColor: toneHex(color, -0.08), materialType: MAT_HAIR, plumMask: 0.15, segs: 22 });
        g.cord([B.p(sx * 0.007, 0, 0.058), [0.012 + sx * 0.016, 0.007, 0.192], [0.012 + sx * 0.034, 0.006, 0.218]], (t) => 0.0046 * (1 + t * 0.7), { color: g.tone(color, 0.03), materialType: MAT_HAIR, plumMask: 0.15, segs: 10 });
        g.slab(0.012, 0.012, 0.002, { color: toneHex(ITEM_PAL.parchment, -0.25), materialType: MAT_TEXTILE, pos: G.p(sx * 0.009, 0.026, zp - 0.0005), rot: G.rot, plumMask: 0.1 });
      }
    },
  },

  // A gathering from an abbey's psalter, open on a reading desk: a great gilded initial, a border of
  // vine and gold in the margin, the verses beginning in red and blue by turns.
  illuminated_psalter: {
    view: { yaw: 0.4, pitch: 0.42 },
    build: (g) => {
      const LEAN = 0.6;
      const S = new Rig([0, 0, 0.1], [-LEAN, 0, 0]);
      const desk = g.tone(PAL.oak, 0.03);
      // the desk: a sloped board on two cheeks, a ledge to stop the book
      g.box(0.52, 0.34, 0.014, 0.004, { color: desk, topColor: toneHex(desk, 0.05), bottomColor: toneHex(desk, -0.07), materialType: MAT_ORGANIC, pos: S.p(0, 0.182, -0.007), rot: S.rot, plumMask: 0.3 });
      g.box(0.52, 0.022, 0.034, 0.005, { color: g.tone(PAL.oakDark, 0.03), topColor: PAL.oak, materialType: MAT_ORGANIC, pos: S.p(0, 0.018, 0.014), rot: S.rot, plumMask: 0.3, bevelBoost: 1.3 });
      const top = S.p(0, 0.35, -0.014);
      for (const sx of [-1, 1] as const) {
        const dc = 0.1 - top[2];
        g.box(0.016, top[1] - 0.004, dc, 0.004, { color: g.tone(PAL.oakDark, 0.04), topColor: PAL.oak, materialType: MAT_ORGANIC, pos: [sx * 0.236, (top[1] - 0.004) / 2, 0.1 - dc / 2 - 0.006], plumMask: 0.3, taper: { topScaleZ: 0.1, topOffsetZ: -dc * 0.45 } });
      }
      // the quire
      const PW = 0.215;
      const Y0 = 0.032;
      const PH = 0.29;
      const zp = (x: number): number => {
        const s = clamp(Math.abs(x) / PW, 0, 1);
        return 0.007 + 0.013 * (1 - 0.6 * s) + 0.02 * Math.sin(Math.PI * Math.pow(s, 0.55)) * (1 - 0.25 * s);
      };
      const GUTTER = col(toneHex(ITEM_PAL.parchment, -0.2, -0.01));
      const THUMB = col("#b9a47c");
      for (const sx of [-1, 1] as const) {
        const skin = vellum(ITEM_PAL.parchment, sx > 0 ? 3 : 8, 0.3);
        g.patch(
          16,
          10,
          (u, v, out) => {
            const x = sx > 0 ? u * PW : (u - 1) * PW;
            out.set(x, Y0 + v * PH, zp(x));
          },
          {
            ...S.place,
            color: ITEM_PAL.parchment,
            materialType: MAT_TEXTILE,
            thickness: 0.003,
            plumMask: 0.15,
            paint: (u, v, p) => {
              const s = Math.abs(p.x) / PW;
              // dark down the gutter, thumbed at the lower outer corner where the page is turned
              return skin(u, v, p)
                .lerp(GUTTER, (1 - smoothstep(0, 0.1, s)) * 0.7)
                .lerp(THUMB, smoothstep(0.6, 1, s) * (1 - smoothstep(0, 0.3, v)) * 0.6);
            },
          }
        );
        // the leaves beneath, each a hair wider than the one above
        for (let k = 1; k <= 3; k++) {
          const tone = g.tone(toneHex(ITEM_PAL.parchment, -0.04), 0.035);
          g.patch(
            8,
            2,
            (u, v, out) => {
              const x = (sx > 0 ? u : u - 1) * (PW + k * 0.0035);
              out.set(x, Y0 - k * 0.002 + v * (PH + k * 0.004), Math.max(0.0034, zp(x * 0.985) - k * 0.0036));
            },
            { ...S.place, color: tone, materialType: MAT_TEXTILE, thickness: 0.003, plumMask: 0.15 }
          );
        }
      }
      // the sewing shows in the gutter
      for (const y of [0.075, 0.145, 0.215, 0.285]) g.slab(0.004, 0.026, 0.002, { color: PAL.linen, materialType: MAT_HAIR, pos: S.p(0, y, zp(0) + 0.0012), rot: S.rot, plumMask: 0.1 });
      // a patch on the page tilted to the page's slope there
      const on = (x: number, y: number, lift = 0.0008): Rig => S.child([x, y, zp(x) + lift], [0, -Math.atan((zp(x + 0.004) - zp(x - 0.004)) / 0.008), 0]);
      const versal = (i: number): string => (i % 2 ? AZURE : RUBRIC);
      // verso: the great initial, eight lines deep
      const I = on(-0.158, 0.262);
      g.slab(0.08, 0.08, 0.0016, { color: PAL.gilt, materialType: MAT_BRONZE, pos: I.pos, rot: I.rot, plumMask: 0.1 });
      g.slab(0.064, 0.064, 0.0016, { color: AZURE, materialType: MAT_SKIN_CLAY, pos: I.p(0, 0, 0.0008), rot: I.rot, plumMask: 0.1 });
      g.ring(I.p(0.004, 0, 0.0018), I.d(0, 0, 1), 0.019, 0.0058, { color: PAL.gilt, topColor: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 16, scale: [1, 1, 0.4] });
      g.slab(0.011, 0.056, 0.0024, { color: PAL.giltBright, materialType: MAT_BRONZE, pos: I.p(-0.018, 0, 0.0022), rot: I.rot, plumMask: 0.1 });
      g.blob(I.p(0.004, 0, 0.002), [0.007, 0.007, 0.002], { color: RUBRIC, materialType: MAT_SKIN_CLAY, rot: I.rot, plumMask: 0.1, segs: 6 });
      script(g, S, { x0: -0.2, x1: -0.03, top: 0.292, pitch: 0.0212, lines: 11, h: 0.0048, z: zp, color: (i, k) => (k === 0 && i > 3 ? versal(i) : SEPIA), word: [0.008, 0.017, 0.005], left: (i) => (i < 4 ? -0.108 : -0.2), ragged: 0.06, proud: 0.0009 });
      // the border: a gold bar down the outer margin, red and blue beside it, a vine running out along the foot
      for (let k = 0; k < 6; k++) {
        const y = 0.2 - k * 0.026;
        const Bk = on(-0.208, y);
        g.slab(0.006, 0.024, 0.0018, { color: k % 2 ? PAL.gilt : PAL.giltBright, materialType: MAT_BRONZE, pos: Bk.pos, rot: Bk.rot, plumMask: 0.1 });
        g.slab(0.0035, 0.024, 0.0014, { color: versal(k), materialType: MAT_SKIN_CLAY, pos: Bk.p(0.0052, 0, 0), rot: Bk.rot, plumMask: 0.1 });
      }
      const vine: V3[] = [];
      for (let i = 0; i <= 10; i++) {
        const x = lerp(-0.205, -0.05, i / 10);
        vine.push(S.p(x, 0.05 + 0.006 * Math.sin(i * 1.3), zp(x) + 0.0018));
      }
      g.cord(vine, 0.0018, { color: ITEM_PAL.leafDark, materialType: MAT_SKIN_CLAY, plumMask: 0.1, segs: 24, sides: 4 });
      for (let i = 1; i <= 9; i += 2) {
        const x = lerp(-0.205, -0.05, i / 10);
        const up = (i >> 1) % 2 ? 1 : -1;
        leaf(g, S.p(x, 0.05 + 0.006 * Math.sin(i * 1.3), zp(x) + 0.0016), S.d(0.5, up, 0), S.d(0, 0, 1), 0.02, 0.011, [ITEM_PAL.leaf, RUBRIC, AZURE][(i >> 1) % 3], { curl: 0.02, mat: MAT_SKIN_CLAY });
        g.rivet(S.p(x + 0.012, 0.05 - up * 0.011, zp(x) + 0.0008), S.d(0, 0, 1), 0.0042, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // recto: a rubric, the psalm running on, a lesser initial in blue, line-fillers in red and blue
      script(g, S, { x0: 0.034, x1: 0.2, top: 0.296, pitch: 0.0212, lines: 1, h: 0.0052, z: zp, color: RUBRIC, word: [0.01, 0.02, 0.005], ragged: 0.3, proud: 0.0009 });
      const J = on(0.047, 0.2);
      g.slab(0.03, 0.034, 0.0016, { color: AZURE, materialType: MAT_SKIN_CLAY, pos: J.pos, rot: J.rot, plumMask: 0.1 });
      g.slab(0.012, 0.012, 0.0022, { color: PAL.giltBright, materialType: MAT_BRONZE, pos: J.p(0, 0, 0.0005), rot: J.r([0, 0, Math.PI / 4]), plumMask: 0.1 });
      script(g, S, {
        x0: 0.03,
        x1: 0.198,
        top: 0.272,
        pitch: 0.0212,
        lines: 11,
        h: 0.0048,
        z: zp,
        color: (i, k) => (k === 0 && i !== 3 && i !== 4 ? versal(i) : SEPIA),
        word: [0.008, 0.017, 0.005],
        left: (i) => (i === 3 || i === 4 ? 0.068 : 0.03),
        ragged: 0.2,
        proud: 0.0009,
      });
      for (const [i, len] of [
        [1, 0.03],
        [6, 0.044],
        [9, 0.024],
      ] as const) {
        const F = on(0.198 - len / 2, 0.272 - i * 0.0212);
        g.slab(len, 0.0036, 0.0014, { color: versal(i + 1), materialType: MAT_SKIN_CLAY, pos: F.pos, rot: F.rot, plumMask: 0.1 });
      }
    },
  },

  // A piece of the marble plan of the city: walls cut as lines, a portico as rows of dots, the curve of
  // the amphitheatre running off the broken edge, the old red paint still in the cuts.
  city_map_forma: {
    view: { yaw: 0.6, pitch: 0.34 },
    build: (g) => {
      const LEAN = 0.3;
      const TH = 0.07;
      const G = new Rig([0, 0, 0.07], [-LEAN, 0, 0]);
      // a fragment of the great wall plan: broken along stepped, uneven edges (never a clean cut), flat at its foot
      const outline = polyOutline(
        [
          [-0.24, 0.06],
          [-0.215, 0.1],
          [-0.235, 0.17],
          [-0.19, 0.2],
          [-0.21, 0.27],
          [-0.15, 0.28],
          [-0.12, 0.34],
          [-0.07, 0.33],
          [-0.02, 0.37],
          [0.03, 0.34],
          [0.1, 0.345],
          [0.11, 0.3],
          [0.17, 0.29],
          [0.165, 0.235],
          [0.2, 0.21],
          [0.19, 0.15],
          [0.225, 0.13],
          [0.205, 0.07],
          [0.23, 0.05],
          [0.2, 0],
          [-0.2, 0],
        ],
        (_x, y) => (y > 0.012 ? 0.012 : 0),
        4
      );
      const MARB = col("#8d897a");
      const VEIN = col("#7d8386");
      const DIRT = col(ITEM_PAL.travertineDark);
      const BREAK = col("#5f5b50");
      const LICHEN = col("#7b7d56");
      plate(g, G, [0, 0.17], outline, TH, TH, 60, 10, {
        color: MARBLE_COOL,
        materialType: MAT_EARTH,
        plumMask: 0.15,
        paint: (_u, v, p) =>
          MARB.clone()
            .lerp(VEIN, smoothstep(0.52, 0.7, vnoise(p.x * 9 + p.y * 14, p.y * 4 - p.x * 5, 4)) * 0.6)
            .lerp(DIRT, (1 - smoothstep(0, 0.12, p.y)) * 0.45 + smoothstep(0.65, 0.95, vnoise(p.x * 6, p.y * 6, 9)) * 0.25)
            .lerp(VEIN, smoothstep(0.7, 0.82, vnoise(p.x * 60, p.y * 60, 12)) * 0.35)
            .lerp(LICHEN, smoothstep(0.62, 0.8, vnoise(p.x * 14 + 5, p.y * 14, 21)) * 0.4)
            .lerp(BREAK, smoothstep(0.8, 0.96, v) * (p.y > 0.012 ? 0.75 : 0)),
        crease: (_u, v) => (v > 0.92 ? 0.45 : 0),
      });
      const z = TH + 0.0005;
      const RED = "#2b2823";
      const line = (x0: number, y0: number, x1: number, y1: number, w = 0.0066): void => {
        // the paint has gone from some cuts and lingers in others
        cut(g, G, x0, y0, x1, y1, z, w, g.rnd() < 0.25 ? mixHex("#8a4a40", MARBLE_VEIN, 0.3) : g.tone(RED, 0.04), MAT_EARTH);
      };
      const dot = (x: number, y: number): void => g.slab(0.012, 0.012, 0.0014, { color: g.tone(RED, 0.04), materialType: MAT_EARTH, pos: G.p(x, y, z), rot: G.rot, plumMask: 0.1 });
      // the amphitheatre: four rings of its seating and the radial walls between them
      const cx = 0.262;
      const cy = 0.058;
      for (const r of [0.088, 0.114, 0.14, 0.166]) {
        const a0 = 1.98;
        const a1 = 3.1;
        const n = 11;
        for (let i = 0; i < n; i++) {
          const a = lerp(a0, a1, i / n);
          const b = lerp(a0, a1, (i + 1) / n);
          line(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(b) * r, cy + Math.sin(b) * r);
        }
      }
      for (let i = 0; i < 9; i++) {
        const a = 2.04 + i * 0.125;
        line(cx + Math.cos(a) * 0.088, cy + Math.sin(a) * 0.088, cx + Math.cos(a) * 0.166, cy + Math.sin(a) * 0.166, 0.0034);
      }
      // a row of shops along a street: back wall, front wall, a party wall between each
      line(-0.2, 0.05, 0.05, 0.05);
      line(-0.2, 0.1, 0.05, 0.1);
      for (let x = -0.2; x <= 0.051; x += 0.0313) line(x, 0.05, x, 0.1, 0.0036);
      line(-0.212, 0.128, 0.062, 0.128);
      // a temple in its portico: the colonnade a row of dots, the cella a box inside
      for (let x = -0.165; x <= -0.019; x += 0.0182) {
        dot(x, 0.165);
        dot(x, 0.268);
      }
      for (let y = 0.1822; y <= 0.26; y += 0.0172) {
        dot(-0.165, y);
        dot(-0.0194, y);
      }
      for (const [ax, ay, bx, by] of [
        [-0.13, 0.196, -0.055, 0.196],
        [-0.13, 0.238, -0.055, 0.238],
        [-0.13, 0.196, -0.13, 0.238],
        [-0.055, 0.196, -0.055, 0.238],
      ] as const) {
        line(ax, ay, bx, by);
      }
      // a hall with two rows of columns down it
      for (const [ax, ay, bx, by] of [
        [0.012, 0.238, 0.13, 0.238],
        [0.012, 0.298, 0.13, 0.298],
        [0.012, 0.238, 0.012, 0.298],
      ] as const) {
        line(ax, ay, bx, by);
      }
      for (let x = 0.03; x <= 0.12; x += 0.018) {
        dot(x, 0.256);
        dot(x, 0.28);
      }
      // house plans: rows of little rooms cut as small rectangles beside the street
      for (let i = 0; i < 6; i++) {
        const x = -0.19 + i * 0.033;
        const y = 0.014;
        for (const [ax, ay, bx, by] of [[x, y, x + 0.026, y], [x, y + 0.017, x + 0.026, y + 0.017], [x, y, x, y + 0.017], [x + 0.026, y, x + 0.026, y + 0.017]] as const) line(ax, ay, bx, by, 0.0028);
      }
      // a few letters of the plan's labels, still red where the paint was never rubbed off
      const LTR = mixHex("#8a3a30", "#a0584c", 0.2);
      for (let k = 0; k < 4; k++) {
        const lx = -0.09 + k * 0.022;
        cut(g, G, lx, 0.302, lx, 0.318, z, 0.0034, LTR, MAT_EARTH);
        if (k % 2 === 0) cut(g, G, lx, 0.318, lx + 0.011, 0.318, z, 0.0034, LTR, MAT_EARTH);
        else cut(g, G, lx, 0.31, lx + 0.011, 0.31, z, 0.0034, LTR, MAT_EARTH);
      }
      // the clamp holes that hung it on a wall: square sockets, a rust-brown stain run down from each
      for (const [hx, hy] of [[-0.1, 0.3], [0.13, 0.3]] as const) {
        g.slab(0.014, 0.014, 0.0016, { color: ITEM_PAL.pitch, materialType: MAT_EARTH, pos: G.p(hx, hy, z), rot: G.rot, plumMask: 0.1 });
      }
      // the rough split back: low lumps of unworked stone
      for (let i = 0; i < 16; i++) {
        const bx = (g.rnd() - 0.5) * 0.3;
        const by = 0.04 + g.rnd() * 0.22;
        g.blob(G.p(bx, by, 0.003), [0.03 + g.rnd() * 0.03, 0.025 + g.rnd() * 0.03, 0.012], { color: g.tone("#7e7a6d", 0.05), materialType: MAT_EARTH, rot: G.rot, plumMask: 0.15, segs: 7 });
      }
      restBlock(g, 0.07, LEAN, 0.2, 0.15, 0.09, { color: ITEM_PAL.travertineDark, mat: MAT_EARTH });
      // chips at its foot
      for (const [x, zz, r] of [
        [0.17, 0.115, 0.017],
        [0.215, 0.085, 0.011],
        [-0.2, 0.1, 0.013],
      ] as const) {
        orb(g, [x, r * 0.55, zz], [r * 1.3, r, r], { color: g.tone(MARBLE_COOL, 0.03), bottomColor: ITEM_PAL.travertineDark, materialType: MAT_EARTH, nu: 8, nv: 6, sit: 0.5, bump: (th) => 0.2 * Math.sin(th * 3 + x * 40), plumMask: 0.15 });
      }
    },
  },

  // A law of the Roman people cut in bronze for posting: a moulded frame under a low gable, the heading
  // gilded, the clauses in close lines gone green, a nail at each corner and one of them lost.
  legal_edict_bronze: {
    view: { yaw: 0.45, pitch: 0.38 },
    build: (g) => {
      const W = 0.5;
      const H = 0.3;
      const T = 0.014;
      const LEAN = 0.3;
      const G = new Rig([0, 0, 0.05], [-LEAN, 0, 0]);
      const BRZ = col(BRZ_UMBER);
      const BRZ_B = col(BRZ_OCHRE);
      const BRZ_D = col(BRZ_SHADE);
      const GREEN = col(VERDIGRIS_DEEP);
      const nails: readonly (readonly [number, number, boolean])[] = [
        [-0.204, 0.252, true],
        [0.204, 0.252, false],
        [-0.204, 0.048, true],
        [0.204, 0.048, true],
      ];
      const weep = (x: number, y: number): number => {
        let k = 0;
        for (const [nx, ny, there] of nails) if (y < ny) k += Math.exp(-Math.pow((x - nx) / 0.02, 2)) * Math.exp(-(ny - y) / (there ? 0.07 : 0.14)) * (there ? 0.7 : 1);
        return k;
      };
      const skin: PatchSpec["paint"] = (u, v, p) =>
        BRZ.clone()
          .lerp(BRZ_B, smoothstep(0.35, 0.8, vnoise(p.x * 7, p.y * 7, 5)) * 0.6)
          .lerp(BRZ_D, smoothstep(0.55, 0.9, vnoise(p.x * 5 + 3, p.y * 5, 2)) * 0.5)
          .lerp(GREEN, clamp(weep(p.x, p.y) + (1 - smoothstep(0, 0.05, p.y)) * 0.6 * vnoise(p.x * 20, 1, 3), 0, 0.85));
      tabula(g, G, W, H, T, T, 32, 16, 0.004, { color: BRZ_UMBER, materialType: MAT_BRONZE, plumMask: 0.2, paint: skin, crease: (_u, _v, p) => -0.6 * clamp(weep(p.x, p.y), 0, 1) });
      // the gable
      const gable = polyOutline(
        [
          [0, H + 0.09],
          [W / 2 + 0.008, H - 0.004],
          [-W / 2 - 0.008, H - 0.004],
        ],
        () => 0,
        1
      );
      plate(g, G, [0, H + 0.03], gable, T, T, 30, 4, { color: PAL.bronze, materialType: MAT_BRONZE, plumMask: 0.2, paint: (_u, _v, p) => BRZ.clone().lerp(BRZ_B, vnoise(p.x * 7, p.y * 7, 8) * 0.5).lerp(GREEN, smoothstep(0.6, 0.9, vnoise(p.x * 9, p.y * 9, 6)) * 0.45) });
      const rake = Math.atan2(0.094, W / 2 + 0.008);
      for (const sx of [-1, 1] as const) {
        g.box(0.268, 0.016, 0.009, 0.004, { color: g.tone(BRZ_UMBER, 0.03), topColor: BRZ_OCHRE, materialType: MAT_BRONZE, pos: G.p(sx * 0.126, H + 0.0395, T + 0.003), rot: G.r([0, 0, -sx * rake]), plumMask: 0.2, bevelBoost: 1.3 });
      }
      g.rivet(G.p(0, H + 0.03, T), G.d(0, 0, 1), 0.019, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.15, height: 0.01 });
      g.ring(G.p(0, H + 0.03, T + 0.001), G.d(0, 0, 1), 0.026, 0.0035, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5, segs: 16 });
      // the frame: a broad fillet and a bead inside it
      for (const ey of [-1, 1] as const) {
        g.box(W + 0.014, 0.019, 0.01, 0.004, { color: g.tone(BRZ_UMBER, 0.03), topColor: BRZ_OCHRE, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: G.p(0, H / 2 + ey * (H / 2 - 0.0095), T + 0.003), rot: G.rot, plumMask: 0.2, bevelBoost: 1.3 });
        g.rod(G.p(-W / 2 + 0.022, H / 2 + ey * (H / 2 - 0.0235), T + 0.002), G.p(W / 2 - 0.022, H / 2 + ey * (H / 2 - 0.0235), T + 0.002), 0.0042, 0.0042, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5 });
      }
      for (const ex of [-1, 1] as const) {
        g.box(0.019, H - 0.03, 0.01, 0.004, { color: g.tone(BRZ_UMBER, 0.03), topColor: BRZ_OCHRE, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: G.p(ex * (W / 2 - 0.0025), H / 2, T + 0.003), rot: G.rot, plumMask: 0.2, bevelBoost: 1.3 });
        g.rod(G.p(ex * (W / 2 - 0.0165), 0.0235, T + 0.002), G.p(ex * (W / 2 - 0.0165), H - 0.0235, T + 0.002), 0.0042, 0.0042, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5 });
      }
      // nails with rosette heads, and the hole one has dropped from
      for (const [x, y, there] of nails) {
        if (there) {
          g.rivet(G.p(x, y, T), G.d(0, 0, 1), 0.012, { color: g.tone(PAL.bronzeBright, 0.03), topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.008 });
        } else {
          g.lathe(
            [
              [0.0085, 0],
              [0.007, 0.0012],
              [0, 0.0012],
            ],
            8,
            { color: PAL.blackened, materialType: MAT_METAL, pos: G.p(x, y, T), rot: G.r([Math.PI / 2, 0, 0]), plumMask: 0.1 }
          );
        }
      }
      // the heading, gilded, and the clauses
      capitals(g, G, -0.16, 0.16, 0.256, 0.024, T, mixHex(BRZ_OCHRE, BRZ_UMBER, 0.25), MAT_BRONZE);
      script(g, G, {
        x0: -0.214,
        x1: 0.214,
        top: 0.232,
        pitch: 0.0196,
        lines: 10,
        h: 0.0046,
        z: T,
        color: (i, k) => ((i * 3 + k) % 4 === 0 ? mixHex(VERDIGRIS_DEEP, BRZ_SHADE, 0.45) : mixHex(VERDIGRIS, BRZ_UMBER, 0.5)),
        mat: MAT_EARTH,
        word: [0.008, 0.024, 0.006],
        left: (_i, y) => (Math.abs(y - 0.048) < 0.02 ? -0.18 : -0.214),
        right: (_i, y) => (Math.abs(y - 0.048) < 0.02 ? 0.18 : 0.214),
        ragged: 0.03,
        lastTo: 0.6,
      });
      strut(g, G, 0, 0.24, PAL.oakDark);
    },
  },
};
