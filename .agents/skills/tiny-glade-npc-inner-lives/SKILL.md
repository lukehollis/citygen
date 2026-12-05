---
name: tiny-glade-npc-inner-lives
description: Design, build, and audit stochastic, non-drone NPC inner lives for Tiny Glade procedural historical cities — homeostatic drives (energy, hunger, social, curiosity), innate temperaments, Semi-Markov variable-duration micro-behaviors, O(1) spatial urban prop affordances (benches, thermopolia, taverns, fountains, stalls, noticeboards, shrines), multi-person turn-taking social circles, real sleeping/eating/sitting/dallying postures across GLB/R15/procedural rigs, and HUD/AI persona grounding. Use whenever creating or improving procedural city crowds, NPC routines, social clusters, hero citizen animations, or eliminating robotic point-to-point walking drones.
---

# Tiny Glade Stochastic NPC Inner Lives & Situated Behaviors

Turn procedural city crowds from mechanical point-to-point walking drones into living historical residents who possess innate temperaments, circadian & homeostatic drives, irregular variable-length rhythms, multi-person turn-taking conversations, real indoor sleep, street dining, bench resting/dozing, stall browsing, notice reading, water drawing, shrine devotion, and unhurried dallying — while preserving `< 1e-3 m` UTC lockstep across browser sessions, `0` wall/prop clipping, natural speeds (`<= 3.3 m/s`), and 60 FPS budgets.

## Core Architecture

Every city's behavioral layer plugs cleanly on top of the deterministic living-city stack (`tiny-glade-living-city-society`) and baked walkable surfaces (`tiny-glade-city-navmesh-and-grounding`):

```
Agent Identity (seed, role, body, lifeStage, status)
        │
        ▼
Innate Temperament Profile (npcBehavior.ts :: computeCitizenTemperament)
  ├── Archetype: gregarious | contemplative | restless | epicurean | diligent | devout | watchful | playful
  └── Traits [0..1]: sociability, curiosity, diligence, appetite, stamina, piety, paceFactor
        │
        ▼
Circadian & Homeostatic Drives (npcBehavior.ts :: evaluateInnerDrives)
  ├── Energy (circadian + hot meridies siesta trough + 12h shift for nightWork)
  ├── Hunger (sawtooth around period meal hours; drops on eating_meal / snacking / drinking_tavern)
  ├── Social & Curiosity + Mood (10 moods) + Era-Authentic Inner Thought
        │
        ▼
Spatial Urban Affordance Index (npcBehavior.ts :: UrbanAffordanceIndex)
  └── Indexes real city.props (seat, dining, water, stall, notice, shrine) into 32 m cells
      with verified walkable slots (`walkSurface.isClearPoint(..., 0.34, 0.78)`) — ZERO rebake needed
        │
        ▼
Semi-Markov Renewal Micro-Episodes (npcBehavior.ts :: unrollStochasticEpisodes)
  ├── Phase A Transit: endpoint-pure arriveSec + occasional mid-route dallying pauses
  ├── 3–5 Person Turn-Taking Social Circles (livingWorld.ts :: SocialCircleCluster)
  │     └── gossip rings, Forum orators + cheering listeners, tavern tables, children's games
  ├── Phase B Outdoor: C0-continuous approach → situated prop activity → smooth rejoin
  └── Phase B Indoor: horizontal reclining sleep, seated dining, craft work, prayer, study
        │
        ▼
Multi-Tier Visual Expression & Grounding
  ├── GLB Instanced Crowd (crowd.ts): all 5 clips (Walk/Idle/Sit/Cheer/Talk) + reclining sleep + bread/cup props
  ├── R15 Hero Citizens (romanCharacterRig.ts): sit_rest, eat_drink, sleep_recline, pray_offering, loiter_gaze, cheer_react
  └── HUD Inspector, Walk-Mode Street Sight (WorldMarks.tsx), Street Dialogue & AI Persona Facts
```

Read both focused references before authoring or modifying NPC behaviors in any new historical city:
- Mathematical design, Semi-Markov renewal chains, prop affordance slot geometry, and posture mapping: [references/stochastic_behavior_architecture.md](references/stochastic_behavior_architecture.md)
- Anti-drone failure modes, temporal history-rewrite traps, velocity-spike traps, and hero-treadmill fixes: [references/anti_drone_patterns_and_pitfalls.md](references/anti_drone_patterns_and_pitfalls.md)

