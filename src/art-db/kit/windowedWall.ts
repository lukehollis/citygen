import type { V2 } from "@/worlds/cities/engine/geo";
import { SURF, type Solid, type Surface } from "@/worlds/cities/engine/solids";

export interface RomanWallOpening {
  /** Horizontal center relative to the wall center, in meters. */
  u: number;
  width: number;
  /** Bottom and height relative to the wall base, in meters. */
  bottom: number;
  height: number;
  /** A stone sill, lintel, and jambs; leave false for a plain brick reveal. */
  frame?: boolean;
  /** Recessed shutter, door, or dark interior backing color. */
  leafColor?: string;
}

export interface RomanWindowedWallOptions {
  c: V2;
  y: number;
  width: number;
  height: number;
  thickness: number;
  rot: number;
  color: string;
  surf: Surface;
  /** Which local depth side faces the street. */
  front?: 1 | -1;
  openings: RomanWallOpening[];
  /** Which of the wall's ends (1 its -u end, 2 its +u end) are a building's corners, where plaster wears back to the
   * stone; default both. The piers between openings never are. */
  corners?: number;
}

export interface RomanOpeningAnchor {
  c: V2;
  y: number;
  width: number;
  height: number;
  rot: number;
  front: V2;
}

function rotated(c: V2, u: number, v: number, rot: number): V2 {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  return [c[0] + u * cs - v * sn, c[1] + u * sn + v * cs];
}

/**
 * Boolean-free masonry assembled around genuine voids. Every structural piece remains in the
 * ordinary near/far meshes; only attached ornament should be marked detail by the caller.
 */
export function buildRomanWindowedWall(options: RomanWindowedWallOptions): {
  solids: Solid[];
  anchors: RomanOpeningAnchor[];
} {
  const { c, y, width, height, thickness, rot, color, surf } = options;
  const front = options.front ?? 1;
  if (![y, width, height, thickness, rot].every(Number.isFinite) || width <= 0 || height <= 0 || thickness <= 0) {
    throw new Error("Roman windowed wall requires finite positive dimensions");
  }
  const openings = [...options.openings].sort((a, b) => a.u - b.u);
  const cuts = [-width / 2, width / 2];
  for (const opening of openings) {
    const { u, width: ow, bottom, height: oh } = opening;
    if (![u, ow, bottom, oh].every(Number.isFinite) || ow <= 0 || oh <= 0 || bottom < 0 || bottom + oh > height) {
      throw new Error("Roman wall opening lies outside its wall");
    }
    if (Math.abs(u) + ow / 2 > width / 2 + 1e-6) throw new Error("Roman wall opening crosses the wall end");
    cuts.push(u - ow / 2, u + ow / 2);
  }
  for (let i = 1; i < openings.length; i++) {
    if (openings[i].u - openings[i].width / 2 < openings[i - 1].u + openings[i - 1].width / 2 - 1e-6) {
      throw new Error("Roman wall openings must not overlap");
    }
  }
  const uniqueCuts = cuts.sort((a, b) => a - b).filter((value, index, all) => index === 0 || Math.abs(value - all[index - 1]) > 1e-6);
  const solids: Solid[] = [];
  const box = (u: number, v: number, base: number, w: number, d: number, h: number, tone: string, surface = surf) => {
    if (w <= 1e-5 || d <= 1e-5 || h <= 1e-5) return;
    const p = rotated(c, u, v, rot);
    solids.push({ t: "box", x: p[0], y: base, z: p[1], w, d, h, rot, c: tone, surf: surface });
  };
  // Plaster strips carry which of their ends is a building corner, so the render wears back only there and not at
  // every jamb line where two strips meet.
  const wallCorners = options.corners ?? 3;
  const stripSurf = (i: number, last: number): Surface => {
    if (surf.k !== SURF.plaster) return surf;
    const ends = (i === 0 ? wallCorners & 1 : 0) | (i === last ? wallCorners & 2 : 0);
    return { ...surf, corners: ends };
  };
  const lastStrip = uniqueCuts.length - 2;
  for (let i = 0; i < uniqueCuts.length - 1; i++) {
    const left = uniqueCuts[i], right = uniqueCuts[i + 1], u = (left + right) / 2, w = right - left;
    const opening = openings.find(candidate => u > candidate.u - candidate.width / 2 - 1e-6 && u < candidate.u + candidate.width / 2 + 1e-6);
    const strip = stripSurf(i, lastStrip);
    if (!opening) {
      box(u, 0, y, w, thickness, height, color, strip);
      continue;
    }
    box(u, 0, y, w, thickness, opening.bottom, color, strip);
    box(u, 0, y + opening.bottom + opening.height, w, thickness, height - opening.bottom - opening.height, color, strip);
  }
  const anchors: RomanOpeningAnchor[] = openings.map(opening => {
    const isShopBay = opening.bottom <= 0.25 && opening.height >= 1.9 && opening.width >= 1.35;
    if (opening.leafColor) {
      if (isShopBay) {
        // Warm recessed taberna interior wall + timber counter/shelf + terracotta wares (never a pitch-black void!)
        const backV = -front * Math.max(thickness * 0.42, 0.32);
        box(opening.u, backV, y + opening.bottom, opening.width, 0.08, opening.height, "#856f57", { k: SURF.plaster, s: 1, a: 0.35 });
        // Interior shop counter & warm timber shelving visible through the open bay
        box(opening.u, -front * 0.08, y + opening.bottom, opening.width * 0.88, 0.42, 0.92, "#b8a78c", { k: SURF.masonry, s: 0, a: 0.35, b: 0.7 });
        box(opening.u, -front * 0.08, y + opening.bottom + 0.92, opening.width * 0.92, 0.48, 0.09, "#d6c8b0", { k: SURF.paving, s: 1, a: 0.5 });
        box(opening.u, backV + front * 0.14, y + opening.bottom + 1.48, opening.width * 0.82, 0.22, 0.08, "#6f533a", { k: SURF.wood, s: 0, a: 0 });
        box(opening.u - opening.width * 0.22, backV + front * 0.14, y + opening.bottom + 1.56, 0.26, 0.20, 0.34, "#a86949", { k: SURF.roof, s: 0, a: 0.3 });
        box(opening.u + opening.width * 0.18, backV + front * 0.14, y + opening.bottom + 1.56, 0.24, 0.18, 0.28, "#c29968", { k: SURF.roof, s: 0, a: 0.3 });
      } else {
        box(opening.u, -front * thickness * 0.24, y + opening.bottom, opening.width, 0.045, opening.height, opening.leafColor, { k: 0 });
      }
    }
    if (opening.frame) {
      const frameDepth = thickness + 0.1;
      const frameColor = "#d8cbb5";
      const jamb = Math.min(0.16, opening.width * 0.12);
      for (const sign of [-1, 1]) {
        box(opening.u + sign * (opening.width / 2 + jamb / 2), 0, y + opening.bottom, jamb, frameDepth, opening.height, frameColor);
      }
      box(opening.u, front * 0.055, y + opening.bottom - 0.09, opening.width + jamb * 2, thickness + 0.2, 0.1, frameColor);
      box(opening.u, 0, y + opening.bottom + opening.height, opening.width + jamb * 2, frameDepth, 0.17, frameColor);
    }
    const p = rotated(c, opening.u, front * thickness / 2, rot);
    return {
      c: p, y: y + opening.bottom, width: opening.width, height: opening.height, rot,
      front: [-Math.sin(rot) * front, Math.cos(rot) * front],
    };
  });
  return { solids, anchors };
}
