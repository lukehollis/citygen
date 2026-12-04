// Tiny Glade PBR / Matte Gouache Shader Suite for Mused Cities (`/rome` & all historical eras)
// Upgrades Mused's flat Lambert materials into sunlit, hand-painted Tiny Glade gouache shaders while
// preserving 100% compatibility with Mused's GPU `uLifeTex` / `uYear` timeline rising & culling,
// `aLife` instanced lifetimes, baked GPU skeletal crowds, and our `gl_FragColor.a` Contact-AO pipeline.

import { withBasePath } from "../../lib/appBasePath";
import {
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  InstancedBufferAttribute,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBADepthPacking,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  Vector4,
  type Material,
  type SkinnedMesh,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { createBrushLeafTexture } from "@/scene/textures";

export interface CityUniforms {
  uYear: { value: number };
  uNight: { value: number };
  uTime: { value: number };
  uLifeTex: { value: Texture | null };
  uSunDir: { value: Vector3 };
  uSunColor: { value: Color };
  uSkyColor: { value: Color };
  uFogColor: { value: Color };
  uSunIntensity: { value: number };
  uRealityActive?: { value: number };
  uRealityBounds?: { value: Vector4 };
  uRealityTexA?: { value: Texture };
  uRealityTexB?: { value: Texture };
}

const LIFE_VERTEX_DECL = /* glsl */ `
  attribute float lifeId;
  uniform highp sampler2D uLifeTex;
  uniform float uYear;
  varying float vGroundY;
`;

const LIFE_VERTEX = /* glsl */ `
  vec3 transformed = vec3(position);
  int lifeIx = int(lifeId + 0.5);
  vec4 life = texelFetch(uLifeTex, ivec2(lifeIx % 4096, lifeIx / 4096), 0);
  {
    float rise = life.y > life.x ? clamp((uYear - life.x) / max(0.001, life.y - life.x), 0.0, 1.0) : 1.0;
    transformed.y = life.w + (transformed.y - life.w) * rise;
    if (uYear < life.x || uYear >= life.z || (life.y > life.x && rise < 0.02)) transformed = vec3(0.0, -100000.0, 0.0);
  }
  vGroundY = life.w;
`;

export function injectCityLifeVertex(
  shader: WebGLProgramParametersWithUniforms,
  uniforms: CityUniforms
): void {
  shader.uniforms["uYear"] = uniforms.uYear;
  shader.uniforms["uLifeTex"] = uniforms.uLifeTex;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${LIFE_VERTEX_DECL}`)
    .replace("#include <begin_vertex>", LIFE_VERTEX);
}

export function createTinyGladeLifeDepthMaterial(
  uniforms: CityUniforms
): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  m.onBeforeCompile = (shader) => {
    injectCityLifeVertex(shader, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("varying float vGroundY;", "")
      .replace("vGroundY = life.w;", "");
  };
  m.customProgramCacheKey = () => "tg-city-life-depth-v2";
  return m;
}

const TG_CITY_SURFACE_GLSL = /* glsl */ `
  varying vec3 vCityWorld;
  varying float vGroundY;
  flat varying vec4 vSurf;
  flat varying float vBase;
  uniform float uNight;
  uniform float uYear;
  uniform float uTime;

  vec3 lin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }

  float h21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float n21(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
      mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm2(vec2 p) {
    return n21(p) * 0.56 + n21(p * 2.13 + 7.1) * 0.29 + n21(p * 4.41 + 19.3) * 0.15;
  }

  float boxIn(vec2 p, vec2 c, vec2 hs, vec2 aa) {
    vec2 d = abs(p - c) - hs;
    vec2 s = 1.0 - smoothstep(-aa, aa, d);
    return s.x * s.y;
  }

  float gridLine(vec2 p, vec2 sz, float w, vec2 aa) {
    vec2 q = abs(fract(p / sz) - 0.5) * sz;
    vec2 l = 1.0 - smoothstep(sz * 0.5 - w - aa, sz * 0.5 - w + aa, q);
    return 1.0 - l.x * l.y;
  }

  float fadeFine(vec2 aa, float size) {
    return 1.0 - smoothstep(size * 0.26, size * 0.62, max(aa.x, aa.y));
  }

  // Six whole-tile kiln firings, close enough in value to read as one clay roof.
  vec3 kilnTileSwatch(float h) {
    if (h < 0.18) return lin(vec3(0.812, 0.525, 0.369)); // honey-apricot
    if (h < 0.35) return lin(vec3(0.784, 0.482, 0.329)); // warm ochre-terra
    if (h < 0.55) return lin(vec3(0.761, 0.455, 0.314)); // classic terracotta
    if (h < 0.75) return lin(vec3(0.729, 0.427, 0.294)); // burnt sienna
    if (h < 0.90) return lin(vec3(0.725, 0.435, 0.314)); // warm russet
    return lin(vec3(0.682, 0.400, 0.286));               // deep kiln clay
  }

  // Silky Tiny Glade limewash intonaco with capillary rising damp & chalky salt line
  vec3 tgLimewash(vec3 c, vec2 W, vec2 aa, float footH) {
    float cloud = fbm2(W * 0.38);
    c *= 0.965 + smoothstep(0.32, 0.78, cloud) * 0.065;
    // Rain-wash vertical subtle streaks
    float streak = n21(vec2(W.x * 2.4, W.y * 0.22));
    c *= 0.985 + streak * 0.025;
    // Capillary rising damp & wavy chalky salt tide-line near ground
    float damp = 1.0 - smoothstep(0.05, 0.72 + 0.14 * sin(W.x * 2.1), footH);
    c = mix(c, c * vec3(0.76, 0.72, 0.68), damp * 0.32);
    float salt = exp(-pow((footH - (0.58 + 0.09 * n21(vec2(W.x * 1.8, 3.0)))) / 0.08, 2.0));
    c = mix(c, lin(vec3(0.91, 0.86, 0.77)), salt * 0.10 * fadeFine(aa, 0.45));
    // Occasional limewash flake revealing warm brick/tufa beneath
    float chip = step(0.993, h21(floor(W * 2.6))) * fadeFine(aa, 0.35);
    c = mix(c, lin(vec3(0.72, 0.43, 0.31)), chip * 0.30);
    return c * vec3(1.018, 1.0, 0.965);
  }

  // Opus testaceum brick courses (the wall under a Roman render) with sandy pozzolana mortar
  vec3 tgBrickCourses(vec2 p, vec2 aa, float key) {
    float course = 0.155, len = 0.43;
    float row = floor(p.y / course);
    vec2 q = vec2(p.x + mod(row + key * 3.0, 2.0) * len * 0.5, p.y);
    float bh = h21(floor(q / vec2(len, course)) + key * 17.0);
    vec3 brick = bh < 0.3 ? lin(vec3(0.69, 0.35, 0.24)) : bh < 0.7 ? lin(vec3(0.76, 0.42, 0.29)) : lin(vec3(0.82, 0.51, 0.36));
    float mortar = gridLine(q, vec2(len, course), 0.017, aa) * fadeFine(aa, course);
    return mix(brick, lin(vec3(0.74, 0.67, 0.56)), mortar * 0.72);
  }

  // Lime render over brick on a vernacular wall (SURF.plaster): two scales of limewash cloud, fresh patches, rain-wash
  // runs, render spalled back to the brick near the foot and the corners, scuffed corners, rising damp and its salt
  // line. bh: the building's own age/tone; dCorner: metres to the nearest building corner on this face.
  vec3 tgPlaster(vec3 c, vec2 Wp, vec2 aa, float footH, float bh, float style, float dCorner, inout float hgt) {
    float age = fract(bh * 7.13);
    // A wall washed red or orange is earth pigment in lime, chalked by sun and rain: a dusty terracotta rose, never the
    // orange of fresh paint. Only the red-orange washes are pulled toward their own grey (by how far red stands over
    // green); creams and ochres are left as they are. A whole front of such a wash in a low sun was the hot orange
    // the pixel gate is there to catch (art review 2026-12-03).
    float hotWash = smoothstep(0.38, 0.62, (c.r - c.g) / max(c.r, 1e-3));
    c = mix(c, vec3(dot(c, vec3(0.30, 0.55, 0.15))) * vec3(1.06, 1.0, 0.93), hotWash * 0.42);
    // the building's own wash: some fronts freshly limed, others dull and greyed; a warm/cool drift between batches
    c *= mix(vec3(1.04, 1.025, 1.0), vec3(0.94, 0.925, 0.905), age * 0.85);
    c *= mix(vec3(1.02, 0.995, 0.97), vec3(0.98, 0.995, 1.02), fract(bh * 3.71));
    if (style == 1.0) c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.0, 0.99, 0.96), 0.32);
    float washA = n21(Wp * vec2(0.55, 0.78) + bh * 13.0) * 0.65 + n21(Wp * vec2(1.3, 1.7) + 3.0) * 0.35;
    c *= 1.0 + (washA - 0.5) * 0.24;
    // capillary rising damp at the foot (cheap: seen from afar too)
    float tide = 0.58 + (n21(vec2(Wp.x * 1.25, 2.0)) - 0.5) * 0.36 + age * 0.12;
    float damp = 1.0 - smoothstep(tide - 0.38, tide, footH);
    c = mix(c, c * vec3(0.74, 0.74, 0.64), damp * 0.42);
    // everything finer only where a pixel is smaller than the feature (near walls)
    float near = fadeFine(aa, 1.8);
    if (near < 0.01) return c;
    float washB = n21(Wp * vec2(2.4, 3.1) + 4.1);
    float fine = fadeFine(aa, 0.85);
    float microSand = n21(Wp * vec2(9.5, 11.2) + bh * 5.0);
    c *= 1.0 + (washB - 0.5) * 0.15 * fine + (microSand - 0.5) * 0.09 * fadeFine(aa, 0.35);
    // the float's sweeps & scaffolding lime-lift bands in the render, long and nearly level
    float trowel = n21(vec2(Wp.x * 1.4 + n21(Wp * 0.7 + bh) * 2.4, Wp.y * 6.8 + bh * 3.0));
    float liftBand = sin(Wp.y * 2.2 + n21(Wp * 0.45 + bh * 7.0) * 1.6) * 0.5 + 0.5;
    c *= 1.0 + (trowel - 0.5) * 0.11 * fine + (liftBand - 0.5) * 0.06 * near;
    // fresh lime over patched render: soft-edged lighter rectangles
    vec2 cell = vec2(2.4, 1.7);
    vec2 pc = floor(Wp / cell);
    float patchSel = step(0.84, h21(pc + bh * 31.0));
    if (patchSel > 0.5) {
      vec2 pf = fract(Wp / cell) + (vec2(n21(Wp * 1.9), n21(Wp * 1.9 + 9.0)) - 0.5) * 0.10;
      float patchShape = boxIn(pf, vec2(0.5), vec2(0.34, 0.28), aa / cell + 0.02);
      c = mix(c, c * vec3(1.07, 1.06, 1.03), patchShape * 0.75 * near);
    }
    // rain-wash runs down the face, darker on old render
    float run = n21(vec2(Wp.x * 3.1 + bh * 5.0, Wp.y * 0.11));
    float runFine = n21(vec2(Wp.x * 7.8 + bh * 11.0, Wp.y * 0.28));
    c *= 1.0 - smoothstep(0.52, 0.84, run * 0.72 + runFine * 0.28) * (0.06 + 0.12 * age) * near;

    // Localized hairline lime-plaster craquelure cracks in aged patches (Villa Rustica)
    float craqPatch = smoothstep(0.60, 0.84, washA + age * 0.14) * fine;
    if (craqPatch > 0.005) {
      vec2 wC = Wp * 4.8 + vec2(washA * 2.1, washB * 2.3);
      float crA = pow(max(1e-5, clamp(1.0 - abs(sin(wC.x + wC.y * 0.74)), 0.0, 1.0)), 32.0);
      float crB = pow(max(1e-5, clamp(1.0 - abs(sin(wC.x * 0.66 - wC.y * 1.18 + 1.9)), 0.0, 1.0)), 32.0);
      float craq = clamp(max(crA, crB * 0.85), 0.0, 1.0) * craqPatch;
      c = mix(c, c * vec3(0.70, 0.65, 0.59), craq * 0.42);
      hgt -= craq * 0.0045;
    }

    // Flaking & peeling topcoat paint/limewash exposing darker weathered under-plaster with crisp pale lifted edges!
    float flakeField = n21(Wp * vec2(1.45, 1.85) + 53.0 + bh * 11.0) * 0.58 + n21(Wp * vec2(3.6, 4.1) + 9.0) * 0.42;
    float footBias = (1.0 - smoothstep(0.0, 1.95, footH)) * 0.17;
    float cornerBias = (1.0 - smoothstep(0.05, 1.05, dCorner)) * 0.19;
    // distress gathers where a wall is damp or knocked, in reaches some metres across; the open face stays whole
    // (an even scatter of blobs over every wall reads as pox, art review 2026-12-02)
    float distress = smoothstep(0.52, 0.84, n21(Wp * vec2(0.19, 0.15) + bh * 19.0));
    float flakeT = 0.86 - footBias * 0.95 - cornerBias * 0.75 - age * 0.05 - distress * 0.11;
    float flakeEdge = 0.015 + max(aa.x, aa.y) * 0.28;
    float flake = smoothstep(flakeT, flakeT + flakeEdge, flakeField) * near;
    float flakeRim = clamp(smoothstep(flakeT - 0.042, flakeT, flakeField) * near - flake, 0.0, 1.0);
    if (flake + flakeRim > 0.002) {
      vec3 underCoat = mix(c * vec3(0.84, 0.77, 0.70), lin(vec3(0.76, 0.66, 0.54)), 0.28);
      c = mix(c, c * vec3(1.11, 1.09, 1.04), flakeRim * 0.30);
      c = mix(c, underCoat, flake * 0.76);
      hgt += -flake * 0.005 + flakeRim * 0.002;
    }

    // render spalled all the way back to Roman opus testaceum brick: strongest at foot, corners & older walls
    float spallField = n21(Wp * vec2(0.95, 1.15) + 31.0 + bh * 7.0) * 0.62 + n21(Wp * vec2(2.3, 2.6) + 17.0) * 0.38;
    float spallT = 0.885 - footBias * 1.25 - cornerBias * 1.1 - age * 0.045 - distress * 0.085 - (style == 2.0 ? 0.04 : 0.0);
    float edgeW = 0.012 + max(aa.x, aa.y) * 0.25;
    float spall = smoothstep(spallT, spallT + edgeW, spallField) * near;
    float rim = (smoothstep(spallT - 0.05, spallT, spallField) * near - spall);
    if (spall + rim > 0.002) {
      vec3 under = style == 1.0
        ? mix(
            lin(vec3(0.46, 0.37, 0.27)),
            lin(vec3(0.32, 0.24, 0.17)),
            smoothstep(0.35, 0.68, sin(Wp.y * 28.0 + n21(Wp * 4.2) * 2.2) * 0.5 + 0.5) * 0.65 + (n21(Wp * vec2(12.0, 26.0)) - 0.5) * 0.35
          )
        : tgBrickCourses(Wp, aa, bh);
      c = mix(c, c * 1.10, clamp(rim, 0.0, 1.0) * 0.35);
      c = mix(c, under, spall);
      hgt += -spall * 0.012 + clamp(rim, 0.0, 1.0) * 0.003;
    }
    hgt += (washB - 0.5) * 0.0015;
    // corners: the arris rubbed pale, then grimed by hands, hubs and dogs at street height
    if (dCorner < 1.2) {
      float arris = 1.0 - smoothstep(0.02, 0.06 + aa.x, dCorner);
      c = mix(c, c * 1.09, arris * 0.65 * (1.0 - spall));
      float scuff = (1.0 - smoothstep(0.12, 0.55 + 0.2 * n21(Wp * 3.0), dCorner)) * (1.0 - smoothstep(0.6, 1.5, footH));
      c = mix(c, c * vec3(0.79, 0.75, 0.70), scuff * 0.48);
    }
    // the wavy salt tide line above the damp, creeping damp base moss, and street splash at the very foot
    if (footH < 1.3) {
      float salt = exp(-pow((footH - tide) / 0.048, 2.0)) * smoothstep(0.32, 0.74, washB);
      c = mix(c, lin(vec3(0.93, 0.90, 0.83)), salt * 0.38 * fine);
      float baseMoss = (1.0 - smoothstep(0.02, 0.56 + (washA - 0.5) * 0.28, footH)) * smoothstep(0.46, 0.80, washA * 0.6 + washB * 0.4);
      c = mix(c, lin(vec3(0.28, 0.44, 0.18)), baseMoss * 0.44);
      float splash = 1.0 - smoothstep(0.0, 0.28 + n21(Wp * 4.0) * 0.14, footH);
      c = mix(c, c * vec3(0.62, 0.56, 0.48), splash * 0.44);
    }
    return c;
  }

  // Multi-quarry Tivoli travertine / Anio tufa ashlar courses with sedimentary strata, calcite veins, recessed mortar & pale bevel arris
  vec3 tgAshlar(vec2 p, float course, float len, vec2 aa, vec3 tint) {
    float row = floor(p.y / course);
    vec2 q = vec2(p.x + mod(row, 2.0) * len * 0.5, p.y);
    vec2 id = floor(q / vec2(len, course));
    float h = h21(id);
    float h2 = h21(id + 13.7);
    // Subtle multi-stone quarry variation (travertine ivory, honey limestone, warm tufa, dove stone)
    vec3 quarry = h2 < 0.35 ? vec3(1.04, 1.01, 0.96)
                : h2 < 0.65 ? vec3(1.01, 0.96, 0.88)
                : h2 < 0.85 ? vec3(0.94, 0.89, 0.82)
                            : vec3(0.93, 0.94, 0.92);
    float vein = n21(vec2(p.x * 2.2 + h * 7.0, p.y * 6.5));
    // Horizontal Tiburtine travertine sedimentary laminae + occasional diagonal oolitic calcite vein
    float strata = sin(p.y * 38.0 + h * 11.0 + vein * 3.4) * 0.5 + 0.5;
    float thinSeam = smoothstep(0.76, 0.95, strata) * fadeFine(aa, course * 0.8);
    vec3 stone = tint * quarry * (0.90 + 0.16 * h) * (0.95 + 0.08 * vein);
    stone = mix(stone, stone * vec3(0.84, 0.80, 0.73), thinSeam * 0.24);
    if (h2 < 0.40) {
      float calcVein = pow(max(1e-5, clamp(1.0 - abs(sin((p.x * 0.7 + p.y * 0.55) * 6.5 + vein * 3.2 + h * 9.0)), 0.0, 1.0)), 22.0);
      stone = mix(stone, lin(vec3(0.94, 0.90, 0.81)), calcVein * 0.24 * fadeFine(aa, course));
    }
    float mortar = gridLine(q, vec2(len, course), 0.032, aa);
    float bevel = gridLine(q, vec2(len, course), 0.078, aa) - mortar;
    stone = mix(stone, mix(stone * 1.12, lin(vec3(0.93, 0.88, 0.78)), 0.22), clamp(bevel, 0.0, 1.0) * 0.58 * fadeFine(aa, course));
    return mix(stone, tint * vec3(0.54, 0.49, 0.44), mortar * fadeFine(aa, course));
  }
