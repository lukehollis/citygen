# Wardrobe review, 2026-12-03

Scope: all 33 wearable pieces (11 weapons, 4 off-hand, 5 helmets, 5 cuirasses, 4 belts, 4 boots and greaves), the 3 projectiles, the 4 gear caches, the gear icons and the equipment panel. Sheets: `scratch/wearables-review/round0..3` and `scratch/wardrobe-review/2026-12-03-r4` (round 4, captured with this skill's script); game captures in `scratch/wearables-review/game1..4`; before and after pairs in `scratch/wardrobe-review/2026-12-03-r4/compare/`.

## Round 0: what was shipped

Every automated check passed (`verify_combat_system.ts`: 33 pieces, 0 NaN). On the first close sheets:

- **P0** Gladius Hispaniensis in floating fragments. Hair through every helmet; cheek guards and neck guards floating planks. Shields carried flat like trays beside the hip; weapons held through the belly. Muscle cuirass: a yellow box with two squares and a red slab for a back. Oval shield and parma made of stair-stepped planks. Net: three rings.
- **P1** Everything a single flat tone on boxes; saturated orange "bronze"; no rivets, straps, hinges, grain or wear anywhere; blades thin as needles; mail a plain dark box; scale a wavy orange box.
- **UI** The panel showed a ghost SVG silhouette that never wore the kit. The 240-icon atlas was a separate set of flat-shaded Blender primitives that did not match the worn meshes.

Score on the eight properties: 2 to 5 of 16 for every piece.

## What was done

- A sculpting kit (`armory/gearKit.ts`) and all 33 pieces rebuilt on it, plus projectiles and caches.
- Gouache material: bronze, painted board, mail, crest hair and lengthwise timber surfaces; metal shades to umber, never plum.
- Rig: `setWornGear` (bare-crowned head, plain torso, plain waist, shoes off), carry stances, skirt-panel mounts.
- Wardrobe studio (`/items/wardrobe`), gear icons baked from the meshes, living figure in the panel, panel wear section rebuilt.

## Rounds 1 to 4: defects found on the sheets and fixed

| Round | Found | Fix |
|---|---|---|
| 1 | blades drawn edge-on and some inside out | blade frame hand corrected in the kit; icon shows the flat |
| 1 | taper NaN at blade tips (24 vertices) | clamp the base of every fractional power |
| 1 | crests sparse spikes; murmillo fin oversized | packed core under thicker strands; fin lowered |
| 1 | shoulder plates standing up like fins | bands of a dome over the shoulder |
| 1 | tunic stripes and civilian belt through the hem of cuirasses | plain waist under a cuirass or belt |
| 1 | shield carried face-in at the side | carry brings it across the left front |
| 1 | sandal straps invisible; greaves plain tubes | bare foot with toes; ridge, knee dome, rolled rim |
| 2 | polearm icons hairlines; net icon lying down; trident edge-on | icons frame the head; net hangs; trident turned |
| 2 | scutum emblem smeared | fewer, fuller feathers; one bold border line |
| 3 | a kit weighed 90k to 128k triangles | budgets; primitives trimmed to 37k to 62k with no visible loss |
| 3 | panel: tab row pushed the panel wider than itself; two "Gladius" cards; five rarity border colours and glows | min-size guard, short tabs; own short names; one hairline, corner mark |
| 4 (gate) | Montefortino tail and crown cut the skull by up to 23 mm | tail thrown further back; fuller crown |
| 4 | caligae still dark blocks on the body (toes showed only in the icon) | boots take the civilian shoes off |

## Numbers (gate `--report`)

| | Round 0 | Round 4 |
|---|---|---|
| triangles, all 33 pieces | 117,088 | 248,342 |
| triangles, heaviest kit | not measured (about 20,000 by share) | 62,816 (centurion) |
| tones per piece (min / median) | 2 to 4 (counted by eye on the sheets) | 12 / 20 |
| pieces with wear written in | 0 | 33 |
| pieces over 8% hot orange | every bronze piece (by eye; the gate did not exist) | 0 |

## Scores, round 4 (of 16)

Weapons 13 to 15. Shields 14 to 15; net 12. Imperial and centurion helmets 15; Montefortino 14; murmillo 12; Thraex 13. Segmentata 15; squamata 15; hamata 13; musculata 14; subarmalis 14. Cingulum 15; pteryges 14; balteus 13; cuisses 13. Caligae 13; wraps 12; iron greaves 12; gilt greaves 13. Caches 13 to 14.

## Open (P2 unless marked)

- Murmillo and Thraex visors are plain below the eye grilles: no embossed bands, rim or cheek modelling.
- Greaves are broad plain plates between knee and ankle; the calf modelling barely reads.
- Rawhide boot toe is a lump; its lacing floats a little above the hide.
- Bronze helmets are one even olive-brown at street distance; the hammer-course tones need more range.
- Hamata doubling reads only close; sleeves are plain.
- **P1** The other 207 catalog icons (food, tools, coins and the catalog's non-wearable arms) are still the old flat Blender renders and sit beside the new gear icons in the bar and satchel.
- The studio's light is not the city's: bronze reads warmer there. Judge colour in the game capture.
- Not reviewed: first-person view, arena fighters at distance, night.
