# Masonry, Roofs, Cobbles & Courtyard Props — Mathematical & BMesh Recipes

Complete mathematical derivations, dimensions, and `bmesh` patterns implemented in [`scripts/tg_mesh_kit.py`](../scripts/tg_mesh_kit.py) for crafting *Tiny Glade*-grade procedural architecture in Blender 4.x / 5.0.

---

## 1. Smooth Bowed Plaster Walls & *Opus Vittatum* Masonry Patches

### 1.1 Smooth Hand-Troweled Plaster Walls (`create_smooth_plaster_wall_obj`)
*Tiny Glade* stucco walls are warm, silky, hand-built forms — **never** displaced with high-frequency 3D noise (`> 0.005`), which creates "cottage-cheese" triangle facets under grazing sun.

- **Topology:** Start from a `1x1x1` cube scaled to `(sx, sy, sz)` and subdivide all edges (`cuts = 7`, `use_grid_fill = True`) so every wall face is an even quad grid.
- **Upward Taper & Gentle Sinusoidal Belly:** Let normalized height be $z_{\text{fac}} = \text{clamp}\!\left(\frac{z + s_z/2}{s_z}, 0, 1\right)$:
  $$\text{taper}(z_{\text{fac}}) = 1.0 - 0.014\,z_{\text{fac}}, \qquad \text{bow}(z_{\text{fac}}) = 0.006\,\sin(\pi z_{\text{fac}})$$
  $$x' = x\cdot\text{taper} + \text{sgn}(x)\,\text{bow}, \qquad y' = y\cdot\text{taper} + \text{sgn}(y)\,\text{bow}$$
- **`_tg_detail` Metadata:** `pack_meta(piece_hash=0.37, sub_type=0, grad_t=z_fac, edge_mask=0.0)` with `smooth=True` polygon shading so Three.js paints smooth rising foundation dampness near $z_{\text{fac}} = 0$ and warm sunlit limewash toward the eaves ($z_{\text{fac}} = 1$).

### 1.2 Exposed Flaking-Stucco Patches (`add_opus_vittatum_patch_bm`)
Authentic exposed masonry (*opus vittatum mixtum*) sits snugly inside flaking plaster rather than floating like giant Lego bricks:
- **Recessed Mortar Backing Plate:** A `14 mm` thick dark lime-mortar slab (`mat_idx = 6`, `sub_type = 4`) placed `6 mm` proud of the plaster surface so every `6 mm` stone joint shows dark mortar behind it.
- **Alternating Brick & Stone Courses:** Even rows use flat Roman terracotta *lateres* (`ch = 6.2 cm`, `bw = 22–30 cm`, `sub_type = 5`); odd rows use dressed tufa/limestone blocks (`ch = 11.5 cm`, `bw = 17–25 cm`, `sub_type = 0..4`).
- **Organic Flaking Outline:** Modulate row width by a sine envelope across normalized patch height $t_{\text{row}} \in [0, 1]$:
  $$w_{\text{row}}(t_{\text{row}}) = W \cdot \bigl(0.65 + 0.35\sin(\pi t_{\text{row}})\bigr) \cdot \mathcal{U}(0.82, 1.00)$$
  Blocks project only `1.8–2.5 cm` proud of the wall (`depth = 2.2 cm`, `p_off = 1.4 cm`).

---

## 2. Corner Quoins, Belt Stringcourses, Sill Corbels & Relieving Arches

### 2.1 Alternating Long-and-Short Stone Quoins (`add_alternating_corner_quoins_bm`)
- Alternate block lengths at each building corner $(c_x, c_y)$:
  - Even courses: $l_x \in [0.52, 0.62]\text{ m}$, $l_y \in [0.30, 0.36]\text{ m}$.
  - Odd courses: $l_x \in [0.30, 0.36]\text{ m}$, $l_y \in [0.52, 0.62]\text{ m}$.
  - Course height $b_h \in [0.27, 0.33]\text{ m}$ with `10 mm` mortar bed reveal (`bh - 0.010`) and `4.8 cm` outward proudness beyond the plaster corner:
    $$\mathbf{c}_{\text{quoin}} = \bigl(c_x - s_x(l_x/2 - 0.048),\; c_y - s_y(l_y/2 - 0.048),\; z_{\text{cur}} + (b_h - 0.010)/2\bigr)$$
