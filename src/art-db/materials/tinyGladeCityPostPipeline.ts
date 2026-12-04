// City-Scale Tiny Glade Post-Processing Pipeline (`/rome` & Mused Historical Cities)
// Separates offscreen `RGBA16F` `sceneTarget` + `DepthTexture` (zero WebGL2 FBO feedback loops!),
// applies scale-adaptive warm-plum Screen-Space Contact AO (respecting `base.a >= 0.6`),
// composites half-res `sunLight.shadow.map` crepuscular sunbeam shafts around the camera focus target,
// adds restrained highlight bloom (`threshold = 1.05`), and finishes with focus/depth separation + filmic grading.

import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

export interface CityPostUpdateParams {
  camera: THREE.PerspectiveCamera;
  sunLight: THREE.DirectionalLight | null;
  sunDirection: THREE.Vector3;
  dayFactor: number; // 0 = night, 1 = bright day
  focusTarget: THREE.Vector3;
  elapsed: number;
  tiltShift: number;
  sunbeamsIntensity: number;
}

export interface TinyGladeCityPostPipeline {
  setSize: (width: number, height: number, dpr: number) => void;
  updateAndRender: (params: CityPostUpdateParams) => void;
  dispose: () => void;
}

const CITY_VOL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const CITY_VOL_FRAG = /* glsl */ `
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
  uniform vec3 uFocusPos;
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

  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  float hash13(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash13(i);
    float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x), nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x), nx11 = mix(n011, n111, f.x);
    return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
  }

  float sampleSunShadow(vec3 sUvZ) {
    float zRef = sUvZ.z + uShadowBias;
    if (uShadowMode == 0) return texture(tShadowCompare, vec3(sUvZ.xy, zRef));
    if (uShadowMode == 1) return step(zRef, texture2D(tShadowRaw, sUvZ.xy).r);
    return step(zRef, unpackRGBAToDepth(texture2D(tShadowRaw, sUvZ.xy)));
  }

  void main() {
    float linearDepth = readLinearDepth(vUv);
    vec2 ndcXY = vUv * 2.0 - 1.0;
    vec4 viewNearH = uInvProjMatrix * vec4(ndcXY, -1.0, 1.0);
    vec3 viewRayDir = normalize(viewNearH.xyz / max(viewNearH.w, 1e-6));
    vec3 worldRayDir = normalize((uCamMatrixWorld * vec4(viewRayDir, 0.0)).xyz);
    float cosView = max(-viewRayDir.z, 1e-4);
    float surfaceDist = linearDepth / cosView;

    float isSky = step(uFar * 0.82, linearDepth);
    float maxMarch = 520.0;
    float marchDist = mix(min(surfaceDist, maxMarch), 300.0, isSky);
    const float tStart = 4.0;
    if (marchDist <= tStart + 0.5 || uScatterStrength <= 0.001) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec3 sunDirN = normalize(uSunDir);
    float cosTheta = dot(worldRayDir, sunDirN);
    const float g = 0.66;
    const float g2 = g * g;
    float hg = min((1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.05), 1.5), 2.6);
    float phase = 0.24 + 0.76 * hg;

    float span = marchDist - tStart;
    float jitter = ign(gl_FragCoord.xy);
    vec3 windDrift = vec3(uTime * 0.03, -uTime * 0.01, uTime * 0.025);

    const int STEPS = 18;
    float accum = 0.0;
    for (int i = 0; i < STEPS; i++) {
      float u = (float(i) + jitter) / float(STEPS);
      float rayT = tStart + span * mix(u, u * u, 0.35);
      float ds = (span / float(STEPS)) * 0.012;
      vec3 P = uCamPos + worldRayDir * rayT;

      vec3 sunPerp = P - sunDirN * dot(P, sunDirN);
      float shaft = smoothstep(0.44, 0.78, noise3(sunPerp * 0.035 + windDrift));
      float heightFade = exp(-max(0.0, P.y - uFocusPos.y) * 0.014);
      float focusFade = exp(-max(0.0, length(P.xz - uFocusPos.xz) - 180.0) * 0.0032);
      float density = heightFade * focusFade * (0.08 + 0.92 * shaft);

      vec4 sClip = uShadowViewProj * vec4(P, 1.0);
      vec3 sUvZ = (sClip.xyz / max(sClip.w, 1e-6)) * 0.5 + 0.5;
      float frustumMask =
        (1.0 - smoothstep(0.84, 0.98, max(abs(sUvZ.x * 2.0 - 1.0), abs(sUvZ.y * 2.0 - 1.0)))) *
        (1.0 - smoothstep(0.90, 0.995, sUvZ.z)) *
        smoothstep(0.002, 0.04, sUvZ.z);
      float sh = frustumMask > 0.001 ? sampleSunShadow(sUvZ) : 1.0;
      float shadowVis = mix(0.38, sh, frustumMask);

      accum += shadowVis * density * smoothstep(8.0, 28.0, rayT) * ds;
    }

    float skyScale = mix(1.0, 0.12, isSky);
    gl_FragColor = vec4(uBeamColor * (accum * phase * uScatterStrength * skyScale), 1.0);
  }
`;

