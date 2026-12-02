"""
Tiny Glade style-calibration diorama: ONE Roman street corner, Subura, c. 320 CE.

Builds, from an empty Blender 4.2+ / 5.0 scene, a 30 m x 24 m study of three insulae sharing
party walls on a basalt-paved street corner, entirely inside the collection
`TG_InsulaStyleStudy`. Every number that the Three.js generator should port lives in the
STYLE CONSTANTS block below and is mirrored in `references/roman_insula_style_targets.md`.

Run inside Blender:
    blender --python build_insula_style_study.py -- --save --render
or from a live session (Blender MCP):
    import importlib.util
    spec = importlib.util.spec_from_file_location("insula_study", "<this file>")
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    mod.build_all(save=True, render=True)

Reuses the Tiny Glade Blender kit (`tiny-glade-blender-kit/scripts/tg_mesh_kit.py`) for bevelled
face-poked ashlar blocks, lathes, tubes, quoins, belt courses, Voronoi flagstones, meniscus
water, forking ivy and moss, and keeps the kit's `_tg_detail` vertex contract
(pieceHash, subType + gradT, bevelEdgeMask) on every mesh.

Project rule: explicit `if` validation only; this file contains no error-trapping blocks.
"""

from __future__ import annotations

import importlib
import math
import os
import random
import sys
import time

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

# ==============================================================================
# 0. PATHS
# ==============================================================================
_THIS_FILE = os.path.abspath(__file__) if "__file__" in globals() else ""
_KIT_FALLBACK = "/Users/lrh/Projects/citygen/.agents/skills/tiny-glade-blender-kit/scripts"
_REF_FALLBACK = "/Users/lrh/Projects/citygen/.agents/skills/tiny-glade-city-generation/references"
_BLEND_FALLBACK = "/Users/lrh/Projects/citygen/blender/roman_insula_style_study.blend"


def _resolve_paths() -> tuple[str, str, str]:
    kit_dir, ref_dir, blend_path = _KIT_FALLBACK, _REF_FALLBACK, _BLEND_FALLBACK
    if _THIS_FILE:
        skill_dir = os.path.dirname(os.path.dirname(_THIS_FILE))
        skills_root = os.path.dirname(skill_dir)
        cand_kit = os.path.join(skills_root, "tiny-glade-blender-kit", "scripts")
        if os.path.isfile(os.path.join(cand_kit, "tg_mesh_kit.py")):
            kit_dir = cand_kit
        cand_ref = os.path.join(skill_dir, "references")
        if os.path.isdir(cand_ref):
            ref_dir = cand_ref
        project_root = os.path.dirname(os.path.dirname(skills_root))
        cand_blend_dir = os.path.join(project_root, "blender")
        if os.path.isdir(cand_blend_dir):
            blend_path = os.path.join(cand_blend_dir, "roman_insula_style_study.blend")
    return kit_dir, ref_dir, blend_path


KIT_DIR, REF_DIR, BLEND_PATH = _resolve_paths()
if KIT_DIR not in sys.path:
    sys.path.insert(0, KIT_DIR)

import tg_mesh_kit as tg  # noqa: E402

importlib.reload(tg)

COLLECTION_NAME = "TG_InsulaStyleStudy"
PFX = "TGS_"
SEED = 320

# ==============================================================================
# 1. STYLE CONSTANTS (metres, radians unless noted) - the numbers to port
# ==============================================================================
# --- site -------------------------------------------------------------------
HALF_X, HALF_Y = 15.0, 12.0  # diorama is 30 m (E-W) x 24 m (N-S), centred on the origin
FLOOR = 0.26  # crepido (footway) top above the carriageway joint level = building floor datum
MAIN_Y0, MAIN_Y1 = -8.1, -5.3  # E-W carriageway, 2.8 m between kerb faces
SIDE_X0, SIDE_X1 = 6.9, 9.5  # N-S carriageway, 2.6 m between kerb faces
N_FOOT_W, S_FOOT_W, W_FOOT_W, E_FOOT_W = 1.1, 0.9, 0.9, 0.8  # footway widths incl. kerb
BUILD_Y = MAIN_Y1 + N_FOOT_W  # -4.2 : street frontage line of insulae A and B
BUILD_X = SIDE_X0 - W_FOOT_W  # 6.0  : side-street frontage line of insulae A and C
MAIN_YC, MAIN_HALF = 0.5 * (MAIN_Y0 + MAIN_Y1), 0.5 * (MAIN_Y1 - MAIN_Y0)
SIDE_XC, SIDE_HALF = 0.5 * (SIDE_X0 + SIDE_X1), 0.5 * (SIDE_X1 - SIDE_X0)

# --- basalt (silex) carriageway ----------------------------------------------
PAVER_SPACING = 0.62  # mean seed spacing -> stones 0.45-0.95 m across
PAVER_DROP = 0.14  # fraction of seeds removed so some stones grow to ~0.9 m
PAVER_JOINT = 0.045  # joint width between stones (dark earth shows through)
PAVER_BEVEL = 0.05  # top arris chamfer, ~8 % of stone size
PAVER_DOME = 0.022  # centre of each stone rises (pillow)
PAVER_HEIGHT_JIT = 0.014  # per-stone height jitter (+-)
PAVER_TILT = 0.022  # per-stone random tilt (rise/run, +-)
STREET_CROWN = 0.075  # camber: centre line above kerb foot
RUT_DEPTH, RUT_OFFSET, RUT_SIGMA = 0.03, 0.72, 0.12  # twin wheel ruts, 1.44 m gauge

# --- kerbs, footways, stepping stones ----------------------------------------
KERB_W, KERB_LEN = 0.33, (0.62, 1.15)
KERB_BEVEL = 0.034
STEP_STONE = (0.92, 0.56)  # along street x across street
STEP_STONE_BEVEL = 0.075

# --- brick-faced concrete (opus latericium) at Tiny Glade chunk scale -----------
BRICK_COURSE = 0.112  # course pitch = brick 0.088 + bed joint 0.024 (about 2x real Roman)
BRICK_H = 0.088
BRICK_LEN = (0.40, 0.56)
BRICK_JOINT = 0.024
BRICK_PROUD = 0.032  # brick face stands proud of the recessed mortar plane
BRICK_BEVEL = 0.013  # 15 % of brick height
BRICK_ROLL = 0.014  # in-plane rotation jitter (+- rad)
BRICK_PROUD_JIT = 0.007

# --- ashlar (opus quadratum garden wall / kerb / fountain) ---------------------
ASHLAR_COURSE = (0.28, 0.34)
ASHLAR_LEN = (0.52, 0.92)
ASHLAR_JOINT = 0.014
ASHLAR_BEVEL = 0.032  # ~10 % of course height
ASHLAR_YAW = 0.014
ASHLAR_SHIFT = 0.014

# --- wall bodies and openings -------------------------------------------------
WALL_REVEAL = 0.30  # window reveal depth (face of wall to dark interior plane)
SHOP_REVEAL = 0.52  # taberna jamb depth (full wall thickness)
SHOP_ROOM_DEPTH = 3.1
BODY_BEVEL = 0.035  # soft plaster arris radius on corners and reveals
BODY_CELL = 0.9  # max plaster quad size so the warp field can bend walls
LINTEL_H, LINTEL_BEAR = 0.30, 0.30
THRESH_H = 0.16
WIN_W, WIN_H, WIN_SILL = 0.95, 1.40, 0.95  # upper windows, sill height above storey floor
PERGULA_W, PERGULA_H = 0.85, 0.70

# --- tegula + imbrex roofs -------------------------------------------------------
ROOF_PITCH_DEG = 22.0
TILE_W = 0.52  # tegula module across the slope (real 0.45-0.48)
TILE_EXPOSURE = 0.50  # visible length per course
TILE_OVERLAP = 0.10
TILE_THICK = 0.048
TILE_STEP = 0.056  # each course's lower lip rides this far above the roof plane
TILE_BEVEL = 0.013
TILE_TAPER = 0.94
TILE_GAP = 0.014
TILE_YAW = 0.02
TILE_SLIDE = 0.016
TILE_SLIP_CHANCE = 0.03
IMBREX_R = (0.088, 0.070)
EAVE_OVERHANG = 0.55
GABLE_OVERHANG = 0.32
EAVE_RAGGED = 0.05  # eave-course tiles slide 0..5 cm past the line

# --- timber ---------------------------------------------------------------------
BALCONY_PROJ = 0.95
BALCONY_RAIL_H = 0.95
SHUTTER_THICK = 0.034

# --- global "nothing razor-straight" warp ------------------------------------------
WARP_BASE = 0.012
WARP_PER_M = 0.0042  # +4.2 mm of wander per metre of height (6-7 cm at the eaves)
WARP_LAMBDA = 8.5

# --- lighting -------------------------------------------------------------------
SUN_AZIMUTH_DEG = 220.0  # compass bearing of the sun (clockwise from north/+Y): low in the SW
SUN_ELEVATION_DEG = 30.0
SUN_COLOR = (1.0, 0.84, 0.64)
SUN_STRENGTH = 4.2  # W/m2: a white wall facing the sun reads 4.2/pi = 1.34 scene-linear
SUN_ANGLE_DEG = 3.2  # angular diameter -> soft shadow edge
SKY_ZENITH = "#6470cf"
SKY_HORIZON = "#d6c3e6"
SKY_GROUND = "#857b98"
SKY_STRENGTH = 0.34  # what lights the scene (hemisphere fill)
SKY_VIEW_STRENGTH = 0.9  # what the camera sees behind the roofs

# --- palette (albedo, sRGB hex) -----------------------------------------------------
PAL = {
    "limewash_ochre": "#e6c995",
    "limewash_rose": "#e0a58f",
    "limewash_cream": "#efe3cc",
    "limewash_dado": "#a24a38",
    "plaster_yard": "#d9c3a0",
    "brick": "#b9694a",
    "brick_dark": "#8c4c3c",
    "brick_pale": "#d3a074",
    "mortar": "#a58b72",
    "travertine": "#eadcc0",
    "limestone_honey": "#e0c592",
    "tufa_rose": "#d3a985",
    "river_dove": "#b9b0a6",
    "fieldstone": "#a89c80",
    "basalt": "#6c656d",
    "basalt_warm": "#75635c",
    "basalt_blue": "#4d5670",
    "joint_earth": "#4b3a37",
    "footway_earth": "#b9936a",
    "garden_earth": "#9a7d57",
    "tile": "#c46a48",
    "tile_pale": "#d9a275",
    "tile_moss": "#8b8a4a",
    "oak": "#7b5233",
    "plank": "#a67c4f",
    "shutter_olive": "#7b8748",
    "shutter_teal": "#4c8581",
    "shutter_oxblood": "#93402f",
    "shutter_ochre": "#cf9238",
    "iron": "#3d3a40",
    "interior_dark": "#2e222a",
    "interior_room": "#7a5540",
    "amphora": "#c77a4c",
    "wicker": "#b88d4c",
    "produce_red": "#b93d2c",
    "produce_gold": "#d9a63a",
    "cloth_cream": "#ecdfc2",
    "cloth_madder": "#b9482f",
    "foliage": "#a3bf4b",
    "foliage_deep": "#6a9a4c",
    "ivy": "#5f8a3a",
    "bark": "#5a4030",
    "moss": "#7d9440",
    "grass": "#a2ac52",
    "cloud": "#f7e3d6",
    "water": "#4fa39a",
    "backdrop": "#a8939c",
}


# ==============================================================================
# 2. SMALL GEOMETRY HELPERS
# ==============================================================================
def orient_outward(vs: list, fs: list) -> list:
    """Flips faces of an origin-centred convex piece so every normal points away from the origin."""
    out = []
    for f in fs:
        ax, ay, az = vs[f[0]]
        bx, by, bz = vs[f[1]]
        cx, cy, cz = vs[f[2]]
        nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay)
        ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az)
        nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        mx = sum(vs[i][0] for i in f)
        my = sum(vs[i][1] for i in f)
        mz = sum(vs[i][2] for i in f)
        out.append(tuple(f) if nx * mx + ny * my + nz * mz >= 0.0 else tuple(reversed(f)))
    return out


def geo_plain_box(hx: float, hy: float, hz: float) -> tuple[list, list, list]:
    vs = [
        (-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz),
        (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz),
    ]
    fs = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return vs, fs, [0.0] * 8


def geo_chamfer_box(hx: float, hy: float, hz: float, b: float) -> tuple[list, list, list]:
    """24-vertex box with every edge chamfered by `b` (44 triangles). Light timber/trim piece."""
    b = min(b, 0.45 * min(hx, hy, hz))
    vs = []
    for iz in (-1, 1):
        for iy in (-1, 1):
            for ix in (-1, 1):
                vs.append((ix * hx, iy * (hy - b), iz * (hz - b)))
                vs.append((ix * (hx - b), iy * hy, iz * (hz - b)))
                vs.append((ix * (hx - b), iy * (hy - b), iz * hz))

    def cid(ix: int, iy: int, iz: int) -> int:
        return ((1 if ix > 0 else 0) + (2 if iy > 0 else 0) + (4 if iz > 0 else 0)) * 3

    ring = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    fs = []
    for s in (-1, 1):
        fs.append(tuple(cid(s, a, c) + 0 for a, c in ring))
        fs.append(tuple(cid(a, s, c) + 1 for a, c in ring))
        fs.append(tuple(cid(a, c, s) + 2 for a, c in ring))
    for i in (-1, 1):
        for j in (-1, 1):
            fs.append((cid(-1, i, j) + 1, cid(1, i, j) + 1, cid(1, i, j) + 2, cid(-1, i, j) + 2))
            fs.append((cid(i, -1, j) + 0, cid(i, 1, j) + 0, cid(i, 1, j) + 2, cid(i, -1, j) + 2))
            fs.append((cid(i, j, -1) + 0, cid(i, j, 1) + 0, cid(i, j, 1) + 1, cid(i, j, -1) + 1))
    for c in range(8):
        fs.append((c * 3, c * 3 + 1, c * 3 + 2))
    return vs, orient_outward(vs, fs), [0.15] * 24


def geo_relief(
    hx: float, hy: float, hz: float, b: float, taper: float = 1.0, with_back: bool = False
) -> tuple[list, list, list]:
    """
    12-vertex facing block (18 triangles): full outline at the back, chamfer ring, inset front
    face on local +Y. Used for bricks (front = wall normal) and tegulae (front = roof normal).
    `_tg_detail.z` edge mask: 1 on the chamfer ring, 0 on the front face.
    """
    b = min(b, 0.45 * min(hx, hz), 1.7 * hy)
    vs = [
        (-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz),
        (-hx, hy - b, -hz), (hx, hy - b, -hz), (hx, hy - b, hz), (-hx, hy - b, hz),
        (-(hx - b), hy, -(hz - b)), (hx - b, hy, -(hz - b)), (hx - b, hy, hz - b), (-(hx - b), hy, hz - b),
    ]
    if taper != 1.0:
        vs = [((x * taper if z > 0.0 else x), y, z) for x, y, z in vs]
    fs = [
        (8, 9, 10, 11),
        (4, 5, 9, 8), (5, 6, 10, 9), (6, 7, 11, 10), (7, 4, 8, 11),
        (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),
    ]
    if with_back:
        fs.append((0, 1, 2, 3))
    masks = [0.6] * 4 + [1.0] * 4 + [0.0] * 4
    return vs, orient_outward(vs, fs), masks


def geo_half_tube(r0: float, r1: float, length: float, segs: int = 5, squash: float = 0.9) -> tuple[list, list, list]:
    """Tapered half-round imbrex: axis on local Z (up-slope), arch toward local +Y, lower end capped."""
    vs = []
    for zz, r in ((-0.5 * length, r0), (0.5 * length, r1)):
        for k in range(segs + 1):
            th = math.pi * k / segs
            vs.append((r * math.cos(th), r * math.sin(th) * squash, zz))
    n = segs + 1
    fs = [(k, k + 1, n + k + 1, n + k) for k in range(segs)]
    fs.append(tuple(range(n)))
    masks = [1.0] * n + [0.2] * n
    return vs, orient_outward(vs, fs), masks


def subdivide_breaks(vals: list[float], cell: float) -> list[float]:
    out = [vals[0]]
    for a, b in zip(vals, vals[1:]):
        if b - a < 1e-5:
            continue
        n = max(1, math.ceil((b - a) / cell - 1e-6))
        for k in range(1, n + 1):
            out.append(a + (b - a) * k / n)
    return out


def subtract_intervals(a: float, b: float, cuts: list[tuple[float, float]]) -> list[tuple[float, float]]:
    segs = [(a, b)]
    for c0, c1 in sorted(cuts):
        nxt = []
        for s0, s1 in segs:
            if c1 <= s0 or c0 >= s1:
                nxt.append((s0, s1))
                continue
            if c0 > s0:
                nxt.append((s0, c0))
            if c1 < s1:
                nxt.append((c1, s1))
        segs = nxt
    return segs


def rot3(axis: str, angle: float) -> Matrix:
    return Matrix.Rotation(angle, 3, axis)


class Frame:
    """Facade frame: `u` runs left-to-right as seen from outside, `n = u x Z` points outward."""

    def __init__(self, origin: Vector, u_dir: Vector) -> None:
        self.o = Vector(origin)
        self.u = Vector(u_dir).normalized()
        self.n = self.u.cross(Vector((0.0, 0.0, 1.0))).normalized()
        self.basis = Matrix(((self.u.x, self.n.x, 0.0), (self.u.y, self.n.y, 0.0), (0.0, 0.0, 1.0)))

    def p(self, u: float, z: float, d: float = 0.0) -> Vector:
        return Vector((self.o.x + self.u.x * u + self.n.x * d, self.o.y + self.u.y * u + self.n.y * d, self.o.z + z))


class Op:
    """One facade opening in frame coordinates."""

    __slots__ = ("u0", "u1", "z0", "z1", "kind", "reveal", "room", "style", "seed")

    def __init__(self, u0, u1, z0, z1, kind, reveal=WALL_REVEAL, room=0.0, style="", seed=0) -> None:
        self.u0, self.u1, self.z0, self.z1 = u0, u1, z0, z1
        self.kind, self.reveal, self.room, self.style, self.seed = kind, reveal, room, style, seed


