---
name: tiny-glade-blender-kit
description: >-
  Procedural Blender 4.x and 5.0 BMesh architecture, masonry, roof, cobblestone, water, climbing ivy, and 3D moss kit for Tiny Glade diorama environments. Activate whenever building or editing 3D buildings, plaster walls, stone quoins, radial arch voussoirs, clipped arch spandrels, sagging gable roofs, bell-flared conical turret roofs, Voronoi cobblestones, bare-twig forking ivy, or `.glb` + `scene_anchors.json` exports via Blender MCP.
---

# Tiny Glade Blender Procedural Architecture Kit

Build sunlit, hand-crafted miniature 3D architecture in Blender 4.x / 5.0 with tactile stone bevels, face-poked `_tg_detail` shader metadata, gap-free masonry arches and conical roofs, Lloyd-relaxed Voronoi cobblestones, crooked `#3f2e22` bare-twig ivy, and plump 3D moss cushions.

## Dependencies

Load and use alongside:
- **`blender-mcp`:** Driving live `execute_blender_code` and `look()` viewport inspection calls.
- **`blender-scene-design`:** Real-world scale, grounding, golden-hour preview sun/sky lighting, and hero camera framing.
- **`tiny-glade-collision-auditor`:** Mandatory `BVHTree` mesh-overlap, interior-buried island, tower-window sector, and 3D `ivyLeaves` keep-out audit before exporting `.glb`.

For deep mathematical derivations, per-primitive parameters, all 9 cultural roof silhouettes, and centered-pivot historical machinery recipes, consult [`references/masonry_roofs_cobbles_and_props.md`](./references/masonry_roofs_cobbles_and_props.md) and [`../tiny-glade-environments/references/shared_multiculture_engine_and_outbuildings.md`](../tiny-glade-environments/references/shared_multiculture_engine_and_outbuildings.md).

---

## Quick Start Inside `execute_blender_code`

Import and reload [`scripts/tg_mesh_kit.py`](./scripts/tg_mesh_kit.py) directly inside Blender MCP's Python execution environment so every mesh carries `_tg_detail` and exports cleanly:

```python
import importlib
import random
import sys
import bpy
from mathutils import Vector

KIT_DIR = "/Users/lrh/Projects/citygen/.agents/skills/tiny-glade-blender-kit/scripts"
if KIT_DIR not in sys.path:
    sys.path.insert(0, KIT_DIR)

import tg_mesh_kit as tg
importlib.reload(tg)

rng = random.Random(42)
scene_col = bpy.data.collections.get("Diorama") or bpy.data.collections.new("Diorama")
if scene_col.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(scene_col)

stone_mats = [
    tg.make_mat("Mat_Stone_HoneyLimestone", "#dec9a3", 0.90),
    tg.make_mat("Mat_Stone_DoveRiver", "#bfb9ad", 0.88),
    tg.make_mat("Mat_Stone_RoseTufa", "#d5b394", 0.91),
    tg.make_mat("Mat_Stone_IvoryTravertine", "#eae0c9", 0.89),
    tg.make_mat("Mat_Stone_Fieldstone", "#aba089", 0.92),
    tg.make_mat("Mat_Stone_RomanBrick", "#ba5d40", 0.89),
    tg.make_mat("Mat_Stone_Mortar", "#86755e", 0.96),
]
plaster_mat = tg.make_mat("Mat_Plaster_Cream", "#ead6b8", 0.93)

# 1. Smooth gently bowed & tapered plaster wall
tg.create_smooth_plaster_wall_obj(
    "Cottage_Plaster_Body", (6.2, 4.5, 4.2), Vector((0.0, 0.0, 0.0)), plaster_mat, collection=scene_col
)

# 2. Multi-material stonework BMesh with _tg_detail + face-poked bevel wear
bm_stone, lay_s = tg.new_detail_bm()
tg.add_alternating_corner_quoins_bm(bm_stone, lay_s, Vector((0.0, 0.0)), 6.2, 4.5, 4.2, rng)
tg.add_true_arch_voussoirs_bm(
    bm_stone, lay_s, (0.0, 1.48), 2.29, r_inner=0.65, r_outer=0.95, depth_y=0.28, n_voussoirs=9, rng_inst=rng
)
tg.link_multimat("Cottage_Stonework", bm_stone, stone_mats, smooth=False, collection=scene_col)

# 3. Export GLB + Y-up Three.js scene_anchors.json
anchors = {
    "lanterns": [tg.to_three_coords(-1.10, 2.54, 1.82)],
    "ivyLeaves": tg.pack_ivy_leaves_for_three([]),
}
tg.export_glb_and_anchors(
    glb_path="/Users/lrh/Projects/citygen/public/models/scene.glb",
    anchors_path="/Users/lrh/Projects/citygen/public/models/scene_anchors.json",
    anchors_dict=anchors,
    export_collection=scene_col,
)
```

