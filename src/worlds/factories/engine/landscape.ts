import { measured } from "./art";
import { onDistrictStreet } from "./districtStreets";
import {
  districtBridges,
  districtWater,
  inDistrictWater,
} from "./districtWater";
import { gizaBanks, gizaReserved, gizaTerrain } from "./gizaSite";
import { siteBlocked } from "./site";
import type { FactoryNode, Scenario } from "./types";

export interface LandscapeBuilding {
  asset: string;
  x: number;
  z: number;
  rotation: number;
  scale: number;
  w: number;
  d: number;
}

export const settingId = (s: Scenario): string => s.templateId || s.id;

export const qinPitSites = [
  { x: 194, z: -146, scale: 1 },
  { x: 194, z: -169, scale: 0.85 },
];

/** Exposed construction sections at compressed game scale. Only the pit interior
 * is excavated; the banks stay at the surrounding grade. */
function qinPitFloor(x: number, z: number): number | null {
  for (const p of qinPitSites) {
    const dx = Math.abs(x - p.x);
    const dz = Math.abs(z - p.z);
    if (dx < 13.4 * p.scale && dz < 7.0 * p.scale) return -2.65 * p.scale;
    if (dx < 2 * p.scale && z > p.z + 7 * p.scale && z < p.z + 12 * p.scale) {
      return (-2.65 * p.scale * (p.z + 12 * p.scale - z)) / (5 * p.scale);
    }
  }
  return null;
}

/** Buried Qin sections retain the surrounding grade as their model origin. */
export function contextModelHeight(
  b: LandscapeBuilding,
  s: Scenario,
  plots: LandscapeBuilding[] = []
): number {
  return b.asset === "qin-covered-pit"
    ? 0
    : terrainHeight(b.x, b.z, s, plots) -
        (measured[b.asset]?.min[1] || 0) * b.scale;
}

export const solidContext = (asset: string): boolean =>
  !/rice-parcel|field-parcel|paddy-plot/.test(asset);

/** The caravan precinct sits beyond the playable craft court. +Z is south. */
export const heroLocation = (s: Scenario): { x: number; z: number } => ({
  x: 0,
  z: settingId(s) === "silk" ? -139 : -40,
});

