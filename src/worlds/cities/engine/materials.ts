// The city's materials, upgraded to the Central Tiny Glade Gouache & PBR Shader Suite.
// Preserves 100% of Mused's GPU `uLifeTex` / `uYear` timeline rising & culling, `aLife` instanced
// lifetimes, and depth shadow casters while rendering 6-swatch kiln terracotta roofs, multi-quarry
// travertine/tufa/opus-testaceum masonry, silky intonaco limewash with rising damp, silex Voronoi
// basalt streets, serene cerulean-jade water, pillowy gouache trees, and Dusk-only casement glow.

import {
  Color,
  DataTexture,
  FloatType,
  InstancedBufferAttribute,
  LinearFilter,
  MeshDepthMaterial,
  NearestFilter,
  RGBAFormat,
  RGBADepthPacking,
  UnsignedByteType,
  Vector3,
  Vector4,
  type Material,
  type MeshStandardMaterial,
  type ShaderMaterial,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three'
import {
  createTinyGladeCityMaterial,
  createTinyGladeFarMaterial,
  createTinyGladeGroundMaterial,
  createTinyGladeLeafCardMaterial,
  createTinyGladeLifeDepthMaterial,
  createTinyGladePropMaterial,
  createTinyGladeTreeMaterial,
  createTinyGladeWaterMaterial,
} from '@/art-db/materials/tinyGladeCityMaterials'

function makeNeutralRealityTexture(): DataTexture {
  const tex = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, RGBAFormat, UnsignedByteType)
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  return tex
}

export const NEUTRAL_REALITY_TEX = makeNeutralRealityTexture()

/** uniforms every city material shares */
export const cityUniforms = {
  uYear: { value: 0 },
  /** 0 by day, 1 at night: lit windows */
  uNight: { value: 0 },
  uTime: { value: 0 },
  /** the shown city's life table as a texture (4096 entries a row, RGBA: begun, from, to, ground) */
  uLifeTex: { value: null as Texture | null },
  uSunDir: { value: new Vector3(0.6, 0.55, 0.45).normalize() },
  uSunColor: { value: new Color('#ffe3bc') },
  uSkyColor: { value: new Color('#b6c8e4') },
  uFogColor: { value: new Color('#d6dfea') },
  uSunIntensity: { value: 2.0 },
  /** Counterfactual reality spatial field overlay (0 = baseline untouched, 1 = active branch field) */
  uRealityActive: { value: 0 },
  /** x: city extent (m), y: 1 / (2 * extent), z: smokeHaze, w: fireGlow */
  uRealityBounds: { value: new Vector4(4500, 1 / 9000, 0, 0) },
  /** World-space XZ field A: R=burning, G=scorchRuin, B=disrepair, A=underConstruction */
  uRealityTexA: { value: NEUTRAL_REALITY_TEX as Texture },
  /** World-space XZ field B: R=invaded, G=plague, B=prosperity, A=reserved */
  uRealityTexB: { value: NEUTRAL_REALITY_TEX as Texture },
}

export function lifeDepthMaterial(): MeshDepthMaterial {
  return createTinyGladeLifeDepthMaterial(cityUniforms)
}

export function cityMaterial(voxel = 0): MeshStandardMaterial {
  return createTinyGladeCityMaterial(cityUniforms, voxel)
}

export function groundMaterial(): MeshStandardMaterial {
  return createTinyGladeGroundMaterial(cityUniforms)
}

export function waterMaterial(color: string): MeshStandardMaterial {
  return createTinyGladeWaterMaterial(cityUniforms, color)
}

export function treeMaterial(): MeshStandardMaterial {
  return createTinyGladeTreeMaterial(cityUniforms)
}

export function treeLeafCardMaterial(): ShaderMaterial {
  return createTinyGladeLeafCardMaterial(cityUniforms)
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
        float age = uYear - aLife.x;
        float k = aLife.x < -50000.0 ? 1.0 : clamp(age / 12.0, 0.25, 1.0);
        transformed *= k;
        if (uYear < aLife.x || uYear >= aLife.y) transformed = vec3(0.0, -100000.0, 0.0);
      }`)
}

export function propMaterial(float: boolean, foliage = false): MeshStandardMaterial {
  return createTinyGladePropMaterial(cityUniforms, float, foliage)
}

export function propDepthMaterial(float: boolean): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  m.onBeforeCompile = shader => {
    shader.uniforms['uYear'] = cityUniforms.uYear
    shader.uniforms['uTime'] = cityUniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aLife;
        uniform float uYear;
        uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          ${float ? `vec3 ip = vec3(instanceMatrix[3]);
          transformed.y += sin(ip.x * 0.07 + uTime * 0.65) * 0.12 + cos(ip.z * 0.06 + uTime * 0.50) * 0.12
            + transformed.z * sin(uTime * 1.05 + ip.x * 0.37) * 0.026;` : ''}
          if (uYear < aLife.x || uYear >= aLife.y) transformed = vec3(0.0, -100000.0, 0.0);
        }`)
  }
  m.customProgramCacheKey = () => `city-prop-depth-${float}`
  return m
}

export function setInstanceLife(geometry: { setAttribute: (n: string, a: InstancedBufferAttribute) => unknown }, lives: Float32Array) {
  geometry.setAttribute('aLife', new InstancedBufferAttribute(lives, 2))
}

export function farMaterial(): MeshStandardMaterial {
  return createTinyGladeFarMaterial(cityUniforms)
}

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
