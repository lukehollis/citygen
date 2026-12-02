import type { BufferGeometry } from "three";
import { paletteFor } from "@/worlds/cities/engine/palette";
import { makeRng } from "@/worlds/cities/engine/rng";
import {
  beginLifeTable,
  MeshBuilder,
  meshSolid,
  type MeshData,
  type Solid,
} from "@/worlds/cities/engine/solids";
import { FOREVER } from "@/worlds/cities/engine/time";
import type { Ground } from "@/worlds/cities/engine/ground";
import { tinyGladeArtDB } from "../registry";
import type {
  ArchetypeBlueprint,
  FloraSpeciesBlueprint,
  LinearMonumentBlueprint,
  MonumentBlueprint,
  TinyGladeArtAssetMeta,
  UrbanPropBlueprint,
  VernacularBlueprint,
  VernacularBuildCtx,
} from "../types";
import { geometryBounds, geometrySignature } from "./geometryVariants";
import { isProceduralVariantId, proceduralSourceId } from "./presets";
import { solidSignature } from "./solidVariants";

const MINIMUM_ASSET_COUNT = 1200;
const BOUNDS_EPSILON_M = 0.005;

export const PROCEDURAL_REVIEW_PLAN = {
  status: "planned-not-visually-approved",
  exclusions: [
    "Character wardrobe-only variants are not registered because the current inspector renders only r15RoleId and would show identical actors.",
    "Generic linear variants are not registered because path length, terrain samples, pier spacing, and clearance require a path-aware generator rather than whole-assembly scaling.",
    "Vernacular v02, v11, v15, and both v16 sources are excluded after failing supported roof coverage; the low-roof preset is also excluded for v03 and v07. The existing quality thresholds are unchanged.",
  ],
  contactSheets: [
    "For each family, place the source and every preset side by side at identical camera, lighting, scale reference, and ground elevation; label source ID, variant ID, seed, and measured bounds.",
    "Capture 1600×1200 near sheets for one temple, one domed monument, one civic monument, one post-antique monument, an insula, a domus, a workshop, a market stall, a cart, a crane, both watercraft, and every flora species.",
    "Capture a second high-detail sheet for every registered variant of v01_subura_insula_tall and v03_patrician_peristyle_domus, including street, courtyard, roof, and rear oblique views; inspect real openings, supports, eaves, chimney contact, and lot clearance.",
    "Capture prop/flora sheets at LOD 0 and flora again at LOD 1; inspect grounded contacts, wheel/hull clearances, canopy silhouettes, custom normals, and pigment separation rather than accepting palette-only changes.",
  ],
  browserReview: [
    "Open /art-db, search each exact sampled variant ID, and confirm the selected card and rendered preview resolve to that ID through the unchanged inspector.",
    "Use 1600×1200 captures with the turntable paused at front three-quarter and rear three-quarter angles; orbit manually for roofs, courts, and undersides where necessary.",
    "Reject floating or intersecting additions, disconnected roof/wall contacts, crushed mouldings, illegible façade bays, out-of-lot eaves, flat shading regressions, and historically incongruous palette shifts.",
    "Record accepted/rejected IDs and captures separately from this programmatic report; no visual approval count is implied until those captures exist and are reviewed.",
  ],
} as const;

export interface VariantAuditEntry {
  id: string;
  sourceId: string;
  category: TinyGladeArtAssetMeta["category"];
  passed: boolean;
  deterministic: boolean;
  uniqueAgainstSourceAndSiblings: boolean;
  finite: boolean;
  bounded: boolean;
  vertexCount: number;
  triangleCount: number;
  measuredDimensionsM: [number, number, number] | null;
  issues: string[];
}

export interface ProceduralVariantAuditReport {
  passed: boolean;
  minimumAssetCount: number;
  baseAssetCount: number;
  variantCount: number;
  registeredAssetCount: number;
  uniqueMetadataIdCount: number;
  uniqueVariantOutputCount: number;
  uniqueAssetCount: number;
  passedVariantCount: number;
  categoryCounts: Record<string, { base: number; variants: number; passed: number }>;
  entries: VariantAuditEntry[];
  globalIssues: string[];
  reviewPlan: typeof PROCEDURAL_REVIEW_PLAN;
}

interface SolidBuild {
  solids: Solid[];
  chimneys?: [number, number, number][];
}

