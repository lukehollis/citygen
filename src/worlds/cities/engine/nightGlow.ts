// City-scale Tiny Glade Night Glow Layer:
// Transforms dusk and night across every historical era (Iron Age hearths, Republican/Imperial
// braziers, street lamps, basilica colonnades, shrines, shopfronts, medieval lane lanterns, and
// selective carried citizen lanterns) into warm, painterly, glowing pockets of golden light
// against deep twilight blue — zero offline re-baking and zero daytime cost (`uNight === 0`).
import {
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  OneFactor,
  PlaneGeometry,
  PointLight,
  Points,
  ShaderMaterial,
  Sphere,
  SrcAlphaFactor,
  Vector3,
  ZeroFactor,
} from 'three'
import type { GeneratedCity } from './generate'
import { cityUniforms } from './materials'
import type { WalkSurfaceIndex } from './walkSurface'

interface NightEmitter {
  x: number
  y: number // flame / lamp world Y
  z: number
  groundY: number
  nx: number
  ny: number
  nz: number
  haloR: number
  poolR: number
  r: number
  g: number
  b: number
  intensity: number
  flicker: number
  phase: number
  from: number
  to: number
  priority: number
  embers: boolean
}

interface PropGlowSpec {
  yOffset: number
  haloR: number
  poolR: number
  color: readonly [number, number, number]
  intensity: number
  flicker: number
  priority: number
  embers: boolean
}

const PROP_GLOW_SPECS: Record<string, PropGlowSpec> = {
  'roman-lamp-post': {
    yOffset: 2.72,
    haloR: 0.62,
    poolR: 5.6,
    color: [1.0, 0.74, 0.29],
    intensity: 0.92,
    flicker: 0.08,
    priority: 3,
    embers: false,
  },
  'brazier-tripod': {
    yOffset: 1.24,
    haloR: 0.78,
    poolR: 6.2,
    color: [1.0, 0.56, 0.18],
    intensity: 1.05,
    flicker: 0.18,
    priority: 3,
    embers: true,
  },
  'lamp-oil': {
    yOffset: 3.15,
    haloR: 0.62,
    poolR: 5.6,
    color: [1.0, 0.72, 0.28],
    intensity: 0.92,
    flicker: 0.07,
    priority: 3,
    embers: false,
  },
  'lamp-gas': {
    yOffset: 3.35,
    haloR: 0.68,
    poolR: 6.0,
    color: [1.0, 0.78, 0.38],
    intensity: 0.96,
    flicker: 0.05,
    priority: 3,
    embers: false,
  },
  'lamp-modern': {
    yOffset: 4.1,
    haloR: 0.76,
    poolR: 6.6,
    color: [1.0, 0.85, 0.55],
    intensity: 1.0,
    flicker: 0.01,
    priority: 3,
    embers: false,
  },
  'bakery-oven-stall': {
    yOffset: 1.18,
    haloR: 0.68,
    poolR: 5.2,
    color: [1.0, 0.52, 0.16],
    intensity: 0.95,
    flicker: 0.20,
    priority: 2,
    embers: true,
  },
  'smithy-forge-stall': {
    yOffset: 1.08,
    haloR: 0.74,
    poolR: 5.5,
    color: [1.0, 0.46, 0.14],
    intensity: 1.0,
    flicker: 0.24,
    priority: 2,
    embers: true,
  },
  'potter-kiln-stall': {
    yOffset: 1.25,
    haloR: 0.64,
    poolR: 5.0,
    color: [1.0, 0.50, 0.16],
    intensity: 0.88,
    flicker: 0.18,
    priority: 2,
    embers: true,
  },
  'thermopolium-counter': {
    yOffset: 1.55,
    haloR: 0.54,
    poolR: 4.6,
    color: [1.0, 0.68, 0.26],
    intensity: 0.82,
    flicker: 0.10,
    priority: 2,
    embers: false,
  },
  'tavern-cluster': {
    yOffset: 2.25,
    haloR: 0.64,
    poolR: 5.6,
    color: [1.0, 0.68, 0.25],
    intensity: 0.92,
    flicker: 0.11,
    priority: 2,
    embers: false,
  },
  'votive-altar': {
    yOffset: 1.32,
    haloR: 0.60,
    poolR: 5.0,
    color: [1.0, 0.60, 0.21],
    intensity: 0.88,
    flicker: 0.16,
    priority: 2,
    embers: true,
  },
  'shrine-compitum': {
    yOffset: 1.82,
    haloR: 0.62,
    poolR: 5.2,
    color: [1.0, 0.66, 0.24],
    intensity: 0.90,
    flicker: 0.12,
    priority: 2,
    embers: false,
  },
  'legionary-watchpost': {
    yOffset: 1.68,
    haloR: 0.72,
    poolR: 5.8,
    color: [1.0, 0.56, 0.19],
    intensity: 0.98,
    flicker: 0.17,
    priority: 2,
    embers: true,
  },
}

const ARCHITECTURAL_LIGHT_SITES = new Set([
  'temple',
  'round_temple',
  'basilica',
  'civic',
  'palace',
  'church',
  'shrine',
  'altar',
  'portico',
  'colonnade',
  'arch',
  'triumphal_arch',
  'gate',
  'baths',
  'theater',
  'amphitheater',
  'forum',
  'market',
])

const CELL_SIZE = 36
const MAX_CORONAS = 1400
const MAX_POOLS = 1000
const MAX_EMBERS = 220
const POINT_LIGHT_COUNT = 12

