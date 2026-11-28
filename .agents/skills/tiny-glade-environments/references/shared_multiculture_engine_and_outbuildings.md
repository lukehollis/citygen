# Shared Multi-Culture Engine, Single-Source Estate Layout & `< 25`-Draw-Call Animated Outbuildings

Complete architectural blueprints and production TypeScript patterns distilled from `src/scene/farmEstateLayout.ts`, `src/scene/romanOutbuildings.ts`, `src/engine/`, and `src/worlds/{farms,cities,factories}/` — scaling **one shared *Tiny Glade* × Roblox R15 visual engine across 17 historical cultures and 26 playable worlds** while keeping outer estate infrastructure under `< 25` WebGL draw calls.

---

## 1. Single-Source-of-Truth Estate Layout (`farmEstateLayout.ts`) & Scene Initialization Order

Whenever a diorama includes outer crop plots, fenced animal enclosures, ponds, workshops, and pathfinding villagers/critters, **never hardcode duplicated `(x, z)` coordinates inside separate terrain, foliage, prop, or AI modules**. Define every footprint, fence segment, pond SDF, and walkable work apron inside **one zero-dependency coordinate module** (`src/scene/farmEstateLayout.ts` — importing only deterministic `sampleGladeField` height math):

### 1.1 Canonical Shared Coordinate Exports
1. **Raised Kitchen Beds & Walkable Alleys (`HORTUS_BEDS`, `VINEYARD_ROW_X`, `GRAIN_FIELD_BOUNDS`):**
   - `HORTUS_BEDS`: Four wattle-edged raised beds (`minX..maxX`, `minZ..maxZ`) separated by **`0.90 m` cruciform walkways** so villagers hoeing vegetables never step inside raised soil boxes.
   - `VINEYARD_ROW_X`: Staked rows spaced **`1.00 m` apart** (`[-9.35, -10.35, -11.35, -12.35]`) so `isBlockedByFarmInfrastructure` blocks only the `±0.16 m` vine stake lines while leaving `1.00 m` *antes* alleys 100% open to A* navigation.
   - `GRAIN_FIELD_BOUNDS` & `WHEAT_STOOK_SPOTS`: Blocks dense interior wheat stalks (`pad` inset) while carving explicit **`0.80 m` walkable reaper furrows** (`z in [-15.55, -14.75]` and entry lane `x in [-6.05, -5.25]`) plus a `100%` walkable circular stone `THRESHING_FLOOR` (`r = 1.55 m`).
2. **Fenced Enclosures, Gateways & `>= 1.20–1.55 m` Inter-Pen Walkways:**
   - `PADDOCK_BOUNDS`, `PADDOCK_GATE` (`z in [-8.15, -6.45]`), `SHEEP_PASTURE_BOUNDS`, `GOAT_ROCK_LEDGES`, and `PIG_PEN_BOUNDS` (separated from `PADDOCK_BOUNDS` by a **`1.55 m` sunlit exterior walkway** so adjacent fences and roofs never collide).
   - `FARM_FENCE_SEGMENTS`: Exact `{ ax, az, bx, bz, halfThick }` segments consumed identically by fence mesh builders, livestock containment bounds, and `isBlockedByFarmInfrastructure`.
3. **Analytical Warped Pond SDF (`samplePondEllipticalDist` & `getPondWaterSurfaceY`):**
   - Normalized warped elliptical radius (`<= 1.0` water surface, `<= 1.18` mossy stone bank) shared by meadow grass suppression, duck/goose `uWaterClipY` waterline submersion (`height - 0.015 m`), and villager shoreline avoidance.
4. **Outbuilding Footprints Paired with Explicit Exterior Work Aprons:**
   - Every solid outbuilding record embeds **both** its blocked masonry/hull footprint (`minX..maxX`, `minZ..maxZ` or `radius`) **and** its walkable exterior task station (`apronX`, `apronZ`):

