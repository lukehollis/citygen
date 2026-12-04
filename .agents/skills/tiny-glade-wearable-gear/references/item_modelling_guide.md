# Modelling an inventory item

Every catalog item that is not worn (food, vessels, tools, attire, coins, scrolls, remedies, ritual things, cargo, and the catalog's non-wearable arms) is modelled once in `src/scene/items/<category>.ts` and its icon is baked from that mesh. It is drawn with the same kit and the same gouache material as the gear a figure wears, so a loaf, a helmet and a strongbox in one bar are plainly made of one world.

Read, in this order: this guide; `src/scene/items/itemKit.ts` (short); `src/scene/items/drink.ts` (the exemplar category: imitate its level, its comments and its habits); `src/scene/armory/gearKit.ts` (the tools). For arms, also skim `src/scene/armory/weapons.ts`, `shields.ts` and `helmets.ts` for how blades, boards and bowls are built (read only: another session owns those files).

## The bar

The icons being replaced were flat-shaded primitives: a sphere with a stick for a goblet, a cylinder for a barrel. An item passes when it would sit in a Tiny Glade scene without apology:

| Property | Means | 0 looks like |
|---|---|---|
| Built from pieces | staves and hoops, a blade and its tang and its rivets, a loaf and its scored crust, a book's boards, gatherings and clasps | one primitive, or primitives stuck together |
| Each piece its own tone | `g.tone()` per part; paint across every large surface | one flat colour per object |
| Wear by cause | lips, ridges and corners rubbed; grime in necks and under rims; soot where fire was; stain where oil ran | no wear, or noise spread evenly |
| Soft, hand-made edges | thrown pots a little out of round, boards chamfered, blades hand-ground | ruler-straight, knife-edged |
| Real construction | how it is held together and how it is used shows: a stopper and its seal, a handle's joins, a clamp across a crack, a cord and its knot | parts touching with nothing joining them, or floating |
| Quiet related colour | `PAL` and `ITEM_PAL` only; clay dulled to umber, bronze to ochre, greens sage and olive; one saturated note at most | orange clay, lime leaves, primary red |
| Reads at 56 px | one bold silhouette with one clear identifying feature; a small still life only when the thing is a set | a scatter of small parts; a hairline |
| Placed | it stands or lies as it would on a table: an amphora in its stand, a round loaf on a board, a scroll half unrolled | floating, sunk, balanced on a point |

A piece passes at 12 of 16 with no 0. Score every item, honestly, on the sheet, not from the code.

## Conventions (the gate enforces them)

- **On the table.** `y = 0` is the surface. Nothing below it. `+Y` up; the item's best side faces `+Z`; centred on the origin.
- **Display scale.** Whatever its true size, an item's largest dimension is 0.3 to 0.6 m (a ring, a coin, a handcart and a ship model alike). The material's grain, brushwork and wear are sized in metres and must read the same on every icon.
- **View.** Icons are seen from a little above (pitch 0.42) with the item turned 0.55 rad. Give an item its own `view: { yaw, pitch }` when another side tells more (see entries in `drink.ts`).
- **Budget.** 250 to 14,000 triangles an item; most should be 2,000 to 8,000.
- **Colour.** Use `PAL` (gear) and `ITEM_PAL` (clay, stone, glass, food, cloth, writing). If you need a colour neither has, define it at the top of your file, dulled and related to its neighbours.
- **Materials** (`materialType`): `MAT_EARTH` fired clay, stone, plaster, crusts, rinds; `MAT_GLASS` glass and still liquids; `MAT_ORGANIC` timber, wicker, cork, bone (grain along Y); `MAT_WOOD_Z` timber with grain along Z; `MAT_METAL` iron, steel, silver, pewter, lead; `MAT_BRONZE` bronze, brass, gold; `MAT_LEATHER`; `MAT_TEXTILE` woven cloth, papyrus, parchment; `MAT_HAIR` straw, wool, feathers, leaves, rope; `MAT_PAINT` painted boards; `MAT_SKIN_CLAY` soft unglazed things (wax, soft cheese, fat). Metal, clay, glass and timber shade to umber; cloth and leather to plum, so keep cloth creases light.

## The kit in one page

`itemKit.ts` (re-exports all of `gearKit.ts`):

- `turned(g, profile, spec)`: anything round about a vertical axis. `profile` is `[radius, height][]` from foot to lip; start or end at radius 0 to close it. `thickness` gives an open vessel its inside and rim. `relief(v, theta)` adds ribs, gadroons, weave, dents; `paint(v, theta, y, r)` paints it; grime in necks and polish on shoulders are automatic. `wobble` is hand-made unevenness (0 for cast metal). Lay it down with `rot: LAID_X` or `LAID_Z` and `pos`. `flip: true` for an inside drawn as its own surface.
- `ringNoise(theta, freq, y, seed)`: noise that closes round a turned piece (see "Things that bite").
- `claySkin(base, { dark, light, bands, sootTo, seed })`: paint for pottery (firing cloud, finger rings, slip bands, soot).
- `orb(g, centre, radii, { bump, paint, crease, sit })`: loaves, cheeses, fruit, stones, sacks. `sit: 0.6` flattens the underside.
- `coin`, `coinStack`: struck or cast coins.
- `leaf(g, root, dir, face, len, width, color, { tip, curl })`: leaves, petals, feathers, herbs.
- `wicker(stakes, weavers, depth, colors)`: `relief` and `paint` for woven walls (use them on a `turned` piece).
- From `gearKit`: `g.patch(nu, nv, fn, spec)` any curved sheet with per-vertex `paint`, `crease`, `bevel`, and `thickness` (cloth, hides, pages, hulls); `g.blade(...)` and `g.straightBlade(...)` blades, bars, feathers, fins; `g.ribbon(pts, up, width, thick, spec)` straps and bands; `g.cord(pts, radius, spec)` rope, handles, stems; `g.rod(a, b, r0, r1, spec)`; `g.ring(p, axis, R, r, spec)`; `g.rivet(p, n, r, spec)`; `g.box(w, h, d, bevel, spec)` a chamfered block; `g.slab(w, h, d, spec)` a plain one for tiny trims; `g.blob(p, radii, spec)`; `g.lathe(profile, segs, spec)` turned metal with no paint; `g.buckle(...)`; `g.tone(hex, amount)` this part's own tone; `g.rnd()` a seeded random.
- Helpers: `col(hex)`, `toneHex`, `mixHex`, `lerp`, `clamp`, `smoothstep`, `vnoise(x, y, seed)`.

Every `spec` takes `color`, `topColor`, `bottomColor`, `materialType`, `pos`, `rot`, `scale`, `plumMask` (keep it 0.1 to 0.3 on items), `bevelBoost`.

## Things that bite

- **Noise round a turned piece must meet itself.** `vnoise(theta * 3, y)` is not the same at `theta = 0` and `2 * PI`, which leaves a seam down the pot: a step in the wall, a jump in the paint. Use `ringNoise(theta, freq, y, seed)` for anything that varies with `theta` in `relief`, `paint` or `crease` (stripes by `sin(theta * n)` with whole `n` are fine).
- **A sheet has one face.** A `g.patch` or a `turned` shell without `thickness` is invisible from behind: a head, a lid, a board or a cloth that can be seen from both sides needs `thickness`, and an open vessel needs it to have an inside.
- **A fractional power of a negative number is NaN.** `Math.pow(1 - t, 0.7)` at `t = 1` can be a hair below zero. Write `Math.pow(Math.max(0, 1 - t), 0.7)`.
- **Inside-out surfaces render dark or vanish.** In `g.patch`, the face looks along `d/du x d/dv`. If a sheet looks wrong from the front, set `flip: true`.
- **Paint is per vertex.** A painted feature narrower than about one and a half vertex spacings smears into blotches. Make motifs bold (a dog-tooth band, not a hairline zigzag) or raise `segs`/`rows` there, within budget.
- **A painted hairline does not exist.** A crack, a seam, an incised numeral or a stitch that is thinner than the mesh's own spacing falls between vertices and is never drawn (the first dolium's crack was painted 0.012 rad wide on a 30-sided pot: invisible, with three lead clamps mending nothing). Build a line: a thin dark `g.cord` laid a hair proud of the surface, or `g.slab`s.
- **A stain needs an edge.** Soot, damp, verdigris and scorch painted as a soft gradient read as the piece's own shadow. Give the stain an uneven but crisp boundary (tongues of soot, a tide line) and a thinner haze beyond it, and put it where the cause was: `claySkin`'s `sootTo` does this for a pot that stood in embers. Check on the sheet that the stain is on the side the icon shows.
- **`g.box` is 108 triangles.** Use `g.slab` (12) for stitches, tags and trims.
- **Colour is judged on the picture, not the hex.** The studio grades its sheets with the game's own filmic curve, which lifts saturation: terracotta, samian red, gilt and brass come out hotter than their hex suggests (the first clay palette measured 5% hot orange over the drinks, 38% on one pot; a gilt greave came out 45% one strong yellow). Dull the hex until the sheet is quiet, and let `icon_pixel_audit.py` (below) measure it. A whole plate of gilt is old gold with a brighter rim, never a yellow sheet.
- **Profiles are held between their points**, so a foot cannot dip under the table, but a sharp shoulder needs two close points or `smooth: false`.
- **One item, one builder.** Do not share mutable state between builders; each is called alone.
- **Arms are posed as the gear icons pose them**, not laid on a table (see `public/worlds/cities/item-icons/roman-gear-icons.webp`): a blade or a shafted arm leans 45 degrees in the XY plane with its point up and toward `+X` and `view: { yaw: 0, pitch: 0.05 }`; a shield stands upright on its lower rim facing `+Z` with `view: { yaw: -0.5, pitch: 0.12 }`; a helmet sits level with `view: { yaw: 0.62, pitch: 0.16 }`. Their lowest point is still `y = 0` and they are still centred. A long arm is a portrait of its head, not a scale drawing: the head a quarter to a third of the length, the shaft stout.
- **Things that cannot stand need something to stand in**: a stand, a ring of rope, a board, a cloth. Never balance an item on a point or let it float.

