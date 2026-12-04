---
name: tiny-glade-cinematic-scenes-and-onboarding
description: AAA placement, zero-penetration collision, keyframed character choreography, bespoke historical costuming, camera line-of-sight, 3D dialogue, and multi-round close-up visual audit standards for live staged historical events, living district vignettes (e.g., 13 March 44 BC Forum Romanum), and gameplay onboarding companions. Use before and after any change to `sceneSpatialSolver.ts`, `eventCostumes.ts`, `historicalEvents.ts`, `historicalEventStage.ts`, `GuideCompanion.tsx`, `AureliaMiniFigure.tsx`, `EventDirectorBar.tsx`, `HistoricalEventsPanel.tsx`, `scripts/verify_historical_events.ts`, or onboarding/opening camera logic in `RomeTinyGladeApp.tsx`.
---

# Tiny Glade Cinematic Scenes, Living Vignettes & Onboarding

A live historical scene or district vignette is finished ONLY when it looks and behaves like a high-resolution, hand-directed video game both from above AND on foot (the walk camera a couple of metres behind the player; there is no first-person view): every character grounded cleanly on real paving, costumed for their exact historical role with sculpted pieces, animated with continuous scripted beats and eye contact, never clipping through walls, stalls, columns, fountains, props, or another character's body, and framed through an unobstructed camera sightline.

Compiling, passing a flat-plane unit test, or taking one wide aerial screenshot proves NOTHING. Pass 1 passed all of those while a banner pole stabbed straight through a Forum market stall awning, barricades pierced the Circus Maximus spina, conspirators held daggers prematurely in Act I, and marching actors teleport-wrapped on `% 1`. Never again.

## The Core Rule: Real-City Physics + Multi-Round Close-Up Action Review

1. **Test against REAL baked eras, never mock flat terrain.** `scripts/verify_historical_events.ts` MUST unpack real baked eras (`a-era-late-republic`, `a-era-early-empire`, `a-era-late-antiquity`, etc.) and build the exact same `WalkSurfaceIndex` + `SceneSpatialSolver` used at runtime (covering `city.walkSurface`, `city.lots`, `city.sites`, `city.props`, `city.trees`, and `city.wetAt`).
2. **Capture close-up action frames, not just aerial overviews.** For every staged event and Forum vignette, capture:
   - Opening aerial view (smoke rising + living street crowds + onboarding guide)
   - Close-up character & costume frames (`4-10 m` away) showing garments, headwear, held props, facing, eye-contact, and grounded soles
   - Multi-beat mid-action frames (Act I → Act II → Act III transitions: e.g. concealed hands → drawn daggers → collapse & clear-path flight)
   - On-foot player spawn view verifying unobstructed sightlines & HUD hygiene
3. **Inspect EVERY frame directly and classify defects by severity:**
   - **P0 (Blocker — must fix before shipping):** ANY prop/banner/brazier/barricade/flame penetrating a stall, awning, column, fountain, statue, wall, building, or another prop; ANY actor clipping into an obstacle or another actor's body (`< 0.85 m`); floating or knee-buried soles (`|y - walkY| > 0.05 m`); `% 1` teleport jumps (`> 0.65 m` per `0.05 s` tick); camera staring into a stall/wall/pediment/pavement; backward facing during dialogue or speech; biomechanical joint inversions (`knee < 0` or `elbow > 0`); console/page/network errors.
   - **P1 (Off-Style / Craft Defect — must fix before shipping):** Generic farm/steward costume on an iconic historical role (e.g., Caesar without Tyrian *toga picta* / golden laurel wreath, lictors without *fasces*, Vestals without white *infula* veil); static weapon held in a peaceful Act I; wooden/stiff identical idle poses across a crowd; missing or overlapping 3D dialogue bubbles; harsh additive white flames; HUD bar overlapping panels, hearts, or compass; historical anachronism in copy, props, or year.
   - **P2 (Polish):** Minor framing angle refinement, subtle lighting warmth, secondary ambient prop richness.
4. **Minimum 2–3 visual inspection rounds.** Write defects and fixes for every round into `.agents/skills/tiny-glade-cinematic-scenes-and-onboarding/references/scene_review_<date>.md`. Stop ONLY when every scene scores `>= 13/16` across the eight properties below with **zero `0`s** and **0 P0 / 0 P1** defects open. If time runs out, explicitly report every open defect; never declare it finished.

## The Eight Quality Properties (0 absent, 1 partly, 2 there)

