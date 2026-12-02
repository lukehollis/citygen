---
name: tiny-glade-city-browser-audit
description: Run deterministic pre-browser city verification gates and sharded parallel multi-era browser visual, spatial, narrative, and cutaway interior audits using fast flash browser subagents. Use before shipping or accepting any procedural historical city, after visual quality passes, or after rebaking canonical city eras.
---

# Tiny Glade Multi-Era City Browser Audit

Never declare a procedural historical city ready solely because TypeScript compiles or builds. Run every deterministic gate first, then audit all key historical eras in parallel with live WebGL browser inspection.

## Stage 1 — Deterministic Pre-Browser Gates

Execute these commands in order and **stop immediately on any failure** (all scripts fail loudly with exit code `1`):

```bash
# 1. Static safety
pnpm exec tsc --noEmit
pnpm exec eslint . --max-warnings=0

# 2. Monument & documented street layout lock
bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city <slug>

# 3. Plan-view urban fabric audit (core + peak + medieval eras)
bun .agents/skills/tiny-glade-city-generation/scripts/city_plan_audit.ts \
  --city <slug> --year <peakYear> --view core=0,0,700 --out scratch/plan-audit

# 4. Spatial quality & anti-artifact audit (badFloats, park intrusion, ghost holes, canopy clearance, latency)
bun .agents/skills/tiny-glade-city-quality-passes/scripts/spatial_quality_audit.ts \
  --city <slug> --years <founding>,<republic>,<peak>,<medieval>

# 5. Living population, interior validation & networked clock sync
bun scripts/verify_<slug>_simulation.ts
bun scripts/verify_<slug>_network_sync.ts

# 6. Canonical offline bake integrity & production build
bun scripts/bake_city_worlds.ts --city <slug> --verify
pnpm build
```

## Stage 2 — Parallel Sharded Multi-Era Browser Audit

### Required Deterministic Review Hooks
Every city page must expose URL query parameters (`?year=&view=&hour=&labels=`) and `window.__tgReview` (`ready`, `view(presetId)`, `goto(spec)`, `setYear(year)`, `setHour(hour)`, `setLabels(bool)`, `selectAtlasPoint(x, z)`, `selectLotAt(x, z)`, `openInterior(lotOrSite, floor)`, `closeInterior()`, `renderInfo()`).

### Sharding Strategy (Cost-Effective & Fast)
1. Start the built app once as a daemon (`pnpm start`, wait until listening on `http://localhost:3000`).
2. Launch **3–4 parallel `browser` subagents** using **`Model: "flash"`**, assigning each subagent one era cohort so every era gets deep, unhurried coverage in parallel:
   - **Shard A — Founding / Prehistoric Era** (e.g., `-700` BCE): hilltop/river villages, meadow ground bases, marshes, village tracks, hut hearth interiors, zero classical/medieval anachronisms.
   - **Shard B — Classical / Early Peak Era** (e.g., `-146` BCE or `117` CE): emerging monuments, merging urban quarters, harbour/quays, dense shop streets, ground-floor trade/room sync.
   - **Shard C — Imperial Peak Era** (e.g., `320` CE): whole-city overview, oblique horizon, Aurelian/outer wall silhouette, suburban villa belt, *Horti* pleasure estates + reflecting pools, protected mausoleum park, multi-storey cutaway floors, label decluttering.
   - **Shard D — Post-Collapse / Medieval Era** (e.g., `1100–1200` CE): contracted *Abitato* core vs green *Disabitato* outer hills (no anachronistic imperial villas), ruined baths/temples, medieval tower houses/alleys/trades (zero classical *"Insula"* labels).

Keep the browser tab **visible** during animated verification (hidden tabs throttle `requestAnimationFrame`).

### Mandatory Inspection Checklist Per Era Shard

Each shard must inspect and report concrete evidence on all 7 checks:

