// The people of the city are low-poly characters made in Blender (art/blender), all on one skeleton
// with the same animation cycles. Each character's animations are baked once into a texture of bone
// matrices, and an InstancedMesh draws every person of that kind with GPU skinning: each instance
// picks its animation, phase, speed and palette variant, so a crowd of thousands is a few draw calls.
import {
  AnimationMixer, BufferGeometry, DataTexture, FloatType, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshStandardMaterial, NearestFilter, Object3D, RGBAFormat, SkinnedMesh, SRGBColorSpace, Texture, TextureLoader,
} from 'three'
import { withBasePath } from '../../../lib/appBasePath'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export const ANIMS = ['Walk', 'Idle', 'Sit', 'Cheer', 'Talk'] as const
export type AnimName = (typeof ANIMS)[number]
const BAKE_FPS = 30

export interface CharacterInfo {
  id: string
  /** the character set it belongs to (see characterSetFor) */
  culture: string
  role: string
  body: 'male' | 'female' | 'child'
  /** which of the atlas's four colorways suit the period */
  variants?: number[]
  /** a uniform worn in these regions only (a bersagliere in Italy, a redcoat in England), each with the years it was
   * worn there where they matter ("northamerica@1664-1783": the British in New York from the conquest to the evacuation) */
  regions?: string[]
}

/** the characters of a set that belong in a region: everyone but the uniforms of other countries */
export const charactersFor = (index: CharacterInfo[], culture: string | undefined, region: string, year?: number) =>
  index.filter(c => c.culture === characterSetFor(culture) && (!c.regions || c.regions.some(r => wornIn(r, region, year))))

function wornIn(spec: string, region: string, year?: number): boolean {
  const [name, span] = spec.split('@')
  if (name !== region) return false
  if (!span || year === undefined) return true
  const [a, b] = span.split('-').map(Number)
  return year >= a && year < b
}

/** The character set that dresses each culture's crowds (cultures without their own borrow the nearest) */
const CHARACTER_SETS: Record<string, string> = {
  prehistoric: 'prehistoric', roman: 'roman', greek: 'greek', egyptian: 'egyptian', mesopotamian: 'mesopotamian',
  levantine: 'mesopotamian', persian: 'mesopotamian', indian: 'egyptian', east_asian: 'east_asian', mesoamerican: 'mesoamerican',
  andean: 'mesoamerican', native_american: 'native_american', byzantine: 'byzantine', islamic: 'islamic',
  ottoman: 'ottoman', medieval: 'medieval', renaissance: 'renaissance', early_modern: 'early_modern', industrial: 'industrial',
  modern: 'modern', future: 'future',
}
export const characterSetFor = (culture: string | undefined) => CHARACTER_SETS[culture ?? 'roman'] ?? 'roman'

export interface CharacterAsset extends CharacterInfo {
  geometry: BufferGeometry
  bones: DataTexture
  boneCount: number
  /** where each animation's frames start in the bone texture, and how many it has */
  clips: Record<string, { row: number; frames: number }>
}

export const MUSED_CITY_ASSET_BASE = withBasePath('/worlds/cities')
const BASE = MUSED_CITY_ASSET_BASE
export const characterUrl = (id: string) => `${BASE}/characters/${id}.glb`

let atlas: Texture | null = null
export function characterAtlas(): Texture {
  if (!atlas) {
    atlas = new TextureLoader().load(`${BASE}/characters/atlas.png`)
    // glTF texture coordinates: no flip, and crisp swatches
    atlas.flipY = false
    atlas.colorSpace = SRGBColorSpace
    atlas.magFilter = NearestFilter
    atlas.minFilter = NearestFilter
    atlas.anisotropy = 4
  }
  return atlas
}

const loader = new GLTFLoader()
const cache = new Map<string, Promise<CharacterAsset>>()

export function loadCharacter(info: CharacterInfo): Promise<CharacterAsset> {
  let p = cache.get(info.id)
  if (!p) {
    p = loader.loadAsync(characterUrl(info.id)).then(gltf => bake(info, gltf.scene, gltf.animations))
    cache.set(info.id, p)
  }
  return p
}

