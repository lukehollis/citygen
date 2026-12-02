# Handoff: Tiny Glade procedural Rome (citygen)

Rewritten 2026-11-30 after the monument layout review; updated 2026-12-01 after the medieval pass of the layout lock,
and again 2026-12-01 after the first art pass (defect 3 below).
Read this before touching the city engine or `rome.json`.

## Where things stand

- **Nothing is committed, pushed or deployed.** The working tree mixes several sessions' uncommitted work (fabric,
  level of detail, layout). The owner keeps city work local until they approve it. Do not commit, push or deploy
  without being asked.
- `pnpm exec tsc --noEmit`, `pnpm exec eslint . --max-warnings=0`, the plan audit (`city_plan_audit.ts --year 320`,
  all gates) and the layout lock (`city_layout_lock.ts --until 1419`) pass. Two generations of Rome 320 in one process
  hash identically (sites, lots, chunks, positions, detail solids, trees, props), checked after the art pass with
  `scratch/art-pass/tools/gen.ts --twice`.
- Visual review without the Browser pane: `scratch/art-pass/tools/cdp2.ts` drives headless Chrome over the DevTools
  protocol (GPU, vsync off) through the review stations and records frames, `__tgReview.stats` and mean/median fps.
- **Not run:** `pnpm build` (a `next dev` server was using `.next` on port 3030), any city other than Rome.

## The medieval pass of the lock (2026-12-01)

`locked_until` is now 1419. Every era from 1000 BC to the end of the Avignon papacy has no overlapping landmarks and
no documented street cut by more than 3 m. The four medieval eras had 11 overlapping pair-eras and 152 cut stretches.
`rome.notes.md` ("Medieval eras, 476 to 1420") lists every correction; each entry's `placement_note` starts "Layout
review 2026-12-01 (medieval)".

