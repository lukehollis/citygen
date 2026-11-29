// The sky, after the Ancient Empire pack's: a gradient dome from deep blue overhead to a bright, pale
// horizon with a warm glow toward a low sun, stars at night, and a ring of flat-bottomed faceted
// cumulus drifting round the horizon. The fog takes the horizon's color, so distant land melts into it.
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, Group, Mesh, MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SphereGeometry, SrcAlphaFactor, Vector3, ZeroFactor,
} from 'three'
import { makeRng } from './rng'

export interface SkyState {
  /** 0 night .. 1 full day */
  day: number
  /** direction toward the sun */
  sun: Vector3
}

// Apollo's blues: the zenith a deep blue that comes well down the sky, the horizon a pale aqua that the fog shares
// (the horizon a light blue, never near-white: a pale haze with clouds reads as glare)
const ZENITH_DAY = new Color('#3c6f9f'), MID_DAY = new Color('#5fa3c6'), HORIZON_DAY = new Color('#8cc7d4')
const ZENITH_NIGHT = new Color('#060b1c'), HORIZON_NIGHT = new Color('#1e2640')
const GLOW = new Color('#f2b48a')

/** the color the sky has at the horizon away from the sun: the fog's color */
export function horizonColor(s: SkyState, out = new Color()): Color {
  out.copy(HORIZON_NIGHT).lerp(HORIZON_DAY, s.day)
  // warmer through the golden afternoon and at dawn/dusk
  const low = Math.max(0, 1 - Math.abs(s.sun.y) * 1.65) * Math.min(1, s.day * 2)
  return out.lerp(GLOW, low * 0.34)
}

