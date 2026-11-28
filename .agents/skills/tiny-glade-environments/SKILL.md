---
name: tiny-glade-environments
description: >-
  Master orchestrator for designing, parallelizing, and building cozy painterly procedural 3D diorama environments in the exact art style of Tiny Glade across any architectural theme (Roman, Medieval, Gothic, Tudor, Chateau, Alpine, Japanese, Venetian) using Blender MCP and Three.js / WebGL. Activate this skill first whenever the user asks to create a Tiny Glade-style scene, building, village, or multi-scene collection.
---

# Tiny Glade Environment Studio — Master Orchestrator

Orchestrate end-to-end creation of sunlit, tactile, hand-crafted 3D miniature dioramas matching the visual craft of *Tiny Glade* (Pounce Light) across any historical or vernacular architectural tradition.

## The 8-Skill Tiny Glade Studio Suite

Load and coordinate these specialized companion skills for each subsystem (plus `blender-mcp`, `blender-scene-design`, and `modern-web-guidance`):

1. **`tiny-glade-environments` (This Skill):** Master scene planning, architectural style translation ([architectural_theme_adapters.md](./references/architectural_theme_adapters.md)), **17-culture / 26-world shared engine & `< 25`-draw-call animated outbuildings** ([shared_multiculture_engine_and_outbuildings.md](./references/shared_multiculture_engine_and_outbuildings.md)), shared `SceneAnchors` & single-source layout contracts, strictly-disjoint parallel subagent execution, and **Phase 6 — Two-Tier Mandatory Comprehensive Art Review**.
2. **`tiny-glade-historical-autoresearch`:** Autonomous historical & archaeological context research (Wikipedia/MediaWiki API, Wikidata, Metropolitan Museum of Art Open Access API, Wikimedia Commons, and OpenAlex/EuropePMC literature skills) generating `historical_dossier.json`, `historical_comparanda_board.jpg`, complete working estate production-chain specs (*pars urbana / rustica / fructuaria*), structural/masonry/botanical/costume ground-truth, and explicit anachronism blocklists.
3. **`tiny-glade-blender-kit`:** Procedural Blender 4.x/5.0 BMesh architecture (`_tg_detail` vertex attribute + `bmesh.ops.poke` bevel wear, `-0.24 m` foundation slope-skirts, auxiliary outbuildings & working machinery, radial wedge voussoirs, single-tangent clipped spandrels, bell-flared conical turret wedges, sagging gable roofs, Lloyd-relaxed Voronoi cobbles, forking bare-twig ivy stems, and 3D moss cushions).
4. **`tiny-glade-collision-auditor`:** Automated Blender `mathutils.bvhtree.BVHTree` mesh-penetration, interior-containment, tower-window occlusion sector, swung-shutter clearance (`>= 30–35 cm`), 3D `ivyLeaves` AABB keep-out auditor, plus Three.js `>= 1.2 m` outbuilding/fence/pen separation and `>= +6 mm` character head/hair/garment SDF clearance audits.
5. **`tiny-glade-threejs-shaders`:** Multi-rock/brick (`subType 0..5`) & gradated clay `onBeforeCompile` shaders, 9-layer anchor-driven micro-weathering, grazing chartreuse bryophyte moss velvet, calm shoreline-meniscus water with `uWaterClipY` waterfowl submersion, Dusk-only diamond-leaded windows, bloom-capped hearth/forge embers, 3D cumulus sky rig, dual-layer crepuscular volumetric god rays, and FBO-safe plum Contact AO (`alpha < 0.6` foliage & horizon-ring skip) + tilt-shift filmic post-processing.
6. **`tiny-glade-foliage-ivy-and-meadow`:** Shared 2D SDF obstacle/path clearance field, seamless **`r = 54..176 m` outer 3D valley skirt** (`-1.4 m` inner seam tuck) + distant perimeter groves + `0.25`-alpha 2D/2.5D parallax horizon hill rings, spherical-normal pillowy gouache trees, `270,000`-blade clumped meadow grass with 2-layer traveling FBM wind gusts, foxgloves/lupines, meadow florets, and instanced **10-vertex 3D sculpted cordate *Hedera* leaves** + 5-petal climbing blossoms.
7. **`tiny-glade-woodland-fauna`:** Procedural *Tiny Glade*-style wildlife & sculpted `.glb` farmstead livestock with centroid-blended velvety mochi normals, **`uWaterClipY` waterline submersion** for swimming ducks/geese, raycasted single-occupancy rock-ledge perches, **2D NavGrid Binary-Heap A* rabbit pathfinding + hard zero-hop-in-place invariant** (`>= 0.74 m` peer separation), perched & flock-soaring birds, bushy-tailed red squirrels, and sunlit translucent 4-wing butterflies.
8. **`tiny-glade-roblox-characters`:** Cozy stylized historical villagers combining iconic **Roblox R15 chamfered-block proportions & crown-safe beveled cylinder heads** (`r_hair >= r_skin + 13 mm` past `skinTopY + 12 mm`, 3D relief bead eyes, brows, rosy cheeks & smile) and ***Tiny Glade* `roughness = 0.88` matte gouache materiality**, period-authentic outfits & 3D hand props across all 8 themes, an **11-joint hierarchical rig + 10-to-14-state smooth crossfade mixer + two-handed carry override & Look-At IK**, and **2D NavGrid A* estate schedules + velocity-space right-hand sidestep & single-token gate mutex**.

