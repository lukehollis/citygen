# Art review, pass 2, Rome, 2026-12-02 to 03

The second pass took the two stations the first review left open, `320-country-near` and `320-trastevere-street`, and the hard-edged forests of the far views. Same capture set-up as the first review. Frames and sheets: `scratch/art-review/2026-12-02-pass2/`; working captures and patch scripts: `scratch/art-review-3/` (`pass2-*`, `patches/patch7` to `patch10`).

## What was done

| # | Finding (station) | Cause | Fix | Shows |
|---|---|---|---|---|
| 1 | The countryside was painted parcels with nothing standing on them (`320-country-near`) | the arable plots exist only in the ground shader; the CPU's own parcels are a different, blurrier layout, so nothing could be planted on the visible bounds | `fieldPlots.ts` computes the shader's plots again on the CPU (same hash in single precision, noise, displacement, basis, Voronoi sites, hedge breaks). `plotHedgerows` in `land.ts` plants 11,000 shrub clumps and boundary trees (elm, oak, holm oak, poplar: the arbustum) on those bounds out to 4.3 km, nearest the city first, from position hashes only | after rebake |
| 2 | Plots were one flat tint each | the Field shader had a plot tint, faint furrows and a border | lands (strips of 9 to 16 m, soft and wandering, averaged beyond a kilometre), fallow lands, poppy drifts, shocks of sheaves with shadows in the cut corn (faded out within a stone's throw, where paint would show), crop grain at half a metre and three metres, stronger furrows on tilled plots; meadow mottled at 13 m and 3 m | on reload |
| 3 | Poppies, meadow flowers and yard pebbles were whole square hash cells | `step(hash)` on a cell | round marks off-centre in their cells | on reload |
| 4 | A new planting can starve another | the generator caps yard, court and garden trees against the length of one shared tree list; 11,000 hedge plants pushed it past the caps and the medieval era lost about 5,000 figs, olives and citrus | hedgerows are returned as `Countryside.hedgerows` and added after every capped planting | after rebake |
| 5 | The lane's shops were one long dark slab behind plain white posts (`320-trastevere-street`) | the older house generator drew a frontage's tabernae as one box and a row of plain piers | `tabernae()` in `houses.ts`: per bay, dressed ashlar piers with plinth and impost, a worn threshold, a timber lintel, the mezzanine wall with its small window, and a counter with a marble top, boarded shutters (shut or part drawn) or the open shop; chance from the bay's position | after rebake |
| 6 | Beaten earth was one tan up close (the lane's foreground, every yard) | broad mottling only | damp patches a pace across, fist-sized stones with shadows, straw, in both the ground shader's earth and the street quads' earth style | on reload |
| 7 | Long plaster faces read flat at eye level | wash variation too faint | the float's sweeps in the render and a little more cloud in the wash | on reload |
| 8 | Named forests ended on stamped outlines (`320-campagna`, `320-horizon`) | full tree density and forest floor right up to the last forest parcel; a straight interpolated edge on the far land | trees thin to a fifth and the floor's paint gives way toward a wood's edge (`woodDepth`), the floor's surface threshold and parcel paint are broken by noise, meadow painted toward woodland keeps the shade, and the far-land shader breaks its edge with noise | after rebake (trees, paint) and on reload (shaders) |

## Before and after

| Station | Metric | After pass 1 | After pass 2 | Limit |
|---|---|---|---|---|
| `320-country-near` | flat | 0.4605 | 0.0643 | 0.20 (now met: open entry removed) |
| `320-country-near` | detail | 0.0083 | 0.0164 | 0.022 (open, ratchet 0.015) |
| `320-country-near` | tonal range | 0.1210 | 0.1751 | 0.34 (open, ratchet 0.16) |
| `320-trastevere-street` | flat | 0.4897 | 0.4631 | 0.36 (open, ratchet 0.48) |
| `320-trastevere-street` | detail | 0.0129 | 0.0128 | 0.018 (open, ratchet 0.012) |

The lane's numbers barely moved although its shopfronts are rebuilt: the frame is mostly upper wall, dark shop interior and foreground, and the pixel gate measures the frame. The reference review is what records that the shopfronts now read as tabernae.

Surface audit, Rome 320: 10,235 of 16,061 shrubs stand on a painted plot bound (1100: 10,706 of 19,814); the plot mirror inverts its displacement to within a millimetre. Trees at 320: 65,548 before, 75,000 after.

## The gate caught a broken station

After the forest-edge change moved the Iron Age woods' trees, a tree stood exactly where `-700-palatine-huts` had its camera 12 m up: the frame was the inside of a crown (flat 0.99, detail 0.0003) and the gate failed it. The station now rides above the crowns and looks at the hut village (`cam [-230, 60, 70, -30, 30]`), and the gate prints a hint when a day frame is almost one flat tone. A station must not sit where generated things can move into it.

## Gates at the end of the pass

Run in sequence on the final tree; logs in `scratch/art-review-3/gates2/`.

| Gate | Result |
|---|---|
| `city_layout_lock.ts --city rome --until 1419` | passed, no failures |
| `spatial_quality_audit.ts --years -700,320,1100 --max-buildings 26000` | passed, no failures |
| `art_surface_audit.ts --years -700,320,1100` (with the new hedgerow and plot-mirror checks) | passed |
| `pnpm bake:rome` then `pnpm bake:rome:verify` | baked and verified, 12 eras |
| `audit_baked_npc_grounding.ts` | passed |
| `capture_art_stations.ts` (22 stations) then `art_frame_gate.py --sheets` | passed, two stations OPEN on tightened ratchets |
| `pnpm exec tsc --noEmit`, skill scripts `tsc -p`, `eslint` on every touched file | clean |
| `living_city_quality_gate.ts` | **failed** as at the end of the first review: "Unnatural pedestrian walk speed: 3.34 m/s" (limit 3.3), the same figure and sample count as before this pass; shown then, by switching the generation changes off in a copy, not to come from this work |

Not run: `verify_rome_simulation.ts`, `verify_reality_branches.ts`, `city_plan_audit.ts`, a production build.

## Open after pass 2

| Severity | Station | Defect |
|---|---|---|
| P1 | `320-country-near` | hedged and worked now, still thin: no farmsteads, tracks, ricks, walls or flocks at 300 m; the fields carry little light and shade (ratchets on detail and tonal range) |
| P1 | `320-trastevere-street` | long plain upper walls, shop interiors with nothing in them, flat awning and noticeboard props (ratchets on flat and detail) |
| P1 | `1100-campus`, `1100-forum` | unchanged from the first review: rows of near-identical tower boxes, saw-tooth paint edges, ruins as flat lids with dark mounds (ruins were another session's work in progress) |
| P2 | `320-campagna` | forest edges are ragged and fade now, but still step in 20 m blocks from close by, and bright pasture parcels still meet the woods; a scrub belt round each wood would finish it |
| P2 | `-700-palatine-huts` | kitchen plots are raised green slabs in rows; hut thatch is plain |
| P2 | the rest of the first review's list | monument roofs and columns, flue stacks, ivy leaf size, houses at the water's edge, lamps that do not pool light, edge stair-stepping at pixel ratio 1 |
