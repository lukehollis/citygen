# Seamless `360°` Horizon Vistas & Period-Authentic Archaeobotanical Crop Ecosystems

Production engineering reference for `tiny-glade-foliage-ivy-and-meadow`, distilled from `foliageAndTerrain.ts`, `romanBackgroundVista.ts`, `farmEstateLayout.ts`, and `romanCropFields.ts`. Use these exact equations, shaders, topology guards, and clearance contracts whenever expanding a finite glade into a `360°` horizon-free miniature world or populating an estate with period-authentic crops, vineyards, grain harvests, and sunken ponds.

---

## Part 1 — Eliminating Sharp Square `PlaneGeometry` Horizon Drop-Offs (`360°` Seamless 3-Layer Vista)

### 1.1 Root-Cause Diagnosis: Why Finite Square Terrains Expose Mid-Air Cliffs Under `FogExp2`

A detailed `130 × 130 m` (`x, z ∈ [-65, +65]`, `200 × 200` segments = `0.65 m` spacing) inner `PlaneGeometry` terrain looks seamless from close inward-facing courtyard angles, yet immediately exposes a **harsh, bald rectangular tabletop cliff** floating against the lower sky dome during `Diorama` bird's-eye views and low-pitch `360°` horizon orbits:

1. **`FogExp2` Leaves `62%–80%` Remaining Contrast at `65–95 m`:** Three.js `THREE.FogExp2(color, density)` computes `fogFactor = 1.0 - exp(-(density * dist)^2)`. With *Tiny Glade*'s crisp sunlit air (`density = 0.0072`):
   - At `dist = 65 m` (cardinal terrain edge from origin): `exp(-(65 * 0.0072)^2) = exp(-0.219) ≈ 0.803` (**`80.3%` un-fogged contrast**).
   - At `dist = 97 m` (viewing the opposite `65 m` edge from a `-32 m` orbit setback): `exp(-(97 * 0.0072)^2) = exp(-0.488) ≈ 0.614` (**`61.4%` un-fogged contrast**).
   Cranking fog density high enough to hide `65 m` (`density > 0.024`) turns the `15–35 m` glade into murky pea soup and destroys golden-hour color saturation.
2. **The `47..65 m` Bald Apron & `91.9 m` Diagonal Square Corners:** Inner woodland trees (`r ≈ 13.8..47.8 m`) and `270,000`-blade meadow grass terminate around `r ≈ 47 m`, leaving an un-forested `47..65 m` outer apron (extending to `r = √(65^2 + 65^2) = 91.92 m` at the 4 square corners) whose straight edges slice sharply across the lower sky (`dir.y < 0`).

Solve this permanently without dense fog via a **synchronized 3-layer `360°` vista envelope** nested inside `skyGeo` (`r = 255 m`) and `camera.far = 330 m`:

| Layer | Radial Span | Geometry & Draw-Call Budget | Visual & Structural Role |
| :--- | :--- | :--- | :--- |
| **Inner Glade Terrain** | `x, z ∈ [-65, +65 m]` | `200 × 200` `PlaneGeometry` (`1` mesh, `receiveShadow = true`) | High-resolution `0.65 m` cobble/terrace/pond bed; tucks smoothly `-1.45 m` across `r = 57.5..64.5 m`. |
| **Layer 1: 3D Valley Skirt** | `r = 53.0..176.0 m` | `160 × 64` polar annular `BufferGeometry` (`1` mesh, `alpha = 0.25`) | `0.000 m` exact stitch across `r ∈ [55, 58 m]`, `|x|,|z| < 68 m` corner guard, rolling foothills, Voronoi agricultural patchwork, `-4.6 m` outer rim tuck. |
| **Layer 2: Groves & Landmarks** | `r = 46.0..138.0 m` | `1` trunk mesh + `1` card `InstancedMesh` (`~232` trees) + `1` merged landmark mesh (`alpha = 0.25`) | Bridges the `46..68 m` tree-edge gap, frames cypress country lanes, and anchors valley-saddle stone aqueducts & hilltop *villae* (`-2.2 m` plinths). |
| **Layer 3: 2.5D Parallax Rings** | `r = 162, 192, 222 m` | `3` open conical-cylinder meshes (`192 × 10` segs each, `transparent: false`, `alpha = 0.25`) | Periodic `(cos θ, sin θ)` ridge silhouettes (`0` seam at `0/2π`), `>= +5.8 m` skirt occlusion, valley-mist cushions, 4-time-of-day atmospheric washes. |

---

