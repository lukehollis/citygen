"""Procedural Blender 5.0 Tiny Glade Roman Civic, Plaza & Street Living Props Forge.

Procedurally builds 16 ultra-detailed multi-material `.glb` Roman street, civic, plaza,
sanctuary, and market props directly into `public/worlds/cities/props/`:
  1. brazier-tripod.glb      - Bronze Roman sacrificial tripod with glowing embers
  2. roman-lamp-post.glb     - Carved travertine/oak street lantern post with bronze oil lamp
  3. bollard-cippus.glb      - Iconic Colosseum/Forum carved travertine cippus bollard
  4. shop-awning.glb         - Projecting striped Roman linen shopfront sun-awning (velum)
  5. thermopolium-counter.glb- Pompeii/Rome marble L-shaped hot-food street counter + dolia
  6. produce-baskets.glb     - Woven wicker market baskets of figs, bread, olives & dyed cloth
  7. dolium-jars.glb         - Trio of massive Roman terracotta dolia wine/oil vats + amphorae
  8. urn-olive.glb           - Fluted marble civic urn planter with gnarled olive & trailing ivy
  9. exedra-bench.glb        - Grand curved Roman carved travertine schola/exedra stone bench
 10. banner-standard.glb     - Ceremonial crimson & gold Roman vexillum civic banner standard
 11. noticeboard-album.glb   - Roman public civic noticeboard (album) under terracotta hood
 12. votive-altar.glb        - Carved marble Roman ara altar with garland, patera & glowing incense
 13. roman-litter.glb        - Patrician Roman lectica sedan litter resting on wooden trestles
 14. artisan-bench.glb       - Roman craftsman oak street workbench, wheel, planks & tools
 15. flower-bed-stone.glb    - Travertine-curbed plaza flowerbed with moss, poppies & lavender
 16. pigeon-flock.glb        - Cozy Tiny Glade flock of 5 Roman plaza pigeons/doves

Strictly zero try/except blocks (fail-fast validation only).
"""

from __future__ import annotations

import math
import pathlib
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Vector

HERE = pathlib.Path("/Users/lrh/Projects/citygen/blender/mused_cities")
OUT_DIR = pathlib.Path("/Users/lrh/Projects/citygen/public/worlds/cities/props")
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import roman_flora_and_nature_forge as nf
import roman_hero_props_forge as hf


def build_civic_palette() -> dict[str, bpy.types.Material]:
    """Extends the hero prop palette with gilded bronze, velvet, marble accents, and dove plumage."""
    pal = hf.extend_palette()
    extra = {
        "bronze_gilt": nf.make_pbr_mat("bronze_gilt", "#c99f44", 0.38, metal=0.86),
        "charcoal_bed": nf.make_pbr_mat("charcoal_bed", "#2c2625", 0.96),
        "lamp_flame": nf.make_pbr_mat("lamp_flame", "#ffbe55", 0.30),
        "marble_vein": nf.make_pbr_mat("marble_vein", "#dfd4be", 0.80),
        "marble_porphyry": nf.make_pbr_mat("marble_porphyry", "#6c3037", 0.65),
        "linen_crimson": nf.make_pbr_mat("linen_crimson", "#982d2d", 0.88),
        "linen_gold": nf.make_pbr_mat("linen_gold", "#d4a442", 0.86),
        "linen_saffron": nf.make_pbr_mat("linen_saffron", "#d99238", 0.90),
        "cheese_cream": nf.make_pbr_mat("cheese_cream", "#ebd9a2", 0.88),
        "apple_red": nf.make_pbr_mat("apple_red", "#be3c30", 0.82),
        "walnut_polished": nf.make_pbr_mat("walnut_polished", "#543622", 0.78),
        "soil_dark": nf.make_pbr_mat("soil_dark", "#4d3c2d", 0.96),
        "dove_slate": nf.make_pbr_mat("dove_slate", "#7c858f", 0.88),
        "dove_neck": nf.make_pbr_mat("dove_neck", "#546b66", 0.80),
        "dove_ivory": nf.make_pbr_mat("dove_ivory", "#e8e0d0", 0.88),
        "dove_wing": nf.make_pbr_mat("dove_wing", "#4b5159", 0.88),
        "dove_feet": nf.make_pbr_mat("dove_feet", "#c96e5a", 0.86),
        # Dedicated non-billowing & liquid/produce shaders (zero cloth-wind detaching or kiln/stone salt on fish!)
        "water_dye_crimson": nf.make_pbr_mat("water_dye_crimson", "#88242c", 0.24),
        "water_dye_indigo": nf.make_pbr_mat("water_dye_indigo", "#29466a", 0.24),
        "water_dye_saffron": nf.make_pbr_mat("water_dye_saffron", "#c88628", 0.24),
        "meat_cured": nf.make_pbr_mat("meat_cured", "#8f3b32", 0.78),
        "fish_silver": nf.make_pbr_mat("fish_silver", "#8ea0ad", 0.45),
        "parchment_scroll": nf.make_pbr_mat("parchment_scroll", "#e8d9b8", 0.90),
        "paint_madder": nf.make_pbr_mat("paint_madder", "#a43d32", 0.90),
        "paint_ochre": nf.make_pbr_mat("paint_ochre", "#ca9442", 0.90),
        "canopy_crimson": nf.make_pbr_mat("canopy_crimson", "#982d2d", 0.88),
        "canopy_gold": nf.make_pbr_mat("canopy_gold", "#d4a442", 0.86),
        "canopy_cream": nf.make_pbr_mat("canopy_cream", "#ebe0c7", 0.93),
        "canopy_warm": nf.make_pbr_mat("canopy_warm", "#dcc8a2", 0.93),
        "shield_crimson": nf.make_pbr_mat("shield_crimson", "#982d2d", 0.72),
    }
    pal.update(extra)
    return pal


def _bm_add_sphere(
    bm: bmesh.types.BMesh,
    center: Vector,
    radii: tuple[float, float, float],
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    subdiv: int = 2,
    smooth: bool = True,
) -> None:
    """Adds a scaled & rotated icosphere for foliage clusters, embers, fruit, or birds."""
    ret = bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    vs = ret["verts"]
    fs = list({f for v in vs for f in v.link_faces})
    rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
    rx, ry, rz = radii
    for v in vs:
        local = Vector((v.co.x * rx, v.co.y * ry, v.co.z * rz))
        v.co = center + (rot_m @ local)
    for f in fs:
        f.material_index = mat_idx
        f.smooth = smooth


def _bm_add_curtain_sheet(
    bm: bmesh.types.BMesh,
    p0: Vector,
    p1: Vector,
    height: float,
    mat_idx: int,
    segs_u: int = 8,
    segs_v: int = 5,
    sag_out: float = 0.08,
    wave_amp: float = 0.04,
    thickness: float = 0.024,
) -> None:
    """Adds a solid two-sided rippling hanging cloth/banner/valance sheet visible from all angles."""
    span = p1 - p0
    length = span.length
    if length < 1e-4:
        return
    u_dir = span / length
    out_dir = Vector((-u_dir.y, u_dir.x, 0.0)).normalized()
    front: list[list[bmesh.types.BMVert]] = []
    back: list[list[bmesh.types.BMVert]] = []
    for iv in range(segs_v + 1):
        tv = iv / segs_v
        row_f: list[bmesh.types.BMVert] = []
        row_b: list[bmesh.types.BMVert] = []
        for iu in range(segs_u + 1):
            tu = iu / segs_u
            ripple = math.sin(tu * math.pi * 4.0) * wave_amp * tv
            billow = math.sin(tv * math.pi) * sag_out
            pt = p0.lerp(p1, tu) + Vector((0.0, 0.0, -tv * height)) + out_dir * (billow + ripple)
            row_f.append(bm.verts.new(pt + out_dir * (thickness * 0.5)))
            row_b.append(bm.verts.new(pt - out_dir * (thickness * 0.5)))
        front.append(row_f)
        back.append(row_b)
    for iv in range(segs_v):
        for iu in range(segs_u):
            f1 = bm.faces.new((front[iv][iu], front[iv][iu + 1], front[iv + 1][iu + 1], front[iv + 1][iu]))
            f1.material_index = mat_idx
            f1.smooth = True
            f2 = bm.faces.new((back[iv][iu + 1], back[iv][iu], back[iv + 1][iu], back[iv + 1][iu + 1]))
            f2.material_index = mat_idx
            f2.smooth = True
    # Stitch bottom hem so no gap shows from below
    for iu in range(segs_u):
        fb = bm.faces.new((front[segs_v][iu], front[segs_v][iu + 1], back[segs_v][iu + 1], back[segs_v][iu]))
        fb.material_index = mat_idx
        fb.smooth = False


