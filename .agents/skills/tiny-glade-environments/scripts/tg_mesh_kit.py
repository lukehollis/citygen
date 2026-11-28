"""
Reusable Blender 4.x / 5.0 BMesh Procedural Architecture, Climbing Ivy & Moss Kit
for Tiny Glade Environments.

Provides:
- _tg_detail vertex-attribute packing & face-poked beveled boxes
- Gap-free curved conical frustum roof wedges
- Cylindrical tower / gable roof window-clearance angular occlusion gates
- Recursive space-colonization / Y-forking crooked woody ivy twigs, discrete 3D
  10-vertex cordate leaf anchors/meshes, and 5-petal blossom anchors
- Squashed-icosphere multi-lobe 3D bryophyte moss cushions

Strictly zero try/except blocks.
"""

import math
import random
import bmesh
from mathutils import Euler, Matrix, Vector, noise


# Type alias for exported discrete 3D leaf / blossom records:
# (pos_bl, leaf_dir_bl, leaf_nrm_bl, leaf_size, age_tip_0_1, is_blossom_0_or_1)
IvyLeafRecord = tuple[Vector, Vector, Vector, float, float, int]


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


# ==============================================================================
# MANDATORY CYLINDRICAL TOWER / GABLE ROOF WINDOW-CLEARANCE GATES
# ==============================================================================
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
    Verifies that a cylindrical tower window (including jambs, sill, lintel, and shutters)
    at angle theta_rad maintains >= clearance (default 35cm) from an abutting roof + overhang.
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
    Returns the unwrapped occluded angular interval (theta_min_rad, theta_max_rad) where a
    cylindrical tower intersects an abutting roof + overhang + clearance margin, or None if clear.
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

    # Find start of blocked arc following a clear sample so wrap-around across 0 rad unwraps cleanly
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


# ==============================================================================
# TRUE TINY GLADE FORKING WOODY IVY & DISCRETE 3D CORDATE LEAVES
# ==============================================================================
def add_swept_tube_bm(
    bm: bmesh.types.BMesh,
    lay,
    pts: list[Vector],
    r_start: float,
    r_end: float,
    segs: int = 5,
    mat_idx: int = 0,
    seed: int = 1,
) -> None:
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


