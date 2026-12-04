// Feathered Tiny Glade Gouache Smoke Wisps for Chimneys, Bakeries (Pistrina), & Bathhouses (Thermae)
// Replaces hard faceted 3D icosahedron spheres with camera-facing soft radial-feathered gouache wisp
// billboards (`gl_FragColor.a` feathered, `depthWrite: false`) climbing and curling gently on the breeze.

import {
  BufferAttribute,
  BufferGeometry,
  type Camera,
  CustomBlending,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SrcAlphaFactor,
  Sphere,
  Vector3,
  ZeroFactor,
} from 'three'
import { getSoftSmokePuffTexture } from '@/art-db/materials/tinyGladeCityMaterials'
import { cityUniforms } from './materials'

const PUFFS = 4
const MAX_VISIBLE_SOURCES = 18
const CAPACITY_FADE_SOURCES = 6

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
    blending: CustomBlending,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
    // Preserve sceneTarget.a so smoke never disables Contact AO on roofs/walls behind it
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    uniforms: {
      uYear: cityUniforms.uYear,
      uTime: cityUniforms.uTime,
      uNight: cityUniforms.uNight,
      uPuffMap: { value: getSoftSmokePuffTexture() },
      uFadeStart: { value: 150 },
      uFadeEnd: { value: 260 },
    },
    vertexShader: /* glsl */ `
      attribute float aPuff;
      attribute float aVisibility;
      attribute vec2 aLife;
      uniform float uYear;
      uniform float uTime;
      uniform float uFadeStart;
      uniform float uFadeEnd;
      varying vec2 vUv;
      varying float vFade;

      void main() {
        vUv = uv;
        vec3 ip = vec3(instanceMatrix[3]);
        float seed = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float puffSeed = fract(seed + aPuff * 0.6180339);
        float t = fract(uTime * (0.044 + seed * 0.026) + aPuff / ${PUFFS}.0 + seed + (puffSeed - 0.5) * 0.14);
        float camDist = distance(ip.xz, cameraPosition.xz);
        // Keep hearth wisps delicate and physical (never inflating into giant aerial cottonballs)
        float scaleX = (0.34 + t * 1.12) * (0.78 + puffSeed * 0.36);
        float scaleY = scaleX * (1.28 + puffSeed * 0.25);
        float roll = (puffSeed - 0.5) * 1.6 + t * (seed > 0.5 ? 0.65 : -0.65);
        float cr = cos(roll), sr = sin(roll);
        vec2 quad = vec2(position.x * cr - position.y * sr, position.x * sr + position.y * cr);

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 drift = vec3(
          t * t * (1.8 + seed * 1.1) + sin(t * 4.8 + puffSeed * 6.28) * 0.32,
          t * (4.6 + puffSeed * 2.1),
          t * (0.8 + seed * 0.7) + cos(t * 3.9 + puffSeed * 6.28) * 0.26
        );
        vec3 worldPos = ip + drift + camRight * (quad.x * scaleX) + camUp * (quad.y * scaleY);
        float distanceFade = 1.0 - smoothstep(uFadeStart, uFadeEnd, camDist);
        vFade = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.40, 0.94, t)) * aVisibility * distanceFade;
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
        float radial = pow(max(0.0, 1.0 - r2), 1.85);
        float texA = texture2D(uPuffMap, vUv).a;
        float alpha = texA * radial * vFade * mix(0.155, 0.075, uNight);
        if (alpha < 0.004) discard;
        // Linear HDR-safe muted smoke tint (never super-white under 2.25x night exposure!)
        vec3 wispCol = mix(vec3(0.40, 0.37, 0.34), vec3(0.055, 0.078, 0.110), uNight);
        gl_FragColor = vec4(wispCol, alpha);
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
  private lastYear = Number.NaN
  private lastDir = new Vector3(0, 0, 1)
  private dir = new Vector3()
  private frustum = new Frustum()
  private viewProj = new Matrix4()
  private bounds = new Sphere(new Vector3(), 9)

  constructor(data: Float32Array, private view = 230) {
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
    g.setAttribute('aVisibility', new InstancedBufferAttribute(new Float32Array(n), 1))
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
    if (cityUniforms.uYear.value === this.lastYear && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < 8 && Math.abs(cam.y - this.last.y) < 8 && (!camera || this.dir.distanceToSquared(this.lastDir) < 0.004)) return
    this.last.copy(cam)
    this.lastYear = cityUniforms.uYear.value
    if (camera) {
      this.lastDir.copy(this.dir)
      this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.frustum.setFromProjectionMatrix(this.viewProj)
    }
    const reach = this.view + Math.min(80, Math.max(0, cam.y) * 0.15)
    const reach2 = reach ** 2
    const material = m.material as ShaderMaterial
    material.uniforms['uFadeStart'].value = reach * 0.58
    material.uniforms['uFadeEnd'].value = reach * 0.95
    const im = m.instanceMatrix.array as Float32Array
    const life = m.geometry.getAttribute('aLife') as InstancedBufferAttribute
    const visibility = m.geometry.getAttribute('aVisibility') as InstancedBufferAttribute
    const la = life.array as Float32Array
    const va = visibility.array as Float32Array
    const year = cityUniforms.uYear.value
    const candidates: { source: number, distance: number }[] = []
    for (let i = 0; i < this.lives.length / 2; i++) {
      if (year < this.lives[i * 2] || year >= this.lives[i * 2 + 1]) continue
      const x = this.xyz[i * 3], y = this.xyz[i * 3 + 1], z = this.xyz[i * 3 + 2]
      const dx = x - cam.x, dz = z - cam.z
      const distance = dx * dx + dz * dz
      if (distance > reach2) continue
      if (camera) {
        this.bounds.center.set(x, y + 3.2, z)
        if (!this.frustum.intersectsSphere(this.bounds)) continue
      }
      candidates.push({ source: i, distance })
    }
    candidates.sort((a, b) => a.distance - b.distance || a.source - b.source)
    const count = Math.min(MAX_VISIBLE_SOURCES, candidates.length)
    const t = new Matrix4()
    for (let a = 0; a < count; a++) {
      const i = candidates[a].source
      const x = this.xyz[i * 3], y = this.xyz[i * 3 + 1], z = this.xyz[i * 3 + 2]
      t.makeTranslation(x, y, z).toArray(im, a * 16)
      la[a * 2] = this.lives[i * 2]; la[a * 2 + 1] = this.lives[i * 2 + 1]
      const edge = count > CAPACITY_FADE_SOURCES ? (count - 1 - a) / (CAPACITY_FADE_SOURCES - 1) : 1
      const k = Math.max(0, Math.min(1, edge))
      va[a] = k * k * (3 - 2 * k)
    }
    m.count = count
    if (count > 0) {
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0, count * 16)
      m.instanceMatrix.needsUpdate = true
      life.clearUpdateRanges()
      life.addUpdateRange(0, count * 2)
      life.needsUpdate = true
      visibility.clearUpdateRanges()
      visibility.addUpdateRange(0, count)
      visibility.needsUpdate = true
    }
  }

  dispose() {
    if (this.mesh) {
      this.mesh.geometry.dispose()
      ;(this.mesh.material as ShaderMaterial).dispose()
    }
  }
}
