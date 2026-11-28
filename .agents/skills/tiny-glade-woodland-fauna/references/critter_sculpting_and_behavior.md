# Tiny Glade Critter Sculpting, Mochi Normals, 4-Phase Rabbit Biomechanics & Stochastic Behavior Reference

Deep technical reference for sculpting, shading, raycast-anchoring, and animating **Tier 1** *Tiny Glade*-style procedural woodland critters (`4–30 cm`: doves, songbirds, soaring flocks, 4-phase A* cottontail rabbits, Frenet-tail red squirrels, 4-wing butterflies, and figure-8 apiarium honeybees) in Three.js.

> **Two-Tier Animal Architecture Note:** Use the welded mochi-lobe manifold recipes below **exclusively for petite `4–30 cm` woodland critters and insects**. For **Tier 2** articulated farmstead quadrupeds & poultry (`horses`, `bulls/cows/oxen`, `calves`, `sheep`, `goats`, `pigs`, `chickens`, `ducks`, `geese`, `dogs`), **never** assemble bodies from primitive spheres/cylinders — see [farm_livestock_glb_and_waterfowl.md](./farm_livestock_glb_and_waterfowl.md) for `GLTFLoader` + `SkeletonUtils.clone` + single shared atlas + matte gouache `onBeforeCompile` + `uWaterClipY` submersion clipping!

---

## 1. Closed Manifold Lobe Sculpting & 52% "Felted Mochi" Centroid Normals

### Why Standard `IcosahedronGeometry` Fails on Stylized Critters
In Three.js, `IcosahedronGeometry` / `PolyhedronGeometry` emits non-indexed triangles (`index === null`), causing `computeVertexNormals()` to produce flat-faceted normals, while `SphereGeometry` splits vertices along the `u = 0 / 1` UV seam. Furthermore, unioning separate head, cheek, rump, and body spheres creates sharp `V`-creases where lobes intersect.

### `buildSmoothLobe(spec, bodyCore)` Solution
1. **Topologically Closed Welded Grid (`12–20` subdivisions per lobe):**
   - Emit `1` north pole vertex `(0, +1, 0)`, `(vSegs - 1) * uSegs` interior ring vertices wrapping modulo `uSegs` with **zero seam duplication**, and `1` south pole vertex `(0, -1, 0)`.
   - Deform `(nx, ny, nz)` analytically (pear-rump expansion, breast puff, V-splayed cupped spoon ears, swept crescent primary feathers, single-manifold `20×22` Frenet S-curved squirrel tail plumes) and call `computeVertexNormals()`.
2. **52% Outward Centroid Normal Blend ("Felted Mochi" Look):**
   - For each vertex `p`, blend its smooth lobe normal `N_lobe` toward the unified outward vector from the critter's `bodyCore`:
     ```ts
     coreN.set(p.x - bodyCore.x, (p.y - bodyCore.y) * 1.15, p.z - bodyCore.z).normalize();
     lobeN.lerp(coreN, spec.mochiBlend ?? 0.52).normalize();
     ```
   - Where the head overlaps the puffy breast or haunches meet the rump, both surfaces share the same `coreN`, erasing intersection seams so the critter reads as **one continuous felted/carved figurine** (set `mochiBlend = 0.0` on `#22191c` bead eyes so eye highlights stay crisp).

---

## 2. Vertex Attribute Contract & GPU `aPartId` Articulation (Including Rabbit Spine & 2-Joint Hind-Limb GLSL)