`;

export function createTinyGladeCityMaterial(
  uniforms: CityUniforms,
  voxel = 0
): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.88,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    injectCityLifeVertex(shader, uniforms);
    shader.uniforms["uNight"] = uniforms.uNight;
    shader.uniforms["uTime"] = uniforms.uTime;
    shader.uniforms["uVoxel"] = { value: voxel };
    shader.uniforms["uRealityActive"] = uniforms.uRealityActive ?? { value: 0 };
    shader.uniforms["uRealityBounds"] = uniforms.uRealityBounds ?? { value: new Vector4(4500, 1 / 9000, 0, 0) };
    shader.uniforms["uRealityTexA"] = uniforms.uRealityTexA ?? { value: null };
    shader.uniforms["uRealityTexB"] = uniforms.uRealityTexB ?? { value: null };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec4 surf;
        attribute float base;
        attribute float wdir;
        varying vec3 vCityWorld;
        flat varying vec4 vSurf;
        flat varying float vBase;
        flat varying float vWdir;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vCityWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vSurf = surf;
        vBase = base;
        vWdir = wdir;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uVoxel;
        uniform float uRealityActive;
        uniform vec4 uRealityBounds;
        uniform sampler2D uRealityTexA;
        uniform sampler2D uRealityTexB;
        flat varying float vWdir;
        ${TG_CITY_SURFACE_GLSL}`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float tgAlphaTag = 0.88;
        float tgRoughMod = 0.0;
        float tgH = 0.0;
        // analytic relief: the world-space gradient of a height field the surface paints (roof tiles), so the normal
        // tilts without screen-space derivatives (a derivative bump on every city fragment cost ~25% at street level)
        vec3 tgGradW = vec3(0.0);
        {
          vec3 P = vCityWorld;
          vec3 rawN = cross(dFdx(P), dFdy(P));
          vec3 N = length(rawN) > 1e-8 ? normalize(rawN) : vec3(0.0, 1.0, 0.0);
          float kind = floor(vSurf.x / 10.0 + 0.01);
          float style = vSurf.x - kind * 10.0;
          float A = vSurf.y / 25.0, B = vSurf.z / 25.0;
          float flags = vSurf.w;
          bool stoneBase = mod(flags, 2.0) > 0.5;
          bool front = mod(floor(flags / 2.0), 2.0) > 0.5;

          vec3 c = lin(diffuseColor.rgb);
          vec3 emit = vec3(0.0);
          bool vertical = abs(N.y) < 0.36;
          vec2 t2 = vec2(cos(vWdir), sin(vWdir));
          vec2 W = vec2(dot(P.xz, t2), P.y - vBase);
          vec2 aaW = fwidth(W) + 1e-4;
          float footH = max(0.0, P.y - vGroundY);

          // Lime render, once for both the shader-windowed facades (far hulls, plain houses) and the vernacular
          // blueprints' walls with real openings (SURF.plaster): one inlined copy keeps the material lean
          if ((kind == 1.0 || kind == 10.0) && vertical) {
            float dCorner = 99.0;
            if (kind == 10.0) {
              float faceW = vSurf.y / 5.0;
              float u = W.x - vBase;
              if (faceW > 0.1) {
                if (mod(floor(flags / 4.0), 2.0) > 0.5) dCorner = min(dCorner, abs(u));
                if (mod(floor(flags / 8.0), 2.0) > 0.5) dCorner = min(dCorner, abs(faceW - u));
              }
            }
            c = tgPlaster(c, vec2(W.x, footH), aaW, footH, h21(vec2(floor(vGroundY * 7.0), 3.1)), kind == 10.0 ? style : 0.0, dCorner, tgH);
            float pBumpFade = fadeFine(aaW, 0.38);
            if (pBumpFade > 0.01) {
              float pG1 = n21(vec2(W.x * 5.2, footH * 6.4) + 3.1) - 0.5;
              float pG2 = n21(vec2(W.x * 2.1, footH * 9.5) + 11.7) - 0.5;
              tgGradW = vec3(t2.x, 0.0, t2.y) * pG1 * 0.18 * pBumpFade + vec3(0.0, 1.0, 0.0) * (pG2 * 0.16 + tgH * 8.0) * pBumpFade;
            }
            tgRoughMod = 0.05;
          }
          if (kind == 1.0 && vertical) {
            // --- Tiny Glade Limewash & Roman Insula / Domus Facade (shader windows) ---
            float floorH = max(A, 2.6), bay = max(B, 2.4);
            float fl = floor(W.y / floorH);
            vec2 cellP = vec2(mod(W.x, bay), mod(W.y, floorH));
            vec2 cellId = vec2(floor(W.x / bay), fl);
            float rnd = h21(cellId + floor(vBase));
            float detail = fadeFine(aaW, 0.58);
            if (stoneBase && W.y < 1.15) {
              c = tgAshlar(W, 0.52, 1.12, aaW, lin(vec3(0.84, 0.79, 0.70)));
            }

            vec2 ws = vec2(0.45, 0.60); float sill = 1.0; float keep = 1.0; float shutters = 0.0;
            if (style == 0.0) { ws = vec2(0.42, 0.56); sill = 0.95; keep = 0.92; shutters = 0.80; }
            else if (style == 1.0) { ws = vec2(0.35, 0.42); sill = 1.52; keep = 0.54; shutters = 0.50; }
            else if (style == 2.0) { ws = vec2(0.32, 0.38); sill = 1.60; keep = 0.45; }
            else if (style == 3.0) { ws = vec2(0.38, 0.50); sill = 1.00; keep = 0.85; shutters = 0.55; }
            else if (style == 4.0) { ws = vec2(0.45, 0.78); sill = 0.85; keep = 1.00; shutters = 0.70; }
            else if (style == 5.0) { ws = vec2(bay * 0.42, floorH * 0.32); sill = floorH * 0.18; keep = 1.0; }
            else if (style == 6.0) { ws = vec2(0.15, 0.46); sill = 1.20; keep = 0.62; }
            else if (style == 7.0) { ws = vec2(0.30, 0.35); sill = 1.70; keep = 0.40; }
            else if (style == 8.0) { ws = vec2(bay * 0.38, floorH * 0.30); sill = 0.90; keep = 1.0; }
            else if (style == 9.0) { keep = 0.0; }

            if (style == 0.0 && fl >= 1.0) {
              float belt = 1.0 - smoothstep(0.08, 0.08 + aaW.y, abs(cellP.y - 0.08));
              c = mix(c, lin(vec3(0.88, 0.82, 0.72)), belt * 0.75 * detail);
            }
            if (style == 3.0 && fl >= 1.0) {
              float post = 1.0 - smoothstep(0.08, 0.08 + aaW.x, abs(mod(W.x, 1.6) - 0.8));
              float rail = 1.0 - smoothstep(0.07, 0.07 + aaW.y, abs(cellP.y - floorH * 0.05));
              c = mix(c, lin(vec3(0.34, 0.23, 0.15)), max(post, rail) * detail);
            }

            bool groundFloor = fl < 0.5;
            vec2 wc = vec2(bay * 0.5, sill + ws.y);
            float win = 0.0, frame = 0.0, shut = 0.0, door = 0.0, hasWin = 0.0;
            if (rnd < keep && !(groundFloor && style == 5.0)) {
              hasWin = 1.0;
              win = boxIn(cellP, wc, ws, aaW);
              frame = boxIn(cellP, wc, ws + 0.11, aaW) - win;
              if (shutters > 0.0 && h21(cellId * 1.7) < shutters) {
                shut = boxIn(cellP, wc - vec2(ws.x + 0.26, 0.0), vec2(0.23, ws.y), aaW)
                     + boxIn(cellP, wc + vec2(ws.x + 0.26, 0.0), vec2(0.23, ws.y), aaW);
              }
            }
            if (groundFloor && front && h21(cellId * 3.1) < 0.45) {
              win = 0.0; shut = 0.0; hasWin = 0.0;
              door = boxIn(cellP, vec2(bay * 0.5, 1.1), vec2(0.60, 1.10), aaW);
              frame = boxIn(cellP, vec2(bay * 0.5, 1.1), vec2(0.74, 1.24), aaW) - door;
            }
            float sillBand = (style == 8.0 || style == 5.0) ? 0.0 : boxIn(cellP, wc - vec2(0.0, ws.y + 0.13), vec2(ws.x + 0.21, 0.06), aaW) * hasWin;
            float lintelBand = (style == 0.0 || style == 1.0) ? boxIn(cellP, wc + vec2(0.0, ws.y + 0.15), vec2(ws.x + 0.19, 0.07), aaW) * hasWin : 0.0;

            // Slate-plum antique casement reveal by day; warm honey-ochre glow strictly at Dusk/Night!
            float inY = clamp((cellP.y - (wc.y - ws.y)) / max(0.01, 2.0 * ws.y), 0.0, 1.0);
            vec3 glassDay = lin(vec3(0.22, 0.21, 0.27)) * mix(1.08, 0.68, inY);
            vec3 shutterCol = rnd < 0.35 ? lin(vec3(0.41, 0.50, 0.38)) // sage green shutter
                            : rnd < 0.70 ? lin(vec3(0.47, 0.33, 0.22)) // warm walnut shutter
                                         : lin(vec3(0.62, 0.46, 0.28)); // ochre timber shutter
            c = mix(c, lin(vec3(0.89, 0.84, 0.76)), max(frame, sillBand) * detail);
            c = mix(c, lin(vec3(0.74, 0.39, 0.26)), lintelBand * detail);
            c = mix(c, shutterCol, clamp(shut, 0.0, 1.0) * detail);
            c = mix(c, glassDay, max(win * (style == 5.0 ? 0.35 : 1.0), door) * detail);

            // A window is closed by a timber lattice (the Roman transenna, the later leaded quarry), never a blank
            // pane: dark diamonds on the reveal by day, the lamp shining through them at dusk. Beyond the distance
            // where a diamond is a pixel the window keeps the lattice's average, so it neither darkens nor flares.
            float lattice = 0.0;
            if (style != 5.0) {
              vec2 latP = (cellP - wc) / 0.21;
              float latD = max(abs(fract(latP.x + latP.y) - 0.5), abs(fract(latP.x - latP.y) - 0.5));
              lattice = mix(0.36, smoothstep(0.38, 0.44, latD), fadeFine(aaW, 0.16)) * win;
              c = mix(c, lin(vec3(0.27, 0.19, 0.13)), lattice * 0.85 * detail);
            }
            // Tiny Glade dusk & night interior glow: honey-gold / candle-amber panes through the dark lattice,
            // preserving crisp dark timber transennae while casting soft warm spill onto frames, sills & shutters!
            float cellH = h21(cellId * 2.3 + 7.0);
            float nightOn = smoothstep(0.16, 0.78, uNight);
            float lit = step(0.46, cellH) * nightOn;
            if (lit > 0.005) {
              float warmVar = h21(cellId * 5.1 + 19.0);
              vec3 winWarm = warmVar < 0.35 ? vec3(1.04, 0.70, 0.24)
                           : warmVar < 0.72 ? vec3(0.96, 0.60, 0.20)
                                            : vec3(0.90, 0.49, 0.16);
              float flick = 0.94 + 0.06 * sin(uTime * 3.4 + warmVar * 47.0 + cellId.x * 2.1);
              emit += winWarm * flick * lit * win * detail * (1.0 - lattice * 0.90);
              // Soft warm window-light spill washing over the stone sill, jamb frame & inner shutter edges
              vec2 wOff = (cellP - wc) / (ws + vec2(0.50, 0.62));
              wOff.y += 0.14;
              float spill = exp(-dot(wOff, wOff) * 2.95) * (1.0 - win * 0.88) * lit * detail;
              float catchMask = 0.10 + 0.22 * max(frame, sillBand) + 0.12 * clamp(shut, 0.0, 1.0);
              emit += winWarm * vec3(1.0, 0.84, 0.58) * spill * catchMask * flick;
            }
            // Ground-floor open shopfronts & doorways glow warmly along twilight streets
            if (door > 0.005 || (groundFloor && front && nightOn > 0.01)) {
              float doorLit = step(0.56, h21(cellId * 4.7 + 13.0)) * nightOn;
              if (doorLit > 0.005) {
                vec2 dOff = (cellP - vec2(bay * 0.5, 1.25)) / vec2(0.95, 1.25);
                float dSpill = exp(-dot(dOff, dOff) * 2.6) * doorLit * detail;
                vec3 shopWarm = vec3(0.96, 0.58, 0.19);
                emit += shopWarm * (door * 0.62 + dSpill * (0.14 + 0.22 * frame));
              }
            }
          } else if (kind == 10.0 && vertical) {
            // (rendered above with the facades)
          } else if (kind == 6.0 && vertical) {
            // --- Typed Glass / Transenna Window Panes (SURF.glass): dark diamond lattice by day, warm glow at dusk ---
            vec2 latP = W / 0.21;
            float latD = max(abs(fract(latP.x + latP.y) - 0.5), abs(fract(latP.x - latP.y) - 0.5));
            float lattice = mix(0.36, smoothstep(0.38, 0.44, latD), fadeFine(aaW, 0.16));
            c = mix(c, lin(vec3(0.27, 0.19, 0.13)), lattice * 0.85);
            float nightOn = smoothstep(0.16, 0.78, uNight);
            if (nightOn > 0.005) {
              float roomN = n21(vec2(W.x * 0.34, footH * 0.32) + floor(vGroundY * 5.0) * 1.9);
              float lit = smoothstep(0.44, 0.58, roomN) * nightOn;
              float flick = 0.94 + 0.06 * sin(uTime * 3.6 + roomN * 39.0);
              emit += vec3(0.98, 0.64, 0.22) * flick * lit * (1.0 - lattice * 0.90);
            }
          } else if (kind == 0.0 && uNight > 0.10) {
            // True 3D vernacular recessed window panes (#302a30 / #302830), hanging arcade oil lanterns
            // (#e8a849), and bakery oven embers (#dd682d / #e7913e) baked on SURF.plain!
            vec3 rawC = diffuseColor.rgb;
            float nightOn = smoothstep(0.16, 0.78, uNight);
            if (vertical && length(rawC - vec3(0.1882, 0.1610, 0.1882)) < 0.022) {
              // Dedicated 3D vernacular insula/domus window aperture: diamond timber transenna + warm room light
              vec2 latP = W / 0.21;
              float latD = max(abs(fract(latP.x + latP.y) - 0.5), abs(fract(latP.x - latP.y) - 0.5));
              float lattice = mix(0.36, smoothstep(0.38, 0.44, latD), fadeFine(aaW, 0.16));
              c = mix(c, lin(vec3(0.24, 0.17, 0.12)), lattice * 0.88 * nightOn);
              float roomN = n21(vec2(W.x * 0.36, footH * 0.34) + floor(vGroundY * 5.0) * 2.3);
              float lit = smoothstep(0.45, 0.58, roomN) * nightOn;
              if (lit > 0.005) {
                vec3 winWarm = mix(vec3(0.94, 0.58, 0.19), vec3(1.04, 0.70, 0.25), smoothstep(0.58, 0.86, roomN));
                float flick = 0.94 + 0.06 * sin(uTime * 3.5 + roomN * 43.0);
                emit += winWarm * flick * lit * (1.0 - lattice * 0.89);
              }
            } else if (length(rawC - vec3(0.9098, 0.6588, 0.2863)) < 0.028) {
              // Hanging arcade oil lantern glass core (#e8a849 in taberna rows & baths)
              float flick = 0.90 + 0.10 * sin(uTime * 6.4 + P.x * 1.9 + P.z * 2.1);
              emit += vec3(1.18, 0.74, 0.24) * nightOn * 1.35 * flick;
            } else if (length(rawC - vec3(0.8667, 0.4078, 0.1765)) < 0.032 || length(rawC - vec3(0.9059, 0.5686, 0.2431)) < 0.032) {
              // Domed bakery furnus hearth embers (#dd682d / #e7913e)
              float flick = 0.86 + 0.14 * sin(uTime * 8.2 + P.x * 2.7 + P.z * 2.3);
              emit += vec3(1.10, 0.50, 0.14) * (0.35 + nightOn * 1.15) * flick;
            }
          } else if (kind == 2.0) {
            // --- Tiny Glade Kiln-Fired Terracotta / Slate / Lead Roof ---
            vec2 R = vec2(dot(P.xz, t2), P.y / max(0.22, length(N.xz)));
            vec2 aaR = fwidth(R) + 1e-4;
            // the mesher gives a roof its eave height (base) and rise (b): grade the tiles from eave to ridge
            float rise = B;
            float gradT = rise > 0.08 ? clamp((P.y - vBase) / rise, 0.0, 1.0) : 0.5;
            float roofKey = h21(vec2(floor(vBase * 9.0 + 0.5) + floor(c.r * 29.0) * 0.17, floor(rise * 13.0 + 0.5) + floor(c.g * 31.0) * 0.19) + 0.37);
            float northness = clamp(-N.z / max(0.2, length(N.xz)), -1.0, 1.0);
            if (style == 0.0 || style == 4.0) {
              float col = floor(R.x / 0.34);
              float row = floor(R.y / 0.44);
              float course = fract(R.y / 0.44);
              float tileHash = h21(vec2(col, row) + floor(vBase * 0.5) + roofKey * 41.0);
              // per-axis filtering: columns fade with the along-eave derivative, courses with the up-slope one
              float colFade = 1.0 - smoothstep(0.34 * 0.12, 0.34 * 0.33, aaR.x);
              float rowFade = 1.0 - smoothstep(0.44 * 0.12, 0.44 * 0.33, aaR.y);
              float tileDetail = min(colFade, rowFade);
              // Five quiet, weathered Mediterranean clay families (pale buff-straw, dulled terracotta, aged umber,
              // dusty rose-clay, lichened ochre) so aerial and district views never merge into one orange mass.
              float age = fract(roofKey * 5.31);
              float fam = fract(roofKey * 11.73);
              vec3 famTint = fam < 0.22 ? vec3(1.06, 1.05, 0.96)
                           : fam < 0.44 ? vec3(0.95, 0.94, 0.92)
                           : fam < 0.66 ? vec3(0.82, 0.78, 0.75)
                           : fam < 0.84 ? vec3(0.96, 0.88, 0.87)
                                        : vec3(0.92, 0.93, 0.82);
              float famSat = fam < 0.22 ? 0.48 : fam < 0.44 ? 0.64 : fam < 0.66 ? 0.50 : fam < 0.84 ? 0.56 : 0.52;
              c = mix(vec3(dot(c, vec3(0.30, 0.59, 0.11))), c, famSat - age * 0.10) * famTint;
              vec3 kiln = kilnTileSwatch(tileHash) / lin(vec3(0.761, 0.455, 0.314));
              c *= mix(vec3(1.0), kiln, 0.85 * tileDetail + 0.20 * (1.0 - tileDetail));
              // firing and wear tile by tile, stronger than the swatch alone: the chequer of a hand-made roof
              c *= 1.0 + (h21(vec2(col, row) * 1.93 + roofKey * 57.0) - 0.5) * 0.24 * tileDetail;
              // weather in metre-wide patches that still read from across the city: sooty, bleached, lichen-greyed
              float patchA = n21(R * vec2(0.31, 0.42) + roofKey * 31.0);
              float patchB = n21(R * vec2(0.93, 1.21) + roofKey * 7.0);
              float farPatch = 1.0 - smoothstep(2.2, 7.5, max(aaR.x, aaR.y));
              c *= 1.0 + ((patchA * 0.65 + patchB * 0.35) - 0.5) * 0.32 * farPatch;
              float greyed = smoothstep(0.56, 0.84, patchA * 0.7 + patchB * 0.3 + age * 0.14) * farPatch;
              vec3 greyedCol = mix(lin(vec3(0.55, 0.51, 0.44)), lin(vec3(0.49, 0.52, 0.41)), step(0.5, fract(roofKey * 3.1)));
              c = mix(c, greyedCol, greyed * (0.26 + 0.22 * age));
              // whole-house age: muted russet tiles to old browned clay; each slope weathers on its own
              c *= mix(vec3(1.02, 0.99, 0.95), vec3(0.90, 0.87, 0.84), age);
              float slopeKey = h21(vec2(length(N.xz) > 0.02 ? floor(atan(N.z, N.x) * 1.27 + 0.5) : 9.0, roofKey * 7.0));
              c *= 0.92 + 0.16 * slopeKey;
              // eaves stay damp and dark, ridges bleach pale warm cream in the sun
              float eaves = 1.0 - smoothstep(0.0, 0.38, gradT + (n21(R * 0.7) - 0.5) * 0.16);
              c = mix(c, c * vec3(0.74, 0.69, 0.64), eaves * 0.44);
              float ridgeSun = smoothstep(0.52, 0.98, gradT);
              c = mix(c, c * vec3(1.04, 1.02, 0.96), ridgeSun * 0.32);
              // Pull overly-hot orange clay gently toward dusty sun-chalked earth so Trastevere & aerial views stay quiet
              {
                float rMax = max(c.r, max(c.g, c.b));
                float hotOrangeRoof = smoothstep(0.32, 0.68, (c.r - c.b) / max(rMax, 1e-4)) * smoothstep(0.02, 0.18, c.r - c.g);
                float rLuma = dot(c, vec3(0.30, 0.59, 0.11));
                c = mix(c, vec3(rLuma) * vec3(1.06, 0.98, 0.90), hotOrangeRoof * 0.38);
              }
              // rain runs down the tile channels from ridge to eave
              float runs = n21(vec2(R.x * 2.9 + roofKey * 9.0, R.y * 0.16));
              c *= 1.0 - smoothstep(0.54, 0.86, runs) * (0.06 + 0.10 * age) * (1.0 - gradT * 0.45);
              if (max(colFade, rowFade) > 0.01) {
                // replaced tiles: a few bright new ones, a few dark old ones
                float swap = h21(vec2(col, row) * 1.31 + roofKey * 3.0);
                c = mix(c, c * vec3(1.18, 1.03, 0.88), step(0.96, swap) * tileDetail);
                c = mix(c, c * vec3(0.76, 0.72, 0.69), step(swap, 0.035) * tileDetail);
                c *= 0.98 + 0.04 * n21(R * 2.8 + tileHash * 17.0) * tileDetail;
                // half-round imbrices over the tegula joints, and the lap of each course
                float f = fract(R.x / 0.34);
                float dImb = min(f, 1.0 - f) / 0.2;
                float imb = sqrt(max(0.0, 1.0 - dImb * dImb));
                float lap = 1.0 - smoothstep(0.015, 0.12 + aaR.y, course);
                float lip = smoothstep(0.12, 0.17, course) * (1.0 - smoothstep(0.17, 0.23, course));
                c *= 1.0 - 0.17 * lap * rowFade;
                c = mix(c, mix(c * 1.10, lin(vec3(0.91, 0.71, 0.54)), 0.28), lip * rowFade * 0.55);
                // (the imbrex columns average to the same darkening the pattern has, so they fade without a jump)
                c *= 1.0 - mix(0.07, mix(0.12, (1.0 - imb) * 0.1, step(dImb, 1.0)), colFade);
                // the imbrex's round across the slope, and each course lying a little proud at its lower lip
                float dImbdRx = (f < 0.5 ? 1.0 : -1.0) / (0.34 * 0.2);
                float slopeX = clamp(step(dImb, 0.97) * (-dImb / max(0.35, imb)) * dImbdRx * 0.035, -1.2, 1.2);
                float slopeY = -0.018 / 0.44 + (1.0 - smoothstep(0.0, 0.12, course)) * 0.3;
                vec3 Tx = vec3(t2.x, 0.0, t2.y);
                vec3 rawTy = cross(N, Tx);
                vec3 Ty = length(rawTy) > 1e-5 ? normalize(rawTy) : vec3(0.0, 1.0, 0.0);
                Ty *= sign(Ty.y + 1e-4);
                // relief fades first: a normal that flips from pixel to pixel is the grain
                float colRelief = 1.0 - smoothstep(0.34 * 0.06, 0.34 * 0.2, aaR.x);
                float rowRelief = 1.0 - smoothstep(0.44 * 0.06, 0.44 * 0.2, aaR.y);
                tgGradW = Tx * slopeX * 0.45 * colRelief + Ty * slopeY * 0.25 * rowRelief;
              }
              // Ringed crustose Xanthoria ochre & Parmelia sage lichens + lush Villa Rustica bryophyte eave moss
              float lich = smoothstep(0.80, 0.93, n21(R * 0.95 + roofKey * 23.0) * 0.68 + n21(R * 2.4 + 3.0) * 0.32 + age * 0.06 + northness * 0.03) * (1.0 - smoothstep(0.5, 1.6, max(aaR.x, aaR.y)));
              vec3 roofLichCol = mix(lin(vec3(0.78, 0.66, 0.31)), lin(vec3(0.68, 0.72, 0.54)), step(0.55, h21(floor(R * 1.4))));
              c = mix(c, roofLichCol, lich * 0.38);
              float moss = eaves * smoothstep(0.46, 0.80, fbm2(R * 1.55 + 5.0)) * (0.35 + 0.65 * smoothstep(-0.4, 0.7, northness)) * (0.48 + age * 0.85);
              vec3 eaveMossCol = mix(lin(vec3(0.24, 0.38, 0.14)), lin(vec3(0.44, 0.60, 0.21)), n21(R * 4.5));
              c = mix(c, eaveMossCol, clamp(moss, 0.0, 1.0) * 0.48);
              // the mortared ridge and the dark lip of the eave course
              float ridge = smoothstep(0.955, 0.985, gradT) * step(0.3, rise);
              c = mix(c, c * vec3(1.12, 1.06, 0.98), ridge * 0.5);
              float eaveLip = (1.0 - smoothstep(0.0, 0.035, gradT)) * step(0.3, rise);
              c = mix(c, c * 0.62, eaveLip * 0.6);
            } else if (style == 1.0) {
              vec2 id = floor(vec2(R.x / 0.50 + floor(R.y / 0.32) * 0.5, R.y / 0.32));
              c *= 0.88 + 0.18 * h21(id);
              c *= 1.0 - 0.28 * gridLine(vec2(R.x + floor(R.y / 0.32) * 0.25, R.y), vec2(0.50, 0.32), 0.02, aaR) * fadeFine(aaR, 0.32);
            } else if (style == 2.0) {
              // Bundled reed thatch: stepped horizontal bundle tiers, fine vertical reed stalks, mossy damp eaves & sun-bleached crown
              float tFine = fadeFine(aaR, 0.16);
              float tTier = fadeFine(aaR, 0.42);
              float bundleCol = floor(R.x / 0.28);
              float tierRow = floor(R.y / 0.38);
              float tierFrac = fract(R.y / 0.38);
              float stalkA = n21(vec2(R.x * 16.0 + tierRow * 1.7, R.y * 1.4));
              float stalkB = n21(vec2(R.x * 34.0 + bundleCol * 3.1, R.y * 2.6));
              float bundleTone = 0.88 + 0.24 * h21(vec2(bundleCol, tierRow) + roofKey * 19.0);
              float lapShadow = 1.0 - smoothstep(0.0, 0.18, tierFrac);
              float lapRim = smoothstep(0.16, 0.26, tierFrac) * (1.0 - smoothstep(0.26, 0.44, tierFrac));
              vec3 strawSun = lin(vec3(0.68, 0.58, 0.36));
              vec3 strawOld = lin(vec3(0.46, 0.39, 0.26));
              c = mix(c, mix(strawOld, strawSun, smoothstep(0.15, 0.85, gradT * 0.7 + stalkA * 0.3)), 0.35);
              c *= mix(1.0, bundleTone * (0.84 + 0.24 * stalkA + 0.12 * stalkB * tFine), tTier);
              c *= 1.0 - 0.26 * lapShadow * tTier;
              c *= 1.0 + 0.10 * lapRim * tTier;
              // Damp sage-olive moss tucked along lower shady eaves
              float thatchMoss = (1.0 - smoothstep(0.0, 0.42, gradT)) * smoothstep(0.46, 0.80, fbm2(R * 1.6 + roofKey * 7.0));
              c = mix(c, lin(vec3(0.27, 0.38, 0.18)), thatchMoss * 0.44);
              vec3 TxT = vec3(t2.x, 0.0, t2.y);
              vec3 rawTyT = cross(N, TxT);
              vec3 TyT = length(rawTyT) > 1e-5 ? normalize(rawTyT) : vec3(0.0, 1.0, 0.0);
              TyT *= sign(TyT.y + 1e-4);
              tgGradW = (TxT * (stalkB - 0.5) * 0.38 * tFine + TyT * (lapShadow * 0.45 - 0.06) * tTier);
              tgRoughMod = 0.07;
            } else if (style == 3.0) {
              // Standing-seam lead / gilt-bronze dome & basilica roof
              float seam = 1.0 - smoothstep(0.0, 0.05 + aaR.x, abs(fract(R.x / 0.62) - 0.5) * 0.62);
              c = mix(c, c * 1.14, seam * 0.55 * fadeFine(aaR, 0.62));
              c *= 0.94 + 0.09 * fbm2(R * 1.2);
              tgRoughMod = -0.18;
            }
          } else if (kind == 3.0) {
            // --- Roman Silex Voronoi Basalt Streets & Opus Sectile Forum Squares ---
            vec2 G = P.xz;
            vec2 aaG = fwidth(G) + 1e-4;
            float sz = max(A, 0.35);
            if (style == 0.0) {
              vec2 g = G / sz; vec2 i = floor(g); vec2 f = fract(g);
              float d1 = 9.0, d2 = 9.0; vec2 bestCell = i;
              for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
                vec2 o = vec2(float(x), float(y));
                vec2 r = o + vec2(h21(i + o), h21(i + o + 3.1)) - f;
                float d = dot(r, r);
                if (d < d1) { d2 = d1; d1 = d; bestCell = i + o; } else if (d < d2) d2 = d;
              }
              float gap = sqrt(d2) - sqrt(d1);
              float edge = 1.0 - smoothstep(0.035, 0.085, gap);
              float ch = h21(bestCell);
              // Fitted silex: slate to warm grey, a brown stone here and there, each trodden paler toward its middle,
              // in dark earth joints that moss over where the street stays damp. groundRelief.ts raises the close-up
              // stones in these same colours: keep the two in step.
              vec3 silex = mix(lin(vec3(0.36, 0.36, 0.40)), lin(vec3(0.48, 0.46, 0.43)), ch);
              silex = mix(silex, lin(vec3(0.43, 0.39, 0.35)), step(0.82, h21(bestCell + 5.7)));
              silex *= 0.94 + 0.12 * smoothstep(0.05, 0.40, gap);
              vec3 joint = mix(lin(vec3(0.23, 0.21, 0.18)), lin(vec3(0.28, 0.32, 0.18)), smoothstep(0.55, 0.85, n21(G * 0.3)));
              float stoneDetail = fadeFine(aaG, sz);
              // beyond the stones the street keeps their average, joints included: it must not lighten with distance
              c = mix(mix(silex, joint, 0.16), mix(silex, joint, edge), stoneDetail);
              tgRoughMod = -0.06 * (1.0 - edge);
            } else if (style == 2.0) {
              float row = floor(G.y / 0.32);
              vec2 q = vec2(G.x + row * 0.16, G.y);
              float ch = h21(floor(q / 0.32));
              c *= 0.88 + 0.20 * ch;
              c = mix(c, lin(vec3(0.48, 0.46, 0.38)), 0.32 * gridLine(q, vec2(0.32), 0.03, aaG) * fadeFine(aaG, 0.32));
            } else if (style == 1.0 || style == 5.0) {
              // Veined Roman travertine / marble flagstones & herringbone brick walkways: slab-to-slab shade shifts,
              // directional mineral veining, fine wear cracks, dusty/mossy joints & tactile normal micro-relief!
              vec2 s = style == 1.0 ? vec2(sz * 1.5, sz) : vec2(0.42, 0.20);
              float row = floor(G.y / s.y);
              vec2 q = vec2(G.x + row * s.x * 0.5, G.y);
              vec2 cellId = floor(q / s);
              float sh = h21(cellId);
              float sFine = fadeFine(aaG, s.y * 0.55);
              float sJoint = fadeFine(aaG, s.y);
              float vein = fbm2(vec2(G.x * 2.6 + sh * 11.0, G.y * 1.1 + fbm2(G * 1.4) * 1.2));
              float grit = n21(G * 15.0 + sh * 7.0);
              float crackV = abs(fbm2(G * 2.8 + vec2(sh * 5.0, vein * 0.6)) - 0.5);
              float crack = (1.0 - smoothstep(0.008, 0.026, crackV)) * sFine;
              c *= (0.90 + 0.17 * sh) * (0.93 + 0.14 * vein * sJoint + (grit - 0.5) * 0.09 * sFine);
              c = mix(c, c * vec3(0.66, 0.63, 0.57), crack * 0.34);
              float moss = smoothstep(0.56, 0.84, fbm2(G * 0.42 + 17.0));
              vec3 jointCol = mix(c * vec3(0.62, 0.59, 0.52), lin(vec3(0.32, 0.39, 0.22)), moss * 0.42);
              float jLine = gridLine(q, s, 0.024, aaG) * sJoint;
              c = mix(c, jointCol, jLine * 0.72);
              tgGradW = vec3((grit - 0.5) * 0.18 * sFine, 0.0, (vein - 0.5) * 0.16 * sFine);
              tgRoughMod = -0.04 + jLine * 0.10;
            } else if (style == 3.0) {
              // Close-up fitted relief flagstones & silex cobbles (groundRelief.ts): tactile mineral grain, fine cracks,
              // foot-rubbed pale stone centres and subtle dusty/mossy edge wear so every stone reads hand-cut (never flat!)
              float sFine = fadeFine(aaG, 0.18);
              float sMid = fadeFine(aaG, 0.55);
              float grainA = fbm2(G * 4.8 + 11.3);
              float grainB = n21(G * 17.5 + 3.7);
              float mineral = n21(G * 42.0 + 7.1);
              // Fine chisel/weathering hairline cracks across stones
              float crk = abs(fbm2(G * 3.1 + vec2(grainA * 0.7, 4.2)) - 0.5);
              float crackLine = (1.0 - smoothstep(0.008, 0.030, crk)) * sFine;
              c *= 0.88 + grainA * 0.24 * sMid + (grainB - 0.5) * 0.14 * sFine;
              c *= 0.94 + mineral * 0.12 * sFine;
              // Warm sun-rubbed limestone/basalt highlights + tiny dark fissure wear
              c = mix(c, c * vec3(1.14, 1.11, 1.05), smoothstep(0.56, 0.84, grainA) * sMid * 0.36);
              c = mix(c, c * vec3(0.58, 0.55, 0.50), crackLine * 0.42);
              // Subtle dusty/mossy drift in low hollows
              float dampS = smoothstep(0.60, 0.86, fbm2(G * 0.45 + 19.0));
              c = mix(c, lin(vec3(0.32, 0.38, 0.22)), dampS * smoothstep(0.45, 0.80, grainB) * 0.26 * sMid);
              vec3 gDx = vec3(1.0, 0.0, 0.0) * (grainB - 0.5) * 0.24 * sFine;
              vec3 gDz = vec3(0.0, 0.0, 1.0) * (mineral - 0.5) * 0.24 * sFine;
              tgGradW = gDx + gDz;
              tgRoughMod = -0.05 + (0.5 - grainA) * 0.08;
            } else if (style == 4.0) {
              // Packed earth, cart ruts, and gravel of village tracks & work yards: tactile soil grit, trodden ruts, pebbles & straw
              float eFine = fadeFine(aaG, 0.45);
              float eMid = fadeFine(aaG, 1.8);
              float m1 = fbm2(G * 0.36 + 2.1), m2 = fbm2(G * 1.9 + 5.0);
              float soilGrit = n21(G * 9.5 + 3.7);
              float soilMicro = n21(G * 22.0 + 11.3);
              c *= 0.85 + 0.18 * m1 + 0.14 * m2 + (soilGrit - 0.5) * 0.18 * eFine + (soilMicro - 0.5) * 0.12 * fadeFine(aaG, 0.22);
              // Subtle paired cart-wheel ruts & damp compacted tracks meandering along dirt roads
              float rutCoord = dot(G, t2) * 0.14;
              float across = dot(G, vec2(-t2.y, t2.x)) + (fbm2(G * 0.22 + 7.3) - 0.5) * 1.4;
              float rut = smoothstep(0.30, 0.78, sin(across * 2.6 + sin(rutCoord) * 0.8) * 0.5 + 0.5) * eMid;
              c = mix(c, c * vec3(0.82, 0.77, 0.70), rut * 0.28);
              // Multi-scale irregular gravel & pebbles
              vec2 pc = G * 4.8, pid = floor(pc);
              float pebble = step(0.76, h21(pid)) * (1.0 - smoothstep(0.18, 0.34, length(fract(pc) - 0.5 - (vec2(h21(pid + 3.0), h21(pid + 7.0)) - 0.5) * 0.35))) * fadeFine(aaG, 0.32);
              c = mix(c, c * mix(vec3(0.78, 0.75, 0.70), vec3(1.20, 1.15, 1.07), h21(pid + 13.0)), pebble * 0.65);
              float trodden = smoothstep(0.52, 0.82, fbm2(G * 0.16 + 11.0));
              c = mix(c, c * vec3(0.80, 0.76, 0.71), trodden * 0.34);
              // Damp slops & patches a pace or two across, fist-sized stones with shadows, straw & dusty verge weeds
              float dampPatch = smoothstep(0.50, 0.78, fbm2(G / 2.2 + 41.0)) * eMid;
              c = mix(c, c * vec3(0.70, 0.65, 0.58), dampPatch * 0.38);
              vec2 sc = G * 1.45 + 7.0, sid = floor(sc);
              vec2 sf = (fract(sc) - 0.5 - (vec2(h21(sid), h21(sid + 5.0)) - 0.5) * 0.5) * vec2(1.0, 1.25);
              float lies = step(0.79, h21(sid + 11.0)) * fadeFine(aaG, 0.65);
              float cobble = (1.0 - smoothstep(0.10, 0.17, length(sf))) * lies;
              float cobbleShade = (1.0 - smoothstep(0.10, 0.24, length(sf - vec2(0.05, 0.055)))) * lies;
              c *= 1.0 - max(0.0, cobbleShade - cobble) * 0.38;
              c = mix(c, c * mix(vec3(1.08, 1.05, 1.00), vec3(1.24, 1.19, 1.10), h21(sid + 3.0)), cobble * 0.76);
              float strawA = smoothstep(0.76, 0.89, n21(vec2(G.x * 13.0 + G.y * 5.0, G.y * 1.7 - G.x * 0.6)));
              float strawB = smoothstep(0.78, 0.90, n21(vec2(G.y * 12.0 - G.x * 4.0, G.x * 1.5 + G.y * 0.5) + 17.0));
              c = mix(c, lin(vec3(0.76, 0.67, 0.45)), max(strawA, strawB) * 0.36 * eFine);
              float vergeWeed = smoothstep(0.62, 0.86, fbm2(G * 0.75 + 29.0)) * eMid;
              c = mix(c, lin(vec3(0.32, 0.41, 0.21)), vergeWeed * 0.34);
              tgGradW = vec3((soilGrit - 0.5) * 0.30 * eFine, 0.0, (soilMicro - 0.5) * 0.30 * eFine);
              tgRoughMod = 0.05;
            } else if (style == 6.0) {
              // Broad staggered travertine slabs, not alternating checkerboard tiles.
              vec2 slabSize = vec2(max(1.35, sz * 1.35), max(0.90, sz * 0.85));
              vec2 q = G / slabSize;
              q.x += mod(floor(q.y), 2.0) * 0.5;
              q += vec2(n21(G * 0.31), n21(G * 0.31 + 21.0)) * 0.022;
              vec2 id = floor(q), f = fract(q);
              vec2 edge2 = min(f, 1.0 - f) * slabSize;
              float edge = min(edge2.x, edge2.y);
              float slabDetail = fadeFine(aaG, slabSize.y * 1.7);
              float joint = 1.0 - smoothstep(0.018 - aaG.x, 0.032 + aaG.x, edge);
              float bevel = (1.0 - smoothstep(0.035, 0.095 + aaG.x, edge)) - joint;
              float sh = h21(id + 71.0);
              c *= 0.90 + sh * 0.18;
              c *= 0.97 + fbm2(G * 0.22 + sh * 13.0) * 0.065;
              float worn = smoothstep(0.30, 0.74, n21(G * 0.52 + sh * 17.0));
              c *= 1.0 + worn * 0.055;
              float moss = smoothstep(0.65, 0.88, n21(G / 6.0));
              vec3 mortar = mix(c * vec3(0.65, 0.62, 0.56), c * vec3(0.56, 0.66, 0.43), moss * 0.25);
              c = mix(c, mortar, clamp(joint, 0.0, 1.0) * slabDetail * 0.78);
              c *= 1.0 + clamp(bevel, 0.0, 1.0) * slabDetail * 0.045;
              float panel = sz * 6.0;
              vec2 pf = fract(G / panel);
              float band = 1.0 - smoothstep(0.022, 0.042, min(min(pf.x, 1.0 - pf.x), min(pf.y, 1.0 - pf.y)));
              c = mix(c, c * vec3(0.86, 0.81, 0.73), band * fadeFine(aaG, panel * 0.12) * 0.32);
            }
            // A pavement nobody keeps any more (a ruin's: B says how far gone). Slabs have been robbed out in
            // organic domain-warped drifts that follow broken stone edges naturally (NEVER a binary square checkerboard!).
            if (B > 0.01) {
              vec2 warpR = (vec2(fbm2(G * 0.14 + 3.7), fbm2(G * 0.14 + 19.3)) - 0.5) * 3.4
                         + (vec2(n21(G * 0.65 + 7.1), n21(G * 0.65 + 23.4)) - 0.5) * 0.85;
              vec2 rwG = G + warpR;
              // Broad organic soil invasion + ragged stone-sized spall edge
              float macroRob = fbm2(rwG * 0.095 + 11.4) * 0.65 + n21(rwG * 0.28 + 4.1) * 0.35;
              float microRob = fbm2(G * 1.15 + 5.9);
              float robReach = clamp(min(B, 1.0) * 0.88, 0.0, 0.92);
              float earthMask = smoothstep(0.68 - robReach * 0.46, 0.82 - robReach * 0.42, macroRob + (microRob - 0.5) * 0.18);
              // Soft earthy rim where dust/moss creeps over remaining broken flagstones
              float dustRim = smoothstep(0.56 - robReach * 0.42, 0.72 - robReach * 0.42, macroRob + (microRob - 0.5) * 0.16) * (1.0 - earthMask);
              vec3 earthLoam = lin(vec3(0.42, 0.37, 0.28));
              vec3 earthMoss = lin(vec3(0.32, 0.40, 0.23));
              float mossPatch = smoothstep(0.30, 0.74, fbm2(G * 0.42 + 2.3));
              float robFine = fadeFine(aaG, 0.55);
              float bladeStip = n21(vec2(G.x * 8.5 + G.y * 2.1, G.y * 7.2 - G.x * 1.8));
              float gravelStip = n21(G * 19.0 + 4.3);
              vec3 bed = mix(earthLoam, earthMoss, mossPatch);
              bed *= 0.80 + 0.28 * fbm2(G * 1.8 + 1.3) + (bladeStip - 0.5) * 0.26 * robFine + (gravelStip - 0.5) * 0.18 * fadeFine(aaG, 0.28);
              // Crisp angular rubble pebbles & fallen brick/travertine chips inside robbed earth
              float rubbleSpeck = smoothstep(0.74, 0.88, n21(G * 6.8 + 13.7)) * robFine;
              float brickChip = smoothstep(0.82, 0.92, n21(G * 9.4 + 31.1)) * robFine;
              bed = mix(bed, lin(vec3(0.68, 0.63, 0.53)), rubbleSpeck * 0.52);
              bed = mix(bed, lin(vec3(0.60, 0.39, 0.28)), brickChip * 0.38);
              c = mix(c, mix(c * 0.86, bed, 0.48), dustRim * 0.58);
              c = mix(c, bed, earthMask * 0.92);
              tgGradW = mix(tgGradW, vec3((bladeStip - 0.5) * 0.32, 0.0, (gravelStip - 0.5) * 0.32) * robFine, earthMask);
            }
          } else if (kind == 4.0 && vertical) {
            // --- Multi-Rock Roman Masonry: Ashlar, Opus Testaceum Brick, Rustic & Opus Reticulatum ---
            if (style == 1.0) {
              // Roman opus testaceum / latericium triangular-faced brick with warm pozzolana mortar & tactile relief
              float course = max(A, 0.14), len = max(B, 0.42);
              float row = floor(W.y / course);
              vec2 q = vec2(W.x + mod(row, 2.0) * len * 0.5, W.y);
              float bh = h21(floor(q / vec2(len, course)));
              float bh2 = h21(floor(q / vec2(len, course)) + 19.3);
              // Old brick is a mix: rose, brown, the odd pale yellow or over-burnt grey one, all dusted by weather.
              vec3 brickTone = bh < 0.28 ? vec3(1.04, 0.97, 0.91) : bh < 0.56 ? vec3(0.95, 0.90, 0.86) : bh < 0.80 ? vec3(0.84, 0.82, 0.80) : bh < 0.92 ? vec3(1.10, 1.05, 0.94) : vec3(0.73, 0.75, 0.77);
              float brickPatina = fbm2(W * vec2(0.28, 0.34) + 7.3);
              float bFine = fadeFine(aaW, course * 0.95);
              float brickGrit = n21(W * vec2(18.0, 22.0) + bh * 9.0) * fadeFine(aaW, course * 0.65);
              c *= brickTone * (0.82 + 0.32 * brickPatina + (brickGrit - 0.5) * 0.22);
              // Subtle weathered lime-efflorescence & mortar dust drift across aged ruin brickwork
              float limeWash = smoothstep(0.62, 0.88, fbm2(W * vec2(0.45, 0.55) + 23.0)) * bFine;
              c = mix(c, lin(vec3(0.68, 0.63, 0.55)), limeWash * 0.26);
              c = mix(vec3(dot(c, vec3(0.30, 0.55, 0.15))), c, 0.68);
              float mLine = gridLine(q, vec2(len, course), 0.020, aaW) * fadeFine(aaW, course);
              c = mix(c, lin(vec3(0.72, 0.66, 0.56)), mLine * 0.74);
              // Analytic mortar-course & brick-face normal bump so shaded brick ruins read richly sculpted!
              vec2 bf = fract(q / vec2(len, course));
              float bevelY = (smoothstep(0.0, 0.16, bf.y) - smoothstep(0.84, 1.0, bf.y)) * 0.5;
              float bevelX = (smoothstep(0.0, 0.10, bf.x) - smoothstep(0.90, 1.0, bf.x)) * 0.5;
              float tiltY = (bf.y < 0.18 ? -1.0 : bf.y > 0.82 ? 1.0 : 0.0) * (1.0 - abs(bevelY)) + (bh2 - 0.5) * 0.25;
              float tiltX = (bf.x < 0.12 ? -1.0 : bf.x > 0.88 ? 1.0 : 0.0) * (1.0 - abs(bevelX)) + (brickGrit - 0.5) * 0.40;
              tgGradW = (vec3(t2.x, 0.0, t2.y) * tiltX * 0.28 + vec3(0.0, 1.0, 0.0) * tiltY * 0.36) * bFine;
              tgRoughMod = 0.04;
            } else if (style == 3.0) {
              // Roman opus reticulatum (45-degree diamond tufa cubilia)
              vec2 rotW = vec2(W.x + W.y, W.x - W.y) * 0.7071;
              float szR = max(A, 0.22);
              float dh = h21(floor(rotW / szR));
              c *= 0.90 + 0.18 * dh;
              c = mix(c, lin(vec3(0.82, 0.77, 0.68)), gridLine(rotW, vec2(szR), 0.016, aaW) * fadeFine(aaW, szR) * 0.68);
            } else if (style == 4.0) {
              // Tufelli (the medieval opus saracinescum): small squared tufa blocks in rough courses, the block length
              // changing from course to course, a levelling course of reused brick now and then
              float course = max(A, 0.20), len = max(B, 0.32);
              float row = floor(W.y / course);
              float rowH = h21(vec2(row, 7.7));
              vec2 sz = vec2(len * (0.78 + 0.5 * rowH), course);
              vec2 q = vec2(W.x + rowH * 3.1, W.y);
              float bh = h21(floor(q / sz));
              float fine = fadeFine(aaW, course);
              c *= mix(0.98, 0.84 + 0.28 * bh, fine);
              c = mix(c, c * vec3(1.12, 0.84, 0.70), step(0.87, rowH) * 0.5);
              c = mix(c, lin(vec3(0.70, 0.65, 0.56)), gridLine(q, sz, 0.02, aaW) * fine * 0.62);
              tgRoughMod = 0.035;
            } else if (style == 2.0) {
              // Bossed rustic Claudian / Servian ashlar
              c = tgAshlar(W, max(A, 0.68), max(B, 1.40), aaW, c) * (0.94 + 0.12 * n21(W * 3.2));
            } else {
              c = tgAshlar(W, max(A, 0.36), max(B, 0.75), aaW, c);
            }
            tgRoughMod = max(tgRoughMod, 0.025);
            // Subtle cornice rain-wash runoff streaks drifting down monumental ashlar & brick piers
            float stoneRun = n21(vec2(W.x * 2.6, W.y * 0.14)) * 0.68 + n21(vec2(W.x * 6.4, W.y * 0.32)) * 0.32;
            c *= 1.0 - smoothstep(0.58, 0.86, stoneRun) * 0.10 * fadeFine(aaW, 1.2);
            // Velvety Villa Rustica rising moss along damp masonry bases & plinth courses (0..1.05m)
            float mossWave = fbm2(W * vec2(0.85, 1.45) + 4.3);
            float baseMoss = (1.0 - smoothstep(0.02, 1.05 + (mossWave - 0.5) * 0.40, footH)) * smoothstep(0.36, 0.74, mossWave);
            vec3 masonryMossCol = mix(lin(vec3(0.20, 0.34, 0.12)), lin(vec3(0.38, 0.54, 0.19)), n21(W * 3.8));
            c = mix(c, masonryMossCol, baseMoss * 0.58);
            // Crustose lichen (Xanthoria ochre, Parmelia sage) in sparse ragged colonies where the wall holds damp:
            // one metre-cell in eight, the edge broken by noise, soft, no drawn rim. A regular scatter of ringed discs
            // reads as polka dots (art review 2026-12-02).
            float lichFade = fadeFine(aaW, 0.9);
            if (lichFade > 0.01) {
              vec2 lCell = floor(W * 0.62);
              float lSel = h21(lCell + 19.3);
              float lDamp = n21(W * vec2(0.17, 0.11) + 41.0);
              if (lSel > 0.90 - lDamp * 0.10) {
                vec2 lFrac = fract(W * 0.62) - 0.5;
                vec2 cJit = (vec2(h21(lCell), h21(lCell + 7.1)) - 0.5) * 0.5;
                float rMax = 0.10 + 0.20 * h21(lCell + 3.3);
                float ragged = (n21(W * 5.2 + lSel * 31.0) - 0.5) * 0.16 + (n21(W * 13.0) - 0.5) * 0.06;
                float dLic = length((lFrac - cJit) * vec2(1.0, 1.35)) + ragged;
                float thallus = (1.0 - smoothstep(rMax * 0.45, rMax, dLic)) * lichFade;
                if (thallus > 0.01) {
                  float mott = n21(W * 9.0 + 3.0);
                  vec3 xan = mix(lin(vec3(0.70, 0.56, 0.26)), lin(vec3(0.80, 0.69, 0.36)), mott);
                  vec3 par = mix(lin(vec3(0.58, 0.62, 0.52)), lin(vec3(0.72, 0.75, 0.66)), mott);
                  c = mix(c, mix(par, xan, step(0.62, h21(lCell + 29.1))), thallus * (0.26 + 0.16 * mott));
                }
              }
            }
          } else if (kind == 7.0) {
            // Aged hand-hewn cedar/oak timber with plank seams, warped grain fibers & sun-silvered top patina
            float wFine = fadeFine(aaW, 0.18);
            float plank = floor(W.x / 0.22);
            float plankSeam = (1.0 - smoothstep(0.0, 0.018 + aaW.x, abs(fract(W.x / 0.22) - 0.5) * 0.22)) * wFine;
            float wGrain = n21(vec2(W.x * 11.0 + plank * 2.3, W.y * 1.8 + n21(W * 1.4) * 0.6));
            float wFiber = n21(vec2(W.x * 28.0, W.y * 3.5));
            c *= (0.91 + 0.14 * h21(vec2(plank, 3.7)) * wFine) * (0.88 + 0.16 * wGrain + 0.08 * wFiber * wFine);
            c *= 1.0 - plankSeam * 0.24;
            c *= vec3(1.02, 0.98, 0.93);
            float driftSilver = smoothstep(0.42, 0.88, N.y) * smoothstep(0.35, 0.80, fbm2(P.xz * 2.8));
            c = mix(c, lin(vec3(0.64, 0.61, 0.55)), driftSilver * 0.34);
            tgGradW = vec3(t2.x, 0.0, t2.y) * (wFiber - 0.5) * 0.22 * wFine;
            tgRoughMod = 0.05;
          } else if (kind == 8.0) {
            // Tiny Glade 3D Moss Velvet (style == 2), Hedera Ivy (style == 1), & Shrubs/Canopies
            float mNoise = fbm2(P.xz * 2.4 + P.y * 1.7);
            float sporeFuzz = n21(P.xz * 24.0 + P.y * 18.0);
            c *= 0.86 + 0.28 * mNoise;
            if (style == 2.0) {
              // Villa Rustica 3-tone bryophyte moss velvet + grazing golden-chartreuse rim (#aac74e)
              vec3 mossBase = lin(vec3(0.15, 0.25, 0.09));
              vec3 mossMid = lin(vec3(0.29, 0.44, 0.15));
              vec3 mossLit = lin(vec3(0.42, 0.55, 0.19));
              vec3 mCol = mix(mossMid, mossLit, clamp(mNoise * 0.65 + sporeFuzz * 0.35, 0.0, 1.0));
              c = mix(mossBase, mCol, clamp(N.y * 0.68 + 0.32 * mNoise, 0.0, 1.0));
              vec3 toCamW = cameraPosition - P;
              vec3 Vw = length(toCamW) > 1e-4 ? toCamW / length(toCamW) : vec3(0.0, 1.0, 0.0);
              float bryoRim = pow(max(1e-5, clamp(1.0 - abs(dot(N, Vw)), 0.0, 1.0)), 1.75);
              c = mix(c, lin(vec3(0.667, 0.780, 0.306)), bryoRim * 0.62);
              tgAlphaTag = 0.25;
              tgRoughMod = 0.08;
            } else {
              tgAlphaTag = 0.25; // Skip Contact AO contour halo on thin foliage!
              // light through the leaves keeps window boxes and ivy readable in the shade of a street
              emit += c * 0.14 * (1.0 - uNight * 0.8);
            }
          } else if (kind == 9.0) {
            // Sun-bleached plant-dyed linen awnings
            float stripe = step(0.5, fract(W.x / 0.42));
            c = mix(c, lin(vec3(0.91, 0.86, 0.75)), stripe * 0.38 * fadeFine(aaW, 0.42));
            tgAlphaTag = 0.25;
          }

          // Ground-contact shade at the foot of every wall: warm umber (R > G > B, zero plum!)
          float foot = clamp(footH / 1.95, 0.0, 1.0);
          if (kind != 3.0 || vertical) {
            c = mix(mix(c * 0.72, lin(vec3(0.215, 0.182, 0.145)) * 0.65, 0.20), c, smoothstep(0.0, 1.0, foot));
          }

          if (uVoxel > 0.0) {
            vec3 cell = fract(P / uVoxel);
            vec3 e3 = min(cell, 1.0 - cell);
            float e = 1.0;
            if (abs(N.x) < 0.5) e = min(e, e3.x);
            if (abs(N.y) < 0.5) e = min(e, e3.y);
            if (abs(N.z) < 0.5) e = min(e, e3.z);
            c *= mix(0.82, 1.0, smoothstep(0.0, 0.07, e));
          }

          // Drifting cumulus cloud dapple & golden sunlit clearings
          vec2 cw = P.xz * 0.0030 + vec2(uTime * 0.014, uTime * 0.008);
          float cloud = n21(cw) * 0.65 + n21(cw * 2.3 + 4.7) * 0.35;
          vec3 cSun = mix(vec3(0.84, 0.86, 0.93), vec3(1.07, 1.04, 0.98), smoothstep(0.28, 0.72, cloud));
          c *= mix(cSun, vec3(1.0), uNight * 0.85);
          // from afar the buildings take the ground's topographic tint, so the hills read through the roofscape
          {
            float topo = smoothstep(6.0, 44.0, vGroundY);
            float farView = smoothstep(300.0, 1600.0, length(cameraPosition - P));
            c *= mix(vec3(1.0), mix(vec3(0.8, 0.85, 0.97), vec3(1.12, 1.07, 0.94), topo), farView);
          }

          // Counterfactual Reality Branch spatial surface states (0 cost & identical on baseline)
          if (uRealityActive > 0.5) {
            vec2 rUv = clamp((P.xz + uRealityBounds.x) * uRealityBounds.y, 0.004, 0.996);
            vec4 rA = texture2D(uRealityTexA, rUv);
            vec4 rB = texture2D(uRealityTexB, rUv);
            float rBurn = rA.r;
            float rRuin = rA.g;
            float rDisrepair = rA.b;
            float rConstruct = rA.a;
            float rInvaded = rB.r;
            float rPlague = rB.g;
            float rProsper = rB.b;
            float rNoise = fbm2(P.xz * 0.28 + P.y * 0.42);
            float rMicro = n21(P.xz * 1.85 + P.y * 1.45);

            // 1. Prosperity / Infinite Money: freshly limewashed bright walls, vibrant terracotta, richer dusk lamps
            if (rProsper > 0.02) {
              c *= mix(vec3(1.0), vec3(1.10, 1.07, 1.01), rProsper * 0.62);
              if (kind == 2.0) c = mix(c, c * vec3(1.12, 1.02, 0.94), rProsper * 0.45);
              if (kind == 1.0 && vertical) {
                emit += vec3(0.32, 0.21, 0.08) * rProsper * smoothstep(0.35, 0.85, uNight) * 0.45;
              }
            }

            // 2. Under Construction: fresh raw cut travertine/pale lime plaster & dusty timber framing patina
            if (rConstruct > 0.02) {
              vec3 freshStone = lin(vec3(0.86, 0.81, 0.71)) * (0.92 + 0.14 * rNoise);
              float rawBand = smoothstep(0.28, 0.78, rNoise * 0.6 + rMicro * 0.4);
              c = mix(c, freshStone, rConstruct * (0.34 + 0.34 * rawBand));
              float timberGrid = step(0.88, fract(P.y * 0.42)) * (vertical ? 1.0 : 0.0);
              c = mix(c, lin(vec3(0.58, 0.43, 0.26)), timberGrid * rConstruct * 0.38);
              tgRoughMod += rConstruct * 0.05;
            }

            // 3. Disrepair / Neglect: heavy grime streaks, crumbling plaster, creeping olive moss, dimmed lamps
            if (rDisrepair > 0.02) {
              float grime = smoothstep(0.26, 0.78, rNoise * 0.65 + n21(vec2(P.x * 2.1, P.y * 0.18)) * 0.35);
              c = mix(c, c * vec3(0.62, 0.58, 0.52), rDisrepair * (0.36 + 0.44 * grime));
              float creepMoss = smoothstep(0.35, 0.78, fbm2(P.xz * 0.9 + P.y * 0.45)) * (1.0 - smoothstep(1.2, 8.5, footH * 0.6));
              c = mix(c, lin(vec3(0.24, 0.36, 0.15)), creepMoss * rDisrepair * 0.52);
              emit *= clamp(1.0 - rDisrepair * 0.78, 0.12, 1.0);
              tgRoughMod += rDisrepair * 0.06;
            }

            // 4. Plague / Quarantine: eerie desaturated olive-chalk pallor & shuttered dark houses
            if (rPlague > 0.02) {
              float lum = dot(c, vec3(0.299, 0.587, 0.114));
              c = mix(c, vec3(lum) * vec3(0.86, 0.88, 0.74), rPlague * 0.46);
              float limeBand = (1.0 - smoothstep(0.2, 1.85, footH)) * step(0.42, rMicro);
              c = mix(c, lin(vec3(0.84, 0.82, 0.74)), limeBand * rPlague * 0.30);
              emit *= clamp(1.0 - rPlague * 0.88, 0.05, 1.0);
            }

            // 5. Invaded / Under Siege: battle-scarred dark bases, mud/iron staining, extinguished civic warmth
            if (rInvaded > 0.02) {
              float scar = smoothstep(0.32, 0.80, rNoise);
              c = mix(c, c * vec3(0.66, 0.61, 0.58), rInvaded * (0.32 + 0.32 * scar));
              float lowMud = 1.0 - smoothstep(0.0, 2.2, footH);
              c = mix(c, lin(vec3(0.24, 0.19, 0.16)), lowMud * rInvaded * 0.46);
              emit *= clamp(1.0 - rInvaded * 0.72, 0.18, 1.0);
            }

            // 6. Scorched / Burned-Out Ruins: dark charcoal soot blankets roofs & walls, zero warm light
            if (rRuin > 0.02) {
              float soot = smoothstep(0.18, 0.76, rNoise * 0.65 + rMicro * 0.35);
              vec3 charcoal = lin(vec3(0.14, 0.12, 0.11));
              c = mix(c, charcoal, clamp(rRuin * (0.48 + 0.42 * soot), 0.0, 0.88));
              emit *= clamp(1.0 - rRuin * 0.95, 0.0, 1.0);
              tgRoughMod += rRuin * 0.08;
            }

            // 7. Actively Burning: charred upper walls + flickering molten-orange fire glow & glowing cracks!
            if (rBurn > 0.02) {
              float flicker = 0.74 + 0.26 * sin(uTime * 7.8 + P.x * 0.35 + P.z * 0.29 + rNoise * 9.0);
              float flameWave = smoothstep(0.26, 0.80, fbm2(vec2(P.x * 0.45 + P.z * 0.45, P.y * 0.32 - uTime * 1.4)));
              vec3 sootCol = lin(vec3(0.12, 0.09, 0.08));
              c = mix(c, sootCol, clamp(rBurn * 0.65, 0.0, 0.80));
              vec3 emberCore = mix(vec3(0.95, 0.22, 0.03), vec3(1.35, 0.62, 0.12), flameWave);
              float heightBoost = smoothstep(0.4, 7.5, footH) * 0.65 + 0.35;
              emit += emberCore * rBurn * flicker * (0.45 + 0.95 * flameWave) * heightBoost;
            }
          }

          diffuseColor.rgb = c;
          totalEmissiveRadiance += emit;
        }`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + tgRoughMod, 0.45, 0.97);`
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 nPert = normal - (viewMatrix * vec4(tgGradW, 0.0)).xyz;
          if (length(nPert) > 1e-4) normal = normalize(nPert);
        }
        if (floor(vSurf.x / 10.0 + 0.01) == 8.0) {
          // pillowy foliage: lean the faceted normal toward the sky so leaf clumps read sunlit, not as dark caps
          vec3 upView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 nMix = mix(normal, upView, 0.5);
          if (length(nMix) > 1e-4) normal = normalize(nMix);
        }`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = tgAlphaTag;`
      );
  };
  mat.customProgramCacheKey = () => `tg-city-surface-v22-${voxel}`;
  return mat;
}

