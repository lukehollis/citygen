# Counterfactual Urban Science, Lifecycles & 3D Visual Field Reference

Technical reference for `src/worlds/cities/engine/realityTypes.ts`, `realityEngine.ts`, `realityVisuals.ts`, and `src/art-db/materials/tinyGladeCityMaterials.ts`.

## 1. Building Structural States (`BuildingCondition`) & Priority

Every standing lot (`city.lots`) and standing monument (`city.sites`) resolves to one primary visible `BuildingCondition` plus continuous underlying intensities (`integrity`, `fireIntensity`, `scorch`, `disrepair`, `constructionProgress`, `invasionIntensity`, `plagueIntensity`, `prosperity`, `occupancy`):

| Priority | Code | Condition | Trigger Rule | 3D Shader (`uRealityTexA/B`) | 3D Procedural Overlay (`RealityVisualLayer`) | Crowd & Economy Effect |
|---|---|---|---|---|---|---|
| 1 | `4` | `burning` | `fireIntensity >= 0.34` | `A.r`: charred upper walls + flickering molten-amber emissive glow & ground firelight bounce | 3D crossed gouache flame tongues, rising ember sparks, 28–52 m charcoal smoke columns | Immediate outdoor evacuation (`1.45×` pace), `"fleeing the fire"`, shop shuttered |
| 2 | `2` | `under_construction` | `0.02 < constructionProgress < 0.99` | `A.a`: pale cut travertine/lime mortar wash, timber framing lines, dusty limestone ground | Perimeter cedar/pine scaffolding cage scaled to `(w, h*prog, d)` + `polyspastos` treadwheel cranes | Higher outdoor artisan bustle, `"rebuilding and hauling masonry"` |
| 3 | `5` | `ruined` | `integrity < 0.36` | `A.g`: heavy dark charcoal/ash soot patina, extinguished night lights, ashy ground | Large rubble heaps (charcoal or limestone tinted) + overgrown bramble scrub + smoldering wisps | Shop shuttered, lowers district housing capacity & triggers out-migration |
| 4 | `6` | `invaded` | `invasionIntensity >= 0.36` | `B.r`: mud/iron-scarred bases, dark muted walls, trampled muddy roads | Wind-fluttering crimson enemy war banners, chevaux-de-frise barricades, siege tents, animated patrolling invaders | Civilians barricade indoors (`0.25×` outdoor) or flee; guards defend vigorously; high looting shutters shops |
| 5 | `7` | `quarantined` | `plagueIntensity >= 0.36` | `B.g`: desaturated olive-chalk pallor, street-foot limewash band, dark shuttered windows | Crimson-ochre quarantine cross-beams + bronze herb/sulfur fumigation braziers + pale ochre smoke | Sharp shelter-in-place (`0.15×` outdoor), `"sheltering indoors during the plague"`, shop shuttered |
| 6 | `3` | `disrepair` | `disrepair >= 0.34` | `A.b`: dark rain-streaked grime, heavy creeping olive moss on walls/roofs, dimmed windows, weedy paving | Smaller limestone rubble piles & creeping scrub tufts | Raises natural mortality slightly, lowers wealth; severe disrepair (`>0.72`) shutters shops |
| 7 | `1` | `flourishing` | `prosperity >= 0.42 && integrity >= 0.85` | `B.b`: bright clean limewash, warm terracotta roofs, richer dusk lamps, lush emerald gardens | Gilded gold & Tyrian festive civic banners | Lively outdoor vitality, lowers mortality, pulls positive net migration |
| 8 | `0` | `intact` | Default | Unmodified baseline Tiny Glade gouache | None | Canonical baseline schedule & economy |

### Typical Multi-Year Lifecycles
- **Conflagration / Invasion Arson:** `intact` → `burning` (year $t$) → `ruined` (year $t+1$) → `under_construction` (when treasury/rebuild speed allows) → `intact` / `flourishing`.
- **Pestilence:** `intact` → `quarantined` (active SEIR wave) → low `occupancy` from excess mortality → `disrepair` (post-plague neglect) → `under_construction` → `flourishing` (if a child branch forks an `infinite_money` or `urban_renewal` relief package!).
- **Infinite Treasury Boom:** `disrepair` / `ruined` / older `intact` → `under_construction` (scaffolding + cranes) → `flourishing` (bright limewash + festive banners).