export function contextBuildings(s: Scenario): LandscapeBuilding[] {
  const id = settingId(s);
  const raw: {
    asset: string;
    x: number;
    z: number;
    rotation: number;
    scale: number;
  }[] =
    id === "silk"
      ? [
          { asset: "silk-residential-hall", x: 0, z: -162, rotation: 0, scale: 1 },
          { asset: "silk-sardoba", x: 0, z: -104, rotation: 0, scale: 0.8 },
          { asset: "silk-service-yard", x: -40, z: -139, rotation: 0, scale: 1 },
          { asset: "silk-service-yard", x: 40, z: -139, rotation: 0, scale: 1 },
        ]
      : id === "toyota"
        ? [
            {
              asset: "toyota-northlight-shed",
              x: 123,
              z: -99,
              rotation: 0,
              scale: 1,
            },
            {
              asset: "toyota-northlight-shed",
              x: 123,
              z: -168,
              rotation: 0,
              scale: 1,
            },
          ]
        : id === "woolwich"
          ? [
              {
                asset: "woolwich-grand-store",
                x: -39,
                z: -171,
                rotation: -Math.PI / 2,
                scale: 1,
              },
              {
                asset: "woolwich-brass-foundry",
                x: 116,
                z: -175,
                rotation: 0,
                scale: 1,
              },
            ]
          : id === "venice"
            ? [
                { asset: "venice-ship-shed", x: 0, z: -179, rotation: 0, scale: 1 },
                {
                  asset: "venice-ship-shed",
                  x: 0,
                  z: -102,
                  rotation: Math.PI,
                  scale: 1,
                },
                {
                  asset: "venice-ship-shed",
                  x: 111,
                  z: -188,
                  rotation: 0,
                  scale: 1,
                },
                {
                  asset: "venice-ship-shed",
                  x: 111,
                  z: -90,
                  rotation: Math.PI,
                  scale: 1,
                },
              ]
            : id === "canal"
              ? [
                  {
                    asset: "canal-granary-range",
                    x: 0,
                    z: -138,
                    rotation: 0,
                    scale: 1,
                  },
                  {
                    asset: "canal-granary-range",
                    x: 0,
                    z: -204,
                    rotation: 0,
                    scale: 1,
                  },
                  {
                    asset: "canal-granary-range",
                    x: 119,
                    z: -122,
                    rotation: Math.PI / 2,
                    scale: 1,
                  },
                ]
              : id === "mint"
                ? [
                    {
                      asset: "woolwich-service-range",
                      x: -49,
                      z: -137,
                      rotation: 0,
                      scale: 0.7,
                    },
                    {
                      asset: "woolwich-service-range",
                      x: -25,
                      z: -137,
                      rotation: 0,
                      scale: 0.7,
                    },
                    {
                      asset: "woolwich-service-range",
                      x: 25,
                      z: -137,
                      rotation: 0,
                      scale: 0.7,
                    },
                    {
                      asset: "woolwich-service-range",
                      x: 49,
                      z: -137,
                      rotation: 0,
                      scale: 0.7,
                    },
                  ]
                : id === "qin"
                  ? [
                      {
                        asset: "qin-mausoleum-works",
                        x: 126,
                        z: -160,
                        rotation: 0,
                        scale: 1,
                      },
                      ...qinPitSites.map((p) => ({
                        ...p,
                        asset: "qin-covered-pit",
                        rotation: 0,
                      })),
                    ]
                  : id === "hanse"
                    ? [
                        {
                          asset: "hanse-brick-basilica",
                          x: 0,
                          z: -194,
                          rotation: -Math.PI / 2,
                          scale: 1,
                        },
                      ]
                    : [];

  if (id === "toyota") {
    for (const z of [-203, -171, -139, -107, -75, -43, -11, 21, 53, 85, 117]) {
      raw.push({
        asset: "toyota-utility-pole",
        x: 99,
        z,
        rotation: 0,
        scale: 1,
      });
    }
    for (const [col, x] of [170, 199].entries()) {
      for (let z = -208; z < 124; z += 35.8) {
        raw.push({
          asset: `cozy-rice-parcel-${z > 20 ? 2 : Math.round((z + 208) / 35.8) % 7 === 0 ? 1 : 0}`,
          x,
          z: z + col * 1.5,
          rotation: 0,
          scale: 1,
        });
      }
    }
  }
  if (id === "canal") {
    for (const z of [-215, -187]) {
      for (const x of [68, 93, 118, 143, 168, 193, 218]) {
        raw.push({
          asset: "canal-field-parcel",
          x,
          z,
          rotation: 0,
          scale: 0.9,
        });
      }
    }
    for (let z = -149; z < 125; z += 27) {
      for (const x of [164, 188, 212]) {
        raw.push({
          asset: "canal-field-parcel",
          x,
          z,
          rotation: 0,
          scale: 0.9,
        });
      }
    }
  }
  if (id === "venice") {
    for (const x of [-49, -28, -7, 14, 35, 56, 77, 98, 119, 140]) {
      raw.push({
        asset: "venice-boundary-wall",
        x,
        z: -216,
        rotation: 0,
        scale: 1,
      });
    }
    for (const z of [-205, -184, -163, -114, -93, -72]) {
      raw.push({
        asset: "venice-boundary-wall",
        x: -60,
        z,
        rotation: Math.PI / 2,
        scale: 1,
      });
    }
    for (const z of [-205, -184, -163, -142, -121, -100, -79]) {
      raw.push({
        asset: "venice-boundary-wall",
        x: 151,
        z,
        rotation: Math.PI / 2,
        scale: 1,
      });
    }
    for (const x of [-49, -28, 35, 56, 77, 98, 119, 140]) {
      raw.push({
        asset: "venice-boundary-wall",
        x,
        z: -63,
        rotation: 0,
        scale: 1,
      });
    }
  }
  if (id === "woolwich") {
    for (const x of [18, 42, 66]) {
      for (const z of [-199, -171, -141]) {
        raw.push({
          asset: "woolwich-service-range",
          x,
          z,
          rotation: 0,
          scale: 0.65,
        });
      }
    }
  }

  return raw.map((p) => {
    const a = measured[p.asset];
    const w = Math.max(Math.abs(a.min[0]), Math.abs(a.max[0])) * 2 * p.scale;
    const d = Math.max(Math.abs(a.min[2]), Math.abs(a.max[2])) * 2 * p.scale;
    return {
      ...p,
      w: Math.abs(Math.cos(p.rotation)) * w + Math.abs(Math.sin(p.rotation)) * d,
      d: Math.abs(Math.sin(p.rotation)) * w + Math.abs(Math.cos(p.rotation)) * d,
    };
  });
}

