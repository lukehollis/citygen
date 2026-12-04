// The props of a city (props.ts places them in the worker), drawn as one InstancedMesh per kind: the models load when
// the era first needs them, their materials' colours and smooth/beveled normals preserved from Blender 5.0 GLBs, and
// only the instances within a kind's view distance are drawn (a ship is seen from far off, a crate only close by).
import { BufferAttribute, BufferGeometry, type Camera, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix3, Matrix4, Mesh, Quaternion, Sphere, Vector3, type Material, type MeshStandardMaterial } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { tinyGladeArtDB } from '@/art-db/registry'
import { withBasePath } from '../../../lib/appBasePath'
import { propDepthMaterial, propMaterial } from './materials'
import { PROP_KINDS } from './props'

const BASE = withBasePath('/worlds/cities')
const loader = new GLTFLoader()
const geometries = new Map<string, Promise<BufferGeometry | null>>()

/** High-detail Blender 5.0 procedurally forged GLB props that take priority over older TS box blueprints */
export const BLENDER_CRAFTED_PROPS = new Set<string>([
  'statue-bronze',
  'stall-linen',
  'fountain',
  'shrine-compitum',
  'crane-tread',
  'corbita',
  'rowboat',
  'ox-cart',
  'handcart',
  'amphorae',
  'barrels',
  'sacks',
  'jars',
  'goods-table',
  'bench',
  'planter',
  'flowers',
  'well',
  'trough',
  'beehives',
  'bush',
  'bush-dry',
  'hedge',
  'tuft',
  'tuft-meadow',
  'tuft-dry',
  'wildflowers',
  'poppies',
  'reeds',
  'moss-cushion',
  'wall-ivy',
  'rock-lime-a',
  'rock-lime-b',
  'rock-lime-c',
  'wall-stone',
  'fence-wattle',
  // Civic, Plaza, Sanctuary & Living Roman Street Props (roman_civic_living_props_forge.py)
  'brazier-tripod',
  'roman-lamp-post',
  'bollard-cippus',
  'shop-awning',
  'thermopolium-counter',
  'produce-baskets',
  'dolium-jars',
  'urn-olive',
  'exedra-bench',
  'banner-standard',
  'noticeboard-album',
  'votive-altar',
  'roman-litter',
  'artisan-bench',
  'flower-bed-stone',
  'pigeon-flock',
  // Bold Architectural-Scale Roman Living City Ensembles (roman_city_ensembles_forge.py)
  'market-pavilion',
  'street-garland',
  'plaza-fountain',
  'roman-garden-bed',
  'pergola-exedra',
  'tavern-cluster',
  'covered-wagon',
  'civic-monument-cluster',
  'plaza-tree-planter',
  // Roman Occupations, Trades, Workshops, Domestic Alleys & Military Ensembles (roman_occupations_and_military_forge.py)
  'bakery-oven-stall',
  'smithy-forge-stall',
  'fullery-dye-vats',
  'legionary-watchpost',
  'sculptor-mason-yard',
  'potter-kiln-stall',
  'laundry-alley-line',
  'harbor-cargo-stack',
  'herbalist-apothecary-stall',
  'fishmonger-butcher-stall',
])

/** Reset cached prop geometries when new Tiny Glade Art DB prop blueprints register */
export function clearPropGeometryCache() {
  geometries.clear()
}

function glowChannelForMaterial(matName: string | undefined): number {
  if (!matName) return 0
  if (matName === 'lamp' || matName.startsWith('lamp_')) return 1
  if (matName.startsWith('water_')) return -3
  if (matName.startsWith('moss_')) return -2
  if (
    matName.startsWith('foliage_') ||
    matName.startsWith('grass_') ||
    matName.startsWith('crop_') ||
    matName === 'reed' ||
    matName.startsWith('cattail_')
  ) return -1
  return 0
}

/**
 * Maps every Blender 5.0 GLB material name to a Tiny Glade procedural micro-weathering class:
 *   1 = Cracked & flaking limewash plaster / painted timber hull
 *   2 = Chiseled stone, travertine, marble, granite, limestone, slate & Roman brick
 *   3 = Kiln-fired terracotta, amphorae, dolia, pots & roof tiles
 *   4 = Aged cedar/oak timber, bark, woody vines, wattle, wicker, rope & thatch
 *   5 = 3D velvety bryophyte moss cushions (grazing chartreuse rim!)
 *   6 = Forged wrought iron (rust) & patinated Roman bronze (verdigris)
 *   7 = Woven sun-bleached linen awnings, banners, curtains, sails & burlap sacks
 *   8 = Living sculpted 3D foliage, grasses, herbs & blossoms
 *   9 = Serene cerulean-jade basin water with meniscus shimmer
 *  10 = Warm flickering lamp / lantern / brazier flame
 *   0 = Organic produce, fauna, soil, charcoal & atlas-textured defaults
 */
