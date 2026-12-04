"""Procedural Blender 5.0 Tiny Glade Roman Flora, Moss, Ivy, Flowers & Environment Forge.

Generates ultra-detailed, multi-material Tiny Glade `.glb` nature & environment assets directly
into `public/worlds/cities/props/` using BMesh procedural geometry (beveled stone blocks,
3D V-folded cordate Hedera ivy on crooked woody runners, 3D bryophyte moss cushions, curved
multi-segment meadow grass tufts, lavender/chamomile/poppy wildflowers, Tiber cattail reeds,
layered Mediterranean rosemary/oleander shrubs, woven wattle hurdles & mossy travertine rocks).

Material naming contract consumed by `propLayer.ts` & `tinyGladeCityMaterials.ts`:
  - `foliage_*` : luminous translucent leaves/petals/grass blades with wind sway, skip Contact-AO halo
  - `moss_*`    : 3D chartreuse-emerald bryophyte velvet shading
  - `water_*`   : serene cerulean-jade pool sheen
  - `lamp_*`    : warm Dusk ember / brazier glow

Strictly zero try/except blocks (fail-fast validation only).
"""

from __future__ import annotations

import math
import os
import pathlib
import random
import sys
from typing import Sequence

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ROOT = pathlib.Path("/Users/lrh/Projects/citygen")
KIT_DIR = ROOT / ".agents/skills/tiny-glade-blender-kit/scripts"
OUT_DIR = ROOT / "public/worlds/cities/props"

if str(KIT_DIR) not in sys.path:
    sys.path.insert(0, str(KIT_DIR))

import tg_mesh_kit as tg


def make_clean_forge_scene(name: str = "RomanPropForge") -> tuple[bpy.types.Scene, bpy.types.Collection]:
    """Creates or resets a dedicated Blender scene so the user's open study scene is untouched."""
    existing = bpy.data.scenes.get(name)
    if existing is not None:
        bpy.data.scenes.remove(existing, do_unlink=True)
    scn = bpy.data.scenes.new(name)
    bpy.context.window.scene = scn
    scn.render.engine = "BLENDER_EEVEE" if bpy.app.version >= (5, 0, 0) else "BLENDER_EEVEE_NEXT"
    col = bpy.data.collections.new("ForgeAsset")
    scn.collection.children.link(col)
    return scn, col


def clear_collection(col: bpy.types.Collection) -> None:
    """Removes all objects & unused meshes inside the active forge collection."""
    for obj in list(col.objects):
        data = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if data is not None and data.users == 0 and isinstance(data, bpy.types.Mesh):
            bpy.data.meshes.remove(data)


def make_pbr_mat(name: str, hex_col: str, rough: float = 0.88, metal: float = 0.0) -> bpy.types.Material:
    """Reuses or creates a matte gouache Principled BSDF material."""
    old = bpy.data.materials.get(name)
    if old is not None:
        return old
    return tg.make_mat(name, hex_col, rough=rough, metal=metal)


def build_palette() -> dict[str, bpy.types.Material]:
    """Canonical Tiny Glade Mediterranean Roman gouache material library."""
    return {
        # Foliage (aGlow = -1.0 in propLayer.ts)
        "foliage_olive_dark": make_pbr_mat("foliage_olive_dark", "#345429", 0.90),
        "foliage_olive_mid": make_pbr_mat("foliage_olive_mid", "#4e7334", 0.89),
        "foliage_olive_lit": make_pbr_mat("foliage_olive_lit", "#769844", 0.87),
        "foliage_sage_mid": make_pbr_mat("foliage_sage_mid", "#7b8e58", 0.90),
        "foliage_sage_lit": make_pbr_mat("foliage_sage_lit", "#9fae74", 0.88),
        "foliage_grass_deep": make_pbr_mat("foliage_grass_deep", "#48742c", 0.89),
        "foliage_grass_mid": make_pbr_mat("foliage_grass_mid", "#6e9839", 0.88),
        "foliage_grass_gold": make_pbr_mat("foliage_grass_gold", "#9cb448", 0.87),
        "foliage_straw_warm": make_pbr_mat("foliage_straw_warm", "#c2aa5e", 0.91),
        "foliage_straw_pale": make_pbr_mat("foliage_straw_pale", "#d8c47e", 0.91),
        "foliage_ivy_deep": make_pbr_mat("foliage_ivy_deep", "#2f5327", 0.86),
        "foliage_ivy_mid": make_pbr_mat("foliage_ivy_mid", "#4c7432", 0.85),
        "foliage_ivy_tip": make_pbr_mat("foliage_ivy_tip", "#7da043", 0.84),
        "foliage_reed_green": make_pbr_mat("foliage_reed_green", "#5a7c3a", 0.89),
        "foliage_reed_gold": make_pbr_mat("foliage_reed_gold", "#a49a52", 0.90),
        "foliage_blossom_lavender": make_pbr_mat("foliage_blossom_lavender", "#966be0", 0.84),
        "foliage_blossom_lilac": make_pbr_mat("foliage_blossom_lilac", "#b68cf0", 0.84),
        "foliage_blossom_rose": make_pbr_mat("foliage_blossom_rose", "#e07a8d", 0.84),
        "foliage_blossom_coral": make_pbr_mat("foliage_blossom_coral", "#e37e6b", 0.84),
        "foliage_blossom_cream": make_pbr_mat("foliage_blossom_cream", "#f8eed9", 0.85),
        "foliage_blossom_gold": make_pbr_mat("foliage_blossom_gold", "#f2c249", 0.84),
        "foliage_poppy_red": make_pbr_mat("foliage_poppy_red", "#d44638", 0.83),
        "foliage_poppy_crimson": make_pbr_mat("foliage_poppy_crimson", "#b5332b", 0.84),
        "foliage_poppy_center": make_pbr_mat("foliage_poppy_center", "#2d1d24", 0.92),
        # 3D Bryophyte Moss (aGlow = -2.0 in propLayer.ts)
        "moss_deep": make_pbr_mat("moss_deep", "#355a24", 0.94),
        "moss_mid": make_pbr_mat("moss_mid", "#56822d", 0.93),
        "moss_gold": make_pbr_mat("moss_gold", "#83a63b", 0.92),
        # Wood, Bark & Reed Spikes
        "bark_dark": make_pbr_mat("bark_dark", "#4b3828", 0.93),
        "bark_warm": make_pbr_mat("bark_warm", "#684e38", 0.92),
        "twig_ivy": make_pbr_mat("twig_ivy", "#3f2e22", 0.93),
        "wattle_hazel": make_pbr_mat("wattle_hazel", "#866747", 0.91),
        "wattle_pale": make_pbr_mat("wattle_pale", "#a07e57", 0.90),
        "cattail_brown": make_pbr_mat("cattail_brown", "#5d3b26", 0.94),
        # Travertine, Tufa & Limestone Rocks/Walls
        "stone_travertine": make_pbr_mat("stone_travertine", "#e3d6bc", 0.89),
        "stone_honey": make_pbr_mat("stone_honey", "#d8c29d", 0.90),
        "stone_tufa": make_pbr_mat("stone_tufa", "#c9a787", 0.91),
        "stone_dove": make_pbr_mat("stone_dove", "#bab3a5", 0.90),
        "stone_field": make_pbr_mat("stone_field", "#a69c87", 0.92),
        "stone_mortar": make_pbr_mat("stone_mortar", "#847560", 0.96),
        "soil_dark": make_pbr_mat("soil_dark", "#54402f", 0.96),
    }


