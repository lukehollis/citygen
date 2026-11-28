import type { Scenario } from "./types";

export interface DistrictWater {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface QuaySegment {
  x: number;
  z: number;
  w: number;
  d: number;
}

/** Compressed plan relationships outside the playable expansion court.
 * VOC: Blaeu 1649 canal blocks. Venice: de' Barbari 1500 enclosed ship basins.
 * These are local setting compositions, not geographic traces of entire cities. */
export function districtWater(s: Scenario): DistrictWater[] {
  switch (s.templateId || s.id) {
    case "voc":
      return [
        { id: "western-district-canal", x: 114, z: -28, w: 13, d: 294 },
        { id: "eastern-district-canal", x: 174, z: -28, w: 12, d: 294 },
        { id: "connecting-canal", x: 144, z: -169, w: 72, d: 12 },
      ];
    case "qin":
      return [{ id: "northern-wei-river", x: 40, z: -226, w: 450, d: 20 }];
    case "canal":
      return [{ id: "wen-feeder-channel", x: -32, z: -178, w: 146, d: 14 }];
    case "venice":
      return [
        { id: "old-ship-basin", x: 0, z: -139, w: 48, d: 44 },
        { id: "basin-access", x: -48, z: -139, w: 48, d: 11 },
        { id: "second-ship-basin", x: 111, z: -139, w: 46, d: 60 },
        { id: "basin-link", x: 55, z: -151, w: 68, d: 11 },
      ];
    default:
      return [];
  }
}

export function inDistrictWater(
  x: number,
  z: number,
  s: Scenario,
  margin = 0
): boolean {
  return districtWater(s).some(
    (p) =>
      Math.abs(x - p.x) < p.w / 2 + margin &&
      Math.abs(z - p.z) < p.d / 2 + margin
  );
}

export function districtBridges(
  s: Scenario
): { x: number; z: number; w: number; d: number }[] {
  return (s.templateId || s.id) === "voc"
    ? [-105, 39].flatMap((z) => [114, 174].map((x) => ({ x, z, w: 22, d: 4.1 })))
    : [];
}

/** The deck and walking surface use the same quadratic rise; water stays below. */
export function bridgeHeight(x: number, z: number, s: Scenario): number | null {
  const b = districtBridges(s).find(
    (bridge) => Math.abs(x - bridge.x) <= bridge.w / 2 && Math.abs(z - bridge.z) <= 1.7
  );
  return b ? 0.19 + 1.2 * (1 - ((x - b.x) / 11) ** 2) : null;
}

/** Exact interval subtraction keeps every water junction open, including
 * fractional-width channels. A wall belongs only to an exposed basin edge. */
export function quaySegments(
  p: DistrictWater,
  all: DistrictWater[]
): QuaySegment[] {
  const out: QuaySegment[] = [];
  for (const side of [-1, 1]) {
    for (const horizontal of [false, true]) {
      const length = horizontal ? p.w : p.d;
      const boundary = horizontal
        ? p.z + (side * p.d) / 2
        : p.x + (side * p.w) / 2;
      const centre = horizontal ? p.x : p.z;
      const cuts = all
        .filter(
          (b) =>
            b.id !== p.id &&
            Math.abs(boundary - (horizontal ? b.z : b.x)) <=
              (horizontal ? b.d : b.w) / 2 + 0.05
        )
        .map(
          (b) =>
            [
              Math.max(
                -length / 2,
                (horizontal ? b.x : b.z) - (horizontal ? b.w : b.d) / 2 - centre
              ),
              Math.min(
                length / 2,
                (horizontal ? b.x : b.z) + (horizontal ? b.w : b.d) / 2 - centre
              ),
            ] as const
        )
        .filter(([a, b]) => b > a)
        .sort((a, b) => a[0] - b[0]);

      let cursor = -length / 2;
      const add = (a: number, b: number) => {
        if (b - a < 0.01) return;
        out.push({
          x: horizontal
            ? p.x + (a + b) / 2
            : p.x + side * (p.w / 2 + 0.22),
          z: horizontal
            ? p.z + side * (p.d / 2 + 0.22)
            : p.z + (a + b) / 2,
          w: horizontal ? b - a : 0.44,
          d: horizontal ? 0.44 : b - a,
        });
      };
      for (const [a, b] of cuts) {
        if (a > cursor) add(cursor, a);
        cursor = Math.max(cursor, b);
      }
      add(cursor, length / 2);
    }
  }
  return out;
}