## Non-Negotiable Engineering & Design Contracts

### 1. Zero Drone Loops (Never Ping-Pong or Metronome-Sync a Crowd)
- **Ban fixed-period plaza metronomes** (e.g., identical `14 s` cycles for every citizen). Draw episode durations from skewed stochastic hash distributions (`8..48 s`, varying by episode type and `temperament`) via `unrollStochasticEpisodes()`.
- **Ban single-edge street ping-pong treadmills** (`A → B → A → B` forever with instant `180°` flips). Branch across connected neighborhood street edges (`<= 2` hops from `stop.node`), step smoothly off the sidewalk to real nearby urban furniture during situated episodes, and ease turns with `lerpAngle()` + `smoothstep01()`.
- **Ban mid-stop indoor/outdoor popping** (re-rolling `isOutdoors` every 75 s makes NPCs materialize in pathways out of thin air). Keep `isOutdoors` steady per `(agentSeed, calendarDayIndex, stopIndex)`.
- **Keep daytime outdoor walking balanced, never monolithic:** target `~50–68%` active outdoor walking during peak daytime (keeping plazas and boulevards lively) alongside `>= 30%` rich situated outdoor behaviors (sitting/resting, eating/drinking, 2–5 person social interactions, stall browsing, notice reading, water drawing, praying, dallying, and play).

### 2. Stochasticity WITH Bit-Exact UTC Lockstep (`max Δpos < 1e-3 m`)
- **Never** use `Math.random()`, `Date.now()`, or `dt`-accumulated position/state machines for crowd citizens.
- **Vary day-to-day life deterministically** by mixing `calendarDayIndex` into secondary daily whim rolls (`dayPlan.ts` secondary `whimRng`, social circle formation in `livingWorld.ts`, and `unrollStochasticEpisodes()` seeds) so Day 0 vs. Day 1 differs measurably (`>= 20%` of citizens in different micro-behaviors/spots) while two browser sessions sharing the same UTC timestamp stay `0.000000 m` identical.
- **Prevent temporal history-rewriting & stale episode-cache teleports:** ALWAYS pass a stop-invariant anchor hour (`stopAnchorHour = (stop.from + stop.to) * 0.5`) into `unrollStochasticEpisodes()` so earlier episode transitions in the renewal chain NEVER flip mid-stop as `hour` ticks forward! Always clear `a.plazaEpCache` / `a.streetEpCache` in `refreshDemographics()`, key `plazaEpCache` by `(stop.from, stop.to, temperament, prevEp.episodeSeed)`, and disable 6-frame off-camera staggering on clock jumps (`hourJump > 0.02 h`) so multi-session lockstep stays `0.000000 m`. Use live `hour` only for continuous homeostatic drives & mood inside `syncInnerLife()`.
- **Preserve endpoint-pure `arriveSec`:** Even when adding mid-route dallying pauses during Phase A commutes, keep `arriveSec` strictly a function of straight-line endpoint distance (never `route.totalLen`) and clamp active walking speed `<= vBrisk` (`<= 2.25 m/s`).

### 3. Guaranteed `C^0` Trajectory Continuity & Prop-Slot Clearance
- **Walk up to furniture; never snap-teleport onto it.**
  - On open plazas, chain continuous waypoints `P_0 → P_1 → P_2 → ...` verified end-to-end with `walkSurface.isSegmentClear(..., 0.55, 0.34, 0.75)`.
  - On street stops, step smoothly from the current street node `curBase → propSpot → curBase` (walking out during the first `<= 24%` of the episode, performing the situated behavior, and walking cleanly back during the final `<= 24%`).
- **Sit/stand adjacent to solid props, NEVER inside their `PROP_COLLIDERS` footprint.**
  - Compute every interaction slot outside `PROP_COLLIDERS` (`frontDist >= d*0.5*scale + 0.54` or `r*scale + 0.56`), respect `PROP_KINDS[kind].yaw` (such as `Math.PI` on `exedra-bench`, `thermopolium-counter`, `tavern-cluster`), and validate EVERY slot with `walkSurface.isClearPoint(x, z, year, 0.34, 0.78)` so `ws.sample(x, z).walkable === true` (`<= 0.5%` blocked citywide, `0` in Saepta Julia).

