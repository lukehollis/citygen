// The three interface skins of the Rome HUD and the procedural materials each one is built from.
// Textures are generated once per theme in the browser and handed to CSS as custom properties.
import {
  blueprint,
  bronze,
  brushedMetal,
  canvasToUrl,
  concrete,
  fbm,
  frame9,
  frameTessera,
  hash2,
  marble,
  masonry,
  mix,
  mosaic,
  papyrus,
  plaster,
  renderSurface,
  reticulatum,
  rgb,
  smooth,
  speckled,
  tint,
  wax,
  wood,
  type FramePoint,
  type FrameSample,
  type LightOpts,
  type Surface,
} from "./proceduralTextures";

export type HudThemeId = "imperium" | "aedile" | "domus";

export interface HudTheme {
  id: HudThemeId;
  label: string;
  genre: string;
  blurb: string;
}

export const HUD_THEMES: HudTheme[] = [
  {
    id: "imperium",
    label: "Imperium",
    genre: "Strategy console",
    blurb:
      "Carved limestone, tufa blocks, oak and gilt bronze. Resource strip above, command console below.",
  },
  {
    id: "aedile",
    label: "Aedile",
    genre: "City planner",
    blurb:
      "Brushed steel, poured concrete and blueprint paper. Tool rail on the left, city ledger along the bottom.",
  },
  {
    id: "domus",
    label: "Domus",
    genre: "Roman house",
    blurb:
      "Pompeian red fresco, black-and-white mosaic borders, Luna marble plaques, bronze medallions and wax tablets.",
  },
];

export const DEFAULT_HUD_THEME: HudThemeId = "imperium";

export function isHudThemeId(value: string | null | undefined): value is HudThemeId {
  return value === "imperium" || value === "aedile" || value === "domus";
}

type Recipe = Record<string, () => { surface: Surface; light: LightOpts }>;

// --- frame profiles -------------------------------------------------------------------------------------

/** Carved limestone course with a gilt bead and bronze bosses at the corners. */
function imperiumFrame(p: FramePoint): FrameSample {
  const B = p.border;
  const stone = rgb("#b7a583");
  const stoneDark = rgb("#8d7c60");
  const gold = rgb("#dcae3e");
  const goldDeep = rgb("#8f6a1d");
  const boss = rgb("#b98a3a");
  const fine = fbm(p.x / 256, p.y / 256, 32, 32, 7, 3);
  const blotch = fbm(p.x / 256, p.y / 256, 5, 5, 9, 4);
  const stoneAt = (k: number): FrameSample["c"] =>
    tint(mix(stone, stoneDark, smooth(0.35, 0.8, blotch)), k * (0.92 + fine * 0.16));
  if (p.corner) {
    const d = Math.min(p.cu, p.cv, B - 1 - p.cu, B - 1 - p.cv);
    const face = smooth(0, 5, d);
    const r = Math.hypot(p.cu - (B - 1) / 2, p.cv - (B - 1) / 2) / (B * 0.31);
    if (r < 1) {
      const dome = Math.sqrt(1 - r * r);
      const ringGroove = r > 0.78 ? -0.35 : 0;
      return {
        h: face + dome * 1.5 + ringGroove,
        c: tint(mix(boss, gold, dome * 0.7), 0.9 + fine * 0.2),
      };
    }
    return { h: face + (fine - 0.5) * 0.25 - smooth(1.18, 1, r) * 0.4, c: stoneAt(1) };
  }
  const tn = p.t / (B - 1);
  const block = 64;
  const js = Math.min(p.s % block, block - (p.s % block));
  if (tn < 0.5) {
    const edge = Math.min(p.t, js - 1);
    if (js < 1.5) return { h: -0.2, c: tint(stoneDark, 0.45) };
    const face = smooth(0, 5, edge);
    const tone = 0.9 + hash2(Math.floor(p.s / block), p.side, 3) * 0.2;
    return { h: face + (fine - 0.5) * 0.3, c: stoneAt(tone) };
  }
  if (tn < 0.56) return { h: 0.25, c: tint(stoneDark, 0.5) };
  if (tn < 0.74) {
    const b = (tn - 0.56) / 0.18;
    const bead = Math.sin(b * Math.PI);
    return { h: 0.5 + bead * 0.75, c: tint(mix(goldDeep, gold, bead), 0.92 + fine * 0.16) };
  }
  if (tn < 0.8) return { h: 0.25, c: tint(stoneDark, 0.5) };
  const cove = (tn - 0.8) / 0.2;
  return { h: 0.9 - cove * cove * 0.8, c: stoneAt(0.86 - cove * 0.2) };
}

