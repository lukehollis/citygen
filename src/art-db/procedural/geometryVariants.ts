import { BufferGeometry } from "three";
import type { VariantPreset } from "./presets";

function srgbChannels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [
    ((value >> 16) & 255) / 255,
    ((value >> 8) & 255) / 255,
    (value & 255) / 255,
  ];
}

function recolorGeometry(geometry: BufferGeometry, preset: VariantPreset): void {
  const attribute = geometry.getAttribute("color");
  if (!attribute || attribute.itemSize < 3) return;
  const stone = srgbChannels(preset.stone);
  const roof = srgbChannels(preset.roof);
  const wood = srgbChannels(preset.wood);
  const foliage = srgbChannels(preset.foliage);
  const array = attribute.array;
  for (let i = 0; i < attribute.count; i++) {
    const offset = i * attribute.itemSize;
    const color: [number, number, number] = [0, 0, 0];
    for (let c = 0; c < 3; c++) {
      color[c] = Math.pow(Math.max(0, Math.min(1, Number(array[offset + c]))), 1 / 2.2);
    }
    const [r, g, b] = color;
    const brightness = (r + g + b) / 3;
    const target = g > r * 1.03 && g > b * 1.04
      ? foliage
      : r > g * 1.1 && g > b * 1.06
        ? brightness < 0.43 ? wood : roof
        : stone;
    for (let c = 0; c < 3; c++) {
      const srgb = color[c] + (target[c] - color[c]) * preset.colorBlend;
      array[offset + c] = Math.pow(Math.max(0, Math.min(1, srgb)), 2.2);
    }
  }
  attribute.needsUpdate = true;
}

export function transformGeometry(
  source: BufferGeometry,
  preset: VariantPreset,
  variantId: string,
  sourceId: string,
  seed: number,
  dimensions: [number, number, number]
): BufferGeometry {
  const geometry = source.clone();
  geometry.scale(preset.footprintScale, preset.heightScale, preset.footprintScale);
  const bounds = geometryBounds(geometry);
  let envelopeFitScale = 1;
  if (bounds) {
    const required = Math.min(
      1,
      dimensions[0] / Math.max(1e-6, bounds.size[0]),
      dimensions[1] / Math.max(1e-6, bounds.size[2]),
      dimensions[2] / Math.max(1e-6, bounds.size[1])
    );
    if (required < 1) {
      envelopeFitScale = required * 0.9995;
      geometry.scale(envelopeFitScale, envelopeFitScale, envelopeFitScale);
    }
  }
  if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
  recolorGeometry(geometry, preset);
  geometry.userData.proceduralVariant = {
    id: variantId,
    sourceId,
    seed,
    footprintScale: preset.footprintScale,
    heightScale: preset.heightScale,
    envelopeFitScale,
  };
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function mixHash(hash: number, value: number): number {
  let mixed = hash ^ value;
  mixed = Math.imul(mixed, 16777619);
  mixed ^= mixed >>> 13;
  return mixed >>> 0;
}

export function geometrySignature(geometry: BufferGeometry): string {
  let a = 2166136261;
  let b = 2246822519;
  const absorb = (value: number): void => {
    const quantized = Number.isFinite(value) ? Math.round(value * 1000000) : 0x7fffffff;
    a = mixHash(a, quantized);
    b = mixHash(b, quantized ^ 0x5bd1e995);
  };
  const names = Object.keys(geometry.attributes).sort();
  for (const name of names) {
    const attribute = geometry.getAttribute(name);
    absorb(name.length);
    absorb(attribute.itemSize);
    absorb(attribute.count);
    for (let i = 0; i < attribute.array.length; i++) absorb(Number(attribute.array[i]));
  }
  if (geometry.index) {
    absorb(geometry.index.count);
    for (let i = 0; i < geometry.index.array.length; i++) absorb(geometry.index.array[i]);
  } else {
    absorb(0);
  }
  return `${a.toString(16).padStart(8, "0")}${b.toString(16).padStart(8, "0")}:${names.join(",")}`;
}

export interface GeometryBounds {
  min: [number, number, number];
  max: [number, number, number];
  size: [number, number, number];
}

export function geometryBounds(geometry: BufferGeometry): GeometryBounds | null {
  const position = geometry.getAttribute("position");
  if (!position || position.itemSize < 3 || position.count === 0) return null;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.count; i++) {
    for (let axis = 0; axis < 3; axis++) {
      const value = Number(position.array[i * position.itemSize + axis]);
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }
  return {
    min,
    max,
    size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
  };
}
