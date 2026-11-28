# Tiny Glade Sculpted `.glb` Farmstead Livestock, Gouache Skinning, `uWaterClipY` Waterfowl & Multi-Culture Rosters

Deep technical reference for authoring, re-shading, animating, raycast-grounding, and culturally validating articulated farmstead livestock and swimming waterfowl in *Tiny Glade*-style Three.js dioramas. Distilled directly from `src/scene/romanFarmAnimals.ts`, `src/scene/farmEstateLayout.ts`, `src/scene/romanCropFields.ts`, `src/engine/animals/index.ts`, and `src/engine/types/cultureTheme.ts`.

> **Toolchain & Failure-Visibility Rules:** Always run JS/TS tooling via `pnpm` (`pnpm exec tsc --noEmit`, `pnpm build`) and any Python `.glb` / Blender inspection utilities via `uv run` — **never** use `try/except` in Python (let errors fail loudly with full tracebacks) and **never** invent mock/fake bounding boxes, clip names, or placeholder animal data.

---

## 1. The Two-Tier *Tiny Glade* Animal Architecture Law

*Tiny Glade* scenes combine two distinct scales of animal life, and **each tier requires its own geometry architecture**:

| Tier | Species & World Scale | Mandatory Geometry & Animation Architecture | Why the Other Architecture Fails |
| :--- | :--- | :--- | :--- |
| **Tier 1: Petite Woodland Critters (`4–30 cm`)** | Perched/ground doves & songbirds (`9–12 cm`), soaring bird flocks (`~26 cm` span), cottontail rabbits (`~30 cm`), Eurasian red squirrels (`~22 cm`), 4-wing butterflies (`9–12 cm`), apiarium honeybees (`~2.5 cm`) | **Procedural Closed Welded Manifold Lobes** (`buildSmoothLobe`) with **`52%` centroid-blended "felted mochi" normals** + GPU `InstancedMesh` vertex articulation (`aPartId = 0..5` + synced `customDepthMaterial`). See [critter_sculpting_and_behavior.md](./critter_sculpting_and_behavior.md). | External skeletal rigs + `AnimationMixer` per instance waste CPU/draw calls across `60–80` tiny meadow critters whose plump silhouette *benefits* from seamless felted-ball volumes. |
| **Tier 2: Articulated Farmstead Quadrupeds & Poultry (`0.17–1.60 m`)** | Horses, bulls/oxen, dairy cows, calves, sheep, lambs, climbing & pasture goats, pigs & piglets, roosters/hens/chicks, mallard ducks, guard geese, farm dogs, plus cultural proxies (donkeys, camels, water buffalo, turkeys) | **Organically Sculpted, Skinned `animal-*.glb` Rigs** loaded once via `GLTFLoader`, cloned per animal via `SkeletonUtils.clone(proto.scene)`, animated via `THREE.AnimationMixer` (`Idle` / `Eat` / `Walk` `0.32 s` crossfades), and **sharing `1` deduplicated GPU atlas texture** with a custom matte gouache `onBeforeCompile` shader override. | **NEVER** assemble quadrupeds or poultry (`horses`, `cows`, `sheep`, `goats`, `pigs`, `chickens`, `ducks`, `geese`, `dogs`) from procedural `PartBuilder` spheres, cylinders, or capsules! At `0.35–1.60 m` scale, primitive limbs/snouts/necks look like shiny balloon-animal / marshmallow programmer-art toys with kinked sausage joints. |

### 1.1 Measured `animal-*.glb` Prototype Metrics (`+Z` Nose Forward)

Every prototype in `/public/models/animals/` is measured in rest pose (`+Z` forward, `+Y` up) so runtime scaling (`uniformScale = targetHeight / metrics.height`) and hoof-grounding (`yOffset = -metrics.minY * uniformScale`) place hooves and claws with `0.1 mm` accuracy — **zero floating hooves and zero buried pasterns**:

```ts
export type PrototypeKey =
  | "horse"
  | "bull"
  | "cow"
  | "calf"
  | "sheep"
  | "goat"
  | "pig"
  | "chicken"
  | "duck"
  | "goose"
  | "dog";

export interface PrototypeMetrics {
  url: string;
  triangles: number;
  minY: number;
  height: number;
  baseAtlasLum: number;
  hasEatClip: boolean;
  walkRefSpeed: number;
}

export const PROTOTYPE_METRICS: Record<PrototypeKey, PrototypeMetrics> = {
  horse:   { url: "/models/animals/animal-horse.glb",   triangles: 3256, minY:  0.0000, height: 2.2513, baseAtlasLum: 0.19, hasEatClip: true,  walkRefSpeed: 0.92 },
  bull:    { url: "/models/animals/animal-bull.glb",    triangles: 3472, minY: -0.0058, height: 1.8969, baseAtlasLum: 0.21, hasEatClip: true,  walkRefSpeed: 0.56 },
  cow:     { url: "/models/animals/animal-cow.glb",     triangles: 3520, minY: -0.0047, height: 1.7201, baseAtlasLum: 0.21, hasEatClip: true,  walkRefSpeed: 0.54 },
  calf:    { url: "/models/animals/animal-calf.glb",    triangles: 3316, minY: -0.0031, height: 1.3302, baseAtlasLum: 0.21, hasEatClip: true,  walkRefSpeed: 0.62 },
  sheep:   { url: "/models/animals/animal-sheep.glb",   triangles: 1470, minY:  0.0000, height: 0.6165, baseAtlasLum: 0.40, hasEatClip: true,  walkRefSpeed: 0.48 },
  goat:    { url: "/models/animals/animal-goat.glb",    triangles: 1802, minY:  0.0000, height: 1.1907, baseAtlasLum: 0.34, hasEatClip: true,  walkRefSpeed: 0.56 },
  pig:     { url: "/models/animals/animal-pig.glb",     triangles: 1550, minY: -0.0012, height: 0.9073, baseAtlasLum: 0.39, hasEatClip: false, walkRefSpeed: 0.48 },
  chicken: { url: "/models/animals/animal-chicken.glb", triangles:  766, minY:  0.0001, height: 0.6307, baseAtlasLum: 0.40, hasEatClip: true,  walkRefSpeed: 0.46 },
  duck:    { url: "/models/animals/animal-duck.glb",    triangles:  694, minY: -0.0013, height: 0.7383, baseAtlasLum: 0.41, hasEatClip: false, walkRefSpeed: 0.38 },
  goose:   { url: "/models/animals/animal-goose.glb",   triangles:  748, minY: -0.0013, height: 1.1070, baseAtlasLum: 0.40, hasEatClip: false, walkRefSpeed: 0.44 },
  dog:     { url: "/models/animals/animal-dog.glb",     triangles: 2128, minY:  0.0000, height: 0.8800, baseAtlasLum: 0.36, hasEatClip: false, walkRefSpeed: 0.68 },
};
```

