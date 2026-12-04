"""Blender 5.0 procedural 3D item builders for Roman Tools (24), Clothing & Jewelry (18), and Coinage & Trade (18).

Total: 60 distinct craft, attire, currency, and trade-good 3D props.
Strictly zero try/except blocks.
"""

from __future__ import annotations

import math
from typing import Callable

import bmesh

from studio import (
    add_basket,
    add_box,
    add_coin,
    add_cyl,
    add_diamond_blade,
    add_ellipsoid,
    add_lathe,
    add_torus,
    add_tube,
)

BuilderResult = tuple[str, tuple[float, float, float]]
BuilderFn = Callable[[bmesh.types.BMesh, dict[str, int]], BuilderResult]


# ============================================================================
# 6. TOOLS & CRAFT EQUIPMENT (24 items)
# ============================================================================

def b_smithing_hammer(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    add_cyl(bm, (0, 0, -0.06), 0.022, 0.025, 0.62, 12, p["ash"])
    add_box(bm, (0, 0, 0.22), (0.24, 0.088, 0.095), p["iron_dark"], bevel=0.012)
    add_box(bm, (-0.125, 0, 0.22), (0.036, 0.082, 0.088), p["steel"], bevel=0.008)
    add_box(bm, (0.125, 0, 0.22), (0.045, 0.082, 0.088), p["steel"], bevel=0.006, taper_top=(0.7, 0.35), taper_bot=(0.7, 0.35))
    return ("diag_weapon", (0, 40, 0))


def b_forging_tongs(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Long hinged iron blacksmith pincers holding a glowing orange iron billet!
    for s in (-1.0, 1.0):
        add_tube(
            bm,
            [(s * 0.095, 0, -0.34), (s * 0.045, 0, -0.05), (0.0, s * 0.012, 0.12), (s * -0.055, 0, 0.22), (s * -0.035, 0, 0.32)],
            0.013, 8, p["iron_dark"],
        )
    add_cyl(bm, (0, 0, 0.12), 0.020, 0.020, 0.044, 12, p["steel"], rot=(math.pi * 0.5, 0, 0))
    # Glowing heated iron bar gripped in jaws!
    add_box(bm, (0, 0, 0.27), (0.072, 0.046, 0.095), p["ember"], bevel=0.008)
    return ("diag_weapon", (0, 40, 0))


def b_anvil_portable(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Horned forged iron bench anvil mounted on a stout oak stump block
    add_cyl(bm, (0, 0, -0.14), 0.165, 0.16, 0.18, 16, p["oak"], smooth=False)
    add_box(bm, (0, 0, -0.01), (0.18, 0.12, 0.09), p["iron_dark"], bevel=0.010, taper_top=(0.78, 0.78))
    add_box(bm, (-0.01, 0, 0.08), (0.28, 0.125, 0.10), p["iron"], bevel=0.010)
    add_box(bm, (-0.01, 0, 0.132), (0.26, 0.115, 0.014), p["steel"], bevel=0.003)
    # Tapered conical anvil horn (+X)
    add_cyl(bm, (0.21, 0, 0.085), 0.052, 0.008, 0.18, 14, p["steel"], rot=(0, math.pi * 0.5, 0))
    return ("front_3q", (0, 0, 0))


def b_carpenter_adze(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    add_tube(bm, [(0, 0, -0.34), (0.015, 0, -0.05), (0, 0, 0.24)], 0.021, 10, p["ash"])
    add_box(bm, (0, 0, 0.23), (0.068, 0.075, 0.075), p["iron_dark"], bevel=0.008)
    # Curved transverse timber-shaping adze blade facing forward-down (-Y)
    add_tube(bm, [(0, -0.03, 0.23), (0, -0.13, 0.21), (0, -0.20, 0.12)], lambda u: 0.048, 6, p["steel"], flat_ratio=0.25)
    add_box(bm, (0, 0.07, 0.23), (0.046, 0.075, 0.055), p["iron"], bevel=0.006)
    return ("diag_weapon", (0, 35, 0))


def b_roman_bow_saw(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Tensioned Roman H-frame bow saw with toothed iron blade & twisted hemp tension cord
    for sx in (-0.23, 0.23):
        add_box(bm, (sx, 0, 0.0), (0.036, 0.032, 0.34), p["oak"], bevel=0.006)
    add_box(bm, (0, 0, 0.01), (0.48, 0.028, 0.032), p["ash"], bevel=0.005)
    # Iron saw blade along bottom
    add_box(bm, (0, 0, -0.13), (0.46, 0.009, 0.046), p["steel"], bevel=0.002)
    # Twisted hemp tension cord & toggle stick along top
    add_tube(bm, [(-0.23, 0, 0.14), (0.23, 0, 0.14)], 0.012, 8, p["hemp"])
    add_cyl(bm, (0.0, 0, 0.14), 0.011, 0.011, 0.14, 8, p["oak_dark"], rot=(0.4, 0, 0))
    return ("front_3q", (0, 15, 0))


def b_mason_chisel_mallet(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Turned wooden stone-carver's round mallet paired with a seamlessly forged iron point chisel
    add_cyl(bm, (-0.08, 0, -0.10), 0.022, 0.024, 0.36, 12, p["ash"], rot=(0, -0.42, 0))
    add_cyl(bm, (-0.16, 0, 0.09), 0.072, 0.086, 0.17, 18, p["oak"], rot=(0, -0.42, 0))
    # Forged iron mason's point chisel built as one continuous lathe profile
    add_lathe(
        bm,
        (0.11, -0.03, 0.0),
        [(0.002, -0.25), (0.022, -0.15), (0.022, 0.19), (0.028, 0.22), (0.018, 0.23)],
        8,
        p["steel"],
        rot=(0, 0.42, 0),
        smooth=False,
    )
    return ("front_3q", (0, 0, 0))


def b_plumb_bob_groma(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Brass Roman surveyor's groma cross-staff with 4 hanging lead plumb-bob weights!
    add_cyl(bm, (0, 0, -0.12), 0.016, 0.018, 0.56, 12, p["oak"])
    add_cyl(bm, (0, 0, 0.17), 0.032, 0.026, 0.06, 14, p["bronze"])
    # Brass surveyor cross arms
    add_box(bm, (0, 0, 0.195), (0.44, 0.024, 0.022), p["gold"], bevel=0.004)
    add_box(bm, (0, 0, 0.195), (0.024, 0.44, 0.022), p["gold"], bevel=0.004)
    # 4 hanging cords & conical bronze/lead plumb weights
    for px, py in [(-0.20, 0), (0.20, 0), (0, -0.20), (0, 0.20)]:
        add_cyl(bm, (px, py, 0.05), 0.004, 0.004, 0.27, 6, p["hemp"])
        add_lathe(bm, (px, py, -0.11), [(0.002, -0.045), (0.026, 0.01), (0.014, 0.032), (0.002, 0.036)], 12, p["bronze"])
    return ("front_3q", (0, 0, 0))


def b_bread_peel(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Long baker's wooden oven peel with flour-dusted bevelled paddle & warm loaf resting on it
    add_cyl(bm, (0, 0, -0.20), 0.018, 0.020, 0.52, 12, p["ash"])
    add_box(bm, (0, 0, 0.19), (0.26, 0.024, 0.30), p["oak"], bevel=0.010, taper_bot=(0.65, 1.0))
    add_ellipsoid(bm, (0, -0.028, 0.19), (0.092, 0.036, 0.092), p["bread_crust"])
    return ("diag_weapon", (0, 40, 0))


def b_hand_quern(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Paired circular grey basalt rotary grain-grinding quern stones with vertical oak turning handle
    add_cyl(bm, (0, 0, -0.07), 0.24, 0.23, 0.10, 24, p["basalt"])
    add_cyl(bm, (0, 0, 0.045), 0.23, 0.22, 0.095, 24, p["iron_dark"])
    # Central hopper cone depression
    add_cyl(bm, (0, 0, 0.095), 0.068, 0.052, 0.022, 18, p["straw"])
    # Vertical oak turning peg on outer rim
    add_cyl(bm, (0.16, -0.04, 0.18), 0.022, 0.026, 0.20, 12, p["ash"])
    return ("tabletop", (0, 0, 0))


def b_iron_sickle(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Curved Roman falx messoria grain harvesting sickle with turned ash grip
    add_cyl(bm, (-0.11, 0, -0.18), 0.024, 0.020, 0.22, 12, p["ash"], rot=(0, 0.35, 0))
    add_cyl(bm, (-0.07, 0, -0.08), 0.024, 0.024, 0.03, 12, p["bronze"], rot=(0, 0.35, 0))
    pts = [
        (-0.06, 0, -0.06), (0.04, 0, 0.05), (0.14, 0, 0.15), (0.13, 0, 0.26), (0.01, 0, 0.31), (-0.12, 0, 0.25), (-0.18, 0, 0.16),
    ]
    add_tube(bm, pts, lambda u: 0.032 * (1.0 - u * 0.72) + 0.005, 6, p["steel"], flat_ratio=0.25)
    return ("front_3q", (0, 0, 0))


def b_pruning_knife(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Hooked vineyard falx vinitoria billhook with brass ferrule & horn handle
    add_cyl(bm, (0, 0, -0.18), 0.022, 0.025, 0.24, 12, p["oak_dark"])
    add_cyl(bm, (0, 0, -0.05), 0.027, 0.026, 0.035, 12, p["bronze"])
    pts = [(0, 0, -0.03), (0.01, 0, 0.10), (-0.01, 0, 0.22), (-0.09, 0, 0.29), (-0.15, 0, 0.24)]
    add_tube(bm, pts, lambda u: 0.038 * (1.0 - u * 0.55) + 0.006, 6, p["steel"], flat_ratio=0.24)
    # Rear pruning spur
    add_box(bm, (0.058, 0, 0.14), (0.065, 0.014, 0.045), p["iron"], bevel=0.003)
    return ("diag_weapon", (0, 36, 0))


def b_iron_spade(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Legionary iron-shod oak entrenching spade with T-grip
    add_cyl(bm, (0, 0, 0.06), 0.020, 0.021, 0.56, 12, p["ash"])
    add_cyl(bm, (0, 0, 0.34), 0.020, 0.020, 0.16, 10, p["oak"], rot=(0, math.pi * 0.5, 0))
    # Oak blade shod with gleaming iron cutting shoe
    add_box(bm, (0, 0, -0.26), (0.21, 0.024, 0.24), p["oak"], bevel=0.008)
    add_box(bm, (0, 0, -0.35), (0.22, 0.028, 0.11), p["steel"], bevel=0.006, taper_bot=(0.86, 0.5))
    return ("diag_weapon", (0, 42, 0))


def b_cobbler_awl(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Bone-handled cobbler's leatherworking awl paired with crescent moon-knife & waxed twine spool
    add_lathe(bm, (-0.10, 0, -0.12), [(0.012, -0.10), (0.032, -0.04), (0.028, 0.06), (0.016, 0.10)], 14, p["bone"], rot=(0, 0.38, 0))
    add_cyl(bm, (-0.01, 0, 0.12), 0.012, 0.002, 0.24, 10, p["steel"], rot=(0, 0.38, 0))
    # Crescent leather-cutting knife (+X)
    add_cyl(bm, (0.14, 0, -0.02), 0.020, 0.018, 0.16, 12, p["oak"], rot=(0, -0.35, 0))
    add_torus(bm, (0.10, 0, -0.11), 0.095, 0.022, 16, 6, p["steel"], rot=(math.pi * 0.5, 0.35, 0), arc=math.pi)
    return ("tabletop", (0, 0, 0))


def b_wool_shears(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Single-piece Roman bronze U-spring wool & tailor shears
    add_torus(bm, (0, 0, -0.21), 0.068, 0.014, 20, 8, p["bronze"], rot=(math.pi * 0.5, 0, 0), arc=math.pi * 1.35)
    for s in (-1.0, 1.0):
        add_cyl(bm, (s * 0.065, 0, -0.05), 0.012, 0.012, 0.24, 10, p["bronze"], rot=(0, s * -0.08, 0))
        add_diamond_blade(
            bm, 0.06, 0.26,
            width_fn=lambda u: 0.065 * (1.0 - u * 0.92),
            thick_fn=lambda u: 0.014 * (1.0 - u * 0.4),
            curve_x_fn=lambda u, sd=s: sd * (0.062 - u * 0.025),
            mat_idx=p["steel"],
        )
    return ("diag_weapon", (0, 38, 0))


def b_loom_shuttle(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Carved ivory weaving shuttle wound with madder yarn + clay spindle whorl
    add_ellipsoid(bm, (0, 0, 0.02), (0.28, 0.062, 0.046), p["bone"], rot=(0, -0.35, 0))
    add_ellipsoid(bm, (0, 0, 0.02), (0.14, 0.072, 0.054), p["madder_bright"], rot=(0, -0.35, 0))
    # Wooden drop spindle & clay whorl crossing behind
    add_cyl(bm, (0.04, 0.04, 0.0), 0.010, 0.008, 0.42, 10, p["ash"], rot=(0, 0.55, 0))
    add_lathe(bm, (-0.04, 0.04, -0.10), [(0.055, -0.025), (0.068, 0.0), (0.052, 0.025)], 16, p["terracotta"], rot=(0, 0.55, 0))
    return ("tabletop", (0, 0, 0))


def b_butcher_cleaver(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    add_cyl(bm, (0, 0, -0.22), 0.022, 0.024, 0.24, 12, p["oak_dark"])
    for z in (-0.28, -0.16):
        add_cyl(bm, (0, 0, z), 0.009, 0.009, 0.052, 8, p["bronze"], rot=(math.pi * 0.5, 0, 0))
    # Heavy broad rectangular iron meat cleaver blade with hanging ring
    add_box(bm, (-0.045, 0, 0.08), (0.16, 0.018, 0.32), p["iron"], bevel=0.005)
    add_box(bm, (-0.125, 0, 0.08), (0.022, 0.009, 0.32), p["steel"], bevel=0.002)
    add_torus(bm, (0.0, 0, 0.20), 0.022, 0.007, 12, 6, p["iron_dark"], rot=(math.pi * 0.5, 0, 0))
    return ("diag_weapon", (0, 40, 0))


def b_fish_creel(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Woven willow fish basket with hinged lid & silvery fish tail peeking out + bronze hook
    add_basket(bm, (0, 0, -0.12), 0.16, 0.19, 0.24, p["wicker"], p["oak"])
    add_box(bm, (0, 0.04, 0.15), (0.28, 0.22, 0.022), p["wicker"], rot=(-0.35, 0, 0), bevel=0.006)
    # Two fresh silver fish peeking out of basket mouth
    for sx, rz in [(-0.05, -0.25), (0.06, 0.32)]:
        add_ellipsoid(bm, (sx, -0.05, 0.15), (0.048, 0.036, 0.11), p["fish_silver"], rot=(0.3, rz, 0))
    return ("front_3q", (0, 0, 0))


def b_bronze_ladle(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Deep-bowled thermopolium bronze soup/wine ladle with swan-neck hanging hook
    add_lathe(bm, (0, 0, -0.22), [(0.002, -0.08), (0.085, -0.06), (0.115, 0.0), (0.102, 0.005), (0.075, -0.045)], 22, p["bronze"])
    add_tube(bm, [(0.08, 0, -0.18), (0.06, 0, 0.08), (0.04, 0, 0.28), (-0.01, 0, 0.34), (-0.06, 0, 0.29)], 0.012, 10, p["bronze"])
    add_ellipsoid(bm, (-0.06, 0, 0.28), (0.018, 0.016, 0.022), p["gold"])
    return ("diag_weapon", (0, 32, 0))


def b_balance_scales(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Suspended brass argentarius coin-balance scales with twin hanging weighing pans
    add_cyl(bm, (0, 0, 0.14), 0.012, 0.012, 0.18, 10, p["gold"])
    add_torus(bm, (0, 0, 0.25), 0.034, 0.009, 16, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
    # Horizontal balance beam
    add_box(bm, (0, 0, 0.11), (0.46, 0.018, 0.022), p["gold"], bevel=0.004)
    for sx in (-0.21, 0.21):
        for a in (0.0, 2.09, 4.18):
            add_tube(bm, [(sx, 0, 0.10), (sx + math.cos(a) * 0.095, math.sin(a) * 0.095, -0.14)], 0.004, 6, p["bronze"])
        add_lathe(bm, (sx, 0, -0.14), [(0.002, -0.032), (0.082, -0.02), (0.105, 0.005), (0.095, 0.008)], 20, p["gold"])
    # Gleaming gold coins in left pan
    add_coin(bm, (-0.21, 0, -0.145), 0.045, 0.014, p["gold"])
    add_coin(bm, (0.21, 0, -0.145), 0.038, 0.024, p["bronze_dark"])
    return ("front_3q", (0, 0, 0))


def b_steelyard_scale(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Graduated Roman bronze Statera steelyard balance bar with sliding bronze bust counterweight
    add_box(bm, (0.04, 0, 0.08), (0.54, 0.022, 0.024), p["bronze"], bevel=0.004)
    # Suspension hook & cargo hook on short left arm
    add_tube(bm, [(-0.14, 0, 0.09), (-0.14, 0, 0.20), (-0.10, 0, 0.24)], 0.009, 8, p["gold"])
    add_tube(bm, [(-0.22, 0, 0.07), (-0.22, 0, -0.08), (-0.18, 0, -0.13)], 0.010, 8, p["iron"])
    # Sliding pear-shaped bronze counterweight on long arm
    add_cyl(bm, (0.16, 0, -0.02), 0.005, 0.005, 0.18, 6, p["gold"])
    add_lathe(bm, (0.16, 0, -0.14), [(0.002, -0.06), (0.056, -0.03), (0.062, 0.01), (0.032, 0.055)], 16, p["bronze"])
    return ("front_3q", (0, 0, 0))


def b_porter_yoke(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Curved ash shoulder carrying yoke with hanging hemp cargo slings
    add_tube(
        bm,
        [(-0.34, 0, 0.04), (-0.16, 0, 0.08), (0.0, 0.03, 0.06), (0.16, 0, 0.08), (0.34, 0, 0.04)],
        lambda u: 0.024 + 0.018 * math.sin(u * math.pi), 10, p["ash"],
    )
    for sx in (-0.30, 0.30):
        add_tube(bm, [(sx, 0, 0.04), (sx, 0, -0.18)], 0.011, 8, p["hemp"])
        add_torus(bm, (sx, 0, -0.22), 0.048, 0.010, 14, 6, p["hemp"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_potter_rib_mold(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Two-part carved terracotta oil-lamp mold open to reveal lamp cavity + wooden potter's rib scraper
    add_box(bm, (-0.11, 0, -0.04), (0.20, 0.24, 0.072), p["clay_pale"], bevel=0.014)
    add_ellipsoid(bm, (-0.11, 0, 0.002), (0.072, 0.092, 0.022), p["terracotta"])
    add_box(bm, (0.12, 0.02, -0.02), (0.18, 0.22, 0.068), p["terracotta"], rot=(0.15, -0.22, 0.18), bevel=0.014)
    add_box(bm, (0.0, -0.15, 0.02), (0.22, 0.018, 0.095), p["ash"], rot=(0.4, 0, 0.2), bevel=0.005)
    return ("tabletop", (0, 0, 0))


def b_shepherd_crook(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Curved ash pastor pedum shepherd's crook bound with leather grip
    pts = [
        (0, 0, -0.40), (0, 0, 0.12), (0.02, 0, 0.28), (0.09, 0, 0.36), (0.17, 0, 0.32), (0.17, 0, 0.22), (0.11, 0, 0.18),
    ]
    add_tube(bm, pts, lambda u: 0.021 - u * 0.004, 10, p["oak"])
    add_cyl(bm, (0, 0, -0.10), 0.025, 0.025, 0.16, 10, p["leather"])
    return ("diag_weapon", (0, 38, 0))


def b_iron_pickaxe(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Double-ended stone-quarrying Roman iron pickaxe
    add_cyl(bm, (0, 0, -0.08), 0.022, 0.025, 0.68, 12, p["ash"])
    add_box(bm, (0, 0, 0.22), (0.088, 0.064, 0.078), p["iron_dark"], bevel=0.010)
    add_tube(bm, [(0, 0, 0.22), (-0.14, 0, 0.21), (-0.27, 0, 0.13)], lambda u: 0.032 * (1.0 - u * 0.85) + 0.004, 8, p["steel"])
    add_tube(bm, [(0, 0, 0.22), (0.14, 0, 0.21), (0.27, 0, 0.13)], lambda u: 0.032 * (1.0 - u * 0.85) + 0.004, 8, p["steel"])
    return ("diag_weapon", (0, 38, 0))


# ============================================================================
# 7. CLOTHING, GARMENTS & PERSONAL ACCESSORIES (18 items)
# ============================================================================

def b_toga_praetexta(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Neatly draped & folded ivory senatorial toga with broad Tyrian-purple praetexta border!
    add_box(bm, (0, 0, -0.04), (0.40, 0.28, 0.085), p["wool_cream"], bevel=0.026)
    add_box(bm, (0.01, -0.01, 0.035), (0.37, 0.25, 0.075), p["linen"], rot=(0, 0, 0.06), bevel=0.024)
    # Rich Tyrian-purple senatorial hem stripe
    add_box(bm, (0.01, -0.105, 0.045), (0.375, 0.065, 0.078), p["tyrian"], rot=(0, 0, 0.06), bevel=0.014)
    # Draped diagonal toga fold across top
    add_tube(bm, [(-0.18, 0.06, 0.085), (0.0, 0.0, 0.105), (0.18, -0.07, 0.08)], 0.036, 12, p["wool_cream"])
    return ("tabletop", (0, 0, 0))


def b_wool_tunic(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Roman short-sleeved wool tunica with twin madder-red clavi stripes & leather belt
    add_box(bm, (0, 0, 0.0), (0.32, 0.11, 0.44), p["linen"], bevel=0.024)
    for sx in (-0.21, 0.21):
        add_box(bm, (sx, 0, 0.135), (0.14, 0.10, 0.14), p["linen"], rot=(0, sx * 1.3, 0), bevel=0.020)
    # Twin madder-red vertical clavi stripes
    for sx in (-0.075, 0.075):
        add_box(bm, (sx, -0.056, 0.0), (0.028, 0.012, 0.42), p["madder"], bevel=0.004)
    # Waist belt & brass buckle
    add_box(bm, (0, 0, -0.04), (0.34, 0.125, 0.044), p["leather"], bevel=0.008)
    add_box(bm, (0, -0.066, -0.04), (0.048, 0.018, 0.048), p["gold"], bevel=0.005)
    return ("front_3q", (0, 0, 0))


def b_matron_stola(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Pleated madder-rose & saffron matron's stola with draped indigo palla shawl & gold clasp
    add_box(bm, (0, 0, -0.03), (0.30, 0.13, 0.48), p["madder"], bevel=0.028, taper_top=(0.82, 0.85))
    add_box(bm, (0, -0.01, -0.25), (0.31, 0.14, 0.046), p["saffron"], bevel=0.008)
    # Draped indigo palla shoulder shawl
    add_tube(bm, [(-0.18, -0.02, 0.18), (-0.06, -0.08, 0.08), (0.10, -0.07, 0.02), (0.18, 0.02, 0.16)], 0.046, 12, p["woad"])
    add_ellipsoid(bm, (-0.11, -0.07, 0.17), (0.026, 0.018, 0.026), p["gold"])
    return ("front_3q", (0, 0, 0))


def b_sagum_cloak(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Heavy crimson legionary wool sagum cloak draped over shoulder and pinned with bronze fibula
    add_box(bm, (0, 0.02, -0.02), (0.38, 0.14, 0.44), p["madder_bright"], bevel=0.032, taper_top=(0.76, 0.78))
    add_torus(bm, (0, 0, 0.19), 0.12, 0.034, 20, 8, p["madder"])
    # Brass cloak brooch on right shoulder
    add_ellipsoid(bm, (0.11, -0.07, 0.17), (0.042, 0.022, 0.042), p["gold"])
    # Gold border weave along hem
    add_box(bm, (0, -0.045, -0.22), (0.37, 0.04, 0.032), p["saffron"], bevel=0.006)
    return ("front_3q", (0, 0, 0))


def b_cucullus_hood(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Thick fulled pastoral brown wool rainproof cucullus hooded capelet with wood toggle
    add_lathe(
        bm, (0, 0, -0.10),
        [(0.24, -0.10), (0.21, 0.02), (0.15, 0.10), (0.12, 0.14)],
        22, p["wool_brown"],
    )
    # Pointed hood rising behind collar
    add_lathe(
        bm, (0, 0.04, 0.14),
        [(0.13, -0.02), (0.14, 0.09), (0.11, 0.18), (0.04, 0.26), (0.002, 0.28)],
        18, p["wool_brown"], rot=(0.28, 0, 0),
    )
    add_cyl(bm, (0, -0.16, 0.04), 0.014, 0.014, 0.075, 10, p["ash"], rot=(0, math.pi * 0.5, 0))
    return ("front_3q", (0, 0, 0))


def b_leather_calcei(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Paired high-laced patrician crimson-red leather calcei shoes with ivory crescent lunulae
    for sx, dy in [(-0.115, -0.02), (0.115, 0.03)]:
        add_box(bm, (sx, dy - 0.04, -0.11), (0.125, 0.30, 0.095), p["leather_red"], bevel=0.026)
        add_cyl(bm, (sx, dy + 0.04, 0.03), 0.068, 0.072, 0.20, 16, p["leather_red"])
        # Black crossed senatorial ankle straps + white ivory lunula crescent
        for z in (-0.01, 0.05, 0.10):
            add_torus(bm, (sx, dy + 0.04, z), 0.073, 0.010, 16, 6, p["ink_dark"])
        add_torus(bm, (sx, dy - 0.045, 0.02), 0.028, 0.008, 12, 6, p["bone"], rot=(math.pi * 0.5, 0, 0), arc=math.pi * 1.2)
    return ("front_3q", (0, 0, 0))


def b_straw_petasus(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Broad-brimmed woven golden straw Roman sun-hat with leather chin cord
    add_lathe(
        bm, (0, 0, 0),
        [(0.30, -0.04), (0.28, -0.015), (0.16, 0.01), (0.145, 0.09), (0.10, 0.145), (0.002, 0.16)],
        28, p["straw"],
    )
    add_torus(bm, (0, 0, 0.022), 0.155, 0.014, 24, 6, p["madder"])
    add_tube(bm, [(-0.14, 0, -0.02), (-0.08, -0.05, -0.16), (0.0, -0.06, -0.19), (0.08, -0.05, -0.16), (0.14, 0, -0.02)], 0.008, 8, p["leather"])
    return ("front_3q", (0, 0, 0))


def b_gold_fibula(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Ornate Late Roman gold crossbow fibula cloak brooch with 3 onion-knob finials!
    add_cyl(bm, (0, 0, 0.15), 0.016, 0.016, 0.30, 12, p["gold"], rot=(0, math.pi * 0.5, 0))
    for pos in [(-0.16, 0, 0.15), (0.16, 0, 0.15), (0.0, 0, 0.21)]:
        add_ellipsoid(bm, pos, (0.036, 0.034, 0.036), p["gold"])
    # High arched bow descending to decorated catch-plate foot
    add_tube(bm, [(0, 0, 0.15), (0, -0.11, 0.07), (0, -0.12, -0.04), (0, -0.03, -0.12)], 0.024, 10, p["gold"])
    add_box(bm, (0, -0.02, -0.20), (0.044, 0.032, 0.18), p["gold"], bevel=0.007)
    add_cyl(bm, (0, 0.03, -0.04), 0.008, 0.006, 0.34, 8, p["bronze"])
    return ("front_3q", (0, 0, 0))


def b_bronze_fibula(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Archaic Iron Age spiral-coiled cast bronze bow safety brooch
    add_tube(bm, [(-0.20, 0, -0.04), (-0.12, 0, 0.11), (0.0, 0, 0.16), (0.13, 0, 0.10), (0.20, 0, -0.04)], lambda u: 0.016 + 0.016 * math.sin(u * math.pi), 10, p["bronze"])
    # Spiral spring coil on left
    for dy in (-0.018, 0.0, 0.018):
        add_torus(bm, (-0.19, dy, -0.05), 0.042, 0.011, 16, 6, p["bronze"], rot=(math.pi * 0.5, 0, 0))
    # Straight bronze pin + catch foot
    add_cyl(bm, (0.0, 0, -0.09), 0.009, 0.007, 0.40, 8, p["bronze"], rot=(0, math.pi * 0.5, 0))
    add_box(bm, (0.21, 0, -0.06), (0.055, 0.028, 0.055), p["bronze_patina"], bevel=0.006)
    return ("front_3q", (0, 0, 0))


def b_gold_signet_ring(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Heavy equestrian gold signet ring set with gleaming carnelian intaglio bezel
    add_torus(bm, (0, 0, 0), 0.145, 0.034, 28, 12, p["gold"], rot=(math.radians(72), 0, 0))
    # Sculpted bezel seat on top
    add_ellipsoid(bm, (0, -0.05, 0.15), (0.092, 0.068, 0.044), p["gold"], rot=(0.25, 0, 0))
    # Gleaming red carnelian intaglio gem
    add_ellipsoid(bm, (0, -0.058, 0.175), (0.068, 0.048, 0.024), p["carnelian"], rot=(0.25, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_bulla_amulet(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Golden lentoid Roman child's protective bulla locket suspended on braided red-gold neck cord
    add_tube(
        bm,
        [(-0.04, 0, 0.08), (-0.16, 0.02, 0.20), (-0.11, 0.02, 0.34), (0.0, 0.02, 0.38), (0.11, 0.02, 0.34), (0.16, 0.02, 0.20), (0.04, 0, 0.08)],
        0.013, 8, p["madder_bright"],
    )
    add_box(bm, (0, 0, 0.08), (0.085, 0.048, 0.056), p["gold"], bevel=0.010)
    # Embossed golden bulla medallion disc
    add_ellipsoid(bm, (0, 0, -0.08), (0.155, 0.065, 0.155), p["gold"], subdivs=3)
    add_torus(bm, (0, 0, -0.08), 0.152, 0.016, 28, 8, p["bronze"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_ivory_hairpins(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Double-toothed carved ivory Roman comb beside two sculpted hairpins with gold finial buds
    add_box(bm, (-0.06, 0, 0.0), (0.24, 0.022, 0.048), p["bone"], bevel=0.005)
    for i in range(-6, 7):
        x = -0.06 + i * 0.018
        add_box(bm, (x, 0, 0.068), (0.008, 0.012, 0.095), p["bone"], bevel=0.001)
        add_box(bm, (x, 0, -0.068), (0.008, 0.012, 0.095), p["bone"], bevel=0.001)
    # Paired ornamental hairpins
    for dx, dz, col in [(0.14, 0.02, p["gold"]), (0.20, -0.02, p["pearl"])]:
        add_cyl(bm, (dx, 0, dz), 0.009, 0.004, 0.34, 10, p["bone"], rot=(0, -0.22, 0))
        add_ellipsoid(bm, (dx + 0.038, 0, dz + 0.175), (0.028, 0.028, 0.032), col)
    return ("tabletop", (0, 0, 0))


def b_amber_necklace(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Strand of glowing Baltic honey-amber beads alternating with gold spacer beads
    n = 16
    for k in range(n):
        a = (k / n) * math.tau
        rad_ring = 0.21
        x, y = math.cos(a) * rad_ring, math.sin(a) * rad_ring
        # Largest pendant amber bead at front (-Y)
        s = 1.0 + 0.55 * max(0.0, -math.sin(a))
        add_ellipsoid(bm, (x, y, 0.0), (0.034 * s, 0.034 * s, 0.030 * s), p["amber_gem"])
        a_mid = ((k + 0.5) / n) * math.tau
        add_ellipsoid(bm, (math.cos(a_mid) * rad_ring, math.sin(a_mid) * rad_ring, 0.0), (0.016, 0.016, 0.016), p["gold"])
    return ("tabletop", (0, 0, 0))


def b_emerald_earrings(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Paired Roman gold crescent earrings hung with glowing emerald & pearl drops
    for sx in (-0.125, 0.125):
        add_torus(bm, (sx, 0, 0.13), 0.044, 0.009, 16, 6, p["gold"], rot=(math.pi * 0.5, 0, 0), arc=math.pi * 1.45)
        add_box(bm, (sx, 0, 0.06), (0.095, 0.018, 0.022), p["gold"], bevel=0.004)
        for dx, dz, mat in [(-0.035, -0.04, p["pearl"]), (0.0, -0.075, p["emerald"]), (0.035, -0.04, p["pearl"])]:
            add_cyl(bm, (sx + dx, 0, 0.01), 0.005, 0.005, 0.09, 6, p["gold"])
            add_ellipsoid(bm, (sx + dx, 0, dz), (0.026, 0.024, 0.034), mat)
    return ("front_3q", (0, 0, 0))


def b_silver_mirror(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Burnished silver disc hand mirror (speculum) with chased golden wreath rim & baluster handle
    add_cyl(bm, (0, 0, 0.11), 0.175, 0.175, 0.022, 28, p["silver"], rot=(math.pi * 0.5, 0, 0))
    add_torus(bm, (0, 0, 0.11), 0.178, 0.018, 28, 8, p["gold"], rot=(math.pi * 0.5, 0, 0))
    add_lathe(bm, (0, 0, -0.17), [(0.022, -0.12), (0.030, -0.06), (0.018, 0.0), (0.028, 0.07), (0.020, 0.11)], 14, p["gold"])
    return ("front_3q", (0, 0, 0))


def b_leather_satchel(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Wayfarer's buckled ox-hide leather shoulder pera satchel with flap & brass clasps
    add_box(bm, (0, 0, -0.04), (0.34, 0.13, 0.28), p["leather"], bevel=0.024)
    # Overhanging curved satchel flap
    add_box(bm, (0, -0.035, 0.045), (0.35, 0.12, 0.16), p["leather_dark"], bevel=0.020)
    # Twin vertical buckle straps & brass buckles
    for sx in (-0.10, 0.10):
        add_box(bm, (sx, -0.092, -0.02), (0.036, 0.016, 0.24), p["leather_dark"], bevel=0.004)
        add_box(bm, (sx, -0.100, -0.06), (0.044, 0.018, 0.044), p["gold"], bevel=0.005)
    # Arched shoulder strap
    add_tube(bm, [(-0.17, 0, 0.08), (-0.15, 0.02, 0.25), (0.0, 0.02, 0.30), (0.15, 0.02, 0.25), (0.17, 0, 0.08)], 0.016, 8, p["leather"])
    return ("front_3q", (0, 0, 0))


def b_medieval_surcoat(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # 14th-century baronial Roman crimson wool surcoat edged in white ermine fur with gold heraldry
    add_box(bm, (0, 0, 0.0), (0.34, 0.14, 0.48), p["madder"], bevel=0.028, taper_top=(0.86, 0.90))
    add_box(bm, (0, -0.005, 0.23), (0.28, 0.16, 0.056), p["wool_cream"], bevel=0.016)
    add_box(bm, (0, -0.005, -0.235), (0.35, 0.16, 0.056), p["wool_cream"], bevel=0.016)
    add_box(bm, (0, -0.075, 0.04), (0.068, 0.016, 0.22), p["gold"], bevel=0.004)
    add_box(bm, (0, -0.075, 0.07), (0.18, 0.016, 0.052), p["gold"], bevel=0.004)
    return ("front_3q", (0, 0, 0))


def b_pilgrim_badge(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Cast medieval pewter & gilt St. Peter pilgrim scallop badge with prominent crossed keys
    add_cyl(bm, (0, 0.01, 0.02), 0.195, 0.185, 0.032, 24, p["pewter"], rot=(math.pi * 0.5, 0, 0))
    add_torus(bm, (0, -0.008, 0.02), 0.190, 0.016, 24, 8, p["silver"], rot=(math.pi * 0.5, 0, 0))
    add_box(bm, (0, 0.01, -0.17), (0.14, 0.030, 0.065), p["pewter"], bevel=0.008)
    # Crossed golden keys of St. Peter raised clearly across the front face (-Y)!
    for d in (-1.0, 1.0):
        add_cyl(bm, (0, -0.028, 0.02), 0.016, 0.016, 0.27, 10, p["gold"], rot=(0, d * 0.65, 0))
        add_torus(bm, (d * -0.088, -0.028, -0.088), 0.038, 0.012, 14, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
        add_box(bm, (d * 0.088, -0.028, 0.105), (0.042, 0.016, 0.032), p["gold"], rot=(0, d * 0.65, 0), bevel=0.004)
    return ("front_3q", (0, 0, 0))


# ============================================================================
# 8. COINAGE, TOKENS & TRADE GOODS (18 items)
# ============================================================================

def b_purse(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Drawstring leather marsupium coin pouch with gleaming gold & silver coins spilling beside it!
    prof = [
        (0.11, -0.18), (0.185, -0.09), (0.175, 0.02), (0.088, 0.11), (0.135, 0.185), (0.11, 0.19), (0.072, 0.11),
    ]
    add_lathe(bm, (-0.04, 0.02, 0.02), prof, 20, p["leather"], smooth=False)
    add_torus(bm, (-0.04, 0.02, 0.115), 0.094, 0.015, 18, 6, p["gold"])
    # Spilled gold aurei & silver denarii in front
    add_coin(bm, (0.14, -0.10, -0.14), 0.056, 0.018, p["gold"])
    add_coin(bm, (0.15, -0.10, -0.12), 0.056, 0.018, p["gold"])
    add_coin(bm, (0.04, -0.16, -0.14), 0.052, 0.016, p["silver"])
    add_coin(bm, (0.19, -0.01, -0.14), 0.050, 0.016, p["gold"], rot=(0.25, 0.4, 0))
    return ("tabletop", (0, 0, 0))


def b_gold_aureus(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Gleaming struck Imperial gold aureus displayed upright at hero angle + twin flat coins
    add_coin(bm, (0.0, 0.0, 0.04), 0.175, 0.036, p["gold"], rot=(math.radians(74), 0.0, 0.25))
    add_torus(bm, (0.0, -0.01, 0.04), 0.155, 0.012, 26, 6, p["gold"], rot=(math.radians(74), 0.0, 0.25))
    add_coin(bm, (0.14, -0.09, -0.12), 0.095, 0.024, p["gold"])
    return ("front_3q", (0, 0, 0))


def b_silver_denarius(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Neat gleaming stacks of stamped silver denarii
    for i in range(6):
        add_coin(bm, (-0.075, 0.02, -0.12 + i * 0.030), 0.105, 0.024, p["silver"])
    for i in range(4):
        add_coin(bm, (0.10, -0.06, -0.12 + i * 0.030), 0.105, 0.024, p["silver"])
    add_coin(bm, (0.02, -0.15, -0.115), 0.105, 0.024, p["silver"], rot=(0.22, -0.18, 0))
    return ("tabletop", (0, 0, 0))


def b_brass_sestertius(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Large heavy warm-orichalcum brass sestertii (the workhorse coin of Imperial Rome)
    add_coin(bm, (-0.02, 0.02, 0.04), 0.185, 0.046, p["bronze"], rot=(math.radians(70), 0, -0.2))
    add_coin(bm, (0.12, -0.10, -0.12), 0.115, 0.032, p["bronze"])
    add_coin(bm, (-0.14, -0.09, -0.12), 0.115, 0.032, p["gold"])
    return ("front_3q", (0, 0, 0))


def b_copper_as(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Ruddy struck copper asses stacked with slight patina rim
    for i in range(4):
        add_coin(bm, (-0.06, 0.03, -0.10 + i * 0.032), 0.115, 0.026, p["copper"])
    add_coin(bm, (0.11, -0.07, -0.08), 0.125, 0.028, p["copper"], rot=(0.45, -0.3, 0))
    return ("tabletop", (0, 0, 0))


def b_gold_solidus(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Broad thin high-purity Constantinian gold solidus with raised pearl diadem halo
    add_coin(bm, (0, 0, 0.03), 0.195, 0.024, p["gold"], rot=(math.radians(76), 0, 0.15))
    for k in range(14):
        a = (k / 14.0) * math.tau
        add_ellipsoid(bm, (math.cos(a) * 0.16, -0.02, 0.03 + math.sin(a) * 0.16), (0.012, 0.010, 0.012), p["gold"])
    return ("front_3q", (0, 0, 0))


def b_aes_rude(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Early Republican rough cast bronze aes rude weight ingot chunks
    add_box(bm, (-0.04, 0, 0.0), (0.24, 0.16, 0.12), p["bronze_dark"], rot=(0.1, 0.15, 0.25), bevel=0.022, taper_top=(0.82, 0.78))
    add_box(bm, (0.13, -0.08, -0.02), (0.14, 0.12, 0.095), p["bronze"], rot=(-0.2, 0.3, -0.4), bevel=0.018)
    add_ellipsoid(bm, (-0.08, -0.04, 0.055), (0.055, 0.045, 0.024), p["bronze_patina"])
    return ("tabletop", (0, 0, 0))


def b_aes_grave(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Heavy circular cast Republican Aes Grave bronze pound coin with Janus prow relief
    add_coin(bm, (0, 0, 0.02), 0.195, 0.068, p["bronze_dark"], rot=(math.radians(68), 0, 0.2))
    add_torus(bm, (0, -0.02, 0.02), 0.165, 0.016, 24, 6, p["bronze_patina"], rot=(math.radians(68), 0, 0.2))
    return ("front_3q", (0, 0, 0))


def b_medieval_denari(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Medieval Roman Senate silver provisini & gleaming golden florin with cross relief
    add_coin(bm, (-0.07, 0.02, 0.02), 0.145, 0.024, p["gold"], rot=(math.radians(72), 0, -0.25))
    add_box(bm, (-0.07, -0.015, 0.02), (0.024, 0.016, 0.18), p["gold"], rot=(math.radians(-18), 0, -0.25), bevel=0.003)
    add_box(bm, (-0.07, -0.015, 0.02), (0.18, 0.016, 0.024), p["gold"], rot=(math.radians(-18), 0, -0.25), bevel=0.003)
    for i in range(4):
        add_coin(bm, (0.12, -0.06, -0.10 + i * 0.024), 0.095, 0.018, p["silver"])
    return ("tabletop", (0, 0, 0))


def b_salt_cake(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iron Age Via Salaria crystalline white salt cake block bound in woven reeds
    add_box(bm, (0, 0, 0.0), (0.30, 0.22, 0.16), p["salt_white"], bevel=0.022, taper_top=(0.88, 0.88))
    # Crossed reed binding cords
    add_box(bm, (0, 0, 0.0), (0.315, 0.036, 0.175), p["hemp"], bevel=0.006)
    add_box(bm, (0, 0, 0.0), (0.036, 0.235, 0.175), p["hemp"], bevel=0.006)
    # Loose salt crystals at base
    for pos in [(0.16, -0.13, -0.06), (0.20, -0.09, -0.065), (-0.17, -0.12, -0.065)]:
        add_box(bm, pos, (0.038, 0.038, 0.034), p["salt_white"], rot=(0.3, 0.5, 0.2), bevel=0.004)
    return ("tabletop", (0, 0, 0))


def b_annona_token(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Stamped lead state Tessera Frumentaria grain-dole entitlement token with wheat ear emblem
    add_box(bm, (0, 0, 0.02), (0.28, 0.044, 0.24), p["lead"], bevel=0.012)
    add_box(bm, (0, -0.024, 0.02), (0.24, 0.012, 0.20), p["pewter"], bevel=0.005)
    # Embossed golden wheat ear emblem
    add_cyl(bm, (0, -0.034, 0.02), 0.009, 0.009, 0.16, 8, p["gold"])
    for z in (-0.02, 0.02, 0.06):
        for s in (-1.0, 1.0):
            add_ellipsoid(bm, (s * 0.026, -0.036, z), (0.024, 0.010, 0.012), p["gold"], rot=(0, s * -0.55, 0))
    return ("front_3q", (0, 0, 0))


def b_arena_tessera(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Carved ivory Colosseum admission seat tessera with crimson painted arch & gate numeral
    add_box(bm, (0, 0, 0.02), (0.34, 0.038, 0.18), p["bone"], bevel=0.010)
    add_torus(bm, (-0.12, 0, 0.02), 0.028, 0.008, 14, 6, p["madder"], rot=(math.pi * 0.5, 0, 0))
    # Painted crimson Roman numeral bars (XLV)
    for x, ang in [(0.0, 0.45), (0.0, -0.45), (0.075, 0.0), (0.12, 0.22), (0.145, -0.22)]:
        add_box(bm, (x, -0.022, 0.02), (0.016, 0.010, 0.095), p["madder_bright"], rot=(0, ang, 0), bevel=0.002)
    return ("front_3q", (0, 0, 0))


def b_silver_ingot(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Stacked trapezoidal stamped Roman treasury silver bullion bars
    add_box(bm, (-0.04, 0.04, -0.05), (0.36, 0.14, 0.095), p["silver"], bevel=0.012, taper_top=(0.82, 0.78))
    add_box(bm, (0.05, -0.08, -0.05), (0.34, 0.135, 0.09), p["silver"], rot=(0, 0, -0.18), bevel=0.012, taper_top=(0.82, 0.78))
    add_box(bm, (0.0, -0.01, 0.045), (0.35, 0.138, 0.092), p["silver"], rot=(0, 0, 0.12), bevel=0.012, taper_top=(0.82, 0.78))
    # Imperial treasury gold cartouche stamp on top bar
    add_box(bm, (0.0, -0.01, 0.092), (0.11, 0.048, 0.012), p["gold"], rot=(0, 0, 0.12), bevel=0.003)
    return ("tabletop", (0, 0, 0))


def b_copper_oxhide_ingot(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Classic Mediterranean cast reddish-bronze four-eared foundry trade ingot
    add_box(bm, (0, 0, 0), (0.32, 0.22, 0.068), p["copper"], bevel=0.014)
    for sx in (-0.17, 0.17):
        for sy in (-0.11, 0.11):
            add_box(bm, (sx, sy, 0), (0.095, 0.072, 0.062), p["copper"], rot=(0, 0, sx * sy * 22.0), bevel=0.012)
    add_box(bm, (0, 0, 0.036), (0.10, 0.065, 0.012), p["bronze"], bevel=0.003)
    return ("tabletop", (0, 0, 0))


def b_tyrian_purple_dye(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Sealed alabaster luxury jar of priceless imperial Tyrian purple murex dye + murex shell beside it
    prof = [(0.10, -0.18), (0.145, -0.05), (0.135, 0.08), (0.085, 0.14), (0.11, 0.18), (0.075, 0.18)]
    add_lathe(bm, (-0.04, 0, 0), prof, 22, p["alabaster"])
    add_ellipsoid(bm, (-0.04, 0, 0.17), (0.072, 0.072, 0.032), p["tyrian"])
    # Purple dye drip + gold neck cord
    add_torus(bm, (-0.04, 0, 0.13), 0.094, 0.012, 18, 6, p["gold"])
    add_ellipsoid(bm, (0.15, -0.09, -0.13), (0.082, 0.056, 0.052), p["tyrian"], rot=(0, 0, 0.5))
    return ("front_3q", (0, 0, 0))


def b_madder_dye_bundle(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Tied skeins of rich madder crimson, saffron gold & woad blue dyed Roman wool yarn
    for sx, rot_z, mat in [(-0.11, -0.22, p["madder_bright"]), (0.0, 0.0, p["saffron"]), (0.11, 0.22, p["woad"])]:
        add_ellipsoid(bm, (sx, 0, 0.0), (0.072, 0.065, 0.24), mat, rot=(0, rot_z, 0), subdivs=3)
    add_torus(bm, (0, 0, 0.0), 0.16, 0.016, 20, 6, p["hemp"])
    return ("front_3q", (0, 0, 0))


def b_silk_bolt(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Rolled shimmering turquoise & gold eastern Serica silk bolt tied with crimson ribbon
    add_cyl(bm, (0, 0, 0.0), 0.115, 0.115, 0.44, 24, p["silk_teal"], rot=(0, math.pi * 0.5, 0.25))
    add_cyl(bm, (0, 0, 0.0), 0.042, 0.042, 0.50, 14, p["cedar"], rot=(0, math.pi * 0.5, 0.25))
    # Gold embroidered bands & crimson tie ribbon
    for dx in (-0.14, 0.14):
        add_torus(bm, (dx, dx * 0.25, 0.0), 0.118, 0.012, 22, 6, p["gold"], rot=(0, math.pi * 0.5, 0.25))
    add_torus(bm, (0, 0, 0.0), 0.120, 0.015, 22, 6, p["madder_bright"], rot=(0, math.pi * 0.5, 0.25))
    return ("tabletop", (0, 0, 0))


def b_frankincense_chest(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Inlaid cedarwood Arabian spice casket opened to reveal gleaming golden frankincense & myrrh tears
    add_box(bm, (0, 0, -0.06), (0.34, 0.24, 0.16), p["cedar"], bevel=0.010)
    # Brass corner brackets
    for sx in (-0.165, 0.165):
        add_box(bm, (sx, -0.12, -0.06), (0.032, 0.014, 0.165), p["gold"], bevel=0.003)
    # Open hinged lid angled back
    add_box(bm, (0, 0.135, 0.105), (0.34, 0.24, 0.048), p["cedar"], rot=(-1.15, 0, 0), bevel=0.010)
    # Heap of amber-gold frankincense resin nuggets inside
    for x, y, z, col in [
        (-0.08, -0.02, 0.04, p["amber_gem"]), (0.02, -0.03, 0.06, p["honey_gold"]),
        (0.09, 0.01, 0.04, p["amber_gem"]), (-0.02, 0.04, 0.055, p["carnelian"]), (0.05, -0.06, 0.035, p["beeswax"]),
    ]:
        add_ellipsoid(bm, (x, y, z), (0.048, 0.042, 0.038), col, subdivs=2)
    return ("front_3q", (0, 0, 0))


# ============================================================================
# EXPORTED BUILDER REGISTRY (60 items)
# ============================================================================

CRAFT_ATTIRE_BUILDERS: dict[str, BuilderFn] = {
    # Tools & Craft Equipment (24)
    "smithing_hammer": b_smithing_hammer,
    "forging_tongs": b_forging_tongs,
    "anvil_portable": b_anvil_portable,
    "carpenter_adze": b_carpenter_adze,
    "roman_bow_saw": b_roman_bow_saw,
    "mason_chisel_mallet": b_mason_chisel_mallet,
    "plumb_bob_groma": b_plumb_bob_groma,
    "bread_peel": b_bread_peel,
    "hand_quern": b_hand_quern,
    "iron_sickle": b_iron_sickle,
    "pruning_knife": b_pruning_knife,
    "iron_spade": b_iron_spade,
    "cobbler_awl": b_cobbler_awl,
    "wool_shears": b_wool_shears,
    "loom_shuttle": b_loom_shuttle,
    "butcher_cleaver": b_butcher_cleaver,
    "fish_creel": b_fish_creel,
    "bronze_ladle": b_bronze_ladle,
    "balance_scales": b_balance_scales,
    "steelyard_scale": b_steelyard_scale,
    "porter_yoke": b_porter_yoke,
    "potter_rib_mold": b_potter_rib_mold,
    "shepherd_crook": b_shepherd_crook,
    "iron_pickaxe": b_iron_pickaxe,
    # Clothing & Personal Accessories (18)
    "toga_praetexta": b_toga_praetexta,
    "wool_tunic": b_wool_tunic,
    "matron_stola": b_matron_stola,
    "sagum_cloak": b_sagum_cloak,
    "cucullus_hood": b_cucullus_hood,
    "leather_calcei": b_leather_calcei,
    "straw_petasus": b_straw_petasus,
    "gold_fibula": b_gold_fibula,
    "bronze_fibula": b_bronze_fibula,
    "gold_signet_ring": b_gold_signet_ring,
    "bulla_amulet": b_bulla_amulet,
    "ivory_hairpins": b_ivory_hairpins,
    "amber_necklace": b_amber_necklace,
    "emerald_earrings": b_emerald_earrings,
    "silver_mirror": b_silver_mirror,
    "leather_satchel": b_leather_satchel,
    "medieval_surcoat": b_medieval_surcoat,
    "pilgrim_badge": b_pilgrim_badge,
    # Coinage, Tokens & Trade Goods (18)
    "purse": b_purse,
    "gold_aureus": b_gold_aureus,
    "silver_denarius": b_silver_denarius,
    "brass_sestertius": b_brass_sestertius,
    "copper_as": b_copper_as,
    "gold_solidus": b_gold_solidus,
    "aes_rude": b_aes_rude,
    "aes_grave": b_aes_grave,
    "medieval_denari": b_medieval_denari,
    "salt_cake": b_salt_cake,
    "annona_token": b_annona_token,
    "arena_tessera": b_arena_tessera,
    "silver_ingot": b_silver_ingot,
    "copper_oxhide_ingot": b_copper_oxhide_ingot,
    "tyrian_purple_dye": b_tyrian_purple_dye,
    "madder_dye_bundle": b_madder_dye_bundle,
    "silk_bolt": b_silk_bolt,
    "frankincense_chest": b_frankincense_chest,
}
