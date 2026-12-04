"""Blender 5.0 procedural 3D item builders for Roman Food & Provisions (28) and Drink & Vessels (18).

Total: 46 distinct Roman culinary, pantry, amphora, tableware, and tavern 3D props.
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
    add_ellipsoid,
    add_lathe,
    add_leaf,
    add_torus,
    add_tube,
)

BuilderResult = tuple[str, tuple[float, float, float]]
BuilderFn = Callable[[bmesh.types.BMesh, dict[str, int]], BuilderResult]


# ============================================================================
# 4. FOOD, BREAD & PROVISIONS (28 items)
# ============================================================================

def b_bread(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iconic Pompeian Panis Quadratus round loaf tied around waist and scored into 8 wedges!
    add_lathe(
        bm, (0, 0, 0),
        [(0.18, -0.06), (0.24, -0.03), (0.25, 0.015), (0.22, 0.04), (0.245, 0.07), (0.20, 0.115), (0.10, 0.135), (0.002, 0.14)],
        28, p["bread_crust"],
    )
    # Waist string indentation band
    add_torus(bm, (0, 0, 0.038), 0.222, 0.008, 28, 6, p["oak"])
    # 8 scored crust wedge lines tucked cleanly within top crown
    for k in range(8):
        a = (k / 8.0) * math.tau
        add_box(bm, (math.cos(a) * 0.098, math.sin(a) * 0.098, 0.118), (0.145, 0.013, 0.020), p["oak"], rot=(0, 0, a), bevel=0.004)
    add_ellipsoid(bm, (0, 0, 0.136), (0.072, 0.072, 0.014), p["bread_crumb"])
    return ("tabletop", (0, 0, 0))


def b_spelt_cake(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Archaic Iron Age rustic flat far spelt hearth-cakes stacked on wooden board
    add_cyl(bm, (0, 0, -0.045), 0.24, 0.24, 0.024, 20, p["oak"])
    for z, r, rot_z in [(0.0, 0.185, 0.0), (0.048, 0.17, 0.5), (0.092, 0.155, 1.1)]:
        add_ellipsoid(bm, (0, 0, z), (r, r * 0.96, 0.028), p["bread_crust"], rot=(0, 0, rot_z))
    # Roasted grain seeds on top cake
    for k in range(7):
        a = k * 0.9
        r = 0.04 + (k % 3) * 0.035
        add_ellipsoid(bm, (math.cos(a) * r, math.sin(a) * r, 0.118), (0.016, 0.008, 0.008), p["straw"], rot=(0, 0, a))
    return ("tabletop", (0, 0, 0))


def b_hard_tack_buccellatum(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Twice-baked dry legionary marching biscuits pierced with docking holes & tied with twine
    for i, z in enumerate((-0.05, 0.0, 0.05)):
        add_box(bm, (0, 0, z), (0.24, 0.22, 0.036), p["bread_crumb"] if i == 1 else p["bread_crust"], rot=(0, 0, i * 0.12), bevel=0.010)
    # Docking holes on top biscuit
    for x in (-0.06, 0.0, 0.06):
        for y in (-0.05, 0.05):
            add_cyl(bm, (x, y, 0.068), 0.010, 0.010, 0.010, 8, p["oak_dark"])
    # Crossed hemp ration cord
    add_box(bm, (0, 0, 0.0), (0.255, 0.024, 0.16), p["hemp"], bevel=0.005)
    add_box(bm, (0, 0, 0.0), (0.024, 0.235, 0.16), p["hemp"], bevel=0.005)
    return ("tabletop", (0, 0, 0))


def b_sesame_bread_roll(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Ritual honey-glazed Libum cheese-and-bayleaf cake resting on fresh green laurel leaves
    for k in range(5):
        a = (k / 5.0) * math.tau
        add_leaf(bm, (0, 0, -0.02), 0.25, 0.10, p["leaf_green"], rot=(math.radians(82), 0, a))
    add_ellipsoid(bm, (0, 0, 0.055), (0.175, 0.175, 0.095), p["bread_crust"], subdivs=3)
    add_ellipsoid(bm, (0, 0, 0.125), (0.11, 0.11, 0.035), p["honey_gold"])
    # Sesame seed specks
    for k in range(12):
        a = k * 1.15
        r = 0.035 + (k % 4) * 0.028
        add_ellipsoid(bm, (math.cos(a) * r, math.sin(a) * r, 0.145 - r * 0.22), (0.010, 0.006, 0.006), p["bread_crumb"], rot=(0, 0, a))
    return ("tabletop", (0, 0, 0))


def b_lucanian_sausage(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Plump curved linked smoked Lucanian pork sausages coiled on twine
    def link_pts(cx: float, cy: float, cz: float, span: float, bend: float, yaw: float) -> list[tuple[float, float, float]]:
        pts = []
        ca, sa = math.cos(yaw), math.sin(yaw)
        for k in range(9):
            u = k / 8.0
            lx = (u - 0.5) * span
            ly = math.sin(u * math.pi) * bend
            pts.append((cx + lx * ca - ly * sa, cy + lx * sa + ly * ca, cz + math.sin(u * math.pi) * 0.015))
        return pts

    specs = [
        (-0.10, 0.05, 0.04, 0.22, 0.048, 0.35),
        (0.11, 0.04, 0.03, 0.22, -0.048, -0.35),
        (-0.01, -0.07, -0.01, 0.24, -0.052, 0.08),
    ]
    for cx, cy, cz, span, bend, yaw in specs:
        pts = link_pts(cx, cy, cz, span, bend, yaw)
        add_tube(bm, pts, lambda u: 0.010 + 0.036 * (math.sin(u * math.pi) ** 0.55), 14, p["meat_roast"])
        add_torus(bm, pts[0], 0.013, 0.005, 10, 5, p["hemp"])
        add_torus(bm, pts[-1], 0.013, 0.005, 10, 5, p["hemp"])
    return ("tabletop", (0, 0, 0))


def b_salted_ham(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Perna cured smoked pork haunch with protruding bone & linen butcher wrap
    add_ellipsoid(bm, (0.04, 0, 0.02), (0.22, 0.135, 0.115), p["meat_roast"], rot=(0, -0.15, 0))
    # Cut pink cured face on right
    add_cyl(bm, (0.22, 0, 0.045), 0.095, 0.085, 0.035, 18, p["meat_cured"], rot=(0, math.pi * 0.5 - 0.15, 0))
    # Pale fat rind rim
    add_torus(bm, (0.22, 0, 0.045), 0.090, 0.012, 18, 6, p["bread_crumb"], rot=(0, math.pi * 0.5 - 0.15, 0))
    # Protruding knuckle bone on left
    add_cyl(bm, (-0.19, 0, -0.02), 0.024, 0.020, 0.16, 12, p["bone"], rot=(0, math.pi * 0.5 - 0.15, 0))
    add_ellipsoid(bm, (-0.27, 0, -0.03), (0.032, 0.028, 0.036), p["bone"])
    # Hemp hanging loop
    add_torus(bm, (-0.24, 0, -0.025), 0.044, 0.007, 14, 6, p["hemp"])
    return ("tabletop", (0, 0, 0))


def b_roasted_boar_haunch(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Glazed Umbrian roast joint served on coral-red Samian platter with rosemary sprigs
    add_lathe(bm, (0, 0, -0.07), [(0.19, -0.02), (0.27, 0.01), (0.29, 0.032), (0.27, 0.036), (0.18, 0.005)], 26, p["samian"], scale_xy=(1.15, 0.85))
    add_ellipsoid(bm, (0.0, 0, 0.045), (0.20, 0.125, 0.098), p["meat_roast"], rot=(0.1, -0.1, 0))
    # Golden crackling glaze ridges
    for x in (-0.09, -0.03, 0.03, 0.09):
        add_box(bm, (x, 0, 0.132), (0.018, 0.16, 0.016), p["honey_gold"], bevel=0.004)
    # Garnish herb leaves
    for sx in (-0.18, 0.18):
        add_leaf(bm, (sx, -0.07, -0.02), 0.11, 0.046, p["leaf_green"], rot=(0.9, 0, sx * 2.5))
    return ("tabletop", (0, 0, 0))


def b_grilled_dormice(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Banquet glires bronze skewers glazed with honey & poppy seeds over ceramic dish
    add_box(bm, (0, 0, -0.06), (0.38, 0.24, 0.034), p["terracotta"], bevel=0.010)
    for y in (-0.055, 0.055):
        add_cyl(bm, (0, y, 0.015), 0.007, 0.007, 0.44, 8, p["bronze"], rot=(0, math.pi * 0.5, 0))
        add_torus(bm, (-0.23, y, 0.015), 0.022, 0.006, 12, 6, p["gold"])
        for x in (-0.09, 0.0, 0.09):
            add_ellipsoid(bm, (x, y, 0.018), (0.040, 0.032, 0.028), p["honey_gold"] if x == 0.0 else p["meat_roast"])
    return ("tabletop", (0, 0, 0))


def b_tiber_mullet(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Fresh silvery-coral Tiber red mullet resting on broad green fig leaves
    for ang in (-0.4, 0.45):
        add_leaf(bm, (-0.16, 0, -0.055), 0.36, 0.16, p["leaf_green"], rot=(math.radians(86), 0, ang - math.pi * 0.5))
    # Fish body
    add_ellipsoid(bm, (0.02, 0, 0.02), (0.24, 0.072, 0.095), p["fish_coral"], subdivs=3)
    add_ellipsoid(bm, (0.03, -0.02, -0.01), (0.21, 0.062, 0.062), p["fish_silver"])
    # Forked tail fin
    add_box(bm, (-0.24, 0, 0.048), (0.11, 0.014, 0.075), p["fish_coral"], rot=(0, 0.48, 0), bevel=0.004)
    add_box(bm, (-0.24, 0, -0.008), (0.11, 0.014, 0.075), p["fish_coral"], rot=(0, -0.48, 0), bevel=0.004)
    # Dorsal fin + dark eye
    add_box(bm, (0.02, 0, 0.115), (0.15, 0.014, 0.056), p["fish_coral"], bevel=0.004)
    add_ellipsoid(bm, (0.175, -0.056, 0.042), (0.018, 0.014, 0.018), p["ink_dark"])
    return ("tabletop", (0, 0, 0))


def b_salted_mackerel(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Pair of cured silver-blue salsamenta mackerel tied through gills with hemp twine
    for y, dz, rz in [(-0.042, 0.02, 0.12), (0.045, -0.01, -0.14)]:
        add_ellipsoid(bm, (0.0, y, dz), (0.24, 0.044, 0.065), p["fish_silver"], rot=(0, 0, rz), subdivs=3)
        add_box(bm, (-0.23, y, dz), (0.095, 0.012, 0.11), p["woad"], rot=(0, 0, rz), bevel=0.003)
    add_torus(bm, (0.17, 0, 0.01), 0.065, 0.009, 16, 6, p["hemp"], rot=(0, math.pi * 0.5, 0))
    return ("tabletop", (0, 0, 0))


def b_oysters_lucrine(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Three open pearlescent Lucrine oysters with glossy pearl interiors on woven tray
    add_cyl(bm, (0, 0, -0.055), 0.24, 0.26, 0.028, 22, p["wicker"])
    coords = [(-0.085, -0.055, 0.0, 0.4), (0.095, -0.045, 0.005, -0.6), (0.0, 0.095, 0.012, 2.2)]
    for x, y, z, rz in coords:
        add_ellipsoid(bm, (x, y, z), (0.095, 0.072, 0.024), p["basalt"], rot=(0, 0, rz))
        add_ellipsoid(bm, (x, y, z + 0.016), (0.078, 0.056, 0.016), p["pearl"], rot=(0, 0, rz))
        add_ellipsoid(bm, (x, y, z + 0.028), (0.036, 0.028, 0.016), p["bread_crumb"], rot=(0, 0, rz))
    return ("tabletop", (0, 0, 0))


def b_garum_bottle(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Miniature Pompeian garum fish-sauce terracotta amphoriskos with red wax stopper
    prof = [
        (0.025, -0.24), (0.065, -0.18), (0.118, -0.06), (0.122, 0.04),
        (0.088, 0.11), (0.042, 0.15), (0.040, 0.22), (0.058, 0.24), (0.034, 0.24),
    ]
    add_lathe(bm, (0, 0, 0), prof, 22, p["terracotta"])
    # Twin curved neck handles
    for s in (-1.0, 1.0):
        add_tube(bm, [(s * 0.042, 0, 0.21), (s * 0.115, 0, 0.18), (s * 0.102, 0, 0.09)], 0.015, 8, p["clay_pale"])
    # Crimson wax seal cap & parchment neck tag
    add_cyl(bm, (0, 0, 0.258), 0.036, 0.032, 0.045, 14, p["wax_red"])
    add_box(bm, (0, -0.115, 0.01), (0.105, 0.014, 0.095), p["parchment"], bevel=0.003)
    return ("upright_tall", (0, 0, 0))


def b_pecorino_cheese(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Golden sheep's-milk pecorino wheel with a clean triangular cut wedge beside it!
    add_cyl(bm, (-0.04, 0.02, 0), 0.185, 0.185, 0.125, 24, p["cheese"])
    # Waxed amber rind ring
    add_torus(bm, (-0.04, 0.02, 0.058), 0.184, 0.012, 24, 6, p["bread_crust"])
    add_torus(bm, (-0.04, 0.02, -0.058), 0.184, 0.012, 24, 6, p["bread_crust"])
    # Cut triangular cheese wedge right beside wheel
    add_box(bm, (0.17, -0.11, -0.005), (0.14, 0.10, 0.11), p["beeswax"], rot=(0, 0, -0.52), bevel=0.008, taper_top=(0.95, 0.4))
    return ("tabletop", (0, 0, 0))


def b_pressed_olives(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Coral-red Samian ware dish piled high with gleaming green & dark purple olives
    add_lathe(bm, (0, 0, -0.04), [(0.11, -0.06), (0.19, -0.01), (0.22, 0.06), (0.20, 0.065), (0.16, 0.0)], 24, p["samian"])
    spots = [
        (0, 0, 0.065, p["olive_green"]),
        (-0.085, -0.04, 0.045, p["fig_purple"]),
        (0.085, -0.035, 0.048, p["olive_green"]),
        (-0.035, 0.075, 0.046, p["olive_green"]),
        (0.065, 0.065, 0.044, p["fig_purple"]),
        (-0.12, 0.045, 0.032, p["olive_green"]),
        (0.0, -0.095, 0.036, p["fig_purple"]),
        (0.115, 0.025, 0.030, p["olive_green"]),
        (-0.045, -0.02, 0.085, p["olive_green"]),
        (0.045, 0.015, 0.082, p["fig_purple"]),
    ]
    for x, y, z, mat in spots:
        add_ellipsoid(bm, (x, y, z), (0.042, 0.032, 0.034), mat, rot=(0.3, x * 4.0, y * 4.0))
    add_leaf(bm, (0.13, -0.09, 0.055), 0.12, 0.042, p["herb_sage"], rot=(0.8, 0.2, -0.5))
    return ("tabletop", (0, 0, 0))


def b_fresh_figs(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Wicker punnet basket brimming with teardrop purple figs (one sliced open showing ruby pulp!)
    add_basket(bm, (0, 0, -0.09), 0.15, 0.21, 0.13, p["wicker"], p["straw"])
    figs = [(-0.08, -0.05, 0.05), (0.08, -0.04, 0.05), (0.0, 0.075, 0.055), (-0.02, -0.01, 0.105), (0.09, 0.06, 0.04)]
    for x, y, z in figs:
        add_lathe(bm, (x, y, z), [(0.002, -0.05), (0.052, -0.025), (0.056, 0.01), (0.032, 0.048), (0.010, 0.072)], 16, p["fig_purple"])
    # Open halved fig showing ruby seed interior
    add_ellipsoid(bm, (0.03, -0.105, 0.055), (0.052, 0.024, 0.046), p["pomegranate"], rot=(0.45, 0, 0.2))
    return ("tabletop", (0, 0, 0))


def b_pomegranates(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Trio of crowned crimson Punic pomegranates with gleaming ruby seeds
    for x, y, z, r in [(-0.085, 0.02, 0.02, 0.11), (0.095, 0.04, 0.0, 0.105), (0.01, -0.095, -0.01, 0.098)]:
        add_ellipsoid(bm, (x, y, z), (r, r, r * 0.94), p["pomegranate"], subdivs=3)
        # Crown calyx
        add_cyl(bm, (x, y, z + r * 0.96), 0.026, 0.038, 0.035, 6, p["madder"])
    add_leaf(bm, (0.11, -0.06, 0.08), 0.14, 0.055, p["leaf_green"], rot=(0.8, 0.3, -0.6))
    return ("tabletop", (0, 0, 0))


def b_orchard_apples(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Rush basket overflowing with red Sabine apples & golden pears
    add_basket(bm, (0, 0, -0.09), 0.15, 0.21, 0.125, p["wicker"], p["ash"])
    for x, y, z, mat in [
        (-0.075, -0.04, 0.055, p["apple_red"]),
        (0.08, -0.03, 0.055, p["saffron"]),
        (0.0, 0.07, 0.06, p["apple_red"]),
        (-0.01, -0.01, 0.115, p["apple_red"]),
    ]:
        add_ellipsoid(bm, (x, y, z), (0.068, 0.068, 0.062), mat, subdivs=3)
        add_cyl(bm, (x, y, z + 0.065), 0.006, 0.008, 0.032, 6, p["oak_dark"])
    add_leaf(bm, (-0.01, -0.01, 0.18), 0.085, 0.042, p["leaf_green"], rot=(1.0, 0.2, 0.4))
    return ("tabletop", (0, 0, 0))


def b_grapes_cluster(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Heavy triangular cluster of glossy purple Campanian wine grapes on woody vine stem & vine leaf
    add_tube(bm, [(0, 0, 0.24), (0.01, 0, 0.16), (-0.01, 0, -0.08)], 0.014, 8, p["oak"])
    for sx, rz in [(-0.06, 0.6), (0.08, -0.5)]:
        add_leaf(bm, (sx, 0, 0.18), 0.18, 0.13, p["leaf_green"], rot=(0.55, 0, rz))
    rows = [
        (0.11, 0.095, 6), (0.04, 0.085, 6), (-0.03, 0.072, 5), (-0.10, 0.054, 4), (-0.16, 0.032, 3), (-0.21, 0.0, 1),
    ]
    for z, rad, cnt in rows:
        if cnt == 1:
            add_ellipsoid(bm, (0, 0, z), (0.040, 0.040, 0.042), p["grape_purple"])
        else:
            for k in range(cnt):
                a = (k / cnt) * math.tau + z * 5.0
                add_ellipsoid(bm, (math.cos(a) * rad, math.sin(a) * rad, z), (0.042, 0.042, 0.044), p["grape_purple"])
    return ("front_3q", (0, 0, 0))


def b_honey_comb_jar(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Ribbed terracotta Hyblaean honey pot brimming with glistening gold honey + beeswax comb
    prof = [(0.11, -0.18), (0.165, -0.08), (0.17, 0.03), (0.135, 0.12), (0.15, 0.155), (0.125, 0.16)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["terracotta"])
    # Glistening golden honey dome & drip
    add_ellipsoid(bm, (0, 0, 0.155), (0.125, 0.125, 0.035), p["honey_gold"])
    add_tube(bm, [(0.06, -0.13, 0.155), (0.07, -0.155, 0.08), (0.06, -0.165, 0.01)], lambda u: 0.018 * (1.0 - u * 0.3), 8, p["honey_gold"])
    # Chunk of golden honeycomb sticking out
    add_box(bm, (-0.04, -0.02, 0.21), (0.11, 0.042, 0.12), p["beeswax"], rot=(0.2, -0.25, 0.3), bevel=0.008)
    return ("front_3q", (0, 0, 0))


def b_dates_walnuts(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Turned wooden dish filled with glossy brown Syrian dates, walnuts & pale almonds
    add_lathe(bm, (0, 0, -0.05), [(0.13, -0.04), (0.22, 0.01), (0.24, 0.055), (0.22, 0.06), (0.14, 0.0)], 24, p["cedar"])
    for x, y, z, rz in [(-0.08, -0.04, 0.04, 0.5), (0.04, -0.07, 0.04, -0.4), (-0.02, 0.04, 0.065, 1.1), (0.09, 0.02, 0.045, 0.2)]:
        add_ellipsoid(bm, (x, y, z), (0.056, 0.028, 0.026), p["oak_dark"], rot=(0.15, 0.1, rz))
    for x, y, z in [(0.08, -0.02, 0.065), (-0.09, 0.06, 0.045), (0.01, -0.01, 0.09)]:
        add_ellipsoid(bm, (x, y, z), (0.044, 0.036, 0.036), p["ash"])
    return ("tabletop", (0, 0, 0))


def b_puls_porridge_bowl(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Rustic terracotta bowl of creamy emmer puls porridge drizzled with green olive oil & herbs
    add_lathe(bm, (0, 0, -0.04), [(0.12, -0.08), (0.21, 0.0), (0.23, 0.09), (0.21, 0.095), (0.14, 0.0)], 24, p["terracotta"])
    add_ellipsoid(bm, (0, 0, 0.072), (0.205, 0.205, 0.038), p["bread_crumb"])
    add_torus(bm, (0, 0, 0.098), 0.095, 0.012, 20, 6, p["olive_green"])
    # Wooden eating spoon resting in bowl
    add_tube(bm, [(0.02, -0.02, 0.09), (0.18, 0.06, 0.19)], 0.012, 8, p["ash"])
    return ("tabletop", (0, 0, 0))


def b_chickpea_stew(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Steaming dark terracotta thermopolium stew bowl rich with amber lentils, sausage slices & bronze ladle
    add_lathe(bm, (0, 0, -0.04), [(0.13, -0.09), (0.22, 0.0), (0.24, 0.10), (0.22, 0.105), (0.14, 0.0)], 24, p["impasto"])
    add_ellipsoid(bm, (0, 0, 0.082), (0.21, 0.21, 0.035), p["meat_roast"])
    for x, y in [(-0.07, -0.03), (0.06, -0.04), (0.0, 0.06), (-0.04, 0.05), (0.08, 0.04)]:
        add_ellipsoid(bm, (x, y, 0.108), (0.030, 0.030, 0.018), p["saffron"])
    for x, y in [(0.02, -0.01), (-0.08, 0.02)]:
        add_ellipsoid(bm, (x, y, 0.112), (0.024, 0.024, 0.016), p["leaf_green"])
    add_tube(bm, [(0.04, 0.02, 0.10), (0.20, 0.08, 0.23)], 0.010, 8, p["bronze"])
    return ("tabletop", (0, 0, 0))


def b_leeks_onions(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Tied market bundle of crisp white-and-green Roman leeks & rosy onions
    for i, (ox, oy, rz) in enumerate([(-0.045, 0.0, 0.08), (0.045, 0.01, -0.08), (0.0, -0.035, 0.02)]):
        add_cyl(bm, (ox, oy, -0.10), 0.034, 0.028, 0.22, 12, p["linen"], rot=(0, rz, 0))
        add_cyl(bm, (ox, oy, 0.11), 0.028, 0.036, 0.22, 12, p["leaf_green"], rot=(0, rz, 0))
    add_torus(bm, (0, -0.01, -0.02), 0.082, 0.012, 16, 6, p["hemp"])
    # Pair of glossy red onions nestled at base
    for ox, oy in [(-0.11, -0.07), (0.11, -0.06)]:
        add_ellipsoid(bm, (ox, oy, -0.16), (0.062, 0.062, 0.056), p["tyrian"])
    return ("front_3q", (0, 28, 0))


def b_cabbage_greens(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Lush layered Roman brassica cabbage head with softly cupped overlapping emerald outer leaves
    add_ellipsoid(bm, (0, 0, 0.03), (0.145, 0.145, 0.135), p["herb_sage"], subdivs=3)
    # Softly cupped outer cabbage leaves embracing the central head
    for k in range(6):
        a = (k / 6.0) * math.tau
        add_ellipsoid(
            bm,
            (math.cos(a) * 0.115, math.sin(a) * 0.115, 0.005),
            (0.085, 0.125, 0.115),
            p["leaf_green"],
            rot=(0.22 * math.sin(a), -0.22 * math.cos(a), a),
            subdivs=3,
        )
    # Crisp pale stem ribs radiating across crown
    for k in range(4):
        a = (k / 4.0) * math.tau + 0.3
        add_tube(bm, [(0, 0, -0.09), (math.cos(a) * 0.135, math.sin(a) * 0.135, -0.01), (math.cos(a) * 0.15, math.sin(a) * 0.15, 0.09)], 0.014, 8, p["linen"])
    return ("tabletop", (0, 0, 0))


def b_egg_basket(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Straw-lined clay bowl holding 7 smooth cream & speckled farm eggs
    add_lathe(bm, (0, 0, -0.06), [(0.13, -0.05), (0.21, 0.01), (0.23, 0.08), (0.21, 0.085), (0.13, 0.0)], 22, p["clay_pale"])
    add_ellipsoid(bm, (0, 0, 0.035), (0.195, 0.195, 0.045), p["straw"])
    eggs = [(0, 0, 0.085), (-0.085, -0.04, 0.068), (0.085, -0.04, 0.068), (-0.05, 0.08, 0.068), (0.06, 0.075, 0.068), (0.0, -0.095, 0.065)]
    for i, (x, y, z) in enumerate(eggs):
        add_ellipsoid(bm, (x, y, z), (0.042, 0.042, 0.056), p["pearl"] if i % 2 == 0 else p["bread_crumb"], rot=(0.45, x * 2.5, y * 2.5))
    return ("tabletop", (0, 0, 0))


def b_roast_fowl(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Golden-brown herb-roasted Roman capon on oak trencher board
    add_box(bm, (0, 0, -0.065), (0.42, 0.28, 0.030), p["oak"], bevel=0.008)
    add_ellipsoid(bm, (0.0, 0, 0.035), (0.165, 0.12, 0.095), p["bread_crust"], subdivs=3)
    # Paired roasted drumsticks sticking out
    for sy in (-0.085, 0.085):
        add_ellipsoid(bm, (0.10, sy, 0.04), (0.088, 0.045, 0.042), p["meat_roast"], rot=(0, -0.25, sy * 2.4))
        add_cyl(bm, (0.19, sy * 1.15, 0.06), 0.014, 0.012, 0.075, 10, p["bone"], rot=(0, math.pi * 0.5 - 0.25, sy * 2.0))
    return ("tabletop", (0, 0, 0))


def b_wheat_sheaf(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Tied golden harvested emmer wheat sheaf flaring cleanly at top and bottom
    add_lathe(
        bm, (0, 0, 0),
        [(0.15, -0.34), (0.11, -0.16), (0.068, -0.02), (0.095, 0.14), (0.165, 0.30), (0.11, 0.36), (0.002, 0.38)],
        16, p["straw"], smooth=False,
    )
    add_torus(bm, (0, 0, -0.02), 0.074, 0.016, 16, 6, p["madder"])
    # Individual plump golden grain heads crowning top
    for k in range(9):
        a = (k / 9.0) * math.tau
        add_ellipsoid(bm, (math.cos(a) * 0.10, math.sin(a) * 0.10, 0.30), (0.028, 0.028, 0.085), p["saffron"], rot=(math.sin(a) * 0.32, -math.cos(a) * 0.32, 0))
    return ("upright_tall", (0, 14, 0))


def b_flour_sack(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Plump tied linen sack rolled open at mouth showing mound of snow-white siligo wheat flour
    add_lathe(
        bm, (0, 0, -0.02),
        [(0.15, -0.22), (0.21, -0.12), (0.20, 0.04), (0.15, 0.14), (0.165, 0.175), (0.135, 0.17)],
        20, p["linen"],
    )
    add_torus(bm, (0, 0, 0.11), 0.158, 0.014, 20, 6, p["hemp"])
    add_ellipsoid(bm, (0, 0, 0.165), (0.135, 0.135, 0.058), p["salt_white"])
    return ("front_3q", (0, 0, 0))


# ============================================================================
# 5. DRINK, WINE & VESSELS (18 items)
# ============================================================================

def b_falernian_amphora(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iconic tall Dressel 1 / Campanian pointed wine amphora with twin vertical handles & plaster seal
    prof = [
        (0.002, -0.44), (0.026, -0.36), (0.078, -0.22), (0.145, -0.04),
        (0.152, 0.09), (0.120, 0.17), (0.056, 0.21), (0.054, 0.34), (0.072, 0.365), (0.048, 0.365),
    ]
    add_lathe(bm, (0, 0, 0), prof, 24, p["terracotta"])
    for s in (-1.0, 1.0):
        add_tube(bm, [(s * 0.056, 0, 0.33), (s * 0.132, 0, 0.31), (s * 0.135, 0, 0.17), (s * 0.112, 0, 0.14)], 0.018, 10, p["terracotta"])
    # Crimson wax/plaster vintage stopper
    add_cyl(bm, (0, 0, 0.382), 0.046, 0.040, 0.044, 16, p["wax_red"])
    return ("upright_tall", (0, 0, 0))


def b_sabine_wine_jug(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Pinched-lip terracotta oenochoe table wine pitcher with single graceful arched handle
    prof = [
        (0.095, -0.24), (0.088, -0.21), (0.155, -0.06), (0.152, 0.06),
        (0.068, 0.16), (0.062, 0.24), (0.092, 0.28), (0.076, 0.28),
    ]
    add_lathe(bm, (0, 0, 0), prof, 24, p["clay_pale"])
    # Painted madder shoulder band
    add_torus(bm, (0, 0, 0.06), 0.154, 0.010, 24, 6, p["madder"])
    add_tube(bm, [(0.065, 0, 0.26), (0.175, 0, 0.29), (0.195, 0, 0.14), (0.145, 0, 0.03)], 0.017, 10, p["terracotta"])
    return ("upright_tall", (0, 0, 0))


def b_mulsum_flask(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Fluted glowing amber blown-glass spiced honey-wine decanter with cork & ribbon
    prof = [
        (0.095, -0.22), (0.155, -0.10), (0.158, 0.02), (0.095, 0.11),
        (0.044, 0.16), (0.042, 0.26), (0.068, 0.285), (0.040, 0.285),
    ]
    add_lathe(bm, (0, 0, 0), prof, 24, p["glass_amber"])
    add_ellipsoid(bm, (0, 0, -0.05), (0.125, 0.125, 0.11), p["honey_gold"])
    add_cyl(bm, (0, 0, 0.305), 0.035, 0.042, 0.052, 14, p["oak"])
    add_torus(bm, (0, 0, 0.20), 0.048, 0.010, 16, 6, p["madder_bright"])
    return ("upright_tall", (0, 0, 0))


def b_posca_canteen(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Stitched circular ox-hide legionary marching canteen with wooden spout & strap
    add_ellipsoid(bm, (0, 0, -0.02), (0.185, 0.088, 0.185), p["leather"], subdivs=3)
    add_torus(bm, (0, 0, -0.02), 0.184, 0.016, 24, 8, p["leather_dark"], rot=(math.pi * 0.5, 0, 0))
    add_cyl(bm, (0, 0, 0.185), 0.034, 0.038, 0.072, 14, p["oak"])
    add_cyl(bm, (0, 0, 0.232), 0.026, 0.030, 0.032, 12, p["ash"])
    # Brass shoulder rings + strap arch
    add_tube(bm, [(-0.185, 0, 0.04), (-0.16, 0, 0.22), (0.0, 0, 0.28), (0.16, 0, 0.22), (0.185, 0, 0.04)], 0.011, 8, p["leather_dark"])
    return ("front_3q", (0, 0, 0))


def b_wine_goblet(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Chased silver Roman two-handled Scyphus banquet wine chalice brimming with ruby wine
    prof = [
        (0.11, -0.22), (0.10, -0.19), (0.035, -0.14), (0.032, -0.04),
        (0.068, 0.02), (0.155, 0.09), (0.168, 0.20), (0.155, 0.205), (0.135, 0.08),
    ]
    add_lathe(bm, (0, 0, 0), prof, 28, p["silver"])
    # Ruby wine surface inside cup
    add_cyl(bm, (0, 0, 0.165), 0.148, 0.152, 0.022, 24, p["wine_ruby"])
    # Twin elegant ring handles & gilt rim
    add_torus(bm, (0, 0, 0.20), 0.162, 0.010, 28, 6, p["gold"])
    for s in (-1.0, 1.0):
        add_torus(bm, (s * 0.19, 0, 0.13), 0.056, 0.014, 18, 8, p["silver"], rot=(math.pi * 0.5, 0, 0))
    return ("upright_tall", (0, 0, 0))


def b_samian_bowl(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Glossy coral-red Terra Sigillata Arretine molded footed bowl with relief band
    prof = [
        (0.10, -0.14), (0.095, -0.10), (0.18, -0.04), (0.225, 0.04),
        (0.232, 0.12), (0.215, 0.125), (0.195, 0.04), (0.09, -0.05),
    ]
    add_lathe(bm, (0, 0, 0), prof, 28, p["samian"])
    add_torus(bm, (0, 0, 0.055), 0.226, 0.010, 28, 6, p["madder_bright"])
    for k in range(12):
        a = (k / 12.0) * math.tau
        add_ellipsoid(bm, (math.cos(a) * 0.22, math.sin(a) * 0.22, 0.015), (0.018, 0.018, 0.022), p["madder_bright"])
    return ("tabletop", (0, 0, 0))


def b_olive_oil_amphora(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iconic globular Spanish Baetican Dressel 20 olive-oil amphora
    prof = [
        (0.002, -0.32), (0.045, -0.28), (0.185, -0.15), (0.235, -0.01),
        (0.215, 0.12), (0.135, 0.20), (0.072, 0.24), (0.076, 0.30), (0.098, 0.32), (0.068, 0.32),
    ]
    add_lathe(bm, (0, 0, 0), prof, 26, p["clay_pale"])
    for s in (-1.0, 1.0):
        add_tube(bm, [(s * 0.075, 0, 0.28), (s * 0.16, 0, 0.26), (s * 0.175, 0, 0.15)], 0.022, 10, p["clay_pale"])
    # Olive branch painted stamp on belly
    add_leaf(bm, (0, -0.232, -0.01), 0.10, 0.045, p["olive_green"], rot=(0.2, 0.4, 0))
    return ("front_3q", (0, 0, 0))


def b_oil_cruet(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Slender pale sea-green blown-glass Roman unguentarium oil flask
    prof = [
        (0.115, -0.22), (0.125, -0.18), (0.095, -0.08), (0.036, 0.02),
        (0.032, 0.22), (0.062, 0.25), (0.030, 0.25),
    ]
    add_lathe(bm, (0, 0, 0), prof, 24, p["glass_sea"])
    add_cyl(bm, (0, 0, -0.16), 0.098, 0.078, 0.085, 20, p["honey_gold"])
    add_cyl(bm, (0, 0, 0.268), 0.026, 0.032, 0.042, 12, p["oak"])
    return ("upright_tall", (0, 0, 0))


def b_water_hydria(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Three-handled painted terracotta fountain water jar (two side carry handles + rear pour handle)
    prof = [
        (0.11, -0.28), (0.16, -0.14), (0.20, 0.02), (0.185, 0.12),
        (0.082, 0.19), (0.076, 0.28), (0.115, 0.31), (0.085, 0.31),
    ]
    add_lathe(bm, (0, 0, 0), prof, 26, p["terracotta"])
    add_torus(bm, (0, 0, 0.08), 0.196, 0.010, 26, 6, p["woad"])
    # Twin horizontal side handles
    for s in (-1.0, 1.0):
        add_torus(bm, (s * 0.21, 0, 0.03), 0.046, 0.016, 16, 8, p["terracotta"], rot=(0.35, 0, 0))
    # Rear vertical pouring handle
    add_tube(bm, [(0, 0.08, 0.28), (0, 0.18, 0.27), (0, 0.19, 0.13)], 0.017, 8, p["terracotta"])
    return ("upright_tall", (0, 0, 0))


def b_bronze_situla(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Riveted bronze wine-mixing bucket with arched swing bail handle
    prof = [(0.13, -0.20), (0.175, 0.02), (0.195, 0.14), (0.178, 0.145), (0.16, 0.02)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["bronze"])
    add_torus(bm, (0, 0, 0.14), 0.192, 0.014, 24, 8, p["gold"])
    add_torus(bm, (0, 0, -0.18), 0.135, 0.012, 24, 6, p["bronze_dark"])
    # Arched swing handle
    add_tube(
        bm,
        [(-0.195, 0, 0.14), (-0.17, 0, 0.28), (0.0, 0, 0.34), (0.17, 0, 0.28), (0.195, 0, 0.14)],
        0.013, 10, p["gold"],
    )
    return ("front_3q", (0, 0, 0))


def b_ceramic_dolium(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Heavy wide-bellied ribbed granary/cellar terracotta storage dolium with thick flat collar lip
    prof = [
        (0.13, -0.28), (0.24, -0.14), (0.28, 0.02), (0.24, 0.17),
        (0.16, 0.24), (0.20, 0.28), (0.15, 0.285), (0.13, 0.24),
    ]
    add_lathe(bm, (0, 0, 0), prof, 26, p["terracotta"])
    for z, r in [(-0.08, 0.265), (0.08, 0.272)]:
        add_torus(bm, (0, 0, z), r, 0.012, 26, 6, p["clay_pale"])
    return ("front_3q", (0, 0, 0))


def b_oak_wine_barrel(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Iron-hooped staved Gallic oak wine cask with wooden bung stopper
    prof = [(0.15, -0.24), (0.185, -0.12), (0.198, 0.0), (0.185, 0.12), (0.15, 0.24)]
    add_lathe(bm, (0, 0, 0), prof, 18, p["oak"], smooth=False)
    for z, r in [(-0.20, 0.162), (-0.11, 0.188), (0.11, 0.188), (0.20, 0.162)]:
        add_torus(bm, (0, 0, z), r, 0.011, 20, 6, p["iron_dark"])
    add_cyl(bm, (0, -0.202, 0.0), 0.022, 0.026, 0.036, 12, p["ash"], rot=(math.pi * 0.5, 0, 0))
    return ("front_3q", (0, 0, 0))


def b_wooden_tankard(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Bound oak tavern drinking mug with brass bands and chunky carved handle
    add_cyl(bm, (0, 0, 0), 0.135, 0.118, 0.28, 16, p["oak"], smooth=False)
    add_torus(bm, (0, 0, -0.10), 0.133, 0.011, 18, 6, p["bronze"])
    add_torus(bm, (0, 0, 0.095), 0.123, 0.011, 18, 6, p["bronze"])
    add_cyl(bm, (0, 0, 0.128), 0.108, 0.108, 0.020, 18, p["wine_ruby"])
    add_tube(bm, [(0.12, 0, 0.09), (0.21, 0, 0.08), (0.21, 0, -0.08), (0.13, 0, -0.09)], 0.020, 8, p["oak_dark"])
    return ("front_3q", (0, 0, 0))


def b_cooking_olla(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Soot-kissed domestic clay stewing pot with knobbed fitted terracotta lid
    prof = [(0.12, -0.18), (0.20, -0.06), (0.21, 0.04), (0.16, 0.12), (0.185, 0.145), (0.15, 0.15)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["impasto"])
    # Domed lid slightly tilted
    add_lathe(bm, (0.01, 0, 0.155), [(0.175, 0.0), (0.12, 0.045), (0.045, 0.075), (0.042, 0.105), (0.002, 0.11)], 22, p["terracotta"], rot=(0.08, -0.12, 0))
    return ("front_3q", (0, 0, 0))


def b_mortarium_bowl(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Heavy broad-rimmed gritted clay Roman culinary mortarium with pouring lip & wooden pestle
    prof = [(0.14, -0.10), (0.21, -0.02), (0.24, 0.06), (0.275, 0.065), (0.265, 0.04), (0.20, 0.045), (0.15, -0.04)]
    add_lathe(bm, (0, 0, 0), prof, 26, p["clay_pale"])
    # Pouring spout groove on front (-Y)
    add_box(bm, (0, -0.255, 0.06), (0.065, 0.075, 0.036), p["clay_pale"], bevel=0.008)
    # Angled stone pestle resting inside
    add_cyl(bm, (0.06, 0.02, 0.10), 0.038, 0.026, 0.28, 14, p["travertine"], rot=(0.35, -0.58, 0.2))
    return ("tabletop", (0, 0, 0))


def b_impasto_pitcher(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Archaic Iron Age hand-coiled dark burnished impasto clay jug with incised chevron collar
    prof = [(0.11, -0.22), (0.185, -0.08), (0.175, 0.05), (0.092, 0.15), (0.105, 0.22), (0.125, 0.25), (0.095, 0.25)]
    add_lathe(bm, (0, 0, 0), prof, 18, p["impasto"], smooth=False)
    add_torus(bm, (0, 0, 0.14), 0.10, 0.014, 18, 6, p["oak"])
    add_tube(bm, [(0.105, 0, 0.22), (0.20, 0, 0.20), (0.19, 0, 0.02)], 0.022, 8, p["impasto"])
    return ("front_3q", (0, 0, 0))


def b_blown_glass_beaker(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Translucent turquoise Alexandrian footed blown-glass drinking beaker with pinched decorative bosses
    prof = [(0.095, -0.20), (0.065, -0.15), (0.115, -0.06), (0.135, 0.12), (0.142, 0.22), (0.130, 0.22), (0.115, 0.0)]
    add_lathe(bm, (0, 0, 0), prof, 26, p["glass_sea"])
    for k in range(8):
        a = (k / 8.0) * math.tau
        add_ellipsoid(bm, (math.cos(a) * 0.132, math.sin(a) * 0.132, 0.04), (0.018, 0.018, 0.028), p["glass_sea"])
    return ("upright_tall", (0, 0, 0))


def b_pewter_flagon(bm: bmesh.types.BMesh, p: dict[str, int]) -> BuilderResult:
    # Tall Medieval Roman osteria pewter wine flagon with hinged dome lid & thumb-lever
    prof = [(0.13, -0.26), (0.145, -0.16), (0.125, 0.06), (0.092, 0.18), (0.110, 0.23), (0.090, 0.24)]
    add_lathe(bm, (0, 0, 0), prof, 24, p["pewter"])
    # Hinged domed lid & finial
    add_lathe(bm, (0, 0, 0.24), [(0.105, 0), (0.088, 0.045), (0.032, 0.085), (0.002, 0.10)], 22, p["silver"])
    # Pouring spout (-X) & S-handle (+X)
    add_box(bm, (-0.11, 0, 0.19), (0.065, 0.042, 0.075), p["pewter"], rot=(0, -0.45, 0), bevel=0.008)
    add_tube(bm, [(0.095, 0, 0.22), (0.20, 0, 0.20), (0.19, 0, -0.04), (0.14, 0, -0.16)], 0.018, 10, p["pewter"])
    return ("upright_tall", (0, 0, 0))


# ============================================================================
# EXPORTED BUILDER REGISTRY (46 items)
# ============================================================================

FOOD_DRINK_BUILDERS: dict[str, BuilderFn] = {
    # Food, Bread & Provisions (28)
    "bread": b_bread,
    "spelt_cake": b_spelt_cake,
    "hard_tack_buccellatum": b_hard_tack_buccellatum,
    "sesame_bread_roll": b_sesame_bread_roll,
    "lucanian_sausage": b_lucanian_sausage,
    "salted_ham": b_salted_ham,
    "roasted_boar_haunch": b_roasted_boar_haunch,
    "grilled_dormice": b_grilled_dormice,
    "tiber_mullet": b_tiber_mullet,
    "salted_mackerel": b_salted_mackerel,
    "oysters_lucrine": b_oysters_lucrine,
    "garum_bottle": b_garum_bottle,
    "pecorino_cheese": b_pecorino_cheese,
    "pressed_olives": b_pressed_olives,
    "fresh_figs": b_fresh_figs,
    "pomegranates": b_pomegranates,
    "orchard_apples": b_orchard_apples,
    "grapes_cluster": b_grapes_cluster,
    "honey_comb_jar": b_honey_comb_jar,
    "dates_walnuts": b_dates_walnuts,
    "puls_porridge_bowl": b_puls_porridge_bowl,
    "chickpea_stew": b_chickpea_stew,
    "leeks_onions": b_leeks_onions,
    "cabbage_greens": b_cabbage_greens,
    "egg_basket": b_egg_basket,
    "roast_fowl": b_roast_fowl,
    "wheat_sheaf": b_wheat_sheaf,
    "flour_sack": b_flour_sack,
    # Drink, Wine & Vessels (18)
    "falernian_amphora": b_falernian_amphora,
    "sabine_wine_jug": b_sabine_wine_jug,
    "mulsum_flask": b_mulsum_flask,
    "posca_canteen": b_posca_canteen,
    "wine_goblet": b_wine_goblet,
    "samian_bowl": b_samian_bowl,
    "olive_oil_amphora": b_olive_oil_amphora,
    "oil_cruet": b_oil_cruet,
    "water_hydria": b_water_hydria,
    "bronze_situla": b_bronze_situla,
    "ceramic_dolium": b_ceramic_dolium,
    "oak_wine_barrel": b_oak_wine_barrel,
    "wooden_tankard": b_wooden_tankard,
    "cooking_olla": b_cooking_olla,
    "mortarium_bowl": b_mortarium_bowl,
    "impasto_pitcher": b_impasto_pitcher,
    "blown_glass_beaker": b_blown_glass_beaker,
    "pewter_flagon": b_pewter_flagon,
}
