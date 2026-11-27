import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { AtmosphereState } from "./skyAndLighting";

export interface IvyNodeAnchor {
  p: [number, number, number];
  n: [number, number, number];
  s: number;
  tip: number;
}

export interface VillaAnchors {
  lanterns: [number, number, number][];
  chimneyTop: [number, number, number];
  wellCenter: [number, number, number];
  troughCenter: [number, number, number];
  portaCenter: [number, number, number];
  pergolaBox: {
    min: [number, number, number];
    max: [number, number, number];
  };
  villaFootprintCenter: [number, number, number];
  ivyNodes?: IvyNodeAnchor[];
}

export interface LoadedVilla {
  root: THREE.Group;
  anchors: VillaAnchors;
  update: (elapsed: number, windStrength: number, atmo: AtmosphereState) => void;
}

/**
 * Multi-scale procedural mineral, clay, limewash, & wood surface library
 * inspired by Tiny Glade's hand-crafted painterly procedural materials.
 * Strictly zero uniform Voronoi crater pockmarks!
 */
const GLSL_PROCEDURAL_SURFACE = /* glsl */ `
  float tgHash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float tgNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(tgHash(i + vec3(0,0,0)), tgHash(i + vec3(1,0,0)), f.x),
          mix(tgHash(i + vec3(0,1,0)), tgHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(tgHash(i + vec3(0,0,1)), tgHash(i + vec3(1,0,1)), f.x),
          mix(tgHash(i + vec3(0,1,1)), tgHash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float tgFbm(vec3 p) {
    float s = 0.0;
    s += 0.5000 * tgNoise(p);
    s += 0.2500 * tgNoise(p * 2.07 + 3.13);
    s += 0.1250 * tgNoise(p * 4.21 + 7.41);
    s += 0.0625 * tgNoise(p * 8.53 + 13.7);
    return s / 0.9375;
  }

  float tgHash2(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float tgNoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(tgHash2(i), tgHash2(i + vec2(1.0, 0.0)), f.x),
      mix(tgHash2(i + vec2(0.0, 1.0)), tgHash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float tgFbm2(vec2 p) {
    return tgNoise2(p) * 0.58 + tgNoise2(p * 2.17 + 4.3) * 0.28 + tgNoise2(p * 4.61 + 9.7) * 0.14;
  }
`;

function ensureTgDetailAttribute(geo: THREE.BufferGeometry): void {
  const existing =
    geo.getAttribute("aTgDetail") ||
    geo.getAttribute("_tg_detail") ||
    geo.getAttribute("_TG_DETAIL") ||
    geo.getAttribute("tg_detail");
  if (existing) {
    if (!geo.getAttribute("aTgDetail")) {
      geo.setAttribute("aTgDetail", existing);
    }
    return;
  }
  const pos = geo.getAttribute("position");
  const count = pos ? pos.count : 0;
  const fallback = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    fallback[i * 3 + 0] = 0.5;
    fallback[i * 3 + 1] = 0.5;
    fallback[i * 3 + 2] = 0.0;
  }
  geo.setAttribute("aTgDetail", new THREE.BufferAttribute(fallback, 3));
}