Every merged critter `BufferGeometry` carries:
- **`aPartColor` (`vec3`):** Linear RGB sculpted gouache vertex color (warm `#f5ecdd` cream bellies, `#22191c` dark bead eyes, `#e4a59e` dusty-rose inner rabbit ears, `#e38b39` orange-ochre beaks, `#4e3d36` stubby tucked paws).
- **`aCoatMask` (`vec2`):** `[coatWeight, accentWeight]` keeping eyes, beaks, noses, and paws locked to `aPartColor` (`0.0`) while blending dorsal coats and robin/chaffinch breast bibs with per-instance `aCoatColor` and `aAccentColor`.
- **`aPartId` (`float`):**
  - `0.0`: Plump body (and tucked paws on birds/squirrels). On rabbits (`isRabbit`), `PART_BODY` stretches longitudinally **`+44%`**, slims vertically **`-25%`** / laterally **`-15%`**, and bows upward **`+2.6 cm`** in a dorsal spine arch (`hopOpen`) with exact inverse-transpose Jacobian normal correction:
    ```glsl
    float rawStretch = aAnimB.z;
    float hopOpen = clamp((rawStretch - 0.035) / 0.965, 0.0, 1.0);
    float sq = rawStretch > 0.035 ? 0.0 : clamp(rawStretch, -0.22, 0.035);
    p.y *= (1.0 + sq);
    p.xz *= (1.0 - sq * 0.52);

    if (pid < 0.5 && hopOpen > 0.001) {
      float zRel = p.z + 0.010;
      float zStretch = 1.0 + 0.44 * hopOpen;
      float ySlim = 1.0 - 0.25 * hopOpen;
      float xSlim = 1.0 - 0.15 * hopOpen;
      p.z = -0.010 + zRel * zStretch;
      p.y = 0.084 + (p.y - 0.084) * ySlim;
      p.x *= xSlim;

      float archU = clamp((p.z + 0.16) / 0.32, 0.0, 1.0);
      float archLift = sin(archU * 3.14159265) * 0.026 * hopOpen;
      float dArchDz = cos(archU * 3.14159265) * (3.14159265 / 0.32) * 0.026 * hopOpen;
      p.y += archLift;
      // Exact inverse-transpose Jacobian normal correction for non-uniform stretch + arch!
      n = normalize(vec3(n.x / xSlim, n.y / ySlim, n.z / zStretch - (n.y / ySlim) * dArchDz));
    }
    ```
  - `1.0`: Head, cheeks, beak, & bead eyes (rotates around `HEAD_PIVOT`; on rabbits, shifts forward `+5.2 cm` and upward `+1.2 cm` via `vec3(0.0, 0.012 * hopOpen, 0.052 * hopOpen)` so the stretched neck stays 100% welded to the chest).
  - `2.0`: Rabbit long spoon ears / squirrel pointed ear-tufts (rotates around `EAR_PIVOT_L/R` for independent asymmetric twitch + `tgRotX(-earLayBack)` backward sweep on rabbits, **then** inherits `HEAD_PIVOT` rotation + neck shift so ears never detach from the skull!).
  - `3.0`: Left bird wing (`x < -0.022`, hinges around `WING_PIVOT_L` with outer-tip flex `1.0 + 0.28 * spanFrac`) **OR** articulated **rabbit forelegs + dark `#4e3d36` forepaws** (tucked under the chest at rest; elongates `+24%` and swings forward `tgRotX(-foreReach)` around `SHOULDER_PIVOT = (0, 0.072, 0.056)` during leaps, and lifts cleanly with `haunchWeight = 1.0` during upright `lookout`!).
  - `4.0`: Right bird wing (`x > +0.022`, hinges around `WING_PIVOT_R`) **OR** articulated **rabbit hind drumsticks, lower shanks, and long `#4e3d36` hind feet** (2-joint kinematics: lower foot plantarflexes around `ANKLE_PIVOT = (0, 0.016, -0.054)` via `tgRotX(+ankleExt)` before the entire leg elongates `+28%` and kicks backward `tgRotX(+hindKick)` around `HIP_PIVOT = (0, 0.068, -0.048)`, then reverses to `-0.48 rad` forward gather beneath the belly before landing!).
  - `5.0`: Fanned bird tail / rabbit cotton-puff (shifts back `-5.2 cm` with `hopOpen`) / **single-lobe `20×22` Frenet-swept S-curve squirrel brush** (`flex = 0.35 + 0.65 * clamp(dist / TAIL_LEN, 0, 1)` around `TAIL_PIVOT`). Never stack 3 separate ellipsoids for a squirrel tail (their `sin(theta) = 0` poles pinch into 3 snowman beads); sweep one continuous manifold with `pow(sinT, 0.72)` orthogonal to `(0, dy/ds, dz/ds)` using orientation-preserving binormal `(0, -tz, ty)`.
