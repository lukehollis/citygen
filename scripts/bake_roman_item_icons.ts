// Bakes the catalog's icon atlas from the meshes: every inventory item drawn from its builder in
// `src/scene/items/` (and every wearable piece from the armoury), in catalog order, so the bar, the
// satchel and the catalog show one world made by one hand.
//
//   bun scripts/bake_roman_item_icons.ts [--check] [--allow-missing] [--out <dir>]
//
// Needs Google Chrome and nothing else (the studio is bundled privately; no dev server). `--check` bakes
// nothing: it fails when the atlas on disk was baked from different geometry than the code now builds.
// It refuses to bake while any catalog item has no builder (`--allow-missing` draws those as grey slabs,
// for a preview only; give it `--out` so the shipped atlas is not replaced by one with holes).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ITEM_CATEGORY_NAMES, REPO_ROOT, flag, openStudio } from "../.agents/skills/tiny-glade-wearable-gear/scripts/studio_harness";
import { ROMAN_ITEM_ATLAS, ROMAN_ITEMS } from "../src/components/rome-hud/romanItemCatalog";
import { checkAtlasVersion, stampAtlasVersion } from "./icon_atlas_version";

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const allowMissing = args.includes("--allow-missing");
const OUT_DIR = flag(args, "--out") || join(REPO_ROOT, "public/worlds/cities/item-icons");
const ATLAS = join(OUT_DIR, "roman-items-atlas.webp");
const MANIFEST = join(OUT_DIR, "manifest.json");
const SHIPPED = OUT_DIR === join(REPO_ROOT, "public/worlds/cities/item-icons");
const COLS = ROMAN_ITEM_ATLAS.cols;
const CELL = ROMAN_ITEM_ATLAS.cellSize;
const SUPERSAMPLE = 2;
/** rows drawn per canvas: a whole atlas at twice its size is more than one canvas should be asked for */
const ROWS_PER_STRIP = 2;
/** every icon's larger side, as a share of its cell (the packer cuts each cell to what is drawn and centres it) */
const FILL = 0.88;
const PACK = join(REPO_ROOT, ".agents/skills/tiny-glade-wearable-gear/scripts/pack_icons.py");

interface Manifest {
  version: number;
  atlas: string;
  cols: number;
  rows: number;
  cellSize: number;
  width: number;
  height: number;
  count: number;
  source?: string;
  signature?: string;
  items: Record<string, { col: number; row: number; index: number; category?: string; gear?: boolean }>;
}

