import * as THREE from "three";

// ============================================================================
// GENERALIZED INTERFACES (Compatible with `tgClearanceField.ts` & `SceneAnchors`)
// ============================================================================

export interface FaunaFieldSample {
  height: number;
  courtyardWeight?: number;
}

export interface FaunaClearanceField {
  sample: (x: number, z: number) => FaunaFieldSample;
  distToPath: (x: number, z: number) => number;
  distToWalls: (x: number, z: number) => number;
  isInsideSolidFootprint: (x: number, z: number, pad?: number) => boolean;
}

export interface FaunaAtmosphereState {
  timeOfDay: number;
  sunDirection: THREE.Vector3;
  sunColor: THREE.Color;
  skyTopColor: THREE.Color;
  skyHorizonColor: THREE.Color;
  fogColor: THREE.Color;
  sunIntensity: number;
}

export type TgBirdSpecies =
  | "doveWhite"
  | "doveCream"
  | "robin"
  | "chaffinch"
  | "slateBlue";

export interface BirdPerchSpec {
  x: number;
  y: number;
  z: number;
  yaw?: number;
  kind?: TgBirdSpecies;
  /** True for ground-pecking birds that hop along cobblestones/paths. */
  ground?: boolean;
  /** Bounds `[minX, maxX, minZ, maxZ]` constraining ground-pecking hops. */
  groundBounds?: [number, number, number, number];
}

export interface SoaringFlockMemberSpec {
  cx: number;
  cz: number;
  baseY: number;
  rx: number;
  rz: number;
  /** 1 = tilted ellipse, 2 = figure-8 Lissajous loop. */
  lobeFreqZ?: 1 | 2;
  tilt?: number;
  speed?: number;
  dir?: 1 | -1;
  s0?: number;
  offX?: number;
  offY?: number;
  offZ?: number;
  kind?: TgBirdSpecies;
}

export interface SquirrelPolylineRouteSpec {
  points: [number, number, number][];
  isLoop?: boolean;
  fallbackToTerrain?: boolean;
}

export interface TreeForagerSpec {
  x: number;
  z: number;
  trunkRadius?: number;
  climbHeight?: number;
  faceAngle?: number;
}

export interface WoodlandFaunaOptions {
  seed?: number;
  /** Architectural perch & ground-pecking bird specs. */
  birdPerches?: BirdPerchSpec[];
  /** Soaring flock bird specs; auto-populated around `towerAvoidCircle` / clearing if omitted. */
  soaringBirds?: SoaringFlockMemberSpec[];
  /** Optional cylindrical tower cone to keep soaring birds safely outside (`{ x, z, radius, maxY }`). */
  towerAvoidCircle?: { x: number; z: number; radius: number; maxY: number } | null;
  /** Seed `[x, z, coatIndex?]` positions for meadow cottontail rabbits (auto-sampled if omitted). */
  rabbitSeeds?: [number, number, number?][];
  rabbitCount?: number;
  /** World-space bounds `[minX, maxX, minZ, maxZ]` for the 2D rabbit A* NavGrid (defaults to `[-14.0, 12.0, -16.8, 6.0]`). */
  navBounds?: [number, number, number, number];
  /** Optional `[x, z, radius]` circular obstacles (pots, posts, gates, trunks) blocked in the 2D rabbit A* NavGrid. */
  extraObstacles?: [number, number, number][];
  /** Optional curated `[x, z]` clover/meadow foraging spots for A* rabbit journeys (auto-supplemented across `navBounds`). */
  rabbitForageSpots?: [number, number][];
  /** Multi-waypoint architectural/outcrop squirrel routes. */
  squirrelRoutes?: SquirrelPolylineRouteSpec[];
  /** Hero tree trunks where foraging squirrels dart across roots & climb bark vertically. */
  treeForagers?: TreeForagerSpec[];
  /** `[wx, wy, wz, scale?]` flowerbox & herb pot anchors attracting butterflies. */
  planterSpots?: [number, number, number, number?][];
  /** Optional vine-draped pergola bounding box attracting butterflies. */
  pergolaBox?: { min: [number, number, number]; max: [number, number, number] } | null;
  /** Explicit `[x, y, z, roamRadius?]` butterfly hotspots (supplemented with meadow wildflowers up to `butterflyCount`). */
  butterflyHotspots?: [number, number, number, number?][];
  butterflyCount?: number;
  /** Regex matching static architectural meshes in `scene` for `0.1 mm` perch/coping raycast snapping. */
  archSurfaceNamePattern?: RegExp;
}

export interface TinyGladeWoodlandFaunaSystem {
  group: THREE.Group;
  counts: {
    perchedBirds: number;
    flyingBirds: number;
    rabbits: number;
    squirrels: number;
    butterflies: number;
  };
  update: (elapsed: number, atmo: FaunaAtmosphereState) => void;
  dispose: () => void;
}

// ============================================================================
// DETERMINISTIC PRNG & MATH HELPERS
// ============================================================================

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstepJS(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function wrapAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ============================================================================
// CLOSED MANIFOLD LOBE BUILDER + 52% "FELTED MOCHI" CENTROID NORMALS
// ============================================================================

const PART_BODY = 0.0;
const PART_HEAD = 1.0;
const PART_EARS = 2.0;
const PART_WING_L = 3.0;
const PART_WING_R = 4.0;
const PART_TAIL = 5.0;

interface CritterPivots {
  headPivot: [number, number, number];
  earPivotL: [number, number, number];
  earPivotR: [number, number, number];
  wingPivotL: [number, number, number];
  wingPivotR: [number, number, number];
  tailPivot: [number, number, number];
  haunchPivot: [number, number, number];
  wingSpanHalf: number;
  tailLength: number;
}

interface LobeSpec {
  partId: number;
  uSegs?: number;
  vSegs?: number;
  mochiBlend?: number;
  deform: (nx: number, ny: number, nz: number, outPos: THREE.Vector3) => void;
  paint: (
    nx: number,
    ny: number,
    nz: number,
    pos: THREE.Vector3,
    outColor: THREE.Color
  ) => { coatWeight: number; accentWeight: number };
}

function buildSmoothLobe(
  spec: LobeSpec,
  bodyCore: THREE.Vector3
): {
  positions: Float32Array;
  normals: Float32Array;
  partColors: Float32Array;
  partIds: Float32Array;
  coatMasks: Float32Array;
  indices: Uint32Array;
} {
  const uSegs = spec.uSegs ?? 16;
  const vSegs = spec.vSegs ?? 12;
  const vertCount = 2 + (vSegs - 1) * uSegs;

  const positions = new Float32Array(vertCount * 3);
  const partColors = new Float32Array(vertCount * 3);
  const partIds = new Float32Array(vertCount);
  const coatMasks = new Float32Array(vertCount * 2);

  const tmpP = new THREE.Vector3();
  const tmpC = new THREE.Color();

  const writeVert = (vi: number, nx: number, ny: number, nz: number) => {
    tmpP.set(nx, ny, nz);
    spec.deform(nx, ny, nz, tmpP);
    positions[vi * 3 + 0] = tmpP.x;
    positions[vi * 3 + 1] = tmpP.y;
    positions[vi * 3 + 2] = tmpP.z;

    const weights = spec.paint(nx, ny, nz, tmpP, tmpC);
    partColors[vi * 3 + 0] = tmpC.r;
    partColors[vi * 3 + 1] = tmpC.g;
    partColors[vi * 3 + 2] = tmpC.b;
    partIds[vi] = spec.partId;
    coatMasks[vi * 2 + 0] = weights.coatWeight;
    coatMasks[vi * 2 + 1] = weights.accentWeight;
  };

  writeVert(0, 0, 1, 0);
  let vi = 1;
  for (let v = 1; v < vSegs; v++) {
    const theta = (v / vSegs) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let u = 0; u < uSegs; u++) {
      const phi = (u / uSegs) * Math.PI * 2;
      writeVert(vi++, Math.cos(phi) * sinT, cosT, Math.sin(phi) * sinT);
    }
  }
  const southPole = vertCount - 1;
  writeVert(southPole, 0, -1, 0);

  const triList: number[] = [];
  for (let u = 0; u < uSegs; u++) {
    triList.push(0, 1 + ((u + 1) % uSegs), 1 + u);
  }
  for (let v = 0; v < vSegs - 2; v++) {
    const r0 = 1 + v * uSegs;
    const r1 = 1 + (v + 1) * uSegs;
    for (let u = 0; u < uSegs; u++) {
      const uNext = (u + 1) % uSegs;
      triList.push(r0 + u, r0 + uNext, r1 + uNext, r0 + u, r1 + uNext, r1 + u);
    }
  }
  const lastRing = 1 + (vSegs - 2) * uSegs;
  for (let u = 0; u < uSegs; u++) {
    triList.push(lastRing + u, lastRing + ((u + 1) % uSegs), southPole);
  }

  const indices = new Uint32Array(triList);
  const tmpGeo = new THREE.BufferGeometry();
  tmpGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  tmpGeo.setIndex(new THREE.BufferAttribute(indices, 1));
  tmpGeo.computeVertexNormals();
  const normals = (tmpGeo.getAttribute("normal") as THREE.BufferAttribute)
    .array as Float32Array;

  const blend = spec.mochiBlend ?? 0.52;
  if (blend > 0.001) {
    const lobeN = new THREE.Vector3();
    const coreN = new THREE.Vector3();
    for (let i = 0; i < vertCount; i++) {
      lobeN.set(normals[i * 3 + 0], normals[i * 3 + 1], normals[i * 3 + 2]);
      coreN.set(
        positions[i * 3 + 0] - bodyCore.x,
        (positions[i * 3 + 1] - bodyCore.y) * 1.15,
        positions[i * 3 + 2] - bodyCore.z
      );
      if (coreN.lengthSq() > 1e-6) {
        coreN.normalize();
        lobeN.lerp(coreN, blend).normalize();
        normals[i * 3 + 0] = lobeN.x;
        normals[i * 3 + 1] = lobeN.y;
        normals[i * 3 + 2] = lobeN.z;
      }
    }
  }

  return { positions, normals, partColors, partIds, coatMasks, indices };
}

function mergeCritterLobes(
  lobes: LobeSpec[],
  bodyCore: THREE.Vector3
): THREE.BufferGeometry {
  const built = lobes.map((l) => buildSmoothLobe(l, bodyCore));
  let totalVerts = 0;
  let totalIdx = 0;
  for (const b of built) {
    totalVerts += b.partIds.length;
    totalIdx += b.indices.length;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const partColors = new Float32Array(totalVerts * 3);
  const partIds = new Float32Array(totalVerts);
  const coatMasks = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const b of built) {
    const vc = b.partIds.length;
    positions.set(b.positions, vOff * 3);
    normals.set(b.normals, vOff * 3);
    partColors.set(b.partColors, vOff * 3);
    partIds.set(b.partIds, vOff);
    coatMasks.set(b.coatMasks, vOff * 2);
    for (let k = 0; k < b.indices.length; k++) {
      indices[iOff + k] = b.indices[k] + vOff;
    }
    vOff += vc;
    iOff += b.indices.length;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("aPartColor", new THREE.BufferAttribute(partColors, 3));
  geo.setAttribute("aPartId", new THREE.BufferAttribute(partIds, 1));
  geo.setAttribute("aCoatMask", new THREE.BufferAttribute(coatMasks, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

// ============================================================================
// SPECIES GEOMETRY CONSTRUCTORS
// ============================================================================

const PERCHED_BIRD_PIVOTS: CritterPivots = {
  headPivot: [0.0, 0.084, 0.028],
  earPivotL: [-0.013, 0.112, 0.032],
  earPivotR: [0.013, 0.112, 0.032],
  wingPivotL: [-0.04, 0.072, 0.014],
  wingPivotR: [0.04, 0.072, 0.014],
  tailPivot: [0.0, 0.054, -0.052],
  haunchPivot: [0.0, 0.016, -0.008],
  wingSpanHalf: 0.064,
  tailLength: 0.072,
};

export function createPerchedBirdGeometry(): THREE.BufferGeometry {
  const cBelly = new THREE.Color("#f6ecdc");
  const cBackDefault = new THREE.Color("#c9bfae");
  const cEye = new THREE.Color("#22191c");
  const cBeak = new THREE.Color("#e38b39");
  const cFoot = new THREE.Color("#523a34");
  const bodyCore = new THREE.Vector3(0.0, 0.068, 0.006);

  const lobes: LobeSpec[] = [
    {
      partId: PART_BODY,
      uSegs: 18,
      vSegs: 14,
      mochiBlend: 0.55,
      deform: (nx, ny, nz, out) => {
        const taperBack = nz < 0 ? 1.0 + nz * 0.24 : 1.0 + nz * 0.03;
        const breastPuff = nz > -0.1 && ny < 0.35 ? 1.05 : 1.0;
        const x = nx * 0.046 * taperBack * breastPuff;
        const y = ny * 0.046 * (nz < -0.25 ? 1.0 + (nz + 0.25) * 0.18 : 1.02);
        const z = nz * 0.062;
        const cp = Math.cos(-0.22);
        const sp = Math.sin(-0.22);
        out.set(x, y * cp - z * sp + 0.058, y * sp + z * cp - 0.002);
      },
      paint: (_nx, ny, nz, _pos, out) => {
        const dorsal = smoothstepJS(-0.32, 0.42, ny + nz * 0.12);
        const bib = smoothstepJS(0.1, 0.72, nz) * smoothstepJS(-0.45, 0.38, ny);
        out.copy(cBelly).lerp(cBackDefault, dorsal * 0.45);
        return { coatWeight: dorsal * 0.92, accentWeight: bib * 0.88 };
      },
    },
    ...([-1, 1] as const).map(
      (side): LobeSpec => ({
        partId: PART_BODY,
        uSegs: 12,
        vSegs: 8,
        mochiBlend: 0.35,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.016 + nx * 0.0085,
            0.0085 + ny * 0.0085,
            0.005 + nz * 0.013
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cFoot);
          return { coatWeight: 0.0, accentWeight: 0.0 };
        },
      })
    ),
    ...([-1, 1] as const).map(
      (side): LobeSpec => ({
        partId: side < 0 ? PART_WING_L : PART_WING_R,
        uSegs: 14,
        vSegs: 10,
        mochiBlend: 0.48,
        deform: (nx, ny, nz, out) => {
          const tipTaper = nz < 0 ? Math.max(0.24, 1.0 + nz * 0.58) : 0.94;
          const lx = nx * 0.012 * tipTaper;
          const ly = ny * 0.026 * tipTaper;
          const lz = nz * 0.05;
          const yaw = side * -0.14;
          const pitch = 0.2;
          const x1 = lx * Math.cos(yaw) + lz * Math.sin(yaw);
          const z1 = -lx * Math.sin(yaw) + lz * Math.cos(yaw);
          const y2 = ly * Math.cos(pitch) - z1 * Math.sin(pitch);
          const z2 = ly * Math.sin(pitch) + z1 * Math.cos(pitch);
          out.set(side * 0.041 + x1, 0.064 + y2, -0.009 + z2);
        },
        paint: (_nx, ny, nz, _pos, out) => {
          const wingBar = Math.exp(-Math.pow((nz - 0.05) * 5.5, 2.0)) * 0.35;
          out.copy(cBelly).lerp(cBackDefault, 0.65 - wingBar);
          return {
            coatWeight: Math.max(0.25, 0.92 - wingBar * 0.65),
            accentWeight: smoothstepJS(-0.5, 0.2, ny) * 0.12,
          };
        },
      })
    ),
    ...([-1, 0, 1] as const).map(
      (fanIdx): LobeSpec => ({
        partId: PART_TAIL,
        uSegs: 12,
        vSegs: 9,
        mochiBlend: 0.35,
        deform: (nx, ny, nz, out) => {
          const u = (1.0 - nz) * 0.5;
          const lx = nx * (0.012 + u * 0.007);
          const ly = ny * 0.006;
          const lz = -u * 0.066;
          const splay = fanIdx * 0.22;
          const lift = 0.22;
          const x1 = lx * Math.cos(splay) - lz * Math.sin(splay);
          const z1 = lx * Math.sin(splay) + lz * Math.cos(splay);
          const y2 = ly * Math.cos(lift) - z1 * Math.sin(lift);
          const z2 = ly * Math.sin(lift) + z1 * Math.cos(lift);
          out.set(x1, 0.055 + y2, -0.05 + z2);
        },
        paint: (_nx, _ny, nz, _pos, out) => {
          const tipPale = smoothstepJS(-0.55, -0.98, nz) * 0.35;
          out.copy(cBackDefault).lerp(cBelly, tipPale);
          return { coatWeight: 0.88 - tipPale * 0.5, accentWeight: 0.0 };
        },
      })
    ),
    {
      partId: PART_HEAD,
      uSegs: 16,
      vSegs: 12,
      mochiBlend: 0.55,
      deform: (nx, ny, nz, out) => {
        const cheek = ny < 0.15 ? 1.08 : 1.0;
        out.set(nx * 0.034 * cheek, 0.098 + ny * 0.033, 0.032 + nz * 0.035);
      },
      paint: (_nx, ny, nz, _pos, out) => {
        const crown = smoothstepJS(-0.25, 0.45, ny);
        const throatBib = smoothstepJS(0.15, 0.85, nz) * (1.0 - crown);
        out.copy(cBelly).lerp(cBackDefault, crown * 0.45);
        return { coatWeight: crown * 0.92, accentWeight: throatBib * 0.85 };
      },
    },
    {
      partId: PART_HEAD,
      uSegs: 12,
      vSegs: 8,
      mochiBlend: 0.15,
      deform: (nx, ny, nz, out) => {
        const forwardU = (nz + 1.0) * 0.5;
        const coneR = Math.max(0.08, 1.0 - forwardU * 0.86);
        out.set(
          nx * 0.0095 * coneR,
          0.096 + ny * 0.0085 * coneR - forwardU * 0.002,
          0.062 + forwardU * 0.02
        );
      },
      paint: (_nx, _ny, _nz, _pos, out) => {
        out.copy(cBeak);
        return { coatWeight: 0.0, accentWeight: 0.0 };
      },
    },
    ...([-1, 1] as const).map(
      (side): LobeSpec => ({
        partId: PART_HEAD,
        uSegs: 12,
        vSegs: 8,
        mochiBlend: 0.0,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.028 + nx * 0.0056,
            0.103 + ny * 0.0058,
            0.045 + nz * 0.0056
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cEye);
          return { coatWeight: 0.0, accentWeight: 0.0 };
        },
      })
    ),
  ];

  return mergeCritterLobes(lobes, bodyCore);
}