| Property | What 2/2 looks like | What 0/2 looks like |
|---|---|---|
| 1. Zero-penetration placement | Every prop, banner, brazier, barricade, flame, and actor stands in a solver-verified disc clear of buildings, stalls, awnings, statues, fountains, columns, trees, water, and every other staged prop | Banner stabbing through a market stall; flames inside spina masonry; overlapping props |
| 2. Grounded continuous kinematics | Soles sit within `<= 0.05 m` of `walkSurface.heightAt`; smooth obstacle steering & actor-to-actor separation (`>= 0.85 m`); zero `% 1` wrap teleports | Actors sliding through stalls or each other; popping back to origin on loop; sinking into paving |
| 3. Expressive multi-beat choreography | Distinct beats per Act / vignette cycle: gestures, head turns (`lookYaw`/`lookPitch`), synchronized reactions, beat-timed prop/weapon draws, collapse/flight/cheering | Static looped sine bobbing; daggers drawn in Act I; everyone facing north ignoring speakers |
| 4. Bespoke era costuming & props | Sculpted bone-mounted pieces via `GearSculptor` (`gearKit.ts`): laurel wreath, purple *toga picta* drape, lictor *fasces*, Vestal *infula* veil, lit torches, wax tablets, scrolls | Unmodified farmhand/steward rigs standing in for Caesar, Vestals, and lictors; raw primitive boxes |
| 5. Readable narrative & 3D dialogue | Crisp in-world 3D speech bubbles above active speakers, historically verified names/dates/places, zero cross-era anachronisms | Silent pantomime with no clue who is speaking or what the vignette depicts |
| 6. Unobstructed camera & LOS framing | Ray-marched sightline from both the on-foot spawn and the Aerial/Director camera directly onto focal actors; smooth yield on player input | Spawning behind a stall awning or column; aerial camera snapping back to old walk spot |
| 7. Tiny Glade painterly cohesion | Quiet related palette (`PAL`), umber/cool-grey shade, painterly `NormalBlending` flames (ochre-gold/vermilion/crimson), soft gouache smoke | Blown-out additive white fire; neon orange metal; plum shadows |
| 8. Clean HUD & playability | A ten-year-old can say what is happening and what to do next: one small event card, one speaker at a time, landmark names only on hover (a handful ambient), two views only (From above / On foot), no tab strips, one panel at a time, nothing overlapping | Event bar colliding with open left panel; mascot whisper covering combat hearts; a name over every figure; three bubbles talking at once; a first-person button; a panel with a row of tabs |

## Non-Negotiable Technical Contracts

### 1. Real-City Spatial Collision & Clearance (`sceneSpatialSolver.ts`)
- **Index ALL real world obstructions for the active year**, not merely `city.lots`:
  1. `ctrl.walkSurface.sample(x, z, year)` — canonical baked architectural slabs, columns, walls, podiums, steps, bridges, house lots, and river (`!sample.walkable || sample.blocked`).
  2. `city.props` — EVERY active instanced GLB prop (`from <= year < to`) with realistic per-kind collision radius (e.g. `market-pavilion`: `3.8 m`, `tavern-cluster` / `pergola-exedra` / `civic-monument-cluster` / `plaza-fountain`: `3.2 m`, `stall-linen` / `stall-*` / `shop-awning` / `fishmonger-*` / `herbalist-*` / `roman-litter`: `2.4 m`, `exedra-bench` / `statue-*` / `votive-altar` / `plaza-tree-planter` / `flower-bed-stone` / `ox-cart`: `1.9 m`, `brazier-tripod` / `urn-olive` / `roman-lamp-post` / `bollard-cippus` / `bench` / `handcart` / `amphorae`: `1.25 m`; skip ground-flat flora like `moss-cushion`, `poppies`, `wildflowers`, `tuft*`, `wall-*`, `pigeon-flock`).
  3. `city.trees` — EVERY active tree trunk (`from <= year < to`) with `>= 1.1 m` trunk radius.
  4. `city.sites` — ALL non-walkable monument substructures (temples, basilicas, shrines like `a-cloacina`, `a-lacus-curtius`, `a-lapis-niger`, fountains, towers, Circus Maximus central spina band).
  5. `city.wetAt([x, z])` — unbridged water.
  6. **Runtime mesh headroom** when `WalkSurface` (HUD triangle scanner) is available: reject spots where `anyBetween(ctrl, x, z, floorY + 0.35, floorY + 4.8)` hits a low awning, arch pier, or plinth.
