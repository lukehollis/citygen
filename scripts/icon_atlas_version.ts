// Keeps src/components/rome-hud/iconAtlasVersions.ts in step with the icon sheets on disk: each sheet's URL
// carries ?v=<first 12 hex of its sha256>, so browsers and Cloudflare (four-hour cache on public files) fetch a
// new bake at once instead of showing the old icons for hours after a deploy.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const VERSIONS = join(dirname(fileURLToPath(import.meta.url)), "../src/components/rome-hud/iconAtlasVersions.ts");
export type AtlasKey = "ITEM_ATLAS_HASH" | "GEAR_SHEET_HASH";

export const fileHash = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 12);

function line(key: AtlasKey) {
  return new RegExp(`export const ${key} = "([0-9a-f]*)";`);
}

/** after a bake into public/: write the sheet's hash into iconAtlasVersions.ts */
export function stampAtlasVersion(key: AtlasKey, sheet: string): string {
  const hash = fileHash(sheet);
  const src = readFileSync(VERSIONS, "utf8");
  if (!line(key).test(src)) throw new Error(`${VERSIONS} has no ${key} line`);
  writeFileSync(VERSIONS, src.replace(line(key), `export const ${key} = "${hash}";`));
  return hash;
}

/** for --check: throw when iconAtlasVersions.ts names another file than the one on disk */
export function checkAtlasVersion(key: AtlasKey, sheet: string): void {
  const hash = fileHash(sheet);
  const m = readFileSync(VERSIONS, "utf8").match(line(key));
  if (!m || m[1] !== hash) {
    throw new Error(`iconAtlasVersions.ts ${key} is ${m ? m[1] : "missing"} but the sheet on disk is ${hash}: re-run the bake so the URL changes with the image`);
  }
}
