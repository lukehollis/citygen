import * as THREE from "three";
import { boundsData, type MeasuredBound } from "./data";
import { groundOffset, meshFootprint } from "./engine/art";
import { definition, requireScenario } from "./engine/catalog";
import {
  districtBridges,
  districtWater,
} from "./engine/districtWater";
import {
  herdsFor,
  processionsFor,
  workshopDressing,
  type Animal,
  type Procession,
} from "./engine/dressing";
import { gizaSite } from "./engine/gizaSite";
import {
  landscapeBuildings,
  riverBanks,
  settingId,
  terrainHeight,
} from "./engine/landscape";
import { cargoPath, cargoPosition } from "./engine/navigation";
import { miyazaki, mix } from "./engine/palette";
import { siteObstacles } from "./engine/site";
import {
  FACTORY_WORLD_IDS,
  type Building,
  type FactoryWorldId,
  type GameState,
  type NodeKind,
  type Scenario,
} from "./engine/types";
import { SUN_DIRECTION, surfaces, worldArt } from "./engine/worldArt";

// ============================================================================
// 1. CULTURAL ARCHITECTURAL KITS (10 KITS -> ALL 11 MUSED FACTORY WORLDS)
// ============================================================================

export const CULTURAL_ARCHITECTURAL_KIT_IDS = [
  "egyptian_old_kingdom",
  "qin_han",
  "silk_sogdian",
  "tang_ming",
  "venetian",
  "hanseatic",
  "dutch_voc",
  "georgian_british",
  "victorian_industrial",
  "postwar_japanese",
] as const;

export type CulturalArchitecturalKitId =
  (typeof CULTURAL_ARCHITECTURAL_KIT_IDS)[number];

export type RoofArchetypeStyle =
  | "flat_mudbrick_parapet"
  | "peshtak_domed_court"
  | "concave_grey_tile"
  | "venetian_terracotta_gable"
  | "stepped_brick_gothic"
  | "dutch_stepped_neck_gable"
  | "georgian_hipped_slate"
  | "victorian_clerestory_gable"
  | "postwar_northlight_sawtooth";

export interface CulturalArchitecturalKit {
  id: CulturalArchitecturalKitId;
  label: string;
  eraSummary: string;
  wallColor: string;
  socleColor: string;
  quoinColor: string;
  roofEavesColor: string;
  roofRidgeColor: string;
  timberColor: string;
  accentColor: string;
  cobbleColor: string;
  wallBatter: number;
  roofStyle: RoofArchetypeStyle;
  roofPitchDeg: number;
  ridgeSagMeters: number;
  tgStoneSubType: 0 | 1 | 2 | 3 | 4 | 5;
  anachronismBlocklist: readonly string[];
}

export const CULTURAL_ARCHITECTURAL_KITS: Record<
  CulturalArchitecturalKitId,
  CulturalArchitecturalKit
> = {
  egyptian_old_kingdom: {
    id: "egyptian_old_kingdom",
    label: "Old Kingdom Fourth Dynasty Mudbrick & Tura Limestone",
    eraSummary: "Giza Plateau, Quarry, Nile Delivery Harbour & Heit el-Ghurab Settlement (c. 2550 BCE)",
    wallColor: mix(["khaki", 0.5], ["gold", 0.3], ["salmon", 0.2]),
    socleColor: mix(["cream", 0.72], ["khaki", 0.2], ["gold", 0.08]),
    quoinColor: mix(["cream", 0.88], ["gold", 0.12]),
    roofEavesColor: mix(["khaki", 0.58], ["gold", 0.28], ["brown", 0.14]),
    roofRidgeColor: mix(["cream", 0.65], ["gold", 0.25], ["salmon", 0.1]),
    timberColor: mix(["brown", 0.65], ["gold", 0.35]),
    accentColor: mix(["teal", 0.6], ["gold", 0.4]),
    cobbleColor: mix(["cream", 0.58], ["khaki", 0.32], ["gold", 0.1]),
    wallBatter: 0.036,
    roofStyle: "flat_mudbrick_parapet",
    roofPitchDeg: 4,
    ridgeSagMeters: 0.025,
    tgStoneSubType: 0,
    anachronismBlocklist: [
      "spoked wheeled carts",
      "horses",
      "chickens",
      "iron tools",
      "fired red roof tiles",
      "Khafre or Menkaure pyramids",
    ],
  },
  qin_han: {
    id: "qin_han",
    label: "Qin–Han Rammed-Earth Courts & Grey Ceramic Tile",
    eraSummary: "Lishan Mausoleum Craft Courts, Kilns & Wei River Plain (c. 220 BCE)",
    wallColor: mix(["khaki", 0.62], ["gold", 0.22], ["salmon", 0.16]),
    socleColor: mix(["olive", 0.6], ["umber", 0.4]),
    quoinColor: mix(["umber", 0.65], ["khaki", 0.35]),
    roofEavesColor: mix(["umber", 0.62], ["navy", 0.38]),
    roofRidgeColor: mix(["olive", 0.55], ["umber", 0.45]),
    timberColor: mix(["brown", 0.72], ["ink", 0.28]),
    accentColor: mix(["red", 0.72], ["brown", 0.28]),
    cobbleColor: mix(["olive", 0.55], ["khaki", 0.45]),
    wallBatter: 0.024,
    roofStyle: "concave_grey_tile",
    roofPitchDeg: 27,
    ridgeSagMeters: 0.042,
    tgStoneSubType: 1,
    anachronismBlocklist: [
      "glazed yellow Ming imperial roofs",
      "Qing braided queues",
      "European medieval boots or hoods",
      "modern excavation hall domes",
    ],
  },
  silk_sogdian: {
    id: "silk_sogdian",
    label: "Transoxiana Baked-Brick Caravanserai, Peshtak & Domed Iwans",
    eraSummary: "Bukhara–Samarkand Oasis & Rabati Malik Corridor (c. 1300)",
    wallColor: mix(["khaki", 0.44], ["cream", 0.28], ["gold", 0.16], ["salmon", 0.12]),
    socleColor: mix(["khaki", 0.62], ["red", 0.38]),
    quoinColor: mix(["gold", 0.48], ["khaki", 0.36], ["salmon", 0.16]),
    roofEavesColor: mix(["khaki", 0.56], ["gold", 0.28], ["salmon", 0.16]),
    roofRidgeColor: mix(["teal", 0.65], ["mint", 0.35]),
    timberColor: mix(["brown", 0.68], ["gold", 0.32]),
    accentColor: mix(["teal", 0.72], ["sky", 0.28]),
    cobbleColor: mix(["khaki", 0.6], ["cream", 0.25], ["salmon", 0.15]),
    wallBatter: 0.02,
    roofStyle: "peshtak_domed_court",
    roofPitchDeg: 8,
    ridgeSagMeters: 0.03,
    tgStoneSubType: 2,
    anachronismBlocklist: [
      "steep alpine slate roofs",
      "single-humped Arabian dromedaries in place of two-humped Bactrian pack camels",
    ],
  },
  tang_ming: {
    id: "tang_ming",
    label: "Early Ming Timber-Frame Granary Ranges & Grey Wa Tile",
    eraSummary: "Caoyun Grand Canal Locks, Nanwang Feeder & Imperial Granaries (c. 1415)",
    wallColor: mix(["cream", 0.76], ["khaki", 0.24]),
    socleColor: mix(["umber", 0.55], ["olive", 0.45]),
    quoinColor: mix(["umber", 0.6], ["navy", 0.4]),
    roofEavesColor: mix(["umber", 0.58], ["navy", 0.42]),
    roofRidgeColor: mix(["olive", 0.52], ["mint", 0.24], ["umber", 0.24]),
    timberColor: mix(["brown", 0.64], ["red", 0.2], ["gold", 0.16]),
    accentColor: mix(["teal", 0.55], ["forest", 0.45]),
    cobbleColor: mix(["khaki", 0.58], ["cream", 0.32], ["olive", 0.1]),
    wallBatter: 0.015,
    roofStyle: "concave_grey_tile",
    roofPitchDeg: 30,
    ridgeSagMeters: 0.045,
    tgStoneSubType: 1,
    anachronismBlocklist: [
      "Qing-era queues",
      "mandarin rank badges on dock porters",
      "steam tugs",
    ],
  },
  venetian: {
    id: "venetian",
    label: "Venetian Lagoon Terracotta Brick, Istrian Quoin & Slipway Sheds",
    eraSummary: "Repubblica di Venezia Arsenale Basins & 1460 Land Gate (c. 1560)",
    wallColor: mix(["salmon", 0.55], ["cream", 0.3], ["gold", 0.15]),
    socleColor: mix(["cream", 0.86], ["mint", 0.14]),
    quoinColor: mix(["cream", 0.9], ["khaki", 0.1]),
    roofEavesColor: mix(["red", 0.78], ["brown", 0.22]),
    roofRidgeColor: mix(["salmon", 0.62], ["gold", 0.38]),
    timberColor: mix(["brown", 0.62], ["gold", 0.38]),
    accentColor: mix(["red", 0.82], ["gold", 0.18]),
    cobbleColor: mix(["khaki", 0.52], ["cream", 0.38], ["olive", 0.1]),
    wallBatter: 0.014,
    roofStyle: "venetian_terracotta_gable",
    roofPitchDeg: 25,
    ridgeSagMeters: 0.038,
    tgStoneSubType: 5,
    anachronismBlocklist: [
      "1686 Arsenal water-gate twin towers",
      "post-1571 Lepanto victory statues",
      "square-rigged northern cogs in place of lateen Venetian galleys",
    ],
  },
  hanseatic: {
    id: "hanseatic",
    label: "Baltic Backsteingotik Stepped-Gable Merchant Houses & Kontor",
    eraSummary: "Lübeck Trave Quay, Salt Houses & Rear-Alley Buden (c. 1350)",
    wallColor: mix(["red", 0.64], ["brown", 0.36]),
    socleColor: mix(["umber", 0.65], ["olive", 0.35]),
    quoinColor: mix(["brown", 0.78], ["ink", 0.22]),
    roofEavesColor: mix(["red", 0.75], ["brown", 0.25]),
    roofRidgeColor: mix(["red", 0.58], ["salmon", 0.26], ["gold", 0.16]),
    timberColor: mix(["brown", 0.7], ["ink", 0.3]),
    accentColor: mix(["forest", 0.65], ["khaki", 0.35]),
    cobbleColor: mix(["olive", 0.5], ["khaki", 0.38], ["cream", 0.12]),
    wallBatter: 0.015,
    roofStyle: "stepped_brick_gothic",
    roofPitchDeg: 44,
    ridgeSagMeters: 0.045,
    tgStoneSubType: 5,
    anachronismBlocklist: [
      "1478 Holstentor twin-tower gate",
      "16th-century Salzspeicher range",
      "three-masted full-rigged ocean ships",
    ],
  },
  dutch_voc: {
    id: "dutch_voc",
    label: "17th-Century Amsterdam Canal Brick, Neck Gables & Hoist Beams",
    eraSummary: "VOC Spice Warehouses, Cooperage & Blaeu 1649 Canal Grid (c. 1650)",
    wallColor: mix(["brown", 0.58], ["red", 0.42]),
    socleColor: mix(["umber", 0.6], ["navy", 0.4]),
    quoinColor: mix(["cream", 0.82], ["khaki", 0.18]),
    roofEavesColor: mix(["red", 0.72], ["brown", 0.28]),
    roofRidgeColor: mix(["navy", 0.58], ["umber", 0.42]),
    timberColor: mix(["brown", 0.6], ["gold", 0.4]),
    accentColor: mix(["forest", 0.7], ["teal", 0.3]),
    cobbleColor: mix(["khaki", 0.54], ["salmon", 0.18], ["cream", 0.28]),
    wallBatter: 0.014,
    roofStyle: "dutch_stepped_neck_gable",
    roofPitchDeg: 42,
    ridgeSagMeters: 0.038,
    tgStoneSubType: 5,
    anachronismBlocklist: [
      "1656 Admiralty Zeemagazijn",
      "1660s Oostenburg sea warehouse",
      "pepper plantations in Holland",
    ],
  },
  georgian_british: {
    id: "georgian_british",
    label: "Georgian–Regency London Stock Brick, Portland Trim & Welsh Slate",
    eraSummary: "London Thames Tea Wharves (c. 1770) & Tower Hill Royal Mint (c. 1810)",
    wallColor: mix(["brown", 0.56], ["red", 0.3], ["khaki", 0.14]),
    socleColor: mix(["cream", 0.74], ["khaki", 0.26]),
    quoinColor: mix(["cream", 0.88], ["gold", 0.12]),
    roofEavesColor: mix(["navy", 0.62], ["umber", 0.38]),
    roofRidgeColor: mix(["navy", 0.45], ["olive", 0.35], ["mint", 0.2]),
    timberColor: mix(["brown", 0.64], ["gold", 0.36]),
    accentColor: mix(["gold", 0.65], ["brown", 0.35]),
    cobbleColor: mix(["khaki", 0.56], ["cream", 0.32], ["umber", 0.12]),
    wallBatter: 0.012,
    roofStyle: "georgian_hipped_slate",
    roofPitchDeg: 33,
    ridgeSagMeters: 0.034,
    tgStoneSubType: 3,
    anachronismBlocklist: [
      "London tea plantations",
      "electric cranes",
      "Victorian corrugated iron sheds in 1770",
    ],
  },
  victorian_industrial: {
    id: "victorian_industrial",
    label: "Mid-Victorian Polychrome Brick Foundry, Clerestory & Tall Stack",
    eraSummary: "Royal Arsenal Woolwich Grand Store, Brass Foundry & Proof Yard (c. 1850)",
    wallColor: mix(["brown", 0.65], ["red", 0.35]),
    socleColor: mix(["umber", 0.72], ["ink", 0.28]),
    quoinColor: mix(["cream", 0.72], ["khaki", 0.28]),
    roofEavesColor: mix(["umber", 0.58], ["navy", 0.42]),
    roofRidgeColor: mix(["olive", 0.52], ["navy", 0.48]),
    timberColor: mix(["umber", 0.65], ["brown", 0.35]),
    accentColor: mix(["teal", 0.52], ["navy", 0.48]),
    cobbleColor: mix(["umber", 0.45], ["khaki", 0.4], ["cream", 0.15]),
    wallBatter: 0.011,
    roofStyle: "victorian_clerestory_gable",
    roofPitchDeg: 31,
    ridgeSagMeters: 0.03,
    tgStoneSubType: 5,
    anachronismBlocklist: [
      "modern denim jeans or white trainers on foundry workers",
      "diesel trucks",
      "post-1858 Arsenal extensions",
    ],
  },
  postwar_japanese: {
    id: "postwar_japanese",
    label: "Showa Postwar Northlight Sawtooth Steel-Frame Halls & Aprons",
    eraSummary: "Toyota City Kamigo & Motomachi Production Cells at Rural Paddy Edge (c. 1965)",
    wallColor: mix(["cream", 0.76], ["mint", 0.16], ["olive", 0.08]),
    socleColor: mix(["olive", 0.62], ["umber", 0.38]),
    quoinColor: mix(["navy", 0.48], ["olive", 0.52]),
    roofEavesColor: mix(["navy", 0.55], ["teal", 0.25], ["olive", 0.2]),
    roofRidgeColor: mix(["mint", 0.55], ["sky", 0.25], ["olive", 0.2]),
    timberColor: mix(["brown", 0.58], ["gold", 0.42]),
    accentColor: mix(["teal", 0.68], ["gold", 0.32]),
    cobbleColor: mix(["olive", 0.58], ["cream", 0.28], ["mint", 0.14]),
    wallBatter: 0.006,
    roofStyle: "postwar_northlight_sawtooth",
    roofPitchDeg: 24,
    ridgeSagMeters: 0.016,
    tgStoneSubType: 1,
    anachronismBlocklist: [
      "21st-century articulated orange robotic arms",
      "high-rise urban skyscrapers around 1965 Kamigo",
    ],
  },
};

export const WORLD_ARCHITECTURAL_KIT: Record<
  FactoryWorldId,
  CulturalArchitecturalKitId
> = {
  eic: "georgian_british",
  giza: "egyptian_old_kingdom",
  silk: "silk_sogdian",
  voc: "dutch_voc",
  qin: "qin_han",
  hanse: "hanseatic",
  canal: "tang_ming",
  toyota: "postwar_japanese",
  mint: "georgian_british",
  venice: "venetian",
  woolwich: "victorian_industrial",
};

export function architecturalKitForWorld(
  worldOrScenario: FactoryWorldId | string | Scenario
): CulturalArchitecturalKit {
  const rawId =
    typeof worldOrScenario === "string"
      ? worldOrScenario
      : settingId(worldOrScenario);
  const kitId =
    WORLD_ARCHITECTURAL_KIT[rawId as FactoryWorldId] ?? "georgian_british";
  return CULTURAL_ARCHITECTURAL_KITS[kitId];
}

// ============================================================================
// 2. WORKSHOP ARCHETYPES (ALL 6 BUILDING KINDS + MEASURED BOUNDS FROM bounds.json)
// ============================================================================

export const TINY_GLADE_WORKSHOP_KINDS = [
  "source",
  "workshop",
  "storage",
  "delivery",
  "power",
  "rest",
] as const;

export type TinyGladeWorkshopKind = (typeof TINY_GLADE_WORKSHOP_KINDS)[number];

const NODE_TO_WORKSHOP_KIND: Record<NodeKind, TinyGladeWorkshopKind> = {
  source: "source",
  process: "workshop",
  storage: "storage",
  dispatch: "delivery",
  power: "power",
  welfare: "rest",
};

const WORKSHOP_TO_NODE_KIND: Record<TinyGladeWorkshopKind, NodeKind> = {
  source: "source",
  workshop: "process",
  storage: "storage",
  delivery: "dispatch",
  power: "power",
  rest: "welfare",
};

export function toWorkshopKind(
  kind: NodeKind | TinyGladeWorkshopKind
): TinyGladeWorkshopKind {
  return kind in NODE_TO_WORKSHOP_KIND
    ? NODE_TO_WORKSHOP_KIND[kind as NodeKind]
    : (kind as TinyGladeWorkshopKind);
}

export function toNodeKind(
  kind: TinyGladeWorkshopKind | NodeKind
): NodeKind {
  return kind in WORKSHOP_TO_NODE_KIND
    ? WORKSHOP_TO_NODE_KIND[kind as TinyGladeWorkshopKind]
    : (kind as NodeKind);
}

export interface WorkshopArchetypeSpec {
  kind: TinyGladeWorkshopKind;
  nodeKind: NodeKind;
  label: string;
  massing:
    | "open_receiving_apron"
    | "craft_hall_with_flue"
    | "twin_bay_storehouse"
    | "weighed_dispatch_portico"
    | "boiler_or_substation_house"
    | "shaded_well_pergola";
  wallHeightRatio: number;
  hasLoadingApron: boolean;
  hasChimneyOrFlue: boolean;
  hasHoistBeam: boolean;
  hasCanopy: boolean;
  hasWellBasin: boolean;
}

