#!/usr/bin/env python3
"""Pixel gate for Tiny Glade city review frames.

Measures, on every captured station frame, the faults a look can be measured for: a colour cast over paving and shade,
neon foliage, an over-saturated roofscape, flat untextured surfaces, too little fine detail, a washed-out or crushed
tonal range, a dusk without lit windows. It cannot judge beauty: frames that pass still go through the reference review
in SKILL.md, on the side-by-side sheets this script writes.

    uv run --with pillow --with numpy python \
      .agents/skills/tiny-glade-city-art-direction/scripts/art_frame_gate.py scratch/art-review/latest --sheets

    --stations FILE   station list (default: art_stations.json beside this script)
    --sheets          write <dir>/sheets/<station>.jpg: the frame beside its reference image, for the review
    --report          print every metric and fail on nothing (calibration, before/after tables)
    --references      print the same metrics for the reference frames themselves (what the limits are set from)
    --tighten         rewrite the station list from this capture: delete the open entries that are met, pull every
                      ratchet in to what was measured (4% margin), lower max_open to the entries left

The limits are the references' own numbers, not what the city happens to reach (see REFERENCE_NUMBERS below). A
station's kind picks its limits. A frame that misses one is a defect: fix it, or record it as an `open` entry (metric,
ratchet, since, issue), which is a debt held in view, never an excuse. Exit 1 when:

  - a frame breaks a limit it has no open entry for, or regresses past a ratchet;
  - an open entry is met and still in the list (stale debt), has no `since` date or no real `issue`, or its ratchet
    stands more than 12% away from what the frame now measures (a gain not locked in: run --tighten);
  - the list holds more open entries than its `max_open` (the debt may only go down: a new entry needs one paid first,
    or a new station, and is written up in the review);
  - an open entry is older than `max_age_days` and nobody with the say has accepted it (`accepted_by`);
  - a station has no frame, or its reference image is missing.
"""
import datetime
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]

# What the references themselves measure with metrics() below, resized to the stations' 1600 px width (--references
# prints this table again from the images). The limits are set from these, not from what Rome reaches:
#
#   frame                         violet   lime  hot_orange  luma_range  luma_p95   flat   detail
#   official-01 ruin, day, near    0.011  0.000    0.001       0.598      0.780    0.030   0.029
#   official-02 manor, day, mid    0.000  0.000    0.011       0.550      0.735    0.098   0.025
#   official-04 castle, day, air   0.004  0.000    0.001       0.720      0.863    0.056   0.025
#   official-03 cottage, night     0.000  0.000    0.000       0.260      0.343    0.189   0.013   warm lights 0.0016
#   official-05 town, night        0.077  0.000    0.000       0.284      0.376    0.242   0.013   warm lights 0.0009
#   official-08 street, night      0.002  0.000    0.000       0.361      0.376    0.290   0.011   warm lights 0.0012
#
# Rule of derivation: a colour fault may reach a little over the worst reference (violet 0.015 against 0.011, hot
# orange 0.03 against an autumn roofscape's 0.011, lime 0.001 against 0.000); tonal range must reach 80% of the
# weakest day reference (0.44; a far view through ten kilometres of air 0.30); flat area may be twice the worst
# reference at street distance (0.20), the worst reference itself at district distance (0.10) and from the air (0.06);
# detail must reach the weakest day reference (0.024 to 0.025). Night must be as readable as the darkest reference.
# Until 2026-12-03 the limits were what Rome had reached after its first review (hot orange 0.08, flat 0.36 / 0.20 /
# 0.10, detail 0.018 to 0.022, tonal range 0.34): a city could pass them and still be far from the references.
# (metric, comparison, limit, what breaking it looks like)
DAY = [
    ("violet_cast", "<=", 0.015, "lavender or violet over sunlit paving and shade: the sky fill, AO tint or grade is too purple"),
    ("lime", "<=", 0.001, "fluorescent yellow-green foliage: greens stay sage, olive and mint"),
    ("hot_orange", "<=", 0.030, "saturated orange over roofs or walls: clay needs families, weather and moss, washes need chalk"),
]
LIMITS = {
    "day-close": DAY + [
        ("luma_range", ">=", 0.44, "a washed-out or crushed tonal range: little light and shade"),
        ("flat", "<=", 0.20, "large flat untextured areas at street distance: surfaces lack stones, wash, wear or planting"),
        ("detail", ">=", 0.024, "too little fine detail at street distance"),
    ],
    "day-mid": DAY + [
        ("luma_range", ">=", 0.44, "a washed-out or crushed tonal range: little light and shade"),
        ("flat", "<=", 0.10, "large flat untextured areas: roofs, walls, paving or fields read as plain polygons"),
        ("detail", ">=", 0.025, "too little detail in a district view"),
    ],
    "day-far": DAY + [
        ("luma_range", ">=", 0.30, "the far view is a haze: no light and shade across the land"),
        ("flat", "<=", 0.06, "the far view reads as flat colour fields"),
        ("detail", ">=", 0.024, "the far view has no grain: fields, woods and roofs do not read"),
    ],
    "dusk": [
        ("violet_cast", "<=", 0.09, "purple or plum cast over dusk stone and plazas: keep twilight ambient cobalt-teal (G > R), never plum"),
        ("lime", "<=", 0.001, "fluorescent foliage at dusk"),
        ("warm_lights", ">=", 0.003, "no warm lit windows or lamps at dusk"),
        ("luma_p95", ">=", 0.30, "the dusk is crushed to black"),
        ("detail", ">=", 0.010, "nothing reads at dusk: walls, roofs and paving have gone to one tone"),
    ],
    "night": [
        ("violet_cast", "<=", 0.09, "purple or plum cast over night stone and plazas: keep night ambient cobalt-teal (G > R), never plum"),
        ("warm_lights", ">=", 0.001, "no warm lit windows or lamps at night"),
        ("luma_p95", ">=", 0.30, "the night is crushed to black"),
        ("detail", ">=", 0.010, "nothing reads at night: walls, roofs and paving have gone to one tone"),
    ],
}
# how far a ratchet may stand from what its frame measures before the gain counts as not locked in
SLACK = 0.12
# the margin --tighten leaves for capture noise
MARGIN = 0.04