def build_brazier_tripod(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """1. Ornate bronze Roman sacrificial tripod brazier on travertine plinth with glowing embers."""
    rng = random.Random(401)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],  # 0
        pal["bronze_aged"],       # 1
        pal["bronze_gilt"],       # 2
        pal["bronze_patina"],     # 3
        pal["charcoal_bed"],      # 4
        pal["lamp_ember"],        # 5
        pal["lamp_flame"],        # 6
        pal["moss_mid"],          # 7
    ]
    # Stepped octagonal-chamfered travertine plinth
    hf.bm_add_lathe(
        bm,
        Vector((0.0, 0.0, -0.03)),
        [(0.66, 0.0), (0.66, 0.16), (0.58, 0.21), (0.52, 0.21), (0.52, 0.36), (0.46, 0.41)],
        8,
        0,
        smooth=False,
    )
    # Three curved bronze tripod legs seated solidly into plinth top (z=0.38) with lion-paw feet & radial spider hub
    for k in range(3):
        ang = k * (math.tau / 3.0) + 0.25
        ca, sa = math.cos(ang), math.sin(ang)
        # Lion-paw foot block seated flush into plinth (minZ = 0.365 <= plinth top 0.38!)
        hf.bm_add_box(bm, Vector((ca * 0.35, sa * 0.35, 0.41)), (0.14, 0.12, 0.09), 2, rot=(0.0, 0.0, ang), bevel=0.025)
        # Fluted curved leg
        pts = [
            Vector((ca * 0.35, sa * 0.35, 0.44)),
            Vector((ca * 0.32, sa * 0.32, 0.85)),
            Vector((ca * 0.26, sa * 0.26, 1.24)),
            Vector((ca * 0.38, sa * 0.38, 1.56)),
            Vector((ca * 0.46, sa * 0.46, 1.68)),
        ]
        nf.bm_add_tube(bm, pts, [0.052, 0.044, 0.038, 0.042, 0.052], 7, 1)
        # Finial ring ornament on upper leg
        _bm_add_sphere(bm, Vector((ca * 0.48, sa * 0.48, 1.71)), (0.055, 0.055, 0.055), 2, subdiv=1)
        # Cross-brace to next leg + radial spoke anchoring central baluster solidly!
        ang2 = ((k + 1) % 3) * (math.tau / 3.0) + 0.25
        p_a = Vector((ca * 0.29, sa * 0.29, 1.06))
        p_b = Vector((math.cos(ang2) * 0.29, math.sin(ang2) * 0.29, 1.06))
        nf.bm_add_tube(bm, [p_a, (p_a + p_b) * 0.5 + Vector((0.0, 0.0, -0.04)), p_b], [0.024, 0.026, 0.024], 6, 3)
        nf.bm_add_tube(bm, [Vector((0.0, 0.0, 1.06)), p_a], [0.028, 0.022], 6, 3)

    # Central bronze support baluster + wide fluted brazier bowl (joined solidly to radial spider hub at z=1.02)
    bowl_prof = [
        (0.06, 1.00), (0.11, 1.08), (0.12, 1.18), (0.08, 1.32), (0.24, 1.46),
        (0.45, 1.55), (0.55, 1.66), (0.58, 1.72), (0.50, 1.74), (0.43, 1.64),
    ]
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 0.0)), bowl_prof, 16, 1, smooth=True)
    # Gilded rim collar
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 1.67)), [(0.56, 0.0), (0.60, 0.035), (0.56, 0.07)], 16, 2, smooth=True)

    # Heaped dark charcoal + glowing embers + central warm flame core
    _bm_add_sphere(bm, Vector((0.0, 0.0, 1.66)), (0.42, 0.42, 0.14), 4, subdiv=2)
    for _ in range(9):
        a = rng.uniform(0.0, math.tau)
        r = rng.uniform(0.04, 0.30)
        _bm_add_sphere(bm, Vector((math.cos(a) * r, math.sin(a) * r, rng.uniform(1.70, 1.78))), (0.085, 0.075, 0.065), 5, subdiv=1)
    # Sculpted glowing flame tongue
    flame_prof = [(0.16, 0.0), (0.21, 0.09), (0.14, 0.22), (0.07, 0.34), (0.01, 0.44)]
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 1.72)), flame_prof, 10, 6, smooth=True)

    # Tiny moss pillows at plinth corner
    nf.bm_add_moss_pillow(bm, Vector((0.52, -0.34, 0.03)), 0.22, 0.17, 0.08, 7, rng, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((-0.44, 0.46, 0.03)), 0.19, 0.15, 0.07, 7, rng, subdiv=1)
    nf.link_bm("Brazier_Tripod_Roman", bm, mats, col)


def build_roman_lamp_post(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """2. Carved travertine & dark-oak Roman street lamp standard with hanging pierced bronze oil lantern."""
    rng = random.Random(402)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],  # 0
        pal["timber_dark"],       # 1
        pal["iron_forged"],       # 2
        pal["bronze_aged"],       # 3
        pal["bronze_gilt"],       # 4
        pal["lamp_flame"],        # 5
        pal["moss_mid"],          # 6
    ]
    # Stepped travertine socket base
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.16)), (0.54, 0.54, 0.38), 0, bevel=0.03)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.42)), (0.40, 0.40, 0.20), 0, bevel=0.025)
    # Tapered octagonal oak post with forged iron bands
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 0.48)), [(0.11, 0.0), (0.095, 1.5), (0.082, 2.85), (0.098, 2.96), (0.03, 3.12)], 8, 1, smooth=False)
    for hz in (0.72, 1.65, 2.68):
        hf.bm_add_lathe(bm, Vector((0.0, 0.0, hz)), [(0.105, 0.0), (0.112, 0.035), (0.105, 0.07)], 8, 2, smooth=False)

    # Scrolled bronze bracket arm extending along +X
    arm_pts = [
        Vector((0.05, 0.0, 2.88)),
        Vector((0.26, 0.0, 3.04)),
        Vector((0.54, 0.0, 3.08)),
        Vector((0.76, 0.0, 2.98)),
    ]
    nf.bm_add_tube(bm, arm_pts, [0.036, 0.030, 0.026, 0.024], 6, 3)
    # Lower decorative scroll brace
    brace_pts = [
        Vector((0.07, 0.0, 2.38)),
        Vector((0.22, 0.0, 2.58)),
        Vector((0.40, 0.0, 2.84)),
        Vector((0.52, 0.0, 3.04)),
    ]
    nf.bm_add_tube(bm, brace_pts, [0.024, 0.022, 0.022, 0.020], 6, 3)
    # Chain drop to lantern
    nf.bm_add_tube(bm, [Vector((0.76, 0.0, 2.98)), Vector((0.76, 0.0, 2.74))], [0.015, 0.015], 5, 2)

    # Pierced Roman bronze oil lantern with warm glowing core
    lx, lz = 0.76, 2.26
    # Dome hood + finial
    hf.bm_add_lathe(bm, Vector((lx, 0.0, lz + 0.34)), [(0.23, 0.0), (0.19, 0.08), (0.09, 0.15), (0.03, 0.21)], 8, 3, smooth=False)
    # Oil reservoir dish bottom
    hf.bm_add_lathe(bm, Vector((lx, 0.0, lz - 0.06)), [(0.04, 0.0), (0.18, 0.06), (0.21, 0.12), (0.16, 0.14)], 8, 3, smooth=False)
    # 4 corner bronze cage struts
    for k in range(4):
        ang = k * math.pi * 0.5 + 0.785
        cx, cy = lx + math.cos(ang) * 0.165, math.sin(ang) * 0.165
        nf.bm_add_tube(bm, [Vector((cx, cy, lz + 0.07)), Vector((cx, cy, lz + 0.35))], [0.016, 0.016], 5, 4)
    # Glowing translucent horn/flame core (`lamp_flame`!)
    hf.bm_add_lathe(bm, Vector((lx, 0.0, lz + 0.08)), [(0.11, 0.0), (0.145, 0.09), (0.145, 0.22), (0.10, 0.28)], 10, 5, smooth=True)

    nf.bm_add_moss_pillow(bm, Vector((-0.24, 0.22, 0.03)), 0.20, 0.15, 0.07, 6, rng, subdiv=1)
    nf.link_bm("Roman_Lamp_Post", bm, mats, col)


def build_bollard_cippus(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """3. Iconic Colosseum & Forum carved travertine cippus stone bollard with bronze ring & moss."""
    rng = random.Random(403)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],  # 0
        pal["stone_honey"],       # 1
        pal["bronze_aged"],       # 2
        pal["moss_mid"],          # 3
        pal["foliage_grass_mid"], # 4
    ]
    # Stepped plinth + tapered stone shaft + chamfered crown
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.10)), (0.64, 0.56, 0.26), 1, bevel=0.025)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.72)), (0.48, 0.42, 1.06), 0, bevel=0.032)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 1.29)), (0.54, 0.48, 0.11), 1, bevel=0.024)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 1.40)), (0.42, 0.36, 0.12), 0, bevel=0.035)
    # Bronze mooring ring on front (+Y) & back (-Y) faces (historically held Colosseum velarium ropes/barriers!)
    for sy in (-0.23, 0.23):
        hf.bm_add_box(bm, Vector((0.0, sy, 0.94)), (0.12, 0.05, 0.12), 2, bevel=0.012)
        ring_pts = [
            Vector((math.cos(a) * 0.085, sy + (0.04 if sy > 0 else -0.04), 0.86 + math.sin(a) * 0.085))
            for a in [i * math.tau / 10.0 for i in range(11)]
        ]
        nf.bm_add_tube(bm, ring_pts, [0.016] * len(ring_pts), 5, 2, cap_top=False)
    nf.bm_add_moss_pillow(bm, Vector((-0.26, -0.22, 0.03)), 0.21, 0.16, 0.08, 3, rng, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((0.24, 0.20, 0.03)), 0.18, 0.15, 0.06, 3, rng, subdiv=1)
    for _ in range(5):
        nf.bm_add_blade(bm, Vector((rng.uniform(-0.34, 0.34), rng.uniform(-0.30, 0.30), 0.0)), rng.uniform(0, math.tau), rng.uniform(0.16, 0.28), 0.06, 0.025, 4)
    nf.link_bm("Bollard_Cippus_Roman", bm, mats, col)


