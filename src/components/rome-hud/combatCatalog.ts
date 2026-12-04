// Historical Roman weapons, shields, 4-slot Minecraft-style armor, gladiator classes,
// and Colosseum arena waves for the Tiny Glade x Roblox/Minecraft combat system.
import type { RomanRoleId } from "@/scene/romanCharacterRig";
import type { IconName } from "./icons";

export type ArmorSlot = "head" | "chest" | "legs" | "feet";
export type EquipmentSlot = ArmorSlot | "offHand";

export type WeaponKind =
  | "sword"
  | "dagger"
  | "spear"
  | "javelin"
  | "trident"
  | "curved"
  | "axe"
  | "bow"
  | "wooden";

export type WeaponId =
  | "gladius_pompeii"
  | "gladius_hispaniensis"
  | "spatha"
  | "pugio"
  | "hasta"
  | "pilum"
  | "trident"
  | "sica"
  | "dolabra"
  | "arcus"
  | "rudis";

export type OffHandId =
  | "scutum_imperial"
  | "scutum_praetorian"
  | "parma_gladiator"
  | "retiarius_net";

export type HelmetId =
  | "galea_montefortino"
  | "galea_imperialis"
  | "galea_centurionis"
  | "cassis_murmillo"
  | "cassis_thraex";

export type ChestArmorId =
  | "subarmalis"
  | "lorica_hamata"
  | "lorica_segmentata"
  | "lorica_squamata"
  | "lorica_musculata";

export type LegArmorId =
  | "balteus_gladiator"
  | "cingulum_militare"
  | "ocreae_cuisses"
  | "pteryges_imperator";

export type FootArmorId =
  | "caligae"
  | "fasciae_perones"
  | "ocreae_ferreae"
  | "ocreae_aureae";

export type ArmorItemId = HelmetId | ChestArmorId | LegArmorId | FootArmorId;
export type GearItemId = WeaponId | OffHandId | ArmorItemId;

export interface RomanWeaponDef {
  id: WeaponId;
  name: string;
  latin: string;
  kind: WeaponKind;
  icon: IconName;
  damage: number;
  /** Swing cooldown in seconds (Minecraft-style attack recharge bar). */
  cooldown: number;
  /** Melee strike reach in meters. */
  reach: number;
  /** Horizontal knockback impulse in m/s. */
  knockback: number;
  /** Horizontal half-angle arc in radians (wider for cleaving blades, narrower for spears). */
  arcRad: number;
  /** Bonus damage fraction that bypasses enemy shields (0..1; Sica & Dolabra excel). */
  shieldBreak: number;
  /** True if Right-Click fires/throws a physical projectile (Arcus arrow or Pilum javelin). */
  rangedMode?: "bow" | "javelin";
  /** Projectile damage when thrown/shot at full charge. */
  rangedDamage?: number;
  /** Gouache blade/slash ribbon tint. */
  slashColor: string;
  /** Purchase cost in local coins when acquiring from the Ludus Quartermaster. */
  cost: number;
  /** Historical note shown in the Armory/Satchel inspector. */
  note: string;
  /** Era tier label. */
  tier: "Training" | "Auxiliary" | "Legionary" | "Gladiator" | "Imperial";
}

export interface RomanOffHandDef {
  id: OffHandId;
  name: string;
  latin: string;
  icon: IconName;
  /** Fraction of frontal damage blocked while raised (0..0.9). */
  blockPct: number;
  /** Extra armor points granted passively while equipped in off-hand. */
  armorBonus: number;
  /** Bonus seconds added to the Perfect Parry window. */
  parryWindowBonus: number;
  /** True for Retiarius weighted net: Right-Click casts a snaring net instead of holding a block. */
  isNet?: boolean;
  /** Primary pigment hex for icon badges & visual cohesion. */
  accentHex: string;
  cost: number;
  note: string;
  tier: "Gladiator" | "Legionary" | "Praetorian";
}

export interface RomanArmorDef {
  id: ArmorItemId;
  slot: ArmorSlot;
  name: string;
  latin: string;
  icon: IconName;
  /** Minecraft-style armor points (0..8 per piece; full top set approaches 20). */
  defense: number;
  /** Movement speed adjustment (-0.06 to +0.03). */
  mobility: number;
  /** Bonus poise / knockback resistance (0..0.35). */
  poise: number;
  cost: number;
  note: string;
  tier: "Light" | "Legionary" | "Gladiator" | "Imperial";
}

export interface PlayerEquipmentState {
  head: HelmetId | null;
  chest: ChestArmorId | null;
  legs: LegArmorId | null;
  feet: FootArmorId | null;
  offHand: OffHandId | null;
}

export interface CharacterCombatLoadout extends PlayerEquipmentState {
  mainHand: WeaponId | null;
}

export interface LoadoutPreset {
  id: string;
  name: string;
  latin: string;
  summary: string;
  weapon: WeaponId;
  equipment: PlayerEquipmentState;
}

