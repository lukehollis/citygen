# Item icon review — 3 to 4 December 2026

The owner asked for every catalog item that is not worn to be redone "at the level of quality and detail of the Tiny
Glade world", with several rounds of close review. Before this pass the 240 icons in
`public/worlds/cities/item-icons/roman-items-atlas.webp` were flat primitives (a sphere on a stick for a goblet, a
cylinder for a barrel; see `scratch/wearables-review/roman-items-atlas-old.webp`). Now each item is a mesh in
`src/scene/items/<category>.ts`, built with the gear kit and the same gouache material as the worn pieces, and its
icon is baked from that mesh (`bun scripts/bake_roman_item_icons.ts`).

## How it was run

- One agent per category (drink was the exemplar written first), each with `scratch/item-review/BRIEF.md` and
  `references/item_modelling_guide.md`. Each round: gate, capture (300 px, turn, 56 px slot), open the three PNGs,
  write the defects (P0/P1/P2), fix. The bar: 12 of 16 on the eight properties with no 0, scored on the sheets.
- I reviewed the last sheets of each category myself and sent items back when the sheet did not support the score.
  The agents' own scores ran one to three points high on their first drafts; every category's first draft that
  "passed the gate" scored 6–9 on its sheets.
- After every category was through, a preview bake of the whole atlas at real slot size
  (`scratch/item-review/atlas-preview-2026-12-04/part0..2.png`) was the last review: it shows which items still do not
  read at 56 px beside their neighbours.

## Rounds per category (last review folder in `scratch/item-review/`)

| Category | Rounds | Notes |
|---|---|---|
| drink | exemplar + review | the floor the others had to beat |
| food (kitchen / produce) | r7 / r12 | |
| clothing (garments / jewels) | r8 / r7 | `cucullus_hood` sent back (11–12) |
| culture | r9 | |
| currency | r19 | `aes_rude` rebuilt four times (orb lumps → bumped orbs → convex hulls → hulls with one planar fracture); `silver_ingot`, `copper_oxhide_ingot` sent back after the atlas preview |
| medicine | r8 | `bronze_strigil` rendered one pale tone whatever its paint: sent back to find the cause |
| tools (craft / forge) | r10 / r5 | |
| weapons | r9 | |
| writing | r8 | |
| cargo (goods / materials) | r6 / r7 | `equestrian_bronze_mini` sent back (11) |
| shields / armor | r4, then armor again | the armor sheet had not been opened by its agent; on review the helmets read lemon-yellow and chalky grey with flat cheek plates and a stuck-on orange square, so all 8 armor items went back for rounds |

## What the pass taught (now in the skill)

- **Stopping early is the failure mode.** Three rounds after the first complete draft is the floor, and a round
  only counts when its pictures were opened.
- **One bold feature names an item at 56 px**; construction and wear are the second layer.
- **Hard things need hard edges.** A broken bronze lump made by bumping a sphere reads as a dumpling whatever its
  paint; per-triangle rims on a convex hull read as wireframe crystals. What worked: a few large flat facets, one
  planar fracture made by clipping the point cloud, edge rubbing only where faces meet at a real angle.
- **When paint does not show, check the material first** (wrong material type, or paint overridden), not the paint.
- **The atlas preview is a review of its own**: dark metals that look fine at 300 px go charcoal at 56 px.

## Final bake (4 December 2026)

- Atlas `ffa1e191-ecad247a` (sha256 `32a5f81fc193…`, 2560 × 2400, 1.52 MB); `--check` current; `item_icon_gate.ts` passed
  (207 non-worn items, 12 categories); `verify_roman_item_catalog.ts` PASS (240 items).
- `icon_pixel_audit.py`: **PASS, 240 icons within limits**, after the whole-atlas preview had failed six
  (`sagum_cloak` and `leather_calcei` luma 0.194 → 0.275 / 0.289, `straw_petasus` yellow 0.448 → under 0.35,
  `linen_bandages` luma 0.776 / spread 0.062 → 0.695 / 0.079, `copper_as` spread 0.068 → 0.089, `aes_rude` spread
  0.053 → 0.101). Fixed by tone and material, shapes untouched.
- Items sent back, final scores on their last sheets (`scratch/item-review/2026-12-04-armor-r6*/`,
  `2026-12-04-three-items-r4/`): the eight armor items 12–14 (manica 12, barbuta 13, the rest 14);
  `bronze_strigil` 12 (from 10; the pale tone was the bevel value lighting the whole thin blade, not the paint);
  `equestrian_bronze_mini` 12 (from 11); `cucullus_hood` 13.
- In the game (private preview, 1280 × 860): the catalog (`/items`, armour and bath & medicine) and, on foot, the
  bar and the Armory & Satchel panel load `roman-items-atlas.webp?v=32a5f81fc193` and show the new icons.
- The atlas URL now carries the sheet's hash (see the skill): the shipped site had been serving the 3 December
  atlas with a four-hour cache, so a plain re-upload would have shown players the old icons for hours.

## Open

- **Weakest at slot size:** `manica_armguard` (12) reads as a ribbed blue tube, its lames nearly one tone;
  `pectorale_bronze` (14) stands in the air on stiff straps, luma 0.29 near the murky floor.
- **Soft cloud mottle** on every iron and bronze helmet bowl: patina reads as clouds, not as crisp patches or
  facets, because painted edges blur at the bowls' vertex spacing (needs denser bowls or a facet pass).
- `equestrian_bronze_mini`: gilt and verdigris sit in large camouflage-like blotches; tube legs; a simple rider;
  the cloak reads as a flat panel from the front.
- `bronze_strigil`: the oil flask reads as glazed pottery, not glass; a stepped edge on the patina islands.
- `cucullus_hood`: weave faint at 300 px; a small knob at the tip.
- `sagum_cloak` and `leather_calcei` sit just over the luma floor; the calcei are a strong red.
- Loudest icons in the set (not failing, worth a look): `scutum_imperial` 0.78, `scutum_praetorian` 0.76, `rudis` 0.63.
