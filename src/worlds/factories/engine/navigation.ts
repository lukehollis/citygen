import { siteObstacles } from "./site";
import type { FactoryNode, GameState, Scenario } from "./types";

type Point = [number, number];

export interface CargoPath {
  points: Point[];
  length: number;
  clear: boolean;
}

const cache = new WeakMap<
  GameState,
  { topology: string; paths: Map<string, CargoPath> }
>();

const key = (x: number, z: number): string => `${x},${z}`;

/** Route vehicles between loading aprons, around real footprints and permanent gardens. */
export function cargoPath(
  g: GameState,
  s: Scenario,
  a: FactoryNode,
  b: FactoryNode
): CargoPath {
  const topology = g.nodes
    .map((n) => `${n.id}:${n.x}:${n.z}:${n.rotation}`)
    .join("|");
  let entry = cache.get(g);
  if (!entry || entry.topology !== topology) {
    entry = { topology, paths: new Map() };
    cache.set(g, entry);
  }
  const id = `${a.id}:${b.id}`;
  const known = entry.paths.get(id);
  if (known) return known;

  const footprint = (n: FactoryNode): [number, number] => {
    const d = s.buildings.find((d) => d.id === n.type)!;
    return n.rotation % 2 ? [d.size[1], d.size[0]] : d.size;
  };

  const port = (n: FactoryNode): Point => {
    const d = s.buildings.find((d) => d.id === n.type)!;
    const r = (n.rotation * Math.PI) / 2;
    const offset = d.size[1] / 2 + 2;
    return [
      Math.round((n.x + Math.sin(r) * offset) / 2),
      Math.round((n.z + Math.cos(r) * offset) / 2),
    ];
  };

  const start = port(a);
  const end = port(b);
  const startKey = key(...start);
  const endKey = key(...end);

  const blocked = (x: number, z: number): boolean =>
    x < -33 ||
    x > 33 ||
    z < -12 ||
    z > 32 ||
    g.nodes.some((n) => {
      const [w, d] = footprint(n);
      return (
        Math.abs(x * 2 - n.x) < w / 2 + 0.85 &&
        Math.abs(z * 2 - n.z) < d / 2 + 0.85
      );
    }) ||
    siteObstacles.some(
      (o) =>
        Math.abs(x * 2 - o.x) < o.w / 2 + 0.85 &&
        Math.abs(z * 2 - o.z) < o.d / 2 + 0.85
    );

  const scores = new Map([[startKey, 0]]);
  const parents = new Map<string, string>();
  const coordinates = new Map<string, Point>([[startKey, start]]);
  const open = [
    {
      p: start,
      k: startKey,
      f: Math.abs(start[0] - end[0]) + Math.abs(start[1] - end[1]),
    },
  ];

  let found = false;
  for (let count = 0; open.length && count < 3300; count++) {
    open.sort((lhs, rhs) => lhs.f - rhs.f);
    const current = open.shift()!;
    if (current.k === endKey) {
      found = true;
      break;
    }
    for (const [dx, dz] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      const x = current.p[0] + dx;
      const z = current.p[1] + dz;
      const k = key(x, z);
      if (blocked(x, z)) continue;
      const cost = scores.get(current.k)! + 1;
      if (cost >= (scores.get(k) ?? Infinity)) continue;
      scores.set(k, cost);
      parents.set(k, current.k);
      coordinates.set(k, [x, z]);
      open.push({
        p: [x, z],
        k,
        f: cost + Math.abs(x - end[0]) + Math.abs(z - end[1]),
      });
    }
  }

  const points: Point[] = [];
  if (found) {
    let at = endKey;
    while (at !== startKey) {
      const p = coordinates.get(at)!;
      points.unshift([p[0] * 2, p[1] * 2]);
      at = parents.get(at)!;
    }
    points.unshift([start[0] * 2, start[1] * 2]);
  }

  const path: CargoPath = {
    points,
    length: Math.max(2, (points.length - 1) * 2),
    clear: found,
  };
  entry.paths.set(id, path);
  return path;
}

export function cargoPosition(path: CargoPath, fraction: number): Point {
  if (path.points.length < 2) return path.points[0] || [0, 0];
  const f = Math.max(0, Math.min(1, fraction)) * (path.points.length - 1);
  const i = Math.min(path.points.length - 2, Math.floor(f));
  const t = f - i;
  const a = path.points[i];
  const b = path.points[i + 1];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