def build_shop_awning(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """4. Projecting Roman street shopfront sun-awning (velum) with striped linen & hanging wares."""
    rng = random.Random(404)
    bm = bmesh.new()
    mats = [
        pal["timber_oak"],     # 0
        pal["timber_dark"],    # 1
        pal["linen_cream"],    # 2
        pal["linen_madder"],   # 3
        pal["linen_ochre"],    # 4
        pal["clay_amphora"],   # 5
        pal["hemp_rope"],      # 6
        pal["foliage_ivy_mid"],# 7
    ]
    W = 3.50
    D = 2.15
    # Two stout front timber posts + back wall ledger beam with grounded wall-corbel knee braces & >=2.55m clearance!
    for sx in (-W * 0.47, W * 0.47):
        hf.bm_add_box(bm, Vector((sx, D * 0.44, 1.38)), (0.11, 0.11, 2.82), 1, bevel=0.014)
        # Wall-mounted rear vertical ledger cleat & knee brace connecting front post cleanly up to side rafter
        hf.bm_add_box(bm, Vector((sx, -D * 0.45, 2.74)), (0.11, 0.12, 0.68), 1, bevel=0.012)
        nf.bm_add_tube(bm, [Vector((sx, D * 0.44, 2.28)), Vector((sx, D * 0.08, 2.94))], [0.042, 0.042], 6, 0)
        # Side rafter (rear 3.24 -> front 2.74)
        nf.bm_add_tube(bm, [Vector((sx, -D * 0.46, 3.24)), Vector((sx, D * 0.48, 2.74))], [0.048, 0.044], 6, 0)
    # Front eave pole & rear ridge ledger
    hf.bm_add_box(bm, Vector((0.0, D * 0.46, 2.75)), (W + 0.16, 0.09, 0.09), 0, bevel=0.012)
    hf.bm_add_box(bm, Vector((0.0, -D * 0.45, 3.24)), (W + 0.12, 0.10, 0.11), 1, bevel=0.012)

    # Multi-stripe softly sagging solid two-sided Roman velum linen roof panels (alternating cream / madder / ochre)
    stripes = 7
    sw = W / stripes
    for k in range(stripes):
        x0 = -W * 0.5 + k * sw
        x1 = x0 + sw
        mat_s = 3 if k % 2 == 0 else (2 if k % 4 == 1 else 4)
        top_g: list[list[bmesh.types.BMVert]] = []
        bot_g: list[list[bmesh.types.BMVert]] = []
        for iv in range(6):
            tv = iv / 5.0
            y = -D * 0.45 + tv * (D * 0.94)
            z_lin = 3.26 + (2.78 - 3.26) * tv
            sag = -math.sin(tv * math.pi) * 0.12
            top_g.append([
                bm.verts.new(Vector((x0, y, z_lin + sag + 0.015))),
                bm.verts.new(Vector(((x0 + x1) * 0.5, y, z_lin + sag - 0.010))),
                bm.verts.new(Vector((x1, y, z_lin + sag + 0.015))),
            ])
            bot_g.append([
                bm.verts.new(Vector((x0, y, z_lin + sag - 0.015))),
                bm.verts.new(Vector(((x0 + x1) * 0.5, y, z_lin + sag - 0.040))),
                bm.verts.new(Vector((x1, y, z_lin + sag - 0.015))),
            ])
        for iv in range(5):
            for iu in range(2):
                ft = bm.faces.new((top_g[iv][iu], top_g[iv + 1][iu], top_g[iv + 1][iu + 1], top_g[iv][iu + 1]))
                ft.material_index = mat_s
                ft.smooth = True
                fb = bm.faces.new((bot_g[iv][iu], bot_g[iv][iu + 1], bot_g[iv + 1][iu + 1], bot_g[iv + 1][iu]))
                fb.material_index = mat_s
                fb.smooth = True
        # Scalloped front valance flap per stripe (bottom z=2.50 -> 2.75m+ scaled!)
        _bm_add_curtain_sheet(
            bm,
            Vector((x0, D * 0.49, 2.78)),
            Vector((x1, D * 0.49, 2.78)),
            0.28,
            mat_s,
            segs_u=3,
            segs_v=2,
            sag_out=0.03,
            wave_amp=0.018,
        )

    # Hanging terracotta jugs & dried herb bundles tucked high under eave (>=2.32m raw -> >=2.55m scaled!)
    for hx, kind in ((-1.15, "jug"), (-0.52, "herb"), (0.48, "herb"), (1.12, "jug")):
        nf.bm_add_tube(bm, [Vector((hx, D * 0.40, 2.74)), Vector((hx, D * 0.40, 2.54))], [0.011, 0.011], 5, 6)
        if kind == "jug":
            hf.bm_add_lathe(bm, Vector((hx, D * 0.40, 2.30)), [(0.045, 0.0), (0.095, 0.08), (0.085, 0.16), (0.04, 0.22), (0.055, 0.25)], 10, 5, smooth=True)
        else:
            for j in range(3):
                _bm_add_sphere(bm, Vector((hx + rng.uniform(-0.06, 0.06), D * 0.40 + rng.uniform(-0.04, 0.04), 2.50 - j * 0.06)), (0.08, 0.065, 0.09), 7, subdiv=1)

    nf.link_bm("Shop_Awning_Velum_Roman", bm, mats, col)


def build_thermopolium_counter(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """5. Authentic Pompeii/Rome L-shaped marble thermopolium hot-food counter with sunken dolia & bread."""
    rng = random.Random(405)
    bm = bmesh.new()
    mats = [
        pal["marble_ivory"],    # 0
        pal["marble_porphyry"], # 1
        pal["plaster_ochre"],   # 2
        pal["clay_terra"],      # 3
        pal["clay_amphora"],    # 4
        pal["timber_oak"],      # 5
        pal["bread_crust"],     # 6
        pal["cheese_cream"],    # 7
        pal["bronze_aged"],     # 8
        pal["moss_mid"],        # 9
        pal["charcoal_bed"],    # 10 (dark recessed pot interiors!)
    ]
    # L-shaped stucco masonry counter body with recessed plinth & porphyry marble inset panels
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.46)), (2.46, 0.86, 0.96), 2, bevel=0.025)
    hf.bm_add_box(bm, Vector((-0.94, 0.66, 0.46)), (0.62, 0.64, 0.96), 2, bevel=0.025)
    # Marble slab counter top (thick overhanging honed slabs)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.96)), (2.56, 0.94, 0.09), 0, bevel=0.018)
    hf.bm_add_box(bm, Vector((-0.94, 0.66, 0.96)), (0.68, 0.68, 0.09), 0, bevel=0.018)
    # Decorative polychrome porphyry & marble crustae inlays on unobstructed front face + L-wing front!
    for ix in (-0.30, 0.28, 0.86):
        hf.bm_add_box(bm, Vector((ix, 0.435, 0.50)), (0.44, 0.03, 0.52), 1 if int(abs(ix * 10)) % 2 == 0 else 0, bevel=0.008)
    hf.bm_add_box(bm, Vector((-0.94, 0.985, 0.50)), (0.44, 0.03, 0.52), 1, bevel=0.008)

    # 4 sunken terracotta dolia rims protruding slightly through the marble counter + dark stew recesses + lids
    dolium_rim = [(0.19, 0.0), (0.22, 0.035), (0.18, 0.065), (0.14, 0.055)]
    for dx, dy in ((-0.74, -0.02), (-0.18, -0.02), (0.38, -0.02), (-0.94, 0.66)):
        hf.bm_add_lathe(bm, Vector((dx, dy, 0.98)), dolium_rim, 14, 3, smooth=True)
        hf.bm_add_lathe(bm, Vector((dx, dy, 1.01)), [(0.15, 0.0), (0.15, 0.015)], 12, 10, smooth=False)
        # Soup/stew dark interior or wooden lid half-ajar
        if dx > 0:
            hf.bm_add_lathe(bm, Vector((dx + 0.05, dy + 0.03, 1.045)), [(0.17, 0.0), (0.17, 0.028), (0.04, 0.05)], 12, 5, rot=(0.08, -0.14, 0.2), smooth=False)
        else:
            # Bronze ladle sticking out of pot
            nf.bm_add_tube(bm, [Vector((dx, dy, 0.99)), Vector((dx + 0.14, dy - 0.10, 1.24))], [0.012, 0.010], 5, 8)

    # Stepped marble display riser at right end with panis quadratus bread loaves & cheese wheel
    hf.bm_add_box(bm, Vector((0.92, -0.12, 1.12)), (0.58, 0.42, 0.24), 0, bevel=0.016)
    for bx, by, bz in ((0.78, -0.10, 1.27), (1.02, -0.14, 1.27), (0.90, -0.12, 1.37)):
        _bm_add_sphere(bm, Vector((bx, by, bz)), (0.13, 0.12, 0.065), 6, subdiv=2)
    # Cheese wheel + wine jug on counter
    hf.bm_add_lathe(bm, Vector((0.88, 0.24, 1.005)), [(0.13, 0.0), (0.13, 0.075), (0.12, 0.085)], 14, 7, smooth=True)
    hf.bm_add_lathe(bm, Vector((0.12, 0.26, 1.005)), [(0.06, 0.0), (0.10, 0.10), (0.09, 0.22), (0.04, 0.30), (0.065, 0.34)], 12, 4, smooth=True)
    # Standing wine amphora nestled beside the counter
    hf.bm_add_amphora(bm, Vector((1.44, 0.08, 0.0)), 4, 5, rot=(0.05, -0.06, 0.4), style="dressel24", scale=0.95)
    nf.bm_add_moss_pillow(bm, Vector((-1.28, 0.36, 0.03)), 0.20, 0.15, 0.06, 9, rng, subdiv=1)
    nf.link_bm("Thermopolium_Counter_Roman", bm, mats, col)


