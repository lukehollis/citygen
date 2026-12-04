---
name: tiny-glade-city-baked-worlds
description: Implement the Schema v2 canonical offline-baked city world pipeline, compact quantized binary serialization, lazy chunk detail streaming, double-gzip-proof Next.js asset routes, fail-loud HTTP 503 checks, bakedOnly browser mode, shared UTC world-clock synchronization, and zero-downtime GCP production deployment to mused.com (`struct26` Next.js standalone + atomic 12-era bake swap). Use when baking historical cities offline, adding city world API routes, debugging binary loading/gzip decoding, or deploying citygen updates to https://mused.com/city/cXNFjbGOE44r/rome/.
---

# Tiny Glade Canonical Offline-Baked Worlds

Browsers must **never** run procedural city generation (`generateCity()`) at runtime. Bake every historical era once offline into checksummed Schema v2 binary bundles so every visitor sees one canonical, deterministic, time-evolving city with fast HTTP startup and bounded WebGL VRAM.

## 1. Core Architectural Rules

1. **Zero client-side procedural generation**: Instantiate `buildMusedCityScene(plan, { initialCity, bakedOnly: true, loadBakedEra, ... })`. If a requested era is missing, `buildEraRuntime` and `setYearAsync` must **throw loudly** — never fall back silently to `generateCity()`.
2. **Never pre-mesh `detailSolids` across the whole city**: Pre-meshing millions of close-up shutters, trim moldings, stakes, and brackets bloats a single era beyond **1.6 GB** and exhausts WebGL VRAM. Pack `nearSolids` and `detailSolids` as **palette-indexed compact binary `Solid[]` streams** per `320 m` chunk (`chunks/<i_j>.bin.gz`) and mesh only the active camera focus radius on demand in `scene.ts`.
3. **Exact-index `LifeTable` hydration & dynamic `uLifeTex` sync (CRITICAL P0 GUARD)**:
   - In `solids.ts`, `LifeTable.id()` MUST canonicalize all 4 floats (`begun`, `from`, `ruin`, `to`) via `Math.fround()` BEFORE constructing the deduplication key, AND `hydrateLifeTable(city.lifeTable)` MUST load baked rows via **exact non-deduplicating index hydration (`hydrateExact`)** — NEVER re-insert rows through `id()`. Otherwise Float64→Float32 collisions shrink the hydrated table, shift all subsequent `lifeId` indices down, and silently cull hundreds of thousands of standing building vertices to `y = -100,000` (e.g., vanishing entire neighborhoods like Subura at `320 CE`).
   - In `scene.ts`, after any lazy chunk/structure mesh step (`streamStructure()`, `detailChunkGeometry()`, `reliefChunkGeometry()`), check `currentLifeTableSize() !== lastLifeTexSize` and re-upload `uLifeTex` via `syncLifeTexture()` so newly created live `lifeId`s never sample empty `0,0,0,0` texels.
   - **Bounded chunk-fetch retry backoff:** In `scene.ts`, track `bakedDetailFails` (`< 3`) + `bakedDetailRetryAfter` exponential backoff on failed `fetchBakedChunkDetail` calls — never reset `bakedDetailLoading = false` unconditionally, which triggers 60-Hz infinite 404 retry storms if a chunk is transiently unavailable!
4. **Keep ruined-house debris at `lod: 'near'`**: Detailed broken-gable walls and shattered masonry in `houses.ts` MUST stay at `lod: 'near'` with a single compact ruined hull box at `lod: 'far'` — emitting detailed ruins in far chunks bloats `era.bin.gz` by >2.5× (365k+ wasted vertices per far chunk in post-collapse eras).
5. **Serialize `waterMask` explicitly**: Store `{ rivers, basins, raisedLands }` (`SerializedWaterMask`) in `era.meta.json` so `unpackBakedEra` reconstructs exact `wetAt(p)` (respecting raised river islands before checking sea/rivers/basins) without re-running terrain carving.
6. **Fail loudly on unbaked worlds**: `/api/<city>/world` returns **HTTP 503** (`Cache-Control: no-store`) with an actionable CLI hint (`Run pnpm bake:<city> offline`) whenever `manifest.json` is missing, has an unexpected `schemaVersion`, or has `0` eras. Never serve mock or empty worlds.

