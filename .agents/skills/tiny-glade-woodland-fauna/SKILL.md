---
name: tiny-glade-woodland-fauna
description: >-
  Procedural Three.js woodland fauna and sculpted .glb farmstead livestock & swimming waterfowl in the exact felted-gouache art style of Tiny Glade: plump perched/pecking doves and songbirds, swept-wing soaring flocks, 4-phase saltatorial cottontail rabbits with 2D NavGrid A* pathfinding and zero-hop-in-place invariant, Frenet-tail red squirrels, 4-wing butterflies, figure-8 honeybees, plus GLTFLoader + SkeletonUtils.clone horses, cattle/oxen, sheep, raycasted rock-perching goats, pigs, chickens, and uWaterClipY-clipped swimming ducks & geese across 17 historical cultures. Activate whenever adding birds, rabbits, squirrels, butterflies, bees, sheep, goats, horses, cattle, pigs, poultry, waterfowl, or critters in Three.js.
---

# Tiny Glade Woodland Fauna, 4-Phase Rabbit Biomechanics & Sculpted `.glb` Farmstead Livestock

Bring *Tiny Glade*-style Three.js dioramas, historical farms, cities, and workshops to life using our battle-tested **Two-Tier Animal Architecture**:
1. **Tier 1 — Procedural Felted-Mochi Woodland Critters (`4–30 cm`):** Doves, songbirds, soaring flocks, 4-phase A* cottontail rabbits, bushy-tailed red squirrels, 4-wing translucent butterflies, and figure-8 apiarium honeybees built from closed welded manifolds (`52%` centroid normal blend + GPU `aPartId` articulation).
2. **Tier 2 — Organically Sculpted `.glb` Farmstead Livestock & Swimming Waterfowl (`0.17–1.60 m`):** Horses, bulls/oxen/cows/calves, sheep, climbing & pasture goats, pigs, chickens, ducks, geese, farm dogs, and cultural pack/draft proxies loaded via `GLTFLoader` + `SkeletonUtils.clone` onto **1 single shared GPU atlas texture**, re-shaded with *Tiny Glade*'s matte gouache `onBeforeCompile` override, `uWaterClipY` waterline clipping, and `0.32 s` `AnimationMixer` crossfades.

> **Mandatory Toolchain & Data Discipline:** Always use `pnpm` for JS/TS (`pnpm exec tsc --noEmit`, `pnpm build`) and `uv run` for any Python Blender/`.glb` inspection scripts. **Never** write `try/except` in Python (let failures crash loudly with full tracebacks so bugs are caught immediately) and **never** use mock/fake metrics, dummy clip names, or historically anachronistic placeholder species.

## Included Modules & References

- **[references/critter_sculpting_and_behavior.md](./references/critter_sculpting_and_behavior.md):** Closed welded manifold sculpting (`buildSmoothLobe`), **`52%` centroid-blended "felted mochi" normals**, GPU `aPartId` (`0..5`) articulation + synced `MeshDepthMaterial` shadows, **4-phase rabbit spine/limb GLSL + 2D NavGrid Binary-Heap A* + Hard Zero-Hop-In-Place Invariant**, 4-wing butterflies, figure-8 apiarium honeybees, and `THREE.Raycaster` surface snapping.
- **[references/farm_livestock_glb_and_waterfowl.md](./references/farm_livestock_glb_and_waterfowl.md):** Complete copy-pasteable TypeScript & GLSL recipes for the **Two-Tier Animal Architecture Law**, `GLTFLoader` + `SkeletonUtils.clone` + single shared GPU atlas deduplication, **skinned matte gouache `onBeforeCompile` shader override** (heritage breed coat tinting, `preserveWarmBeak`, mallard `uHeadHoodTint`, `#3b263e` plum belly bounce), **`uWaterClipY = waterSurfaceY - 0.003` submersion clipping + coupled `getPondSwimmers()` Kelvin V-wake shader**, `0.32 s` `AnimationMixer` crossfades, `>= 1.55 m` enclosure walkways, single-occupancy `GOAT_ROCK_LEDGES[0]` raycasting, `>= 1.46 m` villager avoidance, `scatter_feed` attraction, and the **17-culture livestock & anachronism roster**.
- **[examples/tgWoodlandFauna.ts](./examples/tgWoodlandFauna.ts):** Generalized zero-dependency Three.js drop-in module (`createTinyGladeWoodlandFauna` + `buildRabbitNavGrid`) instantiating Tier 1 woodland fauna with deterministic `Freeze`-safe simulation.

