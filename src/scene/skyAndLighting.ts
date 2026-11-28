import * as THREE from "three";

export interface AtmosphereState {
  timeOfDay: number;
  sunDirection: THREE.Vector3;
  sunColor: THREE.Color;
  skyTopColor: THREE.Color;
  skyHorizonColor: THREE.Color;
  fogColor: THREE.Color;
  bounceGroundColor: THREE.Color;
  cloudLitColor: THREE.Color;
  cloudShadowColor: THREE.Color;
  lanternFactor: number;
  sunIntensity: number;
  hemiIntensity: number;
  starVisibility: number;
}

export interface SkyAndLightingRig {
  group: THREE.Group;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  bounceLight: THREE.DirectionalLight;
  lanternLights: THREE.PointLight[];
  skyMaterial: THREE.ShaderMaterial;
  cloudMaterial: THREE.ShaderMaterial;
  state: AtmosphereState;
  update: (timeOfDay: number, sunAzimuthDeg: number, elapsed: number) => void;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(wp.xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSunGlowColor;
  uniform vec3 uSunDir;
  uniform float uStarVis;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.15, 1.0);

    // Smooth painterly Tiny Glade vertical sky gradient + warm golden-peach horizon band!
    float horizonCurve = pow(1.0 - clamp(h, 0.0, 1.0), 2.15);
    vec3 col = mix(uSkyTop, uSkyHorizon, horizonCurve);
    float lowMist = pow(1.0 - clamp(h, 0.0, 1.0), 6.5);
    col = mix(col, mix(uSkyHorizon, uSunGlowColor, 0.38), lowMist * 0.55);

    // Warm apricot/rose atmospheric scattering halo around sun
    float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
    float wideGlow = pow(sunCos, 2.6) * 0.48 * (0.45 + 0.55 * horizonCurve);
    float coreDisk = smoothstep(0.9972, 0.9994, sunCos) * 1.75;
    col += uSunGlowColor * (wideGlow + coreDisk);

    // Subtle twinkling stars during Blue Hour / Night (like Tiny Glade #05 & #49!)
    if (uStarVis > 0.01 && dir.y > 0.04) {
      vec3 cell = floor(dir * 210.0);
      float r = hash13(cell);
      if (r > 0.9935) {
        float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + r * 95.0);
        float fade = smoothstep(0.04, 0.28, dir.y) * uStarVis;
        col += vec3(0.95, 0.92, 1.0) * twinkle * fade * 0.85;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CLOUD_VERT = /* glsl */ `
  attribute vec3 aCloudCenter;
  attribute float aLobeScale;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vHeightInCloud;

  void main() {
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(wp.xyz - aCloudCenter);
    vHeightInCloud = clamp((wp.y - aCloudCenter.y) / max(1.0, aLobeScale) * 0.5 + 0.5, 0.0, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CLOUD_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShadow;
  uniform vec3 uSkyHorizon;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vHeightInCloud;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Painterly wrapped Lambert + silver/gold forward-scattered rim (Tiny Glade cumulus look!)
    float ndl = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);
    float crown = smoothstep(0.15, 0.92, ndl * 0.68 + vHeightInCloud * 0.42);
    vec3 col = mix(uCloudShadow, uCloudLit, crown);

    float forwardRim = pow(clamp(dot(-V, L), 0.0, 1.0), 3.5) * pow(1.0 - abs(dot(N, V)), 1.6);
    col += uCloudLit * forwardRim * 0.48;

    // Horizon aerial perspective blend so distant clouds melt into the sunset
    float dist = length(vWorldPos.xz);
    float haze = smoothstep(75.0, 145.0, dist) * 0.55;
    col = mix(col, uSkyHorizon, haze);

    gl_FragColor = vec4(col, 0.96);
  }
`;

export function createSkyAndLighting(
  scene: THREE.Scene,
  lanternPositions: [number, number, number][]
): SkyAndLightingRig {
  const group = new THREE.Group();
  group.name = "TinyGladeAtmosphere";

  const state: AtmosphereState = {
    timeOfDay: 0.76,
    sunDirection: new THREE.Vector3(-0.62, 0.31, -0.72).normalize(),
    sunColor: new THREE.Color("#ff9e58"),
    skyTopColor: new THREE.Color("#6b6ca8"),
    skyHorizonColor: new THREE.Color("#eb9cb2"),
    fogColor: new THREE.Color("#d99a9e"),
    bounceGroundColor: new THREE.Color("#a97056"),
    cloudLitColor: new THREE.Color("#ffd0b0"),
    cloudShadowColor: new THREE.Color("#9b88be"),
    lanternFactor: 0.16,
    sunIntensity: 3.15,
    hemiIntensity: 1.25,
    starVisibility: 0.0,
  };

  // 1. Sky Dome (expanded to r = 255m so outer 3D Campanian valley skirt & 2.5D hill rings sit comfortably inside!)
  const skyGeo = new THREE.SphereGeometry(255, 48, 32);
  const skyMaterial = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSkyTop: { value: state.skyTopColor.clone() },
      uSkyHorizon: { value: state.skyHorizonColor.clone() },
      uSunGlowColor: { value: state.sunColor.clone() },
      uSunDir: { value: state.sunDirection.clone() },
      uStarVis: { value: 0.0 },
      uTime: { value: 0.0 },
    },
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMaterial);
  skyMesh.renderOrder = -10;
  group.add(skyMesh);