- **GLSL `tgRotX(a)` Sign Convention Verification:** Column-major `mat3(1,0,0, 0,c,s, 0,-s,c)` computes `y' = c*dy - s*dz`, `z' = s*dy + c*dz` (right-handed rotation around `+X`, facing `+Z`):
  - Hanging limbs (`dy = p.y - pivot.y < 0`): `tgRotX(-foreReach)` (`a < 0`) swings forepaws **forward (`+Z`)**; `tgRotX(+hindKick)` (`a > 0`) kicks hind legs **backward (`-Z`)**.
  - Upright ears (`dy > 0`): `tgRotX(-earLayBack)` (`a < 0`) sweeps ears **backward (`-Z`)** along the neck.
  - Three.js `dummy.rotation.set(bodyPitch, yaw, 0, "YXZ")`: `bodyPitch < 0` (`-0.40 rad`) pitches the nose **up (`+Y`)** on launch; `bodyPitch > 0` (`+0.30 rad`) pitches the nose **down (`-Y`)** into front-paw touchdown.
- **Haunch Upright Pitch (`aAnimB.w`, Strictly `pid < 4.5`):** Smoothly rotates upper torso around `HAUNCH_PIVOT` while counter-leveling `HEAD_PIVOT` (`+0.58 * haunchPitch`) so upright lookout rabbits (`0.52 rad`, with hind feet `pid = 4.0, p.y <= 0.022` planted on the ground and forepaws `pid = 3.0` lifted against the chest!) and poised squirrels (`0.54 rad`) sit cleanly on their hind haunches. **Crucial:** Always guard `mHaunch` with `pid < 4.5` so `PART_TAIL` is never sheared or driven into the floor when `haunchPitch > 0`!
- **Shadow Sync (`customDepthMaterial`):** Inject the identical `tgArticulateCritter` function into `MeshDepthMaterial` (`RGBADepthPacking`) and assign `inst.customDepthMaterial` so flapping wings, stretched mid-air bounding bunnies with kicked-out hind legs, and upright squirrels cast matching animated shadows.

---

## 3. Painterly Gouache Critter Shader & Soft Contact-Shadow Discs

### Critter `MeshStandardMaterial` (`roughness = 0.88`, `metalness = 0.0`)
1. **Gouache Brush Micro-Dabs:** Modulate coat zones (`vCoatMask.x + vCoatMask.y > 0.04`) by `0.94 + 0.12 * fbm3D(localPos * 46.0)` so coats feel hand-painted rather than flat plastic.
2. **Warm Plum Underside Contact Tint (`#3b263e`):** Darken lower paws (`localPos.y < 0.078 m`) and downward normals (`-worldNormal.y`) toward `#3b263e`.
3. **Wrapped Gouache Diffuse + Golden Rim Fuzz:** Blend `46%` soft wrapped lighting (`ndl = clamp(dot(N, L) * 0.52 + 0.48, 0.0, 1.0)`) to eliminate harsh CG shadow terminators, add `pow(1.0 - abs(dot(N, V)), 2.1) * uSunColor * 0.28`, and output `gl_FragColor.a = 0.85` (participating in post-process Contact AO).

### Soft Elliptical Ground-Contact Puddle Shadows (`+2 cm`)
Instantiate horizontal `PlaneGeometry(1, 1)` discs at `groundY + 0.02 m` beneath grounded rabbits, cobble-pecking birds, and horizontal squirrels with radial falloff `pow(1.0 - dot(uv, uv), 1.85)` in `#2c1c30` plum-umber (`depthWrite: false`, `polygonOffset: true`), elongating rabbit shadow Z-scale by `1.0 + 0.36 * hopOpen` and attenuating strength by `0.48 * max(0.24, 1.0 - hopY * 2.8)` during mid-air bounds.

