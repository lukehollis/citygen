"""Blender 5.0 procedural 3D item builders for Roman Weapons (26), Shields & Standards (14), and Armor (26).

Total: 66 distinct sculpted military & gladiator props (including all 33 exact combatCatalog.ts IDs).
Strictly zero try/except blocks.
"""

from __future__ import annotations

import math
from typing import Callable

import bmesh
from mathutils import Vector

from studio import (
    add_box,
    add_cyl,
    add_curved_shell,
    add_diamond_blade,
    add_ellipsoid,
    add_lathe,
    add_torus,
    add_tube,
)

# Each builder returns (preset, rot_euler_deg) after populating bm
BuilderResult = tuple[str, tuple[float, float, float]]
BuilderFn = Callable[[bmesh.types.BMesh, dict[str, int]], BuilderResult]


# ============================================================================
# SHARED SWORD / POLEARM / HELMET / CUIRASS HELPERS
# ============================================================================

def _roman_hilt(
    bm: bmesh.types.BMesh,
    p: dict[str, int],
    pommel_mat: int,
    grip_mat: int,
    guard_mat: int,
    plate_mat: int | None = None,
    guard_w: float = 0.14,
    grip_len: float = 0.16,
) -> float:
    """Builds Roman turned pommel + ribbed bone/leather grip + hemispherical guard along Z; returns blade base_z."""
    # Pommel
    add_lathe(
        bm,
        (0, 0, -grip_len * 0.5 - 0.036),
        [(0.001, -0.036), (0.034, -0.024), (0.042, 0.0), (0.032, 0.026), (0.016, 0.034)],
        16,
        pommel_mat,
    )
    # Ribbed Roman finger grip
    prof = [
        (0.017, -grip_len * 0.5),
        (0.023, -grip_len * 0.32),
        (0.018, -grip_len * 0.16),
        (0.024, 0.0),
        (0.018, grip_len * 0.16),
        (0.023, grip_len * 0.32),
        (0.018, grip_len * 0.5),
    ]
    add_lathe(bm, (0, 0, 0), prof, 14, grip_mat)
    # Hemispherical guard
    gz = grip_len * 0.5 + 0.018
    add_box(bm, (0, 0, gz), (guard_w, 0.056, 0.036), guard_mat, bevel=0.014)
    if plate_mat is not None:
        add_box(bm, (0, 0, gz + 0.022), (guard_w * 0.92, 0.046, 0.012), plate_mat, bevel=0.004)
        return gz + 0.026
    return gz + 0.016


def _helmet_dome(
    bm: bmesh.types.BMesh,
    p: dict[str, int],
    metal: int,
    trim: int,
    cheek_mat: int,
    neck_guard: bool = True,
    brow_band: bool = True,
    dome_tall: float = 0.22,
) -> None:
    """Builds a sculpted Roman galea helmet shell facing -Y."""
    prof = [
        (0.155, -0.02),
        (0.160, 0.04),
        (0.152, 0.10),
        (0.130, 0.155),
        (0.088, dome_tall * 0.88),
        (0.035, dome_tall),
        (0.002, dome_tall + 0.006),
    ]
    add_lathe(bm, (0, 0, 0), prof, 24, metal, scale_xy=(0.94, 1.06))
    # Lower rim trim
    add_torus(bm, (0, 0, -0.018), 0.156, 0.011, 24, 8, trim)
    if brow_band:
        add_curved_shell(bm, (0, -0.02, 0.02), 0.168, math.radians(125), 0.032, 0.016, 12, trim, rot=(0.18, 0, 0))
    if neck_guard:
        # Sloping rear Imperial neck guard (+Y)
        add_curved_shell(
            bm,
            (0, 0.04, -0.055),
            0.162,
            math.radians(145),
            0.095,
            0.014,
            12,
            metal,
            rot=(math.radians(-38), 0, math.pi),
        )
        add_curved_shell(
            bm,
            (0, 0.046, -0.098),
            0.168,
            math.radians(140),
            0.014,
            0.018,
            12,
            trim,
            rot=(math.radians(-38), 0, math.pi),
        )
    # Hinged cheek plates (bucculae)
    for side in (-1.0, 1.0):
        add_box(
            bm,
            (side * 0.132, -0.055, -0.088),
            (0.018, 0.108, 0.132),
            cheek_mat,
            rot=(0.12, side * -0.18, side * 0.32),
            bevel=0.006,
            taper_bot=(0.8, 0.65),
        )
        add_cyl(
            bm,
            (side * 0.141, -0.06, -0.085),
            0.012,
            0.012,
            0.008,
            10,
            trim,
            rot=(0, math.pi * 0.5, side * 0.32),
        )


def _armor_cuirass_base(
    bm: bmesh.types.BMesh,
    p: dict[str, int],
    body_mat: int,
    trim_mat: int,
    under_mat: int,
) -> None:
    """Base under-tunic neck/hem stub tucked cleanly inside oval cuirass armor."""
    add_cyl(bm, (0, 0, 0.0), 0.148, 0.152, 0.42, 20, under_mat, smooth=True, scale_xy=(1.08, 0.62))
    # Neck collar opening
    add_torus(bm, (0, 0, 0.21), 0.105, 0.020, 20, 8, trim_mat)


# ============================================================================
# 1. WEAPONS (26 items)
# ============================================================================

