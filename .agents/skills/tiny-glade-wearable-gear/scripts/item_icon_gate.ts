// Headless gate for inventory items (everything in the catalog that is not worn): what a sheet review
// should never have to find.
//
//   bun .agents/skills/tiny-glade-wearable-gear/scripts/item_icon_gate.ts [--category food,drink] [--only id,id] [--report] [--allow-missing]
//
// It builds every item as the icon bake does and fails on:
//   1. a catalog item with no builder, or a builder for an id the catalog does not have;
//   2. broken geometry (NaN, empty);
//   3. an item over its triangle budget, or so light it must be a placeholder;
//   4. an item that is not built from pieces (too few tones);
//   5. an item with no wear written into it;
//   6. hot orange (clay and bronze are dulled toward umber and ochre) or lime green;
//   7. an item off the display scale, off the table, or off centre.
// It cannot judge whether an item is good: only the review sheets can (see SKILL.md).
import * as THREE from "three";
import { WARDROBE_GEAR_IDS } from "../../../../src/components/rome-hud/gearIconSheet";
import { ROMAN_ITEMS } from "../../../../src/components/rome-hud/romanItemCatalog";
import { ITEM_CATEGORIES, ITEM_CATEGORY_LOADERS, type ItemCategoryName } from "../../../../src/scene/items";
import { buildItemGeometry, type ItemSet } from "../../../../src/scene/items/itemKit";

const args = process.argv.slice(2);
const report = args.includes("--report");
const allowMissing = args.includes("--allow-missing");
const catArg = args.indexOf("--category") >= 0 ? args[args.indexOf("--category") + 1] : "all";
const cats = (catArg === "all" ? [...ITEM_CATEGORIES] : catArg.split(",")) as ItemCategoryName[];
/** judge only these ids (a category modelled in parts): the others are neither built nor missed */
const only = args.indexOf("--only") >= 0 ? new Set(args[args.indexOf("--only") + 1].split(",").filter(Boolean)) : null;

/** An icon is drawn once, so the budget is about bake time and bundle sanity, not frame rate. */
const MAX_TRIS = 14000;
const MIN_TRIS = 250;
const MIN_TONES = 7;
const MIN_WEAR_SHARE = 0.03;
const MAX_HOT_ORANGE = 0.1;
const MAX_LIME = 0.04;
/** display scale: the largest dimension of any item, whatever its true size */
const MIN_SIZE = 0.26;
const MAX_SIZE = 0.72;

const gear = new Set<string>(WARDROBE_GEAR_IDS);
const failures: string[] = [];
const fail = (m: string): void => {
  failures.push(m);
};
const c = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };
const srgb = { r: 0, g: 0, b: 0 };
const box = new THREE.Box3();
const size = new THREE.Vector3();
const centre = new THREE.Vector3();
const rows: string[] = [];
let built = 0;

