"""Procedural Blender 5.0 Tiny Glade Roman Occupations, Trades, Domestic & Military Props Forge.

Procedurally builds 10 bold, multi-element Roman occupational, trade, domestic, harbor & military
`.glb` ensembles directly into `public/worlds/cities/props/` so every residential alley, workshop
lane, market district, harbor quay, garrison & gate tells the rich living story of Rome's people:
  1. bakery-oven-stall.glb        - Pistrinum beehive brick bread oven, glowing embers, Pompeian mill & loaves
  2. smithy-forge-stall.glb       - Fabrica roofed charcoal forge, anvil on stump, quench tub & weapon/tool rack
  3. fullery-dye-vats.glb         - Fullonica stone dye vats (crimson/indigo/saffron) & swaying dyed togas
  4. legionary-watchpost.glb      - Castra/Vigiles barricade, sudis stakes, scuta shield & pila rack, signum & brazier
  5. sculptor-mason-yard.glb      - Officina marmoraria A-frame hoist, marble column drum, ashlar blocks & tiles
  6. potter-kiln-stall.glb        - Figlina updraft clay kiln, glowing flue, terra sigillata shelves & kick-wheel
  7. laundry-alley-line.glb       - Twin timber poles with sagging double hemp ropes & 7 wind-swaying Roman tunics
  8. harbor-cargo-stack.glb       - Emporium dock pallet, strapped amphora pyramid, casks, marble block & lectern
  9. herbalist-apothecary-stall.glb - Taberna medica striped awning, hanging herb bundles, phials, mortar & scale
 10. fishmonger-butcher-stall.glb - Macellum crimson-striped wet marble counter, meat rail, block & garum dolia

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

import roman_civic_living_props_forge as cf
import roman_flora_and_nature_forge as nf
import roman_hero_props_forge as hf


def _add_roof_tiles(
    bm: bmesh.types.BMesh,
    center: Vector,
    width: float,
    slope_len: float,
    pitch_rad: float,
    yaw_rad: float,
    mat_tile_a: int,
    mat_tile_b: int,
    n_cols: int = 8,
    n_rows: int = 4,
) -> None:
    """Adds a chunky Tiny Glade sloped Roman tegula + half-round imbrex tile canopy."""
    rot_m = Euler((pitch_rad, 0.0, yaw_rad), "XYZ").to_matrix().to_4x4()
    # Solid timber roof deck underneath so zero light leaks through
    hf.bm_add_box(bm, center + (rot_m @ Vector((0.0, 0.0, -0.04))), (width + 0.08, slope_len + 0.06, 0.06), mat_tile_b, rot=(pitch_rad, 0.0, yaw_rad), bevel=0.01)
    col_w = width / n_cols
    row_l = slope_len / n_rows
    for ci in range(n_cols):
        cx = -width * 0.5 + (ci + 0.5) * col_w
        for ri in range(n_rows):
            cy = -slope_len * 0.5 + (ri + 0.5) * row_l
            m = mat_tile_a if (ci + ri) % 2 == 0 else mat_tile_b
            loc = center + (rot_m @ Vector((cx, cy, 0.02 + ri * 0.008)))
            hf.bm_add_box(bm, loc, (col_w * 0.94, row_l * 1.04, 0.045), m, rot=(pitch_rad, 0.0, yaw_rad), bevel=0.008)
        # Half-round imbrex ridge covering joint between tegulae
        if ci < n_cols - 1:
            ix = -width * 0.5 + (ci + 1) * col_w
            p0 = center + (rot_m @ Vector((ix, -slope_len * 0.52, 0.06)))
            p1 = center + (rot_m @ Vector((ix, slope_len * 0.52, 0.06)))
            nf.bm_add_tube(bm, [p0, p1], [0.042, 0.042], 6, mat_tile_a if ci % 2 == 0 else mat_tile_b)


def _add_striped_canopy(
    bm: bmesh.types.BMesh,
    center: Vector,
    width: float,
    depth: float,
    pitch_rad: float,
    mat_a: int,
    mat_b: int,
    stripes: int = 6,
) -> None:
    """Adds a chunky slightly sagging striped Roman linen velum awning + scalloped front valance."""
    sw = width / stripes
    rot_m = Euler((pitch_rad, 0.0, 0.0), "XYZ").to_matrix().to_4x4()
    for si in range(stripes):
        sx = -width * 0.5 + (si + 0.5) * sw
        m = mat_a if si % 2 == 0 else mat_b
        loc = center + (rot_m @ Vector((sx, 0.0, 0.0)))
        hf.bm_add_box(bm, loc, (sw * 0.99, depth, 0.036), m, rot=(pitch_rad, 0.0, 0.0), bevel=0.006)
        # Hanging front valance flap
        p0 = center + (rot_m @ Vector((sx - sw * 0.49, -depth * 0.50, -0.01)))
        p1 = center + (rot_m @ Vector((sx + sw * 0.49, -depth * 0.50, -0.01)))
        cf._bm_add_curtain_sheet(bm, p0, p1, 0.30, m, segs_u=3, segs_v=2, sag_out=0.04, wave_amp=0.018, thickness=0.022)


def _add_scored_loaf(bm: bmesh.types.BMesh, pos: Vector, radius: float, mat_bread: int) -> None:
    """Adds a classic Roman panis quadratus scored round loaf."""
    prof = [
        (radius * 0.84, 0.0),
        (radius * 1.00, radius * 0.22),
        (radius * 0.94, radius * 0.44),
        (radius * 0.64, radius * 0.58),
        (radius * 0.05, radius * 0.62),
    ]
    hf.bm_add_lathe(bm, pos, prof, 10, mat_bread, smooth=True)


# --------------------------------------------------------------------------------------------------
# 1. bakery-oven-stall.glb (Pistrinum — beehive brick bread oven, glowing mouth, mill & loaves)
# --------------------------------------------------------------------------------------------------
def build_bakery_oven_stall(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7101)
    mats = [
        pal["stone_travertine"],  # 0
        pal["plaster_cream"],     # 1
        pal["clay_terra"],        # 2
        pal["clay_warm"],         # 3
        pal["lamp_ember"],        # 4
        pal["charcoal_bed"],      # 5
        pal["stone_dove"],        # 6
        pal["timber_oak"],        # 7
        pal["timber_plank"],      # 8
        pal["linen_cream"],       # 9
        pal["bread_crust"],       # 10
        pal["burlap_tan"],        # 11
        pal["hemp_rope"],         # 12
        pal["moss_mid"],          # 13
    ]
    bm = bmesh.new()

    # Stone & brick oven podium at left (-0.95, 0.15)
    oven_c = Vector((-0.95, 0.20, 0.0))
    hf.bm_add_box(bm, oven_c + Vector((0.0, 0.0, 0.44)), (1.58, 1.54, 0.88), 0, bevel=0.03)
    hf.bm_add_box(bm, oven_c + Vector((0.0, -0.04, 0.92)), (1.68, 1.66, 0.12), 2, bevel=0.02)
    # Recessed firewood arch cubby under oven plinth (flush inside plinth front y=-0.57..-0.77)
    hf.bm_add_box(bm, oven_c + Vector((0.0, -0.71, 0.32)), (0.76, 0.14, 0.52), 5, bevel=0.01)
    for lx in (-0.22, -0.06, 0.10, 0.24):
        nf.bm_add_tube(bm, [oven_c + Vector((lx, -0.82, 0.12)), oven_c + Vector((lx, -0.64, 0.12))], [0.055, 0.052], 6, 7)
        nf.bm_add_tube(bm, [oven_c + Vector((lx * 0.85, -0.80, 0.22)), oven_c + Vector((lx * 0.85, -0.64, 0.22))], [0.048, 0.046], 6, 8)

    # Plastered & brick-patched Pompeian beehive bread-oven dome (0.98m -> 2.16m, authentic front-vented dome!)
    dome_prof = [
        (0.74, 0.96),
        (0.76, 1.18),
        (0.70, 1.48),
        (0.56, 1.76),
        (0.36, 1.98),
        (0.14, 2.12),
        (0.02, 2.16),
    ]
    hf.bm_add_lathe(bm, oven_c, dome_prof, 14, 1, smooth=True)
    # Brick oven mouth arch & front smoke hood projecting forward (-Y) with flush recessed glowing ember bed!
    hf.bm_add_box(bm, oven_c + Vector((0.0, -0.68, 1.24)), (0.64, 0.38, 0.56), 2, bevel=0.03)
    hf.bm_add_box(bm, oven_c + Vector((0.0, -0.70, 1.62)), (0.52, 0.30, 0.26), 2, bevel=0.02)
    hf.bm_add_box(bm, oven_c + Vector((0.0, -0.81, 1.18)), (0.42, 0.14, 0.36), 5, bevel=0.01)
    for ex, ey, ez in ((-0.12, -0.84, 1.06), (0.0, -0.85, 1.08), (0.12, -0.84, 1.05), (-0.05, -0.84, 1.14), (0.07, -0.84, 1.13)):
        cf._bm_add_sphere(bm, oven_c + Vector((ex, ey, ez)), (0.085, 0.06, 0.065), 4, subdiv=1)

    # Long wooden baker's peel leaning cleanly above ground (blade minZ >= 0.03!)
    nf.bm_add_tube(bm, [Vector((-0.05, -0.85, 0.08)), Vector((-0.26, -0.58, 1.88))], [0.024, 0.020], 6, 8)
    hf.bm_add_box(bm, Vector((-0.02, -0.88, 0.22)), (0.28, 0.03, 0.34), 8, rot=(-0.18, 0.12, 0.0), bevel=0.008)

    # Pompeian basalt hourglass grain mill (mola asinaria) at back-right (1.02, 0.42)
    mill_c = Vector((1.05, 0.42, 0.0))
    hf.bm_add_lathe(bm, mill_c, [(0.44, 0.0), (0.42, 0.56), (0.34, 0.62)], 12, 0, smooth=False)
    hf.bm_add_lathe(bm, mill_c, [(0.34, 0.62), (0.22, 0.96), (0.38, 1.34), (0.36, 1.42), (0.24, 1.38)], 14, 6, smooth=True)
    # Turning crossbars of the mill
    nf.bm_add_tube(bm, [mill_c + Vector((-0.62, 0.0, 0.98)), mill_c + Vector((0.62, 0.0, 0.98))], [0.042, 0.042], 6, 7)

    # Timber baker's display counter at front-right (0.76, -0.62) covered with cream linen & 8 Roman loaves!
    cnt_c = Vector((0.76, -0.62, 0.0))
    for lx in (-0.64, 0.64):
        for ly in (-0.30, 0.30):
            hf.bm_add_box(bm, cnt_c + Vector((lx, ly, 0.42)), (0.10, 0.10, 0.84), 7, bevel=0.012)
    hf.bm_add_box(bm, cnt_c + Vector((0.0, 0.0, 0.86)), (1.46, 0.78, 0.07), 8, bevel=0.012)
    hf.bm_add_box(bm, cnt_c + Vector((0.0, 0.0, 0.905)), (1.34, 0.72, 0.025), 9, bevel=0.006)
    cf._bm_add_curtain_sheet(bm, cnt_c + Vector((-0.66, -0.37, 0.90)), cnt_c + Vector((0.66, -0.37, 0.90)), 0.34, 9, segs_u=6, segs_v=3, sag_out=0.03, wave_amp=0.016)
    # Scored panis quadratus loaves stacked on the counter
    loaf_pos = [
        (-0.44, -0.10, 0.92), (-0.16, -0.12, 0.92), (0.14, -0.10, 0.92), (0.44, -0.08, 0.92),
        (-0.30, 0.14, 0.92), (0.02, 0.14, 0.92), (0.32, 0.14, 0.92), (-0.14, 0.02, 1.04),
    ]
    for lx, ly, lz in loaf_pos:
        _add_scored_loaf(bm, cnt_c + Vector((lx, ly, lz)), rng.uniform(0.115, 0.135), 10)

    # Bulging grain/flour sacks tucked beside counter & oven
    hf.bm_add_sack(bm, Vector((1.62, -0.32, 0.0)), 0.25, 0.22, 0.56, 11, 12, rng, upright=True, yaw=0.4)
    hf.bm_add_sack(bm, Vector((1.56, -0.78, 0.0)), 0.23, 0.21, 0.50, 11, 12, rng, upright=True, yaw=-0.5)
    hf.bm_add_sack(bm, Vector((-1.62, -0.58, 0.0)), 0.26, 0.20, 0.42, 11, 12, rng, upright=False, yaw=0.2)

    # Velvety moss cushions tucked around damp oven stone base
    nf.bm_add_moss_pillow(bm, oven_c + Vector((-0.82, 0.34, 0.02)), 0.34, 0.26, 0.12, 13, rng)
    nf.bm_add_moss_pillow(bm, oven_c + Vector((-0.78, -0.52, 0.02)), 0.28, 0.22, 0.10, 13, rng)

    nf.link_bm("Bakery_Oven_Stall_Roman", bm, mats, col)


# --------------------------------------------------------------------------------------------------
# 2. smithy-forge-stall.glb (Fabrica — roofed charcoal forge, anvil on stump, quench tub & rack)
# --------------------------------------------------------------------------------------------------
def build_smithy_forge_stall(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7102)
    mats = [
        pal["stone_tufa"],        # 0
        pal["stone_field"],       # 1
        pal["clay_terra"],        # 2
        pal["clay_warm"],         # 3
        pal["timber_dark"],       # 4
        pal["timber_oak"],        # 5
        pal["bark_dark"],         # 6
        pal["iron_forged"],       # 7
        pal["bronze_aged"],       # 8
        pal["lamp_ember"],        # 9
        pal["charcoal_bed"],      # 10
        pal["water_basin"],       # 11
        pal["moss_deep"],         # 12
    ]
    bm = bmesh.new()

    # Heavy timber lean-to workshop shelter posts + pitched terracotta tile roof
    posts = [(-1.68, -1.05, 2.42), (1.68, -1.05, 2.42), (-1.68, 1.05, 2.86), (1.68, 1.05, 2.86)]
    for px, py, ph in posts:
        hf.bm_add_box(bm, Vector((px, py, ph * 0.5)), (0.16, 0.16, ph), 4, bevel=0.016)
        hf.bm_add_box(bm, Vector((px, py, 0.14)), (0.26, 0.26, 0.28), 0, bevel=0.02)
    hf.bm_add_box(bm, Vector((0.0, -1.05, 2.38)), (3.56, 0.15, 0.16), 4, bevel=0.014)
    hf.bm_add_box(bm, Vector((0.0, 1.05, 2.82)), (3.56, 0.15, 0.16), 4, bevel=0.014)
    for rx in (-1.65, -0.55, 0.55, 1.65):
        nf.bm_add_tube(bm, [Vector((rx, -1.24, 2.40)), Vector((rx, 1.24, 2.90))], [0.068, 0.068], 6, 5)
    # Positive +11.5 deg X-pitch lowers front (-Y) and raises rear (+Y) flush onto rafters!
    _add_roof_tiles(bm, Vector((0.0, 0.0, 2.74)), 3.76, 2.66, math.radians(11.5), 0.0, 2, 3, n_cols=9, n_rows=4)

    # Stone & brick blacksmith forge hearth at left (-0.86, 0.25) with glowing charcoal bed + hood chimney
    fg_c = Vector((-0.86, 0.25, 0.0))
    hf.bm_add_box(bm, fg_c + Vector((0.0, 0.0, 0.48)), (1.28, 1.12, 0.96), 0, bevel=0.03)
    hf.bm_add_box(bm, fg_c + Vector((0.0, 0.44, 1.56)), (1.16, 0.24, 1.28), 1, bevel=0.025)
    # Tapered chimney hood passing up through roof
    hf.bm_add_lathe(bm, fg_c + Vector((0.0, 0.25, 1.85)), [(0.44, 0.0), (0.30, 0.95), (0.22, 1.48), (0.26, 1.56)], 8, 2, smooth=False)
    # Glowing coal mound
    hf.bm_add_box(bm, fg_c + Vector((0.0, -0.05, 0.98)), (0.86, 0.72, 0.12), 10, bevel=0.02)
    for _ in range(9):
        cf._bm_add_sphere(bm, fg_c + Vector((rng.uniform(-0.28, 0.28), rng.uniform(-0.24, 0.18), rng.uniform(1.02, 1.12))), (0.09, 0.08, 0.065), 9, subdiv=1)

    # Heavy forged iron horn-anvil on gnarled oak stump at center-right (0.22, -0.25)
    anv_c = Vector((0.22, -0.25, 0.0))
    hf.bm_add_lathe(bm, anv_c, [(0.34, 0.0), (0.29, 0.16), (0.27, 0.68), (0.28, 0.72)], 10, 6, smooth=True)
    hf.bm_add_box(bm, anv_c + Vector((0.0, 0.0, 0.80)), (0.38, 0.22, 0.16), 7, bevel=0.015)
    hf.bm_add_box(bm, anv_c + Vector((0.0, 0.0, 0.96)), (0.56, 0.24, 0.18), 7, bevel=0.015)
    # Tapered horn on +X side of anvil
    nf.bm_add_tube(bm, [anv_c + Vector((0.24, 0.0, 0.97)), anv_c + Vector((0.56, 0.0, 0.95))], [0.095, 0.022], 7, 7)

    # Iron-hooped oak water-quench tub beside anvil (0.98, -0.45)
    qt_c = Vector((0.98, -0.45, 0.0))
    hf.bm_add_lathe(bm, qt_c, [(0.30, 0.0), (0.35, 0.62), (0.31, 0.62), (0.28, 0.50)], 14, 5, smooth=True)
    for hz in (0.16, 0.48):
        hf.bm_add_lathe(bm, qt_c, [(0.34, hz - 0.02), (0.36, hz - 0.02), (0.36, hz + 0.02), (0.34, hz + 0.02)], 14, 7, smooth=False, cap_bottom=False, cap_top=False)
    hf.bm_add_lathe(bm, qt_c, [(0.02, 0.56), (0.31, 0.56)], 12, 11, smooth=False, cap_bottom=False, cap_top=True)

    # Weapon & tool rack at back-right (1.02, 0.64) with gladius blades, hammers & tongs + bronze ingots
    rk_c = Vector((1.02, 0.64, 0.0))
    hf.bm_add_box(bm, rk_c + Vector((-0.52, 0.0, 0.62)), (0.09, 0.36, 1.24), 4, bevel=0.01)
    hf.bm_add_box(bm, rk_c + Vector((0.52, 0.0, 0.62)), (0.09, 0.36, 1.24), 4, bevel=0.01)
    hf.bm_add_box(bm, rk_c + Vector((0.0, 0.0, 0.36)), (1.10, 0.28, 0.08), 5, bevel=0.01)
    hf.bm_add_box(bm, rk_c + Vector((0.0, 0.0, 0.96)), (1.10, 0.14, 0.08), 5, bevel=0.01)
    for bx in (-0.34, -0.14, 0.08, 0.28):
        hf.bm_add_box(bm, rk_c + Vector((bx, -0.05, 0.78)), (0.055, 0.02, 0.72), 7, rot=(0.08, 0.0, 0.0), bevel=0.004)
        hf.bm_add_box(bm, rk_c + Vector((bx, -0.02, 1.15)), (0.14, 0.035, 0.04), 8, bevel=0.004)
        nf.bm_add_tube(bm, [rk_c + Vector((bx, -0.02, 1.15)), rk_c + Vector((bx, -0.01, 1.32))], [0.020, 0.022], 6, 5)
    # Stacked bronze & iron bar ingots at base of rack
    for ix, iy, iz in ((-0.26, -0.06, 0.44), (-0.08, -0.05, 0.44), (0.10, -0.06, 0.44), (-0.17, -0.05, 0.51)):
        hf.bm_add_box(bm, rk_c + Vector((ix, iy, iz)), (0.14, 0.24, 0.065), 8 if ix < 0 else 7, bevel=0.008)

    # Damp moss tucked around forge stone base
    nf.bm_add_moss_pillow(bm, Vector((-1.56, 0.65, 0.02)), 0.34, 0.28, 0.11, 12, rng)
    nf.bm_add_moss_pillow(bm, Vector((1.58, -0.82, 0.02)), 0.28, 0.22, 0.09, 12, rng)

    nf.link_bm("Smithy_Forge_Stall_Roman", bm, mats, col)


# --------------------------------------------------------------------------------------------------
# 3. fullery-dye-vats.glb (Fullonica — 3 colored dye vats + swaying hanging dyed woolen togas)
# --------------------------------------------------------------------------------------------------
def build_fullery_dye_vats(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7103)
    mats = [
        pal["stone_travertine"],  # 0
        pal["plaster_ochre"],     # 1
        pal["timber_oak"],        # 2
        pal["timber_plank"],      # 3
        pal["hemp_rope"],         # 4
        pal["linen_crimson"],     # 5
        pal["linen_indigo"],      # 6
        pal["linen_saffron"],     # 7
        pal["linen_cream"],       # 8
        pal["linen_madder"],      # 9
        pal["clay_amphora"],      # 10
        pal["clay_pale"],         # 11
        pal["moss_mid"],          # 12
        pal["water_dye_crimson"], # 13 (shimmering water shader class 9!)
        pal["water_dye_indigo"],  # 14
        pal["water_dye_saffron"], # 15
    ]
    bm = bmesh.new()

    # Three Roman stone & lime-plastered fulling/dyeing vats in a low masonry curb (-1.22, 0.0, +1.22)
    vat_cols = [13, 14, 15]  # Shimmering dyed liquid surfaces: madder crimson, woad indigo, weld saffron
    for idx, vx in enumerate((-1.15, 0.0, 1.15)):
        vc = Vector((vx, -0.42, 0.0))
        hf.bm_add_box(bm, vc + Vector((0.0, 0.0, 0.36)), (1.02, 0.96, 0.72), 1 if idx == 1 else 0, bevel=0.025)
        # Rim curb walls surrounding dyed liquor pool
        hf.bm_add_box(bm, vc + Vector((0.0, -0.42, 0.76)), (1.04, 0.14, 0.14), 0, bevel=0.015)
        hf.bm_add_box(bm, vc + Vector((0.0, 0.42, 0.76)), (1.04, 0.14, 0.14), 0, bevel=0.015)
        hf.bm_add_box(bm, vc + Vector((-0.44, 0.0, 0.76)), (0.14, 0.76, 0.14), 0, bevel=0.015)
        hf.bm_add_box(bm, vc + Vector((0.44, 0.0, 0.76)), (0.14, 0.76, 0.14), 0, bevel=0.015)
        # Rich dyed liquid surface inside vat
        hf.bm_add_box(bm, vc + Vector((0.0, 0.0, 0.73)), (0.76, 0.72, 0.05), vat_cols[idx], bevel=0.005)

    # Tall arched oak cloth-drying frame behind the vats (y = +0.62, h = 2.68m)
    for px in (-1.75, 1.75):
        hf.bm_add_box(bm, Vector((px, 0.62, 1.34)), (0.14, 0.14, 2.68), 2, bevel=0.014)
        hf.bm_add_box(bm, Vector((px, 0.62, 0.12)), (0.36, 0.36, 0.24), 0, bevel=0.02)
    hf.bm_add_box(bm, Vector((0.0, 0.62, 2.60)), (3.76, 0.12, 0.12), 2, bevel=0.012)
    hf.bm_add_box(bm, Vector((0.0, 0.62, 1.12)), (3.56, 0.08, 0.08), 3, bevel=0.01)

    # 5 swaying double-sided dyed Roman togas hanging cleanly in front of frame (y=0.52, billowing forward -Y, zero rail clipping!)
    drape_specs = [
        (-1.48, -0.92, 2.58, 1.24, 5),
        (-0.82, -0.26, 2.58, 1.12, 8),
        (-0.16, 0.38, 2.58, 1.28, 7),
        (0.48, 1.00, 2.58, 1.16, 6),
        (1.08, 1.56, 2.58, 1.22, 9),
    ]
    for x0, x1, top_z, drop_h, mat_i in drape_specs:
        cf._bm_add_curtain_sheet(
            bm,
            Vector((x0, 0.52, top_z)),
            Vector((x1, 0.52, top_z)),
            drop_h,
            mat_i,
            segs_u=5,
            segs_v=5,
            sag_out=-0.06,
            wave_amp=0.035,
            thickness=0.024,
        )

    # Amphorae of fuller's earth & rolled cloth bolts resting on grounded 4-legged bench!
    hf.bm_add_amphora(bm, Vector((-1.82, -0.45, 0.0)), 10, 11, rot=(0.0, 0.06, 0.3), style="dressel20", scale=0.92)
    hf.bm_add_amphora(bm, Vector((1.84, -0.32, 0.0)), 10, 11, rot=(0.05, -0.05, -0.4), style="dressel24", scale=0.95)
    # Grounded 4-legged low oak bench holding rolled fabric bolts (zero floating bench!)
    hf.bm_add_box(bm, Vector((1.72, 0.15, 0.24)), (0.48, 0.62, 0.06), 3, bevel=0.008)
    for blx in (1.54, 1.90):
        for bly in (-0.10, 0.40):
            hf.bm_add_box(bm, Vector((blx, bly, 0.11)), (0.06, 0.06, 0.22), 2, bevel=0.006)
    nf.bm_add_tube(bm, [Vector((1.55, -0.06, 0.36)), Vector((1.92, -0.06, 0.36))], [0.095, 0.095], 8, 5)
    nf.bm_add_tube(bm, [Vector((1.55, 0.18, 0.36)), Vector((1.92, 0.18, 0.36))], [0.095, 0.095], 8, 6)
    nf.bm_add_tube(bm, [Vector((1.56, 0.06, 0.50)), Vector((1.91, 0.06, 0.50))], [0.090, 0.090], 8, 8)

    # Wet damp moss pillows along the fulling vat bases
    nf.bm_add_moss_pillow(bm, Vector((-1.62, -0.88, 0.02)), 0.34, 0.24, 0.11, 12, rng)
    nf.bm_add_moss_pillow(bm, Vector((0.56, -0.94, 0.02)), 0.30, 0.22, 0.10, 12, rng)

    nf.link_bm("Fullery_Dye_Vats_Roman", bm, mats, col)


# --------------------------------------------------------------------------------------------------
# 4. legionary-watchpost.glb (Castra / Vigiles / Praetorian guard barricade, scuta, pila & signum)
# --------------------------------------------------------------------------------------------------
def build_legionary_watchpost(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7104)
    mats = [
        pal["stone_travertine"],  # 0
        pal["timber_oak"],        # 1
        pal["timber_plank"],      # 2
        pal["linen_crimson"],     # 3
        pal["bronze_gilt"],       # 4
        pal["iron_forged"],       # 5
        pal["lamp_flame"],        # 6
        pal["charcoal_bed"],      # 7
        pal["burlap_tan"],        # 8
        pal["hemp_rope"],         # 9
        pal["moss_deep"],         # 10
        pal["shield_crimson"],    # 11 (rigid painted leather/wood scuta — zero cloth wind flutter!)
    ]
    bm = bmesh.new()

    # Low stone-and-oak guard barricade across front (-Y) flanked by pointed Roman sudis palisade stakes
    hf.bm_add_box(bm, Vector((0.0, -0.82, 0.42)), (2.56, 0.42, 0.84), 0, bevel=0.025)
    hf.bm_add_box(bm, Vector((0.0, -0.82, 0.88)), (2.68, 0.50, 0.10), 1, bevel=0.015)
    for side in (-1.0, 1.0):
        for k in range(3):
            sx = side * (1.42 + k * 0.24)
            sy = -0.82 + (k % 2) * 0.14
            nf.bm_add_tube(bm, [Vector((sx, sy, 0.0)), Vector((sx + side * 0.14, sy - 0.18, 1.48))], [0.062, 0.012], 6, 1)

    # Slanted oak shield & pila rack at back-left (-0.78, 0.48) with 4 curved crimson & gilt scuta + 6 pila spears!
    rk_c = Vector((-0.78, 0.48, 0.0))
    for lx in (-0.98, 0.98):
        hf.bm_add_box(bm, rk_c + Vector((lx, 0.0, 0.62)), (0.10, 0.52, 1.24), 1, bevel=0.012)
    hf.bm_add_box(bm, rk_c + Vector((0.0, 0.0, 0.22)), (2.06, 0.44, 0.08), 2, bevel=0.01)
    hf.bm_add_box(bm, rk_c + Vector((0.0, 0.08, 1.02)), (2.06, 0.14, 0.09), 2, bevel=0.01)
    # 4 rectangular Roman scuta tower shields with clean non-overlapping gilded bronze trim & umbo bosses
    for si in range(4):
        sx = -0.72 + si * 0.48
        sc = rk_c + Vector((sx, -0.14, 0.68))
        hf.bm_add_box(bm, sc, (0.40, 0.045, 0.90), 11, rot=(-0.18, 0.0, 0.0), bevel=0.012)
        # Proud bronze edge binding strips + central umbo boss (zero coplanar nested boxes!)
        hf.bm_add_box(bm, sc + Vector((0.0, -0.028, 0.44)), (0.42, 0.020, 0.036), 4, rot=(-0.18, 0.0, 0.0), bevel=0.004)
        hf.bm_add_box(bm, sc + Vector((0.0, -0.028, -0.44)), (0.42, 0.020, 0.036), 4, rot=(-0.18, 0.0, 0.0), bevel=0.004)
        cf._bm_add_sphere(bm, sc + Vector((0.0, -0.048, 0.0)), (0.09, 0.055, 0.09), 4, subdiv=1)
    # 6 upright iron-shanked Roman pila javelins behind the shields
    for pi in range(6):
        px = -0.75 + pi * 0.30
        nf.bm_add_tube(bm, [rk_c + Vector((px, 0.18, 0.04)), rk_c + Vector((px, 0.10, 1.55))], [0.022, 0.020], 6, 2)
        nf.bm_add_tube(bm, [rk_c + Vector((px, 0.10, 1.55)), rk_c + Vector((px, 0.07, 2.28))], [0.014, 0.004], 5, 5)

    # Tall Praetorian/Cohort Vexillum & Aquila Standard (1.18, 0.25, h = 3.25m)
    st_c = Vector((1.18, 0.25, 0.0))
    hf.bm_add_box(bm, st_c + Vector((0.0, 0.0, 0.20)), (0.44, 0.44, 0.40), 0, bevel=0.025)
    nf.bm_add_tube(bm, [st_c + Vector((0.0, 0.0, 0.38)), st_c + Vector((0.0, 0.0, 3.12))], [0.040, 0.028], 8, 4)
    nf.bm_add_tube(bm, [st_c + Vector((-0.44, -0.04, 2.74)), st_c + Vector((0.44, -0.04, 2.74))], [0.024, 0.024], 6, 4)
    # Gilt phalerae medallions on rear/lower shaft & finial crest
    for mz in (1.28, 1.52):
        cf._bm_add_sphere(bm, st_c + Vector((0.0, -0.045, mz)), (0.09, 0.032, 0.09), 4, subdiv=1)
    cf._bm_add_sphere(bm, st_c + Vector((0.0, 0.0, 3.20)), (0.12, 0.08, 0.14), 4, subdiv=1)
    # Vexillum hangs forward of pole (y=-0.075, sag_out=-0.06 billowing forward toward -Y — zero pole clipping!)
    cf._bm_add_curtain_sheet(bm, st_c + Vector((-0.38, -0.075, 2.72)), st_c + Vector((0.38, -0.075, 2.72)), 0.96, 3, segs_u=5, segs_v=4, sag_out=-0.06, wave_amp=0.035)

    # Glowing wrought-iron watch brazier at front-right (0.95, -0.35)
    br_c = Vector((0.95, -0.35, 0.0))
    for k in range(3):
        a = k * (math.tau / 3.0) + 0.3
        nf.bm_add_tube(bm, [br_c + Vector((math.cos(a) * 0.28, math.sin(a) * 0.28, 0.0)), br_c + Vector((math.cos(a) * 0.14, math.sin(a) * 0.14, 0.95))], [0.028, 0.024], 5, 5)
    hf.bm_add_lathe(bm, br_c, [(0.16, 0.90), (0.34, 1.06), (0.30, 1.12), (0.14, 0.98)], 12, 5, smooth=True)
    cf._bm_add_sphere(bm, br_c + Vector((0.0, 0.0, 1.08)), (0.22, 0.22, 0.08), 7, subdiv=1)
    cf._bm_add_sphere(bm, br_c + Vector((0.0, 0.0, 1.22)), (0.12, 0.12, 0.20), 6, subdiv=1)

    # Supply ration crates & rolled leather-canvas camp tent bundle
    hf.bm_add_box(bm, Vector((0.36, 0.62, 0.26)), (0.64, 0.52, 0.52), 2, rot=(0.0, 0.0, 0.18), bevel=0.015)
    nf.bm_add_tube(bm, [Vector((0.12, 0.55, 0.62)), Vector((0.68, 0.68, 0.62))], [0.14, 0.14], 10, 8)
    hf.bm_add_sack(bm, Vector((-1.62, 0.22, 0.0)), 0.24, 0.22, 0.52, 8, 9, rng, upright=True)

    nf.bm_add_moss_pillow(bm, Vector((-1.26, -1.04, 0.02)), 0.32, 0.22, 0.10, 10, rng)
    nf.link_bm("Legionary_Watchpost_Roman", bm, mats, col)


# --------------------------------------------------------------------------------------------------
# 5. sculptor-mason-yard.glb (Officina Marmoraria — A-frame hoist, marble drum, blocks & roof tiles)
# --------------------------------------------------------------------------------------------------
def build_sculptor_mason_yard(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7105)
    mats = [
        pal["marble_ivory"],      # 0
        pal["marble_vein"],       # 1
        pal["stone_travertine"],  # 2
        pal["stone_honey"],       # 3
        pal["timber_oak"],        # 4
        pal["timber_plank"],      # 5
        pal["hemp_rope"],         # 6
        pal["iron_forged"],       # 7
        pal["clay_terra"],        # 8
        pal["water_basin"],       # 9
        pal["plaster_cream"],     # 10
        pal["moss_mid"],          # 11
    ]
    bm = bmesh.new()

    # Roman A-frame shear-leg lifting hoist over fluted marble column drum (-0.55, 0.15)
    hc = Vector((-0.55, 0.15, 0.0))
    apex = hc + Vector((0.0, 0.0, 3.12))
    legs = [hc + Vector((-1.05, -0.82, 0.0)), hc + Vector((1.05, -0.82, 0.0)), hc + Vector((0.0, 1.05, 0.0))]
    for lp in legs:
        nf.bm_add_tube(bm, [lp, apex], [0.095, 0.068], 7, 4)
    # Cross-braces & windlass drum
    nf.bm_add_tube(bm, [legs[0].lerp(apex, 0.36), legs[1].lerp(apex, 0.36)], [0.075, 0.075], 8, 5)
    nf.bm_add_tube(bm, [apex, hc + Vector((0.0, 0.0, 1.38))], [0.026, 0.026], 6, 6)
    hf.bm_add_box(bm, hc + Vector((0.0, 0.0, 1.48)), (0.18, 0.14, 0.24), 7, bevel=0.015)

    # Suspended fluted ivory marble column drum + timber skids underneath
    hf.bm_add_box(bm, hc + Vector((-0.36, 0.0, 0.08)), (0.14, 1.12, 0.16), 5, bevel=0.01)
    hf.bm_add_box(bm, hc + Vector((0.36, 0.0, 0.08)), (0.14, 1.12, 0.16), 5, bevel=0.01)
    hf.bm_add_lathe(bm, hc + Vector((0.0, 0.0, 0.38)), [(0.44, 0.0), (0.44, 0.96), (0.40, 0.98)], 16, 0, smooth=False)
    # Rope sling wrapping cleanly underneath & up both sides of the marble drum to the hoist hook!
    nf.bm_add_tube(bm, [
        hc + Vector((0.0, 0.0, 1.40)),
        hc + Vector((-0.46, 0.0, 1.12)),
        hc + Vector((-0.46, 0.0, 0.36)),
        hc + Vector((0.0, 0.0, 0.35)),
        hc + Vector((0.46, 0.0, 0.36)),
        hc + Vector((0.46, 0.0, 1.12)),
        hc + Vector((0.0, 0.0, 1.40)),
    ], [0.024] * 7, 6, 6)

    # Stacked cut travertine ashlar blocks & half-carved ionic capital at right (1.18, 0.35)
    hf.bm_add_box(bm, Vector((1.15, 0.42, 0.26)), (0.98, 0.56, 0.52), 2, rot=(0.0, 0.0, 0.08), bevel=0.022)
    hf.bm_add_box(bm, Vector((1.22, -0.26, 0.24)), (0.86, 0.52, 0.48), 3, rot=(0.0, 0.0, -0.14), bevel=0.022)
    hf.bm_add_box(bm, Vector((1.12, 0.38, 0.72)), (0.74, 0.46, 0.40), 1, rot=(0.0, 0.0, 0.24), bevel=0.02)

    # Wooden lime-slaking mortar trough at front-right (0.76, -0.88)
    tr_c = Vector((0.76, -0.88, 0.0))
    hf.bm_add_box(bm, tr_c + Vector((0.0, 0.0, 0.24)), (1.16, 0.62, 0.44), 5, bevel=0.016)
    hf.bm_add_box(bm, tr_c + Vector((0.0, 0.0, 0.42)), (0.98, 0.46, 0.08), 10, bevel=0.008)
    # Sculptor's mallet & iron chisels resting on stone block
    nf.bm_add_tube(bm, [Vector((0.95, -0.22, 0.52)), Vector((1.35, -0.34, 0.52))], [0.022, 0.022], 6, 4)
    hf.bm_add_box(bm, Vector((1.36, -0.35, 0.54)), (0.14, 0.22, 0.14), 4, rot=(0.0, 0.0, -0.28), bevel=0.012)
    nf.bm_add_tube(bm, [Vector((1.05, -0.40, 0.50)), Vector((1.28, -0.16, 0.50))], [0.014, 0.008], 5, 7)

    # Neat stack of kiln-fired Roman terracotta roof tiles (tegulae) at back-left (-1.56, 0.55)
    for layer in range(4):
        for tx in (-1.68, -1.40):
            hf.bm_add_box(bm, Vector((tx, 0.58, 0.05 + layer * 0.08)), (0.24, 0.48, 0.055), 8, rot=(0.0, 0.0, 0.06 * layer), bevel=0.008)

    nf.bm_add_moss_pillow(bm, Vector((1.62, 0.72, 0.02)), 0.34, 0.24, 0.11, 11, rng)
    nf.bm_add_moss_pillow(bm, Vector((-1.42, -0.78, 0.02)), 0.30, 0.24, 0.10, 11, rng)

    nf.link_bm("Sculptor_Mason_Yard_Roman", bm, mats, col)


# --------------------------------------------------------------------------------------------------
# 6. potter-kiln-stall.glb (Figlina — updraft Roman clay kiln, terra sigillata shelves & wheel)
# --------------------------------------------------------------------------------------------------
def build_potter_kiln_stall(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7106)
    mats = [
        pal["clay_terra"],        # 0
        pal["clay_warm"],         # 1
        pal["clay_amphora"],      # 2
        pal["clay_pale"],         # 3
        pal["plaster_ochre"],     # 4
        pal["stone_tufa"],        # 5
        pal["lamp_ember"],        # 6
        pal["charcoal_bed"],      # 7
        pal["timber_oak"],        # 8
        pal["timber_pine"],       # 9
        pal["moss_mid"],          # 10
    ]
    bm = bmesh.new()

    # Updraft Roman beehive pottery kiln at left (-0.98, 0.15)
    kc = Vector((-0.98, 0.15, 0.0))
    hf.bm_add_lathe(bm, kc, [(0.82, 0.0), (0.80, 0.44), (0.76, 0.50)], 14, 5, smooth=False)
    hf.bm_add_lathe(bm, kc, [(0.74, 0.48), (0.78, 0.92), (0.68, 1.42), (0.48, 1.84), (0.30, 2.08), (0.24, 2.18)], 16, 4, smooth=True)
    # Terracotta stacked flue vent ring atop kiln
    hf.bm_add_lathe(bm, kc, [(0.26, 2.14), (0.22, 2.34), (0.26, 2.40), (0.16, 2.38)], 12, 0, smooth=True)
    # Projecting fire-box stoke tunnel (-Y) with flush recessed glowing coals
    hf.bm_add_box(bm, kc + Vector((0.0, -0.80, 0.34)), (0.66, 0.56, 0.68), 1, bevel=0.03)
    hf.bm_add_box(bm, kc + Vector((0.0, -1.02, 0.26)), (0.38, 0.14, 0.42), 7, bevel=0.01)
    for ex in (-0.11, 0.0, 0.11):
        cf._bm_add_sphere(bm, kc + Vector((ex, -1.04, 0.14)), (0.085, 0.06, 0.065), 6, subdiv=1)

    # 3-tier weathered pine display & drying shelving at right (0.85, 0.35) with sloped posts & properly pitched tile roof!
    sc = Vector((0.85, 0.35, 0.0))
    for lx in (-0.82, 0.82):
        hf.bm_add_box(bm, sc + Vector((lx, -0.26, 0.94)), (0.09, 0.09, 1.88), 8, bevel=0.01)
        hf.bm_add_box(bm, sc + Vector((lx, 0.26, 1.01)), (0.09, 0.09, 2.02), 8, bevel=0.01)
    for sz in (0.42, 0.96, 1.50):
        hf.bm_add_box(bm, sc + Vector((0.0, 0.0, sz)), (1.76, 0.58, 0.06), 9, bevel=0.01)
    # Positive +14 deg X-pitch matches front (1.88m) -> rear (2.02m) shelf posts!
    _add_roof_tiles(bm, sc + Vector((0.0, 0.0, 1.98)), 1.96, 0.86, math.radians(14.0), 0.0, 0, 1, n_cols=5, n_rows=2)

    # Populate all 3 shelf tiers with lathed red-gloss bowls, pitchers & pale storage pots
    for tier_i, sz in enumerate((0.46, 1.00, 1.54)):
        for pi in range(5):
            px = -0.64 + pi * 0.32 + rng.uniform(-0.02, 0.02)
            py = rng.uniform(-0.08, 0.08)
            mat_p = (tier_i + pi) % 4
            if (tier_i + pi) % 2 == 0:
                # Terra sigillata carinated bowl
                hf.bm_add_lathe(bm, sc + Vector((px, py, sz)), [(0.06, 0.0), (0.11, 0.06), (0.13, 0.16), (0.11, 0.18), (0.09, 0.08)], 10, mat_p, smooth=True)
            else:
                # Roman water jug (lagena)
                hf.bm_add_lathe(bm, sc + Vector((px, py, sz)), [(0.055, 0.0), (0.115, 0.14), (0.085, 0.26), (0.042, 0.34), (0.062, 0.38)], 10, mat_p, smooth=True)

    # Potter's wooden kick-wheel inside grounded 4-legged oak frame + potter's stool at front-right (0.68, -0.78)
    wc = Vector((0.68, -0.78, 0.0))
    for fx in (-0.36, 0.36):
        for fy in (-0.34, 0.34):
            hf.bm_add_box(bm, wc + Vector((fx, fy, 0.34)), (0.07, 0.07, 0.68), 8, bevel=0.008)
    hf.bm_add_box(bm, wc + Vector((0.0, 0.0, 0.04)), (0.76, 0.72, 0.08), 8, bevel=0.01)
    hf.bm_add_box(bm, wc + Vector((0.0, -0.32, 0.64)), (0.76, 0.08, 0.07), 9, bevel=0.008)
    hf.bm_add_box(bm, wc + Vector((0.0, 0.32, 0.64)), (0.76, 0.08, 0.07), 9, bevel=0.008)
    hf.bm_add_box(bm, wc + Vector((0.0, 0.0, 0.64)), (0.12, 0.68, 0.06), 9, bevel=0.008)
    hf.bm_add_lathe(bm, wc, [(0.30, 0.14), (0.30, 0.22)], 12, 8, smooth=True)
    nf.bm_add_tube(bm, [wc + Vector((0.0, 0.0, 0.04)), wc + Vector((0.0, 0.0, 0.78))], [0.045, 0.042], 8, 8)
    hf.bm_add_lathe(bm, wc, [(0.24, 0.72), (0.24, 0.78)], 12, 9, smooth=True)
    hf.bm_add_lathe(bm, wc + Vector((0.0, 0.0, 0.78)), [(0.08, 0.0), (0.14, 0.14), (0.11, 0.28), (0.09, 0.32)], 10, 1, smooth=True)
    # 3-legged potter's stool beside wheel
    ps = wc + Vector((0.52, -0.08, 0.0))
    hf.bm_add_lathe(bm, ps, [(0.18, 0.42), (0.18, 0.48)], 10, 9, smooth=False)
    for k in range(3):
        a = k * (math.tau / 3.0) + 0.2
        nf.bm_add_tube(bm, [ps + Vector((math.cos(a) * 0.15, math.sin(a) * 0.15, 0.0)), ps + Vector((math.cos(a) * 0.10, math.sin(a) * 0.10, 0.44))], [0.022, 0.020], 5, 8)
    # Ground amphorae cooling beside kiln
    hf.bm_add_amphora(bm, Vector((1.58, -0.62, 0.0)), 2, 3, rot=(0.04, 0.05, 0.4), style="dressel20", scale=0.90)
    hf.bm_add_amphora(bm, Vector((-0.05, -0.82, 0.0)), 0, 3, rot=(-0.03, 0.04, -0.3), style="dressel24", scale=0.88)

    nf.bm_add_moss_pillow(bm, kc + Vector((-0.78, 0.48, 0.02)), 0.34, 0.26, 0.12, 10, rng)
    nf.link_bm("Potter_Kiln_Stall_Roman", bm, mats, col)


# --------------------------------------------------------------------------------------------------
# 7. laundry-alley-line.glb (Insula washing line — twin poles, sagging ropes & 7 swaying tunics!)
# --------------------------------------------------------------------------------------------------
def build_laundry_alley_line(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7107)
    mats = [
        pal["timber_dark"],       # 0
        pal["timber_plank"],      # 1
        pal["stone_tufa"],        # 2
        pal["hemp_rope"],         # 3
        pal["linen_cream"],       # 4
        pal["linen_ochre"],       # 5
        pal["linen_madder"],      # 6
        pal["linen_indigo"],      # 7
        pal["linen_saffron"],     # 8
        pal["linen_warm"],        # 9
        pal["clay_terra"],        # 10
        pal["water_basin"],       # 11
        pal["wicker_gold"],       # 12
        pal["moss_mid"],          # 13
    ]
    bm = bmesh.new()

    # Twin tall weathered timber poles set in mossy tufa sockets (h=4.36m so all hanging laundry clears >=2.85m!)
    span_half = 2.18
    for sx in (-span_half, span_half):
        hf.bm_add_box(bm, Vector((sx, 0.0, 0.18)), (0.40, 0.40, 0.36), 2, bevel=0.03)
        nf.bm_add_tube(bm, [Vector((sx, 0.0, 0.24)), Vector((sx * 0.99, 0.02, 4.36))], [0.088, 0.064], 8, 0)
        # Short cross-cleat at top of pole
        hf.bm_add_box(bm, Vector((sx, 0.0, 4.18)), (0.14, 0.46, 0.08), 1, bevel=0.01)
        nf.bm_add_moss_pillow(bm, Vector((sx, 0.24, 0.02)), 0.28, 0.22, 0.10, 13, rng)

    # Two sagging catenary hemp lines high overhead between poles (y = -0.14 and y = +0.14)
    for line_i, (ly, z_end, sag) in enumerate(((-0.14, 4.18, 0.30), (0.14, 3.92, 0.24))):
        pts = []
        for s in range(11):
            t = s / 10.0
            x = -span_half + t * (span_half * 2.0)
            z = z_end - math.sin(t * math.pi) * sag
            pts.append(Vector((x, ly, z)))
        nf.bm_add_tube(bm, pts, [0.016] * len(pts), 5, 3)

    # 7 colorful wind-billowing Roman tunics, bedsheets & shawls hanging cleanly above head clearance (>=2.86m raw!)
    garments = [
        (-1.82, -1.24, -0.14, 4.18, 0.30, 0.88, 4),
        (-1.14, -0.58, -0.14, 4.18, 0.30, 0.76, 6),
        (-0.46, 0.14, -0.14, 4.18, 0.30, 0.90, 5),
        (0.26, 0.84, -0.14, 4.18, 0.30, 0.80, 7),
        (0.96, 1.62, -0.14, 4.18, 0.30, 0.86, 9),
        (-1.38, -0.68, 0.14, 3.92, 0.24, 0.78, 8),
        (0.42, 1.18, 0.14, 3.92, 0.24, 0.80, 4),
    ]
    for x0, x1, ly, z_end, sag, drop_h, mat_i in garments:
        t0 = (x0 + span_half) / (span_half * 2.0)
        t1 = (x1 + span_half) / (span_half * 2.0)
        z0 = z_end - math.sin(t0 * math.pi) * sag
        z1 = z_end - math.sin(t1 * math.pi) * sag
        cf._bm_add_curtain_sheet(
            bm,
            Vector((x0, ly, z0)),
            Vector((x1, ly, z1)),
            drop_h,
            mat_i,
            segs_u=4,
            segs_v=4,
            sag_out=0.075,
            wave_amp=0.042,
            thickness=0.022,
        )

    # Domestic washday vignette tucked snugly at left pole foot (leaves central alley 100% open!)
    hf.bm_add_lathe(bm, Vector((-1.78, -0.26, 0.0)), [(0.22, 0.0), (0.30, 0.26), (0.28, 0.28), (0.20, 0.18)], 12, 10, smooth=True)
    hf.bm_add_lathe(bm, Vector((-1.78, -0.26, 0.0)), [(0.02, 0.22), (0.25, 0.22)], 10, 11, smooth=False, cap_bottom=False, cap_top=True)
    hf.bm_add_wicker_basket(bm, Vector((-1.76, 0.34, 0.0)), 0.18, 0.25, 0.32, 12, 4, rng)
    # 3-legged wooden wash-stool tucked close beside pole (x=-1.52 instead of -1.02)
    st_c = Vector((-1.52, -0.34, 0.0))
    hf.bm_add_lathe(bm, st_c, [(0.19, 0.38), (0.19, 0.44)], 10, 1, smooth=False)
    for k in range(3):
        a = k * (math.tau / 3.0) + 0.4
        nf.bm_add_tube(bm, [st_c + Vector((math.cos(a) * 0.17, math.sin(a) * 0.17, 0.0)), st_c + Vector((math.cos(a) * 0.11, math.sin(a) * 0.11, 0.40))], [0.024, 0.022], 5, 0)

    nf.link_bm("Laundry_Alley_Line_Roman", bm, mats, col)


# --------------------------------------------------------------------------------------------------
# 8. harbor-cargo-stack.glb (Emporium dockyard pallet, amphora pyramid, casks, marble block & desk)
# --------------------------------------------------------------------------------------------------
def build_harbor_cargo_stack(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7108)
    mats = [
        pal["timber_oak"],        # 0
        pal["timber_plank"],      # 1
        pal["timber_dark"],       # 2
        pal["clay_amphora"],      # 3
        pal["clay_pale"],         # 4
        pal["iron_forged"],       # 5
        pal["burlap_tan"],        # 6
        pal["hemp_rope"],         # 7
        pal["marble_vein"],       # 8
        pal["parchment_scroll"],  # 9 (clean non-plaster parchment manifest!)
        pal["moss_deep"],         # 10
    ]
    bm = bmesh.new()

    # Authentic heavy Roman oak dockyard dunnage skids (palangae) + thick timber deck beams
    for sy in (-0.76, 0.0, 0.76):
        hf.bm_add_box(bm, Vector((0.0, sy, 0.08)), (3.45, 0.22, 0.16), 0, bevel=0.015)
    for px in range(6):
        hf.bm_add_box(bm, Vector((-1.42 + px * 0.568, 0.0, 0.18)), (0.50, 1.98, 0.06), 1, bevel=0.008)

    # Open timber perimeter rack framing 6 Roman wine & garum amphorae (zero board impalement, clean tri budget!)
    for rx in (-1.62, -0.48):
        hf.bm_add_box(bm, Vector((rx, 0.18, 0.42)), (0.08, 1.10, 0.44), 0, bevel=0.01)
    for ry in (-0.36, 0.72):
        hf.bm_add_box(bm, Vector((-1.05, ry, 0.52)), (1.22, 0.08, 0.08), 0, bevel=0.01)
    for r_i in range(2):
        for c_i in range(3):
            ax = -1.40 + c_i * 0.36 + rng.uniform(-0.01, 0.01)
            ay = -0.06 + r_i * 0.48 + rng.uniform(-0.01, 0.01)
            style = "dressel20" if (r_i + c_i) % 2 == 0 else "dressel24"
            hf.bm_add_amphora(bm, Vector((ax, ay, 0.21)), 3 if (r_i + c_i) % 3 else 4, 4, rot=(rng.uniform(-0.03, 0.03), rng.uniform(-0.03, 0.03), rng.uniform(0.0, math.tau)), style=style, scale=0.90)

    # Banded Roman timber shipping crates & grain bales at center (authentic from -500 BCE onward — zero anachronistic barrels!)
    hf.bm_add_box(bm, Vector((0.26, 0.44, 0.54)), (0.94, 0.72, 0.68), 2, bevel=0.016)
    hf.bm_add_box(bm, Vector((0.26, 0.44, 0.54)), (0.98, 0.76, 0.08), 5, bevel=0.008)
    hf.bm_add_box(bm, Vector((0.22, 0.44, 1.12)), (0.68, 0.54, 0.48), 0, rot=(0.0, 0.0, 0.14), bevel=0.014)

    # Quarried Carrara marble shipping block bound in hemp hoisting ropes at front-right (0.98, -0.44)
    mc = Vector((0.98, -0.44, 0.56))
    hf.bm_add_box(bm, mc, (0.96, 0.66, 0.72), 8, rot=(0.0, 0.0, -0.06), bevel=0.022)
    for rx in (-0.28, 0.28):
        hf.bm_add_box(bm, mc + Vector((rx, 0.0, 0.0)), (0.055, 0.70, 0.76), 7, rot=(0.0, 0.0, -0.06), bevel=0.008)

    # Plump grain sacks & coiled hawser rope
    hf.bm_add_sack(bm, Vector((-0.18, -0.58, 0.20)), 0.26, 0.22, 0.58, 6, 7, rng, upright=True, yaw=0.3)
    hf.bm_add_sack(bm, Vector((0.26, -0.62, 0.20)), 0.25, 0.22, 0.52, 6, 7, rng, upright=True, yaw=-0.4)
    hf.bm_add_sack(bm, Vector((-0.92, -0.68, 0.20)), 0.28, 0.21, 0.42, 6, 7, rng, upright=False, yaw=0.2)
    # Coiled mooring hawser
    for kz in (0.24, 0.32, 0.40):
        hf.bm_add_lathe(bm, Vector((1.48, 0.48, kz)), [(0.24, -0.03), (0.28, 0.0), (0.24, 0.03), (0.14, 0.03), (0.12, 0.0), (0.14, -0.03)], 14, 7, smooth=True, cap_bottom=False, cap_top=False)

    # Tallyman's dockside writing lectern with parchment manifest scroll at far right (1.98, -0.15)
    lc = Vector((1.98, -0.15, 0.0))
    hf.bm_add_box(bm, lc + Vector((0.0, 0.0, 0.56)), (0.14, 0.14, 1.12), 0, bevel=0.012)
    hf.bm_add_box(bm, lc + Vector((0.0, 0.0, 0.06)), (0.48, 0.48, 0.12), 0, bevel=0.014)
    hf.bm_add_box(bm, lc + Vector((0.0, 0.0, 1.15)), (0.58, 0.44, 0.06), 1, rot=(0.24, 0.0, 0.0), bevel=0.008)
    hf.bm_add_box(bm, lc + Vector((0.0, -0.02, 1.20)), (0.38, 0.28, 0.025), 9, rot=(0.24, 0.0, 0.0), bevel=0.004)

    nf.bm_add_moss_pillow(bm, Vector((-1.78, 0.96, 0.02)), 0.30, 0.22, 0.09, 10, rng)
    nf.link_bm("Harbor_Cargo_Stack_Roman", bm, mats, col)


# --------------------------------------------------------------------------------------------------
# 9. herbalist-apothecary-stall.glb (Taberna Medica — striped awning, hanging herbs, phials & scale)
# --------------------------------------------------------------------------------------------------
def build_herbalist_apothecary_stall(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7109)
    mats = [
        pal["timber_pine"],               # 0
        pal["walnut_polished"],           # 1
        pal["marble_ivory"],              # 2
        pal["linen_ochre"],               # 3
        pal["linen_cream"],               # 4
        pal["clay_pale"],                 # 5
        pal["clay_terra"],                # 6
        pal["bronze_patina"],             # 7
        pal["bronze_gilt"],               # 8
        pal["stone_dove"],                # 9
        pal["wicker_gold"],               # 10
        pal["foliage_sage_mid"],          # 11
        pal["foliage_blossom_lavender"],  # 12
        pal["fig_purple"],                # 13
        pal["pomegranate"],               # 14
        pal["olive_fruit"],               # 15
        pal["hemp_rope"],                 # 16
        pal["moss_mid"],                  # 17
    ]
    bm = bmesh.new()

    # Slender cedar stall posts + properly pitched ochre-and-cream Roman linen awning (positive +13 deg pitch!)
    for px, py, ph in ((-1.36, -0.78, 2.54), (1.36, -0.78, 2.54), (-1.36, 0.78, 2.94), (1.36, 0.78, 2.94)):
        hf.bm_add_box(bm, Vector((px, py, ph * 0.5)), (0.11, 0.11, ph), 0, bevel=0.012)
    hf.bm_add_box(bm, Vector((0.0, -0.78, 2.50)), (2.88, 0.10, 0.10), 0, bevel=0.01)
    hf.bm_add_box(bm, Vector((0.0, 0.78, 2.90)), (2.88, 0.10, 0.10), 0, bevel=0.01)
    _add_striped_canopy(bm, Vector((0.0, 0.0, 2.76)), 3.06, 1.98, math.radians(13.0), 3, 4, stripes=6)

    # Hanging dried lavender & sage herb bundles tucked high under front beam (>=2.22m raw -> >=2.35m scaled!)
    for hx in (-1.02, -0.56, -0.10, 0.36, 0.82, 1.14):
        nf.bm_add_tube(bm, [Vector((hx, -0.76, 2.50)), Vector((hx, -0.76, 2.38))], [0.012, 0.012], 5, 16)
        for bi in range(4):
            a = bi * (math.tau / 4.0) + hx * 2.0
            p0 = Vector((hx, -0.76, 2.38))
            p1 = p0 + Vector((math.cos(a) * 0.055, math.sin(a) * 0.055, -0.20))
            nf.bm_add_tube(bm, [p0, p1], [0.020, 0.032], 5, 11 if bi % 2 == 0 else 12)

    # Carved walnut & marble apothecary counter with open-fronted back apothecary bottle rack!
    hf.bm_add_box(bm, Vector((0.0, -0.34, 0.44)), (2.42, 0.72, 0.88), 1, bevel=0.02)
    hf.bm_add_box(bm, Vector((0.0, -0.34, 0.91)), (2.52, 0.82, 0.07), 2, bevel=0.012)
    # Open-fronted back apothecary cabinet (thin backboard at y=0.72 + side uprights + open forward shelves!)
    hf.bm_add_box(bm, Vector((0.0, 0.72, 0.94)), (2.36, 0.08, 1.88), 1, bevel=0.012)
    for sx in (-1.14, 1.14):
        hf.bm_add_box(bm, Vector((sx, 0.56, 0.94)), (0.08, 0.36, 1.88), 1, bevel=0.012)
    for sz in (0.68, 1.12, 1.54):
        hf.bm_add_box(bm, Vector((0.0, 0.56, sz)), (2.28, 0.34, 0.05), 0, bevel=0.008)
        for bi in range(7):
            bx = -0.96 + bi * 0.32
            mat_b = 5 if bi % 3 == 0 else (7 if bi % 3 == 1 else 6)
            hf.bm_add_lathe(bm, Vector((bx, 0.54, sz + 0.025)), [(0.045, 0.0), (0.072, 0.09), (0.055, 0.19), (0.028, 0.25), (0.042, 0.28)], 8, mat_b, smooth=True)

    # Countertop unguentaria phials, stone mortar & pestle, and gilt brass balance scale!
    hf.bm_add_lathe(bm, Vector((-0.78, -0.36, 0.95)), [(0.09, 0.0), (0.14, 0.13), (0.12, 0.15), (0.07, 0.05)], 12, 9, smooth=True)
    nf.bm_add_tube(bm, [Vector((-0.74, -0.34, 1.00)), Vector((-0.62, -0.28, 1.20))], [0.024, 0.030], 6, 9)
    # Brass apothecary balance scale at center
    sc_c = Vector((0.06, -0.34, 0.95))
    hf.bm_add_lathe(bm, sc_c, [(0.11, 0.0), (0.03, 0.06), (0.022, 0.44)], 8, 8, smooth=True)
    nf.bm_add_tube(bm, [sc_c + Vector((-0.24, 0.0, 0.42)), sc_c + Vector((0.24, 0.0, 0.42))], [0.014, 0.014], 6, 8)
    for sx in (-0.22, 0.22):
        nf.bm_add_tube(bm, [sc_c + Vector((sx, 0.0, 0.42)), sc_c + Vector((sx, 0.0, 0.20))], [0.008, 0.008], 4, 16)
        hf.bm_add_lathe(bm, sc_c + Vector((sx, 0.0, 0.18)), [(0.02, 0.0), (0.095, 0.03)], 10, 8, smooth=True)
    # Perfume phials on right side of counter
    for vx, vy, m_i in ((0.64, -0.38, 7), (0.80, -0.32, 5), (0.94, -0.42, 6), (1.06, -0.30, 7)):
        hf.bm_add_lathe(bm, Vector((vx, vy, 0.95)), [(0.035, 0.0), (0.055, 0.08), (0.022, 0.18), (0.034, 0.21)], 8, m_i, smooth=True)

    # Woven wicker herb & fruit baskets tucked along counter front
    for bx, m_fruit in ((-0.82, 13), (0.02, 14), (0.84, 15)):
        hf.bm_add_wicker_basket(bm, Vector((bx, -0.96, 0.0)), 0.20, 0.27, 0.34, 10, m_fruit, rng)

    nf.bm_add_moss_pillow(bm, Vector((-1.44, 0.65, 0.02)), 0.28, 0.22, 0.10, 17, rng)
    nf.link_bm("Herbalist_Apothecary_Stall_Roman", bm, mats, col)


# --------------------------------------------------------------------------------------------------
# 10. fishmonger-butcher-stall.glb (Macellum — crimson-striped marble wet counter, rail & garum)
# --------------------------------------------------------------------------------------------------
def build_fishmonger_butcher_stall(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    rng = random.Random(7110)
    mats = [
        pal["timber_oak"],        # 0
        pal["timber_plank"],      # 1
        pal["bark_dark"],         # 2
        pal["marble_ivory"],      # 3
        pal["stone_dove"],        # 4
        pal["linen_crimson"],     # 5
        pal["linen_cream"],       # 6
        pal["iron_forged"],       # 7
        pal["clay_amphora"],      # 8
        pal["clay_terra"],        # 9
        pal["clay_pale"],         # 10
        pal["wicker_gold"],       # 11
        pal["water_basin"],       # 12
        pal["moss_mid"],          # 13
        pal["meat_cured"],        # 14 (clean organic cured ham — zero terracotta kiln bloom!)
        pal["fish_silver"],       # 15 (clean fresh wet fish — zero stone lichen!)
    ]
    bm = bmesh.new()

    # Sturdy Roman macellum timber stall frame + properly pitched crimson-and-cream sun canopy (positive +12.5 deg pitch!)
    for px, py, ph in ((-1.48, -0.84, 2.54), (1.48, -0.84, 2.54), (-1.48, 0.84, 2.94), (1.48, 0.84, 2.94)):
        hf.bm_add_box(bm, Vector((px, py, ph * 0.5)), (0.13, 0.13, ph), 0, bevel=0.014)
    hf.bm_add_box(bm, Vector((0.0, -0.84, 2.48)), (3.12, 0.12, 0.12), 0, bevel=0.012)
    hf.bm_add_box(bm, Vector((0.0, 0.84, 2.88)), (3.12, 0.12, 0.12), 0, bevel=0.012)
    _add_striped_canopy(bm, Vector((0.0, 0.0, 2.74)), 3.30, 2.10, math.radians(12.5), 5, 6, stripes=6)

    # Overhead iron hanging bar + forged meat/fish S-hooks
    nf.bm_add_tube(bm, [Vector((-1.42, 0.12, 2.26)), Vector((1.42, 0.12, 2.26))], [0.024, 0.024], 6, 7)
    for hx in (-0.98, -0.48, 0.02, 0.52, 1.00):
        nf.bm_add_tube(bm, [Vector((hx, 0.12, 2.26)), Vector((hx, 0.12, 2.02))], [0.012, 0.010], 5, 7)
        # Hanging cured ham/dried fish bundle using authentic meat_cured & fish_silver materials!
        cf._bm_add_sphere(bm, Vector((hx, 0.12, 1.88)), (0.095, 0.075, 0.16), 14 if abs(hx) > 0.3 else 15, subdiv=1)

    # Flush marble & slate macellum wet slab counter with stone splash-curb (-0.28, -0.34, zero 3.3cm gap!)
    hf.bm_add_box(bm, Vector((-0.28, -0.34, 0.42)), (1.96, 0.86, 0.84), 3, bevel=0.022)
    hf.bm_add_box(bm, Vector((-0.28, -0.34, 0.875)), (2.06, 0.94, 0.09), 4, bevel=0.014)
    hf.bm_add_box(bm, Vector((-0.28, 0.10, 0.98)), (2.04, 0.10, 0.18), 3, bevel=0.012)
    # Wet fish & market cuts laid neatly on slate slab
    for fx in (-0.94, -0.62, -0.30, 0.04, 0.36):
        cf._bm_add_sphere(bm, Vector((fx, -0.34, 0.95)), (0.08, 0.22, 0.055), 15 if fx < 0.0 else 14, rot=(0.0, 0.0, rng.uniform(-0.25, 0.25)), subdiv=1)

    # Heavy round oak butcher's chopping block on 3 legs at front-right (1.06, -0.34)
    bc = Vector((1.06, -0.34, 0.0))
    hf.bm_add_lathe(bm, bc, [(0.32, 0.54), (0.33, 0.88), (0.31, 0.90)], 12, 2, smooth=True)
    hf.bm_add_lathe(bm, bc, [(0.30, 0.89), (0.30, 0.91)], 12, 1, smooth=False)
    for k in range(3):
        a = k * (math.tau / 3.0) + 0.2
        nf.bm_add_tube(bm, [bc + Vector((math.cos(a) * 0.26, math.sin(a) * 0.26, 0.0)), bc + Vector((math.cos(a) * 0.22, math.sin(a) * 0.22, 0.58))], [0.042, 0.038], 6, 0)
    # Iron cleaver blade stuck upright in chopping block!
    hf.bm_add_box(bm, bc + Vector((0.04, 0.0, 1.00)), (0.24, 0.022, 0.14), 7, rot=(0.0, -0.18, 0.3), bevel=0.004)
    nf.bm_add_tube(bm, [bc + Vector((0.14, 0.04, 1.04)), bc + Vector((0.30, 0.10, 1.08))], [0.022, 0.020], 6, 0)

    # Garum fish-sauce amphorae, wicker fish creels & rinse bucket around stall
    hf.bm_add_amphora(bm, Vector((-1.42, 0.42, 0.0)), 8, 10, rot=(0.04, 0.0, 0.2), style="dressel24", scale=0.92)
    hf.bm_add_amphora(bm, Vector((-0.96, 0.54, 0.0)), 9, 10, rot=(-0.03, 0.04, -0.3), style="dressel20", scale=0.88)
    hf.bm_add_wicker_basket(bm, Vector((-0.45, -1.04, 0.0)), 0.22, 0.29, 0.34, 11, 15, rng)
    hf.bm_add_wicker_basket(bm, Vector((0.28, -1.02, 0.0)), 0.20, 0.27, 0.32, 11, 14, rng)
    # Wooden rinse bucket filled with water
    hf.bm_add_lathe(bm, Vector((1.12, 0.46, 0.0)), [(0.20, 0.0), (0.24, 0.42), (0.21, 0.42), (0.19, 0.32)], 12, 1, smooth=True)
    hf.bm_add_lathe(bm, Vector((1.12, 0.46, 0.0)), [(0.02, 0.36), (0.21, 0.36)], 10, 12, smooth=False, cap_bottom=False, cap_top=True)

    nf.bm_add_moss_pillow(bm, Vector((-1.58, -0.68, 0.02)), 0.30, 0.24, 0.10, 13, rng)
    nf.link_bm("Fishmonger_Butcher_Stall_Roman", bm, mats, col)


def run_all() -> dict[str, int]:
    scn, col = nf.make_clean_forge_scene("RomanOccupationsForge")
    pal = cf.build_civic_palette()
    jobs = [
        ("bakery-oven-stall.glb", lambda: build_bakery_oven_stall(col, pal)),
        ("smithy-forge-stall.glb", lambda: build_smithy_forge_stall(col, pal)),
        ("fullery-dye-vats.glb", lambda: build_fullery_dye_vats(col, pal)),
        ("legionary-watchpost.glb", lambda: build_legionary_watchpost(col, pal)),
        ("sculptor-mason-yard.glb", lambda: build_sculptor_mason_yard(col, pal)),
        ("potter-kiln-stall.glb", lambda: build_potter_kiln_stall(col, pal)),
        ("laundry-alley-line.glb", lambda: build_laundry_alley_line(col, pal)),
        ("harbor-cargo-stack.glb", lambda: build_harbor_cargo_stack(col, pal)),
        ("herbalist-apothecary-stall.glb", lambda: build_herbalist_apothecary_stall(col, pal)),
        ("fishmonger-butcher-stall.glb", lambda: build_fishmonger_butcher_stall(col, pal)),
    ]
    report: dict[str, int] = {}
    for fname, builder in jobs:
        nf.clear_collection(col)
        builder()
        tris = nf.export_collection_glb(col, OUT_DIR / fname)
        report[fname] = tris
        print(f"[occupations-forge] Exported {fname:32s} -> {tris:5d} tris")

    # Stage 5x2 showcase diorama for Blender visual inspection via `look()`
    nf.clear_collection(col)
    for idx, (fname, builder) in enumerate(jobs):
        before = set(col.objects)
        builder()
        row = idx // 5
        col_i = idx % 5
        loc = Vector(((col_i - 2.0) * 5.8, (row - 0.5) * 5.2, 0.0))
        for obj in set(col.objects) - before:
            obj.location = loc
            obj.name = f"Occ_{fname[:-4]}"

    sun_data = bpy.data.lights.new("OccupationsSun", type="SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.92, 0.78)
    sun_obj = bpy.data.objects.new("OccupationsSun", sun_data)
    sun_obj.rotation_euler = Euler((math.radians(52), 0.0, math.radians(-35)), "XYZ")
    scn.collection.objects.link(sun_obj)
    return report


if __name__ == "__main__":
    run_all()
