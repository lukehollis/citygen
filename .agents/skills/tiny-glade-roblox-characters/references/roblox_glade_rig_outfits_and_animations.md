# Roblox R15 × Tiny Glade Character Rig, Couture Shaders, 10-Role Outfits, 14-State Mixer & 17-Culture Adaptation

Complete engineering reference for constructing procedural **Roblox R15 × *Tiny Glade*** cozy historical characters in Three.js (`MeshStandardMaterial` gouache couture shaders, chamfered-block & beveled-cylinder geometry, 11+ joint right-handed kinematics, 14-state zero-GC crossfade animation, 10 Campanian roles, 17-culture wardrobe adaptation, and outer estate schedules).

For deep mathematical derivations and full code recipes covering **Minkowski 3-zone $C^1$ head-clearance hair shells (`pointAtHeadClearance` + `addSculptedHairCap`), conformal rounded-rectangle torso wraps (`addConformalTorsoWrap`), roll-locked two-hand tool orthonormal bases, and 6-layer deadlock-free traffic AI**, read **[sdf_hair_conformal_garments_and_traffic_ai.md](./sdf_hair_conformal_garments_and_traffic_ai.md)**.

---

## 1. Exact R15 × *Tiny Glade* Proportions & Chamfered Geometry Blueprint

### 1.1 Canonical Adult Dimensions (`1.0x` = `~1.51 m` Tall, Exact `y = 0.000 m` Ground Sole)

Neutral vertical rest chain: `PELVIS_REST_Y (0.640) + HIP_OFFSET_Y (-0.020) + KNEE_OFFSET_Y (-0.300) + ANKLE_OFFSET_Y (-0.255) + SOLE_BOTTOM_Y (-0.065) = 0.000 m`!

| Body Part | Joint Pivot | Dimensions `(W × H × D)` | Chamfer / Bevel | Pivot Offset from Parent | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`FootL / R`** | `ankleLPivot / R` (`0, -0.255, 0` on `knee`) | `0.154 × 0.082 × 0.204 m` | `0.006–0.016 m` | `heelZ = -0.076, toeZ = +0.128` | Sole bottom flush at `y = -0.065 m` (`SOLE_BOTTOM_Y`) -> **`y = 0.000 m`** in bind pose |
| **`LowerLegL / R`** | `kneeLPivot / R` (`0, -0.300, 0` on `hip`) | `0.144 × 0.265 × 0.148 m` | `0.017 m` | `(0, -0.112, 0)` | Bare calf, wool *fasciae crurales* leg-wraps, *perones* boots, or *corrigiae* straps |
| **`UpperLegL / R`** | `hipLPivot / R` (`±0.095, -0.020, 0` on `pelvis`) | `0.150 × 0.295 × 0.156 m` | `0.018 m` | Extended `0.215–0.295 m` under-tunic | `+X` = Character Left, `-X` = Character Right; zero bare hip gap |
| **`LowerTorso`** | `pelvisPivot` (`0, +0.640, 0` on `scaleGroup`) | `0.344 × 0.156 × 0.186 m` | `0.018 m` | `(0, +0.052, 0)` | Carries belt, buckles, hip gussets, & articulated `skirtFrontPivot` / `skirtBackPivot` (`z = ±0.068 m`) |
| **`UpperTorso`** | `chestPivot` (`0, +0.058, 0` on `waistPivot`, `waist = +0.068`) | `0.356 × 0.415 × 0.190 m` | `0.022 m` | `(0, +0.195, 0)` | Taper `bottomScaleX/Z = 0.96`, `topScaleX = 1.06, topScaleZ = 1.04` + conformal wraps |
| **`UpperArmL / R`** | `shoulderLPivot / R` (`±0.256, +0.358, 0` on `chest`) | `0.128 × 0.225 × 0.132 m` | `0.018 m` | Tunica sleeve cap (`0.38–0.78`) + rolled cuff | Sun-bleached upper shoulders + bare sun-tanned lower bicep |
| **`LowerArmL / R` + Hand** | `elbowLPivot / R` (`0, -0.220, 0` on `shoulder`) | `0.122 × 0.165 × 0.126 m` + `0.118 × 0.096 × 0.124 m` | `0.016–0.018 m` | `handPropPivot` at `(0, -0.208, +0.016)` | Blocky cuffed Roblox mitt + inner thumb nub (`∓0.054, -0.184, +0.044`) |
| **`CylinderHead`** | `neckPivot` (`0, +0.405, 0` on `chest`) | `r = 0.138 m, h = 0.262 m` | `0.050 m` top/chin | `(0, +0.168, 0)` (`HEAD_CENTER_Y`) | `coreR = 0.088 m, coreY = 0.081 m, skinTopY = headY + 0.131 m`; adult crown `~1.51 m` |

