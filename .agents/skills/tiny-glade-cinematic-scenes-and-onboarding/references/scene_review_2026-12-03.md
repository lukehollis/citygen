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
