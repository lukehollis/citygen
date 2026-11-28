// The city's materials. Every one reads the year: geometry outside its lifetime is dropped in the vertex
// shader, and buildings under construction rise from their ground. The city material paints the fine
// detail of each surface the way the low-poly Ancient Empire assets are textured — pale stucco with soft
// blotches over a course of squared stone, small windows with stone frames and wooden shutters, rows of
// roof tiles, basalt and cobble paving, ashlar and brick — and lights windows at night.
import {
  Color, DataTexture, DoubleSide, FloatType, InstancedBufferAttribute, MeshDepthMaterial, MeshLambertMaterial, MeshPhongMaterial, NearestFilter,
  RepeatWrapping, RGBAFormat, RGBADepthPacking, SRGBColorSpace, TextureLoader, type Material, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three'

/** uniforms every city material shares */
export const cityUniforms = {
  uYear: { value: 0 },
  /** 0 by day, 1 at night: lit windows */
  uNight: { value: 0 },
  uTime: { value: 0 },
  /** the shown city's life table as a texture (4096 entries a row, RGBA: begun, from, to, ground) */
  uLifeTex: { value: null as Texture | null },
}

const LIFE_VERTEX_DECL = /* glsl */`
  attribute float lifeId;
  uniform highp sampler2D uLifeTex;
  uniform float uYear;
  varying float vGroundY;
`
/** drop what doesn't stand this year; raise what is being built */
const LIFE_VERTEX = /* glsl */`
  vec3 transformed = vec3(position);
  int lifeIx = int(lifeId + 0.5);
  vec4 life = texelFetch(uLifeTex, ivec2(lifeIx % 4096, lifeIx / 4096), 0);
  {
    float rise = life.y > life.x ? clamp((uYear - life.x) / max(0.001, life.y - life.x), 0.0, 1.0) : 1.0;
    transformed.y = life.w + (transformed.y - life.w) * rise;
    if (uYear < life.x || uYear >= life.z) transformed = vec3(0.0, -100000.0, 0.0);
  }
  vGroundY = life.w;
`

function addLife(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms['uYear'] = cityUniforms.uYear
  shader.uniforms['uLifeTex'] = cityUniforms.uLifeTex
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${LIFE_VERTEX_DECL}`)
    .replace('#include <begin_vertex>', LIFE_VERTEX)
}

/** the depth material for shadows, which must agree about what stands */
export function lifeDepthMaterial(): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  m.onBeforeCompile = shader => {
    addLife(shader)
    shader.vertexShader = shader.vertexShader.replace('varying float vGroundY;', '')
      .replace('vGroundY = life.w;', '')
  }
  m.customProgramCacheKey = () => 'city-life-depth'
  return m
}

// --- surfaces -----------------------------------------------------------------------------------------

const SURFACE_GLSL = /* glsl */`
  varying vec3 vCityWorld;
  varying float vGroundY;
  flat varying vec4 vSurf;
  flat varying float vBase;
  uniform float uNight;
  uniform float uYear;
  uniform float uTime;

  vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
  // a hash that keeps its precision at city-wide coordinates (Dave Hoskins' hash without sine): the inputs
  // are scaled down before anything is multiplied up, so no band of the city runs out of float bits
  float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float n21(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
  }
  // 1 inside a box of half size hs around c, softened by the pixel's footprint
  float boxIn(vec2 p, vec2 c, vec2 hs, vec2 aa) {
    vec2 d = abs(p - c) - hs;
    vec2 s = 1.0 - smoothstep(-aa, aa, d);
    return s.x * s.y;
  }
  // lines of a grid of cells of size sz, width w (fraction), fading out when too fine to see
  float gridLine(vec2 p, vec2 sz, float w, vec2 aa) {
    vec2 q = abs(fract(p / sz) - 0.5) * sz;
    vec2 l = 1.0 - smoothstep(sz * 0.5 - w - aa, sz * 0.5 - w + aa, q);
    return 1.0 - l.x * l.y;
  }
  float fadeFine(vec2 aa, float size) { return 1.0 - smoothstep(size * 0.25, size * 0.6, max(aa.x, aa.y)); }

  vec3 stucco(vec3 c, vec2 p, vec2 aa) {
    // soft blotches and the odd chip, like the Ancient Empire stucco; the chips fade out before they would
    // shimmer into noise in the distance
    float b = n21(p * 0.35) * 0.6 + n21(p * 1.1) * 0.4;
    c *= 0.965 + smoothstep(0.45, 0.75, b) * 0.05;
    float chip = step(0.988, h21(floor(p * 3.0))) * fadeFine(aa, 0.33);
    return mix(c, c * 0.93, chip * 0.6);
  }
  vec3 ashlar(vec2 p, float course, float len, vec2 aa) {
    float row = floor(p.y / course);
    vec2 q = vec2(p.x + row * len * 0.5, p.y);
    vec2 id = floor(q / vec2(len, course));
    vec3 stone = lin(vec3(0.72, 0.70, 0.66)) * (0.9 + 0.12 * h21(id));
    float mortar = gridLine(q, vec2(len, course), 0.035, aa);
    return mix(stone, lin(vec3(0.42, 0.40, 0.37)), mortar * fadeFine(aa, course));
  }
`

/**
 * The material of buildings, landmarks, walls and streets. voxel > 0 draws faint lines between voxels.
 */
export function cityMaterial(voxel = 0): MeshLambertMaterial {
  const mat = new MeshLambertMaterial({ vertexColors: true, flatShading: true })
  mat.onBeforeCompile = shader => {
    addLife(shader)
    shader.uniforms['uNight'] = cityUniforms.uNight
    shader.uniforms['uTime'] = cityUniforms.uTime
    shader.uniforms['uVoxel'] = { value: voxel }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 surf;
        attribute float base;
        attribute float wdir;
        varying vec3 vCityWorld;
        flat varying vec4 vSurf;
        flat varying float vBase;
        flat varying float vWdir;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vCityWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vSurf = surf;
        vBase = base;
        vWdir = wdir;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uVoxel;
        flat varying float vWdir;
        ${SURFACE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 P = vCityWorld;
          vec3 N = normalize(cross(dFdx(P), dFdy(P)));
          float kind = floor(vSurf.x / 10.0 + 0.01);
          float style = vSurf.x - kind * 10.0;
          float A = vSurf.y / 25.0, B = vSurf.z / 25.0;
          float flags = vSurf.w;
          bool stoneBase = mod(flags, 2.0) > 0.5;
          bool front = mod(floor(flags / 2.0), 2.0) > 0.5;
          // the vertex colors are sRGB (from the palettes); light in linear
          vec3 c = pow(diffuseColor.rgb, vec3(2.2));
          vec3 emit = vec3(0.0);
          bool vertical = abs(N.y) < 0.35;
          // wall coordinates: along the wall (its direction from the geometry, exact on every pixel), and up
          // from its foot
          vec2 t2 = vec2(cos(vWdir), sin(vWdir));
          vec2 W = vec2(dot(P.xz, t2), P.y - vBase);
          vec2 aaW = fwidth(W) + 1e-4;

          if (kind == 1.0 && vertical) {
            // --- a facade -----------------------------------------------------------------
            c = stucco(c, W, aaW);
            float floorH = max(A, 2.6), bay = max(B, 2.4);
            float fl = floor(W.y / floorH);
            vec2 cellP = vec2(mod(W.x, bay), mod(W.y, floorH));
            vec2 cellId = vec2(floor(W.x / bay), fl);
            float rnd = h21(cellId + floor(vBase));
            float detail = fadeFine(aaW, 0.6);
            if (stoneBase && W.y < 1.1) c = ashlar(W, 0.55, 1.15, aaW);
            // windows: their size and spacing by style
            vec2 ws = vec2(0.45, 0.6); float sill = 1.0; float keep = 1.0; float shutters = 0.0;
            if (style == 0.0) { ws = vec2(0.42, 0.55); sill = 0.95; keep = 0.92; shutters = 0.78; }       // insula
            else if (style == 1.0) { ws = vec2(0.34, 0.40); sill = 1.55; keep = 0.52; shutters = 0.45; }  // domus
            else if (style == 2.0) { ws = vec2(0.32, 0.38); sill = 1.6; keep = 0.45; }                    // greek: few, high
            else if (style == 3.0) { ws = vec2(0.38, 0.5); sill = 1.0; keep = 0.85; }                  // timber
            else if (style == 4.0) { ws = vec2(0.45, 0.78); sill = 0.85; keep = 1.0; shutters = 0.7; } // townhouse
            else if (style == 5.0) { ws = vec2(bay * 0.42, floorH * 0.32); sill = floorH * 0.18; keep = 1.0; }  // office
            else if (style == 6.0) { ws = vec2(0.14, 0.45); sill = 1.2; keep = 0.6; }                  // tower slits
            else if (style == 7.0) { ws = vec2(0.3, 0.35); sill = 1.7; keep = 0.4; }                   // mudbrick
            else if (style == 8.0) { ws = vec2(bay * 0.38, floorH * 0.3); sill = 0.9; keep = 1.0; }    // lattice
            else if (style == 9.0) { keep = 0.0; }                                                    // temple
            if (style == 0.0 && fl >= 1.0) {
              // Roman insula: travertine stringcourse belt at each upper floor
              float belt = 1.0 - smoothstep(0.08, 0.08 + aaW.y, abs(cellP.y - 0.08));
              c = mix(c, lin(vec3(0.84, 0.77, 0.66)), belt * 0.72 * detail);
            }
            if (style == 3.0 && fl >= 1.0) {
              // half-timbering: posts, rails and braces
              float post = 1.0 - smoothstep(0.08, 0.08 + aaW.x, abs(mod(W.x, 1.6) - 0.8) - 0.0);
              float rail = 1.0 - smoothstep(0.07, 0.07 + aaW.y, abs(cellP.y - floorH * 0.05));
              float brace = 1.0 - smoothstep(0.06, 0.06 + aaW.x, abs(mod(W.x, 1.6) - cellP.y * 0.55));
              c = mix(c, lin(vec3(0.32, 0.22, 0.15)), max(post, max(rail, brace * step(0.5, h21(cellId)))) * detail);
            }
            bool groundFloor = fl < 0.5;
            vec2 wc = vec2(bay * 0.5, sill + ws.y);
            float win = 0.0, frame = 0.0, shut = 0.0, door = 0.0, hasWin = 0.0;
            if (rnd < keep && !(groundFloor && style == 5.0)) {
              hasWin = 1.0;
              win = boxIn(cellP, wc, ws, aaW);
              frame = boxIn(cellP, wc, ws + 0.11, aaW) - win;
              if (shutters > 0.0 && h21(cellId * 1.7) < shutters) {
                shut = boxIn(cellP, wc - vec2(ws.x + 0.27, 0.0), vec2(0.24, ws.y), aaW) + boxIn(cellP, wc + vec2(ws.x + 0.27, 0.0), vec2(0.24, ws.y), aaW);
              }
            }
            if (groundFloor && front && h21(cellId * 3.1) < 0.45) {
              // a door, framed in stone, in some bays of the street front
              win = 0.0; shut = 0.0; hasWin = 0.0;
              door = boxIn(cellP, vec2(bay * 0.5, 1.1), vec2(0.6, 1.1), aaW);
              frame = boxIn(cellP, vec2(bay * 0.5, 1.1), vec2(0.74, 1.24), aaW) - door;
            }
            if (style == 5.0 && !groundFloor) {
              // glass and mullions
              c = mix(c, lin(vec3(0.42, 0.52, 0.6)), win * detail);
              frame = 0.0;
            }
            // a stone sill a little wider than the frame under each window (not under paper screens)
            float sillBand = style == 8.0 || style == 5.0 ? 0.0 : boxIn(cellP, wc - vec2(0.0, ws.y + 0.13), vec2(ws.x + 0.2, 0.055), aaW) * hasWin;
            // Roman brick relieving lintel over insula and domus windows
            float lintelBand = (style == 0.0 || style == 1.0) ? boxIn(cellP, wc + vec2(0.0, ws.y + 0.15), vec2(ws.x + 0.18, 0.065), aaW) * hasWin : 0.0;
            // the opening: a shaded reveal, darkest under the lintel, never a flat black
            float inY = clamp((cellP.y - (wc.y - ws.y)) / max(0.01, 2.0 * ws.y), 0.0, 1.0);
            vec3 hole = lin(vec3(0.27, 0.22, 0.18)) * mix(1.05, 0.62, inY);
            c = mix(c, lin(vec3(0.85, 0.82, 0.76)), max(frame, sillBand) * detail);
            c = mix(c, lin(vec3(0.72, 0.36, 0.23)), lintelBand * detail);
            c = mix(c, lin(vec3(0.42, 0.29, 0.2)) * (0.9 + 0.2 * rnd), shut * detail);
            float paper = 0.0;
            if (style == 8.0) {
              // East Asian windows and doors: paper over a wooden lattice, glowing warm at night
              vec2 q = (cellP - (wc - ws)) / 0.2;
              float bars = 1.0 - (1.0 - smoothstep(0.0, 0.18, abs(fract(q.x) - 0.5) * 2.0 - 0.8)) * (1.0 - smoothstep(0.0, 0.18, abs(fract(q.y) - 0.5) * 2.0 - 0.8));
              paper = win;
              c = mix(c, mix(lin(vec3(0.36, 0.22, 0.15)), lin(vec3(0.88, 0.84, 0.74)), bars), win * detail);
              win = 0.0;
            }
            c = mix(c, hole, max(win * (style == 5.0 ? 0.0 : 1.0), door) * detail);
            // lit windows at night
            float lit = step(0.45, h21(cellId * 2.3 + 7.0)) * uNight;
            emit += vec3(1.0, 0.74, 0.38) * 1.35 * lit * (win + paper * 0.6) * detail;
          } else if (kind == 2.0) {
            // --- a roof -------------------------------------------------------------------
            vec2 R = vec2(dot(P.xz, t2), P.y / max(0.2, length(N.xz)));
            vec2 aaR = fwidth(R) + 1e-4;
            if (style == 0.0 || style == 4.0) {
              // terracotta: columns of curved tiles and the courses where rows overlap
              float col = floor(R.x / 0.32);
              float course = fract(R.y / 0.42);
              c *= 0.93 + 0.1 * h21(vec2(col, floor(R.y / 0.42)));
              float ridge = smoothstep(0.0, 0.35, abs(fract(R.x / 0.32) - 0.5)) * 0.08;
              c *= 1.0 - ridge * fadeFine(aaR, 0.32);
              float lap = 1.0 - smoothstep(0.0, 0.12 + aaR.y, course);
              c *= 1.0 - 0.25 * lap * fadeFine(aaR, 0.42);
            } else if (style == 1.0) {
              vec2 id = floor(vec2(R.x / 0.5 + floor(R.y / 0.3) * 0.5, R.y / 0.3));
              c *= 0.88 + 0.16 * h21(id);
              c *= 1.0 - 0.3 * gridLine(vec2(R.x + floor(R.y / 0.3) * 0.25, R.y), vec2(0.5, 0.3), 0.02, aaR) * fadeFine(aaR, 0.3);
            } else if (style == 2.0) {
              // thatch: streaks down the slope
              c *= 0.86 + 0.2 * n21(vec2(R.x * 6.0, R.y * 0.6));
            } else {
              c *= 0.95 + 0.06 * n21(R * 2.0);
            }
          } else if (kind == 3.0) {
            // --- paving ---------------------------------------------------------------------
            vec2 G = P.xz;
            vec2 aaG = fwidth(G) + 1e-4;
            float sz = max(A, 0.3);
            if (style == 0.0) {
              // Roman basalt: big irregular polygons of dark stone
              vec2 g = G / sz; vec2 i = floor(g); vec2 f = fract(g);
              float d1 = 9.0, d2 = 9.0;
              for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
                vec2 o = vec2(float(x), float(y));
                vec2 r = o + vec2(h21(i + o), h21(i + o + 3.1)) - f;
                float d = dot(r, r);
                if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
              }
              float edge = 1.0 - smoothstep(0.0, 0.12, sqrt(d2) - sqrt(d1));
              c = lin(vec3(0.42, 0.41, 0.4)) * (0.85 + 0.25 * h21(i));
              c = mix(c, lin(vec3(0.62, 0.6, 0.55)), edge * fadeFine(aaG, sz));
            } else if (style == 2.0) {
              // cobbles in offset rows
              float row = floor(G.y / 0.3);
              vec2 q = vec2(G.x + row * 0.15, G.y);
              c *= 0.88 + 0.18 * h21(floor(q / 0.3));
              c *= 1.0 - 0.3 * gridLine(q, vec2(0.3), 0.03, aaG) * fadeFine(aaG, 0.3);
            } else if (style == 1.0 || style == 5.0) {
              // slabs or bricks
              vec2 s = style == 1.0 ? vec2(sz * 1.6, sz) : vec2(0.4, 0.2);
              float row = floor(G.y / s.y);
              vec2 q = vec2(G.x + row * s.x * 0.5, G.y);
              c *= 0.93 + 0.1 * h21(floor(q / s));
              c *= 1.0 - 0.18 * gridLine(q, s, 0.02, aaG) * fadeFine(aaG, s.y);
            } else if (style == 3.0) {
              c *= 0.92 + 0.1 * n21(G * 3.0);
            } else if (style == 6.0) {
              // a patterned square: panels framed by bands of darker stone, set alternately with a chequer and a
              // diagonal chequer of pale and warm stone (the fora, the Italian piazzas, Nova Roma's squares)
              float panel = sz * 6.0;
              vec2 pp = G / panel; vec2 pf = fract(pp);
              float band = 1.0 - smoothstep(0.035, 0.055, min(min(pf.x, 1.0 - pf.x), min(pf.y, 1.0 - pf.y)));
              vec2 ck = floor(G / sz);
              float chk = mod(ck.x + ck.y, 2.0);
              vec2 dg = vec2(G.x + G.y, G.x - G.y) * 0.7071 / sz;
              float dchk = mod(floor(dg.x) + floor(dg.y), 2.0);
              float pick = mod(floor(pp.x) + floor(pp.y), 2.0) > 0.5 ? dchk : chk;
              vec3 pale = c * 1.05, warm = c * vec3(0.9, 0.76, 0.6);
              c = mix(pale, warm, pick * fadeFine(aaG, sz));
              c = mix(c, c * vec3(0.7, 0.66, 0.62), band * fadeFine(aaG, panel * 0.05));
              c *= 1.0 - 0.14 * gridLine(G, vec2(sz), 0.02, aaG) * fadeFine(aaG, sz);
            } else {
              c *= 0.93 + 0.12 * n21(G * 0.8);
            }
          } else if (kind == 4.0 && vertical) {
            // --- masonry --------------------------------------------------------------------
            if (style == 1.0) {
              // brick courses (Roman opus latericium, later brickwork)
              float course = max(A, 0.15), len = max(B, 0.4);
              float row = floor(W.y / course);
              vec2 q = vec2(W.x + row * len * 0.5, W.y);
              c *= 0.9 + 0.14 * h21(floor(q / vec2(len, course)));
              c = mix(c, lin(vec3(0.8, 0.76, 0.68)), gridLine(q, vec2(len, course), 0.012, aaW) * fadeFine(aaW, course));
            } else {
              vec3 a = ashlar(W, max(A, 0.3), max(B, 0.6), aaW);
              c *= a / lin(vec3(0.72, 0.70, 0.66));
            }
          } else if (kind == 7.0) {
            c *= 0.9 + 0.12 * h21(vec2(floor(W.x / 0.22), 0.0));
          } else if (kind == 8.0) {
            c *= 0.85 + 0.25 * n21(P.xz * 1.7 + P.y);
          }
          // the foot of every wall sits in a little shade
          float foot = clamp((P.y - vGroundY) / 1.8, 0.0, 1.0);
          c *= mix(0.78, 1.0, foot);
          if (uVoxel > 0.0) {
            vec3 cell = fract(P / uVoxel);
            vec3 e3 = min(cell, 1.0 - cell);
            float e = 1.0;
            if (abs(N.x) < 0.5) e = min(e, e3.x);
            if (abs(N.y) < 0.5) e = min(e, e3.y);
            if (abs(N.z) < 0.5) e = min(e, e3.z);
            c *= mix(0.8, 1.0, smoothstep(0.0, 0.07, e));
          }
          // drifting cumulus cloud shadows and warm sunlit clearings across roofs, walls and streets
          vec2 cw = P.xz * 0.0032 + vec2(uTime * 0.015, uTime * 0.009);
          float cloud = n21(cw) * 0.65 + n21(cw * 2.3 + 4.7) * 0.35;
          vec3 cSun = mix(vec3(0.82, 0.85, 0.91), vec3(1.06, 1.04, 0.99), smoothstep(0.30, 0.70, cloud));
          c *= mix(cSun, vec3(1.0), uNight * 0.85);
          diffuseColor.rgb = c;
          totalEmissiveRadiance += emit;
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>')
  }
  mat.customProgramCacheKey = () => `city-surface-${voxel}`
  return mat
}

/**
 * The ground: each vertex has the era's countryside color and two coverings with their years (built-up
 * ground, gardens, streets); the triangle takes the color that applies this year, flat, so it reads as
 * low-poly facets
 */
export function groundMaterial(): MeshLambertMaterial {
  const mat = new MeshLambertMaterial({ flatShading: true })
  mat.onBeforeCompile = shader => {
    shader.uniforms['uYear'] = cityUniforms.uYear
    shader.uniforms['uTime'] = cityUniforms.uTime
    shader.uniforms['uNight'] = cityUniforms.uNight
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 cBase; attribute vec3 c1; attribute vec2 l1; attribute vec3 c2; attribute vec2 l2;
        uniform float uYear;
        varying vec3 vGround;
        varying vec3 vGroundWorld;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 col = cBase;
          bool a1 = uYear >= l1.x && uYear < l1.y, a2 = uYear >= l2.x && uYear < l2.y;
          if (a1 && a2) col = l2.x > l1.x ? c2 : c1;
          else if (a1) col = c1;
          else if (a2) col = c2;
          vGround = col;
        }`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGround;
        varying vec3 vGroundWorld;
        uniform float uTime;
        uniform float uNight;
        float gh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float gnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), u.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), u.x), u.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 g = vGroundWorld.xz;
          float px = max(fwidth(g).x, fwidth(g).y);
          float fine = 1.0 - smoothstep(0.4, 1.5, px);
          float near = 1.0 - smoothstep(1.5, 6.0, px);
          float speck = gh(floor(g * 1.3));
          vec3 base = pow(vGround, vec3(2.2));
          // how much of a grass colour it is (paving, earth and sand keep their own)
          float grass = clamp((base.g - max(base.r, base.b) * 0.92) * 9.0, 0.0, 1.0);
          // the low-poly ground of the comparanda: facets of some 4 m, each a shade of its own
          vec2 sk = vec2(g.x + g.y * 0.57735, g.y * 1.1547) / 4.2;
          vec2 ci = floor(sk), cf = fract(sk);
          float facet = gh(ci * 1.37 + (cf.x > cf.y ? 17.3 : 0.0));
          // broad patches: sunlit dry grass and lusher hollows, and a finer mottle
          float patchy = gnoise(g / 34.0) * 0.65 + gnoise(g / 9.0) * 0.35;
          vec3 col = base * (0.955 + 0.09 * facet * near) * (0.97 + 0.06 * speck * fine);
          col = mix(col, col * vec3(1.08, 1.04, 0.84), grass * smoothstep(0.45, 0.85, patchy) * 0.4);
          col = mix(col, col * vec3(0.86, 0.95, 0.86), grass * (1.0 - smoothstep(0.15, 0.45, patchy)) * 0.5);
          // the comparanda's grass is a deep, rich green under a strong sun, never an acid yellow-green
          col = mix(col, col * vec3(0.7, 0.86, 0.6), grass * 0.62);
          // drifting cumulus cloud shadows and warm sunlit clearings matching cityMaterial
          vec2 cw = g * 0.0032 + vec2(uTime * 0.015, uTime * 0.009);
          float cloud = gnoise(cw) * 0.65 + gnoise(cw * 2.3 + 4.7) * 0.35;
          vec3 cSun = mix(vec3(0.81, 0.84, 0.90), vec3(1.06, 1.04, 0.98), smoothstep(0.30, 0.70, cloud));
          col *= mix(cSun, vec3(1.0), uNight * 0.85);
          diffuseColor.rgb = col;
        }`)
  }
  mat.customProgramCacheKey = () => 'city-ground'
  return mat
}

/** water: a faceted surface with sun glints, a little see-through at the banks */
export function waterMaterial(color: string): MeshPhongMaterial {
  // the glint kept modest: looking into a low sun, a strong one washes the whole river white, and as the faceted water's
  // triangles are large (a river is a few long pieces) one catching the sun lit up as a white wedge (Babylon, the Thames)
  // (opaque: a river or a harbour drawn in overlapping pieces showed their overlaps as patches of a different blue)
  // so the water is shaded smoothly, its normal leaning with the swell's slope (exaggerated a little, for a shimmer)
  const mat = new MeshPhongMaterial({ color: new Color(color), flatShading: false, shininess: 90, specular: new Color('#3e5560'), transparent: false, opacity: 1, side: DoubleSide })
  mat.onBeforeCompile = shader => {
    addLife(shader)
    shader.uniforms['uTime'] = cityUniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <beginnormal_vertex>', `vec4 wpn = modelMatrix * vec4(position, 1.0);
        vec3 objectNormal = normalize(vec3(-0.06 * cos(wpn.x * 0.06 + uTime * 0.7), 1.0, 0.05 * sin(wpn.z * 0.05 + uTime * 0.5)));`)
      .replace('vGroundY = life.w;', `vGroundY = life.w;
        // slow faceted swell
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        transformed.y += sin(wp.x * 0.06 + uTime * 0.7) * 0.18 + cos(wp.z * 0.05 + uTime * 0.5) * 0.18;`)
  }
  mat.customProgramCacheKey = () => 'city-water'
  return mat
}

/** trees, instanced: each instance has the years it stands (aLife: from, to) */
export function treeMaterial(): MeshLambertMaterial {
  const mat = new MeshLambertMaterial({ vertexColors: true, flatShading: true })
  mat.onBeforeCompile = shader => addInstanceLife(shader)
  mat.customProgramCacheKey = () => 'city-tree'
  return mat
}

export function treeDepthMaterial(): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  m.onBeforeCompile = shader => addInstanceLife(shader)
  m.customProgramCacheKey = () => 'city-tree-depth'
  return m
}

function addInstanceLife(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms['uYear'] = cityUniforms.uYear
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec2 aLife;
      uniform float uYear;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        // a young tree grows over its first years; one cut down is gone
        float age = uYear - aLife.x;
        float k = aLife.x < -50000.0 ? 1.0 : clamp(age / 12.0, 0.25, 1.0);
        transformed *= k;
        if (uYear < aLife.x || uYear >= aLife.y) transformed = vec3(0.0, -100000.0, 0.0);
      }`)
}

