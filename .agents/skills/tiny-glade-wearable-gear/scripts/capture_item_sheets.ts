// Captures review sheets of inventory items (food, vessels, tools, coins, cargo and the rest of the
// catalog that is not worn), one set a category. These sheets are what an item is judged on.
//
//   bun .agents/skills/tiny-glade-wearable-gear/scripts/capture_item_sheets.ts --out scratch/item-review/<date>-r<round> --category food[,drink] [--only id1,id2] [--cell 300] [--url http://localhost:3040]
//
// For each category it writes:
//   items-<category>.png        every item at 300 px on the studio ground, from the icon's own view
//   items-<category>-turn.png   the same items turned to show their other side
//   items-<category>-slot.png   every item at 56 px on the panel's dark ground: what the bar shows
// `--cell 560 --only a,b,c` draws a few items large (three a row) for a close look at one that is in doubt.
// It needs Google Chrome and nothing else: the studio is bundled privately (see studio_harness.ts).
import { mkdirSync, writeFileSync } from "node:fs";
import { flag, ITEM_CATEGORY_NAMES, openStudio } from "./studio_harness";

const args = process.argv.slice(2);
const outDir = flag(args, "--out");
const cats = flag(args, "--category", "all") === "all" ? [...ITEM_CATEGORY_NAMES] : flag(args, "--category").split(",").filter(Boolean);
const only = flag(args, "--only").split(",").filter(Boolean);
const url = flag(args, "--url") || undefined;
const cell = Math.max(120, Math.min(900, Number(flag(args, "--cell", "300")) || 300));
const perRow = cell > 420 ? 3 : 6;
if (!outDir) {
  console.error("usage: capture_item_sheets.ts --out <dir> --category <name[,name]|all> [--only id,id] [--url http://localhost:3040]");
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

let failed = false;
const studio = await openStudio({ categories: cats, url });
try {
  for (const cat of cats) {
    const all = await studio.evaluate<string[]>(`window.__wardrobe.catalog.filter(c=>!c.gear&&c.category===${JSON.stringify(cat)}).map(c=>c.id)`);
    const ids = only.length ? all.filter((id) => only.includes(id)) : all;
    const missing = await studio.evaluate<string[]>(`window.__wardrobe.missingItems(${JSON.stringify(cat)})`);
    const J = JSON.stringify(ids);
    const sheets: [string, string][] = [
      [`items-${cat}`, `window.__wardrobe.sheet(${J}.map(id=>({kind:'prop',id})), ${perRow}, ${cell}, ${cell})`],
      [`items-${cat}-turn`, `window.__wardrobe.sheet(${J}.map(id=>({kind:'prop',id,yaw:2.7,pitch:0.3})), ${perRow}, ${cell}, ${cell})`],
      [`items-${cat}-slot`, `window.__wardrobe.sheet(${J}.map(id=>({kind:'prop',id,shadow:false})), 12, 56, 56)`],
    ];
    for (const [name, statement] of sheets) {
      writeFileSync(`${outDir}/${name}.png`, await studio.png(statement));
      console.log(`  ${outDir}/${name}.png`);
    }
    console.log(`  ${cat}: ${ids.length} items in reading order: ${ids.join(", ")}`);
    if (missing.length) {
      failed = true;
      console.log(`  ${cat}: ${missing.length} WITHOUT A BUILDER (drawn as grey slabs): ${missing.join(", ")}`);
    }
  }
} finally {
  if (studio.errors.length) {
    failed = true;
    console.log("--- console errors ---\n" + [...new Set(studio.errors)].slice(0, 20).join("\n"));
  }
  await studio.close();
}
process.exit(failed ? 1 : 0);
