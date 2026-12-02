import {
  bevelSize,
  ROOF,
  SURF,
  type Solid,
  type Surface,
} from "@/worlds/cities/engine/solids";
import type { Culture } from "@/worlds/cities/engine/types";

/**
 * Geometry thresholds calibrated against the emitted solids of the Roman v01-v14
 * vernacular shards, including plinth-supported walls and segmented courtyard roofs.
 * Coverage is the summed footprint of qualifying solids divided by the requested lot
 * area, clamped to one; overlap therefore cannot make a small structure fail.
 */
export const ROMAN_VERNACULAR_QUALITY_RULES = {
  cultures: ["roman", "byzantine"] as const,
  dimensionEpsilonM: 1e-6,
  groundToleranceM: 0.06,
  foundationSupportToleranceM: 0.08,
  roofBaseToleranceM: 0.5,
  minSolidHeightM: 0.01,
  minStructuralWallHeightM: 1.2,
  minStructuralWallFootprintM2: 0.12,
  maxFoundationHeightM: 1.5,
  minFoundationHeightM: 0.1,
  minFoundationSupportOverlap: 0.2,
  minGroundedWallCoverage: 0.06,
  minFacadeOrMasonryCoverage: 0.05,
  minArchitecturalDetailSolids: 8,
  architecturalDetailSolidsPerFloor: 3,
  minFramedOpeningDetailSolids: 2,
  minCorniceOrEaveDetailSolids: 1,
  maxOpeningFrameDepthM: 0.35,
  minOpeningFrameHeightM: 0.3,
  maxCorniceOrEaveHeightM: 0.5,
  minCorniceOrEaveLengthM: 1,
  minRoofCoverage: 0.25,
  minRoofBearingWallAreaM2: 0.5,
  maxRoofBearingWallAreaM2: 4,
  roofBearingWallAreaRatio: 0.02,
  maxFlatRoofThicknessM: 0.6,
} as const;

export interface RomanVernacularQualityContext {
  culture: Culture;
  floors: number;
  w: number;
  d: number;
  y: number;
  c?: readonly [number, number];
  districtId?: string;
  blueprintId?: string;
}

export type RomanVernacularQualityIssueCode =
  | "invalid-context"
  | "empty-solids"
  | "invalid-solid"
  | "invalid-building-envelope"
  | "ungrounded-structure"
  | "missing-facade-or-masonry"
  | "insufficient-architectural-detail"
  | "missing-framed-openings"
  | "missing-cornice-or-eaves"
  | "missing-roof"
  | "non-terracotta-roof";

export interface RomanVernacularQualityIssue {
  code: RomanVernacularQualityIssueCode;
  message: string;
  solidIndices?: number[];
}

export interface RomanVernacularQualityMetrics {
  solidCount: number;
  validSolidCount: number;
  buildingFootprintM2: number;
  buildingHeightM: number;
  structuralWallCount: number;
  groundedWallCount: number;
  groundedWallCoverage: number;
  facadeOrMasonryWallCount: number;
  facadeOrMasonryCoverage: number;
  architecturalDetailCount: number;
  requiredArchitecturalDetailCount: number;
  framedOpeningDetailCount: number;
  corniceOrEaveDetailCount: number;
  pitchedRoofCount: number;
  flatRoofCount: number;
  roofKind: "not-applicable" | "missing" | "pitched" | "flat";
  roofCoverage: number;
  terracottaRoofCoverage: number;
  roofBearingWallTopY: number | null;
}

export interface RomanVernacularQualityReport {
  applicable: boolean;
  culture: Culture;
  passed: boolean;
  issues: RomanVernacularQualityIssue[];
  metrics: RomanVernacularQualityMetrics;
}

interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface AuditedSolid {
  index: number;
  solid: Solid;
  area: number;
  bounds: Bounds;
  baseY: number;
  topY: number;
}

const isTargetCulture = (culture: Culture): boolean =>
  culture === "roman" || culture === "byzantine";

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const ratio = (area: number, lotArea: number): number =>
  Math.min(1, area / lotArea);

