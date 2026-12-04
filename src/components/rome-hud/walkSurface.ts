// The surface the street-level player actually stands on: the upward-facing triangles of the city's
// rendered near geometry (paving slabs, podium steps, bridge decks), not just the bare terrain under
// them. Each chunk's triangles are indexed once into a 2 m grid, so a lookup touches a handful of them.
import * as THREE from "three";
import type { MusedCitySceneController } from "@/worlds/cities/engine";

const CELL = 2;
const cellKey = (x: number, z: number) =>
  (Math.floor(x / CELL) << 16) ^ (Math.floor(z / CELL) & 0xffff);

interface SurfaceIndex {
  /** nine floats a triangle, in world space */
  positions: Float32Array;
  lifeIds: Float32Array;
  cells: Map<number, number[]>;
  /** triangles too large to grid (a whole plaza): always tested */
  big: number[];
}

function visibleInTree(object: THREE.Object3D): boolean {
  for (let cur: THREE.Object3D | null = object; cur; cur = cur.parent) {
    if (!cur.visible) return false;
  }
  return true;
}

function buildIndex(mesh: THREE.Mesh): SurfaceIndex {
  mesh.updateWorldMatrix(true, false);
  const geometry = mesh.geometry;
  const position = geometry.getAttribute("position");
  const index = geometry.index;
  const lifeId = geometry.getAttribute("lifeId");
  const positions: number[] = [];
  const lifeIds: number[] = [];
  const cells = new Map<number, number[]>();
  const big: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const read = (vertex: number, out: THREE.Vector3) =>
    out
      .set(position.getX(vertex), position.getY(vertex), position.getZ(vertex))
      .applyMatrix4(mesh.matrixWorld);
  const triangles = Math.floor((index?.count ?? position.count) / 3);
  for (let tri = 0; tri < triangles; tri++) {
    const ia = index ? index.getX(tri * 3) : tri * 3;
    const ib = index ? index.getX(tri * 3 + 1) : tri * 3 + 1;
    const ic = index ? index.getX(tri * 3 + 2) : tri * 3 + 2;
    read(ia, a);
    read(ib, b);
    read(ic, c);
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    // walkable: facing up, no steeper than about 40 degrees
    if (ny / Math.max(1e-12, Math.hypot(nx, ny, nz)) < 0.76) continue;
    const id = lifeIds.length;
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    lifeIds.push(lifeId ? lifeId.getX(ia) : -1);
    const x0 = Math.floor(Math.min(a.x, b.x, c.x) / CELL);
    const x1 = Math.floor(Math.max(a.x, b.x, c.x) / CELL);
    const z0 = Math.floor(Math.min(a.z, b.z, c.z) / CELL);
    const z1 = Math.floor(Math.max(a.z, b.z, c.z) / CELL);
    // a huge triangle (a whole plaza) would fill thousands of cells
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 4096) {
      big.push(id);
      continue;
    }
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const key = (gx << 16) ^ (gz & 0xffff);
        const list = cells.get(key);
        if (list) list.push(id);
        else cells.set(key, [id]);
      }
    }
  }
  return {
    positions: Float32Array.from(positions),
    lifeIds: Float32Array.from(lifeIds),
    cells,
    big,
  };
}

export class WalkSurface {
  private chunks = new Map<string, THREE.Mesh>();
  private stamp = "";
  private indexes = new WeakMap<THREE.BufferGeometry, SurfaceIndex>();

  /** Forget everything (the city was rebuilt or disposed). */
  reset() {
    this.chunks.clear();
    this.stamp = "";
    this.indexes = new WeakMap();
  }

