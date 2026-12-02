import { hashString } from "@/worlds/cities/engine/rng";
import type { TinyGladeArtAssetMeta } from "../types";

export interface VariantPreset {
  key: string;
  name: string;
  footprintScale: number;
  heightScale: number;
  roofRiseScale: number;
  roofOverhangScale: number;
  stone: string;
  plaster: string;
  roof: string;
  wood: string;
  foliage: string;
  colorBlend: number;
}

export const VARIANT_PRESETS: readonly VariantPreset[] = [
  {
    key: "v01-warm-compact",
    name: "Warm Travertine, Compact Massing",
    footprintScale: 0.96,
    heightScale: 0.97,
    roofRiseScale: 1.03,
    roofOverhangScale: 1.015,
    stone: "#d8c3a1",
    plaster: "#ead8bb",
    roof: "#bd6542",
    wood: "#71503a",
    foliage: "#879d62",
    colorBlend: 0.18,
  },
  {
    key: "v02-oxide-steep",
    name: "Oxide Limewash, Steepened Roof",
    footprintScale: 0.98,
    heightScale: 0.94,
    roofRiseScale: 1.06,
    roofOverhangScale: 0.99,
    stone: "#c8b394",
    plaster: "#dfba96",
    roof: "#a94f36",
    wood: "#624536",
    foliage: "#788e5b",
    colorBlend: 0.22,
  },
  {
    key: "v03-pearl-low",
    name: "Pearl Limewash, Low Roof",
    footprintScale: 0.94,
    heightScale: 0.99,
    roofRiseScale: 0.95,
    roofOverhangScale: 1.025,
    stone: "#ded7c8",
    plaster: "#eee4d2",
    roof: "#ca7851",
    wood: "#806047",
    foliage: "#93a96e",
    colorBlend: 0.16,
  },
  {
    key: "v04-russet-eaves",
    name: "Russet Tile, Sheltering Eaves",
    footprintScale: 0.97,
    heightScale: 0.96,
    roofRiseScale: 1.04,
    roofOverhangScale: 1.02,
    stone: "#cbb9a4",
    plaster: "#e4cdb4",
    roof: "#b65a3d",
    wood: "#684b38",
    foliage: "#829763",
    colorBlend: 0.2,
  },
  {
    key: "v05-sage-court",
    name: "Sage Weathering, Narrow Court",
    footprintScale: 0.95,
    heightScale: 0.98,
    roofRiseScale: 1.01,
    roofOverhangScale: 0.985,
    stone: "#c5c1aa",
    plaster: "#dedcc2",
    roof: "#c16d48",
    wood: "#705a42",
    foliage: "#718b5d",
    colorBlend: 0.24,
  },
  {
    key: "v06-honey-sheltered",
    name: "Honey Stone, Sheltered Roof",
    footprintScale: 0.925,
    heightScale: 0.965,
    roofRiseScale: 1.02,
    roofOverhangScale: 1.03,
    stone: "#d9bf91",
    plaster: "#ead3a9",
    roof: "#b96743",
    wood: "#765239",
    foliage: "#8c9d62",
    colorBlend: 0.21,
  },
] as const;

export const PROCEDURAL_VARIANT_MARKER = "::procedural:";

export function proceduralVariantId(sourceId: string, preset: VariantPreset): string {
  return `${sourceId}${PROCEDURAL_VARIANT_MARKER}${preset.key}`;
}

export function isProceduralVariantId(id: string): boolean {
  return id.includes(PROCEDURAL_VARIANT_MARKER);
}

export function proceduralSourceId(id: string): string {
  const marker = id.indexOf(PROCEDURAL_VARIANT_MARKER);
  return marker < 0 ? id : id.slice(0, marker);
}

export function proceduralSeed(id: string, contextKey = "preview"): number {
  return hashString(`${id}|${contextKey}`) || 1;
}

export function variantDimensions(
  meta: TinyGladeArtAssetMeta,
  preset: VariantPreset,
  scaleLength = true
): [number, number, number] {
  const [length, width, height] = meta.dimensionsM;
  return [
    length * (scaleLength ? preset.footprintScale : 1),
    width * preset.footprintScale,
    height * Math.min(1, preset.heightScale * preset.roofRiseScale),
  ];
}

export function variantMetadata(
  source: TinyGladeArtAssetMeta,
  preset: VariantPreset,
  scaleLength = true
): TinyGladeArtAssetMeta {
  return {
    ...source,
    id: proceduralVariantId(source.id, preset),
    title: `${source.title} — ${preset.name}`,
    dimensionsM: variantDimensions(source, preset, scaleLength),
    materials: [...source.materials],
    landmarkIds: source.landmarkIds ? [...source.landmarkIds] : undefined,
    tinyGladeDetails: [
      ...source.tinyGladeDetails,
      `Deterministic bounded variant: footprint ${(preset.footprintScale * 100).toFixed(1)}%, height ${(preset.heightScale * 100).toFixed(1)}%, roof rise ${(preset.roofRiseScale * 100).toFixed(1)}%, roof overhang ${(preset.roofOverhangScale * 100).toFixed(1)}% of the source parameters`,
      `Source-aware seed ${proceduralSeed(proceduralVariantId(source.id, preset))}; retained structural openings, load-bearing masses, architectural detail, and LOD flags`,
      "A single uniform correction is applied to the complete assembly when needed to keep emitted geometry inside this variant's declared envelope",
    ],
    historicalSources: [...source.historicalSources],
    audit: undefined,
  };
}
