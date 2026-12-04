"""Packs rendered icon strips into one sheet, every icon the same size in its cell.

  uv run --with pillow --with numpy python pack_icons.py --out sheet.webp --cols 16 --cell 160 --super 2 [--fill 0.88] strip-00.png strip-02.png ...

Each strip is rows of cells drawn at `cell * super` pixels on a transparent ground. The studio frames a
piece by its box, so a crested helmet comes out smaller in its cell than a round pot: here each cell is
cut to what is drawn in it, scaled so its larger side is `fill` of the cell, and centred. Scaling is done
on premultiplied colour so no dark or light fringe is left round the edge. Prints one line of JSON:
{"size": [w, h], "cells": n, "empty": [index...], "enlarged": [index...]}.
"""
import argparse
import json

import numpy as np
from PIL import Image


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--cols", type=int, required=True)
    ap.add_argument("--cell", type=int, required=True)
    ap.add_argument("--super", dest="supersample", type=int, default=2)
    ap.add_argument("--fill", type=float, default=0.88)
    ap.add_argument("--count", type=int, default=0, help="number of cells that hold an icon (the rest stay empty)")
    ap.add_argument("strips", nargs="+")
    args = ap.parse_args()

    big = args.cell * args.supersample
    cells: list[Image.Image] = []
    for path in args.strips:
        im = Image.open(path).convert("RGBA")
        for r in range(im.height // big):
            for c in range(args.cols):
                cells.append(im.crop((c * big, r * big, (c + 1) * big, (r + 1) * big)))
    count = args.count or len(cells)
    rows = -(-count // args.cols)
    sheet = Image.new("RGBA", (args.cols * args.cell, rows * args.cell), (0, 0, 0, 0))
    empty: list[int] = []
    enlarged: list[int] = []
    for i, cell in enumerate(cells[:count]):
        alpha = np.asarray(cell)[..., 3]
        ys, xs = np.nonzero(alpha > 10)
        if len(xs) < 40:
            empty.append(i)
            continue
        box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
        w, h = box[2] - box[0], box[3] - box[1]
        scale = args.fill * args.cell / max(w, h)
        if scale > 1.0:
            enlarged.append(i)
        tw, th = max(1, round(w * scale)), max(1, round(h * scale))
        piece = cell.crop(box).convert("RGBa").resize((tw, th), Image.LANCZOS).convert("RGBA")
        x = (i % args.cols) * args.cell + (args.cell - tw) // 2
        y = (i // args.cols) * args.cell + (args.cell - th) // 2
        sheet.paste(piece, (x, y))
    sheet.save(args.out, "WEBP", quality=93, method=6)
    print(json.dumps({"size": list(sheet.size), "cells": count, "empty": empty, "enlarged": enlarged}))


if __name__ == "__main__":
    main()
