// Kit for inventory items (food, vessels, tools, coins, scrolls, cargo and the catalog's non-wearable arms).
// Items are drawn with the same sculpting tools and the same gouache material as the gear a figure wears
// (`../armory/gearKit`), so a loaf, a helmet and a strongbox in one bar are plainly made of one world.
//
// Conventions every item follows:
//   - It stands on the table: y = 0 is the surface it rests on, +Y up, its best side toward +Z.
//   - It is built at display scale: its largest dimension is 0.3 to 0.6 m whatever its true size (a ring
//     and a handcart both), because the material's grain, brushwork and wear are sized in metres and must
//     read the same on every icon.
//   - It is built from the parts a real one has, each part its own tone, with wear where use puts it.
import * as THREE from "three";
import { BoneGeometryBuilder, MAT_EARTH, MAT_GLASS, type PartColorSpec } from "../romanCharacterRig";
import { clamp, col, finishGeometry, GearSculptor, lerp, MAT_BRONZE, MAT_HAIR, smoothstep, toneHex, vnoise, type V3 } from "../armory/gearKit";

export * from "../armory/gearKit";
/** Fired clay, stone, plaster, crusts and rinds (shades to umber, fine grit); blown glass (smooth, painted). */
export { MAT_EARTH, MAT_GLASS };

export type ItemBuilder = (g: GearSculptor) => void;

export interface ItemView {
  /** turn of the item about the vertical, radians (0 shows its +Z side) */
  yaw?: number;
  /** camera height above the horizon, radians (0.42 is the still-life default) */
  pitch?: number;
  zoom?: number;
}

export type ItemEntry = ItemBuilder | { build: ItemBuilder; view?: ItemView };
export type ItemSet = Record<string, ItemEntry>;

/** Items are shaded as if on a table: the ground-contact shade and mud meant for feet stay off them. */
export const ITEM_REST_Y = 0.75;

export function itemBuilderOf(entry: ItemEntry): ItemBuilder {
  return typeof entry === "function" ? entry : entry.build;
}
export function itemViewOf(entry: ItemEntry): ItemView {
  return typeof entry === "function" ? {} : entry.view ?? {};
}

export function buildItemGeometry(id: string, entry: ItemEntry): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(ITEM_REST_Y);
  let seed = 7;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) % 100003;
  const g = new GearSculptor(b, seed);
  itemBuilderOf(entry)(g);
  return finishGeometry(b, `Item_${id}`);
}

// --- colours for things the gear palette has no word for -------------------------------------------

/**
 * Pottery, food, stone, glass and cloth. Quiet and related, like the gear palette: clays dulled toward
 * umber (never orange), greens sage and olive (never lime), one saturated note an item at most.
 */
export const ITEM_PAL = {
  // fired clay
  // (dulled 2026-12-03: under the game's grade the first values came out orange; judge clay on a rendered sheet)
  terracotta: "#a9705a",
  terracottaLight: "#c2987f",
  terracottaDark: "#7f4f3c",
  samian: "#964e40",
  samianDark: "#6c3427",
  buff: "#d2b48a",
  buffDark: "#a98c64",
  impasto: "#5a4a40",
  impastoDark: "#3d322c",
  slip: "#e7dcc6",
  pitch: "#2e2622",
  // stone
  marble: "#e6dfd2",
  marbleVein: "#b9b3ab",
  travertine: "#d6cab2",
  travertineDark: "#a99c84",
  basalt: "#56565a",
  basaltDark: "#3b3b40",
  alabaster: "#eadfc8",
  salt: "#ece8e0",
  // glass (painted, not transparent)
  glass: "#a9c7bd",
  glassDeep: "#6f9a92",
  glassLight: "#d5e6de",
  // food
  crust: "#b98250",
  crustDark: "#8a5a32",
  crumb: "#e3cfa6",
  flour: "#efe6d2",
  meat: "#a9584a",
  meatDark: "#7a3b33",
  fat: "#ead9c0",
  cheese: "#e3c98a",
  cheeseRind: "#c9a05a",
  honey: "#c9973f",
  olive: "#6d7046",
  oliveDark: "#44452e",
  fig: "#5d3b52",
  grape: "#5a3a5c",
  pomegranate: "#9c3b38",
  apple: "#b5574a",
  pear: "#b8b06a",
  leaf: "#7f8f62",
  leafDark: "#566744",
  herb: "#8e9a72",
  wheat: "#d4b770",
  wheatDark: "#a98a4a",
  egg: "#efe6d4",
  fishSilver: "#aeb6b8",
  fishRed: "#c2705c",
  oyster: "#b9b3a6",
  wine: "#5e2733",
  oil: "#b8a24a",
  // cloth and dye
  togaWhite: "#ece4d2",
  woolGrey: "#a89e8e",
  tyrianPurple: "#6c3046",
  saffronDye: "#c99a44",
  silk: "#b9c7b4",
  // writing
  papyrus: "#d9c79c",
  papyrusDark: "#b39f72",
  parchment: "#e6d9bc",
  wax: "#3a2e2a",
  waxRed: "#8a2f2a",
  ink: "#2a2422",
  // other
  charcoal: "#2c2a2a",
  amber: "#c0782e",
  emerald: "#4f7f62",
  pearl: "#ece6da",
  ivory: "#ece2cc",
  beeswax: "#d8b25a",
  sulfur: "#cbbf63",
  sponge: "#c9b47c",
  pumice: "#b5b0a8",
} as const;

