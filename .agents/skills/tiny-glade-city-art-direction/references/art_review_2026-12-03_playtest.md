# Rome full art review and playtest handoff — 2026-12-03

## Status

**Not visually complete. Not a release-passing audit. No source, bake, gate-limit, or debt files were changed in this review.**

This document preserves the complete set of 31 current-capture/reference pairs and turns them into work packages for other agents. In every pair below, **left is the current Rome capture; right is the Tiny Glade reference**. Open the pair at full size before working on a station.

Important capture caveat: the 320 and -700 stations were captured from the dev server on port 3040 before that server stopped responding. The 1100 stations were then captured from the existing production build on port 3041. This is therefore **not one final-tree/final-bake gate run**. All 1100 stations exceeded the 45-second settle window; `320-forum-low` and `320-emp-yard` did too. Treat the 1100 day/night inconsistencies as a required investigation, not as a diagnosed shader bug.

## Evidence index

| Evidence | Location |
|---|---|
| 31 full current frames | `scratch/art-review/2026-12-03-playtest/` |
| 31 current/reference pairs | `scratch/art-review/2026-12-03-playtest/sheets/` |
| Pixel-gate log | `scratch/art-review/2026-12-03-playtest/gate.txt` |
| Broad dev gameplay run, 15 frames | `scratch/qa/e2e-2026-12-03-more-playtesting/` |
| Production movement rerun, 2 frames | `scratch/qa/e2e-2026-12-03-production-playtest/` |
| 33 event close-ups, three acts for all 11 events | `scratch/qa/event-closeups-2026-12-03/` |
| 12 wardrobe sheets covering all 33 pieces, six kits and four caches | `scratch/wardrobe-review/2026-12-03-playtest/` |

## Headline findings for the next agents

1. **The reference gap remains large at every distance.** From the air the city is an orange roof mass among hard polygonal fields; at street distance many walls, shops, huts, ruins and monument surfaces are still plain geometry. Pixel passes do not change that.
2. **The medieval set is the weakest.** Nine of ten 1100 stations fail pixels. Several stations labelled 16.6 h show stars and lit windows while others show daylight. Resolve clock/era/hour state before making aesthetic judgments from these frames.
3. **The Iron Age village needs actual construction detail.** Close huts are dark boxes under repeated cone roofs; kitchen plots and hedges read as strips/planks; oversized grass hides the yards. Dusk has no measurable warm light.
4. **Classical streets have useful pieces but not enough finish.** Tabernae bays, balconies, laundry, ivy, lamps, fitted stones and crowds exist. Flat upper walls, black shop interiors, oversized joints, simple awnings, hot roofs and lime foliage keep them well below the references.
5. **Smoke is a scene-wide obscurant.** Large soft white sprites cover roofs, gardens, ruins, horizons and the medieval skyline. Reduce size, opacity and count; keep small cause-specific plumes at real hearths, ovens, kilns, forges and baths.
6. **Ceremonial-space and ruin rules are still visibly violated.** The Forum contains striped stalls/pavilions. Medieval ruins carry large dark soil discs, checker-like robbed paving and, at close range, pale paper-like ivy.
7. **The wardrobe is substantially closer to its target than the city.** All 33 pieces pass geometry, wear, colour, budget and multi-pose clearance gates. Do not spend the next city-art pass rebuilding gear that already works.

## Gate result and scoring method

Pixel result: **19 FAIL stations, 11 pixel-passing stations, 1 OPEN station**. The gate additionally fails because the station list has no `max_open`. Two existing ratchets regressed at `320-trastevere-street`: flat 0.5058 past 0.48 and detail 0.0107 below 0.012. Four open entries remain. See `gate.txt` for exact output.

Reference scores below use the project's eight properties, each 0–2: pieces, wear by cause, soft/broken edges, planting, quiet colour, warm light, luminous glow, and placed life. For day frames, glow scores warm luminous atmosphere rather than requiring night windows. A station needs **14/16 with no zero**; walking-distance stations also need 2 on each of the first three properties. **No station reaches 14/16.** These are visual-review scores, not output from the pixel script.

## Prioritized work packages

### P0 — investigate before calling the game playable or shippable

