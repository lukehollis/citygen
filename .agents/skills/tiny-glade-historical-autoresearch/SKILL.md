---
name: tiny-glade-historical-autoresearch
description: >-
  Autonomous historical, archaeological, and regional vernacular architecture research engine for Tiny Glade-style 3D diorama environments. Activate whenever the user asks to create a historical, period, archaeological, cultural, or regional vernacular building, monument, farmstead, villa, castle, abbey, shrine, watermill, bridge, or town in Tiny Glade or painterly 3D miniature style, or wants automated architectural comparanda, museum artifact grounding, anachronism checking, and historical context research before 3D modeling.
---

# Tiny Glade Historical & Archaeological Autoresearch

Ground every historical, archaeological, or regional vernacular *Tiny Glade* diorama in **real excavated architecture, museum artifacts, and peer-reviewed scholarship** before writing a single line of Blender BMesh or Three.js shader code.

Instead of relying on generic fantasy tropes (such as putting brick chimneys and tomatoes on a 1st-century BCE Roman farmstead, or steep Alpine roofs in semi-arid Campania), run the **5-Step Autonomous Historical Autoresearch Loop** to compile a machine-readable `historical_dossier.json` and a high-resolution visual study sheet `historical_comparanda_board.jpg` from live public APIs, enforce a strict **Anachronism Gate**, and translate verified period construction directly into `tg_mesh_kit.py` BMesh calls and `tgMaterialEnhancer.ts` procedural shaders.

---

## Companion Skills & Scholarly Literature Stack

Coordinate this skill directly with the **Tiny Glade Studio** pipeline and installed scientific literature skills:

- **Tiny Glade Studio Pipeline:**
  - **`tiny-glade-environments`:** Master diorama orchestrator, shared `SceneAnchors` contract (`public/models/scene_anchors.json`), and 3-subagent parallel build workflow.
  - **`tiny-glade-blender-kit`:** Procedural Blender 4.x/5.0 BMesh architecture (`scripts/tg_mesh_kit.py`), `_tg_detail` vertex metadata, radial voussoirs, bell-flared conical roofs, Voronoi cobblestones, bare-twig ivy, and 3D moss cushions.
  - **`tiny-glade-collision-auditor`:** Pre-export `BVHTree` mesh-penetration, window-clearance, and 3D `ivyLeaves` AABB auditor.
  - **`tiny-glade-threejs-shaders`:** Procedural WebGL stone/brick (`subType 0..5`), silky limewash plaster, gradated clay/slate/*kawara* roofs, 9-layer micro-weathering, calm meniscus water, and Dusk-only casement windows.
  - **`tiny-glade-foliage-ivy-and-meadow`:** Shared 2D SDF obstacle clearance field, gouache trees, `270k`-blade stochastic-wind grass, wildflowers, and 10-vertex 3D cordate climbing leaves.
- **Peer-Reviewed Archaeological & Historical Literature Skills:**
  - **`literature-search-openalex`:** Query scholarly monographs, archaeological site reports, and architectural history articles (e.g., *Villa Regina* at Boscoreale, Pompeii, Wharram Percy, Fontenay/Cluny, Hida *minka*) for exact excavated room plans, metrological ratios, and mortar/masonry analyses.
  - **`literature-search-europepmc`:** Retrieve archaeobotanical, palynological, zooarchaeological, and paleoenvironmental papers to verify period-accurate crops, orchard trees, herbs, timber species, and domesticated animals.
  - **`literature-search-arxiv`:** Look up computational archaeology, photogrammetric/LiDAR monument surveys, and historical structural masonry or vault-stability analyses.
  - **`predictingthepast`:** Activate whenever the scene includes ancient Latin or Greek epigraphy, dedicatory lintels, milestones, *tabulae*, shop *tituli*, or inscribed stone monuments requiring epigraphic restoration, dating, or geographical attribution (Aeneas / Ithaca).

For exact BMesh parameter tables, shader uniform mappings, multi-culture working outbuilding & animated machinery specifications across 9 historical traditions, and 4 worked archaeological dossiers, read [`references/historical_to_procedural_mapping.md`](./references/historical_to_procedural_mapping.md) alongside [`../tiny-glade-environments/references/shared_multiculture_engine_and_outbuildings.md`](../tiny-glade-environments/references/shared_multiculture_engine_and_outbuildings.md) (17-culture `CultureThemeSpec` & 26-world shared engine).

---

## The 5-Step Autonomous Historical Autoresearch Loop

Execute all five steps in sequence before launching Blender or Three.js modeling subagents.

### Step 1: Scope Decomposition
Decompose the user's prompt into an explicit 6-part historical target tuple before running queries:

```yaml
historical_scope:
  era: "Late Roman Republic / Early Empire"
  date_range: "75 BCE – 79 CE"
  region: "Campania (circum-Vesuvian plain, southern Italy)"
  climate_biome: "Mediterranean volcanic piedmont (dry warm summers, mild wet winters)"
  building_typology: "Compact courtyard wine-producing Villa Rustica"
  social_function: "Working agricultural estate combining press room (torcularium), sunken fermentation court (cella vinaria with dolia defossa), porticoed farmyard, and modest caretaker quarters"
```

If the user specifies only a broad culture (e.g., *"build a medieval watermill"* or *"a Japanese farmhouse"*), anchor the build to a **specific, coherent historical horizon and region** (e.g., *14th-century English Cotswold/Wealden watermill, c. 1320–1380* or *18th-century Edo-period Hida/Shirakawa-go mountain minka*) so materials, roof pitch, masonry geology, and flora form an authentic unified whole rather than a muddled pastiche.

---

### Step 2: Automated Multi-Source Evidence Gathering (`scripts/autoresearch_historical_architecture.py`)

Run [`scripts/autoresearch_historical_architecture.py`](./scripts/autoresearch_historical_architecture.py) via `uv run` to query four live public knowledge and museum APIs in a single rate-limited pass (`fcntl.flock` + `time.monotonic()`, `>= 1.05 s` spacing):

1. **Wikipedia / MediaWiki Action API (`en.wikipedia.org/w/api.php`):** Plaintext historical synthesis, structured architectural/layout sections, categories, internal cross-links, and canonical `wikibase_item` QID.
2. **Wikidata Entity & Taxonomy API (`www.wikidata.org/w/api.php`):** Resolved English taxonomic claims (`instance_of`, `subclass_of`, `part_of`, `has_part`, `architectural_style`, `made_from_material`, `time_period`, `culture`, `commons_category`).
3. **Metropolitan Museum of Art Open Access API (`collectionapi.metmuseum.org`):** Public-domain (`isPublicDomain=true`, zero API key needed, using the Elastic-backed `/public/collection/v1.1/search` + `/public/collection/v1/objects/{id}` endpoints) architectural frescoes, scale models, stone reliefs, vessels, tiles, and metalwork with curatorial dates, mediums, dimensions, and primary photographs.
4. **Wikimedia Commons ImageInfo API (`commons.wikimedia.org/w/api.php`):** Round-robin high-resolution site photographs, archaeological floorplans, architectural elevations, and excavated comparanda with license and description metadata.

```bash
uv run --with requests --with pillow \
  /Users/lrh/Projects/citygen/.agents/skills/tiny-glade-historical-autoresearch/scripts/autoresearch_historical_architecture.py \
  research \
  --topic "Villa rustica" \
  --comparanda-queries "Villa Regina Boscoreale,Pompeii sacro-idyllic fresco,Roman dolia" \
  --met-query "Roman villa fresco" \
  --limit 8 \
  --output-dir ./scratch/autoresearch_villa
```

*(Subcommand `dossier` is an exact alias for `research`; standalone `wikipedia` and `met` subcommands are also available for targeted follow-ups.)*

**Mandatory Post-Harvest Inspection & Scholarly Deepening:**
1. Inspect **both** `historical_dossier.json` and `historical_comparanda_board.jpg` directly via `read_file` so your architectural proportions, color palette, and prop details reflect the actual museum plates and site photographs.
2. When excavational precision matters (floorplan dimensions, masonry bond transitions, archaeobotanical crop assemblages, or epigraphic lintels), run a targeted query with `literature-search-openalex` (or `literature-search-europepmc` / `predictingthepast`) to cross-verify measurements against peer-reviewed archaeological site reports.

---

### Step 3: Architectural Grammar Extraction

Distill the gathered evidence from `historical_dossier.json`, `historical_comparanda_board.jpg`, and scholarly papers into a concrete **Architectural Grammar Spec** covering seven physical layers:

| Layer | Required Ground-Truth Parameters to Extract |
| :--- | :--- |
| **1. Plan & Massing** | Footprint dimensions condensed cleanly into *Tiny Glade* diorama scale (`12x12 m` to `22x22 m`), primary volume + secondary wing/turret hierarchy, courtyard enclosure ratio, and story heights (`2.6–3.4 m` ground, `2.1–2.7 m` upper). |
| **2. Local Geology & Masonry Bond** | Dominant regional stone/brick species, coursing style (*opus vittatum mixtum*, coursed oolitic ashlar, river-cobble plinth + oak timber framing, polygonal dry-stone *ishigaki*), mortar joint width (`6–16 mm`), limewash/stucco coverage, and socle height. |
| **3. Roof System & Pitch** | Exact historical roof pitch angle (`20°–26°` Mediterranean clay pan-and-cover, `38°–45°` English slate/tile, `50°–60°` Loire/Gothic turret slate, `20°–24°` Nordic living turf), eaves overhang (`0.18–0.65 m`), ridge cap profile, and chimney/smoke-vent tradition. |
| **4. Apertures & Structural Spans** | Arch geometry (semicircular radial voussoirs, segmental bridge arch, two-center pointed Gothic lancet, timber lintel), column/post order & shaft proportions, window size/mullions, and shutter/grille hardware. |
| **5. Hydraulic & Water Features** | Period-authentic water storage or conveyance: cistern wellhead (*puteal*) + stone *labrum* trough, stone-lined millrace *leat* + timber waterwheel, monastic *lavabo* fountain, or bamboo *kakehi* spout + *tsukubai* basin. |
| **6. Working Courtyard Clutter** | Craft, agricultural, or liturgical props attested in Met Museum / Commons comparanda (*dolia defossa* sunken jars, coopered oak barrels, grain sacks, skep beehives, stone *toro* lanterns, wooden handcarts, iron oil-lamp brackets). |
| **7. Regional Flora & Crop Palette** | Canopy trees, understory shrubs, climbing vines, wall-base herbs, and planter species native or archaeobotanically attested in that region and century. |
| **8. Complete Functional Estate & Production Chain (*Pars Rustica / Fructuaria*)** | Full outer working estate infrastructure so agricultural/craft dioramas never reduce to an isolated house on an empty lawn: raised/masonry granary (*horreum* / *staddle* barn / *kura*) + *silo*, press/mill room (*torcularium* lever/screw press, waterwheel + millstones), domed bread oven (*furnus*), smithy/carpentry workshop (*fabrica* forge, anvil & workbench), wayside/courtyard shrine (*lararium* / *compitum* / *hokora*), ox/hand carts (*plaustrum*), fenced period livestock folds (*ovile*, coops, pond waterfowl), and terraced crop plots laid out with `>= 1.2 m` clear walkways. |

---

### Step 4: Strict Anachronism Gate

Before finalizing the scene plan, write an explicit `anachronism_blocklist` auditing and forbidding historical errors across four domains:

1. **Materials & Structural Technology:**
   - Block unattested binders, finishes, or structural spans (e.g., **no medieval tall brick chimneys on Classical Greek or Roman roofs** — use ridge smoke-vent tiles or omit `chimneyTop`!; no pointed Gothic lancet arches in Romanesque or Classical builds; no large clear float-glass sheets in antiquity or peasant vernacular).
2. **Roof & Silhouette Tropes:**
   - Block climate-mismatched roof pitches and ornament (e.g., no `52°` snow-shedding château witch-hat turrets on Mediterranean farmsteads; no Classical terracotta *antefixae* or *imbrices* on Northern European thatched/slate cottages).
3. **Botanical & Columbian-Exchange Gate (Pre-1492 Old World vs. New World):**
   - Strictly forbid post-1492 New World flora in pre-Columbian Eurasian/African scenes: **zero maize/corn, tomatoes, pumpkins/squash, chili peppers, sunflowers, agave, or prickly pear** in Ancient Rome, Medieval Europe, or Classical/Medieval Asia. Verify crops via `literature-search-europepmc` when uncertain.
4. **Props, Hardware & Diorama Anti-Patterns:**
   - Block industrial cast-iron streetlamps, modern dimensional lumber, plastic/rubber clutter, and all six *Tiny Glade* visual anti-patterns (no neon-yellow daytime windows, no cellular Voronoi rock craters, no spline-stamped "green caterpillar" ivy).

---

### Step 5: Tiny Glade Kit & Shader Parameter Mapping

Translate the verified **Architectural Grammar Spec** into *Tiny Glade*'s signature cozy miniature aesthetic using [`references/historical_to_procedural_mapping.md`](./references/historical_to_procedural_mapping.md):

1. **Preserve *Tiny Glade* Diorama DNA (Never Hyper-Realistic CAD):**
   - Condense sprawling archaeological plans into an intimate, readable composition (`1–3` hero volumes + enclosed pocket courtyard) with plump **`1.2–2.0 cm` chiseled bevels** (`edgeMask = 1.0` on chamfers, `0.0` on `bmesh.ops.poke` face centers), subtle **`1.2–1.8%` upward wall taper**, **`6 mm` sinusoidal plaster belly**, and **`3–5.5 cm` mid-span roof ridge sag**.
2. **Set Regional Quarry Weights (`_tg_detail` `subType 0..6`):**
   - Map regional petrology to `tg_mesh_kit.py` stone `subType` probabilities: `0` Honey Oolitic Limestone, `1` Dove-Grey River Stone, `2` Rose Volcanic Tufa, `3` Ivory Travertine / Istrian Stone, `4` Weathered Olive Fieldstone, `5` Fired Clay *Lateres* Brick, `6` Recessed Lime/Pozzolana Mortar.
3. **Configure Roof Geometry & `uMatType = 3` Gradation:**
   - Drive `add_gable_roof_slope_bm` (`pitch`, `sag_amp`, `include_imbrices`, `include_antefixae`, `slipped_eave_cols`) and `add_conical_turret_roof_bm` (`flare_exp = 1.06..1.24`), pairing warm clay palettes (`uIsSlate = 0`) for terracotta/plain-tile roofs or cool blue-grey/silver palettes (`uIsSlate = 1`, material name containing `Slate` or `Kawara`) for Welsh/Loire slate and Japanese *kawara*.
4. **Anchor-Driven Micro-Weathering & Meniscus Water:**
   - Populate `scene_anchors.json` (`chimneyTop` set to `null` when chimneys are historically absent!, `wellCenter`, `troughCenter`, `lanterns`, `planterSpots`, `ivyLeaves`) via `tg.to_three_coords(bx, by, bz) = [bx, bz, -by]` so rising damp, salt efflorescence, *Xanthoria*/*Parmelia* lichens, chimney soot, and well/trough wet-splash align to real architectural features.
