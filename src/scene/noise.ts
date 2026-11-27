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

function smoothstep(edge0: number, edge1: number, x: number): number {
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

// Exact match to Blender BL_PATH mapped via (x_three = x_bl, z_three = -y_bl)
const PATH_SPINE: [number, number][] = [
  [-1.45, -0.8],
  [-1.05, -1.45],
  [-0.55, -3.65],
  [-0.55, -5.18],
  [-0.78, -7.4],
  [-1.85, -10.2],
  [-2.55, -13.0],
  [-2.15, -17.5],
  [-0.35, -22.5],
  [1.45, -28.5],
  [1.1, -35.0],
];

const WALL_SEGMENTS: [[number, number], [number, number]][] = [
  // West Maceria wall
  [[-5.85, -0.55], [-5.95, -2.45]],
  [[-5.95, -2.45], [-5.1, -4.05]],
  [[-5.1, -4.05], [-3.55, -4.95]],
  [[-3.55, -4.95], [-2.17, -5.18]],
  // East Maceria wall
  [[1.07, -5.18], [2.65, -5.02]],
  [[2.65, -5.02], [4.35, -4.15]],
  [[4.35, -4.15], [5.05, -2.55]],
  // Domus & Cella outer walls
  [[-4.7, -0.45], [1.9, -0.45]],
  [[-4.7, 4.25], [1.9, 4.25]],
  [[1.9, -2.0], [5.0, -2.0]],
  [[5.0, -2.0], [5.0, 3.3]],
];

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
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

export function distToPath(x: number, z: number): number {
  let minSq = 1e9;
  for (let i = 0; i < PATH_SPINE.length - 1; i++) {
    const [ax, az] = PATH_SPINE[i];
    const [bx, bz] = PATH_SPINE[i + 1];
    const dSq = distToSegmentSq(x, z, ax, az, bx, bz);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

export function distToWalls(x: number, z: number): number {
  let minSq = 1e9;
  for (const [[ax, az], [bx, bz]] of WALL_SEGMENTS) {
    const dSq = distToSegmentSq(x, z, ax, az, bx, bz);
    if (dSq < minSq) minSq = dSq;
  }
  const td = Math.abs(Math.hypot(x - -5.05, z - 1.65) - 2.42);
  return Math.min(Math.sqrt(minSq), td);
}

export function isInsideSolidFootprint(x: number, z: number, pad = 0.0): boolean {
  // Domus main farmhouse + front steps
  if (x >= -4.75 - pad && x <= 1.95 + pad && z >= -0.55 - pad && z <= 4.3 + pad) {
    return true;
  }
  if (x >= -1.25 - pad && x <= 0.75 + pad && z >= -1.05 - pad && z <= -0.4 + pad) {
    return true;
  }
  // Turris tower + curved stair
  if (Math.hypot(x - -5.05, z - 1.65) <= 2.58 + pad) {
    return true;
  }
  // Cella Vinaria + Dolia bed + Firewood & Barrel zone
  if (x >= 0.62 - pad && x <= 5.05 + pad && z >= -2.72 - pad && z <= 3.4 + pad) {
    return true;
  }
  // Puteal well circular base at (-1.05, -2.42) radius 0.78
  if (Math.hypot(x - -1.05, z - -2.42) <= 0.80 + pad) {
    return true;
  }
  // Labrum stone water trough at (+0.52, -2.22)
  if (x >= -0.02 - pad && x <= 1.06 + pad && z >= -2.58 - pad && z <= -1.86 + pad) {
    return true;
  }
  // Porta stone piers at (-1.83, -5.18) and (+0.73, -5.18)
  if (
    (Math.abs(x - -1.83) <= 0.36 + pad || Math.abs(x - 0.73) <= 0.36 + pad) &&
    Math.abs(z - -5.18) <= 0.36 + pad
  ) {
    return true;
  }
  return false;
}

export interface GladeFieldSample {
  height: number;
  pathWeight: number;
  courtyardWeight: number;
  wallClutterWeight: number;
  clearingMask: number;
}

export function sampleGladeField(x: number, z: number): GladeFieldSample {
  const dx = (x - -0.6) / 8.6;
  const dz = (z - -0.4) / 8.2;
  const terraceEllip = Math.hypot(dx, dz);

  // Flat y=0 across entire villa, courtyard, and cobblestone entrance so 3D Voronoi cobbles never sink/float!
  const terraceBlend = smoothstep(0.95, 1.58, terraceEllip);

  const roll = fbm2D(x * 0.032 + 4.1, z * 0.032 - 2.7, 4) * 2.15;
  const detail = fbm2D(x * 0.12 - 1.3, z * 0.12 + 5.4, 3) * 0.22;

  const rOuter = Math.hypot(x, z + 2.0);
  const amphitheaterRise =
    smoothstep(13.5, 44.0, rOuter) * (2.6 + 1.35 * clamp01((z + 8.0) / 26.0));

  const dPath = distToPath(x, z);
  const pathNoise = fbm2D(x * 0.55, z * 0.55, 2) * 0.14;
  const pathWidth = 0.72 + pathNoise;
  const pathWeight = 1.0 - smoothstep(pathWidth * 0.55, pathWidth * 1.12, dPath);

  let rawH = (roll + detail + amphitheaterRise - 0.24) * terraceBlend;
  // Match subtle -2.5cm path dip used by outer Voronoi cobblestones for z < -6.4
  if (z < -6.4) {
    const outerFade = smoothstep(-6.4, -11.4, z);
    rawH -= pathWeight * 0.055 * outerFade;
  }

  const inYard =
    1.0 -
    smoothstep(
      4.3,
      5.8,
      Math.hypot((x - -1.1) * 0.85, (z - -2.5) * 1.05) +
        fbm2D(x * 0.4, z * 0.4, 2) * 0.35
    );

  const dWall = distToWalls(x, z);
  const wallBand =
    smoothstep(0.18, 0.36, dWall) * (1.0 - smoothstep(0.68, 1.55, dWall));

  const clearingMask = 1.0 - smoothstep(13.0, 23.0, Math.hypot(x * 0.92, z + 3.2));

  return {
    height: rawH,
    pathWeight: clamp01(pathWeight),
    courtyardWeight: clamp01(inYard),
    wallClutterWeight: clamp01(wallBand),
    clearingMask,
  };
}
