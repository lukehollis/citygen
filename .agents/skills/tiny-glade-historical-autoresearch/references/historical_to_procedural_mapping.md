# Historical & Archaeological Ground-Truth to Tiny Glade Procedural Mapping Playbook

This reference translates real archaeological site reports, museum artifact metadata, and regional vernacular traditions gathered by `scripts/autoresearch_historical_architecture.py` into exact `tg_mesh_kit.py` BMesh calls (`tiny-glade-blender-kit`), `tgMaterialEnhancer.ts` GLSL uniforms (`tiny-glade-threejs-shaders`), and `tgFloraAnd3DIvy.ts` botanical clearance configs (`tiny-glade-foliage-ivy-and-meadow`).

---

## 1. Archaeological Floorplans -> Cozy Miniature Massing & 2D SDF Clearance

Excavated agricultural estates, monasteries, and manor complexes often span `45 m x 60 m` or more with repetitive storage rooms that look flat and sparse if copied 1:1 into a miniature diorama. Apply **Archaeological Selective Condensation**:

1. **Preserve Typological Grammar, Condense Repetitive Bays:**
   - Fit the entire architectural composition inside an intimate **`12 m x 12 m` to `22 m x 22 m`** diorama stage (`±18.5 m` cached `2048x2048` shadow frustum).
   - Where an excavated plan has `12` identical *cella* bays or `18` *dolia* rows (e.g., *Villa Regina* at Boscoreale), condense to **`3–4` bays** and **`5–7` sunken *dolia*** at true human-to-doorway proportion (`door height 2.05–2.25 m`, `story height 2.8–3.3 m`), preserving the **spatial sequence** (threshold arch -> colonnaded/paved court -> primary hall/press room -> vertical turret/chimney/belfry accent).
2. **Asymmetric Three-Volume Silhouette Hierarchy:**
   - Compose **1 Primary Mass** (main hall, *domus* block, mill house, or *omoya*), **1 Vertical Accent** (corner dovecote *turris*, bell gable, sack-hoist lucarne, or staircase turret, `1.35x–1.65x` main eaves height), and **1 Low Horizontal Connector** (timber *porticus*, lean-to *pentice* shed, pergola, cloister arcade, or *engawa* veranda).
3. **Single Shared 2D Coordinate Blueprint (`Blender XY` <-> `Three.js XZ`):**
   - Define every wall segment, solid room footprint, circular tower/well, and approach lane once in Blender Z-up `(bx, by)` and map directly to Three.js `(tx, tz) = (bx, -by)` inside `createGladeClearanceField(...)`:
     - `solidBoxes` / `solidCircles`: Blocks trees, shrubs, grass, and cobbles from spawning inside masonry volumes.
     - `wallPolylines`: Concentrates `1.42x` taller wall-hugging grass and `90%` of foxglove/hollyhock/herb spikes within `0.18–1.55 m` of foundation plinths (`wallClutterWeight`).
     - `pathPoints`: Dips terrain `-2.5..-5.5 cm` beneath `build_voronoi_cobbles_bm` (`path_half_width = 1.05..1.35 m`) while keeping grass clearance tight (`0.56–0.72 m`) so meadow tufts kiss outer flagstones with zero bare dirt moats.

---

## 2. Regional Petrology & Masonry Bonds -> `_tg_detail` Quarry Weights

`tgMaterialEnhancer.ts` (`uMatType = 2`) synthesizes six distinct geological micro-structures from `subType = int(floor(aTgDetail.y + 0.0005))` plus recessed mortar (`uIsMortar = 1`, `mat_idx = 6`). Replace generic uniform random rock picking with **regionally calibrated quarry probability tables**:

| Geological / Cultural Region | `0` Honey Oolitic Limestone | `1` Dove-Grey River Stone | `2` Rose Volcanic Tufa | `3` Ivory Travertine / Istrian | `4` Olive-Umber Fieldstone | `5` Fired Clay Brick (*Lateres*) | Signature `tg_mesh_kit.py` Walling Recipe |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Campania / Latium (Roman)** | `0.14` | `0.10` | **`0.34`** | **`0.20`** | `0.06` | **`0.16`** | `create_smooth_plaster_wall_obj` (`#ead6b8` *intonaco* + `0.85 m` `#9e4838` red socle) + `add_opus_vittatum_patch_bm` (`subType 5` brick + `subType 2` tufa courses) + travertine (`3`) keystones. |
| **Cotswolds / Jurassics (English)** | **`0.62`** | `0.08` | `0.00` | `0.16` | `0.14` | `0.00` | Coursed oolitic limestone ashlar + `add_alternating_corner_quoins_bm` (`bevel_amt = 0.020`) + dry-stone field boundary walls with vertical cock-and-hen coping stones. |
| **Wealden / River Valley Timber Mill** | `0.12` | **`0.46`** | `0.00` | `0.06` | **`0.32`** | `0.04` | Ground-story river-stone/fieldstone rubble plinth (`0..2.6 m`) + overhanging (`+0.18 m` jettied) oak-framed upper story (`uMatType = 4` posts/braces + `#efe2ca` lime daub `uMatType = 1`). |
| **Burgundy / Yorkshire Cistercian** | **`0.54`** | `0.14` | `0.00` | **`0.24`** | `0.08` | `0.00` | Austere dressed ashlar courses (`bevel_amt = 0.016`), stepped buttresses, pointed two-center lancet arch voussoirs, and stepped broken wall crests crowned with `add_moss_cushion_cluster_bm`. |
| **Loire / Île-de-France Chateau** | `0.26` | `0.10` | `0.00` | **`0.58`** | `0.06` | `0.00` | Pale chalky *tuffeau* (`#efe5d2` `subType = 3`) ashlar & smooth stucco, `add_belt_stringcourse_bm`, corbeled machicolations, and `add_curved_ashlar_ring_bm` cylindrical towers. |
| **Venetian Lagoon / Po Valley** | `0.06` | `0.06` | `0.08` | **`0.25`** | `0.00` | **`0.55`** | Warm Venetian brick (`subType = 5`) body with flaking salmon-ochre limewash (`#dfb095` `uMatType = 1`) and white Istrian stone (`subType = 3`) water-gates, quoins, and sills. |
| **Nordic / Alpine Homestead** | `0.05` | **`0.52`** | `0.00` | `0.00` | **`0.43`** | `0.00` | `0.65 m` glacial river-boulder foundation plinth supporting saddle-notched horizontal larch/pine logs (`uMatType = 4`, protruding `14 cm` end-grain corners). |
| **Edo *Minka* / Mountain Shrine** | `0.00` | **`0.64`** | `0.00` | `0.04` | **`0.32`** | `0.00` | Fitted polygonal river-boulder *ishigaki* base + charred-cedar *yakisugi* wainscot (`#362c28` `uMatType = 4`) + crisp *shikkui* white lime plaster (`#f2ede4` `uMatType = 1`) framed by cypress *hashira* & *nuki*. |

### Custom Regional Rock Selector Snippet (`execute_blender_code`)
Override uniform quarry picking with a weighted regional table derived directly from Step 3 of your dossier:

```python
def pick_regional_stone(rng_inst, weights):
    # weights: sequence of (sub_type_int, cumulative_or_rel_weight)
    total = sum(w for _, w in weights)
    r = rng_inst.random() * total
    acc = 0.0
    for sub_t, w in weights:
        acc += w
        if r <= acc:
            return sub_t
    return weights[-1][0]
```

---

## 3. Historical Roof Traditions -> Pitch, Flare & `uMatType = 3` Shaders

Roof silhouette is the single fastest visual cue of historical period and climate. Never guess roof pitch — lock it to climate precipitation/snow-load engineering and period tile fabrication:

| Roof Tradition | Authentic Pitch | `sag_amp` | Conical `flare_exp` | `tg_mesh_kit.py` & Material Configuration |
| :--- | :---: | :---: | :---: | :--- |
| **Roman *Tegulae* & *Imbrices*** | **`21°–26°`** | `0.045 m` | `1.08–1.12` | `add_gable_roof_slope_bm(..., include_imbrices=True, include_antefixae=True, include_ridge_caps=True)`. Five warm terracotta clay materials (`#c7613d`..`#9b4730`, `uIsSlate = 0`). |
| **Medieval Plain Clay Tile** | **`38°–44°`** | `0.055 m` | `1.14` | Denser smaller courses (`n_rows = 10..12`, `n_cols = 20..24`, `include_imbrices=False`, `include_antefixae=False`, `include_ridge_caps=True`). Deep russet-ochre clay (`#a84f36`..`#7d3c2b`) + heavy eaves moss (`gradT = 0.05..0.22`). |
| **Cotswold Diminishing Stone-Slate** | **`40°–47°`** | `0.050 m` | N/A | Custom diminishing row heights (`row_l` largest at eaves `r=0`, shrinking `0.62x` by ridge `r=n_rows-1`), honey-grey limestone-slate palette (`#9b917e`..`#7c7567`), `include_imbrices=False`. |
| **French Chateau / Gothic Slate** | **`50°–60°`** | `0.038 m` | **`1.20–1.26`** | `Mat_Roof_Slate_*` (`#3f4f5e`..`#5b6c7d`, triggers `uIsSlate = 1` in `tgMaterialEnhancer.ts`!). Bell-flared witch-hat turrets via `add_conical_turret_roof_bm(..., include_imbrices=False, flare_exp=1.22)` + lead/copper finial (`uMatType = 6`). |
| **Nordic / Alpine Birch-Bark & Sod** | **`20°–24°`** | `0.042 m` | N/A | Timber eaves fascia board retaining a thick soil/turf deck (`Mat_Moss_Turf`, `uMatType = 5`), blanketed with `add_moss_cushion_cluster_bm` + short meadow grass tufts & daisies instanced on the roof plane. |
| **Japanese Smoked *Kawara* / *Kayabuki* Thatch** | **`26°–34°`** (*kawara*) / **`45°–50°`** (*gassho* thatch) | `0.048 m` (catenary curve) | `1.18` | For *kawara*: name materials `Mat_Roof_Kawara_*` (`#3d424a`..`#555c66`, `uIsSlate = 1`), `include_imbrices=True` (cylindrical *marugawara* cover rolls) + round eaves *nokigawara* end-caps + prominent *onigawara* ridge-end terminals. |

