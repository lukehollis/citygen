---
name: tiny-glade-city-generation
description: Master orchestrator for generating historically grounded, time-evolving, offline-baked Tiny Glade-style procedural 3D cities with dense connected districts, realistic vernacular architecture, organic landscapes, rich street/building/room stories, and multi-era visual verification. Use when creating a new historical city from scratch or modifying procedural towns, districts, streets, urban fabric, terrain, countryside, or city pipelines.
---

# Tiny Glade Procedural City Generation

Build a connected, historically grounded, time-evolving inhabited city — never isolated asset previews, floating boxes on green turf, or runtime-regenerated browser worlds.

## Companion Skill Suite

Execute a full historical city in sequence by loading each specialized companion skill at its phase:

| Phase | Skill | Responsibility |
|---|---|---|
| 1. Research | `tiny-glade-historical-autoresearch` | Archaeological dossier, period comparanda, anachronism blacklist, primary map grounding |
| 2. Architecture & Art | `tiny-glade-environments`, `tiny-glade-blender-kit`, `tiny-glade-threejs-shaders`, `tiny-glade-foliage-ivy-and-meadow`, `tiny-glade-roblox-characters` | Vernacular blueprints, real openings, plaster/roof shaders, 3D foliage/ivy, R15 actors |
| 3. City Fabric (this skill) | `tiny-glade-city-generation` | Plan JSON, topography/hydrology, layout lock, contiguous urban blocks, detail streaming |
| 4. Visual Realism & Fixes | `tiny-glade-city-quality-passes` | Temporal obstacle hygiene, wall-chain stitching, suburban belts vs *Disabitato*, organic *Horti*/fields, canopy clearance, `O(1)` spatial indexing |
| 5. Atlas & Stories | `tiny-glade-city-atlas-and-stories` | Multi-nucleus merging villages, guild quarters, protected parks, era-accurate street/building/floor-by-floor room narratives, decluttered labels |
| 6. Offline Baking | `tiny-glade-city-baked-worlds` | Schema v2 quantized binary bundles, palette-indexed chunk solids, double-gzip-proof API routes, `bakedOnly: true` client + UTC clock sync |
| 7. Counterfactual Realities | `tiny-glade-counterfactual-realities` | Recursive timeline forks (`baseline` → invasion, plague, infinite money, fire, famine, renewal), coupled urban/SEIR/demographic dynamics, live 3D visual states & GPU spatial fields (zero re-baking) |
| 8. Multi-Era QA | `tiny-glade-city-browser-audit` | Deterministic spatial/simulation gates, parallel `flash` browser audits per era, defect closure loop |
| 9. Living Society & Sync | `tiny-glade-living-city-society` | UTC lockstep crowds, seasonal calendars (*Nundinae*, *Ludi*, *Mare Clausum*), closed-loop economies, bidirectional social graphs, 3D clustering, carried props, sanitized district rumors, and 8-gate automated audit |
| 9b. NPC Inner Lives | `tiny-glade-npc-inner-lives` | Stochastic Semi-Markov micro-behavior chains, innate temperaments & circadian homeostatic drives, `UrbanAffordanceIndex` over baked 3D props (benches, dining, fountains, stalls, notices, shrines), 3–5 person turn-taking social circles, full GLB/R15 animation mapping (sit/eat/sleep/pray/cheer/dally), inner-life HUD & AI grounding, and 6-check anti-drone audit |
| 10. Navmesh & Grounding | `tiny-glade-city-navmesh-and-grounding` | Offline-baked `WalkSurfaceData`/`WalkSurfaceIndex` (Schema v2), Recast-style headroom solver, decomposed arches/porticoes, BFS plaza navmesh & bridge crossings, 24 m `roadQuadCells` spatial grid, and baked triangle-vs-NPC grounding gate |
| 11. Art Direction & Visual Gate | `tiny-glade-city-art-direction` | The reference read, the detail ladder (what must read on foot, from the street, across a district, from the air), weathering grammar, street/square/forum/ruin/hut/monument/countryside assemblage rules, anti-pattern catalogue, and the hard art gate (surface audit, 32 review stations across walk/street/district/city/dusk/night, pixel gate, scored reference review) |
| 12. Capsules & Launch Assets | `tiny-glade-mused-capsules` | Roblox-inspired high-CTR 16:9 capsules, 1:1 icons, lapidary titled `1200×630` OpenGraph cards, 160px light/dark squint-test review, web-fast rollover GIF/WebP/MP4 sequencing, Next.js 16 `basePath` metadata wiring, and verified `mused23`/`struct26` deployment |

