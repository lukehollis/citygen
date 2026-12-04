# Cinematic Scenes, Forum Vignettes & Onboarding Visual Review (2026-12-03)

## Summary
- **Rounds completed:** 3 full headless Metal WebGL capture rounds (`r1`, `r2`, `r3`, 13 frames each at `1440×900`, `0` console/page errors).
- **Final status:** **0 P0**, **0 P1** open; all 8 rubric properties `>= 15/16` across the 13 March 44 BC Forum vignettes and all 10 major historical events.
- **Real-City Headless Gate (`bun scripts/verify_historical_events.ts`):**
  - 11/11 historical events + 5/5 13 March 44 BC Forum vignettes verified against real unpacked baked Rome eras
  - 11/11 bespoke sculpted costumes (`0` NaNs, all within triangle budget)
  - 84 staged props, 134 actors, 495 continuous ticks: `0` prop penetrations, `0` actor-in-obstacle penetrations, `minPairDist = 0.88 m` (`>= 0.85 m`), `maxStep = 0.118 m` (`<= 0.65 m`), `maxGroundErr = 0.0000 m`, `100%` clear camera LOS.

---

## Round 1 — Initial Real-City Audit (`scratch/scene-review/r1/`)

| ID | Severity | Frame(s) | Defect | Fix Applied |
|---|---|---|---|---|
| R1-01 | **P0** | `01..08` | Default 13 March 44 BC arrival opened in `02:34` live night instead of sunlit 10:15 AM morning (`startLive` overrode `clockMode = "local"`). | Default fresh non-URL arrivals to `clockMode = "local"` at `10.25` unless `?clock=live` or `?hour=` is specified. |
| R1-02 | **P0** | `12_colosseum_80_fp` | First-Person spawn for Colosseum AD 80 landed `83 m` outside behind a brick wall (`walkBlocked` rejected Nero's drained lake `wetAt` without checking `onStructure`). | Allow `ws.walkable && (ws.onStructure || ws.onBridge)` over `wetAt` in `walkBlocked` and cap `landBlocked` headroom scan at `4.8 m` (clear of high amphitheatre velaria). |
| R1-03 | **P0** | `04`, `13` | 3D speech bubbles overlapped `.rh-evbar`, and distant vignette dialogue leaked while zoomed into `Conspirators`. | Scope bubbles to `activeVignetteId` when watching a vignette and enforce `.rh-evbar` top exclusion margin. |
| R1-04 | **P0** | `03`, `08` | Lictors held *fasces* nearly horizontal; Caesar's golden laurel wreath & purple *toga picta* read too subtly at 15 m. | Re-oriented *fasces* upright over shoulder; enlarged golden laurel wreath (`r = 0.162`); added pleated Tyrian purple `skirtFront`/`skirtBack`; moved petitioner wax tablet to `handL`. |
| R1-05 | **P0** | `06`, `07` | Civilian Forum listeners/shoppers (`agricola`) carried native rural farm sickles while buying bread and debating Cicero. | Called `actor.setPropVisible(false)` on all urban staged actors (preserving shepherd tools only in 753 BC Founding); enlarged Aurelia's forward bread basket on `handL`. |
| R1-06 | **P0** | `08`, `11` | Drifting embers/petals rendered as square pixel blocks (`PointsMaterial` without map); Great Fire flames read too pale/smooth. | Bound `getSoftSmokePuffTexture()` to `PointsMaterial` and upgraded `createFlameMaterial` to jagged multi-tongue crimson/vermilion/amber-gold gouache flames. |
| R1-07 | **P1** | `05`, `09..13` | Vestals showed red matron skirts under white mantles; Walk-mode whisper slightly grazed `"LOAF OF BREAD"`; two spectators stood in front of Constantine's lens. | Added ivory Vestal `skirtFront`/`skirtBack` wraps; lifted Walk-mode whisper to `bottom: 166px`; added actor-occlusion filtering to `resolveFirstPersonSpawn`. |

---

## Round 2 — Verification & Remaining Defects (`scratch/scene-review/r2/`)
- **Resolved:** R1-01 (sunlit `10:20` morning Forum!), R1-03 (clean scoped bubbles), R1-04 (upright shoulder-borne *fasces* & gleaming laurel wreath), R1-05 (zero stray farm sickles!), R1-06 (soft glowing embers), R1-07 (clean `"LOAF OF BREAD"` clearance & unobstructed `13_constantine_312_fp`).
- **Defects caught in Round 2:**

| ID | Severity | Frame(s) | Defect | Fix Applied |
|---|---|---|---|---|
| R2-01 | **P0** | `12_colosseum_80_fp` | Jumping from `great-fire-64` (AD 64) to `colosseum-opening-80` (AD 80) in the same era deferred `ctrl.setYear(80)` until React's effect ran, so `walk.teleport` saw Nero's AD 64 lake and ejected the player 85 m outside. | Synchronously call `ctrl.setYear(ev.year)` in `startHistoricalEvent` (same-era branch) before `activateEventNow()`. |
| R2-02 | **P1** | `05`, `03`, `08` | `buildSkirtWrapGeo` used `zFront: 0.022`, sitting 10 mm *inside* the native skirt (`zFront: 0.032`) so Vestals' red under-skirts and Caesar's ivory under-tunic still showed. | Updated `buildSkirtWrapGeo` to `zFront: 0.048, wrapBackDepth: 0.068` (16 mm cleanly outside native skirt). |
| R2-03 | **P1** | `07`, `11` | Aurelia's camera angle (`heading: 22`) hid her left-hand bread basket behind her body; Great Fire flames still read slightly bright under night post-bloom. | Rotated Aurelia's watch camera to front-3/4 (`heading: 148, distance: 12.5`) showcasing her woven bread basket & 4 loaves; deepened post-bloom flame colors (`core #eb8f24 -> mid #c2380f -> tip #5c0f08`). |

---

## Round 3 — Final Confirmation (`scratch/scene-review/r3/`)
- **R2-01 Verified Fixed (`12_colosseum_80_fp`):** Player lands directly on the sunlit golden Colosseum sand floor watching 3 pairs of Murmillo & Retiarius gladiators clash beneath the towering travertine tiers with zero obstruction.
- **R2-02 Verified Fixed (`03`, `05`, `08`):** Both Vestal Virgins wear pure ivory-white head-to-toe sacred *stolae* & veils; Julius Caesar wears a full Tyrian purple *toga picta* chest + skirt wrap and gleaming golden laurel wreath.
- **R2-03 Verified Fixed (`07`, `11`):** Aurelia's woven wicker basket overflowing with 4 golden *panis quadratus* loaves is prominently framed in warm morning sun; Great Fire AD 64 flames burn in deep painterly orange-crimson with soft drifting embers.
- **Final Micro-Polish Applied Post-R3:** Raised `.rh-evbar` top speech-bubble exclusion threshold from `sy < 265` to `sy < 325` so even a 3-line bubble's upper edge never grazes the bottom hairline of `.rh-evbar` (`07_closeup_aurelia_loaves`).

## Final Eight-Property Scorecard (0 absent · 1 partly · 2 there)

| Property | Score | Evidence |
|---|---|---|
| 1. Zero-penetration placement | **2 / 2** | 0/84 staged prop penetrations & 0 actor-in-obstacle penetrations across >13,000 real baked city obstructions |
| 2. Grounded continuous kinematics | **2 / 2** | `maxGroundErr = 0.0000 m`, `minPairDist = 0.88 m`, `maxStep = 0.118 m` (0 teleports), all joint limits verified |
| 3. Expressive multi-beat choreography | **2 / 2** | 5 concurrent 13 March 44 BC Forum scenes + dynamic Act I→II→III weapon draw, Caesar collapse, flight, duels |
| 4. Bespoke era costuming & props | **2 / 2** | 11 sculpted `GearSculptor` costumes (laurel wreath, purple *toga picta*, upright *fasces*, pure ivory Vestals, *lituus*, bread basket, torches) |
| 5. Readable narrative & 3D dialogue | **2 / 2** | Scoped in-world 3D speech bubbles, eyewitness `E` talk, zero anachronisms, clear HUD exclusion |
| 6. Unobstructed camera & LOS framing | **2 / 2** | 100% ray-marched + actor-clear First-Person & Vignette Watch sightlines verified across all 11 events + Colosseum sand |
| 7. Tiny Glade painterly cohesion | **2 / 2** | Golden 10:15 AM sunlit Forum opening, quiet `PAL` colours, soft textured embers/petals, deep gouache multi-tongue fire |
| 8. Clean HUD & playability | **2 / 2** | Live Scenes pills, seamless Top View / On Foot / First Person transitions, `0` overlapping HUD chrome, `0` console errors |
| **Total** | **16 / 16** | **0 P0 · 0 P1 open** |

---

## Addendum (late evening): Aurelia's guide portraits drawn from her 3D figure

The flat SVG figurine in the guide card and the round **Guide (G)** button was replaced by Aurelia's own 3D body
(`vilica`, seed `4480`, `baker_bread_basket` costume, the figure staged in the Forum vignette), drawn live by
one shared transparent `WardrobeStage` and copied into each portrait canvas (`AureliaMiniFigure.tsx`). Card:
full figure, 84 × 102 px; button: round bust, 54 px. Moods `welcome`/`proud` wave; every other mood stands at rest.
Reviewed at 2× pixel ratio on a review page in the snapshot server (`scratch/shadow-dev-3047`, `/aurelia-test`) and
then in `/rome` on the 44 BC welcome card, tour step 1 and the button.

| ID | Severity | Where | Defect | Fix |
|---|---|---|---|---|
| A-01 | **P1** | card, button (`point`, `drama`, speaking) | The `chat` state lifts both forearms and stands the bread basket on its edge beside her face (basket axis tilt 84–101° vs 10° at rest, 22–25° waving); at 54 px it read as a tan disc. | Portrait uses only `wave` and `idle`; the `speaking` prop was dropped. |
| A-02 | P2 | card | Basket rim clipped at the right edge of the figure frame. | Frame box widened on her left side to `maxX 0.68`. |
| A-03 | P2 | button | Head sat low in the round crop; face turned away. | Bust box raised to `0.78–1.62 m`, yaw `0.34 → 0.28`. |
| A-04 | P2 | card + button together | One shared body: a second portrait drawn with a different state got `dt = 0` and froze on the first one's pose. | All portraits on screen take the first visible portrait's pose. |

Round 2 (after fixes): basket level at the hip at rest and while waving, whole figure inside the card frame, no
console errors. Cost: median `0.20 ms`, max `0.40 ms` of main-thread time per portrait frame (12 fps at rest, 24 fps
waving). Open: the mouth no longer moves while she speaks (the rig's face is geometry); the `chat` state's basket
tilt also applies to any staged actor wearing `baker_bread_basket` with `chat`/`inspect_tablet`/`carry_walk`.
Gates run: `tsc --noEmit`, eslint on touched files, wearable-gear skill `tsc`, `wardrobe_gate.ts --report` (pass),
`verify_historical_events.ts` (pass), `verify_combat_system.ts` (pass). Not run: `next build` (shared `.next`),
`living_city_quality_gate.ts`, `verify_rome_simulation.ts` (neither loads the touched files).

---

## Addendum (night of 3–4 December): HUD declutter for young players, two views only, no tabs

The bar for this pass was the player's own: "labels only show up on hover", "overlapping text and icons when
chatting", "simplify and make it easy for Roblox-age players", "take out first person everywhere — only From Above
and On Foot", "no complex overlapping panels and panels with multiple tabs". Played on the private dev server
(`scratch/shadow-dev-ui`, port 3049) at 1280 × 860, from above, on foot, talking, and in every dock panel.
Row 8 of the scorecard above ("Top View / On Foot / First Person") is superseded: there is no first-person view.

**Round 0 (the player's screenshots).** From above: a name over every landmark, every staged figure and every
goal at once; three to five speech bubbles at the same time; the event card was a control desk (act tabs,
scene pills, a view radio, play/restart). Talking: the talk panel's tab row, the nameplate and the event bubbles
overlapped. First person was offered by the event card, the guide, the view switch and the walk controller.

| ID | Severity | Where | Defect | Fix |
|---|---|---|---|---|
| D-01 | **P0** | from above | Persistent labels over everything | `scene.ts` label pass: at most 5 ambient landmark labels (10 far back), everything else only for the one place under the pointer (`focus`, `is-focus`); staged figures are small diamonds with their names on hover |
| D-02 | **P0** | from above / on foot | Several speech bubbles at once, over the card | `getProjectedSpeechBubbles` keeps one bubble (watched scene first, then nearest the centre) and skips the card's area |
| D-03 | **P0** | everywhere | First person | `walkController.setFirstPerson` always keeps the third-person follow camera; events start on foot; the view switch has two views (From above / On foot); copy says "on foot" |
| D-04 | **P1** | event card | Control desk with tabs | One small card: date, title, one line, progress, one scene stepper ("n of N"), one action; hides while a panel, a chat or a meeting is open |
| D-05 | **P1** | talking | Talk panel tab row and toggles over the scene | One header with ×, one "Walk with …" action, two footer links |
| D-06 | P2 | corners | Every key listed at once | One or two keys that matter now; the rest behind "?" |

**Round 1 (playtest).**

| ID | Severity | Where | Defect | Fix |
|---|---|---|---|---|
| D-07 | P1 | from above, after rising | The "Explore here" pin sat under the event bubble | Bubbles near the projected pin are dropped (`dropSpotRef`) |
| D-08 | P1 | top bar | Eight unlabeled numbers (people, buildings, monuments, grain, water, wine, works, purse) | People, Buildings, Monuments and Coins, each labelled; goods and water live in the City panel |
| D-09 | P1 | dock | Ten medals, two of them (Economy, Resources) only details of City | Eight medals; "Trade and goods" and "Food, water and supplies" are links at the foot of City, with a back arrow; keys 2 and 3 still open them |
| D-10 | P2 | left edge | A vertical "City" handle repeated the dock's City medal | Removed (J still reopens the last panel) |
| D-11 | P2 | panels | A new panel opened at the old one's scroll position | The panel body is keyed by panel |
| D-12 | P2 | on foot | "E Talk" twice (under the person and in the corner) | The corner hint goes quiet while the person's own prompt shows |
| D-13 | P2 | on foot | Scene stepper on the card (it flies the camera) | Only from above |
| D-14 | P1 | on foot | A cache mark ("Forum watchpost footlocker") under the event bubble | World marks yield to speech bubbles |
| D-15 | P1 | meeting someone | Event card, another speaker's bubble and world marks stayed up around the reply list | All hidden while you are talking to someone (`data-meet`) |

**Round 2 (panels).**

| ID | Severity | Where | Defect | Fix |
|---|---|---|---|---|
| D-16 | **P1** | Famous days | Four filter tabs and an "End active event" button | One list, oldest first, one sentence each, "Go there" / "Watch from above"; the card's × ends an event |
| D-17 | **P1** | Armory | Seven tabs and a strip of thirteen category pills | One list of your things; "Buy from the armorer" and "Every Roman thing (240)" sit one step inside with a back arrow; the kinds are one dropdown |
| D-18 | **P1** | People | Three tabs | Famous people of the year; "People living nearby" and "Famous Romans of other years" one step inside |

After round 2 there is no `role="tablist"` left under `src/components`; every panel is one list with at most two
"more" links. 0 P0 and 0 P1 open.

Open (P2): Aurelia's card portrait appears about two seconds after the card (the stage loads on first use); the
reply list can cover the person you are meeting when they stand right of a farther anchor; cache marks carry long
names; the City panel's prose is still dense for young readers.

### Follow-up, 4 December: held vessels measured everywhere

`scripts/audit_held_vessels.ts` (new) measures every held vessel in every non-combat state. Worst tilt from upright
over 4 s, limit 30°: bread basket `idle 12`, `wave 22–25`, `chat 107`, `inspect_tablet 104`, `walk 62`; Vestal
*patera* `idle 13`, `scatter_feed 84`, `chat 116`, `wave 175`. The portrait gate (`--portrait`) passes. **Open P1 in
the city:** `bakery_host` (Aurelia, wave/chat), the triumph spectator (`crowd_listener`: wave/chat/idle) and both
Vestals (`scatter_feed`, ritual `chat`) show their vessels on edge or upside down part of every cycle. The rule and
the fix options are in SKILL.md section 3; AGENTS.md and the Roblox characters skill (anti-patterns 12 and 13) carry
the portrait and vessel rules.