- **Scale Variants:**
  - **Adults:** `heightScale ∈ [0.97, 1.03]` (`~1.46–1.56 m`), nestling naturally beneath `2.1–2.7 m` timber lintels and grapevine pergolas.
  - **Children (*Puella* / *Puer*):** `heightScale = 0.76` (`~1.15 m`) with `1.14x` eye scale and `1.18x` rosy cheek scale for warm storybook charm.

### 1.2 Beveled Cylinder Head, 3D Relief Face & Chamfered Block Builders (`aBevelMask`)

1. **Classic Roblox Beveled Cylinder Head (`createRobloxCylinderHeadGeometry(0.138, 0.262, 0.050, 32)`):**
   - Revolve a radial profile `(r, y)` from flat chin `(0 -> 0.088, -0.131)` -> lower quarter-circle bevel (`r: 0.088 -> 0.138, y: -0.131 -> -0.081`) -> straight cylinder barrel (`r = 0.138, y: -0.081 -> +0.081`) -> upper quarter-circle crown bevel (`r: 0.138 -> 0.088, y: +0.081 -> +0.131`) -> flat top crown `(0.088 -> 0, +0.131)`, setting `aBevelMask = sin(i / arcSegs * π) * 0.95` along both toroidal bevel shoulders.
   - **3D Relief Face Geometry (wrapped onto `+Z` front at `r ≈ 0.140 m`, never blurry 2D canvas decals):**
     - **Eyes & Catchlights:** Dark `#22191c` chamfered blocks (`0.022 × 0.034 × 0.010 m`) at `ang = ±0.245 rad, y = headY + 0.016 m`, plus `#fff6ea` specular catchlight nubs (`0.007 × 0.008 m`) so expressions read warmly even in shade.
     - **Angled Brows & Cheek Blushes:** Hair-toned brow bars (`0.031 × 0.0085 m`, tilted `∓0.09 rad`) at `y = eyeY + 0.031 m`, plus warm `#df9184` blush ovals at `ang = ±0.39 rad, y = headY - 0.014 m`.
     - **Curved 3D Smile Arc:** 7-point Catmull-Rom tube (`r = 0.0044 m`, `#3d201e`) spanning `θ ∈ [-0.165, +0.165]` around `y = headY - 0.032 .. -0.043 m`.
2. **Chamfered R15 Block Builder (`createChamferedBlockGeometry(w, h, d, bevel, segs, taper)`):**
   - Builds a 6-face outward-wound (`u × v = n`) rounded-chamfer block with analytical corner normals, trapezoidal `topScaleX/Z` & `bottomScaleX/Z` normal correction, and `aBevelMask` highlighting worn chamfer edges.

---

## 2. *Tiny Glade* Matte Gouache Couture Shader (`onBeforeCompile`)

Share a single compiled `MeshStandardMaterial` (`roughness: 0.89, metalness: 0.0`, `customProgramCacheKey = () => "tg_roman_r15_gouache_v2_couture"`) across every villager and hand prop, driven entirely by vertex attributes `aBaseColor`, `aWearData`, and `aPatinaData`:

```glsl
// Vertex attributes:
// attribute vec3 aBaseColor;  // Linear RGB desaturated mineral/plant-dye gouache pigment
// attribute vec4 aWearData;   // x: bevelMask, y: plumMask, z: hemMudWear, w: materialType (0..4)
// attribute vec3 aPatinaData; // x: brushStrength, y: charRestY, z: creaseSunMask (-1 crease AO .. +1 sun bleach)

// Inside #include <color_fragment>:
float dab = rcNoise(vCharLocalPos * 36.0) * 0.64 + rcNoise(vCharLocalPos * 96.0) * 0.36;
vec3 baseCol = vBaseColor * (1.0 + (dab - 0.5) * 0.135 * vPatinaData.x);

// Warp-weft linen/wool micro-grain (matType == 1.0), leather pebble (2.0), straw/wood fiber (4.0)
float isCloth = 1.0 - clamp(abs(vWearData.w - 1.0), 0.0, 1.0);
float warp = sin((vCharLocalPos.x + vCharLocalPos.z) * 285.0 + dab * 2.1);
float weft = sin(vCharLocalPos.y * 270.0 + dab * 1.7);
baseCol *= (1.0 + ((warp * 0.5 + weft * 0.5) * 0.042 + (warp * weft) * 0.025) * isCloth);

// Sun-bleached upper shoulders / straw crowns (+creaseSun) & belt/kolpos plum fold AO (-creaseSun)
vec3 warmChalk = pow(vec3(246.0, 236.0, 218.0) / 255.0, vec3(2.2));
vec3 plumShadow = pow(vec3(59.0, 38.0, 62.0) / 255.0, vec3(2.2));
baseCol = mix(baseCol, mix(baseCol * 1.13, warmChalk, 0.25), clamp(vPatinaData.z, 0.0, 1.0) * 0.56);
baseCol = mix(baseCol, mix(baseCol * 0.46, plumShadow, 0.46), clamp(-vPatinaData.z, 0.0, 1.0) * 0.64);

// Campanian dry-earth (#6e533b) & damp-loam (#4c3628) lower-hem & boot patina
float mudNoise = rcNoise(vCharLocalPos * 52.0) * 0.65 + rcNoise(vCharLocalPos * 136.0) * 0.35;
float lowBootProx = (1.0 - smoothstep(0.008, 0.098, vPatinaData.y)) * 0.36 * clamp(vWearData.y, 0.0, 1.0);
float mudMask = clamp((vWearData.z * 0.88 + lowBootProx) * smoothstep(0.22, 0.76, mudNoise + vWearData.z * 0.34), 0.0, 0.76);
vec3 patinaSoil = mix(pow(vec3(110.0, 83.0, 59.0) / 255.0, vec3(2.2)), pow(vec3(76.0, 54.0, 40.0) / 255.0, vec3(2.2)), smoothstep(0.42, 0.82, mudNoise));
baseCol = mix(baseCol, patinaSoil, mudMask);

// #3b263e plum upward ground-bounce + wrapped diffuse (ndl = dot(N,L)*0.52 + 0.48) + rim fuzz + gl_FragColor.a = 0.85
```

- **Instanced `#2c1c30` Contact Shadow Puddles (`+2 cm`):** Render one `InstancedMesh` of horizontal `PlaneGeometry` discs at `(v.x, v.y + 0.02, v.z)` (`polygonOffset: true, depthWrite: false`) scaling `0.54 × 0.62 m * heightScale` (widened `1.14x` during `hoe_soil`, `harvest_reap`, and `crouch_admire`).

---

## 3. 11+ Joint Hierarchical Tree, Right-Handed Sign Laws & Exact Sole Solver

