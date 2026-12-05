---
name: tiny-glade-city-atlas-and-stories
description: Design and build a historically grounded, time-evolving Urban Atlas and canonical narrative layer where every merging village, guild quarter, protected park, street, building, and floor-by-floor room carries an era-accurate identity, synchronized trade/interior evolution, plain-language room role badges, and decluttered 3D labels. Use when authoring city zones, trades, stories, interiors, labels, or click-anywhere world inspection.
---

# Tiny Glade Urban Atlas & Canonical City Stories

Every square meter of a historical city must know **what it is in the active year**, **what preceded it**, and **what happens inside every street, building, and room** — with zero cross-era anachronisms.

## 1. Multi-Nucleus Origin & Synoecism Architecture

Historical cities rarely expand as a uniform circle from one point. Model early urban growth as **independent nuclei merging organically** (`category: 'village_pagus'` with `mergedFrom[]`):

- **Origin villages**: Hilltop hamlets, river fords, bridgeheads, sanctuary settlements, or clay-pit/fisherman camps separated by marshes, walls, or burial grounds (e.g., Rome's Palatine/Germalus, Quirinal, Velia, Oppius/Cispius, Aventine, Capitolium; London's Lundenwic & Londinium; Kyoto's shrine/market wards; Tenochtitlan's island *calpulli*).
- **Lifecycle stages (`AtlasStage`)**: Drive each zone through chronological `phases[]`:
  - `village` → `merging` → `urban` → `peak` → `contracted` → `medieval` (plus `parkland` for protected green zones).
  - Never overwrite a zone's past — every `AtlasPhase` carries `[from, to)`, `label`, optional historical `latinLabel`/native name, `summary`, `dominantTrades[]`, `density`, and `propPolicy`.

## 2. Zone Priority Hierarchy & Protected Greenery

When zones overlap in `resolveAtlasAt(atlas, x, z, year)`, score by `zn.priority * 1000 - dist * 0.25 - zn.radius * 0.1` and obey strict priority tiers:

| Priority | Category | Rule |
|---|---|---|
| `100` | Protected Parks, Pleasure Estates (*Horti*), Mausoleum Groves, Marshes, Cemeteries | Enforce a **`7 m` perimeter buffer** (`distToSegment < 7`). Set `isProtectedGreen = true` (strictly for urban greens — never for extramural/regional hinterland zones), `dominantTrades = []`, and `isGreenPolicy(propPolicy) === true` so commercial shops, tanneries, stalls, and workshops **never** spill across park borders. |
| `76–88` | Specialized Guild Quarters, Markets, Ports, Ceremonial Forums, Military Garrisons | Govern ground-floor trades via `pickAtlasTradeAt` (weighted ~45% primary / ~30% secondary / ~25% supporting trade) and contextual street props via `PropPolicy`. |
| `58–72` | Regional Hinterland Cartographic Zones (`nearby_city: 72`, `forest_region: 66`, `suburb_village: 62`, `farm_region: 58`, `consular_road: 52`, `river_hill: 42`) | Authored in `campagna.ts` (`buildCampagnaAtlasZones`) with era-evolving `phases[]` (`ph.label` shifts cleanly from prehistoric woodlands/clearings → classical *suburbium*/vineyards/grain plains → medieval *borghi*/Agro Romano pastures). Never set `isProtectedGreen = true`. |
| `55–74` | Archaic Hilltop / River Villages (`village_pagus`) | Show multi-century transformation from early hamlet to classical quarter to medieval hill/monastery. |
| `48` | Intra-Mural Suburban Villa & Orchard Belts | Active only during classical peak windows (e.g., `23–550 CE` in Rome), never in post-collapse eras. |
| `32` | Plan Districts (`dist:<id>`) | Low-priority fallback backdrop so every urban point resolves to a meaningful historical zone. |

## 3. Era-Aware Naming & Zero-Anachronism Rules

Anachronisms break immersion immediately when users scrub timelines. Gate **every** street prefix, street story, building kind, room label, and floating label on active `culture` and `year`:

