// Feathered Tiny Glade Gouache Smoke Wisps for Chimneys, Bakeries (Pistrina), & Bathhouses (Thermae)
// Replaces hard faceted 3D icosahedron spheres with camera-facing soft radial-feathered gouache wisp
// billboards (`gl_FragColor.a` feathered, `depthWrite: false`) climbing and curling gently on the breeze.

import {
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three'
import { getSoftSmokePuffTexture } from '@/art-db/materials/tinyGladeCityMaterials'
import { cityUniforms } from './materials'

const PUFFS = 5

function smokeGeometry(): BufferGeometry {
  const base = new PlaneGeometry(1.0, 1.0)
  const srcPos = base.getAttribute('position').array as Float32Array
  const srcUv = base.getAttribute('uv').array as Float32Array
  const srcIdx = base.getIndex()!.array
  const vPerQuad = srcPos.length / 3
  const iPerQuad = srcIdx.length

  const pos = new Float32Array(vPerQuad * PUFFS * 3)
  const uvs = new Float32Array(vPerQuad * PUFFS * 2)
  const puff = new Float32Array(vPerQuad * PUFFS)
  const idx = new Uint16Array(iPerQuad * PUFFS)

  for (let p = 0; p < PUFFS; p++) {
    pos.set(srcPos, p * vPerQuad * 3)
    uvs.set(srcUv, p * vPerQuad * 2)
    puff.fill(p, p * vPerQuad, (p + 1) * vPerQuad)
    for (let k = 0; k < iPerQuad; k++) {
      idx[p * iPerQuad + k] = srcIdx[k] + p * vPerQuad
    }
  }
  base.dispose()

  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uvs, 2))
  g.setAttribute('aPuff', new BufferAttribute(puff, 1))
  g.setIndex(new BufferAttribute(idx, 1))
  return g
}

function smokeMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uYear: cityUniforms.uYear,
      uTime: cityUniforms.uTime,
      uNight: cityUniforms.uNight,
      uPuffMap: { value: getSoftSmokePuffTexture() },
    },
    vertexShader: /* glsl */ `
      attribute float aPuff;
      attribute vec2 aLife;
      uniform float uYear;
      uniform float uTime;
      varying vec2 vUv;
      varying float vFade;

      void main() {
        vUv = uv;
        vec3 ip = vec3(instanceMatrix[3]);
        float seed = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float t = fract(uTime * (0.065 + seed * 0.035) + aPuff / ${PUFFS}.0 + seed);
        float scaleX = 0.85 + t * 4.2;
        float scaleY = scaleX * 1.38;
        float roll = (seed - 0.5) * 1.4 + t * (seed > 0.5 ? 0.65 : -0.65);
        float cr = cos(roll), sr = sin(roll);
        vec2 quad = vec2(position.x * cr - position.y * sr, position.x * sr + position.y * cr);

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 drift = vec3(
          t * t * 3.8 + sin(t * 5.2 + seed * 6.28) * 0.55,
          t * 11.2,
          t * 1.55 + cos(t * 4.1 + seed * 6.28) * 0.35
        );
        vec3 worldPos = ip + drift + camRight * (quad.x * scaleX) + camUp * (quad.y * scaleY);
        vFade = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.48, 1.0, t));
        if (uYear < aLife.x || uYear >= aLife.y) {
          worldPos = vec3(0.0, -100000.0, 0.0);
          vFade = 0.0;
        }
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uPuffMap;
      uniform float uNight;
      varying vec2 vUv;
      varying float vFade;

      void main() {
        vec2 d = (vUv - 0.5) * 2.0;
        float r2 = dot(d, d);
        if (r2 >= 1.0) discard;
        float radial = pow(max(0.0, 1.0 - r2), 1.65);
        float texA = texture2D(uPuffMap, vUv).a;
        float alpha = texA * radial * vFade * mix(0.26, 0.13, uNight);
        if (alpha < 0.004) discard;
        vec3 warmCream = mix(vec3(0.95, 0.90, 0.87), vec3(0.45, 0.46, 0.58), uNight * 0.72);
        gl_FragColor = vec4(warmCream, alpha);
      }
    `,
  })
}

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
  private bounds = new Sphere(new Vector3(), 12)

  constructor(data: Float32Array, private view = 420) {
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
    this.mesh.renderOrder = 3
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
    const reach2 = (this.view + Math.max(0, cam.y) * 0.35) ** 2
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
    if (this.mesh) {
      this.mesh.geometry.dispose()
      ;(this.mesh.material as ShaderMaterial).dispose()
    }
  }
}