```mermaid
flowchart TD
  Root["root (y = 0.000m sole contact, rotation.y = yaw)"] --> Scale["scaleGroup (heightScale: 0.76..1.03)"]
  Scale --> Pelvis["1. pelvisPivot (LowerTorso + Belt, y = 0.640m)"]
  Scale --> TwoHand["twoHandToolPivot (Roll-Locked Hoe / Scopae Broom)"]
  Pelvis --> Skirt["tunicaSkirtPivot (+0.068m) -> skirtFrontPivot (+0.068z) & skirtBackPivot (-0.068z)"]
  Pelvis --> Waist["2. waistPivot (+0.068m) -> 3. chestPivot (UpperTorso + Conformal Wraps, +0.058m)"]
  Waist --> Neck["4. neckPivot (Roblox Cylinder Head + Minkowski Hair Cap, +0.405m)"]
  Waist --> Vessel["vesselPivot (2-Hand Basket/Amphora/Hydria) & feedBowlPivot (Level Alveolus)"]
  Waist --> ShL["5. shoulderLPivot (+0.256, +0.358, 0) -> 6. elbowLPivot (0, -0.220, 0) -> handPropLPivot"]
  Waist --> ShR["7. shoulderRPivot (-0.256, +0.358, 0) -> 8. elbowRPivot (0, -0.220, 0) -> handPropRPivot"]
  Pelvis --> HipL["9. hipLPivot (+0.095, -0.020, 0) -> 10. kneeLPivot (0, -0.300, 0) -> ankleLPivot (0, -0.255, 0)"]
  Pelvis --> HipR["11. hipRPivot (-0.095, -0.020, 0) -> 12. kneeRPivot (0, -0.300, 0) -> ankleRPivot (0, -0.255, 0)"]
```

### Mandatory Biomechanical Sign Clamps & Heel/Toe Ground Contact (`computeLowestSoleY`)
1. **Knees Bend Backward ONLY (`knee.rotation.x >= 0`):** `blendedPose[P_KNEEL_RX] = Math.max(0, blendedPose[P_KNEEL_RX])` (same on `R`) — **zero** forward flamingo hyperextension.
2. **Elbows Bend Forward ONLY (`elbow.rotation.x <= 0`):** `blendedPose[P_ELBL_RX] = Math.min(0, blendedPose[P_ELBL_RX])` (same on `R`) — **zero** backward broken-elbow bend.
3. **Exact Heel & Toe Sole Contact (`computeLowestSoleY`):** Evaluate both heel (`FOOT_HEEL_Z = -0.076 m`) and toe (`FOOT_TOE_Z = +0.128 m`) heights across `pelvisRX/RZ`, `hipRX/RZ`, `kneeRX`, and `ankleRX` for both feet, setting `finalPelvisY = PELVIS_REST_Y + pose[P_PELVIS_OY] - lowestSoleY + walkAirBounce * 0.35` so the planted sandal/boot sole kisses `y = 0.000 m` across every walk, squat, reap, and crossfade!

---

## 4. 14-State Zero-GC Normalized Crossfade Mixer, Contextual Tools & Look-At IK

Maintain normalized weights `weights: Record<CharacterAnimState, number>` (`fadeStep = 1 - exp(-6.5 * dt)`, `sum(weights) === 1.0`) blended over 35 `Float32Array` channels:

| State (`CharacterAnimState`) | Contextual Prop Swap (`w > 0.38`) | Lower-Body & Torso Kinematics | Arm, Tool & Head Motion |
| :--- | :--- | :--- | :--- |
| **`idle`** | Native role prop | `0.35 Hz` breath, subtle hip sway | Relaxed `±0.035 rad` arm sway, gentle head gaze |
| **`walk`** | Native role prop | `walkCycleRad += dt * (0.45 + effSpeed * 0.92) * 2π`; `hip = ∓0.58 sin` | Counter-swing arms `±0.52 sin`, torso counter-twist |
| **`carry_walk`** | Two-hand `vesselMesh` | Shortened steady stride (`hip = ∓0.50 sin`), upright `waistRX = -0.035` | Both hands cradle *qualus*, *amphora*, or *hydria* at `(0, 0.145, +0.285)` |
| **`tend_vines`** | Native *falx* / craft tool | Planted staggered stance + ankle lift | Overhead/workbench reach (`shR = -1.75 + 0.34 snip`), `headRX = -0.35` (used at *Vinea*, *Fabrica*, *Apiarium*, *Torcularium*, *Pistrinum*) |
| **`hoe_soil`** (`hoe_ground`) | `PropSarculumHoe` (roll-locked) | `0.85 Hz` staggered knee brace + `waistRX: 0.28 -> 0.52` chop | Two-hand *sarculum* hoe strikes soil at `y = 0.018–0.020 m` via `cross(UP, -handleDir)` basis |
| **`harvest_reap`** | `PropContextSickle` + `PropWheatBundle` | `0.95 Hz` deep wide reaper stance (`hip = -0.52, knee = +0.86`) | Left hand gathers wheat stalks; right sweeps horizontal *falx messoria* at shin height |
| **`scatter_feed`** | `PropAlveolusFeedBowl` | `1.15 Hz` soft knee bounce + torso sweep `chestRY = -0.18 sin` | Left hip cradles level *alveolus* grain trough; right broadcasts grain arcs + emits `getActiveFeedBroadcasts()` |
| **`groom_beast`** | `PropCurryBrush` | `1.10 Hz` warm lean (`waistRX = 0.22`) | Left hand steadies ox/horse/sheep; right makes circular curry-brush strokes |
| **`draw_water`** | Native vessel / chute | `5.2 s` braced haul + decant/pour cycle (`pourBlend`) | Alternating rope/vessel haul + smooth decanting tilt (at *Puteal*, *Horreum*, *Silo*, *Furnus*, *Trapetum*, troughs) |
| **`inspect_tablet`** | *Tabula* + *stilus* / *volumen* | `4.8 s` ledger tally + `glanceUp` cycle | Left cradles diptych/scroll; right scribes `3.5 Hz` tallies then glances up nodding |
| **`sweep`** | `PropScopaeBroom` | `1.10 Hz` lateral weight shift (`waistRY = 0.18 sin`) | Coupled two-hand twig broom sweep kissing cobbles/threshing floor at `y = 0.014 m` |
| **`chat`** | Native role prop (hip-tucked) | Relaxed stance, face-to-face at `>= 0.86 m` | Asynchronous two-hand conversational gestures + `3.4 Hz` head nods |
| **`wave`** | Native role prop (hip-tucked) | Cheerful `1.4 Hz` knee bounce | Right arm raised high (`shRX = -2.55`), `2.8 Hz` friendly wave |
| **`crouch_admire`** | Native role prop (hip-tucked) | Deep balanced squat (`hip = -0.82, knee = +1.42, ankle = -0.60`) | Warm lean (`waistRX = 0.24`), coaxing right-hand gesture toward ducklings, shrine garlands, or rabbits |

- **Smart Roman Hip-Cradle & Staff/Pail Biases:** When two-handed vessel carriers (*Vilica*, *Cellarius*, *Aquaria*) switch out of `carry_walk` / `draw_water` into `idle`, `chat`, or `wave` (`contextTool === "none"`), `vesselPivot` smoothly tucks onto the left hip (`[0.145, 0.095, 0.205]`) freeing the right arm to gesture or wave! Similarly, *Pastor* biases `shR/elbR` (`elbR = -0.54`) so his `PropPedum` crook (`x = -0.044`) clears his forearm, and *Bubulcus* abducts `shLRZ = +0.16` so his oak `PropSitulaPail` clears his left thigh.
- **Layered Spine + Neck Look-At IK:** Distribute damped `smoothedLookYaw` across `waistRY (14%) + chestRY (24%) + headRY (62%)` and `smoothedLookPitch` across `chestRX (22%) + headRX (78%)`.

---

