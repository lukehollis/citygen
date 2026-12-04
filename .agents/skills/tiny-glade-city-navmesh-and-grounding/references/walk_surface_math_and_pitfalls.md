# WalkSurface Math, Binary Layout & Audit Pitfalls Reference

Exact geometric conventions, binary strides, and subtle pitfalls grounded in `src/worlds/cities/engine/walkSurface.ts`, `solids.ts`, `streets.ts`, `bakedCity.ts`, and `crowd.ts`.

---

## 1. Coordinate & Rotation Conventions

`solids.ts` `corners(cx, cz, w, d, rot)` transforms box-local `(u, v)` to world `(x, z)` via:

```ts
// Local -> World
x = cx + u * cos(rot) - v * sin(rot)
z = cz + u * sin(rot) + v * cos(rot)

// World -> Local (inverse rotation used in WalkSurfaceIndex.collectHitsFromList)
const dx = x - cx, dz = z - cz
u =  dx * cos(rot) + dz * sin(rot)
v = -dx * sin(rot) + dz * cos(rot)
```

Getting the sign of `sin(rot)` backwards silently misses every rotated building, temple podium, stair flight, and colonnade slab!

---

## 2. Terrain vs. Road Quad Interpolation

The engine uses **two different** height interpolation formulas on the same terrain grid — `WalkSurfaceIndex` must match both:

1. **Bare terrain (`GroundMesh` triangles in `land.ts`):** Uses alternating-diagonal triangulation per cell `(i, j)`:
   - `(i + j) % 2 === 0`: diagonal `(0,0)–(1,1)`
   - `(i + j) % 2 === 1`: diagonal `(1,0)–(0,1)`
   - Match this in `WalkSurfaceIndex.terrainY(x, z)`.
2. **Road `flatQuads` (`groundRelief` in `generate.ts`):** Samples each quad corner with **bilinear** `Ground.height(x, z)`, adds lift (`0.34 m` for outer roads `r > 1350 m`, `0.18 m` for inner roads), and rises from `min(ta, tb, tc, td) + lift`.
   - Match this in `WalkSurfaceIndex.bilinearTerrainY(x, z)` + `buildRoadQuadGrid()` (`24 m` `roadQuadCells` spatial hash).

Using triangulated `terrainY` for road corners causes `0.25–0.45 m` elevation errors on sloped Roman hillside streets.

---

## 3. Binary Strides & Decoding Pitfalls (Critical for Audits)

When inspecting baked meshes or writing spatial/elevation audits, **never guess buffer strides**:

| Buffer | Stride | Exact Layout | Classic Bug to Avoid |
|---|---:|---|---|
| `city.lifeTable` (`Float32Array`) | `4` | `[begun, from, to, ground]` | Treating index `0` as `from` and `1` as `to` makes `year < to` fail on every completed building (`from === begun`) and yields `auditTris = 0`! |
| `mesh.surf` (`Uint8Array`) | `4` | `[k * 10 + style, a, b, flags]` per vertex | Reading `surf[v]` instead of `surf[v * 4]` reads garbage bytes; extract surface kind via `Math.floor(surf[v * 4] / 10)` (`SURF.roof = 2`, `SURF.foliage = 8`, `SURF.cloth = 9`). |
| `city.lots.f` (`Float32Array`) | `8` | `[cx, cz, rot, w, d, from, to, ...]` | Remember `w`/`d` are full dimensions (`hw = f[o+3] * 0.5`, `hd = f[o+4] * 0.5`). |
| `walkSurface.boxGeom` (`Float32Array`) | `8` | `[cx, cz, hw, hd, cos, sin, y0, y1]` | Half-extents (`hw, hd`), precomputed `(cos, sin)`. |
| `walkSurface.discGeom` (`Float32Array`) | `5` | `[cx, cz, r, y0, y1]` | Vertical cylinders, columns, plinth drums, domes. |
| `walkSurface.ringGeom` (`Float32Array`) | `11` | `[cx, cz, rx, rz, th, cos, sin, a0, a1, y0, y1]` | Curved amphitheater / exedra / peristyle arc walls. |
| `walkSurface.polyMeta` (`Float32Array`) | `8` | `[ptStart, ptCount, y0, y1, minX, maxX, minZ, maxZ]` | Points stored flat in `polyPts` (`Float32Array`, stride 2 `[x, z]`). |
| Chunk mesh fields (`GeneratedCity`) | — | `ch.mesh`, `ch.far`, plus lazy `chunks/<i_j>.bin.gz` (`detail.mesh`, `detail.nearSolids`) | There is **no** `ch.structure` property on `GeneratedCity['chunks'][number]`. Always unpack `chunks/<i_j>.bin.gz` via `unpackChunkDetail()`, call `hydrateLifeTable(city.lifeTable)`, and mesh `payload.nearSolids` with `MeshBuilder` + `meshSolid(mb, s, 0)`. |

