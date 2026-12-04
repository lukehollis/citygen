# Art review, Rome, 2026-12-02

First full review against the Tiny Glade references. Headless Chrome (Metal, 1600 x 1000, device pixel ratio 1), `/rome?...&freeze=1&hud=0&labels=0`, years 320, -700 and 1100, late afternoon (16.6 h) unless a station says otherwise. Captures, patch scripts and metric dumps are in `scratch/art-review-3/` (gitignored): `shots/r1`, `r2` are before; `gate-run-1`, `gate-run-2` are after.

Other sessions were editing and rebaking the same checkout during the review (houses, the city kit, ruins, the HUD). Differences between the before and after frames in house fronts, props and ruins are partly theirs.

## Findings and what was done

| # | Finding (station) | Cause | Fix | Shows |
|---|---|---|---|---|
| 1 | Squares and all shade read lavender to violet (`320-forum`, Trajan) | violet sky fill `#8c8ec8` on every upward face at low sun, violet ambient, plum AO `#3b263e`, plum contact shade, blue-magenta split tone | sky fill `#98a7c6`, warmed toward `#c4b5ae` as the sun drops; ambient `#9a9cb0`; AO `#3d3037`; contact shade umber; split-tone shadows nearer neutral (`scene.ts`, post pipeline, surface shader) | on reload |
| 2 | The roofscape was one saturated orange from every distance (`320-trastevere`, `320-horizon`) | each roof drew the mesh's clay with only a little per-tile shift, and everything finer faded within 100 m | four clay families per roof (bleached buff, terracotta, old umber, rose) with their own saturation, stronger per-tile firing, weather patches of 1 to 5 m that hold to about 4 m a pixel and leave their average beyond, lichen that fades later | on reload |
| 3 | Brick and stone walls covered in ringed discs (`320-emp-yard`, close roofs) | one "concentric lichen" disc per 0.54 m shader cell on 28% of cells | sparse ragged soft colonies (about one 1.6 m cell in eight, more where a damp mask says so), no rim; same on stone props | on reload |
| 4 | Plaster looked poxed: blobs with pale rims at even spacing on every wall (`320-subura-mid`) | flake and spall thresholds on value noise over the whole face | a damp-reach mask gathers distress; thresholds raised on the open face and kept at feet and corners; rims toned down | on reload |
| 5 | Streets up close were dark rectangles scattered on a pale ground (`320-subura-walk`, `320-trastevere-street`) | relief stones laid on a world-axis grid but each rotated to the street; coloured from the plan's basalt while the shader painted pale silex; meshed `SURF.plain`, so their tops took the wall-foot contact shade | `groundRelief.ts` rewritten: fitted Voronoi cells of one world lattice (tile across segments, crossroads and chunks), uniform joints, a joint-coloured bed that mosses in damp reaches, slightly domed tops, dressed sides, a lost stone now and then; shader silex recoloured to match and its joints narrowed and darkened | on reload |
| 6 | Big slabs showed a woven chequer under a low sun (`320-forum-low`) | the same crowned fan top on 1.3 m slabs | slab tops flat | on reload |
| 7 | Kerb slabs lay across the carriageway at every junction (`320-subura-walk`) | footways were cleared of obstacles except streets | each footway is clipped where it would stand on another street's carriageway; the earlier street's footway runs through a corner (`generate.ts`) | after rebake |
| 8 | Grass tufts stood in the middle of busy streets | the streamed grass asked the coarse ground mesh, which calls a quarter "earth" through its lanes | the grass, florets and spikes test the street quads themselves (`livingNature.ts`) | on reload |
| 9 | Lime-yellow trees, shrubs and bushes (`-700-palatine-huts`, `1100-abitato-street`, `320-emp-yard`) | yellow-green palettes under a warm sun and a warm canopy lift | the sage shift (the yellow a green carries over its blue moves out of red into blue) in the tree, leaf-card, prop-foliage and streamed-shrub shaders; the golden deciduous variant softened | on reload |
| 10 | Lit windows were blank cream rectangles (`320-subura-dusk`) | a flat emissive pane | a timber lattice over every shader window: dark diamonds by day, lit through at dusk, averaged beyond a pixel | on reload |
| 11 | Field boundaries ruler-straight (`320-country-near`) | undisplaced Voronoi edges | a second, tighter displacement of the lookup and a hedge that swells and thins | on reload |
| 12 | Market stalls on the Forum Romanum at 320 | the square's stall scatter ran in every era | stalls and their goods end at 46 BC on that square; its bankers' pavilions (an earlier design decision) stay (`props.ts`) | after rebake |

## Before and after (pixel gate metrics)

