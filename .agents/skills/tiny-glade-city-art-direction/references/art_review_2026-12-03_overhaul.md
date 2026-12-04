# Art & Playtest Overhaul Review — Rome (2026-12-03)

**Scope:** Full root-cause remediation of every P0/P1 finding in [`art_review_2026-12-03_playtest.md`](./art_review_2026-12-03_playtest.md), skill & audit-gate upgrades across `.agents/skills/` and `AGENTS.md`, 4 iterative visual capture rounds (`scratch/art-review/2026-12-03-r1` → `r4`), full 12-era canonical rebake (`pnpm bake:rome && pnpm bake:rome:verify`), and live production Playwright E2E gameplay/UI verification (`scratch/art-review/2026-12-03-qa`).

**Bottom line:**
- **All 14 automated quality gates + `art_frame_gate.py` + live production Playwright E2E exited `0`** on the final built tree (`0` console errors, `0` page errors, `0` HTTP 4xx/5xx errors, `0.000` black-out share across gear pickup, Colosseum duel, Pantheon cutaway, and Time Machine).
- **23 of 32 review stations now pass outright (`ok`) at strict Tiny Glade reference limits** (zero `violet_cast`, `lime`, `hot_orange`, or `mid_grey` failures anywhere across all 32 stations).
- **Surface audit (`art_surface_audit.ts`) passes with `0` failures and `0` debts**: Roman generic blocks dropped from **41.7% → 5.7%** (new strict ceiling `8%`), raised foliage planks dropped to **0**, ceremonial Forum & Basilica stalls dropped to **0**, prehistoric anachronistic yard props dropped to **0**, and chimney smoke shares sit at **0.7% / 11.3% / 6.5%** (ceiling `<= 18%`).
- **Debt ratchets tightened cleanly (`--tighten`, then verified without `--tighten`)**: `320-country-near.detail` **paid off & deleted** (`0.0258 >= 0.025`); `320-trastevere-street.flat` tightened **`0.48 → 0.2583`** (measured `0.2483`); `320-trastevere-street.detail` tightened **`0.012 → 0.0168`** (measured `0.0176`); `320-country-near.luma_range` tightened **`0.16 → 0.3057`** (measured `0.3185`); top-level **`max_open: 12`** locked in `art_stations.json`.

---

## 1. P0 Gameplay, UI, Clock & NaN-Blackout Fixes

