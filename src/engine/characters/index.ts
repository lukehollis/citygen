import {
  createRomanCharacterRigFactory,
  type CharacterAnimState,
  type CharacterPoseInput,
  type RomanCharacterActor,
  type RomanRoleId,
} from "../../scene/romanCharacterRig";
import {
  getCultureTheme,
  type CulturalPersonOutfitSpec,
  type CulturalRoleArchetypeId,
  type CultureId,
} from "../types/cultureTheme";

export {
  createRomanCharacterRigFactory,
  type RomanRoleId,
  type CharacterAnimState,
  type CharacterPoseInput,
  type RomanCharacterActor,
};

export interface CultureRolePalette {
  cultureId: CultureId;
  archetype: CulturalRoleArchetypeId;
  rigBaseRole: RomanRoleId;
  outfit: CulturalPersonOutfitSpec;
  defaultTaskAnim: CharacterAnimState;
  defaultTransitAnim: "walk" | "carry_walk";
}

export interface CulturalCharacterActorInstance {
  actor: RomanCharacterActor;
  palette: CultureRolePalette;
}

/**
 * Deterministic mapping from each of the 17 historical cultures and 8 social/labor
 * archetypes onto our 10 articulated Roblox R15 `RomanRoleId` rig silhouettes and
 * hand-prop sockets.
 */
export const CULTURE_CREW_MAPPINGS: Readonly<
  Record<CultureId, Readonly<Record<CulturalRoleArchetypeId, RomanRoleId>>>