/** A plain bevelled key, used for the stone and marble buttons. */
function bevelFrame(light: string, dark: string, seed: number, round = 0) {
  const a = rgb(light);
  const b = rgb(dark);
  return (p: FramePoint): FrameSample => {
    const B = p.border;
    const fine = fbm(p.x / 128, p.y / 128, 24, 24, seed, 3);
    let t = p.t;
    let alpha = 1;
    if (p.corner && round > 0) {
      const r = Math.hypot(Math.max(0, round - p.cu), Math.max(0, round - p.cv));
      if (p.cu < round && p.cv < round) {
        t = round - r;
        alpha = smooth(-0.6, 0.6, t);
      }
    }
    const tn = Math.max(0, t) / (B - 1);
    const rise = smooth(0, 0.55, tn);
    const lip = tn > 0.78 ? (tn - 0.78) / 0.22 : 0;
    return {
      h: rise * 1.1 - lip * 0.5,
      c: tint(mix(b, a, rise), 0.92 + fine * 0.16),
      a: alpha,
    };
  };
}

/** A brushed steel tube with rounded corners and a lit inlay line. */
function aedileFrame(p: FramePoint): FrameSample {
  const B = p.border;
  const steel = rgb("#6d7a86");
  const bright = rgb("#b9c5cf");
  const glow = rgb("#58c8ff");
  let t = p.t;
  let alpha = 1;
  let along = p.s;
  if (p.corner) {
    const r = Math.hypot(B - 1 - p.cu, B - 1 - p.cv);
    t = B - 1 - r;
    alpha = smooth(-0.7, 0.7, t);
    along = Math.atan2(B - 1 - p.cv, B - 1 - p.cu) * B;
  }
  const tn = Math.max(0, Math.min(1, t / (B - 1)));
  const brush =
    fbm((along + p.side * 31) / 256, tn, 96, 2, 5, 3) * 0.6 +
    fbm(p.x / 128, p.y / 128, 40, 40, 6, 2) * 0.4;
  if (tn > 0.7 && tn < 0.84) {
    return { h: 0.35, c: tint(glow, 0.85 + brush * 0.3), a: alpha };
  }
  const tube = Math.pow(Math.sin(Math.min(1, tn / 0.7) * Math.PI), 0.7);
  const inner = tn >= 0.84 ? 0.55 - ((tn - 0.84) / 0.16) * 0.4 : 0;
  return {
    h: tn < 0.7 ? 0.2 + tube * 1.1 : inner,
    c: mix(steel, bright, Math.max(0, Math.min(1, brush * 0.8 + tube * 0.25))),
    a: alpha,
  };
}

/** Black-and-white opus tessellatum border: a chequered band between two fillets. */
function domusFrame(p: FramePoint): FrameSample {
  const q = 8;
  const black = rgb("#1f1b1b");
  const white = rgb("#f4efe2");
  const red = rgb("#9c3a28");
  const grout = rgb("#6f665a");
  const { i, j, face } = frameTessera(p, q, 23);
  if (!face) return { h: 0, c: tint(grout, 0.85 + hash2(p.x, p.y, 3) * 0.3) };
  let col = white;
  if (p.corner) {
    const ring = Math.min(i, j);
    if (ring === 0 || ring === 5) col = black;
    else if (i >= 2 && i <= 3 && j >= 2 && j <= 3) col = red;
  } else if (j === 0 || j === 5) {
    col = black;
  } else if (j === 2) {
    if (i % 4 < 2) col = black;
  } else if (j === 3) {
    if ((i + 2) % 4 < 2) col = black;
  }
  return { h: face.h, c: tint(col, face.k) };
}

// --- theme recipes --------------------------------------------------------------------------------------

const STONE: LightOpts = { relief: 2.6, ambient: 0.46 };
const POLISH: LightOpts = { relief: 1.2, ambient: 0.6, spec: 0.12, specPow: 22 };
const METAL: LightOpts = { relief: 2.2, ambient: 0.4, spec: 0.38, specPow: 14 };
const FRAME: LightOpts = { relief: 2.4, ambient: 0.42, spec: 0.14, specPow: 18, wrap: false };

