// Central Tiny Glade Art Database — Shared Type Contracts & Registry Interfaces
// Unifies Roman & multi-culture hero monuments, vernacular urban blocks, generic landmark archetypes,
// procedural street/port props, watercraft, Mediterranean flora, and Roblox-x-Tiny-Glade citizen wardrobes
// across Mused Cities (`/rome`), Villa Estates (`/`), Factory Simulators, and the Art DB Inspector (`/art-db`).

import type { BufferGeometry } from "three";
import type { V2 } from "@/worlds/cities/engine/geo";
import type { Ground } from "@/worlds/cities/engine/ground";
import type { HouseInfo, DistrictCtx } from "@/worlds/cities/engine/houses";
import type { Placed } from "@/worlds/cities/engine/landmarks";
import type { Palette } from "@/worlds/cities/engine/palette";
import type { Rng } from "@/worlds/cities/engine/rng";
import type { Solid } from "@/worlds/cities/engine/solids";
import type {
  Culture,
  Landmark,
  LandmarkType,
  Order,
  TreeKind,
} from "@/worlds/cities/engine/types";

export type ArtAssetCategory =
  | "monument"
  | "archetype"
  | "vernacular"
  | "prop"
  | "watercraft"
  | "flora"
  | "character"
  | "linear";

export interface TinyGladeAuditRecord {
  passed: boolean;
  auditedBy: string;
  vertexCount: number;
  triangleCount: number;
  zeroNaN: boolean;
  grounded: boolean;
  footprintBounded: boolean;
  tinyGladeScore: number; // 1..10 craft score verified by independent critic
  notes: string;
}

export interface TinyGladeArtAssetMeta {
  /** Globally unique ID in the Central Art Database, e.g. `monument:rome:a3-colosseum` */
  id: string;
  /** Human-readable display title */
  title: string;
  /** Classical Latin or period vernacular term */
  latinName: string;
  category: ArtAssetCategory;
  culture: Culture;
  /** Historical lifespan `[fromYear, toYear]` (negative = BCE, e.g. `[-27, 476]`) */
  eraSpan: [number, number];
  /** Exact `rome.json` (or other city plan) `Landmark.id` entries overridden by this blueprint */
  landmarkIds?: string[];
  /** Nominal bounding envelope `[lengthM, widthM, heightM]` for preview & clearance audits */
  dimensionsM: [number, number, number];
  /** Primary historical materials rendered in Tiny Glade gouache shaders */
  materials: string[];
  /** Specific Tiny Glade craft details sculpted on this asset */
  tinyGladeDetails: string[];
  /** Real archaeological, epigraphic, or scholarly comparanda citations */
  historicalSources: string[];
  /** Region / hill / district tag within Rome (e.g. `Forum Romanum`, `Palatine`, `Campus Martius`, `Subura`) */
  districtTag: string;
  /** Populated and verified during Phase 4 independent critic review */
  audit?: TinyGladeAuditRecord;
}

export interface MonumentBuildCtx {
  p: Placed;
  pal: Palette;
  culture: Culture;
  lm?: Landmark;
  rng: Rng;
  order: Order;
  marble: string;
  stone: string;
  brick: string;
  plaster: string;
  roof: string;
}

export interface QuayPlan {
  edge: number;
  yard: number;
  cranes: number[];
  /** the quay deck's height above the monument's ground */
  top: number;
}

export interface MonumentBlueprint {
  meta: TinyGladeArtAssetMeta;
  /** Builds Tiny Glade `Solid[]` in the monument's `Placed` coordinate frame (`p.c`, `p.L`, `p.W`, `p.H`, `p.rot`, `p.y`) */
  build: (ctx: MonumentBuildCtx) => Solid[];
  /**
   * Harbours: where this builder's own quay stands in its frame (u along the bank, +v toward the water), so the
   * city's props (cranes, cargo, carts) stand on its real quay and its own work yards rather than the generic plan's.
   * edge: the v of the river wall's top; yard: the v of the haul road between the yards and the warehouses; cranes:
   * the u of each crane stance on the quay.
   */
  quay?: (L: number, W: number, H: number) => QuayPlan;
}

export interface LinearSample {
  p: V2;
  dir: V2;
  y: number;
}