export function makeSkyDome(radius = 24000): Mesh {
  const mat = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: {
      uDay: { value: 1 }, uSun: { value: new Vector3(0, 1, 0) },
      uZenithDay: { value: ZENITH_DAY }, uMidDay: { value: MID_DAY }, uHorizonDay: { value: HORIZON_DAY },
      uZenithNight: { value: ZENITH_NIGHT }, uHorizonNight: { value: HORIZON_NIGHT }, uGlow: { value: GLOW },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform float uDay; uniform vec3 uSun;
      uniform vec3 uZenithDay, uMidDay, uHorizonDay, uZenithNight, uHorizonNight, uGlow;
      varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        float t = clamp(h, 0.0, 1.0);
        vec3 day = mix(uHorizonDay, uMidDay, smoothstep(0.0, 0.12, t));
        day = mix(day, uZenithDay, clamp(pow(t, 0.33) * 1.1 - 0.25, 0.0, 1.0));
        // a faint lighter band along the horizon
        day = mix(day, vec3(0.72, 0.86, 0.88), (1.0 - smoothstep(0.0, 0.04, abs(h))) * 0.3);
        vec3 night = mix(uHorizonNight, uZenithNight, smoothstep(0.0, 0.5, t));
        vec3 c = mix(night, day, uDay);
        // the sun's glow, warm when it is low
        float s = max(0.0, dot(d, normalize(uSun)));
        float low = 1.0 - clamp(abs(uSun.y) * 3.5, 0.0, 1.0);
        c += uGlow * pow(s, 12.0) * (0.12 + 0.3 * low) * smoothstep(-0.1, 0.1, uSun.y + 0.1);
        c += vec3(1.0, 0.95, 0.85) * smoothstep(0.9993, 0.9997, s) * step(0.0, uSun.y);
        // stars
        if (uDay < 0.35 && d.y > 0.0) {
          vec3 q = floor(d * 400.0);
          float st = step(0.9975, hash(q));
          c += vec3(st) * (0.35 - uDay) * 2.0;
        }
        // below the horizon, the haze
        if (d.y < 0.0) c = mix(c, mix(uHorizonNight, uHorizonDay, uDay), clamp(-d.y * 8.0, 0.0, 1.0));
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  const m = new Mesh(new SphereGeometry(radius, 32, 16), mat)
  m.frustumCulled = false
  m.renderOrder = -10
  return m
}

export function updateSky(dome: Mesh, s: SkyState) {
  const u = (dome.material as ShaderMaterial).uniforms
  u['uDay'].value = s.day
  ;(u['uSun'].value as Vector3).copy(s.sun)
}

// --- distant hills ------------------------------------------------------------------------------------

const HILL_DAY = ['#6f8f91', '#8da7a5', '#acbfba'].map((c) => new Color(c))
const HILL_NIGHT = ['#172536', '#223247', '#304158'].map((c) => new Color(c))

function hillGeometry(radius: number, height: number, seed: number, layer: number): BufferGeometry {
  const rng = makeRng(seed + layer * 101)
  const phases = Array.from({ length: 7 }, () => rng() * Math.PI * 2)
  const frequencies = [2, 3, 5, 8, 13, 21, 34]
  const amplitudes = [0.34, 0.25, 0.18, 0.11, 0.07, 0.035, 0.015]
  const segments = 320
  const positions = new Float32Array((segments + 1) * 2 * 3)
  const uvs = new Float32Array((segments + 1) * 2 * 2)
  const indices: number[] = []
  const bottom = -height * 2.5

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2
    let ridge = 0.58
    for (let k = 0; k < frequencies.length; k++) {
      ridge += Math.sin(a * frequencies[k] + phases[k]) * amplitudes[k]
    }
    const x = Math.cos(a) * radius, z = Math.sin(a) * radius
    const top = height * ridge + height * 0.12 * layer
    positions.set([x, bottom, z, x, top, z], i * 6)
    uvs.set([i / segments, 0, i / segments, 1], i * 4)
    if (i < segments) {
      const v = i * 2
      indices.push(v, v + 1, v + 3, v, v + 3, v + 2)
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

/**
 * Three seamless 2.5D gouache ridgelines. `radius` is the outer ring distance; all dimensions scale with it.
 * Add the returned group beside the sky dome and call `updateDistantHills` with the same sky state and focus.
 */
export function makeDistantHills(radius = 6000, seed = 43): Group {
  const group = new Group()
  group.name = 'TinyGlade_Distant_Hills'
  const distances = [0.64, 0.81, 1]
  for (let layer = 0; layer < 3; layer++) {
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, side: DoubleSide, fog: false,
      blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: OneFactor, blendDstAlpha: ZeroFactor,
      uniforms: {
        uColor: { value: HILL_DAY[layer].clone() },
        uOpacity: { value: 0.25 },
      },
      vertexShader: /* glsl */`
        varying float vElevation;
        void main() {
          vElevation = uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vElevation;
        void main() {
          vec3 color = uColor * mix(0.94, 1.035, smoothstep(0.0, 1.0, vElevation));
          gl_FragColor = vec4(color, uOpacity);
        }`,
    })
    const mesh = new Mesh(hillGeometry(radius * distances[layer], radius * (0.036 + layer * 0.007), seed, layer), material)
    mesh.name = `Distant_Hills_${layer + 1}`
    mesh.renderOrder = -4 + (2 - layer) * 0.01
    group.add(mesh)
  }
  return group
}

export function updateDistantHills(group: Group, s: SkyState, focus?: Vector3) {
  if (focus) {
    group.position.x = focus.x
    group.position.z = focus.z
  }
  const horizon = horizonColor(s)
  const warmth = Math.max(0, 1 - Math.abs(s.sun.y) * 3.5) * Math.min(1, s.day * 2)
  for (let i = 0; i < group.children.length; i++) {
    const mesh = group.children[i] as Mesh
    const material = mesh.material as ShaderMaterial
    if (!material.uniforms?.['uColor']) continue
    const color = material.uniforms['uColor'].value as Color
    color.copy(HILL_NIGHT[i]).lerp(HILL_DAY[i], s.day)
    color.lerp(horizon, 0.16 + i * 0.055).lerp(GLOW, warmth * 0.055)
  }
}

export function disposeDistantHills(group: Group) {
  for (const child of group.children) {
    const mesh = child as Mesh
    mesh.geometry.dispose()
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials) material.dispose()
  }
}

// --- clouds -------------------------------------------------------------------------------------------

