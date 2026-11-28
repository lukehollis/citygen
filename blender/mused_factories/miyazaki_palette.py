"""Miyazaki 16 (Lospec, by Pixelsnorf) + Tiny Glade `_tg_detail` sub_type palette table
for all 11 Mused Historical Factory & Supply-Chain Simulators.

Strictly zero try/except blocks (fail-fast validation only).
"""

PALETTE = {
    "ink": "232228",
    "navy": "284261",
    "umber": "5f5854",
    "olive": "878573",
    "khaki": "b8b095",
    "mint": "c3d5c7",
    "cream": "ebecdc",
    "teal": "2485a6",
    "sky": "54bad2",
    "brown": "754d45",
    "red": "c65046",
    "salmon": "e6928a",
    "forest": "1e7453",
    "grass": "55a058",
    "lime": "a1bf41",
    "gold": "e3c054",
}

MATERIALS = {
    "stone": [("cream", 0.55), ("khaki", 0.30), ("gold", 0.10), ("salmon", 0.05)],
    "light": [("cream", 0.88), ("gold", 0.12)],
    "plaster": [("cream", 0.90), ("gold", 0.10)],
    "plaster-ivory": [("cream", 0.70), ("khaki", 0.22), ("salmon", 0.08)],
    "plaster-honey": [("gold", 0.55), ("cream", 0.45)],
    "plaster-salmon": "salmon",
    "plaster-sage": [("mint", 0.60), ("olive", 0.40)],
    "mint-plaster": "mint",
    "sand": [("khaki", 0.50), ("gold", 0.30), ("salmon", 0.20)],
    "earth": [("khaki", 0.50), ("brown", 0.40), ("salmon", 0.10)],
    "earth-light": [("khaki", 0.60), ("gold", 0.22), ("salmon", 0.18)],
    "soil": [("brown", 0.60), ("umber", 0.40)],
    "steppe-plaster": [("khaki", 0.40), ("cream", 0.30), ("gold", 0.18), ("salmon", 0.12)],
    "steppe-dry": [("khaki", 0.60), ("gold", 0.25), ("salmon", 0.15)],
    "steppe-shadow": "brown",
    "qin-earth-sun": [("khaki", 0.65), ("brown", 0.20), ("salmon", 0.15)],
    "qin-earth-side": [("khaki", 0.60), ("brown", 0.40)],
    "qin-earth-light": [("khaki", 0.60), ("gold", 0.24), ("salmon", 0.16)],
    "qin-floor-brick": [("olive", 0.60), ("umber", 0.40)],
    "brick": [("red", 0.55), ("brown", 0.45)],
    "brick-warm": [("red", 0.70), ("brown", 0.30)],
    "brick-ochre": [("gold", 0.55), ("brown", 0.45)],
    "brick-deep": [("brown", 0.80), ("red", 0.20)],
    "brick-rose": [("red", 0.60), ("salmon", 0.40)],
    "london-brick": [("brown", 0.65), ("red", 0.35)],
    "london-light": [("salmon", 0.70), ("khaki", 0.30)],
    "steppe-brick": [("khaki", 0.65), ("red", 0.35)],
    "tile": [("red", 0.85), ("salmon", 0.15)],
    "tile-warm": [("red", 0.75), ("brown", 0.25)],
    "tile-pale": [("salmon", 0.60), ("khaki", 0.40)],
    "clay": [("red", 0.70), ("gold", 0.30)],
    "slate-blue": "navy",
    "slate-grey": [("umber", 0.55), ("navy", 0.45)],
    "mint-slate": [("navy", 0.65), ("olive", 0.35)],
    "iron": [("navy", 0.50), ("umber", 0.50)],
    "glass-blue": [("navy", 0.60), ("teal", 0.40)],
    "london-glass": [("navy", 0.75), ("teal", 0.25)],
    "glass-warm": [("mint", 0.50), ("khaki", 0.50)],
    "gold": "gold",
    "dark": [("ink", 0.75), ("brown", 0.25)],
    "wood": "brown",
    "woodlight": [("brown", 0.60), ("gold", 0.40)],
    "door-sage": [("forest", 0.65), ("khaki", 0.35)],
    "door-teal": [("teal", 0.70), ("navy", 0.30)],
    "door-ochre": [("gold", 0.70), ("brown", 0.30)],
    "sash": "cream",
    "london-sash": "cream",
    "cloth": [("cream", 0.80), ("gold", 0.20)],
    "red": "red",
    "blue": "teal",
    "skin": [("salmon", 0.55), ("brown", 0.45)],
    "green": "grass",
    "tea": [("forest", 0.60), ("grass", 0.40)],
    "leaf-deep": "forest",
    "leaf-soft": "grass",
    "leaf-light": [("lime", 0.70), ("grass", 0.30)],
    "leaf-shadow": [("forest", 0.75), ("navy", 0.25)],
    "steppe-green": [("grass", 0.65), ("olive", 0.35)],
    "steppe-leaf": [("lime", 0.60), ("grass", 0.40)],
    "steppe-stem": "olive",
    "reed": [("khaki", 0.50), ("gold", 0.38), ("salmon", 0.12)],
    "steppe-water": "teal",
    "paddy-water": [("teal", 0.55), ("mint", 0.45)],
}

for idx, gold_weight in enumerate([0.10, 0.08, 0.12, 0.10]):
    MATERIALS[f"casing-limestone-{idx}"] = [("cream", 1.0 - gold_weight), ("gold", gold_weight)]

ASSET_OVERRIDES = {
    ("hero-silk", "sand"): "steppe-plaster",
    ("hero-silk", "brick"): "steppe-brick",
    ("palm", "green"): "leaf-shadow",
}

WORLD_ARCHITECTURAL_KITS = {
    "eic": "georgian_british",
    "giza": "egyptian_old_kingdom",
    "silk": "silk_sogdian",
    "voc": "dutch_voc",
    "qin": "qin_han",
    "hanse": "hanseatic",
    "canal": "tang_ming",
    "toyota": "postwar_japanese",
    "mint": "georgian_british",
    "venice": "venetian",
    "woolwich": "victorian_industrial",
}


def mix(spec):
    if isinstance(spec, str):
        return PALETTE[spec]
    total = sum(w for _, w in spec)
    rgb = [
        sum(int(PALETTE[name][i : i + 2], 16) * w for name, w in spec) / total
        for i in (0, 2, 4)
    ]
    return "".join("%02x" % round(min(255, max(0, v))) for v in rgb)


def hex_for(key, fallback=None, asset=None):
    base = key.split(".")[0]
    base = ASSET_OVERRIDES.get((asset, base), base)
    if base in MATERIALS:
        return "#" + mix(MATERIALS[base])
    return fallback


def linear(hex_str):
    clean = hex_str.lstrip("#")

    def to_lin(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return tuple(to_lin(int(clean[i : i + 2], 16) / 255.0) for i in (0, 2, 4)) + (1.0,)


if __name__ == "__main__":
    for mat_key in sorted(MATERIALS):
        print(mat_key, hex_for(mat_key))
