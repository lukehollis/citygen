# Geometry, Masonry, Intersection Gates & BMesh Recipes for Tiny Glade Environments

All Blender Python scripts must run cleanly under Blender 4.x / 5.0 (`bpy`, `bmesh`, `mathutils`) with **zero `try`/`except` blocks** (validate explicitly with `if`, `in`, and `.get()`).

---

## 1. Custom `_tg_detail` Vertex Attribute + Face-Poke Bevel Mask

Instead of UV-unwrapping thousands of procedural stones and roof tiles, store a 3D float vector `_tg_detail` on every vertex:
- `x` (`0.001..0.999`): Deterministic per-piece random hash (`pieceHash`) so adjacent blocks never share continuous world-space noise.
- `y` (`float(subType) + clamp(gradT, 0.002, 0.996)`): Integer part encodes material sub-species (`0..5` rock/brick type, kiln batch, moss species, or lit-window flag); fractional part encodes normalized height/slope/shoreline/dome gradient (`gradT`).
- `z` (`0.0..1.0`): `bevelEdgeMask` (`1.0` on chamfered edges and corners, `0.0` on poked face centers). Interpolating across triangles produces a natural hand-painted edge-wear gradient on every stone and tile!

```python
def new_detail_bm():
    bm = bmesh.new()
    lay = bm.verts.layers.float_vector.new("_tg_detail")
    return bm, lay

def pack_meta(piece_hash: float, sub_type: int, grad_t: float, edge_mask: float) -> Vector:
    gt = max(0.002, min(0.996, grad_t))
    return Vector((piece_hash % 1.0, float(sub_type) + gt, edge_mask))
```

When creating a beveled stone or tile:
1. Snapshot `prev_verts = set(bm.verts)` and `prev_faces = set(bm.faces)` **before** `bmesh.ops.create_cube` (because `bmesh.ops.bevel` frees original vertices!).
2. Bevel all edges (`offset = min(bevel_amt, min_dim * 0.33)`, `segments = 1`), then assign `edge_mask = 1.0` to all `[v for v in bm.verts if v not in prev_verts]`.
3. Find the main planar quads (`len(f.verts) == 4` and area above chamfer threshold), call `poke_ret = bmesh.ops.poke(bm, faces=large_faces)`, and assign `edge_mask = 0.0` to `poke_ret["verts"]`.

---

## 2. True Radial Arch Voussoirs & Single-Tangent Clipped Spandrels

### Radial Wedge Voussoirs
Never place rotated boxes around an arch curve (boxes pinch on the intrados and gape on the extrados). Instead:
1. Build a recessed dark mortar backing ring (`r_in + 0.025` to `r_out - 0.035`, `depth - 0.07`, `Mat_Stone_Mortar`).
2. Sweep each voussoir `[th0, th_mid, th1]` radially from `(cx - cos(th)*r_in, cz + sin(th)*r_in)` to `(cx - cos(th)*r_out, cz + sin(th)*r_out)`, boosting `r_out + 0.052` and `depth + 0.036` on the central keystone (`vi == n // 2`).

### Zero-Gap Custom-Clipped Arch Spandrel Courses
To fit horizontal ashlar and brick courses cleanly between a circular arch extrados (`R_CLEAR = ARCH_OUTER_R + 0.010`, springline `Z_S`) and a sloped raking cornice (`GABLE_SLOPE`, peak `Z_PEAK`):
1. Ensure tangent clearance at the crown: `Z_PEAK >= Z_S + ARCH_OUTER_R / cos(GABLE_SLOPE) + 0.11`.
2. Place a recessed mortar backing polygon behind the spandrel so mortar reveals are solid.
3. Clip each candidate `[dx0, dx1] x [z0, z1]` block in 2D `(dx, z)` using Sutherland–Hodgman half-plane clipping:
   - **Top roof plane:** `sin(slope)*dx + cos(slope)*z <= cos(slope)*Z_PEAK - 0.005`.
   - **Inner arch extrados:** Clip ONLY against the **single local tangent half-plane** at that block's midpoint angle `ang_b = atan2(z_mid - Z_S, dx_mid)`:
     `-cos(ang_b)*dx - sin(ang_b)*z <= -sin(ang_b)*Z_S - R_CLEAR`.
   - *(Warning: Never clip in a loop over all circle angles `0..pi/2`; intersecting all tangents computes a quadrant above and right of `R_CLEAR`, deleting every spandrel stone!)*

---

## 3. Gap-Free Flared Conical Turret Roofs

Fixed-width boxes on a cone twist and leave dark triangular gaps near the peak. Instead:
1. Define a subtle concave *Tiny Glade* turret flare profile for `s in [0, 1]`:
   - `r_cone(s) = R_BASE * ((1.0 - s) ** 1.10)`
   - `z_cone(s) = Z_BASE + H_CONE * (s ** 0.96)`