---

## The `_tg_detail` Custom Vertex Attribute Contract

Every `BMesh` created via `bm, lay = tg.new_detail_bm()` allocates a `FLOAT_VECTOR` vertex layer named `_tg_detail` (`aTgDetail` in Three.js GLSL) packed via `tg.pack_meta(piece_hash, sub_type, grad_t, edge_mask)`:

| Component | Formula | Range | Shader Meaning |
| :--- | :--- | :--- | :--- |
| **`_tg_detail.x`** | `piece_hash % 1.0` | `[0.001, 0.999]` | Per-stone / per-tile / per-plank deterministic color & grain variation (`hash01(seed)`). |
| **`_tg_detail.y`** | `float(sub_type) + clamp(grad_t, 0.002, 0.996)` | `sub_type + (0, 1)` | Integer part `floor(y)` selects material micro-structure (`sub_type`); fractional part `fract(y)` encodes normalized height/row/radial gradient `grad_t`. Clamping to `[0.002, 0.996]` prevents GPU interpolation from bleeding into adjacent integer `sub_type` buckets. |
| **`_tg_detail.z`** | `edge_mask` | `[0.0, 1.0]` | `1.0` on beveled outer edges/rims and `0.0` at poked planar face interiors (`bmesh.ops.poke`), driving hand-painted warm chisel highlights on edges without muddy wireframe lines. |

### Canonical `sub_type` Assignments
- **Masonry (`STONE_LIST`, indices `0..6`):** `0` Honey Limestone (`34%`), `1` Dove-Grey River Stone (`20%`), `2` Rose Tufa (`20%`), `3` Ivory Travertine (`16%`, keystones/capitals), `4` Olive Fieldstone (`10%`), `5` Roman Terracotta Brick (*lateres*), `6` Recessed Dark Lime Mortar.
- **Terracotta Roof Tiles (`TERRA_LIST`, indices `0..4`):** `0..4` five warm clay firing hues (`#c7613d`..`#9b4730`), with `grad_t` rising from `0.07` (damp mossy eaves) to `0.96` (sun-bleached ridge).
- **Window Glass (`Mat_Window_Glass`):** `sub_type = 1` for cozy Dusk-lit interior panes (~65% of windows), `sub_type = 0` for unlit slate-plum panes.
- **Water (`Mat_Water_Basin`):** `sub_type = 0` circular radial disk (`grad_t = r / R`), `sub_type = 1` rectangular trough Chebyshev grid (`grad_t = max(|2*tx - 1|, |2*ty - 1|)`).
- **3D Moss Cushions:** `sub_type = 0` lush forest bryophyte (`62%`), `sub_type = 1` sunlit chartreuse-gold cushion (`38%`), with `grad_t = dome_t` and `edge_mask = 1.0 - dome_t`.

### How `bmesh.ops.poke` Creates Crisp Painted Edge Wear
If every vertex of a beveled cube had `edge_mask = 1.0`, interpolation across the main quad would stay `1.0` everywhere and erase edge contrast. `add_detailed_box_bm` (as well as `add_true_arch_voussoirs_bm`, `add_clipped_arch_spandrel_bm`, `add_conical_tegula_wedge_bm`, and `build_voronoi_cobbles_bm`):
1. Assigns `edge_mask = 1.0` to all chamfer/corner vertices after `bmesh.ops.bevel`.
2. Selects the main planar faces (`area > threshold`) and calls `poke_ret = bmesh.ops.poke(bm, faces=large_faces)`.
3. Assigns `edge_mask = 0.0` to `poke_ret["verts"]` at each face centroid, producing a smooth radial `0.0 -> 1.0` edge-wear falloff toward every chiseled arris.

