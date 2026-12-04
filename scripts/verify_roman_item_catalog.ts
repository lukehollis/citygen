// Verification gate for the 240-item Roman Inventory Catalog & the icon atlas baked from the items' meshes.
import fs from "node:fs";
import path from "node:path";
import {
  ROMAN_ARMORS,
  ROMAN_OFFHANDS,
  ROMAN_WEAPONS,
} from "../src/components/rome-hud/combatCatalog";
import {
  formatRomanItemPrice,
  getItemAtlasCell,
  resolveItemIconId,
  ROMAN_ITEM_ATLAS,
  ROMAN_ITEM_BY_ID,
  ROMAN_ITEM_CATEGORIES,
  ROMAN_ITEMS,
  romanItemsForYear,
} from "../src/components/rome-hud/romanItemCatalog";
import { GOODS } from "../src/worlds/cities/engine/society";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

const root = process.cwd();
const manifestPath = path.join(root, "public/worlds/cities/item-icons/manifest.json");
const atlasPath = path.join(root, "public/worlds/cities/item-icons/roman-items-atlas.webp");

assert(fs.existsSync(manifestPath), `Missing manifest: ${manifestPath}`);
assert(fs.existsSync(atlasPath), `Missing WebP atlas: ${atlasPath}`);
const atlasStat = fs.statSync(atlasPath);
assert(atlasStat.size > 100_000, `Atlas WebP unexpectedly small: ${atlasStat.size} bytes`);

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8")) as {
  cols: number;
  rows: number;
  cellSize: number;
  count: number;
  items: Record<string, { col: number; row: number; index: number }>;
};

// 1. Exact count & 1:1 coordinate parity between TypeScript catalog and packed WebP manifest
assert(ROMAN_ITEMS.length === 240, `Expected 240 ROMAN_ITEMS, got ${ROMAN_ITEMS.length}`);
assert(manifest.count === 240, `Expected 240 manifest items, got ${manifest.count}`);
assert(manifest.cols === ROMAN_ITEM_ATLAS.cols, "Atlas cols mismatch");
assert(manifest.rows === ROMAN_ITEM_ATLAS.rows, "Atlas rows mismatch");
assert(manifest.cellSize === ROMAN_ITEM_ATLAS.cellSize, "Atlas cellSize mismatch");

const seenIds = new Set<string>();
for (const it of ROMAN_ITEMS) {
  assert(!seenIds.has(it.id), `Duplicate catalog id: ${it.id}`);
  seenIds.add(it.id);
  const m = manifest.items[it.id];
  assert(m !== undefined, `Catalog id missing from atlas manifest: ${it.id}`);
  const c = getItemAtlasCell(it.id);
  assert(c !== null, `Missing atlas cell for ${it.id}`);
  assert(
    c!.col === m.col && c!.row === m.row && c!.index === m.index,
    `Atlas coordinate drift on ${it.id}: TS=${JSON.stringify(c)} vs manifest=${JSON.stringify(m)}`
  );
  assert(it.eraFrom <= it.eraTo, `Invalid era span on ${it.id}: ${it.eraFrom}..${it.eraTo}`);
  assert(it.valueAs > 0, `Non-positive valueAs on ${it.id}`);
  assert(it.weightKg > 0, `Non-positive weightKg on ${it.id}`);
}

// 2. 100% parity with all 33 combatCatalog.ts gear items
for (const w of ROMAN_WEAPONS) {
  assert(w.id in ROMAN_ITEM_BY_ID, `Weapon missing from Roman item catalog: ${w.id}`);
  assert(ROMAN_ITEM_BY_ID[w.id].combatKind === "weapon", `combatKind mismatch on ${w.id}`);
}
for (const o of ROMAN_OFFHANDS) {
  assert(o.id in ROMAN_ITEM_BY_ID, `OffHand missing from Roman item catalog: ${o.id}`);
  assert(ROMAN_ITEM_BY_ID[o.id].combatKind === "offhand", `combatKind mismatch on ${o.id}`);
}
for (const a of ROMAN_ARMORS) {
  assert(a.id in ROMAN_ITEM_BY_ID, `Armor missing from Roman item catalog: ${a.id}`);
  assert(ROMAN_ITEM_BY_ID[a.id].combatKind === "armor", `combatKind mismatch on ${a.id}`);
}

