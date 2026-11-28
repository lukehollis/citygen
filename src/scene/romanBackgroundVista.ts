import * as THREE from "three";
import {
  clamp01,
  fbm2D,
  mulberry32,
  sampleGladeField,
  valueNoise2D,
} from "./noise";
import { createBrushLeafTexture } from "./textures";
import type { AtmosphereState } from "./skyAndLighting";

export interface RomanBackgroundVistaSystem {
  group: THREE.Group;
  update: (elapsed: number, windStrength: number, atmo: AtmosphereState) => void;
  dispose: () => void;
}

const TWO_PI = Math.PI * 2;

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3.0 - 2.0 * t);
}

function lerpJS(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function distToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { dist: number; t: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? clamp01((wx * vx + wz * vz) / lenSq) : 0.0;
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return { dist: Math.hypot(dx, dz), t };
}

// Winding southern Campanian country lane continuing beyond z < -35m into the SSW valley
const VISTA_SOUTH_ROAD_PTS: [number, number][] = (() => {
  const pts: [number, number][] = [];
  const count = 26;
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const z = lerpJS(-52.0, -154.0, u);
    const d = -z - 35.0;
    const x =
      1.1 +
      Math.sin(d * 0.044) * 7.8 * smoothstepJS(-52.0, -76.0, z) -
      smoothstepJS(-58.0, -148.0, z) * 24.5 +
      Math.cos(d * 0.023 + 0.6) * 3.4 * smoothstepJS(-56.0, -82.0, z);
    pts.push([x, z]);
  }
  return pts;
})();

function distToSouthCountryRoad(x: number, z: number): number {
  if (z > -48.0) return 999.0;
  let best = 999.0;
  for (let i = 0; i < VISTA_SOUTH_ROAD_PTS.length - 1; i++) {
    const [ax, az] = VISTA_SOUTH_ROAD_PTS[i];
    const [bx, bz] = VISTA_SOUTH_ROAD_PTS[i + 1];
    const d = distToSegment2D(x, z, ax, az, bx, bz).dist;
    if (d < best) best = d;
  }
  return best;
}

function sampleSouthRoadWeight(x: number, z: number, r: number): number {
  if (z > -50.0 || r <= 58.2) return 0.0;
  const d = distToSouthCountryRoad(x, z);
  const wNoise = fbm2D(x * 0.22, z * 0.22, 2) * 0.22;
  const halfW = 1.35 + wNoise;
  const radialFade =
    smoothstepJS(58.4, 65.5, r) * (1.0 - smoothstepJS(142.0, 156.0, r));
  return clamp01((1.0 - smoothstepJS(halfW * 0.55, halfW * 1.45, d)) * radialFade);
}

// ============================================================================
// LANDMARK ANCHOR DEFINITIONS (Shared by Topography, Groves & 3D Architecture)
// ============================================================================

interface AqueductSpanSpec {
  name: string;
  start: [number, number];
  end: [number, number];
  archCount: number;
  abutmentLen: number;
  impostY: number;
  spandrelTopY: number;
  specusTopY: number;
  copingTopY: number;
  wallThick: number;
  abutmentGroundY: number;
  valleySaddleY: number;
}

const AQUEDUCT_SPANS: readonly AqueductSpanSpec[] = [
  {
    // NE valley saddle span (framed in Pasture & Portico)
    name: "AquaCampana_Orientis",
    start: [42.0, 91.8], // az ~ +24.6 deg, r ~ 101.0m
    end: [84.2, 64.2], // az ~ +52.7 deg, r ~ 105.9m
    archCount: 12,
    abutmentLen: 3.2,
    impostY: 13.55,
    spandrelTopY: 15.32,
    specusTopY: 16.28,
    copingTopY: 16.54,
    wallThick: 1.72,
    abutmentGroundY: 12.6,
    valleySaddleY: 6.75,
  },
  {
    // Hero NNW / WNW valley-crossing span (framed right of Turris in Clearing & Porta,
    // and directly above Torcularium & Horreum in Crops, Workshops & Diorama; 100% clear of low clouds!)
    name: "AquaCampana_Occidentis",
    start: [-68.5, 45.0], // az ~ -56.7 deg, r ~ 82.0m
    end: [-3.8, 66.2], // az ~ -3.3 deg, r ~ 66.3m
    archCount: 16,
    abutmentLen: 3.2,
    impostY: 14.45,
    spandrelTopY: 16.28,
    specusTopY: 17.24,
    copingTopY: 17.5,
    wallThick: 1.72,
    abutmentGroundY: 13.15,
    valleySaddleY: 6.85,
  },
];

interface DistantVillaSite {
  name: string;
  x: number;
  z: number;
  yaw: number;
  towerRound: boolean;
  scale: number;
  targetGroundY: number;
}

const DISTANT_VILLA_SITES: DistantVillaSite[] = [
  {
    // NNW sunny ridge crest (framed cleanly in Clearing right-vista, Porta & Crops!)
    name: "VillaCollinaBorealis",
    x: -49.2,
    z: 75.8,
    yaw: 0.52,
    towerRound: true,
    scale: 1.04,
    targetGroundY: 12.6,
  },
  {
    // ENE olive-terraced ridge crest overlooking Aqua Campana's eastern abutment
    name: "VillaOlivetiOrientalis",
    x: 101.5,
    z: 52.0,
    yaw: -0.98,
    towerRound: false,
    scale: 1.12,
    targetGroundY: 13.2,
  },
  {
    // SSW sunlit coastal-valley knoll overlooking the winding southern country lane
    name: "MansioViaeCampaniae",
    x: -39.5,
    z: -87.5,
    yaw: 2.55,
    towerRound: true,
    scale: 1.0,
    targetGroundY: 7.4,
  },
];

// Low-altitude cumulus cluster XZ centers from skyAndLighting.ts (c = 0, 4, 8, 12)
// Kept gently depressed in valley saddles so hills never graze low cloud lobes!
const LOW_CLOUD_CENTERS: [number, number][] = [
  [86.6, 15.8],
  [-28.1, 96.0],
  [-103.8, -42.1],
  [41.7, -77.5],
];

/**
 * Raw Campanian rolling foothills, terraced olive ridges, aqueduct valley saddle,
 * and sunny SSW coastal-valley dip across r = 58..176m.
 */
function sampleRawCampanianFoothills(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const az = Math.atan2(x, z); // 0 = +Z (North), +PI/2 = +X (East), +-PI = -Z (South)

  // Broad directional Campanian amphitheater: higher ridges in N, E, W; sunlit valley opening in SSW
  const southDip = Math.exp(-Math.pow(Math.sin((az + 2.82) * 0.5), 2.0) / 0.19);
  const directionalBase = lerpJS(7.8, 2.35, southDip);

  // Multi-octave rolling hills & valley folds
  const macroRoll = fbm2D(x * 0.0145 - 3.2, z * 0.0145 + 5.1, 4) * 4.45;
  const mesoRidge = fbm2D(x * 0.033 + 8.4, z * 0.033 - 2.9, 3) * 1.75;
  const fineUndul = fbm2D(x * 0.085 - 1.7, z * 0.085 + 4.2, 2) * 0.36;

  const radialClimb = smoothstepJS(58.0, 128.0, r) * 3.15;
  let h = directionalBase + radialClimb + macroRoll + mesoRidge + fineUndul;

  // Subtle agricultural olive-terrace stepping on mid-slopes
  const terraceZone =
    smoothstepJS(70.0, 88.0, r) *
    (1.0 - smoothstepJS(136.0, 154.0, r)) *
    (1.0 - southDip * 0.7);
  h += Math.sin(h * 1.55) * 0.18 * terraceZone;

  // Sculpt genuine valley saddles beneath both Aqua Campana spans (high abutments at t=0 & t=1, lush valley at t=0.5)
  for (const span of AQUEDUCT_SPANS) {
    const aqSeg = distToSegment2D(
      x,
      z,
      span.start[0],
      span.start[1],
      span.end[0],
      span.end[1]
    );
    const aqInfluence = 1.0 - smoothstepJS(6.5, 24.5, aqSeg.dist);
    if (aqInfluence > 0.001) {
      const archSpanU = Math.sin(aqSeg.t * Math.PI);
      const targetAqGround = lerpJS(
        span.abutmentGroundY,
        span.valleySaddleY,
        Math.pow(archSpanU, 0.85)
      );
      h = lerpJS(h, targetAqGround, aqInfluence * 0.88);
    }
  }

  // Gentle flattened sunny ridge pads for each distant hillside Villa Rustica
  for (const site of DISTANT_VILLA_SITES) {
    const dv = Math.hypot(x - site.x, z - site.z);
    const padInf = 1.0 - smoothstepJS(6.2, 22.0, dv);
    if (padInf > 0.001) {
      h = lerpJS(h, site.targetGroundY, padInf * 0.92);
    }
  }

  // Keep gentle valley clearance beneath the 4 lowest cumulus cloud clusters
  for (const [cx, cz] of LOW_CLOUD_CENTERS) {
    const dc = Math.hypot(x - cx, z - cz);
    const cloudClear = 1.0 - smoothstepJS(10.0, 26.0, dc);
    if (cloudClear > 0.001 && h > 5.4) {
      h = lerpJS(h, 5.4, cloudClear * 0.82);
    }
  }

  // Clamp into natural [1.55m .. 15.4m] Campanian foothill envelope
  return Math.max(1.55, Math.min(15.4, h));
}

/**
 * Master seamless heightfield for Layer 1 (r = 53.0m .. 176.0m):
 * - r = 53.0m: -0.08m below sampleGladeField(x, z).height (completing tuck by r = 54.65m)
 * - r in [55.0, 58.0m]: 0.0000m exact sampleGladeField(x, z).height (< 0.014m triangulated match!)
 * - r in [58.0, 82.0m]: smoothstep blend into rolling Campanian foothills
 * - Inner 130x130 square corner guard so tucked inner corners (r up to 91.9m) never poke through
 * - r in [158.0, 176.0m]: gently curves down behind Ring A (r = 162.0m) so no outer rim ever shows!
 */
function sampleVistaSkirtHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const gladeH = sampleGladeField(x, z).height;

  // Exact stitch zone: -0.08m at r=53 -> 0.0000m across r in [54.65, 58.0m]
  const underTuck = -0.08 * (1.0 - smoothstepJS(53.0, 54.65, r));
  if (r <= 58.0) {
    return gladeH + underTuck;
  }

  const foothillBlend = smoothstepJS(58.0, 82.0, r);
  const foothillH = sampleRawCampanianFoothills(x, z);
  let y = lerpJS(gladeH, foothillH, foothillBlend);

  // Safety guard over the 4 corners of the inner 130x130m square (|x|,|z| <= 65, tucked by -1.45m)
  const boxCoord = Math.max(Math.abs(x), Math.abs(z));
  if (boxCoord < 68.0) {
    const cornerGuard = 1.0 - smoothstepJS(63.5, 68.0, boxCoord);
    const minSafeY = gladeH - 1.45 + 0.55;
    if (y < minSafeY) {
      y = lerpJS(y, minSafeY, cornerGuard);
    }
  }

  // Slight path depression along the southern country lane
  const roadW = sampleSouthRoadWeight(x, z, r);
  y -= roadW * 0.08;

  // Gently curve outer rim (r in [158, 176m]) behind the base of Ring A (r = 162m, base y = -9m)
  const rimTuck = smoothstepJS(158.0, 176.0, r);
  y = lerpJS(y, -4.6, rimTuck);

  return y;
}