const FLYING_BIRD_PIVOTS: CritterPivots = {
  headPivot: [0.0, 0.01, 0.064],
  earPivotL: [-0.012, 0.024, 0.066],
  earPivotR: [0.012, 0.024, 0.066],
  wingPivotL: [-0.022, 0.01, 0.014],
  wingPivotR: [0.022, 0.01, 0.014],
  tailPivot: [0.0, 0.004, -0.068],
  haunchPivot: [0.0, 0.0, 0.0],
  wingSpanHalf: 0.205,
  tailLength: 0.1,
};

export function createFlyingBirdGeometry(): THREE.BufferGeometry {
  const cBelly = new THREE.Color("#f7efe2");
  const cBackDefault = new THREE.Color("#d9cfc0");
  const cEye = new THREE.Color("#22191c");
  const cBeak = new THREE.Color("#e38b39");
  const bodyCore = new THREE.Vector3(0.0, 0.008, 0.0);

  const lobes: LobeSpec[] = [
    {
      partId: PART_BODY,
      uSegs: 16,
      vSegs: 12,
      mochiBlend: 0.48,
      deform: (nx, ny, nz, out) => {
        const taper = nz < 0 ? 1.0 + nz * 0.42 : 1.0 - nz * 0.15;
        out.set(nx * 0.028 * taper, ny * 0.024 * taper, nz * 0.078);
      },
      paint: (_nx, ny, nz, _pos, out) => {
        const dorsal = smoothstepJS(-0.25, 0.38, ny);
        const bib = smoothstepJS(0.2, 0.85, nz) * (1.0 - dorsal);
        out.copy(cBelly).lerp(cBackDefault, dorsal * 0.35);
        return { coatWeight: dorsal * 0.9, accentWeight: bib * 0.75 };
      },
    },
    {
      partId: PART_HEAD,
      uSegs: 14,
      vSegs: 10,
      mochiBlend: 0.5,
      deform: (nx, ny, nz, out) => {
        out.set(nx * 0.021, 0.011 + ny * 0.02, 0.074 + nz * 0.026);
      },
      paint: (_nx, ny, _nz, _pos, out) => {
        const dorsal = smoothstepJS(-0.2, 0.45, ny);
        out.copy(cBelly).lerp(cBackDefault, dorsal * 0.35);
        return { coatWeight: dorsal * 0.9, accentWeight: 0.2 * (1.0 - dorsal) };
      },
    },
    {
      partId: PART_HEAD,
      uSegs: 10,
      vSegs: 8,
      mochiBlend: 0.1,
      deform: (nx, ny, nz, out) => {
        const u = (nz + 1.0) * 0.5;
        const r = Math.max(0.08, 1.0 - u * 0.86);
        out.set(nx * 0.007 * r, 0.01 + ny * 0.006 * r, 0.095 + u * 0.02);
      },
      paint: (_nx, _ny, _nz, _pos, out) => {
        out.copy(cBeak);
        return { coatWeight: 0.0, accentWeight: 0.0 };
      },
    },
    ...([-1, 1] as const).map(
      (side): LobeSpec => ({
        partId: PART_HEAD,
        uSegs: 10,
        vSegs: 8,
        mochiBlend: 0.0,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.017 + nx * 0.0042,
            0.015 + ny * 0.0042,
            0.084 + nz * 0.0042
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cEye);
          return { coatWeight: 0.0, accentWeight: 0.0 };
        },
      })
    ),
    ...([-1, 1] as const).flatMap((side): LobeSpec[] => {
      const pid = side < 0 ? PART_WING_L : PART_WING_R;
      return [
        {
          partId: pid,
          uSegs: 16,
          vSegs: 10,
          mochiBlend: 0.22,
          deform: (nx, ny, nz, out) => {
            const spanU = (nx * side + 1.0) * 0.5;
            const xMag = 0.022 + spanU * 0.088;
            const chord = 0.038 * (1.0 - spanU * 0.14);
            const wristForward = Math.sin(spanU * Math.PI * 0.65) * 0.022;
            const gullLift = Math.sin(spanU * Math.PI * 0.75) * 0.011;
            out.set(
              side * xMag,
              0.01 + ny * 0.0055 + gullLift,
              0.012 + wristForward + nz * chord
            );
          },
          paint: (_nx, ny, _nz, _pos, out) => {
            const upper = smoothstepJS(-0.3, 0.35, ny);
            out.copy(cBelly).lerp(cBackDefault, upper * 0.35);
            return { coatWeight: 0.25 + upper * 0.7, accentWeight: 0.0 };
          },
        },
        {
          partId: pid,
          uSegs: 16,
          vSegs: 10,
          mochiBlend: 0.18,
          deform: (nx, ny, nz, out) => {
            const spanU = (nx * side + 1.0) * 0.5;
            const xMag = 0.098 + spanU * 0.11;
            const pointedChord =
              0.038 * Math.max(0.11, 1.0 - Math.pow(spanU, 0.88) * 0.88);
            const sweepBack = Math.pow(spanU, 1.35) * 0.082;
            out.set(
              side * xMag,
              0.022 + ny * 0.005 * (1.0 - spanU * 0.55) - spanU * 0.004,
              0.028 - sweepBack + nz * pointedChord
            );
          },
          paint: (nx, ny, _nz, _pos, out) => {
            const spanU = (nx * side + 1.0) * 0.5;
            const upper = smoothstepJS(-0.3, 0.35, ny);
            out.copy(cBelly).lerp(cBackDefault, upper * 0.45);
            return {
              coatWeight: 0.32 + upper * 0.66,
              accentWeight: spanU * 0.25,
            };
          },
        },
      ];
    }),
    ...([-1, 1] as const).map(
      (side): LobeSpec => ({
        partId: PART_TAIL,
        uSegs: 12,
        vSegs: 9,
        mochiBlend: 0.2,
        deform: (nx, ny, nz, out) => {
          const backU = (1.0 - nz) * 0.5;
          const w = 0.018 * (1.0 - backU * 0.42);
          out.set(
            side * (0.006 + backU * 0.026) + nx * w,
            0.005 + ny * 0.0048,
            -0.068 - backU * 0.092
          );
        },
        paint: (_nx, _ny, nz, _pos, out) => {
          const tipBand = smoothstepJS(-0.4, -0.95, nz);
          out.copy(cBackDefault).lerp(cBelly, tipBand * 0.38);
          return { coatWeight: 0.85 - tipBand * 0.42, accentWeight: 0.0 };
        },
      })
    ),
  ];

  return mergeCritterLobes(lobes, bodyCore);
}

const RABBIT_PIVOTS: CritterPivots = {
  headPivot: [0.0, 0.114, 0.068],
  earPivotL: [-0.022, 0.164, 0.074],
  earPivotR: [0.022, 0.164, 0.074],
  wingPivotL: [-0.04, 0.08, 0.02],
  wingPivotR: [0.04, 0.08, 0.02],
  tailPivot: [0.0, 0.082, -0.118],
  haunchPivot: [0.0, 0.042, -0.048],
  wingSpanHalf: 0.08,
  tailLength: 0.055,
};

export function createRabbitGeometry(): THREE.BufferGeometry {
  const cCream = new THREE.Color("#f6ede0");
  const cCoatDefault = new THREE.Color("#bfa080");
  const cInnerEar = new THREE.Color("#e4a59e");
  const cNose = new THREE.Color("#c9827c");
  const cEye = new THREE.Color("#22191c");
  const cPaw = new THREE.Color("#4e3d36");
  const cTail = new THREE.Color("#fcf6ec");
  const bodyCore = new THREE.Vector3(0.0, 0.092, 0.006);

  const lobes: LobeSpec[] = [
    {
      partId: PART_BODY,
      uSegs: 20,
      vSegs: 14,
      mochiBlend: 0.56,
      deform: (nx, ny, nz, out) => {
        const rumpRound = nz < 0 ? 1.15 - nz * 0.06 : 1.04 - nz * 0.14;
        const flatBelly = ny < -0.45 ? 0.78 : 1.0;
        out.set(
          nx * 0.086 * rumpRound,
          0.084 + ny * 0.078 * rumpRound * flatBelly + (nz < 0 ? 0.006 : 0.0),
          -0.014 + nz * 0.114
        );
      },
      paint: (_nx, ny, _nz, _pos, out) => {
        const coatW = smoothstepJS(-0.42, 0.24, ny);
        out.copy(cCream).lerp(cCoatDefault, coatW * 0.35);
        return { coatWeight: coatW * 0.95, accentWeight: 0.0 };
      },
    },
    // Articulated forelimbs + stubby dark #4e3d36 forepaws (partId 3.0)
    ...([-1, 1] as const).flatMap((side): LobeSpec[] => [
      {
        partId: PART_WING_L,
        uSegs: 12,
        vSegs: 10,
        mochiBlend: 0.48,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.033 + nx * 0.018,
            0.044 + ny * 0.029,
            0.058 + nz * 0.02 - ny * 0.004
          );
        },
        paint: (_nx, ny, _nz, _pos, out) => {
          const w = smoothstepJS(-0.55, 0.35, ny);
          out.copy(cCream).lerp(cCoatDefault, w * 0.34);
          return { coatWeight: w * 0.88, accentWeight: 0.0 };
        },
      },
      {
        partId: PART_WING_L,
        uSegs: 10,
        vSegs: 8,
        mochiBlend: 0.32,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.032 + nx * 0.016,
            0.011 + ny * 0.011,
            0.066 + nz * 0.022
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cPaw);
          return { coatWeight: 0.16, accentWeight: 0.0 };
        },
      },
    ]),
    // Articulated muscular hind drumsticks, shanks & long rabbit hind feet (partId 4.0)
    ...([-1, 1] as const).flatMap((side): LobeSpec[] => [
      {
        partId: PART_WING_R,
        uSegs: 14,
        vSegs: 10,
        mochiBlend: 0.56,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.056 + nx * 0.038,
            0.058 + ny * 0.046,
            -0.048 + nz * 0.052
          );
        },
        paint: (_nx, ny, _nz, _pos, out) => {
          const w = smoothstepJS(-0.45, 0.25, ny);
          out.copy(cCream).lerp(cCoatDefault, w * 0.35);
          return { coatWeight: w * 0.92, accentWeight: 0.0 };
        },
      },
      {
        partId: PART_WING_R,
        uSegs: 12,
        vSegs: 9,
        mochiBlend: 0.44,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.048 + nx * 0.022,
            0.03 + ny * 0.022,
            -0.052 + nz * 0.025
          );
        },
        paint: (_nx, ny, _nz, _pos, out) => {
          const w = smoothstepJS(-0.5, 0.3, ny);
          out.copy(cCream).lerp(cCoatDefault, w * 0.35);
          return { coatWeight: w * 0.86, accentWeight: 0.0 };
        },
      },
      {
        partId: PART_WING_R,
        uSegs: 12,
        vSegs: 8,
        mochiBlend: 0.32,
        deform: (nx, ny, nz, out) => {
          const toeTaper = nz > 0 ? 1.0 - nz * 0.14 : 0.94;
          out.set(
            side * 0.046 + nx * 0.019 * toeTaper,
            0.011 + ny * 0.011,
            -0.038 + nz * 0.034
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cPaw);
          return { coatWeight: 0.18, accentWeight: 0.0 };
        },
      },
    ]),
    {
      partId: PART_HEAD,
      uSegs: 18,
      vSegs: 12,
      mochiBlend: 0.54,
      deform: (nx, ny, nz, out) => {
        const cheekPuff =
          ny < 0.12 && nz > -0.15 ? 1.18 : 1.02 - Math.max(0, nz) * 0.08;
        out.set(nx * 0.056 * cheekPuff, 0.132 + ny * 0.048, 0.084 + nz * 0.056);
      },
      paint: (_nx, ny, nz, _pos, out) => {
        const muzzleCream =
          smoothstepJS(0.32, 0.92, nz) * (1.0 - smoothstepJS(-0.1, 0.45, ny));
        const dorsal =
          smoothstepJS(-0.35, 0.32, ny) * (1.0 - muzzleCream * 0.65);
        out.copy(cCream).lerp(cCoatDefault, dorsal * 0.35);
        return { coatWeight: dorsal * 0.94, accentWeight: 0.0 };
      },
    },
    {
      partId: PART_HEAD,
      uSegs: 10,
      vSegs: 8,
      mochiBlend: 0.2,
      deform: (nx, ny, nz, out) => {
        out.set(nx * 0.011, 0.128 + ny * 0.0085, 0.139 + nz * 0.008);
      },
      paint: (_nx, _ny, _nz, _pos, out) => {
        out.copy(cNose);
        return { coatWeight: 0.05, accentWeight: 0.0 };
      },
    },
    ...([-1, 1] as const).map(
      (side): LobeSpec => ({
        partId: PART_HEAD,
        uSegs: 12,
        vSegs: 8,
        mochiBlend: 0.0,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.046 + nx * 0.0082,
            0.142 + ny * 0.009,
            0.098 + nz * 0.0082
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cEye);
          return { coatWeight: 0.0, accentWeight: 0.0 };
        },
      })
    ),
    ...([-1, 1] as const).map(
      (side): LobeSpec => ({
        partId: PART_EARS,
        uSegs: 16,
        vSegs: 12,
        mochiBlend: 0.28,
        deform: (nx, ny, nz, out) => {
          const hU = (ny + 1.0) * 0.5;
          const spoonWidth =
            0.015 + Math.sin(Math.pow(hU, 0.78) * Math.PI) * 0.0155;
          const cupZ = nz > 0 ? nz * 0.0055 : nz * 0.0115;
          const lx = nx * spoonWidth;
          const ly = hU * 0.104;
          const lz = cupZ - Math.pow(hU, 1.7) * 0.014;
          const splay = side * -0.3;
          const tiltBack = 0.16;
          const x1 = lx * Math.cos(splay) - ly * Math.sin(splay);
          const y1 = lx * Math.sin(splay) + ly * Math.cos(splay);
          const y2 = y1 * Math.cos(tiltBack) - lz * Math.sin(tiltBack);
          const z2 = y1 * Math.sin(tiltBack) + lz * Math.cos(tiltBack);
          out.set(side * 0.022 + x1, 0.162 + y2, 0.074 + z2);
        },
        paint: (nx, ny, nz, _pos, out) => {
          const hU = (ny + 1.0) * 0.5;
          const innerHollow =
            smoothstepJS(0.15, 0.75, nz) *
            (1.0 - Math.abs(nx) * 0.55) *
            smoothstepJS(0.08, 0.3, hU) *
            (1.0 - smoothstepJS(0.82, 0.98, hU));
          const tipDark = smoothstepJS(0.75, 1.0, hU) * 0.18;
          out.copy(cCoatDefault).lerp(cInnerEar, innerHollow * 0.88);
          if (tipDark > 0.01) out.offsetHSL(0, 0, -tipDark * 0.15);
          return {
            coatWeight: (1.0 - innerHollow * 0.88) * 0.94,
            accentWeight: 0.0,
          };
        },
      })
    ),
    {
      partId: PART_TAIL,
      uSegs: 14,
      vSegs: 12,
      mochiBlend: 0.42,
      deform: (nx, ny, nz, out) => {
        const puff = 1.0 + 0.08 * Math.sin(nx * 5.0) * Math.cos(ny * 5.0);
        out.set(
          nx * 0.038 * puff,
          0.088 + ny * 0.037 * puff,
          -0.128 + nz * 0.036 * puff
        );
      },
      paint: (_nx, _ny, _nz, _pos, out) => {
        out.copy(cTail);
        return { coatWeight: 0.08, accentWeight: 0.0 };
      },
    },
  ];

  return mergeCritterLobes(lobes, bodyCore);
}

const SQUIRREL_PIVOTS: CritterPivots = {
  headPivot: [0.0, 0.092, 0.062],
  earPivotL: [-0.021, 0.132, 0.058],
  earPivotR: [0.021, 0.132, 0.058],
  wingPivotL: [-0.03, 0.06, 0.03],
  wingPivotR: [0.03, 0.06, 0.03],
  tailPivot: [0.0, 0.046, -0.052],
  haunchPivot: [0.0, 0.042, -0.044],
  wingSpanHalf: 0.06,
  tailLength: 0.17,
};

