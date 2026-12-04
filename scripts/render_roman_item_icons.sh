#!/usr/bin/env bash
set -euo pipefail

# Re-renders all 240 Roman 3D prop inventory icons across 4 parallel Blender 5.0 shards,
# packs the 16x15 WebP sprite atlas + manifest into public/worlds/cities/item-icons/,
# and runs the catalog parity verification gate.

BLENDER="${BLENDER_BIN:-/Applications/Blender.app/Contents/MacOS/Blender}"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
RAW_DIR="${1:-/tmp/roman_item_icons_raw}"
QA_DIR="${2:-/tmp/roman_item_icons_qa}"

rm -rf "$RAW_DIR"
mkdir -p "$RAW_DIR" "$QA_DIR"

for shard in 0 1 2 3; do
  "$BLENDER" -b --factory-startup \
    --python "$ROOT_DIR/blender/mused_cities/roman_item_icons/render_roman_item_icons.py" -- \
    --out "$RAW_DIR" --shard "$shard/4" &
done
wait

uv run --with pillow python "$ROOT_DIR/blender/mused_cities/roman_item_icons/pack_atlas.py" \
  --raw "$RAW_DIR" \
  --out-dir "$ROOT_DIR/public/worlds/cities/item-icons" \
  --qa-dir "$QA_DIR"

bun "$ROOT_DIR/scripts/verify_roman_item_catalog.ts"
