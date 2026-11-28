"""
Historical & Architectural Comparanda Harvester + Contact-Sheet Builder for Tiny Glade Scenes.
Queries Wikimedia Commons API with cross-process file-lock rate limiting (1 req/sec) and
assembles labeled dark-mode reference boards.
Run via:
  uv run --with requests --with pillow scripts/harvest_comparanda.py \
    --queries "Villa Regina Boscoreale,Pompeii sacro-idyllic fresco" \
    --limit 12 \
    --output-dir ./scratch/comparanda
Strictly zero try/except blocks.
"""

import argparse
import fcntl
import io
import json
import os
import sys
import time
from PIL import Image, ImageDraw, ImageOps
import requests

HEADERS = {
    "User-Agent": "TinyGladeEnvironmentStudio/1.0 (https://localhost; research@localhost)"
}
LOCK_PATH = "/tmp/tiny_glade_wikimedia_ratelimit.lock"
MIN_INTERVAL_SEC = 1.05


def rate_limited_get(url: str, params: dict[str, str] | None = None) -> requests.Response:
    os.makedirs(os.path.dirname(LOCK_PATH), exist_ok=True)
    with open(LOCK_PATH, "a+", encoding="utf-8") as lock_file:
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
        lock_file.seek(0)
        content = lock_file.read().strip()
        if content:
            last_ts = float(content)
            elapsed = time.monotonic() - last_ts
            if 0.0 <= elapsed < MIN_INTERVAL_SEC:
                time.sleep(MIN_INTERVAL_SEC - elapsed)
        resp = requests.get(url, params=params, headers=HEADERS, timeout=25)
        lock_file.seek(0)
        lock_file.truncate()
        lock_file.write(f"{time.monotonic():.6f}")
        lock_file.flush()
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)
    return resp


def build_contact_sheet(
    items: list[tuple[str, str]],
    title: str,
    subtitle: str,
    out_path: str,
    cols: int = 3,
    cell_w: int = 480,
    cell_h: int = 310,
) -> None:
    header_h = 74
    rows = (len(items) + cols - 1) // cols
    w = cols * cell_w + 24
    h = header_h + rows * cell_h + 18
    sheet = Image.new("RGB", (w, h), (22, 20, 24))
    draw = ImageDraw.Draw(sheet)
    draw.rectangle([(0, 0), (w, header_h - 8)], fill=(33, 29, 36))
    draw.text((20, 15), title, fill=(248, 236, 216))
    draw.text((20, 41), subtitle, fill=(196, 178, 164))

    for idx, (label, fp) in enumerate(items):
        im = ImageOps.fit(
            Image.open(fp).convert("RGB"),
            (cell_w - 14, cell_h - 32),
            Image.Resampling.LANCZOS,
        )
        c = idx % cols
        r = idx // cols
        x0 = 12 + c * cell_w + 7
        y0 = header_h + r * cell_h + 4
        sheet.paste(im, (x0, y0))
        draw.text((x0 + 2, y0 + cell_h - 25), label[:54], fill=(235, 224, 206))

    sheet.save(out_path, quality=91)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Harvest Wikimedia Commons architectural comparanda and build a contact sheet."
    )
    parser.add_argument(
        "--queries",
        required=True,
        help="Comma-separated search queries (e.g. 'Cotswold watermill,Medieval stone bridge')",
    )
    parser.add_argument(
        "--limit",
        type=int,
        required=True,
        help="Maximum number of reference images to download",
    )
    parser.add_argument(
        "--output-dir",
        required=True,
        help="Output directory for downloaded images, manifest.json, and contact_sheet.jpg",
    )
    args = parser.parse_args()

    out_dir = os.path.abspath(args.output_dir)
    img_dir = os.path.join(out_dir, "images")
    os.makedirs(img_dir, exist_ok=True)

    queries = [q.strip() for q in args.queries.split(",") if q.strip()]
    per_query = max(3, (args.limit // max(1, len(queries))) + 2)

    candidates: list[tuple[str, str]] = []
    seen_titles: set[str] = set()

    for q in queries:
        params = {
            "action": "query",
            "generator": "search",
            "gsrsearch": f"filetype:bitmap {q}",
            "gsrnamespace": "6",
            "gsrlimit": str(per_query),
            "prop": "imageinfo",
            "iiprop": "url|mime",
            "iiurlwidth": "800",
            "format": "json",
        }
        resp = rate_limited_get("https://commons.wikimedia.org/w/api.php", params=params)
        if resp.status_code != 200:
            sys.stderr.write(f"Warning: Wikimedia query '{q}' returned HTTP {resp.status_code}\n")
            continue
        pages = resp.json().get("query", {}).get("pages", {})
        for _, page in pages.items():
            title = page.get("title", "")
            if title in seen_titles:
                continue
            iinfo = page.get("imageinfo", [])
            if not iinfo:
                continue
            mime = iinfo[0].get("mime", "")
            thumb = iinfo[0].get("thumburl") or iinfo[0].get("url")
            if thumb and mime in ("image/jpeg", "image/png"):
                seen_titles.add(title)
                clean_title = title.replace("File:", "").encode("ascii", "ignore").decode("ascii")[:48]
                candidates.append((clean_title, thumb))

    saved_items: list[tuple[str, str]] = []
    manifest_records: list[dict[str, str]] = []

    for title, url in candidates:
        if len(saved_items) >= args.limit:
            break
        img_resp = rate_limited_get(url)
        ctype = img_resp.headers.get("Content-Type", "")
        if img_resp.status_code == 200 and ctype.startswith("image/") and len(img_resp.content) > 5000:
            idx = len(saved_items) + 1
            fp = os.path.join(img_dir, f"ref_{idx:02d}.jpg")
            im = Image.open(io.BytesIO(img_resp.content)).convert("RGB")
            im.save(fp, quality=90)
            label = f"R{idx:02d}: {title}"
            saved_items.append((label, fp))
            manifest_records.append({"id": idx, "title": title, "url": url, "path": fp})

    if not saved_items:
        sys.stderr.write("Error: No comparanda images matched the given queries.\n")
        sys.exit(1)

    sheet_path = os.path.join(out_dir, "comparanda_contact_sheet.jpg")
    build_contact_sheet(
        saved_items,
        "ARCHITECTURAL & HISTORICAL COMPARANDA STUDY BOARD",
        f"Queries: {' | '.join(queries)[:110]}",
        sheet_path,
    )

    manifest_path = os.path.join(out_dir, "comparanda_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as mf:
        json.dump(
            {
                "queries": queries,
                "count": len(saved_items),
                "contact_sheet": sheet_path,
                "images": manifest_records,
            },
            mf,
            indent=2,
        )

    print(f"Success! Saved {len(saved_items)} comparanda images and contact sheet to: {sheet_path}")


if __name__ == "__main__":
    main()