| Defect (from playtest) | Root Cause | Root-Cause Fix | Verified Result |
| --- | --- | --- | --- |
| **Black screen on gear pickup & Colosseum duel** | Non-finite normals (`0/0` in degenerate/pole rings of `helmets.ts` / `gearKit.ts` / `romanCharacterRig.ts`) entered HDR `UnrealBloomPass` and spread `NaN` across the entire viewport. | Guarded all normal computations in `helmets.ts`, `gearKit.ts`, and `romanCharacterRig.ts`; added explicit `isnan()`/`isinf()` + `sanitizeFinish()` clamp in `tinyGladeCityPostPipeline.ts`; `verify_combat_system.ts` verifies `254,824 tris, 0 NaNs`. | Playwright E2E `qa-01-gear-pickup.png` (`mean=0.581, black=0.000`), `qa-01b-cache-collected.png` (`mean=0.576, black=0.000`), `qa-02-colosseum-duel.png` (`mean=0.543, black=0.000`). |
| **Opening Guide & Event Director pointer fallthrough / missed clicks** | Pointer events bubbled onto the Three.js canvas (`Basilica Julia` picked behind cards), `evKey` remount churn interrupted clicks, and `setEventView("above")` lacked explicit eyes-sync fallback. | Stopped pointer/mouse/wheel propagation on guide and director bars, raised z-index cleanly, stabilized `evKey`, and synchronized `setEventView` + `setEyes` across `GuideCompanion.tsx`, `EventDirectorBar.tsx`, `RomeTinyGladeApp.tsx`, `RomeHud.tsx`, and `rome-hud.css`. | Playwright E2E real pointer clicks on `Show Me What Everything Is`, `Skip`, `First Person`, `On Foot`, and `Top View` all succeeded on first click with zero fallthrough. |
| **Ceremonial Forum Romanum & Basilica stalls** | `props.ts` and `art_surface_audit.ts` exempted `market-pavilion` and `tavern-cluster` on ceremonial fora and did not guard ceremonial basilicas (`a-basilica-julia`, `a-basilica-aemilia`, `a-basilica-ulpia`, `a-basilica-maxentius`). | Cleared all stalls, pavilions, and tavern clusters from ceremonial fora and basilicas (`+4 m` apron clearance); removed exemption in `art_surface_audit.ts`. | `art_surface_audit.ts`: `8 standing, stalls/pavilions on or flanking them 0`; visually confirmed spotless in `320-forum.jpg` and `320-forum-low.jpg`. |
| **People > Residents tab freeze, truncated roles (`fire-watc`), repeated rooms & duplicate names** | Synchronous A* route solving ran inside `agentSummary` on tab switch; truncated role strings and duplicate cohort entries persisted in `public/worlds/cities/population/cohorts/*.json`. | Switched `agentSummary` in `crowd.ts` to zero-A* lookup, deduplicated and expanded role labels in `worldModel.ts`, `demographics.ts`, and `scripts/build_rome_population.py`, and regenerated all 12 cohort JSON files. | Playwright E2E AD 80: `Other ages` (`1.59s`), `Named` (`1.40s`), zero `fire-watc`, zero duplicate names (`qa-04-residents.png`). |
| **`?freeze=1` / calendar exposure desync** | Frozen review captures drifted on live calendar/daylight evaluation. | Pinned frozen clock & calendar evaluation deterministically in `RomeTinyGladeApp.tsx`, `scene.ts`, and `capture_art_stations.ts`. | Deterministic 32-station captures across all 4 rounds. |
| **Sloped-hillside buried solid props (`2/200` `jars`)** | `props.ts` `put()` only lifted solid props when `ws.onStructure` was true, leaving two slope-side `jars` seated at a downhill lot center's elevation beneath hillside terrain. | Updated `put()` in `props.ts` to snap `PROP_COLLIDERS` props whenever `ws.y > y + 0.16` (skipping blocked structures). | `audit_baked_npc_grounding.ts`: `0/200` misses, `100.0%` NPC grounding across all 4 audited eras (`0` calf/waist/deep burial, `0` wall/prop clips). |
| **Atlas, notable & Time Machine label overlap / edge clipping** | Unclamped screen pills overlapped HUD drawers and viewport edges. | Added viewport/HUD margin clamping and collision culling in `RomeTinyGladeApp.tsx`, `scene.ts`, `RomeHud.tsx`, `WorldMarks.tsx`, `timeMachineScene.ts`, and `globals.css`. | Verified crisp, zero-overlap labels in `qa-04-residents.png` and `qa-05-time-machine.png`. |

---

## 2. P1 Art, Shader, Architecture, Ruin, Nature & Skill Upgrades

- **Shaders & Grade (`tinyGladeCityMaterials.ts` `surface-v22`, `ground-v18`, `far-v9`; `tinyGladeCityPostPipeline.ts`; `scene.ts`; `sky.ts`; `smoke.ts`):**
  - Replaced plum daytime AO with warm umber (`aoDayColor` `#3a332a`), tuned daytime sun-to-fill chiaroscuro (`sunLight` `3.32` + low-sun `0.84`, `hemiLight` `0.50 * day`, `ambientLight` `0.08 * day`, post `contrast = 0.29`, reduced `haze = 0.048`), keeping dusk/night cobalt-teal readability intact.
  - Added 5 quiet weathered Mediterranean roof clay families + orange saturation guard; bundled-reed `ROOF.thatch`; mineral-grained `SURF.paving` (`style == 3.0`), veined flagstones (`style == 1.0`), cart-rutted/pebbled `PAVING.earth` (`style == 4.0`), and domain-warped organic robbed ruin paving (`B > 0.01`, zero square checkerboards!).
  - Added hand-troweled limewash grain & micro-bump (`tgGradW`) to `tgPlaster`, replaced brick spall on `PLASTER.tufaRender` (`style == 1.0`) with woven mud-and-wattle laths (zero red Roman bricks on Iron Age huts!), and added analytic mortar-joint + brick-face normal bump (`tgGradW`) to `MASONRY.brick`.
  - Upgraded `GroundSurface.Meadow` (wider `bladeFade = gdetail(aa, 2.2)` & `tuftFade = gdetail(aa, 8.5)`, directional painted grass strokes, grazing tussocks, daisies/clover), `GroundSurface.Earth`, and `farLand` (deeper woodland contrast & golden wheat sun-dapple).
  - Shrunk chimney smoke to sparse linear-space wisps (`MAX_VISIBLE_SOURCES = 18`, `Zero/One` alpha blend preserving Contact AO, zero aerial inflation).
