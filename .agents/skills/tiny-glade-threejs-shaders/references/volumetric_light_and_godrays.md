# Crepuscular Volumetric God Rays, 3D Sunbeam Curtains & Sunlit Woodland Motes

Deep technical reference and reusable WebGL / TypeScript recipes for rendering *Tiny Glade*'s signature warm diagonal crepuscular light shafts and lazy woodland pollen specks without hard cone silhouettes, shadow-frustum box seams, Contact-AO contours, or camera-azimuth dropouts.

---

## 1. Why *Tiny Glade* Uses a Dual-Layer Volumetric Architecture

In *Tiny Glade*, sunlight streaming across stone arches, cottages, dovecote towers, and fluffy woodland clearings combines **two complementary physical cues** at very modest linear radiance (`~0.045–0.12` combined):

1. **Half-Resolution 3D Shadow-Map Raymarched Scattering + 9-Tap Depth-Aware Bilateral Upsample (`postprocessing.ts`):**
   - Marches view rays through the cached `2048x2048` `sunLight.shadow.map` orthographic depth texture using Interleaved Gradient Noise (IGN) ray-offset jitter.
   - Automatically carves crisp volumetric light/shadow shafts behind every stone arch pier, chimney pot, roof gable, pergola beam, and tree canopy shadow proxy.
2. **Fresnel-Feathered 3D Open-Cylinder Sunbeam Curtains + Deterministic Sunlit Pollen Motes (`volumetricLight.ts`):**
   - Places `10–16` art-directed gossamer tapered light curtains (`CylinderGeometry(0.55, 1.15, 1.0, 24, 1, true)`) through focal architectural and canopy apertures (*Porta* archway, well courtyard, pergola trellis, tower eaves saddle, and hero tree-crown gaps), paired with `~150` slow-drifting bokeh pollen specks (`#ffe8b8`).
   - Guarantees soft, painterly focal framing across all `360°` camera orbits even when the sun is perpendicular to or behind a `3/4` miniature camera.

---

## 2. Pillar A: Half-Res 3D `sunLight.shadow.map` Raymarching & Bilateral Upsample

### Critical Anti-Patterns in Screen/World Volumetric Passes

1. **Why Narrow Forward-Only Mie (`g > 0.85`) Fails on 3/4 Diorama Cameras:**
   - The Henyey-Greenstein phase function
     $$p(\theta) = \frac{1 - g^2}{4\pi (1 + g^2 - 2g \cos\theta)^{3/2}}$$
     concentrates almost `100%` of scattered energy inside a narrow `< 25°` cone around the sun disk when `g > 0.85`.
   - Miniature diorama cameras view the clearing from elevated `25°–45°` 3/4 angles while the user orbits `360°` or sweeps `Sun Compass`. With `g > 0.85`, volumetric rays vanish completely across `75%` of camera/sun angles and explode into blinding white glare when looking toward the horizon.
   - **Fix:** Blend a soft isotropic/broad-lobe diorama baseline with a gentle `g = 0.42..0.52` Henyey-Greenstein forward lobe so cross-lit diagonal courtyard shafts remain softly visible from every azimuth.

2. **Why Un-Clamped Ray Distances & Un-Feathered Shadow Frustums Create Sky Box Seams:**
   - Background sky pixels have linear depth `centerD = uFar` (`240 m`), whereas `sunLight.shadow.camera` tightly bounds only `±18.5 m` around the diorama for crisp texel density.
   - Marching all the way to `240 m` wastes `85%` of raymarch steps outside the shadow map and reveals a giant glowing rectangular box edge where `shadowUV` exits `[0, 1]`.
   - **Fix:** Clamp raymarch travel to `min(rayDist, 42.0)` meters AND multiply each sample by a smooth 3D shadow-frustum vignette across `shadowUV.xy` (`smoothstep(0.0, 0.08, uv) * (1.0 - smoothstep(0.92, 1.0, uv))`) and `shadowNDC.z`.