## 2. Schema v2 Binary Architecture (`bakedCity.ts`)

Each baked city lives under `public/worlds/cities/baked/<city>/`:

```
public/worlds/cities/baked/<city>/
├── manifest.json                      # schemaVersion=2, planHash, defaultYear, eras[] + SHA-256
└── <era-id>/
    ├── era.meta.json.gz               # BakedEraMeta (JSON offsets, atlas, sites, stories, waterMask)
    ├── era.bin.gz                     # Magic 'TGCB' (0x54474342) + aligned typed buffers
    └── chunks/
        └── <i_j>.bin.gz               # Magic 'TGCK' (0x5447434b) + JSON header + base mesh + Solid[]
```

### Compression & Quantization Strategy
- **Quantized `MeshData` (`addQuantizedMesh`)**:
  - `positions`: `Uint16Array` quantized over chunk `[posMin, posScale]` (50% smaller than `Float32`, sub-centimeter precision on `320 m` chunks).
  - `base`: `Uint16Array` quantized over `[baseMin, baseScale]`.
  - `lifeId`: `Uint16Array` (when `maxLife <= 65535`) or `Uint32Array`.
  - `wdir`: `Uint8Array` quantized over `[0, 2π)`.
  - `indices`: `Int32Array` delta-encoded (`cur - prev`) so gzip achieves high compression ratios.
- **Zero-copy `WalkSurfaceSlice` (`walkSurface.ts`)**:
  - Pack all architectural walkable slabs, steps, bridge decks, and ground-level obstacles (`boxGeom/Life/Flags`, `discGeom/Life/Flags`, `ringGeom/Life/Flags`, `polyMeta/Pts/Life/Flags`) directly into `era.bin` (~150 KB gzipped) so `bakedOnly: true` clients reconstruct the identical camera-independent `WalkSurfaceIndex` (see `tiny-glade-city-navmesh-and-grounding`).
- **Palette-indexed `Solid[]` (`packSolidsInto`)**:
  - Deduplicate `colors[]`, `surfaces[]`, and `lives[]` into small per-chunk tables.
  - Store `kinds` (`Uint8`), `flags` (`Uint8`: bit0=`detail`, bit1=`lodNear`, bit2=`lodFar`, bit3=`hasG`, bit4=`hasExtraColor`), `metaU16` (`Uint16` × 5 per solid), and tight variable `Float32` geometry payloads.
- **Offline gzip**: Compress every `.json` and `.bin` with `gzipSync(..., { level: 6 })` and compute SHA-256 on the **uncompressed** `era.bin` bytes for deterministic integrity checks.

## 3. Offline Baker CLI Workflow (`scripts/bake_city_worlds.ts`)

```bash
# Bake all eras up to a target year (registers all Art DB shards automatically)
bun scripts/bake_city_worlds.ts --city <slug> --until 1419

# Rebake a single edited era while preserving untouched manifest entries
bun scripts/bake_city_worlds.ts --city <slug> --era <era-id>

# Mandatory integrity + round-trip unpack gate (verifies SHA-256, unpackBakedEra, unpackChunkDetail)
bun scripts/bake_city_worlds.ts --city <slug> --verify
```

**Always run `--verify` after every bake.** It fails loudly on missing `.gz` files, SHA-256 mismatches, corrupt magic headers, or broken chunk detail buffers.

## 4. Next.js Serving Pitfalls & Double-Gzip Prevention

### The Double-Gzip Trap
Setting HTTP `Content-Encoding: gzip` on a Next.js App Router route handler frequently triggers double compression or stripped headers behind proxies/CDNs/dev middleware, causing `SyntaxError` / corrupt `ArrayBuffer` magic headers in the browser.