| Area | Reproduction/evidence | Required outcome |
|---|---|---|
| Opening guide pointer handling | Fresh production session on `/rome`; clicking `Show Me What Everything Is` moved the city camera and did not advance. Clicking `Skip` opened the Basilica Julia inspector underneath while the guide remained. Escape dismissed it. | Guide buttons receive clicks; no canvas selection/movement through the card; test every guide button by real pointer, not only DOM invocation. |
| Event-director pointer handling | Clicking director view controls did not switch to first person; V did. Other overlay clicks appeared to select world targets underneath. | Verify all director controls with pointer and keyboard, in aerial, on-foot and first-person modes. |
| Black world after gear pickup | Dev E2E `04-found-gear-equipped.jpg`: world entirely black after the second cache, HUD visible. | Spawn/camera outside solids; no black world after any pickup; production reproduction still needed. |
| Black Colosseum duel | Dev E2E `14-colosseum-duel.jpg`: world entirely black, HUD and enemy plate visible. | Arena floor, fighters and audience visible from every supported entry mode; production reproduction still needed. |
| Production E2E incomplete | Production rerun moved 1.49 m on the old sprint path and stopped at `moved > 2.5 m`; dev run moved 7.03 m. Spawn/heading differ, so this is inconclusive rather than a confirmed locomotion regression. | Controlled movement test in a known clear direction; then complete the full production E2E and inspect every frame. |
| Forum assemblage | `320-forum`, `320-forum-low`, `320-forum-morning` contain striped commercial stalls/pavilions in ceremonial space. | Zero stalls/taverns/pavilions on ceremonial fora; keep civic furniture in asymmetric, clear pockets. |

### P1 — major art and narrative work

| Package | Stations | Work to add/change |
|---|---|---|
| Hour/era determinism | All 1100, especially forum/campus/baths/disabitato/ruin-walk/skyline | Prove requested year/hour/freeze state after direct load and year jumps. A 16.6 h station must never render starry night. Re-capture the whole era after fixing. |
| Quiet grade | 320 aerial/horizon/Trastevere; 1100 all; dusk/night both eras | Reduce orange mass and lavender/plum shade; keep sage/olive/mint foliage; preserve roof-family differences without saturation. |
| Close-range hut construction | -700 palatine/village-walk/dusk | Wattle/daub courses, posts, door reveals, bundled thatch, eaves, hearth glow, woodpiles and small used objects; vary hut plans and roof silhouettes. |
| Close-range Roman streets | 320 subura-mid/walk, Trastevere street | Furnish shop interiors; articulate upper walls with causal plaster loss, timber, shutters, stains and small details; refine stone joints and awning geometry; reduce lime planting. |
| Monument detail | 320 forum/pantheon/colosseum/emp-yard | Weather at feet and cornices; more convincing roof/dome courses; working-yard cargo clusters; readable interiors and less empty arena/apron expanse. |
| Countryside structure | 320 aerial/horizon/campagna/country-near | Soften parcel/forest boundaries; eliminate dotted road/hedge reads; add farmsteads, tracks, ricks, walls, flocks and real crop relief at middle distance. |
| Medieval urban fabric | 1100 campus/roofs/abitato-walk/skyline | Break ruler-grid impressions; vary low row-house massing and roof silhouettes; retain sparse tower enclaves; add used lanes, gardens and small southern-town detail. |
| Ruin finish | 1100 forum/baths/disabitato/ruin-walk | Replace large dark soil discs and checker-board robbing with small dull organic patches; add broken wall-top cores, stepped courses, rubble at feet and properly coloured ivy. |
| Smoke | All dense city views | Smaller, thinner, fewer plumes; stop white sprites from becoming the dominant roofscape/horizon feature. |
| Labels/UI | Campagna, Forum, Subura and named-figure views | Prevent notable-label overlap, duplicate/overlong pills and right-edge clipping; keep labels clear of HUD and Time Machine chrome. |
| Pantheon interior | Dev E2E `11-interior-pantheon-cutaway.jpg` | Current cutaway is a generic rectangular five-room plan. Build a rotunda-appropriate cutaway with dome/oculus/cella logic rather than generic flat rooms. |
| Resident copy | People > Residents at AD 80 | Fix truncated role text (`fire-watc`), repeated location phrasing and duplicate displayed names with different jobs; recheck demographic uniqueness. |

### P2 — polish after P0/P1

- More asymmetric prop groupings and wider breathing space in aprons, courtyards and working yards.
- More per-roof age/firing variation and less uniform column/arch repetition.
- Greaves need clearer calf modelling; some cache/altar surfaces remain plain; kit poses remain stiff and repetitive.
- Warm lamps should pool light on adjacent paving, not only appear as bright points/windows.
- Preserve the working latticed windows and readable slot-size gear icons.

