"""
Standalone Blender 4.x / 5.0 3D Geometric Collision, Buried-Island & Clearance Auditor
for Tiny Glade Environments (`mathutils.bvhtree.BVHTree`).

Provides:
- `build_world_bvh(obj)`: World-space triangulated `BVHTree.FromBMesh`
- `audit_object_pair_overlap(obj_a, obj_b, min_tris=1)`: Triangle overlap counts + world centroid
- `audit_conflict_pairs(pairs_spec)`: Batch pair audit with formatted PASS/FAIL ASCII report
- `find_buried_connected_islands(target_obj, solid_hull_objs)`: Connected BMesh island splitter
  + 3-ray odd/even parity containment check against closed building hulls (`Domus`, `Cella`, `Turris`)
- `audit_3d_points_against_keepouts(points_xyz, keepout_aabbs, radius=0.05)`: Verifies zero 3D
  `ivyLeaves` or props enter window/shutter/door keep-out boxes
- `compute_tower_occluded_sector(...)` & `is_tower_angle_clear_of_roof(...)`

Validation uses explicit `if`, `in`, and `.get()` checks only.
"""

from __future__ import annotations

import math
from typing import Any, Sequence

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# Three skewed non-axis-aligned unit ray directions so rays never graze axis-aligned architectural quads
_PARITY_RAY_DIRS: tuple[Vector, Vector, Vector] = (
    Vector((0.81649658, 0.43301270, 0.38188131)).normalized(),
    Vector((-0.47140452, 0.77459667, 0.42163702)).normalized(),
    Vector((0.31622777, -0.54772256, 0.77459667)).normalized(),
)


def _resolve_mesh_obj(obj_or_name: bpy.types.Object | str) -> bpy.types.Object | None:
    """Resolves a mesh `bpy.types.Object` by reference or name, returning `None` if missing."""
    if isinstance(obj_or_name, str):
        obj = bpy.data.objects.get(obj_or_name)
    else:
        obj = obj_or_name
    if obj is None or obj.type != "MESH" or obj.data is None:
        return None
    return obj


