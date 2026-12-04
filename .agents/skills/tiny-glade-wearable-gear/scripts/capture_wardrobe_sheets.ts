// Captures the wardrobe review sheets from the wardrobe studio: every wearable piece alone, worn close up
// from four sides, whole figures in their carry, fighting and walking poses, and the gear caches. These
// sheets are what a wardrobe change is judged on (see SKILL.md).
//
//   bun .agents/skills/tiny-glade-wearable-gear/scripts/capture_wardrobe_sheets.ts --out scratch/wardrobe-review/<date>-r<round> [--only 03,04] [--url http://localhost:3040]
//
// Needs Google Chrome and nothing else: the studio is bundled privately (see studio_harness.ts), so a dev
// server that is hung or rebuilding cannot break a review. `--url` draws from a running server's
// /items/wardrobe instead (localhost, never 127.0.0.1).
import { mkdirSync, writeFileSync } from "node:fs";
import { flag, openStudio } from "./studio_harness";

const args = process.argv.slice(2);
const outDir = flag(args, "--out");
if (!outDir) {
  console.error("usage: capture_wardrobe_sheets.ts --out <dir> [--only 03,04] [--url http://localhost:3040]");
  process.exit(2);
}
const only = flag(args, "--only").split(",").filter(Boolean);

const W = "window.__wardrobe";
const WEAPONS = ["gladius_pompeii", "gladius_hispaniensis", "spatha", "pugio", "hasta", "pilum", "trident", "sica", "dolabra", "arcus", "rudis"];
const OFF = ["scutum_imperial", "scutum_praetorian", "parma_gladiator", "retiarius_net"];
const HEAD = ["galea_montefortino", "galea_imperialis", "galea_centurionis", "cassis_murmillo", "cassis_thraex"];
const CHEST = ["subarmalis", "lorica_hamata", "lorica_segmentata", "lorica_squamata", "lorica_musculata"];
const LEGS = ["balteus_gladiator", "cingulum_militare", "ocreae_cuisses", "pteryges_imperator"];
const FEET = ["caligae", "fasciae_perones", "ocreae_ferreae", "ocreae_aureae"];
const J = JSON.stringify;
const FOUR = [
  { yaw: 0.0, pitch: 0.08 },
  { yaw: 0.7, pitch: 0.12 },
  { yaw: Math.PI / 2, pitch: 0.1 },
  { yaw: Math.PI, pitch: 0.15 },
];
const worn = (ids: string[], slot: string, focus: [number, number], views: object[], cols: number, w: number, h: number): string =>
  `const cells=[]; for(const id of ${J(ids)}) for(const v of ${J(views)}) cells.push({kind:'doll',loadout:{${slot}:id},focus:${J(focus)},...v}); ${W}.sheet(cells, ${cols}, ${w}, ${h});`;

/** The stations of a wardrobe review. Add one here when a new kind of piece is added. */
const SHEETS: { name: string; expr: string }[] = [
  { name: "00-icons", expr: `const cells=${W}.gearIds.map(id=>({kind:'item',id})); ${W}.sheet(cells, 11, 150, 150);` },
  { name: "00b-icons-at-slot-size", expr: `const cells=${W}.gearIds.map(id=>({kind:'item',id})); ${W}.sheet(cells, 11, 56, 56);` },
  { name: "01-weapons", expr: `const cells=${J(WEAPONS)}.map(id=>({kind:'item',id})); ${W}.sheet(cells, 4, 440, 440);` },
  { name: "02-offhand", expr: `const cells=[]; for(const id of ${J(OFF)}) for(const v of [{yaw:-0.45},{yaw:2.55}]) cells.push({kind:'item',id,...v}); ${W}.sheet(cells, 4, 440, 560);` },
  { name: "03-helmets-worn", expr: worn(HEAD, "head", [1.08, 1.66], [{ yaw: 0.0, pitch: 0.05 }, { yaw: 0.75, pitch: 0.1 }, { yaw: Math.PI / 2, pitch: 0.1 }, { yaw: 2.6, pitch: 0.25 }], 4, 400, 400) },
  { name: "04-chest-worn", expr: worn(CHEST, "chest", [0.66, 1.3], FOUR, 4, 440, 400) },
  { name: "05-legs-worn", expr: worn(LEGS, "legs", [0.3, 0.86], FOUR, 4, 440, 400) },
  { name: "06-feet-worn", expr: worn(FEET, "feet", [0.0, 0.46], FOUR, 4, 440, 360) },
  {
    name: "10-kits-carry",
    expr: `const cells=[]; for(const p of ${W}.presets) for(const v of [{yaw:0.5,pitch:0.1},{yaw:-0.75,pitch:0.1},{yaw:Math.PI,pitch:0.12}]) cells.push({kind:'doll',loadout:p.loadout,anim:'idle',...v}); ${W}.sheet(cells, 6, 300, 480);`,
  },
  {
    name: "11-kits-fighting",
    expr: `const cells=[]; for(const p of ${W}.presets) for(const v of [{yaw:0.5,pitch:0.1},{yaw:-0.9,pitch:0.1}]) cells.push({kind:'doll',loadout:p.loadout,anim:'combat_idle',...v}); ${W}.sheet(cells, 6, 300, 480);`,
  },
  {
    name: "12-kits-walking",
    expr: `const cells=[]; for(const p of ${W}.presets) for(const t of [0.3,0.62]) cells.push({kind:'doll',loadout:p.loadout,anim:'walk',time:t,yaw:0.9,pitch:0.1}); ${W}.sheet(cells, 6, 300, 480);`,
  },
  {
    name: "20-caches",
    expr: `const cells=[]; for(const c of ['chest','rack','crate','altar']) for(const v of [{yaw:0.6},{yaw:-2.4}]) cells.push({kind:'cache',cache:c,...v}); cells.push({kind:'cache',cache:'chest',open:true,yaw:0.6}); ${W}.sheet(cells, 4, 440, 440);`,
  },
];

mkdirSync(outDir, { recursive: true });
let failed = false;
const studio = await openStudio({ url: flag(args, "--url") || undefined });
try {
  for (const s of SHEETS) {
    if (only.length && !only.some((o) => s.name.startsWith(o))) continue;
    try {
      writeFileSync(`${outDir}/${s.name}.png`, await studio.png(s.expr));
      console.log(`  ${outDir}/${s.name}.png`);
    } catch (err) {
      failed = true;
      console.log(`  ${s.name} FAILED: ${(err as Error).message.slice(0, 900)}`);
    }
  }
} catch (err) {
  console.error((err as Error).message);
  failed = true;
} finally {
  if (studio.errors.length) {
    failed = true;
    console.log("--- console errors ---\n" + [...new Set(studio.errors)].slice(0, 20).join("\n"));
  }
  await studio.close();
}
process.exit(failed ? 1 : 0);
