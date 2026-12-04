"""Blender 5.0 Tiny Glade Roman Item Icon Studio: materials, BMesh sculpting kit & auto-framing renderer.

Strictly zero try/except blocks (fail-fast validation per project policy).
"""

from __future__ import annotations

import math
import pathlib
import random
from typing import Callable, Sequence

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

PROPS_GLB_DIR = pathlib.Path("/Users/lrh/Projects/citygen/public/worlds/cities/props")


# ============================================================================
# TINY GLADE ROMAN PAINTERLY STUDIO PALETTE (48 curated PBR materials)
# ============================================================================

def _hex_to_rgba(h: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    s = h.lstrip("#")
    r = int(s[0:2], 16) / 255.0
    g = int(s[2:4], 16) / 255.0
    b = int(s[4:6], 16) / 255.0
    # Convert sRGB hex to linear space for Blender Principled BSDF
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), alpha)


def _make_mat(
    name: str,
    hex_color: str,
    roughness: float = 0.78,
    metallic: float = 0.0,
    specular: float = 0.45,
    coat: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
    noise_scale: float = 18.0,
    noise_mix: float = 0.08,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (220, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if "Coat Weight" in bsdf.inputs and coat > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.18
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        if "Transmission Weight" in bsdf.inputs:
            bsdf.inputs["Transmission Weight"].default_value = 0.55

    base_rgba = _hex_to_rgba(hex_color, 1.0)
    dark_rgba = (base_rgba[0] * 0.76, base_rgba[1] * 0.74, base_rgba[2] * 0.72, 1.0)
    light_rgba = (
        min(1.0, base_rgba[0] * 1.18 + 0.012),
        min(1.0, base_rgba[1] * 1.15 + 0.010),
        min(1.0, base_rgba[2] * 1.12 + 0.008),
        1.0,
    )

    if noise_mix > 0.001:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        tex_coord.location = (-560, 120)
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.location = (-340, 120)
        noise.inputs["Scale"].default_value = noise_scale
        noise.inputs["Detail"].default_value = 4.0
        noise.inputs["Roughness"].default_value = 0.58

        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.location = (-340, -140)
        ao.samples = 8
        ao.inputs["Distance"].default_value = 0.18

        mix_noise = nt.nodes.new("ShaderNodeMix")
        mix_noise.data_type = "RGBA"
        mix_noise.location = (-100, 120)
        mix_noise.inputs["Factor"].default_value = noise_mix
        mix_noise.inputs[6].default_value = base_rgba
        mix_noise.inputs[7].default_value = light_rgba

        mix_ao = nt.nodes.new("ShaderNodeMix")
        mix_ao.data_type = "RGBA"
        mix_ao.location = (55, 60)
        mix_ao.inputs[6].default_value = dark_rgba

        nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], mix_noise.inputs["Factor"])
        nt.links.new(mix_noise.outputs[2], mix_ao.inputs[7])
        nt.links.new(ao.outputs["AO"], mix_ao.inputs["Factor"])
        nt.links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = base_rgba

    if emission_hex is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = _hex_to_rgba(emission_hex, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def build_palette() -> tuple[list[bpy.types.Material], dict[str, int]]:
    """Builds the shared studio material table and returns (materials_list, name_to_index)."""
    specs: list[tuple[str, dict]] = [
        # --- Forged Metals (tuned for bright studio softbox reflections on dark HUD slots) ---
        ("iron", dict(hex_color="#95a0ab", roughness=0.40, metallic=0.78, specular=0.70, noise_scale=28.0)),
        ("steel", dict(hex_color="#cedae4", roughness=0.28, metallic=0.84, specular=0.82, noise_scale=32.0)),
        ("iron_dark", dict(hex_color="#5e6570", roughness=0.50, metallic=0.70, specular=0.60, noise_scale=24.0)),
        ("bronze", dict(hex_color="#d6a54f", roughness=0.34, metallic=0.80, specular=0.74, noise_scale=26.0)),
        ("bronze_dark", dict(hex_color="#966c2e", roughness=0.44, metallic=0.74, specular=0.62, noise_scale=24.0)),
        ("bronze_patina", dict(hex_color="#6ba386", roughness=0.54, metallic=0.40, specular=0.50, noise_scale=20.0)),
        ("gold", dict(hex_color="#f5ca5e", roughness=0.25, metallic=0.86, specular=0.85, noise_scale=30.0)),
        ("silver", dict(hex_color="#eaf0f5", roughness=0.24, metallic=0.86, specular=0.85, noise_scale=30.0)),
        ("copper", dict(hex_color="#de8150", roughness=0.34, metallic=0.80, specular=0.72, noise_scale=26.0)),
        ("pewter", dict(hex_color="#a4acb4", roughness=0.38, metallic=0.76, specular=0.62, noise_scale=24.0)),
        ("lead", dict(hex_color="#7e858f", roughness=0.52, metallic=0.62, specular=0.50, noise_scale=22.0)),
        # --- Woods, Leather, Bone & Fiber ---
        ("oak", dict(hex_color="#734e30", roughness=0.82, metallic=0.0, noise_scale=16.0)),
        ("oak_dark", dict(hex_color="#4a301c", roughness=0.86, metallic=0.0, noise_scale=18.0)),
        ("ash", dict(hex_color="#a87c4f", roughness=0.78, metallic=0.0, noise_scale=16.0)),
        ("cedar", dict(hex_color="#944d31", roughness=0.74, metallic=0.0, noise_scale=16.0)),
        ("leather", dict(hex_color="#7a4929", roughness=0.68, metallic=0.0, noise_scale=22.0)),
        ("leather_dark", dict(hex_color="#482917", roughness=0.72, metallic=0.0, noise_scale=22.0)),
        ("leather_red", dict(hex_color="#8c2e24", roughness=0.60, metallic=0.0, noise_scale=22.0)),
        ("bone", dict(hex_color="#ece0c8", roughness=0.55, metallic=0.0, coat=0.15, noise_scale=24.0)),
        ("wicker", dict(hex_color="#c89e56", roughness=0.88, metallic=0.0, noise_scale=32.0)),
        ("hemp", dict(hex_color="#c7b082", roughness=0.92, metallic=0.0, noise_scale=34.0)),
        ("straw", dict(hex_color="#dfbe6f", roughness=0.88, metallic=0.0, noise_scale=30.0)),
        # --- Textiles & Dyes ---
        ("madder", dict(hex_color="#b83b2e", roughness=0.80, metallic=0.0, noise_scale=26.0)),
        ("madder_bright", dict(hex_color="#d94e3b", roughness=0.78, metallic=0.0, noise_scale=26.0)),
        ("tyrian", dict(hex_color="#872e54", roughness=0.78, metallic=0.0, noise_scale=26.0)),
        ("woad", dict(hex_color="#416382", roughness=0.84, metallic=0.0, noise_scale=26.0)),
        ("saffron", dict(hex_color="#dda032", roughness=0.82, metallic=0.0, noise_scale=26.0)),
        ("linen", dict(hex_color="#ebe0ca", roughness=0.88, metallic=0.0, noise_scale=28.0)),
        ("wool_brown", dict(hex_color="#6e543e", roughness=0.92, metallic=0.0, noise_scale=28.0)),
        ("wool_cream", dict(hex_color="#e4d8be", roughness=0.92, metallic=0.0, noise_scale=28.0)),
        ("silk_teal", dict(hex_color="#42828a", roughness=0.45, metallic=0.0, coat=0.25, noise_scale=24.0)),
        # --- Ceramics, Stone & Glass ---
        ("terracotta", dict(hex_color="#c96f48", roughness=0.76, metallic=0.0, noise_scale=22.0)),
        ("clay_pale", dict(hex_color="#deb386", roughness=0.80, metallic=0.0, noise_scale=22.0)),
        ("samian", dict(hex_color="#b8422c", roughness=0.32, metallic=0.0, coat=0.55, noise_scale=20.0)),
        ("impasto", dict(hex_color="#4b3e36", roughness=0.70, metallic=0.0, noise_scale=22.0)),
        ("marble", dict(hex_color="#f0eae0", roughness=0.48, metallic=0.0, coat=0.18, noise_scale=12.0)),
        ("travertine", dict(hex_color="#d9cbb3", roughness=0.78, metallic=0.0, noise_scale=18.0)),
        ("basalt", dict(hex_color="#4a494d", roughness=0.84, metallic=0.0, noise_scale=20.0)),
        ("alabaster", dict(hex_color="#f0dcc0", roughness=0.38, metallic=0.0, coat=0.35, noise_scale=14.0)),
        ("glass_sea", dict(hex_color="#7ec7bd", roughness=0.14, metallic=0.0, specular=0.8, coat=0.6, alpha=0.82, noise_mix=0.02)),
        ("glass_amber", dict(hex_color="#d98c2c", roughness=0.14, metallic=0.0, specular=0.8, coat=0.6, alpha=0.86, noise_mix=0.02)),
        ("glass_emerald", dict(hex_color="#389464", roughness=0.14, metallic=0.0, specular=0.8, coat=0.6, alpha=0.84, noise_mix=0.02)),
        # --- Food, Herbs, Wax, Gems & Fire ---
        ("bread_crust", dict(hex_color="#c8823c", roughness=0.84, metallic=0.0, noise_scale=26.0)),
        ("bread_crumb", dict(hex_color="#ead3a4", roughness=0.88, metallic=0.0, noise_scale=26.0)),
        ("meat_roast", dict(hex_color="#8a3824", roughness=0.56, metallic=0.0, coat=0.22, noise_scale=24.0)),
        ("meat_cured", dict(hex_color="#a8493c", roughness=0.66, metallic=0.0, noise_scale=24.0)),
        ("fish_silver", dict(hex_color="#9cb2c2", roughness=0.30, metallic=0.45, coat=0.35, noise_scale=28.0)),
        ("fish_coral", dict(hex_color="#d66c54", roughness=0.38, metallic=0.15, coat=0.30, noise_scale=24.0)),
        ("cheese", dict(hex_color="#ebd07c", roughness=0.72, metallic=0.0, noise_scale=24.0)),
        ("olive_green", dict(hex_color="#5c7834", roughness=0.62, metallic=0.0, coat=0.18, noise_scale=24.0)),
        ("leaf_green", dict(hex_color="#497d3b", roughness=0.74, metallic=0.0, noise_scale=22.0)),
        ("herb_sage", dict(hex_color="#6a8c58", roughness=0.82, metallic=0.0, noise_scale=26.0)),
        ("fig_purple", dict(hex_color="#5c2e54", roughness=0.66, metallic=0.0, noise_scale=26.0)),
        ("grape_purple", dict(hex_color="#4e265e", roughness=0.42, metallic=0.0, coat=0.35, noise_scale=26.0)),
        ("pomegranate", dict(hex_color="#c23430", roughness=0.50, metallic=0.0, coat=0.25, noise_scale=22.0)),
        ("apple_red", dict(hex_color="#cc4934", roughness=0.42, metallic=0.0, coat=0.32, noise_scale=22.0)),
        ("honey_gold", dict(hex_color="#e59d24", roughness=0.20, metallic=0.0, coat=0.70, noise_scale=18.0)),
        ("wine_ruby", dict(hex_color="#6b1424", roughness=0.14, metallic=0.0, coat=0.80, noise_scale=18.0)),
        ("wax_red", dict(hex_color="#a82622", roughness=0.44, metallic=0.0, coat=0.30, noise_scale=20.0)),
        ("beeswax", dict(hex_color="#e8c35a", roughness=0.54, metallic=0.0, coat=0.20, noise_scale=20.0)),
        ("parchment", dict(hex_color="#e6d3ad", roughness=0.86, metallic=0.0, noise_scale=24.0)),
        ("salt_white", dict(hex_color="#f5f2eb", roughness=0.72, metallic=0.0, noise_scale=36.0)),
        ("charcoal", dict(hex_color="#232226", roughness=0.90, metallic=0.0, noise_scale=28.0)),
        ("sulfur", dict(hex_color="#e0cc42", roughness=0.78, metallic=0.0, noise_scale=28.0)),
        ("amber_gem", dict(hex_color="#e3861e", roughness=0.14, metallic=0.0, coat=0.80, emission_hex="#c45c10", emission_strength=0.25)),
        ("carnelian", dict(hex_color="#b82c1c", roughness=0.14, metallic=0.0, coat=0.80, emission_hex="#8f1e12", emission_strength=0.15)),
        ("emerald", dict(hex_color="#1f9458", roughness=0.14, metallic=0.0, coat=0.80, emission_hex="#156e40", emission_strength=0.15)),
        ("pearl", dict(hex_color="#f2ede4", roughness=0.18, metallic=0.12, coat=0.75, noise_mix=0.02)),
        ("ember", dict(hex_color="#ff9933", roughness=0.30, metallic=0.0, emission_hex="#ff7b1c", emission_strength=3.2, noise_mix=0.02)),
        ("flame", dict(hex_color="#ffe282", roughness=0.20, metallic=0.0, emission_hex="#ffb43b", emission_strength=4.5, noise_mix=0.02)),
        ("ink_dark", dict(hex_color="#1c191c", roughness=0.35, metallic=0.0, coat=0.35, noise_mix=0.02)),
    ]

    mats: list[bpy.types.Material] = []
    idx: dict[str, int] = {}
    for i, (name, kwargs) in enumerate(specs):
        mats.append(_make_mat(f"TGItem_{name}", **kwargs))
        idx[name] = i
    return mats, idx


# ============================================================================
# STUDIO SCENE & LIGHTING RIG
# ============================================================================

def setup_studio_scene(res: int = 224, samples: int = 20) -> tuple[bpy.types.Object, list[bpy.types.Material], dict[str, int]]:
    """Resets Blender to a clean EEVEE icon studio with 3-point warm Roman hero lighting."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.compression = 15
    scene.eevee.taa_render_samples = samples

    # Crisp vibrant AgX tone mapping so warm gouache & metallic highlights sing on dark HUD slots
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
    scene.view_settings.exposure = 0.40

    # Bright Mediterranean studio softbox dome (film_transparent keeps alpha 100% transparent,
    # while metals, glass, marble & GLB props catch luminous warm-sky & cream-studio reflections!)
    world = bpy.data.worlds.new("ItemStudioWorld")
    scene.world = world
    world.use_nodes = True
    wnt = world.node_tree
    wnt.nodes.clear()
    w_out = wnt.nodes.new("ShaderNodeOutputWorld")
    w_bg = wnt.nodes.new("ShaderNodeBackground")
    w_bg.inputs["Strength"].default_value = 1.95
    w_tc = wnt.nodes.new("ShaderNodeTexCoord")
    w_sep = wnt.nodes.new("ShaderNodeSeparateXYZ")
    w_ramp = wnt.nodes.new("ShaderNodeValToRGB")
    w_ramp.color_ramp.elements[0].position = 0.0
    w_ramp.color_ramp.elements[0].color = _hex_to_rgba("#6b5244", 1.0)
    w_ramp.color_ramp.elements[1].position = 0.52
    w_ramp.color_ramp.elements[1].color = _hex_to_rgba("#dce8f8", 1.0)
    e_top = w_ramp.color_ramp.elements.new(0.82)
    e_top.color = _hex_to_rgba("#fff4df", 1.0)
    wnt.links.new(w_tc.outputs["Generated"], w_sep.inputs["Vector"])
    wnt.links.new(w_sep.outputs["Z"], w_ramp.inputs["Fac"])
    wnt.links.new(w_ramp.outputs["Color"], w_bg.inputs["Color"])
    wnt.links.new(w_bg.outputs["Background"], w_out.inputs["Surface"])

    # Camera
    cam_data = bpy.data.cameras.new("IconCam")
    cam_data.lens = 68.0
    cam_data.clip_start = 0.01
    cam_data.clip_end = 200.0
    cam_obj = bpy.data.objects.new("IconCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    # 3-point hero light rig (re-aimed dynamically around the camera view frame)
    def add_area(name: str, energy: float, size: float, hex_col: str) -> bpy.types.Object:
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = _hex_to_rgba(hex_col)[:3]
        lobj = bpy.data.objects.new(name, ldata)
        scene.collection.objects.link(lobj)
        return lobj

    add_area("KeyLight", energy=220.0, size=3.4, hex_col="#fff1d8")
    add_area("FillLight", energy=78.0, size=4.2, hex_col="#c6dbf7")
    add_area("RimLight", energy=185.0, size=2.4, hex_col="#ffd185")
    add_area("BottomBounce", energy=34.0, size=4.0, hex_col="#c49c74")

    mats, pal = build_palette()
    return cam_obj, mats, pal


def _point_at(obj: bpy.types.Object, target: Vector) -> None:
    direction = target - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def frame_camera_for_objects(
    cam_obj: bpy.types.Object,
    objs: Sequence[bpy.types.Object],
    preset: str = "front_3q",
    fill: float = 0.80,
) -> None:
    """Computes exact world-space bounding box of `objs` and frames camera + 3-point lights cleanly."""
    bpy.context.view_layer.update()
    corners: list[Vector] = []
    for o in objs:
        if o.type != "MESH":
            continue
        mw = o.matrix_world
        for b in o.bound_box:
            corners.append(mw @ Vector(b))

    if not corners:
        raise RuntimeError("No mesh corners found to frame camera!")

    mn = Vector((min(p.x for p in corners), min(p.y for p in corners), min(p.z for p in corners)))
    mx = Vector((max(p.x for p in corners), max(p.y for p in corners), max(p.z for p in corners)))
    center = (mn + mx) * 0.5
    size = mx - mn
    radius = max(0.05, size.length * 0.5)

    # Camera azimuth & elevation per icon presentation preset
    # Note: object front faces -Y (standard Blender), +Z is up.
    preset_angles: dict[str, tuple[float, float]] = {
        "diag_weapon": (-12.0, 14.0),   # Weapon already rotated 42 deg in XZ plane -> crisp frontal hero angle!
        "front_3q": (-30.0, 22.0),      # Classic 3/4 isometric miniature hero angle
        "shield_3q": (-24.0, 16.0),     # Shows front blazon + curved rim depth
        "tabletop": (-26.0, 35.0),      # Elevated tabletop view for bowls, plates, coins, books, rings
        "upright_tall": (-24.0, 14.0),  # Tall vessels, standards, lanterns
        "glb_prop": (-34.0, 24.0),      # Hero architectural / market / vehicle prop view
    }
    az_deg, el_deg = preset_angles[preset]
    az = math.radians(az_deg)
    el = math.radians(el_deg)

    # Camera looks from view_dir toward center
    view_dir = Vector((
        math.sin(az) * math.cos(el),
        -math.cos(az) * math.cos(el),
        math.sin(el),
    )).normalized()

    # Exact bounding-box projection fit for the square camera sensor
    cam_data = cam_obj.data
    fov = 2.0 * math.atan((cam_data.sensor_width * 0.5) / cam_data.lens)
    half_tan = math.tan(fov * 0.5) * fill

    # Build camera basis (right, up, forward = -view_dir)
    world_up = Vector((0.0, 0.0, 1.0))
    right = world_up.cross(view_dir).normalized()
    up = view_dir.cross(right).normalized()

    # Center camera slightly around projected midpoint so asymmetric tops/bases sit dead-center
    proj_x = [((p - center).dot(right)) for p in corners]
    proj_y = [((p - center).dot(up)) for p in corners]
    proj_z = [((p - center).dot(view_dir)) for p in corners]
    cx_off = (min(proj_x) + max(proj_x)) * 0.5
    cy_off = (min(proj_y) + max(proj_y)) * 0.5
    aim_center = center + right * cx_off + up * cy_off

    # Distance required so every corner fits inside `fill` of sensor width & height
    dist = 0.2
    for p in corners:
        rel = p - aim_center
        px = abs(rel.dot(right))
        py = abs(rel.dot(up))
        pz = rel.dot(view_dir)
        req = pz + max(px, py) / half_tan
        if req > dist:
            dist = req

    cam_obj.location = aim_center + view_dir * dist
    _point_at(cam_obj, aim_center)

    # Scale light distances and energies with `radius` so tiny rings and big wagons light identically!
    scale_r = max(0.35, radius * 2.2)
    energy_scale = (scale_r / 2.2) ** 2

    key = bpy.data.objects["KeyLight"]
    key.location = aim_center + (view_dir * 0.9 - right * 1.15 + up * 1.25).normalized() * (scale_r * 2.1)
    key.data.size = scale_r * 1.4
    key.data.energy = 235.0 * energy_scale
    _point_at(key, aim_center)

    fill_l = bpy.data.objects["FillLight"]
    fill_l.location = aim_center + (view_dir * 0.7 + right * 1.35 + up * 0.35).normalized() * (scale_r * 2.3)
    fill_l.data.size = scale_r * 1.9
    fill_l.data.energy = 85.0 * energy_scale
    _point_at(fill_l, aim_center)

    rim = bpy.data.objects["RimLight"]
    rim.location = aim_center + (-view_dir * 1.15 + right * 0.65 + up * 1.1).normalized() * (scale_r * 2.0)
    rim.data.size = scale_r * 1.1
    rim.data.energy = 210.0 * energy_scale
    _point_at(rim, aim_center)

    bounce = bpy.data.objects["BottomBounce"]
    bounce.location = aim_center + (view_dir * 0.5 - up * 1.4).normalized() * (scale_r * 2.2)
    bounce.data.size = scale_r * 2.0
    bounce.data.energy = 42.0 * energy_scale
    _point_at(bounce, aim_center)


# ============================================================================
# BMESH SCULPTING PRIMITIVES KIT
# ============================================================================

def new_bm() -> bmesh.types.BMesh:
    return bmesh.new()


def finish_bm_object(
    bm: bmesh.types.BMesh,
    name: str,
    mats: Sequence[bpy.types.Material],
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    obj.rotation_euler = Euler(rot_euler, "XYZ")
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _xform_verts(verts: Sequence[bmesh.types.BMVert], center: Vector, rot: tuple[float, float, float]) -> None:
    rm = Euler(rot, "XYZ").to_matrix().to_4x4()
    for v in verts:
        v.co = center + (rm @ v.co)


def add_box(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float] | Vector,
    size: tuple[float, float, float],
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel: float = 0.012,
    taper_top: tuple[float, float] = (1.0, 1.0),
    taper_bot: tuple[float, float] = (1.0, 1.0),
    smooth: bool = False,
) -> None:
    ret = bmesh.ops.create_cube(bm, size=1.0)
    vs = ret["verts"]
    fs = list({f for v in vs for f in v.link_faces})
    es = list({e for f in fs for e in f.edges})
    sx, sy, sz = size
    for v in vs:
        tx, ty = taper_top if v.co.z > 0 else taper_bot
        v.co = Vector((v.co.x * sx * tx, v.co.y * sy * ty, v.co.z * sz))
    b_amt = min(bevel, min(sx, sy, sz) * 0.28)
    if b_amt > 0.0012:
        bev = bmesh.ops.bevel(bm, geom=es, offset=b_amt, segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
        all_vs = [v for v in (set(vs) | set(bev["verts"])) if v.is_valid]
        all_fs = list({f for v in all_vs for f in v.link_faces if f.is_valid})
    else:
        all_vs = vs
        all_fs = fs
    _xform_verts(all_vs, Vector(center), rot)
    for f in all_fs:
        f.material_index = mat_idx
        f.smooth = smooth


def add_lathe(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float] | Vector,
    profile: Sequence[tuple[float, float]],
    segs: int,
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    smooth: bool = True,
    cap_bot: bool = True,
    cap_top: bool = True,
    scale_xy: tuple[float, float] = (1.0, 1.0),
) -> None:
    rm = Euler(rot, "XYZ").to_matrix().to_4x4()
    c = Vector(center)
    rings: list[list[bmesh.types.BMVert]] = []
    for r, z in profile:
        rr = max(0.0004, r)
        ring: list[bmesh.types.BMVert] = []
        for i in range(segs):
            a = (i / segs) * math.tau
            p = Vector((math.cos(a) * rr * scale_xy[0], math.sin(a) * rr * scale_xy[1], z))
            ring.append(bm.verts.new(c + (rm @ p)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        ra, rb = rings[k], rings[k + 1]
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
            f.material_index = mat_idx
            f.smooth = smooth
    if cap_bot and profile[0][0] > 0.001:
        cb = bm.verts.new(c + (rm @ Vector((0.0, 0.0, profile[0][1]))))
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((rings[0][j], rings[0][i], cb))
            f.material_index = mat_idx
            f.smooth = False
    if cap_top and profile[-1][0] > 0.001:
        ct = bm.verts.new(c + (rm @ Vector((0.0, 0.0, profile[-1][1]))))
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((rings[-1][i], rings[-1][j], ct))
            f.material_index = mat_idx
            f.smooth = False


def add_cyl(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float] | Vector,
    r_bot: float,
    r_top: float,
    height: float,
    segs: int,
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    smooth: bool = True,
    scale_xy: tuple[float, float] = (1.0, 1.0),
) -> None:
    hh = height * 0.5
    add_lathe(bm, center, [(r_bot, -hh), (r_top, hh)], segs, mat_idx, rot=rot, smooth=smooth, scale_xy=scale_xy)


def add_ellipsoid(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float] | Vector,
    radii: tuple[float, float, float],
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    subdivs: int = 2,
    smooth: bool = True,
) -> None:
    ret = bmesh.ops.create_icosphere(bm, subdivisions=subdivs, radius=1.0)
    vs = ret["verts"]
    fs = list({f for v in vs for f in v.link_faces})
    rx, ry, rz = radii
    for v in vs:
        v.co = Vector((v.co.x * rx, v.co.y * ry, v.co.z * rz))
    _xform_verts(vs, Vector(center), rot)
    for f in fs:
        f.material_index = mat_idx
        f.smooth = smooth


def add_tube(
    bm: bmesh.types.BMesh,
    points: Sequence[tuple[float, float, float]],
    radius_fn: float | Callable[[float], float],
    segs: int,
    mat_idx: int,
    cap: bool = True,
    smooth: bool = True,
    flat_ratio: float = 1.0,
) -> None:
    pts = [Vector(p) for p in points]
    n = len(pts)
    if n < 2:
        raise ValueError("add_tube needs at least 2 points")
    rings: list[list[bmesh.types.BMVert]] = []
    prev_nrm = Vector((0.0, 0.0, 1.0))
    for k, p in enumerate(pts):
        u = k / (n - 1)
        r = radius_fn(u) if callable(radius_fn) else float(radius_fn)
        r = max(0.001, r)
        if k == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif k == n - 1:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[k + 1] - pts[k - 1]).normalized()
        ref = prev_nrm if abs(tan.dot(prev_nrm)) < 0.92 else Vector((1.0, 0.0, 0.0))
        if abs(tan.dot(ref)) >= 0.92:
            ref = Vector((0.0, 1.0, 0.0))
        binorm = tan.cross(ref).normalized()
        norm = binorm.cross(tan).normalized()
        prev_nrm = norm
        ring: list[bmesh.types.BMVert] = []
        for i in range(segs):
            a = (i / segs) * math.tau
            offset = norm * (math.cos(a) * r) + binorm * (math.sin(a) * r * flat_ratio)
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)
    for k in range(n - 1):
        ra, rb = rings[k], rings[k + 1]
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
            f.material_index = mat_idx
            f.smooth = smooth
    if cap:
        c0 = bm.verts.new(pts[0])
        c1 = bm.verts.new(pts[-1])
        for i in range(segs):
            j = (i + 1) % segs
            f0 = bm.faces.new((rings[0][j], rings[0][i], c0))
            f0.material_index = mat_idx
            f1 = bm.faces.new((rings[-1][i], rings[-1][j], c1))
            f1.material_index = mat_idx


def add_torus(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float] | Vector,
    major_r: float,
    minor_r: float,
    segs_maj: int,
    segs_min: int,
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    arc: float = math.tau,
    smooth: bool = True,
) -> None:
    rm = Euler(rot, "XYZ").to_matrix().to_4x4()
    c = Vector(center)
    closed = arc >= math.tau - 1e-4
    steps = segs_maj if closed else segs_maj + 1
    rings: list[list[bmesh.types.BMVert]] = []
    for k in range(steps):
        ang = (k / segs_maj) * arc
        ca, sa = math.cos(ang), math.sin(ang)
        ring: list[bmesh.types.BMVert] = []
        for i in range(segs_min):
            b = (i / segs_min) * math.tau
            rad = major_r + math.cos(b) * minor_r
            local = Vector((ca * rad, sa * rad, math.sin(b) * minor_r))
            ring.append(bm.verts.new(c + (rm @ local)))
        rings.append(ring)
    count = segs_maj if closed else segs_maj
    for k in range(count):
        ra = rings[k]
        rb = rings[(k + 1) % len(rings)]
        for i in range(segs_min):
            j = (i + 1) % segs_min
            f = bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
            f.material_index = mat_idx
            f.smooth = smooth
    if not closed:
        c0 = bm.verts.new(c + (rm @ Vector((major_r, 0.0, 0.0))))
        ea = arc
        c1 = bm.verts.new(c + (rm @ Vector((math.cos(ea) * major_r, math.sin(ea) * major_r, 0.0))))
        for i in range(segs_min):
            j = (i + 1) % segs_min
            f0 = bm.faces.new((rings[0][j], rings[0][i], c0))
            f0.material_index = mat_idx
            f1 = bm.faces.new((rings[-1][i], rings[-1][j], c1))
            f1.material_index = mat_idx


def add_curved_shell(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float] | Vector,
    radius: float,
    arc_span: float,
    height: float,
    thickness: float,
    segs_arc: int,
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    oval: bool = False,
    smooth: bool = True,
) -> None:
    """Builds a solid curved cylindrical or oval shield / armor plate facing -Y."""
    rm = Euler(rot, "XYZ").to_matrix().to_4x4()
    c = Vector(center)
    r_in = max(0.01, radius - thickness * 0.5)
    r_out = radius + thickness * 0.5
    cols_in: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert]] = []
    cols_out: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert]] = []

    for i in range(segs_arc + 1):
        t = i / segs_arc
        ang = -arc_span * 0.5 + t * arc_span
        h_scale = math.sqrt(max(0.18, 1.0 - ((t - 0.5) * 1.92) ** 2)) if oval else 1.0
        hh = height * 0.5 * h_scale
        sx, sy = math.sin(ang), -math.cos(ang)
        p_in_b = Vector((sx * r_in, sy * r_in + radius, -hh))
        p_in_t = Vector((sx * r_in, sy * r_in + radius, hh))
        p_out_b = Vector((sx * r_out, sy * r_out + radius, -hh))
        p_out_t = Vector((sx * r_out, sy * r_out + radius, hh))
        cols_in.append((bm.verts.new(c + (rm @ p_in_b)), bm.verts.new(c + (rm @ p_in_t))))
        cols_out.append((bm.verts.new(c + (rm @ p_out_b)), bm.verts.new(c + (rm @ p_out_t))))

    for i in range(segs_arc):
        ib0, it0 = cols_in[i]
        ib1, it1 = cols_in[i + 1]
        ob0, ot0 = cols_out[i]
        ob1, ot1 = cols_out[i + 1]
        for verts, sm in [
            ((ob0, ob1, ot1, ot0), smooth),
            ((ib1, ib0, it0, it1), smooth),
            ((ot0, ot1, it1, it0), False),
            ((ib0, ib1, ob1, ob0), False),
        ]:
            f = bm.faces.new(verts)
            f.material_index = mat_idx
            f.smooth = sm

    # End caps
    for (ib, it), (ob, ot), flip in [(cols_in[0], cols_out[0], False), (cols_in[-1], cols_out[-1], True)]:
        verts = (ib, it, ot, ob) if flip else (ob, ot, it, ib)
        f = bm.faces.new(verts)
        f.material_index = mat_idx


def add_diamond_blade(
    bm: bmesh.types.BMesh,
    base_z: float,
    length: float,
    width_fn: Callable[[float], float],
    thick_fn: Callable[[float], float],
    curve_x_fn: Callable[[float], float],
    mat_idx: int,
    segs: int = 12,
    center_x: float = 0.0,
    center_y: float = 0.0,
) -> None:
    """Sculpts a crisp 4-facet diamond cross-section sword/dagger/spear blade along +Z."""
    rings: list[list[bmesh.types.BMVert]] = []
    for k in range(segs):
        u = k / segs
        z = base_z + u * length
        w = max(0.002, width_fn(u) * 0.5)
        t = max(0.0015, thick_fn(u) * 0.5)
        cx = center_x + curve_x_fn(u)
        ring = [
            bm.verts.new(Vector((cx - w, center_y, z))),
            bm.verts.new(Vector((cx, center_y - t, z))),
            bm.verts.new(Vector((cx + w, center_y, z))),
            bm.verts.new(Vector((cx, center_y + t, z))),
        ]
        rings.append(ring)

    for k in range(len(rings) - 1):
        ra, rb = rings[k], rings[k + 1]
        for i in range(4):
            j = (i + 1) % 4
            f = bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
            f.material_index = mat_idx
            f.smooth = False

    # Sharp tip apex
    tip = bm.verts.new(Vector((center_x + curve_x_fn(1.0), center_y, base_z + length)))
    last = rings[-1]
    for i in range(4):
        j = (i + 1) % 4
        f = bm.faces.new((last[i], last[j], tip))
        f.material_index = mat_idx
        f.smooth = False

    # Base cap
    f_base = bm.faces.new((rings[0][3], rings[0][2], rings[0][1], rings[0][0]))
    f_base.material_index = mat_idx


def add_coin(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float] | Vector,
    radius: float,
    thickness: float,
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    ht = thickness * 0.5
    add_lathe(
        bm,
        center,
        [
            (radius * 0.90, -ht),
            (radius, -ht * 0.65),
            (radius, ht * 0.65),
            (radius * 0.90, ht),
            (radius * 0.78, ht * 0.78),
            (radius * 0.42, ht * 1.15),
            (0.001, ht * 1.22),
        ],
        24,
        mat_idx,
        rot=rot,
        smooth=True,
    )


def add_basket(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float] | Vector,
    r_bot: float,
    r_top: float,
    height: float,
    mat_idx: int,
    rim_mat_idx: int,
) -> None:
    cx, cy, cz = Vector(center)
    prof = []
    for k in range(8):
        u = k / 7
        r = r_bot + (r_top - r_bot) * (u ** 0.85) + math.sin(u * math.pi * 6.0) * 0.004
        prof.append((r, u * height))
    add_lathe(bm, (cx, cy, cz), prof, 20, mat_idx, cap_top=False, smooth=False)
    add_torus(bm, (cx, cy, cz + height), r_top, 0.015, 20, 8, rim_mat_idx)


def add_leaf(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float] | Vector,
    length: float,
    width: float,
    mat_idx: int,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    rm = Euler(rot, "XYZ").to_matrix().to_4x4()
    c = Vector(center)
    pts = [
        Vector((0.0, 0.0, 0.0)),
        Vector((-width * 0.5, 0.012, length * 0.38)),
        Vector((0.0, -0.008, length * 0.44)),
        Vector((width * 0.5, 0.012, length * 0.38)),
        Vector((0.0, 0.018, length)),
    ]
    vs = [bm.verts.new(c + (rm @ p)) for p in pts]
    for tri in [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3)]:
        f = bm.faces.new((vs[tri[0]], vs[tri[1]], vs[tri[2]]))
        f.material_index = mat_idx
        f.smooth = True


def import_glb_prop_objects(glb_filename: str, rot_z: float = 0.0) -> list[bpy.types.Object]:
    """Imports a real Tiny Glade `.glb` prop from `public/worlds/cities/props/` for icon rendering."""
    path = PROPS_GLB_DIR / glb_filename
    if not path.is_file():
        raise FileNotFoundError(f"Expected GLB prop not found: {path}")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    added = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in added if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"Imported GLB had zero meshes: {path}")
    # Rotate root parents about Z if requested
    for o in added:
        if o.parent is None and abs(rot_z) > 1e-4:
            o.rotation_euler.z += rot_z
    return added