### 1.2 Layer 1 — Inner Square `edgeTuck` + Annular `160 × 64` 3D Rolling Valley Skirt (`r = 53..176 m`)

#### Step A: Smoothly Tuck the Inner Square Perimeter (`foliageAndTerrain.ts`)
Keep `y = sampleGladeField(x, z).height` untouched across `r <= 57.5 m`, then smoothly depress all outer vertices (including the `r = 91.92 m` square corners) by **`-1.45 m`**:

```ts
const rCenter = Math.hypot(x, z);
const edgeU = Math.max(0, Math.min(1, (rCenter - 57.5) / (64.5 - 57.5)));
const edgeTuck = edgeU * edgeU * (3.0 - 2.0 * edgeU) * 1.45; // smoothstep(57.5, 64.5, r) * 1.45
posAttr.setY(i, s.height - edgeTuck);
```

#### Step B: Exact `0.000 m` Collar Stitch, Square-Corner Guard & `-4.6 m` Outer Tuck (`sampleVistaSkirtHeight`)
Build the annular skirt across `R_INNER = 53.0 m` to `R_OUTER = 176.0 m` (`ANG_SEGS = 160`, `RAD_SEGS = 64`) using a non-linear radial curve `shaped = 0.28 * vFrac + 0.72 * Math.pow(vFrac, 1.42)` so inner rings match `terrainGeo`'s `~0.65 m` spacing, and enable `polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2` on `skirtMat` so the shadow-receiving inner `terrainMesh` wins cleanly across the coplanar collar:

```ts
function sampleVistaSkirtHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const gladeH = sampleGladeField(x, z).height;

  // 1. Sub-surface entry (-0.08 m at r = 53 m) -> exact 0.000 m match across r in [55.0, 58.0 m]
  const underTuck = -0.08 * (1.0 - smoothstepJS(53.0, 55.0, r));
  if (r <= 58.0) {
    return gladeH + underTuck;
  }

  // 2. Smooth transition into rolling foothills, olive terraces & landmark pads (r = 58..82 m)
  const foothillBlend = smoothstepJS(58.0, 82.0, r);
  const foothillH = sampleRawCampanianFoothills(x, z);
  let y = lerpJS(gladeH, foothillH, foothillBlend);

  // 3. CRITICAL: Square-corner safety guard for the inner 130x130 m plane (|x|,|z| <= 65 m -> r up to 91.9 m!).
  // Prevents tucked square corners (gladeH - 1.45 m) from poking above low coastal-valley dips!
  const boxCoord = Math.max(Math.abs(x), Math.abs(z));
  if (boxCoord < 68.0) {
    const cornerGuard = 1.0 - smoothstepJS(63.5, 68.0, boxCoord);
    const minSafeY = gladeH - 1.45 + 0.55; // Strictly >= +0.55 m above tucked square corner
    if (y < minSafeY) {
      y = lerpJS(y, minSafeY, cornerGuard);
    }
  }

  // 4. Optional subtle depression (-0.08 m) along winding outer country lanes
  y -= sampleSouthRoadWeight(x, z, r) * 0.08;

  // 5. Curve outer rim (r = 158..176 m) down to -4.6 m behind Ring A (r = 162 m, baseY = -9.0 m)
  const rimTuck = smoothstepJS(158.0, 176.0, r);
  return lerpJS(y, -4.6, rimTuck);
}
```

- **Analytical Central-Difference Normals (Zero Shading Crease) & Periodic `2π` Seam:** Force `const theta = ia === ANG_SEGS ? 0.0 : (ia / ANG_SEGS) * TWO_PI` on the seam column, and compute normals analytically from `sampleVistaSkirtHeight(x ± eps, z ± eps)` (`eps = r < 64.0 ? 0.35 : 0.75`) rather than `computeVertexNormals()` so the `r = 55..58 m` stitch has zero Lambertian facet discontinuity.
- **Topographic Landmark & Low-Cloud Co-Design (`sampleRawCampanianFoothills`):** Sculpt topography in tandem with sky and architecture:
  1. Carve a genuine valley saddle (`12.6 m` abutments dipping to `6.75 m` mid-span) directly beneath multi-arch stone aqueducts so tall central piers span a real valley rather than flat ground.
  2. Flatten gentle ridge pads (`1.0 - smoothstepJS(6.2, 22.0, dist)`) at each distant hillside *villa* site.
  3. Depress foothills (`<= 5.4 m`) within `10..26 m` of low-altitude 3D cumulus cloud centers (`LOW_CLOUD_CENTERS` from `skyAndLighting.ts`) so hills never clip into low cloud lobes.