export const WORKSHOP_ARCHETYPES: Record<
  TinyGladeWorkshopKind,
  WorkshopArchetypeSpec
> = {
  source: {
    kind: "source",
    nodeKind: "source",
    label: "Receiving Quay / Quarry / Supply Court",
    massing: "open_receiving_apron",
    wallHeightRatio: 0.52,
    hasLoadingApron: true,
    hasChimneyOrFlue: false,
    hasHoistBeam: true,
    hasCanopy: true,
    hasWellBasin: false,
  },
  workshop: {
    kind: "workshop",
    nodeKind: "process",
    label: "Craft & Manufacturing Workshop",
    massing: "craft_hall_with_flue",
    wallHeightRatio: 0.68,
    hasLoadingApron: true,
    hasChimneyOrFlue: true,
    hasHoistBeam: false,
    hasCanopy: true,
    hasWellBasin: false,
  },
  storage: {
    kind: "storage",
    nodeKind: "storage",
    label: "Buffer Warehouse & Granary Store",
    massing: "twin_bay_storehouse",
    wallHeightRatio: 0.74,
    hasLoadingApron: true,
    hasChimneyOrFlue: false,
    hasHoistBeam: true,
    hasCanopy: false,
    hasWellBasin: false,
  },
  delivery: {
    kind: "delivery",
    nodeKind: "dispatch",
    label: "Contract Dispatch & Tally Depot",
    massing: "weighed_dispatch_portico",
    wallHeightRatio: 0.66,
    hasLoadingApron: true,
    hasChimneyOrFlue: false,
    hasHoistBeam: true,
    hasCanopy: true,
    hasWellBasin: false,
  },
  power: {
    kind: "power",
    nodeKind: "power",
    label: "Steam Engine House / Electrical Substation",
    massing: "boiler_or_substation_house",
    wallHeightRatio: 0.78,
    hasLoadingApron: false,
    hasChimneyOrFlue: true,
    hasHoistBeam: false,
    hasCanopy: false,
    hasWellBasin: false,
  },
  rest: {
    kind: "rest",
    nodeKind: "welfare",
    label: "Crew Provision & Shade Court",
    massing: "shaded_well_pergola",
    wallHeightRatio: 0.42,
    hasLoadingApron: false,
    hasChimneyOrFlue: false,
    hasHoistBeam: false,
    hasCanopy: true,
    hasWellBasin: true,
  },
};

export interface ResolvedWorkshopBlueprint {
  worldId: FactoryWorldId;
  buildingId: string;
  label: string;
  asset: string;
  nodeKind: NodeKind;
  workshopKind: TinyGladeWorkshopKind;
  kit: CulturalArchitecturalKit;
  archetype: WorkshopArchetypeSpec;
  footprint: [number, number];
  measuredBounds: MeasuredBound;
  bodySize: [number, number, number];
  apronPortOffsetZ: number;
}

export function resolveWorkshopBlueprint(
  scenario: Scenario,
  building: Building
): ResolvedWorkshopBlueprint {
  const worldId = (settingId(scenario) as FactoryWorldId) || "eic";
  const kit = architecturalKitForWorld(worldId);
  const workshopKind = toWorkshopKind(building.kind);
  const archetype = WORKSHOP_ARCHETYPES[workshopKind];
  const footprint = meshFootprint(building);
  const rawBounds = boundsData[building.asset] ?? {
    min: [-footprint[0] / 2, 0, -footprint[1] / 2],
    max: [footprint[0] / 2, 4.2, footprint[1] / 2],
    triangles: 0,
  };
  const measuredHeight = Math.max(
    2.4,
    Math.min(8.2, rawBounds.max[1] - Math.min(0, rawBounds.min[1]))
  );
  const bodyW = Math.max(2.6, footprint[0] - 1.1);
  const bodyD = Math.max(2.6, footprint[1] - 1.3);
  const bodyH = Math.max(
    2.2,
    measuredHeight * archetype.wallHeightRatio + (workshopKind === "storage" ? 0.6 : 0)
  );
  return {
    worldId,
    buildingId: building.id,
    label: building.label,
    asset: building.asset,
    nodeKind: building.kind,
    workshopKind,
    kit,
    archetype,
    footprint,
    measuredBounds: rawBounds,
    bodySize: [bodyW, bodyH, bodyD],
    apronPortOffsetZ: footprint[1] / 2 + 2,
  };
}

// ============================================================================
// 3. ROBLOX R15 × TINY GLADE WORKER OUTFITS & CARRIED CARGO PROPS
// ============================================================================

export type CargoPropKind =
  | "bedja_bread_moulds"
  | "limestone_sledge_block"
  | "terracotta_warrior_torso"
  | "terracotta_warrior_polychrome"
  | "silk_bolts"
  | "tea_chest"
  | "nutmeg_spice_barrel"
  | "copper_coin_strips"
  | "galley_cordage"
  | "kanban_parts_bin"
  | "stamped_car_body"
  | "ceramic_amphora_jar"
  | "woven_grain_sacks"
  | "timber_fuel_bundle"
  | "ordnance_casting";

export type RobloxHeadwearKind =
  | "egyptian_linen_khat"
  | "qin_cloth_topknot"
  | "sogdian_quilted_kalpak"
  | "ming_porter_kerchief"
  | "venetian_berretta"
  | "hanse_chaperon_hood"
  | "dutch_wool_cap"
  | "georgian_cloth_cap"
  | "georgian_clerk_tricorne"
  | "victorian_peaked_cap"
  | "japanese_tps_work_cap";

export interface RobloxWorkerOutfitSpec {
  id: string;
  worldId: FactoryWorldId;
  role: "worker" | "porter" | "clerk" | "overseer";
  label: string;
  skinColor: string;
  tunicColor: string;
  secondaryGarmentColor: string;
  apronOrVestColor: string | null;
  trousersOrKiltColor: string;
  footwearColor: string;
  headwear: RobloxHeadwearKind;
  headwearColor: string;
  hairColor: string;
  garmentCut: "kilt" | "wrap_robe" | "breeches_vest" | "work_jacket" | "tps_jumpsuit";
  historicalSourceNote: string;
}

export const WORLD_WORKER_OUTFITS: Record<
  FactoryWorldId,
  {
    worker: RobloxWorkerOutfitSpec;
    porter: RobloxWorkerOutfitSpec;
    clerk: RobloxWorkerOutfitSpec;
  }
> = {
  giza: {
    worker: {
      id: "giza-mason",
      worldId: "giza",
      role: "worker",
      label: "Fourth Dynasty Baker & Limestone Mason",
      skinColor: "#c58764",
      tunicColor: "#ece4cf",
      secondaryGarmentColor: "#dfd3b6",
      apronOrVestColor: "#e6dac0",
      trousersOrKiltColor: "#efe7d4",
      footwearColor: "#8b6748",
      headwear: "egyptian_linen_khat",
      headwearColor: "#eae0c8",
      hairColor: "#241c1d",
      garmentCut: "kilt",
      historicalSourceNote:
        "Old Kingdom wrapped unbleached linen shendyt kilt and sun headcloth; AERA Giza bakery & quarry reliefs.",
    },
    porter: {
      id: "giza-sledge-hauler",
      worldId: "giza",
      role: "porter",
      label: "Giza Sledge & Ration Hauler",
      skinColor: "#be7e5c",
      tunicColor: "#e6dcc4",
      secondaryGarmentColor: "#cfa86e",
      apronOrVestColor: null,
      trousersOrKiltColor: "#e8dfc9",
      footwearColor: "#7f5d42",
      headwear: "egyptian_linen_khat",
      headwearColor: "#dfd2b5",
      hairColor: "#221a1b",
      garmentCut: "kilt",
      historicalSourceNote:
        "Girded linen kilt suited for sledge-rope hauling and water jar carrying.",
    },
    clerk: {
      id: "giza-scribe",
      worldId: "giza",
      role: "clerk",
      label: "Harbour & Granary Tally Scribe",
      skinColor: "#ca8e6b",
      tunicColor: "#f3ecdc",
      secondaryGarmentColor: "#d9c9a8",
      apronOrVestColor: "#f5efe2",
      trousersOrKiltColor: "#f3ecdc",
      footwearColor: "#8c694a",
      headwear: "egyptian_linen_khat",
      headwearColor: "#272022",
      hairColor: "#241c1d",
      garmentCut: "kilt",
      historicalSourceNote:
        "Longer pleated white linen kilt inspired by Wadi el-Jarf / Merer logbook administrative context.",
    },
  },
  qin: {
    worker: {
      id: "qin-potter",
      worldId: "qin",
      role: "worker",
      label: "Lishan Clay Potter & Kiln Craftsperson",
      skinColor: "#d6a27e",
      tunicColor: "#dfd4be",
      secondaryGarmentColor: "#755d4c",
      apronOrVestColor: "#b89f7d",
      trousersOrKiltColor: "#4c4643",
      footwearColor: "#4e3b31",
      headwear: "qin_cloth_topknot",
      headwearColor: "#332e30",
      hairColor: "#211c1e",
      garmentCut: "wrap_robe",
      historicalSourceNote:
        "Right-closing overlapped collar hemp robe (jiaoling youren), tied trousers and topknot cloth; no Qing queues.",
    },
    porter: {
      id: "qin-hauler",
      worldId: "qin",
      role: "porter",
      label: "Qin Workshop Clay & Lacquer Carrier",
      skinColor: "#cfa07b",
      tunicColor: "#c8b798",
      secondaryGarmentColor: "#8b6d53",
      apronOrVestColor: null,
      trousersOrKiltColor: "#45413e",
      footwearColor: "#544034",
      headwear: "qin_cloth_topknot",
      headwearColor: "#3d3738",
      hairColor: "#211c1e",
      garmentCut: "wrap_robe",
      historicalSourceNote:
        "Belted coarse-hemp tunic and leg wraps for clay and kiln-fuel haulage.",
    },
    clerk: {
      id: "qin-inspector",
      worldId: "qin",
      role: "clerk",
      label: "Workshop Quality & Tally Inspector",
      skinColor: "#dbb08e",
      tunicColor: "#5d5552",
      secondaryGarmentColor: "#a84c42",
      apronOrVestColor: "#dfd4be",
      trousersOrKiltColor: "#3a3537",
      footwearColor: "#3d2e28",
      headwear: "qin_cloth_topknot",
      headwearColor: "#2b2628",
      hairColor: "#211c1e",
      garmentCut: "wrap_robe",
      historicalSourceNote:
        "Charcoal-dyed overlapped robe with cinnabar-trimmed belt for workshop batch tallying.",
    },
  },
  silk: {
    worker: {
      id: "silk-weaver",
      worldId: "silk",
      role: "worker",
      label: "Caravanserai Silk Weaver & Cistern Keeper",
      skinColor: "#cf9975",
      tunicColor: "#3d7c8e",
      secondaryGarmentColor: "#dfd2b7",
      apronOrVestColor: "#be8a54",
      trousersOrKiltColor: "#63554b",
      footwearColor: "#523a2f",
      headwear: "sogdian_quilted_kalpak",
      headwearColor: "#c49a5c",
      hairColor: "#251d1e",
      garmentCut: "wrap_robe",
      historicalSourceNote:
        "Belted Central Asian woven coat, soft leather boots and quilted cap; composite c. 1300 Bukhara–Samarkand craft dress.",
    },
    porter: {
      id: "silk-caravan-hand",
      worldId: "silk",
      role: "porter",
      label: "Oasis Caravan Packer & Cameleer",
      skinColor: "#c88f6b",
      tunicColor: "#b4734d",
      secondaryGarmentColor: "#dfd3bc",
      apronOrVestColor: "#6e513f",
      trousersOrKiltColor: "#584c44",
      footwearColor: "#4b352b",
      headwear: "sogdian_quilted_kalpak",
      headwearColor: "#8c5c44",
      hairColor: "#251d1e",
      garmentCut: "wrap_robe",
      historicalSourceNote:
        "Dust-warmed ochre belted kaftan and leather sash for loading Bactrian camel panniers.",
    },
    clerk: {
      id: "silk-merchant",
      worldId: "silk",
      role: "clerk",
      label: "Silk Road Relay Factor",
      skinColor: "#d4a07d",
      tunicColor: "#286f6b",
      secondaryGarmentColor: "#e3c054",
      apronOrVestColor: "#9c4840",
      trousersOrKiltColor: "#4c4347",
      footwearColor: "#483229",
      headwear: "sogdian_quilted_kalpak",
      headwearColor: "#dfd5c0",
      hairColor: "#251d1e",
      garmentCut: "wrap_robe",
      historicalSourceNote:
        "Layered turquoise and madder-trimmed robe for caravanserai court brokerage.",
    },
  },
  canal: {
    worker: {
      id: "canal-granary-hand",
      worldId: "canal",
      role: "worker",
      label: "Caoyun Granary & Drying-Floor Hand",
      skinColor: "#d6a37f",
      tunicColor: "#547684",
      secondaryGarmentColor: "#e2d8c3",
      apronOrVestColor: "#c8b58e",
      trousersOrKiltColor: "#464b52",
      footwearColor: "#5c4738",
      headwear: "ming_porter_kerchief",
      headwearColor: "#4c545c",
      hairColor: "#211c1e",
      garmentCut: "wrap_robe",
      historicalSourceNote:
        "Early Ming overlapped cotton working jacket (shuhe), cloth sash and tied cap; official rank badges excluded.",
    },
    porter: {
      id: "canal-barge-porter",
      worldId: "canal",
      role: "porter",
      label: "Grand Canal Lock & Towpath Porter",
      skinColor: "#ce9973",
      tunicColor: "#7c725e",
      secondaryGarmentColor: "#dfd4be",
      apronOrVestColor: null,
      trousersOrKiltColor: "#43484f",
      footwearColor: "#6d5642",
      headwear: "ming_porter_kerchief",
      headwearColor: "#dcd2bc",
      hairColor: "#211c1e",
      garmentCut: "wrap_robe",
      historicalSourceNote:
        "Plain indigo-and-hemp towpath tunic with cloth sweatband for grain-sack transfer.",
    },
    clerk: {
      id: "canal-tally-clerk",
      worldId: "canal",
      role: "clerk",
      label: "Lock Clearance & Tribute Tally Clerk",
      skinColor: "#dbb08e",
      tunicColor: "#39556c",
      secondaryGarmentColor: "#ebecdc",
      apronOrVestColor: "#878573",
      trousersOrKiltColor: "#363c44",
      footwearColor: "#3a312d",
      headwear: "ming_porter_kerchief",
      headwearColor: "#2c3138",
      hairColor: "#211c1e",
      garmentCut: "wrap_robe",
      historicalSourceNote:
        "Modest dark-blue cotton gown and soft cloth cap for barge manifest accounting.",
    },
  },
  venice: {
    worker: {
      id: "venice-marangon",
      worldId: "venice",
      role: "worker",
      label: "Arsenale Shipwright (Marangon) & Ropemaker",
      skinColor: "#d9a484",
      tunicColor: "#e6dec8",
      secondaryGarmentColor: "#b84e44",
      apronOrVestColor: "#9c483e",
      trousersOrKiltColor: "#5b534e",
      footwearColor: "#4a362c",
      headwear: "venetian_berretta",
      headwearColor: "#b8483f",
      hairColor: "#362722",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "Linen camicia, crimson woollen waistcoat, soft berretta cap and knee breeches beside the Arsenal slips.",
    },
    porter: {
      id: "venice-arsenalotto",
      worldId: "venice",
      role: "porter",
      label: "Arsenalotto Basin & Cordage Porter",
      skinColor: "#d29b7a",
      tunicColor: "#dfd5be",
      secondaryGarmentColor: "#3c6f82",
      apronOrVestColor: "#755644",
      trousersOrKiltColor: "#5d5650",
      footwearColor: "#4a362c",
      headwear: "venetian_berretta",
      headwearColor: "#3c586e",
      hairColor: "#32241f",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "Rolled-sleeve linen shirt, leatherjerkin vest and lagoon wool cap for timber and hemp haulage.",
    },
    clerk: {
      id: "venice-scrivano",
      worldId: "venice",
      role: "clerk",
      label: "Arsenale Basin Scrivano",
      skinColor: "#deb092",
      tunicColor: "#323c4e",
      secondaryGarmentColor: "#ebecdc",
      apronOrVestColor: "#8c3c36",
      trousersOrKiltColor: "#2d313a",
      footwearColor: "#362822",
      headwear: "venetian_berretta",
      headwearColor: "#262830",
      hairColor: "#32241f",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "Dark wool Venetian doublet and black berretta at the 1460 Porta da Terra tally table.",
    },
  },
  hanse: {
    worker: {
      id: "hanse-salter",
      worldId: "hanse",
      role: "worker",
      label: "Lübeck Herring Salter & Cooper",
      skinColor: "#e0b193",
      tunicColor: "#7b8868",
      secondaryGarmentColor: "#e4dbc6",
      apronOrVestColor: "#cbbd9d",
      trousersOrKiltColor: "#5c544e",
      footwearColor: "#49352b",
      headwear: "hanse_chaperon_hood",
      headwearColor: "#8a483f",
      hairColor: "#5c4332",
      garmentCut: "work_jacket",
      historicalSourceNote:
        "14th-century keyhole-neck woollen cote, linen salt apron and draped chaperon hood.",
    },
    porter: {
      id: "hanse-quay-porter",
      worldId: "hanse",
      role: "porter",
      label: "Kontor Trave Quay Porter",
      skinColor: "#dba98a",
      tunicColor: "#8e6d52",
      secondaryGarmentColor: "#dfd4be",
      apronOrVestColor: "#634c3c",
      trousersOrKiltColor: "#524c48",
      footwearColor: "#463329",
      headwear: "hanse_chaperon_hood",
      headwearColor: "#3d5866",
      hairColor: "#523b2c",
      garmentCut: "work_jacket",
      historicalSourceNote:
        "Boiled-wool tunic, leather belt and Baltic hood for rolling salted herring casks.",
    },
    clerk: {
      id: "hanse-kontor-factor",
      worldId: "hanse",
      role: "clerk",
      label: "Hanseatic Kontor Merchant Clerk",
      skinColor: "#e3b699",
      tunicColor: "#354b63",
      secondaryGarmentColor: "#ebecdc",
      apronOrVestColor: "#9c463e",
      trousersOrKiltColor: "#3d3a3e",
      footwearColor: "#3a2b24",
      headwear: "hanse_chaperon_hood",
      headwearColor: "#9c463e",
      hairColor: "#4a3527",
      garmentCut: "work_jacket",
      historicalSourceNote:
        "Madder-and-woad woollen surcote for Baltic cloth and salt tallying.",
    },
  },
  voc: {
    worker: {
      id: "voc-cooper",
      worldId: "voc",
      role: "worker",
      label: "Amsterdam Cooper & Spice Grader",
      skinColor: "#e0b092",
      tunicColor: "#e6dec9",
      secondaryGarmentColor: "#785846",
      apronOrVestColor: "#684a3b",
      trousersOrKiltColor: "#4e5258",
      footwearColor: "#3e2e26",
      headwear: "dutch_wool_cap",
      headwearColor: "#3d3b40",
      hairColor: "#563e2e",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "17th-century linen shirt, leather cooper's waistcoat, wide knee breeches and knitted wool cap (Vasa / V&A comparative dress).",
    },
    porter: {
      id: "voc-quay-porter",
      worldId: "voc",
      role: "porter",
      label: "Harbour Spice-Sack & Barrel Carrier",
      skinColor: "#daaa8b",
      tunicColor: "#d9ceb4",
      secondaryGarmentColor: "#48616e",
      apronOrVestColor: "#85684e",
      trousersOrKiltColor: "#56534e",
      footwearColor: "#3e2e26",
      headwear: "dutch_wool_cap",
      headwearColor: "#5e463d",
      hairColor: "#4c3628",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "Short wool harbour jacket, below-knee breeches, stockings and leather shoes.",
    },
    clerk: {
      id: "voc-boekhouder",
      worldId: "voc",
      role: "clerk",
      label: "Warehouse Boekhouder (Ledger Clerk)",
      skinColor: "#e4b79b",
      tunicColor: "#2d333d",
      secondaryGarmentColor: "#f0eee4",
      apronOrVestColor: "#3c424d",
      trousersOrKiltColor: "#292c34",
      footwearColor: "#2a2220",
      headwear: "dutch_wool_cap",
      headwearColor: "#232228",
      hairColor: "#463225",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "Sober charcoal Dutch wool coat with white linen collar at the spice consolidation scales.",
    },
  },
  eic: {
    worker: {
      id: "eic-chest-carpenter",
      worldId: "eic",
      role: "worker",
      label: "London Tea-Chest Carpenter & Weigher",
      skinColor: "#dfa98b",
      tunicColor: "#ebe5d3",
      secondaryGarmentColor: "#635852",
      apronOrVestColor: "#5d524c",
      trousersOrKiltColor: "#b8ae96",
      footwearColor: "#3b2c25",
      headwear: "georgian_cloth_cap",
      headwearColor: "#4e4744",
      hairColor: "#4b3528",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "c. 1770 Georgian linen shirt, plain wool waistcoat, knee breeches, stockings and flat working cap (Met 1770s silhouette adapted to plain dockside fabrics).",
    },
    porter: {
      id: "eic-quay-porter",
      worldId: "eic",
      role: "porter",
      label: "Thames Tea-Quay Handcart Porter",
      skinColor: "#d8a284",
      tunicColor: "#dfd6bf",
      secondaryGarmentColor: "#785546",
      apronOrVestColor: "#785546",
      trousersOrKiltColor: "#9e947d",
      footwearColor: "#3b2c25",
      headwear: "georgian_cloth_cap",
      headwearColor: "#5a4339",
      hairColor: "#3f2d22",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "Russet wool waistcoat, durable canvas breeches and buckled shoes for riverside chest haulage.",
    },
    clerk: {
      id: "eic-auction-clerk",
      worldId: "eic",
      role: "clerk",
      label: "East India Auction Lot & Sample Clerk",
      skinColor: "#e4b598",
      tunicColor: "#2b4360",
      secondaryGarmentColor: "#ebecdc",
      apronOrVestColor: "#dfd7c2",
      trousersOrKiltColor: "#cfc6ae",
      footwearColor: "#2e2420",
      headwear: "georgian_clerk_tricorne",
      headwearColor: "#28272e",
      hairColor: "#5a4638",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "Georgian navy wool skirted coat over cream waistcoat and breeches for chalking auction lots.",
    },
  },
  mint: {
    worker: {
      id: "mint-coiner",
      worldId: "mint",
      role: "worker",
      label: "Tower Hill Melter, Roller & Press Coiner",
      skinColor: "#dfb092",
      tunicColor: "#e6dfd0",
      secondaryGarmentColor: "#495360",
      apronOrVestColor: "#7a5843",
      trousersOrKiltColor: "#4e4c4a",
      footwearColor: "#362924",
      headwear: "victorian_peaked_cap",
      headwearColor: "#42464d",
      hairColor: "#463327",
      garmentCut: "work_jacket",
      historicalSourceNote:
        "c. 1810 Regency bullion-furnace leather apron over linen sleeves, trousers and cloth cap.",
    },
    porter: {
      id: "mint-bullion-porter",
      worldId: "mint",
      role: "porter",
      label: "Mint Transfer-Lane Bullion Porter",
      skinColor: "#d9a88a",
      tunicColor: "#465466",
      secondaryGarmentColor: "#e4decb",
      apronOrVestColor: "#5f5854",
      trousersOrKiltColor: "#454448",
      footwearColor: "#332722",
      headwear: "victorian_peaked_cap",
      headwearColor: "#363c46",
      hairColor: "#3c2b21",
      garmentCut: "work_jacket",
      historicalSourceNote:
        "Stout navy wool jacket and dark trousers for controlled bullion and coin-blank transfers.",
    },
    clerk: {
      id: "mint-assay-officer",
      worldId: "mint",
      role: "clerk",
      label: "Assay & Striking Release Inspector",
      skinColor: "#e4b79b",
      tunicColor: "#2b3d54",
      secondaryGarmentColor: "#f0eee2",
      apronOrVestColor: "#c8b57e",
      trousersOrKiltColor: "#3a393e",
      footwearColor: "#2b2320",
      headwear: "georgian_clerk_tricorne",
      headwearColor: "#26252b",
      hairColor: "#4e3b2e",
      garmentCut: "breeches_vest",
      historicalSourceNote:
        "Regency assay coat and buff waistcoat inspecting struck coin batches.",
    },
  },
  woolwich: {
    worker: {
      id: "woolwich-founder",
      worldId: "woolwich",
      role: "worker",
      label: "Royal Arsenal Brass Founder & Machinist",
      skinColor: "#deb092",
      tunicColor: "#3e4b5c",
      secondaryGarmentColor: "#d9d2c2",
      apronOrVestColor: "#6d4c3b",
      trousersOrKiltColor: "#444246",
      footwearColor: "#322621",
      headwear: "victorian_peaked_cap",
      headwearColor: "#3a393e",
      hairColor: "#423025",
      garmentCut: "work_jacket",
      historicalSourceNote:
        "c. 1850 plain fustian/wool jacket, split foundry apron, dark trousers, leather boots and cloth cap (zero modern denim).",
    },
    porter: {
      id: "woolwich-yard-hand",
      worldId: "woolwich",
      role: "porter",
      label: "Grand Store & Quay Ordnance Carter",
      skinColor: "#d7a688",
      tunicColor: "#58534e",
      secondaryGarmentColor: "#ded7c5",
      apronOrVestColor: null,
      trousersOrKiltColor: "#3f3e42",
      footwearColor: "#322621",
      headwear: "victorian_peaked_cap",
      headwearColor: "#4a4643",
      hairColor: "#3b2a20",
      garmentCut: "work_jacket",
      historicalSourceNote:
        "Mid-nineteenth-century wool work coat and peaked cap along the Thames receiving quay.",
    },
    clerk: {
      id: "woolwich-proof-inspector",
      worldId: "woolwich",
      role: "clerk",
      label: "Proof & Stores Release Examiner",
      skinColor: "#e3b69a",
      tunicColor: "#28394f",
      secondaryGarmentColor: "#ebecdc",
      apronOrVestColor: "#595450",
      trousersOrKiltColor: "#32333a",
      footwearColor: "#28211f",
      headwear: "victorian_peaked_cap",
      headwearColor: "#263244",
      hairColor: "#48362a",
      garmentCut: "work_jacket",
      historicalSourceNote:
        "Dark woollen inspector's coat with brass-buttoned vest in the proof yard.",
    },
  },
  toyota: {
    worker: {
      id: "toyota-line-associate",
      worldId: "toyota",
      role: "worker",
      label: "Kamigo Press, Engine & Final Assembly Associate",
      skinColor: "#ddb08f",
      tunicColor: "#3b5978",
      secondaryGarmentColor: "#e8eae2",
      apronOrVestColor: null,
      trousersOrKiltColor: "#344e69",
      footwearColor: "#2c2b2f",
      headwear: "japanese_tps_work_cap",
      headwearColor: "#3b5978",
      hairColor: "#201c1e",
      garmentCut: "tps_jumpsuit",
      historicalSourceNote:
        "1960s postwar Japanese slate-navy cotton work jacket (sagyougi), matching trousers and soft visored shop cap.",
    },
    porter: {
      id: "toyota-kanban-runner",
      worldId: "toyota",
      role: "porter",
      label: "Kanban Parts-Trolley Conveyance Runner",
      skinColor: "#d9ab8a",
      tunicColor: "#456882",
      secondaryGarmentColor: "#ebecdc",
      apronOrVestColor: "#c8d4cb",
      trousersOrKiltColor: "#365068",
      footwearColor: "#2c2b2f",
      headwear: "japanese_tps_work_cap",
      headwearColor: "#456882",
      hairColor: "#201c1e",
      garmentCut: "tps_jumpsuit",
      historicalSourceNote:
        "Shop-floor transfer associate replenishing set-quantity Kanban bins between cells.",
    },
    clerk: {
      id: "toyota-line-leader",
      worldId: "toyota",
      role: "clerk",
      label: "Production Cell & Kanban Line Leader (Hancho)",
      skinColor: "#e0b494",
      tunicColor: "#537388",
      secondaryGarmentColor: "#f2f2ea",
      apronOrVestColor: "#e3c054",
      trousersOrKiltColor: "#384e63",
      footwearColor: "#29282c",
      headwear: "japanese_tps_work_cap",
      headwearColor: "#537388",
      hairColor: "#201c1e",
      garmentCut: "tps_jumpsuit",
      historicalSourceNote:
        "1965 shop-floor supervisor jacket with yellow safety armband monitoring pull buffers.",
    },
  },
};

