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
- Stochastic Semi-Markov inner lives, 3D urban furniture affordances, multi-person social circles, expressive GLB/R15 postures, and anti-drone quality gate: `tiny-glade-npc-inner-lives` (`.agents/skills/tiny-glade-npc-inner-lives/SKILL.md`)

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
- Every social edge (`patron`, `client`, `kin`, `collegium`, `coworker`, `neighbor`, `regular`, `friend`, `creditor`, `debtor`, `rival`) MUST be bidirectional and link only living (`!absent`) citizens, with zero self-edges, zero duplicate/clone names or shared `citizen.id`s across `linkPair()`, and zero fabricated/mock counterparties. Also ensure Latin `-ius` pluralization (`pluralGens`) strips `-ius` before appending `-ii` (`Ulpius` → `Ulpii`, never `Ulpiii`).
- Consume perishable food items acquired earlier in the day at evening *cena*.

### 6. Physical 3D Social Clustering, Natural Kinematics & Carried Props
- **Dawn *Salutatio* Queues:** Queue living clients outdoors in an arc facing their living patron's home doorway (`-509 .. 549 CE`).
- **Walking Escorts (*Adsectatores* / *Armigeri*):** 1–2 living retainers follow their walking elite patron via a **time-lagged path trail** (evaluating a cloned patron state `1.25 s` / `2.25 s` earlier with a slight clamped sidewalk `offset`) — **never** a rigid `-forward(patron.heading) * dist` lever arm, which whips sideways at `4.5+ m/s` and clips buildings on sharp corners or turnarounds. Guarantee single-pass patron evaluation via `evalStamp` and exact patron solving in `ensureExactAgent`.
- **Face-to-Face Conversations:** Symmetric outdoor encounter pairs stand `1.36 m` apart facing directly toward each other (`dot > 0.95`) in synchronized `Talk` animation. Validate BOTH partners' spots `(p1, p2)` simultaneously via `foundClear` (`isClearPoint(..., 0.34, 0.75)`) — **never** run `resolveWalkableOffset()` independently on each partner (which nudges them off-axis), spread independent pairs at popular hubs across `baseRad = 1.9..5.5 m` so neighboring conversations don't stand elbow-to-elbow, and fall through cleanly to regular scheduled behavior when no clear pair spot exists. Guard against one-sided ghosts when either partner is in `salutatio`, `escort`, or visitor engagement.
- **Natural Velocities & Baked Foot Grounding:** Keep outdoor walking speed strictly bounded (`<= 3.3 m/s`). Never compress distant waypoints into fixed short intervals, never flip sidewalk offsets at turnarounds, and keep `resolveWalkableOffset()` searching **strictly ascending** lateral offsets (`±0.55..±2.45 m`) + side-coherent compass fallbacks (`<= 2.5 m`) so obstacle avoidance never leaps `4 m` across a street (`3.95+ m/s`). Any velocity gate MUST also assert a non-trivial sample count (`comparedWalkers >= 20`) so a property mismatch never silently passes or fails with `0` comparisons. Derive canonical `a.y` deterministically from the baked `WalkSurfaceIndex.heightAt(x, z, year)` (never streamed camera-dependent meshes; keep close-up `groundDetail` cobble relief visual-only in `renderFootY`), restrict `OPEN_PLACES` strictly to open plazas/markets/harbors (never enclosed roofed buildings), and validate sidewalk offsets, piazza strolls, `salutatio` queues, and conversation pairs against `walkSurface` + `lots` (see `tiny-glade-city-navmesh-and-grounding`).
- **Instanced Carried Props, Child Scale & Restrained Night Lanterns:** Render `basket`, `amphora`, `scroll`, `sack`, and emissive `lantern` via 5 compact `InstancedMesh`es synced across both GLB and procedural crowds (`0` draw-call bloat). Scale child characters cleanly (`0.64×`), seat carried amphorae/sacks/baskets naturally on hands/shoulders without torso clipping, and place **military night lanterns in the left hand** so right-hand spears/gladii never collide. **Never hand torches/lanterns to everyone at night** (a flat `>= 50%` civilian roll creates an unrealistic torchlight mob around shrines, fora, and assemblies): gate `carriedPropAt()` strictly by role, social relation, posture (`walking`), era, and twilight depth — night-watch corps (*Triumviri Nocturni* / *Vigiles*) `45–60%`, escort retainers (*servi lanternarii*) `42–55%`, escorted elite patrons **`0%`** (their retainer carries the light), outdoor conversation pairs **at most 1 partner** (`side === -1` only, `<= 12%`, never both), supply carriers `7–15%` (preserving carried cargo), ordinary walking citizens `5%` early twilight / `11%` deep night (Iron Age `6%`), standing/gathering citizens `<= 3.5%`, and children **`0%`**. Enforce `nightLanterns >= 5`, deep-night outdoor share `<= 28%`, early-twilight share `<= 18%`, standing share `<= 14%`, `0` child lanterns, and `0` double-lantern conversation pairs in Gate 6C. Emit emissive light ONLY on the lantern's amber horn/glass core (never its bronze handle/hood) and expose active lantern world coordinates (`getActiveLanterns()`) to `CityNightGlowLayer` so carried lanterns cast delicate halos and spatially deduplicated warm ground pools. **Three.js merge invariant:** primitives such as `CylinderGeometry`/`BoxGeometry` (indexed) and `IcosahedronGeometry` (non-indexed) fail `mergeGeometries()` unless normalized first — always convert parts via `(g.index ? g.toNonIndexed() : g)`, throw loudly if `mergeGeometries` returns `null`, and dispose temporary sub-geometries.
- **Era-Authentic Military Corps, Governance & Fiscal Accounting (`economy.ts`, `society.ts`, `livingWorld.ts`, `dayPlan.ts`):** Model period-accurate urban garrisons (*Hill-Clan Levy* `< -625` → *Cohortes Praetoriae* / *Cohortes Urbanae* / *Equites Singulares* / *Cohortes Vigilum* / *Frumentarii* during Principate → *Limitanei & Aurelian Gate Garrison* + *Cohortes Urbanae* + *Vigiles* after Constantine's `312 CE` disbandment of the Praetorians → *Rione Militia & Papal Men-at-Arms* in Medieval Rome), period treasuries (*Hill-Clan Hearth Stock* / *Aerarium* / *Fiscus Caesaris & Aerarium Militare* / *Sacrae Largitiones* / *Camera Urbis*), customs (*Portoria*), *Annona* rations, military *stipendium*, and banking volume — never leak Praetorians past `312 CE` or classical treasuries/taxes into Iron Age or Medieval eras.

### 7. Lightweight Presence, Sanitized Rumors & Real AI Grounding
- Dynamic Next.js 16 API routes (`/api/rome/world-clock`) MUST call `await connection()` from `'next/server'`.
- Soft talk pauses (`engagedNpcs`) hold an outdoor NPC stationary while another visitor converses, then snap back cleanly on lease expiry.
- Shared district rumors MUST use bounded ring buffers (`<= 30` entries), short TTL pruning, and strict topic-template classification — **never** store or broadcast raw user text or PII.
- Ground AI resident conversations (`civs.mused.com`) strictly in real live simulation state: lifespan, genealogy, purse, inventory, living social circle, faction, *vicus*, calendar day, recent transactions/encounters, and active district rumors. Never inject fake or mock facts.

### 8. Counterfactual Reality Branch Compatibility
- `Crowd.setRealityState(state)` and `LivingRomanWorld(..., realityMod)` accept optional counterfactual snapshots from `RealityEngine` (see `tiny-glade-counterfactual-realities`).
- When on canonical `'baseline'` (`state === null || state.isBaseline`), both MUST execute the exact unperturbed UTC-lockstep path with zero drift. When a counterfactual branch is active, scale active living headcount by `sqrt(populationRatio)`, apply spatial evacuation/sheltering/quarantine/defense behavior deterministically per lot condition, shutter damaged/quarantined shops, and propagate counterfactual price, wage, supply, and wealth multipliers without mutating baseline state.

### 9. Daytime Street & Iconic Plaza Crowd Density (No Ghost-Town Walk Mode)
- A metropolis of 20,000+ buildings across 14–20 km² MUST NOT scatter only 1,000 uniform suburban agents with half hidden indoors — that leaves the Roman Forum, Palatine/Domus Tiberiana, Pantheon, Saepta Julia, and Colosseum deserted (`0–3` people) in walk mode!
- **Peak crowd sizing & `O(1)` far staggering:** Scale peak imperial crowds to `maxPeople >= 4200` (`count = min(maxPeople, round(sqrt(total) * 5.2))`) and stagger far-off-camera evaluation (`dist > ROUTE_SOLVE_RADIUS + 80 m`, non-priority, already positioned) across 6 frames so 4,000+ citizens run smoothly at 60 FPS with `0` lockstep drift.
- **Radially weighted urban core & citywide hub attraction:** Deterministically partition `this.homes` into inner (`r <= 650 m`: `~46%`), mid (`650..1200 m`: `~36%`), and outer (`> 1200 m`: `~18%`) density bands, and blend citywide iconic public hubs (`forum`, `palace`, `portico`, `round_temple`, `amphitheater`, `baths`, `market`, `basilica`) into every resident's `civic`, `leisure`, `worship`, and `patrol` place lists so residents from every *regio* visibly walk through major monuments and boulevards.
- **High daytime outdoor visibility, connected multi-edge strolls & zero wall/prop clipping:** Keep daytime `OUTDOOR_SHARE_BY_ACTIVITY` genuinely lively (`>= 62%` daytime outdoor, `>= 50%` actively walking outdoors while preserving nighttime indoor sleep `0.04` and cutaway room occupants), chain deterministic 2-edge connected street strolls (`d0 <= 36 m`, pauses `<= 3.5 s`), snap all shops & flows via `connectedNodeFinder`, never crow-flies `lerpNodes()` through walls when A* returns `null`, and enforce `0.34 m` body clearance in `resolveWalkableOffset`, `evaluateOpenPiazzaStroll` (`0.55 m` segment march), `salutatio`, and conversation clusters (Gate 8 enforces `<= 1.0%` blocked outdoor citizens citywide and `0` blocked inside Saepta Julia).

### 10. Non-Blocking UI Queries & Cohort Data Hygiene
- **Zero synchronous A* inside UI queries (`crowd.ts` `agentSummary`):** People > Residents drawer tab switching (`Residents` / `Other ages` / `Named`) and resident-inspector lookups MUST remain strictly `O(1)` read-only over cached/current agent state — **never** trigger synchronous A* pathfinding inside `agentSummary()`, which stalls the browser main thread for multiple seconds when switching tabs.
- **Cohort JSON hygiene (`scripts/build_rome_population.py`, `public/worlds/cities/population/cohorts/*.json`):** Never truncate occupation or role strings by naive fixed-length character slicing (which emitted `"fire-watc"` in AD 80 cohort data), never repeat room or location copy inside resident list rows, and deduplicate displayed citizen names across cohorts.

## Mandatory Quality Gates

After any change to schedules, calendars, economy, social graphs, crowd kinematics, props, or world-clock sync, run **all three** checks sequentially and require exit code `0`:

```bash
# 1. Type safety (project + skill gate script with @/* paths) & strict zero-warning lint
pnpm exec tsc --noEmit
pnpm exec tsc -p .agents/skills/tiny-glade-living-city-society/scripts/tsconfig.json --noEmit
pnpm exec eslint <touched-files> --max-warnings=0

# 2. 8-Gate Living City Society Quality Audit (6 historical eras + lockstep + clustering + API + daytime street/hub crowd density)
bun .agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts

# 2b. 7-Check Stochastic NPC Inner Lives & Anti-Drone Audit (see tiny-glade-npc-inner-lives)
bun .agents/skills/tiny-glade-npc-inner-lives/scripts/audit_npc_inner_lives.ts --city rome

# 3. Core Rome simulation & interior/genealogy regression check
bun scripts/verify_rome_simulation.ts
```

Run heavy `bun` simulation scripts **sequentially** (never in parallel) to avoid CPU thrashing during 16,000-lot city builds.

### Gate Failure Remediation Map

| Failing Gate | Likely Root Cause | Required Fix |
|---|---|---|
| Gate 1 (Session Lockstep Drift > `1e-3 m`) | `arriveSec` depended on `route.totalLen`, shared RNG mutated, or patron not exact-solved before escort | Compute `arriveSec` purely from endpoint coords; use pure `hashUnit`; solve patron inside `ensureExactAgent` |
| Gate 2 (Year-Jump Divergence) | Logic branched on `prevYear`, skipped `rebuildFlowsForYear` / `livingWorld = null`, or `setSociety(soc, yr)` updated `this.year`/`planYear` before `setYear(yr, share)` could recompute `a.absent` | Rebuild flows, work, day plans, and `LivingRomanWorld` deterministically from `Math.round(year)` AND call `syncAbsentState(yr, share)` in BOTH `setSociety()` and `setYear()` so expired-home agents never stay ghost-alive on same-era jumps |
| Gate 3 (Era Anachronism) | Classical baths/coins/*annona*/*sportula* leaked into Iron Age (`< -625`) or post-`537` / Medieval (`>= 550`) | Gate baths to `-264..536`, *annona* to `-123..536`, barter to `< -625`, medieval factions/guilds to `>= 550` |
| Gate 4 (Calendar / *Mare Clausum* Flat) | `calendar` not passed to `buildDailyPlan` or `LivingRomanWorld`, or price/delivery multipliers bypassed | Propagate `calendar` through `scene.ts` → `crowd.ts` → `dayPlan.ts` & `livingWorld.ts` |
| Gate 5 (Economy / Inventory Static) | Chronological sort broken, stock cap clamped wrong, or *cena* consumption skipped | Sort all market actions by `(hour, actorIndex)` before stock simulation; verify `carryWindows` & *cena* cutoff |
| Gate 6 (Clustering / Speed / Props / Night Lanterns) | One-sided conversation cluster, escort circularity, waypoint speed compression, or flat high night-lantern rate creating a torchlight mob / child lanterns / double-lantern pairs | Exclude `salutatio`/`escort` agents from `conversation` clusters; use `evalStamp`; clamp piazza leg length & guard multi-edge stroll corners (`d0 <= 36 m`); gate `carriedPropAt()` by role/posture/twilight (`<= 18%` twilight, `<= 28%` deep night, `<= 14%` standing, `0` children, `0` escorted patrons, max 1 per conversation pair) |
| Gate 7 (Interiors / API Rumor Leak) | Unnormalized stop gap or unsanitized raw user string echoed in `/api/rome/world-clock` | Pass all plans through `normalizeDayPlan`; map rumor topics through closed template classifier only |
| Gate 8 (Deserted Streets / Plazas or NPCs Clipping Walls/Props) | Low `maxPeople`, uniform outer-suburb home sampling, low `OUTDOOR_SHARE_BY_ACTIVITY`, disconnected `compSize = 1` POIs/shops, `lerpNodes()` wall-flying, or props/balustrades missing from `WalkSurfaceIndex` | Keep peak `maxPeople >= 4200`, radially weighted home bands (`46/36/18`), citywide hub POI attraction, daytime outdoor share `>= 62%` (`>= 50%` walking), `connectedNodeFinder`, zero `lerpNodes()` fallback, and baked `PROP_COLLIDERS` + substantial `detail` walls (`<= 1.0%` blocked outdoor citizens, `0` in Saepta) |