3. **Why Un-Striated Foreground Air & `sampler2D` on `PCFShadowMap` Fail in WebGL2:**
   - Marching uniform density across `8–10 m` of open sunlit meadow directly in front of the camera adds a flat milky peach veil over foreground masonry, washing out *Tiny Glade*'s deep `#3b263e` plum shadows.
   - **Fix A (Sun-Perpendicular Shaft Striation + Clear Lens Ramp):** Project each 3D sample `P` onto the plane perpendicular to `uSunDir` (`vec3 sunPerp = P - sunDir * dot(P, sunDir);`) and modulate density by `pow(smoothstep(0.34, 0.78, fbm3(sunPerp * 0.72 + drift)), 1.55)` plus a near-camera clear zone `smoothstep(2.6, 8.2, rayT)`. Because `sunPerp` is invariant along `uSunDir`, this carves crisp parallel diagonal sunbeams with zero milky fog between shafts!
   - **Fix B (WebGL2 `sampler2DShadow`):** In Three.js (`r160+` / `r187`), `PCFShadowMap` attaches `sunLight.shadow.map.depthTexture` with `compareFunction = LessEqualCompare` (`COMPARE_REF_TO_TEXTURE`). Bind it to `uniform sampler2DShadow tShadowCompare` and sample `texture(tShadowCompare, vec3(sUvZ.xy, zRef))` for single-tap hardware 2×2 bilinear PCF comparison (binding a comparison depth texture to plain `sampler2D` fails WebGL2 validation).

### Half-Resolution IGN Shadow-Map Raymarch Shader Recipe

```glsl
uniform sampler2D tDepth;
uniform sampler2D tShadowMap;
uniform mat4 uInvProjMatrix;
uniform mat4 uCamMatrixWorld;
uniform mat4 uShadowMatrix; // sunLight.shadow.matrix (world -> shadow UV + depth)
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform vec3 uScatterColor;
uniform float uScatterStrength;
uniform float uMaxMarchDist; // e.g. 42.0 m

varying vec2 vUv;

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

// Wide diorama-friendly phase function: soft cross-lit baseline + gentle g=0.46 forward lobe
float dioramaPhase(float cosTheta) {
  const float g = 0.46;
  float g2 = g * g;
  float hg = (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.05), 1.5);
  return mix(0.32, hg * 0.42, 0.58);
}

vec3 reconstructWorldPos(vec2 uv, float rawDepth) {
  vec4 clip = vec4(uv * 2.0 - 1.0, rawDepth * 2.0 - 1.0, 1.0);
  vec4 viewPos = uInvProjMatrix * clip;
  viewPos /= max(viewPos.w, 1e-6);
  return (uCamMatrixWorld * viewPos).xyz;
}

void main() {
  float rawDepth = texture2D(tDepth, vUv).x;
  vec3 worldEnd = reconstructWorldPos(vUv, rawDepth);

  vec3 rayVec = worldEnd - uCameraPos;
  float fullDist = length(rayVec);
  vec3 rayDir = rayVec / max(fullDist, 1e-4);
  float marchDist = min(fullDist, uMaxMarchDist);

  const int STEPS = 18;
  float stepLen = marchDist / float(STEPS);
  float jitter = ign(gl_FragCoord.xy);

  float cosTheta = clamp(dot(rayDir, normalize(uSunDir)), -1.0, 1.0);
  float phase = dioramaPhase(cosTheta);

  float accum = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + jitter) * stepLen;
    vec3 p = uCameraPos + rayDir * t;

    // Gentle low-lying woodland mist density (strongest at 0..8 m height)
    float heightDensity = exp(-max(p.y + 0.4, 0.0) * 0.16);

    vec4 sc = uShadowMatrix * vec4(p, 1.0);
    vec3 shadowCoord = sc.xyz / max(sc.w, 1e-5);

    // Smoothly feather shadow-frustum boundaries so zero rectangular box edges appear!
    vec2 edgeXY = smoothstep(vec2(0.02), vec2(0.11), shadowCoord.xy) *
                  (vec2(1.0) - smoothstep(vec2(0.89), vec2(0.98), shadowCoord.xy));
    float edgeZ = smoothstep(0.005, 0.04, shadowCoord.z) *
                  (1.0 - smoothstep(0.95, 0.995, shadowCoord.z));
    float frustumMask = edgeXY.x * edgeXY.y * edgeZ;

    if (frustumMask > 0.001) {
      float occluderZ = texture2D(tShadowMap, shadowCoord.xy).x;
      float lit = step(shadowCoord.z - 0.0012, occluderZ);
      accum += lit * heightDensity * frustumMask;
    }
  }

  float scatter = (accum / float(STEPS)) * (marchDist / uMaxMarchDist) * phase * uScatterStrength;
  gl_FragColor = vec4(uScatterColor * scatter, 1.0);
}
```