export interface CargoPropSpec {
  kind: CargoPropKind;
  label: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  carryMode: "twoHandCradle" | "sledgeTow" | "trolleyPush";
  approxDims: [number, number, number];
}

export function resolveCargoPropSpec(
  scenarioOrWorldId: Scenario | FactoryWorldId | string,
  itemKey: string
): CargoPropSpec {
  const worldId =
    typeof scenarioOrWorldId === "string"
      ? scenarioOrWorldId
      : settingId(scenarioOrWorldId);

  if (worldId === "giza" && itemKey === "bread") {
    return {
      kind: "bedja_bread_moulds",
      label: "Heated Conical Bedja Bread Moulds & Emmer Loaves",
      primaryColor: "#bd6d46",
      secondaryColor: "#cfa05c",
      accentColor: "#d9c59a",
      carryMode: "twoHandCradle",
      approxDims: [0.44, 0.28, 0.34],
    };
  }
  if (worldId === "giza" && ["stone", "block", "placed"].includes(itemKey)) {
    return {
      kind: "limestone_sledge_block",
      label:
        itemKey === "stone"
          ? "Rough Quarry Limestone on Timber Sledge"
          : "Dressed Tura Limestone Block on Hauling Sledge",
      primaryColor: itemKey === "stone" ? "#dfd3b6" : "#f0e8d2",
      secondaryColor: "#8b6644",
      accentColor: "#c4ab7c",
      carryMode: "sledgeTow",
      approxDims: [0.64, 0.48, 0.86],
    };
  }
  if (worldId === "qin" && ["formed", "fired", "warrior"].includes(itemKey)) {
    const painted = itemKey === "warrior";
    return {
      kind: painted
        ? "terracotta_warrior_polychrome"
        : "terracotta_warrior_torso",
      label: painted
        ? "Lacquered & Polychrome Qin Terracotta Warrior Torso"
        : itemKey === "fired"
          ? "Kiln-Fired Terracotta Warrior Clay Torso"
          : "Wet-Formed Clay Warrior Torso",
      primaryColor: painted
        ? "#b84e42"
        : itemKey === "fired"
          ? "#b57656"
          : "#a89278",
      secondaryColor: painted ? "#357868" : "#786252",
      accentColor: painted ? "#3c5884" : "#c8b496",
      carryMode: "twoHandCradle",
      approxDims: [0.38, 0.52, 0.28],
    };
  }
  if (
    (worldId === "silk" && ["cloth", "thread", "caravan"].includes(itemKey)) ||
    (worldId === "hanse" && itemKey === "cloth")
  ) {
    return {
      kind: "silk_bolts",
      label:
        itemKey === "caravan"
          ? "Provisioned Silk & Spice Caravan Bale"
          : "Rolled Woven Silk Bolts",
      primaryColor: "#b44e4a",
      secondaryColor: "#2e7c8f",
      accentColor: "#e3c054",
      carryMode: "twoHandCradle",
      approxDims: [0.46, 0.26, 0.34],
    };
  }
  if (worldId === "eic" && ["tea", "chest", "cargo"].includes(itemKey)) {
    return {
      kind: "tea_chest",
      label: "Lead-Lined East India Auction Tea Chest",
      primaryColor: "#a88254",
      secondaryColor: "#4f6d54",
      accentColor: "#4b4e54",
      carryMode: "twoHandCradle",
      approxDims: [0.44, 0.36, 0.38],
    };
  }
  if (
    (worldId === "voc" && ["pepper", "dry", "barrel", "cargo"].includes(itemKey)) ||
    (worldId === "hanse" && ["fish", "cured", "cargo"].includes(itemKey))
  ) {
    return {
      kind: "nutmeg_spice_barrel",
      label:
        worldId === "voc"
          ? "Coopered VOC Nutmeg & Pepper Spice Barrel"
          : "Salted Baltic Herring Barrel",
      primaryColor: "#946c47",
      secondaryColor: "#484950",
      accentColor: worldId === "voc" ? "#7a5b3e" : "#7d9699",
      carryMode: "twoHandCradle",
      approxDims: [0.38, 0.46, 0.38],
    };
  }
  if (worldId === "mint" && ["metal", "ingot", "blank", "coin"].includes(itemKey)) {
    return {
      kind: "copper_coin_strips",
      label:
        itemKey === "coin"
          ? "Inspected Struck Coin Batch Tray"
          : itemKey === "blank"
            ? "Punched Copper & Bullion Coin Blanks"
            : "Rolled Copper & Bullion Minting Strips",
      primaryColor: itemKey === "coin" ? "#d9b65c" : "#b87a52",
      secondaryColor: "#635548",
      accentColor: "#e8cf7e",
      carryMode: "twoHandCradle",
      approxDims: [0.42, 0.2, 0.32],
    };
  }
  if (worldId === "venice" && ["hemp", "rig", "hull", "ship", "iron"].includes(itemKey)) {
    return {
      kind: "galley_cordage",
      label:
        itemKey === "hull" || itemKey === "ship"
          ? "Framed Venetian Galley Rib & Lateen Kit"
          : "Coiled Venetian Arsenal Hemp Cordage & Blocks",
      primaryColor: "#bfa978",
      secondaryColor: "#8b6343",
      accentColor: "#b8483e",
      carryMode: "twoHandCradle",
      approxDims: [0.44, 0.3, 0.4],
    };
  }
  if (worldId === "toyota") {
    if (itemKey === "body" || itemKey === "car") {
      return {
        kind: "stamped_car_body",
        label:
          itemKey === "car"
            ? "Completed 1965 Compact Sedan"
            : "Stamped Steel Vehicle Body Shell",
        primaryColor: itemKey === "car" ? "#5d8696" : "#889ca8",
        secondaryColor: "#ebecdc",
        accentColor: "#353940",
        carryMode: "trolleyPush",
        approxDims: [0.76, 0.42, 1.18],
      };
    }
    return {
      kind: "kanban_parts_bin",
      label: "Kanban Set-Quantity Parts Tote & Card",
      primaryColor: "#486b80",
      secondaryColor: "#ebecdc",
      accentColor: "#c65046",
      carryMode: "twoHandCradle",
      approxDims: [0.42, 0.26, 0.32],
    };
  }
  if (worldId === "woolwich" && ["iron", "cast", "machined", "ordnance"].includes(itemKey)) {
    return {
      kind: "ordnance_casting",
      label: "Cast & Machined Arsenal Ordnance Blank",
      primaryColor: "#68787d",
      secondaryColor: "#8b6949",
      accentColor: "#b89658",
      carryMode: "twoHandCradle",
      approxDims: [0.4, 0.28, 0.5],
    };
  }
  if (["water", "beer", "lacquer", "pigment"].includes(itemKey)) {
    return {
      kind: "ceramic_amphora_jar",
      label: "Terracotta Provision & Workshop Jar",
      primaryColor: "#b86b4b",
      secondaryColor: "#5e90a3",
      accentColor: "#dfd2b7",
      carryMode: "twoHandCradle",
      approxDims: [0.32, 0.42, 0.32],
    };
  }
  if (["timber", "fuel"].includes(itemKey)) {
    return {
      kind: "timber_fuel_bundle",
      label: "Cord-Bound Timber & Kiln Fuel Bundle",
      primaryColor: "#886444",
      secondaryColor: "#ae895b",
      accentColor: "#c4ad7d",
      carryMode: "twoHandCradle",
      approxDims: [0.46, 0.28, 0.36],
    };
  }
  return {
    kind: "woven_grain_sacks",
    label: "Woven Tribute Grain & Provision Sacks",
    primaryColor: "#cdb37e",
    secondaryColor: "#a88b5a",
    accentColor: "#9c4e42",
    carryMode: "twoHandCradle",
    approxDims: [0.42, 0.32, 0.34],
  };
}

// ============================================================================
// 4. PERIOD-ACCURATE SURROUNDING HERDS & LAND/WATER PROCESSIONS (ALL 11 WORLDS)
// ============================================================================

export type HistoricalCritterSpecies =
  | "donkey"
  | "cattle"
  | "ox"
  | "water_buffalo"
  | "bactrian_camel"
  | "horse"
  | "dray_horse"
  | "goat"
  | "sheep"
  | "pig"
  | "goose"
  | "duck"
  | "chicken"
  | "dog";

export type HistoricalVesselOrVehicleKind =
  | "khufu_bipod_nile_boat"
  | "giza_wooden_sledge"
  | "silk_bactrian_caravan"
  | "ming_caoyun_grain_barge"
  | "qin_wei_timber_barge"
  | "hanseatic_baltic_cog"
  | "venetian_lateen_galley"
  | "dutch_voc_east_indiaman"
  | "georgian_eic_indiaman"
  | "woolwich_thames_lighter"
  | "wooden_dray_cart"
  | "toyota_kanban_trolley_train"
  | "postwar_1965_sedan";

export interface WorldHerdClusterSpec {
  species: HistoricalCritterSpecies;
  label: string;
  center: [number, number];
  count: number;
  spread: number;
  walkers: number;
  coatColors: readonly string[];
}