2. Build 9–11 overlapping conical courses (`s_bot` stepping out `+2.8 cm` radially over the course below; `s_top` tucking inward onto the cone).
3. Adapt `n_around = max(9, round(2 * pi * r_mid / 0.33))` per ring so tiles keep realistic proportions toward the apex, staggering odd courses by `0.5 * d_ang`.
4. Construct each *tegula* and seam *imbrex* as a curved conical frustum wedge (`add_conical_tegula_wedge_bm`) spanning `[th0, th1]` at both `(r_bot, z_bot)` and `(r_top, z_top)` with a constant `3.5 mm` linear seam (`d_gap = 0.0035 / r_mid`).
5. Seat a lathed terracotta apical collar (`r = 0.24 m`) at `s = 0.915` so it overlaps the top tile ring with zero inner core exposure.

---

## 4. Mandatory Architectural Intersection Gates

### Cylindrical Tower / Gable Roof Window-Clearance Rule
Whenever a cylindrical tower (`Turris`, XY center `(Cx, Cy)`, outer radius `R_tower`) intersects or abuts a pitched gable (`Domus`) or lean-to (`Porticus`) roof, **never** distribute tower windows blindly at uniform angles (`0°, 90°, 180°, 270°`) — inward-facing sills, lintels, or shutters will collide with or sink inside the abutting roof slope!

Enforce this exact geometric gate (`compute_tower_occluded_sector` & `is_tower_angle_clear_of_roof` in `scripts/tg_mesh_kit.py`):
1. **Expand the Abutting Roof Footprint by Overhang + Clearance Margin:**
   - Given the gable roof's full span including eaves overhang (`SPAN_X = DOMUS_W + 2 * OVERHANG_X`, `HALF_RUN_Y = DOMUS_D * 0.5 + OVERHANG_Y`) and vertical roof envelope `[EAVES_Z, PEAK_Z]`, pad the horizontal box `[DOMUS_C.x - SPAN_X * 0.5, DOMUS_C.x + SPAN_X * 0.5] x [DOMUS_C.y - HALF_RUN_Y, DOMUS_C.y + HALF_RUN_Y]` outward by **`clearance >= 0.35 m`** (`35 cm`) plus window half-width / shutter projection.
2. **Compute Exact Occluded Angular Sector `[theta_min, theta_max]`:**
   - For any tower window height band `[wz - wh * 0.5 - sill_h, wz + wh * 0.5 + lintel_h]` overlapping `[EAVES_Z - 0.35, PEAK_Z + 0.35]`, evaluate points `(Cx + cos(theta) * R_tower, Cy + sin(theta) * R_tower)` around `theta in [0, 2*pi)` against the padded roof box (or exact sloped roof height `z_roof(x, y) + 0.35`) to determine the exact occluded angular sector `[theta_min, theta_max]`.
3. **Restrict Windows Strictly to the Exterior Free Arc:**
   - Place all tower windows, sills, lintels, and shutters strictly within the **exterior free angular arc** outside `[theta_min, theta_max]`, asserting **`>= 35 cm` (`0.35 m`) 3D clearance** from every roof eave, raking ridge, lean-to porch slope, and neighboring flowerbox.
   - Apply the same `>= 35 cm` vertical/lateral clearance check to planar facade windows above lean-to porch roofs (e.g., omit protruding sill flowerboxes directly above a `Porticus` ridge).

---

## 5. Clipped-Voronoi Flagstones, Roof Shards, Moss Cushions & Forking Ivy

- **Voronoi Cobbles:** Relax Poisson-disc path seeds (2 Lloyd-style repulsion steps), clip 9-gon seed disks against neighbor mid-planes inset by `MORTAR_HALF_GAP = 0.014`, reject any polygon whose vertices enter `is_cobble_blocked(vx, vy)`, extrude `4.6–6.4 cm`, bevel top edges (`1.6 cm`), and poke top faces (`edge_mask = 0.0`).
- **Slipped Eaves Tiles & Fallen Terracotta Shards:** Offset `2–3` eaves-row (`r == 0`) *tegulae* per slope (`+3.2 cm` down-slope, `-1.4 cm` Z, `±0.06 rad` yaw) and scatter `5–8` beveled terracotta shards (`16 x 12 x 3.2 cm`) resting at `z = 2.2–2.5 cm` along wall footings.
- **3D Bryophyte Moss Cushions & True Forking Climbing Ivy:** Use `add_moss_cushion_cluster_bm` for squashed-icosphere multi-lobe moss domes in roof valleys, rims, and outer cobble joints, and `grow_forking_planar_ivy` for `#3f2e22` crooked `Y`-forking twigs (`r = 16 mm -> 2 mm`, `7–11 mm` proud, window keep-out deflection, `60–75%` exposed upper bark, `20–35%` bare shoot tips) + discrete 10-vertex 3D cordate leaves (`ivyLeaves`). See [ivy_moss_and_weathering.md](./ivy_moss_and_weathering.md) for complete rules.
