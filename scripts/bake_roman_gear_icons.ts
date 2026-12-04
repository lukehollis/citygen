// Bakes the gear icon sheet from the wardrobe studio: every wearable piece drawn from the mesh the figure
// wears, so an icon can never show something other than what is put on.
//
//   bun scripts/bake_roman_gear_icons.ts [--check] [--out <dir>] [--url http://localhost:3040]
//
// Needs Google Chrome and nothing else: the studio is bundled privately (see studio_harness.ts), so a dev
// server that is hung or rebuilding cannot break a bake. `--url` draws from a running server's
// /items/wardrobe instead (localhost, never 127.0.0.1). `--check` bakes nothing: it fails when the sheet
// on disk was baked from different geometry than the code now builds.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, flag, openStudio } from "../.agents/skills/tiny-glade-wearable-gear/scripts/studio_harness";
import { GEAR_ICON_SHEET } from "../src/components/rome-hud/gearIconSheet";
import { checkAtlasVersion, stampAtlasVersion } from "./icon_atlas_version";

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const OUT_DIR = flag(args, "--out") || join(REPO_ROOT, "public/worlds/cities/item-icons");
const SHEET = join(OUT_DIR, "roman-gear-icons.webp");
const MANIFEST = join(OUT_DIR, "roman-gear-icons.json");
const SHIPPED = OUT_DIR === join(REPO_ROOT, "public/worlds/cities/item-icons");
const COLS = GEAR_ICON_SHEET.cols;
const CELL = GEAR_ICON_SHEET.cellSize;
const SUPERSAMPLE = 2;
/** every icon's larger side, as a share of its cell (the packer cuts each cell to what is drawn and centres it) */
const FILL = 0.88;
const PACK = join(REPO_ROOT, ".agents/skills/tiny-glade-wearable-gear/scripts/pack_icons.py");

let exitCode = 0;
const studio = await openStudio({ transparent: true, url: flag(args, "--url") || undefined });
try {
  const signature = await studio.evaluate<string>("window.__wardrobe.signature()");
  const ids = await studio.evaluate<string[]>("Array.from(window.__wardrobe.gearIds)");
  if (Math.ceil(ids.length / COLS) !== GEAR_ICON_SHEET.rows) throw new Error(`the wardrobe has ${ids.length} pieces; GEAR_ICON_SHEET expects ${GEAR_ICON_SHEET.rows} rows of ${COLS}`);

  if (checkOnly) {
    if (!existsSync(MANIFEST) || !existsSync(SHEET)) throw new Error("gear icon sheet is missing: run bun scripts/bake_roman_gear_icons.ts");
    const man = JSON.parse(readFileSync(MANIFEST, "utf8")) as { signature: string; ids: string[] };
    if (man.signature !== signature || man.ids.join() !== ids.join()) {
      throw new Error(`gear icon sheet is stale (baked ${man.signature}, meshes now ${signature}): run bun scripts/bake_roman_gear_icons.ts`);
    }
    if (SHIPPED) checkAtlasVersion("GEAR_SHEET_HASH", SHEET);
    console.log(`gear icon sheet is current (${signature}, ${ids.length} pieces)`);
  } else {
    const cell = CELL * SUPERSAMPLE;
    mkdirSync(OUT_DIR, { recursive: true });
    const tmpDir = join(REPO_ROOT, "scratch/.wardrobe-studio", `gear-${process.pid}`);
    mkdirSync(tmpDir, { recursive: true });
    const strip = join(tmpDir, "strip.png");
    writeFileSync(strip, await studio.png(`window.__wardrobe.sheet(window.__wardrobe.gearIds.map(id=>({kind:'item',id})), ${COLS}, ${cell}, ${cell})`));
    const conv = spawnSync(
      "uv",
      ["run", "--with", "pillow", "--with", "numpy", "python", PACK, "--out", SHEET, "--cols", String(COLS), "--cell", String(CELL), "--super", String(SUPERSAMPLE), "--fill", String(FILL), "--count", String(ids.length), strip],
      { encoding: "utf8" }
    );
    rmSync(tmpDir, { recursive: true, force: true });
    if (conv.status !== 0) throw new Error(`could not write the sheet: ${conv.stderr}`);
    const packed = JSON.parse(conv.stdout.trim().split("\n").pop()!) as { size: number[]; empty: number[]; enlarged: number[] };
    if (packed.empty.length) throw new Error(`nothing was drawn for: ${packed.empty.map((i) => ids[i]).join(", ")}`);
    writeFileSync(MANIFEST, JSON.stringify({ cols: COLS, cellSize: CELL, signature, ids }, null, 2) + "\n");
    if (SHIPPED) console.log(`url version ?v=${stampAtlasVersion("GEAR_SHEET_HASH", SHEET)} written to iconAtlasVersions.ts`);
    console.log(`baked ${ids.length} gear icons (${signature}) -> ${SHEET} ${packed.size.join("x")}`);
  }
  if (studio.errors.length) throw new Error("console errors while drawing:\n" + [...new Set(studio.errors)].slice(0, 12).join("\n"));
} catch (err) {
  console.error((err as Error).message);
  exitCode = 1;
} finally {
  await studio.close();
}
process.exit(exitCode);