---

## 4. Historical Hydraulic Systems -> Calm Meniscus Water & Wet-Splash Anchors

Water engineering grounds a historical building in real daily labor and ritual:

1. **Classical Cistern Head (*Puteal*) & *Labrum* Basin:**
   - Build a cylindrical coursed-stone *puteal* (`add_curved_ashlar_ring_bm`, `r_in = 0.42 m`, `r_out = 0.58 m`, `z = 0..0.72 m`) capped with a chamfered travertine coping ring and wrought-iron pulley arch (`uMatType = 6`).
   - Place `add_meniscus_water_disk_bm(..., piece_hash=0.1)` inside (`subType = 0`, `gradT = 0 -> 1` radial rim meniscus, emitting one gentle droplet ring every `12.5 s`) and export `wellCenter` to `scene_anchors.json` so surrounding cobbles and base stones receive `uWellXZ` dark wet-splash and bryophyte moss!
   - Pair with a rectangular carved stone *labrum* livestock/washing trough (`add_meniscus_water_grid_bm`, `subType = 1`) exported as `troughCenter` (`uTroughXZ`).
2. **Medieval Stone Millrace (*Leat*), Sluice Gate & Timber Waterwheel:**
   - Frame an elevated or sunken dressed-ashlar millrace channel (`subType = 1` river-stone + `subType = 4` fieldstone) with timber sluice posts (`uMatType = 4`) and a subdivided `add_meniscus_water_grid_bm` strip (`subType = 1`).
   - Construct the undershot or breastshot wheel using concentric `add_lathe_bm` oak rims, beveled radial spokes, and `16–20` angled float paddles (`add_detailed_box_bm`). Assign darker wet-oak albedo and `gradT = 0.05` on the lower `35%` of paddles dipping near water level, plus `add_moss_cushion_cluster_bm` along damp wheelhouse ashlar!
3. **Monastic Cloister *Lavabo* Fountain:**
   - Model an octagonal or circular ashlar basin (`add_curved_ashlar_ring_bm`, `r_out = 1.15 m`) with a centrallathed stone column spout (`add_lathe_bm`), calm `add_meniscus_water_disk_bm` surface, and `2–4` notched lily pads (`add_notched_lily_pad_bm`) if abandoned/ruined.
4. **Japanese *Tsukubai* & Bamboo *Kakehi* Spout:**
   - Hollow a squat natural river boulder (`subType = 1`), insert `add_meniscus_water_disk_bm` (`radius = 0.22 m`), rest a bamboo ladle and `add_swept_tube_bm` *kakehi* pipe over the rim, and float `2–3` cherry/maple blossom rosettes (`add_floating_petal_bm`).

---

## 5. Regional Botany, Archaeobotanical Gate & Clutter Mapping