for (const cat of cats) {
  const wanted = ROMAN_ITEMS.filter((it) => it.category === cat && !gear.has(it.id)).map((it) => it.id);
  let items: ItemSet;
  try {
    items = (await ITEM_CATEGORY_LOADERS[cat]()).ITEMS;
  } catch (err) {
    fail(`${cat}: the module does not load: ${(err as Error).message.split("\n")[0]}`);
    continue;
  }
  for (const id of Object.keys(items)) if (!wanted.includes(id)) fail(`${cat}/${id}: not an item of this category in the catalog (a typo, or it belongs to another module)`);
  for (const id of wanted) {
    if (only && !only.has(id)) continue;
    const entry = items[id];
    if (!entry) {
      if (!allowMissing) fail(`${cat}/${id}: no builder`);
      continue;
    }
    let geo: THREE.BufferGeometry;
    try {
      geo = buildItemGeometry(id, entry);
    } catch (err) {
      fail(`${cat}/${id}: its builder throws: ${(err as Error).message.split("\n")[0]}`);
      continue;
    }
    built++;
    const pos = geo.getAttribute("position");
    const colr = geo.getAttribute("aBaseColor");
    const wear = geo.getAttribute("aWearData");
    const pat = geo.getAttribute("aPatinaData");
    const tris = Math.round((geo.index ? geo.index.count : pos.count) / 3);
    let nan = 0;
    let worn = 0;
    let hot = 0;
    let lime = 0;
    const tones = new Map<number, number>();
    for (let i = 0; i < pos.count; i++) {
      if (!Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i))) nan++;
      c.setRGB(colr.getX(i), colr.getY(i), colr.getZ(i));
      const hex = c.getHex(THREE.SRGBColorSpace);
      const key = ((hex >> 20) & 15) * 256 + ((hex >> 12) & 15) * 16 + ((hex >> 4) & 15);
      tones.set(key, (tones.get(key) ?? 0) + 1);
      if (wear.getX(i) > 0.5 || pat.getZ(i) < -0.2 || pat.getZ(i) > 0.3) worn++;
      c.getHSL(hsl, THREE.SRGBColorSpace);
      c.getRGB(srgb, THREE.SRGBColorSpace);
      const max = Math.max(srgb.r, srgb.g, srgb.b);
      const min = Math.min(srgb.r, srgb.g, srgb.b);
      const sat = max > 0 ? (max - min) / max : 0;
      const hue = hsl.h * 360;
      if (hue > 14 && hue < 40 && sat > 0.74 && max > 0.4) hot++;
      if (hue > 65 && hue < 140 && sat > 0.55 && max > 0.45) lime++;
    }
    let toneCount = 0;
    for (const n of tones.values()) if (n >= pos.count * 0.005) toneCount++;
    geo.computeBoundingBox();
    box.copy(geo.boundingBox!);
    box.getSize(size);
    box.getCenter(centre);
    const big = Math.max(size.x, size.y, size.z);
    const where = `${cat}/${id}`;
    if (nan) fail(`${where}: ${nan} NaN vertices (a taper or a square root gone negative: clamp it)`);
    if (tris > MAX_TRIS) fail(`${where}: ${tris} triangles, over the ${MAX_TRIS} budget`);
    if (tris < MIN_TRIS) fail(`${where}: ${tris} triangles: too little there to be an item built from pieces`);
    if (toneCount < MIN_TONES) fail(`${where}: only ${toneCount} tones (needs ${MIN_TONES}: give each part its own tone and paint the big surfaces)`);
    if (worn / pos.count < MIN_WEAR_SHARE) fail(`${where}: wear on ${((worn / pos.count) * 100).toFixed(1)}% of it (rubbed edges and recesses must reach ${MIN_WEAR_SHARE * 100}%)`);
    if (hot / pos.count > MAX_HOT_ORANGE) fail(`${where}: ${((hot / pos.count) * 100).toFixed(1)}% hot orange (dull clay toward umber, bronze toward ochre)`);
    if (lime / pos.count > MAX_LIME) fail(`${where}: ${((lime / pos.count) * 100).toFixed(1)}% lime green (greens are sage and olive)`);
    if (big < MIN_SIZE || big > MAX_SIZE) fail(`${where}: largest dimension ${big.toFixed(3)} m, off the display scale (${MIN_SIZE} to ${MAX_SIZE} m whatever its true size)`);
    if (box.min.y < -0.006 || box.min.y > 0.03) fail(`${where}: its lowest point is at y = ${box.min.y.toFixed(3)} (it must stand on the table, y = 0)`);
    if (Math.hypot(centre.x, centre.z) > big * 0.3) fail(`${where}: centred ${Math.hypot(centre.x, centre.z).toFixed(3)} m off the origin`);
    rows.push(`${where.padEnd(34)} ${String(tris).padStart(6)} ${String(toneCount).padStart(5)} ${((worn / pos.count) * 100).toFixed(0).padStart(5)}% ${big.toFixed(2).padStart(6)}`);
    geo.dispose();
  }
}
if (report) console.log("item                                 tris tones  wear   size\n" + rows.join("\n"));
if (failures.length) {
  console.error(`\nITEM GATE FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`item gate passed: ${built} items in ${cats.length} ${cats.length === 1 ? "category" : "categories"}`);