export function createSquirrelGeometry(): THREE.BufferGeometry {
  const cBuffChest = new THREE.Color("#f2e2cb");
  const cRussetDefault = new THREE.Color("#ba572e");
  const cTailTipCream = new THREE.Color("#e8cbb0");
  const cEye = new THREE.Color("#22191c");
  const cPaw = new THREE.Color("#45271f");
  const bodyCore = new THREE.Vector3(0.0, 0.075, -0.005);

  const lobes: LobeSpec[] = [
    {
      partId: PART_BODY,
      uSegs: 18,
      vSegs: 14,
      mochiBlend: 0.54,
      deform: (nx, ny, nz, out) => {
        const arch = Math.cos(nz * 1.2) * 0.012;
        const waist = nz > 0.15 ? 0.94 : 1.08;
        const x = nx * 0.052 * waist;
        const y = ny * 0.049 * waist + arch;
        const z = nz * 0.086;
        const cp = Math.cos(-0.18);
        const sp = Math.sin(-0.18);
        out.set(x, 0.062 + y * cp - z * sp, -0.004 + y * sp + z * cp);
      },
      paint: (nx, ny, nz, _pos, out) => {
        const chestMask =
          (1.0 - smoothstepJS(-0.48, 0.08, ny)) *
          (1.0 - smoothstepJS(0.45, 0.88, Math.abs(nx))) *
          smoothstepJS(-0.55, 0.25, nz);
        const coatW = 1.0 - chestMask;
        out.copy(cBuffChest).lerp(cRussetDefault, coatW * 0.32);
        return { coatWeight: coatW * 0.96, accentWeight: 0.0 };
      },
    },
    ...([-1, 1] as const).flatMap((side): LobeSpec[] => [
      {
        partId: PART_BODY,
        uSegs: 12,
        vSegs: 10,
        mochiBlend: 0.55,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.042 + nx * 0.025,
            0.044 + ny * 0.035,
            -0.044 + nz * 0.038
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cRussetDefault);
          return { coatWeight: 0.95, accentWeight: 0.0 };
        },
      },
      {
        partId: PART_BODY,
        uSegs: 10,
        vSegs: 8,
        mochiBlend: 0.32,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.035 + nx * 0.014,
            0.01 + ny * 0.01,
            -0.026 + nz * 0.024
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cPaw);
          return { coatWeight: 0.25, accentWeight: 0.0 };
        },
      },
      {
        partId: PART_BODY,
        uSegs: 10,
        vSegs: 8,
        mochiBlend: 0.32,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.021 + nx * 0.012,
            0.032 + ny * 0.013,
            0.052 + nz * 0.016
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cPaw);
          return { coatWeight: 0.28, accentWeight: 0.0 };
        },
      },
    ]),
    {
      partId: PART_HEAD,
      uSegs: 16,
      vSegs: 12,
      mochiBlend: 0.54,
      deform: (nx, ny, nz, out) => {
        const snoutTaper = nz > 0.18 ? 1.0 - (nz - 0.18) * 0.38 : 1.08;
        out.set(
          nx * 0.04 * snoutTaper,
          0.106 + ny * 0.036 * snoutTaper - Math.max(0, nz) * 0.004,
          0.074 + nz * 0.045
        );
      },
      paint: (_nx, ny, nz, _pos, out) => {
        const throat =
          (1.0 - smoothstepJS(-0.48, -0.05, ny)) * smoothstepJS(-0.2, 0.5, nz);
        const coatW = 1.0 - throat * 0.85;
        out.copy(cBuffChest).lerp(cRussetDefault, coatW * 0.35);
        return { coatWeight: coatW * 0.95, accentWeight: 0.0 };
      },
    },
    {
      partId: PART_HEAD,
      uSegs: 10,
      vSegs: 8,
      mochiBlend: 0.1,
      deform: (nx, ny, nz, out) => {
        out.set(nx * 0.0075, 0.101 + ny * 0.0065, 0.119 + nz * 0.0065);
      },
      paint: (_nx, _ny, _nz, _pos, out) => {
        out.copy(cPaw);
        return { coatWeight: 0.0, accentWeight: 0.0 };
      },
    },
    ...([-1, 1] as const).map(
      (side): LobeSpec => ({
        partId: PART_HEAD,
        uSegs: 12,
        vSegs: 8,
        mochiBlend: 0.0,
        deform: (nx, ny, nz, out) => {
          out.set(
            side * 0.032 + nx * 0.0068,
            0.112 + ny * 0.0072,
            0.086 + nz * 0.0068
          );
        },
        paint: (_nx, _ny, _nz, _pos, out) => {
          out.copy(cEye);
          return { coatWeight: 0.0, accentWeight: 0.0 };
        },
      })
    ),
    ...([-1, 1] as const).map(
      (side): LobeSpec => ({
        partId: PART_EARS,
        uSegs: 12,
        vSegs: 10,
        mochiBlend: 0.24,
        deform: (nx, ny, nz, out) => {
          const u = (ny + 1.0) * 0.5;
          const w = Math.max(0.08, (1.0 - Math.pow(u, 1.35)) * 1.1);
          const splay = side * 0.007 * u;
          out.set(
            side * 0.022 + splay + nx * 0.011 * w,
            0.13 + u * 0.038,
            0.058 - u * 0.006 + nz * 0.009 * w
          );
        },
        paint: (_nx, ny, _nz, _pos, out) => {
          const u = (ny + 1.0) * 0.5;
          out.copy(cRussetDefault);
          out.offsetHSL(0, 0.04, -u * 0.08);
          return { coatWeight: 0.92, accentWeight: u * 0.35 };
        },
      })
    ),
    {
      partId: PART_TAIL,
      uSegs: 20,
      vSegs: 22,
      mochiBlend: 0.16,
      deform: (nx, ny, nz, out) => {
        const s = (ny + 1.0) * 0.5;
        const spineY = (u: number) =>
          0.044 + 0.168 * Math.pow(u, 0.92) - 0.014 * u * u * u;
        const spineZ = (u: number) =>
          -0.046 -
          Math.sin(u * Math.PI * 0.88) * 0.068 +
          Math.pow(u, 2.3) * 0.024;

        const sy = spineY(s);
        const sz = spineZ(s);
        const u0 = Math.max(0.0, s - 0.004);
        const u1 = Math.min(1.0, s + 0.004);
        const dy = spineY(u1) - spineY(u0);
        const dz = spineZ(u1) - spineZ(u0);
        const tLen = Math.max(1e-6, Math.hypot(dy, dz));
        const by = -(dz / tLen);
        const bz = dy / tLen;

        const sinT = Math.hypot(nx, nz);
        const ux = sinT > 1e-6 ? nx / sinT : 0.0;
        const uz = sinT > 1e-6 ? nz / sinT : 0.0;
        const roundEnv = Math.pow(sinT, 0.72);
        const plumeShape =
          0.68 + 0.42 * Math.sin(Math.pow(s, 0.78) * Math.PI * 0.88);
        const rWidth = 0.041 * roundEnv * plumeShape;
        const rThick = 0.036 * roundEnv * plumeShape;

        out.set(ux * rWidth, sy + by * (uz * rThick), sz + bz * (uz * rThick));
      },
      paint: (_nx, ny, _nz, _pos, out) => {
        const s = (ny + 1.0) * 0.5;
        const frost = smoothstepJS(0.68, 0.98, s) * 0.34;
        out.copy(cRussetDefault).lerp(cTailTipCream, frost);
        return { coatWeight: 0.95 - frost * 0.48, accentWeight: 0.0 };
      },
    },
  ];

  return mergeCritterLobes(lobes, bodyCore);
}

export function createButterflyGeometry(): THREE.BufferGeometry {
  const posList: number[] = [];
  const uvList: number[] = [];
  const wingSideList: number[] = [];
  const idxList: number[] = [];

  const pushVert = (
    x: number,
    y: number,
    z: number,
    uSpan: number,
    vEdge: number,
    wSide: number
  ) => {
    const idx = posList.length / 3;
    posList.push(x, y, z);
    uvList.push(uSpan, vEdge);
    wingSideList.push(wSide);
    return idx;
  };

  const bTop = pushVert(0.0, 0.004, 0.018, 0.0, 0.0, 0.0);
  const bTail = pushVert(0.0, 0.0, -0.022, 0.0, 0.0, 0.0);
  const bLeft = pushVert(-0.0032, 0.001, 0.002, 0.0, 0.0, 0.0);
  const bRight = pushVert(0.0032, 0.001, 0.002, 0.0, 0.0, 0.0);
  const bBelly = pushVert(0.0, -0.003, 0.001, 0.0, 0.0, 0.0);
  idxList.push(
    bTop, bLeft, bRight,
    bLeft, bTail, bRight,
    bTop, bRight, bBelly,
    bTop, bBelly, bLeft,
    bBelly, bRight, bTail,
    bBelly, bTail, bLeft
  );

  for (const side of [-1, 1] as const) {
    const hingeX = side * 0.0025;
    const fw0 = pushVert(hingeX, 0.0015, 0.005, 0.02, 0.0, side);
    const fwRim: [number, number, number][] = [
      [0.018, 0.003, 0.024],
      [0.041, 0.005, 0.036],
      [0.056, 0.006, 0.029],
      [0.055, 0.005, 0.013],
      [0.045, 0.003, 0.001],
      [0.02, 0.002, -0.002],
    ];
    const fwIds = fwRim.map(([rx, ry, rz]) =>
      pushVert(side * rx, ry, rz, Math.min(1, rx / 0.056), 1.0, side)
    );
    for (let k = 0; k < fwIds.length - 1; k++) {
      if (side > 0) idxList.push(fw0, fwIds[k + 1], fwIds[k]);
      else idxList.push(fw0, fwIds[k], fwIds[k + 1]);
    }

    const hw0 = pushVert(hingeX, 0.001, -0.003, 0.02, 0.0, side);
    const hwRim: [number, number, number][] = [
      [0.024, 0.002, 0.0],
      [0.04, 0.003, -0.008],
      [0.039, 0.003, -0.022],
      [0.026, 0.002, -0.033],
      [0.01, 0.001, -0.028],
    ];
    const hwIds = hwRim.map(([rx, ry, rz]) =>
      pushVert(side * rx, ry, rz, Math.min(1, rx / 0.046), 1.0, side)
    );
    for (let k = 0; k < hwIds.length - 1; k++) {
      if (side > 0) idxList.push(hw0, hwIds[k + 1], hwIds[k]);
      else idxList.push(hw0, hwIds[k], hwIds[k + 1]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(posList), 3)
  );
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvList), 2));
  geo.setAttribute(
    "aWingSide",
    new THREE.BufferAttribute(new Float32Array(wingSideList), 1)
  );
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idxList), 1));
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// MATERIALS & SHADERS
// ============================================================================

interface SharedCritterUniforms {
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uSunIntensity: { value: number };
}

function createCritterMaterials(
  pivots: CritterPivots,
  sharedUniforms: SharedCritterUniforms,
  tag: string,
  enableAerialFog = false
): {
  material: THREE.MeshStandardMaterial;
  depthMaterial: THREE.MeshDepthMaterial;
} {
  const vec3Glsl = (v: [number, number, number]) =>
    `vec3(${v[0].toFixed(4)}, ${v[1].toFixed(4)}, ${v[2].toFixed(4)})`;
  const isRabbit = tag.includes("rabbit");

  const articulationGlsl = /* glsl */ `
    attribute float aPartId;
    attribute vec4 aAnimA;
    attribute vec4 aAnimB;

    mat3 tgRotX(float a) {
      float c = cos(a), s = sin(a);
      return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
    }
    mat3 tgRotY(float a) {
      float c = cos(a), s = sin(a);
      return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    }
    mat3 tgRotZ(float a) {
      float c = cos(a), s = sin(a);
      return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
    }

    void tgArticulateCritter(inout vec3 p, inout vec3 n) {
      const vec3 HEAD_PIVOT = ${vec3Glsl(pivots.headPivot)};
      const vec3 EAR_PIVOT_L = ${vec3Glsl(pivots.earPivotL)};
      const vec3 EAR_PIVOT_R = ${vec3Glsl(pivots.earPivotR)};
      const vec3 WING_PIVOT_L = ${vec3Glsl(pivots.wingPivotL)};
      const vec3 WING_PIVOT_R = ${vec3Glsl(pivots.wingPivotR)};
      const vec3 TAIL_PIVOT = ${vec3Glsl(pivots.tailPivot)};
      const vec3 HAUNCH_PIVOT = ${vec3Glsl(pivots.haunchPivot)};
      const float WING_SPAN_HALF = ${pivots.wingSpanHalf.toFixed(4)};
      const float TAIL_LEN = ${pivots.tailLength.toFixed(4)};

      ${
        isRabbit
          ? /* glsl */ `
      const vec3 SHOULDER_PIVOT = vec3(0.0, 0.0720, 0.0560);
      const vec3 HIP_PIVOT = vec3(0.0, 0.0680, -0.0480);
      const vec3 ANKLE_PIVOT = vec3(0.0, 0.0160, -0.0540);

      float rawStretch = aAnimB.z;
      float hopOpen = clamp((rawStretch - 0.035) / 0.965, 0.0, 1.0);
      float sq = rawStretch > 0.035 ? 0.0 : clamp(rawStretch, -0.22, 0.035);
      p.y *= (1.0 + sq);
      p.xz *= (1.0 - sq * 0.52);

      float pid = aPartId;

      if (pid < 0.5) {
        if (hopOpen > 0.001) {
          float zRel = p.z + 0.010;
          float zStretch = 1.0 + 0.44 * hopOpen;
          float ySlim = 1.0 - 0.25 * hopOpen;
          float xSlim = 1.0 - 0.15 * hopOpen;
          p.z = -0.010 + zRel * zStretch;
          p.y = 0.084 + (p.y - 0.084) * ySlim;
          p.x *= xSlim;

          float archU = clamp((p.z + 0.16) / 0.32, 0.0, 1.0);
          float archLift = sin(archU * 3.14159265) * 0.026 * hopOpen;
          float dArchDz = cos(archU * 3.14159265) * (3.14159265 / 0.32) * 0.026 * hopOpen;
          p.y += archLift;
          n = normalize(vec3(n.x / xSlim, n.y / ySlim, n.z / zStretch - (n.y / ySlim) * dArchDz));
        }
      } else if (pid > 0.5 && pid < 2.5) {
        if (pid > 1.5) {
          vec3 ePiv = p.x < 0.0 ? EAR_PIVOT_L : EAR_PIVOT_R;
          float earTwitch = aAnimA.z * (p.x < 0.0 ? 1.0 : -0.65);
          mat3 mEar = tgRotZ(earTwitch * 0.55) * tgRotX(-aAnimA.w);
          p = ePiv + mEar * (p - ePiv);
          n = normalize(mEar * n);
        }
        float hRoll = pid < 1.5 ? aAnimA.z * 0.18 : aAnimA.z * 0.12;
        float hPitch = aAnimA.x + aAnimB.w * 0.58;
        mat3 mHead = tgRotY(aAnimA.y) * tgRotX(hPitch) * tgRotZ(hRoll);
        p = HEAD_PIVOT + mHead * (p - HEAD_PIVOT);
        p += vec3(0.0, 0.012 * hopOpen, 0.052 * hopOpen);
        n = normalize(mHead * n);
      } else if (pid > 2.5 && pid < 3.5) {
        float foreReach = aAnimB.x;
        vec3 relF = p - SHOULDER_PIVOT;
        float fExt = 1.0 + 0.24 * clamp(foreReach, 0.0, 1.2);
        relF.yz *= fExt;
        mat3 mFore = tgRotX(-foreReach);
        p = SHOULDER_PIVOT + vec3(0.0, 0.006 * hopOpen, 0.036 * hopOpen) + mFore * relF;
        n = normalize(mFore * normalize(vec3(n.x, n.y / fExt, n.z / fExt)));
      } else if (pid > 3.5 && pid < 4.5) {
        float hindKick = aAnimB.y;
        float ankleExt = max(0.0, hindKick) * 0.92 * (1.0 - smoothstep(0.010, 0.040, p.y));
        if (ankleExt > 0.001) {
          mat3 mAnkle = tgRotX(ankleExt);
          p = ANKLE_PIVOT + mAnkle * (p - ANKLE_PIVOT);
          n = normalize(mAnkle * n);
        }
        vec3 relH = p - HIP_PIVOT;
        float hExt = 1.0 + 0.28 * clamp(hindKick, 0.0, 1.3);
        relH.yz *= hExt;
        mat3 mHind = tgRotX(hindKick);
        p = HIP_PIVOT + vec3(0.0, 0.006 * hopOpen, -0.036 * hopOpen) + mHind * relH;
        n = normalize(mHind * normalize(vec3(n.x, n.y / hExt, n.z / hExt)));
      } else if (pid > 4.5) {
        float flex = 0.35 + 0.65 * clamp(length(p - TAIL_PIVOT) / max(0.05, TAIL_LEN), 0.0, 1.0);
        float tailLift = 0.22 * hopOpen + aAnimA.z * 0.14;
        mat3 mTail = tgRotX(tailLift * flex);
        p = TAIL_PIVOT + mTail * (p - TAIL_PIVOT);
        p += vec3(0.0, 0.008 * hopOpen, -0.052 * hopOpen);
        n = normalize(mTail * n);
      }

      if (abs(aAnimB.w) > 0.001 && pid < 4.5) {
        float haunchWeight = (pid > 2.5 && pid < 3.5) ? 1.0 : smoothstep(0.018, 0.052, p.y);
        if (haunchWeight > 0.001) {
          mat3 mHaunch = tgRotX(-aAnimB.w * haunchWeight);
          p = HAUNCH_PIVOT + mHaunch * (p - HAUNCH_PIVOT);
          n = normalize(mHaunch * n);
        }
      }
      `
          : /* glsl */ `
      float sq = aAnimB.z;
      p.y *= (1.0 + sq);
      p.xz *= (1.0 - sq * 0.45);

      float pid = aPartId;
      if (pid > 0.5 && pid < 2.5) {
        if (pid > 1.5) {
          vec3 ePiv = p.x < 0.0 ? EAR_PIVOT_L : EAR_PIVOT_R;
          float earTwitch = aAnimA.z * (p.x < 0.0 ? 1.0 : -0.65);
          mat3 mEar = tgRotZ(earTwitch * 0.55) * tgRotX(aAnimA.w);
          p = ePiv + mEar * (p - ePiv);
          n = normalize(mEar * n);
        }
        float hRoll = pid < 1.5 ? aAnimA.z : aAnimA.z * 0.25;
        float hPitch = aAnimA.x + aAnimB.w * 0.58;
        mat3 mHead = tgRotY(aAnimA.y) * tgRotX(hPitch) * tgRotZ(hRoll);
        p = HEAD_PIVOT + mHead * (p - HEAD_PIVOT);
        n = normalize(mHead * n);
      } else if (pid > 2.5 && pid < 3.5) {
        float spanFrac = clamp((WING_PIVOT_L.x - p.x) / max(0.03, WING_SPAN_HALF), 0.0, 1.25);
        mat3 mWingL = tgRotZ(-aAnimA.w * (1.0 + 0.28 * spanFrac));
        p = WING_PIVOT_L + mWingL * (p - WING_PIVOT_L);
        n = normalize(mWingL * n);
      } else if (pid > 3.5 && pid < 4.5) {
        float spanFrac = clamp((p.x - WING_PIVOT_R.x) / max(0.03, WING_SPAN_HALF), 0.0, 1.25);
        mat3 mWingR = tgRotZ(aAnimA.w * (1.0 + 0.28 * spanFrac));
        p = WING_PIVOT_R + mWingR * (p - WING_PIVOT_R);
        n = normalize(mWingR * n);
      } else if (pid > 4.5) {
        float flex = 0.35 + 0.65 * clamp(length(p - TAIL_PIVOT) / max(0.05, TAIL_LEN), 0.0, 1.0);
        mat3 mTail = tgRotY(aAnimB.y * flex) * tgRotX(aAnimB.x * flex);
        p = TAIL_PIVOT + mTail * (p - TAIL_PIVOT);
        n = normalize(mTail * n);
      }

      if (abs(aAnimB.w) > 0.001 && pid < 4.5 && p.y > 0.022) {
        float haunchWeight = smoothstep(0.018, 0.052, p.y);
        mat3 mHaunch = tgRotX(-aAnimB.w * haunchWeight);
        p = HAUNCH_PIVOT + mHaunch * (p - HAUNCH_PIVOT);
        n = normalize(mHaunch * n);
      }
      `
      }
    }
  `;

  const material = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.88,
    metalness: 0.0,
  });
  material.customProgramCacheKey = () =>
    `tg_fauna_mochi_${tag}_${enableAerialFog ? "fog" : "near"}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = sharedUniforms.uSunDir;
    shader.uniforms.uSunColor = sharedUniforms.uSunColor;
    shader.uniforms.uSkyColor = sharedUniforms.uSkyColor;
    shader.uniforms.uFogColor = sharedUniforms.uFogColor;
    shader.uniforms.uSunIntensity = sharedUniforms.uSunIntensity;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aPartColor;
        attribute vec2 aCoatMask;
        attribute vec3 aCoatColor;
        attribute vec3 aAccentColor;
        varying vec3 vPartColor;
        varying vec2 vCoatMask;
        varying vec3 vCoatColor;
        varying vec3 vAccentColor;
        varying vec3 vCritterWorldPos;
        varying vec3 vCritterWorldNormal;
        varying vec3 vCritterLocalPos;
        ${articulationGlsl}
        `
      )
      .replace(
        "#include <beginnormal_vertex>",
        /* glsl */ `
        #include <beginnormal_vertex>
        vec3 tmpArtPosN = vec3(position);
        tgArticulateCritter(tmpArtPosN, objectNormal);
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vec3 tmpArtNormP = vec3(normal);
        tgArticulateCritter(transformed, tmpArtNormP);
        vPartColor = aPartColor;
        vCoatMask = aCoatMask;
        vCoatColor = aCoatColor;
        vAccentColor = aAccentColor;
        vCritterLocalPos = position;
        `
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        #ifdef USE_INSTANCING
          mat4 tgInstM = modelMatrix * instanceMatrix;
        #else
          mat4 tgInstM = modelMatrix;
        #endif
        vCritterWorldPos = (tgInstM * vec4(transformed, 1.0)).xyz;
        vCritterWorldNormal = normalize(mat3(tgInstM) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vPartColor;
        varying vec2 vCoatMask;
        varying vec3 vCoatColor;
        varying vec3 vAccentColor;
        varying vec3 vCritterWorldPos;
        varying vec3 vCritterWorldNormal;
        varying vec3 vCritterLocalPos;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uFogColor;
        uniform float uSunIntensity;

        float crHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.13, 0.29, 0.41));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float crNoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(crHash(i), crHash(i + vec3(1,0,0)), f.x),
                mix(crHash(i + vec3(0,1,0)), crHash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(crHash(i + vec3(0,0,1)), crHash(i + vec3(1,0,1)), f.x),
                mix(crHash(i + vec3(0,1,1)), crHash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        vec3 baseCoat = mix(vPartColor, vCoatColor, clamp(vCoatMask.x, 0.0, 1.0));
        baseCoat = mix(baseCoat, vAccentColor, clamp(vCoatMask.y, 0.0, 1.0));

        float dab = crNoise(vCritterLocalPos * 46.0) * 0.65 + crNoise(vCritterLocalPos * 112.0) * 0.35;
        if (vCoatMask.x + vCoatMask.y > 0.04) {
          baseCoat *= (0.94 + 0.12 * dab);
        }

        vec3 plumShadow = pow(vec3(59.0, 38.0, 62.0) / 255.0, vec3(2.2));
        vec3 wN = normalize(vCritterWorldNormal);
        float footProx = 1.0 - smoothstep(0.005, 0.078, vCritterLocalPos.y);
        float downBelly = clamp(-wN.y, 0.0, 1.0);
        float plumMix = clamp(footProx * 0.36 + downBelly * 0.34, 0.0, 0.56) * step(0.02, vCoatMask.x + vCoatMask.y);
        diffuseColor.rgb = mix(baseCoat, mix(baseCoat * 0.56, plumShadow, 0.56), plumMix);
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 N = normalize(vCritterWorldNormal);
        vec3 V = normalize(cameraPosition - vCritterWorldPos);
        vec3 L = normalize(uSunDir);

        float ndl = clamp(dot(N, L) * 0.52 + 0.48, 0.0, 1.0);
        float dayScale = clamp(uSunIntensity / 3.1, 0.22, 1.05);
        vec3 softWrapCol = diffuseColor.rgb * mix(
          uSkyColor * 0.72,
          mix(vec3(1.0), uSunColor * 1.12, 0.48),
          smoothstep(0.18, 0.88, ndl)
        ) * dayScale;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, softWrapCol, 0.46);

        float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.1);
        gl_FragColor.rgb += uSunColor * (rim * 0.28 * (0.38 + 0.62 * ndl) * dayScale);

        ${
          enableAerialFog
            ? /* glsl */ `
          float camDist = length(cameraPosition - vCritterWorldPos);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, smoothstep(14.0, 52.0, camDist) * 0.62);
          `
            : ""
        }

        gl_FragColor.a = 0.85;
        `
      );
  };

  const depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  });
  depthMaterial.customProgramCacheKey = () => `tg_fauna_depth_${tag}`;
  depthMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${articulationGlsl}`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\nvec3 tmpDN = vec3(0.0, 1.0, 0.0);\ntgArticulateCritter(transformed, tmpDN);`
      );
  };

  return { material, depthMaterial };
}

function createButterflyMaterial(
  sharedUniforms: SharedCritterUniforms
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
    uniforms: {
      uSunDir: sharedUniforms.uSunDir,
      uSunColor: sharedUniforms.uSunColor,
      uSkyColor: sharedUniforms.uSkyColor,
      uFogColor: sharedUniforms.uFogColor,
      uSunIntensity: sharedUniforms.uSunIntensity,
    },
    vertexShader: /* glsl */ `
      attribute float aWingSide;
      attribute vec3 aButterflyColor;
      attribute float aWingFlapAngle;
      varying vec3 vWingColor;
      varying vec2 vWingUv;
      varying float vIsBody;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vWingColor = aButterflyColor;
        vWingUv = uv;
        vIsBody = 1.0 - step(0.5, abs(aWingSide));

        vec3 p = position;
        vec3 n = normal;
        if (abs(aWingSide) > 0.5) {
          float hingeX = aWingSide * 0.0025;
          float dx = p.x - hingeX;
          float ang = aWingSide * aWingFlapAngle;
          float c = cos(ang);
          float s = sin(ang);
          p.x = hingeX + dx * c - p.y * s;
          p.y = dx * s + p.y * c;
          n = normalize(vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z));
        }

        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix * instanceMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uSunIntensity;
      varying vec3 vWingColor;
      varying vec2 vWingUv;
      varying float vIsBody;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        float dayBright = clamp(uSunIntensity / 3.1, 0.24, 1.06);
        if (vIsBody > 0.5) {
          vec3 bodyCol = pow(vec3(54.0, 40.0, 44.0) / 255.0, vec3(2.2)) * dayBright;
          gl_FragColor = vec4(bodyCol, 0.25);
          return;
        }

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 N = normalize(vWorldNormal);

        float twoSidedLit = 0.55 + 0.45 * abs(dot(N, L));
        float backSun = pow(clamp(dot(-V, L), 0.0, 1.0), 1.85);
        float spanGrad = smoothstep(0.0, 0.82, vWingUv.x);

        vec3 innerRich = vWingColor * vec3(1.02, 0.90, 0.80);
        vec3 outerLuminous = mix(vWingColor * 1.12, vec3(0.96, 0.93, 0.84), 0.18);
        vec3 wingBase = mix(innerRich, outerLuminous, spanGrad);

        float veinWave = 0.5 + 0.5 * sin(vWingUv.x * 18.0 - vWingUv.y * 4.5);
        float veinTint = smoothstep(0.72, 0.98, veinWave) * smoothstep(0.12, 0.85, vWingUv.y) * 0.14;
        float subMarginSpots = smoothstep(0.70, 0.82, vWingUv.y) * (1.0 - smoothstep(0.82, 0.93, vWingUv.y))
          * smoothstep(0.35, 0.85, 0.5 + 0.5 * cos(vWingUv.x * 22.0));
        float outerRim = smoothstep(0.80, 0.99, vWingUv.y) * (0.45 + 0.55 * smoothstep(0.25, 0.95, vWingUv.x));

        vec3 marginTone = mix(wingBase * vec3(0.56, 0.42, 0.46), vec3(0.34, 0.22, 0.28), 0.38);
        wingBase = mix(wingBase, wingBase * 0.84, veinTint);
        wingBase = mix(wingBase, mix(wingBase, vec3(0.99, 0.96, 0.88), 0.52), subMarginSpots * 0.45);
        wingBase = mix(wingBase, marginTone, outerRim * 0.58);

        vec3 envLight = mix(uSkyColor * 0.72, mix(vec3(1.0), uSunColor, 0.45), twoSidedLit);
        vec3 col = wingBase * envLight * dayBright;
        float membraneTrans = 1.0 - outerRim * 0.55;
        col += wingBase * uSunColor * (0.20 + 0.46 * backSun * membraneTrans) * dayBright;
        col = min(col, vec3(0.88));

        float dist = length(cameraPosition - vWorldPos);
        col = mix(col, uFogColor, smoothstep(14.0, 38.0, dist) * 0.5);
        gl_FragColor = vec4(col, 0.25);
      }
    `,
  });
}

function createContactShadowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      attribute float aShadowStrength;
      varying vec2 vDiscUv;
      varying float vStrength;
      void main() {
        vDiscUv = uv * 2.0 - 1.0;
        vStrength = aShadowStrength;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vDiscUv;
      varying float vStrength;
      void main() {
        float r2 = dot(vDiscUv, vDiscUv);
        if (r2 > 1.0 || vStrength <= 0.005) discard;
        vec3 shadowCol = pow(vec3(44.0, 28.0, 48.0) / 255.0, vec3(2.2));
        gl_FragColor = vec4(shadowCol, pow(1.0 - r2, 1.85) * vStrength);
      }
    `,
  });
}

