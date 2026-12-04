---
name: tiny-glade-counterfactual-realities
description: Design, extend, and audit counterfactual reality branching, recursive timeline forks, coupled spatial-temporal urban/demographic/epidemiological/economic shocks, and live 3D visual building/atmosphere states (`under_construction`, `disrepair`, `burning`, `ruined`, `invaded`, `quarantined`, `flourishing`) across Mused historical cities. Use whenever adding or modifying counterfactual scenarios, crisis/boom dynamics, 3D damage/fire/scaffolding/invasion overlays, world-space reality GPU shader fields, comparative urban-science exports, or the future counterfactual branching UI mode.
---

# Tiny Glade Counterfactual Realities & Urban-Science Engine

Fork any historical city at any year into recursive counterfactual realities (enemy invasion, epidemic plague, infinite treasury under real abundance or hyperinflation, great fire, famine/aqueduct cut, civil unrest, earthquake, flood, or custom composable policies), simulate coupled demographic growth/death and neighborhood dynamics deterministically, and reflect every state directly in the live 3D Tiny Glade graphics, crowd behavior, and closed-loop economy — with **zero offline re-baking** and **bit-for-bit unchanged canonical baseline**.

## Core Architecture

```
RealityEngine (realityEngine.ts)  ◄── Serializable Branch Tree (baseline → child → grandchild)
  ├── CitySpatialIndex (lots, floors, fuel density, districts, distance matrix, gates, river mask)
  ├── Composable Interventions (10 InterventionKinds + 10 calibrated RealityPresetIds)
  ├── Coupled Annual Kernel (SEIR epidemiology, invasion fronts, fire spread, demography, economy, lifecycles)
  └── Scientific Analysis API (simulateTrajectory, compareRealities, exportPanelCSV, exportDistrictPanelCSV)
        │
        ├──► RealityVisualLayer (realityVisuals.ts) ──► 3D Painterly Overlays + Dual 128×128 GPU Field Textures
        │      ├── uRealityTexA (R: burning, G: scorchRuin, B: disrepair, A: construction)
        │      ├── uRealityTexB (R: invaded, G: plague, B: prosperity, A: coverage)
        │      └── 10 InstancedMesh Layers (flames, embers, crisis smoke, scaffolding, cranes,
        │          rubble, scrub, wind-fluttering banners, barricades, tents, quarantine markers, invaders)
        │
        ├──► Crowd & LivingRomanWorld (crowd.ts, livingWorld.ts)
        │      └── Mortality headcount scaling, evacuation/sheltering/quarantine/defense behavior,
        │          shuttered shops, supply cutoffs, labor-scarcity real wages, wealth/price multipliers
        │
        └──► MusedCitySceneController (scene.ts)
               └── Instant setReality(branchId), sky/fog/sun smoke-haze & plague-pallor modulation,
                   and lot/site reality state inspection on pick()
```

Read the detailed modeling & shader specification before extending mechanics:
- Coupled urban-science equations, SEIR parameters, building lifecycles, and GPU field channel semantics: [references/urban_science_and_visual_states.md](references/urban_science_and_visual_states.md)

## Non-Negotiable Engineering Contracts