## Complete station review

### 320-aerial — 6/16 — pixel OK, reference FAIL

![320-aerial current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-aerial.jpg)

Scores: pieces 1, wear 1, edges 0, plants 1, colour 0, light 1, glow 1, life 1.

Three worst: **(1)** one orange urban mass rather than quiet clay districts; **(2)** hard polygon fields and forest boundaries; **(3)** distant roads/settlements read as lines and dotted clumps, not inhabited country.

### 320-horizon — 7/16 — pixel OK, reference FAIL

![320-horizon current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-horizon.jpg)

Scores: 1, 1, 1, 1, 0, 1, 1, 1.

Three worst: **(1)** saturated roof blanket; **(2)** hazy, thin countryside with little sculpted relief; **(3)** river/city silhouette reads diagrammatically beside the reference's soft, layered depth.

### 320-campagna — 5/16 — pixel FAIL

![320-campagna current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-campagna.jpg)

Scores: 1, 1, 0, 1, 1, 0, 0, 1.

Metrics: luma range 0.2623, requires >= 0.30.

Three worst: **(1)** flat light across the region; **(2)** forest/field stamps; **(3)** sparse, dotted road-edge settlements and weak regional depth.

### 320-forum — 10/16 — pixel OK, reference FAIL

![320-forum current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-forum.jpg)

Scores: 2, 1, 1, 1, 1, 2, 1, 1.

Three worst: **(1)** commercial stalls in ceremonial space; **(2)** clean, repetitive monuments and broad blank aprons; **(3)** scattered small props/trees instead of a few convincing civic assemblages.

### 320-forum-low — 11/16 — pixel OK, reference FAIL

![320-forum-low current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-forum-low.jpg)

Scores: 2, 1, 1, 1, 1, 2, 1, 2.

Three worst: **(1)** large clean paving/wall areas with little wear; **(2)** hard dark road band through the square; **(3)** stall/pavilion placement and simplified planting containers. This station did not settle within 45 s.

### 320-forum-morning — 10/16 — pixel OK, reference FAIL

![320-forum-morning current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-forum-morning.jpg)

Scores: 2, 1, 1, 1, 1, 2, 1, 1.

Three worst: **(1)** Forum stalls; **(2)** uniform monument/architecture repetition; **(3)** morning light is pleasant but surfaces remain too clean and smooth.

### 320-subura-mid — 10/16 — pixel FAIL

![320-subura-mid current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-subura-mid.jpg)

Scores: 2, 1, 1, 1, 1, 2, 1, 1.

Metrics: flat 0.1360, limit <= 0.10.

Three worst: **(1)** plain upper walls/roofs; **(2)** formulaic repeated windows and balconies; **(3)** ivy/planting reads bright and attached rather than grown into causal clusters.

### 320-subura-walk — 9/16 — pixel FAIL

![320-subura-walk current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-subura-walk.jpg)

Scores: 2, 1, 1, 1, 0, 2, 1, 1.

Metrics: flat 0.2654 <= 0.20 required; detail 0.0212 >= 0.024 required.

Three worst: **(1)** huge dark fitted stones with heavy joints and little small wear; **(2)** black/simple shop openings and plain awnings; **(3)** lime shrubs and oversized grass beside the lane.

### 320-trastevere — 7/16 — pixel FAIL

![320-trastevere current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-trastevere.jpg)

Scores: 1, 1, 1, 1, 0, 1, 1, 1.

Metrics: hot orange 0.0433, limit <= 0.03.

Three worst: **(1)** hot-orange roof mass; **(2)** repetitive block/roof silhouettes; **(3)** white smoke blobs spread across the district.

### 320-trastevere-street — 8/16 — pixel FAIL and ratchets REGRESSED

![320-trastevere-street current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-trastevere-street.jpg)

Scores: 2, 1, 1, 1, 0, 1, 1, 1.

Metrics: luma range 0.4244 >= 0.44 required; flat 0.5058 past ratchet 0.48; detail 0.0107 below ratchet 0.012.

Three worst: **(1)** dark empty shop interiors and long plain walls; **(2)** flat awning/table/prop geometry; **(3)** bright lime planting and coarse paving dominate the frame.

### 320-pantheon — 10/16 — pixel OK, reference FAIL

![320-pantheon current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-pantheon.jpg)

Scores: 2, 1, 1, 1, 1, 2, 1, 1.