export interface CombatNpcArchetype {
  id: string;
  name: string;
  latinClass: string;
  title: string;
  baseRole: RomanRoleId;
  maxHp: number;
  moveSpeed: number;
  aggressiveness: number;
  blockChance: number;
  rewardCoins: number;
  loadout: CharacterCombatLoadout;
  callout: string;
  dropPool: GearItemId[];
}

export interface ColosseumWaveDef {
  round: number;
  title: string;
  latin: string;
  announcer: string;
  enemies: string[];
  allies?: string[];
  rewardCoins: number;
  rewardGear?: GearItemId;
}

// ============================================================================
// 11 AUTHENTIC ROMAN WEAPONS
// ============================================================================

export const ROMAN_WEAPONS: readonly RomanWeaponDef[] = [
  {
    id: "gladius_pompeii",
    name: "Gladius Pompeianus",
    latin: "Gladius Pompeianus",
    kind: "sword",
    icon: "sword",
    damage: 6.5,
    cooldown: 0.48,
    reach: 2.55,
    knockback: 4.2,
    arcRad: 0.92,
    shieldBreak: 0.15,
    slashColor: "#f3e5c6",
    cost: 22,
    tier: "Legionary",
    note: "Parallel-edged Imperial short sword with ribbed bone grip and brass pommel. Crisp 3-hit slash & thrust combo.",
  },
  {
    id: "gladius_hispaniensis",
    name: "Gladius Hispaniensis",
    latin: "Gladius Hispaniensis",
    kind: "sword",
    icon: "sword",
    damage: 7.5,
    cooldown: 0.56,
    reach: 2.75,
    knockback: 4.8,
    arcRad: 1.0,
    shieldBreak: 0.2,
    slashColor: "#edd4a4",
    cost: 28,
    tier: "Legionary",
    note: "Classic waisted leaf-bladed Republican sword forged after Iberian patterns — fearsome cutting weight and lunge.",
  },
  {
    id: "spatha",
    name: "Spatha Equitum",
    latin: "Spatha",
    kind: "sword",
    icon: "sword",
    damage: 8.0,
    cooldown: 0.64,
    reach: 3.1,
    knockback: 5.4,
    arcRad: 1.12,
    shieldBreak: 0.22,
    slashColor: "#f2d89f",
    cost: 40,
    tier: "Imperial",
    note: "Long Roman cavalry and late-imperial slashing blade. Wide sweeping arcs control multiple arena foes at once.",
  },
  {
    id: "pugio",
    name: "Pugio",
    latin: "Pugio Militaris",
    kind: "dagger",
    icon: "dagger",
    damage: 4.8,
    cooldown: 0.3,
    reach: 2.1,
    knockback: 2.6,
    arcRad: 0.78,
    shieldBreak: 0.28,
    slashColor: "#e8dfd2",
    cost: 15,
    tier: "Legionary",
    note: "Broad leaf-bladed sidearm dagger with riveted bronze-inlaid hilt. Blistering strike speed for relentless flurries.",
  },
  {
    id: "hasta",
    name: "Hasta Spear",
    latin: "Hasta",
    kind: "spear",
    icon: "spear",
    damage: 7.2,
    cooldown: 0.62,
    reach: 3.75,
    knockback: 5.8,
    arcRad: 0.55,
    shieldBreak: 0.25,
    slashColor: "#ebd7b0",
    cost: 24,
    tier: "Legionary",
    note: "Ash-shafted Roman thrusting spear with leaf iron head and crimson wool tuft. Unmatched melee reach to keep foes at bay.",
  },
  {
    id: "pilum",
    name: "Weighted Pilum",
    latin: "Pilum",
    kind: "javelin",
    icon: "spear",
    damage: 6.2,
    cooldown: 0.6,
    reach: 3.35,
    knockback: 5.0,
    arcRad: 0.55,
    shieldBreak: 0.55,
    rangedMode: "javelin",
    rangedDamage: 9.5,
    slashColor: "#e3c596",
    cost: 26,
    tier: "Legionary",
    note: "Lead-weighted legionary javelin with long iron shank. Melee thrust with Left-Click, or hold Right-Click to hurl through shields!",
  },
  {
    id: "trident",
    name: "Fuscina Trident",
    latin: "Fuscina Retiarii",
    kind: "trident",
    icon: "trident",
    damage: 7.8,
    cooldown: 0.66,
    reach: 3.7,
    knockback: 6.2,
    arcRad: 0.88,
    shieldBreak: 0.32,
    slashColor: "#d9c9a8",
    cost: 34,
    tier: "Gladiator",
    note: "Iconic three-pronged forged iron Retiarius arena trident. Pierces guards from long range with sweeping crowd-pleasing thrusts.",
  },
  {
    id: "sica",
    name: "Thraex Sica",
    latin: "Sica",
    kind: "curved",
    icon: "sword",
    damage: 6.8,
    cooldown: 0.44,
    reach: 2.55,
    knockback: 3.8,
    arcRad: 0.98,
    shieldBreak: 0.62,
    slashColor: "#f0c98a",
    cost: 30,
    tier: "Gladiator",
    note: "Sharply angled Thracian gladiator blade crafted to hook cleanly around tower shields — ignores most shield blocking!",
  },
  {
    id: "dolabra",
    name: "Dolabra War-Axe",
    latin: "Dolabra",
    kind: "axe",
    icon: "axe",
    damage: 9.8,
    cooldown: 0.88,
    reach: 2.7,
    knockback: 7.6,
    arcRad: 1.05,
    shieldBreak: 0.75,
    slashColor: "#e6b87a",
    cost: 36,
    tier: "Legionary",
    note: "Heavy Roman military axe and armor-cracking pick. Slow windup, shattering shield-break impact and huge knockback.",
  },
  {
    id: "arcus",
    name: "Arcus Composite Bow",
    latin: "Arcus Romanus",
    kind: "bow",
    icon: "bow",
    damage: 3.6,
    cooldown: 0.55,
    reach: 2.0,
    knockback: 3.2,
    arcRad: 0.7,
    shieldBreak: 0.15,
    rangedMode: "bow",
    rangedDamage: 9.0,
    slashColor: "#e6d8b8",
    cost: 32,
    tier: "Auxiliary",
    note: "Horn-and-sinew Roman auxiliary recurve bow. Hold Right-Click to draw back and loose feathered Sagittae arrows across the arena.",
  },
  {
    id: "rudis",
    name: "Rudis Practice Sword",
    latin: "Rudis",
    kind: "wooden",
    icon: "sword",
    damage: 4.0,
    cooldown: 0.42,
    reach: 2.45,
    knockback: 3.6,
    arcRad: 0.9,
    shieldBreak: 0.1,
    slashColor: "#d9c29c",
    cost: 6,
    tier: "Training",
    note: "Seasoned oak sparring sword of the Ludus Magnus — and the cherished wooden badge presented to a freed champion gladiator.",
  },
];

