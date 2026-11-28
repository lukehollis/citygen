import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  FARM_FENCE_SEGMENTS,
  GOAT_ROCK_LEDGES,
  HEN_ARK_BOX,
  HORTUS_BEDS,
  PADDOCK_BOUNDS,
  PADDOCK_MANGER_BOX,
  PADDOCK_TROUGH_BOX,
  PIG_PEN_BOUNDS,
  PIG_WALLOW,
  type RectBox2D,
  SHEEP_MILKING_SPOT,
  SHEEP_PASTURE_BOUNDS,
  WATERFOWL_POND,
  getPondWaterSurfaceY,
  samplePondEllipticalDist,
} from "./farmEstateLayout";
import {
  distToPath,
  distToWalls,
  isInsideSolidFootprint,
  mulberry32,
  sampleGladeField,
} from "./noise";
import type { AtmosphereState } from "./skyAndLighting";
import type { VillaAnchors } from "./villaEnhancer";

export interface FarmFeedBroadcast {
  x: number;
  z: number;
  active: boolean;
}

export interface VillagerAvoidPoint {
  x: number;
  z: number;
}

export interface RomanFarmAnimalsSystem {
  group: THREE.Group;
  counts: {
    sheep: number;
    goats: number;
    horses: number;
    cows: number;
    pigs: number;
    chickens: number;
    ducks: number;
    geese: number;
  };
  getPondSwimmers: () => { x: number; z: number; speed: number }[];
  update: (
    elapsed: number,
    atmo: AtmosphereState,
    feedEvents?: FarmFeedBroadcast[],
    villagerPositions?: VillagerAvoidPoint[]
  ) => void;
  dispose: () => void;
}

// ============================================================================
// 1. MEASURED GLB PROTOTYPE METRICS (Rest-Pose Skinned Bounds, +Z Nose Forward)
// ============================================================================

type PrototypeKey =
  | "horse"
  | "bull"
  | "cow"
  | "calf"
  | "sheep"
  | "goat"
  | "pig"
  | "chicken"
  | "duck"
  | "goose";

interface PrototypeMetrics {
  url: string;
  minY: number;
  height: number;
  baseAtlasLum: number;
  hasEatClip: boolean;
  walkRefSpeed: number;
}

const PROTOTYPE_METRICS: Record<PrototypeKey, PrototypeMetrics> = {
  horse: {
    url: "/models/animals/animal-horse.glb",
    minY: 0.0,
    height: 2.2513,
    baseAtlasLum: 0.19,
    hasEatClip: true,
    walkRefSpeed: 0.92,
  },
  bull: {
    url: "/models/animals/animal-bull.glb",
    minY: -0.0058,
    height: 1.8969,
    baseAtlasLum: 0.21,
    hasEatClip: true,
    walkRefSpeed: 0.56,
  },
  cow: {
    url: "/models/animals/animal-cow.glb",
    minY: -0.0047,
    height: 1.7201,
    baseAtlasLum: 0.21,
    hasEatClip: true,
    walkRefSpeed: 0.54,
  },
  calf: {
    url: "/models/animals/animal-calf.glb",
    minY: -0.0031,
    height: 1.3302,
    baseAtlasLum: 0.21,
    hasEatClip: true,
    walkRefSpeed: 0.62,
  },
  sheep: {
    url: "/models/animals/animal-sheep.glb",
    minY: 0.0,
    height: 0.6165,
    baseAtlasLum: 0.4,
    hasEatClip: true,
    walkRefSpeed: 0.48,
  },
  goat: {
    url: "/models/animals/animal-goat.glb",
    minY: 0.0,
    height: 1.1907,
    baseAtlasLum: 0.34,
    hasEatClip: true,
    walkRefSpeed: 0.56,
  },
  pig: {
    url: "/models/animals/animal-pig.glb",
    minY: -0.0012,
    height: 0.9073,
    baseAtlasLum: 0.39,
    hasEatClip: false,
    walkRefSpeed: 0.48,
  },
  chicken: {
    url: "/models/animals/animal-chicken.glb",
    minY: 0.0001,
    height: 0.6307,
    baseAtlasLum: 0.4,
    hasEatClip: true,
    walkRefSpeed: 0.46,
  },
  duck: {
    url: "/models/animals/animal-duck.glb",
    minY: -0.0013,
    height: 0.7383,
    baseAtlasLum: 0.41,
    hasEatClip: false,
    walkRefSpeed: 0.38,
  },
  goose: {
    url: "/models/animals/animal-goose.glb",
    minY: -0.0013,
    height: 1.107,
    baseAtlasLum: 0.4,
    hasEatClip: false,
    walkRefSpeed: 0.44,
  },
};

const PROTOTYPE_KEYS: PrototypeKey[] = [
  "horse",
  "bull",
  "cow",
  "calf",
  "sheep",
  "goat",
  "pig",
  "chicken",
  "duck",
  "goose",
];

// ============================================================================
// 2. MATH & GEOMETRIC CLEARANCE HELPERS
// ============================================================================

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function pushOutOfRectBox(
  pos: { x: number; z: number },
  box: RectBox2D,
  pad: number
): void {
  const minX = box.minX - pad;
  const maxX = box.maxX + pad;
  const minZ = box.minZ - pad;
  const maxZ = box.maxZ + pad;
  if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ) {
    const dLeft = pos.x - minX;
    const dRight = maxX - pos.x;
    const dBottom = pos.z - minZ;
    const dTop = maxZ - pos.z;
    const m = Math.min(dLeft, dRight, dBottom, dTop);
    if (m === dLeft) pos.x = minX;
    else if (m === dRight) pos.x = maxX;
    else if (m === dBottom) pos.z = minZ;
    else pos.z = maxZ;
  }
}

function pushOutOfCircle(
  pos: { x: number; z: number },
  cx: number,
  cz: number,
  rad: number
): void {
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const d = Math.hypot(dx, dz);
  if (d < rad) {
    if (d > 1e-5) {
      pos.x = cx + (dx / d) * rad;
      pos.z = cz + (dz / d) * rad;
    } else {
      pos.x = cx + rad;
    }
  }
}

function pushOutOfSegment(
  pos: { x: number; z: number },
  ax: number,
  az: number,
  bx: number,
  bz: number,
  rad: number
): void {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = pos.x - ax;
  const wz = pos.z - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? clamp((wx * vx + wz * vz) / lenSq, 0, 1) : 0;
  pushOutOfCircle(pos, ax + t * vx, az + t * wz, rad);
}

// ============================================================================
// 3. TINY GLADE FELTED-GOUACHE MATERIAL + WATERLINE CLIPPING + SHADOW PUDDLE
// ============================================================================

interface SharedAnimalUniforms {
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uSunIntensity: { value: number };
}

interface AnimalCoatMaterialOpts {
  coatHex: string;
  coatStrength: number;
  baseAtlasLum: number;
  rawModelHeight: number;
  waterClipY: number;
  preserveWarmBeak?: boolean;
  headHoodHex?: string;
  headHoodStrength?: number;
  headHoodMinY?: number;
  podolianPoints?: number;
  dorsalHex?: string;
  dorsalStrength?: number;
  lowerLegHex?: string;
  lowerLegStrength?: number;
}

function createAnimalGouacheMaterial(
  atlasTex: THREE.Texture,
  sharedUniforms: SharedAnimalUniforms,
  opts: AnimalCoatMaterialOpts
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: atlasTex,
    color: "#ffffff",
    roughness: 0.9,
    metalness: 0.0,
    flatShading: false,
  });

  const uCoatTint = { value: new THREE.Color(opts.coatHex) };
  const uCoatStrength = { value: opts.coatStrength };
  const uBaseAtlasLum = { value: opts.baseAtlasLum };
  const uInvRawHeight = { value: 1.0 / Math.max(0.1, opts.rawModelHeight) };
  const uWaterClipY = { value: opts.waterClipY };
  const uPreserveWarmBeak = { value: opts.preserveWarmBeak ? 1.0 : 0.0 };
  const uHeadHoodTint = {
    value: new THREE.Color(opts.headHoodHex ?? opts.coatHex),
  };
  const uHeadHoodStrength = { value: opts.headHoodStrength ?? 0.0 };
  const uHeadHoodMinY = { value: opts.headHoodMinY ?? 99.0 };
  const uPodolianPoints = { value: opts.podolianPoints ?? 0.0 };
  const uSmokySlateMid = { value: new THREE.Color("#8b857c") };
  const uSmokySlateDeep = { value: new THREE.Color("#5e5852") };
  const uDorsalTint = {
    value: new THREE.Color(opts.dorsalHex ?? opts.coatHex),
  };
  const uDorsalStrength = { value: opts.dorsalStrength ?? 0.0 };
  const uLowerLegTint = {
    value: new THREE.Color(opts.lowerLegHex ?? opts.coatHex),
  };
  const uLowerLegStrength = { value: opts.lowerLegStrength ?? 0.0 };

  mat.userData.uWaterClipY = uWaterClipY;
  mat.customProgramCacheKey = () => "tg_roman_farm_animals_glb_gouache_v3";

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = sharedUniforms.uSunDir;
    shader.uniforms.uSunColor = sharedUniforms.uSunColor;
    shader.uniforms.uSkyColor = sharedUniforms.uSkyColor;
    shader.uniforms.uFogColor = sharedUniforms.uFogColor;
    shader.uniforms.uSunIntensity = sharedUniforms.uSunIntensity;

    shader.uniforms.uCoatTint = uCoatTint;
    shader.uniforms.uCoatStrength = uCoatStrength;
    shader.uniforms.uBaseAtlasLum = uBaseAtlasLum;
    shader.uniforms.uInvRawHeight = uInvRawHeight;
    shader.uniforms.uWaterClipY = uWaterClipY;
    shader.uniforms.uPreserveWarmBeak = uPreserveWarmBeak;
    shader.uniforms.uHeadHoodTint = uHeadHoodTint;
    shader.uniforms.uHeadHoodStrength = uHeadHoodStrength;
    shader.uniforms.uHeadHoodMinY = uHeadHoodMinY;
    shader.uniforms.uPodolianPoints = uPodolianPoints;
    shader.uniforms.uSmokySlateMid = uSmokySlateMid;
    shader.uniforms.uSmokySlateDeep = uSmokySlateDeep;
    shader.uniforms.uDorsalTint = uDorsalTint;
    shader.uniforms.uDorsalStrength = uDorsalStrength;
    shader.uniforms.uLowerLegTint = uLowerLegTint;
    shader.uniforms.uLowerLegStrength = uLowerLegStrength;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        uniform float uInvRawHeight;
        varying vec3 vAnimalWorldPos;
        varying vec3 vAnimalWorldNormal;
        varying vec3 vBindPos;
        varying vec3 vBindNormal;
        varying float vBindY;
        varying float vNormBindY;
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vBindPos = position;
        vBindNormal = normalize(objectNormal);
        vBindY = position.y;
        vNormBindY = clamp(position.y * uInvRawHeight, 0.0, 1.0);
        `
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        vec4 tgAnimalWp = modelMatrix * vec4(transformed, 1.0);
        vAnimalWorldPos = tgAnimalWp.xyz;
        vAnimalWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vAnimalWorldPos;
        varying vec3 vAnimalWorldNormal;
        varying vec3 vBindPos;
        varying vec3 vBindNormal;
        varying float vBindY;
        varying float vNormBindY;

        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uFogColor;
        uniform float uSunIntensity;

        uniform vec3 uCoatTint;
        uniform float uCoatStrength;
        uniform float uBaseAtlasLum;
        uniform float uInvRawHeight;
        uniform float uWaterClipY;
        uniform float uPreserveWarmBeak;
        uniform vec3 uHeadHoodTint;
        uniform float uHeadHoodStrength;
        uniform float uHeadHoodMinY;
        uniform float uPodolianPoints;
        uniform vec3 uSmokySlateMid;
        uniform vec3 uSmokySlateDeep;
        uniform vec3 uDorsalTint;
        uniform float uDorsalStrength;
        uniform vec3 uLowerLegTint;
        uniform float uLowerLegStrength;

        float tgAnimHash3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float tgAnimNoise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(tgAnimHash3(i + vec3(0.0, 0.0, 0.0)), tgAnimHash3(i + vec3(1.0, 0.0, 0.0)), f.x),
              mix(tgAnimHash3(i + vec3(0.0, 1.0, 0.0)), tgAnimHash3(i + vec3(1.0, 1.0, 0.0)), f.x),
              f.y
            ),
            mix(
              mix(tgAnimHash3(i + vec3(0.0, 0.0, 1.0)), tgAnimHash3(i + vec3(1.0, 0.0, 1.0)), f.x),
              mix(tgAnimHash3(i + vec3(0.0, 1.0, 1.0)), tgAnimHash3(i + vec3(1.0, 1.0, 1.0)), f.x),
              f.y
            ),
            f.z
          );
        }

        float tgAnimFbm3(vec3 p) {
          return tgAnimNoise3(p) * 0.64 + tgAnimNoise3(p * 2.17 + vec3(4.3, 1.9, 7.1)) * 0.36;
        }
        `
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        if (vAnimalWorldPos.y < uWaterClipY) discard;

        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D(map, vMapUv);
          vec3 texelColor = pow(max(sampledDiffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
          float lum = dot(texelColor.rgb, vec3(0.299, 0.587, 0.114));
          float tintMask = smoothstep(0.08, 0.32, lum);

          // Keep saturated terracotta-red combs/wattles and marigold-orange bills/legs crisp
          float warmChroma = (texelColor.r - texelColor.b) * step(texelColor.g * 1.18, texelColor.r);
          float beakCombGuard = smoothstep(0.16, 0.28, warmChroma) * uPreserveWarmBeak;
          tintMask *= (1.0 - beakCombGuard);

          // Smooth Tiny Glade gouache coat recoloring (clamped <= 1.06 to prevent #ffffff white blowout!)
          float shadeGrad = clamp(lum / max(0.14, uBaseAtlasLum), 0.66, 1.06);

          // 3D FBM gouache brushstroke dapple (±7.5% warm/cool coat mottling across flanks)
          vec3 dappleCoord = vBindPos * vec3(3.6, 3.1, 2.5) + vec3(uCoatTint.r * 13.7, uCoatTint.g * 8.3, 4.1);
          float brushFbm = tgAnimFbm3(dappleCoord);
          float dappleSigned = clamp((brushFbm - 0.5) * 2.35, -1.0, 1.0);

          vec3 targetTint = uCoatTint;
          if (uHeadHoodStrength > 0.001) {
            float hoodMask = smoothstep(uHeadHoodMinY, uHeadHoodMinY + 0.06, vBindY);
            targetTint = mix(targetTint, uHeadHoodTint, hoodMask * uHeadHoodStrength);
          }

          // Rich toasted-chestnut dorsal saddle/crest shading softly into warm russet flanks
          if (uDorsalStrength > 0.001) {
            float upBind = smoothstep(-0.08, 0.58, normalize(vBindNormal).y);
            float highBack = smoothstep(0.48, 0.78, vNormBindY + (brushFbm - 0.5) * 0.10);
            float dorsalMask = clamp(upBind * highBack, 0.0, 1.0) * uDorsalStrength;
            targetTint = mix(targetTint, uDorsalTint, dorsalMask);
          }

          // Optional dark bay / slate lower-leg stockings & hooves
          if (uLowerLegStrength > 0.001) {
            float legStocking = (1.0 - smoothstep(0.05, 0.27, vNormBindY + (brushFbm - 0.5) * 0.04)) * uLowerLegStrength;
            targetTint = mix(targetTint, uLowerLegTint, legStocking);
          }

          // Authentic Podolian / Chianina smoky slate-taupe shading (#8b857c -> #5e5852)
          // on neck/withers hump, muzzle/nose, outer ear rims, and lower shins/hooves!
          if (uPodolianPoints > 0.001) {
            float nxAbs = abs(vBindPos.x) * uInvRawHeight;
            float nz = vBindPos.z * uInvRawHeight;
            float ny = vNormBindY;
            float mott = (brushFbm - 0.5) * 0.07;

            // Muscular neck, dewlap & withers shoulder crest
            float neckWithers =
              smoothstep(0.12, 0.34, nz + mott) *
              (1.0 - smoothstep(0.72, 0.90, nz)) *
              smoothstep(0.48, 0.82, ny + mott);
            float pollCrest = smoothstep(0.78, 0.96, ny) * smoothstep(0.24, 0.66, nz);

            // Smoky charcoal muzzle / nose pad
            float muzzle = smoothstep(0.88, 1.05, nz + mott * 0.5);

            // Outer ear rims sticking laterally from head
            float earRims =
              smoothstep(0.145, 0.235, nxAbs) *
              smoothstep(0.66, 0.77, ny) *
              smoothstep(0.68, 0.80, nz);

            // Lower shins, fetlocks & dark hooves + tail switch tip
            float lowerShins = 1.0 - smoothstep(0.05, 0.26, ny + mott * 0.5);
            float tailSwitch = (1.0 - smoothstep(-0.66, -0.52, nz)) * (1.0 - smoothstep(0.36, 0.52, ny));

            float smokyMidMask = clamp(
              max(max(neckWithers * 0.76, earRims * 0.85), max(lowerShins * 0.82, muzzle * 0.88)),
              0.0,
              1.0
            ) * uPodolianPoints;
            float smokyDeepMask = clamp(
              max(max(muzzle * 0.78, (1.0 - smoothstep(0.01, 0.11, ny)) * 0.85), max(earRims * 0.55, max(pollCrest * 0.45, tailSwitch * 0.65))),
              0.0,
              1.0
            ) * uPodolianPoints;

            targetTint = mix(targetTint, uSmokySlateMid, smokyMidMask);
            targetTint = mix(targetTint, uSmokySlateDeep, smokyDeepMask);
          }

          vec3 gouacheCoat = targetTint * pow(shadeGrad, 1.34);
          vec3 dappleTint = mix(vec3(0.925, 0.945, 0.985), vec3(1.075, 1.045, 0.985), dappleSigned * 0.5 + 0.5);
          gouacheCoat *= dappleTint;

          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, gouacheCoat, tintMask * uCoatStrength);

          // Warm Tiny Glade plum (#3b263e) lower-belly & hoof bounce tint
          vec3 plumShadow = pow(vec3(59.0, 38.0, 62.0) / 255.0, vec3(2.2));
          vec3 wN = normalize(vAnimalWorldNormal);
          float footProx = 1.0 - smoothstep(0.02, 0.36, vNormBindY);
          float downBelly = clamp(-wN.y, 0.0, 1.0);
          float plumMix = clamp(footProx * 0.26 + downBelly * 0.24, 0.0, 0.44) * tintMask;
          sampledDiffuseColor.rgb = mix(
            sampledDiffuseColor.rgb,
            mix(sampledDiffuseColor.rgb * 0.62, plumShadow, 0.52),
            plumMix
          );

          diffuseColor *= sampledDiffuseColor;
        #endif
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 N = normalize(vAnimalWorldNormal);
        vec3 V = normalize(cameraPosition - vAnimalWorldPos);
        vec3 L = normalize(uSunDir);

        // Soft Tiny Glade wrapped golden-hour diffuse
        float ndl = clamp(dot(N, L) * 0.52 + 0.48, 0.0, 1.0);
        float dayScale = clamp(uSunIntensity / 3.1, 0.24, 1.05);
        vec3 softWrapCol = diffuseColor.rgb * mix(
          uSkyColor * 0.74,
          mix(vec3(1.0), uSunColor * 1.10, 0.46),
          smoothstep(0.18, 0.88, ndl)
        ) * dayScale;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, softWrapCol, 0.44);

        // Velvety golden-hour rim fuzz
        float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.3);
        float sunRimGate = 0.34 + 0.66 * ndl;
        gl_FragColor.rgb += uSunColor * (rim * 0.19 * sunRimGate * dayScale);

        // Gentle distant aerial haze blend
        float camDist = length(cameraPosition - vAnimalWorldPos);
        float aerial = smoothstep(22.0, 64.0, camDist) * 0.46;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, aerial);

        // Participate in Tiny Glade Contact AO pass
        gl_FragColor.a = 0.85;
        `
      );
  };

  return mat;
}

function createAnimalContactShadowMaterial(): THREE.ShaderMaterial {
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
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vDiscUv;
      varying float vStrength;
      void main() {
        float r2 = dot(vDiscUv, vDiscUv);
        if (r2 > 1.0 || vStrength <= 0.005) discard;
        float falloff = pow(1.0 - r2, 1.85);
        vec3 shadowCol = pow(vec3(44.0, 28.0, 48.0) / 255.0, vec3(2.2));
        gl_FragColor = vec4(shadowCol, falloff * vStrength);
      }
    `,
  });
}

