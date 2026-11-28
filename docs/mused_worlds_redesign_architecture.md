# Mused Historical Worlds Redesign — *Tiny Glade* × Roblox R15 Multi-Culture Engine Architecture

This document specifies the unified Three.js / WebGL2 architecture uniting all **26 Mused historical simulation worlds** — **4 Historical Farms**, **11 Featured Historical Cities**, and **11 Historical Factory & Supply-Chain Simulators** — inside one shared ***Tiny Glade* × Roblox R15 Multi-Culture Game Engine** (`src/engine/`).

---

## 1. High-Level Directory & Subsystem Topology

```mermaid
flowchart TD
  subgraph Engine["src/engine/ (Shared Multi-Culture Engine)"]
    CT["types/cultureTheme.ts<br/>17 CultureThemeSpec Profiles + 26-World Resolver"]
    RND["rendering/index.ts<br/>Sky/Cumulus + Volumetrics + Plum Contact-AO PostFX"]
    BLD["architecture/tinyGladeBuildingKit.ts<br/>createCulturalBuildingMesh (9 Roof Styles, 1-2 Draw Calls)"]
    CHR["characters/index.ts<br/>Roblox R15 × Tiny Glade Cultural Role Adapter"]
    ANM["animals/index.ts<br/>getCultureAnimalRoster + Anachronism Gate"]
    FLR["flora/index.ts<br/>getCultureFloraProfile + Columbian-Exchange Gate"]
    NAV["ai/navGrid.ts<br/>Binary-Heap A* NavGrid + Right-Hand Sidestep + Gate Mutex"]
  end

  subgraph HeroScene["src/scene/ (Hero Roman Villa Rustica Benchmark)"]
    SKY["skyAndLighting.ts / volumetricLight.ts / postprocessing.ts"]
    RIG["romanCharacterRig.ts / romanVillagers.ts"]
    BIO["foliageAndTerrain.ts / romanCropFields.ts / romanFarmAnimals.ts / woodlandFauna.ts"]
  end

  subgraph Worlds["src/worlds/ (26 Playable Historical Worlds)"]
    FARMS["src/worlds/farms/<br/>4 C.I.V.S. Historical Farms"]
    CITIES["src/worlds/cities/<br/>11 Featured Historical Cities"]
    FACTORIES["src/worlds/factories/<br/>11 Supply-Chain & Factory Simulators"]
  end

  HeroScene --> Engine
  Engine --> FARMS
  Engine --> CITIES
  Engine --> FACTORIES
```

