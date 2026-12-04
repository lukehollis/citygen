---
name: tiny-glade-city-navmesh-and-grounding
description: Build, extend, optimize, and audit canonical offline-baked walkable surfaces, Recast-style headroom solvers, plaza and bridge navigation graphs, and camera-independent NPC and player foot grounding for Tiny Glade procedural historical cities. Use when modifying walkSurface.ts, streets.ts navmesh generation, crowd foot elevation or stroll avoidance, bridge crossings, forum or plaza slabs, player walking collisions, or when fixing NPCs sinking into floors, clipping through buildings, or drifting across sessions.
---

# Tiny Glade City Walkable Surfaces, Navmesh & Foot Grounding

Keep every resident, hero actor, notable figure, and walking player standing cleanly on top of raised travertine plazas, portico floors, podium steps, sloped roads, and arched bridges — with zero calf/waist floor burial, zero building pass-throughs, zero camera-dependent UTC lockstep drift, and 60 FPS frame budgets.

## Core Architecture

```
City Generation (generate.ts)
  ├── Architectural Solids (landmarks, embankments, bridges, walls, horti, tombs, extramural)
  │     └──► WalkSurfaceBuilder (walkSurface.ts) ──► WalkSurfaceData (packed in Schema v2 era.bin)
  ├── GroundMesh + GroundReliefQuad[] + Lots + wetAt
  │     └──► WalkSurfaceIndex (24 m spatial grids + Recast-style headroom solver)
  └── Streets + Linear Bridges + Open Civic Sites
        └──► buildNav() (streets.ts) ──► Snapped streets + bridge decks + BFS plaza navmesh grids
                │
                ▼
Runtime (scene.ts / crowd.ts / rome-hud/walkSurface.ts)
  ├── Canonical lockstep NPC `a.y` = walkSurface.heightAt(x, z, year)  [camera-independent]
  ├── Visual-only close-up cobble offset `renderFootY(a)` <= a.y + 0.14
  └── First-person player & NotableStage = max(walkSurface.heightAt, chunk-neighbor mesh walker)
```

For exact coordinate transforms, `lifeTable`/`SURF` binary layouts, terrain-interpolation formulas, and headroom equations, see [references/walk_surface_math_and_pitfalls.md](references/walk_surface_math_and_pitfalls.md).

## Non-Negotiable Contracts

