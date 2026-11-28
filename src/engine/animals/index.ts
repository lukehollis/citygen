import {
  createWoodlandFauna,
  type WoodlandFaunaSystem,
} from "../../scene/woodlandFauna";
import {
  createRomanFarmAnimals,
  type FarmFeedBroadcast,
  type RomanFarmAnimalsSystem,
} from "../../scene/romanFarmAnimals";
import {
  getCultureTheme,
  type BaseFarmAnimalKind,
  type CulturalAnimalExtensionKind,
  type CulturalAnimalKind,
  type CultureId,
  type WoodlandCritterKind,
} from "../types/cultureTheme";

export {
  createWoodlandFauna,
  createRomanFarmAnimals,
  type WoodlandFaunaSystem,
  type RomanFarmAnimalsSystem,
  type FarmFeedBroadcast,
};

export interface AnimalCoatPalette {
  species: CulturalAnimalKind;
  breedLabel: string;
  coatPrimaryHex: string;
  coatSecondaryHex: string;
  accentOrHornHex: string;
  scaleMultiplier: number;
}

export interface CulturalAnimalExtensionProxy {
  extensionKind: CulturalAnimalExtensionKind;
  rigArchetype: BaseFarmAnimalKind;
  scaleMultiplier: number;
  silhouetteAdjustment: string;
  harnessOrCargoProp: string;
  coatPrimaryHex: string;
  coatSecondaryHex: string;
}

export interface CultureAnimalRoster {
  cultureId: CultureId;
  allowedSpecies: readonly CulturalAnimalKind[];
  baseKitSpecies: readonly BaseFarmAnimalKind[];
  extensionProxies: readonly CulturalAnimalExtensionProxy[];
  coatPalettes: Readonly<Partial<Record<CulturalAnimalKind, AnimalCoatPalette>>>;
  wildCritters: readonly WoodlandCritterKind[];
  primaryDraftOrPackAnimal: CulturalAnimalKind | "human_tumpline_porter";
  workingVesselLabel: string | null;
  forbiddenAnachronisms: readonly string[];
  isSpeciesAllowed: (speciesToken: string) => boolean;
  filterValidAnimals: (requested: readonly string[]) => CulturalAnimalKind[];
  assertNoAnachronisms: (requested: readonly string[]) => CulturalAnimalKind[];
}

const EXTENSION_PROXY_CATALOG: Readonly<
  Record<CulturalAnimalExtensionKind, CulturalAnimalExtensionProxy>
> = {
  donkey: {
    extensionKind: "donkey",
    rigArchetype: "horses",
    scaleMultiplier: 0.74,
    silhouetteAdjustment: "Compact stocky barrel, long upright spoon ears, dorsal cross stripe, tufted tail",
    harnessOrCargoProp: "Twin woven esparto/reed pannier baskets or amphora rack",
    coatPrimaryHex: "#8d857c",
    coatSecondaryHex: "#dfd8ce",
  },
  bactrian_camel: {
    extensionKind: "bactrian_camel",
    rigArchetype: "horses",
    scaleMultiplier: 1.24,
    silhouetteAdjustment: "Two tapered dorsal humps, S-curved shaggy neck ruff, broad cushioned two-toed pads",
    harnessOrCargoProp: "Corded Bukhara wool & silk pannier bales over wooden pack saddle",
    coatPrimaryHex: "#9e6e44",
    coatSecondaryHex: "#68462c",
  },
  dromedary: {
    extensionKind: "dromedary",
    rigArchetype: "horses",
    scaleMultiplier: 1.22,
    silhouetteAdjustment: "Single high dorsal hump, slender long desert legs, arched sandy neck",
    harnessOrCargoProp: "Striped Levantine/Mesopotamian saddle-cloth & spice/incense packs",
    coatPrimaryHex: "#caa674",
    coatSecondaryHex: "#9e7c50",
  },
  water_buffalo: {
    extensionKind: "water_buffalo",
    rigArchetype: "cows",
    scaleMultiplier: 1.06,
    silhouetteAdjustment: "Wide crescent-swept ribbed horns, slate-charcoal wet-sheen hide, low paddy shoulder yoke",
    harnessOrCargoProp: "Curved bamboo/elm single-ox paddy plough & canal tow-trace",
    coatPrimaryHex: "#484c52",
    coatSecondaryHex: "#64686e",
  },
  turkey: {
    extensionKind: "turkey",
    rigArchetype: "chickens",
    scaleMultiplier: 1.38,
    silhouetteAdjustment: "Broad fanned iridescent copper-bronze tail rectrices, coral-blue head caruncles",
    harnessOrCargoProp: "Woven Copán/Mexica courtyard reed coop",
    coatPrimaryHex: "#3c322e",
    coatSecondaryHex: "#8c5638",
  },
  ox_sledge: {
    extensionKind: "ox_sledge",
    rigArchetype: "cows",
    scaleMultiplier: 1.08,
    silhouetteAdjustment: "Paired heavy-horned draft oxen yoked at withers/horns ahead of upturned timber runners",
    harnessOrCargoProp: "Lubricated acacia/oak timber stone-hauling or cask sledge",
    coatPrimaryHex: "#dfd6c6",
    coatSecondaryHex: "#8e6848",
  },
};