export function heroPlot(s: Scenario): LandscapeBuilding {
  const p = heroLocation(s);
  const a = measured[`hero-${s.hero}`];
  return {
    ...p,
    asset: `hero-${s.hero}`,
    rotation: 0,
    scale: 1,
    w: Math.max(Math.abs(a.min[0]), Math.abs(a.max[0])) * 2,
    d: Math.max(Math.abs(a.min[2]), Math.abs(a.max[2])) * 2,
  };
}

/** Continue inhabited urban grain beyond the close, walkable district. */
export function distantBuildings(s: Scenario): LandscapeBuilding[] {
  const id = settingId(s);
  const style =
    id === "voc"
      ? "dutch"
      : id === "hanse"
        ? "hanse"
        : id === "venice"
          ? "venice"
          : "london";
  if (
    ![
      "eic",
      "voc",
      "hanse",
      "mint",
      "venice",
      "woolwich",
      "qin",
      "canal",
      "toyota",
    ].includes(id)
  ) {
    return [];
  }
  const raw: {
    x: number;
    z: number;
    rotation: number;
    scale: number;
    asset?: string;
  }[] = [];
  const add = (x: number, z: number, rotation = 0, scale = 0.92) =>
    raw.push({ x, z, rotation, scale });

  if (["qin", "canal", "toyota"].includes(id)) {
    const culture = id === "toyota" ? "japan" : id;
    for (const [cx, cz] of [
      [284, -129],
      [291, 84],
    ]) {
      for (const [i, [dx, dz]] of [
        [0, 0],
        [9, 0],
        [18, 0],
        [0, 15],
        [18, 15],
        [7, 30],
        [17, 30],
      ].entries()) {
        raw.push({
          x: cx + dx,
          z: cz + dz,
          rotation: dz === 0 ? Math.PI : 0,
          scale: 0.97,
          asset: `rural-${culture}-home-${i % 3}`,
        });
      }
    }
  } else if (id !== "woolwich") {
    for (const z of [-252, -283, -314, -345, -376]) {
      for (const x of [-44, -8, 28, 64, 100, 136, 172, 208]) {
        add(x, z, 0, 0.88 + (raw.length % 3) * 0.035);
      }
    }
    for (const x of [252, 286, 320, 354]) {
      for (const z of [
        -186, -155, -124, -93, -62, -31, 0, 31, 62, 93, 124, 155,
      ]) {
        add(x, z, Math.PI / 2, 0.9);
      }
    }
  }
  if (!["qin", "canal", "toyota", "woolwich"].includes(id)) {
    for (const x of [-253, -285, -317]) {
      for (const z of [
        -186, -155, -124, -93, -62, -31, 0, 31, 62, 93, 124, 155,
      ]) {
        add(x, z, Math.PI / 2, 0.9);
      }
    }
  }
  if (id === "woolwich") {
    for (const z of [-181, -133, -85, -37, 11, 59, 107, 155]) {
      add(-253, z, Math.PI / 2, 0.9);
    }
    for (const z of [-259, -295, -333]) {
      for (const x of [-4, 29, 62, 95, 128, 161, 194]) {
        raw.push({
          x,
          z,
          rotation: 0,
          scale: 0.9,
          asset: "woolwich-service-range",
        });
      }
    }
  }

  return raw.map((p) => {
    const variant = Math.abs(Math.round(p.x * 0.11 + p.z * 0.07)) % 3;
    const asset = p.asset || `district-${style}-block-${variant}`;
    const a = measured[asset];
    const w = Math.max(Math.abs(a.min[0]), Math.abs(a.max[0])) * 2 * p.scale;
    const d = Math.max(Math.abs(a.min[2]), Math.abs(a.max[2])) * 2 * p.scale;
    return {
      ...p,
      asset,
      w: Math.abs(Math.cos(p.rotation)) * w + Math.abs(Math.sin(p.rotation)) * d,
      d: Math.abs(Math.sin(p.rotation)) * w + Math.abs(Math.cos(p.rotation)) * d,
    };
  });
}