### 1. Bake Walkable Surfaces Into Canonical `era.bin` (Never Rely on Terrain or `groundDetail` Alone)
- **Why:** Forum/plaza travertine slabs sit `+0.44..+1.0 m` above landmark `p.y`, and adjacent monument terrain flattening pulls terrain vertices `1–4 m` underneath flat slabs. Grounding NPCs on `Ground.height` or close-up cobble `groundDetail` sinks them calf-deep, waist-deep, or completely under the floor.
- **Contract:** Capture every landmark (intact and ruined), bridge, stair, wall, river embankment, river island revetment, explicit building, Horti pavilion/pool, cemetery tomb, extramural solid, **substantial ground-level `detail: true` obstacles** (monument balustrades like Saepta Julia's voting-lane walls, built-in bazaar counters, low stone courtyard walls: `s.y <= refG + 2.2 && s.h >= 0.40 && minDim >= 0.30`, non-walkable `WALK_FLAG_SOLID` only), AND **all solid ground-level urban props** (`walkBuilder.addProps(propList)` using measured GLB footprints in `PROP_COLLIDERS`, excluding overhead spans like `street-garland`/`laundry-alley-line`, foliage scatter, floating vessels, and passable fauna) into `WalkSurfaceBuilder` inside `generateCity()`, retaining exact `lifeId`s into `city.lifeTable`.
- Build a pre-prop `archWalkSurface` snapshot right before `placeProps()` so courtyard props never clip interior monument walls/balustrades/pools; inside `put()` (`props.ts`), check `ws = inp.walkSurface.sample(p[0], p[1], midYear)` for every `PROP_COLLIDERS` solid prop and whenever **`ws.y > y + 0.16`** (whether due to a raised terrace slab **OR** uphill hillside terrain when a caller passed a downhill lot center's `y` — do NOT gate only on `ws.onStructure`!), reject if `ws.onStructure && !ws.walkable` and otherwise lift `py = ws.y + 0.02` so zero solid props are ever buried underground! Then register solid props into `walkBuilder.addProps(...)` BEFORE building the final `walkSurfaceData` and `buildNav()`.
- Pack `WalkSurfaceData` zero-copy inside Schema v2 `era.bin` (`WalkSurfaceSlice` in `bakedCity.ts`) so offline-baked `bakedOnly: true` clients reconstruct the identical `WalkSurfaceIndex` without running `generateCity()`.
- Enforce the exact same baked `walkSurface` solid-prop & low-wall collision inside first-person walking (`walkBlocked()` in `RomeTinyGladeApp.tsx` with `0.28 m` player radius) so neither NPCs nor the walking player pass through props or walls.
- Never use a single site-level `groundY` when filtering multi-segment hill-climbing walls or terraces — always use per-solid `refG = Number.isFinite(s.g) ? s.g : groundY`.

### 2. Preserve Camera-Independent UTC Lockstep (`max Δpos < 1e-3 m`)
- Compute canonical `a.y` inside `Crowd` strictly from the shared `WalkSurfaceIndex.heightAt(x, z, year)` — **never** from streamed `nearChunks` meshes or camera-distance LOD geometry (which differ between sessions with different camera positions and break `verify_rome_network_sync.ts`).
- Keep close-up `groundDetail` cobblestone relief strictly visual-only inside `renderFootY(a)` (clamped to `<= a.y + 0.14`) during `drawCharacters()`, `draw()`, and `updateCarriedProps()` without mutating `a.y`.
- Bind hero actors (`heroCitizens`) directly from `crowd.agentInfo(i)` (`(x, y, z)`) so they inherit exact baked elevation automatically.

### 3. Chunk-Boundary-Proof Queries (Both Baked & Runtime Mesh Walkers)
- Large monuments are binned into one `320 m` chunk by `solidCenter(s)` (e.g., the `111 m × 44 m` Forum Romanum straddles all four central chunks around `(0, 0)`).
- `WalkSurfaceIndex` indexes primitives in a world-space spatial hash grid (never chunk-binned), so monuments work identically across all quadrants.
- Any runtime Three.js mesh walker (such as `src/components/rome-hud/walkSurface.ts`'s `meshesAt()`) MUST inspect neighboring chunks within `120 m` of chunk borders AND combine `ctrl.walkHeightAt(...)` into `groundAt` and `settleAt` for the walking player, companions, and `NotableStage` historical figures.

### 4. Recast-Style Headroom, Decomposed Arches & Slab Priority
- **Decompose `arcade` solids** into individual piers (`WALK_FLAG_SOLID`) plus an elevated overhead lintel so NPCs walk cleanly *through* triumphal arches and open portico bays (e.g., Basilica Aemilia colonnade) instead of colliding with an opaque bounding box.
- **Never mark roofs (`SURF.roof`), foliage (`SURF.foliage`), awnings (`SURF.cloth`), or water pools as walkable tops.**
- **Headroom span:** Validate every candidate floor `candY` against `[candY + 0.28, candY + 1.72]`. Explicitly reject bare terrain sitting underneath a raised floor slab or bridge deck (`y1 > candY + 0.14 && y1 <= candY + 6.5`) and lower sub-bedding slabs underneath upper paving (`<= candY + 2.6`) so agents never tunnel under floating slab edges.
- **Exact terrain & road matching:** Match `groundMesh` alternating-diagonal triangulation (`(i + j) % 2`) for terrain AND bilinear `Ground.height()` for `flatQuads` road corners — mixing the two introduces up to `0.45 m` slope offsets on hillside roads.

### 5. Plaza/Portico Navmesh, Connected Endpoint Snapping & Zero Wall/Prop Clipping
- **Restrict `Crowd.OPEN_PLACES` strictly to genuinely open civic spaces** (`forum`, `plaza`, `agora`, `market`, `harbor`). **Never** put enclosed/roofed buildings (`temple`, `basilica`, `baths`, `church`, `theater`, `amphitheater`) in `OPEN_PLACES`, or outdoor strollers will walk straight through solid walls and columns.
- **Rasterize connected plaza & open-portico navmeshes in `buildNav()` (`streets.ts`) with dense segment clearance:**
  - Nudge street nav nodes that graze a solid prop or monument edge up to `±2.8 m` onto clear pavement (`isClearPoint`), and reject street-to-street cross-links (`d < 7 m`) that cross blocked solids.
  - Inject linear bridge centerlines (`opts.bridges`) elevated onto bridge decks and linked to both bridgeheads (`<= 26 m`).
  - Rasterize obstacle-free grids inside open civic sites (`forum`, `plaza`, `agora`, `market`, plus large open `portico` courtyards `L >= 50, W >= 32` like Saepta Julia), marching EVERY grid edge and portal link at **`<= 0.70 m` steps via `walkSurface.isSegmentClear(..., 0.34 m pad)`** — **NEVER** test only a single midpoint `0.5` (which leaps straight over `0.55 m` stone balustrades and `1.1 m` noticeboards!).
  - **Two-stage obstacle-free corridor component stitcher (`runStitchPass`):**
    1. Stage 1 (`<= 20 m`, all non-largest components, flat `dy <= 2.0 m`): stitches tight street gaps & stubs (e.g. Caelian `7.9 m`, Quirinal `9.9 m`).
    2. Stage 2 (`<= 85 m`, non-largest components `>= 4` nodes, 2 hops, gentle pedestrian hill grade `dy <= max(2.0, d * 0.22)`): stitches disconnected hillside/district avenues (Palatine Hill / Clivus Palatinus, Esquiline, Aventine) into Rome's main graph, subdividing corridors `> 14 m` into `~10 m` walkable waypoints and validating EVERY candidate every `0.50 m` via `isSegmentClear(..., 0.34, 1.15)` across both mid- and late-era sub-windows. **Crucial pitfall:** NEVER keep only 1 closest geometric neighbor per node before calling `isSegmentClear` (a closer wall-blocked building on the North side hides a clear Clivus Palatinus avenue on the East side!) — collect up to `24` closest neighbors per sampled node, sort by ascending distance, and break on the first verified clear corridor.
- **Connected-component POI, home, shop & supply snapping (`connectedNodeFinder`):** Every POI, home, gate (`generate.ts`), shop (`crowd.ts`), and supply flow (`economy.ts`) MUST snap via `connectedNodeFinder(nav, year, walkSurface)` strictly to an **alive, walkable (`isClearPoint`), major-connected-component node** (never an isolated `compSize = 1` street stub!).
- **Ban crow-flies `lerpNodes()` wall-walking forever (`crowd.ts`):** When A* returns `route === null` (disconnected banks or cold off-camera cache), **NEVER** linearly interpolate straight across the city through buildings, balustrades, and props — hold/dwell cleanly on a walkable node, raise `pathBudget >= 64`, and always solve visible agents within `UPDATE_RADIUS`.
- **Body-radius obstacle avoidance (`0.34 m` pad) without lateral teleport leaps:**
  - In `resolveWalkableOffset()`, search **strictly ascending lateral distances** (`[0.55, -0.55, 1.15, -1.15, 1.80, -1.80, 2.45, -2.45]` — NEVER `[+0.9..+4.0, -0.9..-4.0]`, which leaps `+4.0 m` across the street and bounces back at `3.95+ m/s`!) and anchor the 8-compass fallback (`r <= 2.5 m`, NEVER `4.8 m`) to `baseAng = atan2(nz * sign, nx * sign)` so consecutive frames stay side-coherent.
  - Validate `evaluateOpenPiazzaStroll()` (`isSegmentClear` every `0.55 m`, never just `[0.33, 0.67]`), dawn `salutatio` arcs, and **strictly symmetric `foundClear` conversation pairs** (require BOTH partners' positions `p1, p2` clear simultaneously before spawning a conversation — never call `resolveWalkableOffset()` independently on each partner, which breaks face-to-face alignment!).

### 6. Frame-Budget Performance (`O(1)` Spatial Grids)
- **Never scan per-chunk `groundRelief` quad arrays (`1,000+` quads per `320 m` chunk) inside `sample()` / `heightAt()`.** Pre-index all `groundRelief` quads once in `WalkSurfaceIndex` into a `24 m` spatial grid with precomputed AABBs and bilinear corner elevations.
- Use zero-allocation inline polygon ray-casting on `polyPts` (`pointInPolySlice`) and a lazy-`wetAt` fast path inside `heightAt()` (skipping `wetAt` and `insideHouseLot` on the `90%+` open-street `hitCount === 0` path). Target `< 0.015 ms` per `heightAt()` call (`< 10 ms` for `600+` visible agents).

## Mandatory Verification Gate

After any change to `walkSurface.ts`, `streets.ts` navmesh, `crowd.ts` elevation/offsets, `bakedCity.ts` slices, or `rome-hud/walkSurface.ts`, re-bake affected eras and run these checks **sequentially** (exit code `0`):

```bash
# 1. Static type & zero-warning lint checks (include skill gate tsconfigs!)
pnpm exec tsc --noEmit
pnpm exec tsc -p .agents/skills/tiny-glade-city-navmesh-and-grounding/scripts/tsconfig.json --noEmit
pnpm exec tsc -p .agents/skills/tiny-glade-living-city-society/scripts/tsconfig.json --noEmit
pnpm exec eslint src/worlds/cities/engine/walkSurface.ts src/worlds/cities/engine/streets.ts src/worlds/cities/engine/crowd.ts --max-warnings=0

# 2. Re-bake & verify canonical Schema v2 bundles
pnpm bake:rome && pnpm bake:rome:verify

# 3. Baked Ground-Truth Triangle vs. NPC Foot Clearance + Performance Audit
bun .agents/skills/tiny-glade-city-navmesh-and-grounding/scripts/audit_baked_npc_grounding.ts

# 4. Networked 3D (x, y, z) lockstep & 7-gate living-city verification
bun scripts/verify_rome_network_sync.ts
bun .agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts
```

Then inspect pedestrian-height close-ups in a live browser (`tiny-glade-city-browser-audit`) on the Forum Romanum, Imperial Fora, and a Tiber bridge to confirm sandals, ankles, calves, and cast shadows sit flush on top of stone paving.

## Failure Remediation Map

| Symptom / Failure | Root Cause | Required Fix |
|---|---|---|
| NPCs calf/waist-deep on Forum or Imperial Fora | `walkSurface` missing landmark slabs, not unpacked in `era.bin`, or terrain beat raised slab | Verify `WalkSurfaceBuilder.addSolids` feeds all landmarks, `WalkSurfaceSlice` packs/unpacks in `bakedCity.ts`, and `hasHeadroom` rejects bare terrain under `WALK_FLAG_GROUND_SLAB` |
| NPCs sink in 3 of 4 quadrants of a large monument | Single-chunk mesh lookup missed straddling monument | Query world-space `WalkSurfaceIndex` and expand runtime `WalkSurface.meshesAt` across neighbor chunks within `120 m` of borders |
| NPCs stuck outside porticoes / triumphal arches | `arcade` solid treated as one opaque box | Decompose `arcade` into piers + overhead lintel in `WalkSurfaceBuilder` |
| `0.3–0.5 m` sinking on hillside paved roads | `roadQuadY` used alternating-diagonal terrain instead of bilinear `Ground.height()` | Compute road quad corner elevations with `bilinearTerrainY` |
| NPCs walk straight through rivers or house blocks | Linear bridges missing from `buildNav`, forcing `lerpNodes()` fallback | Pass `bridges` into `buildNav()`, connect both bridgeheads (`<= 26 m`), and snap deck nodes to `WALK_FLAG_BRIDGE_DECK` |
| `Templum Pacis` or deep-portico forum POI stuck outside courtyard | `PORTAL_R` too narrow to reach street across perimeter portico | Keep `PORTAL_R >= 24 m` in `buildNav()` plaza portal linking |
| `auditTris === 0` false-positive pass in custom audits | Misread `lifeTable` stride-4 (`[begun, from, to, ground]`) or `mesh.surf` stride-4 (`surf[v * 4]`) | Use `audit_baked_npc_grounding.ts` which asserts `auditTris >= 5000` and unpacks `chunks/<i_j>.bin.gz` (`detail.mesh` + `nearSolids`) |
| NPCs walk straight through noticeboards, stalls, benches, or low balustrade walls | `WalkSurfaceBuilder` skipped `detail: true` monument walls and never registered `PROP_COLLIDERS`; `isSegmentClear` only checked 1–2 midpoints; `lerpNodes()` flew straight through walls on disconnected `compSize = 1` POIs | Retain substantial ground-level `detail` solids and call `walkBuilder.addProps(propList)`; march edges/strolls at `<= 0.70 m` via `isSegmentClear`; snap all POIs/homes/shops/flows via `connectedNodeFinder`; ban `lerpNodes()` wall-piercing; verified by `audit_baked_npc_grounding.ts` Checks #5–#7 (`0` Saepta wall misses, `0` prop misses, `0` disconnected urban POIs, `<= 0.5%` blocked outdoor NPCs) |
| Solid urban props (`jars`, etc.) report `walkable=true` in `audit_baked_npc_grounding.ts` | Prop was placed on a hillside slope at a downhill lot center's `y` (`0.7–1.3 m` below uphill `terrY`), burying its `PROP_COLLIDERS` disc underground while `ws.sample` returned terrain above it (`onStructure = false`) | In `props.ts` `put()`, lift `PROP_COLLIDERS` solid props whenever `ws.y > y + 0.16` (not only when `ws.onStructure` is true!), skipping blocked structures (`ws.onStructure && !ws.walkable`) |
| Frame drops with 500+ NPCs | Full-chunk scan of `groundRelief` quads or eager `wetAt` inside `heightAt()` | Keep `24 m` `roadQuadCells` spatial grid and `needWalkable = false` fast path in `WalkSurfaceIndex` |
