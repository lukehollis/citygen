"""Packs all 240 raw Blender 5.0 RGBA prop renders into a crisp WebP sprite atlas + manifest + QA sheets.

Usage:
  uv run --with pillow python blender/mused_cities/roman_item_icons/pack_atlas.py \
    --raw /path/to/raw_icons \
    --out-dir public/worlds/cities/item-icons \
    --qa-dir /path/to/scratch

Strictly zero try/except blocks (fail-fast validation).
"""

from __future__ import annotations

import argparse
import json
import pathlib
from PIL import Image, ImageChops, ImageDraw, ImageFilter

# Exact canonical order matching render_roman_item_icons.py (16 cols x 15 rows = 240 cells)
ORDERED_ITEM_IDS: list[str] = [
    # Weapons (26)
    "gladius_pompeii", "gladius_hispaniensis", "gladius_mainz", "spatha", "pugio",
    "hasta", "pilum", "trident", "sica", "dolabra",
    "arcus", "rudis", "falcata", "verutum", "plumbata",
    "funda", "sagittae_quiver", "caestus", "vitis_centurionis", "clava_iron",
    "falx_dacica", "lancea", "contus", "scorpio_bolt", "caltrop_tribulus",
    "bronze_spear_archaic",
    # Shields & Off-Hand (14)
    "scutum_imperial", "scutum_praetorian", "parma_gladiator", "retiarius_net", "scutum_republican",
    "clipeus_archaic", "parmula_thraex", "cetra_auxiliary", "scutum_late_round", "buckler_boiled_hide",
    "medieval_kite_shield", "aquila_standard", "vexillum_banner", "cornu_horn",
    # Armor & Helmets (26)
    "galea_montefortino", "galea_imperialis", "galea_centurionis", "cassis_murmillo", "cassis_thraex",
    "galea_coolus", "cassis_secutor", "cassis_provocator", "spangenhelm_late", "medieval_barbuta",
    "subarmalis", "lorica_hamata", "lorica_segmentata", "lorica_squamata", "lorica_musculata",
    "pectorale_bronze", "manica_armguard", "galerus_shoulder", "balteus_gladiator", "cingulum_militare",
    "ocreae_cuisses", "pteryges_imperator", "caligae", "fasciae_perones", "ocreae_ferreae",
    "ocreae_aureae",
    # Food, Bread & Provisions (28)
    "bread", "spelt_cake", "hard_tack_buccellatum", "sesame_bread_roll", "lucanian_sausage",
    "salted_ham", "roasted_boar_haunch", "grilled_dormice", "tiber_mullet", "salted_mackerel",
    "oysters_lucrine", "garum_bottle", "pecorino_cheese", "pressed_olives", "fresh_figs",
    "pomegranates", "orchard_apples", "grapes_cluster", "honey_comb_jar", "dates_walnuts",
    "puls_porridge_bowl", "chickpea_stew", "leeks_onions", "cabbage_greens", "egg_basket",
    "roast_fowl", "wheat_sheaf", "flour_sack",
    # Drink, Wine & Vessels (18)
    "falernian_amphora", "sabine_wine_jug", "mulsum_flask", "posca_canteen", "wine_goblet",
    "samian_bowl", "olive_oil_amphora", "oil_cruet", "water_hydria", "bronze_situla",
    "ceramic_dolium", "oak_wine_barrel", "wooden_tankard", "cooking_olla", "mortarium_bowl",
    "impasto_pitcher", "blown_glass_beaker", "pewter_flagon",
    # Tools & Craft Equipment (24)
    "smithing_hammer", "forging_tongs", "anvil_portable", "carpenter_adze", "roman_bow_saw",
    "mason_chisel_mallet", "plumb_bob_groma", "bread_peel", "hand_quern", "iron_sickle",
    "pruning_knife", "iron_spade", "cobbler_awl", "wool_shears", "loom_shuttle",
    "butcher_cleaver", "fish_creel", "bronze_ladle", "balance_scales", "steelyard_scale",
    "porter_yoke", "potter_rib_mold", "shepherd_crook", "iron_pickaxe",
    # Clothing, Garments & Accessories (18)
    "toga_praetexta", "wool_tunic", "matron_stola", "sagum_cloak", "cucullus_hood",
    "leather_calcei", "straw_petasus", "gold_fibula", "bronze_fibula", "gold_signet_ring",
    "bulla_amulet", "ivory_hairpins", "amber_necklace", "emerald_earrings", "silver_mirror",
    "leather_satchel", "medieval_surcoat", "pilgrim_badge",
    # Coinage, Tokens & Trade Goods (18)
    "purse", "gold_aureus", "silver_denarius", "brass_sestertius", "copper_as",
    "gold_solidus", "aes_rude", "aes_grave", "medieval_denari", "salt_cake",
    "annona_token", "arena_tessera", "silver_ingot", "copper_oxhide_ingot", "tyrian_purple_dye",
    "madder_dye_bundle", "silk_bolt", "frankincense_chest",
    # Writing, Scrolls & Civic Records (14)
    "tablet", "papyrus_scroll", "scroll_case_capsa", "parchment_codex", "inkwell_reed_pen",
    "wax_seal", "gossip_scroll", "military_diploma", "tally_stick", "abacus_roman",
    "parchment_charter", "illuminated_psalter", "city_map_forma", "legal_edict_bronze",
    # Bath, Medicine, Herbs & Alchemy (16)
    "bronze_strigil", "surgical_scalpel", "apothecary_mortar", "theriac_vial", "dried_herbs_bundle",
    "linen_bandages", "opium_poppy_jar", "saffron_pouch", "alabaster_perfume", "pumice_sponge",
    "cupping_vessel", "sulfur_pot", "beehive_wax", "willow_tonic", "rose_water_flask",
    "incense_resins",
    # Religion, Ritual, Games & Culture (16)
    "laurel_wreath", "civic_oak_crown", "bronze_patera", "incense_acerra", "lar_figurine",
    "votive_terracotta", "roman_oil_lamp", "bronze_lantern", "beeswax_candle", "lyre_cithara",
    "panpipes_syrinx", "bone_dice_knucklebones", "latrunculi_board", "tragic_mask", "wooden_spinning_top",
    "rosary_cross",
    # Materials, Cargo, Household & Direct GLB City Props (22)
    "marble_block", "travertine_capital", "terracotta_tegula", "oak_timber_bundle", "iron_nails_bundle",
    "charcoal_sack", "grain_modius", "wool_fleece_bale", "leather_hides", "hemp_rope_coil",
    "brass_door_key", "iron_strongbox", "folding_sella",
    "bronze_brazier", "market_basket", "olive_urn", "votive_altar_mini", "wicker_beehive",
    "amphora_crate", "cargo_handcart", "harbor_corbita_model", "equestrian_bronze_mini",
]