---

## Shared `SceneAnchors` JSON Contract (`public/models/scene_anchors.json`)

Every Blender builder script exports `scene.glb` (`export_yup=True`, `export_attributes=True`, `export_vertex_color="NONE"`) alongside `scene_anchors.json` mapped via `to_three(bx, by, bz) = [bx, bz, -by]`:

```json
{
  "lanterns": [[-1.83, 1.48, -5.47]],
  "chimneyTop": [0.55, 6.82, 2.75],
  "wellCenter": [-1.05, 0.68, -2.42],
  "troughCenter": [0.38, 0.415, -2.86],
  "portaCenter": [-0.55, 0.0, -5.18],
  "planterSpots": [[-3.30, 2.59, -0.665, 0.30]],
  "ivyLeaves": [
    [-3.82, 1.45, -0.47, 0.54, 0.72, -0.43, 0.08, 0.26, -0.96, 0.105, 0.34, 0]
  ]
}
```
- Each `ivyLeaves` 12-tuple is `[px, py, pz, dx, dy, dz, nx, ny, nz, leafSize, ageTip0to1, kind0Leaf1Blossom]`.
- Every mesh vertex in `scene.glb` carries `FLOAT_VECTOR` `_tg_detail = (pieceHash, float(subType) + clamp(gradT, 0.002, 0.996), bevelEdgeMask)`.

---

## End-to-End 6-Phase Multi-Agent Workflow

### Phase 1: Autonomous Historical Autoresearch & Complete Estate Production Chain
1. Activate **`tiny-glade-historical-autoresearch`** and run its multi-source autoresearch CLI (Wikipedia, Wikidata, Met Museum Open Access, and Wikimedia Commons) before modeling any historical or regional building:
   ```bash
   uv run --with requests --with pillow .agents/skills/tiny-glade-historical-autoresearch/scripts/autoresearch_historical_architecture.py \
     --topic "Watermill" \
     --comparanda-queries "Cotswold stone watermill,Medieval millrace wheel,English stone bridge" \
     --met-query "medieval architectural stone" \
     --limit 10 \
     --output-dir ./scratch/comparanda
   ```
2. Inspect `historical_dossier.json` + `historical_comparanda_board.jpg` + [architectural_theme_adapters.md](./references/architectural_theme_adapters.md) to map verified masonry bonds, roof pitches, **the complete working estate production chain** (*pars urbana / rustica / fructuaria*: granaries, silos, presses/mills, ovens, forges, shrines, carts, period livestock), regional botany, and the `anachronism_blocklist` onto *Tiny Glade*'s cozy proportions (plump `1.2–2.0 cm` bevels, `3–5 cm` ridge sag, `1.4%` wall taper).