- **Reuse, as `allow` entries with reasons:** SS. Cosma e Damiano in the Templum Pacis; Sant'Angelo in Pescheria in
  the Porticus Octaviae; the Palazzo Senatorio on the Tabularium (and touching the Temple of Vespasian's back); the
  campanile of S. Maria Maggiore inside the basilica complex.
- **Streets re-traced on OpenStreetMap:**
  - Via Maior: medieval course by Via dei Santi Quattro, ending 1588.
  - New `m2-via-san-giovanni-laterano`: Sixtus V's straight street, from 1588.
  - Via Papalis: Ponte Sant'Angelo to the Arch of Septimius Severus by Banchi, Governo Vecchio, Corso Vittorio and the
    Clivo Argentario; the Sacra Via and the Via Maior continue it to the Lateran.
  - Via Peregrinorum, Via Appia, Via Nomentana and Borgo Vecchio.
  - Argiletum: now passes beside the Temple of Minerva, not through it.
- **Placements moved (lock updated):**
  - The Odeon of Domitian, an ancient monument, was turned 65° to face the Corso under Palazzo Massimo, and its
    semicircular outline is now its footprint.
  - San Teodoro without its 1705 forecourt.
  - Santi Quattro Coronati on its outline's axis.
  - The Aracoeli steps on the Scalinata's line.
- Tools in `scratch/layout-review/` (README, "Medieval pass"):
  - `era_check.ts`: checks chosen eras with `--only`, and compares against another plan with `PLAN=`/`LOCK=`.
  - `lm_overlay2.ts`: overlays plan street lines, OSM streets by name and the medieval OSM outlines.
  - `osm_trace.py`: traces street courses on OSM.
  - `patch_medieval.py`: the applied edits, re-runnable from `rome.before-medieval.json`.

## The layout lock (this session)

The owner asked for monuments and roads to stop overlapping, for misplacements against the historical record to be
fixed, and for the result to be locked for the later procedural stages. Done for every era from 1000 BC to AD 476.

- `public/worlds/cities/plans/rome.json` corrected in place; every corrected landmark, street and wall carries a
  `placement_note` with its evidence. `rome.notes.md` has the full list ("Layout review and lock").
- `.agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts` with `rome.layout-lock.json`: generates each
  era and fails on (1) landmarks standing in the same years that overlap above the ground beyond a shared wall,
  measured on the solids the builders emit; (2) a documented street losing more than 3 m to a monument, a wall
  without a gate or the water; (3) any landmark whose resolved centre, axis or size differs from the lock (432 pinned).
  `allow` lists the two designed contacts (Arch of Titus in the Circus Maximus, Diocletian's columns on the Rostra),
  `enters` the Argiletum into the Forum of Nerva. Eras after `locked_until` (475) report warnings only.
- The skill has a new "Monument layout lock" section with the rules below; follow it.

Before / after, 320 CE: 35 overlapping monument pairs to 0 (plus the two allowed); documented streets losing about
3.2 km to gardens, gates, arches, the river and temples to no cut longer than 3 m (the Argiletum stops at the Forum of
Nerva, as it did after 97).

Engine changes behind it (all in `src/worlds/cities/engine/`):

- `generate.ts`: wall obstacles open at their gates (`GATE_PASSAGE`); documented streets pass arches, gates,
  aqueducts, bridges, open squares and gardens (`STREET_PASSES`); small monuments keep a 0.5 m apron, not 2 m
  (`SMALL_MONUMENTS`); harbour jetties limited to a fifth of the open water in front (`Placed.jetty`); `entrance` from the
  plan overrides `WIDE_FRONT`; countryside fields, crop rows and field walls kept off the ground round monuments
  (`monumentGround`, the Forum had pasture walls and haystacks across it); `onLandmarkParts` audit hook.
- `streets.ts`: `clearStreets` takes a pass predicate; documented streets clear their carriageway, not the aprons.
- `types.ts`: `Landmark.entrance` ('end' | 'side'), `Dated.placement_note`. `landmarks.ts`, `props.ts`: `harborPlan`
  jetty cap. `land.ts`: `CountrysideInput.civic`.

## Tools

```bash
bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city rome            # ~4 min, all eras
bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city rome --until 1419 # the corrected eras (~1 min)
bun .agents/skills/tiny-glade-city-generation/scripts/city_plan_audit.ts --city rome --year 320 \
  --view subura=380,-300,420 --view forum=0,0,900 --out scratch/plan-audit
```

`scratch/layout-review/` (gitignored) has the review tools: a plan-view overlay of emitted monument geometry on the
georeferenced Platner 1911 map with OSM outlines of the remains (`lm_overlay.ts`), pair diagnostics, street-loss
locators, the OSM outlines and the data patch that was applied. See its README.

Review stations: `/rome?view=<preset>&hour=16.6&year=320&freeze=1` (`forum colosseum pantheon trajan baths circus
subura emporium campus-martius trastevere aerial horizon`) or `/rome?cam=x,z,distance,pitch,heading`. In the page,
`window.__tgReview.goto({ x, z, distance, pitch, heading })` takes an object (pitch negative), and `stats` is a value.

## Open defects, most important first

1. **Eras from 1420 are not corrected.** The lock reports 230 overlapping pair-eras and 1,504 cut street stretches
   there (267 and 1,883 before the medieval pass).
   - **The next era, `m3-era-early-ren` (1420-1527)**, has 5 overlaps and 7 cuts:
     - the Baths of Nero under San Luigi dei Francesi;
     - San Marco inside Palazzo Venezia (reuse: the palace was built round the church);
     - Santa Maria in Via Lata inside Palazzo Doria;
     - the Sistine Chapel against St Peter's;
     - the Belvedere corridor on the Belvedere villa;
     - Via Lungara and Via di Ripetta drawn in the Tiber;
     - Sant'Agostino on the Via Recta;
     - San Giovanni dei Fiorentini on Via Giulia;
     - the Cancelleria on Via del Pellegrino;
     - Palazzo dei Penitenzieri on Borgo Vecchio.
   - **Later eras.** Many overlaps there are churches and palaces built into ancient ruins (Santa Maria degli Angeli in
     the Baths of Diocletian): model them as reuse. Others are real errors (Palazzo Colonna and Palazzo Odescalchi 84%
     overlapped). Most street cuts are the modern `n1-*` polylines.
   - **New warnings from this pass's re-traced streets.** Later buildings stand on the true courses: Palazzo Altieri
     and Palazzo Braschi on the Via Papalis, Villa Torlonia on the Via Nomentana, the Vittoriano on the Aracoeli steps
     and the Via Papalis, and the Ludus Magnus under Sixtus V's street. For the last, end the Ludus in 1588 and add
     its excavated north half from 1961. The Via Papalis should probably end in 1885.
   - Fix era by era and raise `locked_until`.
   - The skill's "Monument layout lock" section still says `locked_until` is 476. It is now 1419. This pass did not
     touch the skill.
2. **Monument-ground districts.** No district covers the Forum valley, the Capitoline and parts of the Velia after 64
   (2,500 uncovered 50 m cells inside the Aurelian line at 320). The countryside is now kept off monument ground, but
   those areas are still neither quarter nor garden; a civic district per monumental zone would be cleaner.
3. **Art passes toward the references (2026-12-01).** Review frames, before/after pairs beside Villa Rustica and
   official Tiny Glade images, and the capture tools are in `scratch/art-pass/` (pass 1) and `scratch/art-pass-2/`
   (pass 2), `REVIEW.md` first in each. Contracts are in the skill's "Surface, planting and quay contracts".
   - Done, pass 1: lime render on the blueprints' walls (`SURF.plaster`, weathered, spalled at the real corners and
     feet); roofs graded eave to ridge with their own clay per house and slope; far hulls keep the blueprint's gable or
     hip; ridge smoke vents instead of chimney stacks on houses (v01-v03); instanced planting at measured wall feet,
     corners, kerbs and courts (`planting.ts`, Art DB `flora/u17_urban_planting.ts`); the Emporium's earth yards, cart
     roads, stepped landing, cargo, two-storey horrea, cranes on its quay and ships moored alongside
     (`MonumentBlueprint.quay`).
   - Done, pass 2: blueprints ask for plants through a sink (`TgCityKit.plant`, `TG_PLANT_SINK`): window and balcony
     boxes with real planting, ivy as instanced patches, pots on the light courts' corners, pots and vine pergolas on
     roof terraces (v02 solaria); the countryside's dark squares (wooded parcels painted with no trees left in the
     budget) and field outlines (ground surface IDs interpolating through forest and garden) are gone, with regional
     field-system alignments and an archaeobotanical crop palette; volumetric cumulus (instanced lobes after the
     villa's sky); relief read by shading only (steeper ground normals, a height tint on ground and, from afar,
     buildings); roof tiles filtered per axis (no grain at grazing angles); Horrea Epagathiana portals, pilasters and
     store doors on the Emporium's warehouses; foliage props culled below about 20 px.
   - Frame rate (headless, settled, 2-3 runs each, see `scratch/art-pass-2/REVIEW.md`): the art passes cost about 4%
     at the overview and up to 19% at the Subura preset against the same tree with them off. The whole tree runs
     far slower than at pass 1's start (overview about 30 fps against 96, Subura about 55 against 136 with the art
     off), and generation takes 27-38 s instead of 14-16 s: that comes from other changes in the shared tree since,
     not from these passes.
   - Left:
     - Relief is a shading cue only. Rome's real 30-60 m hills are subtle from 6 km; making them read more would mean
       vertical exaggeration, which moves building heights (the lock pins x, z, axis and size, not y) and slope-driven
       lot placement. Not done.
     - Field systems are still parcels painted on the ground: no hedgerow or wall solids along most boundaries, and the
       crop rows read as thin stripes from far off.
     - Another session works on the same planting and props (it switched `wall-ivy` to a Blender GLB, raised the
       planting kinds' view distances and the probabilities in `planting.ts`). Agree one owner for these.
     - Workshop flues (bakery, forge, fullonica, thermopolium) kept; check each against evidence.
     - New blueprint detail must not draw from the district's random stream (it moves later lots); see the skill.
4. **Lanes run at one angle per quarter**; they should hang off the documented spine streets (research below).
5. Unmerged research street additions (`scratch/historical-maps/rome_street_additions.json`, 25 OSM-traced streets);
   only the Sacra Via, Clivus Capitolinus, Vicus Iugarius and Vicus Tuscus courses were merged. `a5-vicus-longus` is
   still on the Viminal ridge instead of the valley.
6. Uncertain placements kept as they were (no better evidence found): Temple of Trajan, Victoria, Diana, Ceres, Sol,
   Juno Moneta; the Baths of Trajan's exact block; the Saepta's north end (Gatti's reading used).
7. From the previous handoff, still open: `?hud=0` does not hide the HUD; the fill is budget-limited at 16,000 houses;
   `globalThis.TG_LEGACY_FABRIC` toggle still in the code; quarters below density 0.5, civic quarters and non-Roman
   cultures use the old scatter placement; generation blocks the main thread for 14-22 s; the level-of-detail list
   (era switch, picking, cutaways, foot contact, streamed shadows, hull pop at 360 m, lightwell hulls) is unverified.

## Things that will trip you

- An OSM outline of an archaeological site often covers only the excavated part (the fora under Via dei Fori
  Imperiali): an oriented box of it puts the monument off its axis. Anchor on a surviving element instead.
- Christian basilicas need `entrance: "end"`; without it `basilica` is side-entered and the nave turns 90°.
- A building's `begun` defaults to some years before `from`; the lock compares built years, so a replacement must set
  the old building's `to` no later than the new one's `from`.
- Run TypeScript tools with `bun`; `tsc` skips `.agents/` but ESLint lints it.
- Screenshots need the Browser pane displayed. `freeze=1` stops animation, not streaming.
- Blueprints are validated for lots up to about 22 m wide; do not weaken the vernacular quality gate.

## Suggested order of work

1. Keep the lock green in every change; run it before and after.
2. Correct the eras from 1420 (defect 1) one era at a time, starting with 1420-1527, and raise `locked_until`
   (the medieval eras to 1419 are done).
3. Monument-ground districts (defect 2), then lanes off the spine streets with the research streets merged.
4. Art passes, one review station at a time, with a reference image beside every capture.