  // 2. Sculpted 3D Puffy Painterly Cumulus Cloud Ring (just like Tiny Glade #06 & user's screenshot!)
  const lobeGeo = new THREE.IcosahedronGeometry(1.0, 3);
  const totalLobes = 165;
  const cloudCenters = new Float32Array(totalLobes * 3);
  const lobeScales = new Float32Array(totalLobes);

  const cloudMaterial = new THREE.ShaderMaterial({
    vertexShader: CLOUD_VERT,
    fragmentShader: CLOUD_FRAG,
    transparent: true,
    depthWrite: true,
    uniforms: {
      uSunDir: { value: state.sunDirection.clone() },
      uCloudLit: { value: state.cloudLitColor.clone() },
      uCloudShadow: { value: state.cloudShadowColor.clone() },
      uSkyHorizon: { value: state.skyHorizonColor.clone() },
    },
  });

  const cloudInst = new THREE.InstancedMesh(lobeGeo, cloudMaterial, totalLobes);
  cloudInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  let idx = 0;
  const numClusters = 15;
  for (let c = 0; c < numClusters; c++) {
    const ang = (c / numClusters) * Math.PI * 2 + 0.18;
    const dist = 88 + (c % 3) * 12;
    const baseY = 12.5 + (c % 4) * 4.2;
    const cx = Math.cos(ang) * dist;
    const cz = Math.sin(ang) * dist;

    const lobesInCluster = 11;
    for (let l = 0; l < lobesInCluster && idx < totalLobes; l++) {
      const u = (l - (lobesInCluster - 1) * 0.5) / (lobesInCluster * 0.5);
      const tangX = -Math.sin(ang);
      const tangZ = Math.cos(ang);
      const arch = Math.cos(u * 1.35);
      const lx = cx + tangX * u * 18.5 + Math.sin(l * 2.7 + c) * 2.8;
      const lz = cz + tangZ * u * 18.5 + Math.cos(l * 1.9 + c) * 2.8;
      const ly = baseY + arch * 7.2 + (l % 2 === 0 ? 1.4 : -0.9);
      const sc = (5.2 + arch * 5.6) * (0.88 + (l % 3) * 0.12);

      dummy.position.set(lx, ly, lz);
      dummy.scale.set(sc * 1.18, sc * 0.92, sc * 1.05);
      dummy.updateMatrix();
      cloudInst.setMatrixAt(idx, dummy.matrix);

      cloudCenters[idx * 3 + 0] = cx;
      cloudCenters[idx * 3 + 1] = baseY + 1.5;
      cloudCenters[idx * 3 + 2] = cz;
      lobeScales[idx] = 9.0;
      idx++;
    }
  }
  lobeGeo.setAttribute("aCloudCenter", new THREE.InstancedBufferAttribute(cloudCenters, 3));
  lobeGeo.setAttribute("aLobeScale", new THREE.InstancedBufferAttribute(lobeScales, 1));
  cloudInst.instanceMatrix.needsUpdate = true;
  group.add(cloudInst);

  // 3. Primary Directional Sun Light with crisp 2048x2048 Tight-Frustum Soft Shadows
  // Shadow map updates on-demand only when sun angle changes (huge 60fps GPU win!)
  const sunLight = new THREE.DirectionalLight("#ff9e58", 3.15);
  sunLight.castShadow = true;
  sunLight.shadow.autoUpdate = false;
  sunLight.shadow.needsUpdate = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2.0;
  sunLight.shadow.camera.far = 92.0;
  const frustum = 24.5;
  sunLight.shadow.camera.left = -frustum;
  sunLight.shadow.camera.right = frustum;
  sunLight.shadow.camera.top = frustum;
  sunLight.shadow.camera.bottom = -frustum;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.024;
  sunLight.shadow.radius = 2.0;
  group.add(sunLight);
  group.add(sunLight.target);
  sunLight.target.position.set(-1.6, 0.9, -6.2);

  // 4. Velvety Tiny Glade Sky-Lavender / Warm-Earth Hemisphere Bounce (zero harsh black shadows!)
  const hemiLight = new THREE.HemisphereLight("#8d8ec8", "#a87054", 1.28);
  group.add(hemiLight);

