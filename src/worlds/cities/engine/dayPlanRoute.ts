// Overhead day-plan route visualizer for a selected Roman citizen.
// Draws elevated, camera-distance-scaled glowing street ribbons with animated directional chevrons,
// 3D destination beacons (light spires + concentric rings) at every real interior stop, and a live
// pulsing locator tracking the citizen's moving position — designed to read clearly from high above.
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { ACTIVITY_COLORS, type DayPlanStop, type PlannedActivity } from './dayPlan'

export interface RouteStopNode {
  index: number
  stopIndices: number[]
  activity: PlannedActivity
  color: string
  label: string
  room: string
  floor: number
  buildingKey: string
  lot?: number
  siteId?: string
  timeSummary: string
  x: number
  y: number
  z: number
  node: number
}

export interface ProjectedRouteBadge {
  index: number
  x: number
  y: number
  visible: boolean
  activity: PlannedActivity
  color: string
  label: string
  room: string
  floor: number
  timeSummary: string
  buildingKey: string
  lot?: number
  siteId?: string
  isCurrent: boolean
}

export interface RouteBounds {
  centerX: number
  centerZ: number
  centerY: number
  span: number
  recommendedDistance: number
}

interface RouteLeg {
  legIndex: number
  fromStopIndex: number
  toStopIndex: number
  activity: PlannedActivity
  points: [number, number, number][]
}

