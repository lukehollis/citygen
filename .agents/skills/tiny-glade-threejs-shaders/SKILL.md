---
name: tiny-glade-threejs-shaders
description: >-
  Procedural Three.js / WebGL shaders, lighting, volumetric god rays, and post-processing for Tiny Glade-style 3D miniature dioramas: multi-rock/brick masonry, smooth limewash plaster, gradated terracotta and slate roofs, aged timber, forged iron, 3D bryophyte moss velvet, 9-layer anchor-driven micro-weathering, calm shoreline-meniscus & swimmer Kelvin V-wake water, bloom-safe hearth/forge embers, Dusk-only diamond-leaded windows, 255m/330m vista-synchronized sky & volumetric rigs, and FBO-safe alpha-gated plum Contact AO + tilt-shift filmic tone mapping. Use whenever shading, lighting, weathering, or post-processing a stylized diorama or architectural scene in Three.js.
---

# Tiny Glade Three.js Shaders, Weathering & Atmosphere

Transform exported Blender architecture (`scene.glb` + `scene_anchors.json`) and procedural countryside estates into a sunlit, tactile, hand-painted *Tiny Glade* miniature diorama in Three.js using zero external PBR texture maps. Every mineral grain, kiln temperature shift, lichen ring, rising-damp salt line, swimmer Kelvin V-wake meniscus, breathing forge coal, cloud puff, crepuscular sunbeam curtain, and plum contact shadow is synthesized procedurally in WebGL shaders.

## Included Modules & References

- **[references/glsl_materials_water_and_postfx.md](./references/glsl_materials_water_and_postfx.md):** Deep technical reference for Mikkelsen screen-space derivative bump mapping, the 6 geological stone/brick micro-structures, eaves-to-ridge roof gradation, all 9 anchor-driven micro-weathering layers, calm well water + **coupled 8-swimmer Kelvin V-wake pond meniscus shaders (`uSwimmers` + `uWaterClipY`)**, **bloom-safe hearth/forge/oven ember shading (`<= 0.85–1.45`)**, Dusk-only leaded windows, **`255 m / 330 m / 24.5 m` camera-sky-volumetric-shadow synchronization**, **`gl_FragColor.a` Contact-AO channel semantics**, and warm diorama filmic tone mapping.
- **[references/volumetric_light_and_godrays.md](./references/volumetric_light_and_godrays.md):** Complete GLSL & TypeScript architecture for *Tiny Glade*'s dual-layer crepuscular lighting: half-resolution 3D `sunLight.shadow.map` IGN-raymarched volumetric scattering + 9-tap depth-aware bilateral upsample, Fresnel-feathered `pow(|N·V|, 2.35)` open-cylinder 3D sunbeam curtains, and deterministic `Freeze`-safe sunlit woodland pollen motes.
- **[examples/tgMaterialEnhancer.ts](./examples/tgMaterialEnhancer.ts):** Drop-in `enhanceTinyGladeScene(gltfScene, anchors, options?)` (and `loadAndEnhanceTinyGladeGLB`) wiring `_tg_detail -> aTgDetail`, `uMatType 1..6` `MeshStandardMaterial.onBeforeCompile` shaders, calm meniscus water, and Dusk-only casement windows.
- **[examples/tgSkyAndLighting.ts](./examples/tgSkyAndLighting.ts):** Drop-in `createTinyGladeAtmosphere(scene, lanternPositions, options?)` building the painterly sky dome, 165-lobe instanced 3D cumulus cloud ring, cached `2048x2048` directional sun shadow rig, sky-lavender/warm-earth hemisphere fill, opposite-azimuth bounce light, and flickering oil-lantern point lights across continuous `timeOfDay` (`0..1`).
- **[examples/tgPostPipeline.ts](./examples/tgPostPipeline.ts):** Drop-in `createTinyGladePostPipeline(renderer, scene, camera, width, height, dpr, options?)` implementing separated-FBO warm plum Contact AO (`#3b263e`), half-res shadow-marched volumetric god rays, restrained bloom (`threshold = 0.95`), miniature tilt-shift depth-of-field, and TonyMcMapface/AgX-style warm filmic tone mapping.

---

## 1. The `_tg_detail -> aTgDetail` Vertex Attribute Contract

