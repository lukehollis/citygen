# Botanical Geometry, Spherical Canopy Normals & Stochastic Wind Reference

Detailed geometry layouts, basis transforms, shader equations, and placement rules used in `tiny-glade-foliage-ivy-and-meadow`.

---

## 1. 10-Vertex 3D Sculpted Cordate *Hedera* Leaf (`createSculpted3DIvyLeafGeometry`)

Instead of alpha-tested sprite cards, every climbing ivy leaf is a watertight low-poly 3D mesh in unit local space (`10` vertices: `8` outer 3-lobed cordate *Hedera helix* silhouette vertices + `2` recessed V-fold central midrib vertices; `10` symmetric CCW triangles, or `8` triangles if merging vertex `8`):

```
          (9) Apical Tip [0.00, 1.00, -0.05] (arched back toward wall)
         / | \
      (6) (8) (7)   Upper Sinuses [±0.29, 0.57, +0.02] & Upper Midrib [0, 0.68, -0.02]
      / \  |  / \
   (4)   \ | /   (5) Pointed Lateral Lobes [±0.52, 0.36, +0.045] (lifted forward)
     \    (3)    /   V-Folded Central Midrib Crease [0.00, 0.34, -0.035]
      \  / | \  /
      (1) (0) (2)   Cordate Basal Lobes [±0.34, -0.07, +0.03] & Petiole Notch [0, 0, 0]
```

### Local Coordinate & UV Conventions
- **Origin `(0, 0, 0)` = Petiole Base:** Pinned directly to the woody twig or masonry anchor so wind rotation/flutter around `(0, 0, 0)` never detaches the stem connection.
- **`+Y` = Midrib Axis (`0 -> 1.0`):** `uv.y = clamp(y, 0.0, 1.0)` acts simultaneously as the longitudinal vein coordinate, subsurface-scattering gradient, and quadratic wind lever arm (`lever = clamp(position.y, 0.0, 1.0)`).
- **`+Z` = Outward Face Relief:** Central midrib vertices (`3` at `z = -0.035`, `8` at `z = -0.02`) tuck inward while lateral lobes (`4, 5` at `z = +0.045`) and basal lobes (`1, 2` at `z = +0.03`) curl outward, giving every 3D leaf crisp two-sided facet relief under grazing sunlight without extra polygons.
- **`uv.x = x + 0.5`:** Centers the midrib at `uv.x = 0.5` so the fragment shader paints a pale sage-cream central midrib (`abs(vLeafUv.x - 0.5) < 0.035`) and two `23°`-angled lateral *Hedera* lobe veins (`vLeafUv.y = 0.14 + (dx / 0.48) * 0.21`), plus `0.68..1.0` petiole base AO.

### Orthonormal `makeBasis` Placement from `ivyLeaves` 12-Tuples
Given petiole `[px, py, pz]`, midrib direction `d = [dx, dy, dz]`, and surface normal `n = [nx, ny, nz]`:
1. Normalize `d`. Project `n` perpendicular to `d` via Gram-Schmidt: `n = normalize(n - d * dot(n, d))` (with safe up/right fallback if `d` and `n` are nearly parallel).
2. Form a right-handed basis where local `+X` = blade width, `+Y` = `d` (midrib), and `+Z` = `n` (outward normal):
   ```ts
   vecRight.crossVectors(vecD, vecN).normalize();
   vecN.crossVectors(vecRight, vecD).normalize();
   basisMat.makeBasis(vecRight, vecD, vecN);
   basisMat.scale(tmpScale.set(leafSize * (0.94 + rng() * 0.12), leafSize, leafSize));
   basisMat.setPosition(px, py, pz);
   ```
3. **Facet-Preserving Soft Normals:** In `<normal_fragment_begin>`, blend the true geometric V-fold normal `64%` with an outward-and-upward hemisphere view normal `36%` (`normal = normalize(mix(normal, vIvySoftViewN, 0.36))`). The two halves of each leaf retain distinct sunlit/shaded facets while downward-facing leaves never clip to dead black.

---

## 2. 5-Petal Cupped 3D Climbing Blossoms (`createSculpted3DIvyBlossomGeometry`)

 Tuples in `anchors.ivyLeaves` with `kind === 1` (~6–8% of upper sunlit vine nodes) instantiate a solid 36-vertex, 25-triangle cupped flower (`30` petal vertices + `6` central stamen vertices):
