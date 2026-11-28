# GLSL Procedural Materials, 9-Layer Weathering, Kelvin V-Wake Water, Embers & Post-Processing Reference

Deep technical breakdown of the shader mathematics, synchronization invariants, and alpha-channel semantics powering `tiny-glade-threejs-shaders`, distilled from `villaEnhancer.ts`, `romanOutbuildings.ts`, `romanCropFields.ts`, `romanFarmAnimals.ts`, `skyAndLighting.ts`, and `postprocessing.ts`.

---

## 1. Tangent-Free Screen-Space Derivative Bump Mapping (Mikkelsen Surface Gradient)

Procedural BMesh stone blocks, poked bevel fans, Voronoi cobblestones, and lathe-turned vessels frequently lack consistent UV tangent frames (`tangent` attributes). Instead of normal maps, compute a scalar height field `tgSurfaceHeight` and perturb `normal` in `#include <normal_fragment_maps>` using Morten Mikkelsen's screen-space surface-gradient formulation:

```glsl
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
```

### Calibrated `tgBumpScale` Budget
- **`0.0035` (`uMatType == 1` Plaster/Socle):** Whisper-soft limewash brush texture. Exceeding `0.005` produces high-frequency stucco stipple under raking sunlight.
- **`0.0075` (`uMatType == 3` Roof Clay/Slate & Vessels):** Subtle sandy clay grog and stone-slate grain without noisy shimmer at miniature camera distances.
- **`0.0085` (`uMatType == 2` Chiseled Stone/Brick) & `0.0090` (Mortar):** Tactile quarry grain, travertine bedding seams, and lichen thallus relief.
- **`0.0100` (`uMatType == 6` Forged Iron):** Hammer-peened metal dimples.
- **`0.0120` (`uMatType == 5` Bryophyte Moss Cushions):** High-frequency `165 Hz` spore-tuft velvet paired with a grazing rim highlight right *after* normal perturbation so the rim catches the micro-bumped normals!
- **`0.0140` (`uMatType == 4` Aged Timber):** Deep weathered cedar/oak woodgrain grooves.

---

## 2. Per-Piece Decorrelation & The 6 Geological Stone/Brick Species (`uMatType == 2`)

Every stone block, quoin, arch voussoir, cobblestone, and brick carries a constant per-piece hash `pieceHash = vTgDetail.x` and integer species `subType = int(floor(vTgDetail.y + 0.0005))`.

First, shift world-space coordinates by an irrational per-piece offset so adjacent masonry units **never** share continuous 3D noise veins across mortar joints:

```glsl
vec3 pieceOff = vec3(
  pieceHash * 31.73,
  fract(pieceHash * 7.19) * 19.41,
  fract(pieceHash * 13.37) * 43.17
);
vec3 pPiece = vTgWorldPos + pieceOff;
```

Next, branch on `subType` (while keeping `uIsMortar == 1` on recessed sandy pozzolana mortar meshes):

