# Mused Cities Blender Procedural Proportions & Tiny Glade BMesh Kit Guide

This directory documents the procedural Blender 4.x / 5.0 asset pipeline from Mused City (`/Users/lrh/Projects/mused/city/art/blender/`) and defines the exact dimensional, material, rig, and `BVHTree` collision rules for restyling Mused urban blocks, landmarks, props, and residents into **Tiny Glade** painterly 3D dioramas.

> **Python Policy (`RULE[user_global]`):** Every `.py` file in this directory strictly avoids `try` / `except` blocks so any Blender API or geometry failure surfaces immediately with a full traceback. Run Python utilities exclusively via `uv` or headless Blender (`Blender -b --factory-startup --python ...`).

---

## 1. Runtime Assets Already Imported into `public/worlds/cities/`

All runtime GLBs, baked bone textures, plans, and tours used by `src/worlds/cities/engine/` live in `public/worlds/cities/`:

| Asset Group | Path | Count / Size | Description |
| --- | --- | --- | --- |
| **Featured City Plans** | `public/worlds/cities/plans/*.json` | 15 JSONs + 10 `.notes.md` (`12 MB`) | Full dated historical timelines, streets, districts, landmarks, walls, water, and scholarly citations for all 11 featured cities (`rome`, `athens`, `alexandria`, `babylon`, `jerusalem`, `constantinople`, `changan`, `tenochtitlan`, `london`, `paris`, `new-york`). |
| **Guided Resident Tours** | `public/worlds/cities/tours/*.json` | 11 JSONs (`132 KB`) | 7-stop first-person historical resident tours (`Aurelia Severa`, `Philinos`, `Isidora`, `Iddin-Nabu`, `Shelamzion`, `Euphemia`, `Wang Sanniang`, `Tiacapan`, `Samuel Turner`, `Geneviève Royer`, `Sal Russo`). |
| **Instanced Street/Harbor Props** | `public/worlds/cities/props/*.glb` + `index.json` | 110 GLBs (`9.5 MB`) | Period boats (`corbita`, `quffa`, `dugout`, `wherry`, `barge`, `steamer`, `tug`), carts, coaches, 1910s–30s cars/buses, oil/gas/electric streetlamps, market stalls, amphorae, wells, and livestock. |
| **Skeletal Crowd Characters** | `public/worlds/cities/characters/*.glb` + `index.json` + `atlas.png` | 136 GLBs (`20 MB`) | Cultural/era crowd rigs across 23-bone shared armatures with 5 baked 24fps animation cycles (`Walk`, `Idle`, `Sit`, `Cheer`, `Talk`) and 4-quadrant palette atlas (`atlas.png`). |
| **Prop UV Swatch Library** | `public/worlds/cities/supply/library-3c700fc8d983.png` | 1 PNG (`792 KB`) | Shared warm-matte diffuse swatch atlas sampled by Synty-compatible prop meshes. |

---

## 2. Mused Character Rig & Body Proportions (`charfactory.py` -> Tiny Glade R15)