### Verified Solution (Both Server & Client)
1. **Asset Route (`/api/<city>/world/asset/[...path]/route.ts`)**:
   - Call `await connection()` (Next.js 16 dynamic server opt-in).
   - Validate path segments strictly (`1..4` segments matching `/^[A-Za-z0-9._-]+$/`, reject `.` / `..`, verify `path.resolve(...)` stays inside `BAKED_ROOT + path.sep`).
   - Serve pre-compressed `.gz` bytes as **raw binary** with a custom encoding header:
     - `Content-Type: application/octet-stream`
     - `X-Baked-Encoding: gzip`
     - `Content-Length: <gzBytes.byteLength>`
     - `Cache-Control: public, max-age=31536000, immutable`
2. **Client Decoder (`decodeBakedResponseBuffer` in `bakedCity.ts`)**:
   - Check `res.headers.get('x-baked-encoding') === 'gzip'` **OR** sniff raw gzip magic bytes (`u8[0] === 0x1f && u8[1] === 0x8b`).
   - Decode natively via `new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))`.
   - Throw an explicit error if `DecompressionStream` is unavailable (never fall back silently).
3. **Immutable Cache-Busting URLs**:
   - Append `?v=${entry.sha256.slice(0, 12)}-gz2` to `era.meta.json`, `era.bin`, and `chunks/<file>` URLs. Increment the suffix (e.g., `-gz2` → `-gz3`) whenever transport encoding changes so browsers never reuse stale immutable responses.

## 5. Shared Networked World State & UTC Clock (`worldClock.ts`)

Keep every visitor synchronized without streaming per-NPC position packets:
- `/api/<city>/world` returns `{ manifest, assetBaseUrl, worldClock }` with `Cache-Control: no-store`.
- Anchor the 24-hour cycle to fixed UTC epoch `WORLD_CLOCK_EPOCH_MS = Date.UTC(2026, 0, 1)` and `WORLD_DAY_SECONDS = 720` (12 real minutes per simulated day).
- Compensate client/server clock skew via NTP midpoint (`estimateClockOffsetMs(sendMs, recvMs, serverNowMs)`), then derive identical `worldHourAt(...)` and `worldAnimSecondsAt(...)` across all sessions.
- Verify two independent sessions match to `< 1 mm` (`max Δpos < 1e-3 m`) via `bun scripts/verify_<city>_network_sync.ts`.

## 6. Production Deployment to `mused.com` (`struct26` Standalone + Atomic Bake Cutover)

**CRITICAL:** `git push origin main` does **NOT** deploy `https://mused.com/city/cXNFjbGOE44r/rome/`! Pushing code alone leaves the live site serving the previous release and previous baked worlds.

### Production Topology
- **Public edge (`mused23`, `us-east1-b`):** `/etc/nginx/sites-available/mused.com.conf` proxies `/city/cXNFjbGOE44r/rome/` (with `gzip off;` on `/api/rome/world/asset/`) to internal `http://10.142.0.61:8093`.
- **App host (`struct26`, `us-east1-b`):** `/etc/nginx/sites-available/mused-map-backend.conf` proxies `:8093` → `127.0.0.1:3050`, served by systemd unit **`citygen-rome.service`** (`/opt/sphr/runtime/node /opt/citygen-rome/current/server.js`, running as `struct:struct`).
- **Release & shared asset layout on `struct26`:**
  - `/opt/citygen-rome/releases/<YYYYMMDD-HHMM>/` — Next.js standalone bundle (`.next/server`, `.next/static`, `node_modules`, `server.js`, `package.json`) with symlinks:
    - `public -> /opt/citygen-rome/shared/public`
    - `data -> /opt/citygen-rome/shared/data` (`rome_population.sqlite`)
  - `/opt/citygen-rome/current` → active release symlink.
  - `/opt/citygen-rome/shared/public/worlds/cities/` — canonical `baked/rome/` (+ `baked/rome-prev/` for instant rollback), `plans/rome.json`, `item-icons/`, `population/`, `props/`, `tours/rome.json`.

