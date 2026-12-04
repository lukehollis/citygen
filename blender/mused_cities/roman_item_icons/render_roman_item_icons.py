"""Headless Blender 5.0 sharded batch renderer for all 240 Roman 3D prop inventory icons.

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    --python blender/mused_cities/roman_item_icons/render_roman_item_icons.py -- \
    --out /path/to/raw_icons --shard 0/4

Strictly zero try/except blocks (fail-fast validation).
"""

from __future__ import annotations

import argparse
import math
import pathlib
import sys
import time

import bpy

HERE = pathlib.Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from builders_craft_attire import CRAFT_ATTIRE_BUILDERS
from builders_culture_cargo import CULTURE_CARGO_BUILDERS, GLB_PROP_ICONS
from builders_food_drink import FOOD_DRINK_BUILDERS
from builders_military import MILITARY_BUILDERS
from studio import (
    finish_bm_object,
    frame_camera_for_objects,
    import_glb_prop_objects,
    new_bm,
    setup_studio_scene,
)

# Canonical deterministic order of all 240 Roman items (grouped cleanly by category)
ORDERED_ITEM_IDS: list[str] = [
    *MILITARY_BUILDERS.keys(),
    *FOOD_DRINK_BUILDERS.keys(),
    *CRAFT_ATTIRE_BUILDERS.keys(),
    *CULTURE_CARGO_BUILDERS.keys(),
    *GLB_PROP_ICONS.keys(),
]

ALL_PROCEDURAL_BUILDERS = {
    **MILITARY_BUILDERS,
    **FOOD_DRINK_BUILDERS,
    **CRAFT_ATTIRE_BUILDERS,
    **CULTURE_CARGO_BUILDERS,
}

assert len(ORDERED_ITEM_IDS) == 240, f"Expected 240 items, got {len(ORDERED_ITEM_IDS)}"
assert len(set(ORDERED_ITEM_IDS)) == 240, "Duplicate item IDs detected!"


def _cleanup_item_objects(objs: list[bpy.types.Object]) -> None:
    meshes_to_remove: set[bpy.types.Mesh] = set()
    for o in objs:
        if o.type == "MESH" and o.data is not None:
            meshes_to_remove.add(o.data)
        bpy.data.objects.remove(o, do_unlink=True)
    for m in meshes_to_remove:
        if m.users == 0:
            bpy.data.meshes.remove(m)


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    extra = argv[argv.index("--") + 1 :] if "--" in argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True, help="Output directory for raw RGBA PNG icon renders")
    ap.add_argument("--res", type=int, default=224, help="Raw square render resolution")
    ap.add_argument("--samples", type=int, default=20, help="EEVEE TAA render samples")
    ap.add_argument("--shard", default="0/1", help="Shard spec like 0/4")
    ap.add_argument("--only", default="", help="Comma-separated item IDs to render")
    return ap.parse_args(extra)


def main() -> None:
    args = parse_args()
    out_dir = pathlib.Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    if args.only:
        target_ids = [s.strip() for s in args.only.split(",") if s.strip()]
        for tid in target_ids:
            if tid not in ALL_PROCEDURAL_BUILDERS and tid not in GLB_PROP_ICONS:
                raise KeyError(f"Unknown item id in --only: {tid}")
    else:
        shard_idx_s, shard_total_s = args.shard.split("/")
        shard_idx = int(shard_idx_s)
        shard_total = int(shard_total_s)
        target_ids = [
            item_id for i, item_id in enumerate(ORDERED_ITEM_IDS) if i % shard_total == shard_idx
        ]

    t_start = time.time()
    cam_obj, mats, pal = setup_studio_scene(res=args.res, samples=args.samples)
    scene = bpy.context.scene

    for k, item_id in enumerate(target_ids, start=1):
        out_path = out_dir / f"{item_id}.png"
        if item_id in ALL_PROCEDURAL_BUILDERS:
            bm = new_bm()
            preset, rot_deg = ALL_PROCEDURAL_BUILDERS[item_id](bm, pal)
            rot_rad = tuple(math.radians(d) for d in rot_deg)
            obj = finish_bm_object(bm, f"Item_{item_id}", mats, rot_euler=rot_rad)
            objs = [obj]
            frame_camera_for_objects(cam_obj, objs, preset=preset, fill=0.82)
        else:
            glb_file, rot_z = GLB_PROP_ICONS[item_id]
            objs = import_glb_prop_objects(glb_file, rot_z=rot_z)
            frame_camera_for_objects(cam_obj, objs, preset="glb_prop", fill=0.80)

        scene.render.filepath = str(out_path)
        bpy.ops.render.render(write_still=True)
        _cleanup_item_objects(objs)

        if k % 10 == 0 or k == len(target_ids):
            elapsed = time.time() - t_start
            print(
                f"[shard {args.shard}] rendered {k}/{len(target_ids)} ({item_id}) in {elapsed:.1f}s",
                flush=True,
            )


if __name__ == "__main__":
    main()