const propFallbackTex = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
propFallbackTex.needsUpdate = true
const uPropAtlas: { value: Texture } = { value: propFallbackTex }
const uPropAtlasReady = { value: 0 }
let propAtlasRequested = false

function ensurePropAtlas() {
  if (propAtlasRequested || typeof Image === 'undefined') return
  propAtlasRequested = true
  const base = '/worlds/cities'
  new TextureLoader().load(`${base}/supply/library-3c700fc8d983.png`, tex => {
    tex.flipY = false
    tex.colorSpace = SRGBColorSpace
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    tex.anisotropy = 4
    uPropAtlas.value = tex
    uPropAtlasReady.value = 1
  })
}

/** the props (boats, carts, lamps, stalls), instanced: each instance has its years (aLife); boats ride the water's
 * swell (the same as waterMaterial's) and roll a little; a lamp's glass (aGlow) is lit at night */
export function propMaterial(float: boolean): MeshLambertMaterial {
  ensurePropAtlas()
  const mat = new MeshLambertMaterial({ vertexColors: true, flatShading: true })
  mat.onBeforeCompile = shader => {
    addPropLife(shader, float)
    shader.uniforms['uNight'] = cityUniforms.uNight
    shader.uniforms['uPropAtlas'] = uPropAtlas
    shader.uniforms['uPropAtlasReady'] = uPropAtlasReady
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight;
        uniform sampler2D uPropAtlas;
        uniform float uPropAtlasReady;
        varying float vGlow;
        varying vec2 vPropUv;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vPropUv.x > -50.0 && uPropAtlasReady > 0.5) {
          diffuseColor.rgb = texture2D(uPropAtlas, vPropUv).rgb;
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vGlow * uNight * 3.0;`)
  }
  mat.customProgramCacheKey = () => `city-prop-${float}`
  return mat
}

export function propDepthMaterial(float: boolean): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  m.onBeforeCompile = shader => addPropLife(shader, float, true)
  m.customProgramCacheKey = () => `city-prop-depth-${float}`
  return m
}

function addPropLife(shader: WebGLProgramParametersWithUniforms, float: boolean, depth = false) {
  shader.uniforms['uYear'] = cityUniforms.uYear
  shader.uniforms['uTime'] = cityUniforms.uTime
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec2 aLife;
      uniform float uYear;
      uniform float uTime;
      ${depth ? '' : 'attribute float aGlow;\nattribute vec2 aPropUv;\nvarying float vGlow;\nvarying vec2 vPropUv;'}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        ${float ? `vec3 ip = vec3(instanceMatrix[3]);
        transformed.y += sin(ip.x * 0.06 + uTime * 0.7) * 0.18 + cos(ip.z * 0.05 + uTime * 0.5) * 0.18
          + transformed.z * sin(uTime * 1.1 + ip.x * 0.37) * 0.03;` : ''}
        if (uYear < aLife.x || uYear >= aLife.y) transformed = vec3(0.0, -100000.0, 0.0);
        ${depth ? '' : 'vGlow = aGlow;\nvPropUv = aPropUv;'}
      }`)
}

export function setInstanceLife(geometry: { setAttribute: (n: string, a: InstancedBufferAttribute) => unknown }, lives: Float32Array) {
  geometry.setAttribute('aLife', new InstancedBufferAttribute(lives, 2))
}

/** the far land: plain faceted vertex colors (sRGB, like the city's), fading into the haze */
export function farMaterial(): MeshLambertMaterial {
  const mat = new MeshLambertMaterial({ vertexColors: true, flatShading: true })
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = pow(diffuseColor.rgb, vec3(2.2));`)
  }
  mat.customProgramCacheKey = () => 'city-far'
  return mat
}

/** a city's life table as a texture for the shaders (cityUniforms.uLifeTex) */
export function lifeTexture(table: Float32Array): DataTexture {
  const n = Math.max(1, table.length / 4), w = 4096, h = Math.ceil(n / w)
  const data = new Float32Array(w * h * 4)
  data.set(table)
  const t = new DataTexture(data, w, h, RGBAFormat, FloatType)
  t.minFilter = t.magFilter = NearestFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
}

export function disposeAll(mats: Material[]) {
  for (const m of mats) m.dispose()
}
