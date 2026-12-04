# Rome playtest and art review — 2026-12-04

## Status and scope

**Not a release-passing review. No source, bake, debt, gate-limit, or production deployment files were changed by this review.** The final runtime checks and all 32 art frames use one isolated Next.js standalone production build on `http://localhost:3045`, build ID `IsZGdLbvWxtfSXXcSdp2p`, based on Git commit `14022838241810379d35ab8335a8366ac4023365` plus the working-tree changes present when the standalone copy was made.

The workspace changed externally several times before that copy. The isolated server prevented hashed chunks from changing underneath the final browser runs. Files that changed later are not covered by these results; this report does not mix them with the earlier, pre-isolation runs.

### Evidence

| Evidence | Location |
| --- | --- |
| Full current gameplay journey, 16 frames and machine report | `scratch/qa/e2e-2026-12-04-review/` |
| Focused real-pointer UI / People / Time Machine run, 6 frames and report | `scratch/qa/ui-2026-12-04-review/` |
| Reusable current UI review driver | `scratch/qa/verify_rome_ui_review_current.ts` |
| Updated full-journey driver | `scratch/qa/verify_rome_e2e_adventures_current.ts` |
| 32 full-size art frames | `scratch/art-review/2026-12-04-review/` |
| 32 current/reference sheets | `scratch/art-review/2026-12-04-review/sheets/` |
| Pixel metrics, capture manifest and gate log | `scratch/art-review/2026-12-04-review/art_frame_metrics.json`, `capture.json`, `gate.txt` |
| Prior comparison round | `scratch/art-review/2026-12-03-r4/` |

## Bottom line

- **The current gameplay journey works end to end:** fresh onboarding, all nine main panels, on-foot movement and jumping, both gear pickups, Armorer purchase, errand acceptance, resident dialogue, monument cameras, circular Pantheon cutaway, Time Machine, Iron Age and medieval era jumps, and a Colosseum duel all completed. The final UI and full-journey reports contain **0 console errors, 0 uncaught exceptions and 0 application HTTP 4xx/5xx errors**.
- **The main playability defect is performance:** the AD 320 on-foot Forum run reported **4.6–4.9 FPS** while sprint input was correctly active. The original 1.5-second movement assertion moved only 1.86–2.22 m; a longer controlled run moved 4.44 m. This is not a collision or sprint-input explanation.
- **The simplified HUD is cleaner, but two regressions remain visible:** generic **“12 Coins”** appears in 700 BC despite the barter-only era contract, and the duel enemy name, speech and health bar overlap into unreadable text.
- **Surface/assemblage automation passes**, including 5.7% generic Roman houses, zero detected foliage planks, zero ceremonial-forum stalls, zero courtyard conveyor grids/clipping failures, valid ruin forms and valid shader invariants.
- **The pixel gate exits 1:** 23 stations are `ok`, eight carry existing open debts, and `1100-abitato-walk` now meets its flat limit (`0.1976 <= 0.20`) but its stale debt entry remains. The review deliberately did not run `--tighten` or edit the ratchet file.
- **Pixel health is not reference quality.** Hard polygonal fields and rectangular forest stamps dominate regional views; close Trastevere paving and blank walls remain weak; founding tracks are ruler-straight; medieval ruin close-ups lack causal wear, rubble and soft edges; the Emporium still places amphorae on a warehouse roof.

## Gameplay results