const GLSL_SHARED_NOISE_AND_SKY = /* glsl */ `
  float gHash2(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float gNoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(gHash2(i), gHash2(i + vec2(1.0, 0.0)), f.x),
      mix(gHash2(i + vec2(0.0, 1.0)), gHash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float gFbm2(vec2 p) {
    return gNoise2(p) * 0.58 + gNoise2(p * 2.13 + 5.7) * 0.29 + gNoise2(p * 4.41 + 11.3) * 0.13;
  }

  float gFbmWind(vec2 p) {
    return gNoise2(p) * 0.62 + gNoise2(p * 2.13 + 5.7) * 0.38;
  }

  // Matches skyAndLighting.ts SKY_FRAG atmospheric gradient + solar scatter (without sun disk)
  vec3 evalSkyAtmosphere(vec3 worldPos, vec3 camPos, vec3 skyTop, vec3 skyHor, vec3 sunCol, vec3 sunDir) {
    vec3 dir = normalize(worldPos - camPos);
    float h = clamp(dir.y, -0.15, 1.0);
    float horizonCurve = pow(1.0 - clamp(h, 0.0, 1.0), 2.15);
    vec3 col = mix(skyTop, skyHor, horizonCurve);
    float lowMist = pow(1.0 - clamp(h, 0.0, 1.0), 6.5);
    col = mix(col, mix(skyHor, sunCol, 0.38), lowMist * 0.55);
    float sunCos = max(dot(dir, normalize(sunDir)), 0.0);
    float wideGlow = pow(sunCos, 2.6) * 0.42 * (0.45 + 0.55 * horizonCurve);
    col += sunCol * wideGlow;
    return col;
  }
`;

