---
name: tiny-glade-roblox-characters
description: >-
  Procedural Three.js cozy stylized historical characters combining iconic Roblox R15 chamfered-block proportions and beveled cylinder heads with Tiny Glade's matte gouache wood/linen/wool couture shaders, Minkowski 3-zone C1 head-clearance hair caps, conformal rounded-rectangle torso wraps, 10 historical roles & 17-culture wardrobe adaptation, an 11+ joint skeletal rig with 14-state smooth crossfade animation + roll-locked two-hand ground tools & Look-At IK, and deadlock-free 2D NavGrid A* estate workshop schedules. Activate whenever adding villagers, townsfolk, artisans, farmers, monks, children, or Roblox-style stylized characters to a Tiny Glade or miniature 3D diorama in Three.js.
---

# Tiny Glade × Roblox R15 Cozy Historical Characters

Populate *Tiny Glade*-style Three.js dioramas with warm, tactile, storybook villagers that fuse **classic Roblox R15 chamfered-block & beveled-cylinder silhouettes** with ***Tiny Glade*'s matte hand-painted wood, woven linen, oiled leather, and felted wool gouache materiality** — zero external `.glb` skeletal skins, Mixamo rigs, or glossy toy plastic required.

## Companion Skills & Technical References

- **[references/roblox_glade_rig_outfits_and_animations.md](./references/roblox_glade_rig_outfits_and_animations.md):** Complete engineering specification for R15 chamfered-block & beveled-cylinder geometry (`aBevelMask`), matte gouache couture `onBeforeCompile` shaders (`aWearData`, `aPatinaData`), the **11+ joint right-handed Three.js hierarchy**, **14-state zero-GC normalized crossfade mixer**, contextual tool swapping, 10 Campanian roles, and **17-culture wardrobe adaptation**.
- **[references/sdf_hair_conformal_garments_and_traffic_ai.md](./references/sdf_hair_conformal_garments_and_traffic_ai.md):** Deep mathematical derivations, failure diagnostics, and copy-paste TypeScript recipes for **Minkowski 3-zone $C^1$ head-clearance hair shells (`pointAtHeadClearance` + `addSculptedHairCap` + programmatic SDF audit)**, **conformal rounded-rectangle torso wraps (`addConformalTorsoWrap`) & tapered skirt panels**, **roll-locked two-hand tool orthonormal bases (`cross(UP, -handleDir)`)**, and **6-layer deadlock-free estate traffic AI**.
- **`tiny-glade-wearable-gear`:** Everything a figure wears or carries over its clothes (weapons, shields, helmets, cuirasses, belts, greaves, boots), the `setWornGear` body swap and carry stances, gear icons and the equipment panel, with its own review loop and gates. Read it before touching `src/scene/armory/` or adding gear for any culture.
- **Tiny Glade Studio Integration:**
  - **`tiny-glade-historical-autoresearch`:** Run first to ground social roles, working garments, dye pigments, headwear, tools, and the `anachronism_blocklist` in excavated archaeology and museum comparanda (`historical_dossier.json`).
  - **`tiny-glade-foliage-ivy-and-meadow`:** Supplies the shared 2D clearance field (`isInsideSolidFootprint`, `distToWalls`, `distToPath`, `sampleGladeField`) used to bake the villagers' `0.34 m` 2D A* navigation grid.
  - **`tiny-glade-woodland-fauna`:** Coordinates live critter & farm-animal interaction via `villagers.getVillagerPositions()` (`>= 1.40 m` livestock yield buffer) and `villagers.getActiveFeedBroadcasts()` (attracting hens, ducks, geese, and piglets during `scatter_feed`).

### Mandatory Tooling & Code Hygiene Rules
- **JavaScript / TypeScript:** Always use **`pnpm`** (`pnpm exec tsc --noEmit`, `pnpm dev`, `pnpm build`) — never `npm` or `yarn`.
- **Python (Audit / Verification Scripts):** Always use **`uv run`** — never bare `python` or `python3`. **NEVER use `try/except` in Python**; if a geometry audit or asset script fails, let it crash immediately with a full traceback so we identify and fix the root bug.
- **Zero Mock or Fake Data:** Never substitute placeholder coordinates, stubbed clearance values, or fake audit pass metrics; verify against real scene meshes and live vertex buffers.