/**
 * Tiny Glade ground: typed planted land, mineral surfaces and worn paving in continuous world space.
 */
export function createTinyGladeGroundMaterial(
  uniforms: CityUniforms
): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({
    flatShading: false,
    roughness: 0.93,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms["uYear"] = uniforms.uYear;
    shader.uniforms["uTime"] = uniforms.uTime;
    shader.uniforms["uNight"] = uniforms.uNight;
    shader.uniforms["uRealityActive"] = uniforms.uRealityActive ?? { value: 0 };
    shader.uniforms["uRealityBounds"] = uniforms.uRealityBounds ?? { value: new Vector4(4500, 1 / 9000, 0, 0) };
    shader.uniforms["uRealityTexA"] = uniforms.uRealityTexA ?? { value: null };
    shader.uniforms["uRealityTexB"] = uniforms.uRealityTexB ?? { value: null };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 cBase; attribute vec3 c1; attribute vec2 l1; attribute vec3 c2; attribute vec2 l2;
        attribute float sBase; attribute float s1; attribute float s2;
        uniform float uYear;
        varying vec3 vGround;
        varying vec3 vGroundWorld;
        // flat: an interpolated surface ID passes through the IDs between two surfaces (meadow 0 to field 3 runs
        // through forest and garden), drawing a dark outline round every field (the checkerboard seen from the air)
        flat varying float vGroundSurface;
        // each vertex's surface as a weight of its own (surfaces 0-3, 4-7, 8-10): interpolated, they say how near the
        // fragment is to each corner's surface, so the fragment shader can draw the boundary itself
        varying vec4 vGs0; varying vec4 vGs1; varying vec4 vGs2;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          vec3 col = cBase;
          float surface = sBase;
          bool a1 = uYear >= l1.x && uYear < l1.y, a2 = uYear >= l2.x && uYear < l2.y;
          if (a1 && a2) {
            col = l2.x > l1.x ? c2 : c1;
            surface = l2.x > l1.x ? s2 : s1;
          } else if (a1) { col = c1; surface = s1; }
          else if (a2) { col = c2; surface = s2; }
          vGround = col;
          vGroundSurface = surface;
          vGs0 = vec4(1.0) - step(0.5, abs(vec4(surface) - vec4(0.0, 1.0, 2.0, 3.0)));
          vGs1 = vec4(1.0) - step(0.5, abs(vec4(surface) - vec4(4.0, 5.0, 6.0, 7.0)));
          vGs2 = vec4(1.0) - step(0.5, abs(vec4(surface) - vec4(8.0, 9.0, 10.0, 11.0)));
        }`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vGround;
        varying vec3 vGroundWorld;
        // flat: an interpolated surface ID passes through the IDs between two surfaces (meadow 0 to field 3 runs
        // through forest and garden), drawing a dark outline round every field (the checkerboard seen from the air)
        flat varying float vGroundSurface;
        varying vec4 vGs0; varying vec4 vGs1; varying vec4 vGs2;
        uniform float uTime;
        uniform float uNight;
        uniform float uRealityActive;
        uniform vec4 uRealityBounds;
        uniform sampler2D uRealityTexA;
        uniform sampler2D uRealityTexB;
        float gh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float gnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), u.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float gfbm(vec2 p) {
          return gnoise(p) * 0.57 + gnoise(p * 2.07 + 11.7) * 0.29 + gnoise(p * 4.13 + 27.1) * 0.14;
        }
        float gdetail(vec2 aa, float cellSize) {
          return 1.0 - smoothstep(cellSize * 0.32, cellSize * 0.88, max(aa.x, aa.y));
        }
        float gpebbles(vec2 p, float density) {
          vec2 id = floor(p), f = fract(p);
          vec2 center = vec2(0.18) + vec2(gh(id + 3.7), gh(id + 17.9)) * 0.64;
          float radius = mix(0.12, 0.31, gh(id + 29.3));
          vec2 q = (f - center) * vec2(1.0, 1.22);
          float aa = max(fwidth(p).x, fwidth(p).y) + 0.008;
          float stone = 1.0 - smoothstep(radius - aa, radius + aa, length(q));
          return stone * step(1.0 - density, gh(id + 43.1)) * gdetail(fwidth(p), 1.0);
        }
        float gpavingEdge(vec2 p, out vec2 stoneId) {
          vec2 id = floor(p), f = fract(p);
          float d1 = 10.0, d2 = 10.0;
          stoneId = id;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(float(x), float(y));
            vec2 r = o + vec2(0.12) + vec2(gh(id + o), gh(id + o + 7.3)) * 0.76 - f;
            float d = dot(r, r);
            if (d < d1) { d2 = d1; d1 = d; stoneId = id + o; }
            else if (d < d2) { d2 = d; }
          }
          return sqrt(d2) - sqrt(d1);
        }
        vec3 gpavingEdgeInfo(vec2 p, out vec2 cellId, out vec2 cellRel) {
          vec2 id = floor(p), f = fract(p);
          float d1 = 10.0, d2 = 10.0;
          cellId = id;
          cellRel = vec2(0.0);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(float(x), float(y));
            vec2 r = o + vec2(0.14) + vec2(gh(id + o), gh(id + o + 7.3)) * 0.72 - f;
            float d = dot(r, r);
            if (d < d1) { d2 = d1; d1 = d; cellId = id + o; cellRel = -r; }
            else if (d < d2) { d2 = d; }
          }
          return vec3(sqrt(d1), sqrt(d2), sqrt(d2) - sqrt(d1));
        }
        vec3 glin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float tgGroundRough = 0.0;
        {
          vec2 g = vGroundWorld.xz;
          vec2 aa = fwidth(g) + 1e-4;
          float px = max(aa.x, aa.y);
          float closeDetail = gdetail(aa, 0.8);
          float midDetail = gdetail(aa, 2.4);
          // Each vertex names one surface, and the land's grid is coarse (a vertex every 6 to 20 m). Taking a whole
          // triangle from one corner drew every edge of paving, earth and field as saw teeth the size of the grid.
          // Instead the fragment takes the surface of the corner it is nearest, the boundary pushed about by noise,
          // so an edge wanders through the cell (art review 2026-12-03).
          float surface = 0.0;
          {
            float best = -1.0;
            for (int k = 0; k < 11; k++) {
              float w = k < 4 ? vGs0[k] : k < 8 ? vGs1[k - 4] : vGs2[k - 8];
              if (w < 0.002) continue;
              float fk = float(k);
              float wob = (gnoise(g / 6.3 + fk * 17.31) - 0.5) * 0.40 + (gnoise(g / 1.9 + fk * 7.77) - 0.5) * 0.15 * gdetail(aa, 4.0);
              float score = w + wob * (1.0 - smoothstep(0.90, 0.995, w));
              if (score > best) { best = score; surface = fk; }
            }
          }
          vec3 col = glin(vGround);
          float macro = gfbm(g / 92.0);
          float meso = gfbm(g / 17.0 + 8.3);
          col *= 0.94 + macro * 0.11 + (meso - 0.5) * 0.045;

          if (surface < 2.5) {
            // Meadow, forest floor and tended gardens share soil, but not its coverage or vegetation.
            float patchNoise = gfbm(g / 9.0 + vec2(4.1, 9.7));
            float fine = gnoise(g * 1.7) * closeDetail;
            if (surface < 0.5) {
              // Painterly Tiny Glade meadow carpet: multi-scale blade stipple, sunlit sage/straw swells,
              // cool clover hollows, rough grazing tussocks & micro-wildflowers so open pastures never read as flat rubber!
              vec3 grassLush = vec3(0.20, 0.37, 0.13);
              vec3 grassWarm = vec3(0.36, 0.49, 0.17);
              vec3 tgMeadow = mix(grassLush, grassWarm, smoothstep(0.22, 0.80, patchNoise * 0.62 + meso * 0.38));
              // Where the land is painted toward woodland the sward keeps that shade, so a wood fades out across its
              // margin instead of ending on the line where the forest floor's surface does (a stamp, from the air)
              float woodShade = 1.0 - smoothstep(0.09, 0.19, dot(col, vec3(0.30, 0.59, 0.11)));
              col = mix(col, tgMeadow, mix(0.64, 0.16, woodShade));
              // Close-up & mid-range painted grass-blade strokes, tussocks & clover stipple (0.20..6.5 m)
              float bladeA = gnoise(vec2(g.x * 7.8 + g.y * 1.9, g.y * 2.6 - g.x * 0.8));
              float bladeB = gnoise(vec2(g.y * 8.4 - g.x * 2.1, g.x * 2.8 + g.y * 0.9) + 3.7);
              float bladeStip = gnoise(g * 17.5 + 11.3);
              float tuftMeso = gfbm(g * 0.72 + vec2(6.1, -3.4));
              float bladeFade = gdetail(aa, 2.2);
              float tuftFade = gdetail(aa, 8.5);
              float strokeContrast = (max(bladeA, bladeB) - 0.54) * 0.42 + (bladeStip - 0.5) * 0.28 * gdetail(aa, 0.95);
              col *= 0.87 + fine * 0.20 + strokeContrast * bladeFade;
              col = mix(col, col * vec3(1.22, 1.16, 0.78), smoothstep(0.54, 0.82, tuftMeso) * 0.44 * tuftFade);
              col = mix(col, col * vec3(0.72, 0.84, 0.68), smoothstep(0.54, 0.82, 1.0 - tuftMeso) * 0.38 * tuftFade);
              // From the air a pasture is never one green: grazed, sun-dried reaches go a pale olive straw and damp
              // hollows a deeper, cooler green, in drifts of fifty to two hundred metres.
              float dryReach = smoothstep(0.46, 0.72, gfbm(g / 170.0 + vec2(31.7, 5.2)) * 0.65 + gfbm(g / 46.0 + 9.1) * 0.35);
              float dampHollow = smoothstep(0.48, 0.74, gfbm(g / 115.0 + vec2(-12.9, 44.0)));
              col = mix(col, col * vec3(1.26, 1.14, 0.74), dryReach * 0.50 * (1.0 - woodShade));
              col = mix(col, col * vec3(0.72, 0.86, 0.76), dampHollow * 0.48);
              // grazed and ungrazed, damp and dry: the sward in patches of ten to twenty metres, tussocks at three
              col *= 0.84 + 0.32 * gfbm(g / 10.5 + 3.0);
              // rough grazing: clumps of rush, bramble and wild herbs across pastures and Disabitato hills
              float roughGrazing = smoothstep(0.44, 0.64, gfbm(g / 22.0 + vec2(7.7, 3.3)) * 0.55 + gnoise(g / 4.8 + 2.1) * 0.45);
              col = mix(col, col * vec3(0.74, 0.83, 0.64), roughGrazing * 0.56);
              col *= 1.0 + (gfbm(g / 2.4 + 9.0) - 0.5) * 0.28 * gdetail(aa, 9.5);
              // Trodden earthy footpaths & sunny worn soil patches breaking up open turf
              float exposed = smoothstep(0.72, 0.90, gfbm(g / 4.8 + 31.0));
              col = mix(col, col * vec3(0.84, 0.72, 0.52), exposed * 0.40);
              // Tiny daisy, clover & poppy wildflower flecks painted into the sward
              float fCell = gh(floor(g * 2.15));
              float flower = step(0.958, fCell) * (1.0 - smoothstep(0.08, 0.23, length(fract(g * 2.15) - 0.5))) * bladeFade;
              vec3 flCol = fCell > 0.986 ? glin(vec3(0.95, 0.92, 0.80)) : fCell > 0.972 ? glin(vec3(0.88, 0.66, 0.44)) : glin(vec3(0.82, 0.58, 0.76));
              col = mix(col, flCol, flower * 0.56);
            } else if (surface < 1.5) {
              // Soft dappled Mediterranean woodland floor that blends smoothly with meadow edges (no harsh 20m triangle cliff!)
              float humus = smoothstep(0.28, 0.78, patchNoise);
              float canopyDapple = gfbm(g / 24.0 + vec2(17.3, -9.1));
              float crownGrain = gnoise(g / 9.5 + vec2(-6.2, 14.4));
              vec3 forestMoss = vec3(0.14, 0.27, 0.10);
              vec3 canopySun = vec3(0.24, 0.39, 0.14);
              col = mix(col, mix(forestMoss, canopySun, smoothstep(0.28, 0.78, canopyDapple * 0.62 + crownGrain * 0.38)), 0.36);
              col = mix(col * vec3(0.84, 0.94, 0.72), col * vec3(0.74, 0.65, 0.48), humus * 0.42);
              float litter = gpebbles(g * 1.25 + 13.0, 0.22);
              col = mix(col, col * vec3(1.12, 0.91, 0.66), litter * 0.25);
              col *= 0.95 + fine * 0.055;
            } else {
              float soil = smoothstep(0.54, 0.82, patchNoise);
              float moss = 1.0 - smoothstep(0.18, 0.52, patchNoise);
              col = mix(col, vec3(0.23, 0.41, 0.14), 0.48);
              col = mix(col, col * vec3(0.79, 0.68, 0.52), soil * 0.45);
              col = mix(col, vec3(0.29, 0.47, 0.16), moss * 0.52);
              col *= 0.96 + fine * 0.065;
            }
          } else if (surface < 3.5) {
            // World-space jittered Voronoi polygonal Italian farm patchwork (CONSTANT basis -> ZERO swirl distortion at any distance!)
            vec2 qWarp = (vec2(gfbm(g / 240.0 + 3.1), gfbm(g / 240.0 + 17.7)) - 0.5) * 18.0;
            // a field boundary is a hedge, a ditch or a balk that wanders: a second, tighter displacement (never a
            // rotation) takes the ruler out of the plot edges
            qWarp += (vec2(gnoise(g / 31.0 + 5.1), gnoise(g / 31.0 + 23.9)) - 0.5) * 7.5;
            vec2 fieldBasis = mat2(0.92, -0.39, 0.39, 0.92) * ((g + qWarp) / vec2(155.0, 118.0));
            vec2 plotId, plotRel;
            vec3 vor = gpavingEdgeInfo(fieldBasis, plotId, plotRel);
            float pHash = gh(plotId + 11.7);
            float pHash2 = gh(plotId + 43.3);
            // Rich authentic Campagna crop palette: ripe golden emmer, sunlit barley, warm sienna tilled loam, olive-green legumes
            vec3 wheatGold = vec3(0.56, 0.45, 0.17);
            vec3 barleyOchre = vec3(0.47, 0.41, 0.18);
            vec3 tilledLoam = vec3(0.37, 0.26, 0.15);
            vec3 greenLegume = vec3(0.29, 0.41, 0.15);
            vec3 plotTint = pHash < 0.38 ? wheatGold : pHash < 0.64 ? barleyOchre : pHash < 0.80 ? tilledLoam : greenLegume;
            plotTint *= 0.88 + pHash2 * 0.24;
            // Feather Voronoi plot color transitions softly at polygon edges so fields read as painterly country rather than hard vector stamps
            float edgeFeather = smoothstep(0.0, 0.095, vor.z);
            vec3 vergeBlend = mix(barleyOchre, vec3(0.28, 0.37, 0.15), 0.52);
            plotTint = mix(vergeBlend, plotTint, mix(0.42, 1.0, edgeFeather));
            // Soft organic hedgerow/headland edge along polygonal field boundaries
            float hedgeBreak = smoothstep(0.26, 0.72, gnoise(g / 42.0 + 7.4));
            // the hedgerow swells and thins along its run, and its bushes clump
            float hedgeWide = 0.035 + 0.075 * gnoise(g / 13.0 + 61.0);
            float borderLine = (1.0 - smoothstep(0.012, hedgeWide, vor.z)) * hedgeBreak * (0.62 + 0.38 * gnoise(g / 3.4 + 2.0));
            // Each plot is worked along its own line, turned strictly about the plot's own site (ZERO global phase twist!)
            float cellAng = pHash2 * 3.14159;
            vec2 plowDir = vec2(cos(cellAng), sin(cellAng));
            float plowCoord = dot(plotRel, plowDir) * 125.0;
            float alongCoord = dot(plotRel, vec2(-plowDir.y, plowDir.x)) * 125.0;
            float plowBand = 0.5 + 0.5 * sin(plowCoord * 0.52);
            float furrow = 0.5 + 0.5 * sin(plowCoord * 2.2);
            bool cornPlot = pHash < 0.64, tilledPlot = pHash >= 0.64 && pHash < 0.80;
            float furrowMask = smoothstep(0.22, 0.82, furrow) * gdetail(aa, 3.2);
            float windSwale = gfbm(g / 26.0 + vec2(uTime * 0.055, -uTime * 0.03));
            col = mix(col, plotTint, 0.62);
            // Lands: a plot is worked in strips of 9 to 16 m, each sown, cut or rested a little apart from the next.
            // Broad, soft-edged and wandering, so they read from a kilometre and never as a barcode; beyond that they
            // leave their average.
            float landW = mix(9.0, 16.0, gh(plotId + 71.3));
            float landId = floor(plowCoord / landW + (gnoise(vec2(alongCoord, plowCoord) / 23.0) - 0.5) * 0.38);
            float landHash = gh(vec2(landId, 3.7) + plotId * 1.37);
            float landFade = gdetail(aa, landW * 1.3);
            col *= mix(1.0, 0.84 + landHash * 0.32, landFade);
            float fallow = step(0.80, landHash) * (cornPlot ? 1.0 : 0.0) * landFade;
            col = mix(col, vec3(0.25, 0.35, 0.14), fallow * 0.52);
            col *= 0.89 + windSwale * 0.18 + (plowBand - 0.5) * 0.11 * gdetail(aa, 12.0);
            // poppies and weeds drift through the corn in patches some metres across
            float drift = smoothstep(0.64, 0.86, gfbm(g / 9.0 + plotId * 0.71)) * (cornPlot ? 1.0 : 0.0) * gdetail(aa, 9.0);
            col = mix(col, col * vec3(1.14, 0.84, 0.76), drift * 0.24);
            // Shocks of sheaves stand in the cut corn in rows along the lands, each with its shadow
            if (pHash < 0.38 && pHash2 > 0.42) {
              vec2 sp = vec2(alongCoord / 7.5, plowCoord / 6.0);
              vec2 sid = floor(sp);
              vec2 sf = (fract(sp) - 0.5 - (vec2(gh(sid + plotId), gh(sid + plotId + 5.1)) - 0.5) * 0.4) * vec2(7.5, 6.0);
              float stands = step(0.32, gh(sid + plotId * 2.3 + 9.0)) * (1.0 - fallow);
              // (paint, not sheaves: within a stone's throw, where a flat disc would show for what it is, they fade out)
              float shockFar = smoothstep(0.05, 0.16, px);
              float shock = (1.0 - smoothstep(0.50, 0.92, length(sf))) * stands * gdetail(aa, 2.2) * shockFar;
              float shockShade = (1.0 - smoothstep(0.45, 1.35, length(sf - vec2(0.95, 0.7)))) * stands * gdetail(aa, 2.8) * shockFar;
              col = mix(col, col * vec3(0.60, 0.59, 0.62), shockShade * 0.55 * (1.0 - shock));
              col = mix(col, vec3(0.60, 0.47, 0.19) * (0.86 + 0.28 * gh(sid + 31.0)), shock * 0.88);
            }
            // the crop's own grain: ears, stubble and clods at half a metre, lodged and thin patches at three
            col *= 1.0 + (gnoise(g * 1.7 + plotId) - 0.5) * 0.13 * gdetail(aa, 1.4) + (gfbm(g / 3.1 + 5.0) - 0.5) * 0.15 * gdetail(aa, 7.0);
            col = mix(col, vec3(0.18, 0.31, 0.11), borderLine * 0.44);
            col = mix(col, col * vec3(0.86, 0.80, 0.68), furrowMask * (tilledPlot ? 0.34 : 0.20));
            float clods = gfbm(g * 1.15 + 7.0) * midDetail;
            col = mix(col, col * vec3(0.84, 0.72, 0.54), smoothstep(0.62, 0.85, clods) * 0.20);
            float poppy = step(0.994, gh(floor(g * 1.35 + 11.0))) * (1.0 - smoothstep(0.10, 0.24, length(fract(g * 1.35 + 11.0) - 0.5))) * closeDetail;
            col = mix(col, glin(vec3(0.84, 0.28, 0.20)), poppy * 0.42);
            float stubble = gpebbles(g * 1.8 + 37.0, 0.14);
            col = mix(col, col * vec3(1.14, 1.07, 0.75), stubble * 0.28);
          } else if (surface < 4.5) {
            // Warm sunlit Roman terracotta beaten earth & trodden village paths (rich grit, cart-track ruts & stones!)
            vec2 e = g + vec2(gnoise(g * 0.23), gnoise(g * 0.23 + 9.0)) * 0.32;
            vec3 warmRomanSoil = vec3(0.45, 0.34, 0.21);
            col = mix(col, warmRomanSoil, 0.26);
            float clod = gfbm(e * 1.65) * midDetail;
            float fineGrit = (gnoise(g * 10.5 + 2.3) - 0.5) * 0.24 * gdetail(aa, 1.3);
            col *= 0.84 + clod * 0.32 + fineGrit;
            float compacted = smoothstep(0.42, 0.78, gfbm(g / 5.4));
            col = mix(col, col * vec3(0.94, 0.88, 0.76), compacted * 0.26);
            // a street of beaten earth is never one tan: slops and dung darken it in patches a pace or two across
            float dampPatch = smoothstep(0.52, 0.78, gfbm(g / 2.4 + 41.0)) * midDetail;
            col = mix(col, col * vec3(0.70, 0.65, 0.58), dampPatch * 0.40);
            vec2 pp = g * 3.8 + 19.0;
            float pebble = gpebbles(pp, 0.26);
            vec3 pebbleColor = col * mix(0.78, 1.18, gh(floor(pp) + 5.0));
            col = mix(col, pebbleColor * vec3(0.98, 0.94, 0.85), pebble * 0.62);
            // fist-sized stones trodden into it, each with its shadow, and straw dropped from the carts
            vec2 sp2 = g * 1.4 + 7.0;
            float cobble = gpebbles(sp2, 0.13);
            float cobbleShade = max(0.0, gpebbles(sp2 + vec2(0.07, 0.06), 0.13) - cobble);
            col *= 1.0 - cobbleShade * 0.34;
            col = mix(col, col * mix(vec3(1.10, 1.08, 1.04), vec3(1.26, 1.22, 1.14), gh(floor(sp2) + 3.0)), cobble * 0.72);
            float strawA = smoothstep(0.80, 0.90, gnoise(vec2(g.x * 13.0 + g.y * 5.0, g.y * 1.7 - g.x * 0.6)));
            float strawB = smoothstep(0.82, 0.91, gnoise(vec2(g.y * 12.0 - g.x * 4.0, g.x * 1.5 + g.y * 0.5) + 17.0));
            col = mix(col, vec3(0.62, 0.52, 0.27), max(strawA, strawB) * 0.30 * closeDetail * (1.0 - compacted * 0.5));
            float untended = smoothstep(0.50, 0.80, gfbm(g / 5.2 + vec2(17.0, 3.0)));
            float dryEdge = smoothstep(0.38, 0.76, gnoise(g / 1.7 + 29.0));
            vec3 verge = mix(vec3(0.24, 0.39, 0.14), vec3(0.42, 0.44, 0.18), dryEdge);
            col = mix(col, verge, untended * 0.56);
            float shoots = step(0.982, gh(floor(g * 3.1) + 47.0)) * closeDetail * untended;
            col = mix(col, vec3(0.26, 0.44, 0.15), shoots * 0.45);
          } else if (surface < 5.5) {
            // Gravel: two filtered mineral sizes over a warm, sandy matrix.
            float grit = gnoise(g * 10.0) * closeDetail;
            col *= 0.94 + grit * 0.105;
            vec2 p1 = g * 4.6 + vec2(3.0, 17.0);
            vec2 p2 = g * 8.2 + vec2(29.0, 5.0);
            float stones = max(gpebbles(p1, 0.54), gpebbles(p2, 0.31) * 0.62);
            float sh = gh(floor(p1) + 61.0);
            col = mix(col, col * mix(vec3(0.77, 0.75, 0.70), vec3(1.14, 1.09, 0.98), sh), stones * 0.64);
            tgGroundRough = 0.015;
          } else if (surface < 7.5) {
            // Warm silex basalt or smaller cobbles, with irregular, sand- and moss-filled joints.
            float stoneSize = surface < 6.5 ? 0.82 : 0.38;
            vec2 p = g / stoneSize;
            p += vec2(gnoise(g * 0.43), gnoise(g * 0.43 + 12.0) - 0.5) * 0.075;
            vec2 stoneId;
            float edgeDistance = gpavingEdge(p, stoneId);
            float pa = max(fwidth(p).x, fwidth(p).y) + 0.002;
            float jointWidth = surface < 6.5 ? 0.055 : 0.085;
            float joint = 1.0 - smoothstep(jointWidth - pa, jointWidth + pa, edgeDistance);
            joint *= gdetail(fwidth(p), 1.0);
            float sh = gh(stoneId + 23.0);
            col *= 0.91 + sh * 0.16;
            float worn = smoothstep(0.26, 0.78, gnoise(g * 1.15 + sh * 9.0)) * midDetail;
            col *= 1.0 + worn * 0.035;
            float moss = smoothstep(0.59, 0.84, gnoise(g / 4.2 + 6.0));
            vec3 jointColor = mix(col * vec3(0.60, 0.56, 0.49), col * vec3(0.55, 0.66, 0.40), moss * 0.48);
            col = mix(col, jointColor, joint * 0.82);
            tgGroundRough = -0.025 * (1.0 - joint);
          } else if (surface < 8.5) {
            // Large staggered flagstones / marble plaza slabs: thin joints, worn centers, quiet slab-to-slab shifts.
            vec2 slabSize = vec2(1.65, 1.05);
            vec2 q = g / slabSize;
            float row = floor(q.y);
            q.x += mod(row, 2.0) * 0.5;
            q += vec2(gnoise(g * 0.31), gnoise(g * 0.31 + 21.0)) * 0.025;
            vec2 id = floor(q), f = fract(q);
            vec2 edge2 = min(f, 1.0 - f) * slabSize;
            float edge = min(edge2.x, edge2.y);
            float joint = 1.0 - smoothstep(0.014 - px, 0.022 + px, edge);
            float bevel = (1.0 - smoothstep(0.025, 0.072 + px, edge)) - joint;
            float detail = gdetail(aa, slabSize.y);
            float sh = gh(id + 71.0);
            col *= 0.91 + sh * 0.18;
            col *= 0.975 + gfbm(g * 0.68 + sh * 13.0) * 0.05 * midDetail;
            float worn = smoothstep(0.32, 0.75, gnoise(g * 0.52 + sh * 17.0));
            col *= 1.0 + worn * 0.045;
            float moss = smoothstep(0.64, 0.88, gnoise(g / 6.0));
            vec3 mortar = mix(col * vec3(0.58, 0.54, 0.46), col * vec3(0.52, 0.65, 0.40), moss * 0.30);
            col = mix(col, mortar, clamp(joint, 0.0, 1.0) * detail * 0.72);
            col *= 1.0 + clamp(bevel, 0.0, 1.0) * detail * 0.035;
            tgGroundRough = -0.035;
          } else if (surface < 9.5) {
            // River sand: broad deposited ripples, fine matte grains and sparse water-worn grit.
            float drift = gnoise(g / 7.0) * 2.2;
            float ripple = gnoise(vec2(g.x * 0.26 + drift, g.y * 1.35));
            col *= 0.975 + ripple * 0.05 * gdetail(aa, 0.8);
            col *= 0.975 + gnoise(g * 7.0) * 0.045 * closeDetail;
            float grit = gpebbles(g * 3.2 + 51.0, 0.11);
            col = mix(col, col * vec3(0.83, 0.80, 0.71), grit * 0.35);
          } else {
            // Modern asphalt stays blue-slate, never black; aggregate vanishes before it can sparkle.
            col *= 0.97 + gnoise(g * 8.0) * 0.05 * closeDetail;
            col = mix(col, col * vec3(0.90, 0.96, 1.04), 0.18);
            tgGroundRough = 0.025;
          }

          vec2 cw = g * 0.0030 + vec2(uTime * 0.014, uTime * 0.008);
          float cloud = gnoise(cw) * 0.65 + gnoise(cw * 2.3 + 4.7) * 0.35;
          vec3 cSun = mix(vec3(0.83, 0.86, 0.92), vec3(1.06, 1.04, 0.98), smoothstep(0.28, 0.72, cloud));
          col *= mix(cSun, vec3(1.0), uNight * 0.85);
          // topography: the hills' crests drier and lighter, the Tiber valley's floor cooler and deeper
          float topo = smoothstep(6.0, 44.0, vGroundWorld.y);
          col *= mix(vec3(0.86, 0.91, 0.97), vec3(1.1, 1.06, 0.94), topo);
          // Counterfactual Reality Branch ground staining (ash, fire bounce, rubble weeds, lime dust, mud, lush boom)
          if (uRealityActive > 0.5) {
            vec2 rUv = clamp((g + uRealityBounds.x) * uRealityBounds.y, 0.004, 0.996);
            vec4 rA = texture2D(uRealityTexA, rUv);
            vec4 rB = texture2D(uRealityTexB, rUv);
            float rBurn = rA.r;
            float rRuin = rA.g;
            float rDisrepair = rA.b;
            float rConstruct = rA.a;
            float rInvaded = rB.r;
            float rPlague = rB.g;
            float rProsper = rB.b;
            float grN = gfbm(g * 0.14 + 3.7);

            if (rProsper > 0.02) {
              vec3 lush = surface < 3.5 ? vec3(0.20, 0.45, 0.14) : col * vec3(1.08, 1.06, 1.01);
              col = mix(col, lush, rProsper * (surface < 3.5 ? 0.36 : 0.48));
            }
            if (rConstruct > 0.02) {
              vec3 limeDust = glin(vec3(0.76, 0.70, 0.58)) * (0.9 + 0.18 * grN);
              col = mix(col, limeDust, rConstruct * (0.28 + 0.25 * grN));
            }
            if (rDisrepair > 0.02) {
              vec3 weedDust = mix(glin(vec3(0.32, 0.38, 0.19)), glin(vec3(0.46, 0.42, 0.34)), grN);
              col = mix(col, weedDust, rDisrepair * 0.44);
            }
            if (rPlague > 0.02) {
              float lum = dot(col, vec3(0.299, 0.587, 0.114));
              col = mix(col, vec3(lum) * vec3(0.84, 0.85, 0.68), rPlague * 0.45);
            }
            if (rInvaded > 0.02) {
              vec3 warMud = glin(vec3(0.27, 0.22, 0.17)) * (0.85 + 0.25 * grN);
              col = mix(col, warMud, rInvaded * 0.45);
            }
            if (rRuin > 0.02) {
              vec3 ash = glin(vec3(0.16, 0.14, 0.13)) * (0.85 + 0.30 * grN);
              col = mix(col, ash, clamp(rRuin * 0.68, 0.0, 0.78));
            }
            if (rBurn > 0.02) {
              float flick = 0.76 + 0.24 * sin(uTime * 6.8 + g.x * 0.22 + g.y * 0.18);
              vec3 ash = glin(vec3(0.14, 0.11, 0.10));
              col = mix(col, ash, clamp(rBurn * 0.58, 0.0, 0.72));
              col += vec3(0.58, 0.19, 0.03) * rBurn * flick * (0.45 + 0.55 * grN);
            }
          }

          diffuseColor.rgb = col;
        }`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + tgGroundRough, 0.88, 0.98);`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = 0.88;`
      );
  };
  mat.customProgramCacheKey = () => "tg-city-ground-v18";
  return mat;
}

