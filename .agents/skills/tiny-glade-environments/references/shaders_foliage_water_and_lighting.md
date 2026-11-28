# Three.js Shaders, Weathering, Foliage, Water, Lighting & Post-Processing Recipes

See [ivy_moss_and_weathering.md](./ivy_moss_and_weathering.md) for the complete geometric and shading breakdown of 3D cordate climbing ivy, bryophyte moss cushions, and micro-weathering.

---

## 1. Multi-Material & Micro-Weathering Shader (`onBeforeCompile`)

Bind `aTgDetail` (`pieceHash = x`, `subType = int(floor(y))`, `gradT = fract(y)`, `edgeMask = z`) on every mesh, pass scene-anchor uniforms (`uChimneyTop`, `uWellCenter`, `uTroughCenter`), and compute decorrelated per-piece world coordinates:
```glsl
vec3 pieceOff = vec3(pieceHash * 31.73, fract(pieceHash * 7.19) * 19.41, fract(pieceHash * 13.37) * 43.17);
vec3 pPiece = vTgWorldPos + pieceOff;
```

### Surface Class & Micro-Weathering Rules (`uMatType`)
1. **Limewash Plaster & Pompeian Socle (`uMatType == 1`):**
   - Broad soft watercolor clouds (`1.1 Hz` and `3.6 Hz`, `±6%` amplitude) and ultra-smooth normal bump (`tgBumpScale <= 0.0045`).
   - **Capillary Rising Damp + Salt-Efflorescence Tide-Line:** Perturb `hDamp = vTgWorldPos.y + (fMacro - 0.5) * 0.26 + (washB - 0.5) * 0.09`; olive-darken below `0.51 m` (`* vec3(0.74, 0.77, 0.60)`) and add a narrow wavy chalky salt tide-line (`#efe8d8`, `+0.05` roughness) at `exp(-pow((hDamp - 0.51) / 0.042, 2.0)) * smoothstep(0.42, 0.78, washB)`.
   - **Vertical Rain-Runoff Streaks & Hairline Craquelure:** Streak `tgFbm(vTgWorldPos * vec3(6.8, 0.55, 6.8))` beneath eaves (`gradT > 0.68`) and sills; add sparse macro-gated (`smoothstep(0.68, 0.86, fMacro)`) hairline crazing (`pow(1.0 - abs(sin(...)), 26.0)`).
2. **Multi-Species Stone & Brick (`uMatType == 2`):**
   - Apply per-block brightness/warmth shift from `pieceHash` (`±6%`), then branch on `subType`:
     - `0` (*Honey Limestone*): `115–185 Hz` oolitic grain + diagonal hairline calcite vein (`pow(1.0 - abs(sin(...)), 22.0)`).
     - `1` (*Dove River Stone*): silky mineral bands + fine dark mica pinpoints (`smoothstep(0.79, 0.93, fSand)`).
     - `2` (*Rose Volcanic Tufa*): stretched anisotropic clasts (`vec3(7.5, 16.0, 7.5)`).
     - `3` (*Ivory Travertine*): horizontal sedimentary bedding laminae (`sin(vTgWorldPos.y * 54.0 + fMeso * 3.6)`).
     - `4` (*Olive Fieldstone*): concentric crustose golden *Xanthoria* (`#c9963b` / `#e0c163` rim) & pale sage-grey *Parmelia* (`#959f88` / `#bcc5b0` rim) lichen rosettes.
     - `5` (*Roman Brick / Lateres*): kiln-darkened core (`1.0 - edgeMask`) + sandy grog speckles.
   - **Bevel Edge Wear:** Brighten `pow(edgeMask, 1.65) * (0.48 + 0.52 * fMeso)` toward warm limestone dust while tucking `smoothstep(0.91, 1.0, edgeMask)` into mortar crevice shadow (`tgBumpScale = 0.0085` via Mikkelsen screen-space surface-gradient derivatives).
   - **Wet-Stone Splash Darkening & Roughness Drop:** Within `1.15 m` of `uWellCenter` (`y < 1.05 m`) and `0.95 m` of `uTroughCenter` (`y < 0.62 m`), darken porous stone (`* 0.66`) and drop roughness (`tgRoughDelta -= 0.28`, min `0.34`) so splashed stone glistens subtly.
3. **Gradated Terracotta Roofs & Shards (`uMatType == 3`):**
   - Darken eaves (`gradT < 0.34`) toward damp sienna-umber with subtle moss; bleach upper slopes (`gradT > 0.52`) toward warm peach-ochre; vary per-tile kiln temperature via `pieceHash`; highlight tile lips via `pow(edgeMask, 1.75)`; scatter concentric *Xanthoria* & *Parmelia* crustose lichen medallions.
   - **Chimney Woodsmoke Soot (Shared on `1, 2, 3`):** Within `0.95 m` of `uChimneyTop`, blend matte charcoal-umber woodsmoke soot (`#38302b`, `roughness -> 0.97`).
4. **Aged Timber, UV-Silvered Lower Wood & Dark Vine Bark (`uMatType == 4`):**
   - Shade wood fibers (`36 Hz` warped grain + `42 Hz` fiber noise); weather exposed lower exterior timber (`y < 1.10 m`) and sun-baked upper grain ridges toward warm UV-silvered driftwood (`#9e9589`), while keeping climbing ivy twigs (`Mat_Vine_Wood`) rich matte dark bark (`#3f2e22`).
