import { groundOffset, measured } from "./art";
import { discoveriesFor, discoveryPlacement } from "./discoveries";
import { districtStreets } from "./districtStreets";
import { districtBridges } from "./districtWater";
import { gizaSite } from "./gizaSite";
import {
  contextBuildings,
  heroPlot,
  landscapeBuildings,
  onWater,
  riverBanks,
  settingId,
  terrainHeight,
  type LandscapeBuilding,
} from "./landscape";
import type { Scenario } from "./types";

export interface ScenicDetail {
  asset: string;
  x: number;
  z: number;
  y: number;
  scale: number;
  rotation: number;
  w: number;
  d: number;
}

/** Model bounds, rather than centre-point tests, govern permanent scenic placement. */
export function detailFits(
  p: Omit<ScenicDetail, "y">,
  s: Scenario,
  houses: LandscapeBuilding[],
  others: ScenicDetail[] = []
): boolean {
  for (const dx of [-p.w / 2, 0, p.w / 2]) {
    for (const dz of [-p.d / 2, 0, p.d / 2]) {
      const x = p.x + dx;
      const z = p.z + dz;
      if (onWater(x, z, s, 0.8)) return false;
      if (Math.abs(x) < 68 && z > -27 && z < 73) return false;
    }
  }
  if (
    districtBridges(s).some(
      (b) =>
        Math.abs(p.x - b.x) < (p.w + b.w) / 2 + 0.6 &&
        Math.abs(p.z - b.z) < (p.d + b.d) / 2 + 0.6
    )
  ) {
    return false;
  }
  if (
    districtStreets(s).some(
      (b) =>
        Math.abs(p.x - b.x) < (p.w + b.w) / 2 + 0.25 &&
        Math.abs(p.z - b.z) < (p.d + b.d) / 2 + 0.25
    )
  ) {
    return false;
  }
  if (
    settingId(s) !== "giza" &&
    [heroPlot(s), ...contextBuildings(s)].some(
      (b) =>
        Math.abs(p.x - b.x) < (p.w + b.w) / 2 + 0.6 &&
        Math.abs(p.z - b.z) < (p.d + b.d) / 2 + 0.6
    )
  ) {
    return false;
  }
  if (
    discoveriesFor(s)
      .map((d) => discoveryPlacement(d, s))
      .some(
        (b) =>
          Math.abs(p.x - b.x) < (p.w + b.w) / 2 + 0.65 &&
          Math.abs(p.z - b.z) < (p.d + b.d) / 2 + 0.65
      )
  ) {
    return false;
  }
  if (
    houses.some(
      (b) =>
        Math.abs(p.x - b.x) < (p.w + b.w) / 2 + 0.45 &&
        Math.abs(p.z - b.z) < (p.d + b.d) / 2 + 0.45
    )
  ) {
    return false;
  }
  return !others.some(
    (b) =>
      Math.abs(p.x - b.x) < (p.w + b.w) / 2 + 0.2 &&
      Math.abs(p.z - b.z) < (p.d + b.d) / 2 + 0.2
  );
}