def build_produce_baskets(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """6. Clustered woven wicker market baskets overflowing with figs, pomegranates, bread & folded cloth."""
    rng = random.Random(406)
    bm = bmesh.new()
    mats = [
        pal["wicker_gold"],    # 0
        pal["timber_oak"],     # 1
        pal["fig_purple"],     # 2
        pal["pomegranate"],    # 3
        pal["olive_fruit"],    # 4
        pal["bread_crust"],    # 5
        pal["linen_madder"],   # 6
        pal["linen_ochre"],    # 7
        pal["linen_indigo"],   # 8
        pal["clay_warm"],      # 9
    ]
    # Low plank pallet crate at back left
    hf.bm_add_box(bm, Vector((-0.44, -0.24, 0.22)), (0.96, 0.62, 0.44), 1, rot=(0.0, 0.0, 0.12), bevel=0.016)
    # 3 rolled bolts of dyed Roman wool/linen cloth stacked atop crate
    for k, (ox, oz, mat_c) in enumerate(((-0.24, 0.51, 6), (0.08, 0.51, 7), (-0.08, 0.68, 8))):
        hf.bm_add_lathe(bm, Vector((-0.44 + ox, -0.24, oz)), [(0.11, -0.32), (0.115, 0.0), (0.11, 0.32)], 12, mat_c, rot=(math.pi * 0.5, 0.0, 0.12 + k * 0.08), smooth=True)

    # 4 bulging woven wicker baskets in an organic cluster
    baskets = [
        (Vector((0.46, 0.06, 0.0)), 0.34, 0.44, 2, (0.0, 0.0, 0.0)),     # figs
        (Vector((-0.06, 0.38, 0.0)), 0.30, 0.36, 3, (0.0, 0.0, 0.4)),    # pomegranates
        (Vector((0.52, -0.44, 0.0)), 0.28, 0.34, 4, (0.0, 0.0, -0.2)),   # olives
        (Vector((-0.64, 0.38, 0.0)), 0.32, 0.32, 5, (0.08, -0.05, 0.7)), # golden loaves
    ]
    for pos, r, h, fruit_mat, rot in baskets:
        prof = [
            (r * 0.76, 0.0), (r * 0.94, h * 0.28), (r * 1.02, h * 0.68),
            (r * 1.08, h * 0.94), (r * 1.04, h), (r * 0.90, h * 0.92),
        ]
        hf.bm_add_lathe(bm, pos, prof, 14, 0, rot=rot, smooth=True)
        # Mound of overflowing fruit / loaves
        count = 5 if fruit_mat == 5 else 11
        for k in range(count):
            a = rng.uniform(0.0, math.tau)
            rr = rng.uniform(0.0, r * 0.68)
            fz = h * 0.90 + (1.0 - rr / max(r, 0.01)) * 0.14 + rng.uniform(-0.02, 0.03)
            fr = (0.11, 0.10, 0.06) if fruit_mat == 5 else (0.065, 0.060, 0.062)
            _bm_add_sphere(bm, pos + Vector((math.cos(a) * rr, math.sin(a) * rr, fz)), fr, fruit_mat, subdiv=1)
    # Small terracotta spice bowl beside front basket
    hf.bm_add_lathe(bm, Vector((0.20, 0.56, 0.0)), [(0.08, 0.0), (0.15, 0.09), (0.16, 0.16), (0.13, 0.15)], 12, 9, smooth=True)
    nf.link_bm("Produce_Baskets_Roman", bm, mats, col)


def build_dolium_jars(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """7. Trio of massive bulbous Roman terracotta dolia wine/oil vats with oak lids & leaning amphorae."""
    bm = bmesh.new()
    mats = [
        pal["clay_terra"],    # 0
        pal["clay_amphora"],  # 1
        pal["clay_warm"],     # 2
        pal["timber_dark"],   # 3
        pal["timber_oak"],    # 4
        pal["iron_forged"],   # 5
        pal["hemp_rope"],     # 6
    ]
    # Heavy oak dunnage skid rails aligned cleanly beneath all 3 dolia (zero floating vats!)
    hf.bm_add_box(bm, Vector((0.0, -0.34, 0.045)), (2.10, 0.16, 0.09), 3, bevel=0.015)
    hf.bm_add_box(bm, Vector((0.0, 0.08, 0.045)), (2.10, 0.16, 0.09), 3, bevel=0.015)
    hf.bm_add_box(bm, Vector((0.0, 0.52, 0.045)), (1.40, 0.16, 0.09), 3, bevel=0.015)

    dolium_prof = [
        (0.24, 0.0), (0.44, 0.18), (0.56, 0.44), (0.54, 0.72),
        (0.42, 0.92), (0.31, 1.02), (0.39, 1.08), (0.37, 1.13), (0.28, 1.08),
    ]
    vats = [
        (Vector((-0.56, -0.13, 0.075)), 1.00, 0, True),
        (Vector((0.52, -0.15, 0.075)), 0.88, 1, True),
        (Vector((0.04, 0.44, 0.075)), 0.76, 2, False),
    ]
    for pos, sc, mat_i, lidded in vats:
        scaled = [(r * sc, z * sc) for r, z in dolium_prof]
        hf.bm_add_lathe(bm, pos, scaled, 16, mat_i, smooth=True)
        # Forged repair band around widest belly
        hf.bm_add_lathe(bm, pos + Vector((0.0, 0.0, 0.50 * sc)), [(0.565 * sc, 0.0), (0.572 * sc, 0.045 * sc), (0.565 * sc, 0.09 * sc)], 16, 5, smooth=True)
        if lidded:
            lid_z = pos.z + 1.11 * sc
            hf.bm_add_lathe(bm, Vector((pos.x, pos.y, lid_z)), [(0.36 * sc, 0.0), (0.36 * sc, 0.04 * sc), (0.08 * sc, 0.14 * sc)], 12, 4, smooth=False)
            hf.bm_add_box(bm, Vector((pos.x, pos.y, lid_z + 0.14 * sc)), (0.16 * sc, 0.06 * sc, 0.05 * sc), 3, bevel=0.01)

    # Leaning Dressel-2/4 wine amphora & coiled rope
    hf.bm_add_amphora(bm, Vector((-1.04, 0.44, 0.02)), 1, 4, rot=(0.20, 0.16, -0.5), style="dressel24", scale=0.92)
    hf.bm_add_lathe(bm, Vector((0.92, 0.34, 0.0)), [(0.16, 0.0), (0.22, 0.05), (0.20, 0.12), (0.14, 0.15)], 12, 6, smooth=True)
    nf.link_bm("Dolium_Jars_Roman", bm, mats, col)


def build_urn_olive(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """8. Grand fluted marble/travertine Roman civic urn planter overflowing with gnarled olive/laurel & ivy."""
    rng = random.Random(408)
    bm = bmesh.new()
    mats = [
        pal["marble_ivory"],          # 0
        pal["stone_travertine"],      # 1
        pal["bark_warm"],             # 2
        pal["foliage_sage_mid"],      # 3
        pal["foliage_ivy_mid"],       # 4
        pal["foliage_ivy_tip"],       # 5
        pal["foliage_blossom_cream"], # 6
        pal["moss_mid"],              # 7
    ]
    # Stepped square travertine pedestal
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.12)), (0.96, 0.96, 0.28), 1, bevel=0.028)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.44)), (0.76, 0.76, 0.44), 0, bevel=0.024)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.70)), (0.86, 0.86, 0.11), 1, bevel=0.022)

    # Classical Medici/krater urn profile
    urn_prof = [
        (0.28, 0.0), (0.31, 0.06), (0.18, 0.14), (0.15, 0.24),
        (0.32, 0.36), (0.48, 0.56), (0.50, 0.74), (0.45, 0.84),
        (0.54, 0.92), (0.52, 0.98), (0.42, 0.92),
    ]
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 0.74)), urn_prof, 16, 0, smooth=True)
    # Twin scrolled urn handles
    for side in (-1.0, 1.0):
        h_pts = [
            Vector((side * 0.42, 0.0, 1.16)),
            Vector((side * 0.58, 0.0, 1.32)),
            Vector((side * 0.56, 0.0, 1.54)),
            Vector((side * 0.46, 0.0, 1.62)),
        ]
        nf.bm_add_tube(bm, h_pts, [0.036, 0.032, 0.028, 0.030], 6, 1)

    # Gnarled dwarf olive trunk & secondary branching twigs with discrete 3D olive leaves (zero sphere balls!)
    nf.bm_add_tube(bm, [Vector((0.0, 0.0, 1.56)), Vector((0.04, -0.02, 1.84)), Vector((-0.03, 0.03, 2.08))], [0.065, 0.052, 0.036], 7, 2)
    boughs = [
        (Vector((0.02, 0.0, 1.90)), Vector((0.38, 0.20, 2.26))),
        (Vector((-0.02, 0.02, 1.94)), Vector((-0.40, 0.14, 2.30))),
        (Vector((0.0, -0.02, 1.98)), Vector((0.14, -0.38, 2.24))),
        (Vector((-0.02, 0.02, 2.04)), Vector((-0.16, 0.35, 2.42))),
        (Vector((0.0, 0.0, 2.06)), Vector((0.05, 0.02, 2.54))),
        (Vector((0.01, -0.01, 2.02)), Vector((-0.26, -0.26, 2.34))),
    ]
    for bi, (p0, p1) in enumerate(boughs):
        mid = (p0 + p1) * 0.5 + Vector((0.0, 0.0, 0.06))
        nf.bm_add_tube(bm, [p0, mid, p1], [0.030, 0.020, 0.011], 6, 2)
        # 2 fine woody sub-twigs per bough + 18 discrete 3D elliptic olive leaves fanning organically
        for sub in range(2):
            sub_dir = Vector((rng.uniform(-0.22, 0.22), rng.uniform(-0.22, 0.22), rng.uniform(0.08, 0.22)))
            tip = p1 + sub_dir
            nf.bm_add_tube(bm, [mid.lerp(p1, 0.65), tip], [0.013, 0.006], 4, 2)
            for k in range(10):
                az = (k / 10.0) * math.tau + rng.uniform(-0.35, 0.35)
                elev = rng.uniform(-0.15, 0.82)
                ldir = Vector((math.cos(az) * math.cos(elev), math.sin(az) * math.cos(elev), math.sin(elev))).normalized()
                lpos = p1.lerp(tip, rng.uniform(0.15, 1.0)) + ldir * rng.uniform(0.02, 0.10)
                lnrm = (ldir + Vector((0.0, 0.0, 0.90))).normalized()
                m_leaf = 3 if lpos.z < 2.52 else (4 if lpos.z < 2.66 else 5)
                nf.bm_add_cordate_leaf(bm, lpos, ldir, lnrm, rng.uniform(0.14, 0.23), m_leaf, three_lobed=False)

    # Crooked trailing woody ivy stems with discrete 3D cordate leaves & 5-petal cream blossoms cascading over urn rim
    for k in range(6):
        ang = k * (math.tau / 6.0) + rng.uniform(-0.22, 0.22)
        ca, sa = math.cos(ang), math.sin(ang)
        out_n = Vector((ca, sa, 0.18)).normalized()
        t_pts = [
            Vector((ca * 0.40, sa * 0.40, 1.66)),
            Vector((ca * 0.54, sa * 0.54, 1.56)),
            Vector((ca * 0.53 + rng.uniform(-0.05, 0.05), sa * 0.53 + rng.uniform(-0.05, 0.05), 1.34)),
            Vector((ca * 0.47 + rng.uniform(-0.06, 0.06), sa * 0.47 + rng.uniform(-0.06, 0.06), 1.08)),
        ]
        nf.bm_add_tube(bm, t_pts, [0.015, 0.012, 0.009, 0.006], 5, 2)
        for p_idx in range(1, len(t_pts)):
            for _ in range(3):
                p_l = t_pts[p_idx - 1].lerp(t_pts[p_idx], rng.uniform(0.25, 0.95)) + out_n * 0.014
                ldir = Vector((ca * 0.35 + rng.uniform(-0.45, 0.45), sa * 0.35 + rng.uniform(-0.45, 0.45), rng.uniform(-0.85, -0.25))).normalized()
                nf.bm_add_cordate_leaf(bm, p_l, ldir, out_n, rng.uniform(0.10, 0.15), 4 if p_idx < 3 else 5, three_lobed=True)
        if k % 2 == 0:
            nf.bm_add_cupped_blossom(bm, Vector((ca * 0.45, sa * 0.45, 1.71)), Vector((ca * 0.4, sa * 0.4, 0.92)), 0.068, 5, 6, 5, cup_depth=0.26, spin=rng.uniform(0.0, math.tau))

    nf.bm_add_moss_pillow(bm, Vector((0.46, -0.44, 0.03)), 0.24, 0.18, 0.08, 7, rng, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((-0.44, 0.42, 0.03)), 0.22, 0.17, 0.07, 7, rng, subdiv=1)
    nf.link_bm("Urn_Olive_Civic_Roman", bm, mats, col)