```ts
export interface OutbuildingApronBox {
  cx: number;
  cz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  apronX: number;
  apronZ: number;
}

export const HORREUM_BOX: OutbuildingApronBox = {
  cx: -14.3, cz: -10.55,
  minX: -15.65, maxX: -12.95, minZ: -12.15, maxZ: -8.95,
  apronX: -12.12, apronZ: -10.55, // East of stone approach steps
};
// Plus GRAIN_SILO_SPOT, TORCULARIUM_BOX (trapetumApron + prelumApron),
// FABRICA_BOX, PISTRINUM_FURNUS_BOX, COMPITUM_SHRINE_SPOT, APIARIUM_BOX, PLAUSTRUM_CART_BOX
```

- **Two Distinct Query Predicates in One File:**
  - `isInsideAgriculturalClearance(x, z, pad)`: Suppresses wild `270k`-blade meadow grass and lupines across ploughed soil, pond banks, mud wallows, outbuilding footprints, **and** stone work aprons (`foliageAndTerrain.ts`).
  - `isBlockedByFarmInfrastructure(x, z, pad)`: Blocks A* NavGrid cells inside solid hulls, fences, mangers, stooks, and cart beds while keeping **every exterior `apronX/apronZ` flagstone pad, threshing circle, and cruciform garden alley 100% walkable** (`romanVillagers.ts`, `woodlandFauna.ts`).

### 1.2 Mandatory Scene Initialization Order (`0.1 mm` Flagstone Raycast Snapping)
In the scene orchestrator (`src/components/RomanGladeApp.tsx`), **instantiation order is a hard physical invariant**:

```ts
// 1. Static .glb architecture & anchors
const villa = await loadAndEnhanceRomanVilla(scene);
// 2. Sky, terrain/meadow, vista, and crop beds
const atmoRig = createSkyAndLighting(scene, villa.anchors.lanterns);
const woodland = createWoodlandAndClutter(scene, villa.anchors);
const backgroundVista = createRomanBackgroundVista(scene);
const cropFields = createRomanCropFields(scene, villa.anchors);
// 3. CRITICAL: Instantiate outbuildings BEFORE villagers!
const outbuildings = createRomanOutbuildings(scene, villa.anchors);
const fauna = createWoodlandFauna(scene, villa.anchors);
const farmAnimals = createRomanFarmAnimals(scene, villa.anchors);
// 4. Villager NavGrid calls scene.updateMatrixWorld(true) and raycast-snaps onto Flagstone pads!
const villagers = createRomanVillagers(scene, villa.anchors);
```

Why this order matters:
- `createRomanOutbuildings` mounts named paved apron meshes (`Torcularium_Flagstone_Pad`, `Fabrica_Flagstone_Pad`, `Pistrinum_Flagstone_Pad`) whose level top surfaces sit `+4.2..+4.8 cm` proud of sloped `sampleGladeField` turf.
- Inside `createRomanVillagers`, `buildVillagerNavGrid` executes `scene.updateMatrixWorld(true)` and collects every mesh matching `/Cobble|Threshing|Flagstone|AreaTriturae/i.test(obj.name)` into `groundSnapMeshes`, casting downward `THREE.Raycaster` probes so villager sandals stand on solid chiseled flagstones at **`0.1 mm` vertical precision** instead of sinking `4.5 cm` ankle-deep into stone aprons!

---

## 2. `< 25`-Draw-Call Material-Merged Outbuildings & Animated Machinery (`romanOutbuildings.ts`)

Spawning 7 detailed historical outbuildings with individual stone quoins, radial brick voussoirs, overlapping terracotta *tegulae* & *imbrices*, tools, vessels, and cargo as separate `THREE.Mesh` objects would explode the scene past `1,500+` draw calls. Instead, merge all static geometry by material archetype using `OutbuildingBatch` and per-piece `aObMeta` attributes:

### 2.1 Draw-Call Budget Breakdown (`20` Total Meshes `< 25` Cap)
| Pass / Mesh Group | Count | Material & Alpha Contract |
| :--- | :---: | :--- |
| **Static Architectural Batches** (`Outbuildings_Masonry_Stone`, `_Limewash_Plaster`, `_Terracotta`, `_Aged_Timber`, `_Forged_Iron_Bronze`, `_Organic_Goods`) | `6` | `createTinyGladeArchMaterial(matKind)` (`roughness 0.64–0.92`, `gl_FragColor.a = 0.88` -> triggers plush `#3b263e` `ContactAOShader` crevices!) |
| **Named Raycast Apron Pads** (`Torcularium_Flagstone_Pad`, `Fabrica_Flagstone_Pad`, `Pistrinum_Flagstone_Pad`) | `3` | Separate named meshes sharing `stoneMat` so `buildVillagerNavGrid` raycasts only pad triangles (`0.1 mm` foot snap). |
| **Static Liquids & Bloom-Safe Coals** (`Outbuildings_Liquids_Oil_Water`, `Fabrica_Forge_Embers`, `Furnus_Oven_Coals`) | `3` | Custom meniscus shader (`vKind 0` virgin olive oil, `1` settling emulsion, `2` quench water) + `< 0.85` luminance ember materials (`#dd5b16` / `#e2681c`, zero white bloom blowout!). |
| **Articulated Machinery Rotors/Pivots** (`Horreum` hoist, `Trapetum` *cupa* + 2 *orbes*, `Prelum` beam, `Coclea` screw, `Fabrica` bellows paddle, `Mola` *catillus*) | `6–7` | Centered local pivot `THREE.Group`s sharing `stoneMat` / `timberMat` / `goodsMat`. |
| **Dynamic Instanced Effects** (`Outbuildings_Smoke_Wisps` × 12, `Apiarium_Honeybees` × 24) | `2` | `InstancedMesh` (`frustumCulled = false`); honeybees emit **`gl_FragColor.a = 0.25`** so `ContactAOShader` (`base.a >= 0.6`) never paints dark AO halos around flying insects! |

### 2.2 The `aObMeta` (`vec4`) Attribute, Plum Contact Shading & `-0.26..-0.34 m` Plinth Skirts
Every vertex pushed into `OutbuildingBatch` (`addBox`, 8-point octagonal lofted `addChamferedBlock`, `addSpheroid`, `addLatheProfile` with optional `radialModFn`, and twist-free parallel-transport `addTube`) packs `aObMeta`:

$$\texttt{aObMeta} = \bigl(\text{pieceHash},\; \lfloor\text{subType}\rfloor + \text{clamp}(\text{gradT}, 0.002, 0.998),\; \text{edgeMask},\; \text{localGroundY}\bigr)$$

1. **3D FBM Grain Decorrelation:** Offset world coordinates by `pieceOff = vec3(pieceHash * 29.41, fract(pieceHash * 7.31) * 19.17, fract(pieceHash * 13.73) * 41.29)` so adjacent merged stones, tiles, and oak planks never share continuous 3D noise bands.
2. **Velvety `#3b263e` Plum Ground-Contact Darkening & Soot Patina:** Compute `relY = vObWorldPos.y - localGroundY` in the fragment shader to blend `#3b263e` (`obSrgb(59, 38, 62)`) across `relY in [-0.02, +0.34 m]` and darken masonry/tiles within `0.78 m` of `uForgeFlueTop` and `uFurnusFlueTop`.
3. **Mandatory `-0.26..-0.34 m` Sloped Foundation Plinth Skirt Law:**
   - Sample `const g = maxGroundInBox(minX, maxX, minZ, maxZ)` across every outbuilding footprint.
   - Set the level interior floor above `g.maxY`, and plunge every stone pier shoe, circular silo plinth, shrine base, and `Flagstone` perimeter skirt down to **`g.minY - 0.26..0.34 m`** (`pBotY = gY - 0.30` on piers, `-0.34 m` on `Turris Granaria`, `-0.28 m` on `Flagstone` pads) so downhill corners **never** float above sloped hillside turf!

### 2.3 Complete *Pars Fructuaria / Pars Rustica* Production Chain & `Freeze`-Safe Kinematics
All animated machinery updates inside `update(elapsed, windStrength, atmo)` as a **100% pure deterministic function of `elapsed`** (zero internal `+= dt` accumulators, guaranteeing exact `Freeze` pause idempotency):