export async function loadAndEnhanceRomanVilla(scene: THREE.Scene): Promise<LoadedVilla> {
  const loader = new GLTFLoader();
  const [gltf, anchorsResp] = await Promise.all([
    loader.loadAsync(`/models/roman_villa.glb?v=${Date.now()}`),
    fetch(`/models/villa_anchors.json?v=${Date.now()}`),
  ]);
  if (!anchorsResp.ok) {
    throw new Error(`Failed to load villa_anchors.json: ${anchorsResp.status}`);
  }
  const anchors: VillaAnchors = await anchorsResp.json();

  const root = gltf.scene;
  root.name = "BlenderRomanVillaGLB";

  const timeUniform = { value: 0.0 };
  const windUniform = { value: 1.0 };
  const uTimeOfDay = { value: 0.76 };
  const uSkyTop = { value: new THREE.Color("#5b599c") };
  const uSkyHorizon = { value: new THREE.Color("#f0959e") };
  const uSunColor = { value: new THREE.Color("#ff9d52") };
  const uSunDir = { value: new THREE.Vector3(-0.62, 0.31, -0.72).normalize() };
  const uSunIntensity = { value: 3.0 };

  const lanternMats: THREE.MeshStandardMaterial[] = [];

  // ============================================================================
  // 1. STYLIZED TINY GLADE WATER SHADER (Calm Gouache Surface + Meniscus Rim!)
  //    Zero continuous pulsing bullseye rings!
  // ============================================================================
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: timeUniform,
      uSkyTop,
      uSkyHorizon,
      uSunColor,
      uSunIntensity,
      uWellXZ: { value: new THREE.Vector2(anchors.wellCenter[0], anchors.wellCenter[2]) },
      uTroughXZ: { value: new THREE.Vector2(anchors.troughCenter[0], anchors.troughCenter[2]) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aTgDetail;
      varying vec3 vWorldPos;
      varying float vEdgeProx;
      varying float vBasinId;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vBasinId = floor(aTgDetail.y + 0.001);
        vEdgeProx = fract(aTgDetail.y);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec2 uWellXZ;
      uniform vec2 uTroughXZ;
      varying vec3 vWorldPos;
      varying float vEdgeProx;
      varying float vBasinId;
      ${GLSL_PROCEDURAL_SURFACE}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.4);

        // Day-to-night exposure adaptation matching scene lighting
        float dayBright = clamp(uSunIntensity / 3.1, 0.24, 1.08);

        // Serene painterly Tiny Glade cerulean-jade water body
        vec3 deepTeal = vec3(0.11, 0.26, 0.31) * dayBright;
        vec3 shallowJade = vec3(0.20, 0.43, 0.47) * dayBright;
        vec3 col = mix(deepTeal, shallowJade, smoothstep(0.15, 0.88, vEdgeProx));

        // Soft stylized sky reflection gradient across basin
        vec3 skyTint = mix(uSkyTop, uSkyHorizon, 0.56) * 0.72;
        col = mix(col, skyTint, clamp(0.22 + fresnel * 0.36, 0.18, 0.58));

        // Slow, dreamy hand-painted gouache highlight brushstrokes (NO continuous wave rings!)
        vec2 driftA = vWorldPos.xz * vec2(5.4, 8.2) + vec2(uTime * 0.055, -uTime * 0.038);
        vec2 driftB = vWorldPos.xz * vec2(7.8, 4.6) + vec2(-uTime * 0.042, uTime * 0.050);
        float stroke = tgFbm2(driftA) * 0.55 + tgFbm2(driftB) * 0.45;
        float shimmerBand = smoothstep(0.66, 0.80, stroke) * (1.0 - smoothstep(0.84, 0.98, vEdgeProx));
        vec3 highlightCol = mix(uSkyHorizon, uSunColor, 0.30) * (0.55 + 0.35 * dayBright);
        col = mix(col, highlightCol, shimmerBand * 0.28);

        // Rare, gentle single droplet ring in Well once every ~12 seconds (calm 85% of the time!)
        if (vBasinId < 0.5) {
          float cycle = fract(uTime / 12.5);
          if (cycle < 0.18) {
            float life = cycle / 0.18;
            float distDrop = length(vWorldPos.xz - (uWellXZ + vec2(0.05, -0.04)));
            float radiusNow = life * 0.36;
            float singleRing = exp(-pow((distDrop - radiusNow) * 34.0, 2.0)) * (1.0 - life) * smoothstep(0.0, 0.08, life);
            col += highlightCol * singleRing * 0.26;
          }
        }

        // Wet stone shadow tuck + signature Tiny Glade crisp pale-aqua shoreline meniscus border!
        float rimWobble = (tgFbm2(vWorldPos.xz * 9.5 + uTime * 0.08) - 0.5) * 0.065;
        float eDist = vEdgeProx + rimWobble;
        float wetTuck = smoothstep(0.72, 0.90, eDist) * (1.0 - smoothstep(0.90, 0.97, eDist));
        col *= (1.0 - wetTuck * 0.16);

        float meniscus = smoothstep(0.885, 0.955, eDist);
        vec3 foamTint = mix(vec3(0.76, 0.89, 0.88), uSkyHorizon, 0.28) * (0.42 + 0.58 * dayBright);
        col = mix(col, foamTint, meniscus * 0.68);

        gl_FragColor = vec4(col, 0.95);
      }
    `,
  });

  // ============================================================================
  // 2. TAMED TINY GLADE LEADED CASEMENT WINDOW SHADER
  //    Dark muted slate-plum glass by Day & Sunset; soft cozy honey-ochre ONLY at Dusk!
  // ============================================================================
  const windowGlassMat = new THREE.ShaderMaterial({
    uniforms: {
      uTimeOfDay,
      uSkyTop,
      uSkyHorizon,
      uSunColor,
      uTime: timeUniform,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aTgDetail;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying vec3 vLocalPos;
      varying float vLitRoomFlag;
      varying float vPaneHash;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vLocalPos = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vPaneHash = aTgDetail.x;
        vLitRoomFlag = step(0.5, floor(aTgDetail.y + 0.001));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTimeOfDay;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying vec3 vLocalPos;
      varying float vLitRoomFlag;
      varying float vPaneHash;
      ${GLSL_PROCEDURAL_SURFACE}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vNormalW);
        float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);

        // Subtle diamond-leaded casement quarantine lines (cames) across the wavy antique glass!
        float uCoord = vWorldPos.x + vWorldPos.z;
        float vCoord = vWorldPos.y;
        float d1 = abs(fract((uCoord + vCoord) * 4.4) - 0.5);
        float d2 = abs(fract((uCoord - vCoord) * 4.4) - 0.5);
        float leadCame = 1.0 - smoothstep(0.018, 0.042, min(d1, d2));

        // Hand-blown antique glass ripple for soft sky reflection
        float glassWave = tgNoise2(vec2(uCoord * 6.5 + vPaneHash * 11.0, vCoord * 6.5));
        vec3 darkSlateGlass = mix(vec3(0.075, 0.068, 0.105), vec3(0.125, 0.115, 0.165), glassWave);
        vec3 skySheen = mix(uSkyTop, uSkyHorizon, 0.62) * (0.14 + 0.24 * fresnel) * (0.75 + 0.5 * glassWave);
        vec3 dayPane = darkSlateGlass + skySheen * 0.42;

        // Strictly ZERO yellow glow during Morning, Midday, & Sunset (uTimeOfDay <= 0.80)!
        // At Dusk/Night (> 0.80), lit rooms warm gently to cozy muted honey-amber (strictly non-blooming!)
        float duskOn = smoothstep(0.80, 0.90, uTimeOfDay) * vLitRoomFlag;
        float hearthBreath = 0.96 + 0.04 * sin(uTime * 2.1 + vPaneHash * 19.0);
        vec3 warmCandle = mix(vec3(0.46, 0.24, 0.10), vec3(0.76, 0.47, 0.21), 0.45 + 0.55 * glassWave) * hearthBreath;

        vec3 col = mix(dayPane, warmCandle, duskOn * 0.86);
        // Darken along diamond lead cames so window texture always stays crisp & readable!
        col = mix(col, vec3(0.055, 0.048, 0.062), leadCame * 0.58);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const enhancedMaterials = new Set<string>();

  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;

    ensureTgDetailAttribute(child.geometry);

    const isWindow =
      child.name.includes("WindowGlow") ||
      child.name.includes("Facade_Glow") ||
      (child.material instanceof THREE.Material && child.material.name.includes("Window"));
    const isLanternCore = child.name.includes("Lantern_Cores");
    const isWater = child.name.includes("Puteal_Well_Water");
    const isCloth = child.name.includes("WashingLine_Cloths");

    child.castShadow = !isWindow && !isLanternCore && !isWater;
    child.receiveShadow = !isWindow && !isLanternCore;

    if (isWater) {
      child.material = waterMat;
      return;
    }

    if (isWindow) {
      child.material = windowGlassMat;
      return;
    }

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((m) => {
      if (!(m instanceof THREE.MeshStandardMaterial)) return;

      if (m.name.includes("Lantern_Glow")) {
        m.color = new THREE.Color("#e8b980");
        m.emissive = new THREE.Color("#ee953c");
        m.emissiveIntensity = 0.35;
        m.roughness = 0.55;
        if (!lanternMats.includes(m)) lanternMats.push(m);
        return;
      }

      const key = `${m.uuid}_${isCloth ? "cloth" : "std"}`;
      if (enhancedMaterials.has(key)) return;
      enhancedMaterials.add(key);

      m.roughness = Math.max(m.roughness, 0.87);
      m.envMapIntensity = 0.58;

      // Material class:
      // 1 = Smooth Intonaco Plaster / Pompeian Socle
      // 2 = Multi-Rock Masonry, Quoins, Voussoirs, Outcrops, Voronoi Cobbles, Roman Brick
      // 3 = Gradated Terracotta Roof Tiles, Imbrices, Antefixae, Dolia, Amphorae
      // 4 = Aged Cedar/Oak Timber, Shutters, Woody Vines, Hemp Ropes
      let matType = 0;
      if (m.name.includes("Plaster") || m.name.includes("Socle")) matType = 1;
      else if (m.name.includes("Stone") || m.name.includes("Rock") || m.name.includes("Brick") || m.name.includes("Mortar")) matType = 2;
      else if (m.name.includes("Roof") || m.name.includes("Terra") || m.name.includes("Pot")) matType = 3;
      else if (
        m.name.includes("Timber") ||
        m.name.includes("Shutter") ||
        m.name.includes("Vine") ||
        m.name.includes("Rope")
      ) {
        matType = 4;
      }

      const isMortarMat = m.name.includes("Mortar") ? 1 : 0;

      m.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = timeUniform;
        shader.uniforms.uWind = windUniform;
        shader.uniforms.uMatType = { value: matType };
        shader.uniforms.uIsMortar = { value: isMortarMat };

        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            /* glsl */ `
            #include <common>
            attribute vec3 aTgDetail;
            varying vec3 vTgWorldPos;
            varying vec3 vTgWorldNormal;
            varying vec3 vTgDetail;
            uniform float uTime;
            uniform float uWind;
            `
          )
          .replace(
            "#include <begin_vertex>",
            isCloth
              ? /* glsl */ `
                #include <begin_vertex>
                float sway = sin(uTime * 2.1 + position.x * 3.4) * 0.036 * uWind * clamp(2.42 - position.y, 0.0, 0.7);
                transformed.z += sway;
              `
              : "#include <begin_vertex>"
          )
          .replace(
            "#include <worldpos_vertex>",
            /* glsl */ `
            #include <worldpos_vertex>
            vTgDetail = aTgDetail;
            vTgWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
            vTgWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
            `
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            /* glsl */ `
            #include <common>
            varying vec3 vTgWorldPos;
            varying vec3 vTgWorldNormal;
            varying vec3 vTgDetail;
            uniform int uMatType;
            uniform int uIsMortar;
            ${GLSL_PROCEDURAL_SURFACE}
            `
          )
          .replace(
            "#include <color_fragment>",
            /* glsl */ `
            #include <color_fragment>
            float tgSurfaceHeight = 0.0;
            float tgBumpScale = 0.0;
            float tgRoughDelta = 0.0;

            float pieceHash = vTgDetail.x;
            int subType = int(floor(vTgDetail.y + 0.0005));
            float gradT = fract(vTgDetail.y);
            float edgeMask = clamp(vTgDetail.z, 0.0, 1.0);

            // Per-piece decorrelated sample coordinates so adjacent blocks/tiles NEVER share continuous patterns!
            vec3 pieceOff = vec3(
              pieceHash * 31.73,
              fract(pieceHash * 7.19) * 19.41,
              fract(pieceHash * 13.37) * 43.17
            );
            vec3 pPiece = vTgWorldPos + pieceOff;

            float fMacro = tgFbm(vTgWorldPos * 0.95);
            float fMeso = tgFbm(pPiece * 5.2);
            float fFine = tgNoise(pPiece * 38.0);
            float fUltra = tgNoise(pPiece * 115.0);
            float fSand = tgNoise(pPiece * 185.0);

            if (uMatType == 1) {
              // ================================================================
              // 1. VELVETY MATTE ROMAN INTONACO LIMEWASH PLASTER & POMPEIAN SOCLE
              //    Silky-smooth wall finish (zero cottage-cheese bumps!)
              // ================================================================
              float washA = tgFbm(vTgWorldPos * vec3(1.15, 1.65, 1.15));
              float washB = tgFbm(vTgWorldPos * vec3(3.6, 5.2, 3.6) + 4.1);
              float limeCloud = (washA - 0.5) * 0.10 + (washB - 0.5) * 0.055 + (fUltra - 0.5) * 0.025;
              diffuseColor.rgb *= (1.0 + limeCloud);

              // Subtle warm ochre patina tucked right beneath roof eaves (gradT > 0.76)
              float eavesWarm = smoothstep(0.74, 0.98, gradT);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.86, 0.79), eavesWarm * 0.35);

              // Damp mossy foundation blend at ground contact
              float damp = 1.0 - smoothstep(0.02, 0.54, vTgWorldPos.y + (fMacro - 0.5) * 0.26);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.74, 0.77, 0.60), damp * 0.42);

              tgSurfaceHeight = washB * 0.5 + fUltra * 0.5;
              tgBumpScale = 0.0035;
              tgRoughDelta = (washB - 0.5) * 0.04;

            } else if (uMatType == 2) {
              // ================================================================
              // 2. MULTI-SPECIES CHISELED STONE, COBBLES, QUOINS, & ROMAN LATERES
              //    6 distinct rock/brick micro-structures + crisp bevel wear!
              // ================================================================
              if (uIsMortar == 1) {
                // Sandy recessed Roman pozzolana lime mortar
                float mGrit = (fFine - 0.5) * 0.14 + (fUltra - 0.5) * 0.12 + (fSand - 0.5) * 0.08;
                diffuseColor.rgb *= (0.94 + mGrit);
                tgSurfaceHeight = fUltra * 0.6 + fSand * 0.4;
                tgBumpScale = 0.009;
              } else {
                // Per-block individual quarry brightness & warmth variation
                float h2 = fract(pieceHash * 17.31);
                float h3 = fract(pieceHash * 43.91);
                vec3 blockTint = vec3(
                  1.0 + (pieceHash - 0.5) * 0.11,
                  1.0 + (pieceHash - 0.5) * 0.09 + (h2 - 0.5) * 0.04,
                  1.0 + (pieceHash - 0.5) * 0.07 - (h2 - 0.5) * 0.05
                );
                diffuseColor.rgb *= blockTint;

                float microGrain = (fMeso - 0.5) * 0.11 + (fFine - 0.5) * 0.065 + (fUltra - 0.5) * 0.055 + (fSand - 0.5) * 0.04;
                diffuseColor.rgb *= (1.0 + microGrain);

                float relief = fMeso * 0.35 + fUltra * 0.40 + fSand * 0.25;

                if (subType == 0) {
                  // Honey Oolitic Limestone: delicate diagonal hairline calcite vein
                  float veinArg = dot(pPiece, normalize(vec3(0.75, 0.45, 0.48))) * 9.5 + fMeso * 3.8;
                  float calciteVein = pow(clamp(1.0 - abs(sin(veinArg)), 0.0, 1.0), 22.0);
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.89, 0.79), calciteVein * 0.28);
                  relief += calciteVein * 0.18;
                } else if (subType == 1) {
                  // Dove-Grey Apennine River Stone: silky water-worn clouding + tiny dark mica pinpoints
                  float mica = smoothstep(0.79, 0.93, fSand);
                  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.68, mica * 0.32);
                  float silkenBand = sin(pPiece.x * 6.0 + pPiece.z * 5.0 + fMeso * 3.2) * 0.5 + 0.5;
                  diffuseColor.rgb *= (0.95 + 0.10 * silkenBand);
                } else if (subType == 2) {
                  // Campanian Rose-Ochre Volcanic Tufa: stretched directional mineral clasts
                  float clast = tgFbm(pPiece * vec3(7.5, 16.0, 7.5));
                  float warmClast = smoothstep(0.62, 0.84, clast);
                  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.10, 0.98, 0.86), warmClast * 0.28);
                  float darkFleck = smoothstep(0.76, 0.90, tgNoise(pPiece * vec3(48.0, 72.0, 48.0)));
                  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.74, darkFleck * 0.26);
                  relief += clast * 0.25;
                } else if (subType == 3) {
                  // Ivory Tiburtine Travertine: fine horizontal sedimentary bedding laminae!
                  float strata = sin(vTgWorldPos.y * 54.0 + pieceHash * 12.0 + fMeso * 3.6) * 0.5 + 0.5;
                  float thinSeam = smoothstep(0.78, 0.96, strata);
                  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.85, 0.81, 0.74), thinSeam * 0.24);
                  relief -= thinSeam * 0.22;
                } else if (subType == 4) {
                  // Weathered Olive-Umber Fieldstone: earthy mottling + crustose saxicolous lichen
                  float lichenPatch = smoothstep(0.68, 0.86, tgFbm(pPiece * 9.5 + 2.7)) * step(0.35, h3);
                  vec3 lichenCol = mix(vec3(0.62, 0.66, 0.46), vec3(0.74, 0.68, 0.36), h2);
                  diffuseColor.rgb = mix(diffuseColor.rgb, lichenCol, lichenPatch * 0.34);
                } else {
                  // SubType 5: Roman Fired Brick (Lateres) — toasted clay core + lime mortar dust!
                  float kilnCore = (1.0 - edgeMask) * smoothstep(0.35, 0.78, fMeso);
                  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.68, 0.64), kilnCore * 0.32);
                  float grog = smoothstep(0.74, 0.92, fSand);
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.72, 0.56), grog * 0.22);
                }

                // Signature Tiny Glade hand-chiseled pale bevel edge-wear + subtle mortar joint tuck!
                float bevelWear = pow(edgeMask, 1.65) * (0.48 + 0.52 * fMeso) * (1.0 - smoothstep(0.93, 1.0, edgeMask));
                vec3 dustRim = mix(diffuseColor.rgb * 1.18, vec3(0.92, 0.86, 0.74), 0.32);
                diffuseColor.rgb = mix(diffuseColor.rgb, dustRim, bevelWear * 0.52);

                float jointCrevice = smoothstep(0.91, 1.0, edgeMask);
                diffuseColor.rgb *= (1.0 - jointCrevice * 0.14);

                // Cozy Tiny Glade velvety moss at damp wall bases & shaded upward rock shelves
                float notFlatCobble = smoothstep(0.065, 0.14, vTgWorldPos.y);
                float baseMoss = (1.0 - smoothstep(0.04, 0.48, vTgWorldPos.y + (fMacro - 0.42) * 0.32)) * smoothstep(0.44, 0.76, fMeso) * notFlatCobble;
                float shelfMoss = smoothstep(0.65, 0.95, vTgWorldNormal.y) * smoothstep(0.58, 0.84, fMacro * 0.5 + fMeso * 0.5) * notFlatCobble * 0.42;
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.45, 0.21), clamp(baseMoss + shelfMoss, 0.0, 0.52));

                tgSurfaceHeight = relief;
                tgBumpScale = 0.0085;
                tgRoughDelta = (fFine - 0.5) * 0.05 - bevelWear * 0.04;
              }

            } else if (uMatType == 3) {
              // ================================================================
              // 3. GRADATED KILN-BAKED ROMAN TERRACOTTA TILES, CONICAL TURRIS & DOLIA
              //    Macro eaves-to-ridge gradation + per-tile kiln shift + lip wear!
              // ================================================================
              float h2 = fract(pieceHash * 19.37);
              float h3 = fract(pieceHash * 53.11);

              // Per-tile kiln temperature shift (apricot-ochre vs cinnabar-russet vs toasted sienna)
              vec3 kilnShift = mix(
                vec3(0.86, 0.76, 0.70),
                vec3(1.13, 1.06, 0.94),
                pieceHash
              );
              kilnShift = mix(kilnShift, vec3(1.08, 0.92, 0.76), (h2 - 0.5) * 0.45);
              diffuseColor.rgb *= kilnShift;

              // Macro roof slope gradation (gradT: 0 = damp mossy eaves -> 1 = sun-bleached ochre ridge!)
              float eavesDark = 1.0 - smoothstep(0.0, 0.34, gradT + (fMacro - 0.5) * 0.16);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.74, 0.67, 0.62), eavesDark * 0.48);

              float ridgeSun = smoothstep(0.52, 0.98, gradT + (fMacro - 0.5) * 0.14);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.87, 0.57, 0.38), ridgeSun * 0.30);

              // Fine sandy clay grog & subtle iron-oxide mineral flecks (high-freq noise, zero Voronoi craters!)
              float clayCloud = (fMeso - 0.5) * 0.13 + (fFine - 0.5) * 0.07 + (fUltra - 0.5) * 0.055 + (fSand - 0.5) * 0.045;
              diffuseColor.rgb *= (1.0 + clayCloud);

              float ironPin = smoothstep(0.82, 0.95, fSand);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.13, 0.09), ironPin * 0.30);

              // Worn pale buff-terracotta clay edge highlight on tile overlaps!
              float lipWear = pow(edgeMask, 1.75) * (0.45 + 0.55 * fMeso);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.70, 0.53), lipWear * 0.34);

              // Delicate crustose golden/sage roof lichen rosettes + damp eaves moss
              float lichenMask = smoothstep(0.78, 0.91, tgFbm(pPiece * 11.0 + 5.3)) * step(0.45, h3);
              vec3 roofLichen = mix(vec3(0.66, 0.63, 0.34), vec3(0.76, 0.62, 0.30), h2);
              diffuseColor.rgb = mix(diffuseColor.rgb, roofLichen, lichenMask * 0.28);

              float eavesMoss = eavesDark * smoothstep(0.58, 0.84, fMeso) * 0.32;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.44, 0.21), eavesMoss);

              tgSurfaceHeight = fMeso * 0.35 + fUltra * 0.40 + fSand * 0.25;
              tgBumpScale = 0.0075;
              tgRoughDelta = (fFine - 0.5) * 0.06;

            } else if (uMatType == 4) {
              // ================================================================
              // 4. AGED CEDAR & CHESTNUT TIMBER, SHUTTERS, & WOODY VINES
              // ================================================================
              vec3 woodCoord = pPiece * vec3(13.0, 2.4, 13.0);
              float grain = sin((pPiece.x + pPiece.z + tgFbm(woodCoord * 0.45) * 0.32) * 36.0) * 0.5 + 0.5;
              float fineFiber = tgNoise(pPiece * vec3(42.0, 6.5, 42.0));
              diffuseColor.rgb *= (0.91 + 0.16 * grain + (fineFiber - 0.5) * 0.07 + (pieceHash - 0.5) * 0.08);

              float timberEdge = pow(edgeMask, 1.8) * 0.22;
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.12, 1.02), timberEdge);

              tgSurfaceHeight = grain * 0.60 + fineFiber * 0.40;
              tgBumpScale = 0.014;
              tgRoughDelta = (1.0 - grain) * 0.05;
            } else {
              diffuseColor.rgb *= (1.0 + (fMeso - 0.5) * 0.07);
            }
            `
          )
          .replace(
            "#include <roughnessmap_fragment>",
            /* glsl */ `
            #include <roughnessmap_fragment>
            roughnessFactor = clamp(roughnessFactor + tgRoughDelta, 0.52, 0.98);
            `
          )
          .replace(
            "#include <normal_fragment_maps>",
            /* glsl */ `
            #include <normal_fragment_maps>
            if (tgBumpScale > 0.0005) {
              vec2 dST = vec2(dFdx(tgSurfaceHeight), dFdy(tgSurfaceHeight));
              vec3 sigX = dFdx(vViewPosition);
              vec3 sigY = dFdy(vViewPosition);
              vec3 r1 = cross(sigY, normal);
              vec3 r2 = cross(normal, sigX);
              float det = dot(sigX, r1);
              if (abs(det) > 1e-7) {
                vec3 surfGrad = sign(det) * (dST.x * r1 + dST.y * r2);
                normal = normalize(abs(det) * normal - tgBumpScale * surfGrad);
              }
            }
            `
          );
      };
      m.needsUpdate = true;
    });
  });

  scene.add(root);

  function update(elapsed: number, windStrength: number, atmo: AtmosphereState) {
    timeUniform.value = elapsed;
    windUniform.value = windStrength;
    uTimeOfDay.value = atmo.timeOfDay;
    uSkyTop.value.copy(atmo.skyTopColor);
    uSkyHorizon.value.copy(atmo.skyHorizonColor);
    uSunColor.value.copy(atmo.sunColor);
    uSunDir.value.copy(atmo.sunDirection);
    uSunIntensity.value = atmo.sunIntensity;

    for (const lm of lanternMats) {
      // Soft cozy oil-wick glow — completely unlit in day, gentle amber at sunset/dusk, never blowing out!
      lm.emissiveIntensity = 0.06 + atmo.lanternFactor * 1.15;
    }
  }

  return { root, anchors, update };
}
