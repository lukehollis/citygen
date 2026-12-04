# Stochastic Behavior Architecture & Mathematical Reference

Exact algorithms powering realistic, non-drone NPC inner lives with bit-exact UTC lockstep and zero per-NPC network packets.

## 1. Temperament & Homeostatic Drive Equations

Every agent `i` has an immutable `CitizenTemperament` computed deterministically from `(seed, role, body, lifeStage, status, patrol)`:
- `sociability`, `curiosity`, `diligence`, `appetite`, `stamina`, `piety` in `[0, 1]`
- `paceFactor` in `[0.74, 1.18]` modulating base pedestrian pace `WALK_SPEED = 1.35 m/s`

Continuous homeostatic drives evolve purely from `(seed, year, calendarDayIndex, hour, temperament, calendar, stopActivity, isNightWork, behavior)`:
- **Biological clock shift:** `bioH = isNightWork ? (hour + 12) % 24 : hour` so night watchmen (*Vigiles*, *Triumviri Nocturni*) and *Lex Iulia* night freight carters genuinely feel alert at 02:00 and drowsy at 08:00.
- **Circadian Energy:** Recovers linearly across night sleep (`00:00–06:00`), peaks at morning (`~0.88`), dips during the Mediterranean afternoon *meridies* heat trough (`12:30–15:30`, scaled by `season === 'summer'` and `1.28 - stamina * 0.55`), and tapers into night (`21:30+`). Active `sleeping` / `dozing` / `sitting_resting` boosts instantaneous energy recovery.
- **Hunger Sawtooth:** Computes hours since the nearest preceding historical meal anchor (`6.6` *ientaculum*, `12.6` *prandium*, `19.6` *cena*), modulated by `appetite` and day-seeded jitter, and relieved (`* 0.42..0.55`) during active eating/snacking/meal stops.
- **Social & Curiosity:** Boosted during active 2–5 person clusters, baths, festivals (*Ludi*, *Nundinae*), and situated observing/browsing episodes; damped during solitary hauling or sleep.

## 2. Stop-Invariant Semi-Markov Renewal Chains

To guarantee **$C^0$ continuous trajectories** (zero mid-stop teleports or velocity spikes):
1. Fix the stop's behavioral anchor hour at `stopAnchorHour = (stop.from + stop.to) * 0.5`.
2. Compute `anchorDrives = evaluateInnerDrives(..., hour: stopAnchorHour)` once per stop evaluation.
3. Unroll episodes `k = 0, 1, 2, ...` with `epSeed = behHashU32(seed ^ (dayIndex * C), 1600 + stopIndex * 131 + k * 29)`:
   - Choose `behavior_k` from homeostatically weighted Markov candidates, applying `repeatDamp = 0.28` when `candidate === prevBehavior` so residents naturally alternate walking, resting, eating, browsing, and observing.
   - Sample skewed episode duration via `skew = 0.55 * u + 0.45 * u * u` (e.g., sitting `16..54 s`, eating `18..42 s`, dallying `8..22 s`, strolling `13..30 s`).
   - Stop when `sum(dur) > dwellSec` (typically `1..12` iterations per stop — `< 0.002 ms`).

## 3. Continuous Waypoint & Street-Step Kinematics

### Open Plazas (`evaluateStochasticPlazaLife`)
- Anchor `P_0` at `resolveWalkableOffset(poi.node)`.
- For each episode `k`, pick `P_{k+1}` within `maxStep <= min(12.5, strollSpeed * dur * frac)`:
  - Situated episode → query `UrbanAffordanceIndex.findSpotNear(P_k.x, P_k.z, ...)` verified by `walkSurface.isSegmentClear(P_k, spot, year, 0.55, 0.34, 0.75)`.
  - Walking episode → pick obstacle-cleared paving point inside `poi.r * 0.92`.
- During `elapsed < walkDur`: smoothly ease-in/ease-out (`smoothstep01`) along `P_k → P_{k+1}` and blend heading via `lerpAngle`.
- After arrival (`elapsed >= walkDur`): settle smoothly into prop/plaza heading with gentle organic gaze sway (`sin(sitTime * 0.52 + animPhase) * lookAmp`).

