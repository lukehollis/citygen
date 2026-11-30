// Pure vanilla Three.js scene builder & simulation controller for Mused historical cities.
// Replaces the React Three Fiber / Router wrapper (`CityView.tsx`) with a framework-agnostic
// Three.js `Group` + update/pick/timeline controller compatible with Three 0.187+ and Next.js.
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  type DataTexture,
  DirectionalLight,
  Fog,
  Frustum,
  Group,
  HemisphereLight,
  type Material,
  Matrix4,
  Mesh,
  Raycaster,
  ShaderMaterial,
  Sphere,
  Vector2,
  Vector3,
} from 'three'
import { characterIndex, charactersFor, crowdTime, loadCharacter, type CharacterAsset } from './characters'
import { Crowd, type Society } from './crowd'
import type { DayPlanStop } from './dayPlan'
import { buildFlows, type Flow } from './economy'
import { flowMesh, pickFlow } from './flowmap'
import { generateCity, type GenerateOptions, type GeneratedCity, type GroundMesh, type MeshData } from './generate'
import { makeFrame, toLocal, type Frame } from './geo'
import type { Ground } from './ground'
import { groundReliefForChunk, meshGroundRelief, type GroundReliefQuad, type GroundReliefSurface } from './groundRelief'
import { RomanInteriorLibrary } from './interiorLibrary'
import { validateRomanInterior, type InteriorDestination, type RomanInterior } from './interiors'
import { cityMaterial, cityUniforms, farMaterial, groundMaterial, lifeDepthMaterial, lifeTexture, waterMaterial } from './materials'
import { paletteFor } from './palette'
import { Places, type LotInfo } from './places'
import { MeshBuilder, meshSolid, type Solid } from './solids'
import { PropLayer } from './propLayer'
import { AtmosphereLayer, disposeDistantHills, horizonColor, makeClouds, makeDistantHills, makeSkyDome, updateClouds, updateDistantHills, updateSky, type SkyState } from './sky'
import { SmokeLayer } from './smoke'
import { personFor, regionOf, type Person, type Region } from './society'
import { eraAt, hasTimeline, populationAt, timelineOf } from './time'
import { TreeLayer } from './trees'
import type { CityPlan, Timeline } from './types'

export interface MusedCityCameraSpec {
  lat?: number
  lng?: number
  x?: number
  z?: number
  /** Absolute target elevation, used by elevated interior floors */
  targetY?: number
  /** Meters from target (default 320) */
  distance?: number
  /** Compass bearing in degrees (0 north, 90 east) */
  heading?: number
  /** Pitch in degrees (-90 straight down, default -48) */
  pitch?: number
}

export type MusedCitySelection =
  | { kind: 'person'; index: number; person: Person; activity: string; activityShown: string; carrying: string | null; schedule: DayPlanStop[]; inside?: InteriorDestination; x: number; y: number; z: number }
  | { kind: 'lot'; index: number; lot: LotInfo; x: number; z: number }
  | { kind: 'site'; index: number; site: GeneratedCity['sites'][number] }
  | { kind: 'flow'; index: number; flow: Flow }

export interface MusedInteriorView {
  key: string
  lot?: number
  siteId?: string
  center: [number, number]
  w: number
  d: number
  rot: number
  activeFloor: number
  floors: { index: number; y: number; rooms: { name: string; nameShown: string; kind: string }[] }[]
}

const INTERIOR_WATER_COLORS = new Set(['#4b91a6', '#669ca0', '#477f9c'])

export interface BuildMusedCitySceneOptions extends GenerateOptions {
  /** Initial simulated hour of day [0..24), default 15.25 (golden late afternoon) */
  hour?: number
  /** Maximum simulated crowd agents (default 1500) */
  maxPeople?: number
  /** Load low-poly GLB skeletal characters from `/worlds/cities/characters/` (default true; falls back to procedural figures) */
  loadGlbCharacters?: boolean
  /** Load instanced GLB street/harbor props from `/worlds/cities/props/` (default true) */
  loadGlbProps?: boolean
  /** Include sky dome, horizon cumulus rings, and volumetric atmosphere layer (default true) */
  includeSkyAndAtmosphere?: boolean
  /** Include sun/hemisphere/ambient lights on the root group (default true) */
  includeLights?: boolean
  /** Shadow map resolution (default 2048) */
  shadowMapSize?: number
  /** Show supply-chain flow ribbons initially (default false) */
  showGoodsFlows?: boolean
}

export interface MusedCitySceneController {
  readonly group: Group
  readonly plan: CityPlan
  readonly timeline: Timeline
  readonly frame: Frame
  readonly region: Region
  readonly fog: Fog
  readonly horizonColor: Color
  readonly skyDome: Mesh | null
  readonly clouds: Group | null
  readonly distantHills: Group | null
  readonly atmosphere: AtmosphereLayer | null
  readonly sunLight: DirectionalLight | null
  readonly hemiLight: HemisphereLight | null
  readonly ambientLight: AmbientLight | null
  /** Current generated era data */
  readonly city: GeneratedCity
  readonly places: Places
  readonly flows: Flow[]
  readonly crowd: Crowd
  /** Current historical year */
  readonly year: number
  /** Current time of day [0..24) */
  readonly hour: number
  /** Ground elevation at local meters (x east, z south) */
  heightAt: (x: number, z: number) => number
  readonly interior: MusedInteriorView | null
  openInterior: (lotOrSite: number | string) => MusedInteriorView | null
  setInteriorFloor: (floor: number) => void
  closeInterior: () => void
  /** Recommended initial RTS camera target & position over the city's civic heart */
  initialCameraPlacement: () => { position: Vector3; target: Vector3; maxDistance: number }
  /** Position any Three.js Camera (and optional Orbit/MapControls target) from lat/lng or local x/z */
  placeCamera: (camera: Camera, spec: MusedCityCameraSpec, targetOut?: Vector3) => Vector3
  /** Advance or jump to any year on the city's timeline (rebuilds seamlessly only when crossing an Era boundary) */
  setYear: (year: number) => void
  /** Set time of day [0..24) */
  setHour: (hour: number) => void
  /** Render selected agents through an external high-quality R15 rig instead of the crowd mesh */
  setHeroAgents: (indices: Iterable<number>) => void
  /** Toggle animated supply-chain goods ribbons */
  setShowGoodsFlows: (visible: boolean, pickedFlowIndex?: number) => void
  /** Per-frame simulation, shader uniform, LOD chunk culling, sun/sky, and crowd update */
  update: (dt: number, camera: Camera, focusTarget?: Vector3) => void
  /** Raycast/screen-space pick for residents, houses/shops, landmarks, and goods flows */
  pick: (px: number, py: number, camera: Camera, width: number, height: number) => MusedCitySelection | null
  /** Dispose all GPU geometries, textures, and materials owned by this scene */
  dispose: () => void
}

