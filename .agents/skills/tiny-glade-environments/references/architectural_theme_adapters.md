# Translating Any Architectural Theme into the Tiny Glade Aesthetic

Every *Tiny Glade* scene shares **invariant diorama DNA** regardless of historical period or geography:
- **Plump Toy-Scale Chamfers:** Every dressed stone, brick, timber beam, and roof tile has `1.0–2.0 cm` physical bevels (`edgeMask = 1.0`) and physical dark mortar/seam gaps (`4–14 mm`).
- **Gentle Hand-Built Imperfection:** Subtle upward wall taper (`1.2–1.8%`), slight central roof-ridge sag (`3–5 cm`), `±1.5°` per-tile pitch jitter, and `2–3` weathered slipped eaves tiles.
- **Painterly Desaturated Harmony:** Warm cream/ochre/terracotta/honey-stone sunlit surfaces balanced against cool lavender-plum (`#3b263e`) contact AO, sage-olive (`#698842`) foliage, and cerulean-jade (`#336e78`) meniscus water.
- **Emergent Context Clutter:** Props cluster organically in wall-base and corner pockets (pots, barrels, stacked firewood, ladders, washing lines, lanterns, flowerboxes) — never scattered randomly in open grass.

---

## Theme Adaptation Matrix (8 Ready-to-Build Worlds)

### 1. Roman *Villa Rustica* / Campanian Farmstead
- **Walls:** Smooth cream limewash *intonaco* (`#ead6b8`) over a `0.85 m` Pompeian-red socle (`#9e4838`), accented by stepped *opus vittatum mixtum* patches (alternating `6 cm` Roman *lateres* bricks `subType=5` and `11.5 cm` tufa blocks `subType=2`).
- **Roofs:** Low-pitch (`22°–26°`) pan *tegulae* + half-round *imbrices* + eaves *antefixae*; corner dovecote *turris* with 10-course bell-flared conical *tegulae* and pinecone terracotta finial.
- **Signature Features:** Tuscan *porticus* columns (red lower shaft, cream upper shaft), partially buried *dolia defossa* wine jars with lids, *trichila* cedar grapevine pergola, stone *puteal* well + rectangular *labrum* trough, arched *porta* gate, Mediterranean cypresses & umbrella pines.

### 2. Medieval Half-Timbered Watermill & Raceway
- **Walls:** Ground story in multi-rock fieldstone/river-cobble ashlar (`subType=1,4`); jettying (`+18 cm` overhanging) upper story in warm cream daub panels framed by aged oak posts, sill beams, and curved diagonal braces (`Mat_Timber_Cedar`, `uMatType=4`) pinned with tiny wooden pegs.
- **Roofs:** Steeper (`38°–44°`) mossy clay plain-tile or weathered blue-grey slate shingles (`#5a6875` eaves -> `#7e8c96` sun-bleached ridge) with gabled sack-hoist dormer.
- **Signature Features:** Stone millrace channel with calm meniscus water upstream, timber spoked waterwheel (`add_lathe_bm` + radial paddles, wet darkened lower paddles!), stacked grain sacks/barrels on timber loading dock, arched stone footbridge.

### 3. Ruined Woodland Gothic Abbey / Sanctuary
- **Walls:** Coursed honey limestone & ivory travertine (`subType=0,3`) with stepped buttresses and **ragged broken wall crests** (step courses down organically at ruin breaks; cap exposed wall tops with `add_moss_cushion_cluster_bm` and grass tufts!).
- **Arches & Tracery:** Two-center pointed lancet arch voussoirs (left arc centered at `cx + e`, right arc centered at `cx - e`, meeting at a pointed keystone) + delicate stone mullion tracery (no glass in ruined bays!).
- **Signature Features:** Lush `Y`-forking bare-twig ivy climbing broken piers and hanging wispy tendrils inside open stone arches (`tg_01.jpg` motif), mossy fallen voussoir blocks in tall lupine/clover meadow, sunken stone cloister fountain basin.