### 1.2 Single Shared GPU Atlas Texture + `SkeletonUtils.clone` Deduplication

Each `animal-*.glb` embeds a copy of the same palette/detail atlas. If you leave default GLTF materials attached across 10–11 loaded `.glb` files, Three.js uploads 10–11 duplicate textures to VRAM. Instead:
1. Load **one** shared `THREE.Texture` (`/models/animals/library-492bc9c61b8e.jpg`) with `flipY = false` and `SRGBColorSpace` (matching GLTF UV convention!).
2. Immediately upon `gltfLoader.loadAsync(...)` resolution — **before** rendering — traverse `gltf.scene` and dispose every embedded `std.map` and default `MeshStandardMaterial` so **only `1` atlas texture bind** exists on the GPU across all 42+ farm animals.
3. Clone skinned hierarchies via `SkeletonUtils.clone(proto.scene)` (never `proto.scene.clone()`, which breaks `SkinnedMesh` bone bindings!) and route minor submeshes (`vertCount < 400`, such as horse manes/tails and Podolian cattle horns) to an optional contrasting `accentMat`:

```ts
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

// 1. Load ONE shared GPU atlas texture across every species & coat variant
const texLoader = new THREE.TextureLoader();
const sharedAtlasTex = texLoader.load("/models/animals/library-492bc9c61b8e.jpg");
sharedAtlasTex.flipY = false; // Mandatory for GLTF UVs!
sharedAtlasTex.colorSpace = THREE.SRGBColorSpace;
sharedAtlasTex.wrapS = THREE.RepeatWrapping;
sharedAtlasTex.wrapT = THREE.RepeatWrapping;
sharedAtlasTex.minFilter = THREE.LinearMipmapLinearFilter;
sharedAtlasTex.magFilter = THREE.LinearFilter;
sharedAtlasTex.anisotropy = 4;

// 2. Load prototypes & strip embedded duplicate GLTF textures before GPU upload
const gltfLoader = new GLTFLoader();
const loadedList = await Promise.all(
  PROTOTYPE_KEYS.map(async (key) => ({
    key,
    gltf: await gltfLoader.loadAsync(PROTOTYPE_METRICS[key].url),
  }))
);

for (const { key, gltf } of loadedList) {
  gltf.scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    disposableGeometries.add(obj.geometry);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (std.map && std.map !== sharedAtlasTex) std.map.dispose();
      std.dispose();
    }
  });
}

// 3. Instantiate each animal with SkeletonUtils.clone + exact hoof grounding
const metrics = PROTOTYPE_METRICS[ent.protoKey];
const uniformScale = ent.targetHeight / metrics.height;
const cloned = SkeletonUtils.clone(proto.scene) as THREE.Group;
cloned.scale.setScalar(uniformScale);
cloned.position.set(0, -metrics.minY * uniformScale, 0);

cloned.traverse((node) => {
  if (!(node instanceof THREE.Mesh)) return;
  if (!node.geometry.getAttribute("normal")) {
    node.geometry.computeVertexNormals();
  }
  const posAttr = node.geometry.getAttribute("position");
  const vertCount = posAttr ? posAttr.count : 9999;
  // Submeshes under 400 vertices (horse manes/tails, cattle horns) receive accentMat!
  const useAccent = ent.accentMat !== null && vertCount < 400;
  node.material = useAccent && ent.accentMat ? ent.accentMat : ent.primaryMat;
  node.castShadow = !ent.isSubmergedSwimmer;
  node.receiveShadow = true;
  node.frustumCulled = false; // Prevent skinned bounding-box culling pops
});
ent.bodyTiltGroup.add(cloned);
```

---

## 2. Matte *Tiny Glade* Gouache Shader Override on Skinned `.glb` Meshes

Raw `.glb` PBR materials look either glossy-plastic or flatly unlit under *Tiny Glade*'s golden-hour atmosphere. Override `MeshStandardMaterial` via `onBeforeCompile` while **preserving Three.js hardware bone skinning (`USE_SKINNING`)**:

### Critical Skinning Hook Order in `MeshStandardMaterial`
- Sample `vBindY = position.y` and `vNormBindY = clamp(position.y * uInvRawHeight, 0.0, 1.0)` right after `#include <begin_vertex>` so head-hood masks (mallard green heads) and lower-leg/belly height gradients stay anchored to the animal's anatomy regardless of world terrain elevation.
- Sample `vAnimalWorldPos` and `vAnimalWorldNormal` right after `#include <worldpos_vertex>` — which executes **after** `#include <skinning_vertex>` and `#include <skinnormal_vertex>` — so world-space `uWaterClipY` clipping, sun diffuse, and rim fuzz track animated bone poses accurately!

### Complete Copy-Pasteable `createAnimalGouacheMaterial` Recipe