- **5 Cupped Petals (`uv.x = 1.0`, `uv.y = 0.05..1.0`):** Each petal fans out across `4` triangles from a narrow throat (`r = 0.10, z = +0.09`) through cupped cheeks (`r = 0.30, z = +0.16`) and wide rounded lobes (`r = 0.47, z = +0.25`) to a gently recurved tip (`r = 0.55, z = +0.22`).
- **Golden Stamen Cushion (`uv.x = 0.0`):** A 5-sided domed button (`z = +0.21` apex, `r = 0.145` rim) shaded from deep honey-amber (`#ad520d`) to warm pollen gold (`#f2ad24`).
- **Palette & Spin:** Each instance spins randomly in-plane (`0..2π`) around `vecN` before `makeBasis(bRight, bUp, vecN)` and selects from *Tiny Glade*'s desaturated climbing-rose palette: salmon-coral (`#e37e6b`), dusty-rose (`#efa395`), and warm cream (`#f8ebd4`) with a creamy-honey throat gradient.

---

## 3. 270,000-Blade Clumped Meadow Grass & 2-Layer Traveling FBM Wind

### `createTinyGladeGrassTuftGeometry` (9-Blade Gouache Ribbon Cluster)
Single-blade instancing requires `250k+` matrices and looks sparse or bristly. Grouping **9 arched painterly ribbons** into a `~20 cm` tuft (`30,000` instances = `270,000` blades, `81` vertices & `63` triangles per tuft) creates plush, overlapping *Tiny Glade* clumps at 60fps:
- **Painterly Ribbon Proportions:** Root width `w0 = 4.6–6.2 cm` (soft gouache brushstroke width, never razor-thin 1px needles that shimmer/alias!) tapering across 4 quad tiers (`hFrac = 0.0, 0.28, 0.56, 0.82`) to a rounded apex (`hFrac = 1.0`, height `20–34 cm`, outward arch `6.5–14 cm`).
- **Per-Sub-Blade Variation (`aBladeSubVar`):** Each of the 9 blades inside the tuft bakes its own `[subPhase, subStiff]` vertex attribute, combined with per-instance `aTuftSeed` (`[tuftPhase, tuftHue]`) so blades *within the same tuft* fan and flutter asynchronously.

### 3-Component Stochastic Wind Displacement
Evaluated in world XZ space using the tuft root `tuftRootW = (modelMatrix * instanceMatrix * vec4(0,0,0,1)).xyz`:
1. **Calm Individual Micro-Sway:** Low-amplitude (`1.6–1.8 cm`) asynchronous `sin`/`cos` drift driven by `indivPhase = aTuftSeed.x * 2π + aBladeSubVar.x * 2.39996`.
2. **2-Layer Traveling 2D FBM Gust Pockets:**
   ```glsl
   vec2 windDir = normalize(vec2(0.82, 0.57));
   vec2 crossDir = vec2(-windDir.y, windDir.x);
   vec2 gustUV1 = tuftRootW.xz * 0.095 - windDir * (uTime * 0.88);
   vec2 gustUV2 = tuftRootW.xz * 0.24 - (windDir * 0.72 + crossDir * 0.48) * (uTime * 1.45);
   float rawGust = gFbmWind(gustUV1) * 0.65 + gNoise2(gustUV2) * 0.35;
   float gustPocket = smoothstep(0.45, 0.85, rawGust) * uWind;
   ```
   Thresholding with `smoothstep(0.45, 0.85, ...)` carves distinct moving wind ribbons separated by tranquil meadow pockets!
3. **Gust-Gated Tip Flutter, Arc-Length Sag & Sky Sheen:** High-frequency `6.8–12 Hz` tip flutter multiplies by `gustPocket`, horizontal displacement rotates back into local instance space (`dot(worldDisp, instRight/instFwd)`), `transformed.y` drops by `length(worldDisp) * 0.24 * vBladeH^2` so bent blades don't stretch vertically, and `tipCol` brightens by `+vec3(0.08, 0.09, 0.04) * vGustHighlight * vBladeH` as bent blades catch the sky.