---

## 4. 3D 4-Wing Sunlit Butterflies & Figure-8 Apiarium Honeybees

### 4.1 3D 4-Wing Sunlit Translucent Butterflies (`createButterflyGeometry`)
- **Geometry (`~9–12 cm` wingspan, Uncrowded `~20–26` Count):** Slender 6-triangle dark velvet body (`aWingSide = 0.0`) flanked by left (`-1.0`) and right (`+1.0`) rounded 5-triangle forewings (`span = 5.6 cm`, arched forward `+3.6 cm`) + smaller rounded 4-triangle hindwings (`span = 4.0 cm`, tucked behind to `-3.3 cm`), with `vWingUv.y = 1.0` around the outer wing rim for warm russet-plum scalloped margins.
- **Smooth Non-Aliasing Wingbeats & Jitter-Free Tangents:** Drive wingbeats at **`3.6–5.1 Hz`** (`~12–17 frames/cycle` at `60 fps` — avoiding `9–12 Hz` stroboscopic aliasing!) between `0.24 rad` and `1.12 rad`, blended continuously via `smoothstep(0.28, 0.68, glideGate)` into serene open-wing glides (`0.34 rad`). Keep wingbeat vertical bob **outside** `evalButterflyPos`, sample `±0.12s` path tangents on slow `0.24–0.46 rad/s` Lissajous curves, and damp `bf.yaw` (`dt * 4.2`) so pitch and heading never snap or jitter.
- **Backlit Sunbeam Translucency:** Two-sided diffuse (`0.55 + 0.45 * abs(dot(N, L))`) + forward-scattered sun glow `wingBase * uSunColor * (0.20 + 0.46 * backSun * membraneTrans)`, soft-clamped at `vec3(0.88)` with `gl_FragColor.a = 0.25` to skip SSAO dark halos.

### 4.2 3D Sunlit Apiarium Honeybees (`createHoneybeeGeometry` in `romanOutbuildings.ts`)
- When a farmstead or Greek/Roman estate includes woven-wicker *alvearia* beehives (`APIARIUM_BOX`), spawn `~24` miniature 3D Italian honeybees (*Apis mellifera ligustica*: `#e4a730` golden-ochre & `#3b2618` umber banded abdomen + fuzzy thorax + twin `#f6f0de` cream wings, `gl_FragColor.a = 0.25` to skip Contact AO halos).
- Drive daytime activity (`dayActivity = clamp((sunIntensity - 0.18) / 1.1, 0, 1)`) along analytic 3D figure-8 Lissajous trajectories (`ox = sin(t) * rx * amp`, `oz = sin(2t) * rz * 0.65 * amp`, `oy = sin(1.35t + phase) * ry * amp`) with exact analytic tangent yaw `atan2(vx, vz)` and gentle banking `sin(2t) * 0.18`, tucking bees cleanly inside their hives (`scale -> 0.0001`) at dusk/night!

---

## 5. Architectural Raycast Snapping, 2D NavGrid A* Pathfinding & 4-Phase Saltatorial Kinematics