def add_cordate_leaf_3d_bm(
    bm: bmesh.types.BMesh,
    lay,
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
        (0.00, 0.04, -0.02),   # 0: basal petiole cleft
        (-0.26, -0.10, 0.04),  # 1: left basal cordate lobe
        (0.26, -0.10, 0.04),   # 2: right basal cordate lobe
        (-0.46, 0.22, 0.07),   # 3: left widest lower-mid cheek
        (0.46, 0.22, 0.07),    # 4: right widest lower-mid cheek
        (0.00, 0.28, -0.04),   # 5: lower-mid depressed midrib V-fold
        (-0.33, 0.58, 0.05),   # 6: left upper-mid shoulder
        (0.33, 0.58, 0.05),    # 7: right upper-mid shoulder
        (0.00, 0.62, -0.05),   # 8: upper-mid midrib spine
        (0.00, 0.96, -0.11),   # 9: pointed cordate apex
    ]
    tris = [
        (0, 2, 5), (2, 4, 5), (5, 4, 8), (4, 7, 8), (8, 7, 9),
        (0, 5, 1), (1, 5, 3), (5, 8, 3), (3, 8, 6), (8, 9, 6),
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
) -> None:
    """
    Steps 1.8-3.2cm laterally off the woody twig on a petiole in alternating herringbone
    phyllotaxis so the central dark-bark stem stays exposed, optionally adding a 3D blossom.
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

    raw_nrm = (nrm + Vector((0.0, 0.0, 0.28)) + side * (side_sign * 0.14)).normalized()
    ortho_nrm = (raw_nrm - raw_dir * raw_nrm.dot(raw_dir)).normalized()
    if ortho_nrm.length < 1e-4:
        ortho_nrm = nrm

    ivy_leaves_out.append((p_leaf, raw_dir, ortho_nrm, leaf_size, tip_t, 0))

    if allow_blossom and 0.18 < tip_t < 0.78 and p_leaf.z > 0.55 and rng_inst.random() < 0.065:
        b_pos = p_leaf + ortho_nrm * 0.016 + raw_dir * (leaf_size * 0.35)
        b_sz = rng_inst.uniform(0.046, 0.068)
        ivy_leaves_out.append((b_pos, raw_dir, ortho_nrm, b_sz, tip_t, 1))


def sweep_twig_with_discrete_leaves(
    bm_vines: bmesh.types.BMesh,
    lay_vn,
    ivy_leaves_out: list[IvyLeafRecord],
    rng_inst: random.Random,
    pts: list[Vector],
    nrms: list[Vector],
    r_start: float,
    r_end: float,
    seed: int,
    mat_idx: int = 0,
    base_leaf_size: float = 0.115,
    bare_tip_frac: float = 0.26,
    bushy_root_z: float = 0.60,
    leaf_spacing: float = 0.088,
    allow_blossom: bool = True,
) -> None:
    """
    Sweeps a thin dark-bark woody twig and emits discrete 3D cordate leaves in alternating
    herringbone order: bushy at damp foundations (< bushy_root_z), shrinking (14cm -> 5cm)
    and thinning upward, with bare crooked shoot tips (final bare_tip_frac).
    """
    if len(pts) < 2:
        return
    add_swept_tube_bm(bm_vines, lay_vn, pts, r_start, r_end, segs=5, mat_idx=mat_idx, seed=seed)
    total_len = sum((pts[k + 1] - pts[k]).length for k in range(len(pts) - 1))
    if total_len < 0.06:
        return

    acc = 0.0
    next_s = rng_inst.uniform(0.02, 0.05)
    alt_side = 1.0 if (seed % 2 == 0) else -1.0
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
                ivy_leaves_out, rng_inst, pm, tang, nm, alt_side, sz, prog, allow_blossom=allow_blossom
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
                )

            alt_side = -alt_side
            step_mult = 0.72 if is_low_root else (0.95 + 0.85 * prog)
            next_s += leaf_spacing * step_mult * rng_inst.uniform(0.80, 1.22)
        acc += seg_l


def grow_forking_planar_ivy(
    bm_vines: bmesh.types.BMesh,
    lay_vn,
    ivy_leaves_out: list[IvyLeafRecord],
    rng_inst: random.Random,
    start_uv: tuple[float, float],
    origin: Vector,
    u_axis: Vector,
    v_axis: Vector,
    w_normal: Vector,
    u_bounds: tuple[float, float],
    v_bounds: tuple[float, float],
    keep_outs: list[tuple[float, float, float, float]],
    init_angle: float,
    n_steps: int,
    r0: float = 0.016,
    depth: int = 0,
    seed: int = 501,
    mat_idx: int = 0,
) -> None:
    """
    Recursive space-colonization / Y-forking crooked woody wall creeper:
    - Thin dark-bark twigs (r = 16mm -> 2mm, 7-11mm proud of wall)
    - Bifurcates at 32-60 deg (0.55-1.05 rad)
    - Deflects tangentially around window/door keep-out boxes (kx0, kx1, kz0, kz1)
    - Leaves 60-75% of upper woody twigs exposed and final 20-35% of outer shoot tips bare.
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

        if depth < 3 and 2 <= st < n_steps - 2 and (st % 3 == 2 or (blocked and rng_inst.random() < 0.60)):
            fork_sign = 1.0 if ((st + seed + depth) % 2 == 0) else -1.0
            fork_ang = ang + fork_sign * rng_inst.uniform(0.55, 1.05)
            sub_steps = max(4, int(n_steps * rng_inst.uniform(0.48, 0.72)) - st // 2)
            sub_branches.append(((u_cur, v_cur), fork_ang, sub_steps))

    r1 = max(0.0018, r0 * 0.34)
    bare_f = 0.16 if depth == 0 else (0.26 if depth == 1 else 0.35)
    leaf_sz = 0.125 if depth == 0 else (0.096 if depth == 1 else 0.068)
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
        )