# ==============================================================================
# 3. PIECE BUFFER (one draw-call-sized mesh per material family)
# ==============================================================================
class PieceBuffer:
    """Accumulates many individually jittered pieces and emits one mesh with `_tg_detail`."""

    def __init__(self) -> None:
        self.verts: list[tuple[float, float, float]] = []
        self.meta: list[tuple[float, float, float]] = []
        self.faces: list[tuple[int, ...]] = []
        self.fmat: list[int] = []
        self.fsmooth: list[bool] = []
        self.pieces = 0

    def add_geo(self, geo, center, m3=None, seed=0, mat=0, sub=None, grad=0.5, smooth=False) -> None:
        vs, fs, masks = geo
        ph = tg.hash01(seed)
        gy = float(mat if sub is None else sub) + min(0.996, max(0.002, grad))
        base = len(self.verts)
        cx, cy, cz = center[0], center[1], center[2]
        if m3 is None:
            self.verts.extend([(x + cx, y + cy, z + cz) for x, y, z in vs])
        else:
            a, b, c = m3[0]
            d, e, f = m3[1]
            g, h, i = m3[2]
            self.verts.extend(
                [(a * x + b * y + c * z + cx, d * x + e * y + f * z + cy, g * x + h * y + i * z + cz) for x, y, z in vs]
            )
        self.meta.extend([(ph, gy, mk) for mk in masks])
        self.faces.extend([tuple(base + k for k in face) for face in fs])
        self.fmat.extend([mat] * len(fs))
        self.fsmooth.extend([smooth] * len(fs))
        self.pieces += 1

    def absorb_bm(self, bm, lay, center=None, m3=None, mat=None, mat_offset=0, smooth=None) -> None:
        """Copies a kit-built BMesh (keeping its `_tg_detail`) into the buffer, optionally transformed."""
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.verts.index_update()
        base = len(self.verts)
        cx, cy, cz = (center[0], center[1], center[2]) if center is not None else (0.0, 0.0, 0.0)
        if m3 is None:
            self.verts.extend([(v.co.x + cx, v.co.y + cy, v.co.z + cz) for v in bm.verts])
        else:
            a, b, c = m3[0]
            d, e, f = m3[1]
            g, h, i = m3[2]
            self.verts.extend(
                [
                    (
                        a * v.co.x + b * v.co.y + c * v.co.z + cx,
                        d * v.co.x + e * v.co.y + f * v.co.z + cy,
                        g * v.co.x + h * v.co.y + i * v.co.z + cz,
                    )
                    for v in bm.verts
                ]
            )
        self.meta.extend([(v[lay].x, v[lay].y, v[lay].z) for v in bm.verts])
        for face in bm.faces:
            self.faces.append(tuple(base + v.index for v in face.verts))
            self.fmat.append(mat if mat is not None else face.material_index + mat_offset)
            self.fsmooth.append(face.smooth if smooth is None else smooth)
        self.pieces += 1

    def add_block(self, center, size, basis=None, rot=None, kind="chamfer", bevel=0.015, seed=0, mat=0, sub=None, grad=0.5) -> None:
        """
        kind = "kit"     : tg.add_detailed_box_bm (bevel + face poke, ~72 tris) - hero stone/timber
               "chamfer" : analytic chamfered box (44 tris)
               "plain"   : 8-vertex box (12 tris) - slats, hidden decks
               "relief"  : facing block, front on local +Y (18 tris) - bricks
        """
        if basis is not None and rot is not None:
            m3 = basis @ rot
        elif basis is not None:
            m3 = basis
        else:
            m3 = rot
        if kind == "kit":
            bm, lay = tg.new_detail_bm()
            tg.add_detailed_box_bm(
                bm, lay, (size[0], size[1], size[2]), Vector((0.0, 0.0, 0.0)), None,
                bevel_amt=bevel, bevel_segs=1, wobble=0.003, seed=seed,
                mat_idx=mat, sub_type=mat if sub is None else sub, grad_t=grad,
            )
            self.absorb_bm(bm, lay, center=center, m3=m3, mat=mat)
            bm.free()
            return
        hx, hy, hz = 0.5 * size[0], 0.5 * size[1], 0.5 * size[2]
        if kind == "plain":
            geo = geo_plain_box(hx, hy, hz)
        elif kind == "relief":
            geo = geo_relief(hx, hy, hz, bevel)
        else:
            geo = geo_chamfer_box(hx, hy, hz, bevel)
        self.add_geo(geo, center, m3, seed=seed, mat=mat, sub=sub, grad=grad)

    def add_quad(self, p0, p1, p2, p3, want: Vector, mat: int, grads=(0.5, 0.5, 0.5, 0.5), ph: float = 0.37) -> None:
        nrm = (p1 - p0).cross(p3 - p0)
        pts = (p0, p1, p2, p3) if nrm.dot(want) >= 0.0 else (p3, p2, p1, p0)
        gr = grads if nrm.dot(want) >= 0.0 else tuple(reversed(grads))
        base = len(self.verts)
        self.verts.extend([(p.x, p.y, p.z) for p in pts])
        self.meta.extend([(ph, min(0.996, max(0.002, g)), 0.0) for g in gr])
        self.faces.append((base, base + 1, base + 2, base + 3))
        self.fmat.append(mat)
        self.fsmooth.append(True)

    def to_object(self, name: str, mats: list, collection) -> bpy.types.Object:
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        if len(self.faces) > 0:
            mesh.polygons.foreach_set("material_index", self.fmat)
            mesh.polygons.foreach_set("use_smooth", self.fsmooth)
            attr = mesh.attributes.new("_tg_detail", "FLOAT_VECTOR", "POINT")
            flat = [c for m in self.meta for c in m]
            attr.data.foreach_set("vector", flat)
        mesh.update()
        for m in mats:
            mesh.materials.append(m)
        obj = bpy.data.objects.new(name, mesh)
        collection.objects.link(obj)
        return obj


# ==============================================================================
# 4. MATERIALS (per-piece hue/sat/value jitter driven by `_tg_detail`)
# ==============================================================================
def _set_in(nt, sock, src) -> None:
    if isinstance(src, (int, float)):
        sock.default_value = src
    elif isinstance(src, (tuple, list)):
        sock.default_value = src
    else:
        nt.links.new(src, sock)


def _math(nt, op: str, a, b=None, clamp: bool = False):
    n = nt.nodes.new("ShaderNodeMath")
    n.operation = op
    n.use_clamp = clamp
    _set_in(nt, n.inputs[0], a)
    if b is not None:
        _set_in(nt, n.inputs[1], b)
    return n.outputs[0]


def _map(nt, v, f0, f1, t0, t1, smooth: bool = False):
    n = nt.nodes.new("ShaderNodeMapRange")
    n.interpolation_type = "SMOOTHSTEP" if smooth else "LINEAR"
    n.clamp = True
    _set_in(nt, n.inputs[0], v)
    _set_in(nt, n.inputs[1], f0)
    _set_in(nt, n.inputs[2], f1)
    _set_in(nt, n.inputs[3], t0)
    _set_in(nt, n.inputs[4], t1)
    return n.outputs[0]


def _mix(nt, fac, a, b):
    n = nt.nodes.new("ShaderNodeMix")
    n.data_type = "RGBA"
    n.blend_type = "MIX"
    s_fac = next(s for s in n.inputs if s.identifier == "Factor_Float")
    s_a = next(s for s in n.inputs if s.identifier == "A_Color")
    s_b = next(s for s in n.inputs if s.identifier == "B_Color")
    _set_in(nt, s_fac, fac)
    _set_in(nt, s_a, a)
    _set_in(nt, s_b, b)
    return next(s for s in n.outputs if s.identifier == "Result_Color")


def _rgb(nt, hex_col: str):
    n = nt.nodes.new("ShaderNodeRGB")
    n.outputs[0].default_value = tg.hex_rgba(hex_col)
    return n.outputs[0]


def _hsv(nt, color, hue, sat, val):
    n = nt.nodes.new("ShaderNodeHueSaturation")
    _set_in(nt, n.inputs["Hue"], hue)
    _set_in(nt, n.inputs["Saturation"], sat)
    _set_in(nt, n.inputs["Value"], val)
    _set_in(nt, n.inputs["Color"], color)
    return n.outputs[0]


def _noise(nt, vec, scale: float, detail: float = 1.5):
    n = nt.nodes.new("ShaderNodeTexNoise")
    nt.links.new(vec, n.inputs["Vector"])
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    return n.outputs[0]