5. **3D Bryophyte Moss Cushions (`uMatType == 5`):**
   - Shade `Villa_Moss_Cushions` with `95–175 Hz` bryophyte tuft micro-bump (`tgBumpScale = 0.012`), darkened basal contact (`gradT < 0.38`), and **grazing chartreuse-gold bryophyte velvet** (`pow(1.0 - abs(dot(N, V)), 1.75) * smoothstep(0.20, 0.85, gradT)`).
6. **Wrought Iron & Bronze Patina (`uMatType == 6`):**
   - Blend warm ferric rust (`#7d3b20`, `+0.22` roughness) in beveled crevices (`edgeMask > 0.55`), dusty turquoise-sage verdigris (`#4f7d6b`) in damp lower pockets, and slightly burnished bronze (`-0.10` roughness) on worn outer edges.

---

## 2. Stylized Calm Meniscus Water (No Continuous Sine Rings)

Encode `gradT = 0.0` at basin center and `1.0` at the inner stone wall on water vertices:
- Blend deep cerulean-teal (`#1c424f`) to shallow jade (`#336e78`) scaled by sun exposure, mixed with `0.22 + 0.36 * fresnel` of `mix(uSkyTop, uSkyHorizon, 0.56)`.
- Drift two slow counter-moving 2D FBM fields (`uTime * 0.05`) and threshold `smoothstep(0.66, 0.80, stroke)` for soft gouache highlight streaks.
- Perturb `vEdgeProx` with low-amplitude FBM (`±0.03`) and blend a crisp pale-aqua meniscus rim at `smoothstep(0.885, 0.955, eDist)`.
- Float 3D notched lily pads and blossom rosettes on the surface; limit any droplet ring to a brief `18%` duty cycle (`fract(uTime / 12.5) < 0.18`).

---

## 3. Tamed Leaded Windows & Oil Lanterns

- **Morning, Midday & Sunset (`timeOfDay <= 0.80`):** Render dark slate-plum antique glass (`#14121b`–`#201d2a`) with subtle sky Fresnel sheen and dark diamond-leaded cames (`min(abs(fract((u+v)*4.4)-0.5), abs(fract((u-v)*4.4)-0.5))`). **Zero yellow glow in daylight or sunset.**
- **Dusk / Starlit Blue Hour (`timeOfDay > 0.80`):** Multiply `smoothstep(0.80, 0.90, uTimeOfDay)` by `vLitRoomFlag` (`subType == 1` on ~65% of windows; keep ~35% sleepy dark!). Shade lit panes in muted warm honey-ochre (`max linear RGB < 0.68`) so `UnrealBloomPass` (`threshold = 0.95`) never blows out window mullions.

---

## 4. Foliage, 3D Cordate Climbing Ivy, Meadow & FBO-Safe Post Pipeline

- **Pillowy Gouache Trees:** Distribute `18` alpha-tested (`> 0.52`) gouache dab cards per crown puff; shade using `vCrownNormal = normalize(worldPos - aTreeCenter)` with 3-stop palette (`shade -> mid -> lit`) + forward-scattered sun rim (`pow(dot(-V, L), 2.4)`). Cast canopy shadows from an invisible `colorWrite: false` `IcosahedronGeometry` instanced proxy.
- **Clumped Meadow Grass:** Build 9-blade fanned arched ribbon tufts (`30,000` instances = `270,000` blades) hugging `0.58 m` from cobblestone paths. Drive displacement with per-blade decorrelated micro-sway PLUS 2-layer traveling FBM wind-gust pockets (`smoothstep(0.45, 0.85, rawGust)`), overriding fragment normals to a soft upward terrain normal so backfaces never turn black.
- **Discrete 3D Cordate Climbing Ivy & 5-Petal Blossoms (Zero Sprite Caterpillars):** Instance solid 10-vertex 3D sculpted heart-spade meshes (`createCordateLeaf3DGeometry`, `isBlossom == 0`) and solid 3D 5-petal cupped blossoms (`isBlossom == 1`, salmon-coral `#e37e6b` & cream `#fff3da` with golden core `#f5b942`) from `anchors.ivyLeaves` (`[px, py, pz, dx, dy, dz, nx, ny, nz, size, tip, isBlossom]`). Orient each instance basis from `(cross(n, d), d, n)`, flutter outer tips (`uv/bladeDist`) with traveling FBM gusts, shift leaf color from `#2f5e27` (roots) to `#97c14b` (young tips), and set `gl_FragColor.a = 0.25`.
- **Post-Processing without FBO Feedback Loops or Foliage Halos:**
  1. Render scene to a dedicated `HalfFloatType` `sceneTarget` owning `DepthTexture`. Output `alpha = 0.25` on all vegetation/ivy fragments and `1.0` on opaque architecture.
  2. Run `EffectComposer` on a separate `postTarget` (no shared `DepthTexture`!).
  3. In `ContactAOShader`, skip sky and vegetation (`if (centerD > uFar * 0.85 || base.a < 0.6)`), tinting architectural crevices toward warm plum (`#3b263e`).
  4. Apply `UnrealBloomPass(strength=0.14, radius=0.48, threshold=0.95)` followed by `DioramaFinishShader` (tilt-shift DoF + warm filmic curve).