| Era / Culture | Street Names & Traffic | Building Types (`houseKind`) | Ground-Floor Shops & Rooms | Strictly Forbidden Anachronisms |
|---|---|---|---|---|
| **Prehistoric / Founding** (e.g., `< -625`) | Footpaths, ridge tracks, dirt paths (`Semita`, village tracks) — livestock, carts, foot traffic | `hut` (wattle-and-daub family hut, thatch roof) | `hut_hearth` (`Family Hearth Room`), granary/storage pit | Never say *"striped shop awnings"*, *"paved basalt avenues"*, *"multi-storey insula"*, *"Domus"*, or *"glass windows"* |
| **Classical / Imperial** (e.g., `-625..550`) | Consular *viae*, *clivi*, guild *vici* — basalt/stone paving, night wagons, porticoes | `insula` (`>= 3` floors), `domus` (wealth `> 0.65`), `house` / `taberna` | Trade-matched Latin *tabernae*, *officinae*, *pistrina*, *atrium*, *triclinium*, *cenaculum* | Never use medieval *botteghe*, castle keeps, or modern apartment terms |
| **Post-Collapse / Medieval** (e.g., `>= 550`) | Narrow alleys, *vie*, *borghi*, guild lanes — pack mules, pilgrims, towers | `tower house` (`>= 4` floors), `house` (never classical `Insula` or `Domus`) | Medieval trades (*fornaio*, *fabbro*, *osteria*, *speziale*, *bottega*), timber-beamed *sala* & storage cellars | Never label a `1100 CE` building *"4-storey Insula"* or *"Patrician Domus"* |

**Do:** Derive close-up floating building labels (`projectAtlasLabels` step 4) from `houseKind(culture, floors, wealth)` — never hardcode `floors >= 3 ? 'Insula' : 'Domus'`.  
**Do:** Prefer `ph.latinLabel` on multi-phase zones (`zn.phases.length > 1`) and gate era-specific synthetic street names (e.g., never emit `Porticus Margaritaria` before `27 BCE`; use `SYNTHETIC_MEDIEVAL_LANE_PREFIX` and medieval clearings at `>= 600 CE`).  
**Do:** Gate `buildCanonicalStreetStory` by active `eraYear`/`stage`, keep `AtlasStreet.summary` concise and distinct from `zone.phase.summary` (zero verbatim paragraph duplication), and map all trade IDs through `formatTradeLabel` / `formatTradePlural` so raw internal/Latin IDs (`pistrinum`, `fullonica`, `faber`) never leak into prose or UI pills.

## 4. Canonical Street, Building & Floor-by-Floor Room Stories

Every narrative must be deterministic, historically grounded, and synchronized across the 3D scene, inspector card, cutaway rooms, and live economy:

### A. Offline-Baked Canonical Narratives
- Build `AtlasStreet.story` (`buildCanonicalStreetStory`) during `enrichAtlasStreetsAndClearings` and `lots.story[i]` (`buildCanonicalLotStory`) during `generateCity()`, then persist both inside `era.meta.json` during offline baking.
- Every visitor and session reads the **exact same curated story** for every street, shop, and house.

### B. Synchronized Ground-Floor Trade, Keeper & Interior Rooms
1. **Dedicated prehistoric & non-shop interiors**: Prehistoric huts (`culture === 'prehistoric'`) build a dedicated `buildHutFloor()` (`hut_hearth` + `hut_storage`) — never a classical *Taberna* or upstairs *Cenaculum*. Pure residential *domus* and medieval houses use era-accurate domestic plans (`Forno`/`Osteria`/`Bottega`/`Sala`/`Cucina`/`Cantina`/`Scala` at `>= 600 CE`).
2. **Strict active-era trade synchronization**: In `evolveLotShopRoom()`, always lock the segment containing the active `year` to `baseKind` (mapped from `tradeIn(...)` via `tradeToRoomKind(...)`). Historical earlier/later segments in `purposeHistory` may evolve across pivots, but the active year's Floor 1 room, building title, keeper occupation, and shop ledger must match 100%.
3. **Multi-century interior evolution (`interiorEvolution.ts`)**:
   - Re-evaluate room purpose across historical epoch buckets (`interiorEpochBucket`): e.g., temples (`cella_templi` → 391 CE `cella-clausa` → 527/609 CE Christian `presbyterium`), Roman baths (heated `caldarium` → 537 CE dry vaults `sicca`), upper tenement flats (`cenaculum` → 420 CE vacated storage `cella_deserta`), and medieval re-occupation.
   - Run `validateRomanInterior(interior)` on every lot and monument blueprint (`0` errors, solid budget `<= 650` standard / `<= 900` baths, all 7 activity anchors inside real room bounds).
