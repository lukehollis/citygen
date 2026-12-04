// Central Tiny Glade Art Database — Master Runtime Registry & Lookup API
// Aggregates Monument, Linear, Archetype, Vernacular, Prop, Watercraft, Flora, and Character shards
// with lazy deterministic variants; source critic audits are never inherited by generated variants.

import type { Placed } from "@/worlds/cities/engine/landmarks";
import type { Palette } from "@/worlds/cities/engine/palette";
import { hashString, makeRng, type Rng } from "@/worlds/cities/engine/rng";
import type { Solid } from "@/worlds/cities/engine/solids";
import type {
  Culture,
  Landmark,
  LandmarkType,
  Material as LandmarkMaterial,
  Order,
  TreeKind,
} from "@/worlds/cities/engine/types";
import { TG_PLANT_SINK, TG_ROMAN_PALETTE, type TgPlantSpot } from "./kit/tgCityKit";
import { ProceduralVariantCatalog } from "./procedural/catalog";
import type {
  ArchetypeBlueprint,
  CharacterWardrobeBlueprint,
  FloraSpeciesBlueprint,
  LinearMonumentBlueprint,
  LinearSample,
  MonumentBlueprint,
  QuayPlan,
  MonumentBuildCtx,
  TinyGladeArtAssetMeta,
  UrbanPropBlueprint,
  VernacularBlueprint,
  VernacularBuildCtx,
} from "./types";

const MATERIAL_HEX: Record<LandmarkMaterial, string> = {
  marble: TG_ROMAN_PALETTE.carraraMarble,
  travertine: TG_ROMAN_PALETTE.travertine,
  limestone: "#e4d9c1",
  tufa: TG_ROMAN_PALETTE.anisTufa,
  brick: TG_ROMAN_PALETTE.opusBrick,
  concrete: "#cfc6b6",
  mudbrick: "#cfae7e",
  granite: "#a89f96",
  sandstone: "#dcbf8f",
  wood: TG_ROMAN_PALETTE.agedOak,
  plaster: TG_ROMAN_PALETTE.limewashCream,
  glass: "#9cb6c8",
  steel: "#8c939b",
};

function resolveOrder(lm: Landmark | undefined, culture: Culture): Order {
  if (lm?.order) return lm.order;
  if (culture === "greek") return "doric";
  if (culture === "egyptian") return "egyptian";
  if (
    culture === "roman" ||
    culture === "byzantine" ||
    culture === "renaissance" ||
    culture === "early_modern" ||
    culture === "industrial"
  ) {
    return "corinthian";
  }
  return "tuscan";
}

function upsertAsset<T extends { meta: { id: string } }>(items: T[], asset: T): void {
  const index = items.findIndex((item) => item.meta.id === asset.meta.id);
  if (index >= 0) items[index] = asset;
  else items.push(asset);
}