## 2. World-Space GPU Spatial Field Contract (`128 × 128` RGBA8)

- Both `uRealityTexA` and `uRealityTexB` map world XZ coordinates `[-extent, +extent]` via `rUv = clamp((P.xz + uRealityBounds.x) * uRealityBounds.y, 0.004, 0.996)` with `LinearFilter`.
- `uRealityBounds = vec4(extent, 1 / (2 * extent), smokeHaze, fireGlow)`.
- Rasterizer splats each affected standing lot (radius 1 cell) and affected monument (radius 2 cells) using `max` pooling with radial falloff so street paving and neighboring walls naturally pick up fire bounce, soot, lime dust, and war mud.
- On baseline (`isBaseline === true`), `uRealityActive.value = 0` bypasses both texture fetches entirely in GLSL.

## 3. Built-In Counterfactual Presets (`RealityPresetId`)

| Preset ID | Kind | Default Duration | Signature Scientific & Visual Outcome |
|---|---|---|---|
| `enemy_invasion` | `invasion` | `4 yr` | Outer-gate breach pushing inward (`460 m/yr` moderated by garrison defense), front-line arson, barricades/tents/patrols, siege blockade price surge, war deaths & refugee flight |
| `plague_outbreak` | `plague` | `6 yr` | Spatial SEIR epidemic seeded in harbor/poor districts (`R0 ≈ 3.1`, `CFR ≈ 0.34`), quarantine markers & fumigation smoke, 20–40% cumulative mortality, post-plague disrepair, and rising real wages |
| `infinite_money` | `infinite_money` | Permanent | `treasuryMode: 'infinite'`, `inflationMode: 'real_abundance'`; massive scaffolding/crane wave transitioning to flourishing quarters, calm prices, zero stockouts, strong population/GDP growth |
| `infinite_money_hyperinflation` | `infinite_money` | Permanent | `treasuryMode: 'infinite'`, `inflationMode: 'supply_constrained'`; speculative building wave paired with `5–10×` nominal hyperinflation and widening Gini inequality |
| `great_fire` | `fire` | `2 yr` | Auto-targets densest high-fuel urban quarter if `target` omitted; elliptical wind-driven spread, towering 3D flames/embers/smoke → charred ruins → rebuilding |
| `aqueduct_siege_famine` | `famine` | `5 yr` | Harbor/gate cutoffs + aqueduct cut → food security collapse, water/grain price spikes, famine mortality, unrest, disrepair |
| `urban_renewal` | `construction_boom` | `8 yr` | Sustained repair and upgrade wave turning neglected fabric into construction sites and flourishing quarters |
| `civil_unrest` | `unrest` | `3 yr` | Factional rioting concentrated in civic/poor quarters with localized arson, looting, and elevated unrest index |
| `earthquake` | `earthquake` | `1 yr` | Instantaneous height-weighted structural shock collapsing tall insulae and monuments into rubble/disrepair, followed by rebuilding |
| `tiber_flood` | `flood` | `2 yr` | River-proximity & low-elevation inundation damaging riverfront warehouses and quarters |

## 4. Scientific Export & Future UI Integration Surface

All counterfactual tools live on `MusedCitySceneController`:
- `ctrl.realities`: direct access to `RealityEngine` (`listBranches()`, `getLineage()`, `getChildren()`, `addIntervention()`, `removeBranch()`, `simulateTrajectory()`, `exportTree()`, `importTree()`, `exportPanelCSV()`, `exportDistrictPanelCSV()`).
- `ctrl.forkReality(options)` / `ctrl.forkRealityPreset(preset, options)`: create root or nested counterfactual branches.
- `ctrl.setReality(branchId)`: instantaneously switch the live 3D city, shaders, atmosphere, crowd, and economy to any branch (or `'baseline'`).
- `ctrl.compareRealities(treatmentId, controlId?, years?)`: compute year-by-year causal treatment effects (`Δpopulation`, `Δdeaths`, `ΔbuildingCounts`, district-level `CATE` deltas, and peak-crisis summaries).
- `ctrl.lotRealityState(lotIndex)` / `ctrl.siteRealityState(siteId)` / `ctrl.realityVisualStats()`: O(1) live inspection hooks for tooltips, side panels, and telemetry charts when the future counterfactual UI mode is built.