---

## 1. Tier 1: The Four Procedural *Tiny Glade* Woodland Fauna Pillars (`4–30 cm`)

1. **Seamless "Felted Mochi / Gouache" Figurine Shading (`52%` Centroid Normal Blend):**
   - Sculpt ultra-plump silhouettes (head nestled into puffy breast, stubby `#4e3d36` tucked paws) from closed indexed manifold grids (`12–20` subdivisions) — **never** non-indexed `IcosahedronGeometry` or intersecting ping-pong spheres — and blend normals **`50–55%` toward `normalize(pos - bodyCore)`** (`0.0` on `#22191c` bead eyes).
   - Shade with `roughness: 0.88`, wrapped diffuse (`ndl = dot(N, L) * 0.52 + 0.48`), `#3b263e` plum belly bounce, golden rim fuzz (`pow(1.0 - abs(dot(N, V)), 2.1) * uSunColor * 0.28`), `gl_FragColor.a = 0.85`, and **`+2 cm` `#2c1c30` elliptical contact-shadow puddles**.

2. **Woodland & Dovecote Birds (Petite Uncrowded Perches + Airy Soaring Flocks):**
   - **Perched & Courtyard-Pecking Birds:** Petite `~9–12 cm` doves (`scale 0.60–0.70`), robins (`0.50–0.56`), chaffinches, and slate-blue songbirds (`0.52–0.58`) snapped via `THREE.Raycaster` (`snapToArchSurface`) onto ridges, arch copings, well curbs, beams, and Voronoi cobbles (`~6–8` total across a villa — **never** 3 crowded onto one arch!).
   - **Swept-Wing Soaring Flocks:** Sleek crescent swallow/dove silhouettes (`scale 0.62–0.74`) wheeling on `6–14 m` radii with `4`-flap bursts -> `2.2 s` glides, curvature banking (`clamp(crossTurn * 14.0, -0.58, 0.58)`), and aerial haze.

3. **4-Phase Saltatorial A* Cottontail Rabbits & Frenet-Tail Red Squirrels:**
   - **2D NavGrid Binary-Heap A* & Hard Zero-Hop-In-Place Invariant:** Bake a `0.34 m` `RabbitNavGrid` (`buildRabbitNavGrid`) where **cobblestone paths and open courtyard gates (`isInsideSolidFootprint` pad `0.36 m`) are 100% walkable** (with raycast `Cobble` heights in `groundY`), while walls, pots, trunks, and raycast `Outcrop` boulders are blocked. Plan **`3.6–11.5 m` 8-connected Binary-Heap A* journeys** with LOS string-pulling and `>= 0.74 m` peer separation. Sweep 9 steering offsets (`0..±1.28 rad`) requiring **`>= 0.26 m` net forward travel**; if all 9 are blocked, **immediately replan A* and enter `"lookout"` — NEVER execute a `0.0 m` hop in place!**
   - **4-Phase Saltatorial Hop Silhouette Opening (`0.48–0.56 s` bound + `0.11 s` coil):** Never translate a rigid crouched loaf along a parabola! Articulate:
     1. `u ∈ [0.00, 0.13]` (**Takeoff Coil**): Grounded `(x, z)` (`0` foot-sliding!), `-18%` crouch compression.
     2. `u ∈ [0.13, 0.58]` (**Launch & Stretched Apex**): `22 cm` arc, nose-up `bodyPitch = -0.40 rad`, **`+44%` longitudinal torso stretch + `+2.6 cm` dorsal spine arch** (`hopOpen = 1.0` with inverse-transpose Jacobian normal correction), **`+0.96 rad` forepaw reach**, **`+1.18 rad` 2-joint ankle+hip kick**, and `+0.62 rad` backward-streaming spoon ears.
     3. `u ∈ [0.58, 0.90]` (**Nose-Down Descent & Belly Gather**): `bodyPitch -> +0.30 rad` nose-down while `hindKick -> -0.48 rad` under the belly.
     4. `u ∈ [0.90, 1.00]` (**Cushioned Touchdown**): Grounded `(x, z)`, `hopOpen -> 0`, `-0.16 rad` ear bounce.
   - **Eurasian Red Squirrels:** Russet coat (`#ba572e`), cream chest (`#f2e2cb`), and **one continuous `20×22` Frenet-swept S-curve brush tail** (`partId = 5`, guarded with `pid < 4.5` in `mHaunch` so upright sitting never shears the tail root!), calm `0.25 Hz` sway + rare single nod every `~4 s`.