interface SolidMetrics {
  signature: string;
  vertexCount: number;
  triangleCount: number;
  dimensions: [number, number, number] | null;
  issues: string[];
}

interface SolidFamilyItem {
  meta: TinyGladeArtAssetMeta;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

function metadataIssues(
  meta: TinyGladeArtAssetMeta,
  source: TinyGladeArtAssetMeta
): string[] {
  const issues: string[] = [];
  if (!isProceduralVariantId(meta.id)) issues.push("variant ID lacks the procedural marker");
  if (proceduralSourceId(meta.id) !== source.id) issues.push("variant source ID does not match its source");
  if (meta.culture !== source.culture) issues.push("culture changed");
  if (meta.eraSpan[0] !== source.eraSpan[0] || meta.eraSpan[1] !== source.eraSpan[1]) {
    issues.push("eraSpan changed");
  }
  if (!Number.isInteger(meta.eraSpan[0]) || !Number.isInteger(meta.eraSpan[1]) || meta.eraSpan[0] >= meta.eraSpan[1]) {
    issues.push("eraSpan must contain ordered integer years");
  }
  if (meta.dimensionsM.length !== 3 || meta.dimensionsM.some((value) => !Number.isFinite(value) || value <= 0)) {
    issues.push(`dimensionsM must contain three positive finite values: ${meta.dimensionsM.join(", ")}`);
  }
  if (meta.audit !== undefined) issues.push("variant must not inherit a source critic audit");
  if (meta.historicalSources.length !== source.historicalSources.length ||
    meta.historicalSources.some((citation, i) => citation !== source.historicalSources[i])) {
    issues.push("historical sources must be preserved without invented citations");
  }
  if (meta.tinyGladeDetails.length <= source.tinyGladeDetails.length) {
    issues.push("variant geometry parameters are not documented in tinyGladeDetails");
  }
  return issues;
}

function collectFiniteIssues(value: unknown, path: string, issues: string[]): void {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) issues.push(`${path} is not finite`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => collectFiniteIssues(item, `${path}[${i}]`, issues));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      collectFiniteIssues(item, `${path}.${key}`, issues);
    }
  }
}

function solidShapeIssues(solid: Solid, index: number): string[] {
  const issues: string[] = [];
  collectFiniteIssues(solid, `solid[${index}]`, issues);
  if (!(solid.h > 0)) issues.push(`solid[${index}].h must be positive`);
  if (typeof solid.c !== "string" || solid.c.length === 0) issues.push(`solid[${index}].c is missing`);
  switch (solid.t) {
    case "box":
    case "bevel":
    case "gable":
    case "hip":
    case "pyr":
    case "vault":
    case "arcade":
      if (!(solid.w > 0) || !(solid.d > 0)) issues.push(`solid[${index}] has a non-positive plan dimension`);
      break;
    case "frustum":
      if (!(solid.w > 0) || !(solid.d > 0) || !(solid.w2 > 0) || !(solid.d2 > 0)) {
        issues.push(`solid[${index}] has a non-positive frustum dimension`);
      }
      break;
    case "cyl":
    case "dome":
    case "column":
      if (!(solid.r > 0)) issues.push(`solid[${index}].r must be positive`);
      break;
    case "ring":
      if (!(solid.rx > 0) || !(solid.rz > 0) || !(solid.th > 0)) {
        issues.push(`solid[${index}] has a non-positive ring dimension`);
      }
      break;
    case "ext":
      if (solid.pts.length < 3) issues.push(`solid[${index}] has fewer than three footprint points`);
      break;
  }
  if (solid.t === "arcade" && (!Number.isInteger(solid.n) || solid.n < 1 || !(solid.aw > 0) || solid.ah < 0)) {
    issues.push(`solid[${index}] has invalid arcade opening parameters`);
  }
  return issues;
}

function meshDimensions(mesh: MeshData): [number, number, number] | null {
  if (mesh.positions.length < 9) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const value = mesh.positions[i + axis];
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }
  return [max[0] - min[0], max[2] - min[2], max[1] - min[1]];
}