// 3. Era non-anachronism checks
const ironIds = new Set(romanItemsForYear(-750).map((i) => i.id));
assert(ironIds.has("bronze_spear_archaic"), "Iron Age must include bronze_spear_archaic");
assert(ironIds.has("salt_cake"), "Iron Age must include salt_cake");
assert(ironIds.has("spelt_cake"), "Iron Age must include spelt_cake");
assert(!ironIds.has("bronze_strigil"), "Iron Age must NOT include classical bath strigil");
assert(!ironIds.has("annona_token"), "Iron Age must NOT include annona_token");
assert(!ironIds.has("gold_aureus"), "Iron Age must NOT include gold_aureus");
assert(!ironIds.has("medieval_barbuta"), "Iron Age must NOT include medieval_barbuta");
assert(formatRomanItemPrice(6, -750).includes("salt"), "Iron Age pricing must use pastoral barter");

const empireIds = new Set(romanItemsForYear(120).map((i) => i.id));
assert(empireIds.has("gladius_pompeii"), "High Empire must include gladius_pompeii");
assert(empireIds.has("bronze_strigil"), "High Empire must include bronze_strigil");
assert(empireIds.has("annona_token"), "High Empire must include annona_token");
assert(!empireIds.has("medieval_denari"), "High Empire must NOT include medieval_denari");
assert(!empireIds.has("medieval_barbuta"), "High Empire must NOT include medieval_barbuta");
assert(formatRomanItemPrice(20, 120).includes("HS"), "High Empire pricing must use sestertii (HS)");

const medievalIds = new Set(romanItemsForYear(1350).map((i) => i.id));
assert(medievalIds.has("medieval_denari"), "Medieval Rome must include medieval_denari");
assert(medievalIds.has("medieval_barbuta"), "Medieval Rome must include medieval_barbuta");
assert(medievalIds.has("illuminated_psalter"), "Medieval Rome must include illuminated_psalter");
assert(!medievalIds.has("bronze_strigil"), "Medieval Rome must NOT include classical bath strigil");
assert(!medievalIds.has("annona_token"), "Medieval Rome must NOT include annona_token");
assert(
  formatRomanItemPrice(24, 1350).includes("soldi") || formatRomanItemPrice(24, 1350).includes("denari"),
  "Medieval pricing must use denari/soldi/lire"
);

// 4. Smart resolver coverage across all GOODS & living-world trade kits
for (const goodId of Object.keys(GOODS)) {
  const resolved = resolveItemIconId({ goodId, year: 120 });
  assert(resolved in ROMAN_ITEM_BY_ID, `GOODS '${goodId}' resolved to unknown item '${resolved}'`);
}
assert(resolveItemIconId({ id: "bread", year: -750 }) === "spelt_cake", "Iron Age bread must resolve to spelt_cake");
assert(resolveItemIconId({ id: "purse", year: -750 }) === "salt_cake", "Iron Age purse must resolve to salt_cake");
assert(resolveItemIconId({ id: "tablet", year: -750 }) === "tally_stick", "Iron Age tablet must resolve to tally_stick");
assert(resolveItemIconId({ id: "favour-caesar", year: -48 }) === "wax_seal", "Quest favour must resolve to wax_seal");
assert(resolveItemIconId({ id: "tool-faber", year: 120 }) === "smithing_hammer", "Faber tool must resolve to smithing_hammer");
assert(resolveItemIconId({ id: "bath-kit", year: 120 }) === "bronze_strigil", "Bath kit must resolve to bronze_strigil");

const perCat = ROMAN_ITEM_CATEGORIES.map(
  (c) => `${c.id}=${ROMAN_ITEMS.filter((i) => i.category === c.id).length}`
).join(", ");
console.log(
  `PASS verify_roman_item_catalog: ${ROMAN_ITEMS.length} items, ${(atlasStat.size / 1024).toFixed(1)} KB WebP atlas, 12 categories (${perCat})`
);