1. **Startup `snapToArchSurface` & Petite Bird Spacing:** Collect static roof, coping, timber beam, well, cobble, and rock-outcrop meshes; cast downward rays within `expectedY ± tolerance` for `0.1 mm` accuracy. Keep perched birds **petite (`scale 0.50–0.70`) and sparse (`~6–8` perched + `~5` soaring total, `1` bird per arch/beam/curb)** so they accent rather than crowd the architecture.
2. **Swept-Wing Flock Aerodynamics:** Group `~5–10` sleek soaring birds (`scale 0.62–0.74`) into `2` wide-radius (`6–14 m`) flocks; compute tangent `T = normalize(P(s + ds) - P(s - ds))` and horizontal curvature `cross2D(v1, v2)` to bank smoothly (`roll = clamp(crossTurn * 14.0, -0.58, 0.58)`) through `4`-flap bursts and `2.2s` glides.
3. **2D NavGrid Binary-Heap A* Rabbit Pathfinding, Cobblestone/Gate Traversal & Hard Zero-Hop-In-Place Invariant:**
   - **Why Local Random-Angle + `homePull` + Blocking `distToPath` Fails:** When rabbits pick local random angles (`r.yaw ± 0.9 rad`), pull back toward a tight `2.15 m` `homePull` tether, and reject `distToPath(x, z) <= 0.64 m` as unwalkable, any rabbit near a narrow verge wedged between a wall, boulder, and cobblestone path fails all 22 random angle samples. Its target remains `(hopEndX, hopEndZ) === (hopStartX, hopStartZ)`, trapping it hopping vertically on a **`0.0 m` bound in place** — and preventing rabbits from ever crossing roads or hopping through open courtyard gates!
   - **Obstacle- & Cobblestone-Aware `RabbitNavGrid` (`cellSize = 0.34 m`):**
     - **Walkable Cobbles & Open Gates:** Use `clearance.isInsideSolidFootprint(wx, wz, 0.36)` (leaving `>= 1.0–1.12 m` open corridors through courtyard archways like *Porta*!) while keeping **cobblestone paths 100% walkable** (`walkable = 1`), applying only a soft traversal cost (`+0.28` when `dPath < 0.58`, `+0.35` when `courtyardWeight > 0.75`, `+(0.85 - dWall) * 1.4` wall buffer) so rabbits graze on clover verges (`dPath > 0.56 m`) yet freely hop across stone roads and into courtyards.
     - **3D `Cobble` Height Baking & `Outcrop` Blocking:** At startup, raycast `Cobble` meshes (`dPath < 1.15 m`) into `groundY[idx]` (bilinearly interpolated via `sampleGroundY(x, z)`) so paws land flush atop 3D Voronoi stones, while raycast `Outcrop` boulders, `distToWalls < 0.44 m`, pergola posts, tree trunks, and `extraObstacles` (pots, open gate leaves) set `walkable[idx] = 0`.
   - **Zero-GC 8-Connected Binary-Heap A* + LOS String-Pulling (`findPath`):**
     - Pre-allocate `gScore`, `fScore`, `parent`, `closed`, `inOpen`, and `heap` typed arrays with a monotonic `16-bit` `searchStamp` (zero per-search heap allocations).
     - Use octile heuristic `(dx + dz) + (sqrt(2) - 2) * min(dx, dz)`, block diagonal corner-clipping (`walkable[cr * cols + nc] === 0 || walkable[nr * cols + cc] === 0`), and add dynamic `crowdPenalty` (`(1.25 - dSq) * 2.6` within `1.12 m` of peer rabbits).
     - String-pull raw grid cells via `hasLineOfSight` (`cellSize * 0.45` step probes) so `3.6–11.5 m` cross-glade expeditions (`planNewRabbitJourney`, enforcing `>= 1.30 m` goal separation) collapse into smooth, natural arcs.
   - **Per-Bound Peer Separation (`>= 0.74 m`) & Hard Zero-Hop-In-Place Invariant (`woodlandFauna.ts`):**
     ```ts
     const steerOffsets = [0.0, 0.28, -0.28, 0.58, -0.58, 0.92, -0.92, 1.28, -1.28];
     let foundBound = false;
     let chosenX = r.x;
     let chosenZ = r.z;

     for (let sIdx = 0; sIdx < steerOffsets.length; sIdx++) {
       const ang = baseHeading + steerOffsets[sIdx] + (sIdx === 0 ? (rng() - 0.5) * 0.16 : 0.0);
       const tryLen = sIdx < 5 ? Math.max(0.32, desiredLen) : 0.42;
       const cx = r.x + Math.sin(ang) * tryLen;
       const cz = r.z + Math.cos(ang) * tryLen;
       if (!rabbitNav.isWalkableWorld(cx, cz) || !rabbitNav.isWalkableWorld((r.x + cx) * 0.5, (r.z + cz) * 0.5)) {
         continue;
       }
       let clearOfPeers = true;
       for (let j = 0; j < rabbitCount; j++) {
         if (j === i) continue;
         const peer = rabbitAgents[j];
         if (Math.hypot(cx - peer.x, cz - peer.z) < 0.74 || Math.hypot(cx - peer.hopEndX, cz - peer.hopEndZ) < 0.74) {
           clearOfPeers = false;
           break;
         }
       }
       if (clearOfPeers && Math.hypot(cx - r.x, cz - r.z) >= 0.26) {
         chosenX = cx;
         chosenZ = cz;
         foundBound = true;
         break;
       }
     }

     if (foundBound) {
       r.hopsSincePause++;
       r.hopProgress = 0;
       r.hopDur = 0.48 + rng() * 0.08;
       r.hopStartX = r.x;
       r.hopStartZ = r.z;
       r.hopEndX = chosenX;
       r.hopEndZ = chosenZ;
       r.targetYaw = Math.atan2(chosenX - r.hopStartX, chosenZ - r.hopStartZ);
     } else {
       // HARD ZERO-HOP-IN-PLACE INVARIANT: NEVER start a 0.0m hop! Replan A* & wait politely in lookout!
       planNewRabbitJourney(i);
       r.state = "lookout";
       r.timer = 0;
       r.stateDur = 0.65 + rng() * 0.55;
     }
     ```