export function createRomanBackgroundVista(
  scene: THREE.Scene
): RomanBackgroundVistaSystem {
  const group = new THREE.Group();
  group.name = "TinyGladeCampanianVista";

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

  const uTime = { value: 0.0 };
  const uWind = { value: 1.0 };
  const uTimeOfDay = { value: 0.76 };
  const uSunDir = { value: new THREE.Vector3(-0.62, 0.31, -0.72).normalize() };
  const uSunColor = { value: new THREE.Color("#ff9e58") };
  const uSkyColor = { value: new THREE.Color("#8888c4") };
  const uSkyTop = { value: new THREE.Color("#6b6ca8") };
  const uSkyHorizon = { value: new THREE.Color("#eb9cb2") };
  const uFogColor = { value: new THREE.Color("#d99a9e") };
  const uSunIntensity = { value: 3.15 };

  // ============================================================================
  // LAYER 1: SEAMLESS ANNULAR 3D ROLLING CAMPANIAN VALLEY & FOOTHILLS SKIRT
  //          (r = 53.0m .. 176.0m, 480 angular x 96 radial segments -> < 1.4cm stitch!)
  // ============================================================================
  const ANG_SEGS = 480;
  const RAD_SEGS = 96;
  const R_INNER = 53.0;
  const R_OUTER = 176.0;

  const skirtVertCount = (ANG_SEGS + 1) * (RAD_SEGS + 1);
  const skirtPos = new Float32Array(skirtVertCount * 3);
  const skirtNorm = new Float32Array(skirtVertCount * 3);
  const skirtUv = new Float32Array(skirtVertCount * 2);
  const skirtGladeWeights = new Float32Array(skirtVertCount * 4);
  const skirtMeta = new Float32Array(skirtVertCount * 2); // [r, southRoadWeight]
  const skirtIndices = new Uint32Array(ANG_SEGS * RAD_SEGS * 6);

  // Concentrate fine ~0.34m radial rings across [53..59m] alongside 1.13m angular chords so
  // triangulated polar-to-Cartesian seam discrepancy stays < 0.017m across all 360 degrees!
  function radialCurve(vFrac: number): number {
    const shaped = 0.095 * vFrac + 0.905 * Math.pow(vFrac, 1.88);
    return R_INNER + (R_OUTER - R_INNER) * shaped;
  }

  for (let ir = 0; ir <= RAD_SEGS; ir++) {
    const vFrac = ir / RAD_SEGS;
    const r = radialCurve(vFrac);

    for (let ia = 0; ia <= ANG_SEGS; ia++) {
      // Exact wrap on seam column ia === ANG_SEGS
      const theta = ia === ANG_SEGS ? 0.0 : (ia / ANG_SEGS) * TWO_PI;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;

      const y = sampleVistaSkirtHeight(x, z);
      const s = sampleGladeField(x, z);
      const roadW = sampleSouthRoadWeight(x, z, r);

      // Smooth analytical finite-difference normal so the r=55..58m stitch has zero shading crease!
      const eps = r < 64.0 ? 0.35 : 0.75;
      const hxP = sampleVistaSkirtHeight(x + eps, z);
      const hxN = sampleVistaSkirtHeight(x - eps, z);
      const hzP = sampleVistaSkirtHeight(x, z + eps);
      const hzN = sampleVistaSkirtHeight(x, z - eps);
      const nx = -(hxP - hxN) / (2.0 * eps);
      const ny = 1.0;
      const nz = -(hzP - hzN) / (2.0 * eps);
      const nLen = Math.hypot(nx, ny, nz) || 1.0;

      const vi = ir * (ANG_SEGS + 1) + ia;
      skirtPos[vi * 3 + 0] = x;
      skirtPos[vi * 3 + 1] = y;
      skirtPos[vi * 3 + 2] = z;

      skirtNorm[vi * 3 + 0] = nx / nLen;
      skirtNorm[vi * 3 + 1] = ny / nLen;
      skirtNorm[vi * 3 + 2] = nz / nLen;

      skirtUv[vi * 2 + 0] = ia / ANG_SEGS;
      skirtUv[vi * 2 + 1] = vFrac;

      skirtGladeWeights[vi * 4 + 0] = s.pathWeight;
      skirtGladeWeights[vi * 4 + 1] = s.courtyardWeight;
      skirtGladeWeights[vi * 4 + 2] = s.wallClutterWeight;
      skirtGladeWeights[vi * 4 + 3] = s.clearingMask;

      skirtMeta[vi * 2 + 0] = r;
      skirtMeta[vi * 2 + 1] = roadW;
    }
  }

  let sIdx = 0;
  for (let ir = 0; ir < RAD_SEGS; ir++) {
    const row0 = ir * (ANG_SEGS + 1);
    const row1 = (ir + 1) * (ANG_SEGS + 1);
    for (let ia = 0; ia < ANG_SEGS; ia++) {
      const a = row0 + ia;
      const b = row0 + ia + 1;
      const c = row1 + ia;
      const d = row1 + ia + 1;
      // Upward (+Y) CCW winding: (b - a) = +Z, (c - a) = +X => (+Z) x (+X) = +Y
      skirtIndices[sIdx++] = a;
      skirtIndices[sIdx++] = b;
      skirtIndices[sIdx++] = c;
      skirtIndices[sIdx++] = b;
      skirtIndices[sIdx++] = d;
      skirtIndices[sIdx++] = c;
    }
  }

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute("position", new THREE.BufferAttribute(skirtPos, 3));
  skirtGeo.setAttribute("normal", new THREE.BufferAttribute(skirtNorm, 3));
  skirtGeo.setAttribute("uv", new THREE.BufferAttribute(skirtUv, 2));
  skirtGeo.setAttribute(
    "aGladeWeights",
    new THREE.BufferAttribute(skirtGladeWeights, 4)
  );
  skirtGeo.setAttribute("aVistaMeta", new THREE.BufferAttribute(skirtMeta, 2));
  skirtGeo.setIndex(new THREE.BufferAttribute(skirtIndices, 1));
  disposableGeos.push(skirtGeo);

  const skirtMat = new THREE.MeshStandardMaterial({
    color: "#557d34",
    roughness: 0.96,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 2,
  });
  disposableMats.push(skirtMat);

  skirtMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = uSunDir;
    shader.uniforms.uSunColor = uSunColor;
    shader.uniforms.uSkyTop = uSkyTop;
    shader.uniforms.uSkyHorizon = uSkyHorizon;
    shader.uniforms.uFogColor = uFogColor;
    shader.uniforms.uSunIntensity = uSunIntensity;
    shader.uniforms.uTimeOfDay = uTimeOfDay;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec4 aGladeWeights;
        attribute vec2 aVistaMeta;
        varying vec4 vGladeWeights;
        varying vec2 vVistaMeta;
        varying vec3 vTerrainWorld;
        varying vec3 vWorldNorm;
        `
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        vGladeWeights = aGladeWeights;
        vVistaMeta = aVistaMeta;
        vTerrainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec4 vGladeWeights;
        varying vec2 vVistaMeta;
        varying vec3 vTerrainWorld;
        varying vec3 vWorldNorm;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyHorizon;
        uniform vec3 uFogColor;
        uniform float uSunIntensity;
        uniform float uTimeOfDay;
        ${GLSL_SHARED_NOISE_AND_SKY}

        // Domain-warped Voronoi rural field parcels with distance-to-border for stone/hedgerow lines
        vec3 evalCountrysideParcel(vec2 xz) {
          vec2 warp = vec2(
            gFbm2(xz * 0.024 + vec2(3.1, -1.7)),
            gFbm2(xz * 0.024 + vec2(-5.4, 8.2))
          ) * 1.15;
          vec2 p = xz * 0.042 + warp;
          vec2 ip = floor(p);
          vec2 fp = fract(p);

          float d1 = 8.0;
          float d2 = 8.0;
          vec2 bestId = vec2(0.0);

          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 cell = ip + g;
              vec2 jitter = vec2(
                gHash2(cell + vec2(11.3, 47.1)),
                gHash2(cell + vec2(83.7, 19.9))
              ) * 0.78 + 0.11;
              vec2 diff = g + jitter - fp;
              float dist = length(diff);
              if (dist < d1) {
                d2 = d1;
                d1 = dist;
                bestId = cell;
              } else if (dist < d2) {
                d2 = dist;
              }
            }
          }

          float parcelSeed = gHash2(bestId + vec2(5.2, 13.8));
          float parcelAngle = gHash2(bestId + vec2(37.4, 91.6)) * 3.14159;
          float borderDist = d2 - d1;
          return vec3(parcelSeed, parcelAngle, borderDist);
        }
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float n1 = gNoise2(vTerrainWorld.xz * 0.28);
        float n2 = gNoise2(vTerrainWorld.xz * 2.4);
        float n3 = gNoise2(vTerrainWorld.xz * 14.0);
        float nGrit = gNoise2(vTerrainWorld.xz * 42.0);

        // 1. EXACT inner glade base formula matching foliageAndTerrain.ts lines 134-164 (zero seam!)
        vec3 grassLush = vec3(0.22, 0.40, 0.14);
        vec3 grassWarm = vec3(0.35, 0.49, 0.17);
        vec3 forestMoss = vec3(0.15, 0.28, 0.12);

        vec3 baseGrass = mix(grassLush, grassWarm, smoothstep(0.24, 0.78, n1 * 0.65 + n2 * 0.35));
        baseGrass *= (0.88 + 0.24 * n3);
        baseGrass = mix(forestMoss, baseGrass, vGladeWeights.w);

        vec3 yardDark = vec3(0.42, 0.35, 0.25);
        vec3 yardLight = vec3(0.56, 0.46, 0.34);
        vec3 yardCol = mix(yardDark, yardLight, n2 * 0.55 + n3 * 0.30 + nGrit * 0.15);
        vec3 innerCol = mix(baseGrass, yardCol, vGladeWeights.y * 0.88);

        vec3 pathCenter = mix(vec3(0.46, 0.38, 0.27), vec3(0.58, 0.48, 0.35), n2 * 0.5 + n3 * 0.3 + nGrit * 0.2);
        vec3 pathEdge = vec3(0.28, 0.40, 0.17);
        float pW = vGladeWeights.x;
        vec3 roadCol = mix(pathEdge, pathCenter, smoothstep(0.25, 0.78, pW));
        innerCol = mix(innerCol, roadCol, smoothstep(0.12, 0.62, pW));
        innerCol = mix(innerCol, vec3(0.20, 0.30, 0.13), vGladeWeights.z * 0.38);

        // 2. Painterly Mediterranean Countryside Patchwork across r in [66, 172m]
        float rVista = vVistaMeta.x;
        float patchBlend = smoothstep(64.5, 81.0, rVista);

        if (patchBlend > 0.001) {
          vec3 parcel = evalCountrysideParcel(vTerrainWorld.xz);
          float pSeed = parcel.x;
          float pAng = parcel.y;
          float bDist = parcel.z;

          vec2 furrowDir = vec2(cos(pAng), sin(pAng));
          vec2 furrowOrtho = vec2(-furrowDir.y, furrowDir.x);
          float furrowCoord = dot(vTerrainWorld.xz, furrowOrtho);
          float furrowWave = 0.5 + 0.5 * sin(furrowCoord * 3.6 + n1 * 2.2);
          float brushDab = gFbm2(vTerrainWorld.xz * 0.16);

          // 4 harmonious Campanian field types (Linear-sRGB calibrated to match glade moss/grass)
          vec3 woodlandSlope = mix(vec3(0.16, 0.30, 0.12), vec3(0.28, 0.42, 0.16), brushDab);
          vec3 goldenWheat = mix(vec3(0.39, 0.34, 0.13), vec3(0.54, 0.45, 0.18), 0.55 * brushDab + 0.45 * furrowWave);
          vec3 silverOlive = mix(vec3(0.21, 0.32, 0.18), vec3(0.33, 0.43, 0.25), 0.65 * brushDab + 0.35 * sin(vTerrainWorld.y * 2.4) * 0.5 + 0.18);
          vec3 ochreFallow = mix(vec3(0.31, 0.22, 0.14), vec3(0.43, 0.30, 0.19), 0.52 * brushDab + 0.48 * furrowWave);

          vec3 fieldCol = woodlandSlope;
          float slopeFlatness = smoothstep(0.84, 0.96, vWorldNorm.y);
          if (pSeed < 0.28) {
            fieldCol = mix(woodlandSlope, goldenWheat, slopeFlatness);
          } else if (pSeed < 0.56) {
            fieldCol = silverOlive;
          } else if (pSeed < 0.72) {
            fieldCol = mix(silverOlive, ochreFallow, slopeFlatness);
          } else {
            fieldCol = woodlandSlope;
          }

          // Subtle dry-stone maceria & hedgerow field boundaries between parcels
          float hedgeMask = 1.0 - smoothstep(0.018, 0.075, bDist);
          vec3 stoneOrHedge = mix(
            vec3(0.12, 0.22, 0.09),
            vec3(0.38, 0.33, 0.26),
            smoothstep(0.45, 0.75, n1)
          );
          fieldCol = mix(fieldCol, stoneOrHedge, hedgeMask * 0.62 * slopeFlatness);

          innerCol = mix(innerCol, fieldCol, patchBlend);
        }

        // 3. Winding southern Campanian country lane continuation beyond z < -58m
        float southRoadW = vVistaMeta.y;
        if (southRoadW > 0.005) {
          vec3 viaCol = mix(pathEdge, pathCenter, smoothstep(0.20, 0.72, southRoadW));
          innerCol = mix(innerCol, viaCol, smoothstep(0.08, 0.65, southRoadW));
        }

        diffuseColor.rgb = innerCol;
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        float rOut = vVistaMeta.x;
        float vistaGrade = smoothstep(66.0, 96.0, rOut);
        if (vistaGrade > 0.001) {
          float duskDim = smoothstep(0.65, 2.2, uSunIntensity);
          float sunWrap = clamp(dot(normalize(vWorldNorm), normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
          gl_FragColor.rgb += uSunColor * (0.045 * pow(sunWrap, 1.6) * duskDim * vistaGrade);

          float duskWarmth = smoothstep(0.62, 0.82, uTimeOfDay) * (1.0 - smoothstep(0.84, 0.94, uTimeOfDay));
          vec3 skyAtmo = evalSkyAtmosphere(vTerrainWorld, cameraPosition, uSkyTop, uSkyHorizon, uSunColor, uSunDir);
          vec3 valleyMistCol = mix(uFogColor, skyAtmo, 0.58 + 0.10 * duskWarmth);
          float mistRamp = smoothstep(108.0, 160.0, rOut);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, valleyMistCol, mistRamp * 0.86);
        }

        // Skip ContactAOShader (base.a >= 0.6) across the vista so distant ridges never get dark AO lines
        gl_FragColor.a = 0.25;
        `
      );
  };

  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.name = "CampanianValleySkirt";
  skirtMesh.receiveShadow = false;
  skirtMesh.castShadow = false;
  group.add(skirtMesh);

  // ============================================================================
  // LAYER 2A: DISTANT MINIATURE MEDITERRANEAN GROVES (r = 46m .. 138m)
  //           Stone Pines, Double-Row Cypresses, Silvery Olives & Golden Oaks
  // ============================================================================
  const treeRng = mulberry32(202679);
  const vistaLeafTex = createBrushLeafTexture();
  disposableTexs.push(vistaLeafTex);

  type DistantTreeKind = "stonePine" | "cypress" | "olive" | "goldenOak" | "oak";

  interface DistantTreeSpec {
    x: number;
    y: number;
    z: number;
    scale: number;
    kind: DistantTreeKind;
  }

  const distantTrees: DistantTreeSpec[] = [];

  function isSightlineClearForTree(tx: number, tz: number): boolean {
    const r = Math.hypot(tx, tz);
    if (r < 45.6 || r > 139.0) return false;

    // Keep the winding southern country lane clear
    if (tz < -48.0 && distToSouthCountryRoad(tx, tz) < 2.25) return false;

    // Keep both Aqua Campana spans & their NE / NNW-WNW sightline corridors crystal-clear
    for (const span of AQUEDUCT_SPANS) {
      const aqD = distToSegment2D(
        tx,
        tz,
        span.start[0],
        span.start[1],
        span.end[0],
        span.end[1]
      );
      if (aqD.dist < 9.5) return false;
    }
    const az = Math.atan2(tx, tz);
    // Avoid tall trees directly in front of the NE aqueduct span (r in [56, 104m], az in [28..49 deg])
    if (r > 56.0 && r < 104.0 && az > 0.48 && az < 0.86) return false;
    // Keep the hero NNW / WNW aqueduct sightline corridor unobstructed across Clearing, Porta, Crops & Workshops
    if (tz > 24.0 && r > 45.6 && r < 85.5 && az > -1.03 && az < -0.02) {
      return false;
    }

    // Keep immediate courtyard/facade pad clear around each distant hillside Villa Rustica
    for (const site of DISTANT_VILLA_SITES) {
      if (Math.hypot(tx - site.x, tz - site.z) < 9.8) return false;
    }

    // Keep clear of low cloud centers
    for (const [cx, cz] of LOW_CLOUD_CENTERS) {
      if (Math.hypot(tx - cx, tz - cz) < 12.0) return false;
    }

    return true;
  }

  function addDistantTree(
    tx: number,
    tz: number,
    scale: number,
    kind: DistantTreeKind,
    minSpacing: number
  ): boolean {
    for (const other of distantTrees) {
      if (Math.hypot(tx - other.x, tz - other.z) < minSpacing) return false;
    }
    const r = Math.hypot(tx, tz);
    const y = r <= 54.0 ? sampleGladeField(tx, tz).height : sampleVistaSkirtHeight(tx, tz);
    distantTrees.push({ x: tx, y, z: tz, scale, kind });
    return true;
  }

  // 1. Poetic double-row Italian cypress avenues along the winding southern country lane
  for (let i = 3; i < VISTA_SOUTH_ROAD_PTS.length - 4; i += 2) {
    const [ax, az] = VISTA_SOUTH_ROAD_PTS[i];
    const [bx, bz] = VISTA_SOUTH_ROAD_PTS[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz) || 1.0;
    const nx = -dz / len;
    const nz = dx / len;
    for (const side of [-1, 1]) {
      const cx = ax + nx * side * (2.85 + (treeRng() - 0.5) * 0.35);
      const cz = az + nz * side * (2.85 + (treeRng() - 0.5) * 0.35);
      if (Math.hypot(cx, cz) > 61.0 && Math.hypot(cx, cz) < 134.0) {
        addDistantTree(cx, cz, 0.88 + treeRng() * 0.28, "cypress", 2.4);
      }
    }
  }

  // 2. Cypress sentinels & hero umbrella stone pines flanking each distant Villa Rustica & Aqueduct abutments
  for (const site of DISTANT_VILLA_SITES) {
    const c = Math.cos(site.yaw);
    const s = Math.sin(site.yaw);
    const sentinels: [number, number, DistantTreeKind, number][] = [
      [-8.4, -3.2, "cypress", 1.02],
      [-7.2, -5.8, "cypress", 0.94],
      [8.8, -2.6, "cypress", 0.98],
      [10.2, 4.5, "stonePine", 1.18],
      [-10.6, 5.2, "olive", 0.95],
    ];
    for (const [lx, lz, kind, sc] of sentinels) {
      const wx = site.x + lx * c - lz * s;
      const wz = site.z + lx * s + lz * c;
      const y = sampleVistaSkirtHeight(wx, wz);
      distantTrees.push({ x: wx, y, z: wz, scale: sc * site.scale, kind });
    }
  }

  // Frame Aqua Campana's NE & NNW/WNW hill shoulders with stately umbrella stone pines & cypresses,
  // plus gently depressed low olive groves nestled deep in the NNW valley saddle well below the arches
  const aqueductFramers: [number, number, DistantTreeKind, number][] = [
    // NE span hill-shoulder framers
    [35.5, 94.5, "stonePine", 1.28],
    [31.8, 90.2, "cypress", 1.08],
    [33.4, 87.6, "cypress", 0.98],
    [90.5, 59.8, "stonePine", 1.32],
    [93.2, 64.5, "cypress", 1.06],
    // NNW / WNW span hill-shoulder framers & low valley-floor olives (crown tops < 9.8m vs impostY = 14.45m!)
    [-73.8, 42.5, "stonePine", 1.24],
    [-75.4, 46.2, "cypress", 1.04],
    [1.6, 68.4, "cypress", 1.02],
    [4.2, 67.2, "stonePine", 1.18],
    [-46.5, 48.2, "olive", 0.62],
    [-33.5, 51.8, "olive", 0.58],
    [-21.0, 55.4, "olive", 0.58],
  ];
  for (const [fx, fz, kind, sc] of aqueductFramers) {
    addDistantTree(fx, fz, sc, kind, 2.2);
  }

  // 3. Bridging woodland ring (r = 46..68m) + outer Mediterranean groves (r = 68..136m) up to ~232 trees
  for (let attempt = 0; attempt < 2600 && distantTrees.length < 232; attempt++) {
    const ang = treeRng() * TWO_PI;
    const isBridgeBand = distantTrees.length < 126;
    const r = isBridgeBand
      ? 46.2 + Math.pow(treeRng(), 0.85) * 23.5
      : 67.5 + Math.pow(treeRng(), 0.78) * 68.5;

    const tx = Math.cos(ang) * r;
    const tz = Math.sin(ang) * r;
    if (!isSightlineClearForTree(tx, tz)) continue;

    // Cluster organically using low-frequency grove noise so sunny fields alternate with woodland copses
    const groveMask = valueNoise2D(tx * 0.045 + 11.2, tz * 0.045 - 6.8);
    if (!isBridgeBand && groveMask < 0.36) continue;

    const uKind = treeRng();
    let kind: DistantTreeKind = "stonePine";
    if (isBridgeBand) {
      if (uKind < 0.30) kind = "oak";
      else if (uKind < 0.52) kind = "goldenOak";
      else if (uKind < 0.74) kind = "stonePine";
      else if (uKind < 0.88) kind = "olive";
      else kind = "cypress";
    } else {
      if (uKind < 0.36) kind = "stonePine";
      else if (uKind < 0.62) kind = "olive";
      else if (uKind < 0.82) kind = "cypress";
      else kind = "goldenOak";
    }

    const baseScale = isBridgeBand
      ? 0.96 + treeRng() * 0.42
      : 0.92 + treeRng() * 0.48;
    const minDist = kind === "cypress" ? 2.8 : isBridgeBand ? 4.4 : 5.4;
    addDistantTree(tx, tz, baseScale, kind, minDist);
  }

  const VISTA_TREE_PALETTES: Record<
    DistantTreeKind,
    { lit: string; mid: string; shade: string }
  > = {
    stonePine: { lit: "#7ca348", mid: "#3e6834", shade: "#213d29" },
    cypress: { lit: "#6c9442", mid: "#385e31", shade: "#1d3625" },
    olive: { lit: "#98b06c", mid: "#5c7849", shade: "#2d442f" },
    goldenOak: { lit: "#e0ba56", mid: "#96983d", shade: "#48582b" },
    oak: { lit: "#acc454", mid: "#5f883a", shade: "#2b4c30" },
  };

  interface VistaPuff {
    cx: number;
    cy: number;
    cz: number;
    treeCenter: THREE.Vector3;
    rx: number;
    ry: number;
    rz: number;
    colorLit: THREE.Color;
    colorMid: THREE.Color;
    colorShade: THREE.Color;
  }

  const vistaPuffs: VistaPuff[] = [];
  const trunkGeos: THREE.BufferGeometry[] = [];

  for (const t of distantTrees) {
    const pal = VISTA_TREE_PALETTES[t.kind];
    const hShift = (treeRng() - 0.5) * 0.026;
    const litCol = new THREE.Color(pal.lit).offsetHSL(hShift, 0, 0);
    const midCol = new THREE.Color(pal.mid).offsetHSL(hShift, 0, 0);
    const shadeCol = new THREE.Color(pal.shade).offsetHSL(hShift, 0, 0);

    const trunkH =
      t.kind === "stonePine"
        ? 6.1 * t.scale
        : t.kind === "cypress"
        ? 4.2 * t.scale
        : t.kind === "olive"
        ? 2.25 * t.scale
        : 2.85 * t.scale;
    const trunkR = (t.kind === "cypress" ? 0.18 : t.kind === "stonePine" ? 0.31 : 0.27) * t.scale;

    const cyl = new THREE.CylinderGeometry(trunkR * 0.55, trunkR * 1.15, trunkH, 6, 2);
    const leanX = (treeRng() - 0.5) * 0.14;
    const leanZ = (treeRng() - 0.5) * 0.14;
    const cPos = cyl.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < cPos.count; vi++) {
      const vy = cPos.getY(vi) + trunkH * 0.5;
      const frac = vy / trunkH;
      cPos.setX(vi, cPos.getX(vi) + Math.sin(frac * 2.1) * leanX * trunkH * 0.24 + t.x);
      cPos.setY(vi, vy + t.y - 0.25);
      cPos.setZ(vi, cPos.getZ(vi) + Math.cos(frac * 1.9) * leanZ * trunkH * 0.24 + t.z);
    }
    cyl.computeVertexNormals();
    trunkGeos.push(cyl);

    if (t.kind === "cypress") {
      const tCenter = new THREE.Vector3(t.x, t.y + 3.1 * t.scale, t.z);
      for (let k = 0; k < 5; k++) {
        const u = k / 4;
        const rPuff = (0.96 - u * 0.58) * t.scale;
        const py = t.y + (1.45 + u * 3.95) * t.scale;
        vistaPuffs.push({
          cx: t.x,
          cy: py,
          cz: t.z,
          treeCenter: tCenter,
          rx: rPuff,
          ry: rPuff * 1.24,
          rz: rPuff,
          colorLit: litCol,
          colorMid: midCol,
          colorShade: shadeCol,
        });
      }
    } else if (t.kind === "stonePine") {
      // Broad flat-topped Mediterranean Pinus pinea umbrella crown
      const crownY = t.y + trunkH + 0.52 * t.scale;
      const tCenter = new THREE.Vector3(t.x, crownY - 0.45 * t.scale, t.z);
      const domePuffs = 7;
      for (let k = 0; k < domePuffs; k++) {
        const isTop = k === 0;
        const ang = ((k - 1) / (domePuffs - 1)) * TWO_PI;
        const radOff = isTop ? 0.0 : 2.05 * t.scale;
        const px = t.x + Math.cos(ang) * radOff;
        const pz = t.z + Math.sin(ang) * radOff;
        const py = crownY + (isTop ? 0.56 : 0.04) * t.scale;
        const rx = (isTop ? 2.45 : 1.95) * t.scale;
        const ry = (isTop ? 1.06 : 0.84) * t.scale;
        vistaPuffs.push({
          cx: px,
          cy: py,
          cz: pz,
          treeCenter: tCenter,
          rx,
          ry,
          rz: rx,
          colorLit: litCol,
          colorMid: midCol,
          colorShade: shadeCol,
        });
      }
    } else {
      const spread = t.kind === "olive" ? 1.12 : 1.0;
      const crownBaseY = t.y + trunkH + 0.48 * t.scale;
      const tCenter = new THREE.Vector3(t.x, crownBaseY + 0.35 * t.scale, t.z);
      const subOffsets: [number, number, number, number][] = [
        [0.0, 0.96, 0.0, 1.72],
        [-1.08 * spread, 0.22, 0.48 * spread, 1.46],
        [1.06 * spread, 0.25, 0.44 * spread, 1.44],
        [0.12, 0.18, -1.04 * spread, 1.48],
        [-0.72 * spread, 0.44, -0.74 * spread, 1.34],
      ];
      for (const [ox, oy, oz, rBase] of subOffsets) {
        const px = t.x + (ox + (treeRng() - 0.5) * 0.28) * t.scale;
        const py = crownBaseY + oy * t.scale;
        const pz = t.z + (oz + (treeRng() - 0.5) * 0.28) * t.scale;
        const rr = rBase * t.scale * (0.92 + treeRng() * 0.16);
        vistaPuffs.push({
          cx: px,
          cy: py,
          cz: pz,
          treeCenter: tCenter,
          rx: rr * spread,
          ry: rr * (t.kind === "olive" ? 0.78 : 0.90),
          rz: rr * spread,
          colorLit: litCol,
          colorMid: midCol,
          colorShade: shadeCol,
        });
      }
    }
  }

  const mergedVistaTrunkGeo = mergeIndexedGeometries(trunkGeos);
  disposableGeos.push(mergedVistaTrunkGeo);

  const vistaTrunkMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir,
      uSunColor,
      uSkyColor,
      uSkyTop,
      uSkyHorizon,
      uFogColor,
      uSunIntensity,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uFogColor;
      uniform float uSunIntensity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      ${GLSL_SHARED_NOISE_AND_SKY}

      void main() {
        vec3 barkBase = vec3(0.115, 0.068, 0.042);
        float ndl = clamp(dot(normalize(vWorldNorm), normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
        float duskDim = smoothstep(0.65, 2.2, uSunIntensity);
        float dayExp = mix(0.24, 1.02, duskDim);
        vec3 lit = barkBase * mix(uSkyColor * 0.95, uSunColor * 1.35 + vec3(0.35), ndl * duskDim) * dayExp;

        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * 0.0072, 2.0));
        vec3 col = mix(lit, uFogColor, clamp(fogF, 0.0, 0.86));

        float rOut = length(vWorldPos.xz);
        vec3 skyAtmo = evalSkyAtmosphere(vWorldPos, cameraPosition, uSkyTop, uSkyHorizon, uSunColor, uSunDir);
        col = mix(col, mix(uFogColor, skyAtmo, 0.58), smoothstep(108.0, 158.0, rOut) * 0.84);

        gl_FragColor = vec4(col, 0.25);
      }
    `,
  });
  disposableMats.push(vistaTrunkMat);

  const vistaTrunkMesh = new THREE.Mesh(mergedVistaTrunkGeo, vistaTrunkMat);
  vistaTrunkMesh.name = "DistantMediterraneanTrunks";
  vistaTrunkMesh.frustumCulled = false;
  group.add(vistaTrunkMesh);

  const CARDS_PER_VISTA_PUFF = 11;
  const totalVistaCards = vistaPuffs.length * CARDS_PER_VISTA_PUFF;
  const vistaCardGeo = new THREE.PlaneGeometry(1.0, 1.0);
  disposableGeos.push(vistaCardGeo);

  const aCardAnchor = new Float32Array(totalVistaCards * 3);
  const aTreeCenter = new Float32Array(totalVistaCards * 3);
  const aCardParams = new Float32Array(totalVistaCards * 3);
  const aColLit = new Float32Array(totalVistaCards * 3);
  const aColMid = new Float32Array(totalVistaCards * 3);
  const aColShade = new Float32Array(totalVistaCards * 3);

  let vcIdx = 0;
  for (const pf of vistaPuffs) {
    for (let k = 0; k < CARDS_PER_VISTA_PUFF; k++) {
      const theta = k * 2.3999632 + (treeRng() - 0.5) * 0.34;
      const u =
        ((k + 0.5) / CARDS_PER_VISTA_PUFF) * 2.0 -
        1.0 +
        (treeRng() - 0.5) * 0.16;
      const clampedU = Math.max(-0.98, Math.min(0.98, u));
      const s = Math.sqrt(Math.max(0.0, 1.0 - clampedU * clampedU));
      const shell = 0.50 + 0.50 * Math.pow(treeRng(), 0.55);

      const lx = pf.cx + Math.cos(theta) * s * pf.rx * shell;
      const ly = pf.cy + clampedU * pf.ry * shell;
      const lz = pf.cz + Math.sin(theta) * s * pf.rz * shell;

      const cardSize = Math.max(pf.rx, pf.ry) * (0.94 + treeRng() * 0.32);
      aCardAnchor[vcIdx * 3 + 0] = lx;
      aCardAnchor[vcIdx * 3 + 1] = ly;
      aCardAnchor[vcIdx * 3 + 2] = lz;

      aTreeCenter[vcIdx * 3 + 0] = pf.treeCenter.x;
      aTreeCenter[vcIdx * 3 + 1] = pf.treeCenter.y;
      aTreeCenter[vcIdx * 3 + 2] = pf.treeCenter.z;

      aCardParams[vcIdx * 3 + 0] = cardSize;
      aCardParams[vcIdx * 3 + 1] = treeRng() * TWO_PI;
      aCardParams[vcIdx * 3 + 2] = treeRng() * 100.0;

      aColLit[vcIdx * 3 + 0] = pf.colorLit.r;
      aColLit[vcIdx * 3 + 1] = pf.colorLit.g;
      aColLit[vcIdx * 3 + 2] = pf.colorLit.b;

      aColMid[vcIdx * 3 + 0] = pf.colorMid.r;
      aColMid[vcIdx * 3 + 1] = pf.colorMid.g;
      aColMid[vcIdx * 3 + 2] = pf.colorMid.b;

      aColShade[vcIdx * 3 + 0] = pf.colorShade.r;
      aColShade[vcIdx * 3 + 1] = pf.colorShade.g;
      aColShade[vcIdx * 3 + 2] = pf.colorShade.b;
      vcIdx++;
    }
  }

  vistaCardGeo.setAttribute(
    "aCardAnchor",
    new THREE.InstancedBufferAttribute(aCardAnchor, 3)
  );
  vistaCardGeo.setAttribute(
    "aTreeCenter",
    new THREE.InstancedBufferAttribute(aTreeCenter, 3)
  );
  vistaCardGeo.setAttribute(
    "aCardParams",
    new THREE.InstancedBufferAttribute(aCardParams, 3)
  );
  vistaCardGeo.setAttribute(
    "aColLit",
    new THREE.InstancedBufferAttribute(aColLit, 3)
  );
  vistaCardGeo.setAttribute(
    "aColMid",
    new THREE.InstancedBufferAttribute(aColMid, 3)
  );
  vistaCardGeo.setAttribute(
    "aColShade",
    new THREE.InstancedBufferAttribute(aColShade, 3)
  );

  const vistaFoliageMat = new THREE.ShaderMaterial({
    uniforms: {
      uLeafMap: { value: vistaLeafTex },
      uTime,
      uWind,
      uSunDir,
      uSunColor,
      uSkyColor,
      uSkyTop,
      uSkyHorizon,
      uFogColor,
      uSunIntensity,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCardAnchor;
      attribute vec3 aTreeCenter;
      attribute vec3 aCardParams;
      attribute vec3 aColLit;
      attribute vec3 aColMid;
      attribute vec3 aColShade;

      uniform float uTime;
      uniform float uWind;
      ${GLSL_SHARED_NOISE_AND_SKY}

      varying vec2 vUv;
      varying vec3 vCrownNormal;
      varying vec3 vWorldPos;
      varying vec3 vColLit;
      varying vec3 vColMid;
      varying vec3 vColShade;
      varying float vOuterShell;

      void main() {
        vUv = uv;
        vColLit = aColLit;
        vColMid = aColMid;
        vColShade = aColShade;

        float cardSize = aCardParams.x;
        float roll = aCardParams.y;
        float phase = aCardParams.z;

        vec2 windDir = normalize(vec2(0.84, 0.54));
        float gust = smoothstep(0.42, 0.86, gFbmWind(aCardAnchor.xz * 0.065 - windDir * uTime * 0.68)) * uWind;
        float flutter = sin(uTime * (2.2 + fract(phase * 0.17) * 1.8) + phase) * (0.02 + 0.08 * gust);
        vec3 anchor = aCardAnchor + vec3(flutter, flutter * 0.35, flutter * 0.6);

        float c = cos(roll + flutter * 0.4);
        float s = sin(roll + flutter * 0.4);
        vec2 rotPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * cardSize;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        vec3 worldPos = anchor + camRight * rotPos.x + camUp * rotPos.y;
        vWorldPos = worldPos;

        vec3 crownVec = worldPos - aTreeCenter;
        vOuterShell = clamp(length(crownVec) / 3.4, 0.0, 1.0);
        vCrownNormal = normalize(crownVec);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLeafMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uFogColor;
      uniform float uSunIntensity;

      varying vec2 vUv;
      varying vec3 vCrownNormal;
      varying vec3 vWorldPos;
      varying vec3 vColLit;
      varying vec3 vColMid;
      varying vec3 vColShade;
      varying float vOuterShell;
      ${GLSL_SHARED_NOISE_AND_SKY}

      void main() {
        vec4 tex = texture2D(uLeafMap, vUv);
        if (tex.a < 0.52) discard;

        vec3 N = normalize(vCrownNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Identical wrapped spherical-crown shading to foliageAndTerrain.ts so r=46..55m matches 100%!
        float ndl = dot(N, L) * 0.5 + 0.5;
        float topBias = clamp(N.y * 0.35 + 0.35, 0.0, 0.7);
        float lightFactor = clamp(ndl * 0.78 + topBias * 0.32, 0.0, 1.0);

        float leafStroke = (tex.r - 0.72) * 0.55;
        lightFactor = clamp(lightFactor + leafStroke * 0.32, 0.0, 1.0);

        vec3 col = mix(vColShade, vColMid, smoothstep(0.08, 0.56, lightFactor));
        col = mix(col, vColLit, smoothstep(0.50, 0.94, lightFactor));

        float duskDim = smoothstep(0.65, 2.2, uSunIntensity);
        float dayExposure = mix(0.22, 1.04, duskDim);
        vec3 envTint = mix(uSkyColor * 0.92, mix(vec3(1.0), uSunColor * 1.15, 0.52), smoothstep(0.25, 0.85, lightFactor) * duskDim);
        col *= envTint * dayExposure;

        float backScatter = pow(clamp(dot(-V, L), 0.0, 1.0), 2.4) * smoothstep(0.32, 0.98, vOuterShell);
        col += uSunColor * backScatter * 0.45 * duskDim;

        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * 0.0072, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 0.86));

        float rOut = length(vWorldPos.xz);
        vec3 skyAtmo = evalSkyAtmosphere(vWorldPos, cameraPosition, uSkyTop, uSkyHorizon, uSunColor, uSunDir);
        col = mix(col, mix(uFogColor, skyAtmo, 0.58), smoothstep(108.0, 156.0, rOut) * 0.82);

        gl_FragColor = vec4(col, 0.25);
      }
    `,
  });
  disposableMats.push(vistaFoliageMat);

  const vistaFoliageMesh = new THREE.InstancedMesh(
    vistaCardGeo,
    vistaFoliageMat,
    totalVistaCards
  );
  vistaFoliageMesh.name = "DistantMediterraneanCanopies";
  vistaFoliageMesh.frustumCulled = false;
  const identMat = new THREE.Matrix4();
  for (let i = 0; i < totalVistaCards; i++) {
    vistaFoliageMesh.setMatrixAt(i, identMat);
  }
  vistaFoliageMesh.instanceMatrix.needsUpdate = true;
  group.add(vistaFoliageMesh);

  // ============================================================================
  // LAYER 2B: ICONIC DISTANT 3D ROMAN COUNTRYSIDE LANDMARKS
  //           - Aqua Campana (NE & NNW/WNW Multi-Arch Stone Aqueduct Spans)
  //           - 3 Neighboring Hillside Villae Rusticae & Watchtowers
  // ============================================================================
  const landmarkParts: LandmarkGeoPart[] = [];

  for (const span of AQUEDUCT_SPANS) {
    buildAquaCampanaAqueduct(landmarkParts, span);
  }
  for (const site of DISTANT_VILLA_SITES) {
    buildDistantVillaRustica(landmarkParts, site);
  }

  const landmarksGeo = mergeLandmarkParts(landmarkParts);
  disposableGeos.push(landmarksGeo);

  const landmarksMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir,
      uSunColor,
      uSkyColor,
      uSkyTop,
      uSkyHorizon,
      uFogColor,
      uSunIntensity,
      uTimeOfDay,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec2 aSurfMeta; // [matKind: 0=stone, 1=stucco, 2=terracotta, 3=window; vy=ao/height]
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vBaseCol;
      varying vec2 vSurfMeta;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        vBaseCol = aColor;
        vSurfMeta = aSurfMeta;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uFogColor;
      uniform float uSunIntensity;
      uniform float uTimeOfDay;

      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vBaseCol;
      varying vec2 vSurfMeta;
      ${GLSL_SHARED_NOISE_AND_SKY}

      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 L = normalize(uSunDir);

        float matKind = vSurfMeta.x;
        float baseAo = clamp(vSurfMeta.y, 0.55, 1.08);
        vec3 albedo = vBaseCol * baseAo;

        // Subtle Tiny Glade painterly mineral / limewash / terracotta tile variation
        float mottling = gFbm2(vWorldPos.xz * 0.85 + vWorldPos.y * 0.65);
        if (matKind < 0.5) {
          // Travertine & tufa stone masonry courses
          float course = 0.5 + 0.5 * sin(vWorldPos.y * 5.8 + mottling * 1.4);
          albedo *= 0.88 + 0.22 * mottling + 0.06 * course;
        } else if (matKind < 1.5) {
          // Warm cream-ochre limewash plaster
          albedo *= 0.92 + 0.16 * mottling;
        } else if (matKind < 2.5) {
          // Sun-baked Roman terracotta tegulae & imbrices
          float tileRib = 0.5 + 0.5 * sin((vWorldPos.x + vWorldPos.z) * 7.5);
          albedo *= 0.88 + 0.18 * mottling + 0.09 * tileRib;
        }

        float ndl = clamp(dot(N, L), 0.0, 1.0);
        float wrapNdl = clamp(dot(N, L) * 0.45 + 0.55, 0.0, 1.0);
        float skyUp = clamp(N.y * 0.4 + 0.6, 0.25, 1.0);
        float duskDim = smoothstep(0.65, 2.2, uSunIntensity);

        vec3 sunTerm = uSunColor * (ndl * 0.72 + wrapNdl * 0.28) * (0.32 + 0.78 * duskDim);
        vec3 skyTerm = uSkyColor * skyUp * mix(0.42, 0.58, duskDim);
        vec3 lit = albedo * (sunTerm + skyTerm);

        // Cozy warm oil-lamp window glow in distant hillside villas during Dusk / late Sunset!
        if (matKind > 2.5) {
          float lampOn = smoothstep(0.74, 0.90, uTimeOfDay);
          vec3 darkShutter = albedo * (skyTerm * 0.65);
          vec3 warmPane = vec3(1.15, 0.58, 0.18) * (0.45 + 0.85 * lampOn);
          lit = mix(darkShutter, warmPane, 0.22 + 0.78 * lampOn);
        }

        // Exact aerial-perspective haze matching the Campanian foothills beneath
        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * 0.0072, 2.0));
        vec3 col = mix(lit, uFogColor, clamp(fogF, 0.0, 0.84));

        float rOut = length(vWorldPos.xz);
        vec3 skyAtmo = evalSkyAtmosphere(vWorldPos, cameraPosition, uSkyTop, uSkyHorizon, uSunColor, uSunDir);
        col = mix(col, mix(uFogColor, skyAtmo, 0.55), smoothstep(106.0, 156.0, rOut) * 0.78);

        gl_FragColor = vec4(col, 0.25);
      }
    `,
  });
  disposableMats.push(landmarksMat);

  const landmarksMesh = new THREE.Mesh(landmarksGeo, landmarksMat);
  landmarksMesh.name = "DistantRomanLandmarks";
  group.add(landmarksMesh);

  // ============================================================================
  // LAYER 3: THREE CONCENTRIC CURVED 2D / 2.5D PAINTERLY PARALLAX HILL RINGS
  //          Ring A (r = 162m), Ring B (r = 192m), Ring C (r = 222m < sky 255m!)
  // ============================================================================
  const RING_ANG_COLS = 192;
  const RING_VERT_ROWS = 10;

  // Periodic smooth ridge profile helper sampled on the unit circle (zero 0/2PI seam!)
  function evalRingACrest(theta: number): number {
    const ux = Math.cos(theta);
    const uz = Math.sin(theta);
    const az = Math.atan2(ux, uz); // 0 = +Z (North), +PI/2 = +X (East)

    const n1 = fbm2D(ux * 2.35 + 4.1, uz * 2.35 - 1.9, 4);
    const n2 = fbm2D(ux * 5.2 - 7.3, uz * 5.2 + 3.4, 3);

    // Gentle scenic saddle in NNE (+15..+48 deg) and SSW (-165 deg) to frame Vesuvius & valley
    const nneWindow = Math.exp(-Math.pow(az - 0.55, 2.0) / 0.18);
    const sswDip = Math.exp(-Math.pow(Math.sin((az + 2.85) * 0.5), 2.0) / 0.16);

    let crest = 17.2 + n1 * 4.4 + n2 * 1.65 - nneWindow * 3.2 - sswDip * 3.6;
    crest = Math.max(11.6, Math.min(22.8, crest));

    // Guarantee Ring A ALWAYS rises at least +5.8m above the 3D skirt at r = 162m!
    const skirtAt162 = sampleVistaSkirtHeight(ux * 162.0, uz * 162.0);
    return Math.max(crest, skirtAt162 + 5.8);
  }

  function evalRingBCrest(theta: number): number {
    const ux = Math.cos(theta);
    const uz = Math.sin(theta);
    const az = Math.atan2(ux, uz);

    // Phase-shifted Apennine foothills & dramatic Lattari limestone escarpments
    const n1 = fbm2D(ux * 2.85 - 11.4, uz * 2.85 + 8.7, 4);
    const n2 = fbm2D(ux * 6.4 + 2.6, uz * 6.4 - 9.1, 3);
    const ridged = 1.0 - Math.abs(fbm2D(ux * 3.6 + 15.2, uz * 3.6 - 4.8, 3));

    const lattariBoost = Math.exp(-Math.pow(az - 1.35, 2.0) / 0.28) * 4.8;
    const vesuviusFrameDip = Math.exp(-Math.pow(az - 0.36, 2.0) / 0.11) * 4.2;

    const crest =
      22.8 + n1 * 5.2 + n2 * 1.8 + ridged * 3.4 + lattariBoost - vesuviusFrameDip;
    return Math.max(16.4, Math.min(31.8, crest));
  }

  function evalRingCCrest(theta: number): number {
    const ux = Math.cos(theta);
    const uz = Math.sin(theta);
    const az = Math.atan2(ux, uz); // 0 = +Z (North), +0.26..+0.48 rad = NNE

    const n1 = fbm2D(ux * 2.5 + 21.7, uz * 2.5 - 14.3, 4);
    const n2 = fbm2D(ux * 5.8 - 6.1, uz * 5.8 + 19.2, 3);
    const ridged = Math.pow(
      1.0 - Math.abs(fbm2D(ux * 3.9 - 18.5, uz * 3.9 + 7.1, 3)),
      1.5
    );

    let crest = 24.8 + n1 * 4.6 + n2 * 1.6 + ridged * 4.2;

    // Iconic Ancient Pre-79 AD Somma-Vesuvius Twin-Ridge Silhouette in NNE (az ~ +8..+35 deg)!
    // Main Vesuvius cone at az = +0.255 rad (+14.6 deg) + Mount Somma caldera scarp at az = +0.465 rad (+26.6 deg)
    const dVes = az - 0.255;
    const vesuviusCone =
      15.8 * Math.exp(-(dVes * dVes) / 0.0145) +
      4.5 * Math.exp(-(dVes * dVes) / 0.065);
    const dSomma = az - 0.465;
    const sommaWidth = dSomma < 0.0 ? 0.0042 : 0.019; // Steep inner Atrio scarp, sweeping outer flank!
    const sommaRidge = 11.4 * Math.exp(-(dSomma * dSomma) / sommaWidth);

    const twinMassif = Math.max(vesuviusCone, sommaRidge * 0.96 + vesuviusCone * 0.22);
    if (twinMassif > 0.2) {
      const craterMicro = fbm2D(ux * 14.0, uz * 14.0, 2) * 0.55;
      crest = Math.max(crest, 24.2 + twinMassif + craterMicro);
    }

    return Math.max(20.2, Math.min(41.8, crest));
  }

  interface HillRingConfig {
    name: string;
    radius: number;
    conicalTilt: number;
    baseY: number;
    aerialBlend: number;
    rimStrength: number;
    shadeHex: string;
    litHex: string;
    evalCrest: (theta: number) => number;
    evalMistBaseY: (theta: number) => number;
    mistSpan: number;
  }

  const ringConfigs: HillRingConfig[] = [
    {
      name: "VistaParallaxRingA_NearOliveRidges",
      radius: 162.0,
      conicalTilt: 3.2,
      baseY: -9.0,
      aerialBlend: 0.44,
      rimStrength: 0.24,
      shadeHex: "#395238",
      litHex: "#8d9c4e",
      evalCrest: evalRingACrest,
      evalMistBaseY: (theta) =>
        sampleVistaSkirtHeight(Math.cos(theta) * 162.0, Math.sin(theta) * 162.0),
      mistSpan: 6.4,
    },
    {
      name: "VistaParallaxRingB_MidApennineFoothills",
      radius: 192.0,
      conicalTilt: 3.8,
      baseY: -11.0,
      aerialBlend: 0.64,
      rimStrength: 0.42,
      shadeHex: "#555d85",
      litHex: "#a8838e",
      evalCrest: evalRingBCrest,
      evalMistBaseY: (theta) => evalRingACrest(theta) - 2.2,
      mistSpan: 7.5,
    },
    {
      name: "VistaParallaxRingC_FarSommaVesuviusHorizon",
      radius: 222.0,
      conicalTilt: 4.4,
      baseY: -13.0,
      aerialBlend: 0.81,
      rimStrength: 0.34,
      shadeHex: "#666e9c",
      litHex: "#b896a8",
      evalCrest: evalRingCCrest,
      evalMistBaseY: (theta) => evalRingBCrest(theta) - 2.6,
      mistSpan: 8.8,
    },
  ];

  for (const cfg of ringConfigs) {
    const vertCount = (RING_ANG_COLS + 1) * (RING_VERT_ROWS + 1);
    const rPos = new Float32Array(vertCount * 3);
    const rRidgeNorm = new Float32Array(vertCount * 3);
    const rMeta = new Float32Array(vertCount * 3); // [vFrac, mistBaseY, crestY]
    const rIdx = new Uint16Array(RING_ANG_COLS * RING_VERT_ROWS * 6);

    for (let ia = 0; ia <= RING_ANG_COLS; ia++) {
      const theta = ia === RING_ANG_COLS ? 0.0 : (ia / RING_ANG_COLS) * TWO_PI;
      const ux = Math.cos(theta);
      const uz = Math.sin(theta);

      const crestY = cfg.evalCrest(theta);
      const mistBaseY = cfg.evalMistBaseY(theta);

      // Lateral ridge-slope derivative dCrest / dArc so sun-facing hill flanks catch warm brush light!
      const dTheta = 0.014;
      const crestPrev = cfg.evalCrest(theta - dTheta);
      const crestNext = cfg.evalCrest(theta + dTheta);
      const dCrestDArc = (crestNext - crestPrev) / (2.0 * dTheta * cfg.radius);

      // Inward radial normal (-ux, 0, -uz) + tangential slope (-uz, 0, ux) * (-dCrestDArc) + upward 2.5D tilt
      const tangX = -uz;
      const tangZ = ux;
      const nx = -ux * 0.65 - tangX * dCrestDArc * 1.35;
      const ny = 0.42;
      const nz = -uz * 0.65 - tangZ * dCrestDArc * 1.35;
      const nLen = Math.hypot(nx, ny, nz) || 1.0;

      for (let iv = 0; iv <= RING_VERT_ROWS; iv++) {
        const vFrac = iv / RING_VERT_ROWS;
        const rHere = cfg.radius - cfg.conicalTilt * vFrac;
        const yHere = lerpJS(cfg.baseY, crestY, vFrac);

        const vi = iv * (RING_ANG_COLS + 1) + ia;
        rPos[vi * 3 + 0] = ux * rHere;
        rPos[vi * 3 + 1] = yHere;
        rPos[vi * 3 + 2] = uz * rHere;

        rRidgeNorm[vi * 3 + 0] = nx / nLen;
        rRidgeNorm[vi * 3 + 1] = ny / nLen;
        rRidgeNorm[vi * 3 + 2] = nz / nLen;

        rMeta[vi * 3 + 0] = vFrac;
        rMeta[vi * 3 + 1] = mistBaseY;
        rMeta[vi * 3 + 2] = crestY;
      }
    }

    let ii = 0;
    for (let iv = 0; iv < RING_VERT_ROWS; iv++) {
      const row0 = iv * (RING_ANG_COLS + 1);
      const row1 = (iv + 1) * (RING_ANG_COLS + 1);
      for (let ia = 0; ia < RING_ANG_COLS; ia++) {
        const a = row0 + ia;
        const b = row0 + ia + 1;
        const c = row1 + ia;
        const d = row1 + ia + 1;
        rIdx[ii++] = a;
        rIdx[ii++] = b;
        rIdx[ii++] = c;
        rIdx[ii++] = b;
        rIdx[ii++] = d;
        rIdx[ii++] = c;
      }
    }

    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
    ringGeo.setAttribute("normal", new THREE.BufferAttribute(rRidgeNorm, 3));
    ringGeo.setAttribute("aRingMeta", new THREE.BufferAttribute(rMeta, 3));
    ringGeo.setIndex(new THREE.BufferAttribute(rIdx, 1));
    disposableGeos.push(ringGeo);

    const ringMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      depthWrite: true,
      transparent: false,
      uniforms: {
        uSunDir,
        uSunColor,
        uSkyColor,
        uSkyTop,
        uSkyHorizon,
        uFogColor,
        uSunIntensity,
        uShadeCol: { value: new THREE.Color(cfg.shadeHex) },
        uLitCol: { value: new THREE.Color(cfg.litHex) },
        uAerialBlend: { value: cfg.aerialBlend },
        uRimStrength: { value: cfg.rimStrength },
        uMistSpan: { value: cfg.mistSpan },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aRingMeta;
        varying vec3 vWorldPos;
        varying vec3 vRidgeNorm;
        varying vec3 vRingMeta;

        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vRidgeNorm = normalize(mat3(modelMatrix) * normal);
          vRingMeta = aRingMeta;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyHorizon;
        uniform vec3 uFogColor;
        uniform float uSunIntensity;
        uniform vec3 uShadeCol;
        uniform vec3 uLitCol;
        uniform float uAerialBlend;
        uniform float uRimStrength;
        uniform float uMistSpan;

        varying vec3 vWorldPos;
        varying vec3 vRidgeNorm;
        varying vec3 vRingMeta;
        ${GLSL_SHARED_NOISE_AND_SKY}

        void main() {
          float vFrac = vRingMeta.x;
          float mistBaseY = vRingMeta.y;
          float crestY = vRingMeta.z;

          vec3 N = normalize(vRidgeNorm);
          vec3 L = normalize(uSunDir);
          vec3 V = normalize(cameraPosition - vWorldPos);

          // Painterly gouache brush-dabs across sunlit vs shaded ridge slopes
          float brush1 = gFbm2(vWorldPos.xz * 0.045 + vec2(0.0, vWorldPos.y * 0.09));
          float brush2 = gNoise2(vWorldPos.xz * 0.16 - vec2(vWorldPos.y * 0.22, 0.0));
          float slopeLit = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);
          float strokeFactor = clamp(slopeLit * 0.72 + brush1 * 0.22 + (brush2 - 0.5) * 0.14, 0.0, 1.0);

          float duskDim = smoothstep(0.65, 2.2, uSunIntensity);
          float dayExp = mix(0.28, 1.02, duskDim);

          vec3 pigment = mix(uShadeCol, uLitCol, smoothstep(0.18, 0.86, strokeFactor));
          vec3 envTint = mix(
            uSkyColor * 0.96,
            mix(vec3(1.0), uSunColor * 1.18, 0.55),
            smoothstep(0.28, 0.88, strokeFactor) * duskDim
          );
          vec3 hillCol = pigment * envTint * dayExp;

          // Exact atmospheric sky/horizon watercolor wash (62% on Ring B, 81% on Ring C)
          vec3 skyAtmo = evalSkyAtmosphere(vWorldPos, cameraPosition, uSkyTop, uSkyHorizon, uSunColor, uSunDir);
          vec3 hazeTarget = mix(uFogColor, skyAtmo, smoothstep(0.35, 0.82, uAerialBlend));
          vec3 col = mix(hillCol, hazeTarget, uAerialBlend);

          // Crisp golden-hour / morning backlit ridge-crest rim glow toward uSunDir!
          float distToCrest = max(0.0, crestY - vWorldPos.y);
          float crestBand = exp(-distToCrest * 0.52) * smoothstep(0.55, 1.0, vFrac);
          float sunAlign = 0.28 + 0.72 * pow(clamp(dot(-V, L) * 0.5 + 0.5, 0.0, 1.0), 2.2);
          col += mix(uSunColor, uSkyHorizon, 0.28) * (crestBand * sunAlign * uRimStrength * (0.25 + 0.75 * duskDim));

          // Soft valley-mist band along lower slopes so Layer 1 / inner ring melts seamlessly into this ring!
          float hAboveBase = vWorldPos.y - mistBaseY;
          float valleyMistMask = 1.0 - smoothstep(-0.4, uMistSpan, hAboveBase);
          vec3 valleyMistCol = mix(uFogColor, skyAtmo, 0.58);
          col = mix(col, valleyMistCol, valleyMistMask * mix(0.88, 0.56, smoothstep(0.45, 0.82, uAerialBlend)));

          // CRITICAL: alpha = 0.25 so ContactAOShader (base.a >= 0.6) skips 2.5D hill crests!
          gl_FragColor = vec4(col, 0.25);
        }
      `,
    });
    disposableMats.push(ringMat);

    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.name = cfg.name;
    ringMesh.frustumCulled = false;
    group.add(ringMesh);
  }

  scene.add(group);

  function update(elapsed: number, windStrength: number, atmo: AtmosphereState) {
    uTime.value = elapsed;
    uWind.value = windStrength;
    uTimeOfDay.value = atmo.timeOfDay;
    uSunDir.value.copy(atmo.sunDirection);
    uSunColor.value.copy(atmo.sunColor);
    uSkyColor.value.copy(atmo.skyTopColor).lerp(atmo.skyHorizonColor, 0.45);
    uSkyTop.value.copy(atmo.skyTopColor);
    uSkyHorizon.value.copy(atmo.skyHorizonColor);
    uFogColor.value.copy(atmo.fogColor);
    uSunIntensity.value = atmo.sunIntensity;
  }

  function dispose() {
    scene.remove(group);
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
    for (const t of disposableTexs) t.dispose();
  }

  return { group, update, dispose };
}

