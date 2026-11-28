import { Box3, Ray, Vector3 } from "three";
import { supplyDiscoveriesData } from "../data";
import { groundOffset, measured } from "./art";
import { t } from "./i18n";
import { landscapeBuildings, settingId, terrainHeight } from "./landscape";
import type { GameState, Scenario, Source } from "./types";

export interface Discovery {
  id: string;
  world: string;
  asset: string;
  x: number;
  z: number;
  rotation: number;
  title: string;
  hint: string;
  fact: string;
  interpretation: string;
  tip: string;
  source: Source;
}

export const discoveryRecords: Discovery[] = supplyDiscoveriesData.map((d) => ({
  ...d,
  title: t(d.title),
  hint: t(d.hint),
  fact: t(d.fact),
  interpretation: t(d.interpretation),
  tip: t(d.tip),
}));

export const discoveriesFor = (s: Scenario): Discovery[] =>
  discoveryRecords.filter((d) => d.world === settingId(s));

function placeDiscovery(d: Discovery, s: Scenario) {
  const a = measured[d.asset];
  if (!a) throw new Error(`Missing discovery mesh: ${d.asset}`);
  const w = 2 * Math.max(Math.abs(a.min[0]), Math.abs(a.max[0]));
  const depth = 2 * Math.max(Math.abs(a.min[2]), Math.abs(a.max[2]));
  return {
    ...d,
    y: terrainHeight(d.x, d.z, s, landscapeBuildings(s)) + groundOffset(d.asset),
    scale: 1,
    w: Math.abs(Math.cos(d.rotation)) * w + Math.abs(Math.sin(d.rotation)) * depth,
    d: Math.abs(Math.sin(d.rotation)) * w + Math.abs(Math.cos(d.rotation)) * depth,
  };
}

const placementCache = new WeakMap<
  Scenario,
  Map<string, ReturnType<typeof placeDiscovery>>
>();

export function discoveryPlacement(d: Discovery, s: Scenario) {
  let cache = placementCache.get(s);
  if (!cache) {
    cache = new Map();
    placementCache.set(s, cache);
  }
  let p = cache.get(d.id);
  if (!p) {
    p = placeDiscovery(d, s);
    cache.set(d.id, p);
  }
  return p;
}

/** Reach and view direction are checked before a note can be added. */
export function aimedDiscovery(
  s: Scenario,
  origin: Vector3,
  direction: Vector3
): string | null {
  let nearest = 7;
  let result: string | null = null;
  const up = new Vector3(0, 1, 0);
  const hit = new Vector3();
  for (const d of discoveriesFor(s)) {
    const p = discoveryPlacement(d, s);
    const a = measured[d.asset];
    const ray = new Ray(
      origin
        .clone()
        .sub(new Vector3(p.x, p.y, p.z))
        .applyAxisAngle(up, -p.rotation),
      direction.clone().applyAxisAngle(up, -p.rotation)
    );
    const box = new Box3(
      new Vector3(a.min[0] - 0.3, 0, a.min[2] - 0.3),
      new Vector3(a.max[0] + 0.3, Math.max(2.15, a.max[1]), a.max[2] + 0.3)
    );
    if (!ray.intersectBox(box, hit)) continue;
    const distance = ray.origin.distanceTo(hit);
    if (distance < nearest) {
      nearest = distance;
      result = d.id;
    }
  }
  return result;
}

export function recordDiscovery(
  g: GameState,
  s: Scenario,
  id: string
): string | null {
  const d = discoveriesFor(s).find((disc) => disc.id === id);
  if (!d) return t("That discovery belongs to another historical world.");
  if (Math.hypot(g.player.x - d.x, g.player.z - d.z) > 9) {
    return t("Walk closer to inspect this working corner.");
  }
  if (!g.finds) g.finds = [];
  if (!g.finds.includes(id)) g.finds.push(id);
  return null;
}
