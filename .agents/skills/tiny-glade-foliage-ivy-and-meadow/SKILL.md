---
name: tiny-glade-foliage-ivy-and-meadow
description: >-
  Procedural Three.js botanical geometry, 360° 3-layer seamless valley-skirt & periodic horizon vistas, period-authentic archaeobotanical crop ecosystems, wind shaders, and 2D SDF obstacle clearance for Tiny Glade-style dioramas: 10-vertex 3D sculpted cordate Hedera climbing ivy leaves and 5-petal cupped blossoms, pillowy spherical-normal gouache trees and shrubs with invisible shadow proxies, 270k-blade clumped meadow grass with 2-layer traveling FBM wind gusts, raised wattle Hortus beds, staked Vinea vineyards, wind-rippling bearded grain & sunken Piscina ponds, and shared path/wall/footprint clearance fields. Use whenever building stylized foliage, climbing ivy, meadows, crops, trees, terrain, or 360° countryside horizons in Three.js.
---

# Tiny Glade Foliage, 3D Climbing Ivy, Crop Ecosystems & `360°` Seamless Horizon Vistas

Populate *Tiny Glade*-style Three.js dioramas with plush, sunlit, wind-swept botanical life, period-authentic agricultural estates, and `360°` cliff-free countryside vistas that hug masonry bases and Voronoi cobblestones with millimeter precision — zero external foliage textures or heavy `.glb` plant libraries required.

## Included Modules & References