// ============================================================================
// PROCEDURAL 3D GEOMETRY HELPERS FOR DISTANT ROMAN LANDMARKS
// ============================================================================

interface LandmarkGeoPart {
  geo: THREE.BufferGeometry;
  color: THREE.Color;
  matKind: number; // 0 = stone, 1 = stucco, 2 = terracotta, 3 = window
  aoScale: number;
}

function addBoxPart(
  parts: LandmarkGeoPart[],
  w: number,
  h: number,
  d: number,
  matrix: THREE.Matrix4,
  hex: string,
  matKind: number,
  aoScale = 1.0
): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.applyMatrix4(matrix);
  parts.push({ geo, color: new THREE.Color(hex), matKind, aoScale });
}

function addTaperedPierPart(
  parts: LandmarkGeoPart[],
  topW: number,
  botW: number,
  h: number,
  depthRatio: number,
  matrix: THREE.Matrix4,
  hex: string,
  matKind: number
): void {
  const geo = new THREE.CylinderGeometry(
    topW * 0.7071,
    botW * 0.7071,
    h,
    4,
    1
  );
  geo.rotateY(Math.PI * 0.25);
  geo.scale(1.0, 1.0, depthRatio);
  const nonIndexed = geo.toNonIndexed();
  geo.dispose();
  nonIndexed.computeVertexNormals();
  nonIndexed.applyMatrix4(matrix);
  parts.push({ geo: nonIndexed, color: new THREE.Color(hex), matKind, aoScale: 0.96 });
}