const RECIPES: Record<HudThemeId, Recipe> = {
  imperium: {
    panel: () => ({
      surface: masonry({
        rows: 4,
        blocksPerRow: 3,
        palette: ["#3a312a", "#342c25", "#3f352d", "#2f2822"],
        mortarColor: "#130f0c",
        mortar: 3,
        bevel: 5,
        tone: 0.1,
        grain: 0.3,
        pits: 0.16,
        wobble: 1.4,
        seed: 11,
      }),
      light: { relief: 1.8, ambient: 0.5 },
    }),
    bar: () => ({
      surface: wood({ planks: 4, dark: "#20150e", light: "#473120", seed: 21 }),
      light: { relief: 1.6, ambient: 0.5 },
    }),
    head: () => ({
      surface: masonry({
        rows: 8,
        blocksPerRow: 4,
        palette: ["#9a4a32", "#a8553a", "#8c402b", "#b3603f", "#7f3a28"],
        mortarColor: "#c9bb9c",
        mortar: 3.4,
        bevel: 2.6,
        jitter: 0.25,
        tone: 0.2,
        grain: 0.32,
        pits: 0.12,
        wobble: 1,
        seed: 31,
      }),
      light: STONE,
    }),
    inset: () => ({
      surface: speckled({
        base: "#181514",
        flecks: ["#22201e", "#2b2726", "#0f0d0c"],
        cell: 6,
        density: 0.5,
        seed: 41,
      }),
      light: { relief: 1.5, ambient: 0.6 },
    }),
    btn: () => ({
      surface: marble({
        base: "#e0d3b6",
        cloud: "#d1c19f",
        vein: "#a8956f",
        bands: [0, 4],
        turbulence: 0.45,
        sharpness: 4,
        strength: 0.24,
        seed: 51,
      }),
      light: { relief: 1.6, ambient: 0.58 },
    }),
    accent: () => ({
      surface: bronze({
        base: "#a8742c",
        bright: "#f2cb63",
        patina: "#6d8f6f",
        patinaAmount: 0.12,
        dimples: 10,
        seed: 61,
      }),
      light: METAL,
    }),
    extra: () => ({
      surface: reticulatum({
        cells: 8,
        palette: ["#a48a62", "#b0976c", "#97805a", "#8d6f52"],
        mortarColor: "#d2c6aa",
        seed: 71,
      }),
      light: STONE,
    }),
    frame: () => ({ surface: frame9({ edge: 192, border: 48, sample: imperiumFrame }), light: FRAME }),
    btnframe: () => ({
      surface: frame9({ edge: 32, border: 14, sample: bevelFrame("#d9c8a4", "#7d6c50", 5) }),
      light: FRAME,
    }),
  },
  aedile: {
    panel: () => ({
      surface: blueprint({ base: "#0e263d", line: "#86d6ff", seed: 12 }),
      light: { relief: 0.8, ambient: 0.7 },
    }),
    bar: () => ({
      surface: brushedMetal({ base: "#1c242b", bright: "#3d4852", seed: 22 }),
      light: { relief: 1.4, ambient: 0.55, spec: 0.1, specPow: 20 },
    }),
    head: () => ({
      surface: concrete({ base: "#5f6a74", seam: 128, seed: 32 }),
      light: { relief: 1.8, ambient: 0.55 },
    }),
    inset: () => ({
      surface: blueprint({ base: "#071726", line: "#5ab4e6", minor: 16, major: 128, seed: 42 }),
      light: { relief: 0.6, ambient: 0.75 },
    }),
    btn: () => ({
      surface: concrete({ base: "#c9d1d7", seam: 0, seed: 52 }),
      light: { relief: 1.4, ambient: 0.6 },
    }),
    accent: () => ({
      surface: brushedMetal({ base: "#1a78cf", bright: "#7ccbff", seed: 62 }),
      light: { relief: 1.2, ambient: 0.6, spec: 0.2, specPow: 18 },
    }),
    extra: () => ({
      surface: masonry({
        rows: 8,
        blocksPerRow: 4,
        palette: ["#8d5a47", "#99634e", "#80503f", "#a36b55"],
        mortarColor: "#b9bdbd",
        mortar: 3,
        bevel: 2.2,
        tone: 0.14,
        grain: 0.2,
        pits: 0.05,
        seed: 72,
      }),
      light: STONE,
    }),
    frame: () => ({ surface: frame9({ edge: 64, border: 32, sample: aedileFrame }), light: { ...FRAME, spec: 0.32 } }),
    btnframe: () => ({
      surface: frame9({ edge: 24, border: 12, sample: bevelFrame("#d6dde2", "#5b6670", 6, 9) }),
      light: FRAME,
    }),
  },
  domus: {
    panel: () => ({
      surface: plaster({ base: "#611f19", shade: "#431411", cracks: 6, seed: 13 }),
      light: { relief: 1.3, ambient: 0.6 },
    }),
    bar: () => ({
      surface: mosaic({
        tessera: 8,
        grout: "#8d8375",
        pattern: (i, j) => {
          const r = hash2(i, j, 5);
          return r < 0.08 ? "#ddd5c2" : r < 0.2 ? "#faf7ee" : "#f1ecde";
        },
        seed: 23,
      }),
      light: { relief: 2, ambient: 0.5, spec: 0.06, specPow: 12 },
    }),
    head: () => ({
      surface: marble({
        base: "#f8f6f0",
        cloud: "#ece8de",
        vein: "#b3aea6",
        bands: [1, 2],
        turbulence: 1.2,
        sharpness: 11,
        strength: 0.42,
        seed: 33,
      }),
      light: POLISH,
    }),
    inset: () => ({
      surface: wax({ base: "#1f1611", scratchColor: "#6b5a47", scratches: 16, seed: 43 }),
      light: { relief: 1.6, ambient: 0.55, spec: 0.1, specPow: 10 },
    }),
    btn: () => ({
      surface: bronze({
        base: "#96672d",
        bright: "#e6bd69",
        patina: "#4f8f7f",
        patinaAmount: 0.3,
        dimples: 11,
        seed: 53,
      }),
      light: METAL,
    }),
    accent: () => ({
      surface: speckled({
        base: "#4a1a29",
        flecks: ["#683040", "#7b4753", "#582535", "#93666f"],
        cell: 5,
        density: 0.5,
        seed: 63,
      }),
      light: POLISH,
    }),
    extra: () => ({
      surface: papyrus({ base: "#e9dcb8", fibre: "#cdb685", seed: 73 }),
      light: { relief: 1.4, ambient: 0.62 },
    }),
    frame: () => ({ surface: frame9({ edge: 192, border: 48, sample: domusFrame }), light: { ...FRAME, relief: 2 } }),
    btnframe: () => ({
      surface: frame9({ edge: 32, border: 12, sample: bevelFrame("#faf8f2", "#aba498", 8) }),
      light: FRAME,
    }),
  },
};

