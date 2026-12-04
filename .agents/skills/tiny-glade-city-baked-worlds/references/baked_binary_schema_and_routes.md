# Schema v2 Binary Layout, Benchmarks & Next.js Route Reference

Reference specification grounded in `src/worlds/cities/engine/bakedCity.ts`, `scripts/bake_city_worlds.ts`, `src/app/api/rome/world/route.ts`, and `src/app/api/rome/world/asset/[...path]/route.ts`.

---

## 1. Binary File Layouts

### `era.bin` (Uncompressed inside `era.bin.gz`)
- Bytes `0..3`: `uint32` LE magic `0x54474342` (`'TGCB'`).
- Bytes `4..7`: `uint32` LE `schemaVersion = 2`.
- Bytes `8..N`: Aligned typed-array slices (`BinaryPacker.pad(arr.BYTES_PER_ELEMENT)`):
  - `ground` (`positions`, `base`, `c1`, `c2`, `sBase`, `s1`, `s2`, `l1`, `l2`, `indices`)
  - `far` & `water` (`QuantizedMeshSlice`)
  - `lifeTable` (`Float32Array`, stride 4: `[begun, from, to, ground]`)
  - `trees[]` & `props[]` (`Float32Array`, stride 7: `[x, y, z, s, r, from, to]`)
  - `smoke` (`Float32Array`, stride 5), `ivyWalls` (`Float32Array`, stride 10)
  - `nav` (`nodes`, `edges`, `edgeLife`), `lots` (`f`, `district`, `street`, `works`)
  - `walkSurface` (`WalkSurfaceSlice`: `boxGeom/Life/Flags`, `discGeom/Life/Flags`, `ringGeom/Life/Flags`, `polyMeta/Pts/Life/Flags` — zero-copy views for deterministic NPC/player grounding; see `tiny-glade-city-navmesh-and-grounding`)
  - `chunks[].far` (`QuantizedMeshSlice` distant hulls for immediate full-city horizon render)
  - `groundReliefFloats` (stride 12) & `groundReliefRgb` (stride 3)

### `chunks/<i_j>.bin` (Uncompressed inside `chunks/<i_j>.bin.gz`)
- Bytes `0..3`: `uint32` LE magic `0x5447434b` (`'TGCK'`).
- Bytes `4..7`: `uint32` LE `jsonLen` (UTF-8 byte length of `ChunkDetailHeader`).
- Bytes `8..(8 + jsonLen + pad4)`: JSON `{ mesh: QuantizedMeshSlice | null, nearSolids: PackedSolidsSlice | null, detailSolids: PackedSolidsSlice | null }`.
- Bytes `bodyOffset..end`: Nested `BinaryPacker(CHUNK_BIN_MAGIC)` buffer containing the quantized base mesh and palette-indexed solid arrays (`shift(slice, bodyOffset)` on unpack).

---

## 2. Empirical Size Benchmarks (Urbs Aeterna `/rome`, Schema v2)

Measured from `public/worlds/cities/baked/rome/manifest.json` (`maxBuildings = 26000`, `gzip level 6`):

| Era | Culture | Lots | Solids (`detail` / `near`) | `era.meta.json.gz` | `era.bin.gz` | Lazy Chunk Detail Total | Bake Time |
|---|---|---:|---|---:|---:|---:|---:|
| `a-era-villages` (`-1000..-625`) | `prehistoric` | 2,937 | 281k (`268k` / `0`) | 0.63 MB | 13.97 MB | 6.73 MB (511 chunks) | 4.2 s |
| `a-era-early-republic` (`-509..-264`) | `roman` | 14,024 | 1.56M (`1.41M` / `92k`) | 1.99 MB | 24.50 MB | 27.19 MB (439 chunks) | 14.2 s |
| `a-era-early-empire` (`-27..192`) | `roman` | 18,070 | 5.27M (`3.98M` / `1.20M`) | 2.15 MB | 31.80 MB | 70.29 MB (501 chunks) | 25.5 s |
| `a-era-late-antiquity` (`312..476`) | `roman` | 21,929 | 6.45M (`4.73M` / `1.38M`) | 2.54 MB | 63.04 MB | 105.68 MB (575 chunks) | 35.6 s |
| `m3-era-gothic-byzantine` (`476..754`) | `medieval` | 18,385 | 5.89M (`4.17M` / `1.08M`) | 2.40 MB | 91.92 MB | 125.82 MB (565 chunks) | 31.9 s |
| `m3-era-commune` (`1084..1309`) | `medieval` | 10,158 | 801k (`642k` / `11k`) | 1.30 MB | 32.70 MB | 29.38 MB (489 chunks) | 14.7 s |