// ============================================================================
// ARCHITECTURAL SURFACE RAYCAST SNAPPER
// ============================================================================

export function snapToArchSurface(
  raycaster: THREE.Raycaster,
  archMeshes: THREE.Mesh[],
  x: number,
  z: number,
  expectedY: number,
  tolerance = 0.38,
  searchRadius = 0.1
): { x: number; y: number; z: number } {
  if (archMeshes.length === 0) return { x, y: expectedY, z };

  const down = new THREE.Vector3(0, -1, 0);
  const origin = new THREE.Vector3();
  const minY = expectedY - tolerance;
  const maxY = expectedY + tolerance;

  const probe = (px: number, pz: number): number | null => {
    origin.set(px, maxY + 0.6, pz);
    raycaster.set(origin, down);
    raycaster.near = 0.01;
    raycaster.far = tolerance * 2 + 1.2;
    const hits = raycaster.intersectObjects(archMeshes, false);
    let best: number | null = null;
    for (const h of hits) {
      if (h.point.y >= minY && h.point.y <= maxY) {
        if (best === null || h.point.y > best) best = h.point.y;
      }
    }
    return best;
  };

  const direct = probe(x, z);
  if (direct !== null && direct >= expectedY - 0.12) {
    return { x, y: direct, z };
  }

  let bestX = x;
  let bestZ = z;
  let bestY = direct ?? -1e9;
  for (const r of [searchRadius * 0.5, searchRadius]) {
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const px = x + Math.cos(ang) * r;
      const pz = z + Math.sin(ang) * r;
      const py = probe(px, pz);
      if (py !== null && py > bestY) {
        bestY = py;
        bestX = px;
        bestZ = pz;
      }
    }
  }

  return bestY > -1e8 ? { x: bestX, y: bestY, z: bestZ } : { x, y: expectedY, z };
}

// ============================================================================
// DROP-IN ECOSYSTEM ENTRYPOINT
// ============================================================================

const BIRD_SPECIES: Record<
  TgBirdSpecies,
  { coat: string; accent: string; scale: [number, number] }
> = {
  doveWhite: { coat: "#f3ede2", accent: "#f8f3ea", scale: [0.62, 0.7] },
  doveCream: { coat: "#e5d7c3", accent: "#f2e7d8", scale: [0.6, 0.68] },
  robin: { coat: "#856b52", accent: "#d96b38", scale: [0.5, 0.56] },
  chaffinch: { coat: "#7f6c60", accent: "#c8796c", scale: [0.52, 0.58] },
  slateBlue: { coat: "#687c94", accent: "#e8ceb0", scale: [0.52, 0.58] },
};

const RABBIT_COATS = ["#bfa080", "#9c7b5c", "#dccab2", "#9e9589"];
const SQUIRREL_COATS = ["#ba572e", "#cc6a3b", "#a34926"];
const BUTTERFLY_PALETTE = [
  "#fff3b8",
  "#ffd66b",
  "#ffb992",
  "#bddbff",
  "#f9c6d8",
];

export interface RabbitWaypoint {
  x: number;
  z: number;
}

export interface RabbitNavGrid {
  minX: number;
  minZ: number;
  cellSize: number;
  cols: number;
  rows: number;
  walkable: Uint8Array;
  cost: Float32Array;
  groundY: Float32Array;
  forageSpots: RabbitWaypoint[];
  isWalkableWorld: (x: number, z: number) => boolean;
  sampleGroundY: (x: number, z: number) => number;
  findPath: (
    sx: number,
    sz: number,
    gx: number,
    gz: number,
    avoidPoints: RabbitWaypoint[]
  ) => RabbitWaypoint[];
}

/**
 * Builds a real 2D obstacle- & 3D-cobblestone-aware navigation grid + 8-connected
 * Binary-Heap A* pathfinder + line-of-sight string-puller for rabbits:
 * - Cobblestone paths and open courtyard archways (`isInsideSolidFootprint` pad = 0.36)
 *   are 100% walkable so rabbits freely cross roads and hop through gates!
 * - Buildings, stone walls, extraObstacles (pots/posts/trunks), and 3D `Outcrop` boulders
 *   are strictly blocked.
 * - Bakes exact 3D `Cobble` surface height via `THREE.Raycaster` so paws land flush
 *   on top of 3D Voronoi stones when crossing paths!
 */