## The loop (at least three rounds; the gate is not the review)

```bash
# 1. the headless gate for your category: fix everything it prints before looking at pictures
bun .agents/skills/tiny-glade-wearable-gear/scripts/item_icon_gate.ts --category <name> --report

# 2. the review sheets (needs Google Chrome and nothing else; no dev server)
bun .agents/skills/tiny-glade-wearable-gear/scripts/capture_item_sheets.ts --out scratch/item-review/<date>-<name>-r<round> --category <name>

# 3. static checks for your file (the skill's own tsconfig covers the item modules and takes a second)
pnpm exec tsc -p .agents/skills/tiny-glade-wearable-gear/scripts/tsconfig.json --noEmit   # answer only for your own file's errors
pnpm exec eslint src/scene/items/<file>.ts --max-warnings=0
```

A category modelled in two modules (`food`, `tools`, `cargo`) is judged a part at a time with `--only id,id,...` on both scripts (and `--allow-missing` on the gate).

Each round: open `items-<name>.png` (300 px), `items-<name>-turn.png` (the other side) and `items-<name>-slot.png` (56 px) with the image reader; the script prints the reading order. For every item write down what is wrong (P0 broken: inside out, floating, under the table, unrecognisable; P1 off-style: a property at 0, a primitive showing, flat single tone, garish colour; P2 polish). Fix, capture the next round, look again. A round in which you did not open the images does not count. Stop when every item scores 12 of 16 with no 0, or say plainly which do not.