// ============================================================================
// 4 OFF-HAND SHIELDS & GLADIATOR NET
// ============================================================================

export const ROMAN_OFFHANDS: readonly RomanOffHandDef[] = [
  {
    id: "scutum_imperial",
    name: "Imperial Scutum",
    latin: "Scutum Legionis",
    icon: "shield",
    blockPct: 0.84,
    armorBonus: 2,
    parryWindowBonus: 0.04,
    accentHex: "#8f382e",
    cost: 24,
    tier: "Legionary",
    note: "Curved rectangular madder-red legionary tower shield bound in brass with winged thunderbolts and iron umbo boss.",
  },
  {
    id: "parma_gladiator",
    name: "Gladiator Parma",
    latin: "Parmula",
    icon: "shield",
    blockPct: 0.72,
    armorBonus: 1,
    parryWindowBonus: 0.12,
    accentHex: "#486580",
    cost: 16,
    tier: "Gladiator",
    note: "Nimble circular bronze-rimmed gladiator buckler. Generous parry timing for counter-strikes in close arena duels.",
  },
  {
    id: "scutum_praetorian",
    name: "Praetorian Scutum",
    latin: "Scutum Praetorianum",
    icon: "shield",
    blockPct: 0.9,
    armorBonus: 3,
    parryWindowBonus: 0.08,
    accentHex: "#7b2924",
    cost: 44,
    tier: "Praetorian",
    note: "Curved oval Praetorian guard shield painted with gilded bronze laurel & scorpion emblems. Supreme frontal defense.",
  },
  {
    id: "retiarius_net",
    name: "Retiarius Net",
    latin: "Rete",
    icon: "net",
    blockPct: 0.25,
    armorBonus: 0,
    parryWindowBonus: 0,
    isNet: true,
    accentHex: "#bfa77a",
    cost: 22,
    tier: "Gladiator",
    note: "Lead-weighted braided hemp gladiator net. Press Right-Click to cast and snare foes in place for 3.5 seconds!",
  },
];

// ============================================================================
// 18 WEARABLE ARMOR PIECES ACROSS 4 MINECRAFT SLOTS (HEAD, CHEST, LEGS, FEET)
// ============================================================================