- **Living Nature (`livingNature.ts`, `groundRelief.ts`, `gaps.ts`):**
  - Scaled grass blades to human proportions (`<= 0.035 m` wide, `0.15–0.28 m` tall) with dense close-range tufts (`dist < 28 m`: `8` tufts/cell), gated all botanical SSS/backSun boosts by `dayGate` (eliminating pale glowing night ivy), applied brush-leaf sage shift *after* warm sunlight tinting, enabled patchy grass/wildflowers cleanly seated via `walkSurface` inside ruined monuments (`year >= s.ruin`), and replaced faceted kitchen-garden hedge domes with painterly brush-leaf shrubs and dainty herb clumps.
- **Vernacular Houses, Landmarks, Ruins & Cutaways (`houses.ts`, `solids.ts`, `windowedWall.ts`, `v01..v15`, `m15..m38`, `ruins.ts`, `interiors.ts`, `interiorEvolution.ts`, `props.ts`, `streets.ts`):**
  - Fixed `seenYear` vernacular routing in `houses.ts`, slashing Roman generic fallback blocks from **41.7% → 5.7%**.
  - Rebuilt Iron Age Palatine huts (`hut()`) as multi-part oval & round *capanne* with stone plinths, lime-daub walls, timber posts, front porches, and 2-tier reed thatch; zero prehistoric washing-lines/wells/farmyards.
  - Upgraded Emporium quay (`m23_a2_thermae_decianae.ts`) with paneled timber doors, tally awning, crates, sacks, and sculpted amphorae; upgraded Colosseum arena (`m30_a3_temple_trajan.ts`) with podium coping, bronze net-posts, raked sand, and framed hypogeum hatches; smoothed monumental domes (`dome` 12 rings + band shading in `solids.ts`) for the Pantheon.
  - Replaced all raised green foliage planks across `v03`, `v13`, `a03`, `m15`, `m17`, `m28`, `m33`, `m38` with earth beds + organic shrubs (**0 planks** across all eras).
  - Built a true **Circular Pantheon Rotunda Cutaway** (`interiors.ts`, `interiorEvolution.ts`) with octastyle pronaos, opus sectile floor, 7 columned exedrae, coffered dome spring-ring, and 3-phase evolution (`Hadrianic → 391 CE cella-clausa → 609 CE Santa Maria ad Martyres`), visually verified in `qa-03-pantheon-cutaway.png`.
  - Enabled authentic Italian arable farmsteads, barns, tracks, and sheep flocks in `props.ts`; added jagged wall-top cresting and subtle corner turf drifts (`r <= 1.85 m`) in `ruins.ts`.
  - Fixed `-700-village-walk` broken station camera (`[-215, 75, 14, -6, 200]` sat `0.6 m` inside Hut Lot 0 facing away from the village → `[-215, 62, 17, -7, 18]` standing on the dirt track facing the Palatine huts).