def _new_mat(name: str, rough: float, spec: float = 0.2):
    mat = bpy.data.materials.new(PFX + name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough
    spec_in = bsdf.inputs.get("Specular IOR Level") or bsdf.inputs.get("Specular")
    if spec_in is not None:
        spec_in.default_value = spec
    mat.diffuse_color = (0.6, 0.5, 0.4, 1.0)
    return mat, nt, bsdf


def _detail_channels(nt):
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_type = "GEOMETRY"
    attr.attribute_name = "_tg_detail"
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(attr.outputs["Vector"], sep.inputs[0])
    wn = nt.nodes.new("ShaderNodeTexWhiteNoise")
    wn.noise_dimensions = "1D"
    nt.links.new(_math(nt, "MULTIPLY", sep.outputs[0], 913.7), wn.inputs["W"])
    rsep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(wn.outputs["Color"], rsep.inputs[0])
    grad = _math(nt, "FRACT", sep.outputs[1])
    return {
        "hash": sep.outputs[0], "grad": grad, "mask": sep.outputs[2],
        "r1": rsep.outputs[0], "r2": rsep.outputs[1], "r3": rsep.outputs[2], "r4": wn.outputs["Value"],
    }


def mat_piece(
    name: str,
    base_hex: str,
    hue_j: float = 0.012,
    sat_j: float = 0.10,
    val_j: float = 0.10,
    rough: float = 0.9,
    edge_gain: float = 0.10,
    accents: tuple = (),
    mottle: float = 0.05,
    mottle_scale: float = 0.45,
    grad_lo: float = 1.0,
    grad_hi: float = 1.0,
    grad_accent: tuple | None = None,
    translucent: float = 0.0,
    shadow_holes: float = 0.0,
) -> bpy.types.Material:
    """
    Per-piece jittered material. `accents` = ((hex, probability, mix), ...) recolours whole
    pieces; `grad_accent` = (hex, strength) tints toward a colour where gradT -> 0 (eaves, base).
    """
    mat, nt, bsdf = _new_mat(name, rough)
    ch = _detail_channels(nt)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    col = _rgb(nt, base_hex)
    p_acc = 0.0
    for a_hex, a_prob, a_mix in accents:
        lo = p_acc
        p_acc += a_prob
        inside = _math(nt, "MULTIPLY", _math(nt, "GREATER_THAN", ch["r4"], lo), _math(nt, "LESS_THAN", ch["r4"], p_acc))
        col = _mix(nt, _math(nt, "MULTIPLY", inside, a_mix), col, _rgb(nt, a_hex))
    if grad_accent is not None:
        g_fac = _math(nt, "MULTIPLY", _map(nt, ch["grad"], 0.0, 0.45, grad_accent[1], 0.0, True), _map(nt, ch["r2"], 0.25, 0.85, 0.0, 1.0, True))
        col = _mix(nt, g_fac, col, _rgb(nt, grad_accent[0]))
    hue = _map(nt, ch["r1"], 0.0, 1.0, 0.5 - hue_j, 0.5 + hue_j)
    sat = _map(nt, ch["r2"], 0.0, 1.0, 1.0 - sat_j, 1.0 + sat_j)
    val = _map(nt, ch["r3"], 0.0, 1.0, 1.0 - val_j, 1.0 + val_j)
    val = _math(nt, "MULTIPLY", val, _map(nt, ch["mask"], 0.3, 1.0, 1.0, 1.0 + edge_gain, True))
    if mottle > 0.0:
        val = _math(nt, "MULTIPLY", val, _map(nt, _noise(nt, geo.outputs["Position"], mottle_scale), 0.25, 0.75, 1.0 - mottle, 1.0 + mottle))
    if grad_lo != 1.0 or grad_hi != 1.0:
        val = _math(nt, "MULTIPLY", val, _map(nt, ch["grad"], 0.0, 1.0, grad_lo, grad_hi, True))
    out = _hsv(nt, col, hue, sat, val)
    nt.links.new(out, bsdf.inputs["Base Color"])
    if translucent > 0.0:
        tr = nt.nodes.new("ShaderNodeBsdfTranslucent")
        nt.links.new(out, tr.inputs["Color"])
        mx = nt.nodes.new("ShaderNodeMixShader")
        mx.inputs[0].default_value = translucent
        nt.links.new(bsdf.outputs[0], mx.inputs[1])
        nt.links.new(tr.outputs[0], mx.inputs[2])
        surf = mx.outputs[0]
        if shadow_holes > 0.0:
            lp = nt.nodes.new("ShaderNodeLightPath")
            holes = _map(nt, _noise(nt, geo.outputs["Position"], 2.6, 1.0), 0.5 - 0.02, 0.5 + 0.02, 0.0, 1.0)
            tp = nt.nodes.new("ShaderNodeBsdfTransparent")
            mx2 = nt.nodes.new("ShaderNodeMixShader")
            nt.links.new(_math(nt, "MULTIPLY", _math(nt, "MULTIPLY", lp.outputs["Is Shadow Ray"], holes), shadow_holes), mx2.inputs[0])
            nt.links.new(surf, mx2.inputs[1])
            nt.links.new(tp.outputs[0], mx2.inputs[2])
            surf = mx2.outputs[0]
        out_node = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
        nt.links.new(surf, out_node.inputs["Surface"])
    mat.diffuse_color = tg.hex_rgba(base_hex)
    return mat


def mat_plaster(name: str, base_hex: str, warm_hex: str, splash_hex: str = "#8d7462", rough: float = 0.93, streak: float = 0.05) -> bpy.types.Material:
    """
    Hand-troweled limewash: two world-space noise octaves (3.3 m and 0.7 m patches) drifting
    between `base` and `warm`, faint vertical rain streaks, and a damp splash band at the foot.
    """
    mat, nt, bsdf = _new_mat(name, rough, 0.15)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    pos = geo.outputs["Position"]
    big = _noise(nt, pos, 0.30, 2.0)
    mid = _noise(nt, pos, 1.45, 2.0)
    col = _mix(nt, _map(nt, big, 0.3, 0.7, 0.0, 0.8, True), _rgb(nt, base_hex), _rgb(nt, warm_hex))
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (3.2, 3.2, 0.16)
    nt.links.new(pos, mp.inputs["Vector"])
    stk = _noise(nt, mp.outputs[0], 1.0, 1.0)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(pos, sep.inputs[0])
    splash_h = _math(nt, "ADD", 1.25, _map(nt, mid, 0.3, 0.7, -0.35, 0.45))
    splash = _map(nt, _math(nt, "SUBTRACT", sep.outputs[2], FLOOR), 0.05, splash_h, 0.5, 0.0, True)
    col = _mix(nt, splash, col, _rgb(nt, splash_hex))
    val = _math(nt, "MULTIPLY", _map(nt, mid, 0.3, 0.7, 0.93, 1.06), _map(nt, stk, 0.3, 0.7, 1.0 - streak, 1.0 + streak))
    val = _math(nt, "MULTIPLY", val, _map(nt, sep.outputs[2], 0.0, 16.0, 0.95, 1.05))
    out = _hsv(nt, col, 0.5, 1.0, val)
    nt.links.new(out, bsdf.inputs["Base Color"])
    mat.diffuse_color = tg.hex_rgba(base_hex)
    return mat


def mat_flat(name: str, hex_col: str, rough: float = 0.9, emit: float = 0.0) -> bpy.types.Material:
    mat, nt, bsdf = _new_mat(name, rough)
    bsdf.inputs["Base Color"].default_value = tg.hex_rgba(hex_col)
    if emit > 0.0:
        e_col = bsdf.inputs.get("Emission Color") or bsdf.inputs.get("Emission")
        e_str = bsdf.inputs.get("Emission Strength")
        if e_col is not None and e_str is not None:
            e_col.default_value = tg.hex_rgba(hex_col)
            e_str.default_value = emit
    mat.diffuse_color = tg.hex_rgba(hex_col)
    return mat


def mat_shader_brick(name: str) -> bpy.types.Material:
    """
    Shader-only opus latericium (no brick geometry): same module, joint and per-brick jitter as
    the relief bricks, with a bump-mapped fake bevel. Exists to compare against real geometry.
    """
    mat, nt, bsdf = _new_mat(name, 0.9)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    psep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Position"], psep.inputs[0])
    nsep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["True Normal"], nsep.inputs[0])
    u = _math(
        nt, "ADD",
        _math(nt, "MULTIPLY", psep.outputs[0], _math(nt, "ABSOLUTE", nsep.outputs[1])),
        _math(nt, "MULTIPLY", psep.outputs[1], _math(nt, "ABSOLUTE", nsep.outputs[0])),
    )
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(u, comb.inputs[0])
    nt.links.new(psep.outputs[2], comb.inputs[1])
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.offset_frequency = 2
    nt.links.new(comb.outputs[0], brick.inputs["Vector"])
    brick.inputs["Color1"].default_value = (0.0, 0.0, 0.0, 1.0)
    brick.inputs["Color2"].default_value = (1.0, 1.0, 1.0, 1.0)
    brick.inputs["Mortar"].default_value = (0.5, 0.5, 0.5, 1.0)
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = BRICK_JOINT * 0.5
    brick.inputs["Mortar Smooth"].default_value = 0.35
    brick.inputs["Bias"].default_value = 0.0
    brick.inputs["Brick Width"].default_value = 0.5 * (BRICK_LEN[0] + BRICK_LEN[1])
    brick.inputs["Row Height"].default_value = BRICK_COURSE
    rnd = brick.outputs[0]
    wn = nt.nodes.new("ShaderNodeTexWhiteNoise")
    wn.noise_dimensions = "1D"
    nt.links.new(_math(nt, "MULTIPLY", rnd, 913.7), wn.inputs["W"])
    rsep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(wn.outputs["Color"], rsep.inputs[0])
    col = _rgb(nt, PAL["brick"])
    col = _mix(nt, _math(nt, "MULTIPLY", _math(nt, "LESS_THAN", wn.outputs["Value"], 0.10), 0.7), col, _rgb(nt, PAL["brick_dark"]))
    col = _mix(nt, _math(nt, "MULTIPLY", _math(nt, "GREATER_THAN", wn.outputs["Value"], 0.92), 0.6), col, _rgb(nt, PAL["brick_pale"]))
    val = _math(nt, "MULTIPLY", _map(nt, rsep.outputs[2], 0.0, 1.0, 0.86, 1.14), _map(nt, _noise(nt, geo.outputs["Position"], 0.45), 0.25, 0.75, 0.94, 1.06))
    col = _hsv(nt, col, _map(nt, rsep.outputs[0], 0.0, 1.0, 0.482, 0.518), _map(nt, rsep.outputs[1], 0.0, 1.0, 0.86, 1.14), val)
    col = _mix(nt, brick.outputs[1], col, _rgb(nt, PAL["mortar"]))
    nt.links.new(col, bsdf.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.85
    bump.inputs["Distance"].default_value = 0.03
    nt.links.new(_math(nt, "SUBTRACT", 1.0, brick.outputs[1]), bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mat.diffuse_color = tg.hex_rgba(PAL["brick"])
    return mat


def mat_water(name: str) -> bpy.types.Material:
    mat, nt, bsdf = _new_mat(name, 0.06, 0.5)
    ch = _detail_channels(nt)
    col = _mix(nt, _map(nt, ch["grad"], 0.55, 1.0, 0.0, 0.75, True), _rgb(nt, PAL["water"]), _rgb(nt, "#cfeee0"))
    nt.links.new(col, bsdf.inputs["Base Color"])
    mat.diffuse_color = tg.hex_rgba(PAL["water"])
    return mat


def build_materials() -> dict:
    m = {}
    stone_kw = dict(hue_j=0.012, sat_j=0.10, val_j=0.085, rough=0.9, edge_gain=0.09, mottle=0.04)
    m["stone"] = [
        mat_piece("Stone_HoneyLimestone", PAL["limestone_honey"], **stone_kw),
        mat_piece("Stone_DoveRiver", PAL["river_dove"], **stone_kw),
        mat_piece("Stone_RoseTufa", PAL["tufa_rose"], **stone_kw),
        mat_piece("Stone_Travertine", PAL["travertine"], **stone_kw),
        mat_piece("Stone_Fieldstone", PAL["fieldstone"], **stone_kw),
        mat_piece("Stone_RomanBrick", PAL["brick"], hue_j=0.016, sat_j=0.12, val_j=0.13, rough=0.9, edge_gain=0.08),
        mat_flat("Stone_Mortar", PAL["mortar"], 0.96),
    ]
    m["brick"] = [
        mat_piece(
            "Brick_Latericium", PAL["brick"], hue_j=0.018, sat_j=0.14, val_j=0.14, rough=0.9, edge_gain=0.10,
            accents=((PAL["brick_dark"], 0.10, 0.7), (PAL["brick_pale"], 0.08, 0.6)), mottle=0.06, grad_lo=0.86, grad_hi=1.04,
        ),
        mat_flat("Brick_MortarPlate", PAL["mortar"], 0.96),
    ]
    m["tile"] = [
        mat_piece(
            "Tile_Terracotta", PAL["tile"], hue_j=0.020, sat_j=0.14, val_j=0.16, rough=0.86, edge_gain=0.12,
            accents=((PAL["tile_pale"], 0.10, 0.65), (PAL["brick_dark"], 0.08, 0.55)), mottle=0.07, mottle_scale=0.3,
            grad_lo=0.84, grad_hi=1.08, grad_accent=(PAL["tile_moss"], 0.6),
        )
    ]
    m["paving"] = [
        mat_piece(
            "Paving_Basalt", PAL["basalt"], hue_j=0.03, sat_j=0.18, val_j=0.13, rough=0.82, edge_gain=0.16,
            accents=((PAL["basalt_warm"], 0.14, 0.8), (PAL["basalt_blue"], 0.09, 0.7)), mottle=0.06,
        )
    ]
    timber_kw = dict(hue_j=0.012, sat_j=0.12, val_j=0.12, rough=0.88, edge_gain=0.08, mottle=0.04)
    m["timber"] = [
        mat_piece("Timber_Oak", PAL["oak"], **timber_kw),
        mat_piece("Timber_Plank", PAL["plank"], **timber_kw),
        mat_piece("Timber_ShutterOlive", PAL["shutter_olive"], **timber_kw),
        mat_piece("Timber_ShutterTeal", PAL["shutter_teal"], **timber_kw),
        mat_piece("Timber_ShutterOxblood", PAL["shutter_oxblood"], **timber_kw),
        mat_piece("Timber_ShutterOchre", PAL["shutter_ochre"], **timber_kw),
        mat_flat("Timber_Iron", PAL["iron"], 0.6),
    ]
    m["props"] = [
        mat_piece("Prop_Amphora", PAL["amphora"], hue_j=0.02, sat_j=0.12, val_j=0.12, rough=0.8, edge_gain=0.0, grad_lo=0.9, grad_hi=1.06),
        mat_piece("Prop_Wicker", PAL["wicker"], hue_j=0.015, sat_j=0.1, val_j=0.1, rough=0.95, edge_gain=0.0),
        mat_piece("Prop_ProduceRed", PAL["produce_red"], hue_j=0.03, sat_j=0.1, val_j=0.12, rough=0.6, edge_gain=0.0),
        mat_piece("Prop_ProduceGold", PAL["produce_gold"], hue_j=0.04, sat_j=0.1, val_j=0.12, rough=0.6, edge_gain=0.0),
        mat_piece("Prop_ClothCream", PAL["cloth_cream"], hue_j=0.0, sat_j=0.04, val_j=0.03, rough=0.95, edge_gain=0.0, translucent=0.25),
        mat_piece("Prop_ClothMadder", PAL["cloth_madder"], hue_j=0.0, sat_j=0.05, val_j=0.04, rough=0.95, edge_gain=0.0, translucent=0.25),
        mat_plaster("Prop_CounterPlaster", PAL["limewash_dado"], "#b85a36"),
    ]
    m["foliage"] = [
        mat_piece("Foliage_Leaf", PAL["foliage"], hue_j=0.035, sat_j=0.16, val_j=0.2, rough=0.8, edge_gain=0.0, accents=((PAL["foliage_deep"], 0.3, 0.7),), translucent=0.3, shadow_holes=0.9),
        mat_piece("Foliage_Bark", PAL["bark"], hue_j=0.01, sat_j=0.1, val_j=0.1, rough=0.95, edge_gain=0.0),
        mat_piece("Foliage_Ivy", PAL["ivy"], hue_j=0.03, sat_j=0.15, val_j=0.18, rough=0.8, edge_gain=0.05, translucent=0.25),
        mat_piece("Foliage_Moss", PAL["moss"], hue_j=0.03, sat_j=0.12, val_j=0.12, rough=0.97, edge_gain=0.12),
        mat_piece("Foliage_Grass", PAL["grass"], hue_j=0.03, sat_j=0.15, val_j=0.16, rough=0.9, edge_gain=0.0, grad_lo=0.72, grad_hi=1.12, translucent=0.25),
    ]
    m["water"] = [mat_water("Water_Lacus")]
    interior_dark = mat_flat("Body_InteriorDark", PAL["interior_dark"], 0.95)
    interior_room = mat_plaster("Body_InteriorRoom", PAL["interior_room"], "#8d6247")
    mortar = mat_flat("Body_MortarBacking", PAL["mortar"], 0.96)
    cream = mat_plaster("Body_LimewashCream", PAL["limewash_cream"], "#e6d2ae")
    dado = mat_plaster("Body_DadoRed", PAL["limewash_dado"], "#8f4133")
    shader_brick = mat_shader_brick("Body_ShaderBrick")
    # body material slots: 0 main limewash, 1 mortar backing, 2 dado, 3 cream, 4 shader brick, 5 dark, 6 room
    m["body_A"] = [mat_plaster("Body_LimewashOchre", PAL["limewash_ochre"], "#dfb67a"), mortar, dado, cream, shader_brick, interior_dark, interior_room]
    m["body_B"] = [mat_plaster("Body_LimewashRose", PAL["limewash_rose"], "#d69079"), mortar, dado, cream, shader_brick, interior_dark, interior_room]
    m["body_C"] = [cream, mortar, dado, cream, shader_brick, interior_dark, interior_room]
    m["yard"] = [mat_plaster("Body_YardPlaster", PAL["plaster_yard"], "#c9aa80"), mortar, dado, cream, shader_brick, interior_dark, interior_room]
    m["ground"] = [
        mat_flat("Ground_JointEarth", PAL["joint_earth"], 0.97),
        mat_plaster("Ground_FootwayEarth", PAL["footway_earth"], "#a9805a", "#b9936a"),
        mat_plaster("Ground_GardenEarth", PAL["garden_earth"], "#8b6b47", "#9a7d57"),
        mat_plaster("Ground_Backdrop", PAL["backdrop"], "#9d8890", "#a8939c"),
    ]
    return m


# ==============================================================================
# 5. STREET: BASALT PAVERS, KERBS, FOOTWAYS, STEPPING STONES
# ==============================================================================
def street_z(x: float, y: float) -> float:
    """Cambered carriageway height with twin wheel ruts on the main street."""
    in_main = MAIN_Y0 - 0.6 <= y <= MAIN_Y1 + 0.6
    in_side = SIDE_X0 - 0.6 <= x <= SIDE_X1 + 0.6
    zm, zs = -1.0, -1.0
    if in_main:
        d = max(-1.0, min(1.0, (y - MAIN_YC) / MAIN_HALF))
        zm = STREET_CROWN * (1.0 - d * d)
        if not in_side:
            dy = y - MAIN_YC
            zm -= RUT_DEPTH * (math.exp(-(((dy - RUT_OFFSET) / RUT_SIGMA) ** 2)) + math.exp(-(((dy + RUT_OFFSET) / RUT_SIGMA) ** 2)))
    if in_side:
        d = max(-1.0, min(1.0, (x - SIDE_XC) / SIDE_HALF))
        zs = STREET_CROWN * (1.0 - d * d)
    return max(zm, zs, 0.0) if (in_main or in_side) else 0.0


def in_carriageway(x: float, y: float, margin: float = 0.0) -> bool:
    in_main = MAIN_Y0 - margin <= y <= MAIN_Y1 + margin and -HALF_X - 0.2 <= x <= HALF_X + 0.2
    in_side = SIDE_X0 - margin <= x <= SIDE_X1 + margin and -HALF_Y - 0.2 <= y <= HALF_Y + 0.2
    return in_main or in_side


def chaikin(poly: list[tuple[float, float]], ratio: float = 0.2) -> list[tuple[float, float]]:
    out = []
    n = len(poly)
    for i in range(n):
        ax, ay = poly[i]
        bx, by = poly[(i + 1) % n]
        out.append((ax + (bx - ax) * ratio, ay + (by - ay) * ratio))
        out.append((ax + (bx - ax) * (1.0 - ratio), ay + (by - ay) * (1.0 - ratio)))
    return out


def add_paver(buf: PieceBuffer, poly: list[tuple[float, float]], rng: random.Random, seed: int) -> None:
    """One pillow-topped polygonal silex stone: skirt, chamfer ring, inset ring, raised centre."""
    area2 = 0.0
    for i in range(len(poly)):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % len(poly)]
        area2 += x0 * y1 - x1 * y0
    if area2 < 0.0:
        poly = list(reversed(poly))
    poly = chaikin(poly, 0.2)
    n = len(poly)
    cx = sum(p[0] for p in poly) / n
    cy = sum(p[1] for p in poly) / n
    hj = rng.uniform(-PAVER_HEIGHT_JIT, PAVER_HEIGHT_JIT)
    tx, ty = rng.uniform(-PAVER_TILT, PAVER_TILT), rng.uniform(-PAVER_TILT, PAVER_TILT)

    def top(px: float, py: float) -> float:
        return street_z(px, py) + hj + tx * (px - cx) + ty * (py - cy)

    vs, masks = [], []
    for px, py in poly:
        vs.append((px, py, -0.12))
        masks.append(0.5)
    for px, py in poly:
        vs.append((px, py, top(px, py) - PAVER_BEVEL * 0.72))
        masks.append(1.0)
    for px, py in poly:
        dx, dy = px - cx, py - cy
        dl = max(1e-4, math.hypot(dx, dy))
        k = min(PAVER_BEVEL, dl * 0.4) / dl
        ix, iy = px - dx * k, py - dy * k
        vs.append((ix, iy, top(ix, iy)))
        masks.append(0.3)
    vs.append((cx, cy, top(cx, cy) + PAVER_DOME))
    masks.append(0.0)
    fs = []
    for i in range(n):
        j = (i + 1) % n
        fs.append((i, j, n + j, n + i))
        fs.append((n + i, n + j, 2 * n + j, 2 * n + i))
        fs.append((2 * n + i, 2 * n + j, 3 * n))
    buf.add_geo((vs, fs, masks), (0.0, 0.0, 0.0), None, seed=seed, mat=0, sub=0, grad=0.3)


def build_pavers(buf: PieceBuffer, rng: random.Random) -> int:
    """Jittered-hex seeds -> half-plane Voronoi cells with a constant joint (kit clip routine)."""
    seeds = []
    sp = PAVER_SPACING
    row_h = sp * 0.88
    j = 0
    y = -HALF_Y - 0.3
    while y <= HALF_Y + 0.3:
        x = -HALF_X - 0.3 + (0.5 * sp if j % 2 == 1 else 0.0)
        while x <= HALF_X + 0.3:
            sx = x + rng.uniform(-0.2, 0.2) * sp
            sy = y + rng.uniform(-0.2, 0.2) * sp
            if in_carriageway(sx, sy, 0.02) and rng.random() > PAVER_DROP:
                seeds.append((sx, sy))
            x += sp
        y += row_h
        j += 1
    cell = sp * 1.7
    grid: dict[tuple[int, int], list[int]] = {}
    for idx, (sx, sy) in enumerate(seeds):
        grid.setdefault((int(math.floor(sx / cell)), int(math.floor(sy / cell))), []).append(idx)
    made = 0
    for idx, (sx, sy) in enumerate(seeds):
        r_max = sp * rng.uniform(1.02, 1.22)
        rot0 = rng.uniform(0.0, math.tau)
        poly = [(sx + math.cos(rot0 + math.tau * k / 10.0) * r_max, sy + math.sin(rot0 + math.tau * k / 10.0) * r_max) for k in range(10)]
        gx, gy = int(math.floor(sx / cell)), int(math.floor(sy / cell))
        for ox_i in (-2, -1, 0, 1, 2):
            for oy_i in (-2, -1, 0, 1, 2):
                for other in grid.get((gx + ox_i, gy + oy_i), ()):
                    if other == idx or len(poly) < 3:
                        continue
                    ox, oy = seeds[other]
                    dist = math.hypot(ox - sx, oy - sy)
                    if dist > r_max * 2.3 or dist < 1e-5:
                        continue
                    nx, ny = (ox - sx) / dist, (oy - sy) / dist
                    c_val = nx * 0.5 * (sx + ox) + ny * 0.5 * (sy + oy) - 0.5 * PAVER_JOINT
                    poly = tg.clip_poly_halfplane(poly, nx, ny, c_val)
        if len(poly) < 3 or tg.poly_area_2d(poly) < 0.05:
            continue
        add_paver(buf, poly, rng, 7000 + idx * 13)
        made += 1
    return made


def build_kerb_line(stone: PieceBuffer, p0: Vector, p1: Vector, inward: Vector, rng: random.Random, seed: int) -> None:
    """Chunky kerb stones (crepido edge) along p0->p1; `inward` points into the footway."""
    delta = p1 - p0
    total = delta.length
    along = delta.normalized()
    yaw = math.atan2(along.y, along.x)
    t = 0.0
    k = 0
    while t < total - 0.05:
        ln = rng.uniform(KERB_LEN[0], KERB_LEN[1])
        if total - (t + ln) < 0.45:
            ln = total - t
        mid = p0 + along * (t + 0.5 * ln) + inward * (0.5 * KERB_W + rng.uniform(-0.012, 0.012))
        top = FLOOR + rng.uniform(-0.004, 0.02)
        hgt = top + 0.14
        sub = 3 if rng.random() < 0.3 else (1 if rng.random() < 0.6 else 4)
        stone.add_block(
            Vector((mid.x, mid.y, top - 0.5 * hgt)), (ln - 0.02, KERB_W * rng.uniform(0.94, 1.06), hgt),
            rot=rot3("Z", yaw + rng.uniform(-0.012, 0.012)), kind="kit", bevel=KERB_BEVEL, seed=seed + k, mat=sub, grad=0.15,
        )
        t += ln
        k += 1


def build_street(ctx: dict, rng: random.Random) -> None:
    n_pavers = build_pavers(ctx["paving"], rng)
    ctx["stats"]["pavers"] = n_pavers
    stone = ctx["stone"]
    # kerb lines: (p0, p1, inward)
    kerbs = [
        ((-HALF_X, MAIN_Y1), (SIDE_X0, MAIN_Y1), (0, 1)),
        ((SIDE_X0, MAIN_Y1 + KERB_W), (SIDE_X0, HALF_Y), (-1, 0)),
        ((SIDE_X1, MAIN_Y1), (HALF_X, MAIN_Y1), (0, 1)),
        ((SIDE_X1, MAIN_Y1 + KERB_W), (SIDE_X1, HALF_Y), (1, 0)),
        ((-HALF_X, MAIN_Y0), (SIDE_X0, MAIN_Y0), (0, -1)),
        ((SIDE_X0, MAIN_Y0 - KERB_W), (SIDE_X0, -HALF_Y), (-1, 0)),
        ((SIDE_X1, MAIN_Y0), (HALF_X, MAIN_Y0), (0, -1)),
        ((SIDE_X1, MAIN_Y0 - KERB_W), (SIDE_X1, -HALF_Y), (1, 0)),
    ]
    for i, (a, b, inw) in enumerate(kerbs):
        build_kerb_line(stone, Vector((a[0], a[1], 0.0)), Vector((b[0], b[1], 0.0)), Vector((inw[0], inw[1], 0.0)), rng, 2000 + i * 200)
    # footway fill slabs (compacted earth / cocciopesto), top just under the kerb tops
    ground = ctx["ground"]
    fills = [
        (-HALF_X, SIDE_X0, MAIN_Y1, BUILD_Y), (BUILD_X, SIDE_X0, BUILD_Y, HALF_Y),
        (SIDE_X1, HALF_X, MAIN_Y1, BUILD_Y), (SIDE_X1, SIDE_X1 + E_FOOT_W, BUILD_Y, HALF_Y),
        (-HALF_X, SIDE_X0, MAIN_Y0 - S_FOOT_W, MAIN_Y0), (BUILD_X, SIDE_X0, -HALF_Y, MAIN_Y0 - S_FOOT_W),
        (SIDE_X1, HALF_X, MAIN_Y0 - S_FOOT_W, MAIN_Y0), (SIDE_X1, SIDE_X1 + E_FOOT_W, -HALF_Y, MAIN_Y0 - S_FOOT_W),
    ]
    for x0, x1, y0, y1 in fills:
        ground.add_block(Vector((0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.5 * (FLOOR - 0.02) - 0.1)), (x1 - x0, y1 - y0, FLOOR - 0.02 + 0.2), kind="plain", mat=1)
    # flagstones on the shop-side footways (kit Voronoi cobbles)
    flag_rects = [(-HALF_X + 0.1, BUILD_X + 0.5, MAIN_Y1 + KERB_W + 0.04, BUILD_Y - 0.06)]
    for ri, (x0, x1, y0, y1) in enumerate(flag_rects):
        bm, lay = tg.new_detail_bm()
        area = (x1 - x0) * (y1 - y0)

        def inside(px: float, py: float, _b=(x0, x1, y0, y1)) -> bool:
            return _b[0] + 0.1 <= px <= _b[1] - 0.1 and _b[2] + 0.13 <= py <= _b[3] - 0.13

        tg.build_voronoi_cobbles_bm(
            bm, lay, rng, (x0, x1, y0, y1), courtyard_pred=inside, n_target_seeds=int(area / 0.115), max_attempts=9000,
            min_spacing=0.3, relax_iters=2, mortar_half_gap=0.013, bevel_amt=0.015,
            ground_z_fn=lambda _x, _y: FLOOR - 0.04, seed_base=5200 + ri * 900,
        )
        stone.absorb_bm(bm, lay)
        bm.free()
    # stepping stones (pondera): three across each carriageway, flush with the footways
    gaps_main = (MAIN_Y0 + 0.45, MAIN_YC, MAIN_Y1 - 0.45)
    for k, yy in enumerate(gaps_main):
        stone.add_block(
            Vector((4.35 + rng.uniform(-0.03, 0.03), yy, 0.5 * FLOOR - 0.05)), (STEP_STONE[0], STEP_STONE[1], FLOOR + 0.1),
            rot=rot3("Z", rng.uniform(-0.04, 0.04)), kind="kit", bevel=STEP_STONE_BEVEL, seed=3400 + k, mat=1 if k != 1 else 4, grad=0.2,
        )
    gaps_side = (SIDE_X0 + 0.43, SIDE_XC, SIDE_X1 - 0.43)
    for k, xx in enumerate(gaps_side):
        stone.add_block(
            Vector((xx, -3.1 + rng.uniform(-0.03, 0.03), 0.5 * FLOOR - 0.05)), (STEP_STONE[1], STEP_STONE[0], FLOOR + 0.1),
            rot=rot3("Z", rng.uniform(-0.04, 0.04)), kind="kit", bevel=STEP_STONE_BEVEL, seed=3420 + k, mat=1 if k != 1 else 4, grad=0.2,
        )


# ==============================================================================
# 6. WALL BODIES WITH REAL OPENINGS
# ==============================================================================
def build_facade_body(body: PieceBuffer, fr: Frame, width: float, z_bot: float, z_top: float, ops: list, zone_fn, gable=None, extra_z=(), h_ref: float = 16.0) -> None:
    """
    Emits the plaster/mortar skin of one facade as a quad grid split around every opening,
    plus jamb/sill/soffit reveals and a recessed dark back plane (and a room box for tabernae).
    `gable = (u_peak, z_peak)` adds the tympanum above `z_top`.
    """
    ub = {0.0, width}
    zb = {z_bot, z_top}
    for o in ops:
        ub.update((o.u0, o.u1))
        zb.update((o.z0, o.z1))
    for z in extra_z:
        if z_bot < z < z_top:
            zb.add(z)
    if gable is not None:
        ub.add(gable[0])
    us = subdivide_breaks(sorted(ub), BODY_CELL)
    zs = subdivide_breaks(sorted(zb), BODY_CELL)
    up = Vector((0.0, 0.0, 1.0))

    def g(z: float) -> float:
        return (z - z_bot) / h_ref

    for i in range(len(us) - 1):
        ua, ubb = us[i], us[i + 1]
        um = 0.5 * (ua + ubb)
        for j in range(len(zs) - 1):
            za, zc = zs[j], zs[j + 1]
            zm = 0.5 * (za + zc)
            if any(o.u0 < um < o.u1 and o.z0 < zm < o.z1 for o in ops):
                continue
            body.add_quad(fr.p(ua, za), fr.p(ubb, za), fr.p(ubb, zc), fr.p(ua, zc), fr.n, zone_fn(um, zm), (g(za), g(za), g(zc), g(zc)))
        if gable is not None:
            pk_u, pk_z = gable

            def roofline(u: float) -> float:
                if u <= pk_u:
                    return z_top + (pk_z - z_top) * (u / max(1e-4, pk_u))
                return z_top + (pk_z - z_top) * ((width - u) / max(1e-4, width - pk_u))

            ra, rb = roofline(ua), roofline(ubb)
            if max(ra, rb) > z_top + 1e-4:
                body.add_quad(fr.p(ua, z_top), fr.p(ubb, z_top), fr.p(ubb, rb), fr.p(ua, ra), fr.n, zone_fn(um, z_top + 0.3), (g(z_top), g(z_top), g(rb), g(ra)))
    for o in ops:
        us_in = [u for u in us if o.u0 - 1e-6 <= u <= o.u1 + 1e-6]
        zs_in = [z for z in zs if o.z0 - 1e-6 <= z <= o.z1 + 1e-6]
        wall_mat = zone_fn(max(0.02, o.u0 - 0.05), 0.5 * (o.z0 + o.z1))
        segs = [(0.0, -o.reveal, wall_mat)]
        if o.room > o.reveal:
            segs.append((-o.reveal, -o.room, 6))
        d_back = -max(o.reveal, o.room)
        for d0, d1, mat in segs:
            for a, b in zip(us_in, us_in[1:]):
                body.add_quad(fr.p(a, o.z0, d0), fr.p(b, o.z0, d0), fr.p(b, o.z0, d1), fr.p(a, o.z0, d1), up, mat)
                body.add_quad(fr.p(a, o.z1, d0), fr.p(b, o.z1, d0), fr.p(b, o.z1, d1), fr.p(a, o.z1, d1), -up, mat)
            for a, b in zip(zs_in, zs_in[1:]):
                body.add_quad(fr.p(o.u0, a, d0), fr.p(o.u0, b, d0), fr.p(o.u0, b, d1), fr.p(o.u0, a, d1), fr.u, mat)
                body.add_quad(fr.p(o.u1, a, d0), fr.p(o.u1, b, d0), fr.p(o.u1, b, d1), fr.p(o.u1, a, d1), -fr.u, mat)
        back_mat = 6 if o.room > o.reveal else 5
        for a, b in zip(us_in, us_in[1:]):
            for c, d in zip(zs_in, zs_in[1:]):
                body.add_quad(fr.p(a, c, d_back), fr.p(b, c, d_back), fr.p(b, d, d_back), fr.p(a, d, d_back), fr.n, back_mat)


def finish_body(obj: bpy.types.Object) -> None:
    """Welds the facade grid, then rounds every arris with a bevel + weighted normals."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.002)
    bm.to_mesh(obj.data)
    bm.free()
    bev = obj.modifiers.new("TG_SoftArris", "BEVEL")
    bev.width = BODY_BEVEL
    bev.segments = 2
    bev.limit_method = "ANGLE"
    bev.angle_limit = math.radians(40.0)
    bev.miter_outer = "MITER_ARC"
    wn = obj.modifiers.new("TG_WeightedNormals", "WEIGHTED_NORMAL")
    wn.keep_sharp = False
    wn.weight = 60


# ==============================================================================
# 7. BRICK FACING (relief geometry)
# ==============================================================================
def brick_field(bricks: PieceBuffer, fr: Frame, u0: float, u1: float, z0: float, z1: float, keepouts: list, rng: random.Random, seed: int, z_ref: tuple[float, float], proud: float = BRICK_PROUD) -> int:
    """Lays chunky Roman facing bricks course by course, cut cleanly around openings."""
    z = z0
    row = 0
    made = 0
    while z + BRICK_COURSE <= z1 + 0.035:
        cuts = [(k[0], k[1]) for k in keepouts if k[2] < z + BRICK_COURSE - 0.012 and k[3] > z + 0.012]
        for a, b in subtract_intervals(u0, u1, cuts):
            if b - a < 0.09:
                continue
            u = a
            first = True
            while u < b - 0.03:
                ln = rng.uniform(BRICK_LEN[0], BRICK_LEN[1])
                if first and row % 2 == 1:
                    ln *= rng.uniform(0.42, 0.58)
                first = False
                if (b - u) - ln < 0.17:
                    ln = b - u
                bl = ln - BRICK_JOINT
                if bl > 0.05:
                    pr = proud + rng.uniform(-BRICK_PROUD_JIT, BRICK_PROUD_JIT)
                    bricks.add_block(
                        fr.p(u + 0.5 * ln, z + 0.5 * BRICK_COURSE, pr - 0.03), (bl, 0.06, BRICK_H * rng.uniform(0.94, 1.05)),
                        basis=fr.basis, rot=rot3("Y", rng.uniform(-BRICK_ROLL, BRICK_ROLL)), kind="relief", bevel=BRICK_BEVEL,
                        seed=seed + made, mat=0, grad=(z - z_ref[0]) / max(0.5, z_ref[1] - z_ref[0]),
                    )
                    made += 1
                u += ln
        z += BRICK_COURSE
        row += 1
    return made


def brick_flat_arch(bricks: PieceBuffer, fr: Frame, u0: float, u1: float, z: float, rng: random.Random, seed: int, proud: float = 0.04) -> None:
    """Slightly cambered flat arch of radiating bricks over an opening (the Ostian signature)."""
    span0, span1 = u0 - 0.13, u1 + 0.13
    n = max(5, int(round((span1 - span0) / 0.108)))
    hgt = 0.31
    for i in range(n):
        t = (i + 0.5) / n * 2.0 - 1.0
        uc = span0 + (i + 0.5) * (span1 - span0) / n
        zc = z + 0.035 + 0.5 * hgt + 0.03 * (1.0 - t * t)
        bricks.add_block(
            fr.p(uc + t * 0.03, zc, proud - 0.03 + rng.uniform(-0.005, 0.005)), (0.084, 0.06, hgt * rng.uniform(0.95, 1.04)),
            basis=fr.basis, rot=rot3("Y", 0.30 * t + rng.uniform(-0.015, 0.015)), kind="relief", bevel=BRICK_BEVEL, seed=seed + i, mat=0, grad=0.8,
        )


def brick_patch(bricks: PieceBuffer, fr: Frame, uc: float, zc: float, w: float, h: float, rng: random.Random, seed: int) -> None:
    """Flaked-limewash patch: ragged rows of facing brick on a mortar plate, 2 cm proud of plaster."""
    rows = max(2, int(h / BRICK_COURSE))
    made = 0
    for r in range(rows):
        t = (r + 0.5) / rows
        rw = w * (0.55 + 0.45 * math.sin(math.pi * t)) * rng.uniform(0.8, 1.0)
        a = uc - 0.5 * rw + rng.uniform(-0.08, 0.08)
        z = zc - 0.5 * h + r * BRICK_COURSE
        bricks.add_block(fr.p(a + 0.5 * rw, z + 0.5 * BRICK_COURSE, 0.002), (rw + 0.05, 0.012, BRICK_COURSE + 0.004), basis=fr.basis, kind="plain", mat=1)
        made += brick_field(bricks, fr, a, a + rw, z, z + BRICK_COURSE - 0.03, [], rng, seed + made + r * 31, (zc - h, zc + h), proud=0.024)


# ==============================================================================
# 8. OPENING DRESSING: SILLS, FRAMES, SHUTTERS, LATTICES, LINTELS, THRESHOLDS
# ==============================================================================
def add_shutter_leaf(timber: PieceBuffer, hinge: Vector, x_dir: Vector, y_dir: Vector, w: float, h: float, zc: float, mat: int, seed: int, rng: random.Random) -> None:
    basis = Matrix(((x_dir.x, y_dir.x, 0.0), (x_dir.y, y_dir.y, 0.0), (0.0, 0.0, 1.0)))
    n_pl = 2 if w < 0.42 else 3
    pw = w / n_pl
    for k in range(n_pl):
        c = hinge + x_dir * ((k + 0.5) * pw) + y_dir * (0.5 * SHUTTER_THICK) + Vector((0.0, 0.0, zc + rng.uniform(-0.006, 0.006)))
        timber.add_block(c, (pw - 0.008, SHUTTER_THICK, h * rng.uniform(0.985, 1.0)), basis=basis, kind="chamfer", bevel=0.009, seed=seed + k, mat=mat, grad=0.5)
    for s in (-0.3, 0.3):
        c = hinge + x_dir * (0.5 * w) + y_dir * (-0.011) + Vector((0.0, 0.0, zc + s * h))
        timber.add_block(c, (w - 0.05, 0.022, 0.075), basis=basis, kind="chamfer", bevel=0.006, seed=seed + 7, mat=mat, grad=0.4)


def add_lattice(timber: PieceBuffer, fr: Frame, u0: float, u1: float, z0: float, z1: float, d: float, mat: int, seed: int, pitch: float = 0.21) -> None:
    """Diagonal timber transenna: two families of slats clipped to the frame rectangle."""
    w, h = u1 - u0, z1 - z0
    for sgn in (1.0, -1.0):
        c = -h if sgn > 0 else 0.0
        k = 0
        while c < (w if sgn > 0 else w + h):
            # line: u - sgn*z = c  (local, origin at u0,z0); clip to the rectangle
            pts = []
            for zz in (0.0, h):
                uu = c + sgn * zz
                if 0.0 <= uu <= w:
                    pts.append((uu, zz))
            for uu in (0.0, w):
                zz = (uu - c) / sgn
                if 0.0 < zz < h:
                    pts.append((uu, zz))
            if len(pts) >= 2:
                (a_u, a_z), (b_u, b_z) = pts[0], pts[1]
                ln = math.hypot(b_u - a_u, b_z - a_z)
                if ln > 0.12:
                    ang = math.atan2(b_z - a_z, b_u - a_u)
                    timber.add_block(
                        fr.p(u0 + 0.5 * (a_u + b_u), z0 + 0.5 * (a_z + b_z), d + (0.012 if sgn > 0 else 0.0)), (ln, 0.02, 0.042),
                        basis=fr.basis, rot=rot3("Y", -ang), kind="plain", seed=seed + k, mat=mat, grad=0.5,
                    )
            c += pitch * 1.414
            k += 1


def dress_window(ctx: dict, fr: Frame, o: Op, st: dict, rng: random.Random) -> None:
    stone, timber, bricks = ctx["stone"], ctx["timber"], ctx["brick"]
    w, h = o.u1 - o.u0, o.z1 - o.z0
    uc = 0.5 * (o.u0 + o.u1)
    seed = 20000 + o.seed * 40
    is_door = o.kind == "bdoor"
    small = o.kind == "pergula"
    # sill
    if not is_door:
        if st["sill"] == "stone":
            stone.add_block(fr.p(uc, o.z0 - 0.05, -0.04), (w + 0.26, 0.34, 0.11), basis=fr.basis, kind="kit", bevel=0.024, seed=seed, mat=3, grad=0.5)
            if not small:
                for s in (-1.0, 1.0):
                    stone.add_block(fr.p(uc + s * (0.5 * w - 0.04), o.z0 - 0.17, 0.05), (0.13, 0.13, 0.14), basis=fr.basis, kind="kit", bevel=0.03, seed=seed + 2, mat=0, grad=0.5)
        else:
            timber.add_block(fr.p(uc, o.z0 - 0.04, -0.05), (w + 0.2, 0.3, 0.09), basis=fr.basis, kind="chamfer", bevel=0.018, seed=seed, mat=0)
    # head
    if st["arch"]:
        brick_flat_arch(bricks, fr, o.u0, o.u1, o.z1, rng, seed + 100)
    else:
        timber.add_block(fr.p(uc, o.z1 + 0.085, -0.075), (w + 0.42, 0.25, 0.19), basis=fr.basis, kind="kit", bevel=0.024, seed=seed + 3, mat=0)
    # timber frame, set back in the reveal
    fd = -0.17
    for s, uu in ((0, o.u0 + 0.035), (1, o.u1 - 0.035)):
        timber.add_block(fr.p(uu, 0.5 * (o.z0 + o.z1), fd), (0.07, 0.085, h), basis=fr.basis, kind="chamfer", bevel=0.012, seed=seed + 4 + s, mat=0)
    timber.add_block(fr.p(uc, o.z1 - 0.035, fd), (w, 0.085, 0.07), basis=fr.basis, kind="chamfer", bevel=0.012, seed=seed + 6, mat=0)
    mode = o.style
    if mode == "":
        r = rng.random()
        mode = "open" if r < 0.36 else ("half" if r < 0.62 else ("closed" if r < 0.80 else "lattice"))
    if small and mode in ("open", "half"):
        mode = "lattice" if rng.random() < 0.6 else "closed"
    if is_door:
        mode = "open"
    s_mat = st["shutters"][rng.randrange(len(st["shutters"]))]
    if mode == "lattice":
        add_lattice(timber, fr, o.u0 + 0.07, o.u1 - 0.07, o.z0, o.z1 - 0.07, fd, 1, seed + 200)
        return
    lw = 0.5 * w - 0.012
    lh = h - 0.03
    zc = 0.5 * (o.z0 + o.z1)
    angles = {"open": (rng.uniform(2.35, 2.95), rng.uniform(2.2, 2.95)), "half": (rng.uniform(2.3, 2.9), 0.0), "closed": (0.0, rng.uniform(0.0, 0.18))}[mode]
    if rng.random() < 0.5:
        angles = (angles[1], angles[0])
    # left leaf hinges on u0, right leaf on u1, both on the outer wall face
    th = angles[0]
    hinge = fr.p(o.u0 + 0.006, 0.0, SHUTTER_THICK + 0.01)
    add_shutter_leaf(timber, hinge, fr.u * math.cos(th) + fr.n * math.sin(th), -fr.u * math.sin(th) + fr.n * math.cos(th), lw, lh, zc, s_mat, seed + 300, rng)
    th = angles[1]
    hinge = fr.p(o.u1 - 0.006, 0.0, SHUTTER_THICK + 0.01)
    add_shutter_leaf(timber, hinge, -fr.u * math.cos(th) + fr.n * math.sin(th), fr.u * math.sin(th) + fr.n * math.cos(th), lw, lh, zc, s_mat, seed + 320, rng)


def dress_shop(ctx: dict, fr: Frame, o: Op, st: dict, rng: random.Random) -> None:
    stone, timber, bricks = ctx["stone"], ctx["timber"], ctx["brick"]
    w = o.u1 - o.u0
    uc = 0.5 * (o.u0 + o.u1)
    seed = 30000 + o.seed * 60
    # travertine threshold in 2-3 blocks
    n_t = 3 if w > 2.4 else 2
    cuts = sorted(rng.uniform(0.25, 0.75) for _ in range(n_t - 1)) if n_t == 2 else [rng.uniform(0.28, 0.4), rng.uniform(0.6, 0.72)]
    edges = [0.0] + cuts + [1.0]
    for k in range(n_t):
        a, b = o.u0 + edges[k] * w, o.u0 + edges[k + 1] * w
        stone.add_block(
            fr.p(0.5 * (a + b), o.z0 + 0.5 * THRESH_H - 0.03, -0.2 + rng.uniform(-0.01, 0.01)), (b - a - 0.014, 0.6, THRESH_H + 0.06),
            basis=fr.basis, kind="kit", bevel=0.03, seed=seed + k, mat=3 if k != 1 else 0, grad=0.1,
        )
    # timber lintel beam bearing 0.30 m on each pier
    timber.add_block(fr.p(uc, o.z1 + 0.5 * LINTEL_H, -0.105), (w + 2.0 * LINTEL_BEAR, 0.3, LINTEL_H), basis=fr.basis, kind="kit", bevel=0.034, seed=seed + 5, mat=0)
    # brick-faced jambs when the pier is brick
    if st["jamb_brick"]:
        fl = Frame(fr.p(o.u0, 0.0, 0.0), -fr.n)
        brick_field(bricks, fl, 0.03, o.reveal, FLOOR - 0.06, o.z1 - 0.02, [], rng, seed + 100, (FLOOR, FLOOR + 5.0), proud=0.022)
        frr = Frame(fr.p(o.u1, 0.0, -o.reveal), fr.n)
        brick_field(bricks, frr, 0.0, o.reveal - 0.03, FLOOR - 0.06, o.z1 - 0.02, [], rng, seed + 400, (FLOOR, FLOOR + 5.0), proud=0.022)
    # vertical plank shutters standing in the threshold groove
    mode = o.style if o.style != "" else "open"
    n_pl = max(4, int(round(w / 0.27)))
    pw = w / n_pl
    cover = {"open": 0, "half": int(n_pl * rng.uniform(0.38, 0.55)), "closed": n_pl, "counter": 0}[mode]
    from_left = rng.random() < 0.5
    zb, zt = o.z0 + THRESH_H - 0.01, o.z1 - 0.012
    for k in range(cover):
        idx = k if from_left else n_pl - 1 - k
        timber.add_block(
            fr.p(o.u0 + (idx + 0.5) * pw, 0.5 * (zb + zt), -0.17 + rng.uniform(-0.008, 0.008)), (pw - 0.012, 0.045, (zt - zb) * rng.uniform(0.985, 1.0)),
            basis=fr.basis, rot=rot3("Y", rng.uniform(-0.006, 0.006)), kind="chamfer", bevel=0.012, seed=seed + 700 + k, mat=1 if (k + o.seed) % 4 else 0, grad=0.5,
        )
    if cover == n_pl:
        timber.add_block(fr.p(uc, o.z0 + 1.25, -0.135), (w - 0.12, 0.04, 0.1), basis=fr.basis, kind="chamfer", bevel=0.012, seed=seed + 760, mat=0)
    if mode == "counter":
        add_counter(ctx, fr, o, rng, seed + 800)


def add_counter(ctx: dict, fr: Frame, o: Op, rng: random.Random, seed: int) -> None:
    """Thermopolium bar: plastered masonry counter, travertine top, sunk dolia, marble-chip front."""
    stone, props = ctx["stone"], ctx["props"]
    ln = 1.55
    u_c = o.u0 + 0.06 + 0.5 * ln
    zb = o.z0 + THRESH_H - 0.02
    props.add_block(fr.p(u_c, zb + 0.44, -0.28), (ln, 0.5, 0.88), basis=fr.basis, kind="chamfer", bevel=0.03, seed=seed, mat=6)
    stone.add_block(fr.p(u_c, zb + 0.92, -0.28), (ln + 0.08, 0.58, 0.085), basis=fr.basis, kind="kit", bevel=0.022, seed=seed + 1, mat=3)
    for k, du in enumerate((-0.38, 0.36)):
        bm, lay = tg.new_detail_bm()
        tg.add_lathe_bm(bm, lay, [(0.13, 0.0), (0.2, 0.0), (0.215, 0.03), (0.17, 0.055), (0.13, 0.03)], Vector((0.0, 0.0, 0.0)), None, segs=14, wobble=0.002, seed=seed + 3 + k)
        props.absorb_bm(bm, lay, center=fr.p(u_c + du, zb + 0.96, -0.28), mat=0)
        bm.free()
    for k in range(7):
        cu = u_c - 0.5 * ln + 0.14 + k * (ln - 0.28) / 6.0
        stone.add_block(
            fr.p(cu + rng.uniform(-0.03, 0.03), zb + rng.uniform(0.25, 0.68), -0.03 + 0.008), (rng.uniform(0.11, 0.2), 0.03, rng.uniform(0.1, 0.19)),
            basis=fr.basis, rot=rot3("Y", rng.uniform(-0.5, 0.5)), kind="kit", bevel=0.008, seed=seed + 20 + k, mat=rng.randrange(5),
        )


def dress_door(ctx: dict, fr: Frame, o: Op, st: dict, rng: random.Random) -> None:
    stone, timber, bricks = ctx["stone"], ctx["timber"], ctx["brick"]
    w, h = o.u1 - o.u0, o.z1 - o.z0
    uc = 0.5 * (o.u0 + o.u1)
    seed = 40000 + o.seed * 50
    stone.add_block(fr.p(uc, o.z0 + 0.03, 0.02), (w + 0.28, 0.5, 0.19), basis=fr.basis, kind="kit", bevel=0.03, seed=seed, mat=3, grad=0.1)
    if st["arch"]:
        brick_flat_arch(bricks, fr, o.u0, o.u1, o.z1, rng, seed + 10)
    else:
        timber.add_block(fr.p(uc, o.z1 + 0.1, -0.08), (w + 0.44, 0.26, 0.2), basis=fr.basis, kind="kit", bevel=0.026, seed=seed + 2, mat=0)
    n_pl = 4
    pw = (w - 0.04) / n_pl
    d = -o.reveal + 0.06
    for k in range(n_pl):
        timber.add_block(fr.p(o.u0 + 0.02 + (k + 0.5) * pw, o.z0 + 0.12 + 0.5 * (h - 0.14), d), (pw - 0.01, 0.05, h - 0.14), basis=fr.basis, kind="chamfer", bevel=0.012, seed=seed + 20 + k, mat=st["door_mat"])
    for zz in (0.42, 1.25, 2.05):
        if zz < h - 0.2:
            timber.add_block(fr.p(uc, o.z0 + zz, d + 0.035), (w - 0.1, 0.03, 0.1), basis=fr.basis, kind="chamfer", bevel=0.01, seed=seed + 40, mat=0)
    timber.add_block(fr.p(o.u1 - 0.2, o.z0 + 1.1, d + 0.045), (0.05, 0.04, 0.16), basis=fr.basis, kind="plain", mat=6)


def dress_openings(ctx: dict, fr: Frame, ops: list, st: dict, rng: random.Random) -> None:
    for o in ops:
        if o.kind == "shop":
            dress_shop(ctx, fr, o, st, rng)
        elif o.kind == "door":
            dress_door(ctx, fr, o, st, rng)
        else:
            dress_window(ctx, fr, o, st, rng)


def brick_keepouts(ops: list, st: dict) -> list:
    ko = []
    for o in ops:
        ko.append((o.u0, o.u1, o.z0, o.z1))
        if o.kind == "shop":
            ko.append((o.u0 - LINTEL_BEAR, o.u1 + LINTEL_BEAR, o.z1, o.z1 + LINTEL_H))
        else:
            if st["arch"]:
                ko.append((o.u0 - 0.16, o.u1 + 0.16, o.z1, o.z1 + 0.38))
            else:
                ko.append((o.u0 - 0.21, o.u1 + 0.21, o.z1, o.z1 + 0.2))
            if o.kind in ("window", "pergula"):
                ko.append((o.u0 - 0.13, o.u1 + 0.13, o.z0 - 0.11, o.z0))
    return ko


# ==============================================================================
# 9. TIMBER BALCONIES (maeniana), AWNINGS, PENT ROOFS
# ==============================================================================
def add_timber_balcony(timber: PieceBuffer, fr: Frame, u0: float, u1: float, z_deck: float, rng: random.Random, seed: int, proj: float = BALCONY_PROJ, rail_mat: int = 0) -> None:
    """Cantilevered timber balcony on joists and raking struts with a cancelli (X) balustrade."""
    ln = u1 - u0
    n_j = max(2, int(round(ln / 0.85)) + 1)
    for k in range(n_j):
        u = u0 + 0.09 + k * (ln - 0.18) / (n_j - 1)
        timber.add_block(fr.p(u, z_deck - 0.13, 0.5 * (proj - 0.25)), (0.14, proj + 0.25, 0.17), basis=fr.basis, kind="chamfer", bevel=0.022, seed=seed + k, mat=0)
        if k in (0, n_j - 1) or k % 2 == 0:
            run, rise = 0.72 * proj - 0.03, 0.62
            ang = math.atan2(rise, run)
            timber.add_block(
                fr.p(u, z_deck - 0.2 - 0.5 * rise, 0.03 + 0.5 * run), (0.1, math.hypot(run, rise) + 0.1, 0.1),
                basis=fr.basis, rot=rot3("X", ang), kind="chamfer", bevel=0.016, seed=seed + 30 + k, mat=0,
            )
    n_p = max(3, int(round(proj / 0.2)))
    for i in range(n_p):
        d = (i + 0.5) * proj / n_p
        timber.add_block(fr.p(0.5 * (u0 + u1), z_deck - 0.02 + rng.uniform(-0.004, 0.004), d), (ln + 0.08, proj / n_p - 0.014, 0.045), basis=fr.basis, kind="chamfer", bevel=0.01, seed=seed + 60 + i, mat=1)
    timber.add_block(fr.p(0.5 * (u0 + u1), z_deck - 0.1, proj + 0.03), (ln + 0.14, 0.07, 0.15), basis=fr.basis, kind="chamfer", bevel=0.018, seed=seed + 80, mat=0)
    dp = proj - 0.05
    n_post = max(2, int(round(ln / 1.25)) + 1)
    post_u = [u0 + 0.05 + k * (ln - 0.1) / (n_post - 1) for k in range(n_post)]
    for k, u in enumerate(post_u):
        timber.add_block(fr.p(u, z_deck + 0.5 * BALCONY_RAIL_H, dp), (0.09, 0.09, BALCONY_RAIL_H), basis=fr.basis, kind="chamfer", bevel=0.014, seed=seed + 90 + k, mat=rail_mat)
    for zz, sec in ((BALCONY_RAIL_H, (0.1, 0.075)), (0.13, (0.07, 0.06))):
        timber.add_block(fr.p(0.5 * (u0 + u1), z_deck + zz, dp), (ln + 0.06, sec[0], sec[1]), basis=fr.basis, kind="chamfer", bevel=0.014, seed=seed + 110, mat=rail_mat)
        for u in (u0 + 0.05, u1 - 0.05):
            timber.add_block(fr.p(u, z_deck + zz, 0.5 * dp), (sec[0] * 0.8, dp, sec[1]), basis=fr.basis, kind="chamfer", bevel=0.012, seed=seed + 112, mat=rail_mat)
    ph = BALCONY_RAIL_H - 0.13 - 0.07
    zc = z_deck + 0.13 + 0.03 + 0.5 * ph
    for k in range(n_post - 1):
        pa, pb = post_u[k] + 0.045, post_u[k + 1] - 0.045
        ang = math.atan2(ph, pb - pa)
        for sgn in (1.0, -1.0):
            timber.add_block(fr.p(0.5 * (pa + pb), zc, dp + (0.01 if sgn > 0 else -0.012)), (math.hypot(pb - pa, ph), 0.022, 0.05), basis=fr.basis, rot=rot3("Y", -sgn * ang), kind="plain", seed=seed + 130 + k, mat=rail_mat)
    ang = math.atan2(ph, dp - 0.1)
    for u in (u0 + 0.05, u1 - 0.05):
        for sgn in (1.0, -1.0):
            timber.add_block(fr.p(u + (0.01 if sgn > 0 else -0.012), zc, 0.5 * dp), (0.022, math.hypot(dp - 0.1, ph), 0.05), basis=fr.basis, rot=rot3("X", sgn * ang), kind="plain", seed=seed + 150, mat=rail_mat)


def add_cloth_awning(ctx: dict, fr: Frame, u0: float, u1: float, z_top: float, proj: float, drop: float, rng: random.Random, seed: int) -> None:
    props, timber = ctx["props"], ctx["timber"]
    nu, nv = 10, 5
    ph = tg.hash01(seed)
    for i in range(nu):
        mat = 4 if i % 2 == 0 else 5
        for j in range(nv):
            pts = []
            for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                tu, tv = a / nu, b / nv
                sag = -0.11 * math.sin(math.pi * tu) * math.sin(math.pi * tv * 0.5 + 0.2) - 0.05 * math.sin(math.pi * tv)
                pts.append(fr.p(u0 + tu * (u1 - u0), z_top - drop * tv + sag, 0.04 + proj * tv))
            props.add_quad(pts[0], pts[1], pts[2], pts[3], Vector((0.0, 0.0, 1.0)), mat, ph=ph)
        # scalloped valance
        a0 = fr.p(u0 + i / nu * (u1 - u0), z_top - drop - 0.11 * math.sin(math.pi * i / nu) * 0.99, 0.04 + proj)
        a1 = fr.p(u0 + (i + 1) / nu * (u1 - u0), z_top - drop - 0.11 * math.sin(math.pi * (i + 1) / nu) * 0.99, 0.04 + proj)
        mid = (a0 + a1) * 0.5 + Vector((0.0, 0.0, -0.2))
        props.add_quad(a0, a1, mid + (a1 - a0) * 0.18, mid - (a1 - a0) * 0.18, fr.n, mat, ph=ph)
    timber.add_block(fr.p(0.5 * (u0 + u1), z_top - drop - 0.03, 0.04 + proj), (u1 - u0 + 0.16, 0.06, 0.06), basis=fr.basis, kind="chamfer", bevel=0.012, seed=seed + 1, mat=0)
    for u in (u0 + 0.05, u1 - 0.05):
        run, rise = proj - 0.02, 1.0 - drop
        ang = math.atan2(rise, run)
        timber.add_block(fr.p(u, z_top - 1.0 + 0.5 * rise - 0.03, 0.04 + 0.5 * run), (0.06, math.hypot(run, rise), 0.06), basis=fr.basis, rot=rot3("X", ang), kind="chamfer", bevel=0.012, seed=seed + 2, mat=0)


# ==============================================================================
# 10. TEGULA + IMBREX ROOFS
# ==============================================================================
def build_tile_slope(tiles: PieceBuffer, timber: PieceBuffer | None, eave_origin: Vector, s_dir: Vector, up_dir: Vector, span: float, slope_len: float, rng: random.Random, seed: int, skip_fn=None, verge: tuple[bool, bool] = (True, True), rafters: bool = True, top_cover: bool = False, sag: float = 0.0) -> dict:
    """
    One roof plane of individually jittered pan tiles (tegulae) and half-round cover tiles
    (imbrices). `eave_origin` is the left eave corner, `s_dir` runs along the eave, `up_dir`
    up the slope. Each course's lower lip rides TILE_STEP above the plane (visible shingle step).
    """
    s = s_dir.normalized()
    up = up_dir.normalized()
    nrm = s.cross(up).normalized()
    n_cols = max(1, int(round(span / TILE_W)))
    cw = span / n_cols
    n_rows = max(1, int(round(slope_len / TILE_EXPOSURE)))
    rl = slope_len / n_rows
    ln = rl + TILE_OVERLAP
    delta0 = math.atan2(TILE_STEP, ln)
    k = 0
    for r in range(n_rows):
        t_row = (r + 0.5) / n_rows
        for c in range(n_cols + 1):
            is_tile = c < n_cols
            s_pos = (c + 0.5) * cw if is_tile else 0.0
            for part in ("tile", "imbrex"):
                if part == "tile" and not is_tile:
                    continue
                if part == "imbrex":
                    if c == 0 and not verge[0]:
                        continue
                    if c == n_cols and not verge[1]:
                        continue
                    s_pos = c * cw
                slide = rng.uniform(-TILE_SLIDE, TILE_SLIDE)
                yaw = rng.uniform(-TILE_YAW, TILE_YAW)
                if r == 0:
                    slide -= rng.uniform(0.0, EAVE_RAGGED)
                if part == "tile" and rng.random() < TILE_SLIP_CHANCE:
                    slide -= rng.uniform(0.04, 0.09)
                    yaw += rng.choice((-1.0, 1.0)) * rng.uniform(0.04, 0.08)
                base = eave_origin + s * (s_pos + rng.uniform(-0.006, 0.006)) + up * (r * rl + 0.5 * ln + slide)
                base.z -= sag * math.sin(math.pi * min(1.0, max(0.0, s_pos / span))) * (0.35 + 0.65 * t_row)
                if skip_fn is not None and skip_fn(base.x, base.y):
                    continue
                delta = delta0 + rng.uniform(-0.012, 0.012)
                up_t = up * math.cos(delta) - nrm * math.sin(delta)
                nrm_t = nrm * math.cos(delta) + up * math.sin(delta)
                s_t = s * math.cos(yaw) + up_t * math.sin(yaw)
                up_y = up_t * math.cos(yaw) - s * math.sin(yaw)
                m3 = Matrix(((s_t.x, nrm_t.x, up_y.x), (s_t.y, nrm_t.y, up_y.y), (s_t.z, nrm_t.z, up_y.z)))
                if part == "tile":
                    wj = (cw - TILE_GAP) * rng.uniform(0.97, 1.0)
                    geo = geo_relief(0.5 * wj, 0.5 * TILE_THICK, 0.5 * ln, TILE_BEVEL, taper=TILE_TAPER, with_back=(r == 0))
                    ctr = base + nrm * (0.5 * TILE_STEP + 0.004) + nrm_t * (0.5 * TILE_THICK)
                    tiles.add_geo(geo, ctr, m3, seed=seed + k, mat=0, sub=0, grad=t_row)
                else:
                    geo = geo_half_tube(IMBREX_R[0] * rng.uniform(0.96, 1.05), IMBREX_R[1], ln * 1.02, 5)
                    ctr = base + nrm * (0.5 * TILE_STEP + 0.004) + nrm_t * (TILE_THICK * 0.72)
                    tiles.add_geo(geo, ctr, m3, seed=seed + k, mat=0, sub=0, grad=t_row, smooth=True)
                k += 1
    if top_cover:
        # wall-abutting pent roofs: a mortar-bedded cover course hides the top edge
        for c in range(n_cols):
            ctr = eave_origin + s * ((c + 0.5) * cw) + up * (slope_len + 0.02) + nrm * 0.07
            tiles.add_block(ctr, (cw - 0.02, 0.07, 0.2), basis=Matrix(((s.x, nrm.x, up.x), (s.y, nrm.y, up.y), (s.z, nrm.z, up.z))), kind="relief", bevel=0.012, seed=seed + 9000 + c, mat=0, grad=0.9)
    if timber is not None:
        b3 = Matrix(((s.x, nrm.x, up.x), (s.y, nrm.y, up.y), (s.z, nrm.z, up.z)))
        n_seg = max(1, int(span / 0.9))
        for q in range(n_seg):
            fq = (q + 0.5) / n_seg
            c_q = eave_origin + s * (fq * span) + up * (0.5 * slope_len + 0.04) - nrm * 0.05
            c_q.z -= sag * math.sin(math.pi * fq) * 0.85
            top_pt = eave_origin + s * (fq * span) + up * (slope_len * 0.6)
            if skip_fn is None or not skip_fn(top_pt.x, top_pt.y):
                timber.add_block(c_q, (span / n_seg + 0.01, 0.07, slope_len - 0.1), basis=b3, kind="plain", mat=0, grad=0.3)
        if rafters:
            n_r = max(2, int(round(span / 0.62)))
            for q in range(n_r):
                s_pos = 0.14 + q * (span - 0.28) / (n_r - 1)
                ctr = eave_origin + s * s_pos + up * 0.5 - nrm * 0.14
                ctr.z -= sag * math.sin(math.pi * s_pos / span) * 0.4
                if skip_fn is not None and skip_fn(ctr.x, ctr.y):
                    continue
                timber.add_block(ctr, (0.11, 0.13, 0.95), basis=b3, kind="chamfer", bevel=0.016, seed=seed + 500 + q, mat=0, grad=0.3)
    return {"n_cols": n_cols, "n_rows": n_rows, "cw": cw, "rl": rl}


def build_ridge(tiles: PieceBuffer, p0: Vector, p1: Vector, rng: random.Random, seed: int, sag: float = 0.0) -> None:
    along = (p1 - p0).normalized()
    side = along.cross(Vector((0.0, 0.0, 1.0))).normalized()
    total = (p1 - p0).length
    n = max(1, int(round(total / 0.5)))
    ln = total / n
    for i in range(n):
        tilt = rng.uniform(0.02, 0.05)
        a_t = along * math.cos(tilt) + Vector((0.0, 0.0, 1.0)) * math.sin(tilt)
        up_t = Vector((0.0, 0.0, 1.0)) * math.cos(tilt) - along * math.sin(tilt)
        m3 = Matrix(((side.x, up_t.x, a_t.x), (side.y, up_t.y, a_t.y), (side.z, up_t.z, a_t.z)))
        ctr = p0 + along * ((i + 0.5) * ln) + Vector((0.0, 0.0, 0.035 + rng.uniform(-0.008, 0.008)))
        ctr.z -= sag * math.sin(math.pi * (i + 0.5) / n)
        tiles.add_geo(geo_half_tube(0.135, 0.118, ln * 1.14, 6, 0.85), ctr, m3, seed=seed + i, mat=0, sub=0, grad=0.97, smooth=True)


def build_gable_roof(ctx: dict, x0: float, x1: float, y0: float, y1: float, wall_top: float, ridge_axis: str, over_g: tuple[float, float], rng: random.Random, seed: int, skip_fn=None, sag: float = 0.08) -> float:
    """Shallow two-slope tegula roof over a rectangular wall plan. Returns the ridge height."""
    tiles, timber = ctx["tiles"], ctx["timber"]
    pitch = math.radians(ROOF_PITCH_DEG)
    cp, sp = math.cos(pitch), math.sin(pitch)
    lift = 0.07
    if ridge_axis == "X":
        yc = 0.5 * (y0 + y1)
        half = 0.5 * (y1 - y0)
        run = half + EAVE_OVERHANG
        z_eave = wall_top + lift - EAVE_OVERHANG * math.tan(pitch)
        z_ridge = wall_top + lift + half * math.tan(pitch)
        span = (x1 - x0) + over_g[0] + over_g[1]
        build_tile_slope(tiles, timber, Vector((x0 - over_g[0], yc - run, z_eave)), Vector((1, 0, 0)), Vector((0, cp, sp)), span, run / cp, rng, seed, skip_fn, sag=sag)
        build_tile_slope(tiles, timber, Vector((x1 + over_g[1], yc + run, z_eave)), Vector((-1, 0, 0)), Vector((0, -cp, sp)), span, run / cp, rng, seed + 4000, skip_fn, sag=sag)
        build_ridge(tiles, Vector((x0 - over_g[0], yc, z_ridge + 0.05)), Vector((x1 + over_g[1], yc, z_ridge + 0.05)), rng, seed + 8000, sag)
    else:
        xc = 0.5 * (x0 + x1)
        half = 0.5 * (x1 - x0)
        run = half + EAVE_OVERHANG
        z_eave = wall_top + lift - EAVE_OVERHANG * math.tan(pitch)
        z_ridge = wall_top + lift + half * math.tan(pitch)
        span = (y1 - y0) + over_g[0] + over_g[1]
        build_tile_slope(tiles, timber, Vector((xc + run, y0 - over_g[0], z_eave)), Vector((0, 1, 0)), Vector((-cp, 0, sp)), span, run / cp, rng, seed, skip_fn, sag=sag)
        build_tile_slope(tiles, timber, Vector((xc - run, y1 + over_g[1], z_eave)), Vector((0, -1, 0)), Vector((cp, 0, sp)), span, run / cp, rng, seed + 4000, skip_fn, sag=sag)
        build_ridge(tiles, Vector((xc, y0 - over_g[0], z_ridge + 0.05)), Vector((xc, y1 + over_g[1], z_ridge + 0.05)), rng, seed + 8000, sag)
    return z_ridge


# ==============================================================================
# 11. THE THREE INSULAE
# ==============================================================================
def window_row(centres: list[float], zf: float, seed0: int, w: float = WIN_W, h: float = WIN_H, sill: float = WIN_SILL, styles: dict | None = None) -> list:
    ops = []
    for i, uc in enumerate(centres):
        st = styles.get(i, "") if styles is not None else ""
        if st == "bdoor":
            ops.append(Op(uc - 0.5, uc + 0.5, zf + 0.04, zf + 2.25, "bdoor", seed=seed0 + i))
        else:
            ops.append(Op(uc - 0.5 * w, uc + 0.5 * w, zf + sill, zf + sill + h, "window", style=st, seed=seed0 + i))
    return ops


def shop_ops(spans: list[tuple[float, float]], z_open: float, seed0: int, styles: list[str], pergula: bool = True) -> list:
    ops = []
    for i, (a, b) in enumerate(spans):
        ops.append(Op(a, b, FLOOR, FLOOR + z_open, "shop", reveal=SHOP_REVEAL, room=SHOP_ROOM_DEPTH, style=styles[i], seed=seed0 + i))
        if pergula:
            uc = 0.5 * (a + b)
            ops.append(Op(uc - 0.5 * PERGULA_W, uc + 0.5 * PERGULA_W, FLOOR + z_open + LINTEL_H + 0.45, FLOOR + z_open + LINTEL_H + 0.45 + PERGULA_H, "pergula", seed=seed0 + 50 + i))
    return ops


def build_insula_a(ctx: dict, rng: random.Random) -> None:
    """Corner insula, 4 storeys: brick-faced ground floor, ochre limewash above."""
    x0, x1, y0, y1 = -5.0, BUILD_X, BUILD_Y, 5.3
    zf = [FLOOR, FLOOR + 5.0, FLOOR + 8.3, FLOOR + 11.6]
    top = FLOOR + 14.9
    body = PieceBuffer()
    st = {"arch": True, "sill": "stone", "shutters": [2, 2, 2, 5], "door_mat": 4, "jamb_brick": True}

    def zone(_u: float, z: float) -> int:
        return 1 if z < zf[1] else 0

    pitch_rise = 0.5 * (y1 - y0) * math.tan(math.radians(ROOF_PITCH_DEG)) + 0.04
    # south facade (main street)
    fs = Frame(Vector((x0, y0, 0.0)), Vector((1, 0, 0)))
    ops_s = shop_ops([(0.6, 3.2), (3.9, 6.5), (7.2, 9.8)], 3.0, 100, ["counter", "half", "open"])
    cs = [1.3, 3.4, 5.5, 7.6, 9.7]
    ops_s += window_row(cs, zf[1], 110)
    ops_s += window_row(cs, zf[2], 120, styles={2: "bdoor"})
    ops_s += window_row(cs, zf[3], 130)
    build_facade_body(body, fs, x1 - x0, 0.0, top, ops_s, zone, extra_z=(zf[1],))
    dress_openings(ctx, fs, ops_s, st, rng)
    ctx["stats"]["bricks"] += brick_field(ctx["brick"], fs, 0.0, x1 - x0, FLOOR - 0.06, zf[1] - 0.02, brick_keepouts(ops_s, st), rng, 50000, (FLOOR, zf[1]))
    # east facade (side street), gable end
    fe = Frame(Vector((x1, y0, 0.0)), Vector((0, 1, 0)))
    ops_e = shop_ops([(1.2, 3.8), (6.5, 8.9)], 3.0, 200, ["open", "closed"])
    ops_e.append(Op(4.7, 5.75, FLOOR, FLOOR + 2.5, "door", reveal=0.36, seed=209))
    ce = [1.4, 3.7, 5.9, 8.1]
    ops_e += window_row(ce, zf[1], 210, styles={1: "bdoor"})
    ops_e += window_row(ce, zf[2], 220)
    ops_e += window_row(ce, zf[3], 230)
    build_facade_body(body, fe, y1 - y0, 0.0, top, ops_e, zone, gable=(0.5 * (y1 - y0), top + pitch_rise), extra_z=(zf[1],))
    dress_openings(ctx, fe, ops_e, st, rng)
    ctx["stats"]["bricks"] += brick_field(ctx["brick"], fe, 0.0, y1 - y0, FLOOR - 0.06, zf[1] - 0.02, brick_keepouts(ops_e, st), rng, 60000, (FLOOR, zf[1]))
    # blind north and west (party) walls
    fn = Frame(Vector((x1, y1, 0.0)), Vector((-1, 0, 0)))
    build_facade_body(body, fn, x1 - x0, 0.0, top, [], lambda _u, _z: 0)
    fw = Frame(Vector((x0, y1, 0.0)), Vector((0, -1, 0)))
    build_facade_body(body, fw, y1 - y0, 0.0, top, [], lambda _u, _z: 0, gable=(0.5 * (y1 - y0), top + pitch_rise))
    obj = body.to_object(PFX + "Walls_InsulaA", ctx["mats"]["body_A"], ctx["col"])
    finish_body(obj)
    # corner quoins (kit) on the street corner, ground floor only
    bm, lay = tg.new_detail_bm()
    tg.add_alternating_corner_quoins_bm(
        bm, lay, Vector((0.5 * (x0 + x1), 0.5 * (y0 + y1))), x1 - x0, y1 - y0, zf[1] + 0.12, rng, seed_base=900, z_start=FLOOR - 0.04,
        skip_pred=lambda sx, sy, _z: not (sx > 0 and sy < 0),
    )
    ctx["stone"].absorb_bm(bm, lay)
    bm.free()
    # corbelled brick belt between taberna zone and apartments (two oversailing courses)
    for fr, wd in ((fs, x1 - x0), (fe, y1 - y0)):
        for ci, (zz, pr) in enumerate(((zf[1] - 0.02, 0.075), (zf[1] + 0.092, 0.12))):
            brick_field(ctx["brick"], fr, -0.04, wd + 0.04, zz, zz + BRICK_COURSE - 0.02, [], rng, 70000 + ci * 500, (FLOOR, zf[1]), proud=pr)
    # flaked-plaster brick patches on the upper floors
    for fr, (pu, pz, pw, ph_) in ((fs, (2.35, zf[1] + 2.75, 0.9, 0.7)), (fs, (8.65, zf[3] + 0.42, 1.0, 0.55)), (fs, (10.45, zf[2] + 1.6, 0.7, 0.9)), (fe, (4.8, zf[2] + 0.4, 1.0, 0.55)), (fe, (0.55, zf[3] + 1.5, 0.7, 0.8))):
        brick_patch(ctx["brick"], fr, pu, pz, pw, ph_, rng, 80000 + int(pu * 100))
    # balconies
    add_timber_balcony(ctx["timber"], fs, 2.55, 8.45, zf[2], rng, 91000)
    add_timber_balcony(ctx["timber"], fe, 3.05, 5.1, zf[1] + 0.02, rng, 92000, proj=0.85)
    # tiled pent roof over the two western shops, cloth awning on the corner shop
    pp = math.radians(19.0)
    z_wall = FLOOR + 3.0 + LINTEL_H + 0.3
    proj = 1.05
    eo = fs.p(0.25, z_wall - proj * math.tan(pp), proj)
    build_tile_slope(ctx["tiles"], ctx["timber"], eo, fs.u, (-fs.n * math.cos(pp) + Vector((0, 0, 1)) * math.sin(pp)), 6.6, proj / math.cos(pp), rng, 93000, rafters=True, top_cover=True)
    for k in range(5):
        u = 0.45 + k * 6.2 / 4.0
        run, rise = 0.8, 0.62
        ang = math.atan2(rise, run)
        ctx["timber"].add_block(fs.p(u, z_wall - 0.5 - 0.5 * rise + 0.12, 0.03 + 0.5 * run), (0.1, math.hypot(run, rise) + 0.08, 0.1), basis=fs.basis, rot=rot3("X", ang), kind="chamfer", bevel=0.016, seed=93500 + k, mat=0)
    add_cloth_awning(ctx, fe, 1.05, 3.95, FLOOR + 3.0 + LINTEL_H + 0.3, 1.25, 0.52, rng, 94000)
    # roof: ridge E-W; the north slope is cut where insula C rises
    def skip_n(px: float, py: float) -> bool:
        return py > y1 - 0.12 and px > -2.5 - 0.18

    ridge = build_gable_roof(ctx, x0, x1, y0, y1, top, "X", (0.12, GABLE_OVERHANG), rng, 100000, skip_n)
    ctx["heights"]["A"] = (top, ridge)


def build_insula_b(ctx: dict, rng: random.Random) -> None:
    """Lower neighbour, 3 storeys: Pompeian-red dado, rose limewash, timber lintels."""
    x0, x1, y0, y1 = -14.0, -5.0 + 0.06, BUILD_Y, 4.8
    zf = [FLOOR, FLOOR + 4.7, FLOOR + 7.9]
    top = FLOOR + 11.1
    body = PieceBuffer()
    st = {"arch": False, "sill": "timber", "shutters": [3, 3, 3, 4], "door_mat": 3, "jamb_brick": False}

    def zone(_u: float, z: float) -> int:
        if z < FLOOR + 1.5:
            return 2
        if zf[1] - 0.24 < z < zf[1]:
            return 3
        return 0

    pitch_rise = 0.5 * (y1 - y0) * math.tan(math.radians(ROOF_PITCH_DEG)) + 0.04
    fs = Frame(Vector((x0, y0, 0.0)), Vector((1, 0, 0)))
    ops_s = shop_ops([(0.7, 3.3), (5.6, 8.3)], 2.85, 300, ["closed", "open"])
    ops_s.append(Op(3.95, 4.95, FLOOR, FLOOR + 2.45, "door", reveal=0.36, seed=309))
    cs = [1.25, 3.4, 5.6, 7.75]
    ops_s += window_row(cs, zf[1], 310, styles={2: "bdoor"})
    ops_s += window_row(cs, zf[2], 320, h=1.3)
    build_facade_body(body, fs, x1 - x0, 0.0, top, ops_s, zone, extra_z=(FLOOR + 1.5, zf[1] - 0.24, zf[1]))
    dress_openings(ctx, fs, ops_s, st, rng)
    fw = Frame(Vector((x0, y1, 0.0)), Vector((0, -1, 0)))
    ops_w = window_row([2.2, 6.6], zf[1], 330) + window_row([4.4], zf[2], 335)
    build_facade_body(body, fw, y1 - y0, 0.0, top, ops_w, zone, gable=(0.5 * (y1 - y0), top + pitch_rise), extra_z=(FLOOR + 1.5,))
    dress_openings(ctx, fw, ops_w, st, rng)
    fn = Frame(Vector((x1, y1, 0.0)), Vector((-1, 0, 0)))
    build_facade_body(body, fn, x1 - x0, 0.0, top, [], lambda _u, _z: 0)
    obj = body.to_object(PFX + "Walls_InsulaB", ctx["mats"]["body_B"], ctx["col"])
    finish_body(obj)
    # stone-and-brick belt course (kit) at first-floor level
    bm, lay = tg.new_detail_bm()
    tg.add_belt_stringcourse_bm(bm, lay, fs.p(-0.03, zf[1] + 0.03, 0.03), fs.p(x1 - x0 - 0.1, zf[1] + 0.03, 0.03), 15, rng, depth=0.11, height=0.13, seed_base=400)
    ctx["stone"].absorb_bm(bm, lay)
    bm.free()
    brick_patch(ctx["brick"], fs, 4.45, zf[1] + 2.5, 0.9, 0.6, rng, 82000)
    brick_patch(ctx["brick"], fs, 0.5, FLOOR + 2.3, 0.6, 0.8, rng, 82500)
    add_timber_balcony(ctx["timber"], fs, 4.55, 8.6, zf[1] + 0.02, rng, 95000, rail_mat=1)
    add_cloth_awning(ctx, fs, 5.4, 8.5, FLOOR + 2.85 + LINTEL_H + 0.28, 1.2, 0.5, rng, 96000)
    ridge = build_gable_roof(ctx, x0, x1 - 0.06, y0, y1, top, "X", (GABLE_OVERHANG, 0.0), rng, 200000)
    ctx["heights"]["B"] = (top, ridge)


def build_insula_c(ctx: dict, rng: random.Random) -> None:
    """Tallest block, 5 storeys: geometry brick at street level, SHADER brick above, cream attic."""
    x0, x1, y0, y1 = -2.5, BUILD_X, 5.3 - 0.06, HALF_Y
    zf = [FLOOR, FLOOR + 5.0, FLOOR + 8.1, FLOOR + 11.2, FLOOR + 14.3]
    top = FLOOR + 17.4
    body = PieceBuffer()
    st = {"arch": True, "sill": "stone", "shutters": [4, 4, 5, 2], "door_mat": 2, "jamb_brick": True}

    def zone(_u: float, z: float) -> int:
        if z < zf[1]:
            return 1
        if z < zf[4]:
            return 4
        return 3

    pitch_rise = 0.5 * (x1 - x0) * math.tan(math.radians(ROOF_PITCH_DEG)) + 0.04
    fe = Frame(Vector((x1, y0, 0.0)), Vector((0, 1, 0)))
    wd = y1 - y0
    ops_e = shop_ops([(0.9, 3.5)], 3.0, 500, ["half"])
    ops_e.append(Op(4.45, 5.5, FLOOR, FLOOR + 2.5, "door", reveal=0.36, seed=509))
    ce = [1.25, 3.4, 5.55]
    for fi in range(1, 5):
        ops_e += window_row(ce, zf[fi], 510 + fi * 10, sill=0.9)
    build_facade_body(body, fe, wd, 0.0, top, ops_e, zone, extra_z=(zf[1], zf[4]))
    dress_openings(ctx, fe, ops_e, st, rng)
    ctx["stats"]["bricks"] += brick_field(ctx["brick"], fe, 0.0, wd, FLOOR - 0.06, zf[1] - 0.02, brick_keepouts(ops_e, st), rng, 110000, (FLOOR, zf[1]))
    fs = Frame(Vector((x0, y0, 0.0)), Vector((1, 0, 0)))
    ops_s = [Op(3.75, 4.75, zf[4] + 1.0, zf[4] + 2.3, "window", seed=560)]
    build_facade_body(body, fs, x1 - x0, 0.0, top, ops_s, zone, gable=(0.5 * (x1 - x0), top + pitch_rise), extra_z=(zf[4],))
    dress_openings(ctx, fs, ops_s, st, rng)
    fn = Frame(Vector((x1, y1, 0.0)), Vector((-1, 0, 0)))
    build_facade_body(body, fn, x1 - x0, 0.0, top, [], zone, gable=(0.5 * (x1 - x0), top + pitch_rise), extra_z=(zf[4],))
    fw = Frame(Vector((x0, y1, 0.0)), Vector((0, -1, 0)))
    build_facade_body(body, fw, wd, 0.0, top, [], zone, extra_z=(zf[4],))
    obj = body.to_object(PFX + "Walls_InsulaC", ctx["mats"]["body_C"], ctx["col"])
    finish_body(obj)
    # travertine corbel table + belt at first floor and under the attic (kit belt course)
    for zi, zz in enumerate((zf[1] + 0.02, zf[4] + 0.02)):
        for fr, w_ in ((fe, wd), (fs, x1 - x0)):
            if zi == 0 and fr is fs:
                continue
            bm, lay = tg.new_detail_bm()
            tg.add_belt_stringcourse_bm(bm, lay, fr.p(-0.03, zz, 0.035), fr.p(w_ + 0.03, zz, 0.035), max(8, int(w_ / 0.6)), rng, depth=0.13, height=0.14, seed_base=600 + zi * 50)
            ctx["stone"].absorb_bm(bm, lay)
            bm.free()
    # stone-corbelled balcony ledge at first floor (Ostian type) with a light timber rail
    for k in range(7):
        u = 0.35 + k * (wd - 0.7) / 6.0
        ctx["stone"].add_block(fe.p(u, zf[1] - 0.2, 0.2), (0.2, 0.46, 0.2), basis=fe.basis, kind="kit", bevel=0.04, seed=650 + k, mat=3)
        ctx["stone"].add_block(fe.p(u, zf[1] - 0.4, 0.1), (0.18, 0.26, 0.2), basis=fe.basis, kind="kit", bevel=0.04, seed=660 + k, mat=0)
    for k in range(7):
        ctx["stone"].add_block(fe.p((k + 0.5) * wd / 7.0, zf[1] - 0.05, 0.25), (wd / 7.0 - 0.014, 0.52, 0.11), basis=fe.basis, kind="kit", bevel=0.028, seed=670 + k, mat=3 if k % 3 else 2)
    ridge = build_gable_roof(ctx, x0, x1, y0 + 0.06, y1, top, "Y", (0.28, GABLE_OVERHANG), rng, 300000)
    ctx["heights"]["C"] = (top, ridge)


# ==============================================================================
# 12. SOUTH GARDEN WALL (ashlar sample), YARD WALL, FOUNTAIN, SHRINE, PROPS
# ==============================================================================
def build_ashlar_wall(stone: PieceBuffer, p0: Vector, p1: Vector, height: float, thick: float, rng: random.Random, seed: int, ruin_end: bool = True, coping: bool = True) -> None:
    """Dry-jointed opus quadratum wall: the numeric ashlar sample (course, length, bevel, jitter)."""
    along = (p1 - p0).normalized()
    side = Vector((-along.y, along.x, 0.0))
    yaw = math.atan2(along.y, along.x)
    total = (p1 - p0).length
    z = FLOOR - 0.05
    course = 0
    k = 0
    while z < FLOOR + height - 0.15:
        ch = rng.uniform(ASHLAR_COURSE[0], ASHLAR_COURSE[1])
        end = total - (course * rng.uniform(0.35, 0.75) if ruin_end else 0.0)
        t = -(rng.uniform(0.15, 0.45) if course % 2 == 1 else 0.0)
        while t < end - 0.1:
            ln = rng.uniform(ASHLAR_LEN[0], ASHLAR_LEN[1])
            if end - (t + ln) < 0.3:
                ln = end - t
            a, b = max(0.0, t), t + ln
            if b - a > 0.16:
                c = p0 + along * (0.5 * (a + b)) + side * rng.uniform(-ASHLAR_SHIFT, ASHLAR_SHIFT)
                stone.add_block(
                    Vector((c.x, c.y, z + 0.5 * ch)), (b - a - ASHLAR_JOINT, thick * rng.uniform(0.95, 1.05), ch - ASHLAR_JOINT),
                    rot=rot3("Z", yaw + rng.uniform(-ASHLAR_YAW, ASHLAR_YAW)), kind="kit", bevel=ASHLAR_BEVEL, seed=seed + k,
                    mat=tg.pick_rock_subtype(rng), grad=(z - FLOOR) / max(0.5, height),
                )
                k += 1
            t += ln
        z += ch
        course += 1
    if coping:
        end = total - (course * 0.6 if ruin_end else 0.0)
        t = 0.0
        while t < end - 0.2:
            ln = rng.uniform(0.7, 1.05)
            if end - (t + ln) < 0.4:
                ln = end - t
            c = p0 + along * (t + 0.5 * ln)
            stone.add_block(Vector((c.x, c.y, z + 0.06)), (ln - 0.02, thick + 0.12, 0.13), rot=rot3("Z", yaw + rng.uniform(-0.012, 0.012)), kind="kit", bevel=0.036, seed=seed + 900 + k, mat=3 if rng.random() < 0.7 else 0, grad=0.9)
            k += 1
            t += ln


def build_fountain(ctx: dict, rng: random.Random) -> None:
    """Pompeian-type lacus: four upright slabs, iron cramps, standpipe with spout, brimming water."""
    stone = ctx["stone"]
    cx, cy = 4.25, -9.42
    lx, ly, h, th = 2.1, 1.3, 0.84, 0.19
    zb = FLOOR - 0.03
    stone.add_block(Vector((cx, cy, zb + 0.06)), (lx + 0.16, ly + 0.16, 0.12), kind="kit", bevel=0.03, seed=7100, mat=1)
    slabs = [
        ((cx, cy + 0.5 * (ly - th)), (lx, th)), ((cx, cy - 0.5 * (ly - th)), (lx, th)),
        ((cx + 0.5 * (lx - th), cy), (th, ly - 2 * th - 0.01)), ((cx - 0.5 * (lx - th), cy), (th, ly - 2 * th - 0.01)),
    ]
    for i, ((sx, sy), (wx, wy)) in enumerate(slabs):
        stone.add_block(Vector((sx, sy, zb + 0.1 + 0.5 * h)), (wx - 0.012, wy - 0.012, h * rng.uniform(0.98, 1.02)), rot=rot3("Z", rng.uniform(-0.012, 0.012)), kind="kit", bevel=0.042, seed=7110 + i, mat=3 if i < 2 else 0, grad=0.4)
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            ctx["timber"].add_block(Vector((cx + sx * (0.5 * lx - 0.1), cy + sy * (0.5 * ly - 0.1), zb + 0.1 + h + 0.004)), (0.2, 0.055, 0.03), rot=rot3("Z", sx * sy * 0.78), kind="chamfer", bevel=0.008, seed=7130, mat=6)
    # standpipe on the west end with a travertine relief block and lead spout
    px = cx - 0.5 * lx - 0.1
    stone.add_block(Vector((px, cy, zb + 0.72)), (0.4, 0.5, 1.44), kind="kit", bevel=0.045, seed=7140, mat=0, grad=0.6)
    stone.add_block(Vector((px, cy, zb + 1.5)), (0.5, 0.6, 0.14), kind="kit", bevel=0.04, seed=7141, mat=3, grad=0.9)
    stone.add_block(Vector((px + 0.2, cy, zb + 1.16)), (0.07, 0.3, 0.3), kind="kit", bevel=0.05, seed=7142, mat=3, grad=0.8)
    bm, lay = tg.new_detail_bm()
    tg.add_swept_tube_bm(bm, lay, [Vector((px + 0.2, cy, zb + 1.13)), Vector((px + 0.36, cy, zb + 1.14)), Vector((px + 0.42, cy, zb + 1.1))], 0.028, 0.022, segs=6, seed=7150)
    ctx["timber"].absorb_bm(bm, lay, mat=6)
    bm.free()
    # water surface (kit meniscus grid) and the falling jet
    bm, lay = tg.new_detail_bm()
    tg.add_meniscus_water_grid_bm(bm, lay, Vector((cx, cy, 0.0)), (lx - 2 * th + 0.02, ly - 2 * th + 0.02), zb + 0.1 + h - 0.1, nx_w=10, ny_w=6)
    tg.add_swept_tube_bm(bm, lay, [Vector((px + 0.42, cy, zb + 1.1)), Vector((px + 0.5, cy, zb + 1.02)), Vector((px + 0.55, cy, zb + 0.84))], 0.016, 0.022, segs=5, seed=7151)
    ctx["water"].absorb_bm(bm, lay, mat=0, smooth=True)
    bm.free()
    # moss where the overflow runs (kit moss cushions)
    bm, lay = tg.new_detail_bm()
    for i, (mx, my, mz, nrm) in enumerate(((cx - 0.3, cy + 0.5 * ly + 0.05, zb + 0.16, Vector((0, 0.4, 1))), (cx + 0.5 * lx + 0.16, cy + 0.45, zb + 0.14, Vector((0.2, 0.2, 1))), (px - 0.05, cy + 0.2, zb + 1.58, Vector((0, 0, 1))))):
        tg.add_moss_cushion_cluster_bm(bm, lay, rng, Vector((mx, my, mz)), nrm, radius=0.13, n_lobes=3, seed=7200 + i)
    ctx["foliage"].absorb_bm(bm, lay, mat=3, smooth=True)
    bm.free()


def add_amphora(props: PieceBuffer, base: Vector, lean: Vector, rng: random.Random, seed: int, scale: float = 1.0) -> None:
    prof = [(0.02, 0.0), (0.045, 0.05), (0.11, 0.2), (0.165, 0.42), (0.17, 0.58), (0.145, 0.72), (0.075, 0.82), (0.055, 0.95), (0.07, 1.0), (0.062, 1.03)]
    prof = [(r * scale, z * scale) for r, z in prof]
    bm, lay = tg.new_detail_bm()
    tg.add_lathe_bm(bm, lay, prof, Vector((0.0, 0.0, 0.0)), None, segs=12, wobble=0.003, seed=seed)
    for sgn in (-1.0, 1.0):
        pts = [Vector((sgn * 0.06 * scale, 0.0, 0.94 * scale)), Vector((sgn * 0.15 * scale, 0.0, 0.9 * scale)), Vector((sgn * 0.17 * scale, 0.0, 0.76 * scale)), Vector((sgn * 0.14 * scale, 0.0, 0.7 * scale))]
        tg.add_swept_tube_bm(bm, lay, pts, 0.02 * scale, 0.02 * scale, segs=5, seed=seed + 1)
    z_ax = Vector((lean.x, lean.y, 1.0)).normalized()
    ref = Vector((1.0, 0.0, 0.0)) if abs(z_ax.x) < 0.9 else Vector((0.0, 1.0, 0.0))
    x_ax = (ref - z_ax * ref.dot(z_ax)).normalized()
    y_ax = z_ax.cross(x_ax).normalized()
    spin = rot3("Z", rng.uniform(0.0, math.tau))
    m3 = Matrix(((x_ax.x, y_ax.x, z_ax.x), (x_ax.y, y_ax.y, z_ax.y), (x_ax.z, y_ax.z, z_ax.z))) @ spin
    props.absorb_bm(bm, lay, center=base, m3=m3, mat=0, smooth=True)
    bm.free()


def add_basket(props: PieceBuffer, base: Vector, rng: random.Random, seed: int, produce_mat: int = 2, r: float = 0.24) -> None:
    bm, lay = tg.new_detail_bm()
    tg.add_lathe_bm(bm, lay, [(r * 0.7, 0.0), (r * 0.86, 0.1), (r, 0.24), (r * 1.04, 0.27), (r * 0.9, 0.25), (r * 0.8, 0.2)], Vector((0.0, 0.0, 0.0)), None, segs=12, wobble=0.004, seed=seed, smooth_faces=False)
    props.absorb_bm(bm, lay, center=base, mat=1)
    bm.free()
    bm, lay = tg.new_detail_bm()
    for i in range(9):
        ang = i * 2.4
        rr = r * 0.55 * math.sqrt((i + 0.5) / 9.0)
        ico = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.07 * rng.uniform(0.85, 1.15))
        ph = tg.hash01(seed + 10 + i)
        off = Vector((math.cos(ang) * rr, math.sin(ang) * rr, 0.23 + 0.05 * rng.random()))
        for v in ico["verts"]:
            v.co += off
            v[lay] = tg.pack_meta(ph, 0, 0.5, 0.0)
    for f in bm.faces:
        f.smooth = True
    props.absorb_bm(bm, lay, center=base, mat=produce_mat, smooth=True)
    bm.free()


def build_south_and_east_strips(ctx: dict, rng: random.Random) -> None:
    stone, ground = ctx["stone"], ctx["ground"]
    y_s = MAIN_Y0 - S_FOOT_W  # -9.0 back edge of the south footway
    # garden / yard earth pads
    ground.add_block(Vector((0.5 * (-HALF_X + BUILD_X), 0.5 * (y_s - HALF_Y), 0.5 * FLOOR - 0.12)), (BUILD_X + HALF_X, HALF_Y + y_s, FLOOR + 0.2), kind="plain", mat=2)
    ground.add_block(Vector((0.5 * (SIDE_X1 + E_FOOT_W + HALF_X), 0.5 * (y_s - HALF_Y), 0.5 * FLOOR - 0.12)), (HALF_X - SIDE_X1 - E_FOOT_W, HALF_Y + y_s, FLOOR + 0.2), kind="plain", mat=2)
    ground.add_block(Vector((0.5 * (SIDE_X1 + E_FOOT_W + HALF_X), 0.5 * (BUILD_Y + HALF_Y), 0.5 * FLOOR - 0.12)), (HALF_X - SIDE_X1 - E_FOOT_W, HALF_Y - BUILD_Y, FLOOR + 0.2), kind="plain", mat=2)
    ground.add_block(Vector((0.5 * (-HALF_X - 2.5), 0.5 * (4.8 + HALF_Y), 0.5 * FLOOR - 0.12)), (HALF_X - 2.5, HALF_Y - 4.8, FLOOR + 0.2), kind="plain", mat=2)
    # SW: ashlar garden wall along the south footway, ruinous stepped west end
    build_ashlar_wall(stone, Vector((-HALF_X + 0.2, y_s - 0.23, 0.0)), Vector((-6.2, y_s - 0.23, 0.0)), 1.32, 0.44, rng, 8000)
    # SE: stub of ashlar wall and the compital altar
    build_ashlar_wall(stone, Vector((HALF_X - 0.4, -HALF_Y + 0.3, 0.0)), Vector((HALF_X - 0.4, y_s - 0.2, 0.0)), 1.0, 0.44, rng, 8600, coping=False)
    ax, ay = SIDE_X1 + E_FOOT_W + 1.9, y_s - 0.95
    stone.add_block(Vector((ax, ay, FLOOR + 0.08)), (1.0, 0.85, 0.2), kind="kit", bevel=0.04, seed=8700, mat=1)
    stone.add_block(Vector((ax, ay, FLOOR + 0.55)), (0.78, 0.64, 0.78), kind="kit", bevel=0.045, seed=8701, mat=2)
    stone.add_block(Vector((ax, ay, FLOOR + 1.0)), (0.96, 0.8, 0.14), kind="kit", bevel=0.04, seed=8702, mat=3)
    for sgn in (-1.0, 1.0):
        stone.add_block(Vector((ax + sgn * 0.36, ay, FLOOR + 1.12)), (0.2, 0.74, 0.14), kind="kit", bevel=0.06, seed=8703, mat=3)
    add_basket(ctx["props"], Vector((ax, ay, FLOOR + 1.07)), rng, 8710, produce_mat=3, r=0.17)
    # NE: plastered yard wall with a tiled coping and a timber gate, lit south return
    yard = PieceBuffer()
    xw = SIDE_X1 + E_FOOT_W  # 10.3
    hw = 2.35
    f_w = Frame(Vector((xw, HALF_Y, 0.0)), Vector((0, -1, 0)))  # faces west onto the side street
    build_facade_body(yard, f_w, HALF_Y - BUILD_Y, 0.0, FLOOR + hw, [], lambda _u, _z: 0)
    f_s = Frame(Vector((xw, BUILD_Y, 0.0)), Vector((1, 0, 0)))  # faces south onto the main street
    gate = [Op(1.5, 3.0, FLOOR, FLOOR + 2.0, "door", reveal=0.3, seed=880)]
    build_facade_body(yard, f_s, HALF_X - xw, 0.0, FLOOR + hw, gate, lambda _u, _z: 0)
    dress_openings(ctx, f_s, gate, {"arch": False, "sill": "timber", "shutters": [1], "door_mat": 1, "jamb_brick": False}, rng)
    f_e = Frame(Vector((xw + 0.4, BUILD_Y, 0.0)), Vector((0, 1, 0)))
    build_facade_body(yard, f_e, HALF_Y - BUILD_Y, 0.0, FLOOR + hw, [], lambda _u, _z: 0)
    f_n = Frame(Vector((HALF_X, BUILD_Y + 0.4, 0.0)), Vector((-1, 0, 0)))
    build_facade_body(yard, f_n, HALF_X - xw, 0.0, FLOOR + hw, [], lambda _u, _z: 0)
    obj = yard.to_object(PFX + "Walls_Yard", ctx["mats"]["yard"], ctx["col"])
    finish_body(obj)
    # tiled coping: one tegula course each side under a ridge of imbrices
    pc = math.radians(24.0)
    for (pa, pb, nrm_out) in ((Vector((xw + 0.2, HALF_Y, 0)), Vector((xw + 0.2, BUILD_Y + 0.1, 0)), Vector((-1, 0, 0))), (Vector((xw + 0.1, BUILD_Y + 0.2, 0)), Vector((HALF_X, BUILD_Y + 0.2, 0)), Vector((0, -1, 0)))):
        along = (pb - pa).normalized()
        span = (pb - pa).length
        zt = FLOOR + hw + 0.2
        for sgn in (1.0, -1.0):
            out = nrm_out * sgn
            eo = pa + out * 0.42 + Vector((0, 0, zt - 0.42 * math.tan(pc)))
            s_dir = along if along.cross(-out * math.cos(pc) + Vector((0, 0, 1)) * math.sin(pc)).z > 0 else -along
            if s_dir != along:
                eo = eo + along * span
            build_tile_slope(ctx["tiles"], None, eo, s_dir, -out * math.cos(pc) + Vector((0, 0, 1)) * math.sin(pc), span, 0.42 / math.cos(pc), rng, 97000 + int(sgn * 300) + int(span * 10), rafters=False)
        build_ridge(ctx["tiles"], pa + Vector((0, 0, zt + 0.03)), pb + Vector((0, 0, zt + 0.03)), rng, 98000 + int(span * 10))
    # goods on the street
    props = ctx["props"]
    for i, (px, py, lean) in enumerate(((-1.66, BUILD_Y - 0.2, (0.0, 0.2)), (-1.3, BUILD_Y - 0.26, (0.05, 0.24)), (-10.4, BUILD_Y - 0.22, (-0.04, 0.2)), (xw + 0.75, BUILD_Y - 0.22, (0.0, 0.22)), (xw + 1.15, BUILD_Y - 0.25, (0.06, 0.24)), (xw + 3.4, BUILD_Y - 0.22, (0.0, 0.2)), (xw + 3.8, BUILD_Y - 0.3, (-0.2, 0.1)), (BUILD_X + 0.24, -0.25, (-0.22, 0.02)))):
        add_amphora(props, Vector((px, py, FLOOR - 0.01)), Vector((lean[0], lean[1], 0.0)), rng, 8800 + i * 5, scale=rng.uniform(0.92, 1.1))
    for i, (px, py, pm) in enumerate(((-7.9, BUILD_Y - 0.42, 2), (-7.35, BUILD_Y - 0.5, 3), (-6.85, BUILD_Y - 0.4, 2), (3.3, BUILD_Y - 0.45, 3), (xw + 2.3, BUILD_Y - 0.4, 2))):
        add_basket(props, Vector((px, py, FLOOR - 0.01)), rng, 8900 + i * 30, produce_mat=pm)
    # stone bench beside the stair door of insula B
    stone.add_block(Vector((5.3, BUILD_Y - 0.25, FLOOR + 0.2)), (1.05, 0.4, 0.42), kind="kit", bevel=0.04, seed=8950, mat=0)


# ==============================================================================
# 13. TREE AND VINES
# ==============================================================================
def build_tree(ctx: dict, rng: random.Random, base: Vector) -> None:
    """
    Small plane tree: kit-tube trunk, a cloud of lumpy canopy lobes, and large leaf cards.
    Canopy normals are overwritten with blended sphere normals (the Tiny Glade foliage trick),
    so a few hundred flat cards shade as one soft sunlit mass.
    """
    fol = ctx["foliage"]
    bm, lay = tg.new_detail_bm()
    trunk = [base + Vector((0, 0, -0.1)), base + Vector((0.1, 0.03, 0.9)), base + Vector((-0.06, 0.12, 1.8)), base + Vector((0.14, 0.08, 2.7))]
    tg.add_swept_tube_bm(bm, lay, trunk, 0.21, 0.13, segs=7, seed=9000)
    crown = trunk[-1] + Vector((0.0, 0.0, 1.55))
    lobes = []
    for i in range(6):
        ang = i * math.tau / 6.0 + rng.uniform(-0.3, 0.3)
        tip = crown + Vector((math.cos(ang) * 1.75, math.sin(ang) * 1.6, rng.uniform(-0.55, 0.2)))
        mid = trunk[-1] + (tip - trunk[-1]) * 0.5 + Vector((0, 0, 0.25))
        tg.add_swept_tube_bm(bm, lay, [trunk[-1], mid, tip], 0.1, 0.035, segs=5, seed=9010 + i)
        lobes.append((tip, rng.uniform(0.95, 1.25)))
    for i in range(5):
        ang = i * math.tau / 5.0 + 0.5
        lobes.append((crown + Vector((math.cos(ang) * 0.95, math.sin(ang) * 0.9, rng.uniform(0.55, 0.95))), rng.uniform(0.9, 1.15)))
    lobes.append((crown + Vector((0.0, 0.0, 1.35)), 1.05))
    fol.absorb_bm(bm, lay, mat=1, smooth=True)
    bm.free()
    canopy = PieceBuffer()
    normals: list[tuple[float, float, float]] = []

    def soft_normal(p: Vector, lobe_c: Vector) -> tuple[float, float, float]:
        n = ((p - crown).normalized() * 0.55 + (p - lobe_c).normalized() * 0.45 + Vector((0.0, 0.0, 0.18))).normalized()
        return (n.x, n.y, n.z)

    for i, (c, r) in enumerate(lobes):
        bm, lay = tg.new_detail_bm()
        ico = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        ph = tg.hash01(9100 + i)
        for v in ico["verts"]:
            loc = v.co.copy()
            w = noise.noise_vector(loc * 1.6 + Vector((i * 3.1, 0.0, 0.0))) * 0.2
            hz = max(-0.5, loc.z)
            v.co = c + Vector(((loc.x + w.x) * r, (loc.y + w.y) * r, (hz + w.z) * r * 0.8))
            v[lay] = tg.pack_meta(ph, 0, 0.5 + 0.5 * loc.z, 0.0)
        start = len(canopy.verts)
        canopy.absorb_bm(bm, lay, mat=0, smooth=True)
        bm.free()
        normals.extend(soft_normal(Vector(p), c) for p in canopy.verts[start:])
    k = 0
    for c, r in lobes:
        for _ in range(int(62 * r)):
            d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0.2, 1))).normalized()
            if d.z < -0.4:
                continue
            p = c + Vector((d.x * r, d.y * r, d.z * r * 0.8)) * rng.uniform(0.96, 1.12)
            tilt = (d + Vector((rng.uniform(-0.9, 0.9), rng.uniform(-0.9, 0.9), rng.uniform(-0.5, 0.9)))).normalized()
            t1 = tilt.cross(Vector((0, 0, 1)))
            t1 = Vector((1, 0, 0)) if t1.length < 1e-3 else t1.normalized()
            spin = rng.uniform(0.0, math.tau)
            t1 = (t1 * math.cos(spin) + tilt.cross(t1) * math.sin(spin)).normalized()
            t2 = tilt.cross(t1).normalized()
            sz = rng.uniform(0.26, 0.44)
            pts = [p - t1 * sz * 0.5, p + t2 * sz * 0.3, p + t1 * sz * 0.6, p - t2 * sz * 0.3]
            start = len(canopy.verts)
            canopy.add_quad(pts[0], pts[1], pts[2], pts[3], tilt, 0, ph=tg.hash01(9300 + k))
            normals.extend(soft_normal(Vector(q), c) for q in canopy.verts[start:])
            k += 1
    obj = canopy.to_object(PFX + "TreeCanopy", ctx["mats"]["foliage"], ctx["col"])
    obj.data.normals_split_custom_set_from_vertices(normals)
    ctx["stats"]["leaf_cards"] = k


def build_vines(ctx: dict, rng: random.Random) -> None:
    """Kit forking ivy on the garden wall and climbing insula B's west pier."""
    fol = ctx["foliage"]
    bm, lay = tg.new_detail_bm()
    leaves: list = []
    y_s = MAIN_Y0 - S_FOOT_W
    # garden wall north face (faces +Y): u runs -X
    tg.grow_forking_planar_ivy(
        bm, lay, leaves, rng, (0.0, 0.05), Vector((-13.0, y_s + 0.006, FLOOR)), Vector((-1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)),
        (-1.6, 1.6), (0.0, 1.4), [], math.pi * 0.5, 30, r0=0.018, seed=9500,
    )
    tg.grow_forking_planar_ivy(
        bm, lay, leaves, rng, (0.0, 0.05), Vector((-10.3, y_s + 0.006, FLOOR)), Vector((-1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)),
        (-2.0, 2.0), (0.0, 1.4), [], math.pi * 0.5, 28, r0=0.016, seed=9600,
    )
    # insula B south facade, west pier: origin at facade u=0 (x=-14), climbs to ~7 m
    keep = [(0.68, 3.3, 0.0, 3.25), (1.5, 2.5, 3.5, 4.4), (0.7, 1.8, 5.5, 7.2)]
    tg.grow_forking_planar_ivy(
        bm, lay, leaves, rng, (0.32, 0.05), Vector((-14.0, BUILD_Y - 0.006, FLOOR)), Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0)),
        (0.02, 2.4), (0.0, 7.6), keep, math.pi * 0.5, 84, r0=0.024, seed=9700,
    )
    fol.absorb_bm(bm, lay, mat=1, smooth=True)
    bm.free()
    bm, lay = tg.new_detail_bm()
    for i, rec in enumerate(leaves):
        pos, l_dir, l_nrm, l_size, tip_t, _kind = rec
        tg.add_cordate_leaf_3d_bm(bm, lay, pos, l_dir, l_nrm, l_size * 1.5, tip_t, seed=9800 + i)
    fol.absorb_bm(bm, lay, mat=2, smooth=True)
    bm.free()
    ctx["stats"]["ivy_leaves"] = len(leaves)