1. ***Horreum* (Raised Ventilated Granary on 8 *Suspensurae* Piers):**
   - Elevated `+0.48 m` above `horG.maxY` on `2 × 4 = 8` chamfered tufa dwarf piers (`0.34 × 0.34 m` shafts on `0.44 m` stepped plinth shoes recessed `-0.30 m` into turf) so air visibly circulates underneath; transverse oak *trabes*, longitudinal *tigna*, Pompeian-red dado + cream *intonaco*, stone steps, and a projecting gable hoist cathead beam.
   - **Kinematics:** `hoistPivotGroup` sways rope + tied burlap sack as a wind-scaled 2-axis pendulum: `rotZ = sin(elapsed * 1.45 + 0.4) * (0.022 + 0.032 * wind)`, `rotX = cos(elapsed * 1.12 + 1.1) * swayAmp * 0.65`.
2. ***Turris Granaria* (Cylindrical *Opus Listatum* Silo Tower):**
   -Revolved Campanian tufa cylinder (`r = 1.07 m`, `h = 3.55 m`, `4%` upward convex entasis taper, `-0.34 m` stepped circular plinth) banded by **3 proud *opus listatum* fired-brick belts**, crowned by a **15-ring bell-flared conical *tegulae* roof + 16 radial *imbrices* + turned pinecone finial** over a dark oak shadow-backing cone, with an exterior wooden grain chute feeding a bronze-hooped ***modius*** measure tub.
3. ***Torcularium & Trapetum* (Olive-Oil Crushing & Lever-Screw Press Pavilion):**
   - Open-fronted king-post oak pavilion over `Torcularium_Flagstone_Pad` (`z` extended to `-4.17 m` covering both South work aprons):
   - **Planetary Rotary *Trapetum* Mill:** Porous Vesuvian leucitite lava (`subType = 3`) *mortarium* basin (`r = 0.48 m`) heaped with purple/green olives + iron *columella* spindle. `trapetumRotorGroup` orbits around Y (`trapOrbit = elapsed * 0.62`) while twin hemispherical lava *orbes* (`r = 0.235 m`, rolled `±pi/2` so flat faces point inward) **counter-roll cleanly around local X**:
     ```ts
     trapetumRotorGroup.rotation.y = trapOrbit;
     const wheelSpin = -trapOrbit * (0.20 / 0.235);
     orbisMeshes[0].rotation.x = wheelSpin;
     orbisMeshes[1].rotation.x = -wheelSpin;
     ```
   - **Lever-and-Helical-Screw *Prelum* Beam Press:** `2.15 m` iron-banded oak *prelum* beam hinged between West *arbores* slotted uprights (`prelumPivotGroup.rotation.z = -0.024 + sin(elapsed * 0.88) * 0.015`), driven at its East end by a 28-thread carved boxwood helical ***coclea* screw** (`radialModFn` helical thread pitch, `cocleaGroup.rotation.y = sin(elapsed * 0.88) * 1.35`) anchored to a stone *saxum* counterweight; presses 4 oozing woven esparto ***fisci*** baskets atop a channelled limestone ***ara*** press-bed draining into **twin *opus signinum* *lacus* settling vats** (emulsion chamber `vKind = 1.0` -> weir -> pure golden-green *oleum viride* `vKind = 0.0`).
4. ***Fabrica / Officina* (Carpenter's Workbench & Blacksmith's Forge Shed):**
   - Single-pitch *tegulae* lean-to over `Fabrica_Flagstone_Pad`:
   - **South Carpentry Bay:** Pegged oak ***mensa materiaria*** workbench (`0.54 × 0.96 m`, splayed legs), wrought-iron *uncus* holdfast clamping a planed board, wooden *malleus* mallet, iron-soled ***runcina*** plane, tensioned H-frame ***serra*** saw, leaning boards, and 9 curled golden *ramenta* wood shavings.
   - **North Smithy Bay:** Waist-high tufa ***caminus* forge** with radial-brick ash arch & corbelled brick *testudo* hood, charcoal bed + heated *ferrum candens* bar + **bloom-capped `< 0.85` breathing embers** (`#dd5b16`, `emissiveIntensity = (0.44 + 0.22 * sin(elapsed * 2.15 - 0.5)) * (0.82 + 0.35 * lanternFactor)`), **pumping concertina ox-hide & oak bellows (*follis*)** (`bellowsPivotGroup.rotation.x = -0.18 * (0.5 + 0.5 * sin(elapsed * 2.15))`), iron-hooped oak-stump ***incus* block anvil**, *marculus* hammer, *forceps* tongs, stave *situla* water quench bucket (`vKind = 2.0`), wall sickle/hoe rack, and 6 rising gouache smoke puffs.
