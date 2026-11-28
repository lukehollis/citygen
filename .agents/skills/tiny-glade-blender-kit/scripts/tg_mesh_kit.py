"""
Production-grade Blender 4.x / 5.0 BMesh Procedural Architecture, Roof, Cobblestone,
Water, Climbing Ivy & Bryophyte Moss Kit for Tiny Glade Environments.

All meshes carry the custom float_vector vertex layer `_tg_detail`:
    Vector((pieceHash, float(subType) + clamp(gradT, 0.002, 0.996), bevelEdgeMask))

Validation uses explicit `if`, `in`, and `.get()` checks only.
"""

from __future__ import annotations

import json
import math
import os
import random
from typing import Any, Callable, Sequence

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, noise

# Exported discrete 3D leaf / blossom record in Blender Z-up coordinates:
# (pos_bl, leaf_dir_bl, leaf_nrm_bl, leaf_size, age_tip_0_1, kind_0_leaf_1_blossom)
IvyLeafRecord = tuple[Vector, Vector, Vector, float, float, int]
AABB3D = tuple[float, float, float, float, float, float]


# ==============================================================================
# 1. COLOR, PRINCIPLED BSDF MATERIALS & SCENE LINKING
# ==============================================================================
def srgb_to_lin(c: float) -> float:
    """Converts a single sRGB channel [0, 1] to linear light."""
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    """Converts a `#rrggbb` hex color string into linear RGBA for Blender nodes."""
    clean = h.lstrip("#")
    return (
        srgb_to_lin(int(clean[0:2], 16) / 255.0),
        srgb_to_lin(int(clean[2:4], 16) / 255.0),
        srgb_to_lin(int(clean[4:6], 16) / 255.0),
        alpha,
    )