### 1. Strict Baseline Zero-Overhead Identity
- The canonical root branch ID is always `BASELINE_REALITY_ID = 'baseline'` (`parentId: null`) and can never be mutated or deleted.
- When `activeRealityId === 'baseline'` (or `year` precedes a branch's earliest intervention):
  - `cityUniforms.uRealityActive.value` MUST be `0`, with `uRealityTexA`/`uRealityTexB` bound to `NEUTRAL_REALITY_TEX`.
  - All `RealityVisualLayer` `InstancedMesh` counts MUST be `0` and `group.visible === false`.
  - Lighting, fog, sky, crowd kinematics (`crowd.setRealityState(null)`), and `LivingRomanWorld` (`realityMod === undefined`) MUST take the exact unperturbed baseline code path so `city_layout_lock.ts`, `verify_rome_simulation.ts`, and `living_city_quality_gate.ts` remain bit-for-bit identical.

### 2. Strict Causal Consistency & Path-Independent Determinism
- **No causal paradoxes:** Reject any `fork()` where `forkYear < parent.forkYear` (for non-baseline parents) or any intervention where `startYear < forkYear` by throwing loudly.
- **Bit-for-bit pre-fork parent identity:** When stepping a descendant branch at `year < branch.forkYear`, hash per-lot rolls with the **deepest ancestor's seed whose `forkYear <= year`** (`governingSeed`), never the child's own seed. A child forked at year `323` MUST match its parent bit-for-bit at year `322`.
- **Path-independence & replayability:** Evaluating `(branchId, year)` directly or via any scrub sequence MUST yield identical metrics, lot buffers, crowd positions, and economies. `exportTree()` → JSON → `importTree()` on a second session MUST reproduce identical states.

### 3. Urban, Social & Economic Realism (No Cartoon Toggles)
Model every condition as a coupled socio-spatial system rather than an isolated visual filter:
- **Growth & death accounting:** Track `births`, `naturalDeaths`, `plagueDeaths`, `warDeaths`, `fireDeaths`, `famineDeaths`, `disasterDeaths`, `excessDeaths`, `cumulativeExcessDeaths`, `netMigration`, `lifeExpectancy`, and neighborhood-level `DistrictRealityMetrics`.
- **Epidemiology (`plague`):** Run spatial multi-district SEIR diffusion in 4 quarterly sub-steps/year (`gammaStep = 0.22`) weighted by crowding, poverty, sanitation, and quarantine — generating multi-year waves (not single-step burnouts), post-plague depopulation `disrepair`, and historically realistic **labor-scarcity real-wage increases**.
- **Monetary regimes (`infinite_money`):** Always distinguish **`inflationMode: 'real_abundance'`** (boundless imported resources & labor, calm prices, zero stockouts, strong population/GDP growth) from **`inflationMode: 'supply_constrained'`** (unbounded money chasing fixed physical supply → runaway nominal hyperinflation and rising `giniIndex`).
- **Organic building lifecycles (`BuildingCondition`):** Buildings evolve causally across all 8 states (`intact`, `flourishing`, `under_construction`, `disrepair`, `burning`, `ruined`, `invaded`, `quarantined`) with crisp priority resolution: `burning` → `under_construction` → `ruined` → `invaded` → `quarantined` → `disrepair` → `flourishing` → `intact`.

### 4. Baked-World-Safe 3D Graphics & Shader Discipline
- **Zero offline re-baking required:** Never require re-baking Schema v2 city chunks to display counterfactual states. Drive surface transformations through the dual `128×128` world-space `DataTexture`s (`uRealityTexA`, `uRealityTexB`) sampled in `createTinyGladeCityMaterial` and `createTinyGladeGroundMaterial`, paired with runtime `InstancedMesh` overlays in `RealityVisualLayer` placed from `city.lots.f`, `city.sites`, and `invasionFronts`.
- **Stride-parity invariant in instanced thinning:** When thinning thousands of lots by `if (seen++ % stride !== 0) continue`, ALWAYS use a separate post-filter counter (`const k = kept++`) for secondary prop ratios (embers, smoke, cranes, tents, patrolling invaders) — never `seen % 2 === 0`, which skips 100% of secondary spawns whenever `stride` is even!
- **3D overlay grounding & historical anatomy (`realityVisuals.ts`):**
  - Build timber cranes (`buildCraneGeometry`) with a converging A-frame meeting at the apex, grounded twin treadwheel axle stanchions sitting solidly on the sill, and hoist rope anchored directly at the jib tip (never floating drums or disconnected ropes).
  - Extend scaffolding poles (`buildScaffoldingGeometry`) `-0.18 m` below `y = 0` so downhill corners on Roman hills stay grounded, and clamp monument scaffolding spans (`<= 20 m`) so poles never bloat into giant trunks.
  - Build siege tents as rectangular pitched Roman *papilio* tents, quarantine markers as tripod braziers whose fumigation smoke offsets rotate cleanly with `rot`, invaders at natural human scale, and enemy war standards laterally offset `+2.2 m` from barricades (zero skewering!).
- **Three.js geometry merge & headless safety:** Normalize all procedural sub-parts via non-indexed attributes before `mergeGeometries(..., false)` and ensure every texture helper degrades cleanly when `typeof document === 'undefined'` so Node/Bun verification gates run headless.
- **Keep counterfactual controls out of user-facing UI until explicitly requested:** Keep the engine API (`ctrl.forkReality`, `ctrl.forkRealityPreset`, `ctrl.setReality`, `ctrl.compareRealities`, `ctrl.realities.exportTree/importTree`, `ctrl.lotRealityState`, `ctrl.siteRealityState`, `ctrl.realityVisualStats`) framework-agnostic inside `src/worlds/cities/engine/`, expose testing-only triggers via `window.__tgReview`, and assert `0` counterfactual UI labels in the live `/rome` DOM during playtests.

## Mandatory Verification Gates

After any edit to `realityTypes.ts`, `realityEngine.ts`, `realityVisuals.ts`, reality shader blocks in `tinyGladeCityMaterials.ts`, or reality hooks in `crowd.ts` / `livingWorld.ts` / `scene.ts`, run sequentially and require exit code `0`:

```bash
pnpm exec tsc --noEmit
pnpm exec eslint src/worlds/cities/engine/realityTypes.ts src/worlds/cities/engine/realityEngine.ts src/worlds/cities/engine/realityVisuals.ts src/worlds/cities/engine/materials.ts src/worlds/cities/engine/livingWorld.ts src/worlds/cities/engine/crowd.ts src/worlds/cities/engine/scene.ts src/worlds/cities/engine/index.ts src/art-db/materials/tinyGladeCityMaterials.ts scripts/verify_reality_branches.ts --max-warnings=0
bun scripts/verify_reality_branches.ts
bun .agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts
bun scripts/verify_rome_simulation.ts
```

### Gate Failure Remediation Map

| Symptom / Failure | Likely Root Cause | Required Fix |
|---|---|---|
| Child branch diverges from parent before `forkYear` | Lot RNG hashed `branch.seed` instead of ancestor's `governingSeed`, or intervention allowed `startYear < forkYear` | Resolve `governingSeed` from deepest lineage node with `forkYear <= year`; enforce `startYear >= forkYear` in `fork()` / `addIntervention()` |
| Plague peaks and dies out in 1 year | Quarterly `gammaStep` too large (`> 0.35`) causing single-year herd-immunity burnout | Keep quarterly `gammaStep ≈ 0.20–0.25` with spatial neighbor coupling (`exp(-dist / 900)`) |
| Secondary 3D overlays (invaders, cranes, embers, tents) drop to 0 on large cities | Modulo parity checked `seen % k` after `if (seen++ % stride !== 0) continue` | Track a dedicated `kept` counter incremented only for accepted lots and test `kept % k` |
| Baseline fog, sun, crowd, or shaders drift after switching branches | `setReality('baseline')` left `uRealityActive = 1` or skipped `crowd.setRealityState(null)` | Reset `uRealityActive = 0`, rebind `NEUTRAL_REALITY_TEX`, zero all overlay counts, and bypass atmosphere lerps when `isBaseline` |
| Shader compile error on water/prop materials | Unscoped `edit_file` target matched identical uniform/fragment snippets across multiple materials | Always check `rg -n uRealityActive src/art-db/materials/tinyGladeCityMaterials.ts` so only building and ground shaders sample `uRealityTexA/B` |