def build_exedra_bench(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """9. Grand gently curved Roman carved travertine schola/exedra stone bench with lion-paw ends & moss."""
    rng = random.Random(409)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],  # 0
        pal["marble_ivory"],      # 1
        pal["stone_honey"],       # 2
        pal["moss_mid"],          # 3
        pal["foliage_grass_mid"], # 4
    ]
    # Gently curved 5-segment carved stone bench spanning ~3.2m
    segs = 5
    arc_r = 4.6
    half_ang = 0.35
    for k in range(segs):
        a0 = -half_ang + (k / segs) * (2.0 * half_ang)
        a1 = -half_ang + ((k + 1) / segs) * (2.0 * half_ang)
        am = 0.5 * (a0 + a1)
        seg_len = arc_r * (a1 - a0) + 0.04
        cx = math.sin(am) * arc_r
        cy = (math.cos(am) - 1.0) * arc_r
        # Main seat slab
        hf.bm_add_box(bm, Vector((cx, cy, 0.50)), (seg_len, 0.68, 0.12), 1, rot=(0.0, 0.0, -am), bevel=0.022)
        # Under-seat molding apron
        hf.bm_add_box(bm, Vector((cx, cy, 0.41)), (seg_len * 0.96, 0.56, 0.08), 0, rot=(0.0, 0.0, -am), bevel=0.015)
        # Low carved backrest rail offset strictly along radial normal (-sin(am), -cos(am))
        bx = cx - math.sin(am) * 0.28
        by = cy - math.cos(am) * 0.28
        hf.bm_add_box(bm, Vector((bx, by, 0.74)), (seg_len, 0.14, 0.38), 0, rot=(0.0, 0.0, -am), bevel=0.02)
        hf.bm_add_box(bm, Vector((bx, by, 0.95)), (seg_len + 0.02, 0.20, 0.07), 1, rot=(0.0, 0.0, -am), bevel=0.016)

    # 3 carved lion-paw / scroll stone leg pedestals (left, center, right)
    for am in (-half_ang + 0.04, 0.0, half_ang - 0.04):
        cx = math.sin(am) * arc_r
        cy = (math.cos(am) - 1.0) * arc_r
        hf.bm_add_box(bm, Vector((cx, cy, 0.20)), (0.26, 0.66, 0.44), 2, rot=(0.0, 0.0, -am), bevel=0.03)
        hf.bm_add_box(bm, Vector((cx + math.sin(am) * 0.32, cy + math.cos(am) * 0.32, 0.10)), (0.30, 0.16, 0.20), 0, rot=(0.0, 0.0, -am), bevel=0.03)

    # Armrest scroll volutes at both outer ends
    for side in (-1.0, 1.0):
        am = side * half_ang
        cx = math.sin(am) * arc_r
        cy = (math.cos(am) - 1.0) * arc_r
        hf.bm_add_box(bm, Vector((cx, cy, 0.68)), (0.18, 0.64, 0.28), 1, rot=(0.0, 0.0, -am), bevel=0.03)

    nf.bm_add_moss_pillow(bm, Vector((-1.42, -0.34, 0.03)), 0.28, 0.20, 0.09, 3, rng, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((1.36, -0.32, 0.03)), 0.26, 0.18, 0.08, 3, rng, subdiv=1)
    for _ in range(7):
        nf.bm_add_blade(bm, Vector((rng.uniform(-1.5, 1.5), rng.uniform(-0.55, 0.22), 0.0)), rng.uniform(0, math.tau), rng.uniform(0.16, 0.30), 0.07, 0.025, 4)
    nf.link_bm("Exedra_Bench_Roman", bm, mats, col)


