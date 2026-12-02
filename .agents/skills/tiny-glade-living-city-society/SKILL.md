---
name: tiny-glade-living-city-society
description: Build, extend, and audit lightweight networked living historical cities with deterministic UTC-synced NPC kinematics, era-authentic closed-loop economies, bidirectional social graphs, personal inventories, seasonal calendars, 3D physical social clustering, carried props, and AI persona grounding. Use when creating or modifying procedural crowds, NPC day plans, social networks, shop economies, historical calendars, world-clock sync APIs, or resident AI conversations, or when holding living-city changes to automated quality gates.
---

# Tiny Glade Living City Society & Networked Simulation

Author and audit historically faithful, lightly networked living-city populations where thousands of residents walk real streets, enter real labeled rooms, trade in period-accurate coinage or barter, maintain living bidirectional social graphs, cluster physically in 3D, carry visible inventory props and dusk lanterns, and stay synchronized across sessions with zero per-NPC position packets.

## Core Architecture

Every living-city simulation follows one pure, deterministic dependency chain:

```
UTC World Clock (worldClock.ts) + Calendar Day (romanCalendar.ts)
        │
        ▼
24-Hour Era & Seasonal Day Plans (dayPlan.ts) ──► Real Labeled Interiors
        │
        ▼
Living World Compiler (livingWorld.ts)
  ├── Bidirectional Social Graph (11 relation types + factions + vici)
  ├── Period Coinage / Barter + Historical Crisis & Mare Clausum Shocks
  ├── Closed-Loop Shop Stock, Carrier Restocks, Wages, Sportula & Purchases
  ├── Optional Counterfactual Reality Modifiers (realityEngine.ts → RealityEconomyModifiers)
  └── 3D Social Clustering Plans (Salutatio, Escorts, Face-to-Face Pairs) + Carried Props
        │
        ▼
Stateless Crowd Kinematics, Counterfactual Crowd Stance & Instanced Props (crowd.ts) ──► Scene Controller (scene.ts)
        │
        ▼
Soft Presence & Sanitized District Rumors (/api/rome/world-clock) + AI Persona Grounding
```

Read the focused references before editing specific subsystems:
- Historical regimes, seasonal *horae*, *Nundinae*, *Mare Clausum*, crisis shocks, and non-anachronism rules: [references/historical_economy_and_social_modeling.md](references/historical_economy_and_social_modeling.md)
- Zero-drift math, cache-independent routing, path-independent year jumps, 3D clustering invariants, and soft sync: [references/networked_determinism_and_kinematics.md](references/networked_determinism_and_kinematics.md)

## Non-Negotiable Engineering Contracts

### 1. Deterministic UTC Lockstep (Zero Per-NPC Position Packets)
- Derive simulated `worldHour` and `worldDayIndex` purely from a fixed UTC epoch (`WORLD_CLOCK_EPOCH_MS`) and cycle duration (`WORLD_DAY_SECONDS`) corrected by an NTP midpoint ping (`estimateClockOffsetMs`).
- Never drive NPC positions by `dt` accumulation, shared mutable RNGs, or join-time offsets. Every agent pose `(x, y, z, heading, walking, talking, inside)` MUST be a pure function of `(year, calendarDayIndex, hour, agentSeed)`.
- Compute Phase A → Phase B transition timing (`arriveSec`) strictly from pure endpoint geometry — **never** from `route.totalLen` (which differs between warm and cold A* caches across sessions).
- Derive agent `body` (`'male' | 'female' | 'child'`) deterministically from `(role, seed)`, never from asynchronously loaded GLB character arrays.

### 2. Path-Independent Year Jumps (Same-Era & Cross-Era)
- `setYear(year)` MUST produce bit-identical crowds, flows, day plans, social graphs, inventories, and shop stocks whether reached directly or via any sequence of same-era or cross-era jumps.
- Never branch crowd logic on `prevYear`. Whenever `Math.round(year)` changes inside an era, rebuild flows (`rebuildFlowsForYear`), work assignments, day plans, and `LivingRomanWorld` deterministically from `Math.round(year)`.

