// Tiny Glade PBR / Matte Gouache Shader Suite for Mused Cities (`/rome` & all historical eras)
// Upgrades Mused's flat Lambert materials into sunlit, hand-painted Tiny Glade gouache shaders while
// preserving 100% compatibility with Mused's GPU `uLifeTex` / `uYear` timeline rising & culling,
// `aLife` instanced lifetimes, baked GPU skeletal crowds, and our `gl_FragColor.a` Contact-AO pipeline.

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
  SRGBColorSpace,
  TextureLoader,
  type Material,
  type SkinnedMesh,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three";

export interface CityUniforms {
  uYear: { value: number };
  uNight: { value: number };
  uTime: { value: number };
  uLifeTex: { value: Texture | null };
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
    if (uYear < life.x || uYear >= life.z) transformed = vec3(0.0, -100000.0, 0.0);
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

  // Discrete 6-swatch Campanian/Roman kiln terracotta palette (zero uniform maroon averaging!)
  vec3 kilnTileSwatch(float h) {
    if (h < 0.18) return lin(vec3(0.886, 0.612, 0.369)); // #e29c5e honey-apricot
    if (h < 0.35) return lin(vec3(0.855, 0.537, 0.314)); // #da8950 warm ochre-terra
    if (h < 0.55) return lin(vec3(0.820, 0.439, 0.275)); // #d17046 classic terracotta
    if (h < 0.75) return lin(vec3(0.784, 0.380, 0.243)); // #c8613e burnt sienna
    if (h < 0.90) return lin(vec3(0.741, 0.396, 0.271)); // #bd6545 warm russet
    return lin(vec3(0.710, 0.318, 0.227));               // #b5513a deep kiln clay
  }

  // Silky Tiny Glade limewash intonaco with capillary rising damp & chalky salt line
  vec3 tgLimewash(vec3 c, vec2 W, vec2 aa, float footH) {
    float cloud = fbm2(W * 0.38);
    c *= 0.95 + smoothstep(0.32, 0.78, cloud) * 0.085;
    // Rain-wash vertical subtle streaks
    float streak = n21(vec2(W.x * 2.4, W.y * 0.22));
    c *= 0.975 + streak * 0.04;
    // Capillary rising damp & wavy chalky salt tide-line near ground
    float damp = 1.0 - smoothstep(0.05, 0.72 + 0.14 * sin(W.x * 2.1), footH);
    c = mix(c, c * vec3(0.76, 0.72, 0.68), damp * 0.42);
    float salt = exp(-pow((footH - (0.58 + 0.09 * n21(vec2(W.x * 1.8, 3.0)))) / 0.08, 2.0));
    c = mix(c, lin(vec3(0.93, 0.90, 0.84)), salt * 0.18 * fadeFine(aa, 0.45));
    // Occasional limewash flake revealing warm brick/tufa beneath
    float chip = step(0.989, h21(floor(W * 2.6))) * fadeFine(aa, 0.35);
    return mix(c, lin(vec3(0.72, 0.43, 0.31)), chip * 0.45);
  }