4. **Monument-specific cutaway geometry & sloped-terrain plinths (`interiors.ts` + `interiorEvolution.ts`)**:
   - Iconic non-rectangular monuments MUST NOT fall back to a generic 5-room rectangle. Build dedicated architectural cutaways matching the monument's real plan — for example, Hadrian's Pantheon (`"round_temple"`, `a4-pantheon`) builds an octastyle *pronaos*, circular rotunda with *opus sectile* marble floor, 7 columned exedrae, a cutaway coffered dome spring-ring, and an open oculus focus — and synchronize room `id`/`name` strings with `interiorEvolution.ts` transitions (`391 CE cella-clausa`, `609 CE Santa Maria ad Martyres`, verified by `verify_rome_simulation.ts`).
   - **Zero hillside terrain poking through cutaway ground floors**: Sample 9 points across the rotated lot/site footprint (`footprintGround()`), elevate `floorY = min(cy + 2.2, maxFootprintY + 0.08)`, and add a grounded stone foundation plinth skirt under Floor 0 so sloped Rome hills (Subura, Palatine, Aventine, Abitato) never clip through floor tiles or rugs.
   - **Accurate medieval canonical hours (`worldModel.ts`)**: Use `"Nones"` (not `"None"`, which reads like a null/missing string in the top-right clock!) for the ninth canonical hour (`15:00`) in medieval eras.

