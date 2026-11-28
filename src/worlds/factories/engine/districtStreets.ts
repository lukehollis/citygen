import type { Scenario } from "./types";

export interface DistrictStreet {
  x: number;
  z: number;
  w: number;
  d: number;
}

/** Local access lanes, at compressed game scale. They preserve the grain of
 * the inspected plans and aerials without claiming surveyed street coordinates. */
export function districtStreets(s: Scenario): DistrictStreet[] {
  switch (s.templateId || s.id) {
    case "eic":
    case "mint":
      return [100, 156].map((x) => ({ x, z: -12, w: 5, d: 322 }));
    case "voc":
      return [
        ...[103, 125, 163, 185, 212].map((x) => ({ x, z: -21.5, w: 3.5, d: 313 })),
        ...[-105, 39].map((z) => ({ x: 157.5, z, w: 147, d: 3.2 })),
      ];
    case "toyota":
      return [
        { x: 99, z: -33.5, w: 7, d: 369 },
        { x: 144.5, z: -43.5, w: 5, d: 351 },
        ...[-134, -63, 7, 77].map((z) => ({ x: 113, z, w: 78, d: 6 })),
      ];
    case "venice":
      return [160, 180, 195].map((x) => ({
        x,
        z: -27,
        w: x === 160 ? 4.5 : 3.1,
        d: 378,
      }));
    case "hanse":
      return [
        ...[100, 148, 185].map((x) => ({ x, z: -16, w: 4, d: 324 })),
        { x: -31, z: -195, w: 5, d: 49 },
        { x: 31, z: -195, w: 4, d: 49 },
        { x: 0, z: -217, w: 63, d: 4 },
        { x: 0, z: -173, w: 63, d: 4 },
      ];
    case "woolwich":
      return [
        { x: -67, z: -29, w: 3.5, d: 374 },
        { x: 87, z: -121, w: 5, d: 210 },
        ...[-184, -156, -116].map((z) => ({ x: 45, z, w: 82, d: 4 })),
      ];
    case "canal":
      return [
        { x: 0, z: -162, w: 5, d: 26 },
        { x: 0, z: -190, w: 5, d: 9 },
        { x: 46, z: -170, w: 4, d: 58 },
        { x: 119, z: -144, w: 30, d: 4 },
      ];
    default:
      return [];
  }
}

export function onDistrictStreet(
  x: number,
  z: number,
  s: Scenario,
  margin = 0
): boolean {
  return districtStreets(s).some(
    (p) =>
      Math.abs(x - p.x) < p.w / 2 + margin &&
      Math.abs(z - p.z) < p.d / 2 + margin
  );
}