// --- turned work: anything thrown on a wheel, turned on a lathe, raised or cast round ----------------

export interface TurnedPaint {
  (v: number, theta: number, y: number, r: number): THREE.Color | null;
  /** heights where this paint steps (see `TurnedSpec.cuts`) */
  cuts?: readonly number[];
}

export interface TurnedSpec extends PartColorSpec {
  /** facets round the piece (default 20) */
  segs?: number;
  /** samples up the profile (default four a profile point) */
  rows?: number;
  /** run a smooth curve through the profile points (default true); false keeps sharp shoulders */
  smooth?: boolean;
  /** hand-made irregularity as a share of the radius (default 0.012; 0 for cast or turned metal) */
  wobble?: number;
  /** wall thickness of an open vessel: gives it an inside and a rim */
  thickness?: number;
  innerColor?: string;
  /** metres added to the radius at height fraction v (0 foot .. 1 lip) and angle theta: ribs, weave, gadroons */
  relief?: (v: number, theta: number) => number;
  /** per-vertex paint; y and r are the point's height and radius in metres */
  paint?: TurnedPaint;
  /**
   * heights (metres) where the paint steps: the mesh gets a pair of rows a millimetre apart at each, so a
   * band's edge is crisp instead of smeared across a row. `claySkin` bands bring their own.
   */
  cuts?: readonly number[];
  /** extra crease (negative: grime, oxide) or knock (positive: worn slip, chipped paint) on top of the automatic one */
  crease?: (v: number, theta: number, y: number) => number;
  /** squash the round to an oval: radial scale along x and z */
  oval?: [number, number];
  /** the surface faces inward (the inside of a bowl drawn as its own painted surface) */
  flip?: boolean;
}

/**
 * One span of a curve through p1 and p2 that never passes outside them: Hermite with each end's slope
 * taken as the gentler of its two neighbours' (zero at a turning point). A plain Catmull-Rom through
 * unevenly spaced profile points overshoots, which put feet under the table and stacked rows on a point.
 */
function span(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const minmod = (a: number, b: number): number => (a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b);
  const m1 = minmod(p1 - p0, p2 - p1);
  const m2 = minmod(p2 - p1, p3 - p2);
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2;
}

/**
 * Noise around a turned piece: `vnoise(theta * freq, y)` does not meet itself after a full turn, which
 * leaves a seam down the pot (a step in the wall, a jump in the paint). This one does: it walks a circle
 * of `freq` cells. Use it for anything that varies with `theta`.
 */
export function ringNoise(theta: number, freq: number, y: number, seed = 0): number {
  return vnoise(Math.cos(theta) * freq + 31.7 + y * 0.31, Math.sin(theta) * freq + 17.3 + y, seed);
}

/**
 * A surface of revolution about +Y through `profile` ([radius, height] from foot to lip), with what a
 * thrown or turned piece has: a slightly uneven round, grime gathered in every neck and under every rim,
 * and every ridge, shoulder and lip rubbed. A profile that starts or ends at radius 0 is closed there.
 */
