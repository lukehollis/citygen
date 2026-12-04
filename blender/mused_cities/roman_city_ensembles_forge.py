"""Procedural Blender 5.0 Tiny Glade Roman Architectural-Scale Living City Ensembles Forge.

Procedurally builds 9 bold, multi-element, readable (4m-8m) Tiny Glade Roman city-environment
ensembles directly into `public/worlds/cities/props/` so plazas, fora, streets, colonnades,
the Comitium, Colosseum apron, Pantheon piazza & Saepta Julia look richly lived-in even from
140m-250m city-builder camera views:
  1. market-pavilion.glb        - 7.6m 3-bay striped Roman market tent pavilion + wares + lanterns
  2. street-garland.glb         - 7.4m overhead laurel & crimson bunting street arch + 3 lanterns
  3. plaza-fountain.glb         - 5.4m tiered octagonal marble civic fountain + water + corner urns
  4. roman-garden-bed.glb       - 6.4m formal travertine-curbed Roman viridarium + hedges + trees
  5. pergola-exedra.glb         - 6.4m vine-draped Roman timber pergola over curved marble bench
  6. tavern-cluster.glb         - 5.8m bustling thermopolium patio + awning + dining tables + dolia
  7. covered-wagon.glb          - 6.2m arched linen Roman plaustrum freight wagon + unloaded cargo
  8. civic-monument-cluster.glb - 5.2m stepped rostral column podium + 2 braziers + 2 banners + altar
  9. plaza-tree-planter.glb     - 4.0m octagonal marble tree seat + full 6m painterly Mediterranean tree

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
import roman_civic_living_props_forge as cf


def _add_grape_cluster(
    bm: bmesh.types.BMesh,
    top: Vector,
    mat_stem: int,
    mat_grape: int,
    rng: random.Random,
    scale: float = 1.0,
) -> None:
    """Adds an efficient tapered sculpted Roman Vitis grape bunch beneath a pergola rafter."""
    nf.bm_add_tube(
        bm,
        [top, top - Vector((0.0, 0.0, 0.06 * scale))],
        [0.012 * scale, 0.008 * scale],
        4,
        mat_stem,
        cap_top=False,
    )
    # Sculpted low-tri tapered grape cluster (saves ~3,000 tris vs 160 icospheres!)
    prof = [
        (0.012 * scale, -0.24 * scale),
        (0.042 * scale, -0.19 * scale),
        (0.066 * scale, -0.12 * scale),
        (0.074 * scale, -0.07 * scale),
        (0.045 * scale, -0.04 * scale),
    ]
    hf.bm_add_lathe(bm, top, prof, 6, mat_grape, rot=(rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), rng.uniform(0.0, math.tau)), smooth=True)


def _add_woody_vine_stem_with_leaves(
    bm: bmesh.types.BMesh,
    pts: list[Vector],
    rads: list[float],
    out_normal: Vector,
    mat_twig: int,
    leaf_mats: tuple[int, int, int],
    blossom_mat: int,
    stamen_mat: int,
    rng: random.Random,
    leaves_per_seg: int = 5,
    leaf_scale: float = 0.16,
    blossom_chance: float = 0.16,
) -> None:
    """Sweeps a crooked woody vine stem with discrete 3D V-folded cordate leaves & cupped roses (zero balls!)."""
    nf.bm_add_tube(bm, pts, rads, 5, mat_twig, cap_top=True)
    n_out = out_normal.normalized()
    for seg_i in range(len(pts) - 1):
        a, b = pts[seg_i], pts[seg_i + 1]
        t_age = (seg_i + 0.5) / max(1, len(pts) - 1)
        seg_dir = (b - a).normalized()
        for k in range(leaves_per_seg):
            frac = (k + 0.35 + rng.uniform(-0.18, 0.18)) / max(1, leaves_per_seg)
            frac = max(0.05, min(0.98, frac))
            p = a.lerp(b, frac)
            side_ang = rng.uniform(-1.35, 1.35)
            side_v = seg_dir.cross(n_out)
            if side_v.length < 1e-4:
                side_v = Vector((1.0, 0.0, 0.0))
            side_v.normalize()
            ldir = (seg_dir * math.cos(side_ang) + side_v * math.sin(side_ang) + n_out * rng.uniform(0.10, 0.45)).normalized()
            lnrm = (n_out + side_v * rng.uniform(-0.32, 0.32) + Vector((0.0, 0.0, 0.25))).normalized()
            mi = leaf_mats[0] if t_age < 0.34 else (leaf_mats[1] if t_age < 0.72 else leaf_mats[2])
            sz = leaf_scale * rng.uniform(0.78, 1.24) * (1.10 - 0.22 * t_age)
            nf.bm_add_cordate_leaf(bm, p + n_out * 0.015, ldir, lnrm, sz, mi, three_lobed=True)
        if rng.random() < blossom_chance:
            mid = a.lerp(b, rng.uniform(0.25, 0.80)) + n_out * 0.032
            nf.bm_add_cupped_blossom(
                bm,
                mid,
                (n_out + Vector((rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25), 0.35))).normalized(),
                rng.uniform(0.068, 0.095),
                5,
                blossom_mat,
                stamen_mat,
                cup_depth=0.30,
                spin=rng.uniform(0.0, math.tau),
            )


def _add_hanging_lantern(
    bm: bmesh.types.BMesh,
    top_anchor: Vector,
    drop: float,
    mat_metal: int,
    mat_flame: int,
    scale: float = 1.0,
) -> None:
    """Adds a chained pierced-bronze Roman oil lantern with glowing `lamp_flame` amber core."""
    bot = top_anchor - Vector((0.0, 0.0, drop))
    nf.bm_add_tube(bm, [top_anchor, bot + Vector((0.0, 0.0, 0.24 * scale))], [0.016 * scale, 0.014 * scale], 5, mat_metal)
    hf.bm_add_lathe(
        bm,
        bot + Vector((0.0, 0.0, 0.14 * scale)),
        [(0.24 * scale, 0.0), (0.19 * scale, 0.09 * scale), (0.08 * scale, 0.16 * scale), (0.02 * scale, 0.22 * scale)],
        8,
        mat_metal,
        smooth=False,
    )
    hf.bm_add_lathe(
        bm,
        bot - Vector((0.0, 0.0, 0.16 * scale)),
        [(0.04 * scale, 0.0), (0.19 * scale, 0.06 * scale), (0.22 * scale, 0.12 * scale)],
        8,
        mat_metal,
        smooth=False,
    )
    # Bold glowing lantern core so it reads clearly at dusk from 200m!
    hf.bm_add_lathe(
        bm,
        bot - Vector((0.0, 0.0, 0.08 * scale)),
        [(0.13 * scale, 0.0), (0.175 * scale, 0.10 * scale), (0.175 * scale, 0.22 * scale), (0.12 * scale, 0.28 * scale)],
        10,
        mat_flame,
        smooth=True,
    )


def _add_two_sided_roof_panel(
    bm: bmesh.types.BMesh,
    x0: float,
    x1: float,
    y_back: float,
    y_front: float,
    z_back: float,
    z_front: float,
    sag: float,
    mat_idx: int,
    thick: float = 0.032,
) -> None:
    """Creates a solid 2-sided sagging striped linen roof bay visible cleanly from top and underside."""
    top_g: list[list[bmesh.types.BMVert]] = []
    bot_g: list[list[bmesh.types.BMVert]] = []
    for iv in range(6):
        tv = iv / 5.0
        y = y_back + (y_front - y_back) * tv
        z = z_back + (z_front - z_back) * tv - math.sin(tv * math.pi) * sag
        top_g.append([
            bm.verts.new(Vector((x0, y, z + thick * 0.5))),
            bm.verts.new(Vector(((x0 + x1) * 0.5, y, z + thick * 0.5 - 0.025))),
            bm.verts.new(Vector((x1, y, z + thick * 0.5))),
        ])
        bot_g.append([
            bm.verts.new(Vector((x0, y, z - thick * 0.5))),
            bm.verts.new(Vector(((x0 + x1) * 0.5, y, z - thick * 0.5 - 0.025))),
            bm.verts.new(Vector((x1, y, z - thick * 0.5))),
        ])
    for iv in range(5):
        for iu in range(2):
            ft = bm.faces.new((top_g[iv][iu], top_g[iv + 1][iu], top_g[iv + 1][iu + 1], top_g[iv][iu + 1]))
            ft.material_index = mat_idx
            ft.smooth = True
            fb = bm.faces.new((bot_g[iv][iu], bot_g[iv][iu + 1], bot_g[iv + 1][iu + 1], bot_g[iv + 1][iu]))
            fb.material_index = mat_idx
            fb.smooth = True


def build_market_pavilion(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """1. Grand 7.6m 3-bay striped Roman market pavilion with overflowing wares, pennants & glowing lanterns."""
    rng = random.Random(501)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"], # 0
        pal["timber_dark"],      # 1
        pal["timber_oak"],       # 2
        pal["linen_madder"],     # 3
        pal["linen_cream"],      # 4
        pal["linen_ochre"],      # 5
        pal["linen_indigo"],     # 6
        pal["wicker_gold"],      # 7
        pal["clay_amphora"],     # 8
        pal["pomegranate"],      # 9
        pal["bread_crust"],      # 10
        pal["bronze_aged"],      # 11
        pal["lamp_flame"],       # 12
        pal["moss_mid"],         # 13
    ]
    W, D = 7.4, 3.8
    # 8 stout timber corner/bay posts on mossy travertine stone bases
    post_xs = (-W * 0.48, -W * 0.16, W * 0.16, W * 0.48)
    for px in post_xs:
        for sy in (-D * 0.44, D * 0.44):
            hf.bm_add_box(bm, Vector((px, sy, 0.14)), (0.34, 0.34, 0.32), 0, bevel=0.025)
            h_post = 3.15 if sy < 0 else 2.65
            hf.bm_add_box(bm, Vector((px, sy, 0.24 + h_post * 0.5)), (0.14, 0.14, h_post), 1, bevel=0.016)
        # Cross tie beam & rafter
        nf.bm_add_tube(bm, [Vector((px, -D * 0.46, 3.36)), Vector((px, D * 0.48, 2.86))], [0.06, 0.055], 6, 2)
    # Ridge & eave beams
    hf.bm_add_box(bm, Vector((0.0, -D * 0.44, 3.36)), (W + 0.35, 0.14, 0.14), 1, bevel=0.016)
    hf.bm_add_box(bm, Vector((0.0, D * 0.44, 2.86)), (W + 0.35, 0.14, 0.14), 1, bevel=0.016)

    # Rich 12-stripe sagging Roman linen canopy roof + scalloped front valance
    n_stripes = 12
    sw = (W + 0.2) / n_stripes
    for k in range(n_stripes):
        x0 = -(W + 0.2) * 0.5 + k * sw
        x1 = x0 + sw
        mat_s = 3 if k % 3 == 0 else (4 if k % 3 == 1 else 5)
        _add_two_sided_roof_panel(bm, x0, x1, -D * 0.48, D * 0.52, 3.44, 2.92, 0.20, mat_s)
        cf._bm_add_curtain_sheet(bm, Vector((x0, D * 0.52, 2.92)), Vector((x1, D * 0.52, 2.92)), 0.42, mat_s, segs_u=3, segs_v=2, sag_out=0.04, wave_amp=0.02)

    # Fluttering crimson/gold corner banner finials on the 4 corner posts
    for px in (-W * 0.48, W * 0.48):
        hf.bm_add_lathe(bm, Vector((px, D * 0.44, 2.90)), [(0.04, 0.0), (0.03, 0.95), (0.01, 1.05)], 6, 11, smooth=True)
        cf._bm_add_curtain_sheet(bm, Vector((px, D * 0.45, 3.85)), Vector((px + (0.65 if px > 0 else -0.65), D * 0.45, 3.75)), 0.34, 3, segs_u=4, segs_v=2, sag_out=0.08, wave_amp=0.04)

    # 3 distinct trade counters inside the 3 bays!
    for bi, bx in enumerate((-2.35, 0.0, 2.35)):
        hf.bm_add_box(bm, Vector((bx, 0.35, 0.46)), (1.98, 0.96, 0.88), 2, bevel=0.02)
        hf.bm_add_box(bm, Vector((bx, 0.35, 0.93)), (2.10, 1.06, 0.08), 1, bevel=0.016)
        if bi == 0:
            # Cloth & textile bay: rolled bolts of crimson, indigo, ochre & cream wool
            for ci, (ox, oz, mc) in enumerate(((-0.55, 1.08, 3), (-0.15, 1.08, 6), (0.28, 1.08, 5), (0.65, 1.08, 4), (-0.32, 1.28, 5), (0.12, 1.28, 3))):
                hf.bm_add_lathe(bm, Vector((bx + ox, 0.36, oz)), [(0.13, -0.34), (0.135, 0.0), (0.13, 0.34)], 10, mc, rot=(math.pi * 0.5, 0.0, 0.08 * (ci - 2)), smooth=True)
        elif bi == 1:
            # Produce & bakery bay: 4 overflowing wicker baskets of pomegranates & bread loaves
            for ox, oy, fm in ((-0.62, 0.34, 9), (-0.18, 0.38, 10), (0.26, 0.32, 9), (0.68, 0.38, 10)):
                hf.bm_add_lathe(bm, Vector((bx + ox, oy, 0.96)), [(0.18, 0.0), (0.24, 0.20), (0.25, 0.30)], 12, 7, smooth=True)
                for _ in range(7):
                    cf._bm_add_sphere(bm, Vector((bx + ox + rng.uniform(-0.14, 0.14), oy + rng.uniform(-0.14, 0.14), rng.uniform(1.22, 1.34))), (0.08, 0.08, 0.065), fm, subdiv=1)
        else:
            # Wine & amphora bay: terracotta amphorae, jars & stacked grain sacks
            for ox, oy in ((-0.60, 0.35), (-0.18, 0.38), (0.26, 0.30)):
                hf.bm_add_amphora(bm, Vector((bx + ox, oy, 0.96)), 8, 2, rot=(0.0, 0.0, rng.uniform(0, 6.28)), style="dressel24", scale=0.72)
            cf._bm_add_sphere(bm, Vector((bx + 0.65, 0.36, 1.18)), (0.28, 0.24, 0.24), 4, subdiv=2)

    # Stacked floor amphorae, baskets & sacks flanking the pavilion ends
    for fx in (-3.25, 3.25):
        hf.bm_add_amphora(bm, Vector((fx, 1.20, 0.0)), 8, 2, rot=(0.12, -0.08, 0.3), style="dressel20", scale=1.08)
        hf.bm_add_lathe(bm, Vector((fx * 0.90, 1.48, 0.0)), [(0.26, 0.0), (0.34, 0.30), (0.35, 0.44)], 12, 7, smooth=True)

    # 2 warm glowing hanging bronze lanterns tucked high under front eaves (>=2.50m head clearance!)
    _add_hanging_lantern(bm, Vector((-1.22, D * 0.44, 2.86)), 0.30, 11, 12, scale=0.95)
    _add_hanging_lantern(bm, Vector((1.22, D * 0.44, 2.86)), 0.30, 11, 12, scale=0.95)
    nf.bm_add_moss_pillow(bm, Vector((-3.68, 1.75, 0.03)), 0.32, 0.24, 0.11, 13, rng, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((3.62, -1.62, 0.03)), 0.30, 0.22, 0.10, 13, rng, subdiv=1)
    nf.link_bm("Market_Pavilion_Roman", bm, mats, col)


def build_street_garland(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """2. 7.4m overhead Roman street festival garland arch with laurel swags, crimson pennants & 3 glowing lanterns."""
    rng = random.Random(502)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],      # 0
        pal["timber_dark"],           # 1
        pal["bronze_gilt"],           # 2
        pal["foliage_ivy_deep"],      # 3
        pal["foliage_ivy_mid"],       # 4
        pal["foliage_ivy_tip"],       # 5
        pal["linen_crimson"],         # 6
        pal["linen_gold"],            # 7
        pal["linen_cream"],           # 8
        pal["bronze_aged"],           # 9
        pal["lamp_flame"],            # 10
        pal["moss_mid"],              # 11
        pal["foliage_blossom_rose"],  # 12 (blossoms sway IN PHASE with ivy leaves!)
        pal["foliage_blossom_gold"],  # 13
        pal["foliage_blossom_cream"], # 14
    ]
    half_w = 3.55
    # Twin tall carved travertine-socketed festival poles at x = ±3.55m (raised so center lantern clears >2.75m even at 0.85 scale!)
    for sx in (-half_w, half_w):
        hf.bm_add_box(bm, Vector((sx, 0.0, 0.24)), (0.66, 0.66, 0.54), 0, bevel=0.03)
        hf.bm_add_box(bm, Vector((sx, 0.0, 0.58)), (0.48, 0.48, 0.18), 0, bevel=0.025)
        hf.bm_add_lathe(bm, Vector((sx, 0.0, 0.64)), [(0.11, 0.0), (0.095, 2.15), (0.082, 4.18), (0.04, 4.35)], 10, 1, smooth=True)
        cf._bm_add_sphere(bm, Vector((sx, 0.0, 5.02)), (0.13, 0.13, 0.15), 2, subdiv=2)
        nf.bm_add_moss_pillow(bm, Vector((sx + (0.28 if sx < 0 else -0.28), 0.24, 0.03)), 0.26, 0.20, 0.09, 11, rng, subdiv=1)

    # Double catenary laurel-and-ivy festoon swags spanning cleanly overhead (z = 4.86 -> 4.26!)
    n_pts = 15
    swag_pts: list[Vector] = []
    for k in range(n_pts):
        t = k / (n_pts - 1)
        x = -half_w + t * (2.0 * half_w)
        sag = math.sin(t * math.pi) * 0.60
        swag_pts.append(Vector((x, 0.0, 4.86 - sag)))
    nf.bm_add_tube(bm, swag_pts, [0.075 + 0.03 * math.sin((k / (n_pts - 1)) * math.pi) for k in range(n_pts)], 7, 3)

    # Lush discrete 3D sculpted laurel & ivy leaves + festival blossoms woven along the catenary rope (zero balls!)
    for k in range(1, n_pts - 1):
        p = swag_pts[k]
        tang = (swag_pts[k + 1] - swag_pts[k - 1]).normalized()
        for j in range(10):
            ang = (j / 10.0) * math.tau + rng.uniform(-0.28, 0.28)
            rad_n = Vector((0.0, math.cos(ang), math.sin(ang))).normalized()
            ldir = (tang * rng.choice([-1.0, 1.0]) * rng.uniform(0.45, 0.85) + rad_n * rng.uniform(0.45, 0.90)).normalized()
            lpos = p + tang * rng.uniform(-0.22, 0.22) + rad_n * rng.uniform(0.05, 0.11)
            m_leaf = 3 if j % 3 == 0 else (4 if j % 3 == 1 else 5)
            nf.bm_add_cordate_leaf(bm, lpos, ldir, rad_n, rng.uniform(0.18, 0.28), m_leaf, three_lobed=(j % 2 == 0))
        if k % 2 == 0:
            nf.bm_add_cupped_blossom(bm, p + Vector((0.0, 0.13, -0.02)), Vector((0.0, 1.0, -0.15)), 0.095, 5, 12 if k % 4 == 0 else 14, 13, cup_depth=0.28, spin=rng.uniform(0.0, math.tau))
            nf.bm_add_cupped_blossom(bm, p + Vector((0.0, -0.13, -0.02)), Vector((0.0, -1.0, -0.15)), 0.095, 5, 12 if k % 4 == 0 else 14, 13, cup_depth=0.28, spin=rng.uniform(0.0, math.tau))
        # Crimson / gold / cream pennant flag hanging below swag
        pmat = 6 if k % 3 == 0 else (7 if k % 3 == 1 else 8)
        cf._bm_add_curtain_sheet(bm, p + Vector((-0.20, 0.02, -0.05)), p + Vector((0.20, 0.02, -0.05)), 0.52, pmat, segs_u=3, segs_v=2, sag_out=0.07, wave_amp=0.03)

    # 3 glowing pierced-bronze hanging oil lanterns suspended cleanly overhead!
    for li in (3, 7, 11):
        _add_hanging_lantern(bm, swag_pts[li] - Vector((0.0, 0.0, 0.06)), 0.44, 9, 10, scale=1.18)

    nf.link_bm("Street_Garland_Arch_Roman", bm, mats, col)


def build_plaza_fountain(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """3. Grand 5.4m tiered octagonal Roman marble civic fountain (nymphaeum) with water, corner urns & doves."""
    rng = random.Random(503)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],      # 0
        pal["marble_ivory"],          # 1
        pal["marble_vein"],           # 2
        pal["water_basin"],           # 3
        pal["bronze_aged"],           # 4
        pal["bronze_gilt"],           # 5
        pal["foliage_olive_mid"],     # 6
        pal["foliage_blossom_rose"],  # 7
        pal["moss_mid"],              # 8
        pal["dove_ivory"],            # 9
    ]
    # 2 broad octagonal travertine steps (wide enough to seat all 4 corner urns cleanly clear of basin wall!)
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, -0.04)), [(2.96, 0.0), (2.96, 0.22), (2.68, 0.24), (2.68, 0.44)], 8, 0, smooth=False)
    # Sculpted octagonal Carrara marble basin wall (outer r=2.04 -> clears corner urns at r=2.48 with 0.08m gap!)
    hf.bm_add_lathe(
        bm,
        Vector((0.0, 0.0, 0.42)),
        [(1.92, 0.0), (1.98, 0.14), (1.92, 0.62), (2.06, 0.72), (2.06, 0.84), (1.72, 0.84), (1.70, 0.22)],
        8,
        1,
        smooth=False,
    )
    # Shimmering cerulean-jade lower pool water
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 1.08)), [(1.74, 0.0), (1.74, 0.08)], 8, 3, smooth=True)
    # Central tiered marble & bronze tazza column + upper water bowl + finial spout
    tazza_prof = [
        (0.58, 0.44), (0.54, 0.72), (0.38, 1.05), (0.34, 1.56), (0.48, 1.72),
        (1.06, 1.92), (1.16, 2.08), (1.04, 2.14), (0.86, 1.96),
        (0.32, 2.02), (0.26, 2.55), (0.58, 2.74), (0.64, 2.86), (0.52, 2.88),
        (0.18, 2.94), (0.24, 3.16), (0.08, 3.44), (0.02, 3.60),
    ]
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 0.0)), tazza_prof, 16, 2, smooth=True)
    # Upper basin water + bronze spout rings & falling water arcs
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 2.04)), [(0.92, 0.0), (0.92, 0.06)], 14, 3, smooth=True)
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 3.04)), [(0.24, 0.0), (0.27, 0.08), (0.22, 0.16)], 12, 5, smooth=True)
    for k in range(4):
        ang = k * math.pi * 0.5 + 0.39
        ca, sa = math.cos(ang), math.sin(ang)
        # Water stream curving from upper tazza into lower pool
        arc = [
            Vector((ca * 0.96, sa * 0.96, 2.06)),
            Vector((ca * 1.24, sa * 1.24, 1.82)),
            Vector((ca * 1.44, sa * 1.44, 1.44)),
            Vector((ca * 1.54, sa * 1.54, 1.12)),
        ]
        nf.bm_add_tube(bm, arc, [0.038, 0.034, 0.032, 0.042], 6, 3, cap_top=False)
        # Corner carved planter urn seated squarely on Step 2 well clear of the marble basin wall!
        ux, uy = math.cos(k * math.pi * 0.5) * 2.48, math.sin(k * math.pi * 0.5) * 2.48
        hf.bm_add_box(bm, Vector((ux, uy, 0.44)), (0.46, 0.46, 0.08), 0, rot=(0.0, 0.0, k * math.pi * 0.5), bevel=0.015)
        hf.bm_add_lathe(bm, Vector((ux, uy, 0.46)), [(0.19, 0.0), (0.14, 0.16), (0.30, 0.42), (0.33, 0.58), (0.26, 0.56)], 10, 1, smooth=True)
        for li in range(14):
            la = (li / 14.0) * math.tau + rng.uniform(-0.22, 0.22)
            lpos = Vector((ux + math.cos(la) * 0.10, uy + math.sin(la) * 0.10, 1.03 + rng.uniform(0.0, 0.12)))
            ldir = Vector((math.cos(la) * 0.82, math.sin(la) * 0.82, rng.uniform(0.28, 0.72))).normalized()
            lnrm = Vector((math.cos(la) * 0.25, math.sin(la) * 0.25, 0.96)).normalized()
            nf.bm_add_cordate_leaf(bm, lpos, ldir, lnrm, rng.uniform(0.18, 0.28), 6, three_lobed=False)
        for bi in range(4):
            ba = (bi / 4.0) * math.tau + k * 0.5
            bp = Vector((ux + math.cos(ba) * 0.18, uy + math.sin(ba) * 0.18, rng.uniform(1.18, 1.30)))
            nf.bm_add_cupped_blossom(bm, bp, Vector((math.cos(ba) * 0.35, math.sin(ba) * 0.35, 0.92)), 0.072, 5, 7, 5, cup_depth=0.28, spin=rng.uniform(0.0, math.tau))
        # Velvety moss pillows hugging the water-splashed steps
        mx, my = math.cos(ang) * 2.74, math.sin(ang) * 2.74
        nf.bm_add_moss_pillow(bm, Vector((mx, my, 0.04)), 0.38, 0.28, 0.11, 8, rng, subdiv=1)
    # Pair of sculpted ivory plaza doves perched cleanly on the marble basin rim (with tail, wings & beak!)
    for da in (0.7, 2.4):
        dp = Vector((math.cos(da) * 1.90, math.sin(da) * 1.90, 1.26))
        yaw = da + 1.5
        rm = Euler((0.0, 0.0, yaw), "XYZ").to_matrix().to_4x4()
        cf._bm_add_sphere(bm, dp + (rm @ Vector((0.0, 0.0, 0.08))), (0.10, 0.07, 0.07), 9, rot=(0.0, 0.08, yaw), subdiv=1)
        cf._bm_add_sphere(bm, dp + (rm @ Vector((0.10, 0.0, 0.15))), (0.045, 0.042, 0.044), 9, subdiv=1)
        hf.bm_add_box(bm, dp + (rm @ Vector((0.15, 0.0, 0.15))), (0.045, 0.018, 0.016), 5, rot=(0.0, 0.2, yaw), bevel=0.002)
        hf.bm_add_box(bm, dp + (rm @ Vector((-0.11, 0.0, 0.08))), (0.11, 0.065, 0.016), 9, rot=(0.0, -0.22, yaw), bevel=0.003)
        for side in (-1.0, 1.0):
            cf._bm_add_sphere(bm, dp + (rm @ Vector((-0.01, side * 0.06, 0.085))), (0.09, 0.025, 0.055), 9, rot=(0.0, 0.08, yaw), subdiv=1)
    nf.link_bm("Plaza_Fountain_Nymphaeum_Roman", bm, mats, col)


def build_roman_garden_bed(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """4. 6.4m formal travertine-curbed Roman viridarium garden parterre with hedges, twin trees & flowers."""
    rng = random.Random(504)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],        # 0
        pal["marble_ivory"],            # 1
        pal["soil_dark"],               # 2
        pal["moss_mid"],                # 3
        pal["moss_gold"],               # 4
        pal["foliage_olive_dark"],      # 5
        pal["foliage_olive_mid"],       # 6
        pal["foliage_olive_lit"],       # 7
        pal["bark_warm"],               # 8
        pal["foliage_poppy_red"],       # 9
        pal["foliage_blossom_gold"],    # 10
        pal["foliage_blossom_lavender"],# 11
        pal["foliage_blossom_rose"],    # 12
    ]
    W, D = 6.2, 3.4
    # Coursed ashlar travertine raised garden curb with chamfered marble coping
    hf.bm_add_box(bm, Vector((0.0, -D * 0.46, 0.26)), (W, 0.28, 0.56), 0, bevel=0.03)
    hf.bm_add_box(bm, Vector((0.0, D * 0.46, 0.26)), (W, 0.28, 0.56), 0, bevel=0.03)
    hf.bm_add_box(bm, Vector((-W * 0.47, 0.0, 0.26)), (0.28, D - 0.3, 0.56), 0, bevel=0.03)
    hf.bm_add_box(bm, Vector((W * 0.47, 0.0, 0.26)), (0.28, D - 0.3, 0.56), 0, bevel=0.03)
    hf.bm_add_box(bm, Vector((0.0, -D * 0.46, 0.56)), (W + 0.12, 0.36, 0.09), 1, bevel=0.02)
    hf.bm_add_box(bm, Vector((0.0, D * 0.46, 0.56)), (W + 0.12, 0.36, 0.09), 1, bevel=0.02)
    # Complete left & right marble coping caps matching front & back!
    hf.bm_add_box(bm, Vector((-W * 0.47, 0.0, 0.56)), (0.36, D - 0.18, 0.09), 1, bevel=0.02)
    hf.bm_add_box(bm, Vector((W * 0.47, 0.0, 0.56)), (0.36, D - 0.18, 0.09), 1, bevel=0.02)
    # Rich dark garden earth fill
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.30)), (W - 0.48, D - 0.48, 0.38), 2, bevel=0.02)

    # Clipped boxwood / myrtle low parterre border hedges sculpted from discrete 3D leaf sprigs (zero sphere balls!)
    hedge_segments = [
        (-2.50, -1.15, 2.50, -1.15),
        (-2.50, 1.15, 2.50, 1.15),
        (-2.50, -1.05, -2.50, 1.05),
        (2.50, -1.05, 2.50, 1.05),
    ]
    for x0, y0, x1, y1 in hedge_segments:
        seg_len = math.hypot(x1 - x0, y1 - y0)
        n_sprigs = max(8, int(seg_len * 11))
        for si in range(n_sprigs):
            t = (si + 0.5) / n_sprigs
            hx = x0 + (x1 - x0) * t + rng.uniform(-0.14, 0.14)
            hy = y0 + (y1 - y0) * t + rng.uniform(-0.14, 0.14)
            hz = rng.uniform(0.52, 0.88)
            az = rng.uniform(0.0, math.tau)
            ldir = Vector((math.cos(az) * 0.78, math.sin(az) * 0.78, rng.uniform(0.32, 0.82))).normalized()
            lnrm = Vector((math.cos(az) * 0.22, math.sin(az) * 0.22, 0.96)).normalized()
            mi = 5 if hz < 0.64 else (6 if hz < 0.78 else 7)
            nf.bm_add_cordate_leaf(bm, Vector((hx, hy, hz)), ldir, lnrm, rng.uniform(0.18, 0.28), mi, three_lobed=False)

    # Twin gnarled Mediterranean olive/laurel trunks & forked boughs (crowned with Villa Rustica brush-leaf cards in Three.js!)
    for tx in (-1.75, 1.75):
        nf.bm_add_tube(bm, [Vector((tx, 0.0, 0.44)), Vector((tx + 0.06, -0.05, 1.32)), Vector((tx - 0.04, 0.04, 1.96))], [0.15, 0.11, 0.08], 7, 8)
        for bi in range(4):
            ba = bi * (math.tau / 4.0) + (0.35 if tx > 0 else -0.25)
            p_start = Vector((tx, 0.0, 1.72 + (bi % 2) * 0.14))
            p_mid = p_start + Vector((math.cos(ba) * 0.36, math.sin(ba) * 0.36, 0.32))
            p_end = p_start + Vector((math.cos(ba) * 0.72, math.sin(ba) * 0.72, 0.54))
            nf.bm_add_tube(bm, [p_start, p_mid, p_end], [0.068, 0.044, 0.020], 6, 8)
            # Fine woody twigs peeking cleanly inside the painterly brush-leaf crown
            for sub in (-0.55, 0.55):
                sa = ba + sub
                nf.bm_add_tube(bm, [p_mid, p_mid + Vector((math.cos(sa) * 0.34, math.sin(sa) * 0.34, 0.26))], [0.026, 0.012], 4, 8)

    # Central carved marble sundial / garden ornament pedestal
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.62)), (0.76, 0.76, 0.32), 0, bevel=0.025)
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 0.76)), [(0.24, 0.0), (0.18, 0.38), (0.20, 0.72), (0.34, 0.86), (0.30, 0.94)], 12, 1, smooth=True)

    # Abundant bryophyte moss cushions, arched grass tufts & sculpted 3D cupped poppies, marigolds, roses & lavender!
    for _ in range(16):
        nf.bm_add_moss_pillow(bm, Vector((rng.uniform(-2.45, 2.45), rng.uniform(-1.05, 1.05), 0.48)), rng.uniform(0.30, 0.50), rng.uniform(0.24, 0.40), rng.uniform(0.12, 0.20), 3 if rng.random() < 0.6 else 4, rng, subdiv=1)
    for k in range(44):
        gx, gy = rng.uniform(-2.4, 2.4), rng.uniform(-1.05, 1.05)
        if abs(gx) < 0.55 and abs(gy) < 0.55:
            continue
        nf.bm_add_blade(bm, Vector((gx, gy, 0.46)), rng.uniform(0.0, math.tau), rng.uniform(0.24, 0.50), rng.uniform(0.10, 0.24), rng.uniform(0.036, 0.054), 6 if k % 2 == 0 else 7)
    for k in range(30):
        fx, fy = rng.uniform(-2.42, 2.42), rng.uniform(-1.08, 1.08)
        if abs(fx) < 0.56 and abs(fy) < 0.56:
            continue
        fmat = (9, 10, 11, 12)[k % 4]
        h_stem = rng.uniform(0.32, 0.62)
        p0 = Vector((fx, fy, 0.48))
        p1 = p0 + Vector((rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), h_stem))
        nf.bm_add_tube(bm, [p0, p1], [0.013, 0.008], 4, 5, cap_top=False)
        if fmat == 11:
            for tier in range(4):
                nf.bm_add_cupped_blossom(bm, p0.lerp(p1, 0.60 + tier * 0.12), Vector((rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25), 1.0)), 0.062 - tier * 0.008, 5, 11, 10, cup_depth=0.20, spin=rng.uniform(0.0, math.tau))
        else:
            nf.bm_add_cupped_blossom(bm, p1, Vector((rng.uniform(-0.22, 0.22), rng.uniform(-0.22, 0.22), 1.0)), rng.uniform(0.09, 0.125), 4 if fmat == 9 else 5, fmat, 10, cup_depth=0.32, spin=rng.uniform(0.0, math.tau))
    for mx, my in ((-3.08, 1.56), (2.96, -1.58), (0.35, 1.66)):
        nf.bm_add_moss_pillow(bm, Vector((mx, my, 0.04)), 0.36, 0.24, 0.11, 3, rng, subdiv=1)
    nf.link_bm("Roman_Garden_Viridarium", bm, mats, col)


def build_pergola_exedra(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """5. 6.4m vine-draped oak & travertine Roman pergola arching over a curved marble bench & brazier."""
    rng = random.Random(505)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],     # 0
        pal["marble_ivory"],         # 1
        pal["timber_oak"],           # 2
        pal["timber_dark"],          # 3
        pal["foliage_ivy_deep"],     # 4
        pal["foliage_ivy_mid"],      # 5
        pal["foliage_ivy_tip"],      # 6
        pal["foliage_blossom_rose"], # 7
        pal["fig_purple"],           # 8
        pal["bronze_aged"],          # 9
        pal["lamp_ember"],           # 10
        pal["moss_mid"],             # 11
        pal["twig_ivy"],             # 12
        pal["foliage_blossom_gold"], # 13
    ]
    W, D = 6.2, 3.2
    # 6 travertine-pier oak pergola columns
    for px in (-W * 0.46, 0.0, W * 0.46):
        for sy in (-D * 0.44, D * 0.44):
            hf.bm_add_box(bm, Vector((px, sy, 0.32)), (0.44, 0.44, 0.68), 0, bevel=0.03)
            hf.bm_add_lathe(bm, Vector((px, sy, 0.64)), [(0.16, 0.0), (0.14, 2.35), (0.18, 2.48)], 10, 1, smooth=True)
    # Main oak longitudinal beams & 9 transverse pergola rafters
    for sy in (-D * 0.44, D * 0.44):
        hf.bm_add_box(bm, Vector((0.0, sy, 3.20)), (W + 0.55, 0.18, 0.20), 3, bevel=0.018)
    for k in range(9):
        rx = -W * 0.48 + (k / 8.0) * (W * 0.96)
        hf.bm_add_box(bm, Vector((rx, 0.0, 3.38)), (0.11, D + 0.52, 0.14), 2, bevel=0.014)

    # Villa Rustica crooked Y-forking woody grapevine & climbing rose runners (ZERO green spheres, ZERO barber-pole spirals!)
    # 1. Irregular climbing runners hugging 1-2 faces of the 4 corner columns up to the beams
    for px in (-W * 0.46, W * 0.46):
        for sy in (-D * 0.44, D * 0.44):
            out_n = Vector((0.75 if px > 0 else -0.75, 0.65 if sy > 0 else -0.65, 0.0)).normalized()
            side_t = Vector((-out_n.y, out_n.x, 0.0))
            pts_c = [
                Vector((px, sy, 0.04)) + out_n * 0.24,
                Vector((px, sy, 0.72)) + out_n * 0.21 + side_t * rng.uniform(-0.08, 0.08),
                Vector((px, sy, 1.48)) + out_n * 0.18 + side_t * rng.uniform(-0.11, 0.11),
                Vector((px, sy, 2.28)) + out_n * 0.17 + side_t * rng.uniform(-0.10, 0.10),
                Vector((px, sy, 3.16)) + out_n * 0.16 + side_t * rng.uniform(-0.06, 0.06),
            ]
            _add_woody_vine_stem_with_leaves(
                bm, pts_c, [0.036, 0.030, 0.024, 0.019, 0.015], out_n,
                12, (4, 5, 6), 7, 13, rng, leaves_per_seg=3, leaf_scale=0.18, blossom_chance=0.22,
            )

    # 2. 6 organic crooked woody vine runners weaving across the oak rafters with individual 3D cordate leaves & cupped roses
    for ri in range(6):
        y_base = -D * 0.42 + (ri / 5.0) * (D * 0.84)
        pts_r: list[Vector] = []
        rads_r: list[float] = []
        n_segs = 7
        for si in range(n_segs):
            tx = si / (n_segs - 1)
            vx = -W * 0.48 + tx * (W * 0.96) + rng.uniform(-0.12, 0.12)
            vy = y_base + math.sin(tx * 4.5 + ri * 1.4) * 0.34 + rng.uniform(-0.12, 0.12)
            vz = 3.46 + (0.04 if si % 2 == 0 else -0.02) + rng.uniform(0.0, 0.05)
            pts_r.append(Vector((vx, vy, vz)))
            rads_r.append(0.024 * (1.0 - 0.45 * abs(tx - 0.5)))
        _add_woody_vine_stem_with_leaves(
            bm, pts_r, rads_r, Vector((0.0, 0.0, 1.0)),
            12, (4, 5, 6), 7, 13, rng, leaves_per_seg=4, leaf_scale=0.23, blossom_chance=0.26,
        )

    # 3. 8 wispy drooping hanging vine tendrils trailing gracefully beneath the eaves & rafters!
    for ti in range(8):
        hx = -W * 0.44 + (ti / 7.0) * (W * 0.88) + rng.uniform(-0.14, 0.14)
        hy = (D * 0.46 if ti % 2 == 0 else -D * 0.46) + rng.uniform(-0.12, 0.12)
        drop = rng.uniform(0.55, 1.05)
        out_t = Vector((0.0, 1.0 if hy > 0 else -1.0, 0.15)).normalized()
        t_pts = [
            Vector((hx, hy, 3.38)),
            Vector((hx + rng.uniform(-0.08, 0.08), hy + out_t.y * 0.08, 3.38 - drop * 0.35)),
            Vector((hx + rng.uniform(-0.12, 0.12), hy + out_t.y * 0.11, 3.38 - drop * 0.72)),
            Vector((hx + rng.uniform(-0.14, 0.14), hy + out_t.y * 0.07, 3.38 - drop)),
        ]
        _add_woody_vine_stem_with_leaves(
            bm, t_pts, [0.015, 0.011, 0.008, 0.005], out_t,
            12, (5, 6, 6), 7, 13, rng, leaves_per_seg=3, leaf_scale=0.15, blossom_chance=0.14,
        )

    # 4. 10 sculpted hanging purple grape clusters beneath the pergola rafters
    for gi in range(10):
        gx = rng.uniform(-W * 0.42, W * 0.42)
        gy = rng.uniform(-D * 0.36, D * 0.36)
        _add_grape_cluster(bm, Vector((gx, gy, 3.32)), 12, 8, rng, scale=rng.uniform(0.95, 1.25))

    # Grand curved marble bench seated inside the pergola shade (radial backrest normal!)
    for k in range(5):
        a = -0.34 + (k / 4.0) * 0.68
        cx = math.sin(a) * 4.8
        cy = -0.45 + (math.cos(a) - 1.0) * 4.8
        hf.bm_add_box(bm, Vector((cx, cy, 0.46)), (0.95, 0.70, 0.12), 1, rot=(0.0, 0.0, -a), bevel=0.022)
        hf.bm_add_box(bm, Vector((cx - math.sin(a) * 0.28, cy - math.cos(a) * 0.28, 0.74)), (0.95, 0.15, 0.44), 0, rot=(0.0, 0.0, -a), bevel=0.02)
        if k in (0, 2, 4):
            hf.bm_add_box(bm, Vector((cx, cy, 0.21)), (0.26, 0.66, 0.42), 0, rot=(0.0, 0.0, -a), bevel=0.025)

    # Proper 3-legged bronze tripod brazier right beside the bench
    bc = Vector((2.15, 0.55, 0.0))
    for leg_i in range(3):
        la = leg_i * (math.tau / 3.0) + 0.3
        nf.bm_add_tube(bm, [bc + Vector((math.cos(la) * 0.30, math.sin(la) * 0.30, 0.0)), bc + Vector((math.cos(la) * 0.18, math.sin(la) * 0.18, 0.62)), bc + Vector((math.cos(la) * 0.28, math.sin(la) * 0.28, 1.12))], [0.032, 0.026, 0.028], 5, 9)
    hf.bm_add_lathe(bm, bc, [(0.16, 0.96), (0.38, 1.12), (0.40, 1.18), (0.32, 1.16)], 12, 9, smooth=True)
    cf._bm_add_sphere(bm, bc + Vector((0.0, 0.0, 1.20)), (0.24, 0.24, 0.10), 10, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((-2.95, 1.48, 0.03)), 0.34, 0.24, 0.11, 11, rng, subdiv=1)
    nf.link_bm("Pergola_Exedra_Roman", bm, mats, col)


def build_tavern_cluster(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """6. 5.8m bustling Roman taberna & thermopolium patio with striped awning, dining table, dolia & lantern."""
    rng = random.Random(506)
    bm = bmesh.new()
    mats = [
        pal["marble_ivory"],    # 0
        pal["marble_porphyry"], # 1
        pal["plaster_ochre"],   # 2
        pal["clay_terra"],      # 3
        pal["clay_amphora"],    # 4
        pal["timber_oak"],      # 5
        pal["timber_dark"],     # 6
        pal["linen_madder"],    # 7
        pal["linen_cream"],     # 8
        pal["linen_saffron"],   # 9
        pal["bread_crust"],     # 10
        pal["bronze_aged"],     # 11
        pal["lamp_flame"],      # 12
        pal["wicker_gold"],     # 13
    ]
    # Striped timber-and-linen shelter canopy with properly sloped rear (3.02m) & front (2.68m) posts (zero spearing or floating beams!)
    for px in (-2.55, 0.25):
        hf.bm_add_box(bm, Vector((px, -1.35, 1.50)), (0.13, 0.13, 3.00), 6, bevel=0.015)
        hf.bm_add_box(bm, Vector((px, 1.25, 1.33)), (0.13, 0.13, 2.66), 6, bevel=0.015)
        nf.bm_add_tube(bm, [Vector((px, -1.40, 3.00)), Vector((px, 1.32, 2.66))], [0.055, 0.050], 6, 5)
    hf.bm_add_box(bm, Vector((-1.15, -1.35, 2.98)), (3.15, 0.12, 0.12), 5, bevel=0.014)
    hf.bm_add_box(bm, Vector((-1.15, 1.25, 2.66)), (3.15, 0.12, 0.12), 5, bevel=0.014)
    for k in range(6):
        x0 = -2.72 + k * 0.525
        ms = 7 if k % 2 == 0 else (8 if k % 4 == 1 else 9)
        _add_two_sided_roof_panel(bm, x0, x0 + 0.525, -1.42, 1.36, 3.04, 2.70, 0.12, ms)
        cf._bm_add_curtain_sheet(bm, Vector((x0, 1.36, 2.70)), Vector((x0 + 0.525, 1.36, 2.70)), 0.26, ms, segs_u=3, segs_v=2, sag_out=0.03, wave_amp=0.018)

    # Marble thermopolium counter under the canopy
    hf.bm_add_box(bm, Vector((-1.18, -0.30, 0.48)), (2.40, 0.88, 0.96), 2, bevel=0.025)
    hf.bm_add_box(bm, Vector((-1.18, -0.30, 0.98)), (2.52, 0.98, 0.09), 0, bevel=0.018)
    for ix in (-1.92, -1.18, -0.44):
        hf.bm_add_box(bm, Vector((ix, 0.15, 0.50)), (0.48, 0.03, 0.52), 1, bevel=0.008)
        hf.bm_add_lathe(bm, Vector((ix, -0.32, 1.00)), [(0.20, 0.0), (0.23, 0.04), (0.18, 0.07)], 12, 3, smooth=True)
    # Bread loaves & wine jug on counter
    for bx in (-0.82, -0.58):
        cf._bm_add_sphere(bm, Vector((bx, -0.02, 1.08)), (0.14, 0.13, 0.07), 10, subdiv=1)

    # Outdoor oak tavern dining table & 2 benches on the right patio
    tx, ty = 1.68, 0.18
    hf.bm_add_box(bm, Vector((tx, ty, 0.78)), (1.92, 0.92, 0.09), 5, bevel=0.016)
    for lx in (tx - 0.72, tx + 0.72):
        hf.bm_add_box(bm, Vector((lx, ty, 0.38)), (0.12, 0.72, 0.76), 6, bevel=0.014)
    for by in (ty - 0.80, ty + 0.80):
        hf.bm_add_box(bm, Vector((tx, by, 0.46)), (1.82, 0.36, 0.08), 5, bevel=0.014)
        for lx in (tx - 0.68, tx + 0.68):
            hf.bm_add_box(bm, Vector((lx, by, 0.22)), (0.10, 0.30, 0.44), 6, bevel=0.012)
    # Wine amphora, plates & bread on the dining table
    hf.bm_add_lathe(bm, Vector((tx - 0.24, ty, 0.83)), [(0.08, 0.0), (0.13, 0.14), (0.11, 0.28), (0.05, 0.38), (0.08, 0.42)], 10, 4, smooth=True)
    cf._bm_add_sphere(bm, Vector((tx + 0.34, ty + 0.08, 0.90)), (0.16, 0.15, 0.08), 10, subdiv=1)

    # Giant wine dolium vat cleanly clear of front-left post (-2.55, 1.25), leaning amphorae & produce basket!
    hf.bm_add_lathe(bm, Vector((-2.98, 0.42, 0.0)), [(0.26, 0.0), (0.50, 0.28), (0.56, 0.58), (0.44, 0.94), (0.34, 1.06), (0.42, 1.12)], 14, 3, smooth=True)
    hf.bm_add_amphora(bm, Vector((0.36, -1.04, 0.0)), 4, 5, rot=(0.06, -0.05, 0.4), style="dressel20", scale=1.05)
    hf.bm_add_amphora(bm, Vector((0.76, -1.08, 0.0)), 3, 5, rot=(-0.08, 0.05, -0.3), style="dressel24", scale=1.05)
    hf.bm_add_lathe(bm, Vector((2.68, -0.68, 0.0)), [(0.24, 0.0), (0.32, 0.28), (0.34, 0.40)], 12, 13, smooth=True)

    # Warm glowing tavern lantern tucked high over front corner (>=2.45m clearance!)
    _add_hanging_lantern(bm, Vector((0.25, 1.25, 2.68)), 0.26, 11, 12, scale=0.92)
    nf.link_bm("Tavern_Cluster_Roman", bm, mats, col)


def build_covered_wagon(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """7. 6.2m arched linen Roman plaustrum covered freight wagon with spoked wheels & unloaded cargo."""
    bm = bmesh.new()
    mats = [
        pal["timber_oak"],   # 0
        pal["timber_dark"],  # 1
        pal["iron_forged"],  # 2
        pal["canopy_cream"], # 3 (rigid arched canvas tilt — never detaches from wagon ribs!)
        pal["canopy_warm"],  # 4 (rigid arched canvas tilt)
        pal["canopy_warm"],  # 5 (sacks stowed rigidly inside bed — zero billowing out of wagon!)
        pal["clay_amphora"], # 6
        pal["hemp_rope"],    # 7
    ]
    # Heavy oak wagon chassis & slatted sideboards (length along X)
    hf.bm_add_box(bm, Vector((-0.35, 0.0, 0.87)), (3.55, 1.66, 0.16), 1, bevel=0.02)
    for sy in (-0.80, 0.80):
        hf.bm_add_box(bm, Vector((-0.35, sy, 1.23)), (3.52, 0.10, 0.56), 0, bevel=0.015)
    hf.bm_add_box(bm, Vector((-2.08, 0.0, 1.23)), (0.10, 1.62, 0.56), 0, bevel=0.015)
    # Long oak draught tongue & yoke crossbar projecting forward (+X)
    hf.bm_add_box(bm, Vector((2.28, 0.0, 0.77)), (2.25, 0.12, 0.12), 1, rot=(0.0, 0.14, 0.0), bevel=0.014)
    hf.bm_add_box(bm, Vector((3.12, 0.0, 0.67)), (0.16, 1.48, 0.13), 0, bevel=0.016)
    # 4 sturdy iron-rimmed 10-spoke wheels (axle lifted by tire radius 0.062 so bottom sits flush at Z=0.0!)
    for wx, wr in ((-1.38, 0.76), (0.68, 0.64)):
        wz = wr + 0.062
        hf.bm_add_lathe(bm, Vector((wx, 0.0, wz)), [(0.08, -0.98), (0.08, 0.98)], 8, 1, rot=(math.pi * 0.5, 0.0, 0.0), smooth=True)
        for sy in (-0.94, 0.94):
            rim = [Vector((wx + math.cos(a) * wr, sy, wz + math.sin(a) * wr)) for a in [i * math.tau / 16.0 for i in range(17)]]
            nf.bm_add_tube(bm, rim, [0.055] * len(rim), 6, 0, cap_top=False)
            tire = [Vector((wx + math.cos(a) * (wr + 0.04), sy, wz + math.sin(a) * (wr + 0.04))) for a in [i * math.tau / 16.0 for i in range(17)]]
            nf.bm_add_tube(bm, tire, [0.022] * len(tire), 5, 2, cap_top=False)
            for s in range(10):
                a = s * (math.tau / 10.0)
                nf.bm_add_tube(bm, [Vector((wx, sy, wz)), Vector((wx + math.cos(a) * (wr - 0.03), sy, wz + math.sin(a) * (wr - 0.03)))], [0.032, 0.026], 5, 1)

    # Solid arched canvas tilt canopy over bentwood ribs
    segs_x, segs_a = 8, 10
    outer_g: list[list[bmesh.types.BMVert]] = []
    inner_g: list[list[bmesh.types.BMVert]] = []
    for ix in range(segs_x + 1):
        tx = ix / segs_x
        x = -2.14 + tx * 3.58
        rib_bump = 0.035 * abs(math.sin(tx * math.pi * 4.0))
        row_o: list[bmesh.types.BMVert] = []
        row_i: list[bmesh.types.BMVert] = []
        for ia in range(segs_a + 1):
            ang = (ia / segs_a) * math.pi
            ro = 0.86 + rib_bump
            ri = ro - 0.04
            y_o, z_o = math.cos(ang) * ro, 1.51 + math.sin(ang) * (1.24 + rib_bump)
            y_i, z_i = math.cos(ang) * ri, 1.51 + math.sin(ang) * (1.20 + rib_bump)
            row_o.append(bm.verts.new(Vector((x, y_o, z_o))))
            row_i.append(bm.verts.new(Vector((x, y_i, z_i))))
        outer_g.append(row_o)
        inner_g.append(row_i)
    for ix in range(segs_x):
        for ia in range(segs_a):
            f1 = bm.faces.new((outer_g[ix][ia], outer_g[ix + 1][ia], outer_g[ix + 1][ia + 1], outer_g[ix][ia + 1]))
            f1.material_index = 3 if ix % 2 == 0 else 4
            f1.smooth = True
            f2 = bm.faces.new((inner_g[ix][ia], inner_g[ix][ia + 1], inner_g[ix + 1][ia + 1], inner_g[ix + 1][ia]))
            f2.material_index = 4
            f2.smooth = True

    # Visible stacked grain sacks inside wagon & unloaded Dressel amphorae beside rear wheel (authentic from -500 BCE!)
    for sx, sy, sz in ((-1.72, -0.32, 1.23), (-1.72, 0.34, 1.23), (-1.62, 0.0, 1.53)):
        cf._bm_add_sphere(bm, Vector((sx, sy, sz)), (0.34, 0.30, 0.24), 5, subdiv=2)
    hf.bm_add_amphora(bm, Vector((-2.48, 0.72, 0.0)), 6, 0, rot=(0.08, -0.05, 0.8), style="dressel20", scale=1.08)
    hf.bm_add_amphora(bm, Vector((-2.56, -0.58, 0.0)), 6, 0, rot=(0.14, 0.06, 0.4), style="dressel20", scale=1.08)
    hf.bm_add_amphora(bm, Vector((-2.24, -1.04, 0.0)), 6, 0, rot=(-0.08, -0.10, -0.2), style="dressel24", scale=1.02)
    nf.link_bm("Covered_Wagon_Plaustrum_Roman", bm, mats, col)


def build_civic_monument_cluster(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """8. 5.2m stepped Roman honorific rostral column podium flanked by 2 glowing braziers, 2 banners & urns."""
    rng = random.Random(508)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],  # 0
        pal["marble_ivory"],      # 1
        pal["marble_porphyry"],   # 2
        pal["bronze_gilt"],       # 3
        pal["bronze_aged"],       # 4
        pal["linen_crimson"],     # 5
        pal["linen_gold"],        # 6
        pal["lamp_ember"],        # 7
        pal["lamp_flame"],        # 8
        pal["foliage_olive_mid"], # 9
        pal["moss_mid"],          # 10
    ]
    # Broad 2-step travertine & marble civic podium
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.16)), (4.60, 3.60, 0.36), 0, bevel=0.03)
    hf.bm_add_box(bm, Vector((0.0, 0.0, 0.44)), (3.80, 2.86, 0.24), 1, bevel=0.025)
    # Central carved marble pedestal + fluted imperial porphyry column + gilt bronze trophy/eagle orb
    hf.bm_add_box(bm, Vector((0.0, -0.15, 1.18)), (1.28, 1.28, 1.32), 1, bevel=0.03)
    hf.bm_add_box(bm, Vector((0.0, -0.15, 1.90)), (1.46, 1.46, 0.18), 0, bevel=0.024)
    hf.bm_add_lathe(bm, Vector((0.0, -0.15, 1.98)), [(0.42, 0.0), (0.36, 0.16), (0.33, 2.42), (0.44, 2.66), (0.48, 2.76)], 14, 2, smooth=True)
    # Gilded bronze victory globe + winged crest figure atop column
    cf._bm_add_sphere(bm, Vector((0.0, -0.15, 4.96)), (0.28, 0.28, 0.28), 3, subdiv=2)
    hf.bm_add_lathe(bm, Vector((0.0, -0.15, 5.18)), [(0.16, 0.0), (0.14, 0.32), (0.10, 0.56), (0.04, 0.68)], 10, 3, smooth=True)
    for side in (-1.0, 1.0):
        hf.bm_add_box(bm, Vector((side * 0.24, -0.15, 5.46)), (0.38, 0.06, 0.22), 3, rot=(0.0, side * -0.45, 0.0), bevel=0.01)

    # Twin glowing bronze tripod braziers flanking the front steps
    for sx in (-1.45, 1.45):
        hf.bm_add_lathe(bm, Vector((sx, 0.85, 0.52)), [(0.34, 0.0), (0.26, 0.36), (0.14, 0.82), (0.42, 1.08), (0.46, 1.18)], 12, 4, smooth=True)
        cf._bm_add_sphere(bm, Vector((sx, 0.85, 1.72)), (0.32, 0.32, 0.14), 7, subdiv=2)
        hf.bm_add_lathe(bm, Vector((sx, 0.85, 1.76)), [(0.15, 0.0), (0.18, 0.12), (0.08, 0.28), (0.01, 0.42)], 8, 8, smooth=True)
        # Twin tall crimson & gold vexillum civic banners behind the column!
        hf.bm_add_lathe(bm, Vector((sx * 1.12, -0.95, 0.52)), [(0.07, 0.0), (0.055, 3.85)], 8, 4, smooth=True)
        hf.bm_add_lathe(bm, Vector((sx * 1.12, -0.95, 4.18)), [(0.03, -0.62), (0.03, 0.62)], 6, 3, rot=(0.0, math.pi * 0.5, 0.0), smooth=True)
        cf._bm_add_curtain_sheet(bm, Vector((sx * 1.12 - 0.54, -0.89, 4.16)), Vector((sx * 1.12 + 0.54, -0.89, 4.16)), 1.65, 5, segs_u=6, segs_v=5, sag_out=0.14, wave_amp=0.04)
        cf._bm_add_curtain_sheet(bm, Vector((sx * 1.12 - 0.54, -0.87, 2.58)), Vector((sx * 1.12 + 0.54, -0.87, 2.58)), 0.22, 6, segs_u=6, segs_v=2, sag_out=0.12, wave_amp=0.04)

    # Carved front marble votive altar & corner mossy cushions
    hf.bm_add_box(bm, Vector((0.0, 0.96, 0.96)), (0.96, 0.64, 0.84), 1, bevel=0.025)
    cf._bm_add_sphere(bm, Vector((0.0, 0.96, 1.44)), (0.20, 0.20, 0.10), 7, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((-2.26, 1.66, 0.04)), 0.36, 0.26, 0.11, 10, rng, subdiv=1)
    nf.bm_add_moss_pillow(bm, Vector((2.24, -1.62, 0.04)), 0.34, 0.24, 0.10, 10, rng, subdiv=1)
    nf.link_bm("Civic_Monument_Cluster_Roman", bm, mats, col)


def build_plaza_tree_planter(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """9. 4.0m sculpted octagonal marble plaza tree-seat curb with lush 6m painterly Mediterranean tree & lantern."""
    rng = random.Random(509)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],     # 0
        pal["marble_ivory"],         # 1
        pal["soil_dark"],            # 2
        pal["moss_mid"],             # 3
        pal["moss_gold"],            # 4
        pal["bark_dark"],            # 5
        pal["bark_warm"],            # 6
        pal["foliage_olive_dark"],   # 7
        pal["foliage_olive_mid"],    # 8
        pal["foliage_olive_lit"],    # 9
        pal["foliage_poppy_red"],    # 10
        pal["foliage_blossom_gold"], # 11
        pal["bronze_aged"],          # 12
        pal["lamp_flame"],           # 13
    ]
    # Broad octagonal travertine seat-curb with overhanging Carrara marble bench ledge
    hf.bm_add_lathe(
        bm,
        Vector((0.0, 0.0, -0.04)),
        [(1.96, 0.0), (1.96, 0.16), (1.82, 0.18), (1.80, 0.54), (2.02, 0.60), (2.02, 0.72), (1.58, 0.72), (1.55, 0.45)],
        8,
        0,
        smooth=False,
    )
    hf.bm_add_lathe(bm, Vector((0.0, 0.0, 0.60)), [(2.04, 0.0), (2.04, 0.11), (1.56, 0.11)], 8, 1, smooth=False)
    # Domed dark soil + rich moss cushions + arched grass blades + 3D cupped poppies & marigolds around root flare!
    cf._bm_add_sphere(bm, Vector((0.0, 0.0, 0.48)), (1.54, 1.54, 0.28), 2, subdiv=2)
    for k in range(10):
        a = k * (math.tau / 10.0) + rng.uniform(-0.2, 0.2)
        rr = rng.uniform(0.55, 1.32)
        nf.bm_add_moss_pillow(bm, Vector((math.cos(a) * rr, math.sin(a) * rr, 0.66)), rng.uniform(0.32, 0.52), rng.uniform(0.28, 0.44), rng.uniform(0.14, 0.22), 3 if k % 2 == 0 else 4, rng, subdiv=1)
        if k % 2 == 0:
            p0 = Vector((math.cos(a) * (rr + 0.08), math.sin(a) * (rr + 0.08), 0.68))
            p1 = p0 + Vector((math.cos(a) * 0.06, math.sin(a) * 0.06, rng.uniform(0.24, 0.38)))
            nf.bm_add_tube(bm, [p0, p1], [0.012, 0.008], 4, 8, cap_top=False)
            nf.bm_add_cupped_blossom(bm, p1, Vector((math.cos(a) * 0.2, math.sin(a) * 0.2, 1.0)), 0.095, 4 if k % 4 == 0 else 5, 10 if k % 4 == 0 else 11, 11, cup_depth=0.34, spin=rng.uniform(0.0, math.tau))
    for k in range(32):
        a = (k / 32.0) * math.tau + rng.uniform(-0.25, 0.25)
        rr = rng.uniform(0.42, 1.36)
        nf.bm_add_blade(bm, Vector((math.cos(a) * rr, math.sin(a) * rr, 0.64)), a + rng.uniform(-0.4, 0.4), rng.uniform(0.22, 0.44), rng.uniform(0.10, 0.20), rng.uniform(0.036, 0.052), 8 if k % 2 == 0 else 9)

    # Gnarled sculpted Mediterranean trunk with buttress roots, 5 sweeping primary boughs & secondary woody branches
    # (Crowned with 100% authentic Villa Rustica painterly brush-leaf card clouds in Three.js — ZERO plastic icosphere balloons!)
    trunk = [
        Vector((0.0, 0.0, 0.56)),
        Vector((0.10, -0.08, 1.48)),
        Vector((-0.06, 0.08, 2.45)),
        Vector((0.04, 0.02, 3.25)),
    ]
    nf.bm_add_tube(bm, trunk, [0.42, 0.30, 0.24, 0.18], 9, 5)
    # Flaring gnarled root knees gripping the mossy planter bed
    for rk in range(4):
        ra = rk * (math.tau / 4.0) + 0.35
        nf.bm_add_tube(bm, [Vector((math.cos(ra) * 0.22, math.sin(ra) * 0.22, 1.05)), Vector((math.cos(ra) * 0.78, math.sin(ra) * 0.78, 0.62))], [0.16, 0.07], 6, 5)
    boughs = [
        (Vector((0.02, 0.02, 2.72)), Vector((1.58, 0.68, 3.96))),
        (Vector((-0.02, 0.05, 2.84)), Vector((-1.52, 0.88, 4.14))),
        (Vector((0.04, -0.04, 2.68)), Vector((0.86, -1.54, 3.88))),
        (Vector((-0.04, -0.02, 2.90)), Vector((-1.18, -1.28, 4.24))),
        (Vector((0.02, 0.04, 3.18)), Vector((0.12, 0.18, 4.92))),
    ]
    for bi, (p0, p1) in enumerate(boughs):
        mid = (p0 + p1) * 0.5 + Vector((0.0, 0.0, 0.28))
        nf.bm_add_tube(bm, [p0, mid, p1], [0.16, 0.11, 0.055], 7, 6)
        b_dir = (p1 - p0).normalized()
        side_b = b_dir.cross(Vector((0.0, 0.0, 1.0)))
        if side_b.length < 1e-4:
            side_b = Vector((1.0, 0.0, 0.0))
        side_b.normalize()
        for fork_s in (-1.0, 1.0):
            fork_tip = p1 + b_dir * 0.55 + side_b * (fork_s * 0.52) + Vector((0.0, 0.0, 0.38))
            nf.bm_add_tube(bm, [mid.lerp(p1, 0.68), fork_tip], [0.068, 0.024], 5, 6)

    # Cozy hanging bronze lantern anchored directly into Bough 0 underside (z=3.78, zero air gap!)
    _add_hanging_lantern(bm, Vector((1.22, 0.52, 3.78)), 0.72, 12, 13, scale=1.16)
    nf.link_bm("Plaza_Tree_Planter_Roman", bm, mats, col)


def run_all() -> dict[str, int]:
    scn, col = nf.make_clean_forge_scene("RomanCityEnsemblesForge")
    pal = cf.build_civic_palette()
    jobs = [
        ("market-pavilion.glb", lambda: build_market_pavilion(col, pal)),
        ("street-garland.glb", lambda: build_street_garland(col, pal)),
        ("plaza-fountain.glb", lambda: build_plaza_fountain(col, pal)),
        ("roman-garden-bed.glb", lambda: build_roman_garden_bed(col, pal)),
        ("pergola-exedra.glb", lambda: build_pergola_exedra(col, pal)),
        ("tavern-cluster.glb", lambda: build_tavern_cluster(col, pal)),
        ("covered-wagon.glb", lambda: build_covered_wagon(col, pal)),
        ("civic-monument-cluster.glb", lambda: build_civic_monument_cluster(col, pal)),
        ("plaza-tree-planter.glb", lambda: build_plaza_tree_planter(col, pal)),
    ]
    report: dict[str, int] = {}
    for fname, builder in jobs:
        nf.clear_collection(col)
        builder()
        tris = nf.export_collection_glb(col, OUT_DIR / fname)
        report[fname] = tris
        print(f"[ensemble-forge] Exported {fname:26s} -> {tris:5d} tris")

    # Stage 3x3 showcase diorama for Blender visual verification via `look()`
    nf.clear_collection(col)
    for idx, (fname, builder) in enumerate(jobs):
        before = set(col.objects)
        builder()
        row = idx // 3
        col_i = idx % 3
        loc = Vector(((col_i - 1.0) * 8.6, (row - 1.0) * 7.4, 0.0))
        for obj in set(col.objects) - before:
            obj.location = loc
            obj.name = f"Ens_{fname[:-4]}"

    sun_data = bpy.data.lights.new("EnsembleSun", type="SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.92, 0.78)
    sun_obj = bpy.data.objects.new("EnsembleSun", sun_data)
    sun_obj.rotation_euler = Euler((math.radians(52), 0.0, math.radians(-35)), "XYZ")
    scn.collection.objects.link(sun_obj)
    return report


if __name__ == "__main__":
    run_all()