4. **Sunlit 4-Wing Butterflies & Figure-8 Apiarium Honeybees:**
   - **Butterflies (`createButterflyGeometry`):** 3D 4-wing forewing+hindwing mesh (`~9–12 cm` span, `gl_FragColor.a = 0.25`), slow `0.24–0.46 rad/s` Lissajous drifts (flap bob decoupled from tangent yaw), and non-aliasing `3.6–5.1 Hz` `V`-claps blended into serene glides.
   - **Honeybees (`createHoneybeeGeometry`):** `~24` golden-ochre & umber bees (`#e4a730` / `#3b2618`, `gl_FragColor.a = 0.25`) orbiting wicker *alvearia* beehives in analytic 3D figure-8 loops by day and tucking inside hives at dusk/night.

---

## 2. Tier 2: Sculpted `.glb` Farmstead Livestock, Gouache Skinning & `uWaterClipY` Waterfowl

When adding **articulated farmstead mammals or poultry (`horses`, `bulls/cows/oxen`, `calves`, `sheep`, `goats`, `pigs`, `chickens`, `ducks`, `geese`, `dogs`)**, follow all five laws in [references/farm_livestock_glb_and_waterfowl.md](./references/farm_livestock_glb_and_waterfowl.md):

1. **NEVER Assemble Quadrupeds or Poultry from Primitive `PartBuilder` Spheres/Cylinders:**
   - Primitive spheres/cylinders at `0.35–1.60 m` scale look like shiny marshmallow/balloon toys. Load sculpted rigged `/models/animals/animal-*.glb` prototypes via `GLTFLoader`, clone per animal via `SkeletonUtils.clone(proto.scene)`, ground hooves via `-metrics.minY * uniformScale`, and dispose embedded GLTF duplicate maps so **every animal shares `1` GPU atlas texture** (`library-492bc9c61b8e.jpg`, `flipY = false`, `SRGBColorSpace`).
2. **Skinned Matte *Tiny Glade* Gouache `onBeforeCompile` Override:**
   - Preserve `USE_SKINNING` (read `vBindY` at `<begin_vertex>` and `vAnimalWorldPos` at `<worldpos_vertex>` **after** `<skinning_vertex>`), set `roughness: 0.90, metalness: 0.0`, recolor coats using heritage pigments (`shadeGrad = clamp(lum / uBaseAtlasLum, 0.64, 1.28)`), guard poultry combs/bills (`uPreserveWarmBeak`), tint mallard drake green hoods (`uHeadHoodTint = #1e5c45`), blend `#3b263e` plum belly/hoof bounce, apply `dot(N, L) * 0.52 + 0.48` wrapped sun + golden rim fuzz + `gl_FragColor.a = 0.85`, and stamp `+2 cm` `#2c1c30` contact-shadow puddles.
3. **`uWaterClipY = waterSurfaceY - 0.003` Submersion Clipping & Coupled Kelvin V-Wakes:**
   - Seat swimming ducks (`-0.115 m`) and geese (`-0.160 m`) into pond/canal water with gentle roll/bob + `28°` (`0.488 rad`) forward duck dabble dips, clip submerged legs/feet in the fragment shader (`if (vAnimalWorldPos.y < uWaterClipY) discard;`), and feed `getPondSwimmers()` `(x, z, speed)` into the water shader's `uSwimmers[8]` / `uSwimmerDirs[8]` uniforms to render concentric breast meniscus rings and trailing Kelvin V-wake chevron arms!
4. **`0.32 s` `AnimationMixer` Crossfades, `>= 1.55 m` Enclosure Walkways & Single-Goat Rock Raycasting:**
   - Crossfade `Idle` / `Eat` / `Walk` clips over `0.32 s` with `timeScale = clamp(walkSpeed / walkRefSpeed, 0.78, 1.35)` (adding `bodyTiltGroup` rooting/grazing bows for `pig` and `goose`).
   - Separate adjacent pens (`PADDOCK_BOUNDS` vs `PIG_PEN_BOUNDS`) by **`>= 1.55 m` sunlit walkways** so wattle hurdles and post-and-rail fences never collide.
   - Lock **strictly 1** climbing goat onto `GOAT_ROCK_LEDGES[0]` (`maxWander <= 0.04 m`), raycast downward onto actual `Outcrop | Rock` meshes (`sampleGoatLedgeTopY`) so hooves sit flush on stone, and push all ground sheep/goats outside `gr.radius + 0.48 m`.