| Check | Result | Evidence / note |
| --- | --- | --- |
| Fresh 13 March 44 BC arrival | Pass | Correct Late Republic date and Forum scene; no loading failure on the isolated build. |
| Onboarding by real pointer | Pass | `Quick tour` → three `Next` steps → `Pick a day` → `Just explore`; every click landed on the guide, not the city behind it. |
| Event and view controls | Pass | Event entered third-person on-foot mode; `From above` returned to aerial; real-pointer `Next scene` selected `caesar-lictor-procession`. |
| Nine main panels | Pass | City, Trade, Supplies, Map, People, Errands, Armory, Arena and Famous days opened from their current keyboard controls. |
| People → Residents | Pass | 80 rendered rows, 6,800 followed, 1.96 s tab switch, no duplicate displayed names, no `fire-watc` truncation. |
| People → Other ages / Named | Pass | Both switched by real pointer; readable dates, roles and locations in `ui-2026-12-04-review/03…04`. |
| Unarmed start and Armory | Pass | Six empty equipment slots, `Gear Found: 0/33`, 17 finite uncollected world caches. |
| Walk / sprint / jump | Functional, performance fail | Mid-run `moving: true`, `running: true`; extended controlled movement 4.44 m. FPS was only 4.6–4.9. |
| Gear discovery | Pass | Watchpost equipped `pugio` + `caligae`; smithy equipped `galea_montefortino` + `subarmalis`; no black frame. |
| Armorer purchase | Pass | Current `Buy from the armorer` flow purchased Rudis; `Gear Found: 5/33`. |
| Errand | Acceptance only | `Call on Sylvester` accepted and objective/waypoint appeared. Completion, reward and `done` persistence were not exercised. |
| Resident parley | Pass | Live citizen selected and talk panel opened; Escape closed it without a stuck menu. |
| Pantheon interior | Pass with polish defect | Circular rotunda, pronaos and exedrae are present; camera leaves the cutaway too small in a large empty landscape. |
| Time Machine and era jumps | Pass with art/narrative defects | AD 320 → 700 BC → AD 1100 → AD 320 completed without clock/night desync. Regional mosaic and 700 BC `Coins` label remain wrong. |
| Colosseum duel | Pass with UI defect | One live `tiro` opponent, Pugio auto-drawn, attack triggered; enemy label/speech overlap. |
| Armory geometry health | Pass | 11 weapons, 4 off-hands, 18 armors, 254,824 triangles, **0 NaNs**. |
| Black-frame check | Pass | Mean luminance / black-pixel share: gear `0.499 / 0.0000`, walk `0.575 / 0.0000`, Pantheon `0.523 / 0.0000`, duel `0.549 / 0.0000`. |
| Art-station browser health | Pass | 32 frames, `capture.json` has `consoleErrors: []`; `320-emp-yard` alone exceeded the 45 s settle window. |

## Prioritized findings

| Severity | Finding | Reproduction / evidence |
| --- | --- | --- |
| **P1 — playability** | **On-foot production rendering is about 5 FPS.** Sprint is active, so this is not a false input diagnosis; low frame rate also slows movement because the controller clamps simulation steps. | `e2e-2026-12-04-review/02…02b`; mid-run FPS 4.6–4.9 at the AD 320 Forum spawn. Profile CPU/GPU and streamed crowd/detail work before further content additions. |
| **P1 — era contract** | The 700 BC top bar says **“12 Coins”**. The simplified status bar discarded the previous era-authentic salt-cake/barter wording. | `e2e-2026-12-04-review/12-era-700bce-villages.jpg`, top center. Restore era-specific purse/currency wording (and classical/medieval names rather than generic `Coins`). |
| **P1 — UI** | Enemy name, speech and health bar occupy the same pixels during a duel. | `e2e-2026-12-04-review/14-colosseum-duel.jpg`, upper center. Separate the plate and spoken line vertically or suppress one while the other is visible. |
| **P1 — placed life** | Amphorae stand on the left Emporium warehouse roof ridge; the yard itself has no visible workers and reads as a display rather than a working quay. | `art-review/2026-12-04-review/320-emp-yard.jpg`, upper left and central yard. This was already called out in the prior overhaul review and remains open. |
| **P1 — material / assemblage** | Domus Tiberiana has two bright lime rectangular garden patches; the headless plank audit does not catch this compact-precinct case. | `e2e-2026-12-04-review/09-monument-circus-palatine.jpg`, upper center. Replace flat green rectangles with recessed earth and layered planting; extend the audit beyond long slabs. |
| **P1 — regional art** | Agricultural plots are hard polygonal color cells and multiple forests read as rectangular stamps, especially in Time Machine and far-back views. | `320-aerial`, `320-campagna`, `ui-2026-12-04-review/05-time-machine.jpg`. Feather plot/forest boundaries and carry continuous geometry across the near/far transition. |
| **P1 — close street art** | Trastevere has oversized, thick, dark paving polygons with projecting edges, broad blank ochre walls and sparse shop detail. | `320-trastevere-street`; pixel `flat 0.2483`, `detail 0.0176`. |
| **P1 — founding art** | Hilltop tracks form straight, hard-edged ribbons; close huts carry large open-face mud-loss blobs, geometric ridge horns and repeated roof silhouettes. | `-700-palatine-huts`, `-700-village-walk`, `-700-village-dusk`. |
| **P1 — medieval close art** | Ruin close-ups have clean, regular brick faces, sparse twig-like ivy and almost no fallen rubble; the street station is mostly empty pasture rather than a street. | `1100-ruin-walk`, `1100-abitato-street`, `1100-baths-ruin`. |
| **P2 — interior framing** | The Pantheon cutaway is monument-specific but occupies only a small central portion of the frame, surrounded by empty ground. | `e2e-2026-12-04-review/11-interior-pantheon-cutaway.jpg`. Reduce default camera distance and target the rotunda rather than the whole precinct. |
| **P2 — small copy** | Time Machine era pills and several atlas labels are ellipsized; the lower timeline is especially dense. | `ui-2026-12-04-review/05-time-machine.jpg`, bottom timeline and left map label. |