| Directory | Responsibility & Boundaries |
| :--- | :--- |
| [src/engine/types/cultureTheme.ts](file:///Users/lrh/Projects/citygen/src/engine/types/cultureTheme.ts) | Single source of truth for all **17 `CultureId` profiles**, strongly typed architecture palettes, 8 social/labor R15 outfit archetypes per culture (`136` period role specs total), archaeobotanical flora, zooarchaeological fauna, explicit anachronism blocklists, and `resolveWorldCultureId(domain, slug, year)`. |
| [src/engine/rendering/index.ts](file:///Users/lrh/Projects/citygen/src/engine/rendering/index.ts) | Re-exports `createSkyAndLighting`, `createVolumetricLight`, `createTinyGladePostPipeline`, plus `applyCultureAtmosphereTint(rig, cultureId)` for regional horizon/haze adaptation without double tone-mapping. |
| [src/engine/architecture/tinyGladeBuildingKit.ts](file:///Users/lrh/Projects/citygen/src/engine/architecture/tinyGladeBuildingKit.ts) | Procedural 4-sided Three.js building & workshop generator (`createCulturalBuildingMesh`) supporting all 9 cultural roof silhouettes, staggered chamfered corner quoins, `#3b263e` plum foundation contact shading, Dusk-only casement/lattice/sash windows, cloth awnings, and `doorwayAnchor` / `chimneyAnchor` / `footprintBox` metadata in **1–2 draw calls per building**. |
| [src/engine/characters/index.ts](file:///Users/lrh/Projects/citygen/src/engine/characters/index.ts) | Maps `(cultureId, archetype)` via `getCultureRolePalette` and `CULTURE_CREW_MAPPINGS` onto the 11-joint Roblox R15 rig factory (`createRomanCharacterRigFactory`), tagging every spawned actor with period titles, natural dye hexes, work-dust tints, and 3D hand-prop descriptors. |
| [src/engine/animals/index.ts](file:///Users/lrh/Projects/citygen/src/engine/animals/index.ts) | Exposes `createWoodlandFauna`, `createRomanFarmAnimals`, and `getCultureAnimalRoster(cultureId)` with breed-accurate coat palettes, cultural pack/draft extensions (`donkey`, `bactrian_camel`, `dromedary`, `water_buffalo`, `turkey`, `ox_sledge`), and `assertNoAnachronisms`. |
| [src/engine/flora/index.ts](file:///Users/lrh/Projects/citygen/src/engine/flora/index.ts) | Exposes `createWoodlandAndClutter`, `createRomanCropFields`, and `getCultureFloraProfile(cultureId)` with normalized regional tree weights, crop beds, and pre-/post-1492 Columbian-Exchange crop validation. |
| [src/engine/ai/navGrid.ts](file:///Users/lrh/Projects/citygen/src/engine/ai/navGrid.ts) | Zero-GC 8-connected Binary-Heap A* `createTinyGladeNavGrid` (with live `setRectBlocked` for player construction and `0.1 mm` cobblestone/quay raycast snapping), `computeRightHandAvoidance` (`yieldFactor >= 0.48`), `createGateMutexManager`, and `resolveSoftPeerSeparation`. |
| `src/scene/*` | Canonical hero Roman *Villa Rustica* implementation powering the shared procedural shaders, R15 character rig, 43-animal farm simulation, 270k-blade meadow, and volumetric lighting passes. |

---

## 2. Master Mapping: All 26 Mused Worlds → 17 `CultureThemeSpec` Profiles

Use `resolveWorldCultureId(domain, slug, year)` from [cultureTheme.ts](file:///Users/lrh/Projects/citygen/src/engine/types/cultureTheme.ts) to resolve any world route (and optional timeline epoch year) to its `CultureId`:

### A. 4 C.I.V.S. Historical Farms (`domain: "farm"`)

| Slug | Historical Setting & Horizon | `CultureId` | Key Crops, Water & Livestock Grounding |
| :--- | :--- | :--- | :--- |
| `roman` | *Villa Aurelia*, outside Rome (44 BCE) | `roman` | *Far* emmer wheat, staked *vinea*, *brassica*/*fava* beds, Podolian oxen, Tarentine sheep, guard geese; zero New World crops or brick house chimneys. |
| `egyptian` | Farm of Kheti, Thebes (1394 BCE) | `egyptian_new_kingdom` | Counterweighted *shaduf* basins (no geared Ptolemaic *sakieh*), emmer, barley, blue flax, mudbrick-pillar vine pergola, dappled *ngau* cattle, Nile ducks/geese. |
| `greek` | Farm of Lycidas, Hellenistic Sicily (229 BCE) | `greek` | Six-row barley, terraced silver-leaf olives, figs, low-trained vines, browsing goats on limestone ledges, pack donkeys. |
| `maya` | Rastrojón *Milpa*, Copán Valley (628 CE) | `mesoamerican` | Maize–bean–squash *milpa*, chili, shaded *cacao*, palm-thatch *na* compounds, Muscovy ducks & *ulum* turkeys; **strictly zero** Old World ungulates, chickens, wheat, or wheeled carts. |

### B. 11 Featured Historical Cities (`domain: "city"`)

| Slug | Primary Horizon | Primary `CultureId` | Timeline `epochOverrides` | Signature Architectural Grammar |
| :--- | :--- | :--- | :--- | :--- |
| `rome` | High Empire (c. 100 CE) | `roman` | — | Limewash/brick *insulae*, travertine quoins, *tegulae* roofs, Voronoi basalt/limestone streets. |
| `athens` | Periclean Classical (c. 430 BCE) | `greek` | — | Cream limestone & stucco courtyard houses, Pentelic ashlar stoas, low `19°` terracotta roofs. |
| `alexandria` | Ptolemaic Harbor Polis (c. 250 BCE) | `greek` | `<= -332`: `egyptian_new_kingdom` | Orthogonal limestone colonnades, sunlit Aegean/Nilotic stucco, harbor quays. |
| `babylon` | Neo-Babylonian (c. 580 BCE) | `babylonian` | — | Baked buff brick, cobalt/ochre glazed friezes, stepped crenellated parapets, processional brick ways. |
| `jerusalem` | Iron Age – Second Temple | `levantine` | `<= 70`: `levantine` | *Meleke* cream limestone ashlar, flat parapeted roof terraces, rock-cut olive/vine steps; zero pigs or *Opuntia*. |
| `constantinople` | Justinianic – Macedonian | `byzantine` | `<= 324`: `greek` | *Opus listatum* alternating white marble & red brick bands, vaulted/domed bays, porticoed *Mese*; zero pre-1453 pencil minarets. |
| `changan` | Cosmopolitan Tang Ward Grid (c. 700 CE) | `tang_ming` | `<= 220`: `qin_han` | Walled wards, whitewashed walls, concave *juzhe* grey tile roofs, crimson timber columns, willow canals. |
| `tenochtitlan` | Mexica Island Capital (c. 1500 CE) | `mesoamerican` | — | *Tezontle* & white lime-stucco *talud-tablero* precincts, willow-anchored *chinampas*, stone causeways, dugout *acalli* canoes. |
| `london` | 19th-Century Metropolis | `victorian_industrial` | `<= 410`: `roman`; `<= 1666`: `hanseatic`; `<= 1825`: `georgian_british` | Transitions cleanly from Roman Londinium → timber/gable medieval → Georgian stock brick & Portland stone → Victorian masonry/iron. |
| `paris` | Haussmann & Seine Quays | `victorian_industrial` | `<= 486`: `roman`; `<= 1610`: `hanseatic`; `<= 1815`: `georgian_british` | Lutetian cream ashlar, slate/zinc mansard roofs, wrought-iron balconies, tree-lined boulevards. |
| `new-york` | 19th-Century Cast-Iron & Brownstone Port | `victorian_industrial` | `<= 1674`: `dutch_voc`; `<= 1820`: `georgian_british` | Transitions from New Amsterdam stepped brick gables (`dutch_voc`) → Federal/Georgian brick → Victorian brownstone & cast-iron lofts. |

### C. 11 Historical Factory & Supply-Chain Simulators (`domain: "factory"`)

| Slug | Historical Setting & Date | `CultureId` | Crew Wear Tint, Transport & Chronology Gate |
| :--- | :--- | :--- | :--- |
| `giza` | Khufu's Giza Pyramid Works (c. 2550 BCE) | `egyptian_old_kingdom` | White Tura limestone dust; bipod-mast cedar Nile boats & lubricated timber sledges; **blocks** horses, chickens, camels, wheeled carts, Khafre/Menkaure/Sphinx. |
| `qin` | Qin Mausoleum Craft Courts (c. 220 BCE) | `qin_han` | Lintong loess clay, grey kiln ash & *qi* lacquer; unrigged Wei River cargo boats; *jiaoling* robes & topknots (**blocks** ocean ships, Qing queues, European hoods). |
| `silk` | Bukhara–Samarkand Caravanserai (c. 1300 CE) | `silk_sogdian` | Kyzylkum loess & indigo/madder dye; pointed *pishtaq* brick portal, domed *sardoba* cistern, two-humped **Bactrian camels** with cloth panniers. |
| `hanse` | Hanseatic Port of Lübeck (c. 1350 CE) | `hanseatic` | White Lüneburg rock-salt & barrel sawdust; stepped red-brick gables with **clay pantiles**, hoist *Luken*, clinker Baltic *Kogge* cogs. |
| `canal` | Ming Grand Canal *Caoyun* Locks (c. 1415 CE) | `tang_ming` | Tribute-rice bran & canal silt; *caoyun* grain barges, tally granaries, plain indigo *shan*/*ku* porters (zero official rank badges on porters). |
| `venice` | Venetian Arsenale (c. 1560 CE) | `venetian` | Larch shavings & pine pitch; 1460 *Porta da Terra* vocabulary (**excludes** 1571 Lepanto & 1686/1692 gates), slender **triangular-lateen** galleys, Istrian stone quays. |
| `voc` | Amsterdam VOC Spice Yard (c. 1650 CE) | `dutch_voc` | Clove/nutmeg/pepper dust & Stockholm tar; narrow brick *trapgevel* warehouses, East Indiaman ships; **blocks** outdoor tropical pepper trees in Holland. |
| `eic` | East India Company Tea Quay (c. 1770 CE) | `georgian_british` | Bohea tea dust & deal shavings; London stock brick, 1770 *Princess Royal* East Indiaman silhouette, waistcoat/breeches/cloth cap crews. |
| `mint` | Tower Hill Royal Mint (c. 1810 CE) | `georgian_british` | Annealing scale & cupel chalk; Portland-dressed Georgian mill, Boulton & Watt steam coining press, bullion strip/blank/strike stages. |
| `woolwich` | Woolwich Royal Arsenal (c. 1850 CE) | `victorian_industrial` | Coal soot, foundry sand & lathe oil; polychrome engineering brick, plain wool jackets/trousers/leather boots/caps (**blocks** modern denim & white trainers). |
| `toyota` | Toyota Kanban Pull Cell (c. 1965 CE) | `postwar_japanese` | 5S clean concrete aisles; northlight sawtooth sheds, slate-blue cotton workwear & peaked shop caps, hand-pushed *kanban* parts trolleys, 1965 compact sedans. |

---

## 3. Step-by-Step Upgrade Recipe — Historical Cities (`src/worlds/cities/`)

1. **Resolve Cultural Theme by Slug & Timeline Year:**
   ```ts
   import {
     resolveWorldCultureId,
     getCultureTheme,
     createSkyAndLighting,
     applyCultureAtmosphereTint,
     createVolumetricLight,
     createTinyGladePostPipeline,
     createCulturalBuildingMesh,
     createTinyGladeNavGrid,
     computeRightHandAvoidance,
     createRomanCharacterRigFactory,
     createCulturalCharacterActor,
   } from "@/engine";

   const cultureId = resolveWorldCultureId("city", citySlug, currentYear);
   const theme = getCultureTheme(cultureId);
   ```
2. **Initialize *Tiny Glade* Renderer, Atmosphere & Separated-FBO Post-Processing:**
   - Configure `renderer.outputColorSpace = THREE.SRGBColorSpace` and **`renderer.toneMapping = THREE.NoToneMapping`** so `createTinyGladePostPipeline` executes its single warm filmic curve + `#3b263e` plum Contact AO without double tone-mapping.
   - Instantiate `skyRig = createSkyAndLighting(scene, lanternPositions)`, call `skyRig.update(timeOfDay, theme.atmosphere.sunAzimuthDeg, elapsed)` followed by `applyCultureAtmosphereTint(skyRig, cultureId)`, and trigger `skyRig.sunLight.shadow.needsUpdate = true` once static city blocks are placed.
3. **Generate 4-Sided District Blocks & Landmarks (`createCulturalBuildingMesh`):**
   - Map parcel footprints `(width, depth, height, kind)` to `createCulturalBuildingMesh(parcelSpec, theme)`.
   - Rotate each building `group` so its `doorwayAnchor` faces the nearest street edge, collect `lanternAnchors` for dusk point lights and `chimneyAnchor` (when non-null) for gentle hearth smoke, and forward `timeOfDay` to `building.updateTimeOfDay(timeOfDay)` so windows stay dark slate-plum until `timeOfDay > 0.80`.
4. **Bake Street & Bridge Navigation + Populate Roblox R15 Citizens:**
   - Pass parcel `footprintBox` envelopes and river/canal masks into `createTinyGladeNavGrid({ minX, maxX, minZ, maxZ, isBlocked, sampleCellCost, groundSnapMeshes })` (`cost = 0.84` on paved streets/bridges).
   - Register narrow city gates or canal bridges in `createGateMutexManager(gates)`.
   - Spawn citizens across `worker`, `artisan`, `merchant`, `carrier`, `scholar`, `official`, and `child` archetypes via `createCulturalCharacterActor(rigFactory, cultureId, archetype, seed)`, advancing paths with `computeRightHandAvoidance` and `resolveSoftPeerSeparation`.

---

## 4. Step-by-Step Upgrade Recipe — Historical Factories & Supply Chains (`src/worlds/factories/`)

1. **Ground Every Yard in `CultureThemeSpec` & Anachronism Gates:**
   - Resolve `cultureId = resolveWorldCultureId("factory", factorySlug)` and fetch `theme = getCultureTheme(cultureId)`, `flora = getCultureFloraProfile(cultureId)`, and `animals = getCultureAnimalRoster(cultureId)`.
   - Validate all pack/draft animals with `animals.assertNoAnachronisms(...)` and perimeter crops/trees with `flora.validateCrops(...)` so Khufu's Giza never spawns horses/camels and Amsterdam VOC never plants tropical outdoor pepper vines.
2. **Construct 4-Sided Workshops, Warehouses & Quays:**
   - Use `createCulturalBuildingMesh` with `kind: "workshop" | "warehouse" | "granary" | "kiln_foundry" | "quay_boathouse" | "caravanserai" | "assembly_shed"`.
   - Reserve the full exported `footprintBox` (which includes roof overhang and threshold step) when validating player construction placement ghosts, and connect cargo routes directly to the world-transformed `doorwayAnchor`.
3. **Live Dynamic NavGrid Updates on Player Build / Dismantle:**
   - When a player places a new workshop, call `navGrid.setRectBlocked(worldMinX, worldMaxX, worldMinZ, worldMaxZ, true, 0.25)` while keeping the `doorwayAnchor` loading apron walkable; when dismantling, call `navGrid.setRectBlocked(..., false, 0.25)` and trigger repathing on active porters.
4. **Separate Simulation Crews from Ambient Residents:**
   - As documented in `period-people.md`, bind active production/transport porters (`archetype: "worker" | "artisan" | "carrier" | "overseer"`) strictly to the logistics simulation's real batch reservations and pull-cards (`toyota`), while keeping neighborhood background residents (`merchant`, `scholar`, `child`) on ambient schedules outside workshop loading aprons.

---

## 5. Mandatory Engineering & Visual Quality Gates

1. **Strict TypeScript Hygiene:** `0` `any` types, `0` unused variables/imports, and deterministic `dispose()` cleanup on every Three.js `BufferGeometry`, `Material`, and `RenderTarget`.
2. **Seven *Tiny Glade* Visual Invariants:**
   - Zero cellular Voronoi crater pockmarks on stone or `> 0.005` bumps on plaster.
   - Zero glowing neon-yellow windows during Morning, Midday, or Sunset (`timeOfDay <= 0.80`).
   - Zero continuous concentric bullseye rings on water.
   - Vegetation rendered with `alpha = 0.25` into `sceneTarget` so `ContactAOShader` (`alpha >= 0.6`) paints `#3b263e` plum AO creases onto masonry without dark halos around leaves.
   - Freeze-safe deterministic `elapsed` updates (`dt === 0` freezes all characters, animals, and dust motes cleanly).
3. **Roblox R15 Joint & Foot-Grounding Invariants:**
   - Every character root sits at `y = 0.000 m` sole contact (`navGrid.sampleExactFootY(x, z)`), enforcing `knee.rotation.x >= 0` (backward flex only) and `elbow.rotation.x <= 0` (forward flex only) across all crossfaded animation states.