# ==============================================================================
# PROCEDURAL 3D BRYOPHYTE MOSS CUSHIONS (SQUASHED MULTI-LOBE ICOSPHERES)
# ==============================================================================
def add_moss_cushion_cluster_bm(
    bm_moss: bmesh.types.BMesh,
    lay_ms,
    rng_inst: random.Random,
    center: Vector,
    surf_normal: Vector,
    radius: float = 0.12,
    n_lobes: int = 3,
    seed: int = 9100,
) -> None:
    """
    Builds a plump multi-lobe 3D bryophyte moss cushion oriented to surf_normal:
    - 2-subdivision squashed icospheres with flattened undersides & 6mm substrate embed
    - Encodes _tg_detail = (pieceHash, matIdx, domeT, 1.0 - domeT) for chartreuse-gold
      grazing velvet rim shading (pow(1 - |N.V|, 1.75)) and basal crevice tuck.
    """
    nrm = surf_normal.normalized()
    up_ref = Vector((0.0, 0.0, 1.0)) if abs(nrm.z) < 0.92 else Vector((1.0, 0.0, 0.0))
    t1 = up_ref.cross(nrm).normalized()
    t2 = nrm.cross(t1).normalized()

    for li in range(n_lobes):
        ang = li * 2.39996 + rng_inst.uniform(-0.4, 0.4)
        off_r = 0.0 if li == 0 else radius * rng_inst.uniform(0.38, 0.78)
        l_rad = radius * (1.0 if li == 0 else rng_inst.uniform(0.55, 0.85))
        l_pos = center + t1 * (math.cos(ang) * off_r) + t2 * (math.sin(ang) * off_r) - nrm * 0.006

        # Always read ico_ret["verts"] directly (create_icosphere can reallocate BMVert Python wrappers!)
        ico_ret = bmesh.ops.create_icosphere(bm_moss, subdivisions=2, radius=1.0)
        new_vs = ico_ret["verts"]
        new_v_set = set(new_vs)
        ph = hash01(seed * 13 + li)
        mat_i = 0 if rng_inst.random() < 0.62 else 1

        for v in new_vs:
            local = v.co.copy()
            h_val = max(-0.18, local.z)
            dome_t = max(0.02, min(0.98, (h_val + 0.18) / 1.18))
            w_vec = noise.noise_vector(local * 2.3 + Vector((seed * 1.7, li * 3.1, 0.0))) * 0.18
            sx_m = (local.x + w_vec.x) * l_rad
            sy_m = (local.y + w_vec.y) * l_rad * rng_inst.uniform(0.82, 1.15)
            sz_m = (h_val + abs(w_vec.z) * 0.25) * l_rad * 0.36
            v.co = l_pos + t1 * sx_m + t2 * sy_m + nrm * sz_m
            v[lay_ms] = pack_meta(ph, mat_i, dome_t, 1.0 - dome_t)

        for f in bm_moss.faces:
            if all(fv in new_v_set for fv in f.verts):
                f.material_index = mat_i
                f.smooth = True


def to_three_coords(v: Vector) -> list[float]:
    """Maps Blender Z-up (x, y, z) to glTF/Three.js Y-up (x, z, -y) for positions and unit normals."""
    return [round(v.x, 3), round(v.z, 3), round(-v.y, 3)]


def pack_ivy_leaves_for_three(ivy_leaves: list[IvyLeafRecord]) -> list[list[float | int]]:
    """Serializes discrete 3D ivy leaf & blossom records into compact Y-up arrays for scene_anchors.json."""
    return [
        [
            round(lp.x, 3), round(lp.z, 3), round(-lp.y, 3),
            round(ld.x, 3), round(ld.z, 3), round(-ld.y, 3),
            round(ln.x, 3), round(ln.z, 3), round(-ln.y, 3),
            round(lsz, 3), round(ltip, 3), lkind,
        ]
        for (lp, ld, ln, lsz, ltip, lkind) in ivy_leaves
    ]