function cloudGeometry(seed: number): BufferGeometry {
  const rng = makeRng(seed)
  const pos: number[] = [], col: number[] = []
  const puffs = 4 + Math.floor(rng() * 5)
  const length = 260 + rng() * 520
  for (let p = 0; p < puffs; p++) {
    const cx = (p / (puffs - 1) - 0.5) * length * 0.8 + rng.range(-40, 40)
    const r = (length / puffs) * rng.range(0.7, 1.3)
    const cy = rng.range(0, r * 0.35), cz = rng.range(-r * 0.3, r * 0.3)
    const lat = 4, lon = 7
    const ring = (i: number) => {
      const phi = (i / lat) * Math.PI * 0.5
      return Array.from({ length: lon }, (_, j) => {
        const th = (j / lon) * Math.PI * 2 + rng() * 0.25
        const k = 0.85 + rng() * 0.3
        return [cx + Math.cos(th) * Math.cos(phi) * r * k, cy + Math.sin(phi) * r * 0.62 * k, cz + Math.sin(th) * Math.cos(phi) * r * 0.55 * k]
      })
    }
    const rings = Array.from({ length: lat + 1 }, (_, i) => ring(i))
    const top = [cx, cy + r * 0.62, cz]
    const push = (a: number[], b: number[], c: number[], shadeK: number) => {
      pos.push(...a, ...b, ...c)
      for (let i = 0; i < 3; i++) col.push(shadeK, shadeK, Math.min(1, shadeK * 1.02))
    }
    for (let i = 0; i < lat; i++) {
      for (let j = 0; j < lon; j++) {
        const j2 = (j + 1) % lon
        const k = 0.86 + (i / lat) * 0.14
        if (i === lat - 1) push(rings[i][j], top, rings[i][j2], k)
        else { push(rings[i][j], rings[i + 1][j], rings[i + 1][j2], k); push(rings[i][j], rings[i + 1][j2], rings[i][j2], k) }
      }
    }
    // the flat underside, a little grey
    const base = [cx, cy, cz]
    for (let j = 0; j < lon; j++) push(rings[0][(j + 1) % lon], base, rings[0][j], 0.74)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  g.computeVertexNormals()
  return g
}

/** a ring of clouds around the horizon, a closer low-poly cumulus ring framing the city, and a few overhead */
export function makeClouds(radius: number, seed = 7): Group {
  const group = new Group()
  const rng = makeRng(seed)
  const mat = new MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false, emissive: new Color('#ffffff'), emissiveIntensity: 0.32 })
  const geos = Array.from({ length: 6 }, (_, i) => cloudGeometry(seed * 31 + i))
  const n = 34
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.06, 0.06)
    const r = radius * rng.range(0.55, 1.0)
    const m = new Mesh(geos[i % geos.length], mat)
    m.position.set(Math.cos(a) * r, rng.range(radius * 0.05, radius * 0.11), Math.sin(a) * r)
    m.rotation.y = -a + Math.PI / 2 + rng.range(-0.4, 0.4)
    const s = rng.range(0.8, 1.9)
    m.scale.set(s, s * rng.range(0.7, 1), s)
    m.frustumCulled = false
    group.add(m)
  }
  for (let i = 0; i < 11; i++) {
    const a = rng() * Math.PI * 2, r = radius * rng.range(0.15, 0.45)
    const m = new Mesh(geos[i % geos.length], mat)
    m.position.set(Math.cos(a) * r, radius * rng.range(0.09, 0.14), Math.sin(a) * r)
    m.rotation.y = rng() * Math.PI
    m.frustumCulled = false
    group.add(m)
  }
  // horizon-framing low-poly cumulus rings (r >= 2300m so they never pass beneath a top-down RTS camera, while sitting
  // right in the sky band above the distant hills in landmark and cover views)
  const nearN = 36
  for (let i = 0; i < nearN; i++) {
    const a = (i / nearN) * Math.PI * 2 + rng.range(-0.06, 0.06)
    const r = rng.range(2400, 3950)
    const m = new Mesh(geos[(i + 2) % geos.length], mat)
    m.position.set(Math.cos(a) * r, rng.range(260, 420), Math.sin(a) * r)
    m.rotation.y = -a + Math.PI / 2 + rng.range(-0.35, 0.35)
    const s = rng.range(0.85, 1.55)
    m.scale.set(s, s * rng.range(0.75, 1.0), s)
    m.frustumCulled = false
    group.add(m)
  }
  const midN = 28
  for (let i = 0; i < midN; i++) {
    const a = (i / midN) * Math.PI * 2 + rng.range(-0.08, 0.08)
    const r = rng.range(3900, 6400)
    const m = new Mesh(geos[(i + 4) % geos.length], mat)
    m.position.set(Math.cos(a) * r, rng.range(360, 580), Math.sin(a) * r)
    m.rotation.y = -a + Math.PI / 2 + rng.range(-0.35, 0.35)
    const s = rng.range(1.1, 2.0)
    m.scale.set(s, s * rng.range(0.75, 1.0), s)
    m.frustumCulled = false
    group.add(m)
  }
  group.renderOrder = -5
  return group
}

/** clouds take the light of the hour: white by day, warm at dusk, dark blue at night */
export function updateClouds(group: Group, s: SkyState, dt: number) {
  group.rotation.y += dt * 0.0025
  const mat = (group.children[0] as Mesh | undefined)?.material as MeshLambertMaterial | undefined
  if (!mat) return
  const low = Math.max(0, 1 - Math.abs(s.sun.y) * 4) * Math.min(1, s.day * 2)
  mat.emissive.setRGB(0.55 + 0.45 * s.day, 0.55 + 0.4 * s.day - low * 0.1, 0.62 + 0.38 * s.day - low * 0.25)
  // (at most about 0.88 of white: brighter clouds bloomed)
  mat.emissiveIntensity = 0.1 + 0.14 * s.day
  mat.color.setRGB(0.38 + 0.5 * s.day, 0.4 + 0.5 * s.day, 0.46 + 0.46 * s.day)
}