- **Re-Entrant Wing Rule:** Always pass `skip_pred` to omit quoins at interior L-wing junctions or below abutting lean-to roofs so zero orphan stones poke into adjacent rooms or porticoes.

### 2.2 Molded Inter-Story Belt Stringcourse (`add_belt_stringcourse_bm`)
- Divide facade span into `12–16` dressed blocks (`depth = 8.5 cm`, `height = 10.5 cm`, `bevel = 14 mm`) seated `2.2 cm` proud of the plaster at floor-joist height ($z \approx 2.18\text{ m}$).
- Rhythmically interleave terracotta brick headers every third segment (`bi % 3 == 1 -> sub_type = 5`) and pass `skip_t_ranges` across tall arched doorways so the belt cleanly frames openings.

### 2.3 Brick Relieving Arches, Twin Sill Corbels & 4-Strip Hollow Flowerboxes
- **Cambered Brick Relieving Arch:** Above timber window lintels ($z_{\text{lintel}} = z_w + h_w/2 + 0.068$), place 7 small tilted blocks ($u \in [-1, +1]$) along a shallow parabolic rise:
  $$z_{\text{rel}}(u) = z_w + \frac{h_w}{2} + 0.205 + 0.032(1 - u^2), \qquad \theta_{\text{tilt}}(u) = -0.22\,u$$
  alternating `sub_type = 5` (Roman brick) and `sub_type = 2` (Rose Tufa).
- **Twin Stone Corbels & Hollow Flowerbox Rim:**
  - Support every window sill (or flowerbox at $z_w - h_w/2 - 0.222$) from **below** with two carved stone brackets at $\pm 0.34\,w_w$.
  - Construct the flowerbox lip as **4 separate perimeter rim strips** (`rim_t = 3.2 cm`) surrounding the recessed `earth_bed` slab (`box_w - 5.5 cm` $\times$ `box_d - 5.5 cm`) so soil and terracotta have **zero solid mesh intersection**.

---

## 3. Radial Wedge Voussoirs & Single-Tangent Clipped Spandrels

### 3.1 True Radial Wedge Arch Voussoirs (`add_true_arch_voussoirs_bm`)
Never build stone arches out of rotated rectangular boxes (which pinch at the intrados and gape at the extrados).
1. **Recessed Mortar Ring:** Extrude an `n_voussoirs * 2` semicircular ring (`r_inner + 2.5 cm` to `r_outer - 3.5 cm`, recessed `3.5 cm` on front/back faces) assigned to `mortar_mat_idx = 6`.
2. **2-Subsegment Radial Wedges:** For voussoir $i \in \{0, \dots, N-1\}$ with angular mortar joint $\Delta\theta_{\text{gap}} = \text{gap}_{\text{linear}} / \max(0.3, r_{\text{in}})$:
   - Sample 3 angles $(\theta_0, \theta_{\text{mid}}, \theta_1)$ so curved intrados and extrados follow the true circle.
   - Boost the central keystone ($i = \lfloor N/2 \rfloor$, `sub_type = 3` Ivory Travertine) radially by `+5.5 cm` and in depth by `+3.8 cm`.
   - Bevel **only outer boundary edges** (excluding edges whose both endpoints lie in `mid_verts`), then `bmesh.ops.poke` the front/back faces (`|n_y| > 0.8`) so `edge_mask` interpolates from `1.0` at the stone bevel to `0.0` across the dressed face.

### 3.2 Single-Local-Tangent Clipped Arch Spandrels (`add_clipped_arch_spandrel_bm`)
Filling the triangular spandrel between a semicircular arch extrados ($R_{\text{out}}$) and a raking gable cornice ($\alpha = \text{gable\_slope}$) without giant flat triangles or gaps requires exact 2D half-plane clipping:
- **Exact Crown Clearance:** Set the cornice underside peak height using the secant of the roof pitch plus a masonry margin ($\ge 11.5\text{ cm}$):
  $$Z_{\text{peak}} = Z_{\text{spring}} + \frac{R_{\text{out}}}{\cos\alpha} + 0.115$$
