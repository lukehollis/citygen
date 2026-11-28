# Historical Factory and Supply Chain simulations

The eleven games share a complete logistics engine, account access and editing tools, but use distinct historical products, working stages, constraints and environmental kits. The first wave is the East India Company tea yard, Khufu’s Giza works, and a Silk Road caravanserai. The second wave contains the VOC, Qin workshops, Hanseatic port, Grand Canal, Toyota production cell, Tower Hill Mint, Venetian Arsenal and Woolwich Arsenal.

## Evidence and interpretation

`client/src/supply/history.ts` records the setting, architectural treatment, transport, production evidence and explicit model interpretation for every world. These notes appear in the History panel, with links to institutional and archaeological sources, and in relevant workshop inspectors. `client/public/supply/history-evidence.json` provides the same evidence record outside the game.

These are period-informed, playable interpretations. No yard is presented as a surveyed reconstruction. Historical relationships and materials determine the chains; layout dimensions, batch ratios, operating credits, timings, wear percentages, crew counts and contract quantities are game abstractions. Paid Mused creation credits are separate from the operating budget inside a game.

| World | Historical grounding | Implemented consequence | Remaining interpretation |
|---|---|---|---|
| EIC, c.1770 | Royal Museums Greenwich; Boston Tea Party Ships & Museum | Received tea cargo, replacement-case workshop, weighing and auction lots; urban sailing waterfront | Illustrative repair and weighing cell, rather than an identified warehouse plan |
| Giza, c.2550 BCE | AERA bakery excavations; Merer logbook research; National Museums Scotland casing stone | Ceramic bedja molds, acacia fuel, grain and beer provisions, quarry and river stone, sledges, smooth limestone casing on completion; no later Giza pyramids | Settlement phases combined; ramp and monument growth symbolic |
| Silk Roads, c.1300 | UNESCO corridor research; Uzbekistan’s Rabati Malik nomination | Courtyard cells, pack caravans, shaded workshops and cistern reserves | Composite Bukhara–Samarkand site; local weaving and cistern treatment inferred |
| VOC, c.1650 | Rijksmuseum colonial trade collections | Received spice grading and repacking, cooperage and sailing harbour | No fresh pepper cultivation in Amsterdam; no later Oostenburg warehouse reconstruction |
| Qin, c.220 BCE | UCL–mausoleum museum Imperial Logistics; lacquer research | Clay forming, firing, lacquer and coloured finishing; grey timber craft courts | Workshop layout and production schedules uncertain |
| Hanse, c.1350 | European Hansemuseum; Lübeck museums’ salt-storage history | Salt, herring and cloth logistics; Baltic cog and brick merchant houses | Composite port; representative curing cell |
| Grand Canal, c.1415 | UNESCO Caoyun description | Waterway barges and banks, tally/clearance stage, grain stores, local cart transfers, limited shared traffic | Four movement slots and water tokens are game rules |
| Toyota, c.1965 | Toyota’s production-system timeline | One-cycle pull replenishment, chosen safety stock, powered steel cells, parts trolleys and period sedan silhouettes | Small cell, not a named plant; symbolic bill of materials |
| Royal Mint, c.1810 | Royal Mint Museum | Steam power, rolled strips, blanks, striking and inspection | Combined melting/rolling cell; symbolic metal, denomination and tolerance |
| Venice, c.1560 | City-operated Arsenal history | Shipwright, rope and outfitting crafts beside a lagoon; galley | Compressed craft yard and components; no ordinary one-ship-per-day assumption |
| Woolwich, c.1850 | Visit Greenwich Royal Arsenal history | Foundry, machining, inspection and stores with steam-era scenery | Abstract ordnance logistics and proof stage |

Company and imperial scenarios retain the context of colonial violence, exploitation and coercive labour in the historical notes. Coercion is not an upgrade or reward.

The attention order uses **direct English Wikipedia human pageviews for calendar 2025**, measured within a curated 21-topic shortlist. This is a reproducible proxy for topic attention, including non-logistics interest. It is not an exhaustive ranking of internet discussion. Monthly receipts and `research/supply/rank.py` reproduce the totals. The original request said top ten and then first three plus next eight; the implemented suite includes eleven.

## Playing and creating