export interface WorldProcessionRouteSpec {
  id: string;
  label: string;
  domain: "land" | "water";
  vehicleOrVessel: HistoricalVesselOrVehicleKind;
  loop: [number, number][];
  speed: number;
  phase: number;
  escortWorkers: number;
  cargoProp?: CargoPropKind;
}

export interface WorldEcologyAndProcessionsSpec {
  worldId: FactoryWorldId;
  herds: WorldHerdClusterSpec[];
  processions: WorldProcessionRouteSpec[];
  historicalNotes: string;
}

const makeParallelReturnLoop = (
  outward: [number, number][],
  gap: number
): [number, number][] => {
  const back = outward.map(([x, z], i) => {
    const [nx, nz] = outward[Math.min(outward.length - 1, i + 1)];
    const [px, pz] = outward[Math.max(0, i - 1)];
    const dx = nx - px;
    const dz = nz - pz;
    const len = Math.hypot(dx, dz) || 1;
    return [x - (dz / len) * gap, z + (dx / len) * gap] as [number, number];
  });
  return [...outward, ...back.reverse()];
};

export const WORLD_HERDS_AND_PROCESSIONS: Record<
  FactoryWorldId,
  WorldEcologyAndProcessionsSpec
> = {
  giza: {
    worldId: "giza",
    herds: [
      {
        species: "donkey",
        label: "Old Kingdom Pack Donkeys",
        center: [66, 92],
        count: 4,
        spread: 7,
        walkers: 2,
        coatColors: ["#9a8d80", "#8b7e72", "#aba093"],
      },
      {
        species: "cattle",
        label: "Long-Horned Nile Provision Cattle",
        center: [88, 198],
        count: 6,
        spread: 9,
        walkers: 2,
        coatColors: ["#b57c52", "#dfd4be", "#8d5b3e"],
      },
      {
        species: "goat",
        label: "Settlement Provision Goats",
        center: [-20, 170],
        count: 6,
        spread: 7,
        walkers: 2,
        coatColors: ["#8c6d53", "#cab89d", "#5b4a3f"],
      },
      {
        species: "sheep",
        label: "Fourth Dynasty Hair Sheep",
        center: [34, 174],
        count: 6,
        spread: 7,
        walkers: 1,
        coatColors: ["#dccab0", "#bfa482"],
      },
      {
        species: "goose",
        label: "Nile Floodplain Geese",
        center: [112, 40],
        count: 5,
        spread: 4,
        walkers: 2,
        coatColors: ["#eae4d3", "#a89f91"],
      },
    ],
    processions: [
      {
        id: "giza-quarry-sledge-team-a",
        label: "Quarry-to-Pyramid Limestone Sledge Hauling Team",
        domain: "land",
        vehicleOrVessel: "giza_wooden_sledge",
        loop: makeParallelReturnLoop(
          [
            [-45, -46],
            [-44, -60],
            [-42, -72],
            [-41, -84],
          ],
          3.4
        ),
        speed: 1.05,
        phase: 0,
        escortWorkers: 8,
        cargoProp: "limestone_sledge_block",
      },
      {
        id: "giza-tura-sledge-team-b",
        label: "Tura Casing-Stone Sledge Hauling Team",
        domain: "land",
        vehicleOrVessel: "giza_wooden_sledge",
        loop: makeParallelReturnLoop(
          [
            [-14, -30],
            [-24, -42],
            [-30, -56],
            [-33, -70],
            [-34, -84],
          ],
          3.4
        ),
        speed: 1.05,
        phase: 15,
        escortWorkers: 8,
        cargoProp: "limestone_sledge_block",
      },
      {
        id: "giza-nile-bipod-boats",
        label: "Merer-Style Tura Limestone Bipod-Mast Nile Boats",
        domain: "water",
        vehicleOrVessel: "khufu_bipod_nile_boat",
        loop: makeParallelReturnLoop(
          [
            [146, -155],
            [144, -85],
            [148, -10],
            [150, 68],
          ],
          14
        ),
        speed: 1.8,
        phase: 4,
        escortWorkers: 2,
        cargoProp: "limestone_sledge_block",
      },
    ],
    historicalNotes:
      "Old Kingdom Giza uses sledges, pack donkeys, long-horned cattle, sheep, goats and Nile geese; wheeled carts, horses and chickens are excluded as post-Old-Kingdom anachronisms.",
  },
  silk: {
    worldId: "silk",
    herds: [
      {
        species: "bactrian_camel",
        label: "Resting Oasis Bactrian Camels",
        center: [-74, 18],
        count: 4,
        spread: 5,
        walkers: 1,
        coatColors: ["#b58354", "#9e6e44", "#c89968"],
      },
      {
        species: "sheep",
        label: "Zarafshan Fat-Tailed Sheep",
        center: [100, 76],
        count: 8,
        spread: 9,
        walkers: 2,
        coatColors: ["#dfd3bc", "#b89f7e", "#7a6654"],
      },
      {
        species: "goat",
        label: "Steppe Goats",
        center: [80, 60],
        count: 6,
        spread: 8,
        walkers: 2,
        coatColors: ["#685648", "#bfa88a"],
      },
      {
        species: "horse",
        label: "Ferghana / Steppe Mounts",
        center: [48, -96],
        count: 3,
        spread: 6,
        walkers: 1,
        coatColors: ["#8e5b3e", "#c49a6c", "#4e3c34"],
      },
    ],
    processions: [
      {
        id: "silk-steppe-camel-caravan",
        label: "Bukhara–Samarkand 5-Camel Relay Caravan",
        domain: "land",
        vehicleOrVessel: "silk_bactrian_caravan",
        loop: makeParallelReturnLoop(
          [
            [205, -78],
            [148, -92],
            [88, -104],
            [40, -114],
            [14, -120],
          ],
          5.2
        ),
        speed: 1.25,
        phase: 0,
        escortWorkers: 3,
        cargoProp: "silk_bolts",
      },
    ],
    historicalNotes:
      "Two-humped Central Asian Bactrian camels carry woven silk and spice panniers into the Rabati Malik portal precinct.",
  },
  qin: {
    worldId: "qin",
    herds: [
      {
        species: "ox",
        label: "Lishan Draft Oxen",
        center: [150, 66],
        count: 4,
        spread: 7,
        walkers: 1,
        coatColors: ["#7d5942", "#9c7354"],
      },
      {
        species: "pig",
        label: "Qin Courtyard Pigs",
        center: [-78, 60],
        count: 4,
        spread: 4,
        walkers: 1,
        coatColors: ["#6e5c54", "#8a7368"],
      },
      {
        species: "chicken",
        label: "Village Poultry",
        center: [90, 30],
        count: 6,
        spread: 5,
        walkers: 2,
        coatColors: ["#b5673e", "#d4a468", "#ece2cc"],
      },
      {
        species: "duck",
        label: "Stream Ducks & Geese",
        center: [-144, 24],
        count: 6,
        spread: 5,
        walkers: 2,
        coatColors: ["#8e7b66", "#eae2cf"],
      },
    ],
    processions: [
      {
        id: "qin-wei-timber-barges",
        label: "Unrigged Wei River Timber & Clay Barges",
        domain: "water",
        vehicleOrVessel: "qin_wei_timber_barge",
        loop: makeParallelReturnLoop(
          [
            [-140, -226],
            [-30, -226],
            [80, -226],
            [190, -226],
          ],
          6
        ),
        speed: 1.45,
        phase: 2,
        escortWorkers: 2,
        cargoProp: "timber_fuel_bundle",
      },
      {
        id: "qin-kiln-ox-cart",
        label: "Lishan Fuel & Warrior Haulage Cart",
        domain: "land",
        vehicleOrVessel: "wooden_dray_cart",
        loop: makeParallelReturnLoop(
          [
            [74, 52],
            [74, 8],
            [74, -36],
            [98, -78],
          ],
          3.6
        ),
        speed: 1.1,
        phase: 8,
        escortWorkers: 2,
        cargoProp: "terracotta_warrior_torso",
      },
    ],
    historicalNotes:
      "Unrigged river barges ply the northern Wei waterway while draft oxen and handcarts serve the rammed-earth craft courts.",
  },
  canal: {
    worldId: "canal",
    herds: [
      {
        species: "water_buffalo",
        label: "Canal-Plain Paddy Water Buffalo",
        center: [152, 48],
        count: 4,
        spread: 8,
        walkers: 1,
        coatColors: ["#5a585c", "#6c686b"],
      },
      {
        species: "duck",
        label: "Canal Bank Ducks",
        center: [-64, 34],
        count: 7,
        spread: 5,
        walkers: 3,
        coatColors: ["#eae3d0", "#8e7b64"],
      },
      {
        species: "goose",
        label: "Granary Watch Geese",
        center: [-62, -24],
        count: 5,
        spread: 4,
        walkers: 2,
        coatColors: ["#f0ead8", "#b8ae9e"],
      },
    ],
    processions: [
      {
        id: "canal-caoyun-barge-convoy",
        label: "Ming Caoyun Imperial Tribute Grain Barges",
        domain: "water",
        vehicleOrVessel: "ming_caoyun_grain_barge",
        loop: makeParallelReturnLoop(
          [
            [-108, -135],
            [-108, -45],
            [-108, 45],
            [-108, 125],
          ],
          16
        ),
        speed: 1.65,
        phase: 0,
        escortWorkers: 2,
        cargoProp: "woven_grain_sacks",
      },
      {
        id: "canal-wen-feeder-barge",
        label: "Nanwang Wen Feeder Lighters",
        domain: "water",
        vehicleOrVessel: "ming_caoyun_grain_barge",
        loop: makeParallelReturnLoop(
          [
            [-92, -178],
            [-32, -178],
            [28, -178],
          ],
          4.5
        ),
        speed: 1.3,
        phase: 11,
        escortWorkers: 1,
        cargoProp: "woven_grain_sacks",
      },
    ],
    historicalNotes:
      "Flat-bottomed wooden Caoyun barges carry tribute grain along the main canal and Wen feeder channel to the drying floors.",
  },
  hanse: {
    worldId: "hanse",
    herds: [
      {
        species: "dray_horse",
        label: "Kontor Merchant Dray Horses",
        center: [76, 44],
        count: 3,
        spread: 6,
        walkers: 1,
        coatColors: ["#6e4b38", "#8e6649", "#463730"],
      },
      {
        species: "pig",
        label: "Town Rear-Court Pigs",
        center: [92, 96],
        count: 4,
        spread: 5,
        walkers: 1,
        coatColors: ["#bf9684", "#7e685c"],
      },
      {
        species: "goose",
        label: "Trave Quay Geese",
        center: [-64, 58],
        count: 5,
        spread: 4,
        walkers: 2,
        coatColors: ["#ece6d6", "#9f998e"],
      },
    ],
    processions: [
      {
        id: "hanse-baltic-cogs",
        label: "Clinker-Built Square-Rigged Baltic Hanseatic Cogs",
        domain: "water",
        vehicleOrVessel: "hanseatic_baltic_cog",
        loop: makeParallelReturnLoop(
          [
            [-110, -130],
            [-110, -35],
            [-110, 55],
            [-110, 128],
          ],
          18
        ),
        speed: 1.55,
        phase: 0,
        escortWorkers: 2,
        cargoProp: "nutmeg_spice_barrel",
      },
      {
        id: "hanse-alley-barrel-cart",
        label: "Lübeck Salt & Herring Dray",
        domain: "land",
        vehicleOrVessel: "wooden_dray_cart",
        loop: makeParallelReturnLoop(
          [
            [100, -120],
            [100, -30],
            [100, 60],
            [100, 120],
          ],
          2.2
        ),
        speed: 1.2,
        phase: 9,
        escortWorkers: 2,
        cargoProp: "nutmeg_spice_barrel",
      },
    ],
    historicalNotes:
      "Single-masted clinker-built Baltic cogs bring herring and cloth while Lüneburg salt casks move through Brick Gothic alleys.",
  },
  venice: {
    worldId: "venice",
    herds: [
      {
        species: "goose",
        label: "Lagoon Quay Waterfowl",
        center: [-62, 42],
        count: 5,
        spread: 4,
        walkers: 2,
        coatColors: ["#efeadc", "#9da4a6"],
      },
      {
        species: "dog",
        label: "Castello Watchdogs",
        center: [160, -20],
        count: 2,
        spread: 12,
        walkers: 1,
        coatColors: ["#9c7352", "#52443c"],
      },
    ],
    processions: [
      {
        id: "venice-lagoon-galley-patrol",
        label: "Outfitted Lateen-Rigged Venetian Galleys",
        domain: "water",
        vehicleOrVessel: "venetian_lateen_galley",
        loop: makeParallelReturnLoop(
          [
            [-112, -135],
            [-112, -45],
            [-112, 45],
            [-112, 125],
          ],
          18
        ),
        speed: 1.9,
        phase: 0,
        escortWorkers: 3,
        cargoProp: "galley_cordage",
      },
      {
        id: "venice-basin-outfitting-galley",
        label: "Darsena Basin Outfitting Hull",
        domain: "water",
        vehicleOrVessel: "venetian_lateen_galley",
        loop: makeParallelReturnLoop(
          [
            [-12, -139],
            [14, -139],
          ],
          8
        ),
        speed: 0.65,
        phase: 5,
        escortWorkers: 2,
        cargoProp: "galley_cordage",
      },
    ],
    historicalNotes:
      "Slender Venetian galleys carry inclined lateen antennas, rowing outriggers and crimson stern shades rather than northern square sails.",
  },
  voc: {
    worldId: "voc",
    herds: [
      {
        species: "cattle",
        label: "Dutch Polder Dairy Cows",
        center: [12, 118],
        count: 4,
        spread: 8,
        walkers: 1,
        coatColors: ["#ece8dc", "#353338", "#9c6b49"],
      },
      {
        species: "dray_horse",
        label: "Amsterdam Quay Dray Horses",
        center: [74, -22],
        count: 3,
        spread: 6,
        walkers: 1,
        coatColors: ["#6b4835", "#483830"],
      },
      {
        species: "duck",
        label: "Grachten Canal Ducks",
        center: [114, -10],
        count: 5,
        spread: 4,
        walkers: 2,
        coatColors: ["#486b5e", "#dfd5be"],
      },
    ],
    processions: [
      {
        id: "voc-harbour-indiamen",
        label: "VOC Spiegelretourschip Spice Ships",
        domain: "water",
        vehicleOrVessel: "dutch_voc_east_indiaman",
        loop: makeParallelReturnLoop(
          [
            [-110, -130],
            [-110, -30],
            [-110, 65],
          ],
          18
        ),
        speed: 1.4,
        phase: 0,
        escortWorkers: 2,
        cargoProp: "nutmeg_spice_barrel",
      },
      {
        id: "voc-grachten-spice-cart",
        label: "Canal-Side Cooperage Cart",
        domain: "land",
        vehicleOrVessel: "wooden_dray_cart",
        loop: makeParallelReturnLoop(
          [
            [103, -95],
            [103, -20],
            [103, 35],
          ],
          1.8
        ),
        speed: 1.15,
        phase: 6,
        escortWorkers: 2,
        cargoProp: "nutmeg_spice_barrel",
      },
    ],
    historicalNotes:
      "Three-masted Dutch East Indiamen unload imported spice sacks while canal bridges and coopered barrels link the 1650 district.",
  },
  eic: {
    worldId: "eic",
    herds: [
      {
        species: "dray_horse",
        label: "Thames Wharf Dray Horses",
        center: [-40, -42],
        count: 3,
        spread: 6,
        walkers: 1,
        coatColors: ["#6d4936", "#8c6346", "#3f322c"],
      },
      {
        species: "cattle",
        label: "Outskirt Pasture Cattle",
        center: [0, 128],
        count: 3,
        spread: 8,
        walkers: 1,
        coatColors: ["#a86d48", "#e6dec8"],
      },
      {
        species: "chicken",
        label: "Market-Garden Hens",
        center: [-30, 104],
        count: 6,
        spread: 5,
        walkers: 2,
        coatColors: ["#b56840", "#ebe2cc"],
      },
      {
        species: "dog",
        label: "Wharf Terriers",
        center: [12, -38],
        count: 2,
        spread: 14,
        walkers: 1,
        coatColors: ["#9e7856", "#4e4038"],
      },
    ],
    processions: [
      {
        id: "eic-thames-indiamen",
        label: "Three-Masted East Indiamen on the Pool of London",
        domain: "water",
        vehicleOrVessel: "georgian_eic_indiaman",
        loop: makeParallelReturnLoop(
          [
            [-110, -130],
            [-110, -30],
            [-110, 65],
          ],
          18
        ),
        speed: 1.45,
        phase: 0,
        escortWorkers: 2,
        cargoProp: "tea_chest",
      },
      {
        id: "eic-auction-chest-wagon",
        label: "East India House Auction Tea-Chest Dray",
        domain: "land",
        vehicleOrVessel: "wooden_dray_cart",
        loop: makeParallelReturnLoop(
          [
            [100, -120],
            [100, -25],
            [100, 75],
          ],
          2.2
        ),
        speed: 1.25,
        phase: 5,
        escortWorkers: 2,
        cargoProp: "tea_chest",
      },
    ],
    historicalNotes:
      "Square-rigged East Indiamen berth along the Thames quay while handcarts and dray wagons ferry weighed tea chests inland.",
  },
  mint: {
    worldId: "mint",
    herds: [
      {
        species: "dray_horse",
        label: "Tower Hill Bullion Wagon Horses",
        center: [-34, -44],
        count: 4,
        spread: 7,
        walkers: 2,
        coatColors: ["#483830", "#6e4b38", "#8d684c"],
      },
      {
        species: "dog",
        label: "Yard Watchdogs",
        center: [24, -42],
        count: 2,
        spread: 10,
        walkers: 1,
        coatColors: ["#5a483d", "#b5926d"],
      },
    ],
    processions: [
      {
        id: "mint-bullion-dray",
        label: "Guarded Bullion & Struck-Coin Dray",
        domain: "land",
        vehicleOrVessel: "wooden_dray_cart",
        loop: makeParallelReturnLoop(
          [
            [100, -125],
            [100, -20],
            [100, 85],
          ],
          2.4
        ),
        speed: 1.2,
        phase: 0,
        escortWorkers: 3,
        cargoProp: "copper_coin_strips",
      },
    ],
    historicalNotes:
      "Controlled Regency horse drays link the neoclassical Tower Hill administration frontage and steam coining rooms.",
  },
  woolwich: {
    worldId: "woolwich",
    herds: [
      {
        species: "dray_horse",
        label: "Heavy Shire Foundry Dray Horses",
        center: [74, -48],
        count: 4,
        spread: 7,
        walkers: 2,
        coatColors: ["#3e322c", "#684938", "#ece4d4"],
      },
      {
        species: "goose",
        label: "Thames Foreshore Geese",
        center: [-64, 48],
        count: 4,
        spread: 4,
        walkers: 1,
        coatColors: ["#eae4d4", "#969086"],
      },
    ],
    processions: [
      {
        id: "woolwich-thames-lighters",
        label: "Thames Ordnance & Coal Lighters",
        domain: "water",
        vehicleOrVessel: "woolwich_thames_lighter",
        loop: makeParallelReturnLoop(
          [
            [-108, -130],
            [-108, -30],
            [-108, 70],
          ],
          16
        ),
        speed: 1.5,
        phase: 0,
        escortWorkers: 2,
        cargoProp: "ordnance_casting",
      },
      {
        id: "woolwich-foundry-dray",
        label: "Royal Brass Foundry Transfer Wagon",
        domain: "land",
        vehicleOrVessel: "wooden_dray_cart",
        loop: makeParallelReturnLoop(
          [
            [87, -195],
            [87, -145],
            [87, -102],
          ],
          2.4
        ),
        speed: 1.15,
        phase: 7,
        escortWorkers: 2,
        cargoProp: "ordnance_casting",
      },
    ],
    historicalNotes:
      "Thames river lighters supply foundry pig iron and coal while heavy Shire drays connect the Grand Store and proof yard.",
  },
  toyota: {
    worldId: "toyota",
    herds: [
      {
        species: "duck",
        label: "Rural Aichi Paddy Ducks & Egrets",
        center: [162, 42],
        count: 6,
        spread: 6,
        walkers: 2,
        coatColors: ["#f2efe4", "#8e7d68"],
      },
    ],
    processions: [
      {
        id: "toyota-kanban-tow-train",
        label: "Shop-Floor Kanban Parts-Trolley Train",
        domain: "land",
        vehicleOrVessel: "toyota_kanban_trolley_train",
        loop: makeParallelReturnLoop(
          [
            [99, -185],
            [99, -95],
            [99, 5],
            [99, 95],
          ],
          3.2
        ),
        speed: 2.1,
        phase: 0,
        escortWorkers: 1,
        cargoProp: "kanban_parts_bin",
      },
      {
        id: "toyota-completed-sedan-rollout",
        label: "1965 Finished Compact Sedan Dispatch Lane",
        domain: "land",
        vehicleOrVessel: "postwar_1965_sedan",
        loop: makeParallelReturnLoop(
          [
            [144.5, -180],
            [144.5, -60],
            [144.5, 65],
          ],
          2.6
        ),
        speed: 2.6,
        phase: 8,
        escortWorkers: 0,
        cargoProp: "stamped_car_body",
      },
    ],
    historicalNotes:
      "Synchronised Kanban parts trolleys and finished 1965 compact sedans run along service aprons bordering rural Aichi rice paddies.",
  },
};

