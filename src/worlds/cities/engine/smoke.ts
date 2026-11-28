// Smoke from the chimneys and the kitchen fires: a few soft puffs rising and swelling from each, drawn instanced near
// the camera (the comparanda's cozy towns all breathe a little smoke). Each chimney has its years; its puffs climb on
// a loop of their own, so the town never puffs in step.
import { BufferAttribute, BufferGeometry, type Camera, Frustum, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Sphere, Vector3 } from 'three'
import { cityUniforms } from './materials'

const PUFFS = 4

/** one chimney's puffs: small icosahedra stacked, each vertex knowing which puff it belongs to */
function smokeGeometry(): BufferGeometry {
  const base = new IcosahedronGeometry(0.66, 0).toNonIndexed()
  const n = base.getAttribute('position').count
  const pos = new Float32Array(n * PUFFS * 3), puff = new Float32Array(n * PUFFS)
  const src = base.getAttribute('position').array as Float32Array
  for (let p = 0; p < PUFFS; p++) {
    pos.set(src, p * n * 3)
    puff.fill(p, p * n, (p + 1) * n)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('aPuff', new BufferAttribute(puff, 1))
  g.computeVertexNormals()
  return g
}

function smokeMaterial(): MeshLambertMaterial {
  const mat = new MeshLambertMaterial({ color: '#e6dfd5', transparent: true, depthWrite: false, flatShading: false })
  mat.onBeforeCompile = shader => {
    shader.uniforms['uYear'] = cityUniforms.uYear
    shader.uniforms['uTime'] = cityUniforms.uTime
    shader.uniforms['uNight'] = cityUniforms.uNight
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aPuff;
        attribute vec2 aLife;
        uniform float uYear;
        uniform float uTime;
        varying float vFade;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 ip = vec3(instanceMatrix[3]);
          float seed = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
          // each puff climbs from the chimney's mouth, swelling and drifting with the wind, then starts again
          float t = fract(uTime * (0.07 + seed * 0.04) + aPuff / ${PUFFS}.0 + seed);
          float s = 0.55 + t * 3.15;
          transformed *= s;
          transformed += vec3(t * t * 3.6, t * 10.5, t * 1.4);
          vFade = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.55, 1.0, t));
          if (uYear < aLife.x || uYear >= aLife.y) transformed = vec3(0.0, -100000.0, 0.0);
        }`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vFade;
        uniform float uNight;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.a *= vFade * mix(0.48, 0.22, uNight);`)
  }
  mat.customProgramCacheKey = () => 'city-smoke'
  return mat
}

/** the chimneys' smoke: x, y (the chimney's top), z, from, to per chimney */
export class SmokeLayer {
  group = new Group()
  private mesh: InstancedMesh | null = null
  private xyz: Float32Array
  private lives: Float32Array
  private last = new Vector3(1e9, 0, 1e9)
  private lastDir = new Vector3(0, 0, 1)
  private dir = new Vector3()
  private frustum = new Frustum()
  private viewProj = new Matrix4()
  private bounds = new Sphere(new Vector3(), 10)

  constructor(data: Float32Array, private view = 380) {
    const n = data.length / 5
    this.xyz = new Float32Array(n * 3)
    this.lives = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      this.xyz.set([data[i * 5], data[i * 5 + 1], data[i * 5 + 2]], i * 3)
      this.lives.set([data[i * 5 + 3], data[i * 5 + 4]], i * 2)
    }
    if (!n) return
    const g = smokeGeometry()
    g.setAttribute('aLife', new InstancedBufferAttribute(new Float32Array(n * 2), 2))
    this.mesh = new InstancedMesh(g, smokeMaterial(), n)
    this.mesh.count = 0
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
    this.group.add(this.mesh)
  }

  update(cam: Vector3, camera?: Camera) {
    const m = this.mesh
    if (!m) return
    if (camera) camera.getWorldDirection(this.dir)
    if (Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < 15 && Math.abs(cam.y - this.last.y) < 15 && (!camera || this.dir.distanceToSquared(this.lastDir) < 0.008)) return
    this.last.copy(cam)
    if (camera) {
      this.lastDir.copy(this.dir)
      this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.frustum.setFromProjectionMatrix(this.viewProj)
    }
    const reach2 = (this.view + Math.max(0, cam.y) * 0.3) ** 2
    const im = m.instanceMatrix.array as Float32Array
    const life = m.geometry.getAttribute('aLife') as InstancedBufferAttribute
    const la = life.array as Float32Array
    const t = new Matrix4()
    let a = 0
    for (let i = 0; i < this.lives.length / 2; i++) {
      const x = this.xyz[i * 3], y = this.xyz[i * 3 + 1], z = this.xyz[i * 3 + 2]
      const dx = x - cam.x, dz = z - cam.z
      if (dx * dx + dz * dz > reach2) continue
      if (camera) {
        this.bounds.center.set(x, y + 4, z)
        if (!this.frustum.intersectsSphere(this.bounds)) continue
      }
      t.makeTranslation(x, y, z).toArray(im, a * 16)
      la[a * 2] = this.lives[i * 2]; la[a * 2 + 1] = this.lives[i * 2 + 1]
      a++
    }
    m.count = a
    if (a > 0) {
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0, a * 16)
      m.instanceMatrix.needsUpdate = true
      life.clearUpdateRanges()
      life.addUpdateRange(0, a * 2)
      life.needsUpdate = true
    }
  }

  dispose() {
    if (this.mesh) { this.mesh.geometry.dispose(); (this.mesh.material as MeshLambertMaterial).dispose() }
  }
}