export function settlementPaving(x: number, z: number, s: Scenario): number {
  const id = settingId(s);
  if (
    !["eic", "voc", "hanse", "mint", "venice", "woolwich", "toyota"].includes(id)
  )
    return 0;
  if (onWater(x, z, s)) return 0;
  const edge = Math.min(
    x + 217,
    (id === "voc" ? 244 : 214) - x,
    z + 216,
    155 - z
  );
  const compound =
    id === "woolwich"
      ? Math.min(x + 72, 224 - x, z + 361, -115 - z)
      : -Infinity;
  return Math.max(0, Math.min(1, Math.max(edge, compound) / 16));
}

export function riverBanks(z: number, s: Scenario): [number, number] {
  if (settingId(s) === "giza") return gizaBanks(z);
  if (settingId(s) === "qin") {
    return [
      -165 + Math.sin(z * 0.038) * 1.7,
      -152 + Math.sin(z * 0.042) * 1.35,
    ];
  }
  return [-136, -70];
}

export function onWater(
  x: number,
  z: number,
  s: Scenario,
  margin = 0
): boolean {
  if (inDistrictWater(x, z, s, margin)) return true;
  if (!s.water) return false;
  const [west, east] = riverBanks(z, s);
  return x > west - margin && x < east + margin;
}

const footprint: Record<string, [number, number]> = {
  "cozy-egypt-home": [7.3, 8],
  "cozy-egypt-home-tall": [7.3, 8],
  "cozy-silk-home": [7.1, 9.5],
  "cozy-silk-home-blue": [7.1, 9.5],
  "cozy-qin-home": [8, 8],
  "cozy-merchant-home": [7.3, 9],
  "cozy-dutch-home": [7.3, 9],
  "cozy-dutch-home-gable": [7.3, 9],
  "cozy-dutch-home-plaster": [7.3, 9],
  "cozy-hanse-home": [7.3, 9],
  "cozy-venetian-home": [8, 10.5],
  "cozy-industrial-office": [9.5, 9.5],
  "cozy-london-terrace": [7.3, 9],
  "cozy-london-house": [7.3, 9],
  "giza-gallery": [10, 24],
  "giza-courtyard-home": [9, 10.6],
  "giza-court-linen": [9, 10.6],
};