function buildCultureCoatPalettes(
  cultureId: CultureId,
  allowed: readonly CulturalAnimalKind[]
): Partial<Record<CulturalAnimalKind, AnimalCoatPalette>> {
  const palettes: Partial<Record<CulturalAnimalKind, AnimalCoatPalette>> = {};

  for (let i = 0; i < allowed.length; i++) {
    const sp = allowed[i];
    switch (sp) {
      case "sheep":
        palettes.sheep = {
          species: "sheep",
          breedLabel:
            cultureId === "roman"
              ? "Tarentine & Campanian Fine-Wool Sheep"
              : cultureId === "egyptian_old_kingdom" || cultureId === "egyptian_new_kingdom"
                ? "Corkscrew-Horned Nile Hair/Wool Sheep"
                : "Regional Heritage Flock Sheep",
          coatPrimaryHex:
            cultureId === "egyptian_old_kingdom" ? "#d8c4a0" : "#ece4d4",
          coatSecondaryHex: "#7c6652",
          accentOrHornHex: "#b89e78",
          scaleMultiplier: 1.0,
        };
        break;
      case "goats":
        palettes.goats = {
          species: "goats",
          breedLabel: "Mediterranean / Highland Scimitar-Horned Browsing Goat",
          coatPrimaryHex: "#8e6848",
          coatSecondaryHex: "#dfd3be",
          accentOrHornHex: "#5c4c3e",
          scaleMultiplier: 1.0,
        };
        break;
      case "horses":
        palettes.horses = {
          species: "horses",
          breedLabel:
            cultureId === "georgian_british" ||
            cultureId === "victorian_industrial" ||
            cultureId === "hanseatic" ||
            cultureId === "dutch_voc"
              ? "Feathered Heavy Quay Dray Horse"
              : cultureId === "silk_sogdian" || cultureId === "qin_han" || cultureId === "tang_ming"
                ? "Ferghana / Guanzhong Cavalry & Pack Horse"
                : "Mediterranean Bay & Dun Riding/Draft Horse",
          coatPrimaryHex:
            cultureId === "silk_sogdian" ? "#b8844c" : "#7c4c34",
          coatSecondaryHex: "#2e221e",
          accentOrHornHex: "#d8cfc2",
          scaleMultiplier:
            cultureId === "victorian_industrial" || cultureId === "georgian_british"
              ? 1.08
              : 1.0,
        };
        break;
      case "cows":
        palettes.cows = {
          species: "cows",
          breedLabel:
            cultureId === "roman"
              ? "Campanian White Podolian Draft Ox"
              : cultureId === "egyptian_old_kingdom" || cultureId === "egyptian_new_kingdom"
                ? "Long-Horned Dappled Egyptian Ngau Cattle"
                : "Heritage Horned Draft & Dairy Cattle",
          coatPrimaryHex:
            cultureId === "roman"
              ? "#eae3d6"
              : cultureId === "egyptian_old_kingdom" || cultureId === "egyptian_new_kingdom"
                ? "#cfa878"
                : "#9e6242",
          coatSecondaryHex:
            cultureId === "egyptian_old_kingdom" || cultureId === "egyptian_new_kingdom"
              ? "#f0e8da"
              : "#4e382c",
          accentOrHornHex: "#d8cbb4",
          scaleMultiplier: 1.0,
        };
        break;
      case "pigs":
        palettes.pigs = {
          species: "pigs",
          breedLabel:
            cultureId === "qin_han" || cultureId === "tang_ming"
              ? "Domesticated Guanzhong Black Courtyard Pig"
              : "Bristled Woodland-Foraging Heritage Pig",
          coatPrimaryHex:
            cultureId === "qin_han" || cultureId === "tang_ming"
              ? "#46403e"
              : "#b88472",
          coatSecondaryHex: "#6e4e42",
          accentOrHornHex: "#5c4238",
          scaleMultiplier: 1.0,
        };
        break;
      case "chickens":
        palettes.chickens = {
          species: "chickens",
          breedLabel: "Red-Jungle-Fowl Heritage Courtyard Hens & Cocks",
          coatPrimaryHex: "#a85638",
          coatSecondaryHex: "#384448",
          accentOrHornHex: "#c83c34",
          scaleMultiplier: 1.0,
        };
        break;
      case "ducks":
        palettes.ducks = {
          species: "ducks",
          breedLabel:
            cultureId === "mesoamerican"
              ? "Domesticated Muscovy Duck (Cairina moschata)"
              : cultureId === "egyptian_old_kingdom" || cultureId === "egyptian_new_kingdom"
                ? "Nile Pintail Marsh Duck"
                : "Mallard & Canal Puddle Duck",
          coatPrimaryHex:
            cultureId === "mesoamerican" ? "#343836" : "#6c5c4c",
          coatSecondaryHex: "#ebe6dc",
          accentOrHornHex:
            cultureId === "mesoamerican" ? "#c43c38" : "#d89c3c",
          scaleMultiplier: 1.0,
        };
        break;
      case "geese":
        palettes.geese = {
          species: "geese",
          breedLabel:
            cultureId === "egyptian_old_kingdom" || cultureId === "egyptian_new_kingdom"
              ? "Nilotic Egyptian & White-Fronted Goose"
              : "White Heritage Courtyard & Canal Guard Goose",
          coatPrimaryHex:
            cultureId === "egyptian_old_kingdom" ? "#bfa07c" : "#f2eee6",
          coatSecondaryHex: "#7c6854",
          accentOrHornHex: "#de8234",
          scaleMultiplier: 1.0,
        };
        break;
      default: {
        const ext = EXTENSION_PROXY_CATALOG[sp];
        palettes[sp] = {
          species: sp,
          breedLabel: ext.silhouetteAdjustment,
          coatPrimaryHex: ext.coatPrimaryHex,
          coatSecondaryHex: ext.coatSecondaryHex,
          accentOrHornHex: "#5c4838",
          scaleMultiplier: ext.scaleMultiplier,
        };
      }
    }
  }

  return palettes;
}