| Station | Metric | Before | After | Limit |
|---|---|---|---|---|
| `320-forum` | violet cast | 0.0745 | 0.0000 | 0.030 |
| `320-forum` close and Forum of Trajan (not stations) | violet cast | 0.136, 0.148 | not recaptured | 0.030 |
| `-700-forum` | lime | 0.0260 | 0.0000 | 0.006 |
| `-700-palatine-huts` | lime | 0.0116 | 0.0000 | 0.006 |
| `320-trastevere` | hot orange | 0.1527 | 0.0618 | 0.080 |
| `320-pantheon` | hot orange | 0.0933 | 0.0477 | 0.080 |
| `320-horizon` | hot orange | 0.0610 | 0.0484 | 0.080 |
| `320-subura-walk` | flat | 0.3009 | 0.2420 | 0.36 |

Surface audit, Rome 320: 10.4% of near structure in the core is `SURF.plain` (limit 14%); 4.9 m of 392.9 km of footway on another carriageway, all on regional roads at the edge of the land (limit 6 m); no stall on a ceremonial forum. Before the footway fix the slabs crossed at every junction; the before figure was not measured.

Paving relief cost (headless, Rome 320, one focus patch): Subura on foot (27 m radius) 925 stones, 9,070 triangles, 27 ms to build; Forum overview (63 m radius) 11,263 stones, 77,944 triangles, 123 ms. A first version with dressed sides on every stone cost 263,562 triangles at the Forum; the sides were dropped (the bed under the rim reads as the joint).

## Gates at the end of the review

Run on the final tree, after a full rebake (`pnpm bake:rome`, 12 eras) made by this review at about 22:40 to 22:55.

| Gate | Result |
|---|---|
| `art_surface_audit.ts --years -700,320,1100` | passed |
| `capture_art_stations.ts` (22 stations) then `art_frame_gate.py --sheets` | passed; two stations OPEN (below); frames and sheets in `scratch/art-review/2026-12-02/` |
| `pnpm exec tsc --noEmit`, skill scripts `tsc -p`, `eslint` on every touched file | clean |
| `city_layout_lock.ts --city rome --until 1419` | passed, no failures |
| `spatial_quality_audit.ts --years -700,320,1100 --max-buildings 26000` | passed, no failures |
| `pnpm bake:rome` then `pnpm bake:rome:verify` | baked and verified, 12 eras |
| `audit_baked_npc_grounding.ts` | passed: no calf, waist or deep burial, `heightAt` 0.0008 to 0.0014 ms a call |
| `living_city_quality_gate.ts` | **failed**: "Unnatural pedestrian walk speed: 3.34 m/s" (limit 3.3). The same failure, same figure, with this review's generation changes switched off in a scratch copy of the tree: it comes from crowd and route work other sessions had in the tree that evening (`crowd.ts`, `dayPlanRoute.ts`, `livingWorld.ts`), not from the footway or stall changes |

Not run: `verify_rome_simulation.ts`, `verify_reality_branches.ts`, `city_plan_audit.ts`, a production build (another session's server uses `.next`).

## Open defects

| Severity | Station | Defect | Tracked |
|---|---|---|---|
| P1 | `320-country-near` | the countryside is painted parcels: no hedgerow, wall, ditch or crop geometry at 300 m, sparse trees, little light and shade | ratchets on flat, detail, luma range |
| P1 | `320-trastevere-street` | a lane fronted by blank white piers and flat dark panels, long plain plaster | ratchets on flat, detail |
| P1 | `1100-forum` | ruined basilicas and temples read as flat grey lids with dark pyramid mounds (ruins were being reworked by another session during the review); the rule is stepped broken wall tops and overgrown rubble | not tracked by a metric: reference review |
| P1 | `320-horizon`, `320-campagna` | named forests are hard-edged dark shapes (one a trapezoid) on the far land | reference review |
| P1 | `1100-campus` | the medieval Campus Martius: tower houses as rows of near-identical orange boxes on a regular grid; saw-tooth edges where ground paint meets roads and paved precincts; ruined bath domes as flat orange discs; grass one flat green. The pixel gate passes this frame: only the reference review catches it | reference review |
| P2 | `-700-forum` | faint pale triangles and quads lie on the meadow (ground-cover polygons showing through) | next pass |
| P2 | all close stations | edges stair-step at device pixel ratio 1; the scene target asks for 4x MSAA but the frames do not show it | check on a 2x display before changing anything |
| P2 | `320-forum`, monuments | temple and basilica roofs are large planes with little tile relief from 200 m; honorary columns are thick and faceted; cavea seating and attic walls are plain | next pass |
| P2 | `320-subura-mid` | flue stacks on some houses (the contract allows them on bakeries, forges, fulleries and baths only); ivy leaves large and sparse | next pass (houses and the kit were being edited by another session) |
| P2 | `320-emporium` | houses on the far bank stand at the water's edge with no quay or bank between | next pass |
| P2 | night | lamps are points; they do not pool light on the ground or walls | next pass |

## Notes for the next reviewer

- `scratch/art-review-3/tools/shots.ts` is a step-list driver for one-off captures (evaluate, wait, shot); `capture_art_stations.ts` in this skill is the canonical one.
- A station camera placed inside geometry gives a broken frame (the first `forum-eye` try). Check a new station's frame by eye before adding it.
- The 16.6 h light is the hardest on colour: a fault in the sky fill or a palette shows there first. Keep at least one morning station.