function matClassForMaterial(matName: string | undefined): number {
  if (!matName) return 0
  const n = matName.toLowerCase()
  if (n === 'lamp' || n.startsWith('lamp_')) return 10
  if (n.startsWith('water_')) return 9
  if (n.startsWith('moss_')) return 5
  if (
    n.startsWith('foliage_') ||
    n.startsWith('grass_') ||
    n.startsWith('crop_') ||
    n === 'reed' ||
    n.startsWith('cattail_')
  ) return 8
  if (
    n === 'iron' ||
    n.startsWith('iron_') ||
    n === 'bronze' ||
    n.startsWith('bronze_') ||
    n === 'brass' ||
    n === 'gilt'
  ) return 6
  if (
    n === 'plaster' ||
    n.startsWith('plaster_') ||
    n.startsWith('stucco_') ||
    n === 'barn_red' ||
    n.startsWith('hull_')
  ) return 1
  if (
    n === 'stone' ||
    n.startsWith('stone_') ||
    n === 'marble' ||
    n.startsWith('marble_') ||
    n === 'granite' ||
    n.startsWith('granite_') ||
    n.startsWith('limestone') ||
    n === 'slate' ||
    n === 'brick' ||
    n.startsWith('brick_')
  ) return 2
  if (
    n === 'clay' ||
    n.startsWith('clay_') ||
    n.startsWith('terra_') ||
    n.startsWith('amphora_') ||
    n === 'tile' ||
    n.startsWith('tile_')
  ) return 3
  if (
    n === 'timber' ||
    n.startsWith('timber_') ||
    n === 'wood' ||
    n.startsWith('wood_') ||
    n === 'woodlight' ||
    n.startsWith('walnut_') ||
    n.startsWith('bark_') ||
    n.startsWith('twig_') ||
    n.startsWith('wattle_') ||
    n.startsWith('wicker_') ||
    n.startsWith('hemp_') ||
    n === 'rope' ||
    n === 'straw' ||
    n === 'thatch' ||
    n.startsWith('thatch_')
  ) return 4
  if (
    n.startsWith('linen_') ||
    n === 'cloth' ||
    n.startsWith('cloth_') ||
    n.startsWith('burlap_') ||
    n === 'sack' ||
    n.startsWith('sail_') ||
    n === 'net'
  ) return 7
  return 0
}