export const ROMAN_ARMORS: readonly RomanArmorDef[] = [
  // --- HEAD SLOT (5) ---
  {
    id: "galea_montefortino",
    slot: "head",
    name: "Montefortino Galea",
    latin: "Galea Montefortino",
    icon: "helmet",
    defense: 2,
    mobility: 0,
    poise: 0.04,
    cost: 14,
    tier: "Light",
    note: "Hammered bronze Republican helmet with rounded crown knob and hinged cheek-plates.",
  },
  {
    id: "galea_imperialis",
    slot: "head",
    name: "Imperial Gallic Galea",
    latin: "Galea Imperialis",
    icon: "helmet",
    defense: 3,
    mobility: -0.01,
    poise: 0.08,
    cost: 22,
    tier: "Legionary",
    note: "Forged iron legionary helmet with brow-guard reinforcement, brass ear trim, and wide sloping neck-guard.",
  },
  {
    id: "galea_centurionis",
    slot: "head",
    name: "Centurion Crested Galea",
    latin: "Galea Centurionis",
    icon: "helmet",
    defense: 4,
    mobility: -0.01,
    poise: 0.12,
    cost: 42,
    tier: "Imperial",
    note: "Burnished bronze-and-iron officer helm crowned with a sweeping transverse madder-crimson horsehair crista.",
  },
  {
    id: "cassis_murmillo",
    slot: "head",
    name: "Murmillo Visor Helm",
    latin: "Cassis Murmillonis",
    icon: "helmet",
    defense: 4,
    mobility: -0.02,
    poise: 0.14,
    cost: 36,
    tier: "Gladiator",
    note: "Iconic Colosseum heavy gladiator helm with broad brim, perforated iron face-visor grille, and tall angular ridge crest.",
  },
  {
    id: "cassis_thraex",
    slot: "head",
    name: "Thraex Griffin Helm",
    latin: "Cassis Thraecis",
    icon: "helmet",
    defense: 3,
    mobility: 0.01,
    poise: 0.1,
    cost: 34,
    tier: "Gladiator",
    note: "Ornate burnished-bronze Thracian arena helmet sculpted with a forward-sweeping griffin crest and protective visor.",
  },

  // --- CHEST SLOT (5) ---
  {
    id: "subarmalis",
    slot: "chest",
    name: "Quilted Subarmalis",
    latin: "Subarmalis",
    icon: "cuirass",
    defense: 3,
    mobility: 0.02,
    poise: 0.04,
    cost: 12,
    tier: "Light",
    note: "Padded linen-and-leather gambeson with laced ox-hide shoulder straps worn by arena fighters and skirmishers.",
  },
  {
    id: "lorica_hamata",
    slot: "chest",
    name: "Lorica Hamata Mail",
    latin: "Lorica Hamata",
    icon: "cuirass",
    defense: 5,
    mobility: 0,
    poise: 0.1,
    cost: 28,
    tier: "Legionary",
    note: "Riveted iron ring-mail hauberk with doubled leather-trimmed shoulder capes and bronze S-clasps.",
  },
  {
    id: "lorica_segmentata",
    slot: "chest",
    name: "Lorica Segmentata",
    latin: "Lorica Segmentata",
    icon: "cuirass",
    defense: 7,
    mobility: -0.02,
    poise: 0.16,
    cost: 44,
    tier: "Legionary",
    note: "Overlapping articulated forged-iron torso plates and curved laminated pauldrons fastened with brass hinges.",
  },
  {
    id: "lorica_squamata",
    slot: "chest",
    name: "Lorica Squamata",
    latin: "Lorica Squamata",
    icon: "cuirass",
    defense: 6,
    mobility: -0.01,
    poise: 0.13,
    cost: 38,
    tier: "Gladiator",
    note: "Burnished bronze overlapping scale-armor corselet favoured by cavalry officers and imperial champions.",
  },
  {
    id: "lorica_musculata",
    slot: "chest",
    name: "Lorica Musculata",
    latin: "Lorica Musculata",
    icon: "cuirass",
    defense: 8,
    mobility: -0.02,
    poise: 0.2,
    cost: 60,
    tier: "Imperial",
    note: "Heroic sculpted gilt-bronze muscle cuirass with crimson general's sash and lion-embossed pauldrons.",
  },

  // --- LEGS SLOT (4) ---
  {
    id: "balteus_gladiator",
    slot: "legs",
    name: "Gladiator Balteus",
    latin: "Balteus et Subligaculum",
    icon: "greaves",
    defense: 2,
    mobility: 0.03,
    poise: 0.04,
    cost: 10,
    tier: "Gladiator",
    note: "Wide hammered-bronze arena belt over pleated crimson linen loin-wrap for maximum Colosseum agility.",
  },
  {
    id: "cingulum_militare",
    slot: "legs",
    name: "Cingulum Militare",
    latin: "Cingulum Militare",
    icon: "greaves",
    defense: 3,
    mobility: 0,
    poise: 0.08,
    cost: 20,
    tier: "Legionary",
    note: "Studded ox-hide legionary belt hung with brass-tipped leather pteryges apron strips.",
  },
  {
    id: "ocreae_cuisses",
    slot: "legs",
    name: "Iron Cuisses & Apron",
    latin: "Feminalia Ferrea",
    icon: "greaves",
    defense: 4,
    mobility: -0.02,
    poise: 0.12,
    cost: 34,
    tier: "Gladiator",
    note: "Layered iron thigh lames strapped over quilted linen for heavy arena clashes.",
  },
  {
    id: "pteryges_imperator",
    slot: "legs",
    name: "Imperial Pteryges",
    latin: "Pteryges Imperatoris",
    icon: "greaves",
    defense: 5,
    mobility: -0.01,
    poise: 0.15,
    cost: 50,
    tier: "Imperial",
    note: "Double-tier gilded bronze & Tyrian-crimson leather officer pteryges protecting hips and upper thighs.",
  },

  // --- FEET SLOT (4) ---
  {
    id: "caligae",
    slot: "feet",
    name: "Hobnailed Caligae",
    latin: "Caligae",
    icon: "boots",
    defense: 1,
    mobility: 0.02,
    poise: 0.03,
    cost: 8,
    tier: "Light",
    note: "Classic open-strapped oiled leather legionary marching boots with iron-studded soles.",
  },
  {
    id: "fasciae_perones",
    slot: "feet",
    name: "Gladiator Shin Wraps",
    latin: "Fasciae Crurales",
    icon: "boots",
    defense: 2,
    mobility: 0.02,
    poise: 0.05,
    cost: 14,
    tier: "Gladiator",
    note: "Cross-gartered linen arena shin bindings over rawhide boots — light, quiet, and nimble in sand.",
  },
  {
    id: "ocreae_ferreae",
    slot: "feet",
    name: "Forged Iron Ocreae",
    latin: "Ocreae Ferreae",
    icon: "boots",
    defense: 3,
    mobility: -0.01,
    poise: 0.09,
    cost: 28,
    tier: "Legionary",
    note: "Anatomically shaped forged iron shin greaves strapped cleanly over heavy war boots.",
  },
  {
    id: "ocreae_aureae",
    slot: "feet",
    name: "Gilded Champion Greaves",
    latin: "Ocreae Aureae",
    icon: "boots",
    defense: 4,
    mobility: 0,
    poise: 0.12,
    cost: 44,
    tier: "Imperial",
    note: "Embossed burnished-bronze champion greaves with molded knee bosses prized by Colosseum victors.",
  },
];