---

## Coordinate Mapping & glTF / `.glb` Export Rules

Blender uses right-handed **Z-up** `(bx, by, bz)`, whereas glTF 2.0 (`export_yup=True`) and Three.js use right-handed **Y-up** `(tx, ty, tz)`. Every anchor position and unit direction exported to `scene_anchors.json` MUST pass through `tg.to_three_coords`:

$$\text{to\_three}(b_x, b_y, b_z) = [b_x,\; b_z,\; -b_y]$$

Always export `.glb` via `tg.export_glb_and_anchors(...)` (or equivalent explicit RNA property checks):
- `export_format="GLB"`
- `export_apply=True` (bakes object transforms)
- `export_yup=True` (matches `to_three_coords` exactly)
- `export_attributes=True` (preserves `_tg_detail` in glTF primitive attributes)
- `export_vertex_color="NONE"` (checked via `"export_vertex_color" in gltf_props` so Blender does not inject a white `COLOR_0` layer that multiplies/overrides custom shaders)
- `use_selection=True` while hiding preview sun/sky/camera collections so lights and cameras never pollute `scene.glb`.

---

## Foundation Plinth Skirts (`-0.26..-0.34 m`), `< 25` Draw-Call Material Merging & Outbuilding Craft

1. **Mandatory `-0.26..-0.34 m` Sloped Foundation Plinth-Skirt Law (Zero Floating Downhill Corners):**
   - Whenever a main hall, portico pier, buttress, stair cheek, garden wall, `Flagstone` work pad, or auxiliary outbuilding rests on gently rolling meadow or sloped terrain (`z != 0`), terminating masonry/plaster bases flat at `z = 0.000 m` exposes ugly daylight gaps beneath downhill corners!
   - Sample `minY..maxY` across each building's footprint (`maxGroundInBox`) and plunge every stone socle, *suspensurae* pier shoe (`-0.30 m`), cylindrical silo plinth (`-0.34 m`), shrine base (`-0.28 m`), and `Flagstone` apron skirt (`-0.26..-0.28 m`) **at least `-0.26..-0.34 m` below the lowest local slope corner** with full `_tg_detail` / `aObMeta` stone faces and `#3b263e` plum ground-contact darkening (`relY = worldY - localGroundY`).
2. **`< 25`-Draw-Call Material Merging & Named `Flagstone` Raycast Pads:**
   - Whether building outer estate structures in Blender (`tg_mesh_kit.py` -> `.glb`) or procedurally in Three.js (`OutbuildingBatch` in `romanOutbuildings.ts` / `createCulturalBuildingMesh` in `tinyGladeBuildingKit.ts`), **merge all static stone, plaster, terracotta, aged oak timber, wrought iron, and organic goods into single per-material meshes** (`< 25` total draw calls across all 7+ outbuildings; `1–2` draw calls per `CulturalBuildingMesh`) using `pieceHash` to decorrelate 3D FBM grain and `gl_FragColor.a = 0.88` for Contact AO!
   - Emit separate named `Flagstone` apron meshes (`Torcularium_Flagstone_Pad`, `Fabrica_Flagstone_Pad`, `Pistrinum_Flagstone_Pad`) and instantiate outbuildings **before** villagers so `buildVillagerNavGrid` raycast-snaps actor feet onto stone pads at **`0.1 mm` precision**.
