"""Judges the baked icon atlas by its pixels: what the bar and the satchel really show.

  uv run --with pillow --with numpy python .agents/skills/tiny-glade-wearable-gear/scripts/icon_pixel_audit.py \
      [--atlas public/worlds/cities/item-icons/roman-items-atlas.webp] [--manifest <manifest.json>] [--worst 12]

The mesh gate (item_icon_gate.ts) reads vertex colours; this reads the finished picture, after the light
and the grade, where a clay that was quiet in the palette can still come out orange. Colour faults use the
same hue bands as the city's art frame gate, measured over each icon's opaque pixels:

  hot orange  hue 8..30,   sat >= 0.66, val >= 0.70   clay, copper and timber that shout
  lemon       hue 44..62,  sat >= 0.60, val >= 0.80   brass and gilt gone yellow
  lime        hue 62..98,  sat >= 0.62, val >= 0.72   fluorescent leaves
  violet      hue 235..300, sat >= 0.16, val >= 0.45  plum shade (a dyed purple thing is listed in ALLOW_VIOLET)

  yellow      hue 40..64,  sat >= 0.62, val >= 0.55   a whole piece in one strong yellow (gilt as a yellow sheet)
  loud        any hue, chroma >= 0.45                 strong colour at all: listed for a look, never failed

and three checks on the picture itself: it is neither murky nor chalky (mean luma), it fills its cell
(the larger side of its bounding box), and it is not one flat tone (luma spread). Exit 1 on any failure.
"""
import argparse
import colorsys
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../.."))

# name, limit on the share of an icon's opaque pixels, what it means
LIMITS = [
    ("hot_orange", 0.22, "saturated orange: dull the clay, copper or timber toward the palette's own value"),
    ("lemon", 0.14, "lemon yellow: brass and gilt lean ochre"),
    ("lime", 0.03, "fluorescent green: leaves are sage and olive"),
    ("violet", 0.06, "plum or lavender: shade is umber or cool grey"),
    ("yellow", 0.35, "a third of the icon is one strong yellow: gilt and brass are ochre with shade and wear, not a yellow sheet"),
]
# reported, not failed: a painted shield or a dyed cloak is strong colour by design; a pot or a tool is not
WATCH = [("loud", "strong colour of any hue (chroma >= 0.45): right for paint and dye, wrong for clay, timber and metal")]
# things that are purple by nature: the dye, the grape, the fig, amethyst
ALLOW_VIOLET_WORDS = ("purple", "tyrian", "grape", "fig", "amethyst", "murex", "praetexta", "picta", "wine", "plum", "violet", "trabea", "laticlav")
LUMA_MIN, LUMA_MAX = 0.26, 0.74
FILL_MIN = 0.78  # larger side of the icon's bounding box over the cell
SPREAD_MIN = 0.07  # standard deviation of luma over the icon


