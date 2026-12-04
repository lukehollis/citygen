---
name: tiny-glade-wearable-gear
description: Quality bar, construction rules, fitting contracts, review loop and hard gates for everything a figure wears or carries (weapons, shields, helmets, cuirasses, belts, greaves, boots), the gear caches it is found in, the gear icons and the equipment panel. Use before and after any change to `src/scene/armory/`, `romanArmoryMeshes.ts`, the gear materials in `romanCharacterRig.ts`, `wardrobeStage.ts`, `WardrobeFigure.tsx`, `gearIconSheet.ts`, the wear section of `CombatPanels.tsx`, or when adding a wearable piece, a new kit, or gear for another culture.
---

# Tiny Glade Wearable Gear

A piece of gear is finished when it would sit in a Tiny Glade scene without apology: chunky and soft-edged, built from the parts a real one is built from, each part its own tone, worn where use wears it, in quiet related colour. Compiling, passing the combat checks and having no console errors say nothing about that.

**Read [references/wardrobe_review_2026-12-03.md](references/wardrobe_review_2026-12-03.md) first.** It shows what was shipped before this skill existed (boxes and planks that passed every automated check) and what it took to fix.

## The rule this skill exists for: several rounds, judged from close sheets

The wardrobe was first shipped as placeholders because the work stopped after one pass and was only ever seen as a 60 pixel figure in a wide shot. Never again:

1. **Capture before you touch anything** (`capture_wardrobe_sheets.ts`, round 0). You cannot claim an improvement you did not measure against.
2. **Judge every piece on the close sheets**, not in the game view: alone at 440 px, worn from four sides, in whole kits standing, fighting and walking, and at slot size (56 px). Open every sheet and look at every cell.
3. **Write the defects down by severity** (P0 broken, P1 off-style, P2 polish) before fixing. A sheet with no written defect has not been reviewed.
4. **Fix, capture the next round, review again.** The minimum is three rounds after round 0. The rebuild in the review took four and each one found things the last had missed (shields held face-in, a crest of sparse spikes, shoulder plates standing up like fins, boots hidden inside the civilian shoe, a helmet tail through the skull).
5. **Then check it in the real game** (city light, walking figure, the panel open), because the studio is not the city.
6. **Stop only when** every piece scores at least 12 of 16 on the eight properties below with no zero, the gates pass, and the review is written with its open defects listed. If you run out of time first, say so and list what is open. Never report it as done.

## What a piece must have

| Property | Means for gear | 0 looks like |
|---|---|---|
| Built from pieces | plates, lames, scales, boards, staves, straps, cords, rivets, each modelled | one box per piece, a slab for a cuirass |
| Each piece its own tone | `g.tone()` per plate, scale, board, strand; painted variation across a surface | one flat colour |
| Wear by cause | edges rubbed bright (`aBevelMask`), oxide and shade in recesses (`aCrease` below 0), paint knocked at the rim and foot (`aCrease` above 0 on `MAT_PAINT`), mud at the ground | no wear, or noise scattered evenly |
| Soft, broken edges | chamfers, rolled rims, crowned straps, hand-ground blade edges that waver | ruler lines, knife-edged boxes |
| Real construction | how it is held together shows: hinges, tie loops and thongs, buckles, nails in a binding, a tang riveted into wood, a lining under a helmet's brow | parts touching with nothing joining them, or floating |
| Quiet related colour | the kit palette (`PAL` in `gearKit.ts`): iron leaning blue, brass and bronze leaning ochre, dulled madder and woad; one saturated note a figure | hot orange "bronze", primary red, plum shade on metal |
| Reads at every size | silhouette at 56 px, construction at 440 px, fit on the body | a hairline for a spear, a blob for a helmet |
| Fits and is worn | sits 12 to 20 mm off the body it covers, carried sensibly at rest, nothing through anything | hair through a helmet, a cloak bulging a cuirass, a shield lying flat like a tray |

## Where it lives