/** Explicit neighbourhoods, rather than rows that accidentally cross the river. */
export function landscapeBuildings(s: Scenario): LandscapeBuilding[] {
  const id = settingId(s);
  const palette =
    id === "giza"
      ? [
          "giza-courtyard-home",
          "giza-court-finish-1",
          "giza-court-linen",
          "giza-court-finish-0",
          "giza-court-finish-1",
          "giza-court-linen",
        ]
      : id === "silk"
        ? ["cozy-silk-home", "cozy-silk-home-blue", "cozy-silk-home"]
        : ["qin", "canal"].includes(id)
          ? Array.from({ length: 3 }, (_, i) => `rural-${id}-home-${i}`)
          : id === "toyota"
            ? Array.from({ length: 3 }, (_, i) => `rural-japan-home-${i}`)
            : Array.from(
                { length: 4 },
                (_, i) =>
                  `street-${
                    id === "venice"
                      ? "venice"
                      : id === "hanse"
                        ? "hanse"
                        : id === "voc"
                          ? "dutch"
                          : "london"
                  }-home-${i}`
              );
  const result: LandscapeBuilding[] = [];
  const add = (x: number, z: number, rotation: number, scale = 1) => {
    const asset =
      palette[Math.abs(Math.round(x * 0.31 + z * 0.19)) % palette.length];
    const a = measured[asset];
    const [w, d] = footprint[asset] || [
      2 * Math.max(Math.abs(a.min[0]), Math.abs(a.max[0])) + 0.04,
      2 * Math.max(Math.abs(a.min[2]), Math.abs(a.max[2])) + 0.04,
    ];
    const turned = Math.abs(Math.sin(rotation)) > 0.7;
    const p: LandscapeBuilding = {
      asset,
      x,
      z,
      rotation,
      scale,
      w: (turned ? d : w) * scale,
      d: (turned ? w : d) * scale,
    };
    for (const dx of [-p.w / 2, 0, p.w / 2]) {
      for (const dz of [-p.d / 2, 0, p.d / 2]) {
        if (onWater(x + dx, z + dz, s, 1.5)) {
          throw new Error(`Waterfront layout crosses water: ${asset}`);
        }
      }
    }
    result.push(p);
  };

  if (id === "giza") {
    for (const z of [89, 101, 117, 129]) {
      for (const x of [0, 11, 22, 33, 44, 55]) {
        add(x, z, Math.PI, 0.93 + (result.length % 3) * 0.025);
      }
    }
    for (const z of [97, 124]) {
      for (const x of [-51, -37, -23]) {
        const asset = "giza-gallery";
        const scale = 0.9;
        result.push({
          asset,
          x,
          z,
          rotation: Math.PI,
          scale,
          w: 10 * scale,
          d: 24 * scale,
        });
      }
    }
    for (const [x, z] of [
      [-62, 151],
      [-46, 157],
      [-28, 154],
      [13, 154],
      [31, 155],
      [50, 153],
    ]) {
      add(x, z, Math.PI, 0.96);
    }
    for (const z of [-8, 11, 31, 55, 77]) add(-80, z, Math.PI / 2, 0.94);
    for (const z of [-12, 12, 39, 64]) add(78, z, -Math.PI / 2, 0.94);
    return result;
  } else if (["eic", "voc", "hanse", "mint", "woolwich", "venice"].includes(id)) {
    const frontage =
      id === "venice"
        ? [-55, -45.5, -36, -26.5, 26.5, 36, 45.5, 55]
        : [-59, -50.3, -41.6, -32.9, -24.2, 24.2, 32.9, 41.6, 50.3, 59];
    for (const [row, z] of [-62, -77, -103].entries()) {
      for (const x of frontage) {
        if (id === "venice" || id === "woolwich") continue;
        add(x + (row === 1 ? 0.35 : 0), z, 0, 0.97 + (result.length % 4) * 0.018);
      }
    }
  } else if (id === "silk") {
    for (const [row, z] of [-60, -74, -88].entries()) {
      for (const x of [-54, -43, -32, 28, 39, 50]) {
        add(x + (row % 2 ? 1.1 : 0), z, 0, 0.95 + (result.length % 3) * 0.03);
      }
    }
  } else {
    for (let row = 0; row < 3; row++) {
      for (const x of [-53, -39, -25, 25, 39, 53]) {
        add(
          x + (row === 1 ? 1.4 : 0),
          -59 - row * 23,
          0,
          0.97 + ((result.length * 7) % 5) * 0.025
        );
      }
    }
  }

  for (const z of ["eic", "voc", "hanse", "mint", "woolwich"].includes(id)
    ? [-27, -14, -1, 12, 25, 38, 51, 64, 83]
    : [-27, -5, 17, 39, 61, 83]) {
    if (
      id === "voc" &&
      [-105, 39].some((crossing) => Math.abs(z - crossing) < 6.3)
    )
      continue;
    add(82, z, -Math.PI / 2, 1.04);
  }
  for (const x of [-45, -25, 25, 45]) add(x, 91, Math.PI, 1);

  if (s.water) {
    for (let row = 0; row < 2; row++) {
      const port = ["eic", "voc", "hanse", "venice", "woolwich"].includes(id);
      const streets = port
        ? Array.from({ length: 22 }, (_, i) => -126 + i * 12)
        : [-107, -80, -53, -26, 1, 28, 55, 82, 109];
      for (const z of streets) {
        add(
          (id === "qin" ? -190 : -154) - row * (port ? 18 : 22),
          z + (row ? 2 : 0),
          Math.PI / 2,
          0.97 + (result.length % 3) * 0.025
        );
      }
    }
  }

  if (id === "eic" || id === "mint") {
    for (const [bx, bz] of [
      [118, -142],
      [166, -128],
      [119, -72],
      [168, -58],
      [118, 10],
      [166, 24],
      [118, 91],
      [169, 105],
    ]) {
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 5; col++) {
          if ((row === 1 || row === 2) && (col === 1 || col === 2 || col === 3))
            continue;
          add(
            bx + col * 7.55,
            bz + row * 10.6,
            row >= 3 ? Math.PI : 0,
            0.91 + (col % 2) * 0.025
          );
        }
      }
    }
    if (id === "eic") {
      for (const [bx, bz] of [
        [-41, -153],
        [25, -154],
        [-39, -194],
        [26, -193],
      ]) {
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 5; col++) {
            add(bx + col * 7.55, bz + row * 14.7, row ? Math.PI : 0, 0.93);
          }
        }
      }
      for (const z of [-116, -78, -40, 0, 39, 77, 115]) {
        add(-203, z, Math.PI / 2, 0.96);
      }
    }
  }

  if (id === "voc") {
    for (const z of Array.from({ length: 32 }, (_, i) => -151 + i * 8.6)) {
      if ([-105, 39].some((crossing) => Math.abs(z - crossing) < 6.3)) continue;
      add(94, z, -Math.PI / 2, 0.96);
      add(134, z + 0.7, Math.PI / 2, 0.96);
      add(153, z, -Math.PI / 2, 0.94);
      add(194, z + 1.0, Math.PI / 2, 0.94);
      add(222, z + 0.3, -Math.PI / 2, 0.95);
    }
    for (const z of [-203, -189]) {
      for (const x of [90, 101, 132, 144, 155, 186, 197]) {
        add(x, z, 0, 0.94);
      }
    }
  }

  if (id === "hanse") {
    for (const [bx, bz] of [
      [110, -156],
      [157, -150],
      [111, -92],
      [157, -86],
      [112, -28],
      [158, -22],
      [111, 43],
      [157, 49],
      [111, 107],
      [158, 113],
    ]) {
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 4; col++) {
          if ((row === 1 || row === 2) && (col === 1 || col === 2)) continue;
          add(
            bx + col * 7.55,
            bz + row * 10.8,
            row >= 3 ? Math.PI : 0,
            0.93
          );
        }
      }
    }
    for (const x of [-50, -38, -26, 26, 38, 50]) add(x, -143, 0, 0.92);
    for (const z of [-228, -163]) {
      for (let x = -42; x <= 60; x += 8.5) {
        add(x, z, z === -228 ? 0 : Math.PI, 0.93);
      }
    }
    for (const z of [-216, -204, -192, -180]) add(-46, z, Math.PI / 2, 0.93);
    for (const z of [-214, -202, -190, -178]) add(42, z, -Math.PI / 2, 0.93);
  }

  if (id === "venice") {
    for (const x of [170, 187, 204, 221]) {
      for (let z = -196; z < 125; z += 8.7) {
        add(x, z, -Math.PI / 2, 0.94 + (result.length % 3) * 0.015);
      }
    }
  }

  return result;
}

