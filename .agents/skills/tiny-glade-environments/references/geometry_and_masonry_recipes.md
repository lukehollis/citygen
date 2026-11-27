# Geometry, Masonry & BMesh Recipes for Tiny Glade Environments

All Blender Python scripts must run cleanly under Blender 4.x / 5.0 (`bpy`, `bmesh`, `mathutils`) with **zero `try`/`except` blocks** (validate explicitly with `if`, `in`, and `.get()`).

---

## 1. Custom `_tg_detail` Vertex Attribute + Face-Poke Bevel Mask

Instead of UV-unwrapping thousands of procedural stones and roof tiles, store a 3D float vector `_tg_detail` on every vertex:
- `x` (`0.001..0.999`): Deterministic per-piece random hash (`pieceHash`) so adjacent blocks never share continuous world-space noise.
- `y` (`float(subType) + clamp(gradT, 0.002, 0.996)`): Integer part encodes material sub-species (`0..5` rock/brick type, kiln batch, or lit-window flag); fractional part encodes normalized height/slope/shoreline gradient (`gradT`).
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

## 4. Clipped-Voronoi Flagstones & Procedural Climbing Ivy

- **Voronoi Cobbles:** Relax Poisson-disc path seeds (2 Lloyd-style repulsion steps), clip 9-gon seed disks against neighbor mid-planes inset by `MORTAR_HALF_GAP = 0.014`, reject any polygon whose vertices enter `is_cobble_blocked(vx, vy)`, extrude `4.6–6.4 cm`, bevel top edges (`1.6 cm`), and poke top faces (`edge_mask = 0.0`).
- **Surface-Climbing 3D Woody Ivy:** Sweep tapered 6-sided tubes (`r = 0.032 -> 0.007 m`) coiling around pergola posts, drooping in catenary eaves garlands, and snaking up plaster/quoin walls (`1.8 cm` proud of wall surface). Resample every `~10 cm` of stem arc length to emit `ivyNodes` `{ p: to_three(pos), n: to_three(normal), s: scale, tip: t }` into `villa_anchors.json`.