#### Step C: Identical Glade Base Shader (`53..64.5 m`) -> Domain-Warped Voronoi Rural Patchwork (`64.5..172 m`)
To guarantee an invisible material transition at `r = 55..58 m`, `skirtMat.onBeforeCompile` MUST evaluate the **exact same** `grassLush` (`vec3(0.22, 0.40, 0.14)`), `grassWarm` (`vec3(0.35, 0.49, 0.17)`), `forestMoss` (`vec3(0.15, 0.28, 0.12)`), and `vGladeWeights` formula as `terrainMat` inside `r < 64.5 m`, then blend (`patchBlend = smoothstep(64.5, 81.0, rVista)`) into domain-warped 2D Voronoi countryside parcels:

```glsl
vec3 evalCountrysideParcel(vec2 xz) {
  vec2 warp = vec2(
    gFbm2(xz * 0.024 + vec2(3.1, -1.7)),
    gFbm2(xz * 0.024 + vec2(-5.4, 8.2))
  ) * 1.15;
  vec2 p = xz * 0.042 + warp;
  vec2 ip = floor(p);
  vec2 fp = fract(p);

  float d1 = 8.0;
  float d2 = 8.0;
  vec2 bestId = vec2(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 cell = ip + g;
      vec2 jitter = vec2(
        gHash2(cell + vec2(11.3, 47.1)),
        gHash2(cell + vec2(83.7, 19.9))
      ) * 0.78 + 0.11;
      float dist = length(g + jitter - fp);
      if (dist < d1) { d2 = d1; d1 = dist; bestId = cell; }
      else if (dist < d2) { d2 = dist; }
    }
  }
  return vec3(
    gHash2(bestId + vec2(5.2, 13.8)),          // parcelSeed [0, 1]
    gHash2(bestId + vec2(37.4, 91.6)) * 3.14159, // parcelAngle [0, PI] for plough furrows
    d2 - d1                                    // borderDist for dry-stone / hedgerow lines
  );
}
```

- **4 Slope-Aware Countryside Field Archetypes:** Gate arable fields on `slopeFlatness = smoothstep(0.84, 0.96, vWorldNorm.y)` so steep escarpments stay wooded or olive-terraced while flatter valley parcels alternate between **golden *ager* wheat** (`pSeed < 0.28`, directional plough-furrow wave `sin(dot(xz, furrowOrtho) * 3.6 + n1 * 2.2)`), **silvery-sage olive terraces** (`0.28..0.56`), **ploughed ochre fallow strips** (`0.56..0.72`), and **woodland slopes** (`>= 0.72`), separated by subtle dry-stone *maceria* and hedgerow borders (`1.0 - smoothstep(0.018, 0.075, borderDist)`).
- **Outer Valley Mist & Contact-AO Skip:** In `#include <dithering_fragment>`, ramp aerial valley mist across `smoothstep(108.0, 160.0, rOut) * 0.86` toward `mix(uFogColor, evalSkyAtmosphere(...), 0.58 + 0.10 * duskWarmth)` and force **`gl_FragColor.a = 0.25`**.

---

### 1.3 Layer 2 — Bridging Groves (`r = 46..138 m`) & Miniature 3D Horizon Landmarks

1. **Bridging the `46..68 m` Forest-Edge Gap (`~232` Trees in `2` Draw Calls):**
   - Dedicate the first `~126` trees to `r ∈ [46.2, 69.7 m]` (`y = r <= 54.0 ? sampleGladeField(tx, tz).height : sampleVistaSkirtHeight(tx, tz)`) so the outer boundary of the inner glade's trees (`r <= 47 m`) and `270k`-blade grass field merges seamlessly into rolling woodland copses, followed by noise-clustered (`valueNoise2D > 0.36`) regional groves across `r = 67.5..136 m` (e.g., flat-topped umbrella *Pinus pinea* stone pines, double-row Italian cypresses lining winding country roads, silvery olives, and golden oaks).
   - **Sightline Corridor Guard (`isSightlineClearForTree`):** Explicitly reject trees inside country road lanes (`< 2.25 m`), aqueduct arches (`< 9.5 m`) and their primary viewing wedge from the glade, distant *villa* terraces (`< 9.8 m`), and low cloud clusters (`< 12.0 m`).
   - **Batching:** Merge all `232` crooked trunks into `1` indexed `BufferGeometry` and all `11`-card Fibonacci spherical-crown canopy puffs into `1` `InstancedMesh` using the exact wrapped half-Lambert + subsurface crown shader of `foliageAndTerrain.ts` (`gl_FragColor.a = 0.25`).