### Coordinate & Unit Conventions
- **Units:** `1 Blender unit = 1.0 meter`, `+Z` up, character faces `-Y`, character left side is `+X` (exported by Blender's glTF 2.0 exporter to Three.js `+Y` up, `+Z` forward).
- **23-Bone Shared Armature (`BONES`):**
  - Spine chain: `Root` -> `Hips` -> `Spine_01` -> `Spine_02` -> `Spine_03` -> `Neck` -> `Head`
  - Left/Right Arms: `Clavicle_{L,R}` -> `Shoulder_{L,R}` -> `Elbow_{L,R}` -> `Hand_{L,R}` (rest pose `14°` outward from `-Z` so walking/standing crowds deform shoulders cleanly)
  - Left/Right Legs: `UpperLeg_{L,R}` -> `LowerLeg_{L,R}` -> `Ankle_{L,R}` -> `Ball_{L,R}`

### Canonical Joint Heights & Girths (`Body` in `charfactory.py`)

| Joint / Dimension | Adult Male (`H = 1.75m`) | Adult Female (`H = 1.66m`, `k = 0.949`) | Child (`H = 1.12m`) | Tiny Glade R15 Equivalent (`romanCharacterRig.ts`) |
| --- | --- | --- | --- | --- |
| **Crown Height (`Z`)** | `1.780 m` | `1.688 m` | `1.120 m` | `1.68 m – 1.78 m` (child `puella`: `1.22 m`) |
| **Chin (`Z`)** | `1.505 m` | `1.428 m` | `0.880 m` | Beveled cylinder head base (`r = 0.145 m`) |
| **Shoulder (`Z` / `±X`)** | `1.420 m` / `±0.205 m` | `1.347 m` / `±0.180 m` | `0.810 m` / `±0.120 m` | Chamfered upper torso + shoulder pivots |
| **Chest (`Z`)** | `1.240 m` | `1.176 m` | `0.720 m` | Torso width `0.33 m – 0.37 m`, depth `0.21 m – 0.22 m` |
| **Waist (`Z`)** | `1.020 m` | `0.968 m` | `0.600 m` | Tunic belt / apron sash seam |
| **Hip (`Z` / `±X`)** | `0.890 m` / `±0.092 m` | `0.844 m` / `±0.100 m` | `0.520 m` / `±0.064 m` | Hip width `0.34 m – 0.37 m` |
| **Knee (`Z`)** | `0.470 m` | `0.446 m` | `0.280 m` | Articulated lower-leg hem clearance |
| **Ankle (`Z`)** | `0.075 m` | `0.071 m` | `0.050 m` | Sandal / boot cuff above ground (`Z = 0`) |

### Baked GPU Crowd Instancing (`characters.ts`)
At runtime, `characters.ts` samples all 5 `AnimationClip`s at `30 fps` into a single `RGBA32F` `DataTexture` (3 texels per bone × 23 bones = 69 texels per pose) and packs all 136 character meshes into one merged `InstancedBufferGeometry` with 4 quadrant UV offsets `(variant & 1) * 0.5, (variant >> 1) * 0.5` so thousands of citizens render in **1 draw call**.

---

## 3. Mused Prop Kit Proportions & Warm Gouache Palette (`props.py`)

Every prop in `props.py` places its origin at `Z = 0` (foot contact for land props; **waterline** for vessels so hull draft sits at `Z < 0` in river/harbor meshes) with `Roughness = 0.90` (`0.35` on glass/water):

- **Watercraft:**
  - `corbita` (Roman merchantman after the Althiburos mosaic & Ostia reliefs): beamy rounded hull, square mainsail (`#e8dcc2` / `#a04a32`), steering oars, and carved swan-neck sternpost.
  - `quffa` (Babylonian Euphrates pitched-reed coracle): circular woven reed basket coated in `#3a3430` bitumen (`r = 1.1m–1.6m`).
  - `dugout` / `acalli` (Tenochtitlan flat-bottomed chinampa canoe): chamfered `#8a6343` timber hull (`L = 4.2m, W = 0.78m`) sized for narrow `2.5m` chinampa canals.
  - `wherry` & `spritsail_barge` (1750 Georgian Thames): long slim passenger skiff (`L = 6.4m`) and tan-sailed `#b8743e` lighterage barge.
  - `steamer` & `tug` (1931 Hudson/East River): plumb-bow harbor tug (`#9a3f2e` hull, `#ece6da` wheelhouse, tall funnel) with rope bow fender.
- **Vehicles & Street Furniture:**
  - `cart` (`plaustrum` / market two-wheeler), `coach` (18th-century hackney coach), `car_1920s` (1931 NYC cab / sedan), `oil_lamp_post` (18th c.), `gas_lamp` (19th c. cast iron `#3a3d42` + `#ffe2a0` lantern), `market_stall` (`cloth_a #c9553a` / `cloth_b #e8dcc2` striped awning).

---

## 4. Upgrading Landmark Hero Dioramas with Tiny Glade BMesh & `BVHTree`

When promoting any Mused city district or landmark from `generateCity()`'s city-scale `MeshData` (`solids.ts` / `houses.ts` / `landmarks.ts`) into a hero close-up `.glb` diorama via Blender MCP:

1. **Tag Procedural Shader Slots:** Assign separate `Mat_Plaster`, `Mat_Stone`, `Mat_Roof_Tile` / `Mat_Roof_Slate`, `Mat_Timber`, `Mat_Metal`, `Mat_Window_Glass`, and `Mat_Water` materials, and mark architectural ornamentation (`quoins`, `voussoirs`, `shutters`, `brackets`) with `obj["_tg_detail"] = True` so `tiny-glade-collision-auditor` checks them accurately.
2. **Organic Roof & Ridge Imperfection:** Apply quadratic ridge sag (`0.03m–0.06m`) on vernacular roofs (`houses.ts` insulae, pastas houses, Georgian/Parisian terraces) while keeping Classical stone entablatures (`Parthenon`, `Herod's Temple`, `Empire State`) crisp and plumb.
3. **Mandatory `BVHTree` Pre-Export Audit:** Run `tiny-glade-collision-auditor` (`mathutils.bvhtree.BVHTree.FromBMesh`) before `bpy.ops.export_scene.gltf` to verify zero roof-shutter penetrations, zero buried wings/stairs, `>= 0.14m` lantern bracket stand-off, and zero 3D ivy leaves crossing glazed openings.