/**
 * Serene Cerulean-Jade Tiber & Basin Water Shader (zero white specular wedge glare, subtle FBM ripples & meniscus!)
 */
export function createTinyGladeWaterMaterial(
  uniforms: CityUniforms,
  baseColorHex: string
): MeshStandardMaterial {
  const deepCol = new Color("#1d5f6b").lerp(new Color(baseColorHex), 0.35);
  const mat = new MeshStandardMaterial({
    color: deepCol,
    roughness: 0.62,
    metalness: 0.0,
    side: DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    injectCityLifeVertex(shader, uniforms);
    shader.uniforms["uTime"] = uniforms.uTime;
    shader.uniforms["uNight"] = uniforms.uNight;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTime;\nvarying vec3 vWaterWorld;"
      )
      .replace(
        "#include <beginnormal_vertex>",
        `vec4 wpn = modelMatrix * vec4(position, 1.0);
        vec3 objectNormal = normalize(vec3(
          -0.012 * cos(wpn.x * 0.055 + uTime * 0.52),
          1.0,
          0.011 * sin(wpn.z * 0.05 + uTime * 0.43)
        ));`
      )
      .replace(
        "vGroundY = life.w;",
        `vGroundY = life.w;
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        transformed.y += sin(wp.x * 0.055 + uTime * 0.52) * 0.035 + cos(wp.z * 0.05 + uTime * 0.43) * 0.035;
        vWaterWorld = wp.xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWaterWorld;
        uniform float uTime;
        uniform float uNight;
        float wh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float wn(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y);
        }`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 uvW = vWaterWorld.xz * 0.055;
          float r1 = wn(uvW + vec2(uTime * 0.11, -uTime * 0.07));
          float r2 = wn(uvW * 2.1 - vec2(uTime * 0.09, uTime * 0.10));
          float rip = r1 * 0.72 + r2 * 0.28;
          vec3 deepJade = pow(vec3(0.19, 0.43, 0.46), vec3(2.2));
          vec3 shallowAqua = pow(vec3(0.28, 0.52, 0.53), vec3(2.2));
          vec3 nightDeep = pow(vec3(0.07, 0.15, 0.30), vec3(2.2));
          vec3 nightShallow = pow(vec3(0.11, 0.22, 0.38), vec3(2.2));
          vec3 col = mix(
            mix(deepJade, shallowAqua, smoothstep(0.24, 0.80, rip)),
            mix(nightDeep, nightShallow, smoothstep(0.24, 0.80, rip)),
            smoothstep(0.15, 0.85, uNight)
          );
          float glint = smoothstep(0.82, 0.94, rip) * (1.0 - smoothstep(1.2, 4.5, max(fwidth(vWaterWorld.x), fwidth(vWaterWorld.z))));
          col = mix(col, pow(vec3(0.78, 0.90, 0.89), vec3(2.2)), glint * 0.12 * (1.0 - uNight * 0.7));
          // Shimmering warm golden lantern/window reflections dancing on twilight river & basin water (Tiny Glade official-05)
          float nightRefl = smoothstep(0.20, 0.82, uNight);
          if (nightRefl > 0.01) {
            float urbanNear = 1.0 - smoothstep(750.0, 1850.0, length(vWaterWorld.xz));
            float reflBand = smoothstep(0.56, 0.88, wn(vWaterWorld.xz * vec2(0.09, 0.26) + vec2(uTime * 0.14, -uTime * 0.18)));
            float shimmer = smoothstep(0.62, 0.92, r2) * reflBand * urbanNear * nightRefl;
            totalEmissiveRadiance += vec3(0.95, 0.62, 0.22) * shimmer * 0.34;
          }
          diffuseColor.rgb = col;
        }`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = 0.94;`
      );
  };
  mat.customProgramCacheKey = () => "tg-city-water-v3";
  return mat;
}

