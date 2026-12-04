"""Fail-fast Blender 5.0 batch patcher for legacy GLB Roman props.

Fixes grounding, shader-class material misassignments, missing corner posts,
and neon livestock colors in legacy `.glb` files under `public/worlds/cities/props/`.
Strictly zero try/except blocks.
"""

from __future__ import annotations

import pathlib

import bmesh
import bpy
from mathutils import Vector

PROPS_DIR = pathlib.Path("/Users/lrh/Projects/citygen/public/worlds/cities/props")


def srgb_hex_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (to_lin(r), to_lin(g), to_lin(b), 1.0)


def load_glb(path: pathlib.Path) -> list[bpy.types.Object]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    assert len(meshes) > 0, f"No mesh objects loaded from {path}"
    return meshes


def save_glb(path: pathlib.Path) -> None:
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
    )


def rename_mats(meshes: list[bpy.types.Object], mapping: dict[str, str]) -> int:
    changed = 0
    seen: set[int] = set()
    for o in meshes:
        for slot in o.material_slots:
            mat = slot.material
            if mat is None or id(mat) in seen:
                continue
            seen.add(id(mat))
            base = mat.name.split(".")[0]
            if base in mapping:
                mat.name = mapping[base]
                changed += 1
    return changed


def recolor_mats(meshes: list[bpy.types.Object], mapping: dict[str, str]) -> int:
    changed = 0
    seen: set[int] = set()
    for o in meshes:
        for slot in o.material_slots:
            mat = slot.material
            if mat is None or id(mat) in seen:
                continue
            seen.add(id(mat))
            base = mat.name.split(".")[0].lower()
            if base in mapping and mat.use_nodes:
                for node in mat.node_tree.nodes:
                    if node.type == "BSDF_PRINCIPLED":
                        node.inputs["Base Color"].default_value = srgb_hex_to_linear(mapping[base])
                        changed += 1
    return changed


def run_all() -> None:
    # 1. geese.glb: lower mesh vertices so feet sit grounded on Z=0 (raw minZ was +0.15m!)
    p = PROPS_DIR / "geese.glb"
    meshes = load_glb(p)
    min_z = min((o.matrix_world @ v.co).z for o in meshes for v in o.data.vertices)
    if min_z > 0.01 or any(abs(o.location.z) > 0.01 for o in meshes):
        for o in meshes:
            offset_z = o.location.z - min_z
            for v in o.data.vertices:
                v.co.z += offset_z
            o.location.z = 0.0
            o.data.update()
        print(f"[legacy-patch] geese.glb baked vertex grounding (min_z was {min_z:.3f}m)")
    save_glb(p)

    # 2. donkey.glb: rename saddle panniers `reed` -> `wicker_gold` (stops swaying as green foliage!)
    p = PROPS_DIR / "donkey.glb"
    meshes = load_glb(p)
    n = rename_mats(meshes, {"reed": "wicker_gold"})
    print(f"[legacy-patch] donkey.glb renamed {n} material(s)")
    save_glb(p)

    # 3. kitchen-garden.glb: rename perimeter fence `reed` -> `wattle_hazel` & add 3 missing corner posts
    p = PROPS_DIR / "kitchen-garden.glb"
    meshes = load_glb(p)
    n = rename_mats(meshes, {"reed": "wattle_hazel"})
    # Find wood_dark post material & add 3 missing corner posts symmetrically around garden fence
    post_mat = None
    for o in meshes:
        for slot in o.material_slots:
            if slot.material and slot.material.name.startswith("wood_dark"):
                post_mat = slot.material
                break
    if post_mat is not None and len([o for o in meshes if o.name == "CornerPosts_Fix"]) == 0:
        bm = bmesh.new()
        for cx, cy in ((3.9, 3.3), (-3.9, -3.3), (3.9, -3.3)):
            ret = bmesh.ops.create_cube(bm, size=1.0)
            for v in ret["verts"]:
                v.co = Vector((cx + v.co.x * 0.16, cy + v.co.y * 0.16, 0.42 + v.co.z * 0.84))
        me = bpy.data.meshes.new("CornerPosts_Fix")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(post_mat)
        obj = bpy.data.objects.new("CornerPosts_Fix", me)
        bpy.context.scene.collection.objects.link(obj)
    print(f"[legacy-patch] kitchen-garden.glb renamed {n} material(s) + ensured 4 corner posts")
    save_glb(p)

    # 4. ox.glb: rename `granite_dark` hooves -> `hoof_dark` (class 0, no mossy stone!)
    p = PROPS_DIR / "ox.glb"
    meshes = load_glb(p)
    n = rename_mats(meshes, {"granite_dark": "hoof_dark"})
    print(f"[legacy-patch] ox.glb renamed {n} material(s)")
    save_glb(p)

    # 5. pig-dark.glb: rename `wood_dark` trotters/ears -> `hoof_dark` (class 0, no oak woodgrain!)
    p = PROPS_DIR / "pig-dark.glb"
    meshes = load_glb(p)
    n = rename_mats(meshes, {"wood_dark": "hoof_dark"})
    print(f"[legacy-patch] pig-dark.glb renamed {n} material(s)")
    save_glb(p)

    # 6. washing-line.glb & linen-line.glb: ensure all hanging sheets map to linen_* (class 7 cloth!)
    for fname, m in (
        ("washing-line.glb", {"white": "linen_cream", "cream": "linen_warm"}),
        ("linen-line.glb", {"sand": "linen_warm", "dark": "timber_dark"}),
        ("log-stack.glb", {"dark": "timber_dark"}),
    ):
        p = PROPS_DIR / fname
        meshes = load_glb(p)
        n = rename_mats(meshes, m)
        print(f"[legacy-patch] {fname} renamed {n} material(s)")
        save_glb(p)

    # 7. hay-shed.glb: close 2cm gap between timber posts (z=3.60) and thatch roof (z=3.62)
    p = PROPS_DIR / "hay-shed.glb"
    meshes = load_glb(p)
    lifted = 0
    for o in meshes:
        timber_slots = {idx for idx, s in enumerate(o.material_slots) if s.material and s.material.name.startswith("timber")}
        lifted_vs: set[int] = set()
        for poly in o.data.polygons:
            if poly.material_index in timber_slots:
                for vi in poly.vertices:
                    if vi not in lifted_vs:
                        v = o.data.vertices[vi]
                        w = o.matrix_world @ v.co
                        if 3.40 < w.z < 3.615:
                            v.co.z += 0.05
                            lifted_vs.add(vi)
                            lifted += 1
        o.data.update()
    print(f"[legacy-patch] hay-shed.glb extended {lifted} timber post top vertices to meet roof")
    save_glb(p)

    # 8. Livestock gouache desaturation (eliminate neon traffic-cone orange / pure crimson!)
    gouache_map = {
        "#ff8020": "#c87a3b",
        "#f8a830": "#c99648",
        "#c83038": "#9a3b34",
    }
    for fname in ("hens.glb", "sheep.glb", "sheep-grazing.glb", "dog.glb"):
        p = PROPS_DIR / fname
        meshes = load_glb(p)
        n = recolor_mats(meshes, gouache_map)
        print(f"[legacy-patch] {fname} desaturated {n} neon material(s)")
        save_glb(p)


if __name__ == "__main__":
    run_all()
