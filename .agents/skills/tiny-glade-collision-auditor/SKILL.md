---
name: tiny-glade-collision-auditor
description: >-
  Automated Blender 4.x and 5.0 `BVHTree` 3D mesh-penetration, interior-buried component, tower-window clearance, lantern bracket offset, cobblestone overlap, and ivy-window collision auditor for Tiny Glade dioramas. Activate before exporting any `.glb` scene via Blender MCP whenever auditing or fixing roof-window or shutter penetrations, buried wings, columns, quoins, or stairs, flowerbox overlaps, or 3D ivy leaves crossing windows and doors.
---

# Tiny Glade 3D Collision & Clearance Auditor

Eliminate every mesh penetration, roof-clipped shutter, buried architectural element, sunken lantern bracket, cobble-prop collision, and window-occluding ivy leaf **inside Blender before `.glb` export** using [`scripts/tg_bvhtree_audit.py`](./scripts/tg_bvhtree_audit.py) and targeted `look()` macro inspections.

---

## End-to-End Audit Workflow Inside `execute_blender_code`

Run [`scripts/tg_bvhtree_audit.py`](./scripts/tg_bvhtree_audit.py) right after building scene geometry (and **before** `export_glb_and_anchors`) so every architectural conflict fails loudly with exact world-space `(x, y, z)` coordinates:

```python
import importlib
import math
import sys
from mathutils import Vector

AUDIT_DIR = "/Users/lrh/Projects/citygen/.agents/skills/tiny-glade-collision-auditor/scripts"
if AUDIT_DIR not in sys.path:
    sys.path.insert(0, AUDIT_DIR)

import tg_bvhtree_audit as audit
importlib.reload(audit)

# 1. Pre-check analytical cylindrical tower vs. gable roof angular clearance (>= 35 cm)
occluded = audit.compute_tower_occluded_sector(
    tower_center_xy=Vector((-5.05, -1.65)),
    tower_radius=1.68,
    win_z_range=(4.82, 5.58),
    roof_center_xy=Vector((-1.34, -1.90)),
    roof_half_span_x=3.66,
    roof_half_run_y=2.81,
    roof_z_range=(4.29, 5.97),
    win_half_width=0.32,
    clearance=0.35,
)
if occluded is not None:
    print(f"Tower occluded roof sector: [{math.degrees(occluded[0]):.1f} deg, {math.degrees(occluded[1]):.1f} deg]")

# 2. Batch BVHTree triangle-overlap audit across critical architectural & prop pairs
pair_report = audit.audit_conflict_pairs([
    ("Domus_Shutters", "Porticus_Roof_Tiles", 1),
    ("Domus_Shutters", "Domus_WashingLine_Cloths", 1),
    ("Domus_Flowerboxes", "Villa_Earth_Beds", 1),
    ("Domus_Flowerboxes", "Porticus_Roof_Tiles", 1),
    ("Turris_Stonework", "Villa_Roof_Tiles_Main", 1),
    ("Cella_Roof_Tiles", "Domus_Stonework", 1),
    ("Villa_Lantern_Frames", "Domus_Plaster_Body", 1),
    ("Villa_Lantern_Frames", "Turris_Plaster_Body", 1),
    ("Courtyard_Voronoi_Cobbles", "Villa_Dolia_Amphorae", 1),
    ("Courtyard_Voronoi_Cobbles", "Villa_Outcrop_Rocks", 1),
    ("Pergola_Woody_Vines", "Domus_WindowGlow", 1),
    ("Pergola_Woody_Vines", "Domus_Shutters", 1),
])

# 3. Connected-island containment audit against closed building hulls
solid_hulls = ["Domus_Plaster_Body", "Cella_Plaster_Body", "Turris_Plaster_Body"]
buried_total = 0
for target_name in [
    "Domus_Stonework",
    "Domus_Shutters",
    "Turris_Stonework",
    "Turris_Stair_Plaster",
    "Cella_Porticus_Stonework",
    "Porticus_Columns_Plaster",
    "Pergola_Woody_Vines",
]:
    alerts = audit.find_buried_connected_islands(target_name, solid_hulls)
    buried_total += len(alerts)

# 4. Verify zero 3D ivy leaves / blossoms enter window, shutter, or door keep-out AABBs
leaf_audit = audit.audit_3d_points_against_keepouts(
    points_xyz=ivy_leaves_bl,
    keepout_aabbs=LEAF_3D_KEEP_OUTS,
    radius=0.04,
)

assert pair_report["all_passed"], f"Fix {pair_report['failed_count']} overlapping mesh pairs before export!"
assert buried_total == 0, f"Remove {buried_total} buried interior islands before export!"
assert leaf_audit["passed"], f"Fix {leaf_audit['violation_count']} 3D ivy leaf keep-out violations!"
```