Walk: WASD, mouse look, Shift sprint, Space jump, E inspect. The in-app browser supports drag-to-look when pointer capture is unavailable. M switches survey view; Q opens construction; R rotates; C routes; F dismantles; Tab opens carried inventory; H opens historical evidence; P pauses; V hides the interface. The visible toolbar exposes these tools without shortcuts.

The gallery offers the eleven existing games with login. Its final Create your own card opens the real creator: choose a historical setting, title, delivery targets, production pace and starting operating budget. A paid creation produces a separate private, paused yard with no installed production buildings or routes, ready to build. Each custom definition is frozen and uses the same historical art and evidence as its template.

The first contract establishes deliveries. The second requires a finished-cargo reserve (or a chosen input safety buffer in Toyota). The third requires expanded workshop capacity, a crew rest/provision station and healthy welfare. Successful completion leaves construction and production running in free play.

Construction checks money, bounds, unlocks, real footprints and rest gardens. Routes reserve destination storage before cargo leaves, follow clear paths between loading aprons and avoid building footprints. Cargo in transit and reserved recipe inputs are returned when dismantling. Source interruptions, spoilage, shared power, maintenance, rejected batches and downstream pull requests produce actual production constraints. New construction needs explicit routes.

Device saves are separated by authenticated account and scenario. Invalid originals are retained for recovery. Portable JSON imports are bounded and validated. Private cloud saves use optimistic revisions to prevent silent overwriting across tabs or devices. See `factory-access.md` for the signed shared-credit ledger and production configuration.

## Art and runtime

The Blender scripts produce editable `.blend` sources and game-ready GLBs. Original historical architecture uses the installed POLYGON Ancient Empire surface textures, palette treatment and faceted proportions. Installed library props retain their mesh shapes, UVs and materials; `library.json` records provenance. Repeated vegetation and paving use GPU instances. Runtime lighting includes a moving sky, clouds, distance haze, shadows, ambient occlusion, water ripples, plant motion, hearth smoke, working machinery and animated people.