function auditSolidBuild(build: SolidBuild): SolidMetrics {
  const issues: string[] = [];
  if (!Array.isArray(build.solids) || build.solids.length === 0) {
    return {
      signature: solidSignature(build.solids ?? [], build.chimneys),
      vertexCount: 0,
      triangleCount: 0,
      dimensions: null,
      issues: ["build returned no solids"],
    };
  }
  build.solids.forEach((solid, index) => issues.push(...solidShapeIssues(solid, index)));
  collectFiniteIssues(build.chimneys, "chimneys", issues);
  let mesh: MeshData;
  const builder = new MeshBuilder();
  try {
    for (const solid of build.solids) meshSolid(builder, solid, 0);
    mesh = builder.build();
  } catch (error) {
    issues.push(`meshSolid failed: ${errorMessage(error)}`);
    return {
      signature: solidSignature(build.solids, build.chimneys),
      vertexCount: builder.vertexCount,
      triangleCount: builder.triangleCount,
      dimensions: null,
      issues,
    };
  }
  for (let i = 0; i < mesh.positions.length; i++) {
    if (!Number.isFinite(mesh.positions[i])) {
      issues.push(`mesh position[${i}] is not finite`);
      break;
    }
  }
  if (builder.vertexCount === 0 || builder.triangleCount === 0) issues.push("real mesh path emitted no triangles");
  return {
    signature: solidSignature(build.solids, build.chimneys),
    vertexCount: builder.vertexCount,
    triangleCount: builder.triangleCount,
    dimensions: meshDimensions(mesh),
    issues,
  };
}

function boundsIssues(
  measured: [number, number, number] | null,
  expected: [number, number, number]
): string[] {
  if (!measured) return ["cannot measure empty geometry bounds"];
  const labels = ["length", "width", "height"];
  return measured.flatMap((value, axis) => {
    const epsilon = BOUNDS_EPSILON_M + expected[axis] * 1e-6;
    return value > expected[axis] + epsilon
      ? [`${labels[axis]} ${value.toFixed(4)}m exceeds variant bound ${expected[axis].toFixed(4)}m`]
      : [];
  });
}

function emptyEntry(meta: TinyGladeArtAssetMeta): VariantAuditEntry {
  return {
    id: meta.id,
    sourceId: proceduralSourceId(meta.id),
    category: meta.category,
    passed: false,
    deterministic: false,
    uniqueAgainstSourceAndSiblings: false,
    finite: false,
    bounded: false,
    vertexCount: 0,
    triangleCount: 0,
    measuredDimensionsM: null,
    issues: [],
  };
}

function auditSolidFamily<T extends SolidFamilyItem>(
  sources: T[],
  variants: T[],
  build: (blueprint: T, metaForContext: TinyGladeArtAssetMeta) => SolidBuild
): VariantAuditEntry[] {
  const sourceMap = new Map(sources.map((source) => [source.meta.id, source]));
  const variantsBySource = new Map<string, T[]>();
  for (const variant of variants) {
    const sourceId = proceduralSourceId(variant.meta.id);
    const group = variantsBySource.get(sourceId) ?? [];
    group.push(variant);
    variantsBySource.set(sourceId, group);
  }
  const entries: VariantAuditEntry[] = [];
  for (const [sourceId, group] of variantsBySource) {
    const source = sourceMap.get(sourceId);
    if (!source) {
      for (const variant of group) {
        const entry = emptyEntry(variant.meta);
        entry.issues.push("source blueprint is not registered");
        entries.push(entry);
      }
      continue;
    }
    let baseSignature = "";
    try {
      baseSignature = auditSolidBuild(build(source, source.meta)).signature;
    } catch (error) {
      baseSignature = `SOURCE_ERROR:${errorMessage(error)}`;
    }
    const siblingSignatures = new Map<string, string>();
    if (baseSignature && !baseSignature.startsWith("SOURCE_ERROR:")) {
      siblingSignatures.set(baseSignature, source.meta.id);
    }
    for (const variant of group) {
      const entry = emptyEntry(variant.meta);
      entry.issues.push(...metadataIssues(variant.meta, source.meta));
      try {
        const firstBuild = build(variant, source.meta);
        const metrics = auditSolidBuild(firstBuild);
        entry.vertexCount = metrics.vertexCount;
        entry.triangleCount = metrics.triangleCount;
        entry.measuredDimensionsM = metrics.dimensions;
        entry.issues.push(...metrics.issues);
        entry.finite = !metrics.issues.some((issue) => issue.includes("not finite") || issue.includes("meshSolid failed"));
        const dimensionIssues = boundsIssues(metrics.dimensions, variant.meta.dimensionsM);
        entry.issues.push(...dimensionIssues);
        entry.bounded = dimensionIssues.length === 0;

        const second = build(variant, source.meta);
        const secondSignature = solidSignature(second.solids, second.chimneys);
        entry.deterministic = metrics.signature === secondSignature;
        if (!entry.deterministic) entry.issues.push("two builds with identical inputs produced different solid signatures");

        const duplicate = siblingSignatures.get(metrics.signature);
        entry.uniqueAgainstSourceAndSiblings = !duplicate && !baseSignature.startsWith("SOURCE_ERROR:");
        if (duplicate) entry.issues.push(`geometry/material signature duplicates ${duplicate}`);
        if (baseSignature.startsWith("SOURCE_ERROR:")) entry.issues.push(baseSignature);
        if (!duplicate) siblingSignatures.set(metrics.signature, variant.meta.id);
      } catch (error) {
        entry.issues.push(`build failed: ${errorMessage(error)}`);
      }
      entry.passed = entry.deterministic && entry.uniqueAgainstSourceAndSiblings && entry.finite &&
        entry.bounded && entry.issues.length === 0;
      entries.push(entry);
    }
  }
  return entries;
}