- **[references/botanical_geometry_and_wind.md](./references/botanical_geometry_and_wind.md):** Deep technical guide to `createSculpted3DIvyLeafGeometry`, `createSculpted3DIvyBlossomGeometry`, `createTinyGladeGrassTuftGeometry`, 2-layer traveling FBM wind-gust math, spherical crown normals + invisible shadow-casting `IcosahedronGeometry` canopy proxies, and `0.56–0.72 m` cobble-hugging grass placement.
- **[references/horizon_vista_and_crop_ecosystems.md](./references/horizon_vista_and_crop_ecosystems.md):** Complete production engineering recipes for eliminating square `PlaneGeometry` horizon drop-offs via the **3-layer `360°` countryside vista** (`0.000 m` `r ∈ [55, 58 m]` collar stitch, `|x|,|z| < 68 m` corner guard, Voronoi rural patchwork, `~232` bridging trees + 3D aqueducts/hilltop *villae*, and `r = 162, 192, 222 m` unit-circle-periodic 2.5D silhouette rings with `gl_FragColor.a = 0.25`) plus **period-authentic archaeobotanical crop ecosystems** (wattle *Hortus* beds, *Vinea Jugata* vineyards, bearded *Far*/*Hordeum* grain + *Area* threshing floor, and terrain-carved sunken *Piscina* ponds).
- **[examples/tgClearanceField.ts](./examples/tgClearanceField.ts):** Parameterized 2D signed-distance / weight clearance field (`createGladeClearanceField(config)`) supporting arbitrary `pathPoints`, `wallPolylines`, `solidBoxes`, `solidCircles`, and `courtyardCenter`, plus deterministic `mulberry32` and `fbm2D` helpers.
- **[examples/tgFoliageTextures.ts](./examples/tgFoliageTextures.ts):** Procedural `CanvasTexture` generators (`createBrushLeafTexture`, `createFlowerSpikeTexture`, `createDaintyFloretTexture`, `createSoftPuffTexture`).
- **[examples/tgFloraAnd3DIvy.ts](./examples/tgFloraAnd3DIvy.ts):** Complete drop-in ecosystem (`createTinyGladeWoodlandAndIvy(scene, anchors, clearanceField, options?)`) instantiating sculpted `aGladeWeights` terrain, gouache trees (`oak`, `golden`, `blush`, `pine`, `cypress`), shrubs, `270,000`-blade (`30,000` x `9`-blade) stochastic-wind meadow grass, daisies/clover/buttercup florets, foxglove/lupine spikes + `planterSpots`, 10-vertex 3D sculpted *Hedera* ivy leaves & 5-petal climbing blossoms (`anchors.ivyLeaves`), curling hearth smoke, and sunlit pollen motes.

---

## 1. Shared `SceneAnchors` & Clearance Field Contracts

### `ivyLeaves` & `planterSpots` in `scene_anchors.json`
Blender exports crooked `Y`-forking `#3f2e22` bare-twig woody stems inside `scene.glb` and writes petiole attachment anchors into `scene_anchors.json` (converted via `[bx, bz, -by]`):

```ts
// [px, py, pz, dx, dy, dz, nx, ny, nz, leafSize, ageTip0to1, kind0Leaf1Blossom]
type IvyLeafTuple = [
  number, number, number, // Petiole world position (offset +6..8 mm along wall/stem normal)
  number, number, number, // Unit leaf midrib direction (petiole -> apical tip)
  number, number, number, // Unit outward surface normal (masonry face or twig normal)
  number,                 // Leaf length in meters (0.065..0.145 m; blossoms 0.065..0.090 m)
  number,                 // Growth age along runner: 0.0 = deep olive base -> 1.0 = tender sage-gold tip
  number,                 // 0 = 3D sculpted cordate Hedera leaf, 1 = 5-petal cupped climbing blossom
];
```
- **`planterSpots`:** Array of `[wx, wy, wz, scale]` tuples placing 5-spike floral clusters directly inside BVHTree-verified window flowerboxes (`scale <= 0.35`, linear row) and round courtyard terracotta herb pots (`scale > 0.35`, radial ring).
- **`chimneyTop`:** `[x, y, z]` origin for the 16-puff curling hearth smoke `InstancedMesh` (pass `null` or omit for unheated ruins/bridges).

### Shared 2D SDF Clearance Field (`createGladeClearanceField` + `isInsideAgriculturalClearance`)
Define `pathPoints`, `wallPolylines`, `solidBoxes`, `solidCircles`, `courtyardCenter`, and agricultural plot footprints in **one shared coordinate spec** mirroring the Blender builder and A* NavGrid so:
1. Terrain stays flat (`y = 0`) across building terraces and dips `-2.5..-5.5 cm` along outer Voronoi cobblestone paths so 3D cobbles never float or sink.
2. Trees (`pad = 3.5 m`), shrubs (`pad = 0.75 m`), wildflowers (`pad = 0.42 m`), florets (`pad = 0.35 m`), and grass tufts (`pad = 0.16 m`) never spawn inside walls, stairs, wells, troughs, interiors, raised crop beds, ploughed grain fields, flagstone threshing floors, or sunken ponds.
3. `wallClutterWeight` (`0.18..1.55 m` from `wallPolylines`) automatically concentrates taller lush grass (`1.42x`) and `90%` of foxglove/lupine flower spikes right along stone wall bases.

---

## 2. Seamless `360°` 3-Layer Horizon Vista (Eliminating Square `PlaneGeometry` Drop-Offs)

A `130 × 130 m` (`x, z ∈ [-65, +65 m]`) inner terrain under crisp `THREE.FogExp2(0.0072)` retains **`62%–80%` un-fogged contrast** at `65–97 m` while inner clearing trees stop around `r ≈ 47 m` — exposing a harsh bald mid-air cliff edge against the lower sky dome in `Diorama` and `360°` horizon orbits. Eliminate every terrain drop-off via the 3-layer envelope in **[references/horizon_vista_and_crop_ecosystems.md](./references/horizon_vista_and_crop_ecosystems.md)**:

1. **Layer 1 — Inner `edgeTuck` + `160 × 64` Annular 3D Rolling Valley Skirt (`r = 53..176 m`):**
   - Depress the inner `130 × 130 m` perimeter via `edgeTuck = smoothstep(57.5, 64.5, Math.hypot(x, z)) * 1.45` and surround it with a `160 × 64` polar skirt (`polygonOffset: 1, 2`) starting `-0.08 m` at `r = 53 m`, matching `sampleGladeField(x, z).height` to **`0.000 m` across `r ∈ [55, 58 m]`** with analytical central-difference normals.
   - **Square-Corner Guard (`|x|, |z| < 68 m`) & `-4.6 m` Outer Tuck:** Enforce `y >= gladeH - 1.45 + 0.55` inside `Math.max(|x|, |z|) < 68.0 m` so `r = 91.9 m` tucked square corners never poke above valley dips, and curve `r ∈ [158, 176 m]` down to `-4.6 m` behind Ring A.
   - **Zero-Seam Base Shader -> Voronoi Patchwork:** Run the exact `grassLush / grassWarm / forestMoss` glade formula across `r = 53..64.5 m`, transitioning (`smoothstep(64.5, 81.0, r)`) into domain-warped Voronoi rural parcels (golden *ager* wheat with furrow strokes, silvery olive terraces, ploughed ochre strips, dry-stone hedgerows) and `gl_FragColor.a = 0.25`.
2. **Layer 2 — Bridging Groves (`r = 46..138 m`, `~232` Trees) & Miniature 3D Horizon Landmarks:**
   - Dedicate `~126` trees to the **`r = 46..68 m` bridge band** plus country cypress avenues and outer copses (with explicit sightline corridors), framing valley-saddle multi-arch stone aqueducts (*Aqua Campana*) and hilltop *villae* anchored on **`-2.2 m` retaining plinths** with Dusk-only amber windows (`smoothstep(0.74, 0.90, uTimeOfDay)`).
3. **Layer 3 — Three Concentric `360°` Periodic 2.5D Parallax Hill & Mountain Rings (`r = 162, 192, 222 m`):**
   - Nest all 3 rings inside **`skyGeo` (`r = 255 m`)** and **`camera.far = 330 m`**, sampling ridge crests on the 2D unit circle `(Math.cos(theta), Math.sin(theta))` so `θ = 0` and `θ = 2π` match bit-for-bit (`0` seam!).
   - Clamp `Ring A` strictly `>= skirt(162 m) + 5.8 m` with lower-slope valley-mist cushions, render with **`transparent: false, depthWrite: true`** (zero alpha-sort popping!), and write **`gl_FragColor.a = 0.25`** (`< 0.6` so `ContactAOShader` never traces dark `#3b263e` lines along mountain crests!) across `Morning`, `Midday`, `Sunset`, and `Dusk`.

---

## 3. Period-Authentic Archaeobotanical Crop Ecosystems & Terrain-Carved Ponds

When building historical farmsteads, monasteries, or *villae rusticae* (see **[references/horizon_vista_and_crop_ecosystems.md](./references/horizon_vista_and_crop_ecosystems.md)** for full geometry & GLSL):

- **Strict Pre-1492 Columbian-Exchange Ban:** Never place New World domesticates (tomatoes, maize/corn, potatoes, pumpkins/*Cucurbita* squash, bell/chili peppers, sunflowers, or *Phaseolus* beans) in Old World pre-1492 scenes!
- **Walkable Agricultural Zones:** Build 3D woven hazel-wattle *Hortus* raised beds (`0.90 m` unobstructed cruciform alleys; *Brassica*, *Porrum/Allium* + braided garlic T-rack, tripod-staked *Vicia faba* & *Cicer*, *Rapum*, *Pastinaca*, & violet-plum *Cynara* globe artichokes), staked *Vinea Jugata* vineyard rows (`1.00 m` walkable *antes* alleys, `ablaqueatio` root saucers, `12`-vertex 3D *Vitis* leaves & `16`-berry hanging grape clusters), and instanced bearded *Far* emmer / *Hordeum* barley (`2-layer FBM` golden wind waves, walkable `0.80 m` cut-stubble reaper furrow, tied *mergetes* stooks, `+0.018 m` flush flagstone *Area* threshing floor, and `1.65 m` beehive *meta fenaria* straw stack).
- **Live Terrain Carving for Sunken *Piscina* Ponds:** Depress the live `TinyGladeWoodland` terrain `BufferAttribute` (`carvePondBasinIntoTerrain`, re-checked on Frame 1) by `waterY - 0.045 - depth * bowl` inside `samplePondEllipticalDist < 1.24` and recompute normals so meadow triangles never slice across sunken pond water; line with mossy limestone rim stones, a cleated duck ramp, *Typha* cattails, *Iris*, and V-notched waterlilies leaving a clear central swimming fairway.

---

## 4. Ten Mandatory Botanical, Crop & Horizon Anti-Patterns (Never Ship)

| Anti-Pattern | Why It Breaks the *Tiny Glade* Look | Mandatory Solution in This Skill |
| :--- | :--- | :--- |
| **1. "Green Caterpillars" (Spline-Stamped Multi-Leaf Cards)** | Stamping multi-leaf sprite cards evenly along a curve creates fuzzy, tubular green caterpillars that bury the woody vine structure. | Model bare crooked `Y`-forking `#3f2e22` woody twigs in Blender and instance **individual 10-vertex 3D cordate leaves** (`createSculpted3DIvyLeafGeometry`) by petiole so woody bark peeks through between discrete 3D leaves. |
| **2. Mathematical `cos/sin` Barber-Pole Post Coils** | Wrapping pergola posts or columns with `x = r*cos(k*y), z = r*sin(k*y)` reads immediately as procedural programmer art. | Climb posts via irregular, crooked woody stems hugging 1–2 faces of the timber/stone shaft with asymmetric side forks and hanging rafter tendrils. |
| **3. Flat Billboard Ivy Blobs** | Camera-facing quads shear off walls during orbit, clip perpendicularly into stone chamfers, and cast flat rectangular shadows. | Orient solid 10-vertex V-folded 3D leaves via `basisMat.makeBasis(cross(d, n), d, n)` flush (`+8 mm`) to the wall/stem normal; flutter around local petiole `(0,0,0)`. |
| **4. Uniform Global Sine-Wave Grass & Grain** | Displacing grass or wheat with `sin(uTime + pos.x)` makes the entire field sway in robotic underwater lockstep. | Layer (a) decorrelated per-tuft/per-stalk micro-sway, (b) **2-layer traveling 2D FBM wind-gust pockets** (`smoothstep`), and (c) gust-gated rapid tip/awn flutter + arc-length `-y` sag. |
| **5. Bare Dirt Moats Around Cobbles or Grass Inside Crops** | Clearing grass `> 1.1 m` from cobbles leaves a bare dirt trench, while missing crop clearance lets grass poke through raised loam beds and flagstones. | Set cobble clearance to **`0.56–0.72 m`** (`0.28 m` feather + mossy `#47662b` verge) and exclude wild meadow grass via `isInsideAgriculturalClearance`. |
| **6. Black Foliage Backfaces & Cutout Contact-AO Halos** | `DoubleSide` PBR ribbons flip geometric normals black against the sun, while `alpha >= 0.6` draws dark SSAO contours around leaves and stalks. | Blend/override `<normal_fragment_begin>` toward upward view-space `vUpViewNormal` and output **`gl_FragColor.a = 0.25`** on all grass, crops, vines, and foliage. |
| **7. Sharp Square `PlaneGeometry` Drop-Offs & Un-Guarded `91.9 m` Corners** | Under `FogExp2(0.0072)` (`62%+` contrast at `65 m`), square terrain edges form mid-air cliffs, and diagonal `91.9 m` corners poke above valley dips. | Tuck inner square edges `-1.45 m` (`57.5..64.5 m`), stitch an `r = 53..176 m` 3D skirt (`0.000 m` at `55..58 m` + `|x|,|z| < 68 m` corner guard + `-4.6 m` outer tuck), bridge `46..138 m` with groves, and add `162/192/222 m` periodic 2.5D rings. |
| **8. `1D fbm(theta)` Ring Tears or `alpha = 1.0` Mountain Outlines** | `1D` angular noise tears at `θ = 0/2π`, while `alpha = 1.0` causes `ContactAOShader` to draw `#3b263e` outlines along distant ridges. | Sample ridge crests on the unit circle `(cos θ, sin θ)` (`transparent: false, depthWrite: true`) and output **`gl_FragColor.a = 0.25`** (`skyGeo = 255 m`, `camera.far = 330 m`). |
| **9. Columbian-Exchange Crops in Pre-1492 Old World Scenes** | Tomatoes, maize, potatoes, pumpkins, or chili peppers break Roman, Medieval, or Gothic historical immersion immediately. | Model strictly period-verified Old World archaeobotany (*Brassica*, *Porrum/Allium*, *Vicia faba*, *Cicer*, *Rapum*, *Cynara*, *Vitis*, *Far* emmer, *Hordeum* barley). |
| **10. Uncarved Sunken Ponds & Blocked Crop Alleys** | Flat `PlaneGeometry` triangles slice across sunken pond water, and `< 0.5 m` bed gaps trap A* villager agents. | Carve the live terrain `BufferAttribute` (`carvePondBasinIntoTerrain`) and maintain `0.90 m` *Hortus* alleys, `1.00 m` *Vinea* alleys, and `0.80 m` reaper furrows. |
| **11. Glowing Pale Night Ivy, Oversized 1 m Grass Spikes & Unshadowed Lime City Shrubs** | Un-gated `+ uSunColor * sss` after `<dithering_fragment>` blows night ivy into pale paper triangles; `7–18 cm × 1 m` grass strips and `1.1 m` flower billboards dwarf lanes and skylines; unshadowed painterly shrub cards glow lime-yellow in shadowed streets. | Gate every botanical SSS/backSun boost strictly by `uDay`, keep city grass slender (`<= 0.035 m` wide, `0.14–0.32 m` tall) and wildflowers dainty (`<= 0.42 m` spikes, `<= 0.14 m` florets), modulate shrub cards with real brush leaf depth + street shadow dampening, and apply the sage shift *after* warm sun tinting. |
| **12. Sterile Ruin Courtyards, Hung High-Count Grass Grids & Chunky Solid Hedge Domes** | Blocking all `city.sites` through `s.to` prevents grass/wildflowers from colonizing ruined monuments (`year >= s.ruin`, e.g. 1100 CE Baths); inflating `MAX_GRASS` to `78k` at `1.65 m` stalls headless streaming; emitting `r > 0.4 m` `t: 'dome'` hedges in `gaps.ts` reads as plastic green balls. | Pass `walkSurface` into `CityLivingNatureLayer`, exempt ruined sites (`year >= s.ruin`) from `insideBlockedSite` while grounding ruin tufts via `walkSurface.sample(..., false)` (skipping `ws.blocked || ws.y > gy + 2.2`), keep `MAX_GRASS = 44000` / `innerStep = 1.90 m` with higher tuft counts strictly inside the `dist < 28 m` close ring (`8` tufts/cell), and replace solid garden hedge domes with instanced painterly `shrub` trees + dainty (`r <= 0.26 m`) herb tufts. |

---

## 5. Quick-Start Integration & Tooling Hygiene

Always run JavaScript/TypeScript checks via **`pnpm`** (`pnpm exec tsc --noEmit`) and any Python geometry/anchor scripts via **`uv run`** — with **zero Python `try/except` blocks** (fail fast to expose real bugs) and **zero mock or fake placeholder data**.

```ts
import { createGladeClearanceField } from "./tgClearanceField";
import { createTinyGladeWoodlandAndIvy } from "./tgFloraAnd3DIvy";

const clearance = createGladeClearanceField({
  pathPoints: [
    [-1.45, -0.8], [-0.55, -3.65], [-0.55, -5.18], [-1.85, -10.2], [1.1, -35.0],
  ],
  wallPolylines: [
    [[-5.85, -0.55], [-5.95, -2.45], [-5.1, -4.05], [-2.17, -5.18]],
    [[1.07, -5.18], [2.65, -5.02], [4.35, -4.15], [5.05, -2.55]],
    [[-4.7, -0.45], [1.9, -0.45]],
  ],
  solidBoxes: [
    { minX: -4.75, maxX: 1.95, minZ: -0.55, maxZ: 4.30 },
    { minX: 0.62, maxX: 5.05, minZ: -2.72, maxZ: 3.40 },
  ],
  solidCircles: [
    { x: -5.05, z: 1.65, radius: 2.58 },  // Corner tower
    { x: -1.05, z: -2.42, radius: 0.80 }, // Courtyard well
  ],
  courtyardCenter: [-1.1, -2.5],
});

const flora = createTinyGladeWoodlandAndIvy(scene, anchors, clearance);

// Inside render loop (coupled with RomanBackgroundVista & RomanCropFields when present):
flora.update(elapsed, windStrength, skyRig.state);
```

---

## Mandatory Comprehensive Art & Visual Review Gate (NEVER Stop Early)

**NEVER declare terrain, meadow, crop, foliage, or horizon work done after `pnpm exec tsc --noEmit` compiles or after a single inward-facing courtyard shot!** Every botanical and terrain build MUST pass a full `360°` + `Diorama` + macro visual audit in the live browser before completion:

1. **Full `360°` Horizon Orbit (`0°`, `90°`, `180°`, `270°`) + High-Altitude `Diorama` Drop-Off Sweep:**
   - Switch to the elevated **`Diorama` bird's-eye camera** AND orbit all 4 cardinal azimuths at horizon-grazing pitch across `Sunset`, `Morning`, `Midday`, and `Dusk`:
   - Confirm **ZERO sharp square terrain-edge drop-offs** or poking `r = 91.9 m` square corners anywhere around the glade.
   - Confirm the **`r = 53..176 m` annular 3D valley skirt** (`0.000 m` collar across `r ∈ [55, 58 m]`, `-4.6 m` outer tuck) blends invisibly in both height and sunlit palette with the inner meadow, bridged organically by `r = 46..138 m` groves and `-2.2 m`-plinth landmarks.
   - Confirm **ZERO `0/2π` ring seams** and **ZERO dark `#3b263e` Contact-AO outlines** along the `r = 162, 192, 222 m` 2.5D hill silhouette rings (`gl_FragColor.a = 0.25`, `skyGeo = 255 m`, `camera.far = 330 m`).
2. **Macro `2.0–4.0 m` Botanical, Archaeobotanical Crop & Sunken Pond Inspection:**
   - Zoom close to Voronoi cobblestone verges, raised wattle *Hortus* beds, *Vinea* rows, *Area* threshing flagstones, sunken *Piscina* pond banks, and facades: confirm `0.56–0.72 m` cobble-hugging grass (`0` bare dirt moats), **`0` grass/wildflower blades poking inside interiors, raised beds, flagstones, or carved pond water**, `0` pre-1492 Columbian-Exchange anachronisms, unobstructed `0.90–1.00 m` crop alleys, and discrete 3D *Hedera*/*Vitis* leaves (`0` window intrusions, `0` black backfaces).
3. **Unpaused Wind Gust Check & Fix-and-Reverify Loop:** Capture unpaused frames `4 s` apart confirming traveling 2-layer FBM wind pockets across grass and bearded grain (`0` global sine lockstep) and clean `Freeze` halting. Fix any seam, cliff edge, Contact-AO halo, or foliage intrusion and re-verify before finishing!