def build_banner_standard(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """10. Ceremonial crimson-and-gold Roman vexillum civic banner standard on travertine socket."""
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"], # 0
        pal["timber_dark"],      # 1
        pal["bronze_gilt"],      # 2
        pal["linen_crimson"],    # 3
        pal["linen_gold"],       # 4
        pal["hemp_rope"],        # 5
    ]
    # Carved travertine pedestal socket
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.20)), (0.64, 0.64, 0.46), 0, bevel=0.03)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.48)), (0.48, 0.48, 0.16), 0, bevel=0.025)
    # Tall fluted cedar mast + bronze collar bands + gilded spear/laurel finial
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 0.52)), [(0.075, 0.0), (0.065, 2.2), (0.055, 4.15), (0.03, 4.25)], 10, 1, smooth=True)
    for hz in (0.95, 2.35, 3.85):
        hf.bm_add_lathe(bm, Vector((0.0, 0.0, hz)), [(0.072, 0.0), (0.082, 0.035), (0.072, 0.07)], 10, 2, smooth=True)
    # Gilded imperial finial orb + spear tip
    _bm_add_sphere(bm, Vector((0.0, 0.0, 4.34)), (0.11, 0.11, 0.11), 2, subdiv=2)
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 4.44)), [(0.04, 0.0), (0.09, 0.14), (0.01, 0.38)], 8, 2, smooth=True)

    # Gilded horizontal crossbar at z = 3.92
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 3.92)), [(0.032, -0.78), (0.036, 0.0), (0.032, 0.78)], 8, 2, rot=(0.0, math.pi * 0.5, 0.0), smooth=True)
    for sx in (-0.82, 0.82):
        _bm_add_sphere(bm, Vector((sx, 0.0, 3.92)), (0.055, 0.055, 0.055), 2, subdiv=1)

    # Rippling crimson vexillum cloth banner + gold trim border & proud bronze-gilt eagle/wreath emblem (zero Z-fighting!)
    _bm_add_curtain_sheet(bm, Vector((-0.66, 0.06, 3.90)), Vector((0.66, 0.06, 3.90)), 1.95, 3, segs_u=8, segs_v=6, sag_out=0.14, wave_amp=0.05)
    # Lower gold fringe hanging cleanly from crimson hem (y=0.06 + bottom sag=0.0)
    _bm_add_curtain_sheet(bm, Vector((-0.66, 0.06, 1.97)), Vector((0.66, 0.06, 1.97)), 0.24, 4, segs_u=8, segs_v=2, sag_out=0.06, wave_amp=0.04)
    # Raised gold central medallion band floating +0.025m proud of banner midpoint (y=0.06 + 0.14 = 0.20 -> 0.235)
    hf.bm_add_lathe(bm, Vector((0.0, 0.225, 2.94)), [(0.24, -0.012), (0.25, 0.0), (0.24, 0.012)], 12, 2, rot=(math.pi * 0.5, 0.0, 0.0), smooth=True)
    # Hanging tie-cords from crossbar ends
    for sx in (-0.70, 0.70):
        nf.bm_add_tube(bm, [Vector((sx, 0.0, 3.90)), Vector((sx * 1.05, 0.08, 3.15))], [0.015, 0.012], 5, 5)
        _bm_add_sphere(bm, Vector((sx * 1.05, 0.08, 3.12)), (0.042, 0.042, 0.065), 4, subdiv=1)
    nf.link_bm("Banner_Standard_Roman", bm, mats, col)


def build_noticeboard_album(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """11. Roman public civic noticeboard (album) with oak posts, terracotta roof hood & dipinti edicts."""
    rng = random.Random(411)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"], # 0
        pal["timber_dark"],      # 1
        pal["timber_oak"],       # 2
        pal["plaster_cream"],    # 3
        pal["clay_terra"],       # 4
        pal["paint_madder"],     # 5 (non-billowing painted dipinti edicts!)
        pal["paint_ochre"],      # 6 (non-billowing painted dipinti edicts!)
        pal["moss_mid"],         # 7
    ]
    # Stone post plinths & oak frame posts
    for sx in (-1.02, 1.02):
        hf.bm_add_box(bm, Vector((sx, 0.0, 0.14)), (0.34, 0.34, 0.32), 0, bevel=0.02)
        hf.bm_add_box(bm, Vector((sx, 0.0, 1.18)), (0.13, 0.13, 1.98), 1, bevel=0.014)
        # Diagonal top strut
        nf.bm_add_tube(bm, [Vector((sx, 0.0, 1.62)), Vector((sx * 0.74, 0.0, 2.02))], [0.035, 0.035], 6, 2)
    # Recessed limewashed noticeboard panel (both sides readable!)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 1.38)), (1.96, 0.14, 1.10), 2, bevel=0.016)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 1.38)), (1.78, 0.16, 0.92), 3, bevel=0.008)
    # Painted red-ochre dipinti edict strips & parchment notices on front & back
    for sy in (-0.085, 0.085):
        hf.bm_add_box(bm, Vector((-0.44, sy, 1.54)), (0.64, 0.018, 0.24), 5, bevel=0.003)
        hf.bm_add_box(bm, Vector((0.40, sy, 1.50)), (0.58, 0.018, 0.34), 6, bevel=0.003)
        hf.bm_add_box(bm, Vector((-0.34, sy, 1.16)), (0.78, 0.018, 0.22), 6, bevel=0.003)
        hf.bm_add_box(bm, Vector((0.46, sy, 1.14)), (0.48, 0.018, 0.20), 5, bevel=0.003)
    # Pitched terracotta gable roof hood protecting the notices from rain (proper /\ slope!)
    hf.bm_add_box(bm, Vector((0.0, -0.22, 2.16)), (2.42, 0.56, 0.09), 4, rot=(0.38, 0.0, 0.0), bevel=0.014)
    hf.bm_add_box(bm, Vector((0.0, 0.22, 2.16)), (2.42, 0.56, 0.09), 4, rot=(-0.38, 0.0, 0.0), bevel=0.014)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 2.28)), (2.46, 0.14, 0.10), 4, bevel=0.02)
    nf.bm_add_moss_pillow(bm, Vector((-1.08, 0.18, 0.03)), 0.22, 0.16, 0.07, 7, rng, subdiv=1)
    nf.link_bm("Noticeboard_Album_Roman", bm, mats, col)


def build_votive_altar(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """12. Carved marble Roman ara votive altar on stepped plinth with festoon garland & glowing incense."""
    rng = random.Random(412)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],    # 0
        pal["marble_ivory"],        # 1
        pal["marble_vein"],         # 2
        pal["foliage_ivy_mid"],     # 3
        pal["foliage_blossom_rose"],# 4
        pal["bronze_gilt"],         # 5
        pal["lamp_ember"],          # 6
        pal["moss_mid"],            # 7
    ]
    # 2-step travertine plinth
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.10)), (1.36, 1.12, 0.24), 0, bevel=0.024)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.28)), (1.08, 0.88, 0.16), 2, bevel=0.02)
    # Carved marble altar die & projecting cornice
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.84)), (0.86, 0.68, 0.98), 1, bevel=0.024)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 1.38)), (1.04, 0.84, 0.13), 2, bevel=0.022)
    # Side carved volute bolsters (pulvini) on top
    for sx in (-0.38, 0.38):
        hf.bm_add_lathe(bm, Vector((sx, 0.0, 1.50)), [(0.11, -0.36), (0.12, 0.0), (0.11, 0.36)], 12, 1, rot=(math.pi * 0.5, 0.0, 0.0), smooth=True)
    # Sculpted festoon garland swag draped across front & back
    for sy in (-0.35, 0.35):
        g_pts = [
            Vector((-0.34, sy, 1.06)),
            Vector((-0.18, sy + (0.04 if sy > 0 else -0.04), 0.84)),
            Vector((0.0, sy + (0.05 if sy > 0 else -0.05), 0.78)),
            Vector((0.18, sy + (0.04 if sy > 0 else -0.04), 0.84)),
            Vector((0.34, sy, 1.06)),
        ]
        nf.bm_add_tube(bm, g_pts, [0.045, 0.062, 0.068, 0.062, 0.045], 7, 3)
        for p in g_pts[1:-1]:
            _bm_add_sphere(bm, p + Vector((0.0, 0.03 if sy > 0 else -0.03, 0.0)), (0.052, 0.045, 0.052), 4, subdiv=1)

    # Bronze focus dish (patera) + glowing incense embers
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 1.44)), [(0.14, 0.0), (0.24, 0.07), (0.26, 0.11), (0.20, 0.09)], 14, 5, smooth=True)
    _bm_add_sphere(bm, Vector((0.0, 0.0, 1.55)), (0.15, 0.15, 0.08), 6, subdiv=2)
    nf.bm_add_moss_pillow(bm, Vector((0.58, -0.46, 0.03)), 0.24, 0.18, 0.08, 7, rng, subdiv=1)
    nf.link_bm("Votive_Altar_Ara_Roman", bm, mats, col)