def metrics(path: Path) -> dict[str, float]:
    rgb = np.asarray(Image.open(path).convert("RGB"), dtype=np.float32) / 255.0
    h, w, _ = rgb.shape
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    chroma = mx - mn
    val = mx
    sat = np.where(mx > 1e-5, chroma / np.maximum(mx, 1e-5), 0.0)
    safe = np.maximum(chroma, 1e-5)
    hue = np.where(mx == r, ((g - b) / safe) % 6.0, np.where(mx == g, (b - r) / safe + 2.0, (r - g) / safe + 4.0)) * 60.0
    hue = np.where(chroma < 1e-5, 0.0, hue)
    luma = 0.2126 * r + 0.7152 * g + 0.0722 * b

    # sky: blue-dominant and bright, or near-white cloud, in the upper part of the frame
    yy = np.arange(h, dtype=np.float32)[:, None] / h
    sky = (yy < 0.55) & (((b > r) & (b >= g * 0.97) & (val > 0.55) & (sat > 0.08)) | ((val > 0.86) & (sat < 0.12)))
    land = ~sky
    n_land = max(1, int(land.sum()))

    def share(mask) -> float:
        return float((mask & land).sum()) / n_land

    out = {
        "violet_cast": share((hue >= 235) & (hue <= 300) & (sat >= 0.16) & (val >= 0.45)),
        "lime": share((hue >= 62) & (hue <= 98) & (sat >= 0.62) & (val >= 0.72)),
        "hot_orange": share((hue >= 8) & (hue <= 30) & (sat >= 0.66) & (val >= 0.70)),
        "warm_lights": share((hue >= 25) & (hue <= 65) & (sat >= 0.12) & (val >= 0.82)),
    }
    p5, p95 = np.percentile(luma[land], [5, 95])
    out["luma_range"] = float(p95 - p5)
    out["luma_p95"] = float(p95)

    # flat: 12 px tiles of land whose luma barely varies
    t = 12
    hh, ww = (h // t) * t, (w // t) * t
    tile_std = luma[:hh, :ww].reshape(hh // t, t, ww // t, t).std(axis=(1, 3))
    tile_land = land[:hh, :ww].reshape(hh // t, t, ww // t, t).mean(axis=(1, 3)) > 0.9
    out["flat"] = float(((tile_std < 0.0065) & tile_land).sum()) / max(1, int(tile_land.sum()))

    # detail: mean gradient magnitude of land luma
    grad = np.hypot(np.abs(np.diff(luma, axis=1))[:-1, :], np.abs(np.diff(luma, axis=0))[:, :-1])
    out["detail"] = float(grad[land[:-1, :-1]].mean())
    return out


def sheet(frame: Path, reference: Path, station: dict, out: Path) -> None:
    left = Image.open(frame).convert("RGB")
    right = Image.open(reference).convert("RGB")
    height = 720
    left = left.resize((round(left.width * height / left.height), height), Image.LANCZOS)
    right = right.resize((round(right.width * height / right.height), height), Image.LANCZOS)
    band = 56
    canvas = Image.new("RGB", (left.width + right.width + 12, height + band), (24, 22, 20))
    canvas.paste(left, (0, band))
    canvas.paste(right, (left.width + 12, band))
    draw = ImageDraw.Draw(canvas)
    draw.text((10, 8), f"{station['id']}  [{station['kind']}]  year {station['year']}  hour {station['hour']}", fill=(236, 226, 204))
    draw.text((10, 30), f"look for: {station.get('look', '')}"[:230], fill=(196, 186, 164))
    draw.text((left.width + 22, 8), f"reference: {reference.name}", fill=(236, 226, 204))
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out, quality=88)


def round_to(value: float, up: bool) -> float:
    f = math.ceil if up else math.floor
    return f(value * 10000) / 10000


def tightened(value: float, op: str) -> float:
    """The ratchet a measured value earns: the value with a little room for capture noise, never past it."""
    return round_to(value * (1 + MARGIN), True) if op == "<=" else round_to(value * (1 - MARGIN), False)


def reference_table(config: dict) -> int:
    ref_dir = ROOT / config["references"]
    frames = sorted(ref_dir.glob("official-0*.jpg"))
    if not frames:
        print(f"no reference frames in {ref_dir}")
        return 2
    import tempfile
    keys = ["violet_cast", "lime", "hot_orange", "warm_lights", "luma_range", "luma_p95", "flat", "detail"]
    print("frame".ljust(18) + " ".join(k.rjust(11) for k in keys))
    with tempfile.TemporaryDirectory() as tmp:
        for p in frames:
            im = Image.open(p).convert("RGB")
            im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
            q = Path(tmp) / p.name
            im.save(q, quality=92)
            m = metrics(q)
            print(p.name.ljust(18) + " ".join(f"{m[k]:11.4f}" for k in keys))
    return 0


def main() -> int:
    args = sys.argv[1:]
    report = "--report" in args
    sheets = "--sheets" in args
    tighten = "--tighten" in args
    stations_path = HERE / "art_stations.json"
    skip = set()
    if "--stations" in args:
        i = args.index("--stations")
        stations_path = Path(args[i + 1])
        skip = {i, i + 1}
    dirs = [Path(a) for i, a in enumerate(args) if i not in skip and not a.startswith("--")]
    config = json.loads(stations_path.read_text())
    if "--references" in args:
        return reference_table(config)
    if not dirs:
        print(__doc__)
        return 2
    stations = {s["id"]: s for s in config["stations"]}
    failures = 0
    today = datetime.date.today()
    max_age = int(config.get("max_age_days", 45))
    open_count = sum(len(s.get("open", [])) for s in config["stations"])
    for d in dirs:
        frames = {p.stem: p for p in sorted(d.glob("*.jpg")) + sorted(d.glob("*.png"))}
        if not frames:
            print(f"no frames in {d}")
            return 2
        results = {}
        if report:
            for stem, frame in frames.items():
                m = metrics(frame)
                results[stem] = m
                print(f"{d.name}/{stem} [{stations.get(stem, {}).get('kind', 'no station')}]\n    " + "  ".join(f"{k}={v:.4f}" for k, v in m.items()))
            continue
        for sid, station in stations.items():
            frame = frames.get(sid)
            if frame is None:
                print(f"FAIL {sid}: no frame captured")
                failures += 1
                continue
            m = metrics(frame)
            results[sid] = {"kind": station["kind"], **m}
            opens = {o["metric"]: o for o in station.get("open", [])}
            limits = {name: (op, limit) for name, op, limit, _ in LIMITS[station["kind"]]}
            lines, state = [], "ok  "
            for name, tracked in opens.items():
                if name not in limits:
                    lines.append(f"an open entry on {name}, which a {station['kind']} station is not held to: delete it")
                    state = "FAIL"
                    failures += 1
            for name, op, limit, meaning in LIMITS[station["kind"]]:
                value = m[name]
                meets = value <= limit if op == "<=" else value >= limit
                tracked = opens.get(name)
                if meets:
                    if tracked:
                        if tighten:
                            lines.append(f"FIXED {name} {value:.4f} meets {op} {limit}: its open entry is deleted")
                            station["open"] = [o for o in station["open"] if o["metric"] != name]
                        else:
                            lines.append(f"STALE {name} {value:.4f} now meets {op} {limit} and its open entry is still listed: delete it (--tighten does) ({tracked.get('issue', '')})")
                            state = "FAIL"
                            failures += 1
                    continue
                if tracked:
                    ratchet = tracked["ratchet"]
                    held = value <= ratchet if op == "<=" else value >= ratchet
                    if not held:
                        lines.append(f"REGRESSED {name} {value:.4f} past its ratchet {ratchet} (limit {op} {limit}): {tracked.get('issue', '')}")
                        state = "FAIL"
                        failures += 1
                        continue
                    problems = []
                    since = None
                    try:
                        since = datetime.date.fromisoformat(tracked.get("since", ""))
                    except ValueError:
                        problems.append("no `since` date (YYYY-MM-DD): a debt is dated")
                    if len(tracked.get("issue", "")) < 40:
                        problems.append("no real `issue`: say what is wrong in the frame and what would fix it")
                    slack = abs(ratchet - value) / max(abs(value), 1e-6)
                    if slack > SLACK:
                        if tighten:
                            tracked["ratchet"] = tightened(value, op)
                            lines.append(f"TIGHTENED {name} ratchet {ratchet} -> {tracked['ratchet']} (measured {value:.4f})")
                        else:
                            problems.append(f"ratchet {ratchet} stands {slack * 100:.0f}% from the measured {value:.4f}: the gain is not locked in (set it to {tightened(value, op)}, or run --tighten)")
                    age = (today - since).days if since else 0
                    if since and age > max_age and not tracked.get("accepted_by"):
                        problems.append(f"open for {age} days (limit {max_age}): fix it, or have whoever owns the look accept it in writing (`accepted_by`)")
                    if problems:
                        for problem in problems:
                            lines.append(f"OPEN  {name}: {problem}")
                        state = "FAIL"
                        failures += 1
                        continue
                    lines.append(f"OPEN  {name} {value:.4f} (limit {op} {limit}, ratchet {tracked['ratchet']}, {age} d): {tracked['issue']}")
                    state = "open" if state == "ok  " else state
                    continue
                lines.append(f"{name} {value:.4f} (must be {op} {limit}): {meaning}")
                state = "FAIL"
                failures += 1
            if m["flat"] > 0.9 and station["kind"].startswith("day"):
                lines.append("the frame is almost one flat tone: the camera is probably inside a tree, a wall or the ground. Move the station's camera; do not ratchet this")
            print(f"{state} {sid} [{station['kind']}]")
            for line in lines:
                print(f"       {line}")
            if sheets:
                reference = ROOT / config["references"] / station["reference"]
                if not reference.exists():
                    print(f"FAIL {sid}: reference image missing: {reference} (restore the reference set before reviewing)")
                    failures += 1
                else:
                    sheet(frame, reference, station, d / "sheets" / f"{sid}.jpg")
        (d / "art_frame_metrics.json").write_text(json.dumps(results, indent=2))
    if report:
        return 0
    if tighten:
        for s in config["stations"]:
            if "open" in s and not s["open"]:
                del s["open"]
        left = sum(len(s.get("open", [])) for s in config["stations"])
        config["max_open"] = min(int(config.get("max_open", left)), left)
        stations_path.write_text(json.dumps(config, indent=2) + "\n")
        open_count = left
        print(f"\nstation list rewritten: {left} open entries, max_open {config['max_open']}")
    max_open = config.get("max_open")
    if max_open is None:
        print("FAIL the station list has no `max_open`: the number of open entries is a ceiling that only comes down")
        failures += 1
    elif open_count > int(max_open):
        print(f"FAIL {open_count} open entries, more than max_open {max_open}: the debt may only go down. Pay one first; raise max_open only for a new station's own defects, in the same change as its review")
        failures += 1
    print(f"\nopen entries: {open_count}" + (f" (ceiling {max_open})" if max_open is not None else ""))
    print("art frame gate: " + ("FAILED" if failures else "passed"))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