// Fast O(1) lookup maps
export const WEAPON_BY_ID: Record<WeaponId, RomanWeaponDef> = Object.fromEntries(
  ROMAN_WEAPONS.map((w) => [w.id, w])
) as Record<WeaponId, RomanWeaponDef>;

export const OFFHAND_BY_ID: Record<OffHandId, RomanOffHandDef> = Object.fromEntries(
  ROMAN_OFFHANDS.map((o) => [o.id, o])
) as Record<OffHandId, RomanOffHandDef>;

export const ARMOR_BY_ID: Record<ArmorItemId, RomanArmorDef> = Object.fromEntries(
  ROMAN_ARMORS.map((a) => [a.id, a])
) as Record<ArmorItemId, RomanArmorDef>;

export function isWeaponId(id: string): id is WeaponId {
  return id in WEAPON_BY_ID;
}

export function isOffHandId(id: string): id is OffHandId {
  return id in OFFHAND_BY_ID;
}

export function isArmorItemId(id: string): id is ArmorItemId {
  return id in ARMOR_BY_ID;
}

export function isGearItemId(id: string): id is GearItemId {
  return isWeaponId(id) || isOffHandId(id) || isArmorItemId(id);
}

// ============================================================================
// 6 HISTORICAL LOADOUT PRESETS (1-CLICK EQUIP IN EQUIPMENT SCREEN)
// ============================================================================

export const ROMAN_LOADOUT_PRESETS: readonly LoadoutPreset[] = [
  {
    id: "legionary",
    name: "Imperial Legionary",
    latin: "Miles Legionarius",
    summary: "Gladius, Scutum, Imperial Galea & Lorica Segmentata",
    weapon: "gladius_pompeii",
    equipment: {
      head: "galea_imperialis",
      chest: "lorica_segmentata",
      legs: "cingulum_militare",
      feet: "caligae",
      offHand: "scutum_imperial",
    },
  },
  {
    id: "murmillo",
    name: "Murmillo Gladiator",
    latin: "Murmillo",
    summary: "Gladius Hispaniensis, Heavy Scutum, Visor Cassis & Iron Greaves",
    weapon: "gladius_hispaniensis",
    equipment: {
      head: "cassis_murmillo",
      chest: "subarmalis",
      legs: "balteus_gladiator",
      feet: "ocreae_ferreae",
      offHand: "scutum_imperial",
    },
  },
  {
    id: "thraex",
    name: "Thraex Gladiator",
    latin: "Thraex",
    summary: "Shield-hooking Sica, Griffin Helm, Parma Buckler & Gilded Greaves",
    weapon: "sica",
    equipment: {
      head: "cassis_thraex",
      chest: "subarmalis",
      legs: "ocreae_cuisses",
      feet: "ocreae_aureae",
      offHand: "parma_gladiator",
    },
  },
  {
    id: "retiarius",
    name: "Retiarius Net-Fighter",
    latin: "Retiarius",
    summary: "Long-reach Fuscina Trident & Weighted Snare Net — fast & unhelmeted",
    weapon: "trident",
    equipment: {
      head: null,
      chest: "subarmalis",
      legs: "balteus_gladiator",
      feet: "fasciae_perones",
      offHand: "retiarius_net",
    },
  },
  {
    id: "centurion",
    name: "Praetorian Centurion",
    latin: "Centurio Praetorianus",
    summary: "Spatha, Praetorian Oval Scutum, Plumed Crista & Lorica Musculata",
    weapon: "spatha",
    equipment: {
      head: "galea_centurionis",
      chest: "lorica_musculata",
      legs: "pteryges_imperator",
      feet: "ocreae_aureae",
      offHand: "scutum_praetorian",
    },
  },
  {
    id: "sagittarius",
    name: "Auxiliary Archer",
    latin: "Sagittarius",
    summary: "Arcus Composite Bow, Lorica Squamata & Nimble Parma",
    weapon: "arcus",
    equipment: {
      head: "galea_montefortino",
      chest: "lorica_squamata",
      legs: "cingulum_militare",
      feet: "caligae",
      offHand: "parma_gladiator",
    },
  },
];