---

## 4. Recast-Style Headroom & Surface Flags

```ts
WALK_FLAG_WALKABLE_TOP = 1  // Top face y1 is a candidate floor (never roof/foliage/cloth/water)
WALK_FLAG_GROUND_SLAB  = 2  // Plaza, forum apron, colonnade floor, podium terrace, quay
WALK_FLAG_BRIDGE_DECK  = 4  // Bridge deck over water (wins over wet riverbed)
WALK_FLAG_SOLID        = 8  // Blocks headroom span [candY + 0.28, candY + 1.72]
```

Headroom rejection rules in `WalkSurfaceIndex.sample()`:
1. Any `WALK_FLAG_SOLID` primitive overlapping `(candY + 0.28, candY + 1.72)` rejects `candY`.
2. Bare terrain (`!isSlab && !isBridge`) is rejected if any `WALK_FLAG_GROUND_SLAB` or `WALK_FLAG_BRIDGE_DECK` sits above it within `(candY + 0.14, candY + 6.5]` — preventing NPCs from sliding beneath floating plaza overhangs on terraced hills.
3. Lower sub-bedding slabs (`isSlab && !isBridge`) are rejected if another `WALK_FLAG_GROUND_SLAB` sits within `(candY + 0.14, candY + 2.6]`.
4. Stateless deterministic selection (`refY === undefined`): bridge decks take priority over riverbed; otherwise highest clear walkable top wins.
5. Reference-tracked selection (`refY !== undefined`, e.g., walking player): closest clear walkable floor no higher than `refY + 2.2 m` (or any bridge deck over water).

---

## 5. Schema v2 Binary Packing (`bakedCity.ts`)

`WalkSurfaceSlice` is stored as an optional field on `BakedEraMeta` (keeping `BAKED_SCHEMA_VERSION = 2` backward-compatible):
- Packs 13 aligned typed-array slices (`boxGeom`, `boxLife`, `boxFlags`, `discGeom`, `discLife`, `discFlags`, `ringGeom`, `ringLife`, `ringFlags`, `polyMeta`, `polyPts`, `polyLife`, `polyFlags`) directly into `era.bin`.
- Typical size in `a-era-early-empire` (`22,406` boxes, `3,775` discs, `3,280` rings): `~1.0 MB` uncompressed, `~150 KB` gzipped inside `era.bin.gz`.
- Zero-copy views on `unpackBakedEra` (no per-primitive JS object hydration at load time).

---

## 6. Runtime Performance Budget

Empirical benchmarks on `a-era-late-antiquity` (`38,155` nav nodes, `51,418` road quads, `30,137` walkSurface boxes):
- **Before `roadQuadCells` spatial grid & lazy `wetAt`**: `1,457 ms` for `38,155` queries (`0.038 ms`/query → `~38 ms`/frame for `1,000` visible NPCs — unacceptable at 60 FPS).
- **After `24 m` `roadQuadCells` + inline `pointInPolySlice` + lazy `wetAt` in `heightAt()`**:
  - `buildIdxMs`: `~297 ms` (once per era load)
  - `heightAt()` × `38,155`: `272 ms` (`0.0071 ms`/query → `~3.5 ms` for `500` visible NPCs)
  - `sample()` × `38,155`: `559 ms` (`0.0146 ms`/query)
- **Strict performance ceiling enforced by `audit_baked_npc_grounding.ts`**: `heightAt()` mean latency MUST stay `<= 0.025 ms/call` (`< 950 ms` across all 38k nav nodes).