```ts
export interface SharedAnimalUniforms {
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uSunIntensity: { value: number };
}

export interface AnimalCoatMaterialOpts {
  coatHex: string;
  coatStrength: number;
  baseAtlasLum: number;
  rawModelHeight: number;
  /** World-Y plane below which submerged waterfowl legs/bellies discard; pass -999.0 on dry land. */
  waterClipY: number;
  /** Preserves saturated red rooster combs/wattles and marigold-orange duck/goose bills & legs. */
  preserveWarmBeak?: boolean;
  /** Optional upper-neck/head hood tint (e.g. #1e5c45 iridescent mallard drake hood above vBindY >= 0.52). */
  headHoodHex?: string;
  headHoodStrength?: number;
  headHoodMinY?: number;
}

export function createAnimalGouacheMaterial(
  atlasTex: THREE.Texture,
  sharedUniforms: SharedAnimalUniforms,
  opts: AnimalCoatMaterialOpts
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: atlasTex,
    color: "#ffffff",
    roughness: 0.90,
    metalness: 0.0,
    flatShading: false,
  });

  const uCoatTint = { value: new THREE.Color(opts.coatHex) };
  const uCoatStrength = { value: opts.coatStrength };
  const uBaseAtlasLum = { value: opts.baseAtlasLum };
  const uInvRawHeight = { value: 1.0 / Math.max(0.1, opts.rawModelHeight) };
  const uWaterClipY = { value: opts.waterClipY };
  const uPreserveWarmBeak = { value: opts.preserveWarmBeak ? 1.0 : 0.0 };
  const uHeadHoodTint = { value: new THREE.Color(opts.headHoodHex ?? opts.coatHex) };
  const uHeadHoodStrength = { value: opts.headHoodStrength ?? 0.0 };
  const uHeadHoodMinY = { value: opts.headHoodMinY ?? 99.0 };

  mat.userData.uWaterClipY = uWaterClipY;
  mat.customProgramCacheKey = () => "tg_farm_animals_glb_gouache_v2";

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = sharedUniforms.uSunDir;
    shader.uniforms.uSunColor = sharedUniforms.uSunColor;
    shader.uniforms.uSkyColor = sharedUniforms.uSkyColor;
    shader.uniforms.uFogColor = sharedUniforms.uFogColor;
    shader.uniforms.uSunIntensity = sharedUniforms.uSunIntensity;

    shader.uniforms.uCoatTint = uCoatTint;
    shader.uniforms.uCoatStrength = uCoatStrength;
    shader.uniforms.uBaseAtlasLum = uBaseAtlasLum;
    shader.uniforms.uInvRawHeight = uInvRawHeight;
    shader.uniforms.uWaterClipY = uWaterClipY;
    shader.uniforms.uPreserveWarmBeak = uPreserveWarmBeak;
    shader.uniforms.uHeadHoodTint = uHeadHoodTint;
    shader.uniforms.uHeadHoodStrength = uHeadHoodStrength;
    shader.uniforms.uHeadHoodMinY = uHeadHoodMinY;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        uniform float uInvRawHeight;
        varying vec3 vAnimalWorldPos;
        varying vec3 vAnimalWorldNormal;
        varying float vBindY;
        varying float vNormBindY;
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vBindY = position.y;
        vNormBindY = clamp(position.y * uInvRawHeight, 0.0, 1.0);
        `
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        // Runs AFTER <skinning_vertex> & <skinnormal_vertex>: transformed & objectNormal include bone skinning!
        vec4 tgAnimalWp = modelMatrix * vec4(transformed, 1.0);
        vAnimalWorldPos = tgAnimalWp.xyz;
        vAnimalWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vAnimalWorldPos;
        varying vec3 vAnimalWorldNormal;
        varying float vBindY;
        varying float vNormBindY;

        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uFogColor;
        uniform float uSunIntensity;

        uniform vec3 uCoatTint;
        uniform float uCoatStrength;
        uniform float uBaseAtlasLum;
        uniform float uWaterClipY;
        uniform float uPreserveWarmBeak;
        uniform vec3 uHeadHoodTint;
        uniform float uHeadHoodStrength;
        uniform float uHeadHoodMinY;
        `
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        // 1. Waterline submersion discard for pond/canal ducks & geese (uWaterClipY = waterSurfaceY - 0.003)
        if (vAnimalWorldPos.y < uWaterClipY) discard;

        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D(map, vMapUv);
          vec3 texelColor = pow(max(sampledDiffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
          float lum = dot(texelColor.rgb, vec3(0.299, 0.587, 0.114));
          // Dark eyes, pupils, nostrils & hoof clefts (lum < 0.08) stay crisp dark charcoal
          float tintMask = smoothstep(0.08, 0.32, lum);

          // 2. Keep saturated terracotta-red combs/wattles and marigold-orange bills/legs crisp on poultry
          float warmChroma = (texelColor.r - texelColor.b) * step(texelColor.g * 1.18, texelColor.r);
          float beakCombGuard = smoothstep(0.16, 0.28, warmChroma) * uPreserveWarmBeak;
          tintMask *= (1.0 - beakCombGuard);

          // 3. Heritage breed gouache coat recoloring preserving hand-painted atlas shading gradients
          float shadeGrad = clamp(lum / max(0.14, uBaseAtlasLum), 0.64, 1.28);
          vec3 targetTint = uCoatTint;
          if (uHeadHoodStrength > 0.001) {
            float hoodMask = smoothstep(uHeadHoodMinY, uHeadHoodMinY + 0.06, vBindY);
            targetTint = mix(targetTint, uHeadHoodTint, hoodMask * uHeadHoodStrength);
          }
          vec3 gouacheCoat = targetTint * pow(shadeGrad, 1.42);
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, gouacheCoat, tintMask * uCoatStrength);

          // 4. Signature Tiny Glade velvety plum (#3b263e) lower-belly & hoof bounce shadow
          vec3 plumShadow = pow(vec3(59.0, 38.0, 62.0) / 255.0, vec3(2.2));
          vec3 wN = normalize(vAnimalWorldNormal);
          float footProx = 1.0 - smoothstep(0.02, 0.36, vNormBindY);
          float downBelly = clamp(-wN.y, 0.0, 1.0);
          float plumMix = clamp(footProx * 0.26 + downBelly * 0.24, 0.0, 0.44) * tintMask;
          sampledDiffuseColor.rgb = mix(
            sampledDiffuseColor.rgb,
            mix(sampledDiffuseColor.rgb * 0.62, plumShadow, 0.52),
            plumMix
          );

          diffuseColor *= sampledDiffuseColor;
        #endif
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 N = normalize(vAnimalWorldNormal);
        vec3 V = normalize(cameraPosition - vAnimalWorldPos);
        vec3 L = normalize(uSunDir);

        // 5. Soft wrapped painterly golden-hour sunlight (dot(N, L) * 0.52 + 0.48)
        float ndl = clamp(dot(N, L) * 0.52 + 0.48, 0.0, 1.0);
        float dayScale = clamp(uSunIntensity / 3.1, 0.24, 1.05);
        vec3 softWrapCol = diffuseColor.rgb * mix(
          uSkyColor * 0.74,
          mix(vec3(1.0), uSunColor * 1.10, 0.46),
          smoothstep(0.18, 0.88, ndl)
        ) * dayScale;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, softWrapCol, 0.44);

        // 6. Velvety golden-hour rim fuzz
        float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.3);
        float sunRimGate = 0.34 + 0.66 * ndl;
        gl_FragColor.rgb += uSunColor * (rim * 0.19 * sunRimGate * dayScale);

        // 7. Distant aerial haze blend
        float camDist = length(cameraPosition - vAnimalWorldPos);
        float aerial = smoothstep(22.0, 64.0, camDist) * 0.46;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, aerial);

        // 8. Participate in Tiny Glade screen-space ContactAOShader pass
        gl_FragColor.a = 0.85;
        `
      );
  };

  return mat;
}
```

### 2.1 Instanced `+2 cm` `#2c1c30` Elliptical Contact-Shadow Puddles