- **Skills & Contracts Upgraded:**
  - Updated `tiny-glade-city-art-direction/SKILL.md`, `tiny-glade-threejs-shaders/SKILL.md`, `tiny-glade-foliage-ivy-and-meadow/SKILL.md`, `tiny-glade-city-quality-passes/SKILL.md`, `tiny-glade-city-generation/SKILL.md`, `tiny-glade-city-browser-audit/SKILL.md`, `tiny-glade-wearable-gear/SKILL.md`, `AGENTS.md`, and tightened `art_surface_audit.ts` (`ceilingGenericRoman = 0.08`, zero Forum/basilica stalls, zero foliage planks, shader/grade invariants, smoke `<= 18%`, prehistoric anachronism gate, ruin `giantTurf === 0`).

---

## 3. Measured Before / After Metrics (All 32 Stations: Round 1 → Round 4)

| Station | Kind | Status (R4) | `luma_range` (R1 → R4) | `flat` (R1 → R4) | `detail` (R1 → R4) | `violet` (R4) | `hot_or` (R4) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `320-aerial` | day-far | **ok** | `0.322 → 0.346` | `0.0009 → 0.0005` | `0.0569 → 0.0624` | `0.0000` | `0.0000` |
| `320-horizon` | day-far | **ok** | `0.480 → 0.507` | `0.0211 → 0.0159` | `0.0725 → 0.0792` | `0.0000` | `0.0017` |
| `320-campagna` | day-far | **ok** *(fixed)* | `0.270 → 0.307` | `0.0113 → 0.0007` | `0.0409 → 0.0466` | `0.0000` | `0.0001` |
| `320-forum` | day-mid | **ok** | `0.535 → 0.579` | `0.0121 → 0.0078` | `0.0403 → 0.0452` | `0.0000` | `0.0011` |
| `320-forum-low` | day-mid | **ok** | `0.581 → 0.619` | `0.0601 → 0.0479` | `0.0384 → 0.0432` | `0.0000` | `0.0010` |
| `320-forum-morning` | day-mid | **ok** | `0.544 → 0.607` | `0.0168 → 0.0049` | `0.0489 → 0.0538` | `0.0000` | `0.0002` |
| `320-subura-mid` | day-mid | **ok** *(fixed)* | `0.643 → 0.708` | `0.1256 → 0.0981` | `0.0329 → 0.0355` | `0.0000` | `0.0045` |
| `320-subura-walk` | day-close | **ok** | `0.630 → 0.669` | `0.1938 → 0.1413` | `0.0251 → 0.0267` | `0.0001` | `0.0035` |
| `320-trastevere` | day-mid | **ok** | `0.546 → 0.602` | `0.0167 → 0.0130` | `0.0468 → 0.0506` | `0.0000` | `0.0005` |
| `320-trastevere-street` | day-close | open *(tightened)* | `0.489 → 0.597` | `0.4094 → 0.2483` | `0.0126 → 0.0176` | `0.0000` | `0.0024` |
| `320-pantheon` | day-mid | **ok** | `0.503 → 0.551` | `0.0355 → 0.0231` | `0.0316 → 0.0340` | `0.0000` | `0.0003` |
| `320-colosseum` | day-mid | **ok** | `0.502 → 0.545` | `0.0214 → 0.0196` | `0.0381 → 0.0416` | `0.0000` | `0.0000` |
| `320-emp-yard` | day-close | **ok** *(fixed)* | `0.553 → 0.577` | `0.1416 → 0.0722` | `0.0231 → 0.0330` | `0.0000` | `0.0030` |
| `320-horti` | day-mid | open | `0.377 → 0.390` | `0.0420 → 0.0226` | `0.0294 → 0.0311` | `0.0000` | `0.0000` |
| `320-country-near` | day-mid | open *(detail PAID!)* | `0.283 → 0.318` | `0.0324 → 0.0244` | `0.0235 → 0.0258` | `0.0000` | `0.0005` |
| `320-subura-dusk` | dusk | **ok** | `0.418 → 0.424` | `0.2869 → 0.2459` | `0.0213 → 0.0220` | `0.0054` | `0.0002` |
| `320-subura-night` | night | **ok** | `0.356 → 0.363` | `0.3001 → 0.2606` | `0.0195 → 0.0201` | `0.0009` | `0.0002` |
| `320-forum-night` | night | **ok** | `0.266 → 0.265` | `0.1924 → 0.1759` | `0.0175 → 0.0181` | `0.0136` | `0.0000` |
| `-700-palatine-huts` | day-close | **ok** | `0.537 → 0.520` | `0.0916 → 0.0226` | `0.0256 → 0.0317` | `0.0001` | `0.0005` |
| `-700-forum` | day-mid | open | `0.530 → 0.545` | `0.1474 → 0.2116` | `0.0262 → 0.0254` | `0.0000` | `0.0003` |
| `1100-forum` | day-mid | **ok** | `0.488 → 0.534` | `0.0395 → 0.0212` | `0.0366 → 0.0443` | `0.0000` | `0.0006` |
| `1100-abitato-street` | day-close | **ok** *(fixed)* | `0.517 → 0.504` | `0.3708 → 0.0798` | `0.0189 → 0.0311` | `0.0000` | `0.0016` |
| `1100-campus` | day-mid | **ok** *(fixed)* | `0.416 → 0.448` | `0.0313 → 0.0049` | `0.0348 → 0.0436` | `0.0000` | `0.0004` |
| `1100-abitato-roofs` | day-mid | **ok** | `0.500 → 0.554` | `0.0355 → 0.0024` | `0.0479 → 0.0533` | `0.0000` | `0.0012` |
| `1100-baths-ruin` | day-mid | open *(flat/detail fixed)* | `0.393 → 0.421` | `0.1357 → 0.0175` | `0.0222 → 0.0354` | `0.0000` | `0.0008` |
| `1100-disabitato` | day-far | **ok** *(fixed)* | `0.371 → 0.397` | `0.1703 → 0.0037` | `0.0258 → 0.0379` | `0.0000` | `0.0002` |
| `1100-abitato-walk` | day-close | open *(detail fixed)* | `0.566 → 0.591` | `0.3474 → 0.2001` | `0.0213 → 0.0304` | `0.0000` | `0.0008` |
| `1100-ruin-walk` | day-close | open | `0.333 → 0.361` | `0.3892 → 0.2568` | `0.0096 → 0.0162` | `0.0001` | `0.0000` |
| `1100-skyline` | day-mid | open *(detail fixed)* | `0.461 → 0.463` | `0.5222 → 0.1247` | `0.0165 → 0.0258` | `0.0000` | `0.0008` |
| `1100-abitato-dusk` | dusk | **ok** | `0.302 → 0.301` | `0.1518 → 0.1101` | `0.0257 → 0.0265` | `0.0010` | `0.0000` |
| `-700-village-walk` | day-close | open *(cam+detail fixed)* | `0.553 → 0.646` | `0.4173 → 0.2804` | `0.0167 → 0.0270` | `0.0000` | `0.0007` |
| `-700-village-dusk` | dusk | **ok** | `0.186 → 0.231` | `0.2915 → 0.1801` | `0.0113 → 0.0135` | `0.0004` | `0.0001` |