function bufferGeometryIssues(geometry: BufferGeometry): string[] {
  const issues: string[] = [];
  const position = geometry.getAttribute("position");
  if (!position || position.itemSize < 3 || position.count < 3) return ["position attribute is missing or empty"];
  if (!geometry.getAttribute("normal")) issues.push("normal attribute is missing");
  if (!geometry.getAttribute("color")) issues.push("color attribute is missing");
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    for (let i = 0; i < attribute.array.length; i++) {
      if (!Number.isFinite(Number(attribute.array[i]))) {
        issues.push(`${name}[${i}] is not finite`);
        break;
      }
    }
  }
  if (geometry.index) {
    for (let i = 0; i < geometry.index.array.length; i++) {
      const index = geometry.index.array[i];
      if (!Number.isInteger(index) || index < 0 || index >= position.count) {
        issues.push(`index[${i}] is outside the position attribute`);
        break;
      }
    }
  }
  return issues;
}

function auditBufferFamily<T extends SolidFamilyItem>(
  sources: T[],
  variants: T[],
  build: (blueprint: T) => BufferGeometry
): VariantAuditEntry[] {
  const sourceMap = new Map(sources.map((source) => [source.meta.id, source]));
  const variantsBySource = new Map<string, T[]>();
  for (const variant of variants) {
    const sourceId = proceduralSourceId(variant.meta.id);
    const group = variantsBySource.get(sourceId) ?? [];
    group.push(variant);
    variantsBySource.set(sourceId, group);
  }
  const entries: VariantAuditEntry[] = [];
  for (const [sourceId, group] of variantsBySource) {
    const source = sourceMap.get(sourceId);
    if (!source) {
      for (const variant of group) {
        const entry = emptyEntry(variant.meta);
        entry.issues.push("source blueprint is not registered");
        entries.push(entry);
      }
      continue;
    }
    let baseSignature = "";
    let baseGeometry: BufferGeometry | null = null;
    try {
      baseGeometry = build(source);
      baseSignature = geometrySignature(baseGeometry);
    } catch (error) {
      baseSignature = `SOURCE_ERROR:${errorMessage(error)}`;
    } finally {
      baseGeometry?.dispose();
    }
    const siblingSignatures = new Map<string, string>();
    if (baseSignature && !baseSignature.startsWith("SOURCE_ERROR:")) {
      siblingSignatures.set(baseSignature, source.meta.id);
    }
    for (const variant of group) {
      const entry = emptyEntry(variant.meta);
      entry.issues.push(...metadataIssues(variant.meta, source.meta));
      let geometry: BufferGeometry | null = null;
      let repeat: BufferGeometry | null = null;
      try {
        geometry = build(variant);
        const issues = bufferGeometryIssues(geometry);
        entry.issues.push(...issues);
        entry.finite = !issues.some((issue) => issue.includes("not finite"));
        const position = geometry.getAttribute("position");
        entry.vertexCount = position?.count ?? 0;
        entry.triangleCount = geometry.index ? geometry.index.count / 3 : entry.vertexCount / 3;
        const bounds = geometryBounds(geometry);
        entry.measuredDimensionsM = bounds ? [bounds.size[0], bounds.size[2], bounds.size[1]] : null;
        const dimensionIssues = boundsIssues(entry.measuredDimensionsM, variant.meta.dimensionsM);
        entry.issues.push(...dimensionIssues);
        entry.bounded = dimensionIssues.length === 0;
        const signature = geometrySignature(geometry);
        repeat = build(variant);
        entry.deterministic = signature === geometrySignature(repeat);
        if (!entry.deterministic) entry.issues.push("two builds produced different buffer signatures");
        const duplicate = siblingSignatures.get(signature);
        entry.uniqueAgainstSourceAndSiblings = !duplicate && !baseSignature.startsWith("SOURCE_ERROR:");
        if (duplicate) entry.issues.push(`geometry/material signature duplicates ${duplicate}`);
        if (baseSignature.startsWith("SOURCE_ERROR:")) entry.issues.push(baseSignature);
        if (!duplicate) siblingSignatures.set(signature, variant.meta.id);
      } catch (error) {
        entry.issues.push(`build failed: ${errorMessage(error)}`);
      } finally {
        geometry?.dispose();
        repeat?.dispose();
      }
      entry.passed = entry.deterministic && entry.uniqueAgainstSourceAndSiblings && entry.finite &&
        entry.bounded && entry.issues.length === 0;
      entries.push(entry);
    }
  }
  return entries;
}

