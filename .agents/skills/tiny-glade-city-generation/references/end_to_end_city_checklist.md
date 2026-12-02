# End-to-End Historical City Blueprint Checklist

Use this checklist when building a brand-new historical city (e.g., Constantinople, Kyoto, Tenochtitlan, Alexandria, Florence, Baghdad, London) from scratch to the Urbs Aeterna (`/rome`) quality bar.

---

## Phase 1 — Historical Autoresearch & City Plan Schema

1. **Run historical autoresearch** (`tiny-glade-historical-autoresearch`):
   - Establish exact geographic center `[lat, lng]`, radius (`radius_m`, typically `1200–4500 m`), `biome`, and primary `culture`.
   - Define `timeline.eras[]`: contiguous non-overlapping `[from, to)` windows covering origin villages/founding through classical/imperial peak and contraction/medieval transformation. Each era sets `id`, `name`, `culture`, optional `palette`, `trees`, and `countryside` land-use shares.
   - Author an explicit **anachronism blacklist** per era (e.g., no glass windows or chimneys in Iron Age huts; no classical Latin *insulae* in medieval quarters; no New World trees or post-1860s eucalyptus in pre-modern eras).
2. **Terrain & hydrology (`plan.terrain`, `plan.far_terrain`, `plan.water`, `plan.land`)**:
   - Supply real DEM heights for both detailed city grid (`plan.terrain`) and horizon ring (`plan.far_terrain`), plus optional city-specific terrain shaping hook (like `shapeRomanTerrain`).
   - Author every river/canal with explicit `width_m` and identical `name` across island-split branches so `sharedRiverLevel` unifies elevation before carving.
   - Author any river/lake islands as `plan.land[]` polygons with `height_m` so `ground.raise()` lifts them cleanly, revetment masonry wraps their perimeter, and `wetAt(p)` excludes them.
3. **Core urban layers (`plan.walls`, `plan.streets`, `plan.landmarks`, `plan.districts`, `plan.greenery`)**:
   - Every feature carries truthful `[begun?, from, to?, ruin?]` lifespans.
   - Walls specify `closed: true` (full circuits) or `closed: false` (river-split perimeter chains stitched by the engine within `650 m`), `thickness_m`, `height_m`, `towers_every_m`, and `gates[]` positioned directly on crossing streets.
   - Greenery distinguishes formal walled precincts (exact polygon, `id` containing `precinct`) from natural parks, groves, estates (*horti*), marshes, meadows, and cemeteries (`organicPoly` smoothed).

---

## Phase 2 — Topography, Monuments & Layout Lock

1. Register period monument and vernacular blueprints in `src/art-db/shards/` (`registerAllTinyGladeArtShards()`).
2. Ensure every monument builder fits strictly inside `Placed` (`L`, `W`, `H`, `rot`) and exports `quay(L, W, H)` for river/sea ports.
3. Run the layout lock and fix every overlap or street cut in `public/worlds/cities/plans/<slug>.json`:
   ```bash
   bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city <slug>
   ```
4. Commit `public/worlds/cities/plans/<slug>.layout-lock.json` once `overlaps == 0` and `streetCuts == 0` for all locked eras.

---

## Phase 3 — Contiguous Urban Fabric & Plan-View Audit

1. Verify every district sets realistic `use`, `density`, `wealth`, `floors`, `street_pattern`, `street_spacing_m`, and `street_surface`.
2. Run `city_plan_audit.ts` on representative eras (founding, classical peak, medieval):
   ```bash
   bun .agents/skills/tiny-glade-city-generation/scripts/city_plan_audit.ts \
     --city <slug> --year <peakYear> \
     --view core=0,0,700 --view market=<x>,<z>,420 \
     --out scratch/plan-audit
   ```
3. Visually inspect the emitted `.png` plan maps side-by-side with historical atlases. Confirm zero carriageway collisions, zero landmark-footprint lots, `attachedPct >= 60%`, `isolatedPct <= 12%`, and `denseQuarterCoverage >= 0.42`.

---

## Phase 4 — All 5 Visual Realism & Anti-Artifact Passes