3. **Auxiliary Farmstead & Multi-Culture Workshop Proportions (*Tiny Glade* Pocket Craft):**
   - Scale working estate outbuildings (*horreum* on 8 *suspensurae* piers, *turris granaria* *opus listatum* silo, *torcularium* rotary *trapetum* + screw *prelum*, *fabrica* `< 0.85` bloom-capped forge + concertina bellows + *mensa materiaria*, *pistrinum* hourglass *mola* + beehive *furnus*, *compitum* shrine, *apiarium* hives, solid-wheel *plaustrum*, or their cultural counterparts across all 17 cultures) to **`45–70%` of the primary hall's ridge height** (`eaves 2.0–2.8 m`, footprints `2.4×3.0 m` to `4.8×6.2 m`) with **`>= 1.20 m` clear exterior walkways**.
   - Place **exact centered local origins** (`(0, 0, 0)` in local rotor/hinge space) on every animated machinery part (planetary *orbes*, helical *coclea* screws, *prelum* beams, bellows paddles, *shaduf* sweeps, waterwheels, *Luken* hoists, steam walking-beams) so `Freeze`-safe `update(elapsed)` kinematics never wobble eccentrically.

---

## Common Mistakes & Hard Prevention Rules

1. **`bmesh.ops.create_icosphere` `ret["verts"]` Rule (Never Slice `bm.verts`):**
   - `bmesh.ops.create_icosphere` can reallocate internal `BMVert` Python wrappers and does not guarantee index ordering relative to `set(bm.verts)` snapshots.
   - **Always** capture `ico_ret = bmesh.ops.create_icosphere(...)` and iterate `new_vs = ico_ret["verts"]` and `new_fs = list({f for v in new_vs for f in v.link_faces})` directly (as implemented in `add_moss_cushion_cluster_bm`).
2. **Non-Convex Circle Spandrel Clipping Rule:**
   - Never clip an arch spandrel stone sequentially against multiple chords of the inner arch circle — intersecting complements of convex half-planes creates non-convex L-shaped polygons that self-intersect during bevel/poke.
   - **Always** clip each rectangular spandrel block against the **single local tangent half-plane** evaluated at that block's midpoint angle (`add_clipped_arch_spandrel_bm`), backed by a recessed mortar spandrel plate.
3. **Conical Roof Wedge Rule (Never Place Rectangular Tiles on Cones):**
   - Rectangular boxes arranged on a conical turret gape into dark triangular voids near the apex or overlap chaotically at the eaves.
   - **Always** use `add_conical_turret_roof_bm` / `add_conical_tegula_wedge_bm` (true curved conical-frustum wedges with `cb = min(bevel_amt, min_arc_top * 0.28, thick * 0.34)`), backed by a recessed dark shadow-core cone and capped with a flared apical collar + finial overlapping `s >= 0.915`.
4. **Zero Lumpy Plaster, Zero Floating `z = 0` Slope Bases & Zero "Green Caterpillar" Ivy:**
   - Never apply noisy vertex displacement (`> 0.005`) to plaster walls (`create_smooth_plaster_wall_obj` uses a smooth `6 mm` sine bow), and never cut sloped building/pier foundations flat at `z = 0.000 m` without a **`-0.26..-0.34 m` terrain-embedded slope skirt**.
   - Never stamp leaf-cluster ribbons along curves or wrap posts in `cos/sin` barber-pole spirals; always grow crooked `Y`-forking `#3f2e22` bare-twig stems via `grow_forking_planar_ivy` with both 2D `keep_outs` and 3D `leaf_3d_keep_outs` AABBs.