/**
 * Pillowy Gouache Mediterranean Tree & Shrub Material (with `gl_FragColor.a = 0.25` to skip dark Contact-AO halos!)
 */
export function createTinyGladeTreeMaterial(
  uniforms: CityUniforms
): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: false,
    roughness: 0.91,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms["uYear"] = uniforms.uYear;
    shader.uniforms["uTime"] = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 aLife;
        uniform float uYear;
        uniform float uTime;
        varying float vCanopyH;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          float age = uYear - aLife.x;
          float k = aLife.x < -50000.0 ? 1.0 : clamp(age / 12.0, 0.25, 1.0);
          transformed *= k;
          // Gentle FBM-like breeze sway on upper canopy crowns
          vec3 instPos = vec3(instanceMatrix[3]);
          float heightMask = smoothstep(1.2, 8.5, transformed.y);
          float gust = sin(uTime * 1.35 + instPos.x * 0.07 + instPos.z * 0.05) * 0.16 * heightMask;
          transformed.x += gust;
          transformed.z += gust * 0.55;
          vCanopyH = clamp(transformed.y / 14.0, 0.0, 1.0);
          if (uYear < aLife.x || uYear >= aLife.y) transformed = vec3(0.0, -100000.0, 0.0);
        }`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vCanopyH;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        // Warm sunlit crown lift + cool olive under-crown depth; the greens stay sage and mint as in the references,
        // never lime (a yellow-green crown under a warm sun goes fluorescent, art review 2026-12-02)
        diffuseColor.rgb *= mix(vec3(0.80, 0.84, 0.90), vec3(1.04, 1.08, 1.02), vCanopyH);
        {
          // the yellow a green carries over its blue, moved out of red and into blue: lime to sage, dark greens untouched
          float tgYellow = max(0.0, min(diffuseColor.r, diffuseColor.g) - diffuseColor.b) * smoothstep(-0.03, 0.05, diffuseColor.g - diffuseColor.r);
          diffuseColor.rgb += vec3(-0.26, -0.08, 0.40) * tgYellow;
        }`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = 0.25;`
      );
  };
  mat.customProgramCacheKey = () => "tg-city-tree-v4";
  return mat;
}

let softSmokePuffTex: Texture | null = null;
export function getSoftSmokePuffTexture(): Texture {
  if (softSmokePuffTex) return softSmokePuffTex;
  if (typeof document === "undefined") {
    const fallback = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    fallback.needsUpdate = true;
    return fallback;
  }
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0.0, "rgba(255, 250, 244, 1.0)");
  grad.addColorStop(0.38, "rgba(250, 243, 236, 0.72)");
  grad.addColorStop(0.72, "rgba(242, 233, 228, 0.22)");
  grad.addColorStop(1.0, "rgba(242, 233, 228, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  softSmokePuffTex = new CanvasTexture(canvas);
  softSmokePuffTex.colorSpace = SRGBColorSpace;
  softSmokePuffTex.needsUpdate = true;
  return softSmokePuffTex;
}

const propFallbackTex = new DataTexture(
  new Uint8Array([255, 255, 255, 255]),
  1,
  1
);
propFallbackTex.needsUpdate = true;
const uPropAtlas: { value: Texture } = { value: propFallbackTex };
const uPropAtlasReady = { value: 0 };
let propAtlasRequested = false;

function ensureCityPropAtlas(): void {
  if (propAtlasRequested || typeof Image === "undefined") return;
  propAtlasRequested = true;
  new TextureLoader().load(
    withBasePath("/worlds/cities/supply/library-3c700fc8d983.png"),
    (tex) => {
      tex.flipY = false;
      tex.colorSpace = SRGBColorSpace;
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      tex.anisotropy = 4;
      uPropAtlas.value = tex;
      uPropAtlasReady.value = 1;
    }
  );
}

let cachedBrushLeafTex: Texture | null = null;
function getCityBrushLeafTexture(): Texture {
  if (cachedBrushLeafTex) return cachedBrushLeafTex;
  if (typeof document === "undefined") {
    const fallback = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    fallback.needsUpdate = true;
    cachedBrushLeafTex = fallback;
    return fallback;
  }
  cachedBrushLeafTex = createBrushLeafTexture();
  return cachedBrushLeafTex;
}

/**
 * Villa Rustica-style Painterly Gouache Brush-Leaf Card Canopy Material for City Trees.
 * Renders instanced camera-facing painterly leaf-dab clusters with spherical crown-normal
 * 3-tone gouache shading, golden-hour subsurface rim backscatter, traveling 2D FBM wind
 * gusts, GPU `aLife` year-culling/sapling growth, and `gl_FragColor.a = 0.25` (zero AO halo).
 */
export function createTinyGladeLeafCardMaterial(
  uniforms: CityUniforms
): ShaderMaterial {
  const leafTex = getCityBrushLeafTexture();
  return new ShaderMaterial({
    uniforms: {
      uLeafMap: { value: leafTex },
      uYear: uniforms.uYear,
      uTime: uniforms.uTime,
      uSunDir: uniforms.uSunDir,
      uSunColor: uniforms.uSunColor,
      uSkyColor: uniforms.uSkyColor,
      uFogColor: uniforms.uFogColor,
      uSunIntensity: uniforms.uSunIntensity,
    },
    side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aLife;
      attribute vec3 aCardLocal;
      attribute vec3 aCrownCenter;
      attribute vec4 aCardParams;
      attribute vec3 aColLit;
      attribute vec3 aColMid;
      attribute vec3 aColShade;

      uniform float uYear;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vCrownNormal;
      varying vec3 vWorldPos;
      varying vec3 vColLit;
      varying vec3 vColMid;
      varying vec3 vColShade;
      varying float vOuterShell;

      float gHash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float gNoise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(gHash2(i + vec2(0.0, 0.0)), gHash2(i + vec2(1.0, 0.0)), u.x),
          mix(gHash2(i + vec2(0.0, 1.0)), gHash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float gFbmWind(vec2 p) {
        return gNoise2(p) * 0.62 + gNoise2(p * 2.13 + vec2(17.3, 9.2)) * 0.38;
      }

      void main() {
        vUv = uv;
        vColLit = aColLit;
        vColMid = aColMid;
        vColShade = aColShade;

        if (uYear < aLife.x || uYear >= aLife.y) {
          vCrownNormal = vec3(0.0, 1.0, 0.0);
          vWorldPos = vec3(0.0, -100000.0, 0.0);
          vOuterShell = 0.0;
          gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
          return;
        }

        float age = uYear - aLife.x;
        float k = aLife.x < -50000.0 ? 1.0 : clamp(age / 12.0, 0.25, 1.0);
        float instScale = length(vec3(instanceMatrix[0].xyz)) * k;

        vec3 anchorW = (modelMatrix * instanceMatrix * vec4(aCardLocal * k, 1.0)).xyz;
        vec3 crownW = (modelMatrix * instanceMatrix * vec4(aCrownCenter * k, 1.0)).xyz;

        float cardSize = aCardParams.x * instScale;
        float roll = aCardParams.y;
        float phase = aCardParams.z;
        float crownRadius = max(0.75, aCardParams.w * instScale);

        vec2 windDir = normalize(vec2(0.84, 0.54));
        float gust = smoothstep(0.42, 0.86, gFbmWind(anchorW.xz * 0.038 - windDir * uTime * 0.52));
        float flutter = sin(uTime * (2.3 + fract(phase * 0.17) * 2.0) + phase) * (0.045 + 0.18 * gust) * min(1.6, instScale);
        vec3 anchor = anchorW + vec3(flutter, flutter * 0.32, flutter * 0.58);

        float c = cos(roll + flutter * 0.28);
        float s = sin(roll + flutter * 0.28);
        vec2 rotPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * cardSize;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        vec3 worldPos = anchor + camRight * rotPos.x + camUp * rotPos.y;
        vWorldPos = worldPos;

        vec3 crownVec = worldPos - crownW;
        float cvLen = length(crownVec);
        vOuterShell = clamp(cvLen / crownRadius, 0.0, 1.0);
        vec3 safeBase = anchor - crownW + vec3(0.0, 0.14 * crownRadius, 0.0);
        vec3 nVec = cvLen > 0.05 ? crownVec : safeBase;
        float nLen = length(nVec);
        vCrownNormal = nLen > 1e-4 ? (nVec / nLen) : vec3(0.0, 1.0, 0.0);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLeafMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uSunIntensity;

      varying vec2 vUv;
      varying vec3 vCrownNormal;
      varying vec3 vWorldPos;
      varying vec3 vColLit;
      varying vec3 vColMid;
      varying vec3 vColShade;
      varying float vOuterShell;

      void main() {
        vec4 tex = texture2D(uLeafMap, vUv);
        if (tex.a < 0.50) discard;

        float cnLen = length(vCrownNormal);
        vec3 N = cnLen > 1e-4 ? (vCrownNormal / cnLen) : vec3(0.0, 1.0, 0.0);
        float sLen = length(uSunDir);
        vec3 L = sLen > 1e-4 ? (uSunDir / sLen) : vec3(0.0, 1.0, 0.0);
        vec3 toCam = cameraPosition - vWorldPos;
        float vLen = length(toCam);
        vec3 V = vLen > 1e-4 ? (toCam / vLen) : vec3(0.0, 1.0, 0.0);

        float ndl = dot(N, L) * 0.5 + 0.5;
        float topBias = clamp(N.y * 0.36 + 0.34, 0.0, 0.72);
        float lightFactor = clamp(ndl * 0.76 + topBias * 0.34, 0.0, 1.0);

        float leafStroke = (tex.r - 0.72) * 0.72;
        float leafDepth = mix(0.74, 1.08, smoothstep(0.42, 0.96, tex.r));
        lightFactor = clamp(lightFactor + leafStroke * 0.42, 0.0, 1.0);

        vec3 col = mix(vColShade, vColMid, smoothstep(0.08, 0.56, lightFactor));
        col = mix(col, vColLit, smoothstep(0.48, 0.94, lightFactor));
        col *= leafDepth;

        float duskDim = smoothstep(0.35, 2.2, uSunIntensity);
        float dayExposure = mix(0.24, 0.96, duskDim);
        vec3 envTint = mix(
          uSkyColor * 0.92,
          mix(vec3(0.98), uSunColor * 1.04, 0.30),
          smoothstep(0.25, 0.85, lightFactor) * duskDim
        );
        col *= envTint * dayExposure;

        // Apply sage shift AFTER warm sun tinting so low golden afternoon light never turns green crowns lime
        {
          float leafYellow = max(0.0, min(col.r, col.g) - col.b) * smoothstep(-0.02, 0.05, col.g - col.r);
          col += vec3(-0.28, -0.08, 0.42) * leafYellow;
        }

        float backDot = max(1e-5, clamp(dot(-V, L), 0.0, 1.0));
        float backScatter = pow(backDot, 2.8) * smoothstep(0.35, 0.98, vOuterShell);
        col += uSunColor * backScatter * 0.16 * duskDim;

        float dist = vLen;
        float fogF = smoothstep(260.0, 3200.0, dist) * 0.65;
        col = mix(col, uFogColor, clamp(fogF, 0.0, 0.72));

        gl_FragColor = vec4(col, 0.25);
      }
    `,
  });
}

