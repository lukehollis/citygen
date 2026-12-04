"""Procedural Blender 5.0 Tiny Glade Roman Hero Street, Market, Harbor & Civic Props Forge.

Procedurally builds 18 ultra-detailed multi-material `.glb` Roman hero props & watercraft
directly into `public/worlds/cities/props/` with chiseled bevel wear, smooth lathed amphorae &
dolia, curved clinker-planked hulls, draped linen market stalls with scales & produce baskets,
spoked iron-rimmed carts, polyspastos harbor cranes, travertine street lacus fountains,
compitum crossroads shrines with glowing altar embers, and 3D bryophyte moss collars.

Strictly zero try/except blocks (fail-fast validation only).
"""

from __future__ import annotations

import math
import pathlib
import random
import sys
from typing import Sequence

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

HERE = pathlib.Path("/Users/lrh/Projects/citygen/blender/mused_cities")
OUT_DIR = pathlib.Path("/Users/lrh/Projects/citygen/public/worlds/cities/props")
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import roman_flora_and_nature_forge as nf


def extend_palette() -> dict[str, bpy.types.Material]:
    """Extends the base Tiny Glade nature palette with Roman architectural, timber, ceramic, metal & textile mats."""
    pal = nf.build_palette()
    extra = {
        # Aged Oak, Pine, Wicker & Hemp
        "timber_oak": nf.make_pbr_mat("timber_oak", "#6e4e34", 0.90),
        "timber_dark": nf.make_pbr_mat("timber_dark", "#4c3523", 0.92),
        "timber_pine": nf.make_pbr_mat("timber_pine", "#8e6945", 0.89),
        "timber_plank": nf.make_pbr_mat("timber_plank", "#9f7a52", 0.88),
        "wicker_gold": nf.make_pbr_mat("wicker_gold", "#c09b5c", 0.92),
        "hemp_rope": nf.make_pbr_mat("hemp_rope", "#b89f72", 0.94),
        # Ceramics, Kiln Terracotta & Limewash
        "clay_amphora": nf.make_pbr_mat("clay_amphora", "#c7744c", 0.87),
        "clay_warm": nf.make_pbr_mat("clay_warm", "#d4895e", 0.87),
        "clay_terra": nf.make_pbr_mat("clay_terra", "#b55238", 0.86),
        "clay_pale": nf.make_pbr_mat("clay_pale", "#d8ab82", 0.88),
        "plaster_cream": nf.make_pbr_mat("plaster_cream", "#ede0c8", 0.92),
        "plaster_ochre": nf.make_pbr_mat("plaster_ochre", "#e0c294", 0.92),
        "marble_ivory": nf.make_pbr_mat("marble_ivory", "#efe7d6", 0.82),
        # Textiles (sun-bleached plant-dyed linen & Tyrian/madder trim)
        "linen_cream": nf.make_pbr_mat("linen_cream", "#ebe0c7", 0.93),
        "linen_warm": nf.make_pbr_mat("linen_warm", "#dcc8a2", 0.93),
        "linen_madder": nf.make_pbr_mat("linen_madder", "#b0483a", 0.91),
        "linen_ochre": nf.make_pbr_mat("linen_ochre", "#cf9944", 0.91),
        "linen_indigo": nf.make_pbr_mat("linen_indigo", "#4c627a", 0.91),
        "burlap_tan": nf.make_pbr_mat("burlap_tan", "#b99d73", 0.95),
        # Metals & Produce
        "iron_forged": nf.make_pbr_mat("iron_forged", "#3c3b40", 0.62, metal=0.72),
        "bronze_aged": nf.make_pbr_mat("bronze_aged", "#8b6d3c", 0.56, metal=0.75),
        "bronze_patina": nf.make_pbr_mat("bronze_patina", "#5c7a64", 0.68, metal=0.45),
        "bread_crust": nf.make_pbr_mat("bread_crust", "#c58742", 0.91),
        "fig_purple": nf.make_pbr_mat("fig_purple", "#5b324e", 0.86),
        "pomegranate": nf.make_pbr_mat("pomegranate", "#b83a34", 0.85),
        "olive_fruit": nf.make_pbr_mat("olive_fruit", "#596e32", 0.84),
        # Special shader channels
        "water_basin": nf.make_pbr_mat("water_basin", "#3d858c", 0.25),
        "lamp_ember": nf.make_pbr_mat("lamp_ember", "#ff9b3d", 0.40),
    }
    pal.update(extra)
    return pal


def bm_add_box(
    bm: bmesh.types.BMesh,
    center: Vector,
    size: tuple[float, float, float],
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel: float = 0.014,
    smooth: bool = False,
) -> None:
    """Adds a clean chamfered box oriented by Euler angles (XYZ)."""
    ret = bmesh.ops.create_cube(bm, size=1.0)
    vs = ret["verts"]
    fs = list({f for v in vs for f in v.link_faces})
    es = list({e for f in fs for e in f.edges})
    sx, sy, sz = size
    for v in vs:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    b_amt = min(bevel, min(sx, sy, sz) * 0.26)
    if b_amt > 0.0018:
        bev = bmesh.ops.bevel(bm, geom=es, offset=b_amt, segments=1, profile=0.5, affect="EDGES", clamp_overlap=True)
        all_vs = [v for v in (set(vs) | set(bev["verts"])) if v.is_valid]
        all_fs = list({f for v in all_vs for f in v.link_faces if f.is_valid})
    else:
        all_vs = vs
        all_fs = fs
    rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
    for v in all_vs:
        v.co = center + (rot_m @ v.co)
    for f in all_fs:
        f.material_index = mat_idx
        f.smooth = smooth