def build_roman_litter(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """13. Patrician Roman lectica sedan litter resting on wooden street trestles with silk curtains."""
    bm = bmesh.new()
    mats = [
        pal["walnut_polished"], # 0
        pal["timber_oak"],      # 1
        pal["linen_crimson"],   # 2 (swaying side curtains)
        pal["linen_gold"],      # 3 (bolster + swaying valance)
        pal["linen_cream"],     # 4
        pal["bronze_gilt"],     # 5
        pal["canopy_crimson"],  # 6 (rigid vaulted canopy roof — never detaches in cloth wind!)
        pal["canopy_gold"],     # 7 (rigid canopy crown trim)
    ]
    # Two wooden resting trestles
    for tx in (-0.82, 0.82):
        hf.bm_add_box(bm, Vector((tx, 0.0, 0.36)), (0.11, 1.24, 0.10), 1, bevel=0.012)
        for sy in (-0.48, 0.48):
            nf.bm_add_tube(bm, [Vector((tx, sy, 0.35)), Vector((tx, sy * 1.15, 0.0))], [0.04, 0.035], 6, 1)
    # Twin long turned walnut carrying poles along X
    for sy in (-0.54, 0.54):
        hf.bm_add_lathe(bm, Vector((0.0, sy, 0.45)), [(0.034, -1.68), (0.044, -0.95), (0.046, 0.0), (0.044, 0.95), (0.034, 1.68)], 10, 0, rot=(0.0, math.pi * 0.5, 0.0), smooth=True)
        for sx in (-1.70, 1.70):
            _bm_add_sphere(bm, Vector((sx, sy, 0.45)), (0.048, 0.048, 0.048), 5, subdiv=1)
    # Carved wooden couch bed & plush bolster mattress
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.54)), (1.92, 1.06, 0.16), 0, bevel=0.02)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.67)), (1.76, 0.94, 0.14), 4, bevel=0.045, smooth=True)
    hf.bm_add_lathe(bm, Vector((-0.68, 0.0, 0.78)), [(0.14, -0.40), (0.16, 0.0), (0.14, 0.40)], 10, 3, rot=(math.pi * 0.5, 0.0, 0.0), smooth=True)

    # 4 turned corner canopy posts + gently vaulted cloth canopy roof
    for sx in (-0.88, 0.88):
        for sy in (-0.46, 0.46):
            hf.bm_add_lathe(bm, Vector((sx, sy, 0.60)), [(0.038, 0.0), (0.032, 0.55), (0.036, 1.05)], 8, 0, smooth=True)
            _bm_add_sphere(bm, Vector((sx, sy, 1.78)), (0.05, 0.05, 0.06), 5, subdiv=1)
    # Vaulted crimson & gold rigid canopy roof (non-billowing canopy_* so roof stays locked to posts!)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 1.68)), (1.96, 1.08, 0.11), 6, bevel=0.04, smooth=True)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 1.76)), (1.64, 0.78, 0.09), 7, bevel=0.035, smooth=True)
    # Draped silk side curtains pulled partly open (valance offset +0.035m proud so zero coplanar Z-fighting!)
    for sy in (-0.48, 0.48):
        _bm_add_curtain_sheet(bm, Vector((-0.86, sy, 1.64)), Vector((-0.24, sy, 1.64)), 0.96, 2, segs_u=5, segs_v=4, sag_out=0.04 if sy > 0 else -0.04, wave_amp=0.025)
        _bm_add_curtain_sheet(bm, Vector((0.28, sy, 1.64)), Vector((0.86, sy, 1.64)), 0.96, 2, segs_u=5, segs_v=4, sag_out=0.04 if sy > 0 else -0.04, wave_amp=0.025)
        vy = sy + (0.038 if sy > 0 else -0.038)
        _bm_add_curtain_sheet(bm, Vector((-0.88, vy, 1.66)), Vector((0.88, vy, 1.66)), 0.20, 3, segs_u=8, segs_v=2, sag_out=0.03 if sy > 0 else -0.03, wave_amp=0.015)
    nf.link_bm("Roman_Lectica_Litter", bm, mats, col)


def build_artisan_bench(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """14. Roman craftsman heavy oak street workbench with leaning wagon wheel, planks, mallet & tools."""
    bm = bmesh.new()
    mats = [
        pal["timber_oak"],   # 0
        pal["timber_dark"],  # 1
        pal["timber_plank"], # 2
        pal["iron_forged"],  # 3
        pal["clay_amphora"], # 4
        pal["wicker_gold"],  # 5
    ]
    # Heavy mortised oak workbench table
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.84)), (2.18, 0.82, 0.11), 0, bevel=0.018)
    for sx in (-0.92, 0.92):
        for sy in (-0.30, 0.30):
            hf.bm_add_box(bm, Vector((sx, sy, 0.40)), (0.11, 0.11, 0.82), 1, bevel=0.012)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.26)), (1.76, 0.56, 0.06), 2, bevel=0.01)
    # Sawn pine boards stacked on lower shelf + tabletop
    for k in range(3):
        hf.bm_add_box(bm, Vector((-0.24 + k * 0.04, -0.08, 0.92 + k * 0.05)), (1.18, 0.24, 0.045), 2, rot=(0.0, 0.0, 0.06 * (k - 1)), bevel=0.008)
    # Carpenter mallet + forged iron chisel/tongs on bench
    hf.bm_add_box(bm, Vector((0.68, 0.14, 0.95)), (0.20, 0.11, 0.10), 1, rot=(0.0, 0.0, 0.45), bevel=0.014)
    nf.bm_add_tube(bm, [Vector((0.68, 0.14, 0.94)), Vector((0.46, 0.28, 0.93))], [0.022, 0.018], 6, 2)
    hf.bm_add_box(bm, Vector((0.52, -0.18, 0.91)), (0.36, 0.05, 0.025), 3, rot=(0.0, 0.0, -0.35), bevel=0.004)
    # Pitch pot on bench corner
    hf.bm_add_lathe(bm, Vector((-0.88, 0.20, 0.895)), [(0.08, 0.0), (0.12, 0.09), (0.10, 0.18), (0.08, 0.21)], 10, 4, smooth=True)
    # Leaning iron-bound wooden wagon wheel against right end of workbench
    wheel_c = Vector((1.22, 0.12, 0.52))
    w_rot = Euler((0.0, -0.24, 0.18), "XYZ").to_matrix().to_4x4()
    rim_pts = [wheel_c + (w_rot @ Vector((0.0, math.cos(a) * 0.48, math.sin(a) * 0.48))) for a in [i * math.tau / 14.0 for i in range(15)]]
    nf.bm_add_tube(bm, rim_pts, [0.042] * len(rim_pts), 6, 0, cap_top=False)
    iron_pts = [wheel_c + (w_rot @ Vector((0.0, math.cos(a) * 0.515, math.sin(a) * 0.515))) for a in [i * math.tau / 14.0 for i in range(15)]]
    nf.bm_add_tube(bm, iron_pts, [0.016] * len(iron_pts), 5, 3, cap_top=False)
    for k in range(8):
        a = k * (math.tau / 8.0)
        nf.bm_add_tube(bm, [wheel_c, wheel_c + (w_rot @ Vector((0.0, math.cos(a) * 0.46, math.sin(a) * 0.46)))], [0.026, 0.022], 5, 1)
    # Woven tool basket resting cleanly ON TOP of lower oak shelf (clear of shelf plank z=0.23..0.29!)
    hf.bm_add_lathe(bm, Vector((-0.52, 0.02, 0.29)), [(0.16, 0.0), (0.21, 0.18), (0.23, 0.30), (0.19, 0.28)], 12, 5, smooth=True)
    nf.link_bm("Artisan_Bench_Roman", bm, mats, col)


