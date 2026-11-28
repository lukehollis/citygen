import { sampleGladeField } from "./noise";

export interface RectBox2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface FenceSegment2D {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfThick: number;
}

export interface GoatRockLedge {
  x: number;
  z: number;
  radius: number;
  topOffsetY: number;
}

/**
 * Unified 1st-Century BCE–CE Campanian Villa Rustica Agricultural Estate Layout
 * Shared across terrain/meadow clearance, Roman crops, 8 livestock/waterfowl species,
 * and deadlock-free villager agricultural AI.
 */

// 1. HORTUS RUSTICUS — 4 Raised Wattle-Edged Kitchen Garden Beds (Cruciform 0.90m walkways!)
export const HORTUS_BEDS: (RectBox2D & {
  id: "brassica" | "porrum_allium" | "faba_cicer" | "rapum_cinara";
  label: string;
})[] = [
  {
    id: "brassica",
    label: "Brassica oleracea (Roman crinkled cabbages)",
    minX: -8.1,
    maxX: -6.25,
    minZ: -7.05,
    maxZ: -6.0,
  },
  {
    id: "porrum_allium",
    label: "Porrum & Allium (Roman leeks, onions & garlic)",
    minX: -5.35,
    maxX: -3.5,
    minZ: -7.05,
    maxZ: -6.0,
  },
  {
    id: "faba_cicer",
    label: "Vicia faba & Cicer (Staked broad beans & chickpeas)",
    minX: -8.1,
    maxX: -6.25,
    minZ: -9.0,
    maxZ: -7.95,
  },
  {
    id: "rapum_cinara",
    label: "Rapum, Pastinaca & Cinara (Turnips, parsnips & purple cardoons)",
    minX: -5.35,
    maxX: -3.5,
    minZ: -9.0,
    maxZ: -7.95,
  },
];

// 2. VINEA JUGATA — 4 North-South Staked Roman Vineyard Rows (1.00m walkable antes alleys!)
// Row #4 (x = -12.35) stops at z = -8.15 so the Horreum east stone stairs (z in [-12.15, -8.95]) enjoy a sunny >= 0.80m landing!
export const VINEYARD_ROW_X = [-9.35, -10.35, -11.35, -12.35] as const;
export const VINEYARD_ROW_Z_MIN = [-10.5, -10.5, -10.5, -8.15] as const;
export const VINEYARD_Z_MIN = -10.5;
export const VINEYARD_Z_MAX = -4.6;

// 3. AREA TRITURAE (Stone Threshing Floor) & SEGES FARIS ET HORDEI (Emmer Wheat & Barley Field)
export const THRESHING_FLOOR = {
  cx: -4.95,
  cz: -10.85,
  radius: 1.55,
  strawStackX: -6.42,
  strawStackZ: -11.58,
  strawStackRadius: 0.72,
} as const;

export const GRAIN_FIELD_BOUNDS: RectBox2D = {
  minX: -11.8,
  maxX: -4.3,
  minZ: -17.8,
  maxZ: -12.8,
};

// Reaping furrow & stook spots kept walkable inside/beside the grain field
export const WHEAT_STOOK_SPOTS: [number, number][] = [
  [-5.15, -12.35],
  [-6.85, -12.42],
  [-8.65, -13.15],
  [-4.55, -14.25],
  [-6.35, -15.85],
  [-9.85, -15.75],
];

// 4. PISCINA / VIVARIUM — Waterfowl Duck & Goose Pond + Gallinarium Hen-Ark
export const WATERFOWL_POND = {
  cx: 2.55,
  cz: -8.55,
  rx: 2.05,
  rz: 1.55,
  depth: 0.28,
  rampX: 3.95,
  rampZ: -7.55,
} as const;

export const HEN_ARK_BOX: RectBox2D & { cx: number; cz: number; yaw: number } = {
  cx: 4.35,
  cz: -6.15,
  yaw: -0.62,
  minX: 3.78,
  maxX: 4.92,
  minZ: -6.68,
  maxZ: -5.62,
};

// 5. CANCELLI — Split-Chestnut Post-and-Rail Horse & Podolian Cattle Paddock
export const PADDOCK_BOUNDS: RectBox2D = {
  minX: 5.6,
  maxX: 12.2,
  minZ: -11.6,
  maxZ: -4.0,
};