export interface LinearMonumentBlueprint {
  meta: TinyGladeArtAssetMeta;
  linearKind: "bridge" | "aqueduct" | "mole" | "wall_gate";
  /** Matches `Landmark.id` (or `'*'` fallback for generic Roman bridges/aqueducts) */
  landmarkIds: string[];
  buildLinear: (
    samples: LinearSample[],
    width: number,
    height: number,
    pal: Palette,
    rng: Rng,
    lm?: Landmark
  ) => Solid[];
}

export interface ArchetypeBlueprint {
  meta: TinyGladeArtAssetMeta;
  landmarkTypes: LandmarkType[];
  cultures: Culture[];
  /** Optional predicate on `Landmark` (e.g. style/era/size filter) */
  matches?: (lm: Landmark | undefined, culture: Culture, p: Placed) => boolean;
  priority: number;
  build: (ctx: MonumentBuildCtx) => Solid[];
}

export interface VernacularBuildCtx {
  c: V2;
  w: number;
  d: number;
  rot: number;
  front: V2;
  y: number;
  /** Construction year of this specific building, used for historical eligibility. */
  year: number;
  floors: number;
  floorH: number;
  wealth: number;
  density: number;
  use: string;
  trade?: string;
  shop: boolean;
  terrace: boolean;
  wallColor: string;
  roofColor: string;
  pal: Palette;
  culture: Culture;
  districtCtx: DistrictCtx;
  ground: Ground;
  rng: Rng;
  info: HouseInfo;
}

export interface VernacularBlueprint {
  meta: TinyGladeArtAssetMeta;
  cultures: Culture[];
  /** Returns true when this vernacular archetype fits a given urban lot */
  matches: (ctx: VernacularBuildCtx) => boolean;
  /** Relative selection weight among matching vernacular archetypes on a street */
  weight: number;
  /** Emits the building's `Solid[]` (plus optional chimney top world coordinates for feathered smoke) */
  build: (ctx: VernacularBuildCtx) => {
    solids: Solid[];
    chimneys?: [number, number, number][];
    /** What stands for the building at distance (`lod: 'far'` solids). Without it the house generator draws one
     * house-sized block under the main roof, which is wrong for anything that is not house-shaped (a tower). */
    farHull?: Solid[];
  };
}

export type UrbanPropSlot =
  | "forum"
  | "street"
  | "market"
  | "quay"
  | "yard"
  | "bath"
  | "sacred"
  | "construction"
  | "river";

export interface UrbanPropBlueprint {
  meta: TinyGladeArtAssetMeta;
  /** Maps onto Mused `PROP_KINDS` key (e.g. `'corbita'`, `'fountain'`, `'stall-linen'`) OR adds a new prop kind */
  propKindId: string;
  slot: UrbanPropSlot;
  floatOnWater?: boolean;
  castShadow?: boolean;
  viewDistanceM: number;
  /** Procedural Tiny Glade `BufferGeometry` with `position`, `color` (linear/sRGB floats), `aGlow`, `aPropUv`, and normals */
  buildGeometry: (variant?: number) => BufferGeometry;
}

export interface FloraSpeciesBlueprint {
  meta: TinyGladeArtAssetMeta;
  treeKind: TreeKind;
  /** Procedural pillowy spherical-normal Tiny Glade tree/shrub/ivy/moss geometry */
  buildGeometry: (variant: number, lod: number) => BufferGeometry;
}

export interface CharacterWardrobeBlueprint {
  meta: TinyGladeArtAssetMeta;
  /** Maps to Mused `public/worlds/cities/characters/index.json` ID (e.g. `'roman-plebeian-f'`) */
  musedCharacterId: string;
  /** Maps to our R15 `RomanRoleId` rig (`'vilicus' | 'vilica' | 'dominus' | ...`) for close-up hero/tour spawning */
  r15RoleId:
    | "vilicus"
    | "vilica"
    | "vindemiator"
    | "agricola"
    | "cellarius"
    | "aquaria"
    | "pastor"
    | "bubulcus"
    | "dominus"
    | "puella";
  body: "male" | "female" | "child";
  socialClass: "senatorial" | "equestrian" | "citizen" | "plebeian" | "artisan" | "sacred" | "military" | "servile";
  garmentSummary: string;
  palette: {
    tunicHex: string;
    overgarmentHex: string;
    trimHex: string;
    headwearHex: string;
    footwearHex: string;
    hairHex: string;
  };
  signatureProp: string;
  /** Typical Roman districts/landmarks frequented by this citizen archetype */
  haunts: string[];
}