## Baking the atlas and judging the picture (the whole catalog, once every category has passed its review)

```bash
bun scripts/bake_roman_item_icons.ts                 # every catalog item from its mesh -> roman-items-atlas.webp + manifest.json
bun scripts/bake_roman_item_icons.ts --check         # fails when the meshes have changed since the bake
uv run --with pillow --with numpy python .agents/skills/tiny-glade-wearable-gear/scripts/icon_pixel_audit.py   # the finished pixels
bun scripts/verify_roman_item_catalog.ts
```

The bake needs Google Chrome and nothing else. It refuses to replace the shipped atlas while any item has no builder (`--allow-missing --out scratch/...` for a preview). `pack_icons.py` cuts every rendered cell to what is drawn in it and scales it to the same share of the cell (0.88), so a crested helmet and a round pot are the same size on the bar. `icon_pixel_audit.py` reads the atlas after the light and the grade: hot orange, lemon, one-yellow-sheet, lime and violet by the hue bands of the city's art frame gate, murky or chalky icons, icons that do not fill their cell, and icons in one flat tone; it also lists the loudest icons for a look. A failure is fixed in the mesh or the palette and the atlas baked again; the limits are not loosened. Then put old and new side by side (`scratch/item-review/tools/compare_atlas.py`) and look at the bar, the satchel and the catalog in the running game.

## Rules of the shared tree

- Edit only your own category file(s) in `src/scene/items/`. Do not edit `itemKit.ts`, `gearKit.ts`, the rig, the stage or the scripts: if a tool is missing, write the helper in your own file and say so in your report.
- Other sessions are working in this checkout. Never run `next build`, never start or stop a dev server, never commit.
- Write temporary files under `scratch/`.