const surfaceProblems = (
  surface: Surface | undefined,
  field: "surf" | "top"
): string[] => {
  if (surface === undefined) return [];
  if (!surface || typeof surface !== "object") return [`${field} must be a Surface`];
  const problems: string[] = [];
  for (const key of ["k", "s", "a", "b", "base"] as const) {
    const value = surface[key];
    if (value !== undefined && !finite(value)) {
      problems.push(`${field}.${key} must be finite`);
    }
  }
  if (!finite(surface.k)) problems.push(`${field}.k is required`);
  return problems;
};

function validateSolid(solid: Solid): string[] {
  if (!solid || typeof solid !== "object") return ["solid must be an object"];
  const problems: string[] = [];
  const number = (
    field: string,
    value: unknown,
    minimum?: number,
    required = true
  ): void => {
    if (value === undefined && !required) return;
    if (!finite(value)) {
      problems.push(`${field} must be a finite number`);
      return;
    }
    if (minimum !== undefined && value < minimum) {
      problems.push(`${field} must be >= ${minimum}`);
    }
  };

  if (solid.t !== "ext") {
    number("x", solid.x);
    number("z", solid.z);
  }
  number("y", solid.y);
  number("h", solid.h, ROMAN_VERNACULAR_QUALITY_RULES.minSolidHeightM);
  number("g", solid.g, undefined, false);
  problems.push(...surfaceProblems(solid.surf, "surf"));
  problems.push(...surfaceProblems(solid.top, "top"));

  switch (solid.t) {
    case "box":
    case "bevel":
    case "gable":
    case "hip":
    case "pyr":
    case "vault":
      number("w", solid.w, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("d", solid.d, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("rot", solid.rot, undefined, false);
      if (solid.t === "bevel") number("bevel", solid.bevel, 0);
      if (solid.t === "vault") number("seg", solid.seg, 3, false);
      break;
    case "frustum":
      number("w", solid.w, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("d", solid.d, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("w2", solid.w2, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("d2", solid.d2, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("rot", solid.rot, undefined, false);
      break;
    case "cyl":
      number("r", solid.r, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("r2", solid.r2, 0, false);
      number("seg", solid.seg, 3, false);
      break;
    case "dome":
      number("r", solid.r, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("seg", solid.seg, 3, false);
      break;
    case "ring":
      number("rx", solid.rx, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("rz", solid.rz, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("th", solid.th, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("rot", solid.rot, undefined, false);
      number("seg", solid.seg, 3, false);
      number("a0", solid.a0, undefined, false);
      number("a1", solid.a1, undefined, false);
      break;
    case "ext": {
      if (!Array.isArray(solid.pts) || solid.pts.length < 3) {
        problems.push("pts must contain at least three vertices");
        break;
      }
      for (let i = 0; i < solid.pts.length; i++) {
        const point: unknown = solid.pts[i];
        if (
          !Array.isArray(point) ||
          point.length !== 2 ||
          !finite(point[0]) ||
          !finite(point[1])
        ) {
          problems.push(`pts[${i}] must contain two finite coordinates`);
        }
      }
      if (problems.length === 0 && polygonArea(solid.pts) < ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM) {
        problems.push("pts must enclose a positive footprint");
      }
      break;
    }
    case "arcade":
      number("w", solid.w, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("d", solid.d, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("n", solid.n, 1);
      number("aw", solid.aw, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      number("ah", solid.ah, 0);
      number("rot", solid.rot, undefined, false);
      if (finite(solid.n) && !Number.isInteger(solid.n)) problems.push("n must be an integer");
      break;
    case "column":
      number("r", solid.r, ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM);
      break;
    default:
      problems.push("unsupported solid type");
  }

  if (problems.length > 0) {
    problems.unshift(`invalid ${solid.t} solid`);
  }
  return problems;
}

function polygonArea(points: readonly (readonly number[])[]): number {
  let twiceArea = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(twiceArea) * 0.5;
}

function rectangleBounds(solid: Solid & { x: number; z: number; w: number; d: number; rot?: number }): Bounds {
  const rot = solid.rot ?? 0;
  const cos = Math.abs(Math.cos(rot));
  const sin = Math.abs(Math.sin(rot));
  const ex = (cos * solid.w + sin * solid.d) * 0.5;
  const ez = (sin * solid.w + cos * solid.d) * 0.5;
  return {
    minX: solid.x - ex,
    maxX: solid.x + ex,
    minZ: solid.z - ez,
    maxZ: solid.z + ez,
  };
}

function footprint(solid: Solid): { area: number; bounds: Bounds } {
  switch (solid.t) {
    case "bevel": {
      const bevel = bevelSize(solid);
      return { area: solid.w * solid.d - 2 * bevel * bevel, bounds: rectangleBounds(solid) };
    }
    case "box":
    case "gable":
    case "hip":
    case "pyr":
    case "frustum":
    case "vault":
    case "arcade":
      return { area: solid.w * solid.d, bounds: rectangleBounds(solid) };
    case "cyl": {
      const boundsRadius = Math.max(solid.r, solid.r2 ?? 0);
      return {
        area: Math.PI * solid.r * solid.r,
        bounds: {
          minX: solid.x - boundsRadius,
          maxX: solid.x + boundsRadius,
          minZ: solid.z - boundsRadius,
          maxZ: solid.z + boundsRadius,
        },
      };
    }
    case "dome":
    case "column":
      return {
        area: Math.PI * solid.r * solid.r,
        bounds: {
          minX: solid.x - solid.r,
          maxX: solid.x + solid.r,
          minZ: solid.z - solid.r,
          maxZ: solid.z + solid.r,
        },
      };
    case "ring": {
      const rot = solid.rot ?? 0;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const ex = Math.hypot(solid.rx * cos, solid.rz * sin);
      const ez = Math.hypot(solid.rx * sin, solid.rz * cos);
      const innerX = Math.max(0, solid.rx - solid.th);
      const innerZ = Math.max(0, solid.rz - solid.th);
      const fullArea = Math.PI * (solid.rx * solid.rz - innerX * innerZ);
      const arc = solid.a0 !== undefined && solid.a1 !== undefined
        ? Math.min(1, Math.abs(solid.a1 - solid.a0) / (Math.PI * 2))
        : 1;
      return {
        area: fullArea * arc,
        bounds: {
          minX: solid.x - ex,
          maxX: solid.x + ex,
          minZ: solid.z - ez,
          maxZ: solid.z + ez,
        },
      };
    }
    case "ext": {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [x, z] of solid.pts) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
      return { area: polygonArea(solid.pts), bounds: { minX, maxX, minZ, maxZ } };
    }
  }
}

const isStructuralWall = (item: AuditedSolid): boolean => {
  const { solid } = item;
  return (
    !solid.detail &&
    solid.h >= ROMAN_VERNACULAR_QUALITY_RULES.minStructuralWallHeightM &&
    item.area >= ROMAN_VERNACULAR_QUALITY_RULES.minStructuralWallFootprintM2 &&
    ["box", "bevel", "frustum", "ext", "arcade", "ring", "cyl"].includes(solid.t)
  );
};

const isPitchedRoof = (solid: Solid): boolean =>
  ["gable", "hip", "pyr", "vault"].includes(solid.t);

const isTerracottaRoof = (solid: Solid): boolean =>
  solid.surf?.k === SURF.roof && solid.surf.s === ROOF.terracotta;

const isFlatRoof = (solid: Solid): boolean => {
  if ((solid.t !== "box" && solid.t !== "bevel") || solid.h > ROMAN_VERNACULAR_QUALITY_RULES.maxFlatRoofThicknessM) {
    return false;
  }
  return [solid.surf, solid.top].some((surface) =>
    surface?.k === SURF.paving ||
    (surface?.k === SURF.roof && surface.s === ROOF.flatTiles)
  );
};

const isFoliage = (solid: Solid): boolean =>
  solid.surf?.k === SURF.foliage || solid.top?.k === SURF.foliage;

function supportOverlap(wall: Bounds, foundation: Bounds): number {
  const width = Math.max(0, Math.min(wall.maxX, foundation.maxX) - Math.max(wall.minX, foundation.minX));
  const depth = Math.max(0, Math.min(wall.maxZ, foundation.maxZ) - Math.max(wall.minZ, foundation.minZ));
  const wallArea = Math.max(ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM, (wall.maxX - wall.minX) * (wall.maxZ - wall.minZ));
  return (width * depth) / wallArea;
}

function emptyMetrics(): RomanVernacularQualityMetrics {
  return {
    solidCount: 0,
    validSolidCount: 0,
    buildingFootprintM2: 0,
    buildingHeightM: 0,
    structuralWallCount: 0,
    groundedWallCount: 0,
    groundedWallCoverage: 0,
    facadeOrMasonryWallCount: 0,
    facadeOrMasonryCoverage: 0,
    architecturalDetailCount: 0,
    requiredArchitecturalDetailCount: 0,
    framedOpeningDetailCount: 0,
    corniceOrEaveDetailCount: 0,
    pitchedRoofCount: 0,
    flatRoofCount: 0,
    roofKind: "not-applicable",
    roofCoverage: 0,
    terracottaRoofCoverage: 0,
    roofBearingWallTopY: null,
  };
}

/** Audit actual emitted solids; metadata and audit claims are deliberately not inputs. */
export function reportRomanVernacularQuality(
  solids: Solid[],
  ctx: RomanVernacularQualityContext
): RomanVernacularQualityReport {
  if (!isTargetCulture(ctx.culture)) {
    return {
      applicable: false,
      culture: ctx.culture,
      passed: true,
      issues: [],
      metrics: emptyMetrics(),
    };
  }

  const issues: RomanVernacularQualityIssue[] = [];
  const metrics = emptyMetrics();
  metrics.roofKind = "missing";
  metrics.solidCount = Array.isArray(solids) ? solids.length : 0;
  metrics.requiredArchitecturalDetailCount = finite(ctx.floors) && ctx.floors > 0
    ? Math.max(
        ROMAN_VERNACULAR_QUALITY_RULES.minArchitecturalDetailSolids,
        Math.ceil(ctx.floors) * ROMAN_VERNACULAR_QUALITY_RULES.architecturalDetailSolidsPerFloor
      )
    : ROMAN_VERNACULAR_QUALITY_RULES.minArchitecturalDetailSolids;

  const contextProblems: string[] = [];
  if (!finite(ctx.w) || ctx.w <= 0) contextProblems.push("w must be finite and > 0");
  if (!finite(ctx.d) || ctx.d <= 0) contextProblems.push("d must be finite and > 0");
  if (!finite(ctx.y)) contextProblems.push("y must be finite");
  if (!Number.isInteger(ctx.floors) || ctx.floors < 1) {
    contextProblems.push("floors must be a positive integer");
  }
  if (contextProblems.length > 0) {
    issues.push({ code: "invalid-context", message: contextProblems.join("; ") });
    return { applicable: true, culture: ctx.culture, passed: false, issues, metrics };
  }
  if (!Array.isArray(solids) || solids.length === 0) {
    issues.push({ code: "empty-solids", message: "expected at least one emitted solid" });
    return { applicable: true, culture: ctx.culture, passed: false, issues, metrics };
  }

  const audited: AuditedSolid[] = [];
  for (let index = 0; index < solids.length; index++) {
    const solid = solids[index];
    const problems = validateSolid(solid);
    if (problems.length > 0) {
      issues.push({
        code: "invalid-solid",
        message: `solid[${index}]: ${problems.join("; ")}`,
        solidIndices: [index],
      });
      continue;
    }
    const { area, bounds } = footprint(solid);
    if (area < ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM) {
      issues.push({
        code: "invalid-solid",
        message: `solid[${index}]: footprint must be positive`,
        solidIndices: [index],
      });
      continue;
    }
    audited.push({
      index,
      solid,
      area,
      bounds,
      baseY: solid.y,
      topY: solid.y + solid.h,
    });
  }
  metrics.validSolidCount = audited.length;
  metrics.buildingFootprintM2 = audited.reduce((sum, item) => sum + item.area, 0);
  metrics.buildingHeightM = audited.length > 0
    ? Math.max(0, Math.max(...audited.map((item) => item.topY)) - ctx.y)
    : 0;
  if (
    metrics.buildingFootprintM2 < ROMAN_VERNACULAR_QUALITY_RULES.dimensionEpsilonM ||
    metrics.buildingHeightM < ROMAN_VERNACULAR_QUALITY_RULES.minSolidHeightM
  ) {
    issues.push({
      code: "invalid-building-envelope",
      message: `building needs positive footprint and height above base ${ctx.y}; measured footprint=${metrics.buildingFootprintM2}m², height=${metrics.buildingHeightM}m`,
    });
  }

  const lotArea = ctx.w * ctx.d;
  const structuralWalls = audited.filter(isStructuralWall);
  metrics.structuralWallCount = structuralWalls.length;

  const foundationCandidates = audited.filter(({ solid, area }) =>
    !solid.detail &&
    area >= ROMAN_VERNACULAR_QUALITY_RULES.minStructuralWallFootprintM2 &&
    solid.h >= ROMAN_VERNACULAR_QUALITY_RULES.minFoundationHeightM &&
    solid.h <= ROMAN_VERNACULAR_QUALITY_RULES.maxFoundationHeightM &&
    !isPitchedRoof(solid)
  );
  const groundedFoundations = foundationCandidates.filter(({ baseY }) =>
    Math.abs(baseY - ctx.y) <= ROMAN_VERNACULAR_QUALITY_RULES.groundToleranceM
  );
  const groundedFoundationSet = new Set(groundedFoundations);
  let foundSupportedFoundation = true;
  while (foundSupportedFoundation) {
    foundSupportedFoundation = false;
    for (const candidate of foundationCandidates) {
      if (groundedFoundationSet.has(candidate)) continue;
      const supported = groundedFoundations.some((foundation) =>
        Math.abs(candidate.baseY - foundation.topY) <= ROMAN_VERNACULAR_QUALITY_RULES.foundationSupportToleranceM &&
        supportOverlap(candidate.bounds, foundation.bounds) >= ROMAN_VERNACULAR_QUALITY_RULES.minFoundationSupportOverlap
      );
      if (supported) {
        groundedFoundations.push(candidate);
        groundedFoundationSet.add(candidate);
        foundSupportedFoundation = true;
      }
    }
  }

  const groundedWalls = structuralWalls.filter((wall) =>
    Math.abs(wall.baseY - ctx.y) <= ROMAN_VERNACULAR_QUALITY_RULES.groundToleranceM ||
    groundedFoundations.some((foundation) =>
      Math.abs(wall.baseY - foundation.topY) <= ROMAN_VERNACULAR_QUALITY_RULES.foundationSupportToleranceM &&
      supportOverlap(wall.bounds, foundation.bounds) >= ROMAN_VERNACULAR_QUALITY_RULES.minFoundationSupportOverlap
    )
  );
  metrics.groundedWallCount = groundedWalls.length;
  metrics.groundedWallCoverage = ratio(
    groundedWalls.reduce((sum, wall) => sum + wall.area, 0),
    lotArea
  );
  if (metrics.groundedWallCoverage < ROMAN_VERNACULAR_QUALITY_RULES.minGroundedWallCoverage) {
    issues.push({
      code: "ungrounded-structure",
      message: `grounded structural wall coverage ${metrics.groundedWallCoverage.toFixed(3)} < ${ROMAN_VERNACULAR_QUALITY_RULES.minGroundedWallCoverage}; walls must start at y=${ctx.y} ±${ROMAN_VERNACULAR_QUALITY_RULES.groundToleranceM}m or sit on a grounded foundation`,
      solidIndices: structuralWalls.map((wall) => wall.index),
    });
  }

  const facadeWalls = structuralWalls.filter(({ solid }) =>
    solid.surf?.k === SURF.facade || solid.surf?.k === SURF.masonry
  );
  metrics.facadeOrMasonryWallCount = facadeWalls.length;
  metrics.facadeOrMasonryCoverage = ratio(
    facadeWalls.reduce((sum, wall) => sum + wall.area, 0),
    lotArea
  );
  if (metrics.facadeOrMasonryCoverage < ROMAN_VERNACULAR_QUALITY_RULES.minFacadeOrMasonryCoverage) {
    issues.push({
      code: "missing-facade-or-masonry",
      message: `structural facade/masonry coverage ${metrics.facadeOrMasonryCoverage.toFixed(3)} < ${ROMAN_VERNACULAR_QUALITY_RULES.minFacadeOrMasonryCoverage}; use Solid.surf with SURF.facade or SURF.masonry on substantial walls`,
      solidIndices: facadeWalls.map((wall) => wall.index),
    });
  }

  const architecturalDetails = audited.filter(({ solid }) => solid.detail && !isFoliage(solid));
  metrics.architecturalDetailCount = architecturalDetails.length;
  const framedOpenings = architecturalDetails.filter(({ solid }) =>
    (solid.t === "box" || solid.t === "bevel") &&
    solid.h >= ROMAN_VERNACULAR_QUALITY_RULES.minOpeningFrameHeightM &&
    Math.min(solid.w, solid.d) <= ROMAN_VERNACULAR_QUALITY_RULES.maxOpeningFrameDepthM
  );
  const cornicesOrEaves = architecturalDetails.filter(({ solid }) =>
    (solid.t === "box" || solid.t === "bevel") &&
    solid.h <= ROMAN_VERNACULAR_QUALITY_RULES.maxCorniceOrEaveHeightM &&
    Math.max(solid.w, solid.d) >= ROMAN_VERNACULAR_QUALITY_RULES.minCorniceOrEaveLengthM
  );
  metrics.framedOpeningDetailCount = framedOpenings.length;
  metrics.corniceOrEaveDetailCount = cornicesOrEaves.length;
  if (metrics.architecturalDetailCount < metrics.requiredArchitecturalDetailCount) {
    issues.push({
      code: "insufficient-architectural-detail",
      message: `non-foliage detail solids ${metrics.architecturalDetailCount} < ${metrics.requiredArchitecturalDetailCount} for ${ctx.floors} floor(s); a structural box and shader metadata are not enough`,
    });
  }
  if (metrics.framedOpeningDetailCount < ROMAN_VERNACULAR_QUALITY_RULES.minFramedOpeningDetailSolids) {
    issues.push({
      code: "missing-framed-openings",
      message: `framed opening/detail candidates ${metrics.framedOpeningDetailCount} < ${ROMAN_VERNACULAR_QUALITY_RULES.minFramedOpeningDetailSolids}; emit actual thin solids for recesses, leaves, jambs, mullions, or shutters`,
      solidIndices: framedOpenings.map((item) => item.index),
    });
  }
  if (metrics.corniceOrEaveDetailCount < ROMAN_VERNACULAR_QUALITY_RULES.minCorniceOrEaveDetailSolids) {
    issues.push({
      code: "missing-cornice-or-eaves",
      message: `cornice/eave detail solids ${metrics.corniceOrEaveDetailCount} < ${ROMAN_VERNACULAR_QUALITY_RULES.minCorniceOrEaveDetailSolids}; emit a real horizontal belt, lintel, eave, or comparable craft solid`,
      solidIndices: cornicesOrEaves.map((item) => item.index),
    });
  }

  const minimumRoofBearingArea = Math.min(
    lotArea * 0.25,
    Math.max(
      ROMAN_VERNACULAR_QUALITY_RULES.minRoofBearingWallAreaM2,
      Math.min(
        ROMAN_VERNACULAR_QUALITY_RULES.maxRoofBearingWallAreaM2,
        lotArea * ROMAN_VERNACULAR_QUALITY_RULES.roofBearingWallAreaRatio
      )
    )
  );
  const roofBearingWalls = structuralWalls.filter((wall) => wall.area >= minimumRoofBearingArea);
  const wallTops: number[] = [];
  for (const wall of roofBearingWalls) {
    if (!wallTops.some((top) => Math.abs(top - wall.topY) <= ROMAN_VERNACULAR_QUALITY_RULES.foundationSupportToleranceM)) {
      wallTops.push(wall.topY);
    }
  }
  const pitchedRoofs = audited.filter(({ solid }) => isPitchedRoof(solid));
  const flatRoofs = audited.filter(({ solid }) => isFlatRoof(solid));
  metrics.pitchedRoofCount = pitchedRoofs.length;
  metrics.flatRoofCount = flatRoofs.length;

  const alignedToWallTop = (baseY: number) =>
    wallTops.some((top) =>
      Math.abs(baseY - top) <= ROMAN_VERNACULAR_QUALITY_RULES.roofBaseToleranceM
    );
  const supportedPitched = pitchedRoofs.filter((roof) => alignedToWallTop(roof.baseY));
  const supportedFlat = flatRoofs.filter((roof) => alignedToWallTop(roof.baseY));
  const bestPitchedCoverage = supportedPitched.reduce((sum, roof) => sum + roof.area, 0) / lotArea;
  const bestTerracottaCoverage = supportedPitched
    .filter(({ solid }) => isTerracottaRoof(solid))
    .reduce((sum, roof) => sum + roof.area, 0) / lotArea;
  const bestFlatCoverage = supportedFlat.reduce((sum, roof) => sum + roof.area, 0) / lotArea;
  const bestPitchedTop = supportedPitched.length
    ? Math.max(...supportedPitched.map((roof) => roof.baseY))
    : null;
  const bestFlatTop = supportedFlat.length
    ? Math.max(...supportedFlat.map((roof) => roof.baseY))
    : null;

  const usePitched = bestPitchedCoverage >= bestFlatCoverage;
  metrics.roofCoverage = Math.min(1, usePitched ? bestPitchedCoverage : bestFlatCoverage);
  metrics.terracottaRoofCoverage = Math.min(1, bestTerracottaCoverage);
  metrics.roofBearingWallTopY = usePitched ? bestPitchedTop : bestFlatTop;
  metrics.roofKind = metrics.roofCoverage > 0 ? (usePitched ? "pitched" : "flat") : "missing";
  if (metrics.roofCoverage < ROMAN_VERNACULAR_QUALITY_RULES.minRoofCoverage) {
    issues.push({
      code: "missing-roof",
      message: `${metrics.roofKind} roof coverage ${metrics.roofCoverage.toFixed(3)} < ${ROMAN_VERNACULAR_QUALITY_RULES.minRoofCoverage}; roof bases must align within ${ROMAN_VERNACULAR_QUALITY_RULES.roofBaseToleranceM}m of a substantial structural wall top`,
    });
  }
  if (
    usePitched &&
    bestPitchedCoverage >= ROMAN_VERNACULAR_QUALITY_RULES.minRoofCoverage &&
    bestTerracottaCoverage < ROMAN_VERNACULAR_QUALITY_RULES.minRoofCoverage
  ) {
    issues.push({
      code: "non-terracotta-roof",
      message: `main pitched roof has terracotta coverage ${Math.min(1, bestTerracottaCoverage).toFixed(3)} < ${ROMAN_VERNACULAR_QUALITY_RULES.minRoofCoverage}; use SURF.roof with ROOF.terracotta`,
    });
  }
  const wrongRoofSurfaces = pitchedRoofs.filter(({ solid }) => !solid.detail && !isTerracottaRoof(solid));
  if (wrongRoofSurfaces.length > 0) {
    issues.push({
      code: "non-terracotta-roof",
      message: `${wrongRoofSurfaces.length} structural pitched roof solid(s) lack SURF.roof / ROOF.terracotta`,
      solidIndices: wrongRoofSurfaces.map((roof) => roof.index),
    });
  }

  return {
    applicable: true,
    culture: ctx.culture,
    passed: issues.length === 0,
    issues,
    metrics,
  };
}

export function assertRomanVernacularQuality(
  solids: Solid[],
  ctx: RomanVernacularQualityContext
): void {
  const report = reportRomanVernacularQuality(solids, ctx);
  if (!report.applicable || report.passed) return;
  const details = report.issues
    .map((issue) => {
      const indices = issue.solidIndices?.length
        ? ` [solids: ${issue.solidIndices.join(", ")}]`
        : "";
      return `- ${issue.code}: ${issue.message}${indices}`;
    })
    .join("\n");
  const error = new Error(
    `Roman/Byzantine vernacular quality failed for ${ctx.culture} (${report.issues.length} issue(s)):\n${details}\nLot: ${JSON.stringify(ctx)}\nMetrics: ${JSON.stringify(report.metrics)}`
  );
  error.name = "RomanVernacularQualityError";
  throw error;
}