/** a prop's model as one non-indexed geometry preserving Blender's crisp/smooth normals, material colors & shader channels */
export function propGeometry(kind: string): Promise<BufferGeometry | null> {
  let g = geometries.get(kind)
  if (g) return g
  const k = PROP_KINDS[kind]
  const preferGlb = Boolean(k?.file && BLENDER_CRAFTED_PROPS.has(kind))
  const customBp = preferGlb ? undefined : tinyGladeArtDB.getPropBlueprint(kind)
  if (customBp) {
    const built = customBp.buildGeometry(0)
    const vCount = built.getAttribute('position').count
    if (!built.getAttribute('aGlow')) {
      built.setAttribute('aGlow', new BufferAttribute(new Float32Array(vCount), 1))
    }
    if (!built.getAttribute('aMatClass')) {
      built.setAttribute('aMatClass', new BufferAttribute(new Float32Array(vCount), 1))
    }
    if (!built.getAttribute('aPropUv')) {
      const uvs = new Float32Array(vCount * 2).fill(-100)
      built.setAttribute('aPropUv', new BufferAttribute(uvs, 2))
    }
    if (!built.getAttribute('normal')) built.computeVertexNormals()
    g = Promise.resolve(built)
    geometries.set(kind, g)
    return g
  }
  g = !k || !k.file ? Promise.resolve(null) : loader.loadAsync(`${BASE}/props/${k.file}`).then(gltf => {
    const pos: number[] = [], nrm: number[] = [], col: number[] = [], glow: number[] = [], matCls: number[] = [], uvs: number[] = []
    const fix = new Matrix4().makeRotationY(k.yaw ?? 0).multiply(new Matrix4().makeScale(k.scale ?? 1, k.scale ?? 1, k.scale ?? 1))
    const v = new Vector3()
    const nv = new Vector3()
    const nMat = new Matrix3()
    let hasAllNormals = true
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse(o => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry
      const p = geo.getAttribute('position')
      const n = geo.getAttribute('normal')
      const uv = geo.getAttribute('uv')
      if (!n) hasAllNormals = false
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Material[]
      const groups = geo.groups.length ? geo.groups : [{ start: 0, count: p.count, materialIndex: 0 }]
      const m = new Matrix4().multiplyMatrices(fix, mesh.matrixWorld)
      nMat.getNormalMatrix(m)
      for (const gr of groups) {
        const mat = mats[gr.materialIndex ?? 0] as MeshStandardMaterial | undefined
        const c = mat?.color ?? { r: 0.6, g: 0.6, b: 0.6 }
        const ch = glowChannelForMaterial(mat?.name)
        const mc = matClassForMaterial(mat?.name)
        const synty = !!uv && (mat?.name === 'synty_tex' || !!mat?.name?.startsWith('synty_tex.'))
        for (let i = gr.start; i < Math.min(p.count, gr.start + gr.count); i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m)
          pos.push(v.x, v.y, v.z)
          if (n) {
            nv.fromBufferAttribute(n, i).applyMatrix3(nMat)
            if (nv.lengthSq() > 1e-8) nv.normalize()
            else nv.set(0, 1, 0)
            nrm.push(nv.x, nv.y, nv.z)
          }
          col.push(c.r, c.g, c.b)
          glow.push(ch)
          matCls.push(mc)
          if (synty) uvs.push(uv.getX(i), uv.getY(i))
          else uvs.push(-100, -100)
        }
      }
    })
    const out = new BufferGeometry()
    out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    out.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
    out.setAttribute('aGlow', new BufferAttribute(new Float32Array(glow), 1))
    out.setAttribute('aMatClass', new BufferAttribute(new Float32Array(matCls), 1))
    out.setAttribute('aPropUv', new BufferAttribute(new Float32Array(uvs), 2))
    if (hasAllNormals && nrm.length === pos.length) {
      out.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3))
    } else {
      out.computeVertexNormals()
    }
    return out
  }).catch(e => { console.warn('[city] prop failed', kind, e); return null })
  geometries.set(kind, g)
  return g
}

interface PropSet {
  mesh: InstancedMesh; matrices: Float32Array; lives: Float32Array; xyz: Float32Array; view: number; shadow: boolean
  /** foliage: the distance beyond which a plant is under about 20 px across (its bounding radius / SMALL_ANGLE) */
  sizeReach: number
  /** model bounding sphere radius in metres */
  radius: number
}

/** minimum angular radius (radians) for small foliage — very low so moss, ivy & flowers never vanish prematurely */
const SMALL_ANGLE = 0.0014

export class PropLayer {
  group = new Group()
  private sets: PropSet[] = []
  private last = new Vector3(1e9, 0, 1e9)
  private lastDir = new Vector3(0, 0, 1)
  private lastYear = -1e9
  private lastWalkMode = false
  private dir = new Vector3()
  private frustum = new Frustum()
  private viewProj = new Matrix4()
  private bounds = new Sphere(new Vector3(), 12)
  private materials = [propMaterial(false), propMaterial(true), propMaterial(false, true)]
  private depths = [propDepthMaterial(false), propDepthMaterial(true), propDepthMaterial(false)]