export function turned(g: GearSculptor, profile: readonly (readonly [number, number])[], spec: TurnedSpec): void {
  const n = profile.length;
  const segs = spec.segs ?? 20;
  const rows = spec.rows ?? Math.max(8, (n - 1) * 4);
  const smooth = spec.smooth ?? true;
  const wob = spec.wobble ?? 0.012;
  const seed = Math.round((profile[0][0] + profile[n - 1][1]) * 9973) % 997;
  const at = (v: number): [number, number] => {
    const f = clamp(v, 0, 1) * (n - 1);
    const i = Math.min(n - 2, Math.floor(f));
    const t = f - i;
    if (!smooth) return [lerp(profile[i][0], profile[i + 1][0], t), lerp(profile[i][1], profile[i + 1][1], t)];
    const a = profile[Math.max(0, i - 1)];
    const b = profile[i];
    const c = profile[i + 1];
    const d = profile[Math.min(n - 1, i + 2)];
    // at the ends the missing neighbour is the span itself continued, so the curve leaves at the span's slope
    const a0 = i === 0 ? 2 * b[0] - c[0] : a[0];
    const a1 = i === 0 ? 2 * b[1] - c[1] : a[1];
    const d0 = i === n - 2 ? 2 * c[0] - b[0] : d[0];
    const d1 = i === n - 2 ? 2 * c[1] - b[1] : d[1];
    return [Math.max(0, span(a0, b[0], c[0], d0, t)), span(a1, b[1], c[1], d1, t)];
  };
  // where the profile swells it is rubbed, where it draws in it holds dirt
  const bulge = (v: number): number => {
    const h = 1 / rows;
    const [r0] = at(v - h);
    const [r1] = at(v);
    const [r2] = at(v + h);
    return (r1 - (r0 + r2) / 2) / Math.max(0.004, r1 * 0.12);
  };
  // rows: evenly up the profile, plus a pair hugging every height where the paint steps
  const cuts = [...(spec.cuts ?? []), ...(spec.paint?.cuts ?? [])];
  const vs: number[] = [];
  for (let j = 0; j <= rows; j++) vs.push(j / rows);
  if (cuts.length) {
    const pairs: number[] = [];
    const N = 480;
    let y0 = at(0)[1];
    for (let k = 1; k <= N; k++) {
      const y1 = at(k / N)[1];
      for (const yc of cuts) {
        if ((y0 - yc) * (y1 - yc) < 0) {
          const vc = (k - 1 + (yc - y0) / (y1 - y0)) / N;
          const dv = 0.0005 / Math.max(1e-5, Math.abs(y1 - y0) * N);
          pairs.push(clamp(vc - dv, 0, 1), clamp(vc + dv, 0, 1));
        }
      }
      y0 = y1;
    }
    // an even row that crowds a pair would make a sliver: the pair replaces it
    const even = vs.filter((v, j) => j === 0 || j === rows || !pairs.some((q) => Math.abs(q - v) < 0.3 / rows));
    vs.length = 0;
    vs.push(...even, ...pairs);
    vs.sort((a, b) => a - b);
    for (let j = vs.length - 1; j > 0; j--) if (vs[j] - vs[j - 1] < 1e-6) vs.splice(j, 1);
  }
  const R = vs.length - 1;
  /** the patch walks its rows evenly; this is where on the profile each one is */
  const V = (t: number): number => {
    const f = clamp(t, 0, 1) * R;
    const j = Math.min(R - 1, Math.floor(f + 1e-6));
    return lerp(vs[j], vs[j + 1], f - j);
  };
  const ox = spec.oval?.[0] ?? 1;
  const oz = spec.oval?.[1] ?? 1;
  const radiusAt = (v: number, th: number): [number, number] => {
    const [r, y] = at(v);
    const w = 1 + wob * (Math.sin(th * 2 + seed) * 0.6 + Math.sin(th * 3 + y * 40 + seed * 0.7) * 0.4 + (ringNoise(th, 2.1, y * 30, seed) - 0.5));
    return [Math.max(0, r * w + (spec.relief && r > 1e-5 ? spec.relief(v, th) : 0)), y];
  };
  g.patch(
    segs,
    R,
    (u, t, out) => {
      const th = u * Math.PI * 2;
      const [r, y] = radiusAt(V(t), th);
      out.set(Math.sin(th) * r * ox, y, Math.cos(th) * r * oz);
    },
    {
      ...spec,
      closeU: true,
      thickness: spec.thickness,
      innerColor: spec.innerColor,
      paint: spec.paint
        ? (u, t) => {
            const th = u * Math.PI * 2;
            const v = V(t);
            const [r, y] = radiusAt(v, th);
            return spec.paint!(v, th, y, r);
          }
        : undefined,
      bevel: (_u, t) => {
        const v = V(t);
        const lip = spec.thickness ? smoothstep(0.93, 1, v) * 0.8 : 0;
        return clamp(0.12 + Math.max(0, bulge(v)) * 1.6 + lip, 0.1, 1);
      },
      crease: (u, t) => {
        const th = u * Math.PI * 2;
        const v = V(t);
        const auto = -clamp(Math.max(0, -bulge(v)) * 1.4, 0, 0.7);
        return auto + (spec.crease ? spec.crease(v, th, at(v)[1]) : 0);
      },
    }
  );
}

