# Art & Living-City Review: Dusk/Night Glow & Restrained NPC Lanterns (2026-12-03)

## Context & Root Causes

A dusk/night capture of Republican Rome (`150 BC`, `19:34 vigilia prima`, Forum Romanum) and a full baseline sweep across Iron Age (`-700`), Imperial (`320`), and Medieval (`1100`) dusk/night stations (`scratch/night-glow-review/r0-baseline/`) exposed four coupled defects:

| # | Finding (station) | Cause | Fix | Shows |
|---|---|---|---|---|
| 1 | **Torchlight mob at night** (`forum-150bc-dusk`, `320-forum-night`): ~80–90% of citizens in the Forum, Comitium, Lacus Curtius, and Argiletum carried bright yellow lanterns | `livingWorld.ts` `carriedPropAt()` gave `100%` of military & supply carriers and `78%` of every civilian (including standing crowds, children, escorted patrons, and both partners in conversation pairs) a `'lantern'` as soon as `isDark` flipped | Gated `carriedPropAt()` by role, posture (`walking`), social relation, era, and twilight depth: night-watch corps `45–60%`, escort retainers (*servi lanternarii*) `42–55%`, escorted patrons `0%`, conversation pairs max 1 partner (`side === -1`, `8–12%`), supply carriers `7–15%`, ordinary walkers `5%` twilight / `11%` deep night, standing plaza-goers `2–3.5%`, children `0%`; core-only emissive lantern shader in `crowd.ts` | on reload |
| 2 | **Flat cold night with zero light pools or glow** (`320-subura-night`, `320-subura-walk-night`, `320-forum-night`, `-700-village-dusk`, `1100-abitato-dusk`): lamps were unbloomed yellow pinpricks casting zero warm light onto paving or walls; Iron Age village had `warm_lights = 0.0000` | Zero dynamic `PointLight`s or world light pools; facade window emission capped below bloom threshold (`0.78 < 0.98`); `UnrealBloomPass` stayed at daytime `0.13 / 0.98`; true 3D vernacular window apertures (`#302a30`/`#302830`) were left dark `SURF.plain` | Added `CityNightGlowLayer` (`nightGlow.ts`) with 6 pooled dynamic `PointLight`s (`intensity = 0` by day), delicate jewel-sized additive glow coronas (`haloR 0.48–0.92 m`, `distGrow <= 1.55`, `Zero/One` alpha blend preserving Contact AO), slope-aligned soft Gaussian ground pools (`walkSurface.heightAt`), rising hearth/brazier embers, era-faithful Iron Age hut doorways/campfires and Medieval lane lanterns (zero lights on ruined sites `year >= site.ruin`); enabled adaptive night bloom (`0.26 / 0.54 / 0.72`, daytime unchanged); lit 3D vernacular `#302a30`/`#302830` transenna windows, `#e8a849` arcade lanterns, bakery embers, facade window sill/frame spill, and warm night water reflections (`tinyGladeCityMaterials.ts`) | on reload |
| 3 | **Lavender/violet plazas at night** (`forum-150bc-dusk` `violet_cast = 0.2518`, `320-forum-night` `violet_cast = 0.2166`) | Plum `NIGHT_GROUND` (`#2e2244`), plum `uAoColor` (`#3d3037`), warm orange `bounceLight` mixing with blue moonlight, and magenta-leaning night `shadowTone` (`0.955, 0.945, 1.085`) | Shifted night sky/ground/bounce/moonlight/AO/split-tone to clean cobalt-teal (`G > R`: `#386299` sky, `#1c3350` ground, `#2a4a70` bounce, `#182840` AO, `shadowTone = (0.895, 0.972, 1.080)`); added `violet_cast <= 0.09` gate to `dusk`/`night` in `art_frame_gate.py` | on reload |
| 4 | **Round 1 overshoot — giant white fogballs & washed-out lattices** (`r1/forum-150bc-dusk`, `r1/320-subura-night`, `r1/-700-village-dusk`) | Oversized `haloR 1.75–2.35 m` × `distGrow 2.8` coronas, un-deduplicated carried lantern stacks in crowds, and heavy night bloom (`0.46 / 0.56`) blurred window lattices and fine ground detail | Shrunk static coronas by ~65% (`0.48–0.92 m`, `distGrow <= 1.55`), spatially deduplicated carried lantern pools within `~5.3 m`, calibrated night bloom to `0.26 / 0.54 / 0.72`, sharpened dark timber diamond lattices, and calibrated cobalt moonlight (`0.68`) + night exposure (`2.38`) across Rounds 2–4 | on reload |

## Before / After Metrics (Headless Chrome Metal, 1600 × 1000)

Baseline (`r0-baseline`, production build) vs Final (`r4`, after Rounds 1–4):