| Cultural Biome | Canopy Tree Mix (`tgFloraAnd3DIvy.ts`) | Climbing Vines (`ivyLeaves`) & Planters (`planterSpots`) | Pre-1492 / Period Botanical Blocklist |
| :--- | :--- | :--- | :--- |
| **Mediterranean / Roman** | `cypress` (`45%`), `pine` (`30%` stone pine), olive-tinted `oak` (`25%`) | *Vitis vinifera* grapevine on timber *trichila* pergola + *Hedera helix* on shaded north tufa walls; rosemary, lavender & myrtle in terracotta pots. | **FORBIDDEN:** Tomatoes, maize, agave, prickly pear cactus, pumpkins, chili peppers, bougainvillea (South American!). |
| **Medieval / Cotswold English** | `oak` (`50%`), `golden` birch/ash (`30%`), `blush` hawthorn/apple (`20%`) | *Hedera helix* & climbing dog-rose (`allow_blossom=True`) on stone gable & millhouse; foxgloves, mallows, clover, daisies, and *skep* herb beds. | **FORBIDDEN:** Potatoes, maize, runner beans, sunflowers, rhododendron (*ponticum* introduced 1763), plastic/modern hybrid petunias. |
| **Cistercian Woodland Valley** | Tall `oak` (`55%`), `golden` beech (`30%`), `pine` (`15%`) | Vigorous `Y`-forking *Hedera helix* climbing broken lancet piers with hanging arch tendrils (`add_wispy_hanging_tendril_bm`); wild lupines, white clover, ferns. | **FORBIDDEN:** Manicured Victorian carpet bedding, palm/cypress rows in Northern Europe, clipped suburban boxwood balls. |
| **Edo Mountain *Minka*** | `pine` (`45%` red/black pine), `blush` mountain cherry/autumn maple (`35%`), `golden` ginkgo/zelkova (`20%`) | Moss cushions (`add_moss_cushion_cluster_bm`) densely clothing river-stone plinths & *tsukubai*; wild irises & hostas along ditch edges; *wisteria*/*ivy* kept sparse on timber. | **FORBIDDEN:** Mediterranean Italian cypress columns, European window-sill geranium boxes on *shoji* screens, turfgrass suburban lawns inside swept gravel *niwa*. |

---

## 6. Four Worked Archaeological Dossier-to-Procedural Examples

### Worked Example A: 1st-Century BCE Campanian *Villa Rustica* (*Boscoreale* Grounding)
- **1. Scope Tuple:** Late Roman Republic / Early Julio-Claudian (`50 BCE – 79 CE`), circum-Vesuvian Campania, Mediterranean volcanic plain, compact courtyard wine-estate (*Villa Regina* at Boscoreale + Villa of P. Fannius Synistor frescoes in The Met).
- **2. Archaeological & Museum Grounding:**
  - *Site Plan:* Excavated *Villa Regina* (De Caro 1994): central sunken porticoed *cella vinaria* holding `18` buried *dolia defossa* (`capacity ~450 L` each), adjacent *torcularium* press room, threshing *area*, cistern *puteal*, and two-story corner *turris* / hayloft.
  - *Visual Comparanda:* Met Museum Greek & Roman Art public-domain Boscoreale frescoes (Cubiculi architectural vistas showing yellow/cream *intonaco*, red socles, Tuscan columns, tiled pergolas, and sacro-idyllic shrines) + Wikimedia Commons *Villa Regina* reconstruction & *dolia* courtyard photos.
- **3. Extracted Architectural Grammar:**
  - Condensed diorama footprint: `15.5 m x 13.5 m` L-wing + enclosed forecourt wall with radial-voussoir *porta* gate (`r_inner = 0.88 m`, `9` voussoirs, proud travertine keystone).
  - Walls: Cream limewash *intonaco* (`#ead6b8`, `bow_amp = 0.006`, `taper_fac = 0.014`) above a `0.85 m` Pompeian-red socle (`#9e4838`), accented with `add_opus_vittatum_patch_bm` (`6.2 cm` *lateres* `subType=5` alternating with `11.5 cm` Sarno tufa `subType=2`).
  - Roofs: `23.5°` gable *tegulae* + *imbrices* + eaves *antefixae* (`sag_amp = 0.048`); `10`-course bell-flared conical *turris* roof (`flare_exp = 1.10`) with terracotta pinecone finial.
  - Courtyard Props: `6` partially buried lathed terracotta *dolia defossa* (`add_lathe_bm`, `uMatType = 3` ground salt-bloom!) with beveled stone/clay lids, Tuscan *porticus* columns, cedar *trichila* grapevine pergola, stone *puteal* (`wellCenter`) + *labrum* (`troughCenter`).
- **4. Anachronism Blocklist:**
  - **NO** medieval rooftop brick chimney (`chimneyTop: null`, or small kitchen wall tile vent without tall stack); **NO** pointed arches or leaded diamond Gothic glass on ground barn openings (use timber plank shutters `>= 32 cm` clear of adjacent roofs); **NO** tomatoes, maize, agave, or prickly pear.
- **5. Kit & Shader Parameters:**
  - Stone weights: `subType 2` Tufa `34%`, `3` Travertine `20%`, `5` Brick `16%`, `0` Honey Limestone `14%`, `1` River Stone `10%`, `4` Fieldstone `6%`.
  - Trees: `cypress` + umbrella `pine`; climbing *Vitis* + *Hedera* (`ivyLeaves`) kept strictly outside window/porta keep-out AABBs.

---

### Worked Example B: 14th-Century English Half-Timbered Watermill (*Cotswold / Wealden* Grounding)
- **1. Scope Tuple:** High-to-Late Medieval England (`c. 1320–1390`), limestone/clay river valley, temperate oceanic meadow, undershot/breastshot manorial corn watermill with miller's loft.
- **2. Archaeological & Museum Grounding:**
  - *Archaeological Comparanda:* Excavated medieval English mills (Bordesley Abbey millrace timberwork; Wharram Percy millpond & dam reports via OpenAlex) + surviving 14th-century Wealden/Cotswold timber framing & Luttrell Psalter watermill illumination (`c. 1325–1340` on Wikimedia Commons).
- **3. Extracted Architectural Grammar:**
  - Ground Story (`z = 0..2.55 m`): Thick water-resistant coursed rubble/ashlar in river stone (`subType = 1`, `46%`) and olive fieldstone (`subType = 4`, `32%`) with honey-limestone (`0`) corner quoins (`add_alternating_corner_quoins_bm`) and low segmental wheel-pit arch (`add_true_arch_voussoirs_bm`).
  - Upper Jettied Loft (`z = 2.55..4.85 m`): Overhangs `+0.18 m` on projecting oak joist ends; exposed silvered-oak box frame (`add_detailed_box_bm`, `Mat_Timber_Oak` `uMatType = 4`, `bevel_amt = 0.015`) with curved tension braces and silky warm cream wattle-and-daub infill (`Mat_Plaster_Daub` `uMatType = 1`, `tgBumpScale = 0.0035`).
  - Roof & Hoist: `41°` mossy plain-tile gable (`n_rows = 11`, `include_imbrices=False`, `sag_amp = 0.056`) + projecting gabled sack-hoist lucarne with timber pulley beam + tall stone end-wall chimney (`chimneyTop` active for cozy curling hearth smoke).
  - Hydraulics & Props: Dressed-stone *leat* millrace (`add_meniscus_water_grid_bm`), `3.2 m` diameter spoked oak waterwheel (`18` paddles, lower paddles darkened wet), single-arch Voronoi-cobble stone footbridge, burlap flour sacks, coopered barrels, wooden millstone leaning against plinth (`wallClutterWeight` zone).
- **4. Anachronism Blocklist:**
  - **NO** Roman *imbrices* or *antefixae*; **NO** Victorian cast-iron gear wheels on the exterior (keep shaft & spokes heavy pegged oak with forged iron hub bands `uMatType = 6`); **NO** New World crops or Portland-grey cement mortar.
- **5. Kit & Shader Parameters:**
  - Set `troughCenter` at the wheel-splash zone so `uTroughXZ` paints realistic dark splash sheen and emerald bryophytes across the adjacent ashlar wheel-wall; scatter `18–25` 3D `add_moss_cushion_cluster_bm` clumps along the millrace coping stones and lower roof eaves.

---

### Worked Example C: 12th-Century Cistercian Woodland Abbey Ruin (*Fontenay / Rievaulx* Grounding)
- **1. Scope Tuple:** Bernardine Romanesque-to-Early-Gothic transition (`c. 1140–1210`), secluded wooded valley, temperate deciduous glade, ruined monastic Chapter House bay & cloister *lavabo* arcade.
- **2. Archaeological & Museum Grounding:**
  - *Comparanda:* Fontenay Abbey, Rievaulx, and Fountains Abbey architectural surveys (OpenAlex) + Met Cloisters medieval limestone capitals/lancet arcades (`collectionapi.metmuseum.org`, `department = The Cloisters`) + Wikimedia Commons Cistercian ruin photography.
- **3. Extracted Architectural Grammar:**
  - Strict Bernardine restraint: zero polychrome fresco or figurural gargoyles — pure chiseled oolitic limestone (`subType = 0`, `54%`) and pale travertine/freestone (`subType = 3`, `24%`) geometry catching low golden-hour raking light!
  - Broken Wall Crests: Step upper ashlar courses down raggedly along diagonal ruin fracture lines; **never leave flat planar box tops on ruined walls** — dress exposed core rubble (`subType = 4`, `mat_idx = 6` mortar) and crown horizontal ledges with plump `add_moss_cushion_cluster_bm` domes.
  - Pointed Lancet Arches & Open Tracery: Two-center pointed voussoir arches with unglazed open stone mullions (`0` `WindowGlass` panes in ruined open bays!). Scatter `6–9` tumbled beveled voussoir & column-drum blocks half-sunk (`-4 cm`) into the meadow grass (`obstacle_circles` registered in `build_voronoi_cobbles_bm`).
  - Cloister *Lavabo*: Octagonal/circular stone fountain basin (`wellCenter`) with calm meniscus water and floating notched lily pads (`add_notched_lily_pad_bm`).
- **4. Anachronism Blocklist:**
  - **NO** glowing Dusk window panes in unroofed ruined arches (`chimneyTop: null`, `lanterns` limited to at most `1` pilgrim iron cresset or `[]`); **NO** domestic laundry lines or tavern signs; **NO** flamboyant 15th-century Perpendicular fan-vaulting in a 12th-century Bernardine elevation.
- **5. Kit & Shader Parameters:**
  - Signature *Tiny Glade* ruin motif: grow lush `Y`-forking `#3f2e22` bare-twig ivy (`grow_forking_planar_ivy`) up the stepped buttresses and drape `4–6` delicate swaying tendrils (`add_wispy_hanging_tendril_bm`) inside the open stone lancet arches; surround with `oak`/`golden` woodland and tall lupine/white-clover meadow.

---

### Worked Example D: 18th-Century Edo-Period Mountain *Minka* (*Hida / Kitayama* Grounding)
- **1. Scope Tuple:** Mid-Edo Period (`c. 1700–1800`), central Honshu mountain valley, humid continental four-season forest, rural *irimoya* timber homestead with *engawa* veranda and stone *tsukubai*.
- **2. Archaeological & Museum Grounding:**
  - *Comparanda:* Met Museum Asian Art Edo architectural screens & woodwork + Wikimedia Commons *minka* joinery, *ishigaki* dry-stone foundations, *kawara* tile details, and *tsukubai* garden basins.
- **3. Extracted Architectural Grammar:**
  - Foundation & Modular Grid: Based on the *ken* (`~1.82 m`) post bay module. Raised timber floor (`+0.52 m`) supported on short cypress posts resting atop individual river-boulder pad-stones (*tsuka-ishi*, `subType = 1`) and a battered polygonal river-stone plinth.
  - Wall Elevation: Lower exterior wainscot in vertical charred-cedar *yakisugi* planks (`#362c28`, `uMatType = 4`), upper wall in crisp matte white *shikkui* lime plaster (`#f2ede4`, `uMatType = 1`) with exposed *hashira* posts and horizontal *nuki* tie-beams; sheltered *engawa* timber plank veranda along the sunlit garden face with sliding wood-lattice *shoji*/*amado* bays.
  - Roof: Gently concave (`sag_amp = 0.048` + upturned eaves rafters) *irimoya* hip-and-gable smoked-silver *kawara* roof (`Mat_Roof_Kawara_*` `#3d424a`..`#58606b`, `uIsSlate = 1`, `include_imbrices=True` for cylindrical *marugawara* seams) with triangular gable smoke vents (*kemuridashi* lattice — **no Western masonry chimney stack!**).
  - Courtyard & Water: Swept river-stone stepping path (`build_voronoi_cobbles_bm` with rounded `subType = 1` river flagstones), mossy *tsukubai* stone basin + bamboo *kakehi* spout (`wellCenter`), and carved granite *kasuga-doro* stone lantern (`lanterns` anchor).