function formatHourShort(h: number): string {
  const hr = Math.floor(((h % 24) + 24) % 24)
  const min = Math.round((h - Math.floor(h)) * 60) % 60
  return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

function buildRibbonMesh(legs: RouteLeg[]): Mesh | null {
  const pos: number[] = []
  const side: number[] = []
  const col: number[] = []
  const along: number[] = []
  const legAttr: number[] = []
  const across: number[] = []
  const idx: number[] = []
  const c = new Color()
  const rgb = { r: 1, g: 1, b: 1 }

  for (const leg of legs) {
    const pts = leg.points
    if (pts.length < 2) continue
    c.set(ACTIVITY_COLORS[leg.activity] ?? '#f3b848').getRGB(rgb, SRGBColorSpace)
    const halfWidth = 2.35
    let dist = 0
    const base = pos.length / 3

    for (let i = 0; i < pts.length; i++) {
      const [x, y, z] = pts[i]
      const prev = pts[Math.max(0, i - 1)]
      const next = pts[Math.min(pts.length - 1, i + 1)]
      let dx = next[0] - prev[0]
      let dz = next[2] - prev[2]
      const len = Math.hypot(dx, dz) || 1
      dx /= len
      dz /= len
      if (i > 0) {
        dist += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][2])
      }
      for (const s of [-1, 1]) {
        pos.push(x, y, z)
        side.push(-dz * s * halfWidth, 0, dx * s * halfWidth)
        col.push(rgb.r, rgb.g, rgb.b)
        along.push(dist)
        legAttr.push(leg.legIndex)
        across.push(s)
      }
      if (i > 0) {
        const k = base + (i - 1) * 2
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      }
    }
  }

  if (!pos.length) return null
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('side', new BufferAttribute(new Float32Array(side), 3))
  geo.setAttribute('tint', new BufferAttribute(new Float32Array(col), 3))
  geo.setAttribute('along', new BufferAttribute(new Float32Array(along), 1))
  geo.setAttribute('legIndex', new BufferAttribute(new Float32Array(legAttr), 1))
  geo.setAttribute('across', new BufferAttribute(new Float32Array(across), 1))
  geo.setIndex(idx)
  geo.computeBoundingSphere()

  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    fog: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uActiveLeg: { value: -1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 side;
      attribute vec3 tint;
      attribute float along;
      attribute float legIndex;
      attribute float across;
      varying float vAlong;
      varying vec3 vTint;
      varying float vLeg;
      varying float vScale;
      varying float vAcross;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Scale width smoothly with camera distance so the entire day-plan route is unmistakable from high above
        float camDist = distance(cameraPosition, wp.xyz);
        float k = clamp(camDist / 165.0, 1.0, 14.0);
        wp.xyz += side * k;
        vAlong = along;
        vTint = tint;
        vLeg = legIndex;
        vScale = k;
        vAcross = across;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uActiveLeg;
      varying float vAlong;
      varying vec3 vTint;
      varying float vLeg;
      varying float vScale;
      varying float vAcross;
      void main() {
        float absA = abs(vAcross);
        bool isActive = uActiveLeg >= 0.0 && abs(vLeg - uActiveLeg) < 0.5;
        // Animated directional chevrons indicating chronological travel along the Roman day plan
        float period = 20.0 * max(1.0, vScale * 0.85);
        float speed = isActive ? 1.15 : 0.65;
        float t = fract(vAlong / period - uTime * speed + absA * 0.22);
        float chevron = smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.18, 0.24, t));
        // Dark ink rim inside a soft luminous outer halo for readability over sunlit roofs and marble
        float coreMask = 1.0 - smoothstep(0.58, 0.72, absA);
        float inkRim = smoothstep(0.54, 0.66, absA) * (1.0 - smoothstep(0.74, 0.84, absA));
        float outerGlow = smoothstep(0.68, 0.80, absA) * (1.0 - smoothstep(0.84, 1.0, absA));

        vec3 coreColor = mix(vTint, vec3(1.0, 0.99, 0.94), chevron * 0.68 + (isActive ? 0.22 : 0.0));
        vec3 color = coreColor;
        color = mix(color, vec3(0.11, 0.08, 0.06), inkRim * 0.88);
        color = mix(color, mix(vTint, vec3(1.0), 0.35), outerGlow);

        float pulse = isActive ? (0.94 + 0.06 * sin(uTime * 4.5)) : 0.86;
        float alpha = clamp(coreMask * 0.94 + inkRim * 0.92 + outerGlow * 0.45, 0.0, 1.0) * pulse;
        gl_FragColor = vec4(color, alpha);
      }
    `,
  })

  const mesh = new Mesh(geo, mat)
  mesh.name = 'Selected_Person_DayPlan_Ribbon'
  mesh.renderOrder = 26
  mesh.frustumCulled = false
  return mesh
}

export class DayPlanRouteOverlay {
  readonly group = new Group()
  private ribbon: Mesh | null = null
  private beaconGroup = new Group()
  private personBeacon = new Group()
  private personRingOuter: Mesh
  private personRingInner: Mesh
  private personSpire: Mesh
  private stops: RouteStopNode[] = []
  private schedule: DayPlanStop[] = []
  private bounds: RouteBounds | null = null
  private elapsed = 0
  private activeStopIndex = 0
  private hasPersonPos = false
  private personPos = new Vector3()

  constructor() {
    this.group.name = 'DayPlan_Route_Overlay'
    this.group.visible = false
    this.group.add(this.beaconGroup)

    // Live pulsing person beacon (double ring + bright vertical spire)
    const outerGeo = new RingGeometry(2.8, 4.6, 36)
    outerGeo.rotateX(-Math.PI / 2)
    const outerMat = new MeshBasicMaterial({
      color: '#fff6d8',
      transparent: true,
      opacity: 0.92,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
    })
    this.personRingOuter = new Mesh(outerGeo, outerMat)
    this.personRingOuter.renderOrder = 29

    const innerGeo = new RingGeometry(0.9, 2.2, 28)
    innerGeo.rotateX(-Math.PI / 2)
    const innerMat = new MeshBasicMaterial({
      color: '#ff6d3f',
      transparent: true,
      opacity: 0.98,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
    })
    this.personRingInner = new Mesh(innerGeo, innerMat)
    this.personRingInner.renderOrder = 30

    const spireGeo = new CylinderGeometry(0.18, 0.95, 36, 12, 1, true)
    spireGeo.translate(0, 18, 0)
    const spireMat = new MeshBasicMaterial({
      color: '#fff2be',
      transparent: true,
      opacity: 0.52,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
    })
    this.personSpire = new Mesh(spireGeo, spireMat)
    this.personSpire.renderOrder = 28

    this.personBeacon.add(this.personRingOuter, this.personRingInner, this.personSpire)
    this.personBeacon.visible = false
    this.group.add(this.personBeacon)
  }

  get routeStops(): readonly RouteStopNode[] {
    return this.stops
  }

  setRoute(
    schedule: DayPlanStop[],
    nodes: Float32Array,
    routeFn: (from: number, to: number) => number[] | null,
    heightAt: (x: number, z: number) => number,
  ) {
    this.clearRouteGeometry()
    this.schedule = schedule
    if (!schedule.length) {
      this.group.visible = false
      return
    }

    // Deduplicate physical destination buildings while preserving chronological stop order
    const stopByKey = new Map<string, RouteStopNode>()
    const orderedStops: RouteStopNode[] = []
    schedule.forEach((stop, sIdx) => {
      const bKey = stop.interior.buildingKey ?? (stop.interior.lot !== undefined ? `lot:${stop.interior.lot}` : `site:${stop.interior.siteId ?? stop.node}`)
      const key = `${bKey}#${stop.interior.roomId ?? stop.interior.room}`
      const existing = stopByKey.get(key)
      const tSpan = `${formatHourShort(stop.from)}–${formatHourShort(stop.to)}`
      if (existing) {
        existing.stopIndices.push(sIdx)
        existing.timeSummary = `${existing.timeSummary}, ${tSpan}`
      } else {
        const entry: RouteStopNode = {
          index: orderedStops.length,
          stopIndices: [sIdx],
          activity: stop.activity,
          color: ACTIVITY_COLORS[stop.activity] ?? '#f3b848',
          label: stop.labelShown,
          room: stop.interior.roomShown,
          floor: stop.interior.floor,
          buildingKey: bKey,
          lot: stop.interior.lot,
          siteId: stop.interior.siteId,
          timeSummary: tSpan,
          x: stop.interior.x,
          y: Math.max(stop.interior.y, heightAt(stop.interior.x, stop.interior.z)),
          z: stop.interior.z,
          node: stop.node,
        }
        stopByKey.set(key, entry)
        orderedStops.push(entry)
      }
    })
    this.stops = orderedStops

    // Compute real A* street paths for every leg of the 24-hour loop
    const legs: RouteLeg[] = []
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, sumY = 0, countY = 0
    const touch = (x: number, y: number, z: number) => {
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (z < minZ) minZ = z
      if (z > maxZ) maxZ = z
      sumY += y
      countY++
    }
    for (const s of orderedStops) touch(s.x, s.y, s.z)

    for (let i = 0; i < schedule.length; i++) {
      const a = schedule[i]
      const b = schedule[(i + 1) % schedule.length]
      const ax = a.interior.x, az = a.interior.z
      const bx = b.interior.x, bz = b.interior.z
      if (Math.hypot(bx - ax, bz - az) < 2.2) continue

      const streetPath = a.node !== b.node ? routeFn(a.node, b.node) : null
      const pts: [number, number, number][] = []
      const elevOffset = 6.5 + (i % 3) * 0.45

      pts.push([ax, Math.max(a.interior.y, heightAt(ax, az)) + 3.2, az])
      if (streetPath && streetPath.length >= 2) {
        for (const n of streetPath) {
          const nx = nodes[n * 3]
          const nz = nodes[n * 3 + 2]
          const ny = Math.max(nodes[n * 3 + 1], heightAt(nx, nz)) + elevOffset
          pts.push([nx, ny, nz])
          touch(nx, ny, nz)
        }
      } else {
        // Fallback elevated catenary arc if two street nodes are temporarily disconnected
        const steps = 16
        const dist = Math.hypot(bx - ax, bz - az)
        const arcHeight = Math.min(28, Math.max(8, dist * 0.08))
        for (let k = 1; k < steps; k++) {
          const t = k / steps
          const mx = ax + (bx - ax) * t
          const mz = az + (bz - az) * t
          const my = heightAt(mx, mz) + elevOffset + Math.sin(t * Math.PI) * arcHeight
          pts.push([mx, my, mz])
          touch(mx, my, mz)
        }
      }
      pts.push([bx, Math.max(b.interior.y, heightAt(bx, bz)) + 3.2, bz])

      legs.push({
        legIndex: i,
        fromStopIndex: i,
        toStopIndex: (i + 1) % schedule.length,
        activity: b.activity,
        points: pts,
      })
    }

    this.ribbon = buildRibbonMesh(legs)
    if (this.ribbon) this.group.add(this.ribbon)

    // 3D destination beacons at each unique building stop
    for (const stop of orderedStops) {
      const stopGroup = new Group()
      stopGroup.position.set(stop.x, stop.y + 4.5, stop.z)
      stopGroup.userData.stopIndex = stop.index

      const ringGeo = new RingGeometry(3.4, 5.4, 32)
      ringGeo.rotateX(-Math.PI / 2)
      const ringMat = new MeshBasicMaterial({
        color: stop.color,
        transparent: true,
        opacity: 0.94,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      })
      const ring = new Mesh(ringGeo, ringMat)
      ring.renderOrder = 27

      const darkRingGeo = new RingGeometry(5.2, 6.2, 32)
      darkRingGeo.rotateX(-Math.PI / 2)
      const darkRingMat = new MeshBasicMaterial({
        color: '#1b1410',
        transparent: true,
        opacity: 0.78,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      })
      const darkRing = new Mesh(darkRingGeo, darkRingMat)
      darkRing.renderOrder = 26

      const spireGeo = new CylinderGeometry(0.14, 0.85, 26, 10, 1, true)
      spireGeo.translate(0, 13, 0)
      const spireMat = new MeshBasicMaterial({
        color: stop.color,
        transparent: true,
        opacity: 0.44,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      })
      const spire = new Mesh(spireGeo, spireMat)
      spire.renderOrder = 27

      stopGroup.add(darkRing, ring, spire)
      this.beaconGroup.add(stopGroup)
    }

    if (Number.isFinite(minX)) {
      const span = Math.max(95, Math.hypot(maxX - minX, maxZ - minZ))
      this.bounds = {
        centerX: (minX + maxX) * 0.5,
        centerZ: (minZ + maxZ) * 0.5,
        centerY: countY ? sumY / countY : 12,
        span,
        recommendedDistance: Math.min(2400, Math.max(210, span * 1.48)),
      }
    }
    this.group.visible = true
  }

  updatePersonPosition(x: number, y: number, z: number, hour: number) {
    this.hasPersonPos = true
    this.personPos.set(x, y, z)
    this.personBeacon.position.set(x, y + 3.2, z)
    this.personBeacon.visible = this.group.visible
    const h = ((hour % 24) + 24) % 24
    const idx = this.schedule.findIndex(stop => h >= stop.from && h < stop.to)
    this.activeStopIndex = idx >= 0 ? idx : 0
    if (this.ribbon) {
      ;(this.ribbon.material as ShaderMaterial).uniforms.uActiveLeg.value = this.activeStopIndex
    }
  }

  update(dt: number, camera: Camera) {
    if (!this.group.visible) return
    this.elapsed += Math.min(0.1, Math.max(0, dt))
    if (this.ribbon) {
      ;(this.ribbon.material as ShaderMaterial).uniforms.uTime.value = this.elapsed
    }
    const camPos = camera.position
    for (const child of this.beaconGroup.children) {
      const dist = camPos.distanceTo(child.position)
      const scale = Math.max(0.85, Math.min(6.5, dist / 240))
      const pulse = 1 + 0.08 * Math.sin(this.elapsed * 3.2 + (child.userData.stopIndex as number) * 1.1)
      child.scale.set(scale * pulse, Math.max(1, scale * 0.7), scale * pulse)
    }
    if (this.hasPersonPos && this.personBeacon.visible) {
      const dist = camPos.distanceTo(this.personPos)
      const scale = Math.max(0.8, Math.min(7.5, dist / 220))
      const pulse = 1 + 0.18 * Math.sin(this.elapsed * 5.0)
      this.personRingOuter.scale.setScalar(scale * pulse)
      this.personRingInner.scale.setScalar(scale)
      this.personSpire.scale.set(scale * 0.85, Math.max(1, scale * 0.85), scale * 0.85)
    }
  }

  getRouteBounds(): RouteBounds | null {
    return this.bounds
  }

  projectStopBadges(camera: Camera, width: number, height: number): ProjectedRouteBadge[] {
    if (!this.group.visible || !this.stops.length || width <= 0 || height <= 0) return []
    const v = new Vector3()
    const out: ProjectedRouteBadge[] = []
    for (const stop of this.stops) {
      v.set(stop.x, stop.y + 12, stop.z).project(camera)
      const visible = v.z >= -1 && v.z <= 1 && v.x >= -1.05 && v.x <= 1.05 && v.y >= -1.05 && v.y <= 1.05
      const sx = (v.x * 0.5 + 0.5) * width
      let sy = (-v.y * 0.5 + 0.5) * height
      // Fan co-located stops (e.g. different floors of the same insula) vertically so every pin stays readable
      if (visible) {
        let guard = 0
        while (guard++ < 6 && out.some(prev => prev.visible && Math.abs(prev.x - sx) < 92 && Math.abs(prev.y - sy) < 34)) {
          sy -= 36
        }
      }
      out.push({
        index: stop.index,
        x: sx,
        y: sy,
        visible,
        activity: stop.activity,
        color: stop.color,
        label: stop.label,
        room: stop.room,
        floor: stop.floor,
        timeSummary: stop.timeSummary,
        buildingKey: stop.buildingKey,
        lot: stop.lot,
        siteId: stop.siteId,
        isCurrent: stop.stopIndices.includes(this.activeStopIndex),
      })
    }
    return out
  }

  clear() {
    this.clearRouteGeometry()
    this.stops = []
    this.schedule = []
    this.bounds = null
    this.hasPersonPos = false
    this.personBeacon.visible = false
    this.group.visible = false
  }

  private clearRouteGeometry() {
    if (this.ribbon) {
      this.group.remove(this.ribbon)
      this.ribbon.geometry.dispose()
      ;(this.ribbon.material as ShaderMaterial).dispose()
      this.ribbon = null
    }
    while (this.beaconGroup.children.length) {
      const child = this.beaconGroup.children.pop()!
      child.traverse(obj => {
        const m = obj as Mesh
        if (m.isMesh) {
          m.geometry.dispose()
          ;(m.material as MeshBasicMaterial).dispose()
        }
      })
    }
  }

  dispose() {
    this.clear()
    this.personBeacon.traverse(obj => {
      const m = obj as Mesh
      if (m.isMesh) {
        m.geometry.dispose()
        ;(m.material as MeshBasicMaterial).dispose()
      }
    })
    this.group.clear()
  }
}