def make_mat(
    name: str,
    hex_col: str,
    rough: float = 0.89,
    metal: float = 0.0,
    emit_hex: str | None = None,
    emit_str: float = 0.0,
) -> bpy.types.Material:
    """Creates a Blender 4.x / 5.0 Principled BSDF material with version-safe socket lookup."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = mat.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_col)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    spec = bsdf.inputs.get("Specular IOR Level") or bsdf.inputs.get("Specular")
    if spec is not None:
        spec.default_value = 0.22
    if emit_hex is not None and emit_str > 0.0:
        em_col = bsdf.inputs.get("Emission Color") or bsdf.inputs.get("Emission")
        em_str = bsdf.inputs.get("Emission Strength")
        if em_col is not None:
            em_col.default_value = hex_rgba(emit_hex)
        if em_str is not None:
            em_str.default_value = emit_str
    return mat


def new_detail_bm() -> tuple[bmesh.types.BMesh, Any]:
    """Creates a fresh BMesh pre-configured with the `_tg_detail` float_vector vertex layer."""
    bm = bmesh.new()
    lay = bm.verts.layers.float_vector.new("_tg_detail")
    return bm, lay


def hash01(seed: int) -> float:
    """Deterministic LCG hash mapped cleanly into [0.001, 0.999]."""
    x = ((seed * 1664525 + 1013904223) & 0xFFFFFFFF) / 4294967296.0
    return max(0.001, min(0.999, x))


def pack_meta(piece_hash: float, sub_type: int, grad_t: float, edge_mask: float) -> Vector:
    """
    Packs Tiny Glade per-vertex shader metadata into `_tg_detail`:
      x = pieceHash in (0, 1)
      y = float(subType) + clamp(gradT, 0.002, 0.996)
      z = bevelEdgeMask (1.0 on chamfer/rim, 0.0 at poked planar face center)
    """
    gt = max(0.002, min(0.996, grad_t))
    return Vector((piece_hash % 1.0, float(sub_type) + gt, edge_mask))


def pick_rock_subtype(rng_inst: random.Random) -> int:
    """
    Weighted 5-species geological rock selector:
      0: Honey Limestone (34%)
      1: Dove-Grey River Stone (20%)
      2: Rose Tufa (20%)
      3: Ivory Travertine (16%)
      4: Olive Fieldstone (10%)
    (5 = Roman terracotta brick / lateres, 6 = recessed dark lime mortar)
    """
    r = rng_inst.random()
    if r < 0.34:
        return 0
    if r < 0.54:
        return 1
    if r < 0.74:
        return 2
    if r < 0.90:
        return 3
    return 4


def link_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    smooth: bool = False,
    collection: bpy.types.Collection | None = None,
) -> bpy.types.Object:
    """Finalizes a single-material BMesh into a Blender Mesh Object and frees the BMesh."""
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    target_col = collection if collection is not None else bpy.context.scene.collection
    target_col.objects.link(obj)
    return obj


def link_multimat(
    name: str,
    bm: bmesh.types.BMesh,
    mat_list: Sequence[bpy.types.Material],
    smooth: bool = False,
    collection: bpy.types.Collection | None = None,
) -> bpy.types.Object:
    """Finalizes a multi-material BMesh (`f.material_index`) into a Blender Object and frees it."""
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    for mat in mat_list:
        mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    target_col = collection if collection is not None else bpy.context.scene.collection
    target_col.objects.link(obj)
    return obj


# ==============================================================================
# 2. 2D POLYGON CLIPPING & CORE 3D BMESH PRIMITIVES
# ==============================================================================
def clip_poly_halfplane(
    poly: list[tuple[float, float]], nx: float, ny: float, c: float
) -> list[tuple[float, float]]:
    """Clips a 2D polygon against the closed half-plane `nx * x + ny * y <= c`."""
    if not poly:
        return []
    out: list[tuple[float, float]] = []
    n = len(poly)
    for i in range(n):
        ax, ay = poly[i]
        bx, by = poly[(i + 1) % n]
        da = nx * ax + ny * ay - c
        db = nx * bx + ny * by - c
        if da <= 0.0:
            out.append((ax, ay))
        if (da < 0.0 and db > 0.0) or (da > 0.0 and db < 0.0):
            t = da / (da - db)
            out.append((ax + t * (bx - ax), ay + t * (by - ay)))
    return out


def poly_area_2d(poly: list[tuple[float, float]]) -> float:
    """Computes unsigned 2D polygon area via the Shoelace formula."""
    if len(poly) < 3:
        return 0.0
    acc = 0.0
    for i in range(len(poly)):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % len(poly)]
        acc += x0 * y1 - x1 * y0
    return abs(acc) * 0.5


def dist_point_to_polyline_2d(
    x: float, y: float, pts: Sequence[tuple[float, float] | Vector]
) -> float:
    """Returns shortest 2D Euclidean distance from `(x, y)` to a multi-segment polyline."""
    if len(pts) == 0:
        return 1e9
    if len(pts) == 1:
        p0 = pts[0]
        px = p0.x if isinstance(p0, Vector) else p0[0]
        py = p0.y if isinstance(p0, Vector) else p0[1]
        return math.hypot(x - px, y - py)
    best = 1e9
    for k in range(len(pts) - 1):
        pa, pb = pts[k], pts[k + 1]
        ax = pa.x if isinstance(pa, Vector) else pa[0]
        ay = pa.y if isinstance(pa, Vector) else pa[1]
        bx = pb.x if isinstance(pb, Vector) else pb[0]
        by = pb.y if isinstance(pb, Vector) else pb[1]
        vx, vy = bx - ax, by - ay
        lsq = max(1e-8, vx * vx + vy * vy)
        t = max(0.0, min(1.0, ((x - ax) * vx + (y - ay) * vy) / lsq))
        d = math.hypot(x - (ax + t * vx), y - (ay + t * vy))
        if d < best:
            best = d
    return best


def add_detailed_box_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    size: tuple[float, float, float],
    center: Vector,
    rot_euler: Euler | None = None,
    bevel_amt: float = 0.018,
    bevel_segs: int = 1,
    wobble: float = 0.002,
    seed: int = 0,
    mat_idx: int = 0,
    sub_type: int = 0,
    grad_t: float = 0.5,
    smooth_faces: bool = False,
) -> None:
    """
    Appends a plump beveled architectural block with face-poked `_tg_detail` edge-wear
    gradients (`edge_mask = 1.0` on chamfers, `0.0` at poked face centers) and subtle wobble.
    """
    sx, sy, sz = size
    prev_verts = set(bm.verts)
    prev_faces = set(bm.faces)
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=verts)
    vert_set = set(verts)
    box_edges = [e for e in bm.edges if e.verts[0] in vert_set and e.verts[1] in vert_set]
    if bevel_amt > 0.0:
        clamp_b = min(bevel_amt, min(sx, sy, sz) * 0.33)
        bmesh.ops.bevel(
            bm,
            geom=box_edges,
            offset=clamp_b,
            offset_type="OFFSET",
            segments=bevel_segs,
            profile=0.5,
            affect="EDGES",
        )

    ph = hash01(seed)
    for v in bm.verts:
        if v not in prev_verts:
            v[lay] = pack_meta(ph, sub_type, grad_t, 1.0)

    large_faces = [
        f
        for f in bm.faces
        if f not in prev_faces
        and len(f.verts) == 4
        and f.calc_area() > (min(sx, sy, sz) * 0.38) ** 2
    ]
    if large_faces:
        poke_ret = bmesh.ops.poke(bm, faces=large_faces)
        for pv in poke_ret["verts"]:
            pv[lay] = pack_meta(ph, sub_type, grad_t, 0.0)

    new_verts = [v for v in bm.verts if v not in prev_verts]
    for f in bm.faces:
        if f not in prev_faces:
            f.material_index = mat_idx
            f.smooth = smooth_faces
    if wobble > 0.0:
        off = Vector((seed * 3.17, seed * 7.91, seed * 1.33))
        for v in new_verts:
            v.co += noise.noise_vector(v.co * 2.5 + off) * wobble
    if rot_euler is not None:
        bmesh.ops.rotate(bm, cent=Vector((0.0, 0.0, 0.0)), matrix=rot_euler.to_matrix(), verts=new_verts)
    bmesh.ops.translate(bm, vec=center, verts=new_verts)


def add_lathe_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    profile_rz: Sequence[tuple[float, float]],
    center: Vector,
    rot_euler: Euler | None = None,
    segs: int = 18,
    wobble: float = 0.002,
    seed: int = 0,
    mat_idx: int = 0,
    sub_type: int = 0,
    smooth_faces: bool = True,
) -> None:
    """Revolves an `(r, z)` profile around local Z for columns, finials, dolia, amphorae, and pots."""
    if len(profile_rz) < 2:
        return
    prev_verts = set(bm.verts)
    prev_faces = set(bm.faces)
    rings: list[list[bmesh.types.BMVert]] = []
    z_min = min(z for _, z in profile_rz)
    z_span = max(0.05, max(z for _, z in profile_rz) - z_min)
    ph = hash01(seed)
    for r, z in profile_rz:
        ring: list[bmesh.types.BMVert] = []
        gt = (z - z_min) / z_span
        for si in range(segs):
            ang = 2.0 * math.pi * si / segs
            rad = max(0.003, r)
            v = bm.verts.new(Vector((math.cos(ang) * rad, math.sin(ang) * rad, z)))
            v[lay] = pack_meta(ph, sub_type, gt, 0.25)
            ring.append(v)
        rings.append(ring)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new([r0[si], r0[sn], r1[sn], r1[si]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    new_verts = [v for v in bm.verts if v not in prev_verts]
    for f in bm.faces:
        if f not in prev_faces:
            f.material_index = mat_idx
            f.smooth = smooth_faces
    if wobble > 0.0:
        off = Vector((seed * 2.13, seed * 5.71, seed * 3.11))
        for v in new_verts:
            v.co += noise.noise_vector(v.co * 3.2 + off) * wobble
    if rot_euler is not None:
        bmesh.ops.rotate(bm, cent=Vector((0.0, 0.0, 0.0)), matrix=rot_euler.to_matrix(), verts=new_verts)
    bmesh.ops.translate(bm, vec=center, verts=new_verts)


def add_swept_tube_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    pts: Sequence[Vector],
    r_start: float,
    r_end: float,
    segs: int = 5,
    mat_idx: int = 0,
    seed: int = 1,
) -> None:
    """Sweeps a tapered tube (`r_start -> r_end`) along a 3D polyline for ropes, ironwork, and twigs."""
    if len(pts) < 2:
        return
    prev_f = set(bm.faces)
    rings: list[list[bmesh.types.BMVert]] = []
    n = len(pts)
    ph = hash01(seed)
    for i, p in enumerate(pts):
        t = i / max(1, n - 1)
        r = r_start * (1.0 - t) + r_end * t
        raw_tang = pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]
        tang = raw_tang.normalized() if raw_tang.length > 1e-6 else Vector((0.0, 0.0, 1.0))
        up = Vector((0.0, 0.0, 1.0)) if abs(tang.z) < 0.92 else Vector((1.0, 0.0, 0.0))
        side = tang.cross(up).normalized()
        bnorm = side.cross(tang).normalized()
        ring: list[bmesh.types.BMVert] = []
        for si in range(segs):
            ang = 2.0 * math.pi * si / segs
            v = bm.verts.new(p + side * (math.cos(ang) * r) + bnorm * (math.sin(ang) * r))
            v[lay] = pack_meta(ph, 0, t, 0.2)
            ring.append(v)
        rings.append(ring)
    for i in range(n - 1):
        r0_ring, r1_ring = rings[i], rings[i + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new([r0_ring[si], r0_ring[sn], r1_ring[sn], r1_ring[si]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    for f in bm.faces:
        if f not in prev_f:
            f.material_index = mat_idx
            f.smooth = True


# ==============================================================================
# 3. PLASTER WALLS, MASONRY TRIM, ARCH VOUSSOIRS & CLIPPED SPANDRELS
# ==============================================================================
def create_smooth_plaster_wall_obj(
    name: str,
    size: tuple[float, float, float],
    bottom_center: Vector,
    mat: bpy.types.Material,
    subdiv: int = 7,
    bow_amp: float = 0.006,
    taper_fac: float = 0.014,
    piece_hash: float = 0.37,
    collection: bpy.types.Collection | None = None,
) -> bpy.types.Object:
    """
    Builds a smooth, gently bowed (`6mm` sinusoidal belly) and upward-tapered (`1.4%`)
    hand-troweled plaster wall with zero lumpy triangle creases.
    """
    bm, lay = new_detail_bm()
    sx, sy, sz = size
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=list(bm.verts))
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=subdiv, use_grid_fill=True)
    for v in bm.verts:
        z_fac = max(0.0, min(1.0, (v.co.z + sz * 0.5) / max(0.05, sz)))
        bow = math.sin(z_fac * math.pi) * bow_amp
        taper = 1.0 - taper_fac * z_fac
        v.co.x = v.co.x * taper + bow * (1.0 if v.co.x > 0.0 else -1.0)
        v.co.y = v.co.y * taper + bow * (1.0 if v.co.y > 0.0 else -1.0)
        v[lay] = pack_meta(piece_hash, 0, z_fac, 0.0)
    bmesh.ops.translate(bm, vec=Vector((0.0, 0.0, sz * 0.5)) + bottom_center, verts=list(bm.verts))
    return link_mesh_obj(name, bm, mat, smooth=True, collection=collection)


def add_opus_vittatum_patch_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    patch_center: Vector,
    normal_axis: str,
    normal_sign: float,
    width: float,
    height: float,
    rng_inst: random.Random,
    seed_base: int,
    mortar_mat_idx: int = 6,
    brick_sub_type: int = 5,
) -> None:
    """
    Appends an exposed flaking-stucco masonry patch (*opus vittatum mixtum*):
    a recessed dark mortar backing plate (`6mm` proud) + alternating stepped courses of
    flat terracotta bricks (`subType = 5`) and dressed stones (`subType = 0..4`)
    projecting only `1.8-2.5 cm` from the plaster surface.
    """
    n_off = 0.006 * normal_sign
    plate_sz = (width, 0.014, height) if normal_axis == "Y" else (0.014, width, height)
    plate_pos = patch_center + (
        Vector((0.0, n_off, 0.0)) if normal_axis == "Y" else Vector((n_off, 0.0, 0.0))
    )
    add_detailed_box_bm(
        bm,
        lay,
        plate_sz,
        plate_pos,
        None,
        bevel_amt=0.005,
        wobble=0.0,
        seed=seed_base,
        mat_idx=mortar_mat_idx,
        sub_type=4,
        grad_t=0.2,
    )

    z_cur = patch_center.z - height * 0.5 + 0.01
    z_max = patch_center.z + height * 0.5 - 0.02
    row_idx = 0
    s_id = seed_base + 10
    while z_cur < z_max:
        is_brick_course = row_idx % 2 == 0
        ch = 0.062 if is_brick_course else 0.115
        if z_cur + ch > z_max + 0.02:
            break
        row_t = (z_cur - (patch_center.z - height * 0.5)) / max(0.1, height)
        row_w = width * (0.65 + 0.35 * math.sin(row_t * math.pi)) * rng_inst.uniform(0.82, 1.0)
        u_cur = -row_w * 0.5 + (0.04 if row_idx % 2 == 1 else 0.0)
        while u_cur < row_w * 0.5 - 0.08:
            bw = rng_inst.uniform(0.22, 0.30) if is_brick_course else rng_inst.uniform(0.17, 0.25)
            bw = min(bw, row_w * 0.5 - u_cur)
            if bw < 0.09:
                break
            sub_t = brick_sub_type if is_brick_course else pick_rock_subtype(rng_inst)
            u_mid = u_cur + bw * 0.5
            depth = 0.022
            p_off = 0.014 * normal_sign
            if normal_axis == "Y":
                bpos = Vector((patch_center.x + u_mid, patch_center.y + p_off, z_cur + ch * 0.5))
                bsz = (bw - 0.007, depth, ch - 0.006)
            else:
                bpos = Vector((patch_center.x + p_off, patch_center.y + u_mid, z_cur + ch * 0.5))
                bsz = (depth, bw - 0.007, ch - 0.006)
            add_detailed_box_bm(
                bm,
                lay,
                bsz,
                bpos,
                None,
                bevel_amt=0.007,
                wobble=0.001,
                seed=s_id,
                mat_idx=sub_t,
                sub_type=sub_t,
                grad_t=row_t,
            )
            s_id += 1
            u_cur += bw + 0.006
        z_cur += ch + 0.005
        row_idx += 1


def add_alternating_corner_quoins_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    wall_center_xy: Vector,
    wall_w: float,
    wall_d: float,
    wall_h: float,
    rng_inst: random.Random,
    seed_base: int = 100,
    z_start: float = 0.01,
    skip_pred: Callable[[float, float, float], bool] | None = None,
) -> None:
    """
    Builds alternating long-and-short dressed corner quoins at the 4 corners `(sx, sy)` of a
    rectangular building body, skipping any course where `skip_pred(sx, sy, z_cur)` is True.
    """
    s_id = seed_base
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            cx = wall_center_xy.x + sx * (wall_w * 0.5)
            cy = wall_center_xy.y + sy * (wall_d * 0.5)
            z_cur = z_start
            idx = 0
            while z_cur < wall_h - 0.22:
                bh = rng_inst.uniform(0.27, 0.33)
                if skip_pred is not None and skip_pred(sx, sy, z_cur):
                    z_cur += bh
                    idx += 1
                    continue
                lx = rng_inst.uniform(0.52, 0.62) if idx % 2 == 0 else rng_inst.uniform(0.30, 0.36)
                ly = rng_inst.uniform(0.30, 0.36) if idx % 2 == 0 else rng_inst.uniform(0.52, 0.62)
                bc = Vector(
                    (
                        cx - sx * (lx * 0.5 - 0.048),
                        cy - sy * (ly * 0.5 - 0.048),
                        z_cur + (bh - 0.010) * 0.5,
                    )
                )
                st_sub = pick_rock_subtype(rng_inst)
                add_detailed_box_bm(
                    bm,
                    lay,
                    (lx, ly, bh - 0.010),
                    bc,
                    None,
                    bevel_amt=0.020,
                    wobble=0.002,
                    seed=s_id,
                    mat_idx=st_sub,
                    sub_type=st_sub,
                    grad_t=z_cur / max(0.5, wall_h),
                )
                s_id += 1
                z_cur += bh
                idx += 1


def add_belt_stringcourse_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    span_start: Vector,
    span_end: Vector,
    n_segments: int,
    rng_inst: random.Random,
    depth: float = 0.085,
    height: float = 0.105,
    seed_base: int = 200,
    skip_t_ranges: Sequence[tuple[float, float]] = (),
) -> None:
    """Appends a molded inter-story stone-and-brick belt stringcourse along `span_start -> span_end`."""
    delta = span_end - span_start
    total_len = delta.length
    if total_len < 0.1 or n_segments < 1:
        return
    yaw = math.atan2(delta.y, delta.x)
    seg_w = total_len / n_segments
    for bi in range(n_segments):
        t_mid = (bi + 0.5) / n_segments
        if any(t0 <= t_mid <= t1 for t0, t1 in skip_t_ranges):
            continue
        p_mid = span_start.lerp(span_end, t_mid)
        st_sub = 5 if bi % 3 == 1 else pick_rock_subtype(rng_inst)
        add_detailed_box_bm(
            bm,
            lay,
            (seg_w - 0.008, depth, height),
            p_mid,
            Euler((0.0, 0.0, yaw)),
            bevel_amt=0.014,
            wobble=0.001,
            seed=seed_base + bi,
            mat_idx=st_sub,
            sub_type=st_sub,
            grad_t=0.5,
        )


def add_true_arch_voussoirs_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    arch_center_xz: tuple[float, float],
    y_center: float,
    r_inner: float,
    r_outer: float,
    depth_y: float,
    n_voussoirs: int,
    rng_inst: random.Random,
    gap_linear: float = 0.010,
    keystone_boost_r: float = 0.055,
    keystone_boost_y: float = 0.038,
    bevel_amt: float = 0.016,
    seed_base: int = 500,
    mortar_mat_idx: int = 6,
) -> None:
    """
    Appends a semicircular radial-wedge stone arch in the XZ plane:
    1. Recessed dark lime-mortar backing ring (`mortar_mat_idx = 6`)
    2. `n_voussoirs` true 2-subsegment radial wedge voussoirs with proud central travertine
       keystone, chamfered outer boundaries, and poked front/back faces (`edge_mask = 0.0`).
    """
    cx, cz = arch_center_xz
    d_theta_gap = gap_linear / max(0.3, r_inner)

    prev_v = set(bm.verts)
    prev_f = set(bm.faces)
    m_segs = n_voussoirs * 2
    m_r_in = r_inner + 0.025
    m_r_out = r_outer - 0.035
    m_hy = depth_y * 0.5 - 0.035
    rings_f: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert]] = []
    rings_b: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert]] = []
    for si in range(m_segs + 1):
        th = math.pi * si / m_segs
        cs, sn = -math.cos(th), max(0.005, math.sin(th))
        rings_f.append(
            (
                bm.verts.new(Vector((cx + cs * m_r_in, y_center - m_hy, cz + sn * m_r_in))),
                bm.verts.new(Vector((cx + cs * m_r_out, y_center - m_hy, cz + sn * m_r_out))),
            )
        )
        rings_b.append(
            (
                bm.verts.new(Vector((cx + cs * m_r_in, y_center + m_hy, cz + sn * m_r_in))),
                bm.verts.new(Vector((cx + cs * m_r_out, y_center + m_hy, cz + sn * m_r_out))),
            )
        )
    for si in range(m_segs):
        i0, o0 = rings_f[si]
        i1, o1 = rings_f[si + 1]
        ib0, ob0 = rings_b[si]
        ib1, ob1 = rings_b[si + 1]
        bm.faces.new([i0, o0, o1, i1])
        bm.faces.new([ib1, ob1, ob0, ib0])
        bm.faces.new([o0, ob0, ob1, o1])
        bm.faces.new([i1, ib1, ib0, i0])
    for v in bm.verts:
        if v not in prev_v:
            v[lay] = pack_meta(0.5, 4, 0.5, 0.0)
    for f in bm.faces:
        if f not in prev_f:
            f.material_index = mortar_mat_idx
            f.smooth = False

    for vi in range(n_voussoirs):
        is_key = vi == n_voussoirs // 2
        th0 = math.pi * vi / n_voussoirs + (d_theta_gap * 0.6 if vi == 0 else d_theta_gap * 0.5)
        th1 = math.pi * (vi + 1) / n_voussoirs - (
            d_theta_gap * 0.6 if vi == n_voussoirs - 1 else d_theta_gap * 0.5
        )
        th_mid = (th0 + th1) * 0.5

        ro = r_outer + (keystone_boost_r if is_key else ((vi % 2) * 0.010))
        ri = r_inner - (0.008 if is_key else 0.0)
        hy = (depth_y + (keystone_boost_y if is_key else 0.0)) * 0.5

        prev_v = set(bm.verts)
        prev_f = set(bm.faces)
        st_f: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert]] = []
        st_b: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert]] = []
        for th in (th0, th_mid, th1):
            cs, sn = -math.cos(th), math.sin(th)
            st_f.append(
                (
                    bm.verts.new(Vector((cx + cs * ri, y_center - hy, cz + sn * ri))),
                    bm.verts.new(Vector((cx + cs * ro, y_center - hy, cz + sn * ro))),
                )
            )
            st_b.append(
                (
                    bm.verts.new(Vector((cx + cs * ri, y_center + hy, cz + sn * ri))),
                    bm.verts.new(Vector((cx + cs * ro, y_center + hy, cz + sn * ro))),
                )
            )
        for s in range(2):
            i0, o0 = st_f[s]
            i1, o1 = st_f[s + 1]
            ib0, ob0 = st_b[s]
            ib1, ob1 = st_b[s + 1]
            bm.faces.new([i0, o0, o1, i1])
            bm.faces.new([ib1, ob1, ob0, ib0])
            bm.faces.new([o0, ob0, ob1, o1])
            bm.faces.new([i1, ib1, ib0, i0])
        bm.faces.new([st_f[0][0], st_b[0][0], st_b[0][1], st_f[0][1]])
        bm.faces.new([st_f[2][1], st_b[2][1], st_b[2][0], st_f[2][0]])

        v_lookup = {v for v in bm.verts if v not in prev_v}
        mid_verts = {st_f[1][0], st_f[1][1], st_b[1][0], st_b[1][1]}
        bevel_edges = [
            e
            for e in bm.edges
            if e.verts[0] in v_lookup
            and e.verts[1] in v_lookup
            and not (e.verts[0] in mid_verts and e.verts[1] in mid_verts)
        ]
        if bevel_amt > 0.0:
            bmesh.ops.bevel(
                bm,
                geom=bevel_edges,
                offset=bevel_amt,
                offset_type="OFFSET",
                segments=1,
                profile=0.5,
                affect="EDGES",
            )

        sub_t = 3 if is_key else pick_rock_subtype(rng_inst)
        ph = hash01(seed_base + vi * 37)
        for v in bm.verts:
            if v not in prev_v:
                v[lay] = pack_meta(ph, sub_t, 0.65, 1.0)
        front_back = [
            f
            for f in bm.faces
            if f not in prev_f and abs(f.normal.y) > 0.8 and f.calc_area() > 0.008
        ]
        if front_back:
            pr = bmesh.ops.poke(bm, faces=front_back)
            for pv in pr["verts"]:
                pv[lay] = pack_meta(ph, sub_t, 0.65, 0.0)

        for f in bm.faces:
            if f not in prev_f:
                f.material_index = sub_t
                f.smooth = False


def add_clipped_arch_spandrel_bm(
    bm_stone: bmesh.types.BMesh,
    lay_stone: Any,
    arch_center_xz: tuple[float, float],
    y_center: float,
    arch_outer_r: float,
    half_span_gable: float,
    gable_slope_rad: float,
    rng_inst: random.Random,
    wall_depth_y: float = 0.49,
    n_courses: int = 6,
    crown_margin_z: float = 0.115,
    brick_course_idx: int = 2,
    mortar_mat_idx: int = 6,
    seed_base: int = 4600,
    bm_hood_tiles: bmesh.types.BMesh | None = None,
    lay_hood_tiles: Any = None,
) -> float:
    """
    Builds a custom-dressed coursed-ashlar + brick arch spandrel under a raking gable:
    1. Recessed dark lime-mortar core backing every 8mm joint.
    2. Coursed stones clipped in 2D `(dx, z)` against the raking cornice underside AND the
       SINGLE local tangent half-plane of the circular arch extrados at each stone's midpoint
       angle (preserving strict convexity — never multi-chord non-convex circle clipping).
    3. Chiseled raking stone cornice + optional terracotta hood tiles (`bm_hood_tiles`).

    Returns `cornice_underside_peak_z`.
    """
    cx, arch_spring_z = arch_center_xz
    tan_s = math.tan(gable_slope_rad)
    cos_s = math.cos(gable_slope_rad)
    sin_s = math.sin(gable_slope_rad)
    cornice_underside_peak_z = arch_spring_z + arch_outer_r * (1.0 / cos_s) + crown_margin_z
    r_spandrel_clear = arch_outer_r + 0.010
    hy_mortar = wall_depth_y * 0.44
    hy_stone_base = wall_depth_y * 0.50
    s_id = seed_base

    for sx in (-1.0, 1.0):
        prev_mv = set(bm_stone.verts)
        prev_mf = set(bm_stone.faces)
        n_arc = 16
        front_ring: list[bmesh.types.BMVert] = []
        back_ring: list[bmesh.types.BMVert] = []
        arc_pts_2d: list[tuple[float, float]] = []
        for k in range(n_arc + 1):
            ang = (math.pi * 0.5) * (k / n_arc)
            arc_pts_2d.append(
                (
                    math.cos(ang) * (arch_outer_r - 0.02),
                    arch_spring_z + math.sin(ang) * (arch_outer_r - 0.02),
                )
            )
        arc_pts_2d.append((0.0, cornice_underside_peak_z - 0.015))
        arc_pts_2d.append(
            (
                half_span_gable - 0.02,
                cornice_underside_peak_z - (half_span_gable - 0.02) * tan_s - 0.015,
            )
        )
        arc_pts_2d.append((half_span_gable - 0.02, arch_spring_z))
        for dx_m, z_m in arc_pts_2d:
            wx_m = cx + sx * dx_m
            front_ring.append(bm_stone.verts.new(Vector((wx_m, y_center - hy_mortar, z_m))))
            back_ring.append(bm_stone.verts.new(Vector((wx_m, y_center + hy_mortar, z_m))))
        if sx > 0.0:
            bm_stone.faces.new(front_ring)
            bm_stone.faces.new(list(reversed(back_ring)))
        else:
            bm_stone.faces.new(list(reversed(front_ring)))
            bm_stone.faces.new(back_ring)
        for k in range(len(arc_pts_2d)):
            kn = (k + 1) % len(arc_pts_2d)
            if sx > 0.0:
                bm_stone.faces.new([front_ring[k], front_ring[kn], back_ring[kn], back_ring[k]])
            else:
                bm_stone.faces.new([front_ring[kn], front_ring[k], back_ring[k], back_ring[kn]])
        for v in bm_stone.verts:
            if v not in prev_mv:
                v[lay_stone] = pack_meta(0.5, 4, 0.85, 0.0)
        for f in bm_stone.faces:
            if f not in prev_mf:
                f.material_index = mortar_mat_idx
                f.smooth = False

        sp_z_bot = arch_spring_z + 0.004
        sp_z_top = cornice_underside_peak_z - 0.006
        course_h = (sp_z_top - sp_z_bot) / max(1, n_courses)

        for ci in range(n_courses):
            z0 = sp_z_bot + ci * course_h + 0.004
            z1 = sp_z_bot + (ci + 1) * course_h - 0.004
            is_brick_band = ci == brick_course_idx
            col_w = 0.24 if is_brick_band else 0.31
            col_stag = 0.13 if ci % 2 == 1 else 0.0
            dx_cur = 0.005
            bi = 0
            while dx_cur < half_span_gable - 0.02:
                w_this = (
                    col_w * 0.65 if (bi == 0 and col_stag > 0.0) else col_w
                ) * rng_inst.uniform(0.90, 1.10)
                dx0 = dx_cur + 0.004
                dx1 = min(half_span_gable - 0.004, dx_cur + w_this - 0.004)
                dx_cur += w_this
                bi += 1
                if dx1 - dx0 < 0.05:
                    continue

                poly_xz: list[tuple[float, float]] = [(dx0, z0), (dx1, z0), (dx1, z1), (dx0, z1)]
                c_roof = cos_s * cornice_underside_peak_z - 0.005
                poly_xz = clip_poly_halfplane(poly_xz, sin_s, cos_s, c_roof)

                dx_mid_b = 0.5 * (dx0 + dx1)
                dz_mid_b = max(0.001, 0.5 * (z0 + z1) - arch_spring_z)
                ang_b = math.atan2(dz_mid_b, max(0.001, dx_mid_b))
                nx_a = -math.cos(ang_b)
                nz_a = -math.sin(ang_b)
                c_arch = nz_a * arch_spring_z - r_spandrel_clear
                poly_xz = clip_poly_halfplane(poly_xz, nx_a, nz_a, c_arch)

                if len(poly_xz) < 3 or poly_area_2d(poly_xz) < 0.0055:
                    continue

                prev_sv = set(bm_stone.verts)
                prev_sf = set(bm_stone.faces)
                hy_s = hy_stone_base + rng_inst.uniform(-0.005, 0.006)
                ordered_xz = poly_xz if sx > 0.0 else list(reversed(poly_xz))
                f_vs = [
                    bm_stone.verts.new(Vector((cx + sx * px_2d, y_center - hy_s, pz_2d)))
                    for px_2d, pz_2d in ordered_xz
                ]
                b_vs = [
                    bm_stone.verts.new(Vector((cx + sx * px_2d, y_center + hy_s, pz_2d)))
                    for px_2d, pz_2d in ordered_xz
                ]
                bm_stone.faces.new(list(reversed(f_vs)))
                bm_stone.faces.new(b_vs)
                for kv in range(len(ordered_xz)):
                    kvn = (kv + 1) % len(ordered_xz)
                    bm_stone.faces.new([f_vs[kv], f_vs[kvn], b_vs[kvn], b_vs[kv]])

                sv_set = {v for v in bm_stone.verts if v not in prev_sv}
                s_edges = [
                    e for e in bm_stone.edges if e.verts[0] in sv_set and e.verts[1] in sv_set
                ]
                bmesh.ops.bevel(
                    bm_stone,
                    geom=s_edges,
                    offset=0.010,
                    offset_type="OFFSET",
                    segments=1,
                    profile=0.5,
                    affect="EDGES",
                )

                st_sub = 5 if is_brick_band else pick_rock_subtype(rng_inst)
                ph = hash01(s_id)
                s_id += 1
                for v in bm_stone.verts:
                    if v not in prev_sv:
                        v[lay_stone] = pack_meta(ph, st_sub, 0.86, 1.0)
                fb_faces = [
                    f
                    for f in bm_stone.faces
                    if f not in prev_sf and abs(f.normal.y) > 0.85 and len(f.verts) >= 4
                ]
                if fb_faces:
                    pr = bmesh.ops.poke(bm_stone, faces=fb_faces)
                    for pv in pr["verts"]:
                        pv[lay_stone] = pack_meta(ph, st_sub, 0.86, 0.0)
                for f in bm_stone.faces:
                    if f not in prev_sf:
                        f.material_index = st_sub
                        f.smooth = False

        corn_thick = 0.068
        eaves_overhang = 0.10
        raking_len = (half_span_gable + eaves_overhang) / cos_s
        n_corn = 7
        c_seg = raking_len / n_corn
        nrm_roof = Vector((sx * sin_s, 0.0, cos_s))
        for ki in range(n_corn):
            d_along = (ki + 0.5) * c_seg
            dx_k = d_along * cos_s
            z_under = cornice_underside_peak_z - dx_k * tan_s
            c_pos = Vector((cx + sx * dx_k, y_center, z_under)) + nrm_roof * (corn_thick * 0.5)
            st_sub = 3 if ki % 2 == 0 else 0
            add_detailed_box_bm(
                bm_stone,
                lay_stone,
                (c_seg - 0.006, wall_depth_y + 0.09, corn_thick),
                c_pos,
                Euler((0.0, sx * gable_slope_rad, 0.0)),
                bevel_amt=0.012,
                wobble=0.001,
                seed=s_id + ki,
                mat_idx=st_sub,
                sub_type=st_sub,
                grad_t=0.92,
            )
        s_id += 10

        if bm_hood_tiles is not None and lay_hood_tiles is not None:
            slope_ang = sx * gable_slope_rad
            hood_d = wall_depth_y + 0.19
            for ci in range(7):
                d_along = (ci + 0.55) * (raking_len / 7.0)
                dx_t = d_along * cos_s
                z_under = cornice_underside_peak_z - dx_t * tan_s
                t_pos = Vector((cx + sx * dx_t, y_center, z_under)) + nrm_roof * (
                    corn_thick + 0.024
                )
                tm_i = rng_inst.randrange(5)
                add_detailed_box_bm(
                    bm_hood_tiles,
                    lay_hood_tiles,
                    (raking_len / 7.0 * 0.96, hood_d, 0.048),
                    t_pos,
                    Euler((0.0, slope_ang, 0.0)),
                    bevel_amt=0.011,
                    bevel_segs=1,
                    wobble=0.002,
                    seed=s_id,
                    mat_idx=tm_i,
                    sub_type=tm_i,
                    grad_t=1.0 - ci / 7.0,
                )
                s_id += 1
                if ci < 6:
                    d_im = (ci + 1.05) * (raking_len / 7.0)
                    dx_im = d_im * cos_s
                    z_im = cornice_underside_peak_z - dx_im * tan_s
                    im_pos = Vector((cx + sx * dx_im, y_center, z_im)) + nrm_roof * (
                        corn_thick + 0.056
                    )
                    im_i = rng_inst.randrange(5)
                    add_detailed_box_bm(
                        bm_hood_tiles,
                        lay_hood_tiles,
                        (0.084, hood_d - 0.02, 0.076),
                        im_pos,
                        Euler((0.0, slope_ang, 0.0)),
                        bevel_amt=0.020,
                        bevel_segs=1,
                        wobble=0.002,
                        seed=s_id,
                        mat_idx=im_i,
                        sub_type=im_i,
                        grad_t=1.0 - ci / 7.0,
                    )
                    s_id += 1

    if bm_hood_tiles is not None and lay_hood_tiles is not None:
        add_detailed_box_bm(
            bm_hood_tiles,
            lay_hood_tiles,
            (0.24, wall_depth_y + 0.21, 0.105),
            Vector((cx, y_center, cornice_underside_peak_z + 0.068 + 0.068)),
            None,
            bevel_amt=0.030,
            bevel_segs=1,
            wobble=0.002,
            seed=s_id,
            mat_idx=1,
            sub_type=1,
            grad_t=0.98,
        )

    return cornice_underside_peak_z


def add_curved_ashlar_ring_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    center: Vector,
    r_in: float,
    r_out: float,
    z0: float,
    z1: float,
    n_stones: int,
    rng_inst: random.Random,
    angle_offset: float = 0.0,
    gap: float = 0.008,
    bevel_amt: float = 0.015,
    seed_base: int = 900,
    arc_deg_bounds: tuple[float, float] | None = None,
) -> None:
    """
    Appends a cylindrical course of 2-subsegment curved ashlar blocks (for stone wells,
    circular fountains, or exterior tower belt rings via `arc_deg_bounds = (deg_min, deg_max)`).
    """
    d_ang_gap = gap / max(0.25, r_in)
    for si in range(n_stones):
        th0 = angle_offset + 2.0 * math.pi * si / n_stones + d_ang_gap * 0.5
        th1 = angle_offset + 2.0 * math.pi * (si + 1) / n_stones - d_ang_gap * 0.5
        thm = (th0 + th1) * 0.5
        if arc_deg_bounds is not None:
            deg_m = math.degrees(thm) % 360.0
            if not (arc_deg_bounds[0] <= deg_m <= arc_deg_bounds[1]):
                continue
        ro = r_out + rng_inst.uniform(-0.005, 0.007)
        ri = r_in

        prev_v = set(bm.verts)
        prev_f = set(bm.faces)
        bot_ring: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert]] = []
        top_ring: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert]] = []
        for th in (th0, thm, th1):
            cs, sn = math.cos(th), math.sin(th)
            bot_ring.append(
                (
                    bm.verts.new(Vector((center.x + cs * ri, center.y + sn * ri, z0))),
                    bm.verts.new(Vector((center.x + cs * ro, center.y + sn * ro, z0))),
                )
            )
            top_ring.append(
                (
                    bm.verts.new(Vector((center.x + cs * ri, center.y + sn * ri, z1))),
                    bm.verts.new(Vector((center.x + cs * ro, center.y + sn * ro, z1))),
                )
            )
        for s in range(2):
            ib0, ob0 = bot_ring[s]
            ib1, ob1 = bot_ring[s + 1]
            it0, ot0 = top_ring[s]
            it1, ot1 = top_ring[s + 1]
            bm.faces.new([ib1, ob1, ob0, ib0])
            bm.faces.new([it0, ot0, ot1, it1])
            bm.faces.new([ob0, ob1, ot1, ot0])
            bm.faces.new([ib1, ib0, it0, it1])
        bm.faces.new([bot_ring[0][0], bot_ring[0][1], top_ring[0][1], top_ring[0][0]])
        bm.faces.new([bot_ring[2][1], bot_ring[2][0], top_ring[2][0], top_ring[2][1]])

        v_lookup = {v for v in bm.verts if v not in prev_v}
        mid_v = {bot_ring[1][0], bot_ring[1][1], top_ring[1][0], top_ring[1][1]}
        bev_edges = [
            e
            for e in bm.edges
            if e.verts[0] in v_lookup
            and e.verts[1] in v_lookup
            and not (e.verts[0] in mid_v and e.verts[1] in mid_v)
        ]
        if bevel_amt > 0.0:
            bmesh.ops.bevel(
                bm,
                geom=bev_edges,
                offset=bevel_amt,
                offset_type="OFFSET",
                segments=1,
                profile=0.5,
                affect="EDGES",
            )

        sub_t = pick_rock_subtype(rng_inst)
        ph = hash01(seed_base + si * 29)
        gt = min(0.98, max(0.02, z0 / 1.2))
        for v in bm.verts:
            if v not in prev_v:
                v[lay] = pack_meta(ph, sub_t, gt, 1.0)
        outer_f = [f for f in bm.faces if f not in prev_f and f.calc_area() > 0.008]
        if outer_f:
            pr = bmesh.ops.poke(bm, faces=outer_f)
            for pv in pr["verts"]:
                pv[lay] = pack_meta(ph, sub_t, gt, 0.0)
        for f in bm.faces:
            if f not in prev_f:
                f.material_index = sub_t
                f.smooth = False


# ==============================================================================
# 4. BELL-FLARED CONICAL TURRET ROOFS & SAGGING GABLE ROOFS
# ==============================================================================
def add_conical_tegula_wedge_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    cone_center_xy: Vector,
    r_bot: float,
    z_bot: float,
    r_top: float,
    z_top: float,
    th0: float,
    th1: float,
    thick: float,
    bevel_amt: float,
    wobble: float,
    seed: int,
    mat_idx: int,
    sub_type: int,
    grad_t: float,
) -> None:
    """True curved conical-frustum tapered roof tile wedge with zero triangular apex gaps."""
    cx, cy = cone_center_xy.x, cone_center_xy.y
    dr = r_bot - r_top
    dz = z_top - z_bot
    slant = max(0.05, math.hypot(dr, dz))
    nr_fac, nz_fac = dz / slant, dr / slant
    th_mid = (th0 + th1) * 0.5

    prev_v = set(bm.verts)
    prev_f = set(bm.faces)
    bot_in: list[bmesh.types.BMVert] = []
    bot_out: list[bmesh.types.BMVert] = []
    top_in: list[bmesh.types.BMVert] = []
    top_out: list[bmesh.types.BMVert] = []
    t_top = thick * 0.82
    for th in (th0, th_mid, th1):
        cs, sn = math.cos(th), math.sin(th)
        n_vec = Vector((cs * nr_fac, sn * nr_fac, nz_fac))
        p_bi = Vector((cx + cs * r_bot, cy + sn * r_bot, z_bot)) - n_vec * 0.012
        p_bo = p_bi + n_vec * (thick + 0.012)
        p_ti = Vector((cx + cs * r_top, cy + sn * r_top, z_top)) - n_vec * 0.012
        p_to = p_ti + n_vec * (t_top + 0.012)
        bot_in.append(bm.verts.new(p_bi))
        bot_out.append(bm.verts.new(p_bo))
        top_in.append(bm.verts.new(p_ti))
        top_out.append(bm.verts.new(p_to))

    for s in range(2):
        bm.faces.new([bot_out[s], bot_out[s + 1], top_out[s + 1], top_out[s]])
        bm.faces.new([bot_in[s + 1], bot_in[s], top_in[s], top_in[s + 1]])
        bm.faces.new([bot_in[s], bot_out[s], bot_out[s + 1], bot_in[s + 1]])
        bm.faces.new([top_out[s], top_in[s], top_in[s + 1], top_out[s + 1]])
    bm.faces.new([bot_in[0], top_in[0], top_out[0], bot_out[0]])
    bm.faces.new([bot_out[2], top_out[2], top_in[2], bot_in[2]])

    v_lookup = {v for v in bm.verts if v not in prev_v}
    mid_set = {bot_in[1], bot_out[1], top_in[1], top_out[1]}
    bev_edges = [
        e
        for e in bm.edges
        if e.verts[0] in v_lookup
        and e.verts[1] in v_lookup
        and not (e.verts[0] in mid_set and e.verts[1] in mid_set)
    ]
    if bevel_amt > 0.0:
        min_arc_top = max(0.025, r_top * abs(th1 - th0) * 0.5)
        cb = min(bevel_amt, min_arc_top * 0.28, thick * 0.34)
        bmesh.ops.bevel(
            bm,
            geom=bev_edges,
            offset=cb,
            offset_type="OFFSET",
            segments=1,
            profile=0.5,
            affect="EDGES",
        )

    ph = hash01(seed)
    for v in bm.verts:
        if v not in prev_v:
            v[lay] = pack_meta(ph, sub_type, grad_t, 1.0)
    sky_faces = [
        f for f in bm.faces if f not in prev_f and f.normal.z > 0.25 and f.calc_area() > 0.0025
    ]
    if sky_faces:
        pr = bmesh.ops.poke(bm, faces=sky_faces)
        for pv in pr["verts"]:
            pv[lay] = pack_meta(ph, sub_type, grad_t, 0.0)
    if wobble > 0.0:
        off = Vector((seed * 1.91, seed * 4.37, seed * 2.73))
        for v in bm.verts:
            if v not in prev_v:
                v.co += noise.noise_vector(v.co * 3.0 + off) * wobble
    for f in bm.faces:
        if f not in prev_f:
            f.material_index = mat_idx
            f.smooth = False


def add_conical_turret_roof_bm(
    bm_tiles: bmesh.types.BMesh,
    lay_tiles: Any,
    cone_center_xy: Vector,
    z_cone_base: float,
    r_cone_base: float,
    h_cone: float,
    rng_inst: random.Random,
    n_courses: int = 10,
    flare_exp: float = 1.10,
    z_exp: float = 0.96,
    target_tile_width: float = 0.33,
    include_imbrices: bool = True,
    include_finial: bool = True,
    n_terra_mats: int = 5,
    seed_base: int = 1600,
    bm_core: bmesh.types.BMesh | None = None,
    lay_core: Any = None,
) -> None:
    """
    Builds a complete bell-flared conical turret roof:
    - Optional recessed inner dark shadow-core cone (`bm_core`) preventing any sky light bleed
    - `n_courses` staggered courses of tapered `add_conical_tegula_wedge_bm` tiles with `3.5mm` joints
    - Optional radial tapered cover ridges (*imbrices*)
    - Flared terracotta apical collar + sculpted pinecone finial overlapping `s >= 0.915`.
    """

    def cone_r(s: float) -> float:
        return r_cone_base * (max(0.0, 1.0 - s) ** flare_exp)

    def cone_z(s: float) -> float:
        return z_cone_base + h_cone * (s ** z_exp)

    if bm_core is not None and lay_core is not None:
        core_prof = [
            (max(0.04, cone_r(k / 10.0) - 0.045), cone_z(k / 10.0) - 0.02) for k in range(10)
        ]
        add_lathe_bm(
            bm_core,
            lay_core,
            core_prof,
            Vector((cone_center_xy.x, cone_center_xy.y, 0.0)),
            segs=28,
            wobble=0.0,
            seed=seed_base - 10,
            smooth_faces=True,
        )

    for r_idx in range(n_courses):
        s_bot = max(0.0, (r_idx / n_courses) * 0.945 - (0.022 if r_idx > 0 else 0.0))
        s_top = ((r_idx + 1) / n_courses) * 0.955
        r_b = cone_r(s_bot) + 0.028
        z_b = cone_z(s_bot)
        r_t = max(0.065, cone_r(s_top) + 0.004)
        z_t = cone_z(s_top)
        r_mid = 0.5 * (r_b + r_t)

        n_around = max(9, int(round(2.0 * math.pi * r_mid / max(0.16, target_tile_width))))
        d_ang = 2.0 * math.pi / n_around
        d_gap = 0.0035 / max(0.22, r_mid)
        ang_stag = (0.5 * d_ang) if r_idx % 2 == 1 else 0.0
        t_grad = (r_idx + 0.5) / n_courses

        for ai in range(n_around):
            th0 = ang_stag + ai * d_ang + d_gap * 0.5
            th1 = ang_stag + (ai + 1) * d_ang - d_gap * 0.5
            tm_i = rng_inst.randrange(max(1, n_terra_mats))
            r_jit = rng_inst.uniform(-0.004, 0.005)
            add_conical_tegula_wedge_bm(
                bm_tiles,
                lay_tiles,
                cone_center_xy,
                r_b + r_jit,
                z_b + rng_inst.uniform(-0.004, 0.004),
                r_t + r_jit * 0.4,
                z_t,
                th0,
                th1,
                thick=0.044,
                bevel_amt=0.010,
                wobble=0.0016,
                seed=seed_base + r_idx * 50 + ai,
                mat_idx=tm_i,
                sub_type=tm_i,
                grad_t=t_grad,
            )
            if include_imbrices and (r_idx < n_courses - 1 or ai % 2 == 0):
                th_seam = ang_stag + ai * d_ang
                hw_ang_b = min(d_ang * 0.24, 0.048 / max(0.25, r_b))
                hw_ang_t = min(d_ang * 0.22, 0.042 / max(0.22, r_t))
                hw_ang = 0.5 * (hw_ang_b + hw_ang_t)
                im_i = rng_inst.randrange(max(1, n_terra_mats))
                add_conical_tegula_wedge_bm(
                    bm_tiles,
                    lay_tiles,
                    cone_center_xy,
                    r_b + 0.022,
                    z_b + 0.012,
                    r_t + 0.016,
                    z_t + 0.008,
                    th_seam - hw_ang,
                    th_seam + hw_ang,
                    thick=0.042,
                    bevel_amt=0.015,
                    wobble=0.0012,
                    seed=seed_base + 24000 + r_idx * 50 + ai,
                    mat_idx=im_i,
                    sub_type=im_i,
                    grad_t=min(0.98, t_grad + 0.04),
                )

    if include_finial:
        finial_base_z = cone_z(0.915) - 0.02
        add_lathe_bm(
            bm_tiles,
            lay_tiles,
            [
                (0.235, 0.00),
                (0.245, 0.045),
                (0.175, 0.13),
                (0.115, 0.20),
                (0.135, 0.24),
                (0.085, 0.29),
                (0.128, 0.38),
                (0.112, 0.48),
                (0.055, 0.56),
                (0.012, 0.61),
            ],
            Vector((cone_center_xy.x, cone_center_xy.y, finial_base_z)),
            segs=18,
            wobble=0.0018,
            seed=seed_base + 399,
            mat_idx=min(1, n_terra_mats - 1),
            sub_type=min(1, n_terra_mats - 1),
            smooth_faces=True,
        )


def add_gable_roof_slope_bm(
    bm_tiles: bmesh.types.BMesh,
    lay_tiles: Any,
    ridge_center_xy: Vector,
    span_min: float,
    span_max: float,
    half_run: float,
    eaves_z: float,
    peak_z: float,
    rng_inst: random.Random,
    ridge_axis: str = "X",
    sides: Sequence[float] = (-1.0, 1.0),
    n_cols: int = 15,
    n_rows: int = 7,
    sag_amp: float = 0.052,
    include_imbrices: bool = True,
    include_antefixae: bool = True,
    include_ridge_caps: bool = True,
    slipped_eave_cols: Sequence[int] = (3, 11),
    n_terra_mats: int = 5,
    seed_base: int = 700,
    skip_xy_fn: Callable[[float, float], bool] | None = None,
    bm_timber: bmesh.types.BMesh | None = None,
    lay_timber: Any = None,
    wall_half_depth: float | None = None,
    wall_top_z: float | None = None,
) -> None:
    """
    Builds a cozy sagging Tiny Glade gable (or single-slope lean-to via `sides=(1.0,)`) roof:
    - Optional timber deck, projecting rafter tails, and *mutuli* eaves corbel brackets (`bm_timber`)
    - Row-gradated (`gradT = 0.07` eaves -> `0.93` ridge) *tegulae* pans with organic mid-span sag
    - Weathered slipped eaves tiles, half-round *imbrices*, sculpted *antefixae*, and ridge caps
    - Optional `skip_xy_fn(x, y)` gate to skip tiles/rafters buried inside an abutting tower!
    """
    span_len = span_max - span_min
    span_mid = 0.5 * (span_min + span_max)
    pitch = math.atan2(peak_z - eaves_z, max(0.05, half_run))
    slope_len = math.hypot(peak_z - eaves_z, max(0.05, half_run))
    col_w = span_len / max(1, n_cols)
    row_l = slope_len / max(1, n_rows)
    t_seed = seed_base

    if bm_timber is not None and lay_timber is not None:
        for side in sides:
            mid_z = (eaves_z + peak_z) * 0.5 - 0.06
            if ridge_axis == "X":
                mid_y = ridge_center_xy.y + side * (half_run * 0.5)
                add_detailed_box_bm(
                    bm_timber,
                    lay_timber,
                    (span_len - 0.08, slope_len, 0.085),
                    Vector((span_mid, mid_y, mid_z)),
                    Euler((-side * pitch, 0.0, 0.0)),
                    bevel_amt=0.014,
                    wobble=0.003,
                    seed=seed_base - 90,
                )
            else:
                mid_x = ridge_center_xy.x + side * (half_run * 0.5)
                add_detailed_box_bm(
                    bm_timber,
                    lay_timber,
                    (slope_len, span_len - 0.08, 0.085),
                    Vector((mid_x, span_mid, mid_z)),
                    Euler((0.0, side * pitch, 0.0)),
                    bevel_amt=0.014,
                    wobble=0.003,
                    seed=seed_base - 90,
                )
            for ri in range(n_cols):
                s_coord = span_min + span_len * 0.03 + ri * (span_len * 0.94 / max(1, n_cols - 1))
                if ridge_axis == "X":
                    rx, ry = s_coord, ridge_center_xy.y + side * (half_run - 0.22)
                    rot_raf = Euler((-side * pitch, 0.0, 0.0))
                    sz_raf = (0.10, 0.56, 0.11)
                else:
                    rx, ry = ridge_center_xy.x + side * (half_run - 0.22), s_coord
                    rot_raf = Euler((0.0, side * pitch, 0.0))
                    sz_raf = (0.56, 0.10, 0.11)
                if skip_xy_fn is not None and skip_xy_fn(rx, ry):
                    continue
                add_detailed_box_bm(
                    bm_timber,
                    lay_timber,
                    sz_raf,
                    Vector((rx, ry, eaves_z + 0.08)),
                    rot_raf,
                    bevel_amt=0.012,
                    wobble=0.001,
                    seed=seed_base - 70 + ri,
                )
                if wall_half_depth is not None and wall_top_z is not None:
                    if ridge_axis == "X":
                        cx_m, cy_m = s_coord, ridge_center_xy.y + side * (wall_half_depth + 0.09)
                        sz_m = (0.11, 0.22, 0.18)
                    else:
                        cx_m, cy_m = ridge_center_xy.x + side * (wall_half_depth + 0.09), s_coord
                        sz_m = (0.22, 0.11, 0.18)
                    if skip_xy_fn is None or not skip_xy_fn(cx_m, cy_m):
                        add_detailed_box_bm(
                            bm_timber,
                            lay_timber,
                            sz_m,
                            Vector((cx_m, cy_m, wall_top_z - 0.22)),
                            None,
                            bevel_amt=0.014,
                            wobble=0.001,
                            seed=seed_base - 40 + ri,
                        )

    for side in sides:
        for r in range(n_rows):
            t_row = (r + 0.5) / n_rows
            z_base = eaves_z + (peak_z - eaves_z) * t_row
            for c in range(n_cols):
                u_col = (c + 0.5) / n_cols
                s_pos = span_min + (c + 0.5) * col_w
                run_pos = side * half_run * (1.0 - t_row)
                if ridge_axis == "X":
                    x_pos, y_pos = s_pos, ridge_center_xy.y + run_pos
                else:
                    x_pos, y_pos = ridge_center_xy.x + run_pos, s_pos
                if skip_xy_fn is not None and skip_xy_fn(x_pos, y_pos):
                    continue

                sag = -sag_amp * math.sin(math.pi * u_col) * (0.4 + 0.6 * t_row)
                is_slip = r == 0 and c in slipped_eave_cols
                slip_run = (side * 0.032) if is_slip else 0.0
                slip_z = -0.014 if is_slip else 0.0
                slip_yaw = (
                    0.060 * (1.0 if c % 2 == 1 else -1.0)
                    if is_slip
                    else rng_inst.uniform(-0.018, 0.018)
                )
                mat_choice = rng_inst.randrange(max(1, n_terra_mats))

                if ridge_axis == "X":
                    pitch_jit = -side * pitch + rng_inst.uniform(-0.024, 0.024) + side * 0.032
                    t_center = Vector((x_pos, y_pos + slip_run, z_base + sag + 0.02 + slip_z))
                    t_rot = Euler((pitch_jit, rng_inst.uniform(-0.02, 0.02), slip_yaw))
                    t_sz = (col_w * 0.95, row_l * 1.07, 0.050)
                else:
                    pitch_jit = side * pitch + rng_inst.uniform(-0.024, 0.024) - side * 0.028
                    t_center = Vector((x_pos + slip_run, y_pos, z_base + sag + 0.02 + slip_z))
                    t_rot = Euler((rng_inst.uniform(-0.02, 0.02), pitch_jit, slip_yaw))
                    t_sz = (row_l * 1.07, col_w * 0.95, 0.050)

                add_detailed_box_bm(
                    bm_tiles,
                    lay_tiles,
                    t_sz,
                    t_center,
                    t_rot,
                    bevel_amt=0.012,
                    bevel_segs=1,
                    wobble=0.0025,
                    seed=t_seed,
                    mat_idx=mat_choice,
                    sub_type=mat_choice,
                    grad_t=t_row,
                )
                t_seed += 1

                if include_imbrices and c < n_cols - 1:
                    s_seam = s_pos + col_w * 0.5
                    if ridge_axis == "X":
                        ix, iy = s_seam, y_pos
                        im_sz = (0.138, row_l * 1.05, 0.095)
                        im_rot = Euler((pitch_jit, rng_inst.uniform(-0.016, 0.016), 0.0))
                    else:
                        ix, iy = x_pos, s_seam
                        im_sz = (row_l * 1.05, 0.138, 0.095)
                        im_rot = Euler((rng_inst.uniform(-0.016, 0.016), pitch_jit, 0.0))
                    if skip_xy_fn is None or not skip_xy_fn(ix, iy):
                        im_mat = rng_inst.randrange(max(1, n_terra_mats))
                        add_detailed_box_bm(
                            bm_tiles,
                            lay_tiles,
                            im_sz,
                            Vector((ix, iy, z_base + sag + 0.070)),
                            im_rot,
                            bevel_amt=0.030,
                            bevel_segs=1,
                            wobble=0.0025,
                            seed=t_seed,
                            mat_idx=im_mat,
                            sub_type=im_mat,
                            grad_t=t_row,
                        )
                        t_seed += 1
                        if include_antefixae and r == 0:
                            if ridge_axis == "X":
                                ax_p, ay_p = ix, ridge_center_xy.y + side * (half_run - 0.03)
                                a_sz = (0.16, 0.055, 0.16)
                            else:
                                ax_p, ay_p = ridge_center_xy.x + side * (half_run - 0.03), iy
                                a_sz = (0.055, 0.16, 0.16)
                            add_detailed_box_bm(
                                bm_tiles,
                                lay_tiles,
                                a_sz,
                                Vector((ax_p, ay_p, eaves_z + sag + 0.10)),
                                None,
                                bevel_amt=0.045,
                                bevel_segs=1,
                                wobble=0.001,
                                seed=t_seed + 5000,
                                mat_idx=min(1, n_terra_mats - 1),
                                sub_type=min(1, n_terra_mats - 1),
                                grad_t=0.12,
                            )

    if include_ridge_caps and len(sides) >= 2:
        n_ridge = n_cols + 2
        for ri in range(n_ridge):
            u = (ri + 0.5) / n_ridge
            s_r = span_min + u * span_len
            rx_r = s_r if ridge_axis == "X" else ridge_center_xy.x
            ry_r = ridge_center_xy.y if ridge_axis == "X" else s_r
            if skip_xy_fn is not None and skip_xy_fn(rx_r, ry_r):
                continue
            sag = -sag_amp * math.sin(math.pi * u)
            rm = rng_inst.randrange(max(1, n_terra_mats))
            r_sz = (
                (span_len / n_ridge * 1.06, 0.23, 0.13)
                if ridge_axis == "X"
                else (0.23, span_len / n_ridge * 1.06, 0.13)
            )
            add_detailed_box_bm(
                bm_tiles,
                lay_tiles,
                r_sz,
                Vector((rx_r, ry_r, peak_z + sag + 0.06)),
                None,
                bevel_amt=0.040,
                bevel_segs=1,
                wobble=0.002,
                seed=t_seed + ri,
                mat_idx=rm,
                sub_type=rm,
                grad_t=0.96,
            )


# ==============================================================================
# 5. STYLIZED MENISCUS WATER SURFACES, LILY PADS & FLOATING PETALS
# ==============================================================================
def add_meniscus_water_disk_bm(
    bm_water: bmesh.types.BMesh,
    lay_wt: Any,
    center: Vector,
    radius: float,
    z_level: float,
    n_rings: int = 6,
    n_segs: int = 24,
    piece_hash: float = 0.1,
) -> None:
    """
    Subdivided circular water surface with radial `gradT = 0.0` at center -> `1.0` at rim
    for crisp Three.js shoreline meniscus foam & absorption depth shading.
    """
    for ri_w in range(n_rings):
        r0_w = radius * (ri_w / n_rings)
        r1_w = radius * ((ri_w + 1) / n_rings)
        ring0 = [
            bm_water.verts.new(
                Vector(
                    (
                        center.x + math.cos(2.0 * math.pi * k / n_segs) * max(0.002, r0_w),
                        center.y + math.sin(2.0 * math.pi * k / n_segs) * max(0.002, r0_w),
                        z_level,
                    )
                )
            )
            for k in range(n_segs)
        ]
        ring1 = [
            bm_water.verts.new(
                Vector(
                    (
                        center.x + math.cos(2.0 * math.pi * k / n_segs) * r1_w,
                        center.y + math.sin(2.0 * math.pi * k / n_segs) * r1_w,
                        z_level,
                    )
                )
            )
            for k in range(n_segs)
        ]
        for k in range(n_segs):
            ring0[k][lay_wt] = pack_meta(piece_hash, 0, ri_w / n_rings, 0.0)
            ring1[k][lay_wt] = pack_meta(piece_hash, 0, (ri_w + 1) / n_rings, 0.0)
            kn = (k + 1) % n_segs
            bm_water.faces.new([ring0[k], ring1[k], ring1[kn], ring0[kn]])


def add_meniscus_water_grid_bm(
    bm_water: bmesh.types.BMesh,
    lay_wt: Any,
    center: Vector,
    size_xy: tuple[float, float],
    z_level: float,
    nx_w: int = 10,
    ny_w: int = 6,
    piece_hash: float = 0.7,
) -> None:
    """
    Subdivided rectangular trough/basin water mesh encoding Chebyshev wall proximity
    `gradT = max(|2*tx - 1|, |2*ty - 1|)` (`0.0` center -> `1.0` stone wall).
    """
    sx, sy = size_xy
    w_grid: list[list[bmesh.types.BMVert]] = []
    for iy in range(ny_w + 1):
        row_v: list[bmesh.types.BMVert] = []
        vy = -sy * 0.5 + sy * (iy / ny_w)
        ty = abs(iy / ny_w * 2.0 - 1.0)
        for ix in range(nx_w + 1):
            vx = -sx * 0.5 + sx * (ix / nx_w)
            tx = abs(ix / nx_w * 2.0 - 1.0)
            edge_prox = max(tx, ty)
            vv = bm_water.verts.new(Vector((center.x + vx, center.y + vy, z_level)))
            vv[lay_wt] = pack_meta(piece_hash, 1, edge_prox, 0.0)
            row_v.append(vv)
        w_grid.append(row_v)
    for iy in range(ny_w):
        for ix in range(nx_w):
            bm_water.faces.new(
                [w_grid[iy][ix], w_grid[iy][ix + 1], w_grid[iy + 1][ix + 1], w_grid[iy + 1][ix]]
            )


def add_notched_lily_pad_bm(
    bm_lily: bmesh.types.BMesh,
    lay_ll: Any,
    pos: Vector,
    radius: float = 0.065,
    yaw: float = 0.4,
    seed: int = 3120,
) -> None:
    """Appends an 11-of-12 sector notched floating lily pad resting slightly proud of water."""
    ph = hash01(seed)
    c_v = bm_lily.verts.new(pos + Vector((0.0, 0.0, 0.003)))
    c_v[lay_ll] = pack_meta(ph, 0, 0.2, 0.0)
    rim_vs: list[bmesh.types.BMVert] = []
    for k in range(12):
        ang = yaw + (k / 11.0) * (math.pi * 1.82)
        rv = bm_lily.verts.new(
            pos + Vector((math.cos(ang) * radius, math.sin(ang) * radius, 0.002))
        )
        rv[lay_ll] = pack_meta(ph, 0, 0.9, 1.0)
        rim_vs.append(rv)
    for k in range(11):
        f_pad = bm_lily.faces.new([c_v, rim_vs[k], rim_vs[k + 1]])
        f_pad.smooth = False


def add_floating_petal_bm(
    bm_petals: bmesh.types.BMesh,
    lay_pl: Any,
    pos: Vector,
    yaw: float = 0.0,
    seed: int = 3090,
) -> None:
    """Appends a dainty cupped floating blossom rosette."""
    add_lathe_bm(
        bm_petals,
        lay_pl,
        [(0.040, 0.0), (0.044, 0.011), (0.008, 0.015)],
        pos,
        Euler((0.0, 0.0, yaw)),
        segs=7,
        wobble=0.002,
        seed=seed,
        smooth_faces=False,
    )


# ==============================================================================
# 6. LLOYD-RELAXED HALF-PLANE-CLIPPED VORONOI COBBLESTONES
# ==============================================================================
def build_voronoi_cobbles_bm(
    bm_cobbles: bmesh.types.BMesh,
    lay_cb: Any,
    rng_inst: random.Random,
    sample_bounds: tuple[float, float, float, float],
    path_polyline: Sequence[tuple[float, float] | Vector] = (),
    path_half_width: float = 1.15,
    courtyard_pred: Callable[[float, float], bool] | None = None,
    is_blocked_fn: Callable[[float, float], bool] | None = None,
    wall_polylines: Sequence[tuple[Sequence[tuple[float, float] | Vector], float]] = (),
    obstacle_circles: Sequence[tuple[float, float, float]] = (),
    n_target_seeds: int = 380,
    max_attempts: int = 6000,
    min_spacing: float = 0.25,
    relax_iters: int = 2,
    mortar_half_gap: float = 0.014,
    bevel_amt: float = 0.016,
    ground_z_fn: Callable[[float, float], float] | None = None,
    seed_base: int = 5000,
) -> list[tuple[float, float, float]]:
    """
    Generates multi-rock 3D Voronoi flagstones/cobblestones:
    1. Rejection-samples seeds inside `sample_bounds` along `path_polyline` / `courtyard_pred`
       while respecting `is_blocked_fn`, `wall_polylines`, and `obstacle_circles`.
    2. Applies `relax_iters` of Lloyd-like repulsive relaxation (rejecting blocked moves).
    3. Clips each 9-gon seed cell against neighbors at `mid - mortar_half_gap` (`2.8 cm` gap).
    4. Extrudes in 3D, bevels top edges `16 mm`, and face-pokes upward faces (`edge_mask = 0.0`).

    Returns the list of `(sx, sy, max_r)` cobble seeds for downstream pebble/grass clearance.
    """
    bx0, bx1, by0, by1 = sample_bounds

    def blocked(px: float, py: float) -> bool:
        if is_blocked_fn is not None and is_blocked_fn(px, py):
            return True
        for w_pts, w_clear in wall_polylines:
            if dist_point_to_polyline_2d(px, py, w_pts) < w_clear:
                return True
        for cx, cy, cr in obstacle_circles:
            if (px - cx) ** 2 + (py - cy) ** 2 < cr * cr:
                return True
        return False

    cobble_seeds: list[tuple[float, float, float]] = []
    for _ in range(max_attempts):
        if len(cobble_seeds) >= n_target_seeds:
            break
        sx = rng_inst.uniform(bx0, bx1)
        sy = rng_inst.uniform(by0, by1)
        if blocked(sx, sy):
            continue

        in_court = courtyard_pred(sx, sy) if courtyard_pred is not None else False
        d_path = dist_point_to_polyline_2d(sx, sy, path_polyline) if path_polyline else 0.0
        if path_polyline or courtyard_pred is not None:
            if not in_court:
                if not path_polyline or d_path > path_half_width:
                    continue
                if (
                    d_path > path_half_width * 0.68
                    and rng_inst.random() > (path_half_width - d_path) / (path_half_width * 0.32)
                ):
                    continue

        if any(
            (sx - ox) ** 2 + (sy - oy) ** 2 < min_spacing * min_spacing
            for ox, oy, _ in cobble_seeds
        ):
            continue
        max_r = (
            rng_inst.uniform(0.19, 0.26)
            if (in_court or d_path < path_half_width * 0.65)
            else rng_inst.uniform(0.13, 0.20)
        )
        cobble_seeds.append((sx, sy, max_r))

    for _ in range(relax_iters):
        updated: list[tuple[float, float, float]] = []
        for i, (sx, sy, mr) in enumerate(cobble_seeds):
            fx, fy = 0.0, 0.0
            for j, (ox, oy, _) in enumerate(cobble_seeds):
                if i == j:
                    continue
                dx, dy = sx - ox, sy - oy
                dsq = dx * dx + dy * dy
                if 1e-5 < dsq < 0.40 * 0.40:
                    d = math.sqrt(dsq)
                    push = (0.40 - d) * 0.16
                    fx += (dx / d) * push
                    fy += (dy / d) * push
            nx_p, ny_p = sx + fx, sy + fy
            updated.append((nx_p, ny_p, mr) if not blocked(nx_p, ny_p) else (sx, sy, mr))
        cobble_seeds = updated

    for i, (sx, sy, max_r) in enumerate(cobble_seeds):
        rot0 = rng_inst.uniform(0.0, math.pi * 2.0)
        poly: list[tuple[float, float]] = [
            (
                sx + math.cos(rot0 + 2.0 * math.pi * k / 9.0) * max_r,
                sy + math.sin(rot0 + 2.0 * math.pi * k / 9.0) * max_r,
            )
            for k in range(9)
        ]
        for j, (ox, oy, _) in enumerate(cobble_seeds):
            if i == j:
                continue
            dx, dy = ox - sx, oy - sy
            dist = math.hypot(dx, dy)
            if dist > max_r * 2.4 or dist < 1e-5:
                continue
            nx, ny = dx / dist, dy / dist
            c_val = nx * ((sx + ox) * 0.5) + ny * ((sy + oy) * 0.5) - mortar_half_gap
            poly = clip_poly_halfplane(poly, nx, ny, c_val)
            if len(poly) < 3:
                break

        if len(poly) < 3 or poly_area_2d(poly) < 0.012 or any(blocked(vx, vy) for vx, vy in poly):
            continue

        z_ground = ground_z_fn(sx, sy) if ground_z_fn is not None else 0.0
        stone_h = rng_inst.uniform(0.046, 0.064)
        prev_v = set(bm_cobbles.verts)
        prev_f = set(bm_cobbles.faces)
        bot_vs = [bm_cobbles.verts.new(Vector((vx, vy, z_ground - 0.02))) for vx, vy in poly]
        top_vs = [bm_cobbles.verts.new(Vector((vx, vy, z_ground + stone_h))) for vx, vy in poly]
        bm_cobbles.faces.new(list(reversed(bot_vs)))
        bm_cobbles.faces.new(top_vs)
        for k in range(len(poly)):
            kn = (k + 1) % len(poly)
            bm_cobbles.faces.new([bot_vs[k], bot_vs[kn], top_vs[kn], top_vs[k]])

        top_v_set = set(top_vs)
        top_edges = [
            e for e in bm_cobbles.edges if e.verts[0] in top_v_set and e.verts[1] in top_v_set
        ]
        if bevel_amt > 0.0:
            bmesh.ops.bevel(
                bm_cobbles,
                geom=top_edges,
                offset=bevel_amt,
                offset_type="OFFSET",
                segments=1,
                profile=0.5,
                affect="EDGES",
            )

        st_sub = pick_rock_subtype(rng_inst)
        ph = hash01(seed_base + i * 19)
        for v in bm_cobbles.verts:
            if v not in prev_v:
                v[lay_cb] = pack_meta(ph, st_sub, 0.12, 1.0)
        up_faces = [
            f
            for f in bm_cobbles.faces
            if f not in prev_f and f.normal.z > 0.92 and len(f.verts) >= 4
        ]
        if up_faces:
            pr = bmesh.ops.poke(bm_cobbles, faces=up_faces)
            for pv in pr["verts"]:
                pv[lay_cb] = pack_meta(ph, st_sub, 0.12, 0.0)
        for f in bm_cobbles.faces:
            if f not in prev_f:
                f.material_index = st_sub
                f.smooth = False

    return cobble_seeds


# ==============================================================================
# 7. RECURSIVE Y-FORKING BARE-TWIG IVY & MULTI-LOBE 3D MOSS CUSHIONS
# ==============================================================================
def is_point_in_aabbs(pt: Vector, aabbs: Sequence[AABB3D]) -> bool:
    """Returns True if 3D point `pt` falls inside any `(x0, x1, y0, y1, z0, z1)` AABB."""
    for x0, x1, y0, y1, z0, z1 in aabbs:
        if x0 <= pt.x <= x1 and y0 <= pt.y <= y1 and z0 <= pt.z <= z1:
            return True
    return False


def add_cordate_leaf_3d_bm(
    bm: bmesh.types.BMesh,
    lay: Any,
    pos: Vector,
    leaf_dir: Vector,
    leaf_nrm: Vector,
    leaf_size: float,
    tip_t: float,
    seed: int = 1,
    mat_idx: int = 0,
) -> None:
    """
    Appends a single solid 10-vertex, 10-triangle 3D sculpted heart-spade (cordate) leaf
    with basal petiole notch, 3D central midrib V-fold, and graceful longitudinal tip droop.
    """
    y_ax = leaf_dir.normalized()
    z_ax = (leaf_nrm - y_ax * leaf_nrm.dot(y_ax)).normalized()
    if z_ax.length < 1e-5:
        z_ax = Vector((0.0, 0.0, 1.0))
    x_ax = y_ax.cross(z_ax).normalized()

    local_coords = [
        (0.00, 0.04, -0.02),
        (-0.26, -0.10, 0.04),
        (0.26, -0.10, 0.04),
        (-0.46, 0.22, 0.07),
        (0.46, 0.22, 0.07),
        (0.00, 0.28, -0.04),
        (-0.33, 0.58, 0.05),
        (0.33, 0.58, 0.05),
        (0.00, 0.62, -0.05),
        (0.00, 0.96, -0.11),
    ]
    tris = [
        (0, 2, 5),
        (2, 4, 5),
        (5, 4, 8),
        (4, 7, 8),
        (8, 7, 9),
        (0, 5, 1),
        (1, 5, 3),
        (5, 8, 3),
        (3, 8, 6),
        (8, 9, 6),
    ]
    ph = hash01(seed)
    vs: list[bmesh.types.BMVert] = []
    for vi, (lx, ly, lz) in enumerate(local_coords):
        world_p = pos + (x_ax * lx + y_ax * ly + z_ax * lz) * leaf_size
        v = bm.verts.new(world_p)
        is_margin = 0.0 if vi in (0, 5, 8) else 1.0
        v[lay] = pack_meta(ph, 0, tip_t, is_margin)
        vs.append(v)

    for a, b, c in tris:
        f = bm.faces.new([vs[a], vs[b], vs[c]])
        f.material_index = mat_idx
        f.smooth = True


def emit_single_3d_leaf(
    ivy_leaves_out: list[IvyLeafRecord],
    rng_inst: random.Random,
    p_base: Vector,
    stem_tang: Vector,
    surf_nrm: Vector,
    side_sign: float,
    leaf_size: float,
    tip_t: float,
    allow_blossom: bool = True,
    leaf_3d_keep_outs: Sequence[AABB3D] = (),
) -> None:
    """
    Steps 1.8-3.2 cm laterally off the `#3f2e22` woody twig on a petiole in alternating
    herringbone phyllotaxis, discarding any leaf whose base or apex enters `leaf_3d_keep_outs`.
    """
    nrm = surf_nrm.normalized()
    tang = stem_tang.normalized()
    side = nrm.cross(tang)
    if side.length < 1e-4:
        side = Vector((1.0, 0.0, 0.0)).cross(nrm)
    side.normalize()

    petiole = leaf_size * rng_inst.uniform(0.18, 0.30)
    p_leaf = p_base + side * (side_sign * petiole) + nrm * rng_inst.uniform(0.008, 0.018)

    yaw_jit = rng_inst.uniform(-0.32, 0.32)
    raw_dir = (
        side * (side_sign * (0.68 + yaw_jit * 0.3))
        + tang * (0.56 - abs(yaw_jit) * 0.2)
        + Vector((0.0, 0.0, -0.20))
        + nrm * rng_inst.uniform(0.06, 0.24)
    ).normalized()

    p_tip = p_leaf + raw_dir * leaf_size
    if leaf_3d_keep_outs and (
        is_point_in_aabbs(p_leaf, leaf_3d_keep_outs)
        or is_point_in_aabbs(p_tip, leaf_3d_keep_outs)
    ):
        return

    raw_nrm = (nrm + Vector((0.0, 0.0, 0.28)) + side * (side_sign * 0.14)).normalized()
    ortho_nrm = (raw_nrm - raw_dir * raw_nrm.dot(raw_dir)).normalized()
    if ortho_nrm.length < 1e-4:
        ortho_nrm = nrm

    ivy_leaves_out.append((p_leaf, raw_dir, ortho_nrm, leaf_size, tip_t, 0))

    if allow_blossom and 0.18 < tip_t < 0.78 and p_leaf.z > 0.55 and rng_inst.random() < 0.065:
        b_pos = p_leaf + ortho_nrm * 0.016 + raw_dir * (leaf_size * 0.35)
        if not leaf_3d_keep_outs or not is_point_in_aabbs(b_pos, leaf_3d_keep_outs):
            b_sz = rng_inst.uniform(0.046, 0.068)
            ivy_leaves_out.append((b_pos, raw_dir, ortho_nrm, b_sz, tip_t, 1))


def sweep_twig_with_discrete_leaves(
    bm_vines: bmesh.types.BMesh,
    lay_vn: Any,
    ivy_leaves_out: list[IvyLeafRecord],
    rng_inst: random.Random,
    pts: Sequence[Vector],
    nrms: Sequence[Vector],
    r_start: float,
    r_end: float,
    seed: int,
    mat_idx: int = 0,
    base_leaf_size: float = 0.115,
    bare_tip_frac: float = 0.26,
    bushy_root_z: float = 0.60,
    leaf_spacing: float = 0.088,
    allow_blossom: bool = True,
    leaf_3d_keep_outs: Sequence[AABB3D] = (),
) -> None:
    """
    Sweeps a thin dark-bark (`#3f2e22`) woody twig and emits discrete 3D cordate leaves:
    bushy at damp foundations (`< bushy_root_z`), shrinking and thinning upward, with the
    final `bare_tip_frac` (`20-35%`) of outer crooked shoot tips left bare.
    """
    if len(pts) < 2:
        return
    add_swept_tube_bm(bm_vines, lay_vn, pts, r_start, r_end, segs=5, mat_idx=mat_idx, seed=seed)
    total_len = sum((pts[k + 1] - pts[k]).length for k in range(len(pts) - 1))
    if total_len < 0.06:
        return

    acc = 0.0
    next_s = rng_inst.uniform(0.02, 0.05)
    alt_side = 1.0 if seed % 2 == 0 else -1.0
    max_leaf_dist = total_len * (1.0 - bare_tip_frac)

    for k in range(len(pts) - 1):
        p0, p1 = pts[k], pts[k + 1]
        n0, n1 = nrms[k], nrms[k + 1]
        seg_v = p1 - p0
        seg_l = seg_v.length
        if seg_l < 1e-4:
            continue
        tang = seg_v / seg_l
        while acc + seg_l >= next_s and next_s <= max_leaf_dist:
            u = (next_s - acc) / seg_l
            pm = p0.lerp(p1, u)
            nm = n0.lerp(n1, u).normalized()
            prog = min(1.0, next_s / max(0.05, max_leaf_dist))

            is_low_root = pm.z < bushy_root_z
            sz = base_leaf_size * (1.18 - 0.58 * prog) * rng_inst.uniform(0.82, 1.18)
            if is_low_root:
                sz *= 1.16

            emit_single_3d_leaf(
                ivy_leaves_out,
                rng_inst,
                pm,
                tang,
                nm,
                alt_side,
                sz,
                prog,
                allow_blossom=allow_blossom,
                leaf_3d_keep_outs=leaf_3d_keep_outs,
            )
            if is_low_root and rng_inst.random() < 0.72:
                emit_single_3d_leaf(
                    ivy_leaves_out,
                    rng_inst,
                    pm + tang * 0.022,
                    tang,
                    nm,
                    -alt_side,
                    sz * rng_inst.uniform(0.78, 0.98),
                    prog * 0.7,
                    allow_blossom=False,
                    leaf_3d_keep_outs=leaf_3d_keep_outs,
                )

            alt_side = -alt_side
            step_mult = 0.72 if is_low_root else (0.95 + 0.85 * prog)
            next_s += leaf_spacing * step_mult * rng_inst.uniform(0.80, 1.22)
        acc += seg_l


def grow_forking_planar_ivy(
    bm_vines: bmesh.types.BMesh,
    lay_vn: Any,
    ivy_leaves_out: list[IvyLeafRecord],
    rng_inst: random.Random,
    start_uv: tuple[float, float],
    origin: Vector,
    u_axis: Vector,
    v_axis: Vector,
    w_normal: Vector,
    u_bounds: tuple[float, float],
    v_bounds: tuple[float, float],
    keep_outs: Sequence[tuple[float, float, float, float]],
    init_angle: float,
    n_steps: int,
    r0: float = 0.016,
    depth: int = 0,
    seed: int = 501,
    mat_idx: int = 0,
    leaf_3d_keep_outs: Sequence[AABB3D] = (),
) -> None:
    """
    Recursive Y-forking crooked woody wall/rafter creeper:
    - Thin `#3f2e22` dark-bark twigs (`16 mm -> 1.8 mm`, `7-11 mm` proud of wall)
    - Bifurcates at `32-60 deg` (`0.55-1.05 rad`) up to `depth <= 3`
    - Deflects tangentially around 2D `(kx0, kx1, kz0, kz1)` window/door keep-outs AND
      filters emitted 3D leaves against `leaf_3d_keep_outs` AABBs.
    """
    u_cur, v_cur = start_uv
    ang = init_angle
    nrm_unit = w_normal.normalized()
    pts: list[Vector] = [origin + u_axis * u_cur + v_axis * v_cur + nrm_unit * 0.008]
    nrms: list[Vector] = [nrm_unit]
    sub_branches: list[tuple[tuple[float, float], float, int]] = []

    for st in range(n_steps):
        step_l = rng_inst.uniform(0.085, 0.130) * (0.92 ** depth)
        ang += rng_inst.uniform(-0.34, 0.34)
        if depth == 0:
            ang += (math.pi * 0.5 - ang) * 0.14

        nu = u_cur + math.cos(ang) * step_l
        nv = v_cur + math.sin(ang) * step_l

        blocked = False
        for kx0, kx1, kz0, kz1 in keep_outs:
            if kx0 <= nu <= kx1 and kz0 <= nv <= kz1:
                blocked = True
                du_edge = min(abs(nu - kx0), abs(nu - kx1))
                dv_edge = min(abs(nv - kz0), abs(nv - kz1))
                if du_edge < dv_edge:
                    nu = kx0 - 0.03 if abs(nu - kx0) < abs(nu - kx1) else kx1 + 0.03
                    ang = math.pi * 0.5 if math.sin(ang) >= 0.0 else -math.pi * 0.5
                else:
                    nv = kz0 - 0.03 if abs(nv - kz0) < abs(nv - kz1) else kz1 + 0.03
                    ang = 0.0 if math.cos(ang) >= 0.0 else math.pi
                break

        if not (u_bounds[0] <= nu <= u_bounds[1] and v_bounds[0] <= nv <= v_bounds[1]):
            break

        u_cur, v_cur = nu, nv
        proud = 0.007 + 0.004 * math.sin(st * 1.9 + seed)
        pts.append(origin + u_axis * u_cur + v_axis * v_cur + nrm_unit * proud)
        nrms.append(nrm_unit)

        if (
            depth < 3
            and 2 <= st < n_steps - 2
            and (st % 3 == 2 or (blocked and rng_inst.random() < 0.60))
        ):
            fork_sign = 1.0 if (st + seed + depth) % 2 == 0 else -1.0
            fork_ang = ang + fork_sign * rng_inst.uniform(0.55, 1.05)
            sub_steps = max(4, int(n_steps * rng_inst.uniform(0.48, 0.72)) - st // 2)
            sub_branches.append(((u_cur, v_cur), fork_ang, sub_steps))

    r1 = max(0.0018, r0 * 0.34)
    bare_f = 0.16 if depth == 0 else (0.28 if depth == 1 else 0.38)
    leaf_sz = 0.125 if depth == 0 else (0.096 if depth == 1 else 0.070)
    sweep_twig_with_discrete_leaves(
        bm_vines,
        lay_vn,
        ivy_leaves_out,
        rng_inst,
        pts,
        nrms,
        r0,
        r1,
        seed=seed,
        mat_idx=mat_idx,
        base_leaf_size=leaf_sz,
        bare_tip_frac=bare_f,
        bushy_root_z=0.60,
        leaf_spacing=0.085 if depth <= 1 else 0.115,
        allow_blossom=(depth <= 2),
        leaf_3d_keep_outs=leaf_3d_keep_outs,
    )

    for bi_sub, (suv, sang, ssteps) in enumerate(sub_branches):
        grow_forking_planar_ivy(
            bm_vines,
            lay_vn,
            ivy_leaves_out,
            rng_inst,
            suv,
            origin,
            u_axis,
            v_axis,
            nrm_unit,
            u_bounds,
            v_bounds,
            keep_outs,
            sang,
            ssteps,
            r0=r0 * 0.62,
            depth=depth + 1,
            seed=seed * 17 + bi_sub + 3,
            mat_idx=mat_idx,
            leaf_3d_keep_outs=leaf_3d_keep_outs,
        )


def add_wispy_hanging_tendril_bm(
    bm_vines: bmesh.types.BMesh,
    lay_vn: Any,
    ivy_leaves_out: list[IvyLeafRecord],
    rng_inst: random.Random,
    top_pos: Vector,
    drop_len: float,
    outward_nrm: Vector,
    seed: int = 320,
    mat_idx: int = 0,
    allow_blossom: bool = False,
    leaf_3d_keep_outs: Sequence[AABB3D] = (),
) -> None:
    """Appends a delicate swaying single-thread hanging pergola/eaves tendril."""
    n_seg_d = max(5, int(drop_len / 0.07))
    d_pts: list[Vector] = []
    d_nrms: list[Vector] = []
    unit_n = outward_nrm.normalized()
    for kd in range(n_seg_d + 1):
        ut = kd / n_seg_d
        sway_x = math.sin(ut * 4.2 + seed * 1.9) * 0.022 * ut
        sway_y = math.cos(ut * 3.7 + seed * 1.3) * 0.022 * ut
        d_pts.append(top_pos + Vector((sway_x, sway_y, -drop_len * ut)))
        d_nrms.append(unit_n)
    sweep_twig_with_discrete_leaves(
        bm_vines,
        lay_vn,
        ivy_leaves_out,
        rng_inst,
        d_pts,
        d_nrms,
        0.0045,
        0.0016,
        seed=seed,
        mat_idx=mat_idx,
        base_leaf_size=0.082,
        bare_tip_frac=0.18,
        bushy_root_z=-1.0,
        leaf_spacing=0.078,
        allow_blossom=allow_blossom,
        leaf_3d_keep_outs=leaf_3d_keep_outs,
    )


def add_moss_cushion_cluster_bm(
    bm_moss: bmesh.types.BMesh,
    lay_ms: Any,
    rng_inst: random.Random,
    center: Vector,
    surf_normal: Vector,
    radius: float = 0.12,
    n_lobes: int = 3,
    seed: int = 9100,
) -> None:
    """
    Builds a plump multi-lobe 3D bryophyte moss cushion oriented to `surf_normal`:
    - Always reads `ico_ret["verts"]` directly from `bmesh.ops.create_icosphere`
    - Flattens underside with subtle substrate embed and encodes
      `_tg_detail = (pieceHash, matIdx, domeT, 1.0 - domeT)` for grazing chartreuse rim velvet.
    """
    nrm = surf_normal.normalized()
    up_ref = Vector((0.0, 0.0, 1.0)) if abs(nrm.z) < 0.92 else Vector((1.0, 0.0, 0.0))
    t1 = up_ref.cross(nrm).normalized()
    t2 = nrm.cross(t1).normalized()

    for li in range(n_lobes):
        ang = li * 2.39996 + rng_inst.uniform(-0.4, 0.4)
        off_r = 0.0 if li == 0 else radius * rng_inst.uniform(0.38, 0.78)
        l_rad = radius * (1.0 if li == 0 else rng_inst.uniform(0.55, 0.85))
        l_pos = center + t1 * (math.cos(ang) * off_r) + t2 * (math.sin(ang) * off_r) - nrm * 0.004

        ico_ret = bmesh.ops.create_icosphere(bm_moss, subdivisions=2, radius=1.0)
        new_vs = ico_ret["verts"]
        new_fs = list({f for v in new_vs for f in v.link_faces})
        ph = hash01(seed * 13 + li)
        mat_i = 0 if rng_inst.random() < 0.62 else 1

        for v in new_vs:
            local = v.co.copy()
            h_val = max(-0.12, local.z)
            dome_t = max(0.02, min(0.98, (h_val + 0.12) / 1.12))
            w_vec = noise.noise_vector(local * 2.3 + Vector((seed * 1.7, li * 3.1, 0.0))) * 0.18
            sx_m = (local.x + w_vec.x) * l_rad
            sy_m = (local.y + w_vec.y) * l_rad * rng_inst.uniform(0.82, 1.15)
            sz_m = (h_val + abs(w_vec.z) * 0.24) * l_rad * 0.36
            v.co = l_pos + t1 * sx_m + t2 * sy_m + nrm * sz_m
            v[lay_ms] = pack_meta(ph, mat_i, dome_t, 1.0 - dome_t)

        for f in new_fs:
            f.material_index = mat_i
            f.smooth = True


# ==============================================================================
# 8. THREE.JS Y-UP COORDINATE MAPPING & GLB + ANCHORS EXPORT
# ==============================================================================
def to_three_coords(
    x_or_vec: float | Vector, y: float | None = None, z: float | None = None
) -> list[float]:
    """
    Maps Blender Z-up `(bx, by, bz)` to glTF / Three.js Y-up `[bx, bz, -by]`.
    Accepts either `to_three_coords(vec)` or `to_three_coords(bx, by, bz)`.
    """
    if isinstance(x_or_vec, Vector):
        bx, by, bz = x_or_vec.x, x_or_vec.y, x_or_vec.z
    else:
        bx = float(x_or_vec)
        by = float(y if y is not None else 0.0)
        bz = float(z if z is not None else 0.0)
    return [round(bx, 3), round(bz, 3), round(-by, 3)]


def pack_ivy_leaves_for_three(ivy_leaves: Sequence[IvyLeafRecord]) -> list[list[float | int]]:
    """Serializes discrete 3D ivy leaf & blossom records into Y-up 12-tuples for `scene_anchors.json`."""
    return [
        [
            round(lp.x, 3),
            round(lp.z, 3),
            round(-lp.y, 3),
            round(ld.x, 3),
            round(ld.z, 3),
            round(-ld.y, 3),
            round(ln.x, 3),
            round(ln.z, 3),
            round(-ln.y, 3),
            round(lsz, 3),
            round(ltip, 3),
            lkind,
        ]
        for (lp, ld, ln, lsz, ltip, lkind) in ivy_leaves
    ]


def export_glb_and_anchors(
    glb_path: str,
    anchors_path: str,
    anchors_dict: dict[str, Any],
    export_collection: bpy.types.Collection | None = None,
    hide_collections: Sequence[bpy.types.Collection] = (),
    blend_save_path: str | None = None,
) -> dict[str, int]:
    """
    Saves optional `.blend`, exports `scene.glb` with `_tg_detail` custom attributes and
    `export_vertex_color="NONE"`, and writes compact Y-up `scene_anchors.json`.
    """
    os.makedirs(os.path.dirname(os.path.abspath(glb_path)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(anchors_path)), exist_ok=True)
    if blend_save_path is not None:
        os.makedirs(os.path.dirname(os.path.abspath(blend_save_path)), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=blend_save_path)

    prev_vis: list[tuple[bpy.types.Collection, bool, bool]] = []
    for hcol in hide_collections:
        prev_vis.append((hcol, hcol.hide_viewport, hcol.hide_render))
        hcol.hide_viewport = True
        hcol.hide_render = True

    exported_count = 0
    if export_collection is not None:
        allowed_names = {ob.name for ob in export_collection.objects}
        for ob in bpy.data.objects:
            sel = ob.name in allowed_names
            ob.select_set(sel)
            if sel:
                exported_count += 1
    else:
        for ob in bpy.data.objects:
            sel = ob.type == "MESH"
            ob.select_set(sel)
            if sel:
                exported_count += 1

    gltf_props = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    export_kwargs: dict[str, Any] = {
        "filepath": glb_path,
        "export_format": "GLB",
        "export_apply": True,
        "export_yup": True,
        "export_attributes": True,
    }
    if "use_selection" in gltf_props:
        export_kwargs["use_selection"] = True
    if "export_vertex_color" in gltf_props:
        export_kwargs["export_vertex_color"] = "NONE"

    bpy.ops.export_scene.gltf(**export_kwargs)

    for hcol, hv, hr in prev_vis:
        hcol.hide_viewport = hv
        hcol.hide_render = hr

    with open(anchors_path, "w", encoding="utf-8") as fh:
        json.dump(anchors_dict, fh, separators=(",", ":"))

    ivy_count = len(anchors_dict["ivyLeaves"]) if "ivyLeaves" in anchors_dict else 0
    return {"exported_objects": exported_count, "ivy_leaves": ivy_count}