### 3. Era Fidelity & Hard Non-Anachronism Rules
Every era must reflect real historical institutions — never leak classical tropes backward into the Iron Age or forward into Medieval Rome:
- **Iron Age (`year < -625`):** Pure pastoral barter (`coinage.id === 'barter'`, spelt measures & salt cakes). **Zero** coins (`HS`, `asses`, `denarii`, `solidi`), **zero** public bath (`gym`) stops or strigils, **zero** *annona* grain tokens, **zero** *sportula* cash handouts, **zero** moneylenders/bankers, **zero** *salutatio* queues.
- **Classical & Late Antique (`-625 .. 549 CE`):** Period coinage transitions (`aes_rude` → `aes_grave` → `imperial_hs` → `diocletian_dc` → `solidus`), 8-day *Nundinae* market cycle, *Ludi* spectacles (transitioning to Christian feasts at `391 CE`), *annona* tokens strictly `-123 .. 536 CE`, public *thermae* bathing & strigils strictly `-264 .. 536 CE` (ending sharply at the `537 CE` Gothic aqueduct cut), Circus factions (`Veneta`, `Prasina`, `Russata`, `Albata`) and *Lares Compitales* *vici*.
- **Medieval (`year >= 550`):** `medieval_denari` (*denari*, *soldi*, *lire*), 7-day Christian feast & weekly market cycle, *Arti* craft guilds, *casa-torre* baronial retainers, Colonna / Orsini / Papal Curia / Roman Commune factions, `Rione` neighborhoods. **Zero** wet *thermae* bathing, **zero** strigils, **zero** *annona* tokens, **zero** classical Circus factions.

### 4. Calendar Rhythm & Seasonality
- Scale all daylight schedules monotonically through variable seasonal Roman *horae* (`scaleRomanHora`: ~75-min summer *horae*, ~60-min equinox, ~46-min winter *horae*).
- Apply winter *Mare Clausum* (`season === 'winter'`, `year >= -625`): contract maritime/harbor delivery waves (`harborFlowMult ≈ 0.52`), reduce initial maritime shop stocks, and raise staple prices (`grainPriceMult ≈ 1.28–1.32`).
- Apply *Nundinae* / weekly market days (boost rural deliveries and market shopping) and *Ludi* / feast days (shorten afternoon shifts, close courts, route crowds to spectacles or basilicas).

### 5. Closed-Loop Economy & Bidirectional Social Graph
- Compile all daily deliveries, purchases, meals, *sportula* handouts, *annona* rations, wages, offerings, bath fees, and rents in strict chronological order so shop stocks genuinely deplete, trigger real stockouts, and restock when supply carriers arrive.
- Every social edge (`patron`, `client`, `kin`, `collegium`, `coworker`, `neighbor`, `regular`, `friend`, `creditor`, `debtor`, `rival`) MUST be bidirectional and link only living (`!absent`) citizens, with zero self-edges and zero fabricated/mock counterparties.
- Consume perishable food items acquired earlier in the day at evening *cena*.

### 6. Physical 3D Social Clustering, Natural Kinematics & Carried Props
- **Dawn *Salutatio* Queues:** Queue living clients outdoors in an arc facing their living patron's home doorway (`-509 .. 549 CE`).
- **Walking Escorts (*Adsectatores* / *Armigeri*):** 1–2 living retainers follow their walking elite patron via a **time-lagged path trail** (evaluating a cloned patron state `1.25 s` / `2.25 s` earlier with a slight clamped sidewalk `offset`) — **never** a rigid `-forward(patron.heading) * dist` lever arm, which whips sideways at `4.5+ m/s` and clips buildings on sharp corners or turnarounds. Guarantee single-pass patron evaluation via `evalStamp` and exact patron solving in `ensureExactAgent`.
- **Face-to-Face Conversations:** Symmetric outdoor encounter pairs stand `1.36 m` apart facing directly toward each other (`dot > 0.95`) in synchronized `Talk` animation. Guard against one-sided ghosts when either partner is in `salutatio`, `escort`, or visitor engagement.
- **Natural Velocities:** Keep outdoor walking speed strictly bounded (`<= 3.3 m/s`). Never compress distant waypoints into fixed short intervals or flip sidewalk offsets at turnarounds. Any velocity gate MUST also assert a non-trivial sample count (`comparedWalkers >= 20`) so a property mismatch never silently passes or fails with `0` comparisons.
- **Instanced Carried Props & Night Lanterns:** Render `basket`, `amphora`, `scroll`, `sack`, and emissive `lantern` via 5 compact `InstancedMesh`es synced across both GLB and procedural crowds (`0` draw-call bloat). **Three.js merge invariant:** primitives such as `CylinderGeometry`/`BoxGeometry` (indexed) and `IcosahedronGeometry` (non-indexed) fail `mergeGeometries()` unless normalized first — always convert parts via `(g.index ? g.toNonIndexed() : g)`, throw loudly if `mergeGeometries` returns `null`, and dispose temporary sub-geometries.

