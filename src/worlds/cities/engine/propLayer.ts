// The props of a city (props.ts places them in the worker), drawn as one InstancedMesh per kind: the models load when
// the era first needs them, their materials' colours baked into the vertices, and only the instances within a kind's
// view distance are drawn (a ship is seen from far off, a crate only close by)
import { BufferAttribute, BufferGeometry, type Camera, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Quaternion, Sphere, Vector3, type Material, type MeshStandardMaterial } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { tinyGladeArtDB } from '@/art-db/registry'
import { propDepthMaterial, propMaterial } from './materials'
import { PROP_KINDS } from './props'

const BASE = '/worlds/cities'
const loader = new GLTFLoader()
const geometries = new Map<string, Promise<BufferGeometry | null>>()

/** Reset cached prop geometries when new Tiny Glade Art DB prop blueprints register */
export function clearPropGeometryCache() {
  geometries.clear()
}

/** a prop's model as one non-indexed geometry with flat normals, colours from its materials and a glow for lamps */
function propGeometry(kind: string): Promise<BufferGeometry | null> {
  let g = geometries.get(kind)
  if (g) return g
  const customBp = tinyGladeArtDB.getPropBlueprint(kind)
  if (customBp) {
    const built = customBp.buildGeometry(0)
    if (!built.getAttribute('aGlow')) {
      built.setAttribute('aGlow', new BufferAttribute(new Float32Array(built.getAttribute('position').count), 1))
    }
    if (!built.getAttribute('aPropUv')) {
      const uvs = new Float32Array(built.getAttribute('position').count * 2).fill(-100)
      built.setAttribute('aPropUv', new BufferAttribute(uvs, 2))
    }
    if (!built.getAttribute('normal')) built.computeVertexNormals()
    g = Promise.resolve(built)
    geometries.set(kind, g)
    return g
  }
  const k = PROP_KINDS[kind]
  g = !k ? Promise.resolve(null) : loader.loadAsync(`${BASE}/props/${k.file}`).then(gltf => {
    const pos: number[] = [], col: number[] = [], glow: number[] = [], uvs: number[] = []
    const fix = new Matrix4().makeRotationY(k.yaw ?? 0).multiply(new Matrix4().makeScale(k.scale ?? 1, k.scale ?? 1, k.scale ?? 1))
    const v = new Vector3()
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse(o => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry
      const p = geo.getAttribute('position')
      const uv = geo.getAttribute('uv')
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Material[]
      const groups = geo.groups.length ? geo.groups : [{ start: 0, count: p.count, materialIndex: 0 }]
      const m = new Matrix4().multiplyMatrices(fix, mesh.matrixWorld)
      for (const gr of groups) {
        const mat = mats[gr.materialIndex ?? 0] as MeshStandardMaterial | undefined
        const c = mat?.color ?? { r: 0.6, g: 0.6, b: 0.6 }
        const lit = mat?.name === 'lamp' ? 1 : 0
        const synty = !!uv && (mat?.name === 'synty_tex' || !!mat?.name?.startsWith('synty_tex.'))
        for (let i = gr.start; i < Math.min(p.count, gr.start + gr.count); i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m)
          pos.push(v.x, v.y, v.z)
          col.push(c.r, c.g, c.b)
          glow.push(lit)
          if (synty) uvs.push(uv.getX(i), uv.getY(i))
          else uvs.push(-100, -100)
        }
      }
    })
    const out = new BufferGeometry()
    out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    out.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
    out.setAttribute('aGlow', new BufferAttribute(new Float32Array(glow), 1))
    out.setAttribute('aPropUv', new BufferAttribute(new Float32Array(uvs), 2))
    out.computeVertexNormals()
    return out
  }).catch(e => { console.warn('[city] prop failed', kind, e); return null })
  geometries.set(kind, g)
  return g
}

interface PropSet { mesh: InstancedMesh; matrices: Float32Array; lives: Float32Array; xyz: Float32Array; view: number; shadow: boolean }

export class PropLayer {
  group = new Group()
  private sets: PropSet[] = []
  private last = new Vector3(1e9, 0, 1e9)
  private lastDir = new Vector3(0, 0, 1)
  private dir = new Vector3()
  private frustum = new Frustum()
  private viewProj = new Matrix4()
  private bounds = new Sphere(new Vector3(), 12)
  private materials = [propMaterial(false), propMaterial(true)]
  private depths = [propDepthMaterial(false), propDepthMaterial(true)]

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
        const f = k.float ? 1 : 0
        const mesh = new InstancedMesh(g, this.materials[f], n)
        mesh.count = 0
        mesh.frustumCulled = false
        mesh.castShadow = !!k.shadow
        mesh.receiveShadow = true
        mesh.customDepthMaterial = this.depths[f]
        this.group.add(mesh)
        this.sets.push({ mesh, matrices, lives, xyz, view: k.view, shadow: !!k.shadow })
        this.last.set(1e9, 0, 1e9)
      })
    }
  }

  /** draw only the instances within each kind's reach and inside the camera frustum */
  update(cam: Vector3, camera?: Camera) {
    if (camera) camera.getWorldDirection(this.dir)
    if (Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < 12 && Math.abs(cam.y - this.last.y) < 12 && (!camera || this.dir.distanceToSquared(this.lastDir) < 0.008)) return
    this.last.copy(cam)
    if (camera) {
      this.lastDir.copy(this.dir)
      this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.frustum.setFromProjectionMatrix(this.viewProj)
    }
    const castShadows = cam.y < 280
    for (const s of this.sets) {
      const reach = Math.min(520, s.view * 0.85 + Math.max(0, cam.y) * 0.25)
      const reach2 = reach * reach
      const im = s.mesh.instanceMatrix.array as Float32Array
      const life = s.mesh.geometry.getAttribute('aLife') as InstancedBufferAttribute
      const la = life.array as Float32Array
      let a = 0
      for (let i = 0; i < s.lives.length / 2; i++) {
        const x = s.xyz[i * 3], y = s.xyz[i * 3 + 1], z = s.xyz[i * 3 + 2]
        const dx = x - cam.x, dz = z - cam.z
        if (dx * dx + dz * dz > reach2) continue
        if (camera) {
          this.bounds.center.set(x, y + 2, z)
          if (!this.frustum.intersectsSphere(this.bounds)) continue
        }
        im.set(s.matrices.subarray(i * 16, i * 16 + 16), a * 16)
        la[a * 2] = s.lives[i * 2]; la[a * 2 + 1] = s.lives[i * 2 + 1]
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