// ============================================================================
// PLAYER ARMOR / COMBAT STAT COMPUTATION (MINECRAFT 0..20 ARMOR SCALE)
// ============================================================================

export interface ComputedCombatStats {
  /** Total armor rating on Minecraft's 0..20 scale (10 shield icons). */
  armorPoints: number;
  /** Fraction of incoming unblocked damage mitigated by armor (up to 0.68). */
  armorMitigation: number;
  /** Movement speed multiplier (e.g. 0.94..1.07). */
  speedMult: number;
  /** Knockback resistance (0..0.5). */
  poise: number;
  /** Active weapon damage (or unarmed fist 2.5). */
  attackDamage: number;
  /** Active weapon cooldown seconds. */
  attackCooldown: number;
  /** Active weapon reach meters. */
  attackReach: number;
  /** Active off-hand block percentage (0..0.9). */
  blockPct: number;
  /** Perfect parry window in seconds. */
  parryWindow: number;
}

export function computeCombatStats(
  equipment: PlayerEquipmentState,
  weaponId: WeaponId | null
): ComputedCombatStats {
  let defense = 0;
  let mobility = 0;
  let poise = 0;

  const armorIds = [equipment.head, equipment.chest, equipment.legs, equipment.feet];
  for (const id of armorIds) {
    if (!id) continue;
    const def = ARMOR_BY_ID[id];
    defense += def.defense;
    mobility += def.mobility;
    poise += def.poise;
  }

  const offHand = equipment.offHand ? OFFHAND_BY_ID[equipment.offHand] : null;
  if (offHand) {
    defense += offHand.armorBonus;
  }

  const armorPoints = Math.min(20, defense);
  // Minecraft-inspired progressive armor curve: each point reduces ~3.3% damage, capped cleanly at 68%
  const armorMitigation = Math.min(0.68, armorPoints * 0.034);
  const speedMult = Math.max(0.88, Math.min(1.1, 1 + mobility));
  const weapon = weaponId ? WEAPON_BY_ID[weaponId] : null;

  return {
    armorPoints,
    armorMitigation,
    speedMult,
    poise: Math.min(0.5, poise),
    attackDamage: weapon?.damage ?? 2.5,
    attackCooldown: weapon?.cooldown ?? 0.36,
    attackReach: weapon?.reach ?? 1.9,
    blockPct: offHand ? offHand.blockPct : 0,
    parryWindow: 0.24 + (offHand?.parryWindowBonus ?? 0),
  };
}

// ============================================================================
// UNARMED CIVILIAN START — PLAYERS FIND, EARN, OR BUY WEAPONS & ARMOR IN ROME
// ============================================================================

export function defaultPlayerEquipment(): PlayerEquipmentState {
  return {
    head: null,
    chest: null,
    legs: null,
    feet: null,
    offHand: null,
  };
}

/**
 * Players start unarmed with no armor or weapons; gear is discovered in 3D racks
 * and armory chests across Rome, purchased with coins earned from errands, or won
 * in Ludus Magnus & Colosseum bouts.
 */
export function starterOwnedGearIds(): GearItemId[] {
  return [];
}

/** All gear IDs referenced by a historical loadout preset. */
export function presetGearIds(preset: LoadoutPreset): GearItemId[] {
  const out: GearItemId[] = [preset.weapon];
  if (preset.equipment.head) out.push(preset.equipment.head);
  if (preset.equipment.chest) out.push(preset.equipment.chest);
  if (preset.equipment.legs) out.push(preset.equipment.legs);
  if (preset.equipment.feet) out.push(preset.equipment.feet);
  if (preset.equipment.offHand) out.push(preset.equipment.offHand);
  return out;
}

