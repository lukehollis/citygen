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
| Wireframe field boxes & sparse aerial "barcode" crop sticks | 4-sided stone walls on every field + `detail: false` narrow crop lines | **Pass 3**: Irregular clipped octagons (`fieldPoly`), ~50% hedgerow edges on `< 34%` hillside plots, continuous plush `detail: true` crop rows (`d: 2.05 m`) |
| `Infinity` / `NaN` quotas or zero-budget outer districts | Infill tiles set `area: Infinity` to lose overlap ties, then feed raw `ctx.area` into budget math | **Pass 3**: Compute sampled `effectiveArea()` (`step = 40 m`) for every masked/infinite tile |
| Heavy brown mud slab beneath Iron Age hilltop huts or villas | Painting full district polygon `GroundSurface.Earth` regardless of density/culture | **Pass 4**: Meadow base + feathered `coverDisc` pads & `coverLine` tracks for prehistoric, suburban, and `density < 0.25` quarters |
| Trees poking through roofs, walls, or monuments; canopy pop-in | Point-only obstacle checks ignoring crown radius; overly short grass cull distances | **Pass 4**: 13-point species-aware `canopyRadiusOf()` clearance ring; `tuft`/`wildflowers` `view: 210–215 m` |
| Orphan paving slivers & floating footways on monument plazas | Auto-street segments clipped into stubs `< 7–18 m` with no fronting houses | **Pass 4**: Prune auto stubs (`< 7 m`, or `< 18 m` without lot within `14 m`) and suppress auto-paving/footways on monument aprons when `!hasNearbyLot(..., 13)` |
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
  - `marsh`, `meadow`, `grove`, `cemetery`, and non-precinct `garden` polygons with `< 10` vertices.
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

### 4. Countryside Anti-Wireframe & Anti-Barcode Contract (`land.ts`)
- **Shape**: Generate parcels via `fieldPoly` (clipped irregular octagons with bowed midpoints) warped by two-scale `smoothNoise`, aligned to regional slope contours — never axis-aligned uniform rectangles.
- **No wireframe boxes**: Restrict `fieldBoundaries` to hillside `vineyard`/`olive` plots (`cellNoise < 0.34`), emit walls/hedges on only ~50% of edges (`cellNoise >= 0.48`) with organic gaps (`smoothNoise >= 0.28`), and mark all boundary segments `detail: true`.
- **No aerial barcode crop strips**: Emit crop/vine rows (`rows()`) with wide plush profiles (`d: 2.05 m` grain, `1.05 m` vines, cap `MAX_COUNTRYSIDE_SOLIDS = 240,000`) and **`detail: true`** so distant aerial views read as rich painterly wheat-furrow ground shaders while close-ups gain 3D stalks and trellises.
- **Woodlands are their trees**: Never paint an entire `forest`/`scrub` parcel square; call `shadeUnder` (`r = 9 m` forest, `5 m` scrub) only beneath trees actually planted within budget.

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
  - Reject or trim lifetime against any `building`, `wall`, or non-open `landmark` (excluding `OPEN_LANDMARKS = {'plaza','forum','agora','market','park','garden','cemetery'}`).
- **Meadow-base hilltop villages & suburban estates**:
  - For `prehistoric` culture, `suburb-belt-*` tiles, or low-density non-civic districts (`density < 0.25`), do **not** paint the full polygon brown earth. Keep the sunlit green meadow base and stamp feathered `coverDisc` pads around houses (`max(w, d) * 0.95..1.1 + 4.5..5.5 m`) and `coverLine` tracks along lanes.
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
