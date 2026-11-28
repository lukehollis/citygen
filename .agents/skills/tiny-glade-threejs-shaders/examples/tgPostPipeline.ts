import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

export interface PostPipelineOptions {
  /** Screen-space Contact AO strength (default: 0.46). */
  aoStrength?: number;
  /** Warm contact shadow tint color (default: "#3b263e" plum). */
  aoColor?: string | number | THREE.Color;
  /** UnrealBloomPass strength (default: 0.14). */
  bloomStrength?: number;
  /** UnrealBloomPass radius (default: 0.48). */
  bloomRadius?: number;
  /** UnrealBloomPass luminance threshold (default: 0.95 — keeps Dusk windows crisp). */
  bloomThreshold?: number;
  /** Initial miniature tilt-shift blur strength (default: 0.42). */
  initialTiltShift?: number;
}

export interface TinyGladePostPipeline {
  composer: EffectComposer;
  setSize: (width: number, height: number, dpr: number) => void;
  update: (camera: THREE.PerspectiveCamera, tiltShiftAmount: number) => void;
  render: () => void;
  dispose: () => void;
}

/**
 * Pass 0: Reads dedicated `sceneTarget.texture` + `sceneTarget.depthTexture`
 * (zero WebGL2 FBO feedback loop!) and applies warm plum-tinted Screen-Space Contact AO,
 * skipping sky and vegetation pixels marked with `alpha < 0.6`.
 */
const ContactAOShader = {
  uniforms: {
    tSceneColor: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.DepthTexture | null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uNear: { value: 0.25 },
    uFar: { value: 240.0 },
    uAoStrength: { value: 0.46 },
    uAoColor: { value: new THREE.Color("#3b263e") },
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
    uniform vec2 uResolution;
    uniform float uNear;
    uniform float uFar;
    uniform float uAoStrength;
    uniform vec3 uAoColor;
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

      // Skip sky dome AND foliage/grass/ivy (marked with alpha = 0.25 in RGBA16F sceneTarget)
      if (centerD > uFar * 0.85 || base.a < 0.6) {
        gl_FragColor = vec4(base.rgb, 1.0);
        return;
      }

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
        float rangeCheck = smoothstep(0.85, 0.08, abs(centerD - dA)) * smoothstep(0.85, 0.08, abs(centerD - dB));
        occ += clamp(pairDiff * 2.6 - 0.035, 0.0, 1.0) * rangeCheck;
      }

      occ = clamp((occ / float(SAMPLES)) * uAoStrength * 1.75, 0.0, 0.54);
      vec3 shaded = mix(base.rgb, base.rgb * uAoColor * 1.55, occ);
      gl_FragColor = vec4(shaded, 1.0);
    }
  `,
};

/**
 * Final Pass: Miniature Diorama Tilt-Shift Depth-of-Field +
 * TonyMcMapface/AgX-style Warm Filmic Tone Mapping + Cozy Vignette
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

export function createTinyGladePostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  dpr: number,
  options: PostPipelineOptions = {}
): TinyGladePostPipeline {
  const rtWidth = Math.max(1, Math.floor(width * dpr));
  const rtHeight = Math.max(1, Math.floor(height * dpr));

  // Dedicated offscreen scene FBO with WebGL2 DepthTexture (never shared with ping-pong targets!)
  const depthTexture = new THREE.DepthTexture(rtWidth, rtHeight);
  const sceneTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
    type: THREE.HalfFloatType,
    samples: 0,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture,
  });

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
  aoPass.uniforms.uResolution.value.set(rtWidth, rtHeight);
  aoPass.uniforms.uAoStrength.value = options.aoStrength ?? 0.46;
  if (options.aoColor !== undefined) {
    aoPass.uniforms.uAoColor.value.set(options.aoColor);
  }
  aoPass.needsSwap = true;
  composer.addPass(aoPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    options.bloomStrength ?? 0.14,
    options.bloomRadius ?? 0.48,
    options.bloomThreshold ?? 0.95
  );
  composer.addPass(bloomPass);

  const finishPass = new ShaderPass(DioramaFinishShader);
  finishPass.uniforms.uResolution.value.set(rtWidth, rtHeight);
  finishPass.uniforms.uTiltShift.value = options.initialTiltShift ?? 0.42;
  composer.addPass(finishPass);

  function setSize(w: number, h: number, nextDpr: number) {
    const rw = Math.max(1, Math.floor(w * nextDpr));
    const rh = Math.max(1, Math.floor(h * nextDpr));
    sceneTarget.setSize(rw, rh);
    composer.setPixelRatio(nextDpr);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
    aoPass.uniforms.tSceneColor.value = sceneTarget.texture;
    aoPass.uniforms.tDepth.value = sceneTarget.depthTexture;
    aoPass.uniforms.uResolution.value.set(rw, rh);
    finishPass.uniforms.uResolution.value.set(rw, rh);
  }

  function update(cam: THREE.PerspectiveCamera, tiltShiftAmount: number) {
    aoPass.uniforms.uNear.value = cam.near;
    aoPass.uniforms.uFar.value = cam.far;
    finishPass.uniforms.uTiltShift.value = tiltShiftAmount;
  }

  function render() {
    renderer.setRenderTarget(sceneTarget);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    composer.render();
  }

  function dispose() {
    sceneTarget.dispose();
    depthTexture.dispose();
    composer.dispose();
  }

  return { composer, setSize, update, render, dispose };
}