### 9-Tap Depth-Aware Bilateral Upsample

When compositing the half-resolution volumetric render target (`halfWidth x halfHeight`) onto the full-resolution HDR scene buffer, weight a `3x3` neighborhood of half-res texels by linear depth similarity:

```glsl
vec3 upsampleVolumetricBilateral(
  sampler2D tVolHalf,
  sampler2D tDepth,
  vec2 uv,
  vec2 halfTexel,
  float centerLinearD
) {
  vec3 sum = vec3(0.0);
  float wSum = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 sampleUv = clamp(uv + vec2(float(x), float(y)) * halfTexel, 0.001, 0.999);
      float sampleD = readLinearDepth(sampleUv);
      float spatialW = (x == 0 && y == 0) ? 2.0 : ((x == 0 || y == 0) ? 1.0 : 0.65);
      float depthW = exp(-abs(centerLinearD - sampleD) * 1.35);
      float w = spatialW * max(depthW, 0.002);
      sum += texture2D(tVolHalf, sampleUv).rgb * w;
      wSum += w;
    }
  }
  return sum / max(wSum, 1e-4);
}
```

---

## 3. Pillar B: 3D Fresnel-Feathered Sunbeam Curtains (`InstancedMesh`)

### Three Geometric & Shader Rules That Prevent Hard Cone Artifacts

1. **Open-Ended Tapered Cylinder (`openEnded = true`):**
   - Always construct `new THREE.CylinderGeometry(0.55, 1.15, 1.0, 24, 1, true)` with `openEnded = true`. Closed flat endcap discs create razor-sharp bright ellipses whenever viewed from above or below.
2. **Adjugate / Inverse-Transpose Normal Under Non-Uniform Length Scaling:**
   - Each shaft scales `(radiusScale, totalLength, radiusScale)` where `totalLength` is `4–15x` larger than `radiusScale`.
   - Naively transforming `mat3(instanceMatrix) * normal` multiplies the cone's small `normal.y` slope by `totalLength`, skewing `vNormalW` toward the shaft axis so `dot(N, V) != 0` at the geometric silhouette!
   - Instead, compute the exact adjugate normal in the vertex shader:
     ```glsl
     mat3 im = mat3(modelMatrix) * mat3(instanceMatrix);
     vec3 vNormalW = normalize(mat3(
       cross(im[1], im[2]),
       cross(im[2], im[0]),
       cross(im[0], im[1])
     ) * normal);
     ```
     Combined with **`pow(abs(dot(normalize(vNormalW), normalize(cameraPosition - vWorldPos))), 2.35)`**, every cylinder silhouette vanishes smoothly to `0.0` with zero geometric edges.
3. **WebGL-Spec-Safe Feathering & Preserving `base.a < 0.6` Contact-AO Vegetation Skip:**
   - In GLSL ES, `smoothstep(edge0, edge1, x)` is undefined when `edge0 >= edge1`. Always write top fade as **`1.0 - smoothstep(0.62, 1.0, vAlong)`** (never `smoothstep(1.0, 0.62, vAlong)`).
   - Keep `depthWrite: false`, `blending: THREE.AdditiveBlending`, `side: THREE.DoubleSide`, `renderOrder: 4`, and per-wall `alpha <= 0.055`. In Three.js `AdditiveBlending` (`gl.blendFunc(SRC_ALPHA, ONE)`), the alpha channel receives `DstA + SrcA * SrcA` (`< 0.003`), keeping opaque foliage (`DstA = 0.25`) strictly below `ContactAOShader`'s `base.a < 0.6` skip threshold!