export interface ClaySkin {
  /** the clay where the kiln ran cooler or smokier */
  dark?: string;
  /** the clay where it fired pale */
  light?: string;
  /** soot from the hearth, black at the foot and fading out by this height (metres) */
  sootTo?: number;
  /** painted or slipped bands between two heights; `every` repeats a motif round the pot (tongues, dots) */
  bands?: readonly { y0: number; y1: number; color: string; every?: number; duty?: number }[];
  seed?: number;
}

export interface ClayPaint {
  (v: number, theta: number, y: number, r: number): THREE.Color;
  /** the heights of its band edges, which `turned` gives clean rows */
  cuts: readonly number[];
}

/**
 * Paint for a thrown pot: one side fired darker than the other, slow clouds, the faint rings the
 * potter's fingers left, then any slip bands (clean-edged), then soot. Use as a turned piece's `paint`.
 */
export function claySkin(base: string, o: ClaySkin = {}): ClayPaint {
  const B = col(base);
  const D = col(o.dark ?? toneHex(base, -0.09));
  const L = col(o.light ?? toneHex(base, 0.07));
  const SOOT = col("#2a2422");
  const bands = (o.bands ?? []).map((b) => ({ ...b, c: col(b.color) }));
  const seed = o.seed ?? 1;
  const side = seed * 1.7;
  const paint = (_v: number, th: number, y: number): THREE.Color => {
    const c = B.clone();
    c.lerp(D, clamp(0.5 + 0.5 * Math.cos(th - side), 0, 1) * 0.6 + ringNoise(th, 1.6, y * 9, seed) * 0.5);
    c.lerp(L, smoothstep(0.45, 0.85, ringNoise(th, 2.3, y * 14, seed + 3)) * 0.5);
    // the rings the potter's fingers left, and pale spalls where the surface has flaked
    c.multiplyScalar(1 + 0.07 * Math.sin(y * 230 + ringNoise(th, 1, y * 20, seed) * 3));
    c.lerp(L, smoothstep(0.84, 0.92, ringNoise(th, 9, y * 55, seed + 11)) * 0.55);
    for (const b of bands) {
      if (y < b.y0 - 0.001 || y > b.y1 + 0.001) continue;
      // a band's edge is drawn with a loaded brush on a turning pot: clean (the mesh has a row either
      // side of it), the slip inside it thinning and missing a little
      let m = smoothstep(-0.0002, 0.0004, Math.min(y - b.y0, b.y1 - y)) * (0.82 + 0.18 * ringNoise(th, 5, y * 60, seed + 9));
      if (b.every) m *= ((th / (Math.PI * 2)) * b.every + 100) % 1 < (b.duty ?? 0.5) ? 1 : 0;
      c.lerp(b.c, m);
    }
    // soot from standing in the embers: black to an uneven line of tongues, a grey haze above them. The
    // edge is kept crisp, or the soot reads as the pot's own shadow and not as soot.
    if (o.sootTo) {
      const reach = o.sootTo * (0.55 + 0.45 * Math.pow(ringNoise(th, 2.6, 0, seed + 5), 1.4) + 0.12 * (ringNoise(th, 8, 0, seed + 6) - 0.5));
      c.lerp(SOOT, (1 - smoothstep(reach * 0.78, reach, y)) * (0.86 + 0.1 * ringNoise(th, 5, y * 30, seed + 7)));
      c.lerp(SOOT, 0.3 * (1 - smoothstep(reach, reach * 1.45, y)));
    }
    return c;
  };
  return Object.assign(paint, { cuts: bands.flatMap((b) => [b.y0, b.y1]) });
}