5. ***Pistrinum & Furnus* (Hourglass Lava Grain Mill & Beehive Bread Oven):**
   - Mounted on dark Vesuvian basalt `Pistrinum_Flagstone_Pad`:
   - **West *Mola Asinaria*:** Flour-dusted brick/plaster *podium* collar + conical lava *meta* + rotating biconcave hourglass upper lava ***catillus*** & pegged oak *vectes* frame (`molaRotorGroup.rotation.y = elapsed * 0.48`).
   - **East *Furnus* Beehive Oven:** `0.68 m` tufa podium with radial-brick **arched firewood cubby** stacked with split oak billets, hemispherical Roman brick & peeling-limewash dome (`r = 0.48 m`), radial-voussoir *praefurnium* mouth with flickering `< 0.85` coals + terracotta smoke flue (6 rising smoke wisps), leaning wooden baker's ***pala* peel**, rolled-cuff *farina* flour sack, and oak baker's table stacked with **5 plump 8-wedge-scored *panis quadratus* round loaves**.
6. ***Compitum Larum*, *Apiarium* & *Plaustrum*:**
   - ***Compitum Larum* Wayside Shrine:** `-0.28 m` 2-stepped plinth, Pompeian-red Tuscan pilasters, radial-voussoir arched *aedicula* niche, limestone *mensa* offering ledge, terracotta pediment, and Dusk-lit oil lamp (`atmo.lanternFactor * 0.78`).
   - **Sheltered *Apiarium*:** North weatherboard windbreak (Varro III.16), 2 oak shelves holding **6 horizontal woven-osier & cork-bark *alvearia* hives** (`subType = 2` circumferential rib shader) with flight *foramina*, glazed *urcei mellarii* honey jars, and **24 instanced honeybees** flying analytic-tangent 3D figure-8 Lissajous loops (`ox = sin(t) * rx`, `oz = sin(2t) * rz * 0.65`, `yaw = atan2(vx, vz)`) by day and tucking inside hives when `sunIntensity` drops at night!
   - **Parked *Plaustrum* Ox-Cart:** **Twin solid tripartite oak *tympanum* disc wheels** (`r = 0.44 m`) clamped by transverse iron *luna* battens + forged *canthus* tires + projecting *modiolus* hubs & linchpins, slatted *crates* side-rails heaped with straw, 3 burlap grain sacks & 2 strapped amphorae, forked prop-leg under the *temo* draught pole, and carved twin-bow ***iugum* ox-yoke** with *subiugia* neck-bows — sized strictly inside `PLAUSTRUM_CART_BOX` so NavGrid walkers clear every spoke and pole tip.

---

## 3. Shared Multi-Culture *Tiny Glade* Engine (`src/engine/` & `src/worlds/`)

To scale *Tiny Glade* visual craft across **17 historical `CultureId` profiles and 26 playable Mused worlds** without duplicating shaders, rigs, or navigation code, organize the codebase into three decoupled layers:

### 3.1 Three-Layer Directory Architecture
1. **`src/engine/` (Shared Multi-Culture Visual & AI Engine):**
   - `types/cultureTheme.ts`: Canonical registry of all **17 `CultureId`s** (`roman`, `greek`, `egyptian_old_kingdom`, `egyptian_new_kingdom`, `babylonian`, `levantine`, `byzantine`, `qin_han`, `tang_ming`, `silk_sogdian`, `hanseatic`, `venetian`, `dutch_voc`, `georgian_british`, `victorian_industrial`, `postwar_japanese`, `mesoamerican`), `CultureArchitecturePalette`, `8 × 17 = 136` `CulturalPersonOutfitSpec` R15 role wardrobes, `CultureFaunaSpec`, `CultureFloraSpec` (with pre-/post-1492 Columbian-Exchange & chronology blocklists), and `resolveWorldCultureId(domain, slug, year)` (with multi-era `epochOverrides`, e.g., London transitioning `roman -> hanseatic -> georgian_british -> victorian_industrial`, New York `dutch_voc -> georgian_british -> victorian_industrial`, Changan `qin_han -> tang_ming`, Alexandria `egyptian_new_kingdom -> greek`).
   - `architecture/tinyGladeBuildingKit.ts`: `createCulturalBuildingMesh(spec, theme)` generating complete 4-sided buildings/workshops across `14` `CulturalBuildingKind`s in **1–2 draw calls per building** (`1` merged opaque gouache mesh with `aBuildingMeta`, `-0.18 m` foundation skirt & `#3b263e` `uFoundationCol` + `1` merged Dusk-only window mesh staying dark slate-plum until `uTimeOfDay > 0.80`), exporting `doorwayAnchor`, `chimneyAnchor`, `lanternAnchors`, and overhang-padded `footprintBox`.
   - `rendering/`, `characters/`, `animals/`, `flora/`, `ai/navGrid.ts`: Shared sky/cumulus/volumetric/Contact-AO post-FX (`renderer.toneMapping = THREE.NoToneMapping`), 11-joint Roblox R15 cultural actor factory, anachronism-checked livestock/crop rosters, and zero-GC Binary-Heap A* `createTinyGladeNavGrid` (with live `setRectBlocked` for player construction, right-hand sidestep, and single-token gate mutex).
2. **`src/worlds/{farms,cities,factories}/engine/` (Pure Zero-Three.js Domain Simulators):**
   - **4 Historical Farms (`src/worlds/farms/`):** `roman` (*Villa Aurelia* 44 BCE), `egyptian` (Thebes 1394 BCE), `greek` (Hellenistic Sicily 229 BCE), `maya` (Copán *Milpa* 628 CE) — typed C.I.V.S. farm manifests, NPC schedules, starting inventories, and historical notes.
   - **11 Multi-Era Historical Cities (`src/worlds/cities/engine/`):** `rome`, `athens`, `alexandria`, `babylon`, `jerusalem`, `constantinople`, `changan`, `tenochtitlan`, `london`, `paris`, `new-york` — pure urban parcel generation, street/canal flowmaps, multi-century era filtering, economy, and guided historical tours.
   - **11 Supply-Chain & Factory Simulators (`src/worlds/factories/engine/`):** `giza` (2550 BCE), `qin` (220 BCE), `silk` (1300 CE), `hanse` (1350 CE), `canal` (1415 CE), `venice` (1560 CE), `voc` (1650 CE), `eic` (1770 CE), `mint` (1810 CE), `woolwich` (1850 CE), `toyota` (1965 CE) — pure TypeScript deterministic `STEP = 0.1` logistics, batch reservation, contract scoring, worker welfare, disruption choices, and historical chronicle engines (`GameState`) with **zero Three.js imports**!
3. **Scene Adapters (`tinyGladeFactoryScene.ts`, `buildMusedCityScene`, `RomanGladeApp.tsx`):**
   - Purely project read-only `GameState` / city plans + `elapsed` into Three.js transforms, dynamic `navGrid.setRectBlocked(...)` updates when players build/dismantle workshops, active simulation porter paths (`worker`, `artisan`, `carrier`, `overseer`) bound to real cargo batches vs. ambient street residents (`merchant`, `scholar`, `child`), and clean deterministic `dispose()` teardown.

