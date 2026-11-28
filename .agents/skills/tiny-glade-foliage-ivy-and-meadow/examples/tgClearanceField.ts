export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    norm += amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum / norm;
}

function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return dx * dx + dz * dz;
}

export interface SolidBox2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SolidCircle2D {
  x: number;
  z: number;
  radius: number;
}

export interface GladeClearanceConfig {
  /** Primary cobblestone or dirt lane spine as [x, z] points in Three.js world space. */
  pathPoints: [number, number][];
  /** Optional secondary branch paths as arrays of [x, z] points. */
  extraPaths?: [number, number][][];
  /** Architectural & dry-stone wall polylines (each polyline has >= 2 [x, z] points). */
  wallPolylines: [number, number][][];
  /** Optional cylindrical tower/well wall rings contributing to wallClutterWeight. */
  wallCircles?: SolidCircle2D[];
  /** Axis-aligned solid footprints (buildings, steps, troughs, piers) that block vegetation. */
  solidBoxes: SolidBox2D[];
  /** Circular solid footprints (towers, round wells, fountains) that block vegetation. */
  solidCircles: SolidCircle2D[];
  /** Center [x, z] of the compacted-earth / cobbled courtyard pocket. */
  courtyardCenter: [number, number];
  /** Inner and outer falloff radii [innerR, outerR] for courtyardWeight (default: [4.3, 5.8]). */
  courtyardRadii?: [number, number];
  /** Center [x, z] of the flat y=0 architectural terrace (default: [-0.6, -0.4]). */
  terraceCenter?: [number, number];
  /** Elliptical radii [rx, rz] of the flat y=0 building terrace (default: [8.6, 8.2]). */
  terraceRadii?: [number, number];
  /** Center [x, z] of the open meadow clearing before woodland rises (default: [0.0, -3.2]). */
  clearingCenter?: [number, number];
  /** Nominal half-width of the cobblestone path in meters (default: 0.72). */
  pathHalfWidth?: number;
  /** Optional Z threshold below which the outer path dips -5.5 cm for cobble bedding (default: -6.4). */
  outerPathDipStartZ?: number | null;
}

export interface GladeFieldSample {
  height: number;
  pathWeight: number;
  courtyardWeight: number;
  wallClutterWeight: number;
  clearingMask: number;
}

export interface GladeClearanceField {
  readonly config: GladeClearanceConfig;
  readonly courtyardCenter: [number, number];
  readonly clearingCenter: [number, number];
  distToPath: (x: number, z: number) => number;
  distToWalls: (x: number, z: number) => number;
  isInsideSolidFootprint: (x: number, z: number, pad?: number) => boolean;
  sample: (x: number, z: number) => GladeFieldSample;
}