### Before You Build: Who Else Is Deploying, and What Actually Changed
- **Several agents share this checkout and deploy from it.** First read the live state (read-only): `readlink -f /opt/citygen-rome/current` and `ls -lt /opt/citygen-rome/releases | head` on `struct26`, and `git log -3`. If a release went out after the last commit you are shipping, your code is already live: deploy only what came after it. Two agents cutting over the baked swap one after the other leaves `rome-prev` holding the *current* bake, so rollback is lost.
- **Compare the bake before swapping it.** `curl -s https://mused.com/city/cXNFjbGOE44r/rome/api/rome/world` → `manifest.planHash` / `generatedAt` against local `public/worlds/cities/baked/rome/manifest.json`. Equal → skip step 3's `baked/rome-next` upload and step 4's `rome`/`rome-prev` swap entirely; ship the app release and the changed public files only (`item-icons/`, `props/`, `population/`).
- **Never build in the shared checkout.** `rm -rf .next` + `next build` there wipes the `.next` other sessions' dev servers are serving from. Build in an isolated copy: `git worktree add <scratch>/deploy-<REL> HEAD` (or `rsync -a --exclude node_modules --exclude .next --exclude scratch --exclude public/worlds/cities/baked ./ <scratch>/deploy-<REL>/`), `pnpm install --frozen-lockfile --prefer-offline` inside it, then run the build below there. Only committed code ships, so commit first and build from that commit.
- **Quiet uploads from macOS:** add `--no-xattrs --no-mac-metadata` to the local `tar -czf` (bsdtar) or the Linux side prints one `Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'` per file (180 KB of noise that hides real errors); `COPYFILE_DISABLE=1` alone stops only `._*` files.
- **Changed icons need a versioned URL:** public files are served `cache-control: public, max-age=14400` through Cloudflare, so a re-uploaded file at the same URL stays old for up to four hours. The icon sheets carry `?v=<hash>` (`iconAtlasVersions.ts`); give any other public asset that changes between releases the same treatment before shipping it.
- **Gates before shipping NPC or crowd code:** `living_city_quality_gate.ts` and `audit_npc_inner_lives.ts` must exit 0 on the tree you build. On 2026-12-04 an in-progress `crowd.ts` meander change put one walker at `368 m/s` (a `552 m` jump at the Saepta Julia portico); shipping it would have teleported citizens across the Campus Martius.

### Mandatory Build Environment Variables (Never Omit Either!)
Build cleanly with **both** public build-time flags:
```bash
rm -rf .next
NEXT_PUBLIC_BASE_PATH=/city/cXNFjbGOE44r/rome \
NEXT_PUBLIC_ROOT_WORLD=rome \
  pnpm exec next build --webpack
rm -rf .next/standalone/.next/static && cp -R .next/static .next/standalone/.next/static
```
- **Why BOTH are mandatory:**
  - Missing `NEXT_PUBLIC_BASE_PATH=/city/cXNFjbGOE44r/rome` breaks all `/_next/static/*`, `/api/*`, and `/worlds/*` asset paths behind nginx.
  - Missing `NEXT_PUBLIC_ROOT_WORLD=rome` causes `src/app/page.tsx` at `/city/cXNFjbGOE44r/rome/` to silently serve `RomanGladeApp` (Villa Rustica) instead of `RomeTinyGladeApp` (Historical Rome)!
- **Verify before upload:** confirm `"basePath": "/city/cXNFjbGOE44r/rome"` in `.next/standalone/.next/routes-manifest.json`, `<title>Rome — City Simulations | Mused</title>` + `rome-loader` in `.next/standalone/.next/server/app/index.html`, and `0` `"Tiny Glade"` strings.

### Atomic Zero-Downtime Upload & Cutover Procedure
1. **Verify local bake & grounding first:** `pnpm bake:rome:verify && bun .agents/skills/tiny-glade-city-navmesh-and-grounding/scripts/audit_baked_npc_grounding.ts`.
2. **Pack standalone WITHOUT `./public` or `./data`** (so shared symlinks on `struct26` stay intact!) and ALWAYS set **`COPYFILE_DISABLE=1`** on macOS `tar` to avoid AppleDouble `._*` metadata files on Linux:
   ```bash
   REL=$(date +%Y%m%d-%H%M)
   COPYFILE_DISABLE=1 tar -C .next/standalone --exclude='./public' --exclude='./data' -czf - . \
     | gcloud compute ssh struct26 --zone=us-east1-b --command="
         set -euo pipefail
         sudo mkdir -p /opt/citygen-rome/releases/$REL
         sudo tar -xzf - -C /opt/citygen-rome/releases/$REL
         sudo ln -sfn /opt/citygen-rome/shared/public /opt/citygen-rome/releases/$REL/public
         sudo ln -sfn /opt/citygen-rome/shared/data /opt/citygen-rome/releases/$REL/data
         sudo chown -R struct:struct /opt/citygen-rome/releases/$REL
       "
   ```
