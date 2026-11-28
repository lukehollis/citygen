import * as THREE from "three";
import { mulberry32, sampleGladeField } from "./noise";
import type { AtmosphereState } from "./skyAndLighting";
import type { VillaAnchors } from "./villaEnhancer";

export interface VolumetricLightSystem {
  group: THREE.Group;
  update: (
    elapsed: number,
    atmo: AtmosphereState,
    sunbeamsIntensity: number
  ) => void;
  dispose: () => void;
}

interface ShaftApertureSpec {
  aperture: [number, number, number];
  apertureVec: THREE.Vector3;
  groundY: number;
  radiusScale: number;
  maxDrop: number;
  weight: number;
  phase: number;
  rollQuat: THREE.Quaternion;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

function isInsideEnclosedBuilding(x: number, y: number, z: number): boolean {
  // Domus main farmhouse interior
  if (x >= -4.78 && x <= 1.98 && z >= -0.52 && z <= 4.32 && y <= 5.6) {
    return true;
  }
  // Turris cylindrical dovecote tower interior
  if (Math.hypot(x - -5.05, z - 1.65) <= 2.48 && y <= 6.8) {
    return true;
  }
  // Cella Vinaria enclosed wing
  if (x >= 1.85 && x <= 5.08 && z >= -2.05 && z <= 3.42 && y <= 4.6) {
    return true;
  }
  // Porta stone piers (keep motes in the open archway between piers)
  if (
    (Math.abs(x - -1.83) <= 0.42 || Math.abs(x - 0.73) <= 0.42) &&
    Math.abs(z - -5.18) <= 0.42 &&
    y <= 2.9
  ) {
    return true;
  }
  return false;
}

/**
 * Evaluates Tiny Glade's continuous time-of-day sunbeam radiance & tint profile:
 * - Morning (~0.31): warm golden-peach ~0.94x
 * - Midday  (~0.52): gentle sunlit cream ~0.38x
 * - Sunset  (~0.76): rich apricot-gold peak 1.00x
 * - Dusk    (~0.91): cool silver-blue moonbeams 0.28x
 */
function evaluateBeamProfile(
  atmo: AtmosphereState,
  outShaftColor: THREE.Color,
  outMoteColor: THREE.Color
): { shaftFactor: number; moteFactor: number } {
  const tod = atmo.timeOfDay;

  const cMorning = new THREE.Color("#ffd89e");
  const cMidday = new THREE.Color("#fff2d4");
  const cSunset = new THREE.Color("#ffb86c");
  const cDuskMoon = new THREE.Color("#86aaf5");
  const cPollenWarm = new THREE.Color("#ffe8b8");

  let shaftFactor = 1.0;

  if (tod < 0.5) {
    // 0.22..0.33 = Morning peak (0.94x) -> smoothly eases to 0.38x at Midday (0.50)
    const tNoon = THREE.MathUtils.smoothstep(tod, 0.32, 0.50);
    shaftFactor = THREE.MathUtils.lerp(0.94, 0.38, tNoon);
    outShaftColor.copy(cMorning).lerp(cMidday, tNoon).lerp(atmo.sunColor, 0.34);
  } else if (tod <= 0.81) {
    // 0.50..0.76 = Midday (0.38x) -> Hero Golden Sunset peak (1.00x)
    const tSunset = THREE.MathUtils.smoothstep(tod, 0.53, 0.74);
    shaftFactor = THREE.MathUtils.lerp(0.38, 1.0, tSunset);
    outShaftColor.copy(cMidday).lerp(cSunset, tSunset).lerp(atmo.sunColor, 0.38);
  } else {
    // 0.81..0.91+ = Sunset (1.00x) -> Cool silver-blue Dusk moonbeams (0.28x)
    const tDusk = THREE.MathUtils.smoothstep(tod, 0.81, 0.89);
    shaftFactor = THREE.MathUtils.lerp(1.0, 0.28, tDusk);
    outShaftColor
      .copy(cSunset)
      .lerp(cDuskMoon, tDusk)
      .lerp(atmo.sunColor, 0.30 * (1.0 - tDusk * 0.5));
  }

  // Golden woodland pollen motes fade smoothly out at night (timeOfDay > 0.86)
  const nightFade = 1.0 - THREE.MathUtils.smoothstep(tod, 0.80, 0.87);
  const middayTame =
    tod >= 0.36 && tod <= 0.68
      ? THREE.MathUtils.lerp(
          1.0,
          0.62,
          1.0 - Math.abs(tod - 0.52) / 0.16
        )
      : 1.0;
  const moteFactor = nightFade * middayTame;
  outMoteColor.copy(cPollenWarm).lerp(atmo.sunColor, 0.28);

  return { shaftFactor, moteFactor };
}

export function createVolumetricLight(
  scene: THREE.Scene,
  anchors: VillaAnchors
): VolumetricLightSystem {
  const group = new THREE.Group();
  group.name = "TinyGladeVolumetricLight";

  const rng = mulberry32(20260714);

  const [portaX, portaY, portaZ] = anchors.portaCenter;
  const [wellX, wellY, wellZ] = anchors.wellCenter;
  const [villaX, , villaZ] = anchors.villaFootprintCenter;
  const pergMin = anchors.pergolaBox.min;
  const pergMax = anchors.pergolaBox.max;
  const pergMidX = (pergMin[0] + pergMax[0]) * 0.5;
  const pergMidZ = (pergMin[2] + pergMax[2]) * 0.5;
  const pergTopY = pergMax[1];

  // ============================================================================
  // 1. 14 SCULPTED FEATHERED CREPUSCULAR SUNBEAM CURTAINS (Open-Ended Cylinders)
  //    Anchored at architectural & hero tree-crown apertures across the glade.
  // ============================================================================
  const rawShafts: {
    aperture: [number, number, number];
    radiusScale: number;
    maxDrop: number;
    weight: number;
  }[] = [
    // 1. Porta archway aperture onto Voronoi cobblestones
    {
      aperture: [portaX, portaY + 2.38, portaZ],
      radiusScale: 0.64,
      maxDrop: 3.55,
      weight: 1.08,
    },
    // 2. Puteal limestone well & Labrum trough sunlit courtyard shaft
    {
      aperture: [wellX - 0.25, wellY + 3.25, wellZ - 0.15],
      radiusScale: 0.82,
      maxDrop: 4.85,
      weight: 0.96,
    },
    // 3. Trichila grapevine pergola west trellis gap
    {
      aperture: [pergMidX - 0.32, pergTopY + 0.38, pergMidZ - 0.22],
      radiusScale: 0.62,
      maxDrop: 4.05,
      weight: 0.94,
    },
    // 4. Trichila grapevine pergola east beam & vine aperture
    {
      aperture: [pergMax[0] + 0.18, pergTopY + 0.68, pergMin[2] + 0.28],
      radiusScale: 0.68,
      maxDrop: 4.45,
      weight: 0.88,
    },
    // 5. Domus-Turris eaves & curved masonry stair saddle gap
    {
      aperture: [villaX - 3.95, 4.75, villaZ + 0.35],
      radiusScale: 0.88,
      maxDrop: 6.25,
      weight: 1.02,
    },
    // 6. Turris dovecote bell-flared conical roof & west cypresses gap
    {
      aperture: [-6.45, 5.55, 0.35],
      radiusScale: 0.96,
      maxDrop: 7.25,
      weight: 0.95,
    },
    // 7. Tuscan Porticus & Cella Vinaria dolia courtyard aperture
    {
      aperture: [villaX + 1.75, 4.15, villaZ - 0.75],
      radiusScale: 0.84,
      maxDrop: 5.45,
      weight: 0.92,
    },
    // 8. Hero Canopy Gap 1: West golden oak & cypress crown gap
    {
      aperture: [-8.65, 5.35, -1.85],
      radiusScale: 1.16,
      maxDrop: 7.6,
      weight: 1.04,
    },
    // 9. Hero Canopy Gap 2: Foreground-west meadow oak & Maceria wall
    {
      aperture: [-6.75, 5.05, -6.35],
      radiusScale: 1.12,
      maxDrop: 7.2,
      weight: 0.98,
    },
    // 10. Hero Canopy Gap 3: Winding cobblestone clearing before Porta
    {
      aperture: [portaX - 2.1, 4.8, portaZ - 3.15],
      radiusScale: 1.02,
      maxDrop: 6.6,
      weight: 0.94,
    },
    // 11. Hero Canopy Gap 4: Foreground-east blush oak & cypress meadow
    {
      aperture: [4.85, 5.05, -5.55],
      radiusScale: 1.1,
      maxDrop: 7.0,
      weight: 0.9,
    },
    // 12. Hero Canopy Gap 5: East cypresses & golden oak rim gap
    {
      aperture: [7.85, 5.4, 0.25],
      radiusScale: 1.12,
      maxDrop: 7.4,
      weight: 0.88,
    },
    // 13. Hero Canopy Gap 6: North-west oak & blush canopy backdrop behind Turris
    {
      aperture: [-6.8, 6.2, 6.4],
      radiusScale: 1.26,
      maxDrop: 8.4,
      weight: 0.84,
    },
    // 14. Hero Canopy Gap 7: North-east oak & umbrella pine backdrop behind Domus
    {
      aperture: [3.55, 6.4, 6.8],
      radiusScale: 1.28,
      maxDrop: 8.6,
      weight: 0.86,
    },
  ];

  const shaftSpecs: ShaftApertureSpec[] = rawShafts.map((s, idx) => {
    const [ax, ay, az] = s.aperture;
    const f = sampleGladeField(ax, az);
    const phase = idx * 1.91 + rng() * Math.PI * 2;
    const rollQuat = new THREE.Quaternion().setFromAxisAngle(
      UP_AXIS,
      rng() * Math.PI * 2
    );
    return {
      aperture: s.aperture,
      apertureVec: new THREE.Vector3(ax, ay, az),
      groundY: f.height,
      radiusScale: s.radiusScale,
      maxDrop: s.maxDrop,
      weight: s.weight,
      phase,
      rollQuat,
    };
  });

  const SHAFT_COUNT = shaftSpecs.length; // 14 open-ended tapered curtains
  const shaftGeo = new THREE.CylinderGeometry(0.34, 0.76, 1.0, 24, 1, true);

  const aShaftSeed = new Float32Array(SHAFT_COUNT * 2);
  for (let i = 0; i < SHAFT_COUNT; i++) {
    aShaftSeed[i * 2 + 0] = shaftSpecs[i].phase;
    aShaftSeed[i * 2 + 1] = shaftSpecs[i].weight;
  }
  shaftGeo.setAttribute(
    "aShaftSeed",
    new THREE.InstancedBufferAttribute(aShaftSeed, 2)
  );

  const uTime = { value: 0.0 };
  const uSunDir = { value: new THREE.Vector3(-0.62, 0.31, -0.72).normalize() };
  const uShaftColor = { value: new THREE.Color("#ffb86c") };
  const uShaftStrength = { value: 1.0 };

  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime,
      uSunDir,
      uShaftColor,
      uShaftStrength,
    },
    vertexShader: /* glsl */ `
      attribute vec2 aShaftSeed;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vAlong;
      varying float vAngle;
      varying float vPhase;
      varying float vWeight;

      void main() {
        vAlong = clamp(position.y + 0.5, 0.0, 1.0);
        vAngle = atan(position.z, position.x);
        vPhase = aShaftSeed.x;
        vWeight = aShaftSeed.y;

        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;

        // Adjugate (exact inverse-transpose up to scale) of instance transform
        // so non-uniform cylinder length scaling NEVER skews silhouette normals!
        mat3 im = mat3(modelMatrix) * mat3(instanceMatrix);
        vec3 adjNormal = mat3(
          cross(im[1], im[2]),
          cross(im[2], im[0]),
          cross(im[0], im[1])
        ) * normal;
        vNormalW = normalize(adjNormal);

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uShaftColor;
      uniform float uShaftStrength;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vAlong;
      varying float vAngle;
      varying float vPhase;
      varying float vWeight;

      void main() {
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(camDist, 1e-4);
        vec3 N = normalize(vNormalW);

        // 1. Grazing Edge Fresnel Pow: side silhouettes vanish smoothly to 0.0 (zero hard cone edges!)
        float edgeFresnel = pow(abs(dot(N, V)), 2.65);

        // 2. Longitudinal Top & Ground Feathering + Clear Foreground Camera Zone
        float topFade = 1.0 - smoothstep(0.60, 1.0, vAlong);
        float groundFade = smoothstep(0.0, 0.30, vAlong) * smoothstep(0.12, 0.95, vWorldPos.y);
        float nearCamFade = smoothstep(3.8, 8.6, camDist);
        float farDistFade = 1.0 - smoothstep(32.0, 52.0, camDist);

        // 3. Crisp Crepuscular Flute Ribbing around shaft azimuth so rays read as distinct sunbeams!
        float az = vAngle + vPhase;
        float fluteRaw = 0.5 + 0.5 * sin(az * 3.0 + uTime * 0.16) * cos(az * 5.0 - uTime * 0.12);
        float flute = 0.28 + 0.72 * pow(fluteRaw, 1.45);
        float wisp = 0.88 + 0.12 * sin(vAlong * 7.0 - uTime * 0.15 + vPhase * 1.7);

        // 4. Wide diorama-friendly forward scatter boost (luminous from all 3/4 camera angles!)
        float cosTheta = clamp(dot(-V, normalize(uSunDir)), 0.0, 1.0);
        float phaseBoost = 0.74 + 0.46 * pow(cosTheta, 1.75);

        // Distinct golden sunbeam ribbons without creating a uniform milky veil over shadows!
        float alpha =
          0.036 *
          vWeight *
          uShaftStrength *
          edgeFresnel *
          topFade *
          groundFade *
          nearCamFade *
          farDistFade *
          flute *
          wisp *
          phaseBoost;

        alpha = clamp(alpha, 0.0, 0.11);
        if (alpha < 0.0004) discard;

        gl_FragColor = vec4(uShaftColor, alpha);
      }
    `,
  });

  const shaftMesh = new THREE.InstancedMesh(shaftGeo, shaftMat, SHAFT_COUNT);
  shaftMesh.name = "TinyGladeSunbeamCurtains";
  shaftMesh.frustumCulled = false;
  shaftMesh.castShadow = false;
  shaftMesh.receiveShadow = false;
  shaftMesh.renderOrder = 4;
  group.add(shaftMesh);

  // ============================================================================
  // 2. DREAMY SUNLIT WOODLAND POLLEN & GOLDEN DUST MOTES (~156 Soft Bokeh Specks)
  //    Deterministic function of `elapsed` (`frozenElapsed`) -> 100% Freeze-safe!
  // ============================================================================
  const MOTE_COUNT = 156;
  const moteGeo = new THREE.PlaneGeometry(1.0, 1.0);

  const aMoteHome = new Float32Array(MOTE_COUNT * 3);
  const aMoteParams = new Float32Array(MOTE_COUNT * 4); // [size, speed, phase, riseSpan]

  let placedMotes = 0;
  for (let attempt = 0; attempt < MOTE_COUNT * 8 && placedMotes < MOTE_COUNT; attempt++) {
    const zoneRoll = rng();
    let mx = 0;
    let my = 1.0;
    let mz = 0;

    if (zoneRoll < 0.26) {
      // Zone A: Sunlit courtyard around Puteal well & Labrum trough
      mx = wellX + (rng() - 0.45) * 4.2;
      mz = wellZ + (rng() - 0.5) * 3.4;
      my = 0.48 + rng() * 2.15;
    } else if (zoneRoll < 0.48) {
      // Zone B: Porta stone archway & cobblestone approach
      mx = portaX + (rng() - 0.5) * 3.4;
      mz = portaZ - 0.8 + (rng() - 0.5) * 4.8;
      my = 0.42 + rng() * 2.1;
    } else if (zoneRoll < 0.7) {
      // Zone C: Dappled Trichila grapevine pergola & Turris exterior stairs
      mx = pergMidX - 0.4 + (rng() - 0.5) * 3.8;
      mz = pergMidZ + 0.3 + (rng() - 0.5) * 3.8;
      my = 0.52 + rng() * 2.35;
    } else {
      // Zone D: Sunlit wildflower meadow shafts framing the clearing
      const ang = rng() * Math.PI * 2;
      const rad = 4.2 + Math.pow(rng(), 0.72) * 8.4;
      mx = -0.8 + Math.cos(ang) * rad;
      mz = -3.8 + Math.sin(ang) * rad;
      const gf = sampleGladeField(mx, mz);
      my = gf.height + 0.42 + rng() * 2.65;
    }

    if (isInsideEnclosedBuilding(mx, my, mz)) continue;

    // Tiny golden-cream bokeh specks (3.4cm..8.2cm, occasional soft foreground pollen)
    const size = 0.034 + Math.pow(rng(), 1.35) * 0.048;
    // Lazy upward/sideways woodland drift strictly inside 0.06..0.14 m/s!
    const speed = 0.06 + rng() * 0.08;
    const phase = rng() * Math.PI * 2;
    const riseSpan = 1.25 + rng() * 0.95;

    aMoteHome[placedMotes * 3 + 0] = mx;
    aMoteHome[placedMotes * 3 + 1] = my;
    aMoteHome[placedMotes * 3 + 2] = mz;

    aMoteParams[placedMotes * 4 + 0] = size;
    aMoteParams[placedMotes * 4 + 1] = speed;
    aMoteParams[placedMotes * 4 + 2] = phase;
    aMoteParams[placedMotes * 4 + 3] = riseSpan;

    placedMotes++;
  }

  moteGeo.setAttribute(
    "aMoteHome",
    new THREE.InstancedBufferAttribute(aMoteHome, 3)
  );
  moteGeo.setAttribute(
    "aMoteParams",
    new THREE.InstancedBufferAttribute(aMoteParams, 4)
  );

  const uMoteColor = { value: new THREE.Color("#ffe8b8") };
  const uMoteStrength = { value: 1.0 };

  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime,
      uSunDir,
      uMoteColor,
      uMoteStrength,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMoteHome;
      attribute vec4 aMoteParams; // [size, speed, phase, riseSpan]

      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vLifeEnv;
      varying float vGlint;

      void main() {
        vUv = uv;

        float moteSize = aMoteParams.x;
        float speed = aMoteParams.y;
        float phase = aMoteParams.z;
        float riseSpan = aMoteParams.w;

        // Deterministic lazy upward rise (0.06..0.14 m/s) with seamless fade-in/fade-out wrap
        float life = fract((uTime * speed) / riseSpan + phase * 0.15915494);
        vLifeEnv = smoothstep(0.0, 0.22, life) * (1.0 - smoothstep(0.78, 1.0, life));

        // Dreamy low-frequency woodland thermal curl (16..24s period — NEVER jittery!)
        float freq = 0.26 + 0.14 * fract(phase * 1.73);
        float curlX =
          sin(uTime * freq + phase) * 0.24 +
          cos(uTime * freq * 0.61 + phase * 2.1) * 0.11;
        float curlZ =
          cos(uTime * freq * 0.83 + phase * 1.37) * 0.24 +
          sin(uTime * freq * 0.53 - phase) * 0.11;

        vec3 center = aMoteHome + vec3(curlX, (life - 0.35) * riseSpan, curlZ);

        // Gentle slow pollen shimmer as speck tumbles through sunlight
        vGlint = 0.64 + 0.36 * sin(uTime * (0.62 + 0.32 * fract(phase * 3.17)) + phase * 4.3);

        // Camera-aligned bokeh quad
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 worldPos = center + (camRight * position.x + camUp * position.y) * moteSize;
        vWorldPos = worldPos;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uMoteColor;
      uniform float uMoteStrength;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vLifeEnv;
      varying float vGlint;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;

        // Soft radial Gaussian-like bokeh disc
        float radialDisc = pow(1.0 - r2, 2.6);

        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(camDist, 1e-4);

        // Gentle sun-direction forward-scatter boost
        float sunScatter = 0.72 + 0.62 * pow(clamp(dot(-V, normalize(uSunDir)), 0.0, 1.0), 2.0);
        float distFade = smoothstep(0.85, 2.6, camDist) * (1.0 - smoothstep(18.5, 30.0, camDist));

        float alpha =
          0.42 *
          radialDisc *
          vLifeEnv *
          vGlint *
          sunScatter *
          distFade *
          uMoteStrength;

        alpha = clamp(alpha, 0.0, 0.52);
        if (alpha < 0.001) discard;

        gl_FragColor = vec4(uMoteColor, alpha);
      }
    `,
  });

  const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, placedMotes);
  moteMesh.name = "TinyGladeWoodlandDustMotes";
  moteMesh.frustumCulled = false;
  moteMesh.castShadow = false;
  moteMesh.receiveShadow = false;
  moteMesh.renderOrder = 5;

  const ident = new THREE.Matrix4();
  for (let i = 0; i < placedMotes; i++) {
    moteMesh.setMatrixAt(i, ident);
  }
  moteMesh.instanceMatrix.needsUpdate = true;
  group.add(moteMesh);

  scene.add(group);

  // Reusable scratch math objects for zero-GC per-frame updates
  const tmpSunDir = new THREE.Vector3();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpMat = new THREE.Matrix4();
  const tmpShaftCol = new THREE.Color();
  const tmpMoteCol = new THREE.Color();
  let lastSunDirKey = "";

  function update(
    elapsed: number,
    atmo: AtmosphereState,
    sunbeamsIntensity: number
  ) {
    if (sunbeamsIntensity <= 0.001) {
      group.visible = false;
      return;
    }
    group.visible = true;

    uTime.value = elapsed;
    tmpSunDir.copy(atmo.sunDirection).normalize();
    uSunDir.value.copy(tmpSunDir);

    const { shaftFactor, moteFactor } = evaluateBeamProfile(
      atmo,
      tmpShaftCol,
      tmpMoteCol
    );

    uShaftColor.value.copy(tmpShaftCol);
    uShaftStrength.value = shaftFactor * sunbeamsIntensity;

    uMoteColor.value.copy(tmpMoteCol);
    uMoteStrength.value = moteFactor * Math.min(sunbeamsIntensity, 1.65);
    moteMesh.visible = uMoteStrength.value > 0.002;

    // Pivot every sunbeam curtain strictly parallel to atmo.sunDirection
    const sunDirKey = `${tmpSunDir.x.toFixed(4)}_${tmpSunDir.y.toFixed(4)}_${tmpSunDir.z.toFixed(4)}`;
    if (sunDirKey !== lastSunDirKey) {
      lastSunDirKey = sunDirKey;
      const sinElev = Math.max(0.25, tmpSunDir.y);

      for (let i = 0; i < SHAFT_COUNT; i++) {
        const spec = shaftSpecs[i];
        const dropVertical = Math.min(
          spec.maxDrop,
          Math.max(1.8, spec.aperture[1] - spec.groundY + 0.12)
        );
        const belowLen = THREE.MathUtils.clamp(
          dropVertical / sinElev,
          3.8,
          14.6
        );
        // Aperture sits at vAlong = 0.74 (y_local = +0.24):
        // top 26% feathers softly inside canopy/arch; bottom 74% slants toward ground
        const totalLen = belowLen / 0.74;

        tmpPos.copy(spec.apertureVec).addScaledVector(tmpSunDir, -0.24 * totalLen);
        tmpQuat
          .setFromUnitVectors(UP_AXIS, tmpSunDir)
          .multiply(spec.rollQuat);
        tmpScale.set(spec.radiusScale, totalLen, spec.radiusScale);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        shaftMesh.setMatrixAt(i, tmpMat);
      }
      shaftMesh.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose() {
    scene.remove(group);
    shaftGeo.dispose();
    shaftMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
  }

  return { group, update, dispose };
}