export interface TinyGladeFactoryWorldProfile {
  worldId: FactoryWorldId;
  scenario: Scenario;
  kit: CulturalArchitecturalKit;
  outfits: (typeof WORLD_WORKER_OUTFITS)[FactoryWorldId];
  workshops: Record<string, ResolvedWorkshopBlueprint>;
  cargoProps: Record<string, CargoPropSpec>;
  ecology: WorldEcologyAndProcessionsSpec;
  legacyHerds: Animal[];
  legacyProcessions: Procession[];
}

export function getTinyGladeFactoryWorldProfile(
  worldOrScenario: FactoryWorldId | string | Scenario
): TinyGladeFactoryWorldProfile {
  const scenario =
    typeof worldOrScenario === "string"
      ? requireScenario(worldOrScenario)
      : worldOrScenario;
  const worldId = (settingId(scenario) as FactoryWorldId) || "eic";
  const kit = architecturalKitForWorld(worldId);
  const workshops: Record<string, ResolvedWorkshopBlueprint> = {};
  for (const b of scenario.buildings) {
    workshops[b.id] = resolveWorkshopBlueprint(scenario, b);
  }
  const cargoProps: Record<string, CargoPropSpec> = {};
  for (const itemKey of Object.keys(scenario.items)) {
    cargoProps[itemKey] = resolveCargoPropSpec(scenario, itemKey);
  }
  return {
    worldId,
    scenario,
    kit,
    outfits: WORLD_WORKER_OUTFITS[worldId] ?? WORLD_WORKER_OUTFITS.eic,
    workshops,
    cargoProps,
    ecology:
      WORLD_HERDS_AND_PROCESSIONS[worldId] ?? WORLD_HERDS_AND_PROCESSIONS.eic,
    legacyHerds: herdsFor(scenario),
    legacyProcessions: processionsFor(scenario),
  };
}

export const ALL_TINY_GLADE_FACTORY_WORLD_PROFILES: Record<
  FactoryWorldId,
  TinyGladeFactoryWorldProfile
> = Object.fromEntries(
  FACTORY_WORLD_IDS.map((id) => [id, getTinyGladeFactoryWorldProfile(id)])
) as Record<FactoryWorldId, TinyGladeFactoryWorldProfile>;

// ============================================================================
// 5. PROCEDURAL THREE.JS 0.187.0 TINY GLADE × ROBLOX R15 LIVE SCENE ADAPTER
// ============================================================================

export interface FactoryAtmosphereInput {
  sunDirection?: THREE.Vector3;
  sunColor?: THREE.Color;
  skyTopColor?: THREE.Color;
  fogColor?: THREE.Color;
  sunIntensity?: number;
  timeOfDay?: number;
}

interface SharedGouacheUniforms {
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uPlumShadow: { value: THREE.Color };
  uTime: { value: number };
  uTimeOfDay: { value: number };
}

function createSharedGouacheUniforms(scenario: Scenario): SharedGouacheUniforms {
  const art = worldArt(scenario);
  return {
    uSunDir: {
      value: new THREE.Vector3(...SUN_DIRECTION).normalize(),
    },
    uSunColor: { value: new THREE.Color(art.sun) },
    uSkyColor: { value: new THREE.Color(art.sky) },
    uPlumShadow: { value: new THREE.Color("#3b263e") },
    uTime: { value: 0 },
    uTimeOfDay: { value: 0.76 },
  };
}