5. **`>= 1.46 m` Villager Personal-Space Avoidance & `scatter_feed` Attraction:**
   - Steer around live `villagers.getVillagerPositions()` and enforce `bubbleRad = max(1.46, bodyRadius + 0.96)` (with `22%` enclosure-center bias to prevent corner-pinning), while responding eagerly to `villagers.getActiveFeedBroadcasts()` (pigs trotting to the feed fence; chickens forming a `1.62 m` pecking circle around the poultry maid right outside her `1.46 m` bubble!).

---

## 3. 17-Culture Zooarchaeological Fauna & Anachronism Gate Summary

Always validate scene species via `getCultureAnimalRoster(cultureId).assertNoAnachronisms(species)` (`src/engine/animals/index.ts`):

| Culture IDs | Signature Heritage Livestock & Extension Proxies | Strict Historical Anachronisms Blocked |
| :--- | :--- | :--- |
| `roman`, `greek`, `byzantine` | White Podolian oxen (`#eae3d6`), bay/chestnut/pewter horses, Tarentine cream & *pullus* sheep, rock-perching goats, *sus* pigs, *Gallus* hens, Capitoline geese, mallard ducks, `donkey`, `ox_sledge` (`roman`) | `turkey`, `bactrian_camel`, `water_buffalo` |
| `egyptian_old_kingdom` (2550 BCE) | Corkscrew-horned sheep (`#d8c4a0`), dappled *Ngau* cattle (`#cfa878`), goats, pigs, Nile ducks & geese (`#bfa07c`), pack `donkey`, lubricated timber `ox_sledge` | **`horses`, `chickens`, `dromedary`, `bactrian_camel`, `wheeled_carts`** |
| `egyptian_new_kingdom` (1394 BCE) | Adds `horses` to Nile cattle, sheep, goats, pigs, pintail ducks, geese, `donkey` | `turkey`, `bactrian_camel`, `sakieh_geared_waterwheel` |
| `babylonian`, `levantine` | Sheep, goats, cows, chickens, ducks, geese, `donkey`, single-humped `dromedary` (`#caa674`, `horses × 1.22`); **pigs allowed in Babylon, strictly forbidden in `levantine`!** | **`pigs` in `levantine`**; `turkey`, `bactrian_camel` |
| `qin_han`, `tang_ming` | Guanzhong horses, `#46403e` black courtyard pigs, sheep, goats, cows, chickens, canal ducks & white geese; `ox_sledge` (`qin_han`), paddy `water_buffalo` (`#484c52`, `cows × 1.06`) + `donkey` (`tang_ming`) | `turkey`, ocean ships in inland Wei courts |
| `silk_sogdian` (c. 1300) | Two-humped `bactrian_camel` (`#9e6e44`, `horses × 1.24` w/ Bukhara bales), `#b8844c` Ferghana horses, `donkey`, sheep, goats, chickens, ducks | **`pigs`**, `turkey`, `ocean_ships` |
| `hanseatic`, `dutch_voc`, `georgian_british`, `victorian_industrial` | Heavy feathered quay dray `horses` (`× 1.08` in Georgian/Victorian), sheep, cows, pigs, chickens, canal/harbor ducks & geese, `ox_sledge` / `donkey` | `turkey` (medieval), `bactrian_camel`, motor trucks |
| `venetian` (1560), `postwar_japanese` (1965) | Courtyard `chickens`, lagoon/rice-parcel `ducks` (& `geese` in Venice); human porters / pushed kanban trolleys | **`horses` / `ox_wagons` on Venetian bridges**; `ox_sledges` inside 1965 plant |
| `mesoamerican` (628–1500 CE) | Domesticated `turkey` (*huexolotl* `#3c322e`, `chickens × 1.38`), Muscovy `ducks` (`#343836`), wild cottontail rabbits, doves, butterflies; human *tlameme* porters | **ALL Old World ungulates & fowl (`horses`, `cows`, `sheep`, `goats`, `pigs`, `chickens`, `donkey`, `camels`, `water_buffalo`, `wheeled_carts`)** |

---

## 4. Twelve Mandatory Fauna & Livestock Anti-Patterns (Never Ship)