export const PADDOCK_GATE = {
  x: 5.6,
  minZ: -8.15,
  maxZ: -6.45,
} as const;

export const PADDOCK_MANGER_BOX: RectBox2D & { cx: number; cz: number } = {
  cx: 8.6,
  cz: -4.62,
  minX: 7.62,
  maxX: 9.58,
  minZ: -5.06,
  maxZ: -4.18,
};

export const PADDOCK_TROUGH_BOX: RectBox2D & { cx: number; cz: number } = {
  cx: 6.42,
  cz: -9.85,
  minX: 5.82,
  maxX: 7.02,
  minZ: -10.22,
  maxZ: -9.48,
};

// 6. OVILE & CAPRILE — Southeast Sheep & Goat Pasture + Climbing Limestone Ledges
export const SHEEP_PASTURE_BOUNDS: RectBox2D = {
  minX: -0.2,
  maxX: 9.4,
  minZ: -18.2,
  maxZ: -12.1,
};

export const SHEEP_MILKING_SPOT = {
  stoolX: 3.15,
  stoolZ: -14.15,
  pailX: 3.48,
  pailZ: -14.28,
} as const;

export const GOAT_ROCK_LEDGES: GoatRockLedge[] = [
  { x: 6.75, z: -14.35, radius: 0.68, topOffsetY: 0.34 },
  { x: 7.38, z: -14.72, radius: 0.56, topOffsetY: 0.52 },
  { x: 6.32, z: -14.95, radius: 0.48, topOffsetY: 0.24 },
];

// 7. HARA SUUM — Dappled-Shade Woven-Wattle Pig Pen & Mud Wallow
// Separated from PADDOCK_BOUNDS (maxZ = -4.0) by a wide 1.55m sunlit walkway so fences/roofs never intersect!
export const PIG_PEN_BOUNDS: RectBox2D = {
  minX: 7.15,
  maxX: 9.85,
  minZ: -2.45,
  maxZ: -0.25,
};

export const PIG_WALLOW = {
  cx: 8.65,
  cz: -1.18,
  rx: 0.86,
  rz: 0.62,
  troughX: 7.75,
  troughZ: -1.85,
} as const;

// 8. PARS FRUCTUARIA & PARS RUSTICA OUTBUILDINGS (Cato, Varro, Columella, Boscoreale)
// 8a. HORREUM — Raised Stone & Timber Roman Granary / Storehouse on Suspensurae Piers
export const HORREUM_BOX: RectBox2D & {
  cx: number;
  cz: number;
  apronX: number;
  apronZ: number;
} = {
  cx: -14.3,
  cz: -10.55,
  minX: -15.65,
  maxX: -12.95,
  minZ: -12.15,
  maxZ: -8.95,
  apronX: -12.12,
  apronZ: -10.55,
};

// 8b. TURRIS GRANARIA — Cylindrical Coursed-Tufa & Opus-Listatum Roman Grain Silo Tower
export const GRAIN_SILO_SPOT = {
  cx: -14.15,
  cz: -14.35,
  radius: 1.12,
  apronX: -12.45,
  apronZ: -14.35,
} as const;

// 8c. TORCULARIUM & TRAPETUM — Covered Roman Olive-Oil Beam-Press & Rotary Lava-Mill Pavilion
export const TORCULARIUM_BOX: RectBox2D & {
  cx: number;
  cz: number;
  trapetumApronX: number;
  trapetumApronZ: number;
  prelumApronX: number;
  prelumApronZ: number;
} = {
  cx: -10.4,
  cz: -2.45,
  minX: -11.95,
  maxX: -8.85,
  minZ: -3.55,
  maxZ: -1.35,
  trapetumApronX: -9.55,
  trapetumApronZ: -3.95,
  prelumApronX: -10.85,
  prelumApronZ: -3.95,
};

// 8d. FABRICA / OFFICINA — Estate Carpenter's Pegged Oak Workbench & Blacksmith's Forge Shed
export const FABRICA_BOX: RectBox2D & {
  cx: number;
  cz: number;
  apronX: number;
  apronZ: number;
} = {
  cx: -7.05,
  cz: -4.48,
  minX: -7.95,
  maxX: -6.15,
  minZ: -5.28,
  maxZ: -3.68,
  apronX: -5.68,
  apronZ: -4.55,
};