### 4. Fairytale French / Loire Turret Chateau
- **Walls:** Pale chalk-ivory limestone ashlar & smooth warm stucco (`#efe3cf`) with molded inter-story stringcourses and corbeled stone machicolation brackets under parapets.
- **Roofs:** Steep (`52°–60°`) concave witch-hat conical turrets (`r(s) = R * (1 - s)^1.22`) and hipped slate roofs (`#3f4f5e` -> `#687b8c` with golden *Xanthoria* lichen flecks) crowned by slender lead/copper finials and tiny pitched lucarne dormers.
- **Signature Features:** Multi-arch stone causeway viaduct over a lily-pad moat, stepped spiral exterior turret stairs, festive cloth bunting strings (`Domus_WashingLine_Cloths` vertex wind sway) between towers.

### 5. Cotswold / English Honey-Stone Manor & Lane
- **Walls:** Predominantly warm oolitic honey limestone (`subType=0`, `65%`) mixed with travertine and fieldstone (`35%`), prominent alternating corner quoins, mullioned casement bays with leaded diamond panes and flowerboxes.
- **Roofs:** Diminishing-course stone-slate gables (wider, thicker slabs at eaves `gradT=0` tapering to smaller, thinner courses near the ridge `gradT=1`!) with tall twin diagonal-shafted stone chimneys.
- **Signature Features:** Winding dry-stone sheepfold walls (`build_diverse_stone_wall_curve` capped with vertical cock-and-hen coping stones instead of clay tiles!), lychgate timber entrance, wooden wheelbarrow, beehives (*skeps*), hollyhocks & foxgloves.

### 6. Alpine / Nordic Timber & Boulder Homestead
- **Walls:** Heavy river-boulder plinth (`0.6 m` high) supporting interlocking saddle-notched horizontal larch/pine logs (`add_lathe_bm` / beveled octagons with pale `Mat_Timber_LogEnd` cut ends protruding `14 cm` at corners!).
- **Roofs:** Low-pitch (`20°–24°`) birch-bark & timber plank eaves retaining a lush **living turf & bryophyte moss roof** (`Villa_Moss_Cushions` + short meadow grass tufts & daisies instanced directly across the roof plane!).
- **Signature Features:** Split-rail timber fences, covered outdoor firewood log stacks, stone root-cellar mound built into terrain hillside (`tg_10.jpg` motif), pine & golden birch woodland ring.

### 7. Japanese *Minka* / Mountain Shrine Glade
- **Walls:** Dark charred-cedar *yakisugi* lower wainscot (`#362c28`) + crisp white *shikkui* lime plaster upper panels (`#f2ede4`) framed by exposed cypress posts & *nuki* tie-beams, set atop fitted polygonal dry-stone foundation boulders.
- **Roofs:** Gently concave *irimoya* hip-and-gable smoked-silver *kawara* tile roof (`#3d424a` eaves -> `#5c636e` ridge, cylindrical *marugawara* ridge stacks + round eaves end-caps) with upturned corner rafters.
- **Signature Features:** *Engawa* raised timber veranda, *tsukubai* stone water basin fed by a bamboo *kakehi* spout (calm meniscus water + floating maple leaves/petals!), carved stone *toro* lanterns (`lanterns` anchors), mossy stone steps, blush cherry/maple & pine trees.

### 8. Venetian / Maritime Canal Bridge & Boathouse
- **Walls:** Weathered warm terracotta brick (`subType=5`, `55%`) with flaking salmon/ochre stucco (`#dfb095`) revealing brick patches below, and white Istrian-stone (`subType=3`) water-level plinths, corner quoins, and Gothic/round window frames.
- **Water & Weathering:** Canal fills the lower diorama plane (`y = 0.0`); boost green-emerald marine algae tide-line (`y = 0.0..0.38 m`) and pale salt-crust efflorescence (`y = 0.42..0.75 m`) on submerged masonry!
- **Signature Features:** Single-span segmental stone arch canal bridge with stepped stone treads & balustrade, striped timber mooring *bricole* piles with hemp ropes, recessed arched water-gate (*porta d'acqua*), flared funnel chimney pots (*fumaioli*), hanging laundry lines spanning across the canal.
