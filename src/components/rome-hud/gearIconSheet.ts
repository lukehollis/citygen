// The gear icon sheet: one cell for every wearable piece, drawn from the very meshes the figure wears
// (the wardrobe stage renders them; `scripts/bake_roman_gear_icons.ts` packs them). A piece's icon can
// therefore never show something other than what is put on. No three.js here: the HUD reads this.
import { withBasePath } from "@/lib/appBasePath";
import { GEAR_SHEET_HASH } from "./iconAtlasVersions";
import type {
  ChestArmorId,
  FootArmorId,
  GearItemId,
  HelmetId,
  LegArmorId,
  OffHandId,
  WeaponId,
} from "./combatCatalog";

export const WARDROBE_WEAPON_IDS: readonly WeaponId[] = [
  "gladius_pompeii",
  "gladius_hispaniensis",
  "spatha",
  "pugio",
  "hasta",
  "pilum",
  "trident",
  "sica",
  "dolabra",
  "arcus",
  "rudis",
];
export const WARDROBE_OFFHAND_IDS: readonly OffHandId[] = ["scutum_imperial", "scutum_praetorian", "parma_gladiator", "retiarius_net"];
export const WARDROBE_HELMET_IDS: readonly HelmetId[] = ["galea_montefortino", "galea_imperialis", "galea_centurionis", "cassis_murmillo", "cassis_thraex"];
export const WARDROBE_CHEST_IDS: readonly ChestArmorId[] = ["subarmalis", "lorica_hamata", "lorica_segmentata", "lorica_squamata", "lorica_musculata"];
export const WARDROBE_LEG_IDS: readonly LegArmorId[] = ["balteus_gladiator", "cingulum_militare", "ocreae_cuisses", "pteryges_imperator"];
export const WARDROBE_FOOT_IDS: readonly FootArmorId[] = ["caligae", "fasciae_perones", "ocreae_ferreae", "ocreae_aureae"];

/** Every wearable piece, in the order the icon sheet is packed. */
export const WARDROBE_GEAR_IDS: readonly GearItemId[] = [
  ...WARDROBE_WEAPON_IDS,
  ...WARDROBE_OFFHAND_IDS,
  ...WARDROBE_HELMET_IDS,
  ...WARDROBE_CHEST_IDS,
  ...WARDROBE_LEG_IDS,
  ...WARDROBE_FOOT_IDS,
];

export const GEAR_ICON_SHEET = {
  // ?v= changes with every bake, so a cached old sheet never shows after a deploy
  url: withBasePath(`/worlds/cities/item-icons/roman-gear-icons.webp?v=${GEAR_SHEET_HASH}`),
  cols: 11,
  rows: Math.ceil(WARDROBE_GEAR_IDS.length / 11),
  cellSize: 192,
} as const;

const GEAR_CELL: Record<string, { col: number; row: number }> = Object.fromEntries(
  WARDROBE_GEAR_IDS.map((id, i) => [id, { col: i % GEAR_ICON_SHEET.cols, row: Math.floor(i / GEAR_ICON_SHEET.cols) }])
);

export function getGearIconCell(id: string): { col: number; row: number } | null {
  return GEAR_CELL[id] ?? null;
}

/**
 * The one word a piece goes by on a small card. Taking the first word of the full name gave two cards
 * called "Gladius" and three called "Gladiator"; these are each piece's own name.
 */
export const GEAR_SHORT_NAME: Record<GearItemId, string> = {
  gladius_pompeii: "Gladius",
  gladius_hispaniensis: "Hispaniensis",
  spatha: "Spatha",
  pugio: "Pugio",
  hasta: "Hasta",
  pilum: "Pilum",
  trident: "Fuscina",
  sica: "Sica",
  dolabra: "Dolabra",
  arcus: "Arcus",
  rudis: "Rudis",
  scutum_imperial: "Scutum",
  scutum_praetorian: "Praetorian",
  parma_gladiator: "Parma",
  retiarius_net: "Rete",
  galea_montefortino: "Montefortino",
  galea_imperialis: "Gallic",
  galea_centurionis: "Centurion",
  cassis_murmillo: "Murmillo",
  cassis_thraex: "Thraex",
  subarmalis: "Subarmalis",
  lorica_hamata: "Hamata",
  lorica_segmentata: "Segmentata",
  lorica_squamata: "Squamata",
  lorica_musculata: "Musculata",
  balteus_gladiator: "Balteus",
  cingulum_militare: "Cingulum",
  ocreae_cuisses: "Cuisses",
  pteryges_imperator: "Pteryges",
  caligae: "Caligae",
  fasciae_perones: "Fasciae",
  ocreae_ferreae: "Ocreae",
  ocreae_aureae: "Gilt ocreae",
};