### Phase 2: Single-Source-of-Truth Layout (`farmEstateLayout.ts`), Multi-Culture Theme & Horizon Skirt Blueprint
- Read [shared_multiculture_engine_and_outbuildings.md](./references/shared_multiculture_engine_and_outbuildings.md) and define **one zero-dependency coordinate & cultural theme contract upfront** before launching any parallel workers:
  - **Single-Source Estate/District Layout (`farmEstateLayout.ts` / `clearanceField.ts`):** Define all crop beds (`0.90 m` cruciform alleys), vineyard rows (`1.00 m` *antes* lanes), enclosures, `FARM_FENCE_SEGMENTS`, warped pond SDFs (`samplePondEllipticalDist`), and outbuilding boxes + **walkable exterior work aprons** (`apronX`, `apronZ`) with **`>= 1.20–1.55 m` clear walkways** in ONE shared module imported by terrain, crops, outbuildings, livestock, and villager NavGrids.
  - **17-Culture Shared Engine (`src/engine/` + `src/worlds/{farms,cities,factories}/`):** Resolve `CultureThemeSpec` via `resolveWorldCultureId(domain, slug, year)` across all 17 cultures and 9 procedural roof generators (`createCulturalBuildingMesh`), keeping pure TypeScript simulation state (`GameState` / city demographics / farm manifests) strictly decoupled from Three.js scene adapters.
  - **Seamless Horizon Skirt:** Specify the **`r = 54..176 m` outer 3D valley skirt** (`-1.4 m` inner seam tuck) + `0.25`-alpha horizon silhouette rings so terrain never terminates in a tabletop drop-off.

### Phases 3–5: Parallel Strictly-Disjoint File Subagent Partitioning (Zero Merge Conflicts)
Enforce **Strictly-Disjoint File Ownership** whenever launching parallel `self` subagents via `invoke_subagent`:
- **Upfront Contract Lock:** The coordinator authors/locks shared coordinate/type contracts (`farmEstateLayout.ts`, `cultureTheme.ts`, `scene_anchors.json` schema) **first**, then assigns **1 exclusive file or directory slice per subagent** — zero shared barrel or scene-root edits during fan-out!
- **Deterministic Scene Assembly Order (Coordinator Post-Join):** When wiring subsystems in `RomanGladeApp.tsx` / world scene adapters, **ALWAYS instantiate `createRomanOutbuildings` (and paved `Flagstone` / quay pads) BEFORE `createRomanVillagers` / `createTinyGladeNavGrid`** so `scene.updateMatrixWorld(true)` raycast-snaps actor feet onto named `Flagstone` work aprons at **`0.1 mm` precision**!
- **Phase 3 (Subagent A) — Blender Architecture, `< 25`-Draw-Call Outbuildings & `BVHTree` Auditor** (`tiny-glade-blender-kit` + `tiny-glade-collision-auditor`):
  - Owns `blender/build_scene.py`, `public/models/scene.glb`, `public/models/scene_anchors.json`, and/or `src/scene/romanOutbuildings.ts` (`src/engine/architecture/tinyGladeBuildingKit.ts`).
  - Merges static stone, *intonaco* plaster, terracotta, aged oak, wrought iron, and goods per material (`< 25` total draw calls via `OutbuildingBatch` + `aObMeta` hash decorrelation, `#3b263e` plum ground-contact darkening, `gl_FragColor.a = 0.88`, and **`-0.26..-0.34 m` recessed stone plinth skirts** so sloped hillside foundations never float!); builds `Freeze`-safe `update(elapsed)` historical machinery (*horreum* hoist, counter-rolling *trapetum* lava *orbes*, helical *coclea* screw *prelum* press, `< 0.85` bloom-capped *fabrica* forge + concertina bellows, hourglass *mola asinaria* + beehive *furnus*, *apiarium* 24 Lissajous bees at `alpha = 0.25`, solid-wheel *plaustrum*); runs `tg_bvhtree_audit.py` to `0` overlaps.
- **Phase 4a (Subagent B) — Three.js Shaders, Weathering, Volumetrics & Atmosphere** (`tiny-glade-threejs-shaders`):
  - Owns `src/scene/materialEnhancer.ts`, `src/scene/skyAndLighting.ts`, `src/scene/volumetricLight.ts`, and `src/scene/postprocessing.ts` (`renderer.toneMapping = THREE.NoToneMapping`).
  - Wires `_tg_detail -> aTgDetail`, 6 rock/brick micro-structures, 9-layer micro-weathering, calm meniscus water + `uWaterClipY` submersion, Dusk-only windows (`timeOfDay > 0.80`), bloom-capped forge/oven embers (`< 0.85` luminance / `<= 1.65`), 3D cumulus clouds, shadow-marched god rays + Fresnel 3D sunbeam curtains + pollen motes, and separated-FBO plum Contact AO (`alpha < 0.6` foliage/bee/horizon-ring skip).