function hash2D(x: number, z: number, salt = 0): number {
  let h = (Math.imul(Math.floor(x * 13.7), 374761393) + Math.imul(Math.floor(z * 13.7), 668265263) + Math.imul(salt, 1274126177)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function cellKey(cx: number, cz: number): number {
  return ((cx + 4096) & 0x1fff) | (((cz + 4096) & 0x1fff) << 13)
}

export class CityNightGlowLayer {
  readonly group = new Group()

  private readonly emitters: NightEmitter[] = []
  private readonly grid = new Map<number, number[]>()
  private readonly walkSurface: WalkSurfaceIndex

  private readonly pointLights: PointLight[] = []
  private readonly pointLightBaseColor = new Color('#ffa43d')
  private readonly pointLightEmberColor = new Color('#ff872e')
  private readonly pointLightScratch = new Color()
  private readonly lightSmoothPos: Vector3[] = []
  private readonly lightSmoothInt: Float32Array = new Float32Array(POINT_LIGHT_COUNT)
  private readonly lightTargetPos: Vector3[] = []
  private readonly lightTargetInt: Float32Array = new Float32Array(POINT_LIGHT_COUNT)
  private readonly lightTargetEmber: Float32Array = new Float32Array(POINT_LIGHT_COUNT)
  private readonly lightTargetPhase: Float32Array = new Float32Array(POINT_LIGHT_COUNT)

  private readonly coronaGeo: InstancedBufferGeometry
  private readonly coronaMat: ShaderMaterial
  private readonly coronaMesh: Mesh
  private readonly coronaPosR: InstancedBufferAttribute
  private readonly coronaColP: InstancedBufferAttribute
  private readonly coronaIntF: InstancedBufferAttribute

  private readonly poolGeo: InstancedBufferGeometry
  private readonly poolMat: ShaderMaterial
  private readonly poolMesh: Mesh
  private readonly poolPosR: InstancedBufferAttribute
  private readonly poolNorm: InstancedBufferAttribute
  private readonly poolColP: InstancedBufferAttribute
  private readonly poolIntF: InstancedBufferAttribute

  private readonly emberGeo: BufferGeometry
  private readonly emberMat: ShaderMaterial
  private readonly emberPoints: Points
  private readonly emberAnchor: BufferAttribute
  private readonly emberSeed: BufferAttribute

  private readonly frustum = new Frustum()
  private readonly viewProj = new Matrix4()
  private readonly bounds = new Sphere(new Vector3(), 8)
  private readonly lastCam = new Vector3(1e9, 0, 1e9)
  private readonly lastFocus = new Vector3(1e9, 0, 1e9)
  private readonly lastDir = new Vector3(0, 0, 1)
  private readonly curDir = new Vector3()
  private lastYear = Number.NaN
  private staticCoronaCount = 0
  private staticPoolCount = 0
  private activeEmberSources = 0

  constructor(
    city: GeneratedCity,
    heightAt: (x: number, z: number) => number,
    walkSurface: WalkSurfaceIndex,
  ) {
    this.group.name = 'TinyGlade_City_Night_Glow'
    this.walkSurface = walkSurface
    this.harvestEmitters(city, heightAt)

    // 1. Pooled hero dynamic PointLights (compiled once, intensity=0 by day -> zero recompile hitch)
    for (let i = 0; i < POINT_LIGHT_COUNT; i++) {
      const pt = new PointLight('#ffa43d', 0, 30, 1.75)
      pt.castShadow = false
      pt.position.set(0, -1000, 0)
      this.group.add(pt)
      this.pointLights.push(pt)
      this.lightSmoothPos.push(new Vector3(0, -1000, 0))
      this.lightTargetPos.push(new Vector3(0, -1000, 0))
    }

    // 2. Instanced camera-facing Tiny Glade soft two-tier glow coronas (leaves sceneTarget.a untouched!)
    const baseQuad = new PlaneGeometry(2, 2)
    this.coronaGeo = new InstancedBufferGeometry()
    this.coronaGeo.index = baseQuad.index
    this.coronaGeo.attributes.position = baseQuad.attributes.position
    this.coronaGeo.attributes.uv = baseQuad.attributes.uv
    this.coronaPosR = new InstancedBufferAttribute(new Float32Array(MAX_CORONAS * 4), 4)
    this.coronaColP = new InstancedBufferAttribute(new Float32Array(MAX_CORONAS * 4), 4)
    this.coronaIntF = new InstancedBufferAttribute(new Float32Array(MAX_CORONAS * 2), 2)
    this.coronaPosR.setUsage(DynamicDrawUsage)
    this.coronaColP.setUsage(DynamicDrawUsage)
    this.coronaIntF.setUsage(DynamicDrawUsage)
    this.coronaGeo.setAttribute('aPosR', this.coronaPosR)
    this.coronaGeo.setAttribute('aColP', this.coronaColP)
    this.coronaGeo.setAttribute('aIntF', this.coronaIntF)
    this.coronaGeo.instanceCount = 0

    this.coronaMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      uniforms: {
        uNight: cityUniforms.uNight,
        uTime: cityUniforms.uTime,
      },
      vertexShader: /* glsl */ `
        attribute vec4 aPosR;
        attribute vec4 aColP;
        attribute vec2 aIntF;
        uniform float uTime;
        uniform float uNight;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vStrength;
        void main() {
          vUv = uv * 2.0 - 1.0;
          float phase = aColP.w;
          float flick = 1.0 + aIntF.y * (0.65 * sin(uTime * 5.2 + phase) + 0.35 * sin(uTime * 11.4 + phase * 1.9));
          vec4 mvCenter = modelViewMatrix * vec4(aPosR.xyz, 1.0);
          float dist = max(1.0, -mvCenter.z);
          // Delicate jewel-like lantern corona: stays crisp from afar without bloating into fogballs
          float distGrow = clamp(1.0 + dist * 0.0018, 1.0, 1.55);
          float radius = aPosR.w * distGrow * (0.95 + 0.05 * flick);
          vec4 mvPos = mvCenter;
          mvPos.xy += position.xy * radius;
          // Slight camera-ward pull prevents corona quads from clipping inside lamp cages/braziers
          mvPos.z += min(0.35, radius * 0.25);
          float nightFade = smoothstep(0.08, 0.72, uNight);
          float farFade = 1.0 - smoothstep(420.0, 680.0, dist);
          vColor = aColP.rgb;
          vStrength = aIntF.x * flick * nightFade * farFade;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vStrength;
        void main() {
          float r2 = dot(vUv, vUv);
          if (r2 >= 1.0 || vStrength <= 0.002) discard;
          float edge = 1.0 - smoothstep(0.42, 1.0, r2);
          float core = exp(-r2 * 28.0) * 0.64;
          float halo = exp(-r2 * 4.8) * 0.18;
          vec3 col = mix(vColor, vec3(1.0, 0.90, 0.58), clamp(core * 0.52, 0.0, 0.52));
          float alpha = (core + halo) * edge * vStrength;
          gl_FragColor = vec4(col * (0.76 + core * 0.36), clamp(alpha, 0.0, 0.74));
        }
      `,
    })
    this.coronaMesh = new Mesh(this.coronaGeo, this.coronaMat)
    this.coronaMesh.frustumCulled = false
    this.coronaMesh.renderOrder = 6
    this.group.add(this.coronaMesh)

    // 3. Instanced slope-aligned warm golden ground light pools (soft additive spill onto paving/earth)
    const poolQuad = new PlaneGeometry(2, 2)
    poolQuad.rotateX(-Math.PI / 2)
    this.poolGeo = new InstancedBufferGeometry()
    this.poolGeo.index = poolQuad.index
    this.poolGeo.attributes.position = poolQuad.attributes.position
    this.poolGeo.attributes.uv = poolQuad.attributes.uv
    this.poolPosR = new InstancedBufferAttribute(new Float32Array(MAX_POOLS * 4), 4)
    this.poolNorm = new InstancedBufferAttribute(new Float32Array(MAX_POOLS * 3), 3)
    this.poolColP = new InstancedBufferAttribute(new Float32Array(MAX_POOLS * 4), 4)
    this.poolIntF = new InstancedBufferAttribute(new Float32Array(MAX_POOLS * 2), 2)
    this.poolPosR.setUsage(DynamicDrawUsage)
    this.poolNorm.setUsage(DynamicDrawUsage)
    this.poolColP.setUsage(DynamicDrawUsage)
    this.poolIntF.setUsage(DynamicDrawUsage)
    this.poolGeo.setAttribute('aPoolPosR', this.poolPosR)
    this.poolGeo.setAttribute('aPoolNorm', this.poolNorm)
    this.poolGeo.setAttribute('aPoolColP', this.poolColP)
    this.poolGeo.setAttribute('aPoolIntF', this.poolIntF)
    this.poolGeo.instanceCount = 0

    this.poolMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: DoubleSide,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      uniforms: {
        uNight: cityUniforms.uNight,
        uTime: cityUniforms.uTime,
      },
      vertexShader: /* glsl */ `
        attribute vec4 aPoolPosR;
        attribute vec3 aPoolNorm;
        attribute vec4 aPoolColP;
        attribute vec2 aPoolIntF;
        uniform float uTime;
        uniform float uNight;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vStrength;
        varying float vPhase;
        void main() {
          vUv = uv * 2.0 - 1.0;
          float phase = aPoolColP.w;
          vPhase = phase;
          float flick = 1.0 + aPoolIntF.y * (0.65 * sin(uTime * 4.9 + phase) + 0.35 * sin(uTime * 10.6 + phase * 1.7));
          vec3 n = normalize(aPoolNorm);
          vec3 refX = abs(n.x) < 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
          vec3 tX = normalize(cross(n, refX));
          vec3 tZ = cross(tX, n);
          float rad = aPoolPosR.w * (0.97 + 0.03 * flick);
          vec3 wp = aPoolPosR.xyz + n * 0.16 + (tX * position.x + tZ * position.z) * rad;
          vec4 mv = modelViewMatrix * vec4(wp, 1.0);
          float dist = max(1.0, -mv.z);
          float nightFade = smoothstep(0.10, 0.74, uNight);
          float farFade = 1.0 - smoothstep(260.0, 460.0, dist);
          vColor = aPoolColP.rgb;
          vStrength = aPoolIntF.x * flick * nightFade * farFade;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vStrength;
        varying float vPhase;
        void main() {
          float r2 = dot(vUv, vUv);
          if (r2 >= 1.0 || vStrength <= 0.002) discard;
          float r = sqrt(r2);
          // Organic angular softness so pools read as painterly spilled lamplight, never geometric discs
          float ang = atan(vUv.y, vUv.x);
          float softWave = 0.92 + 0.08 * sin(ang * 3.0 + vPhase) * cos(ang * 2.0 - vPhase * 0.7);
          float radial = exp(-r2 * 3.3) * smoothstep(1.0, 0.12, r) * softWave;
          vec3 outerWarm = vColor * vec3(0.94, 0.58, 0.28);
          vec3 col = mix(outerWarm, vColor * vec3(1.05, 0.86, 0.54), exp(-r2 * 4.4));
          float alpha = radial * vStrength * 0.24;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.40));
        }
      `,
    })
    this.poolMesh = new Mesh(this.poolGeo, this.poolMat)
    this.poolMesh.frustumCulled = false
    this.poolMesh.renderOrder = 4
    this.group.add(this.poolMesh)

    // 4. Rising warm hearth & brazier embers (delicate amber sparks above active fires)
    this.emberGeo = new BufferGeometry()
    this.emberAnchor = new BufferAttribute(new Float32Array(MAX_EMBERS * 3), 3)
    this.emberSeed = new BufferAttribute(new Float32Array(MAX_EMBERS * 3), 3)
    this.emberAnchor.setUsage(DynamicDrawUsage)
    const dummyPos = new Float32Array(MAX_EMBERS * 3)
    for (let i = 0; i < MAX_EMBERS; i++) {
      this.emberSeed.setXYZ(
        i,
        ((i * 0.6180339) % 1),
        0.55 + ((i * 0.381966) % 1) * 0.85,
        ((i * 0.754877) % 1) * Math.PI * 2,
      )
    }
    this.emberGeo.setAttribute('position', new BufferAttribute(dummyPos, 3))
    this.emberGeo.setAttribute('aAnchor', this.emberAnchor)
    this.emberGeo.setAttribute('aSeed', this.emberSeed)
    this.emberGeo.setDrawRange(0, 0)

    this.emberMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      uniforms: {
        uNight: cityUniforms.uNight,
        uTime: cityUniforms.uTime,
      },
      vertexShader: /* glsl */ `
        attribute vec3 aAnchor;
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uNight;
        varying float vAlpha;
        void main() {
          float life = fract(aSeed.x + uTime * (0.16 * aSeed.y));
          float swirl = aSeed.z + life * 4.5;
          float spread = (0.14 + life * 0.58);
          vec3 wp = aAnchor + vec3(
            cos(swirl) * spread,
            0.12 + life * 3.1 * aSeed.y,
            sin(swirl) * spread
          );
          vec4 mv = modelViewMatrix * vec4(wp, 1.0);
          float dist = max(1.0, -mv.z);
          float fade = sin(life * 3.14159265) * smoothstep(0.18, 0.75, uNight) * (1.0 - smoothstep(95.0, 170.0, dist));
          vAlpha = fade * (0.65 + 0.35 * sin(uTime * 11.0 + aSeed.z * 5.0));
          gl_PointSize = clamp((30.0 * (1.0 - life * 0.45)) / max(1.0, dist * 0.55), 1.4, 5.2);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d >= 0.5 || vAlpha <= 0.01) discard;
          float g = 1.0 - smoothstep(0.05, 0.5, d);
          vec3 col = mix(vec3(1.0, 0.52, 0.14), vec3(1.0, 0.88, 0.52), g);
          gl_FragColor = vec4(col * 1.35, g * vAlpha * 0.85);
        }
      `,
    })
    this.emberPoints = new Points(this.emberGeo, this.emberMat)
    this.emberPoints.frustumCulled = false
    this.emberPoints.renderOrder = 7
    this.group.add(this.emberPoints)

    // Hide all glow meshes until night falls
    this.coronaMesh.visible = false
    this.poolMesh.visible = false
    this.emberPoints.visible = false
  }

  private sampleGroundAndNormal(x: number, z: number, year: number, heightAt: (x: number, z: number) => number): [number, number, number, number] {
    const gy = this.walkSurface.heightAt(x, z, year)
    const baseY = Number.isFinite(gy) ? gy : heightAt(x, z)
    const eps = 1.1
    const hx0 = this.walkSurface.heightAt(x - eps, z, year)
    const hx1 = this.walkSurface.heightAt(x + eps, z, year)
    const hz0 = this.walkSurface.heightAt(x, z - eps, year)
    const hz1 = this.walkSurface.heightAt(x, z + eps, year)
    let sx = (hx1 - hx0) / (2 * eps)
    let sz = (hz1 - hz0) / (2 * eps)
    // Clamp extreme step discontinuities (stairs, podium edges) so pools sit cleanly flat
    if (!Number.isFinite(sx) || Math.abs(sx) > 0.42) sx = 0
    if (!Number.isFinite(sz) || Math.abs(sz) > 0.42) sz = 0
    const len = Math.hypot(-sx, 1, -sz) || 1
    return [baseY, -sx / len, 1 / len, -sz / len]
  }

  private addEmitter(
    e: Omit<NightEmitter, 'nx' | 'ny' | 'nz'>,
    occupied: Map<number, NightEmitter[]>,
    minDist: number,
    heightAt: (x: number, z: number) => number,
    midYear: number,
  ): boolean {
    if (minDist > 0) {
      const cx = Math.floor(e.x / 12)
      const cz = Math.floor(e.z / 12)
      const minD2 = minDist * minDist
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const bucket = occupied.get(cellKey(cx + dx, cz + dz))
          if (!bucket) continue
          for (let i = 0; i < bucket.length; i++) {
            const other = bucket[i]
            // Only conflict if lifetimes overlap
            if (other.to <= e.from || other.from >= e.to) continue
            const ox = other.x - e.x
            const oz = other.z - e.z
            if (ox * ox + oz * oz < minD2) return false
          }
        }
      }
    }
    const [gy, nx, ny, nz] = this.sampleGroundAndNormal(e.x, e.z, midYear, heightAt)
    const groundY = Number.isFinite(e.groundY) ? Math.max(gy, e.groundY) : gy
    const full: NightEmitter = {
      ...e,
      groundY,
      y: Math.max(groundY + 0.65, e.y),
      nx,
      ny,
      nz,
    }
    const idx = this.emitters.length
    this.emitters.push(full)

    const gx = Math.floor(full.x / CELL_SIZE)
    const gz = Math.floor(full.z / CELL_SIZE)
    const gKey = cellKey(gx, gz)
    let cell = this.grid.get(gKey)
    if (!cell) {
      cell = []
      this.grid.set(gKey, cell)
    }
    cell.push(idx)

    const ocKey = cellKey(Math.floor(full.x / 12), Math.floor(full.z / 12))
    let oc = occupied.get(ocKey)
    if (!oc) {
      oc = []
      occupied.set(ocKey, oc)
    }
    oc.push(full)
    return true
  }

  private harvestEmitters(city: GeneratedCity, heightAt: (x: number, z: number) => number) {
    const occupied = new Map<number, NightEmitter[]>()
    const midYear = Math.round((city.window[0] + city.window[1]) * 0.5)
    const eraFrom = city.window[0]
    const eraTo = city.window[1]

    // 1. Baked light-emitting city props (braziers, Roman lamp posts, ovens, forges, shrines, taverns)
    for (const { kind, data } of city.props) {
      const spec = PROP_GLOW_SPECS[kind]
      if (!spec) continue
      const n = data.length / 7
      for (let i = 0; i < n; i++) {
        const o = i * 7
        const x = data[o]
        const y = data[o + 1]
        const z = data[o + 2]
        const sc = data[o + 3] || 1
        const from = data[o + 5]
        const to = data[o + 6]
        if (to <= from) continue
        const h = hash2D(x, z, 11)
        const tintShift = 0.94 + h * 0.12
        this.addEmitter(
          {
            x,
            y: y + spec.yOffset * sc,
            z,
            groundY: y,
            haloR: spec.haloR * Math.min(1.25, Math.max(0.8, sc)),
            poolR: spec.poolR * Math.min(1.2, Math.max(0.82, sc)),
            r: spec.color[0],
            g: Math.min(1, spec.color[1] * tintShift),
            b: spec.color[2],
            intensity: spec.intensity * (0.90 + h * 0.20),
            flicker: spec.flicker,
            phase: h * Math.PI * 20,
            from,
            to,
            priority: spec.priority,
            embers: spec.embers,
          },
          occupied,
          3.2,
          heightAt,
          Math.max(from, Math.min(to - 1, midYear)),
        )
      }
    }

    // 2. Standing civic monuments, temples, basilica colonnades, shrines & gates (never ruined sites!)
    for (const s of city.sites) {
      if (!ARCHITECTURAL_LIGHT_SITES.has(s.type)) continue
      const intactTo = s.ruin !== undefined ? Math.min(s.to, s.ruin) : s.to
      if (intactTo <= s.from) continue
      const cosR = Math.cos(s.rot)
      const sinR = Math.sin(s.rot)
      const toWorld = (u: number, v: number): [number, number] => [
        s.x + u * cosR - v * sinR,
        s.z + u * sinR + v * cosR,
      ]
      const siteMid = Math.max(s.from, Math.min(intactTo - 1, midYear))
      const anchors: { x: number; z: number; yOff: number; haloR: number; poolR: number; embers: boolean }[] = []

      if (s.type === 'shrine' || s.type === 'altar') {
        const off = Math.max(2.6, Math.min(6.0, Math.max(s.L, s.W) * 0.48 + 1.4))
        const [ax, az] = toWorld(off, 0)
        anchors.push({ x: ax, z: az, yOff: 1.45, haloR: 0.68, poolR: 5.8, embers: true })
        if (Math.max(s.L, s.W) >= 8) {
          const [bx, bz] = toWorld(-off, 0)
          anchors.push({ x: bx, z: bz, yOff: 1.45, haloR: 0.64, poolR: 5.4, embers: true })
        }
      } else if (s.type === 'basilica' || s.type === 'portico' || s.type === 'colonnade') {
        // Warm arcade & colonnade bay lanterns tucked inside the front arches (like Tiny Glade's night arcade!)
        const bays = Math.min(4, Math.max(2, Math.floor(s.L / 18)))
        const frontV = s.W * 0.5 + 0.65
        for (let b = 0; b < bays; b++) {
          const frac = bays === 1 ? 0 : (b / (bays - 1) - 0.5) * 0.68
          const [ax, az] = toWorld(frac * s.L, frontV)
          anchors.push({ x: ax, z: az, yOff: 2.2, haloR: 0.48, poolR: 5.2, embers: false })
        }
      } else if (s.type === 'arch' || s.type === 'triumphal_arch' || s.type === 'gate') {
        const span = Math.max(3.4, Math.min(7.5, s.W * 0.45 + 1.2))
        for (const side of [-1, 1]) {
          const [ax, az] = toWorld(0, side * span)
          anchors.push({ x: ax, z: az, yOff: 2.4, haloR: 0.70, poolR: 6.2, embers: true })
        }
      } else if (s.type === 'forum' || s.type === 'market') {
        // Warm perimeter braziers framing open civic fora without flooding the center
        const halfL = Math.min(34, s.L * 0.36)
        const halfW = Math.min(24, s.W * 0.36)
        const pts: [number, number][] = [
          toWorld(-halfL, halfW),
          toWorld(halfL, halfW),
          toWorld(-halfL, -halfW),
          toWorld(halfL, -halfW),
        ]
        for (const [ax, az] of pts) {
          anchors.push({ x: ax, z: az, yOff: 1.55, haloR: 0.72, poolR: 6.4, embers: true })
        }
      } else {
        // Temples, Curia, civic halls, churches, palaces, baths: paired porch entrance lights
        const frontU = s.L * 0.5 + 2.2
        const flank = Math.max(2.8, Math.min(6.8, s.W * 0.34))
        for (const side of [-1, 1]) {
          const [ax, az] = toWorld(frontU, side * flank)
          anchors.push({ x: ax, z: az, yOff: 1.75, haloR: 0.72, poolR: 6.4, embers: s.type === 'temple' || s.type === 'round_temple' })
        }
      }

      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i]
        if (city.wetAt([a.x, a.z])) continue
        const h = hash2D(a.x, a.z, 29 + i)
        const gy = this.walkSurface.heightAt(a.x, a.z, siteMid)
        const baseY = Number.isFinite(gy) ? gy : heightAt(a.x, a.z)
        this.addEmitter(
          {
            x: a.x,
            y: baseY + a.yOff,
            z: a.z,
            groundY: baseY,
            haloR: a.haloR,
            poolR: a.poolR,
            r: 1.0,
            g: a.embers ? 0.58 + h * 0.08 : 0.70 + h * 0.08,
            b: a.embers ? 0.19 : 0.28,
            intensity: 1.12,
            flicker: a.embers ? 0.16 : 0.09,
            phase: h * Math.PI * 20,
            from: s.from,
            to: intactTo,
            priority: 3,
            embers: a.embers,
          },
          occupied,
          8.5,
          heightAt,
          siteMid,
        )
      }
    }

    // 3. Era-faithful hearth doorways, communal village fires, medieval lane lanterns & taberna thresholds
    const isPrehistoric = city.era.culture === 'prehistoric'
    const isMedieval = city.era.culture === 'medieval'
    const lots = city.lots.f
    const lotCount = lots.length / 8
    for (let i = 0; i < lotCount; i++) {
      const o = i * 8
      const lx = lots[o]
      const lz = lots[o + 1]
      const rot = lots[o + 2]
      const w = lots[o + 3]
      const d = lots[o + 4]
      const from = lots[o + 5]
      const to = lots[o + 6]
      if (to <= from) continue
      const trade = city.lots.trade[i] ?? ''
      const roll = hash2D(lx, lz, 73)

      let keep = false
      let minSpace = 14
      let yOff = 2.35
      let haloR = 1.45
      let poolR = 5.4
      let col: [number, number, number] = [1.0, 0.68, 0.25]
      let embers = false
      let intensity = 0.92

      if (isPrehistoric) {
        // Iron Age Palatine village: warm golden hearth light spilling out of hut doors
        keep = roll < 0.62
        minSpace = 7.2
        yOff = 0.92
        haloR = 0.72
        poolR = 5.6
        col = [1.0, 0.58, 0.18]
        embers = roll < 0.26
        intensity = 1.24
      } else if (isMedieval) {
        // Medieval Rome (post-classical, after Roman lamp posts expired): lane & bottega doorway lanterns
        const chance = trade ? 0.34 : 0.14
        keep = roll < chance
        minSpace = 13.5
        yOff = 2.45
        haloR = 0.58
        poolR = 5.0
        col = trade ? [1.0, 0.64, 0.22] : [1.0, 0.70, 0.28]
        embers = trade === 'fornaio' || trade === 'fabbro'
        intensity = trade ? 0.92 : 0.80
      } else {
        // Classical / Imperial Rome: warm doorway glow spilling from open tabernae/inns onto side lanes
        if (!trade) continue
        keep = roll < 0.24
        minSpace = 12.5
        yOff = 2.2
        haloR = 0.48
        poolR = 4.6
        col = [1.0, 0.67, 0.24]
        intensity = 0.82
      }

      if (!keep) continue
      // Step just outside the lot's front face (Iron Age huts always open toward local +Z street face)
      const outDist = Math.max(w, d) * 0.42 + 0.95
      const sideSign = isPrehistoric ? 1 : (hash2D(lx, lz, 97) < 0.5 ? 1 : -1)
      const px = lx - Math.sin(rot) * outDist * sideSign
      const pz = lz + Math.cos(rot) * outDist * sideSign
      if (city.wetAt([px, pz])) continue
      const lotMid = Math.max(from, Math.min(to - 1, midYear))
      const gy = this.walkSurface.heightAt(px, pz, lotMid)
      const baseY = Number.isFinite(gy) ? gy : heightAt(px, pz)
      this.addEmitter(
        {
          x: px,
          y: baseY + yOff,
          z: pz,
          groundY: baseY,
          haloR,
          poolR,
          r: col[0],
          g: col[1],
          b: col[2],
          intensity,
          flicker: embers ? 0.19 : 0.10,
          phase: roll * Math.PI * 20,
          from,
          to,
          priority: isPrehistoric || isMedieval ? 2 : 1,
          embers,
        },
        occupied,
        minSpace,
        heightAt,
        lotMid,
      )
    }

    // 4. Iron Age communal yard campfires placed right in village clearings beside hut clusters
    //    (independent of city.smoke so prehistoric eras always glow warmly with real yard fires!)
    if (isPrehistoric && lotCount > 0) {
      for (let i = 0; i < lotCount; i++) {
        const o = i * 8
        const lx = lots[o]
        const lz = lots[o + 1]
        const rot = lots[o + 2]
        const w = lots[o + 3]
        const d = lots[o + 4]
        const from = lots[o + 5]
        const to = lots[o + 6]
        if (to <= from) continue
        const h = hash2D(lx, lz, 151)
        if (h > 0.24) continue
        const outR = Math.max(w, d) * 0.58 + 2.6 + h * 1.8
        const ang = rot + (h - 0.12) * 5.2
        const fx = lx + Math.cos(ang) * outR
        const fz = lz + Math.sin(ang) * outR
        if (city.wetAt([fx, fz])) continue
        const gy = heightAt(fx, fz)
        this.addEmitter(
          {
            x: fx,
            y: gy + 0.85,
            z: fz,
            groundY: gy,
            haloR: 1.05,
            poolR: 7.4,
            r: 1.0,
            g: 0.56,
            b: 0.17,
            intensity: 1.38,
            flicker: 0.24,
            phase: h * Math.PI * 20,
            from: Math.max(eraFrom, from),
            to: Math.min(eraTo, to),
            priority: 3,
            embers: true,
          },
          occupied,
          16.5,
          heightAt,
          midYear,
        )
      }
    }
  }

  /**
   * Update dynamic PointLights, visible coronas, warm ground pools, and rising embers.
   * Zero work during daytime (`uNight <= 0.01`).
   */
  update(
    dt: number,
    year: number,
    camera: Camera,
    focus: Vector3,
    carriedLanterns: { data: Float32Array; count: number },
  ) {
    const night = cityUniforms.uNight.value
    const active = night > 0.01
    this.coronaMesh.visible = active
    this.poolMesh.visible = active
    this.emberPoints.visible = active
    if (!active) {
      for (let i = 0; i < this.pointLights.length; i++) {
        this.pointLights[i].intensity = 0
      }
      return
    }

    const nightAmt = Math.max(0, Math.min(1, (night - 0.06) / 0.72))
    const camPos = camera.position
    camera.getWorldDirection(this.curDir)
    const yr = Math.round(year)
    const camMoved =
      Math.hypot(camPos.x - this.lastCam.x, camPos.z - this.lastCam.z) > 6 ||
      Math.abs(camPos.y - this.lastCam.y) > 6 ||
      Math.hypot(focus.x - this.lastFocus.x, focus.z - this.lastFocus.z) > 5 ||
      this.curDir.distanceToSquared(this.lastDir) > 0.004 ||
      yr !== this.lastYear

    const snapLights = dt <= 0 || Math.hypot(focus.x - this.lastFocus.x, focus.z - this.lastFocus.z) > 38

    if (camMoved) {
      this.lastCam.copy(camPos)
      this.lastFocus.copy(focus)
      this.lastDir.copy(this.curDir)
      this.lastYear = yr

      this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.frustum.setFromProjectionMatrix(this.viewProj)

      const coronaReach = Math.min(680, 420 + Math.max(0, camPos.y) * 0.75)
      const poolReach = Math.min(460, 290 + Math.max(0, camPos.y) * 0.55)
      const coronaReach2 = coronaReach * coronaReach
      const poolReach2 = poolReach * poolReach
      const lightReach2 = 110 * 110

      const minCx = Math.floor((camPos.x - coronaReach) / CELL_SIZE)
      const maxCx = Math.floor((camPos.x + coronaReach) / CELL_SIZE)
      const minCz = Math.floor((camPos.z - coronaReach) / CELL_SIZE)
      const maxCz = Math.floor((camPos.z + coronaReach) / CELL_SIZE)

      let cCount = 0
      let pCount = 0
      const heroCandidates: { emitter: NightEmitter; score: number }[] = []
      const emberCandidates: { emitter: NightEmitter; d2: number }[] = []

      const maxStaticCoronas = MAX_CORONAS - 256
      const maxStaticPools = MAX_POOLS - 256

      for (let cz = minCz; cz <= maxCz; cz++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const bucket = this.grid.get(cellKey(cx, cz))
          if (!bucket) continue
          for (let b = 0; b < bucket.length; b++) {
            const e = this.emitters[bucket[b]]
            if (yr < e.from || yr >= e.to) continue
            const dx = e.x - camPos.x
            const dz = e.z - camPos.z
            const d2 = dx * dx + dz * dz
            if (d2 > coronaReach2) continue
            this.bounds.center.set(e.x, e.y, e.z)
            this.bounds.radius = Math.max(e.poolR, e.haloR) + 1.5
            if (!this.frustum.intersectsSphere(this.bounds)) continue

            if (cCount < maxStaticCoronas) {
              this.coronaPosR.setXYZW(cCount, e.x, e.y, e.z, e.haloR)
              this.coronaColP.setXYZW(cCount, e.r, e.g, e.b, e.phase)
              this.coronaIntF.setXY(cCount, e.intensity, e.flicker)
              cCount++
            }
            if (d2 <= poolReach2 && pCount < maxStaticPools) {
              this.poolPosR.setXYZW(pCount, e.x, e.groundY, e.z, e.poolR)
              this.poolNorm.setXYZ(pCount, e.nx, e.ny, e.nz)
              this.poolColP.setXYZW(pCount, e.r, e.g, e.b, e.phase)
              this.poolIntF.setXY(pCount, e.intensity, e.flicker)
              pCount++
            }

            // Hero dynamic PointLights centered around camera focus (or foreground midpoint in close walk views!)
            const nearWalk = camPos.distanceTo(focus) < 60
            const ax = nearWalk ? (focus.x + camPos.x) * 0.5 : focus.x
            const az = nearWalk ? (focus.z + camPos.z) * 0.5 : focus.z
            const fx = e.x - ax
            const fz = e.z - az
            const fd2 = fx * fx + fz * fz
            if (fd2 <= lightReach2) {
              const score = Math.sqrt(fd2) - e.priority * 6.5
              heroCandidates.push({ emitter: e, score })
            }
            if (e.embers && fd2 <= 130 * 130) {
              emberCandidates.push({ emitter: e, d2: fd2 })
            }
          }
        }
      }

      this.staticCoronaCount = cCount
      this.staticPoolCount = pCount

      // Pick up to POINT_LIGHT_COUNT well-spaced hero PointLights near the focus target
      heroCandidates.sort((a, b) => a.score - b.score)
      let picked = 0
      const minSep2 = 9.5 * 9.5
      for (let i = 0; i < heroCandidates.length && picked < POINT_LIGHT_COUNT; i++) {
        const e = heroCandidates[i].emitter
        let tooClose = false
        for (let k = 0; k < picked; k++) {
          const tp = this.lightTargetPos[k]
          const ox = tp.x - e.x
          const oz = tp.z - e.z
          if (ox * ox + oz * oz < minSep2) {
            tooClose = true
            break
          }
        }
        if (tooClose) continue
        this.lightTargetPos[picked].set(e.x, Math.max(e.groundY + 1.45, e.y + 0.35), e.z)
        this.lightTargetInt[picked] = e.intensity
        this.lightTargetEmber[picked] = e.embers ? 1 : 0
        this.lightTargetPhase[picked] = e.phase
        picked++
      }
      for (let k = picked; k < POINT_LIGHT_COUNT; k++) {
        this.lightTargetInt[k] = 0
      }

      // Bind rising embers to the closest active fire/brazier sources
      emberCandidates.sort((a, b) => a.d2 - b.d2)
      const emberSources = Math.min(28, emberCandidates.length)
      this.activeEmberSources = emberSources
      if (emberSources > 0) {
        const perSource = Math.max(1, Math.floor(MAX_EMBERS / emberSources))
        let ei = 0
        for (let s = 0; s < emberSources && ei < MAX_EMBERS; s++) {
          const e = emberCandidates[s].emitter
          for (let k = 0; k < perSource && ei < MAX_EMBERS; k++) {
            this.emberAnchor.setXYZ(ei, e.x, e.y - 0.12, e.z)
            ei++
          }
        }
        this.emberAnchor.needsUpdate = true
        this.emberGeo.setDrawRange(0, ei)
      } else {
        this.emberGeo.setDrawRange(0, 0)
      }
    }

    // Append live selective carried NPC lanterns (delicate corona at hand + spatially deduplicated ground pool
    // so even when 2–3 watchmen/walkers pass nearby, additive pools never stack into white blowout)
    let totalCoronas = this.staticCoronaCount
    let totalPools = this.staticPoolCount
    const lanData = carriedLanterns.data
    const lanCount = carriedLanterns.count
    const emittedPoolX: number[] = []
    const emittedPoolZ: number[] = []
    for (let i = 0; i < lanCount; i++) {
      const o = i * 5
      const lx = lanData[o]
      const ly = lanData[o + 1]
      const lz = lanData[o + 2]
      const footY = lanData[o + 3]
      const sc = lanData[o + 4]
      const phase = ((i * 2.39996) % 6.28318) + (lx * 0.17 + lz * 0.13)
      let nearbyPool = false
      for (let j = 0; j < emittedPoolX.length; j++) {
        const dx = emittedPoolX[j] - lx
        const dz = emittedPoolZ[j] - lz
        if (dx * dx + dz * dz < 28.0) {
          nearbyPool = true
          break
        }
      }
      if (totalCoronas < MAX_CORONAS) {
        this.coronaPosR.setXYZW(totalCoronas, lx, ly, lz, (nearbyPool ? 0.28 : 0.42) * sc)
        this.coronaColP.setXYZW(totalCoronas, 1.0, 0.72, 0.26, phase)
        this.coronaIntF.setXY(totalCoronas, nearbyPool ? 0.52 : 0.72, 0.12)
        totalCoronas++
      }
      if (!nearbyPool && totalPools < MAX_POOLS) {
        emittedPoolX.push(lx)
        emittedPoolZ.push(lz)
        this.poolPosR.setXYZW(totalPools, lx, footY, lz, 2.75 * sc)
        this.poolNorm.setXYZ(totalPools, 0, 1, 0)
        this.poolColP.setXYZW(totalPools, 1.0, 0.70, 0.24, phase)
        this.poolIntF.setXY(totalPools, 0.62, 0.11)
        totalPools++
      }
    }

    this.coronaGeo.instanceCount = totalCoronas
    if (totalCoronas > 0 && (camMoved || lanCount > 0)) {
      this.coronaPosR.clearUpdateRanges()
      this.coronaPosR.addUpdateRange(0, totalCoronas * 4)
      this.coronaPosR.needsUpdate = true
      this.coronaColP.clearUpdateRanges()
      this.coronaColP.addUpdateRange(0, totalCoronas * 4)
      this.coronaColP.needsUpdate = true
      this.coronaIntF.clearUpdateRanges()
      this.coronaIntF.addUpdateRange(0, totalCoronas * 2)
      this.coronaIntF.needsUpdate = true
    }

    this.poolGeo.instanceCount = totalPools
    if (totalPools > 0 && (camMoved || lanCount > 0)) {
      this.poolPosR.clearUpdateRanges()
      this.poolPosR.addUpdateRange(0, totalPools * 4)
      this.poolPosR.needsUpdate = true
      this.poolNorm.clearUpdateRanges()
      this.poolNorm.addUpdateRange(0, totalPools * 3)
      this.poolNorm.needsUpdate = true
      this.poolColP.clearUpdateRanges()
      this.poolColP.addUpdateRange(0, totalPools * 4)
      this.poolColP.needsUpdate = true
      this.poolIntF.clearUpdateRanges()
      this.poolIntF.addUpdateRange(0, totalPools * 2)
      this.poolIntF.needsUpdate = true
    }

    // Smoothly animate hero dynamic PointLights (snapping cleanly on jumps or frozen review frames)
    const t = cityUniforms.uTime.value
    const ease = snapLights ? 1 : Math.min(1, dt * 6.5)
    for (let i = 0; i < POINT_LIGHT_COUNT; i++) {
      const targetInt = this.lightTargetInt[i]
      if (snapLights || this.lightSmoothInt[i] < 0.01) {
        this.lightSmoothPos[i].copy(this.lightTargetPos[i])
      } else {
        this.lightSmoothPos[i].lerp(this.lightTargetPos[i], ease)
      }
      this.lightSmoothInt[i] += (targetInt - this.lightSmoothInt[i]) * ease
      const pt = this.pointLights[i]
      pt.position.copy(this.lightSmoothPos[i])
      const ph = this.lightTargetPhase[i]
      const flick = 0.92 + 0.08 * Math.sin(t * 4.6 + ph) + 0.04 * Math.sin(t * 9.8 + ph * 1.7)
      this.pointLightScratch.copy(this.pointLightBaseColor).lerp(this.pointLightEmberColor, this.lightTargetEmber[i])
      pt.color.copy(this.pointLightScratch)
      // Calibrated for Three.js physical decay=1.75 & night exposure ~2.28: rich warm pools on walls & stone!
      pt.intensity = this.lightSmoothInt[i] * nightAmt * 23.0 * flick
    }

    if (this.activeEmberSources === 0) {
      this.emberPoints.visible = false
    }
  }

  dispose() {
    this.coronaGeo.dispose()
    this.coronaMat.dispose()
    this.poolGeo.dispose()
    this.poolMat.dispose()
    this.emberGeo.dispose()
    this.emberMat.dispose()
    this.group.clear()
  }
}