function monumentBuild(bp: MonumentBlueprint, meta: TinyGladeArtAssetMeta): SolidBuild {
  const pal = paletteFor("roman");
  const p = { c: [0, 0] as [number, number], L: meta.dimensionsM[0], W: meta.dimensionsM[1], H: meta.dimensionsM[2], rot: 0, y: 0 };
  return { solids: bp.build(tinyGladeArtDB.makeMonumentCtx(p, pal, "roman")) };
}

function linearBuild(bp: LinearMonumentBlueprint, meta: TinyGladeArtAssetMeta): SolidBuild {
  const samples = [-36, -24, -12, 0, 12, 24, 36].map((x) => ({
    p: [x, 0] as [number, number],
    dir: [1, 0] as [number, number],
    y: Math.abs(x) > 26 ? 4 : 0,
  }));
  return {
    solids: bp.buildLinear(
      samples,
      meta.dimensionsM[1] || 8,
      meta.dimensionsM[2] || 16,
      paletteFor("roman"),
      makeRng(77)
    ),
  };
}

function vernacularContext(meta: TinyGladeArtAssetMeta): VernacularBuildCtx {
  const pal = paletteFor("roman");
  const fakeGround = { minUnder: () => 0, height: () => 0 } as unknown as Ground;
  const [length, width, height] = meta.dimensionsM;
  return {
    c: [0, 0],
    w: length || 14,
    d: width || 14,
    rot: 0,
    front: [0, 1],
    y: 0,
    year: Math.floor((meta.eraSpan[0] + meta.eraSpan[1]) / 2),
    floors: Math.max(2, Math.round((height || 12) / 3.4)),
    floorH: 3.4,
    wealth: 0.6,
    density: 0.85,
    use: "residential",
    shop: true,
    terrace: false,
    wallColor: pal.walls[0],
    roofColor: pal.roofs[0],
    pal,
    culture: "roman",
    districtCtx: {
      d: { id: "preview", name: "Preview", points: [] },
      poly: [],
      angle: 0,
      life: FOREVER,
      culture: "roman",
      pal,
      area: 400,
    },
    ground: fakeGround,
    rng: makeRng(42),
    info: { floors: 4, shop: true },
  };
}

function categoryCounts(
  allMetadata: TinyGladeArtAssetMeta[],
  entries: VariantAuditEntry[]
): Record<string, { base: number; variants: number; passed: number }> {
  const result: Record<string, { base: number; variants: number; passed: number }> = {};
  for (const meta of allMetadata) {
    const row = result[meta.category] ??= { base: 0, variants: 0, passed: 0 };
    if (isProceduralVariantId(meta.id)) row.variants++;
    else row.base++;
  }
  for (const entry of entries) {
    if (entry.passed) result[entry.category].passed++;
  }
  return result;
}

