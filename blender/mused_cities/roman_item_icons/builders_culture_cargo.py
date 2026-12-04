"""Blender 5.0 procedural 3D item builders for Writing (14), Medicine & Bath (16), Culture & Ritual (16),
and Materials, Cargo & Direct GLB City Props (22).

Total: 68 distinct Roman cultural, medical, architectural & city-prop icons.
Strictly zero try/except blocks.
"""

from __future__ import annotations

import math
from typing import Callable

import bmesh

from studio import (
    add_basket,
    add_box,
    add_cyl,
    add_diamond_blade,
    add_ellipsoid,
    add_lathe,
    add_leaf,
    add_torus,
    add_tube,
)

BuilderResult = tuple[str, tuple[float, float, float]]
BuilderFn = Callable[[bmesh.types.BMesh, dict[str, int]], BuilderResult]


# ============================================================================
# 9. WRITING, SCROLLS & CIVIC RECORDS (14 items)
# ============================================================================

def b_tablet(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Hinged double Roman pugillares wax writing tablet open with beeswax beds & bronze stylus!
    add_box(bm, (-0.135, 0.0, 0.0), (0.24, 0.032, 0.34), p["oak"], rot=(0, 0, 0.22), bevel=0.008)
    add_box(bm, (-0.132, -0.016, 0.0), (0.19, 0.012, 0.28), p["impasto"], rot=(0, 0, 0.22), bevel=0.003)
    add_box(bm, (0.135, 0.0, 0.0), (0.24, 0.032, 0.34), p["oak"], rot=(0, 0, -0.22), bevel=0.008)
    add_box(bm, (0.132, -0.016, 0.0), (0.19, 0.012, 0.28), p["impasto"], rot=(0, 0, -0.22), bevel=0.003)
    # Brass hinge rings
    for z in (-0.10, 0.10):
        add_torus(bm, (0, 0.015, z), 0.022, 0.007, 14, 6, p["bronze"])
    # Bronze stylus laid diagonally across right leaf
    add_cyl(bm, (0.09, -0.048, -0.01), 0.010, 0.003, 0.34, 10, p["gold"], rot=(0.05, 0.42, 0))
    add_box(bm, (0.02, -0.048, 0.145), (0.032, 0.010, 0.042), p["gold"], rot=(0.05, 0.42, 0), bevel=0.003)
    return ("front_3q", (0, 0, 0))


def b_papyrus_scroll(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Partially unrolled cream papyrus volumen on twin turned cedar umbilici rods with red index tag
    add_cyl(bm, (-0.16, 0, 0), 0.046, 0.046, 0.40, 18, p["parchment"])
    add_cyl(bm, (-0.16, 0, 0), 0.016, 0.016, 0.48, 12, p["cedar"])
    for sz in (-0.245, 0.245):
        add_ellipsoid(bm, (-0.16, 0, sz), (0.026, 0.026, 0.026), p["gold"])
    add_cyl(bm, (0.16, 0, 0), 0.046, 0.046, 0.40, 18, p["parchment"])
    add_cyl(bm, (0.16, 0, 0), 0.016, 0.016, 0.48, 12, p["cedar"])
    for sz in (-0.245, 0.245):
        add_ellipsoid(bm, (0.16, 0, sz), (0.026, 0.026, 0.026), p["gold"])
    # Open central papyrus sheet with dark ink script lines
    add_box(bm, (0, -0.01, 0), (0.30, 0.012, 0.38), p["parchment"], bevel=0.003)
    for z in (0.11, 0.05, -0.01, -0.07, -0.13):
        add_box(bm, (0, -0.018, z), (0.22, 0.004, 0.012), p["oak_dark"], bevel=0.001)
    # Hanging crimson titulus tag
    add_box(bm, (0.21, -0.02, 0.14), (0.065, 0.008, 0.095), p["madder_bright"], rot=(0, 0, -0.2), bevel=0.002)
    return ("front_3q", (0, 0, 0))


def b_scroll_case_capsa(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Strapped cylindrical leather Roman book-bucket holding 5 rolled papyrus scrolls
    add_cyl(bm, (0, 0, -0.07), 0.155, 0.165, 0.34, 22, p["leather"])
    for z in (-0.20, 0.07):
        add_torus(bm, (0, 0, z), 0.165, 0.014, 22, 6, p["bronze"])
    for ox, oy, h in [(-0.06, -0.03, 0.26), (0.06, -0.04, 0.23), (0.0, 0.05, 0.28), (-0.07, 0.06, 0.22), (0.07, 0.05, 0.24)]:
        add_cyl(bm, (ox, oy, 0.10), 0.036, 0.036, h, 14, p["parchment"])
        add_cyl(bm, (ox, oy, 0.10 + h * 0.5 + 0.012), 0.012, 0.012, 0.032, 10, p["madder_bright"])
    return ("front_3q", (0, 0, 0))


def b_parchment_codex(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Early leather-bound Roman parchment codex with gold corner bosses & twin brass clasps
    add_box(bm, (0, 0, 0), (0.30, 0.105, 0.38), p["leather_red"], bevel=0.012)
    # Recessed cream parchment page block on 3 sides
    add_box(bm, (0.016, 0, 0), (0.285, 0.076, 0.345), p["parchment"], bevel=0.004)
    # Gold central cross & corner studs
    add_box(bm, (-0.01, -0.056, 0), (0.16, 0.010, 0.026), p["gold"], bevel=0.003)
    add_box(bm, (-0.01, -0.056, 0), (0.026, 0.010, 0.22), p["gold"], bevel=0.003)
    for sx in (-0.11, 0.10):
        for sz in (-0.15, 0.15):
            add_ellipsoid(bm, (sx, -0.056, sz), (0.020, 0.012, 0.020), p["gold"])
    for sz in (-0.08, 0.08):
        add_box(bm, (0.155, 0, sz), (0.030, 0.095, 0.032), p["gold"], bevel=0.005)
    return ("front_3q", (0, 0, 0))


def b_inkwell_reed_pen(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Cylindrical bronze atramentarium soot-inkwell + sharpened reed calamus pen
    add_cyl(bm, (-0.06, 0, -0.06), 0.115, 0.112, 0.20, 22, p["bronze"])
    add_torus(bm, (-0.06, 0, 0.04), 0.115, 0.014, 22, 6, p["gold"])
    add_cyl(bm, (-0.06, 0, 0.045), 0.065, 0.065, 0.024, 18, p["ink_dark"])
    # Hinged open lid flipped back
    add_cyl(bm, (-0.06, 0.11, 0.12), 0.058, 0.058, 0.016, 16, p["bronze"], rot=(1.2, 0, 0))
    # Diagonal sharpened reed pen (calamus)
    add_cyl(bm, (0.09, -0.03, 0.09), 0.014, 0.016, 0.44, 10, p["straw"], rot=(0.25, -0.45, 0))
    add_cyl(bm, (-0.01, -0.08, -0.10), 0.004, 0.014, 0.06, 8, p["ink_dark"], rot=(0.25, -0.45, 0))
    return ("front_3q", (0, 0, 0))


def b_wax_seal(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Stamped crimson wax favour medallion with laurel rim & twin hanging silk ribbons
    add_cyl(bm, (0, 0, 0.06), 0.155, 0.145, 0.042, 26, p["wax_red"], rot=(math.pi * 0.5, 0, 0))
    add_torus(bm, (0, -0.018, 0.06), 0.145, 0.024, 26, 8, p["wax_red"], rot=(math.pi * 0.5, 0, 0))
    add_torus(bm, (0, -0.026, 0.06), 0.092, 0.012, 22, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
    add_ellipsoid(bm, (0, -0.028, 0.06), (0.048, 0.018, 0.058), p["gold"])
    # Hanging ribbons
    for sx, ang in [(-0.06, -0.18), (0.06, 0.18)]:
        add_box(bm, (sx, 0.012, -0.15), (0.068, 0.012, 0.24), p["madder"], rot=(0, ang, 0), bevel=0.003)
    return ("front_3q", (0, 0, 0))


def b_gossip_scroll(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Folded street parchment broadsheet tied loosely with hemp twine & wax dab
    add_cyl(bm, (0, 0, 0), 0.072, 0.076, 0.42, 18, p["parchment"], rot=(0, 0.35, 0))
    add_torus(bm, (0, 0, 0), 0.079, 0.012, 18, 6, p["hemp"], rot=(0, 0.35, 0))
    add_ellipsoid(bm, (0.02, -0.082, 0.0), (0.042, 0.020, 0.042), p["wax_red"])
    return ("front_3q", (0, 0, 0))


def b_military_diploma(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Wired twin engraved bronze Roman military discharge tablets granting citizenship!
    add_box(bm, (-0.11, 0.0, 0.0), (0.21, 0.020, 0.32), p["bronze"], rot=(0, 0, 0.16), bevel=0.005)
    add_box(bm, (0.11, 0.0, 0.0), (0.21, 0.020, 0.32), p["bronze"], rot=(0, 0, -0.16), bevel=0.005)
    # Engraved golden inscription lines
    for sx, rz in [(-0.11, 0.16), (0.11, -0.16)]:
        for z in (0.09, 0.04, -0.01, -0.06, -0.11):
            add_box(bm, (sx, -0.014, z), (0.145, 0.006, 0.012), p["gold"], rot=(0, 0, rz), bevel=0.001)
    # Bronze binding wires
    for z in (-0.07, 0.07):
        add_torus(bm, (0, 0.005, z), 0.024, 0.007, 14, 6, p["gold"])
    return ("front_3q", (0, 0, 0))


def b_tally_stick(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iron Age seasoned carved oak tally stick deeply notched with debt & barter marks
    add_box(bm, (0, 0, 0), (0.068, 0.052, 0.56), p["oak"], bevel=0.010)
    for z in (-0.18, -0.12, -0.06, 0.0, 0.06, 0.12, 0.18):
        add_box(bm, (0.032, -0.012, z), (0.026, 0.042, 0.014), p["oak_dark"], bevel=0.002)
    add_torus(bm, (0, 0, -0.24), 0.044, 0.010, 14, 6, p["hemp"])
    return ("diag_weapon", (0, 40, 0))


def b_abacus_roman(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Pocket slotted bronze Roman bead-counting plate (abacus)
    add_box(bm, (0, 0, 0), (0.38, 0.036, 0.26), p["bronze"], bevel=0.008)
    for i in range(-3, 4):
        x = i * 0.046
        # Dark recessed groove slot
        add_box(bm, (x, -0.018, 0.07), (0.014, 0.010, 0.065), p["iron_dark"], bevel=0.002)
        add_box(bm, (x, -0.018, -0.045), (0.014, 0.010, 0.13), p["iron_dark"], bevel=0.002)
        # Sliding gold counting beads
        add_ellipsoid(bm, (x, -0.026, 0.08 - (i % 2) * 0.025), (0.018, 0.014, 0.016), p["gold"])
        for k in range(3):
            add_ellipsoid(bm, (x, -0.026, -0.09 + k * 0.028 + ((i + 3) % 2) * 0.022), (0.018, 0.014, 0.014), p["gold"])
    return ("front_3q", (0, 0, 0))


def b_parchment_charter(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Medieval Papal vellum estate charter rolled with hanging lead bulla seal on crimson silk cord
    add_cyl(bm, (0, 0, 0.09), 0.062, 0.062, 0.44, 20, p["parchment"], rot=(0, math.pi * 0.5, 0.15))
    add_torus(bm, (0, 0, 0.09), 0.068, 0.012, 18, 6, p["madder_bright"], rot=(0, math.pi * 0.5, 0.15))
    add_tube(bm, [(0, -0.02, 0.03), (0.0, -0.03, -0.10)], 0.008, 6, p["madder_bright"])
    # Heavy circular lead Papal bulla seal
    add_cyl(bm, (0, -0.03, -0.14), 0.088, 0.088, 0.030, 22, p["lead"], rot=(math.pi * 0.5, 0, 0))
    add_torus(bm, (0, -0.044, -0.14), 0.066, 0.008, 18, 6, p["pewter"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_illuminated_psalter(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Medieval Roman gold-leaf and vermilion illuminated psalter manuscript leaf
    add_box(bm, (0, 0, 0), (0.32, 0.024, 0.40), p["parchment"], bevel=0.006)
    # Illuminated gold & ultramarine initial block in upper-left
    add_box(bm, (-0.07, -0.014, 0.09), (0.11, 0.008, 0.11), p["gold"], bevel=0.003)
    add_box(bm, (-0.07, -0.018, 0.09), (0.072, 0.008, 0.072), p["woad"], bevel=0.002)
    add_box(bm, (-0.07, -0.021, 0.09), (0.034, 0.008, 0.052), p["madder_bright"], bevel=0.002)
    # Rubricated & black ink manuscript lines
    for z, col in [(0.11, p["madder_bright"]), (0.06, p["ink_dark"]), (0.01, p["ink_dark"]), (-0.05, p["ink_dark"]), (-0.10, p["madder_bright"]), (-0.15, p["ink_dark"])]:
        w = 0.11 if z > 0.03 else 0.24
        x = 0.065 if z > 0.03 else 0.0
        add_box(bm, (x, -0.014, z), (w, 0.005, 0.014), col, bevel=0.001)
    return ("front_3q", (0, 0, 0))


def b_city_map_forma(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Carved Carrara marble fragment of the Severan Forma Urbis Romae street plan!
    add_box(bm, (0, 0, 0), (0.34, 0.048, 0.30), p["marble"], rot=(0, 0.08, 0), bevel=0.012, taper_top=(0.84, 1.0))
    # Engraved crimson-rubbed street avenues & Colosseum oval plan!
    add_box(bm, (-0.04, -0.026, 0.02), (0.24, 0.008, 0.016), p["madder"], rot=(0, 0.32, 0), bevel=0.001)
    add_box(bm, (0.02, -0.026, -0.02), (0.016, 0.008, 0.22), p["madder"], rot=(0, 0.32, 0), bevel=0.001)
    add_torus(bm, (0.07, -0.026, 0.05), 0.052, 0.010, 18, 6, p["madder"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_legal_edict_bronze(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Riveted bronze Senate Lex decree plaque with triangular pediment & 4 corner rivets
    add_box(bm, (0, 0, -0.02), (0.36, 0.032, 0.32), p["bronze_dark"], bevel=0.008)
    add_box(bm, (0, 0, 0.175), (0.38, 0.036, 0.095), p["bronze"], bevel=0.006, taper_top=(0.08, 0.9))
    for sx in (-0.15, 0.15):
        for sz in (-0.15, 0.11):
            add_ellipsoid(bm, (sx, -0.020, sz), (0.016, 0.012, 0.016), p["gold"])
    for z in (0.07, 0.02, -0.03, -0.08, -0.13):
        add_box(bm, (0, -0.020, z), (0.24, 0.006, 0.014), p["gold"], bevel=0.002)
    return ("front_3q", (0, 0, 0))


# ============================================================================
# 10. BATH, MEDICINE, HERBS & ALCHEMY (16 items)
# ============================================================================

def b_bronze_strigil(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Curved Roman bronze bath strigil linked by carrying ring to globular oil aryballos flask!
    add_torus(bm, (0.0, 0, 0.17), 0.068, 0.010, 20, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
    # Curved strigil hanging left
    add_tube(bm, [(-0.06, 0, 0.13), (-0.08, 0, -0.04), (-0.10, -0.02, -0.18), (-0.02, -0.08, -0.25), (0.06, -0.10, -0.21)], lambda u: 0.022 if u > 0.4 else 0.014, 10, p["bronze"])
    # Globular bronze/glass oil flask (aryballos) hanging right
    add_ellipsoid(bm, (0.11, 0, -0.06), (0.088, 0.088, 0.092), p["glass_sea"], subdivs=3)
    add_cyl(bm, (0.11, 0, 0.045), 0.026, 0.040, 0.055, 16, p["bronze"])
    add_tube(bm, [(0.05, 0, 0.14), (0.11, 0, 0.07)], 0.007, 6, p["gold"])
    return ("front_3q", (0, 0, 0))


def b_surgical_scalpel(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Medicus bronze-handled surgical scalpel paired with precision bronze forceps
    add_cyl(bm, (-0.07, 0, -0.04), 0.016, 0.014, 0.30, 12, p["bronze"])
    add_diamond_blade(bm, 0.11, 0.16, lambda u: 0.044 * math.sin(min(1.0, u * 1.1) * math.pi * 0.85), lambda u: 0.010, lambda u: 0.0, p["steel"], center_x=-0.07)
    # Leaf-shaped bronze spatula on opposite end
    add_ellipsoid(bm, (-0.07, 0, -0.22), (0.024, 0.008, 0.052), p["bronze"])
    # Precision surgical forceps beside scalpel
    add_torus(bm, (0.09, 0, 0.18), 0.026, 0.009, 14, 6, p["bronze"], rot=(math.pi * 0.5, 0, 0), arc=math.pi)
    for s in (-1.0, 1.0):
        add_tube(bm, [(0.09 + s * 0.024, 0, 0.18), (0.09 + s * 0.022, 0, -0.14), (0.09 + s * 0.008, 0, -0.22)], 0.009, 8, p["bronze"])
    return ("diag_weapon", (0, 38, 0))


def b_apothecary_mortar(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Carved pale marble apothecary mortar brimming with crushed green herbs & stone pestle
    prof = [(0.13, -0.14), (0.15, -0.10), (0.20, 0.02), (0.22, 0.11), (0.19, 0.115), (0.15, -0.02)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["marble"])
    add_ellipsoid(bm, (0, 0, 0.065), (0.165, 0.165, 0.036), p["herb_sage"])
    add_cyl(bm, (0.05, 0.02, 0.14), 0.042, 0.028, 0.28, 16, p["alabaster"], rot=(0.25, -0.45, 0))
    return ("front_3q", (0, 0, 0))


def b_theriac_vial(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Corked gleaming emerald-glass antidote phial of Mithridatum theriac with gold wax seal
    prof = [(0.095, -0.20), (0.13, -0.12), (0.125, 0.02), (0.046, 0.10), (0.042, 0.21), (0.066, 0.235), (0.038, 0.235)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["glass_emerald"])
    add_ellipsoid(bm, (0, 0, -0.06), (0.095, 0.095, 0.10), p["emerald"])
    add_cyl(bm, (0, 0, 0.255), 0.034, 0.040, 0.055, 14, p["wax_red"])
    add_box(bm, (0, -0.125, -0.04), (0.11, 0.010, 0.085), p["parchment"], bevel=0.002)
    return ("upright_tall", (0, 0, 0))


def b_dried_herbs_bundle(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Tied medicinal bouquet of aromatic rosemary, sage & scarlet poppy blooms
    for ang, mat in [(-0.24, p["herb_sage"]), (-0.08, p["leaf_green"]), (0.08, p["herb_sage"]), (0.24, p["leaf_green"])]:
        add_cyl(bm, (math.sin(ang) * 0.05, 0, 0.0), 0.014, 0.012, 0.44, 8, p["oak"], rot=(0, ang, 0))
        add_leaf(bm, (math.sin(ang) * 0.10, 0, 0.04), 0.22, 0.085, mat, rot=(0.2, ang, 0))
    add_torus(bm, (0, 0, -0.08), 0.065, 0.015, 16, 6, p["hemp"])
    # Crimson poppy blossoms at top
    for pos in [(-0.07, -0.03, 0.22), (0.06, -0.02, 0.25), (0.0, 0.04, 0.20)]:
        add_ellipsoid(bm, pos, (0.048, 0.048, 0.036), p["madder_bright"])
    return ("front_3q", (0, 16, 0))


def b_linen_bandages(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Neatly rolled bleached surgeon's linen dressing with trailing tail & bronze safety pin
    add_cyl(bm, (-0.04, 0.02, 0.02), 0.135, 0.135, 0.20, 24, p["linen"])
    add_cyl(bm, (-0.04, 0.02, 0.02), 0.042, 0.042, 0.208, 16, p["bread_crumb"])
    # Unrolled linen tail sweeping right
    add_box(bm, (0.14, -0.08, -0.04), (0.22, 0.024, 0.18), p["linen"], rot=(0, 0, -0.25), bevel=0.005)
    add_cyl(bm, (0.08, -0.10, 0.02), 0.009, 0.007, 0.18, 8, p["bronze"], rot=(0, 0.45, 0))
    return ("tabletop", (0, 0, 0))


def b_opium_poppy_jar(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Glazed apothecary ointment jar with fitted cream parchment tie-cover & poppy emblem
    prof = [(0.11, -0.18), (0.145, -0.08), (0.145, 0.08), (0.115, 0.13), (0.135, 0.16)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["woad"])
    # Tied parchment cloth cover over mouth
    add_lathe(bm, (0, 0, 0.14), [(0.155, -0.03), (0.142, 0.02), (0.11, 0.055), (0.002, 0.062)], 20, p["linen"])
    add_torus(bm, (0, 0, 0.13), 0.138, 0.012, 20, 6, p["madder"])
    add_box(bm, (0, -0.148, -0.01), (0.13, 0.010, 0.105), p["parchment"], bevel=0.003)
    add_ellipsoid(bm, (0, -0.155, -0.01), (0.032, 0.008, 0.032), p["madder_bright"])
    return ("front_3q", (0, 0, 0))


def b_saffron_pouch(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Stitched saffron-dyed leather spice pouch opened to spill vivid crimson-gold saffron threads
    prof = [(0.10, -0.16), (0.165, -0.07), (0.155, 0.04), (0.085, 0.12), (0.125, 0.175)]
    add_lathe(bm, (-0.04, 0.02, 0.01), prof, 18, p["saffron"], smooth=False)
    add_torus(bm, (-0.04, 0.02, 0.115), 0.092, 0.014, 18, 6, p["leather"])
    # Mound of rich saffron & crimson stigma spice in front
    add_ellipsoid(bm, (0.12, -0.10, -0.13), (0.105, 0.085, 0.045), p["madder_bright"])
    add_ellipsoid(bm, (0.11, -0.10, -0.10), (0.075, 0.062, 0.032), p["saffron"])
    return ("tabletop", (0, 0, 0))


def b_alabaster_perfume(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Banded carved honey-alabaster Alabastron myrrh scent flask with gold collar & finial stopper
    prof = [
        (0.002, -0.28), (0.085, -0.24), (0.115, -0.10), (0.095, 0.08),
        (0.046, 0.16), (0.048, 0.22), (0.098, 0.245), (0.052, 0.25),
    ]
    add_lathe(bm, (0, 0, 0), prof, 24, p["alabaster"])
    for z, r in [(-0.14, 0.112), (-0.02, 0.108), (0.08, 0.096)]:
        add_torus(bm, (0, 0, z), r, 0.009, 24, 6, p["honey_gold"])
    add_ellipsoid(bm, (0, 0, 0.285), (0.036, 0.036, 0.044), p["gold"])
    return ("upright_tall", (0, 0, 0))


def b_pumice_sponge(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Golden Mediterranean sea sponge beside grey volcanic pumice stone
    add_ellipsoid(bm, (-0.08, 0, 0.02), (0.15, 0.13, 0.125), p["saffron"], subdivs=2, smooth=False)
    for ox, oy, oz in [(-0.14, -0.09, 0.06), (-0.04, -0.11, 0.03), (-0.09, -0.05, 0.12)]:
        add_ellipsoid(bm, (ox, oy, oz), (0.034, 0.026, 0.026), p["bread_crust"])
    add_ellipsoid(bm, (0.14, -0.05, -0.03), (0.11, 0.092, 0.072), p["pewter"], rot=(0.2, 0.3, 0.4), subdivs=2, smooth=False)
    return ("tabletop", (0, 0, 0))


def b_cupping_vessel(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Bell-shaped hammered bronze Roman physician's cucurbitula cupping vessel with suspension ring
    prof = [(0.145, -0.18), (0.155, -0.14), (0.135, -0.02), (0.125, 0.10), (0.095, 0.18), (0.042, 0.22), (0.002, 0.23)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["bronze"])
    add_torus(bm, (0, 0, 0.255), 0.032, 0.009, 16, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
    add_torus(bm, (0, 0, -0.16), 0.152, 0.012, 24, 6, p["gold"])
    return ("front_3q", (0, 0, 0))


def b_sulfur_pot(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Clay workshop pot heaped with bright yellow volcanic sulfur & fuller's earth
    prof = [(0.12, -0.16), (0.18, -0.04), (0.175, 0.08), (0.19, 0.11), (0.15, 0.11)]
    add_lathe(bm, (0, 0, 0), prof, 22, p["terracotta"])
    for x, y, z, r in [(0, 0, 0.13, 0.095), (-0.07, -0.05, 0.11, 0.065), (0.07, -0.04, 0.115, 0.068), (0.01, 0.06, 0.11, 0.062)]:
        add_ellipsoid(bm, (x, y, z), (r, r * 0.9, r * 0.72), p["sulfur"], subdivs=2, smooth=False)
    return ("front_3q", (0, 0, 0))


def b_beehive_wax(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Molded golden yellow beeswax cakes stacked with hexagonal comb imprint
    add_cyl(bm, (-0.02, 0.02, -0.055), 0.19, 0.175, 0.085, 22, p["beeswax"])
    add_cyl(bm, (0.04, -0.03, 0.035), 0.16, 0.145, 0.075, 6, p["honey_gold"], smooth=False)
    add_torus(bm, (0.04, -0.03, 0.072), 0.095, 0.010, 6, 6, p["beeswax"])
    return ("tabletop", (0, 0, 0))


def b_willow_tonic(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Stoppered pale terracotta herbal fever-draught bottle with fresh willow sprig tied to neck
    prof = [(0.095, -0.22), (0.14, -0.10), (0.135, 0.03), (0.052, 0.12), (0.050, 0.22), (0.070, 0.24), (0.045, 0.24)]
    add_lathe(bm, (0, 0, 0), prof, 22, p["clay_pale"])
    add_cyl(bm, (0, 0, 0.26), 0.038, 0.044, 0.05, 12, p["oak"])
    add_torus(bm, (0, 0, 0.16), 0.056, 0.010, 16, 6, p["hemp"])
    for a in (-0.3, 0.35):
        add_leaf(bm, (0.04, -0.05, 0.14), 0.16, 0.042, p["leaf_green"], rot=(0.45, a, 0))
    return ("upright_tall", (0, 0, 0))


def b_rose_water_flask(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Bulbous pale glass rosewater scent sprinkler with long fluted neck & rose petals
    prof = [(0.09, -0.22), (0.155, -0.12), (0.152, -0.01), (0.038, 0.08), (0.032, 0.25), (0.072, 0.28), (0.032, 0.28)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["glass_sea"])
    add_ellipsoid(bm, (0, 0, -0.09), (0.125, 0.125, 0.095), p["madder_bright"])
    add_torus(bm, (0, 0, 0.14), 0.042, 0.008, 16, 6, p["gold"])
    return ("upright_tall", (0, 0, 0))


def b_incense_resins(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Footed brass incense dish holding fragrant glowing amber myrrh & red spikenard chunks
    add_lathe(bm, (0, 0, -0.05), [(0.11, -0.08), (0.05, -0.03), (0.19, 0.02), (0.22, 0.07), (0.20, 0.075), (0.15, 0.01)], 24, p["gold"])
    for x, y, z, col in [
        (0, 0, 0.085, p["amber_gem"]), (-0.08, -0.03, 0.06, p["carnelian"]),
        (0.08, -0.03, 0.06, p["amber_gem"]), (0.0, 0.075, 0.06, p["honey_gold"]),
    ]:
        add_ellipsoid(bm, (x, y, z), (0.052, 0.044, 0.042), col, subdivs=2, smooth=False)
    return ("tabletop", (0, 0, 0))


# ============================================================================
# 11. RELIGION, RITUAL, GAMES & CULTURE (16 items)
# ============================================================================

def b_laurel_wreath(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Triumphal Roman golden laurel wreath crown tied at rear with crimson ribbon!
    add_torus(bm, (0, 0, 0), 0.21, 0.014, 28, 6, p["gold"], arc=math.tau * 0.90)
    for k in range(18):
        a = -math.pi * 0.42 + (k / 17.0) * math.tau * 0.88
        cx, cy = math.cos(a) * 0.21, math.sin(a) * 0.21
        mat = p["gold"] if k % 2 == 0 else p["olive_green"]
        add_leaf(bm, (cx, cy, 0.01), 0.115, 0.052, mat, rot=(0.45, 0.2, a + 0.55))
        add_leaf(bm, (cx, cy, -0.01), 0.105, 0.048, p["gold"], rot=(-0.45, -0.2, a - 0.55))
    # Crimson triumphal tie ribbon at bottom
    add_box(bm, (-0.04, -0.26, 0), (0.045, 0.14, 0.014), p["madder_bright"], rot=(0, 0, 0.28), bevel=0.003)
    add_box(bm, (0.04, -0.26, 0), (0.045, 0.14, 0.014), p["madder_bright"], rot=(0, 0, -0.28), bevel=0.003)
    return ("tabletop", (0, 0, 0))


def b_civic_oak_crown(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Corona Civica oak-leaf and golden acorn military honor crown
    add_torus(bm, (0, 0, 0), 0.205, 0.016, 26, 6, p["oak"])
    for k in range(14):
        a = (k / 14.0) * math.tau
        cx, cy = math.cos(a) * 0.205, math.sin(a) * 0.205
        add_leaf(bm, (cx, cy, 0.015), 0.125, 0.072, p["leaf_green"], rot=(0.35, 0.15, a + 0.6))
        if k % 2 == 0:
            add_ellipsoid(bm, (cx * 0.94, cy * 0.94, 0.036), (0.026, 0.026, 0.034), p["gold"])
    return ("tabletop", (0, 0, 0))


def b_bronze_patera(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Shallow embossed bronze ritual libation dish with central omphalos boss & ram-head handle
    add_lathe(bm, (-0.07, 0, 0), [(0.002, -0.01), (0.055, -0.02), (0.14, -0.045), (0.20, 0.02), (0.215, 0.035), (0.195, 0.04)], 28, p["bronze"])
    add_ellipsoid(bm, (-0.07, 0, 0.012), (0.052, 0.052, 0.032), p["gold"])
    add_cyl(bm, (0.22, 0, 0.025), 0.022, 0.018, 0.22, 12, p["bronze"], rot=(0, math.pi * 0.5, 0))
    add_ellipsoid(bm, (0.34, 0, 0.025), (0.042, 0.036, 0.038), p["gold"])
    return ("tabletop", (0, 0, 0))


def b_incense_acerra(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Footed gilded bronze swinging thurible incense censer glowing with hot embers & chains
    add_lathe(bm, (0, 0, -0.14), [(0.095, -0.10), (0.045, -0.05), (0.135, 0.02), (0.145, 0.09), (0.125, 0.095)], 22, p["bronze"])
    add_ellipsoid(bm, (0, 0, -0.06), (0.095, 0.095, 0.035), p["ember"])
    # Pierced domed lid hovering above
    add_lathe(bm, (0, 0, 0.02), [(0.135, 0), (0.105, 0.075), (0.042, 0.13), (0.002, 0.15)], 20, p["gold"])
    # 3 brass suspension chains converging to top ring
    for k in range(3):
        a = (k / 3.0) * math.tau
        add_tube(bm, [(math.cos(a) * 0.13, math.sin(a) * 0.13, -0.05), (0, 0, 0.28)], 0.007, 6, p["gold"])
    add_torus(bm, (0, 0, 0.31), 0.034, 0.009, 16, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
    return ("upright_tall", (0, 0, 0))


def b_lar_figurine(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Dancing bronze household Lar guardian statuette on marble plinth holding raised drinking horn
    add_cyl(bm, (0, 0, -0.26), 0.13, 0.115, 0.08, 18, p["marble"])
    # Tunic skirt & torso
    add_lathe(bm, (0, 0, -0.08), [(0.115, -0.08), (0.075, 0.02), (0.068, 0.12), (0.082, 0.18)], 18, p["bronze"])
    # Legs
    add_cyl(bm, (-0.036, 0, -0.18), 0.022, 0.024, 0.14, 10, p["bronze"], rot=(0.15, 0, 0))
    add_cyl(bm, (0.042, 0.02, -0.17), 0.020, 0.024, 0.13, 10, p["bronze"], rot=(-0.25, 0.2, 0))
    # Head & laurel crown
    add_ellipsoid(bm, (0, 0, 0.175), (0.052, 0.052, 0.060), p["bronze"])
    add_torus(bm, (0, 0, 0.205), 0.048, 0.012, 16, 6, p["gold"])
    # Raised right arm holding golden rhyton horn + left arm holding patera
    add_tube(bm, [(0.06, 0, 0.11), (0.14, -0.02, 0.20), (0.13, -0.02, 0.28)], 0.018, 8, p["bronze"])
    add_tube(bm, [(0.13, -0.02, 0.28), (0.17, -0.02, 0.35), (0.11, -0.02, 0.38)], lambda u: 0.012 + u * 0.022, 10, p["gold"])
    add_tube(bm, [(-0.06, 0, 0.11), (-0.15, -0.03, 0.07)], 0.018, 8, p["bronze"])
    add_cyl(bm, (-0.17, -0.03, 0.06), 0.045, 0.048, 0.014, 14, p["gold"])
    return ("upright_tall", (0, 0, 0))


def b_votive_terracotta(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Molded painted terracotta shrine votive bust with draped ochre veil, laurel headband & stepped pedestal
    add_box(bm, (0, 0, -0.22), (0.24, 0.18, 0.068), p["terracotta"], bevel=0.008)
    add_box(bm, (0, 0, -0.165), (0.19, 0.145, 0.044), p["clay_pale"], bevel=0.006)
    # Sculpted draped toga bust torso
    add_box(bm, (0, 0, -0.04), (0.24, 0.135, 0.20), p["clay_pale"], bevel=0.036, taper_bot=(0.72, 0.80))
    add_tube(bm, [(-0.12, -0.065, 0.05), (0.0, -0.075, -0.02), (0.12, -0.065, -0.08)], 0.026, 10, p["madder"])
    # Neck + sculpted classical head & saffron veil hood
    add_cyl(bm, (0, 0, 0.085), 0.044, 0.042, 0.075, 14, p["clay_pale"])
    add_ellipsoid(bm, (0, -0.005, 0.175), (0.078, 0.084, 0.098), p["clay_pale"], subdivs=3)
    add_box(bm, (0, -0.088, 0.172), (0.016, 0.022, 0.034), p["terracotta"], bevel=0.005)
    # Draped saffron hood & gold laurel fillet
    add_lathe(bm, (0, 0.025, 0.18), [(0.098, -0.08), (0.105, 0.04), (0.082, 0.115), (0.002, 0.128)], 20, p["saffron"])
    add_torus(bm, (0, -0.005, 0.225), 0.076, 0.012, 18, 6, p["gold"], rot=(0.2, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_roman_oil_lamp(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iconic Roman molded terracotta Lucerna oil lamp with volute nozzle & glowing amber flame!
    add_lathe(bm, (-0.04, 0, -0.04), [(0.11, -0.07), (0.175, -0.01), (0.17, 0.045), (0.12, 0.06), (0.002, 0.045)], 26, p["terracotta"])
    # Elongated pouring wick nozzle (+X)
    add_box(bm, (0.14, 0, -0.015), (0.20, 0.095, 0.068), p["terracotta"], bevel=0.020, taper_top=(0.85, 0.85))
    # Rear ring handle (-X)
    add_torus(bm, (-0.21, 0, 0.025), 0.056, 0.016, 16, 8, p["terracotta"], rot=(math.pi * 0.5, 0, 0))
    # Glowing teardrop oil flame rising from nozzle!
    add_lathe(bm, (0.215, 0, 0.025), [(0.002, 0.0), (0.036, 0.038), (0.028, 0.088), (0.002, 0.145)], 14, p["flame"])
    add_ellipsoid(bm, (0.215, 0, 0.048), (0.022, 0.022, 0.034), p["ember"])
    return ("front_3q", (0, 0, 0))


def b_bronze_lantern(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Cylindrical caged Roman night-watchman bronze lantern with glowing warm horn window!
    add_cyl(bm, (0, 0, -0.22), 0.145, 0.135, 0.048, 22, p["bronze"])
    # Glowing translucent horn/amber light cylinder inside
    add_cyl(bm, (0, 0, -0.02), 0.105, 0.105, 0.34, 20, p["flame"])
    add_ellipsoid(bm, (0, 0, -0.04), (0.056, 0.056, 0.095), p["ember"])
    # 4 vertical bronze cage struts
    for k in range(4):
        a = (k / 4.0) * math.tau + math.pi * 0.25
        add_cyl(bm, (math.cos(a) * 0.128, math.sin(a) * 0.128, -0.02), 0.012, 0.012, 0.36, 8, p["bronze"])
    # Conical vented cap & suspension ring
    add_lathe(bm, (0, 0, 0.15), [(0.15, 0.0), (0.11, 0.08), (0.045, 0.14), (0.002, 0.155)], 22, p["bronze"])
    add_torus(bm, (0, 0, 0.33), 0.044, 0.011, 16, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
    return ("upright_tall", (0, 0, 0))


def b_beeswax_candle(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Brass tripod candlestick holding a lit golden beeswax taper with dripping wax & glowing flame
    add_lathe(bm, (0, 0, -0.18), [(0.135, -0.08), (0.11, -0.05), (0.038, 0.02), (0.095, 0.06), (0.068, 0.075)], 22, p["bronze"])
    add_cyl(bm, (0, 0, 0.04), 0.044, 0.042, 0.30, 18, p["beeswax"])
    add_cyl(bm, (0, 0, 0.205), 0.006, 0.006, 0.032, 6, p["charcoal"])
    add_lathe(bm, (0, 0, 0.22), [(0.002, 0.0), (0.034, 0.04), (0.022, 0.10), (0.002, 0.15)], 14, p["flame"])
    return ("upright_tall", (0, 0, 0))


def b_lyre_cithara(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Ivory-trimmed Roman tortoiseshell 7-string musical lyre (cithara)
    add_ellipsoid(bm, (0, 0, -0.14), (0.145, 0.075, 0.115), p["cedar"], subdivs=3)
    add_ellipsoid(bm, (0, -0.03, -0.14), (0.125, 0.052, 0.095), p["oak_dark"])
    # Curved twin ivory lyre arms
    for s in (-1.0, 1.0):
        add_tube(bm, [(s * 0.11, 0, -0.10), (s * 0.18, 0, 0.04), (s * 0.15, 0, 0.22)], 0.020, 10, p["bone"])
    # Crossbar yoke + gold tuning pegs
    add_cyl(bm, (0, 0, 0.21), 0.018, 0.018, 0.38, 12, p["gold"], rot=(0, math.pi * 0.5, 0))
    # 5 gleaming strings
    for i in range(-2, 3):
        add_cyl(bm, (i * 0.042, -0.02, 0.04), 0.004, 0.004, 0.34, 6, p["gold"])
    return ("front_3q", (0, 0, 0))


def b_panpipes_syrinx(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Graduated bundle of 7 bound cane shepherd's panpipes (syrinx)
    for i in range(7):
        x = -0.165 + i * 0.055
        h = 0.42 - i * 0.042
        z = 0.21 - h * 0.5
        add_cyl(bm, (x, 0, z), 0.024, 0.024, h, 14, p["straw"] if i % 2 == 0 else p["ash"])
    # Twin horizontal wooden binding slats & hemp wraps
    add_box(bm, (0, 0, 0.11), (0.40, 0.064, 0.036), p["leather"], bevel=0.006)
    add_box(bm, (-0.03, 0, 0.01), (0.34, 0.062, 0.032), p["madder"], bevel=0.006)
    return ("front_3q", (0, 0, 0))


def b_bone_dice_knucklebones(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Pair of carved ivory dotted tesserae dice beside antique astragali knucklebones
    for cx, cy, cz, rot in [(-0.10, -0.02, 0.02, (0.15, 0.12, 0.35)), (0.09, 0.04, 0.0, (-0.1, 0.2, -0.45))]:
        add_box(bm, (cx, cy, cz), (0.14, 0.14, 0.14), p["bone"], rot=rot, bevel=0.020)
        # Crimson pip dots on top face
        for dx, dy in [(-0.032, -0.032), (0, 0), (0.032, 0.032)]:
            add_ellipsoid(bm, (cx + dx, cy + dy, cz + 0.072), (0.014, 0.014, 0.008), p["madder_bright"])
    # Small bone knucklebone astragalus in foreground
    add_box(bm, (0.02, -0.16, -0.04), (0.095, 0.055, 0.048), p["bread_crumb"], rot=(0.2, 0, 0.5), bevel=0.014)
    return ("tabletop", (0, 0, 0))


def b_latrunculi_board(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Miniature checkered stone Roman Latrunculi strategy board with white & dark obsidian pawns
    add_box(bm, (0, 0, -0.04), (0.42, 0.42, 0.044), p["oak"], bevel=0.008)
    for r in range(4):
        for c in range(4):
            x = -0.135 + c * 0.09
            y = -0.135 + r * 0.09
            mat = p["marble"] if (r + c) % 2 == 0 else p["travertine"]
            add_box(bm, (x, y, -0.014), (0.086, 0.086, 0.014), mat, bevel=0.002)
    # White marble & dark glass playing pieces (latrones)
    for x, y, mat in [
        (-0.135, -0.135, p["marble"]), (-0.045, -0.045, p["marble"]), (0.135, -0.135, p["marble"]),
        (-0.045, 0.135, p["ink_dark"]), (0.045, 0.045, p["ink_dark"]), (0.135, 0.135, p["ink_dark"]),
        (0.045, -0.045, p["madder_bright"]),
    ]:
        add_lathe(bm, (x, y, 0.0), [(0.032, 0), (0.030, 0.035), (0.018, 0.068), (0.002, 0.075)], 14, mat)
    return ("tabletop", (0, 0, 0))


def b_tragic_mask(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Painted terracotta Roman tragic theatre persona mask with high onkos wig & dramatic open mouth
    add_ellipsoid(bm, (0, 0.02, -0.01), (0.17, 0.11, 0.21), p["clay_pale"], subdivs=3)
    # High rolled auburn tragic coiffure crown (onkos)
    add_ellipsoid(bm, (0, 0.01, 0.195), (0.185, 0.115, 0.095), p["terracotta"])
    for sx in (-0.155, 0.155):
        add_cyl(bm, (sx, 0.01, 0.03), 0.042, 0.046, 0.28, 12, p["terracotta"])
    # Dark expressive eyes & open shouting mouth
    for sx in (-0.062, 0.062):
        add_ellipsoid(bm, (sx, -0.095, 0.048), (0.034, 0.018, 0.026), p["ink_dark"])
        add_box(bm, (sx, -0.096, 0.088), (0.065, 0.014, 0.016), p["oak_dark"], rot=(0, sx * -2.8, 0), bevel=0.003)
    add_ellipsoid(bm, (0, -0.095, -0.085), (0.062, 0.024, 0.054), p["ink_dark"])
    add_torus(bm, (0, -0.092, -0.085), 0.064, 0.012, 18, 6, p["madder"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_wooden_spinning_top(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Turned wooden child's turbo spinning top painted in saffron & madder stripes
    prof = [(0.002, -0.22), (0.035, -0.16), (0.145, 0.0), (0.155, 0.07), (0.11, 0.11), (0.032, 0.12), (0.028, 0.21), (0.002, 0.22)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["ash"], rot=(0.22, -0.18, 0))
    add_torus(bm, (0, 0, 0.04), 0.152, 0.014, 24, 6, p["madder_bright"], rot=(0.22, -0.18, 0))
    add_torus(bm, (0, 0, -0.04), 0.118, 0.012, 24, 6, p["woad"], rot=(0.22, -0.18, 0))
    return ("front_3q", (0, 0, 0))


def b_rosary_cross(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Hinged medieval Roman gilded bronze pectoral reliquary cross with carnelian center cabochon
    add_box(bm, (0, 0, 0.0), (0.082, 0.038, 0.42), p["gold"], bevel=0.010)
    add_box(bm, (0, 0, 0.075), (0.30, 0.038, 0.082), p["gold"], bevel=0.010)
    add_ellipsoid(bm, (0, -0.022, 0.075), (0.036, 0.018, 0.036), p["carnelian"])
    add_torus(bm, (0, 0, 0.24), 0.038, 0.010, 16, 6, p["gold"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


# ============================================================================
# 12. MATERIALS, CARGO, HOUSEHOLD & CITY PROPS (22 items — 13 BMesh + 9 Direct GLBs!)
# ============================================================================

def b_marble_block(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Chiseled white Carrara marble ashlar building block with iron lewis lifting clamp
    add_box(bm, (0, 0, -0.04), (0.40, 0.26, 0.24), p["marble"], bevel=0.014)
    # Recessed lifting socket + iron lewis shackle
    add_box(bm, (0, 0, 0.09), (0.085, 0.055, 0.045), p["iron_dark"], bevel=0.005)
    add_torus(bm, (0, 0, 0.155), 0.056, 0.013, 18, 6, p["iron"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_travertine_capital(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Sculpted Corinthian acanthus-leaf stone column capital
    add_cyl(bm, (0, 0, -0.14), 0.145, 0.145, 0.06, 22, p["travertine"])
    add_cyl(bm, (0, 0, 0.0), 0.14, 0.195, 0.24, 22, p["marble"])
    # Ring of sculpted acanthus leaves around bell
    for k in range(8):
        a = (k / 8.0) * math.tau
        add_leaf(bm, (math.cos(a) * 0.145, math.sin(a) * 0.145, -0.10), 0.21, 0.095, p["travertine"], rot=(0.24, 0, a + math.pi * 0.5))
    # Corner volutes & square molded abacus slab
    add_box(bm, (0, 0, 0.155), (0.40, 0.40, 0.065), p["marble"], bevel=0.012)
    for sx in (-0.17, 0.17):
        for sy in (-0.17, 0.17):
            add_ellipsoid(bm, (sx, sy, 0.105), (0.042, 0.042, 0.042), p["marble"])
    return ("front_3q", (0, 0, 0))


def b_terracotta_tegula(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Interlocking Roman flanged terracotta roof tegula pan tile topped with curved imbrex ridge tile
    add_box(bm, (0, 0, -0.05), (0.34, 0.38, 0.036), p["terracotta"], bevel=0.006)
    for sx in (-0.155, 0.155):
        add_box(bm, (sx, 0, -0.008), (0.042, 0.38, 0.072), p["terracotta"], bevel=0.006)
    # Curved semi-cylindrical imbrex cover tile resting diagonally atop
    add_lathe(bm, (0.04, 0.0, 0.055), [(0.088, -0.20), (0.078, 0.20)], 16, p["clay_pale"], rot=(math.pi * 0.5, 0, 0.22))
    return ("tabletop", (0, 0, 0))


def b_oak_timber_bundle(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Strapped stack of seasoned squared Roman oak joinery beams bound in hemp cord
    coords = [(-0.11, -0.07), (0.0, -0.07), (0.11, -0.07), (-0.055, 0.04), (0.055, 0.04), (0.0, 0.145)]
    for x, z in coords:
        add_box(bm, (x, 0, z), (0.098, 0.48, 0.098), p["oak"] if z < 0 else p["ash"], bevel=0.010)
    for y in (-0.15, 0.15):
        add_torus(bm, (0, y, 0.02), 0.185, 0.014, 20, 6, p["hemp"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_iron_nails_bundle(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Tied bundle of heavy square-shanked legionary forged iron spikes & hinge straps
    for i, (ox, oy, rz) in enumerate([(-0.055, -0.02, -0.14), (0.0, 0.0, 0.0), (0.055, 0.02, 0.14), (-0.02, 0.05, -0.06), (0.03, -0.05, 0.08)]):
        add_box(bm, (ox, oy, 0.0), (0.024, 0.024, 0.42), p["iron"] if i % 2 == 0 else p["steel"], rot=(0, rz, 0), bevel=0.003, taper_bot=(0.15, 0.15))
        add_cyl(bm, (ox + math.sin(rz) * 0.21, oy, math.cos(rz) * 0.21), 0.042, 0.038, 0.024, 8, p["iron_dark"], rot=(0, rz, 0), smooth=False)
    add_torus(bm, (0, 0, -0.02), 0.092, 0.014, 16, 6, p["leather"])
    return ("front_3q", (0, 0, 0))


def b_charcoal_sack(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Wicker fuel hod heaped with black lump oak charcoal and one glowing ember!
    add_basket(bm, (0, 0, -0.12), 0.15, 0.22, 0.20, p["wicker"], p["oak_dark"])
    lumps = [
        (0, 0, 0.13, 0.075, p["charcoal"]), (-0.09, -0.04, 0.10, 0.062, p["charcoal"]),
        (0.08, -0.05, 0.11, 0.065, p["charcoal"]), (-0.05, 0.08, 0.11, 0.058, p["charcoal"]),
        (0.06, 0.07, 0.10, 0.056, p["charcoal"]), (0.02, -0.08, 0.14, 0.036, p["ember"]),
    ]
    for x, y, z, r, mat in lumps:
        add_box(bm, (x, y, z), (r * 1.4, r, r * 0.9), mat, rot=(x * 8, y * 8, z * 4), bevel=0.014)
    return ("front_3q", (0, 0, 0))


def b_grain_modius(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Official Roman bronze-bound wooden grain measuring modius brimming with golden wheat
    add_cyl(bm, (0, 0, -0.02), 0.195, 0.180, 0.28, 22, p["oak"], smooth=False)
    for z, r in [(-0.12, 0.196), (0.0, 0.190), (0.10, 0.184)]:
        add_torus(bm, (0, 0, z), r, 0.012, 22, 6, p["bronze"])
    # Three short bronze feet
    for k in range(3):
        a = (k / 3.0) * math.tau
        add_box(bm, (math.cos(a) * 0.16, math.sin(a) * 0.16, -0.18), (0.046, 0.046, 0.056), p["bronze_dark"], bevel=0.008)
    # Brimming golden grain mound & flat wooden leveling strickle
    add_ellipsoid(bm, (0, 0, 0.125), (0.168, 0.168, 0.065), p["straw"])
    add_box(bm, (0, -0.06, 0.165), (0.40, 0.034, 0.024), p["ash"], rot=(0, 0, 0.18), bevel=0.004)
    return ("front_3q", (0, 0, 0))


def b_wool_fleece_bale(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Plump corded bale of sheared creamy Sabine sheep wool fleece
    add_box(bm, (0, 0, 0), (0.38, 0.26, 0.24), p["wool_cream"], bevel=0.068)
    for x in (-0.11, 0.11):
        add_box(bm, (x, 0, 0), (0.024, 0.275, 0.255), p["hemp"], bevel=0.006)
    add_box(bm, (0, 0, 0), (0.395, 0.024, 0.255), p["hemp"], bevel=0.006)
    return ("tabletop", (0, 0, 0))


def b_leather_hides(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Pair of tightly strapped supple russet & walnut tanned ox-hide leather rolls
    for oy, oz, mat in [(0.065, -0.02, p["leather"]), (-0.065, 0.02, p["leather_dark"])]:
        add_cyl(bm, (0.0, oy, oz), 0.084, 0.084, 0.44, 20, mat, rot=(0, math.pi * 0.5, 0.0))
        add_cyl(bm, (0.0, oy, oz), 0.032, 0.032, 0.448, 14, p["ash"], rot=(0, math.pi * 0.5, 0.0))
        for dx in (-0.12, 0.12):
            add_torus(bm, (dx, oy, oz), 0.086, 0.011, 18, 6, p["hemp"], rot=(0, math.pi * 0.5, 0.0))
    return ("tabletop", (0, 0, 22))


def b_hemp_rope_coil(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Neatly coiled heavy golden harbor hemp hawser rope bound with whipping twine
    for z in (-0.09, -0.03, 0.03, 0.09):
        add_torus(bm, (0, 0, z), 0.175, 0.032, 24, 10, p["hemp"])
    for a in (0.0, math.pi):
        add_torus(bm, (math.cos(a) * 0.175, math.sin(a) * 0.175, 0.0), 0.065, 0.014, 14, 6, p["leather"], rot=(math.pi * 0.5, 0, a + math.pi * 0.5))
    return ("tabletop", (0, 0, 0))


def b_brass_door_key(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Ornate ring-bowed Roman bronze rotary domus door key with L-shaped warded teeth!
    add_torus(bm, (0, 0, -0.22), 0.095, 0.022, 22, 10, p["gold"], rot=(math.pi * 0.5, 0, 0))
    add_cyl(bm, (0, 0, -0.10), 0.030, 0.026, 0.06, 14, p["bronze"])
    add_cyl(bm, (0, 0, 0.08), 0.020, 0.020, 0.34, 14, p["bronze"])
    # Perpendicular warded Roman key bit
    add_box(bm, (0.075, 0, 0.215), (0.14, 0.022, 0.044), p["bronze"], bevel=0.005)
    for sx in (0.045, 0.085, 0.125):
        add_box(bm, (sx, 0, 0.165), (0.020, 0.022, 0.075), p["gold"], bevel=0.003)
    return ("diag_weapon", (0, 42, 0))


def b_iron_strongbox(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Riveted oak & forged-iron banded Roman arca household money strongbox with brass lockplate
    add_box(bm, (0, 0, -0.02), (0.40, 0.28, 0.28), p["oak_dark"], bevel=0.012)
    # Forged iron strapping & corner studs
    for sx in (-0.175, 0.0, 0.175):
        add_box(bm, (sx, 0, -0.02), (0.036, 0.295, 0.295), p["iron"], bevel=0.005)
    add_box(bm, (0, 0, 0.06), (0.415, 0.295, 0.030), p["iron_dark"], bevel=0.004)
    # Prominent golden keyhole escutcheon & twin carrying rings
    add_box(bm, (0, -0.148, 0.01), (0.095, 0.020, 0.095), p["gold"], bevel=0.006)
    add_cyl(bm, (0, -0.160, 0.01), 0.018, 0.018, 0.010, 10, p["ink_dark"], rot=(math.pi * 0.5, 0, 0))
    for sx in (-0.215, 0.215):
        add_torus(bm, (sx, 0, -0.02), 0.048, 0.011, 14, 6, p["bronze"], rot=(0, math.pi * 0.5, 0))
    return ("front_3q", (0, 0, 0))


def b_folding_sella(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Ivory-inlaid crossed-leg Roman magistrate's Sella Curulis folding stool with Tyrian velvet cushion
    for sy in (-0.13, 0.13):
        add_tube(bm, [(-0.18, sy, -0.19), (-0.08, sy, -0.06), (0.0, sy, 0.0), (0.08, sy, 0.06), (0.18, sy, 0.15)], 0.022, 10, p["bone"])
        add_tube(bm, [(0.18, sy, -0.19), (0.08, sy, -0.06), (0.0, sy, 0.0), (-0.08, sy, 0.06), (-0.18, sy, 0.15)], 0.022, 10, p["bone"])
        add_cyl(bm, (0, sy, 0.0), 0.026, 0.026, 0.056, 12, p["gold"], rot=(math.pi * 0.5, 0, 0))
    # Crossbars & crimson-purple seat cushion
    for sx in (-0.18, 0.18):
        add_cyl(bm, (sx, 0, 0.15), 0.022, 0.022, 0.30, 12, p["gold"], rot=(math.pi * 0.5, 0, 0))
    add_box(bm, (0, 0, 0.165), (0.36, 0.28, 0.068), p["tyrian"], bevel=0.024)
    return ("front_3q", (0, 0, 0))


# ============================================================================
# DIRECT GLB CITY PROP ICONS (9 real sculpted Tiny Glade .glb props!)
# ============================================================================

GLB_PROP_ICONS: dict[str, tuple[str, float]] = {
    "bronze_brazier": ("brazier-tripod.glb", 0.35),
    "market_basket": ("produce-baskets.glb", 0.25),
    "olive_urn": ("urn-olive.glb", 0.0),
    "votive_altar_mini": ("votive-altar.glb", 0.35),
    "wicker_beehive": ("beehives.glb", 0.25),
    "amphora_crate": ("amphorae.glb", 0.45),
    "cargo_handcart": ("handcart.glb", 0.40),
    "harbor_corbita_model": ("corbita.glb", 0.55),
    "equestrian_bronze_mini": ("statue-equestrian.glb", 0.50),
}


# ============================================================================
# EXPORTED BUILDER REGISTRY (59 procedural + 9 GLB = 68 items)
# ============================================================================

CULTURE_CARGO_BUILDERS: dict[str, BuilderFn] = {
    # Writing, Scrolls & Civic Records (14)
    "tablet": b_tablet,
    "papyrus_scroll": b_papyrus_scroll,
    "scroll_case_capsa": b_scroll_case_capsa,
    "parchment_codex": b_parchment_codex,
    "inkwell_reed_pen": b_inkwell_reed_pen,
    "wax_seal": b_wax_seal,
    "gossip_scroll": b_gossip_scroll,
    "military_diploma": b_military_diploma,
    "tally_stick": b_tally_stick,
    "abacus_roman": b_abacus_roman,
    "parchment_charter": b_parchment_charter,
    "illuminated_psalter": b_illuminated_psalter,
    "city_map_forma": b_city_map_forma,
    "legal_edict_bronze": b_legal_edict_bronze,
    # Bath, Medicine, Herbs & Alchemy (16)
    "bronze_strigil": b_bronze_strigil,
    "surgical_scalpel": b_surgical_scalpel,
    "apothecary_mortar": b_apothecary_mortar,
    "theriac_vial": b_theriac_vial,
    "dried_herbs_bundle": b_dried_herbs_bundle,
    "linen_bandages": b_linen_bandages,
    "opium_poppy_jar": b_opium_poppy_jar,
    "saffron_pouch": b_saffron_pouch,
    "alabaster_perfume": b_alabaster_perfume,
    "pumice_sponge": b_pumice_sponge,
    "cupping_vessel": b_cupping_vessel,
    "sulfur_pot": b_sulfur_pot,
    "beehive_wax": b_beehive_wax,
    "willow_tonic": b_willow_tonic,
    "rose_water_flask": b_rose_water_flask,
    "incense_resins": b_incense_resins,
    # Religion, Ritual, Games & Culture (16)
    "laurel_wreath": b_laurel_wreath,
    "civic_oak_crown": b_civic_oak_crown,
    "bronze_patera": b_bronze_patera,
    "incense_acerra": b_incense_acerra,
    "lar_figurine": b_lar_figurine,
    "votive_terracotta": b_votive_terracotta,
    "roman_oil_lamp": b_roman_oil_lamp,
    "bronze_lantern": b_bronze_lantern,
    "beeswax_candle": b_beeswax_candle,
    "lyre_cithara": b_lyre_cithara,
    "panpipes_syrinx": b_panpipes_syrinx,
    "bone_dice_knucklebones": b_bone_dice_knucklebones,
    "latrunculi_board": b_latrunculi_board,
    "tragic_mask": b_tragic_mask,
    "wooden_spinning_top": b_wooden_spinning_top,
    "rosary_cross": b_rosary_cross,
    # Materials, Cargo & Household (13 procedural + 9 GLBs in GLB_PROP_ICONS = 22)
    "marble_block": b_marble_block,
    "travertine_capital": b_travertine_capital,
    "terracotta_tegula": b_terracotta_tegula,
    "oak_timber_bundle": b_oak_timber_bundle,
    "iron_nails_bundle": b_iron_nails_bundle,
    "charcoal_sack": b_charcoal_sack,
    "grain_modius": b_grain_modius,
    "wool_fleece_bale": b_wool_fleece_bale,
    "leather_hides": b_leather_hides,
    "hemp_rope_coil": b_hemp_rope_coil,
    "brass_door_key": b_brass_door_key,
    "iron_strongbox": b_iron_strongbox,
    "folding_sella": b_folding_sella,
}