def export_collection_glb(col: bpy.types.Collection, glb_path: pathlib.Path) -> int:
    """Exports ONLY mesh objects in `col` to a Y-up GLB preserving smooth/flat normals."""
    bpy.ops.object.select_all(action="DESELECT")
    tri_count = 0
    for obj in col.objects:
        if obj.type == "MESH":
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            for poly in obj.data.polygons:
                tri_count += max(1, len(poly.vertices) - 2)
    glb_path.parent.mkdir(parents=True, exist_ok=True)
    gltf_props = bpy.ops.export_scene.gltf.get_rna_type().properties
    kwargs = {
        "filepath": str(glb_path),
        "export_format": "GLB",
        "use_selection": True,
        "export_apply": True,
        "export_yup": True,
        "export_normals": True,
        "export_materials": "EXPORT",
    }
    if "use_active_scene" in gltf_props:
        kwargs["use_active_scene"] = True
    if "export_vertex_color" in gltf_props:
        kwargs["export_vertex_color"] = "NONE"
    bpy.ops.export_scene.gltf(**kwargs)
    return tri_count


def bm_add_tube(
    bm: bmesh.types.BMesh,
    pts: Sequence[Vector],
    radii: Sequence[float],
    sides: int,
    mat_idx: int,
    cap_top: bool = True,
) -> None:
    """Sweeps a tapered organic multi-segment cylinder along `pts`."""
    assert len(pts) >= 2 and len(pts) == len(radii)
    rings: list[list[bmesh.types.BMVert]] = []
    for k, p in enumerate(pts):
        if k == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif k == len(pts) - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[k + 1] - pts[k - 1]).normalized()
        if tangent.length < 1e-6:
            tangent = Vector((0.0, 0.0, 1.0))
        ref = Vector((0.0, 0.0, 1.0)) if abs(tangent.z) < 0.9 else Vector((1.0, 0.0, 0.0))
        u = tangent.cross(ref).normalized()
        v = tangent.cross(u).normalized()
        r = radii[k]
        ring: list[bmesh.types.BMVert] = []
        for i in range(sides):
            ang = (i / sides) * math.tau
            pos = p + u * (math.cos(ang) * r) + v * (math.sin(ang) * r)
            ring.append(bm.verts.new(pos))
        rings.append(ring)
    for k in range(len(rings) - 1):
        ra, rb = rings[k], rings[k + 1]
        for i in range(sides):
            j = (i + 1) % sides
            f = bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
            f.material_index = mat_idx
            f.smooth = True
    if cap_top:
        tip_v = bm.verts.new(pts[-1] + (pts[-1] - pts[-2]).normalized() * radii[-1] * 0.6)
        top_r = rings[-1]
        for i in range(sides):
            j = (i + 1) % sides
            f = bm.faces.new((top_r[i], top_r[j], tip_v))
            f.material_index = mat_idx
            f.smooth = True


def bm_add_blade(
    bm: bmesh.types.BMesh,
    root: Vector,
    yaw: float,
    height: float,
    arch: float,
    width: float,
    mat_idx: int,
    tilt_twist: float = 0.0,
) -> None:
    """Adds a 4-tier gracefully arched grass or reed blade (7 triangles, smooth normals)."""
    dx, dy = math.cos(yaw), math.sin(yaw)
    sx, sy = -dy, dx
    tiers = [
        (0.00, 1.00, 0.00),
        (0.30, 0.84, 0.16),
        (0.62, 0.54, 0.48),
        (0.86, 0.24, 0.80),
    ]
    rows: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert]] = []
    for h_f, w_f, b_f in tiers:
        hw = width * 0.5 * w_f
        tw = tilt_twist * h_f
        cx = root.x + dx * arch * b_f
        cy = root.y + dy * arch * b_f
        cz = root.z + height * h_f
        v_l = bm.verts.new((cx - sx * hw, cy - sy * hw, cz + tw))
        v_r = bm.verts.new((cx + sx * hw, cy + sy * hw, cz - tw))
        rows.append((v_l, v_r))
    apex = bm.verts.new((root.x + dx * arch, root.y + dy * arch, root.z + height))
    for k in range(len(rows) - 1):
        a0, a1 = rows[k]
        b0, b1 = rows[k + 1]
        f = bm.faces.new((a0, a1, b1, b0))
        f.material_index = mat_idx
        f.smooth = True
    f_tip = bm.faces.new((rows[-1][0], rows[-1][1], apex))
    f_tip.material_index = mat_idx
    f_tip.smooth = True


def bm_add_cordate_leaf(
    bm: bmesh.types.BMesh,
    petiole: Vector,
    dir_v: Vector,
    normal_v: Vector,
    size: float,
    mat_idx: int,
    three_lobed: bool = True,
) -> None:
    """Adds a sculpted 3D V-folded leaf (3-lobed cordate Hedera or elliptic Mediterranean leaf)."""
    d = dir_v.normalized()
    n = (normal_v - d * normal_v.dot(d))
    if n.length < 1e-6:
        n = Vector((0.0, 0.0, 1.0)) if abs(d.z) < 0.9 else Vector((1.0, 0.0, 0.0))
        n = (n - d * n.dot(d))
    n.normalize()
    r = d.cross(n).normalized()
    if three_lobed:
        pts_local = [
            (0.00, 0.00, 0.00),   # 0 petiole
            (-0.34, -0.06, 0.03), # 1 left basal
            (0.34, -0.06, 0.03),  # 2 right basal
            (0.00, 0.34, -0.04),  # 3 midrib fold
            (-0.52, 0.36, 0.05),  # 4 left lobe
            (0.52, 0.36, 0.05),   # 5 right lobe
            (-0.28, 0.58, 0.02),  # 6 left sinus
            (0.28, 0.58, 0.02),   # 7 right sinus
            (0.00, 0.68, -0.02),  # 8 upper midrib
            (0.00, 1.00, -0.06),  # 9 tip
        ]
        tris = [
            (0, 2, 3), (3, 2, 5), (3, 5, 7), (3, 7, 8), (8, 7, 9),
            (0, 3, 1), (3, 4, 1), (3, 6, 4), (3, 8, 6), (8, 9, 6),
        ]
    else:
        pts_local = [
            (0.00, 0.00, 0.00),   # 0 base
            (-0.28, 0.28, 0.04),  # 1 left lower
            (0.28, 0.28, 0.04),   # 2 right lower
            (0.00, 0.48, -0.03),  # 3 midrib
            (-0.24, 0.72, 0.03),  # 4 left upper
            (0.24, 0.72, 0.03),   # 5 right upper
            (0.00, 1.00, -0.05),  # 6 tip
        ]
        tris = [
            (0, 2, 3), (3, 2, 5), (3, 5, 6),
            (0, 3, 1), (3, 4, 1), (3, 6, 4),
        ]
    verts = [bm.verts.new(petiole + r * (lx * size) + d * (ly * size) + n * (lz * size)) for lx, ly, lz in pts_local]
    for ia, ib, ic in tris:
        f = bm.faces.new((verts[ia], verts[ib], verts[ic]))
        f.material_index = mat_idx
        f.smooth = True