- **Convex Two-Plane Clipping:** Start each spandrel stone as an axis-aligned rectangle $[dx_0, dx_1] \times [z_0, z_1]$ in half-arch coordinates ($dx \ge 0$):
  1. Clip top against the raking cornice underside:
     $$\sin\alpha \cdot dx + \cos\alpha \cdot z \le \cos\alpha \cdot Z_{\text{peak}} - 0.005$$
  2. Clip inner edge against the **single local tangent half-plane** of the circular extrados evaluated at the block's midpoint angle $\beta = \text{atan2}(z_{\text{mid}} - Z_{\text{spring}}, dx_{\text{mid}})$:
     $$-\cos\beta \cdot dx - \sin\beta \cdot z \le -\sin\beta \cdot Z_{\text{spring}} - (R_{\text{out}} + 0.010)$$
  Clipping against a **single** tangent half-plane per block guarantees every clipped stone polygon remains **strictly convex**, so extrusion, `10 mm` beveling, and `bmesh.ops.poke` never create inverted bow-tie faces.

---

## 4. Sagging Gable Roofs & Bell-Flared Conical Turret Roofs

### 4.1 Sagging Gable Roofs (`add_gable_roof_slope_bm`)
- **Cozy Mid-Ridge Sag:** Displace tiles vertically by a span-wise sine curve weighted toward the ridge ($t_{\text{row}} \in (0, 1)$ from eaves to peak, $u_{\text{col}} \in (0, 1)$ along ridge):
  $$\Delta z_{\text{sag}}(u_{\text{col}}, t_{\text{row}}) = -0.052\,\sin(\pi u_{\text{col}})\,(0.4 + 0.6\,t_{\text{row}})$$
- **Eaves Craft Details:**
  - Projecting timber rafter tails (`10 x 56 x 11 cm`) + carved *mutuli* wall-top brackets (`11 x 22 x 18 cm`).
  - Slipped eaves tiles (`r == 0`, e.g. columns `3` and `11`) slid `+3.2 cm` downslope, `-1.4 cm` vertically, and yawed `3.5 deg` for hand-laid charm.
  - Half-round *imbrices* (`bevel_amt = 0.030`) along column seams + upright sculpted *antefixae* (`16 x 5.5 x 16 cm`, `bevel_amt = 0.045`) capping eaves seams.
  - Row-gradated `grad_t = t_row` (`0.07` dark weathered eaves -> `0.96` warm sun-baked ridge caps) across 5 terracotta materials (`subType = 0..4`).

### 4.2 Bell-Flared Conical Turret Roofs (`add_conical_turret_roof_bm` & `add_conical_tegula_wedge_bm`)
Rectangular boxes arranged on a cone diverge at the bottom or collide/gape near the apex. Always use curved conical-frustum wedges:
- **Bell-Flare Profile ($s \in [0, 1]$ from eaves to apex):**
  $$R(s) = R_{\text{base}}(1 - s)^{1.10}, \qquad Z(s) = Z_{\text{base}} + H_{\text{cone}}\,s^{0.96}$$
- **Inner Shadow Core:** Lathe a dark `#4f2d22` core cone inset `4.5 cm` inside $R(s)$ so zero sky pixels ever leak through tile overlaps.
- **Adaptive Ring Count & Shingle Step:** At course midpoint radius $R_{\text{mid}}$, compute $N_{\text{around}} = \max\bigl(9, \text{round}(2\pi R_{\text{mid}} / 0.33)\bigr)$ with a `3.5 mm` angular joint $\Delta\theta_{\text{gap}} = 0.0035 / \max(0.22, R_{\text{mid}})$ and odd-course stagger $\frac{1}{2}\Delta\theta$. Step each lower eaves lip `+2.8 cm` radially outward over the course below.
- **Safe Apex Bevel & Flared Finial:** Clamp top-edge bevel to $\min(\text{bevel}, 0.28\,R_{\text{top}}\frac{|\theta_1 - \theta_0|}{2}, 0.34\,\text{thick})$, stop tile courses at $s = 0.955$, and cap $s \ge 0.915$ with a lathed flared terracotta collar + pinecone finial.