- **4. Anachronism Blocklist:**
  - **NO** Western brick/stone chimney protruding through the ridge; **NO** semicircular Roman stone arches or hinged European shutters with S-straps; **NO** Mediterranean terracotta orange tiles (`uIsSlate` must be `1` for smoked *ibushi-gawara*).
- **5. Kit & Shader Parameters:**
  - Windows: Assign `Mat_Window_Shoji` (`WindowGlass` matcher, `subType = 1` on `60%` of *shoji* bays) so paper-lattice panels stay calm matte slate-ivory by day and glow softly with warm interior hearth light at Dusk (`uTimeOfDay > 0.80`); frame the glade with `pine`, `blush` mountain cherry/maple, and lush 3D bryophyte moss cushions (`uMatType = 5`).

---

## 7. Multi-Culture Outbuildings, Hydraulics & Animated Historical Machinery Mapping Table

Every working farmstead, port quarter, or workshop yard across our **17-culture engine** (`src/engine/types/cultureTheme.ts`) must translate generic "storage / mill / workshop / cart" slots into **period-authentic regional outbuildings and `Freeze`-safe `update(elapsed)` machinery**:

| Cultural Horizon (`CultureId`) | Granary & Bulk Storage | Animated Processing & Hydraulic Machinery (`update(elapsed)`) | Craft, Kiln & Thermal Workshops | Period Transport, Apiary & Wayside Sacred | Hard Chronology & Anachronism Blocklist |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Roman** (`roman`) | ***Horreum*** raised `+0.48 m` on 8 chamfered tufa *suspensurae* piers + swaying gable sack hoist; cylindrical *opus listatum* ***Turris Granaria*** silo + bronze-hooped *modius*. | ***Torcularium***: planetary rotary ***trapetum*** (counter-rolling lava *orbes* `wheelSpin = -orbit * (0.20/0.235)`) + `2.15 m` oak ***prelum*** lever & helical boxwood ***coclea*** screw + twin *lacus* oil vats; hourglass Vesuvian ***mola asinaria***. | ***Fabrica***: pegged oak *mensa materiaria* (*uncus* holdfast, *runcina* plane, H-frame *serra* saw) + tufa *caminus* forge (`< 0.85` embers, concertina leather *follis* bellows, *incus* anvil); vaulted brick ***furnus*** oven + 8-wedge *panis quadratus*. | Solid tripartite-wheel ***plaustrum*** + twin-bow *iugum* ox-yoke; 6 woven-osier/cork ***alvearia*** hives + 24 figure-8 Lissajous bees; pedimented ***Compitum Larum*** shrine. | **BLOCK:** Rooftop house chimneys, spoked iron carriage wheels on farm carts, post-1492 maize/tomatoes/agave. |
| **Classical & Hellenistic Greek** (`greek`) | Half-buried ribbed terracotta ***pithoi*** storeroom (*pitheon*) under `19°` *keramides* shed + limestone ashlar granary bay. | Cylindrical stone roller olive crusher (*trapetes*) + **stone-weight lever beam press** (suspended pierced limestone *litra* weights oscillating subtly on hemp ropes, pre-screw!). | Open porticoed ***ergasterion***: beehive updraft black/red-figure pottery kiln (`< 0.85` vent glow) + bronze-casting pit & *klibanion* bread dome. | Pack donkeys with woven panniers + 2-wheeled country *hamaxa*; horizontal terracotta cylinder beehives (*kypsele*); roadside square ***herma*** pillar or pedimented *naiskos*. | **BLOCK:** Roman concrete domes, helical wood screws before late Hellenistic Archimedes/Hero horizon, brick house chimneys. |
| **Ancient Egyptian** (`egyptian_old_kingdom`, `egyptian_new_kingdom`) | Whitewashed mudbrick **beehive *shenu* grain domes** with upper wooden hatch shutters & exterior mudbrick/acacia access stairs + scribe's tally court. | Riverbank **counterweighted *shaduf* water-sweep** (`pivot.rotation.z = sin(elapsed * 0.75) * 0.28` dipping leather/reed bucket into Nile inundation basin + mudbrick *malqaf* windcatchers). | Mudbrick **bakery & *t-heneket* brewery court** (conical clay bread moulds stacked over glowing `< 0.85` ember pits + malted-barley mash vats) + Tura limestone dressing shelter (`giza`). | **Lubricated cedar/acacia timber ox-sledges** (wet-sand pourer at prow) & bipod-mast Nile cargo boats; mud-sealed horizontal Nile reed-tube hives; limestone offering stela. | **BLOCK:** Geared animal *sakieh* wheels in Dynastic eras, spoked carts/horses/chickens/camels at Old Kingdom `giza`, red roof tiles. |
| **Maya & Mexica / Aztec** (`mesoamerican`) | Elevated pole-and-palm-thatch ***troje*** / bulbous mud-daubed ***cuezcomatl*** maize crib + rock-cut plastered ***chultun*** rainwater cistern. | Shaded sapote-post *ramada* with three-legged volcanic basalt ***metate* & *mano*** maize-grinding stones + cacao roasting *comal* griddle & *chinampa* canal scoop irrigation. | Obsidian blade knapping & jade lapidary bench + domed adobe/stone ***temazcal*** / ceramic kiln (`< 0.85` firebox coals) + maguey/cotton backstrap-loom arbor. | **Human *tlameme* tumpline porters** & flat-bottomed dugout ***acalli*** canal canoes; hollow log ***jobón*** stingless *Melipona* bee logs under thatch A-frame; stepped *talud-tablero* altar. | **BLOCK:** **ALL** wheeled vehicles, waterwheels, iron/bellows smithies, Old World ungulates (horses, cattle, sheep, pigs), chickens, wheat. |
| **High Medieval / Cotswold** (`hanseatic` / English manor) | Timber-framed granary raised on **mushroom-capped limestone *staddle* stones** (`+0.55 m` rodent gap) + buttressed stone tithe barn. | Dressed-ashlar ***leat* millrace**, timber sluice gate, and **spoked oak undershot/breastshot waterwheel** (`wheel.rotation.z = -elapsed * 0.85`, wet-darkened lower paddles) driving upper millstones. | Half-timbered **village smithy** (double-chambered pear-shaped leather bellows + stone hearth hood + horned iron anvil) + wattled bakehouse clay oven. | Spoked 4-wheeled oak harvest **wain** + wooden wheelbarrow; coiled straw ***skep*** beehives in recessed stone *bee-boles*; carved limestone wayside cross / lychgate. | **BLOCK:** Classical *antefixae*/*imbrices*, Victorian cast-iron exterior spur gears, Portland cement, potatoes/maize/sunflowers. |
| **Qin–Han & Tang–Ming Chinese** (`qin_han`, `tang_ming`) | Rammed-earth & grey-brick ***cang* tribute granaries** with concave *juzhe*/*xieshan* grey-tile eaves, ventilated timber eaves grilles & tally pavilion. | Bamboo-and-cypress **vertical river waterwheel** or inclined wooden **dragon-backbone *shuiche* chain-pump** (`sprocket.rotation.z = elapsed * 1.1`) + *caoyun* canal lock timber capstans (`canal`). | Double-acting wooden **piston box-bellows (*fengxiang*)** (`handle.position.x` reciprocating stroke) feeding cross-draft stoneware/terracotta kiln (`qin`) or iron forge + stone rotary *mo* quern. | Center-wheel wooden ***duche* wheelbarrow** & flat-prow *caoyun* grain barges; woven bamboo mud-plastered hives; upturned-eave ***Tudigong*** earth-god shrine. | **BLOCK:** European medieval windmill sails, Western masonry rooftop chimneys, Qing queues in Qin/Tang eras, New World maize before late Ming. |
| **Venetian Lagoon** (`venetian`) | Istrian-stone plinth ***fondaco* salt/grain warehouse** with arched *porta d'acqua* water-gate (emerald marine algae tide-line `0..0.38 m` + salt efflorescence). | Sloped timber ***squero* galley slipway** with rotating wooden **careening capstan & multi-sheave rope tackle** (`capstan.rotation.y = elapsed * 0.55`) + *tana* hemp ropewalk spinning hooks. | Pine-pitch **caulking cauldron hearth** (`< 0.85` amber fire under blackened copper kettle + rising wisp) + oar/spar adze carpenter's trestles & flared brick ***fumaioli*** chimney pots. | Slender **triangular-lateen** harbor lighters & *peata* cargo barges moored to striped ***bricole*** piles; carved Istrian ***vera da pozzo*** courtyard sand-filter cistern + corner *capitello* niche. | **BLOCK:** Post-1571/1692 Arsenale gate ornament in `1560` setting, square-rigged Atlantic hulls inside lagoon canals, open meadow lawns. |
| **Dutch VOC & Hanseatic** (`dutch_voc`, `hanseatic`) | 5-tier stepped red-brick ***Treppengiebel* / *trapgevel* *Speicher*** warehouse with projecting ridge ***Luken* cathead hoist beam** & swaying spice/salt sack. | Riverside timber **human-powered *Tretkran* treadwheel quay crane** (`drum.rotation.x = sin(elapsed * 0.45) * 0.9`, slewing jib) or lattice-sail **wind-powered polder/post mill** (`sails.rotation.z = elapsed * 0.72`). | **Cooperage yard** (steaming oak barrel staves over `< 0.85` cresset brazier, iron hoop-driver, stacked herring/salt casks) + tarred rope & sail loft. | Clinker Baltic ***Kogge*** cogs (`hanse`) or Dutch *vlieboot* canal lighters (`voc`) + low dock sledges & wooden hand-barrows; weigh-house (*Waag*) scale canopy. | **BLOCK:** Outdoor tropical clove/nutmeg/pepper trees growing in Amsterdam soil, steam stacks before 1780, modern steel container cranes. |
| **Early Industrial & Postwar** (`georgian_british`, `victorian_industrial`, `postwar_japanese`) | London stock-brick / polychrome engineering-brick bonded **tea/bullion/ordnance vaults** (`eic`, `mint`, `woolwich`) & 5S concrete parts bays (`toyota`). | **Boulton & Watt oscillating walking-beam (`beam.rotation.z = sin(elapsed * 1.8) * 0.16`) + spoked cast-iron flywheel (`wheel.rotation.z = elapsed * 1.8`)** driving overhead line-shaft pulleys & coining/lathe presses. | **Sawtooth northlight machine/assembly sheds** (`sawtooth_northlight`), brick annealing & cupola furnaces (`< 0.85` furnace mouth glow + tall `1.45 m` brick chimney wisps), riveting/welding jigs. | Narrow-gauge iron yard **rail bogies**, cast-iron hand-cranked quay jib cranes, or hand-pushed slate-blue ***kanban* parts trolleys** (`toyota` 1965). | **BLOCK:** Modern shipping containers or hi-vis neon vests in 18th/19th-c. yards; modern denim/trainers at 1850 `woolwich`; robotic arms in 1965 `toyota`. |