| `subType` | Geological Archetype | Procedural Albedo & Relief Formula |
| :---: | :--- | :--- |
| **`0`** | **Honey Oolitic Limestone** (Cotswold, Roman ashlar, Gothic piers) | Diagonal hairline calcite veins (`pow(1.0 - abs(sin(dot(pPiece, dir) * 9.5 + fMeso * 3.8)), 22.0)`) mixed toward `#ede3c9` (`0.28`) with `+0.18` positive vein relief. |
| **`1`** | **Dove-Grey River Stone** (Watermills, cobbles, alpine plinths) | Water-worn silken banding (`sin(pPiece.x * 6.0 + pPiece.z * 5.0 + fMeso * 3.2)`) plus high-frequency dark biotite mica pinpoints (`smoothstep(0.79, 0.93, fSand)`). |
| **`2`** | **Rose-Ochre Volcanic Tufa** (Campanian masonry, warm rubble) | Anisotropically stretched mineral clasts (`tgFbm(pPiece * vec3(7.5, 16.0, 7.5))`) + dark pumice/scoria flecks (`48x72 Hz` noise, NOT round Voronoi craters) + `+0.25` clast relief. |
| **`3`** | **Ivory Tiburtine Travertine / Istrian Stone** (Quoins, lintels, Venice) | Horizontal sedimentary bedding laminae (`sin(vTgWorldPos.y * 54.0 + pieceHash * 12.0 + fMeso * 3.6)`) carving recessed `-0.22` thin seams (`smoothstep(0.78, 0.96, strata)`). |
| **`4`** | **Weathered Olive-Umber Fieldstone** (Boundary walls, cottages) | Earthy quarry mottling + irregular saxicolous crustose lichen patches (`smoothstep(0.68, 0.86, tgFbm(pPiece * 9.5 + 2.7))` on ~65% of stones). |
| **`5`** | **Fired Clay Brick (*Lateres*)** (Roman *opus mixtum*, Tudor/Venetian brick) | Toasted kiln-reduced clay core (`(1.0 - edgeMask) * smoothstep(0.35, 0.78, fMeso)`) + pale crushed terracotta grog temper (`smoothstep(0.74, 0.92, fSand)`). |

All 6 species share *Tiny Glade*'s signature **hand-chiseled pale bevel arris highlight** (`pow(edgeMask, 1.65)` peaking just inside the joint) and **mortar crevice tuck** (`smoothstep(0.91, 1.0, edgeMask)` darkening the outermost `9%` of the chamfer by `14%`).

---

## 3. Eaves-to-Ridge Roof Gradation (`uMatType == 3`: Terracotta & Slate)