### Seamless Root-to-Terrain Color Fusion & Upward Normals
- Both `terrainMat` and `grassMat` sample identical world-space macro-meadow noise (`gNoise2(xz * 0.28) * 0.65 + gNoise2(xz * 2.4) * 0.35`). Grass roots (`vBladeH = 0`) match the underlying meadow green within `2%`, making blade roots disappear seamlessly into the hillside without dark horizontal seams.
- `<normal_fragment_begin>` sets `normal = normalize(vUpViewNormal)` where `softWorldN = normalize(vec3(worldDisp.x * 0.9, 1.0, worldDisp.y * 0.9))`, eliminating black `DoubleSide` backfaces at all sun angles.

---

## 4. Pillowy Spherical-Normal Gouache Trees & Invisible Shadow Proxies

### Volumetric Crown Shading on Camera-Facing Brush Cards
Each tree crown (`oak`, `golden`, `blush`, `pine`, `cypress`) or ground shrub is composed of overlapping ellipsoidal `PuffRecord`s, populated with `18` Fibonacci-distributed leaf cards (`createBrushLeafTexture`: solid gouache core so zero sky holes appear inside the crown + 68 chubby elliptical rim dabs carved by `if (tex.a < 0.52) discard;`):
- **Spherical Crown Normal:** Instead of flat quad normals, the vertex shader computes the radial vector from the tree's crown core `aTreeCenter`:
  ```glsl
  vec3 crownVec = worldPos - aTreeCenter;
  vOuterShell = clamp(length(crownVec) / 3.2, 0.0, 1.0);
  vCrownNormal = normalize(crownVec);
  ```
- **3-Stop Gouache Ramp + Back-Scattered Rim:** Wrapped half-Lambert (`dot(N, L) * 0.5 + 0.5`), upward sky bias, and painterly brush-dab luminanceperturbation (`(tex.r - 0.72) * 0.55`) drive a crisp 3-color ramp (`vColShade -> vColMid -> vColLit`), topped with golden-hour outer-shell subsurface forward scatter (`pow(clamp(dot(-V, L), 0, 1), 2.4) * smoothstep(0.32, 0.98, vOuterShell)`).

### Invisible `IcosahedronGeometry` Shadow-Casting Canopy Proxies
Camera-facing billboard cards rotate with the camera and cast thin, slicing, view-dependent shadow artifacts if `castShadow = true` is enabled on the card mesh. Instead:
- Set `castShadow = false` on `foliageMesh`.
- Build a companion `InstancedMesh` of `IcosahedronGeometry(1.0, 1)` scaled to `0.80–0.82x` of each canopy puff's radii using an invisible shadow-only material (`new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })`, `castShadow = true`).
- Result: solid, view-independent, pillowy canopy shadows across sunlit plaster walls, roofs, and meadow grass at minimal vertex cost.

---

## 5. Cobble-Hugging Grass Verge (`0.56–0.72 m`) & Clutter Placement Rules

1. **Zero Bare Dirt Moat Along Cobblestones:**
   - Reject grass tufts only inside the physical stone cobble core: `dPath < cobbleClear` (`0.72 m` inside wider courtyard approaches, `0.56 m` along narrower country lanes).
   - Across the `0.28 m` transition band (`cobbleClear .. cobbleClear + 0.28 m`), accept tufts with linear probability `(dPath - cobbleClear) / 0.28` and taper tuft scale via `vergeShorten = 0.58 + 0.42 * ((dPath - cobbleClear) / 0.45)`.
   - Underneath on `terrainMat`, transition road edges from sandy mortar center (`#756145`–`#947a59`) to mossy earth (`vec3(0.28, 0.40, 0.17)`) so every gap between outer Voronoi cobbles and the first grass blades reads as soft green moss.
2. **Emergent Wall-Base Clutter (`wallClutterWeight`):**
   - `wallBand = smoothstep(0.18, 0.36, dWall) * (1.0 - smoothstep(0.68, 1.55, dWall))` peaks `0.36–0.68 m` outside stone walls.
   - Grass height scales by `1.0 + wallClutterWeight * 0.42`, shrubs prefer `0.55 m < dWall < 2.3 m`, and tall crossed-quad foxglove/lupine spikes spawn with `prob = wallClutterWeight * 0.90 + (pathWeight > 0.04 ? 0.28 : 0.04)`, naturally framing foundations and dry-stone walls just like *Tiny Glade*.