Pair grounded livestock with a single `InstancedMesh` of horizontal `PlaneGeometry(2, 2)` discs (`rotateX(-Math.PI * 0.5)`, `depthWrite: false`, `polygonOffset: true`, `polygonOffsetFactor: -1`, `polygonOffsetUnits: -2`) placed at `groundY + 0.02 m`, scaled per species (`shadowRx`, `shadowRz` — e.g. `0.44 × 0.78 m` for oxen, `0.27 × 0.38 m` for sheep, `0.15 × 0.20 m` for hens, `strength = 0.0` for submerged pond swimmers) with radial falloff `pow(1.0 - dot(vDiscUv, vDiscUv), 1.85)` in linear `#2c1c30` (`pow(vec3(44.0, 28.0, 48.0) / 255.0, vec3(2.2))`).

### 2.2 Historically Researched Heritage Breed Coat Palettes (Roman *Villa Rustica* Benchmark)

Never paint livestock neon-pink, pure `#ffffff` bleach, or toy-box primary colors. Use natural mineral-earth, wool, and plumage pigments grounded in Cato, Varro, Columella, and Campanian frescoes:

| Species & Prototype | Historical Breed / Role | World Height (`targetHeight`) | Primary Coat (`coatHex`, `strength`) | Accent / Hood (`accentMat` or `headHood`) |
| :--- | :--- | :--- | :--- | :--- |
| **Draught Cattle** (`bull`, `cow`, `calf`) | Italic White/Silver Podolian Plough Ox, Heifer, Campanian Russet Dairy Cow & Fawn Calf | Ox `1.42 m`, Cow `1.28–1.30 m`, Calf `0.80 m` | Podolian `#e8dfd0` (`0.92`), `#dfd4c2` (`0.90`); Russet `#9b5533` (`0.84`); Calf `#b36c45` (`0.85`) | Pale lyre horns `#dfd5c0` (`0.85`) on `vertCount < 400` |
| **Riding & Cob Horses** (`horse`) | Campanian Bay, Copper-Chestnut Mare & Dappled Pewter-Grey Cob | `1.52–1.59 m` | Bay `#7c3f23` (`0.76`); Chestnut `#a9572c` (`0.86`); Pewter `#9ea2ab` (`0.90`) | Dark mane `#291e19`, Flaxen `#ead6ad`, Pewter `#73767f` |
| **Pasture Sheep** (`sheep`) | Apulian / Tarentine Fine-Wool Ewes, Toasted Oatmeal & *Pullus* Dark-Walnut Sheep + Lambs | Adults `0.70–0.76 m`, Lambs `0.46 m` | Cream `#efe4cf` / `#f3ead8` (`0.88–0.90`); Oatmeal `#dccbb2` (`0.86`); *Pullus* `#564339` (`0.88`); Lambs `#f7f1e4` (`0.92`) | — |
| **Agrarian Goats** (`goat`) | Scimitar-Horned Limestone-Perching & Pasture Browsing Billy, Nannies & Kid | Billy `0.80 m`, Nannies `0.74–0.76 m`, Kid `0.48 m` | Perched Cream `#dfd1bb` (`0.82`); Russet `#8f4e32` (`0.84`); Fawn `#c59e73` (`0.86`); Slate `#767982` (`0.86`); Kid `#e6d8c3` (`0.88`) | — |
| **Foraging Swine** (`pig`) | Woodland-Bristled Dark *Sus* Hog, Terracotta-Rose Sow & Spotted/Rose Piglets | Sows `0.62–0.66 m`, Piglets `0.35 m` | Woodland Umber `#634839` (`0.86`); Terracotta-Rose `#b87562` (`0.84`); Piglets `#c98972`, `#9e674f`, `#d1967e` | — |
| **Courtyard Poultry** (`chicken`) | Copper-Gold Roman *Gallus* Rooster, Speckled/Red/Buff Hens & Golden Chicks | Rooster `0.42 m`, Hens `0.34 m`, Chicks `0.17 m` | Rooster `#b85c28`; Hens `#a84e2e`, `#cfa265`, `#9e482b`, `#d6ad72`, `#5c463b`; Chicks `#efd067`–`#f2d673` | `preserveWarmBeak: true` (crisp red comb & yellow shanks) |
| **Sacred & Guard Geese** (`goose`) | Capitoline White Guard *Anseres* (Pond Swimmer + 3-Goose Verge Patrol Gaggle) | `0.54 m` | Warm Capitoline White `#f5efe4`, `#f6f0e6`, `#f4ede2`, `#f3ece0` (`0.92`) | `preserveWarmBeak: true` (marigold-orange bill & feet) |
| **Pond & Bank Ducks** (`duck`) | Iridescent-Hooded Mallard Drakes & Mottled Buff/Umber *Anates* Hens | `0.34 m` | Drake body `#a89882` / `#afa08a` (`0.84`); Mottled Hen `#9c7654` / `#aa835f` (`0.85`) | `preserveWarmBeak: true` + `headHoodHex: "#1e5c45"`, `headHoodStrength: 0.82`, `headHoodMinY: 0.52` |

### 2.3 17-Culture Zooarchaeological Livestock, Extension Proxies & Hard Anachronism Gates (`culturalFauna`)

When building scenes beyond Rome, query `getCultureAnimalRoster(cultureId)` (`src/engine/animals/index.ts` + `src/engine/types/cultureTheme.ts`) and call `roster.assertNoAnachronisms(requestedSpecies)` so anachronistic animals fail loudly at startup instead of shipping historical errors:

| `cultureId` | Era & Region | Allowed Base `.glb` Livestock | Cultural Extension Proxies (`rigArchetype` + Scale) | Ambient Wild Critters | Primary Draft / Pack | Hard-Blocked Anachronisms (Never Spawn!) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `roman` | c. 44 BCE – 100 CE, Latium & Campania | `sheep`, `goats`, `horses`, `cows`, `pigs`, `chickens`, `ducks`, `geese` | `donkey` (`horses × 0.74`, `#8d857c`), `ox_sledge` (`cows × 1.08`, `#dfd6c6`) | Doves, soaring, rabbits, squirrels, butterflies (+ apiarium bees) | `cows` (Podolian white ox `#eae3d6`) | `turkey`, `bactrian_camel`, `water_buffalo` |
| `greek` | c. 430 – 220 BCE, Attica, Sicily & Alexandria | `sheep`, `goats`, `horses`, `cows`, `pigs`, `chickens`, `ducks`, `geese` | `donkey` (`horses × 0.74`, olive panniers) | Doves, soaring, rabbits, butterflies (+ hive bees) | `donkey` | `turkey`, `bactrian_camel`, `water_buffalo` |
| `egyptian_old_kingdom` | c. 2550 BCE, 4th Dynasty Giza | `sheep` (`#d8c4a0` corkscrew-horned), `goats`, `cows` (`#cfa878` dappled *Ngau*), `pigs`, `ducks`, `geese` (`#bfa07c` Nilotic) | `donkey`, `ox_sledge` (lubricated acacia/oak stone sledge) | Doves, soaring, butterflies | `ox_sledge` | **`horses`**, **`chickens`**, **`dromedary`**, **`bactrian_camel`**, **`wheeled_carts`** |
| `egyptian_new_kingdom` | c. 1394 BCE, 18th Dynasty Thebes | `sheep`, `goats`, `horses`, `cows` (`#cfa878`), `pigs`, `ducks` (Nile pintail), `geese` | `donkey` | Doves, soaring, butterflies | `cows` | `turkey`, `bactrian_camel`, `sakieh_geared_waterwheel` |
| `babylonian` | 6th c. BCE, Neo-Babylonian Euphrates | `sheep`, `goats`, `horses`, `cows`, `pigs`, `chickens`, `ducks`, `geese` | `donkey`, `dromedary` (`horses × 1.22`, `#caa674`, single hump) | Doves, soaring, butterflies | `donkey` | `turkey` |
| `levantine` | 1st c. BCE – 1st c. CE, Second Temple Judea | `sheep`, `goats`, `cows`, `chickens`, `ducks`, `geese` | `donkey`, `dromedary` | Doves, soaring, butterflies | `donkey` | **`pigs`** (strictly absent per zooarchaeological record & dietary law!), `turkey`, `bactrian_camel`, `water_buffalo` |
| `byzantine` | Pre-1453 Constantinople & Marmara | `sheep`, `goats`, `horses`, `cows`, `pigs`, `chickens`, `ducks`, `geese` | `donkey` | Doves, soaring, rabbits, butterflies | `horses` | `turkey` |
| `qin_han` | c. 221 BCE – 220 CE, Guanzhong / Wei Valley | `sheep`, `goats`, `horses` (Guanzhong), `cows`, `pigs` (`#46403e` Guanzhong black pig), `chickens`, `ducks`, `geese` | `ox_sledge` | Doves, soaring, rabbits, butterflies | `cows` | `turkey` |
| `tang_ming` | c. 700 – 1415 CE, Chang'an & Grand Canal | `sheep`, `goats`, `horses`, `cows`, `pigs` (`#46403e`), `chickens`, `ducks`, `geese` | `water_buffalo` (`cows × 1.06`, `#484c52` slate hide, crescent horns), `donkey` | Doves, soaring, rabbits, butterflies | `water_buffalo` | `turkey` |
| `silk_sogdian` | c. 1300 CE, Bukhara / Oasis Caravanserai | `sheep`, `goats`, `horses` (`#b8844c` Ferghana golden), `chickens`, `ducks` | `bactrian_camel` (`horses × 1.24`, `#9e6e44`, twin humps + wool/silk bales), `donkey` | Doves, soaring, butterflies | `bactrian_camel` | **`pigs`**, `turkey`, `ocean_ships` |
| `hanseatic` | c. 1350 CE, Lübeck / Baltic Quay | `sheep`, `goats`, `horses`, `cows`, `pigs`, `chickens`, `ducks`, `geese` | `ox_sledge` | Doves, soaring, rabbits, squirrels, butterflies | `horses` | `turkey`, `bactrian_camel`, `dromedary` |
| `venetian` | c. 1560 CE, Venice Arsenale & Lagoon | `chickens`, `ducks`, `geese` | *(none)* | Campo doves, soaring, butterflies | `human_tumpline_porter` (stepped bridges + *peata* barges) | **`horses_in_lagoon_canals`**, **`ox_wagons_on_stepped_bridges`** |
| `dutch_voc` | c. 1650 CE, Amsterdam Canal Warehouses | `sheep`, `goats`, `horses` (quay dray), `cows`, `pigs`, `chickens`, `ducks`, `geese` | `ox_sledge` | Doves, soaring, rabbits, butterflies | `horses` | `bactrian_camel` |
| `georgian_british` | c. 1770 – 1810 CE, London / Thames | `sheep`, `horses` (`× 1.08` heavy Shire dray), `cows`, `pigs`, `chickens`, `ducks`, `geese` | `donkey` | Doves, soaring, rabbits, squirrels, butterflies | `horses` | `motor_trucks`, `bactrian_camel` |
| `victorian_industrial` | c. 1850 CE, Royal Arsenal / Collier Yard | `sheep`, `horses` (`× 1.08` feathered dray), `cows`, `pigs`, `chickens`, `ducks`, `geese` | `donkey` | Doves, soaring, rabbits, squirrels, butterflies | `horses` | `postwar_1965_sedan_cars`, `bactrian_camel` |
| `postwar_japanese` | c. 1965 CE, Aichi / Rural Rice Parcels | `chickens`, `ducks` | *(none)* | Doves, soaring, butterflies | `human_tumpline_porter` (pushed kanban trolleys) | `ox_sledges_inside_factory`, `camel_caravans` |
| `mesoamerican` | c. 628 – 1500 CE, Copán & Tenochtitlan | `ducks` (`#343836` Muscovy *Cairina moschata*, `#c43c38` caruncle) | `turkey` (`chickens × 1.38`, `#3c322e` / `#8c5638` *huexolotl* / *ulum*) | Doves, soaring, cottontail rabbits, butterflies | `human_tumpline_porter` (*tlameme* + dugout *acalli* canoe) | **ALL Old World ungulates & fowl (`horses`, `cows`, `sheep`, `goats`, `pigs`, `chickens`, `donkey`, `camels`, `water_buffalo`, `wheeled_carts`)** |