assert len(ORDERED_ITEM_IDS) == 240, f"Expected 240 ordered items, got {len(ORDERED_ITEM_IDS)}"
assert len(set(ORDERED_ITEM_IDS)) == 240, "Duplicate item IDs in pack_atlas.py!"

COLS = 16
ROWS = 15
CELL = 160


def normalize_icon(raw_path: pathlib.Path, cell_size: int = CELL) -> tuple[Image.Image, float]:
    """Auto-trims raw Blender RGBA icon, centers with crisp breathing room, and adds a subtle warm-dark halo."""
    img = Image.open(raw_path).convert("RGBA")
    alpha = img.getchannel("A")
    bbox = alpha.getbbox()
    if bbox is None:
        raise RuntimeError(f"Empty transparent render for {raw_path.name}!")

    cropped = img.crop(bbox)
    cw, ch = cropped.size
    inner_max = int(cell_size * 0.86)
    scale = min(inner_max / max(1, cw), inner_max / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
    ox = (cell_size - nw) // 2
    oy = (cell_size - nh) // 2

    # Subtle warm dark drop-shadow contour so dark metals & bright marble both pop cleanly on Roman HUD slots
    r_alpha = resized.getchannel("A")
    shadow_layer = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
    shadow_alpha = Image.new("L", (cell_size, cell_size), 0)
    shadow_alpha.paste(r_alpha, (ox, oy + 3))
    shadow_alpha = shadow_alpha.filter(ImageFilter.GaussianBlur(radius=3.5))
    shadow_alpha = shadow_alpha.point(lambda a: int(a * 0.52))
    shadow_rgb = Image.new("RGB", (cell_size, cell_size), (14, 7, 5))
    shadow_layer = Image.merge("RGBA", (*shadow_rgb.split(), shadow_alpha))

    canvas = Image.alpha_composite(canvas, shadow_layer)
    fg_layer = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
    fg_layer.paste(resized, (ox, oy))
    canvas = Image.alpha_composite(canvas, fg_layer)

    # Measure final non-trivial alpha coverage on foreground
    fg_a = fg_layer.getchannel("A")
    hist = fg_a.histogram()
    opaque_px = sum(hist[24:])
    coverage = opaque_px / (cell_size * cell_size)
    return canvas, coverage


def build_qa_sheets(cells: list[tuple[str, Image.Image]], qa_dir: pathlib.Path) -> None:
    """Renders 4 dark-Roman-HUD labeled visual QA contact sheets (60 icons each, 10x6)."""
    qa_dir.mkdir(parents=True, exist_ok=True)
    per_sheet = 60
    grid_c, grid_r = 10, 6
    tile_w, tile_h = 148, 168
    pad = 12
    for sheet_idx in range(4):
        chunk = cells[sheet_idx * per_sheet : (sheet_idx + 1) * per_sheet]
        w = grid_c * tile_w + pad * 2
        h = grid_r * tile_h + pad * 2
        sheet = Image.new("RGBA", (w, h), (23, 11, 9, 255))
        draw = ImageDraw.Draw(sheet)
        for i, (item_id, icon_img) in enumerate(chunk):
            c = i % grid_c
            r = i // grid_c
            x0 = pad + c * tile_w
            y0 = pad + r * tile_h
            # Slot frame matching rome-hud.css
            draw.rectangle([x0 + 4, y0 + 4, x0 + tile_w - 4, y0 + tile_w - 4], fill=(34, 19, 15, 255), outline=(140, 114, 65, 255), width=1)
            thumb = icon_img.resize((128, 128), Image.Resampling.LANCZOS)
            sheet.alpha_composite(thumb, (x0 + 10, y0 + 10))
            label = item_id if len(item_id) <= 19 else item_id[:18] + "."
            draw.text((x0 + 6, y0 + tile_w + 1), label, fill=(235, 222, 200, 255))
        out_sheet = qa_dir / f"roman_items_qa_sheet_{sheet_idx + 1}.png"
        sheet.convert("RGB").save(out_sheet, format="PNG", optimize=True)
        print(f"Wrote QA sheet: {out_sheet}", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--qa-dir", required=True)
    args = ap.parse_args()

    raw_dir = pathlib.Path(args.raw)
    out_dir = pathlib.Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    qa_dir = pathlib.Path(args.qa_dir)

    atlas = Image.new("RGBA", (COLS * CELL, ROWS * CELL), (0, 0, 0, 0))
    manifest_items: dict[str, dict[str, int]] = {}
    qa_cells: list[tuple[str, Image.Image]] = []
    min_cov = 1.0
    max_cov = 0.0
    low_cov_items: list[tuple[str, float]] = []

    for idx, item_id in enumerate(ORDERED_ITEM_IDS):
        raw_path = raw_dir / f"{item_id}.png"
        if not raw_path.is_file():
            raise FileNotFoundError(f"Missing rendered icon PNG: {raw_path}")
        cell_img, cov = normalize_icon(raw_path, CELL)
        if cov < 0.04:
            low_cov_items.append((item_id, cov))
        min_cov = min(min_cov, cov)
        max_cov = max(max_cov, cov)

        col = idx % COLS
        row = idx // COLS
        atlas.paste(cell_img, (col * CELL, row * CELL))
        manifest_items[item_id] = {"col": col, "row": row, "index": idx}
        qa_cells.append((item_id, cell_img))

    if low_cov_items:
        raise RuntimeError(f"Icons with suspiciously low alpha coverage (<4%): {low_cov_items}")

    atlas_webp = out_dir / "roman-items-atlas.webp"
    atlas.save(atlas_webp, format="WEBP", quality=90, method=5)

    manifest_path = out_dir / "manifest.json"
    manifest = {
        "version": 1,
        "atlas": "/worlds/cities/item-icons/roman-items-atlas.webp",
        "cols": COLS,
        "rows": ROWS,
        "cellSize": CELL,
        "width": COLS * CELL,
        "height": ROWS * CELL,
        "count": len(ORDERED_ITEM_IDS),
        "items": manifest_items,
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    build_qa_sheets(qa_cells, qa_dir)

    size_kb = atlas_webp.stat().st_size / 1024.0
    print(
        f"Packed {len(ORDERED_ITEM_IDS)} icons -> {atlas_webp} ({size_kb:.1f} KB), "
        f"coverage range {min_cov * 100:.1f}%..{max_cov * 100:.1f}%",
        flush=True,
    )


if __name__ == "__main__":
    main()