export function createGladeClearanceField(config: GladeClearanceConfig): GladeClearanceField {
  const allPaths: [number, number][][] = [
    config.pathPoints,
    ...(config.extraPaths ?? []),
  ];
  const wallPolylines = config.wallPolylines;
  const wallCircles = config.wallCircles ?? [];
  const solidBoxes = config.solidBoxes;
  const solidCircles = config.solidCircles;

  const courtyardCenter = config.courtyardCenter;
  const [yardInnerR, yardOuterR] = config.courtyardRadii ?? [4.3, 5.8];
  const terraceCenter = config.terraceCenter ?? [-0.6, -0.4];
  const terraceRadii = config.terraceRadii ?? [8.6, 8.2];
  const clearingCenter = config.clearingCenter ?? [0.0, -3.2];
  const basePathWidth = config.pathHalfWidth ?? 0.72;
  const outerDipZ =
    config.outerPathDipStartZ === undefined ? -6.4 : config.outerPathDipStartZ;

  function distToPath(x: number, z: number): number {
    let minSq = 1e9;
    for (const poly of allPaths) {
      for (let i = 0; i < poly.length - 1; i++) {
        const [ax, az] = poly[i];
        const [bx, bz] = poly[i + 1];
        const dSq = distToSegmentSq(x, z, ax, az, bx, bz);
        if (dSq < minSq) minSq = dSq;
      }
    }
    return Math.sqrt(minSq);
  }

  function distToWalls(x: number, z: number): number {
    let minSq = 1e9;
    for (const poly of wallPolylines) {
      for (let i = 0; i < poly.length - 1; i++) {
        const [ax, az] = poly[i];
        const [bx, bz] = poly[i + 1];
        const dSq = distToSegmentSq(x, z, ax, az, bx, bz);
        if (dSq < minSq) minSq = dSq;
      }
    }
    let minDist = Math.sqrt(minSq);
    for (const wc of wallCircles) {
      const dRing = Math.abs(Math.hypot(x - wc.x, z - wc.z) - wc.radius);
      if (dRing < minDist) minDist = dRing;
    }
    return minDist;
  }

  function isInsideSolidFootprint(x: number, z: number, pad = 0.0): boolean {
    for (const box of solidBoxes) {
      if (
        x >= box.minX - pad &&
        x <= box.maxX + pad &&
        z >= box.minZ - pad &&
        z <= box.maxZ + pad
      ) {
        return true;
      }
    }
    for (const circ of solidCircles) {
      if (Math.hypot(x - circ.x, z - circ.z) <= circ.radius + pad) {
        return true;
      }
    }
    return false;
  }

  function sample(x: number, z: number): GladeFieldSample {
    const dx = (x - terraceCenter[0]) / terraceRadii[0];
    const dz = (z - terraceCenter[1]) / terraceRadii[1];
    const terraceEllip = Math.hypot(dx, dz);

    // Flat y=0 across building terrace & courtyard so 3D Voronoi cobbles never sink/float
    const terraceBlend = smoothstep(0.95, 1.58, terraceEllip);

    const roll = fbm2D(x * 0.032 + 4.1, z * 0.032 - 2.7, 4) * 2.15;
    const detail = fbm2D(x * 0.12 - 1.3, z * 0.12 + 5.4, 3) * 0.22;

    const rOuter = Math.hypot(x - clearingCenter[0], z - (clearingCenter[1] + 1.2));
    const amphitheaterRise =
      smoothstep(13.5, 44.0, rOuter) * (2.6 + 1.35 * clamp01((z + 8.0) / 26.0));

    const dPath = distToPath(x, z);
    const pathNoise = fbm2D(x * 0.55, z * 0.55, 2) * 0.14;
    const pathWidth = basePathWidth + pathNoise;
    const pathWeight = 1.0 - smoothstep(pathWidth * 0.55, pathWidth * 1.12, dPath);

    let rawH = (roll + detail + amphitheaterRise - 0.24) * terraceBlend;
    if (outerDipZ !== null && z < outerDipZ) {
      const outerFade = smoothstep(outerDipZ, outerDipZ - 5.0, z);
      rawH -= pathWeight * 0.055 * outerFade;
    }

    const inYard =
      1.0 -
      smoothstep(
        yardInnerR,
        yardOuterR,
        Math.hypot((x - courtyardCenter[0]) * 0.85, (z - courtyardCenter[1]) * 1.05) +
          fbm2D(x * 0.4, z * 0.4, 2) * 0.35
      );

    const dWall = distToWalls(x, z);
    const wallBand =
      smoothstep(0.18, 0.36, dWall) * (1.0 - smoothstep(0.68, 1.55, dWall));

    const clearingMask =
      1.0 -
      smoothstep(
        13.0,
        23.0,
        Math.hypot((x - clearingCenter[0]) * 0.92, z - clearingCenter[1])
      );

    return {
      height: rawH,
      pathWeight: clamp01(pathWeight),
      courtyardWeight: clamp01(inYard),
      wallClutterWeight: clamp01(wallBand),
      clearingMask,
    };
  }

  return {
    config,
    courtyardCenter,
    clearingCenter,
    distToPath,
    distToWalls,
    isInsideSolidFootprint,
    sample,
  };
}