# ==============================================================================
# 14. GROUND BASE, WARP, LIGHTING, CAMERAS
# ==============================================================================
def build_ground_base(ctx: dict) -> None:
    g = ctx["ground"]
    g.add_block(Vector((0.0, 0.0, -0.14)), (2 * HALF_X + 0.9, 2 * HALF_Y + 0.9, 0.2), kind="plain", mat=0)
    # distant ground so the tilt-shift blur has something warm to dissolve into
    segs = 40
    ring = [Vector((math.cos(math.tau * i / segs) * 260.0, math.sin(math.tau * i / segs) * 260.0, -0.2)) for i in range(segs)]
    base = len(g.verts)
    g.verts.extend([(p.x, p.y, p.z) for p in ring])
    g.meta.extend([(0.3, 0.5, 0.0)] * segs)
    g.faces.append(tuple(base + i for i in range(segs)))
    g.fmat.append(3)
    g.fsmooth.append(False)


def build_backdrop(ctx: dict, rng: random.Random) -> None:
    """
    Out-of-focus city massing beyond the diorama edge so the tilt-shift blur and the street
    vista dissolve into roofs and walls instead of an empty plane. Not part of the style sample.
    """
    buf = PieceBuffer()
    cam_az = math.radians(DIORAMA_AZIMUTH_DEG)
    cam_dir = Vector((math.sin(cam_az), math.cos(cam_az), 0.0))
    sun_dir = Vector((sun_vector().x, sun_vector().y, 0.0)).normalized()
    cam_loc = Vector(CAMERAS["Diorama"][0])
    cam_fwd = (Vector(CAMERAS["Diorama"][1]) - cam_loc).normalized()
    cam_right = cam_fwd.cross(Vector((0.0, 0.0, 1.0))).normalized()
    cam_up = cam_right.cross(cam_fwd).normalized()
    cells = []
    gx = -78.0
    while gx <= 78.0:
        gy = -70.0
        while gy <= 70.0:
            cells.append((gx + rng.uniform(-2.0, 2.0), gy + rng.uniform(-2.0, 2.0)))
            gy += 13.0
        gx += 13.5
    cells.append((74.0, MAIN_YC + 0.5))
    cells.append((SIDE_XC - 0.5, 72.0))
    pitch = math.tan(math.radians(ROOF_PITCH_DEG))
    for i, (cx, cy) in enumerate(cells):
        w, d = rng.uniform(8.0, 11.5), rng.uniform(8.0, 11.0)
        closes_vista = i >= len(cells) - 2
        if not closes_vista:
            if abs(cx) < HALF_X + 6.5 + 0.5 * w and abs(cy) < HALF_Y + 6.5 + 0.5 * d:
                continue
            if abs(cy - MAIN_YC) < 2.6 + 0.5 * d or abs(cx - SIDE_XC) < 2.6 + 0.5 * w:
                continue
            flat = Vector((cx, cy, 0.0)).normalized()
            v = Vector((cx, cy, 6.0)) - cam_loc
            depth = v.dot(cam_fwd)
            in_frame = abs(v.dot(cam_right) / depth) < 0.2 * 1.45 and abs(v.dot(cam_up) / depth) < 0.15 * 1.6
            if in_frame and flat.dot(cam_dir) > -0.05:
                continue  # would stand between the diorama camera and the model
            shades = False
            for step in range(12):
                sx, sy = cx - sun_dir.x * step * 3.0, cy - sun_dir.y * step * 3.0
                if abs(sx) < HALF_X + 15.0 and abs(sy) < HALF_Y + 15.0:
                    shades = True
            if shades:
                continue  # its long shadow would fall across the study
        h = rng.uniform(7.5, 16.5)
        mat = rng.randrange(3)
        ph = tg.hash01(60000 + i)
        x0, x1, y0, y1 = cx - 0.5 * w, cx + 0.5 * w, cy - 0.5 * d, cy + 0.5 * d
        rise = 0.5 * d * pitch
        corners = [Vector((x0, y0, 0)), Vector((x1, y0, 0)), Vector((x1, y1, 0)), Vector((x0, y1, 0))]
        for a_i in range(4):
            pa, pb = corners[a_i], corners[(a_i + 1) % 4]
            out = Vector((pb.y - pa.y, pa.x - pb.x, 0.0))
            top = Vector((0, 0, h))
            buf.add_quad(pa, pb, pb + top, pa + top, out, mat, ph=ph)
        ym = 0.5 * (y0 + y1)
        e = 0.5
        ra, rb = Vector((x0 - e, ym, h + rise)), Vector((x1 + e, ym, h + rise))
        buf.add_quad(Vector((x0 - e, y0 - e, h - e * pitch)), Vector((x1 + e, y0 - e, h - e * pitch)), rb, ra, Vector((0, -0.4, 1)), 3, ph=ph)
        buf.add_quad(Vector((x1 + e, y1 + e, h - e * pitch)), Vector((x0 - e, y1 + e, h - e * pitch)), ra, rb, Vector((0, 0.4, 1)), 3, ph=ph)
        for xx, sgn in ((x0, -1.0), (x1, 1.0)):
            buf.add_quad(Vector((xx, y0, h)), Vector((xx, y1, h)), Vector((xx, ym, h + rise)), Vector((xx, ym, h + rise)) + Vector((0, 0.01, 0)), Vector((sgn, 0, 0)), mat, ph=ph)
        # window dots so blurred walls still read as inhabited (backdrop only, never a style target)
        for a_i in range(4):
            pa, pb = corners[a_i], corners[(a_i + 1) % 4]
            out = Vector((pb.y - pa.y, pa.x - pb.x, 0.0)).normalized()
            along = (pb - pa).normalized()
            ln = (pb - pa).length
            n_w = max(2, int(ln / 2.3))
            zz = 4.6
            while zz < h - 1.6:
                for q in range(n_w):
                    c = pa + along * ((q + 0.5) * ln / n_w) + out * 0.03 + Vector((0, 0, zz))
                    buf.add_quad(c - along * 0.45, c + along * 0.45, c + along * 0.45 + Vector((0, 0, 1.3)), c - along * 0.45 + Vector((0, 0, 1.3)), out, 4, ph=ph)
                zz += 3.2
    hazy = [mat_flat("Backdrop_WallA", "#cdb7ad", 0.95), mat_flat("Backdrop_WallB", "#c8aba8", 0.95), mat_flat("Backdrop_WallC", "#d4c8c1", 0.95), mat_flat("Backdrop_Roof", "#b98674", 0.95), mat_flat("Backdrop_Window", "#6f5a66", 0.95)]
    buf.to_object(PFX + "BackdropMassing_Ground", hazy, ctx["col"])