Every architectural mesh exported from Blender (`export_attributes=True`, `export_vertex_color="NONE"`) stores a `FLOAT_VECTOR` (`vec3`) vertex attribute named `_tg_detail`. Because `GLTFLoader` may expose custom attributes as `_tg_detail`, `_TG_DETAIL`, or `tg_detail`, **always normalize the attribute name to `aTgDetail` on traversal** (with a safe `(0.5, 0.5, 0.0)` fallback buffer so un-tagged meshes never trigger WebGL attribute binding errors):

| Channel | GLSL Extraction | Meaning & Blender Encoding Contract |
| :--- | :--- | :--- |
| `aTgDetail.x` | `float pieceHash = vTgDetail.x;` | Deterministic `[0, 1]` per-stone / per-tile / per-plank random hash. Decorrelates 3D noise lookup (`pPiece = vTgWorldPos + pieceOff(pieceHash)`) so adjacent blocks never share continuous grain, and varies window-pane ripple & hearth flicker phase. |
| `floor(aTgDetail.y)` | `int subType = int(floor(vTgDetail.y + 0.0005));` | Integer sub-material selector: rock/brick geological species (`0..5`), water basin ID (`0` = primary well/fountain with rare droplet ring, `1+` = calm trough/canal), or window lit-room flag (`1` = warms at Dusk, `0` = stays dark). |
| `fract(aTgDetail.y)` | `float gradT = fract(vTgDetail.y);` | Normalized `[0.002, 0.996]` macro structural gradient (**clamp strictly inside `(0, 1)` in Blender** so `fract()` never wraps `1.0 -> 0.0`!): `0 -> 1` from roof eaves to ridge, wall base to eaves, moss cushion base to crown, or water basin center (`0`) to stone rim (`1`, `vEdgeProx`). |
| `aTgDetail.z` | `float edgeMask = clamp(vTgDetail.z, 0.0, 1.0);` | Bevel & rim mask: `1.0` on outer chamfered block/tile edges, window sills, and pot rims; `0.0` on `bmesh.ops.poke` face centers. Drives pale hand-chiseled arris wear, recessed mortar crevice darkening, and rain-drip streaks under sills. |

---

## 2. Procedural Material Classes (`uMatType 1..6`), Water, Windows & Embers

`enhanceTinyGladeScene` classifies each `MeshStandardMaterial` by name and injects multi-scale 3D procedural albedo, roughness modulation (`tgRoughDelta`), and screen-space derivative relief (`tgBumpScale`) via `onBeforeCompile`:

| `uMatType` | Material Name Matchers | Base PBR Setup | `tgBumpScale` | Signature Procedural Features |
| :---: | :--- | :--- | :---: | :--- |
| **`1`** | `Plaster`, `Socle`, `Stucco`, `Daub`, `Shikkui`, `Limewash` | `roughness >= 0.87`, `envMapIntensity = 0.58` | **`0.0035`** | Silky matte limewash clouding, warm sub-eave ochre patina, rain-wash drip streaks, capillary rising damp (`y < 0.44 m`), wavy chalky salt tide-line, localized hairline craquelure patches, chimney soot. |
| **`2`** | `Stone`, `Rock`, `Brick`, `Mortar`, `Cobble`, `Ashlar`, `Quoin` | `roughness >= 0.87`, `envMapIntensity = 0.58` | **`0.0085`** (`0.009` mortar) | 6 geological rock/brick species (`subType 0..5`) + recessed sandy pozzolana mortar (`uIsMortar = 1`), chiseled pale bevel wear, foot-polished cobble centers vs. mossy cracks, concentric *Xanthoria*/*Parmelia* lichens, well/trough wet splash. |
| **`3`** | `Roof`, `Terra`, `Tile`, `Slate`, `Shingle`, `Kawara`, `Pot`, `Dolia` | `roughness >= 0.87`, `envMapIntensity = 0.58` | **`0.0075`** | Per-tile kiln/quarry shift, macro `gradT` eaves-to-ridge gradation (warm terracotta or cool weathered slate/*kawara*), down-slope channel rain streaks, overlap lip wear, roof lichens, ground-vessel hard-water salt bloom. |
| **`4`** | `Timber`, `Wood`, `Shutter`, `Door`, `Vine`, `Rope`, `Log` | `roughness >= 0.87`, `envMapIntensity = 0.58` | **`0.0140`** | Warped 3D growth-ring grain & fine wood fibers, pale worn timber arrises, sun-silvered UV driftwood patina (`#a49c8e`) on lower ends (`y < 0.48 m`) and sun-baked top edges. |
| **`5`** | `Moss`, `Bryophyte`, `Turf` | `roughness >= 0.94`, `metalness = 0.0`, `envMap = 0.48` | **`0.0120`** | Deep olive-umber base (`#263f17`) to forest-moss crown (`#4b7027`–`#668530`), `165 Hz` spore-tuft micro-bump, and grazing golden-chartreuse (`#aac74e`) bryophyte velvet rim in `<normal_fragment_maps>`. |
| **`6`** | `Iron`, `Metal`, `Copper`, `Lead`, `Bronze` | `roughness 0.56..0.74`, `metalness >= 0.65`, `envMap = 0.72` | **`0.0100`** | Hammer-peened forged relief, warm oxidized rust-umber crevice pockets, underside verdigris patina (`#548672`), and burnished low-roughness outer arris highlights. |

Special shaders & coupled surface systems:
- **Architectural & Pond Meniscus Water (`Water`, `Well_Water`, `Piscina`, `Trough`):** Calm gouache cerulean/olive-jade `ShaderMaterial` (`alpha = 0.94–0.95`) with shoreline `vEdgeProx` wet shadow tuck (`-15%` to `-16%`), crisp pale-aqua meniscus foam, rare `12.5 s` well droplet (`vBasinId == 0`), **and live 8-swimmer Kelvin V-wake + concentric breast ripples** (`uSwimmers[8]`, `uSwimmerDirs[8]`) driven by `farmAnimals.getPondSwimmers()` coupled with **`uWaterClipY`** (`if (vAnimalWorldPos.y < uWaterClipY) discard;`) on submerged ducks/geese (`castShadow = false`).
- **Bloom-Safe Hearth, Forge & Bread-Oven Embers (`Fabrica_Forge_Embers`, `Furnus_Coals`):** Dark-charred coal albedo (`#6b2810`–`#732c12`, `roughness = 0.76–0.78`) + breathing cherry-orange emissive (`#dd5b16`–`#e2681c`) keeping standard coal luminance **`<= 0.85` linear RGB** (strictly below `UnrealBloomPass` threshold `0.95`!) and heated iron bars **`<= 1.45`**, paired with short-range (`2.5–2.7 m`, `decay = 2.0`) warm `PointLight`s scaled by `atmo.lanternFactor` at Sunset/Dusk.
- **Casement Windows (`WindowGlow`, `Facade_Glow`, `WindowGlass`, material `Window`):** Diamond-leaded antique glass `ShaderMaterial` — dark slate-plum sky sheen all day and sunset (`uTimeOfDay <= 0.80`), warming gently to non-blooming honey-ochre (`<= 0.76` linear) strictly at Dusk (`uTimeOfDay > 0.80`) when `vLitRoomFlag > 0.5`.
- **Cloth / Laundry / Bunting (`Cloth`, `WashingLine`, `Bunting`, `Banner`):** Vertex wind-sway displacement pinned along its upper attachment line.
- **City Counterfactual Spatial Field Channels (`tinyGladeCityMaterials.ts`):** `createTinyGladeCityMaterial` and `createTinyGladeGroundMaterial` reserve `uRealityActive`, `uRealityBounds`, `uRealityTexA` (`R=burning`, `G=scorchRuin`, `B=disrepair`, `A=underConstruction`), and `uRealityTexB` (`R=invaded`, `G=plague`, `B=prosperity`) gated behind `if (uRealityActive > 0.5)`. Keep `uRealityActive = 0` on canonical baseline (zero extra texture reads, 100% identical look) and preserve these hooks whenever updating city building or ground shaders (see `tiny-glade-counterfactual-realities`).

---

## 3. Crepuscular Volumetric Light Rays & Vista Depth Synchronization

Authentic *Tiny Glade* estates combine **dual-layer crepuscular lighting** (see **[references/volumetric_light_and_godrays.md](./references/volumetric_light_and_godrays.md)**) with a **synchronized `360°` vista depth & shadow envelope**:

1. **Camera / Sky / Volumetric / Shadow Depth Synchronization (`255 m / 330 m / 24.5 m`):**
   - **`skyGeo = 255 m` & `camera.far = 330 m`:** Expand the sky dome to `SphereGeometry(255, 48, 32)` and `PerspectiveCamera.far` to **`330 m`** so the `r = 53..176 m` 3D valley skirt and `r = 162, 192, 222 m` 2.5D parallax hill rings sit strictly inside `skyGeo`, never clip at max `52 m` orbit setback (`52 + 255 = 307 m < 330 m`), and keep sky dome depth cleanly above `uFar * 0.85` (`280.5 m`).
   - **`VOLUMETRIC_FRAG` `skyCloudBlend` (`postprocessing.ts`):** Because `88..112 m` 3D cumulus clouds and `55..222 m` vista hills write real `linearDepth < uFar * 0.85`, compute **`skyCloudBlend = max(isSky, smoothstep(55.0, 80.0, linearDepth))`** to taper raymarch `maxDist` (`42.0 -> 34.0 m`) and output `skyScale = mix(1.0, 0.34, skyCloudBlend)` — keeping foreground sunbeams rich (`24` IGN quadratic steps, `0.32 + 0.68 * HG(g = 0.68)` phase, `sunPerp` striated shaft mask) while keeping distant clouds, aqueducts, and mountain rings crystal-clear!
   - **Estate-Centered `±24.5 m` Orthographic Shadow Frustum (`skyAndLighting.ts`):** Expand `sunLight.shadow.camera` `left/right/top/bottom` from `±18.5 m` (single cottage) to **`±24.5 m`** (`near = 2.0`, `far = 92.0`, `2048×2048`, `sunLight.target.position` centered on the combined villa + farmyard centroid `(-1.6, 0.9, -6.2)`), and feather `frustumXY = smoothstep(0.98, 0.84, max(|ndcX|, |ndcY|))` in `VOLUMETRIC_FRAG` so zero shadow-box borders ever show.
2. **Fresnel-Feathered 3D Sunbeam Curtains & Deterministic Woodland Pollen Motes (`volumetricLight.ts`):**
   - `10–16` open-ended tapered cylinders (`CylinderGeometry(0.55, 1.15, 1.0, 24, 1, true)`) aligned to `atmo.sunDirection` with adjugate world normals + `pow(abs(dot(N, V)), 2.35)` Fresnel, top/ground/camera-proximity feathering, and `~150` `Freeze`-safe `#ffe8b8` pollen motes.

---

## 4. `gl_FragColor.a` Channel Semantics & Critical Anti-Patterns

### Authoritative `gl_FragColor.a` Contract (`RGBA16F` `sceneTarget` -> `ContactAOShader`)
Render the 3D scene into a dedicated offscreen `RGBA16F` `sceneTarget` with its own `THREE.DepthTexture` (never attached to `EffectComposer` ping-pong FBOs — **zero WebGL2 FBO feedback loops!**). `ContactAOShader` gates warm lavender-plum (`#3b263e`) 12-sample screen-space Contact AO via `if (centerD <= uFar * 0.85 && base.a >= 0.6)`:

| `gl_FragColor.a` | Scene Systems Writing This Alpha | Post-Processing Behavior in `ContactAOShader` |
| :---: | :--- | :--- |
| **`>= 0.6`** (`1.0`, `0.94–0.95`, `0.88`, `0.85`) | Architectural masonry, plaster, roofs, cobbles, timber, soil, mud (`1.0`); outbuildings (`0.88`); meniscus water (`0.94–0.95`); R15 villagers, woodland birds/rabbits/squirrels, & GLB farm livestock (`0.85`) | **Receives `#3b263e` Contact AO:** Grounds mortar joints, timber eaves, wheels, character shoes, and livestock hooves against cobblestones and grass. |
| **`0.25`** (`< 0.6` Skip!) | `270k`-blade meadow grass, gouache tree/shrub leaf cards & vista trunks, 3D *Hedera*/*Vitis* leaves & grapes, *Hortus* crops, instanced grain/stubble/wildflowers, **butterflies, foraging honeybees, curling smoke puffs, `r = 53..176 m` 3D vista skirt, distant 3D landmarks, AND `r = 162, 192, 222 m` 2.5D hill silhouette rings** | **Skips Contact AO Cleanly:** Zero dark `#3b263e` SSAO contour halos around leaf cutouts, thin insect wings, smoke, or distant mountain crests (while still receiving bilateral volumetric sunbeams right afterward!). |