---

## Interpreting Audit Metrics & Alerts

1. **`audit_object_pair_overlap` & `audit_conflict_pairs`:**
   - Converts both meshes to world-space triangulated `BMesh` instances and calls `bvh_a.overlap(bvh_b)`.
   - **`overlap_tris = max(tris_a, tris_b)`:** With `min_tris = 1` (the default `MAX = 0` column in the table), **even a single intersecting triangle** marks the pair `FAIL`.
   - **`WORLD CENTROID (m)`:** Reports the exact Blender `(x, y, z)` midpoint of all colliding triangles so you can immediately locate the offending shutter, tile, stone, or prop without guessing.
   - *When `min_tris > 1` is appropriate:* Only for intentional structural mortises (e.g., timber beams tenoned `2 cm` into masonry piers); **never** raise `min_tris` for shutters, windows, roofs, flowerboxes, lanterns, cobbles, or foliage.
2. **`find_buried_connected_islands`:**
   - Splits batched multi-piece meshes (`Domus_Stonework`, `Turris_Stonework`, `Domus_Shutters`, `Pergola_Woody_Vines`) into disconnected BMesh vertex islands and casts 3 skewed non-axis-aligned rays per vertex against closed solid hull BVHs (`Domus_Plaster_Body`, `Cella_Plaster_Body`, `Turris_Plaster_Body`).
   - Triggers an `ALERT` whenever an island's centroid lies `>= 6 cm` (`min_depth_inside = 0.06`) inside a solid hull and `>= 65%` of its vertices vote inside by odd/even ray parity.
   - Surface-mounted exterior details that intentionally embed `5–48 mm` into their own wall face (corner quoins, sills, `4 mm`-tucked moss cushions) automatically pass without false positives, while orphan quoins at L-wing junctions, tower belt stones continuing inside an abutting hall, or buried roof tiles immediately surface with exact coordinates.
3. **`audit_3d_points_against_keepouts`:**
   - Accepts raw `Vector`s, `(x, y, z)` tuples, or 6-element `IvyLeafRecord` tuples `(pos_bl, dir_bl, nrm_bl, leaf_size, tip_t, kind)` — testing **both** the petiole base `pos_bl` and the cordate leaf apex `pos_bl + dir_bl * leaf_size` against `(x0, x1, y0, y1, z0, z1)` AABBs padded by `radius`.

---

## Six Canonical Geometric Fix Patterns

### 1. Cylindrical Tower Occluded Angular Sector (`[theta_min, theta_max]`)
When a cylindrical tower (`Turris`) abuts a rectangular gable hall (`Domus`), an entire angular arc of the cylinder is swallowed by the hall body and overhanging roof slopes.
- Call `compute_tower_occluded_sector(...)` to obtain the blocked interval `[theta_min, theta_max]` (including `0.35 m` clearance + window half-width).
- Place tower windows, stone sills/lintels, mid-tower ashlar belt rings (`arc_deg_bounds=(82.0, 278.0)`), eaves brick collars, and curved exterior staircases **strictly outside** `[theta_min, theta_max]`, and verify each window angle with `assert is_tower_angle_clear_of_roof(ang, ...)`.

