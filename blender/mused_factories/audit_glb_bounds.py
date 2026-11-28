"""Audit glTF 2.0 `.glb` world-space bounds and Tiny Glade `_tg_detail` vertex attributes
for exported Mused factory models without requiring a live Blender session.

Strictly zero try/except blocks (fail-fast assertions only).
"""

import itertools
import json
import math
import pathlib
import struct
import sys

IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]


def multiply(a, b):
    return [sum(a[k * 4 + r] * b[c * 4 + k] for k in range(4)) for c in range(4) for r in range(4)]


def transform(m, p):
    return [sum(m[c * 4 + r] * p[c] for c in range(3)) + m[12 + r] for r in range(3)]


def node_matrix(node):
    if "matrix" in node:
        return node["matrix"]
    x, y, z, w = node.get("rotation", [0, 0, 0, 1])
    sx, sy, sz = node.get("scale", [1, 1, 1])
    tx, ty, tz = node.get("translation", [0, 0, 0])
    return [
        (1 - 2 * (y * y + z * z)) * sx,
        2 * (x * y + z * w) * sx,
        2 * (x * z - y * w) * sx,
        0,
        2 * (x * y - z * w) * sy,
        (1 - 2 * (x * x + z * z)) * sy,
        2 * (y * z + x * w) * sy,
        0,
        2 * (x * z + y * w) * sz,
        2 * (y * z - x * w) * sz,
        (1 - 2 * (x * x + y * y)) * sz,
        0,
        tx,
        ty,
        tz,
        1,
    ]


def audit_directory(glb_dir: pathlib.Path, require_tg_detail: bool = False) -> dict:
    result = {}
    for path in sorted(glb_dir.glob("*.glb")):
        raw = path.read_bytes()
        magic, version, length = struct.unpack_from("<III", raw)
        assert magic == 0x46546C67 and version == 2 and length == len(raw), path.name
        size, kind = struct.unpack_from("<II", raw, 12)
        assert kind == 0x4E4F534A, path.name
        data = json.loads(raw[20 : 20 + size])
        points = []
        triangles = [0]
        has_tg_detail = [False]

        def walk(index, parent):
            node = data["nodes"][index]
            m = multiply(parent, node_matrix(node))
            if "mesh" in node:
                for primitive in data["meshes"][node["mesh"]]["primitives"]:
                    attrs = primitive["attributes"]
                    if "_TG_DETAIL" in attrs or "_tg_detail" in attrs:
                        has_tg_detail[0] = True
                    pos_acc = data["accessors"][attrs["POSITION"]]
                    assert "min" in pos_acc and "max" in pos_acc, path.name
                    points.extend(
                        transform(m, p)
                        for p in itertools.product(*zip(pos_acc["min"], pos_acc["max"]))
                    )
                    if "indices" in primitive:
                        triangles[0] += data["accessors"][primitive["indices"]]["count"] // 3
            for child in node.get("children", []):
                walk(child, m)

        for root_idx in data["scenes"][data.get("scene", 0)]["nodes"]:
            walk(root_idx, IDENTITY)

        assert points, path.name
        assert all(math.isfinite(v) for p in points for v in p), path.name
        if require_tg_detail:
            assert has_tg_detail[0], f"Missing _tg_detail vertex attribute in {path.name}"

        result[path.stem] = {
            "min": [min(p[i] for p in points) for i in range(3)],
            "max": [max(p[i] for p in points) for i in range(3)],
            "triangles": triangles[0],
            "has_tg_detail": has_tg_detail[0],
        }
    return result


if __name__ == "__main__":
    root = pathlib.Path(__file__).resolve().parents[2]
    target_dir = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / "public/worlds/factories"
    assert target_dir.is_dir(), f"Directory does not exist: {target_dir}"
    audited = audit_directory(target_dir)
    print(f"Audited {len(audited)} GLB models in {target_dir}.")