// 8e. PISTRINUM & FURNUS — Pompeian Hourglass Lava Grain Mill + Vaulted Brick Beehive Bread Oven
export const PISTRINUM_FURNUS_BOX: RectBox2D & {
  cx: number;
  cz: number;
  apronX: number;
  apronZ: number;
} = {
  cx: 0.48,
  cz: -11.58,
  minX: -0.62,
  maxX: 1.58,
  minZ: -12.28,
  maxZ: -10.88,
  apronX: -1.08,
  apronZ: -11.58,
};

// 8f. COMPITUM LARUM (Wayside Pedimented Shrine), APIARIUM (Woven-Wicker Beehives) & PLAUSTRUM (Ox-Cart)
export const COMPITUM_SHRINE_SPOT = {
  cx: -1.05,
  cz: -14.85,
  radius: 0.52,
  apronX: -1.78,
  apronZ: -14.85,
} as const;

export const APIARIUM_BOX: RectBox2D & {
  cx: number;
  cz: number;
  apronX: number;
  apronZ: number;
} = {
  cx: -9.25,
  cz: 0.85,
  minX: -10.12,
  maxX: -8.38,
  minZ: 0.28,
  maxZ: 1.42,
  apronX: -9.25,
  apronZ: -0.22,
};

export const PLAUSTRUM_CART_BOX: RectBox2D & { cx: number; cz: number } = {
  cx: -8.55,
  cz: -11.75,
  minX: -9.45,
  maxX: -7.65,
  minZ: -12.28,
  maxZ: -11.22,
};

/**
 * Signed organic normalized radius of the Piscina waterfowl pond:
 * <= 1.0 is inside the water surface; <= 1.18 includes the mossy stone bank.
 */
export function samplePondEllipticalDist(x: number, z: number): number {
  const dx = x - WATERFOWL_POND.cx;
  const dz = z - WATERFOWL_POND.cz;
  const warp =
    Math.sin(Math.atan2(dz, dx) * 2.0 + 0.6) * 0.08 +
    Math.cos(Math.atan2(dz, dx) * 3.0 - 0.4) * 0.05;
  const norm = Math.hypot(dx / WATERFOWL_POND.rx, dz / WATERFOWL_POND.rz);
  return norm / (1.0 + warp);
}

export function getPondWaterSurfaceY(): number {
  return sampleGladeField(WATERFOWL_POND.cx, WATERFOWL_POND.cz).height - 0.015;
}

/**
 * Returns true where wild meadow grass tufts & tall lupine spikes should yield
 * to ploughed crop soil, raised vegetable beds, threshing flagstones, pond water, or mud wallow.
 */
