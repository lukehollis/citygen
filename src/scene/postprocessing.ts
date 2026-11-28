import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import type { AtmosphereState } from "./skyAndLighting";

export interface VolumetricPostParams {
  sunLight: THREE.DirectionalLight;
  atmo: AtmosphereState;
  elapsed: number;
  sunbeamsIntensity?: number;
}

export interface TinyGladePostPipeline {
  composer: EffectComposer;
  setSize: (width: number, height: number, dpr: number) => void;
  update: (
    camera: THREE.PerspectiveCamera,
    tiltShiftAmount: number,
    volumetric?: VolumetricPostParams
  ) => void;
  render: () => void;
  dispose: () => void;
}

/**
 * Half-resolution RGBA16F 3D Shadow-Map Raymarched Volumetric Scattering Shader.
 *
 * Verified against Three.js r187 (`WebGLShadowMap`):
 * - `PCFShadowMap` (and `PCFSoftShadowMap`, mapped to `PCFShadowMap`) attaches a 24/32-bit
 *   hardware `DepthTexture` (`sunLight.shadow.map.depthTexture`) with `compareFunction = LessEqualCompare`
 *   and `LinearFilter`, sampled via `sampler2DShadow` + `texture(tShadowCompare, vec3(uv, zRef))`
 *   for single-tap 2x2 hardware bilinear PCF shadow comparison.
 * - Falls back cleanly to raw `.r` depth (`uShadowMode == 1`) when `compareFunction === null`
 *   (`BasicShadowMap` / `VSMShadowMap`) or `unpackRGBAToDepth` (`uShadowMode == 2`) if only a
 *   packed color shadow attachment is present.
 */