export type ThemeTextureVars = Record<string, string>;

const cache = new Map<HudThemeId, Promise<ThemeTextureVars>>();

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

let preloading = false;

/** Build the other skins' materials in the background, one after another, so switching is instant. */
export function preloadOtherThemes(current: HudThemeId): void {
  if (preloading) return;
  preloading = true;
  const rest = HUD_THEMES.map((t) => t.id).filter((id) => id !== current);
  // well after the first paint and the city's own start-up work
  void rest.reduce(
    (chain, id) => chain.then(() => loadThemeTextures(id)).then(() => pause(400)),
    pause(6000)
  );
}

let firstTheme = true;

/**
 * Generate (once) every material of a theme; resolves to `--rh-tex-*` custom property values.
 * The first skin asked for is built in one go (a fraction of a second) so the interface is dressed
 * before the city starts building; later ones yield between materials.
 */
export function loadThemeTextures(id: HudThemeId): Promise<ThemeTextureVars> {
  let pending = cache.get(id);
  if (!pending) {
    const immediate = firstTheme;
    firstTheme = false;
    if (immediate) {
      const vars: ThemeTextureVars = {};
      for (const [name, make] of Object.entries(RECIPES[id])) {
        const { surface, light } = make();
        vars[`--rh-tex-${name}`] = `url("${renderSurface(surface, light).toDataURL("image/png")}")`;
      }
      pending = Promise.resolve(vars);
    } else {
      pending = (async () => {
        const vars: ThemeTextureVars = {};
        for (const [name, make] of Object.entries(RECIPES[id])) {
          const { surface, light } = make();
          const url = await canvasToUrl(renderSurface(surface, light));
          vars[`--rh-tex-${name}`] = `url("${url}")`;
          // yield between materials so generation never holds up a frame for long
          await pause(0);
        }
        return vars;
      })();
    }
    cache.set(id, pending);
  }
  return pending;
}
