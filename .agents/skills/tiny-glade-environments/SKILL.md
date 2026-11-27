---
name: tiny-glade-environments
description: >-
  Design, model, shade, and verify cozy painterly procedural 3D diorama environments in the exact art style of Tiny Glade using Blender MCP (BMesh + custom vertex attributes) and Three.js / WebGL. Use whenever the user asks to create a Tiny Glade-style scene, cozy procedural architecture, storybook masonry, terraced roofs, conical turrets, stylized meniscus water, clumped stochastic-wind meadows, or climbing ivy dioramas.
---

# Tiny Glade Procedural Environment Art & Engineering Skill

Build cozy, tactile, sunlit miniature 3D architectural dioramas matching the visual craft of *Tiny Glade* (Pounce Light) using **Blender 4.x/5.0 MCP** for procedural BMesh architecture and **Three.js / WebGL** for painterly multi-scale surface shaders, gouache foliage, stochastic-wind grass, calm meniscus water, and warm-plum contact AO.

## Dependencies

Activate and follow these companion skills alongside this workflow:
- **`blender-mcp`**: Required for driving live Blender sessions via `execute_blender_code` and inspecting geometry via `look` before exporting `.glb`.
- **`blender-scene-design`** & **`blender-level-design`**: Required for human-scale blockouts, grounding, composition, and clean glTF Y-up export.
- **`modern-web-guidance`**: Required whenever building interactive HUD toolbars, range sliders, or popovers around the WebGL viewport.

## Core Visual Pillars (Hard Gates)

1. **Individual Hand-Chiseled Masonry & Tiles (Never Flat Wallpaper Textures):**
   - Every stone quoin, arch voussoir, wall course, Voronoi cobble, *tegula* pan tile, and *imbrex* ridge tile is a distinct 3D beveled mesh element (`1.0–2.0 cm` chamfer) separated by physical dark mortar reveals (`4–14 mm`).
   - Encode per-vertex custom `FLOAT_VECTOR` attribute `_tg_detail = (pieceHash, float(subType) + gradT, bevelEdgeMask)` using `bmesh.ops.poke` on planar faces (`edgeMask = 0.0` at center, `1.0` on bevels) so shaders paint crisp pale limestone/clay edge-wear and per-block quarry diversity with zero UV seams.
2. **Smooth Faces + Ultra-Fine Multi-Rock Micro-Detail (Zero Swiss-Cheese Craters):**
   - **NEVER** apply low-frequency cellular Voronoi pit masks uniformly across stone or bumpy noise (`> 0.005`) to limewash plaster.
   - Mix 5–6 distinct geological sub-types per wall/path (honey oolitic limestone, dove-grey river stone, rose volcanic tufa, horizontally stratified ivory travertine, mossy olive fieldstone, and slim fired brick slips) with per-piece coordinate offsets and ultra-fine (`80–185 Hz`) mineral grain (`bumpScale <= 0.009`).
3. **Gap-Free Radial Arches, Custom-Clipped Spandrels & Tapered Conical Roofs:**
   - Build arches from radial wedge voussoirs over a recessed mortar ring. Clip spandrel courses against the **single local tangent plane** of the circular extrados at each stone's midpoint angle and the raking cornice underside.
   - Build conical tower roofs from overlapping curved-frustum tapered wedges (`r_bot -> r_top` with subtle concave bell flare `r(s) = R * (1 - s)^1.10`) tucked completely beneath a flared apical finial collar.
4. **3D Surface-Hugging Climbing Ivy, Pillowy Gouache Trees & Stochastic-Wind Grass:**
   - Sweep 3D branching woody vine tubes up posts, quoins, and walls in Blender while exporting surface-normal anchor nodes `(pos, normal, scale, tip)`. Instance 3D 2-layer cupped 3-lobed ivy rosettes oriented along `normal`.
   - Shade tree crowns with spherical crown normals (`normalize(worldPos - crownCenter)`) and chubby gouache dab alpha cards; populate clearings with clumped multi-blade grass tufts driven by 2-layer traveling FBM wind gusts (never uniform global sine waves).
