# Quality Pass Algorithms & Reference Recipes

Deep implementation reference for the five visual realism and anti-artifact passes in `src/worlds/cities/engine/generate.ts`, `land.ts`, `urbanAtlas.ts`, and `obstacles.ts`.

---

## 1. Temporal Obstacle Hygiene (`inWindow` Checklist)

Every obstacle pool added before landmark/district generation must check `inWindow(feature)`:

```ts
const inWindow = (f: { from?: number; begun?: number; to?: number }) => present(f, w0, w1)
```

Verify all 6 insertion sites:
1. `plan.water` rivers/canals (`obstacles.add({ life, line: pts, width: width + 4, kind: 'water', id: w.id })`)
2. `plan.water` basins/lakes/harbors (`obstacles.add({ life, poly: lakePts, kind: 'water', id: w.id })`)
3. `plan.landmarks` (linear `width + 2`, point/footprint `SMALL_MONUMENTS ? 0.5 : 2` apron)
4. `plan.walls` (`wallRuns(pts, gates)` excluding `GATE_PASSAGE = 14 m`, obstacle width `thickness + 4`)
5. `plan.streets` (width `s.width + 1`)
6. `plan.greenery` (`BLOCKING_GREEN` only) and `plan.buildings`

**Diagnostic:** If an aerial view shows a blank geometric patch inside a dense quarter, inspect `plan.water`, `plan.landmarks`, and `plan.greenery` for any item whose `[from, to)` ended before `w0` or starts after `w1` overlapping that `(x, z)` coordinate.

---

## 2. Wall-Chain Stitching & Intra-Mural Belt Math

When a city's outer walls cross a river or harbour mouth as multiple `closed: false` polylines:

```ts
// Greedy river-crossing stitcher (generate.ts)
const MAX_RIVER_GAP_M = 650
const MIN_WALLED_AREA_M2 = 600_000

// 1. Sort open wall segments descending by length
// 2. Repeatedly connect whichever endpoint pair (tail->s0, tail->s1, head->s1, head->s0)
//    has distance < MAX_RIVER_GAP_M, reversing/prepending as needed.
// 3. Accept stitched chain into walled[] when chain.length >= 10 && |polygonArea(chain)| > MIN_WALLED_AREA_M2.
```

Cell classification on `MONUMENT_CELL = 80 m`:
- `kind === 1`: inside any standing non-garden/non-farmland district.
- `kind === 2`: within `55 m` (`|dx| < 55 && |dz| < 55`) of an active landmark center → added to `monumentGround` and paved with flagstones (in southern/classical biomes).
- `kind === 0`: empty dry cell not covered by active `street`/`water`/`green` obstacles.
  - Cast 8 compass rays up to 8 steps (`640 m`). If `hits >= 7` → `urbanHole` (`3×3` tile, dense infill).
  - Else if inside `walled[]`:
    - If classical peak era (`allowSuburbBelt`, e.g., `era.culture === 'roman' && w0 < 520`): require `distToWall(p) >= 24` AND `!activeBlockAt(p, 16)` (5-point cross probe at `±16 m` against active `water`/`green`/`landmark`/`wall`) → `beltHole` (`5×5` tile, suburban villa estate).
    - If post-collapse era (e.g., medieval *Disabitato*): skip `beltHole` completely so outer intra-mural hills become countryside pasture, orchards, and vineyards.