### 2. `>= 30–35 cm` Swung-Shutter & Sill Corbel Clearance Above Lean-To Roofs
Upper-story windows above a single-slope portico or lean-to shed fail if only the glass pane clears the roof while the **sill**, **flowerbox**, **twin stone corbels**, or **open shutters** clip the tiles:
- Compute the lowest Z of the window assembly:
  - Without flowerbox: $z_{\text{bottom}} = z_w - h_w/2 - 0.215$ (bottom of sill corbels).
  - With flowerbox + corbels: $z_{\text{bottom}} = z_w - h_w/2 - 0.350$.
- Compute the swung shutter's outer corner position: $\mathbf{p}_{\text{outer}} = \mathbf{p}_{\text{hinge}} + \hat{\mathbf{d}}_{\text{shutter}}(\theta_{\text{open}}) \cdot w_{\text{shutter}}$.
- Enforce $z_{\text{bottom}} - z_{\text{roof}}(x, y) \ge 0.32\text{ m}$ across the entire span $[x_w - w_w, x_w + w_w]$.

### 3. Re-Entrant Valley Eaves Trimming & Wing-Junction Quoin Skipping
Where a secondary gable wing (`Cella`) meets a taller primary wall (`Domus`) at right angles:
- **Trim Eaves Tiles Upslope:** On the abutting slope (`r == 0`) along the shared wall interval, shift eaves tiles upslope by `shift_x` (`~0.21 m`) and shorten tile length by `shift_x / cos(pitch)` so the lower tile lip meets the plaster flashing cleanly without piercing `Domus_Stonework` or `Domus_Plaster_Body`.
- **Tower-Roof Valley Gate:** Pass `skip_xy_fn=lambda x, y: math.hypot(x - tx, y - ty) < tower_r * 0.96 - 0.22` to `add_gable_roof_slope_bm` so zero roof tiles or rafters lie buried deep inside the tower cylinder.
- **Skip Re-Entrant Quoins:** Pass `skip_pred` to `add_alternating_corner_quoins_bm` to omit corner quoins along interior L-junction heights covered by an adjacent wing.

### 4. Hollow 4-Strip Flowerbox Rims (Zero Soil-Pot Overlap)
Never model a flowerbox lip by placing a wider solid slab directly through the `earth_bed` soil block. Build the rim from **4 disjoint perimeter strips** (`rim_t = 3.2 cm`) framing the recessed soil rectangle (`box_w - 5.5 cm` $\times$ `box_d - 5.5 cm`) so `Domus_Flowerboxes <-> Villa_Earth_Beds` reports `0` overlapping triangles.

### 5. Wind-Sway-Padded Washing Lines & Hanging Props
When stringing a catenary washing line $\mathbf{p}(t)$ with hanging linen cloths `(cw, ch)`:
- Account for maximum catenary sag (`0.13 m`) plus cloth height `ch` and a `12 cm` wind-sway envelope in $\pm Y$ (`line_y >= wall_y + 0.29 m`), keeping `x_start..x_end` clear of open window shutters (`hinge + sh_w`), doorway arch voussoirs, and pergola beams.

### 6. Surface-Aware Lantern Brackets (`surface + dir * offset`)
Tapered plaster walls (`1.4%` taper) and conical towers (`radius2 = 0.955 * radius1`) recede inward with height $z$. Computing lantern positions from base footprint radius leaves iron brackets floating in mid-air or buried inside masonry:
- Evaluate true wall radius/surface at bracket height $z_b$:
  $$r_{\text{surf}}(z_b) = R_{\text{base}}\!\left(1 - \text{taper}\cdot\frac{z_b}{H}\right)$$
- Place the lantern center at $\mathbf{p}_{\text{lantern}} = \mathbf{p}_{\text{surf}}(z_b) + \hat{\mathbf{d}}_{\text{out}} \cdot 0.295\text{ m}$ so the `28 cm` horizontal iron arm (`-0.14 m` center offset, half-length `0.14 m`) kisses $\mathbf{p}_{\text{surf}}$ with `1–5 mm` clearance and zero hull intersection.