> = {
  roman: {
    worker: "agricola",
    overseer: "vilicus",
    artisan: "vindemiator",
    merchant: "vilica",
    carrier: "cellarius",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
  greek: {
    worker: "agricola",
    overseer: "vilicus",
    artisan: "vindemiator",
    merchant: "aquaria",
    carrier: "cellarius",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
  egyptian_old_kingdom: {
    worker: "agricola",
    overseer: "vilicus",
    artisan: "cellarius",
    merchant: "vilicus",
    carrier: "aquaria",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
  egyptian_new_kingdom: {
    worker: "agricola",
    overseer: "vilicus",
    artisan: "vilica",
    merchant: "cellarius",
    carrier: "aquaria",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
  babylonian: {
    worker: "agricola",
    overseer: "vilicus",
    artisan: "cellarius",
    merchant: "dominus",
    carrier: "aquaria",
    scholar: "vilicus",
    official: "dominus",
    child: "puella",
  },
  levantine: {
    worker: "vindemiator",
    overseer: "vilicus",
    artisan: "agricola",
    merchant: "vilica",
    carrier: "aquaria",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
  byzantine: {
    worker: "agricola",
    overseer: "vilicus",
    artisan: "vilica",
    merchant: "cellarius",
    carrier: "bubulcus",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
  qin_han: {
    worker: "agricola",
    overseer: "vilicus",
    artisan: "cellarius",
    merchant: "pastor",
    carrier: "bubulcus",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
  tang_ming: {
    worker: "agricola",
    overseer: "vilicus",
    artisan: "bubulcus",
    merchant: "dominus",
    carrier: "cellarius",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
  silk_sogdian: {
    worker: "bubulcus",
    overseer: "vilicus",
    artisan: "vilica",
    merchant: "pastor",
    carrier: "cellarius",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
  hanseatic: {
    worker: "bubulcus",
    overseer: "vilicus",
    artisan: "cellarius",
    merchant: "dominus",
    carrier: "pastor",
    scholar: "vilicus",
    official: "dominus",
    child: "puella",
  },
  venetian: {
    worker: "bubulcus",
    overseer: "vilicus",
    artisan: "vindemiator",
    merchant: "dominus",
    carrier: "cellarius",
    scholar: "vilicus",
    official: "dominus",
    child: "puella",
  },
  dutch_voc: {
    worker: "cellarius",
    overseer: "vilicus",
    artisan: "bubulcus",
    merchant: "dominus",
    carrier: "pastor",
    scholar: "vilicus",
    official: "dominus",
    child: "puella",
  },
  georgian_british: {
    worker: "bubulcus",
    overseer: "vilicus",
    artisan: "cellarius",
    merchant: "dominus",
    carrier: "pastor",
    scholar: "vilicus",
    official: "dominus",
    child: "puella",
  },
  victorian_industrial: {
    worker: "bubulcus",
    overseer: "vilicus",
    artisan: "agricola",
    merchant: "dominus",
    carrier: "cellarius",
    scholar: "vilicus",
    official: "dominus",
    child: "puella",
  },
  postwar_japanese: {
    worker: "cellarius",
    overseer: "vilicus",
    artisan: "bubulcus",
    merchant: "vilicus",
    carrier: "aquaria",
    scholar: "vilicus",
    official: "dominus",
    child: "puella",
  },
  mesoamerican: {
    worker: "agricola",
    overseer: "vilicus",
    artisan: "vilica",
    merchant: "pastor",
    carrier: "aquaria",
    scholar: "dominus",
    official: "dominus",
    child: "puella",
  },
};

const DEFAULT_TASK_ANIM_BY_ARCHETYPE: Readonly<
  Record<CulturalRoleArchetypeId, CharacterAnimState>
> = {
  worker: "hoe_soil",
  overseer: "inspect_tablet",
  artisan: "tend_vines",
  merchant: "chat",
  carrier: "draw_water",
  scholar: "inspect_tablet",
  official: "inspect_tablet",
  child: "crouch_admire",
};

/**
 * Resolves the period-accurate garment palette, natural dye hexes, headwear,
 * regional work-dust wear tint, 3D hand-prop descriptor, and R15 rig role for
 * `(cultureId, archetype)`.
 */
export function getCultureRolePalette(
  cultureId: CultureId,
  archetype: CulturalRoleArchetypeId
): CultureRolePalette {
  const theme = getCultureTheme(cultureId);
  const outfit = theme.peopleArchetypes[archetype];
  const rigBaseRole = CULTURE_CREW_MAPPINGS[cultureId][archetype];
  const defaultTransitAnim: "walk" | "carry_walk" =
    archetype === "carrier" ? "carry_walk" : "walk";

  return {
    cultureId,
    archetype,
    rigBaseRole,
    outfit,
    defaultTaskAnim: DEFAULT_TASK_ANIM_BY_ARCHETYPE[archetype],
    defaultTransitAnim,
  };
}

/**
 * Spawns a grounded (`y = 0` sole origin) Roblox R15 × Tiny Glade actor from a shared
 * `createRomanCharacterRigFactory()` instance, annotated with cultural metadata on
 * `actor.root.userData` for inspector panels, dialogue hooks, and supply-chain crews.
 */
export function createCulturalCharacterActor(
  rigFactory: ReturnType<typeof createRomanCharacterRigFactory>,
  cultureId: CultureId,
  archetype: CulturalRoleArchetypeId,
  seed?: number
): CulturalCharacterActorInstance {
  const palette = getCultureRolePalette(cultureId, archetype);
  const actor = rigFactory.createActor(palette.rigBaseRole, seed);

  actor.root.name = `R15_${cultureId}_${archetype}`;
  actor.root.userData = {
    ...actor.root.userData,
    cultureId,
    archetype,
    periodTitle: palette.outfit.periodTitle,
    garmentDescription: palette.outfit.garmentDescription,
    handPropId: palette.outfit.handPropId,
    wearDustLabel: palette.outfit.wearDustLabel,
    primaryTunicHex: palette.outfit.primaryTunicHex,
    secondaryLayerHex: palette.outfit.secondaryLayerHex,
    trimOrSashHex: palette.outfit.trimOrSashHex,
    wearDustHex: palette.outfit.wearDustHex,
  };

  return { actor, palette };
}