const VOLUMETRIC_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const VOLUMETRIC_FRAG = /* glsl */ `
  #include <packing>

  uniform sampler2D tDepth;
  uniform sampler2DShadow tShadowCompare;
  uniform sampler2D tShadowRaw;
  uniform int uShadowMode;

  uniform float uNear;
  uniform float uFar;
  uniform mat4 uInvProjMatrix;
  uniform mat4 uCamMatrixWorld;
  uniform vec3 uCamPos;
  uniform mat4 uShadowViewProj;
  uniform float uShadowBias;

  uniform vec3 uSunDir;
  uniform vec3 uBeamColor;
  uniform float uScatterStrength;
  uniform float uTime;

  varying vec2 vUv;

  float readLinearDepth(vec2 coord) {
    float fragCoordZ = texture2D(tDepth, coord).x;
    float viewZ = perspectiveDepthToViewZ(fragCoordZ, uNear, uFar);
    return -viewZ;
  }

  // Purely spatial Interleaved Gradient Noise (never flickers when elapsed is frozen!)
  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  // Register-friendly 3D value noise + 2-octave FBM for living woodland air drift
  float hash13(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash13(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash13(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);

    return mix(nxy0, nxy1, f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.64 * noise3(p);
    v += 0.36 * noise3(p * 2.07 + vec3(13.7, -7.9, 5.3));
    return v;
  }

  float sampleSunShadow(vec3 sUvZ) {
    float zRef = sUvZ.z + uShadowBias;
    if (uShadowMode == 0) {
      return texture(tShadowCompare, vec3(sUvZ.xy, zRef));
    } else if (uShadowMode == 1) {
      float d = texture2D(tShadowRaw, sUvZ.xy).r;
      return step(zRef, d);
    } else {
      float d = unpackRGBAToDepth(texture2D(tShadowRaw, sUvZ.xy));
      return step(zRef, d);
    }
  }

  void main() {
    float linearDepth = readLinearDepth(vUv);

    // Reconstruct exact view-space & world-space ray from vUv
    vec2 ndcXY = vUv * 2.0 - 1.0;
    vec4 viewNearH = uInvProjMatrix * vec4(ndcXY, -1.0, 1.0);
    vec3 viewNear = viewNearH.xyz / max(viewNearH.w, 1e-6);
    vec3 viewRayDir = normalize(viewNear);
    vec3 worldRayDir = normalize((uCamMatrixWorld * vec4(viewRayDir, 0.0)).xyz);

    // Convert view-Z linear depth to Euclidean world ray distance
    float cosView = max(-viewRayDir.z, 1e-4);
    float surfaceDist = linearDepth / cosView;

    // Sky pixels (depth > uFar * 0.85) & distant clouds smoothly accumulate subtle shafts up to 34.0m;
    // foreground/midground geometry marches right up to surfaceDist (clamped at 42.0m).
    float isSky = step(uFar * 0.85, linearDepth);
    float skyCloudBlend = max(isSky, smoothstep(55.0, 80.0, linearDepth));
    float maxDist = mix(42.0, 34.0, skyCloudBlend);
    float marchDist = mix(min(surfaceDist, 42.0), 34.0, isSky);
    marchDist = min(marchDist, maxDist);

    const float tStart = 0.35;
    if (marchDist <= tStart + 0.01) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // 32% cross-beam visibility + 68% Henyey-Greenstein forward scattering (g = 0.68)
    // Preserves deep plum shadows while lighting up crisp diagonal & backlit sunbeams!
    vec3 sunDirN = normalize(uSunDir);
    float cosTheta = dot(worldRayDir, sunDirN);
    const float g = 0.68;
    const float g2 = g * g;
    float hgDenom = pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.04), 1.5);
    float hg = min((1.0 - g2) / hgDenom, 2.85);
    float phase = 0.32 + 0.68 * hg;

    float span = marchDist - tStart;
    float jitter = ign(gl_FragCoord.xy);
    vec3 windDrift = vec3(uTime * 0.05, -uTime * 0.02, uTime * 0.04);

    const int STEPS = 24;
    float accumScatter = 0.0;
    float transmittance = 1.0;

    for (int i = 0; i < STEPS; i++) {
      float u = (float(i) + jitter) / float(STEPS);
      // Non-uniform quadratic step spacing concentrating crisp resolution in arches/pergolas
      float curveT = mix(u, u * u, 0.38);
      float rayT = tStart + span * curveT;
      float ds = span * (0.62 + 0.76 * u) / float(STEPS);

      vec3 P = uCamPos + worldRayDir * rayT;

      // Project P onto the 2D plane perpendicular to uSunDir so FBM carves crisp parallel
      // diagonal sunbeam shafts along uSunDir (zero uniform milky veil between shafts!)
      vec3 sunPerp = P - sunDirN * dot(P, sunDirN);
      float shaftPattern = fbm3(sunPerp * 0.72 + windDrift);
      float shaftMask = pow(smoothstep(0.34, 0.78, shaftPattern), 1.55);

      // Height-attenuated woodland mist + striated sunbeam mask
      float heightAtten = exp(-max(0.0, P.y - 0.25) * 0.165);
      float mistFbm = fbm3(P * 0.18 + windDrift * 0.8);
      float density = heightAtten * (0.14 + 0.86 * shaftMask) * (0.82 + 0.24 * mistFbm);

      // Gentle radial glade envelope so distant horizon air stays crisp
      density *= exp(-max(0.0, length(P.xz) - 14.5) * 0.055);

      // Project 3D sample point P into sunLight orthographic shadow clip space
      vec4 sClip = uShadowViewProj * vec4(P, 1.0);
      vec3 sNdc = sClip.xyz / max(sClip.w, 1e-6);
      vec3 sUvZ = sNdc * 0.5 + 0.5;

      // Smoothly fade shadow occlusion near outer 18.5m shadow frustum border (zero box cutoff!)
      float frustumXY = smoothstep(
        0.98,
        0.84,
        max(abs(sUvZ.x * 2.0 - 1.0), abs(sUvZ.y * 2.0 - 1.0))
      );
      float frustumZ =
        smoothstep(0.995, 0.90, sUvZ.z) * smoothstep(0.002, 0.04, sUvZ.z);
      float frustumMask = frustumXY * frustumZ;

      float rawShadow = 1.0;
      if (frustumMask > 0.001) {
        rawShadow = sampleSunShadow(sUvZ);
      }
      float shadowVis = mix(0.35, rawShadow, frustumMask);

      // Keep the first 2.6..8.2m directly in front of the camera crystal-clear so foreground
      // rabbits, cobbles, and stonework keep 100% rich plum shadow contrast!
      float nearRamp = smoothstep(2.6, 8.2, rayT);

      accumScatter += shadowVis * density * nearRamp * transmittance * ds;
      transmittance *= exp(-density * 0.018 * ds);
    }

    float skyScale = mix(1.0, 0.34, skyCloudBlend);
    vec3 volLight = uBeamColor * (accumScatter * phase * uScatterStrength * skyScale);
    gl_FragColor = vec4(volLight, 1.0);
  }
`;