---

## Pre-Export Multi-Angle `look()` Verification Protocol

Passing `BVHTree` math checks inside Blender is necessary; always pair it with **close-range Blender `look()` renders** (`50 mm` lens, `PreviewOnly` golden-hour sun active) across these 4 diagnostic angles before exporting `.glb`:
1. **Tower–Hall Roof Valley Close-Up:** Confirm conical turret eaves, tower windows, and curved exterior stairs sit cleanly clear of main gable tiles.
2. **Courtyard Portico & Upper Windows:** Confirm `>= 30 cm` breathing room between lean-to roof ridge/tiles and upper window sills, corbels, and swung shutters.
3. **Facade Ivy & Flowerboxes Macro:** Confirm dark `#3f2e22` crooked twigs deflect neatly around window frames, hollow flowerboxes sit atop twin stone corbels, and lantern brackets meet wall surfaces cleanly.
4. **Archway Spandrel & Voronoi Path Threshold:** Confirm single-tangent clipped spandrel stones hug the voussoir extrados without gaps and Voronoi cobblestones respect pier, wall, and pottery keep-outs.

---

## Post-GLB Three.js Spatial, Outbuilding & Character SDF Clearance Audits

Collisions introduced at runtime in Three.js are invisible to Blender `BVHTree` alone. Enforce these three programmatic Three.js clearance audits whenever building outer estate structures, livestock pens, or R15 villagers:

1. **Procedural Outbuilding, Fence, Pen & Crop-Bed Walkway Separation (`>= 1.20 m`):**
   - Test 2D footprints (OBBs, AABBs, and solid circles) across all exported `.glb` hulls AND all Three.js procedural outbuildings (*horreum*, *turris granaria*, *torcularium*, *fabrica*, *pistrinum/furnus*, shrines, carts), livestock pens/fences, and raised crop beds.
   - Require **`d_min(A, B) >= 1.20 m`** between every non-abutting structure, paddock fence, wall, and raised crop border so fences never clip walls/trees and neither R15 villagers (`>= 0.98 m` peer spacing) nor A* rabbits wedge into dead-end `< 1.0 m` gaps.
2. **Character Head/Hair Crown & Torso/Garment SDF Clearance (`>= +6 mm` Everywhere):**
   - Sample every hair cap, bun, wreath, coif, hood, and hat inner/outer vertex `(x, y, z)` in `head`-local space against the upright Roblox beveled-cylinder skin envelope $r_{\text{skin}}(y)$ (`r = 0.138 m` up to `headY + 0.081 m`, quarter-circle bevel to `r = 0.088 m` at `skinTopY = headY + 0.131 m`), asserting $\sqrt{x^2 + z^2} - r_{\text{skin}}(y) \ge +0.006\text{ m}$ (nominal shell $\ge +0.013\text{ m}$ past `skinTopY + 0.012 m`) to eliminate `cos(u)` crown collapse and `apexZ` bald-spot penetrations.
   - Sample tunic, *stola*, cloak, shawl, and apron vertices against the chamfered-box SDF of `UpperTorso` (`0.38 × 0.34 × 0.20 m`) and `LowerTorso`, asserting `sdf_torso(p) >= +0.006 m` so elliptical lathes never slice through flat R15 chest/back corners.
3. **Raycasted Single-Occupancy Perches (`>= 1.10 m`), `-0.26..-0.34 m` Slope Skirts, `0.1 mm` Flagstone Snapping & `uWaterClipY` Submersion:**
   - Assert rock-ledge/roof critters snap via `THREE.Raycaster` with `>= 1.10 m` single-occupancy spacing (`0` buried half-bodies in boulders), sloped building/outbuilding bases extend `-0.26..-0.34 m` below local terrain (`0` floating corners), `createRomanOutbuildings` runs **before** `createRomanVillagers` so `Flagstone` pads snap villager feet within `0.1 mm`, and swimming ducks/geese clip underwater legs cleanly at `uWaterClipY`.

---