### 4. Multi-Person Turn-Taking Social Circles (`3–5` Citizens)
- Complement 2-person `conversation` pairs with deterministic `3–5` person `SocialCircleCluster` rings (`gossip`, `orator`, `tavern`, `games`):
  - Validate ALL member slots simultaneously via `walkSurface.isClearPoint` before activating the circle (zero partial/ghost circles).
  - Animate **turn-taking** (`turnSlot = floor(clockSec / 7.2 + ringSeed) % nMembers`): only the active speaker gestures in `Talk`, listeners face the speaker/center in `Idle` or `Sit`, and periodic reactions play `Cheer` (applause, laughter, knucklebones wins).
  - Enforce restrained night lanterns: at most `slotIndex === 0` (`<= 9%`) may hold a lantern in a circle; sitting, dozing, sleeping, and dining citizens set handheld lanterns down (`0` double-lantern groups).

### 5. Expressive Visual Postures Across All 3 Character Tiers
- **GLB Instanced Crowd (`crowd.ts :: drawCharacters`):** Use ALL 5 baked animation clips (`Walk`, `Idle`, `Sit`, `Cheer`, `Talk`):
  - Scale `Walk` clip FPS by actual `a.moveSpeed / WALK_SPEED` (zero ice-skating).
  - Render indoor `sleeping` agents **horizontally reclined** (`rotX = -Math.PI/2`, `y = footY + 0.30 * scale`, slow breathing `fps = 6`) so night cutaways show people actually sleeping instead of standing upright!
  - Render outdoor `dozing` agents seated (`Sit`, slow `fps = 8`, slight forward pitch `+0.14 rad`) **ONLY when genuinely anchored to a real `seatOutward === true` bench/exedra/planter/curb prop** — NEVER allow outdoor `sitting_resting`, `dozing`, or open-plaza `games` social circles to enter `posture = 'sit'` on bare flagstones without a bench (`seatOutward === false` degrades cleanly to standing `people_watching`/`dallying`/`idle`).
  - Add compact instanced `'bread'` and `'cup'` held props (normalized via `toNonIndexed()` before `mergeGeometries`, zero draw-call bloat, `0` wine cups for children).
- **R15 Hero Citizens (`romanCharacterRig.ts` + App hero loop):**
  - **NEVER** assign `"walk"` or `"carry_walk"` as a stationary fallback animation (`hc.anim`) — that makes stopped hero citizens walk in place like treadmill drones!
  - Implement and map dedicated daily-life poses respecting hard biomechanical clamps (`knee >= 0`, `elbow <= 0`): `sit_rest`, `eat_drink`, `sleep_recline`, `pray_offering`, `loiter_gaze`, `cheer_react`, plus contextual Look-At IK (`lookYaw`, `lookPitch`) and passing-player eye contact / familiar waves.
- **Era Fidelity in Thoughts & Affordances:** Adapt every inner thought, food item, tavern/shrine reference, and prop category to the city's culture and historical period (e.g., Iron Age spelt porridge & hearth-stones with zero coins/taverns/noticeboards; Classical *thermopolia* & *album* edicts; Medieval *osterie*, guild ordinances & *rioni*).

### 6. Surface Inner Lives to the Player & AI Personas
- Expose `innerLife` (`temperament`, `mood`, `behavior`, `posture`, `thought`, `energy`, `hunger`, `social`, `curiosity`, `anchorKind`, `circleSize`) through `crowd.agentInfo(i)` and `MusedCitySelection`.
- Display the citizen's live mood, temperament, inner thought, and drive bars in the person inspector, show concise live behavior tags on walk-mode street sight (`WorldMarks.tsx`), weave live thoughts into street dialogue (`dialogue.ts`), and pass real inner state into AI persona prompts (`buildTalkPersona`) — zero fabricated/mock facts.

## Adapting to a New Historical City