5. **Regional Flora & Peaceful Fauna Selection:**
   - Pass verified regional tree weights (`oak`, `golden`, `blush`, `pine`, `cypress`), cobble-hugging `0.56–0.72 m` meadow grass, and 3D cordate climbing foliage (`grow_forking_planar_ivy`) into `tgFloraAnd3DIvy.ts`. Keep human figures out by default; if ambient fauna are requested, select period- and biome-authentic miniature species (e.g., white turret doves on a Roman *columbarium*, mallard ducks on an English millpond, sheep near a Cotswold dry-stone fold).

---

## Code & Data Integrity Rules

- **Always run Python via `uv`** (`uv run --with requests --with pillow ...`) and JS/TS via `pnpm`.
- **ABSOLUTE ZERO `try` / `except` in Python:** Never write `try` or `except` anywhere in `.py` scripts, Blender `execute_blender_code` calls, or Markdown Python examples; check HTTP status codes, `Content-Type` headers, dictionary keys, list lengths, and image magic bytes explicitly with `if`, `in`, `.get()`, and `isinstance()` so errors surface immediately.
- **ZERO Mock or Fake Data (Real Live Public APIs Only):** Never fabricate mock citations, synthetic museum object IDs, or placeholder JSON records. If a query returns zero hits, adjust search terms and re-query the live API.