def add_tuft(fol: PieceBuffer, pos: Vector, rng: random.Random, seed: int, blades: int = 6, height: float = 0.26) -> None:
    """Small grass/weed tuft of tapered blade cards for wall feet, kerb backs and tree bases."""
    ph = tg.hash01(seed)
    for i in range(blades):
        ang = rng.uniform(0.0, math.tau)
        lean = rng.uniform(0.15, 0.6)
        hgt = height * rng.uniform(0.6, 1.25)
        d = Vector((math.cos(ang), math.sin(ang), 0.0))
        side = Vector((-d.y, d.x, 0.0)) * rng.uniform(0.02, 0.035)
        base = pos + d * rng.uniform(0.0, 0.06)
        mid = base + d * (lean * hgt * 0.45) + Vector((0, 0, hgt * 0.55))
        tip = base + d * (lean * hgt) + Vector((0, 0, hgt))
        nrm = d.cross(Vector((0, 0, 1))).cross(d + Vector((0, 0, 1)))
        fol.add_quad(base - side, base + side, mid + side * 0.7, mid - side * 0.7, nrm, 4, grads=(0.0, 0.0, 0.6, 0.6), ph=ph)
        fol.add_quad(mid - side * 0.7, mid + side * 0.7, tip + side * 0.08, tip - side * 0.08, nrm, 4, grads=(0.6, 0.6, 1.0, 1.0), ph=ph)


