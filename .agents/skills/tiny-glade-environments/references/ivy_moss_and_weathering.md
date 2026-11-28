# True Tiny Glade Climbing Ivy, 3D Bryophyte Moss & Micro-Weathering Playbook

All Blender Python code must run under Blender 4.x / 5.0 (`bpy`, `bmesh`, `mathutils`) with **strictly zero `try` / `except` blocks** (validate explicitly with `if`, `in`, and `.get()`).

---

## 1. Critical Climbing-Ivy Anti-Patterns ("No Green Caterpillars / Barber-Pole Helices")

Before generating climbing plants on walls, arches, or pergolas, enforce these four hard geometric prohibitions:

1. **NEVER Stamp Multi-Leaf Sprite Cards Along a Spline ("Green Caterpillars"):**
   - Resampling a vine curve every `~8–12 cm` and centering multi-leaf alpha cards or stacked rosette planes directly on top of the spline buries the woody stem completely and turns every climber into a uniform, fuzzy green sausage.
2. **NEVER Wrap Posts in Mathematical `cos / sin` Corkscrew Helices ("Barber-Pole Pool Noodles"):**
   - Revolving `theta = t * 2 * pi * N` around pergola columns looks synthetic and mechanical. Real climbers grip **one corner or face** of a timber post with crooked kinks (`±0.44 rad` max angular wander, **never** wrapping 360°), leaving **~70% of the dark cedar post visibly exposed**, plus at most one short crooked mid-height side-fork gripping an adjacent face.
3. **NEVER Hang Thick Symmetric `U`-Catenary Garlands Under Beams:**
   - Heavy parabolic tubes covered in sprite clusters look like holiday tinsel. Instead, drop **asymmetric wispy single-thread tendrils** (`r = 4.5 mm -> 1.6 mm`, unequal lengths `24–54 cm`, subtle breeze curve) from pergola beams and arch soffits.
4. **NEVER Run Lone Floating Worms Across Blank Upper Plaster or Across Window Panes:**
   - Every climber must root in damp soil, corner quoins, stone stair parapets, arch jambs, or *opus vittatum* patches, and must **deflect tangentially around window/door keep-out boxes** so vines frame openings rather than crossing glass or shutters.

---

## 2. True *Tiny Glade* Climbing Ivy Architecture

Authentic *Tiny Glade* climbers read as **delicate botanical tracery over sunlit masonry** through two coupled primitives: exposed crooked dark-bark `Y`-forking twigs in Blender (`Mat_Vine_Wood`, `#3f2e22`, `roughness = 0.93`) and discrete **1-leaf = 1 solid 10-vertex 3D heart-spade meshes** instanced in Three.js (`ivyLeaves`).

### 2.1 Space-Colonization / Recursive `Y`-Forking Woody Twigs (`grow_forking_planar_ivy`)

- **Crooked Tapered Woody Skeleton:**
  - Sweep 5-sided tubes tapering from `r = 16 mm -> 2 mm` (`r_end = max(0.0018, r_start * 0.34)`), standing **`7–11 mm` proud** of the host wall (`0.007 + 0.004 * sin(step * 1.9 + seed)`) so twigs cast crisp miniature contact shadows without floating.
- **Recursive `Y`-Bifurcation (`depth = 0..3`):**
  - Wander angularly per step (`±0.34 rad` over `8.5–13.0 cm` steps) with gentle upward phototropism on primary trunks (`ang += (pi/2 - ang) * 0.14`).
  - Fork side branches at **`32°–60°` (`0.55–1.05 rad`)** with child radius `0.62 * r0` and step count `0.48–0.72 * remaining_steps`.
- **Tangential Window / Door Keep-Out Deflection:**
  - Supply padded 2D wall-space `(u0, u1, v0, v1)` rectangles covering every window pane, open shutter, stone sill, flowerbox, and timber door.
  - When a candidate step `(nu, nv)` enters a keep-out box, clamp it `3 cm` outside the nearest edge, steer `ang` tangentially along the vertical jamb (`±pi/2`) or horizontal sill/lintel (`0` or `pi`), and trigger an opportunistic `Y`-fork (`60%` chance) so twigs organically **hug and frame** windows.
- **Exposed Upper Twigs & Bare Crooked Shoot Tips:**
  - Leave **60–75% of upper woody twigs visibly exposed** against plaster and stone.
  - Keep the **final `20–35%` of outer forks completely bare** of leaves (`bare_tip_frac = 0.16` at `depth 0`, `0.28` at `depth 1`, `0.35–0.42` at `depth >= 2`) so crooked dark-bark explorer shoots silhouette against sunlit walls.