/**
 * Pass 0: Reads dedicated `sceneTarget.texture` + `sceneTarget.depthTexture`
 * (zero FBO feedback loop!), applies warm plum-tinted Screen-Space Contact AO on solid
 * masonry/timber, and performs a 9-tap (3x3) depth-aware bilateral upsample + soft
 * highlight-preserving composite of `volumetricTarget.texture` BEFORE bloom & filmic finish.
 */
const ContactAOShader = {
  uniforms: {
    tSceneColor: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.DepthTexture | null },
    tVolumetric: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uVolTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
    uNear: { value: 0.25 },
    uFar: { value: 240.0 },
    uAoStrength: { value: 0.46 },
    uAoColor: { value: new THREE.Color("#3b263e") },
    uVolEnabled: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    #include <packing>
    uniform sampler2D tSceneColor;
    uniform sampler2D tDepth;
    uniform sampler2D tVolumetric;
    uniform vec2 uResolution;
    uniform vec2 uVolTexel;
    uniform float uNear;
    uniform float uFar;
    uniform float uAoStrength;
    uniform vec3 uAoColor;
    uniform float uVolEnabled;
    varying vec2 vUv;

    float readLinearDepth(vec2 coord) {
      float fragCoordZ = texture2D(tDepth, coord).x;
      float viewZ = perspectiveDepthToViewZ(fragCoordZ, uNear, uFar);
      return -viewZ;
    }

    float ign(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }

    void main() {
      vec4 base = texture2D(tSceneColor, vUv);
      float centerD = readLinearDepth(vUv);
      vec3 col = base.rgb;

      // Skip sky dome AND foliage/grass cards (marked with alpha < 0.6 in RGBA16F sceneTarget)
      // for Contact AO so screen-space AO never draws dark contour rings around leaf tufts,
      // while still allowing volumetric sunbeams to composite cleanly over foliage, grass & sky below!
      if (centerD <= uFar * 0.85 && base.a >= 0.6) {
        vec2 texel = 1.0 / uResolution;
        float rot = ign(gl_FragCoord.xy) * 6.2831853;
        float radiusPx = clamp(20.0 / max(2.5, centerD * 0.45), 2.5, 13.0);

        float occ = 0.0;
        const int SAMPLES = 12;
        for (int i = 0; i < SAMPLES; i++) {
          float fi = float(i);
          float ang = rot + fi * 2.3999632;
          float r = radiusPx * sqrt((fi + 0.5) / float(SAMPLES));
          vec2 off = vec2(cos(ang), sin(ang)) * r * texel;

          float dA = readLinearDepth(vUv + off);
          float dB = readLinearDepth(vUv - off);
          float pairDiff = (centerD - dA) + (centerD - dB);
          float rangeCheck =
            smoothstep(0.85, 0.08, abs(centerD - dA)) *
            smoothstep(0.85, 0.08, abs(centerD - dB));
          occ += clamp(pairDiff * 2.6 - 0.035, 0.0, 1.0) * rangeCheck;
        }

        occ = clamp((occ / float(SAMPLES)) * uAoStrength * 1.75, 0.0, 0.54);
        col = mix(base.rgb, base.rgb * uAoColor * 1.55, occ);
      }

      if (uVolEnabled > 0.5) {
        // 9-tap (3x3) depth-aware bilateral upsample across half-res texels:
        // melts IGN raymarch dither into silky gouache shafts while keeping razor-sharp silhouettes!
        float cBilatD = min(centerD, 52.0);
        vec3 volLight = vec3(0.0);
        float wSum = 0.0;

        for (int iy = -1; iy <= 1; iy++) {
          for (int ix = -1; ix <= 1; ix++) {
            vec2 sUv = clamp(
              vUv + vec2(float(ix), float(iy)) * uVolTexel,
              vec2(0.001),
              vec2(0.999)
            );
            float sampleD = min(readLinearDepth(sUv), 52.0);
            float spatialW = (ix == 0 ? 2.0 : 1.0) * (iy == 0 ? 2.0 : 1.0);
            float depthW = exp(-abs(cBilatD - sampleD) * 1.8);
            float w = spatialW * depthW;
            volLight += texture2D(tVolumetric, sUv).rgb * w;
            wSum += w;
          }
        }

        volLight /= max(wSum, 1e-5);

        // Soft painterly composite: warms shadows & midtones without blowing out sunlit plaster or clouds
        col = col + volLight * (1.0 - clamp(col * 0.38, 0.0, 0.65));
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/**
 * Final Pass: Tiny Glade Miniature Diorama Tilt-Shift Depth-of-Field +
 * Clean TonyMcMapface/AgX-style Warm Filmic Tone Mapping + Subtle Cozy Vignette
 */
const DioramaFinishShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uTiltShift: { value: 0.42 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTiltShift;
    varying vec2 vUv;

    vec3 filmicTinyGlade(vec3 x) {
      x = max(vec3(0.0), x) * 1.06;
      const float a = 2.42;
      const float b = 0.035;
      const float c = 2.36;
      const float d = 0.58;
      const float e = 0.14;
      vec3 mapped = clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      float luma = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
      mapped = mix(vec3(luma), mapped, 1.12);
      return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
    }

    void main() {
      float bandDist = abs(vUv.y - 0.49);
      float blurFactor = smoothstep(0.23, 0.52, bandDist) * uTiltShift;

      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (blurFactor > 0.005) {
        vec2 texel = (1.0 / uResolution) * blurFactor * 5.0;
        vec3 acc = col * 1.6;
        float wSum = 1.6;
        for (int i = 0; i < 12; i++) {
          float fi = float(i);
          float ang = fi * 2.3999632;
          float r = sqrt((fi + 1.0) / 12.0);
          vec2 uvOff = vUv + vec2(cos(ang), sin(ang)) * r * texel;
          vec3 s = texture2D(tDiffuse, clamp(uvOff, 0.001, 0.999)).rgb;
          float w = 1.0 + dot(s, vec3(0.333)) * 0.45;
          acc += s * w;
          wSum += w;
        }
        col = acc / wSum;
      }

      vec3 graded = filmicTinyGlade(col);

      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * 0.32;
      graded *= clamp(vig, 0.76, 1.0);

      gl_FragColor = vec4(graded, 1.0);
    }
  `,
};

const cPearlMorning = new THREE.Color().setRGB(1.0, 0.91, 0.73, THREE.LinearSRGBColorSpace);
const cWarmNoon = new THREE.Color().setRGB(1.0, 0.95, 0.86, THREE.LinearSRGBColorSpace);
const cSilverMoon = new THREE.Color().setRGB(0.48, 0.6, 0.96, THREE.LinearSRGBColorSpace);
const cMoodMorning = new THREE.Color();
const cMoodNoon = new THREE.Color();
const cMoodSunset = new THREE.Color();
const cMoodDusk = new THREE.Color();

/**
 * Evaluates continuous Tiny Glade volumetric shaft color & strength multiplier across `timeOfDay`:
 * - Morning (~0.31): Fresh sunlit pearl-gold shafts (~0.88x)
 * - Midday (~0.52): Crisp, restrained warm sunlit air (~0.55x)
 * - Golden Sunset (~0.76, Hero Default): Rich apricot-honey & rose-gold sunbeams (1.00x)
 * - Dusk / Blue Hour (> 0.84): Gentle silver-periwinkle moonbeams (~0.38x)
 */
function evaluateVolumetricMood(
  atmo: AtmosphereState,
  outColor: THREE.Color
): number {
  const tod = atmo.timeOfDay;

  cMoodMorning.copy(atmo.sunColor).lerp(cPearlMorning, 0.35);
  cMoodNoon.copy(atmo.sunColor).lerp(cWarmNoon, 0.28);
  cMoodSunset.copy(atmo.sunColor).lerp(atmo.skyHorizonColor, 0.22);
  cMoodDusk.copy(atmo.sunColor).lerp(cSilverMoon, 0.72);

  if (tod <= 0.52) {
    const u = THREE.MathUtils.smoothstep(tod, 0.31, 0.52);
    outColor.copy(cMoodMorning).lerp(cMoodNoon, u);
    return THREE.MathUtils.lerp(0.88, 0.55, u);
  }
  if (tod <= 0.78) {
    const u = THREE.MathUtils.smoothstep(tod, 0.52, 0.75);
    outColor.copy(cMoodNoon).lerp(cMoodSunset, u);
    return THREE.MathUtils.lerp(0.55, 1.0, u);
  }
  const u = THREE.MathUtils.smoothstep(tod, 0.79, 0.89);
  outColor.copy(cMoodSunset).lerp(cMoodDusk, u);
  return THREE.MathUtils.lerp(1.0, 0.38, u);
}

export function createTinyGladePostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  dpr: number
): TinyGladePostPipeline {
  let activeCamera = camera;
  let latestVolumetric: VolumetricPostParams | undefined;

  const rtWidth = Math.max(1, Math.floor(width * dpr));
  const rtHeight = Math.max(1, Math.floor(height * dpr));
  const volWidth = Math.max(1, Math.floor(rtWidth * 0.5));
  const volHeight = Math.max(1, Math.floor(rtHeight * 0.5));

  // Dedicated offscreen scene FBO with safe default WebGL2 DepthTexture (never shared with ping-pong targets!)
  const depthTexture = new THREE.DepthTexture(rtWidth, rtHeight);
  const sceneTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
    type: THREE.HalfFloatType,
    samples: 0,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture,
  });

  // Half-resolution RGBA16F volumetric raymarch FBO (no depth attachment — zero FBO feedback loops!)
  const volumetricTarget = new THREE.WebGLRenderTarget(volWidth, volHeight, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });

  const volumetricUniforms = {
    tDepth: { value: depthTexture as THREE.DepthTexture | null },
    tShadowCompare: { value: null as THREE.DepthTexture | null },
    tShadowRaw: { value: null as THREE.Texture | null },
    uShadowMode: { value: 0 },
    uNear: { value: camera.near },
    uFar: { value: camera.far },
    uInvProjMatrix: { value: new THREE.Matrix4() },
    uCamMatrixWorld: { value: new THREE.Matrix4() },
    uCamPos: { value: new THREE.Vector3() },
    uShadowViewProj: { value: new THREE.Matrix4() },
    uShadowBias: { value: -0.00045 },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.31, -0.72).normalize() },
    uBeamColor: { value: new THREE.Color("#ffab6e") },
    uScatterStrength: { value: 0.056 },
    uTime: { value: 0.0 },
  };

  const volumetricMaterial = new THREE.ShaderMaterial({
    name: "TinyGladeVolumetricRaymarch",
    uniforms: volumetricUniforms,
    vertexShader: VOLUMETRIC_VERT,
    fragmentShader: VOLUMETRIC_FRAG,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
  const volumetricQuad = new FullScreenQuad(volumetricMaterial);

  // Ping-pong post targets have no depthTexture attached — zero feedback loops!
  const postTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false,
  });

  const composer = new EffectComposer(renderer, postTarget);
  composer.setPixelRatio(dpr);
  composer.setSize(width, height);

  const aoPass = new ShaderPass(ContactAOShader, "NONE");
  aoPass.uniforms.tSceneColor.value = sceneTarget.texture;
  aoPass.uniforms.tDepth.value = depthTexture;
  aoPass.uniforms.tVolumetric.value = volumetricTarget.texture;
  aoPass.uniforms.uResolution.value.set(rtWidth, rtHeight);
  aoPass.uniforms.uVolTexel.value.set(1.0 / volWidth, 1.0 / volHeight);
  aoPass.needsSwap = true;
  composer.addPass(aoPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.14,
    0.48,
    0.95
  );
  composer.addPass(bloomPass);

  const finishPass = new ShaderPass(DioramaFinishShader);
  finishPass.uniforms.uResolution.value.set(rtWidth, rtHeight);
  composer.addPass(finishPass);

  function setSize(w: number, h: number, nextDpr: number) {
    const rw = Math.max(1, Math.floor(w * nextDpr));
    const rh = Math.max(1, Math.floor(h * nextDpr));
    const vw = Math.max(1, Math.floor(rw * 0.5));
    const vh = Math.max(1, Math.floor(rh * 0.5));

    sceneTarget.setSize(rw, rh);
    volumetricTarget.setSize(vw, vh);
    composer.setPixelRatio(nextDpr);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);

    volumetricUniforms.tDepth.value = sceneTarget.depthTexture;
    aoPass.uniforms.tSceneColor.value = sceneTarget.texture;
    aoPass.uniforms.tDepth.value = sceneTarget.depthTexture;
    aoPass.uniforms.tVolumetric.value = volumetricTarget.texture;
    aoPass.uniforms.uResolution.value.set(rw, rh);
    aoPass.uniforms.uVolTexel.value.set(1.0 / vw, 1.0 / vh);
    finishPass.uniforms.uResolution.value.set(rw, rh);
  }

  function update(
    cam: THREE.PerspectiveCamera,
    tiltShiftAmount: number,
    volumetric?: VolumetricPostParams
  ) {
    activeCamera = cam;
    latestVolumetric = volumetric;

    aoPass.uniforms.uNear.value = cam.near;
    aoPass.uniforms.uFar.value = cam.far;
    volumetricUniforms.uNear.value = cam.near;
    volumetricUniforms.uFar.value = cam.far;
    finishPass.uniforms.uTiltShift.value = tiltShiftAmount;
  }

  function render() {
    renderer.setRenderTarget(sceneTarget);
    renderer.clear();
    renderer.render(scene, activeCamera);

    // Evaluate shadow-map volumetric scattering right after renderer.render() so even Frame 0
    // sees the newly baked `sunLight.shadow.map` and updated `shadow.camera` matrices!
    const vol = latestVolumetric;
    const sunbeamsIntensity = vol ? (vol.sunbeamsIntensity ?? 1.0) : 0.0;
    const shadowMapRT = vol?.sunLight.shadow.map ?? null;
    const hasShadowTex =
      shadowMapRT !== null &&
      (shadowMapRT.depthTexture !== null || shadowMapRT.texture !== null);

    if (vol && hasShadowTex && shadowMapRT && sunbeamsIntensity > 0.001) {
      const shadowDepthTex = shadowMapRT.depthTexture;
      if (shadowDepthTex && shadowDepthTex.compareFunction !== null) {
        volumetricUniforms.tShadowCompare.value = shadowDepthTex;
        volumetricUniforms.tShadowRaw.value = null;
        volumetricUniforms.uShadowMode.value = 0;
      } else if (shadowDepthTex) {
        volumetricUniforms.tShadowCompare.value = null;
        volumetricUniforms.tShadowRaw.value = shadowDepthTex;
        volumetricUniforms.uShadowMode.value = 1;
      } else {
        volumetricUniforms.tShadowCompare.value = null;
        volumetricUniforms.tShadowRaw.value = shadowMapRT.texture;
        volumetricUniforms.uShadowMode.value = 2;
      }

      const shadowCam = vol.sunLight.shadow.camera;
      volumetricUniforms.uShadowViewProj.value.multiplyMatrices(
        shadowCam.projectionMatrix,
        shadowCam.matrixWorldInverse
      );
      volumetricUniforms.uShadowBias.value = Math.min(
        vol.sunLight.shadow.bias,
        -0.0004
      );

      volumetricUniforms.uInvProjMatrix.value.copy(
        activeCamera.projectionMatrixInverse
      );
      volumetricUniforms.uCamMatrixWorld.value.copy(activeCamera.matrixWorld);
      volumetricUniforms.uCamPos.value.setFromMatrixPosition(
        activeCamera.matrixWorld
      );

      volumetricUniforms.uSunDir.value
        .copy(vol.atmo.sunDirection)
        .normalize();
      const todStrength = evaluateVolumetricMood(
        vol.atmo,
        volumetricUniforms.uBeamColor.value
      );
      // Base gain 0.044 calibrated for crisp striated shafts without washing out plum shadows
      volumetricUniforms.uScatterStrength.value =
        0.044 * todStrength * sunbeamsIntensity;
      volumetricUniforms.uTime.value = vol.elapsed;

      renderer.setRenderTarget(volumetricTarget);
      renderer.clearColor();
      volumetricQuad.render(renderer);
      aoPass.uniforms.uVolEnabled.value = 1.0;
    } else {
      aoPass.uniforms.uVolEnabled.value = 0.0;
    }

    renderer.setRenderTarget(null);
    composer.render();
  }

  function dispose() {
    sceneTarget.dispose();
    depthTexture.dispose();
    volumetricTarget.dispose();
    volumetricMaterial.dispose();
    volumetricQuad.dispose();
    composer.dispose();
  }

  return { composer, setSize, update, render, dispose };
}