export function scenicDetails(s: Scenario): ScenicDetail[] {
  const houses = landscapeBuildings(s);
  const id = settingId(s);
  const result: ScenicDetail[] = [];

  const add = (
    asset: string,
    x: number,
    z: number,
    scale = 1,
    rotation = 0
  ) => {
    const bounds = measured[asset];
    if (!bounds) throw new Error(`Missing scenic mesh ${asset}`);
    const w = 2 * Math.max(Math.abs(bounds.min[0]), Math.abs(bounds.max[0])) * scale;
    const d = 2 * Math.max(Math.abs(bounds.min[2]), Math.abs(bounds.max[2])) * scale;
    const p = {
      asset,
      x,
      z,
      scale,
      rotation,
      w: Math.abs(Math.cos(rotation)) * w + Math.abs(Math.sin(rotation)) * d,
      d: Math.abs(Math.sin(rotation)) * w + Math.abs(Math.cos(rotation)) * d,
    };
    const burial =
      asset === "giza-bedrock"
        ? (bounds.max[1] - bounds.min[1]) * scale * 0.22
        : 0;
    if (detailFits(p, s, houses, result)) {
      result.push({
        ...p,
        y: terrainHeight(x, z, s, houses) + groundOffset(asset, scale) - burial,
      });
    }
  };

  if (id === "giza") {
    for (const pit of gizaSite.boatPits) {
      add("giza-boat-pit-marker", pit.x, pit.z, 1, pit.rotation);
    }
    for (const z of [-137, -124, -111, -98]) {
      for (const x of [-124, -107, -90]) add("giza-mastaba-core", x, z, 0.98);
    }
    for (const z of [-97, -82]) {
      for (const x of [25, 42]) add("giza-mastaba-core", x, z, 1.05);
    }
    add("giza-temple-foundation", -5, -110, 0.85, Math.PI / 2);
    add("giza-temple-foundation", 76, -139, 1.08, Math.PI / 2);
    for (const [x, z] of [
      [-61, -65],
      [-29, -69],
      [-64, -45],
    ]) {
      add("giza-bedrock", x, z, 0.72);
    }
    for (const z of [-56, -50, -43]) {
      for (const x of [-46, -40, -34]) add("cozy-limestone", x, z, 1.2);
    }
    for (let z = -230; z < 360; z += 16) {
      const [, east] = riverBanks(z, s);
      add("cozy-grain-bed", east + 13, z, 0.95);
      add("cozy-grain-bed", east + 26, z + 3, 0.85);
      if (z % 3 === 0) add("empire-palm", east + 5.8, z + 6, 0.85);
    }
    for (const z of [-79, -45, -9, 29, 66, 104, 139]) {
      const [west, east] = riverBanks(z, s);
      add("empire-palm", west - 7, z, 0.9);
      add("empire-palm", east + 6, z, 1.05);
    }
    for (const x of [2, 14, 27, 40, 53]) {
      add("cozy-herb-bed", x, 142, 0.63);
      add("cozy-garden-wall", x, 147, 0.95);
      add("cozy-grain-bundles", x, 151, 1.1);
    }
    for (const [x, z] of [
      [-66, 87],
      [-66, 111],
      [7, 76],
      [22, 76],
      [61, 112],
    ]) {
      add("cozy-market-stall", x, z, 0.85);
    }
    for (const z of [89, 112, 137]) {
      add("cozy-grain-bundles", -10, z, 1.2);
      add("cozy-pots", 64, z, 0.9);
    }
    for (const z of [93, 106, 119, 132]) {
      for (const x of [70, 80]) add("giza-silo-base", x, z, 0.95);
    }
    for (const [x, z, scale, turn] of [
      [-163, -139, 1.7, 0.2],
      [-174, -76, 1.35, 0.8],
      [-144, -180, 2, 1.4],
      [-95, -190, 1.55, 2.2],
      [-185, 35, 1.6, 0.5],
    ]) {
      add("giza-bedrock", x, z, scale, turn);
    }
  } else if (["qin", "canal"].includes(id)) {
    for (let z = -132; z < 145; z += 14) add("cozy-grain-bed", -141.3, z, 0.45);
    for (const x of [-52, -39, -26, 26, 39, 52]) add("cozy-herb-bed", x, -69, 0.68);
    if (id === "qin") {
      for (const x of [111, 127, 143, 159, 175, 191]) {
        for (const z of [84, 102, 120, 138, 156, 174]) {
          add("cozy-grain-bed", x, z, 0.96);
        }
      }
      for (const x of [10, 35, 60, 85, 110, 135, 160, 185, 210]) {
        for (const z of [-275, -303, -331]) add("canal-field-parcel", x, z, 1);
      }
    }
    if (id === "canal") {
      for (const x of [-210, 161, 185, 209]) {
        for (let z = -209; z < 166; z += 28) add("canal-field-parcel", x, z, 1);
      }
      for (const x of [-21, 21]) {
        for (const z of [-160, -189]) add("cozy-grain-bundles", x, z, 1.3);
      }
    }
  } else if (id === "silk") {
    for (const x of [-52, -39, -26, 26, 39, 52]) {
      add("cozy-market-stall", x, -46, 0.85);
      add("cozy-herb-bed", x, -69, 0.64);
    }
    for (const [x, z] of [
      [-96, 13],
      [-96, 34],
      [-79, 39],
    ]) {
      add("cozy-shade-tree", x, z, 0.95);
    }
    for (const [x, z] of [
      [-91, 39],
      [-84, 42],
      [-99, 25],
    ]) {
      add("cozy-herb-bed", x, z, 0.65);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      add("cozy-meadow", -84 + Math.cos(a) * 9.5, 24 + Math.sin(a) * 9.5, 0.8, a);
    }
    for (const z of [-120, -99, -78, -57, 88, 108, 129]) {
      for (const x of [-181, -166]) add("cozy-grain-bed", x, z, 0.92);
    }
    for (const x of [-16, 16]) {
      add("cozy-market-stall", x, -43, 0.86);
      add("cozy-goods-table", x, -33, 0.85);
    }
  } else if (id === "venice") {
    for (const [x, z] of [
      [-38, -190],
      [-38, -172],
      [-38, -111],
      [-38, -89],
      [43, -194],
      [43, -176],
      [45, -116],
      [45, -95],
      [72, -190],
      [72, -172],
      [137, -183],
      [137, -101],
    ]) {
      add("venice-yard-stock", x, z, 1);
    }
    for (const [x, z] of [
      [-36, -128],
      [37, -135],
      [73, -117],
      [73, -98],
      [135, -128],
    ]) {
      add("cozy-log-stack", x, z, 1.6);
    }
  } else {
    for (const x of [-52, -39, -26, 26, 39, 52]) add("cozy-herb-bed", x, -69, 0.7);
    if (["eic", "voc", "hanse", "venice", "mint"].includes(id)) {
      for (const x of [-53, -34, 34, 53]) {
        add("cozy-market-stall", x, -47, 0.83);
        add("cozy-flowers", x + 3.8, -50, 0.95);
        add("cozy-pots", x - 3.6, -49, 0.8);
      }
    }
    if (id === "woolwich") {
      for (const x of [-53, -34, 34, 53]) {
        add("crate", x, -46, 0.9);
        add("cozy-log-stack", x + 3, -49, 0.7);
      }
    }
  }

  for (const [i, b] of houses.entries()) {
    const turn = b.rotation;
    const front = (Math.abs(Math.cos(turn)) > 0.7 ? b.d : b.w) / 2;
    const assets =
      id === "toyota"
        ? ["parts-trolley", "crate"]
        : id === "woolwich"
          ? ["cozy-log-stack", "cozy-goods-table"]
          : id === "giza"
            ? ["cozy-linen-line", "cozy-grain-bundles", "cozy-pots"]
            : ["cozy-goods-table", "cozy-linen-line", "cozy-pots"];
    if (i % 2 !== 0) continue;
    const asset = assets[Math.floor(i / 3) % assets.length];
    const scale =
      asset === "cozy-linen-line"
        ? 0.73
        : asset === "cozy-goods-table"
          ? 0.8
          : 0.85;
    const distance = front + 1.4;
    const side = (i % 2 ? 1 : -1) * 1.5;
    add(
      asset,
      b.x + Math.sin(turn) * distance + Math.cos(turn) * side,
      b.z + Math.cos(turn) * distance - Math.sin(turn) * side,
      scale,
      turn
    );
  }

  if (id === "eic" || id === "mint") {
    for (const [x, z] of [
      [130, -125],
      [180, -41],
      [130, 27],
      [180, 121],
    ]) {
      add("street-court-garden", x, z, 0.92);
    }
  }
  if (id === "hanse") {
    for (const [x, z] of [
      [123, -141],
      [170, -70],
      [123, 59],
      [170, 129],
    ]) {
      add("street-court-garden", x, z, 0.78);
    }
  }

  const work = `trade-${id}-yard`;
  const yardPositions: Record<string, number[][]> = {
    eic: [
      [130, -126],
      [178, -112],
      [130, -56],
      [180, -42],
      [130, 26],
      [178, 40],
      [130, 107],
      [180, 121],
      [-42, -131],
      [34, -133],
    ],
    giza: [
      [-66, 98],
      [-10, 103],
      [12, 143],
      [39, 143],
      [68, 130],
      [-64, 137],
      [60, 76],
      [-82, 137],
    ],
    silk: [
      [-64, -118],
      [64, -118],
      [-63, -161],
      [64, -160],
      [-108, 18],
      [-98, 48],
      [-65, -34],
      [65, -35],
      [-10, -63],
      [10, -80],
    ],
    voc: [
      [144, -124],
      [144, -72],
      [203, -69],
      [203, -23],
      [203, 12],
      [203, 72],
      [144, 90],
      [-26, -89],
      [36, -90],
    ],
    qin: [
      [90, -111],
      [103, -110],
      [154, -111],
      [167, -111],
      [177, -188],
      [189, -112],
      [-9, -94],
      [9, -77],
      [-73, -76],
      [98, 65],
    ],
    hanse: [
      [122, -141],
      [169, -135],
      [123, -76],
      [170, -70],
      [124, -12],
      [170, -6],
      [123, 59],
      [170, 65],
      [124, 123],
      [170, 129],
      [-18, -194],
      [20, -197],
    ],
    canal: [
      [-22, -116],
      [23, -116],
      [25, -207],
      [-24, -205],
      [73, -127],
      [80, -151],
      [136, -160],
      [-9, -76],
      [9, -96],
      [112, 69],
    ],
    toyota: [
      [113, -132],
      [130, -132],
      [112, -199],
      [130, -199],
      [112, -67],
      [132, -66],
      [151, -48],
      [152, 15],
      [108, 82],
      [129, 80],
    ],
    mint: [
      [-48, -116],
      [-23, -116],
      [24, -116],
      [48, -116],
      [-45, -160],
      [42, -160],
      [-13, -94],
      [13, -94],
      [-12, -61],
      [12, -61],
    ],
    venice: [
      [-42, -198],
      [43, -207],
      [72, -209],
      [138, -205],
      [-42, -74],
      [38, -80],
      [68, -72],
      [137, -70],
      [80, -131],
      [63, -190],
      [78, -177],
      [62, -174],
      [49, -126],
      [65, -116],
      [78, -102],
      [47, -95],
      [126, -67],
      [-40, -119],
    ],
    woolwich: [
      [9, -220],
      [31, -221],
      [56, -221],
      [76, -221],
      [153, -210],
      [170, -210],
      [155, -161],
      [155, -130],
      [14, -123],
      [57, -123],
    ],
  };

  for (const [i, [x, z]] of (yardPositions[id] || []).entries()) {
    add(work, x, z, 0.88 + (i % 3) * 0.04, i % 2 ? Math.PI : 0);
  }

  if (!["giza", "silk", "qin"].includes(id)) {
    for (const [i, b] of houses.entries()) {
      if (i % 3) continue;
      const turn = b.rotation;
      const back = (Math.abs(Math.cos(turn)) > 0.7 ? b.d : b.w) / 2 + 1.1;
      add(
        "cozy-border-garden",
        b.x - Math.sin(turn) * back,
        b.z - Math.cos(turn) * back,
        0.72,
        turn
      );
    }
  }
  if (id === "silk") {
    for (const [i, [x, z]] of [
      [-111, -67],
      [-114, -90],
      [-100, -105],
      [83, -64],
      [96, -83],
      [88, -111],
    ].entries()) {
      add(`silk-camp-tent-${i % 2}`, x, z, 1, i % 2 ? 0.18 : -0.12);
    }
  }
  if (id === "giza") {
    for (const [x, z] of [
      [-70, 146],
      [62, 148],
      [92, 109],
      [94, 51],
      [-86, 89],
    ]) {
      add("cozy-acacia", x, z, 0.85);
    }
  }
  for (const x of [-42, 42]) add("cozy-pergola", x, 76, 0.8);
  if (s.water) {
    for (let z = -138; z < 146; z += 11.2) {
      const [, east] = riverBanks(z, s);
      add("cozy-river-stones", east + 2.6, z, 0.7);
    }
  }
  return result;
}