- **Pergola Rafters & Wispy Hanging Tendrils:**
  - Grow `2–3` planar `Y`-forking runners across the top of pergola rafters (`w_normal = +Z`), leaving **~50% of the dark cedar rafters uncovered** for dappled sunbeams.
  - Under pergola beams and rafters, hang `10–14` **wispy single-thread tendrils** (`r = 4.5 mm -> 1.6 mm`, i.e., `2–4 mm` thread thickness, unequal `24–54 cm` drops, `7.8 cm` leaf spacing, `bare_tip_frac = 0.18`).

### 2.2 Discrete 3D Sculpted Cordate Leaves (1 Leaf = 1 Solid 10-Vertex Heart-Spade Mesh)

Never use alpha-tested quad textures for ivy leaves. Construct a single **10-vertex, 10-triangle solid 3D cordate (heart-spade) `BufferGeometry`** in Three.js (or via `add_cordate_leaf_3d_bm` in Blender):

```ts
export function createCordateLeaf3DGeometry(): THREE.BufferGeometry {
  // 10 vertices in local leaf space:
  // +X = blade width, +Y = petiole cleft -> pointed apex, +Z = face normal (with midrib V-fold & tip droop)
  const verts = new Float32Array([
     0.00,  0.04, -0.02, // 0: basal petiole sinus / cleft
    -0.26, -0.10,  0.04, // 1: left rounded basal cordate lobe
     0.26, -0.10,  0.04, // 2: right rounded basal cordate lobe
    -0.46,  0.22,  0.07, // 3: left widest lower-mid cheek
     0.46,  0.22,  0.07, // 4: right widest lower-mid cheek
     0.00,  0.28, -0.04, // 5: lower-mid depressed midrib crease (3D V-fold)
    -0.33,  0.58,  0.05, // 6: left upper-mid tapering shoulder
     0.33,  0.58,  0.05, // 7: right upper-mid tapering shoulder
     0.00,  0.62, -0.05, // 8: upper-mid midrib spine
     0.00,  0.96, -0.11, // 9: pointed cordate apex (graceful downward arch)
  ]);
  const indices = new Uint16Array([
    0, 2, 5,  2, 4, 5,  5, 4, 8,  4, 7, 8,  8, 7, 9, // right blade half (CCW)
    0, 5, 1,  1, 5, 3,  5, 8, 3,  3, 8, 6,  8, 9, 6, // left blade half (CCW)
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}
```

- **Alternating Left / Right Herringbone Phyllotaxis:**
  - Alternate `side_sign = +1, -1` on successive leaves along each twig.
  - Offset each leaf base **`2–3 cm` laterally off the twig** (`petiole = leaf_size * uniform(0.18, 0.30)`) plus `8–18 mm` along `surf_normal` so the central dark woody twig stays uncovered.
  - Aim `leaf_dir` outward (`0.68 * side`), forward (`0.56 * stem_tang`), and slightly downward (`-0.20 * Z`); orthogonalize `leaf_nrm` tilted `+0.28 * Z` skyward to catch golden-hour sun.
- **Bushy Foundation Roots vs. Delicate Upper Shoots:**
  - Scale leaves down progressively along each shoot and up the wall from **`14 cm` at damp foundations (`z < 0.6 m`) down to `5 cm` on high outer twigs** (`sz = base_size * (1.18 - 0.58 * prog)`).
  - Below `bushy_root_z = 0.60 m`, tighten spacing (`0.72x`) and emit a `72%`-probability opposite companion leaf so roots form a lush base cushion; above `0.60 m`, widen spacing (`(0.95 + 0.85 * prog) * leaf_spacing`) so twigs stay airy.
- **Color & Subsurface Shading:**
  - Shift per-leaf albedo by `tip` (`0 -> 1`) from deep forest emerald (`#2f5e27`) at mature roots through mid leaf green (`#568938`) to sunlit chartreuse-lime (`#97c14b`) at young outer tips, with subtle per-leaf HSL jitter and golden-hour forward scatter (`pow(clamp(dot(-V, L), 0.0, 1.0), 2.5)`). Output `gl_FragColor.a = 0.25` to bypass architectural screen-space `ContactAOShader`.

### 2.3 Sparse 3D 5-Petal Climbing Blossoms & Mortar-Crack Micro-Weeds