### C. Plain-Language Room Role Pills, Rich Vignette Pools & Clear UI Counts
Every room returned by `places.lot(...)` and `projectInteriorRoomLabels(...)` must pair its historical name with a **plain-language role badge** (`role`) and a vivid lived-in story (`story`) from `roomRoleAndStory(..., { culture, year })`:
- **Complete `ROOM_ROLE_MAP` + `MEDIEVAL_ROOM_ROLE_MAP` coverage**: Cover every emitted `kind` explicitly — domestic (`stairs`/`scalae` → `Stairs & Landing`, `hut_hearth` → `Family Hearth Room`, `hut_storage` → `Grain & Loom Alcove`, `store`/`cella` → `Storeroom & Pantry`), Christian ecclesiastical (`navis` → `Basilica Nave`, `narthex` → `Church Entrance Porch`, `baptisterium` → `Baptistery & Chapel`, `diaconicon` → `Vestry & Charity Pantry`, `presbyterium` → `Church Sanctuary & Altar`), civic (`pronaos`, `porticus`, `tribunal`, `rostra`, `tabularium`), and military/medieval fortress overrides (`>= 600 CE`: `principia` → `Garrison Command Hall` / *Sala del Capitano*, `contubernium` → `Medieval Guardroom` / *Corpo di Guardia*, `armamentarium` → `Armory & Weapons Vault` / *Camera d'Armi*, `valetudinarium` → `Garrison Pantry & Cistern` / *Dispensa*) — so neither raw codes nor classical legionary copy ever leak into Christian churches or medieval fortresses. Watch for duplicate keys in `ROOM_ROLE_MAP` (TS1117), and use 1-based floor fallback (`Floor ${floorIndex + 1} Room`, never 0-based).
- **Anti-repetition vignette pools**: Common multi-instance rooms (`cenaculum`, `cubiculum`, `culina`, `taberna`, `hut_hearth`) must carry **4–8 distinct stories** keyed by `hashString(lot + floor + roomId + year)` so an 8-flat tenement never repeats the same 2 blurbs.
- **Unambiguous cutaway header**: Display `N rooms · M visiting now` rather than `0 live inside` (which contradicts resident counts listed on the building card).

### D. Living Multi-Generational Residents & Social Coherence (`demographics.ts`)
- Bind household and crowd slots to stable `gens`/clan dynasty buckets independent of `year`, so scrubbing forward +10 years ages the **exact same citizen** (`age = year - birthYear`), and crossing `deathYear` hands the home or workshop smoothly to their living child or next generation.
- **Social-tier & grammatical guards**: Reject senatorial/consular/curule magistrate occupations (`/consul|senator|magistrat|patrician/i` and `status === 'elite'`) from plebeian/commoner/shop tenement slots, capitalize section headings (`The household`), and normalize Latin gender declension on cohort names (`-ia` → `-ius` for male *tria nomina* across citizens and relatives).

## 5. Distance-Adaptive Deduplicated Labels & Click-Anywhere Inspector

In `src/worlds/cities/engine/scene.ts` (`projectAtlasLabels`) and `timeMachineScene.ts` (`projectLabels`):
1. **HUD keep-out margins & viewport clamping across all overlays**: Reject or clamp projected screen-space labels — across Atlas labels (`scene.ts`), Notable/World marks (`WorldMarks.tsx`, `RomeHud.tsx`, `RomeTinyGladeApp.tsx`), and Time Machine pills (`timeMachineScene.ts`) — away from open side drawers, top-left/top-right HUD chrome cards, bottom docks, and viewport edges (`sx ∈ [96, width - 96]`, `sy ∈ [108, height - 196]` with `sy >= 92` allowed for horizon `nearby_city` badges), explicitly accounting for **pill half-widths** (e.g., `sx < 455 && sy < 410` and `sx > viewW - 475 && sy < 410` in Time Machine) so no pill clips off-screen or collides with open panels.
2. **Altitude-tiered & far-back cartographic reveal**:
   - **Far-back regional view (`camAlt >= 900 m || camRadial > 2200 m`)**: Project all 6 regional atlas categories (`nearby_city`, `suburb_village`, `forest_region`, `farm_region`, `consular_road`, `river_hill`) using `romanCampagnaHeightAt` (or far terrain elevation) outside `Ground` bounds, render era-accurate `ph.label` (zero prehistoric vineyard/farmland anachronisms!), boost regional `sortScore`, and enforce balanced category quotas (`urban <= 4`, `village <= 5`, `city <= 5`, `forest <= 4`, `region <= 3`, `road <= 4`) so forests, farming plains, extramural villages, consular roads, and nearby cities all appear together without clutter.
   - Zones & major landmarks: visible from overview (`distCam <= max(900, camAlt * 3.4)`), hiding low-priority district backdrops (`priority < 50`) when close (`camAlt < 210 m`).
   - Named historical streets & guild vici: `camAlt < 680 m` (unnamed lanes only `< 165 m`, prehistoric tracks `< 120 m`).
   - Piazzas, market courts, quay yards, park glades: `camAlt < 560 m` (minor courtyards `< 195 m`, monument aprons `< 130 m`).
   - Individual buildings & shops: `camAlt < 135 m` and `distCam <= 145 m`.
3. **Declutter, right-drawer clearance & multilingual synonym deduplication**:
   - Sort descending by `sortScore`, cap at **24** (far-back) / **22** (city) visible labels, reject any label within `196 × 44 px` (`148 × 36 px` for road shields) of an accepted higher-priority label, deduplicate exact names per kind (`seenNames`) AND co-located multilingual monument synonyms (e.g., `Colosseum` + `Colosseo` within `190 m` so a site pill and medieval zone pill never stack on the same monument), and widen interior room-label `rightBound` (`rightInset + 148`) so cutaway labels never touch the right-hand Interior Drawer.
4. **Click-anywhere resolution**: `pick()` resolves in strict precedence: Resident → Building Lot (`lotAt`) → Landmark (`siteAt`) → Goods Flow → Urban Atlas ground point (`selectAtlasPoint`), so clicking any street, square, park, or hillside always opens a rich historical inspector panel.

## Additional Resources

- For TypeScript contracts, `PropPolicy` taxonomy, anti-anachronism audit tables, and non-Rome city examples (Constantinople, Kyoto, Tenochtitlan, Baghdad, Florence, London), see [references/atlas_and_story_contracts.md](references/atlas_and_story_contracts.md).