function makeTinyGladeGouacheMaterial(
  hexColor: string,
  uniforms: SharedGouacheUniforms,
  options?: {
    roughness?: number;
    metalness?: number;
    alphaTag?: number;
    isFoliage?: boolean;
  }
): THREE.MeshStandardMaterial {
  const roughness = options?.roughness ?? 0.88;
  const metalness = options?.metalness ?? 0.0;
  const alphaTag = options?.alphaTag ?? 1.0;
  const isFoliage = options?.isFoliage ?? false;

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor),
    roughness,
    metalness,
  });
  mat.customProgramCacheKey = () =>
    `tg_factory_gouache_${roughness.toFixed(2)}_${metalness.toFixed(2)}_${alphaTag.toFixed(2)}_${isFoliage ? "fol" : "std"}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTgSunDir = uniforms.uSunDir;
    shader.uniforms.uTgSunColor = uniforms.uSunColor;
    shader.uniforms.uTgPlumShadow = uniforms.uPlumShadow;
    shader.uniforms.uTgTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTgWorldPos;
        varying vec3 vTgLocalPos;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vTgLocalPos = position;
        vec4 tgWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          tgWp = instanceMatrix * tgWp;
        #endif
        tgWp = modelMatrix * tgWp;
        ${
          isFoliage
            ? `float tgSway = smoothstep(0.15, 2.6, position.y) * 0.055;
               transformed.x += sin(uTgTime * 1.35 + tgWp.x * 0.42 + tgWp.z * 0.31) * tgSway;`
            : ""
        }
        vTgWorldPos = tgWp.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uTgSunDir;
        uniform vec3 uTgSunColor;
        uniform vec3 uTgPlumShadow;
        varying vec3 vTgWorldPos;
        varying vec3 vTgLocalPos;
        float tgHash3(vec3 p) {
          return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
        }`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        float tgDab = tgHash3(floor(vTgWorldPos * 14.0));
        float tgGroundTuck = 1.0 - smoothstep(0.0, 0.55, max(0.0, vTgWorldPos.y));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * (0.96 + tgDab * 0.08), 0.55);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * uTgPlumShadow * 1.65, tgGroundTuck * 0.22);
        gl_FragColor.a = ${alphaTag.toFixed(2)};`
      );
  };
  return mat;
}

function makeCalmMeniscusWaterMaterial(
  waterHex: string,
  uniforms: SharedGouacheUniforms
): THREE.ShaderMaterial {
  const deep = new THREE.Color(waterHex);
  const meniscus = new THREE.Color(mix(["mint", 0.65], ["sky", 0.35]));
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uWaterColor: { value: deep },
      uMeniscusColor: { value: meniscus },
      uSunColor: uniforms.uSunColor,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uWaterColor;
      uniform vec3 uMeniscusColor;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        float edge = max(abs(vUv.x * 2.0 - 1.0), abs(vUv.y * 2.0 - 1.0));
        float meniscus = smoothstep(0.92, 0.995, edge);
        float shimmer = 0.5 + 0.5 * sin(vWorldPos.x * 0.55 + uTime * 0.65) * cos(vWorldPos.z * 0.48 - uTime * 0.42);
        vec3 col = mix(uWaterColor * (0.94 + shimmer * 0.09), uMeniscusColor, meniscus * 0.58);
        col += uSunColor * pow(shimmer, 5.0) * 0.06;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function makeDuskCasementWindowMaterial(
  uniforms: SharedGouacheUniforms,
  litAtDusk: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTimeOfDay: uniforms.uTimeOfDay,
      uLitFlag: { value: litAtDusk ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTimeOfDay;
      uniform float uLitFlag;
      varying vec2 vUv;
      void main() {
        vec2 d = fract(vec2(vUv.x + vUv.y, vUv.x - vUv.y) * 3.0);
        float lead = 1.0 - smoothstep(0.04, 0.09, min(min(d.x, 1.0 - d.x), min(d.y, 1.0 - d.y)));
        vec3 dayPane = vec3(0.19, 0.20, 0.27);
        vec3 duskWarm = vec3(0.84, 0.63, 0.34);
        float duskT = smoothstep(0.80, 0.90, uTimeOfDay) * uLitFlag;
        vec3 col = mix(dayPane, duskWarm, duskT);
        col = mix(col, vec3(0.12, 0.11, 0.14), lead * 0.65);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createChamferedBoxGeometry(
  w: number,
  h: number,
  d: number,
  chamfer = 0.024
): THREE.BufferGeometry {
  const c = Math.min(chamfer, Math.min(w, h, d) * 0.22);
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.quadraticCurveTo(hw, hh, hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.quadraticCurveTo(-hw, -hh, -hw + c, -hh);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - c * 2),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: c,
    bevelThickness: c,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

/** Topologically closed smooth ellipsoid lobe with 52% centroid-blended "felted mochi" normals. */
function buildFeltedMochiLobe(
  rx: number,
  ry: number,
  rz: number,
  offset: [number, number, number],
  bodyCore: [number, number, number] = [0, 0.35, 0],
  segsU = 14,
  segsV = 10,
  mochiBlend = 0.52
): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1, segsU, segsV);
  const pos = geom.getAttribute("position");
  const norm = geom.getAttribute("normal");
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const core = new THREE.Vector3(...bodyCore);

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(norm, i);
    v.set(v.x * rx + offset[0], v.y * ry + offset[1], v.z * rz + offset[2]);
    n.set(n.x / rx, n.y / ry, n.z / rz).normalize();
    radial.copy(v).sub(core);
    if (radial.lengthSq() > 1e-6) radial.normalize();
    else radial.set(0, 1, 0);
    n.lerp(radial, mochiBlend).normalize();
    pos.setXYZ(i, v.x, v.y, v.z);
    norm.setXYZ(i, n.x, n.y, n.z);
  }
  return geom;
}

function addContactShadowPuddle(parent: THREE.Group, rx: number, rz: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(1, 18);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#2c1c30"),
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const puddle = new THREE.Mesh(geo, mat);
  puddle.position.y = 0.02;
  puddle.scale.set(rx, 1, rz);
  parent.add(puddle);
  return puddle;
}

// ============================================================================
// 5A. PROCEDURAL 3D CARGO PROPS (ALL 13 HISTORICAL SUPPLY CARGO FAMILIES)
// ============================================================================

export function buildTinyGladeCargoPropMesh(
  spec: CargoPropSpec,
  uniforms: SharedGouacheUniforms
): THREE.Group {
  const group = new THREE.Group();
  group.name = `CargoProp_${spec.kind}`;
  const mPrimary = makeTinyGladeGouacheMaterial(spec.primaryColor, uniforms, {
    alphaTag: 0.85,
  });
  const mSecondary = makeTinyGladeGouacheMaterial(spec.secondaryColor, uniforms, {
    alphaTag: 0.85,
  });
  const mAccent = makeTinyGladeGouacheMaterial(spec.accentColor, uniforms, {
    roughness: spec.kind === "copper_coin_strips" ? 0.56 : 0.86,
    metalness: spec.kind === "copper_coin_strips" ? 0.55 : 0.0,
    alphaTag: 0.85,
  });

  switch (spec.kind) {
    case "bedja_bread_moulds": {
      const tray = new THREE.Mesh(
        createChamferedBoxGeometry(0.44, 0.06, 0.34, 0.015),
        mAccent
      );
      tray.position.y = 0.03;
      group.add(tray);
      for (const [ox, oz] of [
        [-0.11, -0.07],
        [0.11, -0.07],
        [0, 0.08],
      ]) {
        const pot = new THREE.Mesh(
          new THREE.ConeGeometry(0.085, 0.22, 10),
          mPrimary
        );
        pot.rotation.x = Math.PI;
        pot.position.set(ox, 0.16, oz);
        const loaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.072, 10, 8),
          mSecondary
        );
        loaf.scale.set(1, 0.72, 1);
        loaf.position.set(ox, 0.25, oz);
        group.add(pot, loaf);
      }
      break;
    }
    case "limestone_sledge_block": {
      for (const sx of [-0.22, 0.22]) {
        const runner = new THREE.Mesh(
          createChamferedBoxGeometry(0.09, 0.08, 0.92, 0.016),
          mSecondary
        );
        runner.position.set(sx, 0.04, 0);
        const prow = new THREE.Mesh(
          createChamferedBoxGeometry(0.09, 0.07, 0.18, 0.014),
          mSecondary
        );
        prow.position.set(sx, 0.08, 0.48);
        prow.rotation.x = -0.45;
        group.add(runner, prow);
      }
      for (const sz of [-0.28, 0, 0.28]) {
        const cross = new THREE.Mesh(
          createChamferedBoxGeometry(0.56, 0.05, 0.11, 0.012),
          mSecondary
        );
        cross.position.set(0, 0.095, sz);
        group.add(cross);
      }
      const block = new THREE.Mesh(
        createChamferedBoxGeometry(0.5, 0.36, 0.62, 0.022),
        mPrimary
      );
      block.position.set(0, 0.3, -0.02);
      const rope = new THREE.Mesh(
        createChamferedBoxGeometry(0.53, 0.38, 0.05, 0.01),
        mAccent
      );
      rope.position.set(0, 0.3, -0.02);
      group.add(block, rope);
      break;
    }
    case "terracotta_warrior_torso":
    case "terracotta_warrior_polychrome": {
      const plinth = new THREE.Mesh(
        createChamferedBoxGeometry(0.32, 0.05, 0.24, 0.01),
        mSecondary
      );
      plinth.position.y = 0.025;
      const torso = new THREE.Mesh(
        createChamferedBoxGeometry(0.28, 0.28, 0.18, 0.025),
        mPrimary
      );
      torso.position.y = 0.19;
      const armor = new THREE.Mesh(
        createChamferedBoxGeometry(0.3, 0.18, 0.2, 0.018),
        mAccent
      );
      armor.position.y = 0.21;
      const head = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.13, 12),
        mPrimary
      );
      head.position.y = 0.4;
      const topknot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.038, 0.06, 8),
        mSecondary
      );
      topknot.position.set(0.015, 0.49, -0.01);
      group.add(plinth, torso, armor, head, topknot);
      break;
    }
    case "silk_bolts": {
      const mats = [mPrimary, mSecondary, mAccent];
      for (const [i, [ox, oy]] of [
        [-0.09, 0.08],
        [0.09, 0.08],
        [0, 0.2],
      ].entries()) {
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.075, 0.42, 12),
          mats[i % mats.length]
        );
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(0, oy, ox);
        group.add(bolt);
      }
      break;
    }
    case "tea_chest": {
      const box = new THREE.Mesh(
        createChamferedBoxGeometry(0.42, 0.34, 0.36, 0.018),
        mPrimary
      );
      box.position.y = 0.17;
      const bandL = new THREE.Mesh(
        createChamferedBoxGeometry(0.035, 0.35, 0.37, 0.006),
        mAccent
      );
      bandL.position.set(-0.16, 0.17, 0);
      const bandR = bandL.clone();
      bandR.position.set(0.16, 0.17, 0);
      const label = new THREE.Mesh(
        createChamferedBoxGeometry(0.16, 0.12, 0.015, 0.004),
        mSecondary
      );
      label.position.set(0, 0.19, 0.182);
      group.add(box, bandL, bandR, label);
      break;
    }
    case "nutmeg_spice_barrel": {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.155, 0.155, 0.44, 12),
        mPrimary
      );
      barrel.scale.set(1.08, 1, 1.08);
      barrel.position.y = 0.22;
      for (const hy of [0.11, 0.33]) {
        const hoop = new THREE.Mesh(
          new THREE.CylinderGeometry(0.172, 0.172, 0.035, 12),
          mSecondary
        );
        hoop.position.y = hy;
        group.add(hoop);
      }
      group.add(barrel);
      break;
    }
    case "copper_coin_strips": {
      const tray = new THREE.Mesh(
        createChamferedBoxGeometry(0.4, 0.07, 0.3, 0.012),
        mSecondary
      );
      tray.position.y = 0.035;
      group.add(tray);
      for (const ox of [-0.11, 0, 0.11]) {
        const strip = new THREE.Mesh(
          createChamferedBoxGeometry(0.075, 0.04, 0.24, 0.008),
          mPrimary
        );
        strip.position.set(ox, 0.09, 0);
        const stack = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.036, 0.07, 10),
          mAccent
        );
        stack.position.set(ox, 0.145, 0.04);
        group.add(strip, stack);
      }
      break;
    }
    case "galley_cordage": {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.052, 8, 16),
        mPrimary
      );
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.06;
      const coil2 = coil.clone();
      coil2.position.y = 0.14;
      coil2.scale.setScalar(0.86);
      const rib = new THREE.Mesh(
        createChamferedBoxGeometry(0.38, 0.06, 0.09, 0.012),
        mSecondary
      );
      rib.position.set(0, 0.21, 0);
      rib.rotation.z = 0.22;
      group.add(coil, coil2, rib);
      break;
    }
    case "kanban_parts_bin": {
      const tote = new THREE.Mesh(
        createChamferedBoxGeometry(0.42, 0.24, 0.32, 0.016),
        mPrimary
      );
      tote.position.y = 0.12;
      const card = new THREE.Mesh(
        createChamferedBoxGeometry(0.12, 0.075, 0.014, 0.003),
        mSecondary
      );
      card.position.set(0.09, 0.16, 0.165);
      const stripe = new THREE.Mesh(
        createChamferedBoxGeometry(0.12, 0.022, 0.016, 0.002),
        mAccent
      );
      stripe.position.set(0.09, 0.188, 0.166);
      group.add(tote, card, stripe);
      break;
    }
    case "stamped_car_body": {
      const lower = new THREE.Mesh(
        createChamferedBoxGeometry(0.74, 0.22, 1.16, 0.035),
        mPrimary
      );
      lower.position.y = 0.18;
      const cabin = new THREE.Mesh(
        createChamferedBoxGeometry(0.64, 0.2, 0.58, 0.04),
        mSecondary
      );
      cabin.position.set(0, 0.36, -0.04);
      group.add(lower, cabin);
      for (const [wx, wz] of [
        [-0.36, -0.36],
        [0.36, -0.36],
        [-0.36, 0.36],
        [0.36, 0.36],
      ]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12),
          mAccent
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.11, wz);
        group.add(wheel);
      }
      break;
    }
    case "ordnance_casting": {
      const cradle = new THREE.Mesh(
        createChamferedBoxGeometry(0.36, 0.08, 0.44, 0.014),
        mSecondary
      );
      cradle.position.y = 0.04;
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.115, 0.48, 12),
        mPrimary
      );
      cyl.rotation.x = Math.PI / 2;
      cyl.position.y = 0.16;
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.122, 0.122, 0.05, 12),
        mAccent
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.16, -0.08);
      group.add(cradle, cyl, band);
      break;
    }
    case "ceramic_amphora_jar": {
      const belly = new THREE.Mesh(
        new THREE.SphereGeometry(0.145, 12, 10),
        mPrimary
      );
      belly.scale.set(1, 1.25, 1);
      belly.position.y = 0.19;
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.082, 0.12, 10),
        mPrimary
      );
      neck.position.y = 0.36;
      const seal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.074, 0.074, 0.035, 10),
        mAccent
      );
      seal.position.y = 0.42;
      group.add(belly, neck, seal);
      break;
    }
    case "timber_fuel_bundle": {
      for (const [ox, oy] of [
        [-0.08, 0.07],
        [0.08, 0.07],
        [0, 0.18],
      ]) {
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(0.065, 0.068, 0.46, 10),
          mPrimary
        );
        log.rotation.z = Math.PI / 2;
        log.position.set(0, oy, ox);
        group.add(log);
      }
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.018, 6, 12),
        mAccent
      );
      strap.rotation.y = Math.PI / 2;
      strap.position.y = 0.12;
      group.add(strap);
      break;
    }
    case "woven_grain_sacks":
    default: {
      for (const [ox, oy, rot] of [
        [0, 0.1, 0.08],
        [0, 0.24, -0.12],
      ]) {
        const sack = new THREE.Mesh(
          createChamferedBoxGeometry(0.38, 0.15, 0.28, 0.05),
          ox === 0 && oy > 0.15 ? mSecondary : mPrimary
        );
        sack.position.set(ox, oy, 0);
        sack.rotation.y = rot;
        group.add(sack);
      }
      break;
    }
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return group;
}

// ============================================================================
// 5B. ROBLOX R15 × TINY GLADE 11-JOINT ARTICULATED WORKER RIG
// ============================================================================

export interface RobloxFactoryWorkerInstance {
  root: THREE.Group;
  outfit: RobloxWorkerOutfitSpec;
  cargoSocket: THREE.Group;
  updatePose: (
    elapsed: number,
    walkSpeed: number,
    carrying: boolean,
    phase: number
  ) => void;
}

export function buildRobloxFactoryWorker(
  outfit: RobloxWorkerOutfitSpec,
  uniforms: SharedGouacheUniforms
): RobloxFactoryWorkerInstance {
  const root = new THREE.Group();
  root.name = `RobloxWorker_${outfit.id}`;
  addContactShadowPuddle(root, 0.28, 0.24);

  const mSkin = makeTinyGladeGouacheMaterial(outfit.skinColor, uniforms, {
    alphaTag: 0.85,
  });
  const mTunic = makeTinyGladeGouacheMaterial(outfit.tunicColor, uniforms, {
    alphaTag: 0.85,
  });
  const mSec = makeTinyGladeGouacheMaterial(
    outfit.secondaryGarmentColor,
    uniforms,
    { alphaTag: 0.85 }
  );
  const mPants = makeTinyGladeGouacheMaterial(
    outfit.trousersOrKiltColor,
    uniforms,
    { alphaTag: 0.85 }
  );
  const mShoes = makeTinyGladeGouacheMaterial(outfit.footwearColor, uniforms, {
    roughness: 0.82,
    alphaTag: 0.85,
  });
  const mHat = makeTinyGladeGouacheMaterial(outfit.headwearColor, uniforms, {
    alphaTag: 0.85,
  });
  const mEye = makeTinyGladeGouacheMaterial("#22191c", uniforms, {
    roughness: 0.72,
    alphaTag: 0.85,
  });
  const mBlush = makeTinyGladeGouacheMaterial("#df968c", uniforms, {
    alphaTag: 0.85,
  });
  const mSmile = makeTinyGladeGouacheMaterial("#5a3834", uniforms, {
    alphaTag: 0.85,
  });

  // Neutral standing chain anchored strictly at y = 0.000 m sole contact:
  // pelvis (0.640) + hip (-0.020) + knee (-0.300) + foot sole (-0.320) = 0.000 m
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.64, 0);
  root.add(pelvis);

  const lowerTorso = new THREE.Mesh(
    createChamferedBoxGeometry(0.34, 0.16, 0.19, 0.016),
    mPants
  );
  lowerTorso.position.y = 0.04;
  pelvis.add(lowerTorso);

  const spine = new THREE.Group();
  spine.position.set(0, 0.12, 0);
  pelvis.add(spine);

  const upperTorso = new THREE.Mesh(
    createChamferedBoxGeometry(0.38, 0.34, 0.2, 0.018),
    mTunic
  );
  upperTorso.position.y = 0.17;
  spine.add(upperTorso);

  if (outfit.apronOrVestColor) {
    const mApron = makeTinyGladeGouacheMaterial(
      outfit.apronOrVestColor,
      uniforms,
      { alphaTag: 0.85 }
    );
    const apron = new THREE.Mesh(
      createChamferedBoxGeometry(0.34, 0.32, 0.22, 0.012),
      mApron
    );
    apron.position.set(0, 0.15, 0.008);
    spine.add(apron);
  }

  // Iconic upright beveled Roblox cylinder head (r = 0.135 m, h = 0.255 m) + 3D relief face
  const head = new THREE.Group();
  head.position.set(0, 0.36, 0);
  spine.add(head);

  const headPoints = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(0.098, 0.02),
    new THREE.Vector2(0.135, 0.058),
    new THREE.Vector2(0.135, 0.237),
    new THREE.Vector2(0.098, 0.275),
    new THREE.Vector2(0.0, 0.275),
  ];
  const headMesh = new THREE.Mesh(
    new THREE.LatheGeometry(headPoints, 20),
    mSkin
  );
  head.add(headMesh);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), mEye);
    eye.position.set(side * 0.046, 0.162, 0.132);
    const brow = new THREE.Mesh(
      createChamferedBoxGeometry(0.034, 0.009, 0.012, 0.003),
      mEye
    );
    brow.position.set(side * 0.046, 0.188, 0.132);
    brow.rotation.z = side * -0.08;
    const blush = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 6),
      mBlush
    );
    blush.scale.set(1.2, 0.65, 0.35);
    blush.position.set(side * 0.068, 0.132, 0.125);
    head.add(eye, brow, blush);
  }
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.0055, 6, 12, Math.PI * 0.78),
    mSmile
  );
  smile.position.set(0, 0.126, 0.13);
  smile.rotation.z = Math.PI * 1.11;
  head.add(smile);

  // Period headwear
  if (outfit.headwear === "qin_cloth_topknot") {
    const bun = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.052, 0.085, 10),
      mHat
    );
    bun.position.set(0, 0.3, -0.01);
    head.add(bun);
  } else if (outfit.headwear === "egyptian_linen_khat") {
    const khat = new THREE.Mesh(
      new THREE.SphereGeometry(0.146, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      mHat
    );
    khat.position.set(0, 0.19, -0.012);
    head.add(khat);
  } else if (outfit.headwear === "georgian_clerk_tricorne") {
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.138, 0.08, 12),
      mHat
    );
    crown.position.set(0, 0.28, 0);
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.022, 3),
      mHat
    );
    brim.position.set(0, 0.26, 0.01);
    head.add(crown, brim);
  } else {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.144, 0.078, 14),
      mHat
    );
    cap.position.set(0, 0.275, 0);
    head.add(cap);
    if (
      outfit.headwear === "japanese_tps_work_cap" ||
      outfit.headwear === "victorian_peaked_cap"
    ) {
      const visor = new THREE.Mesh(
        createChamferedBoxGeometry(0.17, 0.016, 0.08, 0.005),
        mHat
      );
      visor.position.set(0, 0.245, 0.13);
      visor.rotation.x = 0.18;
      head.add(visor);
    }
  }

  // Arms: shoulderL/R -> elbowL/R -> cuffed hand mitts
  const makeArm = (sign: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sign * 0.245, 0.31, 0);
    spine.add(shoulder);

    const upperArm = new THREE.Mesh(
      createChamferedBoxGeometry(0.11, 0.22, 0.11, 0.014),
      mSec
    );
    upperArm.position.y = -0.1;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.21, 0);
    shoulder.add(elbow);

    const lowerArm = new THREE.Mesh(
      createChamferedBoxGeometry(0.102, 0.19, 0.102, 0.014),
      mSkin
    );
    lowerArm.position.y = -0.09;
    const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), mSkin);
    mitt.position.y = -0.2;
    elbow.add(lowerArm, mitt);
    return { shoulder, elbow };
  };

  const armL = makeArm(1);
  const armR = makeArm(-1);

  const cargoSocket = new THREE.Group();
  cargoSocket.position.set(0, 0.08, 0.29);
  spine.add(cargoSocket);

  // Legs: hipL/R -> kneeL/R -> foot (sole bottom at y = -0.32 under knee -> y = 0.000 m!)
  const makeLeg = (sign: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(sign * 0.095, -0.02, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(
      createChamferedBoxGeometry(0.145, 0.3, 0.15, 0.015),
      outfit.garmentCut === "kilt" ? mSkin : mPants
    );
    thigh.position.y = -0.15;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.3, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(
      createChamferedBoxGeometry(0.135, 0.25, 0.14, 0.014),
      outfit.garmentCut === "kilt" ? mSkin : mPants
    );
    shin.position.y = -0.125;
    const foot = new THREE.Mesh(
      createChamferedBoxGeometry(0.145, 0.07, 0.21, 0.014),
      mShoes
    );
    foot.position.set(0, -0.285, 0.032);
    knee.add(shin, foot);
    return { hip, knee };
  };

  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  const thighLen = 0.3;
  const shinLen = 0.32;

  return {
    root,
    outfit,
    cargoSocket,
    updatePose: (elapsed, walkSpeed, carrying, phase) => {
      const moving = walkSpeed > 0.05;
      const wPhase = elapsed * Math.max(1.8, walkSpeed * 3.8) + phase;
      const stride = moving ? Math.min(0.58, 0.22 + walkSpeed * 0.18) : 0;

      const hipLX = Math.sin(wPhase) * stride;
      const hipRX = -Math.sin(wPhase) * stride;
      // Exact Three.js Right-Handed Joint Sign Law: knee.rotation.x >= 0 ONLY (backward flex)
      const kneeLX = Math.max(0, -Math.cos(wPhase) * stride * 0.95);
      const kneeRX = Math.max(0, Math.cos(wPhase) * stride * 0.95);

      legL.hip.rotation.x = hipLX;
      legR.hip.rotation.x = hipRX;
      legL.knee.rotation.x = kneeLX;
      legR.knee.rotation.x = kneeRX;

      // Analytic ground sole clearance (soleY >= 0.000 m)
      const dropL =
        thighLen * (1 - Math.cos(hipLX)) +
        shinLen * (1 - Math.cos(hipLX + kneeLX));
      const dropR =
        thighLen * (1 - Math.cos(hipRX)) +
        shinLen * (1 - Math.cos(hipRX + kneeRX));
      pelvis.position.y = 0.64 - Math.min(dropL, dropR);

      spine.rotation.y = moving
        ? Math.sin(wPhase) * 0.06
        : Math.sin(elapsed * 1.1 + phase) * 0.03;
      head.rotation.y = Math.sin(elapsed * 0.85 + phase) * 0.14;

      if (carrying) {
        // Post-walk Upper-Body Two-Handed Carry Override (elbow.rotation.x <= 0 ONLY)
        armL.shoulder.rotation.set(-0.62, -0.18, -0.08);
        armR.shoulder.rotation.set(-0.62, 0.18, 0.08);
        armL.elbow.rotation.x = Math.min(0, -0.78);
        armR.elbow.rotation.x = Math.min(0, -0.78);
      } else {
        const swing = moving
          ? Math.sin(wPhase) * stride * 0.72
          : Math.sin(elapsed * 1.4 + phase) * 0.05;
        armL.shoulder.rotation.set(-swing, 0, 0.05);
        armR.shoulder.rotation.set(swing, 0, -0.05);
        // Exact Three.js Right-Handed Joint Sign Law: elbow.rotation.x <= 0 ONLY (forward flex)
        armL.elbow.rotation.x = Math.min(0, -0.16 - Math.max(0, swing * 0.35));
        armR.elbow.rotation.x = Math.min(0, -0.16 - Math.max(0, -swing * 0.35));
      }
    },
  };
}

// ============================================================================
// 5C. PROCEDURAL TINY GLADE 3D WORKSHOP BUILDER (MEASURED FOOTPRINTS)
// ============================================================================

export function buildTinyGladeWorkshopMesh(
  blueprint: ResolvedWorkshopBlueprint,
  uniforms: SharedGouacheUniforms,
  level = 1
): THREE.Group {
  const group = new THREE.Group();
  group.name = `TGWorkshop_${blueprint.worldId}_${blueprint.buildingId}`;

  const { kit, archetype, footprint } = blueprint;
  const [fw, fd] = footprint;
  const [bw, bhBase, bd] = blueprint.bodySize;
  const bh = bhBase * (1 + (Math.max(1, level) - 1) * 0.12);

  const mWall = makeTinyGladeGouacheMaterial(kit.wallColor, uniforms);
  const mSocle = makeTinyGladeGouacheMaterial(kit.socleColor, uniforms);
  const mQuoin = makeTinyGladeGouacheMaterial(kit.quoinColor, uniforms);
  const mRoofEaves = makeTinyGladeGouacheMaterial(kit.roofEavesColor, uniforms);
  const mRoofRidge = makeTinyGladeGouacheMaterial(kit.roofRidgeColor, uniforms);
  const mTimber = makeTinyGladeGouacheMaterial(kit.timberColor, uniforms);
  const mCobble = makeTinyGladeGouacheMaterial(kit.cobbleColor, uniforms);
  const mAccent = makeTinyGladeGouacheMaterial(kit.accentColor, uniforms);

  // 1. Stone / mudbrick / concrete foundation plinth sized to measured footprint
  const plinth = new THREE.Mesh(
    createChamferedBoxGeometry(fw - 0.3, 0.34, fd - 0.3, 0.03),
    mSocle
  );
  plinth.position.y = 0.17;
  group.add(plinth);

  // 2. Front Voronoi-style cobblestone loading apron (+Z port side matching navigation.ts)
  if (archetype.hasLoadingApron) {
    const apronW = Math.min(fw - 0.6, 4.4);
    const apron = new THREE.Mesh(
      createChamferedBoxGeometry(apronW, 0.1, 1.9, 0.02),
      mCobble
    );
    apron.position.set(0, 0.05, fd / 2 + 0.85);
    group.add(apron);
  }

  // Rest & provision pergola court special open massing
  if (blueprint.workshopKind === "rest") {
    for (const [px, pz] of [
      [-bw / 2 + 0.25, -bd / 2 + 0.25],
      [bw / 2 - 0.25, -bd / 2 + 0.25],
      [-bw / 2 + 0.25, bd / 2 - 0.25],
      [bw / 2 - 0.25, bd / 2 - 0.25],
    ]) {
      const post = new THREE.Mesh(
        createChamferedBoxGeometry(0.24, 2.35, 0.24, 0.02),
        mTimber
      );
      post.position.set(px, 1.32, pz);
      group.add(post);
    }
    const pergolaBeam = new THREE.Mesh(
      createChamferedBoxGeometry(bw + 0.4, 0.18, bd + 0.4, 0.02),
      mRoofRidge
    );
    pergolaBeam.position.y = 2.52;
    const wellCurb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.78, 0.68, 14),
      mQuoin
    );
    wellCurb.position.y = 0.62;
    const wellWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.58, 14),
      makeCalmMeniscusWaterMaterial(miyazaki.teal, uniforms)
    );
    wellWater.rotation.x = -Math.PI / 2;
    wellWater.position.y = 0.92;
    wellWater.castShadow = false;
    group.add(pergolaBeam, wellCurb, wellWater);
    return group;
  }

  // 3. Gently tapered Tiny Glade main masonry/plaster wall volume
  const bodyGeo = createChamferedBoxGeometry(bw, bh, bd, 0.035);
  const posAttr = bodyGeo.getAttribute("position");
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    const t = (py + bh / 2) / Math.max(0.1, bh);
    const taper = 1 - kit.wallBatter * t;
    posAttr.setX(i, posAttr.getX(i) * taper);
    posAttr.setZ(i, posAttr.getZ(i) * taper);
  }
  bodyGeo.computeVertexNormals();
  const bodyMesh = new THREE.Mesh(bodyGeo, mWall);
  bodyMesh.position.y = 0.34 + bh / 2;
  group.add(bodyMesh);

  // 4. Alternating chamfered corner quoins
  const quoinCount = Math.max(3, Math.floor(bh / 0.68));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let q = 0; q < quoinCount; q++) {
        const qy = 0.56 + q * 0.64;
        if (qy > 0.34 + bh - 0.25) break;
        const t = (qy - 0.34) / bh;
        const taper = 1 - kit.wallBatter * t;
        const qw = q % 2 === 0 ? 0.42 : 0.28;
        const qd = q % 2 === 0 ? 0.28 : 0.42;
        const quoin = new THREE.Mesh(
          createChamferedBoxGeometry(qw, 0.46, qd, 0.02),
          mQuoin
        );
        quoin.position.set(
          sx * ((bw / 2) * taper - qw * 0.35),
          qy,
          sz * ((bd / 2) * taper - qd * 0.35)
        );
        group.add(quoin);
      }
    }
  }

  // 5. Arched front loading doorway (+Z) & Dusk-only leaded casement windows
  const doorArch = new THREE.Mesh(
    createChamferedBoxGeometry(1.65, 2.15, 0.26, 0.025),
    mTimber
  );
  doorArch.position.set(0, 1.4, bd / 2 + 0.02);
  const lintel = new THREE.Mesh(
    createChamferedBoxGeometry(2.05, 0.28, 0.34, 0.02),
    mQuoin
  );
  lintel.position.set(0, 2.54, bd / 2 + 0.04);
  group.add(doorArch, lintel);

  const winMatLit = makeDuskCasementWindowMaterial(uniforms, true);
  const winMatDark = makeDuskCasementWindowMaterial(uniforms, false);
  for (const [idx, side] of [-1, 1].entries()) {
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.92),
      idx === 0 ? winMatLit : winMatDark
    );
    win.position.set(bw / 2 + 0.03, 0.34 + bh * 0.56, side * (bd * 0.24));
    win.rotation.y = Math.PI / 2;
    const sill = new THREE.Mesh(
      createChamferedBoxGeometry(0.18, 0.12, 0.88, 0.015),
      mQuoin
    );
    sill.position.set(bw / 2 + 0.05, 0.34 + bh * 0.56 - 0.5, side * (bd * 0.24));
    group.add(win, sill);
  }

  // 6. Cultural Roof Archetype (with gentle Tiny Glade central sag!)
  const roofBaseY = 0.34 + bh;
  if (kit.roofStyle === "flat_mudbrick_parapet") {
    const parapet = new THREE.Mesh(
      createChamferedBoxGeometry(bw + 0.2, 0.42, bd + 0.2, 0.025),
      mRoofEaves
    );
    parapet.position.y = roofBaseY + 0.18;
    const palmShade = new THREE.Mesh(
      createChamferedBoxGeometry(bw * 0.72, 0.1, bd * 0.48, 0.015),
      mTimber
    );
    palmShade.position.set(0, roofBaseY + 0.52, bd * 0.28);
    group.add(parapet, palmShade);
  } else if (kit.roofStyle === "peshtak_domed_court") {
    const peshtak = new THREE.Mesh(
      createChamferedBoxGeometry(Math.min(bw * 0.62, 3.6), 1.35, 0.55, 0.025),
      mSocle
    );
    peshtak.position.set(0, roofBaseY + 0.52, bd / 2 - 0.18);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(
        Math.min(bw, bd) * 0.34,
        18,
        12,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.52
      ),
      mRoofRidge
    );
    dome.position.set(0, roofBaseY + 0.05, -bd * 0.08);
    group.add(peshtak, dome);
  } else if (kit.roofStyle === "postwar_northlight_sawtooth") {
    const bays = 2;
    const bayD = (bd + 0.4) / bays;
    for (let b = 0; b < bays; b++) {
      const saw = new THREE.Mesh(
        createChamferedBoxGeometry(bw + 0.45, 0.95, bayD * 0.92, 0.02),
        mRoofEaves
      );
      saw.rotation.x = 0.32;
      saw.position.set(0, roofBaseY + 0.42, -bd / 2 + bayD * (b + 0.5));
      const skylight = new THREE.Mesh(
        new THREE.PlaneGeometry(bw * 0.88, 0.62),
        winMatLit
      );
      skylight.position.set(
        0,
        roofBaseY + 0.52,
        -bd / 2 + bayD * (b + 0.08)
      );
      skylight.rotation.y = Math.PI;
      group.add(saw, skylight);
    }
  } else {
    const roofRise = Math.max(
      1.15,
      (bw * 0.5) * Math.tan((kit.roofPitchDeg * Math.PI) / 180) * 0.72
    );
    const slopeLen = Math.hypot(bw * 0.54, roofRise);
    const slopeAngle = Math.atan2(roofRise, bw * 0.52);

    for (const side of [-1, 1]) {
      const slopeGeo = createChamferedBoxGeometry(
        slopeLen,
        0.16,
        bd + 0.7,
        0.02
      );
      // Apply gentle central Tiny Glade ridge sag along Z
      const sp = slopeGeo.getAttribute("position");
      for (let i = 0; i < sp.count; i++) {
        const zNorm = sp.getZ(i) / Math.max(0.5, (bd + 0.7) * 0.5);
        sp.setY(
          i,
          sp.getY(i) - (1 - zNorm * zNorm) * kit.ridgeSagMeters
        );
      }
      slopeGeo.computeVertexNormals();
      const slope = new THREE.Mesh(slopeGeo, mRoofEaves);
      slope.position.set(
        side * (bw * 0.26),
        roofBaseY + roofRise * 0.48,
        0
      );
      slope.rotation.z = -side * slopeAngle;
      group.add(slope);
    }

    const ridgeBeam = new THREE.Mesh(
      createChamferedBoxGeometry(0.28, 0.24, bd + 0.82, 0.025),
      mRoofRidge
    );
    ridgeBeam.position.y = roofBaseY + roofRise - 0.04;
    group.add(ridgeBeam);

    // Gable wall triangles + cultural stepped gables (Hanseatic / Dutch VOC)
    for (const zSide of [-1, 1]) {
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-bw * 0.5, 0);
      gableShape.lineTo(bw * 0.5, 0);
      gableShape.lineTo(0, roofRise);
      gableShape.closePath();
      const gable = new THREE.Mesh(
        new THREE.ExtrudeGeometry(gableShape, {
          depth: 0.22,
          bevelEnabled: false,
        }),
        mWall
      );
      gable.position.set(0, roofBaseY - 0.04, zSide * (bd * 0.5 - 0.11));
      group.add(gable);

      if (
        (kit.roofStyle === "stepped_brick_gothic" ||
          kit.roofStyle === "dutch_stepped_neck_gable") &&
        zSide === 1
      ) {
        for (let stepIdx = 0; stepIdx < 4; stepIdx++) {
          const frac = stepIdx / 4;
          const sw = bw * (0.92 - frac * 0.68);
          const stepBlock = new THREE.Mesh(
            createChamferedBoxGeometry(sw, 0.34, 0.28, 0.018),
            kit.roofStyle === "dutch_stepped_neck_gable" && stepIdx === 3
              ? mQuoin
              : mWall
          );
          stepBlock.position.set(
            0,
            roofBaseY + 0.16 + stepIdx * (roofRise * 0.26),
            bd * 0.5 + 0.06
          );
          group.add(stepBlock);
        }
      }
    }

    if (archetype.hasHoistBeam) {
      const hoist = new THREE.Mesh(
        createChamferedBoxGeometry(0.16, 0.16, 1.15, 0.015),
        mTimber
      );
      hoist.position.set(0, roofBaseY + roofRise * 0.62, bd * 0.5 + 0.45);
      group.add(hoist);
    }
  }

  // 7. Chimney / Kiln / Foundry Flue Stack + Upgrade Level Wings
  if (archetype.hasChimneyOrFlue) {
    const stackH =
      blueprint.worldId === "woolwich" || blueprint.workshopKind === "power"
        ? 3.1
        : 1.75;
    const chimney = new THREE.Mesh(
      createChamferedBoxGeometry(0.68, stackH, 0.68, 0.025),
      mQuoin
    );
    chimney.position.set(-bw * 0.32, roofBaseY + stackH * 0.48, -bd * 0.26);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.24, 0.38, 10),
      mAccent
    );
    pot.position.set(-bw * 0.32, roofBaseY + stackH + 0.12, -bd * 0.26);
    group.add(chimney, pot);
  }

  if (level >= 2) {
    const leanTo = new THREE.Mesh(
      createChamferedBoxGeometry(0.85, bh * 0.62, bd * 0.58, 0.025),
      mWall
    );
    leanTo.position.set(-bw / 2 - 0.36, 0.34 + bh * 0.31, 0);
    group.add(leanTo);
  }
  if (level >= 3) {
    const banner = new THREE.Mesh(
      createChamferedBoxGeometry(0.12, 0.85, 0.52, 0.01),
      mAccent
    );
    banner.position.set(bw / 2 + 0.18, roofBaseY - 0.35, bd * 0.28);
    group.add(banner);
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material !== winMatLit && obj.material !== winMatDark) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return group;
}

// ============================================================================
// 5D. FELTED-MOCHI PERIOD HERD ANIMALS & MARITIME/LAND PROCESSION VEHICLES
// ============================================================================

function buildPeriodAnimalMesh(
  species: HistoricalCritterSpecies,
  coatHex: string,
  uniforms: SharedGouacheUniforms
): THREE.Group {
  const group = new THREE.Group();
  const mCoat = makeTinyGladeGouacheMaterial(coatHex, uniforms, {
    alphaTag: 0.85,
  });
  const mDark = makeTinyGladeGouacheMaterial("#463631", uniforms, {
    alphaTag: 0.85,
  });
  const isBird =
    species === "goose" || species === "duck" || species === "chicken";

  if (isBird) {
    addContactShadowPuddle(group, 0.22, 0.26);
    const body = new THREE.Mesh(
      buildFeltedMochiLobe(0.16, 0.14, 0.22, [0, 0.2, 0], [0, 0.2, 0]),
      mCoat
    );
    const neckH = species === "goose" ? 0.22 : 0.12;
    const head = new THREE.Mesh(
      buildFeltedMochiLobe(
        0.085,
        0.09,
        0.095,
        [0, 0.24 + neckH, 0.14],
        [0, 0.22, 0.05]
      ),
      mCoat
    );
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.08, 8),
      makeTinyGladeGouacheMaterial("#d99242", uniforms, { alphaTag: 0.85 })
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.23 + neckH, 0.24);
    group.add(body, head, beak);
  } else {
    const scale =
      species === "bactrian_camel"
        ? 1.38
        : species === "cattle" ||
            species === "ox" ||
            species === "water_buffalo" ||
            species === "dray_horse" ||
            species === "horse"
          ? 1.22
          : species === "donkey"
            ? 0.96
            : species === "dog"
              ? 0.62
              : 0.78;
    addContactShadowPuddle(group, 0.38 * scale, 0.58 * scale);

    const body = new THREE.Mesh(
      buildFeltedMochiLobe(
        0.28 * scale,
        0.25 * scale,
        0.48 * scale,
        [0, 0.56 * scale, 0],
        [0, 0.52 * scale, 0]
      ),
      mCoat
    );
    const head = new THREE.Mesh(
      buildFeltedMochiLobe(
        0.16 * scale,
        0.17 * scale,
        0.23 * scale,
        [0, 0.76 * scale, 0.48 * scale],
        [0, 0.62 * scale, 0.22 * scale]
      ),
      mCoat
    );
    group.add(body, head);

    if (species === "bactrian_camel") {
      for (const hz of [-0.16 * scale, 0.15 * scale]) {
        const hump = new THREE.Mesh(
          buildFeltedMochiLobe(
            0.14 * scale,
            0.18 * scale,
            0.14 * scale,
            [0, 0.84 * scale, hz],
            [0, 0.58 * scale, hz]
          ),
          mCoat
        );
        group.add(hump);
      }
    }

    for (const [lx, lz] of [
      [-0.16 * scale, -0.28 * scale],
      [0.16 * scale, -0.28 * scale],
      [-0.16 * scale, 0.28 * scale],
      [0.16 * scale, 0.28 * scale],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.055 * scale,
          0.045 * scale,
          0.46 * scale,
          8
        ),
        mDark
      );
      leg.position.set(lx, 0.23 * scale, lz);
      group.add(leg);
    }
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.position.y > 0.03) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return group;
}

function buildProcessionVesselOrVehicleMesh(
  kind: HistoricalVesselOrVehicleKind,
  uniforms: SharedGouacheUniforms
): THREE.Group {
  const group = new THREE.Group();
  const mWood = makeTinyGladeGouacheMaterial("#886243", uniforms);
  const mLightWood = makeTinyGladeGouacheMaterial("#b68f5e", uniforms);
  const mSail = makeTinyGladeGouacheMaterial("#efe6cf", uniforms);
  const mCrimson = makeTinyGladeGouacheMaterial("#b8483e", uniforms);
  const mMetal = makeTinyGladeGouacheMaterial("#4b5862", uniforms, {
    roughness: 0.62,
  });

  if (
    kind === "khufu_bipod_nile_boat" ||
    kind === "ming_caoyun_grain_barge" ||
    kind === "qin_wei_timber_barge" ||
    kind === "hanseatic_baltic_cog" ||
    kind === "venetian_lateen_galley" ||
    kind === "dutch_voc_east_indiaman" ||
    kind === "georgian_eic_indiaman" ||
    kind === "woolwich_thames_lighter"
  ) {
    const hullLen =
      kind === "venetian_lateen_galley"
        ? 11.5
        : kind === "dutch_voc_east_indiaman" || kind === "georgian_eic_indiaman"
          ? 10.2
          : 8.4;
    const hullW = kind === "venetian_lateen_galley" ? 2.1 : 2.8;
    const hull = new THREE.Mesh(
      createChamferedBoxGeometry(hullW, 1.15, hullLen, 0.16),
      mWood
    );
    hull.position.y = 0.35;
    const deck = new THREE.Mesh(
      createChamferedBoxGeometry(hullW * 0.88, 0.16, hullLen * 0.88, 0.04),
      mLightWood
    );
    deck.position.y = 0.96;
    group.add(hull, deck);

    if (kind === "khufu_bipod_nile_boat") {
      // Khufu Elkab rock-art A-frame bipod mast
      for (const sx of [-0.55, 0.55]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8),
          mLightWood
        );
        leg.position.set(sx * 0.5, 3.0, 0.4);
        leg.rotation.z = sx * 0.13;
        group.add(leg);
      }
      const sail = new THREE.Mesh(
        createChamferedBoxGeometry(2.6, 2.2, 0.08, 0.02),
        mSail
      );
      sail.position.set(0, 3.3, 0.55);
      group.add(sail);
    } else if (kind === "venetian_lateen_galley") {
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 4.8, 8),
        mLightWood
      );
      mast.position.set(0, 3.2, 0.6);
      // Triangular lateen sail + inclined antenna + crimson stern shade
      const yard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 6.8, 8),
        mLightWood
      );
      yard.position.set(0, 3.8, 0.4);
      yard.rotation.x = 0.72;
      const lateenShape = new THREE.Shape();
      lateenShape.moveTo(0, 0);
      lateenShape.lineTo(0, 3.4);
      lateenShape.lineTo(4.2, 1.2);
      lateenShape.closePath();
      const lateen = new THREE.Mesh(
        new THREE.ShapeGeometry(lateenShape),
        mSail
      );
      lateen.rotation.y = Math.PI / 2;
      lateen.position.set(0, 1.8, -1.5);
      const canopy = new THREE.Mesh(
        createChamferedBoxGeometry(1.9, 0.95, 2.4, 0.08),
        mCrimson
      );
      canopy.position.set(0, 1.5, -4.1);
      group.add(mast, yard, lateen, canopy);
    } else if (
      kind === "hanseatic_baltic_cog" ||
      kind === "dutch_voc_east_indiaman" ||
      kind === "georgian_eic_indiaman"
    ) {
      const masts = kind === "hanseatic_baltic_cog" ? [0] : [-2.4, 0.2, 2.6];
      for (const mz of masts) {
        const mast = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.11, 5.4, 8),
          mLightWood
        );
        mast.position.set(0, 3.5, mz);
        const sail = new THREE.Mesh(
          createChamferedBoxGeometry(2.9, 2.5, 0.1, 0.03),
          mSail
        );
        sail.position.set(0, 3.7, mz + 0.15);
        group.add(mast, sail);
      }
    } else if (kind === "ming_caoyun_grain_barge") {
      const cabin = new THREE.Mesh(
        createChamferedBoxGeometry(2.1, 1.25, 3.8, 0.08),
        mLightWood
      );
      cabin.position.set(0, 1.6, -0.4);
      group.add(cabin);
    }
  } else if (kind === "giza_wooden_sledge") {
    const sledge = buildTinyGladeCargoPropMesh(
      resolveCargoPropSpec("giza", "block"),
      uniforms
    );
    sledge.scale.setScalar(1.45);
    group.add(sledge);
  } else if (kind === "silk_bactrian_caravan") {
    const camel = buildPeriodAnimalMesh("bactrian_camel", "#b58354", uniforms);
    const baleL = buildTinyGladeCargoPropMesh(
      resolveCargoPropSpec("silk", "caravan"),
      uniforms
    );
    baleL.position.set(-0.38, 0.88, 0);
    const baleR = baleL.clone();
    baleR.position.set(0.38, 0.88, 0);
    group.add(camel, baleL, baleR);
  } else if (kind === "postwar_1965_sedan") {
    const car = buildTinyGladeCargoPropMesh(
      resolveCargoPropSpec("toyota", "car"),
      uniforms
    );
    car.scale.setScalar(2.2);
    group.add(car);
  } else if (kind === "toyota_kanban_trolley_train") {
    for (const tz of [0, -1.5, -3.0]) {
      const deck = new THREE.Mesh(
        createChamferedBoxGeometry(0.95, 0.12, 1.2, 0.02),
        mMetal
      );
      deck.position.set(0, 0.24, tz);
      const bin = buildTinyGladeCargoPropMesh(
        resolveCargoPropSpec("toyota", "parts"),
        uniforms
      );
      bin.position.set(0, 0.3, tz);
      group.add(deck, bin);
    }
  } else {
    // Wooden dray cart
    const bed = new THREE.Mesh(
      createChamferedBoxGeometry(1.4, 0.22, 2.2, 0.03),
      mWood
    );
    bed.position.y = 0.56;
    group.add(bed);
    for (const sx of [-0.76, 0.76]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.1, 14),
        mLightWood
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.46, 0);
      group.add(wheel);
    }
  }

  return group;
}

// ============================================================================
// 5E. LIVE THREE.JS FACTORY SCENE INSTANCE (SYNCED TO ENGINE GameState)
// ============================================================================

export interface TinyGladeFactorySceneOptions {
  /** Render surrounding historical district buildings & context monuments (default true). */
  includeSurroundings?: boolean;
  /** Render period herds & land/water processions (default true). */
  includeHerdsAndProcessions?: boolean;
}

export interface TinyGladeFactorySceneSystem {
  root: THREE.Group;
  profile: TinyGladeFactoryWorldProfile;
  scenario: Scenario;
  /** Reconciles constructed/upgraded/dismantled FactoryNodes, active cargo routes & in-flight carrier packets. */
  syncState: (gameState: GameState) => void;
  /** Freeze-safe frame update (`dt = clamp(frozenElapsed - lastElapsed, 0, 0.1)`). */
  update: (
    frozenElapsed: number,
    gameState?: GameState,
    atmosphere?: FactoryAtmosphereInput
  ) => void;
  dispose: () => void;
}

interface ActiveCarrierActor {
  key: string;
  worker: RobloxFactoryWorkerInstance;
  cargoItem: string;
}

export function createTinyGladeFactoryScene(
  parentScene: THREE.Scene | THREE.Group,
  scenarioOrWorldId: Scenario | FactoryWorldId | string,
  options?: TinyGladeFactorySceneOptions
): TinyGladeFactorySceneSystem {
  const profile = getTinyGladeFactoryWorldProfile(scenarioOrWorldId);
  const { scenario, kit, outfits, ecology } = profile;
  const uniforms = createSharedGouacheUniforms(scenario);
  const art = worldArt(scenario);

  const root = new THREE.Group();
  root.name = `TinyGladeFactoryWorld_${profile.worldId}`;
  parentScene.add(root);

  const houses = landscapeBuildings(scenario);

  // 1. Sculpted terrain mesh with Miyazaki-16 vertex colors
  const terrainGeo = new THREE.PlaneGeometry(360, 360, 144, 144);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const cGround = new THREE.Color(art.ground);
  const cYard = new THREE.Color(art.yard);
  const cQuay = new THREE.Color(surfaces.quay);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z, scenario, houses);
    pos.setY(i, y);
    tmpColor.copy(cGround);
    if (Math.abs(x) < 66 && z > -24 && z < 66) {
      tmpColor.lerp(cYard, 0.72);
    }
    if (scenario.water) {
      const [west, east] = riverBanks(z, scenario);
      if (Math.min(Math.abs(x - west), Math.abs(x - east)) < 8 && y > -0.5) {
        tmpColor.lerp(cQuay, 0.75);
      }
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // 2. Calm shoreline-meniscus waterways (primary river + district basins + bridges)
  const waterMat = makeCalmMeniscusWaterMaterial(art.water, uniforms);
  if (scenario.water) {
    const [w0, e0] = riverBanks(0, scenario);
    const riverPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(24, e0 - w0 + 16), 360),
      waterMat
    );
    riverPlane.rotation.x = -Math.PI / 2;
    riverPlane.position.set((w0 + e0) / 2, -0.35, 0);
    root.add(riverPlane);
  }
  for (const basin of districtWater(scenario)) {
    const wMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(basin.w, basin.d),
      waterMat
    );
    wMesh.rotation.x = -Math.PI / 2;
    wMesh.position.set(basin.x, -0.32, basin.z);
    root.add(wMesh);
  }
  const bridgeMat = makeTinyGladeGouacheMaterial(kit.quoinColor, uniforms);
  for (const b of districtBridges(scenario)) {
    const bridge = new THREE.Mesh(
      createChamferedBoxGeometry(b.w, 0.65, b.d, 0.06),
      bridgeMat
    );
    bridge.position.set(b.x, 0.75, b.z);
    bridge.castShadow = true;
    bridge.receiveShadow = true;
    root.add(bridge);
  }

  // 3. Permanent rest gardens (siteObstacles) & Giza Khufu pyramid landmark
  const restGroup = new THREE.Group();
  for (const obs of siteObstacles) {
    const pad = new THREE.Mesh(
      createChamferedBoxGeometry(obs.w - 0.8, 0.14, obs.d - 0.8, 0.04),
      makeTinyGladeGouacheMaterial(art.meadow, uniforms)
    );
    pad.position.set(
      obs.x,
      terrainHeight(obs.x, obs.z, scenario, houses) + 0.07,
      obs.z
    );
    pad.receiveShadow = true;
    restGroup.add(pad);
  }
  root.add(restGroup);

  let gizaCasingOverlay: THREE.Mesh | null = null;
  if (profile.worldId === "giza" && (options?.includeSurroundings ?? true)) {
    const pyY = terrainHeight(
      gizaSite.pyramid.x,
      gizaSite.pyramid.z,
      scenario,
      houses
    );
    const corePyramid = new THREE.Mesh(
      new THREE.ConeGeometry(34, 29, 4),
      makeTinyGladeGouacheMaterial("#dfd1b2", uniforms)
    );
    corePyramid.rotation.y = Math.PI / 4;
    corePyramid.position.set(gizaSite.pyramid.x, pyY + 14.5, gizaSite.pyramid.z);
    corePyramid.castShadow = true;
    corePyramid.receiveShadow = true;

    gizaCasingOverlay = new THREE.Mesh(
      new THREE.ConeGeometry(34.6, 29.5, 4),
      makeTinyGladeGouacheMaterial("#f6f1e1", uniforms, { roughness: 0.76 })
    );
    gizaCasingOverlay.rotation.y = Math.PI / 4;
    gizaCasingOverlay.position.set(
      gizaSite.pyramid.x,
      pyY + 14.75,
      gizaSite.pyramid.z
    );
    gizaCasingOverlay.visible = false;
    root.add(corePyramid, gizaCasingOverlay);

    for (const q of gizaSite.queens) {
      const qp = new THREE.Mesh(
        new THREE.ConeGeometry(5.6, 4.8, 4),
        makeTinyGladeGouacheMaterial("#e6dac0", uniforms)
      );
      qp.rotation.y = Math.PI / 4;
      qp.position.set(
        q.x,
        terrainHeight(q.x, q.z, scenario, houses) + 2.4,
        q.z
      );
      qp.castShadow = true;
      root.add(qp);
    }
  }

  // 4. Period Herds & Land/Water Processions
  const animatedHerdItems: {
    mesh: THREE.Group;
    home: [number, number];
    to?: [number, number];
    phase: number;
  }[] = [];

  const animatedProcessions: {
    spec: WorldProcessionRouteSpec;
    cumulativeLengths: number[];
    totalLength: number;
    leadMesh: THREE.Group;
    escorts: RobloxFactoryWorkerInstance[];
  }[] = [];

  if (options?.includeHerdsAndProcessions ?? true) {
    let rngSeed = 109 + scenario.rank;
    const nextRand = () => {
      rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
      return rngSeed / 4294967296;
    };

    for (const cluster of ecology.herds) {
      for (let i = 0; i < cluster.count; i++) {
        const ax = cluster.center[0] + (nextRand() - 0.5) * cluster.spread * 2;
        const az = cluster.center[1] + (nextRand() - 0.5) * cluster.spread * 2;
        const coat = cluster.coatColors[i % cluster.coatColors.length];
        const animalMesh = buildPeriodAnimalMesh(
          cluster.species,
          coat,
          uniforms
        );
        const ay = Math.max(0, terrainHeight(ax, az, scenario, houses));
        animalMesh.position.set(ax, ay, az);
        animalMesh.rotation.y = nextRand() * Math.PI * 2;
        root.add(animalMesh);
        animatedHerdItems.push({
          mesh: animalMesh,
          home: [ax, az],
          to:
            i < cluster.walkers
              ? [ax + (nextRand() - 0.5) * 8, az + (nextRand() - 0.5) * 8]
              : undefined,
          phase: nextRand() * 10,
        });
      }
    }

    for (const proc of ecology.processions) {
      const lengths = [0];
      for (let i = 1; i <= proc.loop.length; i++) {
        const [x0, z0] = proc.loop[i - 1];
        const [x1, z1] = proc.loop[i % proc.loop.length];
        lengths.push(lengths[i - 1] + Math.hypot(x1 - x0, z1 - z0));
      }
      const leadMesh = buildProcessionVesselOrVehicleMesh(
        proc.vehicleOrVessel,
        uniforms
      );
      root.add(leadMesh);

      const escorts: RobloxFactoryWorkerInstance[] = [];
      for (let e = 0; e < proc.escortWorkers; e++) {
        const worker = buildRobloxFactoryWorker(
          e === 0 ? outfits.porter : outfits.worker,
          uniforms
        );
        root.add(worker.root);
        escorts.push(worker);
      }
      animatedProcessions.push({
        spec: proc,
        cumulativeLengths: lengths,
        totalLength: Math.max(1, lengths[lengths.length - 1]),
        leadMesh,
        escorts,
      });
    }
  }

  // 5. Dynamic Yard Containers (Workshops, Stacked Yard Dressing, Route Lines, Active Packet Porters)
  const workshopsGroup = new THREE.Group();
  const dressingGroup = new THREE.Group();
  const routesGroup = new THREE.Group();
  const carriersGroup = new THREE.Group();
  root.add(workshopsGroup, dressingGroup, routesGroup, carriersGroup);

  const nodeMeshes = new Map<
    number,
    { signature: string; group: THREE.Group; workers: RobloxFactoryWorkerInstance[] }
  >();
  const carrierPool = new Map<string, ActiveCarrierActor>();
  let lastRouteTopology = "";
  let lastElapsed = 0;

  function syncState(g: GameState): void {
    if (gizaCasingOverlay) {
      gizaCasingOverlay.visible = g.completed || g.stage >= 3;
    }

    // Reconcile buildings
    const liveIds = new Set(g.nodes.map((n) => n.id));
    for (const [id, entry] of nodeMeshes.entries()) {
      if (!liveIds.has(id)) {
        workshopsGroup.remove(entry.group);
        nodeMeshes.delete(id);
      }
    }

    for (const n of g.nodes) {
      const sig = `${n.type}:${n.level}:${n.x}:${n.z}:${n.rotation}`;
      const existing = nodeMeshes.get(n.id);
      if (existing && existing.signature === sig) continue;
      if (existing) workshopsGroup.remove(existing.group);

      const b = definition(scenario, n);
      const bp = resolveWorkshopBlueprint(scenario, b);
      const meshGroup = buildTinyGladeWorkshopMesh(bp, uniforms, n.level);
      const groundY = terrainHeight(n.x, n.z, scenario, houses);
      meshGroup.position.set(n.x, Math.max(0, groundY), n.z);
      meshGroup.rotation.y = (n.rotation * Math.PI) / 2;

      const stationWorkers: RobloxFactoryWorkerInstance[] = [];
      const crewCount = Math.min(3, b.workers * n.level);
      for (let c = 0; c < crewCount; c++) {
        const w = buildRobloxFactoryWorker(
          b.kind === "dispatch" ? outfits.clerk : outfits.worker,
          uniforms
        );
        w.root.position.set(
          (c - (crewCount - 1) / 2) * 1.15,
          0,
          bp.footprint[1] / 2 + 0.95
        );
        meshGroup.add(w.root);
        stationWorkers.push(w);
      }

      workshopsGroup.add(meshGroup);
      nodeMeshes.set(n.id, {
        signature: sig,
        group: meshGroup,
        workers: stationWorkers,
      });
    }

    // Rebuild cobblestone cargo route ribbons & workshop perimeter cargo stacks when topology changes
    const routeTopology =
      g.nodes.map((n) => `${n.id}:${n.x}:${n.z}:${n.rotation}:${n.level}`).join("|") +
      "#" +
      g.links.map((l) => `${l.id}:${l.from}->${l.to}:${l.enabled}`).join("|");

    if (routeTopology !== lastRouteTopology) {
      lastRouteTopology = routeTopology;
      routesGroup.clear();
      dressingGroup.clear();

      const cobbleMat = makeTinyGladeGouacheMaterial(kit.cobbleColor, uniforms);
      for (const l of g.links) {
        if (!l.enabled) continue;
        const a = g.nodes.find((n) => n.id === l.from);
        const b = g.nodes.find((n) => n.id === l.to);
        if (!a || !b) continue;
        const path = cargoPath(g, scenario, a, b);
        for (let i = 1; i < path.points.length; i++) {
          const [x0, z0] = path.points[i - 1];
          const [x1, z1] = path.points[i];
          const segLen = Math.hypot(x1 - x0, z1 - z0);
          if (segLen < 0.05) continue;
          const mx = (x0 + x1) / 2;
          const mz = (z0 + z1) / 2;
          const stone = new THREE.Mesh(
            createChamferedBoxGeometry(0.95, 0.06, segLen + 0.2, 0.015),
            cobbleMat
          );
          stone.position.set(
            mx,
            Math.max(0, terrainHeight(mx, mz, scenario, houses)) + 0.03,
            mz
          );
          stone.rotation.y = Math.atan2(x1 - x0, z1 - z0);
          stone.receiveShadow = true;
          routesGroup.add(stone);
        }
      }

      // Workshop side-stacked input/output cargo dressing
      for (const d of workshopDressing(g, scenario).slice(0, 80)) {
        const fallbackItem = Object.keys(scenario.items)[0] ?? scenario.goal;
        const propMesh = buildTinyGladeCargoPropMesh(
          resolveCargoPropSpec(scenario, fallbackItem),
          uniforms
        );
        propMesh.position.set(
          d.x,
          Math.max(0, terrainHeight(d.x, d.z, scenario, houses)) +
            groundOffset(d.asset, d.scale) * 0.05,
          d.z
        );
        propMesh.rotation.y = d.rotation;
        propMesh.scale.setScalar(Math.max(0.75, d.scale));
        dressingGroup.add(propMesh);
      }
    }
  }

  function sampleLoop(
    loop: [number, number][],
    lengths: number[],
    total: number,
    dist: number
  ): [number, number, number] {
    const u = ((dist % total) + total) % total;
    let k = 1;
    while (k < lengths.length - 1 && lengths[k] < u) k++;
    const [x0, z0] = loop[k - 1];
    const [x1, z1] = loop[k % loop.length];
    const t =
      (u - lengths[k - 1]) / Math.max(0.001, lengths[k] - lengths[k - 1]);
    return [
      x0 + (x1 - x0) * t,
      z0 + (z1 - z0) * t,
      Math.atan2(x1 - x0, z1 - z0),
    ];
  }

  function update(
    frozenElapsed: number,
    gameState?: GameState,
    atmosphere?: FactoryAtmosphereInput
  ): void {
    const dt = Math.max(0, Math.min(0.1, frozenElapsed - lastElapsed));
    lastElapsed = frozenElapsed;
    uniforms.uTime.value = frozenElapsed;

    if (atmosphere) {
      if (atmosphere.sunDirection) {
        uniforms.uSunDir.value.copy(atmosphere.sunDirection).normalize();
      }
      if (atmosphere.sunColor) uniforms.uSunColor.value.copy(atmosphere.sunColor);
      if (atmosphere.skyTopColor)
        uniforms.uSkyColor.value.copy(atmosphere.skyTopColor);
      if (atmosphere.timeOfDay !== undefined) {
        uniforms.uTimeOfDay.value = atmosphere.timeOfDay;
      }
    }

    if (gameState) {
      syncState(gameState);

      // Animate workshop station crews
      for (const [id, entry] of nodeMeshes.entries()) {
        const node = gameState.nodes.find((n) => n.id === id);
        const busy = node?.status === "Producing" || node?.status === "Receiving";
        entry.workers.forEach((w, idx) => {
          w.updatePose(
            frozenElapsed,
            busy && !gameState.paused ? 0.35 : 0,
            false,
            id * 0.7 + idx * 1.3
          );
        });
      }

      // Animate live carrier porters & cargo props along every active route packet
      const usedKeys = new Set<string>();
      for (const link of gameState.links) {
        const a = gameState.nodes.find((n) => n.id === link.from);
        const b = gameState.nodes.find((n) => n.id === link.to);
        if (!a || !b) continue;
        const path = cargoPath(gameState, scenario, a, b);
        if (!path.clear || path.points.length < 2) continue;

        link.packets.forEach((pkt, pIdx) => {
          const key = `${link.id}:${pIdx}:${pkt.item}`;
          usedKeys.add(key);
          let actor = carrierPool.get(key);
          if (!actor || actor.cargoItem !== pkt.item) {
            if (actor) carriersGroup.remove(actor.worker.root);
            const worker = buildRobloxFactoryWorker(outfits.porter, uniforms);
            const prop = buildTinyGladeCargoPropMesh(
              resolveCargoPropSpec(scenario, pkt.item),
              uniforms
            );
            worker.cargoSocket.add(prop);
            carriersGroup.add(worker.root);
            actor = { key, worker, cargoItem: pkt.item };
            carrierPool.set(key, actor);
          }
          const frac =
            1 - Math.max(0, Math.min(1, pkt.remaining / Math.max(0.1, pkt.duration)));
          const [px, pz] = cargoPosition(path, frac);
          const [nx, nz] = cargoPosition(path, Math.min(1, frac + 0.03));
          const gy = Math.max(0, terrainHeight(px, pz, scenario, houses));
          actor.worker.root.position.set(px, gy, pz);
          if (Math.hypot(nx - px, nz - pz) > 1e-4) {
            actor.worker.root.rotation.y = Math.atan2(nx - px, nz - pz);
          }
          actor.worker.updatePose(
            frozenElapsed,
            gameState.paused ? 0 : 1.45,
            true,
            link.id * 0.9 + pIdx
          );
        });
      }

      for (const [k, actor] of carrierPool.entries()) {
        if (!usedKeys.has(k)) {
          carriersGroup.remove(actor.worker.root);
          carrierPool.delete(k);
        }
      }
    }

    // Animate surrounding herds (gentle stop-and-go grazing & walking)
    if (dt >= 0) {
      for (const h of animatedHerdItems) {
        if (!h.to) continue;
        const u = 0.5 - 0.5 * Math.cos(frozenElapsed * 0.32 + h.phase);
        const x = h.home[0] + (h.to[0] - h.home[0]) * u;
        const z = h.home[1] + (h.to[1] - h.home[1]) * u;
        h.mesh.position.set(
          x,
          Math.max(0, terrainHeight(x, z, scenario, houses)),
          z
        );
        h.mesh.rotation.y = Math.atan2(
          h.to[0] - h.home[0],
          h.to[1] - h.home[1]
        );
      }

      // Animate land & water processions
      for (const p of animatedProcessions) {
        const d = frozenElapsed * p.spec.speed + p.spec.phase * 6;
        const [vx, vz, heading] = sampleLoop(
          p.spec.loop,
          p.cumulativeLengths,
          p.totalLength,
          d
        );
        const vy =
          p.spec.domain === "water"
            ? -0.35 + Math.sin(frozenElapsed * 1.4 + p.spec.phase) * 0.04
            : Math.max(0, terrainHeight(vx, vz, scenario, houses));
        p.leadMesh.position.set(vx, vy, vz);
        p.leadMesh.rotation.y = heading;

        p.escorts.forEach((escort, idx) => {
          const [ex, ez, eHeading] = sampleLoop(
            p.spec.loop,
            p.cumulativeLengths,
            p.totalLength,
            d + 2.2 + idx * 1.25
          );
          const side = (idx % 2 === 0 ? 1 : -1) * 0.85;
          const wx = ex + Math.cos(eHeading) * side;
          const wz = ez - Math.sin(eHeading) * side;
          const wy =
            p.spec.domain === "water"
              ? vy + 1.04
              : Math.max(0, terrainHeight(wx, wz, scenario, houses));
          escort.root.position.set(wx, wy, wz);
          escort.root.rotation.y = eHeading;
          escort.updatePose(frozenElapsed, p.spec.speed, false, idx * 1.1);
        });
      }
    }
  }

  function dispose(): void {
    parentScene.remove(root);
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }

  return {
    root,
    profile,
    scenario,
    syncState,
    update,
    dispose,
  };
}