def measure(cell: np.ndarray) -> dict | None:
    alpha = cell[..., 3]
    mask = alpha > 0.5
    n = int(mask.sum())
    if n < 60:
        return None
    rgb = cell[..., :3][mask]
    mx = rgb.max(1)
    mn = rgb.min(1)
    val = mx
    sat = np.where(mx > 1e-6, (mx - mn) / np.maximum(mx, 1e-6), 0.0)
    d = np.maximum(mx - mn, 1e-6)
    r, g, b = rgb[:, 0], rgb[:, 1], rgb[:, 2]
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60.0
    luma = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    ys, xs = np.nonzero(mask)
    size = cell.shape[0]
    return {
        "hot_orange": float(((hue >= 8) & (hue <= 30) & (sat >= 0.66) & (val >= 0.70)).mean()),
        "lemon": float(((hue >= 44) & (hue <= 62) & (sat >= 0.60) & (val >= 0.80)).mean()),
        "lime": float(((hue > 62) & (hue <= 98) & (sat >= 0.62) & (val >= 0.72)).mean()),
        "violet": float(((hue >= 235) & (hue <= 300) & (sat >= 0.16) & (val >= 0.45)).mean()),
        # how much of the icon is strong colour of any hue: a piece is mostly quiet with one saturated note
        "loud": float(((mx - mn) >= 0.45).mean()),
        "yellow": float(((hue >= 40) & (hue <= 64) & (sat >= 0.62) & (val >= 0.55)).mean()),
        "luma": float(luma.mean()),
        "spread": float(luma.std()),
        "sat": float(sat.mean()),
        "fill": float(max(xs.max() - xs.min() + 1, ys.max() - ys.min() + 1) / size),
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--atlas", default=os.path.join(ROOT, "public/worlds/cities/item-icons/roman-items-atlas.webp"))
    ap.add_argument("--manifest", default="")
    ap.add_argument("--catalog", default="", help="json list of {id, name, category, gear}, for an atlas whose manifest does not carry them")
    ap.add_argument("--worst", type=int, default=10)
    ap.add_argument("--report", action="store_true", help="print every icon's numbers")
    args = ap.parse_args()
    manifest_path = args.manifest or os.path.join(os.path.dirname(args.atlas), "manifest.json")
    man = json.load(open(manifest_path))
    atlas = np.asarray(Image.open(args.atlas).convert("RGBA")).astype(np.float32) / 255.0
    cell = man["cellSize"]
    # the bake writes each icon's category into the manifest; --catalog supplies it for an older atlas
    info = {i: {"category": at.get("category", "all"), "gear": at.get("gear", False)} for i, at in man["items"].items()}
    if args.catalog:
        info = {it["id"]: it for it in json.load(open(args.catalog))}

    rows = []
    for item_id, at in man["items"].items():
        m = measure(atlas[at["row"] * cell:(at["row"] + 1) * cell, at["col"] * cell:(at["col"] + 1) * cell])
        if m is None:
            rows.append((item_id, None))
            continue
        rows.append((item_id, m))

    failures = []
    for item_id, m in rows:
        if m is None:
            failures.append(f"{item_id}: empty cell")
            continue
        meta = info.get(item_id, {})
        words = (item_id + " " + meta.get("name", "")).lower()
        for key, limit, why in LIMITS:
            if key == "violet" and any(w in words for w in ALLOW_VIOLET_WORDS):
                continue
            if m[key] > limit:
                failures.append(f"{item_id}: {key} {m[key]:.3f} > {limit} ({why})")
        if not LUMA_MIN <= m["luma"] <= LUMA_MAX:
            failures.append(f"{item_id}: mean luma {m['luma']:.3f} outside {LUMA_MIN}..{LUMA_MAX} (murky or chalky)")
        if m["fill"] < FILL_MIN:
            failures.append(f"{item_id}: fills {m['fill']:.2f} of its cell, under {FILL_MIN}")
        if m["spread"] < SPREAD_MIN:
            failures.append(f"{item_id}: luma spread {m['spread']:.3f} under {SPREAD_MIN} (one flat tone)")

    measured = [(i, m) for i, m in rows if m is not None]
    if args.report:
        print(f"{'icon':34s} orange  lemon   lime violet   loud   luma spread   sat  fill")
        for item_id, m in measured:
            print(f"{item_id:34s} {m['hot_orange']:6.3f} {m['lemon']:6.3f} {m['lime']:6.3f} {m['violet']:6.3f} {m['loud']:6.3f} {m['luma']:6.3f} {m['spread']:6.3f} {m['sat']:5.2f} {m['fill']:5.2f}")
    groups: dict[str, list[dict]] = {}
    for item_id, m in measured:
        meta = info.get(item_id, {})
        key = ("gear:" if meta.get("gear") else "") + meta.get("category", "all")
        groups.setdefault(key, []).append(m)
    print(f"{'group':18s}   n orange  lemon   lime violet   loud   luma spread   sat  fill")
    for key, ms in groups.items():
        mean = lambda k: float(np.mean([m[k] for m in ms]))  # noqa: E731
        print(f"{key:18s} {len(ms):3d} {mean('hot_orange'):6.3f} {mean('lemon'):6.3f} {mean('lime'):6.3f} {mean('violet'):6.3f} {mean('loud'):6.3f} {mean('luma'):6.3f} {mean('spread'):6.3f} {mean('sat'):5.2f} {mean('fill'):5.2f}")
    for key in [k for k, _l, _w in LIMITS] + [k for k, _w in WATCH]:
        top = sorted(measured, key=lambda r: -r[1][key])[: args.worst]
        print(f"most {key}: " + ", ".join(f"{i} {m[key]:.2f}" for i, m in top if m[key] > 0.005))
    print("dimmest: " + ", ".join(f"{i} {m['luma']:.2f}" for i, m in sorted(measured, key=lambda r: r[1]["luma"])[: args.worst]))
    print("smallest: " + ", ".join(f"{i} {m['fill']:.2f}" for i, m in sorted(measured, key=lambda r: r[1]["fill"])[: args.worst]))
    if failures:
        print(f"\nFAIL: {len(failures)} of {len(rows)} icons")
        for f in failures:
            print("  " + f)
        return 1
    print(f"\nPASS: {len(rows)} icons within limits")
    return 0


if __name__ == "__main__":
    sys.exit(main())
