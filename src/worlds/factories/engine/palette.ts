/** Miyazaki 16 (Lospec, by Pixelsnorf), the factory colour scheme.
 * Ported from client/src/supply/palette.ts and art/supply/miyazaki.py. */
export const miyazaki = {
  ink: "#232228",
  navy: "#284261",
  umber: "#5f5854",
  olive: "#878573",
  khaki: "#b8b095",
  mint: "#c3d5c7",
  cream: "#ebecdc",
  teal: "#2485a6",
  sky: "#54bad2",
  brown: "#754d45",
  red: "#c65046",
  salmon: "#e6928a",
  forest: "#1e7453",
  grass: "#55a058",
  lime: "#a1bf41",
  gold: "#e3c054",
} as const;

export type PaletteName = keyof typeof miyazaki;
export type MiyazakiMaterialSpec = PaletteName | readonly [PaletteName, number][];

/** A weighted sRGB mix of palette colours, as a hex string. */
export function mix(...parts: [PaletteName, number][]): string {
  const total = parts.reduce((a, [, w]) => a + w, 0);
  const rgb = [0, 2, 4].map(
    (i) =>
      parts.reduce(
        (a, [name, w]) => a + parseInt(miyazaki[name].slice(1 + i, 3 + i), 16) * w,
        0
      ) / total
  );
  return (
    "#" +
    rgb
      .map((v) =>
        Math.round(Math.min(255, Math.max(0, v)))
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

/** Complete Miyazaki-16 material table from art/supply/miyazaki.py. */
export const MIYAZAKI_MATERIALS: Record<string, MiyazakiMaterialSpec> = {
  // Masonry, plaster and earth
  stone: [
    ["cream", 0.55],
    ["khaki", 0.3],
    ["gold", 0.1],
    ["salmon", 0.05],
  ],
  light: [
    ["cream", 0.88],
    ["gold", 0.12],
  ],
  plaster: [
    ["cream", 0.9],
    ["gold", 0.1],
  ],
  "plaster-ivory": [
    ["cream", 0.7],
    ["khaki", 0.22],
    ["salmon", 0.08],
  ],
  "plaster-honey": [
    ["gold", 0.55],
    ["cream", 0.45],
  ],
  "plaster-salmon": "salmon",
  "plaster-sage": [
    ["mint", 0.6],
    ["olive", 0.4],
  ],
  "mint-plaster": "mint",
  sand: [
    ["khaki", 0.5],
    ["gold", 0.3],
    ["salmon", 0.2],
  ],
  earth: [
    ["khaki", 0.5],
    ["brown", 0.4],
    ["salmon", 0.1],
  ],
  "earth-light": [
    ["khaki", 0.6],
    ["gold", 0.22],
    ["salmon", 0.18],
  ],
  soil: [
    ["brown", 0.6],
    ["umber", 0.4],
  ],
  "steppe-plaster": [
    ["khaki", 0.4],
    ["cream", 0.3],
    ["gold", 0.18],
    ["salmon", 0.12],
  ],
  "steppe-dry": [
    ["khaki", 0.6],
    ["gold", 0.25],
    ["salmon", 0.15],
  ],
  "steppe-shadow": "brown",
  "qin-earth-sun": [
    ["khaki", 0.65],
    ["brown", 0.2],
    ["salmon", 0.15],
  ],
  "qin-earth-side": [
    ["khaki", 0.6],
    ["brown", 0.4],
  ],
  "qin-earth-light": [
    ["khaki", 0.6],
    ["gold", 0.24],
    ["salmon", 0.16],
  ],
  "qin-floor-brick": [
    ["olive", 0.6],
    ["umber", 0.4],
  ],
  // Brick and roof tile
  brick: [
    ["red", 0.55],
    ["brown", 0.45],
  ],
  "brick-warm": [
    ["red", 0.7],
    ["brown", 0.3],
  ],
  "brick-ochre": [
    ["gold", 0.55],
    ["brown", 0.45],
  ],
  "brick-deep": [
    ["brown", 0.8],
    ["red", 0.2],
  ],
  "brick-rose": [
    ["red", 0.6],
    ["salmon", 0.4],
  ],
  "london-brick": [
    ["brown", 0.65],
    ["red", 0.35],
  ],
  "london-light": [
    ["salmon", 0.7],
    ["khaki", 0.3],
  ],
  "steppe-brick": [
    ["khaki", 0.65],
    ["red", 0.35],
  ],
  tile: [
    ["red", 0.85],
    ["salmon", 0.15],
  ],
  "tile-warm": [
    ["red", 0.75],
    ["brown", 0.25],
  ],
  "tile-pale": [
    ["salmon", 0.6],
    ["khaki", 0.4],
  ],
  clay: [
    ["red", 0.7],
    ["gold", 0.3],
  ],
  // Slate, metal and glass
  "slate-blue": "navy",
  "slate-grey": [
    ["umber", 0.55],
    ["navy", 0.45],
  ],
  "mint-slate": [
    ["navy", 0.65],
    ["olive", 0.35],
  ],
  iron: [
    ["navy", 0.5],
    ["umber", 0.5],
  ],
  "glass-blue": [
    ["navy", 0.6],
    ["teal", 0.4],
  ],
  "london-glass": [
    ["navy", 0.75],
    ["teal", 0.25],
  ],
  "glass-warm": [
    ["mint", 0.5],
    ["khaki", 0.5],
  ],
  gold: "gold",
  // Timber, paint and textiles
  dark: [
    ["ink", 0.75],
    ["brown", 0.25],
  ],
  wood: "brown",
  woodlight: [
    ["brown", 0.6],
    ["gold", 0.4],
  ],
  "door-sage": [
    ["forest", 0.65],
    ["khaki", 0.35],
  ],
  "door-teal": [
    ["teal", 0.7],
    ["navy", 0.3],
  ],
  "door-ochre": [
    ["gold", 0.7],
    ["brown", 0.3],
  ],
  sash: "cream",
  "london-sash": "cream",
  cloth: [
    ["cream", 0.8],
    ["gold", 0.2],
  ],
  red: "red",
  blue: "teal",
  skin: [
    ["salmon", 0.55],
    ["brown", 0.45],
  ],
  // Planting and water
  green: "grass",
  tea: [
    ["forest", 0.6],
    ["grass", 0.4],
  ],
  "leaf-deep": "forest",
  "leaf-soft": "grass",
  "leaf-light": [
    ["lime", 0.7],
    ["grass", 0.3],
  ],
  "leaf-shadow": [
    ["forest", 0.75],
    ["navy", 0.25],
  ],
  "steppe-green": [
    ["grass", 0.65],
    ["olive", 0.35],
  ],
  "steppe-leaf": [
    ["lime", 0.6],
    ["grass", 0.4],
  ],
  "steppe-stem": "olive",
  reed: [
    ["khaki", 0.5],
    ["gold", 0.38],
    ["salmon", 0.12],
  ],
  "steppe-water": "teal",
  "paddy-water": [
    ["teal", 0.55],
    ["mint", 0.45],
  ],
  "casing-limestone-0": [
    ["cream", 0.9],
    ["gold", 0.1],
  ],
  "casing-limestone-1": [
    ["cream", 0.92],
    ["gold", 0.08],
  ],
  "casing-limestone-2": [
    ["cream", 0.88],
    ["gold", 0.12],
  ],
  "casing-limestone-3": [
    ["cream", 0.9],
    ["gold", 0.1],
  ],
};

export const MIYAZAKI_ASSET_OVERRIDES: Record<string, string> = {
  "hero-silk:sand": "steppe-plaster",
  "hero-silk:brick": "steppe-brick",
  "palm:green": "leaf-shadow",
};

export function miyazakiHexFor(
  key: string,
  fallback = "#b8b095",
  asset?: string
): string {
  const rawBase = key.split(".")[0];
  const base =
    (asset ? MIYAZAKI_ASSET_OVERRIDES[`${asset}:${rawBase}`] : undefined) ?? rawBase;
  const spec = MIYAZAKI_MATERIALS[base];
  if (!spec) return fallback;
  if (typeof spec === "string") return miyazaki[spec];
  return mix(...(spec as [PaletteName, number][]));
}

export function miyazakiLinearRgba(hex: string): [number, number, number, number] {
  const clean = hex.startsWith("#") ? hex.slice(1) : hex;
  const lin = (v: number) =>
    v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  return [
    lin(parseInt(clean.slice(0, 2), 16) / 255),
    lin(parseInt(clean.slice(2, 4), 16) / 255),
    lin(parseInt(clean.slice(4, 6), 16) / 255),
    1,
  ];
}