---

## 3. `uWaterClipY` Waterline Submersion Clipping & Coupled Kelvin V-Wake Meniscus

### Why Naïve Pond Placement Fails
In `animal-duck.glb` (`height = 0.7383 m`) and `animal-goose.glb` (`height = 1.1070 m`), `y = 0` sits at the bottom of the webbed feet. Placing a duck at `root.position.y = waterSurfaceY` leaves the entire bird **standing on top of the water like solid glass on exposed orange stick legs**! Even if you sink `root.position.y` downward, translucent pond shaders (`alpha = 0.94`) or shallow basins still reveal stiff un-paddling legs poking into the mud floor.

### Complete 3-Part Waterfowl Submersion & V-Wake Solution

1. **Buoyancy Draft Sink + Roll/Bob + `28°` Forward Duck Dabble Dip (`romanFarmAnimals.ts`):**
   - Seat swimming ducks **`submergeDepth = 0.115 m`** (`targetHeight = 0.34 m`) and swimming geese **`submergeDepth = 0.160 m`** (`targetHeight = 0.54 m`) below `pondSurfaceY` so the waterline hugs the rounded breast plumage:
   ```ts
   const pondSurfaceY = getPondWaterSurfaceY();
   const waterClipVal = pondSurfaceY - 0.003; // 3 mm tolerance prevents z-fighting seam at breast line

   for (const ent of allEntities) {
     if (ent.isSubmergedSwimmer && ent.primaryMat.userData.uWaterClipY) {
       ent.primaryMat.userData.uWaterClipY.value = waterClipVal;
     }
   }

   pondSwimmersOut.length = 0;
   for (const sw of pondSwimmerAgents) {
     const bob = Math.sin(simTime * 2.3 + sw.phase) * 0.006;
     const roll = Math.sin(simTime * 1.8 + sw.phase) * 0.035 * (1.0 - sw.dabbleBlend);
     // Smooth 28° (0.488 rad) forward dabble dip on swimming ducks (Idle clip stays active)
     const dabblePitch = sw.species === "duck" ? sw.dabbleBlend * 0.488 : 0.0;
     sw.y = pondSurfaceY - sw.submergeDepth + bob - sw.dabbleBlend * 0.02;

     sw.entity.root.position.set(sw.x, sw.y, sw.z);
     sw.entity.root.rotation.set(0, sw.yaw, 0);
     sw.entity.bodyTiltGroup.rotation.set(dabblePitch, 0, roll, "YXZ");
     sw.entity.animMode = "idle";
     syncEntityAnimation(sw.entity, dt);

     // Suppress ground-contact shadow puddle for floating swimmers!
     writeShadowPuddle(sw.entity.shadowIdx, sw.x, pondSurfaceY, sw.z, sw.yaw, 0.08, 0.08, 0.0);

     // Export live swimmer position & speed to the pond water shader!
     pondSwimmersOut.push({
       x: sw.x,
       z: sw.z,
       speed: Math.max(sw.currentSpeed, sw.dabbleBlend > 0.25 ? 0.20 : 0.09),
     });
   }
   ```

2. **World-Y Fragment Clip (`uWaterClipY = waterSurfaceY - 0.003`):**
   - Inside `createAnimalGouacheMaterial` (Section 2 above), `vAnimalWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz` is computed after `<skinning_vertex>`, and `#include <map_fragment>` begins with:
     ```glsl
     if (vAnimalWorldPos.y < uWaterClipY) discard;
     ```
   - Every submerged leg, webbed foot, and lower-keel triangle cleanly vanishes right at the water surface, while bank-waddling ducks (`pondDist ∈ [1.24, 1.50]`) and verge-patrolling geese pass `waterClipY: -999.0` so their orange legs render in full on mossy stone and grass!

3. **Coupled `getPondSwimmers()` Concentric Breast Rings & Kelvin V-Wake Shader (`romanCropFields.ts`):**
   - Pass `farmAnimals.getPondSwimmers()` into the pond water system each frame (`cropFields.update(frozenElapsed, breeze, atmo, farmAnimals.getPondSwimmers())`), smoothing `(dx, dz)` frame deltas into `uSwimmerDirs[8]` and packing `(sw.x, sw.z, sw.speed, 1.0)` into `uSwimmers[8]`:
   ```ts
   // CPU frame update in pond water system:
   const count = pondSwimmers ? Math.min(8, pondSwimmers.length) : 0;
   for (let i = 0; i < 8; i++) {
     if (i < count && pondSwimmers) {
       const sw = pondSwimmers[i];
       const prev = prevSwimmerPos[i];
       if (prev.valid) {
         const dx = sw.x - prev.x;
         const dz = sw.z - prev.z;
         const dLen = Math.hypot(dx, dz);
         if (dLen > 0.0005 && dLen < 0.8) {
           swimmerDirs[i]
             .set(swimmerDirs[i].x * 0.72 + (dx / dLen) * 0.28, swimmerDirs[i].y * 0.72 + (dz / dLen) * 0.28)
             .normalize();
         }
       }
       prev.x = sw.x;
       prev.z = sw.z;
       prev.valid = true;
       swimmerVecs[i].set(sw.x, sw.z, sw.speed, 1.0);
     } else {
       prevSwimmerPos[i].valid = false;
       swimmerVecs[i].set(0, 0, 0, 0);
     }
   }
   ```
   ```glsl
   // Fragment shader in pond water material (up to 8 live swimmers):
   uniform vec4 uSwimmers[8];     // xy = world (x, z), z = speed (m/s), w = active (1.0 or 0.0)
   uniform vec2 uSwimmerDirs[8];  // smoothed unit (vx, vz) heading

   float wakeFoam = 0.0;
   for (int i = 0; i < 8; i++) {
     vec4 sw = uSwimmers[i];
     if (sw.w > 0.5) {
       vec2 rel = vWorldPos.xz - sw.xy;
       float d = length(rel);
       float spd = clamp(sw.z, 0.0, 1.5);

       // 1. Concentric breast meniscus ripples around bobbing/dabbling waterfowl
       if (d < 0.82 && d > 0.04) {
         float ringPhase = sin(d * 34.0 - uTime * (3.2 + spd * 3.5));
         float ringEnv = (1.0 - smoothstep(0.08, 0.78, d)) * smoothstep(0.04, 0.12, d);
         wakeFoam += max(0.0, ringPhase) * ringEnv * (0.16 + 0.24 * min(1.0, spd * 2.2));
       }

       // 2. Trailing Kelvin V-wake chevron arms behind gliding swimmers
       if (spd > 0.035 && d < 1.35) {
         vec2 fwd = normalize(uSwimmerDirs[i]);
         vec2 side = vec2(-fwd.y, fwd.x);
         float behind = -dot(rel, fwd);
         float lat = abs(dot(rel, side));
         if (behind > 0.02 && behind < 1.25) {
           float armOffset = behind * 0.42 + 0.05; // ~22.8° Kelvin half-angle
           float armBand = exp(-pow((lat - armOffset) * 18.0, 2.0));
           float armWave = 0.65 + 0.35 * sin(behind * 24.0 - uTime * 5.0);
           float armFade = (1.0 - behind / 1.25) * smoothstep(0.035, 0.22, spd);
           wakeFoam += armBand * armWave * armFade * 0.42;
         }
       }
     }
   }
   wakeFoam = clamp(wakeFoam, 0.0, 0.68) * (1.0 - smoothstep(0.88, 0.99, vEdgeR));
   vec3 wakeCol = mix(vec3(0.84, 0.92, 0.89), uSkyHorizon, 0.24) * (0.48 + 0.52 * dayBright);
   col = mix(col, wakeCol, wakeFoam);
   ```