def bm_add_cupped_blossom(
    bm: bmesh.types.BMesh,
    center: Vector,
    normal_v: Vector,
    radius: float,
    petal_count: int,
    petal_mat: int,
    center_mat: int,
    cup_depth: float = 0.28,
    spin: float = 0.0,
) -> None:
    """Adds a sculpted 3D multi-petal cupped flower with a domed golden/dark pollen center."""
    n = normal_v.normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(n.z) < 0.9 else Vector((1.0, 0.0, 0.0))
    u = n.cross(ref).normalized()
    v = n.cross(u).normalized()

    # Stamen dome button
    apex = bm.verts.new(center + n * (radius * 0.28))
    ring_c = []
    for k in range(max(5, petal_count)):
        ang = spin + (k / max(5, petal_count)) * math.tau
        p = center + (u * math.cos(ang) + v * math.sin(ang)) * (radius * 0.26) + n * (radius * 0.08)
        ring_c.append(bm.verts.new(p))
    for k in range(len(ring_c)):
        f = bm.faces.new((apex, ring_c[k], ring_c[(k + 1) % len(ring_c)]))
        f.material_index = center_mat
        f.smooth = True

    # Cupped petals
    for k in range(petal_count):
        ang = spin + (k / petal_count) * math.tau
        d_ang = math.tau / (petal_count * 2.35)
        p0 = bm.verts.new(center + (u * math.cos(ang) + v * math.sin(ang)) * (radius * 0.16) + n * (radius * 0.04))
        p_l = bm.verts.new(center + (u * math.cos(ang - d_ang) + v * math.sin(ang - d_ang)) * (radius * 0.72) + n * (radius * cup_depth))
        p_r = bm.verts.new(center + (u * math.cos(ang + d_ang) + v * math.sin(ang + d_ang)) * (radius * 0.72) + n * (radius * cup_depth))
        p_t = bm.verts.new(center + (u * math.cos(ang) + v * math.sin(ang)) * radius + n * (radius * cup_depth * 0.85))
        f1 = bm.faces.new((p0, p_l, p_t, p_r))
        f1.material_index = petal_mat
        f1.smooth = True


def bm_add_moss_pillow(
    bm: bmesh.types.BMesh,
    center: Vector,
    rx: float,
    ry: float,
    rz: float,
    mat_idx: int,
    rng: random.Random,
    subdiv: int = 2,
) -> None:
    """Adds a plump bumpy 3D bryophyte moss dome with flat grounded base."""
    ret = bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    vs = ret["verts"]
    fs = list({f for v in vs for f in v.link_faces})
    for v in vs:
        co = v.co
        bump = 0.88 + 0.24 * (0.5 + 0.5 * math.sin(co.x * 5.7 + co.y * 4.3 + rng.random() * 0.8))
        z_s = co.z if co.z >= 0.0 else co.z * 0.22
        v.co = Vector((
            center.x + co.x * rx * bump,
            center.y + co.y * ry * bump,
            center.z + z_s * rz * bump,
        ))
    for f in fs:
        f.material_index = mat_idx
        f.smooth = True