2. **Miniature 3D Countryside Landmarks (`1` Merged Non-Indexed Mesh, `aSurfMeta = [matKind, aoScale]`):**
   - **Valley-Saddle Stone Aqueduct (*Aqua Campana*, `r ≈ 101..106 m`):** Extrude `12` true 3D semicircular stone arch spandrels (`createArchSpandrelGeometry` with curved barrel-vault intrados + projecting radial voussoir hood rings) atop `13` tapered piers anchored `-1.35 m` into `sampleVistaSkirtHeight(wx, wz)` with end hill-shoulder abutments, travertine stringcourse, *specus* water channel, and terracotta coping.
   - **Hillside Neighboring *Villae Rusticae* (`r ≈ 90..114 m`):** Anchor every distant *villa*, abbey, or farmstead on a **`-2.2 m`-deep dry-stone retaining terrace plinth** (`2.55 m` tall centered at local `y = -1.05 m`) so buildings **never** float on foothill slopes. Tag miniature upper-story windows with `matKind = 3`: dark shuttered slate all day, warming gently to cozy oil-lamp amber only at late Sunset/Dusk (`smoothstep(0.74, 0.90, uTimeOfDay)`), with `gl_FragColor.a = 0.25`.

---

### 1.4 Layer 3 — Three Concentric `360°` Periodic 2.5D Parallax Hill & Mountain Rings (`r = 162, 192, 222 m`)

Wrap the outer valley in `3` concentric open conical-cylinder meshes (`RING_ANG_COLS = 192`, `RING_VERT_ROWS = 10`, inward `conicalTilt = 3.2..4.4 m` from base to crest) nested strictly inside `skyGeo` (`r = 255 m`) and `camera.far = 330 m`:

1. **Unit-Circle `(cos θ, sin θ)` Periodic Ridge Sampling (`0` Seam at `θ = 0 / 2π`):**
   - **Never** sample 1D noise `fbm(theta)` — it produces a vertical cliff step at `θ = 2π`! Map `theta` (`0.0` forced at `ia === RING_ANG_COLS`) onto the 2D unit circle `(ux = Math.cos(theta), uz = Math.sin(theta))` and sample 2D FBM `fbm2D(ux * freq + offX, uz * freq + offZ, octaves)` plus regional landmarks (such as pre-79 CE twin-peaked **Somma–Vesuvius** in Ring C at `r = 222 m`: `vesuviusCone` Gaussian peak + asymmetric *Atrio* caldera scarp `sommaRidge`).
   - Compute 2.5D flank normals from the finite-difference arc slope `dCrestDArc = (evalCrest(theta + dTheta) - evalCrest(theta - dTheta)) / (2 * dTheta * radius)`:
     ```ts
     const nx = -ux * 0.65 - (-uz) * dCrestDArc * 1.35;
     const ny = 0.42;
     const nz = -uz * 0.65 - ux * dCrestDArc * 1.35;
     ```
     Sun-facing mountain flanks catch warm directional gouache brushwork (`strokeFactor`) and backlit golden-hour crest rims (`exp(-(crestY - vWorldPos.y) * 0.52)`).
2. **Strict Skirt-to-Ring Occlusion (`>= +5.8 m`) & Lower-Slope Valley-Mist Cushions:**
   - Clamp Ring A's crest strictly above the 3D skirt at `r = 162 m`:
     ```ts
     const skirtAt162 = sampleVistaSkirtHeight(ux * 162.0, uz * 162.0);
     return Math.max(crest, skirtAt162 + 5.8);
     ```
     Combined with the skirt's `-4.6 m` outer rim tuck (`r = 158..176 m`) and Ring A's `baseY = -9.0 m`, zero sky gaps can ever open beneath Ring A.
   - Store `aRingMeta = [vFrac, mistBaseY, crestY]` (`mistBaseY = skirt(162 m)` on Ring A, `crestA - 2.2 m` on Ring B, `crestB - 2.6 m` on Ring C) and blend `valleyMistMask = 1.0 - smoothstep(-0.4, uMistSpan, vWorldPos.y - mistBaseY)` into `mix(uFogColor, skyAtmo, 0.58)` so each ridge emerges from soft layered valley mist.