---

## 4. Skeletal `AnimationMixer` State Machine, Enclosure Separation, Single-Goat Rock Raycasting & Villager Coexistence

### 4.1 Smooth `0.32 s` Crossfades, Hoof-Speed Sync & Missing-`Eat` Procedural Bow
1. **Crossfade Controller (`syncEntityAnimation`):** Never hard-snap clip switches (`stopAllAction()` -> `play()`), and never run `Walk` at `timeScale = 1.0` regardless of velocity (which makes hooves skate across pasture grass!). Match `walkAnimSpeed = clamp(agent.walkSpeed / PROTOTYPE_METRICS[protoKey].walkRefSpeed, 0.78, 1.35)` and crossfade over **`0.32 s`**:
   ```ts
   function resolveClipKeyForMode(rig: AttachedRig, mode: "idle" | "eat" | "walk"): "idle" | "eat" | "walk" {
     if (mode === "walk" && rig.actions.walk) return "walk";
     if (mode === "eat" && rig.actions.eat) return "eat";
     return "idle";
   }

   function syncEntityAnimation(entity: BaseAnimatedEntity, dt: number): void {
     const rig = entity.attachedRig;
     if (!rig || dt <= 0) return; // 100% Photo-Freeze safe: dt === 0 -> 0.000000m bone drift!

     const desiredKey = resolveClipKeyForMode(rig, entity.animMode);
     if (desiredKey !== rig.activeClipKey) {
       const prevAction = rig.actions[rig.activeClipKey];
       const nextAction = rig.actions[desiredKey];
       if (nextAction) {
         nextAction.reset();
         nextAction.enabled = true;
         nextAction.setEffectiveWeight(1.0);
         nextAction.setEffectiveTimeScale(desiredKey === "walk" ? entity.walkAnimSpeed : 1.0);
         if (prevAction && prevAction !== nextAction) {
           nextAction.crossFadeFrom(prevAction, 0.32, false);
         }
         nextAction.play();
         rig.activeClipKey = desiredKey;
       }
     } else if (desiredKey === "walk" && rig.actions.walk) {
       rig.actions.walk.setEffectiveTimeScale(entity.walkAnimSpeed);
     }

     rig.mixer.update(dt);
   }
   ```
2. **Secondary `bodyTiltGroup` Foraging Motion on Rigs Without `Eat` Clips (`pig`, `duck`, `goose`, `dog`):**
   - `animal-pig.glb` and `animal-goose.glb` ship `Idle` + `Walk` clips (`hasEatClip: false`). Wrap every cloned `.glb` inside `root -> bodyTiltGroup -> cloned` so rooting pigs (`rootBow -> 0.15 rad` + `Math.sin(simTime * 6.4 + phase) * 0.032` snout nod) and verge-grazing geese (`bowPitch -> 0.16 rad` + `Math.sin(simTime * 5.2 + phase) * 0.028` nibble) bow naturally while playing `Idle`!
3. **Desynchronized Phase & Deterministic Startup Pre-Warm:**
   - Advance each newly attached mixer once via `mixer.setTime(entity.animPhaseOffset); mixer.update(0);` (`animPhaseOffset = rng() * 6.0`) so herds never breathe or chew in robotic unison, and pre-warm `50 × 0.044 s` (`~2.2 s`) at startup so Frame 0 already shows mid-stride, mid-graze, and mid-swim poses.

### 4.2 Enclosure Separation (`>= 1.55 m` Sunlit Walkways) & Pairwise Spacing Solvers
- **Never** butt two fenced pens directly against each other or against building walls — overlapping wattle hurdles, post-and-rail `cancelli`, and roof eaves create visual collisions and trap A* villagers. Separate adjacent enclosures by **`>= 1.55 m` sunlit walkways**, e.g. in `farmEstateLayout.ts`:
  - `PADDOCK_BOUNDS`: `x ∈ [5.6, 12.2]`, `z ∈ [-11.6, -4.0]` (horses & cattle, inset `>= 0.95 m` inside rails, pushed `+0.55 m` clear of `PADDOCK_MANGER_BOX` and `+0.45 m` clear of `PADDOCK_TROUGH_BOX`).
  - `PIG_PEN_BOUNDS`: `x ∈ [7.15, 9.85]`, `z ∈ [-2.45, -0.25]` (sows & piglets, inset `>= 0.52 m` inside woven wattle walls) — separated from `PADDOCK_BOUNDS.maxZ = -4.0` by an exact **`1.55 m` (`-4.0` to `-2.45`) clear sunlit walkway**!
- Run `4–6` deterministic relaxation passes per step enforcing species-scaled center-to-center separation:
  - **Horses & Cattle (`paddockAgents`):** `minDist = 2.28 m`
  - **Sheep & Ground Goats (`groundPastureAgents`):** `1.24 m` (adults), `1.06 m` (adult–young), `0.88 m` (lambs/kids)
  - **Swine (`pigAgents`):** `1.08 m` (sows), `0.72 m` (sow–piglet), `0.64 m` (piglets)
  - **Pond Swimmers (`pondSwimmerAgents`):** `0.92 m` inside `samplePondEllipticalDist <= 0.75`
  - **Land Poultry (`chickenAgents` + `bankDuckAgents` + `vergeGooseAgents`):** `0.67 m`