---

## 5. Curved Ashlar Rings, Shoreline-Meniscus Water & Lily Pads

- **Curved Well / Fountain Ashlar (`add_curved_ashlar_ring_bm`):** Stack staggered courses (`14–16` stones/ring, `angle_offset = 0.0, 0.11, 0.33`, `gap = 8 mm`) with a wider base plinth (`r_out = 0.76 m`) and overhanging lip (`r_out = 0.67 m`), backed by an inner dark mortar sleeve (`mat_idx = 6`).
- **Shoreline-Meniscus Water Encoding:**
  - **Circular Basins (`add_meniscus_water_disk_bm`):** `6` concentric rings $\times$ `24` segments with `subType = 0` and radial `gradT = r / R` (`0.0` deep teal center $\to$ `1.0` crisp shoreline meniscus rim).
  - **Rectangular Troughs (`add_meniscus_water_grid_bm`):** `10 x 6` quad grid with `subType = 1` and Chebyshev wall proximity `gradT = max(|2*tx - 1|, |2*ty - 1|)`.
- **Notched Lily Pads & Petals (`add_notched_lily_pad_bm`, `add_floating_petal_bm`):** Fan `11` of `12` sectors (`1.82 * pi` radians) `2–3 mm` above water (`edge_mask = 0.0` center, `1.0` rim) paired with 7-sided cupped blossom rosettes.

---

## 6. Lloyd-Relaxed Half-Plane-Clipped Voronoi Cobblestones

Implemented in `build_voronoi_cobbles_bm`:
1. **Obstacle & Polyline Keep-Outs:** Reject any candidate seed $(s_x, s_y)$ or clipped polygon vertex $(v_x, v_y)$ inside building footprints, column/post plinths, pottery bases, or within clearance distance of `wall_polylines` (`dist_point_to_polyline_2d < 0.48 m`).
2. **2-Pass Repulsive Relaxation:** Push neighbors closer than `0.40 m` apart by `0.16 * (0.40 - d)`, accepting the relaxed position only if `!blocked(nx, ny)`.
3. **Half-Plane Voronoi Clipping with `MORTAR_HALF_GAP = 0.014`:** Start each seed as a 9-gon of radius $r_{\max} \in [0.13, 0.26]\text{ m}$. For every neighbor $(o_x, o_y)$ within $2.4\,r_{\max}$ with unit vector $\hat{\mathbf{n}} = \frac{(o_x - s_x, o_y - s_y)}{d}$, clip against:
   $$n_x x + n_y y \le n_x \frac{s_x + o_x}{2} + n_y \frac{s_y + o_y}{2} - 0.014$$
   yielding a uniform `2.8 cm` grass/mortar seam between adjacent flagstones so meadow grass tufts sprout naturally between stones without bare dirt moats.
4. **3D Extrusion & Top-Face Poke:** Extrude from `z_ground - 0.02` to `z_ground + U(0.046, 0.064)`, bevel top-rim edges (`16 mm`), and `bmesh.ops.poke` upward faces (`n_z > 0.92`) for `edge_mask = 0.0` at stone centers.

---

## 7. Recursive `Y`-Forking Bare-Twig Ivy & 3D Moss Cushions