/** Count how many pieces of a preset the player currently owns. */
export function presetOwnedCount(
  preset: LoadoutPreset,
  ownedGear: ReadonlySet<GearItemId>
): { owned: number; total: number } {
  const ids = presetGearIds(preset);
  let owned = 0;
  for (const id of ids) {
    if (ownedGear.has(id)) owned++;
  }
  return { owned, total: ids.length };
}

/** Return the purchase cost in local coins for any weapon, shield, or armor piece. */
export function gearPurchaseCost(id: GearItemId): number {
  if (isWeaponId(id)) return Math.max(4, WEAPON_BY_ID[id].cost);
  if (isOffHandId(id)) return Math.max(8, OFFHAND_BY_ID[id].cost);
  return Math.max(6, ARMOR_BY_ID[id].cost);
}

/** Return the display name for any combat gear ID. */
export function gearDisplayName(id: GearItemId): string {
  if (isWeaponId(id)) return WEAPON_BY_ID[id].name;
  if (isOffHandId(id)) return OFFHAND_BY_ID[id].name;
  return ARMOR_BY_ID[id].name;
}

// ============================================================================
// GLADIATOR, LEGIONARY & ARENA CHAMPION NPC ARCHETYPES
// ============================================================================

export const COMBAT_ARCHETYPES: Record<string, CombatNpcArchetype> = {
  tiro: {
    id: "tiro",
    name: "Marcus Tiro",
    latinClass: "Tiro",
    title: "Ludus Magnus Novice",
    baseRole: "agricola",
    maxHp: 18,
    moveSpeed: 3.1,
    aggressiveness: 0.55,
    blockChance: 0.22,
    rewardCoins: 10,
    loadout: {
      mainHand: "rudis",
      offHand: "parma_gladiator",
      head: "galea_montefortino",
      chest: "subarmalis",
      legs: "balteus_gladiator",
      feet: "fasciae_perones",
    },
    callout: "Show me your stance, newcomer!",
    dropPool: ["rudis", "parma_gladiator", "subarmalis"],
  },
  murmillo: {
    id: "murmillo",
    name: "Priscus the Murmillo",
    latinClass: "Murmillo",
    title: "Heavy Colosseum Gladiator",
    baseRole: "bubulcus",
    maxHp: 28,
    moveSpeed: 3.25,
    aggressiveness: 0.72,
    blockChance: 0.45,
    rewardCoins: 22,
    loadout: {
      mainHand: "gladius_hispaniensis",
      offHand: "scutum_imperial",
      head: "cassis_murmillo",
      chest: "subarmalis",
      legs: "balteus_gladiator",
      feet: "ocreae_ferreae",
    },
    callout: "Strike my scutum and feel Roman iron!",
    dropPool: ["cassis_murmillo", "gladius_hispaniensis", "ocreae_ferreae"],
  },
  thraex: {
    id: "thraex",
    name: "Verus the Thraex",
    latinClass: "Thraex",
    title: "Curved-Blade Arena Duelist",
    baseRole: "vindemiator",
    maxHp: 24,
    moveSpeed: 3.85,
    aggressiveness: 0.82,
    blockChance: 0.35,
    rewardCoins: 24,
    loadout: {
      mainHand: "sica",
      offHand: "parma_gladiator",
      head: "cassis_thraex",
      chest: "subarmalis",
      legs: "ocreae_cuisses",
      feet: "ocreae_aureae",
    },
    callout: "Your tower shield won't stop a Thracian hook!",
    dropPool: ["sica", "cassis_thraex", "ocreae_cuisses"],
  },
  retiarius: {
    id: "retiarius",
    name: "Hermes the Retiarius",
    latinClass: "Retiarius",
    title: "Trident & Net Fighter",
    baseRole: "cellarius",
    maxHp: 22,
    moveSpeed: 4.15,
    aggressiveness: 0.78,
    blockChance: 0.12,
    rewardCoins: 24,
    loadout: {
      mainHand: "trident",
      offHand: "retiarius_net",
      head: null,
      chest: "subarmalis",
      legs: "balteus_gladiator",
      feet: "fasciae_perones",
    },
    callout: "The sand favors the swift — watch the net!",
    dropPool: ["trident", "retiarius_net", "fasciae_perones"],
  },
  hoplomachus: {
    id: "hoplomachus",
    name: "Lycurgus Hoplomachus",
    latinClass: "Hoplomachus",
    title: "Spear-and-Buckler Gladiator",
    baseRole: "pastor",
    maxHp: 26,
    moveSpeed: 3.45,
    aggressiveness: 0.7,
    blockChance: 0.38,
    rewardCoins: 26,
    loadout: {
      mainHand: "hasta",
      offHand: "parma_gladiator",
      head: "galea_montefortino",
      chest: "lorica_hamata",
      legs: "balteus_gladiator",
      feet: "ocreae_ferreae",
    },
    callout: "Keep your distance, or meet the bronze point!",
    dropPool: ["hasta", "lorica_hamata", "galea_montefortino"],
  },
  legionary: {
    id: "legionary",
    name: "Titus Pullo",
    latinClass: "Miles Legionarius",
    title: "Urban Cohort Soldier",
    baseRole: "vilicus",
    maxHp: 30,
    moveSpeed: 3.35,
    aggressiveness: 0.76,
    blockChance: 0.52,
    rewardCoins: 28,
    loadout: {
      mainHand: "pilum",
      offHand: "scutum_imperial",
      head: "galea_imperialis",
      chest: "lorica_segmentata",
      legs: "cingulum_militare",
      feet: "caligae",
    },
    callout: "Hold the line! For SPQR!",
    dropPool: ["pilum", "lorica_segmentata", "galea_imperialis"],
  },
  sagittarius: {
    id: "sagittarius",
    name: "Syrus Sagittarius",
    latinClass: "Sagittarius",
    title: "Auxiliary Arena Archer",
    baseRole: "agricola",
    maxHp: 20,
    moveSpeed: 3.9,
    aggressiveness: 0.68,
    blockChance: 0.1,
    rewardCoins: 25,
    loadout: {
      mainHand: "arcus",
      offHand: null,
      head: "galea_montefortino",
      chest: "lorica_squamata",
      legs: "cingulum_militare",
      feet: "caligae",
    },
    callout: "No wall of shields outruns a Syrian bow!",
    dropPool: ["arcus", "lorica_squamata"],
  },
  dolabra_breaker: {
    id: "dolabra_breaker",
    name: "Gaius Ferrarius",
    latinClass: "Vexillarius",
    title: "Shield-Breaker Veteran",
    baseRole: "bubulcus",
    maxHp: 32,
    moveSpeed: 3.15,
    aggressiveness: 0.85,
    blockChance: 0.28,
    rewardCoins: 32,
    loadout: {
      mainHand: "dolabra",
      offHand: "parma_gladiator",
      head: "galea_imperialis",
      chest: "lorica_hamata",
      legs: "ocreae_cuisses",
      feet: "ocreae_ferreae",
    },
    callout: "I split timber and Roman shields alike!",
    dropPool: ["dolabra", "ocreae_cuisses"],
  },
  champion: {
    id: "champion",
    name: "Flamma Primus Palus",
    latinClass: "Primus Palus",
    title: "Champion of the Flavian Amphitheatre",
    baseRole: "dominus",
    maxHp: 46,
    moveSpeed: 3.75,
    aggressiveness: 0.88,
    blockChance: 0.56,
    rewardCoins: 65,
    loadout: {
      mainHand: "spatha",
      offHand: "scutum_praetorian",
      head: "galea_centurionis",
      chest: "lorica_musculata",
      legs: "pteryges_imperator",
      feet: "ocreae_aureae",
    },
    callout: "Ave Imperator! Thirty-four times I have conquered this sand!",
    dropPool: ["spatha", "lorica_musculata", "galea_centurionis", "scutum_praetorian"],
  },
};