Three worst: **(1)** faceted plain dome and drum; **(2)** repetitive surrounding blocks; **(3)** empty/diagrammatic precinct surfaces and scattered small props.

### 320-colosseum — 10/16 — pixel OK, reference FAIL

![320-colosseum current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-colosseum.jpg)

Scores: 2, 1, 1, 1, 1, 2, 1, 1.

Three worst: **(1)** clean repeated arcades with little causal stain; **(2)** empty arena/seating expanse; **(3)** simplified upper mass and surrounding apron/prop layout.

### 320-emp-yard — 10/16 — pixel FAIL

![320-emp-yard current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-emp-yard.jpg)

Scores: 2, 1, 1, 1, 1, 2, 1, 1.

Metrics: detail 0.0214, requires >= 0.024.

Three worst: **(1)** too little cargo for a working quay; **(2)** plain warehouse doors/walls and paving; **(3)** simple cones/props under the canopy. This station did not settle within 45 s.

### 320-horti — 8/16 — pixel FAIL

![320-horti current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-horti.jpg)

Scores: 1, 1, 1, 1, 1, 1, 1, 1.

Metrics: luma range 0.4130, requires >= 0.44.

Three worst: **(1)** view reads as wall/houses rather than a lush pleasure estate; **(2)** smoke obscures the scene; **(3)** garden rows read as dark strips/planks with too little layered planting.

### 320-country-near — 6/16 — OPEN, reference FAIL

![320-country-near current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-country-near.jpg)

Scores: 1, 1, 1, 1, 1, 0, 0, 1.

Metrics: open luma range 0.1754, ratchet 0.16; open detail 0.0164, ratchet 0.015.

Three worst: **(1)** enormous flat crop polygons; **(2)** hedges read as dotted beads; **(3)** no convincing farmstead/track/rick/wall/flock layer at this distance.

### 320-subura-dusk — 9/16 — pixel OK, reference FAIL

![320-subura-dusk current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-subura-dusk.jpg)

Scores: 2, 1, 1, 1, 0, 1, 2, 1.

Three worst: **(1)** plum/violet cast; **(2)** bright windows dominate flat dark architecture; **(3)** little warm light pooling into lanes and too much white smoke.

### 320-subura-night — 9/16 — pixel OK, reference FAIL

![320-subura-night current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/320-subura-night.jpg)

Scores: 2, 1, 1, 1, 0, 1, 2, 1.

Three worst: **(1)** violet shade; **(2)** nearly identical dusk/night mood; **(3)** flat dark walls and streets behind the latticed windows.

### -700-palatine-huts — 7/16 — pixel OK, reference FAIL

![-700-palatine-huts current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/-700-palatine-huts.jpg)

Scores: 1, 0, 1, 1, 0, 2, 1, 1.

Three worst: **(1)** repeated cone huts; **(2)** dark rectangular garden/hedge strips; **(3)** lime/yellow crowns and oversized grass overwhelm village detail.

### -700-forum — 4/16 — pixel FAIL

![-700-forum current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/-700-forum.jpg)

Scores: 1, 0, 1, 1, 0, 1, 0, 0.

Metrics: flat 0.1288, limit <= 0.10.

Three worst: **(1)** camera reads as generic treetops, not marsh/pasture/village tracks; **(2)** noisy uniform shrub scatter; **(3)** lime/orange canopy palette and weak narrative landmark structure.

### -700-village-walk — 3/16 — pixel FAIL

![-700-village-walk current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/-700-village-walk.jpg)

Scores: 0, 0, 0, 1, 0, 1, 0, 1.

Metrics: flat 0.4142, limit <= 0.20; detail 0.0191, requires >= 0.024.

Three worst: **(1)** plain dark hut boxes under cones; **(2)** huge grass and flat polygon yards; **(3)** no visible wattle/daub/post/thatch-bundle craftsmanship.

### -700-village-dusk — 4/16 — pixel FAIL

![-700-village-dusk current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/-700-village-dusk.jpg)

Scores: 1, 0, 1, 1, 0, 0, 0, 1.

Metrics: warm lights 0.0000, requires >= 0.003; luma p95 0.2770, requires >= 0.30.

Three worst: **(1)** no warm hearth/yard fire read; **(2)** crushed dark/violet scene; **(3)** repeated hut silhouettes and dark garden strips remain unresolved.

### 1100-forum — 7/16 — pixel FAIL