### Additional Non-Negotiable Shader Rules
- **Zero Cellular Voronoi Rock Craters, Discrete 6-Swatch Kiln Roof Mosaic & Silky `<= 0.0035` Plaster Bump:** Never use isotropic 3D Voronoi `F1` dimples on stone (looks like moon craters under `14.5°` golden-hour sun), never lerp russet->ochre inside a single tile (which averages to uniform maroon from afar — assign discrete 6-swatch kiln colors per whole *tegula*/*imbrex*!), and never use `tgBumpScale > 0.005` on plaster (creates gritty stucco noise). Use `subType 0..5` geological FBM/vein/bedding structures and `0.0035` plaster relief.
- **Feathered Gouache Billboard Smoke & Zero Idle Pond Bullseyes:** Never render chimney/oven smoke as hard-edged 3D spheres/icosahedra (`Outbuildings_Smoke_Wisps`) — always use radial-feathered soft gouache billboards (`gl_FragColor.a = 0.25` in Contact AO). Never emit continuous `sin(d * 34.0)` bullseye target rings around idle pond waterfowl — gate subtle FBM-broken Kelvin V-wakes strictly to active gliding (`speed > 0.06`) with `skyReflect <= 0.34` over a jewel cerulean-jade basin.
- **Bloom-Safe Coals (`<= 0.85–1.45` vs. `0.95` Threshold) & `uWaterClipY` Submersion:** Never set uncapped `emissiveIntensity > 2.0` on forge/oven coals (blows out into neon-white fireballs); pulse linear coal RGB `<= 0.85` (`<= 1.45` iron bar peak) + local `PointLight`s. Always clip swimming ducks/geese via `if (vAnimalWorldPos.y < uWaterClipY) discard;` paired with `uSwimmers[8]` Kelvin V-wakes.
- **On-Demand `2048×2048` Shadow Caching & Single Filmic Curve:** Set `sunLight.shadow.autoUpdate = false` (updating `needsUpdate = true` when sun key changes) and `renderer.toneMapping = THREE.NoToneMapping` so `DioramaFinishShader` applies a single warm rational filmic curve.

---

## 5. Minimal Integration Workflow & Tooling Hygiene

Always run JS/TS verification via **`pnpm`** (`pnpm exec tsc --noEmit`) and Python helper scripts via **`uv run`** — with **zero Python `try/except`** and **zero mock or fake data**.

```ts
import * as THREE from "three";
import { createSkyAndLighting } from "./skyAndLighting";
import { loadAndEnhanceRomanVilla } from "./villaEnhancer";
import { createVolumetricLight } from "./volumetricLight";
import { createTinyGladePostPipeline } from "./postprocessing";

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping; // Handled once in DioramaFinishShader
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
// Synchronized with skyGeo (r = 255 m) & 3-layer vista rings (r = 162, 192, 222 m):
const camera = new THREE.PerspectiveCamera(38, width / height, 0.25, 330);

const villa = await loadAndEnhanceRomanVilla(scene);
const atmoRig = createSkyAndLighting(scene, villa.anchors.lanterns); // skyGeo=255m, shadow frustum=±24.5m
const volumetrics = createVolumetricLight(scene, villa.anchors);
const post = createTinyGladePostPipeline(renderer, scene, camera, width, height, dpr);

function animate(elapsed: number) {
  atmoRig.update(0.76, -138, elapsed); // 0.76 = Hero Golden Sunset
  villa.update(elapsed, 1.0, atmoRig.state);
  // Couple live duck/goose swimmers into the pond Kelvin V-wake meniscus shader:
  cropFields.update(elapsed, 1.0, atmoRig.state, farmAnimals.getPondSwimmers());
  volumetrics.update(elapsed, atmoRig.state, 1.0);
  post.update(camera, 0.42, {
    sunLight: atmoRig.sunLight,
    atmo: atmoRig.state,
    elapsed,
    sunbeamsIntensity: 1.0,
  });
  post.render();
}
```

---

## Mandatory Comprehensive Art & Visual Review Gate (NEVER Stop Early)

**NEVER declare shader, lighting, or post-processing work done after `pnpm exec tsc --noEmit` passes or after checking a single `Sunset` screenshot!** Every shader or atmosphere update MUST pass a multi-preset, `360°` + macro visual audit in the live browser before completion:

1. **All 4 Time-of-Day Presets (`Morning`, `Midday`, `Sunset`, `Dusk`) + `Sun Compass` / `Sunbeams` Sweep:**
   - Capture and inspect all four presets (`Freeze` ON, `0` WebGL/console errors):
   - **Casement & Distant Villa Windows:** Verify dark slate-plum sheen across `Morning`, `Midday`, and `Sunset` (`0` glowing daytime yellow panes!), warming gently to non-blooming honey-ochre strictly at `Dusk`.
   - **Vista-Synchronized Volumetrics (`255 m / 330 m / 24.5 m`):** Orbit `360°` and sweep `Sunbeams` (`0% -> 100% -> 200%`) — confirm `skyCloudBlend` keeps `88..112 m` clouds and `162..222 m` horizon rings crisp with **zero** rectangular `±24.5 m` shadow-frustum edges, **zero** `camera.far` sky clipping, and **zero** cylinder lines.
   - **Bloom-Safe Hearth, Forge & Bread-Oven Embers:** Inspect *fabrica* forges, *furnus* bread ovens, and oil lamps up close at `Midday` and `Dusk` — confirm tactile char-and-cherry-amber coals (`<= 0.85–1.45` linear) + warm Sunset/Dusk `PointLight` pools with **zero** neon-white `UnrealBloomPass` fireballs.
2. **Macro `1.5–3.5 m` Material, Kelvin V-Wake Pond & `alpha` Contact-AO Audit:**
   - **Masonry, Plaster & Moss:** Verify 6 distinct geological stone/brick micro-structures (`0` uniform Voronoi craters!), silky `0.0035`-bump limewash plaster, pale `edgeMask` arris wear, and chartreuse grazing moss velvet.
   - **Swimmer Kelvin V-Wake & `uWaterClipY`:** Confirm swimming ducks/geese clip cleanly at `uWaterClipY` (`0` visible underwater feet) and trail live concentric breast ripples + `~22.8°` Kelvin V-wake chevrons inside the pond meniscus rim.
   - **`gl_FragColor.a` Contact-AO Semantics (`360°` Orbit):** Verify rich `#3b263e` contact shadows under masonry, villagers, and livestock (`alpha >= 0.6`) and **zero** dark outlines around grass, crops, butterflies, honeybees, smoke puffs, OR **distant 2.5D hill silhouette rings** (`alpha = 0.25`).
    - **Procedural Vertex Color Linearization & `aLife` Canopy Shadow Gating:** Always convert hex sRGB strings via `parseLinear()` before writing `color` buffers in `TgGeoBuilder` (`tgGeometryKit.ts`) — raw sRGB hex bytes wash out colors in WebGL linear workflow — verify outward quad winding on procedural `cylinder()` sides, emit explicit `aMatClass`, and gate foliage canopy shadow shaders on `aLife` (`livingNature.ts` / `propLayer.ts`) so out-of-era instances never cast phantom shadows onto the ground.
3. **Mandatory Fix-and-Reverify Loop:** Fix any shader seam, Contact-AO halo, daytime glowing window, ember blowout, or FBO warning in GLSL/TypeScript and re-verify across all 4 presets before declaring done!

## City-Scale Note (`/rome` and every procedural city)

The plum contact tint (`#3b263e`), ringed lichens and plum belly bounce above are tuned for the villa diorama, a scene a few tens of metres wide. Over a city's squares and roofscape the same recipes stack into a lavender cast, polka-dot walls and one orange mass. For the city materials (`tinyGladeCityMaterials.ts`, `tinyGladeCityPostPipeline.ts`, `smoke.ts`, `livingNature.ts`, `nightGlow.ts`, and the lights in `scene.ts`) the grade, the weathering grammar and the gates of `tiny-glade-city-art-direction` govern:
- **Zero plum Contact AO or sunset violet cast by day:** keep `aoDayColor` warm umber (`#3a332a`, `R >= G >= B`), night AO/sky/ground/bounce cobalt-teal (`G > R`), neutral-warm sunset cloud undersides, and umber wall ground-contact shade.
- **Linear-space restrained smoke:** darken smoke albedo in linear HDR space (`<= 0.42` day, `<= 0.14` night, `alpha <= 0.16`, scale `<= 1.8 m`, never growing at aerial distance, and `Zero/One` alpha blend preserving `sceneTarget.a` for Contact AO).
- **Day-gated botanical SSS & shadow-aware foliage:** multiply every grass/ivy/blossom SSS/backSun boost by `uDay` (zero at night so ivy never glows pale paper-white under `2.38` night exposure), modulate painterly leaf cards by real brush texture depth, and apply the sage shift *after* warm sunlight tinting.
- **Organic robbed paving & textured relief stones:** never use `PAVING.asphalt` (no-op) for close-up `groundRelief.ts` stones and never use unwarped grid `step(h21(floor(...)))` for robbed ruins — use domain-warped organic Voronoi/fBm erosion and rich stone micro-grain.
- **Material-authentic spalling, analytic `tgGradW` relief & wide meadow fade:** branch `PLASTER.tufaRender` (`style == 1.0`, Iron Age wattle-and-daub) to reveal woven mud-and-wattle laths instead of fired red `tgBrickCourses`; add analytic world-space `tgGradW` normal bumps on `MASONRY.brick` mortar joints, `tgPlaster` trowel/craquelure, `PAVING.earth` (`style == 4.0`) ruts/gravel, and robbed ruin paving (`B > 0.01`); keep `GroundSurface.Meadow` blade/tuft fades wide enough to hold texture across `2–200 m` (`bladeFade = gdetail(aa, 2.2)`, `tuftFade = gdetail(aa, 8.5)`); hold crisp daytime chiaroscuro (`contrast = 0.29`, `haze = 0.048`, restrained day `hemiLight`/`ambientLight`) without darkening night; and **always bump `customProgramCacheKey`** on every GLSL change.
- **NaN-proof HDR post-processing:** explicitly guard `isnan()`/`isinf()` in both `ContactAOShader` and `CityDioramaFinishShader` (after `UnrealBloomPass`) so no stray geometry normal can ever black out the viewport, and keep post-pipeline `dayFactor` synchronized with the active seasonal calendar's dawn/dusk curve.
- **Tiny Glade city-scale dusk & night glow (`nightGlow.ts`, `tinyGladeCityMaterials.ts`, `tinyGladeCityPostPipeline.ts`, `crowd.ts`, `sky.ts`):**
  - **Zero daytime overhead & night-only bloom ramp:** Hide `CityNightGlowLayer` meshes and zero pooled `PointLight` intensities when `uNight <= 0.01`; keep `UnrealBloomPass` strictly untouched by day (`dayFactor >= 0.55`: `0.13 / 0.44 / 0.98`) and ramp smoothly at dusk/night (`~0.26 / 0.54 / 0.72`) so lit windows stay crisp while lamps bloom gently.
  - **Latticed dusk/night windows, 3D apertures, oven embers & shimmering water:** Gate `SURF.facade`, `SURF.glass`, baked true-3D vernacular window recesses (`#302a30`/`#302830`), hanging arcade lanterns (`#e8a849`), and oven embers (`#dd682d`/`#e7913e`) strictly on `uNight` (`smoothstep(0.16, 0.78, uNight)`) with crisp dark diamond transennae (`1.0 - lattice * 0.90`) and warm sill spill; shift night water to midnight sapphire-teal with shimmering warm golden urban reflections.
  - **Jewel coronas, grounded pools, hero `PointLight`s & crowd deduplication:** Keep additive glow coronas jewel-sized (`haloR 0.48–0.92 m`, `distGrow <= 1.55`) using `CustomBlending` `Zero/One` alpha so `sceneTarget.a` Contact AO is preserved; ground slope-aligned Gaussian light pools on `walkSurface.heightAt` (`alpha <= 0.34` so cobble joints read through); anchor pooled dynamic `PointLight`s (`distance = 30`, `decay = 1.75`) near camera focus or close-walk foreground midpoint; spatially deduplicate carried NPC lantern pools (`dist² < 28 m²`) and emit glow ONLY on the lantern's amber core (`tg-crowd-lantern-v1`, keeping the bronze hood/handle dark).
  - **GLSL-in-TS template safety:** Never place backticks inside GLSL comments inside JS/TS template strings (causes immediate TS parse failure), and ALWAYS bump `customProgramCacheKey` whenever modifying `onBeforeCompile` shader code.