export function auditProceduralVariantCatalog(): ProceduralVariantAuditReport {
  const allMetadata = tinyGladeArtDB.getAllMetadata();
  const baseMetadata = allMetadata.filter((meta) => !isProceduralVariantId(meta.id));
  const variantMetadata = allMetadata.filter((meta) => isProceduralVariantId(meta.id));
  const globalIssues: string[] = [];
  const idOwners = new Map<string, number>();
  for (const meta of allMetadata) idOwners.set(meta.id, (idOwners.get(meta.id) ?? 0) + 1);
  for (const [id, count] of idOwners) {
    if (count > 1) globalIssues.push(`metadata ID ${id} occurs ${count} times`);
  }
  if (allMetadata.length < MINIMUM_ASSET_COUNT) {
    globalIssues.push(`registered asset count ${allMetadata.length} is below ${MINIMUM_ASSET_COUNT}`);
  }

  const monuments = tinyGladeArtDB.getMonuments();
  const linear = tinyGladeArtDB.getLinearMonuments();
  const archetypes = tinyGladeArtDB.getArchetypes();
  const vernacular = tinyGladeArtDB.getVernacular();
  const props = tinyGladeArtDB.getProps();
  const flora = tinyGladeArtDB.getFlora();
  const split = <T extends SolidFamilyItem>(items: T[]): { base: T[]; variants: T[] } => ({
    base: items.filter((item) => !isProceduralVariantId(item.meta.id)),
    variants: items.filter((item) => isProceduralVariantId(item.meta.id)),
  });

  beginLifeTable();
  const monumentSets = split(monuments);
  const linearSets = split(linear);
  const archetypeSets = split(archetypes);
  const vernacularSets = split(vernacular);
  const propSets = split(props);
  const floraSets = split(flora);
  const entries: VariantAuditEntry[] = [
    ...auditSolidFamily<MonumentBlueprint>(monumentSets.base, monumentSets.variants, monumentBuild),
    ...auditSolidFamily<LinearMonumentBlueprint>(linearSets.base, linearSets.variants, linearBuild),
    ...auditSolidFamily<ArchetypeBlueprint>(archetypeSets.base, archetypeSets.variants, monumentBuild),
    ...auditSolidFamily<VernacularBlueprint>(
      vernacularSets.base,
      vernacularSets.variants,
      (bp, meta) => bp.build(vernacularContext(meta))
    ),
    ...auditBufferFamily<UrbanPropBlueprint>(propSets.base, propSets.variants, (bp) => bp.buildGeometry(0)),
    ...auditBufferFamily<FloraSpeciesBlueprint>(floraSets.base, floraSets.variants, (bp) => bp.buildGeometry(0, 0)),
  ];

  for (const bp of propSets.variants) {
    if (tinyGladeArtDB.getPropBlueprint(bp.meta.id) !== bp) {
      globalIssues.push(`prop ID lookup failed for ${bp.meta.id}`);
    }
  }
  for (const bp of floraSets.variants) {
    if (tinyGladeArtDB.getFloraBlueprint(bp.meta.id) !== bp) {
      globalIssues.push(`flora ID lookup failed for ${bp.meta.id}`);
    }
  }

  const uniqueVariantOutputCount = entries.filter((entry) => entry.uniqueAgainstSourceAndSiblings).length;
  const passedVariantCount = entries.filter((entry) => entry.passed).length;
  if (entries.length !== variantMetadata.length) {
    globalIssues.push(`audited ${entries.length} variants but metadata contains ${variantMetadata.length}`);
  }
  if (uniqueVariantOutputCount !== variantMetadata.length) {
    globalIssues.push(`${variantMetadata.length - uniqueVariantOutputCount} variants are duplicate or lack a verified source comparison`);
  }
  const report: ProceduralVariantAuditReport = {
    passed: false,
    minimumAssetCount: MINIMUM_ASSET_COUNT,
    baseAssetCount: baseMetadata.length,
    variantCount: variantMetadata.length,
    registeredAssetCount: allMetadata.length,
    uniqueMetadataIdCount: idOwners.size,
    uniqueVariantOutputCount,
    uniqueAssetCount: baseMetadata.length + uniqueVariantOutputCount,
    passedVariantCount,
    categoryCounts: categoryCounts(allMetadata, entries),
    entries,
    globalIssues,
    reviewPlan: PROCEDURAL_REVIEW_PLAN,
  };
  report.passed = globalIssues.length === 0 && passedVariantCount === variantMetadata.length &&
    allMetadata.length >= MINIMUM_ASSET_COUNT && idOwners.size === allMetadata.length;
  return report;
}