For the step-by-step greenfield city blueprint (Constantinople, Kyoto, Tenochtitlan, Alexandria, Florence, Baghdad, London, etc.), see [references/end_to_end_city_checklist.md](references/end_to_end_city_checklist.md).

## End-to-End Build Workflow

```
City Build Progress:
- [ ] Phase 1: Historical autoresearch dossier + era timeline + topography & river plan JSON
- [ ] Phase 2: Monument & street placement + layout lock green (`city_layout_lock.ts`)
- [ ] Phase 3: Contiguous district fabric, vernacular blueprints, ground surfaces & props
- [ ] Phase 4: All 5 visual quality & anti-artifact passes (`tiny-glade-city-quality-passes`)
- [ ] Phase 5: Time-evolving Urban Atlas, guild trades & canonical street/lot/room stories (`tiny-glade-city-atlas-and-stories`)
- [ ] Phase 6: Offline Schema v2 canonical baking, SHA-256 verification & `bakedOnly: true` routes (`tiny-glade-city-baked-worlds`)
- [ ] Phase 7: Deterministic gates + parallel multi-era browser visual audit (`tiny-glade-city-browser-audit`)
- [ ] Phase 8: Networked living society, era-authentic economy, calendar, 3D social clustering & 8-gate quality audit (`tiny-glade-living-city-society`)
- [ ] Phase 8b: Stochastic NPC inner lives, 3D urban furniture affordances, multi-person social circles, expressive GLB/R15 postures & anti-drone audit (`tiny-glade-npc-inner-lives`)
- [ ] Phase 9: Art direction pass: surface audit, review stations, pixel gate & scored reference review against the Tiny Glade frames (`tiny-glade-city-art-direction`)
```

## Hard Visual & Structural Rules