---

## Mandatory Comprehensive Art & Visual Review Gate (NEVER Stop Early)

**NEVER treat historical autoresearch as a pre-build checkbox that ends once `historical_dossier.json` is saved!** Before ANY historical or regional *Tiny Glade* scene is declared done, you MUST execute the Two-Tier Art Review (Headless 6-Gate TSX Scene Critic + Live Multi-Angle Browser Audit — **never** clicking download-triggering HUD `Photo` buttons and **always** verifying browser screenshots & origins against `BROWSER_HOST_FACTS`!):

1. **Complete Working Estate & Production-Chain Macro Audit (*Pars Urbana + Pars Rustica + Pars Fructuaria*):**
   - Zoom the live browser camera within `2.5–4.0 m` of every outer structure and craft station: verify the estate/district is a **complete self-sustaining historical organism** rather than a lone house on an empty lawn — including period-authentic storage (*horreum* on 8 *suspensurae* piers, *turris granaria* / *shenu* / *Speicher*), animated processing machinery (planetary counter-rolling *trapetum* + helical *coclea* *prelum*, *shaduf*, waterwheel, *fengxiang* bellows, *Tretkran*, or Boulton & Watt walking-beam), thermal/craft workshops (*furnus* beehive oven + 8-wedge *panis quadratus*, *fabrica* `< 0.85` bloom-capped forge + *mensa materiaria*), sacred threshold (*compitum* / *herma* / *tudigong*), period transport (*plaustrum* solid tripartite wheels, timber ox-sledge, *acalli* canoe, *Kogge*), fenced period livestock, and terraced pre-1492/regional crops laid out with `>= 1.20 m` clear walkways and `0.1 mm` raycast-snapped `Flagstone` work aprons.