- **Multi-point disc clearance:** `isDiscClear(x, z, radius)` MUST test the center AND 8 perimeter samples around `radius` PLUS verify `|y_perimeter - y_center| <= 0.45 m` (no half-hanging off podium edges or stairs!).
- **Prop reservation registry:** Every staged prop (`banner`, `brazier`, `barricade`, `altar`, `flame`, `lectern`, `bread_stall`) MUST call `reservePropSpot(x, z, radius)` which snaps to the nearest clear disc AND registers that disc so no subsequent prop, flame, or actor path can overlap it.

### 2. Continuous Kinematics, Steering & Biomechanics
- **Zero `% 1` teleports:** Processions, patrols, and fleeing crowds MUST use closed clear-path loops, smooth back-and-forth pacing with turn-around arcs, or smooth alpha fade/despawn at alley exits — NEVER instant coordinate jumps `> 0.65 m` in a `0.05 s` step.
- **Per-frame obstacle steering + body separation:** Every moving actor MUST advance via `stepSteeredPosition(...)` which:
  - Rejects moves into any blocked disc (`actorRadius = 0.46 m`), sliding tangentially along clear paving,
  - Applies soft repulsion against all other staged actors so pair distance stays `>= 0.85 m` (zero arms/torsos passing through another character's body!),
  - Re-grounds `actor.y = walkSurface.heightAt(x, z, year)` every tick.
- **True facing & eye contact:** Actors smoothly rotate `root.rotation.y` toward movement direction when walking or toward their conversation/duel partner when standing, and drive `lookYaw` (`[-0.95, +0.95]`) & `lookPitch` (`[-0.35, +0.35]`) toward the speaker's or opponent's eyes.
- **Biomechanical invariants:** `kneeL.rotation.x >= 0`, `kneeR.rotation.x >= 0`, `elbowL.rotation.x <= 0`, `elbowR.rotation.x <= 0`, and `SOLE_BOTTOM_Y` grounded within `<= 0.05 m` of surface elevation.

### 3. Bespoke Sculpted Historical Costumes (`eventCostumes.ts`)
- Build bespoke event garments and handheld props using `GearSculptor` + `BoneGeometryBuilder` (`src/scene/armory/gearKit.ts`) in exact bone space (`neck`, `chest`, `handR`, `handL`) using `rig.characterMaterial` so they share Tiny Glade gouache lighting, wear, and shadow casting:
  - **Every merged geometry** MUST normalize indexed/non-indexed attributes and throw loudly on `null`.
  - **Clearance:** Headwear (laurel wreaths, Vestal *infula* veils, Carolingian crown) mounts in `neck` space clear of the skull (`r >= 0.145 m` at `HEAD_CENTER_Y`) with zero hair/skull clipping; cloaks/togas (`toga_picta`, `toga_praetexta`, `haruspex_mantle`) drape over `chest` contours with `>= 14 mm` offset; held items (`fasces`, `lit_torch`, `volumen_scroll`, `wax_tablet`, `patera_bowl`, `bread_basket`) align to `handR` / `handL` grip axes.
  - **Beat-timed prop visibility:** Weapons/props that only appear mid-event (e.g., conspirators' `pugio` daggers in the Ides of March) MUST be hidden during peaceful Act I and drawn cleanly on the exact Act II beat.

### 4. Camera Line-of-Sight & Default Onboarding Experience
- **Default starting state:** Fresh sessions open on **13 March, 44 BC** (`year = -44`, Late Republic Rome) hovering above the sunlit **Forum Romanum** with rising hearth/oven smoke, living streets, Aurelia's onboarding guide, and **5 concurrent scripted Forum mini-scenes** (`Caesar & Lictors on the Via Sacra`, `Conspirators' Whispering Huddle`, `Spurinna & the Vestals at Vesta's Shrine`, `Cicero & Citizens at the Rostra`, `Aurelia's Bread Basket in the Argiletum`) that players can watch smoothly from above (stepping between them with the event card's one scene stepper) OR drop in On Foot and walk right up to them.
- **Guaranteed clear sightlines:** Both on-foot spawn points (`resolvePlayerSpawn`) and Cinematic/Aerial camera positions MUST pass `hasLineOfSight(camX, camY, camZ, targetX, targetY, targetZ)` against `city.lots`, `city.props`, `city.trees`, and `walkSurface`. If the nominal offset is occluded by a stall, column, or roof, search angular/radial candidates until an unobstructed sightline is found.
- **Instant user authority:** Any cinematic scene camera dolly/orbit MUST cancel cleanly the instant the user drags the pointer, scrolls, presses WASD, or clicks another camera mode.
- **URL review purity:** Never show onboarding modals or hijack the camera when `?hud=0`, `?freeze=1`, `?year=`, `?cam=`, or `?view=` review query parameters are present. Note that the `welcome` card intentionally auto-dismisses when `year !== -44 || viewMode === "walk"`, so automated E2E tests of the first-visit onboarding card MUST load fresh `/rome` (default `44 BC`, empty `localStorage`).
- **Pointer-isolated HUD overlays & stable director keys:** Every interactive overlay card or bar above the 3D canvas (`GuideCompanion.tsx`, `EventDirectorBar.tsx`, modal dialogs) MUST stop propagation on `onPointerDown`, `onPointerUp`, `onMouseDown`, `onClick`, and `onWheel` and sit strictly above world-space labels (`z-index`), so real pointer clicks on `Show Me What Everything Is`, `Skip`, `Jump in`, `On Foot`, or `From above` NEVER fall through to pick Basilica Julia or drift the camera. Never churn `evKey` on animation/progress ticks (which remounts buttons mid-click and drops user clicks); key `EventDirectorBar` strictly on `eventId` and keep `setEventView("above" | "foot")` explicitly synchronized with `viewMode` (the old `"eyes"` mode now lands on foot). Verify all guide and director controls with **real Playwright pointer clicks** (`locator.click()`, never `evaluate()` shortcuts!).

### 5. Diegetic Player-Facing UI & Period-Authentic Typed Loading Screen (`RomeLoadingScreen.tsx`)
- **Zero internal engine or art-style branding in player UI:** NEVER surface `"Tiny Glade"`, `"Blender 5.0"`, or internal pipeline jargon anywhere in player-visible copy, page `<title>` / metadata, headings, badges, tooltips, `aria-label`s, or loading screens (`src/app/**`, `src/components/**`). Keep every user-facing label historically grounded (`Urbs Aeterna`, `Historical Rome`, `Architectural Craftsmanship`, `LOADING ROME`). Enforced automatically by `art_surface_audit.ts` Check #12.
- **Period-authentic inscribed Roman loading tablet:** Replace any generic spinner pill with `<RomeLoadingScreen year={year} stage={loadStage} ... />` styled in Third-Style Pompeian atramentum umber (`#170b09` — NEVER lavender/plum `#4d394b`), ochre gilt (`#d9b062`), and marmor parchment (`#f4ebdc`):
  - Sync `setYear(...)` from URL `?year=` BEFORE awaiting world fetches so the loading tablet immediately displays the requested era's calendar date + Roman numeral `A·V·C` year (`44 BC · A·V·C DCCX`, `AD 320 · A·V·C MLXXIII`, etc.) and period-accurate title/chronicles.
  - Drive a crisp character-by-character typewriter effect (`LOADING ROME`, live stage status line, rotating era-specific historical chronicles) with blinking ochre-gold stylus caret AND full `prefers-reduced-motion` support.
  - Bind the 3-step milestone strip (`I · Forma Urbis` → `II · Seven Hills` → `III · Citizens`) strictly to real async load stages (`"plan"` → `"era"` → `"scene"`), never fake timers.

### 6. A HUD a ten-year-old can read (the December 2026 declutter)
The audience is Roblox age and up. Everything on screen answers "what is happening?" or "what can I do?"; the rest waits for a hover, a click or a key. Review `references/scene_review_2026-12-03.md` (addendum "HUD declutter") for the before and after.
- **Two views, no first person:** From above and On foot. One switch (bottom left), `Tab` or `V` toggles. `walkController.setFirstPerson` always keeps the third-person follow camera; events, the guide's "Jump in" and "Go there" start on foot. Never add a first-person, "eyes" or cinematic-camera button.
- **Labels on hover:** At most 5 ambient landmark labels close in (10 far back, by category quota); every other place, figure or goal is named only when the pointer is on it (`scene.ts` `pointer` option, one `focus` label). Staged figures are small diamonds with names on hover. World marks on foot: one at a time, and they give way to speech bubbles and the event card.
- **One voice:** One event speech bubble at a time (the watched scene first, then the one nearest the centre), never under the event card, never on the "Explore here" pin, and none while the player is talking to someone (`data-meet`), when the event card, other bubbles and world marks also step aside.
- **One card:** The event card is date, title, one sentence, progress, one scene stepper from above (none on foot), and one action. It hides while a side panel, a chat or a meeting is open. Never act tabs, view radios, play/restart desks.
- **One panel, no tabs:** Each dock panel is one list. Detail sits one step inside behind a link row (`.rh-panel-more`) with a back arrow (`.rh-panel-back`, `.rh-subhead`): City → Trade and goods / Food, water and supplies; Armory → Buy from the armorer / Every Roman thing (a kind dropdown, never a strip of pills); People → People living nearby / Famous Romans of other years. `grep 'role="tablist"' src/components` must stay empty.
- **Few numbers, labelled:** The top bar is People, Buildings, Monuments and Coins, each with its word. Eight unlabeled figures is a spreadsheet.
- **Keys:** One or two keys that matter right now in the corner; the rest behind "?". Never say a key twice (the person in front of you carries their own "E Talk").
- **Plain words:** "Famous days", "Go there", "Watch from above", "You have seen 3 of 11", "Coins". No Latin or jargon in buttons; Latin belongs in the text.
- **Play it yourself:** at 1280 × 860, from above, on foot, talking, and in every dock panel, at least two rounds, and log what overlapped.

## Anti-Patterns (Every One Was Shipped in Pass 1)

| Defect | Root Cause | Mandatory Fix |
|---|---|---|
| Banner pole piercing a Forum market stall awning | Checked only `city.lots`, ignored `city.props` GLB stalls | Index ALL active `city.props` & `city.trees` in `SceneSpatialSolver` + multi-point disc clearance |
| Barricades & fires clipping Circus Maximus spina | Hardcoded offsets relative to landmark center | Snap every prop via `reservePropSpot()` against `walkSurface` + `city.props` + prop registry |
| Marching legionaries popping back to start | Parametric `((cycle % 1) - 0.5) * len` wrap | Use continuous closed-loop / turn-around steering with `maxStepDist <= 0.65 m` per `0.05 s` tick |
| Conspirators openly brandishing daggers in Act I | Static loadout applied once at `loadEvent()` | Drive beat-timed equipment/prop visibility from `actIndex` / `progress` |
| Flat mock ground in `verify_historical_events.ts` | Stubbed `walkHeightAt: () => 12` | Unpack real baked eras (`era.meta.json.gz` + `era.bin.gz`) and run full spatial/kinematic/LOS audit |
| Aerial jump snapping back to old walk spot | `useEffect([viewMode])` re-applied old aerial target | Pass explicit `pendingAerialSpecRef` when transitioning walk -> aerial |
| Blown-out pure-white bonfire planes | `THREE.AdditiveBlending` on overlapping crossed quads | Painterly `THREE.NormalBlending` with Tiny Glade ochre-gold/vermilion/crimson gouache ramp |
| A name floating over every landmark, figure and goal at once | Labels drawn for everything in view | Ambient cap (5 close, 10 far back) and names on pointer hover only |
| Three or four speech bubbles talking at once, one under the event card | Every vignette's speaker projected | One bubble, card and pin areas excluded, none during a meeting |
| A first-person button and an "eyes" event mode | Three camera modes for one walk | Two views only; the walk camera is always third person |
| Panels with rows of tabs and pill strips (Events 4, Armory 7 + 13, People 3) | Every filter made a tab | One list per panel, detail one step inside behind a link with a back arrow |
| Clicking Opening Guide or Event Director buttons selects Basilica Julia behind the card or drops clicks | Pointer events bubbled onto the 3D canvas, `evKey` remounted the director bar mid-click, or `setEventView("above")` didn't sync `setEyes` | Stop pointer/mouse/wheel propagation on guide/director overlays, key `EventDirectorBar` solely on `eventId`, sync `setEventView` with `setEyes`/`viewMode`, and assert real `locator.click()` E2E passes |

## Hard Gates (Run Sequentially — Exit 0 Required)

```bash
# 1. Static safety
pnpm exec tsc --noEmit
pnpm exec eslint <touched-files> --max-warnings=0

# 2. Real-city spatial, zero-penetration, kinematic, biomechanics & LOS audit across ALL events & Forum vignettes
bun scripts/verify_historical_events.ts

# 3. Combat, living city, and Rome simulation regression gates
bun scripts/verify_combat_system.ts
bun .agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts
bun scripts/verify_rome_simulation.ts

# 4. Production build
pnpm exec next build --webpack

# 5. Multi-round headless Metal WebGL close-up & gameplay capture + manual inspection
# Inspect EVERY frame via read_file and record defects/scores in:
# .agents/skills/tiny-glade-cinematic-scenes-and-onboarding/references/scene_review_<date>.md
```