3. **Opaque Depth-Write + `gl_FragColor.a = 0.25` Contact-AO Skip + 4-Time-of-Day Washes:**
   - Render all 3 rings with **`transparent: false, depthWrite: true`** (zero transparent draw-order popping against clouds or trees!) and **`gl_FragColor = vec4(col, 0.25)`** so `ContactAOShader` (`base.a < 0.6`) never outlines ridge silhouettes against the `255 m` sky dome.
   - Blend `hillCol` toward `evalSkyAtmosphere(...)` by `uAerialBlend` (`0.44` Ring A, `0.64` Ring B, `0.81` Ring C) modulated by `duskDim = smoothstep(0.65, 2.2, uSunIntensity)` so `Morning`, `Midday`, `Sunset`, and `Dusk` harmonize automatically with the live sky dome.

---

## Part 2 — Period-Authentic Archaeobotanical Crop Ecosystems (`romanCropFields.ts`)

### 2.1 Pre-1492 Archaeobotanical Law & Unified Clearance / NavGrid Contracts

1. **Zero Columbian-Exchange Anachronisms in Pre-1492 Old World Scenes:**
   - Any European, Mediterranean, Near Eastern, or Asian scene set prior to `1492 CE` (Roman, Medieval, Gothic, Classical, Early Tudor) MUST strictly exclude New World domesticates: **NEVER model tomatoes, maize/corn stalks, potatoes, pumpkins/*Cucurbita* winter squash, chili/bell peppers, sunflowers, or *Phaseolus* common beans!**
   - Ground crop selection in primary agronomy texts and archaeobotanical assemblages (e.g., Cato, Varro, Columella, and Jashemski's Pompeii root casts for Roman *villae*; *Capitulare de villis* and medieval monastic *herbaria* for Gothic/Medieval estates).
2. **Single Shared Layout Contract (`farmEstateLayout.ts`):**
   - Export all agricultural coordinates from one module feeding **three consumers simultaneously**:
     - `isInsideAgriculturalClearance(x, z, pad)`: Excludes `270,000`-blade wild meadow grass and tall lupines from raised *Hortus* beds, hoed vineyard strips (`|x - rowX| <= 0.34 m`), ploughed grain soil, flagstone threshing floors, sunken ponds (`samplePondEllipticalDist <= 1.16`), and pig mud wallows.
     - `isBlockedByFarmInfrastructure(x, z, pad)`: Marks solid raised beds, vine stakes (`|x - rowX| <= 0.16 m`), straw stacks, wheat stooks, dense standing grain, pond water, boulders, outbuildings, and `FARM_FENCE_SEGMENTS` as blocked in the Binary-Heap A* NavGrid while guaranteeing **100% unobstructed walkable agricultural work lanes**!
     - `createRomanCropFields(scene, anchors)`: Builds all static soil/mud/wood/stone/botanical geometry in `5` vertex-colored `GeometryBatch` meshes + `1` `waterMesh` + `5` wind-animated `InstancedMesh` passes (`11` draw calls total).

---

### 2.2 *Hortus Rusticus* — Wattle-Hurdle Raised Beds & Walkable `0.90 m` Cruciform Alleys

- **Cruciform Walkable Geometry:** Arrange `4` beveled dark chocolate-loam beds (`moundHeight = 0.165 m`, `#3b281c`–`#5c4230`, raked top soil ridges `sin(wx * 26.0) * 0.012`) separated by **`0.90 m`-wide cruciform earthen alleys** (`100%` clear of protruding props so gardener characters kneel, hoe, and water freely).
- **3D Sinusoidal Hazel-Wattle Hurdles (*Crates*, `buildWattleHurdleSegment`):** Drive upright barked oak stakes every `0.155 m` (`height = 0.21 m`, mossy tips + `4` heavy chamfered corner pegs) and sweep `4` horizontal rows of genuine 3D interwoven osier rods via `weave = Math.cos(f * (stakeCount - 1) * Math.PI) * (rodRadius * 1.85) * (row % 2 === 0 ? 1 : -1)`, topped with a double-helical braided selvedge binder.
- **V-Creased 3D Botanical Blades (`addArchingLeafBlade`) Across 4 Authentic Old World Beds:**
  Each leaf is a multi-segment V-creased 3D ribbon (`pM` midrib recessed by `-vCreaseDepth * sin(t * π)`, `pL/pR` margins lifted with `crinkleAmp * sin(t * 3.5π)`), rendered with `normal = normalize(mix(normal, vSoftUpViewN, 0.42))` + subsurface scatter + **`gl_FragColor.a = 0.25`**:
  1. ***Brassica oleracea* (Crinkled Open-Leaf Cabbages):** `20` multi-tiered rosettes (`4` upright jade inner leaves + `6` ruffled mid leaves + `7` glaucous outer leaves + `2` bolting yellow-flowering stalks) + a slatted wooden *qualus* garden trug holding `2` harvested cabbages.
  2. ***Porrum, Cepae & Allium* (Leeks, Onions & Braided Garlic T-Rack):** `16` blanched white-shaft leeks (`7`-blade distichous fans + `2` spherical lilac *Allium* umbels), `18` half-emerged coppery/rose/white onion bulbs with tubular green shoots, and a `0.86 m` mortised timber **T-rack** hung with `4` twisted straw plaits (*restes allii*) bearing `36` multi-clove (`1` core + `5` outer cloves) white garlic bulbs.
  3. ***Vicia faba & Cicer arietinum* (Tripod-Staked Broad Beans & Chickpeas):** `6` 3-pole hazel tripods linked by horizontal *Arundo* reed ridge poles, climbed by spiraling *Vicia faba* vines with paired oval leaflets, pied white-and-velvet-black blossoms (*macula nigra* `#221c25`), and hanging 3D bumpy green bean pods (*legumina*), bordered by `10` feathery *Cicer* chickpea bushes with inflated bladder pods.
  4. ***Rapum, Pastinaca & Cynara* (Turnips, Parsnips & Purple Globe Artichokes):** `12` purple-shouldered white turnips, `10` golden-crowned parsnips, `4` architectural `13`-leaf silver-sage *Cynara* rosettes topped with multi-bract imbricated violet-plum (`#4e2c57`–`#6f4578`) globe artichoke buds, `3` blue-flowering *Rosmarinus* bushes, and `5` scarlet *Papaver* poppies.

---

### 2.3 *Vinea Jugata* — Staked Vineyard Rows (`1.00 m` Walkable *Antes* Alleys)

Modeled after Wilhelmina Jashemski's Pompeii root-cavity casts and Columella (*De Re Rustica* IV):
- **`1.00 m` Walkable Inter-Row Spacing:** Space rows `1.00 m` apart (`VINEYARD_ROW_X = [-9.35, -10.35, -11.35, -12.35]`) and confine all stakes, cordons, leaves, and inline end-of-row wicker vintage baskets (*corbes vindemitoriae*) strictly within `|dx| <= 0.21 m` so **`1.00 m` *antes* alleys remain completely unobstructed**.
- **`Ablaqueatio` Root Saucers & Reed Trellis (`Cantherii`):** Seat each of the `7` stations per row in a sculpted circular hoed water-retaining basin (`-0.004 m` inner bowl, `+0.044 m` annular soil rim) with a `1.37 m` split-chestnut stake (*pedamentum*), gnarled twisted *Vitis* trunk, bilateral cordons (*brachia*), helical green tendrils (*capreoli*), dark willow ties (*vimina*), and twin horizontal golden *Arundo donax* reed crossbars at `0.68 m` and `1.12 m` (`1.22x` nodal swells).
- **Instanced 12-Vertex 3D *Vitis* Leaves & 16-Berry Hanging Grape Clusters (`alpha = 0.25`):**
  - `createVineLeaf3DGeometry` (`~1,560` instances): `12`-vertex 5-lobed palmate leaf with petiole at `(0, 0, 0)` (for 2-layer FBM gust flutter `lever = clamp(position.y, 0, 1)`) and V-folded palmate relief (`z = -0.032` hub, `+0.048` lateral lobes).
  - `createGrapeCluster3DGeometry` (`116` instances): Woody peduncle stem (`uv.y < 0.12`) pinned at `(0, 0, 0)` for gentle pendulum breeze swing (`drop = clamp(-position.y / 0.15, 0, 1)`) + `16` `IcosahedronGeometry` berries in `4` conical tiers, alternating dark-purple *Aminea* rows (waxy pruinose lavender-silver Fresnel bloom) and golden-amber *Apiana* rows (warm sunlit translucency).

---

### 2.4 Bearded *Far* & *Hordeum* Grain Field, Harvest Stooks & *Area* Threshing Floor

1. **Instanced 3D Bearded Grain (`createRomanWheatStalkGeometry`, `~3,750` Stalks):**
   - Crossed-plane arched hollow culm (`y = 0..0.67 m`, `uv.x = 0.40`), `2` arching flag leaves (`uv.x = 0.12`), plump 5-tier chevron spikelet ear (*spica*, `uv.x = 0.68` with `sin(vWheatUv.y * 125.0)` glume articulation), and **`6` diverging golden beard awns (*aristae*, `uv.x = 0.95`, `y = 0.74..0.985 m`)** that catch golden-hour backlight (`+0.34 * uSunColor * sss`) and `9.5 Hz` gust shimmer.
   - **2-Layer Traveling FBM Wind-Waves:**
     ```glsl
     vec2 windDir = normalize(vec2(0.84, 0.54));
     float macroWave = agFbmWind(rootW.xz * 0.22 - windDir * uTime * 0.92);
     float gust = smoothstep(0.36, 0.86, macroWave) * uWind;
     float hFrac = clamp(position.y / 0.95, 0.0, 1.0);
     float bend = hFrac * hFrac;
     float dispAlong = (calmSway + gust * 0.21) * bend + awnShimmer;
     transformed.x += dispAlong * 0.85;
     transformed.z += dispAlong * 0.52;
     transformed.y -= abs(dispAlong) * 0.16 * bend; // Arc-length sag prevents vertical stretching!
     ```
     Brightens `diffuseColor.rgb` by `1.0 + vGustCrest * 0.18` along rolling wind crests, overrides normals to upward `vUpViewN`, and writes `gl_FragColor.a = 0.25`.
2. **Walkable Reaper Furrow, Tied Stooks (*Mergetes*) & Arable Margin Wildflowers:**
   - Leave an L-shaped reaper working furrow (`0.80 m` wide) clear of tall stalks and unobstructed in `isBlockedByFarmInfrastructure` so sickle-reaping villagers walk right into the heart of the field over `10–15 cm` cut golden stubble (`createStubbleTuftGeometry`) beside lying cut sheaves (*manipuli*) and `6` conical 8-sheaf tied wheat stooks (*mergetes*).
   - Scatter `~96` 3D cupped 5-petal scarlet corn-poppies (*Papaver rhoeas*) and cobalt cornflowers (*Centaurea cyanus*) (`80%` concentrated within `0.65 m` of sunny field margins).
3. **Flush Flagstone *Area Triturae* & `1.65 m` Beehive *Meta Fenaria* Straw Stack:**
   - Pave the `r = 1.55 m` circular threshing floor at **`+0.018 m` flush** (`1` heptagonal center slab + `48` fitted trapezoidal flagstones + `28` limestone *umbones* kerbs + golden chaff) so threshers walk across without foot clipping, paired with an adjacent `1.65 m` 9-tier rain-shedding beehive *meta fenaria* straw stack (`4` leaning oak wind-braces, 3-tined *ventilabrum* winnowing fork, and willow *vannus* winnowing basket).

---

### 2.5 Terrain-Carved Sunken *Piscina* Waterfowl Pond (`carvePondBasinIntoTerrain`)

A sunken pond (`waterY = sampleGladeField(cx, cz).height - 0.015 m`, `depth = 0.28 m`) will be occluded by the underlying `PlaneGeometry` meadow unless the live terrain mesh is carved:

```ts
function carvePondBasinIntoTerrain(scene: THREE.Scene): boolean {
  const woodland = scene.getObjectByName("TinyGladeWoodland");
  if (!woodland) return false;
  const waterY = getPondWaterSurfaceY();
  let carved = false;

  woodland.traverse((obj) => {
    if (carved || !(obj instanceof THREE.Mesh)) return;
    const geo = obj.geometry as THREE.BufferGeometry | undefined;
    if (!geo || !geo.getAttribute("aGladeWeights")) return;

    const posAttr = geo.getAttribute("position") as THREE.BufferAttribute;
    let modified = false;
    for (let i = 0; i < posAttr.count; i++) {
      const eDist = samplePondEllipticalDist(posAttr.getX(i), posAttr.getZ(i));
      if (eDist < 1.24) {
        const bowl = Math.max(0, 1.0 - (eDist / 1.16) * (eDist / 1.16));
        const targetY = waterY - 0.045 - WATERFOWL_POND.depth * bowl;
        if (posAttr.getY(i) > targetY) {
          posAttr.setY(i, targetY);
          modified = true;
        }
      }
    }
    if (modified) {
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
    }
    carved = true;
  });
  return carved;
}
```

- **Idempotent Init + Frame-1 Fallback:** Call `carvePondBasinIntoTerrain(scene)` during crop-system construction AND re-check `if (!pondCarvedIntoTerrain)` on the first `update()` tick in case `TinyGladeWoodland` mounts afterward.
- **Mossy Stone Rim, Cleated Duck Ramp & Clear Swimming Fairway:** Line the bowl with dark-olive silt/pebble geometry, ring `eNorm ∈ [1.03, 1.16]` with `~38` wet-darkened mossy limestone boulders (leaving a `±0.24 rad` gap for the 3-plank, 6-cleat wooden duck ramp), plant marginal *Typha* cattails and yellow *Iris pseudacorus*, and scatter `14` V-notched floating 3D waterlily pads (`eNorm ∈ [0.46, 0.82]`, `|θ - rampAngle| >= 0.55 rad`) so swimming ducks and geese glide freely across the central Kelvin V-wake water surface (see `tiny-glade-threejs-shaders` for the coupled `uSwimmers[8]` Kelvin V-wake + `uWaterClipY` shader).

---

## Part 3 — Horizon Vista & Crop Ecosystem Anti-Patterns Checklist

| Failure Mode | Visual / Behavioral Defect | Mandatory Engineering Fix |
| :--- | :--- | :--- |
| **Relying on `FogExp2` Alone on a `±65 m` Square Terrain** | `FogExp2(0.0072)` leaves `62%–80%` contrast at `65–97 m`, exposing a bald floating square cliff edge against the lower sky. | Tuck the inner `130 × 130 m` perimeter `-1.45 m` (`57.5..64.5 m`) beneath an `r = 53..176 m` 3D valley skirt (`0.000 m` collar at `55..58 m`), bridge `46..138 m` with groves, and frame `162, 192, 222 m` with 2.5D hill rings. |
| **Missing `|x|, |z| < 68 m` Square-Corner Guard on the 3D Skirt** | Diagonal corners of the `130 × 130 m` plane reach `r = 91.92 m`; low valley dips in `foothillH` drop below `gladeH - 1.45 m` and let sharp square corners poke through! | Enforce `minSafeY = gladeH - 1.45 + 0.55` across `Math.max(|x|, |z|) < 68.0 m` (`1.0 - smoothstep(63.5, 68.0, boxCoord)`). |
| **1D `fbm(theta)` Noise on `360°` Horizon Rings** | `fbm(0) !== fbm(2π)` cuts a vertical tear in the mountain silhouette at `+Z`/`+X` seam. | Sample 2D FBM on the unit circle `(Math.cos(theta), Math.sin(theta))` and force `theta = 0.0` at `ia === RING_ANG_COLS`. |
| **`transparent: true` or `alpha = 1.0` on 2.5D Hill Rings** | `transparent: true` causes ring-vs-cloud sorting pops; `alpha = 1.0` causes `ContactAOShader` to draw dark `#3b263e` outlines along mountain crests! | Render rings with `transparent: false, depthWrite: true` and **`gl_FragColor = vec4(col, 0.25)`** inside `skyGeo = 255 m` / `camera.far = 330 m`. |
| **Floating Distant Hillside Landmarks** | Placing a flat-bottomed *villa* or watchtower on a sloped `r = 100 m` ridge leaves half its foundation hovering in mid-air. | Flatten a local ridge pad in the heightfield AND extrude a `-2.2 m`-deep dry-stone retaining terrace plinth underneath every hillside building. |
| **Columbian-Exchange Crops in Pre-1492 Old World Scenes** | Tomatoes, maize, potatoes, pumpkins, or chili peppers immediately shatter Roman/Medieval historical authenticity. | Restrict strictly to period-verified Old World archaeobotany (*Brassica*, *Porrum/Allium*, *Vicia faba*, *Cicer*, *Rapum*, *Cynara*, *Vitis*, *Far* emmer, *Hordeum* barley). |
| **Uncarved Sunken Ponds or Grass Inside Crop Beds** | Meadow `PlaneGeometry` slices flat across sunken pond water, and `270k` grass blades poke through raised loam beds and flagstones. | Mutate the live terrain `BufferAttribute` via `carvePondBasinIntoTerrain` and wire `isInsideAgriculturalClearance` into meadow grass/wildflower placement. |
| **Blocked Crop Alleys & Reaper Traps** | Narrow `< 0.5 m` garden gaps or solid grain-field AABBs trap A* agricultural villagers or force them to clip through hurdles. | Maintain `0.90 m` cruciform *Hortus* alleys, `1.00 m` *Vinea* *antes* alleys, `+0.018 m` flush *Area* flagstones, and an unobstructed `0.80 m` reaper furrow in `isBlockedByFarmInfrastructure`. |
