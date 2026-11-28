import { mark } from "./i18n";
import { settingId } from "./landscape";
import { mix } from "./palette";
import type { Scenario } from "./types";

export interface WorldArt {
  sun: string;
  sky: string;
  horizon: string;
  fog: string;
  water: string;
  ground: string;
  meadow: string;
  yard: string;
  cloud: number;
  quay: boolean;
}

export const SUN_DIRECTION: [number, number, number] = (() => {
  const v = [-0.3, 0.5, 0.95];
  const l = Math.hypot(...v);
  return v.map((x) => x / l) as [number, number, number];
})();

export const LIGHT = {
  sky: "#b6c8e4",
  bounce: "#c9ae8c",
  ambient: "#93a6c6",
};

const sun = "#ffe3bc";
const warmSun = "#ffdcb0";
const northSun = "#ffe8c8";
const sky = mix(["teal", 0.55], ["navy", 0.3], ["sky", 0.15]);
const fog = mix(["sky", 0.5], ["mint", 0.35], ["teal", 0.15]);
const horizon = fog;
const water = mix(["teal", 0.55], ["mint", 0.25], ["navy", 0.2]);
const aridHaze = mix(
  ["sky", 0.42],
  ["mint", 0.35],
  ["cream", 0.15],
  ["salmon", 0.08]
);
const yard = mix(
  ["khaki", 0.4],
  ["gold", 0.25],
  ["salmon", 0.15],
  ["cream", 0.2]
);

const temperate: WorldArt = {
  sun,
  sky,
  horizon,
  fog,
  water,
  yard,
  ground: mix(
    ["grass", 0.45],
    ["khaki", 0.3],
    ["lime", 0.15],
    ["olive", 0.1]
  ),
  meadow: mix(["grass", 0.6], ["forest", 0.3], ["olive", 0.1]),
  cloud: 0.5,
  quay: false,
};

const palettes: Record<string, WorldArt> = {
  giza: {
    ...temperate,
    sun: warmSun,
    horizon: aridHaze,
    fog: aridHaze,
    water,
    ground: mix(
      ["khaki", 0.45],
      ["gold", 0.25],
      ["salmon", 0.18],
      ["brown", 0.12]
    ),
    yard: mix(
      ["khaki", 0.4],
      ["gold", 0.28],
      ["salmon", 0.2],
      ["cream", 0.12]
    ),
    meadow: mix(["grass", 0.6], ["lime", 0.25], ["olive", 0.15]),
    cloud: 0.52,
  },
  silk: {
    ...temperate,
    sun: warmSun,
    horizon: aridHaze,
    fog: aridHaze,
    water: mix(
      ["teal", 0.5],
      ["mint", 0.25],
      ["forest", 0.15],
      ["sky", 0.1]
    ),
    ground: mix(
      ["khaki", 0.5],
      ["gold", 0.28],
      ["brown", 0.12],
      ["salmon", 0.1]
    ),
    yard: mix(
      ["khaki", 0.45],
      ["gold", 0.3],
      ["brown", 0.12],
      ["salmon", 0.13]
    ),
    meadow: mix(["grass", 0.55], ["lime", 0.2], ["olive", 0.25]),
    cloud: 0.55,
  },
  eic: {
    ...temperate,
    quay: true,
    ground: mix(
      ["grass", 0.42],
      ["khaki", 0.38],
      ["lime", 0.1],
      ["olive", 0.1]
    ),
    cloud: 0.48,
  },
  voc: {
    ...temperate,
    quay: true,
    ground: mix(
      ["grass", 0.45],
      ["khaki", 0.32],
      ["lime", 0.13],
      ["olive", 0.1]
    ),
  },
  qin: {
    ...temperate,
    ground: mix(
      ["grass", 0.4],
      ["khaki", 0.42],
      ["lime", 0.1],
      ["olive", 0.08]
    ),
    meadow: mix(["grass", 0.6], ["forest", 0.25], ["olive", 0.15]),
    water: mix(
      ["teal", 0.5],
      ["mint", 0.22],
      ["forest", 0.2],
      ["sky", 0.08]
    ),
  },
  hanse: {
    ...temperate,
    quay: true,
    sun: northSun,
    ground: mix(["grass", 0.42], ["olive", 0.22], ["khaki", 0.36]),
    meadow: mix(["grass", 0.55], ["forest", 0.35], ["olive", 0.1]),
    water: mix(["teal", 0.55], ["mint", 0.22], ["navy", 0.23]),
    cloud: 0.47,
  },
  canal: {
    ...temperate,
    ground: mix(
      ["grass", 0.48],
      ["khaki", 0.27],
      ["lime", 0.17],
      ["olive", 0.08]
    ),
    meadow: mix(["grass", 0.62], ["forest", 0.22], ["lime", 0.16]),
    water: mix(
      ["teal", 0.5],
      ["mint", 0.25],
      ["forest", 0.15],
      ["sky", 0.1]
    ),
    cloud: 0.52,
  },
  toyota: { ...temperate, sun, cloud: 0.53 },
  mint: {
    ...temperate,
    ground: mix(
      ["grass", 0.4],
      ["khaki", 0.4],
      ["lime", 0.1],
      ["olive", 0.1]
    ),
  },
  venice: {
    ...temperate,
    quay: true,
    sun: warmSun,
    ground: mix(
      ["khaki", 0.5],
      ["grass", 0.32],
      ["lime", 0.1],
      ["olive", 0.08]
    ),
    water: mix(["teal", 0.55], ["mint", 0.25], ["sky", 0.2]),
    cloud: 0.56,
  },
  woolwich: {
    ...temperate,
    quay: true,
    sun: northSun,
    ground: mix(["grass", 0.42], ["olive", 0.22], ["khaki", 0.36]),
    meadow: mix(["grass", 0.58], ["forest", 0.32], ["olive", 0.1]),
    cloud: 0.47,
  },
};