def b_gladius_pompeii(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    bz = _roman_hilt(bm, p, p["oak_dark"], p["bone"], p["oak_dark"], p["bronze"])
    add_diamond_blade(
        bm, bz, 0.56,
        width_fn=lambda u: 0.072 if u < 0.78 else 0.072 * (1.0 - (u - 0.78) / 0.22),
        thick_fn=lambda u: 0.020 * (1.0 - u * 0.45),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
    )
    add_box(bm, (0, 0, bz + 0.21), (0.018, 0.022, 0.38), p["iron"], bevel=0.003)
    return ("diag_weapon", (0, 42, 0))


def b_gladius_hispaniensis(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    bz = _roman_hilt(bm, p, p["bronze"], p["bone"], p["oak_dark"], p["gold"], guard_w=0.15)
    # Waisted leaf-blade profile
    add_diamond_blade(
        bm, bz, 0.64,
        width_fn=lambda u: (0.076 - 0.016 * math.sin(u * math.pi * 1.15) + 0.014 * math.sin(u * math.pi * 2.1)) * (1.0 if u < 0.72 else max(0.05, (1.0 - u) / 0.28)),
        thick_fn=lambda u: 0.022 * (1.0 - u * 0.48),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
        segs=16,
    )
    return ("diag_weapon", (0, 42, 0))


def b_gladius_mainz(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    bz = _roman_hilt(bm, p, p["gold"], p["bone"], p["cedar"], p["silver"], guard_w=0.15)
    # Long dramatic Augustan tapered Mainz blade
    add_diamond_blade(
        bm, bz, 0.62,
        width_fn=lambda u: 0.084 * (1.0 - 0.18 * math.sin(u * math.pi)) * (1.0 if u < 0.58 else max(0.04, (1.0 - u) / 0.42)),
        thick_fn=lambda u: 0.022 * (1.0 - u * 0.5),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
        segs=16,
    )
    # Ornate silver collar bar near guard
    add_box(bm, (0, 0, bz + 0.025), (0.088, 0.026, 0.028), p["silver"], bevel=0.005)
    return ("diag_weapon", (0, 42, 0))


def b_spatha(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    bz = _roman_hilt(bm, p, p["bronze"], p["bone"], p["bronze"], p["gold"], guard_w=0.155)
    add_diamond_blade(
        bm, bz, 0.84,
        width_fn=lambda u: (0.062 - 0.010 * u) * (1.0 if u < 0.84 else max(0.05, (1.0 - u) / 0.16)),
        thick_fn=lambda u: 0.020 * (1.0 - u * 0.45),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
        segs=14,
    )
    add_box(bm, (0, 0, bz + 0.34), (0.015, 0.022, 0.60), p["iron_dark"], bevel=0.002)
    return ("diag_weapon", (0, 42, 0))


def b_pugio(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Riveted bronze-inlaid waisted Roman military dagger
    add_box(bm, (0, 0, -0.145), (0.064, 0.028, 0.036), p["bronze"], bevel=0.008)
    add_box(bm, (0, 0, -0.045), (0.040, 0.024, 0.155), p["leather_dark"], bevel=0.007)
    add_cyl(bm, (0, 0, -0.045), 0.024, 0.024, 0.028, 12, p["gold"], rot=(math.pi * 0.5, 0, 0))
    add_box(bm, (0, 0, 0.042), (0.115, 0.032, 0.028), p["bronze"], bevel=0.007)
    add_diamond_blade(
        bm, 0.054, 0.34,
        width_fn=lambda u: (0.088 - 0.018 * math.sin(u * math.pi) + 0.012 * math.sin(u * math.pi * 2.0)) * (1.0 if u < 0.65 else max(0.05, (1.0 - u) / 0.35)),
        thick_fn=lambda u: 0.020 * (1.0 - u * 0.5),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
        segs=14,
    )
    add_box(bm, (0, 0, 0.17), (0.018, 0.022, 0.19), p["gold"], bevel=0.003)
    return ("diag_weapon", (0, 42, 0))


def b_hasta(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    add_cyl(bm, (0, 0, -0.10), 0.020, 0.021, 0.92, 12, p["ash"])
    add_cyl(bm, (0, 0, -0.22), 0.024, 0.024, 0.18, 12, p["leather"])
    # Bronze butt-spike (sauroter)
    add_cyl(bm, (0, 0, -0.62), 0.003, 0.022, 0.14, 12, p["bronze"])
    # Crimson wool collar tuft
    add_lathe(bm, (0, 0, 0.31), [(0.022, 0), (0.048, 0.026), (0.042, 0.058), (0.022, 0.068)], 14, p["madder_bright"])
    # Leaf spearhead
    add_diamond_blade(
        bm, 0.36, 0.30,
        width_fn=lambda u: 0.092 * math.sin(min(1.0, u * 1.12) * math.pi * 0.85) + 0.012 * (1.0 - u),
        thick_fn=lambda u: 0.024 * (1.0 - u * 0.55),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
        segs=14,
    )
    return ("diag_weapon", (0, 42, 0))


def b_pilum(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    add_cyl(bm, (0, 0, -0.26), 0.019, 0.021, 0.60, 12, p["ash"])
    add_cyl(bm, (0, 0, -0.26), 0.024, 0.024, 0.16, 12, p["leather_dark"])
    # Pyramidal lead/bronze weight block
    add_box(bm, (0, 0, 0.09), (0.068, 0.068, 0.115), p["bronze"], bevel=0.012, taper_top=(0.68, 0.68), taper_bot=(0.76, 0.76))
    # Long slender soft-iron shank
    add_cyl(bm, (0, 0, 0.36), 0.010, 0.009, 0.44, 10, p["iron"])
    # Barbed bodkin pyramid point
    add_box(bm, (0, 0, 0.61), (0.040, 0.040, 0.105), p["steel"], bevel=0.004, taper_top=(0.06, 0.06))
    return ("diag_weapon", (0, 42, 0))


def b_trident(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    add_cyl(bm, (0, 0, -0.16), 0.020, 0.021, 0.82, 12, p["ash"])
    add_cyl(bm, (0, 0, -0.20), 0.025, 0.025, 0.18, 12, p["leather"])
    # Cross-bar bronze socket
    add_box(bm, (0, 0, 0.27), (0.24, 0.044, 0.048), p["bronze"], bevel=0.010)
    # Central tall prong
    add_diamond_blade(
        bm, 0.29, 0.38,
        width_fn=lambda u: 0.042 * (1.0 - u * 0.7) if u < 0.82 else 0.048 * (1.0 - u) * 3.5,
        thick_fn=lambda u: 0.018 * (1.0 - u * 0.5),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
    )
    # Curved outer tines
    for side in (-1.0, 1.0):
        add_tube(
            bm,
            [
                (side * 0.105, 0, 0.28),
                (side * 0.145, 0, 0.37),
                (side * 0.132, 0, 0.50),
                (side * 0.116, 0, 0.60),
            ],
            lambda u: 0.015 * (1.0 - u * 0.72) + 0.003,
            10,
            p["steel"],
        )
        # Barb flick
        add_box(bm, (side * 0.105, 0, 0.55), (0.034, 0.012, 0.028), p["steel"], rot=(0, side * 0.55, 0), bevel=0.003)
    return ("diag_weapon", (0, 42, 0))


def b_sica(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    bz = _roman_hilt(bm, p, p["bronze"], p["leather"], p["bronze"], guard_w=0.11, grip_len=0.15)
    # Sharply forward-kinked Thracian shield-hooking blade
    add_diamond_blade(
        bm, bz, 0.56,
        width_fn=lambda u: 0.056 * (1.0 - u * 0.18) if u < 0.82 else 0.052 * max(0.06, (1.0 - u) / 0.18),
        thick_fn=lambda u: 0.018 * (1.0 - u * 0.45),
        curve_x_fn=lambda u: 0.0 if u < 0.42 else ((u - 0.42) ** 1.25) * 0.42,
        mat_idx=p["steel"],
        segs=16,
    )
    return ("diag_weapon", (0, 38, 0))


def b_dolabra(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    add_cyl(bm, (0, 0, -0.04), 0.022, 0.024, 0.78, 12, p["ash"])
    add_cyl(bm, (0, 0, -0.22), 0.027, 0.027, 0.22, 12, p["leather_dark"])
    # Iron socket head
    add_box(bm, (0, 0, 0.27), (0.078, 0.058, 0.088), p["iron_dark"], bevel=0.010)
    # Bearded battle-axe blade (-X)
    add_box(bm, (-0.115, 0, 0.28), (0.175, 0.022, 0.165), p["steel"], bevel=0.006, taper_top=(0.9, 0.5), taper_bot=(1.15, 0.5))
    add_box(bm, (-0.195, 0, 0.28), (0.025, 0.010, 0.175), p["silver"], bevel=0.003)
    # Rear armor-cracking pick (+X)
    add_tube(
        bm,
        [(0.03, 0, 0.275), (0.11, 0, 0.27), (0.20, 0, 0.235)],
        lambda u: 0.026 * (1.0 - u * 0.82) + 0.004,
        8,
        p["iron"],
    )
    return ("diag_weapon", (0, 36, 0))


def b_arcus(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Horn-and-sinew Roman composite recurve bow
    pts = [
        (-0.10, 0, -0.46),
        (0.02, 0, -0.36),
        (0.10, 0, -0.18),
        (0.04, 0, 0.0),
        (0.10, 0, 0.18),
        (0.02, 0, 0.36),
        (-0.10, 0, 0.46),
    ]
    add_tube(bm, pts, lambda u: 0.022 - abs(u - 0.5) * 0.014, 10, p["ash"])
    add_tube(bm, [(0.04, 0, -0.07), (0.04, 0, 0.07)], 0.026, 10, p["leather_dark"])
    # Bone siyah tips
    for s in (-1.0, 1.0):
        add_box(bm, (-0.125, 0, s * 0.48), (0.065, 0.020, 0.026), p["bone"], rot=(0, s * 0.55, 0), bevel=0.005)
    # Bowstring
    add_tube(bm, [(-0.11, 0, -0.45), (-0.15, 0, 0.0), (-0.11, 0, 0.45)], 0.005, 6, p["linen"])
    # Nocked crimson-fletched arrow
    add_cyl(bm, (0.08, 0, 0.0), 0.008, 0.008, 0.56, 8, p["ash"], rot=(0, math.pi * 0.5, 0))
    add_box(bm, (0.37, 0, 0.0), (0.065, 0.010, 0.032), p["steel"], bevel=0.002, taper_top=(0.5, 0.5))
    add_box(bm, (-0.12, 0, 0.0), (0.085, 0.012, 0.052), p["madder_bright"], bevel=0.003)
    return ("front_3q", (0, -25, 0))


def b_rudis(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    bz = _roman_hilt(bm, p, p["ash"], p["leather"], p["ash"])
    add_diamond_blade(
        bm, bz, 0.54,
        width_fn=lambda u: 0.070 if u < 0.80 else 0.070 * max(0.15, (1.0 - u) / 0.20),
        thick_fn=lambda u: 0.024 * (1.0 - u * 0.35),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["ash"],
    )
    return ("diag_weapon", (0, 42, 0))


def b_falcata(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iberian horse-head bronze pommel & knuckle guard + forward-heavy chopping blade
    add_tube(bm, [(0, 0, -0.14), (0, 0, 0.04)], 0.020, 10, p["bone"])
    add_tube(bm, [(0, 0, -0.14), (0.06, 0, -0.11), (0.07, 0, -0.01), (0.02, 0, 0.05)], 0.011, 8, p["bronze"])
    add_ellipsoid(bm, (-0.01, 0, -0.16), (0.034, 0.022, 0.040), p["bronze"])
    add_diamond_blade(
        bm, 0.04, 0.56,
        width_fn=lambda u: (0.052 + 0.046 * math.sin(u * math.pi * 0.82)) * (1.0 if u < 0.80 else max(0.06, (1.0 - u) / 0.20)),
        thick_fn=lambda u: 0.020 * (1.0 - u * 0.45),
        curve_x_fn=lambda u: math.sin(u * math.pi * 1.15) * 0.075 - u * 0.04,
        mat_idx=p["steel"],
        segs=16,
    )
    return ("diag_weapon", (0, 40, 0))


def b_verutum(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    add_cyl(bm, (0, 0, -0.12), 0.016, 0.018, 0.76, 10, p["ash"])
    # Leather throwing loop (amentum)
    add_torus(bm, (0.045, 0, -0.10), 0.045, 0.009, 16, 8, p["leather_red"], rot=(math.pi * 0.5, 0, 0))
    add_cyl(bm, (0, 0, -0.10), 0.022, 0.022, 0.07, 10, p["leather"])
    # Slender iron socket + narrow dart head
    add_cyl(bm, (0, 0, 0.30), 0.020, 0.012, 0.12, 10, p["iron"])
    add_diamond_blade(
        bm, 0.35, 0.22,
        width_fn=lambda u: 0.054 * (1.0 - u),
        thick_fn=lambda u: 0.018 * (1.0 - u * 0.6),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
    )
    return ("diag_weapon", (0, 42, 0))


def b_plumbata(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Late-imperial lead-weighted fletched war dart
    add_cyl(bm, (0, 0, -0.05), 0.015, 0.016, 0.46, 10, p["ash"])
    # Bulky cast lead sleeve weight
    add_lathe(bm, (0, 0, 0.14), [(0.016, -0.06), (0.036, -0.02), (0.034, 0.04), (0.014, 0.07)], 14, p["lead"])
    # Iron barbed dart head
    add_cyl(bm, (0, 0, 0.26), 0.011, 0.008, 0.14, 10, p["iron"])
    add_diamond_blade(bm, 0.31, 0.13, lambda u: 0.048 * (1.0 - u), lambda u: 0.016 * (1.0 - u * 0.5), lambda u: 0.0, p["steel"])
    # 3 bright fletching fins
    for i in range(3):
        a = (i / 3.0) * math.tau
        add_box(bm, (math.cos(a) * 0.035, math.sin(a) * 0.035, -0.22), (0.056, 0.008, 0.13), p["madder_bright"], rot=(0, 0, a), bevel=0.002)
    return ("diag_weapon", (0, 42, 0))


def b_funda(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Braided leather/wool sling coiled in figure loop + 3 cast lead acorn glandes bullets
    add_tube(
        bm,
        [
            (-0.18, 0.04, 0.12), (-0.12, 0.02, 0.0), (-0.02, -0.03, -0.08),
            (0.08, -0.02, -0.05), (0.14, 0.03, 0.06), (0.06, 0.06, 0.15), (-0.06, 0.05, 0.14),
        ],
        0.013, 10, p["hemp"],
    )
    # Leather cradle pouch
    add_ellipsoid(bm, (-0.01, -0.03, -0.08), (0.085, 0.038, 0.044), p["leather"])
    # Cast lead almond-shaped glandes sling bullets
    for pos, r in [((0.12, -0.09, -0.10), (0.2, 0.4, 0.3)), ((0.18, -0.05, -0.08), (0.1, -0.5, 0.6)), ((0.15, -0.12, -0.04), (0.4, 0.2, -0.4))]:
        add_ellipsoid(bm, pos, (0.044, 0.022, 0.022), p["lead"], rot=r)
    return ("tabletop", (0, 0, 0))


def b_sagittae_quiver(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Cylindrical stitched leather quiver bristling with 5 crimson-fletched arrows
    add_cyl(bm, (0, 0, -0.08), 0.072, 0.088, 0.44, 16, p["leather"])
    add_torus(bm, (0, 0, 0.135), 0.090, 0.014, 16, 8, p["bronze"])
    add_torus(bm, (0, 0, -0.28), 0.076, 0.013, 16, 8, p["bronze"])
    # Diagonal shoulder strap
    add_tube(bm, [(-0.08, 0, 0.10), (-0.16, 0.02, -0.06), (-0.08, 0, -0.24)], 0.014, 8, p["leather_dark"])
    # 5 arrow shafts + crimson fletching feathers
    offsets = [(0, 0), (0.038, 0.02), (-0.038, 0.02), (0.024, -0.036), (-0.028, -0.032)]
    for i, (ox, oy) in enumerate(offsets):
        dz = (i % 3) * 0.035
        add_cyl(bm, (ox, oy, 0.24 + dz * 0.5), 0.008, 0.008, 0.24 + dz, 8, p["ash"])
        add_box(bm, (ox, oy, 0.33 + dz), (0.046, 0.008, 0.085), p["madder_bright"], rot=(0, 0, i * 0.9), bevel=0.002)
    return ("upright_tall", (0, 18, 0))


def b_caestus(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Gladiator leather boxing gauntlet studded with hammered bronze knuckle spikes
    add_box(bm, (0, 0, -0.08), (0.13, 0.105, 0.22), p["leather"], bevel=0.022)
    # Cross-wrapped leather thongs
    for z in (-0.15, -0.09, -0.03, 0.03):
        add_torus(bm, (0, 0, z), 0.074, 0.012, 16, 6, p["leather_dark"])
    # Clenched fist knuckle block
    add_box(bm, (0, -0.01, 0.095), (0.145, 0.12, 0.115), p["leather_red"], bevel=0.026)
    # Bronze knuckle bar + 4 studs
    add_box(bm, (0, -0.068, 0.11), (0.148, 0.024, 0.042), p["bronze"], bevel=0.006)
    for sx in (-0.048, -0.016, 0.016, 0.048):
        add_cyl(bm, (sx, -0.088, 0.11), 0.014, 0.004, 0.028, 10, p["gold"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_vitis_centurionis(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Knotted grapevine wood centurion's baton with gilded brass pommel & ferrule
    pts = [
        (0.0, 0.0, -0.38), (0.012, 0.006, -0.22), (-0.010, -0.005, -0.04),
        (0.014, 0.008, 0.14), (-0.008, -0.006, 0.30), (0.004, 0.0, 0.42),
    ]
    add_tube(bm, pts, lambda u: 0.016 + 0.008 * u + 0.004 * math.sin(u * 22.0), 10, p["oak"])
    # Brass pommel finial & grip collar
    add_lathe(bm, (0.004, 0.0, 0.44), [(0.024, -0.03), (0.036, 0.01), (0.022, 0.045), (0.002, 0.06)], 14, p["gold"])
    add_cyl(bm, (0, 0, -0.38), 0.012, 0.019, 0.06, 12, p["bronze"])
    return ("diag_weapon", (0, 42, 0))


def b_clava_iron(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Tapered oak war-club banded with forged iron rings and spikes
    add_lathe(
        bm, (0, 0, 0),
        [(0.020, -0.36), (0.024, -0.14), (0.042, 0.06), (0.062, 0.24), (0.056, 0.34), (0.024, 0.38), (0.002, 0.39)],
        16, p["oak_dark"],
    )
    add_cyl(bm, (0, 0, -0.24), 0.026, 0.025, 0.18, 12, p["leather"])
    for z, r in [(0.16, 0.054), (0.28, 0.064)]:
        add_torus(bm, (0, 0, z), r, 0.010, 16, 6, p["iron"])
        for k in range(6):
            a = (k / 6.0) * math.tau
            add_cyl(bm, (math.cos(a) * (r + 0.018), math.sin(a) * (r + 0.018), z), 0.012, 0.002, 0.034, 8, p["steel"], rot=(0, math.pi * 0.5, a))
    return ("diag_weapon", (0, 40, 0))


def b_falx_dacica(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Two-handed Dacian sickle poleblade: sturdy banded oak haft + broad inward-hooking steel war-blade!
    add_cyl(bm, (0, 0, -0.22), 0.028, 0.032, 0.48, 12, p["oak"])
    add_cyl(bm, (0, 0, -0.24), 0.034, 0.034, 0.22, 12, p["leather"])
    add_cyl(bm, (0, 0, 0.04), 0.038, 0.036, 0.08, 12, p["bronze"])
    # Bold sweeping inward-curved Dacian sickle blade
    add_diamond_blade(
        bm, 0.06, 0.56,
        width_fn=lambda u: (0.095 + 0.025 * math.sin(u * math.pi)) * (1.0 - u * 0.45),
        thick_fn=lambda u: 0.026 * (1.0 - u * 0.40),
        curve_x_fn=lambda u: -((u ** 1.7) * 0.26),
        mat_idx=p["steel"],
        segs=16,
    )
    return ("diag_weapon", (0, 32, 0))


def b_lancea(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    add_cyl(bm, (0, 0, -0.08), 0.018, 0.019, 0.88, 12, p["ash"])
    add_diamond_blade(
        bm, 0.34, 0.32,
        width_fn=lambda u: 0.068 * math.sin(min(1.0, u * 1.05) * math.pi * 0.88) + 0.008 * (1.0 - u),
        thick_fn=lambda u: 0.020 * (1.0 - u * 0.5),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
    )
    # Fluttering crimson-and-gold cavalry swallowtail pennon
    add_box(bm, (0.095, 0, 0.24), (0.18, 0.010, 0.085), p["madder_bright"], bevel=0.003)
    add_box(bm, (0.095, 0, 0.24), (0.17, 0.014, 0.018), p["gold"], bevel=0.002)
    return ("diag_weapon", (0, 42, 0))


def b_contus(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Heavy ringed cataphract two-handed shock lance
    add_cyl(bm, (0, 0, -0.10), 0.022, 0.024, 0.96, 12, p["oak_dark"])
    for z in (-0.30, 0.0, 0.28):
        add_torus(bm, (0, 0, z), 0.025, 0.007, 12, 6, p["bronze"])
    add_diamond_blade(
        bm, 0.36, 0.36,
        width_fn=lambda u: 0.060 * (1.0 - u * 0.88),
        thick_fn=lambda u: 0.026 * (1.0 - u * 0.5),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["steel"],
    )
    return ("diag_weapon", (0, 42, 0))


def b_scorpio_bolt(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Heavy artillery torsion quarrel with squared wooden fins & thick pyramidal iron armor-piercer
    add_cyl(bm, (0, 0, -0.06), 0.022, 0.025, 0.62, 10, p["oak"])
    add_box(bm, (0, 0, 0.27), (0.058, 0.058, 0.16), p["iron"], bevel=0.005, taper_top=(0.08, 0.08))
    add_cyl(bm, (0, 0, 0.20), 0.028, 0.032, 0.06, 10, p["bronze"])
    add_box(bm, (0, 0, -0.26), (0.125, 0.012, 0.16), p["ash"], bevel=0.003)
    add_box(bm, (0, 0, -0.26), (0.012, 0.125, 0.16), p["ash"], bevel=0.003)
    return ("diag_weapon", (0, 42, 0))


def b_caltrop_tribulus(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Pair of 4-spiked tetrahedral forged iron anti-cavalry caltrops
    dirs = [
        Vector((0, 0, 1)),
        Vector((0.943, 0, -0.333)),
        Vector((-0.471, 0.816, -0.333)),
        Vector((-0.471, -0.816, -0.333)),
    ]
    for cx, cy, cz, sc in [(-0.07, -0.03, 0.0, 1.0), (0.11, 0.05, -0.02, 0.84)]:
        add_ellipsoid(bm, (cx, cy, cz), (0.036 * sc, 0.036 * sc, 0.036 * sc), p["iron_dark"])
        for d in dirs:
            tip = Vector((cx, cy, cz)) + d * (0.14 * sc)
            add_tube(bm, [(cx, cy, cz), (tip.x, tip.y, tip.z)], lambda u, s=sc: (0.020 * (1.0 - u * 0.86) + 0.002) * s, 8, p["steel"])
    return ("tabletop", (0, 0, 0))


def b_bronze_spear_archaic(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iron Age hill-clan leaf-cast bronze spear bound with rawhide lashing
    add_cyl(bm, (0, 0, -0.14), 0.020, 0.022, 0.84, 10, p["oak"])
    for z in (0.24, 0.27, 0.30):
        add_torus(bm, (0, 0, z), 0.025, 0.008, 12, 6, p["leather"])
    add_diamond_blade(
        bm, 0.31, 0.32,
        width_fn=lambda u: 0.105 * math.sin(min(1.0, u * 1.08) * math.pi * 0.85) + 0.010 * (1.0 - u),
        thick_fn=lambda u: 0.026 * (1.0 - u * 0.55),
        curve_x_fn=lambda u: 0.0,
        mat_idx=p["bronze"],
        segs=14,
    )
    return ("diag_weapon", (0, 42, 0))


# ============================================================================
# 2. SHIELDS, NETS & STANDARDS (14 items)
# ============================================================================

def b_scutum_imperial(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Curved rectangular madder-red tower shield + brass rim + gilded thunderbolts + iron umbo
    add_curved_shell(bm, (0, 0, 0), 0.34, 1.38, 0.68, 0.024, 12, p["madder"])
    # Top & bottom brass edge binding
    for z in (-0.34, 0.34):
        add_curved_shell(bm, (0, -0.004, z), 0.345, 1.41, 0.028, 0.032, 12, p["bronze"])
    # Side rims
    for s in (-1.0, 1.0):
        a = s * 0.70
        add_box(bm, (math.sin(a) * 0.345, -math.cos(a) * 0.345 + 0.34, 0), (0.026, 0.032, 0.69), p["bronze"], rot=(0, 0, a), bevel=0.005)
    # Winged thunderbolts blazon tucked cleanly inside curved face
    for d in (-1.0, 1.0):
        add_box(bm, (0, -0.008, 0), (0.026, 0.016, 0.38), p["gold"], rot=(0, d * 0.50, 0), bevel=0.004)
    # Central boss plate + domed iron umbo
    add_box(bm, (0, -0.016, 0), (0.145, 0.018, 0.165), p["bronze"], bevel=0.006)
    add_lathe(bm, (0, -0.024, 0), [(0.068, 0), (0.056, 0.032), (0.028, 0.052), (0.002, 0.058)], 18, p["steel"], rot=(math.pi * 0.5, 0, 0))
    return ("shield_3q", (0, 0, 0))


def b_scutum_praetorian(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Curved oval Tyrian-crimson Praetorian shield with gilt laurel & boss
    add_curved_shell(bm, (0, 0, 0), 0.36, 1.28, 0.72, 0.026, 16, p["tyrian"], oval=True)
    # Gilt boss & wing accents
    add_lathe(bm, (0, -0.024, 0), [(0.082, 0), (0.065, 0.038), (0.032, 0.060), (0.002, 0.068)], 18, p["gold"], rot=(math.pi * 0.5, 0, 0))
    add_torus(bm, (0, -0.018, 0), 0.145, 0.014, 24, 8, p["gold"], rot=(math.pi * 0.5, 0, 0))
    for sz in (-0.21, 0.21):
        add_box(bm, (0, -0.018, sz), (0.15, 0.014, 0.028), p["gold"], bevel=0.005)
    return ("shield_3q", (0, 0, 0))


def b_parma_gladiator(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Circular woad-blue bronze-rimmed gladiator buckler
    add_lathe(
        bm, (0, 0, 0),
        [(0.002, 0.032), (0.12, 0.026), (0.24, 0.010), (0.27, 0.0), (0.27, -0.022), (0.002, -0.008)],
        28, p["woad"], rot=(math.pi * 0.5, 0, 0),
    )
    add_torus(bm, (0, -0.004, 0), 0.268, 0.018, 28, 10, p["bronze"], rot=(math.pi * 0.5, 0, 0))
    add_lathe(bm, (0, -0.030, 0), [(0.075, 0), (0.056, 0.038), (0.024, 0.056), (0.002, 0.062)], 18, p["bronze"], rot=(math.pi * 0.5, 0, 0))
    return ("shield_3q", (0, 0, 0))


def b_retiarius_net(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Coiled braided hemp casting net draped with lead perimeter weights
    add_torus(bm, (0, 0, 0), 0.22, 0.018, 24, 8, p["hemp"], rot=(math.pi * 0.5, 0, 0))
    for i in range(-3, 4):
        x = i * 0.062
        span = math.sqrt(max(0.01, 0.22 ** 2 - x * x))
        add_tube(bm, [(x, -0.01, -span), (x, -0.028, 0.0), (x, -0.01, span)], 0.008, 6, p["hemp"])
        add_tube(bm, [(-span, -0.01, x), (0.0, -0.028, x), (span, -0.01, x)], 0.008, 6, p["hemp"])
    # 10 cast lead perimeter weights
    for k in range(10):
        a = (k / 10.0) * math.tau
        add_ellipsoid(bm, (math.cos(a) * 0.23, 0.0, math.sin(a) * 0.23), (0.022, 0.022, 0.022), p["lead"])
    return ("front_3q", (0, 0, 0))


def b_scutum_republican(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Tall Republican oval linen-faced shield with central vertical oak spina rib
    add_curved_shell(bm, (0, 0, 0), 0.38, 1.24, 0.74, 0.024, 16, p["linen"], oval=True)
    # Ochre painted vertical border stripes
    for sx in (-0.11, 0.11):
        add_box(bm, (sx, -0.002, 0), (0.036, 0.016, 0.52), p["saffron"], bevel=0.003)
    # Vertical wooden spina spine & iron barleycorn boss
    add_box(bm, (0, -0.022, 0), (0.044, 0.034, 0.64), p["oak"], bevel=0.010)
    add_ellipsoid(bm, (0, -0.042, 0), (0.056, 0.038, 0.095), p["iron"])
    return ("shield_3q", (0, 0, 0))


def b_clipeus_archaic(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Deeply dished hammered bronze archaic hoplite clipeus shield
    add_lathe(
        bm, (0, 0, 0),
        [(0.002, 0.068), (0.14, 0.056), (0.26, 0.020), (0.31, 0.0), (0.31, -0.022), (0.002, 0.042)],
        28, p["bronze"], rot=(math.pi * 0.5, 0, 0),
    )
    add_torus(bm, (0, -0.006, 0), 0.295, 0.020, 28, 10, p["gold"], rot=(math.pi * 0.5, 0, 0))
    # Starburst central gorgon emblem
    for k in range(8):
        a = (k / 8.0) * math.tau
        add_box(bm, (math.cos(a) * 0.09, -0.064, math.sin(a) * 0.09), (0.095, 0.012, 0.024), p["madder"], rot=(0, a, 0), bevel=0.003)
    add_ellipsoid(bm, (0, -0.072, 0), (0.062, 0.028, 0.062), p["gold"])
    return ("shield_3q", (0, 0, 0))


def b_parmula_thraex(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Compact square curved Thraex gladiator shield
    add_curved_shell(bm, (0, 0, 0), 0.30, 1.25, 0.38, 0.022, 10, p["saffron"])
    for z in (-0.19, 0.19):
        add_curved_shell(bm, (0, -0.004, z), 0.305, 1.28, 0.026, 0.030, 10, p["bronze"])
    add_box(bm, (0, -0.02, 0), (0.11, 0.022, 0.11), p["bronze"], rot=(0, math.pi * 0.25, 0), bevel=0.006)
    add_ellipsoid(bm, (0, -0.036, 0), (0.042, 0.028, 0.042), p["gold"])
    return ("shield_3q", (0, 0, 0))


def b_cetra_auxiliary(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Compact embossed leather auxiliary skirmisher target shield
    add_lathe(
        bm, (0, 0, 0),
        [(0.002, 0.038), (0.14, 0.024), (0.22, 0.0), (0.22, -0.020), (0.002, 0.012)],
        24, p["leather"], rot=(math.pi * 0.5, 0, 0),
    )
    add_torus(bm, (0, -0.004, 0), 0.22, 0.016, 24, 8, p["leather_dark"], rot=(math.pi * 0.5, 0, 0))
    for k in range(6):
        a = (k / 6.0) * math.tau
        add_ellipsoid(bm, (math.cos(a) * 0.145, -0.026, math.sin(a) * 0.145), (0.018, 0.012, 0.018), p["bronze"])
    add_lathe(bm, (0, -0.036, 0), [(0.056, 0), (0.038, 0.034), (0.002, 0.048)], 16, p["iron"], rot=(math.pi * 0.5, 0, 0))
    return ("shield_3q", (0, 0, 0))


def b_scutum_late_round(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Large 4th-century circular Late Roman infantry shield with scarlet & gold sun-wheel/Chi-Rho
    add_lathe(
        bm, (0, 0, 0),
        [(0.002, 0.024), (0.20, 0.016), (0.32, 0.0), (0.32, -0.022), (0.002, -0.004)],
        30, p["madder_bright"], rot=(math.pi * 0.5, 0, 0),
    )
    add_torus(bm, (0, -0.006, 0), 0.318, 0.018, 30, 8, p["leather"], rot=(math.pi * 0.5, 0, 0))
    add_torus(bm, (0, -0.022, 0), 0.21, 0.012, 24, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
    # Crossed gold emblem bars
    for ang in (0.0, 0.65, -0.65):
        add_box(bm, (0, -0.024, 0), (0.026, 0.010, 0.38), p["gold"], rot=(0, ang, 0), bevel=0.003)
    add_lathe(bm, (0, -0.028, 0), [(0.072, 0), (0.052, 0.036), (0.002, 0.054)], 18, p["steel"], rot=(math.pi * 0.5, 0, 0))
    return ("shield_3q", (0, 0, 0))


def b_buckler_boiled_hide(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iron Age stitched boiled rawhide shield with wooden cross-brace
    add_lathe(
        bm, (0, 0, 0),
        [(0.002, 0.034), (0.16, 0.020), (0.24, 0.0), (0.24, -0.022), (0.002, 0.008)],
        18, p["wool_brown"], rot=(math.pi * 0.5, 0, 0), smooth=False,
    )
    add_torus(bm, (0, -0.006, 0), 0.24, 0.018, 18, 6, p["hemp"], rot=(math.pi * 0.5, 0, 0))
    add_box(bm, (0, -0.026, 0), (0.34, 0.018, 0.032), p["oak"], bevel=0.006)
    add_ellipsoid(bm, (0, -0.036, 0), (0.056, 0.030, 0.056), p["oak_dark"])
    return ("shield_3q", (0, 0, 0))


def b_medieval_kite_shield(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Medieval Roman Commune crimson-and-gold teardrop kite shield
    add_box(bm, (0, 0, 0.14), (0.42, 0.028, 0.28), p["madder"], bevel=0.012, taper_top=(0.94, 1.0))
    add_box(bm, (0, 0, -0.17), (0.42, 0.028, 0.36), p["madder"], bevel=0.010, taper_bot=(0.14, 0.8))
    # Gold Roman Commune diagonal bend & central cross
    add_box(bm, (0, -0.016, 0.06), (0.36, 0.012, 0.056), p["gold"], bevel=0.004)
    add_box(bm, (0, -0.016, 0.0), (0.056, 0.012, 0.54), p["gold"], bevel=0.004)
    return ("shield_3q", (0, 0, 0))


def b_aquila_standard(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Gilded Roman Legionary Aquila Eagle atop silver-disc shaft
    add_cyl(bm, (0, 0, -0.22), 0.018, 0.020, 0.62, 12, p["oak_dark"])
    for z in (-0.18, -0.06, 0.05):
        add_cyl(bm, (0, 0, z), 0.044, 0.044, 0.022, 16, p["silver"])
    # Pedestal & thunderbolt perch
    add_box(bm, (0, 0, 0.115), (0.14, 0.042, 0.032), p["gold"], bevel=0.007)
    # Sculpted eagle torso & head
    add_ellipsoid(bm, (0, 0, 0.22), (0.052, 0.058, 0.095), p["gold"])
    add_ellipsoid(bm, (0, -0.02, 0.33), (0.036, 0.042, 0.038), p["gold"])
    add_box(bm, (0, -0.064, 0.322), (0.018, 0.044, 0.022), p["bronze"], rot=(0.35, 0, 0), bevel=0.004)
    # Raised golden wings
    for s in (-1.0, 1.0):
        add_box(bm, (s * 0.125, 0.015, 0.275), (0.17, 0.022, 0.16), p["gold"], rot=(0.15, s * -0.45, s * 0.18), bevel=0.007, taper_top=(1.15, 0.7))
        add_box(bm, (s * 0.185, 0.025, 0.355), (0.12, 0.018, 0.10), p["gold"], rot=(0.15, s * -0.72, s * 0.22), bevel=0.005, taper_top=(0.6, 0.6))
    return ("upright_tall", (0, 0, 0))


def b_vexillum_banner(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Fringed crimson legionary vexillum flag hung from gilt crossbar
    add_cyl(bm, (0, 0, -0.06), 0.016, 0.018, 0.82, 12, p["ash"])
    add_diamond_blade(bm, 0.35, 0.16, lambda u: 0.052 * (1.0 - u), lambda u: 0.018 * (1.0 - u * 0.5), lambda u: 0.0, p["gold"])
    # Crossbar with finial bulbs
    add_cyl(bm, (0, 0, 0.26), 0.014, 0.014, 0.42, 10, p["gold"], rot=(0, math.pi * 0.5, 0))
    for sx in (-0.22, 0.22):
        add_ellipsoid(bm, (sx, 0, 0.26), (0.026, 0.026, 0.026), p["gold"])
    # Crimson cloth banner + gold fringe & border
    add_box(bm, (0, -0.012, 0.07), (0.36, 0.016, 0.34), p["madder"], bevel=0.005)
    add_box(bm, (0, -0.018, -0.112), (0.36, 0.018, 0.036), p["gold"], bevel=0.004)
    add_torus(bm, (0, -0.022, 0.09), 0.085, 0.012, 20, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
    return ("upright_tall", (0, 0, 0))


def b_cornu_horn(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Large coiled circular bronze Roman legionary signal horn with wooden cross-brace
    pts = []
    for k in range(24):
        u = k / 23.0
        a = -0.35 + u * 5.25
        r = 0.23
        pts.append((math.cos(a) * r, 0.0, math.sin(a) * r))
    add_tube(bm, pts, lambda u: 0.012 + (u ** 1.8) * 0.054, 12, p["bronze"])
    # Flared bell rim
    end = pts[-1]
    add_torus(bm, end, 0.068, 0.012, 18, 8, p["gold"], rot=(0, 0.65, 0))
    # Wooden carrying cross-brace
    add_cyl(bm, (0.0, 0.02, 0.0), 0.016, 0.016, 0.48, 10, p["oak"], rot=(0, 0.45, 0))
    return ("front_3q", (0, 0, 0))


# ============================================================================
# 3. ARMOR & HELMETS (26 items)
# ============================================================================

def b_galea_montefortino(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    _helmet_dome(bm, p, p["bronze"], p["gold"], p["bronze"], neck_guard=False, brow_band=False, dome_tall=0.23)
    # Iconic Montefortino rounded top plume knob
    add_lathe(bm, (0, 0, 0.22), [(0.020, 0), (0.036, 0.035), (0.028, 0.068), (0.002, 0.078)], 14, p["gold"])
    # Small turned rear brim lip
    add_curved_shell(bm, (0, 0.02, -0.02), 0.165, math.radians(120), 0.04, 0.014, 10, p["bronze"], rot=(-0.45, 0, math.pi))
    return ("front_3q", (0, 0, 0))


def b_galea_imperialis(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    _helmet_dome(bm, p, p["iron"], p["bronze"], p["iron"], neck_guard=True, brow_band=True, dome_tall=0.21)
    # Embossed Gallic brow eyebrows
    for s in (-1.0, 1.0):
        add_box(bm, (s * 0.055, -0.155, 0.065), (0.072, 0.018, 0.016), p["bronze"], rot=(0, s * -0.18, s * 0.22), bevel=0.004)
    return ("front_3q", (0, 0, 0))


def b_galea_centurionis(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    _helmet_dome(bm, p, p["bronze"], p["gold"], p["bronze"], neck_guard=True, brow_band=True, dome_tall=0.21)
    # Iconic transverse madder-crimson horsehair crista (left-to-right across crown!)
    add_box(bm, (0, 0, 0.24), (0.046, 0.032, 0.068), p["gold"], bevel=0.006)
    pts = [(-0.24, 0, 0.21), (-0.15, 0, 0.30), (0.0, 0, 0.34), (0.15, 0, 0.30), (0.24, 0, 0.21)]
    add_tube(bm, pts, lambda u: 0.032 + 0.026 * math.sin(u * math.pi), 12, p["madder_bright"])
    add_tube(bm, [(-0.21, 0, 0.19), (0, 0, 0.29), (0.21, 0, 0.19)], 0.020, 10, p["gold"])
    return ("front_3q", (0, 0, 0))


def b_cassis_murmillo(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Broad-brimmed Colosseum Murmillo helm + perforated face visor + tall angular crest
    _helmet_dome(bm, p, p["iron"], p["bronze"], p["iron"], neck_guard=False, brow_band=False, dome_tall=0.21)
    # Broad flared 360-degree brim
    add_lathe(bm, (0, 0, -0.02), [(0.15, 0.02), (0.24, -0.035), (0.23, -0.052), (0.145, 0.0)], 24, p["iron"], scale_xy=(0.95, 1.12))
    # Perforated visor grille front (-Y)
    add_curved_shell(bm, (0, -0.015, -0.075), 0.158, math.radians(125), 0.145, 0.018, 12, p["steel"])
    for x in (-0.065, -0.032, 0.0, 0.032, 0.065):
        add_box(bm, (x, -0.172, -0.065), (0.010, 0.010, 0.11), p["iron_dark"], bevel=0.002)
    # Tall angular front-to-back fin crest
    add_box(bm, (0, 0.01, 0.265), (0.034, 0.28, 0.125), p["bronze"], bevel=0.008, taper_top=(0.55, 0.78))
    return ("front_3q", (0, 0, 0))


def b_cassis_thraex(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    _helmet_dome(bm, p, p["bronze"], p["gold"], p["bronze"], neck_guard=False, brow_band=False, dome_tall=0.20)
    add_lathe(bm, (0, 0, -0.02), [(0.15, 0.02), (0.23, -0.03), (0.22, -0.048), (0.145, 0.0)], 24, p["bronze"], scale_xy=(0.95, 1.10))
    add_curved_shell(bm, (0, -0.015, -0.07), 0.155, math.radians(120), 0.14, 0.018, 12, p["gold"])
    # Forward-sweeping sculpted griffin head crest!
    add_tube(bm, [(0, 0.08, 0.19), (0, 0.04, 0.30), (0, -0.07, 0.34), (0, -0.14, 0.29)], lambda u: 0.036 - u * 0.012, 10, p["gold"])
    add_box(bm, (0, -0.175, 0.275), (0.022, 0.056, 0.028), p["bronze"], rot=(0.35, 0, 0), bevel=0.004)
    return ("front_3q", (0, 0, 0))


def b_galea_coolus(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    _helmet_dome(bm, p, p["copper"], p["bronze"], p["copper"], neck_guard=True, brow_band=True, dome_tall=0.20)
    add_cyl(bm, (0, 0, 0.215), 0.018, 0.024, 0.042, 12, p["bronze"])
    return ("front_3q", (0, 0, 0))


def b_cassis_secutor(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Smooth egg-shaped anti-net Secutor helmet with two tiny circular eye holes
    add_ellipsoid(bm, (0, 0, 0.04), (0.165, 0.185, 0.22), p["steel"], subdivs=3)
    # Smooth low anti-snag dorsal fin
    add_box(bm, (0, 0.02, 0.235), (0.026, 0.28, 0.075), p["steel"], bevel=0.010, taper_top=(0.45, 0.72))
    # Two small recessed round eye holes
    for sx in (-0.052, 0.052):
        add_cyl(bm, (sx, -0.176, 0.045), 0.020, 0.020, 0.016, 14, p["ink_dark"], rot=(math.pi * 0.5, 0, 0))
        add_torus(bm, (sx, -0.176, 0.045), 0.024, 0.006, 14, 6, p["bronze"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_cassis_provocator(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    _helmet_dome(bm, p, p["iron"], p["silver"], p["iron"], neck_guard=True, brow_band=True, dome_tall=0.21)
    add_curved_shell(bm, (0, -0.015, -0.065), 0.158, math.radians(125), 0.135, 0.018, 12, p["steel"])
    # Side feather plumes!
    for s in (-1.0, 1.0):
        add_tube(bm, [(s * 0.15, 0, 0.08), (s * 0.21, 0.02, 0.22), (s * 0.24, 0.05, 0.34)], lambda u: 0.022 * (1.0 - u * 0.35), 8, p["madder_bright"])
    return ("front_3q", (0, 0, 0))


def b_spangenhelm_late(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # 4th-century Intercisa silvered iron ridge helmet with bold central ridge & nasal guard
    _helmet_dome(bm, p, p["silver"], p["gold"], p["silver"], neck_guard=True, brow_band=True, dome_tall=0.22)
    add_box(bm, (0, 0, 0.195), (0.042, 0.34, 0.085), p["gold"], bevel=0.010, taper_top=(0.55, 0.85))
    # Nasal guard bar
    add_box(bm, (0, -0.168, -0.03), (0.030, 0.018, 0.11), p["gold"], bevel=0.005)
    return ("front_3q", (0, 0, 0))


def b_medieval_barbuta(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # 14th-century Italian steel barbuta helmet with iconic T-shaped face opening
    add_lathe(
        bm, (0, 0, 0),
        [(0.155, -0.14), (0.158, 0.02), (0.148, 0.12), (0.115, 0.19), (0.055, 0.24), (0.002, 0.26)],
        24, p["steel"], scale_xy=(0.94, 1.04),
    )
    # Dark recessed T-opening on front face (-Y)
    add_box(bm, (0, -0.158, 0.035), (0.14, 0.016, 0.034), p["ink_dark"], bevel=0.004)
    add_box(bm, (0, -0.158, -0.05), (0.036, 0.016, 0.175), p["ink_dark"], bevel=0.004)
    add_torus(bm, (0, 0, -0.14), 0.156, 0.012, 24, 8, p["bronze"])
    return ("front_3q", (0, 0, 0))


def b_subarmalis(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Quilted linen-and-leather gambeson with laced shoulder straps & lower pteryges
    add_box(bm, (0, 0, 0.04), (0.34, 0.20, 0.36), p["linen"], bevel=0.036, taper_bot=(0.90, 0.90))
    for z in (-0.08, -0.01, 0.06, 0.13):
        add_box(bm, (0, -0.102, z), (0.30, 0.014, 0.016), p["hemp"], bevel=0.004)
    for sx in (-0.11, 0.11):
        add_box(bm, (sx, 0, 0.22), (0.072, 0.21, 0.048), p["leather"], bevel=0.010)
    # Lower linen pteryges tabs
    for i in range(-3, 4):
        add_box(bm, (i * 0.046, -0.082, -0.175), (0.036, 0.022, 0.11), p["linen"], bevel=0.005)
    add_box(bm, (0, 0, -0.11), (0.34, 0.21, 0.042), p["leather"], bevel=0.008)
    return ("front_3q", (0, 0, 0))


def b_lorica_hamata(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Riveted iron ring-mail hauberk with doubled leather-trimmed shoulder capes & bronze clasps
    add_box(bm, (0, 0, -0.02), (0.36, 0.21, 0.48), p["iron"], bevel=0.040, taper_bot=(1.04, 0.95))
    # Mail ring horizontal stipple bands
    for z in (-0.20, -0.13, -0.06, 0.01, 0.08, 0.15):
        add_box(bm, (0, -0.104, z), (0.33, 0.016, 0.022), p["iron_dark"], bevel=0.005)
    # Doubled shoulder yoke flaps + leather trim + bronze S-hook clasp
    for sx in (-0.125, 0.125):
        add_box(bm, (sx, -0.01, 0.20), (0.125, 0.24, 0.12), p["steel"], bevel=0.018)
        add_box(bm, (sx, -0.12, 0.145), (0.125, 0.024, 0.022), p["leather"], bevel=0.004)
    add_box(bm, (0, -0.122, 0.16), (0.095, 0.020, 0.026), p["gold"], bevel=0.005)
    # Waist belt
    add_box(bm, (0, 0, -0.08), (0.37, 0.23, 0.045), p["leather_dark"], bevel=0.008)
    return ("front_3q", (0, 0, 0))


def b_lorica_segmentata(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iconic articulated overlapping forged-iron banded torso plates & curved pauldrons
    _armor_cuirass_base(bm, p, p["steel"], p["madder"], p["madder"])
    # 5 overlapping horizontal banded iron waist/chest hoops
    for i in range(5):
        z = -0.15 + i * 0.072
        r_s = 1.0 + i * 0.025
        add_box(bm, (0, 0, z), (0.36 * r_s, 0.22 * r_s, 0.062), p["steel"], bevel=0.012)
        # Central bronze tie-buckle
        add_box(bm, (0, -0.115 * r_s, z), (0.042, 0.016, 0.022), p["gold"], bevel=0.004)
    # Laminated arched shoulder pauldrons
    for sx in (-1.0, 1.0):
        for k in range(3):
            add_box(
                bm,
                (sx * (0.16 + k * 0.032), 0, 0.21 - k * 0.036),
                (0.115, 0.225, 0.046),
                p["steel"],
                rot=(0, sx * (0.28 + k * 0.22), 0),
                bevel=0.009,
            )
        add_box(bm, (sx * 0.115, -0.11, 0.19), (0.026, 0.022, 0.068), p["gold"], bevel=0.004)
    return ("front_3q", (0, 0, 0))


def b_lorica_squamata(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Burnished bronze overlapping scale-armor corselet
    add_box(bm, (0, 0, 0.0), (0.35, 0.20, 0.44), p["bronze_dark"], bevel=0.038)
    # Rows of crisp gleaming golden-bronze armor scales across front
    for row in range(6):
        z = -0.16 + row * 0.064
        cols = 6 if row % 2 == 0 else 5
        for col in range(cols):
            x = (col - (cols - 1) * 0.5) * 0.056
            add_box(bm, (x, -0.105, z), (0.046, 0.022, 0.056), p["gold"] if row % 2 == 0 else p["bronze"], bevel=0.008, taper_bot=(0.55, 0.8))
    # Madder-crimson shoulder & hem edging
    for sx in (-0.16, 0.16):
        add_box(bm, (sx, 0, 0.19), (0.11, 0.22, 0.085), p["bronze"], rot=(0, sx * 1.4, 0), bevel=0.014)
    add_box(bm, (0, 0, -0.22), (0.36, 0.21, 0.034), p["madder"], bevel=0.006)
    return ("front_3q", (0, 0, 0))


def b_lorica_musculata(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Heroic sculpted gilt-bronze anatomical muscle cuirass with crimson general's sash!
    add_box(bm, (0, 0, 0.03), (0.36, 0.20, 0.42), p["gold"], bevel=0.052, taper_bot=(0.82, 0.84))
    # Neck collar rim & sculpted broad anatomical pectorals flush against torso
    add_torus(bm, (0, 0, 0.235), 0.095, 0.018, 22, 8, p["bronze"])
    for sx in (-0.078, 0.078):
        add_ellipsoid(bm, (sx, -0.088, 0.125), (0.082, 0.032, 0.058), p["gold"], subdivs=3)
    # Subtle sculpted central sternum & abdominal contour
    add_box(bm, (0, -0.098, 0.04), (0.016, 0.016, 0.14), p["bronze"], bevel=0.004)
    for z in (0.045, -0.005):
        for sx in (-0.042, 0.042):
            add_ellipsoid(bm, (sx, -0.088, z), (0.040, 0.022, 0.026), p["gold"])
    # Crimson general's cinctorium sash tied cleanly around waist
    add_box(bm, (0, -0.01, -0.055), (0.355, 0.215, 0.052), p["madder_bright"], bevel=0.014)
    add_ellipsoid(bm, (0, -0.118, -0.055), (0.046, 0.026, 0.036), p["madder"])
    # Curved embossed gilt shoulder straps & flared pauldron guards
    for sx in (-1.0, 1.0):
        add_box(bm, (sx * 0.135, 0, 0.22), (0.095, 0.22, 0.052), p["gold"], rot=(0, sx * 0.25, 0), bevel=0.014)
        add_curved_shell(bm, (sx * 0.195, 0, 0.14), 0.095, math.radians(150), 0.11, 0.018, 10, p["gold"], rot=(0, sx * 0.65, sx * -math.pi * 0.5))
    # Lower hem trim & double-row Tyrian crimson leather pteryges
    add_box(bm, (0, 0, -0.175), (0.31, 0.185, 0.028), p["bronze"], bevel=0.008)
    for i in range(-3, 4):
        add_box(bm, (i * 0.044, -0.072, -0.235), (0.036, 0.020, 0.105), p["tyrian"], bevel=0.005)
        add_box(bm, (i * 0.044, -0.075, -0.280), (0.034, 0.022, 0.018), p["gold"], bevel=0.003)
    return ("front_3q", (0, 0, 0))


def b_pectorale_bronze(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Republican embossed square bronze heart-protector strapped with crossed ox-hide harness
    add_box(bm, (0, -0.04, 0.02), (0.24, 0.036, 0.24), p["bronze"], bevel=0.014)
    add_torus(bm, (0, -0.060, 0.02), 0.072, 0.014, 20, 8, p["gold"], rot=(math.pi * 0.5, 0, 0))
    add_ellipsoid(bm, (0, -0.065, 0.02), (0.034, 0.022, 0.034), p["gold"])
    # Crossed leather harness straps
    for d in (-1.0, 1.0):
        add_box(bm, (0, 0.0, 0.02), (0.044, 0.16, 0.44), p["leather"], rot=(0, d * 0.42, 0), bevel=0.008)
    return ("front_3q", (0, 0, 0))


def b_manica_armguard(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Articulated overlapping forged-iron arm-guard sleeve
    for i in range(7):
        z = -0.22 + i * 0.072
        r = 0.072 + i * 0.008
        add_curved_shell(bm, (0, 0, z), r, math.radians(240), 0.064, 0.018, 12, p["steel"] if i % 2 == 0 else p["iron"])
    add_box(bm, (0, 0.07, 0.0), (0.042, 0.018, 0.48), p["leather"], bevel=0.004)
    return ("diag_weapon", (0, 32, 0))


def b_galerus_shoulder(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iconic Retiarius flared curved bronze shoulder-and-neck guard shield
    add_curved_shell(bm, (0, 0, 0.02), 0.16, math.radians(175), 0.34, 0.022, 14, p["bronze"], rot=(0, -0.25, 0))
    add_curved_shell(bm, (-0.02, -0.01, 0.19), 0.18, math.radians(165), 0.10, 0.024, 14, p["gold"], rot=(-0.38, -0.25, 0))
    # Arm attachment straps
    for z in (-0.12, -0.02):
        add_torus(bm, (0.02, 0.05, z), 0.11, 0.014, 18, 6, p["leather"])
    return ("front_3q", (0, 0, 0))


def b_balteus_gladiator(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Wide hammered bronze arena belt over pleated crimson linen loin-wrap
    add_cyl(bm, (0, 0, 0.06), 0.21, 0.20, 0.11, 22, p["bronze"], scale_xy=(1.12, 0.78))
    add_torus(bm, (0, 0, 0.115), 0.205, 0.014, 22, 8, p["gold"])
    add_torus(bm, (0, 0, 0.005), 0.215, 0.014, 22, 8, p["gold"])
    add_box(bm, (0, -0.165, 0.06), (0.095, 0.028, 0.085), p["gold"], bevel=0.008)
    # Pleated crimson subligaculum drape
    add_box(bm, (0, -0.05, -0.11), (0.28, 0.14, 0.24), p["madder"], bevel=0.026, taper_bot=(0.62, 0.72))
    return ("front_3q", (0, 0, 0))


def b_cingulum_militare(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Studded leather legionary belt with 5 brass-tipped hanging apron straps
    add_cyl(bm, (0, 0, 0.11), 0.20, 0.20, 0.082, 22, p["leather_dark"], scale_xy=(1.12, 0.78))
    for i in range(-3, 4):
        a = i * 0.32
        add_box(bm, (math.sin(a) * 0.22, -math.cos(a) * 0.16, 0.11), (0.044, 0.016, 0.056), p["gold"], rot=(0, 0, a), bevel=0.005)
    # 5 dangling studded leather apron straps (baltea)
    for i in range(-2, 3):
        x = i * 0.056
        add_box(bm, (x, -0.162, -0.08), (0.032, 0.016, 0.30), p["leather"], bevel=0.004)
        for z in (-0.02, -0.10, -0.18):
            add_ellipsoid(bm, (x, -0.174, z), (0.012, 0.008, 0.012), p["bronze"])
        add_ellipsoid(bm, (x, -0.168, -0.235), (0.018, 0.014, 0.024), p["gold"])
    return ("front_3q", (0, 0, 0))


def b_ocreae_cuisses(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Layered forged iron thigh lames strapped over quilted linen
    add_cyl(bm, (0, 0, 0.14), 0.20, 0.20, 0.075, 22, p["leather"], scale_xy=(1.12, 0.76))
    for sx in (-0.115, 0.115):
        for k in range(4):
            z = 0.04 - k * 0.068
            add_curved_shell(bm, (sx, -0.02, z), 0.092, math.radians(170), 0.058, 0.018, 10, p["steel"] if k % 2 == 0 else p["iron"])
        add_box(bm, (sx, -0.105, -0.06), (0.020, 0.014, 0.26), p["bronze"], bevel=0.003)
    return ("front_3q", (0, 0, 0))


def b_pteryges_imperator(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Double-tier gilded bronze & Tyrian crimson officer pteryges skirt
    add_cyl(bm, (0, 0, 0.14), 0.20, 0.20, 0.075, 22, p["gold"], scale_xy=(1.12, 0.78))
    for tier, (z, l, rad, mat) in enumerate([(-0.02, 0.20, 0.21, p["tyrian"]), (-0.11, 0.22, 0.185, p["madder_bright"])]):
        n = 9
        for i in range(n):
            a = -1.15 + (i / (n - 1)) * 2.30
            add_box(bm, (math.sin(a) * rad * 1.05, -math.cos(a) * rad * 0.78, z), (0.048, 0.020, l), mat, rot=(0, 0, a), bevel=0.006)
            add_box(bm, (math.sin(a) * (rad * 1.08), -math.cos(a) * (rad * 0.80), z - l * 0.44), (0.046, 0.024, 0.022), p["gold"], rot=(0, 0, a), bevel=0.004)
    return ("front_3q", (0, 0, 0))


def b_caligae(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Paired hobnailed open-strapped oiled leather legionary marching sandals
    for sx, dy in [(-0.115, -0.02), (0.115, 0.03)]:
        # Thick hobnailed sole
        add_box(bm, (sx, dy - 0.03, -0.13), (0.128, 0.30, 0.034), p["leather_dark"], bevel=0.008)
        # Sculpted leather heel counter & ankle cuff
        add_box(bm, (sx, dy + 0.065, -0.025), (0.118, 0.10, 0.19), p["leather"], bevel=0.014)
        add_cyl(bm, (sx, dy + 0.04, 0.055), 0.064, 0.068, 0.055, 16, p["leather_dark"])
        # Arched openwork Roman caligae foot straps across instep
        for y in (-0.125, -0.075, -0.025, 0.02):
            add_tube(
                bm,
                [
                    (sx - 0.058, dy + y, -0.115),
                    (sx - 0.048, dy + y, -0.055),
                    (sx, dy + y, -0.038),
                    (sx + 0.048, dy + y, -0.055),
                    (sx + 0.058, dy + y, -0.115),
                ],
                0.011, 8, p["leather"],
            )
        # Central dorsal lace strap + brass ankle buckle
        add_box(bm, (sx, dy - 0.055, -0.035), (0.024, 0.16, 0.016), p["leather_dark"], bevel=0.004)
        add_box(bm, (sx + (0.062 if sx > 0 else -0.062), dy + 0.03, 0.055), (0.018, 0.032, 0.032), p["gold"], bevel=0.004)
    return ("front_3q", (0, 0, 0))


def b_fasciae_perones(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Cross-gartered linen gladiator shin bindings over soft rawhide boots
    for sx, dy in [(-0.11, -0.02), (0.11, 0.03)]:
        add_box(bm, (sx, dy - 0.03, -0.15), (0.12, 0.27, 0.065), p["leather"], bevel=0.018)
        add_cyl(bm, (sx, dy + 0.02, 0.04), 0.062, 0.072, 0.34, 16, p["linen"])
        for z in (-0.07, 0.0, 0.07, 0.14):
            add_torus(bm, (sx, dy + 0.02, z), 0.072, 0.012, 16, 6, p["madder"], rot=(0.24, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_ocreae_ferreae(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Paired forged iron shin greaves over heavy legionary boots
    for sx, dy in [(-0.115, -0.02), (0.115, 0.03)]:
        add_box(bm, (sx, dy - 0.04, -0.16), (0.125, 0.28, 0.075), p["leather_dark"], bevel=0.018)
        add_curved_shell(bm, (sx, dy + 0.01, 0.04), 0.076, math.radians(185), 0.34, 0.018, 12, p["steel"])
        add_ellipsoid(bm, (sx, dy - 0.068, 0.215), (0.056, 0.036, 0.052), p["steel"])
        for z in (-0.05, 0.10):
            add_torus(bm, (sx, dy + 0.02, z), 0.078, 0.010, 14, 6, p["leather"])
    return ("front_3q", (0, 0, 0))


def b_ocreae_aureae(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Embossed gilded bronze champion greaves with sculpted knee bosses
    for sx, dy in [(-0.115, -0.02), (0.115, 0.03)]:
        add_box(bm, (sx, dy - 0.04, -0.16), (0.125, 0.28, 0.075), p["leather_red"], bevel=0.018)
        add_curved_shell(bm, (sx, dy + 0.01, 0.04), 0.078, math.radians(190), 0.35, 0.020, 14, p["gold"])
        add_box(bm, (sx, dy - 0.078, 0.04), (0.018, 0.016, 0.30), p["bronze"], bevel=0.004)
        add_ellipsoid(bm, (sx, dy - 0.072, 0.22), (0.062, 0.042, 0.058), p["gold"])
        add_torus(bm, (sx, dy - 0.088, 0.22), 0.032, 0.008, 14, 6, p["madder_bright"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


# ============================================================================
# EXPORTED BUILDER REGISTRY (66 items)
# ============================================================================

MILITARY_BUILDERS: dict[str, BuilderFn] = {
    # Weapons (26)
    "gladius_pompeii": b_gladius_pompeii,
    "gladius_hispaniensis": b_gladius_hispaniensis,
    "gladius_mainz": b_gladius_mainz,
    "spatha": b_spatha,
    "pugio": b_pugio,
    "hasta": b_hasta,
    "pilum": b_pilum,
    "trident": b_trident,
    "sica": b_sica,
    "dolabra": b_dolabra,
    "arcus": b_arcus,
    "rudis": b_rudis,
    "falcata": b_falcata,
    "verutum": b_verutum,
    "plumbata": b_plumbata,
    "funda": b_funda,
    "sagittae_quiver": b_sagittae_quiver,
    "caestus": b_caestus,
    "vitis_centurionis": b_vitis_centurionis,
    "clava_iron": b_clava_iron,
    "falx_dacica": b_falx_dacica,
    "lancea": b_lancea,
    "contus": b_contus,
    "scorpio_bolt": b_scorpio_bolt,
    "caltrop_tribulus": b_caltrop_tribulus,
    "bronze_spear_archaic": b_bronze_spear_archaic,
    # Shields & Off-Hand (14)
    "scutum_imperial": b_scutum_imperial,
    "scutum_praetorian": b_scutum_praetorian,
    "parma_gladiator": b_parma_gladiator,
    "retiarius_net": b_retiarius_net,
    "scutum_republican": b_scutum_republican,
    "clipeus_archaic": b_clipeus_archaic,
    "parmula_thraex": b_parmula_thraex,
    "cetra_auxiliary": b_cetra_auxiliary,
    "scutum_late_round": b_scutum_late_round,
    "buckler_boiled_hide": b_buckler_boiled_hide,
    "medieval_kite_shield": b_medieval_kite_shield,
    "aquila_standard": b_aquila_standard,
    "vexillum_banner": b_vexillum_banner,
    "cornu_horn": b_cornu_horn,
    # Armor & Helmets (26)
    "galea_montefortino": b_galea_montefortino,
    "galea_imperialis": b_galea_imperialis,
    "galea_centurionis": b_galea_centurionis,
    "cassis_murmillo": b_cassis_murmillo,
    "cassis_thraex": b_cassis_thraex,
    "galea_coolus": b_galea_coolus,
    "cassis_secutor": b_cassis_secutor,
    "cassis_provocator": b_cassis_provocator,
    "spangenhelm_late": b_spangenhelm_late,
    "medieval_barbuta": b_medieval_barbuta,
    "subarmalis": b_subarmalis,
    "lorica_hamata": b_lorica_hamata,
    "lorica_segmentata": b_lorica_segmentata,
    "lorica_squamata": b_lorica_squamata,
    "lorica_musculata": b_lorica_musculata,
    "pectorale_bronze": b_pectorale_bronze,
    "manica_armguard": b_manica_armguard,
    "galerus_shoulder": b_galerus_shoulder,
    "balteus_gladiator": b_balteus_gladiator,
    "cingulum_militare": b_cingulum_militare,
    "ocreae_cuisses": b_ocreae_cuisses,
    "pteryges_imperator": b_pteryges_imperator,
    "caligae": b_caligae,
    "fasciae_perones": b_fasciae_perones,
    "ocreae_ferreae": b_ocreae_ferreae,
    "ocreae_aureae": b_ocreae_aureae,
}
