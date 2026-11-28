import { boundsData } from "../data";
import { t } from "./i18n";
import type { Building, Scenario } from "./types";

export const measured = boundsData as Record<
  string,
  { min: number[]; max: number[]; triangles?: number }
>;

/** The build footprint includes exported roof overhangs, steps and fixed furniture. */
export function meshFootprint(b: Building): [number, number] {
  const a = measured[b.asset];
  if (!a) return b.size;
  return [0, 2].map(
    (axis, i) =>
      Math.ceil(
        Math.max(
          b.size[i],
          2 * Math.max(Math.abs(a.min[axis]), Math.abs(a.max[axis])) + 0.1
        ) * 2
      ) / 2
  ) as [number, number];
}

export function withMeshFootprints(s: Scenario): Scenario {
  const id = s.templateId || s.id;
  return {
    ...s,
    buildings: s.buildings.map((b) => {
      let asset = b.asset;
      if (id === "giza" && b.id === "quarry") asset = "egypt-quarry";
      if (id === "giza" && b.id === "construction") asset = "egypt-construction";
      if (id === "giza" && b.id === "acacia") asset = "period-timber-yard";
      if (id === "giza" && ["grain", "stone-landing"].includes(b.id))
        asset = "egypt-store";
      if (b.asset === "quarry" && b.kind === "source") {
        if (b.item === "timber") asset = "period-timber-yard";
        if (b.item === "fuel") asset = "period-fuel-yard";
        if (b.item === "clay") asset = "period-clay-yard";
      }
      // Older Giza yards still carry the first names of these two courts.
      const label =
        id === "giza" && b.label === "Grain landing"
          ? t("Grain receiving court")
          : id === "giza" && b.label === "Tura stone landing"
            ? t("Tura stone receiving court")
            : b.label;
      const rendered = { ...b, asset, label };
      return { ...rendered, size: meshFootprint(rendered) };
    }),
  };
}

export function cargoModel(
  s: Scenario,
  item: string
): { asset: string; scale: number } {
  const id = s.templateId || s.id;
  if (id === "toyota" && item === "car") return { asset: "period-car", scale: 0.85 };
  if (id === "qin" && ["warrior", "fired", "formed"].includes(item)) {
    return {
      asset: item === "warrior" ? "qin-painted-figure" : "qin-figure",
      scale: 0.7,
    };
  }
  if (["water", "beer", "lacquer", "pigment"].includes(item))
    return { asset: "cozy-pots", scale: 0.5 };
  if (["timber", "fuel", "plank"].includes(item))
    return { asset: "cozy-log-stack", scale: 0.4 };
  if (["grain", "pepper", "salt", "tea"].includes(item))
    return { asset: "empire-sacks2", scale: 0.55 };
  if (["fish", "herring", "barrel"].includes(item))
    return { asset: "barrel", scale: 0.65 };
  if (id === "giza" && ["stone", "block", "placed"].includes(item))
    return { asset: "cozy-limestone", scale: 0.7 };
  if (item === "bread") return { asset: "cozy-bread", scale: 0.7 };
  return { asset: "crate", scale: 0.6 };
}

/** Imported kit pieces have below-origin roots; place their lowest vertex on the ground. */
export function groundOffset(asset: string, scale = 1): number {
  return -(measured[asset]?.min[1] || 0) * scale;
}

export function sceneryRadius(asset: string, scale = 1): number {
  const a = measured[asset];
  return a
    ? Math.hypot(
        Math.max(Math.abs(a.min[0]), Math.abs(a.max[0])),
        Math.max(Math.abs(a.min[2]), Math.abs(a.max[2]))
      ) * scale
    : 0.5 * scale;
}