export function worldArt(s: Scenario): WorldArt {
  return palettes[settingId(s)] || palettes.eic;
}

export const surfaces = {
  yard: mix(["khaki", 0.55], ["cream", 0.25], ["olive", 0.1], ["gold", 0.1]),
  aroundBuildings: mix(["khaki", 0.65], ["cream", 0.35]),
  settlement: mix(["khaki", 0.7], ["cream", 0.2], ["gold", 0.1]),
  street: mix(["khaki", 0.5], ["cream", 0.4], ["salmon", 0.1]),
  asphalt: mix(["olive", 0.6], ["umber", 0.25], ["mint", 0.15]),
  quay: mix(["khaki", 0.7], ["cream", 0.3]),
  bedrock: mix(["khaki", 0.6], ["cream", 0.25], ["gold", 0.15]),
  bedrockLight: mix(["khaki", 0.45], ["cream", 0.4], ["gold", 0.15]),
  quarry: mix(["cream", 0.55], ["khaki", 0.35], ["gold", 0.1]),
  dryEarth: mix(["khaki", 0.55], ["gold", 0.35], ["brown", 0.1]),
  bank: mix(["khaki", 0.6], ["brown", 0.25], ["gold", 0.15]),
};

export interface DistrictCameraView {
  target: [number, number, number];
  camera: [number, number, number];
}

/** Curated district & landmark camera presets ported from SupplyScene.tsx. */
export function worldCameraViews(
  s: Scenario
): Record<string, DistrictCameraView> {
  const id = settingId(s);
  if (id === "giza") {
    return {
      [mark("Khufu’s pyramid")]: {
        target: [-38, 17, -110],
        camera: [27, 62, -37],
      },
      [mark("Western cemetery")]: {
        target: [-107, 13, -116],
        camera: [-62, 52, -69],
      },
      [mark("Limestone quarry")]: {
        target: [-45, 4, -56],
        camera: [-5, 35, -12],
      },
      [mark("Eastern landing")]: {
        target: [87, 0, -132],
        camera: [138, 37, -93],
      },
      [mark("Production settlement")]: {
        target: [7, 1, 111],
        camera: [72, 54, 173],
      },
    };
  }
  if (id === "silk") {
    return {
      [mark("Residential hall")]: {
        target: [0, 3, -162],
        camera: [26, 23, -125],
      },
      [mark("Utility courts")]: {
        target: [0, 2, -139],
        camera: [32, 29, -107],
      },
      [mark("Covered reservoir")]: {
        target: [0, 2, -104],
        camera: [19, 12, -82],
      },
      [mark("Provisioning yard")]: {
        target: [-9, 0, 12],
        camera: [72, 55, 88],
      },
    };
  }
  const districtViews: Record<string, Record<string, DistrictCameraView>> = {
    eic: {
      [mark("London streets")]: {
        target: [143, 3, -44],
        camera: [188, 51, 19],
      },
      [mark("Receiving quay")]: {
        target: [-59, 2, -29],
        camera: [8, 35, 22],
      },
    },
    voc: {
      [mark("Canal district")]: {
        target: [145, 2, -32],
        camera: [217, 63, 44],
      },
      [mark("Receiving quay")]: {
        target: [-62, 2, -23],
        camera: [5, 33, 23],
      },
    },
    qin: {
      [mark("Mausoleum precinct")]: {
        target: [126, 7, -160],
        camera: [185, 48, -100],
      },
      [mark("Eastern covered pits")]: {
        target: [194, 1, -152],
        camera: [227, 24, -111],
      },
    },
    hanse: {
      [mark("Brick Gothic skyline")]: {
        target: [0, 14, -194],
        camera: [-65, 53, -127],
      },
      [mark("Merchant alleys")]: {
        target: [143, 3, -23],
        camera: [188, 45, 35],
      },
    },
    canal: {
      [mark("Feeder waterway")]: {
        target: [-32, 0, -178],
        camera: [20, 37, -127],
      },
      [mark("Canal granaries")]: {
        target: [0, 3, -138],
        camera: [41, 27, -99],
      },
    },
    toyota: {
      [mark("Factory halls")]: {
        target: [123, 3, -129],
        camera: [204, 58, -45],
      },
      [mark("Fields & service road")]: {
        target: [174, 1, 21],
        camera: [222, 41, 80],
      },
    },
    mint: {
      [mark("Tower Hill offices")]: {
        target: [0, 5, -40],
        camera: [32, 23, 3],
      },
      [mark("Storage & service courts")]: {
        target: [0, 2, -137],
        camera: [52, 38, -88],
      },
    },
    venice: {
      [mark("Old ship basin")]: {
        target: [0, 2, -139],
        camera: [63, 47, -83],
      },
      [mark("Eastern basin")]: {
        target: [111, 2, -139],
        camera: [167, 44, -77],
      },
    },
    woolwich: {
      [mark("Grand Store courtyard")]: {
        target: [-39, 4, -171],
        camera: [-104, 44, -109],
      },
      [mark("Brass foundry")]: {
        target: [116, 5, -175],
        camera: [157, 30, -225],
      },
    },
  };
  return {
    ...(districtViews[id] ?? {}),
    [mark("Production court")]: {
      target: [-9, 0, 12],
      camera: [72, 55, 88],
    },
  };
}