**No P0 blank render, baked decode failure, crash or application network failure was observed in the final isolated runtime run.**

## Gate results

| Gate / command | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | Pass on the initial tree; the final production build also completed its TypeScript phase. |
| Art scripts `tsc -p …/tiny-glade-city-art-direction/scripts/tsconfig.json --noEmit` | Pass. |
| `pnpm exec eslint . --max-warnings=0` | **Fail:** 37 existing unused-code warnings in `src/scene/items/cargoGoods.ts`, `clothing.ts`, `currency.ts`, `toolsCraft.ts`; 0 errors. The formal browser-audit gate chain stopped here, and unrelated item code was not edited. |
| `pnpm exec next build --webpack` | Pass on the reviewed snapshot; standalone output copied under `scratch/` for an immutable server. |
| `art_surface_audit.ts --city rome --years -700,320,1100` | Pass, zero failures. |
| `capture_art_stations.ts --base http://localhost:3045 …` | Pass, 32 frames; one settle warning at `320-emp-yard`. |
| `art_frame_gate.py … --sheets` | **Fail:** stale `1100-abitato-walk.flat` debt; otherwise 23 `ok`, eight existing-debt stations, 12 listed entries at ceiling 12. |
| Focused production UI / pointer run | Pass; 0 console/page/HTTP errors. |
| Full production gameplay journey | Pass after adapting the scratch driver to the current two-mode controls and nested Armorer UI; 0 console/page/HTTP errors. |

## Pixel metrics and existing debts

| Station | Current measurement | Interpretation |
| --- | --- | --- |
| `320-trastevere-street` | `flat 0.2483`; `detail 0.0176` | Existing two debts remain; strict targets are `<= 0.20`, `>= 0.024`. |
| `320-horti` | `luma_range 0.3909` | Existing debt remains; target `>= 0.44`. |
| `320-country-near` | `luma_range 0.3184` | Existing debt remains; target `>= 0.44`. |
| `-700-forum` | `flat 0.2116` | Existing debt remains; target `<= 0.10`. |
| `1100-baths-ruin` | `luma_range 0.4210` | Existing debt remains; target `>= 0.44`. |
| `1100-abitato-walk` | `flat 0.1976` | **Now passes `<= 0.20`; gate fails only because the old entry is stale.** Previous round: `0.2001`. |
| `1100-ruin-walk` | `luma_range 0.3606`; `flat 0.2565`; `detail 0.0162` | Existing three debts remain. |
| `1100-skyline` | `flat 0.1247` | Existing debt remains; target `<= 0.10`. |
| `-700-village-walk` | `flat 0.2804` | Existing debt remains; target `<= 0.20`. |

Against `2026-12-03-r4`, no station shows a material art change. The only `luma_range` / `flat` / `detail` deltas greater than `0.003` are `320-subura-walk` range `0.6693 → 0.6991`, its flat share `0.1413 → 0.1450`, and `1100-abitato-walk` range `0.5913 → 0.5857`. The meaningful paid debt is `1100-abitato-walk.flat`. All other measurements are effectively unchanged.

## Reference review method