/**
 * Villa Rustica-Grade Multi-Class Procedural Micro-Weathering Prop Material
 * Preserves Blender 5.0 smooth & beveled split normals and routes every prop surface through
 * dedicated Tiny Glade weathering shaders via `aMatClass`:
 *   1 = Cracked & flaking limewash plaster / painted surfaces (craquelure, chipped paint, rising damp, salt line)
 *   2 = Chiseled stone, travertine, marble & brick (bedding strata, pale arris wear, ringed Xanthoria/Parmelia lichens, damp base moss)
 *   3 = Kiln-fired terracotta, amphorae, dolia, pots & roof tiles (kiln firing shifts, sandy grog, iron flecks, hard-water lime/salt bloom, mossy bases)
 *   4 = Aged oak/cedar timber, bark, vines, wattle & carts (warped 36 Hz woodgrain, UV driftwood silvering, damp base moss)
 *   5 = 3D bryophyte moss cushions (3-tone olive-to-chartreuse body, 130 Hz spore-tuft micro-bump, grazing #aac74e velvet Fresnel rim!)
 *   6 = Forged wrought iron & patinated Roman bronze (hammer peen, warm ferric rust, turquoise-sage verdigris patina, burnished edges)
 *   7 = Woven sun-bleached linen awnings, banners, sails & burlap (warp/weft weave, gentle 2-layer wind-billow sway)
 *   8 = Sculpted 3D foliage, leaves, grasses & blossoms (sunlit vitality, wind sway, golden backscatter, skip Contact AO)
 *   9 = Cerulean-jade basin water with gouache brushstroke ripples & meniscus glow
 *  10 = Warm flickering lantern / brazier ember flames
 */