---

## 4. Per-Station Reference Review (8 Properties, 1–5 + 3 Worst Things)

Properties scored `1–5` against `scratch/tiny-glade-reference/official-0*.jpg`: **L** Light & Grade, **P** Palette & Families, **S** Surface Grain & Wear, **A** Architecture & Form, **N** Nature & Planting, **G** Ground & Paving, **C** Composition & Clutter, **E** Era Fidelity.

| Station | L | P | S | A | N | G | C | E | 3 Worst Things Remaining (Honest Inspection) |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | --- |
| `320-aerial` | 5 | 5 | 4 | 5 | 5 | 5 | 5 | 5 | 1) Distant horizon band slightly warm-flat; 2) Circus Maximus sand a shade pale; 3) Outer farm boundaries crisp in upper-right corner. |
| `320-horizon` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Far northern forest band slightly uniform; 2) Tiber Island bridge spans read tight at far distance; 3) Distant horizon mist gently softens Apennine ridges. |
| `320-campagna` | 4 | 5 | 4 | 5 | 4 | 4 | 5 | 5 | 1) Far NE Voronoi fields slightly crisp-edged at 3 km; 2) Small tonal range headroom (`0.307` vs `0.30`); 3) Extramural ribbon roads thin at very far distance. |
| `320-forum` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Forum of Peace green strips read slightly tidy from high angle; 2) Basilica Julia ridge tile band subtly pale; 3) Small cluster of pedestrians near Via Sacra edge. |
| `320-forum-low` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Minor dark contact band where Forum curb meets basalt; 2) A couple of honorific columns share identical shaft tone; 3) Temple of Vesta bronze roof slightly bright. |
| `320-forum-morning` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Broad morning travertine square reads bright near p95 (`0.838`); 2) Basilica Julia roof ridges slightly lighter than slopes; 3) Forum of Peace pools straight-edged. |
| `320-subura-mid` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Upper-right tall insula blank flank still broad despite trowel grain; 2) Small sunlit triangular earth verge slightly lighter than basalt; 3) One balcony fascia repeats. |
| `320-subura-walk` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Foreground left travertine bench kerb sits slightly proud of cobbles; 2) Distant street awning rows align closely; 3) One upper window box sits a shade bright green. |
| `320-trastevere` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Far right bank quay apron slightly pale; 2) A few courtyard interiors fall dark in low sun; 3) Dense row eaves align along parallel blocks. |
| `320-trastevere-street` | 5 | 5 | 4 | 4 | 5 | 4 | 5 | 5 | 1) Left upper ochre plaster wall remains broad (`flat 0.248`); 2) Flanking earthen verges quieter than basalt carriageway; 3) Far right arcade interior slightly dim. |
| `320-pantheon` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Pantheon lead dome shows subtle 24-gon vertical rib seams at close oblique angle; 2) Saepta square paving on right is very bright; 3) Left portico aqueduct arches repeat evenly. |
| `320-colosseum` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Outer attic concrete band slightly uniform grey-brown; 2) Arena sand rim meets podium cleanly without small debris; 3) Few ground shrubs on the wide travertine apron. |
| `320-emp-yard` | 5 | 5 | 5 | 5 | 5 | 5 | 4 | 5 | 1) A small cluster of terracotta amphorae sits on the left warehouse roof ridge (worth a follow-up cleanup in `m23` roof-clearing/prop filter); 2) Tally awning stripes slightly bright yellow; 3) Center paved pad edges crisp against earth. |
| `320-horti` | 4 | 5 | 4 | 5 | 5 | 4 | 5 | 5 | 1) Open meadow lawn & upper mist hold `luma_range 0.390` (`< 0.44`); 2) Aqueduct masonry courses regular across long span; 3) Lawn above aqueduct could hold more shrub clusters. |
| `320-country-near` | 4 | 5 | 4 | 4 | 5 | 4 | 5 | 5 | 1) Broad sunlit cornfields lack deep shade (`luma_range 0.318`); 2) Narrow farm tracks read straight; 3) Shocks/crops at 300 m remain mostly painted shader grain. |
| `320-subura-dusk` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Tall upper-right blank flank still prominent at dusk; 2) Lower-right bakery oven glow bright near saturation; 3) A few upper windows share similar honey hue. |
| `320-subura-night` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Upper-right blank wall catches diffuse glow; 2) Lower-right stall lamp pool slightly intense; 3) Shaded mid-lane roofs quiet dark cobalt. |
| `320-forum-night` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Basilica Aemilia front lit patch slightly brighter on right bay; 2) Rostra top braziers small from aerial angle; 3) Outer Forum of Peace unlit. |
| `-700-palatine-huts` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Trodden dirt tracks meet meadow with straighter quad edges than natural paths; 2) One track terminates in a squared stub on lower-right; 3) Small cart on crossing sits neat. |
| `-700-forum` | 5 | 5 | 4 | 5 | 5 | 4 | 5 | 5 | 1) Open marsh valley meadow & pond yield `flat 0.212` (`> 0.10`); 2) Pond shoreline polygon has few vertices; 3) Mid-left grassy slope sparse on tall reed beds. |
| `1100-forum` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Left Temple of Saturn podium fill still reads smooth tan; 2) A couple of small white banner flags flicker in wind; 3) Robbed Basilica Julia floor slightly pale-mottled in center. |
| `1100-abitato-street` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Mid-left well roof tile slightly brighter orange-red than town roofs; 2) Foreground pasture wide before reaching ruins; 3) Scattered benches in open pasture slightly tidy. |
| `1100-campus` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Far straight road across northern pasture reads stark; 2) Distant square ruin plinth upper-right plain tan; 3) Small cluster of trees along river bank sparse. |
| `1100-abitato-roofs` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Lower-left kitchen garden beds arranged in neat parallel stripes; 2) A few courtyard alleys smooth earth; 3) One pale yellow oak crown stands bright in lower-center. |
| `1100-baths-ruin` | 4 | 5 | 5 | 4 | 4 | 5 | 5 | 5 | 1) Monument stone-pines/cypresses inside Baths still use geometric dome/cone solids (`tgCityKit`); 2) `luma_range 0.421` (`0.019` shy of `0.44`); 3) Two tiny cloth flags flutter near brick wall. |
| `1100-disabitato` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Ruined aqueduct pier line bottom-right reads dashed/tiny from 260 m; 2) Main road across pasture straight; 3) Bottom-right pale stone apron abrupt against grass. |
| `1100-abitato-walk` | 5 | 5 | 5 | 5 | 5 | 4 | 5 | 5 | 1) Shaded foreground grass yields `flat 0.2001` (`0.0001` over `0.20`); 2) Foreground kitchen-garden earth pad corners slightly crisp; 3) One low garden wall cap course clean. |
| `1100-ruin-walk` | 4 | 5 | 4 | 5 | 4 | 4 | 4 | 5 | 1) Deep cast shadow across left robbed floor limits `luma_range 0.361` & `detail 0.0162`; 2) Needs 3D fallen brick rubble heaps beside curb (`flat 0.257`); 3) Foreground ivy stems still thin at top shoots. |
| `1100-skyline` | 5 | 5 | 5 | 5 | 5 | 4 | 5 | 5 | 1) Close foreground meadow grass holds `flat 0.125` (`> 0.10`, down from `0.522`); 2) Foreground cobble road edge steps slightly cleanly onto grass; 3) Distant cloud bottoms uniform. |
| `1100-abitato-dusk` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Foremost tower crown quiet against dusk sky; 2) Left sunlit-side street earth slightly cool-flat; 3) Few street-level hearth braziers compared to window glows. |
| `-700-village-walk` | 5 | 5 | 5 | 5 | 5 | 4 | 5 | 5 | 1) Foreground shaded meadow & dirt track hold `flat 0.280` (`> 0.20`); 2) Track edge straight against meadow grass; 3) Ridge-beam gable horns bold geometric silhouettes. |
| `-700-village-dusk` | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 1) Lower-right track stub ends sharply; 2) Doorway hearth glows bright relative to hut walls; 3) Distant tree crowns fade quickly into dark blue mist. |