  // Multi-quarry Tivoli travertine / Anio tufa ashlar courses with recessed pozzolana mortar & pale bevel arris
  vec3 tgAshlar(vec2 p, float course, float len, vec2 aa, vec3 tint) {
    float row = floor(p.y / course);
    vec2 q = vec2(p.x + mod(row, 2.0) * len * 0.5, p.y);
    vec2 id = floor(q / vec2(len, course));
    float h = h21(id);
    float h2 = h21(id + 13.7);
    // Subtle multi-stone quarry variation (travertine ivory, honey limestone, warm tufa, dove stone)
    vec3 quarry = h2 < 0.35 ? vec3(1.03, 1.01, 0.97)
                : h2 < 0.65 ? vec3(1.00, 0.96, 0.89)
                : h2 < 0.85 ? vec3(0.95, 0.91, 0.84)
                            : vec3(0.94, 0.95, 0.94);
    float vein = n21(vec2(p.x * 2.2 + h * 7.0, p.y * 6.5));
    vec3 stone = tint * quarry * (0.91 + 0.14 * h) * (0.96 + 0.07 * vein);
    float mortar = gridLine(q, vec2(len, course), 0.032, aa);
    float bevel = gridLine(q, vec2(len, course), 0.072, aa) - mortar;
    stone = mix(stone, stone * 1.09, clamp(bevel, 0.0, 1.0) * 0.55 * fadeFine(aa, course));
    return mix(stone, tint * vec3(0.56, 0.51, 0.47), mortar * fadeFine(aa, course));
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
        flat varying float vWdir;
        ${TG_CITY_SURFACE_GLSL}`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float tgAlphaTag = 0.88;
        float tgRoughMod = 0.0;
        {
          vec3 P = vCityWorld;
          vec3 N = normalize(cross(dFdx(P), dFdy(P)));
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

          if (kind == 1.0 && vertical) {
            // --- Tiny Glade Limewash & Roman Insula / Domus Facade ---
            c = tgLimewash(c, W, aaW, footH);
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

            // Dusk-only bloom-safe honey-amber window glow (<= 0.78 linear)
            float lit = step(0.42, h21(cellId * 2.3 + 7.0)) * smoothstep(0.18, 0.82, uNight);
            emit += vec3(0.78, 0.52, 0.22) * lit * win * detail;
          } else if (kind == 2.0) {
            // --- Tiny Glade 6-Swatch Kiln-Fired Terracotta / Slate / Lead Roof ---
            vec2 R = vec2(dot(P.xz, t2), P.y / max(0.22, length(N.xz)));
            vec2 aaR = fwidth(R) + 1e-4;
            if (style == 0.0 || style == 4.0) {
              float col = floor(R.x / 0.34);
              float row = floor(R.y / 0.44);
              float course = fract(R.y / 0.44);
              float tileHash = h21(vec2(col, row) + floor(vBase * 0.5));
              vec3 kiln = kilnTileSwatch(tileHash);
              // Blend base roof tint with discrete 6-swatch kiln mosaic so every roof reads tile-by-tile!
              c = mix(c, kiln, 0.68) * (0.94 + 0.10 * h21(vec2(col * 1.7, row * 2.3)));
              float imbrex = smoothstep(0.0, 0.32, abs(fract(R.x / 0.34) - 0.5));
              c *= 1.0 - imbrex * 0.11 * fadeFine(aaR, 0.34);
              float lap = 1.0 - smoothstep(0.0, 0.13 + aaR.y, course);
              c *= 1.0 - 0.26 * lap * fadeFine(aaR, 0.44);
              // Crustose ochre/sage roof lichen rosettes
              float lich = smoothstep(0.83, 0.93, n21(R * 1.35 + 11.0)) * fadeFine(aaR, 0.6);
              c = mix(c, lin(vec3(0.74, 0.69, 0.42)), lich * 0.28);
            } else if (style == 1.0) {
              vec2 id = floor(vec2(R.x / 0.50 + floor(R.y / 0.32) * 0.5, R.y / 0.32));
              c *= 0.88 + 0.18 * h21(id);
              c *= 1.0 - 0.28 * gridLine(vec2(R.x + floor(R.y / 0.32) * 0.25, R.y), vec2(0.50, 0.32), 0.02, aaR) * fadeFine(aaR, 0.32);
            } else if (style == 2.0) {
              float straw = n21(vec2(R.x * 7.5, R.y * 0.85));
              float tier = fract(R.y / 0.55);
              c *= (0.86 + 0.22 * straw) * (0.88 + 0.16 * smoothstep(0.0, 0.25, tier));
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
              float edge = 1.0 - smoothstep(0.0, 0.13, sqrt(d2) - sqrt(d1));
              float ch = h21(bestCell);
              // Warm leucititic silex basalt polygons + sandy/mossy crevices
              vec3 silex = mix(lin(vec3(0.55, 0.52, 0.49)), lin(vec3(0.65, 0.61, 0.55)), ch);
              vec3 joint = mix(lin(vec3(0.68, 0.62, 0.51)), lin(vec3(0.46, 0.55, 0.32)), smoothstep(0.55, 0.85, n21(G * 0.4)));
              c = mix(silex, joint, edge * fadeFine(aaG, sz));
              tgRoughMod = -0.06 * (1.0 - edge);
            } else if (style == 2.0) {
              float row = floor(G.y / 0.32);
              vec2 q = vec2(G.x + row * 0.16, G.y);
              float ch = h21(floor(q / 0.32));
              c *= 0.88 + 0.20 * ch;
              c = mix(c, lin(vec3(0.48, 0.46, 0.38)), 0.32 * gridLine(q, vec2(0.32), 0.03, aaG) * fadeFine(aaG, 0.32));
            } else if (style == 1.0 || style == 5.0) {
              vec2 s = style == 1.0 ? vec2(sz * 1.5, sz) : vec2(0.42, 0.20);
              float row = floor(G.y / s.y);
              vec2 q = vec2(G.x + row * s.x * 0.5, G.y);
              c *= 0.93 + 0.11 * h21(floor(q / s));
              c *= 1.0 - 0.18 * gridLine(q, s, 0.02, aaG) * fadeFine(aaG, s.y);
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
          } else if (kind == 4.0 && vertical) {
            // --- Multi-Rock Roman Masonry: Ashlar, Opus Testaceum Brick, Rustic & Opus Reticulatum ---
            if (style == 1.0) {
              // Roman opus testaceum / latericium triangular-faced brick with warm pozzolana mortar
              float course = max(A, 0.14), len = max(B, 0.42);
              float row = floor(W.y / course);
              vec2 q = vec2(W.x + mod(row, 2.0) * len * 0.5, W.y);
              float bh = h21(floor(q / vec2(len, course)));
              vec3 brickTone = bh < 0.35 ? vec3(1.08, 0.98, 0.90) : bh < 0.75 ? vec3(0.98, 0.94, 0.92) : vec3(0.88, 0.84, 0.82);
              c *= brickTone;
              c = mix(c, lin(vec3(0.83, 0.78, 0.69)), gridLine(q, vec2(len, course), 0.015, aaW) * fadeFine(aaW, course) * 0.72);
            } else if (style == 3.0) {
              // Roman opus reticulatum (45-degree diamond tufa cubilia)
              vec2 rotW = vec2(W.x + W.y, W.x - W.y) * 0.7071;
              float szR = max(A, 0.22);
              float dh = h21(floor(rotW / szR));
              c *= 0.90 + 0.18 * dh;
              c = mix(c, lin(vec3(0.82, 0.77, 0.68)), gridLine(rotW, vec2(szR), 0.016, aaW) * fadeFine(aaW, szR) * 0.68);
            } else if (style == 2.0) {
              // Bossed rustic Claudian / Servian ashlar
              c = tgAshlar(W, max(A, 0.68), max(B, 1.40), aaW, c) * (0.94 + 0.12 * n21(W * 3.2));
            } else {
              c = tgAshlar(W, max(A, 0.36), max(B, 0.75), aaW, c);
            }
            // Subtle rising moss tint at very base of damp walls/piers
            float baseMoss = (1.0 - smoothstep(0.0, 0.55, footH)) * smoothstep(0.45, 0.80, n21(W * 1.4));
            c = mix(c, lin(vec3(0.28, 0.42, 0.18)), baseMoss * 0.34);
          } else if (kind == 7.0) {
            // Aged oak timber grain
            c *= 0.89 + 0.16 * n21(vec2(W.x * 8.0, W.y * 1.4));
          } else if (kind == 8.0) {
            // Tiny Glade 3D Moss Velvet (style == 2), Hedera Ivy (style == 1), & Shrubs/Canopies
            float mNoise = fbm2(P.xz * 2.4 + P.y * 1.7);
            c *= 0.86 + 0.28 * mNoise;
            if (style == 2.0) {
              // Chartreuse bryophyte crown glow
              c = mix(lin(vec3(0.18, 0.31, 0.11)), lin(vec3(0.46, 0.66, 0.22)), clamp(N.y * 0.7 + 0.3 * mNoise, 0.0, 1.0));
              tgRoughMod = 0.06;
            } else {
              tgAlphaTag = 0.25; // Skip Contact AO contour halo on thin foliage!
            }
          } else if (kind == 9.0) {
            // Sun-bleached plant-dyed linen awnings
            float stripe = step(0.5, fract(W.x / 0.42));
            c = mix(c, lin(vec3(0.91, 0.86, 0.75)), stripe * 0.38 * fadeFine(aaW, 0.42));
            tgAlphaTag = 0.25;
          }

          // Signature Tiny Glade lavender-plum (#3b263e) ground-contact shadow gradient
          float foot = clamp(footH / 1.95, 0.0, 1.0);
          if (kind != 3.0 || vertical) {
            c = mix(mix(c * 0.68, lin(vec3(0.231, 0.149, 0.243)) * 0.65, 0.24), c, smoothstep(0.0, 1.0, foot));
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
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = tgAlphaTag;`
      );
  };
  mat.customProgramCacheKey = () => `tg-city-surface-v3-${voxel}`;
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
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 cBase; attribute vec3 c1; attribute vec2 l1; attribute vec3 c2; attribute vec2 l2;
        attribute float sBase; attribute float s1; attribute float s2;
        uniform float uYear;
        varying vec3 vGround;
        varying vec3 vGroundWorld;
        varying float vGroundSurface;`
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
        varying float vGroundSurface;
        uniform float uTime;
        uniform float uNight;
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
          float surface = floor(vGroundSurface + 0.5);
          vec3 col = glin(vGround);
          float macro = gfbm(g / 92.0);
          float meso = gfbm(g / 17.0 + 8.3);
          col *= 0.94 + macro * 0.11 + (meso - 0.5) * 0.045;

          if (surface < 2.5) {
            // Meadow, forest floor and tended gardens share soil, but not its coverage or vegetation.
            float patchNoise = gfbm(g / 9.0 + vec2(4.1, 9.7));
            float fine = gnoise(g * 1.7) * closeDetail;
            if (surface < 0.5) {
              col *= 0.96 + fine * 0.07;
              col = mix(col, col * vec3(1.09, 1.045, 0.84), smoothstep(0.46, 0.82, patchNoise) * 0.40);
              col = mix(col, col * vec3(0.75, 0.91, 0.66), (1.0 - smoothstep(0.18, 0.49, patchNoise)) * 0.48);
              float exposed = smoothstep(0.76, 0.93, gfbm(g / 5.5 + 31.0));
              col = mix(col, col * vec3(0.83, 0.73, 0.57), exposed * 0.34);
              float flower = step(0.996, gh(floor(g * 1.35))) * closeDetail;
              col = mix(col, glin(vec3(0.86, 0.57, 0.37)), flower * 0.30);
            } else if (surface < 1.5) {
              float humus = smoothstep(0.28, 0.76, patchNoise);
              col = mix(col * vec3(0.77, 0.88, 0.64), col * vec3(0.70, 0.61, 0.45), humus * 0.62);
              float litter = gpebbles(g * 1.25 + 13.0, 0.24);
              col = mix(col, col * vec3(1.13, 0.91, 0.65), litter * 0.28);
              col *= 0.96 + fine * 0.055;
            } else {
              float soil = smoothstep(0.48, 0.78, patchNoise);
              float moss = 1.0 - smoothstep(0.18, 0.48, patchNoise);
              col = mix(col, col * vec3(0.79, 0.68, 0.52), soil * 0.58);
              col = mix(col, col * vec3(0.70, 0.91, 0.60), moss * 0.52);
              col *= 0.96 + fine * 0.065;
            }
          } else if (surface < 3.5) {
            // Cultivated soil, irregular furrows and sparse stubble; never a high-frequency checkerboard.
            vec2 furrowP = mat2(0.949, -0.315, 0.315, 0.949) * g;
            float warp = (gnoise(g / 13.0) - 0.5) * 1.4;
            float furrow = 0.5 + 0.5 * sin((furrowP.y + warp) * 4.1);
            float furrowMask = smoothstep(0.28, 0.82, furrow) * gdetail(aa, 1.55);
            col *= 0.94 + meso * 0.10;
            col *= 1.0 - furrowMask * 0.075;
            float clods = gfbm(g * 1.15 + 7.0) * midDetail;
            col = mix(col, col * vec3(0.83, 0.73, 0.57), smoothstep(0.60, 0.83, clods) * 0.24);
            float stubble = gpebbles(g * 1.8 + 37.0, 0.13);
            col = mix(col, col * vec3(1.12, 1.06, 0.77), stubble * 0.30);
          } else if (surface < 4.5) {
            // Packed earth: compacted broad patches, small clods and occasional muted pebbles.
            vec2 e = g + vec2(gnoise(g * 0.23), gnoise(g * 0.23 + 9.0)) * 0.32;
            float clod = gfbm(e * 1.45) * midDetail;
            col *= 0.91 + clod * 0.17;
            float compacted = smoothstep(0.42, 0.78, gfbm(g / 6.0));
            col = mix(col, col * vec3(0.91, 0.87, 0.78), compacted * 0.27);
            vec2 pp = g * 3.6 + 19.0;
            float pebble = gpebbles(pp, 0.18);
            vec3 pebbleColor = col * mix(0.79, 1.15, gh(floor(pp) + 5.0));
            col = mix(col, pebbleColor * vec3(0.96, 0.95, 0.89), pebble * 0.58);
            float untended = smoothstep(0.56, 0.82, gfbm(g / 4.8 + vec2(17.0, 3.0)));
            float dryEdge = smoothstep(0.38, 0.76, gnoise(g / 1.7 + 29.0));
            vec3 verge = mix(col * vec3(0.69, 0.82, 0.43), col * vec3(0.91, 0.88, 0.55), dryEdge);
            col = mix(col, verge, untended * 0.58);
            float shoots = step(0.982, gh(floor(g * 3.1) + 47.0)) * closeDetail * untended;
            col = mix(col, col * vec3(0.65, 0.83, 0.39), shoots * 0.42);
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
            vec3 jointColor = mix(col * vec3(0.79, 0.75, 0.65), col * vec3(0.62, 0.76, 0.47), moss * 0.48);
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
  mat.customProgramCacheKey = () => "tg-city-ground-v3";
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
          vec3 col = mix(deepJade, shallowAqua, smoothstep(0.24, 0.80, rip));
          float glint = smoothstep(0.82, 0.94, rip) * (1.0 - smoothstep(1.2, 4.5, max(fwidth(vWaterWorld.x), fwidth(vWaterWorld.z))));
          col = mix(col, pow(vec3(0.78, 0.90, 0.89), vec3(2.2)), glint * 0.12 * (1.0 - uNight * 0.7));
          diffuseColor.rgb = col;
        }`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = 0.94;`
      );
  };
  mat.customProgramCacheKey = () => "tg-city-water-v2";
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
        // Warm sunlit crown lift + cool olive-plum under-crown depth
        diffuseColor.rgb *= mix(vec3(0.80, 0.82, 0.88), vec3(1.12, 1.10, 0.96), vCanopyH);`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = 0.25;`
      );
  };
  mat.customProgramCacheKey = () => "tg-city-tree-v2";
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
    "/worlds/cities/supply/library-3c700fc8d983.png",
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

/**
 * Matte Gouache Street, Market & River Prop Material (`roughness = 0.88`, warm plum foot AO, Dusk lantern glow)
 */
export function createTinyGladePropMaterial(
  uniforms: CityUniforms,
  floatOnWater: boolean
): MeshStandardMaterial {
  ensureCityPropAtlas();
  const mat = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.88,
    metalness: 0.02,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms["uYear"] = uniforms.uYear;
    shader.uniforms["uTime"] = uniforms.uTime;
    shader.uniforms["uNight"] = uniforms.uNight;
    shader.uniforms["uPropAtlas"] = uPropAtlas;
    shader.uniforms["uPropAtlasReady"] = uPropAtlasReady;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 aLife;
        attribute float aGlow;
        attribute vec2 aPropUv;
        uniform float uYear;
        uniform float uTime;
        varying float vGlow;
        varying vec2 vPropUv;
        varying float vLocalY;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          vLocalY = position.y;
          ${
            floatOnWater
              ? `vec3 ip = vec3(instanceMatrix[3]);
          transformed.y += sin(ip.x * 0.07 + uTime * 0.65) * 0.12 + cos(ip.z * 0.06 + uTime * 0.50) * 0.12
            + transformed.z * sin(uTime * 1.05 + ip.x * 0.37) * 0.026;`
              : ""
          }
          if (uYear < aLife.x || uYear >= aLife.y) transformed = vec3(0.0, -100000.0, 0.0);
          vGlow = aGlow;
          vPropUv = aPropUv;
        }`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uNight;
        uniform sampler2D uPropAtlas;
        uniform float uPropAtlasReady;
        varying float vGlow;
        varying vec2 vPropUv;
        varying float vLocalY;`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if (vPropUv.x > -50.0 && uPropAtlasReady > 0.5) {
          diffuseColor.rgb = texture2D(uPropAtlas, vPropUv).rgb;
        }
        // Soften saturated primary swatches toward warm sun-baked Tiny Glade gouache
        float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.84) * vec3(1.03, 1.00, 0.95);
        float footAO = smoothstep(0.0, 0.55, max(0.0, vLocalY));
        diffuseColor.rgb *= mix(0.76, 1.0, footAO);`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.95, 0.62, 0.24) * vGlow * uNight * 1.25;`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = 0.88;`
      );
  };
  mat.customProgramCacheKey = () => `tg-city-prop-v2-${floatOnWater}`;
  return mat;
}

export function createTinyGladeFarMaterial(): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: false,
    roughness: 0.95,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(2.2)) * vec3(0.96, 0.98, 1.02);`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.a = 0.25;`
      );
  };
  mat.customProgramCacheKey = () => "tg-city-far-v2";
  return mat;
}

export function setInstancedLifeAttr(
  geometry: { setAttribute: (n: string, a: InstancedBufferAttribute) => unknown },
  lives: Float32Array
): void {
  geometry.setAttribute("aLife", new InstancedBufferAttribute(lives, 2));
}

export type { Material, SkinnedMesh };