4. **Rabbit 4-Phase Saltatorial Hop Biomechanics:** Drive each `0.48–0.56s` bound (`0.32–0.76 m` step, `22 cm` arc, `0.11s` inter-hop coil) through four distinct biomechanical phases — **never** hop a rigid loaf:
   - `u = 0.00..0.13` (**Takeoff Coil**): Stationary horizontal `(x, z)` on the ground (`hopY = 0`, zero foot-sliding!), `-18%` vertical crouch compression (`aAnimB.z < 0`), yaw aligning toward target.
   - `u = 0.13..0.58` (**Explosive Launch & Stretched Apex**): Ballistic horizontal advance (`travelU = 0.78 * airT + 0.22 * smoothstep(0, 1, airT)`) + `22 cm` arc (`sin(airU * PI) * 0.22`), nose-up `bodyPitch = -0.40 rad`, full `hopOpen = 1.0` (`+44%` torso stretch + `+2.6 cm` dorsal spine arch + neck/rump shift), `+0.96 rad` forepaw forward reach, `+1.18 rad` 2-joint ankle+hip backward kick, and `+0.62 rad` backward ear stream.
   - `u = 0.58..0.90` (**Nose-Down Descent & Belly Gather**): `bodyPitch` transitions smoothly to `+0.30 rad` nose-down toward front-paw contact while `hindKick` reverses to `-0.48 rad` forward under the belly.
   - `u = 0.90..1.00` (**Cushioned Touchdown**): Stationary horizontal `(x, z)` (`hopY = 0`), `hopOpen -> 0`, cushioned squash pulse, and `-0.16 rad` forward ear bounce, followed by a `0.11s` inter-hop coil (`INTER_HOP_PAUSE_DUR`).
5. **Squirrel Surface-Normal Frenet Frame & Calm Damped Tail:** Each waypoint stores `(x, y, z, nx, ny, nz)` (`makeBasis(cross(up, fwd), up, fwd)` for walls + vertical tree bark). Smooth `s.tailPitch` (`dt * 6.5`) across `scurry` (`11 rad/s`, `1.12 m/s`) and `freeze` (`2.6–4.8s`), driving the upright S-plume with a slow `0.25 Hz` breathing sway (`±0.035 rad`) plus a rare single soft nod (`pow(max(0, sin(t * 0.78 + phase)), 14) * 0.11`) every `~4s` — never high-frequency twitching!