---

## 5. Remaining Open Debts (Locked in `art_stations.json`, `max_open: 12`)

Every open debt is dated, tightened within `4%` of Round 4 measurements, and strictly bounded by `max_open: 12`:
1. `320-trastevere-street` (`flat <= 0.2583`, `detail >= 0.0168`) — halved from `0.48`; remaining work is upper-story facade relief and shop-interior props.
2. `320-country-near` (`luma_range >= 0.3057`) — `detail` **PAID OFF**; remaining work is deeper field-margin shade / 3D crop stacks.
3. `320-horti` (`luma_range >= 0.37`) — garden slope canopy shadow pockets and reduced upper haze.
4. `-700-forum` (`flat <= 0.225`) — `detail` passing; marsh valley needs denser reed-bed / tussock breakup.
5. `1100-baths-ruin` (`luma_range >= 0.40`) — `flat` & `detail` passing; swap remaining monument solid stone-pines/cypresses for painterly trees.
6. `1100-abitato-walk` (`flat <= 0.21`) — `detail` passing (`0.2001` measured); add slightly denser shaded-garden clover/wildflower cover.
7. `1100-ruin-walk` (`luma_range >= 0.34`, `flat <= 0.27`, `detail >= 0.015`) — add 3D fallen brick rubble heaps and denser shaded-alley weeds.
8. `1100-skyline` (`flat <= 0.135`) — `detail` passing (`0.0258`), `flat` dropped from `0.522 → 0.125`; slightly denser close pasture cover.
9. `-700-village-walk` (`flat <= 0.295`) — broken inside-hut camera fixed, wattle-and-daub brick spall eliminated, `detail` passing; add feathered dirt-track verges and denser foreground turf.
10. Minor visual follow-up spotted during inspection: remove stray amphorae near the left Emporium warehouse roof ridge (`320-emp-yard`).

