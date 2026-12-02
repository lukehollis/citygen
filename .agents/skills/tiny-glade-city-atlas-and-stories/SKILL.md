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
| `100` | Protected Parks, Pleasure Estates (*Horti*), Mausoleum Groves, Marshes, Cemeteries | Enforce a **`7 m` perimeter buffer** (`distToSegment < 7`). Set `isProtectedGreen = true`, `dominantTrades = []`, and `isGreenPolicy(propPolicy) === true` so commercial shops, tanneries, stalls, and workshops **never** spill across park borders. |
| `76–88` | Specialized Guild Quarters, Markets, Ports, Ceremonial Forums, Military Garrisons | Govern ground-floor trades via `pickAtlasTradeAt` (weighted ~45% primary / ~30% secondary / ~25% supporting trade) and contextual street props via `PropPolicy`. |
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
**Do:** Gate `buildCanonicalStreetStory` and `SYNTHETIC_VICUS_PREFIX` by active era/culture so prehistoric village tracks describe beaten-earth footpaths between huts and medieval lanes describe narrow cobble/gravel lanes under overhanging timber solars.

## 4. Canonical Street, Building & Floor-by-Floor Room Stories

Every narrative must be deterministic, historically grounded, and synchronized across the 3D scene, inspector card, cutaway rooms, and live economy:

### A. Offline-Baked Canonical Narratives
- Build `AtlasStreet.story` (`buildCanonicalStreetStory`) during `enrichAtlasStreetsAndClearings` and `lots.story[i]` (`buildCanonicalLotStory`) during `generateCity()`, then persist both inside `era.meta.json` during offline baking.
- Every visitor and session reads the **exact same curated story** for every street, shop, and house.

### B. Synchronized Ground-Floor Trade, Keeper & Interior Rooms
1. **No phantom shops**: If a building has no active `trade` (e.g., pure residential *domus*, prehistoric hut, or quiet tenement), do **not** generate a commercial shop room on Floor 1 — give it domestic rooms (`hut_hearth` for prehistoric huts, `atrium`/`cubiculum`/`culina` for courtyard houses, `vestibulum`/`cenaculum`/`culina` for pure tenements).
2. **Exact trade synchronization**: When `trade` is present, map the active year's trade (`tradeIn(lots.trade[i], era.culture, year, seed)`) via `tradeToRoomKind(...)` into `evolveLotShopRoom(...)` so the building title, keeper occupation, live shop stock/ledger, and Floor 1 cutaway room kind/furnishings always match 100%.
3. **Multi-century interior evolution (`interiorEvolution.ts`)**:
   - Re-evaluate room purpose across historical epoch buckets (`interiorEpochBucket`): e.g., temples (`cella_templi` → 391 CE `cella-clausa` → 527/609 CE Christian `presbyterium`), Roman baths (heated `caldarium` → 537 CE dry vaults `sicca`), upper tenement flats (`cenaculum` → 420 CE vacated storage `cella_deserta`), and guild-coherent shop handovers (`RELATED_ROOM_KINDS`).
   - Run `validateRomanInterior(interior)` on every lot and monument blueprint (`0` errors, solid budget `<= 650` standard / `<= 900` baths, all 7 activity anchors inside real room bounds).

### C. Plain-Language Room Role Pills & Rich Vignette Pools
Every room returned by `places.lot(...)` and `projectInteriorRoomLabels(...)` must pair its historical name with a **plain-language role badge** (`role`) and a vivid lived-in story (`story`) from `roomRoleAndStory(...)`:
- **Complete `ROOM_ROLE_MAP` coverage**: Cover every emitted `kind` explicitly, including circulation and vernacular basics (`stairs` → `Stairs & Landing`, `fauces`/`vestibulum` → `Entrance Hall & Stair`, `store`/`cella` → `Storeroom & Pantry`, `culina` → `Kitchen & Hearth`, `cenaculum` → `Family Living Area`, `cubiculum` → `Family Bedroom`, `hut_hearth` → `Family Hearth Room`, `taberna` → `Artisan Shop`, plus every craft workshop and monumental hall).
- **Anti-repetition vignette pools**: Common multi-instance rooms (`cenaculum`, `cubiculum`, `taberna`, `culina`, `cella`, `hut_hearth`) must carry **4–6 distinct stories** keyed by `hashString(lot + floor + roomId + epoch)` so a 4-flat tenement floor never repeats the same 2 blurbs across every apartment.

### D. Living Multi-Generational Residents (`demographics.ts`)
- Bind household and crowd slots to stable `gens`/clan dynasty buckets independent of `year`, so scrubbing forward +10 years ages the **exact same citizen** (`age = year - birthYear`), and crossing `deathYear` hands the home or workshop smoothly to their living child or next generation.

## 5. Distance-Adaptive Deduplicated Labels & Click-Anywhere Inspector

In `src/worlds/cities/engine/scene.ts` (`projectAtlasLabels`):
1. **HUD keep-out margins**: Reject projected coordinates inside screen borders (`< 92 px` X, `< 68 px` top, `< 118 px` bottom) and top-left/top-right HUD chrome rectangles (`x < 510 && y < 104`, `x > width - 480 && y < 104`).
2. **Altitude-tiered reveal**:
   - Zones & major landmarks: visible from overview (`distCam <= max(900, camAlt * 3.4)`), hiding low-priority district backdrops (`priority < 50`) when close (`camAlt < 210 m`).
   - Named historical streets & guild vici: `camAlt < 680 m` (unnamed lanes only `< 165 m`, prehistoric tracks `< 120 m`).
   - Piazzas, market courts, quay yards, park glades: `camAlt < 560 m` (minor courtyards `< 195 m`, monument aprons `< 130 m`).
   - Individual buildings & shops: `camAlt < 135 m` and `distCam <= 145 m`.
3. **Declutter & exact-name deduplication**:
   - Sort descending by `sortScore`, cap at **22** visible labels, reject any label within `156 × 40 px` of an accepted higher-priority label, and deduplicate exact names per kind (`seenStreetOrZoneNames`) so synthetic street names (e.g., *"Semita Pagi"*) never appear 3 times on screen simultaneously.
4. **Click-anywhere resolution**: `pick()` resolves in strict precedence: Resident → Building Lot (`lotAt`) → Landmark (`siteAt`) → Goods Flow → Urban Atlas ground point (`selectAtlasPoint`), so clicking any street, square, park, or hillside always opens a rich historical inspector panel.

## Additional Resources

- For TypeScript contracts, `PropPolicy` taxonomy, anti-anachronism audit tables, and non-Rome city examples (Constantinople, Kyoto, Tenochtitlan, Baghdad, Florence, London), see [references/atlas_and_story_contracts.md](references/atlas_and_story_contracts.md).
