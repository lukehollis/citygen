import { makeRng } from "@/worlds/cities/engine/rng";
import { assertRomanVernacularQuality } from "../quality/romanVernacularQuality";
import type {
  ArchetypeBlueprint,
  FloraSpeciesBlueprint,
  LinearMonumentBlueprint,
  MonumentBlueprint,
  MonumentBuildCtx,
  TinyGladeArtAssetMeta,
  UrbanPropBlueprint,
  VernacularBlueprint,
  VernacularBuildCtx,
} from "../types";
import { transformGeometry } from "./geometryVariants";
import {
  isProceduralVariantId,
  proceduralSeed,
  proceduralSourceId,
  VARIANT_PRESETS,
  variantMetadata,
  type VariantPreset,
} from "./presets";
import {
  fitSolidsToEnvelope,
  mixHex,
  transformChimneys,
  transformSolids,
  variantPalette,
} from "./solidVariants";

const VERNACULAR_QUALITY_EXCLUSIONS = new Set([
  "vernacular:rome:v02-ostian-lightwell-insula",
  "vernacular:rome:v11-schola-collegii-guildhall",
  "vernacular:rome:v15-medieval-casa-torre",
  "vernacular:rome:v15-medieval-casa-a-schiera",
  "vernacular:rome:v16-renaissance-baroque-palazzo",
  "vernacular:rome:v16-baroque-roman-palazzetto",
]);

const VERNACULAR_PRESET_QUALITY_EXCLUSIONS = new Set([
  "vernacular:rome:v03-patrician-peristyle-domus|v03-pearl-low",
  "vernacular:rome:v07-fabrica-ferraria-smithy|v03-pearl-low",
]);

export interface ProceduralVariantSources {
  monuments: MonumentBlueprint[];
  linear: LinearMonumentBlueprint[];
  archetypes: ArchetypeBlueprint[];
  vernacular: VernacularBlueprint[];
  props: UrbanPropBlueprint[];
  flora: FloraSpeciesBlueprint[];
}

function monumentContextKey(ctx: MonumentBuildCtx): string {
  return [
    ctx.p.c[0], ctx.p.c[1], ctx.p.L, ctx.p.W, ctx.p.H, ctx.p.rot, ctx.p.y,
    ctx.culture, ctx.lm?.id ?? "generic",
  ].join("|");
}

function vernacularContextKey(ctx: VernacularBuildCtx): string {
  return [
    ctx.c[0], ctx.c[1], ctx.w, ctx.d, ctx.rot, ctx.y, ctx.year, ctx.floors,
    ctx.culture, ctx.districtCtx.d.id,
  ].join("|");
}

function monumentVariant(
  source: MonumentBlueprint,
  preset: VariantPreset
): MonumentBlueprint {
  const meta = variantMetadata(source.meta, preset);
  return {
    meta,
    build(ctx) {
      const pal = variantPalette(ctx.pal, preset);
      const rng = makeRng(proceduralSeed(meta.id, monumentContextKey(ctx)));
      const solids = source.build({
        ...ctx,
        pal,
        rng,
        marble: mixHex(ctx.marble, preset.stone, preset.colorBlend * 0.65),
        stone: mixHex(ctx.stone, preset.stone, preset.colorBlend),
        plaster: mixHex(ctx.plaster, preset.plaster, preset.colorBlend),
        roof: mixHex(ctx.roof, preset.roof, preset.colorBlend),
      });
      const anchor = { x: ctx.p.c[0], y: ctx.p.y, z: ctx.p.c[1] };
      const transformed = transformSolids(solids, preset, anchor);
      return fitSolidsToEnvelope(transformed, meta.dimensionsM, anchor).solids;
    },
  };
}

function archetypeVariant(
  source: ArchetypeBlueprint,
  preset: VariantPreset
): ArchetypeBlueprint {
  const monument = monumentVariant(source, preset);
  return {
    ...source,
    meta: monument.meta,
    landmarkTypes: [...source.landmarkTypes],
    cultures: [...source.cultures],
    build: monument.build,
  };
}

function vernacularVariant(
  source: VernacularBlueprint,
  preset: VariantPreset
): VernacularBlueprint {
  const meta = variantMetadata(source.meta, preset);
  return {
    meta,
    cultures: [...source.cultures],
    matches: (ctx) => source.matches(ctx),
    weight: source.weight,
    build(ctx) {
      const pal = variantPalette(ctx.pal, preset);
      const built = source.build({
        ...ctx,
        pal,
        wallColor: mixHex(ctx.wallColor, preset.plaster, preset.colorBlend),
        roofColor: mixHex(ctx.roofColor, preset.roof, preset.colorBlend),
        rng: makeRng(proceduralSeed(meta.id, vernacularContextKey(ctx))),
      });
      const anchor = { x: ctx.c[0], y: ctx.y, z: ctx.c[1] };
      const transformed = transformSolids(built.solids, preset, anchor);
      const fitted = fitSolidsToEnvelope(transformed, meta.dimensionsM, anchor);
      const chimneys = transformChimneys(built.chimneys, preset, anchor)?.map(([x, y, z]) => [
        anchor.x + (x - anchor.x) * fitted.scale,
        anchor.y + (y - anchor.y) * fitted.scale,
        anchor.z + (z - anchor.z) * fitted.scale,
      ] as [number, number, number]);
      const result = { solids: fitted.solids, chimneys };
      assertRomanVernacularQuality(result.solids, {
        culture: ctx.culture,
        floors: ctx.floors,
        w: ctx.w,
        d: ctx.d,
        y: ctx.y,
        c: ctx.c,
        districtId: ctx.districtCtx.d.id,
        blueprintId: meta.id,
      });
      return result;
    },
  };
}