// --- volumetric sunbeams, mist, weather motes & birds -------------------------------------------------

interface WeatherProfile {
  beamColor: Color
  beamStrength: number
  mistColor: Color
  mistStrength: number
  moteColor: Color
  blossom: number
  birdColor: Color
}

function weatherProfile(cityName: string, culture: string): WeatherProfile {
  const n = cityName.toLowerCase()
  if (n.includes('chang') || culture === 'east_asian') {
    return {
      beamColor: new Color('#ffe0a6'), beamStrength: 1.08,
      mistColor: new Color('#f8e8d8'), mistStrength: 0.55,
      moteColor: new Color('#ffc2d1'), blossom: 1.0,
      birdColor: new Color('#f6f3ec'),
    }
  }
  if (n.includes('london')) {
    return {
      beamColor: new Color('#ffe2b0'), beamStrength: 1.22,
      mistColor: new Color('#e4ecf2'), mistStrength: 0.85,
      moteColor: new Color('#f2e6cf'), blossom: 0.0,
      birdColor: new Color('#eef1f4'),
    }
  }
  if (n.includes('paris')) {
    return {
      beamColor: new Color('#ffe5ad'), beamStrength: 1.12,
      mistColor: new Color('#e8eff5'), mistStrength: 0.68,
      moteColor: new Color('#ffecb8'), blossom: 0.0,
      birdColor: new Color('#f2f2f0'),
    }
  }
  if (n.includes('new york')) {
    return {
      beamColor: new Color('#ffdf9c'), beamStrength: 1.25,
      mistColor: new Color('#e6eef5'), mistStrength: 0.72,
      moteColor: new Color('#ffe8b2'), blossom: 0.0,
      birdColor: new Color('#f3f4f6'),
    }
  }
  if (n.includes('tenochtitlan') || culture === 'mesoamerican') {
    return {
      beamColor: new Color('#ffe8a8'), beamStrength: 1.15,
      mistColor: new Color('#e2f2f4'), mistStrength: 0.82,
      moteColor: new Color('#ffecaa'), blossom: 0.0,
      birdColor: new Color('#f5f8f6'),
    }
  }
  if (n.includes('babylon') || n.includes('jerusalem') || culture === 'mesopotamian' || culture === 'levantine') {
    return {
      beamColor: new Color('#ffd484'), beamStrength: 1.18,
      mistColor: new Color('#f6e6cc'), mistStrength: 0.48,
      moteColor: new Color('#ffd280'), blossom: 0.0,
      birdColor: new Color('#f6f0e4'),
    }
  }
  if (n.includes('constantinople') || n.includes('alexandria')) {
    return {
      beamColor: new Color('#ffe39e'), beamStrength: 1.14,
      mistColor: new Color('#e6f1f6'), mistStrength: 0.66,
      moteColor: new Color('#ffe9ac'), blossom: 0.0,
      birdColor: new Color('#f7f7f5'),
    }
  }
  // Rome, Athens & Mediterranean default
  return {
    beamColor: new Color('#ffe4a4'), beamStrength: 1.12,
    mistColor: new Color('#eaf2f6'), mistStrength: 0.48,
    moteColor: new Color('#ffebb0'), blossom: 0.0,
    birdColor: new Color('#f5f3ed'),
  }
}

/**
 * Volumetric sunbeams (godrays), low drifting river/lake/harbor mist ribbons, sunlit dust motes / blossom petals,
 * and wheeling flocks of birds anchored around the camera's focus point. Drawn in 4 tiny draw calls (< 600 triangles).
 */
export class AtmosphereLayer {
  group = new Group()
  private beamMat: ShaderMaterial
  private mistMat: ShaderMaterial
  private moteMat: ShaderMaterial
  private birdMat: ShaderMaterial
  private profile: WeatherProfile