Roof generators write `gradT = clamp((y - eavesY) / (ridgeY - eavesY), 0.002, 0.996)` into `fract(aTgDetail.y)` and `pieceHash` into `aTgDetail.x`:
1. **Per-Tile Kiln / Quarry Variation:** `pieceHash` and `fract(pieceHash * 19.37)` shift individual tiles between cool toasted umber and sunlit apricot-sienna (for clay) or charcoal-blue and weathered silver-slate (when `uIsSlate == 1`).
2. **Macro Slope Weathering (`gradT`):**
   - **Damp Eaves (`gradT < 0.34`):** Darkened (`* vec3(0.74, 0.67, 0.62)`) and colonized by velvety olive eaves moss (`vec3(0.35, 0.44, 0.21)`).
   - **Sun-Bleached Ridge (`gradT > 0.52`):** Warmed toward sun-baked ochre (`#de9161`) on terracotta or bleached pale silver-blue on slate/*kawara*.
3. **Down-Slope Runoff Channels & Overlap Lip Wear:** Tile interiors (`edgeMask < 0.70`, `y > 1.25 m`) collect vertical FBM runoff streaks (`tgFbm(vTgWorldPos * vec3(9.2, 2.1, 9.2))`), while exposed lower tile lips (`pow(edgeMask, 1.75)`) catch a crisp pale clay/slate highlight so every overlapping course reads clearly from aerial camera angles.

---

## 4. The 9 Anchor-Driven Micro-Weathering Layers

Passing world-space coordinates from `scene_anchors.json` (`uChimneyTop`, `uWellXZ`, `uTroughXZ`) grounds weathering physically in the diorama rather than smearing uniform dirt everywhere:

1. **Chimney Crown Hearth-Soot Patina (`uMatType 1, 2, 3`):** Turbulent 3D radial falloff `1.0 - smoothstep(0.16, 0.95, length(vTgWorldPos - uChimneyTop) - (sootTurb - 0.5) * 0.24)` darkens chimney pots, stone trim, and adjacent roof tiles toward matte charcoal-umber (`vec3(0.20, 0.16, 0.14)`, `tgRoughDelta += 0.08`). Omit or pass `null` for `chimneyTop` in unheated ruins to move `uChimneyTop` off-scene automatically.
2. **Well & Trough Water-Splash Sheen (`uMatType 2`):** Radial XZ proximity around `uWellXZ` (`r < 0.90 m`, `y < 0.42 m`) and `uTroughXZ` (`r < 0.68 m`, `y < 0.48 m`) darkens porous stone/mortar by `22–24%`, drops roughness (`tgRoughDelta -= 0.14`) for wet specular sheen, and boosts damp green bryophyte moss in mortar crevices.
3. **Capillary Rising Damp, Wavy Salt Tide-Line & Vessel Salt Bloom (`uMatType 1, 3`):**
   - Ground-floor plaster (`y < 0.44 m`) wicks greenish-umber ground moisture (`* vec3(0.68, 0.71, 0.53)`, `tgRoughDelta -= 0.05`).
   - Right at the evaporation boundary `tideY = 0.48 + (fMacro - 0.5) * 0.22 + (washB - 0.5) * 0.045`, a narrow Gaussian band `exp(-pow((y - tideY) / 0.026, 2.0))` deposits chalky crystalline salt efflorescence (`#ebe5d7`).
   - Ground-level terracotta pots, *dolia*, and amphorae (`y < 0.95 m`) develop pale hard-water lime bloom (`#e0d5c2`) across their lower bellies and rims.
4. **Sub-Eave & Window-Sill Vertical Rain-Wash Streaks (`uMatType 1`):** Vertically stretched 3D FBM (`vec3(8.5, 1.05, 8.5)`) gated by `max(eaveStreakZone, sillStreakZone) * (1.0 - abs(vTgWorldNormal.y))` paints soft vertical wash trails directly under roof eaves (`gradT > 0.68`) and window/flowerbox sills (`edgeMask > 0.56`).
5. **Localized Hairline Lime-Plaster Craquelure (`uMatType 1`):** Restricted strictly to sparse aged patches (`smoothstep(0.68, 0.86, fMacro)`), domain-warped `pow(1.0 - abs(sin(...)), 36.0)` carves razor-fine intersecting hairline cracks (`tgSurfaceHeight -= 0.38 * craquelure`) without noisy full-wall cobwebs.
6. **Concentric Ringed Crustose Lichens (`uMatType 2`):** On upward-angled stone faces (`N.y > 0.35`, suppressed on flat foot-worn cobbles), jittered 3D cells (`floor(pPiece * 5.6)`) spawn circular thalli with concentric `outerRim`, `innerRing`, and `coreDark` bands alternating between golden *Xanthoria parietina* and pale sage-grey *Parmelia* (`+0.12..0.22` bump relief).
7. **Foot-Worn Polished Cobbles vs. Mossy Cracks (`uMatType 2`):** Flat ground stones (`y < 0.095 m`, `N.y > 0.55`) polish smoother in their foot-trodden centers (`edgeMask < 0.60`, `tgRoughDelta -= 0.11`, relief flattened `30%`) while accumulating rich dark humus and `#446926` moss in their outer border joints (`edgeMask > 0.68`).
8. **UV Sun-Silvered Driftwood Timber (`uMatType 4`):** Lower shutter/post ends (`y < 0.48 m`) and sun-exposed upward arrises (`N.y > 0.42`) weather toward desaturated silver-grey driftwood (`#a49c8e`, `tgRoughDelta += 0.06`).
9. **Wrought-Iron Rust/Verdigris & Bryophyte Moss Velvet (`uMatType 6, 5`):** Forged iron accumulates high-roughness (`+0.24`) warm rust-umber in crevices and `#548672` verdigris on undersides while keeping burnished metallic arrises; 3D moss cushions (`uMatType == 5`) combine `165 Hz` spore bump with a post-normal Fresnel rim (`pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.75)`) in luminous chartreuse (`#aac74e`).

---

## 5. Calm Meniscus Water & Coupled 8-Swimmer Kelvin V-Wake Pond Shader (`uSwimmers` + `uWaterClipY`)

*Tiny Glade* water is serene, opaque-feeling gouache cerulean/olive-jade — **never** glassy Chrome reflection and **never** unmotivated continuous concentric bullseye sine rings.

### 5.1 Architectural Basins (Wells, Troughs & Fountains)
- **Basin Encoding:** Blender writes `aTgDetail.y = float(basinId) + clamp(r / basinRadius, 0.002, 0.996)` (`vBasinId = floor(...)`, `vEdgeProx = fract(...)`).
- **Depth, Gouache Shimmer & Meniscus:** Blends `deepTeal` (`vec3(0.11, 0.26, 0.31)`) to `shallowJade` (`vec3(0.20, 0.43, 0.47)`), mixes gentle Fresnel sky reflection (`pow(1.0 - V.y, 2.4)`), paints counter-drifting `tgFbm2` brushstrokes (`smoothstep(0.66, 0.80, stroke)`), triggers one delicate `2.25 s` droplet ring every `12.5 s` in `vBasinId == 0`, darkens `0.72..0.90` by `16%` (wet stone shadow tuck), and finishes `0.885..0.955` with crisp `#c2e3e0` meniscus foam (`alpha = 0.95`).

### 5.2 Coupled *Piscina* Pond Kelvin V-Wake Shader & Waterfowl Submersion Clipping
When ducks and geese swim across a sunken *Piscina* pond (`romanFarmAnimals.ts` + `romanCropFields.ts`), couple the animal simulation and water shader via two synchronized mechanisms:

1. **Submerged Body Lowering + `uWaterClipY` Fragment Discard (`romanFarmAnimals.ts`):**
   - Lower swimming ducks by `-0.115 m` and geese by `-0.16 m` relative to `getPondWaterSurfaceY()`, set `uWaterClipY.value = getPondWaterSurfaceY()`, and inject at the top of `#include <map_fragment>`:
     ```glsl
     if (vAnimalWorldPos.y < uWaterClipY) discard;
     ```
     Underwater webbed feet and legs vanish cleanly beneath the opaque pond surface while the bird's buoyant breast sits right at the waterline.
2. **CPU Heading Smoothing + 8-Swimmer Concentric & Kelvin V-Wake GLSL (`romanCropFields.ts`):**
   - Pass `farmAnimals.getPondSwimmers()` (`{ x, z, speed }[]`) into `cropFields.update(...)` every frame. Smooth each swimmer's unit 2D heading vector `uSwimmerDirs[i]` via exponential moving average (`normalize(prevDir * 0.72 + (delta / dLen) * 0.28)` whenever `0.0005 < dLen < 0.8`) and pack `uSwimmers[i].set(sw.x, sw.z, sw.speed, 1.0)`:

```glsl
uniform vec4 uSwimmers[8];    // [worldX, worldZ, speedMps, activeFlag]
uniform vec2 uSwimmerDirs[8]; // Smoothed unit XZ heading vector

// Inside main() for pond surface (vBasinKind < 0.5):
float wakeFoam = 0.0;
for (int i = 0; i < 8; i++) {
  vec4 sw = uSwimmers[i];
  if (sw.w > 0.5) {
    vec2 rel = vWorldPos.xz - sw.xy;
    float d = length(rel);
    float spd = clamp(sw.z, 0.0, 1.5);

    // 1. Gentle concentric breast bobbing/paddling ripple rings (d in 0.04..0.82 m)
    if (d < 0.82 && d > 0.04) {
      float ringPhase = sin(d * 34.0 - uTime * (3.2 + spd * 3.5));
      float ringEnv = (1.0 - smoothstep(0.08, 0.78, d)) * smoothstep(0.04, 0.12, d);
      wakeFoam += max(0.0, ringPhase) * ringEnv * (0.16 + 0.24 * min(1.0, spd * 2.2));
    }

    // 2. Trailing ~22.8 deg Kelvin V-wake chevron arms when gliding (spd > 0.035 m/s)
    if (spd > 0.035 && d < 1.35) {
      vec2 fwd = normalize(uSwimmerDirs[i]);
      vec2 side = vec2(-fwd.y, fwd.x);
      float behind = -dot(rel, fwd);
      float lat = abs(dot(rel, side));
      if (behind > 0.02 && behind < 1.25) {
        float armOffset = behind * 0.42 + 0.05;
        float armBand = exp(-pow((lat - armOffset) * 18.0, 2.0));
        float armWave = 0.65 + 0.35 * sin(behind * 24.0 - uTime * 5.0);
        float armFade = (1.0 - behind / 1.25) * smoothstep(0.035, 0.22, spd);
        wakeFoam += armBand * armWave * armFade * 0.42;
      }
    }
  }
}
// Suppress wake right before the 0.88..1.0 shoreline meniscus rim!
wakeFoam = clamp(wakeFoam, 0.0, 0.68) * (1.0 - smoothstep(0.88, 0.99, vEdgeR));
vec3 wakeCol = mix(vec3(0.84, 0.92, 0.89), uSkyHorizon, 0.24) * (0.48 + 0.52 * dayBright);
col = mix(col, wakeCol, wakeFoam);
```
   - Output `gl_FragColor = vec4(col, 0.94)` (`>= 0.6`) so mossy pond bank stones cast soft `#3b263e` Contact AO onto the shoreline meniscus!

---

## 6. Bloom-Safe Hearth, Forge & Bread-Oven Ember Shading + Sunset/Dusk `PointLight`s

Uncapped `emissiveIntensity > 2.0` on exposed coals in a blacksmith's *fabrica* forge, *furnus* beehive bread oven, or wayside *lucerna* oil lamp exceeds `UnrealBloomPass`'s **`0.95` luminance threshold** and blows out into a blinding neon-white/yellow blob that erases individual charcoal geometry.

Keep every fire and hearth tactile, warm, and bloom-safe (`romanOutbuildings.ts`):
1. **Char-Crust + Cherry-Amber Material Setup (`linear RGB <= 0.85` Coals, `<= 1.45` Heated Iron):**
   - Use `MeshStandardMaterial` with `vertexColors: true`, dark-umber base `color: "#6b2810"`–`"#732c12"` (`roughness: 0.76–0.78`), vertex gradient from `#8a260a` outer char to `#f08a24` inner coal (`#f6982c` -> `#483838` along heated iron bar `ferrum candens`), and warm cherry-orange `emissive: "#dd5b16"`–`"#e2681c"`.
2. **Bellows-Synchronized Breathing Pulse & Hearth Flicker:**
   ```ts
   // Fabrica forge coals breathing in phase (-0.5 rad lag) with concertina leather bellows:
   const bellowsPump = 0.5 + 0.5 * Math.sin(elapsed * 2.15);
   const forgePulse = 0.44 + 0.22 * Math.sin(elapsed * 2.15 - 0.5) + 0.06 * Math.sin(elapsed * 6.7);
   forgeEmberMat.emissiveIntensity = forgePulse * (0.82 + 0.35 * atmo.lanternFactor); // Peak < 0.85!

   // Furnus bread-oven hearth coals:
   const ovenFlicker = 0.92 + 0.08 * Math.sin(elapsed * 5.3 + 1.2) + 0.05 * Math.cos(elapsed * 8.9);
   furnusCoalMat.emissiveIntensity = (0.36 + 0.42 * atmo.lanternFactor) * ovenFlicker; // Peak < 0.85!
   ```
   Standard coals stay strictly `< 0.85` linear luminance (zero bloom smear — every individual ember clod stays crisp!), while white-hot forged iron tips peak `<= 1.45` for a whisper-subtle warm halo.
3. **Short-Range Local `PointLight`s Scaled by `atmo.lanternFactor`:**
   - Place un-shadowed warm `PointLight`s (`#f07828` / `#f2822a` / `#f39a3e`, `distance = 2.5–2.7 m`, `decay = 2.0`) inside the forge hood, oven mouth, and shrine niche:
     - Active daytime hearths: `forgeLight.intensity = (0.32 + 0.68 * atmo.lanternFactor) * (0.85 + 0.25 * bellowsPump)` and `furnusLight.intensity = (0.28 + 0.82 * atmo.lanternFactor) * ovenFlicker`.
     - Sunset/Dusk oil lamps (*lucernae* & courtyard lanterns): `intensity = atmo.lanternFactor * 0.78..0.92 * flicker` (`0.0` at Morning/Midday, ramping gently via `smoothstep` in late Sunset to `0.68` at Starlit Dusk).

---

## 7. Dusk-Only Diamond-Leaded Casement Windows

Glowing yellow daytime windows instantly ruin miniature realism. Gate interior warmth strictly on `uTimeOfDay > 0.80` (`uTimeOfDay > 0.74` on distant `r ≈ 100 m` hillside *villa* landmarks):
- **Diamond Cames:** World-space `45°` lattice `d1 = abs(fract((u + v) * 4.4) - 0.5)`, `d2 = abs(fract((u - v) * 4.4) - 0.5)` darkens `min(d1, d2) < 0.042` toward `#0e0c10` lead.
- **Day, Morning & Sunset (`uTimeOfDay <= 0.80`):** `duskOn = smoothstep(0.80, 0.90, uTimeOfDay) * vLitRoomFlag` evaluates to **`0.0`**. Panes show dark muted slate-plum antique glass (`#13111b`–`#201d2a`) with wavy `tgNoise2` sky reflection.
- **Dusk / Blue Hour (`uTimeOfDay > 0.80`):** Only panes flagged `vLitRoomFlag == 1.0` (~65% of rooms, deterministic per window) warm to cozy honey-ochre (`vec3(0.46, 0.24, 0.10)`..`vec3(0.76, 0.47, 0.21)`) — deliberately below the `0.95` `UnrealBloomPass` threshold so diamond lead cames stay razor-sharp.

---

## 8. Camera / Sky / Volumetric / Shadow Synchronization (`255 m / 330 m / 24.5 m`)

Expanding a diorama to include a `360°` 3-layer countryside vista (`r = 53..176 m` valley skirt + `r = 162, 192, 222 m` 2.5D hill rings) and surrounding farm estate requires four locked depth/frustum constants:

1. **`skyGeo` Radius = `255 m` (`skyAndLighting.ts`):** `new THREE.SphereGeometry(255, 48, 32)` (`renderOrder = -10`, `depthWrite = false`, `THREE.BackSide`) encloses Ring C (`r = 222 m`) with `33 m` of radial margin.
2. **`camera.far = 330 m` (`RomanGladeApp.tsx`):** `new THREE.PerspectiveCamera(fov, aspect, 0.25, 330)` guarantees that at maximum `OrbitControls.maxDistance = 52 m`, the far side of the `255 m` sky dome (`52 + 255 = 307 m`) never clips against the far plane, and sky dome pixels cleanly satisfy `linearDepth >= uFar * 0.85` (`280.5 m`).
3. **`VOLUMETRIC_FRAG` `skyCloudBlend` (`postprocessing.ts`):** 3D cumulus clouds (`r = 88..112 m`) and outer vista hills (`r = 55..222 m`) write real `linearDepth < uFar * 0.85`. Gate raymarch distance and gain with `skyCloudBlend`:
   ```glsl
   float isSky = step(uFar * 0.85, linearDepth);
   float skyCloudBlend = max(isSky, smoothstep(55.0, 80.0, linearDepth));
   float maxDist = mix(42.0, 34.0, skyCloudBlend);
   float marchDist = mix(min(surfaceDist, 42.0), 34.0, isSky);
   marchDist = min(marchDist, maxDist);
   // ... after 24-step IGN raymarch:
   float skyScale = mix(1.0, 0.34, skyCloudBlend);
   vec3 volLight = uBeamColor * (accumScatter * phase * uScatterStrength * skyScale);
   ```
4. **Estate-Centered `±24.5 m` Shadow Frustum (`skyAndLighting.ts`):** Set `frustum = 24.5` (`left = -24.5, right = 24.5, top = 24.5, bottom = -24.5`, `near = 2.0`, `far = 92.0`, `mapSize = 2048×2048`) with `sunLight.target.position.set(-1.6, 0.9, -6.2)` centered over the full architectural + agricultural footprint, and feather `frustumXY = smoothstep(0.98, 0.84, max(abs(sUvZ.x * 2.0 - 1.0), abs(sUvZ.y * 2.0 - 1.0)))` in `VOLUMETRIC_FRAG`.

---

## 9. Separated-FBO Plum Contact AO, `gl_FragColor.a` Semantics & Filmic Finish

### `gl_FragColor.a` Channel Semantics in `sceneTarget` (`RGBA16F`)
`ContactAOShader` reads `tSceneColor` (`RGBA16F`) and `tDepth` (`sceneTarget.depthTexture`) and executes `if (centerD <= uFar * 0.85 && base.a >= 0.6)`:
- **`base.a >= 0.6` (`1.0` default PBR masonry/plaster/roofs/timber/cobbles/soil/mud, `0.94–0.95` meniscus water, `0.88` outbuildings, `0.85` R15 villagers, woodland birds/rabbits/squirrels, & GLB farm livestock):** Evaluates 12 symmetric paired samples (`+off`, `-off`) along an IGN-rotated golden-angle spiral (`2.3999632 rad`) with silhouette range rejection (`smoothstep(0.85, 0.08, abs(centerD - dSample))`), tinting crevices toward **warm lavender-plum (`#3b263e`)** (`mix(base.rgb, base.rgb * uAoColor * 1.55, occ)`).
- **`base.a == 0.25` (`< 0.6` Contact-AO Skip):** Written by `270k`-blade meadow grass, gouache tree/shrub leaf cards & distant trunks, 3D *Hedera*/*Vitis* leaves & grape clusters, *Hortus* vegetables, instanced grain/stubble/arable weeds, **4-wing butterflies, foraging honeybees, curling hearth/forge/oven smoke puffs, the `r = 53..176 m` 3D outer vista skirt, distant 3D vista landmarks, AND all `3` concentric 2.5D parallax hill/mountain rings (`r = 162, 192, 222 m`)**. Skips Contact AO 100% cleanly (zero dark cutout rings or mountain-crest contours!) while still receiving the 9-tap depth-aware bilateral volumetric sunbeam composite (`exp(-abs(cBilatD - sampleD) * 1.8)`) immediately afterward in `ContactAOShader`!

### `DioramaFinishShader` (Tilt-Shift + Rational Filmic Curve)
1. **Miniature Tilt-Shift Blur:** Horizontal focus band centered at `vUv.y = 0.49`; upper sky/treetops and lower foreground grass blur smoothly via a 12-tap highlight-weighted golden-angle bokeh disk (`blurFactor = smoothstep(0.23, 0.52, abs(vUv.y - 0.49)) * uTiltShift`).
2. **Warm Rational Filmic Curve (`filmicTinyGlade`):** Compresses bright golden-hour highlights cleanly without muddy ACES orange-shift, applies a `1.12x` painterly chroma boost around Rec.709 luminance, encodes sRGB (`pow(..., 1.0 / 2.2)`), and frames the diorama with a gentle `0.76..1.0` corner vignette.