export const COLOSSEUM_WAVES: readonly ColosseumWaveDef[] = [
  {
    round: 1,
    title: "Prolusio — Opening Bout",
    latin: "Round I",
    announcer: "The bronze horns sound across the cavea! Two novices step onto the warm sand.",
    enemies: ["tiro", "tiro"],
    rewardCoins: 24,
    rewardGear: "gladius_hispaniensis",
  },
  {
    round: 2,
    title: "Paria Gladiatoria — Classic Pair",
    latin: "Round II",
    announcer: "Fifty thousand voices roar as a Murmillo and a net-bearing Retiarius enter!",
    enemies: ["murmillo", "retiarius"],
    rewardCoins: 40,
    rewardGear: "trident",
  },
  {
    round: 3,
    title: "Thracian & Spear Trial",
    latin: "Round III",
    announcer: "Watch your shield flank — a Thraex and Hoplomachus advance together!",
    enemies: ["thraex", "hoplomachus", "sagittarius"],
    rewardCoins: 55,
    rewardGear: "cassis_thraex",
  },
  {
    round: 4,
    title: "Cohortes Praetoriae Exhibition",
    latin: "Round IV",
    announcer: "Legionary standards dip! Allied gladiators join you against an Imperial detachment.",
    enemies: ["legionary", "legionary", "dolabra_breaker"],
    allies: ["murmillo"],
    rewardCoins: 75,
    rewardGear: "lorica_segmentata",
  },
  {
    round: 5,
    title: "Primus Palus — Grand Championship",
    latin: "Final Round",
    announcer: "The Emperor rises in the Pulvinar! Flamma, undefeated champion of Rome, claims the sand!",
    enemies: ["champion", "thraex"],
    allies: ["retiarius"],
    rewardCoins: 120,
    rewardGear: "lorica_musculata",
  },
];

export type ArenaMatchKind = "duel" | "waves" | "skirmish" | "ludus" | "street";

export interface ArenaRecord {
  wins: number;
  defeats: number;
  kos: number;
  bestWave: number;
  glory: number;
}