export function buildRabbitNavGrid(
  scene: THREE.Scene,
  raycaster: THREE.Raycaster,
  clearance: FaunaClearanceField,
  options: WoodlandFaunaOptions,
  rng: () => number
): RabbitNavGrid {
  const [minX, maxX, minZ, maxZ] = options.navBounds ?? [-14.0, 12.0, -16.8, 6.0];
  const cellSize = 0.34;
  const cols = Math.max(4, Math.ceil((maxX - minX) / cellSize));
  const rows = Math.max(4, Math.ceil((maxZ - minZ) / cellSize));
  const total = cols * rows;

  const walkable = new Uint8Array(total);
  const cost = new Float32Array(total);
  const groundY = new Float32Array(total);

  const cobbleMeshes: THREE.Mesh[] = [];
  const outcropMeshes: THREE.Mesh[] = [];
  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (/Cobble/i.test(obj.name)) cobbleMeshes.push(obj);
    if (/Outcrop/i.test(obj.name)) outcropMeshes.push(obj);
  });

  const pointObstacles: [number, number, number][] = [
    ...(options.extraObstacles ?? []),
  ];
  if (options.pergolaBox) {
    const pMin = options.pergolaBox.min;
    const pMax = options.pergolaBox.max;
    pointObstacles.push(
      [pMin[0], pMin[2], 0.36],
      [pMax[0], pMin[2], 0.36],
      [pMin[0], pMax[2], 0.36],
      [pMax[0], pMax[2], 0.36]
    );
  }
  for (const tf of options.treeForagers ?? []) {
    pointObstacles.push([tf.x, tf.z, (tf.trunkRadius ?? 0.34) + 0.28]);
  }

  const down = new THREE.Vector3(0, -1, 0);
  const rayOrig = new THREE.Vector3();

  for (let r = 0; r < rows; r++) {
    const wz = minZ + (r + 0.5) * cellSize;
    for (let c = 0; c < cols; c++) {
      const wx = minX + (c + 0.5) * cellSize;
      const idx = r * cols + c;

      const f = clearance.sample(wx, wz);
      let surfY = f.height;
      const dPath = clearance.distToPath(wx, wz);

      if (dPath < 1.15 && cobbleMeshes.length > 0) {
        rayOrig.set(wx, f.height + 0.8, wz);
        raycaster.set(rayOrig, down);
        raycaster.near = 0.01;
        raycaster.far = 1.6;
        const hits = raycaster.intersectObjects(cobbleMeshes, false);
        for (const h of hits) {
          if (h.point.y > surfY && h.point.y < f.height + 0.16) {
            surfY = h.point.y;
          }
        }
      }
      groundY[idx] = surfY;

      // 1. Solid architectural footprints (pad = 0.36 leaves >= 1.0m corridors through open gates!)
      let blocked = clearance.isInsideSolidFootprint(wx, wz, 0.36);

      // 2. Stone walls
      const dWall = clearance.distToWalls(wx, wz);
      if (!blocked && dWall < 0.44) {
        blocked = true;
      }

      // 3. Pots, pergola posts, tree trunks & caller-supplied circular obstacles
      if (!blocked) {
        for (const [ox, oz, orad] of pointObstacles) {
          if (Math.hypot(wx - ox, wz - oz) < orad) {
            blocked = true;
            break;
          }
        }
      }

      // 4. 3D GLB Outcrop boulders
      if (!blocked && outcropMeshes.length > 0) {
        rayOrig.set(wx, f.height + 2.2, wz);
        raycaster.set(rayOrig, down);
        raycaster.near = 0.01;
        raycaster.far = 3.0;
        const rockHits = raycaster.intersectObjects(outcropMeshes, false);
        if (rockHits.length > 0) {
          blocked = true;
        }
      }

      // Keep outer perimeter 1-cell border closed so A* stays inside bounds
      if (c === 0 || c === cols - 1 || r === 0 || r === rows - 1) {
        blocked = true;
      }

      walkable[idx] = blocked ? 0 : 1;
      // Soft preference for clover verges over bare courtyard/cobble center, plus gentle wall buffer
      let cVal = 1.0;
      if (dPath < 0.58) cVal += 0.28;
      if (dWall < 0.85) cVal += (0.85 - dWall) * 1.4;
      if ((f.courtyardWeight ?? 0) > 0.75) cVal += 0.35;
      cost[idx] = cVal;
    }
  }

  const worldToCell = (x: number, z: number): [number, number] => [
    THREE.MathUtils.clamp(Math.floor((x - minX) / cellSize), 0, cols - 1),
    THREE.MathUtils.clamp(Math.floor((z - minZ) / cellSize), 0, rows - 1),
  ];

  const cellToWorld = (c: number, r: number): RabbitWaypoint => ({
    x: minX + (c + 0.5) * cellSize,
    z: minZ + (r + 0.5) * cellSize,
  });

  const isWalkableWorld = (x: number, z: number): boolean => {
    if (
      x <= minX + cellSize ||
      x >= maxX - cellSize ||
      z <= minZ + cellSize ||
      z >= maxZ - cellSize
    ) {
      return false;
    }
    const [c, r] = worldToCell(x, z);
    return walkable[r * cols + c] === 1;
  };

  const sampleGroundY = (x: number, z: number): number => {
    const gx = THREE.MathUtils.clamp((x - minX) / cellSize - 0.5, 0, cols - 1.001);
    const gz = THREE.MathUtils.clamp((z - minZ) / cellSize - 0.5, 0, rows - 1.001);
    const c0 = Math.floor(gx);
    const r0 = Math.floor(gz);
    const c1 = Math.min(cols - 1, c0 + 1);
    const r1 = Math.min(rows - 1, r0 + 1);
    const tx = gx - c0;
    const tz = gz - r0;
    const y00 = groundY[r0 * cols + c0];
    const y10 = groundY[r0 * cols + c1];
    const y01 = groundY[r1 * cols + c0];
    const y11 = groundY[r1 * cols + c1];
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(y00, y10, tx),
      THREE.MathUtils.lerp(y01, y11, tx),
      tz
    );
  };

  const findNearestWalkableCell = (c0: number, r0: number): [number, number] => {
    if (walkable[r0 * cols + c0] === 1) return [c0, r0];
    for (let rad = 1; rad <= 10; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = c0 + dc;
          const nr = r0 + dr;
          if (
            nc >= 0 &&
            nc < cols &&
            nr >= 0 &&
            nr < rows &&
            walkable[nr * cols + nc] === 1
          ) {
            return [nc, nr];
          }
        }
      }
    }
    return [c0, r0];
  };

  const hasLineOfSight = (x0: number, z0: number, x1: number, z1: number): boolean => {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(2, Math.ceil(dist / (cellSize * 0.45)));
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const px = x0 + (x1 - x0) * u;
      const pz = z0 + (z1 - z0) * u;
      if (!isWalkableWorld(px, pz)) return false;
    }
    return true;
  };

  // Pre-allocated A* scratch buffers (zero GC churn during gameplay!)
  const gScore = new Float32Array(total);
  const fScore = new Float32Array(total);
  const parent = new Int32Array(total);
  const closed = new Uint16Array(total);
  const inOpen = new Uint16Array(total);
  const heap = new Int32Array(total);
  let searchStamp = 1;

  const DIRS: [number, number, number][] = [
    [1, 0, 1.0],
    [-1, 0, 1.0],
    [0, 1, 1.0],
    [0, -1, 1.0],
    [1, 1, 1.4142],
    [-1, 1, 1.4142],
    [1, -1, 1.4142],
    [-1, -1, 1.4142],
  ];

  const findPath = (
    sx: number,
    sz: number,
    gx: number,
    gz: number,
    avoidPoints: RabbitWaypoint[]
  ): RabbitWaypoint[] => {
    const [scRaw, srRaw] = worldToCell(sx, sz);
    const [gcRaw, grRaw] = worldToCell(gx, gz);
    const [sc, sr] = findNearestWalkableCell(scRaw, srRaw);
    const [gc, gr] = findNearestWalkableCell(gcRaw, grRaw);
    const startIdx = sr * cols + sc;
    const goalIdx = gr * cols + gc;
    if (startIdx === goalIdx) return [{ x: gx, z: gz }];

    searchStamp = (searchStamp + 1) & 0xffff;
    if (searchStamp === 0) {
      closed.fill(0);
      inOpen.fill(0);
      searchStamp = 1;
    }

    let heapLen = 0;
    const pushOpen = (node: number) => {
      heap[heapLen] = node;
      let i = heapLen++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (fScore[heap[p]] <= fScore[heap[i]]) break;
        const tmp = heap[p];
        heap[p] = heap[i];
        heap[i] = tmp;
        i = p;
      }
    };
    const popOpen = (): number => {
      const top = heap[0];
      const last = heap[--heapLen];
      if (heapLen > 0) {
        heap[0] = last;
        let i = 0;
        while (true) {
          const l = i * 2 + 1;
          const r = l + 1;
          let smallest = i;
          if (l < heapLen && fScore[heap[l]] < fScore[heap[smallest]]) smallest = l;
          if (r < heapLen && fScore[heap[r]] < fScore[heap[smallest]]) smallest = r;
          if (smallest === i) break;
          const tmp = heap[i];
          heap[i] = heap[smallest];
          heap[smallest] = tmp;
          i = smallest;
        }
      }
      return top;
    };

    const octileH = (c: number, r: number): number => {
      const dx = Math.abs(c - gc);
      const dz = Math.abs(r - gr);
      return dx + dz + (1.4142 - 2.0) * Math.min(dx, dz);
    };

    gScore[startIdx] = 0;
    fScore[startIdx] = octileH(sc, sr);
    parent[startIdx] = -1;
    inOpen[startIdx] = searchStamp;
    pushOpen(startIdx);

    let bestNode = startIdx;
    let bestH = fScore[startIdx];

    while (heapLen > 0) {
      const curr = popOpen();
      if (curr === goalIdx) {
        bestNode = goalIdx;
        break;
      }
      if (closed[curr] === searchStamp) continue;
      closed[curr] = searchStamp;

      const cr = Math.floor(curr / cols);
      const cc = curr - cr * cols;
      const curH = octileH(cc, cr);
      if (curH < bestH) {
        bestH = curH;
        bestNode = curr;
      }

      for (let d = 0; d < 8; d++) {
        const [dc, dr, stepLen] = DIRS[d];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (walkable[nIdx] === 0 || closed[nIdx] === searchStamp) continue;

        // Prevent diagonal corner-clipping past solid piers/walls!
        if (dc !== 0 && dr !== 0) {
          if (walkable[cr * cols + nc] === 0 || walkable[nr * cols + cc] === 0) {
            continue;
          }
        }

        // Soft dynamic avoidance penalty around other rabbits so routes spread out naturally
        let crowdPenalty = 0.0;
        if (avoidPoints.length > 0) {
          const nwx = minX + (nc + 0.5) * cellSize;
          const nwz = minZ + (nr + 0.5) * cellSize;
          for (let a = 0; a < avoidPoints.length; a++) {
            const dSq =
              (nwx - avoidPoints[a].x) * (nwx - avoidPoints[a].x) +
              (nwz - avoidPoints[a].z) * (nwz - avoidPoints[a].z);
            if (dSq < 1.25) {
              crowdPenalty += (1.25 - dSq) * 2.6;
            }
          }
        }

        const tentativeG = gScore[curr] + stepLen * (cost[nIdx] + crowdPenalty);
        if (inOpen[nIdx] !== searchStamp || tentativeG < gScore[nIdx]) {
          parent[nIdx] = curr;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + octileH(nc, nr);
          inOpen[nIdx] = searchStamp;
          pushOpen(nIdx);
        }
      }
    }

    // Reconstruct raw cell chain
    const rawPts: RabbitWaypoint[] = [];
    let trace = bestNode;
    while (trace !== -1 && trace !== startIdx) {
      const tr = Math.floor(trace / cols);
      const tc = trace - tr * cols;
      rawPts.push(cellToWorld(tc, tr));
      trace = parent[trace];
    }
    rawPts.reverse();
    if (bestNode === goalIdx && isWalkableWorld(gx, gz)) {
      rawPts[rawPts.length - 1] = { x: gx, z: gz };
    }
    if (rawPts.length <= 1) return rawPts;

    // String-pull waypoints via grid line-of-sight so rabbits bound along smooth natural arcs!
    const smoothed: RabbitWaypoint[] = [];
    let anchorX = sx;
    let anchorZ = sz;
    let idx = 0;
    while (idx < rawPts.length) {
      let furthest = idx;
      for (let probe = rawPts.length - 1; probe > idx; probe--) {
        if (hasLineOfSight(anchorX, anchorZ, rawPts[probe].x, rawPts[probe].z)) {
          furthest = probe;
          break;
        }
      }
      smoothed.push(rawPts[furthest]);
      anchorX = rawPts[furthest].x;
      anchorZ = rawPts[furthest].z;
      idx = furthest + 1;
    }
    return smoothed;
  };

  const forageSpots: RabbitWaypoint[] = [];
  const candidateAnchors: [number, number][] = [
    ...(options.rabbitForageSpots ?? []),
    ...(options.rabbitSeeds ?? []).map(([sx, sz]): [number, number] => [sx, sz]),
  ];

  for (const [cx, cz] of candidateAnchors) {
    if (isWalkableWorld(cx, cz) && clearance.distToPath(cx, cz) > 0.56) {
      forageSpots.push({ x: cx, z: cz });
    } else {
      const [gc, gr] = worldToCell(cx, cz);
      const [nc, nr] = findNearestWalkableCell(gc, gr);
      const wp = cellToWorld(nc, nr);
      if (isWalkableWorld(wp.x, wp.z)) {
        forageSpots.push(wp);
      }
    }
  }

  const spanX = Math.max(2.0, maxX - minX - 3.0);
  const spanZ = Math.max(2.0, maxZ - minZ - 3.0);
  for (let attempt = 0; attempt < 220 && forageSpots.length < 38; attempt++) {
    const rx = minX + 1.5 + rng() * spanX;
    const rz = minZ + 1.5 + rng() * spanZ;
    if (!isWalkableWorld(rx, rz)) continue;
    if (clearance.distToPath(rx, rz) < 0.62) continue;
    let tooClose = false;
    for (const s of forageSpots) {
      if (Math.hypot(rx - s.x, rz - s.z) < 1.55) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) forageSpots.push({ x: rx, z: rz });
  }

  if (forageSpots.length === 0) {
    for (let r = 1; r < rows - 1 && forageSpots.length < 16; r += 3) {
      for (let c = 1; c < cols - 1 && forageSpots.length < 16; c += 3) {
        if (walkable[r * cols + c] === 1) {
          forageSpots.push(cellToWorld(c, r));
        }
      }
    }
  }

  return {
    minX,
    minZ,
    cellSize,
    cols,
    rows,
    walkable,
    cost,
    groundY,
    forageSpots,
    isWalkableWorld,
    sampleGroundY,
    findPath,
  };
}