function baseHeight(x: number, z: number, s: Scenario): number {
  const id = settingId(s);
  if (id === "giza") return gizaTerrain(x, z);
  if (["venice", "voc"].includes(id)) return 0;
  if (id === "silk") {
    const edge = Math.max(Math.abs(x) - 85, Math.abs(z + 35) - 155, 0);
    return (
      Math.min(2.4, edge * 0.014) *
      (1 + 0.18 * Math.sin(x * 0.035) * Math.cos(z * 0.028))
    );
  }
  if (id === "hanse") {
    const [west, east] = riverBanks(z, s);
    const distance = x > east ? x - east : x < west ? west - x : 0;
    const t = Math.max(0, Math.min(1, (distance - 6) / 35));
    return (
      4 *
      Math.exp(-((x - 5) ** 2 / 32000 + (z + 154) ** 2 / 42000)) *
      t *
      t *
      (3 - 2 * t)
    );
  }
  if (["canal", "woolwich", "toyota", "eic", "mint", "hanse"].includes(id)) {
    const edge = Math.max(Math.abs(x) - 235, Math.abs(z) - 235, 0);
    const [west, east] = riverBanks(z, s);
    const bankDistance = x > east ? x - east : x < west ? west - x : 0;
    const t = s.water ? Math.max(0, Math.min(1, (bankDistance - 12) / 45)) : 1;
    return (
      Math.min(2, edge * 0.009) *
      (1 + 0.16 * Math.sin(x * 0.028) * Math.cos(z * 0.024)) *
      t *
      t *
      (3 - 2 * t)
    );
  }
  const distance = Math.max(Math.abs(x) - 70, Math.abs(z - 15) - 59, 0);
  const amplitude = ["qin", "canal"].includes(id) ? 20 : 3;
  const peaks =
    id === "qin"
      ? Math.exp(-((x - 34) ** 2 + (z - 255) ** 2) / 18000) * 27 +
        Math.exp(-((x - 192) ** 2 + (z - 260) ** 2) / 18000) * 18
      : Math.exp(-((x - 153) ** 2 + (z + 150) ** 2) / 8500) * amplitude +
        Math.exp(-((x + 18) ** 2 + (z + 207) ** 2) / 7500) * amplitude * 0.7 +
        Math.exp(-((x - 199) ** 2 + (z - 83) ** 2) / 6800) * amplitude * 0.7;
  let height =
    distance * (["eic", "voc", "venice"].includes(id) ? 0.008 : 0.035) +
    (Math.sin(x * 0.063) * Math.cos(z * 0.074) +
      Math.sin(x * 0.17 + z * 0.09) * 0.35) *
      Math.min(2, distance * 0.13) +
    peaks * Math.min(1, distance / 35);

  if (id === "qin") {
    const t = Math.max(0, Math.min(1, (z - 130) / 80));
    height *= t * t * (3 - 2 * t);
  }
  for (const p of districtWater(s)) {
    const shore = Math.hypot(
      Math.max(0, Math.abs(x - p.x) - p.w / 2),
      Math.max(0, Math.abs(z - p.z) - p.d / 2)
    );
    const t = Math.max(0, Math.min(1, (shore - 4) / 12));
    height *= t * t * (3 - 2 * t);
  }
  if (s.water) {
    const [west, east] = riverBanks(z, s);
    const distanceFromBank = x > east ? x - east : x < west ? west - x : 0;
    const t = Math.max(0, Math.min(1, (distanceFromBank - 12) / 45));
    return height * t * t * (3 - 2 * t);
  }
  return height;
}