![1100-forum current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-forum.jpg)

Scores: 2, 1, 1, 1, 0, 0, 1, 1.

Metrics: violet 0.0796 <= 0.015 required; luma 0.2397 >= 0.44; flat 0.1072 <= 0.10; detail 0.0209 >= 0.025.

Three worst: **(1)** day station rendered in dark violet light; **(2)** huge dark soil discs and harsh robbed paving; **(3)** smoke and repetitive bright roofs flatten the district.

### 1100-abitato-street — 6/16 — pixel FAIL

![1100-abitato-street current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-abitato-street.jpg)

Scores: 1, 0, 1, 1, 0, 1, 1, 1.

Metrics: luma 0.4310 >= 0.44; detail 0.0216 >= 0.024.

Three worst: **(1)** supposed street close-up is mostly an empty meadow; **(2)** oversized uniform grass/shrubs; **(3)** lavender sky and white smoke over a distant repetitive wall of houses.

### 1100-campus — 6/16 — pixel FAIL

![1100-campus current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-campus.jpg)

Scores: 1, 1, 1, 1, 0, 0, 1, 1.

Metrics: luma 0.2122; flat 0.1882; detail 0.0209.

Three worst: **(1)** dark day/night mismatch; **(2)** empty green Campus expanse and abrupt town edge; **(3)** rigid dense house grid and smoke beads.

### 1100-abitato-roofs — 6/16 — pixel FAIL

![1100-abitato-roofs current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-abitato-roofs.jpg)

Scores: 1, 1, 1, 1, 0, 0, 1, 1.

Metrics: luma range 0.3703, requires >= 0.44.

Three worst: **(1)** repetitive roof/house field; **(2)** white smoke everywhere; **(3)** weak tonal separation and dark violet atmosphere.

### 1100-baths-ruin — 6/16 — pixel FAIL

![1100-baths-ruin current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-baths-ruin.jpg)

Scores: 2, 1, 1, 1, 0, 0, 1, 0.

Metrics: luma 0.1138; flat 0.3691; detail 0.0106.

Three worst: **(1)** almost unreadably dark ruin; **(2)** large flat paving and dark soil blobs; **(3)** checker-like robbed slabs and too little fine masonry/rubble/plant detail.

### 1100-disabitato — 4/16 — pixel FAIL

![1100-disabitato current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-disabitato.jpg)

Scores: 1, 0, 1, 1, 0, 0, 0, 1.

Metrics: luma 0.1529 >= 0.30 required; flat 0.2754 <= 0.06 required; detail 0.0161 >= 0.024 required.

Three worst: **(1)** dark flat pasture; **(2)** uniform shrub scatter with limited thickets/open-sward structure; **(3)** little readable regional texture or life.

### 1100-abitato-walk — 8/16 — pixel FAIL

![1100-abitato-walk current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-abitato-walk.jpg)

Scores: 2, 1, 1, 1, 0, 1, 1, 1.

Metrics: luma 0.3804; flat 0.2454; detail 0.0171.

Three worst: **(1)** large flat orange brick walls; **(2)** giant grass and simplistic dark garden beds; **(3)** lavender sky/smoke and sparse lane detail despite existing ivy and arches.

### 1100-ruin-walk — 4/16 — pixel FAIL

![1100-ruin-walk current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-ruin-walk.jpg)

Scores: 1, 0, 1, 1, 0, 0, 1, 0.

Metrics: luma 0.0955; flat 0.5812; detail 0.0059.

Three worst: **(1)** pale paper-like ivy on a flat dark wall; **(2)** checkerboard paving instead of organic robbing/earth; **(3)** starry night at a 16.6 h station with virtually no readable wall-top or rubble detail.

### 1100-skyline — 5/16 — pixel FAIL

![1100-skyline current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-skyline.jpg)

Scores: 1, 0, 1, 1, 0, 0, 1, 1.

Metrics: luma 0.1200; flat 0.4278; detail 0.0081.

Three worst: **(1)** starry dark skyline at a day station; **(2)** huge purple flower/grass foreground; **(3)** smoke fills the sky and houses form a flat repetitive band.

### 1100-abitato-dusk — 8/16 — pixel OK, reference FAIL

![1100-abitato-dusk current/reference pair](../../../../scratch/art-review/2026-12-03-playtest/sheets/1100-abitato-dusk.jpg)

Scores: 1, 1, 1, 1, 0, 1, 2, 1.