function propVariant(
  source: UrbanPropBlueprint,
  preset: VariantPreset
): UrbanPropBlueprint {
  const meta = variantMetadata(source.meta, preset);
  const seed = proceduralSeed(meta.id, "geometry");
  return {
    ...source,
    meta,
    buildGeometry() {
      return transformGeometry(
        source.buildGeometry(seed),
        preset,
        meta.id,
        source.meta.id,
        seed,
        meta.dimensionsM
      );
    },
  };
}

function floraVariant(
  source: FloraSpeciesBlueprint,
  preset: VariantPreset
): FloraSpeciesBlueprint {
  const meta = variantMetadata(source.meta, preset);
  const seed = proceduralSeed(meta.id, "botany");
  return {
    meta,
    treeKind: source.treeKind,
    buildGeometry(_variant, lod) {
      return transformGeometry(
        source.buildGeometry(seed, lod),
        preset,
        meta.id,
        source.meta.id,
        seed,
        meta.dimensionsM
      );
    },
  };
}

function sourceKey(sources: ProceduralVariantSources): string {
  return [
    sources.monuments,
    sources.linear,
    sources.archetypes,
    sources.vernacular,
    sources.props,
    sources.flora,
  ].map((items) => items.map((item) => item.meta.id).join(",")).join(";");
}

export class ProceduralVariantCatalog {
  private key = "";
  private monuments: MonumentBlueprint[] = [];
  private linear: LinearMonumentBlueprint[] = [];
  private archetypes: ArchetypeBlueprint[] = [];
  private vernacular: VernacularBlueprint[] = [];
  private props: UrbanPropBlueprint[] = [];
  private flora: FloraSpeciesBlueprint[] = [];

  sync(sources: ProceduralVariantSources): void {
    const nextKey = sourceKey(sources);
    if (nextKey === this.key) return;
    this.key = nextKey;
    this.monuments = sources.monuments.flatMap((source) =>
      VARIANT_PRESETS.slice(0, 4).map((preset) => monumentVariant(source, preset))
    );
    this.linear = [];
    this.archetypes = sources.archetypes.flatMap((source) =>
      VARIANT_PRESETS.slice(0, 3).map((preset) => archetypeVariant(source, preset))
    );
    this.vernacular = sources.vernacular
      .filter((source) => !VERNACULAR_QUALITY_EXCLUSIONS.has(source.meta.id))
      .flatMap((source) =>
        VARIANT_PRESETS.slice(0, 4)
          .filter((preset) => !VERNACULAR_PRESET_QUALITY_EXCLUSIONS.has(`${source.meta.id}|${preset.key}`))
          .map((preset) => vernacularVariant(source, preset))
      );
    this.props = sources.props.flatMap((source) =>
      VARIANT_PRESETS.slice(0, 4).map((preset) => propVariant(source, preset))
    );
    this.flora = sources.flora.flatMap((source) =>
      VARIANT_PRESETS.map((preset) => floraVariant(source, preset))
    );
  }

  getMetadata(): TinyGladeArtAssetMeta[] {
    return [
      ...this.monuments.map((item) => item.meta),
      ...this.linear.map((item) => item.meta),
      ...this.archetypes.map((item) => item.meta),
      ...this.vernacular.map((item) => item.meta),
      ...this.props.map((item) => item.meta),
      ...this.flora.map((item) => item.meta),
    ];
  }

  getMonuments(): MonumentBlueprint[] { return this.monuments; }
  getLinearMonuments(): LinearMonumentBlueprint[] { return this.linear; }
  getArchetypes(): ArchetypeBlueprint[] { return this.archetypes; }
  getVernacular(): VernacularBlueprint[] { return this.vernacular; }
  getProps(): UrbanPropBlueprint[] { return this.props; }
  getFlora(): FloraSpeciesBlueprint[] { return this.flora; }

  findById(id: string): MonumentBlueprint | LinearMonumentBlueprint | ArchetypeBlueprint |
    VernacularBlueprint | UrbanPropBlueprint | FloraSpeciesBlueprint | undefined {
    if (!isProceduralVariantId(id)) return undefined;
    const sourceId = proceduralSourceId(id);
    return [
      ...this.monuments,
      ...this.linear,
      ...this.archetypes,
      ...this.vernacular,
      ...this.props,
      ...this.flora,
    ].find((item) => item.meta.id === id && proceduralSourceId(item.meta.id) === sourceId);
  }

  get count(): number {
    return this.monuments.length + this.linear.length + this.archetypes.length +
      this.vernacular.length + this.props.length + this.flora.length;
  }
}
