import type { Palette } from "@/worlds/cities/engine/palette";
import { SURF, type Solid, type Surface } from "@/worlds/cities/engine/solids";
import type { VariantPreset } from "./presets";

export interface SolidTransformAnchor {
  x: number;
  y: number;
  z: number;
}

function channels(hex: string): [number, number, number] | null {
  const match = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(hex);
  if (!match) return null;
  let value = match[1];
  if (value.length === 3) value = value.split("").map((c) => c + c).join("");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

export function mixHex(a: string, b: string, amount: number): string {
  const ca = channels(a);
  const cb = channels(b);
  if (!ca || !cb) return a;
  const t = Math.max(0, Math.min(1, amount));
  const values = ca.map((value, i) => Math.round(value + (cb[i] - value) * t));
  return `#${values.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function isRoof(solid: Solid): boolean {
  return solid.t === "gable" || solid.t === "hip" || solid.t === "pyr" ||
    solid.t === "vault" || solid.surf?.k === SURF.roof;
}

function colorTarget(solid: Solid, preset: VariantPreset): string {
  const kind = solid.surf?.k ?? solid.top?.k;
  if (kind === SURF.roof || solid.t === "gable" || solid.t === "hip" || solid.t === "pyr" || solid.t === "vault") {
    return preset.roof;
  }
  if (kind === SURF.wood) return preset.wood;
  if (kind === SURF.foliage) return preset.foliage;
  if (kind === SURF.facade) return preset.plaster;
  if (kind === SURF.glass || kind === SURF.ground) return solid.c;
  return preset.stone;
}

function transformSurface(
  surface: Surface | undefined,
  preset: VariantPreset
): Surface | undefined {
  if (!surface) return undefined;
  const transformed = { ...surface };
  if (transformed.a !== undefined && surface.k === SURF.facade) {
    transformed.a *= preset.heightScale;
  }
  if (transformed.b !== undefined && surface.k === SURF.facade) {
    transformed.b *= preset.footprintScale;
  }
  if (transformed.base !== undefined) transformed.base *= preset.heightScale;
  return transformed;
}

function scaleExtrusionRoof(
  points: [number, number][],
  scale: number
): [number, number][] {
  if (points.length === 0 || scale === 1) return points;
  const center = points.reduce(
    (sum, point) => [sum[0] + point[0] / points.length, sum[1] + point[1] / points.length],
    [0, 0]
  );
  return points.map(([x, z]) => [
    center[0] + (x - center[0]) * scale,
    center[1] + (z - center[1]) * scale,
  ]);
}

export function transformSolids(
  solids: Solid[],
  preset: VariantPreset,
  anchor: SolidTransformAnchor,
  transformPlan = true
): Solid[] {
  return solids.map((source) => {
    const roof = isRoof(source);
    const pitched = source.t === "gable" || source.t === "hip" || source.t === "pyr" ||
      source.t === "vault" || source.t === "dome" || source.t === "ring";
    const overhang = roof && pitched ? preset.roofOverhangScale : 1;
    const planScale = transformPlan ? preset.footprintScale : 1;
    const heightScale = transformPlan ? preset.heightScale : 1;
    const solid = {
      ...source,
      c: mixHex(source.c, colorTarget(source, preset), preset.colorBlend),
      surf: transformSurface(source.surf, preset),
      top: transformSurface(source.top, preset),
      life: source.life ? { ...source.life } : undefined,
    } as Solid;
    solid.y = anchor.y + (source.y - anchor.y) * heightScale;
    solid.h = source.h * heightScale * (roof ? preset.roofRiseScale : 1);
    if (source.g !== undefined) solid.g = anchor.y + (source.g - anchor.y) * heightScale;

    if (solid.t !== "ext") {
      solid.x = anchor.x + (solid.x - anchor.x) * planScale;
      solid.z = anchor.z + (solid.z - anchor.z) * planScale;
    }

    switch (solid.t) {
      case "box":
      case "bevel":
        solid.w *= planScale;
        solid.d *= planScale;
        if (solid.t === "bevel") solid.bevel *= Math.min(planScale, heightScale);
        break;
      case "gable":
      case "hip":
      case "pyr":
      case "vault":
        solid.w *= planScale * overhang;
        solid.d *= planScale * overhang;
        break;
      case "frustum":
        solid.w *= planScale;
        solid.d *= planScale;
        solid.w2 *= planScale;
        solid.d2 *= planScale;
        break;
      case "cyl":
        solid.r *= planScale;
        if (solid.r2 !== undefined) solid.r2 *= planScale;
        break;
      case "dome":
        solid.r *= planScale * overhang;
        break;
      case "ring":
        solid.rx *= planScale * overhang;
        solid.rz *= planScale * overhang;
        solid.th *= planScale;
        break;
      case "ext": {
        const points = solid.pts.map(([x, z]) => [
          anchor.x + (x - anchor.x) * planScale,
          anchor.z + (z - anchor.z) * planScale,
        ] as [number, number]);
        solid.pts = roof ? scaleExtrusionRoof(points, preset.roofOverhangScale) : points;
        break;
      }
      case "arcade":
        solid.w *= planScale;
        solid.d *= planScale;
        solid.aw *= planScale;
        solid.ah *= heightScale;
        break;
      case "column":
        solid.r *= planScale;
        if (solid.paint) solid.paint = mixHex(solid.paint, preset.plaster, preset.colorBlend);
        break;
    }
    if (solid.t === "gable" && solid.c2) {
      solid.c2 = mixHex(solid.c2, preset.plaster, preset.colorBlend);
    }
    return solid;
  });
}

export function transformChimneys(
  chimneys: [number, number, number][] | undefined,
  preset: VariantPreset,
  anchor: SolidTransformAnchor
): [number, number, number][] | undefined {
  return chimneys?.map(([x, y, z]) => [
    anchor.x + (x - anchor.x) * preset.footprintScale,
    anchor.y + (y - anchor.y) * preset.heightScale,
    anchor.z + (z - anchor.z) * preset.footprintScale,
  ]);
}

export function variantPalette(pal: Palette, preset: VariantPreset): Palette {
  return {
    ...pal,
    walls: pal.walls.map((color) => mixHex(color, preset.plaster, preset.colorBlend)),
    roofs: pal.roofs.map((color) => mixHex(color, preset.roof, preset.colorBlend)),
    stone: mixHex(pal.stone, preset.stone, preset.colorBlend),
    marble: mixHex(pal.marble, preset.stone, preset.colorBlend * 0.65),
    accent: [...pal.accent],
    trees: pal.trees.map((color) => mixHex(color, preset.foliage, preset.colorBlend)),
  };
}

interface Envelope {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export function solidEnvelope(solids: Solid[]): Envelope | null {
  if (solids.length === 0) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  const include = (x: number, z: number): void => {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  };
  const rectangle = (x: number, z: number, w: number, d: number, rot = 0): void => {
    const ex = (Math.abs(Math.cos(rot)) * w + Math.abs(Math.sin(rot)) * d) / 2;
    const ez = (Math.abs(Math.sin(rot)) * w + Math.abs(Math.cos(rot)) * d) / 2;
    include(x - ex, z - ez); include(x + ex, z + ez);
  };
  for (const solid of solids) {
    minY = Math.min(minY, solid.y);
    maxY = Math.max(maxY, solid.y + solid.h);
    switch (solid.t) {
      case "box":
      case "bevel":
      case "gable":
      case "hip":
      case "pyr":
      case "vault":
      case "arcade":
        rectangle(solid.x, solid.z, solid.w, solid.d, solid.rot);
        break;
      case "frustum":
        rectangle(solid.x, solid.z, Math.max(solid.w, solid.w2), Math.max(solid.d, solid.d2), solid.rot);
        break;
      case "cyl":
      case "column": {
        const radius = solid.t === "cyl" ? Math.max(solid.r, solid.r2 ?? 0) : solid.r;
        include(solid.x - radius, solid.z - radius);
        include(solid.x + radius, solid.z + radius);
        break;
      }
      case "dome":
        include(solid.x - solid.r, solid.z - solid.r);
        include(solid.x + solid.r, solid.z + solid.r);
        break;
      case "ring": {
        const rot = solid.rot ?? 0;
        const ex = Math.hypot(Math.cos(rot) * solid.rx, Math.sin(rot) * solid.rz);
        const ez = Math.hypot(Math.sin(rot) * solid.rx, Math.cos(rot) * solid.rz);
        include(solid.x - ex, solid.z - ez);
        include(solid.x + ex, solid.z + ez);
        break;
      }
      case "ext":
        for (const [x, z] of solid.pts) include(x, z);
        break;
    }
  }
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

export function fitSolidsToEnvelope(
  solids: Solid[],
  dimensions: [number, number, number],
  anchor: SolidTransformAnchor
): { solids: Solid[]; scale: number } {
  const bounds = solidEnvelope(solids);
  if (!bounds) return { solids, scale: 1 };
  const measured = [
    bounds.maxX - bounds.minX,
    bounds.maxZ - bounds.minZ,
    bounds.maxY - bounds.minY,
  ];
  const required = Math.min(
    1,
    dimensions[0] / Math.max(1e-6, measured[0]),
    dimensions[1] / Math.max(1e-6, measured[1]),
    dimensions[2] / Math.max(1e-6, measured[2])
  );
  if (required >= 1) return { solids, scale: 1 };
  const scale = required * 0.9995;
  const correction: VariantPreset = {
    key: "envelope-correction",
    name: "Envelope correction",
    footprintScale: scale,
    heightScale: scale,
    roofRiseScale: 1,
    roofOverhangScale: 1,
    stone: "#ffffff",
    plaster: "#ffffff",
    roof: "#ffffff",
    wood: "#ffffff",
    foliage: "#ffffff",
    colorBlend: 0,
  };
  return { solids: transformSolids(solids, correction, anchor), scale };
}

function canonical(value: unknown): unknown {
  if (typeof value === "number") return Math.round(value * 100000) / 100000;
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const item = (value as Record<string, unknown>)[key];
      if (item !== undefined) result[key] = canonical(item);
    }
    return result;
  }
  return value;
}

export function solidSignature(
  solids: Solid[],
  chimneys?: [number, number, number][]
): string {
  return JSON.stringify(canonical({ solids, chimneys }));
}