  // 5. Soft Opposite-Azimuth Radiosity Fill (simulating warm bounced sunlight off stucco & clay!)
  const bounceLight = new THREE.DirectionalLight("#ffb98a", 0.45);
  bounceLight.castShadow = false;
  group.add(bounceLight);

  // 6. 6 Warm Subtle Roman Oil Lantern PointLights (soft cozy pool, never blowing out stone!)
  const lanternLights: THREE.PointLight[] = [];
  for (const [lx, ly, lz] of lanternPositions) {
    const pt = new THREE.PointLight("#ff9c42", 0.95, 7.6, 1.75);
    pt.position.set(lx, ly - 0.04, lz);
    pt.castShadow = false;
    group.add(pt);
    lanternLights.push(pt);
  }

  scene.fog = new THREE.FogExp2("#d99a9e", 0.0072);
  scene.add(group);

  // Palette keyframes across continuous timeOfDay [0..1]:
  // 0.25 = Fresh Morning, 0.50 = Sunny Midday Glade, 0.77 = Cozy Sunset (Hero Default!), 0.92 = Starlit Blue Hour
  const cMorningTop = new THREE.Color("#4a96dc");
  const cMorningHor = new THREE.Color("#f8d9b8");
  const cNoonTop = new THREE.Color("#4b98e2");
  const cNoonHor = new THREE.Color("#c2e4f8");
  const cSunsetTop = new THREE.Color("#5b599c");
  const cSunsetHor = new THREE.Color("#f0959e");
  const cNightTop = new THREE.Color("#151e48");
  const cNightHor = new THREE.Color("#323f7a");

  const cSunNoon = new THREE.Color("#fff1d6");
  const cSunGolden = new THREE.Color("#ff9d52");
  const cSunNight = new THREE.Color("#6e8ad8");

  let lastSunKey = "";
  let lastShadowElapsed = -1;