| Anti-Pattern | Why It Breaks the *Tiny Glade* Look | Mandatory Solution in This Skill |
| :--- | :--- | :--- |
| **1. Primitive Sphere/Cylinder Quadrupeds or Poultry** | Assembling horses, cows, sheep, pigs, or chickens from `PartBuilder` spheres/capsules looks like shiny balloon-animal programmer art. | Use Tier 2 sculpted `animal-*.glb` rigs via `GLTFLoader` + `SkeletonUtils.clone` + `1` shared GPU atlas (`farm_livestock_glb_and_waterfowl.md`). |
| **2. Glossy / Un-tinted glTF PBR or Duplicate Atlas Uploads** | Raw glTF materials look plastic, and 10 `.glb` loads leak 10 duplicate atlas textures to VRAM. | Dispose embedded `.glb` maps on load, bind `1` shared `SRGBColorSpace` (`flipY = false`) atlas, and apply `roughness: 0.90` gouache `onBeforeCompile` + `#3b263e` plum belly bounce. |
| **3. Water-Walking Duck/Goose Stick Legs** | Placing unclipped waterfowl at `y = waterY` leaves birds standing atop glass on visible orange legs. | Sink hulls (`-0.115 m` ducks, `-0.160 m` geese), clip `vAnimalWorldPos.y < uWaterClipY` (`waterSurfaceY - 0.003`), and couple `getPondSwimmers()` to pond Kelvin V-wakes. |
| **4. Rigid-Loaf Rabbit Parabolas** | Translating a static crouched bunny lump along a sine arc looks like a stiff chess piece. | Stretch & arch `PART_BODY` `+44%` (`hopOpen`), reach forepaws `+0.96 rad` forward, kick 2-joint hind legs `+1.18 rad` back -> `-0.48 rad` belly gather, and stream ears `+0.62 rad`. |
| **5. Blocked-Path `0.0 m` Rabbit Hopping in Place** | Local random-angle sampling + tight `homePull` + blocked paths wedges rabbits into corners where `hopEnd == hopStart`. | Bake `0.34 m` `RabbitNavGrid` with walkable cobbles & gates + 8-connected Binary-Heap A* + **Hard Zero-Hop-In-Place Invariant** (`>= 0.26 m` step or replan A* into `"lookout"`!). |
| **6. Ground Foot-Sliding or Skating Hooves** | Translating horizontally during rabbit coils or running `Walk` clips at unsynced speed causes skating. | Advance rabbit `(x, z)` strictly while airborne (`u ∈ [0.13, 0.90]`), crossfade `.glb` clips over `0.32 s`, and scale `Walk` rate by `walkSpeed / walkRefSpeed`. |
| **7. Waist-Deep Sunk or Stacked Boulder Goats** | Analytic ground heights bury goats inside 3D boulders, and multi-goat rock wandering stacks 2 goats on 1 rock. | Lock **strictly 1** goat to `GOAT_ROCK_LEDGES[0]` (`<= 0.04 m`), raycast `Outcrop | Rock` top (`sampleGoatLedgeTopY`), and push ground herd outside `radius + 0.48 m`. |
| **8. Colliding Pens/Fences or Villager-Animal Clipping** | Adjacent fences intersecting or villagers walking straight through cows/sheep breaks immersion. | Keep **`>= 1.55 m` sunlit walkways** between pens (`PADDOCK_BOUNDS` vs `PIG_PEN_BOUNDS`) and enforce **`>= 1.46 m` center-biased villager bubbles** + `1.62 m` feed-gathering rings. |
| **9. Multi-Bead Snowman Squirrel Tails or `12 Hz` Buzz** | 3 stacked spheres pinch at poles, unguarded `mHaunch` shears the tail base, and fast flicks buzz nervously. | Sweep **one** `20×22` Frenet S-curve manifold, guard `mHaunch` with `pid < 4.5`, damp `tailPitch`, and use slow `0.25 Hz` sway + rare single nod. |
| **10. Intersecting Ping-Pong Critter Spheres or Non-Indexed Facets** | `IcosahedronGeometry` splits face normals and unblended lobes show harsh neck creases. | Build closed indexed grids (`buildSmoothLobe`) and blend normals `52%` toward `normalize(pos - bodyCore)`. |
| **11. Crowded Giant Birds, Square Butterfly Quads, or Photo-Freeze Drift** | `25 cm` birds crowded 3-to-an-arch, billboard quads, or `performance.now()` drift ruin macro & Freeze shots. | Keep birds petite (`0.50–0.70`, `1` per perch), use 3D 4-wing butterflies (`3.6–5.1 Hz`), and gate all updates on `dt = clamp(frozenElapsed - lastElapsed, 0, 0.1)` (`0.000000 m` Freeze drift!). |
| **12. Historical Livestock Anachronisms** | Spawning horses/chickens at 2550 BCE Giza, pigs in Judea/Sogdia, or cows/sheep in Pre-Columbian Mesoamerica. | Gate every scene animal list through `getCultureAnimalRoster(cultureId).assertNoAnachronisms(...)`. |