### 4.3 Single-Occupancy Downward `THREE.Raycaster` Rock-Ledge Perching (`GOAT_ROCK_LEDGES[0]`)
- **Two Classic Bugs to Avoid:**
  1. Using terrain height (`sampleGladeField(x, z).height`) or guessed offsets on a boulder leaves a goat **buried waist-deep inside rock geometry**.
  2. Allowing multiple climbing goats or wandering sheep onto a rock cluster causes two animals to **stack on top of each other** or hang half-off angled boulder flanks.
- **Mandatory Solution:**
  1. Reserve **strictly 1** climbing goat (`isRockPerchedGoat: true`) locked within `<= 0.04 m` of the center of `GOAT_ROCK_LEDGES[0]` (`(6.75, -14.35)`), alternating calmly between `"idle"` and `"eat"` with a gentle `±0.18 rad` lookout yaw.
  2. Push **all** ground sheep and ground goats completely outside **every** rock ledge (`pushOutOfCircle(pos, gr.x, gr.z, gr.radius + 0.48)`).
  3. Raycast downward onto actual `Outcrop | Rock | Stone` meshes within `[baseH + 0.12, baseH + 0.65]` so all four hooves stand flush on the highest limestone crown:
  ```ts
  const primaryGoatLedge = GOAT_ROCK_LEDGES[0];

  const sampleGoatLedgeTopY = (x: number, z: number): number => {
    const baseH = sampleGladeField(x, z).height;
    const analyticTopY = baseH + primaryGoatLedge.topOffsetY;
    if (rockCandidateMeshes.length === 0) return analyticTopY;

    rayOrig.set(x, baseH + 1.25, z);
    raycaster.set(rayOrig, downVec); // downVec = (0, -1, 0)
    raycaster.near = 0.01;
    raycaster.far = 2.0;
    const hits = raycaster.intersectObjects(rockCandidateMeshes, false);
    let bestY = -1e9;
    for (let i = 0; i < hits.length; i++) {
      const hy = hits[i].point.y;
      if (hy >= baseH + 0.12 && hy <= baseH + 0.65 && hy > bestY) {
        bestY = hy;
      }
    }
    return bestY > -1e8 ? bestY : analyticTopY;
  };
  ```

### 4.4 `>= 1.46 m` Live Villager Personal-Space Steering & `scatter_feed` Broadcast Attraction
Livestock and villagers share paddocks, pastures, and poultry yards (e.g., shepherd *Silvanus* milking ewes, groom *Statius* filling the paddock manger, poultry maid *Clara* tossing grain). Coexistence requires **two coupled loops**:

1. **Proactive Steering + Center-Biased `>= 1.46 m` Personal Bubble (`getVillagerPositions()`):**
   - Pass live `villagers.getVillagerPositions()` into `farmAnimals.update(...)` every frame.
   - During `"walk"`, add repulsive steering `computeVillagerSteerOffset` within `senseRad = Math.max(1.46, bodyRadius + 0.95) + 0.75`.
   - During spatial constraint projection, enforce `bubbleRad = Math.max(1.46, bodyRadius + 0.96)` while **blending `22%` of the vector toward the enclosure center (`centerHintX, centerHintZ`)** so an approaching villager never pins a cow or sheep against a fence corner!
   ```ts
   const enforceVillagerBubbles = (
     pos: { x: number; z: number },
     bodyRadius: number,
     villagers: VillagerAvoidPoint[],
     centerHintX: number,
     centerHintZ: number
   ): void => {
     const bubbleRad = Math.max(1.46, bodyRadius + 0.96);
     for (let i = 0; i < villagers.length; i++) {
       const vp = villagers[i];
       const dx = pos.x - vp.x;
       const dz = pos.z - vp.z;
       const d = Math.hypot(dx, dz);
       if (d < bubbleRad) {
         const toCenterX = centerHintX - vp.x;
         const toCenterZ = centerHintZ - vp.z;
         const cLen = Math.hypot(toCenterX, toCenterZ) || 1.0;
         let rx = d > 1e-4 ? dx / d : toCenterX / cLen;
         let rz = d > 1e-4 ? dz / d : toCenterZ / cLen;
         // 22% center bias prevents pinning animals into fence rails or mangers!
         rx = rx * 0.78 + (toCenterX / cLen) * 0.22;
         rz = rz * 0.78 + (toCenterZ / cLen) * 0.22;
         const rLen = Math.hypot(rx, rz) || 1.0;
         pos.x = vp.x + (rx / rLen) * bubbleRad;
         pos.z = vp.z + (rz / rLen) * bubbleRad;
       }
     }
   };
   ```

2. **Emergent `scatter_feed` Broadcast Attraction (`getActiveFeedBroadcasts()`):**
   - When a villager enters task state `"scatter_feed"` (`FarmFeedBroadcast { x, z, active: true }`), broadcast the feed event to nearby pens:
     - **Swine Pen (`hypot(fe.x - 8.45, fe.z - -2.98) <= 3.5 m`):** Pigs trot eagerly to the south wattle fence line (`goalX = 8.15 + (i % 3) * 0.42`, `goalZ = -1.82`) and switch to `"root"` once within `0.20 m`.
     - **Poultry Yard (`hypot(fe.x - 3.25, fe.z - -6.45) <= 4.0 m`):** Rooster, hens, and chicks converge onto a **`1.62 m` radius ring** around `(fe.x, fe.z)` — deliberately `16 cm` *outside* the poultry maid's `1.46 m` personal-space bubble so they form a charming pecking circle around her feet without ever clipping her skirt or sandals:
     ```ts
     if (chickenFeedSpot && ch.timer > 1.2) {
       const ang = (i / chickenAgents.length) * Math.PI * 2;
       const tmp = {
         x: chickenFeedSpot.x + Math.cos(ang) * 1.62, // > 1.46m villager personal bubble!
         z: chickenFeedSpot.z + Math.sin(ang) * 1.62,
       };
       clampChickenPos(tmp);
       ch.goalX = tmp.x;
       ch.goalZ = tmp.z;
       ch.state = Math.hypot(ch.goalX - ch.x, ch.goalZ - ch.z) > 0.2 ? "walk" : "eat";
     }
     ```
