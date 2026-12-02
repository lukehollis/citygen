# Urban Atlas & Canonical Story Contracts

Implementation schemas, multi-city adaptation templates, and anti-anachronism checklists grounded in `src/worlds/cities/engine/urbanAtlas.ts`, `stories.ts`, `interiorEvolution.ts`, `interiors.ts`, and `places.ts`.

---

## 1. Core Data Contracts

### `AtlasZone` & `AtlasPhase`
```ts
export interface AtlasPhase {
  from: number
  to: number
  stage: 'village' | 'merging' | 'urban' | 'peak' | 'contracted' | 'medieval' | 'parkland'
  label: string
  latinLabel?: string       // Historical native/period name
  summary: string
  dominantTrades: string[]  // Empty [] for protected parks/cemeteries
  density: number
  propPolicy: PropPolicy
}

export interface AtlasZone {
  id: string
  name: string              // Use "Old Name → Later Name" for transforming nuclei; projectAtlasLabels uses phase label
  latinName: string
  category:
    | 'village_pagus' | 'guild_quarter' | 'market_forum' | 'ceremonial_forum'
    | 'park_horti' | 'mausoleum_grove' | 'cemetery' | 'port_emporium'
    | 'military_garrison' | 'district' | 'street' | 'piazza_clearing' | 'courtyard'
    | 'suburb_village' | 'nearby_city' | 'forest_region' | 'farm_region'
    | 'consular_road' | 'river_hill'
  center: V2
  radius: number
  poly?: V2[]               // Exact polygon for parks/districts; 7m buffer enforced when priority >= 95
  from: number
  to: number
  mergedFrom?: string[]     // Independent hamlets/villages absorbed into this zone
  phases: AtlasPhase[]
  priority: number          // 100=park/horti, 76-88=guild/market/port/garrison, 55-74=village, 48=suburb, 32=district
}
```

### `AtlasStreet` & `AtlasClearing`
- Every street in `atlas.streets` stores `id`, `name`, `latinName`, `kind` (`consular_via | guild_vicus | clivus | avenue | alley`), `center`, `pts`, `width`, `from`, `to`, `dominantTrades`, `summary`, canonical baked `story`, and `phases[]`.
- Every clearing in `atlas.clearings` stores `kind` (`piazza | forum_apron | market_court | park_glade | courtyard | crossroads_compitum | quay_yard | parade_ground`), `center`, `radius`, `axis`, `propPolicy`, `summary`, and `phases[]`.
- `registerUrbanClearings` enforces `>= 58 m` minimum spacing between generated neighborhood courtyards and strictly skips `isGreenPolicy(s.propPolicy)`.

---

## 2. Standard `PropPolicy` Taxonomy

Every city's guild quarters, parks, and clearings should map cleanly onto semantic policies:

| Group | Policies | Outdoor Props & Commercial Rules |
|---|---|---|
| **Protected Green (Zero Commerce)** | `park_serene`, `mausoleum_solemn`, `cemetery_solemn` | Shaded benches, stone exedrae, altars, wildflowers, cypress/pine groves. **Strictly 0 stalls, 0 crates, 0 carts, 0 kilns, 0 vats.** |
| **Civic & Ceremonial** | `ceremonial_plaza`, `forum_approach`, `civic_archive_scribes` | Fountains, braziers, noticeboards, scribe benches, ceremonial banners, stone planters; keep central arena/forum floors open (`openCeremonialCenters`). |
| **Markets** | `market_fish`, `market_meat_oil`, `market_produce`, `market_general` | Wet fish slabs, amphorae, wicker produce baskets, weighing scales, striped awnings (period-appropriate only). |
| **Craft Guilds** | `guild_leather`, `guild_books_shoes`, `guild_perfume_silk`, `guild_gold_bankers`, `guild_bronze_crafts`, `guild_dyers_textiles`, `guild_potters_mills`, `guild_iron_subura`, `guild_glass`, `guild_shipyard_navalia`, `guild_grain_salt`, `guild_wagons_gates`, `guild_baths_physicians` | Trade-matched drying frames, dye vats, kilns, timber/marble stacks, rope coils, wheelwright yards, physician/bath promenades. |
| **Port & Military** | `port_marble_cargo`, `military_castra` | Cranes, cargo stacks, mooring bollards, customs desks (on `MonumentBlueprint.quay` deck); shield racks, supply wagons, watchposts. |
| **Residential** | `residential_elite`, `residential_insula`, `village_hamlet` | Olive urns & pergolas; fountains, laundry & shrines; communal wells, wattle pens, firewood & grain carts. |

---

## 3. Room Role Pills & Anti-Repetition Guidelines (`stories.ts`)