const CityContactAOAndVolShader = {
  uniforms: {
    tSceneColor: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.DepthTexture | null },
    tVolumetric: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uVolTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
    uNear: { value: 1.5 },
    uFar: { value: 9000.0 },
    uAoStrength: { value: 0.48 },
    uAoColor: { value: new THREE.Color("#3c342a") },
    uVolEnabled: { value: 1.0 },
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

    vec3 sanitizeHdr(vec3 c) {
      bvec3 bad = bvec3(
        isnan(c.r) || isinf(c.r) || c.r < 0.0,
        isnan(c.g) || isinf(c.g) || c.g < 0.0,
        isnan(c.b) || isinf(c.b) || c.b < 0.0
      );
      vec3 safe = vec3(
        bad.r ? 0.0 : c.r,
        bad.g ? 0.0 : c.g,
        bad.b ? 0.0 : c.b
      );
      return clamp(safe, vec3(0.0), vec3(16.0));
    }

    void main() {
      vec4 base = texture2D(tSceneColor, vUv);
      float centerD = readLinearDepth(vUv);
      vec3 baseRgb = sanitizeHdr(base.rgb);
      vec3 col = baseRgb;

      // Scale-adaptive warm-plum Contact AO across both street-level (30m) and aerial (600m) views.
      if (centerD <= uFar * 0.78 && base.a >= 0.6) {
        vec2 texel = 1.0 / uResolution;
        float rot = ign(gl_FragCoord.xy) * 6.2831853;
        float radiusPx = clamp(240.0 / max(18.0, centerD * 0.55), 2.5, 11.0);
        float depthTol = max(1.1, centerD * 0.042);

        float occ = 0.0;
        const int SAMPLES = 10;
        for (int i = 0; i < SAMPLES; i++) {
          float fi = float(i);
          float ang = rot + fi * 2.3999632;
          float r = radiusPx * sqrt((fi + 0.5) / float(SAMPLES));
          vec2 off = vec2(cos(ang), sin(ang)) * r * texel;
          float dA = readLinearDepth(vUv + off);
          float dB = readLinearDepth(vUv - off);
          float pairDiff = ((centerD - dA) + (centerD - dB)) / max(0.8, centerD * 0.022);
          float rangeCheck =
            (1.0 - smoothstep(depthTol * 0.08, depthTol, abs(centerD - dA))) *
            (1.0 - smoothstep(depthTol * 0.08, depthTol, abs(centerD - dB)));
          occ += clamp(pairDiff * 0.85 - 0.04, 0.0, 1.0) * rangeCheck;
        }
        occ = clamp((occ / float(SAMPLES)) * uAoStrength * 1.75, 0.0, 0.48);
        col = mix(baseRgb, baseRgb * uAoColor * 1.40, occ);
      }

      if (uVolEnabled > 0.5) {
        float cBilat = min(centerD, 800.0);
        vec3 volLight = vec3(0.0);
        float wSum = 0.0;
        for (int iy = -1; iy <= 1; iy++) {
          for (int ix = -1; ix <= 1; ix++) {
            vec2 sUv = clamp(vUv + vec2(float(ix), float(iy)) * uVolTexel, vec2(0.001), vec2(0.999));
            float sampleD = min(readLinearDepth(sUv), 800.0);
            float spatialW = (ix == 0 ? 2.0 : 1.0) * (iy == 0 ? 2.0 : 1.0);
            float depthW = exp(-abs(cBilat - sampleD) / max(2.5, cBilat * 0.06));
            float w = spatialW * depthW;
            volLight += texture2D(tVolumetric, sUv).rgb * w;
            wSum += w;
          }
        }
        volLight /= max(wSum, 1e-5);
        col = col + volLight * (1.0 - clamp(col * 0.36, 0.0, 0.62));
      }

      gl_FragColor = vec4(sanitizeHdr(col), 1.0);
    }
  `,
};

const CityDioramaFinishShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.DepthTexture | null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uNear: { value: 1.5 },
    uFar: { value: 9000.0 },
    uFocusDistance: { value: 90.0 },
    uDayFactor: { value: 1.0 },
    uTiltShift: { value: 0.34 },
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
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocusDistance;
    uniform float uDayFactor;
    uniform float uTiltShift;
    varying vec2 vUv;

    float readLinearDepth(vec2 coord) {
      float fragCoordZ = texture2D(tDepth, coord).x;
      return -perspectiveDepthToViewZ(fragCoordZ, uNear, uFar);
    }

    vec3 sanitizeFinish(vec3 c) {
      vec3 safe = vec3(
        (isnan(c.r) || isinf(c.r) || c.r < 0.0) ? 0.0 : c.r,
        (isnan(c.g) || isinf(c.g) || c.g < 0.0) ? 0.0 : c.g,
        (isnan(c.b) || isinf(c.b) || c.b < 0.0) ? 0.0 : c.b
      );
      return clamp(safe, vec3(0.0), vec3(16.0));
    }

    vec3 filmicTinyGlade(vec3 x, float dayWeight, float dayFactor) {
      // Quiet Tiny Glade luminous exposure by day; crisp moonlit cobalt-teal readability at night
      float exposure = mix(2.28, 1.08, smoothstep(0.05, 0.55, dayFactor));
      exposure = mix(exposure, 0.96, smoothstep(0.75, 1.0, dayFactor));
      x = max(vec3(0.0), x) * exposure;
      const float a = 2.42;
      const float b = 0.032;
      const float c = 2.36;
      const float d = 0.58;
      const float e = 0.14;
      vec3 mapped = clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);

      // Gentle luminance shoulder keeps sunlit cream lively while letting hot orange roofs soften naturally
      float sourceLuma = dot(x, vec3(0.2126, 0.7152, 0.0722));
      float mappedLuma = (sourceLuma * (a * sourceLuma + b)) /
        (sourceLuma * (c * sourceLuma + d) + e);
      vec3 hueMapped = x * (mappedLuma / max(sourceLuma, 1e-5));
      hueMapped /= max(1.0, max(hueMapped.r, max(hueMapped.g, hueMapped.b)));
      mapped = mix(mapped, clamp(hueMapped, 0.0, 1.0), dayWeight * 0.24);

      float contrast = mix(0.10, 0.29, dayWeight);
      mapped = mix(mapped, mapped * mapped * (3.0 - 2.0 * mapped), contrast);
      float luma = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
      mapped = mix(vec3(luma), mapped, mix(1.01, 1.07, dayWeight));
      // Deep cobalt-teal shadows vs warm golden-honey glow highlights at night; quiet warm-neutral day balance
      vec3 shadowTone = mix(vec3(0.895, 0.972, 1.080), vec3(0.985, 0.986, 0.996), dayWeight);
      vec3 highlightTone = mix(vec3(1.075, 1.012, 0.895), vec3(1.030, 0.996, 0.928), dayWeight);
      vec3 splitTone = mix(shadowTone, highlightTone, smoothstep(0.10, 0.72, luma));
      return pow(max(vec3(1e-5), clamp(mapped * splitTone, 0.0, 1.0)), vec3(1.0 / 2.2));
    }

    void main() {
      float centerD = readLinearDepth(vUv);
      float bandDist = abs(vUv.y - 0.50);
      float bandBlur = smoothstep(0.24, 0.52, bandDist);
      float relativeDefocus = abs(centerD - uFocusDistance) / max(24.0, uFocusDistance * 0.72);
      float depthBlur = smoothstep(0.55, 1.60, relativeDefocus) * 0.72;
      float blurFactor = max(bandBlur, depthBlur) * uTiltShift;
      vec3 col = sanitizeFinish(texture2D(tDiffuse, vUv).rgb);
      if (blurFactor > 0.005) {
        vec2 texel = (1.0 / uResolution) * blurFactor * 4.8;
        vec3 acc = col * 1.6;
        float wSum = 1.6;
        for (int i = 0; i < 12; i++) {
          float fi = float(i);
          float ang = fi * 2.3999632;
          float r = sqrt((fi + 1.0) / 12.0);
          vec2 uvOff = vUv + vec2(cos(ang), sin(ang)) * r * texel;
          vec3 s = sanitizeFinish(texture2D(tDiffuse, clamp(uvOff, 0.001, 0.999)).rgb);
          acc += s;
          wSum += 1.0;
        }
        col = acc / wSum;
      }

      float isSky = step(uFar * 0.82, centerD);
      float dayWeight = smoothstep(0.05, 0.62, uDayFactor);
      float nightWeight = 1.0 - dayWeight;
      col += nightWeight * (1.0 - isSky) * vec3(0.004, 0.010, 0.022);
      float hazeNear = max(120.0, uFocusDistance * 1.65);
      float hazeFar = max(360.0, uFocusDistance * 5.2);
      float haze = smoothstep(hazeNear, hazeFar, centerD) * 0.048 * (1.0 - isSky);
      vec3 hazeColor = mix(vec3(0.016, 0.035, 0.068), vec3(0.46, 0.42, 0.36), dayWeight);
      col = mix(col, hazeColor, haze);

      vec3 graded = filmicTinyGlade(col, dayWeight, uDayFactor);
      vec2 centered = vUv - 0.5;
      graded *= clamp(1.0 - dot(centered, centered) * 0.28, 0.78, 1.0);
      gl_FragColor = vec4(graded, 1.0);
    }
  `,
};