def bm_add_beveled_stone(
    bm: bmesh.types.BMesh,
    center: Vector,
    size: tuple[float, float, float],
    rot_euler: tuple[float, float, float],
    bevel: float,
    mat_idx: int,
    rng: random.Random,
    jitter: float = 0.025,
) -> None:
    """Adds a chiseled beveled stone block (crisp facets, zero self-intersection)."""
    ret = bmesh.ops.create_cube(bm, size=1.0)
    vs = ret["verts"]
    fs = list({f for v in vs for f in v.link_faces})
    es = list({e for f in fs for e in f.edges})
    rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    sx, sy, sz = size
    for v in vs:
        v.co = Vector((
            v.co.x * sx * (1.0 + rng.uniform(-jitter, jitter)),
            v.co.y * sy * (1.0 + rng.uniform(-jitter, jitter)),
            v.co.z * sz * (1.0 + rng.uniform(-jitter, jitter)),
        ))
    b_amt = min(bevel, min(sx, sy, sz) * 0.28)
    if b_amt > 0.002:
        bev = bmesh.ops.bevel(
            bm,
            geom=es,
            offset=b_amt,
            segments=1,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
        all_vs = [v for v in (set(vs) | set(bev["verts"])) if v.is_valid]
        all_fs = list({f for v in all_vs for f in v.link_faces if f.is_valid})
    else:
        all_vs = vs
        all_fs = fs
    for v in all_vs:
        v.co = center + (rot_m @ v.co)
    for f in all_fs:
        f.material_index = mat_idx
        f.smooth = False


def link_bm(name: str, bm: bmesh.types.BMesh, mats: list[bpy.types.Material], col: bpy.types.Collection) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    return obj


# ==============================================================================
# ASSET BUILDERS (EXACT MATCH TO `index.json` FOOTPRINTS & ORIENTATION)
# ==============================================================================

def build_bush(col: bpy.types.Collection, pal: dict[str, bpy.types.Material], dry: bool) -> None:
    """Layered Mediterranean rosemary/oleander/laurel shrub (or dry maquis scrub)."""
    rng = random.Random(202 if not dry else 203)
    bm = bmesh.new()
    if dry:
        mats = [pal["bark_warm"], pal["foliage_sage_mid"], pal["foliage_sage_lit"], pal["foliage_straw_warm"], pal["moss_deep"]]
    else:
        mats = [pal["bark_dark"], pal["foliage_olive_dark"], pal["foliage_olive_mid"], pal["foliage_olive_lit"], pal["foliage_blossom_coral"], pal["foliage_blossom_cream"], pal["moss_mid"]]

    rx_max = 0.72 if dry else 0.85
    h_max = 0.78 if dry else 0.96

    # Basal moss cushions & gnarled woody stems
    for k in range(3 if dry else 5):
        ang = (k / (3 if dry else 5)) * math.tau + rng.uniform(-0.3, 0.3)
        rad = rng.uniform(0.18, 0.42)
        bm_add_moss_pillow(bm, Vector((math.cos(ang) * rad, math.sin(ang) * rad, -0.02)), rng.uniform(0.18, 0.30), rng.uniform(0.16, 0.28), rng.uniform(0.08, 0.14), len(mats) - 1, rng, subdiv=1)

    stems = 8 if dry else 11
    twig_tips: list[tuple[Vector, Vector]] = []
    for s in range(stems):
        ang = (s / stems) * math.tau + rng.uniform(-0.28, 0.28)
        reach = rng.uniform(0.32, rx_max * 0.82)
        h = rng.uniform(0.45, h_max * 0.86)
        p0 = Vector((math.cos(ang) * 0.08, math.sin(ang) * 0.08, -0.05))
        p1 = Vector((math.cos(ang) * reach * 0.45, math.sin(ang) * reach * 0.45, h * 0.48))
        p2 = Vector((math.cos(ang) * reach, math.sin(ang) * reach, h))
        bm_add_tube(bm, [p0, p1, p2], [0.036, 0.022, 0.011], 5, 0)
        twig_tips.append((p2, (p2 - p1).normalized()))
        twig_tips.append((p1.lerp(p2, 0.55), Vector((math.cos(ang), math.sin(ang), 0.7)).normalized()))

    # Sculpted 3D leaf rosettes clustered organically on stem tips (no blocky icosphere blobs!)
    for tip, tdir in twig_tips:
        leaves_per = 10 if dry else 13
        for k in range(leaves_per):
            az = (k / leaves_per) * math.tau + rng.uniform(-0.4, 0.4)
            elev = rng.uniform(-0.15, 0.85)
            ldir = Vector((math.cos(az) * math.cos(elev), math.sin(az) * math.cos(elev), math.sin(elev))).normalized()
            lpos = tip + ldir * rng.uniform(0.02, 0.16)
            lnrm = (ldir + Vector((0.0, 0.0, 0.85))).normalized()
            if dry:
                m_i = 1 if lpos.z < h_max * 0.62 else (2 if rng.random() < 0.72 else 3)
            else:
                m_i = 1 if lpos.z < h_max * 0.38 else (2 if lpos.z < h_max * 0.68 else 3)
            bm_add_cordate_leaf(bm, lpos, ldir, lnrm, rng.uniform(0.16, 0.28), m_i, three_lobed=False)

    # Dainty Mediterranean oleander / wild rose blossoms on lush bushes, or dry straw spears on dry scrub
    if dry:
        for k in range(14):
            ang = rng.uniform(0.0, math.tau)
            r = rng.uniform(0.10, 0.58)
            bm_add_blade(bm, Vector((math.cos(ang) * r, math.sin(ang) * r, -0.02)), ang + rng.uniform(-0.4, 0.4), rng.uniform(0.32, 0.62), rng.uniform(0.14, 0.28), 0.038, 3)
    else:
        for k in range(14):
            tip, _ = twig_tips[k % len(twig_tips)]
            pos = tip + Vector((rng.uniform(-0.14, 0.14), rng.uniform(-0.14, 0.14), rng.uniform(0.04, 0.14)))
            if pos.z < 0.32:
                continue
            bm_add_cupped_blossom(bm, pos, (pos - Vector((0.0, 0.0, 0.2))).normalized(), rng.uniform(0.065, 0.095), 5, 4 if k % 3 != 0 else 5, 3, cup_depth=0.32, spin=rng.uniform(0.0, math.tau))

    link_bm("Bush_Dry" if dry else "Bush_Lush", bm, mats, col)


def build_hedge(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Lush 4.0m Roman boxwood/myrtle garden hedge on a mossy limestone edging curb."""
    rng = random.Random(204)
    bm = bmesh.new()
    mats = [
        pal["stone_travertine"],   # 0
        pal["stone_honey"],        # 1
        pal["bark_dark"],          # 2
        pal["foliage_olive_dark"], # 3
        pal["foliage_olive_mid"],  # 4
        pal["foliage_olive_lit"],  # 5
        pal["foliage_blossom_rose"], # 6
        pal["moss_mid"],           # 7
    ]
    # Low mossy travertine curb stones along bottom (-2.0 .. +2.0 along X)
    for k in range(9):
        cx = -1.80 + k * 0.45 + rng.uniform(-0.02, 0.02)
        bm_add_beveled_stone(bm, Vector((cx, 0.0, 0.06)), (0.42, 0.62, 0.18), (0.0, 0.0, rng.uniform(-0.04, 0.04)), 0.03, k % 2, rng)
    for k in range(7):
        bm_add_moss_pillow(bm, Vector((rng.uniform(-1.9, 1.9), rng.choice([-0.30, 0.30]), 0.08)), rng.uniform(0.18, 0.32), rng.uniform(0.12, 0.20), rng.uniform(0.07, 0.12), 7, rng, subdiv=1)

    # Interior dark woody core stems + sculpted scalloped foliage mounds
    for s in range(9):
        sx = -1.75 + s * 0.44 + rng.uniform(-0.08, 0.08)
        bm_add_tube(bm, [Vector((sx, 0.0, 0.05)), Vector((sx + rng.uniform(-0.06, 0.06), rng.uniform(-0.05, 0.05), 1.15))], [0.055, 0.025], 5, 2)

    # Dense scalloped boxwood/myrtle outer leaf-cluster shell
    for k in range(125):
        x = rng.uniform(-1.95, 1.95)
        ang = rng.uniform(0.02, math.pi - 0.02)
        shell_y = math.cos(ang) * rng.uniform(0.36, 0.48)
        shell_z = max(0.24, 0.24 + math.sin(ang) * rng.uniform(0.75, 1.15))
        pos = Vector((x, shell_y, shell_z))
        out_n = Vector((rng.uniform(-0.2, 0.2), shell_y * 1.6, max(0.25, shell_z - 0.45))).normalized()
        ldir = (out_n + Vector((rng.uniform(-0.5, 0.5), rng.uniform(-0.4, 0.4), rng.uniform(0.1, 0.6)))).normalized()
        m_i = 3 if shell_z < 0.62 else (4 if shell_z < 1.02 else 5)
        bm_add_cordate_leaf(bm, pos, ldir, out_n, rng.uniform(0.19, 0.30), m_i, three_lobed=False)

    for k in range(18):
        x = rng.uniform(-1.85, 1.85)
        side = rng.choice([-1.0, 1.0])
        pos = Vector((x, side * rng.uniform(0.42, 0.50), rng.uniform(0.68, 1.32)))
        bm_add_cupped_blossom(bm, pos, Vector((0.0, side, 0.45)).normalized(), rng.uniform(0.055, 0.080), 5, 6, 5, spin=rng.uniform(0.0, math.tau))

    link_bm("Hedge_Roman", bm, mats, col)


def build_tuft(col: bpy.types.Collection, pal: dict[str, bpy.types.Material], variant: str) -> None:
    """Plush multi-blade arched Tiny Glade grass tuft (`normal`, `meadow`, or `dry`)."""
    seed = {"normal": 210, "meadow": 211, "dry": 212}[variant]
    rng = random.Random(seed)
    bm = bmesh.new()
    if variant == "dry":
        mats = [pal["foliage_straw_warm"], pal["foliage_straw_pale"], pal["foliage_sage_mid"]]
        blades, spread, h_lo, h_hi = 26, 0.42, 0.24, 0.52
    elif variant == "meadow":
        mats = [pal["foliage_grass_deep"], pal["foliage_grass_mid"], pal["foliage_grass_gold"], pal["foliage_blossom_cream"], pal["foliage_blossom_gold"]]
        blades, spread, h_lo, h_hi = 34, 0.55, 0.34, 0.78
    else:
        mats = [pal["foliage_grass_deep"], pal["foliage_grass_mid"], pal["foliage_grass_gold"]]
        blades, spread, h_lo, h_hi = 28, 0.44, 0.26, 0.56

    for k in range(blades):
        az = (k / blades) * math.tau + rng.uniform(-0.32, 0.32)
        rad = math.sqrt(rng.random()) * spread
        root = Vector((math.cos(az) * rad, math.sin(az) * rad, -0.02))
        h = rng.uniform(h_lo, h_hi) * (1.1 - 0.35 * (rad / spread))
        arch = h * rng.uniform(0.32, 0.62)
        w = rng.uniform(0.036, 0.058)
        m_i = 0 if k % 3 == 0 else (1 if k % 3 == 1 else 2)
        bm_add_blade(bm, root, az + rng.uniform(-0.45, 0.45), h, arch, w, m_i, rng.uniform(-0.015, 0.015))

    if variant == "meadow":
        for k in range(5):
            ang = rng.uniform(0.0, math.tau)
            r = rng.uniform(0.10, 0.45)
            h = rng.uniform(0.28, 0.48)
            p0 = Vector((math.cos(ang) * r, math.sin(ang) * r, -0.02))
            pos = p0 + Vector((math.cos(ang) * 0.04, math.sin(ang) * 0.04, h))
            bm_add_tube(bm, [p0, p0.lerp(pos, 0.55) + Vector((0.0, 0.0, 0.02)), pos], [0.010, 0.008, 0.006], 4, 1, cap_top=False)
            bm_add_cupped_blossom(bm, pos, Vector((rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), 1.0)), rng.uniform(0.055, 0.075), 5, 3, 4, cup_depth=0.14, spin=rng.uniform(0.0, math.tau))

    link_bm(f"Tuft_{variant}", bm, mats, col)


def build_wildflowers(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Lush Tiny Glade Roman meadow wildflower cluster (lavender spikes, clover, daisies)."""
    rng = random.Random(215)
    bm = bmesh.new()
    mats = [
        pal["foliage_grass_deep"],        # 0
        pal["foliage_grass_mid"],         # 1
        pal["foliage_blossom_lavender"],  # 2
        pal["foliage_blossom_lilac"],     # 3
        pal["foliage_blossom_rose"],      # 4
        pal["foliage_blossom_cream"],     # 5
        pal["foliage_blossom_gold"],      # 6
    ]
    # Lush arched grass & basal leaf cushion
    for k in range(28):
        az = (k / 28) * math.tau + rng.uniform(-0.3, 0.3)
        rad = math.sqrt(rng.random()) * 0.66
        bm_add_blade(bm, Vector((math.cos(az) * rad, math.sin(az) * rad, -0.02)), az + rng.uniform(-0.4, 0.4), rng.uniform(0.22, 0.44), rng.uniform(0.10, 0.24), rng.uniform(0.036, 0.055), k % 2)

    # 9 tall lavender / wild lupine spikes (curved stem + tapered floret head, efficient low-tri silhouette)
    for s in range(9):
        ang = (s / 9) * math.tau + rng.uniform(-0.3, 0.3)
        rad = rng.uniform(0.08, 0.56)
        h = rng.uniform(0.42, 0.68)
        lean = Vector((math.cos(ang), math.sin(ang), 0.0)) * rng.uniform(0.05, 0.14)
        p0 = Vector((math.cos(ang) * rad, math.sin(ang) * rad, -0.02))
        p1 = p0 + lean * 0.45 + Vector((0.0, 0.0, h * 0.55))
        p2 = p0 + lean + Vector((0.0, 0.0, h))
        bm_add_tube(bm, [p0, p1, p2], [0.014, 0.011, 0.007], 4, 0, cap_top=True)
        # Tapered multi-tier lavender floret plume (replaces 5 heavy icospheres per stem)
        s0 = p0.lerp(p2, 0.50)
        s1 = p0.lerp(p2, 0.66)
        s2 = p0.lerp(p2, 0.84)
        s3 = p0.lerp(p2, 1.02)
        bm_add_tube(bm, [s0, s1, s2, s3], [0.022, 0.062, 0.048, 0.012], 5, 2 if s % 2 == 0 else 3, cap_top=True)

    # 10 white chamomile daisies & pink clover florets
    for k in range(10):
        ang = rng.uniform(0.0, math.tau)
        r = rng.uniform(0.14, 0.64)
        h = rng.uniform(0.22, 0.42)
        p0 = Vector((math.cos(ang) * r, math.sin(ang) * r, -0.02))
        p1 = p0 + Vector((math.cos(ang) * 0.05, math.sin(ang) * 0.05, h))
        bm_add_tube(bm, [p0, p1], [0.010, 0.008], 4, 1, cap_top=False)
        bm_add_cupped_blossom(bm, p1, Vector((math.cos(ang) * 0.2, math.sin(ang) * 0.2, 1.0)), rng.uniform(0.070, 0.095), 5, 5 if k % 3 != 0 else 4, 6, cup_depth=0.16, spin=rng.uniform(0.0, math.tau))

    link_bm("Wildflowers_Roman", bm, mats, col)


def build_poppies(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Sunlit Campagna field-poppy cluster (Papaver rhoeas) with cupped 4-petal scarlet corollas."""
    rng = random.Random(218)
    bm = bmesh.new()
    mats = [
        pal["foliage_grass_deep"],     # 0
        pal["foliage_grass_mid"],      # 1
        pal["foliage_poppy_red"],      # 2
        pal["foliage_poppy_crimson"],  # 3
        pal["foliage_poppy_center"],   # 4
    ]
    for k in range(22):
        az = (k / 22) * math.tau + rng.uniform(-0.3, 0.3)
        rad = math.sqrt(rng.random()) * 0.58
        bm_add_blade(bm, Vector((math.cos(az) * rad, math.sin(az) * rad, -0.02)), az + rng.uniform(-0.5, 0.5), rng.uniform(0.20, 0.38), rng.uniform(0.12, 0.24), rng.uniform(0.04, 0.06), k % 2)

    for s in range(11):
        ang = (s / 11) * math.tau + rng.uniform(-0.35, 0.35)
        rad = rng.uniform(0.06, 0.55)
        h = rng.uniform(0.32, 0.58)
        lean = Vector((math.cos(ang), math.sin(ang), 0.0)) * rng.uniform(0.06, 0.16)
        p0 = Vector((math.cos(ang) * rad, math.sin(ang) * rad, -0.02))
        p1 = p0 + lean * 0.4 + Vector((0.0, 0.0, h * 0.55))
        p2 = p0 + lean + Vector((0.0, 0.0, h))
        bm_add_tube(bm, [p0, p1, p2], [0.013, 0.010, 0.008], 4, 0, cap_top=False)
        bm_add_cupped_blossom(bm, p2, Vector((math.cos(ang) * 0.25, math.sin(ang) * 0.25, 1.0)), rng.uniform(0.095, 0.135), 4, 2 if s % 3 != 0 else 3, 4, cup_depth=0.42, spin=rng.uniform(0.0, math.tau))

    link_bm("Poppies_Roman", bm, mats, col)


def build_reeds(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Tiber riverbank Phragmites reeds, chestnut cattail spikes & mossy bank collar."""
    rng = random.Random(220)
    bm = bmesh.new()
    mats = [
        pal["foliage_reed_green"],  # 0
        pal["foliage_reed_gold"],   # 1
        pal["cattail_brown"],       # 2
        pal["moss_deep"],           # 3
        pal["moss_mid"],            # 4
    ]
    # Mossy wet silt cushion at waterline
    for k in range(6):
        x = rng.uniform(-1.0, 1.0)
        y = rng.uniform(-0.42, 0.42)
        bm_add_moss_pillow(bm, Vector((x, y, -0.02)), rng.uniform(0.28, 0.48), rng.uniform(0.22, 0.34), rng.uniform(0.08, 0.14), 3 if k % 2 == 0 else 4, rng, subdiv=1)

    # 34 tall arching sword-reeds spread across X=[-1.25, 1.25], Y=[-0.55, 0.55]
    for k in range(34):
        rx = rng.uniform(-1.18, 1.18)
        ry = rng.uniform(-0.50, 0.50)
        az = rng.uniform(0.0, math.tau)
        h = rng.uniform(0.85, 1.62)
        bm_add_blade(bm, Vector((rx, ry, -0.04)), az, h, h * rng.uniform(0.18, 0.36), rng.uniform(0.045, 0.070), 0 if k % 3 != 0 else 1)

    # 9 tall cattail seedhead stalks
    for k in range(9):
        rx = rng.uniform(-1.05, 1.05)
        ry = rng.uniform(-0.42, 0.42)
        ang = rng.uniform(0.0, math.tau)
        h = rng.uniform(1.18, 1.68)
        lean = Vector((math.cos(ang), math.sin(ang), 0.0)) * rng.uniform(0.06, 0.16)
        p0 = Vector((rx, ry, -0.04))
        p1 = p0 + lean * 0.45 + Vector((0.0, 0.0, h * 0.52))
        p2 = p0 + lean + Vector((0.0, 0.0, h))
        bm_add_tube(bm, [p0, p1, p2], [0.018, 0.014, 0.008], 5, 0, cap_top=True)
        # Plush cylindrical cattail head near top
        c0 = p0.lerp(p2, 0.76)
        c1 = p0.lerp(p2, 0.90)
        bm_add_tube(bm, [c0, c0.lerp(c1, 0.5), c1], [0.022, 0.036, 0.022], 7, 2, cap_top=True)

    link_bm("Reeds_Tiber", bm, mats, col)


def build_moss_cushion(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Plump 3D Tiny Glade bryophyte moss carpet with chartreuse highlights & mini fern/grass sprigs."""
    rng = random.Random(225)
    bm = bmesh.new()
    mats = [pal["moss_deep"], pal["moss_mid"], pal["moss_gold"], pal["foliage_grass_mid"], pal["foliage_blossom_cream"]]
    # 7 overlapping organic moss mounds seated slightly into ground
    specs = [
        (0.00, 0.00, 0.34, 0.28, 0.15, 1),
        (-0.26, 0.10, 0.24, 0.20, 0.11, 0),
        (0.28, -0.08, 0.26, 0.21, 0.12, 2),
        (0.06, 0.22, 0.20, 0.18, 0.10, 2),
        (-0.14, -0.20, 0.22, 0.19, 0.10, 0),
        (0.38, 0.14, 0.16, 0.15, 0.08, 1),
        (-0.36, -0.08, 0.17, 0.15, 0.08, 2),
    ]
    for cx, cy, rx, ry, rz, mi in specs:
        bm_add_moss_pillow(bm, Vector((cx, cy, -0.02)), rx, ry, rz, mi, rng, subdiv=2)
    # A few tiny grass blades & white clover blooms poking through the velvet moss
    for k in range(10):
        ang = rng.uniform(0.0, math.tau)
        r = rng.uniform(0.05, 0.40)
        bm_add_blade(bm, Vector((math.cos(ang) * r, math.sin(ang) * r, 0.04)), ang, rng.uniform(0.14, 0.26), rng.uniform(0.05, 0.12), 0.024, 3)
    for k in range(3):
        ang = rng.uniform(0.0, math.tau)
        r = rng.uniform(0.08, 0.28)
        p0 = Vector((math.cos(ang) * r, math.sin(ang) * r, 0.02))
        p1 = Vector((math.cos(ang) * r, math.sin(ang) * r, 0.14))
        bm_add_tube(bm, [p0, p1], [0.008, 0.006], 4, 3, cap_top=False)
        bm_add_cupped_blossom(bm, p1, Vector((0.0, 0.0, 1.0)), 0.042, 5, 4, 2, cup_depth=0.14, spin=rng.uniform(0.0, math.tau))
    link_bm("Moss_Cushion_3D", bm, mats, col)


def build_wall_ivy(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Villa Rustica-grade crooked bare-twig Y-forking climbing Hedera ivy + 3D cordate leaves & blossoms.

    Orientation: Wall lies at Blender `y = 0`; outward face is `-y` (Three.js `+Z`), matching `planting.ts`!
    """
    rng = random.Random(228)
    bm = bmesh.new()
    mats = [
        pal["twig_ivy"],                # 0 bare woody runners
        pal["foliage_ivy_deep"],        # 1 mature lower leaves
        pal["foliage_ivy_mid"],         # 2 mid leaves
        pal["foliage_ivy_tip"],         # 3 sunlit young shoot tips
        pal["foliage_blossom_coral"],   # 4 climbing rose/coral blossoms
        pal["foliage_blossom_cream"],   # 5 cream blossoms
        pal["moss_mid"],                # 6 basal wall-foot moss
    ]
    # Basal wall-foot moss pillows grounding the vine roots
    for mx in (-0.34, 0.02, 0.36):
        bm_add_moss_pillow(bm, Vector((mx, -0.08, -0.02)), rng.uniform(0.18, 0.26), 0.14, rng.uniform(0.09, 0.13), 6, rng, subdiv=1)

    height = 3.65
    leaf_anchors: list[tuple[Vector, float]] = []
    # 3 primary crooked woody stems forking symmetrically in natural Y-branches (centered around X=0)
    for r_idx, x0 in enumerate((-0.34, 0.0, 0.34)):
        x = x0 + rng.uniform(-0.04, 0.04)
        z = -0.02
        top_z = height * rng.uniform(0.72, 1.00)
        thick = 0.030
        pts = [Vector((x, -0.028, z))]
        rads = [thick]
        while z < top_z:
            step_z = rng.uniform(0.28, 0.42)
            # Gentle pull back toward branch home x0 so silhouette stays centered on X=0
            nx = max(-0.78, min(0.78, x + rng.uniform(-0.20, 0.20) + (x0 - x) * 0.25))
            nz = min(top_z, z + step_z)
            pts.append(Vector((nx, -0.032 - rng.uniform(0.0, 0.016), nz)))
            thick *= 0.92
            rads.append(max(0.008, thick))
            # Y-fork lateral runner
            if rng.random() < 0.52 and nz > 0.40:
                side = -1.0 if nx > 0.18 else (1.0 if nx < -0.18 else (-1.0 if rng.random() < 0.5 else 1.0))
                fx1 = max(-0.84, min(0.84, nx + side * rng.uniform(0.16, 0.32)))
                fz1 = min(top_z + 0.16, nz + rng.uniform(0.12, 0.26))
                fx2 = max(-0.90, min(0.90, fx1 + side * rng.uniform(0.10, 0.22)))
                fz2 = min(top_z + 0.24, fz1 + rng.uniform(0.06, 0.18))
                f_pts = [Vector((nx, -0.032, nz)), Vector((fx1, -0.042, fz1)), Vector((fx2, -0.048, fz2))]
                bm_add_tube(bm, f_pts, [thick * 0.72, thick * 0.48, 0.006], 4, 0)
                for seg_t in (0.45, 0.92):
                    p_f = f_pts[0].lerp(f_pts[2], seg_t)
                    leaf_anchors.append((p_f, p_f.z / height))
            for seg_t in (0.45, 0.85):
                p_m = pts[-2].lerp(pts[-1], seg_t)
                leaf_anchors.append((p_m, p_m.z / height))
            x, z = nx, nz
        bm_add_tube(bm, pts, rads, 5, 0)

    # Discrete 3D V-folded cordate Hedera leaves anchored by petiole along stems (leaving exposed woody twigs!)
    for pos, h_t in leaf_anchors:
        n_l = 2 if rng.random() < 0.48 else 1
        for k in range(n_l):
            ang = rng.uniform(0.0, math.tau)
            ldir = Vector((math.cos(ang) * 0.88, -0.34 - rng.uniform(0.0, 0.28), math.sin(ang) * 0.85 - 0.18)).normalized()
            lnrm = Vector((rng.uniform(-0.22, 0.22), -0.92, rng.uniform(0.10, 0.38))).normalized()
            lsize = rng.uniform(0.12, 0.19) * (1.12 - 0.25 * h_t)
            m_i = 1 if h_t < 0.36 else (2 if h_t < 0.72 else 3)
            bm_add_cordate_leaf(bm, pos + Vector((rng.uniform(-0.04, 0.04), -0.015, rng.uniform(-0.04, 0.04))), ldir, lnrm, lsize, m_i, three_lobed=True)
        if h_t > 0.24 and rng.random() < 0.14:
            bm_add_cupped_blossom(bm, pos + Vector((0.0, -0.045, 0.0)), Vector((rng.uniform(-0.2, 0.2), -1.0, 0.25)), rng.uniform(0.055, 0.080), 5, 4 if rng.random() < 0.6 else 5, 3, cup_depth=0.28, spin=rng.uniform(0.0, math.tau))

    link_bm("Wall_Ivy_Roman", bm, mats, col)


def build_limestone_rock(col: bpy.types.Collection, pal: dict[str, bpy.types.Material], variant: str) -> None:
    """Natural weathered Campagna stratified travertine & tufa boulder outcrop with 3D moss cushions."""
    seed = {"a": 230, "b": 231, "c": 232}[variant]
    rng = random.Random(seed)
    bm = bmesh.new()
    mats = [pal["stone_travertine"], pal["stone_honey"], pal["stone_tufa"], pal["stone_dove"], pal["moss_deep"], pal["moss_mid"], pal["moss_gold"], pal["foliage_grass_mid"]]

    def add_crag(cx: float, cy: float, cz: float, rx: float, ry: float, rz: float, mi: int, phase: float) -> None:
        ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        vs = ret["verts"]
        fs = list({f for v in vs for f in v.link_faces})
        ang_z = rng.uniform(0.0, math.tau)
        ca, sa = math.cos(ang_z), math.sin(ang_z)
        for v in vs:
            p = v.co
            # Stratified Mediterranean limestone planes + craggy faceted facets
            strata = 0.90 + 0.14 * math.sin(p.z * 7.5 + phase)
            crag = 0.84 + 0.28 * (0.5 + 0.5 * math.sin(p.x * 3.7 + phase) * math.cos(p.y * 4.1 - phase * 0.7))
            nz = p.z if p.z > -0.35 else -0.35 + (p.z + 0.35) * 0.25
            # Slight terrace flattening near crown for moss seating
            if nz > 0.72:
                nz = 0.72 + (nz - 0.72) * 0.48
            lx = p.x * rx * strata * crag
            ly = p.y * ry * strata * crag
            lz = nz * rz * crag
            v.co = Vector((cx + lx * ca - ly * sa, cy + lx * sa + ly * ca, cz + lz))
        for f in fs:
            f.material_index = mi
            f.smooth = False

    if variant == "a":
        add_crag(0.10, 0.00, 0.34, 1.32, 1.04, 0.92, 0, 1.1)
        add_crag(0.95, 0.32, 0.18, 0.88, 0.74, 0.62, 1, 2.7)
        add_crag(-0.78, -0.28, 0.24, 0.86, 0.72, 0.72, 2, 4.3)
        moss_spots = [(0.14, 0.04, 1.00, 0.56, 0.44, 0.14), (-0.72, -0.22, 0.76, 0.44, 0.36, 0.12), (0.94, 0.30, 0.62, 0.38, 0.32, 0.11)]
    elif variant == "b":
        add_crag(0.12, 0.00, 0.94, 2.15, 1.68, 2.24, 1, 0.9)
        add_crag(-1.25, -0.45, 0.54, 1.25, 1.05, 1.54, 2, 2.3)
        add_crag(1.32, 0.58, 0.44, 1.22, 1.02, 1.32, 3, 3.8)
        add_crag(-0.18, 0.18, 2.40, 1.18, 0.98, 1.15, 0, 5.1)
        moss_spots = [(-0.15, 0.16, 3.24, 0.68, 0.54, 0.18), (0.85, -0.35, 2.34, 0.58, 0.46, 0.16), (-1.22, -0.40, 1.66, 0.62, 0.50, 0.18), (1.30, 0.55, 1.36, 0.58, 0.46, 0.16)]
    else:
        add_crag(0.10, 0.00, 0.16, 1.48, 1.15, 0.36, 0, 1.5)
        add_crag(-0.82, 0.34, 0.14, 0.88, 0.72, 0.30, 1, 3.2)
        add_crag(0.92, -0.38, 0.12, 0.82, 0.66, 0.28, 2, 4.8)
        moss_spots = [(0.16, 0.06, 0.38, 0.58, 0.44, 0.12), (-0.78, 0.30, 0.34, 0.44, 0.34, 0.10)]

    for k, (mx, my, mz, rx, ry, rz) in enumerate(moss_spots):
        bm_add_moss_pillow(bm, Vector((mx, my, mz)), rx, ry, rz, 4 + (k % 3), rng, subdiv=2)
        for j in range(5):
            ang = rng.uniform(0.0, math.tau)
            bm_add_blade(bm, Vector((mx + math.cos(ang) * rx * 0.52, my + math.sin(ang) * ry * 0.52, mz + rz * 0.25)), ang, rng.uniform(0.20, 0.38), rng.uniform(0.08, 0.18), 0.036, 7)

    link_bm(f"Rock_Lime_{variant}", bm, mats, col)


def build_wall_stone(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Chiseled 4.0m Roman dry-laid fieldstone & travertine estate wall with moss cushions."""
    rng = random.Random(240)
    bm = bmesh.new()
    mats = [pal["stone_travertine"], pal["stone_honey"], pal["stone_tufa"], pal["stone_dove"], pal["stone_field"], pal["stone_mortar"], pal["moss_mid"], pal["moss_gold"], pal["foliage_ivy_mid"], pal["twig_ivy"]]

    # Recessed dark mortar core
    bm_add_beveled_stone(bm, Vector((0.0, 0.0, 0.42)), (3.94, 0.46, 0.88), (0.0, 0.0, 0.0), 0.02, 5, rng, jitter=0.005)

    # 4 courses of beveled alternating masonry stones
    for row in range(4):
        z = 0.11 + row * 0.21
        stagger = (row % 2) * 0.22
        x = -1.96 + stagger
        while x < 1.96:
            bw = rng.uniform(0.36, 0.58)
            x1 = min(2.02, x + bw)
            cx = (x + x1) * 0.5
            w = max(0.18, x1 - x - 0.025)
            bm_add_beveled_stone(bm, Vector((cx, rng.uniform(-0.02, 0.02), z)), (w, rng.uniform(0.56, 0.64), 0.195), (rng.uniform(-0.02, 0.02), rng.uniform(-0.02, 0.02), rng.uniform(-0.03, 0.03)), 0.032, rng.randrange(0, 5), rng, jitter=0.03)
            x = x1

    # Chiseled coping capstones along top
    for k in range(7):
        cx = -1.72 + k * 0.573
        bm_add_beveled_stone(bm, Vector((cx, 0.0, 0.94)), (0.54, 0.68, 0.12), (0.0, 0.0, rng.uniform(-0.02, 0.02)), 0.028, 0 if k % 2 == 0 else 1, rng, jitter=0.02)

    # Plump 3D bryophyte moss pillows along wall cap & foot + creeping ivy sprig
    for cx in (-1.25, -0.15, 1.05):
        bm_add_moss_pillow(bm, Vector((cx, rng.uniform(-0.10, 0.10), 0.99)), rng.uniform(0.24, 0.36), rng.uniform(0.22, 0.30), rng.uniform(0.08, 0.13), 6 if cx < 0 else 7, rng, subdiv=2)
    for cx in (-0.80, 0.65):
        bm_add_moss_pillow(bm, Vector((cx, 0.34, 0.02)), 0.26, 0.16, 0.10, 6, rng, subdiv=1)
    ivy_pts = [Vector((-0.36, 0.33, 0.04)), Vector((-0.12, 0.33, 0.34)), Vector((0.14, 0.33, 0.62)), Vector((0.40, 0.33, 0.90))]
    bm_add_tube(bm, ivy_pts, [0.022, 0.017, 0.013, 0.008], 4, 9)
    for k in range(10):
        t = (k + 0.5) / 10.0
        px = -0.36 + t * 0.76 + rng.uniform(-0.03, 0.03)
        pz = 0.08 + t * 0.80
        bm_add_cordate_leaf(bm, Vector((px, 0.34, pz)), Vector((rng.uniform(-0.4, 0.4), 0.25, 0.85)), Vector((0.0, 1.0, 0.2)), rng.uniform(0.11, 0.16), 8, three_lobed=True)

    link_bm("Wall_Stone_Roman", bm, mats, col)


def build_fence_wattle(col: bpy.types.Collection, pal: dict[str, bpy.types.Material]) -> None:
    """Woven Roman hazel/chestnut wattle hurdle (4.0m long) with sinusoidal withes & grass base."""
    rng = random.Random(245)
    bm = bmesh.new()
    mats = [pal["bark_dark"], pal["wattle_hazel"], pal["wattle_pale"], pal["foliage_grass_mid"]]
    stakes_x = [-1.92 + i * 0.48 for i in range(9)]
    for sx in stakes_x:
        bm_add_tube(bm, [Vector((sx, 0.0, -0.05)), Vector((sx + rng.uniform(-0.015, 0.015), rng.uniform(-0.01, 0.01), rng.uniform(1.04, 1.13)))], [0.032, 0.024], 6, 0)
    # 10 woven horizontal withes alternating front/back around stakes
    for row in range(10):
        z0 = 0.10 + row * 0.095
        phase = 1.0 if row % 2 == 0 else -1.0
        pts = []
        rads = []
        for idx, sx in enumerate(stakes_x):
            side = phase if idx % 2 == 0 else -phase
            pts.append(Vector((sx, side * 0.034, z0 + rng.uniform(-0.008, 0.008))))
            rads.append(0.019 if row < 9 else 0.024)
        bm_add_tube(bm, pts, rads, 5, 1 if row % 2 == 0 else 2, cap_top=False)
    for sx in (-1.40, 0.25, 1.30):
        for k in range(5):
            ang = rng.uniform(0.0, math.tau)
            bm_add_blade(bm, Vector((sx + rng.uniform(-0.18, 0.18), rng.uniform(-0.10, 0.10), -0.02)), ang, rng.uniform(0.18, 0.34), rng.uniform(0.06, 0.14), 0.032, 3)
    link_bm("Fence_Wattle_Roman", bm, mats, col)


def run_all() -> dict[str, int]:
    scn, col = make_clean_forge_scene("RomanNatureForge")
    pal = build_palette()
    jobs = [
        ("bush.glb", lambda: build_bush(col, pal, dry=False)),
        ("bush-dry.glb", lambda: build_bush(col, pal, dry=True)),
        ("hedge.glb", lambda: build_hedge(col, pal)),
        ("tuft.glb", lambda: build_tuft(col, pal, "normal")),
        ("tuft-meadow.glb", lambda: build_tuft(col, pal, "meadow")),
        ("tuft-dry.glb", lambda: build_tuft(col, pal, "dry")),
        ("wildflowers.glb", lambda: build_wildflowers(col, pal)),
        ("poppies.glb", lambda: build_poppies(col, pal)),
        ("reeds.glb", lambda: build_reeds(col, pal)),
        ("moss-cushion.glb", lambda: build_moss_cushion(col, pal)),
        ("wall-ivy.glb", lambda: build_wall_ivy(col, pal)),
        ("rock-lime-a.glb", lambda: build_limestone_rock(col, pal, "a")),
        ("rock-lime-b.glb", lambda: build_limestone_rock(col, pal, "b")),
        ("rock-lime-c.glb", lambda: build_limestone_rock(col, pal, "c")),
        ("wall-stone.glb", lambda: build_wall_stone(col, pal)),
        ("fence-wattle.glb", lambda: build_fence_wattle(col, pal)),
    ]
    report: dict[str, int] = {}
    for fname, builder in jobs:
        clear_collection(col)
        builder()
        tris = export_collection_glb(col, OUT_DIR / fname)
        report[fname] = tris
        print(f"[nature-forge] Exported {fname:20s} -> {tris:5d} tris")

    # Stage a visual showcase lineup of key nature assets for Blender `look()` inspection
    clear_collection(col)
    showcase = [
        ("bush", (-3.2, 0.0, 0.0), lambda: build_bush(col, pal, dry=False)),
        ("wildflowers", (-1.4, 0.0, 0.0), lambda: build_wildflowers(col, pal)),
        ("poppies", (0.2, 0.0, 0.0), lambda: build_poppies(col, pal)),
        ("moss", (1.6, 0.0, 0.0), lambda: build_moss_cushion(col, pal)),
        ("reeds", (3.2, 0.0, 0.0), lambda: build_reeds(col, pal)),
        ("wall_ivy", (-2.2, 2.4, 0.0), lambda: build_wall_ivy(col, pal)),
        ("wall_stone", (1.4, 2.4, 0.0), lambda: build_wall_stone(col, pal)),
        ("rock_a", (-0.4, -2.5, 0.0), lambda: build_limestone_rock(col, pal, "a")),
    ]
    for label, loc, fn in showcase:
        before = set(col.objects)
        fn()
        for obj in set(col.objects) - before:
            obj.location = Vector(loc)
            obj.name = f"Showcase_{label}"

    # Add warm golden sun for inspection
    sun_data = bpy.data.lights.new("ForgeSun", type="SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.92, 0.78)
    sun_obj = bpy.data.objects.new("ForgeSun", sun_data)
    sun_obj.rotation_euler = Euler((math.radians(52), 0.0, math.radians(-35)), "XYZ")
    scn.collection.objects.link(sun_obj)
    return report


if __name__ == "__main__":
    run_all()