### 7. Lightweight Presence, Sanitized Rumors & Real AI Grounding
- Dynamic Next.js 16 API routes (`/api/rome/world-clock`) MUST call `await connection()` from `'next/server'`.
- Soft talk pauses (`engagedNpcs`) hold an outdoor NPC stationary while another visitor converses, then snap back cleanly on lease expiry.
- Shared district rumors MUST use bounded ring buffers (`<= 30` entries), short TTL pruning, and strict topic-template classification — **never** store or broadcast raw user text or PII.
- Ground AI resident conversations (`civs.mused.com`) strictly in real live simulation state: lifespan, genealogy, purse, inventory, living social circle, faction, *vicus*, calendar day, recent transactions/encounters, and active district rumors. Never inject fake or mock facts.

### 8. Counterfactual Reality Branch Compatibility
- `Crowd.setRealityState(state)` and `LivingRomanWorld(..., realityMod)` accept optional counterfactual snapshots from `RealityEngine` (see `tiny-glade-counterfactual-realities`).
- When on canonical `'baseline'` (`state === null || state.isBaseline`), both MUST execute the exact unperturbed UTC-lockstep path with zero drift. When a counterfactual branch is active, scale active living headcount by `sqrt(populationRatio)`, apply spatial evacuation/sheltering/quarantine/defense behavior deterministically per lot condition, shutter damaged/quarantined shops, and propagate counterfactual price, wage, supply, and wealth multipliers without mutating baseline state.

## Mandatory Quality Gates

After any change to schedules, calendars, economy, social graphs, crowd kinematics, props, or world-clock sync, run **all three** checks sequentially and require exit code `0`:

```bash
# 1. Type safety (project + skill gate script with @/* paths) & strict zero-warning lint
pnpm exec tsc --noEmit
pnpm exec tsc -p .agents/skills/tiny-glade-living-city-society/scripts/tsconfig.json --noEmit
pnpm exec eslint <touched-files> --max-warnings=0

# 2. 7-Gate Living City Society Quality Audit (6 historical eras + lockstep + clustering + API)
bun .agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts

# 3. Core Rome simulation & interior/genealogy regression check
bun scripts/verify_rome_simulation.ts
```

Run heavy `bun` simulation scripts **sequentially** (never in parallel) to avoid CPU thrashing during 16,000-lot city builds.

### Gate Failure Remediation Map

| Failing Gate | Likely Root Cause | Required Fix |
|---|---|---|
| Gate 1 (Session Lockstep Drift > `1e-3 m`) | `arriveSec` depended on `route.totalLen`, shared RNG mutated, or patron not exact-solved before escort | Compute `arriveSec` purely from endpoint coords; use pure `hashUnit`; solve patron inside `ensureExactAgent` |
| Gate 2 (Year-Jump Divergence) | Logic branched on `prevYear` or skipped `rebuildFlowsForYear` / `livingWorld = null` | Rebuild flows, work, day plans, and `LivingRomanWorld` deterministically from `Math.round(year)` |
| Gate 3 (Era Anachronism) | Classical baths/coins/*annona*/*sportula* leaked into Iron Age (`< -625`) or post-`537` / Medieval (`>= 550`) | Gate baths to `-264..536`, *annona* to `-123..536`, barter to `< -625`, medieval factions/guilds to `>= 550` |
| Gate 4 (Calendar / *Mare Clausum* Flat) | `calendar` not passed to `buildDailyPlan` or `LivingRomanWorld`, or price/delivery multipliers bypassed | Propagate `calendar` through `scene.ts` → `crowd.ts` → `dayPlan.ts` & `livingWorld.ts` |
| Gate 5 (Economy / Inventory Static) | Chronological sort broken, stock cap clamped wrong, or *cena* consumption skipped | Sort all market actions by `(hour, actorIndex)` before stock simulation; verify `carryWindows` & *cena* cutoff |
| Gate 6 (Clustering / Speed / Props) | One-sided conversation cluster, escort circularity, or waypoint speed compression | Exclude `salutatio`/`escort` agents from `conversation` clusters; use `evalStamp`; clamp piazza leg length |
| Gate 7 (Interiors / API Rumor Leak) | Unnormalized stop gap or unsanitized raw user string echoed in `/api/rome/world-clock` | Pass all plans through `normalizeDayPlan`; map rumor topics through closed template classifier only |
