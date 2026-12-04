---
name: tiny-glade-city-art-direction
description: Art direction, level-of-detail targets, weathering grammar, street and square assemblage rules, and hard visual quality gates for Tiny Glade-style procedural cities, buildings and nature. Use before and after any change to how the city looks (surface shaders, lighting and grade, roofs, plaster, masonry, paving, foliage, props, streets, squares, fora, harbours, countryside, ruins), when reviewing captures against the Tiny Glade references, or when a view reads flat, noisy, garish, empty or assembled wrong.
---

# Tiny Glade City Art Direction

A view is finished when it would sit beside a Tiny Glade screenshot without apology: every surface made of something, worn by something, and grown over by something, in a warm light with quiet colour. Compiling, passing the layout lock and having no console errors say nothing about that. This skill says what to look for, where the look lives in the code, and which gates a change must pass.

Read [references/art_reference_read.md](references/art_reference_read.md) once before your first art change, and the latest review in `references/` (newest `art_review_*.md`) for the defects already found and the ones still open.

## The bar

The target is the reference frames. "Better than it was" and "the gate passes" are not the target: three reviews in a row found faults in frames that had passed every gate.

1. **Measure against the references, not against yesterday.** The pixel gate's limits are the reference frames' own numbers (`art_frame_gate.py --references` prints them; the derivation is at the top of the script). A frame that misses one is a defect whatever it scored before.
2. **A defect is fixed or it is a debt.** A debt is an `open` entry: the metric, a `ratchet` pulled in to what the frame measures, the date it was recorded (`since`), and an `issue` that says what is wrong in the frame and what would fix it. The gate fails a debt that is undated, undescribed, slack (the frame has improved and the ratchet was not pulled in), stale (met and still listed), older than `max_age_days` without the owner's written acceptance (`accepted_by`), or one more than `max_open`. The number of debts only comes down. Never write a debt to get a change through; write it because the frame shows it and you are not fixing it now, and say so in the review.
3. **Look where the fault would show.** Materials and joints at walking distance, patterns and repeats from above, silhouettes from the horizon, lights at dusk. Open every station frame at full size; a contact sheet hides exactly the faults this skill is about. Every era has a station on every rung of the ladder (walk, street, district, city) and one at dusk or night: when you work on an era with a rung missing, add the station first.
4. **Name the three worst things in every frame**, passing or not, with where they are. A review that finds nothing wrong in a frame has not looked at it. The worst thing in the best frame is the next pass's first job.
5. **Every fault that ships becomes a rule and, where it can be measured, a check.** Add its row to the anti-pattern table in the same change, and a check to `art_surface_audit.ts` or a limit to the pixel gate if a number can catch it. A check is set at what the world meets today, not at a comfortable distance from it.
6. **Look at a new thing from the ground and from the air before baking every era.** One era rebakes in seconds (`--era`). Turf that looked right at eye level was a camouflage pattern from above; a kitchen bed that looked right from above was a plank at eye level.
7. **Find the cause before changing anything.** When a gate fails, make one experiment that would prove your explanation wrong, and run it. (A hot-orange failure was taken for a frame captured before its detail had streamed in; waiting did not change the frame; the cause was a wash drawn at full strength.)
8. **One gate at a time, on the final tree.** Never run a second generation, bake or capture beside a gate. After the last change: rebake, run every gate, capture every station again, then write. A number in the review comes from that last run or says which run it is from.
9. **Report what is true.** State each failure with its number and its cause if you know it; say what was not run, what was not measured, and what another session changed. Do not round a near miss into a pass or describe a debt as done.
10. **Several rounds, never one.** Capture a baseline before changing anything; then capture, judge at full size, fix and capture again at least three times, the last round at walking distance in every era touched. Stopping after the first round that passes the gates is the commonest way this work has failed. If time runs out, say what is still open; do not call it finished.

A change to the look is done when: every gate exits 0 on the final tree after the final bake; every station was captured after the last change and read at full size; the review is written with scores, the three worst things per frame, before and after frames and metrics, and every debt; and this skill carries any new rule the work taught.

## What the references are made of