def build_ground_cover(ctx: dict, rng: random.Random) -> None:
    """Weeds only where feet do not go: wall feet, kerb backs, tree base, fountain foot."""
    fol, stone = ctx["foliage"], ctx["stone"]
    y_s = MAIN_Y0 - S_FOOT_W
    spots = []
    for _ in range(46):  # both faces of the garden wall
        spots.append((rng.uniform(-HALF_X + 0.3, -6.0), y_s - 0.23 + rng.choice((-1.0, 1.0)) * rng.uniform(0.26, 0.4)))
    for _ in range(26):  # garden strip scatter, denser near the tree
        spots.append((-11.4 + rng.gauss(0.0, 1.6), -10.95 + rng.gauss(0.0, 0.5)))
    for _ in range(34):  # open part of the south strip, hugging the footway back and the edge
        spots.append((rng.uniform(-6.0, 2.6), rng.choice((y_s - 0.15, -HALF_Y + 0.25, y_s - 0.3)) + rng.uniform(-0.12, 0.12)))
    for _ in range(14):  # fountain foot
        ang = rng.uniform(0.0, math.tau)
        spots.append((4.25 + math.cos(ang) * 1.35, -9.42 - abs(math.sin(ang)) * 0.95))
    xw = SIDE_X1 + E_FOOT_W
    for _ in range(30):  # yard wall foot and the SE altar plot
        if rng.random() < 0.5:
            spots.append((rng.uniform(xw + 0.05, HALF_X - 0.2), BUILD_Y - rng.uniform(0.02, 0.1)))
        else:
            spots.append((rng.uniform(xw + 0.2, HALF_X - 0.8), rng.uniform(-HALF_Y + 0.3, y_s - 0.3)))
    for _ in range(22):  # kerb backs on the south footway
        spots.append((rng.uniform(-HALF_X + 0.3, SIDE_X0 - 0.5), y_s + rng.uniform(0.02, 0.1)))
    for i, (px, py) in enumerate(spots):
        if abs(px) > HALF_X - 0.15 or abs(py) > HALF_Y - 0.15 or in_carriageway(px, py, 0.4):
            continue
        add_tuft(fol, Vector((px, py, FLOOR - 0.02)), rng, 9900 + i, blades=rng.randrange(4, 8), height=rng.uniform(0.16, 0.34))
    # fallen blocks at the ruinous wall ends
    for i, (px, py, yaw) in enumerate(((-5.7, y_s - 0.55, 0.5), (-5.2, y_s - 0.15, 1.2), (-4.6, y_s - 0.6, 0.3), (-6.1, y_s - 0.95, 2.0), (-3.9, y_s - 0.3, 0.9))):
        stone.add_block(Vector((px, py, FLOOR + 0.11)), (rng.uniform(0.4, 0.62), rng.uniform(0.3, 0.42), 0.27), rot=rot3("Z", yaw) @ rot3("X", rng.uniform(-0.12, 0.12)), kind="kit", bevel=ASHLAR_BEVEL, seed=9960 + i, mat=tg.pick_rock_subtype(rng), grad=0.1)