// ============================================================================
// 4. SKELETAL ANIMATION CONTROLLER (0.32s Smooth Crossfade, Freeze-Safe)
// ============================================================================

type AnimMode = "idle" | "eat" | "walk";

interface LoadedPrototype {
  key: PrototypeKey;
  scene: THREE.Group;
  clips: {
    idle: THREE.AnimationClip | null;
    eat: THREE.AnimationClip | null;
    walk: THREE.AnimationClip | null;
  };
}

interface AttachedRig {
  mixer: THREE.AnimationMixer;
  actions: {
    idle: THREE.AnimationAction | null;
    eat: THREE.AnimationAction | null;
    walk: THREE.AnimationAction | null;
  };
  activeClipKey: "idle" | "eat" | "walk";
}

interface BaseAnimatedEntity {
  protoKey: PrototypeKey;
  targetHeight: number;
  root: THREE.Group;
  bodyTiltGroup: THREE.Group;
  primaryMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial | null;
  isSubmergedSwimmer: boolean;
  animMode: AnimMode;
  animPhaseOffset: number;
  walkAnimSpeed: number;
  attachedRig: AttachedRig | null;
  shadowIdx: number;
  shadowRx: number;
  shadowRz: number;
}

function resolveClipKeyForMode(
  rig: AttachedRig,
  mode: AnimMode
): "idle" | "eat" | "walk" {
  if (mode === "walk" && rig.actions.walk) return "walk";
  if (mode === "eat" && rig.actions.eat) return "eat";
  return "idle";
}

function syncEntityAnimation(entity: BaseAnimatedEntity, dt: number): void {
  const rig = entity.attachedRig;
  if (!rig || dt <= 0) return;

  const desiredKey = resolveClipKeyForMode(rig, entity.animMode);
  if (desiredKey !== rig.activeClipKey) {
    const prevAction = rig.actions[rig.activeClipKey];
    const nextAction = rig.actions[desiredKey];
    if (nextAction) {
      nextAction.reset();
      nextAction.enabled = true;
      nextAction.setEffectiveWeight(1.0);
      nextAction.setEffectiveTimeScale(
        desiredKey === "walk" ? entity.walkAnimSpeed : 1.0
      );
      if (prevAction && prevAction !== nextAction) {
        nextAction.crossFadeFrom(prevAction, 0.32, false);
      }
      nextAction.play();
      rig.activeClipKey = desiredKey;
    }
  } else if (desiredKey === "walk" && rig.actions.walk) {
    rig.actions.walk.setEffectiveTimeScale(entity.walkAnimSpeed);
  }

  rig.mixer.update(dt);
}

// ============================================================================
// 5. MASTER FACTORY & DETERMINISTIC MULTI-SPECIES SIMULATION
// ============================================================================