The reference frames are in `scratch/tiny-glade-reference/` (`official-01..09.jpg`, `community/`). Eight things make their look; check a capture for each.

1. **Things are built from pieces.** Walls are stones of different sizes, roofs are tiles each of its own colour, paths are fitted flags with dark joints. Nothing is one flat tint.
2. **Wear follows a cause.** Moss where water sits, stain under a ledge, plaster lost at the foot and the corner, a path worn pale down its middle. The open face of a wall is mostly whole.
3. **Edges are soft and broken.** Wall tops step and crumble, eaves sag, corners are rubbed, field and garden bounds wander. No ruler lines, no hard-edged stamps.
4. **Plants take hold.** Ivy with real leaves on a wall, grass in the joints at a wall's foot, flowers at a doorstep, a pot on a sill. Planting gathers in clusters; a busy carriageway is bare.
5. **Colour is quiet and related.** Cream, ochre, rust, umber, sage, mint, slate. One saturated accent at most (a banner, a flower). Greens lean sage and mint, never lime. Shade is a cool grey or a warm umber, never purple.
6. **Light is warm and soft.** A low warm sun, long soft shadows, bounce in the shade, a gentle falloff with distance and a slight tilt-shift.
7. **Dusk glows.** Windows are latticed and lit warm, lamps pool light, the sky goes blue. Night is readable, never black.
8. **Life is placed, not scattered.** A barrel by a door, bunting across a yard, a cart at a kerb: two or three things that belong together, with space around them.

## The detail ladder

Detail is owed at every distance, and it is a different detail at each. A surface that only looks made-of-something within 20 m fails from the air; one that only reads from the air fails on foot.

| Distance to the eye | What must read | Carried by |
|---|---|---|
| **Walk, up to 30 m** | single stones, tiles, bricks and their joints; cracks, flakes, moss, lichen; window lattices; leaves, petals; props with their own wear | streamed relief (`groundRelief.ts`), detail solids, the fine terms of the surface shader, instanced planting and props |
| **Street, 30 to 150 m** | courses and bonds; the pattern of a roof; plaster lost at feet and corners; awnings, balconies, shutters, planting clusters; the paving's stones | near structure, shader terms that fade with `fwidth`, props to their view distance |
| **District, 150 to 600 m** | each roof its own clay and age, weather in patches, moss at eaves; walls differing house to house; street surfaces darker than squares; trees as soft crowns | per-roof and per-house keys in the shader (`roofKey`, `bh`), patch terms that fade last (`farPatch`), far hulls with their true roof form |
| **City, over 600 m** | quarters distinct in tone; river, walls, green breaks; relief by shading; fields and woods with soft bounds | far hulls, ground and `farLand` shaders, haze |

Rules that follow from the ladder:

- **Fade to the average, never to nothing.** When a pattern falls below a pixel it must leave its mean colour behind (`mix(mean, pattern, fade)`), or the surface lightens, darkens or flickers with distance. Roof patches, silex joints and window lattices all do this.
- **A typed surface, always.** `SURF.plain` is for small trim. Walls take `SURF.plaster` or `SURF.masonry`, roofs `SURF.roof`, paving `SURF.paving`, timber `SURF.wood`, so the shader can lay courses, wash and wear on them. The surface audit caps the plain share.
- **Variation is keyed, not random per pixel.** One hash per roof, house, stone or tile gives it a family and an age; noise inside that gives it grain.

## Weathering grammar

- **Place wear by cause**: bias every wear term by height above the foot, distance to a corner, slope, or a slow "damp reach" mask some metres across. Then leave the rest of the face alone.
- **Never scatter evenly.** A threshold on plain value noise over a whole wall gives blobs at regular spacing: it reads as pox. A hash-selected disc per grid cell gives polka dots.
- **No perfect shapes, no drawn rims.** Break every outline with noise, soften it over a third of its radius, and do not outline a patch with a paler or darker ring.
- **Stain in the material's own colours.** Plaster spalls to the brick or tufa under it. Travertine and marble take grey and ochre water stain, moss and lichen; they never show red brick.
- **Moss and lichen are sparse and soft**: moss low and on north-facing or shaded eaves, lichen in a few ragged colonies. Sage and ochre, low opacity.