let exitCode = 0;
const studio = await openStudio({ categories: ITEM_CATEGORY_NAMES, transparent: true });
try {
  const catalog = await studio.evaluate<{ id: string; gear: boolean }[]>("window.__wardrobe.catalog.map(c=>({id:c.id,gear:c.gear}))");
  if (catalog.length !== ROMAN_ITEMS.length || catalog.some((c, i) => c.id !== ROMAN_ITEMS[i].id)) throw new Error("the studio's catalog is not the catalog on disk");
  const missing = await studio.evaluate<string[]>("window.__wardrobe.missingItems()");
  const signature = await studio.evaluate<string>("window.__wardrobe.itemSignature()");
  const rows = Math.ceil(catalog.length / COLS);
  if (rows !== ROMAN_ITEM_ATLAS.rows) throw new Error(`the catalog needs ${rows} rows of ${COLS}; ROMAN_ITEM_ATLAS says ${ROMAN_ITEM_ATLAS.rows}`);

  if (checkOnly) {
    if (missing.length) throw new Error(`${missing.length} catalog items have no builder: ${missing.join(", ")}`);
    if (!existsSync(MANIFEST) || !existsSync(ATLAS)) throw new Error("the item atlas is missing: run bun scripts/bake_roman_item_icons.ts");
    const man = JSON.parse(readFileSync(MANIFEST, "utf8")) as Manifest;
    if (man.signature !== signature) throw new Error(`the item atlas is stale (baked ${man.signature ?? "from the old renders"}, meshes now ${signature}): run bun scripts/bake_roman_item_icons.ts`);
    if (SHIPPED) checkAtlasVersion("ITEM_ATLAS_HASH", ATLAS);
    console.log(`item atlas is current (${signature}, ${catalog.length} icons)`);
  } else {
    if (missing.length && !allowMissing) throw new Error(`refusing to bake: ${missing.length} catalog items have no builder (${missing.join(", ")})`);
    if (missing.length && OUT_DIR === join(REPO_ROOT, "public/worlds/cities/item-icons")) throw new Error("a preview with missing items needs --out <dir>: it must not replace the shipped atlas");
    mkdirSync(OUT_DIR, { recursive: true });
    const tmp = join(REPO_ROOT, "scratch/.wardrobe-studio", `atlas-${process.pid}`);
    mkdirSync(tmp, { recursive: true });
    const cell = CELL * SUPERSAMPLE;
    const strips: string[] = [];
    for (let r0 = 0; r0 < rows; r0 += ROWS_PER_STRIP) {
      const part = catalog.slice(r0 * COLS, (r0 + ROWS_PER_STRIP) * COLS);
      const cells = part.map((c) => (c.gear ? { kind: "item", id: c.id } : { kind: "prop", id: c.id, shadow: false }));
      const file = join(tmp, `strip-${String(r0).padStart(2, "0")}.png`);
      writeFileSync(file, await studio.png(`window.__wardrobe.sheet(${JSON.stringify(cells)}, ${COLS}, ${cell}, ${cell})`));
      strips.push(file);
    }
    const conv = spawnSync(
      "uv",
      ["run", "--with", "pillow", "--with", "numpy", "python", PACK, "--out", ATLAS, "--cols", String(COLS), "--cell", String(CELL), "--super", String(SUPERSAMPLE), "--fill", String(FILL), "--count", String(catalog.length), ...strips],
      { encoding: "utf8" }
    );
    rmSync(tmp, { recursive: true, force: true });
    if (conv.status !== 0) throw new Error(`could not write the atlas: ${conv.stderr}`);
    const packed = JSON.parse(conv.stdout.trim().split("\n").pop()!) as { size: number[]; empty: number[]; enlarged: number[] };
    if (packed.empty.length) throw new Error(`nothing was drawn for: ${packed.empty.map((i) => catalog[i].id).join(", ")}`);
    if (packed.enlarged.length) console.log(`note: drawn small and enlarged to fit: ${packed.enlarged.map((i) => catalog[i].id).join(", ")}`);
    const manifest: Manifest = {
      version: 2,
      atlas: "/worlds/cities/item-icons/roman-items-atlas.webp",
      cols: COLS,
      rows,
      cellSize: CELL,
      width: COLS * CELL,
      height: rows * CELL,
      count: catalog.length,
      source: "meshes (scripts/bake_roman_item_icons.ts)",
      signature,
      // category and gear ride along for icon_pixel_audit.py, which groups its report by them
      items: Object.fromEntries(catalog.map((c, index) => [c.id, { col: index % COLS, row: Math.floor(index / COLS), index, category: ROMAN_ITEMS[index].category, gear: c.gear }])),
    };
    writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
    if (SHIPPED) console.log(`url version ?v=${stampAtlasVersion("ITEM_ATLAS_HASH", ATLAS)} written to iconAtlasVersions.ts`);
    console.log(`baked ${catalog.length} item icons (${signature}${missing.length ? `, ${missing.length} missing` : ""}) -> ${ATLAS} ${packed.size.join("x")}`);
  }
  if (studio.errors.length) throw new Error("console errors while drawing:\n" + [...new Set(studio.errors)].slice(0, 12).join("\n"));
} catch (err) {
  console.error((err as Error).message);
  exitCode = 1;
} finally {
  await studio.close();
}
process.exit(exitCode);