export function isInsideAgriculturalClearance(
  x: number,
  z: number,
  pad = 0.0
): boolean {
  // Hortus raised beds + narrow 12cm border around beds
  for (let i = 0; i < HORTUS_BEDS.length; i++) {
    const b = HORTUS_BEDS[i];
    if (
      x >= b.minX - pad &&
      x <= b.maxX + pad &&
      z >= b.minZ - pad &&
      z <= b.maxZ + pad
    ) {
      return true;
    }
  }

  // Vineyard hoed vine strips (keep grass sparse directly under vine rows)
  if (z <= VINEYARD_Z_MAX + pad) {
    for (let i = 0; i < VINEYARD_ROW_X.length; i++) {
      if (
        z >= VINEYARD_ROW_Z_MIN[i] - pad &&
        Math.abs(x - VINEYARD_ROW_X[i]) <= 0.34 + pad
      ) {
        return true;
      }
    }
  }

  // Circular stone threshing floor + straw stack
  if (
    Math.hypot(x - THRESHING_FLOOR.cx, z - THRESHING_FLOOR.cz) <=
    THRESHING_FLOOR.radius + 0.18 + pad
  ) {
    return true;
  }
  if (
    Math.hypot(
      x - THRESHING_FLOOR.strawStackX,
      z - THRESHING_FLOOR.strawStackZ
    ) <=
    THRESHING_FLOOR.strawStackRadius + 0.15 + pad
  ) {
    return true;
  }

  // Ploughed Seges grain field
  if (
    x >= GRAIN_FIELD_BOUNDS.minX - pad &&
    x <= GRAIN_FIELD_BOUNDS.maxX + pad &&
    z >= GRAIN_FIELD_BOUNDS.minZ - pad &&
    z <= GRAIN_FIELD_BOUNDS.maxZ + pad
  ) {
    return true;
  }

  // Waterfowl pond + mossy stone rim + hen-ark footprint
  if (samplePondEllipticalDist(x, z) <= 1.16 + pad * 0.45) {
    return true;
  }
  if (
    x >= HEN_ARK_BOX.minX - pad &&
    x <= HEN_ARK_BOX.maxX + pad &&
    z >= HEN_ARK_BOX.minZ - pad &&
    z <= HEN_ARK_BOX.maxZ + pad
  ) {
    return true;
  }

  // Pig mud wallow & trough area
  if (
    Math.hypot(
      (x - PIG_WALLOW.cx) / (PIG_WALLOW.rx + 0.25 + pad),
      (z - PIG_WALLOW.cz) / (PIG_WALLOW.rz + 0.25 + pad)
    ) <= 1.0
  ) {
    return true;
  }

  // Paddock hay manger & water trough footprints
  if (
    x >= PADDOCK_MANGER_BOX.minX - pad &&
    x <= PADDOCK_MANGER_BOX.maxX + pad &&
    z >= PADDOCK_MANGER_BOX.minZ - pad &&
    z <= PADDOCK_MANGER_BOX.maxZ + pad
  ) {
    return true;
  }

  // Roman estate outbuildings, stone aprons, shrine, beehive stand & plaustrum cart
  const outBoxes: RectBox2D[] = [
    {
      minX: HORREUM_BOX.minX,
      maxX: HORREUM_BOX.maxX + 0.58, // includes front stone approach steps
      minZ: HORREUM_BOX.minZ,
      maxZ: HORREUM_BOX.maxZ,
    },
    {
      minX: TORCULARIUM_BOX.minX,
      maxX: TORCULARIUM_BOX.maxX,
      minZ: TORCULARIUM_BOX.minZ - 0.35, // includes south flagstone press apron
      maxZ: TORCULARIUM_BOX.maxZ,
    },
    {
      minX: FABRICA_BOX.minX,
      maxX: FABRICA_BOX.maxX + 0.35,
      minZ: FABRICA_BOX.minZ,
      maxZ: FABRICA_BOX.maxZ,
    },
    {
      minX: PISTRINUM_FURNUS_BOX.minX - 0.32,
      maxX: PISTRINUM_FURNUS_BOX.maxX,
      minZ: PISTRINUM_FURNUS_BOX.minZ,
      maxZ: PISTRINUM_FURNUS_BOX.maxZ,
    },
    APIARIUM_BOX,
    PLAUSTRUM_CART_BOX,
  ];
  for (let i = 0; i < outBoxes.length; i++) {
    const ob = outBoxes[i];
    if (
      x >= ob.minX - pad &&
      x <= ob.maxX + pad &&
      z >= ob.minZ - pad &&
      z <= ob.maxZ + pad
    ) {
      return true;
    }
  }
  if (
    Math.hypot(x - GRAIN_SILO_SPOT.cx, z - GRAIN_SILO_SPOT.cz) <=
    GRAIN_SILO_SPOT.radius + 0.28 + pad
  ) {
    return true;
  }
  if (
    Math.hypot(x - COMPITUM_SHRINE_SPOT.cx, z - COMPITUM_SHRINE_SPOT.cz) <=
    COMPITUM_SHRINE_SPOT.radius + 0.18 + pad
  ) {
    return true;
  }

  return false;
}

/**
 * Exact 2D fence & solid agricultural structure segments for villager & animal NavGrids.
 */