## Assemblage rules

- **Streets**: fitted polygonal stones (no grid, no honeycomb, joints dark and narrow); a kerb or footway stops at every crossing; grass and weeds only at wall feet, kerbs and corners; beaten earth is patched with damp, stones and straw, never one tan.
- **Shopfronts**: a row of tabernae is built bay by bay between dressed piers: threshold, timber lintel, the mezzanine's small window over it, and in the opening a counter, boarded shutters or the open shop (`tabernae()` in `houses.ts`). Never one long dark slab behind plain posts.
- **Squares and fora**: slabs coursed along the square, flat-topped, tight-jointed. A ceremonial forum is clear of stalls, taverns and pavilions; its furniture is statues, altars, columns, a fountain, a planted bed. Markets cluster stalls in rows with their goods beside them and leave the centre and the sightlines open.
- **Roofs**: no two neighbours the same clay; classical Mediterranean houses vent at the ridge, with flue stacks only on bakeries, forges, fulleries and baths.
- **Monuments**: stained at the foot and under every cornice; a clean apron without orphan paving slivers; no market on the steps.
- **Ruins**: a hall, a cella or a block of rooms is a volume, not a wall: its outer walls stand, broken to uneven stepped heights and open to the sky (corners outlast the middles, one side is often down to its footing); a round hall stands as a broken ring; an arcade falls in runs, a fallen run leaving only pier stumps; a podium that carries a building is solid and stays. Rubble lies in low rounded heaps going green at the walls' feet, never a pyramid. Pavements are no longer swept or whole: slabs are robbed out in patches with the earth bed showing (a paving surface's `b` tells the shader how far gone), their colour goes toward the earth and soil gathers on them in small dull patches; the precinct's ground goes under earth and its apron back to the land. Wall tops show the rubble core. (`ruinify` in `ruins.ts`: `brokenShell`, `brokenWall`, `rubbleHeap`, `turfOn`, `robbed`.)
- **A medieval town of the south** (Rome's abitato): rows of ordinary low houses of one to three floors in reused brick, tufelli or worn render, with a portico on mismatched spolia columns, an outside stair or a shop arch, under low roofs of mixed tile; the tower house on a few lots in a hundred, gathered into enclaves, no two the same height or crown. Never a tower on every lot, never the north's steep roofs, slate and dormers. A blueprint that is not house-shaped returns its own `farHull`, or its silhouette is lost at distance.
- **Gardens among houses**: a kitchen bed is 2–3 soft, varied tilled-earth patches with leafy clumps and a path beside them (never 5 tight high-contrast barcode stripes); a hedge is bushes of different heights run together. Never a long raised slab of green or brown.
- **Organic, clustered prop assemblage (never ruler-straight conveyor belts or wall-clipping props)**: props on portico courtyards (Saepta Julia, Porticus Octaviae), fora, plazas, markets, and monument aprons MUST be arranged as asymmetric, lived-in pockets of 1–4 complementary pieces (angled naturally with `±0.24–0.55 rad` human yaw scatter and irregular variable strides) separated by wide sunlit open stone breathing bays. **NEVER** stamp props on fixed `vOffsets × uStep` parallel runways, mechanical Cartesian `rowGap × colGap` grids, uniform concentric gear rings, `idx % 6` perimeter marches, or symmetric inline `sub2 — lead — sub1` barbells. Always pass the pre-prop architectural `WalkSurfaceIndex` into `placeProps()` so `clearUrban()` validates every prop's rotated footprint (`isFootprintClear` with `+0.85 m` margin inside courtyards) and **ZERO** props ever clip monument balustrade walls, columns, colonnades, or reflecting basins.
- **Ground paint**: the land's grid is coarse (a vertex every 6 to 20 m). The ground shader chooses each fragment's surface from the corners' weights and noise, so an edge wanders through the cell; nothing narrower than the grid is painted on it at all (a road is drawn by its own quad). Meadow carries drifts of a hundred metres (sun-dried reaches, damp hollows) that hold from the air. Bushes stand in thickets with open sward between.
- **Harbour and river**: cargo in stacks by the cranes, masonry dark and mossed at the waterline, no building standing in the water.
- **Countryside**: field bounds wander and carry a real hedge (shrub clumps with an elm, oak or poplar every so often) planted on the very bounds the ground shader paints; plots are worked in soft strips, with shocks in the cut corn, fallow lands and poppy drifts; woods have feathered edges and mixed crowns; nothing is a hard-edged polygon or a ruled row.
- **Paint and geometry agree**: when a shader paints a layout that geometry must stand on (the arable plots and their hedges), the layout is computed once more on the CPU from the same hash, noise and constants (`fieldPlots.ts` mirrors the Field branch of the ground shader). Change both sides together; the surface audit checks the mirror inverts and the hedges stand on the bounds, and the `320-country-near` station shows whether they still match the paint.
- **Trees and shrubs**: sage, olive and mint crowns, soft dabs; never inside a building, never lime.
- **Dusk & night glow like Tiny Glade (`official-03.jpg`, `official-05.jpg`, `official-08.jpg`)**:
  - **Deep cobalt-teal night ambient (never plum/purple, never black):** keep night sky fill, ground fill, bounce, moonlight, and AO tint strictly in cobalt-teal (`G > R`, e.g. `#386299` sky, `#1c3350` ground, `#182840` AO) so moonlit travertine plazas and stonework stay clean blue (`violet_cast <= 0.09`, never `0.20+` lavender) while remaining crisply readable (`luma_p95 >= 0.30`, `detail >= 0.010`).
  - **Real glowing light that pools on surfaces (`nightGlow.ts` + `tinyGladeCityPostPipeline.ts` + `tinyGladeCityMaterials.ts`):** never leave street lamps, braziers, or windows as flat unbloomed yellow stickers, and never drop giant white fog-balls over lamps. Combine: (1) a reusable pool of dynamic `PointLight`s (`intensity = 0` by day) near the camera focus/foreground for true 3D normal-aware warmth on walls, arches, carts, and thatched cones; (2) delicate jewel-sized billboard glow coronas (`haloR ~ 0.45–0.85 m`, `distGrow <= 1.55`, RGB additive with `Zero/One` alpha blending so Contact AO `sceneTarget.a` is never disturbed); (3) slope-aligned soft Gaussian ground light pools grounded on `walkSurface.heightAt` with restrained alpha (`<= 0.34`) so paving joints stay visible through the warm pool; (4) adaptive dusk/night bloom (daytime untouched at `0.13 / 0.44 / 0.98`, night ramped softly to `~0.26 / 0.54 / 0.72` so window lattices stay sharp); (5) lit diamond-latticed windows on **both** `SURF.facade` walls AND true 3D vernacular window apertures (`SURF.glass` and `#302a30`/`#302830`) with warm sill/frame/shutter spill; and (6) era-faithful light sources (Iron Age hut doorways & yard fires with rising embers; Classical lamps, braziers, shrines & basilica arches; Medieval lane & bottega lanterns; **zero** architectural porch/arcade lights on ruined sites where `year >= site.ruin`).
  - **Restrained handheld night lights:** citizens at night do NOT form a torchlight mob — only night-watch patrols, escort retainers, and a small fraction of lone walkers carry lanterns (`<= 18%` early twilight, `<= 28%` deep night, `<= 14%` standing, `0%` children/escorted patrons, max 1 per conversing pair), with spatial deduplication on carried lantern pools so nearby carriers never stack into white-out glare.

## Anti-patterns (each one was shipped once)

| It looks like | The cause | The cure |
|---|---|---|
| Lavender squares, purple shade | violet sky fill plus plum AO, plum contact shade and a blue-magenta split tone, stacked | cool grey-blue sky fill warmed at low sun (`HEMI_SKY`, `HEMI_SKY_LOW`), umber AO and contact shade |
| One orange roofscape | every roof the mesh's saturated clay | clay families per roof, per-tile firing, weather patches that survive distance |
| Polka-dot lichen | one ringed disc per shader grid cell | sparse ragged colonies, no rim |
| Pox on plaster | thresholded noise over the whole wall, pale rims | distress gathered at feet, corners and damp reaches |
| Dark tiles scattered on a pale street | relief stones rotated on an unrotated grid, coloured unlike the shader's paving, shaded as a wall's foot | one world lattice of fitted cells with a joint-coloured bed; tops meshed as paving |
| Woven chequer on a square | crowned fan facets on big slabs under a low sun | slab tops flat |
| Kerb stones across the road | footways cleared of everything but streets | clip each footway at other streets' carriageways |
| Grass in the carriageway | grass placed by the coarse ground mesh's surface | test the street quads themselves |
| Lime bushes and trees | yellow-green under a warm sun | move the yellow of a green out of red into blue (the sage shift) |
| Blank glowing window panes | a flat emissive rectangle | a timber lattice over the opening, lit through |
| Hard-edged fields and forest stamps | straight Voronoi edges, unfeathered polygons | displace the lookup, vary the hedge, feather the bound |
| Bare painted fields | plots drawn only in the shader, nothing standing on them | mirror the plot layout on the CPU and plant the bounds; give the paint strips, shocks and grain that survive to a kilometre |
| Shops as a dark slab behind posts | one box for a whole frontage | build each bay: threshold, lintel, mezzanine window, counter or shutters |
| Square flowers, square pebbles | a whole hash cell tinted | a round mark off-centre in its cell |
| A new planting starves another | everything pushed into one capped tree list | keep the new planting in its own list, added after the capped ones |
| A forest of identical towers | the only blueprint for a culture was the tower house, so every lot that fitted got one | an ordinary house blueprint for the rest; the special one gated by a position hash and a slow enclave field (`isCasaTorreLot`) |
| A northern town in the south | the culture's stock palette (slate, cream) and a steep roof pitch used whatever the biome | the era's own colours when the quarter's culture is the era's; the low pitch in a Mediterranean biome |
| Grey lids and coloured discs over ruins | a building's volume cut down flat; a drum cut flat | walls round an open volume at stepped heights; a broken ring |
| A tent pitched in a ruin | rubble as one pyramid | low rounded heaps, earthed over |
| Camouflage on a pavement | turf as one bright polygon on a platform | several small rounded patches in the dull olive of the ground |
| A ruin on a swept pavement | the standing building's paving and precinct ground kept through its ruin | slabs robbed out in patches by the paving shader (`b` on the surface), the precinct's ground cover ended when the building falls |
| Saw teeth along roads and precincts | the ground's surface taken per triangle of a 20 m grid; road colour painted on the vertices that fell inside the road | surface chosen per fragment from interpolated corner weights and noise; roads not painted on the grid |
| Planks on the grass | garden beds and hedges as long boxes of green and brown | low earth beds with plants on them; a hedge of bushes |
| Polka-dot bushes | one bush in every so many cells, evenly | a slow thicket field: crowded in places, open sward between |
| Kiln-orange brick | per-brick tones that all pushed toward red and away from blue | mixed tones (rose, brown, pale yellow, over-burnt grey) pulled a quarter of the way to grey |
| A house front in fresh orange paint | an era palette's red-orange wash drawn at full strength over a whole wall | the plaster shader pulls red-orange washes toward their own grey (`hotWash` in `tgPlaster`); creams and ochres are left alone |
| Props marching in ruler-straight conveyor rows or concentric gear rings | fixed `vOffsets × uStep` portico lanes, Cartesian `rowGap × colGap` stall grids, `idx % 6` edge marches, or symmetric `sub2 — lead — sub1` barbells | irregular variable-stride asymmetric pockets of 1–4 complementary pieces (`±0.24–0.55 rad` yaw scatter) separated by wide open paved breathing bays; enforced by `art_surface_audit.ts` Check #11 |
| Stalls, pergolas or planters impaling monument balustrade walls or pools | `placeProps()` passed `ownIgnore` on courtyards without checking interior architectural solids (`detail: true` walls were also skipped by `WalkSurfaceBuilder`) | retain substantial ground-level `detail` solids in `WalkSurfaceBuilder`, pass pre-prop `archWalkSurface` into `placeProps()`, and validate rotated footprints via `isFootprintClear()`; enforced by `art_surface_audit.ts` Check #11b |
| A torchlight mob at night (everyone in a plaza or street holding a glowing torch/lantern) | flat high civilian night-lantern probability (`>= 0.70`) or handing lanterns to every standing citizen, supply porter, child, or both partners in a conversation pair | gate `carriedPropAt()` by role, posture (`walking`), social relation, era, and twilight depth (`<= 18%` early twilight, `<= 28%` deep night, `<= 14%` standing, `0%` children & escorted patrons, max 1 per conversing pair); enforced by `living_city_quality_gate.ts` Gate 6C |
| Flat cold dusk/night with unlit 3D windows and lamps that cast no glow or light pool | facade window emission capped below bloom threshold, fixed daytime bloom (`0.13 / 0.98`), 3D vernacular window recesses (`#302a30`) left dark/plain, and zero local warm lights or ground light pools | adaptive dusk/night bloom (`~0.26 / 0.72` at night, daytime untouched), warm window sill/frame spill + lit 3D vernacular transennae, and `CityNightGlowLayer` (pooled dynamic `PointLight`s, slope-aligned warm ground pools, delicate jewel coronas, rising hearth/brazier embers, and era-authentic Iron Age/Medieval fires & lanterns) |
| Giant white-hot fogballs hovering over street lamps or crowds at night | oversized additive billboard coronas (`haloR >= 1.5 m`, `distGrow >= 2.5`) or un-deduplicated carried lantern pools summing past white in crowds | keep static coronas jewel-sized (`haloR ~ 0.48–0.85 m`, `distGrow <= 1.55`) with amber-gold core falloff, let ground pools and 3D `PointLight`s carry the broad warm spill, and spatially deduplicate overlapping carried lantern pools |
| Lavender/violet travertine plazas at night (`violet_cast > 0.20`) | plum night ground fill (`#2e2244`), plum night AO tint (`#3d3037`), warm orange night bounce, and violet-biased night split-tone | keep night sky/ground/bounce/AO/moonlight cleanly cobalt-teal (`G > R`, e.g. `#386299` / `#1c3350` / `#182840`) and enforce `violet_cast <= 0.09` on `dusk` and `night` in `art_frame_gate.py` |
| Player-facing UI exposing internal style/tool names ("Sculpting Tiny Glade", "Blender 5.0") or plum loader backdrop | placeholder developer copy and `#4d394b` loader gradient left in `src/app/` and `src/components/` | zero internal branding in player UI; wire period-authentic Pompeian-umber/gold typed `RomeLoadingScreen` with era-specific `A·V·C` date, real stages, and Roman chronicles; enforced by `art_surface_audit.ts` Check #12 |

## Where the look lives

| File | Holds |
|---|---|
| `src/art-db/materials/tinyGladeCityMaterials.ts` | surface shader (plaster, facade windows, roofs, paving, masonry, foliage), ground, water, tree, leaf-card, prop and far-land shaders |
| `src/art-db/materials/tinyGladeCityPostPipeline.ts` | contact AO and its tint, bloom, tilt-shift, filmic grade, split tone |
| `src/worlds/cities/engine/scene.ts` | sun, sky fill, ambient and bounce colours by hour (including cobalt-teal night lighting); detail streaming |
| `src/worlds/cities/engine/nightGlow.ts` | `CityNightGlowLayer`: pooled dynamic night `PointLight`s, delicate billboard glow coronas, slope-aligned warm ground light pools, rising hearth/brazier embers, and carried lantern light pools |
| `src/worlds/cities/engine/livingWorld.ts`, `crowd.ts` | restrained nighttime lantern-carrying rules (`carriedPropAt`) and core-only glowing carried lantern mesh |
| `src/worlds/cities/engine/groundRelief.ts` | close-up paving stones and slabs |
| `src/worlds/cities/engine/livingNature.ts` | streamed grass, flowers, shrubs, ivy and their shaders |
| `src/worlds/cities/engine/trees.ts`, `planting.ts`, `props.ts` | tree palettes and forms, urban planting, prop placement on streets and squares |
| `src/worlds/cities/engine/generate.ts`, `streets.ts`, `ruins.ts`, `campagna.ts` | street surfaces and footways, ruin forms, countryside |
| `src/worlds/cities/engine/land.ts`, `fieldPlots.ts` | countryside parcels, woods and hedgerows; the CPU mirror of the shader's arable plots |
| `src/worlds/cities/engine/houses.ts` | the older house generator: bodies, tabernae shopfronts, courts; which lots take a blueprint and the far hull that stands for it |
| `src/art-db/vernacular/rome/*.ts` | the house blueprints; `v15_medieval_roman_casa_torre.ts` holds the medieval tower house, the ordinary row house and the rule for which lot gets which |
| `src/worlds/cities/engine/ruins.ts` | what a building becomes when it falls to ruin |
| `src/worlds/cities/engine/gaps.ts` | kitchen gardens, orchards and yards in the open ground among houses |

Shader, lighting, relief and streamed-nature changes show on reload. Anything that changes generated solids or props (`generate.ts`, `props.ts`, `houses.ts`, blueprints, `ruins.ts`) shows only after a rebake (`tiny-glade-city-baked-worlds`). Bump the material's `customProgramCacheKey` whenever its GLSL changes.

## Hard gates

Run all four, in order and one at a time, for every change to the look. A change is not done until each exits 0 on the final tree and the review is written (see "The bar").

```bash
# 1. Surfaces and assemblage, headless (about 40 s an era)
bun .agents/skills/tiny-glade-city-art-direction/scripts/art_surface_audit.ts --city rome --years -700,320,1100

# 2. Capture the review stations (a server must be running; use localhost, never 127.0.0.1)
bun .agents/skills/tiny-glade-city-art-direction/scripts/capture_art_stations.ts --out scratch/art-review/<date>

# 3. Pixel gate, and the side-by-side sheets for the review
uv run --with pillow --with numpy python \
  .agents/skills/tiny-glade-city-art-direction/scripts/art_frame_gate.py scratch/art-review/<date> --sheets

# 4. Static checks for the files touched
pnpm exec tsc --noEmit && pnpm exec tsc -p .agents/skills/tiny-glade-city-art-direction/scripts/tsconfig.json --noEmit
pnpm exec eslint <touched-files> --max-warnings=0
```

- **Surface audit** fails on: more than 14% of near structure in the core left `SURF.plain`; more than 6 m of footway on another street's carriageway; a stall, pavilion or tavern on an imperial forum or a food stall on the Forum Romanum after 46 BC; relief stones that overlap, gap or stand more than 0.08 m proud; a plot mirror that does not invert, or fewer than 3,000 hedge plants on the painted plot bounds in an era that farms; a ruined hall cut to a flat block, a round hall left as a solid drum, a pyramid of rubble, a hollowed podium or an arcade level from end to end (forty synthetic precincts through `ruinify`); in a medieval era more than 8% of houses as tower houses, fewer than 40 towers once they exist, or more than 12% generic blocks; a long low slab of foliage lying on the ground; a ground shader that takes a triangle's surface from one corner; **Check #11**: any large open courtyard/forum/portico collapsing `>= 24` props into `<= 4` thin conveyor-belt strips (`> 72%` share or spacing CV `< 0.22`) or placing ANY prop clipping Saepta Julia's marble balustrade walls or central reflecting pool; **OR Check #12**: ANY `"Tiny Glade"` or `"Blender X.Y"` string leaking into player-facing UI code (`src/app/**`, `src/components/**`) or missing the period-authentic typed `<RomeLoadingScreen>` component.
- **Pixel gate** fails a frame on a violet cast, lime foliage, saturated orange, too much flat area, too little detail, a crushed or washed-out range, or a dusk or night that is black, unlit or unreadable. Limits are per station kind in `art_frame_gate.py` and are derived from the reference frames (violet 0.015, lime 0.001, hot orange 0.03; tonal range 0.44, or 0.30 from afar; flat 0.20 / 0.10 / 0.06 at street, district and city distance; detail 0.024 to 0.025). Stations are in `scripts/art_stations.json`.
- **Debts, not excuses.** See "The bar" above. The gate prints each `open` entry with its age and fails one that is undated, undescribed, slack, stale or overdue, and a list longer than `max_open`. After a pass that improved frames, run the gate with `--tighten`: it deletes the debts that are paid, pulls every ratchet in to the measured value and lowers `max_open`. Raise `max_open` only for a new station's own defects, in the same change as the review that describes them.
- Limits tighten with evidence (a new reference frame, or a `--references` table) and never loosen to pass a change. The surface audit's limits sit at what the generated world meets today; one is loosened only with the reason written in the review.
- **A day frame that is almost one flat tone** means the station's camera is inside a tree, a wall or the ground (generated things move when generation changes). Move the camera to open air above the crowns and check the new frame by eye; never ratchet it.
- **The capture waits for the picture to stop changing** (`--max-settle`, 45 s): near detail streams in after the camera lands, slowly on a loaded machine. Before blaming a station's failure on that, look at the frame: plain far hulls where detailed houses should be would be the sign, and a generic block that really stands there is not.
- **Time budgets fail on a loaded machine.** The spatial audit allows 90 s to generate an era. Run the gates one at a time; if a budget fails with every content check at zero, profile the era (`bun --cpu-prof`) to see what your change costs before deciding it is the load.
- Generation changes that draw from the shared random stream (thinning a wood, adding a parcel pass) move later trees and props. That is allowed, but re-capture every station afterwards, not only the ones you meant to change.

## The reference review (the gate pixels cannot run)

Open every frame at full size, then its sheet in `<out>/sheets/` (the frame beside its reference), and score the frame on the eight properties above: 0 absent, 1 partly, 2 there, as hard as you would score someone else's work. A 2 means a viewer could not tell the frame from the reference on that property. Record the scores, for every 0 or 1 one line saying what is missing and where, and the three worst things in the frame whatever it scored. Then classify:

| Severity | Means | Action |
|---|---|---|
| **P0** | broken: holes, floating or buried geometry, z-fighting, placeholder boxes, a surface with no material | fix before anything else |
| **P1** | off-style: any anti-pattern above, a property scored 0, a wrong assemblage | fix, or record as an open ratchet with its station |
| **P2** | polish: a property scored 1 | list for the next pass |

A station passes at 14 of 16 with no 0, and a close station (walking distance) only with a 2 on each of the first three properties (built from pieces, wear by cause, soft broken edges). A station that does not pass is a P1 with its defects listed, even when the pixel gate passes it. Write the review to `references/art_review_<date>.md`: scores, the three worst things per frame, defects with station and coordinates, what was fixed and how, before and after frames and metrics, every debt, and what was not run. Then fix, rebake if generation changed, and capture again until the fixed stations pass.

## Adding or changing a look

1. Find the reference frame that shows the thing and say in one sentence what makes it read there.
2. Decide which rung of the ladder carries it, and what it fades to.
3. Key the variation (a hash per object), place the wear by cause, break every edge.
4. Capture the affected stations before and after; put both in the review.
5. Run the gates. For generation changes also run the gates of `tiny-glade-city-generation` and rebake.

## Additional resources

- [references/art_reference_read.md](references/art_reference_read.md): each reference frame, what to take from it, and the palette.
- [references/art_review_2026-12-02.md](references/art_review_2026-12-02.md): the first full review of Rome: findings, fixes, metrics, open defects.
- [references/art_review_2026-12-02_pass2.md](references/art_review_2026-12-02_pass2.md): the second pass: hedged and worked countryside, tabernae shopfronts, close-range grain.
- [references/art_review_2026-12-03.md](references/art_review_2026-12-03.md): the medieval pass: the abitato's houses and towers, ruins, ground paint, gardens.
- [references/art_review_2026-12-03_night_glow.md](references/art_review_2026-12-03_night_glow.md): the dusk & night pass: restrained NPC lanterns, Tiny Glade glowing pools/coronas/PointLights, lit 3D vernacular windows, and cobalt-teal night calibration.