// --- lumps: loaves, cheeses, fruit, stones, sacks, anything grown, kneaded or broken -----------------

export interface OrbSpec extends PartColorSpec {
  nu?: number;
  nv?: number;
  /** share of the radius added in direction (theta round the vertical, phi 0 at the bottom .. 1 at the top) */
  bump?: (theta: number, phi: number) => number;
  paint?: (theta: number, phi: number, p: THREE.Vector3) => THREE.Color | null;
  crease?: (theta: number, phi: number) => number;
  /** flatten the underside so it sits: 0.6 cuts it off 60% of the way down from the middle */
  sit?: number;
}

/** An ellipsoid with a surface of its own. `centre` is its middle; with `sit` its flat underside is lower than that. */
export function orb(g: GearSculptor, centre: V3, radii: V3, spec: OrbSpec): void {
  const nu = spec.nu ?? 16;
  const nv = spec.nv ?? 10;
  const sitY = spec.sit !== undefined ? -radii[1] * spec.sit : -Infinity;
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const th = u * Math.PI * 2;
      const ph = v * Math.PI;
      const k = 1 + (spec.bump ? spec.bump(th, v) : 0);
      const s = Math.sin(ph);
      // below the cut the rings keep their radius and lie flat: the underside is a disc
      const y = Math.max(sitY, -Math.cos(ph) * radii[1] * k);
      const rr = s * k;
      out.set(centre[0] + Math.sin(th) * radii[0] * rr, centre[1] + y, centre[2] + Math.cos(th) * radii[2] * rr);
    },
    {
      plumMask: 0.15,
      ...spec,
      closeU: true,
      paint: spec.paint ? (u, v, p) => spec.paint!(u * Math.PI * 2, v, p) : undefined,
      crease: spec.crease ? (u, v) => spec.crease!(u * Math.PI * 2, v) : undefined,
      bevel: () => 0.14,
    }
  );
}

// --- coins --------------------------------------------------------------------------------------------

export interface CoinSpec {
  color: string;
  bright: string;
  /** struck coins are thin with a raised rim and a portrait; cast ones thick and plain */
  cast?: boolean;
  mat?: number;
  /** lean of the coin, Euler XYZ */
  rot?: V3;
}

/** One coin lying at `p` (its underside), radius r: a flan with a rim and a struck head in relief. */
export function coin(g: GearSculptor, p: V3, r: number, thick: number, c: CoinSpec): void {
  const tone = g.tone(c.color, 0.03);
  g.lathe(
    c.cast
      ? [
          [0, 0],
          [r * 0.9, 0],
          [r, thick * 0.35],
          [r * 0.97, thick * 0.8],
          [r * 0.8, thick],
          [0, thick * 1.08],
        ]
      : [
          [0, 0],
          [r * 0.96, 0],
          [r, thick * 0.5],
          [r * 0.96, thick],
          [r * 0.86, thick * 1.02],
          [r * 0.8, thick * 0.78],
          [0, thick * 0.8],
        ],
    14,
    { color: tone, topColor: c.bright, bottomColor: toneHex(tone, -0.06), materialType: c.mat ?? MAT_BRONZE, pos: p, rot: c.rot, plumMask: 0.1, bevelBoost: 1.5, bottomCreaseAO: 0.3 }
  );
  if (!c.cast) {
    // the head: a low boss off-centre, as struck coins are
    g.lathe(
      [
        [r * 0.46, 0],
        [r * 0.4, thick * 0.22],
        [r * 0.2, thick * 0.34],
        [0, thick * 0.36],
      ],
      8,
      {
        color: tone,
        topColor: c.bright,
        materialType: c.mat ?? MAT_BRONZE,
        pos: rotated(p, [r * 0.06, thick * 0.8, -r * 0.04], c.rot),
        rot: c.rot,
        plumMask: 0.1,
        bevelBoost: 1.6,
      }
    );
  }
}

const _e = new THREE.Euler();
const _v = new THREE.Vector3();
function rotated(p: V3, off: V3, rot?: V3): V3 {
  _v.set(off[0], off[1], off[2]);
  if (rot) _v.applyEuler(_e.set(rot[0], rot[1], rot[2], "XYZ"));
  return [p[0] + _v.x, p[1] + _v.y, p[2] + _v.z];
}