### 7.1 Crooked Woody Ivy & 3D Keep-Out Filtering (`grow_forking_planar_ivy`)
Never stamp green leaf ribbons along splines ("green caterpillars") or wrap posts in mathematical `cos/sin` helices.
- **2D Planar Space-Colonization:** Step `8.5–13 cm` along wall tangent axes $(\hat{\mathbf{u}}, \hat{\mathbf{v}})$ at `7–11 mm` proud of $\hat{\mathbf{w}}_{\text{normal}}$, adding angular wander $\mathcal{U}(-0.34, +0.34)\text{ rad}$ and gentle upward phototropism on primary stems.
- **Window/Door Tangential Deflection:** When $(u, v)$ enters a 2D `(kx0, kx1, kz0, kz1)` keep-out box, snap outside the nearest jamb/sill edge (`3 cm` margin) and steer tangentially along the frame, organically framing openings.
- **`Y`-Bifurcation & Bare Tips:** Fork side shoots at `32–60 deg` (`0.55–1.05 rad`, `r0 *= 0.62`, `depth <= 3`). Sweep `#3f2e22` 5-sided bark tubes (`16 mm -> 1.8 mm`) and leave the final `16–38%` (`bare_tip_frac`) of outer shoot tips completely bare.
- **Herringbone Petioles & `LEAF_3D_KEEP_OUTS`:** Step each discrete leaf `18–30%` of `leaf_size` laterally off the stem (`emit_single_3d_leaf`) so the central dark twig stays visible; test **both** `p_leaf` and `p_tip = p_leaf + raw_dir * leaf_size` against 3D `(x0, x1, y0, y1, z0, z1)` keep-out AABBs so zero 3D leaves or blossoms cross window glass or shutters.
- **Wispy Pergola Tendrils (`add_wispy_hanging_tendril_bm`):** Hang slender `4.5 mm -> 1.6 mm` swaying vertical drops beneath rafters and beams.

### 7.2 Plump Multi-Lobe 3D Moss Cushions (`add_moss_cushion_cluster_bm`)
- **Golden-Angle Lobe Clustering:** Arrange `2–4` overlapping lobes at $\theta_i = 2.39996\,i + \mathcal{U}(-0.4, 0.4)$ oriented to `surf_normal` on damp roof valleys, eaves, well rims, stone steps, and boulder shelves.
- **`ico_ret["verts"]` Rule:** Create a 2-subdivision icosphere via `ico_ret = bmesh.ops.create_icosphere(bm_moss, subdivisions=2, radius=1.0)` and iterate `ico_ret["verts"]` directly. Flatten the underside (`h_val = max(-0.12, local.z)`), squash height by `0.36 * l_rad`, perturb with 3D Perlin noise, and pack `_tg_detail = (ph, mat_i, dome_t, 1.0 - dome_t)` so Three.js applies chartreuse-gold grazing rim velvet (`pow(1 - |N.V|, 1.75)`) on cushion crowns and damp crevice darkening around the tucked perimeter.

---

## 8. Multi-Culture Roof Silhouettes, `-0.26..-0.34 m` Plinth Skirts & Centered-Pivot Machinery Recipes

Whether authoring hero `.glb` meshes in `tg_mesh_kit.py` or material-merged Three.js batches in `OutbuildingBatch` (`src/scene/romanOutbuildings.ts`) and `createCulturalBuildingMesh` (`src/engine/architecture/tinyGladeBuildingKit.ts`), apply these exact cross-cultural geometric formulas:

### 8.1 All 9 Cultural Roof & Structural Generators
1. **Roman *Tegulae* & *Imbrices* (`terracotta_tegulae`):** `21°–25°` pitch, span-wise mid-ridge sag $\Delta y = -\text{sag}_M(1 - u^2)$, half-round *imbrices* cover seams, eaves *antefixae*, and zero domestic brick chimneys.
2. **Greek Classical Marble/Limestone Pediment:** Low `18°–20°` *keramides* gable framing a recessed triangular Pentelic/limestone tympanum (`gableTaper = 0.985`) + raking geison cornice above fluted Doric/Tuscan colonnades.
3. **Egyptian Flat Mudbrick Terrace + *Malqaf* Windcatchers + Palm Columns (`flat_mud_terrace`):** Battered walls (`2.8–3.6%` inward taper), recessed plastered mud deck (`wallH + 0.06 m`), `0.36 m` perimeter parapet, projecting sycamore/palm ceiling joist ends (`wallH - 0.16 m`), triangular open-north ***malqaf*** rooftop wind-scoops, and lathed **bundled palm-frond / papyrus-bell capitals**.
4. **Tang / Ming Chinese Curved *Xieshan* / *Juzhe* Eaves (`curved_grey_tile`):** Concave slope profile $y(u, v) = v^{1.38} H_{\text{ridge}} - \text{sag}_M(1 - u^2)$ combined with upturned corner eaves $\Delta y_{\text{corner}} = |u|^{2.6}(1 - v)\cdot 0.22\text{ m}$ (`u in [-1, 1]` along ridge, `v in [0, 1]` eave-to-ridge), smoked grey tiles, and crimson timber posts.
5. **Mesoamerican Stepped *Talud-Tablero* & Palm Thatch / Glazed Crenellations (`palm_thatch` / `glazed_crenellated`):** Steep bundled `palm_thatch` (`42°–48°`) for Maya *na* dwellings; sloped ***talud*** base + cantilevered painted ***tablero*** frieze (`0.72 * wallH`) + pierced masonry ***crestería*** roof-comb (`+1.50 m`) for monuments; cobalt glazed friezes + `0.52 m` stepped merlons for Neo-Babylonian.
6. **Gothic / Chateau / Georgian Steep Slate & Mansards (`slate_mansard`):** Dressed-stone cornice (`wallH + 0.08 m`) + steep lower slate skirt (`min(1.35 m, 0.24 * minSpan)`) + `22°` upper hipped deck (`uIsSlate = 1`).
7. **Dutch VOC & Hanseatic Stepped / Crow-Stepped Brick Gables (`stepped_brick_gable`):** `5` stepped brick *Treppengiebel* / *trapgevel* tiers (`tierW = width * (1 - 0.82 * s/5)`) crowned with `6 cm` sandstone coping caps + projecting **`0.95 m` upper-gable *Luken* timber hoist cathead beam** on warehouses and granaries.
8. **Ottoman / Byzantine / Silk-Road Lead & Mudbrick Domes (`mudbrick_vault`):** Parapet collar + multi-bay grid (`round(topW / 3.4)`) of 2-tier octagonal/chamfered lead or turquoise-brick domes (`domeRise = 0.42 * minBay`) + elevated pointed ***pishtaq*** portal frame.
9. **Early Industrial & Postwar Sawtooth Northlight (`sawtooth_northlight`):** Multi-bay (`round(depth / 3.2)`) south-sloping corrugated decks paired with steep north-facing (`-Z`) metallic clerestory glazing strips + `1.45 m` foundry brick stacks.

### 8.2 Cross-Cultural Outbuilding & Centered-Pivot Machinery Construction Matrix

Every articulated rotor or lever MUST be built around local `(0, 0, 0)` inside its own `THREE.Group` / Blender empty so `Freeze`-safe `update(elapsed)` rotations never wobble:

| Tradition | Signature Outbuildings & Plinth Skirt | Centered-Pivot Machinery Primitives (`addLatheProfile` / `addChamferedBlock` / `addTube`) |
| :--- | :--- | :--- |
| **Roman** | *Horreum* (`8` *suspensurae* piers, `-0.30 m` shoes), *Turris Granaria* (`-0.34 m` circular plinth, `3` *opus listatum* belts, `15`-ring flared cone), *Torcularium*, *Fabrica*, *Pistrinum/Furnus*, *Compitum*, *Apiarium*, *Plaustrum*. | **Planetary *Trapetum*:** `Trapetum_Rotor_Group` at `(trapX, floorY + 0.56, trapZ)` (`rot.y = orbit`) -> child `orbisMeshes[0,1]` lathed around X (`rot.x = ∓orbit * (0.20 / 0.235)`). **Helical *Prelum*:** `Prelum_Beam_Pivot` at West *arbores* pin (`rot.z`) + 28-thread `Prelum_Coclea_Screw_Group` (`radialModFn` helix, `rot.y`). **Bellows & *Mola*:** `Fabrica_Bellows_Pivot` (`rot.x`), biconcave `Mola_Asinaria_Rotor` (`rot.y`), solid 3-plank *tympanum* cart wheels (`r = 0.44 m`). |
| **Greek** | *Pitheon* half-sunk ribbed *pithoi* shed (`-0.28 m` limestone plinth), open *ergasterion* kiln court, roadside *herma*. | **Weighted Lever Press:** Hinged olive beam at rear stone socket (`rot.z`) + suspended pierced limestone *litra* counterweights (`pos.y` coupled to beam angle); single-roller cylindrical *trapetes* millstone. |
| **Egyptian** | Battered mudbrick *shenu* beehive silos (`-0.28 m` Nile-silt brick skirt, roof hatch + ladder), *t-heneket* bakery/brewery court. | **Counterweighted *Shaduf*:** Forked mudbrick/acacia post fulcrum at `(0, 0, 0)` -> `3.2 m` tapered sweep pole (`rot.z = sin(elapsed * 0.75) * 0.28`) with Nile-mud counterweight ball at `-X` and vertical counter-rotating suspension rope (`rot.z = -sweepRotZ`) dipping bucket into basin. |
| **Maya / Aztec** | Elevated sapote-post *troje* / bulbous *cuezcomatl* maize granary, *chultun* cistern collar, *temazcal* dome (`-0.28 m` limestone *talud* skirt). | **Zero Wheels (Strict Gate):** Static carved 3-legged vesicular basalt *metate* & cylindrical *mano* (`subType = 3`), *comal* terracotta hearth (`< 0.85` embers), hollow log *Melipona* bee *jobones* + `alpha = 0.25` Lissajous stingless bees, flat-bottomed *acalli* canoe bobbing subtly on `uTime`. |
| **Medieval** | Mushroom-staddle limestone-pier granary (`+0.55 m` air gap, `-0.30 m` footing), dressed-ashlar millhouse & *leat*, half-timbered smithy. | **Undershot/Breastshot Waterwheel:** Centered horizontal oak shaft `(0, 0, 0)` (`rot.z = -elapsed * 0.85`), `2` lathed oak rims, `8` beveled radial spokes, `18` angled float paddles (`gradT = 0.05` wet-darkened on lower paddles), coupled to upper loft millstone rotor. |
| **Tang / Ming** | Pile-raised or rammed-earth *cang* granary (`-0.32 m` boulder plinth), cross-draft dragon/terracotta kiln, canal lock house. | ***Shuiche* Chain-Pump & *Fengxiang* Box-Bellows:** Inclined wooden trough + upper octagonal drive sprocket (`rot.z = elapsed * 1.1`); double-acting rectangular wooden *fengxiang* piston rod reciprocating cleanly along local `X` (`pos.x = 0.14 * sin(elapsed * 2.4)`). |
| **Venetian** | Istrian-stone water-plinth *squero* boatyard & *fondaco* (`-0.34 m` canal-bed skirt, `0..0.38 m` algae band), *vera da pozzo* cistern, *fumaioli* pots. | ***Squero* Careening Capstan & Ropewalk:** Vertical oak barrel capstan centered at `(0, 0, 0)` with `4` ash capstan bars (`rot.y = elapsed * 0.55`) + overhead pulley sheave (`rot.x`), plus copper pitch-cauldron `< 0.85` hearth embers. |
| **Dutch / Hanseatic** | 5-stepped brick *Speicher* / *trapgevel* spice warehouse (`-0.30 m` quay plinth) with ridge *Luken* hoist beam, cooperage shed, *Waag* canopy. | ***Tretkran* Quay Crane & Smock/Post Mill:** Slewing crane turret (`rot.y`) + twin `2.8 m` slatted oak treadwheels (`rot.x`) + wind-swaying hoist sack; tilted `12°` windshaft (`rot.z = elapsed * 0.72`) carrying `4` lattice timber sails with canvas weather-cloths. |
| **Early Industrial** | Stock/engineering-brick sawtooth shed (`-0.30 m` stone plinth), `1.45 m` foundry chimney stack, bullion/ordnance vault. | **Walking-Beam Steam Engine & Line Shaft:** Cast-iron A-frame center trunnion `(0, 0, 0)` rocking lenticular walking beam (`rot.z = sin(elapsed * 1.8) * 0.16`), spoked flywheel (`rot.z = elapsed * 1.8`), overhead belt pulleys (`rot.x`), and reciprocating coining/stamping press ram (`pos.y`). |