  function update(timeOfDay: number, sunAzimuthDeg: number, elapsed: number) {
    state.timeOfDay = timeOfDay;
    // Map timeOfDay: 0.30 (morning) -> 0.50 (high sun) -> 0.77 (hero golden sunset) -> 0.95 (starlit night)
    const azRad = THREE.MathUtils.degToRad(sunAzimuthDeg);
    let elevDeg = 18.0;

    if (timeOfDay < 0.5) {
      const t = THREE.MathUtils.clamp((timeOfDay - 0.2) / 0.3, 0, 1);
      elevDeg = THREE.MathUtils.lerp(18, 52, t);
      state.skyTopColor.copy(cMorningTop).lerp(cNoonTop, t);
      state.skyHorizonColor.copy(cMorningHor).lerp(cNoonHor, t);
      state.sunColor.copy(cSunGolden).lerp(cSunNoon, Math.pow(t, 0.65));
      state.cloudLitColor.set("#fff8ef");
      state.cloudShadowColor.set("#9cb6d9").lerp(new THREE.Color("#a5bddb"), t);
      state.sunIntensity = THREE.MathUtils.lerp(2.85, 3.45, t);
      state.hemiIntensity = THREE.MathUtils.lerp(1.22, 1.38, t);
      state.lanternFactor = 0.0;
      state.starVisibility = 0.0;
    } else if (timeOfDay <= 0.82) {
      const t = THREE.MathUtils.clamp((timeOfDay - 0.5) / 0.32, 0, 1);
      elevDeg = THREE.MathUtils.lerp(52, 14.5, Math.pow(t, 0.85));
      state.skyTopColor.copy(cNoonTop).lerp(cSunsetTop, t);
      state.skyHorizonColor.copy(cNoonHor).lerp(cSunsetHor, t);
      state.sunColor.copy(cSunNoon).lerp(cSunGolden, t);
      state.cloudLitColor.set("#fff8ef").lerp(new THREE.Color("#ffcaa8"), t);
      state.cloudShadowColor.set("#a5bddb").lerp(new THREE.Color("#9580ba"), t);
      state.sunIntensity = THREE.MathUtils.lerp(3.45, 2.95, t);
      state.hemiIntensity = THREE.MathUtils.lerp(1.38, 1.30, t);
      // Soft, tamed oil-wick warmth starting only late in sunset (never harsh yellow glare!)
      state.lanternFactor = THREE.MathUtils.smoothstep(t, 0.62, 1.0) * 0.22;
      state.starVisibility = THREE.MathUtils.smoothstep(t, 0.84, 1.0) * 0.25;
    } else {
      const t = THREE.MathUtils.clamp((timeOfDay - 0.82) / 0.18, 0, 1);
      elevDeg = THREE.MathUtils.lerp(14.5, 24.0, t); // Moon rises gently in Blue Hour
      state.skyTopColor.copy(cSunsetTop).lerp(cNightTop, t);
      state.skyHorizonColor.copy(cSunsetHor).lerp(cNightHor, t);
      state.sunColor.copy(cSunGolden).lerp(cSunNight, t);
      state.cloudLitColor.set("#ffcaa8").lerp(new THREE.Color("#6377b8"), t);
      state.cloudShadowColor.set("#9580ba").lerp(new THREE.Color("#293468"), t);
      state.sunIntensity = THREE.MathUtils.lerp(2.95, 1.02, t);
      state.hemiIntensity = THREE.MathUtils.lerp(1.30, 0.96, t);
      state.lanternFactor = THREE.MathUtils.lerp(0.24, 0.88, t);
      state.starVisibility = THREE.MathUtils.lerp(0.25, 1.0, t);
    }

    const elevRad = THREE.MathUtils.degToRad(elevDeg);
    state.sunDirection
      .set(
        Math.cos(elevRad) * Math.sin(azRad),
        Math.sin(elevRad),
        Math.cos(elevRad) * Math.cos(azRad)
      )
      .normalize();

    sunLight.position.copy(state.sunDirection).multiplyScalar(42.0).add(sunLight.target.position);
    sunLight.color.copy(state.sunColor);
    sunLight.intensity = state.sunIntensity;

    const sunKey = `${timeOfDay.toFixed(3)}_${sunAzimuthDeg.toFixed(1)}`;
    if (sunKey !== lastSunKey || Math.abs(elapsed - lastShadowElapsed) > 1e-4) {
      lastSunKey = sunKey;
      lastShadowElapsed = elapsed;
      sunLight.shadow.needsUpdate = true;
    }

    // Velvety Tiny Glade shadow bounce (shifting toward jewel-like indigo-plum in Blue Hour / Dusk!)
    const duskT = THREE.MathUtils.smoothstep(timeOfDay, 0.80, 0.92);
    const hemiSky = state.skyTopColor.clone().lerp(state.skyHorizonColor, 0.42);
    hemiSky.offsetHSL(0, 0.06 + duskT * 0.06, 0.08);
    const hemiGround = new THREE.Color("#9b7352")
      .lerp(state.sunColor, 0.25)
      .lerp(new THREE.Color("#36274c"), duskT * 0.72);
    hemiLight.color.copy(hemiSky);
    hemiLight.groundColor.copy(hemiGround);
    hemiLight.intensity = state.hemiIntensity;

    bounceLight.position.set(-state.sunDirection.x * 20, 9.0, -state.sunDirection.z * 20);
    bounceLight.color.copy(state.sunColor).lerp(new THREE.Color("#ffd7b5"), 0.4);
    bounceLight.intensity = state.sunIntensity * 0.16;

    state.fogColor.copy(state.skyHorizonColor).lerp(state.sunColor, 0.16);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(state.fogColor);
      // Crisp dew-clear Morning & Midday air (~0.0056), warm golden Sunset haze (0.0070), velvety Dusk (0.0078)
      scene.fog.density =
        timeOfDay < 0.60
          ? 0.0056
          : timeOfDay > 0.84
          ? 0.0078
          : 0.0070;
    }

    skyMaterial.uniforms.uSkyTop.value.copy(state.skyTopColor);
    skyMaterial.uniforms.uSkyHorizon.value.copy(state.skyHorizonColor);
    skyMaterial.uniforms.uSunGlowColor.value.copy(state.sunColor);
    skyMaterial.uniforms.uSunDir.value.copy(state.sunDirection);
    skyMaterial.uniforms.uStarVis.value = state.starVisibility;
    skyMaterial.uniforms.uTime.value = elapsed;

    cloudMaterial.uniforms.uSunDir.value.copy(state.sunDirection);
    cloudMaterial.uniforms.uCloudLit.value.copy(state.cloudLitColor);
    cloudMaterial.uniforms.uCloudShadow.value.copy(state.cloudShadowColor);
    cloudMaterial.uniforms.uSkyHorizon.value.copy(state.skyHorizonColor);
    cloudInst.rotation.y = elapsed * 0.0045;

    // Gentle candle-like oil-lamp warmth (soft cozy pool, never blowing out stone!)
    lanternLights.forEach((pt, i) => {
      const flicker =
        0.95 +
        0.03 * Math.sin(elapsed * 3.5 + i * 1.9) +
        0.02 * Math.cos(elapsed * 7.6 + i * 3.1);
      pt.intensity = 1.15 * state.lanternFactor * flicker;
    });
  }

  return {
    group,
    sunLight,
    hemiLight,
    bounceLight,
    lanternLights,
    skyMaterial,
    cloudMaterial,
    state,
    update,
  };
}
