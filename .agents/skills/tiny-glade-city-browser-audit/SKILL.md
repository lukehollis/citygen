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

# 7. Art gate: headless surface & assemblage audit, 32 review stations, pixel gate + reference sheets
bun .agents/skills/tiny-glade-city-art-direction/scripts/art_surface_audit.ts --city <slug> --years <founding>,<peak>,<medieval>
NO_PROXY="127.0.0.1,localhost" no_proxy="127.0.0.1,localhost" \
  bun .agents/skills/tiny-glade-city-art-direction/scripts/capture_art_stations.ts --out scratch/art-review/<date>
uv run --with pillow --with numpy python \
  .agents/skills/tiny-glade-city-art-direction/scripts/art_frame_gate.py scratch/art-review/<date> --sheets
```

Step 7 belongs to `tiny-glade-city-art-direction`: read "The bar" in its skill first, then the limits (set from the reference frames), the dated debts (`open` entries) and the scored reference review that follows the pixel gate. A browser audit that only looks from above has not audited the look: capture each era at walking distance and at dusk as well, open every frame at full size, and name the three worst things in each. Verify deterministic `?year=&hour=&freeze=1` clock lock (never drifting into starry night during settle), zero real-pointer fall-through on onboarding guide / event director / HUD overlays, zero black screens after gear pickup or arena entry (NaN-safe armory/rig normals + post-bloom HDR sanitization), non-blocking People > Residents tab switching, zero truncated/duplicate resident copy, zero clipped/overlapping labels, and monument-specific cutaways (e.g. circular Pantheon rotunda). The era shards below check that the city is whole and correct; the art stations check that it looks right. For staged historical events, living district vignettes (such as the 13 March 44 BC Forum Romanum scenes), bespoke event costumes, and gameplay onboarding, ALSO read `.agents/skills/tiny-glade-cinematic-scenes-and-onboarding/SKILL.md`, run `bun scripts/verify_historical_events.ts` against real baked eras, and complete multi-round close-up action & line-of-sight visual inspection (`0 P0`, `0 P1`).

## Stage 2 — Parallel Sharded Multi-Era Browser Audit

### Required Deterministic Review Hooks
Every city page must expose URL query parameters (`?year=&view=&hour=&labels=`) and `window.__tgReview` (`ready`, `view(presetId)`, `goto(spec)`, `setYear(year)`, `setHour(hour)`, `setLabels(bool)`, `setViewMode(mode)`, `selectAtlasPoint(x, z)`, `selectLotAt(x, z)`, `openInterior(lotOrSite, floor)`, `closeInterior()`, `openTimeMachine(open)`, `cityEconomy()`, `calendar()`, `renderInfo()`, and testing-only counterfactual hooks `forkRealityPreset`, `setReality`, `activeRealityId`, `realityVisualStats`).
Similarly, `/art-db` must expose `window.__artDbReview` (`list()`, `select(id)`, `setCamera(yaw, pitch, distScale)`) with all city `glb:<kind>` props registered alongside procedural flora (falling back from `getFlora()` to `getProps()` so `u17` urban planting shards never render blank!) and lifting overhanging sill/slope assets (`minY < -0.05`) cleanly above the turntable disc for display while reporting raw unmodified `bounds.min[1]`.

### Sharding Strategy & Headless Metal WebGL Fallback
1. Start the built app once as a daemon (`pnpm start`, wait until listening on `http://localhost:3000` or a dedicated port).
2. Launch **3–4 parallel `browser` subagents** using **`Model: "flash"`**, assigning each subagent one era cohort + an **Individual Props Gallery (`/art-db`)** audit so every prop is reviewed **both individually AND as arranged**:
   - **Shard 0 — Individual Props Gallery (`/art-db`)**: Inspect representative trade stalls, military/civic props, ensembles/hero props, flora/fauna, legacy GLBs, and procedural `u17` planters via `window.__artDbReview`. Assert `tris > 0`, verify `minY ≈ 0` grounding, zero floating canopies/stems, outward normals, and accurate real-world proportions.
   - **Shard A — Founding / Prehistoric Era** (e.g., `-700` BCE): hilltop/river villages, meadow ground bases, marshes, village tracks, hut hearth interiors, zero classical/medieval anachronisms.
   - **Shard B — Classical / Early Peak Era** (e.g., `-146` BCE or `117` CE): emerging monuments, merging urban quarters, harbour/quays, dense shop streets, ground-floor trade/room sync, street-level Walk mode, and Governance/Military + Economy + Map HUD panels (always verify current `RomeHud.tsx` `DOCK` button labels before clicking).
   - **Shard C — Imperial Peak & Late Antique Era** (e.g., `320` / `360` CE): whole-city overview, oblique horizon, Subura insulae streaming solidity (catches `LifeTable` index shifts immediately!), Forum dusk/night glow, Christian basilica cutaway (*Old St. Peter's*), testing-only counterfactual 3D states (verifying `0` counterfactual controls in user-facing DOM!), and label decluttering.
   - **Shard D — Post-Collapse / Medieval Era** (e.g., `1100–1200` CE): contracted *Abitato* core vs green *Disabitato* outer hills (no anachronistic imperial villas), ruined baths/temples, clean Tiber Emporium (zero ghost classical cranes), medieval tower houses/alleys/trades (zero classical *"Insula"* labels), medieval fortress (*Castel Sant'Angelo*) & multi-floor bedroom cutaways (zero wall-clipping beds), and Time Machine.
3. **Headless Metal WebGL Fallback & Full Interactive Gameplay Audit:** When `browser` subagent reports `BLOCKED / BROWSER_UNAVAILABLE` or when `window.__tgReview` / `window.__artDbReview` evaluation is needed, run a deterministic Playwright script via `uv run --with playwright --with pillow --with numpy` (ABSOLUTE ZERO `try`/`except` in Python!) launching real Chrome with `--headless=new --enable-webgl --ignore-gpu-blocklist --use-gl=angle --use-angle=metal` (passing `executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"` on macOS whenever Playwright's bundled `chromium_headless_shell` is not installed). Export `NO_PROXY="localhost,127.0.0.1" no_proxy="localhost,127.0.0.1"` while keeping `HTTPS_PROXY` intact so `uv run` can reach PyPI and local CDP/dev requests bypass the proxy. Assemble labeled `/art-db` prop contact sheets + multi-era + **full interactive gameplay playtest** screenshots (exercising every Aerial dock button/panel, Menu, Display & Clock, Guided Tour, People Named/Residents/Other ages, Armory & Satchel, Colosseum & Arena, Walk mode WASD + Radial Wheel `Q` + Sight `F`, live `E` parley with both historical notables and 3 street NPCs, completing real quests and verifying purse/item rewards & `"done"` persistence across `Tab` toggles, Time Machine controls, and cross-era Satchel adaptation).
   - **Concrete E2E interaction & pixel-blackout assertions:**
     - **Fresh-session onboarding & real pointer clicks:** Open fresh `/rome` (`44 BC`, no `?year=` override, since `welcome` auto-dismisses whenever `year !== -44 || viewMode === 'walk'`) and drive the Opening Guide (`Show Me What Everything Is` → `Skip`) and Event Director (`First Person` / `On Foot` / `Top View`) via real `locator.click()` pointer clicks — verify buttons respond on first click with zero fallthrough to the 3D canvas.
     - **Era transition & walk-input sequencing:** After `setYear()`, wait for the async baked era load to settle before calling `setViewMode('walk')` / `walkTo()`, and call `document.activeElement.blur()` before holding `KeyW` (`~3.2 s` for `>= 2.5 m` movement at headless frame pacing) so focused HUD buttons do not swallow keyboard travel.
     - **Non-black sunlit frame pixel checks:** Compute frame luminance (`mean >= 0.14`, `p95 >= 0.30`, `black_share < 0.25`) after equipping `galea_montefortino` + `subarmalis`, collecting a real gear cache, entering a Colosseum duel, opening Hadrian's circular Pantheon cutaway (`a4-pantheon` at `AD 140`), and opening Time Machine — catches HDR/NaN `UnrealBloomPass` blackouts immediately.
     - **UI responsiveness & cohort hygiene:** Assert People > Residents tab switches complete in `< 2.0 s` (catches synchronous A* stalls inside `agentSummary()`), assert zero truncated roles (e.g. `fire-watc`) and zero duplicate names, and visually inspect EVERY captured QA PNG via `read_file`.
   - **Shared-workspace isolation & whole-repo build safety:** If port `3040` is hung or owned by another session, run an isolated temporary server in `scratch/shadow-dev-<port>` (cleaned up after capture) rather than killing sibling processes. Before committing or pushing, always verify `pnpm exec tsc --noEmit` and `pnpm exec next build --webpack` across the entire repo (never just touched files, so pre-existing type errors in sibling modules do not break production builds) and check recent file modification times / `git status` when multiple sessions share a working tree.
   - **Zero-size anchor containers in Playwright:** `.rh-wheel` and `.rh-parley` are intentionally `0×0` positioned anchors whose children overflow radially/beside the NPC; assert visibility on `button[role='menuitem']` and `p.rh-say` rather than the `0×0` wrapper.
   - **HUD overlay hygiene & automated DOM overlap gate (`1600×1000` AND `1280×760`):** Verify `0` pairwise DOM bounding-box overlaps and `0` clipped text spans across ALL active states (onboarding steps, Event Director, all 12 HUD panels, Place/Resident Inspector, `RomeTalkPanel`, Interior Cutaways, Walk mode + Radial Wheel + Sight + Cache Prompt + Toast, Colosseum 1v1 Duel & 4v4 Catervarii Skirmish, and Time Machine at both `1600×1000` and `1280×760`):
      - Enforce a strict **acyclic 4-layer collision priority** (zero oscillation): (1) HUD Chrome (`.rh-evbar`, `.rh-figures`, `.rh-tl`, `.rh-tr`, `.rh-arena-hud`, `.rh-guide-card`, `.rh-panel`, `.rh-place`, `.glade-talk-panel`) → (2) Active Goal & Gear Caches (`.rh-wm.is-goal`, `.rh-wm.is-cache`) → (3) Historical Figure Plates (`.rh-wm.rh-plate`, caching measured `offsetWidth`/`offsetHeight` because `display: none` reports `0`, with conservative character-based fallback and true 2D AABB decluttering) → (4) 3D Atlas Labels (`.glade-atlas-label`).
      - Verify `.rh-toast` AND `.rh-root[data-mode="walk"] .rh-guide-card` clear the Walk-mode combat weapon/hearts bar (`bottom: 162px`), external street errand trails AND `.rh-objective` are suppressed whenever `combatSnap?.match?.active` is true, `.rh-foe-bar` and `.rh-combat-pop` clamp cleanly below `.rh-arena-hud` (`>= 128px`) and declutter vertically in 4v4 fights, Time Machine era strip labels size to measured pixel band width (`clipped === 0` at `1280×760`), non-weapon satchel items never show `"· Right-Click to Block / Parry"`, active errand/parley notable targets suppress duplicate `.rh-plate` tags, quest briefs strip raw parenthetical district tags (`shortName`), and assert `consoleErrors === 0 && pageErrors === 0 && httpErrors === 0`, visually inspecting EVERY screenshot via `read_file`.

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
