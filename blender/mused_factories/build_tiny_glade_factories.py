"""Procedural Tiny Glade Blender 4.x / 5.0 Workshop Builder for the 11 Mused Factory Worlds.

Integrates `tg_mesh_kit.py` (`_tg_detail` custom vertex attribute + face-poked bevel wear,
alternating corner quoins, sagging gable roofs, and Voronoi cobblestone aprons) with the
real measured footprints in `public/worlds/factories/bounds.json` and `supply_catalog.json`.

Strictly zero try/except blocks (fail-fast validation only).
"""

import json
import pathlib
import random
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
HERE = pathlib.Path(__file__).resolve().parent
KIT_DIR = ROOT / ".agents/skills/tiny-glade-blender-kit/scripts"
PUBLIC_FACTORIES = ROOT / "public/worlds/factories"

for p in (str(HERE), str(KIT_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

import miyazaki_palette as mp


KIT_STYLE_TABLE = {
    "egyptian_old_kingdom": {"wall": "sand", "roof": "earth-light", "quoin": "light", "pitch": 0.08},
    "qin_han": {"wall": "qin-earth-light", "roof": "slate-grey", "quoin": "qin-floor-brick", "pitch": 0.48},
    "silk_sogdian": {"wall": "steppe-plaster", "roof": "blue", "quoin": "steppe-brick", "pitch": 0.14},
    "tang_ming": {"wall": "plaster-ivory", "roof": "slate-grey", "quoin": "qin-floor-brick", "pitch": 0.52},
    "venetian": {"wall": "plaster-salmon", "roof": "tile", "quoin": "light", "pitch": 0.44},
    "hanseatic": {"wall": "brick-warm", "roof": "tile-warm", "quoin": "brick-deep", "pitch": 0.78},
    "dutch_voc": {"wall": "brick", "roof": "slate-blue", "quoin": "light", "pitch": 0.74},
    "georgian_british": {"wall": "london-brick", "roof": "mint-slate", "quoin": "light", "pitch": 0.56},
    "victorian_industrial": {"wall": "london-brick", "roof": "slate-grey", "quoin": "stone", "pitch": 0.54},
    "postwar_japanese": {"wall": "plaster", "roof": "mint-slate", "quoin": "iron", "pitch": 0.40},
}


def load_catalog_and_bounds():
    catalog_path = PUBLIC_FACTORIES / "supply_catalog.json"
    bounds_path = PUBLIC_FACTORIES / "bounds.json"
    assert catalog_path.is_file(), f"Missing {catalog_path}"
    assert bounds_path.is_file(), f"Missing {bounds_path}"
    catalog = json.loads(catalog_path.read_text())
    bounds = json.loads(bounds_path.read_text())
    return catalog, bounds


def build_workshop_in_blender(world_id: str, building_id: str, output_dir: pathlib.Path):
    import bpy
    from mathutils import Vector
    import tg_mesh_kit as tg

    catalog, bounds = load_catalog_and_bounds()
    scenario = next((s for s in catalog if s["id"] == world_id), None)
    assert scenario is not None, f"Unknown factory world: {world_id}"
    building = next((b for b in scenario["buildings"] if b["id"] == building_id), None)
    assert building is not None, f"Unknown building {building_id} in {world_id}"

    kit_id = mp.WORLD_ARCHITECTURAL_KITS[world_id]
    style = KIT_STYLE_TABLE[kit_id]
    rng = random.Random(hash(f"{world_id}:{building_id}") & 0xFFFFFFFF)

    asset_bounds = bounds.get(building["asset"])
    fw, fd = building["size"]
    if asset_bounds is not None:
        fw = max(fw, 2.0 * max(abs(asset_bounds["min"][0]), abs(asset_bounds["max"][0])))
        fd = max(fd, 2.0 * max(abs(asset_bounds["min"][2]), abs(asset_bounds["max"][2])))

    bw = max(2.8, fw - 1.1)
    bd = max(2.8, fd - 1.3)
    bh = 3.4 if building["kind"] != "storage" else 4.2

    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)

    col = bpy.data.collections.get("FactoryWorkshop") or bpy.data.collections.new("FactoryWorkshop")
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)

    wall_mat = tg.make_mat("Mat_Plaster_Wall", mp.hex_for(style["wall"], "#ead6b8"), 0.92)
    stone_mats = [
        tg.make_mat("Mat_Stone_HoneyLimestone", mp.hex_for(style["quoin"], "#dec9a3"), 0.90),
        tg.make_mat("Mat_Stone_DoveRiver", "#bfb9ad", 0.88),
        tg.make_mat("Mat_Stone_RoseTufa", "#d5b394", 0.91),
        tg.make_mat("Mat_Stone_IvoryTravertine", "#eae0c9", 0.89),
        tg.make_mat("Mat_Stone_Fieldstone", "#aba089", 0.92),
        tg.make_mat("Mat_Stone_RomanBrick", mp.hex_for("brick", "#ba5d40"), 0.89),
        tg.make_mat("Mat_Stone_Mortar", "#86755e", 0.96),
    ]
    roof_mat = tg.make_mat("Mat_Roof_Tile", mp.hex_for(style["roof"], "#c65046"), 0.89)

    tg.create_smooth_plaster_wall_obj(
        f"{world_id}_{building_id}_Wall",
        (bw, bd, bh),
        Vector((0.0, 0.0, 0.0)),
        wall_mat,
        collection=col,
    )

    bm_stone, lay_s = tg.new_detail_bm()
    tg.add_alternating_corner_quoins_bm(bm_stone, lay_s, Vector((0.0, 0.0)), bw, bd, bh, rng)
    tg.link_multimat(f"{world_id}_{building_id}_Quoins", bm_stone, stone_mats, smooth=False, collection=col)

    bm_roof, lay_r = tg.new_detail_bm()
    roof_h = max(0.35, bw * 0.5 * style["pitch"])
    tg.add_detailed_box_bm(
        bm_roof,
        lay_r,
        Vector((0.0, 0.0, bh + roof_h * 0.35)),
        (bw + 0.45, bd + 0.55, roof_h * 0.7),
        sub_type=0,
        grad_t=0.65,
        piece_hash=0.37,
    )
    tg.link_multimat(f"{world_id}_{building_id}_Roof", bm_roof, [roof_mat], smooth=False, collection=col)

    output_dir.mkdir(parents=True, exist_ok=True)
    glb_out = output_dir / f"{world_id}-{building_id}.glb"
    anchors_out = output_dir / f"{world_id}-{building_id}_anchors.json"
    anchors = {
        "lanterns": [tg.to_three_coords(0.0, -bd * 0.5 - 0.25, 2.2)],
        "ivyLeaves": [],
    }
    tg.export_glb_and_anchors(
        glb_path=str(glb_out),
        anchors_path=str(anchors_out),
        anchors_dict=anchors,
        export_collection=col,
    )
    return glb_out, anchors_out


if __name__ == "__main__":
    catalog_data, bounds_data = load_catalog_and_bounds()
    print(
        f"Loaded {len(catalog_data)} historical factory worlds and {len(bounds_data)} measured bounds."
    )