| File | Holds |
|---|---|
| `src/scene/armory/gearKit.ts` | the palette and the sculpting tools: `patch` (any curved plate, with per-vertex paint, crease and edge polish), `blade`, `ribbon` (straps), `cord`, `rivet`, `ring`, `buckle`, `blob`, `box`, `slab`, body contours (`torsoPoint`) |
| `src/scene/armory/weapons.ts`, `shields.ts`, `helmets.ts`, `cuirasses.ts`, `legArmor.ts`, `footArmor.ts`, `projectiles.ts`, `gearCaches.ts` | the pieces |
| `src/scene/romanArmoryMeshes.ts` | one shared geometry per piece, mounted on a wearer's bones; `carryOfWeapon` / `carryOfOffHand` |
| `src/scene/romanCharacterRig.ts` | the gouache material's gear surfaces (`MAT_BRONZE`, `MAT_PAINT`, `MAT_MAIL`, `MAT_HAIR`, `MAT_WOOD_Z`), `setWornGear` (the body under armour and the carry stance), `bones.skirtFront` / `skirtBack` |
| `src/scene/wardrobeStage.ts`, `src/components/RomanWardrobeStudioApp.tsx` (`/items/wardrobe`) | the studio: the real meshes alone, worn and in sheets; `window.__wardrobe` drives it. It also draws other people for the HUD (`role`/`seed` options; Aurelia's guide portraits in `AureliaMiniFigure.tsx`): a live caller passes `dt` so pose changes blend, while icons and sheets leave it unset and settle at once, so their bakes do not change |
| `src/components/rome-hud/gearIconSheet.ts`, `ItemIcon.tsx`, `scripts/bake_roman_gear_icons.ts` | gear icons baked from the meshes |
| `src/components/rome-hud/WardrobeFigure.tsx`, the wear section of `CombatPanels.tsx`, `.rh-wear*` in `rome-hud.css` | the equipment panel's living figure and slots |
| `src/scene/items/<category>.ts`, `itemKit.ts` (`turned`, `orb`, `coin`, `leaf`, `wicker`, `claySkin`) | every catalog item that is not worn, modelled once; its icon is baked from that mesh (see `references/item_modelling_guide.md`) |
| `scripts/bake_roman_item_icons.ts`, `scripts/pack_icons.py`, `public/worlds/cities/item-icons/roman-items-atlas.webp` | the item atlas: rendered from the meshes, cut to what is drawn and scaled to the same share of the cell (0.88) |

## Contracts

- **Spaces & zero arm/torso penetration.** A weapon is in right-hand space: grip along Z through the fist at the origin, point to +Z, edges ±Y, flats ±X. A shield is in left-hand space: face +X, tall axis Z; build it in board space and mount it stood cleanly off the outer face of the hand/forearm (`LowerArmL` reaches `x = +0.061` and rises along `+Y ∈ [+0.033, +0.229]`), shifted slightly forward (`-Y`) and yawed outward (`mountOnHand`) with stepped grip brackets so its curved rear wing clears **both** `LowerArmL` and `UpperArmL` (`0` penetrating vertices across `idle`, `walk`, `combat_idle`, and `combat_block`). A bow (`arcus`) MUST stand cleanly outside `LowerArmR` (`-X` / `+Z` clearance) so its upper recurve limb and bowstring never pass through the right forearm or upper arm in `idle`, `walk`, `combat_idle`, `combat_block`, or `combat_bow`; a gathered net (`retiarius_net`) MUST keep its grip knot within the fist (`y <= +0.025`) and hang its wrist casting coils strictly outside `+X` so zero cords clip the forearm. Helmets are in neck space round the head cylinder (r 0.138 at `HEAD_CENTER_Y`); cuirasses in chest space (`torsoPoint`), shoulder pieces in shoulder space as bands of a dome (`shoulderLame`); belts in pelvis space; aprons and strips in the tunic skirt's panel spaces; greaves in knee space; boots in ankle space.
- **The body changes under armour.** `equipActor` calls `setWornGear`: a helmet swaps in the bare-crowned head, a cuirass the plain tunic torso, a belt the plain waist, boots take the civilian shoes off (every boot brings the foot). Fit to those bodies. Never grow a piece until it hides what is under it.
- **Hanging things hang from what swings.** Aprons, pteryges and loin-wraps mount on `bones.skirtFront` / `skirtBack`, not the pelvis, or the thighs walk through them.
- **Every held piece has a carry.** A new weapon or shield gets a `carryOf…` class; check it standing and walking, not only fighting. A shield is carried across the left front showing its face.
- **Icons are the meshes.** A wearable piece's icon is baked from the mesh the figure wears. Never draw or model a separate icon for it. After any geometry change run the bake; the sheet records the geometry's fingerprint and `--check` fails when it is stale.
- **The panel shows the figure.** The equipment panel draws the player in exactly the kit equipped (`WardrobeFigure`), not a diagram. One hairline per card, the piece's own name on it (`GEAR_SHORT_NAME`), rarity as a small corner mark, nothing wider than the panel.
- **Budgets.** At most 22,000 triangles a piece and 66,000 a full kit (every arena fighter wears one). The kit's `box` costs 108 triangles and the rig's default block 300: use `slab` (12) for trims too small to show a chamfer, three-sided two-segment cords for crest strands, and patch resolutions no finer than the paint needs.
- **Surfaces.** Metal shades to umber oxide, never plum. Bronze takes tarnish in slow patches and verdigris only in creases. Timber with its grain along the piece takes `MAT_WOOD_Z`. A painted face is `MAT_PAINT` with the emblem painted per vertex in metres on the developed face; keep painted features at least 12 mm wide or they smear.
- **Numbers that bite & NaN-safe normals.** A taper `Math.pow(1 - x, p)` goes NaN at the tip when floating point puts `1 - x` a hair below zero: clamp it. A blade frame of the other hand turns its faces inside out (the kit corrects it; a hand-rolled strip will not). **Never** emit zero-area border walls (e.g. `taper = 0` at `u = 0/1` collapsing inner/outer vertices into identical points with `(0,0,0)` normals) and **never** share vertices across outer (`+n`) and inner (`-n`) shell faces (`dot = -1.0` antiparallel normals interpolate through `(0,0,0)` mid-triangle into WebGL `normalize(vNormal) = NaN`, which `UnrealBloomPass` spreads into a full-viewport black screen). Always duplicate rim vertices with outward radial edge normals and verify zero degenerate/antiparallel normals.

## Anti-patterns (each one was shipped)

| It looks like | The cause | The cure |
|---|---|---|
| A cuirass that is a grey box with slabs on the shoulders | one block per body part | hoops, plates, hinges and ties on the torso contour; dome bands on the shoulder |
| A muscle cuirass with two squares for a chest | anatomy as stuck-on boxes | model the relief in the shell's offset; rub the high parts, shade the hollows |
| Hair through the helmet, fringe under the brow | the helmet laid over the civilian head | the bare-crowned head, a bowl with 12 mm of lining, a felt roll at the brow |
| Cheek guards and neck guard floating beside the bowl | planks placed near the head | plates on the head's own curve, hinged, tied under the chin |
| A crest like a toothbrush | a few thin strands | a packed core under three rows of thick strands, each its own red |
| Shoulder plates standing up like fins | flat arches across the arm | bands of a dome whose pole points out along the arm |
| A sword in floating fragments; blades like needles | block segments; blade seen edge-on | one swept blade with a true section; show the flat in the icon |
| A shield made of stair-stepped planks, carried like a tray | boxes on a grid; no carry stance | a curved board with a painted face, a bound rim, a boss, a grip; the carry stance |
| A curved shield slicing straight through the left forearm / upper arm | insufficient `+X` standoff & yaw on curved `boardPoint` (`-sag` drops back into `x <= +0.061`), or long `gripBar` extending up past the fist (`y > +0.03`) | stand the board cleanly off the outer face of the hand (`handOutX` + standoff), shift slightly forward (`gripY > 0`), yaw outward (`-0.32..-0.42 rad`), step brackets outward from a compact fist grip, and verify `0` hits in `wardrobe_gate.ts` across all poses |
| Bow limbs / net cords impaling the forearm | `arcus` centered at `x = 0` along `±Y`, or `retiarius_net` wrist coils centered on `y > 0.03` | offset `arcus` outside `-X` / forward `+Z` of `LowerArmR`; keep net knot in fist (`y <= 0.025`) and hang coils strictly outside `+X`; enforced by `wardrobe_gate.ts` Section 6b |
| Sandal straps you cannot see | straps laid over the dark civilian shoe | the shoe comes off; the boot brings the foot and its toes |
| Orange metal | saturated bronze under warm light | ochre-leaning brass and bronze; the gate measures it |
| An icon that is not the piece | icons modelled separately | bake icons from the worn meshes |
| A panel with a ghost silhouette that ignores the kit | a diagram instead of the figure | draw the figure in the kit |
| Two cards called "Gladius", three called "Gladiator" | the first word of the name as the label | each piece's own short name |
| 100k triangles on one soldier | default-resolution primitives everywhere | the budgets above; measure with the gate's `--report` |

## Hard gates

Run all of them, in order, for every change. A change is not done until each exits 0 and the review is written.

```bash
# 1. Static checks for the files touched
pnpm exec tsc --noEmit
pnpm exec tsc -p .agents/skills/tiny-glade-wearable-gear/scripts/tsconfig.json --noEmit
pnpm exec eslint <touched-files> --max-warnings=0

# 2. The headless wardrobe gate (geometry, budgets, tones, wear, colour, skull/torso fit, multi-pose 3D forearm/upper-arm/torso penetration = 0 for every shield & weapon, body swap, carry)
bun .agents/skills/tiny-glade-wearable-gear/scripts/wardrobe_gate.ts --report

# 3. Combat and society regressions (the rig is shared with every resident)
bun scripts/verify_combat_system.ts
bun .agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts
bun scripts/verify_rome_simulation.ts

# 4. Review sheets (a server must be running; use localhost, never 127.0.0.1; bypass HTTP_PROXY for local CDP), one folder a round
NO_PROXY="127.0.0.1,localhost" no_proxy="127.0.0.1,localhost" \
  bun .agents/skills/tiny-glade-wearable-gear/scripts/capture_wardrobe_sheets.ts --out scratch/wardrobe-review/<date>-r<round>

# 5. Icons: bake after any geometry change, and check they are current
NO_PROXY="127.0.0.1,localhost" no_proxy="127.0.0.1,localhost" bun scripts/bake_roman_gear_icons.ts
bun scripts/bake_roman_gear_icons.ts --check

# 6. Inventory items (not worn): per category while modelling, then the whole atlas
bun .agents/skills/tiny-glade-wearable-gear/scripts/item_icon_gate.ts --category <name> --report
bun .agents/skills/tiny-glade-wearable-gear/scripts/capture_item_sheets.ts --out scratch/item-review/<date>-<name>-r<round> --category <name>
bun scripts/bake_roman_item_icons.ts && bun scripts/bake_roman_item_icons.ts --check
uv run --with pillow --with numpy python .agents/skills/tiny-glade-wearable-gear/scripts/icon_pixel_audit.py
bun scripts/verify_roman_item_catalog.ts
```

Other sessions edit this checkout at the same time. `tsc` on the whole tree can fail on their half-finished files: read the error paths and answer for your own. Patch shared files (`romanCharacterRig.ts`, `rome-hud.css`, `CombatPanels.tsx`) with exact-match replacements that abort if the file changed under you.

## Inventory items (not worn): the same bar, the same loop

Every catalog item that is not worn (food, vessels, tools, attire, coins, scrolls, remedies, ritual things, cargo, the catalog's arms) is a mesh in `src/scene/items/<category>.ts`, and its icon is baked from it. Read `references/item_modelling_guide.md` before touching one: it has the eight properties, the conventions the gate enforces, the kit and its traps, and the loop. The December 2026 rebuild (`references/item_review_2026-12-03.md`) took 240 flat primitives to modelled pieces in 6 to 16 rounds a category; what it taught:
- **Agents stop early.** A category that "passed the gate" on its first draft scored 6 to 9 of 16 on its sheets. Insist on three rounds after the first complete draft, judged from the opened PNGs (300 px, the turn, the 56 px slot) and a close-up of the weakest item; the owner judges the icons at slot size in the game.
- **One bold feature names it at 56 px** (the wedges of a panis quadratus, the hooked blade of a falx, the purple border of a praetexta); construction and wear are the second layer at 300 px.
- **Hard things need hard edges.** A broken metal lump made by bumping a sphere reads as a soft dumpling, whatever the paint; build fractures as real flat-faced hulls (`ConvexGeometry`, subdivided, with `aTint`/`aBevelMask`/`aCrease`) and use `MAT_METAL` for bare metal (the bronze surface adds its own green in creases).
- **When paint does not show, check the material first.** An item that renders one pale tone whatever its vertex paint is usually on the wrong material type or has its paint overridden, not under-painted.
- **Then the whole picture:** `bun scripts/bake_roman_item_icons.ts` (+ `--check`), `icon_pixel_audit.py` on the baked atlas, `verify_roman_item_catalog.ts`, old/new side by side (`scratch/item-review/tools/compare_atlas.py`), and the bar, satchel and catalog in the running game.
- **Bake a preview of the whole atlas before the last round** (`--out scratch/...`, then `icon_pixel_audit.py --atlas <dir>/roman-items-atlas.webp --manifest <dir>/manifest.json`). Per-category gates passed while six icons still failed on the finished pixels (a cloak and shoes murky at luma 0.19, a straw hat a yellow sheet, bandages chalky and flat, two coins one flat tone); only the whole-atlas audit caught them.
- **A new bake must reach players at once.** Public files are cached for four hours by the server and Cloudflare, so the sheets are loaded as `…webp?v=<sha256 prefix>`: the bakers write the hash into `src/components/rome-hud/iconAtlasVersions.ts` and `--check` fails when it and the file disagree. Commit the sheet and that file together; never hand-edit either, and never load a sheet by a bare URL.

## The review (what the gates cannot do)

For every sheet, score each piece on the eight properties (0 absent, 1 partly, 2 there) and write one line for every 0 or 1 saying what is missing and where. Classify P0 (broken: floating, cutting through, missing faces, wrong hand), P1 (off-style: any anti-pattern, a property at 0), P2 (polish: a property at 1). Fix P0 and P1; list P2. Then check it live in the real city under the full `UnrealBloomPass` post-pipeline — equip worn pieces (including `galea_montefortino` + `subarmalis`) on foot from the front and back, open the equipment panel, and enter a Colosseum duel to verify zero NaN/bloom blackouts (`verify_combat_system.ts` + non-black sunlit frames). Write the review to `references/wardrobe_review_<date>.md`: rounds, defects with their sheet, fixes, before and after numbers from the gate's report, and what stays open.

## Adding a piece or a culture's kit

1. Find a museum piece or an excavated one (use `tiny-glade-historical-autoresearch`) and list its parts and how they are joined. That list is the build.
2. Add its id to `combatCatalog.ts` and `gearIconSheet.ts` (id lists and `GEAR_SHORT_NAME`), build it with the kit in the right bone space, give it a carry if it is held.
3. Add it to a kit and capture. Review it alone, worn from four sides, in the kit standing, fighting and walking, and at slot size.
4. Run the gates, bake the icons, write the review.