5. **City Prop GLB Forge & Procedural `TgGeoBuilder` Hygiene (NEVER Ship Floating, Inside-Out, or Washed-Out Props):**
   - **Real-world scale, grounding & forward axis:** Every standalone city prop GLB (`public/worlds/cities/props/*.glb`) must sit grounded at `minY ≈ 0` (or intentional `-0.02..-0.04 m` masonry/slope skirt, never floating `> +0.02 m`), match real-world human scale (`pigeon-flock` ~0.3–0.6 m, `brazier-tripod` ~1.7–1.8 m, stalls ~2.2–3.5 m), and document its forward axis (Blender stalls facing `-Z` require `yaw: Math.PI` in `props.ts`).
   - **Connected stems/bases on flora & planters:** Always root potted shrubs (`u17-pot-myrtle`, `u17-pot-rose`, `u17-pot-laurel`) with woody stems rising out of the pot soil into overlapping foliage puffs — never leave an air gap above the pot rim. Keep `wall-ivy` flush (`+0.02 m`) and trailing `box-planting` vines strictly on the outer (`+Z`) rim so vines never clip backward into house walls.
   - **Three.js procedural geometry kit (`tgGeometryKit.ts`, `livingNature.ts`, `propLayer.ts`):** Always convert hex sRGB strings to **linear** floats via `parseLinear()` before writing vertex `color` attributes (raw sRGB hex bytes wash out colors in WebGL linear workflow!), verify outward CCW winding on BOTH procedural `cylinder()` sides AND `foliagePuff()` rings/pole caps (`r < rings - 1` emits `(a, c, b)` to seal North Pole `a === d`, `r > 0` emits `(a, d, c)` to seal South Pole `b === c` — swapping conditions creates hollow topless inside-out bushes!), emit explicit `aMatClass`, and gate foliage canopy shadow shaders by `aLife` so out-of-era instances never cast phantom shadows onto the ground.
6. **Python `uv run` ONLY, ABSOLUTE ZERO `try`/`except` & ZERO Mock Data:**
   - Always execute standalone Python scripts via `uv run` (and JS/TS via `pnpm`). **NEVER** write `try` or `except` anywhere in `.py` files, Blender `execute_blender_code` scripts, or Markdown snippets; validate RNA properties, dictionary keys, and geometry counts explicitly with `if`, `in`, and `.get()`, and never use mock/fake data.

---

## Mandatory Comprehensive Art & Visual Review Gate (NEVER Stop Early)

**NEVER declare architectural modeling done right after `export_glb_and_anchors(...)` finishes or after a single wide preview render!** Every `.glb` architecture and outbuilding build MUST pass both programmatic collision auditing and close-up multi-angle visual inspection before completion:

1. **Pre-Export `BVHTree` & Attribute Integrity Gate:**
   - Run `tg_bvhtree_audit.py` across **all** main buildings, outbuildings, roofs, shutters, flowerboxes, cobbles, props, and 3D `ivyLeaves` until **`0` unintended triangle overlaps**, **`0` buried interior islands**, and **`0` window/door keep-out violations** remain.
   - Assert every exported mesh carries `_tg_detail` (`FLOAT_VECTOR`) with `grad_t` clamped strictly inside `[0.002, 0.996]` and `export_vertex_color="NONE"`.
2. **Macro `2.0–4.0 m` Architecture, Outbuilding & Foundation Inspection (Blender `look()` + Live Three.js Browser):**
   - **Downhill Foundation Slope-Skirt Sweep (`360°` Low Camera):** Orbit low around every sloped wall, column pier, step cheek, *horreum* staddle pier, *furnus* base, and garden wall in the live Three.js terrain — confirm **`-0.24 m` foundation skirts** seat cleanly into turf with **zero floating corners or daylight gaps**.
   - **Outbuilding & Working Machinery Macro Check:** Zoom within `2.5–4.0 m` of every *horreum*, *silo*, *torcularium* press, *fabrica* forge/anvil/workbench, *furnus* oven, shrine, and cart — verify crisp chiseled bevel wear (`edge_mask`), `>= 1.20 m` walkway spacing, and wobble-free rotation/stroke alignment on animated wheels, screws, and press beams.
   - **Roof Valleys, Conical Apices & Swung Shutters:** Confirm zero conical turret apex gaps, clean re-entrant roof valley flashing, `>= 30–35 cm` clearance beneath upper window sills/corbels/shutters, and exposed crooked `#3f2e22` ivy twigs.
3. **Mandatory Fix-and-Reverify Loop:** If any close-up render or live browser view reveals a floating pier corner, roof-clipped shutter, buried quoin, un-beveled boxy outbuilding, or misaligned machinery pivot, fix `build_scene.py`, re-run `tg_bvhtree_audit.py`, re-export `scene.glb`, and re-capture macro verification screenshots before finishing!
