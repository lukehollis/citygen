"""
Reusable Blender 4.x / 5.0 BMesh Procedural Architecture Kit for Tiny Glade Environments.
Provides _tg_detail vertex-attribute packing, poked bevel boxes, radial arch voussoirs,
single-tangent clipped spandrels, flared conical roof wedges, Voronoi cobbles, and 3D ivy stems.
Strictly zero try/except blocks.
"""

import math
import random
import bmesh
from mathutils import Euler, Vector, noise


def new_detail_bm():
    bm = bmesh.new()
    lay = bm.verts.layers.float_vector.new("_tg_detail")
    return bm, lay


def hash01(seed: int) -> float:
    x = ((seed * 1664525 + 1013904223) & 0xFFFFFFFF) / 4294967296.0
    return max(0.001, min(0.999, x))


def pack_meta(piece_hash: float, sub_type: int, grad_t: float, edge_mask: float) -> Vector:
    gt = max(0.002, min(0.996, grad_t))
    return Vector((piece_hash % 1.0, float(sub_type) + gt, edge_mask))


def clip_poly_halfplane(
    poly: list[tuple[float, float]], nx: float, ny: float, c: float
) -> list[tuple[float, float]]:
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
    if len(poly) < 3:
        return 0.0
    acc = 0.0
    for i in range(len(poly)):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % len(poly)]
        acc += x0 * y1 - x1 * y0
    return abs(acc) * 0.5


def add_detailed_box_bm(
    bm: bmesh.types.BMesh,
    lay,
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
        bmesh.ops.rotate(bm, cent=Vector((0, 0, 0)), matrix=rot_euler.to_matrix(), verts=new_verts)
    bmesh.ops.translate(bm, vec=center, verts=new_verts)


def add_conical_tegula_wedge_bm(
    bm: bmesh.types.BMesh,
    lay,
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
    cx, cy = cone_center_xy.x, cone_center_xy.y
    dr = r_bot - r_top
    dz = z_top - z_bot
    slant = max(0.05, math.hypot(dr, dz))
    nr_fac, nz_fac = dz / slant, dr / slant
    th_mid = (th0 + th1) * 0.5

    prev_v = set(bm.verts)
    prev_f = set(bm.faces)
    bot_in, bot_out, top_in, top_out = [], [], [], []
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
        bmesh.ops.bevel(bm, geom=bev_edges, offset=cb, offset_type="OFFSET", segments=1, profile=0.5, affect="EDGES")

    ph = hash01(seed)
    for v in bm.verts:
        if v not in prev_v:
            v[lay] = pack_meta(ph, sub_type, grad_t, 1.0)
    sky_faces = [f for f in bm.faces if f not in prev_f and f.normal.z > 0.25 and f.calc_area() > 0.0025]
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


def to_three_coords(v: Vector) -> list[float]:
    """Maps Blender Z-up (x, y, z) to glTF/Three.js Y-up (x, z, -y) for positions and unit normals."""
    return [round(v.x, 3), round(v.z, 3), round(-v.y, 3)]