def build_flower_bed_stone(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """15. Travertine-curbed Roman plaza/courtyard flowerbed brimming with moss, poppies & lavender."""
    rng = random.Random(415)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],        # 0
        pal["stone_honey"],             # 1
        pal["soil_dark"],               # 2
        pal["moss_mid"],                # 3
        pal["moss_gold"],               # 4
        pal["foliage_ivy_mid"],         # 5
        pal["foliage_sage_mid"],        # 6
        pal["foliage_poppy_red"],       # 7
        pal["foliage_blossom_gold"],    # 8
        pal["foliage_blossom_lavender"],# 9
    ]
    W, D = 2.86, 1.46
    # Ashlar travertine curb blocks around the perimeter (broken into distinct stone stones!)
    for sx in (-1.05, -0.35, 0.35, 1.05):
        for sy in (-D * 0.46, D * 0.46):
            hf.bm_add_box(bm, Vector((sx, sy, 0.20)), (0.68, 0.20, 0.44), 0 if int(abs(sx * 10)) % 2 == 0 else 1, bevel=0.024)
    for sx in (-W * 0.46, W * 0.46):
        for sy in (-0.30, 0.30):
            hf.bm_add_box(bm, Vector((sx, sy, 0.20)), (0.20, 0.56, 0.44), 1, bevel=0.024)
    # Domed rich dark earth mound inside
    _bm_add_sphere(bm, Vector((0.0, 0.0, 0.26)), (W * 0.44, D * 0.40, 0.22), 2, subdiv=2)

    # Lush layered bryophyte moss + arched grass blades + 3D sculpted rosemary/acanthus leaf rosettes + cupped blossoms!
    for _ in range(11):
        px, py = rng.uniform(-1.10, 1.10), rng.uniform(-0.44, 0.44)
        nf.bm_add_moss_pillow(bm, Vector((px, py, 0.38)), rng.uniform(0.24, 0.40), rng.uniform(0.20, 0.32), rng.uniform(0.11, 0.18), 3 if rng.random() < 0.6 else 4, rng, subdiv=1)
    for k in range(42):
        px, py = rng.uniform(-1.16, 1.16), rng.uniform(-0.48, 0.48)
        az = rng.uniform(0.0, math.tau)
        nf.bm_add_blade(bm, Vector((px, py, 0.36)), az, rng.uniform(0.28, 0.54), rng.uniform(0.12, 0.24), rng.uniform(0.036, 0.054), 5 if k % 2 == 0 else 6)
    for k in range(56):
        px, py = rng.uniform(-1.14, 1.14), rng.uniform(-0.46, 0.46)
        az = rng.uniform(0.0, math.tau)
        ldir = Vector((math.cos(az) * 0.78, math.sin(az) * 0.78, rng.uniform(0.35, 0.80))).normalized()
        lnrm = Vector((math.cos(az) * 0.20, math.sin(az) * 0.20, 0.96)).normalized()
        nf.bm_add_cordate_leaf(bm, Vector((px, py, rng.uniform(0.42, 0.62))), ldir, lnrm, rng.uniform(0.16, 0.26), 5 if k % 2 == 0 else 6, three_lobed=(k % 3 == 0))
    # Sculpted 3D cupped poppies, marigolds & spiked lavender stems
    for k in range(18):
        px, py = rng.uniform(-1.14, 1.14), rng.uniform(-0.46, 0.46)
        h = rng.uniform(0.34, 0.58)
        p0 = Vector((px, py, 0.38))
        p1 = p0 + Vector((rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), h))
        nf.bm_add_tube(bm, [p0, p1], [0.013, 0.008], 4, 5, cap_top=False)
        if k % 3 == 2:
            # Lavender flower spike (4 stacked tiny cupped florets up stem)
            for tier in range(4):
                pt = p0.lerp(p1, 0.62 + tier * 0.12)
                nf.bm_add_cupped_blossom(bm, pt, Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), 1.0)), 0.058 - tier * 0.008, 5, 9, 8, cup_depth=0.22, spin=rng.uniform(0.0, math.tau))
        else:
            fmat = 7 if k % 3 == 0 else 8
            nf.bm_add_cupped_blossom(bm, p1, Vector((rng.uniform(-0.22, 0.22), rng.uniform(-0.22, 0.22), 1.0)), rng.uniform(0.085, 0.115), 5 if fmat == 8 else 4, fmat, 8 if fmat == 7 else 5, cup_depth=0.34, spin=rng.uniform(0.0, math.tau))
    # Exterior moss creeping against the stone curb
    nf.bm_add_moss_pillow(bm, Vector((-1.36, 0.64, 0.03)), 0.28, 0.20, 0.09, 3, rng, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((1.22, -0.66, 0.03)), 0.30, 0.20, 0.09, 4, rng, subdiv=1)
    nf.link_bm("Flower_Bed_Stone_Roman", bm, mats, col)


def build_pigeon_flock(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """16. Cozy Tiny Glade flock of 5 sculpted plump Roman plaza pigeons/doves (pecking, strutting, fluttering)."""
    bm = bmesh.new()
    mats = [
        pal["dove_slate"], # 0
        pal["dove_neck"],  # 1
        pal["dove_ivory"], # 2
        pal["dove_wing"],  # 3
        pal["dove_feet"],  # 4
    ]
    birds = [
        (Vector((0.0, 0.0, 0.0)), 0.3, 0, "peck"),
        (Vector((0.76, 0.44, 0.0)), 2.2, 2, "strut"),
        (Vector((-0.68, 0.56, 0.0)), -1.1, 0, "strut"),
        (Vector((0.44, -0.78, 0.0)), 1.4, 2, "peck"),
        (Vector((-0.82, -0.46, 0.38)), 0.7, 0, "flutter"),
    ]
    # Scale birds to realistic ~32cm Mediterranean rock doves (instead of 90cm turkey-sized birds!)
    bs = 0.56
    for pos, yaw, body_m, pose in birds:
        rot_m = Euler((0.0, 0.0, yaw), "XYZ").to_matrix().to_4x4()
        def pt(x: float, y: float, z: float) -> Vector:
            return pos + (rot_m @ Vector((x * bs, y * bs, z * bs)))
        pitch = 0.42 if pose == "peck" else (-0.18 if pose == "flutter" else 0.08)
        # Plump dove body
        _bm_add_sphere(bm, pt(0.0, 0.0, 0.16), (0.16 * bs, 0.11 * bs, 0.11 * bs), body_m, rot=(0.0, pitch, yaw), subdiv=1)
        # Iridescent neck & head
        head_p = pt(0.16, 0.0, 0.12 if pose == "peck" else 0.27)
        _bm_add_sphere(bm, head_p, (0.072 * bs, 0.065 * bs, 0.068 * bs), 1 if body_m == 0 else 2, subdiv=1)
        # Small beak
        hf.bm_add_box(bm, pt(0.24, 0.0, 0.10 if pose == "peck" else 0.27), (0.07 * bs, 0.025 * bs, 0.024 * bs), 4, rot=(0.0, 0.2, yaw), bevel=0.002)
        # Tail fan
        hf.bm_add_box(bm, pt(-0.19, 0.0, 0.18 if pose == "peck" else 0.14), (0.18 * bs, 0.11 * bs, 0.024 * bs), 3 if body_m == 0 else 0, rot=(0.0, -0.25, yaw), bevel=0.003)
        # Wings (spread for fluttering bird, folded for ground birds)
        if pose == "flutter":
            for side in (-1.0, 1.0):
                hf.bm_add_box(bm, pt(-0.02, side * 0.24, 0.28), (0.18 * bs, 0.32 * bs, 0.026 * bs), 3, rot=(side * 0.45, -0.15, yaw), bevel=0.003)
        else:
            for side in (-1.0, 1.0):
                _bm_add_sphere(bm, pt(-0.02, side * 0.095, 0.16), (0.14 * bs, 0.04 * bs, 0.085 * bs), 3 if body_m == 0 else 0, rot=(0.0, pitch, yaw), subdiv=1)
            # Tiny coral feet
            for side in (-0.04, 0.04):
                nf.bm_add_tube(bm, [pt(0.0, side, 0.08), pt(0.02, side, 0.0)], [0.011 * bs, 0.010 * bs], 4, 4)
    nf.link_bm("Pigeon_Flock_Roman", bm, mats, col)


def run_all() -> dict[str, int]:
    scn, col = nf.make_clean_forge_scene("RomanCivicLivingPropsForge")
    pal = build_civic_palette()
    jobs = [
        ("brazier-tripod.glb", lambda: build_brazier_tripod(col, pal)),
        ("roman-lamp-post.glb", lambda: build_roman_lamp_post(col, pal)),
        ("bollard-cippus.glb", lambda: build_bollard_cippus(col, pal)),
        ("shop-awning.glb", lambda: build_shop_awning(col, pal)),
        ("thermopolium-counter.glb", lambda: build_thermopolium_counter(col, pal)),
        ("produce-baskets.glb", lambda: build_produce_baskets(col, pal)),
        ("dolium-jars.glb", lambda: build_dolium_jars(col, pal)),
        ("urn-olive.glb", lambda: build_urn_olive(col, pal)),
        ("exedra-bench.glb", lambda: build_exedra_bench(col, pal)),
        ("banner-standard.glb", lambda: build_banner_standard(col, pal)),
        ("noticeboard-album.glb", lambda: build_noticeboard_album(col, pal)),
        ("votive-altar.glb", lambda: build_votive_altar(col, pal)),
        ("roman-litter.glb", lambda: build_roman_litter(col, pal)),
        ("artisan-bench.glb", lambda: build_artisan_bench(col, pal)),
        ("flower-bed-stone.glb", lambda: build_flower_bed_stone(col, pal)),
        ("pigeon-flock.glb", lambda: build_pigeon_flock(col, pal)),
    ]
    report: dict[str, int] = {}
    for fname, builder in jobs:
        nf.clear_collection(col)
        builder()
        tris = nf.export_collection_glb(col, OUT_DIR / fname)
        report[fname] = tris
        print(f"[civic-forge] Exported {fname:24s} -> {tris:5d} tris")

    # Stage a gallery row of all 16 props for Blender visual inspection via `look()`
    nf.clear_collection(col)
    for idx, (fname, builder) in enumerate(jobs):
        before = set(col.objects)
        builder()
        row = idx // 4
        col_i = idx % 4
        loc = Vector(((col_i - 1.5) * 4.2, (row - 1.5) * 4.2, 0.0))
        for obj in set(col.objects) - before:
            obj.location = loc
            obj.name = f"Civic_{fname[:-4]}"

    sun_data = bpy.data.lights.new("CivicSun", type="SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.92, 0.78)
    sun_obj = bpy.data.objects.new("CivicSun", sun_data)
    sun_obj.rotation_euler = Euler((math.radians(52), 0.0, math.radians(-35)), "XYZ")
    scn.collection.objects.link(sun_obj)
    return report


if __name__ == "__main__":
    run_all()