---

## 5. Quick-Start Dual-Tier Integration

```ts
import { createWoodlandFauna, createRomanFarmAnimals, getCultureAnimalRoster } from "@/engine/animals";

// 0. Validate historical livestock roster (fails loudly on anachronisms!)
const roster = getCultureAnimalRoster("roman");
roster.assertNoAnachronisms(["sheep", "goats", "horses", "cows", "pigs", "chickens", "ducks", "geese"]);

// 1. Tier 1: Procedural felted-mochi woodland birds, 4-phase A* rabbits, squirrels & butterflies
const woodlandFauna = createWoodlandFauna(scene, villa.anchors);

// 2. Tier 2: Sculpted .glb farmstead livestock (1 shared GPU atlas + gouache skinning + uWaterClipY)
const farmAnimals = createRomanFarmAnimals(scene, villa.anchors);

// 3. Render loop (100% Photo-Freeze safe: frozenElapsed stops advancing when paused):
woodlandFauna.update(frozenElapsed, atmoRig.state);
farmAnimals.update(
  frozenElapsed,
  atmoRig.state,
  villagers.getActiveFeedBroadcasts(), // Attracts pigs & 1.62m chicken ring on scatter_feed!
  villagers.getVillagerPositions()     // Enforces >= 1.46m center-biased villager bubbles!
);
cropFields.update(
  frozenElapsed,
  breeze,
  atmoRig.state,
  farmAnimals.getPondSwimmers()        // Couples live (x, z, speed) to pond Kelvin V-wakes!
);
```

---

## Mandatory Comprehensive Art & Visual Review Gate (NEVER Stop Early)

**NEVER declare woodland fauna or farmstead livestock done after `pnpm exec tsc --noEmit` compiles or after checking a distant wide shot!** Every instantiated species MUST be verified up close and in unpaused motion:

1. **Species-by-Species `2.0–4.0 m` Macro Inspection (`Freeze` ON):**
   - Zoom within `2.0–4.0 m` of **every species** (rabbits, squirrels, perched/soaring birds, butterflies, honeybees, horses, cattle/calves, sheep/lambs, rock & pasture goats, pigs/piglets, rooster/hens/chicks, pond/bank ducks, and pond/verge geese):
   - Confirm continuous organic silhouettes (`0` primitive sphere-blob quadrupeds, `0` crease seams!), matte `0.88–0.90` gouache shading, `#3b263e` plum belly bounce, crisp poultry combs/bills, `+2 cm` `#2c1c30` contact shadow puddles, and `0.000000 m` drift while `Freeze` is active.
   - **Waterline Grazing Check (`uWaterClipY`):** From a low water-grazing camera angle, verify pond ducks & geese sit nestled in the water with submerged legs cleanly discarded (`0` walking on top of water!) and visible concentric breast rings + Kelvin V-wakes.
   - **Rock-Ledge, Enclosure & Villager Check:** Confirm **only 1** goat stands flush atop `GOAT_ROCK_LEDGES[0]` (`0` sunken bodies, `0` stacked goats), adjacent enclosures maintain `>= 1.55 m` clear walkways, and villagers maintain `>= 1.46 m` clearance.
2. **Unpaused `t = 0 s / +4 s / +8 s` Trajectory & Biomechanics Audit (`Freeze` OFF):**
   - Capture sequential frames `4 s` apart (`0` console errors) and verify rabbits traverse `3.6–11.5 m` A* routes across cobbles and gates with full `+44%` mid-air body stretch & hind-leg kick (**`0` `0.0 m` hopping in place, `0` foot-sliding!**), while `.glb` livestock crossfade smoothly (`0.32 s`) between `Idle`, `Eat`, and speed-synced `Walk`.