5. **Calm Stylized Meniscus Water & Tamed Sunset/Dusk Windows:**
   - Shade water as calm painterly cerulean-jade reflecting sky colors with drifting gouache shimmer streaks, a crisp pale-aqua shoreline meniscus (`gradT -> 1.0`), notched lily pads, and floating petals — **never** continuous pulsing bullseye sine rings.
   - Keep leaded-casement windows dark muted slate-plum during Morning, Midday, and Sunset (`timeOfDay <= 0.80`); light only select inhabited rooms (`subType == 1`) at Dusk/Night (`> 0.80`) in soft, non-blooming honey-ochre (`< 0.60` linear radiance) behind dark diamond lead cames.

## End-to-End Workflow

### 1. Reference Grounding & Footprint Planning
- Gather historical/architectural comparanda for the target building type and define a 2D clearance field (`pathWeight`, `courtyardWeight`, `wallClutterWeight`, `obstacleBoxes`) shared between Blender cobbles and Three.js grass/shrub placement so zero grass or cobbles penetrate stone piers, wells, or walls.

### 2. Procedural BMesh Kit & `_tg_detail` Export in Blender MCP
- Read [geometry_and_masonry_recipes.md](./references/geometry_and_masonry_recipes.md) and reuse primitives from [tg_mesh_kit.py](./scripts/tg_mesh_kit.py).
- Note coordinate conversion when exporting `export_yup=True`: Blender `(bx, by, bz)` maps to Three.js `(bx, bz, -by)` for both positions and unit normals!
- Export with `export_attributes=True` and `export_vertex_color="NONE"` alongside a `scene_anchors.json` file containing lantern points, chimney top, water centers, and `ivyNodes`.
- **Mandatory Blender Macro Gate:** Run `look(mode="camera", shading="material", max_size=1024)` on arch spandrels, conical roof peaks, and cobblestone junctions before opening the browser.

### 3. Multi-Scale Shaders, Foliage & Post-Processing in Three.js
- Read [shaders_foliage_water_and_lighting.md](./references/shaders_foliage_water_and_lighting.md).
- Alias `_tg_detail` / `_TG_DETAIL` to `aTgDetail` on every loaded `BufferGeometry`.
- Render the scene into a dedicated `RGBA16F` `sceneTarget` (`DepthTexture` attached) **separate** from `EffectComposer`'s ping-pong `postTarget` to prevent WebGL2 FBO feedback loops.
- Output `gl_FragColor.a = 0.25` on foliage, grass, flower, and ivy cards so the screen-space warm-plum `ContactAOShader` (`#3b263e`) skips alpha-tested vegetation (`if (base.a < 0.6) return;`) and never draws dark contour halos around tree crowns.

### 4. Multi-Lighting & Macro Browser Verification
- Inspect at `1280x800` across **Sunset**, **Midday**, **Morning**, and **Dusk**, plus macro close-ups of stone arches, conical roofs, climbing ivy, and water basins:
  - Verify zero WebGL console warnings/errors.
  - Verify `sunLight.shadow.autoUpdate = false` (re-rendering `2048x2048` shadow map only when sun azimuth/elevation changes) and `dpr <= 1.35` for locked 60fps performance.

## Common Mistakes to Avoid

- **Uniform Voronoi Rock Pits:** Using `voronoi(worldPos * 20.0)` stamps identical polka-dot craters across mortar joints and blocks. Always offset coordinates by `pieceHash` and use high-frequency (`80–185 Hz`) mineral grain + directional strata/veins instead.
- **Intersecting All Circle Tangents on Arch Spandrels:** The exterior of a circle is non-convex; clipping a spandrel stone against a loop of all arch tangents deletes the stone. Clip each stone only against the **single tangent half-plane** at that stone's midpoint angle `atan2(dz, dx)`.
- **Rectangular Boxes on Conical Roofs:** Fixed-width boxes splay open into dark triangular gaps near a cone apex. Always construct conical *tegulae* and *imbrices* as true polar frustum wedges `(r_bot, th0..th1) -> (r_top, th0..th1)` capped by an overlapping finial skirt.
- **Radioactive Sunset Windows & Bullseye Water:** Glowing yellow windows in daylight/sunset or continuous sine-wave bullseye water rings instantly break the *Tiny Glade* aesthetic. Keep windows dark slate until Dusk (`> 0.80`) and keep basin water serene with shoreline meniscus foam.