export function createRomanFarmAnimals(
  scene: THREE.Scene,
  anchors: VillaAnchors
): RomanFarmAnimalsSystem {
  const portaZ = anchors.portaCenter[2];
  const group = new THREE.Group();
  group.name = "RomanFarmAnimals";
  scene.add(group);

  let disposed = false;
  const disposableGeometries = new Set<THREE.BufferGeometry>();
  const disposableMaterials = new Set<THREE.Material>();
  const activeMixers: THREE.AnimationMixer[] = [];

  const sharedUniforms: SharedAnimalUniforms = {
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42) },
    uSunColor: { value: new THREE.Color("#fff1d6") },
    uSkyColor: { value: new THREE.Color("#9cc2e8") },
    uFogColor: { value: new THREE.Color("#dfd4c8") },
    uSunIntensity: { value: 2.8 },
  };

  // Single deduplicated GPU texture shared across all 42 farm animals!
  const texLoader = new THREE.TextureLoader();
  const sharedAtlasTex = texLoader.load(
    "/models/animals/library-492bc9c61b8e.jpg"
  );
  sharedAtlasTex.flipY = false;
  sharedAtlasTex.colorSpace = THREE.SRGBColorSpace;
  sharedAtlasTex.wrapS = THREE.RepeatWrapping;
  sharedAtlasTex.wrapT = THREE.RepeatWrapping;
  sharedAtlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  sharedAtlasTex.magFilter = THREE.LinearFilter;
  sharedAtlasTex.anisotropy = 4;

  const pondWaterYInit = getPondWaterSurfaceY();

  const makeCoatMat = (
    protoKey: PrototypeKey,
    coatHex: string,
    coatStrength: number,
    isSubmergedSwimmer = false,
    extra?: {
      preserveWarmBeak?: boolean;
      headHoodHex?: string;
      headHoodStrength?: number;
      headHoodMinY?: number;
      podolianPoints?: number;
      dorsalHex?: string;
      dorsalStrength?: number;
      lowerLegHex?: string;
      lowerLegStrength?: number;
    }
  ): THREE.MeshStandardMaterial => {
    const metrics = PROTOTYPE_METRICS[protoKey];
    const mat = createAnimalGouacheMaterial(sharedAtlasTex, sharedUniforms, {
      coatHex,
      coatStrength,
      baseAtlasLum: metrics.baseAtlasLum,
      rawModelHeight: metrics.height,
      waterClipY: isSubmergedSwimmer ? pondWaterYInit - 0.003 : -999.0,
      preserveWarmBeak: extra?.preserveWarmBeak,
      headHoodHex: extra?.headHoodHex,
      headHoodStrength: extra?.headHoodStrength,
      headHoodMinY: extra?.headHoodMinY,
      podolianPoints: extra?.podolianPoints,
      dorsalHex: extra?.dorsalHex,
      dorsalStrength: extra?.dorsalStrength,
      lowerLegHex: extra?.lowerLegHex,
      lowerLegStrength: extra?.lowerLegStrength,
    });
    disposableMaterials.add(mat);
    return mat;
  };

  const shadowMat = createAnimalContactShadowMaterial();
  disposableMaterials.add(shadowMat);

  // --------------------------------------------------------------------------
  // 5.1 SCENE MESH RAYCASTING FOR COBBLESTONES & EXACT GOAT ROCK LEDGE TOP
  // --------------------------------------------------------------------------
  scene.updateMatrixWorld(true);
  const cobbleMeshes: THREE.Mesh[] = [];
  const rockCandidateMeshes: THREE.Mesh[] = [];
  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (/Cobble/i.test(obj.name)) {
      cobbleMeshes.push(obj);
    }
    if (obj.parent?.name === "RomanCropFields" || /Outcrop|Rock|Stone/i.test(obj.name)) {
      rockCandidateMeshes.push(obj);
    }
  });

  const raycaster = new THREE.Raycaster();
  const downVec = new THREE.Vector3(0, -1, 0);
  const rayOrig = new THREE.Vector3();

  const sampleExactGroundY = (
    x: number,
    z: number,
    checkCobbles = false
  ): number => {
    const baseH = sampleGladeField(x, z).height;
    if (!checkCobbles || cobbleMeshes.length === 0 || distToPath(x, z) > 1.2) {
      return baseH;
    }
    rayOrig.set(x, baseH + 0.75, z);
    raycaster.set(rayOrig, downVec);
    raycaster.near = 0.01;
    raycaster.far = 1.5;
    const hits = raycaster.intersectObjects(cobbleMeshes, false);
    let surfY = baseH;
    for (let i = 0; i < hits.length; i++) {
      const hy = hits[i].point.y;
      if (hy > surfY && hy < baseH + 0.16) {
        surfY = hy;
      }
    }
    return surfY;
  };

  const primaryGoatLedge = GOAT_ROCK_LEDGES[0];
  const sampleGoatLedgeTopY = (x: number, z: number): number => {
    const baseH = sampleGladeField(x, z).height;
    const analyticTopY = baseH + primaryGoatLedge.topOffsetY;
    if (rockCandidateMeshes.length === 0) {
      return analyticTopY;
    }
    rayOrig.set(x, baseH + 1.25, z);
    raycaster.set(rayOrig, downVec);
    raycaster.near = 0.01;
    raycaster.far = 2.0;
    const hits = raycaster.intersectObjects(rockCandidateMeshes, false);
    let bestY = -1e9;
    for (let i = 0; i < hits.length; i++) {
      const hy = hits[i].point.y;
      if (hy >= baseH + 0.12 && hy <= baseH + 0.65 && hy > bestY) {
        bestY = hy;
      }
    }
    return bestY > -1e8 ? bestY : analyticTopY;
  };

  const rng = mulberry32(0x7c9a3f21);
  const allEntities: BaseAnimatedEntity[] = [];
  let shadowCursor = 0;

  const createEntityCore = (
    protoKey: PrototypeKey,
    targetHeight: number,
    primaryMat: THREE.MeshStandardMaterial,
    accentMat: THREE.MeshStandardMaterial | null,
    isSubmergedSwimmer: boolean,
    shadowRx: number,
    shadowRz: number
  ): BaseAnimatedEntity => {
    const root = new THREE.Group();
    const bodyTiltGroup = new THREE.Group();
    root.add(bodyTiltGroup);
    group.add(root);

    const entity: BaseAnimatedEntity = {
      protoKey,
      targetHeight,
      root,
      bodyTiltGroup,
      primaryMat,
      accentMat,
      isSubmergedSwimmer,
      animMode: "idle",
      animPhaseOffset: rng() * 6.0,
      walkAnimSpeed: 1.0,
      attachedRig: null,
      shadowIdx: shadowCursor++,
      shadowRx,
      shadowRz,
    };
    allEntities.push(entity);
    return entity;
  };

  // --------------------------------------------------------------------------
  // 5.2 SPAWN 3 HORSES & 4 CATTLE IN PADDOCK_BOUNDS (>= 2.25m Separation!)
  // --------------------------------------------------------------------------
  interface PaddockAgent {
    entity: BaseAnimatedEntity;
    species: "horse" | "cattle";
    isCalf: boolean;
    motherIdx: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    bodyRadius: number;
    walkSpeed: number;
    state: "walk" | "eat" | "idle";
    timer: number;
    dur: number;
    goalX: number;
    goalZ: number;
    phase: number;
  }

  const darkManeTailMat = makeCoatMat("horse", "#271b16", 0.82);
  const flaxenManeTailMat = makeCoatMat("horse", "#e6cfa3", 0.92);
  const pewterManeTailMat = makeCoatMat("horse", "#6d7079", 0.88);
  const podolianHornMat = makeCoatMat("bull", "#cec2aa", 0.88, false, {
    dorsalHex: "#5e5852",
    dorsalStrength: 0.42,
  });

  const horseAgents: PaddockAgent[] = [
    // 0: Mahogany-Bay Roman Saddle/Farm Horse w/ toasted-chestnut back & dark stockings (1.59m)
    {
      entity: createEntityCore(
        "horse",
        1.59,
        makeCoatMat("horse", "#8f4826", 0.84, false, {
          dorsalHex: "#542513",
          dorsalStrength: 0.74,
          lowerLegHex: "#2c1e18",
          lowerLegStrength: 0.8,
        }),
        darkManeTailMat,
        false,
        0.4,
        0.74
      ),
      species: "horse",
      isCalf: false,
      motherIdx: -1,
      x: 6.92,
      y: 0,
      z: -6.15,
      yaw: 0.55,
      bodyRadius: 0.68,
      walkSpeed: 0.84,
      state: "walk",
      timer: 0.4,
      dur: 5.2,
      goalX: 8.85,
      goalZ: -7.45,
      phase: 0.7,
    },
    // 1: Warm Copper-Chestnut Mare w/ toasted-chestnut back & creamy flaxen mane (1.55m)
    {
      entity: createEntityCore(
        "horse",
        1.55,
        makeCoatMat("horse", "#b45e31", 0.88, false, {
          dorsalHex: "#783618",
          dorsalStrength: 0.7,
          lowerLegHex: "#874220",
          lowerLegStrength: 0.45,
        }),
        flaxenManeTailMat,
        false,
        0.39,
        0.72
      ),
      species: "horse",
      isCalf: false,
      motherIdx: -1,
      x: 6.88,
      y: 0,
      z: -8.35,
      yaw: 1.15,
      bodyRadius: 0.66,
      walkSpeed: 0.8,
      state: "eat",
      timer: 1.1,
      dur: 5.8,
      goalX: 6.88,
      goalZ: -8.35,
      phase: 2.1,
    },
    // 2: Soft Pewter-Dapple Campanian Cob w/ slate dorsal shading (1.52m)
    {
      entity: createEntityCore(
        "horse",
        1.52,
        makeCoatMat("horse", "#9a9da5", 0.89, false, {
          dorsalHex: "#6e727c",
          dorsalStrength: 0.54,
          lowerLegHex: "#52555e",
          lowerLegStrength: 0.58,
        }),
        pewterManeTailMat,
        false,
        0.38,
        0.7
      ),
      species: "horse",
      isCalf: false,
      motherIdx: -1,
      x: 8.92,
      y: 0,
      z: -7.65,
      yaw: -0.65,
      bodyRadius: 0.65,
      walkSpeed: 0.76,
      state: "idle",
      timer: 0.8,
      dur: 4.8,
      goalX: 8.92,
      goalZ: -7.65,
      phase: 3.6,
    },
  ];

  const cowAgents: PaddockAgent[] = [
    // 0: Italic Podolian Plough Ox — warm ivory-parchment (#dcd1bc) + smoky slate-taupe points (1.42m)
    {
      entity: createEntityCore(
        "bull",
        1.42,
        makeCoatMat("bull", "#dcd1bc", 0.93, false, {
          podolianPoints: 1.0,
        }),
        podolianHornMat,
        false,
        0.44,
        0.78
      ),
      species: "cattle",
      isCalf: false,
      motherIdx: -1,
      x: 10.88,
      y: 0,
      z: -5.75,
      yaw: -2.25,
      bodyRadius: 0.7,
      walkSpeed: 0.48,
      state: "idle",
      timer: 1.4,
      dur: 6.2,
      goalX: 10.88,
      goalZ: -5.75,
      phase: 1.3,
    },
    // 1: Podolian Heifer — warm parchment-ivory (#d6cab4) + smoky slate-taupe points (1.30m)
    {
      entity: createEntityCore(
        "cow",
        1.3,
        makeCoatMat("cow", "#d6cab4", 0.92, false, {
          podolianPoints: 0.86,
        }),
        podolianHornMat,
        false,
        0.41,
        0.74
      ),
      species: "cattle",
      isCalf: false,
      motherIdx: -1,
      x: 10.95,
      y: 0,
      z: -8.15,
      yaw: -0.95,
      bodyRadius: 0.66,
      walkSpeed: 0.46,
      state: "eat",
      timer: 0.6,
      dur: 5.9,
      goalX: 10.95,
      goalZ: -8.15,
      phase: 2.8,
    },
    // 2: Warm Russet Campanian Dairy Cow w/ toasted-chestnut dorsal back (1.28m)
    {
      entity: createEntityCore(
        "cow",
        1.28,
        makeCoatMat("cow", "#a65b36", 0.88, false, {
          dorsalHex: "#693118",
          dorsalStrength: 0.72,
          lowerLegHex: "#44261a",
          lowerLegStrength: 0.55,
        }),
        podolianHornMat,
        false,
        0.4,
        0.73
      ),
      species: "cattle",
      isCalf: false,
      motherIdx: -1,
      x: 8.55,
      y: 0,
      z: -10.25,
      yaw: 0.85,
      bodyRadius: 0.65,
      walkSpeed: 0.45,
      state: "eat",
      timer: 1.9,
      dur: 6.4,
      goalX: 8.55,
      goalZ: -10.25,
      phase: 4.1,
    },
    // 3: Young Russet-Fawn Calf w/ cinnamon dorsal back (0.80m)
    {
      entity: createEntityCore(
        "calf",
        0.8,
        makeCoatMat("calf", "#bc7349", 0.87, false, {
          dorsalHex: "#824424",
          dorsalStrength: 0.58,
        }),
        null,
        false,
        0.28,
        0.48
      ),
      species: "cattle",
      isCalf: true,
      motherIdx: 2,
      x: 10.72,
      y: 0,
      z: -10.35,
      yaw: -1.35,
      bodyRadius: 0.5,
      walkSpeed: 0.58,
      state: "walk",
      timer: 0.3,
      dur: 4.5,
      goalX: 9.85,
      goalZ: -9.65,
      phase: 5.2,
    },
  ];

  const paddockAgents: PaddockAgent[] = [...horseAgents, ...cowAgents];

  // --------------------------------------------------------------------------
  // 5.3 SPAWN 6 SHEEP & 5 GOATS IN SHEEP_PASTURE_BOUNDS
  // --------------------------------------------------------------------------
  interface PastureAgent {
    entity: BaseAnimatedEntity;
    species: "sheep" | "goat";
    isYoung: boolean;
    isRockPerchedGoat: boolean;
    anchorX: number;
    anchorZ: number;
    motherIdx: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    bodyRadius: number;
    sepRadius: number;
    walkSpeed: number;
    state: "walk" | "eat" | "idle";
    timer: number;
    dur: number;
    goalX: number;
    goalZ: number;
    phase: number;
  }

  const sheepAgents: PastureAgent[] = [
    // 0: Warm Cream Bellwether Ram/Wether (0.76m)
    {
      entity: createEntityCore(
        "sheep",
        0.76,
        makeCoatMat("sheep", "#efe4cf", 0.88),
        null,
        false,
        0.27,
        0.38
      ),
      species: "sheep",
      isYoung: false,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: -1,
      x: 2.35,
      y: 0,
      z: -16.25,
      yaw: 0.65,
      bodyRadius: 0.52,
      sepRadius: 0.63,
      walkSpeed: 0.44,
      state: "eat",
      timer: 0.9,
      dur: 5.4,
      goalX: 2.35,
      goalZ: -16.25,
      phase: 0.4,
    },
    // 1: Warm Cream Ewe (0.73m)
    {
      entity: createEntityCore(
        "sheep",
        0.73,
        makeCoatMat("sheep", "#f3ead8", 0.9),
        null,
        false,
        0.26,
        0.37
      ),
      species: "sheep",
      isYoung: false,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: -1,
      x: 0.95,
      y: 0,
      z: -16.65,
      yaw: 1.25,
      bodyRadius: 0.52,
      sepRadius: 0.62,
      walkSpeed: 0.43,
      state: "walk",
      timer: 0.5,
      dur: 4.4,
      goalX: 1.85,
      goalZ: -15.45,
      phase: 1.6,
    },
    // 2: Toasted Oatmeal Ewe (0.71m)
    {
      entity: createEntityCore(
        "sheep",
        0.71,
        makeCoatMat("sheep", "#dccbb2", 0.86),
        null,
        false,
        0.25,
        0.36
      ),
      species: "sheep",
      isYoung: false,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: -1,
      x: 3.75,
      y: 0,
      z: -16.95,
      yaw: -0.75,
      bodyRadius: 0.52,
      sepRadius: 0.62,
      walkSpeed: 0.42,
      state: "eat",
      timer: 1.7,
      dur: 5.8,
      goalX: 3.75,
      goalZ: -16.95,
      phase: 2.9,
    },
    // 3: Authentic Roman Pullus Dark-Walnut Sheep (0.70m)
    {
      entity: createEntityCore(
        "sheep",
        0.7,
        makeCoatMat("sheep", "#564339", 0.88),
        null,
        false,
        0.25,
        0.36
      ),
      species: "sheep",
      isYoung: false,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: -1,
      x: 1.15,
      y: 0,
      z: -13.65,
      yaw: 2.1,
      bodyRadius: 0.52,
      sepRadius: 0.62,
      walkSpeed: 0.43,
      state: "eat",
      timer: 1.2,
      dur: 5.1,
      goalX: 1.15,
      goalZ: -13.65,
      phase: 3.8,
    },
    // 4: Lamb #1 (0.46m, stays near Ewe #1)
    {
      entity: createEntityCore(
        "sheep",
        0.46,
        makeCoatMat("sheep", "#f7f1e4", 0.92),
        null,
        false,
        0.18,
        0.26
      ),
      species: "sheep",
      isYoung: true,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: 1,
      x: 1.65,
      y: 0,
      z: -17.35,
      yaw: 0.95,
      bodyRadius: 0.42,
      sepRadius: 0.44,
      walkSpeed: 0.56,
      state: "walk",
      timer: 0.3,
      dur: 3.6,
      goalX: 1.35,
      goalZ: -16.15,
      phase: 4.7,
    },
    // 5: Lamb #2 (0.46m, stays near Ewe #2)
    {
      entity: createEntityCore(
        "sheep",
        0.46,
        makeCoatMat("sheep", "#f5eee0", 0.92),
        null,
        false,
        0.18,
        0.26
      ),
      species: "sheep",
      isYoung: true,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: 2,
      x: 4.82,
      y: 0,
      z: -17.38,
      yaw: -1.1,
      bodyRadius: 0.42,
      sepRadius: 0.44,
      walkSpeed: 0.56,
      state: "eat",
      timer: 1.0,
      dur: 4.2,
      goalX: 4.82,
      goalZ: -17.38,
      phase: 5.5,
    },
  ];

  const goatAgents: PastureAgent[] = [
    // 0: ONLY 1 Goat perched right at the exact center (6.75, -14.35) of GOAT_ROCK_LEDGES[0]!
    {
      entity: createEntityCore(
        "goat",
        0.76,
        makeCoatMat("goat", "#dfd1bb", 0.82),
        null,
        false,
        0.22,
        0.34
      ),
      species: "goat",
      isYoung: false,
      isRockPerchedGoat: true,
      anchorX: primaryGoatLedge.x,
      anchorZ: primaryGoatLedge.z,
      motherIdx: -1,
      x: primaryGoatLedge.x,
      y: 0,
      z: primaryGoatLedge.z,
      yaw: -0.92,
      bodyRadius: 0.45,
      sepRadius: 0.62,
      walkSpeed: 0.0,
      state: "idle",
      timer: 0.8,
      dur: 5.2,
      goalX: primaryGoatLedge.x,
      goalZ: primaryGoatLedge.z,
      phase: 0.9,
    },
    // 1: Warm Russet Adult Billy on southeast pasture turf (0.80m)
    {
      entity: createEntityCore(
        "goat",
        0.8,
        makeCoatMat("goat", "#8f4e32", 0.84),
        null,
        false,
        0.25,
        0.38
      ),
      species: "goat",
      isYoung: false,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: -1,
      x: 8.35,
      y: 0,
      z: -13.35,
      yaw: -1.75,
      bodyRadius: 0.52,
      sepRadius: 0.63,
      walkSpeed: 0.52,
      state: "eat",
      timer: 1.5,
      dur: 5.0,
      goalX: 8.35,
      goalZ: -13.35,
      phase: 2.0,
    },
    // 2: Warm Fawn Nanny on pasture turf (0.76m)
    {
      entity: createEntityCore(
        "goat",
        0.76,
        makeCoatMat("goat", "#c59e73", 0.86),
        null,
        false,
        0.24,
        0.36
      ),
      species: "goat",
      isYoung: false,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: -1,
      x: 8.45,
      y: 0,
      z: -16.25,
      yaw: -0.55,
      bodyRadius: 0.52,
      sepRadius: 0.62,
      walkSpeed: 0.5,
      state: "walk",
      timer: 0.6,
      dur: 4.5,
      goalX: 6.95,
      goalZ: -16.85,
      phase: 3.2,
    },
    // 3: Slate-Grey Campanian Nanny on pasture turf (0.74m)
    {
      entity: createEntityCore(
        "goat",
        0.74,
        makeCoatMat("goat", "#767982", 0.86),
        null,
        false,
        0.24,
        0.35
      ),
      species: "goat",
      isYoung: false,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: -1,
      x: 6.45,
      y: 0,
      z: -16.85,
      yaw: 0.85,
      bodyRadius: 0.52,
      sepRadius: 0.62,
      walkSpeed: 0.5,
      state: "eat",
      timer: 1.9,
      dur: 5.3,
      goalX: 6.45,
      goalZ: -16.85,
      phase: 4.4,
    },
    // 4: Goat Kid on pasture turf (0.48m, stays near Fawn Nanny #2)
    {
      entity: createEntityCore(
        "goat",
        0.48,
        makeCoatMat("goat", "#e6d8c3", 0.88),
        null,
        false,
        0.17,
        0.25
      ),
      species: "goat",
      isYoung: true,
      isRockPerchedGoat: false,
      anchorX: 0,
      anchorZ: 0,
      motherIdx: 2,
      x: 7.65,
      y: 0,
      z: -17.15,
      yaw: -0.35,
      bodyRadius: 0.42,
      sepRadius: 0.44,
      walkSpeed: 0.62,
      state: "walk",
      timer: 0.4,
      dur: 3.4,
      goalX: 8.15,
      goalZ: -16.45,
      phase: 5.7,
    },
  ];

  const groundPastureAgents: PastureAgent[] = [
    ...sheepAgents,
    ...goatAgents.filter((g) => !g.isRockPerchedGoat),
  ];

  // --------------------------------------------------------------------------
  // 5.4 SPAWN 5 PIGS IN PIG_PEN_BOUNDS (x in [7.15, 9.85], z in [-2.45, -0.25])
  //     Inset >= 0.52m inside wattle walls -> x in [7.67, 9.33], z in [-1.93, -0.77]
  // --------------------------------------------------------------------------
  interface PigAgent {
    entity: BaseAnimatedEntity;
    isPiglet: boolean;
    x: number;
    y: number;
    z: number;
    yaw: number;
    walkSpeed: number;
    state: "walk" | "root";
    timer: number;
    dur: number;
    goalX: number;
    goalZ: number;
    rootBow: number;
    phase: number;
  }

  const pigAgents: PigAgent[] = [
    // 0: Woodland Umber Adult Roman Hog/Sow (0.66m)
    {
      entity: createEntityCore(
        "pig",
        0.66,
        makeCoatMat("pig", "#634839", 0.86),
        null,
        false,
        0.26,
        0.42
      ),
      isPiglet: false,
      x: 9.16,
      y: 0,
      z: -0.9,
      yaw: -2.15,
      walkSpeed: 0.36,
      state: "root",
      timer: 0.8,
      dur: 4.8,
      goalX: 9.16,
      goalZ: -0.9,
      rootBow: 0.14,
      phase: 0.5,
    },
    // 1: Warm Terracotta-Rose Adult Sow (0.62m)
    {
      entity: createEntityCore(
        "pig",
        0.62,
        makeCoatMat("pig", "#b87562", 0.84),
        null,
        false,
        0.24,
        0.4
      ),
      isPiglet: false,
      x: 7.82,
      y: 0,
      z: -0.88,
      yaw: 1.45,
      walkSpeed: 0.35,
      state: "root",
      timer: 1.6,
      dur: 5.2,
      goalX: 7.82,
      goalZ: -0.88,
      rootBow: 0.14,
      phase: 2.1,
    },
    // 2: Piglet #1 (0.35m)
    {
      entity: createEntityCore(
        "pig",
        0.35,
        makeCoatMat("pig", "#c98972", 0.85),
        null,
        false,
        0.14,
        0.23
      ),
      isPiglet: true,
      x: 9.2,
      y: 0,
      z: -1.82,
      yaw: -0.85,
      walkSpeed: 0.44,
      state: "walk",
      timer: 0.4,
      dur: 3.4,
      goalX: 8.85,
      goalZ: -1.78,
      rootBow: 0.0,
      phase: 3.3,
    },
    // 3: Piglet #2 (0.35m)
    {
      entity: createEntityCore(
        "pig",
        0.35,
        makeCoatMat("pig", "#9e674f", 0.84),
        null,
        false,
        0.14,
        0.23
      ),
      isPiglet: true,
      x: 8.5,
      y: 0,
      z: -1.84,
      yaw: 0.45,
      walkSpeed: 0.44,
      state: "root",
      timer: 1.1,
      dur: 3.8,
      goalX: 8.5,
      goalZ: -1.84,
      rootBow: 0.12,
      phase: 4.5,
    },
    // 4: Piglet #3 (0.35m)
    {
      entity: createEntityCore(
        "pig",
        0.35,
        makeCoatMat("pig", "#d1967e", 0.86),
        null,
        false,
        0.14,
        0.23
      ),
      isPiglet: true,
      x: 8.48,
      y: 0,
      z: -1.16,
      yaw: 2.25,
      walkSpeed: 0.44,
      state: "walk",
      timer: 0.7,
      dur: 3.2,
      goalX: 8.62,
      goalZ: -1.24,
      rootBow: 0.0,
      phase: 5.6,
    },
  ];

  // --------------------------------------------------------------------------
  // 5.5 SPAWN 9 CHICKENS AROUND HEN_ARK_BOX (x in [1.2, 5.2], z in [-7.2, -5.1])
  //     1 Rooster (0.42m), 5 Hens (0.34m), 3 Fluffy Golden Chicks (0.17m)
  // --------------------------------------------------------------------------
  interface ChickenAgent {
    entity: BaseAnimatedEntity;
    role: "rooster" | "hen" | "chick";
    motherIdx: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    bodyRadius: number;
    sepRadius: number;
    walkSpeed: number;
    state: "walk" | "eat" | "idle";
    timer: number;
    dur: number;
    goalX: number;
    goalZ: number;
    phase: number;
  }

  const chickenInitSpecs: {
    role: ChickenAgent["role"];
    height: number;
    coatHex: string;
    sx: number;
    sz: number;
    motherIdx: number;
  }[] = [
    // 0: Copper-Gold Roman Gallus Rooster (0.42m)
    {
      role: "rooster",
      height: 0.42,
      coatHex: "#b85c28",
      sx: 2.92,
      sz: -5.28,
      motherIdx: -1,
    },
    // 1..5: 5 Red, Buff & Dark-Umber Hens (0.34m)
    {
      role: "hen",
      height: 0.34,
      coatHex: "#a84e2e",
      sx: 2.15,
      sz: -5.26,
      motherIdx: -1,
    },
    {
      role: "hen",
      height: 0.34,
      coatHex: "#cfa265",
      sx: 1.38,
      sz: -5.28,
      motherIdx: -1,
    },
    {
      role: "hen",
      height: 0.34,
      coatHex: "#9e482b",
      sx: 2.92,
      sz: -5.96,
      motherIdx: -1,
    },
    {
      role: "hen",
      height: 0.34,
      coatHex: "#d6ad72",
      sx: 1.38,
      sz: -5.96,
      motherIdx: -1,
    },
    {
      role: "hen",
      height: 0.34,
      coatHex: "#5c463b",
      sx: 5.02,
      sz: -7.02,
      motherIdx: -1,
    },
    // 6..8: 3 Fluffy Golden Chicks (0.17m)
    {
      role: "chick",
      height: 0.17,
      coatHex: "#efd067",
      sx: 2.15,
      sz: -5.95,
      motherIdx: 1,
    },
    {
      role: "chick",
      height: 0.17,
      coatHex: "#f2d673",
      sx: 1.48,
      sz: -6.62,
      motherIdx: 1,
    },
    {
      role: "chick",
      height: 0.17,
      coatHex: "#eccb5e",
      sx: 2.26,
      sz: -6.62,
      motherIdx: 1,
    },
  ];

  const chickenAgents: ChickenAgent[] = chickenInitSpecs.map((sp, idx) => ({
    entity: createEntityCore(
      "chicken",
      sp.height,
      makeCoatMat("chicken", sp.coatHex, 0.88, false, {
        preserveWarmBeak: true,
      }),
      null,
      false,
      sp.role === "chick" ? 0.09 : 0.15,
      sp.role === "chick" ? 0.12 : 0.2
    ),
    role: sp.role,
    motherIdx: sp.motherIdx,
    x: sp.sx,
    y: 0,
    z: sp.sz,
    yaw: (rng() - 0.5) * Math.PI * 2,
    bodyRadius: 0.5,
    sepRadius: 0.34,
    walkSpeed: sp.role === "chick" ? 0.44 : 0.38,
    state: idx % 3 === 0 ? "eat" : idx % 3 === 1 ? "walk" : "idle",
    timer: rng() * 1.6,
    dur: 2.4 + rng() * 2.4,
    goalX: sp.sx,
    goalZ: sp.sz,
    phase: rng() * Math.PI * 2,
  }));

  // --------------------------------------------------------------------------
  // 5.6 SPAWN 6 DUCKS & 4 CAPITOLINE WHITE GUARD GEESE
  //     - Pond Swimmers (4 Ducks + 1 Goose): pondDist <= 0.76, >= 0.88m apart,
  //       submerged in pond water (-0.115m ducks, -0.16m goose) w/ uWaterClipY!
  //     - Bank Ducks (2): outer mossy bank pondDist in [1.24, 1.50]
  //     - Verge Geese (3): spaced gaggle in x in [-0.4, +1.8], z in [-11.5, -7.2]
  // --------------------------------------------------------------------------
  interface PondSwimmerAgent {
    entity: BaseAnimatedEntity;
    species: "duck" | "goose";
    submergeDepth: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    orbitAngle: number;
    orbitRadialNorm: number;
    currentSpeed: number;
    dabbleBlend: number;
    state: "glide" | "dabble";
    timer: number;
    dur: number;
    phase: number;
  }

  // 5 harmonious clockwise swimmers spaced evenly by 2*PI/5 (72 deg -> ~1.28m apart!)
  const pondSwimmerAgents: PondSwimmerAgent[] = [
    // 0: Serene Capitoline White Pond Goose (0.54m, submerged -0.16m)
    {
      entity: createEntityCore(
        "goose",
        0.54,
        makeCoatMat("goose", "#f5efe4", 0.92, true, { preserveWarmBeak: true }),
        null,
        true,
        0.1,
        0.1
      ),
      species: "goose",
      submergeDepth: 0.16,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      orbitAngle: 0.0,
      orbitRadialNorm: 0.58,
      currentSpeed: 0.2,
      dabbleBlend: 0.0,
      state: "glide",
      timer: 0.5,
      dur: 8.0,
      phase: 0.4,
    },
    // 1: Swimming Mallard Drake #1 (0.34m, submerged -0.115m)
    {
      entity: createEntityCore(
        "duck",
        0.34,
        makeCoatMat("duck", "#a89882", 0.84, true, {
          preserveWarmBeak: true,
          headHoodHex: "#1e5c45",
          headHoodStrength: 0.82,
          headHoodMinY: 0.52,
        }),
        null,
        true,
        0.1,
        0.1
      ),
      species: "duck",
      submergeDepth: 0.115,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      orbitAngle: (Math.PI * 2 * 1) / 5,
      orbitRadialNorm: 0.62,
      currentSpeed: 0.2,
      dabbleBlend: 0.0,
      state: "glide",
      timer: 1.2,
      dur: 5.5,
      phase: 1.7,
    },
    // 2: Swimming Mottled Brown Duck #1 (0.34m, submerged -0.115m)
    {
      entity: createEntityCore(
        "duck",
        0.34,
        makeCoatMat("duck", "#9c7654", 0.85, true, { preserveWarmBeak: true }),
        null,
        true,
        0.1,
        0.1
      ),
      species: "duck",
      submergeDepth: 0.115,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      orbitAngle: (Math.PI * 2 * 2) / 5,
      orbitRadialNorm: 0.6,
      currentSpeed: 0.2,
      dabbleBlend: 0.0,
      state: "dabble",
      timer: 0.4,
      dur: 2.2,
      phase: 2.9,
    },
    // 3: Swimming Mallard Drake #2 (0.34m, submerged -0.115m)
    {
      entity: createEntityCore(
        "duck",
        0.34,
        makeCoatMat("duck", "#afa08a", 0.84, true, {
          preserveWarmBeak: true,
          headHoodHex: "#1d5842",
          headHoodStrength: 0.82,
          headHoodMinY: 0.52,
        }),
        null,
        true,
        0.1,
        0.1
      ),
      species: "duck",
      submergeDepth: 0.115,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      orbitAngle: (Math.PI * 2 * 3) / 5,
      orbitRadialNorm: 0.63,
      currentSpeed: 0.2,
      dabbleBlend: 0.0,
      state: "glide",
      timer: 2.1,
      dur: 6.0,
      phase: 4.1,
    },
    // 4: Swimming Mottled Warm-Buff Duck #2 (0.34m, submerged -0.115m)
    {
      entity: createEntityCore(
        "duck",
        0.34,
        makeCoatMat("duck", "#aa835f", 0.85, true, { preserveWarmBeak: true }),
        null,
        true,
        0.1,
        0.1
      ),
      species: "duck",
      submergeDepth: 0.115,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      orbitAngle: (Math.PI * 2 * 4) / 5,
      orbitRadialNorm: 0.59,
      currentSpeed: 0.2,
      dabbleBlend: 0.0,
      state: "glide",
      timer: 1.5,
      dur: 5.2,
      phase: 5.3,
    },
  ];

  const evalPondPoint = (
    angle: number,
    normDist: number
  ): { x: number; z: number } => {
    const warp =
      Math.sin(angle * 2.0 + 0.6) * 0.08 + Math.cos(angle * 3.0 - 0.4) * 0.05;
    const r = normDist * (1.0 + warp);
    return {
      x: WATERFOWL_POND.cx + Math.cos(angle) * WATERFOWL_POND.rx * r,
      z: WATERFOWL_POND.cz + Math.sin(angle) * WATERFOWL_POND.rz * r,
    };
  };

  for (let i = 0; i < pondSwimmerAgents.length; i++) {
    const sw = pondSwimmerAgents[i];
    const pt = evalPondPoint(sw.orbitAngle, sw.orbitRadialNorm);
    sw.x = pt.x;
    sw.z = pt.z;
    sw.yaw = sw.orbitAngle + Math.PI * 0.5;
  }

  interface BankDuckAgent {
    entity: BaseAnimatedEntity;
    x: number;
    y: number;
    z: number;
    yaw: number;
    bodyRadius: number;
    sepRadius: number;
    bankAngle: number;
    bankDir: 1 | -1;
    bankNormDist: number;
    state: "walk" | "idle";
    timer: number;
    dur: number;
    phase: number;
  }

  // 2 Outer Mossy Bank Waddlers (pondDist in [1.26, 1.48] on sunny SE pond rim)
  const bankDuckAgents: BankDuckAgent[] = [
    {
      entity: createEntityCore(
        "duck",
        0.34,
        makeCoatMat("duck", "#aba08b", 0.84, false, {
          preserveWarmBeak: true,
          headHoodHex: "#1e5c45",
          headHoodStrength: 0.82,
          headHoodMinY: 0.52,
        }),
        null,
        false,
        0.15,
        0.21
      ),
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      bodyRadius: 0.5,
      sepRadius: 0.35,
      bankAngle: 0.35,
      bankDir: 1,
      bankNormDist: 1.34,
      state: "walk",
      timer: 0.5,
      dur: 3.8,
      phase: 1.1,
    },
    {
      entity: createEntityCore(
        "duck",
        0.34,
        makeCoatMat("duck", "#9f7a58", 0.85, false, { preserveWarmBeak: true }),
        null,
        false,
        0.15,
        0.21
      ),
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      bodyRadius: 0.5,
      sepRadius: 0.35,
      bankAngle: 1.08,
      bankDir: -1,
      bankNormDist: 1.38,
      state: "idle",
      timer: 0.9,
      dur: 3.2,
      phase: 3.4,
    },
  ];

  for (let i = 0; i < bankDuckAgents.length; i++) {
    const bd = bankDuckAgents[i];
    const pt = evalPondPoint(bd.bankAngle, bd.bankNormDist);
    bd.x = pt.x;
    bd.z = pt.z;
    bd.yaw = bd.bankAngle + Math.PI * 0.5;
  }

  interface VergeGooseAgent {
    entity: BaseAnimatedEntity;
    gaggleRank: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    bodyRadius: number;
    sepRadius: number;
    wpIdx: number;
    state: "walk" | "graze" | "idle";
    timer: number;
    dur: number;
    bowPitch: number;
    phase: number;
  }

  // Grassy verge patrol loop strictly inside x in [-0.4, +1.8], z in [-11.5, -7.2] and dry outside pond!
  const GOOSE_VERGE_WAYPOINTS: [number, number][] = [
    [-0.18, -8.55],
    [-0.12, -10.25],
    [0.55, -11.15],
    [1.52, -10.95],
    [0.72, -10.55],
    [-0.14, -9.45],
  ];

  const vergeGooseAgents: VergeGooseAgent[] = [
    // 0: Lead Capitoline Guard Gander (0.54m)
    {
      entity: createEntityCore(
        "goose",
        0.54,
        makeCoatMat("goose", "#f6f0e6", 0.92, false, {
          preserveWarmBeak: true,
        }),
        null,
        false,
        0.19,
        0.27
      ),
      gaggleRank: 0,
      x: -0.15,
      y: 0,
      z: -9.15,
      yaw: 0.0,
      bodyRadius: 0.52,
      sepRadius: 0.39,
      wpIdx: 1,
      state: "walk",
      timer: 0.6,
      dur: 5.5,
      bowPitch: 0,
      phase: 0.6,
    },
    // 1: Gaggle Follower #1 (0.54m, spaced >= 0.80m behind leader)
    {
      entity: createEntityCore(
        "goose",
        0.54,
        makeCoatMat("goose", "#f4ede2", 0.92, false, {
          preserveWarmBeak: true,
        }),
        null,
        false,
        0.19,
        0.27
      ),
      gaggleRank: 1,
      x: -0.22,
      y: 0,
      z: -8.3,
      yaw: 0.0,
      bodyRadius: 0.52,
      sepRadius: 0.39,
      wpIdx: 1,
      state: "walk",
      timer: 0.3,
      dur: 5.5,
      bowPitch: 0,
      phase: 2.2,
    },
    // 2: Gaggle Follower #2 (0.54m, spaced >= 0.80m in echelon)
    {
      entity: createEntityCore(
        "goose",
        0.54,
        makeCoatMat("goose", "#f3ece0", 0.92, false, {
          preserveWarmBeak: true,
        }),
        null,
        false,
        0.19,
        0.27
      ),
      gaggleRank: 2,
      x: 0.45,
      y: 0,
      z: -10.85,
      yaw: 0.45,
      bodyRadius: 0.52,
      sepRadius: 0.39,
      wpIdx: 1,
      state: "graze",
      timer: 1.1,
      dur: 4.5,
      bowPitch: 0.14,
      phase: 3.9,
    },
  ];

  // --------------------------------------------------------------------------
  // 5.7 INSTANCED #2c1c30 GROUND-CONTACT SHADOW PUDDLES (+0.02 m)
  // --------------------------------------------------------------------------
  const totalShadows = shadowCursor;
  const shadowGeo = new THREE.PlaneGeometry(2, 2);
  shadowGeo.rotateX(-Math.PI * 0.5);
  disposableGeometries.add(shadowGeo);

  const shadowStrengthArr = new Float32Array(totalShadows);
  const shadowStrengthAttr = new THREE.InstancedBufferAttribute(
    shadowStrengthArr,
    1
  );
  shadowStrengthAttr.setUsage(THREE.DynamicDrawUsage);
  shadowGeo.setAttribute("aShadowStrength", shadowStrengthAttr);

  const shadowInst = new THREE.InstancedMesh(
    shadowGeo,
    shadowMat,
    totalShadows
  );
  shadowInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shadowInst.frustumCulled = false;
  shadowInst.renderOrder = 1;
  group.add(shadowInst);

  const shadowDummy = new THREE.Object3D();
  const writeShadowPuddle = (
    idx: number,
    x: number,
    groundY: number,
    z: number,
    yaw: number,
    rx: number,
    rz: number,
    strength: number
  ): void => {
    shadowDummy.position.set(x, groundY + 0.02, z);
    shadowDummy.rotation.set(0, yaw, 0);
    shadowDummy.scale.set(rx, 1, rz);
    shadowDummy.updateMatrix();
    shadowInst.setMatrixAt(idx, shadowDummy.matrix);
    shadowStrengthArr[idx] = strength;
  };

  // --------------------------------------------------------------------------
  // 5.8 ENCLOSURE CLAMPS, VILLAGER BUBBLES (>= 1.45m) & SEPARATION SOLVERS
  // --------------------------------------------------------------------------

  // Default initial station guard points used during pre-warm before live villagers attach
  const DEFAULT_PREWARM_VILLAGER_SPOTS: VillagerAvoidPoint[] = [
    { x: 3.78, z: -13.85 }, // Silvanus SHEEP_MILKING_SPOT
    { x: 5.55, z: -14.2 }, // Silvanus goat ledge watch
    { x: 8.45, z: -5.62 }, // Statius PADDOCK_MANGER
    { x: 0.18, z: -7.75 }, // Clara POND_FEED
    { x: 3.25, z: -6.45 }, // Clara HEN_ARK feed
  ];

  const liveVillagerScratch: VillagerAvoidPoint[] = [];
  const collectActiveVillagerPoints = (
    explicitPoints?: VillagerAvoidPoint[]
  ): VillagerAvoidPoint[] => {
    if (explicitPoints && explicitPoints.length > 0) {
      return explicitPoints;
    }
    const villagerGroup = scene.getObjectByName("TinyGladeRomanVillagers");
    if (villagerGroup) {
      liveVillagerScratch.length = 0;
      for (let i = 0; i < villagerGroup.children.length; i++) {
        const ch = villagerGroup.children[i];
        if (ch instanceof THREE.Group) {
          liveVillagerScratch.push({ x: ch.position.x, z: ch.position.z });
        }
      }
      if (liveVillagerScratch.length > 0) {
        return liveVillagerScratch;
      }
    }
    return DEFAULT_PREWARM_VILLAGER_SPOTS;
  };

  const enforceVillagerBubbles = (
    pos: { x: number; z: number },
    bodyRadius: number,
    villagers: VillagerAvoidPoint[],
    centerHintX: number,
    centerHintZ: number
  ): void => {
    const bubbleRad = Math.max(1.46, bodyRadius + 0.96);
    for (let i = 0; i < villagers.length; i++) {
      const vp = villagers[i];
      const dx = pos.x - vp.x;
      const dz = pos.z - vp.z;
      const d = Math.hypot(dx, dz);
      if (d < bubbleRad) {
        // Bias escape direction gently toward open enclosure center so animals never pin against fences/mangers
        const toCenterX = centerHintX - vp.x;
        const toCenterZ = centerHintZ - vp.z;
        const cLen = Math.hypot(toCenterX, toCenterZ) || 1.0;
        let rx = d > 1e-4 ? dx / d : toCenterX / cLen;
        let rz = d > 1e-4 ? dz / d : toCenterZ / cLen;
        rx = rx * 0.78 + (toCenterX / cLen) * 0.22;
        rz = rz * 0.78 + (toCenterZ / cLen) * 0.22;
        const rLen = Math.hypot(rx, rz) || 1.0;
        pos.x = vp.x + (rx / rLen) * bubbleRad;
        pos.z = vp.z + (rz / rLen) * bubbleRad;
      }
    }
  };

  const computeVillagerSteerOffset = (
    x: number,
    z: number,
    bodyRadius: number,
    villagers: VillagerAvoidPoint[]
  ): { sx: number; sz: number } => {
    let sx = 0;
    let sz = 0;
    const senseRad = Math.max(1.46, bodyRadius + 0.95) + 0.75;
    for (let i = 0; i < villagers.length; i++) {
      const vp = villagers[i];
      const dx = x - vp.x;
      const dz = z - vp.z;
      const d = Math.hypot(dx, dz);
      if (d < senseRad && d > 1e-4) {
        const w = (senseRad - d) / senseRad;
        sx += (dx / d) * w * 1.4;
        sz += (dz / d) * w * 1.4;
      }
    }
    return { sx, sz };
  };

  const clampPaddockPos = (pos: { x: number; z: number }): void => {
    // >= 1.02m inside all 4 paddock fences, outside manger (+0.56m) & trough (+0.48m)
    pos.x = clamp(pos.x, PADDOCK_BOUNDS.minX + 1.02, PADDOCK_BOUNDS.maxX - 1.02);
    pos.z = clamp(pos.z, PADDOCK_BOUNDS.minZ + 1.02, PADDOCK_BOUNDS.maxZ - 1.02);
    pushOutOfRectBox(pos, PADDOCK_MANGER_BOX, 0.56);
    pushOutOfRectBox(pos, PADDOCK_TROUGH_BOX, 0.48);
    pos.x = clamp(pos.x, PADDOCK_BOUNDS.minX + 1.02, PADDOCK_BOUNDS.maxX - 1.02);
    pos.z = clamp(pos.z, PADDOCK_BOUNDS.minZ + 1.02, PADDOCK_BOUNDS.maxZ - 1.02);
  };

  const computePaddockPeerSteer = (selfIdx: number): { sx: number; sz: number } => {
    const self = paddockAgents[selfIdx];
    let sx = 0;
    let sz = 0;
    const senseRad = 2.65;
    for (let j = 0; j < paddockAgents.length; j++) {
      if (j === selfIdx) continue;
      const peer = paddockAgents[j];
      const dx = self.x - peer.x;
      const dz = self.z - peer.z;
      const d = Math.hypot(dx, dz);
      if (d < senseRad && d > 1e-4) {
        const w = (senseRad - d) / senseRad;
        sx += (dx / d) * w * 1.85;
        sz += (dz / d) * w * 1.85;
      }
    }
    // Gentle inward cushion from perimeter fences so horses/bulls never pin nose-to-flank along rails
    const cxPad = 8.95;
    const czPad = -7.85;
    if (self.x < PADDOCK_BOUNDS.minX + 1.35 || self.x > PADDOCK_BOUNDS.maxX - 1.35) {
      sx += (cxPad - self.x) * 0.25;
    }
    if (self.z < PADDOCK_BOUNDS.minZ + 1.35 || self.z > PADDOCK_BOUNDS.maxZ - 1.35) {
      sz += (czPad - self.z) * 0.25;
    }
    return { sx, sz };
  };

  const pickSpacedPaddockGoal = (selfIdx: number): { x: number; z: number } => {
    let bestX = 8.9;
    let bestZ = -7.8;
    let bestScore = -1e9;
    for (let k = 0; k < 7; k++) {
      const cand = {
        x: 6.72 + rng() * 4.35,
        z: -10.45 + rng() * 4.65,
      };
      clampPaddockPos(cand);
      let minPeerD = 99.0;
      for (let j = 0; j < paddockAgents.length; j++) {
        if (j === selfIdx) continue;
        const p = paddockAgents[j];
        minPeerD = Math.min(minPeerD, Math.hypot(cand.x - p.x, cand.z - p.z));
      }
      const fenceClear = Math.min(
        cand.x - PADDOCK_BOUNDS.minX,
        PADDOCK_BOUNDS.maxX - cand.x,
        cand.z - PADDOCK_BOUNDS.minZ,
        PADDOCK_BOUNDS.maxZ - cand.z
      );
      const score = minPeerD + fenceClear * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestX = cand.x;
        bestZ = cand.z;
      }
    }
    return { x: bestX, z: bestZ };
  };

  const clampGroundPasturePos = (
    pos: { x: number; z: number },
    pad: number
  ): void => {
    pos.x = clamp(
      pos.x,
      SHEEP_PASTURE_BOUNDS.minX + 0.72,
      SHEEP_PASTURE_BOUNDS.maxX - 0.72
    );
    pos.z = clamp(
      pos.z,
      SHEEP_PASTURE_BOUNDS.minZ + 0.72,
      SHEEP_PASTURE_BOUNDS.maxZ - 0.72
    );
    // Ovile L-shaped wattle windbreak segments
    pushOutOfSegment(pos, 2.2, -14.85, 4.75, -14.85, 0.34 + pad * 0.45);
    pushOutOfSegment(pos, 2.2, -14.85, 2.2, -13.65, 0.34 + pad * 0.45);
    // Milking stool & pail
    pushOutOfCircle(
      pos,
      SHEEP_MILKING_SPOT.stoolX,
      SHEEP_MILKING_SPOT.stoolZ,
      0.55 + pad * 0.4
    );
    pushOutOfCircle(
      pos,
      SHEEP_MILKING_SPOT.pailX,
      SHEEP_MILKING_SPOT.pailZ,
      0.45 + pad * 0.4
    );
    // Keep ALL ground pasture animals completely clear of GOAT_ROCK_LEDGES!
    for (let i = 0; i < GOAT_ROCK_LEDGES.length; i++) {
      const gr = GOAT_ROCK_LEDGES[i];
      pushOutOfCircle(pos, gr.x, gr.z, gr.radius + 0.48);
    }
    pos.x = clamp(
      pos.x,
      SHEEP_PASTURE_BOUNDS.minX + 0.72,
      SHEEP_PASTURE_BOUNDS.maxX - 0.72
    );
    pos.z = clamp(
      pos.z,
      SHEEP_PASTURE_BOUNDS.minZ + 0.72,
      SHEEP_PASTURE_BOUNDS.maxZ - 0.72
    );
  };

  const clampPigPenPos = (pos: { x: number; z: number }): void => {
    // >= 0.52m inside all 4 wattle walls: x in [7.67, 9.33], z in [-1.93, -0.77]
    pos.x = clamp(pos.x, PIG_PEN_BOUNDS.minX + 0.52, PIG_PEN_BOUNDS.maxX - 0.52);
    pos.z = clamp(pos.z, PIG_PEN_BOUNDS.minZ + 0.52, PIG_PEN_BOUNDS.maxZ - 0.52);
    pushOutOfCircle(pos, PIG_WALLOW.troughX, PIG_WALLOW.troughZ, 0.34);
    pos.x = clamp(pos.x, PIG_PEN_BOUNDS.minX + 0.52, PIG_PEN_BOUNDS.maxX - 0.52);
    pos.z = clamp(pos.z, PIG_PEN_BOUNDS.minZ + 0.52, PIG_PEN_BOUNDS.maxZ - 0.52);
  };

  const clampChickenPos = (pos: { x: number; z: number }): void => {
    pos.x = clamp(pos.x, 1.22, 5.15);
    pos.z = clamp(pos.z, -7.16, -5.12);
    pushOutOfRectBox(pos, HEN_ARK_BOX, 0.34);
    const pd = samplePondEllipticalDist(pos.x, pos.z);
    if (pd < 1.24) {
      const dx = pos.x - WATERFOWL_POND.cx;
      const dz = pos.z - WATERFOWL_POND.cz;
      const len = Math.hypot(dx, dz) || 1;
      pos.x += (dx / len) * (1.25 - pd) * 1.75;
      pos.z += (dz / len) * (1.25 - pd) * 1.75;
    }
    for (let i = 0; i < FARM_FENCE_SEGMENTS.length; i++) {
      const seg = FARM_FENCE_SEGMENTS[i];
      pushOutOfSegment(pos, seg.ax, seg.az, seg.bx, seg.bz, seg.halfThick + 0.24);
    }
    if (distToWalls(pos.x, pos.z) < 0.36) {
      pos.z = Math.min(pos.z, -5.25);
    }
    pos.x = clamp(pos.x, 1.22, 5.15);
    pos.z = clamp(pos.z, -7.16, -5.12);
  };

  const clampBankDuckPos = (pos: { x: number; z: number }): void => {
    const dx = pos.x - WATERFOWL_POND.cx;
    const dz = pos.z - WATERFOWL_POND.cz;
    let ang = Math.atan2(dz / WATERFOWL_POND.rz, dx / WATERFOWL_POND.rx);
    // Keep bank ducks on the sunny eastern/southeastern mossy bank away from road verge geese
    ang = clamp(ang, -0.55, 1.45);
    const pd = samplePondEllipticalDist(pos.x, pos.z);
    const clampedNorm = clamp(pd, 1.24, 1.5);
    const pt = evalPondPoint(ang, clampedNorm);
    pos.x = pt.x;
    pos.z = pt.z;
    pushOutOfRectBox(pos, HEN_ARK_BOX, 0.32);
    for (let i = 0; i < FARM_FENCE_SEGMENTS.length; i++) {
      const seg = FARM_FENCE_SEGMENTS[i];
      pushOutOfSegment(pos, seg.ax, seg.az, seg.bx, seg.bz, seg.halfThick + 0.24);
    }
  };

  const clampVergeGoosePos = (pos: { x: number; z: number }): void => {
    pos.x = clamp(pos.x, -0.38, 1.78);
    pos.z = clamp(pos.z, -11.46, Math.min(-7.22, portaZ - 0.6));
    const pd = samplePondEllipticalDist(pos.x, pos.z);
    if (pd < 1.24) {
      const dx = pos.x - WATERFOWL_POND.cx;
      const dz = pos.z - WATERFOWL_POND.cz;
      const len = Math.hypot(dx, dz) || 1;
      pos.x += (dx / len) * (1.25 - pd) * 1.8;
      pos.z += (dz / len) * (1.25 - pd) * 1.8;
    }
    for (let i = 0; i < HORTUS_BEDS.length; i++) {
      pushOutOfRectBox(pos, HORTUS_BEDS[i], 0.36);
    }
    if (
      isInsideSolidFootprint(pos.x, pos.z, 0.42) ||
      distToWalls(pos.x, pos.z) < 0.42
    ) {
      pos.z = Math.min(pos.z, -7.25);
    }
    pos.x = clamp(pos.x, -0.38, 1.78);
    pos.z = clamp(pos.z, -11.46, -7.22);
  };

  const clampPondSwimmerPos = (pos: { x: number; z: number }): void => {
    const pd = samplePondEllipticalDist(pos.x, pos.z);
    if (pd > 0.75) {
      const dx = pos.x - WATERFOWL_POND.cx;
      const dz = pos.z - WATERFOWL_POND.cz;
      const scaleIn = 0.75 / Math.max(1e-4, pd);
      pos.x = WATERFOWL_POND.cx + dx * scaleIn;
      pos.z = WATERFOWL_POND.cz + dz * scaleIn;
    }
  };

  const pondSwimmersOut: { x: number; z: number; speed: number }[] = [];
  const landBirdPeers: { x: number; z: number }[] = [];

  // ==========================================================================
  // 6. DETERMINISTIC STEP SIMULATION (100% Freeze-Safe: dt === 0 -> 0 drift!)
  // ==========================================================================
  let simTime = 0;

  const applySpatialConstraintsOnly = (
    villagers: VillagerAvoidPoint[]
  ): void => {
    // 1. Paddock (>= 1.82m..2.02m center-to-center repulsion + villager bubble + >= 1.02m fence inset)
    const paddockValidVillagers = villagers.filter(
      (v) =>
        v.x >= PADDOCK_BOUNDS.minX - 0.6 &&
        v.x <= PADDOCK_BOUNDS.maxX + 0.6 &&
        v.z >= PADDOCK_BOUNDS.minZ - 0.6 &&
        v.z <= PADDOCK_BOUNDS.maxZ + 0.6
    );
    for (let pass = 0; pass < 10; pass++) {
      for (let i = 0; i < paddockAgents.length; i++) {
        for (let j = i + 1; j < paddockAgents.length; j++) {
          const a = paddockAgents[i];
          const b = paddockAgents[j];
          // >= 2.02m between large cattle & horses; >= 1.84m when involving the young calf (strictly >= 1.82m!)
          const minDist = a.isCalf || b.isCalf ? 1.84 : 2.02;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          if (d < minDist) {
            const nx = d > 1e-5 ? dx / d : Math.cos((i + j) * 1.7);
            const nz = d > 1e-5 ? dz / d : Math.sin((i + j) * 1.7);
            const push = (minDist - d) * 0.54;
            a.x -= nx * push;
            a.z -= nz * push;
            b.x += nx * push;
            b.z += nz * push;
          }
        }
      }
      for (let i = 0; i < paddockAgents.length; i++) {
        const p = paddockAgents[i];
        clampPaddockPos(p);
        enforceVillagerBubbles(p, p.bodyRadius, paddockValidVillagers, 9.0, -8.0);
        clampPaddockPos(p);
      }
    }

    // 2. Sheep & Ground Goats (>= 1.20m adults, >= 0.85m lambs/kid, clear of rock ledges & Silvanus)
    const pastureVillagers = villagers.filter(
      (v) =>
        v.x >= SHEEP_PASTURE_BOUNDS.minX - 0.6 &&
        v.x <= SHEEP_PASTURE_BOUNDS.maxX + 0.6 &&
        v.z >= SHEEP_PASTURE_BOUNDS.minZ - 0.6 &&
        v.z <= SHEEP_PASTURE_BOUNDS.maxZ + 0.6
    );
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < groundPastureAgents.length; i++) {
        for (let j = i + 1; j < groundPastureAgents.length; j++) {
          const a = groundPastureAgents[i];
          const b = groundPastureAgents[j];
          const minDist =
            a.isYoung && b.isYoung
              ? 0.88
              : a.isYoung || b.isYoung
                ? 1.06
                : 1.24;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          if (d < minDist) {
            const nx = d > 1e-5 ? dx / d : Math.cos((i + j) * 1.9);
            const nz = d > 1e-5 ? dz / d : Math.sin((i + j) * 1.9);
            const push = (minDist - d) * 0.52;
            a.x -= nx * push;
            a.z -= nz * push;
            b.x += nx * push;
            b.z += nz * push;
          }
        }
      }
      for (let i = 0; i < groundPastureAgents.length; i++) {
        const g = groundPastureAgents[i];
        clampGroundPasturePos(g, g.sepRadius);
        enforceVillagerBubbles(g, g.bodyRadius, pastureVillagers, 4.8, -16.2);
        clampGroundPasturePos(g, g.sepRadius);
      }
    }

    // Single perched goat locked within <= 0.04m of GOAT_ROCK_LEDGES[0] center!
    for (let i = 0; i < goatAgents.length; i++) {
      const g = goatAgents[i];
      if (g.isRockPerchedGoat) {
        const dx = g.x - g.anchorX;
        const dz = g.z - g.anchorZ;
        const d = Math.hypot(dx, dz);
        if (d > 0.04) {
          g.x = g.anchorX + (dx / d) * 0.04;
          g.z = g.anchorZ + (dz / d) * 0.04;
        }
      }
    }

    // 3. Pigs in PIG_PEN_BOUNDS (>= 0.52m inside walls, >= 1.05m sows, >= 0.62m piglets)
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < pigAgents.length; i++) {
        for (let j = i + 1; j < pigAgents.length; j++) {
          const a = pigAgents[i];
          const b = pigAgents[j];
          const minDist =
            !a.isPiglet && !b.isPiglet
              ? 1.08
              : a.isPiglet && b.isPiglet
                ? 0.64
                : 0.72;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          if (d < minDist) {
            const nx = d > 1e-5 ? dx / d : Math.cos((i + j) * 2.1);
            const nz = d > 1e-5 ? dz / d : Math.sin((i + j) * 2.1);
            const push = (minDist - d) * 0.52;
            a.x -= nx * push;
            a.z -= nz * push;
            b.x += nx * push;
            b.z += nz * push;
          }
        }
      }
      for (let i = 0; i < pigAgents.length; i++) {
        clampPigPenPos(pigAgents[i]);
      }
    }

    // 4. Pond Swimmers (4 Ducks + 1 Goose inside pondDist <= 0.75, >= 0.90m separation!)
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < pondSwimmerAgents.length; i++) {
        for (let j = i + 1; j < pondSwimmerAgents.length; j++) {
          const a = pondSwimmerAgents[i];
          const b = pondSwimmerAgents[j];
          const minDist = 0.92;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          if (d < minDist) {
            const nx = d > 1e-5 ? dx / d : Math.cos((i + j) * 1.3);
            const nz = d > 1e-5 ? dz / d : Math.sin((i + j) * 1.3);
            const push = (minDist - d) * 0.52;
            a.x -= nx * push;
            a.z -= nz * push;
            b.x += nx * push;
            b.z += nz * push;
          }
        }
      }
      for (let i = 0; i < pondSwimmerAgents.length; i++) {
        clampPondSwimmerPos(pondSwimmerAgents[i]);
      }
    }

    // 5. Land Poultry & Waterfowl (9 Chickens + 2 Bank Ducks + 3 Verge Geese >= 0.66m apart!)
    landBirdPeers.length = 0;
    for (let i = 0; i < chickenAgents.length; i++) {
      landBirdPeers.push(chickenAgents[i]);
    }
    for (let i = 0; i < bankDuckAgents.length; i++) {
      landBirdPeers.push(bankDuckAgents[i]);
    }
    for (let i = 0; i < vergeGooseAgents.length; i++) {
      landBirdPeers.push(vergeGooseAgents[i]);
    }

    const yardVillagers = villagers.filter(
      (v) => v.x >= -2.0 && v.x <= 6.2 && v.z >= -13.0 && v.z <= -3.8
    );

    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < landBirdPeers.length; i++) {
        for (let j = i + 1; j < landBirdPeers.length; j++) {
          const a = landBirdPeers[i];
          const b = landBirdPeers[j];
          const minDist = 0.67;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          if (d < minDist) {
            const nx = d > 1e-5 ? dx / d : Math.cos((i + j) * 2.3);
            const nz = d > 1e-5 ? dz / d : Math.sin((i + j) * 2.3);
            const push = (minDist - d) * 0.52;
            a.x -= nx * push;
            a.z -= nz * push;
            b.x += nx * push;
            b.z += nz * push;
          }
        }
      }
      for (let i = 0; i < chickenAgents.length; i++) {
        const ch = chickenAgents[i];
        clampChickenPos(ch);
        enforceVillagerBubbles(ch, ch.bodyRadius, yardVillagers, 2.2, -5.7);
        clampChickenPos(ch);
      }
      for (let i = 0; i < bankDuckAgents.length; i++) {
        const bd = bankDuckAgents[i];
        clampBankDuckPos(bd);
        enforceVillagerBubbles(bd, bd.bodyRadius, yardVillagers, 4.6, -8.8);
        clampBankDuckPos(bd);
      }
      for (let i = 0; i < vergeGooseAgents.length; i++) {
        const vg = vergeGooseAgents[i];
        clampVergeGoosePos(vg);
        enforceVillagerBubbles(vg, vg.bodyRadius, yardVillagers, 0.4, -10.4);
        clampVergeGoosePos(vg);
      }
    }
  };

  const syncVisualTransforms = (dt: number): void => {
    const pondSurfaceY = getPondWaterSurfaceY();
    const waterClipVal = pondSurfaceY - 0.003;

    // Update waterline clip uniform on any submerged swimmer material
    for (let i = 0; i < allEntities.length; i++) {
      const ent = allEntities[i];
      if (ent.isSubmergedSwimmer) {
        const clipUniform = ent.primaryMat.userData.uWaterClipY as
          | { value: number }
          | undefined;
        if (clipUniform) {
          clipUniform.value = waterClipVal;
        }
      }
    }

    // 1. Paddock Horses & Cattle
    for (let i = 0; i < paddockAgents.length; i++) {
      const p = paddockAgents[i];
      const groundH = sampleGladeField(p.x, p.z).height;
      p.y = groundH;
      p.entity.root.position.set(p.x, p.y, p.z);
      p.entity.root.rotation.set(0, p.yaw, 0);
      p.entity.bodyTiltGroup.rotation.set(0, 0, 0);
      p.entity.animMode = p.state;
      p.entity.walkAnimSpeed = clamp(
        p.walkSpeed / PROTOTYPE_METRICS[p.entity.protoKey].walkRefSpeed,
        0.78,
        1.25
      );
      syncEntityAnimation(p.entity, dt);
      writeShadowPuddle(
        p.entity.shadowIdx,
        p.x,
        groundH,
        p.z,
        p.yaw,
        p.entity.shadowRx,
        p.entity.shadowRz,
        0.42
      );
    }

    // 2. Sheep & Goats (including raycast rock-top height for the 1 perched goat!)
    for (let i = 0; i < sheepAgents.length; i++) {
      const s = sheepAgents[i];
      const groundH = sampleGladeField(s.x, s.z).height;
      s.y = groundH;
      s.entity.root.position.set(s.x, s.y, s.z);
      s.entity.root.rotation.set(0, s.yaw, 0);
      s.entity.bodyTiltGroup.rotation.set(0, 0, 0);
      s.entity.animMode = s.state;
      s.entity.walkAnimSpeed = clamp(
        s.walkSpeed / PROTOTYPE_METRICS.sheep.walkRefSpeed,
        0.82,
        1.25
      );
      syncEntityAnimation(s.entity, dt);
      writeShadowPuddle(
        s.entity.shadowIdx,
        s.x,
        groundH,
        s.z,
        s.yaw,
        s.entity.shadowRx,
        s.entity.shadowRz,
        0.4
      );
    }

    for (let i = 0; i < goatAgents.length; i++) {
      const g = goatAgents[i];
      const surfY = g.isRockPerchedGoat
        ? sampleGoatLedgeTopY(g.x, g.z)
        : sampleGladeField(g.x, g.z).height;
      g.y = surfY;
      g.entity.root.position.set(g.x, g.y, g.z);
      g.entity.root.rotation.set(0, g.yaw, 0);
      g.entity.bodyTiltGroup.rotation.set(0, 0, 0);
      g.entity.animMode = g.state;
      g.entity.walkAnimSpeed = clamp(
        Math.max(0.45, g.walkSpeed) / PROTOTYPE_METRICS.goat.walkRefSpeed,
        0.82,
        1.25
      );
      syncEntityAnimation(g.entity, dt);
      writeShadowPuddle(
        g.entity.shadowIdx,
        g.x,
        surfY,
        g.z,
        g.yaw,
        g.entity.shadowRx,
        g.entity.shadowRz,
        0.38
      );
    }

    // 3. Pigs (gentle rooting pitch bow when stationary since pig.glb has Idle + Walk)
    for (let i = 0; i < pigAgents.length; i++) {
      const p = pigAgents[i];
      const groundH = sampleGladeField(p.x, p.z).height;
      const inWallow =
        Math.hypot(
          (p.x - PIG_WALLOW.cx) / PIG_WALLOW.rx,
          (p.z - PIG_WALLOW.cz) / PIG_WALLOW.rz
        ) < 0.85
          ? 0.012
          : 0.0;
      p.y = groundH - inWallow;
      p.entity.root.position.set(p.x, p.y, p.z);
      p.entity.root.rotation.set(0, p.yaw, 0);
      const sniffNod =
        p.state === "root"
          ? Math.sin(simTime * 6.4 + p.phase) * 0.032
          : 0.0;
      p.entity.bodyTiltGroup.rotation.set(p.rootBow + sniffNod, 0, 0);
      p.entity.animMode = p.state === "walk" ? "walk" : "idle";
      p.entity.walkAnimSpeed = clamp(
        p.walkSpeed / PROTOTYPE_METRICS.pig.walkRefSpeed,
        0.82,
        1.25
      );
      syncEntityAnimation(p.entity, dt);
      writeShadowPuddle(
        p.entity.shadowIdx,
        p.x,
        groundH,
        p.z,
        p.yaw,
        p.entity.shadowRx,
        p.entity.shadowRz,
        0.4
      );
    }

    // 4. Chickens
    for (let i = 0; i < chickenAgents.length; i++) {
      const ch = chickenAgents[i];
      const groundH = sampleGladeField(ch.x, ch.z).height;
      ch.y = groundH;
      ch.entity.root.position.set(ch.x, ch.y, ch.z);
      ch.entity.root.rotation.set(0, ch.yaw, 0);
      ch.entity.bodyTiltGroup.rotation.set(0, 0, 0);
      ch.entity.animMode = ch.state;
      ch.entity.walkAnimSpeed = clamp(
        ch.walkSpeed / PROTOTYPE_METRICS.chicken.walkRefSpeed,
        0.85,
        1.35
      );
      syncEntityAnimation(ch.entity, dt);
      writeShadowPuddle(
        ch.entity.shadowIdx,
        ch.x,
        groundH,
        ch.z,
        ch.yaw,
        ch.entity.shadowRx,
        ch.entity.shadowRz,
        0.35
      );
    }

    // 5. Pond Swimmers (Submerged hull buoyancy + 28-deg gentle duck dabble + live V-wakes!)
    pondSwimmersOut.length = 0;
    for (let i = 0; i < pondSwimmerAgents.length; i++) {
      const sw = pondSwimmerAgents[i];
      const bob = Math.sin(simTime * 2.3 + sw.phase) * 0.006;
      const roll =
        Math.sin(simTime * 1.8 + sw.phase) * 0.035 * (1.0 - sw.dabbleBlend);
      // Gentle 28-deg (0.488 rad) forward dabble dip on swimming ducks!
      const dabblePitch = sw.species === "duck" ? sw.dabbleBlend * 0.488 : 0.0;
      sw.y = pondSurfaceY - sw.submergeDepth + bob - sw.dabbleBlend * 0.02;

      sw.entity.root.position.set(sw.x, sw.y, sw.z);
      sw.entity.root.rotation.set(0, sw.yaw, 0);
      sw.entity.bodyTiltGroup.rotation.set(dabblePitch, 0, roll, "YXZ");
      sw.entity.animMode = "idle";
      syncEntityAnimation(sw.entity, dt);

      writeShadowPuddle(
        sw.entity.shadowIdx,
        sw.x,
        pondSurfaceY,
        sw.z,
        sw.yaw,
        0.08,
        0.08,
        0.0
      );
      pondSwimmersOut.push({
        x: sw.x,
        z: sw.z,
        speed: sw.currentSpeed * (1.0 - sw.dabbleBlend * 0.75),
      });
    }

    // 6. Mossy Bank Ducks
    for (let i = 0; i < bankDuckAgents.length; i++) {
      const bd = bankDuckAgents[i];
      const groundH = sampleGladeField(bd.x, bd.z).height;
      bd.y = groundH;
      bd.entity.root.position.set(bd.x, bd.y, bd.z);
      bd.entity.root.rotation.set(0, bd.yaw, 0);
      const preenPitch =
        bd.state === "idle"
          ? 0.08 + Math.sin(simTime * 3.8 + bd.phase) * 0.03
          : 0.0;
      bd.entity.bodyTiltGroup.rotation.set(preenPitch, 0, 0);
      bd.entity.animMode = bd.state === "walk" ? "walk" : "idle";
      bd.entity.walkAnimSpeed = 0.95;
      syncEntityAnimation(bd.entity, dt);
      writeShadowPuddle(
        bd.entity.shadowIdx,
        bd.x,
        groundH,
        bd.z,
        bd.yaw,
        bd.entity.shadowRx,
        bd.entity.shadowRz,
        0.36
      );
    }

    // 7. Verge Capitoline Guard Geese (step flush on 3D cobblestones when near road!)
    for (let i = 0; i < vergeGooseAgents.length; i++) {
      const vg = vergeGooseAgents[i];
      const groundH = sampleExactGroundY(vg.x, vg.z, true);
      vg.y = groundH;
      vg.entity.root.position.set(vg.x, vg.y, vg.z);
      vg.entity.root.rotation.set(0, vg.yaw, 0);
      const nibble =
        vg.state === "graze"
          ? Math.sin(simTime * 5.2 + vg.phase) * 0.028
          : 0.0;
      vg.entity.bodyTiltGroup.rotation.set(vg.bowPitch + nibble, 0, 0);
      vg.entity.animMode = vg.state === "walk" ? "walk" : "idle";
      vg.entity.walkAnimSpeed = 0.98;
      syncEntityAnimation(vg.entity, dt);
      writeShadowPuddle(
        vg.entity.shadowIdx,
        vg.x,
        groundH,
        vg.z,
        vg.yaw,
        vg.entity.shadowRx,
        vg.entity.shadowRz,
        0.39
      );
    }

    shadowInst.instanceMatrix.needsUpdate = true;
    shadowStrengthAttr.needsUpdate = true;
  };

  const stepSimulation = (
    dt: number,
    feedEvents?: FarmFeedBroadcast[],
    villagerPositions?: VillagerAvoidPoint[]
  ): void => {
    if (dt <= 0) return;

    simTime += dt;
    const villagers = collectActiveVillagerPoints(villagerPositions);

    let pigFeedActive = false;
    let chickenFeedSpot: FarmFeedBroadcast | null = null;
    if (feedEvents) {
      for (let i = 0; i < feedEvents.length; i++) {
        const fe = feedEvents[i];
        if (!fe.active) continue;
        if (Math.hypot(fe.x - 8.45, fe.z - -2.98) <= 3.5) {
          pigFeedActive = true;
        }
        if (Math.hypot(fe.x - 3.25, fe.z - -6.45) <= 4.0) {
          chickenFeedSpot = fe;
        }
      }
    }

    // 6.1 Update Paddock Horses & Cattle
    for (let i = 0; i < paddockAgents.length; i++) {
      const p = paddockAgents[i];
      p.timer += dt;
      if (p.state === "walk") {
        const steer = computeVillagerSteerOffset(
          p.x,
          p.z,
          p.bodyRadius,
          villagers
        );
        const peerSteer = computePaddockPeerSteer(i);
        const dx = p.goalX - p.x + steer.sx + peerSteer.sx;
        const dz = p.goalZ - p.z + steer.sz + peerSteer.sz;
        const dist = Math.hypot(p.goalX - p.x, p.goalZ - p.z);
        if (dist > 0.28 && p.timer < p.dur) {
          const targetYaw = Math.atan2(dx, dz);
          p.yaw += wrapAngleDiff(p.yaw, targetYaw) * Math.min(1, dt * 2.8);
          p.x += Math.sin(p.yaw) * p.walkSpeed * dt;
          p.z += Math.cos(p.yaw) * p.walkSpeed * dt;
        } else {
          p.timer = 0;
          p.state = rng() < 0.62 ? "eat" : "idle";
          p.dur = 4.6 + rng() * 4.8;
        }
      } else {
        if (p.isCalf && p.motherIdx >= 0) {
          const mom = cowAgents[p.motherIdx];
          if (Math.hypot(mom.x - p.x, mom.z - p.z) > 3.2) {
            const tmpMom = {
              x: mom.x + (rng() - 0.5) * 1.6,
              z: mom.z + (rng() - 0.5) * 1.6,
            };
            clampPaddockPos(tmpMom);
            p.goalX = tmpMom.x;
            p.goalZ = tmpMom.z;
            p.state = "walk";
            p.timer = 0;
            p.dur = 4.2;
          }
        }
        if (p.timer >= p.dur) {
          p.timer = 0;
          if (rng() < 0.52) {
            const spacedGoal = pickSpacedPaddockGoal(i);
            p.goalX = spacedGoal.x;
            p.goalZ = spacedGoal.z;
            p.state = "walk";
            p.dur = 4.0 + rng() * 3.4;
          } else {
            p.state = p.state === "eat" ? "idle" : "eat";
            p.dur = 4.4 + rng() * 4.2;
          }
        }
      }
    }

    // 6.2 Update Sheep & Goats
    const bellwether = sheepAgents[0];
    for (let i = 0; i < sheepAgents.length; i++) {
      const s = sheepAgents[i];
      s.timer += dt;
      if (s.state === "walk") {
        const steer = computeVillagerSteerOffset(
          s.x,
          s.z,
          s.bodyRadius,
          villagers
        );
        const dx = s.goalX - s.x + steer.sx;
        const dz = s.goalZ - s.z + steer.sz;
        const dist = Math.hypot(s.goalX - s.x, s.goalZ - s.z);
        if (dist > 0.2 && s.timer < s.dur) {
          const targetYaw = Math.atan2(dx, dz);
          s.yaw += wrapAngleDiff(s.yaw, targetYaw) * Math.min(1, dt * 3.6);
          s.x += Math.sin(s.yaw) * s.walkSpeed * dt;
          s.z += Math.cos(s.yaw) * s.walkSpeed * dt;
        } else {
          s.timer = 0;
          s.state = rng() < 0.72 ? "eat" : "idle";
          s.dur = 3.8 + rng() * 4.2;
        }
      } else if (s.timer >= s.dur) {
        s.timer = 0;
        if (rng() < 0.55) {
          const tmp =
            s.motherIdx >= 0
              ? {
                  x: sheepAgents[s.motherIdx].x + (rng() - 0.5) * 1.6,
                  z: sheepAgents[s.motherIdx].z + (rng() - 0.5) * 1.6,
                }
              : i === 0
                ? { x: 0.9 + rng() * 4.4, z: -17.3 + rng() * 3.8 }
                : {
                    x: bellwether.x + (rng() - 0.5) * 3.4,
                    z: bellwether.z + (rng() - 0.5) * 2.8,
                  };
          clampGroundPasturePos(tmp, s.sepRadius);
          s.goalX = tmp.x;
          s.goalZ = tmp.z;
          s.state = "walk";
          s.dur = 3.0 + rng() * 2.8;
        } else {
          s.state = s.state === "eat" ? "idle" : "eat";
          s.dur = 3.6 + rng() * 3.8;
        }
      }
    }

    for (let i = 0; i < goatAgents.length; i++) {
      const g = goatAgents[i];
      g.timer += dt;
      if (g.isRockPerchedGoat) {
        // Stationary browsing/perching at exact center (6.75, -14.35), maxWander <= 0.04m!
        if (g.timer >= g.dur) {
          g.timer = 0;
          g.state = g.state === "idle" ? "eat" : "idle";
          g.dur = 4.2 + rng() * 4.5;
        }
        const gentleTurn = -0.92 + Math.sin(simTime * 0.35 + g.phase) * 0.18;
        g.yaw += wrapAngleDiff(g.yaw, gentleTurn) * Math.min(1, dt * 1.8);
        g.x = g.anchorX + Math.cos(simTime * 0.3 + g.phase) * 0.02;
        g.z = g.anchorZ + Math.sin(simTime * 0.3 + g.phase) * 0.02;
        continue;
      }

      if (g.state === "walk") {
        const steer = computeVillagerSteerOffset(
          g.x,
          g.z,
          g.bodyRadius,
          villagers
        );
        const dx = g.goalX - g.x + steer.sx;
        const dz = g.goalZ - g.z + steer.sz;
        const dist = Math.hypot(g.goalX - g.x, g.goalZ - g.z);
        if (dist > 0.2 && g.timer < g.dur) {
          const targetYaw = Math.atan2(dx, dz);
          g.yaw += wrapAngleDiff(g.yaw, targetYaw) * Math.min(1, dt * 4.2);
          g.x += Math.sin(g.yaw) * g.walkSpeed * dt;
          g.z += Math.cos(g.yaw) * g.walkSpeed * dt;
        } else {
          g.timer = 0;
          g.state = rng() < 0.65 ? "eat" : "idle";
          g.dur = 3.6 + rng() * 4.0;
        }
      } else if (g.timer >= g.dur) {
        g.timer = 0;
        if (rng() < 0.56) {
          const tmp =
            g.motherIdx >= 0
              ? {
                  x: goatAgents[g.motherIdx].x + (rng() - 0.5) * 1.5,
                  z: goatAgents[g.motherIdx].z + (rng() - 0.5) * 1.5,
                }
              : { x: 5.4 + rng() * 3.1, z: -17.3 + rng() * 4.1 };
          clampGroundPasturePos(tmp, g.sepRadius);
          g.goalX = tmp.x;
          g.goalZ = tmp.z;
          g.state = "walk";
          g.dur = 2.8 + rng() * 2.6;
        } else {
          g.state = g.state === "eat" ? "idle" : "eat";
          g.dur = 3.5 + rng() * 3.6;
        }
      }
    }

    // 6.3 Update Pigs in PIG_PEN_BOUNDS
    for (let i = 0; i < pigAgents.length; i++) {
      const p = pigAgents[i];
      p.timer += dt;
      if (pigFeedActive && p.timer > 1.0) {
        p.goalX = 8.15 + (i % 3) * 0.42;
        p.goalZ = -1.82;
        p.state =
          Math.hypot(p.goalX - p.x, p.goalZ - p.z) > 0.2 ? "walk" : "root";
      } else if (p.state === "walk") {
        const dx = p.goalX - p.x;
        const dz = p.goalZ - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.14 && p.timer < p.dur) {
          const targetYaw = Math.atan2(dx, dz);
          p.yaw += wrapAngleDiff(p.yaw, targetYaw) * Math.min(1, dt * 5.0);
          p.x += Math.sin(p.yaw) * p.walkSpeed * dt;
          p.z += Math.cos(p.yaw) * p.walkSpeed * dt;
        } else {
          p.timer = 0;
          p.state = "root";
          p.dur = 3.6 + rng() * 3.8;
        }
      } else if (p.timer >= p.dur) {
        p.timer = 0;
        const tmp = {
          x: 7.75 + rng() * 1.5,
          z: -1.86 + rng() * 1.02,
        };
        clampPigPenPos(tmp);
        p.goalX = tmp.x;
        p.goalZ = tmp.z;
        p.state = "walk";
        p.dur = 2.6 + rng() * 2.2;
      }

      const targetBow = p.state === "root" ? 0.15 : 0.0;
      p.rootBow += (targetBow - p.rootBow) * Math.min(1, dt * 5.5);
    }

    // 6.4 Update Chickens around HEN_ARK_BOX
    for (let i = 0; i < chickenAgents.length; i++) {
      const ch = chickenAgents[i];
      ch.timer += dt;
      if (chickenFeedSpot && ch.timer > 1.2) {
        // Gather around scattered grain while staying outside Clara's 1.46m personal bubble!
        const ang = (i / chickenAgents.length) * Math.PI * 2;
        const tmp = {
          x: chickenFeedSpot.x + Math.cos(ang) * 1.62,
          z: chickenFeedSpot.z + Math.sin(ang) * 1.62,
        };
        clampChickenPos(tmp);
        ch.goalX = tmp.x;
        ch.goalZ = tmp.z;
        ch.state =
          Math.hypot(ch.goalX - ch.x, ch.goalZ - ch.z) > 0.2 ? "walk" : "eat";
      } else if (ch.state === "walk") {
        const steer = computeVillagerSteerOffset(
          ch.x,
          ch.z,
          ch.bodyRadius,
          villagers
        );
        const dx = ch.goalX - ch.x + steer.sx;
        const dz = ch.goalZ - ch.z + steer.sz;
        const dist = Math.hypot(ch.goalX - ch.x, ch.goalZ - ch.z);
        if (dist > 0.14 && ch.timer < ch.dur) {
          const targetYaw = Math.atan2(dx, dz);
          ch.yaw += wrapAngleDiff(ch.yaw, targetYaw) * Math.min(1, dt * 6.5);
          ch.x += Math.sin(ch.yaw) * ch.walkSpeed * dt;
          ch.z += Math.cos(ch.yaw) * ch.walkSpeed * dt;
        } else {
          ch.timer = 0;
          ch.state = rng() < 0.72 ? "eat" : "idle";
          ch.dur = 2.2 + rng() * 2.6;
        }
      } else if (ch.timer >= ch.dur) {
        ch.timer = 0;
        if (rng() < 0.56) {
          const tmp =
            ch.motherIdx >= 0
              ? {
                  x: chickenAgents[ch.motherIdx].x + (rng() - 0.5) * 1.35,
                  z: chickenAgents[ch.motherIdx].z + (rng() - 0.5) * 1.15,
                }
              : {
                  x: 1.3 + rng() * 3.7,
                  z: -7.05 + rng() * 1.85,
                };
          clampChickenPos(tmp);
          ch.goalX = tmp.x;
          ch.goalZ = tmp.z;
          ch.state = "walk";
          ch.dur = 2.2 + rng() * 2.2;
        } else {
          ch.state = ch.state === "eat" ? "idle" : "eat";
          ch.dur = 2.0 + rng() * 2.4;
        }
      }
    }

    // 6.5 Update Pond Swimmers (4 Ducks + 1 White Goose — synchronized clockwise orbit!)
    for (let i = 0; i < pondSwimmerAgents.length; i++) {
      const sw = pondSwimmerAgents[i];
      sw.timer += dt;
      if (sw.species === "duck" && sw.timer >= sw.dur) {
        sw.timer = 0;
        if (sw.state === "glide" && rng() < 0.34) {
          sw.state = "dabble";
          sw.dur = 1.6 + rng() * 1.1;
        } else {
          sw.state = "glide";
          sw.dur = 4.6 + rng() * 4.2;
        }
      }
      const targetDabble =
        sw.species === "duck" && sw.state === "dabble" ? 1.0 : 0.0;
      sw.dabbleBlend +=
        (targetDabble - sw.dabbleBlend) * Math.min(1, dt * 4.6);

      const prevX = sw.x;
      const prevZ = sw.z;
      const angVel = 0.19 * (1.0 - sw.dabbleBlend * 0.55);
      sw.orbitAngle += angVel * dt;
      const radialBreath =
        sw.orbitRadialNorm + Math.sin(simTime * 0.55 + sw.phase) * 0.035;
      const pt = evalPondPoint(sw.orbitAngle, clamp(radialBreath, 0.5, 0.68));
      sw.x += (pt.x - sw.x) * Math.min(1, dt * 3.5);
      sw.z += (pt.z - sw.z) * Math.min(1, dt * 3.5);

      const vx = sw.x - prevX;
      const vz = sw.z - prevZ;
      const stepDist = Math.hypot(vx, vz);
      sw.currentSpeed = stepDist / dt;
      if (stepDist > 1e-5) {
        const targetYaw = Math.atan2(vx, vz);
        sw.yaw += wrapAngleDiff(sw.yaw, targetYaw) * Math.min(1, dt * 4.2);
      }
    }

    // 6.6 Update 2 Bank Ducks on Outer Mossy Pond Rim
    for (let i = 0; i < bankDuckAgents.length; i++) {
      const bd = bankDuckAgents[i];
      bd.timer += dt;
      if (bd.timer >= bd.dur) {
        bd.timer = 0;
        bd.state = bd.state === "walk" ? "idle" : "walk";
        bd.dur = 2.8 + rng() * 2.8;
      }
      if (bd.state === "walk") {
        const prevX = bd.x;
        const prevZ = bd.z;
        bd.bankAngle += bd.bankDir * 0.16 * dt;
        const loA = i === 0 ? -0.45 : 0.55;
        const hiA = i === 0 ? 0.42 : 1.38;
        if (bd.bankAngle >= hiA) {
          bd.bankAngle = hiA;
          bd.bankDir = -1;
        } else if (bd.bankAngle <= loA) {
          bd.bankAngle = loA;
          bd.bankDir = 1;
        }
        const pt = evalPondPoint(bd.bankAngle, bd.bankNormDist);
        bd.x += (pt.x - bd.x) * Math.min(1, dt * 4.5);
        bd.z += (pt.z - bd.z) * Math.min(1, dt * 4.5);
        const vx = bd.x - prevX;
        const vz = bd.z - prevZ;
        if (Math.hypot(vx, vz) > 1e-5) {
          const targetYaw = Math.atan2(vx, vz);
          bd.yaw += wrapAngleDiff(bd.yaw, targetYaw) * Math.min(1, dt * 5.5);
        }
      }
    }

    // 6.7 Update 3 Verge Capitoline Guard Geese (Spaced Gaggle in x in [-0.4, +1.8], z in [-11.5, -7.2])
    const leadGander = vergeGooseAgents[0];
    for (let i = 0; i < vergeGooseAgents.length; i++) {
      const vg = vergeGooseAgents[i];
      vg.timer += dt;
      if (vg.gaggleRank === 0) {
        if (vg.state !== "walk") {
          if (vg.timer >= vg.dur) {
            vg.timer = 0;
            vg.state = "walk";
            vg.dur = 5.2 + rng() * 3.0;
          }
        } else {
          const [wx, wz] = GOOSE_VERGE_WAYPOINTS[vg.wpIdx];
          const steer = computeVillagerSteerOffset(
            vg.x,
            vg.z,
            vg.bodyRadius,
            villagers
          );
          const dx = wx - vg.x + steer.sx;
          const dz = wz - vg.z + steer.sz;
          const dist = Math.hypot(wx - vg.x, wz - vg.z);
          if (dist < 0.28) {
            vg.wpIdx = (vg.wpIdx + 1) % GOOSE_VERGE_WAYPOINTS.length;
            if (rng() < 0.45) {
              vg.state = "graze";
              vg.timer = 0;
              vg.dur = 2.4 + rng() * 1.8;
            }
          } else {
            const spd = 0.42;
            const targetYaw = Math.atan2(dx, dz);
            vg.yaw += wrapAngleDiff(vg.yaw, targetYaw) * Math.min(1, dt * 3.8);
            vg.x += Math.sin(vg.yaw) * spd * dt;
            vg.z += Math.cos(vg.yaw) * spd * dt;
          }
        }
      } else {
        // Neat spaced gaggle formation (>= 0.84m behind & to side of Lead Gander)
        const backDist = vg.gaggleRank === 1 ? 0.86 : 1.52;
        const sideDist = vg.gaggleRank === 1 ? -0.34 : 0.36;
        const fwdX = Math.sin(leadGander.yaw);
        const fwdZ = Math.cos(leadGander.yaw);
        const gx = leadGander.x - fwdX * backDist + fwdZ * sideDist;
        const gz = leadGander.z - fwdZ * backDist - fwdX * sideDist;
        const clampedGoal = { x: gx, z: gz };
        clampVergeGoosePos(clampedGoal);

        const steer = computeVillagerSteerOffset(
          vg.x,
          vg.z,
          vg.bodyRadius,
          villagers
        );
        const dx = clampedGoal.x - vg.x + steer.sx;
        const dz = clampedGoal.z - vg.z + steer.sz;
        const dist = Math.hypot(clampedGoal.x - vg.x, clampedGoal.z - vg.z);
        if (dist > 0.2) {
          vg.state = "walk";
          const spd = clamp(dist * 0.95, 0.28, 0.5);
          const targetYaw = Math.atan2(dx, dz);
          vg.yaw += wrapAngleDiff(vg.yaw, targetYaw) * Math.min(1, dt * 4.4);
          vg.x += Math.sin(vg.yaw) * spd * dt;
          vg.z += Math.cos(vg.yaw) * spd * dt;
        } else {
          vg.state = leadGander.state === "graze" ? "graze" : "idle";
          vg.yaw +=
            wrapAngleDiff(vg.yaw, leadGander.yaw) * Math.min(1, dt * 3.0);
        }
      }

      const targetBow = vg.state === "graze" ? 0.16 : 0.0;
      vg.bowPitch += (targetBow - vg.bowPitch) * Math.min(1, dt * 5.0);
    }

    applySpatialConstraintsOnly(villagers);
    syncVisualTransforms(dt);
  };

  // Deterministic ~2.2s pre-warm so Frame 0 displays mid-graze, mid-walk & mid-swim!
  for (let step = 0; step < 50; step++) {
    stepSimulation(0.044);
  }

  // --------------------------------------------------------------------------
  // 6.8 ASYNC GLB PROTOTYPE LOADING + SKELETONUTILS INSTANTIATION
  // --------------------------------------------------------------------------
  const gltfLoader = new GLTFLoader();

  const attachPrototypesToEntities = (
    protoMap: Map<PrototypeKey, LoadedPrototype>
  ): void => {
    for (let i = 0; i < allEntities.length; i++) {
      const ent = allEntities[i];
      const proto = protoMap.get(ent.protoKey);
      if (!proto) continue;

      const metrics = PROTOTYPE_METRICS[ent.protoKey];
      const uniformScale = ent.targetHeight / metrics.height;

      const cloned = SkeletonUtils.clone(proto.scene) as THREE.Group;
      cloned.scale.setScalar(uniformScale);
      cloned.position.set(0, -metrics.minY * uniformScale, 0);

      cloned.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        if (!node.geometry.getAttribute("normal")) {
          node.geometry.computeVertexNormals();
        }
        const posAttr = node.geometry.getAttribute("position");
        const vertCount = posAttr ? posAttr.count : 9999;
        const useAccent = ent.accentMat !== null && vertCount < 400;
        node.material =
          useAccent && ent.accentMat ? ent.accentMat : ent.primaryMat;
        node.castShadow = !ent.isSubmergedSwimmer;
        node.receiveShadow = true;
        node.frustumCulled = false;
      });

      ent.bodyTiltGroup.add(cloned);

      const mixer = new THREE.AnimationMixer(cloned);
      activeMixers.push(mixer);

      const idleAction = proto.clips.idle
        ? mixer.clipAction(proto.clips.idle)
        : null;
      const eatAction = proto.clips.eat
        ? mixer.clipAction(proto.clips.eat)
        : null;
      const walkAction = proto.clips.walk
        ? mixer.clipAction(proto.clips.walk)
        : null;

      const rig: AttachedRig = {
        mixer,
        actions: {
          idle: idleAction,
          eat: eatAction,
          walk: walkAction,
        },
        activeClipKey: "idle",
      };
      ent.attachedRig = rig;

      const startKey = resolveClipKeyForMode(rig, ent.animMode);
      rig.activeClipKey = startKey;
      const startAction = rig.actions[startKey];
      if (startAction) {
        startAction.reset();
        startAction.enabled = true;
        startAction.setEffectiveWeight(1.0);
        startAction.setEffectiveTimeScale(
          startKey === "walk" ? ent.walkAnimSpeed : 1.0
        );
        startAction.play();
      }
      mixer.setTime(ent.animPhaseOffset);
      mixer.update(0);
    }
    group.updateMatrixWorld(true);
  };

  void Promise.all(
    PROTOTYPE_KEYS.map(async (key) => {
      const gltf = await gltfLoader.loadAsync(PROTOTYPE_METRICS[key].url);
      return { key, gltf };
    })
  ).then((loadedList) => {
    if (disposed) {
      for (let i = 0; i < loadedList.length; i++) {
        loadedList[i].gltf.scene.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          for (let m = 0; m < mats.length; m++) {
            const std = mats[m] as THREE.MeshStandardMaterial;
            if (std.map && std.map !== sharedAtlasTex) {
              std.map.dispose();
            }
            std.dispose();
          }
        });
      }
      return;
    }

    const protoMap = new Map<PrototypeKey, LoadedPrototype>();
    for (let i = 0; i < loadedList.length; i++) {
      const { key, gltf } = loadedList[i];
      gltf.scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        disposableGeometries.add(obj.geometry);
        const mats = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        for (let m = 0; m < mats.length; m++) {
          const std = mats[m] as THREE.MeshStandardMaterial;
          // Dispose duplicate GLTF-internal texture before GPU upload so ONLY 1 texture exists!
          if (std.map && std.map !== sharedAtlasTex) {
            std.map.dispose();
          }
          std.dispose();
        }
      });

      const findClip = (name: string): THREE.AnimationClip | null => {
        for (let c = 0; c < gltf.animations.length; c++) {
          if (gltf.animations[c].name.toLowerCase() === name.toLowerCase()) {
            return gltf.animations[c];
          }
        }
        return null;
      };

      protoMap.set(key, {
        key,
        scene: gltf.scene,
        clips: {
          idle: findClip("Idle") ?? gltf.animations[0] ?? null,
          eat: findClip("Eat"),
          walk: findClip("Walk"),
        },
      });
    }

    attachPrototypesToEntities(protoMap);
  });

  let lastElapsed: number | null = null;

  function getPondSwimmers(): { x: number; z: number; speed: number }[] {
    return pondSwimmersOut;
  }

  function update(
    elapsed: number,
    atmo: AtmosphereState,
    feedEvents?: FarmFeedBroadcast[],
    villagerPositions?: VillagerAvoidPoint[]
  ): void {
    sharedUniforms.uSunDir.value.copy(atmo.sunDirection);
    sharedUniforms.uSunColor.value.copy(atmo.sunColor);
    sharedUniforms.uSkyColor.value
      .copy(atmo.skyTopColor)
      .lerp(atmo.skyHorizonColor, 0.45);
    sharedUniforms.uFogColor.value.copy(atmo.fogColor);
    sharedUniforms.uSunIntensity.value = atmo.sunIntensity;

    if (lastElapsed === null) {
      lastElapsed = elapsed;
      // Align Frame 0 against pre-warmed live villager positions with zero time advance
      const initVillagers = collectActiveVillagerPoints(villagerPositions);
      applySpatialConstraintsOnly(initVillagers);
      syncVisualTransforms(0);
      return;
    }

    const rawDt = elapsed - lastElapsed;
    lastElapsed = elapsed;
    const dt = rawDt > 0 ? Math.min(0.1, rawDt) : 0;

    // Strict HUD Freeze invariant: when dt === 0, zero mixer/position updates (0.000000m drift!)
    if (dt > 1e-6) {
      stepSimulation(dt, feedEvents, villagerPositions);
    }
  }

  function dispose(): void {
    disposed = true;
    for (let i = 0; i < activeMixers.length; i++) {
      activeMixers[i].stopAllAction();
    }
    scene.remove(group);
    sharedAtlasTex.dispose();
    disposableGeometries.forEach((geo) => geo.dispose());
    disposableMaterials.forEach((mat) => mat.dispose());
  }

  return {
    group,
    counts: {
      sheep: sheepAgents.length,
      goats: goatAgents.length,
      horses: horseAgents.length,
      cows: cowAgents.length,
      pigs: pigAgents.length,
      chickens: chickenAgents.length,
      ducks: pondSwimmerAgents.filter((s) => s.species === "duck").length + bankDuckAgents.length,
      geese: pondSwimmerAgents.filter((s) => s.species === "goose").length + vergeGooseAgents.length,
    },
    getPondSwimmers,
    update,
    dispose,
  };
}