const DAY_SECONDS = 8 * 60
const NEAR_CHUNK = 360
const FAR_CHUNK = 920
const SHADOW_CHUNK = 280

const SUN_HIGH = new Color('#ffe3bc')
const SUN_LOW = new Color('#ffc48e')
const HEMI_SKY = new Color('#b6c8e4')
const HEMI_GROUND = new Color('#c9ae8c')
const NIGHT_SKY = new Color('#5a6a92')
const NIGHT_GROUND = new Color('#2a2c38')

/** Fetch a `CityPlan` JSON by slug (`rome` -> `/worlds/cities/plans/rome.json`) or full URL. */
export async function loadMusedCityPlan(slugOrUrl: string): Promise<CityPlan> {
  const url = slugOrUrl.includes('/') || slugOrUrl.endsWith('.json')
    ? slugOrUrl
    : `/worlds/cities/plans/${slugOrUrl}.json`
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Failed to load Mused city plan from ${url}: HTTP ${res.status}`)
  }
  return (await res.json()) as CityPlan
}

export function meshDataToGeometry(m: MeshData): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(m.positions, 3))
  g.setAttribute('color', new BufferAttribute(m.colors, 3, true))
  if (m.surf?.length) g.setAttribute('surf', new BufferAttribute(m.surf, 4))
  if (m.base?.length) g.setAttribute('base', new BufferAttribute(m.base, 1))
  if (m.lifeId?.length) g.setAttribute('lifeId', new BufferAttribute(m.lifeId, 1))
  if (m.wdir?.length) g.setAttribute('wdir', new BufferAttribute(m.wdir, 1))
  g.setIndex(new BufferAttribute(m.indices, 1))
  g.computeBoundingSphere()
  return g
}

interface DetailReliefBuild {
  quads: readonly GroundReliefQuad[]
  chunkX: number
  chunkZ: number
  chunkSize: number
  ground: Pick<Ground, 'height' | 'wet'>
  surface: GroundReliefSurface
}

function detailChunkGeometry(solids: Solid[], center: [number, number], radius: number): BufferGeometry {
  const builder = new MeshBuilder()
  for (const solid of solids) {
    const p = solid.t === 'ext' ? solid.pts[0] : [solid.x, solid.z]
    if (Math.hypot(p[0] - center[0], p[1] - center[1]) > radius) continue
    meshSolid(builder, solid)
  }
  return meshDataToGeometry(builder.build())
}

function reliefChunkGeometry(relief: DetailReliefBuild): BufferGeometry {
  const builder = new MeshBuilder()
  const stones = groundReliefForChunk(relief.quads, relief.chunkX, relief.chunkZ, relief.chunkSize, relief.ground, relief.surface)
  for (const solid of stones) meshGroundRelief(builder, solid)
  return meshDataToGeometry(builder.build())
}

export function groundMeshToGeometry(m: GroundMesh): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(m.positions, 3))
  g.setAttribute('cBase', new BufferAttribute(m.base, 3, true))
  g.setAttribute('c1', new BufferAttribute(m.c1, 3, true))
  g.setAttribute('c2', new BufferAttribute(m.c2, 3, true))
  g.setAttribute('sBase', new BufferAttribute(m.sBase, 1))
  g.setAttribute('s1', new BufferAttribute(m.s1, 1))
  g.setAttribute('s2', new BufferAttribute(m.s2, 1))
  g.setAttribute('l1', new BufferAttribute(m.l1, 2))
  g.setAttribute('l2', new BufferAttribute(m.l2, 2))
  g.setIndex(new BufferAttribute(m.indices, 1))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

export function createGroundHeightSampler(g: GroundMesh): (x: number, z: number) => number {
  const n = Math.round(Math.sqrt(g.positions.length / 3))
  const half = -g.positions[0]
  const cell = g.positions[3] - g.positions[0]
  return (x: number, z: number) => {
    const fi = Math.max(0, Math.min(n - 1.001, (x + half) / cell))
    const fj = Math.max(0, Math.min(n - 1.001, (z + half) / cell))
    const i = Math.floor(fi)
    const j = Math.floor(fj)
    const tx = fi - i
    const tz = fj - j
    const h = (a: number, b: number) => g.positions[((j + b) * n + (i + a)) * 3 + 1]
    return (h(0, 0) * (1 - tx) + h(1, 0) * tx) * (1 - tz) + (h(0, 1) * (1 - tx) + h(1, 1) * tx) * tz
  }
}

interface EraRuntime {
  city: GeneratedCity
  eraGroup: Group
  chunksGroup: Group
  chunkGeometries: { near: BufferGeometry; far: BufferGeometry | null }[]
  groundGeo: BufferGeometry
  farGeo: BufferGeometry
  waterGeo: BufferGeometry
  cityMat: Material
  depthMat: Material
  groundMat: Material
  farMat: Material
  waterMat: Material
  lifeTex: DataTexture
  trees: TreeLayer
  props: PropLayer | null
  smoke: SmokeLayer
  places: Places
  interiors: RomanInteriorLibrary
  flows: Flow[]
  society: Society
  crowd: Crowd
  peakPopInEra: number
  heightAt: (x: number, z: number) => number
  flowOverlay: Mesh | null
  flowsRouted: number
  detailMeshesBuilt: number
  detailGeometries: BufferGeometry[]
  dispose: () => void
}

/**
 * Build a complete, interactive vanilla Three.js historical city scene from any Mused `CityPlan`.
 */
export function buildMusedCityScene(plan: CityPlan, options: BuildMusedCitySceneOptions = {}): MusedCitySceneController {
  const timeline = timelineOf(plan)
  const timed = hasTimeline(plan)
  const clampYear = (y: number) => (timed ? Math.max(timeline.start, Math.min(timeline.end, y)) : y)
  let currentYear = clampYear(options.year ?? timeline.default)
  const heroAgentIndices = new Set<number>()
  let currentHour = options.hour ?? 15.25
  let showGoods = options.showGoodsFlows ?? false
  let pickedFlow = -1
  let disposed = false

  const frame = makeFrame(plan.center)
  const region = regionOf(plan.center)
  const root = new Group()
  root.name = `MusedCity_${plan.name}`

  const includeSky = options.includeSkyAndAtmosphere !== false
  const includeLights = options.includeLights !== false
  const maxPeople = options.maxPeople ?? 1500
  const loadGlbChars = options.loadGlbCharacters !== false && typeof fetch !== 'undefined'
  const loadGlbProps = options.loadGlbProps !== false && typeof fetch !== 'undefined'

  const skyDome = includeSky ? makeSkyDome() : null
  let clouds: Group | null = null
  let atmosphere: AtmosphereLayer | null = null
  if (skyDome) root.add(skyDome)

  let hemiLight: HemisphereLight | null = null
  let ambientLight: AmbientLight | null = null
  let sunLight: DirectionalLight | null = null

  if (includeLights) {
    hemiLight = new HemisphereLight('#d9eef2', '#b19d7a', 0.85)
    ambientLight = new AmbientLight('#93a6c6', 0.5)
    sunLight = new DirectionalLight('#ffe3bc', 2.0)
    sunLight.castShadow = true
    const mapSz = options.shadowMapSize ?? 2048
    sunLight.shadow.mapSize.set(mapSz, mapSz)
    sunLight.shadow.bias = -0.0004
    sunLight.shadow.normalBias = 0.45
    sunLight.shadow.camera.left = -320
    sunLight.shadow.camera.right = 320
    sunLight.shadow.camera.top = 320
    sunLight.shadow.camera.bottom = -320
    sunLight.shadow.camera.near = 10
    sunLight.shadow.camera.far = 4200
    root.add(hemiLight, ambientLight, sunLight, sunLight.target)
  }

  const skyState: SkyState = { day: 1, sun: new Vector3(0.5, 0.6, 0.45).normalize() }
  const horizon = new Color('#d9ebf3')
  const fog = new Fog('#d9ebf3', 280, 4800)

  const frustum = new Frustum()
  const projScreen = new Matrix4()
  const chunkSphere = new Sphere(new Vector3(), 280)
  const raycaster = new Raycaster()
  const ndc = new Vector2()

  const buildEraRuntime = (atYear: number): EraRuntime => {
    const city = generateCity(plan, { ...options, year: atYear })
    const pal = paletteFor(city.era.culture)
    const voxel = plan.style === 'voxel'

    const eraGroup = new Group()
    eraGroup.name = `Era_${city.era.id}`

    const lifeTex = lifeTexture(city.lifeTable)
    cityUniforms.uLifeTex.value = lifeTex
    cityUniforms.uYear.value = atYear

    const cityMat = cityMaterial(city.voxel)
    const depthMat = lifeDepthMaterial()
    const groundMat = groundMaterial()
    const farMat = farMaterial()
    const waterMat = waterMaterial('#' + new Color(pal.water).lerp(new Color('#a4dddb'), 0.25).getHexString())

    const farGeo = meshDataToGeometry(city.far)
    const groundGeo = groundMeshToGeometry(city.ground)
    const waterGeo = meshDataToGeometry(city.water)

    const farMesh = new Mesh(farGeo, farMat)
    const groundMeshObj = new Mesh(groundGeo, groundMat)
    groundMeshObj.receiveShadow = true
    const waterMeshObj = new Mesh(waterGeo, waterMat)
    eraGroup.add(farMesh, groundMeshObj, waterMeshObj)

    const chunksGroup = new Group()
    const detailGeometries: BufferGeometry[] = []
    const chunkGeometries = city.chunks.map(c => ({
      key: c.key,
      near: meshDataToGeometry(c.mesh),
      far: c.far === c.mesh ? null : meshDataToGeometry(c.far),
      detailSolids: c.detailSolids,
      groundRelief: c.groundRelief,
      groundSurfaceRelief: c.groundSurfaceRelief,
    }))
    for (const c of chunkGeometries) {
      const [i, j] = c.key.split(',').map(Number)
      const center = new Vector3((i + 0.5) * city.chunkSize, 0, (j + 0.5) * city.chunkSize)
      const near = new Mesh(c.near, cityMat)
      near.castShadow = true
      near.receiveShadow = true
      near.frustumCulled = false
      near.customDepthMaterial = depthMat
      near.userData.center = center
      near.userData.sourceChunk = c
      chunksGroup.add(near)
      if (c.far) {
        const far = new Mesh(c.far, cityMat)
        far.receiveShadow = true
        far.castShadow = false
        far.frustumCulled = false
        far.customDepthMaterial = depthMat
        far.userData.center = center
        far.userData.far = true
        far.visible = false
        near.userData.twin = far
        chunksGroup.add(far)
      }
    }
    eraGroup.add(chunksGroup)

    const trees = new TreeLayer(city.trees)
    const props = loadGlbProps ? new PropLayer(city.props) : null
    const smoke = new SmokeLayer(city.smoke)
    eraGroup.add(trees.group, smoke.group)
    if (props) eraGroup.add(props.group)

    let peakPopInEra = plan.population?.total ?? 20000
    if (timed) {
      let m = 0
      const [w0, w1] = city.window
      const lo = Math.max(timeline.start, w0)
      const hi = Math.min(timeline.end, w1)
      for (let k = 0; k <= 12; k++) {
        m = Math.max(m, populationAt(timeline, lo + ((hi - lo) * k) / 12))
      }
      if (m > 0) peakPopInEra = m
    }

    const heightAt = createGroundHeightSampler(city.ground)
    const places = new Places(city, plan.name, region)
    const interiors = new RomanInteriorLibrary(city, heightAt)
    const flowYear = Math.max(city.window[0], Math.min(city.window[1] - 1, Math.round(atYear)))
    const flows = buildFlows(city, flowYear, city.era.culture, i => places.tradeOfLot(i, flowYear))
    const society: Society = { flows, places, culture: city.era.culture, region, cityName: plan.name, interiors }

    // Start immediately with procedural low-poly crowd figures so there is zero pop-in delay
    const crowd = new Crowd(city, plan, pal, voxel, maxPeople, [], peakPopInEra, atYear, society)
    crowd.setHeroAgents(heroAgentIndices)
    eraGroup.add(crowd.group)

    const rt: EraRuntime = {
      city,
      eraGroup,
      chunksGroup,
      chunkGeometries,
      groundGeo,
      farGeo,
      waterGeo,
      cityMat,
      depthMat,
      groundMat,
      farMat,
      waterMat,
      lifeTex,
      trees,
      props,
      smoke,
      places,
      interiors,
      flows,
      society,
      crowd,
      peakPopInEra,
      heightAt,
      flowOverlay: null,
      flowsRouted: 0,
      detailMeshesBuilt: 0,
      detailGeometries,
      dispose: () => {
        for (const cg of chunkGeometries) {
          cg.near.dispose()
          cg.far?.dispose()
        }
        for (const geometry of detailGeometries) geometry.dispose()
        groundGeo.dispose()
        farGeo.dispose()
        waterGeo.dispose()
        cityMat.dispose()
        depthMat.dispose()
        groundMat.dispose()
        farMat.dispose()
        waterMat.dispose()
        lifeTex.dispose()
        interiors.clear()
        trees.dispose()
        props?.dispose()
        smoke.dispose()
        rt.crowd.dispose()
        if (rt.flowOverlay) {
          rt.flowOverlay.geometry.dispose()
          ;(rt.flowOverlay.material as Material).dispose()
        }
      },
    }

    if (loadGlbChars) {
      const midYear = (city.window[0] + city.window[1]) / 2
      characterIndex().then(index =>
        Promise.all(charactersFor(index, city.era.culture, region, midYear).map(c => loadCharacter(c).catch(() => null)))
      ).then(loaded => {
        const assets = loaded.filter((a): a is CharacterAsset => a !== null)
        if (disposed || runtime !== rt || !assets.length) return
        eraGroup.remove(rt.crowd.group)
        rt.crowd.dispose()
        const upgraded = new Crowd(city, plan, pal, voxel, maxPeople, assets, peakPopInEra, currentYear, rt.society)
        upgraded.setHeroAgents(heroAgentIndices)
        rt.crowd = upgraded
        eraGroup.add(upgraded.group)
      }).catch(() => {})
    }

    return rt
  }

  let runtime = buildEraRuntime(currentYear)
  root.add(runtime.eraGroup)
  const distantHills = includeSky
    ? makeDistantHills(Math.max(9000, runtime.city.extent * 1.65))
    : null
  if (distantHills) root.add(distantHills)

  if (includeSky) {
    clouds = makeClouds(Math.max(9000, runtime.city.extent * 2.4))
    atmosphere = new AtmosphereLayer(plan.name, runtime.city.era.culture)
    root.add(clouds, atmosphere.group)
  }
  fog.far = Math.min(6000, runtime.city.extent * 2.2)

  const syncChunks = (camera: Camera, focusTarget?: Vector3) => {
    const focusDistance = focusTarget ? camera.position.distanceTo(focusTarget) : 0
    const groundRadius = Math.min(64, 24 + focusDistance * 0.18)
    const groundCenter: [number, number] = [focusTarget?.x ?? camera.position.x, focusTarget?.z ?? camera.position.z]
    const groundKey = `${Math.round(groundCenter[0] / 24)},${Math.round(groundCenter[1] / 24)},${Math.round(groundRadius / 8)}`
    const size = runtime.city.chunkSize
    projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projScreen)
    const camY = Math.max(0, camera.position.y)
    const nearCut = NEAR_CHUNK + camY * 0.35
    const farCut = Math.max(FAR_CHUNK + camY * 0.75, focusDistance * 4.0)
    const detailCut = Math.min(nearCut, 110 + focusDistance * 0.22)
    const shadowCut = SHADOW_CHUNK + camY * 0.25
    chunkSphere.radius = size * 0.85
    let builtArchitecture = false, builtGround = false

    for (const child of runtime.chunksGroup.children) {
      const m = child as Mesh
      if (m.userData.far) continue
      const twin = m.userData.twin as Mesh | undefined
      const c = m.userData.center as Vector3
      const d = Math.hypot(camera.position.x - c.x, camera.position.z - c.z) - size * 0.65
      if (d > farCut) {
        m.visible = false
        if (twin) twin.visible = false
        continue
      }
      if (d > size * 0.45) {
        chunkSphere.center.set(c.x, camY * 0.12, c.z)
        if (!frustum.intersectsSphere(chunkSphere)) {
          m.visible = false
          if (twin) twin.visible = false
          continue
        }
      }
      const near = d < nearCut || !twin
      m.visible = near
      m.castShadow = near && d < shadowCut
      if (twin) twin.visible = !near

      const wantsDetail = near && d < detailCut
      const source = m.userData.sourceChunk as { detailSolids?: Solid[]; groundRelief?: GroundReliefQuad[]; groundSurfaceRelief?: boolean }
      if (!builtArchitecture && wantsDetail && m.userData.detailKey !== groundKey && source.detailSolids?.length) {
        const previous = m.userData.detailMesh as Mesh | undefined
        if (previous) {
          m.remove(previous)
          previous.geometry.dispose()
          runtime.detailGeometries = runtime.detailGeometries.filter(g => g !== previous.geometry)
        }
        const geometry = detailChunkGeometry(source.detailSolids, groundCenter, Math.min(110, 36 + focusDistance * 0.25))
        const detail = new Mesh(geometry, runtime.cityMat)
        detail.customDepthMaterial = runtime.depthMat
        detail.receiveShadow = true
        detail.frustumCulled = false
        detail.name = 'Streamed_TinyGlade_Detail'
        m.add(detail)
        m.userData.detailMesh = detail
        m.userData.detailKey = groundKey
        runtime.detailGeometries.push(geometry)
        runtime.detailMeshesBuilt++
        builtArchitecture = true
      }
      const wantsGroundDetail = near && d < groundRadius + 30
      if (!builtGround && wantsGroundDetail && m.userData.groundKey !== groundKey && (source.groundRelief?.length || source.groundSurfaceRelief)) {
        const previous = m.userData.groundDetail as Mesh | undefined
        if (previous) {
          m.remove(previous)
          previous.geometry.dispose()
          runtime.detailGeometries = runtime.detailGeometries.filter(g => g !== previous.geometry)
        }
        const geometry = reliefChunkGeometry({
          quads: source.groundRelief ?? [],
          chunkX: Math.floor(c.x / size),
          chunkZ: Math.floor(c.z / size),
          chunkSize: size,
          ground: { height: runtime.heightAt, wet: (x, z) => runtime.city.wetAt([x, z]) },
          surface: { mesh: runtime.city.ground, year: currentYear, center: groundCenter, radius: groundRadius },
        })
        const detail = new Mesh(geometry, runtime.cityMat)
        detail.customDepthMaterial = runtime.depthMat
        detail.receiveShadow = true
        detail.frustumCulled = false
        detail.name = 'Streamed_TinyGlade_Ground'
        m.add(detail)
        m.userData.groundDetail = detail
        m.userData.groundKey = groundKey
        runtime.detailGeometries.push(geometry)
        runtime.detailMeshesBuilt++
        builtGround = true
      }
      const detail = m.userData.detailMesh as Mesh | undefined
      if (detail) {
        detail.visible = wantsDetail
        detail.castShadow = wantsDetail && d < shadowCut
      }
      const groundDetail = m.userData.groundDetail as Mesh | undefined
      if (groundDetail) {
        groundDetail.visible = wantsGroundDetail
        groundDetail.castShadow = wantsGroundDetail && d < shadowCut
      }
    }
  }

  const rebuildFlowsForYear = (yr: number) => {
    const flowYear = Math.max(runtime.city.window[0], Math.min(runtime.city.window[1] - 1, Math.round(yr)))
    runtime.flows = buildFlows(runtime.city, flowYear, runtime.city.era.culture, i => runtime.places.tradeOfLot(i, flowYear))
    runtime.society = { flows: runtime.flows, places: runtime.places, culture: runtime.city.era.culture, region, cityName: plan.name, interiors: runtime.interiors }
    runtime.crowd.setSociety(runtime.society, flowYear)
    runtime.flowsRouted = 0
    if (runtime.flowOverlay) {
      runtime.eraGroup.remove(runtime.flowOverlay)
      runtime.flowOverlay.geometry.dispose()
      ;(runtime.flowOverlay.material as Material).dispose()
      runtime.flowOverlay = null
    }
  }

  const clearGroundDetails = () => {
    const stale = new Set<BufferGeometry>()
    for (const child of runtime.chunksGroup.children) {
      const m = child as Mesh
      const detail = m.userData.groundDetail as Mesh | undefined
      if (!detail) continue
      m.remove(detail)
      stale.add(detail.geometry)
      detail.geometry.dispose()
      delete m.userData.groundDetail
      delete m.userData.groundKey
    }
    runtime.detailGeometries = runtime.detailGeometries.filter(g => !stale.has(g))
  }

  let activeInterior: { plan: RomanInterior; group: Group; activeFloor: number } | null = null

  const interiorView = (): MusedInteriorView | null => {
    if (!activeInterior) return null
    const { plan, activeFloor } = activeInterior
    return {
      key: plan.key, lot: plan.lot, siteId: plan.siteId, center: [...plan.center], w: plan.w, d: plan.d, rot: plan.rot, activeFloor,
      floors: plan.floors.map(floor => ({ index: floor.index, y: floor.y, rooms: floor.rooms.map(room => ({ name: room.name, nameShown: room.nameShown, kind: room.kind })) })),
    }
  }

  const closeInterior = () => {
    if (!activeInterior) return
    runtime.eraGroup.remove(activeInterior.group)
    activeInterior.group.traverse(obj => {
      if ((obj as Mesh).isMesh) (obj as Mesh).geometry.dispose()
    })
    activeInterior = null
    runtime.chunksGroup.visible = true
    if (runtime.props) runtime.props.group.visible = true
    runtime.crowd.setInteriorLocation(null)
  }

  const openInterior = (lotOrSite: number | string): MusedInteriorView | null => {
    closeInterior()
    const plan = typeof lotOrSite === 'number' ? runtime.interiors.lot(lotOrSite) : runtime.interiors.site(lotOrSite)
    const issues = validateRomanInterior(plan)
    if (issues.length) throw new Error(`Invalid Roman interior ${plan.key}: ${issues.join('; ')}`)
    const group = new Group()
    group.name = `Interior_${plan.key}`
    for (const floor of plan.floors) {
      const floorGroup = new Group()
      floorGroup.name = `Floor_${floor.index}`
      floorGroup.visible = floor.index === 0
      const builder = new MeshBuilder()
      const waterBuilder = new MeshBuilder()
      for (const room of floor.rooms) for (const solid of room.solids) {
        meshSolid(INTERIOR_WATER_COLORS.has(solid.c) ? waterBuilder : builder, solid)
      }
      let visibleLifeId = 0
      for (let k = 0; k < runtime.city.lifeTable.length; k += 4) {
        if (currentYear >= runtime.city.lifeTable[k + 1] && currentYear < runtime.city.lifeTable[k + 2]) {
          visibleLifeId = k / 4
          break
        }
      }
      const data = builder.build()
      data.lifeId.fill(visibleLifeId)
      const mesh = new Mesh(meshDataToGeometry(data), runtime.cityMat)
      mesh.customDepthMaterial = runtime.depthMat
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      floorGroup.add(mesh)
      const waterData = waterBuilder.build()
      if (waterData.positions.length) {
        waterData.lifeId.fill(visibleLifeId)
        const water = new Mesh(meshDataToGeometry(waterData), runtime.waterMat)
        water.frustumCulled = false
        water.renderOrder = 2
        floorGroup.add(water)
      }
      group.add(floorGroup)
    }
    runtime.eraGroup.add(group)
    runtime.chunksGroup.visible = false
    if (runtime.props) runtime.props.group.visible = false
    runtime.crowd.setInteriorLocation(plan.key, 0)
    activeInterior = { plan, group, activeFloor: 0 }
    return interiorView()
  }

  const setInteriorFloor = (floor: number) => {
    if (!activeInterior || !activeInterior.plan.floors.some(candidate => candidate.index === floor)) return
    activeInterior.activeFloor = floor
    for (const child of activeInterior.group.children) child.visible = child.name === `Floor_${floor}`
    runtime.crowd.setInteriorLocation(activeInterior.plan.key, floor)
  }

  const setYear = (year: number) => {
    const clamped = clampYear(year)
    if (clamped === currentYear) return
    const prevYear = currentYear
    currentYear = clamped
    const targetEra = eraAt(timeline, currentYear)
    if (timed && targetEra.id !== runtime.city.era.id) {
      closeInterior()
      root.remove(runtime.eraGroup)
      runtime.dispose()
      runtime = buildEraRuntime(currentYear)
      root.add(runtime.eraGroup)
      if (atmosphere) {
        root.remove(atmosphere.group)
        atmosphere.dispose()
        atmosphere = new AtmosphereLayer(plan.name, runtime.city.era.culture)
        root.add(atmosphere.group)
      }
    } else {
      clearGroundDetails()
      if (Math.abs(currentYear - prevYear) >= 15) rebuildFlowsForYear(currentYear)
    }
    cityUniforms.uYear.value = currentYear
    cityUniforms.uLifeTex.value = runtime.lifeTex
  }

  const setHour = (hour: number) => {
    currentHour = ((hour % 24) + 24) % 24
  }

  const setShowGoodsFlows = (visible: boolean, pickedFlowIndex = -1) => {
    showGoods = visible
    pickedFlow = pickedFlowIndex
    if (!visible && runtime.flowOverlay) {
      runtime.flowOverlay.visible = false
    } else if (visible && runtime.flowOverlay) {
      runtime.flowOverlay.visible = true
      ;(runtime.flowOverlay.material as ShaderMaterial).uniforms.uPick.value = pickedFlow
    }
  }

  const defaultFocus = new Vector3()

  const update = (dt: number, camera: Camera, focusTarget?: Vector3) => {
    const clampedDt = Math.min(Math.max(dt, 0), 0.1)
    currentHour = (currentHour + (clampedDt * 24) / DAY_SECONDS) % 24

    cityUniforms.uLifeTex.value = runtime.lifeTex
    cityUniforms.uYear.value = currentYear
    cityUniforms.uTime.value += clampedDt
    crowdTime.value += clampedDt

    const focusDistance = focusTarget ? camera.position.distanceTo(focusTarget) : 0
    syncChunks(camera, focusTarget)
    runtime.trees.update(camera.position, camera, focusDistance)
    runtime.props?.update(camera.position, camera)
    runtime.smoke.update(camera.position, camera)

    if (timed) {
      const share = Math.min(1, Math.sqrt(populationAt(timeline, currentYear) / Math.max(1, runtime.peakPopInEra)))
      runtime.crowd.setYear(Math.round(currentYear), share)
    }
    runtime.crowd.update(clampedDt, currentHour, camera.position, camera)

    if (showGoods) {
      if (runtime.flowsRouted < runtime.flows.length) {
        const budgetEnd = performance.now() + 5
        while (runtime.flowsRouted < runtime.flows.length && performance.now() < budgetEnd) {
          const f = runtime.flows[runtime.flowsRouted++]
          if (f.path === undefined) f.path = runtime.crowd.route(f.from.node, f.to.node)
        }
        if (runtime.flowOverlay) {
          runtime.eraGroup.remove(runtime.flowOverlay)
          runtime.flowOverlay.geometry.dispose()
          ;(runtime.flowOverlay.material as Material).dispose()
        }
        runtime.flowOverlay = flowMesh(runtime.flows, runtime.city.nav.nodes)
        if (runtime.flowOverlay) runtime.eraGroup.add(runtime.flowOverlay)
      }
      if (runtime.flowOverlay) {
        runtime.flowOverlay.visible = true
        const u = (runtime.flowOverlay.material as ShaderMaterial).uniforms
        u.uTime.value += clampedDt
        u.uPick.value = pickedFlow
      }
    }

    const a = ((currentHour - 6) / 12) * Math.PI
    const elev = Math.sin(a)
    const sunDir = skyState.sun.set(Math.cos(a), Math.max(-0.4, elev), 0.45).normalize()
    const day = Math.max(0, Math.min(1, elev * 2.5 + 0.25))
    skyState.day = day
    cityUniforms.uNight.value = Math.max(0, Math.min(1, (0.55 - day) * 2.2))

    const target = focusTarget ?? defaultFocus.set(0, runtime.heightAt(0, 0), 0)
    if (skyDome) updateSky(skyDome, skyState)
    if (clouds) {
      clouds.visible = camera.position.y < 2200
      updateClouds(clouds, skyState, clampedDt)
    }
    if (distantHills) updateDistantHills(distantHills, skyState, target)
    if (atmosphere) atmosphere.update(target, skyState, cityUniforms.uTime.value)
    horizonColor(skyState, horizon)
    fog.color.copy(horizon)

    const lookDist = camera.position.distanceTo(target)
    const nearFog = Math.max(240, lookDist * 1.25)
    const fogLimit = Math.min(64000, Math.max(16000, runtime.city.extent * 5.0))
    const farFog = Math.min(fogLimit, nearFog + Math.max(10000, lookDist * 2.2))
    fog.near += (nearFog - fog.near) * Math.min(1, clampedDt * 3)
    fog.far += (farFog - fog.far) * Math.min(1, clampedDt * 3)

    if (sunLight) {
      sunLight.position.set(target.x + sunDir.x * 1600, target.y + Math.max(120, sunDir.y * 1600), target.z + sunDir.z * 1600)
      sunLight.target.position.copy(target)
      sunLight.target.updateMatrixWorld()
      const high = Math.max(0, Math.min(1, sunDir.y * 2.2))
      sunLight.intensity = day > 0.02 ? 0.2 + day * (2.4 + Math.max(0, 1 - day) * 1.2) : 0.35
      if (day > 0.02) sunLight.color.copy(SUN_LOW).lerp(SUN_HIGH, high)
      else sunLight.color.setRGB(0.55, 0.62, 0.85)

      const span = Math.max(130, Math.min(440, lookDist * 0.75))
      const sc = sunLight.shadow.camera
      if (Math.abs(sc.right - span) > 15) {
        sc.left = -span
        sc.right = span
        sc.top = span
        sc.bottom = -span
        sc.updateProjectionMatrix()
      }
    }
    if (hemiLight) {
      hemiLight.intensity = 0.3 + 1.2 * day
      hemiLight.color.copy(NIGHT_SKY).lerp(HEMI_SKY, day)
      hemiLight.groundColor.copy(NIGHT_GROUND).lerp(HEMI_GROUND, day)
    }
    if (ambientLight) {
      ambientLight.intensity = 0.1 + 0.26 * day
    }
  }

  const initialCameraPlacement = () => {
    const y = currentYear
    const sites = runtime.city.sites
    const heart =
      sites.find(s => y >= s.from && y < s.to && (s.type === 'forum' || s.type === 'agora' || s.type === 'plaza')) ??
      sites.find(s => y >= s.from && y < s.to && Math.hypot(s.x, s.z) < 600) ??
      sites.find(s => y >= s.from && y < s.to)
    const tx = heart ? heart.x : 0
    const tz = heart ? heart.z : 0
    const ty = runtime.heightAt(tx, tz)
    const d = Math.min(340, Math.max(240, plan.radius_m * 0.14))
    const pitch = (-50 * Math.PI) / 180
    const heading = (28 * Math.PI) / 180
    const horiz = Math.cos(-pitch) * d
    const position = new Vector3(tx - Math.sin(heading) * horiz, ty + Math.sin(-pitch) * d, tz + Math.cos(heading) * horiz)
    const target = new Vector3(tx, ty, tz)
    const maxDistance = Math.min(820, Math.max(480, plan.radius_m * 0.35))
    return { position, target, maxDistance }
  }

  const placeCamera = (camera: Camera, spec: MusedCityCameraSpec, targetOut = new Vector3()): Vector3 => {
    const [tx, tz] =
      spec.lat !== undefined && spec.lng !== undefined
        ? toLocal(frame, [spec.lat, spec.lng])
        : [spec.x ?? 0, spec.z ?? 0]
    const ty = spec.targetY ?? runtime.heightAt(tx, tz)
    const d = spec.distance ?? 320
    const pitch = (Math.min(-5, Math.max(-89, spec.pitch ?? -48)) * Math.PI) / 180
    const heading = ((spec.heading ?? 28) * Math.PI) / 180
    const horiz = Math.cos(-pitch) * d
    camera.position.set(tx - Math.sin(heading) * horiz, ty + Math.sin(-pitch) * d, tz + Math.cos(heading) * horiz)
    targetOut.set(tx, ty, tz)
    camera.lookAt(targetOut)
    return targetOut
  }

  const pick = (px: number, py: number, camera: Camera, width: number, height: number): MusedCitySelection | null => {
    const yr = Math.round(currentYear)
    ndc.set((px / width) * 2 - 1, -(py / height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const o = raycaster.ray.origin
    const d = raycaster.ray.direction
    let bestKind: 'lot' | 'site' | null = null
    let bestIdx = -1
    let bestT = rayGround(o, d, runtime.heightAt, runtime.city.extent * 3)

    const f = runtime.city.lots.f
    for (let i = 0; i < f.length / 8; i++) {
      if (yr < f[i * 8 + 5] || yr >= f[i * 8 + 6]) continue
      const x = f[i * 8]
      const z = f[i * 8 + 1]
      const t = rayBox(o, d, x, z, f[i * 8 + 2], f[i * 8 + 3], f[i * 8 + 4], runtime.heightAt(x, z) - 1, f[i * 8 + 7] * 3.4 + 3.5)
      if (t < bestT) {
        bestT = t
        bestKind = 'lot'
        bestIdx = i
      }
    }

    for (let i = 0; i < runtime.city.sites.length; i++) {
      const st = runtime.city.sites[i]
      if (yr < st.from || yr >= st.to) continue
      const t = rayBox(o, d, st.x, st.z, st.rot, st.L, st.W, runtime.heightAt(st.x, st.z) - 2, Math.max(3, st.H))
      const smallerInside =
        t < bestT + 25 &&
        bestKind === 'site' &&
        st.L * st.W < runtime.city.sites[bestIdx].L * runtime.city.sites[bestIdx].W
      if (t < bestT - 0.5 || smallerInside) {
        bestT = t
        bestKind = 'site'
        bestIdx = i
      }
    }

    const hitPerson = runtime.crowd.pick(px, py, camera, width, height)
    if (hitPerson && hitPerson.dist < bestT + 4) {
      const info = runtime.crowd.agentInfo(hitPerson.index)
      if (info) {
        const culture = runtime.city.era.culture
        const person = personFor({
          culture: info.lot >= 0 ? runtime.places.peopleCulture(info.lot) : culture,
          region,
          year: yr,
          role: info.role,
          body: info.body,
          seed: info.seed,
          home: runtime.places.homeLabel(info.lot, yr, culture),
          homeShown: runtime.places.homeLabelShown(info.lot, yr, culture),
          work: info.work ? { occupation: info.work.occupation, place: info.work.label, placeShown: info.work.labelShown } : undefined,
        })
        return {
          kind: 'person',
          index: hitPerson.index,
          person,
          activity: info.activity,
          activityShown: info.activityShown,
          carrying: info.carrying,
          schedule: info.schedule,
          inside: info.inside,
          x: info.x,
          y: info.y,
          z: info.z,
        }
      }
    }

    if (showGoods) {
      const fi = pickFlow(runtime.flows, runtime.city.nav.nodes, px, py, camera, width, height)
      if (fi >= 0) return { kind: 'flow', index: fi, flow: runtime.flows[fi] }
    }

    if (bestKind === 'lot' && bestIdx >= 0) {
      return {
        kind: 'lot',
        index: bestIdx,
        lot: runtime.places.lot(bestIdx, yr, runtime.city.era.culture),
        x: f[bestIdx * 8],
        z: f[bestIdx * 8 + 1],
      }
    }
    if (bestKind === 'site' && bestIdx >= 0) {
      return { kind: 'site', index: bestIdx, site: runtime.city.sites[bestIdx] }
    }
    return null
  }

  const dispose = () => {
    disposed = true
    closeInterior()
    runtime.dispose()
    if (skyDome) {
      skyDome.geometry.dispose()
      ;(skyDome.material as Material).dispose()
    }
    if (clouds) {
      const seenGeo = new Set<BufferGeometry>()
      const seenMat = new Set<Material>()
      clouds.traverse(obj => {
        if ((obj as Mesh).isMesh) {
          const m = obj as Mesh
          seenGeo.add(m.geometry)
          seenMat.add(m.material as Material)
        }
      })
      seenGeo.forEach(g => g.dispose())
      seenMat.forEach(m => m.dispose())
    }
    if (distantHills) disposeDistantHills(distantHills)
    atmosphere?.dispose()
    root.clear()
  }

  return {
    group: root,
    plan,
    timeline,
    frame,
    region,
    fog,
    horizonColor: horizon,
    skyDome,
    clouds,
    distantHills,
    atmosphere,
    sunLight,
    hemiLight,
    ambientLight,
    get city() {
      return runtime.city
    },
    get places() {
      return runtime.places
    },
    get flows() {
      return runtime.flows
    },
    get crowd() {
      return runtime.crowd
    },
    get interior() {
      return interiorView()
    },
    openInterior,
    setInteriorFloor,
    closeInterior,
    get year() {
      return currentYear
    },
    get hour() {
      return currentHour
    },
    heightAt: (x: number, z: number) => runtime.heightAt(x, z),
    initialCameraPlacement,
    placeCamera,
    setYear,
    setHour,
    setHeroAgents: indices => {
      heroAgentIndices.clear()
      for (const index of indices) heroAgentIndices.add(index)
      runtime.crowd.setHeroAgents(heroAgentIndices)
    },
    setShowGoodsFlows,
    update,
    pick,
    dispose,
  }
}

function rayBox(o: Vector3, d: Vector3, cx: number, cz: number, rot: number, L: number, W: number, y0: number, H: number): number {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const ox = o.x - cx
  const oz = o.z - cz
  const ou = ox * c + oz * s
  const ov = -ox * s + oz * c
  const oy = o.y - y0
  const du = d.x * c + d.z * s
  const dv = -d.x * s + d.z * c
  const dy = d.y
  let t0 = 0
  let t1 = Infinity
  for (const [p, q, lo, hi] of [
    [ou, du, -L / 2, L / 2],
    [ov, dv, -W / 2, W / 2],
    [oy, dy, 0, H],
  ]) {
    if (Math.abs(q) < 1e-9) {
      if (p < lo || p > hi) return Infinity
      continue
    }
    let a = (lo - p) / q
    let b = (hi - p) / q
    if (a > b) [a, b] = [b, a]
    if (a > t0) t0 = a
    if (b < t1) t1 = b
    if (t0 > t1) return Infinity
  }
  return t0
}

function rayGround(o: Vector3, d: Vector3, heightAt: (x: number, z: number) => number, maxT: number): number {
  let prev = 0
  for (let t = 0; t < maxT; t += Math.max(1, t * 0.01)) {
    if (o.y + d.y * t > heightAt(o.x + d.x * t, o.z + d.z * t)) {
      prev = t
      continue
    }
    let a = prev
    let b = t
    for (let i = 0; i < 24; i++) {
      const m = (a + b) / 2
      if (o.y + d.y * m > heightAt(o.x + d.x * m, o.z + d.z * m)) a = m
      else b = m
    }
    return b
  }
  return Infinity
}