## 5. 10 Campanian Roles, Micro-Craft Props & 17-Culture Wardrobe Adaptation

### 5.1 10-Role Campanian *Villa Rustica* Cast & Belt Micro-Craft (`romanCharacterRig.ts`)
1. **`vilicus` (Marcus — Overseer):** Ecru *tunica* + slope-matched madder *clavi*, conformal rust *sagum* + bronze penannular *fibula*, leather *marsupium* pouch, iron slide-key (*clavis Laconica*), wax *tabula* diptych & bronze *stilus*.
2. **`vilica` (Livia — Matron & Gardener):** Saffron *subucula* + pleated madder-rose *stola* + cream *instita*, conformal indigo *palla* shawl, braided chignon (`rotX = -0.48π`) + *vitta*, linen seed pouch + iron spring-shears (*forfices*), osier *qualus* fig/cabbage basket.
3. **`vindemiator` (Tullius — Vine-Dresser, Beekeeper & Artisan):** Olive bloused *kolpos* *tunica* + cross-stitched linen skirt patch, straw *petasus* pivoted at `[0, headY + 0.094, -0.002]` + *amentum* chin cord, slate whetstone (*cos*) in horn sheath, iron *falx vinitoria* billhook.
4. **`agricola` (Gaius — Grain Reaper & Miller):** Sun-bleached russet *tunica* (`mudWear = 0.72`) + stitched right-knee flax patch, wide ox-hide belt + terracotta *laguncula* canteen + iron tool ring, recessed linen brow sweatband, toothed crescent *falx messoria* sickle.
5. **`cellarius` (Rufus — Pressman & Cellarer):** Sienna *tunica* + coarse-linen bib apron with pocket, tucked cellar rag & burgundy *mustum* press stains, linen *fascia* headband, pine-pitched Campanian *amphora*.
6. **`aquaria` (Clara — Water-Bearer & Poultry Maid):** Woad-blue *tunica* + ochre key-trim, seamless linen *mitra* kerchief + temple curls, 3-handled terracotta *hydria* with gleaming water meniscus.
7. **`pastor` (Silvanus — Shepherd & Goatherd):** Oatmeal wool *tunica*, conformal hooded *cucullus* capelet + oak toggle, cross-gartered *fasciae crurales* leg-wraps, leather *pera* satchel + 5-reed wooden *syrinx* panpipe, smile-safe chin beard, ash *pedum* crook.
8. **`bubulcus` (Statius — Ox-Herdsman, Groom & Swineherd):** Walnut *tunica* + conformal laced split-leather *scortea* jerkin with scooped armholes, 3-loop coiled hemp halter rope (*funis*), rawhide *perones*, stave-built oak *situla* pail with iron hoops.
9. **`dominus` (Quintus — Estate Owner):** Ivory *tunica* + Tyrian-plum *clavi*, conformal ochre-bordered *pallium* + chest *sinus*, silvered temple locks, patrician crimson *mullei* boots with ivory *lunula* crescents, gold *anulus* ring, sealed papyrus *volumen* scroll.
10. **`puella` (Camilla — Freeborn Villa Child, `0.76x`):** Cream *tunica* + embroidered coral *limbus* hem, golden lentoid *bulla* amulet on crimson cord, braided pigtails + coral ribbon bows, wildflower poppy/chamomile/lavender bouquet.

### 5.2 Multi-Era 17-Culture Wardrobe Adaptation (`src/engine/characters/index.ts` & `cultureTheme.ts`)

For multi-world historical builders (Farms, Cities, Supply-Chain Factories), `CULTURE_THEMES` and `CULTURE_CREW_MAPPINGS` deterministically adapt **17 historical cultures** × **8 social/labor archetypes** (`worker`, `overseer`, `artisan`, `merchant`, `carrier`, `scholar`, `official`, `child`) onto our 10 R15 silhouettes, 16 `CulturalHeadwearId` variants, natural mineral/plant dyes, and regional work-dust tints (`wearDustHex`):