/**
 * Returns the zooarchaeologically validated livestock, pack-animal, and ambient wildlife
 * roster for `cultureId`, enforcing hard historical anachronism gates (e.g. blocking
 * horses/chickens/camels at Old Kingdom Giza 2550 BCE, and blocking Old World ungulates
 * in Pre-Columbian Mesoamerica).
 */
export function getCultureAnimalRoster(cultureId: CultureId): CultureAnimalRoster {
  const theme = getCultureTheme(cultureId);
  const { faunaSpec } = theme;

  const allowedSpecies: CulturalAnimalKind[] = [
    ...faunaSpec.allowedBaseAnimals,
    ...faunaSpec.allowedExtensions,
  ];
  const allowedSet = new Set<string>(allowedSpecies);
  const forbiddenSet = new Set<string>(
    faunaSpec.forbiddenAnachronisms.map((item) => item.toLowerCase())
  );

  const extensionProxies = faunaSpec.allowedExtensions.map(
    (ext) => EXTENSION_PROXY_CATALOG[ext]
  );
  const coatPalettes = buildCultureCoatPalettes(cultureId, allowedSpecies);

  const isSpeciesAllowed = (speciesToken: string): boolean => {
    const norm = speciesToken.trim().toLowerCase();
    if (forbiddenSet.has(norm)) return false;
    return allowedSet.has(norm);
  };

  const filterValidAnimals = (
    requested: readonly string[]
  ): CulturalAnimalKind[] => {
    const out: CulturalAnimalKind[] = [];
    for (let i = 0; i < requested.length; i++) {
      const norm = requested[i].trim().toLowerCase();
      if (isSpeciesAllowed(norm)) {
        out.push(norm as CulturalAnimalKind);
      }
    }
    return out;
  };

  const assertNoAnachronisms = (
    requested: readonly string[]
  ): CulturalAnimalKind[] => {
    const violations: string[] = [];
    const valid: CulturalAnimalKind[] = [];
    for (let i = 0; i < requested.length; i++) {
      const raw = requested[i];
      const norm = raw.trim().toLowerCase();
      if (!isSpeciesAllowed(norm)) {
        violations.push(raw);
      } else {
        valid.push(norm as CulturalAnimalKind);
      }
    }
    if (violations.length > 0) {
      throw new Error(
        `Historical anachronism gate blocked [${violations.join(", ")}] in culture "${cultureId}" (${theme.dateRange}). ${faunaSpec.historicalNotes}`
      );
    }
    return valid;
  };

  return {
    cultureId,
    allowedSpecies,
    baseKitSpecies: faunaSpec.allowedBaseAnimals,
    extensionProxies,
    coatPalettes,
    wildCritters: faunaSpec.wildCritters,
    primaryDraftOrPackAnimal: faunaSpec.primaryDraftOrPackAnimal,
    workingVesselLabel: faunaSpec.workingVesselLabel,
    forbiddenAnachronisms: faunaSpec.forbiddenAnachronisms,
    isSpeciesAllowed,
    filterValidAnimals,
    assertNoAnachronisms,
  };
}