def _build_world_bvh_data(obj: bpy.types.Object) -> tuple[BVHTree, list[Vector]]:
    """Builds a triangulated world-space `BVHTree` alongside per-triangle world centroids."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.transform(obj.matrix_world)
    if bm.faces:
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bm.faces.ensure_lookup_table()
    tri_centers = [f.calc_center_median().copy() for f in bm.faces]
    bvh = BVHTree.FromBMesh(bm, epsilon=0.0)
    bm.free()
    return bvh, tri_centers


def build_world_bvh(obj: bpy.types.Object) -> BVHTree:
    """Constructs a world-space triangulated `mathutils.bvhtree.BVHTree` from a mesh object."""
    bvh, _ = _build_world_bvh_data(obj)
    return bvh


def audit_object_pair_overlap(
    obj_a: bpy.types.Object | str,
    obj_b: bpy.types.Object | str,
    min_tris: int = 1,
    _cache: dict[str, tuple[BVHTree, list[Vector]]] | None = None,
) -> dict[str, Any]:
    """
    Audits triangle-level 3D mesh intersection between `obj_a` and `obj_b` in world space.

    Returns a dictionary containing:
      - `passed`: True when `overlap_tris < min_tris` and both objects exist
      - `overlap_tris`: `max(unique_tris_a, unique_tris_b)`
      - `tris_a`, `tris_b`, `pair_count`: Exact intersecting triangle counts
      - `centroid_world`: `(x, y, z)` centroid of overlapping triangles in Blender world meters
      - `bbox_min`, `bbox_max`: World AABB bounds of the intersection zone (or `None`)
    """
    ra = _resolve_mesh_obj(obj_a)
    rb = _resolve_mesh_obj(obj_b)
    name_a = obj_a if isinstance(obj_a, str) else obj_a.name
    name_b = obj_b if isinstance(obj_b, str) else obj_b.name

    if ra is None or rb is None:
        return {
            "obj_a": name_a,
            "obj_b": name_b,
            "passed": False,
            "missing_object": True,
            "min_tris": min_tris,
            "overlap_tris": -1,
            "tris_a": 0,
            "tris_b": 0,
            "pair_count": 0,
            "centroid_world": None,
            "bbox_min": None,
            "bbox_max": None,
        }

    if _cache is not None:
        if ra.name not in _cache:
            _cache[ra.name] = _build_world_bvh_data(ra)
        if rb.name not in _cache:
            _cache[rb.name] = _build_world_bvh_data(rb)
        bvh_a, centers_a = _cache[ra.name]
        bvh_b, centers_b = _cache[rb.name]
    else:
        bvh_a, centers_a = _build_world_bvh_data(ra)
        bvh_b, centers_b = _build_world_bvh_data(rb)

    pairs = bvh_a.overlap(bvh_b)
    if not pairs:
        return {
            "obj_a": ra.name,
            "obj_b": rb.name,
            "passed": True,
            "missing_object": False,
            "min_tris": min_tris,
            "overlap_tris": 0,
            "tris_a": 0,
            "tris_b": 0,
            "pair_count": 0,
            "centroid_world": None,
            "bbox_min": None,
            "bbox_max": None,
        }

    uniq_a = {ia for ia, _ in pairs}
    uniq_b = {ib for _, ib in pairs}
    overlap_tris = max(len(uniq_a), len(uniq_b))

    acc = Vector((0.0, 0.0, 0.0))
    xs: list[float] = []
    ys: list[float] = []
    zs: list[float] = []
    for ia, ib in pairs:
        mid = (centers_a[ia] + centers_b[ib]) * 0.5
        acc += mid
        xs.append(mid.x)
        ys.append(mid.y)
        zs.append(mid.z)

    inv_n = 1.0 / len(pairs)
    cent = acc * inv_n
    threshold = max(1, min_tris)
    return {
        "obj_a": ra.name,
        "obj_b": rb.name,
        "passed": overlap_tris < threshold,
        "missing_object": False,
        "min_tris": threshold,
        "overlap_tris": overlap_tris,
        "tris_a": len(uniq_a),
        "tris_b": len(uniq_b),
        "pair_count": len(pairs),
        "centroid_world": (round(cent.x, 3), round(cent.y, 3), round(cent.z, 3)),
        "bbox_min": (round(min(xs), 3), round(min(ys), 3), round(min(zs), 3)),
        "bbox_max": (round(max(xs), 3), round(max(ys), 3), round(max(zs), 3)),
    }


def audit_conflict_pairs(
    pairs_spec: Sequence[tuple[Any, ...]],
    print_table: bool = True,
) -> dict[str, Any]:
    """
    Runs batch `BVHTree` collision checks across `pairs_spec` and prints a formatted PASS/FAIL table.

    Each tuple in `pairs_spec` may be:
      - `(obj_or_name_a, obj_or_name_b)` -> `min_tris = 1` (zero overlap allowed)
      - `(obj_or_name_a, obj_or_name_b, min_tris)`
      - `(obj_or_name_a, obj_or_name_b, min_tris, custom_label)`
    """
    cache: dict[str, tuple[BVHTree, list[Vector]]] = {}
    results: list[dict[str, Any]] = []
    failed_count = 0

    for entry in pairs_spec:
        if len(entry) < 2:
            continue
        oa, ob = entry[0], entry[1]
        min_t = int(entry[2]) if len(entry) >= 3 else 1
        res = audit_object_pair_overlap(oa, ob, min_tris=min_t, _cache=cache)
        label = (
            str(entry[3])
            if len(entry) >= 4
            else f"{res['obj_a']} <-> {res['obj_b']}"
        )
        res["label"] = label
        if not res["passed"]:
            failed_count += 1
        results.append(res)

    if print_table:
        print("=" * 98)
        print("TINY GLADE BVHTREE COLLISION AUDIT REPORT")
        print("=" * 98)
        print(
            f"{'STATUS':<6} | {'CONFLICT PAIR':<44} | {'TRIS':>6} | {'MAX':>5} | {'WORLD CENTROID (m)':<24}"
        )
        print("-" * 98)
        for r in results:
            status = "PASS" if r["passed"] else "FAIL"
            max_allowed = max(0, r["min_tris"] - 1)
            if r["missing_object"]:
                cent_str = "MISSING_MESH_OBJECT"
                tris_str = "ERR"
            elif r["centroid_world"] is None:
                cent_str = "-"
                tris_str = "0"
            else:
                cx, cy, cz = r["centroid_world"]
                cent_str = f"({cx:+.2f}, {cy:+.2f}, {cz:+.2f})"
                tris_str = str(r["overlap_tris"])
            print(
                f"{status:<6} | {r['label'][:44]:<44} | {tris_str:>6} | {max_allowed:>5} | {cent_str:<24}"
            )
        print("=" * 98)
        passed_n = len(results) - failed_count
        print(f"SUMMARY: {passed_n}/{len(results)} pairs PASSED, {failed_count} FAILED")

    return {
        "all_passed": failed_count == 0,
        "total_pairs": len(results),
        "failed_count": failed_count,
        "results": results,
    }


def _is_point_inside_closed_bvh(pt: Vector, bvh: BVHTree) -> bool:
    """
    Determines whether world-space point `pt` lies inside closed manifold `bvh` via
    majority vote across 3 non-axis-aligned odd/even raycast parity checks.
    """
    inside_votes = 0
    for rdir in _PARITY_RAY_DIRS:
        hits = 0
        origin = pt.copy()
        for _ in range(64):
            hit_loc, _hit_nrm, _hit_idx, _hit_dist = bvh.ray_cast(origin, rdir)
            if hit_loc is None:
                break
            hits += 1
            origin = hit_loc + rdir * 2.0e-4
        if hits % 2 == 1:
            inside_votes += 1
    return inside_votes >= 2


def find_buried_connected_islands(
    target_obj: bpy.types.Object | str,
    solid_hull_objs: Sequence[bpy.types.Object | str],
    min_depth_inside: float = 0.06,
    min_buried_fraction: float = 0.65,
    print_report: bool = True,
) -> list[dict[str, Any]]:
    """
    Splits `target_obj` into connected BMesh vertex islands in world space and checks
    whether each island is buried inside any closed solid hull in `solid_hull_objs`
    (e.g. `Domus_Plaster_Body`, `Cella_Plaster_Body`, `Turris_Plaster_Body`).

    Catches orphan quoins, windows, shutters, columns, tower ring stones, stair treads,
    roof tiles, or ivy branches accidentally hidden inside an abutting building wing,
    while ignoring exterior trim that merely tucks `< min_depth_inside` (`6 cm`) into a wall face.
    """
    t_obj = _resolve_mesh_obj(target_obj)
    if t_obj is None:
        return []

    hulls: list[tuple[str, BVHTree, Vector, Vector]] = []
    for h_spec in solid_hull_objs:
        h_obj = _resolve_mesh_obj(h_spec)
        if h_obj is None or h_obj == t_obj:
            continue
        h_bvh = build_world_bvh(h_obj)
        bb_world = [h_obj.matrix_world @ Vector(corner) for corner in h_obj.bound_box]
        bmin = Vector((min(p.x for p in bb_world), min(p.y for p in bb_world), min(p.z for p in bb_world)))
        bmax = Vector((max(p.x for p in bb_world), max(p.y for p in bb_world), max(p.z for p in bb_world)))
        hulls.append((h_obj.name, h_bvh, bmin, bmax))

    if not hulls:
        return []

    bm = bmesh.new()
    bm.from_mesh(t_obj.data)
    bm.transform(t_obj.matrix_world)
    bm.verts.ensure_lookup_table()

    visited: set[int] = set()
    islands: list[list[Vector]] = []
    for v in bm.verts:
        if v.index in visited:
            continue
        stack = [v]
        visited.add(v.index)
        comp: list[Vector] = []
        while stack:
            cur = stack.pop()
            comp.append(cur.co.copy())
            for e in cur.link_edges:
                nb = e.other_vert(cur)
                if nb.index not in visited:
                    visited.add(nb.index)
                    stack.append(nb)
        islands.append(comp)
    bm.free()

    buried_alerts: list[dict[str, Any]] = []
    for idx, pts in enumerate(islands):
        if not pts:
            continue
        acc = Vector((0.0, 0.0, 0.0))
        for p in pts:
            acc += p
        centroid = acc * (1.0 / len(pts))

        # Subsample up to 16 evenly spaced vertices per island for fast vertex-fraction check
        stride = max(1, len(pts) // 16)
        sample_pts = pts[::stride]

        for hull_name, hull_bvh, bmin, bmax in hulls:
            if not (
                bmin.x <= centroid.x <= bmax.x
                and bmin.y <= centroid.y <= bmax.y
                and bmin.z <= centroid.z <= bmax.z
            ):
                continue
            if not _is_point_inside_closed_bvh(centroid, hull_bvh):
                continue

            near_loc, _near_nrm, _near_idx, near_dist = hull_bvh.find_nearest(centroid)
            if near_loc is None or near_dist is None or near_dist < min_depth_inside:
                continue

            inside_cnt = sum(1 for sp in sample_pts if _is_point_inside_closed_bvh(sp, hull_bvh))
            buried_frac = inside_cnt / max(1, len(sample_pts))
            if buried_frac >= min_buried_fraction:
                buried_alerts.append(
                    {
                        "target_obj": t_obj.name,
                        "island_index": idx,
                        "vert_count": len(pts),
                        "inside_hull": hull_name,
                        "centroid_world": (
                            round(centroid.x, 3),
                            round(centroid.y, 3),
                            round(centroid.z, 3),
                        ),
                        "depth_inside_m": round(float(near_dist), 3),
                        "buried_fraction": round(buried_frac, 3),
                    }
                )
                break

    if print_report:
        status = "PASS" if not buried_alerts else "FAIL"
        print(
            f"[BURIED ISLAND AUDIT] {status} | {t_obj.name}: {len(buried_alerts)}/{len(islands)} connected islands buried inside solid hulls"
        )
        for al in buried_alerts:
            cx, cy, cz = al["centroid_world"]
            print(
                f"  -> ALERT island #{al['island_index']} ({al['vert_count']} verts) buried {al['depth_inside_m']:.2f}m inside {al['inside_hull']} at ({cx:+.2f}, {cy:+.2f}, {cz:+.2f})"
            )

    return buried_alerts


def audit_3d_points_against_keepouts(
    points_xyz: Sequence[Any],
    keepout_aabbs: Sequence[tuple[float, ...]],
    radius: float = 0.05,
    print_report: bool = True,
) -> dict[str, Any]:
    """
    Verifies zero 3D points (or `IvyLeafRecord` 6-tuples `(pos_bl, dir_bl, nrm_bl, sz, tip, kind)`)
    enter any keep-out AABB `(x0, x1, y0, y1, z0, z1[, label])` expanded by `radius` in Blender Z-up space.
    """
    violations: list[dict[str, Any]] = []

    for pi, item in enumerate(points_xyz):
        test_pts: list[Vector] = []
        if isinstance(item, Vector):
            test_pts.append(item)
        elif (
            isinstance(item, (tuple, list))
            and len(item) == 6
            and isinstance(item[0], Vector)
            and isinstance(item[1], Vector)
        ):
            p_base: Vector = item[0]
            p_dir: Vector = item[1]
            l_sz = float(item[3])
            test_pts.append(p_base)
            test_pts.append(p_base + p_dir * l_sz)
        elif isinstance(item, (tuple, list)) and len(item) >= 3:
            test_pts.append(Vector((float(item[0]), float(item[1]), float(item[2]))))

        for pt in test_pts:
            hit_box_label: str | None = None
            for bi, box in enumerate(keepout_aabbs):
                if len(box) < 6:
                    continue
                x0, x1, y0, y1, z0, z1 = (
                    float(box[0]),
                    float(box[1]),
                    float(box[2]),
                    float(box[3]),
                    float(box[4]),
                    float(box[5]),
                )
                if (
                    (x0 - radius) <= pt.x <= (x1 + radius)
                    and (y0 - radius) <= pt.y <= (y1 + radius)
                    and (z0 - radius) <= pt.z <= (z1 + radius)
                ):
                    hit_box_label = str(box[6]) if len(box) >= 7 else f"keepout_{bi}"
                    break
            if hit_box_label is not None:
                violations.append(
                    {
                        "point_index": pi,
                        "keepout": hit_box_label,
                        "point_world": (round(pt.x, 3), round(pt.y, 3), round(pt.z, 3)),
                    }
                )
                break

    passed = len(violations) == 0
    if print_report:
        status = "PASS" if passed else "FAIL"
        print(
            f"[3D KEEPOUT AUDIT] {status} | {len(violations)}/{len(points_xyz)} items violated {len(keepout_aabbs)} keep-out AABBs (radius={radius:.3f}m)"
        )
        for v in violations[:10]:
            px, py, pz = v["point_world"]
            print(
                f"  -> VIOLATION item #{v['point_index']} inside {v['keepout']} at ({px:+.2f}, {py:+.2f}, {pz:+.2f})"
            )

    return {
        "passed": passed,
        "total_points": len(points_xyz),
        "violation_count": len(violations),
        "violations": violations,
    }


def is_tower_angle_clear_of_roof(
    theta_rad: float,
    tower_center_xy: Vector,
    tower_radius: float,
    win_z_range: tuple[float, float],
    roof_center_xy: Vector,
    roof_half_span_x: float,
    roof_half_run_y: float,
    roof_z_range: tuple[float, float],
    win_half_width: float = 0.32,
    clearance: float = 0.35,
) -> bool:
    """
    Verifies that a cylindrical tower opening (including stone jambs, sill, lintel, and shutters)
    at angle `theta_rad` maintains `>= clearance` (default `0.35 m`) from an abutting roof + eaves.
    """
    wz0, wz1 = win_z_range
    rz0, rz1 = roof_z_range
    if wz1 + clearance < rz0 or wz0 - clearance > rz1:
        return True

    pad_xy = clearance + 0.10
    bx0 = roof_center_xy.x - roof_half_span_x - pad_xy
    bx1 = roof_center_xy.x + roof_half_span_x + pad_xy
    by0 = roof_center_xy.y - roof_half_run_y - pad_xy
    by1 = roof_center_xy.y + roof_half_run_y + pad_xy

    d_ang = win_half_width / max(0.35, tower_radius)
    for sample_ang in (theta_rad - d_ang, theta_rad, theta_rad + d_ang):
        px = tower_center_xy.x + math.cos(sample_ang) * tower_radius
        py = tower_center_xy.y + math.sin(sample_ang) * tower_radius
        if bx0 <= px <= bx1 and by0 <= py <= by1:
            return False
    return True


def compute_tower_occluded_sector(
    tower_center_xy: Vector,
    tower_radius: float,
    win_z_range: tuple[float, float],
    roof_center_xy: Vector,
    roof_half_span_x: float,
    roof_half_run_y: float,
    roof_z_range: tuple[float, float],
    win_half_width: float = 0.32,
    clearance: float = 0.35,
    samples: int = 360,
) -> tuple[float, float] | None:
    """
    Returns the unwrapped occluded angular interval `(theta_min_rad, theta_max_rad)` where a
    cylindrical tower intersects an abutting roof + eaves + clearance margin, or `None` if clear.
    """
    blocked_flags = [
        not is_tower_angle_clear_of_roof(
            2.0 * math.pi * i / samples,
            tower_center_xy,
            tower_radius,
            win_z_range,
            roof_center_xy,
            roof_half_span_x,
            roof_half_run_y,
            roof_z_range,
            win_half_width=win_half_width,
            clearance=clearance,
        )
        for i in range(samples)
    ]
    if not any(blocked_flags):
        return None
    if all(blocked_flags):
        return (0.0, 2.0 * math.pi)

    start_idx = 0
    for i in range(samples):
        prev_i = (i - 1) % samples
        if blocked_flags[i] and not blocked_flags[prev_i]:
            start_idx = i
            break

    end_offset = 0
    for step in range(samples):
        if blocked_flags[(start_idx + step) % samples]:
            end_offset = step

    step_rad = 2.0 * math.pi / samples
    return (start_idx * step_rad, (start_idx + end_offset) * step_rad)
