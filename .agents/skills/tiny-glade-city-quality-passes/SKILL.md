---
name: tiny-glade-city-quality-passes
description: Execute the 5 visual realism, organic landscape, anti-artifact, canopy, and spatial-index quality passes for procedural historical 3D cities. Use when eliminating ghost holes, empty intra-mural rings, boxy parks or fields, aerial barcode crop strips, tree-roof clipping, detached street stubs, or quadratic generation bottlenecks.
---

# Tiny Glade City Quality & Anti-Artifact Passes

Apply all five passes in order before baking or visually auditing any historical city. Every pass corresponds to a real production failure mode observed in Urbs Aeterna (`/rome`) and encodes its verified mathematical fix.

## Anti-Artifact Regression Matrix

| Symptom in 3D / Plan View | Root Cause | Pass & Verified Fix |
|---|---|---|
| Giant empty hole in a busy quarter (e.g., 320 CE Trastevere) | Expired feature (Augustus's Naumachia) added to `obstacles` without `inWindow()` check | **Pass 1**: Gate all 6 obstacle pools with `inWindow(feature)` |
| Wide sterile wasteland inside outer city walls at peak era | Open river-split walls (`closed: false`) ignored by `infillDistricts()`; no intra-mural villa belt | **Pass 2**: Stitch open wall chains (`<= 650 m`), populate annular `beltHole` (`>= 24 m` wall setback, `>= 16 m` park/monument buffer) |
| Post-collapse medieval hills filled with anachronistic imperial villas | Suburban belt infill left enabled in contraction/*Disabitato* eras | **Pass 2**: Gate suburban belt to classical peak window (`w0 < collapseYear`) |
| Square tree patches, sharp rectangular parks/lakes, flat green lawns | Unsmoothed 4-vertex plan greenery polygons + uniform random tree scatter | **Pass 3**: `organicPoly` Chaikin+wobble (`< 10` verts; keep `precinct` exact) + woodland-glade noise + terraced estate ensembles (*Horti*) |
| Wireframe field boxes, raised flat "Lego" wheat slabs & barcode crop strips | 4-sided stone walls on every field + solid raised `box` planks emitted for `kind === 'field'` + sharp unfeathered borders | **Pass 3**: 16-vertex squircle `fieldPoly` + all-edge smoothNoise feathering (`paintBase`), **ZERO solid `box` rows for grain fields**; restrict `rows()` to broken elliptically-masked `vineyard` trellises (`d: 0.62 m`, non-prehistoric) |
| `Infinity` / `NaN` quotas or zero-budget outer districts | Infill tiles set `area: Infinity` to lose overlap ties, then feed raw `ctx.area` into budget math | **Pass 3**: Compute sampled `effectiveArea()` (`step = 40 m`) for every masked/infinite tile |
| Heavy brown/grey slab beneath Iron Age huts, suburban villas, or sparse medieval *Disabitato* hills | Painting full district polygon `GroundSurface.Earth` regardless of density/culture | **Pass 4**: Meadow base + feathered `coverDisc` pads & `coverLine` tracks for prehistoric, suburban, `density < 0.25`, and sparse medieval (`culture === 'medieval' && density <= 0.42`) quarters |
| Trees poking through roofs, walls, or monuments; canopy pop-in | Point-only obstacle checks ignoring crown radius and skipping `lotIndex` procedural houses | **Pass 4**: 13-point species-aware `canopyRadiusOf()` obstacle ring **plus** rotated-box `lotIndex.near()` trunk check (`wildTreesInBuildings === 0`); `tuft`/`wildflowers` `view: 210–215 m` |
| Orphan paving slivers & floating footways on monument plazas | Auto-street segments clipped into stubs `< 7–18 m` with no fronting houses | **Pass 4**: Prune auto stubs (`< 7 m`, or `< 18 m` without lot within `14 m`) and suppress auto-paving/footways on monument aprons when `!hasNearbyLot(..., 13)` |
| Bullseye swirl distortions on farmlands; sharp brightness seam or bald outer forests at `±extent` | Rotating global UV `g` by noise angle `gnoise(g)` causes concentric swirls; raw `u/v` linear tree scan starves outer quadrants; linear vs sRGB mismatch between `Ground` canopies & `farLand` shader | **Pass 3/4 (Hinterland)**: Constant-basis Voronoi fields (`plotRel` local furrow rotation only); radial-ring + hash-sorted parcels with adaptive `woodlandDensityScale` + outer `280 m` tree feathering; linear-space `flin(...)` forest/crop matching on `farLand` |
| Dotted/clipping roads, sawtooth rivers, or clouds blocking horizon in far-back view | Uncrowned flat road quads dip under hill slopes; sign-based endpoint clipping (`p[0] > 0`) stops roads early; coarse `farLand` vertex attributes alias narrow roads/rivers; low `300 m` clouds cut across Campagna | **Pass 3 (Hinterland)**: Raised *agger* road crowns + outward skirts + directional ray-AABB exit (`dx > 0`); merge continuous 3D road (`base=2`), river/lake (`base=3`), and distant city (`base=1`) ribbons into `farLand`; raise `cumulusLobes` to `y = 1680–3150 m` (hide at `camY >= 1450 m`) |
| 10–30 s stalls during atlas enrichment or gap detection | Quadratic `O(S² + G·S)` linear scans over all streets/zones/clearings | **Pass 5**: `O(1)` spatial hash grids (`Obstacles 32 m`, `streetGrid 48 m`, `clearingGrid 128 m`, `stGrid 40 m`, `houseGrid 24 m`, `riverCells/builtIndex 200 m`) |

---

## Pass 1 — Temporal Obstacle Hygiene (`inWindow` Guards)

**Rule:** Never insert an expired or not-yet-built feature into the era's `Obstacles` index.

Every era builds a single `[w0, w1)` window (`inWindow = f => present(f, w0, w1)`). In `src/worlds/cities/engine/generate.ts`, guard **all six** obstacle pools before calling `obstacles.add(...)`:
1. `plan.water` (both `river`/`canal` AND `lake`/`basin`/`sea`/`harbor` — an expired artificial basin like Augustus's Naumachia will otherwise carve a permanent dead void centuries after it was drained)
2. `plan.landmarks` (before computing `placedLandmarks` and adding `2 m` / `0.5 m` aprons)
3. `plan.walls` (only active wall runs outside `GATE_PASSAGE = 14 m` around gates)
4. `plan.streets` (before `planStreets` and `obstacles.add`)
5. `plan.greenery` (`BLOCKING_GREEN = {'park','garden','grove','cemetery','forest','vineyard','orchard'}`)
6. `plan.buildings` (explicit real footprints)

**Do:** Keep `obstacles.add(...)` strictly inside `if (!inWindow(feature)) continue`.  
**Don't:** Add every timeline feature globally and hope `life.from`/`life.to` filtering in callers catches every query (`obstacles.at(p)` returns all intersecting obstacles regardless of time unless callers filter).

---

## Pass 2 — Intra-Mural Wall-Chain Stitching & Suburban Belts vs *Disabitato*

Large historical fortifications frequently split into multiple open segments (`closed: false`) where rivers enter and exit the city (e.g., Rome's Aurelian Wall across the Tiber, Constantinople's land/sea walls, Baghdad's Tigris sectors).

### 1. Wall-Chain Stitching (`infillDistricts`)
- Collect closed walls with `|polygonArea(pts)| > 600,000 m²` into `walled[]`, and open segments (`closed: false`, `>= 4` points) into `openWalls[]`.
- Iteratively sort `remaining` descending by vertex count and greedily stitch the closest head/tail endpoint pair across river crossings within `bestDist < 650 m` (reversing/prepending as needed).
- Promote stitched chains with `chain.length >= 10` and `|polygonArea(chain)| > 600,000 m²` into `walled[]`.

### 2. Core `urbanHole` vs Annular `beltHole`
Sample the city on an `80 m` grid (`MONUMENT_CELL = 80`):
- **Dense urban hole (`urbanHole`)**: Empty non-wet, non-street/green cell where `>= 7` of 8 compass rays hit a standing district or monument within `8` cells (`640 m`). Group into `3×3` tiles (`>= 2` active cells) using median district density (`<= 0.9`).
- **Intra-mural suburban villa belt (`beltHole`)**: Empty cell inside `walled[]` that fails `hits >= 7`, gated by **both**:
  - **Patrol strip (*via pomerialis*)**: `distToWall(p) >= 24 m`.
  - **Park & monument clearance**: 5-point cross probe (`activeBlockAt(p, 16)`) clear of active `water`, `green`, `landmark`, and `wall` obstacles.
  - Group into coarser `5×5` tiles (`>= 2` active cells) for smooth winding estate lanes (`density: 0.38`, `wealth: 0.84`, `floors: 2`, `trees: 0.85`, `street_pattern: 'organic'`, `street_spacing_m: 58`, `street_surface: 'gravel'`).

### 3. Post-Collapse / *Disabitato* Guard
- **Peak urban eras** (e.g., classical Rome `w0 < 520`): enable the suburban villa belt so the space between hills and outer walls reads as lush terraced villas, orchards, and estates (*continentia aedificia*).
- **Post-collapse / contracted eras** (e.g., Rome after 520 CE Gothic Wars): **disable** suburban belt infill so outer intra-mural hills revert organically to pasture, vineyards, monastic ruins, and *Disabitato* countryside. Never backfill a historically depopulated walled ring with imperial villas.

---

## Pass 3 — Organic Landscape, Pleasure Estates (*Horti*) & Anti-Grid-Box Groundwork

### 1. Organic Greenery & Lake Boundaries (`organicPoly`)
- Apply 2-pass Chaikin corner-cutting (`0.74 / 0.26`) + seeded low-frequency radial wobble (`0.89 + 0.065·sin(...) ± 0.03`, staying inside the original hull) to:
  - Coarse `lake` polygons with `< 12` vertices.
  - `marsh`, `meadow`, `grove`, `cemetery`, `vineyard`, `orchard`, `field`, `pasture`, `forest`, and non-precinct `garden` polygons with `< 10` vertices.
- **Plan-greenery vineyards**: Keep `plan.greenery` `kind === 'vineyard'` vine-row extrusions strictly `detail: true`, broken into short segments (`6.5–9.5 m`) with `>= 9 m` perimeter setback inside the smoothed `organicPoly` silhouette so high-altitude Horizon views never render rectangular crosshatched blocks.
- **Keep formal walled precincts exact**: skip `organicPoly` when `g.id` matches `/precinct/i` (e.g., walled temple or bath enclosures).
- Feather every greenery overlay via `coverPoly(..., { feather })`: `marsh: 28 m`, `meadow: 22 m`, `garden`/`cemetery`: `18 m`, other greenery: `14 m`.

### 2. Woodland-Glade Tree Clustering (Zero Square Tree Stamps)
For `garden`, `park`, `cemetery`, `grove`, and `forest`, gate tree acceptance with a 2-harmonic glade wave times a `24 m` perimeter edge taper (`edgeFade = ed < 24 ? 0.32 + 0.68 * (ed / 24) : 1`, `accept = max(0.08, glade * edgeFade)`). This produces billowing groves and sunlit grassy clearings rather than rectangular tree stamps.

### 3. Pleasure Estates (*Horti*), Funerary Groves & Marsh Ponds
- **Pleasure estates** (e.g., imperial *Horti*, royal/noble villa parks with `kind === 'garden'` and `area > 60,000 m²`, **strictly skipped** on solemn memorial `kind === 'park'` zones like Augustus's Mausoleum lawns):
  - Place terraced peristyle villas (`46–58 × 30–38 m`), garden porticoes (`44–62 × 9.5–11.5 m`), and round belvedere pavilions (`16–20 m`) with `>= 58 m` separation, `>= 18 m` wall setback, `>= 14 m` corner wall setback, and zero non-green obstacle overlap.
  - Add 1–2 marble-rimmed reflecting pools (`28–40 × 9.5–12.5 m`, `0.85 m` stone curb + water inset) flanked by paired cypresses, connected by `4.2 m` winding gravel walks (`GroundSurface.Gravel`).
- **Extramural funerary groves** (`kind === 'cemetery'`, `area > 40,000 m²`): 5–9 drum mausolea and house tombs (`>= 32 m` spacing) with flanking cypresses and `3.4 m` gravel paths.
- **Marshland basins** (`kind === 'marsh'`, `area > 10,000 m²`): 1–3 organic 14-vertex shallow reed-ponds (`#3d6d66`) with dark damp bank discs (`GroundSurface.Forest`).

### 4. Countryside Anti-Wireframe, Anti-Slab, Anti-Swirl & Regional Hinterland Contract (`land.ts`, `campagna.ts`, `tinyGladeCityMaterials.ts`)
- **Era-evolving macro ecology (`campagna.ts`)**: Sample continuous organic macro regions (`sampleCampagnaRegion`) so distinct forested ridges, golden grain plains, olive/vineyard slopes, marshes, and pastures evolve cleanly across historical eras (primeval woodlands in prehistoric eras → cleared arable quilts & *suburbium* at peak → regrown woods & pastoral meadows in post-collapse/medieval eras).
- **Organic shape & all-edge feathering**: Generate parcels via 16-vertex squircle `fieldPoly` (`p = 2.6` perturbed by multi-frequency `smoothNoise`) aligned to regional slope contours, and feather **all** borders in `paintBase()` with noise-modulated falloff (`margin = g.cell * 1.35 + 7.5 m`) so fields dissolve organically into meadows with zero crisp geometric edges.
- **No wireframe boxes or harsh stone countryside fences**: Restrict `fieldBoundaries` to soft organic `hedge`/`fence-wattle` on select hillside `vineyard`/`olive` plots (`cellNoise < 0.28`, `detail: true`), never solid stone boxes or floating `ruralTrack` slabs; similarly use soft `hedge`/`fence-wattle` (never white `wall-stone`) for countryside paddocks in `props.ts`.
- **Constant-basis Voronoi agricultural shaders (ZERO swirls)**: Never rotate global coordinates `g` by a spatially varying noise angle (`angle = gnoise(g / scale)`), which creates giant concentric bullseye swirls! Use a fixed rotation matrix + jittered Voronoi polygonal plots (`gpavingEdgeInfo` / `fvor`) with per-cell plow furrow rotation strictly around cell-local `plotRel`, shared across `Ground`, `farLand`, and Time Machine.
- **ZERO raised solid crop slabs for grain fields**: Never emit solid `box` planks in `rows()` for `kind === 'field'` (packed flat boxes pop in at mid-zoom as glaring rectangular green Lego slabs!). Let grain fields render via the feathered `GroundSurface.Field` painterly shader. Restrict `rows()` strictly to `kind === 'vineyard'` in non-prehistoric eras (`era.culture !== 'prehistoric'`), broken into short organic trellis segments (`piece = 5.4 m`, `gap = 4.6 m`, `d = 0.62 m`, `h = 0.92 m`, `detail: true`) clipped by an elliptical smooth-noise falloff so vines never stamp sharp rectangular corners.
- **Adaptive area-normalized outer-forest budgeting & seamless `farLand` stitch**: Sort countryside parcels in radial rings + spatial hash (never raw `u/v` scan), reserve `>= 84%` of countryside trees (`maxTrees >= 46,000`) for woodland/orchard parcels, compute `woodlandDensityScale = clamp((woodlandCap * 0.94) / estWoodTrees, 0.24, 1.0)` so 100% of every forest out to `±extent` gets lush 3D canopy, softly feather 3D tree density over the outermost `280 m`, and match `farLand` shader canopy colors in **linear space** (`flin(...)`) so the `±extent` border disappears.
- **Continuous 3D highways, rivers, crater lakes & distant cities**: Lift outer/regional road quads onto raised crowned *agger* embankments with outward-wound skirts, clip them to `±extent` via directional ray-AABB exit (`dx > 0 ? extent : -extent`), and merge smooth 3D ribbons directly into `farLand` using `m.surface = { k: 0, base: 1.0 | 2.0 | 3.0 }` (`base=1` real 3D distant towns/walls/harbors, `base=2` continuous highways, `base=3` rivers/lakes; reserve vertex `surf.z` for broad sea only). Call `farGeo.computeVertexNormals()` before rendering, keep `cumulusLobes` above mountain horizons (`y >= 1680 m`, hidden at `camY >= 1450 m`), and collapse tree `nearDist` to `0` at `camY > 720 m` while extending `farReach >= 11,800 m`.

### 5. `effectiveArea()` Guard Against `Infinity` Quotas
Infill and suburban tiles set `ctx.area = Infinity` so named quarters always win overlap ownership (`o.area < ctx.area`). Never pass `ctx.area` directly into house estimates or tree counts: evaluate `effectiveArea(ctx)` by sampling `ctx.mask(p)` on a `40 m` grid (`step * step` per active sample).

---

## Pass 4 — Canopy, Vegetation, Meadow Bases & Apron Hygiene

- **Budgets & fair district quotas**:
  - `DEFAULT_MAX_BUILDINGS = 26,000`, `MAX_TREES = 56,000` (with reserved `+4,000` for prop/orchard trees and `+8,000` for urban house courtyard trees).
  - Under cap (`constrained`), reserve a connected neighborhood in every standing quarter first (`reserve = clamp(sqrt(effectiveArea) * 0.18, 48, 160)`), then allocate unmet demand proportionally — never let the inner core exhaust the cap while outer districts stay blank.
- **Post-house species-aware canopy clearance**:
  - After all houses and monuments exist, filter every tree in `treeList` against `wetAt` and a **13-point canopy footprint** (`center` + 8 outer points at `1.05 * cr` + 4 inner points at `0.55 * cr`, where `cr = canopyRadiusOf(kind) * max(0.75, scale)`):
    - `stone_pine`: `7.6 m`; `oak`/`plane`/`elm`/`holm_oak`/`cedar`/`ceiba`/`ahuehuete`: `6.6 m`; `willow`/`maple`/`mulberry`: `5.8 m`; `olive`/`fig`/`apple`/`japanese_pine`: `4.8 m`; `cypress`/`poplar`/`birch`/`palm`: `3.4 m`; `citrus`/`bamboo`: `3.0 m`; `shrub`: `1.8 m`.
  - Reject or trim lifetime against any `building`, `wall`, or non-open `landmark` (excluding `OPEN_LANDMARKS = {'plaza','forum','agora','market','park','garden','cemetery'}`) **and** verify every tree in non-`east_asian` eras against `lotIndex.near([t.x, t.z])` using rotated lot-box coordinates (`|u| < l.w/2 + trunkPad && |v| < l.d/2 + trunkPad`, `trunkPad = 0.35 m` shrub / `0.95 m` tree) so `wildTreesInBuildings === 0` while preserving deliberate East Asian inner courtyard trees.
- **Meadow-base hilltop villages, suburban estates & sparse medieval *Disabitato* hills**:
  - For `prehistoric` culture, `suburb-belt-*` tiles, low-density non-civic districts (`density < 0.25`), and sparse medieval *Disabitato* districts (`culture === 'medieval' && density <= 0.42`), do **not** paint the full polygon solid brown/grey earth. Keep the sunlit green meadow base and stamp feathered `coverDisc` pads around houses (`max(w, d) * 0.95..1.1 + 4.5..5.5 m`) and `coverLine` tracks along lanes.
- **Ground-cover cull radii**: Keep `tuft`, `tuft-meadow`, `tuft-dry` at `view: 210 m` and `wildflowers` at `view: 215 m` (`foliage: true`) so meadows stay rich in oblique views without distant alpha pop.
- **Monument apron & auto-street stub cleanup**:
  - Prune clipped auto-generated streets (`s.auto`) shorter than `7.0 m`, and skip paving auto-streets `< 18 m` with no lot within `14 m`.
  - Suppress auto-street paving and raised footways on monument aprons (`onMonumentApron(segMid, life)`) whenever `!hasNearbyLot(segMid, life, 13)` so ceremonial plazas stay clean travertine.

---

## Pass 5 — Performance & Spatial-Index Discipline

Never run nested linear loops over streets (`S`), lots (`L`), or gap cells (`G`). Enforce `O(1)` spatial hash grids everywhere:

| Index | Cell Size | Location | Purpose |
|---|---|---|---|
| `Obstacles` (`cells` + `full` interior shortcut) | `32 m` | `obstacles.ts` | Point, line-width, and polygon collision queries |
| `atlasIndexCache` (`streetGrid`, `clearingGrid`, `zoneBoxes`) | `48 m` / `128 m` / AABB | `urbanAtlas.ts` | Prevents `O(S² + G·S)` hangs during `enrichAtlasStreetsAndClearings` and `resolveAtlasAt` |
| `stGrid` | `40 m` | `generate.ts` | Street tangent alignment & crossroads detection across gap grid (`GAP_CELL = 15 m`) |
| `houseGrid` | `24 m` | `generate.ts` | Party-wall occlusion check for 3D climbing ivy faces |
| `riverCells` & `builtIndex` | `200 m` | `land.ts` | Fast riparian distance and countryside `rowLife` checks |
| `MONUMENT_CELL` | `80 m` | `generate.ts` | Monument precinct paving & hole detection |

**Note on `enrichAtlasStreetsAndClearings`**: Always pass `{ includeStreets: false }` to `resolveAtlasAt` while indexing streets so each new street doesn't re-scan previously pushed streets.

## Automated Spatial Quality Gate

Run the bundled spatial auditor after modifying generation, terrain, greenery, or urban fabric:

```bash
bun .agents/skills/tiny-glade-city-quality-passes/scripts/spatial_quality_audit.ts \
  --city <slug> --years -700,117,320,1200
```

It fails loudly (exit `1`) on any non-finite float (`badFloats > 0`), commercial prop intrusion inside protected parks/horti, expired-obstacle ghost hole, `Infinity`/`NaN` district quota, or severe canopy/lot overlap.

## Additional Resources

- For exact formulas, pseudocode recipes, and non-Rome adaptation examples, see [references/quality_pass_algorithms.md](references/quality_pass_algorithms.md).
- Executable auditor: `scripts/spatial_quality_audit.ts` (run with `bun`).