---

## 1. The Four Authentic Roblox R15 × *Tiny Glade* Character Pillars

### Pillar 1: Iconic Roblox R15 Proportions, Minkowski SDF Hair & Couture Gouache Materiality
- **Classic Upright Beveled Roblox Cylinder Head + Minkowski $C^1$ Hair Shells:**
  - Sculpt an upright cylindrical head (`r = 0.138 m, h = 0.262 m`, `HEAD_CENTER_Y = 0.168 m`) with wide toroidal top and chin bevel rings (`bevel = 0.050 m`, `coreR = 0.088 m, coreY = 0.081 m, skinTopY = headY + 0.131 m`).
  - Build **3D relief facial features** directly in geometry (never blurry 2D canvas decals): `#22191c` eyes + `#fff6ea` catchlights, angled 3D brows, `#df9184` rosy cheeks, and a curved 3D smile arc (`#3d201e`), keeping chin beards strictly `<= headY - 0.070 m` below the smile.
  - Sculpt hair caps and kerchiefs (*mitra*) via **`addSculptedHairCap`** across 3 $C^1$-continuous zones (vertical sidewall -> concentric upper toroidal bevel -> centered `apexZ = 0` cosine crown dome reaching `+13..+19 mm` clearance), dropping the back nape hairline to **`<= headY - 0.090 m` (`>= 85%` back-skull coverage; never leave high `headY + 0.010` tonsured skin!)**, clamping **`topSunBleach <= 0.05`** on hair/headwear so crowns never bleach to skin-toned peach, dyeing sweatbands/headbands in rich madder-crimson, woad-indigo, or saffron-gold (never skin-matching beige `#ded0b6`/`#ede2ce`), pivot hats around the local hatband center **`pos: [0, headY + 0.094, -0.002]`** (never `y = 0`), orient nape chignon buns outward with **`rot: [-Math.PI * 0.48, 0, 0]`**, and project *vitta*/*fascia* bands along `pointAtHeadClearance`.
- **Chamfered-Block R15 Torso, Conformal Rounded-Rect Wraps & `y = 0` Sole Origin:**
  - Construct `UpperTorso` (`0.356 × 0.415 × 0.190 m` tapered block) + `LowerTorso` (`0.344 × 0.156 × 0.186 m`), articulated U-curved `skirtFrontPivot` / `skirtBackPivot` panels (tapering `wrapBackDepth * (1 - 0.48 * v)` near `v -> 1`), and conformal rounded-rectangle cloaks/shawls/jerkins (`addConformalTorsoWrap`) with solid `12–18 mm` stitched walls and zero protruding box corners.
  - Anchor `root` strictly at **`y = 0.000 m` flush with sandal/boot soles**, scaling adults to `~1.47–1.56 m` (`0.97–1.03x`) and children (*Puella*) to **`0.76x` (`~1.15 m`)**.
- **Couture Matte Gouache Shader (`aWearData` + `aPatinaData`, Never Glossy Toy Plastic!):**
  - Shade with a single shared `onBeforeCompile` `MeshStandardMaterial` (`roughness: 0.89, metalness: 0.0`): wrapped diffuse (`ndl = dot(N, L) * 0.52 + 0.48`), warp-weft linen/wool micro-grain, oiled leather pebble, sun-bleached chalk shoulders/hat crowns, `#3b263e` plum *kolpos* fold-crease AO, Campanian earth/loam lower-hem & boot patina (`#6e533b` / `#4c3628`), whetstone-brightened iron bevels, `gl_FragColor.a = 0.85` (Contact AO), and instanced **`+2 cm` `#2c1c30` elliptical ground-contact shadow puddles**.

---

### Pillar 2: 10 Canonical Roles, Outer Estate Workshops & 17-Culture Wardrobe Adaptation

#### Canonical 10-Role Cast: 1st-Century BCE–CE Roman *Villa Rustica* (`romanCharacterRig.ts` & `romanVillagers.ts`)

| Role (`RomanRoleId`) | Scale | Conformal Period Garments, Dyes & Belt Craft | Footwear & Headwear | 3D Hand / Contextual Props & Estate Workshop Stations |
| :--- | :--- | :--- | :--- | :--- |
| ***Vilicus*** (Marcus — Overseer) | `1.01x` | Ecru *tunica* (`#eadec9`) + slope-matched madder *clavi* (`#9e3c32`), conformal rust *sagum* cloak + right-shoulder bronze penannular *fibula*, leather *marsupium* pouch & iron slide-key | Closed leather *calcei*, cropped curls | Hinged boxwood **wax *tabula* diptych & bronze *stilus*** (`inspect_tablet` at *Horreum*, *Torcularium*, *Pistrinum*, *Cancelli*, & *Cella*) |
| ***Vilica*** (Livia — Matron & Gardener) | `0.98x` | Saffron *subucula* + pleated madder-rose *stola* (`#b85852`) + cream *instita*, conformal indigo *palla* shawl (`#4e5575`), seed pouch & iron *forfices* spring-shears | Leather *calcei*, outward chignon bun + *vitta* | Two-handed osier ***qualus* fig/cabbage basket** + contextual *sarculum* hoe (`hoe_soil` in *Hortus*, *Furnus* bread oven, *Compitum* shrine, *Horreum*) |
| ***Vindemiator*** (Tullius — Vine-Dresser & Artisan) | `1.00x` | Olive bloused *kolpos* *tunica* (`#6e7d4e`) + cross-stitched linen skirt patch, slate whetstone (*cos*) in horn hip sheath | Ankle-laced *perones*, straw ***petasus* sun hat** + chin cord | Forged iron ***falx vinitoria* billhook** (`tend_vines` in *Vinea* rows, *Fabrica* forge/workbench, *Apiarium* beehives, & *Torcularium*) |
| ***Agricola* / *Messor*** (Gaius — Reaper & Miller) | `1.01x` | Sun-bleached russet *tunica* (`#b57449`, `mudWear = 0.72`) + stitched knee patch, wide ox-hide belt + terracotta *laguncula* canteen | Mud-dusted *perones*, recessed linen brow sweatband | Toothed crescent ***falx messoria* sickle + wheat sheaf** (`harvest_reap` in *Seges* furrows, `sweep` *Area Triturae*, *Turris Granaria* silo, *Pistrinum* mill) |
| ***Cellarius*** (Rufus — Pressman & Cellarer) | `1.02x` | Sienna *tunica* (`#a85838`) + coarse-linen bib apron with pocket, cellar rag & burgundy *mustum* press stains | Strapped leather *soleae*, flush linen *fascia* band | Two-handed pine-pitched **Campanian *amphora*** (*Torcularium* *Prelum* press & *Trapetum* mill, *Horreum* steps, *Vinea* headland, *Cella* terrace) |
| ***Aquaria*** (Clara — Water-Bearer & Poultry Maid) | `0.97x` | Woad-blue *tunica* (`#587591`) + golden-ochre geometric trim & woven *zona* cord | *Soleae* sandals, seamless draped **linen *mitra* kerchief** | 3-handled terracotta ***hydria* water jar** + contextual *alveolus* grain trough (`scatter_feed` at *Piscina* pond & *Gallinarium* hen-ark, `hoe_soil`, `draw_water`, `sweep`) |
| ***Pastor*** (Silvanus — Shepherd & Goatherd) | `1.01x` | Oatmeal wool *tunica* + conformal hooded ***cucullus* capelet** (`#6b4634`) + oak toggle, leather *pera* satchel + 5-reed wooden *syrinx* panpipe | Cross-gartered *fasciae crurales* leg-wraps + *perones*, chin beard | Curved ash ***pedum* shepherd's crook** + contextual curry-brush (`groom_beast` at *Ovile* sheepfold & *Caprile* goat ledges, `wave` at *Compitum* shrine) |
| ***Bubulcus*** (Statius — Ox-Herdsman & Groom) | `1.03x` | Walnut *tunica* + conformal laced split-leather ***scortea* jerkin** (`#9c6e44`) with scooped armholes, 3-loop coiled hemp halter rope (*funis*) | Rawhide *perones*, trimmed jaw beard | Stave-built **oak *situla* pail** + contextual curry-brush & feed trough (`groom_beast` in *Cancelli* horse/ox paddock, `scatter_feed` at *Hara* pig pen) |
| ***Dominus*** (Quintus — Estate Owner) | `1.03x` | Ivory *tunica* (`#f3ead8`) + Tyrian-plum *clavi* + conformal ochre-bordered ***pallium*** & chest *sinus*, gold *anulus* ring | Crimson *mullei* boots + ivory *lunula* crescents, silvered temples | Sealed papyrus ***volumen* scroll** with ebony *umbilicus* knobs (`inspect_tablet` & `idle` in *Porticus*, *Trichila* pergola, & *Ostium* steps) |
| ***Puella*** (Camilla — Villa Child) | **`0.76x`** | Cream *tunica* + embroidered coral *limbus* hem (`#c95c4c`) + **golden lentoid *bulla* amulet** on crimson cord | Bare calves + *soleae*, braided pigtails + coral ribbon bows | Picked **poppy, chamomile & lavender bouquet** (`crouch_admire` & `wave` at *Piscina* ducklings, *Ovile* lambs, *Compitum* garlands, & *Hortus* butterflies) |

#### 17-Culture Multi-World Wardrobe Adaptation (`src/engine/characters/index.ts` & `cultureTheme.ts`)
Reuse `createRomanCharacterRigFactory()` across **all 17 historical cultures** (`roman`, `greek`, `egyptian_old_kingdom`, `egyptian_new_kingdom`, `babylonian`, `levantine`, `byzantine`, `qin_han`, `tang_ming`, `silk_sogdian`, `hanseatic`, `venetian`, `dutch_voc`, `georgian_british`, `victorian_industrial`, `postwar_japanese`, `mesoamerican`) × **8 social archetypes** (`worker`, `overseer`, `artisan`, `merchant`, `carrier`, `scholar`, `official`, `child`) via `getCultureRolePalette(cultureId, archetype)` and `createCulturalCharacterActor(...)` — automatically binding period titles, natural dye palettes, 16 `CulturalHeadwearId` caps/hats, *subligaculum*/*schenti*/*maxtlatl* loincloths or *shenyi*/*kaftan*/*chaperon* wraps, and regional work-dust patina (`wearDustHex`: Giza limestone dust, Jingdezhen kaolin clay, Venetian oakum/pitch, Victorian foundry soot, Tenochtitlan lake silt).

---

### Pillar 3: 11+ Joint Rig, 14-State Crossfade Mixer & Roll-Locked Two-Hand Tools

1. **Right-Handed Sign Laws & Exact Sole Contact (`computeLowestSoleY`):**
   - Enforce **`knee.rotation.x >= 0`** (backward flex only) and **`elbow.rotation.x <= 0`** (forward flex only) on every frame, and solve exact heel + toe lowest-sole height across both feet so planted soles rest at `y = 0.000 m` across walks, kneels, reaps, and squats.
2. **14-State Zero-GC Normalized Crossfade Mixer (`sum(w) = 1.0`):**
   - Smoothly blend **`idle`**, **`walk`**, **`carry_walk`**, **`tend_vines`**, **`hoe_soil`** (alias **`hoe_ground`**), **`harvest_reap`**, **`scatter_feed`**, **`groom_beast`**, **`draw_water`**, **`inspect_tablet`**, **`sweep`**, **`chat`**, **`wave`**, and **`crouch_admire`**, swapping contextual tools (`broom`, `hoe`, `sickle` + `wheatBundle`, level hip-cradled `feedBowl`, `curryBrush`) when `weights[state] > 0.38`, followed by smart hip-cradle vessel tucking and damped Waist/Chest/Head Look-At IK.
3. **Roll-Locked Two-Hand Ground Tool Orthonormal Basis (`cross(UP, -handleDir)`):**
   - Never use `setFromUnitVectors` on flat-bladed tools (*sarculum* hoe, spade, baker's peel), which twists the blade sideways as hands swing laterally! Build a roll-locked vertical-plane basis `yAxis = -handleDir`, `xAxis = normalize(cross(UP, yAxis))`, `zAxis = cross(xAxis, yAxis)` and clamp `tipY >= 0.018 m` so the iron hoe blade always chops cleanly edge-first into the soil.

---

### Pillar 4: Deadlock-Free 2D NavGrid A* Traffic, Gate Mutex & Workshop AI

- **Velocity-Space Right-Hand Sidestep (`yieldFactor >= 0.48` — NEVER Brake to `0`!):**
  - Steer oncoming walkers along `right = (-dirZ, +dirX)` while clamping **`yieldFactor >= 0.48`** (never braking to `0` inside `MIN_PEER_SEP`) with 6-way wall-slide fallbacks.
- **Single-Token Gateway Mutex + `1.05 s` Progress Watchdog (`ghostPassTimer`):**
  - Guard `1.06 m` *Porta* archways with a single reservation token (`gateHolderIdx`, `maxInGate === 1`) + off-centerline exterior/interior staging spots, backed by a **`1.05 s` `< 0.22 m` progress watchdog** granting `1.5 s` of wall-respecting `ghostPassTimer` + fresh A* repathing to self-heal any 3-way corner pinch instantly.
- **Dual Discrete + Continuous Sub-Cell Guards, Narrow-Zone Chat Suppression & `0.1 mm` Stone Snapping:**
  - Enforce `isInsideHortusBed` and `isInsideOutbuildingSolid` inside **both** NavGrid alley unblocking and continuous `isWalkableWorld(x, z)` (`arriveRadius = 0.12 m < cellSize / 2`), suppress spontaneous `chat` inside `isInNarrowWorkZone(x, z)`, and instantiate **`createRomanOutbuildings` BEFORE `createRomanVillagers`** so `0.1 mm` downward raycasts capture every `Cobble`, `Flagstone`, `Threshing`, and `Step` mesh!

---

## 2. Thirteen Mandatory Character Anti-Patterns (Never Ship)

| Anti-Pattern | Why It Breaks the Scene | Mandatory Solution in This Skill |
| :--- | :--- | :--- |
| **1. Glossy Primary-Color Toy Plastic** | `roughness < 0.5` and saturated `#ff0000` / `#0044ff` look like arcade plastic dropped into an oil painting. | Use `roughness = 0.89` matte gouache couture (`aWearData` + `aPatinaData`), desaturated mineral/plant dyes, `#3b263e` plum hem/fold AO, Campanian mud hem wear, and `+2 cm` `#2c1c30` contact shadow puddles. |
| **2. Spherical Heads, Blurry 2D Face Decals, or Smile-Covering Beards** | Spheres lose the Roblox silhouette; 2D textures mipmap-blur; high beards (`> headY - 0.045`) hide the smile. | Sculpt a beveled Roblox cylinder head (`r = 0.138, h = 0.262, bev = 0.050`) with 3D `#22191c` eyes + catchlights, angled brows, rosy cheeks, curved 3D smile, and chin beards `<= headY - 0.070 m`. |
| **3. Crown-Collapsing Hair (`cos(u)^0.72` / `apexZ < 0`), `y = 0` Hat Pivots, or Inward Buns** | `cos(u)` tapers cut inside the `r = 0.138 -> 0.088` upper bevel causing bald tonsure spots; rotating hats around `y = 0` swings `-2.8 cm` into the forehead; `+pi/2` bun rotation buries the dome inside the skull! | Use the exact 3-zone $C^1$ Minkowski `addSculptedHairCap` (`apexZ = 0`, `minVertSDF >= +6.0 mm`), pivot hats at **`[0, headY + 0.094, -0.002]`**, and orient nape buns with **`rot: [-Math.PI * 0.48, 0, 0]`**. |
| **4. Rotated-Box Torso Wraps, Untapered Skirt Wings, or Back-Hanging Belt Tails** | Tilted `addBlock` sashes slice flat `0.356 × 0.190 m` R15 chests, z-fight *clavi*, and poke sharp corners into air; untapered skirt wings & back cord tails clip at the waist hinge. | Wrap torsos via arc-length **`addConformalTorsoWrap`**, match *clavi* to `UpperTorso` Z-slope, taper `wrapBackDepth * (1 - 0.48 * v)` near `v -> 1`, and keep *zona* knots on front `pelvisMesh` above the skirt hinge. |
| **5. Flamingo Knees (`knee.x < 0`) or Broken Elbows (`elbow.x > 0`)** | Unclamped sine waves or IK bend knees forward and elbows backward in Three.js `+Z`-forward space. | Clamp `knee.rotation.x = Math.max(0, flex)` and `elbow.rotation.x = Math.min(0, -flex)` after blending and IK on every frame. |
| **6. Axial Blade Twist (`setFromUnitVectors`) or Spilling Feed Bowls** | Shortest-arc quaternions roll flat hoe/peel blades sideways on lateral swings; wrist-parented bowls dump grain upside-down. | Align flat ground tools with roll-locked **`xAxis = normalize(cross(UP, -handleDir))`** (`tipY >= 0.018 m`) and parent `feedBowlPivot` level on `chestPivot` (`[0.145, 0.088, 0.215]`). |
| **7. Popped Animation Cuts or Foot-Sliding** | Hard `switch(state)` cuts snap limbs in 1 frame; fixed-Hz walk cycles skate when slowing down. | Crossfade normalized weights across all 14 states (`1 - exp(-6.5 * dt)`) and drive `walkCycleRad` proportionally to `moveSpeed / heightScale`. |
| **8. Sinking Sandals or Wrong Outbuilding Init Order** | Calling `createRomanVillagers` before `createRomanOutbuildings` misses `Flagstone`/`Threshing`/`Cobble` meshes during NavGrid raycast baking. | Instantiate **all** villa, crop-field, and outbuilding stone/step meshes **before** `createRomanVillagers`, raycast `worldNormal.y >= 0.72` at `0.1 mm`, and ground soles via `computeLowestSoleY`. |
| **9. Distance-Zero Gate Braking (`desiredSpeed = 0`) or Narrow-Alley Chats** | Braking to `0` inside `MIN_PEER_SEP` freezes oncoming walkers nose-to-nose in `1.06 m` gates; chatting in alleys blocks traffic. | Enforce **`yieldFactor >= 0.48`** with velocity-space right-hand sidestep, single-token `inGateThroat` mutex, **`1.05 s` `ghostPassTimer` watchdog**, and `isInNarrowWorkZone` chat suppression. |
| **10. Unguarded Alley Unblocking Trampling Crop Beds or Carts** | Coarse `blocked = false` alley boxes or sub-cell steering push villagers into raised *Hortus* beds, *Horreum* steps, or parked ox-carts. | Gate alley unblocking AND continuous `isWalkableWorld(x, z)` with `!isInsideHortusBed` & `!isInsideOutbuildingSolid`, using `arriveRadius = 0.12 m < cellSize / 2`. |
| **11. Period Anachronisms or Photo `Freeze` Drift** | Forum togas in muddy fields, post-1492 crops, or `performance.now()` motion during HUD `Freeze`. | Ground every role via `tiny-glade-historical-autoresearch` / `cultureTheme.ts` and step strictly via `dt = clamp(frozenElapsed - lastElapsed, 0, 0.1)` (`dt === 0` freezes 100% of motion). |
| **12. A Hand-Drawn 2D Stand-In for a Character Who Has a Figure** | An SVG/CSS figurine in a HUD card, button or panel (the December 2026 guide Aurelia: flat gradients, stick arms) reads as clip art beside the 3D city and looks nothing like the person the player meets in the Forum. | Render the portrait from the same `createActor(role, seed)` + costume through one shared transparent `WardrobeStage` (`src/scene/wardrobeStage.ts`, `role`/`seed` options, fixed `frameBox`, live `dt`), as in `AureliaMiniFigure.tsx`; see the onboarding skill, section 7. |
| **13. A Held Vessel Tuned for One Pose** | A bowl or basket built in hand space is level in the pose it was modelled in and stands on its edge in any state that lifts the forearm (bread basket `107°` in `chat`; *patera* `175°` in `wave`). | Measure every state you will show with `audit_held_vessels.ts` (onboarding skill) and keep the rim within `30°` of upright: restrict the states, or level the vessel on its hand each frame (keep yaw, drop pitch and roll). Same family as #6's spilling feed bowls. |

---

## 3. Quick-Start Integration

```ts
// CRITICAL ORDER: Add villa, crop fields, and outbuilding Flagstone/Cobble meshes BEFORE villagers!
const villa = await loadAndEnhanceRomanVilla(scene);
const cropFields = createRomanCropFields(scene, villa.anchors);
const outbuildings = createRomanOutbuildings(scene, villa.anchors);
const fauna = createWoodlandFauna(scene, villa.anchors);
const farmAnimals = createRomanFarmAnimals(scene, villa.anchors);
const villagers = createRomanVillagers(scene, villa.anchors);

// Inside render loop (`frozenElapsed` halts cleanly when Photo Freeze is active):
villagers.update(frozenElapsed, atmoRig.state);
farmAnimals.update(
  frozenElapsed,
  atmoRig.state,
  villagers.getActiveFeedBroadcasts(),
  villagers.getVillagerPositions()
);
```

---

## Mandatory Comprehensive Art & Visual Review Gate (NEVER Stop Early)

**NEVER declare villager rigging, outfits, or AI schedules done after `pnpm exec tsc --noEmit` compiles or after viewing characters as tiny `12 px` silhouettes in a wide shot!** Every character update MUST pass programmatic SDF clearance plus close-up 4-angle and multi-second motion review in the live browser before completion:

1. **Programmatic Crown & Conformal Garment SDF Audit (`>= +6.0 mm`):**
   - Run `auditAllRolesHeadToHairSDF()` (see `references/sdf_hair_conformal_garments_and_traffic_ai.md`) confirming 100% of hair cap, kerchief, hat, and headband vertices across all 10 roles satisfy `evalRobloxHeadSkinSDF >= +0.006 m`, and verify 100% of conformal cloaks, shawls, jerkins, and aprons clear the `UpperTorso` / `LowerTorso` rounded-rectangle contour with zero Z-fighting against *clavi* stripes.
2. **Macro `2.5–4.0 m` 4-Angle Villager Inspection (`Front`, `Side`, `Back`, `Overhead 45° Crown`):**
   - Zoom the live camera within `2.5–4.0 m` (`Freeze` ON):
   - **Overhead `45°` Crown & Hatband Check:** Confirm **zero** bald/tonsure skin pokes through curls, *mitra* kerchiefs, outward chignon buns, or *petasus* hatbands.
   - **Front & 3/4 Face Check:** Confirm crisp 3D `#22191c` eyes + catchlights, angled brows, rosy cheeks, and unobstructed curved 3D smiles (`beardY <= headY - 0.070 m`).
   - **Back, Couture Drape & 3D Tool Alignment Check:** Confirm zero protruding rotated-box corners, zero waist-hinge skirt pokes, level grain bowls during `scatter_feed`, and roll-locked *sarculum* hoe blades striking `y ≈ 0.02 m` soil edge-first during `hoe_soil`.
3. **Unpaused `t = 0 s / +4 s / +8 s` Estate Schedule & Traffic Liveness Audit (`Freeze` OFF):**
   - Capture sequential unpaused frames `4 s` apart (`0` console errors): confirm all 10 villagers actively work and transit across outer estate workshops (*Horreum*, *Silo*, *Torcularium*, *Fabrica*, *Pistrinum/Furnus*, *Apiarium*, *Compitum*, *Hortus*, *Seges*, paddocks) with **zero** gate/alley deadlocks, **zero** trampled vegetable beds, **zero** sunken sandals on flagstones/cobbles, and live poultry/piglet flocking to `scatter_feed`.