### Dynamic Sun-Tracking Pivot & Slant Length Formula

```ts
const sinElev = Math.max(0.25, sunDir.y);
const dropVertical = Math.min(spec.maxDrop, Math.max(1.8, spec.aperture[1] - spec.groundY + 0.12));
const belowLen = THREE.MathUtils.clamp(dropVertical / sinElev, 3.8, 14.6);
const totalLen = belowLen / 0.74; // Aperture sits at vAlong = 0.74 (y_local = +0.24)

tmpPos.copy(spec.apertureVec).addScaledVector(sunDir, -0.24 * totalLen);
tmpQuat.setFromUnitVectors(UP_AXIS, sunDir).multiply(spec.rollQuat);
tmpScale.set(spec.radiusScale, totalLen, spec.radiusScale);
tmpMat.compose(tmpPos, tmpQuat, tmpScale);
shaftMesh.setMatrixAt(i, tmpMat);
```

### Continuous `timeOfDay` Radiance Calibration

| Lighting Preset | `timeOfDay` | Curtain Multiplier | Linear Tint | Woodland Dust Motes |
| :--- | :---: | :---: | :--- | :---: |
| **Morning** | `~0.31` | **`0.94x`** | Warm honey-peach (`#ffd89e` + `sunColor`) | `1.00x` (`#ffe8b8`) |
| **Midday** | `~0.52` | **`0.38x`** | Gentle sunlit cream (`#fff2d4` + `sunColor`) | `0.62x` |
| **Sunset (Hero)** | `~0.76` | **`1.00x`** | Rich apricot-gold (`#ffb86c` + `sunColor`) | `1.00x` (`#ffe8b8`) |
| **Dusk (Blue Hour)** | `~0.91` | **`0.28x`** | Cool silver-blue moonbeams (`#86aaf5`) | **`0.00x`** (faded out `> 0.86`) |

---

## 4. Pillar C: Deterministic `Freeze`-Safe Woodland Pollen & Dust Motes

Spawn `~150` camera-facing `InstancedMesh` bokeh quads (`3.4–8.2 cm`) inside sunlit clearings, archways, pergolas, and courtyards while rejecting enclosed building interiors:

- **Pure Deterministic Trajectory (`uTime = frozenElapsed`):**
  ```glsl
  float life = fract((uTime * speed) / riseSpan + phase * 0.15915494);
  float vLifeEnv = smoothstep(0.0, 0.22, life) * (1.0 - smoothstep(0.78, 1.0, life));

  float freq = 0.26 + 0.14 * fract(phase * 1.73); // 16..24s lazy thermal period
  float curlX = sin(uTime * freq + phase) * 0.24 + cos(uTime * freq * 0.61 + phase * 2.1) * 0.11;
  float curlZ = cos(uTime * freq * 0.83 + phase * 1.37) * 0.24 + sin(uTime * freq * 0.53 - phase) * 0.11;
  vec3 center = aMoteHome + vec3(curlX, (life - 0.35) * riseSpan, curlZ);
  ```
  - Upward velocity `(d/dt)(life * riseSpan) = speed` is strictly clamped to **`0.06–0.14 m/s`** so motes float like weightless sunlit dandelion/pollen specks rather than snow or sparks.
  - Because zero imperative `+= dt` state is mutated on CPU, toggling the HUD `Freeze` button freezes every speck cleanly in midair for screenshot inspection.
- **Soft Bokeh Fragment Disc:**
  ```glsl
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 >= 1.0) discard;
  float radialDisc = pow(1.0 - r2, 2.6);
  ```