When authoring `ROOM_ROLE_MAP` and `roomRoleAndStory`:
1. **Plain-language role badges** (short, 2–4 words, zero unexplained Latin/foreign jargon):
   - Shops: `Bakery & Mill Shop`, `Streetfront Cookshop`, `Laundry & Fullery Shop`, `Dyeing Workshop`, `Cloth & Silk Shop`, `Tannery & Leather Shop`, `Blacksmith & Forge`, `Bronzesmith Workshop`, `Goldsmith & Jeweler`, `Pottery & Kiln Workshop`, `Marble & Stonecutters' Yard`, `Bookshop & Scriptorium`, `Banker & Money-Changer`, `Artisan Shop`.
   - Domestic: `Family Reception Hall`, `Courtyard Garden`, `Family Dining Room`, `Family Study & Archive`, `Family Bedroom`, `Kitchen & Hearth`, `Family Living Area`, `Attic Tenant Living Area`, `Upper Storage Loft`, `Entrance Hall & Stair`, `Stairs & Landing`, `Storeroom & Pantry`, `Family Hearth Room`.
   - Monumental: `Temple Sanctuary`, `Church Sanctuary & Altar`, `Public Assembly Hall`, `Hot Bath Hall`, `Warm Bath Hall`, `Cold Plunge Basilica`, `Exercise Courtyard`, `Guild Hall & Council Room`, `Soldiers' Barrack Room`.
2. **Minimum vignette diversity**:
   - Provide **4–6 distinct stories** for high-frequency rooms (`cenaculum`, `cubiculum`, `culina`, `cella`, `store`, `taberna`, `stairs`, `hut_hearth`) so inspecting 4 apartments on one floor yields distinct, authentic vignettes rather than copy-pasted duplicates.
3. **Culture-aware room naming & active-era sync**:
   - Prehistoric huts (`culture === 'prehistoric'`): single floor built via `buildHutFloor()` with `hut_hearth` (`Family Hearth Room (Focus)`) + `hut_storage` (`Grain & Loom Alcove`) — never classical Roman *taberna*, *atrium*, or upstairs *cenaculum*.
   - Medieval houses (`culture === 'medieval'` or `year >= 600`): vaulted *bottega* / *forno* / *osteria* or *cantina* cellar on Floor 1, *sala* (`Main Family Hall`), *camera* (`Family Chamber`), *cucina* (`Medieval Kitchen & Hearth`), and *scala* (`Stone & Timber Stairwell`) — never classical *triclinium*, *lararium*, or *cenaculum*.
   - Active trade lock: `evolveLotShopRoom()` locks the active-year phase to `baseKind` so Floor 1 never diverges from the building's active trade, shopkeeper, or economy ledger.
   - Plain-language trades & no duplicate text: pass all trade IDs through `formatTradeLabel`/`formatTradePlural` and keep `AtlasStreet.summary` distinct from `AtlasZone.phase.summary`.

---

## 4. Multi-City Historical Atlas Examples

How to translate the Rome Urban Atlas pattern to other historical capitals:

| Target City | Multi-Nucleus Origins (`village_pagus`) | Signature Guild Quarters (`priority 80–86`) | Protected Green Zones (`priority 100`) | Key Epoch Transitions (`interiorEpochBucket`) |
|---|---|---|---|---|
| **Constantinople** | Acropolis of Byzantion, Sykai/Galata, Golden Horn fishing hamlets | Mese silk & goldsmith porticoes, Strategion grain market, Copper-market (*Chalkoprateia*), Neorion & Kontoskalion shipyards | Philopation imperial hunting park, Blachernae gardens, cistern orchards | 330 CE Imperial foundation → 532 Nika rebuild → 1204 Latin sack → 1453 Ottoman conversion |
| **Kyoto (Heian-kyō)** | Kamo Shrine hamlet, Uzumasa Hata clan village, Fushimi river landing | Nishijin silk weavers, East & West Official Markets (*Tōichi/Saiichi*), Gojō pottery & lacquer lanes | Imperial Palace Gardens (*Shinsen-en*), Kamo River groves, temple moss gardens | 794 Heian grid → 1185 Kamakura warrior houses → 1467 Ōnin War rebuilding → Edo *machiya* |
| **Tenochtitlan** | Twin island nuclei Tenochtitlan & Tlatelolco + 4 *campan* (*Moyotlan, Zoquiapan, Atzacoalco, Cuepopan*) | Tlatelolco Great Market (obsidian, cacao, feathers, textiles), *Amanteca* featherworkers, canoe wharves | Chapultepec sacred grove, Huaxtepec botanical gardens, peripheral *chinampa* canals | 1325 founding → 1428 Triple Alliance expansion → 1519 imperial peak → 1521 colonial rebuild |
| **Baghdad** | Karkh river village, Round City (*Madinat al-Salam*), East Bank Rusafa camp | Karkh paper & bookshops (*Suq al-Warraqin*), copper & textile bazaars, Tigris barge quays | Palace *bustan* orchards, Dar al-Khilafa river gardens | 762 Abbasid foundation → 900s golden-age suburbs → 1258 Mongol siege contraction |
| **Florence** | Roman *Florentia* castrum, Oltrarno bridgehead hamlet, San Lorenzo suburb | *Arte della Lana* wool fullers, *Arte di Calimala* cloth finishers, Ponte Vecchio goldsmiths, Mercato Vecchio | Boboli hillside gardens, monastic cloister orchards, Arno riparian banks | Roman castrum → 1172/1333 walls → 1348 Black Death → 1450 Renaissance palazzi |
| **London** | Roman *Londinium* walled core, Saxon *Lundenwic* (Strand), Southwark bridgehead, Westminster | Cheapside goldsmiths & mercers, Billingsgate fish wharf, Thames Street wine/wood wharves, Fleet Street printers | Moorfields marsh/commons, royal parks, Charterhouse & monastic gardens | Roman Londinium → Saxon abandonment/re-founding → Medieval guilds → 1666 Great Fire rebuild |