  constructor(props: { kind: string; data: Float32Array }[]) {
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sc = new Vector3(), up = new Vector3(0, 1, 0)
    for (const { kind, data } of props) {
      const k = PROP_KINDS[kind]
      if (!k) continue
      const n = data.length / 7
      const matrices = new Float32Array(n * 16), lives = new Float32Array(n * 2), xyz = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) {
        const o = i * 7
        p.set(data[o], data[o + 1], data[o + 2])
        q.setFromAxisAngle(up, data[o + 4])
        sc.setScalar(data[o + 3])
        m.compose(p, q, sc).toArray(matrices, i * 16)
        lives[i * 2] = data[o + 5]; lives[i * 2 + 1] = data[o + 6]
        xyz[i * 3] = data[o]; xyz[i * 3 + 1] = data[o + 1]; xyz[i * 3 + 2] = data[o + 2]
      }
      propGeometry(kind).then(geo => {
        // (a layer disposed meanwhile still takes its meshes: React's dev mode disposes and keeps the same layer)
        if (!geo) return
        const g = geo.clone()
        g.setAttribute('aLife', new InstancedBufferAttribute(new Float32Array(n * 2), 2))
        const f = k.foliage ? 2 : k.float ? 1 : 0
        const mesh = new InstancedMesh(g, this.materials[f], n)
        mesh.count = 0
        mesh.frustumCulled = false
        mesh.castShadow = !!k.shadow
        mesh.receiveShadow = true
        mesh.customDepthMaterial = this.depths[f]
        this.group.add(mesh)
        // small plants are not drawn once they shrink to a few pixels, whatever their kind's view distance
        g.computeBoundingSphere()
        const radius = g.boundingSphere?.radius ?? 2.0
        const sizeReach = k.foliage && g.boundingSphere ? Math.max(25, (radius * 1.2) / SMALL_ANGLE) : Infinity
        this.sets.push({ mesh, matrices, lives, xyz, view: k.view, shadow: !!k.shadow, sizeReach, radius })
        this.last.set(1e9, 0, 1e9)
      })
    }
  }

  /** draw only the active-year instances within each kind's reach and inside the camera frustum */
  update(cam: Vector3, camera?: Camera, year?: number, focusDistance = 0) {
    if (camera) camera.getWorldDirection(this.dir)
    const walkMode = focusDistance > 0 && focusDistance < 14 && cam.y < 60
    const yearMoved = year !== undefined && Math.abs(year - this.lastYear) >= 0.5
    if (
      !yearMoved &&
      walkMode === this.lastWalkMode &&
      Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < 12 &&
      Math.abs(cam.y - this.last.y) < 12 &&
      (!camera || this.dir.distanceToSquared(this.lastDir) < 0.008)
    ) return
    this.last.copy(cam)
    this.lastWalkMode = walkMode
    if (year !== undefined) this.lastYear = year
    if (camera) {
      this.lastDir.copy(this.dir)
      this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.frustum.setFromProjectionMatrix(this.viewProj)
    }
    const castShadows = cam.y < 360
    const checkYear = year !== undefined
    for (const s of this.sets) {
      const baseReach = Math.min(1350, s.view * 1.45 + Math.max(0, cam.y) * 0.85)
      // On foot, buildings occlude small ground props far past street sightlines; trimming horizon reach cuts ~20M hidden tris
      const reach = walkMode
        ? Math.min(baseReach, s.radius < 2.2 ? Math.min(s.view * 0.52, 145) : Math.min(s.view * 0.72, 260))
        : baseReach
      const reach2 = reach * reach
      const size2 = s.sizeReach * s.sizeReach
      const im = s.mesh.instanceMatrix.array as Float32Array
      const life = s.mesh.geometry.getAttribute('aLife') as InstancedBufferAttribute
      const la = life.array as Float32Array
      let a = 0
      for (let i = 0; i < s.lives.length / 2; i++) {
        const l0 = s.lives[i * 2], l1 = s.lives[i * 2 + 1]
        if (checkYear && (year! < l0 || year! >= l1)) continue
        const x = s.xyz[i * 3], y = s.xyz[i * 3 + 1], z = s.xyz[i * 3 + 2]
        const dx = x - cam.x, dz = z - cam.z
        if (dx * dx + dz * dz > reach2) continue
        const dy = y - cam.y
        if (dx * dx + dy * dy + dz * dz > size2) continue
        if (camera) {
          this.bounds.center.set(x, y + 2, z)
          if (!this.frustum.intersectsSphere(this.bounds)) continue
        }
        im.set(s.matrices.subarray(i * 16, i * 16 + 16), a * 16)
        la[a * 2] = l0; la[a * 2 + 1] = l1
        a++
      }
      s.mesh.count = a
      s.mesh.castShadow = s.shadow && castShadows && a > 0
      if (a > 0) {
        s.mesh.instanceMatrix.clearUpdateRanges()
        s.mesh.instanceMatrix.addUpdateRange(0, a * 16)
        s.mesh.instanceMatrix.needsUpdate = true
        life.clearUpdateRanges()
        life.addUpdateRange(0, a * 2)
        life.needsUpdate = true
      }
    }
  }

  dispose() {
    for (const s of this.sets) s.mesh.geometry.dispose()
    for (const m of [...this.materials, ...this.depths]) m.dispose()
  }
}