function vernacularSelectionUnit(
  ctx: VernacularBuildCtx,
  blueprintId: string,
  rngSalt: number
): number {
  const key = [
    ctx.districtCtx.d.id,
    ctx.c[0].toFixed(3),
    ctx.c[1].toFixed(3),
    rngSalt,
    blueprintId,
  ].join("|");
  let h = hashString(key);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

class TinyGladeArtDatabase {
  private monumentsByLandmarkId = new Map<string, MonumentBlueprint>();
  private allMonuments: MonumentBlueprint[] = [];
  private linearByAssetId = new Map<string, LinearMonumentBlueprint>();
  private linearByLandmarkId = new Map<string, LinearMonumentBlueprint>();
  private linearFallbacks = new Map<string, LinearMonumentBlueprint>();
  private archetypesByType = new Map<LandmarkType, ArchetypeBlueprint[]>();
  private allArchetypes: ArchetypeBlueprint[] = [];
  private vernacularList: VernacularBlueprint[] = [];
  private vernacularRejections = new Map<string, number>();
  private propsByKind = new Map<string, UrbanPropBlueprint>();
  private allProps: UrbanPropBlueprint[] = [];
  private floraByKind = new Map<TreeKind, FloraSpeciesBlueprint>();
  private allFlora: FloraSpeciesBlueprint[] = [];
  private charactersByMusedId = new Map<string, CharacterWardrobeBlueprint>();
  private allCharacters: CharacterWardrobeBlueprint[] = [];
  private proceduralVariants = new ProceduralVariantCatalog();
  private proceduralVariantsDirty = true;

  private syncProceduralVariants(): void {
    if (!this.proceduralVariantsDirty) return;
    this.proceduralVariants.sync({
      monuments: this.allMonuments,
      linear: Array.from(this.linearByAssetId.values()),
      archetypes: this.allArchetypes,
      vernacular: this.vernacularList,
      props: this.allProps,
      flora: this.allFlora,
    });
    this.proceduralVariantsDirty = false;
  }

  registerMonuments(list: MonumentBlueprint[]): void {
    this.proceduralVariantsDirty = true;
    for (const bp of list) {
      upsertAsset(this.allMonuments, bp);
      for (const lid of bp.meta.landmarkIds ?? []) {
        this.monumentsByLandmarkId.set(lid, bp);
      }
    }
  }

  registerLinearMonuments(list: LinearMonumentBlueprint[]): void {
    this.proceduralVariantsDirty = true;
    for (const bp of list) {
      this.linearByAssetId.set(bp.meta.id, bp);
      for (const lid of bp.landmarkIds) {
        if (lid === "*") {
          this.linearFallbacks.set(bp.linearKind, bp);
        } else {
          this.linearByLandmarkId.set(lid, bp);
        }
      }
    }
  }

  registerArchetypes(list: ArchetypeBlueprint[]): void {
    this.proceduralVariantsDirty = true;
    for (const bp of list) {
      upsertAsset(this.allArchetypes, bp);
      for (const t of bp.landmarkTypes) {
        const arr = (this.archetypesByType.get(t) ?? []).filter(
          (item) => item.meta.id !== bp.meta.id
        );
        arr.push(bp);
        arr.sort((a, b) => b.priority - a.priority);
        this.archetypesByType.set(t, arr);
      }
    }
  }

  registerVernacular(list: VernacularBlueprint[]): void {
    this.proceduralVariantsDirty = true;
    for (const bp of list) upsertAsset(this.vernacularList, bp);
  }

  registerProps(list: UrbanPropBlueprint[]): void {
    this.proceduralVariantsDirty = true;
    for (const bp of list) {
      upsertAsset(this.allProps, bp);
      this.propsByKind.set(bp.propKindId, bp);
    }
  }

  registerFlora(list: FloraSpeciesBlueprint[]): void {
    this.proceduralVariantsDirty = true;
    for (const bp of list) {
      upsertAsset(this.allFlora, bp);
      this.floraByKind.set(bp.treeKind, bp);
    }
  }

  registerCharacters(list: CharacterWardrobeBlueprint[]): void {
    for (const bp of list) {
      upsertAsset(this.allCharacters, bp);
      this.charactersByMusedId.set(bp.musedCharacterId, bp);
    }
  }

  makeMonumentCtx(
    p: Placed,
    pal: Palette,
    culture: Culture,
    lm?: Landmark
  ): MonumentBuildCtx {
    const rng = makeRng(
      Math.round(p.c[0] * 13 + p.c[1] * 7 + p.L * 5 + (lm?.id.length ?? 3) * 19) | 1
    );
    const matHex = lm?.material ? MATERIAL_HEX[lm.material] : undefined;
    return {
      p,
      pal,
      culture,
      lm,
      rng,
      order: resolveOrder(lm, culture),
      marble: p.color ?? matHex ?? pal.marble ?? TG_ROMAN_PALETTE.carraraMarble,
      stone: p.color ?? matHex ?? pal.stone ?? TG_ROMAN_PALETTE.travertine,
      brick: TG_ROMAN_PALETTE.opusBrick,
      plaster: TG_ROMAN_PALETTE.limewashCream,
      roof: rng.pick(TG_ROMAN_PALETTE.kilnTiles),
    };
  }

  /**
   * Resolves a bespoke Tiny Glade hero monument by `lm.id`, or an upgraded Tiny Glade `LandmarkType` archetype.
   * Returns `null` if no custom blueprint matches (falling back to Mused's standard generator).
   */
  buildLandmark(
    type: LandmarkType,
    p: Placed,
    pal: Palette,
    culture: Culture,
    lm?: Landmark
  ): Solid[] | null {
    if (lm?.id) {
      const hero = this.monumentsByLandmarkId.get(lm.id);
      if (hero) {
        return hero.build(this.makeMonumentCtx(p, pal, culture, lm));
      }
    }
    const candidates = this.archetypesByType.get(type);
    if (candidates?.length) {
      for (const arch of candidates) {
        if (!arch.cultures.includes(culture)) continue;
        if (arch.matches && !arch.matches(lm, culture, p)) continue;
        return arch.build(this.makeMonumentCtx(p, pal, culture, lm));
      }
    }
    return null;
  }

  /**
   * Resolves bespoke Tiny Glade linear monuments (Roman bridges like Pons Fabricius / Aelius, Aqua Claudia, etc.).
   */
  buildLinear(
    type: "aqueduct" | "bridge" | "mole" | "stoa",
    samples: LinearSample[],
    width: number,
    height: number,
    pal: Palette,
    lm?: Landmark
  ): Solid[] | null {
    if (type === "stoa") return null;
    const rng = makeRng((samples.length * 37 + Math.round((samples[0]?.p[0] ?? 1) * 11)) | 1);
    if (lm?.id) {
      const exact = this.linearByLandmarkId.get(lm.id);
      if (exact) return exact.buildLinear(samples, width, height, pal, rng, lm);
    }
    const fallback = this.linearFallbacks.get(type);
    if (fallback) return fallback.buildLinear(samples, width, height, pal, rng, lm);
    return null;
  }

  /**
   * Selects a weighted Tiny Glade vernacular urban building archetype for a district lot if registered.
   */
  buildVernacularHouse(
    ctx: VernacularBuildCtx,
    accept?: (solids: Solid[], blueprintId: string) => boolean
  ): { solids: Solid[]; chimneys?: [number, number, number][]; farHull?: Solid[]; blueprintId?: string; plants?: TgPlantSpot[] } | null {
    if (!this.vernacularList.length) return null;
    const eligible = this.vernacularList.filter(
      (v) => v.cultures.includes(ctx.culture) &&
        ctx.year >= v.meta.eraSpan[0] && ctx.year < v.meta.eraSpan[1] && v.matches(ctx)
    );
    if (!eligible.length) return null;
    const rngSalt = Math.floor(ctx.rng() * 4294967296);
    const ranked = eligible
      .map((candidate) => {
        const weight = Math.max(0.05, candidate.weight);
        const unit = vernacularSelectionUnit(ctx, candidate.meta.id, rngSalt);
        return { candidate, score: -Math.log1p(-unit) / weight };
      })
      .sort((a, b) => a.score - b.score);
    // A blueprint whose output fails the caller's quality gate on this particular lot is never emitted: the next
    // ranked blueprint is tried, and the rejection is counted so the blueprint's own size limits can be corrected.
    for (const { candidate } of ranked) {
      // the plants this blueprint asks for (window boxes, pots, pergolas): kept only if the blueprint is accepted
      TG_PLANT_SINK.open = true;
      TG_PLANT_SINK.spots.length = 0;
      let built: ReturnType<typeof candidate.build>;
      try {
        built = candidate.build(ctx);
      } finally {
        TG_PLANT_SINK.open = false;
      }
      if (!accept || accept(built.solids, candidate.meta.id)) {
        return { ...built, blueprintId: candidate.meta.id, plants: TG_PLANT_SINK.spots.splice(0) };
      }
      this.vernacularRejections.set(
        candidate.meta.id,
        (this.vernacularRejections.get(candidate.meta.id) ?? 0) + 1
      );
    }
    return null;
  }

  /** How often each vernacular blueprint was rejected by a quality gate since registration (plan audit). */
  getVernacularRejections(): Record<string, number> {
    return Object.fromEntries(this.vernacularRejections);
  }

  getPropBlueprint(propKindId: string): UrbanPropBlueprint | undefined {
    const base = this.propsByKind.get(propKindId);
    if (base) return base;
    this.syncProceduralVariants();
    return this.proceduralVariants.getProps().find((bp) => bp.meta.id === propKindId);
  }

  getFloraBlueprint(kind: TreeKind | string): FloraSpeciesBlueprint | undefined {
    const base = this.floraByKind.get(kind as TreeKind);
    if (base) return base;
    this.syncProceduralVariants();
    return this.proceduralVariants.getFlora().find((bp) => bp.meta.id === kind);
  }

  getCharacterWardrobe(musedId: string): CharacterWardrobeBlueprint | undefined {
    return this.charactersByMusedId.get(musedId) ??
      this.allCharacters.find((bp) => bp.meta.id === musedId);
  }

  getAllMetadata(): TinyGladeArtAssetMeta[] {
    return [
      ...this.getMonuments().map((m) => m.meta),
      ...this.getLinearMonuments().map((l) => l.meta),
      ...this.getArchetypes().map((a) => a.meta),
      ...this.getVernacular().map((v) => v.meta),
      ...this.getProps().map((p) => p.meta),
      ...this.getFlora().map((f) => f.meta),
      ...this.allCharacters.map((c) => c.meta),
    ];
  }

  /** A harbour monument's own quay plan, in its frame (see MonumentBlueprint.quay). */
  getQuayPlan(landmarkId: string, L: number, W: number, H: number): QuayPlan | null {
    return this.monumentsByLandmarkId.get(landmarkId)?.quay?.(L, W, H) ?? null;
  }

  getMonuments(): MonumentBlueprint[] {
    this.syncProceduralVariants();
    return [...this.allMonuments, ...this.proceduralVariants.getMonuments()];
  }

  getLinearMonuments(): LinearMonumentBlueprint[] {
    this.syncProceduralVariants();
    return [
      ...Array.from(this.linearByAssetId.values()),
      ...this.proceduralVariants.getLinearMonuments(),
    ];
  }

  getArchetypes(): ArchetypeBlueprint[] {
    this.syncProceduralVariants();
    return [...this.allArchetypes, ...this.proceduralVariants.getArchetypes()];
  }

  getVernacular(): VernacularBlueprint[] {
    this.syncProceduralVariants();
    return [...this.vernacularList, ...this.proceduralVariants.getVernacular()];
  }

  getProps(): UrbanPropBlueprint[] {
    this.syncProceduralVariants();
    return [...this.allProps, ...this.proceduralVariants.getProps()];
  }

  getFlora(): FloraSpeciesBlueprint[] {
    this.syncProceduralVariants();
    return [...this.allFlora, ...this.proceduralVariants.getFlora()];
  }

  getCharacters(): CharacterWardrobeBlueprint[] {
    return this.allCharacters;
  }
}

export const tinyGladeArtDB = new TinyGladeArtDatabase();
export type { Rng };