Load `tiny-glade-city-quality-passes` and verify every pass:
1. **Temporal Obstacle Hygiene**: Every obstacle pool gated with `inWindow(...)` — zero ghost holes from expired or future lakes/monuments/walls.
2. **Wall-Chain Stitching & Suburban Belt vs *Disabitato***: Closed and river-stitched fortifications compute annular intra-mural villa belts (`>= 24 m` wall setback, `>= 16 m` park/monument clearance) in peak eras, while post-collapse eras leave outer hills as pasture/vineyards/ruins.
3. **Organic Landscape & Pleasure Estates**: `organicPoly` applied to coarse greenery/lakes, woodland-glade tree clustering, architectural estate ensembles (*horti*/royal gardens) + cemetery tombs + marsh reed-ponds, feathered countryside parcels with `detail: true` continuous crop rows (no wireframe boxes, no aerial barcode strips), and `effectiveArea()` for `Infinity`-area infill tiles.
4. **Canopy, Foliage & Apron Hygiene**: Species-aware canopy clearance (`canopyRadiusOf`), `tuft`/`wildflowers` cull distances (`210–215 m`), detached auto-street stub pruning, and soft meadow bases (`coverDisc`) for prehistoric/suburban eras.
5. **Regional Hinterland, Extramural Settlements & Far-Back Vista (`campagna.ts`)**:
   - Define `RegionalLandscape` macro zones (distinct forested belts vs golden grain plains vs hillside orchards/vineyards vs marshes/pastures) with era-evolving clearing and regrowth (`campagnaEraProfile(year)`).
   - Ensure outer terrain hills/mountains (`r > coreRadius`) are masked cleanly outside the locked urban footprint, `farGeo.computeVertexNormals()` is called, volumetric clouds sit above mountain horizons (`y >= 1680 m`), and `makeDistantHills` sits beyond `farLand`.
   - Build continuous trunk highways from city gates across `Ground` (raised *agger* embankment + directional ray-AABB border clip) onto `farLand` (`base = 2` 3D ribbons), real 3D continuing rivers/lakes (`base = 3`), real extramural suburbs, bridgeheads, villas, and medieval *borghi*/*casali*, and real 3D distant neighboring cities (`base = 1`).
   - Use constant-basis jittered Voronoi field shaders (zero global angle rotation swirls), adaptive area-normalized outer-forest tree density + border feathering, and linear-space matched `Ground`↔`farLand` forest/crop colors.
   - Expose a far-back regional camera preset (`campagna` / `region`) with `controls.maxDistance >= 8500 m` and Time Machine parity (`timeMachineScene.ts`).
6. **Spatial-Index Performance**: Run `bun .agents/skills/tiny-glade-city-quality-passes/scripts/spatial_quality_audit.ts --city <slug>` and confirm `badFloats == 0`, `parkIntrusion == 0`, fast per-era generation, and balanced district quotas.

---

## Phase 5 — Urban Atlas, Living Demographics & Canonical Stories

Load `tiny-glade-city-atlas-and-stories` and wire:
1. **Curated historical zones**: Multi-nucleus founding villages (`village_pagus` with `mergedFrom`), guild quarters (`priority: 76–88`), protected parks/gardens (`priority: 100` + `7 m` buffer), suburban belts (`priority: 48`), and district fallback (`priority: 32`).
2. **Era-aware trades, labels & stories**:
   - Canonical street stories (`AtlasStreet.story`) and building stories (`lots.story[i]`) generated deterministically during offline bake.
   - Era-authentic terminology across prehistoric, classical, and medieval windows (zero anachronistic awnings, architectural terms, or shop names).
   - Floor-by-floor interior generation (`interiors.ts`, `interiorEvolution.ts`) synchronized with each building's active trade, keeper, and economy ledger, with plain-language room role badges and rich multi-vignette pools.
   - Screen-space decluttered, name-deduplicated floating labels (`projectAtlasLabels`) + click-anywhere inspector (`selectAtlasPoint`, `lotAt`, `siteAt`).
3. **Deterministic population & simulation checks**: Run `bun scripts/verify_<slug>_simulation.ts`, `bun scripts/verify_<slug>_network_sync.ts`, and `bun scripts/verify_reality_branches.ts` (confirming counterfactual reality branching, 8 building conditions, 3D visual overlays, and zero-overhead baseline restoration via `tiny-glade-counterfactual-realities`).

---

## Phase 6 — Canonical Offline Baking & Networked Serving

Load `tiny-glade-city-baked-worlds` and wire:
1. Add npm scripts in `package.json` (`bake:<slug>`, `bake:<slug>:verify`) invoking `bun scripts/bake_city_worlds.ts --city <slug>`.
2. Bake all target eras offline into `public/worlds/cities/baked/<slug>/` and verify round-trip SHA-256 + chunk unpacking (`--verify`).
3. Implement fail-loud Next.js App Router endpoints:
   - `/api/<slug>/world`: returns `manifest` + `assetBaseUrl` + authoritative UTC `worldClock`; returns HTTP `503` if unbaked.
   - `/api/<slug>/world/asset/[...path]`: serves `.gz` files as `Content-Type: application/octet-stream` + `X-Baked-Encoding: gzip` + `Cache-Control: public, max-age=31536000, immutable` (zero double-gzip).
4. Configure the client component with `bakedOnly: true`, `initialCity`, `loadBakedEra`, camera presets (`PRESETS`), URL query parameters (`?year=&view=&hour=&labels=`), and `window.__tgReview` hook.

---

## Phase 7 — Deterministic Gates, Build & Parallel Browser Visual Audit

Load `tiny-glade-city-browser-audit`:
1. Pass `pnpm exec tsc --noEmit`, `pnpm exec eslint . --max-warnings=0`, layout lock, spatial audit, simulation/sync verifiers, bake `--verify`, and `pnpm build`.
2. Launch the production server (`pnpm start`) and run 3–4 parallel `flash` browser audit subagents covering every era cohort (Prehistoric/Founding, Classical/Early Peak, High Imperial/Golden Age, Contraction/Medieval).
3. Inspect Overview, Horizon, Core Monuments, Vernacular Streets, Parks/Estates, Suburban/Countryside Margins, River/Quays, Click-Anywhere Street/Lot/Room Cutaway Inspectors, and Console/Network 0-error logs.
4. For every P0/P1 defect: fix source → re-run deterministic gates → re-bake affected eras (`--era ...`) + `--verify` → rebuild → re-audit in browser until clean.