Key takeaway: Initial page load downloads only `era.meta.json.gz` + `era.bin.gz`; the `7–126 MB` of per-chunk detail streams lazily (~50–400 KB per nearby chunk) only as the camera zooms in.

---

## 3. Next.js App Router Route Checklist (New City `<slug>`)

### Route 1: `src/app/api/<slug>/world/route.ts`
- Call `await connection()`.
- Check `existsSync(MANIFEST_PATH)` → if missing, return HTTP `503` with `Cache-Control: no-store` and message instructing `pnpm bake:<slug>`.
- Parse `manifest.json` and assert `manifest.schemaVersion === BAKED_SCHEMA_VERSION && manifest.eras?.length > 0` → else HTTP `503`.
- Return JSON `BakedWorldStatePayload` (`manifest`, `assetBaseUrl: '/api/<slug>/world/asset'`, `worldClock`) with `Cache-Control: no-store`.

### Route 2: `src/app/api/<slug>/world/asset/[...path]/route.ts`
- Call `await connection()`.
- Enforce `segments.length >= 1 && segments.length <= 4` and `/^[A-Za-z0-9._-]+$/` (reject `.` / `..`).
- Resolve `gzTarget = path.resolve(BAKED_ROOT, relPath + '.gz')` and `rawTarget = path.resolve(BAKED_ROOT, relPath)`; verify both start with `BAKED_ROOT + path.sep` (HTTP `403` otherwise).
- If `existsSync(gzTarget)`: return raw gzip bytes with `Content-Type: application/octet-stream`, `X-Baked-Encoding: gzip`, `Content-Length`, `Cache-Control: public, max-age=31536000, immutable`.
- Else if `existsSync(rawTarget)`: return raw bytes with `X-Baked-Encoding: identity`.
- Else return HTTP `404` (`Cache-Control: no-store`).

---

## 4. Troubleshooting Matrix

| Failure | Root Cause | Fix |
|---|---|---|
| `Invalid baked era binary header (magic=0x...)` | Double-gzip or uncompressed response treated as gzip | Ensure asset route sends `Content-Type: application/octet-stream` + `X-Baked-Encoding: gzip` (never `Content-Encoding: gzip`), and bump cache-bust suffix (`-gz2`) |
| Streamed close-up buildings vanish or flicker on year scrub | `hydrateLifeTable(city.lifeTable)` skipped on baked era mount | Call `hydrateLifeTable(city.lifeTable)` inside `buildEraRuntime` before meshing any streamed solids |
| Raised island shows water ripples or refuses props after baking | `waterMask.raisedLands` omitted or checked after `rivers` | Check `raisedLands.some(poly => pointInPolygon(q, poly))` **first** in `unpackBakedEra`'s `wetAt(p)` |
| HTTP 503 on `/api/<slug>/world` | City eras not baked or `schemaVersion` stale | Run `pnpm bake:<slug>` followed by `pnpm bake:<slug>:verify` |
| Client freezes 20+ seconds on era switch | `bakedOnly: true` omitted, causing `generateCity()` fallback | Pass `initialCity`, `bakedOnly: true`, and `loadBakedEra` to `buildMusedCityScene`; use `setYearAsync()` on era transitions |
| Stale baked era shown after engine edit | Browser cached immutable asset or manifest wasn't updated | Re-run `bun scripts/bake_city_worlds.ts --city <slug> --era <era-id>` so `sha256` updates `?v=<hash>-gz2` automatically |