### 3.2 All 9 Procedural Cultural Roof & Structural Generators (`tinyGladeBuildingKit.ts`)
| # | Cultural Roof Archetype (`RoofStyleId` / Variant) | Primary Cultures & Worlds | Exact Procedural Geometry & Silhouette Formula |
| :---: | :--- | :--- | :--- |
| **1** | **Roman *Tegulae* & *Imbrices*** (`terracotta_tegulae`) | `roman`, `byzantine`, `venetian` (`rome`, `constantinople`, `venice`) | Low `21°–24°` pitched gable, mid-ridge sag `-sagM * (1 - u^2)`, warm kiln-gradated clay hues, projecting rafter tails, `hasBrickChimneys: false` in antiquity (`true` for Venetian flared *fumaioli*). |
| **2** | **Greek Classical Marble/Limestone Pediment** (`terracotta_tegulae` low-pitch pediment) | `greek` (`athens`, `alexandria`, Sicilian farm) | Broad `18°–20°` low-pitched classical *keramides* slopes framing crisp triangular Pentelic/limestone gable tympana (`gableTaper = 0.985`), paired with fluted Doric/Tuscan portico colonnades and zero rooftop chimneys. |
| **3** | **Egyptian Flat Mudbrick + *Malqaf* Windcatchers + Palm Columns** (`flat_mud_terrace`) | `egyptian_old_kingdom`, `egyptian_new_kingdom`, `levantine` (`giza`, Thebes farm, `jerusalem`) | Battered (`2.8–3.6%` taper) sun-dried mudbrick/ashlar walls, recessed earth terrace deck (`wallH + 0.06`), `0.36 m` perimeter parapets, projecting sycamore/palm ceiling joist ends (`wallH - 0.16`), roof-mounted triangular north-facing ***malqaf* wind-scoops**, and lathed **bundled palm-frond / papyrus-bell columns**. |
| **4** | **Tang/Ming Curved *Xieshan* / *Juzhe* Upturned Eaves** (`curved_grey_tile`) | `qin_han`, `tang_ming` (`qin`, `changan`, `canal`) | Authentic concave *juzhe* slope `yProfile = vSlope^1.38 * ridgeRise + sag` plus sweeping upturned corner eaves `cornerLift = |uAlong|^2.6 * (1 - vSlope) * 0.22`, smoked grey ceramic tiles, and lacquered crimson/timber column framing. |
| **5** | **Mesoamerican Stepped *Talud-Tablero* & Palm Thatch / Glazed Parapet** (`palm_thatch` / `glazed_crenellated`) | `mesoamerican` (`maya`, `tenochtitlan`), `babylonian` (`babylon`) | Domestic Maya *na* compounds use steep bundled `palm_thatch`; `temple_monument` & `civic_hall` switch automatically to sloped ***talud*** socles, cantilevered red/white lime-stucco ***tablero*** friezes (`bandY = 0.72 * wallH`), and pierced masonry ***crestería*** roof-combs (`+1.50 m`). Neo-Babylonian uses cobalt-blue glazed bands + `0.52 m` parapets crowned with stepped brick merlons. |
| **6** | **Gothic / Chateau / Georgian Steep Slate & Mansards** (`slate_mansard`) | `georgian_british`, `victorian_industrial` (`london`, `paris`, `eic`, `mint`, `woolwich`) | Projecting dressed-stone cornice (`wallH + 0.08`), steep lower slate/zinc mansard skirt (`lowerH = min(1.35, 0.24 * minSpan)`), gentler `22°` upper hipped deck, multipane sash/casement bays, and brick/stone chimney stacks. |
| **7** | **Dutch VOC & Hanseatic Stepped / Crow-Stepped Gables** (`stepped_brick_gable`) | `hanseatic`, `dutch_voc` (`hanse`, `voc`, early `new-york`) | Steep brick/pantile gable fronted and backed by **5-tier stepped brick *Treppengiebel* / *trapgevel* parapets** capped with pale sandstone coping slabs, plus a projecting **`0.95 m` upper-gable *Luken* timber hoist cathead beam** on `warehouse`, `workshop`, and `granary` kinds. |
| **8** | **Ottoman / Byzantine / Silk-Road Lead & Mudbrick Domes** (`mudbrick_vault`) | `silk_sogdian`, `byzantine` (`silk`, `constantinople`) | Parapet collar supporting a multi-bay grid (`round(topW / 3.4)`) of **2-tier octagonal/chamfered lead or turquoise/ochre brick domes** (`domeRise = 0.42 * minBay`), fronted on `caravanserai`, `civic_hall`, and `gatehouse` kinds by a tall pointed ***pishtaq* portal frontispiece**. |
| **9** | **Industrial & Postwar Sawtooth Northlight Brick/Steel** (`sawtooth_northlight`) | `victorian_industrial`, `postwar_japanese` (`woolwich`, `toyota`) | Multi-bay (`round(depth / 3.2)`) asymmetric corrugated south slopes (`wallH + 0.12 -> wallH + toothRise`) paired with steep north-facing (`-Z`) metallic clerestory glazing frames for glare-free workshop daylight, plus tall `1.45 m` `kiln_foundry` brick stacks. |