Three worst: **(1)** dense white smoke obscures roofs; **(2)** uniform lit-window grid; **(3)** flat violet streets and repetitive low houses with too little warm lane life.

## Gameplay and UI evidence appendix

### What passed

- TypeScript: `pnpm exec tsc --noEmit` passed.
- Broad dev E2E: unarmed start, walking, sprint/jump on that build, two gear caches, buying, Q > Errands acceptance, resident dialogue, Pantheon cutaway opening, Time Machine, -700/320/1100 switching, arena combat state, analytics and geometry audit passed. Console errors: 0. App HTTP failures: 0. All 15 frames were manually opened; passing assertions did not catch the black frames.
- Historical-event spatial verifier: all 11 events plus five Forum vignettes passed against real baked eras; 134 actors, 84 props, 0 penetrations, minimum pair distance 0.88 m, maximum step 0.118 m, ground error 0.0000 m, 100% clear LOS.
- Event close-up capture: 33 frames produced, three acts for each event, with 0 console errors and 0 failed app requests. These frames are saved for the next visual pass; they are not scored in this document.
- First-person Gaius Oppius parley worked by keyboard; option 1 produced event-specific copy about Caesar, Cicero and the Ides.
- Wardrobe gate: 33 pieces, six kits and four caches passed. Heaviest kit 62,764 triangles; all 15 held weapons/shields reported 0 arm/torso penetrations across tested poses; hot orange 0.0% on every piece.

### What failed or remains open

- Full-project ESLint stopped the formal pre-browser sequence on three existing unused-variable warnings in `mockups/rome-ui/assets/play2.js` lines 5, 8 and 9. No mockup source was changed.
- Fresh production guide pointer clicks fall through to the world. This is directly reproduced; not a test-harness inference.
- Dev black-screen evidence: `scratch/qa/e2e-2026-12-03-more-playtesting/04-found-gear-equipped.jpg` and `14-colosseum-duel.jpg`.
- Production E2E stopped at the old movement assertion and did not retest gear/arena. The different spawn/heading makes the 1.49 m result inconclusive; rerun with a controlled clear path.
- People tabs became unresponsive after entering Residents in the dev-session test: repeated clicks on Other Ages and Named did not change the visible list. Reproduce on production before assigning a cause.
- Resident entries showed truncated roles, duplicate names with different jobs and repeated shop/location text.
- The 13 March Forum opening is much livelier on the production build than the earlier dev capture. Keep that improvement; do not use the old sparse-crowd screenshot as the current production baseline.

## Wardrobe visual appendix

Open all sheets in `scratch/wardrobe-review/2026-12-03-playtest/`:

- `00-icons.png`, `00b-icons-at-slot-size.png`: all 33 icons; silhouettes remain readable at 56 px.
- `01-weapons.png`, `02-offhand.png`: real blades, shafts, guards, curved boards, rims, bosses, grips and net cords.
- `03-helmets-worn.png`: five helmets from four sides; no obvious hair/skull clipping.
- `04-chest-worn.png`: quilting, mail, plates, scales and muscle cuirass; clear part-level construction.
- `05-legs-worn.png`, `06-feet-worn.png`: belts/pteryges/cuisses, caligae/wraps/greaves; toes and lacing read. Greaves remain comparatively plain.
- `10-kits-carry.png`, `11-kits-fighting.png`, `12-kits-walking.png`: six kits across carry/fight/walk; no obvious penetration at sheet size, but poses remain stiff and some carried blades sit close to the face.
- `20-caches.png`: chest/rack/crate/altar, including open chest; altar and some container faces could use more wear/detail.

## Closure requirements for the next implementation agent

1. Fix one coherent package, not isolated screenshots. For look changes, read the current art-direction skill and preserve every ratchet.
2. If generated solids/props/layout change, rebake affected eras and verify the bake before browser review.
3. Run static, layout, spatial, art-surface and relevant gameplay gates sequentially on the final tree. Do not run heavy generators beside one another.
4. Capture all 31 stations again after the final change; open every full frame and every reference pair; replace the scores above with measured before/after numbers.
5. Add no new debt to make a failure disappear. Fix `max_open` only through the project's ratchet process, not by raising a ceiling to force a pass.
6. Complete the production gameplay pass, including real pointer input, controlled movement, cache pickup, arena entry, interior cutaways, quest completion/reward/persistence and console/network health.
7. Write a follow-up review naming fixes, remaining P0/P1/P2 items and exactly what was not run.