export function createTinyGladeCityPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  width: number,
  height: number,
  dpr: number
): TinyGladeCityPostPipeline {
  const effW = Math.max(2, Math.floor(width * dpr));
  const effH = Math.max(2, Math.floor(height * dpr));
  const volW = Math.max(1, Math.floor(effW * 0.5));
  const volH = Math.max(1, Math.floor(effH * 0.5));

  const depthTexture = new THREE.DepthTexture(effW, effH);
  depthTexture.type = THREE.UnsignedIntType;
  depthTexture.format = THREE.DepthFormat;

  const sceneTarget = new THREE.WebGLRenderTarget(effW, effH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: true,
    depthTexture,
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });

  const volumetricTarget = new THREE.WebGLRenderTarget(volW, volH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });

  const fallbackCompareDepth = new THREE.DepthTexture(2, 2);
  fallbackCompareDepth.type = THREE.UnsignedIntType;
  fallbackCompareDepth.format = THREE.DepthFormat;
  fallbackCompareDepth.compareFunction = THREE.LessEqualCompare;

  const fallbackRawTex = new THREE.DataTexture(
    new Uint8Array([255, 255, 255, 255]),
    1,
    1,
    THREE.RGBAFormat
  );
  fallbackRawTex.needsUpdate = true;

  const volMat = new THREE.ShaderMaterial({
    vertexShader: CITY_VOL_VERT,
    fragmentShader: CITY_VOL_FRAG,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      tDepth: { value: depthTexture },
      tShadowCompare: { value: fallbackCompareDepth },
      tShadowRaw: { value: fallbackRawTex },
      uShadowMode: { value: 1 },
      uNear: { value: 1.5 },
      uFar: { value: 9000.0 },
      uInvProjMatrix: { value: new THREE.Matrix4() },
      uCamMatrixWorld: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uFocusPos: { value: new THREE.Vector3() },
      uShadowViewProj: { value: new THREE.Matrix4() },
      uShadowBias: { value: -0.0005 },
      uSunDir: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
      uBeamColor: { value: new THREE.Color("#ffd098") },
      uScatterStrength: { value: 0.0 },
      uTime: { value: 0.0 },
    },
  });
  const volQuad = new FullScreenQuad(volMat);

  const composerTarget = new THREE.WebGLRenderTarget(effW, effH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  const composer = new EffectComposer(renderer, composerTarget);
  composer.setPixelRatio(dpr);
  composer.setSize(width, height);

  const aoPass = new ShaderPass(CityContactAOAndVolShader);
  aoPass.needsSwap = true;
  aoPass.uniforms.tSceneColor.value = sceneTarget.texture;
  aoPass.uniforms.tDepth.value = depthTexture;
  aoPass.uniforms.tVolumetric.value = volumetricTarget.texture;
  aoPass.uniforms.uResolution.value.set(effW, effH);
  aoPass.uniforms.uVolTexel.value.set(1 / volW, 1 / volH);
  composer.addPass(aoPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(effW, effH),
    0.13,
    0.44,
    0.98
  );
  composer.addPass(bloomPass);

  const finishPass = new ShaderPass(CityDioramaFinishShader);
  finishPass.uniforms.tDepth.value = depthTexture;
  finishPass.uniforms.uResolution.value.set(effW, effH);
  composer.addPass(finishPass);

  const shadowViewProj = new THREE.Matrix4();
  const focusViewPos = new THREE.Vector3();
  const beamWarm = new THREE.Color("#ffdcae");
  const beamNight = new THREE.Color("#5c7eb8");
  const beamOut = new THREE.Color();
  const aoDayColor = new THREE.Color("#3c342a");
  const aoNightColor = new THREE.Color("#182840");

  return {
    setSize(w: number, h: number, nextDpr: number) {
      const nw = Math.max(2, Math.floor(w * nextDpr));
      const nh = Math.max(2, Math.floor(h * nextDpr));
      const nvw = Math.max(1, Math.floor(nw * 0.5));
      const nvh = Math.max(1, Math.floor(nh * 0.5));
      sceneTarget.setSize(nw, nh);
      volumetricTarget.setSize(nvw, nvh);
      composer.setPixelRatio(nextDpr);
      composer.setSize(w, h);
      aoPass.uniforms.uResolution.value.set(nw, nh);
      aoPass.uniforms.uVolTexel.value.set(1 / nvw, 1 / nvh);
      bloomPass.setSize(nw, nh);
      finishPass.uniforms.uResolution.value.set(nw, nh);
    },

    updateAndRender(params: CityPostUpdateParams) {
      const {
        camera,
        sunLight,
        sunDirection,
        dayFactor,
        focusTarget,
        elapsed,
        tiltShift,
        sunbeamsIntensity,
      } = params;

      aoPass.uniforms.uNear.value = camera.near;
      aoPass.uniforms.uFar.value = camera.far;
      focusViewPos.copy(focusTarget).applyMatrix4(camera.matrixWorldInverse);
      finishPass.uniforms.uNear.value = camera.near;
      finishPass.uniforms.uFar.value = camera.far;
      finishPass.uniforms.uFocusDistance.value = Math.max(camera.near, -focusViewPos.z);
      const clampedDay = THREE.MathUtils.clamp(dayFactor, 0, 1);
      const nightBloomAmt = 1.0 - THREE.MathUtils.smoothstep(clampedDay, 0.04, 0.55);
      finishPass.uniforms.uDayFactor.value = clampedDay;
      finishPass.uniforms.uTiltShift.value = tiltShift;
      aoPass.uniforms.uAoStrength.value = THREE.MathUtils.lerp(0.30, 0.62, clampedDay);
      (aoPass.uniforms.uAoColor.value as THREE.Color)
        .copy(aoNightColor)
        .lerp(aoDayColor, THREE.MathUtils.smoothstep(clampedDay, 0.05, 0.55));
      // Adaptive Tiny Glade dusk/night bloom: keeps daytime crisp (0.13 / 0.98) while wrapping
      // lit windows, street lanterns, braziers, and glow coronas in a delicate velvety amber glow!
      bloomPass.strength = THREE.MathUtils.lerp(0.13, 0.26, nightBloomAmt);
      bloomPass.radius = THREE.MathUtils.lerp(0.44, 0.54, nightBloomAmt);
      bloomPass.threshold = THREE.MathUtils.lerp(0.98, 0.72, nightBloomAmt);

      // 1. Render city into dedicated RGBA16F target with depth
      const prevTarget = renderer.getRenderTarget();
      renderer.setRenderTarget(sceneTarget);
      renderer.clear();
      renderer.render(scene, camera);

      // 2. Half-res crepuscular sunbeams if enabled & shadow map ready
      const shadowMap = sunLight?.shadow.map ?? null;
      const useVol = sunbeamsIntensity > 0.01 && shadowMap !== null;
      if (useVol && sunLight && shadowMap) {
        const sCam = sunLight.shadow.camera;
        sCam.updateMatrixWorld();
        shadowViewProj.multiplyMatrices(
          sCam.projectionMatrix,
          sCam.matrixWorldInverse
        );

        const sDepth = shadowMap.depthTexture;
        if (sDepth && sDepth.compareFunction !== null) {
          volMat.uniforms.uShadowMode.value = 0;
          volMat.uniforms.tShadowCompare.value = sDepth;
          volMat.uniforms.tShadowRaw.value = fallbackRawTex;
        } else if (sDepth) {
          volMat.uniforms.uShadowMode.value = 1;
          volMat.uniforms.tShadowCompare.value = fallbackCompareDepth;
          volMat.uniforms.tShadowRaw.value = sDepth;
        } else {
          volMat.uniforms.uShadowMode.value = 2;
          volMat.uniforms.tShadowCompare.value = fallbackCompareDepth;
          volMat.uniforms.tShadowRaw.value = shadowMap.texture;
        }

        const lowSunBoost =
          dayFactor > 0.05
            ? 0.55 + (1.0 - Math.min(1.0, Math.max(0.0, sunDirection.y) * 1.4)) * 0.75
            : 0.25;
        beamOut.copy(beamNight).lerp(beamWarm, dayFactor);

        volMat.uniforms.uNear.value = camera.near;
        volMat.uniforms.uFar.value = camera.far;
        volMat.uniforms.uInvProjMatrix.value.copy(camera.projectionMatrixInverse);
        volMat.uniforms.uCamMatrixWorld.value.copy(camera.matrixWorld);
        volMat.uniforms.uCamPos.value.copy(camera.position);
        volMat.uniforms.uFocusPos.value.copy(focusTarget);
        volMat.uniforms.uShadowViewProj.value.copy(shadowViewProj);
        volMat.uniforms.uShadowBias.value = sunLight.shadow.bias - 0.00025;
        volMat.uniforms.uSunDir.value.copy(sunDirection);
        volMat.uniforms.uBeamColor.value.copy(beamOut);
        volMat.uniforms.uScatterStrength.value =
          0.14 * lowSunBoost * sunbeamsIntensity;
        volMat.uniforms.uTime.value = elapsed;

        renderer.setRenderTarget(volumetricTarget);
        renderer.clearColor();
        volQuad.render(renderer);
        aoPass.uniforms.uVolEnabled.value = 1.0;
      } else {
        aoPass.uniforms.uVolEnabled.value = 0.0;
      }

      renderer.setRenderTarget(prevTarget);
      composer.render();
    },

    dispose() {
      volQuad.dispose();
      volMat.dispose();
      fallbackCompareDepth.dispose();
      fallbackRawTex.dispose();
      sceneTarget.dispose();
      depthTexture.dispose();
      volumetricTarget.dispose();
      composerTarget.dispose();
      bloomPass.dispose();
      aoPass.dispose();
      finishPass.dispose();
      composer.dispose();
    },
  };
}