2. **Side-by-Side `historical_comparanda_board.jpg` Fidelity Check:**
   - Re-open `historical_comparanda_board.jpg` and `historical_dossier.json` via `read_file` right beside `BROWSER_HOST_FACTS`-verified macro and `360°` screenshots (`Morning`, `Midday`, `Sunset`, `Dusk`):
   - Confirm roof pitch angles (across all 9 cultural roof archetypes), tile/slate coursing, local stone/brick quarry hues (`subType 0..5`), limewash coverage, **`-0.26..-0.34 m` sloped foundation plinth skirts**, villager working garments/dyes/tools, and livestock breeds faithfully match the museum comparanda and site reports while preserving *Tiny Glade*'s plump cozy bevels and matte gouache warmth.
3. **Post-Render Zero-Anachronism & Visual Defect Sweep (Fix-and-Reverify Loop):**
   - Audit final rendered frames for late-stage regressions: **zero** unattested brick chimneys on Classical/Egyptian/Mesoamerican roofs, **zero** post-1492 New World flora (maize, tomatoes, squash, sunflowers, agave) in pre-Columbian Old World builds (or Old World ungulates/wheels in pre-1492 Mesoamerica!), **zero** modern/arcade garment colors, **zero** bald-crown villager hair penetrations, **zero** water-walking duck legs, and **zero** sharp square terrain-edge drop-offs. Fix any historical or visual discrepancy in code and re-verify before considering the artwork done!
