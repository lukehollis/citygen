# Networked Determinism, Kinematics & 3D Clustering Reference

Exact mathematical patterns that keep independent browser sessions in lockstep (`max Δpos < 0.001 m`) without streaming per-NPC positions.

## 1. Shared UTC Clock & Calendar Anchor

```ts
// worldClock.ts
worldHourAt(worldNowMs, daySeconds, epochMs)      // -> [0, 24)
worldDayIndexAt(worldNowMs, daySeconds, epochMs)  // -> integer shared Roman day
worldAnimSecondsAt(worldNowMs, epochMs)           // -> [0, 86400) for GPU vertex anim sync
estimateClockOffsetMs(sendMs, recvMs, serverNowMs) // -> NTP midpoint offset
```

- Every client runs the exact same deterministic kinematics locally using `Date.now() + clockOffsetMs`.
- Server heartbeat (`/api/rome/world-clock`) only transmits `{ serverNowMs, epochMs, daySeconds, worldHour, worldDayIndex, activeSessions, engagedNpcs, rumors }` every 15s (plus on year jump, talk open/close, and `navigator.sendBeacon` leave).
- Because positions are stateless pure functions of `(year, dayIndex, hour)`, cold starts, horizontal scaling, or offline fallback still converge cleanly.

## 2. Five Classic Drift Traps (and How to Prevent Them)

| Drift Trap | Symptom | Mandatory Invariant |
|---|---|---|
| **Warm vs. Cold A* Cache Timing** | Session A (near camera, A* cached) thinks agent is already inside; Session B (far camera, uncached) thinks agent is still walking | Compute `arriveSec = Math.min(maxArriveSec, Math.max(4, (straightIn * 1.28) / vBase))` strictly from straight-line endpoint distance — **never** `route.totalLen` |
| **GLB / Demographics Hydration Race** | Procedural startup assigns different `body` (male/female) than post-GLB crowd, altering bound `CitizenRecord` & schedule | Compute `body` deterministically from `(role, seed)` in the constructor before checking `chars.length` |
| **`prevYear` Path-Dependence** | Stepping `320→335→360` yields different work/flows/shops than jumping directly to `360` | Always rebuild `flows`, `assignWork`, `assignDayPlans`, and `livingWorld = null` cleanly from `Math.round(year)` on every integer year change |
| **Supersonic Velocity / Waypoint Compression** | Agents glide at `7+ m/s` across piazzas or jump `1000 m` at stop boundaries | Clamp sequential piazza stroll steps to `strollSpeed * 9.5`; anchor step `0` at `poi.node`; start street stroll at `dwellSec = 0` with constant `a.offset`; do **not** run overlapping Phase C early departures |
| **Escort Evaluation Order / Unsolved Patron** | Retainer evaluates before patron or samples patron's uncached linear lerp instead of exact A* | Stamp every evaluated agent with `evalStamp`; evaluate patron on-demand inside retainer branch; in `ensureExactAgent(i)`, check `patronNeedsSolve = esc ? !patron.routeExact : false` |

## 3. Physical 3D Social Clustering Invariants

All three 3D clusters compile deterministically inside `LivingRomanWorld` and apply cleanly inside `Crowd.evaluateDeterministic`:

1. **Dawn *Salutatio* Client Queues (`-509 .. 549 CE`):**
   - Up to 6 living clients per patron stand in a curved arc outside `patronHomeNode` (`radius = 2.1–2.75 m`, `angle = -0.95 + slot * 0.38`), facing directly toward the doorway (`atan2(px - x, pz - z)`), `walking = false`, `talking = true`, `inside = undefined`.
   - Window tracks seasonal sunrise via `scaleRomanHora(6.25..8.25, calendar)`.