## Headless Node/TSX 6-Gate Three.js Scene, `360°` Horizon-Raycast, Camera-NDC, SDF & `1,200`-Frame Motion Critic

Run this deterministic Node/TSX 6-Gate Scene Critic (`pnpm exec tsx scratch/audit_scene_6gate.ts`) **before** launching browser screenshots — and whenever the browser webview is closed or unavailable — to mathematically audit real Three.js scene graphs with **zero mock data** (and remember: in all Python scripts, use `uv run` and **ZERO `try`/`except`**!):

```ts
// Run via: pnpm exec tsx /Users/lrh/.gemini/antigravity/brain/<conv-id>/scratch/audit_scene_6gate.ts
import assert from "node:assert/strict";
import fs from "node:fs";
import * as THREE from "three";
import {
  FABRICA_BOX,
  GRAIN_SILO_SPOT,
  HORREUM_BOX,
  PADDOCK_BOUNDS,
  PIG_PEN_BOUNDS,
  PISTRINUM_FURNUS_BOX,
  TORCULARIUM_BOX,
  isBlockedByFarmInfrastructure,
} from "../src/scene/farmEstateLayout";
import { sampleGladeField } from "../src/scene/noise";
import { createSkyAndLighting } from "../src/scene/skyAndLighting";
import { createWoodlandAndClutter } from "../src/scene/foliageAndTerrain";
import { createRomanBackgroundVista } from "../src/scene/romanBackgroundVista";
import { createRomanCropFields } from "../src/scene/romanCropFields";
import { createRomanOutbuildings } from "../src/scene/romanOutbuildings";
import { createWoodlandFauna } from "../src/scene/woodlandFauna";
import { createRomanFarmAnimals } from "../src/scene/romanFarmAnimals";
import { createRomanVillagers } from "../src/scene/romanVillagers";
import type { VillaAnchors } from "../src/scene/villaEnhancer";

const anchors: VillaAnchors = JSON.parse(
  fs.readFileSync("public/models/scene_anchors.json", "utf8")
);
const scene = new THREE.Scene();

// Canonical initialization order: outbuildings MUST mount BEFORE villagers!
const atmo = createSkyAndLighting(scene, anchors.lanterns);
const woodland = createWoodlandAndClutter(scene, anchors);
const vista = createRomanBackgroundVista(scene);
const crops = createRomanCropFields(scene, anchors);
const outbuildings = createRomanOutbuildings(scene, anchors);
const fauna = createWoodlandFauna(scene, anchors);
const animals = createRomanFarmAnimals(scene, anchors);
const villagers = createRomanVillagers(scene, anchors);
scene.updateMatrixWorld(true);

// GATE 1: Draw-Call Cap (< 25) & Recessed Slope-Skirt Grounding (<= minGroundY - 0.22m)
let obMeshCount = 0;
outbuildings.group.traverse((o) => {
  if (o instanceof THREE.Mesh) {
    obMeshCount++;
    o.geometry.computeBoundingBox();
    assert(o.geometry.boundingBox && !Number.isNaN(o.geometry.boundingBox.min.y), `NaN bbox on ${o.name}`);
  }
});
assert(obMeshCount < 25, `Outbuilding draw calls (${obMeshCount}) exceeded < 25 cap!`);
for (const padName of ["Torcularium_Flagstone_Pad", "Fabrica_Flagstone_Pad", "Pistrinum_Flagstone_Pad"]) {
  const pad = outbuildings.group.getObjectByName(padName) as THREE.Mesh | undefined;
  assert(pad, `Missing raycast apron mesh ${padName}`);
  const box = new THREE.Box3().setFromObject(pad);
  const cornerMinGround = Math.min(
    sampleGladeField(box.min.x, box.min.z).height,
    sampleGladeField(box.max.x, box.max.z).height
  );
  assert(
    box.min.y <= cornerMinGround - 0.22,
    `${padName} skirt floating: min.y=${box.min.y.toFixed(3)} > ${cornerMinGround - 0.22}`
  );
}

// GATE 2: >= 1.20m Outbuilding/Pen Walkway Separation & Unblocked Work Aprons
const sepGapZ = PIG_PEN_BOUNDS.minZ - PADDOCK_BOUNDS.maxZ;
assert(sepGapZ >= 1.2, `Pig pen <-> Paddock walkway (${sepGapZ.toFixed(2)}m) < 1.20m!`);
for (const [label, ax, az] of [
  ["Horreum", HORREUM_BOX.apronX, HORREUM_BOX.apronZ],
  ["Silo", GRAIN_SILO_SPOT.apronX, GRAIN_SILO_SPOT.apronZ],
  ["Trapetum", TORCULARIUM_BOX.trapetumApronX, TORCULARIUM_BOX.trapetumApronZ],
  ["Prelum", TORCULARIUM_BOX.prelumApronX, TORCULARIUM_BOX.prelumApronZ],
  ["Fabrica", FABRICA_BOX.apronX, FABRICA_BOX.apronZ],
  ["Pistrinum", PISTRINUM_FURNUS_BOX.apronX, PISTRINUM_FURNUS_BOX.apronZ],
] as const) {
  assert(!isBlockedByFarmInfrastructure(ax, az), `${label} work apron (${ax}, ${az}) is blocked!`);
}

// GATE 3: R15 Anatomical Joint Limits (knee.x >= 0, elbow.x <= 0) & Finite Matrices
const checkR15Joints = () => {
  scene.traverse((obj) => {
    for (const el of obj.matrixWorld.elements) {
      assert(Number.isFinite(el), `Non-finite matrixWorld on ${obj.name}`);
    }
    if (/Knee/i.test(obj.name)) assert(obj.rotation.x >= -1e-4, `Hyperextended knee ${obj.name}: ${obj.rotation.x}`);
    if (/Elbow/i.test(obj.name)) assert(obj.rotation.x <= 1e-4, `Hyperextended elbow ${obj.name}: ${obj.rotation.x}`);
  });
};

// GATE 4: 360-Deg Horizon-Raycast Continuity Sweep (Zero Tabletop Drop-Offs / Sky Leaks)
const raycaster = new THREE.Raycaster();
const terrainTargets: THREE.Object3D[] = [];
scene.traverse((o) => {
  if (o instanceof THREE.Mesh && /Terrain|Skirt|Valley|Meadow|Hill/i.test(o.name)) {
    terrainTargets.push(o);
  }
});
if (terrainTargets.length > 0) {
  const eye = new THREE.Vector3(0, 3.2, -6.0);
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    // Slight downward horizon grazing ray (-3.2 deg) must hit inner terrain or r=54..176m valley skirt!
    const dir = new THREE.Vector3(Math.cos(rad), -0.056, Math.sin(rad)).normalize();
    raycaster.set(eye, dir);
    const hits = raycaster.intersectObjects(terrainTargets, false);
    assert(hits.length > 0, `Horizon tabletop gap / sky leak at azimuth ${deg} deg!`);
  }
}

// GATE 5: Camera-NDC Framing & Near-Plane Safety Check Across Hero Presets
const cam = new THREE.PerspectiveCamera(42, 1280 / 800, 0.25, 330);
for (const [pos, tgt, focusPt] of [
  [[-6.45, 4.15, -14.8], [-10.65, 1.35, -5.2], [TORCULARIUM_BOX.cx, 1.2, TORCULARIUM_BOX.cz]],
  [[-14.2, 13.6, -20.8], [-1.2, 1.35, -5.6], [0, 1.2, -5.0]],
] as const) {
  cam.position.set(pos[0], pos[1], pos[2]);
  cam.lookAt(tgt[0], tgt[1], tgt[2]);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  const ndc = new THREE.Vector3(focusPt[0], focusPt[1], focusPt[2]).project(cam);
  assert(Math.abs(ndc.x) <= 0.92 && Math.abs(ndc.y) <= 0.92 && ndc.z > 0 && ndc.z < 1, `Out-of-frame NDC: ${ndc.toArray()}`);
}

// GATE 6: 1,200-Frame (20s @ 60Hz) Motion Liveness, Peer Separation & Freeze Idempotency
const startPositions = villagers.getVillagerPositions().map((p) => p.clone());
let maxDisplacement = 0;
for (let f = 1; f <= 1200; f++) {
  const t = f / 60;
  atmo.update(0.76, -124, t);
  woodland.update(t, 1.0, atmo.state);
  vista.update(t, 1.0, atmo.state);
  outbuildings.update(t, 1.0, atmo.state);
  fauna.update(t, atmo.state);
  villagers.update(t, atmo.state);
  animals.update(t, atmo.state, villagers.getActiveFeedBroadcasts(), villagers.getVillagerPositions());
  crops.update(t, 1.0, atmo.state, animals.getPondSwimmers());
  if (f % 240 === 0) {
    scene.updateMatrixWorld(true);
    checkR15Joints();
  }
}
const endPositions = villagers.getVillagerPositions();
endPositions.forEach((p, i) => {
  maxDisplacement = Math.max(maxDisplacement, p.distanceTo(startPositions[i]));
});
assert(maxDisplacement > 1.5, `Villager traffic stalled over 1,200 frames (maxDisp=${maxDisplacement.toFixed(2)}m)`);

// Freeze-pause idempotency check at t = 20.0s
const trapRotor = outbuildings.group.getObjectByName("Trapetum_Rotor_Group")!;
const snapRotY = trapRotor.rotation.y;
outbuildings.update(20.0, 1.0, atmo.state);
assert(Math.abs(trapRotor.rotation.y - snapRotY) < 1e-9, "Outbuilding machinery is not Freeze-idempotent!");
console.log("ALL 6 HEADLESS SCENE GATES PASSED!");
```