def warp_objects(objs: list) -> None:
    """World-space low-frequency lean/bow so no wall, eave or kerb line is razor-straight."""
    off = Vector((13.7, 4.1, 9.3))
    for obj in objs:
        if obj.type != "MESH" or obj.name.endswith("Ground"):
            continue
        me = obj.data
        n = len(me.vertices)
        co = [0.0] * (n * 3)
        me.vertices.foreach_get("co", co)
        for i in range(n):
            x, y, z = co[3 * i], co[3 * i + 1], co[3 * i + 2]
            amp = WARP_BASE + WARP_PER_M * max(0.0, z)
            nv = noise.noise_vector(Vector((x / WARP_LAMBDA, y / WARP_LAMBDA, z / (WARP_LAMBDA * 1.5))) + off)
            co[3 * i] = x + nv.x * amp
            co[3 * i + 1] = y + nv.y * amp
            co[3 * i + 2] = z + nv.z * amp * 0.4
        me.vertices.foreach_set("co", co)
        me.update()


def sun_vector() -> Vector:
    az, el = math.radians(SUN_AZIMUTH_DEG), math.radians(SUN_ELEVATION_DEG)
    return Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))


def build_lighting(col) -> None:
    scene = bpy.context.scene
    sun_data = bpy.data.lights.new(PFX + "Sun", "SUN")
    sun_data.energy = SUN_STRENGTH
    sun_data.color = SUN_COLOR
    sun_data.angle = math.radians(SUN_ANGLE_DEG)
    sun = bpy.data.objects.new(PFX + "Sun", sun_data)
    sun.location = sun_vector() * 40.0
    sun.rotation_euler = sun_vector().to_track_quat("Z", "Y").to_euler()
    col.objects.link(sun)
    world = bpy.data.worlds.new(PFX + "World")
    world.use_nodes = True
    nt = world.node_tree
    bg = next((n for n in nt.nodes if n.type == "BACKGROUND"), None)
    if bg is None:
        bg = nt.nodes.new("ShaderNodeBackground")
        out = next((n for n in nt.nodes if n.type == "OUTPUT_WORLD"), None)
        if out is None:
            out = nt.nodes.new("ShaderNodeOutputWorld")
        nt.links.new(bg.outputs[0], out.inputs["Surface"])
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(_map(nt, sep.outputs[2], -0.25, 0.75, 0.0, 1.0), ramp.inputs[0])
    els = ramp.color_ramp.elements
    els[0].position = 0.0
    els[0].color = tg.hex_rgba(SKY_GROUND)
    els[1].position = 1.0
    els[1].color = tg.hex_rgba(SKY_ZENITH)
    mid = els.new(0.25)
    mid.color = tg.hex_rgba(SKY_HORIZON)
    low = els.new(0.19)
    low.color = tg.hex_rgba(SKY_GROUND)
    lp = nt.nodes.new("ShaderNodeLightPath")
    # soft cumulus band, camera rays only, so the calibrated hemisphere fill is untouched
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 1.0, 4.4)
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    cl = _noise(nt, mp.outputs[0], 2.3, 3.0)
    band = _math(nt, "MULTIPLY", _map(nt, sep.outputs[2], 0.03, 0.13, 0.0, 1.0, True), _map(nt, sep.outputs[2], 0.36, 0.62, 1.0, 0.0, True))
    mask = _math(nt, "MULTIPLY", _math(nt, "MULTIPLY", _map(nt, cl, 0.53, 0.6, 0.0, 0.94, True), band), lp.outputs["Is Camera Ray"])
    cloud_col = _mix(nt, _map(nt, cl, 0.56, 0.72, 0.0, 1.0, True), _rgb(nt, "#cdb9d8"), _rgb(nt, PAL["cloud"]))
    nt.links.new(_mix(nt, mask, ramp.outputs[0], cloud_col), bg.inputs["Color"])
    nt.links.new(_map(nt, lp.outputs["Is Camera Ray"], 0.0, 1.0, SKY_STRENGTH, SKY_VIEW_STRENGTH), bg.inputs["Strength"])
    scene.world = world


