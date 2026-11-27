# Three.js Shaders, Foliage, Water, Lighting & Post-Processing Recipes

## 1. Multi-Rock, Limewash Plaster & Gradated Terracotta Shader (`onBeforeCompile`)

Bind `aTgDetail` (`pieceHash = x`, `subType = int(floor(y))`, `gradT = fract(y)`, `edgeMask = z`) on every mesh and compute decorrelated per-piece world coordinates:
```glsl
vec3 pieceOff = vec3(pieceHash * 31.73, fract(pieceHash * 7.19) * 19.41, fract(pieceHash * 13.37) * 43.17);
vec3 pPiece = vTgWorldPos + pieceOff;
```

### Surface Class Rules
1. **Limewash Plaster (`uMatType == 1`):**
   - Broad soft watercolor clouds (`1.1 Hz` and `3.6 Hz`, `±6%` amplitude), warm ochre under-eaves tint (`gradT > 0.74`), damp mossy base (`y < 0.54 m`), and ultra-smooth normal bump (`tgBumpScale = 0.0035`).
2. **Multi-Species Stone & Brick (`uMatType == 2`):**
   - Apply per-block brightness/warmth shift from `pieceHash` (`±6%`), then branch on `subType`:
     - `0` (*Honey Limestone*): `115–185 Hz` oolitic grain + diagonal hairline calcite vein (`pow(1.0 - abs(sin(...)), 22.0)`).
     - `1` (*Dove River Stone*): silky mineral bands + fine dark mica pinpoints (`smoothstep(0.79, 0.93, fSand)`).
     - `2` (*Rose Volcanic Tufa*): stretched anisotropic clasts (`vec3(7.5, 16.0, 7.5)`).
     - `3` (*Ivory Travertine*): horizontal sedimentary bedding laminae (`sin(vTgWorldPos.y * 54.0 + fMeso * 3.6)`).
     - `4` (*Olive Fieldstone*): crustose golden/sage saxicolous lichen patches.
     - `5` (*Roman Brick / Lateres*): kiln-darkened core (`1.0 - edgeMask`) + sandy grog speckles.
   - **Bevel Edge Wear:** Brighten `pow(edgeMask, 1.65) * (0.48 + 0.52 * fMeso)` toward warm limestone dust while tucking `smoothstep(0.91, 1.0, edgeMask)` into mortar crevice shadow. Keep `tgBumpScale = 0.0085` via Mikkelsen screen-space surface-gradient derivatives.
3. **Gradated Terracotta Roofs (`uMatType == 3`):**
   - Darken eaves (`gradT < 0.34`) toward damp sienna-umber with subtle moss; bleach upper slopes (`gradT > 0.52`) toward warm peach-ochre; vary per-tile kiln temperature via `pieceHash`; highlight tile lips via `pow(edgeMask, 1.75)`.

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

## 4. Foliage, Clumped Stochastic-Wind Meadow & FBO-Safe Post Pipeline

- **Pillowy Gouache Trees:** Distribute `18` alpha-tested (`> 0.52`) gouache dab cards per crown puff; shade using `vCrownNormal = normalize(worldPos - aTreeCenter)` with 3-stop palette (`shade -> mid -> lit`) + forward-scattered sun rim (`pow(dot(-V, L), 2.4)`). Cast canopy shadows from an invisible `colorWrite: false` `IcosahedronGeometry` instanced proxy.
- **Clumped Meadow Grass:** Build 9-blade fanned arched ribbon tufts (`30,000` instances = `270,000` blades) hugging `0.58 m` from cobblestone paths. Drive displacement with per-blade decorrelated micro-sway PLUS 2-layer traveling FBM wind-gust pockets (`smoothstep(0.45, 0.85, rawGust)`), overriding fragment normals to a soft upward terrain normal so backfaces never turn black.
- **3D Surface-Normal Climbing Ivy:** Orient 2-layer cupped rosettes (`createIvyRosetteGeometry`) along each `ivyNodes[i].n` quaternion; shift color from deep emerald (`#3b6b2f`) at roots to chartreuse-lime (`#93be4d`) at tips (`tip -> 1.0`).
- **Post-Processing without FBO Feedback Loops or Foliage Halos:**
  1. Render scene to a dedicated `HalfFloatType` `sceneTarget` owning `DepthTexture`. Output `alpha = 0.25` on all vegetation fragments and `1.0` on opaque architecture.
  2. Run `EffectComposer` on a separate `postTarget` (no shared `DepthTexture`!).
  3. In `ContactAOShader`, skip sky and vegetation (`if (centerD > uFar * 0.85 || base.a < 0.6)`), tinting architectural crevices toward warm plum (`#3b263e`).
  4. Apply `UnrealBloomPass(strength=0.14, radius=0.48, threshold=0.95)` followed by `DioramaFinishShader` (tilt-shift DoF + warm filmic curve).