export const FARM_FENCE_SEGMENTS: FenceSegment2D[] = [
  // Seges grain field outer west & south low wattle saepes fences
  { ax: -12.02, az: -18.0, bx: -12.02, bz: -12.75, halfThick: 0.24 },
  { ax: -12.02, az: -18.0, bx: -4.25, bz: -18.0, halfThick: 0.24 },

  // Horse & Cattle Paddock post-and-rail cancelli (leaving wide gate z in [-8.15, -6.45] open!)
  { ax: 5.6, az: -11.6, bx: 5.6, bz: -8.15, halfThick: 0.24 },
  { ax: 5.6, az: -6.45, bx: 5.6, bz: -4.0, halfThick: 0.24 },
  { ax: 5.6, az: -4.0, bx: 12.2, bz: -4.0, halfThick: 0.24 },
  { ax: 12.2, az: -4.0, bx: 12.2, bz: -11.6, halfThick: 0.24 },
  { ax: 5.6, az: -11.6, bx: 12.2, bz: -11.6, halfThick: 0.24 },

  // Ovile sheepfold windbreak wattle hurdle in southeast pasture
  { ax: 2.2, az: -14.85, bx: 4.75, bz: -14.85, halfThick: 0.24 },
  { ax: 2.2, az: -14.85, bx: 2.2, bz: -13.65, halfThick: 0.24 },

  // Hara pig-pen woven wattle enclosure (leaving south gate x in [8.05, 8.95] open, 1.55m clear of paddock!)
  { ax: 7.15, az: -2.45, bx: 8.05, bz: -2.45, halfThick: 0.22 },
  { ax: 8.95, az: -2.45, bx: 9.85, bz: -2.45, halfThick: 0.22 },
  { ax: 7.15, az: -2.45, bx: 7.15, bz: -0.25, halfThick: 0.22 },
  { ax: 9.85, az: -2.45, bx: 9.85, bz: -0.25, halfThick: 0.22 },
  { ax: 7.15, az: -0.25, bx: 9.85, bz: -0.25, halfThick: 0.22 },
];