- **Ancient Mediterranean & Near East (`roman`, `greek`, `egyptian_old_kingdom`, `egyptian_new_kingdom`, `babylonian`, `levantine`, `byzantine`):** Linen *schenti* / *subligaculum* loincloths + *khat* headcloths + limestone quarry dust (Giza); Doric *exomis* & felt *pilos* (Athens); fringed wool tunics & brick-kiln clay dust (Babylon); murex-trimmed *dalmatica* (Constantinople).
- **East Asian & Silk Road (`qin_han`, `tang_ming`, `silk_sogdian`, `postwar_japanese`):** Cross-collar *shenyi* / *shuhe* + *futou* / *toujin* caps + loess/kaolin kiln dust (Chang'an / Jingdezhen); belted Sogdian *kaftan* + pointed felt *kalpak* (Samarkand); navy cotton shop coats + *toyota_shop_cap* (20th c. Koromo/Nagoya).
- **Medieval, Early Modern, Industrial & Mesoamerican (`hanseatic`, `venetian`, `dutch_voc`, `georgian_british`, `victorian_industrial`, `mesoamerican`):** Draped wool *chaperon* & tarred quay aprons (Lübeck); crimson *berretta* & Arsenale rope/oakum gear (Venice); broad-brim felt hats & Delftware clay aprons (Amsterdam); tricorn hats, waistcoats & coal/foundry soot (Georgian/Victorian Britain); maguey-fiber *tilmatli* cloaks, *maxtlatl* loincloths, cotton headbands & *chinampa* lake-silt patina (Tenochtitlan).

```ts
import { createRomanCharacterRigFactory } from "../../scene/romanCharacterRig";
import { createCulturalCharacterActor } from "../characters";

const rigFactory = createRomanCharacterRigFactory();
const { actor, palette } = createCulturalCharacterActor(rigFactory, "tang_ming", "artisan", 404);
// Inspects periodTitle, garmentDescription, primaryTunicHex, wearDustHex, & defaultTaskAnim!
```

---

## 6. Outer Estate Workshop Schedules & Deadlock-Free 2D NavGrid Summary

Distribute the 10 villagers across **both** inner courtyard porches and outer estate workshops (`src/scene/farmEstateLayout.ts` & `src/scene/romanVillagers.ts`) so the entire diorama teems with purposeful craft:
- **Outer Estate Workshops & Fields (8 of 10 Villagers):** *Horreum* raised granary, *Turris Granaria* cylindrical silo, *Torcularium* (*Prelum* beam press & *Trapetum* rotary olive mill), *Fabrica* blacksmith forge & carpenter workbench, *Pistrinum* lava mill & *Furnus* beehive bread oven, *Apiarium* wicker beehives, *Compitum Larum* wayside shrine, *Vinea Jugata* vineyard rows, *Seges* wheat furrows & *Area Triturae* circular stone threshing floor, *Hortus* cruciform vegetable beds, *Piscina* duck pond, *Gallinarium* hen-ark, *Cancelli* horse/cattle paddock, *Ovile*/*Caprile* sheep/goat pasture, and *Hara* oak-shade pig pen.
- **Courtyard & Single-Token Gate Discipline:** Keep *Dominus* (`Quintus`) inside the courtyard/*Porticus*/*Trichila* (`0` gate crossings) and route only `2` villagers (*Clara*, *Marcus*) occasionally through the `1.06 m` *Porta* archway guarded by `inGateThroat` single-token mutex, velocity-space right-hand sidestep (`yieldFactor >= 0.48`), `1.05 s` `ghostPassTimer` watchdog, `isInsideHortusBed` / `isInsideOutbuildingSolid` continuous sub-cell guards, `isInNarrowWorkZone` chat suppression, and `0.1 mm` `Cobble`/`Flagstone`/`Step` raycast foot-snapping (instantiating `createRomanOutbuildings` **before** `createRomanVillagers`!).