2. **Walking Escorts (*Adsectatores* / *Armigeri*, `year >= -509`):**
   - Up to 2 living retainers per elite patron (`followRank = 1 | 2`).
   - Whenever the patron is walking outdoors during daytime (`!patron.inside && patron.walking`), evaluate a cloned patron state `lagSec` earlier (`1.25 s` / `2.25 s`, i.e., `lagHour = (h - (lagSec / daySeconds) * 24 + 24) % 24`) with a small clamped sidewalk offset (`±0.36 m`).
   - **Why time-lagged trail instead of rigid heading offset:** A rigid `-forward(patron.heading) * 3.25 m` lever arm swings sideways at `4.6+ m/s` and clips walls whenever a patron rounds a 90° street corner or executes a 180° stroll turnaround. Evaluating the patron's own deterministic curve `lagSec` earlier keeps escorts strictly on the real walkable street at `<= patronSpeed` (`<= 2.8 m/s`).
   - Zero circularity because elites never take a patron.

3. **Face-to-Face Pairwise Outdoor Conversation Clusters:**
   - Derived directly from overlapping mutual `SocialEncounter` pairs during daytime (`meetNode >= 0`, both non-carriers, neither in `salutatio` or `escort` or visitor engagement).
   - Shared cluster center & axis depend symmetrically on `(min(i, j), max(i, j))`; agent A takes `side = -1`, agent B takes `side = +1` at `halfSep = 0.68 m` (`1.36 m` separation), each facing `atan2(otherX - selfX, otherZ - selfZ)` with `talking = true`, `walking = false`.
   - Because both partners check the exact same mutual guard (`!esc && !partnerEsc && !partnerInSal && !engaged`), there are **zero one-sided ghost conversations**.

## 4. Instanced Carried Props & Night Lanterns

- Maintain 5 packed `InstancedMesh`es (`basket`, `amphora`, `scroll`, `sack`, `lantern`) attached to `Crowd.group` and updated from the visible agent list at the end of both `drawCharacters()` (GLB) and `draw()` (procedural).
- **Indexed vs. non-indexed `mergeGeometries` rule:** `CylinderGeometry` and `BoxGeometry` are indexed while `IcosahedronGeometry` is non-indexed. Passing mixed indexed/non-indexed geometries to `mergeGeometries()` returns `null` and crashes `mesh.geometry.dispose()`. Always normalize parts with `(p.index ? p.toNonIndexed() : p)` before calling `mergeGeometries(normalized, false)`, throw explicitly on `null`, and dispose all temporary sub-geometries.
- `carriedPropAt(agentIndex, hour, carryingGood)` runs in O(1) using precomputed `carryWindows` (from purchases/dole), active carrier cargo, `defaultDayProp`, and seasonal darkness (`hour < dawnHour - 0.15 || hour >= duskHour + 0.75` → warm emissive `lantern`).
- Total cost: at most 5 instanced draw calls across the entire city.

## 5. Verification Script Hygiene

- `.agents/skills/**/scripts/*.ts` live in a dot-directory skipped by root `tsconfig.json`'s `**/*.ts` glob. Keep a local `scripts/tsconfig.json` extending the root config and run `pnpm exec tsc -p .agents/skills/tiny-glade-living-city-society/scripts/tsconfig.json --noEmit` in addition to root `tsc` and `eslint --max-warnings=0`.
- Every velocity or spatial comparison loop in a quality gate MUST assert `comparedSamples >= N` (not just `max <= limit`) so an `undefined` field or empty filter can never silently distort the metric.

## 6. Soft Talk Presence & Sanitized Shared Rumors

- **Talk Engagement Lease:** `setEngagedAgents([idx])` captures `a.engagedHold = { x, y, z, heading }` immediately if the agent is outdoors so advancing time never shifts them before pausing. Clearing the lease restores exact UTC kinematics immediately.
- **Zero-PII Rumor Ring Buffer:** `/api/rome/world-clock` caps rumors at 30 entries with 10-minute TTL and 20-second per-session cooldown. Raw user messages are NEVER stored; input is classified into fixed historical topic phrases (e.g., `"market prices and daily provisions"`) and combined with sanitized `district` and `residentName`.