1. **Overview, Horizon & Far-Back Hinterland (`campagna` / `aerial` / `horizon`)**: Whole-city aerial, far-back regional preset (`view('campagna')`), oblique horizon (`view('horizon')`), and Time Machine. Confirm:
   - Distinct forested regions vs golden agricultural mosaics vs hillside vineyards/olives that visibly evolve across prehistoric, peak, and medieval eras (zero global-rotation swirls, zero bald forest halves, zero sharp rectangular brightness seam at `±extent`).
   - Unbroken trunk/consular roads from city gates across `Ground` onto `farLand` (zero dotted clipping, zero early road cutoffs), continuous 3D rivers & crater lakes, real extramural suburbs/bridgeheads/villas/*borghi*, and real 3D distant neighboring cities on `farLand`.
   - Zero ghost holes inside active districts, no low-hanging clouds cutting across the horizon, crisp fortification silhouette, finite max zoom.
2. **Civic Core & Vernacular Close-Ups**: Monuments sit cleanly on flat travertine aprons (no orphan auto-street slivers); dense streets show contiguous party walls, weathered plaster, real recessed apertures, grounded resident feet, and zero tree trunks/canopies poking through roofs.
3. **Parks, Pleasure Estates (*Horti*) & Countryside**: Curved organic park/lake edges (zero sharp square tree stamps), estate pavilions & pools intact where expected, zero commercial stalls/crates inside protected parks, countryside fields free of wireframe stone fence boxes and aerial barcode crop lines.
4. **Click-Anywhere Street & Zone Inspector**: Trigger `selectAtlasPoint(x, z)` on a street, a guild quarter, a protected park, and an extramural suburb/forest/farm region. Verify era-accurate naming, non-empty canonical street story, and zero anachronistic copy.
5. **Building Story & Floor-by-Floor Cutaway Interior**: Trigger `selectLotAt(x, z)` and `openInterior(lot, 0)` + upper floor (`openInterior(lot, 1)`). Verify:
   - Ground-floor room kind matches the building's active trade and keeper (or domestic rooms when no trade exists).
   - Every room displays a clear plain-language **role badge** (`Artisan Shop`, `Family Living Area`, `Kitchen & Hearth`, `Stairs & Landing`, `Family Hearth Room`, etc.).
   - Multi-flat floors show distinct room stories (no repetitive identical blurbs).
   - Cutaway retains rear/side walls tall, cuts front/left walls low, and targets upper-floor camera to floor elevation.
6. **Floating Atlas & Far-Back Cartographic Labels**: Verify `<= 24` crisp labels on far-back views (displaying balanced nearby cities, named forests, farming regions, extramural villages, and consular roads with era-accurate titles — e.g. zero classical vineyards in Iron Age) and `<= 22` in close-ups, zero overlap with HUD chrome (including Time Machine readout/chronicle cards), zero exact-name or doubled-word duplicates, and era-accurate building tags up close.
7. **Console, Network & Baked Streaming Health**: Verify `0` console errors, `0` uncaught exceptions, `0` failed (`4xx`/`5xx`) network requests on `/api/<slug>/world`, `era.meta.json`, `era.bin`, and lazy `chunks/<i_j>.bin` detail fetches, and confirm `renderInfo()` reports healthy draw calls and triangle counts.

## Stage 3 — Structured Defect Rubric & Closure Loop

Classify every finding across all shards:

| Severity | Definition | Action |
|---|---|---|
| **P0 (Blocker)** | Console/network `4xx`/`5xx`, baked decode failure, blank/corrupt render, ghost hole in dense core, commercial stalls inside protected parks, building in carriageway/landmark, crash on cutaway | Must fix before shipping |
| **P1 (Visual / Narrative Defect)** | Square tree stamp, wireframe field box, aerial barcode crops, tree clipping through roof, era anachronism in label/story/room, trade-vs-room mismatch, duplicate street labels, repeated identical room blurbs | Must fix before shipping |
| **P2 (Polish)** | Minor camera preset framing tweak, subtle vignette phrasing polish, secondary prop balance | Track or batch-fix |

### Mandatory Fix → Re-Bake → Re-Audit Closure Loop
Because the browser strictly loads **offline-baked** canonical eras (`bakedOnly: true`), engine or plan fixes **do not appear** in the browser until re-baked:

```
1. Fix root cause in src/ or public/worlds/cities/plans/<slug>.json
2. Re-run affected Stage 1 deterministic gates (tsc, eslint, layout lock, spatial audit)
3. Re-bake affected eras: bun scripts/bake_city_worlds.ts --city <slug> --era <era-ids>
4. Verify baked integrity: bun scripts/bake_city_worlds.ts --city <slug> --verify
5. Rebuild & restart server: pnpm build && pnpm start
6. Re-run targeted flash browser shard(s) on every fixed station → confirm 0 P0 & 0 P1
```

## Additional Resources

- For copy-pasteable sharded `flash` browser subagent prompt templates and the standardized defect report format, see [references/browser_audit_prompt_templates.md](references/browser_audit_prompt_templates.md).