- **Phase 4b (Subagent C) — Seamless Horizon Valley Skirt, Crops, Meadow, Gouache Trees & 3D Cordate Ivy** (`tiny-glade-foliage-ivy-and-meadow`):
  - Owns `src/scene/clearanceField.ts`, `src/scene/textures.ts`, `src/scene/foliageAndTerrain.ts`, `src/scene/romanBackgroundVista.ts`, and `src/scene/romanCropFields.ts`.
  - Instantiates sculpted inner terrain + **`r = 54..176 m` outer 3D valley skirt** (`-1.4 m` inner tuck) + distant groves + `0.25`-alpha 2D/2.5D horizon hill rings, spherical-normal gouache trees, `270k`-blade FBM-wind grass, pre-1492/cultural crop beds, and `ivyLeaves` 10-vertex 3D cordate leaves & 5-petal blossoms.
- **Phase 5 (Subagent D) — Woodland Fauna, Sculpted Livestock & 14-State Roblox R15 Villagers** (`tiny-glade-woodland-fauna` + `tiny-glade-roblox-characters`):
  - Owns `src/scene/woodlandFauna.ts`, `src/scene/romanFarmAnimals.ts`, `src/scene/romanCharacterRig.ts`, and `src/scene/romanVillagers.ts`.
  - Instantiates single-occupancy raycasted birds/squirrels/goats, `uWaterClipY`-submerged pond ducks/geese, sculpted gouache livestock (`>= 1.2 m` pen walkways, `>= 1.4 m` villager buffer), 4-phase A* meadow rabbits (`>= 0.74 m` peer separation, zero hop-in-place), 4-wing butterflies, and matte-gouache Roblox R15 villagers (`r_hair >= r_skin + 13 mm` crown-safe headwear, `>= +6 mm` torso-garment SDF clearance, 10-to-14-state crossfade mixer, velocity-space right-hand sidestep, and single-token gate mutex).

### Phase 6 — Two-Tier Mandatory Comprehensive Art Review (Headless 6-Gate Critic + Live Browser Macro Audit)
**NEVER stop after `pnpm exec tsc --noEmit` compiles, after `.glb` exports, or after taking one wide hero screenshot!** Every build or scene edit MUST pass **BOTH** tiers of our comprehensive art review before completion:

1. **Tier 1 — Headless Node/TSX 6-Gate 3D Scene, `360°` Horizon-Raycast, Camera-NDC, SDF & `1,200`-Frame Motion Critic (`tiny-glade-collision-auditor`):**
   - Run via `pnpm exec tsx` **before** opening the browser (and as your primary deterministic 3D scene verifier whenever the webview is closed or unavailable!).
   - Programmatically mounts the real scene modules (outbuildings **before** villagers!) and asserts: (G1) `< 25` outbuilding draw calls & `-0.26..-0.34 m` slope-skirt terrain embedding (`0` floating corners), (G2) `>= 1.20 m` 2D OBB/circle walkway separation + A* reachability to every `apronX/apronZ`, (G3) `>= +6 mm` character head-crown & torso-garment SDF clearance + R15 joint invariants (`knee.x >= 0`, `elbow.x <= 0`), (G4) **`360°` Horizon-Raycast sweep** (`0` sky leaks or tabletop drop-offs across `r = 54..176 m`), (G5) **Camera-NDC framing audit** across all HUD presets, and (G6) **`1,200`-Frame (`20 s @ 60 Hz`) motion & `Freeze` idempotency simulation** (`0` NaN matrices, `0` rabbit hop-in-place stalls, `0` villager lane/gate deadlocks).