Every full frame was opened at 1600 × 1000, followed by its current/reference sheet. Scores below use 0 absent, 1 partial, 2 reference-quality for **B** built from pieces, **W** wear by cause, **S** soft/broken edges, **P** plants taking hold, **C** quiet colour, **L** warm soft light, **G** luminous glow/atmosphere and **A** placed life/assemblage. A reference pass needs at least 14/16 with no zero; a close station also needs 2 on B, W and S. Pixel status is reported separately because a pixel pass does not imply a reference pass.

### Classical / late antique stations

| Station | B | W | S | P | C | L | G | A | Total | Pixel | Three worst things in the current frame |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | --- | --- |
| [`320-aerial`](../../../../scratch/art-review/2026-12-04-review/sheets/320-aerial.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | **6** | ok | Hard agricultural polygons across the right/lower countryside; central orange-brown roof carpet; razor-like teal river banks with little riparian life. |
| [`320-horizon`](../../../../scratch/art-review/2026-12-04-review/sheets/320-horizon.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | **6** | ok | Rigid field seams to the horizon; repetitive blocks and uniform terracotta roof sea; abrupt turquoise river corridor with bare banks. |
| [`320-campagna`](../../../../scratch/art-review/2026-12-04-review/sheets/320-campagna.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 0 | **6** | ok | Oversized straight-seamed fields on the right; stamped dark forest perimeters; hairline roads without verges, farms or associated activity. |
| [`320-forum`](../../../../scratch/art-review/2026-12-04-review/sheets/320-forum.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | **6** | ok | Single-tone basilica and temple roof slabs; uniformly clean paving and monuments; citizens/props reading as isolated specks rather than composed groups. |
| [`320-forum-low`](../../../../scratch/art-review/2026-12-04-review/sheets/320-forum-low.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | **6** | ok | Clean basilica/temple stone and dark arch voids; immense pale paving with a separate dark road ribbon; repeated poses and few prop-based social interactions. |
| [`320-forum-morning`](../../../../scratch/art-review/2026-12-04-review/sheets/320-forum-morning.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 1 | **7** | ok | High-key cream wash and hard shadows; uninterrupted brown roof slabs; expansive pavement with pin-sized citizens and isolated planters. |
| [`320-subura-mid`](../../../../scratch/art-review/2026-12-04-review/sheets/320-subura-mid.jpg) | 1 | 1 | 1 | 1 | 2 | 1 | 0 | 1 | **8** | ok | Smooth crisp roof planes; applied-looking plaster losses and black window holes; repetitive awnings and sparse pedestrians without strong street vignettes. |
| [`320-subura-walk`](../../../../scratch/art-review/2026-12-04-review/sheets/320-subura-walk.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | **6** | ok | Oversized fractured-looking paving with thick joints; nearly black shop/window rectangles on the right; stiff, regularly spaced foreground figures. |
| [`320-trastevere`](../../../../scratch/art-review/2026-12-04-review/sheets/320-trastevere.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 0 | **5** | ok | Continuous brown roof mat; flat clean walls, repeated footprints and black window grids; solid blue-green river band with bare banks. |
| [`320-trastevere-street`](../../../../scratch/art-review/2026-12-04-review/sheets/320-trastevere-street.jpg) | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | **6** | open | Thick paving joints, abrupt ribbon ends and slabby sidewalks over featureless dirt; non-causal red speckles and orange wall-base bands; empty lane with no people. |
| [`320-pantheon`](../../../../scratch/art-review/2026-12-04-review/sheets/320-pantheon.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | **6** | ok | Broad dome/drum fields with seams but no runoff or age; empty rectangular right precinct; repetitive brown gables and black window grids around the monument. |
| [`320-colosseum`](../../../../scratch/art-review/2026-12-04-review/sheets/320-colosseum.jpg) | 2 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | **7** | ok | Clean same-tone exterior arcades; seating/arena collapsing into beige bands; widely scattered apron figures without queues, vendors or destinations. |
| [`320-emp-yard`](../../../../scratch/art-review/2026-12-04-review/sheets/320-emp-yard.jpg) | 2 | 0 | 1 | 0 | 2 | 1 | 0 | 0 | **6** | ok, unsettled | No workers around crane/cargo; pristine quay and warehouses without damp, rub or ruts; oversized foreground steps dwarfing small orderly cargo clusters. Amphorae on the rear roof are an additional concrete placement defect. |
| [`320-horti`](../../../../scratch/art-review/2026-12-04-review/sheets/320-horti.jpg) | 1 | 0 | 1 | 1 | 2 | 1 | 1 | 0 | **7** | open | Trees over broad empty lawn without layered garden rooms; repeated villa blocks with dark window grids; no gardeners, walkers or seated groups. |
| [`320-country-near`](../../../../scratch/art-review/2026-12-04-review/sheets/320-country-near.jpg) | 0 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | **5** | open | Vast painted fields without crop relief or localized wear; single-file green hedge beads; tiny isolated farm/flock incidents without developed tracks or workyards. |
| [`320-subura-dusk`](../../../../scratch/art-review/2026-12-04-review/sheets/320-subura-dusk.jpg) | 1 | 0 | 1 | 1 | 2 | 2 | 1 | 1 | **9** | ok | Blank blue-black roof planes; repeated luminous window stickers with disappearing wall wear; isolated walkers and separate pools rather than social groups. |
| [`320-subura-night`](../../../../scratch/art-review/2026-12-04-review/sheets/320-subura-night.jpg) | 1 | 0 | 1 | 1 | 2 | 2 | 1 | 1 | **9** | ok | Crushed near-black roof masses; cream window rectangles with weak wall spill; one brazier group and isolated walkers leaving most streets deserted. |
| [`320-forum-night`](../../../../scratch/art-review/2026-12-04-review/sheets/320-forum-night.jpg) | 1 | 0 | 1 | 0 | 2 | 2 | 1 | 1 | **8** | ok | Blank dark basilica and roof slabs; repeated amber pools without enough motivating activity; uniform cobalt ambient flattening stone and colonnades. |

### Founding and medieval stations

| Station | B | W | S | P | C | L | G | A | Total | Pixel | Three worst things in the current frame |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | --- | --- |
| [`-700-palatine-huts`](../../../../scratch/art-review/2026-12-04-review/sheets/-700-palatine-huts.jpg) | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 1 | **7** | ok | Ruler-straight tracks carving empty geometric wedges; repeated shallow pyramid hut modules; lemon/yellow canopy balls and hard black shadows overwhelming huts and ground. |
| [`-700-forum`](../../../../scratch/art-review/2026-12-04-review/sheets/-700-forum.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 0 | **5** | open | Evenly distributed shrub confetti; flat cyan pond polygon with abrupt unplanted shore; little readable distinction among marsh, pasture and woodland. |
| [`-700-village-walk`](../../../../scratch/art-review/2026-12-04-review/sheets/-700-village-walk.jpg) | 1 | 1 | 0 | 1 | 1 | 1 | 0 | 0 | **5** | open | Near-black foreground ground with isolated identical grass cards; smooth roof tiers and pale triangular openings reading as missing faces; arbitrary mid-face mud-loss islands with untouched posts/corners. |
| [`-700-village-dusk`](../../../../scratch/art-review/2026-12-04-review/sheets/-700-village-dusk.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 1 | **7** | ok | Oversized amber pools overwhelming entrances; uniform blue veil obscuring thatch/timber/planting; isolated cart and white figures rather than purposeful nighttime groups. |
| [`1100-forum`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-forum.jpg) | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 1 | **7** | ok | Tidy continuous arcades and rectangular floors instead of shattered masonry; smooth central lawns with isolated shrub dots; dense similar tan roof blocks competing with monuments. |
| [`1100-abitato-street`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-abitato-street.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 0 | **5** | ok | Empty pasture over most of the frame; flat box façades and plain tower shafts on the horizon; wells/barrels/benches scattered without paths or work areas. |
| [`1100-campus`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-campus.jpg) | 1 | 1 | 0 | 1 | 1 | 1 | 0 | 0 | **5** | ok | Hard zigzag river bank and repeated brown edge pieces; cloned dense town roofs; empty bright-green plain, ruler roads and isolated column-grid foundations. |
| [`1100-abitato-roofs`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-abitato-roofs.jpg) | 1 | 1 | 0 | 1 | 1 | 1 | 0 | 0 | **5** | ok | Similar boxes, pitches and brown/tan families repeating; wide bare hard-edged sand lanes; sparse rounded courtyard blobs instead of layered gardens. |
| [`1100-baths-ruin`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-baths-ruin.jpg) | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | **6** | open | Regular stepped tops and clean brick faces resembling crenellations; generic cloudy precinct mottling; repeated shrubs and flat disc/cone trees leaving the ruin barren. |
| [`1100-disabitato`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-disabitato.jpg) | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | **6** | ok | Smooth lime pasture with scattered small crowns; perfectly straight dark road band; abrupt town-to-field edge with tiny figures dotted around rather than clustered. |
| [`1100-abitato-walk`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-abitato-walk.jpg) | 1 | 0 | 0 | 1 | 1 | 1 | 0 | 1 | **5** | **FAIL: stale debt** | Uniform full-height running-bond tower with clean corners; hard box massing, black windows, square shutters and planter wall; dark sparse foreground with isolated rectangular stepping pieces. |
| [`1100-ruin-walk`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-ruin-walk.jpg) | 1 | 0 | 0 | 1 | 1 | 1 | 0 | 0 | **4** | open | Dominant sheer clean brick wall with square top and little ruin character; sparse angular black ivy; nearly black ground, clean sidewalk and no rubble/collapse story. |
| [`1100-skyline`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-skyline.jpg) | 1 | 0 | 0 | 1 | 1 | 1 | 0 | 0 | **4** | open | Smooth rectangular tower shafts and similar caps; roughly half the frame empty grass with repeated cards; raised jagged dark road ribbon with a harsh grass boundary. |
| [`1100-abitato-dusk`](../../../../scratch/art-review/2026-12-04-review/sheets/1100-abitato-dusk.jpg) | 1 | 0 | 0 | 0 | 1 | 1 | 1 | 0 | **4** | ok | Near-uniform lemon emissive window rectangles; broad clean plaster walls and similarly dark roofs; blue-grey veil hiding wear/planting and wide routes largely empty of life. |

### Reference-review summary

**0/32 stations meet the reference bar.** The highest scores are `320-subura-dusk` and `320-subura-night` at **9/16**. All eight `day-close` stations fail the additional requirement for 2 on built-from-pieces, causal wear and soft/broken edges. This is not a contradiction of the 23 pixel passes: the automated metrics are catching colour, range and texture-density regressions, while the reference review is still finding generic construction, weak causal weathering, hard landscape boundaries and poorly motivated assemblage.

The dominant repeated defects are:

1. **Wear is not yet causal enough.** Every 320 station scores 0 or 1 on wear; medieval close walls and ruins remain particularly clean.
2. **Edges are hard at every scale.** Field and forest polygons at city distance, ruler roads and tracks at district distance, and paving/planter/roof edges on foot.
3. **Placed life is too sparse or too scattered.** The Forum crowds are numerous but often read as distributions; the Emporium, Horti, Trastevere lane, Campus and medieval open ground lack purposeful work/social groups.
4. **The strongest improvement is night readability.** Cobalt-teal ambience and warm windows/lamps are consistently visible without violet/lime/orange metric failures, but generic architecture still shows through the glow.

## What was not run or changed

- No source fix, rebake, `--tighten`, debt edit, anti-pattern edit or deployment was performed. The stale debt and all visual defects remain open for a remediation pass.
- The formal browser-audit deterministic sequence stopped at the full-repo lint failure. Layout lock, plan audit, spatial quality audit, simulation/network suites, canonical bake verification and all other release gates were **not rerun in this session**. Their previous passing reports were not treated as new evidence.
- Errand **completion**, reward payout and `done` persistence across panel toggles were not tested; only acceptance and objective/waypoint display were verified.
- The complete individual `/art-db` prop gallery, every building/floor interior, every staged event/act and full mobile/touch playtesting were not part of this run.
- The standalone server copy is review scaffolding, not an application change. The meaningful deliverables are the two gameplay evidence folders, the 32-frame art folder and this report.
- Later external working-tree changes are not covered. Re-run the affected gates and captures on the final remediation tree rather than treating this snapshot as a shipping approval.