def bm_add_lathe(
    bm: bmesh.types.BMesh,
    center: Vector,
    profile: Sequence[tuple[float, float]],
    segs: int,
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    smooth: bool = True,
    cap_bottom: bool = True,
    cap_top: bool = True,
) -> None:
    """Revolves a `(radius, z)` profile around local Z, then rotates & translates to `center`."""
    rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
    rings: list[list[bmesh.types.BMVert]] = []
    for r, z in profile:
        ring: list[bmesh.types.BMVert] = []
        for i in range(segs):
            ang = (i / segs) * math.tau
            local = Vector((math.cos(ang) * r, math.sin(ang) * r, z))
            ring.append(bm.verts.new(center + (rot_m @ local)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        ra, rb = rings[k], rings[k + 1]
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
            f.material_index = mat_idx
            f.smooth = smooth
    if cap_bottom and profile[0][0] > 1e-4:
        c_b = bm.verts.new(center + (rot_m @ Vector((0.0, 0.0, profile[0][1]))))
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((rings[0][j], rings[0][i], c_b))
            f.material_index = mat_idx
            f.smooth = False
    if cap_top and profile[-1][0] > 1e-4:
        c_t = bm.verts.new(center + (rot_m @ Vector((0.0, 0.0, profile[-1][1]))))
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((rings[-1][i], rings[-1][j], c_t))
            f.material_index = mat_idx
            f.smooth = False


def bm_add_amphora(
    bm: bmesh.types.BMesh,
    base: Vector,
    mat_body: int,
    mat_stopper: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    style: str = "dressel20",
    scale: float = 1.0,
) -> None:
    """Builds a true lathed Roman Dressel-20 (globular oil) or Dressel-2/4 (slender wine) amphora with twin curved handles."""
    if style == "dressel20":
        prof = [
            (0.03, 0.00), (0.09, 0.08), (0.21, 0.22), (0.27, 0.39),
            (0.25, 0.56), (0.16, 0.67), (0.085, 0.72), (0.082, 0.80),
            (0.112, 0.83), (0.095, 0.85), (0.068, 0.83),
        ]
        h_z0, h_z1, h_r0, h_r1, h_out = 0.58, 0.78, 0.20, 0.088, 0.21
    else:
        prof = [
            (0.02, 0.00), (0.055, 0.14), (0.135, 0.34), (0.165, 0.56),
            (0.155, 0.70), (0.068, 0.78), (0.062, 0.94),
            (0.088, 0.97), (0.072, 0.99), (0.052, 0.96),
        ]
        h_z0, h_z1, h_r0, h_r1, h_out = 0.68, 0.92, 0.14, 0.066, 0.155
    scaled = [(r * scale, z * scale) for r, z in prof]
    bm_add_lathe(bm, base, scaled, 10, mat_body, rot=rot, smooth=True)
    # Clay/resin stopper plug
    stop_z = scaled[-1][1]
    bm_add_lathe(bm, base, [(0.055 * scale, stop_z - 0.01 * scale), (0.062 * scale, stop_z + 0.032 * scale), (0.042 * scale, stop_z + 0.048 * scale)], 8, mat_stopper, rot=rot, smooth=True)
    # Twin curved amphora ear-handles
    rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
    for side in (-1.0, 1.0):
        pts = [
            base + (rot_m @ Vector((side * h_r0 * scale, 0.0, h_z0 * scale))),
            base + (rot_m @ Vector((side * h_out * scale, 0.0, (h_z0 + (h_z1 - h_z0) * 0.45) * scale))),
            base + (rot_m @ Vector((side * h_out * 0.96 * scale, 0.0, (h_z1 + 0.02) * scale))),
            base + (rot_m @ Vector((side * h_r1 * scale, 0.0, h_z1 * scale))),
        ]
        nf.bm_add_tube(bm, pts, [0.022 * scale, 0.020 * scale, 0.019 * scale, 0.020 * scale], 5, mat_body, cap_top=False)


def bm_add_barrel(
    bm: bmesh.types.BMesh,
    center: Vector,
    radius: float,
    height: float,
    mat_wood: int,
    mat_iron: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    """Builds a curved-stave bilge Roman oak wine barrel (cupa) with 4 iron hoops & chime recess."""
    hh = height * 0.5
    prof = [
        (radius * 0.80, -hh),
        (radius * 0.86, -hh + 0.03),
        (radius * 0.96, -hh * 0.45),
        (radius * 1.00, 0.0),
        (radius * 0.96, hh * 0.45),
        (radius * 0.86, hh - 0.03),
        (radius * 0.80, hh),
    ]
    bm_add_lathe(bm, center, prof, 12, mat_wood, rot=rot, smooth=True)
    for hz_frac, hr_frac in ((-0.76, 0.885), (-0.36, 0.985), (0.36, 0.985), (0.76, 0.885)):
        z0 = hz_frac * hh - 0.024
        z1 = hz_frac * hh + 0.024
        r0 = radius * hr_frac + 0.012
        bm_add_lathe(bm, center, [(r0 - 0.008, z0), (r0, z0), (r0, z1), (r0 - 0.008, z1)], 12, mat_iron, rot=rot, smooth=False, cap_bottom=False, cap_top=False)


def bm_add_sack(
    bm: bmesh.types.BMesh,
    center: Vector,
    rx: float,
    ry: float,
    rz: float,
    mat_cloth: int,
    mat_cord: int,
    rng: random.Random,
    upright: bool = True,
    yaw: float = 0.0,
) -> None:
    """Builds an organic slumped Roman grain sack with cinched rope neck & cloth ear ruffle."""
    ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    vs = ret["verts"]
    fs = list({f for v in vs for f in v.link_faces})
    ca, sa = math.cos(yaw), math.sin(yaw)
    for v in vs:
        p = v.co
        if upright:
            # Slumped belly low, pinched waist at top
            slump = 1.12 - 0.28 * max(0.0, p.z)
            pinch = 0.42 if p.z > 0.72 else 1.0
            lx = p.x * rx * slump * pinch
            ly = p.y * ry * slump * pinch
            lz = (p.z + 1.0) * 0.5 * rz
            if lz < 0.06:
                lz *= 0.45
        else:
            # Lying horizontally like a plump bolster pillow
            lx = p.x * rx * 1.15
            ly = p.y * ry * (1.0 - 0.14 * abs(p.x))
            lz = (p.z + 1.0) * 0.5 * rz * 0.78
        wrinkle = 1.0 + 0.04 * math.sin(p.x * 7.0 + p.z * 6.0)
        v.co = Vector((center.x + (lx * ca - ly * sa) * wrinkle, center.y + (lx * sa + ly * ca) * wrinkle, center.z + lz))
    for f in fs:
        f.material_index = mat_cloth
        f.smooth = True
    if upright:
        bm_add_lathe(bm, center + Vector((0.0, 0.0, rz * 0.86)), [(rx * 0.42, -0.025), (rx * 0.46, 0.0), (rx * 0.42, 0.025)], 12, mat_cord, smooth=True, cap_bottom=False, cap_top=False)
        bm_add_lathe(bm, center + Vector((0.0, 0.0, rz * 0.88)), [(rx * 0.36, 0.0), (rx * 0.55, 0.09), (rx * 0.48, 0.11)], 10, mat_cloth, smooth=True, cap_bottom=False, cap_top=True)


def bm_add_spoked_wheel(
    bm: bmesh.types.BMesh,
    center: Vector,
    radius: float,
    thickness: float,
    spokes: int,
    mat_wood: int,
    mat_iron: int,
    axis: str = "Y",
) -> None:
    """Builds a Roman iron-rimmed spoked cart wheel centered at `center`, axle along `axis` ('X' or 'Y')."""
    rot = (math.pi * 0.5, 0.0, 0.0) if axis == "Y" else (0.0, math.pi * 0.5, 0.0)
    rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
    segs = max(16, spokes * 2)
    r_in = radius * 0.84
    r_out = radius * 0.96
    r_tire = radius
    ht = thickness * 0.5
    # Wooden felloe rim (hollow ring)
    for mat_i, r0, r1, w_half in ((mat_wood, r_in, r_out, ht), (mat_iron, r_out, r_tire, ht * 1.04)):
        ring_a0, ring_a1, ring_b0, ring_b1 = [], [], [], []
        for i in range(segs):
            ang = (i / segs) * math.tau
            c, s = math.cos(ang), math.sin(ang)
            ring_a0.append(bm.verts.new(center + (rot_m @ Vector((c * r0, s * r0, -w_half)))))
            ring_a1.append(bm.verts.new(center + (rot_m @ Vector((c * r1, s * r1, -w_half)))))
            ring_b0.append(bm.verts.new(center + (rot_m @ Vector((c * r0, s * r0, w_half)))))
            ring_b1.append(bm.verts.new(center + (rot_m @ Vector((c * r1, s * r1, w_half)))))
        for i in range(segs):
            j = (i + 1) % segs
            for quad in (
                (ring_a0[i], ring_a1[i], ring_a1[j], ring_a0[j]),
                (ring_b0[j], ring_b1[j], ring_b1[i], ring_b0[i]),
                (ring_a1[i], ring_b1[i], ring_b1[j], ring_a1[j]),
                (ring_b0[i], ring_a0[i], ring_a0[j], ring_b0[j]),
            ):
                f = bm.faces.new(quad)
                f.material_index = mat_i
                f.smooth = False
    # Turned wooden hub + iron band
    bm_add_lathe(bm, center, [(radius * 0.14, -ht * 2.1), (radius * 0.21, -ht * 1.2), (radius * 0.22, ht * 1.2), (radius * 0.14, ht * 2.1)], 12, mat_wood, rot=rot, smooth=True)
    bm_add_lathe(bm, center, [(radius * 0.16, -ht * 2.2), (radius * 0.16, -ht * 1.8)], 12, mat_iron, rot=rot, smooth=False)
    bm_add_lathe(bm, center, [(radius * 0.16, ht * 1.8), (radius * 0.16, ht * 2.2)], 12, mat_iron, rot=rot, smooth=False)
    # Radial wooden spokes
    for k in range(spokes):
        ang = (k / spokes) * math.tau
        p0 = center + (rot_m @ Vector((math.cos(ang) * radius * 0.16, math.sin(ang) * radius * 0.16, 0.0)))
        p1 = center + (rot_m @ Vector((math.cos(ang) * r_in * 1.02, math.sin(ang) * r_in * 1.02, 0.0)))
        nf.bm_add_tube(bm, [p0, p1], [thickness * 0.34, thickness * 0.26], 6, mat_wood, cap_top=False)


def bm_add_wicker_basket(
    bm: bmesh.types.BMesh,
    base: Vector,
    r_bot: float,
    r_top: float,
    h: float,
    mat_wicker: int,
    mat_goods: int,
    rng: random.Random,
) -> None:
    """Woven flared Roman produce basket brimming with rounded fruit/bread/grain mound."""
    prof = [
        (r_bot * 0.92, 0.0), (r_bot, 0.03), (r_bot + (r_top - r_bot) * 0.55, h * 0.55),
        (r_top, h * 0.92), (r_top * 1.06, h), (r_top * 0.92, h * 0.98), (r_bot * 0.85, h * 0.20),
    ]
    bm_add_lathe(bm, base, prof, 14, mat_wicker, smooth=True)
    for k in range(7):
        ang = (k / 7) * math.tau + rng.uniform(-0.3, 0.3)
        rad = rng.uniform(0.0, r_top * 0.54)
        sz = r_top * rng.uniform(0.24, 0.34)
        nf.bm_add_moss_pillow(bm, base + Vector((math.cos(ang) * rad, math.sin(ang) * rad, h * 0.88 + rng.uniform(0.0, 0.04))), sz, sz * 0.92, sz * 0.78, mat_goods, rng, subdiv=1)


# ==============================================================================
# 18 HERO ROMAN PROP BUILDERS
# ==============================================================================

def build_market_stall(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman taberna/macellum wooden stall with scalloped draped linen awning, scale, baskets & amphorae."""
    rng = random.Random(301)
    bm = bmesh.new()
    mats = [
        pal["timber_oak"],        # 0
        pal["timber_dark"],       # 1
        pal["timber_plank"],      # 2
        pal["linen_cream"],       # 3
        pal["linen_madder"],      # 4
        pal["linen_ochre"],       # 5
        pal["wicker_gold"],       # 6
        pal["clay_amphora"],      # 7
        pal["clay_pale"],         # 8
        pal["bread_crust"],       # 9
        pal["fig_purple"],        # 10
        pal["pomegranate"],       # 11
        pal["olive_fruit"],       # 12
        pal["bronze_aged"],       # 13
        pal["hemp_rope"],         # 14
        pal["foliage_olive_mid"], # 15
    ]
    # Exact bounds match: X=[-1.60, 1.60], Y=[-0.90, 0.90], Z=[0, 2.58]
    # 4 corner mortised oak posts + diagonal knee braces + rear rail
    for sx in (-1.42, 1.42):
        for sy, h in ((-0.74, 2.38), (0.74, 2.02)):
            bm_add_box(bm, Vector((sx, sy, h * 0.5)), (0.11, 0.11, h), 0, bevel=0.014)
        # Side eaves rafter sloping front (-Y high) to back (+Y low)
        nf.bm_add_tube(bm, [Vector((sx, -0.94, 2.44)), Vector((sx, 0.94, 1.98))], [0.048, 0.045], 6, 1)
        # Diagonal knee braces
        nf.bm_add_tube(bm, [Vector((sx, -0.74, 1.88)), Vector((sx * 0.72, -0.74, 2.32))], [0.036, 0.036], 6, 1)
    # Front and back ridge/eave purlins
    bm_add_box(bm, Vector((0.0, -0.74, 2.34)), (3.12, 0.09, 0.10), 1, bevel=0.012)
    bm_add_box(bm, Vector((0.0, 0.74, 1.98)), (3.12, 0.09, 0.10), 1, bevel=0.012)
    bm_add_box(bm, Vector((0.0, 0.0, 2.18)), (3.08, 0.08, 0.08), 1, bevel=0.010)

    # Draped sagging scalloped linen canopy (multi-row mesh with natural gravity sag + stripes!)
    nx, ny = 18, 9
    grid: list[list[bmesh.types.BMVert]] = []
    for j in range(ny):
        ty = j / (ny - 1)
        y = -0.96 + ty * 1.92
        z_line = 2.46 * (1.0 - ty) + 2.00 * ty
        row: list[bmesh.types.BMVert] = []
        for i in range(nx):
            tx = i / (nx - 1)
            x = -1.62 + tx * 3.24
            # Gentle gravity sag between beams + subtle cloth ripple
            sag = -0.075 * math.sin(tx * math.pi) * math.sin(ty * math.pi)
            ripple = 0.018 * math.sin(tx * 18.0 + ty * 3.0)
            row.append(bm.verts.new((x, y, z_line + sag + ripple)))
        grid.append(row)
    for j in range(ny - 1):
        for i in range(nx - 1):
            f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            f.material_index = 4 if (i % 4 == 1) else (5 if (i % 4 == 3) else 3)
            f.smooth = True
    # Scalloped front valance apron hanging along -Y edge
    for i in range(nx - 1):
        v0, v1 = grid[0][i], grid[0][i + 1]
        drop0 = 0.18 + 0.06 * abs(math.sin((i / (nx - 1)) * math.pi * 6.0))
        drop1 = 0.18 + 0.06 * abs(math.sin(((i + 1) / (nx - 1)) * math.pi * 6.0))
        b0 = bm.verts.new((v0.co.x, v0.co.y - 0.02, v0.co.z - drop0))
        b1 = bm.verts.new((v1.co.x, v1.co.y - 0.02, v1.co.z - drop1))
        f = bm.faces.new((v0, b0, b1, v1))
        f.material_index = 4 if (i % 4 == 1) else (5 if (i % 4 == 3) else 3)
        f.smooth = True

    # Slatted oak display counter + front apron planks + lower shelf
    for k in range(5):
        py = -0.68 + k * 0.24
        bm_add_box(bm, Vector((0.0, py, 0.90)), (2.94, 0.21, 0.055), 2, bevel=0.008)
    for k in range(4):
        bm_add_box(bm, Vector((0.0, -0.76, 0.22 + k * 0.18)), (2.78, 0.04, 0.15), 0, bevel=0.008)
    bm_add_box(bm, Vector((0.0, -0.15, 0.28)), (2.76, 0.95, 0.05), 1, bevel=0.008)
    # Linen cloth runner draped over front counter center
    bm_add_box(bm, Vector((0.0, -0.42, 0.935)), (1.15, 0.62, 0.018), 5, bevel=0.006)

    # 4 brimming wicker produce baskets on counter (bread, figs, pomegranates, olives)
    bm_add_wicker_basket(bm, Vector((-1.02, -0.26, 0.93)), 0.19, 0.27, 0.22, 6, 9, rng)
    bm_add_wicker_basket(bm, Vector((-0.34, -0.22, 0.93)), 0.18, 0.25, 0.20, 6, 11, rng)
    bm_add_wicker_basket(bm, Vector((0.36, -0.26, 0.93)), 0.18, 0.26, 0.21, 6, 10, rng)
    bm_add_wicker_basket(bm, Vector((1.02, -0.22, 0.93)), 0.19, 0.26, 0.22, 6, 12, rng)

    # Hanging bronze steelyard balance scale (statera) from front beam
    nf.bm_add_tube(bm, [Vector((0.68, -0.72, 2.30)), Vector((0.68, -0.72, 1.88))], [0.009, 0.008], 5, 14)
    nf.bm_add_tube(bm, [Vector((0.46, -0.72, 1.88)), Vector((0.90, -0.72, 1.88))], [0.012, 0.012], 6, 13)
    for sx in (0.48, 0.88):
        nf.bm_add_tube(bm, [Vector((sx, -0.72, 1.88)), Vector((sx, -0.72, 1.62))], [0.005, 0.005], 4, 14)
        bm_add_lathe(bm, Vector((sx, -0.72, 1.56)), [(0.02, 0.0), (0.095, 0.04), (0.088, 0.05)], 10, 13, smooth=True)

    # Stacked amphorae cleanly beside stall ends (clear of lower shelf & upper counter!) + hanging herbs
    bm_add_amphora(bm, Vector((-1.68, -0.22, 0.0)), 7, 8, rot=(0.06, 0.05, 0.4), style="dressel20", scale=0.86)
    bm_add_amphora(bm, Vector((-1.64, 0.34, 0.0)), 8, 7, rot=(-0.05, 0.06, 1.1), style="dressel24", scale=0.84)
    bm_add_amphora(bm, Vector((1.68, -0.18, 0.0)), 7, 8, rot=(0.05, -0.07, -0.5), style="dressel20", scale=0.84)
    for hx in (-1.08, -0.82, 1.08):
        nf.bm_add_tube(bm, [Vector((hx, -0.73, 2.32)), Vector((hx, -0.73, 2.02))], [0.010, 0.010], 5, 14)
        for k in range(6):
            ang = (k / 6) * math.tau
            nf.bm_add_cordate_leaf(bm, Vector((hx, -0.73, 2.04)), Vector((math.cos(ang) * 0.45, math.sin(ang) * 0.45, -0.85)), Vector((math.cos(ang), math.sin(ang), 0.2)), 0.18, 15, three_lobed=False)

    nf.link_bm("Market_Stall_Roman", bm, mats, col)


def build_lacus_fountain(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman travertine street lacus fountain with iron slab clamps, carved lion-head stele, water & moss."""
    rng = random.Random(305)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"], # 0
        pal["stone_honey"],      # 1
        pal["stone_dove"],       # 2
        pal["marble_ivory"],     # 3
        pal["iron_forged"],      # 4
        pal["bronze_aged"],      # 5
        pal["water_basin"],      # 6
        pal["moss_deep"],        # 7
        pal["moss_mid"],         # 8
        pal["moss_gold"],        # 9
    ]
    # Stepped travertine plinth (3.2m x 3.2m)
    bm_add_box(bm, Vector((0.0, 0.0, 0.07)), (3.15, 3.15, 0.18), 2, bevel=0.025)
    bm_add_box(bm, Vector((0.0, 0.0, 0.21)), (2.78, 2.78, 0.14), 1, bevel=0.022)
    # 4 beveled orthostat basin walls forming hollow 2.45m square trough
    wall_h = 0.86
    wall_z = 0.28 + wall_h * 0.5
    bm_add_box(bm, Vector((0.0, -1.08, wall_z)), (2.46, 0.24, wall_h), 0, bevel=0.026)
    bm_add_box(bm, Vector((0.0, 1.08, wall_z)), (2.46, 0.24, wall_h), 0, bevel=0.026)
    bm_add_box(bm, Vector((-1.08, 0.0, wall_z)), (0.24, 1.98, wall_h), 1, bevel=0.026)
    bm_add_box(bm, Vector((1.08, 0.0, wall_z)), (0.24, 1.98, wall_h), 1, bevel=0.026)
    # Molded coping cap lip around rim
    for sx, sy, w, d in ((0.0, -1.08, 2.58, 0.32), (0.0, 1.08, 2.58, 0.32), (-1.08, 0.0, 0.32, 2.02), (1.08, 0.0, 0.32, 2.02)):
        bm_add_box(bm, Vector((sx, sy, 1.15)), (w, d, 0.09), 3, bevel=0.018)
    # Forged iron dovetail clamps (clavi) at all 4 basin corners
    for sx in (-1.08, 1.08):
        for sy in (-1.08, 1.08):
            bm_add_box(bm, Vector((sx, sy, 1.20)), (0.26, 0.09, 0.028), 4, rot=(0.0, 0.0, math.pi * 0.25 * (1 if sx * sy > 0 else -1)), bevel=0.005)
    # Serene cerulean water basin slab
    bm_add_box(bm, Vector((0.0, 0.0, 0.96)), (1.94, 1.94, 0.06), 6, bevel=0.0, smooth=True)

    # Carved classical salientes stele rising on back (+Y) edge facing -Y (Three.js +Z front!)
    bm_add_box(bm, Vector((0.0, 1.06, 1.38)), (0.94, 0.42, 0.72), 3, bevel=0.024)
    bm_add_box(bm, Vector((0.0, 1.06, 1.78)), (1.06, 0.48, 0.11), 0, bevel=0.018)
    # Solid marble triangular tympanum + pediment raking cornices & bronze lion-head spout
    t_f0 = bm.verts.new(Vector((-0.48, 0.87, 1.82)))
    t_f1 = bm.verts.new(Vector((0.48, 0.87, 1.82)))
    t_f2 = bm.verts.new(Vector((0.0, 0.87, 2.00)))
    t_b0 = bm.verts.new(Vector((-0.48, 1.25, 1.82)))
    t_b1 = bm.verts.new(Vector((0.48, 1.25, 1.82)))
    t_b2 = bm.verts.new(Vector((0.0, 1.25, 2.00)))
    for tri in ((t_f0, t_f1, t_f2), (t_b1, t_b0, t_b2)):
        ft = bm.faces.new(tri)
        ft.material_index = 0
        ft.smooth = False
    bm_add_box(bm, Vector((-0.26, 1.06, 1.92)), (0.58, 0.44, 0.10), 3, rot=(0.0, -0.36, 0.0), bevel=0.015)
    bm_add_box(bm, Vector((0.26, 1.06, 1.92)), (0.58, 0.44, 0.10), 3, rot=(0.0, 0.36, 0.0), bevel=0.015)
    bm_add_lathe(bm, Vector((0.0, 0.85, 1.46)), [(0.18, -0.02), (0.22, 0.03), (0.16, 0.07), (0.06, 0.09)], 12, 5, rot=(math.pi * 0.5, 0.0, 0.0), smooth=True)
    nf.bm_add_tube(bm, [Vector((0.0, 0.82, 1.44)), Vector((0.0, 0.62, 1.42))], [0.036, 0.028], 8, 5)
    # Arching sparkling water arc from spout into basin
    nf.bm_add_tube(bm, [
        Vector((0.0, 0.62, 1.42)),
        Vector((0.0, 0.46, 1.36)),
        Vector((0.0, 0.32, 1.18)),
        Vector((0.0, 0.24, 0.96)),
    ], [0.022, 0.020, 0.022, 0.034], 8, 6, cap_top=False)
    # Plump 3D bryophyte moss collars hugging damp stone base & spout corners
    for mx, my, mz, rx, ry, rz in (
        (-1.46, -1.36, 0.16, 0.28, 0.24, 0.10),
        (1.42, -1.42, 0.16, 0.26, 0.22, 0.10),
        (-1.46, 0.82, 0.16, 0.28, 0.28, 0.11),
        (1.44, 1.05, 0.16, 0.30, 0.26, 0.11),
        (-0.46, 0.86, 1.18, 0.18, 0.14, 0.08),
        (0.46, 0.86, 1.18, 0.16, 0.14, 0.07),
    ):
        nf.bm_add_moss_pillow(bm, Vector((mx, my, mz)), rx, ry, rz, rng.choice([7, 8, 9]), rng, subdiv=2)

    nf.link_bm("Lacus_Fountain_Roman", bm, mats, col)


def build_compitum_shrine(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman crossroads compitum aedicula shrine (Lares Compitales) with altar, glowing ember & laurel garland."""
    rng = random.Random(308)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],      # 0
        pal["marble_ivory"],          # 1
        pal["plaster_cream"],         # 2
        pal["clay_terra"],            # 3
        pal["clay_warm"],             # 4
        pal["bronze_aged"],           # 5
        pal["lamp_ember"],            # 6 (glows warm at dusk!)
        pal["foliage_olive_mid"],     # 7
        pal["foliage_blossom_rose"],  # 8
        pal["moss_mid"],              # 9
        pal["foliage_blossom_gold"],  # 10 (blossom centers sway in sync with petals!)
    ]
    # Front faces -Y (Three.js +Z, matching frontTurn)
    # 2-stepped travertine podium
    bm_add_box(bm, Vector((0.0, 0.10, 0.11)), (2.46, 2.05, 0.24), 0, bevel=0.025)
    bm_add_box(bm, Vector((0.0, 0.16, 0.32)), (2.12, 1.72, 0.20), 1, bevel=0.022)
    # Rear stuccoed cella/niche wall + short side antae behind rear columns (clear of y=0.22 columns!)
    bm_add_box(bm, Vector((0.0, 0.76, 1.38)), (1.76, 0.30, 1.94), 2, bevel=0.022)
    bm_add_box(bm, Vector((-0.78, 0.58, 1.38)), (0.24, 0.36, 1.94), 0, bevel=0.02)
    bm_add_box(bm, Vector((0.78, 0.58, 1.38)), (0.24, 0.36, 1.94), 0, bevel=0.02)
    # 4 fluted marble columns with Attic bases & flared capitals (standing cleanly free of side walls)
    for cx, cy in ((-0.78, -0.48), (0.78, -0.48), (-0.78, 0.20), (0.78, 0.20)):
        bm_add_box(bm, Vector((cx, cy, 0.47)), (0.28, 0.28, 0.10), 1, bevel=0.014)
        bm_add_lathe(bm, Vector((cx, cy, 0.52)), [(0.115, 0.0), (0.105, 0.08), (0.095, 1.54), (0.125, 1.66), (0.145, 1.74)], 12, 1, smooth=True)
        bm_add_box(bm, Vector((cx, cy, 2.28)), (0.30, 0.30, 0.08), 1, bevel=0.012)
    # Molded architrave, frieze & cornice
    bm_add_box(bm, Vector((0.0, 0.14, 2.40)), (2.06, 1.62, 0.18), 1, bevel=0.018)
    bm_add_box(bm, Vector((0.0, 0.14, 2.54)), (2.22, 1.78, 0.10), 0, bevel=0.016)
    # Solid front & rear pediment tympanum triangles closing the gable cleanly
    for ty, flip in ((-0.72, False), (1.00, True)):
        va = bm.verts.new(Vector((-1.04, ty, 2.57)))
        vb = bm.verts.new(Vector((1.04, ty, 2.57)))
        vc = bm.verts.new(Vector((0.0, ty, 3.04)))
        ft = bm.faces.new((vb, va, vc) if flip else (va, vb, vc))
        ft.material_index = 2
        ft.smooth = False
    # Pitched terracotta tile roof slopes + ridge imbrex
    bm_add_box(bm, Vector((-0.56, 0.14, 2.82)), (1.26, 1.88, 0.12), 3, rot=(0.0, -0.42, 0.0), bevel=0.014)
    bm_add_box(bm, Vector((0.56, 0.14, 2.82)), (1.26, 1.88, 0.12), 3, rot=(0.0, 0.42, 0.0), bevel=0.014)
    bm_add_box(bm, Vector((0.0, 0.14, 3.08)), (0.18, 1.94, 0.14), 4, bevel=0.016)
    for k in range(5):
        ry = -0.68 + k * 0.41
        for side in (-1.0, 1.0):
            bm_add_box(bm, Vector((side * 0.56, ry, 2.88)), (1.22, 0.07, 0.07), 4, rot=(0.0, side * 0.42, 0.0), bevel=0.01)

    # Two bronze Lares statuettes inside niche on pedestal
    bm_add_box(bm, Vector((0.0, 0.46, 0.66)), (1.06, 0.36, 0.48), 1, bevel=0.016)
    for lx in (-0.28, 0.28):
        bm_add_lathe(bm, Vector((lx, 0.46, 0.90)), [(0.08, 0.0), (0.06, 0.10), (0.10, 0.28), (0.07, 0.48), (0.055, 0.58), (0.04, 0.66)], 10, 5, smooth=True)

    # Freestanding carved marble compitum altar cleanly forward of front podium step (clear of y=-0.925!)
    altar_y = -1.28
    bm_add_box(bm, Vector((0.0, altar_y, 0.12)), (0.72, 0.58, 0.24), 0, bevel=0.018)
    bm_add_box(bm, Vector((0.0, altar_y, 0.54)), (0.52, 0.42, 0.62), 1, bevel=0.018)
    bm_add_box(bm, Vector((0.0, altar_y, 0.89)), (0.64, 0.52, 0.10), 1, bevel=0.014)
    bm_add_lathe(bm, Vector((0.0, altar_y, 0.94)), [(0.14, 0.0), (0.18, 0.06), (0.15, 0.09)], 12, 5, smooth=True)
    nf.bm_add_moss_pillow(bm, Vector((0.0, altar_y, 1.00)), 0.11, 0.11, 0.06, 6, rng, subdiv=1)

    # Draped laurel & rose votive garland hanging across front architrave
    for k in range(13):
        t = k / 12
        gx = -0.74 + t * 1.48
        gz = 2.24 - 0.26 * math.sin(t * math.pi)
        for j in range(3):
            nf.bm_add_cordate_leaf(bm, Vector((gx, -0.58, gz)), Vector((rng.uniform(-0.6, 0.6), -0.45, rng.uniform(-0.7, 0.4))), Vector((0.0, -1.0, 0.2)), 0.15, 7, three_lobed=False)
        if k in (2, 6, 10):
            nf.bm_add_cupped_blossom(bm, Vector((gx, -0.64, gz)), Vector((0.0, -1.0, 0.2)), 0.075, 5, 8, 10, spin=rng.uniform(0.0, math.tau))
    # Basal moss pillows
    for mx, my in ((-1.18, -0.82), (1.16, -0.78), (-1.12, 0.95), (1.14, 0.92)):
        nf.bm_add_moss_pillow(bm, Vector((mx, my, 0.04)), 0.26, 0.22, 0.10, 9, rng, subdiv=1)

    nf.link_bm("Compitum_Shrine_Roman", bm, mats, col)


def build_polyspastos_crane(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman polyspastos treadwheel harbor crane (X=[-2.7, 6.05], Z=[0, 9.25], jib overhanging +X)."""
    rng = random.Random(312)
    bm = bmesh.new()
    mats = [
        pal["timber_oak"],       # 0
        pal["timber_dark"],      # 1
        pal["timber_pine"],      # 2
        pal["iron_forged"],      # 3
        pal["hemp_rope"],        # 4
        pal["stone_travertine"], # 5
        pal["stone_honey"],      # 6
        pal["clay_amphora"],     # 7
        pal["clay_pale"],        # 8
    ]
    # Heavy mortised timber cross-sled base + ballast stones on rear (-X)
    bm_add_box(bm, Vector((0.1, -1.25, 0.18)), (5.2, 0.34, 0.34), 1, bevel=0.02)
    bm_add_box(bm, Vector((0.1, 1.25, 0.18)), (5.2, 0.34, 0.34), 1, bevel=0.02)
    for bx in (-2.2, -0.4, 1.4, 2.4):
        bm_add_box(bm, Vector((bx, 0.0, 0.20)), (0.34, 2.95, 0.30), 0, bevel=0.02)
    # Solid oak ballast platform decking supporting all rear counterweight stones (zero floating stones!)
    bm_add_box(bm, Vector((-1.65, 0.0, 0.34)), (1.56, 2.38, 0.09), 2, bevel=0.012)
    for k in range(5):
        bm_add_box(bm, Vector((-2.02 + (k % 2) * 0.64, -0.75 + (k // 2) * 0.72, 0.58)), (0.56, 0.62, 0.42), 5 if k % 2 == 0 else 6, bevel=0.03)

    # Giant spoked hamster-wheel treadwheel drum (diameter 3.4m, centered at X=-0.55, Z=2.15)
    wheel_c = Vector((-0.55, 0.0, 2.15))
    r_w = 1.65
    # Heavy horizontal windlass axle shaft
    nf.bm_add_tube(bm, [Vector((-0.55, -1.42, 2.15)), Vector((-0.55, 1.42, 2.15))], [0.16, 0.16], 10, 1)
    for sy in (-0.68, 0.68):
        bm_add_spoked_wheel(bm, Vector((-0.55, sy, 2.15)), r_w, 0.14, 10, 0, 3, axis="Y")
    # 20 transverse oak tread planks joining the twin drum rims
    for k in range(20):
        ang = (k / 20) * math.tau
        tx = wheel_c.x + math.cos(ang) * (r_w - 0.08)
        tz = wheel_c.z + math.sin(ang) * (r_w - 0.08)
        bm_add_box(bm, Vector((tx, 0.0, tz)), (0.10, 1.42, 0.22), 2, rot=(0.0, -ang, 0.0), bevel=0.01)
    # A-frame vertical wheel trestle supports
    for sy in (-1.25, 1.25):
        nf.bm_add_tube(bm, [Vector((-2.0, sy, 0.30)), Vector((-0.55, sy, 2.15))], [0.14, 0.12], 6, 0)
        nf.bm_add_tube(bm, [Vector((0.95, sy, 0.30)), Vector((-0.55, sy, 2.15))], [0.14, 0.12], 6, 0)

    # Sloping twin sheer-leg jib boom extending up and forward to (5.85, 0, 9.05)
    apex = Vector((5.85, 0.0, 9.05))
    for sy in (-1.15, 1.15):
        nf.bm_add_tube(bm, [Vector((1.25, sy, 0.30)), apex + Vector((0.0, sy * 0.16, 0.0))], [0.18, 0.12], 8, 0)
        # Backstay timber brace
        nf.bm_add_tube(bm, [Vector((-2.15, sy * 0.95, 0.34)), Vector((3.2, sy * 0.56, 4.95))], [0.11, 0.10], 6, 1)
    # Cross-beams & forged iron collars along the jib
    for t in (0.28, 0.56, 0.82, 0.96):
        px = 1.25 + (apex.x - 1.25) * t
        pz = 0.30 + (apex.z - 0.30) * t
        span = 2.30 * (1.0 - t * 0.82)
        bm_add_box(bm, Vector((px, 0.0, pz)), (0.18, span, 0.16), 1, bevel=0.014)
        bm_add_box(bm, Vector((px, 0.0, pz)), (0.22, span + 0.06, 0.08), 3, bevel=0.008)

    # Upper & lower wooden pulley blocks (trispastos) + taut hoist ropes + suspended amphora net sling!
    bm_add_box(bm, Vector((5.72, 0.0, 8.62)), (0.34, 0.28, 0.52), 1, bevel=0.02)
    bm_add_box(bm, Vector((5.72, 0.0, 4.15)), (0.30, 0.26, 0.44), 1, bevel=0.02)
    # Backstay cables + multi-part hoist fall + winch lead rope routed cleanly outside treadwheel drum
    nf.bm_add_tube(bm, [Vector((-2.1, -1.1, 0.36)), apex + Vector((-0.1, -0.15, 0.0))], [0.028, 0.026], 6, 4)
    nf.bm_add_tube(bm, [Vector((-2.1, 1.1, 0.36)), apex + Vector((-0.1, 0.15, 0.0))], [0.028, 0.026], 6, 4)
    # Lead rope winds off the outer starboard drum shaft (y=1.05, clear of tread planks) up to jib block!
    nf.bm_add_tube(bm, [Vector((-0.55, 1.05, 2.28)), Vector((2.60, 0.55, 5.45)), Vector((5.55, 0.06, 8.72))], [0.030, 0.030, 0.028], 6, 4)
    for dy in (-0.07, 0.0, 0.07):
        nf.bm_add_tube(bm, [Vector((5.72, dy, 8.40)), Vector((5.72, dy, 4.35))], [0.022, 0.022], 5, 4)
    # Iron hook + slung cargo pallet carrying 2 amphorae
    nf.bm_add_tube(bm, [Vector((5.72, 0.0, 3.92)), Vector((5.72, 0.0, 3.55)), Vector((5.84, 0.0, 3.45))], [0.026, 0.026, 0.018], 6, 3)
    bm_add_box(bm, Vector((5.72, 0.0, 2.48)), (0.92, 0.72, 0.10), 2, bevel=0.012)
    for sx in (-0.40, 0.40):
        for sy in (-0.30, 0.30):
            nf.bm_add_tube(bm, [Vector((5.72, 0.0, 3.55)), Vector((5.72 + sx, sy, 2.52))], [0.016, 0.016], 5, 4)
    bm_add_amphora(bm, Vector((5.52, 0.0, 2.53)), 7, 8, scale=0.88)
    bm_add_amphora(bm, Vector((5.92, 0.0, 2.53)), 8, 7, rot=(0.0, 0.0, 1.2), scale=0.88)

    nf.link_bm("Polyspastos_Crane_Roman", bm, mats, col)


def build_corbita(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman Mediterranean corbita merchantman (18.3m x 8.1m x 9.4m) with sheer hull, tutela cabin, oars & cargo."""
    rng = random.Random(315)
    bm = bmesh.new()
    mats = [
        pal["timber_oak"],      # 0 hull oak
        pal["timber_dark"],     # 1 keel, wales & ribs
        pal["timber_plank"],    # 2 deck planks
        pal["timber_pine"],     # 3 masts & yards
        pal["linen_cream"],     # 4 square sail
        pal["linen_madder"],    # 5 sail stripe & pennant
        pal["clay_terra"],      # 6 stern deckhouse tile roof
        pal["clay_amphora"],    # 7 deck cargo amphorae
        pal["burlap_tan"],      # 8 grain bales
        pal["hemp_rope"],       # 9 rigging stays & hawsers
        pal["iron_forged"],     # 10 anchor & fittings
    ]
    # Sheer-curved multi-station oak hull along X=[-8.6, 8.6], waterline at Z=0
    stations = [
        (-8.6, 0.15, 0.45, 2.15),  # upturned sternpost
        (-7.4, 1.65, -0.35, 1.68),
        (-5.2, 2.95, -0.55, 1.40),
        (-2.0, 3.45, -0.62, 1.24),
        (1.8, 3.40, -0.60, 1.26),
        (5.0, 2.72, -0.50, 1.46),
        (7.2, 1.38, -0.28, 1.72),
        (8.6, 0.12, 0.35, 2.18),   # prow
    ]
    # 7 cross-section points from port gunwale -> bilge -> keel -> starboard gunwale
    hull_rings: list[list[bmesh.types.BMVert]] = []
    for x, bw, z_k, z_g in stations:
        z_m = z_k + (z_g - z_k) * 0.35
        pts = [
            (x, -bw, z_g),
            (x, -bw * 0.96, z_m + 0.35),
            (x, -bw * 0.62, z_k + 0.15),
            (x, 0.0, z_k),
            (x, bw * 0.62, z_k + 0.15),
            (x, bw * 0.96, z_m + 0.35),
            (x, bw, z_g),
        ]
        hull_rings.append([bm.verts.new(p) for p in pts])
    for s in range(len(hull_rings) - 1):
        ra, rb = hull_rings[s], hull_rings[s + 1]
        for k in range(len(ra) - 1):
            f = bm.faces.new((ra[k], rb[k], rb[k + 1], ra[k + 1]))
            f.material_index = 1 if (k == 0 or k == 5) else 0
            f.smooth = True
    # Planked main deck closing hull top slightly below gunwale
    deck_rings = []
    for x, bw, _, z_g in stations:
        zd = z_g - 0.36
        deck_rings.append((bm.verts.new((x, -bw * 0.88, zd)), bm.verts.new((x, bw * 0.88, zd))))
    for s in range(len(deck_rings) - 1):
        a0, a1 = deck_rings[s]
        b0, b1 = deck_rings[s + 1]
        f = bm.faces.new((a0, b0, b1, a1))
        f.material_index = 2
        f.smooth = False
    # Iconic curved swan-neck sternpost (aplustre) & curved bow stempost
    nf.bm_add_tube(bm, [Vector((-8.4, 0.0, 1.85)), Vector((-9.0, 0.0, 2.85)), Vector((-8.6, 0.0, 3.65)), Vector((-7.9, 0.0, 3.85))], [0.22, 0.17, 0.13, 0.09], 8, 1)
    nf.bm_add_tube(bm, [Vector((8.4, 0.0, 1.85)), Vector((9.05, 0.0, 2.65)), Vector((9.10, 0.0, 3.25))], [0.22, 0.16, 0.10], 8, 1)

    # Stern deckhouse (tutela) seated solidly into deck shear & narrowed inside tapering stern beam
    bm_add_box(bm, Vector((-5.2, 0.0, 1.70)), (2.8, 2.65, 1.56), 0, bevel=0.03)
    bm_add_box(bm, Vector((-5.2, -0.78, 2.62)), (3.15, 1.65, 0.14), 6, rot=(0.24, 0.0, 0.0), bevel=0.02)
    bm_add_box(bm, Vector((-5.2, 0.78, 2.62)), (3.15, 1.65, 0.14), 6, rot=(-0.24, 0.0, 0.0), bevel=0.02)

    # Twin quarter steering oars (gubernacula) on port & starboard stern
    for sy in (-1.0, 1.0):
        nf.bm_add_tube(bm, [Vector((-5.2, sy * 2.4, 1.65)), Vector((-7.6, sy * 3.1, -0.25))], [0.10, 0.08], 6, 3)
        bm_add_box(bm, Vector((-7.7, sy * 3.12, -0.20)), (1.45, 0.10, 0.56), 2, rot=(0.0, -0.58, 0.0), bevel=0.015)

    # Tall central pine mainmast + cross-yard + brailed billowing Roman square sail + fore artemon mast
    nf.bm_add_tube(bm, [Vector((0.2, 0.0, 0.95)), Vector((0.2, 0.0, 8.95))], [0.24, 0.13], 10, 3)
    nf.bm_add_tube(bm, [Vector((0.35, -4.1, 7.25)), Vector((0.35, 4.1, 7.25))], [0.11, 0.11], 8, 3)
    # Billowing/half-brailed cream linen sail with red-ochre cross-stripes
    snx, sny = 12, 8
    sgrid: list[list[bmesh.types.BMVert]] = []
    for j in range(sny):
        tv = j / (sny - 1)
        z = 7.22 - tv * 3.65
        billow = 1.15 * math.sin(tv * math.pi)
        row = []
        for i in range(snx):
            tu = i / (snx - 1)
            y = -3.75 + tu * 7.50
            b_curve = billow * (0.45 + 0.55 * math.sin(tu * math.pi))
            row.append(bm.verts.new((0.46 + b_curve, y, z)))
        sgrid.append(row)
    for j in range(sny - 1):
        for i in range(snx - 1):
            f = bm.faces.new((sgrid[j][i], sgrid[j][i + 1], sgrid[j + 1][i + 1], sgrid[j + 1][i]))
            f.material_index = 5 if (j == 2 or j == 5) else 4
            f.smooth = True
    # Fore-raked artemon bowsprit mast + rigging stays
    nf.bm_add_tube(bm, [Vector((5.5, 0.0, 1.15)), Vector((8.7, 0.0, 5.15))], [0.15, 0.09], 8, 3)
    for target in (Vector((8.6, 0.0, 2.6)), Vector((-6.8, 0.0, 2.5)), Vector((0.0, -3.3, 1.35)), Vector((0.0, 3.3, 1.35))):
        nf.bm_add_tube(bm, [Vector((0.2, 0.0, 8.65)), target], [0.032, 0.030], 5, 9)

    # Deck cargo: stacked amphorae & lashed linen grain bales amidships
    for cx, cy in ((2.1, -1.2), (2.7, -0.7), (2.3, 1.1), (3.1, 0.8), (-1.4, -1.3), (-1.8, 1.2)):
        bm_add_amphora(bm, Vector((cx, cy, 0.90)), 7, 8, rot=(0.0, 0.0, rng.uniform(0, 3.14)), style="dressel20", scale=1.05)
    for cx, cy in ((3.6, -0.2), (-2.3, 0.0), (1.4, 0.2)):
        bm_add_sack(bm, Vector((cx, cy, 0.92)), 0.65, 0.48, 0.62, 8, 9, rng, upright=False, yaw=rng.uniform(0, 3.14))

    nf.link_bm("Corbita_Ship_Roman", bm, mats, col)


def build_rowboat(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman Tiber navis codicaria / skiff (6.2m x 2.36m x 1.19m) with internal ribs, thwarts, oars & cargo."""
    rng = random.Random(318)
    bm = bmesh.new()
    mats = [pal["timber_oak"], pal["timber_dark"], pal["timber_plank"], pal["timber_pine"], pal["wicker_gold"], pal["clay_amphora"], pal["hemp_rope"]]
    stations = [
        (-3.05, 0.06, 0.18, 0.88),
        (-2.10, 0.72, -0.22, 0.66),
        (-0.80, 1.10, -0.28, 0.56),
        (0.80, 1.10, -0.28, 0.56),
        (2.10, 0.70, -0.22, 0.68),
        (3.05, 0.06, 0.20, 0.92),
    ]
    rings = []
    for x, bw, zk, zg in stations:
        pts = [(x, -bw, zg), (x, -bw * 0.84, zk + 0.16), (x, 0.0, zk), (x, bw * 0.84, zk + 0.16), (x, bw, zg)]
        rings.append([bm.verts.new(p) for p in pts])
    for s in range(len(rings) - 1):
        ra, rb = rings[s], rings[s + 1]
        for k in range(len(ra) - 1):
            f = bm.faces.new((ra[k], rb[k], rb[k + 1], ra[k + 1]))
            f.material_index = 1 if (k == 0 or k == 3) else 0
            f.smooth = True
    # Tapered hull-fitting floorboards (zero side poke-through!), 3 plank thwarts & resting ash oars
    bm_add_box(bm, Vector((0.0, 0.0, -0.14)), (1.76, 1.18, 0.06), 2, bevel=0.01)
    bm_add_box(bm, Vector((-1.32, 0.0, -0.11)), (0.94, 0.68, 0.05), 2, bevel=0.01)
    bm_add_box(bm, Vector((1.32, 0.0, -0.11)), (0.94, 0.68, 0.05), 2, bevel=0.01)
    for tx, tw in ((-1.35, 1.65), (0.0, 2.04), (1.35, 1.65)):
        bm_add_box(bm, Vector((tx, 0.0, 0.38)), (0.34, tw, 0.06), 2, bevel=0.01)
    for sy in (-0.52, 0.52):
        nf.bm_add_tube(bm, [Vector((-1.55, sy, 0.46)), Vector((1.75, sy * 1.15, 0.44))], [0.026, 0.022], 6, 3)
        bm_add_box(bm, Vector((1.72, sy * 1.15, 0.44)), (0.68, 0.14, 0.03), 3, bevel=0.005)
    # Wicker fish basket & 2 wine jugs inside boat
    bm_add_wicker_basket(bm, Vector((-0.72, 0.12, -0.10)), 0.20, 0.28, 0.28, 4, 6, rng)
    bm_add_amphora(bm, Vector((0.76, -0.22, -0.10)), 5, 6, rot=(0.14, 0.08, 0.4), style="dressel24", scale=0.68)
    nf.link_bm("Rowboat_Tiber_Roman", bm, mats, col)


def build_ox_cart(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman plaustrum heavy freight ox-cart (X=[-3.15, 1.32], Z=[0, 1.72]; yoke shafts point -X for yaw=PI)."""
    rng = random.Random(320)
    bm = bmesh.new()
    mats = [pal["timber_oak"], pal["timber_dark"], pal["timber_plank"], pal["iron_forged"], pal["wicker_gold"], pal["burlap_tan"], pal["hemp_rope"], pal["clay_amphora"], pal["clay_pale"]]
    # Two big spoked iron-rimmed wheels (r = 0.68m) flanking bed at X=-0.05
    bm_add_spoked_wheel(bm, Vector((-0.05, -0.88, 0.68)), 0.68, 0.12, 8, 0, 3, axis="Y")
    bm_add_spoked_wheel(bm, Vector((-0.05, 0.88, 0.68)), 0.68, 0.12, 8, 0, 3, axis="Y")
    nf.bm_add_tube(bm, [Vector((-0.05, -1.04, 0.68)), Vector((-0.05, 1.04, 0.68))], [0.085, 0.085], 8, 1)
    # Heavy chassis beams + twin forward yoke shafts + carved ox-yoke extending -X to -3.12
    for sy in (-0.64, 0.64):
        bm_add_box(bm, Vector((-0.02, sy, 0.80)), (2.68, 0.12, 0.12), 1, bevel=0.014)
        nf.bm_add_tube(bm, [Vector((-1.32, sy, 0.80)), Vector((-3.08, sy * 0.42, 0.96))], [0.068, 0.052], 6, 0)
    bm_add_box(bm, Vector((-3.02, 0.0, 1.04)), (0.14, 1.56, 0.14), 0, bevel=0.02)
    # Plank bed + flared oak side rails
    bm_add_box(bm, Vector((0.02, 0.0, 0.88)), (2.56, 1.48, 0.08), 2, bevel=0.012)
    for sy in (-0.72, 0.72):
        for sx in (-1.15, -0.40, 0.35, 1.15):
            bm_add_box(bm, Vector((sx, sy, 1.18)), (0.08, 0.07, 0.56), 1, bevel=0.008)
        for sz in (1.08, 1.28, 1.44):
            bm_add_box(bm, Vector((0.02, sy, sz)), (2.52, 0.05, 0.08), 0, bevel=0.008)
    bm_add_box(bm, Vector((1.26, 0.0, 1.16)), (0.07, 1.46, 0.48), 0, bevel=0.01)
    # Cargo load: slumped grain sacks + nested Dressel-20 & Dressel-2/4 amphorae (authentic from -600 BCE onward, zero anachronistic barrels!)
    bm_add_amphora(bm, Vector((-0.68, -0.26, 0.92)), 7, 8, rot=(0.06, -0.05, 0.3), style="dressel20", scale=0.84)
    bm_add_amphora(bm, Vector((-0.24, -0.22, 0.92)), 8, 7, rot=(-0.05, 0.06, 1.4), style="dressel24", scale=0.82)
    bm_add_sack(bm, Vector((0.52, -0.26, 0.92)), 0.46, 0.34, 0.42, 5, 6, rng, upright=False, yaw=0.2)
    bm_add_sack(bm, Vector((0.46, 0.28, 0.92)), 0.44, 0.32, 0.40, 5, 6, rng, upright=False, yaw=-0.3)
    bm_add_sack(bm, Vector((0.48, 0.02, 1.24)), 0.42, 0.32, 0.38, 5, 6, rng, upright=False, yaw=0.1)
    bm_add_amphora(bm, Vector((-0.68, 0.36, 0.92)), 7, 8, rot=(0.08, 0.04, 0.5), style="dressel20", scale=0.82)
    nf.link_bm("Plaustrum_Cart_Roman", bm, mats, col)


def build_handcart(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman street two-wheel market handcart (carrus) brimming with produce baskets & pottery."""
    rng = random.Random(322)
    bm = bmesh.new()
    mats = [pal["timber_oak"], pal["timber_dark"], pal["timber_plank"], pal["iron_forged"], pal["wicker_gold"], pal["burlap_tan"], pal["hemp_rope"], pal["bread_crust"], pal["pomegranate"], pal["clay_amphora"]]
    bm_add_spoked_wheel(bm, Vector((0.0, -0.66, 0.46)), 0.46, 0.08, 8, 0, 3, axis="Y")
    bm_add_spoked_wheel(bm, Vector((0.0, 0.66, 0.46)), 0.46, 0.08, 8, 0, 3, axis="Y")
    nf.bm_add_tube(bm, [Vector((0.0, -0.76, 0.46)), Vector((0.0, 0.76, 0.46))], [0.052, 0.052], 8, 1)
    # Slatted tray + flared sides + twin pull handles (+X) + folding kickstand (-X)
    bm_add_box(bm, Vector((-0.08, 0.0, 0.56)), (1.46, 1.06, 0.06), 2, bevel=0.01)
    for sy in (-0.52, 0.52):
        bm_add_box(bm, Vector((-0.08, sy, 0.78)), (1.46, 0.05, 0.38), 0, rot=(-0.12 * (1 if sy > 0 else -1), 0.0, 0.0), bevel=0.008)
        nf.bm_add_tube(bm, [Vector((0.64, sy * 0.82, 0.58)), Vector((1.34, sy * 0.72, 0.84))], [0.036, 0.028], 6, 1)
    bm_add_box(bm, Vector((-0.80, 0.0, 0.78)), (0.05, 1.06, 0.38), 0, bevel=0.008)
    bm_add_box(bm, Vector((0.64, 0.0, 0.78)), (0.05, 1.06, 0.38), 0, bevel=0.008)
    for sy in (-0.38, 0.38):
        nf.bm_add_tube(bm, [Vector((-0.68, sy, 0.54)), Vector((-0.78, sy, 0.02))], [0.030, 0.024], 6, 1)
    # Cargo: 2 baskets of produce, slumped grain sack & terracotta jug
    bm_add_wicker_basket(bm, Vector((-0.36, -0.22, 0.59)), 0.18, 0.25, 0.24, 4, 7, rng)
    bm_add_wicker_basket(bm, Vector((0.24, -0.22, 0.59)), 0.18, 0.25, 0.24, 4, 8, rng)
    bm_add_sack(bm, Vector((-0.24, 0.24, 0.60)), 0.34, 0.24, 0.42, 5, 6, rng, upright=True, yaw=0.4)
    bm_add_amphora(bm, Vector((0.32, 0.22, 0.59)), 9, 6, rot=(0.06, -0.05, 0.3), style="dressel24", scale=0.62)
    nf.link_bm("Handcart_Roman", bm, mats, col)


def build_amphorae(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Emporium Dressel-20 & Dressel-2/4 terracotta amphora stack on timber dunnage skid."""
    rng = random.Random(325)
    bm = bmesh.new()
    mats = [pal["clay_amphora"], pal["clay_warm"], pal["clay_terra"], pal["clay_pale"], pal["timber_oak"], pal["timber_plank"], pal["burlap_tan"], pal["hemp_rope"]]
    # Low timber dunnage pallet keeping vessels off muddy quay
    for sy in (-0.62, 0.0, 0.62):
        bm_add_box(bm, Vector((0.0, sy, 0.045)), (2.25, 0.14, 0.09), 4, bevel=0.01)
    for k in range(6):
        bm_add_box(bm, Vector((-0.95 + k * 0.38, 0.0, 0.105)), (0.28, 1.56, 0.04), 5, bevel=0.006)
    # 11 varied amphorae (globular olive oil Dressel 20 + tall wine Dressel 2/4, some leaning)
    spots = [
        (-0.82, -0.36, 0.12, "dressel20", 0.92, (0.04, 0.03, 0.2), 0),
        (-0.28, -0.40, 0.12, "dressel20", 0.88, (-0.03, 0.05, 1.1), 1),
        (0.28, -0.36, 0.12, "dressel24", 0.90, (0.06, -0.04, 2.2), 2),
        (0.76, -0.32, 0.12, "dressel20", 0.94, (-0.04, -0.03, 0.7), 0),
        (-0.76, 0.26, 0.12, "dressel24", 0.88, (0.03, 0.07, 1.8), 1),
        (-0.18, 0.24, 0.12, "dressel20", 0.96, (-0.05, 0.02, 2.6), 0),
        (0.42, 0.28, 0.12, "dressel20", 0.90, (0.04, -0.06, 0.4), 3),
        (0.92, 0.26, 0.12, "dressel24", 0.84, (-0.08, 0.04, 1.5), 2),
        # 2 resting horizontally cleanly in front of upright stack (zero interpenetration!)
        (-0.54, -0.82, 0.16, "dressel24", 0.80, (0.0, math.pi * 0.48, 0.22), 1),
        (0.56, -0.82, 0.16, "dressel24", 0.78, (0.0, -math.pi * 0.48, -0.18), 0),
    ]
    for x, y, z, st, sc, rot, mi in spots:
        bm_add_amphora(bm, Vector((x, y, z)), mi, 3 if mi != 3 else 7, rot=rot, style=st, scale=sc)
    bm_add_sack(bm, Vector((0.02, 0.78, 0.02)), 0.36, 0.26, 0.34, 6, 7, rng, upright=False, yaw=0.18)
    nf.link_bm("Amphorae_Emporium_Roman", bm, mats, col)


def build_barrels(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Cluster of 4 iron-hooped Gallic oak Roman wine barrels (cupae) centered cleanly on timber chocks."""
    rng = random.Random(328)
    bm = bmesh.new()
    mats = [pal["timber_oak"], pal["timber_dark"], pal["iron_forged"], pal["bronze_aged"], pal["clay_amphora"]]
    # 3 upright barrels cleanly separated around centered origin (zero barrel-barrel overlap!)
    bm_add_barrel(bm, Vector((-0.44, -0.34, 0.48)), 0.32, 0.96, 0, 2)
    bm_add_barrel(bm, Vector((0.36, -0.36, 0.44)), 0.30, 0.88, 1, 2)
    bm_add_barrel(bm, Vector((-0.38, 0.40, 0.46)), 0.31, 0.92, 0, 2)
    # Horizontal barrel resting cleanly on timber chocks at (+0.42, +0.44) with brass tap spigot
    for cx in (0.24, 0.60):
        bm_add_box(bm, Vector((cx, 0.44, 0.06)), (0.10, 0.50, 0.12), 1, bevel=0.01)
    bm_add_barrel(bm, Vector((0.42, 0.44, 0.34)), 0.27, 0.76, 0, 2, rot=(0.0, math.pi * 0.5, 0.06))
    nf.bm_add_tube(bm, [Vector((0.80, 0.46, 0.28)), Vector((0.90, 0.46, 0.26)), Vector((0.90, 0.46, 0.20))], [0.018, 0.015, 0.012], 6, 3)
    bm_add_amphora(bm, Vector((-0.44, -0.34, 0.96)), 4, 1, style="dressel24", scale=0.38)
    nf.link_bm("Barrels_Cupae_Roman", bm, mats, col)


def build_sacks(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Cluster of 7 tied Roman annona grain sacks stacked on timber dunnage."""
    rng = random.Random(330)
    bm = bmesh.new()
    mats = [pal["burlap_tan"], pal["linen_warm"], pal["linen_cream"], pal["hemp_rope"], pal["timber_oak"]]
    for sx in (-0.52, 0.0, 0.52):
        bm_add_box(bm, Vector((sx, 0.0, 0.035)), (0.28, 0.84, 0.07), 4, bevel=0.008)
    bm_add_sack(bm, Vector((-0.44, -0.14, 0.06)), 0.28, 0.24, 0.62, 0, 3, rng, upright=True, yaw=0.2)
    bm_add_sack(bm, Vector((0.02, -0.16, 0.06)), 0.30, 0.25, 0.68, 1, 3, rng, upright=True, yaw=-0.4)
    bm_add_sack(bm, Vector((0.46, -0.10, 0.06)), 0.28, 0.23, 0.58, 2, 3, rng, upright=True, yaw=0.7)
    bm_add_sack(bm, Vector((-0.26, 0.22, 0.06)), 0.32, 0.22, 0.32, 1, 3, rng, upright=False, yaw=0.15)
    bm_add_sack(bm, Vector((0.32, 0.24, 0.06)), 0.34, 0.22, 0.34, 0, 3, rng, upright=False, yaw=-0.22)
    bm_add_sack(bm, Vector((0.02, 0.22, 0.32)), 0.36, 0.24, 0.34, 2, 3, rng, upright=False, yaw=0.08)
    nf.link_bm("Sacks_Annona_Roman", bm, mats, col)


def build_jars(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman terracotta dolia storage jars, two-handled lagenae pitchers & stacked terra sigillata bowls."""
    rng = random.Random(332)
    bm = bmesh.new()
    mats = [pal["clay_amphora"], pal["clay_warm"], pal["clay_terra"], pal["clay_pale"], pal["timber_oak"]]
    # Two massive bulbous Roman dolia
    dolium_prof = [(0.24, 0.0), (0.36, 0.16), (0.44, 0.42), (0.41, 0.68), (0.28, 0.82), (0.34, 0.88), (0.29, 0.92), (0.22, 0.86)]
    bm_add_lathe(bm, Vector((-0.34, -0.22, 0.0)), dolium_prof, 16, 0, smooth=True)
    bm_add_lathe(bm, Vector((0.38, 0.24, 0.0)), [(r * 0.88, z * 0.88) for r, z in dolium_prof], 16, 1, smooth=True)
    # Clay lid leaning on big dolium
    bm_add_lathe(bm, Vector((-0.34, -0.22, 0.90)), [(0.28, 0.0), (0.26, 0.04), (0.06, 0.09), (0.07, 0.13)], 12, 3, rot=(0.14, 0.06, 0.0), smooth=True)
    # Smaller pitchers & stacked red terra sigillata bowls
    bm_add_amphora(bm, Vector((0.42, -0.44, 0.0)), 2, 3, rot=(0.0, 0.0, 0.6), style="dressel24", scale=0.68)
    bm_add_amphora(bm, Vector((-0.44, 0.46, 0.0)), 3, 0, rot=(0.0, 0.0, 2.0), style="dressel20", scale=0.66)
    for k in range(4):
        bm_add_lathe(bm, Vector((-0.02, 0.64, 0.0 + k * 0.075)), [(0.11, 0.0), (0.18, 0.05), (0.20, 0.09), (0.18, 0.09)], 12, 2, smooth=True)
    nf.link_bm("Jars_Dolia_Roman", bm, mats, col)


def build_goods_table(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman vendor display trestle table with ochre runner, scored bread loaves, figs & bronze oil lamps."""
    rng = random.Random(335)
    bm = bmesh.new()
    mats = [pal["timber_oak"], pal["timber_dark"], pal["timber_plank"], pal["linen_ochre"], pal["wicker_gold"], pal["bread_crust"], pal["fig_purple"], pal["clay_terra"], pal["bronze_aged"]]
    # Mortised oak A-frame trestle legs + wedge stretcher
    for sx in (-0.64, 0.64):
        for sy in (-0.32, 0.32):
            nf.bm_add_tube(bm, [Vector((sx, sy, 0.0)), Vector((sx, sy * 0.65, 0.84))], [0.045, 0.040], 6, 1)
        bm_add_box(bm, Vector((sx, 0.0, 0.28)), (0.07, 0.64, 0.07), 0, bevel=0.008)
    bm_add_box(bm, Vector((0.0, 0.0, 0.28)), (1.52, 0.07, 0.08), 1, bevel=0.008)
    # Thick plank top + linen cloth runner
    for k in range(3):
        bm_add_box(bm, Vector((0.0, -0.26 + k * 0.26, 0.86)), (1.72, 0.24, 0.06), 2, bevel=0.008)
    bm_add_box(bm, Vector((0.0, 0.0, 0.898)), (0.72, 0.86, 0.016), 3, bevel=0.005)
    # Round scored Roman bread loaves, wicker bowl of figs, stacked clay pots & bronze oil lamps
    for lx, ly in ((-0.54, -0.10), (-0.52, 0.16), (-0.22, 0.04)):
        nf.bm_add_moss_pillow(bm, Vector((lx, ly, 0.90)), 0.14, 0.14, 0.09, 5, rng, subdiv=1)
    bm_add_wicker_basket(bm, Vector((0.18, 0.02, 0.90)), 0.15, 0.22, 0.16, 4, 6, rng)
    bm_add_amphora(bm, Vector((0.60, 0.10, 0.90)), 7, 4, style="dressel24", scale=0.42)
    bm_add_lathe(bm, Vector((0.56, -0.18, 0.90)), [(0.06, 0.0), (0.09, 0.03), (0.07, 0.06)], 10, 8, smooth=True)
    nf.link_bm("Goods_Table_Roman", bm, mats, col)


def build_bench(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Carved Roman travertine forum/park schola bench with lion-paw supports & mossy feet."""
    rng = random.Random(338)
    bm = bmesh.new()
    mats = [pal["stone_travertine"], pal["marble_ivory"], pal["stone_honey"], pal["moss_mid"]]
    # Sculpted curved leg supports at X=-0.68 and X=+0.68
    for sx in (-0.68, 0.68):
        bm_add_box(bm, Vector((sx, 0.0, 0.06)), (0.24, 0.56, 0.12), 2, bevel=0.02)
        bm_add_box(bm, Vector((sx, 0.0, 0.26)), (0.16, 0.44, 0.34), 0, bevel=0.024)
        bm_add_box(bm, Vector((sx, 0.0, 0.44)), (0.22, 0.50, 0.07), 1, bevel=0.016)
    # Molded ivory marble slab seat with subtle edge bevels
    bm_add_box(bm, Vector((0.0, 0.0, 0.50)), (1.80, 0.54, 0.10), 1, bevel=0.018)
    nf.bm_add_moss_pillow(bm, Vector((-0.78, -0.22, 0.02)), 0.14, 0.12, 0.06, 3, rng, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((0.76, 0.24, 0.02)), 0.15, 0.11, 0.06, 3, rng, subdiv=1)
    nf.link_bm("Bench_Schola_Roman", bm, mats, col)


def build_planter_and_flowers(col: bpy.types.Collection, pal: dict[str, bpy.types.Material], is_box: bool) -> None:
    """Terracotta garden olla planter OR fluted stone courtyard flower trough brimming with roses & herbs."""
    rng = random.Random(340 if not is_box else 341)
    bm = bmesh.new()
    mats = [pal["clay_amphora"], pal["stone_travertine"], pal["soil_dark"], pal["foliage_olive_dark"], pal["foliage_olive_mid"], pal["foliage_olive_lit"], pal["foliage_blossom_rose"], pal["foliage_blossom_coral"], pal["foliage_blossom_cream"], pal["foliage_blossom_lavender"]]
    if not is_box:
        # Turned terracotta olla with rolled rim (0.6m wide, 0.85m tall)
        prof = [(0.16, 0.0), (0.22, 0.12), (0.26, 0.36), (0.29, 0.46), (0.25, 0.49), (0.21, 0.44)]
        bm_add_lathe(bm, Vector((0.0, 0.0, 0.0)), prof, 14, 0, smooth=True)
        bm_add_lathe(bm, Vector((0.0, 0.0, 0.42)), [(0.21, 0.0), (0.18, 0.04)], 12, 2, smooth=True)
        for k in range(36):
            az = (k / 36) * math.tau + rng.uniform(-0.3, 0.3)
            el = rng.uniform(0.15, 1.15)
            ld = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))).normalized()
            pos = Vector((math.cos(az) * rng.uniform(0.02, 0.18), math.sin(az) * rng.uniform(0.02, 0.18), 0.45 + rng.uniform(0.0, 0.24)))
            nf.bm_add_cordate_leaf(bm, pos, ld, (ld + Vector((0, 0, 1))).normalized(), rng.uniform(0.14, 0.22), 3 + (k % 3), three_lobed=False)
        for k in range(8):
            az = (k / 8) * math.tau + rng.uniform(-0.2, 0.2)
            pos = Vector((math.cos(az) * rng.uniform(0.06, 0.22), math.sin(az) * rng.uniform(0.06, 0.22), rng.uniform(0.62, 0.82)))
            nf.bm_add_cupped_blossom(bm, pos, Vector((math.cos(az) * 0.4, math.sin(az) * 0.4, 1.0)), rng.uniform(0.06, 0.085), 5, 6 + (k % 3), 5, spin=rng.uniform(0, math.tau))
        nf.link_bm("Planter_Olla_Roman", bm, mats, col)
    else:
        # Carved travertine flower trough overflowing with lavender, roses & spilling ivy (1.5m x 1.1m x 0.72m)
        bm_add_box(bm, Vector((0.0, 0.0, 0.18)), (1.36, 0.78, 0.36), 1, bevel=0.028)
        bm_add_box(bm, Vector((0.0, 0.0, 0.38)), (1.46, 0.88, 0.07), 1, bevel=0.018)
        bm_add_box(bm, Vector((0.0, 0.0, 0.36)), (1.22, 0.64, 0.06), 2, bevel=0.0)
        for k in range(52):
            px = rng.uniform(-0.60, 0.60)
            py = rng.uniform(-0.32, 0.32)
            az = rng.uniform(0.0, math.tau)
            ld = Vector((math.cos(az) * 0.75, math.sin(az) * 0.75, rng.uniform(0.2, 0.9))).normalized()
            nf.bm_add_cordate_leaf(bm, Vector((px, py, 0.38 + rng.uniform(0.0, 0.18))), ld, Vector((0, 0, 1)), rng.uniform(0.16, 0.26), 3 + (k % 3), three_lobed=(k % 4 == 0))
        for k in range(16):
            px = rng.uniform(-0.56, 0.56)
            py = rng.uniform(-0.28, 0.28)
            nf.bm_add_cupped_blossom(bm, Vector((px, py, rng.uniform(0.50, 0.70))), Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), 1.0)), rng.uniform(0.07, 0.10), 5, 6 + (k % 4), 5, spin=rng.uniform(0, math.tau))
        nf.link_bm("Flowers_Trough_Roman", bm, mats, col)


def build_period_well(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman puteal carved travertine courtyard wellhead with tiled timber canopy, windlass & moss."""
    rng = random.Random(345)
    bm = bmesh.new()
    mats = [pal["stone_travertine"], pal["marble_ivory"], pal["timber_oak"], pal["timber_dark"], pal["clay_terra"], pal["clay_warm"], pal["iron_forged"], pal["hemp_rope"], pal["water_basin"], pal["moss_mid"]]
    # Stepped octagonal travertine plinth + fluted circular puteal curb (3.6m x 3.6m x 3.9m -> scales 0.7 in props.ts)
    bm_add_lathe(bm, Vector((0.0, 0.0, 0.0)), [(1.78, 0.0), (1.78, 0.22), (1.52, 0.24), (1.52, 0.42)], 8, 0, smooth=False)
    # Hollow puteal drum
    bm_add_lathe(bm, Vector((0.0, 0.0, 0.42)), [(1.02, 0.0), (1.06, 0.10), (0.94, 0.16), (0.94, 0.96), (1.08, 1.08), (1.08, 1.18), (0.76, 1.18), (0.76, 0.24)], 16, 1, smooth=True)
    bm_add_lathe(bm, Vector((0.0, 0.0, 0.62)), [(0.74, 0.0), (0.74, 0.02)], 12, 8, smooth=True)
    # Twin mortised oak canopy posts + knee braces + pitched terracotta gable roof
    for sx in (-1.18, 1.18):
        bm_add_box(bm, Vector((sx, 0.0, 1.72)), (0.20, 0.20, 2.75), 2, bevel=0.02)
        nf.bm_add_tube(bm, [Vector((sx, 0.0, 2.45)), Vector((sx * 0.62, 0.0, 3.02))], [0.065, 0.065], 6, 3)
    bm_add_box(bm, Vector((0.0, 0.0, 3.08)), (2.82, 0.24, 0.18), 3, bevel=0.02)
    bm_add_box(bm, Vector((0.0, -0.78, 3.46)), (3.08, 1.78, 0.16), 4, rot=(0.48, 0.0, 0.0), bevel=0.018)
    bm_add_box(bm, Vector((0.0, 0.78, 3.46)), (3.08, 1.78, 0.16), 4, rot=(-0.48, 0.0, 0.0), bevel=0.018)
    bm_add_box(bm, Vector((0.0, 0.0, 3.88)), (3.14, 0.22, 0.18), 5, bevel=0.02)
    # Windlass roller, iron crank, coiled rope & hanging oak bucket
    nf.bm_add_tube(bm, [Vector((-1.15, 0.0, 2.38)), Vector((1.15, 0.0, 2.38))], [0.14, 0.14], 10, 2)
    bm_add_lathe(bm, Vector((0.0, 0.0, 2.38)), [(0.16, -0.45), (0.18, 0.0), (0.16, 0.45)], 12, 7, rot=(0.0, math.pi * 0.5, 0.0), smooth=True)
    nf.bm_add_tube(bm, [Vector((0.0, 0.0, 2.25)), Vector((0.0, 0.0, 1.66))], [0.025, 0.025], 6, 7)
    # Open hollow oak bucket + open iron hoop + forged iron bail arch joining rope solidly
    bm_add_lathe(bm, Vector((0.0, 0.0, 1.15)), [(0.18, 0.0), (0.24, 0.36), (0.22, 0.38), (0.20, 0.36), (0.16, 0.06)], 12, 2, smooth=True, cap_top=False)
    bm_add_lathe(bm, Vector((0.0, 0.0, 1.24)), [(0.21, 0.0), (0.22, 0.0), (0.22, 0.04), (0.21, 0.04)], 12, 6, smooth=False, cap_bottom=False, cap_top=False)
    nf.bm_add_tube(bm, [Vector((-0.22, 0.0, 1.50)), Vector((-0.14, 0.0, 1.64)), Vector((0.0, 0.0, 1.68)), Vector((0.14, 0.0, 1.64)), Vector((0.22, 0.0, 1.50))], [0.014] * 5, 5, 6)
    for k in range(5):
        ang = (k / 5) * math.tau + 0.4
        nf.bm_add_moss_pillow(bm, Vector((math.cos(ang) * 1.48, math.sin(ang) * 1.48, 0.22)), 0.34, 0.28, 0.12, 9, rng, subdiv=1)
    nf.link_bm("Puteal_Well_Roman", bm, mats, col)


def build_trough(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Carved stone watering trough with shimmering water surface, iron tie ring & moss collar."""
    rng = random.Random(348)
    bm = bmesh.new()
    mats = [pal["stone_travertine"], pal["stone_honey"], pal["water_basin"], pal["iron_forged"], pal["moss_mid"]]
    bm_add_box(bm, Vector((0.0, 0.0, 0.12)), (2.54, 0.84, 0.24), 1, bevel=0.025)
    bm_add_box(bm, Vector((0.0, -0.34, 0.38)), (2.52, 0.16, 0.44), 0, bevel=0.022)
    bm_add_box(bm, Vector((0.0, 0.34, 0.38)), (2.52, 0.16, 0.44), 0, bevel=0.022)
    bm_add_box(bm, Vector((-1.18, 0.0, 0.38)), (0.16, 0.56, 0.44), 0, bevel=0.022)
    bm_add_box(bm, Vector((1.18, 0.0, 0.38)), (0.16, 0.56, 0.44), 0, bevel=0.022)
    bm_add_box(bm, Vector((0.0, 0.0, 0.48)), (2.18, 0.52, 0.05), 2, bevel=0.0, smooth=True)
    # Forged iron hitching tie-ring on front stone wall
    bm_add_box(bm, Vector((0.0, -0.44, 0.44)), (0.10, 0.06, 0.10), 3, bevel=0.01)
    ring_pts = [Vector((math.cos(a) * 0.075, -0.48, 0.37 + math.sin(a) * 0.075)) for a in [i * math.tau / 10.0 for i in range(11)]]
    nf.bm_add_tube(bm, ring_pts, [0.014] * len(ring_pts), 5, 3, cap_top=False)
    nf.bm_add_moss_pillow(bm, Vector((-1.26, -0.34, 0.04)), 0.24, 0.18, 0.09, 4, rng, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((1.12, 0.38, 0.04)), 0.26, 0.18, 0.09, 4, rng, subdiv=1)
    nf.link_bm("Trough_Stone_Roman", bm, mats, col)


def build_beehives(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Roman apiarium timber shelf holding 5 coiled woven straw skep hives under terracotta tile hood."""
    rng = random.Random(350)
    bm = bmesh.new()
    mats = [pal["timber_oak"], pal["timber_dark"], pal["wicker_gold"], pal["clay_terra"], pal["foliage_blossom_lavender"], pal["foliage_grass_mid"]]
    for sx in (-1.15, 1.15):
        # Match front (-Y lower) & back (+Y higher) post heights to 0.24 rad terracotta hood slope!
        bm_add_box(bm, Vector((sx, -0.26, 0.51)), (0.09, 0.09, 1.02), 1, bevel=0.01)
        bm_add_box(bm, Vector((sx, 0.26, 0.575)), (0.09, 0.09, 1.15), 1, bevel=0.01)
    bm_add_box(bm, Vector((0.0, 0.0, 0.44)), (2.52, 0.62, 0.07), 0, bevel=0.01)
    bm_add_box(bm, Vector((0.0, 0.0, 1.10)), (2.64, 0.84, 0.09), 3, rot=(0.24, 0.0, 0.0), bevel=0.014)
    skep_prof = [(0.19, 0.0), (0.21, 0.08), (0.20, 0.18), (0.18, 0.28), (0.15, 0.38), (0.10, 0.46), (0.04, 0.50)]
    for k in range(5):
        hx = -0.92 + k * 0.46
        bm_add_lathe(bm, Vector((hx, 0.0, 0.47)), skep_prof, 14, 2, smooth=True)
    for k in range(10):
        nf.bm_add_blade(bm, Vector((rng.uniform(-1.1, 1.1), rng.uniform(-0.34, 0.34), -0.02)), rng.uniform(0, math.tau), rng.uniform(0.18, 0.34), 0.08, 0.03, 5)
    nf.link_bm("Beehives_Apiarium_Roman", bm, mats, col)


def run_all() -> dict[str, int]:
    scn, col = nf.make_clean_forge_scene("RomanHeroPropsForge")
    pal = extend_palette()
    jobs = [
        ("market-stall.glb", lambda: build_market_stall(col, pal)),
        ("fountain.glb", lambda: build_lacus_fountain(col, pal)),
        ("shrine-compitum.glb", lambda: build_compitum_shrine(col, pal)),
        ("crane-tread.glb", lambda: build_polyspastos_crane(col, pal)),
        ("corbita.glb", lambda: build_corbita(col, pal)),
        ("rowboat.glb", lambda: build_rowboat(col, pal)),
        ("cart.glb", lambda: build_ox_cart(col, pal)),
        ("handcart.glb", lambda: build_handcart(col, pal)),
        ("amphorae.glb", lambda: build_amphorae(col, pal)),
        ("barrels.glb", lambda: build_barrels(col, pal)),
        ("sacks.glb", lambda: build_sacks(col, pal)),
        ("jars.glb", lambda: build_jars(col, pal)),
        ("goods-table.glb", lambda: build_goods_table(col, pal)),
        ("bench.glb", lambda: build_bench(col, pal)),
        ("planter.glb", lambda: build_planter_and_flowers(col, pal, is_box=False)),
        ("flowers.glb", lambda: build_planter_and_flowers(col, pal, is_box=True)),
        ("period-well.glb", lambda: build_period_well(col, pal)),
        ("trough.glb", lambda: build_trough(col, pal)),
        ("beehives.glb", lambda: build_beehives(col, pal)),
    ]
    report: dict[str, int] = {}
    for fname, builder in jobs:
        nf.clear_collection(col)
        builder()
        tris = nf.export_collection_glb(col, OUT_DIR / fname)
        report[fname] = tris
        print(f"[hero-forge] Exported {fname:22s} -> {tris:5d} tris")

    # Stage a visual inspection diorama of key hero props for Blender `look()`!
    nf.clear_collection(col)
    showcase = [
        ("stall", (-4.6, 0.0, 0.0), lambda: build_market_stall(col, pal)),
        ("fountain", (0.0, 0.0, 0.0), lambda: build_lacus_fountain(col, pal)),
        ("compitum", (4.4, 0.0, 0.0), lambda: build_compitum_shrine(col, pal)),
        ("cart", (-3.2, -4.4, 0.0), lambda: build_ox_cart(col, pal)),
        ("amphorae", (1.6, -4.2, 0.0), lambda: build_amphorae(col, pal)),
        ("barrels", (4.4, -4.2, 0.0), lambda: build_barrels(col, pal)),
        ("handcart", (-0.6, -4.2, 0.0), lambda: build_handcart(col, pal)),
    ]
    for label, loc, fn in showcase:
        before = set(col.objects)
        fn()
        for obj in set(col.objects) - before:
            obj.location = Vector(loc)
            obj.name = f"Hero_{label}"

    sun_data = bpy.data.lights.new("HeroSun", type="SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.92, 0.78)
    sun_obj = bpy.data.objects.new("HeroSun", sun_data)
    sun_obj.rotation_euler = Euler((math.radians(52), 0.0, math.radians(-35)), "XYZ")
    scn.collection.objects.link(sun_obj)
    return report


if __name__ == "__main__":
    run_all()
