<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Living Historical City & Society Contracts

When modifying procedural crowds, NPC day plans, social graphs, inventories, calendars, shop economies, carried 3D props, resident AI personas, or `/api/rome/world-clock`, read `.agents/skills/tiny-glade-living-city-society/SKILL.md` first and enforce these invariants:

- **UTC lockstep & path-independence:** Derive NPC positions, schedules, inventories, and social graphs deterministically from `(year, worldDayIndex, worldHour, agentSeed)`. Never accumulate position from `dt`, never branch on `prevYear`, and compute Phase A→B `arriveSec` strictly from pure endpoint geometry (never `route.totalLen`).
- **Strict historical non-anachronism:** Iron Age (`< -625 BCE`) uses pure pastoral barter with zero coins, baths, strigils, *annona*, *sportula*, bankers, or *salutatio*; classical public *thermae* and *annona* end at `537 CE`; Medieval Rome (`>= 550 CE`) uses *denari/soldi/lire*, *Arti* guilds, *Rione* wards, and Colonna/Orsini/Papal/Commune factions with zero classical baths or Circus factions.
- **Three.js prop geometry merging:** Always normalize sub-parts via `(g.index ? g.toNonIndexed() : g)` before `mergeGeometries(..., false)` and throw loudly on `null` so mixed indexed (`CylinderGeometry`/`BoxGeometry`) and non-indexed (`IcosahedronGeometry`) primitives never silently fail.
- **Zero-PII shared presence & Next.js 16 routes:** Dynamic API routes must call `await connection()` from `'next/server'`; shared district rumors must pass through `buildSanitizedDistrictRumor` (closed topic-template classifier, bounded ring buffer, short TTL, zero raw user text).
- **Mandatory verification gates (run sequentially, exit 0):**
  1. `pnpm exec tsc --noEmit`, `pnpm exec tsc -p .agents/skills/tiny-glade-living-city-society/scripts/tsconfig.json --noEmit`, and `pnpm exec eslint <touched-files> --max-warnings=0`.
  2. `bun .agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts` (7-gate multi-era lockstep, calendar/seasonality, non-anachronism, closed-loop economy, 3D clustering, velocity, and API audit).
  3. `bun scripts/verify_rome_simulation.ts` (full interior, room-evolution, and generational genealogy regression check).

## Counterfactual Reality Branching & 3D Urban States Contracts

When modifying counterfactual reality branching (`realityTypes.ts`, `realityEngine.ts`, `realityVisuals.ts`), world-space reality shader channels (`tinyGladeCityMaterials.ts`, `materials.ts`), or reality-coupled crowd/economy/atmosphere behavior (`crowd.ts`, `livingWorld.ts`, `scene.ts`), read `.agents/skills/tiny-glade-counterfactual-realities/SKILL.md` first and enforce these invariants:

- **Zero-overhead canonical baseline:** On `'baseline'` (or before a branch's earliest intervention), keep `uRealityActive === 0`, bind `NEUTRAL_REALITY_TEX`, zero all `RealityVisualLayer` instance counts, and run the unmodified lighting/fog/crowd/economy path.
- **Strict causal consistency across nested forks:** Reject `forkYear < parent.forkYear` and `startYear < forkYear`. When stepping any child branch for years prior to its `forkYear`, seed per-lot rolls from the deepest ancestor with `forkYear <= year` (`governingSeed`) so pre-fork history is bit-for-bit identical to the parent.
- **Coupled urban/social science & 3D state fidelity:** Model all 8 building conditions (`intact`, `flourishing`, `under_construction`, `disrepair`, `burning`, `ruined`, `invaded`, `quarantined`), cause-specific growth/death accounting, spatial quarterly SEIR waves, and monetary regime contrasts (`real_abundance` vs `supply_constrained` infinite money) reflected live via dual `128×128` GPU field textures + instanced 3D overlays with **zero offline re-baking** (use post-filter `kept` counters for secondary instanced props to avoid stride-parity skips).
- **Mandatory counterfactual gate:** Run `bun scripts/verify_reality_branches.ts` sequentially alongside `pnpm exec tsc --noEmit`, `pnpm exec eslint <touched-files> --max-warnings=0`, `living_city_quality_gate.ts`, and `verify_rome_simulation.ts` (exit 0).

## Procedural City Generation, Quality Passes & Canonical Offline Baking Contracts

When building a new historical city or modifying `src/worlds/cities/engine/` (`generate.ts`, `land.ts`, `urbanAtlas.ts`, `stories.ts`, `interiors.ts`, `interiorEvolution.ts`, `places.ts`, `demographics.ts`, `bakedCity.ts`, `scene.ts`), `scripts/bake_city_worlds.ts`, or `/api/<city>/world/*`, read `.agents/skills/tiny-glade-city-generation/SKILL.md` and its companion skills (`tiny-glade-city-quality-passes`, `tiny-glade-city-atlas-and-stories`, `tiny-glade-city-baked-worlds`, `tiny-glade-city-browser-audit`) and enforce these non-negotiable contracts:

- **Canonical offline-baked worlds (`bakedOnly: true`):** Users must NEVER run procedural city generation in the browser. Bake all eras offline via `pnpm bake:rome && pnpm bake:rome:verify` (Schema v2 quantized `MeshData` + palette-indexed binary `Solid[]` chunk streams + `hydrateLifeTable`), serve pre-compressed `.gz` assets as `application/octet-stream` + `X-Baked-Encoding: gzip` (never `Content-Encoding: gzip`, which Next.js double-gzips), decode via `0x1f 0x8b` sniffing + `DecompressionStream('gzip')`, and fail loudly (`HTTP 503`) if unbaked.
- **5 mandatory visual quality passes:**
  1. Guard all 6 obstacle pools with `inWindow()` so expired features never leave ghost holes.
  2. Stitch river-split walls (`<= 650 m`) and populate intra-mural suburban villa belts (`>= 24 m` wall setback, `>= 16 m` park/monument clearance) ONLY during peak classical eras — disable suburban infill in post-collapse *Disabitato* eras.
  3. Keep landscapes organic: use `organicPoly` + woodland-glade clustering on parks/*Horti* (exact boundaries on walled precincts), 16-vertex squircle `fieldPoly` with all-edge smoothNoise feathering, **NEVER** emit raised solid `box` planks for grain `kind === 'field'` (restrict `rows()` to broken elliptically-masked `vineyard` trellises in non-prehistoric eras), and use meadow-base + `coverDisc` pads for prehistoric, suburban, and sparse medieval (`density <= 0.42`) districts.
  4. Enforce both the 13-point species-aware `canopyRadiusOf()` obstacle check AND rotated-box `lotIndex.near()` trunk clearance so `wildTreesInBuildings === 0`.
  5. Maintain `O(1)` spatial hash grids (`Obstacles`, `atlasIndexCache`, `stGrid`, `houseGrid`, `riverCells`/`builtIndex`) — never `O(S²)` scans.
- **Era-authentic Urban Atlas, stories & demographics:** Every street, building, and room carries a deterministic baked narrative free of cross-era anachronisms: dedicated prehistoric hut interiors (`hut_hearth` + `hut_storage`), medieval *Bottega*/*Forno*/*Osteria*/*Sala*/*Cucina*/*Cantina*/*Scala* rooms and lanes (`>= 600 CE`), active-era ground-floor shop synchronization with the building's trade/keeper/ledger, plain-language trade & room role pills (zero raw trade IDs, zero verbatim zone/street duplication, zero premature monument labels on multi-phase zones), and coherent demographics (no consuls in plebeian flats; masculine Latin `-ius` declension on male citizens).
- **Mandatory verification & closure loop (exit 0):**
  1. `pnpm exec tsc --noEmit` & `pnpm exec eslint <touched-files> --max-warnings=0`.
  2. `bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city rome --until 1419`.
  3. `bun .agents/skills/tiny-glade-city-quality-passes/scripts/spatial_quality_audit.ts --city rome --years -700,320,1100 --max-buildings 26000` (`badFloats: 0`, `parkIntrusions: 0`, `wildTreesInBuildings: 0`, `ghostHoles: []`).
  4. `pnpm bake:rome && pnpm bake:rome:verify`, production build (`pnpm exec next build --webpack`), and parallel multi-era `flash` browser visual/story audit (`tiny-glade-city-browser-audit`).

## Regional Hinterland, Extramural Suburbs & Far-Back View Contracts

When modifying regional countryside ecology, extramural settlements, continuing highways, outer terrain/mountains, `farLand`, far-back cartographic labels, or Time Machine (`campagna.ts`, `romanTerrain.ts`, `land.ts`, `generate.ts`, `sky.ts`, `scene.ts`, `tinyGladeCityMaterials.ts`, `timeMachineScene.ts`), enforce these invariants:

- **Single source of truth & era-evolving regional ecology (`campagna.ts`):** Define named macro forests, golden agricultural plains, hillside olive/vineyard belts, pastures, marshes, continuing rivers, dated trunk highways, extramural settlements/bridges/villas, and distant 3D cities once in `createRegionalLandscape()` (with a clean generic fallback for non-Rome cities) and share it across `Ground`, `farLand`, `urbanAtlas`, and Time Machine. Evolve ecology smoothly by year (`campagnaEraProfile(year)`): primeval woodlands/marshes in prehistoric eras (`farming <= 0.14`) → cleared golden grain plains, vineyard hills, and sprawling *suburbium* at classical/imperial peak → regrown forests, pastoral meadows, and fortified *borghi*/*casali*/*torri* in medieval eras.
- **Zero-swirl Voronoi fields & linear-space `Ground`↔`farLand` continuity:**
  - **NEVER** rotate global world coordinates `g` by a spatially varying noise angle (`angle = gnoise(...)`) — it produces concentric bullseye swirl distortions! Use a **constant basis** + jittered Voronoi polygonal cells (`gpavingEdgeInfo` / `fvor`) with per-cell furrow rotation strictly around cell-local coordinates `plotRel`.
  - Match `farLand` shader forest/crop colors in **linear space** (`flin(...)`) directly to `Ground`'s 3D canopy & field luminance so the `±extent` seam disappears completely; feather outer 3D woodland density gently across the outermost `~280 m`.
- **Adaptive area-normalized woodland tree budgeting:** Sort countryside parcels by radial rings + deterministic spatial hash (never a raw `u/v` linear scan, which leaves whole quadrants bald), allocate `>= 84%` of countryside trees (`maxTrees >= 46,000`) to woodland/orchard parcels first, and compute `woodlandDensityScale = clamp((woodlandCap * 0.94) / estWoodTrees, 0.24, 1.0)` so every named forest out to `±extent` carries continuous lush 3D canopy.
- **Unbroken roads, extramural settlements & 3D `farLand` features:**
  - Clip near-ground continuing highways against `±extent` using **directional ray-AABB exit** (`dx > 0 ? extent : -extent`, never sign of endpoint `p[0] > 0`), lift outer/regional road `flatQuads` onto raised crowned embankments (*agger* with outward-wound side skirts so slopes never cause dotted terrain clipping), and use soft organic `hedge`/`fence-wattle` (zero harsh white stone wireframe boxes).
  - Never paint narrow rivers or trunk roads purely via coarse `farLand` vertex attributes (causes sawtooth edges and dotted beads). Merge continuous 3D ribbon meshes into `farLand` tagged via `m.surface = { k: 0, base: 1.0 | 2.0 | 3.0 }` (`base = 1` real 3D distant cities/walls/harbors, `base = 2` unbroken highways, `base = 3` gleaming rivers & crater lakes), reserving vertex `surf.z` strictly for broad seas; call `farGeo.computeVertexNormals()` before rendering.
  - Keep outer terrain relief (`r > 2350 m`) strictly masked outside the urban core so `layout-lock.json` stays untouched, raise volumetric `cumulusLobes` above mountain horizons (`y >= 1680 m`, hidden at `camY >= 1450 m`), and push `makeDistantHills` beyond `farLand` (`>= 42 km`).
- **Far-back cartographic labels & Time Machine parity:** Populate `urbanAtlas` with the 6 regional categories (`suburb_village`, `nearby_city`, `forest_region`, `farm_region`, `consular_road`, `river_hill`), render **era-aware `ph.label`** (zero anachronistic classical vineyards or medieval names in the wrong era), keep `isProtectedGreen` strictly limited to urban greens, enforce category quotas + HUD-safe margins (including pill half-widths on Time Machine readout/chronicle cards), and verify far-back views across prehistoric, peak, medieval, and Time Machine eras.