def look_at(obj, target: Vector) -> None:
    obj.rotation_euler = (target - obj.location).to_track_quat("-Z", "Y").to_euler()


def orbit(target: tuple, azimuth_deg: float, elevation_deg: float, distance: float) -> tuple:
    """Camera position on a compass bearing (clockwise from north) around `target`."""
    az, el = math.radians(azimuth_deg), math.radians(elevation_deg)
    return (
        target[0] + distance * math.cos(el) * math.sin(az),
        target[1] + distance * math.cos(el) * math.cos(az),
        target[2] + distance * math.sin(el),
    )


DIORAMA_AZIMUTH_DEG = 150.0

CAMERAS = {
    # name: (location, target, lens mm, f-stop, focus point, (res_x, res_y))
    "Diorama": (orbit((0.3, -1.2, 6.4), DIORAMA_AZIMUTH_DEG, 30.0, 125.0), (0.3, -1.2, 6.4), 90.0, 0.03, (3.0, -4.6, 4.0), (1280, 960)),
    "Street": ((-7.4, -7.55, 1.62), (3.2, -4.5, 3.3), 24.0, 0.45, (-0.5, -4.8, 2.0), (1280, 720)),
    "Detail": ((10.4, -9.9, 1.75), (5.2, -4.0, 2.7), 32.0, 0.9, (5.8, -4.4, 2.2), (1280, 720)),
}


def build_cameras(col) -> dict:
    cams = {}
    for name, (loc, tgt, lens, fstop, focus, res) in CAMERAS.items():
        data = bpy.data.cameras.new(PFX + "Cam_" + name)
        data.lens = lens
        data.sensor_width = 36.0
        data.clip_start = 0.1
        data.clip_end = 900.0
        data.dof.use_dof = True
        data.dof.focus_distance = (Vector(focus) - Vector(loc)).length
        data.dof.aperture_fstop = fstop
        obj = bpy.data.objects.new(PFX + "Cam_" + name, data)
        obj["tg_res"] = list(res)
        obj.location = Vector(loc)
        look_at(obj, Vector(tgt))
        col.objects.link(obj)
        cams[name] = obj
    bpy.context.scene.camera = cams["Diorama"]
    return cams


def setup_render() -> None:
    scene = bpy.context.scene
    if "cycles" in bpy.context.preferences.addons:
        scene.render.engine = "CYCLES"
        scene.cycles.samples = 160
        scene.cycles.use_denoising = True
        scene.cycles.use_adaptive_sampling = True
        scene.cycles.max_bounces = 6
        scene.cycles.diffuse_bounces = 3
        prefs = bpy.context.preferences.addons["cycles"].preferences
        if prefs.compute_device_type != "NONE":
            scene.cycles.device = "GPU"
    scene.render.resolution_x = CAMERAS["Diorama"][5][0]
    scene.render.resolution_y = CAMERAS["Diorama"][5][1]
    scene.render.resolution_percentage = 100
    # Plain sRGB display transform: every hex in the style sheet is sRGB(scene-linear), no tone curve.
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0


# ==============================================================================
# 15. ORCHESTRATION
# ==============================================================================
def purge_previous() -> None:
    col = bpy.data.collections.get(COLLECTION_NAME)
    if col is not None:
        for obj in list(col.all_objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.collections.remove(col)
    for store in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.worlds):
        for block in list(store):
            if block.name.startswith(PFX):
                store.remove(block)


def hide_defaults() -> None:
    for name in ("Cube", "Light"):
        obj = bpy.data.objects.get(name)
        if obj is not None:
            obj.hide_viewport = True
            obj.hide_render = True


def count_triangles(col) -> int:
    deps = bpy.context.evaluated_depsgraph_get()
    total = 0
    for obj in col.all_objects:
        if obj.type != "MESH":
            continue
        ev = obj.evaluated_get(deps)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        total += len(me.loop_triangles)
        ev.to_mesh_clear()
    return total


def render_view(cam_name: str, path: str, quality: int = 90) -> str:
    scene = bpy.context.scene
    cam = bpy.data.objects.get(PFX + "Cam_" + cam_name)
    if cam is None:
        return ""
    scene.camera = cam
    scene.render.resolution_x = int(cam["tg_res"][0])
    scene.render.resolution_y = int(cam["tg_res"][1])
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = quality
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return path


PROBES = {
    # name: (camera, world point) - sampled from the saved render to fill the palette table
    "ochre_limewash_lit": ("Diorama", (-0.55, BUILD_Y - 0.02, 12.2)),
    "ochre_limewash_shade": ("Diorama", (BUILD_X + 0.02, -1.65, 12.2)),
    "rose_limewash_lit": ("Diorama", (-11.7, BUILD_Y - 0.02, 8.7)),
    "cream_limewash_shade": ("Diorama", (BUILD_X + 0.02, 7.6, 15.2)),
    "brick_relief_lit": ("Diorama", (5.35, BUILD_Y - 0.05, 2.4)),
    "brick_relief_shade": ("Diorama", (BUILD_X + 0.05, 0.05, 2.2)),
    "brick_shader_shade": ("Diorama", (BUILD_X + 0.02, 7.6, 9.0)),
    "roof_tile_lit": ("Diorama", (0.0, -2.5, 16.0)),
    "roof_tile_grazing": ("Diorama", (4.0, 9.0, 18.4)),
    "basalt_lit": ("Diorama", (-2.0, -6.5, 0.1)),
    "basalt_shade": ("Diorama", (8.2, 3.0, 0.1)),
    "kerb_stone_lit": ("Diorama", (-2.0, MAIN_Y1 + 0.16, FLOOR + 0.02)),
    "kerb_stone_shade": ("Diorama", (SIDE_X1 + 0.16, 3.0, FLOOR + 0.02)),
    "garden_earth_lit": ("Diorama", (-2.5, -10.8, FLOOR)),
    "yard_plaster_lit": ("Diorama", (14.2, BUILD_Y - 0.02, 1.6)),
    "yard_plaster_shade": ("Diorama", (SIDE_X1 + E_FOOT_W - 0.02, 4.0, 1.6)),
    "foliage_lit": ("Diorama", (-12.2, -11.9, 5.7)),
    "foliage_shade": ("Diorama", (-9.9, -10.4, 4.1)),
    "backdrop_ground_lit": ("Diorama", (-22.0, -16.0, -0.2)),
    "backdrop_ground_shade": ("Diorama", (17.5, 0.0, -0.2)),
    "brick_relief_lit_street": ("Street", (-1.45, BUILD_Y - 0.04, 1.6)),
    "brick_relief_selfshade_street": ("Street", (-1.45, BUILD_Y - 0.04, 3.15)),
    "basalt_lit_street": ("Street", (-1.0, -6.9, 0.1)),
    "flagstone_lit_street": ("Street", (-2.6, -4.72, FLOOR + 0.03)),
    "kerb_stone_lit_street": ("Street", (-2.6, MAIN_Y1 + 0.16, FLOOR + 0.03)),
    "sky_zenith_view": ("Street", (30.0, -30.0, 60.0)),
    "timber_oak_lit": ("Detail", (3.5, BUILD_Y - 0.05, FLOOR + 3.15)),
    "timber_oak_shade": ("Detail", (BUILD_X + 0.05, 1.5, FLOOR + 3.15)),
    "brick_relief_shade_detail": ("Detail", (BUILD_X + 0.04, 0.0, 2.0)),
    "brick_relief_lit_detail": ("Detail", (5.3, BUILD_Y - 0.04, 2.6)),
    "quoin_travertine_lit": ("Detail", (5.75, BUILD_Y - 0.06, 3.3)),
}


PROBE_PIXELS: dict = {}


def probe_render(image_path: str, cam_name: str, radius: int = 3) -> dict:
    """Projects PROBES through `cam_name` and averages display-space pixels of a saved render."""
    from bpy_extras.object_utils import world_to_camera_view

    scene = bpy.context.scene
    cam = bpy.data.objects.get(PFX + "Cam_" + cam_name)
    out: dict = {}
    if cam is None or not os.path.isfile(image_path):
        return out
    img = bpy.data.images.load(image_path, check_existing=False)
    w, h = img.size[0], img.size[1]
    px = list(img.pixels)
    scene.camera = cam
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    bpy.context.view_layer.update()
    for name, (cname, pt) in PROBES.items():
        if cname != cam_name:
            continue
        ndc = world_to_camera_view(scene, cam, Vector(pt))
        cx, cy = int(ndc.x * w), int(ndc.y * h)
        PROBE_PIXELS[name] = (cx, h - 1 - cy)
        if not (radius <= cx < w - radius and radius <= cy < h - radius):
            continue
        acc = [0.0, 0.0, 0.0]
        cnt = 0
        for yy in range(cy - radius, cy + radius + 1):
            for xx in range(cx - radius, cx + radius + 1):
                i = (yy * w + xx) * 4
                acc[0] += px[i]
                acc[1] += px[i + 1]
                acc[2] += px[i + 2]
                cnt += 1
        rgb = [min(1.0, max(0.0, c / cnt)) for c in acc]
        out[name] = "#%02x%02x%02x" % (int(round(rgb[0] * 255)), int(round(rgb[1] * 255)), int(round(rgb[2] * 255)))
    bpy.data.images.remove(img)
    return out


def build_all(save: bool = False, render: bool = False) -> dict:
    t0 = time.time()
    purge_previous()
    hide_defaults()
    col = bpy.data.collections.new(COLLECTION_NAME)
    bpy.context.scene.collection.children.link(col)
    mats = build_materials()
    ctx = {
        "col": col, "mats": mats, "stats": {"bricks": 0}, "heights": {},
        "stone": PieceBuffer(), "brick": PieceBuffer(), "timber": PieceBuffer(), "tiles": PieceBuffer(),
        "paving": PieceBuffer(), "props": PieceBuffer(), "foliage": PieceBuffer(), "water": PieceBuffer(), "ground": PieceBuffer(),
    }
    build_ground_base(ctx)
    build_street(ctx, random.Random(SEED + 1))
    build_insula_a(ctx, random.Random(SEED + 2))
    build_insula_b(ctx, random.Random(SEED + 3))
    build_insula_c(ctx, random.Random(SEED + 4))
    build_south_and_east_strips(ctx, random.Random(SEED + 5))
    build_fountain(ctx, random.Random(SEED + 6))
    build_tree(ctx, random.Random(SEED + 7), Vector((-11.4, -10.95, FLOOR)))
    build_backdrop(ctx, random.Random(SEED + 9))
    build_ground_cover(ctx, random.Random(SEED + 10))
    build_vines(ctx, random.Random(SEED + 8))
    names = {
        "stone": ("Stone", "stone"), "brick": ("BrickRelief", "brick"), "timber": ("Timber", "timber"), "tiles": ("RoofTiles", "tile"),
        "paving": ("BasaltPaving", "paving"), "props": ("Props", "props"), "foliage": ("Foliage", "foliage"), "water": ("Water", "water"), "ground": ("Ground", "ground"),
    }
    for key, (label, mkey) in names.items():
        ctx[key].to_object(PFX + label, mats[mkey], col)
        ctx["stats"][key + "_pieces"] = ctx[key].pieces
    warp_objects(list(col.all_objects))
    build_lighting(col)
    build_cameras(col)
    setup_render()
    bpy.context.view_layer.update()
    ctx["stats"]["triangles"] = count_triangles(col)
    ctx["stats"]["seconds"] = round(time.time() - t0, 2)
    ctx["stats"]["heights"] = ctx["heights"]
    if render:
        render_view("Diorama", os.path.join(REF_DIR, "insula_style_study_diorama.jpg"))
        render_view("Street", os.path.join(REF_DIR, "insula_style_study_street.jpg"))
        render_view("Detail", os.path.join(REF_DIR, "insula_style_study_detail.jpg"))
        bpy.context.scene.camera = bpy.data.objects.get(PFX + "Cam_Diorama")
    if save:
        bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    return ctx["stats"]


if __name__ == "__main__":
    _argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    print(build_all(save="--save" in _argv, render="--render" in _argv))