### Adapting Suburban Belts to Other Historical Cities
- **Constantinople (413–1204 CE):** Stitch Theodosian Land Walls + Golden Horn/Marmara sea walls; enable suburban estate/monastery belt between the Constantinian and Theodosian walls for 450–1204 CE, disable after 1204/1453 contraction.
- **Baghdad / Chang'an / Kyoto:** Formal walled wards use orthogonal inner grids rather than organic villa belts; use `beltHole` only for organic extramural garden suburbs.
- **London / Florence:** Apply `beltHole` inside outer circuits (e.g., Arnolfo's 1333 walls in Florence) only during demographic peak eras when intra-mural orchards/villas stood between the inner core and outer gates.

---

## 3. Organic Polygon Smoothing (`organicPoly`) & Glade Clustering

```ts
// 2-pass Chaikin corner-cutting (0.74/0.26) + seeded radial wave (stays strictly inside original hull)
function organicPoly(pts: V2[], seed: number, passes = 2): V2[] {
  let cur = pts
  for (let p = 0; p < passes; p++) {
    const next: V2[] = []
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i], b = cur[(i + 1) % cur.length]
      next.push([a[0] * 0.74 + b[0] * 0.26, a[1] * 0.74 + b[1] * 0.26])
      next.push([a[0] * 0.26 + b[0] * 0.74, a[1] * 0.26 + b[1] * 0.74])
    }
    cur = next
  }
  const c = centroid(cur), rng = makeRng(seed)
  return cur.map((pt, i) => {
    const dx = pt[0] - c[0], dz = pt[1] - c[1]
    const wave = 0.89 + 0.065 * Math.sin(i * 1.45 + seed * 0.01) + rng.range(-0.03, 0.03)
    return [c[0] + dx * wave, c[1] + dz * wave] as V2
  })
}
```

### Woodland-Glade Tree Filter
For `garden`, `park`, `cemetery`, `grove`, `forest`:
```ts
const glade =
  0.52 +
  0.30 * Math.sin(p[0] * 0.022 + gladePhase) * Math.cos(p[1] * 0.024 - gladePhase * 0.7) +
  0.22 * Math.sin((p[0] + p[1]) * 0.036 + gladePhase * 1.4)
const edgeFade = ed < 24 ? 0.32 + 0.68 * (ed / 24) : 1
if (grng() > Math.max(0.08, glade * edgeFade)) continue
```

### Pleasure Estate (*Horti* / Royal Garden) Ensemble Contract
Trigger when `g.kind === 'garden' && area > 60_000` (and NOT solemn memorial `kind === 'park'`):
- Pavilion mix by area:
  - Always: 1 peristyle villa (`46–58 × 30–38 m`), 1 marble portico (`44–62 × 9.5–11.5 m`), 1 round belvedere (`16–20 m`).
  - `area > 170,000 m²`: +1 secondary villa (`38–48 × 26–32 m`).
  - `area > 220,000 m²`: +1 secondary portico (`38–52 × 9–11 m`).
- Reflecting pools (`euripi`): 1 pool (`area <= 180,000 m²`) or 2 pools (`area > 180,000 m²`), `28–40 × 9.5–12.5 m`, `0.85 m` stone rim + water inset, flanked by 6 cypresses.
- Connect all placed nodes with `4.2 m` gravel promenades (`GroundSurface.Gravel`) using randomized midpoints (`±12 m`) so walks curve gently.
- Register every placed pavilion and pool into `obstacles` (`kind: 'building'`) so glade trees and props never clip into estate architecture.

---

## 4. Countryside Anti-Artifact Contracts (`land.ts`)

1. **Parcel Geometry (`fieldPoly`)**: Emit a 16-vertex soft squircle (`p = 2.6`) perturbed by multi-frequency `smoothNoise(wx / 72, wz / 72, 293)` + radial wave so no parcel ever stamps sharp corners.
2. **Regional Grain**: Align parcel rotation to `regionAngle + lowFreqSystem + midFreqVariation + slopeContourTurn * min(0.26, slope * 0.7)` so hillside plots flow across valleys naturally.
3. **Zero Solid Grain Slabs — Organic Vineyard Trellises Only (`rows()`)**:
   - **Never** emit solid `box` planks for `kind === 'field'` (packed flat boxes pop in at mid-zoom as sharp rectangular green Lego slabs!). Let grain fields render via the feathered `GroundSurface.Field` painterly shader.
   - Skip `rows()` completely when `era.culture === 'prehistoric'`.
   - For `kind === 'vineyard'`, emit short broken leafy trellises (`gap = 4.6 m`, `piece = 5.4 m`, `d = 0.62 m`, `h = 0.92 m`, `detail: true`) gated by an elliptical smooth-noise falloff (`(u/rx)^2 + (v/rz)^2 <= 0.88 ± 0.17`) and internal noise gaps (`smoothNoise <= 0.78`) so vineyards feather softly into hills.
4. **Field Boundaries (`fieldBoundaries()`)**:
   - Only soft organic `hedge` / `fence-wattle` (zero harsh stone walls or floating `ruralTrack` slabs) on select hillside `vineyard`/`olive` parcels (`cellNoise < 0.28`, within `extent * 0.65`), broken by noise gaps (`smoothNoise >= 0.28`), all `detail: true`.
5. **All-Edge Organic Feathering (`paintBase()`)**: Feather **every** edge of a parcel with noise-modulated falloff (`margin = g.cell * 1.35 + 7.5 m`, smoothstep blend) so worked plots dissolve seamlessly into meadow grass without razor-sharp geometric borders.
6. **Adaptive Woodland Budgeting & Border Feathering**:
   - Paint soft mossy `GroundSurface.Forest` under woodland parcels and sort parcels by concentric radial rings (`floor(distR / 1050)`) + deterministic spatial hash (never raw `u/v` scan).
   - Reserve `>= 84%` of countryside trees (`maxTrees >= 46,000`) for woodland/orchard parcels and scale density adaptively (`woodlandDensityScale = clamp((woodlandCap * 0.94) / estWoodTrees, 0.24, 1.0)`) so every outer forest out to `±extent` carries continuous 3D canopy.
   - Feather 3D woodland density across the outer `280 m` (`borderFade = max(0.22, 1 - ((edgeD - (half - 280)) / 280) * 0.78)`) and match `farLand` canopy colors in **linear space** (`flin(...)`) so the `±extent` border disappears.
7. **Constant-Basis Voronoi Shaders & Continuous 3D `farLand` Ribbons**:
   - Never rotate global world coordinates `g` by spatially varying noise (`angle = gnoise(g)`) — use a constant basis + jittered Voronoi polygonal cells (`gpavingEdgeInfo` / `fvor`) with per-cell furrow rotation strictly around cell-local `plotRel` (zero bullseye swirls).
   - Clip continuing near-ground highways against `±extent` using directional ray-AABB exit (`dx > 0 ? extent : -extent`, never sign of endpoint `p[0] > 0`), lift outer road quads onto raised crowned *agger* embankments with outward-wound side skirts, and merge continuous 3D ribbon meshes into `farLand` tagged via `m.surface = { k: 0, base: 1.0 | 2.0 | 3.0 }` (`base = 1` real 3D distant cities, `base = 2` highways, `base = 3` rivers/crater lakes; vertex `surf.z` strictly for broad seas). Call `farGeo.computeVertexNormals()`.

---

## 5. Species-Aware Canopy Clearance Table

Used in the post-house tree pass (`generate.ts`):

| Species Group | Base Canopy Radius (`cr`) |
|---|---|
| `stone_pine` | `7.6 m` |
| `plane`, `oak`, `elm`, `beech`, `chestnut`, `linden`, `holm_oak`, `cedar`, `ahuehuete`, `ceiba` | `6.6 m` |
| `willow`, `sycamore_fig`, `maple`, `mulberry`, `eucalyptus` | `5.8 m` |
| `olive`, `fig`, `apple`, `cherry`, `tamarisk`, `acacia`, `jacaranda`, `japanese_pine` | `4.8 m` |
| `cypress`, `poplar`, `fir`, `spruce`, `larch`, `birch`, `ginkgo`, `date_palm`, `fan_palm` | `3.4 m` |
| `citrus`, `bamboo` | `3.0 m` |
| `shrub` | `1.8 m` |

Test a 13-point ring (`center`, 8 outer points at `1.05 * cr * max(0.75, scale)`, 4 inner points at `0.55 * cr * max(0.75, scale)`) against `building`, `wall`, and closed `landmark` obstacles, **plus** check non-`east_asian` trees against `lotIndex.near([t.x, t.z])` in rotated lot coordinates (`|u| < l.w/2 + trunkPad && |v| < l.d/2 + trunkPad`, `trunkPad = 0.35 m` shrub / `0.95 m` tree) to clamp or discard any tree erupting through a procedural house roof.

---

## 6. Spatial Index Invariants & Budget Targets

- **Peak era generation time**: `< 40 s` offline on Bun for `22,000` buildings, `64,000` trees, `830,000` props, `6.4M` solids.
- **No `O(S²)` in `urbanAtlas.ts`**: `atlasIndexCache` (WeakMap keyed by `CityUrbanAtlas`) lazily rebuilds `zoneBoxes`, `streetGrid` (`48 m` cells), and `clearingGrid` (`128 m` cells) whenever array lengths change.
- **Deterministic key hashing**: Integer grid hash `(i + 32768) * 65536 + (j + 32768)` avoids string allocations on hot lookup loops (`Obstacles`, `atlasIndexCache`, `riverCells`, `builtIndex`).