- **3D 5-Petal Climbing Blossoms (`isBlossom == 1`):**
  - Along mature sunlit mid-shoots (`0.18 < tip < 0.78`, `z > 0.55 m`, `~6.5%` probability), emit a blossom anchor (`4.6–6.8 cm` diameter) stepped `1.6 cm` proud of its companion leaf.
  - Build a solid 3D 5-petal cupped flower mesh (center golden stamen vertex `#f5b942` + 5 rounded cupped petals tilted `+18°` upward, `11–16` vertices total, zero alpha cards).
  - Tint blossoms in *Tiny Glade*'s signature warm **salmon-coral (`#e37e6b`)** (~60%) and **buttery cream (`#fff3da`)** (~40%).
- **Mortar-Crack 3-Leaf Stone-Crop Micro-Weeds:**
  - At `6–10` damp masonry joints on stair risers, threshold step seams, well plinths, and pier bases, emit tight 3-leaf clusters (`leaf_size = 5.0–7.4 cm`, fanned `±2.4 cm` apart, optional single blossom on center sprig) sprouting directly out of the mortar reveal.

---

## 3. Procedural 3D Bryophyte Moss Cushions (`Villa_Moss_Cushions`)

Flat green shader tinting alone lacks silhouette parallax at roof valleys and stone rims. Pair shader dampness with **physical 3D multi-lobe bryophyte moss cushions** (`add_moss_cushion_cluster_bm` in `scripts/tg_mesh_kit.py`):

1. **Multi-Lobe Squashed-Icosphere Geometry:**
   - Group `2–4` overlapping lobes per cluster using golden-angle offsets (`ang = li * 2.39996`, radial offset `0.38–0.78 * radius`, secondary lobe scale `0.55–0.85 * radius`).
   - Start from a 2-subdivision icosphere, flatten the bottom (`h_val = max(-0.18, local.z)`), squash height to `0.36 * l_rad` for a plump pillowy dome, perturb with 3D Perlin wobble (`0.18`), orient to the host surface tangent frame `(t1, t2, surf_normal)`, and sink `6 mm` into the stone/tile so cushions never float.
   - Pack `_tg_detail = pack_meta(piece_hash, mat_idx, dome_t, 1.0 - dome_t)` where `gradT = dome_t` (`0` at tucked rim -> `1` at cushion crown) and `edgeMask = 1.0 - dome_t`.
   - Assign 62% `Mat_Moss_VelvetLush` (`#4b6f29`) and 38% `Mat_Moss_VelvetGold` (`#6a8832`).
2. **Ecological Placement Checklist:**
   - Roof valleys (e.g., cylindrical tower / gable roof junction) and damp lower *tegula* eaves.
   - Well (*puteal*) coping rim, water trough (*labrum*) stone rim, and splashed base plinths.
   - Exterior stone stair parapet caps, dry-stone *maceria* wall tops, and outcrop rock shelves.
   - Outer Voronoi cobblestone mortar joints along meadow verges (`dist_to_path > 0.62 m`, low pillows `r = 6.5–7.5 cm`).
3. **Grazing Chartreuse-Gold Bryophyte Velvet Shader (`uMatType == 5`):**
   - Perturb height with crisp `95–175 Hz` gametophyte tuft grain (`tgBumpScale = 0.012`).
   - Darken cushion bases via `smoothstep(0.0, 0.38, gradT)` (`* 0.68`) for snug crevice contact.
   - Add a **grazing chartreuse-gold bryophyte velvet sheen** so cushion silhouettes catch warm rim light:
     ```glsl
     float mossVelvet = pow(1.0 - abs(dot(N, V)), 1.75) * smoothstep(0.20, 0.85, gradT);
     vec3 velvetTint = mix(vec3(0.58, 0.76, 0.24), uSunColor * 0.95, 0.28);
     diffuseColor.rgb = mix(diffuseColor.rgb, velvetTint, mossVelvet * 0.56);
     ```

---

## 4. Multi-Material Procedural Micro-Weathering Catalog

Layer these 9 physically grounded, painterly micro-weathering cues across architecture materials (passing `uChimneyTop`, `uWellCenter`, and `uTroughCenter` from `scene_anchors.json`):