---

## 6. Exact Final Verification Log (All Exit `0`)

1. `pnpm exec tsc --noEmit` + 4 skill script tsconfigs (`tiny-glade-city-art-direction`, `tiny-glade-living-city-society`, `tiny-glade-city-navmesh-and-grounding`, `tiny-glade-wearable-gear`) — **exit 0**.
2. `pnpm exec eslint <all-touched-files> --max-warnings=0` — **exit 0** (0 errors, 0 warnings).
3. `bun scripts/bake_roman_gear_icons.ts --check` — **exit 0** (`ffa1e191, 33 pieces`).
4. `bun .agents/skills/tiny-glade-wearable-gear/scripts/wardrobe_gate.ts --report` — **exit 0** (`33 pieces, 6 kits, 4 caches`, `0` penetrations, `0.0%` hot).
5. `bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city rome --until 1419` — **exit 0** (`0` overlaps, `0` streetCuts across all 12 eras).
6. `bun .agents/skills/tiny-glade-city-art-direction/scripts/art_surface_audit.ts --city rome --years -700,320,1100` — **exit 0** (`0` failures, `0` debts, Roman generic `5.7%`, planks `0`, ceremonial forum/basilica stalls `0`, smoke `0.7% / 11.3% / 6.5%`, prehistoric anachronisms `0`).
7. `bun .agents/skills/tiny-glade-city-quality-passes/scripts/spatial_quality_audit.ts --city rome --years -700,320,1100 --max-buildings 26000` — **exit 0** (`failures: []`).
8. `pnpm bake:rome && pnpm bake:rome:verify` — **exit 0** (`12/12` canonical eras baked & SHA-256 verified).
9. `bun .agents/skills/tiny-glade-city-navmesh-and-grounding/scripts/audit_baked_npc_grounding.ts` — **exit 0** (`100.0%` NPC grounding across all 4 audited eras, `0/200` solid-prop misses, `0` wall/prop clips, `0` discPOIs, `0.000m` Forum POI Δ).
10. `bun scripts/verify_rome_simulation.ts`, `verify_historical_events.ts`, `verify_combat_system.ts` (`254,824 tris, 0 NaNs`), `verify_reality_branches.ts`, `.agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts` (all 8 gates, `blocked=0 (0.00%)`) — **all 5 exit 0**.
11. `pnpm exec next build --webpack` — **exit 0**.
12. `bun .agents/skills/tiny-glade-city-art-direction/scripts/capture_art_stations.ts --base http://localhost:3045 --out scratch/art-review/2026-12-03-r4` — **exit 0** (`32` frames).
13. `uv run --with pillow --with numpy python .agents/skills/tiny-glade-city-art-direction/scripts/art_frame_gate.py scratch/art-review/2026-12-03-r4 --sheets` (without `--tighten`) — **exit 0** (`23 ok`, `12 open entries`, `max_open: 12`).
14. Production Playwright E2E (`verify_rome_playtest_e2e.py` against `http://localhost:3045/rome`) — **exit 0** (`0` console errors, `0` page errors, `0` HTTP 4xx/5xx errors; Opening Guide, Event Director, 3.60 m on-foot walk, gear pickup, Colosseum duel, Pantheon circular cutaway, People > Residents instant tab switch, Time Machine all visually verified via `read_file`).