- **The look is gated, not assumed, and the bar is the reference frames**: every change to surfaces, light, paving, planting, props on streets and squares, ruins or countryside passes the art gate and the scored reference review of `tiny-glade-city-art-direction` (built from pieces at every distance, wear placed by cause, quiet related colour, clean street and square assemblage). Its limits are the references' own measurements, not what the city reached last time; a miss is fixed or carried as a dated, described debt under a ceiling that only comes down; a new city or era is not done until it has stations at walking distance, street, district and city distance and at dusk, each read at full size with its three worst things named. A generator or blueprint added for one building type must not become the only one a culture has: count what each lot gets (the surface audit does) before calling a quarter built.
- **Contiguous urban fabric**: Buildings form connected blocks, shared party-wall planes, courtyards, alleys, and squares — never repeated standalone boxes on universal green turf. Dense classical frontage uses deep connected runs (`isInsulaFabric` / `stripStreets` with `insulaBlockDepth`), not shallow independent towers.
- **Massing before ornament**: Vary interlocking wings, stepped attics, courtyards, lightwells, terraces, and supported roof-height changes before adding props.
- **Real apertures**: Split masonry into piers and spandrels around true openings via `src/art-db/kit/windowedWall.ts`; never paint dark rectangles onto intact walls or combine authored openings with uncoordinated shader windows on the same face.
- **Explicit hydrology**: Read the plan's schema and aliases explicitly (`waterBodyWidth`); never silently replace an authored river or street width with a default. All sections of one named water body share one pre-carve elevation (`sharedRiverLevel`) and a joined surface, including island channels. Raised islands (`plan.land`) carve exclusions into `wetAt(p)` and line banks with stone revetments.
- **Separate street generation & rendering gates**: No street quad, footway, curb, or avenue tree may overlap a standing monument, building, wall without a gate, water, or protected green obstacle. Test complete quad footprints against dated obstacles (`clearStreets` / `clearLine`), not center points alone.
- **Foot contact**: Residents' feet meet the actual rendered ground, raised travertine paving, portico floor, bridge deck, plinth, or interior floor elevation via the canonical baked `WalkSurfaceIndex` (`tiny-glade-city-navmesh-and-grounding`). Audit foot contact both programmatically (`audit_baked_npc_grounding.ts`) and at pedestrian distance in the browser, and never hide legs to disguise clipping.
- **Structural LOD preservation**: Shop piers, major openings, balcony decks, primary brackets, eave fascia, roof silhouettes, and vents remain in structural meshes. Stream fine detail (`detail: true` solids: balusters, blossoms, stakes, raised cobbles, shutters) by camera focus instead of deleting load-bearing geometry at distance.
- **Typed ground construction**: Packed earth, gravel, basalt, cobbles, flagstones, planted soil, cultivated field, and sand (`GroundSurface` enum `0..10`) are distinct materials sent `flat` to the fragment shader — never interchangeable tints or interpolated IDs (interpolated IDs outline every field). Packed earth is the urban default; reserve continuous paving for plazas, markets, thresholds, and major streets.
- **No grid boxes or barcode fields**: Warp landscape and greenery boundaries organically, blend verges with feathered transitions (`coverPoly(..., { feather })`, `coverDisc`), suppress isolated tufts in doorways and plazas, and never cover the countryside in uniform rectangular farm grids, stone wireframe paddocks, global-rotation shader swirls, or aerial barcode crop lines (see `tiny-glade-city-quality-passes`).
- **Physically grounded ruins, sculpted monument details & transition-year lockstep**: Never preserve elevated thin slabs/beams (`h < 1.2 && y > gY + 1.45`), perishable roofs/timber/cloth, or decapitated bronze statues in `ruinify()`; keep living monument trees (with layered organic dome canopies, never faceted 8-sided cones) intact, enforce an iterative strictly-lower (`b.y < s.y - 0.04`) DAG load-bearing support pass (`floatingRuinSolids === 0`), sculpt equestrian/standing statues with tapered/chamfered proportions (`detail: true`), synchronize successor houses to `life.begun = life.from = free.begun`, and cull `rise < 0.02` in `LIFE_VERTEX` so milestone years never show squashed zero-height pancake neighborhoods.
- **Regional hinterland, extramural settlements & far-back vistas (`campagna.ts`)**: A historical city does NOT end at its walls. Author a single shared `RegionalLandscape` (`createRegionalLandscape`) defining named forested regions, golden arable farming plains, hillside olive/vineyard belts, pastures/marshes, era-evolving land cover (`campagnaEraProfile(year)`), continuing regional rivers/sea, dated trunk highways radiating unbroken from city gates across `Ground` (raised *agger* embankments + ray-AABB edge clipping) and `farLand` (3D ribbon meshes, `base = 2`), real extramural suburbs/bridgehead villages/pilgrimage *borghi*/villas/*casali* (`buildExtramuralFeatures`), real 3D distant neighboring cities (`buildDistantCitiesMesh`, `base = 1`), and sculpted outer hills/mountains + crater lakes (`base = 3`) synced across both the main 3D scene and Time Machine (`timeMachineScene.ts`). Keep volumetric clouds above mountain horizons (`y >= 1680 m`), push horizon mountain silhouettes beyond `farLand`, and label surrounding villages, nearby cities, forests, farming plains, and trunk roads cleanly on zoomed-out views.

## Shared Engine Contracts

- **Single source of truth**: Use `CityPlan`, `DistrictCtx`, `Ground`, `StreetLine`, `Solid`, `CityUrbanAtlas`, and Central Art DB registries (`tinyGladeArtDB`). Never invent a parallel coordinate system.
- **Vernacular quality gate**: `src/art-db/quality/romanVernacularQuality.ts` (`assertRomanVernacularQuality`) validates emitted geometry and filters blueprints by `eraSpan` against each building's actual construction year. Fix failing generators; never weaken the gate.
- **Dual-layer timed ground**: `GroundSurface` and `GroundCover` in `src/worlds/cities/engine/land.ts` hold a permanent base plus two timed overlays (`c1/s1/l1`, `c2/s2/l2`) with priority resolution. Preserve both lifetime layers.
- **Bounded ground relief**: `groundReliefForChunk` in `src/worlds/cities/engine/groundRelief.ts` builds irregular raised stones only inside a quantized focus patch. Never allocate citywide stone relief at startup.
- **Historical props & urban planting**:
  - `placeProps` (`src/worlds/cities/engine/props.ts`) enforces terrain, obstacle, date, clearance, and `PropPolicy` checks; match shop goods to each lot's active trade and keep parks/horti/cemeteries strictly free of commercial props.
  - `placeUrbanPlanting` (`src/worlds/cities/engine/planting.ts`) clusters instanced foliage (`foliage: true`, `aGlow = -1`) at measured exposed wall feet, corners, curbs, and light courts (`HouseOutput.walls`), never across doors, shopfronts, or party walls.
  - Blueprints request plants through `TgCityKit.plant(kind, u, v, y, turn, scale)` (`TG_PLANT_SINK` keeps only accepted blueprints; prop yaw is `-(p.rot + turn)`).
  - Harbour monuments exporting `MonumentBlueprint.quay(L, W, H)` govern crane/cargo/ship placement on that deck rather than generic jetties.
- **Deterministic RNG isolation**: Never draw new blueprint detail from the shared district `k.rng` stream (it shifts every subsequent lot). Key new variation on deterministic position hashes (`cellNoise` / `hashString`).
- **Deterministic living crowd & interiors**:
  - `buildDailyPlan` (`src/worlds/cities/engine/dayPlan.ts`) gives every resident a gap-free 24-hour itinerary entering real labeled interior rooms; bind hero R15 actors via `setHeroAgents` with zero duplicate bodies.
  - `src/worlds/cities/engine/interiors.ts` + `interiorLibrary.ts` lazily build floor-by-floor interiors on demand (`validateRomanInterior` passes with 0 errors), render one cutaway floor at a time (rear/side walls tall, front/left walls low), target upper-floor cameras to absolute floor `y`, restore exterior on close, and dispose all interior geometries.
- **Counterfactual reality branching & live 3D visual states (`tiny-glade-counterfactual-realities`)**:
  - `RealityEngine` (`realityEngine.ts`) + `RealityVisualLayer` (`realityVisuals.ts`) overlay recursive counterfactual branches (`invasion`, `plague`, `infinite_money`, `fire`, `famine`, `construction_boom`, `unrest`, `earthquake`, `flood`, `policy`) onto both freshly generated and offline-baked (`bakedOnly: true`) cities via dual `128×128` world-space GPU field textures (`uRealityTexA/B`) and instanced 3D overlays (flames, embers, crisis smoke, scaffolding, cranes, rubble, scrub, banners, barricades, tents, quarantine markers, patrolling invaders).
  - Keep `'baseline'` 100% zero-overhead (`uRealityActive = 0`, 0 overlay instances) and verify with `bun scripts/verify_reality_branches.ts`.

## Surface, Shader & Detail Streaming Contracts

- **Weathered plaster & graded roofs**: Vernacular walls with real openings use `SURF.plaster` (`limewash`, `tufaRender`, `overBrick`) with explicit `Surface.corners` flags (end strips only, never jambs); never paint a vernacular wall `SURF.plain`. Roofs (`SURF.roof`) store eave height in `base` and rise in `surf.b`, filter tile columns/courses per axis, and fade tile relief before color to prevent distant grain.
- **Period roof vents**: Pre-medieval classical Mediterranean houses use ridge smoke vents (`TgCityKit.roofSmokeVent`), not medieval chimney stacks (except bakeries, forges, fulleries, and bath flues).
- **Relief by shading, not vertex displacement**: `RELIEF_SHADING` steepens ground normals and applies altitude tinting without moving heights, landmarks, or lots.
- **Volumetric sky**: Cloud bodies use instanced lobes lit as one volume (`cumulusLobes` in `sky.ts`), reserving cards only for far horizon rings and high thin cirrus.
- **Chunked detail streaming (`CHUNK = 320 m`)**:
  - Keep `far` hulls separate from `near` structure and `detailSolids`.
  - Stream at most **1 architectural** and **1 ground-relief** detail chunk per frame, filtered to focus radius `min(110, 36 + focusDistance * 0.25)`, cached by quantized focus key, and immediately disposing replaced `BufferGeometry`.
  - Cull buildings and trees by both camera-to-focus distance and camera altitude so low oblique views never clip the city; enforce a finite max zoom distance.
  - In production browser views, load **offline-baked** canonical eras (`bakedOnly: true`) and lazy-stream per-chunk `chunks/<i_j>.bin` detail payloads over HTTP (see `tiny-glade-city-baked-worlds`).

## Monument & Street Layout Lock

Every city plan maintains a locked placement file at `public/worlds/cities/plans/<city>.layout-lock.json`. Keep it green across all engine, blueprint, and art changes:

```bash
bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city <slug>
bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city <slug> --until 476
```

- Fails when:
  1. Any two contemporaneous landmarks, **linear landmarks (`aqueduct`, `bridge`, `mole`, `stoa`)**, or **city walls (`plan.walls`, minus open `GATE_GAP` gate portals)** overlap above ground (`> groundY + 1.2 m`) beyond `max(12 m², 1.5% of smaller footprint)` unless explicitly justified under `allow` with a `max_m2` ceiling and historical citation. Never limit overlap checks to `city.sites` alone — linear aqueducts/bridges and fortification walls are NOT in `city.sites` and WILL silently slice straight through temples, porticoes, barracks, and bridges unless rasterized and checked together!
  2. Any documented street (`plan.streets`) loses `> 3 m` to a monument, un-gated wall, or un-bridged water unless listed under `enters`. Double-archway gates (e.g., Porta Maggiore carrying both Via Praenestina and Via Labicana) and river-wall bridgeheads (Pons Aelius, Pons Neronianus) MUST declare explicit gates on `plan.walls`.
  3. Any landmark's center (`> 0.5 m`), axis (`> 0.5°`), or dimensions (`> 0.5 m`) drift from the lock.
- Builder & plan hygiene rule:
  - Every landmark shard stays inside its assigned `Placed` box (`p.c`, `p.L` along `p.rot`, `p.W` across); `WIDE_FRONT` types (civic basilicas, porticoes, palaces) rotate side-entered unless `entrance: "end"`.
  - Audit OSM-imported wall and aqueduct polylines for **reversed/self-crossing segments** (e.g., reversed Castra Praetoria perimeter vertices) and verify wall end-dates (`to`) match historical demolition/overbuilding (e.g., ending the Servian Wall circuit when Trajanic/imperial monuments replace it).
- Archaeological outlines: Excavated OSM footprints are often partial — anchor monuments to surviving architectural axes (temple podium, column line) rather than blindly fitting an oriented box around a partial ruin.
- Walls & gates: Walls open `GATE_GAP = 9 m` visually and `GATE_PASSAGE = 14 m` in obstacles at every gate; documented roads cross through gates, under arches/aqueducts, and across bridges (`STREET_PASSES`). River harbour jetties extend at most `20%` (`open * 0.2`) across the river channel.
- Only run `--update` after a deliberate, evidence-documented placement change — never to silence an overlap.

## Plan-View Fabric Audit

Generate north-up SVG/PNG plan overlays and check quantitative urban fabric gates:

```bash
bun .agents/skills/tiny-glade-city-generation/scripts/city_plan_audit.ts \
  --city <slug> --year 320 \
  --view core=0,0,700 --view quarter=380,-300,420 \
  --out scratch/plan-audit
```

Hard gates enforced by `city_plan_audit.ts`:
- `lotsInCarriageway == 0`
- `lotsOnLandmarks == 0`
- `streetMetresThroughLandmarks == 0`
- `isolatedPct <= 12%` (dense urban eras)
- `attachedPct >= 60%` (shared party-wall dense quarters)
- `denseQuarterCoverage >= 0.42`

## Fail-Loud & Tooling Policy

- Use `pnpm` / `bun` for JS/TS and `uv` for Python scripts (**zero `try`/`except` in Python**).
- Never use mock/fake data or silent fallbacks (e.g., never fall back from missing baked assets to client-side generation). Fail loudly so defects surface immediately.
- Never accept a city solely because TypeScript compiles or builds: complete all deterministic gates, offline bake verification, and multi-era live browser audits (`tiny-glade-city-browser-audit`).