When building a new city (Athens, Kyoto, Venice, Baghdad, Tenochtitlan, London, etc.):
1. Reuse `npcBehavior.ts` directly (`computeCitizenTemperament`, `evaluateInnerDrives`, `UrbanAffordanceIndex`, `unrollStochasticEpisodes`, `postureForBehavior`).
2. Add your culture's interactive street furniture kinds to `PROP_AFFORDANCE_SPECS` (e.g., teahouses/torii/lantern-benches for Kyoto, canal bollards/osterie/wells for Venice, caravanserai fountains/tea carpets for Baghdad) with exact `frontDist`, `spreadX`, `yawOffset`, and `seatOutward` matching `PROP_COLLIDERS`.
3. Add period-accurate meal times, foods, drinks, and inner thoughts in `describeMicroBehavior()` gated cleanly by era/culture.
4. Run the reusable automated behavioral gate below (`--city <slug>`).

## Mandatory Verification Gate

Run sequentially (exit code `0` required) after any change to `npcBehavior.ts`, `crowd.ts`, `livingWorld.ts`, `dayPlan.ts`, `romanCharacterRig.ts`, or hero/inspector bindings:

```bash
# 1. Type-check (root + skill tsconfigs) & zero-warning ESLint
pnpm exec tsc --noEmit
pnpm exec tsc -p .agents/skills/tiny-glade-npc-inner-lives/scripts/tsconfig.json --noEmit
pnpm exec tsc -p .agents/skills/tiny-glade-living-city-society/scripts/tsconfig.json --noEmit
pnpm exec eslint <touched-files> --max-warnings=0

# 2. Dedicated Stochastic Inner-Life, Anti-Drone, Circadian & Social Circle Audit
bun .agents/skills/tiny-glade-npc-inner-lives/scripts/audit_npc_inner_lives.ts --city rome

# 3. Full living-city, lockstep, grounding & rig regressions (run sequentially!)
bun .agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts
bun scripts/verify_rome_network_sync.ts
bun scripts/verify_rome_simulation.ts
bun scripts/verify_combat_system.ts
bun .agents/skills/tiny-glade-city-navmesh-and-grounding/scripts/audit_baked_npc_grounding.ts
```

### Failure Remediation Map

| Failing Check | Likely Root Cause | Required Fix |
|---|---|---|
| Velocity spike `> 3.3 m/s` on continuous step audit | `unrollStochasticEpisodes()` received live `hour` instead of stop-invariant `stopAnchorHour`, rewriting past episodes mid-stop | Anchor episode unrolling at `(stop.from + stop.to) * 0.5`; use live `hour` only for continuous `syncInnerLife()` drives |
| Standing night lantern share `> 14%` | Sitting, dozing, eating, or paused watchmen/carriers kept holding lanterns | Suppress lanterns when `sleeping`/`dozing`/`sitting_resting`/`eating_meal`/`drinking_tavern`; cut paused watchman/carrier lantern rates |
| NPCs clipping benches, counters, or fountains (`blocked > 0.5%`) | `PROP_AFFORDANCE_SPECS` `frontDist` fell inside `PROP_COLLIDERS` or omitted `yawOffset: Math.PI` | Ensure `frontDist >= colliderHalfDepth * scale + 0.54`, mirror `PROP_COLLIDERS` yaw, and gate every slot with `walkSurface.isClearPoint(..., 0.34, 0.78)` |
| Zero day-to-day stochastic variation (`day0 === day1`) | `calendarDayIndex` omitted from `dayPlan.ts` whim RNG or `unrollStochasticEpisodes()` seed | Salt secondary `whimRng`, circle ordering, and episode seeds with `calendarDayIndex` |
| Upright night sleepers or treadmill heroes | `drawCharacters()` ignored `posture === 'sleep'` or `HERO_ROLES` fell back to `"walk"` when stationary | Apply `-Math.PI/2` indoor sleep recline in `drawCharacters()`/`draw()` and map every `info.behavior` explicitly in the R15 hero loop |
| Poor behavior diversity (`> 80%` outdoor walking or `0` sitting/eating/circles) | Episode weights overly skewed to walking or `UrbanAffordanceIndex` empty | Balance Semi-Markov walk/situated transition weights (`~50–68%` daytime walk) and ensure `city.props` feeds `UrbanAffordanceIndex` |
