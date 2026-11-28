import { Box3, Ray, Vector3 } from "three";
import { measured } from "./art";
import { definition } from "./catalog";
import type { GameState, Scenario } from "./types";

/** Focus the nearest workshop's measured volume, including open bays and loading supplies. */
export function aimedWorkshop(
  g: GameState,
  s: Scenario,
  origin: Vector3,
  direction: Vector3,
  reach = 10
): number | null {
  let closest = reach;
  let result: number | null = null;
  const up = new Vector3(0, 1, 0);
  const hit = new Vector3();
  for (const n of g.nodes) {
    const b = definition(s, n);
    const angle = (-n.rotation * Math.PI) / 2;
    const ray = new Ray(
      origin.clone().sub(new Vector3(n.x, 0, n.z)).applyAxisAngle(up, angle),
      direction.clone().applyAxisAngle(up, angle)
    );
    const top = Math.max(1.5, measured[b.asset]?.max[1] || 3);
    const volume = new Box3(
      new Vector3(-b.size[0] / 2, 0, -b.size[1] / 2),
      new Vector3(b.size[0] / 2, top, b.size[1] / 2)
    );
    if (!ray.intersectBox(volume, hit)) continue;
    const distance = ray.origin.distanceTo(hit);
    if (distance <= closest) {
      closest = distance;
      result = n.id;
    }
  }
  return result;
}