| Station | Kind | `violet_cast` (r0 → r4) | `warm_lights` (r0 → r4) | `luma_p95` (r0 → r4) | `detail` (r0 → r4) | Gate |
|---|---|---:|---:|---:|---:|---|
| `forum-150bc-dusk` | dusk | `0.2518 → 0.0324` | `0.0022 → 0.0097` | `0.3829 → 0.4756` | `0.0202 → 0.0203` | **PASS** |
| `320-forum-night` | night | `0.2166 → 0.0089` | `0.0001 → 0.0016` | `0.3685 → 0.4011` | `0.0197 → 0.0188` | **PASS** |
| `320-subura-dusk` | dusk | `0.0196 → 0.0034` | `0.0106 → 0.0148` | `0.3625 → 0.4491` | `0.0156 → 0.0181` | **PASS** |
| `320-subura-night` | night | `0.0222 → 0.0061` | `0.0107 → 0.0147` | `0.3683 → 0.4554` | `0.0165 → 0.0186` | **PASS** |
| `1100-abitato-dusk` | dusk | `0.0260 → 0.0009` | `0.0101 → 0.0137` | `0.4320 → 0.4540` | `0.0228 → 0.0235` | **PASS** |
| `-700-village-dusk` | dusk | `0.0004 → 0.0002` | `0.0000 → 0.0074` | `0.2770 → 0.3241` | `0.0100 → 0.0115` | **PASS** |
| `320-subura-walk-night` *(exploratory)* | night | `0.0045 → 0.0005` | `0.0066 → 0.0068` | `0.2757 → 0.3285` | `0.0097 → 0.0090` | close-up paving shadow (`detail` 0.0090 vs 0.010) |

Daytime spot-check (`day-check`): `320-forum` measured `violet_cast=0.0000`, `lime=0.0000`, `hot_orange=0.0074`, `luma_range=0.4973`, `flat=0.0075`, `detail=0.0376` (zero daytime regression).

## Reference Review & Three Worst Things Remaining Per Station

1. **`320-subura-night` / `320-subura-dusk` (15/16 vs `official-05.jpg`):**
   - Crisp dark-timber diamond lattices on both shader facades and 3D vernacular insulae, warm pools across fitted basalt paving, warm lantern bounce on wooden carts & shutters, soft fireflies in the alley.
   - *Three worst things:* (1) a few smoke puffs in the upper center read slightly pale against dark night roofs; (2) the small dark triangular corner garden patch at bottom-center has little edge planting; (3) the far top-left skyline buildings carry simpler rectangular far-hull windows than the foreground insulae.
2. **`forum-150bc-dusk` & `320-forum-night` (14/16 vs `official-05.jpg`):**
   - Torchlight mob eliminated (~90% of crowd without lanterns); Lacus Curtius, Comitium, Curia, and Basilica Aemilia arches glow warmly against clean cobalt-blue travertine.
   - *Three worst things:* (1) `forum-150bc-dusk` still has minor cool-indigo tint (`violet_cast = 0.0324`) on the brightest moonlit travertine band; (2) crowd gathers densely into two knots around Lacus Curtius and Comitium; (3) Basilica Julia's broad unlit south colonnade in `320-forum-night` could carry subtle recessed colonnade warmth on a future pass.
3. **`-700-village-dusk` (14/16 vs `official-03.jpg`):**
   - Warm hearth light spilling from hut doorways, flickering yard campfires with rising golden embers lighting adjacent thatched cones, readable twilight trees and meadow.
   - *Three worst things:* (1) Iron Age trodden earth tracks still read smoother than the grassy yards at dusk; (2) some foreground kitchen beds read dark against the moonlit sward; (3) a few hut doorway fires land on the away-facing slope of a hut rather than directly beside the carved doorway post.
4. **`1100-abitato-dusk` (14/16 vs `official-05.jpg`):**
   - Warm patchwork of medieval windows house-by-house, warm lane/bottega lantern pools in alleys, distinct mixed-clay roofs under deep blue dusk.
   - *Three worst things:* (1) chimney smoke sprites remain slightly bright and frequent at dusk; (2) medieval narrow lanes have fewer visible hanging bracket props than classical avenues; (3) far northern pasture behind the abitato is quiet in tone.
5. **`320-subura-walk-night` (13/16 vs `official-08.jpg` — exploratory walk-night station):**
   - Warm bakery/market stall glow on the left, glowing latticed windows with wall spill overhead, street lamps receding up the lane, pedestrians walking naturally without torches.
   - *Three worst things:* (1) foreground 10 m of basalt street lies in shadow between street lamps (`detail = 0.0090`), lacking a foreground kerb lamp pool like `official-08.jpg`'s right foreground; (2) dark shop awning interiors under the right-hand portico stay deep shadow; (3) distant white plaster insulae near the horizon catch slightly bright moonlight.

## New Automated Checks Added

- `living_city_quality_gate.ts` Gate 6C: asserts `nightLanterns >= 5`, deep-night outdoor share `<= 28%`, early-twilight (`19:34`) share `<= 18%`, standing plaza share `<= 14%`, `0` child lanterns, and `0` double-lantern conversation pairs.
- `art_frame_gate.py`: added `violet_cast <= 0.09` to both `dusk` and `night` station limits (derived from `official-05.jpg`'s `0.077`).
- `art_stations.json`: added `320-forum-night` to permanently guard Forum Romanum night lighting and restrained crowds.