export function terrainHeight(
  x: number,
  z: number,
  s: Scenario,
  buildings: LandscapeBuilding[] = []
): number {
  if (settingId(s) === "qin") {
    const floor = qinPitFloor(x, z);
    if (floor !== null) return floor;
  }
  if (inDistrictWater(x, z, s)) return -1.85;
  if (s.water) {
    const [west, east] = riverBanks(z, s);
    if (x > west && x < east) return -1.85;
  }
  let nearest: LandscapeBuilding | undefined;
  let distance = Infinity;
  for (const b of buildings) {
    if (b.asset === "giza-quarry-face" || b.asset === "giza-bedrock") continue;
    const dx = Math.abs(x - b.x);
    const dz = Math.abs(z - b.z);
    if (dx <= b.w / 2 && dz <= b.d / 2) return baseHeight(b.x, b.z, s);
    if (dx < b.w / 2 + 1.8 && dz < b.d / 2 + 1.8 && dx * dx + dz * dz < distance) {
      nearest = b;
      distance = dx * dx + dz * dz;
    }
  }
  return nearest ? baseHeight(nearest.x, nearest.z, s) : baseHeight(x, z, s);
}

export function sceneryClear(
  x: number,
  z: number,
  s: Scenario,
  buildings: LandscapeBuilding[],
  margin = 1
): boolean {
  if (onDistrictStreet(x, z, s, margin)) return false;
  if (
    districtBridges(s).some(
      (b) =>
        Math.abs(x - b.x) < b.w / 2 + margin &&
        Math.abs(z - b.z) < b.d / 2 + margin
    )
  ) {
    return false;
  }
  if (onWater(x, z, s, margin + 2)) return false;
  if (Math.abs(x) < 68 + margin && z > -27 - margin && z < 73 + margin)
    return false;
  if (settingId(s) === "giza") {
    if (gizaReserved(x, z, margin)) return false;
  } else {
    const plots = [heroPlot(s), ...contextBuildings(s)];
    if (
      plots.some(
        (b) =>
          Math.abs(x - b.x) < b.w / 2 + margin &&
          Math.abs(z - b.z) < b.d / 2 + margin
      )
    ) {
      return false;
    }
  }
  return !buildings.some(
    (b) =>
      Math.abs(x - b.x) < b.w / 2 + margin &&
      Math.abs(z - b.z) < b.d / 2 + margin
  );
}

