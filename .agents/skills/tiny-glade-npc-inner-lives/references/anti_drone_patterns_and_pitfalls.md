# Anti-Drone Patterns & Engineering Pitfalls

Every failure mode caught while upgrading procedural city crowds from walking drones to living citizens — and the exact rule that prevents each one.

## 1. The Temporal History-Rewrite Teleport Trap
- **Symptom:** Velocity gate reports rare `5–12 m/s` jumps mid-stop even though every individual walking leg is `<= 1.6 m/s`.
- **Root Cause:** Passing live `hour` (or live `energy`/`hunger` computed at live `hour`) into `unrollStochasticEpisodes()`. When `hour` crosses a subtle threshold (e.g., `energy` dropping from `0.521` to `0.519`), Markov weights for an *earlier* episode `k - 1` shift slightly, flipping its behavior and teleporting the starting anchor `P_k` of the current episode.
- **Fix:** Always evaluate episode-chain weights at the stop-invariant midpoint `stopAnchorHour = (stop.from + stop.to) * 0.5`. Evaluate live `hour` only in `syncInnerLife()` for smooth continuous drive bars and mood updates.

## 2. The Treadmill Hero Citizen Bug
- **Symptom:** Close-up high-detail R15 hero citizens (`RomeTinyGladeApp.tsx`) march in place with swinging arms and legs whenever the underlying crowd agent pauses to stand, sit, eat, or talk.
- **Root Cause:** `HERO_ROLES` defined fallback `anim: "walk"` / `"carry_walk"` and the hero loop did `info.walking ? "walk" : info.talking ? "chat" : hc.anim`.
- **Fix:** Never store `"walk"` or `"carry_walk"` as a stationary fallback on hero specs. Map every `info.behavior` explicitly (`sitting_resting -> sit_rest`, `eating_meal/snacking/drinking_tavern -> eat_drink`, `sleeping/dozing -> sleep_recline`, `praying -> pray_offering`, `cheering/playing_games -> cheer_react`, `reading_notice -> inspect_tablet`, `drawing_water -> draw_water`, `dallying/people_watching -> loiter_gaze`).

## 3. Sitting Inside Solid Bench / Fountain Colliders
- **Symptom:** `audit_baked_npc_grounding.ts` Check #7 or Gate 8 fails with `blocked > 0.5%` because seated or dining NPCs stand inside `PROP_COLLIDERS`.
- **Root Cause:** Placing a seated citizen at `prop.x, prop.z` or using `frontDist` smaller than `colliderHalfDepth * scale + 0.34 m`, or forgetting `yawOffset: Math.PI` on props baked facing `-Z` (`exedra-bench`, `pergola-exedra`, `thermopolium-counter`, `tavern-cluster`, `market-pavilion`).
- **Fix:** Compute every affordance slot strictly outside `PROP_COLLIDERS` (`+0.54 m` clearance margin), apply `PROP_KINDS[kind].yaw`, and require `walkSurface.isClearPoint(sx, sz, year, 0.34, 0.78)` before accepting any slot.

## 4. Standing Night-Lantern Inflation from Paused Watchmen & Diners
- **Symptom:** Gate 6C fails (`standing night plaza lantern share > 14%`) right after giving night-watchmen and night carters realistic pauses and rests.
- **Root Cause:** `carriedPropAt()` checked `isMilitaryRole()` and `flow >= 0` before checking whether the agent was walking or resting/sitting/eating, so paused watchmen and unloading porters kept holding lanterns while stationary.
- **Fix:** Suppress lanterns when `sleeping`, `dozing`, `sitting_resting`, `eating_meal`, or `drinking_tavern`; cut lantern probability when `!walking` for watchmen (`* 0.22`), retainers (`0.10`), and unloading carriers (`0.04`); and cap social circles to at most 1 lantern (`slotIndex === 0`).

## 5. Mid-Stop Pathway Popping (`dwellBlock` Re-Rolls)
- **Symptom:** Residents pop out of thin air onto street pathways and vanish back inside walls every 75 seconds.
- **Root Cause:** Re-rolling `isOutdoors` on `Math.floor(dwellSec / 75)`.
- **Fix:** Compute `isOutdoors` once per `(agentSeed, calendarDayIndex, stopIndex)` so residents enter/exit cleanly at stop transitions and stay continuously visible outdoors or indoors throughout each stop.

## 6. Synchronized Metronomes & Edge Ping-Pong
- **Symptom:** Every citizen in the Forum starts and stops walking on the same 14-second beat, and street residents pace back and forth across one single edge like wind-up toys.
- **Root Cause:** Constant `legPeriod = 14` and single deterministic 1-edge back-and-forth loop (`dwellSec % fullCycle`).
- **Fix:** Use skewed variable-duration episodes (`unrollStochasticEpisodes`), multi-hop connected neighbor branching (`<= 2` hops), smooth `lerpAngle()` turns, and smooth `smoothstep01()` ease-in/ease-out velocity envelopes.

## 7. Upright Sleeping Mannequins in Cutaways
- **Symptom:** Opening a residential house cutaway at 03:00 shows every Roman standing bolt upright in `Idle` inside their `cubiculum`.
- **Root Cause:** Indoor agents only toggled `talking` vs `Idle` without checking circadian sleep windows (`isSleep`, shifted 12 h for `nightWork`).
- **Fix:** Assign `behavior = 'sleeping'`, `posture = 'sleep'` during sleep windows and apply horizontal reclining transforms (`rotX = -Math.PI/2`, `yOff = +0.30 * scale`, slow breathing `fps = 6`) in both `drawCharacters()` and `draw()`.