2. **Tier 2 — Live Multi-Angle Macro Browser Audit + Independent Visual Art Critic Subagent:**
   - Launch the `browser` subagent (`Model: "flash"`, `1280x800`) to capture macro (`2.0–4.0 m`), `360°` orbit, `Diorama`, 4-preset lighting, and unpaused `t = 0 s / +4 s / +8 s` frames:
   - **STRICT BROWSER SAFETY & VERIFICATION RULES:**
     - **NEVER click download-triggering HUD `Photo` / export buttons** (capture viewport screenshots exclusively through the browser subagent's native screenshot capability!).
     - **ALWAYS cross-verify subagent claims, visited localhost/origins, and screenshot file paths against the host's `BROWSER_HOST_FACTS` system message** — never cite unverified claims or screenshots not listed in `BROWSER_HOST_FACTS`, and report honestly if `BROWSER_HOST_FACTS` indicates a blocked/unreachable target.
   - Pass all `BROWSER_HOST_FACTS`-verified close-up, `360°`, and motion screenshots alongside `historical_comparanda_board.jpg` to a **dedicated Independent Visual-Review Art Critic Subagent** (`research` or `self`) and iterate code fixes until `0` defects remain.

---

## Mandatory Comprehensive Art & Visual Review Gate (NEVER Stop Early)

Before ANY *Tiny Glade* scene, character, animal, building, or visual update is declared complete, **all 6 parts of this Hard Completion Gate MUST pass with zero open defects**:

1. **Programmatic Geometry & SDF/BVHTree Clearance Audit:**
   - **Architecture & Ivy (`tg_bvhtree_audit.py`):** `0` unintended building/roof/window/shutter/stair/cobble triangle overlaps, `0` buried interior islands, and `0` 3D `ivyLeaves` window/door keep-out violations.
   - **Outbuilding & Fence Walkway Separation:** `>= 1.20 m` clear navigable spacing between separate outbuildings, paddock fences/pens, walls, and raised crop beds.
   - **Character Crown & Garment SDF Clearance (`>= +6 mm`):** Programmatic verification across every villager archetype that beveled-cylinder skin heads **never** poke through hair caps, buns, wreaths, hoods, or hats (`r_hair(y) >= r_skin(y) + 13 mm` nominal / `>= +6 mm` minimum all the way past `skinTopY + 12 mm`, eliminating `cos(u)` crown collapse and `apexZ` bald-spot bugs!) and garments **never** diagonal-slice flat `0.38 × 0.20 m` R15 chamfered-block torsos.
2. **Macro Character & Garment Crown/Back/Prop Inspection (`2.5–4.0 m` Zoom):**
   - Zoom the live browser camera within **`2.5–4.0 m`** of villagers from **front, side, back, and overhead `45°` crown** angles (`Freeze` ON):
   - Verify **zero** bald/tonsure head-through-hair penetration, **zero** inside-out garment backfaces or torso corner pokes, crisp readable **3D bead eyes, angled brows, rosy cheeks & unobstructed curved smiles**, and clean **3D hand-prop grip alignment** across two-handed carries and active estate work poses.
3. **Macro Fauna & Livestock Species-by-Species Audit (`2.0–4.0 m` Zoom):**
   - Inspect **every** woodland critter and farm animal species up close:
   - Verify plump matte gouache shading (`roughness ~ 0.88–0.90`, `#3b263e` warm plum belly bounce, `+2 cm` puddle shadows — **never** shiny plastic or disconnected primitive ping-pong spheres!).
   - Verify **waterline submersion clipping (`uWaterClipY`)** at water-grazing angles so swimming ducks/geese never walk on top of water on visible legs.
   - Verify **raycasted single-occupancy rock-ledge & roof perches** (`0` sunken half-bodies in boulders, `1` animal per ledge), non-overlapping fences/pens (`>= 1.2 m` walkways), and `>= 1.4 m` villager clearance.
4. **Architecture, Outbuildings & Working Machinery Macro Check (`2.0–4.0 m` Zoom):**
   - Inspect the primary hall AND **every auxiliary working estate structure** (*horreum*, *silo*, *torcularium* press, *fabrica* forge/workbench, *furnus* bread oven, shrine, carts), re-entrant roof valleys, conical turret apices, **`-0.24 m` foundation slope-skirts** (verify **zero** floating downhill corners on sloped ground!), and animated mill/press/wheel/bloom-capped ember (`<= 1.65`) elements, cross-checked against `historical_comparanda_board.jpg`.
5. **`360°` Horizon, Terrain-Edge & Multi-Preset Atmosphere Sweep (`Sunset`, `Morning`, `Midday`, `Dusk` + `Diorama` Bird's-Eye):**
   - Orbit a full **`360°`** (`0°`, `90°`, `180°`, `270°`) AND check high-altitude **`Diorama` bird's-eye view**:
   - Verify **ZERO sharp square terrain-edge drop-offs** — confirming the **`r = 54..176 m` extended 3D valley skirt** (`-1.4 m` inner seam tuck) stitches seamlessly to the inner meadow, bridged by distant groves/landmarks and **2D/2.5D atmospheric hill silhouette rings** emitting **`gl_FragColor.a = 0.25`** so `ContactAOShader` (`base.a < 0.6`) never outlines horizon cutouts!
   - Verify all 4 lighting presets (`Sunset`, `Morning`, `Midday`, `Dusk`): zero daytime yellow neon windows (`<= 0.80`), smooth crepuscular god rays & 3D sunbeam curtains (`0` frustum-box seams), and `0` WebGL2 FBO feedback loops.
6. **Unpaused Multi-Second Motion & Traffic Liveness Audit (`t = 0 s`, `t = +4 s`, `t = +8 s`):**
   - With `Freeze` **OFF**, capture sequential frames at `t = 0 s`, `t = +4 s`, and `t = +8 s` + verify **`0` console errors**:
   - Confirm rabbits traverse real **`3.6–11.5 m` A* paths** with full mid-air `+44%` body opening (**`0` hopping in place!**), and villagers smoothly work across outer estate stations with **velocity-space right-hand sidestep** & **single-token gate mutex** (**`0` stuck head-on deadlocks, `0` walking inside raised crop beds!**).
- **Mandatory Fix-and-Reverify Loop:** Spawn an **Independent Art Critic Subagent** to audit every captured screenshot against all 6 gates above. If either your browser inspection or the Art Critic flags *any* defect — even a subtle silhouette crease, crown/garment poke, floating corner, water-walking leg, horizon seam, or animation stall — you **MUST** fix the code and re-capture macro verification screenshots before considering the artwork done!

---

## Hard Style, Build & Engineering Integrity Gates

- **Python (`uv run` ONLY, ABSOLUTE ZERO `try`/`except`):** Always invoke Python via `uv run`. **NEVER** write `try` or `except` anywhere in `.py` scripts, Blender `execute_blender_code` snippets, or Markdown Python examples; validate explicitly with `if`, `in`, `.get()`, and `isinstance()` so bugs fail loudly and immediately.
- **JavaScript / TypeScript (`pnpm` ONLY, `0` Type or Lint Warnings):** Always use `pnpm` (`pnpm exec tsc --noEmit && pnpm exec eslint . --max-warnings=0`). Enforce `0` `any` types, `0` unused bindings, and full `dispose()` cleanup on every `BufferGeometry`, `Material`, and `WebGLRenderTarget`.
- **ZERO Mock or Fake Data:** Never invent placeholder JSON, synthetic museum IDs, stub coordinates, or fake telemetry; if live API data or scene assets are missing or malformed, fail immediately so the root bug is fixed.
- **Ten Visual & Workflow Anti-Patterns (Never Ship):**
  1. No uniform cellular Voronoi pockmarks on rocks or bumpy (`> 0.005`) cottage-cheese plaster.
  2. No spline-stamped multi-leaf sprite cards ("green caterpillars") or mathematical `cos/sin` barber-pole post spirals.
  3. No glowing neon-yellow windows during Morning, Midday, or Sunset (`timeOfDay <= 0.80`), and no uncapped (`>= 0.85` ember luminance / `> 1.65`) white-hot forge/oven bloom blowouts.
  4. No continuous pulsing concentric sine-wave rings on water, and no unclipped duck/goose stick legs walking on top of water (`uWaterClipY` required).
  5. No uniform global sine-wave grass motion or bare dirt moats around cobblestones.
  6. No un-audited wing junctions, roof-clipped shutters, floating `z = 0` foundations on sloped terrain (`-0.26..-0.34 m` slope skirts required), or villagers instantiated *before* `Flagstone` outbuilding pads (`0.1 mm` raycast snap required).
  7. No un-feathered geometric spotlight cones, narrow `g > 0.85` Mie phase dropouts, or un-clamped shadow-frustum box edges on volumetric sunbeams.
  8. No sharp square tabletop terrain-edge drop-offs or `alpha = 1.0` Contact-AO outlines on distant 2D/2.5D horizon silhouette rings or flying bees (`gl_FragColor.a = 0.25` required).
  9. No `cos(u)` / `apexZ` crown-collapsing bald spots on Roblox cylinder heads, torso-slicing elliptical garments, or primitive sphere-blob quadruped livestock.
  10. **Never click HUD `Photo` download buttons, never trust unverified browser claims without `BROWSER_HOST_FACTS`, and never stop early** after `tsc`, `.glb` export, or a single wide hero screenshot without completing **Phase 6 — Two-Tier Mandatory Comprehensive Art Review**!
