import {
  resolveWorldCultureId,
  type CultureId,
} from "@/engine/types/cultureTheme";
import {
  MUSED_CITIES,
  MUSED_CITY_LIST,
  MUSED_CITY_SLUGS,
  buildMusedCityScene,
  getMusedCity,
  loadMusedCityPlan,
  type MusedCitySlug,
} from "./cities";
import {
  FACTORY_WORLD_IDS,
  createTinyGladeFactoryScene,
  requireScenario,
  scenarios as MUSED_FACTORY_SCENARIOS,
  type FactoryWorldId,
} from "./factories";
import {
  FARM_IDS,
  MUSED_FARMS,
  MUSED_FARM_LIST,
  type FarmId,
} from "./farms";

export {
  FARM_IDS,
  MUSED_FARMS,
  MUSED_FARM_LIST,
  MUSED_CITIES,
  MUSED_CITY_LIST,
  MUSED_CITY_SLUGS,
  getMusedCity,
  loadMusedCityPlan,
  buildMusedCityScene,
  FACTORY_WORLD_IDS,
  MUSED_FACTORY_SCENARIOS,
  requireScenario,
  createTinyGladeFactoryScene,
};
export type { FarmId, MusedCitySlug, FactoryWorldId };

export type HistoricalWorldDomain = "farm" | "city" | "factory";

export interface UnifiedWorldSummary {
  key: string;
  domain: HistoricalWorldDomain;
  slug: string;
  title: string;
  subtitle: string;
  cultureId: CultureId;
  isLiveTinyGladeScene: boolean;
}

export const ALL_HISTORICAL_WORLDS: UnifiedWorldSummary[] = [
  ...MUSED_FARM_LIST.map((f) => ({
    key: `farm:${f.id}`,
    domain: "farm" as const,
    slug: f.id,
    title: f.card.title,
    subtitle: f.card.subtitle,
    cultureId: resolveWorldCultureId("farm", f.id),
    isLiveTinyGladeScene: f.id === "roman",
  })),
  ...MUSED_CITY_LIST.map((c) => ({
    key: `city:${c.slug}`,
    domain: "city" as const,
    slug: c.slug,
    title: c.name,
    subtitle: `${c.peakHistoricalEra.name} (${c.defaultYear < 0 ? `${Math.abs(c.defaultYear)} BCE` : `${c.defaultYear} CE`})`,
    cultureId: resolveWorldCultureId("city", c.slug, c.defaultYear),
    isLiveTinyGladeScene: false,
  })),
  ...FACTORY_WORLD_IDS.map((id) => {
    const s = requireScenario(id);
    return {
      key: `factory:${id}`,
      domain: "factory" as const,
      slug: id,
      title: s.title,
      subtitle: `${s.location} · ${s.year}`,
      cultureId: resolveWorldCultureId("factory", id),
      isLiveTinyGladeScene: false,
    };
  }),
];
