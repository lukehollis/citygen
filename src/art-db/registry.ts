// Central Tiny Glade Art Database — Master Runtime Registry & Lookup API
// Aggregates all Monument, Linear, Archetype, Vernacular, Prop, Watercraft, Flora, and Character shards
// authored and audited across our 100+ subagent studio pipeline.

import type { Placed } from "@/worlds/cities/engine/landmarks";
import type { Palette } from "@/worlds/cities/engine/palette";
import { makeRng, type Rng } from "@/worlds/cities/engine/rng";
import type { Solid } from "@/worlds/cities/engine/solids";
import type {
  Culture,
  Landmark,
  LandmarkType,
  Material as LandmarkMaterial,
  Order,
  TreeKind,
} from "@/worlds/cities/engine/types";
import { TG_ROMAN_PALETTE } from "./kit/tgCityKit";
import type {
  ArchetypeBlueprint,
  CharacterWardrobeBlueprint,
  FloraSpeciesBlueprint,
  LinearMonumentBlueprint,
  LinearSample,
  MonumentBlueprint,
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

class TinyGladeArtDatabase {
  private monumentsByLandmarkId = new Map<string, MonumentBlueprint>();
  private allMonuments: MonumentBlueprint[] = [];
  private linearByLandmarkId = new Map<string, LinearMonumentBlueprint>();
  private linearFallbacks = new Map<string, LinearMonumentBlueprint>();
  private archetypesByType = new Map<LandmarkType, ArchetypeBlueprint[]>();
  private allArchetypes: ArchetypeBlueprint[] = [];
  private vernacularList: VernacularBlueprint[] = [];
  private propsByKind = new Map<string, UrbanPropBlueprint>();
  private allProps: UrbanPropBlueprint[] = [];
  private floraByKind = new Map<TreeKind, FloraSpeciesBlueprint>();
  private allFlora: FloraSpeciesBlueprint[] = [];
  private charactersByMusedId = new Map<string, CharacterWardrobeBlueprint>();
  private allCharacters: CharacterWardrobeBlueprint[] = [];

  registerMonuments(list: MonumentBlueprint[]): void {
    for (const bp of list) {
      this.allMonuments.push(bp);
      for (const lid of bp.meta.landmarkIds ?? []) {
        this.monumentsByLandmarkId.set(lid, bp);
      }
    }
  }

  registerLinearMonuments(list: LinearMonumentBlueprint[]): void {
    for (const bp of list) {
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
    for (const bp of list) {
      this.allArchetypes.push(bp);
      for (const t of bp.landmarkTypes) {
        const arr = this.archetypesByType.get(t) ?? [];
        arr.push(bp);
        arr.sort((a, b) => b.priority - a.priority);
        this.archetypesByType.set(t, arr);
      }
    }
  }

  registerVernacular(list: VernacularBlueprint[]): void {
    this.vernacularList.push(...list);
  }

  registerProps(list: UrbanPropBlueprint[]): void {
    for (const bp of list) {
      this.allProps.push(bp);
      this.propsByKind.set(bp.propKindId, bp);
    }
  }

  registerFlora(list: FloraSpeciesBlueprint[]): void {
    for (const bp of list) {
      this.allFlora.push(bp);
      this.floraByKind.set(bp.treeKind, bp);
    }
  }

  registerCharacters(list: CharacterWardrobeBlueprint[]): void {
    for (const bp of list) {
      this.allCharacters.push(bp);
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
    ctx: VernacularBuildCtx
  ): { solids: Solid[]; chimneys?: [number, number, number][] } | null {
    if (!this.vernacularList.length) return null;
    const eligible = this.vernacularList.filter(
      (v) => v.cultures.includes(ctx.culture) && v.matches(ctx)
    );
    if (!eligible.length) return null;
    let totalW = 0;
    for (const e of eligible) totalW += Math.max(0.05, e.weight);
    let pick = ctx.rng() * totalW;
    let chosen = eligible[eligible.length - 1];
    for (const e of eligible) {
      pick -= Math.max(0.05, e.weight);
      if (pick <= 0) {
        chosen = e;
        break;
      }
    }
    return chosen.build(ctx);
  }

  getPropBlueprint(propKindId: string): UrbanPropBlueprint | undefined {
    return this.propsByKind.get(propKindId);
  }

  getFloraBlueprint(kind: TreeKind): FloraSpeciesBlueprint | undefined {
    return this.floraByKind.get(kind);
  }

  getCharacterWardrobe(musedId: string): CharacterWardrobeBlueprint | undefined {
    return this.charactersByMusedId.get(musedId);
  }

  getAllMetadata(): TinyGladeArtAssetMeta[] {
    return [
      ...this.allMonuments.map((m) => m.meta),
      ...this.getLinearMonuments().map((l) => l.meta),
      ...this.allArchetypes.map((a) => a.meta),
      ...this.vernacularList.map((v) => v.meta),
      ...this.allProps.map((p) => p.meta),
      ...this.allFlora.map((f) => f.meta),
      ...this.allCharacters.map((c) => c.meta),
    ];
  }

  getMonuments(): MonumentBlueprint[] {
    return this.allMonuments;
  }

  getLinearMonuments(): LinearMonumentBlueprint[] {
    return Array.from(
      new Set([
        ...this.linearByLandmarkId.values(),
        ...this.linearFallbacks.values(),
      ])
    );
  }

  getArchetypes(): ArchetypeBlueprint[] {
    return this.allArchetypes;
  }

  getVernacular(): VernacularBlueprint[] {
    return this.vernacularList;
  }

  getProps(): UrbanPropBlueprint[] {
    return this.allProps;
  }

  getFlora(): FloraSpeciesBlueprint[] {
    return this.allFlora;
  }

  getCharacters(): CharacterWardrobeBlueprint[] {
    return this.allCharacters;
  }
}

export const tinyGladeArtDB = new TinyGladeArtDatabase();
export type { Rng };