export function createTinyGladePropMaterial(
  uniforms: CityUniforms,
  floatOnWater: boolean,
  foliage = false
): MeshStandardMaterial {
  ensureCityPropAtlas();
  const mat = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: false,
    roughness: foliage ? 0.91 : 0.87,
    metalness: foliage ? 0.0 : 0.04,
    side: DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms["uYear"] = uniforms.uYear;
    shader.uniforms["uTime"] = uniforms.uTime;
    shader.uniforms["uNight"] = uniforms.uNight;
    shader.uniforms["uSunDir"] = uniforms.uSunDir;
    shader.uniforms["uSunColor"] = uniforms.uSunColor;
    shader.uniforms["uPropAtlas"] = uPropAtlas;
    shader.uniforms["uPropAtlasReady"] = uPropAtlasReady;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 aLife;
        attribute float aGlow;
        attribute float aMatClass;
        attribute vec2 aPropUv;
        uniform float uYear;
        uniform float uTime;
        flat varying float vGlow;
        flat varying float vMatClass;
        varying vec2 vPropUv;
        varying float vLocalY;
        varying vec3 vPropLocal;
        varying vec3 vPropWorld;
        varying vec3 vPropNormalW;
        varying float vInstHash;
        float pVertHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          vLocalY = position.y;
          vPropLocal = position;
          vec3 ipf = vec3(instanceMatrix[3]);
          vInstHash = pVertHash(floor(ipf * 10.0) * 0.1 + 0.73);
          ${
            floatOnWater
              ? `transformed.y += sin(ipf.x * 0.07 + uTime * 0.65) * 0.12 + cos(ipf.z * 0.06 + uTime * 0.50) * 0.12
            + transformed.z * sin(uTime * 1.05 + ipf.x * 0.37) * 0.026;`
              : ""
          }
          if (aGlow < -0.5 && aGlow > -1.5) {
            float sway = sin(uTime * 1.8 + ipf.x * 0.41 + ipf.z * 0.37 + position.y * 2.2) * 0.024 * smoothstep(0.08, 1.15, position.y);
            transformed.x += sway;
            transformed.z += sway * 0.62;
          } else if (abs(aMatClass - 7.0) < 0.25) {
            // Gentle Tiny Glade cloth billow on elevated banners, awnings, curtains & garlands
            float hangMask = smoothstep(1.15, 2.65, position.y);
            float billow = (sin(uTime * 2.1 + ipf.x * 0.37 + position.x * 2.8) * 0.028
                          + cos(uTime * 3.4 + ipf.z * 0.43 + position.y * 3.1) * 0.012) * hangMask;
            transformed.z += billow;
            transformed.x += billow * 0.38;
          }
          if (uYear < aLife.x || uYear >= aLife.y) transformed = vec3(0.0, -100000.0, 0.0);
          vGlow = aGlow;
          vMatClass = aMatClass;
          vPropUv = aPropUv;
          vPropWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          vec3 nw = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal;
          vPropNormalW = length(nw) > 1e-5 ? normalize(nw) : vec3(0.0, 1.0, 0.0);
        }`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uNight;
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform sampler2D uPropAtlas;
        uniform float uPropAtlasReady;
        flat varying float vGlow;
        flat varying float vMatClass;
        varying vec2 vPropUv;
        varying float vLocalY;
        varying vec3 vPropLocal;
        varying vec3 vPropWorld;
        varying vec3 vPropNormalW;
        varying float vInstHash;
        float ph31(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float pn31(vec3 x) {
          vec3 i = floor(x), f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(ph31(i), ph31(i + vec3(1,0,0)), f.x),
                mix(ph31(i + vec3(0,1,0)), ph31(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(ph31(i + vec3(0,0,1)), ph31(i + vec3(1,0,1)), f.x),
                mix(ph31(i + vec3(0,1,1)), ph31(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }
        float pFbm3(vec3 p) {
          return pn31(p) * 0.57 + pn31(p * 2.13 + 3.7) * 0.29 + pn31(p * 4.41 + 9.1) * 0.14;
        }
        vec3 pLin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float tgPropRoughMod = 0.0;
        float tgPropMetalMod = 0.0;
        float tgPropH = 0.0;
        float tgPropBump = 0.0;
        if (vPropUv.x > -50.0 && uPropAtlasReady > 0.5) {
          diffuseColor.rgb = texture2D(uPropAtlas, vPropUv).rgb;
        }
        float camDistP = length(cameraPosition - vPropWorld);
        float propClose = 1.0 - smoothstep(26.0, 96.0, camDistP);
        vec3 nW = length(vPropNormalW) > 1e-4 ? normalize(vPropNormalW) : vec3(0.0, 1.0, 0.0);
        vec3 pOff = vec3(vInstHash * 27.3, fract(vInstHash * 7.13) * 19.7, fract(vInstHash * 13.7) * 33.1);
        vec3 pCoord = vPropLocal + pOff;
        float fMacro = pFbm3(vPropWorld * 1.15);
        float fMeso = pFbm3(pCoord * 4.8);
        float fFine = pn31(pCoord * 24.0);
        float fUltra = pn31(pCoord * 82.0);
        int mCls = int(floor(vMatClass + 0.5));
        float h2 = fract(vInstHash * 17.31);
        float h3 = fract(vInstHash * 43.91);

        if (mCls == 9 || vGlow < -2.5) {
          // 9. Serene Villa Rustica cerulean-jade basin water + painted brushstroke ripples + pale aqua rim
          float r1 = pn31(vec3(vPropWorld.xz * 4.8 + vec2(uTime * 0.18, -uTime * 0.12), 1.3));
          float r2 = pn31(vec3(vPropWorld.xz * 8.2 + vec2(-uTime * 0.14, uTime * 0.16), 4.7));
          float stroke = r1 * 0.58 + r2 * 0.42;
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.80, diffuseColor.rgb * 1.18 + vec3(0.05, 0.11, 0.11), smoothstep(0.32, 0.82, stroke));
          float rimHint = smoothstep(0.66, 0.88, stroke);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.76, 0.89, 0.88)), rimHint * 0.24);
          tgPropRoughMod = -0.58;
        } else if (mCls == 5 || (vGlow < -1.5 && vGlow > -2.5)) {
          // 5. 3D Velvety Bryophyte Moss Cushions (rich forest-olive root -> lush moss body -> delicate sunlit velvet!)
          float spore = pn31(pCoord * 128.0);
          float tuft = pFbm3(pCoord * 18.0);
          vec3 mBase = pLin(vec3(0.11, 0.20, 0.07));
          vec3 mMid = pLin(vec3(0.21, 0.34, 0.11));
          vec3 mLit = pLin(vec3(0.30, 0.43, 0.15));
          vec3 mBody = mix(mMid, mLit, clamp(tuft * 0.65 + vInstHash * 0.35, 0.0, 1.0)) * (0.90 + 0.20 * spore);
          float dome = smoothstep(0.0, 0.68, clamp(nW.y * 0.65 + vLocalY * 0.85 + (tuft - 0.5) * 0.22, 0.0, 1.0));
          diffuseColor.rgb = mix(mBase, mBody, dome);
          tgPropH = spore * 0.65 + tuft * 0.35;
          tgPropBump = 0.011 * propClose;
          tgPropRoughMod = 0.10;
        } else if (mCls == 8 || (vGlow < -0.5 && vGlow > -1.5)) {
          // 8. Living 3D sculpted leaves, grass blades, vines & petals (sunlit gouache vitality!)
          float leafMottle = 0.90 + fMeso * 0.18 + (fFine - 0.5) * 0.08;
          diffuseColor.rgb *= leafMottle * vec3(1.0, 1.05, 1.0);
          // Warm sunlit upper tips vs deeper inner crown shade
          diffuseColor.rgb *= mix(vec3(0.86, 0.90, 0.86), vec3(1.06, 1.07, 0.99), clamp(nW.y * 0.5 + 0.5, 0.0, 1.0));
          // gouache greens: sage and mint, never lime (petals and autumn leaves have no green excess and pass)
          {
            float leafYellow = max(0.0, min(diffuseColor.r, diffuseColor.g) - diffuseColor.b) * smoothstep(-0.03, 0.05, diffuseColor.g - diffuseColor.r);
            diffuseColor.rgb += vec3(-0.26, -0.08, 0.40) * leafYellow;
          }
          tgPropRoughMod = 0.04;
        } else if (mCls == 1) {
          // 1. Cracked & Flaking Painted Limewash Plaster (craquelure, peeling paint chips exposing clay/brick, rising damp & salt line!)
          vec3 batchTint = mix(vec3(1.04, 1.01, 0.97), vec3(0.94, 0.92, 0.89), vInstHash);
          diffuseColor.rgb *= batchTint * (0.94 + fMeso * 0.12 + (fUltra - 0.5) * 0.04);
          // Hairline craquelure web in weathered patches
          float craqPatch = smoothstep(0.54, 0.82, fMacro);
          if (craqPatch > 0.01 && propClose > 0.05) {
            vec3 wc = pCoord * 12.0 + vec3(fMeso * 2.2);
            float c1 = pow(max(1e-5, clamp(1.0 - abs(sin(wc.x + wc.y * 0.75 + wc.z)), 0.0, 1.0)), 30.0);
            float c2 = pow(max(1e-5, clamp(1.0 - abs(sin(wc.x * 0.65 - wc.y * 1.1 + wc.z * 0.8 + 1.6)), 0.0, 1.0)), 30.0);
            float craq = clamp(max(c1, c2 * 0.85), 0.0, 1.0) * craqPatch * propClose;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.68, 0.63, 0.57), craq * 0.45);
            tgPropH -= craq * 0.40;
          }
          // Flaking / chipped paint revealing warm terracotta brick or aged substrate + crisp pale upturned paint lip!
          float flakeField = fMeso * 0.62 + fFine * 0.38 + (1.0 - smoothstep(0.0, 0.55, vLocalY)) * 0.18;
          float flakeMask = smoothstep(0.74, 0.77, flakeField) * propClose;
          float flakeRim = clamp(smoothstep(0.69, 0.74, flakeField) * propClose - flakeMask, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.14, flakeRim * 0.75);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.68, 0.40, 0.28)), flakeMask * 0.72);
          // Capillary rising damp + wavy chalky salt tide line + damp base moss
          float tideY = 0.34 + (fMacro - 0.5) * 0.14;
          float damp = 1.0 - smoothstep(0.02, tideY, vLocalY);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.70, 0.72, 0.58), damp * 0.46);
          float salt = exp(-pow((vLocalY - tideY) / 0.035, 2.0)) * smoothstep(0.36, 0.76, fFine);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.92, 0.89, 0.82)), salt * 0.36 * propClose);
          tgPropH += fMeso * 0.45 + fUltra * 0.35 - flakeMask * 0.32;
          tgPropBump = 0.006 * propClose;
          tgPropRoughMod = 0.05;
        } else if (mCls == 2) {
          // 2. Chiseled Stone, Travertine, Marble & Brick (strata, pale arris wear, ringed Xanthoria/Parmelia lichens, damp moss!)
          vec3 quarryTint = vec3(
            1.0 + (vInstHash - 0.5) * 0.12,
            1.0 + (vInstHash - 0.5) * 0.10 + (h2 - 0.5) * 0.05,
            1.0 + (vInstHash - 0.5) * 0.08 - (h2 - 0.5) * 0.05
          );
          diffuseColor.rgb *= quarryTint * (0.92 + fMeso * 0.13 + (fFine - 0.5) * 0.07 + (fUltra - 0.5) * 0.05);
          // Horizontal Tiburtine travertine sedimentary strata & hairline marble veining
          float strata = sin(vPropLocal.y * 34.0 + vInstHash * 12.0 + fMeso * 3.4) * 0.5 + 0.5;
          float thinSeam = smoothstep(0.76, 0.95, strata);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.84, 0.80, 0.73), thinSeam * 0.24 * propClose);
          // Pale hand-chiseled arris dust wear on protruding upper/angled stone faces
          float arrisWear = smoothstep(0.35, 0.82, fFine) * (1.0 - abs(nW.y * 2.0 - 1.0)) * 0.42;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 1.18, pLin(vec3(0.93, 0.88, 0.77)), 0.30), arrisWear * propClose);
          // Crustose lichen (Xanthoria ochre, Parmelia sage) on upward stone faces: a few ragged soft colonies, never
          // a scatter of ringed discs (polka dots, art review 2026-12-02)
          float lichenFace = smoothstep(0.32, 0.76, nW.y) * propClose;
          if (lichenFace > 0.01) {
            vec3 lCell = floor(pCoord * 2.1);
            vec3 lFrac = fract(pCoord * 2.1) - 0.5;
            float lSel = ph31(lCell + 19.3);
            if (lSel > 0.84) {
              vec3 cJit = (vec3(ph31(lCell), ph31(lCell + 7.1), ph31(lCell + 13.7)) - 0.5) * 0.4;
              float rMax = 0.14 + 0.22 * ph31(lCell + 3.3);
              float dLic = length(lFrac - cJit) + (fFine - 0.5) * 0.20 + (fMeso - 0.5) * 0.10;
              float thallus = (1.0 - smoothstep(rMax * 0.45, rMax, dLic)) * lichenFace;
              if (thallus > 0.01) {
                vec3 xan = mix(pLin(vec3(0.70, 0.56, 0.26)), pLin(vec3(0.80, 0.69, 0.36)), fFine);
                vec3 par = mix(pLin(vec3(0.58, 0.62, 0.52)), pLin(vec3(0.72, 0.75, 0.66)), fFine);
                diffuseColor.rgb = mix(diffuseColor.rgb, mix(par, xan, step(0.62, ph31(lCell + 29.1))), thallus * (0.28 + 0.16 * fFine));
                tgPropH += thallus * 0.10;
              }
            }
          }
          // Velvety rising damp moss along stone feet (vLocalY < 0.48m) & shaded ledges
          float baseMoss = (1.0 - smoothstep(0.02, 0.48 + (fMacro - 0.45) * 0.24, vLocalY)) * smoothstep(0.38, 0.76, fMeso);
          float shelfMoss = smoothstep(0.62, 0.94, nW.y) * smoothstep(0.56, 0.84, fMacro * 0.5 + fMeso * 0.5) * 0.46;
          vec3 sMossCol = mix(pLin(vec3(0.22, 0.36, 0.13)), pLin(vec3(0.40, 0.56, 0.20)), fFine);
          diffuseColor.rgb = mix(diffuseColor.rgb, sMossCol, clamp(baseMoss * 0.62 + shelfMoss, 0.0, 0.66));
          tgPropH += fMeso * 0.40 + fUltra * 0.35 - thinSeam * 0.20;
          tgPropBump = 0.0085 * propClose;
          tgPropRoughMod = (fFine - 0.5) * 0.06;
        } else if (mCls == 3) {
          // 3. Kiln-Fired Terracotta, Amphorae, Dolia, Urns, Planters & Roof Tiles (kiln shifts, grog, iron pinpoints, hard-water salt bloom, moss!)
          vec3 kilnShift = mix(vec3(0.84, 0.74, 0.68), vec3(1.15, 1.07, 0.93), vInstHash);
          kilnShift = mix(kilnShift, vec3(1.09, 0.93, 0.77), (h2 - 0.5) * 0.42);
          diffuseColor.rgb *= kilnShift;
          // Clay clouding + sandy mineral grog + dark iron-oxide flecks
          diffuseColor.rgb *= 0.91 + fMeso * 0.15 + (fFine - 0.5) * 0.08 + (fUltra - 0.5) * 0.05;
          float ironPin = smoothstep(0.80, 0.94, fUltra);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.26, 0.12, 0.08)), ironPin * 0.32 * propClose);
          // Pale hard-water lime / mineral salt efflorescence bloom around vessel bellies & upper rims!
          float bellySalt = (1.0 - smoothstep(0.06, 0.56 + (fMacro - 0.5) * 0.18, vLocalY)) * smoothstep(0.36, 0.78, fMeso);
          float rimSalt = smoothstep(0.32, 0.85, nW.y) * smoothstep(0.42, 0.82, fMeso * 0.6 + fFine * 0.4);
          float saltBloom = clamp(bellySalt * 0.78 + rimSalt * 0.55, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.88, 0.83, 0.75)), saltBloom * 0.40);
          // Warm kiln wear highlight on sun-exposed shoulders + mossy clay base + golden terracotta lichens
          float sunShoulder = smoothstep(0.45, 0.92, nW.y) * smoothstep(0.45, 0.85, fMeso);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.90, 0.68, 0.48)), sunShoulder * 0.24);
          float potMoss = (1.0 - smoothstep(0.02, 0.34, vLocalY + (fMacro - 0.5) * 0.12)) * smoothstep(0.48, 0.82, fMeso);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.28, 0.42, 0.16)), potMoss * 0.48);
          float potLich = smoothstep(0.76, 0.91, pFbm3(pCoord * 8.5 + 5.1)) * step(0.40, h3) * smoothstep(0.20, 0.75, nW.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.76, 0.64, 0.30)), potLich * 0.36 * propClose);
          tgPropH = fMeso * 0.38 + fFine * 0.32 + fUltra * 0.30;
          tgPropBump = 0.008 * propClose;
          tgPropRoughMod = saltBloom * 0.08 + (fFine - 0.5) * 0.06;
        } else if (mCls == 4) {
          // 4. Aged Cedar/Oak Timber, Carts, Barrels, Pergolas, Bark & Wattle (warped 36 Hz woodgrain + UV driftwood silvering + damp foot moss!)
          vec3 woodC = pCoord * vec3(11.0, 2.6, 11.0);
          float grain = sin((pCoord.x + pCoord.z + pFbm3(woodC * 0.45) * 0.34) * 32.0) * 0.5 + 0.5;
          float fiber = pn31(pCoord * vec3(38.0, 6.5, 38.0));
          diffuseColor.rgb *= (0.89 + 0.18 * grain + (fiber - 0.5) * 0.08 + (vInstHash - 0.5) * 0.10);
          // Sun-silvered UV driftwood patina on lower post/cart feet & sun-exposed top planks!
          float lowDrift = (1.0 - smoothstep(0.05, 0.46 + (fMacro - 0.5) * 0.14, vLocalY)) * smoothstep(0.34, 0.78, fMeso);
          float topDrift = smoothstep(0.42, 0.88, nW.y) * smoothstep(0.38, 0.80, fMacro * 0.5 + grain * 0.5);
          float silverPatina = clamp(lowDrift * 0.64 + topDrift * 0.50, 0.0, 0.74);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, pLin(vec3(0.65, 0.61, 0.55)), 0.62), silverPatina);
          // Subtle damp olive moss on weathered timber bases
          float woodMoss = (1.0 - smoothstep(0.0, 0.28, vLocalY)) * smoothstep(0.55, 0.86, fMeso);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.26, 0.40, 0.16)), woodMoss * 0.40);
          tgPropH = grain * 0.62 + fiber * 0.38;
          tgPropBump = 0.012 * propClose;
          tgPropRoughMod = (1.0 - grain) * 0.06 + silverPatina * 0.06;
        } else if (mCls == 6) {
          // 6. Forged Wrought Iron & Patinated Roman Bronze (hammer peen, warm ferric rust, turquoise-sage verdigris patina, burnished sheen!)
          float hammer = pFbm3(pCoord * 24.0);
          diffuseColor.rgb *= (0.88 + 0.22 * hammer);
          // Distinguish dark wrought iron vs warmer Roman bronze/gilt from base chroma
          float isBronze = smoothstep(0.04, 0.14, diffuseColor.r - diffuseColor.b);
          float crevice = smoothstep(0.42, 0.84, fMeso * 0.62 + fFine * 0.38);
          // Warm oxidized ferric rust in damp iron joints
          vec3 rustCol = mix(pLin(vec3(0.52, 0.24, 0.11)), pLin(vec3(0.66, 0.34, 0.15)), fFine);
          float rustMask = crevice * (1.0 - isBronze * 0.55) * 0.56;
          diffuseColor.rgb = mix(diffuseColor.rgb, rustCol, rustMask);
          // Dusty turquoise-sage Roman bronze verdigris patina in sheltered & upward pockets
          float verdMask = smoothstep(0.52, 0.86, pFbm3(pCoord * 13.0 + 6.4)) * (0.45 + 0.55 * isBronze) * 0.52;
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.34, 0.54, 0.45)), verdMask);
          tgPropH = hammer * 0.58 + fUltra * 0.42;
          tgPropBump = 0.009 * propClose;
          tgPropRoughMod = -0.30 + rustMask * 0.34 + verdMask * 0.24;
          tgPropMetalMod = 0.48 * (1.0 - clamp(rustMask + verdMask, 0.0, 0.85));
        } else if (mCls == 7) {
          // 7. Sun-Bleached Woven Linen Awnings, Banners, Curtains, Sails & Burlap Sacks
          float warp = sin(vPropLocal.x * 95.0 + fMeso * 2.0) * 0.5 + 0.5;
          float weft = sin((vPropLocal.y + vPropLocal.z) * 95.0 + fFine * 2.0) * 0.5 + 0.5;
          float weave = (warp * 0.5 + weft * 0.5 - 0.5) * 0.09 * propClose;
          float sunBleach = smoothstep(0.35, 0.90, nW.y) * (0.14 + 0.16 * vInstHash);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.10, 1.04) + vec3(0.04, 0.035, 0.025), sunBleach);
          diffuseColor.rgb *= (0.94 + fMeso * 0.11 + weave);
          // Street-hem dust near ground
          float hemDust = (1.0 - smoothstep(0.0, 0.38, vLocalY)) * 0.30;
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.54, 0.47, 0.38)), hemDust);
          tgPropH = warp * 0.5 + weft * 0.5;
          tgPropBump = 0.005 * propClose;
          tgPropRoughMod = 0.07;
        } else {
          // 0 & 10: Organic produce, fauna, lamps & defaults — hand-painted gouache brush variation
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.90) * vec3(1.03, 1.00, 0.95) * (0.93 + fMeso * 0.14);
        }
        float footAO = smoothstep(0.0, 0.50, max(0.0, vLocalY));
        float aoFloor = (mCls == 5 || mCls == 8 || vGlow < -0.5) ? 0.86 : 0.74;
        diffuseColor.rgb *= mix(aoFloor, 1.0, footAO);`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + tgPropRoughMod, 0.22, 0.98);`
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        metalnessFactor = clamp(metalnessFactor + tgPropMetalMod, 0.0, 0.78);`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float lampFlicker = 0.88 + 0.11 * sin(uTime * 5.8 + vPropWorld.x * 2.1 + vPropWorld.z * 1.7)
                          + 0.05 * cos(uTime * 11.4 + vPropWorld.x * 3.7 - vPropWorld.z * 2.9);
        totalEmissiveRadiance += vec3(1.12, 0.74, 0.28) * max(vGlow, 0.0) * (0.62 + uNight * 3.6) * lampFlicker;
        if (vGlow < -0.5 && vGlow > -1.5) {
          vec3 toCamP = cameraPosition - vPropWorld;
          vec3 Vp = length(toCamP) > 1e-4 ? toCamP / length(toCamP) : vec3(0.0, 1.0, 0.0);
          vec3 Lp = length(uSunDir) > 1e-4 ? normalize(uSunDir) : vec3(0.0, 1.0, 0.0);
          float sssP = pow(max(1e-5, clamp(dot(-Vp, Lp), 0.0, 1.0)), 2.6);
          totalEmissiveRadiance += (diffuseColor.rgb * 0.09 + uSunColor * sssP * 0.11) * (1.0 - uNight * 0.82);
        }`
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        if (tgPropBump > 0.0005) {
          vec2 dST = vec2(dFdx(tgPropH), dFdy(tgPropH));
          vec3 sigX = dFdx(vViewPosition);
          vec3 sigY = dFdy(vViewPosition);
          vec3 r1 = cross(sigY, normal);
          vec3 r2 = cross(normal, sigX);
          float det = dot(sigX, r1);
          if (abs(det) > 1e-6) {
            vec3 surfGrad = sign(det) * (dST.x * r1 + dST.y * r2);
            vec3 pert = abs(det) * normal - tgPropBump * surfGrad;
            if (length(pert) > 1e-5) normal = normalize(pert);
          }
        }
        if (vGlow < -0.5 && vGlow > -1.5) {
          vec3 upView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 nMix = mix(normal, upView, 0.42);
          if (length(nMix) > 1e-4) normal = normalize(nMix);
        }
        if (int(floor(vMatClass + 0.5)) == 5 || (vGlow < -1.5 && vGlow > -2.5)) {
          // Subtle Villa Rustica grazing bryophyte velvet rim (never glowing neon yellow!)
          float vLen = length(vViewPosition);
          vec3 vDir = vLen > 1e-4 ? (vViewPosition / vLen) : vec3(0.0, 0.0, 1.0);
          float bryoRim = pow(max(1e-5, clamp(1.0 - abs(dot(normal, vDir)), 0.0, 1.0)), 2.1);
          diffuseColor.rgb = mix(diffuseColor.rgb, pLin(vec3(0.49, 0.62, 0.22)), bryoRim * 0.36);
        }`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = (vGlow < -0.5 && vGlow > -2.5) ? 0.25 : 0.88;`
      );
  };
  mat.customProgramCacheKey = () => `tg-city-prop-v9-${floatOnWater}-${foliage}`;
  return mat;
}

export function createTinyGladeFarMaterial(uniforms?: CityUniforms): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: false,
    roughness: 0.94,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms["uYear"] = uniforms?.uYear ?? { value: 120 };
    shader.uniforms["uTime"] = uniforms?.uTime ?? { value: 0 };
    shader.uniforms["uNight"] = uniforms?.uNight ?? { value: 0 };
    shader.uniforms["uSunDir"] = uniforms?.uSunDir ?? { value: new Vector3(0.6, 0.55, 0.45).normalize() };
    shader.uniforms["uFogColor"] = uniforms?.uFogColor ?? { value: new Color("#d6dfea") };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec4 surf;
        attribute float base;
        varying vec3 vFarWorld;
        varying vec4 vFarSurf;
        varying float vFarArch;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vFarWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vFarSurf = surf / 255.0;
        vFarArch = base;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vFarWorld;
        varying vec4 vFarSurf;
        varying float vFarArch;
        uniform float uYear;
        uniform float uTime;
        uniform float uNight;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        float fh2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float fn2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(fh2(i), fh2(i + vec2(1.0, 0.0)), u.x), mix(fh2(i + vec2(0.0, 1.0)), fh2(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float ffbm(vec2 p) {
          return fn2(p) * 0.56 + fn2(p * 2.09 + 13.1) * 0.29 + fn2(p * 4.21 - 7.3) * 0.15;
        }
        float fvor(vec2 p, out vec2 cid) {
          vec2 id = floor(p), f = fract(p);
          float d1 = 10.0, d2 = 10.0;
          cid = id;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(float(x), float(y));
            vec2 r = o + vec2(0.14) + vec2(fh2(id + o), fh2(id + o + 7.3)) * 0.72 - f;
            float d = dot(r, r);
            if (d < d1) { d2 = d1; d1 = d; cid = id + o; }
            else if (d < d2) { d2 = d; }
          }
          return sqrt(d2) - sqrt(d1);
        }
        vec3 flin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float tgFarRough = 0.94;
        vec3 tgFarEmit = vec3(0.0);
        {
          vec3 col = flin(diffuseColor.rgb);
          vec2 g = vFarWorld.xz;
          float camDist = length(vFarWorld - cameraPosition);

          if (vFarArch > 2.5) {
            // base == 3: Continuous smooth 3D far rivers (Tiber N/S, Aniene, Fossa Traiana) & Alban Crater Lakes!
            float wave = sin(g.x * 0.015 + uTime * 0.75) * cos(g.y * 0.017 - uTime * 0.55) * 0.5 + 0.5;
            vec3 riverJade = vec3(0.09, 0.29, 0.36);
            vec3 riverLight = vec3(0.14, 0.36, 0.42);
            col = mix(riverJade, riverLight, wave * 0.45);
            vec3 viewD = normalize(cameraPosition - vFarWorld);
            vec3 halfV = normalize(normalize(uSunDir) + viewD);
            float glint = pow(max(0.0, halfV.y), 40.0) * (0.4 + 0.6 * wave) * (1.0 - uNight);
            col += vec3(0.95, 0.86, 0.66) * glint * 0.48;
            tgFarRough = 0.20;
          } else if (vFarArch > 1.5) {
            // base == 2: Continuous unbroken 3D Consular Highway ribbons across farLand (zero dotted vertex aliasing!)
            float stoneTex = ffbm(g / 45.0);
            col *= 0.90 + stoneTex * 0.20;
            tgFarRough = 0.92;
          } else if (vFarArch > 0.5) {
            // base == 1: Distant 3D Latium cities (Ostia, Portus, Veii, Fidenae, Tibur, Tusculum, Alba Longa, Praeneste...)
            float masonry = ffbm(g * 0.05 + vFarWorld.y * 0.08);
            col *= 0.92 + masonry * 0.18;
            float townGlow = smoothstep(0.32, 0.85, uNight) * (0.45 + 0.55 * fn2(g * 0.04));
            tgFarEmit += vec3(0.85, 0.52, 0.20) * townGlow * 0.32;
            tgFarRough = 0.84;
          } else {
            // base == 0: Sculpted Latium countryside & mountain terrain
            float forestW = clamp(vFarSurf.x, 0.0, 1.0);
            float cultW = clamp(vFarSurf.y, 0.0, 1.0);
            float waterW = clamp(vFarSurf.z, 0.0, 1.0);
            float impPeak = smoothstep(-750.0, -50.0, uYear) * (1.0 - smoothstep(380.0, 750.0, uYear) * 0.45);

            float macro = ffbm(g / 1150.0);
            float meso = ffbm(g / 240.0 + 7.1);

            // 0. Match Ground's linear Villa Rustica meadow base where terrain is open pasture/meadow (eliminates ±6075 m Iron Age seam!)
            float meadowOpen = clamp(1.0 - max(forestW * 1.15, max(cultW * 1.1, waterW * 1.4)), 0.0, 1.0);
            if (meadowOpen > 0.01) {
              vec3 grassLush = vec3(0.22, 0.40, 0.14);
              vec3 grassWarm = vec3(0.35, 0.49, 0.17);
              vec3 tgMeadow = mix(grassLush, grassWarm, smoothstep(0.24, 0.78, macro * 0.6 + meso * 0.4));
              col = mix(col, tgMeadow, meadowOpen * 0.56);
            }

            // 1. Constant-basis jittered Voronoi agricultural patchwork (matches Ground seamlessly, ZERO swirl distortion!)
            if (cultW > 0.02) {
              vec2 warp = (vec2(ffbm(g / 520.0 + 3.1), ffbm(g / 520.0 + 19.7)) - 0.5) * 42.0;
              vec2 fieldP = mat2(0.92, -0.39, 0.39, 0.92) * ((g + warp) / vec2(255.0, 195.0));
              vec2 cid;
              float edge = fvor(fieldP, cid);
              float h1 = fh2(cid + 5.3);
              float h2 = fh2(cid + 29.1);
              vec3 wheat = vec3(0.66, 0.52, 0.19);
              vec3 barley = vec3(0.52, 0.44, 0.18);
              vec3 loam = vec3(0.28, 0.19, 0.10);
              vec3 olive = vec3(0.22, 0.34, 0.12);
              vec3 qCol = h1 < 0.38 ? wheat : h1 < 0.64 ? barley : h1 < 0.80 ? loam : olive;
              qCol *= (0.83 + h2 * 0.34) * mix(vec3(0.94, 0.98, 0.94), vec3(1.05, 1.00, 0.94), impPeak);
              float farFeather = smoothstep(0.0, 0.11, edge);
              qCol = mix(mix(barley, olive, 0.48), qCol, mix(0.45, 1.0, farFeather));
              float hedge = (1.0 - smoothstep(0.015, 0.075, edge)) * smoothstep(0.26, 0.72, fn2(g / 110.0));
              col = mix(col, qCol, cultW * 0.68);
              col = mix(col, vec3(0.09, 0.19, 0.07), hedge * cultW * 0.54);
            }

            // 2. Lumpy Mediterranean woodland canopy texture — linear luminance matched directly to Ground's Forest + 3D holm-oak canopy!
            if (forestW > 0.02) {
              float crownA = fn2(g / 82.0 + vec2(4.2, -8.1));
              float crownB = fn2(g / 31.0 + vec2(-11.4, 6.7));
              float clump = smoothstep(0.16, 0.86, crownA * 0.58 + crownB * 0.42);
              vec3 deepWood = vec3(0.048, 0.115, 0.040);
              vec3 midWood  = vec3(0.112, 0.224, 0.078);
              vec3 litCrown = vec3(0.215, 0.355, 0.128);
              vec3 woodCol = mix(deepWood, mix(midWood, litCrown, clump), smoothstep(0.14, 0.86, crownA * 0.5 + crownB * 0.5));
              // a wood's edge is ragged, with bays and outliers: the mesh's own edge is a straight line between far
              // vertices, and a forest drawn to it is a trapezoid
              float woodEdge = forestW + ((ffbm(g / 430.0 + 31.0) - 0.5) * 0.46 + (fn2(g / 97.0 + 5.0) - 0.5) * 0.20) * smoothstep(0.0, 0.22, forestW);
              float woodMix = smoothstep(0.26, 0.70, woodEdge) * 0.84;
              col = mix(col, woodCol, woodMix);
            }

            // 3. Exposed Apennine limestone strata on high peaks (> 260m)
            float alpineRock = smoothstep(260.0, 560.0, vFarWorld.y) * smoothstep(0.35, 0.78, meso);
            col = mix(col, vec3(0.46, 0.43, 0.38), alpineRock * 0.38);

            // 4. Broad Tyrrhenian Sea coast SW
            if (waterW > 0.02) {
              float wMask = smoothstep(0.15, 0.62, waterW);
              float wave = sin(g.x * 0.012 + uTime * 0.7) * cos(g.y * 0.014 - uTime * 0.55) * 0.5 + 0.5;
              vec3 coastalJade = vec3(0.10, 0.29, 0.35);
              vec3 seaAzure = vec3(0.07, 0.20, 0.32);
              vec3 wCol = mix(coastalJade, seaAzure, smoothstep(0.4, 0.95, waterW));
              vec3 viewD = normalize(cameraPosition - vFarWorld);
              vec3 halfV = normalize(normalize(uSunDir) + viewD);
              float glint = pow(max(0.0, halfV.y), 48.0) * (0.45 + 0.55 * wave) * (1.0 - uNight);
              wCol += vec3(0.95, 0.84, 0.62) * glint * 0.55;
              col = mix(col, wCol, wMask);
              tgFarRough = mix(tgFarRough, 0.22, wMask);
            }

            col *= 0.94 + macro * 0.12;
            // Match Ground's lowland-to-hilltop topographic tint + sunlit cloud dapple across the Campagna!
            float topo = smoothstep(6.0, 44.0, vFarWorld.y);
            float topoFade = 1.0 - smoothstep(140.0, 420.0, vFarWorld.y) * 0.65;
            col *= mix(vec3(1.0), mix(vec3(0.82, 0.88, 0.95), vec3(1.16, 1.10, 0.94), topo), topoFade * (1.0 - waterW));
            float farCloud = fn2(g * 0.00055 + 2.7) * 0.65 + fn2(g * 0.0014 - 4.1) * 0.35;
            col *= mix(mix(vec3(0.71, 0.77, 0.87), vec3(1.16, 1.11, 1.00), smoothstep(0.22, 0.76, farCloud)), vec3(1.0), uNight * 0.85);
          }

          // Gentle painterly aerial perspective toward horizon mountains (preserves silhouette & Campagna tonal depth!)
          float hazeT = smoothstep(18000.0, 52000.0, camDist) * 0.32;
          vec3 aerialTint = mix(flin(uFogColor), vec3(0.36, 0.47, 0.60), 0.35);
          col = mix(col, aerialTint, hazeT);

          diffuseColor.rgb = col;
          totalEmissiveRadiance += tgFarEmit;
        }`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = tgFarRough;`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = (vFarArch > 0.5 && vFarArch < 2.5) ? 0.85 : 0.25;`
      );
  };
  mat.customProgramCacheKey = () => "tg-city-far-v9";
  return mat;
}

export function setInstancedLifeAttr(
  geometry: { setAttribute: (n: string, a: InstancedBufferAttribute) => unknown },
  lives: Float32Array
): void {
  geometry.setAttribute("aLife", new InstancedBufferAttribute(lives, 2));
}

export type { Material, SkinnedMesh };