  constructor(cityName = '', culture = 'roman', seed = 19) {
    this.profile = weatherProfile(cityName, culture)
    const rng = makeRng(seed)

    // Sparse accent cards support the shadow-marched post shafts without adding a second full-strength wash.
    const beamCount = 12
    const nearBeamCount = 7
    const bPos = new Float32Array(beamCount * 4 * 3)
    const bUv = new Float32Array(beamCount * 4 * 2)
    const bAnchor = new Float32Array(beamCount * 4 * 3)
    const bSize = new Float32Array(beamCount * 4 * 2)
    const bSeed = new Float32Array(beamCount * 4)
    const bIdx: number[] = []
    for (let i = 0; i < beamCount; i++) {
      const ring = i < nearBeamCount ? rng.range(10, 145) : rng.range(135, 250)
      const ang = (i / beamCount) * Math.PI * 2 + rng.range(-0.2, 0.2)
      const ax = Math.cos(ang) * ring
      const az = Math.sin(ang) * ring
      const ay = rng.range(-2, 12)
      const w = i < nearBeamCount ? rng.range(22, 42) : rng.range(46, 72)
      const h = i < nearBeamCount ? rng.range(165, 240) : rng.range(220, 310)
      const sd = rng()
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]
      for (let k = 0; k < 4; k++) {
        const v = i * 4 + k
        bUv.set(uvs[k], v * 2)
        bAnchor.set([ax, ay, az], v * 3)
        bSize.set([w, h], v * 2)
        bSeed[v] = sd
      }
      bIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    }
    const beamGeo = new BufferGeometry()
    beamGeo.setAttribute('position', new BufferAttribute(bPos, 3))
    beamGeo.setAttribute('uv', new BufferAttribute(bUv, 2))
    beamGeo.setAttribute('aAnchor', new BufferAttribute(bAnchor, 3))
    beamGeo.setAttribute('aSize', new BufferAttribute(bSize, 2))
    beamGeo.setAttribute('aSeed', new BufferAttribute(bSeed, 1))
    beamGeo.setIndex(bIdx)
    this.beamMat = new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, side: DoubleSide, blending: AdditiveBlending, fog: false,
      uniforms: {
        uTime: { value: 0 },
        uDay: { value: 1 },
        uSun: { value: new Vector3(0.5, 0.6, 0.45) },
        uFocus: { value: new Vector3() },
        uColor: { value: this.profile.beamColor.clone() },
        uStrength: { value: this.profile.beamStrength },
      },
      vertexShader: /* glsl */`
        attribute vec3 aAnchor;
        attribute vec2 aSize;
        attribute float aSeed;
        uniform float uTime;
        uniform vec3 uSun;
        uniform vec3 uFocus;
        varying vec2 vUv;
        varying float vSeed;
        varying float vCamDist;
        void main() {
          vUv = uv;
          vSeed = aSeed;
          vec3 sunDir = normalize(vec3(uSun.x - 0.25, max(0.48, uSun.y), uSun.z + 0.18));
          vec3 anchor = uFocus + aAnchor;
          anchor.xz += vec2(sin(uTime * 0.05 + aSeed * 6.283), cos(uTime * 0.04 + aSeed * 4.71)) * 14.0;
          vec3 mid = anchor + sunDir * (aSize.y * 0.35);
          vec3 toCam = cameraPosition - mid;
          vCamDist = length(toCam);
          vec3 right = cross(sunDir, toCam);
          float rl = length(right);
          right = rl > 1e-3 ? right / rl : vec3(1.0, 0.0, 0.0);
          vec3 worldPos = anchor + right * ((uv.x - 0.5) * aSize.x) + sunDir * (uv.y * aSize.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uDay;
        uniform vec3 uColor;
        uniform float uStrength;
        varying vec2 vUv;
        varying float vSeed;
        varying float vCamDist;
        void main() {
          float edge = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
          edge = pow(max(0.0, edge), 1.85);
          float vert = smoothstep(0.0, 0.14, vUv.y) * pow(max(0.0, 1.0 - vUv.y), 1.25);
          float r1 = 0.5 + 0.5 * sin(vUv.x * 14.0 + vSeed * 6.283 + uTime * 0.32);
          float r2 = 0.5 + 0.5 * cos(vUv.x * 7.0 - vSeed * 3.141 - uTime * 0.21);
          float rays = 0.32 + 0.68 * pow(r1 * r2, 1.35);
          float pulse = 0.82 + 0.18 * sin(uTime * 0.28 + vSeed * 12.0);
          float pool = smoothstep(0.24, 0.04, vUv.y) * smoothstep(0.0, 0.04, vUv.y) * 0.28;
          float nearFade = smoothstep(22.0, 75.0, vCamDist) * (1.0 - smoothstep(680.0, 1150.0, vCamDist));
          float dayVis = smoothstep(0.15, 0.55, uDay);
          float alpha = (edge * vert * rays + edge * pool * 0.45) * pulse * nearFade * dayVis * uStrength * 0.085;
          gl_FragColor = vec4(uColor * 1.08, clamp(alpha, 0.0, 0.13));
        }`,
    })
    const beamMesh = new Mesh(beamGeo, this.beamMat)
    beamMesh.frustumCulled = false
    beamMesh.renderOrder = 4
    this.group.add(beamMesh)

    // 2. Soft camera-facing drifting mist / atmospheric haze ribbons above rivers, harbors & courtyards
    const mistCount = 18
    const mPos = new Float32Array(mistCount * 4 * 3)
    const mUv = new Float32Array(mistCount * 4 * 2)
    const mAnchor = new Float32Array(mistCount * 4 * 3)
    const mSize = new Float32Array(mistCount * 4 * 2)
    const mSeed = new Float32Array(mistCount * 4)
    const mIdx: number[] = []
    for (let i = 0; i < mistCount; i++) {
      const r = rng.range(35, 220)
      const a = (i / mistCount) * Math.PI * 2 + rng.range(-0.25, 0.25)
      const ax = Math.cos(a) * r, az = Math.sin(a) * r
      const ay = rng.range(12.0, 28.0)
      const w = rng.range(60, 110), h = rng.range(18, 32)
      const sd = rng()
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]
      for (let k = 0; k < 4; k++) {
        const v = i * 4 + k
        mUv.set(uvs[k], v * 2)
        mAnchor.set([ax, ay, az], v * 3)
        mSize.set([w, h], v * 2)
        mSeed[v] = sd
      }
      mIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    }
    const mistGeo = new BufferGeometry()
    mistGeo.setAttribute('position', new BufferAttribute(mPos, 3))
    mistGeo.setAttribute('uv', new BufferAttribute(mUv, 2))
    mistGeo.setAttribute('aAnchor', new BufferAttribute(mAnchor, 3))
    mistGeo.setAttribute('aSize', new BufferAttribute(mSize, 2))
    mistGeo.setAttribute('aSeed', new BufferAttribute(mSeed, 1))
    mistGeo.setIndex(mIdx)
    this.mistMat = new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, side: DoubleSide, fog: false,
      uniforms: {
        uTime: { value: 0 },
        uDay: { value: 1 },
        uFocus: { value: new Vector3() },
        uColor: { value: this.profile.mistColor.clone() },
        uStrength: { value: this.profile.mistStrength },
      },
      vertexShader: /* glsl */`
        attribute vec3 aAnchor;
        attribute vec2 aSize;
        attribute float aSeed;
        uniform float uTime;
        uniform vec3 uFocus;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          vUv = uv;
          vSeed = aSeed;
          vec2 drift = vec2(sin(uTime * 0.06 + aSeed * 5.0), cos(uTime * 0.05 + aSeed * 3.7)) * 18.0;
          vec3 center = uFocus + aAnchor + vec3(drift.x, 0.0, drift.y);
          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec2 local = (uv - 0.5) * aSize;
          vec3 worldPos = center + camRight * local.x + camUp * local.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uDay;
        uniform vec3 uColor;
        uniform float uStrength;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          vec2 d = (vUv - 0.5) * 2.0;
          float r2 = dot(d, d);
          if (r2 > 1.0) discard;
          float rad = pow(1.0 - r2, 2.5);
          float wisp = 0.65 + 0.35 * sin(vUv.x * 6.28 + uTime * 0.25 + vSeed * 6.0);
          float alpha = rad * wisp * uStrength * smoothstep(0.15, 0.55, uDay) * 0.05;
          gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.075));
        }`,
    })
    const mistMesh = new Mesh(mistGeo, this.mistMat)
    mistMesh.frustumCulled = false
    mistMesh.renderOrder = 3
    this.group.add(mistMesh)

    // 3. Sunlit dust motes / pollen / blossom petals drifting in the air around the camera focus
    const moteCount = 56
    const pPos = new Float32Array(moteCount * 4 * 3)
    const pUv = new Float32Array(moteCount * 4 * 2)
    const pSeed = new Float32Array(moteCount * 4 * 3)
    const pPhase = new Float32Array(moteCount * 4)
    const pIdx: number[] = []
    for (let i = 0; i < moteCount; i++) {
      const sx = rng(), sy = rng(), sz = rng(), ph = rng() * Math.PI * 2
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]
      for (let k = 0; k < 4; k++) {
        const v = i * 4 + k
        pUv.set(uvs[k], v * 2)
        pSeed.set([sx, sy, sz], v * 3)
        pPhase[v] = ph
      }
      pIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    }
    const moteGeo = new BufferGeometry()
    moteGeo.setAttribute('position', new BufferAttribute(pPos, 3))
    moteGeo.setAttribute('uv', new BufferAttribute(pUv, 2))
    moteGeo.setAttribute('aSeed', new BufferAttribute(pSeed, 3))
    moteGeo.setAttribute('aPhase', new BufferAttribute(pPhase, 1))
    moteGeo.setIndex(pIdx)
    this.moteMat = new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, side: DoubleSide, blending: AdditiveBlending, fog: false,
      uniforms: {
        uTime: { value: 0 },
        uDay: { value: 1 },
        uFocus: { value: new Vector3() },
        uColor: { value: this.profile.moteColor.clone() },
        uBlossom: { value: this.profile.blossom },
      },
      vertexShader: /* glsl */`
        attribute vec3 aSeed;
        attribute float aPhase;
        uniform float uTime;
        uniform vec3 uFocus;
        uniform float uBlossom;
        varying vec2 vUv;
        varying float vPhase;
        varying float vTwinkle;
        varying float vDistanceFade;
        void main() {
          vUv = uv;
          vPhase = aPhase;
          vec3 span = vec3(230.0, 72.0, 230.0);
          vec3 wind = vec3(
            uTime * 2.2 + sin(uTime * 0.7 + aPhase) * 3.8,
            -uTime * (uBlossom > 0.5 ? 1.15 : 0.35) + cos(uTime * 0.85 + aPhase) * 2.2,
            uTime * 1.4 + cos(uTime * 0.6 + aPhase * 1.3) * 3.8
          );
          vec3 cell = fract(aSeed + (wind - uFocus) / span) - vec3(0.5, 0.05, 0.5);
          vec3 center = uFocus + cell * span;
          center.y = max(uFocus.y + 3.0, center.y);
          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float sz = (uBlossom > 0.5 ? 0.34 : 0.26) * (0.7 + 0.6 * fract(aPhase));
          float rot = uTime * 1.8 + aPhase;
          vec2 q = (uv - 0.5) * sz;
          vec2 rq = vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot));
          vec3 worldPos = center + camRight * rq.x + camUp * rq.y;
          vTwinkle = 0.55 + 0.45 * sin(uTime * 3.1 + aPhase * 5.0);
          float camDist = distance(center, cameraPosition);
          vDistanceFade = smoothstep(8.0, 24.0, camDist) * (1.0 - smoothstep(90.0, 160.0, camDist));
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uDay;
        uniform vec3 uColor;
        uniform float uBlossom;
        varying vec2 vUv;
        varying float vPhase;
        varying float vTwinkle;
        varying float vDistanceFade;
        void main() {
          vec2 d = (vUv - 0.5) * 2.0;
          float r2 = dot(d, d);
          if (r2 > 1.0) discard;
          float glow = pow(1.0 - r2, 2.3);
          vec3 col = uBlossom > 0.5 && fract(vPhase * 1.7) < 0.65 ? vec3(1.0, 0.76, 0.83) : uColor;
          float alpha = glow * vTwinkle * vDistanceFade * smoothstep(0.1, 0.5, uDay) * 0.22;
          gl_FragColor = vec4(col, alpha);
        }`,
    })
    const moteMesh = new Mesh(moteGeo, this.moteMat)
    moteMesh.frustumCulled = false
    moteMesh.renderOrder = 5
    this.group.add(moteMesh)

    // 4. Wheeling flocks of low-poly birds gliding above the city
    const birdCount = 14
    const brdPos = new Float32Array(birdCount * 6 * 3)
    const brdWing = new Float32Array(birdCount * 6)
    const brdMeta = new Float32Array(birdCount * 6 * 4)
    const brdIdx: number[] = []
    // 6 vertices per bird: 0 nose, 1 tail, 2 left inner, 3 left tip, 4 right inner, 5 right tip
    const baseVerts: [number, number, number, number][] = [
      [0, 0, 0.34, 0],     // 0: beak
      [0, 0, -0.34, 0],    // 1: tail
      [-0.34, 0.045, 0.01, -0.5], // 2: left mid-wing
      [-0.95, 0.0, -0.05, -1.0],  // 3: left wingtip
      [0.34, 0.045, 0.01, 0.5],   // 4: right mid-wing
      [0.95, 0.0, -0.05, 1.0],    // 5: right wingtip
    ]
    for (let i = 0; i < birdCount; i++) {
      const orbitR = rng.range(45, 165)
      const speed = rng.range(0.18, 0.34) * (i % 2 === 0 ? 1 : -1)
      const phase = rng() * Math.PI * 2
      const height = rng.range(42, 78)
      for (let k = 0; k < 6; k++) {
        const v = i * 6 + k
        brdPos.set([baseVerts[k][0], baseVerts[k][1], baseVerts[k][2]], v * 3)
        brdWing[v] = baseVerts[k][3]
        brdMeta.set([orbitR, speed, phase, height], v * 4)
      }
      const b = i * 6
      brdIdx.push(
        b + 0, b + 2, b + 1,
        b + 2, b + 3, b + 1,
        b + 0, b + 1, b + 4,
        b + 4, b + 1, b + 5,
      )
    }
    const birdGeo = new BufferGeometry()
    birdGeo.setAttribute('position', new BufferAttribute(brdPos, 3))
    birdGeo.setAttribute('aWing', new BufferAttribute(brdWing, 1))
    birdGeo.setAttribute('aMeta', new BufferAttribute(brdMeta, 4))
    birdGeo.setIndex(brdIdx)
    this.birdMat = new ShaderMaterial({
      side: DoubleSide, fog: false,
      uniforms: {
        uTime: { value: 0 },
        uDay: { value: 1 },
        uFocus: { value: new Vector3() },
        uColor: { value: this.profile.birdColor.clone() },
      },
      vertexShader: /* glsl */`
        attribute float aWing;
        attribute vec4 aMeta;
        uniform float uTime;
        uniform vec3 uFocus;
        varying float vWing;
        void main() {
          vWing = abs(aWing);
          float r = aMeta.x, spd = aMeta.y, ph = aMeta.z, h = aMeta.w;
          float ang = uTime * spd + ph;
          vec2 centerOff = vec2(sin(ph * 3.0), cos(ph * 2.0)) * 55.0;
          vec3 pos = vec3(uFocus.x + centerOff.x + cos(ang) * r, uFocus.y + h + sin(uTime * 0.9 + ph) * 3.5, uFocus.z + centerOff.y + sin(ang) * r * 0.82);
          vec2 vel = vec2(-sin(ang) * spd * r, cos(ang) * spd * r * 0.82);
          vec2 fwd = normalize(vel);
          vec2 right = vec2(fwd.y, -fwd.x);
          float flap = sin(uTime * 6.8 + ph * 11.0) * 0.30 * vWing;
          vec3 p = position * 0.68;
          p.y += flap;
          // slight banking into the turn
          float bank = clamp(spd * 0.85, -0.35, 0.35);
          float py = p.y * cos(bank) - p.x * sin(bank);
          float px = p.x * cos(bank) + p.y * sin(bank);
          vec3 worldPos = pos + vec3(right.x * px + fwd.x * p.z, py, right.y * px + fwd.y * p.z);
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uDay;
        uniform vec3 uColor;
        varying float vWing;
        void main() {
          vec3 tip = vec3(0.22, 0.25, 0.30);
          vec3 c = mix(uColor, tip, 0.22 + 0.62 * smoothstep(0.58, 1.0, vWing)) * (0.25 + 0.75 * uDay);
          gl_FragColor = vec4(c, 1.0);
        }`,
    })
    const birdMesh = new Mesh(birdGeo, this.birdMat)
    birdMesh.frustumCulled = false
    birdMesh.renderOrder = 3
    this.group.add(birdMesh)
  }

  update(focus: Vector3, s: SkyState, time: number) {
    const low = Math.max(0, 1 - Math.abs(s.sun.y) * 2.5) * Math.min(1, s.day * 2)
    this.beamMat.uniforms['uTime'].value = time
    this.beamMat.uniforms['uDay'].value = s.day
    ;(this.beamMat.uniforms['uSun'].value as Vector3).copy(s.sun)
    ;(this.beamMat.uniforms['uFocus'].value as Vector3).copy(focus)
    ;(this.beamMat.uniforms['uColor'].value as Color).copy(this.profile.beamColor).lerp(GLOW, low * 0.45)

    this.mistMat.uniforms['uTime'].value = time
    this.mistMat.uniforms['uDay'].value = s.day
    ;(this.mistMat.uniforms['uFocus'].value as Vector3).copy(focus)

    this.moteMat.uniforms['uTime'].value = time
    this.moteMat.uniforms['uDay'].value = s.day
    ;(this.moteMat.uniforms['uFocus'].value as Vector3).copy(focus)

    this.birdMat.uniforms['uTime'].value = time
    this.birdMat.uniforms['uDay'].value = s.day
    ;(this.birdMat.uniforms['uFocus'].value as Vector3).copy(focus)
  }

  dispose() {
    for (const ch of this.group.children) {
      const m = ch as Mesh
      m.geometry.dispose()
      ;(m.material as ShaderMaterial).dispose()
    }
  }
}

