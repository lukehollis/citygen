/** Permanent rest gardens and quay furniture reserve ground before construction. */
export const siteObstacles = [
  { x: -54, z: 46, w: 12, d: 14 },
  { x: 53, z: 46, w: 12, d: 14 },
  { x: 0, z: 51, w: 14, d: 12 },
];

export function siteBlocked(x: number, z: number, radius = 0.35): boolean {
  return siteObstacles.some(
    (o) =>
      Math.abs(x - o.x) < o.w / 2 + radius &&
      Math.abs(z - o.z) < o.d / 2 + radius
  );
}

/** Exploration reaches the surrounding settlement and landscape; construction keeps its court. */
export const walkBounds = {
  minX: -214,
  maxX: 230,
  minZ: -211,
  maxZ: 164,
};