/** Low plants occupy unused expansion ground and disappear when a real workshop is built. */
export function courtPlanting(
  s: Scenario,
  nodes: FactoryNode[]
): { x: number; z: number; scale: number; rotation: number; flower: boolean }[] {
  if (["giza", "silk", "toyota"].includes(settingId(s))) return [];
  let seed = 613 + s.rank;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const plots = nodes.map((n) => {
    const b = s.buildings.find((bldg) => bldg.id === n.type)!;
    return {
      x: n.x,
      z: n.z,
      w: b.size[n.rotation % 2 ? 1 : 0],
      d: b.size[n.rotation % 2 ? 0 : 1],
    };
  });
  const result: {
    x: number;
    z: number;
    scale: number;
    rotation: number;
    flower: boolean;
  }[] = [];
  for (let x = -61; x < 63; x += 3.1) {
    for (let z = -20; z < 61; z += 3.1) {
      const px = x + (random() - 0.5) * 2;
      const pz = z + (random() - 0.5) * 2;
      const scale = 0.7 + random() * 0.65;
      const rotation = random() * Math.PI * 2;
      const flower = random() < 0.045;
      if (
        ["eic", "voc", "hanse", "mint", "venice", "woolwich"].includes(
          settingId(s)
        ) &&
        random() > 0.12
      ) {
        continue;
      }
      if (
        Math.abs(pz) < 5.8 ||
        [10, 29].some((row) => Math.abs(pz - row) < 3.7) ||
        [-62, 37].some((lane) => Math.abs(px - lane) < 3.7)
      ) {
        continue;
      }
      if (
        siteBlocked(px, pz, 2) ||
        plots.some(
          (p) =>
            Math.abs(px - p.x) < p.w / 2 + 2 &&
            Math.abs(pz - p.z) < p.d / 2 + 2
        )
      ) {
        continue;
      }
      if (0.5 + 0.5 * Math.sin(px * 0.22 + pz * 0.17) * Math.cos(pz * 0.24) < 0.3)
        continue;
      result.push({ x: px, z: pz, scale, rotation, flower });
    }
  }
  return result;
}