/** Sample every animation and store each bone's skinning matrix per frame */
function bake(info: CharacterInfo, scene: Object3D, clips: import('three').AnimationClip[]): CharacterAsset {
  let mesh: SkinnedMesh | null = null
  scene.traverse(o => { if (!mesh && (o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh })
  if (!mesh) throw new Error(`${info.id} has no skinned mesh`)
  const skinned = mesh as SkinnedMesh
  scene.updateMatrixWorld(true)
  const skeleton = skinned.skeleton
  const B = skeleton.bones.length
  const mixer = new AnimationMixer(scene)
  const rows: number[] = []
  const layout: Record<string, { row: number; frames: number }> = {}
  const tmp = new Matrix4()
  const bind = skinned.bindMatrix.clone()
  const frameData: Float32Array[] = []
  for (const name of ANIMS) {
    const clip = clips.find(c => c.name === name)
    if (!clip) continue
    const frames = Math.max(1, Math.min(150, Math.round(clip.duration * BAKE_FPS)))
    layout[name] = { row: frameData.length, frames }
    mixer.stopAllAction()
    const action = mixer.clipAction(clip)
    action.reset().play()
    for (let f = 0; f < frames; f++) {
      mixer.setTime((f / BAKE_FPS) % Math.max(clip.duration, 1e-3))
      scene.updateMatrixWorld(true)
      const row = new Float32Array(B * 16)
      for (let i = 0; i < B; i++) {
        // what three's skinning would apply: bone world * inverse bind, on the bind-space position
        tmp.multiplyMatrices(skeleton.bones[i].matrixWorld, skeleton.boneInverses[i]).multiply(bind)
        tmp.toArray(row, i * 16)
      }
      frameData.push(row)
      rows.push(f)
    }
    action.stop()
  }
  // texture: 4 texels per bone (matrix columns) by one row per frame
  const width = B * 4, height = frameData.length
  const data = new Float32Array(width * height * 4)
  frameData.forEach((row, r) => data.set(row, r * width * 4))
  const tex = new DataTexture(data, width, height, RGBAFormat, FloatType)
  tex.needsUpdate = true
  const geometry = skinned.geometry.clone()
  return { ...info, geometry, bones: tex, boneCount: B, clips: layout }
}

/** Tiny Glade matte gouache crowd material (`roughness = 0.89`, mineral-dye harmony & plum sandal AO) */
export function crowdMaterial(asset: CharacterAsset): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({
    map: characterAtlas(),
    flatShading: true,
    roughness: 0.89,
    metalness: 0.0,
  })
  mat.onBeforeCompile = shader => {
    shader.uniforms['uBones'] = { value: asset.bones }
    shader.uniforms['uTime'] = crowdTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 skinIndex;
        attribute vec4 skinWeight;
        attribute vec4 aAnim;     // first row, frame count, phase (s), frames per second
        attribute vec2 aUvOffset; // palette variant: which quadrant of the atlas
        uniform sampler2D uBones;
        uniform float uTime;
        varying float vCrowdH;
        mat4 boneAt(int row, float i) {
          int x = int(i) * 4;
          return mat4(texelFetch(uBones, ivec2(x, row), 0), texelFetch(uBones, ivec2(x + 1, row), 0),
                      texelFetch(uBones, ivec2(x + 2, row), 0), texelFetch(uBones, ivec2(x + 3, row), 0));
        }`)
      .replace('#include <beginnormal_vertex>', `
        int frame = int(mod(floor((uTime + aAnim.z) * aAnim.w), aAnim.y));
        int row = int(aAnim.x) + frame;
        mat4 skinM = skinWeight.x * boneAt(row, skinIndex.x) + skinWeight.y * boneAt(row, skinIndex.y)
                   + skinWeight.z * boneAt(row, skinIndex.z) + skinWeight.w * boneAt(row, skinIndex.w);
        vec3 objectNormal = normalize((skinM * vec4(normal, 0.0)).xyz);
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3(tangent.xyz);
        #endif`)
      .replace('#include <begin_vertex>', `vec3 transformed = (skinM * vec4(position, 1.0)).xyz;
        vCrowdH = clamp(transformed.y / 1.75, 0.0, 1.0);`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        #ifdef USE_MAP
          vMapUv += aUvOffset;
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vCrowdH;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          // Harmonize crowd swatches into warm Tiny Glade linen/wool mineral gouache + hem earth patina
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.84) * vec3(1.04, 1.00, 0.95);
          float hemAO = smoothstep(0.0, 0.28, vCrowdH);
          diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.68, 0.62, 0.66), diffuseColor.rgb, hemAO);
        }`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gl_FragColor.a = 0.85;`)
  }
  mat.customProgramCacheKey = () => `tg-crowd-${asset.id}`
  return mat
}

/** the clock every crowd material reads */
export const crowdTime = { value: 0 }

/** one InstancedMesh for every person drawn with this character */
export function crowdMesh(asset: CharacterAsset, count: number): InstancedMesh {
  const geo = asset.geometry.clone()
  geo.setAttribute('aAnim', new InstancedBufferAttribute(new Float32Array(count * 4), 4))
  geo.setAttribute('aUvOffset', new InstancedBufferAttribute(new Float32Array(count * 2), 2))
  const mesh = new InstancedMesh(geo, crowdMaterial(asset), count)
  mesh.frustumCulled = false
  return mesh
}

/** The characters that exist, by culture (filled from public/characters/index.json) */
let index: CharacterInfo[] | null = null
export async function characterIndex(): Promise<CharacterInfo[]> {
  if (index) return index
  try {
    const r = await fetch(`${BASE}/characters/index.json`)
    index = r.ok ? await r.json() : []
  } catch {
    index = []
  }
  return index!
}