/** A stack of coins, each a little off the one below and its own tone; returns the height reached. */
export function coinStack(g: GearSculptor, p: V3, count: number, r: number, thick: number, c: CoinSpec): number {
  let y = p[1];
  for (let i = 0; i < count; i++) {
    const a = g.rnd() * Math.PI * 2;
    const d = r * 0.07 * g.rnd();
    coin(g, [p[0] + Math.cos(a) * d, y, p[2] + Math.sin(a) * d], r, thick, { ...c, rot: [0, g.rnd() * 6, 0] });
    y += thick * (c.cast ? 1.02 : 0.98);
  }
  return y;
}

// --- leaves, petals, feathers ------------------------------------------------------------------------

/** A leaf from `root` along `dir`, its face toward `face`, curling by `curl` (share of its length). */
export function leaf(g: GearSculptor, root: V3, dir: V3, face: V3, len: number, width: number, color: string, o: { tip?: string; curl?: number; mat?: number; thick?: number } = {}): void {
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  const f = new THREE.Vector3(face[0], face[1], face[2]);
  f.addScaledVector(d, -f.dot(d)).normalize();
  const w = new THREE.Vector3().crossVectors(d, f).normalize();
  const C = col(color);
  const T = col(o.tip ?? toneHex(color, 0.06));
  const curl = o.curl ?? 0.12;
  g.blade({
    color,
    materialType: o.mat ?? MAT_HAIR,
    segs: 6,
    section: "diamond",
    frame: (t) => ({
      c: [root[0] + d.x * len * t + f.x * len * curl * t * t, root[1] + d.y * len * t + f.y * len * curl * t * t, root[2] + d.z * len * t + f.z * len * curl * t * t],
      w: [w.x, w.y, w.z],
      th: [f.x, f.y, f.z],
    }),
    halfWidth: (t) => Math.max(0.0008, (width / 2) * Math.pow(Math.sin(Math.PI * clamp(t * 0.92 + 0.06, 0, 1)), 0.7)),
    halfThick: (t) => lerp(o.thick ?? width * 0.09, width * 0.03, t),
    plumMask: 0.12,
    edgeBevel: 0.2,
    paint: (t, ww) => C.clone().lerp(T, smoothstep(0.5, 1, t) * 0.7).multiplyScalar(1 - 0.16 * (1 - Math.abs(ww))),
  });
}

// --- wickerwork ---------------------------------------------------------------------------------------

/**
 * Relief and paint for a woven wall (baskets, creels, hives): `stakes` uprights round the piece and
 * `weavers` rows up it, each weaver passing over one stake and under the next. Use the two functions as
 * a turned piece's `relief` and `paint`.
 */
export function wicker(stakes: number, weavers: number, depth: number, colors: readonly string[]): { relief: (v: number, theta: number) => number; paint: (v: number, theta: number) => THREE.Color } {
  const pal = colors.map((h) => col(h));
  const cell = (v: number, th: number): { over: boolean; fu: number; fv: number; row: number } => {
    const a = (th / (Math.PI * 2)) * stakes;
    const b = v * weavers;
    const i = Math.floor(a);
    const j = Math.floor(b);
    return { over: (i + j) % 2 === 0, fu: a - i, fv: b - j, row: j };
  };
  return {
    relief: (v, th) => {
      const c = cell(v, th);
      const round = Math.sin(Math.PI * c.fv);
      return depth * round * (c.over ? 0.4 + 0.6 * Math.sin(Math.PI * c.fu) : 0.15);
    },
    paint: (v, th) => {
      const c = cell(v, th);
      const base = pal[(c.row * 7 + (c.over ? 1 : 0)) % pal.length].clone();
      const shade = (c.over ? 1 : 0.72) * (0.8 + 0.2 * Math.sin(Math.PI * c.fv));
      return base.multiplyScalar(shade);
    },
  };
}

/** Lathe axis (+Y) laid along +Z, for anything turned that lies on its side. */
export const LAID_Z: V3 = [Math.PI / 2, 0, 0];
/** Lathe axis (+Y) laid along +X. */
export const LAID_X: V3 = [0, 0, -Math.PI / 2];