---

## Mandatory Comprehensive Art & Visual Review Gate (NEVER Stop Early)

**NEVER stop after `tg_bvhtree_audit.py` prints `all_passed` or after `tsc` compiles!** Pair the **Headless 6-Gate Node/TSX Scene Critic** above with **Live Multi-Angle Browser Inspection** (`Model: "flash"`, **NEVER** click download-triggering HUD `Photo` buttons, and **ALWAYS** verify subagent claims & screenshot paths against `BROWSER_HOST_FACTS`!):

1. **100% Programmatic Zero-Violation Gate (Blender `BVHTree` + Headless 6-Gate TSX):** Confirm `0` Blender `BVHTree` overlap pairs, `0` buried interior islands, `0` 3D `ivyLeaves` keep-out violations, `< 25` outbuilding draw calls, `-0.26..-0.34 m` recessed plinth skirts, `>= 1.20 m` walkway separation, `>= +6 mm` character crown & garment SDF clearance, `360°` horizon-raycast continuity, and `1,200`-frame motion liveness.
2. **Post-Export Live Browser Macro Sweep (`2.0–4.0 m` Zoom, Verified via `BROWSER_HOST_FACTS`):**
   - Zoom close to every wing junction, `-0.26..-0.34 m` downhill outbuilding foundation, `Flagstone` work pad (`0.1 mm` sandal contact), paddock fence corner, rock-ledge goat/bird perch, pond duck waterline, and villager head crown / shoulder drape / hand prop from **front, side, back, and overhead `45°`**.
   - Capture unpaused frames at **`t = 0 s`, `t = +4 s`, and `t = +8 s`** (`0` console errors) verifying **zero** gate/lane head-on deadlocks (velocity-space right-hand sidestep + single-token gate mutex active), **zero** villagers walking inside raised crop beds or within `1.4 m` of livestock, and **zero** rabbits hopping in place.
3. **Mandatory Fix-and-Reverify Loop:** Whenever either the 6-Gate TSX Critic or live browser macro inspection uncovers *any* visual intersection, bald-crown poke, fence overlap, floating slope skirt, sunken rock perch, or pathing collision, trace the exact 3D coordinate, fix the generator + tighten the programmatic assertion, and re-verify before finishing!
