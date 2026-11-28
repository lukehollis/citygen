import {
  createWoodlandAndClutter,
  type WoodlandSystem,
} from "../../scene/foliageAndTerrain";
import {
  createRomanCropFields,
  type PondSwimmerRipple,
  type RomanCropFieldsSystem,
} from "../../scene/romanCropFields";
import {
  getCultureTheme,
  type CulturalTreeKind,
  type CultureCropSpec,
  type CultureId,
} from "../types/cultureTheme";

export {
  createWoodlandAndClutter,
  createRomanCropFields,
  type WoodlandSystem,
  type RomanCropFieldsSystem,
  type PondSwimmerRipple,
};

export interface TreeCanopyPalette {
  crownLitHex: string;
  crownMidHex: string;
  crownShadowHex: string;
  trunkBarkHex: string;
}

export interface CultureFloraValidationResult {
  validCropIds: string[];
  blockedAnachronisms: string[];
}

export interface CultureFloraProfile {
  cultureId: CultureId;
  dominantTrees: readonly CulturalTreeKind[];
  normalizedTreeWeights: Readonly<Record<CulturalTreeKind, number>>;
  treePalettes: Readonly<Record<CulturalTreeKind, TreeCanopyPalette>>;
  crops: readonly CultureCropSpec[];
  groundSoilHex: string;
  meadowGrassHex: string;
  wildflowerHexes: readonly [string, string, string];
  forbiddenFloraAnachronisms: readonly string[];
  validateCrops: (requestedCropTokens: readonly string[]) => CultureFloraValidationResult;
}

const TREE_CANOPY_PALETTES: Readonly<Record<CulturalTreeKind, TreeCanopyPalette>> = {
  oak: {
    crownLitHex: "#7ba448",
    crownMidHex: "#557d36",
    crownShadowHex: "#355129",
    trunkBarkHex: "#5d4636",
  },
  cypress: {
    crownLitHex: "#4e7544",
    crownMidHex: "#365634",
    crownShadowHex: "#243b28",
    trunkBarkHex: "#584538",
  },
  olive: {
    crownLitHex: "#92a472",
    crownMidHex: "#6f8356",
    crownShadowHex: "#48593c",
    trunkBarkHex: "#6e6152",
  },
  date_palm: {
    crownLitHex: "#7ca24a",
    crownMidHex: "#567b36",
    crownShadowHex: "#385228",
    trunkBarkHex: "#7d6044",
  },
  acacia: {
    crownLitHex: "#8ba64e",
    crownMidHex: "#658038",
    crownShadowHex: "#435629",
    trunkBarkHex: "#6b4f38",
  },
  cedar: {
    crownLitHex: "#4d7850",
    crownMidHex: "#35583a",
    crownShadowHex: "#233c2a",
    trunkBarkHex: "#5c4232",
  },
  willow: {
    crownLitHex: "#8cb458",
    crownMidHex: "#668e3f",
    crownShadowHex: "#425f2e",
    trunkBarkHex: "#645341",
  },
  bamboo: {
    crownLitHex: "#8ebe54",
    crownMidHex: "#64943a",
    crownShadowHex: "#3e6229",
    trunkBarkHex: "#7c944c",
  },
  mulberry: {
    crownLitHex: "#7ea846",
    crownMidHex: "#567f32",
    crownShadowHex: "#375426",
    trunkBarkHex: "#664e3b",
  },
  cacao_ceiba: {
    crownLitHex: "#6ea244",
    crownMidHex: "#4a7a30",
    crownShadowHex: "#2e5022",
    trunkBarkHex: "#6e5a48",
  },
};

const ALL_TREE_KINDS: readonly CulturalTreeKind[] = [
  "oak",
  "cypress",
  "olive",
  "date_palm",
  "acacia",
  "cedar",
  "willow",
  "bamboo",
  "mulberry",
  "cacao_ceiba",
];

/**
 * Resolves the archaeobotanically grounded tree species weights, crop beds,
 * soil/meadow gouache tints, and Columbian-Exchange anachronism filter for any `CultureId`.
 */
export function getCultureFloraProfile(cultureId: CultureId): CultureFloraProfile {
  const theme = getCultureTheme(cultureId);
  const { floraSpec } = theme;

  const rawWeights: Record<CulturalTreeKind, number> = {
    oak: 0,
    cypress: 0,
    olive: 0,
    date_palm: 0,
    acacia: 0,
    cedar: 0,
    willow: 0,
    bamboo: 0,
    mulberry: 0,
    cacao_ceiba: 0,
  };

  let sum = 0;
  for (let i = 0; i < floraSpec.trees.length; i++) {
    const kind = floraSpec.trees[i];
    const w = floraSpec.treeWeights[kind] ?? 1.0 / floraSpec.trees.length;
    rawWeights[kind] = Math.max(0, w);
    sum += rawWeights[kind];
  }

  if (sum > 1e-6) {
    for (let i = 0; i < ALL_TREE_KINDS.length; i++) {
      const k = ALL_TREE_KINDS[i];
      rawWeights[k] = rawWeights[k] / sum;
    }
  } else if (floraSpec.trees.length > 0) {
    const uniform = 1.0 / floraSpec.trees.length;
    for (let i = 0; i < floraSpec.trees.length; i++) {
      rawWeights[floraSpec.trees[i]] = uniform;
    }
  }

  const forbiddenList = floraSpec.forbiddenFloraAnachronisms.map((item) =>
    item.toLowerCase()
  );
  const forbiddenSet = new Set(forbiddenList);

  const validateCrops = (
    requestedCropTokens: readonly string[]
  ): CultureFloraValidationResult => {
    const validCropIds: string[] = [];
    const blockedAnachronisms: string[] = [];
    for (let i = 0; i < requestedCropTokens.length; i++) {
      const token = requestedCropTokens[i];
      const norm = token.trim().toLowerCase();
      let isBlocked = forbiddenSet.has(norm);
      if (!isBlocked) {
        for (let f = 0; f < forbiddenList.length; f++) {
          if (norm.includes(forbiddenList[f])) {
            isBlocked = true;
            break;
          }
        }
      }
      if (isBlocked) {
        blockedAnachronisms.push(token);
      } else {
        validCropIds.push(token);
      }
    }
    return { validCropIds, blockedAnachronisms };
  };

  return {
    cultureId,
    dominantTrees: floraSpec.trees,
    normalizedTreeWeights: rawWeights,
    treePalettes: TREE_CANOPY_PALETTES,
    crops: floraSpec.crops,
    groundSoilHex: floraSpec.groundSoilHex,
    meadowGrassHex: floraSpec.meadowGrassHex,
    wildflowerHexes: floraSpec.wildflowerHexes,
    forbiddenFloraAnachronisms: floraSpec.forbiddenFloraAnachronisms,
    validateCrops,
  };
}