### Neighborhood Streets (`evaluateStochasticStreetLife`)
- Track `(curNode, prevNode, hopsFromAnchor)` across completed walking episodes (`hops <= 2`), steering back toward `stop.node` once 2 hops away so agents roam branching neighborhood corners instead of ping-ponging on one edge.
- For edges `<= 26 m`: walk smoothly `curNode → nextNode` and pause briefly at the corner glancing down the crossing lane.
- For situated street episodes (bench, thermopolium, tavern, fountain, well, stall, shrine, noticeboard):
  1. Walk smoothly from `curBase → propSpot` during `[0, walkOut]` (`walkOut <= 0.24 * dur`).
  2. Perform the situated behavior at `propSpot` during `[walkOut, dur - walkBack]`.
  3. Walk smoothly back `propSpot → curBase` during `[dur - walkBack, dur]`.
- Position at `t = 0` and `t = dur` equals `curBase` identically → **exact $C^0$ continuity across every episode transition**.

## 4. Urban Prop Affordance Slot Geometry

`UrbanAffordanceIndex` consumes `city.props` (stride-7 `Float32Array`: `[x, y, z, scale, rot, from, to]`), already unpacked from Schema v2 `era.bin`:
- **Oriented furniture (`bench`, `exedra-bench`, `pergola-exedra`, `thermopolium-counter`, `tavern-cluster`, `market-pavilion`, `stall-*`, `noticeboard-album`, etc.):**
  - `baseRot = prop.rot + spec.yawOffset` (matching `PROP_KINDS[kind].yaw`).
  - `frontD = max(spec.frontDist * scale, collider.d * 0.5 * scale + 0.54)`.
  - Rotate local slot `(lx, lz)` by Y-rotation `baseRot`:
    `sx = prop.x + lx * cos(baseRot) + lz * sin(baseRot)`
    `sz = prop.z - lx * sin(baseRot) + lz * cos(baseRot)`
  - Heading: `seatOutward ? atan2(outX, outZ) : atan2(-outX, -outZ)`.
- **Radial furniture (`plaza-fountain`, `fountain`, `well`, `votive-altar`, `shrine-compitum`, `statue-*`, `pigeon-flock`, `plaza-tree-planter`):**
  - `dist = max(spec.frontDist * scale, collider.r * scale + 0.56)`.
  - Test up to 6 deterministic radial angles around the perimeter via `walkSurface.isClearPoint(sx, sz, year, 0.34, 0.78)`.

## 5. Multi-Person Turn-Taking Social Circles

`LivingRomanWorld` groups `3..5` overlapping daytime citizens sharing `(stop.node, 1.5 h bucket)` into `SocialCircleCluster` (`gossip`, `orator`, `tavern`, `games`):
- Every member slot is validated simultaneously (`allClear`) before placing anyone.
- **Orator circles:** `slot 0` faces the semicircle (`slots 1..N`) in `Talk`; listeners face `slot 0` alternating `Idle` and periodic `Cheer` applause.
- **Gossip / tavern / games circles:** Evenly distributed ring (`r = 1.08..1.38 m`), rotating `turnSlot = floor(clockSec / 7.2 + ringSeed) % nMembers` so one member speaks while listeners face the active speaker and occasionally cheer/laugh or sip wine.

## 6. Three-Tier Posture & Animation Mapping

| `NpcPosture` | GLB Instanced Crowd (`drawCharacters`) | Procedural Fallback (`draw`) | R15 Hero Citizen (`romanCharacterRig.ts`) |
|---|---|---|---|
| `'walk'` | `Walk` (FPS scaled by `moveSpeed / WALK_SPEED`) | Speed-scaled limb swing | `walk` / `carry_walk` |
| `'sit'` | `Sit` (`fps = 18..26`, `yOff = -0.05 * s`) | Bent legs `-1.25 rad`, `yOff = -0.26 * s` | `sit_rest` |
| `'eat'` | `Talk`/`Idle` (`fps = 20`) + held `bread`/`cup` | Right arm raised `-1.15 rad` + held prop | `eat_drink` |
| `'sleep'` | Indoors: `Idle` `fps = 6`, `rotX = -PI/2`, `yOff = +0.30 * s`; Outdoors: `Sit` `fps = 8`, `rotX = +0.14` | Indoors: reclined horizontal; Outdoors: seated | `sleep_recline` |
| `'talk'` | `Talk` (`fps = 27..32`) | Conversational arm sway | `chat` |
| `'cheer'` | `Cheer` (`fps = 28`) | Both arms raised `-2.45 rad` | `cheer_react` |
| `'work'` | `Talk`/`Idle` (`fps = 22`) | Gesture/idle | `pray_offering` / `draw_water` / `inspect_tablet` / `loiter_gaze` |
| `'idle'` | `Idle` (`fps = 22..28`) | Neutral stance | `loiter_gaze` / `idle` |