From the worktree root, with the installed library and Blender available:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python art/supply/build.py --skip-thumbnails
/Applications/Blender.app/Contents/MacOS/Blender --background --python art/supply/library.py
/Applications/Blender.app/Contents/MacOS/Blender --background --python art/supply/variants.py
/Applications/Blender.app/Contents/MacOS/Blender --background --python art/supply/period_heroes.py
/Applications/Blender.app/Contents/MacOS/Blender --background --python art/supply/dressing.py
/Applications/Blender.app/Contents/MacOS/Blender --background --python art/supply/people.py
python3 art/supply/audit.py
/Applications/Blender.app/Contents/MacOS/Blender --background --python art/supply/thumbnails.py
node client/scripts/supply-export.mjs
```

Gallery images show actual runtime worlds. Construction cards show renders of the actual building models. Local preview uses an isolated database, a signed localhost test ledger with explicitly granted synthetic credits, and the actual Mused Django shell. It does not change production wallets.

Validation covers complete playable contract progression across all eleven worlds, conservation and transport capacity, pull control, power failure, navigation clearance, account-scoped persistence, malformed-save recovery, private cloud access, and construction from an empty custom yard in all eleven settings. Automated checks complement visual and interactive review of the rendered games.

An earlier local gameplay review checked all eleven rendered worlds and captured their runtime gallery covers. A browser play-through of Giza completed all three contracts using warehouse reserve controls, two masonry upgrades and a constructed provision court, then saved, reopened the save panel, saved again and loaded the completed world from the private account. Type checking and the production build passed, alongside 69 gameplay/navigation/device-save/layout/interaction tests and 17 backend access/credit/cloud-save tests. The packaged art contains 89 editable Blender sources and 35 imported library props, with 124 validated GLBs and their shared image references.

## Cozy detail and interface pass

Visual references were inspected directly: [Tiny Glade’s official Steam screenshots](https://store.steampowered.com/app/2198150/Tiny_Glade/), [Townscaper’s official Steam screenshots](https://store.steampowered.com/app/1291340/Townscaper/), [Satisfactory HUD](https://satisfactory.wiki.gg/wiki/HUD) and its [construction menu screenshot](https://satisfactory.wiki.gg/images/Build_menu_onboarding.jpg?75d83c). The architectural material reference remains the installed [POLYGON Ancient Empire kit](https://syntystore.com/products/polygon-ancient-empire). These inform the visual language; their screenshots are not included as game assets.

The scenery pass adds period residential streets, recessed shutters and doorways, visible roof courses, shaded courtyards, pottery, woven mats, cut timber, bread supplies, reeds, flowers and planted borders. A curved Nile shoreline keeps neighbourhood buildings on land. Foundation plots are levelled against actual exported bounds. Imported vegetation uses measured roots and full crown clearance; shrubs no longer overwhelm workshops. The oasis and quarry staging sit outside the playable construction bounds. Waterfront piers deliberately project over water.

The in-game interface follows Satisfactory’s compact charcoal panels, orange accents, actual bearing compass, welfare pips, numbered model hotbar and category/search/preview construction layout. Search and category changes select an appropriate visible preview. Recipes, costs, capacity, crew and measured footprint are shown alongside actual model thumbnails. Invalid placements colour the hologram red. The surrounding gallery and account flows retain the existing Mused site template.

`art/supply/audit.py` checks each GLB’s transformed world bounds and shared image references. These measured bounds drive construction footprints and transport clearance, including roof overhangs and steps. Layout regressions check all eleven neighbourhoods for water intrusion, intersecting plots and uneven foundations, plus vegetation clearance. The art normalization applies to older private definitions while preserving their production recipes, settings and saved progress.

The close-up review also corrected workshop targeting in open bays and moved configure/jump actions to reliable key-down events, so brief presses are not lost between rendering frames. Opening an inspector releases movement and clears held keys. Actual browser checks verified drag-to-look, walking, jumping, E inspection, construction category/search filtering, river rejection without a charge, and the final rendered HUD. The extended ground and water remove the rectangular scenery edge; riverbanks continue smoothly into the distance and cloud masking avoids horizon streaks.


## Giza plan and period detail revision · 5 October 2026

The Giza landscape now follows inspected Digital Giza and AERA maps: western plateau and cemetery, Khufu enclosure, three queens’ pyramids south of the eastern temple axis, five boat-pit footprints, descending causeway, eastern landing / Nile branch, cut southern quarry and a household / gallery district farther south. The History panel includes an original diagram of the compressed game layout and marks uncertain settlement phases and roof reconstructions. Five clickable labels provide close views. See `research/supply/giza-maps/README.md` for the inspected maps and feature-level evidence.

The art pass replaced floating or intersecting roof details, disconnected arches and blank portal decoration, corrected Giza household mat / canopy contact, shaped Bactrian pack animals and added period-specific animated workers. Venice uses an interpreted 1460 land-gate vocabulary for its 1560 setting, with later gate towers and triumphal additions excluded; its galley uses a triangular lateen rig and compressed rowing layout. Distant Giza terrain and water extend beyond the haze range, eliminating the edge visible in the wider plan camera. Low plants in unused non-arid expansion ground clear under new workshops without reshuffling other planting.

All eleven worlds were reviewed in survey and player-height views. Current gallery covers are actual runtime captures exported as valid PNGs. The production build passes and the current frontend suite reports 111 passed tests with one unrelated plan-generator test skipped. The prior backend validation reports 18 passed tests. The static game audit validates 145 GLBs: 110 original models and 35 installed library models. Eight separate original rigged workers each contain Walk, Idle, Sit, Cheer and Talk clips.

The separate local `simulation-art-reference` folder contains an offline image board, historical evidence, city art instructions, all 114 original static Blender / GLB models with new previews, eight editable animated workers with the original Mused atlas, runtime source references and a verified ZIP. Raw licensed library meshes / atlases, accounts, databases and saves are excluded. Visual review notes distinguish the implemented baseline, reconstruction uncertainty and external art targets.

## 5 October 2026: household and vegetation art pass

The new comparison study is in `research/supply/cozy-comparanda/README.md`. Blender sources and game exports now include 114 original static models, 35 installed-library models and eight original animated people. The current pass adds domestic linen courts, goods tables, drying lines and acacia; rebuilds Giza domestic furniture and vegetation; improves merchant, Chinese, Venetian and office façades; and adds small household atmosphere effects and residents. The full build, 111 frontend tests and 18 backend tests passed; the transformed-mesh audit verifies all 149 static exports. Visual inspection checked the Giza court entrance and household corner at walking height; remaining worlds retain their previous comprehensive review pending the next pass. Commercial cozy-game polish remains an active goal.

## Complete collection release · 5 October 2026

The current art pass adds 61 original Blender assets: near and distant four-sided street properties, rural homes, period trade yards, planting, continuous rice parcels, caravan tents and furnished open Giza rooms. The collection now contains 225 original static models, 35 installed library props and eight original rigs with 40 animation clips. Period corrections include clay-roofed Hanseatic houses and brick-floored, timber-roofed Qin pit cutaways. Historical map and structural evidence, with interpretation limits, is recorded in `research/supply/site-maps/README.md`.

All eleven settings were inspected at district and walking scales. Eleven gallery PNGs were recaptured from the running game in photo mode. Blender rerendered all 268 model previews at 512×512 using projected-bounds framing; every preview has nonempty alpha and padding on all edges. Covers and model-source receipts are in `client/public/supply/gallery-render.json` and `thumbnail-render.json`.

The production build and transformed-mesh audit pass. Validation reports 153 frontend tests passed, one pre-existing skipped planning test, 19 backend tests and 19 website/credit/catalog tests. Tests cover actual geometry clearance, resident routes, complete contract progression in all eleven worlds, private persistence and real ledger rules. The portable original-only reference kit includes all 225 static sources, eight editable rigs, current scene captures, city adaptation instructions and a verified offline board.

The website release adds the collection to the existing Mused education library and `/factory/`, with homepage and navigation links. Playing uses normal Mused sign-in; the featured scenarios remain included, and custom creation uses the existing shared credit ledger. See `docs/factory-release.md` for deployment, verification and rollback records.

## Miyazaki 16 colour scheme and golden-hour lighting · 5 October 2026

All factory art now uses [Miyazaki 16](https://lospec.com/palette-list/miyazaki-16) (Lospec, by Pixelsnorf): sixteen landscape colours drawn from Miyazaki films. `art/supply/miyazaki.py` maps every Blender material key to one palette colour or a weighted mix of two to four of them. Mixes keep related surfaces such as brick, tile and plaster varied while staying in the scheme. `art/supply/recolour.py` applies the table to every original `.blend` (base colour plus the multiply tint over installed stucco, brick and tile textures), saves it and re-exports the GLB. Geometry, UVs and bounds are unchanged; installed library props keep their atlas. The palette's khaki leans green, so sand, mudbrick and dry-earth mixes include salmon.

The renderer was rebuilt toward the cozy references:

- **Tone mapping.** `@react-three/postprocessing` switches the renderer's tone mapping off while its composer is mounted, so the earlier ACES/exposure setting never applied and highlights clipped. Neutral tone mapping now runs explicitly inside the composer.
- **Light.** A late-afternoon sun about 27° high (`SUN_DIRECTION` in `worldArt.ts`) sits to the left of the survey camera, so visible façades are sunlit and long shadows rake across the yard. Light colours stay close to neutral: golden-white sun, periwinkle sky fill, warm ground bounce. Every palette blue is cyan-heavy, and a palette-coloured fill or strongly tinted sun turned khaki and gold ground olive.
- **Sky and haze.** The sky's horizon equals the fog colour, so distant ground dissolves without a band. The teal zenith reaches low camera angles, broad cumulus clouds start just above the horizon, and a warm glow sits only around the sun. Distant ground now extends to 2 km, and haze starts at 290 m (Giza 600 m).
- **Grade.** `PaletteGrade.tsx` gently pulls the finished frame toward the sixteen colours, preserving luminance so gradients don't posterise. It then adds a little contrast in sRGB and split-tones the shade toward teal-navy and the highlights toward gold. Cool navy ambient occlusion, restrained bloom and a vignette complete the chain. Two effects were tried and removed. The tilt-shift's blur buffer re-encoded the frame and burned out the sky. `BrightnessContrast` pivots at 0.5 linear, so it crushed dark channels to zero and turned the water neon.
- **Sky.** Clouds stay below full brightness, so bloom never makes them glow, and their undersides are blue-grey.
- **Ground.** Paving, streets, quays, banks and the Giza plateau take palette tans in place of neutral greys. Expansion yards wear into distinct earth patches beside clean grass rather than an even olive blend.

Model previews are rendered in Cycles (`art/supply/thumbnails.py`): a low golden sun from the camera's left, a sky world fill, a shadow catcher for a soft ground shadow on transparency, and AgX Medium High Contrast. A preview whose shadow reaches a frame edge is widened and re-rendered. Gallery covers were recaptured in photo mode from low three-quarter views of each world's sunlit, inhabited core.

These are art-direction choices, not claims about the light or weather on a historical date.

## Story layer: Chronicle, decisions, report cards · 8 October 2026

The four featured worlds (EIC, Giza, Silk Road, Qin) add a story layer on top of the first job. None of it pauses the game, and the withheld worlds and custom yards are unchanged.

- **Chronicle** (`client/src/supply/chronicle.ts`). Seven or eight beats per world, each set off by the yard: the first delivery, contracts 1–3, the first disruption survived, a delivery milestone, the first upgrade, the first rest station. A beat is a short imagined scene that opens "Imagine…", then "What the evidence says", which restates this world's cited sources, `history.ts` notes or working-corner text and links the source. Rules: no invented named people, dates or events (Merer is the one named person, already cited); colonial power, opium and coercive labour stay context and are never a reward; the Qin rest beat cites the world's own caveat. Beats appear as a card beside the yard and collect in the Journal's Chronicle tab.
- **Disruptions as decisions.** Each featured event offers waiting it out (the default) or a paid alternative supply at 3× the source's supply cost (`catalog.ts` `event.wait` / `event.alternative`). While a featured yard waits, cargo is also held at the disrupted source, so the line runs on stored reserves; before this, a full source stock made every 35-second pause cost nothing. Costs are game values, not historical prices.
- **Report cards** (`report.ts`). Each fulfilled contract scores a star per goal met, at least one: game-clock time within par (about 1.4× a steady player; the clock stops while paused), lowest crew welfare 80% or more, and cargo spoiled or rejected within one unit per six the contract asks for (at least three). The best card per contract is kept, including when the world is started again.
- **Contracts 2 and 3** have checklists with markers like the first job's (`guide.ts` `contractGuide`): the warehouse's safety buffer and reserve, workshop capacity, a rest station on a plot that blocks no cargo route, crew welfare, and the delivery target.
- **Gallery** cards show each world's progress from the device save.
- Telemetry and `manage.py factory_report` cover beats, decisions, stars and the contract 2–3 steps.

## First-time players, telemetry and the lived-in art pass · 8 October 2026

**Onboarding.**
- The four listed worlds open paused and one workshop short (catalog `starter`): EIC's packing-case shop, Giza's stone dressing yard, Silk's weavers' court and Qin's figure forming workshop. Building and connecting it is the first job.
- `guide.ts` derives a five-step checklist from the game state: build, route in, route out, start production, first delivery. Contract 1's target still completes it, and it never reopens once the first delivery is made.
- The current step is marked in the yard (plot outline, arrows, the new route's path) and its tool pulses. The builder opens on the workshop, and Routes opens filled in.
- A once-per-save introduction gives the place, the goal in one sentence, the first job and the controls. Saves without `introSeen` load unchanged.
- Players spawn on foot facing the plot, with the crosshair on its centre. Touch-only devices keep the survey view, and buildings go down on a tap, not at the start of a drag.

**Telemetry.**
- The games post to the city backend's activity log as game `factory` (`telemetry.ts`, `cities/activity.py`). Events include opens, load time, heartbeats with active time, the checklist funnel, first delivery and contracts.
- They also cover builds, routes and refusals, panels, crew talk (the question's length only), discoveries, saves, story beats, decisions, the gallery and the paid creator.
- Each event kind is capped per page view. `manage.py factory_report [--days 7] [--json]` summarises it per world.

**Art.** The worlds were judged against the reference board (Ancient Empire, Tiny Glade) and were far sparser.
- `dressing.ts` and `YardDressing.tsx` dress the court from the live yard: goods at every workshop, a grid of work lots across the open ground and a floor of tufts and chips. All of it clears from buildings, aprons and cargo routes, and gives way wherever the player builds.
- Porters walk the routes, crews rest at the lots, carriers wear tracks into the ground, and a low wall or fence frames the court.
- Around the yard there are patchwork fields (soil, green and ripening beds under crop rows), groves, straw and haystacks.
- There are herds by period (`art/supply/animals.py`, from the Toon Farm Pack): no horses or chickens at Old Kingdom Giza.
- Hauling teams drag blocks up to the pyramid (`Processions.tsx`), a caravan crosses the Silk Road plain, and the caravanserai sits on an irrigated oasis.
- Another 37 Ancient Empire library props were added (`art/supply/library_dressing.py`), leaving out its Greek and Roman pieces.
- `textures.ts` keeps one GPU texture per shared atlas file. Every model used to upload its own copy of the 2048² atlases.