export function isBlockedByFarmInfrastructure(
  x: number,
  z: number,
  pad = 0.22
): boolean {
  // 1. Raised Hortus bed interiors (cruciform 0.90m alleys stay 100% open!)
  for (let i = 0; i < HORTUS_BEDS.length; i++) {
    const b = HORTUS_BEDS[i];
    if (
      x >= b.minX - pad &&
      x <= b.maxX + pad &&
      z >= b.minZ - pad &&
      z <= b.maxZ + pad
    ) {
      return true;
    }
  }

  // 2. Vineyard staked vine lines (1.0m inter-row alleys x = -8.85, -9.85, -10.85, -11.85 stay 100% open!)
  if (z <= VINEYARD_Z_MAX + 0.15) {
    for (let i = 0; i < VINEYARD_ROW_X.length; i++) {
      if (
        z >= VINEYARD_ROW_Z_MIN[i] - 0.15 &&
        Math.abs(x - VINEYARD_ROW_X[i]) <= 0.16 + pad * 0.55
      ) {
        return true;
      }
    }
  }

  // 3. Threshing straw stack (threshing floor stone circle itself is 100% walkable!)
  if (
    Math.hypot(
      x - THRESHING_FLOOR.strawStackX,
      z - THRESHING_FLOOR.strawStackZ
    ) <=
    THRESHING_FLOOR.strawStackRadius + pad
  ) {
    return true;
  }

  // 4. Wheat stooks & dense grain interior (leaving north/east edges & central reaper furrow z in [-15.55, -14.75] walkable!)
  for (let i = 0; i < WHEAT_STOOK_SPOTS.length; i++) {
    const [sx, sz] = WHEAT_STOOK_SPOTS[i];
    if (Math.hypot(x - sx, z - sz) <= 0.42 + pad * 0.5) {
      return true;
    }
  }
  if (
    x >= GRAIN_FIELD_BOUNDS.minX + 0.2 &&
    x <= GRAIN_FIELD_BOUNDS.maxX - 0.35 &&
    z >= GRAIN_FIELD_BOUNDS.minZ + 0.2 &&
    z <= GRAIN_FIELD_BOUNDS.maxZ - 0.35
  ) {
    // Keep reaper's east-west working furrow (z in [-15.55, -14.75]) and entry lane (x in [-6.05, -5.25]) walkable!
    const inReaperFurrow =
      (z >= -15.55 && z <= -14.75) || (x >= -6.05 && x <= -5.25);
    if (!inReaperFurrow) {
      return true;
    }
  }

  // 5. Waterfowl pond water & hen-ark structure
  if (samplePondEllipticalDist(x, z) <= 1.06 + pad * 0.35) {
    return true;
  }
  if (
    x >= HEN_ARK_BOX.minX - pad &&
    x <= HEN_ARK_BOX.maxX + pad &&
    z >= HEN_ARK_BOX.minZ - pad &&
    z <= HEN_ARK_BOX.maxZ + pad
  ) {
    return true;
  }

  // 6. Paddock hay manger, water trough, goat boulders & milking stool
  if (
    x >= PADDOCK_MANGER_BOX.minX - pad &&
    x <= PADDOCK_MANGER_BOX.maxX + pad &&
    z >= PADDOCK_MANGER_BOX.minZ - pad &&
    z <= PADDOCK_MANGER_BOX.maxZ + pad
  ) {
    return true;
  }
  if (
    x >= PADDOCK_TROUGH_BOX.minX - pad &&
    x <= PADDOCK_TROUGH_BOX.maxX + pad &&
    z >= PADDOCK_TROUGH_BOX.minZ - pad &&
    z <= PADDOCK_TROUGH_BOX.maxZ + pad
  ) {
    return true;
  }
  for (let i = 0; i < GOAT_ROCK_LEDGES.length; i++) {
    const gr = GOAT_ROCK_LEDGES[i];
    if (Math.hypot(x - gr.x, z - gr.z) <= gr.radius + pad * 0.6) {
      return true;
    }
  }
  if (
    Math.hypot(x - SHEEP_MILKING_SPOT.stoolX, z - SHEEP_MILKING_SPOT.stoolZ) <=
    0.42
  ) {
    return true;
  }
  if (
    Math.hypot(x - PIG_WALLOW.troughX, z - PIG_WALLOW.troughZ) <=
    0.45
  ) {
    return true;
  }

  // 7. Roman estate outbuildings & parked harvest cart (keeping all exterior work aprons walkable!)
  const solidOutBoxes: RectBox2D[] = [
    {
      minX: HORREUM_BOX.minX,
      maxX: HORREUM_BOX.maxX + 0.45, // steps blocked so walkers stand cleanly on apronX = -12.12
      minZ: HORREUM_BOX.minZ,
      maxZ: HORREUM_BOX.maxZ,
    },
    TORCULARIUM_BOX,
    FABRICA_BOX,
    PISTRINUM_FURNUS_BOX,
    APIARIUM_BOX,
    PLAUSTRUM_CART_BOX,
  ];
  for (let i = 0; i < solidOutBoxes.length; i++) {
    const sb = solidOutBoxes[i];
    if (
      x >= sb.minX - pad &&
      x <= sb.maxX + pad &&
      z >= sb.minZ - pad &&
      z <= sb.maxZ + pad
    ) {
      return true;
    }
  }
  if (
    Math.hypot(x - GRAIN_SILO_SPOT.cx, z - GRAIN_SILO_SPOT.cz) <=
    GRAIN_SILO_SPOT.radius + 0.22 + pad
  ) {
    return true;
  }
  if (
    Math.hypot(x - COMPITUM_SHRINE_SPOT.cx, z - COMPITUM_SHRINE_SPOT.cz) <=
    COMPITUM_SHRINE_SPOT.radius + pad * 0.65
  ) {
    return true;
  }

  // 8. Fence segments
  for (let i = 0; i < FARM_FENCE_SEGMENTS.length; i++) {
    const seg = FARM_FENCE_SEGMENTS[i];
    const vx = seg.bx - seg.ax;
    const vz = seg.bz - seg.az;
    const wx = x - seg.ax;
    const wz = z - seg.az;
    const lenSq = vx * vx + vz * vz;
    const t =
      lenSq > 1e-6
        ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq))
        : 0;
    const dx = x - (seg.ax + t * vx);
    const dz = z - (seg.az + t * vz);
    if (Math.hypot(dx, dz) < seg.halfThick + pad * 0.5) {
      return true;
    }
  }

  return false;
}