| # | Weathering Layer | Host Material | Visual & Mathematical Recipe |
|---|---|---|---|
| 1 | **Capillary Rising Damp + Salt-Efflorescence Tide-Line** | Plaster & Socle (`uMatType == 1`) | Perturb height `hDamp = vTgWorldPos.y + (fMacro - 0.5) * 0.26 + (washB - 0.5) * 0.09`. Below `0.51 m`, olive-darken damp stucco (`* vec3(0.74, 0.77, 0.60)`). Along the evaporation frontier (`hDamp ≈ 0.51 m`), add a narrow wavy chalky salt band: `tide = exp(-pow((hDamp - 0.51) / 0.042, 2.0)) * smoothstep(0.42, 0.78, washB)`, mixing `#efe8d8` (`0.32`) and `+0.05` roughness. |
| 2 | **Vertical Rain-Runoff Streaks** | Plaster & Stone (`uMatType == 1, 2`) | Sample vertically stretched FBM `runoff = tgFbm(vTgWorldPos * vec3(6.8, 0.55, 6.8))`. Gate beneath eaves (`smoothstep(0.68, 0.96, gradT)`) and below sills, tinting `diffuseColor.rgb` toward warm rain-washed umber (`* vec3(0.86, 0.82, 0.75)`) at `25–35%` strength. |
| 3 | **Localized Hairline Plaster Craquelure** | Plaster (`uMatType == 1`) | Gate strictly inside aged macro pockets `craqZone = smoothstep(0.68, 0.86, fMacro)` (never uniform wall-wide noise!). Compute crisp hairline crazing `craq = pow(clamp(1.0 - abs(sin(pPiece.x * 14.0 + vTgWorldPos.y * 9.0 + fMeso * 2.8)), 0.0, 1.0), 26.0) * craqZone`, darkening `* 0.86` and indenting `tgSurfaceHeight -= craq * 0.35` (`tgBumpScale <= 0.0045`). |
| 4 | **Chimney-Top Woodsmoke Soot Patina** | Plaster, Stone & Roof Tiles (`uMatType == 1, 2, 3`) | Measure anisotropic distance to `uChimneyTop`: `dSoot = length((vTgWorldPos - uChimneyTop) * vec3(1.15, 0.75, 1.15))`. For `dSoot < 0.95 m`, compute `soot = (1.0 - smoothstep(0.18, 0.95, dSoot)) * (0.65 + 0.35 * fMeso)`, blending matte charcoal-umber (`#38302b`, `0.58` max) and pushing `roughness -> 0.97`. |
| 5 | **Wet-Stone Splash Darkening & Roughness Drop** | Masonry & Cobbles (`uMatType == 2`) | Around `uWellCenter` (`r < 1.15 m`, `y < 1.05 m`) and `uTroughCenter` (`r < 0.95 m`, `y < 0.62 m`), compute `wetSplash` modulated by `fMeso`. Darken porous stone (`diffuseColor.rgb *= mix(1.0, 0.66, wetSplash)`) and **drop roughness** (`tgRoughDelta -= wetSplash * 0.28`, min `0.34`) for a damp specular sheen. |
| 6 | **Concentric Crustose Lichens (*Xanthoria* & *Parmelia*)** | Fieldstone & Roof Tiles (`uMatType == 2, 3`) | Threshold `rL = tgFbm(pPiece * 9.5 + 2.7)` into lobed thallus medallions with a concentric prothallus rim (`core = smoothstep(0.70, 0.80, rL)`, `rim = smoothstep(0.65, 0.71, rL) - core`). Mix sun-loving golden-orange *Xanthoria* (`#c9963b` core / `#e0c163` rim) and pale sage-grey *Parmelia* (`#959f88` core / `#bcc5b0` rim) gated by `pieceHash`. |
| 7 | **Slipped Eaves Tiles + Fallen Terracotta Shards** | BMesh Geometry (`Mat_Roof_Terra_*`) | Offset `2–3` eaves-row (`r == 0`) *tegulae* per slope outward `+3.2 cm`, down `-1.4 cm`, and yaw `±0.06 rad`. Scatter `5–8` beveled broken terracotta shards (`16 x 12 x 3.2 cm`, `Villa_Weathered_Tile_Shards`, `grad_t = 0.2`) resting tilted at `z = 2.2–2.5 cm` along wall footings. |
| 8 | **UV-Silvered Lower & Sun-Bleached Timber** | Cedar / Oak Timber (`uMatType == 4`) | On lower exterior timber (`y < 1.10 m`) and upward sun-baked faces (`vTgWorldNormal.y > 0.35`), blend raised wood-grain ridges (`grain * smoothstep(0.35, 0.78, fMacro)`) toward weathered silver-driftwood (`#9e9589`, `0.34` max) while keeping bark twigs (`Mat_Vine_Wood`) rich dark umber (`#3f2e22`). |
| 9 | **Rust & Verdigris Wrought-Iron / Bronze Patina** | Iron & Bronze Hardware (`uMatType == 6`) | In recessed joints and bolt heads (`edgeMask > 0.55`), blend warm oxidized ferric rust (`#7d3b20`, `tgRoughDelta += 0.22`); in damp lower pockets, add subtle dusty turquoise-sage verdigris (`#4f7d6b`, `0.24`); on rubbed outer edges, burnish slightly (`tgRoughDelta -= 0.10`). |
