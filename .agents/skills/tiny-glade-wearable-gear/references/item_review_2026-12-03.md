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

## Open

Filled in after the final bake: final scores for the items sent back, the pixel audit's numbers, the check in
the game (bar, satchel, catalog), and anything still under the bar.