export function createTinyGladeWoodlandFauna(
  scene: THREE.Scene,
  clearance: FaunaClearanceField,
  options: WoodlandFaunaOptions = {}
): TinyGladeWoodlandFaunaSystem {
  const group = new THREE.Group();
  group.name = "TinyGladeWoodlandFauna";

  const rng = mulberry32(options.seed ?? 20260719);
  const raycaster = new THREE.Raycaster();
  const archRe =
    options.archSurfaceNamePattern ??
    /Roof|Coping|Maceria|Pergola|Timberwork|Well|Stonework|Outcrop|Cobble/i;

  const archMeshes: THREE.Mesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh && archRe.test(obj.name)) {
      archMeshes.push(obj);
    }
  });

  const sharedUniforms: SharedCritterUniforms = {
    uSunDir: { value: new THREE.Vector3(-0.62, 0.31, -0.72).normalize() },
    uSunColor: { value: new THREE.Color("#ff9e58") },
    uSkyColor: { value: new THREE.Color("#8d8ec8") },
    uFogColor: { value: new THREE.Color("#d99a9e") },
    uSunIntensity: { value: 3.15 },
  };

  const tmpCol = new THREE.Color();

  // 1. Perched & Cobble-Pecking Birds
  const perchedSpecs = options.birdPerches ?? [];
  const perchedCount = perchedSpecs.length;
  const perchedGeo = createPerchedBirdGeometry();
  const perchedMats = createCritterMaterials(
    PERCHED_BIRD_PIVOTS,
    sharedUniforms,
    "perched",
    false
  );
  const perchedInst = new THREE.InstancedMesh(
    perchedGeo,
    perchedMats.material,
    Math.max(1, perchedCount)
  );
  perchedInst.count = perchedCount;
  perchedInst.customDepthMaterial = perchedMats.depthMaterial;
  perchedInst.castShadow = true;
  perchedInst.receiveShadow = true;
  perchedInst.frustumCulled = false;

  const pCoatArr = new Float32Array(Math.max(1, perchedCount) * 3);
  const pAccentArr = new Float32Array(Math.max(1, perchedCount) * 3);
  const pAnimAArr = new Float32Array(Math.max(1, perchedCount) * 4);
  const pAnimBArr = new Float32Array(Math.max(1, perchedCount) * 4);
  const pAnimAAttr = new THREE.InstancedBufferAttribute(pAnimAArr, 4);
  const pAnimBAttr = new THREE.InstancedBufferAttribute(pAnimBArr, 4);
  pAnimAAttr.setUsage(THREE.DynamicDrawUsage);
  pAnimBAttr.setUsage(THREE.DynamicDrawUsage);

  const perchedAgents = perchedSpecs.map((sp, i) => {
    const kind = sp.kind ?? "doveWhite";
    const pal = BIRD_SPECIES[kind];
    const sc = pal.scale[0] + rng() * (pal.scale[1] - pal.scale[0]);
    let px = sp.x;
    let py = sp.y;
    let pz = sp.z;
    if (sp.ground) {
      py = clearance.sample(px, pz).height + 0.048;
    } else {
      const s = snapToArchSurface(raycaster, archMeshes, px, pz, py, 0.38, 0.12);
      px = s.x;
      py = s.y;
      pz = s.z;
    }
    tmpCol.set(pal.coat);
    pCoatArr[i * 3 + 0] = tmpCol.r;
    pCoatArr[i * 3 + 1] = tmpCol.g;
    pCoatArr[i * 3 + 2] = tmpCol.b;
    tmpCol.set(pal.accent);
    pAccentArr[i * 3 + 0] = tmpCol.r;
    pAccentArr[i * 3 + 1] = tmpCol.g;
    pAccentArr[i * 3 + 2] = tmpCol.b;

    const baseYaw = Math.PI + (sp.yaw ?? 0);
    return {
      homeX: px,
      homeY: py,
      homeZ: pz,
      x: px,
      y: py,
      z: pz,
      groundY: py,
      yaw: baseYaw,
      baseYaw,
      scale: sc,
      isGroundWalker: Boolean(sp.ground),
      bounds: sp.groundBounds ?? [px - 0.6, px + 0.6, pz - 0.9, pz + 0.9],
      state: "look" as "look" | "peck" | "hop",
      timer: 0,
      stateDur: 1.2 + rng() * 2.4,
      peckCount: 3,
      headYaw: 0,
      targetHeadYaw: (rng() - 0.5) * 0.9,
      headRoll: 0,
      targetHeadRoll: (rng() - 0.5) * 0.35,
      hopStartX: px,
      hopStartZ: pz,
      hopEndX: px,
      hopEndZ: pz,
      hopStartY: py,
      hopEndY: py,
      hopTargetYaw: baseYaw,
      phase: rng() * 100.0,
    };
  });

  perchedGeo.setAttribute("aCoatColor", new THREE.InstancedBufferAttribute(pCoatArr, 3));
  perchedGeo.setAttribute("aAccentColor", new THREE.InstancedBufferAttribute(pAccentArr, 3));
  perchedGeo.setAttribute("aAnimA", pAnimAAttr);
  perchedGeo.setAttribute("aAnimB", pAnimBAttr);
  if (perchedCount > 0) group.add(perchedInst);

  // 2. Swept-Wing Wheeling Bird Flocks (Petite, Airy, Uncrowded)
  const defaultSoaring: SoaringFlockMemberSpec[] = [
    { cx: -4.5, cz: 1.5, baseY: 8.5, rx: 6.4, rz: 5.6, lobeFreqZ: 1, tilt: 0.4, speed: 0.28, dir: 1, s0: 0.0, offX: 0, offY: 0, offZ: 0, kind: "doveWhite" },
    { cx: -4.5, cz: 1.5, baseY: 8.5, rx: 6.8, rz: 5.9, lobeFreqZ: 1, tilt: 0.4, speed: 0.28, dir: 1, s0: -0.22, offX: 0.85, offY: 0.35, offZ: -0.6, kind: "doveCream" },
    { cx: -4.5, cz: 1.5, baseY: 8.5, rx: 6.1, rz: 5.3, lobeFreqZ: 1, tilt: 0.4, speed: 0.28, dir: 1, s0: -0.44, offX: -0.75, offY: -0.28, offZ: 0.55, kind: "doveWhite" },
    { cx: 1.2, cz: 1.4, baseY: 9.1, rx: 13.0, rz: 9.5, lobeFreqZ: 1, tilt: -0.48, speed: 0.21, dir: -1, s0: 3.4, offX: 0, offY: 0, offZ: 0, kind: "slateBlue" },
    { cx: 1.2, cz: 1.4, baseY: 9.1, rx: 13.6, rz: 10.0, lobeFreqZ: 1, tilt: -0.48, speed: 0.21, dir: -1, s0: 3.62, offX: 1.1, offY: 0.4, offZ: 0.75, kind: "chaffinch" },
  ];
  const soaringSpecs = options.soaringBirds ?? defaultSoaring;
  const flyingCount = soaringSpecs.length;
  const flyingGeo = createFlyingBirdGeometry();
  const flyingMats = createCritterMaterials(
    FLYING_BIRD_PIVOTS,
    sharedUniforms,
    "flying",
    true
  );
  const flyingInst = new THREE.InstancedMesh(
    flyingGeo,
    flyingMats.material,
    Math.max(1, flyingCount)
  );
  flyingInst.count = flyingCount;
  flyingInst.customDepthMaterial = flyingMats.depthMaterial;
  flyingInst.castShadow = true;
  flyingInst.frustumCulled = false;

  const fCoatArr = new Float32Array(Math.max(1, flyingCount) * 3);
  const fAccentArr = new Float32Array(Math.max(1, flyingCount) * 3);
  const fAnimAArr = new Float32Array(Math.max(1, flyingCount) * 4);
  const fAnimBArr = new Float32Array(Math.max(1, flyingCount) * 4);
  const fAnimAAttr = new THREE.InstancedBufferAttribute(fAnimAArr, 4);
  const fAnimBAttr = new THREE.InstancedBufferAttribute(fAnimBArr, 4);
  fAnimAAttr.setUsage(THREE.DynamicDrawUsage);
  fAnimBAttr.setUsage(THREE.DynamicDrawUsage);

  const flyingAgents = soaringSpecs.map((sp, i) => {
    const pal = BIRD_SPECIES[sp.kind ?? "doveWhite"];
    tmpCol.set(pal.coat);
    fCoatArr[i * 3 + 0] = tmpCol.r;
    fCoatArr[i * 3 + 1] = tmpCol.g;
    fCoatArr[i * 3 + 2] = tmpCol.b;
    tmpCol.set(pal.accent);
    fAccentArr[i * 3 + 0] = tmpCol.r;
    fAccentArr[i * 3 + 1] = tmpCol.g;
    fAccentArr[i * 3 + 2] = tmpCol.b;

    const burstDur = 0.88 + rng() * 0.14;
    const glideDur = 2.05 + rng() * 0.45;
    return {
      centerX: sp.cx,
      centerZ: sp.cz,
      baseY: sp.baseY,
      rx: sp.rx,
      rz: sp.rz,
      lobeFreqZ: sp.lobeFreqZ ?? 1,
      orbitTilt: sp.tilt ?? 0.45,
      speedRad: sp.speed ?? 0.3,
      direction: sp.dir ?? 1,
      s: sp.s0 ?? rng() * Math.PI * 2,
      flockOffsetX: sp.offX ?? 0,
      flockOffsetY: sp.offY ?? 0,
      flockOffsetZ: sp.offZ ?? 0,
      scale: 0.62 + rng() * 0.12,
      flapCycleDur: burstDur + glideDur,
      flapBurstDur: burstDur,
      flapTimer: rng() * (burstDur + glideDur),
      phase: rng() * 100.0,
    };
  });

  flyingGeo.setAttribute("aCoatColor", new THREE.InstancedBufferAttribute(fCoatArr, 3));
  flyingGeo.setAttribute("aAccentColor", new THREE.InstancedBufferAttribute(fAccentArr, 3));
  flyingGeo.setAttribute("aAnimA", fAnimAAttr);
  flyingGeo.setAttribute("aAnimB", fAnimBAttr);
  if (flyingCount > 0) group.add(flyingInst);

  // 3. Plump Meadow & Path-Verge Cottontail Rabbits with 2D NavGrid A* & Peer Separation
  const rabbitNav = buildRabbitNavGrid(scene, raycaster, clearance, options, rng);

  const rabbitSeeds: [number, number, number][] = [];
  if (options.rabbitSeeds && options.rabbitSeeds.length > 0) {
    for (const [rx, rz, ci] of options.rabbitSeeds) {
      rabbitSeeds.push([rx, rz, ci ?? rabbitSeeds.length]);
    }
  } else {
    const targetRabbits = options.rabbitCount ?? 10;
    for (const spot of rabbitNav.forageSpots) {
      if (rabbitSeeds.length >= targetRabbits) break;
      let clear = true;
      for (const [ex, ez] of rabbitSeeds) {
        if (Math.hypot(spot.x - ex, spot.z - ez) < 1.65) {
          clear = false;
          break;
        }
      }
      if (clear) {
        rabbitSeeds.push([spot.x, spot.z, rabbitSeeds.length]);
      }
    }
  }

  const rabbitCount = rabbitSeeds.length;
  const rabbitGeo = createRabbitGeometry();
  const rabbitMats = createCritterMaterials(
    RABBIT_PIVOTS,
    sharedUniforms,
    "rabbit",
    false
  );
  const rabbitInst = new THREE.InstancedMesh(
    rabbitGeo,
    rabbitMats.material,
    Math.max(1, rabbitCount)
  );
  rabbitInst.count = rabbitCount;
  rabbitInst.customDepthMaterial = rabbitMats.depthMaterial;
  rabbitInst.castShadow = true;
  rabbitInst.receiveShadow = true;
  rabbitInst.frustumCulled = false;

  const rCoatArr = new Float32Array(Math.max(1, rabbitCount) * 3);
  const rAccentArr = new Float32Array(Math.max(1, rabbitCount) * 3);
  const rAnimAArr = new Float32Array(Math.max(1, rabbitCount) * 4);
  const rAnimBArr = new Float32Array(Math.max(1, rabbitCount) * 4);
  const rAnimAAttr = new THREE.InstancedBufferAttribute(rAnimAArr, 4);
  const rAnimBAttr = new THREE.InstancedBufferAttribute(rAnimBArr, 4);
  rAnimAAttr.setUsage(THREE.DynamicDrawUsage);
  rAnimBAttr.setUsage(THREE.DynamicDrawUsage);

  const rabbitAgents = rabbitSeeds.map(([rx0, rz0, coatIdx], i) => {
    let rx = rx0;
    let rz = rz0;
    if (!rabbitNav.isWalkableWorld(rx, rz) && rabbitNav.forageSpots.length > 0) {
      const fallback = rabbitNav.forageSpots[i % rabbitNav.forageSpots.length];
      rx = fallback.x;
      rz = fallback.z;
    }
    const ry = rabbitNav.sampleGroundY(rx, rz);
    tmpCol.set(RABBIT_COATS[coatIdx % RABBIT_COATS.length]);
    tmpCol.offsetHSL((rng() - 0.5) * 0.018, 0, (rng() - 0.5) * 0.03);
    rCoatArr[i * 3 + 0] = tmpCol.r;
    rCoatArr[i * 3 + 1] = tmpCol.g;
    rCoatArr[i * 3 + 2] = tmpCol.b;
    rAccentArr[i * 3 + 0] = tmpCol.r;
    rAccentArr[i * 3 + 1] = tmpCol.g;
    rAccentArr[i * 3 + 2] = tmpCol.b;

    const initYaw = rng() * Math.PI * 2;
    const startHop = i % 2 === 0;
    const startLookout = i % 4 === 1;
    const initDur = 1.1 + rng() * 1.6;
    return {
      x: rx,
      y: ry,
      z: rz,
      yaw: initYaw,
      scale: 1.04 + rng() * 0.22,
      state: (startHop ? "hop" : startLookout ? "lookout" : "graze") as
        | "graze"
        | "lookout"
        | "hop",
      lookoutBlend: startLookout ? 1.0 : 0.0,
      timer: rng() * initDur * 0.7,
      stateDur: initDur,
      waypoints: [] as RabbitWaypoint[],
      wpIdx: 0,
      goalX: rx,
      goalZ: rz,
      hopsSincePause: 0,
      hopsBeforePause: 4 + Math.floor(rng() * 4),
      hopProgress: startHop ? 1.0 : 0,
      hopDur: 0.52,
      interHopPause: 0,
      hopStartX: rx,
      hopStartZ: rz,
      hopEndX: rx,
      hopEndZ: rz,
      targetYaw: initYaw,
      headYaw: 0,
      targetHeadYaw: (rng() - 0.5) * 0.5,
      earTwitchTimer: 0.4 + rng() * 1.4,
      earTwitchVal: 0,
      nibbleSubPhase: rng() * 20.0,
      phase: rng() * 100.0,
    };
  });

  /**
   * Plans a real multi-meter (3.6m..11.5m) A* foraging route for `rabbitAgents[agentIdx]`
   * across the glade (crossing cobblestones, routing around walls/boulders, or passing
   * through open courtyard archways!) while keeping >= 1.30m goal separation from all peers.
   */
  const planNewRabbitJourney = (agentIdx: number): boolean => {
    const r = rabbitAgents[agentIdx];
    const spots = rabbitNav.forageSpots;
    if (spots.length === 0) return false;

    const avoidPts: RabbitWaypoint[] = [];
    for (let j = 0; j < rabbitCount; j++) {
      if (j === agentIdx) continue;
      avoidPts.push({ x: rabbitAgents[j].x, z: rabbitAgents[j].z });
    }

    let chosenGoal: RabbitWaypoint | null = null;
    const startOff = Math.floor(rng() * spots.length);
    for (let pass = 0; pass < 2 && !chosenGoal; pass++) {
      const minD = pass === 0 ? 3.6 : 2.0;
      const maxD = pass === 0 ? 11.5 : 16.0;
      for (let k = 0; k < spots.length; k++) {
        const cand = spots[(startOff + k) % spots.length];
        const dSelf = Math.hypot(cand.x - r.x, cand.z - r.z);
        if (dSelf < minD || dSelf > maxD) continue;

        let peerConflict = false;
        for (let j = 0; j < rabbitCount; j++) {
          if (j === agentIdx) continue;
          const other = rabbitAgents[j];
          if (
            Math.hypot(cand.x - other.x, cand.z - other.z) < 1.3 ||
            Math.hypot(cand.x - other.goalX, cand.z - other.goalZ) < 1.3
          ) {
            peerConflict = true;
            break;
          }
        }
        if (!peerConflict) {
          chosenGoal = cand;
          break;
        }
      }
    }

    if (!chosenGoal) {
      chosenGoal = spots[startOff % spots.length];
    }

    const path = rabbitNav.findPath(
      r.x,
      r.z,
      chosenGoal.x,
      chosenGoal.z,
      avoidPts
    );
    if (path.length === 0) return false;

    r.waypoints = path;
    r.wpIdx = 0;
    r.goalX = path[path.length - 1].x;
    r.goalZ = path[path.length - 1].z;
    r.hopsSincePause = 0;
    r.hopsBeforePause = 4 + Math.floor(rng() * 5);
    return true;
  };

  for (let i = 0; i < rabbitCount; i++) {
    if (rabbitAgents[i].state === "hop") {
      planNewRabbitJourney(i);
    }
  }

  rabbitGeo.setAttribute("aCoatColor", new THREE.InstancedBufferAttribute(rCoatArr, 3));
  rabbitGeo.setAttribute("aAccentColor", new THREE.InstancedBufferAttribute(rAccentArr, 3));
  rabbitGeo.setAttribute("aAnimA", rAnimAAttr);
  rabbitGeo.setAttribute("aAnimB", rAnimBAttr);
  if (rabbitCount > 0) group.add(rabbitInst);

  // 4. Bushy-Tailed Red Squirrels (Wall/Beam/Outcrop Routes + Tree-Trunk Foragers)
  interface Waypoint {
    x: number;
    y: number;
    z: number;
    nx: number;
    ny: number;
    nz: number;
  }

  const allSquirrelRoutes: { waypoints: Waypoint[]; isLoop: boolean }[] = [];
  for (const sr of options.squirrelRoutes ?? []) {
    const wps: Waypoint[] = sr.points.map(([px, py, pz]) => {
      const hit = snapToArchSurface(raycaster, archMeshes, px, pz, py, 0.45, 0.14);
      if (sr.fallbackToTerrain) {
        const ty = clearance.sample(px, pz).height;
        const useArch = Math.abs(hit.y - py) < 0.42 && hit.y > ty + 0.04;
        return {
          x: useArch ? hit.x : px,
          y: useArch ? hit.y : ty,
          z: useArch ? hit.z : pz,
          nx: 0,
          ny: 1,
          nz: 0,
        };
      }
      return { x: hit.x, y: hit.y, z: hit.z, nx: 0, ny: 1, nz: 0 };
    });
    if (wps.length >= 2) {
      allSquirrelRoutes.push({ waypoints: wps, isLoop: Boolean(sr.isLoop) });
    }
  }

  for (const tf of options.treeForagers ?? []) {
    const baseY = clearance.sample(tf.x, tf.z).height;
    const face = tf.faceAngle ?? 0;
    const nx = Math.cos(face);
    const nz = Math.sin(face);
    const sideX = -nz;
    const sideZ = nx;
    const barkR = (tf.trunkRadius ?? 0.34) * 0.96;
    const topH = tf.climbHeight ?? 2.1;
    const g1x = tf.x + nx * 1.65 + sideX * 0.75;
    const g1z = tf.z + nz * 1.65 + sideZ * 0.75;
    const g2x = tf.x + nx * 0.85 + sideX * 0.25;
    const g2z = tf.z + nz * 0.85 + sideZ * 0.25;
    const g3x = tf.x + nx * 1.45 - sideX * 0.85;
    const g3z = tf.z + nz * 1.45 - sideZ * 0.85;

    allSquirrelRoutes.push({
      isLoop: true,
      waypoints: [
        { x: g1x, y: clearance.sample(g1x, g1z).height, z: g1z, nx: 0, ny: 1, nz: 0 },
        { x: g2x, y: clearance.sample(g2x, g2z).height, z: g2z, nx: 0, ny: 1, nz: 0 },
        { x: tf.x + nx * (barkR + 0.06), y: baseY + 0.22, z: tf.z + nz * (barkR + 0.06), nx: nx * 0.85, ny: 0.52, nz: nz * 0.85 },
        { x: tf.x + nx * barkR, y: baseY + topH * 0.55, z: tf.z + nz * barkR, nx, ny: 0.08, nz },
        { x: tf.x + nx * (barkR * 0.88), y: baseY + topH, z: tf.z + nz * (barkR * 0.88), nx, ny: 0.12, nz },
        { x: tf.x + (nx * 0.85 - sideX * 0.45) * barkR, y: baseY + 0.35, z: tf.z + (nz * 0.85 - sideZ * 0.45) * barkR, nx: nx * 0.75, ny: 0.6, nz: nz * 0.75 },
        { x: g3x, y: clearance.sample(g3x, g3z).height, z: g3z, nx: 0, ny: 1, nz: 0 },
      ],
    });
  }

  const squirrelCount = allSquirrelRoutes.length;
  const squirrelGeo = createSquirrelGeometry();
  const squirrelMats = createCritterMaterials(
    SQUIRREL_PIVOTS,
    sharedUniforms,
    "squirrel",
    false
  );
  const squirrelInst = new THREE.InstancedMesh(
    squirrelGeo,
    squirrelMats.material,
    Math.max(1, squirrelCount)
  );
  squirrelInst.count = squirrelCount;
  squirrelInst.customDepthMaterial = squirrelMats.depthMaterial;
  squirrelInst.castShadow = true;
  squirrelInst.receiveShadow = true;
  squirrelInst.frustumCulled = false;

  const sCoatArr = new Float32Array(Math.max(1, squirrelCount) * 3);
  const sAccentArr = new Float32Array(Math.max(1, squirrelCount) * 3);
  const sAnimAArr = new Float32Array(Math.max(1, squirrelCount) * 4);
  const sAnimBArr = new Float32Array(Math.max(1, squirrelCount) * 4);
  const sAnimAAttr = new THREE.InstancedBufferAttribute(sAnimAArr, 4);
  const sAnimBAttr = new THREE.InstancedBufferAttribute(sAnimBArr, 4);
  sAnimAAttr.setUsage(THREE.DynamicDrawUsage);
  sAnimBAttr.setUsage(THREE.DynamicDrawUsage);

  const squirrelAgents = allSquirrelRoutes.map((rt, i) => {
    tmpCol.set(SQUIRREL_COATS[i % SQUIRREL_COATS.length]);
    sCoatArr[i * 3 + 0] = tmpCol.r;
    sCoatArr[i * 3 + 1] = tmpCol.g;
    sCoatArr[i * 3 + 2] = tmpCol.b;
    tmpCol.offsetHSL(-0.01, 0.05, -0.05);
    sAccentArr[i * 3 + 0] = tmpCol.r;
    sAccentArr[i * 3 + 1] = tmpCol.g;
    sAccentArr[i * 3 + 2] = tmpCol.b;

    const startFreeze = rng() > 0.35;
    return {
      waypoints: rt.waypoints,
      segIdx: Math.floor(rng() * Math.max(1, rt.waypoints.length - 1)),
      segT: rng(),
      dir: (rng() > 0.5 ? 1 : -1) as 1 | -1,
      isLoop: rt.isLoop,
      scale: 0.92 + rng() * 0.16,
      state: (startFreeze ? "freeze" : "scurry") as "scurry" | "freeze",
      timer: 0,
      stateDur: startFreeze ? 2.4 + rng() * 2.2 : 0.9 + rng() * 0.6,
      headYaw: 0,
      targetHeadYaw: 0,
      headSnapTimer: 0.75 + rng() * 1.1,
      tailPitch: startFreeze ? 0.06 : -0.24,
      tailBurstPhase: rng() * 10.0,
      phase: rng() * 100.0,
    };
  });

  squirrelGeo.setAttribute("aCoatColor", new THREE.InstancedBufferAttribute(sCoatArr, 3));
  squirrelGeo.setAttribute("aAccentColor", new THREE.InstancedBufferAttribute(sAccentArr, 3));
  squirrelGeo.setAttribute("aAnimA", sAnimAAttr);
  squirrelGeo.setAttribute("aAnimB", sAnimBAttr);
  if (squirrelCount > 0) group.add(squirrelInst);

  // 5. Soft Ground-Contact Shadow Discs (+2cm)
  const groundBirdCount = perchedAgents.filter((a) => a.isGroundWalker).length;
  const totalShadowDiscs = rabbitCount + groundBirdCount + squirrelCount;
  const shadowDiscGeo = new THREE.PlaneGeometry(1.0, 1.0);
  shadowDiscGeo.rotateX(-Math.PI * 0.5);
  const shadowDiscMat = createContactShadowMaterial();
  const shadowDiscInst = new THREE.InstancedMesh(
    shadowDiscGeo,
    shadowDiscMat,
    Math.max(1, totalShadowDiscs)
  );
  shadowDiscInst.count = totalShadowDiscs;
  shadowDiscInst.frustumCulled = false;
  shadowDiscInst.renderOrder = 1;
  const shadowStrengthArr = new Float32Array(Math.max(1, totalShadowDiscs));
  const shadowStrengthAttr = new THREE.InstancedBufferAttribute(shadowStrengthArr, 1);
  shadowStrengthAttr.setUsage(THREE.DynamicDrawUsage);
  shadowDiscGeo.setAttribute("aShadowStrength", shadowStrengthAttr);
  if (totalShadowDiscs > 0) group.add(shadowDiscInst);

  // 6. Sunlit Translucent 4-Wing Butterflies
  const targetButterflies = options.butterflyCount ?? 24;
  const bfSpots: [number, number, number, number][] = [];
  for (const [px, py, pz, sc] of options.planterSpots ?? []) {
    bfSpots.push([px + 0.04, py + 0.34, pz - 0.14, (sc ?? 0.4) + 0.16]);
  }
  if (options.pergolaBox) {
    const pMin = options.pergolaBox.min;
    const pMax = options.pergolaBox.max;
    bfSpots.push([pMin[0] + 0.2, pMax[1] - 0.55, pMin[2] - 0.1, 0.65]);
    bfSpots.push([(pMin[0] + pMax[0]) * 0.5, pMax[1] - 0.45, pMin[2] - 0.15, 0.72]);
    bfSpots.push([pMax[0] - 0.2, pMax[1] - 0.55, pMin[2] - 0.1, 0.65]);
  }
  for (const [bx, by, bz, br] of options.butterflyHotspots ?? []) {
    bfSpots.push([bx, by, bz, br ?? 0.75]);
  }
  for (let attempt = 0; attempt < 250 && bfSpots.length < targetButterflies; attempt++) {
    const ang = rng() * Math.PI * 2;
    const dist = 4.5 + rng() * 11.5;
    const bx = Math.cos(ang) * dist;
    const bz = -3.0 + Math.sin(ang) * dist;
    if (clearance.isInsideSolidFootprint(bx, bz, 0.75)) continue;
    if (clearance.distToPath(bx, bz) < 0.9) continue;
    bfSpots.push([bx, clearance.sample(bx, bz).height + 0.48 + rng() * 0.68, bz, 0.85]);
  }

  const butterflyCount = bfSpots.length;
  const butterflyGeo = createButterflyGeometry();
  const butterflyMat = createButterflyMaterial(sharedUniforms);
  const butterflyInst = new THREE.InstancedMesh(
    butterflyGeo,
    butterflyMat,
    Math.max(1, butterflyCount)
  );
  butterflyInst.count = butterflyCount;
  butterflyInst.frustumCulled = false;

  const bColorArr = new Float32Array(Math.max(1, butterflyCount) * 3);
  const bFlapArr = new Float32Array(Math.max(1, butterflyCount));
  const bFlapAttr = new THREE.InstancedBufferAttribute(bFlapArr, 1);
  bFlapAttr.setUsage(THREE.DynamicDrawUsage);

  const butterflyAgents = bfSpots.map(([bx, by, bz, roam], i) => {
    tmpCol.set(BUTTERFLY_PALETTE[i % BUTTERFLY_PALETTE.length]);
    bColorArr[i * 3 + 0] = tmpCol.r;
    bColorArr[i * 3 + 1] = tmpCol.g;
    bColorArr[i * 3 + 2] = tmpCol.b;
    const initPhase = rng() * 100.0;
    return {
      anchorX: bx,
      anchorY: by,
      anchorZ: bz,
      roamRx: roam * (0.72 + rng() * 0.38),
      roamRy: 0.12 + rng() * 0.15,
      roamRz: roam * (0.72 + rng() * 0.38),
      freqX: 0.24 + rng() * 0.18,
      freqY: 0.42 + rng() * 0.26,
      freqZ: 0.26 + rng() * 0.2,
      flapHz: 3.6 + rng() * 1.5,
      glidePhaseOffset: rng() * 10.0,
      yaw: initPhase,
      scale: 0.82 + rng() * 0.28,
      phase: initPhase,
    };
  });

  butterflyGeo.setAttribute(
    "aButterflyColor",
    new THREE.InstancedBufferAttribute(bColorArr, 3)
  );
  butterflyGeo.setAttribute("aWingFlapAngle", bFlapAttr);
  if (butterflyCount > 0) group.add(butterflyInst);

  scene.add(group);

  // Simulation Loop
  const dummy = new THREE.Object3D();
  const vecP0 = new THREE.Vector3();
  const vecP1 = new THREE.Vector3();
  const vecP2 = new THREE.Vector3();
  const vecFwd = new THREE.Vector3();
  const vecUp = new THREE.Vector3();
  const vecRight = new THREE.Vector3();
  const tmpAxisX = new THREE.Vector3(1, 0, 0);
  const matBasis = new THREE.Matrix4();
  const quatBasis = new THREE.Quaternion();
  const quatPitch = new THREE.Quaternion();

  const evalFlightPos = (
    b: (typeof flyingAgents)[number],
    sParam: number,
    glideBob: number,
    out: THREE.Vector3
  ) => {
    let wx = b.centerX + Math.cos(sParam) * b.rx + b.flockOffsetX;
    let wz =
      b.centerZ +
      (b.lobeFreqZ === 2
        ? Math.sin(sParam * 2.0) * (b.rz * 0.62)
        : Math.sin(sParam) * b.rz) +
      b.flockOffsetZ;
    const wy =
      b.baseY +
      Math.sin(sParam + b.phase * 0.08) * b.orbitTilt +
      Math.cos(sParam * 2.0) * 0.22 +
      b.flockOffsetY +
      glideBob;

    const avoid = options.towerAvoidCircle;
    if (avoid) {
      const d = Math.hypot(wx - avoid.x, wz - avoid.z);
      if (d < avoid.radius && wy < avoid.maxY) {
        const push = avoid.radius / Math.max(0.5, d);
        wx = avoid.x + (wx - avoid.x) * push;
        wz = avoid.z + (wz - avoid.z) * push;
      }
    }
    out.set(wx, wy, wz);
  };

  const evalButterflyPos = (
    bf: (typeof butterflyAgents)[number],
    t: number,
    nightRest: number,
    out: THREE.Vector3
  ) => {
    const roamScale = 0.08 + 0.92 * nightRest;
    const p = bf.phase;
    const dx =
      (Math.sin(t * bf.freqX + p) * 0.84 +
        Math.sin(t * bf.freqX * 1.93 + p * 1.7) * 0.16) *
      bf.roamRx *
      roamScale;
    const dz =
      (Math.cos(t * bf.freqZ + p * 0.8) * 0.84 +
        Math.sin(t * bf.freqZ * 1.79 - p * 1.3) * 0.16) *
      bf.roamRz *
      roamScale;
    const dy =
      Math.sin(t * bf.freqY + p * 1.4) * bf.roamRy * roamScale -
      (1.0 - nightRest) * 0.24;
    out.set(bf.anchorX + dx, bf.anchorY + dy, bf.anchorZ + dz);
  };

  const stepSimulation = (dt: number, simTime: number, timeOfDay: number) => {
    let shadowIdx = 0;

    for (let i = 0; i < perchedCount; i++) {
      const a = perchedAgents[i];
      if (dt > 0) {
        a.timer += dt;
        if (a.state === "look") {
          if (rng() < dt * 1.4) {
            a.targetHeadYaw = (rng() - 0.5) * 1.15;
            a.targetHeadRoll = (rng() - 0.5) * 0.42;
          }
          if (a.timer >= a.stateDur) {
            a.timer = 0;
            const rc = rng();
            if (rc < (a.isGroundWalker ? 0.62 : 0.44)) {
              a.state = "peck";
              a.peckCount = 2 + Math.floor(rng() * 3);
              a.stateDur = a.peckCount * 0.28;
              a.targetHeadYaw *= 0.35;
              a.targetHeadRoll = 0;
            } else if (rc < 0.78) {
              a.state = "hop";
              a.stateDur = 0.36;
              a.hopStartX = a.x;
              a.hopStartZ = a.z;
              a.hopStartY = a.groundY;
              if (a.isGroundWalker) {
                const ang = rng() * Math.PI * 2;
                const step = 0.08 + rng() * 0.12;
                const nx = THREE.MathUtils.clamp(
                  a.x + Math.cos(ang) * step,
                  a.bounds[0],
                  a.bounds[1]
                );
                const nz = THREE.MathUtils.clamp(
                  a.z + Math.sin(ang) * step,
                  a.bounds[2],
                  a.bounds[3]
                );
                a.hopEndX = nx;
                a.hopEndZ = nz;
                a.hopEndY = clearance.sample(nx, nz).height + 0.048;
                a.hopTargetYaw = Math.atan2(nx - a.x, nz - a.z);
              } else {
                a.hopEndX = a.homeX;
                a.hopEndZ = a.homeZ;
                a.hopEndY = a.homeY;
                a.hopTargetYaw = a.baseYaw + (rng() - 0.5) * 0.75;
              }
            } else {
              a.stateDur = 1.5 + rng() * 2.6;
            }
          }
        } else if (a.state === "peck") {
          if (a.timer >= a.stateDur) {
            a.timer = 0;
            a.state = "look";
            a.stateDur = 1.3 + rng() * 2.5;
          }
        } else {
          const u = Math.min(1, a.timer / a.stateDur);
          a.x = THREE.MathUtils.lerp(a.hopStartX, a.hopEndX, u);
          a.z = THREE.MathUtils.lerp(a.hopStartZ, a.hopEndZ, u);
          a.groundY = THREE.MathUtils.lerp(a.hopStartY, a.hopEndY, u);
          a.y = a.groundY + Math.sin(u * Math.PI) * 0.042;
          a.yaw += wrapAngleDiff(a.yaw, a.hopTargetYaw) * Math.min(1, dt * 12);
          if (a.timer >= a.stateDur) {
            a.x = a.hopEndX;
            a.z = a.hopEndZ;
            a.groundY = a.hopEndY;
            a.y = a.hopEndY;
            a.timer = 0;
            a.state = "look";
            a.stateDur = 1.4 + rng() * 2.6;
          }
        }
        const k = Math.min(1, dt * 10);
        a.headYaw += (a.targetHeadYaw - a.headYaw) * k;
        a.headRoll += (a.targetHeadRoll - a.headRoll) * k;
      }

      let peckPitch = 0;
      let bodyPitch = 0;
      let wingFlutter = 0;
      if (a.state === "peck") {
        const w = Math.pow(
          Math.max(0, Math.sin((a.timer / a.stateDur) * a.peckCount * Math.PI)),
          1.5
        );
        peckPitch = w * 0.68;
        bodyPitch = w * 0.34;
      } else if (a.state === "hop") {
        wingFlutter = 0.35 + Math.abs(Math.sin(simTime * 48.0 + a.phase)) * 0.62;
      }

      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(bodyPitch, a.yaw, 0, "YXZ");
      dummy.scale.setScalar(a.scale);
      dummy.updateMatrix();
      perchedInst.setMatrixAt(i, dummy.matrix);

      if (a.isGroundWalker && shadowIdx < totalShadowDiscs) {
        const hopAir = Math.max(0, a.y - a.groundY);
        dummy.position.set(a.x, a.groundY + 0.016, a.z);
        dummy.rotation.set(0, a.yaw, 0);
        dummy.scale.set(0.17 * a.scale, 1, 0.21 * a.scale);
        dummy.updateMatrix();
        shadowDiscInst.setMatrixAt(shadowIdx, dummy.matrix);
        shadowStrengthArr[shadowIdx] = 0.42 * Math.max(0.35, 1.0 - hopAir * 8.0);
        shadowIdx++;
      }

      pAnimAArr[i * 4 + 0] = peckPitch;
      pAnimAArr[i * 4 + 1] = a.headYaw;
      pAnimAArr[i * 4 + 2] = a.headRoll;
      pAnimAArr[i * 4 + 3] = wingFlutter;
      pAnimBArr[i * 4 + 2] = Math.sin(simTime * 3.1 + a.phase) * 0.024;
    }

    for (let i = 0; i < flyingCount; i++) {
      const b = flyingAgents[i];
      if (dt > 0) b.flapTimer = (b.flapTimer + dt) % b.flapCycleDur;
      const inBurst = b.flapTimer < b.flapBurstDur;
      if (dt > 0) b.s += dt * b.speedRad * b.direction * (inBurst ? 1.09 : 0.96);

      const wingAngle = inBurst
        ? Math.sin((b.flapTimer / b.flapBurstDur) * 8.0 * Math.PI) * 0.68
        : 0.1 + Math.sin(simTime * 2.2 + b.phase) * 0.032;
      const glideBob = inBurst
        ? Math.sin((b.flapTimer / b.flapBurstDur) * Math.PI) * 0.085
        : -0.05;

      const ds = 0.035 * b.direction;
      evalFlightPos(b, b.s - ds, glideBob, vecP0);
      evalFlightPos(b, b.s, glideBob, vecP1);
      evalFlightPos(b, b.s + ds, glideBob, vecP2);

      vecFwd.subVectors(vecP2, vecP0).normalize();
      const yaw = Math.atan2(vecFwd.x, vecFwd.z);
      const pitch = -Math.asin(THREE.MathUtils.clamp(vecFwd.y, -0.55, 0.55));

      const v1x = vecP1.x - vecP0.x;
      const v1z = vecP1.z - vecP0.z;
      const v2x = vecP2.x - vecP1.x;
      const v2z = vecP2.z - vecP1.z;
      const crossTurn =
        (v1x * v2z - v1z * v2x) /
        (Math.max(1e-4, Math.hypot(v1x, v1z)) *
          Math.max(1e-4, Math.hypot(v2x, v2z)));
      const bankRoll = THREE.MathUtils.clamp(crossTurn * 14.0, -0.58, 0.58);

      dummy.position.copy(vecP1);
      dummy.rotation.set(pitch, yaw, bankRoll, "YXZ");
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      flyingInst.setMatrixAt(i, dummy.matrix);

      fAnimAArr[i * 4 + 1] = bankRoll * 0.22;
      fAnimAArr[i * 4 + 3] = wingAngle;
      fAnimBArr[i * 4 + 0] = inBurst ? -wingAngle * 0.14 : 0.04;
      fAnimBArr[i * 4 + 1] = bankRoll * 0.18;
    }

    const HOP_COIL_END = 0.13;
    const HOP_LAND_START = 0.9;
    const HOP_AIR_SPAN = HOP_LAND_START - HOP_COIL_END;
    const INTER_HOP_PAUSE_DUR = 0.11;

    for (let i = 0; i < rabbitCount; i++) {
      const r = rabbitAgents[i];
      if (dt > 0) {
        r.earTwitchTimer -= dt;
        if (r.earTwitchTimer <= 0) {
          r.earTwitchTimer = 0.45 + rng() * 1.9;
          r.earTwitchVal = (rng() > 0.5 ? 1 : -1) * (0.28 + rng() * 0.34);
        } else {
          r.earTwitchVal *= Math.max(0, 1 - dt * 11.0);
        }

        if (r.state === "graze" || r.state === "lookout") {
          r.timer += dt;
          const targetBlend = r.state === "lookout" ? 1.0 : 0.0;
          r.lookoutBlend += (targetBlend - r.lookoutBlend) * Math.min(1, dt * 6.5);
          if (rng() < dt * (r.state === "lookout" ? 1.6 : 0.9)) {
            r.targetHeadYaw = (rng() - 0.5) * (r.state === "lookout" ? 0.92 : 0.58);
          }
          r.headYaw += (r.targetHeadYaw - r.headYaw) * Math.min(1, dt * 7.5);
          if (r.timer >= r.stateDur) {
            r.timer = 0;
            const hasRemainingRoute = r.wpIdx < r.waypoints.length;
            if (!hasRemainingRoute && r.state === "graze" && rng() < 0.34) {
              r.state = "lookout";
              r.stateDur = 1.15 + rng() * 1.35;
            } else {
              const ready = hasRemainingRoute || planNewRabbitJourney(i);
              if (ready) {
                r.state = "hop";
                r.hopsSincePause = 0;
                r.hopsBeforePause = 4 + Math.floor(rng() * 5);
                r.hopProgress = 1.0;
                r.interHopPause = 0;
              } else {
                r.state = "lookout";
                r.stateDur = 1.0 + rng() * 1.2;
              }
            }
          }
        }

        if (r.state === "hop") {
          r.lookoutBlend *= Math.max(0, 1 - dt * 12.0);
          if (r.interHopPause > 0) {
            r.interHopPause = Math.max(0, r.interHopPause - dt);
          } else {
            if (r.hopProgress >= 1.0) {
              while (r.wpIdx < r.waypoints.length) {
                const wp = r.waypoints[r.wpIdx];
                if (Math.hypot(wp.x - r.x, wp.z - r.z) < 0.36) {
                  r.wpIdx++;
                } else {
                  break;
                }
              }

              if (r.wpIdx >= r.waypoints.length) {
                r.state = rng() < 0.42 ? "lookout" : "graze";
                r.timer = 0;
                r.stateDur =
                  r.state === "lookout" ? 1.25 + rng() * 1.45 : 1.5 + rng() * 2.1;
              } else if (r.hopsSincePause >= r.hopsBeforePause) {
                r.state = rng() < 0.65 ? "lookout" : "graze";
                r.timer = 0;
                r.stateDur = 0.75 + rng() * 0.95;
              } else {
                const wp = r.waypoints[r.wpIdx];
                const dxWp = wp.x - r.x;
                const dzWp = wp.z - r.z;
                const distWp = Math.hypot(dxWp, dzWp);
                const baseHeading = Math.atan2(dxWp, dzWp);
                const desiredLen = Math.min(distWp, 0.54 + rng() * 0.22);

                const steerOffsets = [
                  0.0,
                  0.28,
                  -0.28,
                  0.58,
                  -0.58,
                  0.92,
                  -0.92,
                  1.28,
                  -1.28,
                ];
                let foundBound = false;
                let chosenX = r.x;
                let chosenZ = r.z;

                for (let sIdx = 0; sIdx < steerOffsets.length; sIdx++) {
                  const ang =
                    baseHeading +
                    steerOffsets[sIdx] +
                    (sIdx === 0 ? (rng() - 0.5) * 0.16 : 0.0);
                  const tryLen =
                    sIdx < 5 ? Math.max(0.32, desiredLen) : 0.42;
                  const cx = r.x + Math.sin(ang) * tryLen;
                  const cz = r.z + Math.cos(ang) * tryLen;
                  const midX = (r.x + cx) * 0.5;
                  const midZ = (r.z + cz) * 0.5;

                  if (
                    !rabbitNav.isWalkableWorld(cx, cz) ||
                    !rabbitNav.isWalkableWorld(midX, midZ)
                  ) {
                    continue;
                  }

                  // Enforce >= 0.74m separation from every other rabbit's current & landing spot!
                  let clearOfPeers = true;
                  for (let j = 0; j < rabbitCount; j++) {
                    if (j === i) continue;
                    const peer = rabbitAgents[j];
                    if (
                      Math.hypot(cx - peer.x, cz - peer.z) < 0.74 ||
                      Math.hypot(cx - peer.hopEndX, cz - peer.hopEndZ) < 0.74
                    ) {
                      clearOfPeers = false;
                      break;
                    }
                  }

                  if (
                    clearOfPeers &&
                    Math.hypot(cx - r.x, cz - r.z) >= 0.26
                  ) {
                    chosenX = cx;
                    chosenZ = cz;
                    foundBound = true;
                    break;
                  }
                }

                if (foundBound) {
                  r.hopsSincePause++;
                  r.hopProgress = 0;
                  r.hopDur = 0.48 + rng() * 0.08;
                  r.hopStartX = r.x;
                  r.hopStartZ = r.z;
                  r.hopEndX = chosenX;
                  r.hopEndZ = chosenZ;
                  r.targetYaw = Math.atan2(
                    chosenX - r.hopStartX,
                    chosenZ - r.hopStartZ
                  );
                } else {
                  // HARD INVARIANT: NEVER hop in place (0.0m)! Replan A* route or wait politely in lookout!
                  planNewRabbitJourney(i);
                  r.state = "lookout";
                  r.timer = 0;
                  r.stateDur = 0.65 + rng() * 0.55;
                }
              }
            }
            if (r.state === "hop") {
              r.hopProgress = Math.min(1.0, r.hopProgress + dt / r.hopDur);
              const u = r.hopProgress;
              const airT = THREE.MathUtils.clamp(
                (u - HOP_COIL_END) / HOP_AIR_SPAN,
                0.0,
                1.0
              );
              // Translate horizontally only while airborne (zero foot-sliding during takeoff coil & landing!)
              const travelU = 0.78 * airT + 0.22 * smoothstepJS(0.0, 1.0, airT);
              r.x = THREE.MathUtils.lerp(r.hopStartX, r.hopEndX, travelU);
              r.z = THREE.MathUtils.lerp(r.hopStartZ, r.hopEndZ, travelU);
              r.y = rabbitNav.sampleGroundY(r.x, r.z);
              r.yaw += wrapAngleDiff(r.yaw, r.targetYaw) * Math.min(1, dt * 16);
              r.headYaw *= Math.max(0, 1 - dt * 10);
              if (r.hopProgress >= 1.0 && r.wpIdx < r.waypoints.length) {
                r.interHopPause = INTER_HOP_PAUSE_DUR;
              }
            }
          }
        }
      }

      let hopY = 0;
      let bodyPitch = 0;
      let earLayBack = 0;
      let headPitch = 0;
      let foreReach = 0;
      let hindKick = 0;
      let hopOpen = 0;
      let hopStretch = Math.sin(simTime * 2.6 + r.phase) * 0.024;

      if (r.state === "hop") {
        if (r.interHopPause > 0) {
          const pU = 1.0 - r.interHopPause / INTER_HOP_PAUSE_DUR;
          const crouch = 0.55 + 0.45 * Math.sin(pU * Math.PI);
          hopStretch = -0.18 * crouch;
          foreReach = -0.08 * crouch;
          hindKick = -0.12 * crouch;
          earLayBack = 0.12 * Math.sin(pU * Math.PI);
          headPitch = -0.06 * crouch;
        } else {
          const u = r.hopProgress;
          const airU = THREE.MathUtils.clamp(
            (u - HOP_COIL_END) / HOP_AIR_SPAN,
            0.0,
            1.0
          );
          hopY = Math.sin(airU * Math.PI) * 0.22;

          const takeoffCoil =
            u < 0.16 ? Math.sin((u / 0.16) * Math.PI) : 0.0;
          const landCoil =
            u > 0.87 ? Math.sin(((u - 0.87) / 0.13) * Math.PI) * 0.85 : 0.0;

          hopOpen =
            smoothstepJS(0.09, 0.28, u) * (1.0 - smoothstepJS(0.62, 0.91, u));
          const netStretch =
            hopOpen - 0.2 * Math.max(takeoffCoil, landCoil) * (1.0 - hopOpen);
          hopStretch =
            netStretch > 0.0 ? 0.035 + 0.965 * netStretch : netStretch;

          const airGate =
            smoothstepJS(0.0, 0.14, airU) *
            (1.0 - smoothstepJS(0.86, 1.0, airU));
          const pitchWave = THREE.MathUtils.lerp(
            -0.4,
            0.3,
            smoothstepJS(0.18, 0.78, airU)
          );
          bodyPitch = pitchWave * airGate;

          foreReach =
            0.96 *
              smoothstepJS(0.1, 0.26, u) *
              (1.0 - smoothstepJS(0.72, 0.93, u)) -
            0.1 * takeoffCoil;
          const kickPhase =
            smoothstepJS(0.09, 0.25, u) * (1.0 - smoothstepJS(0.5, 0.72, u));
          const gatherPhase =
            smoothstepJS(0.58, 0.76, u) * (1.0 - smoothstepJS(0.84, 0.96, u));
          hindKick = 1.18 * kickPhase - 0.48 * gatherPhase - 0.12 * takeoffCoil;

          earLayBack =
            0.62 *
              smoothstepJS(0.1, 0.28, u) *
              (1.0 - smoothstepJS(0.68, 0.9, u)) -
            0.16 * landCoil;
          headPitch = -0.14 * kickPhase + 0.1 * gatherPhase;
        }
      } else {
        const grazePitch =
          Math.sin(simTime * 0.85 + r.nibbleSubPhase) > -0.25
            ? 0.24 + Math.sin(simTime * 6.4 + r.phase) * 0.1
            : -0.08;
        headPitch = THREE.MathUtils.lerp(
          grazePitch,
          0.06 + Math.sin(simTime * 8.5 + r.phase) * 0.045,
          r.lookoutBlend
        );
        earLayBack = -0.1 * r.lookoutBlend;
      }

      dummy.position.set(r.x, r.y + hopY, r.z);
      dummy.rotation.set(bodyPitch, r.yaw, 0, "YXZ");
      dummy.scale.setScalar(r.scale);
      dummy.updateMatrix();
      rabbitInst.setMatrixAt(i, dummy.matrix);

      if (shadowIdx < totalShadowDiscs) {
        const airScale = 1.0 + hopY * 1.15;
        dummy.position.set(r.x, r.y + 0.022, r.z);
        dummy.rotation.set(0, r.yaw, 0);
        dummy.scale.set(
          0.26 * r.scale * airScale * (1.0 - 0.08 * hopOpen),
          1,
          0.34 *
            r.scale *
            airScale *
            (1.0 + 0.36 * hopOpen - 0.18 * r.lookoutBlend)
        );
        dummy.updateMatrix();
        shadowDiscInst.setMatrixAt(shadowIdx, dummy.matrix);
        shadowStrengthArr[shadowIdx] = 0.48 * Math.max(0.24, 1.0 - hopY * 2.8);
        shadowIdx++;
      }

      rAnimAArr[i * 4 + 0] = headPitch;
      rAnimAArr[i * 4 + 1] = r.headYaw;
      rAnimAArr[i * 4 + 2] = r.earTwitchVal;
      rAnimAArr[i * 4 + 3] = earLayBack;
      rAnimBArr[i * 4 + 0] = foreReach;
      rAnimBArr[i * 4 + 1] = hindKick;
      rAnimBArr[i * 4 + 2] = hopStretch;
      rAnimBArr[i * 4 + 3] = 0.52 * r.lookoutBlend;
    }

    for (let i = 0; i < squirrelCount; i++) {
      const s = squirrelAgents[i];
      const wps = s.waypoints;
      const wpCount = wps.length;

      if (dt > 0) {
        s.timer += dt;
        if (s.state === "scurry") {
          const i0 = s.segIdx;
          const i1 = s.isLoop ? (i0 + 1) % wpCount : Math.min(wpCount - 1, i0 + 1);
          const segLen = Math.max(
            0.05,
            Math.hypot(
              wps[i1].x - wps[i0].x,
              wps[i1].y - wps[i0].y,
              wps[i1].z - wps[i0].z
            )
          );
          s.segT += (dt * 1.12 * s.dir) / segLen;
          if (s.segT >= 1.0) {
            if (s.isLoop) {
              s.segIdx = (s.segIdx + 1) % wpCount;
              s.segT -= 1.0;
            } else if (s.segIdx < wpCount - 2) {
              s.segIdx++;
              s.segT -= 1.0;
            } else {
              s.segT = 1.0;
              s.dir = -1;
            }
          } else if (s.segT <= 0.0) {
            if (s.isLoop) {
              s.segIdx = (s.segIdx - 1 + wpCount) % wpCount;
              s.segT += 1.0;
            } else if (s.segIdx > 0) {
              s.segIdx--;
              s.segT += 1.0;
            } else {
              s.segT = 0.0;
              s.dir = 1;
            }
          }
          s.headYaw *= Math.max(0, 1 - dt * 10);
          if (s.timer >= s.stateDur) {
            s.timer = 0;
            s.state = "freeze";
            s.stateDur = 2.6 + rng() * 2.2;
          }
        } else {
          s.headSnapTimer -= dt;
          if (s.headSnapTimer <= 0) {
            s.headSnapTimer = 0.85 + rng() * 1.35;
            s.targetHeadYaw = (rng() - 0.5) * 0.85;
          }
          s.headYaw += (s.targetHeadYaw - s.headYaw) * Math.min(1, dt * 8.5);
          if (s.timer >= s.stateDur) {
            s.timer = 0;
            s.state = "scurry";
            s.stateDur = 0.95 + rng() * 0.6;
            if (rng() < 0.22) s.dir = (s.dir * -1) as 1 | -1;
          }
        }
      }

      const i0 = s.segIdx;
      const i1 = s.isLoop ? (i0 + 1) % wpCount : Math.min(wpCount - 1, i0 + 1);
      const w0 = wps[i0];
      const w1 = wps[i1];
      const t = THREE.MathUtils.clamp(s.segT, 0, 1);
      const px = THREE.MathUtils.lerp(w0.x, w1.x, t);
      const py = THREE.MathUtils.lerp(w0.y, w1.y, t);
      const pz = THREE.MathUtils.lerp(w0.z, w1.z, t);

      vecUp
        .set(
          THREE.MathUtils.lerp(w0.nx, w1.nx, t),
          THREE.MathUtils.lerp(w0.ny, w1.ny, t),
          THREE.MathUtils.lerp(w0.nz, w1.nz, t)
        )
        .normalize();
      vecFwd.set(w1.x - w0.x, w1.y - w0.y, w1.z - w0.z);
      if (vecFwd.lengthSq() < 1e-6) vecFwd.set(0, 0, 1);
      vecFwd.multiplyScalar(s.dir).normalize();

      vecRight.crossVectors(vecUp, vecFwd);
      if (vecRight.lengthSq() < 1e-5) vecRight.set(1, 0, 0);
      else vecRight.normalize();
      vecUp.crossVectors(vecFwd, vecRight).normalize();

      const isHorizontal = vecUp.y > 0.72;
      const oscBound = (simTime + s.phase) * 11.0;
      const bounceLift =
        s.state === "scurry" ? Math.abs(Math.sin(oscBound)) * 0.032 : 0;
      const scurryPitch = s.state === "scurry" ? -Math.cos(oscBound) * 0.12 : 0;
      const haunchPitch =
        s.state === "scurry" ? -0.06 : isHorizontal ? 0.54 : 0.08;
      const gentleSway = Math.sin(simTime * 1.55 + s.phase) * 0.035;
      const singleFlick =
        Math.pow(Math.max(0, Math.sin(simTime * 0.78 + s.tailBurstPhase)), 14.0) *
        0.11;
      const targetTailPitch =
        s.state === "scurry"
          ? -0.24 + Math.sin(oscBound) * 0.06
          : (isHorizontal ? 0.08 : -0.06) + gentleSway + singleFlick;
      if (dt > 0) {
        s.tailPitch += (targetTailPitch - s.tailPitch) * Math.min(1, dt * 6.5);
      }

      matBasis.makeBasis(vecRight, vecUp, vecFwd);
      quatBasis.setFromRotationMatrix(matBasis);
      if (Math.abs(scurryPitch) > 0.001) {
        quatPitch.setFromAxisAngle(tmpAxisX, scurryPitch);
        quatBasis.multiply(quatPitch);
      }

      dummy.position.set(
        px + vecUp.x * bounceLift,
        py + vecUp.y * bounceLift,
        pz + vecUp.z * bounceLift
      );
      dummy.quaternion.copy(quatBasis);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      squirrelInst.setMatrixAt(i, dummy.matrix);

      if (shadowIdx < totalShadowDiscs) {
        dummy.position.set(px, py + 0.018, pz);
        dummy.rotation.set(0, Math.atan2(vecFwd.x, vecFwd.z), 0);
        dummy.scale.set(0.18 * s.scale, 1, 0.24 * s.scale);
        dummy.updateMatrix();
        shadowDiscInst.setMatrixAt(shadowIdx, dummy.matrix);
        shadowStrengthArr[shadowIdx] = isHorizontal
          ? 0.38 * Math.max(0.3, 1.0 - bounceLift * 8.0)
          : 0.0;
        shadowIdx++;
      }

      sAnimAArr[i * 4 + 1] = s.headYaw;
      sAnimBArr[i * 4 + 0] = s.tailPitch;
      sAnimBArr[i * 4 + 1] = Math.sin(simTime * 1.35 + s.phase) * 0.03;
      sAnimBArr[i * 4 + 3] = haunchPitch;
    }

    const nightRest = 1.0 - smoothstepJS(0.87, 0.94, timeOfDay);
    for (let i = 0; i < butterflyCount; i++) {
      const bf = butterflyAgents[i];
      evalButterflyPos(bf, simTime - 0.12, nightRest, vecP0);
      evalButterflyPos(bf, simTime, nightRest, vecP1);
      evalButterflyPos(bf, simTime + 0.12, nightRest, vecP2);

      vecFwd.subVectors(vecP2, vecP0);
      const horizLenSq = vecFwd.x * vecFwd.x + vecFwd.z * vecFwd.z;
      if (horizLenSq > 1e-6) {
        const targetYaw = Math.atan2(vecFwd.x, vecFwd.z);
        if (dt > 0) {
          bf.yaw += wrapAngleDiff(bf.yaw, targetYaw) * Math.min(1, dt * 4.2);
        } else {
          bf.yaw = targetYaw;
        }
      }
      const pitch =
        vecFwd.lengthSq() > 1e-6
          ? -Math.asin(
              THREE.MathUtils.clamp(vecFwd.y / vecFwd.length(), -0.4, 0.4)
            ) * 0.38
          : 0;
      const bank = Math.sin(simTime * 1.45 + bf.phase) * 0.14 * nightRest;

      const glideGate = Math.sin(simTime * 1.15 + bf.glidePhaseOffset);
      let wingOpenRad: number;
      if (nightRest < 0.15) {
        wingOpenRad = 1.32;
      } else {
        const glideBlend = smoothstepJS(0.28, 0.68, glideGate);
        const glideRad = 0.34 + Math.sin(simTime * 2.8 + bf.phase) * 0.04;
        const clapU =
          0.5 + 0.5 * Math.sin(simTime * bf.flapHz * Math.PI * 2.0 + bf.phase);
        const flapRad = THREE.MathUtils.lerp(0.24, 1.12, clapU);
        wingOpenRad = THREE.MathUtils.lerp(flapRad, glideRad, glideBlend);
      }

      const gentleBob =
        Math.sin(simTime * bf.flapHz * Math.PI * 2.0 + bf.phase) *
        0.0045 *
        nightRest;
      dummy.position.set(vecP1.x, vecP1.y + gentleBob, vecP1.z);
      dummy.rotation.set(pitch, bf.yaw, bank, "YXZ");
      dummy.scale.setScalar(bf.scale * (0.45 + 0.55 * nightRest));
      dummy.updateMatrix();
      butterflyInst.setMatrixAt(i, dummy.matrix);
      bFlapArr[i] = wingOpenRad;
    }

    if (perchedCount > 0) {
      perchedInst.instanceMatrix.needsUpdate = true;
      pAnimAAttr.needsUpdate = true;
      pAnimBAttr.needsUpdate = true;
    }
    if (flyingCount > 0) {
      flyingInst.instanceMatrix.needsUpdate = true;
      fAnimAAttr.needsUpdate = true;
      fAnimBAttr.needsUpdate = true;
    }
    if (rabbitCount > 0) {
      rabbitInst.instanceMatrix.needsUpdate = true;
      rAnimAAttr.needsUpdate = true;
      rAnimBAttr.needsUpdate = true;
    }
    if (squirrelCount > 0) {
      squirrelInst.instanceMatrix.needsUpdate = true;
      sAnimAAttr.needsUpdate = true;
      sAnimBAttr.needsUpdate = true;
    }
    if (totalShadowDiscs > 0) {
      shadowDiscInst.instanceMatrix.needsUpdate = true;
      shadowStrengthAttr.needsUpdate = true;
    }
    if (butterflyCount > 0) {
      butterflyInst.instanceMatrix.needsUpdate = true;
      bFlapAttr.needsUpdate = true;
    }
  };

  for (let step = 0; step < 80; step++) {
    stepSimulation(0.04, step * 0.04 - 3.2, 0.76);
  }
  stepSimulation(0, 0, 0.76);

  let lastElapsed = 0;
  let lastTimeOfDay = 0.76;

  function update(elapsed: number, atmo: FaunaAtmosphereState) {
    sharedUniforms.uSunDir.value.copy(atmo.sunDirection);
    sharedUniforms.uSunColor.value.copy(atmo.sunColor);
    sharedUniforms.uSkyColor.value
      .copy(atmo.skyTopColor)
      .lerp(atmo.skyHorizonColor, 0.45);
    sharedUniforms.uFogColor.value.copy(atmo.fogColor);
    sharedUniforms.uSunIntensity.value = atmo.sunIntensity;

    const dt = Math.max(0, Math.min(0.1, elapsed - lastElapsed));
    const todChanged = Math.abs(atmo.timeOfDay - lastTimeOfDay) > 1e-4;
    lastElapsed = elapsed;
    lastTimeOfDay = atmo.timeOfDay;

    if (dt > 1e-6 || todChanged) {
      stepSimulation(dt, elapsed, atmo.timeOfDay);
    }
  }

  function dispose() {
    scene.remove(group);
    perchedGeo.dispose();
    perchedMats.material.dispose();
    perchedMats.depthMaterial.dispose();
    flyingGeo.dispose();
    flyingMats.material.dispose();
    flyingMats.depthMaterial.dispose();
    rabbitGeo.dispose();
    rabbitMats.material.dispose();
    rabbitMats.depthMaterial.dispose();
    squirrelGeo.dispose();
    squirrelMats.material.dispose();
    squirrelMats.depthMaterial.dispose();
    shadowDiscGeo.dispose();
    shadowDiscMat.dispose();
    butterflyGeo.dispose();
    butterflyMat.dispose();
  }

  return {
    group,
    counts: {
      perchedBirds: perchedCount,
      flyingBirds: flyingCount,
      rabbits: rabbitCount,
      squirrels: squirrelCount,
      butterflies: butterflyCount,
    },
    update,
    dispose,
  };
}