3. **Stage updated public assets & gitignored 12-era `baked/rome/`** (always include `plans/rome.json` so its SHA-256 `planHash` matches `baked/rome/manifest.json`; stream `baked/rome/` with uncompressed `tar -cf -` since files are already `.gz`):
   ```bash
   COPYFILE_DISABLE=1 tar -C public/worlds/cities -czf - plans/rome.json item-icons population props tours/rome.json \
     | gcloud compute ssh struct26 --zone=us-east1-b --command="set -euo pipefail; sudo rm -rf /opt/citygen-rome/shared/public-stage-$REL && sudo mkdir -p /opt/citygen-rome/shared/public-stage-$REL && sudo tar -xzf - -C /opt/citygen-rome/shared/public-stage-$REL"

   COPYFILE_DISABLE=1 tar -C public/worlds/cities/baked/rome -cf - . \
     | gcloud compute ssh struct26 --zone=us-east1-b --command="set -euo pipefail; sudo rm -rf /opt/citygen-rome/shared/public/worlds/cities/baked/rome-next && sudo mkdir -p /opt/citygen-rome/shared/public/worlds/cities/baked/rome-next && sudo tar -xf - -C /opt/citygen-rome/shared/public/worlds/cities/baked/rome-next"
   ```
   *(If `data/rome_population.sqlite` changed, also upload it into `/opt/citygen-rome/shared/data/` and `chown struct:struct`.)*
4. **Atomic cutover + service restart on `struct26`:**
   ```bash
   gcloud compute ssh struct26 --zone=us-east1-b --command="
     set -euo pipefail
     sudo rsync -a /opt/citygen-rome/shared/public-stage-$REL/ /opt/citygen-rome/shared/public/worlds/cities/
     sudo rm -rf /opt/citygen-rome/shared/public-stage-$REL
     cd /opt/citygen-rome/shared/public/worlds/cities/baked
     sudo rm -rf rome-prev && sudo mv rome rome-prev && sudo mv rome-next rome
     sudo chown -R struct:struct /opt/citygen-rome/shared/public/worlds/cities
     sudo ln -sfn /opt/citygen-rome/releases/$REL /opt/citygen-rome/current
     sudo chown -h struct:struct /opt/citygen-rome/current
     sudo systemctl restart citygen-rome.service
     sleep 2 && sudo systemctl is-active citygen-rome.service
   "
   ```

### Mandatory 5-Point Live Production Verification (Never Declare Deployed Without All 5!)
1. `systemctl is-active citygen-rome.service` is `active` on `struct26`.
2. `https://mused.com/city/cXNFjbGOE44r/rome/` returns `HTTP/2 200`, `cf-cache-status: DYNAMIC`, `<title>Rome — City Simulations | Mused</title>`, `rome-loader` present, and `0` `"Tiny Glade"` strings.
3. `https://mused.com/city/cXNFjbGOE44r/rome/api/rome/world` returns the exact new `planHash` and `generatedAt` matching local `public/worlds/cities/baked/rome/manifest.json`.
4. `https://mused.com/city/cXNFjbGOE44r/rome/api/rome/world/asset/a-era-late-antiquity/era.meta.json` returns `HTTP/2 200`, `content-type: application/octet-stream`, `x-baked-encoding: gzip`, and **zero** `content-encoding: gzip`.
5. Headless Metal WebGL capture directly against `https://mused.com/city/cXNFjbGOE44r/rome/` verifies both the live typed Roman loading tablet and rendered 3D scene with **0 console errors** and **0 failed network requests** (inspected via `read_file`).

## Additional Resources

- For byte-level binary layouts, empirical Rome bundle size benchmarks, complete Next.js route templates, and failure troubleshooting, see [references/baked_binary_schema_and_routes.md](references/baked_binary_schema_and_routes.md).