  private meshesAt(ctrl: MusedCitySceneController, x: number, z: number): THREE.Mesh[] {
    const era = ctrl.city.era.id;
    if (era !== this.stamp || this.chunks.size === 0) {
      this.chunks.clear();
      this.stamp = era;
      ctrl.group.traverse((obj) => {
        const source = obj.userData.sourceChunk as { key?: string } | undefined;
        if (source?.key && !obj.userData.far && (obj as THREE.Mesh).isMesh) {
          this.chunks.set(source.key, obj as THREE.Mesh);
        }
      });
    }
    const size = ctrl.city.chunkSize;
    const ci = Math.floor(x / size);
    const cj = Math.floor(z / size);
    // Large landmarks (e.g. the Forum Romanum straddling all four central chunks around (0,0))
    // live in the single chunk containing their center, so check adjacent chunks within straddle margin.
    const margin = 120;
    const lx = x - ci * size;
    const lz = z - cj * size;
    const iMin = lx < margin ? ci - 1 : ci;
    const iMax = lx > size - margin ? ci + 1 : ci;
    const jMin = lz < margin ? cj - 1 : cj;
    const jMax = lz > size - margin ? cj + 1 : cj;
    const out: THREE.Mesh[] = [];
    for (let gi = iMin; gi <= iMax; gi++) {
      for (let gj = jMin; gj <= jMax; gj++) {
        const near = this.chunks.get(`${gi},${gj}`);
        if (!near) continue;
        for (const candidate of [
          near,
          near.userData.structure as THREE.Mesh | undefined,
          near.userData.detailMesh as THREE.Mesh | undefined,
          near.userData.groundDetail as THREE.Mesh | undefined,
        ]) {
          if (candidate?.isMesh && candidate.geometry && visibleInTree(candidate)) out.push(candidate);
        }
      }
    }
    return out;
  }

  /** Call `visit` with the height of every walkable surface standing at (x, z) in the year shown. */
  private scan(
    ctrl: MusedCitySceneController,
    x: number,
    z: number,
    visit: (y: number) => void
  ) {
    const year = ctrl.year;
    const life = ctrl.city.lifeTable;
    const key = cellKey(x, z);
    for (const mesh of this.meshesAt(ctrl, x, z)) {
      let entry = this.indexes.get(mesh.geometry);
      if (!entry) {
        entry = buildIndex(mesh);
        this.indexes.set(mesh.geometry, entry);
      }
      const list = entry.cells.get(key);
      if (!list && entry.big.length === 0) continue;
      const p = entry.positions;
      for (const tri of list ? (entry.big.length ? list.concat(entry.big) : list) : entry.big) {
        const o = tri * 9;
        const ax = p[o];
        const az = p[o + 2];
        const bx = p[o + 3];
        const bz = p[o + 5];
        const cx = p[o + 6];
        const cz = p[o + 8];
        const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(den) < 1e-10) continue;
        const wa = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den;
        const wb = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
        const wc = 1 - wa - wb;
        if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
        let y = wa * p[o + 1] + wb * p[o + 4] + wc * p[o + 7];
        const li = entry.lifeIds[tri] * 4;
        if (li >= 0) {
          if (li + 3 >= life.length) continue;
          // not yet begun, or gone: the shader has collapsed it
          if (year < life[li] || year >= life[li + 2]) continue;
          const ground = life[li + 3];
          const rise =
            life[li + 1] > life[li]
              ? Math.max(0, Math.min(1, (year - life[li]) / Math.max(0.001, life[li + 1] - life[li])))
              : 1;
          y = ground + (y - ground) * rise;
        }
        visit(y);
      }
    }
  }

  /** The highest surface at (x, z) no higher than `ceiling`, or null. */
  highestBelow(ctrl: MusedCitySceneController, x: number, z: number, ceiling: number): number | null {
    let best: number | null = null;
    this.scan(ctrl, x, z, (y) => {
      if (y <= ceiling && (best === null || y > best)) best = y;
    });
    return best;
  }

  /** The lowest surface at (x, z) at or above `floor`, or null: where to set someone down. */
  lowestAbove(ctrl: MusedCitySceneController, x: number, z: number, floor: number): number | null {
    let best: number | null = null;
    this.scan(ctrl, x, z, (y) => {
      if (y >= floor && (best === null || y < best)) best = y;
    });
    return best;
  }

  /** True when something walkable hangs between `low` and `high`: a platform edge or a low lintel. */
  anyBetween(ctrl: MusedCitySceneController, x: number, z: number, low: number, high: number): boolean {
    let hit = false;
    this.scan(ctrl, x, z, (y) => {
      if (y > low && y <= high) hit = true;
    });
    return hit;
  }
}