/**
 * Extrudes a true 3D arch spandrel bay (semicircular intrados opening from y = 0 up to y = spandrelH)
 * in local space: X in [-halfSpan, +halfSpan], Y in [0, spandrelH], Z in [-halfThick, +halfThick].
 */
function createArchSpandrelGeometry(
  halfSpan: number,
  archRadius: number,
  spandrelH: number,
  halfThick: number,
  segs = 12
): THREE.BufferGeometry {
  const pos: number[] = [];

  function pushTri(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number
  ) {
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  }

  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI - (i / segs) * Math.PI;
    const a1 = Math.PI - ((i + 1) / segs) * Math.PI;

    const x0 = Math.cos(a0) * archRadius;
    const y0 = Math.sin(a0) * archRadius;
    const x1 = Math.cos(a1) * archRadius;
    const y1 = Math.sin(a1) * archRadius;

    // Outer top edge x mapped smoothly across [-halfSpan, +halfSpan]
    const tx0 = lerpJS(-halfSpan, halfSpan, i / segs);
    const tx1 = lerpJS(-halfSpan, halfSpan, (i + 1) / segs);

    // Front spandrel face (+Z)
    pushTri(x0, y0, halfThick, x1, y1, halfThick, tx1, spandrelH, halfThick);
    pushTri(x0, y0, halfThick, tx1, spandrelH, halfThick, tx0, spandrelH, halfThick);

    // Back spandrel face (-Z)
    pushTri(x1, y1, -halfThick, x0, y0, -halfThick, tx0, spandrelH, -halfThick);
    pushTri(x1, y1, -halfThick, tx0, spandrelH, -halfThick, tx1, spandrelH, -halfThick);

    // Curved semicircular intrados barrel vault (facing downward/inward toward arch center)
    pushTri(x0, y0, halfThick, x0, y0, -halfThick, x1, y1, halfThick);
    pushTri(x1, y1, halfThick, x0, y0, -halfThick, x1, y1, -halfThick);

    // Top deck face (+Y)
    pushTri(tx0, spandrelH, halfThick, tx1, spandrelH, halfThick, tx1, spandrelH, -halfThick);
    pushTri(tx0, spandrelH, halfThick, tx1, spandrelH, -halfThick, tx0, spandrelH, -halfThick);
  }

  // Left & right side cheeks above arch springline if halfSpan > archRadius
  if (halfSpan > archRadius + 0.01) {
    // Left front/back
    pushTri(-halfSpan, 0, halfThick, -archRadius, 0, halfThick, txEdge(-halfSpan), spandrelH, halfThick);
    pushTri(-archRadius, 0, -halfThick, -halfSpan, 0, -halfThick, txEdge(-halfSpan), spandrelH, -halfThick);
    // Right front/back
    pushTri(archRadius, 0, halfThick, halfSpan, 0, halfThick, txEdge(halfSpan), spandrelH, halfThick);
    pushTri(halfSpan, 0, -halfThick, archRadius, 0, -halfThick, txEdge(halfSpan), spandrelH, -halfThick);
  }

  function txEdge(v: number): number {
    return v;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a pitched gable roof prism (ridge along X, eaves along +-Z)
 */
function createGableRoofGeometry(
  lenX: number,
  spanZ: number,
  ridgeH: number
): THREE.BufferGeometry {
  const hx = lenX * 0.5;
  const hz = spanZ * 0.5;
  const p: number[] = [];
  function tri(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number
  ) {
    p.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  }
  // +Z slope
  tri(-hx, 0, hz, hx, 0, hz, hx, ridgeH, 0);
  tri(-hx, 0, hz, hx, ridgeH, 0, -hx, ridgeH, 0);
  // -Z slope
  tri(hx, 0, -hz, -hx, 0, -hz, -hx, ridgeH, 0);
  tri(hx, 0, -hz, -hx, ridgeH, 0, hx, ridgeH, 0);
  // +X & -X gable end triangles
  tri(hx, 0, hz, hx, 0, -hz, hx, ridgeH, 0);
  tri(-hx, 0, -hz, -hx, 0, hz, -hx, ridgeH, 0);
  // Soffit underside
  tri(-hx, 0, -hz, hx, 0, -hz, hx, 0, hz);
  tri(-hx, 0, -hz, hx, 0, hz, -hx, 0, hz);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an *Aqua Campana* multi-arch Roman travertine/tufa stone aqueduct arcade
 * spanning a foothill valley saddle from `span.start` to `span.end`.
 */
function buildAquaCampanaAqueduct(
  parts: LandmarkGeoPart[],
  span: AqueductSpanSpec
): void {
  const [x0, z0] = span.start;
  const [x1, z1] = span.end;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const totalLen = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dz, dx); // +X local axis aligned from START -> END

  const ARCH_COUNT = span.archCount;
  const ABUTMENT_LEN = span.abutmentLen;
  const arcadeLen = totalLen - ABUTMENT_LEN * 2.0;
  const bayPitch = arcadeLen / ARCH_COUNT;
  const pierTopW = 1.08;
  const clearSpan = bayPitch - pierTopW;
  const archR = clearSpan * 0.5;
  const impostY = span.impostY;
  const spandrelTopY = span.spandrelTopY;
  const specusTopY = span.specusTopY;
  const copingTopY = span.copingTopY;
  const wallThick = span.wallThick;

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3(1, 1, 1);

  function setWorldTransform(alongX: number, worldY: number, lateralZ = 0) {
    const u = alongX / totalLen;
    const wx = x0 + dx * u - (dz / totalLen) * lateralZ;
    const wz = z0 + dz * u + (dx / totalLen) * lateralZ;
    pos.set(wx, worldY, wz);
    m.compose(pos, q, sc);
  }

  // 13 tapered stone piers + impost moldings
  for (let i = 0; i <= ARCH_COUNT; i++) {
    const along = ABUTMENT_LEN + i * bayPitch;
    const u = along / totalLen;
    const wx = x0 + dx * u;
    const wz = z0 + dz * u;
    const groundY = sampleVistaSkirtHeight(wx, wz) - 1.35;
    const pierH = Math.max(1.8, impostY - groundY);

    setWorldTransform(along, groundY + pierH * 0.5);
    addTaperedPierPart(
      parts,
      pierTopW,
      pierTopW * 1.28,
      pierH,
      wallThick / pierTopW,
      m,
      "#ccb89b",
      0
    );

    // Projecting travertine impost cap
    setWorldTransform(along, impostY + 0.14);
    addBoxPart(parts, pierTopW + 0.34, 0.28, wallThick + 0.32, m, "#dfd0b6", 0, 1.04);
  }

  // 12 semicircular Roman stone arches + spandrel masonry + radial voussoir arch ring
  for (let i = 0; i < ARCH_COUNT; i++) {
    const alongCenter = ABUTMENT_LEN + (i + 0.5) * bayPitch;
    const spandrelH = spandrelTopY - impostY;

    const spGeo = createArchSpandrelGeometry(
      bayPitch * 0.5 + 0.02,
      archR,
      spandrelH,
      wallThick * 0.5,
      12
    );
    setWorldTransform(alongCenter, impostY);
    spGeo.applyMatrix4(m);
    parts.push({
      geo: spGeo,
      color: new THREE.Color("#d5c3a7"),
      matKind: 0,
      aoScale: 1.0,
    });

    // Subtle projecting radial voussoir arch hood ring
    const hoodGeo = createArchSpandrelGeometry(
      archR + 0.28,
      archR - 0.02,
      archR + 0.30,
      wallThick * 0.5 + 0.10,
      12
    );
    hoodGeo.applyMatrix4(m);
    parts.push({
      geo: hoodGeo,
      color: new THREE.Color("#e3d4bc"),
      matKind: 0,
      aoScale: 1.05,
    });
  }

  // End stone abutments anchored solidly into the NNE & ENE hill shoulders
  for (const endAlong of [ABUTMENT_LEN * 0.5, totalLen - ABUTMENT_LEN * 0.5]) {
    const u = endAlong / totalLen;
    const gY = sampleVistaSkirtHeight(x0 + dx * u, z0 + dz * u) - 1.6;
    const abH = Math.max(2.2, spandrelTopY - gY);
    setWorldTransform(endAlong, gY + abH * 0.5);
    addBoxPart(parts, ABUTMENT_LEN + 0.4, abH, wallThick + 0.18, m, "#cbb79a", 0, 0.96);
  }

  // Continuous stringcourse molding + upper specus water channel + warm terracotta coping cornice
  setWorldTransform(totalLen * 0.5, spandrelTopY + 0.11);
  addBoxPart(parts, totalLen + 0.5, 0.22, wallThick + 0.36, m, "#e4d6bf", 0, 1.04);

  const specusH = specusTopY - (spandrelTopY + 0.22);
  setWorldTransform(totalLen * 0.5, spandrelTopY + 0.22 + specusH * 0.5);
  addBoxPart(parts, totalLen + 0.3, specusH, wallThick - 0.12, m, "#dfd1ba", 1, 1.02);

  const copingH = copingTopY - specusTopY;
  setWorldTransform(totalLen * 0.5, specusTopY + copingH * 0.5);
  addBoxPart(parts, totalLen + 0.65, copingH, wallThick + 0.44, m, "#c86646", 2, 1.05);
}

/**
 * Builds a charming miniature Tiny Glade hillside *Villa Rustica* with stone terrace plinth,
 * cream-limewash farmhouse, side wing, round/square watchtower *turris*, terracotta *tegulae*
 * roofs, courtyard wall, and Dusk-glowing windows.
 */
function buildDistantVillaRustica(
  parts: LandmarkGeoPart[],
  site: DistantVillaSite
): void {
  const sc = site.scale;
  const gY = sampleVistaSkirtHeight(site.x, site.z);
  const rootM = new THREE.Matrix4().makeRotationY(site.yaw);
  rootM.setPosition(site.x, gY, site.z);

  const localM = new THREE.Matrix4();
  const worldM = new THREE.Matrix4();

  function composeLocal(lx: number, ly: number, lz: number, ry = 0): THREE.Matrix4 {
    localM.makeRotationY(ry);
    localM.setPosition(lx * sc, ly * sc, lz * sc);
    worldM.multiplyMatrices(rootM, localM);
    return worldM;
  }

  // 1. Dry-stone hillside retaining terrace plinth (-2.2m deep so zero floating on slopes!)
  addBoxPart(
    parts,
    12.4 * sc,
    2.55 * sc,
    9.6 * sc,
    composeLocal(0.0, -1.05, 0.0),
    "#b8a58c",
    0,
    0.92
  );

  // Low courtyard maceria stone enclosure wall in front
  addBoxPart(
    parts,
    9.2 * sc,
    1.15 * sc,
    0.55 * sc,
    composeLocal(0.2, 0.72, -4.1),
    "#c9b79c",
    0,
    0.96
  );

  // 2. Main cream-limewash Domus body + warm terracotta gable roof
  const domusW = 6.2 * sc;
  const domusH = 3.55 * sc;
  const domusD = 4.25 * sc;
  addBoxPart(
    parts,
    domusW,
    domusH,
    domusD,
    composeLocal(-0.6, 0.2 + domusH * 0.5 / sc, 0.5),
    "#ebd8be",
    1,
    1.02
  );

  // Stone corner quoins strip accent at base
  addBoxPart(
    parts,
    domusW + 0.16 * sc,
    0.65 * sc,
    domusD + 0.16 * sc,
    composeLocal(-0.6, 0.52, 0.5),
    "#cbb89d",
    0,
    0.95
  );

  const mainRoof = createGableRoofGeometry(
    domusW + 0.65 * sc,
    domusD + 0.68 * sc,
    1.55 * sc
  );
  mainRoof.applyMatrix4(composeLocal(-0.6, 0.2 + domusH / sc, 0.5));
  parts.push({
    geo: mainRoof,
    color: new THREE.Color("#c96241"),
    matKind: 2,
    aoScale: 1.04,
  });

  // Miniature terracotta chimney
  addBoxPart(
    parts,
    0.58 * sc,
    1.35 * sc,
    0.58 * sc,
    composeLocal(-1.8, 0.2 + domusH / sc + 1.15, 0.9),
    "#dfc9af",
    1,
    1.0
  );

  // 3. Perpendicular Cella wing + lower terracotta gable roof
  const wingW = 3.5 * sc;
  const wingH = 2.65 * sc;
  const wingD = 4.4 * sc;
  addBoxPart(
    parts,
    wingW,
    wingH,
    wingD,
    composeLocal(3.1, 0.2 + wingH * 0.5 / sc, -0.8),
    "#e5d1b5",
    1,
    1.0
  );

  const wingRoof = createGableRoofGeometry(
    wingD + 0.55 * sc,
    wingW + 0.55 * sc,
    1.18 * sc
  );
  wingRoof.applyMatrix4(composeLocal(3.1, 0.2 + wingH / sc, -0.8, Math.PI * 0.5));
  parts.push({
    geo: wingRoof,
    color: new THREE.Color("#bf5b3c"),
    matKind: 2,
    aoScale: 1.02,
  });

  // 4. Iconic Roman Dovecote / Watchtower (*Turris*) with conical or pyramidal terracotta roof
  const towerH = 6.15 * sc;
  if (site.towerRound) {
    const cyl = new THREE.CylinderGeometry(1.48 * sc, 1.58 * sc, towerH, 14, 1);
    cyl.applyMatrix4(composeLocal(-3.85, 0.2 + towerH * 0.5 / sc, 1.35));
    parts.push({
      geo: cyl,
      color: new THREE.Color("#ead6bb"),
      matKind: 1,
      aoScale: 1.02,
    });

    const cone = new THREE.ConeGeometry(1.92 * sc, 1.95 * sc, 14, 1);
    cone.applyMatrix4(composeLocal(-3.85, 0.2 + towerH / sc + 0.95, 1.35));
    parts.push({
      geo: cone,
      color: new THREE.Color("#ce6644"),
      matKind: 2,
      aoScale: 1.06,
    });
  } else {
    addBoxPart(
      parts,
      2.75 * sc,
      towerH,
      2.75 * sc,
      composeLocal(-3.85, 0.2 + towerH * 0.5 / sc, 1.25),
      "#ead6bb",
      1,
      1.02
    );
    const pyr = new THREE.ConeGeometry(2.35 * sc, 1.85 * sc, 4, 1);
    pyr.rotateY(Math.PI * 0.25);
    const pyrFlat = pyr.toNonIndexed();
    pyr.dispose();
    pyrFlat.computeVertexNormals();
    pyrFlat.applyMatrix4(composeLocal(-3.85, 0.2 + towerH / sc + 0.9, 1.25));
    parts.push({
      geo: pyrFlat,
      color: new THREE.Color("#ce6644"),
      matKind: 2,
      aoScale: 1.06,
    });
  }

  // 5. Miniature upper-story windows on both front (-Z) and back (+Z) faces (glow warm amber at Dusk!)
  for (const wx of [-2.1, -0.6, 0.9]) {
    addBoxPart(
      parts,
      0.56 * sc,
      0.78 * sc,
      domusD + 0.10 * sc,
      composeLocal(wx, 2.45, 0.5),
      "#362a28",
      3,
      1.0
    );
  }
  addBoxPart(
    parts,
    0.52 * sc,
    0.76 * sc,
    3.15 * sc,
    composeLocal(-3.85, 4.85, 1.3),
    "#362a28",
    3,
    1.0
  );
}

function mergeLandmarkParts(parts: LandmarkGeoPart[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    if (g !== p.geo) {
      p.geo.dispose();
      p.geo = g;
    }
    if (!p.geo.getAttribute("normal")) {
      p.geo.computeVertexNormals();
    }
    totalVerts += p.geo.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const meta = new Float32Array(totalVerts * 2);

  let vOff = 0;
  for (const p of parts) {
    const pa = p.geo.attributes.position as THREE.BufferAttribute;
    const na = p.geo.attributes.normal as THREE.BufferAttribute;
    const cnt = pa.count;

    pos.set(pa.array as Float32Array, vOff * 3);
    norm.set(na.array as Float32Array, vOff * 3);

    for (let i = 0; i < cnt; i++) {
      const vi = vOff + i;
      col[vi * 3 + 0] = p.color.r;
      col[vi * 3 + 1] = p.color.g;
      col[vi * 3 + 2] = p.color.b;
      meta[vi * 2 + 0] = p.matKind;
      meta[vi * 2 + 1] = p.aoScale;
    }

    vOff += cnt;
    p.geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  merged.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  merged.setAttribute("aSurfMeta", new THREE.BufferAttribute(meta, 2));
  return merged;
}

function mergeIndexedGeometries(
  geos: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of geos) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute | undefined;

    pos.set(p.array as Float32Array, vOffset * 3);
    if (n) norm.set(n.array as Float32Array, vOffset * 3);

    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) {
        idx[iOffset + k] = gi[k] + vOffset;
      }
      iOffset += gi.length;
    } else {
      for (let k = 0; k < p.count; k++) {
        idx[iOffset + k] = k + vOffset;
      }
      iOffset += p.count;
    }
    vOffset += p.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}
