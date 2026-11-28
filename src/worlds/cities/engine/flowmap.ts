// The goods map: every supply flow drawn as a ribbon along its route through the streets, colored by
// what it carries, with arrows moving the way the goods go and its width by how many shops it serves.
// Drawn over the city like a map (through the buildings), and wider as the camera pulls away, so the
// city's supply lines read from high above.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, SRGBColorSpace, Vector3, type Camera } from 'three'
import type { Flow } from './economy'
import { goodColor } from './economy'

/** the ribbons of the flows whose routes are found (f.path); a flow's index is kept, for picking */
export function flowMesh(flows: Flow[], nodes: Float32Array): Mesh | null {
  const pos: number[] = [], side: number[] = [], col: number[] = [], along: number[] = [], index: number[] = [], idx: number[] = [], across: number[] = []
  const c = new Color(), rgb = { r: 0, g: 0, b: 0 }
  flows.forEach((f, fi) => {
    const path = f.path
    if (!path || path.length < 2) return
    const half = (1.6 + Math.sqrt(f.volume) * 0.3) / 2
    c.set(goodColor(f.good)).getRGB(rgb, SRGBColorSpace)
    let dist = 0
    const base = pos.length / 3
    for (let i = 0; i < path.length; i++) {
      const n = path[i]
      const x = nodes[n * 3], y = nodes[n * 3 + 1] + 2.2, z = nodes[n * 3 + 2]
      // sideways: across the path here
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]
      let dx = nodes[b * 3] - nodes[a * 3], dz = nodes[b * 3 + 2] - nodes[a * 3 + 2]
      const l = Math.hypot(dx, dz) || 1
      dx /= l; dz /= l
      if (i > 0) {
        const p = path[i - 1]
        dist += Math.hypot(x - nodes[p * 3], z - nodes[p * 3 + 2])
      }
      for (const s of [-1, 1]) {
        pos.push(x, y, z)
        side.push(-dz * s * half, 0, dx * s * half)
        col.push(rgb.r, rgb.g, rgb.b)
        along.push(dist)
        index.push(fi)
        across.push(s)
      }
      if (i > 0) {
        const k = base + (i - 1) * 2
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      }
    }
  })
  if (!pos.length) return null
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('side', new BufferAttribute(new Float32Array(side), 3))
  g.setAttribute('tint', new BufferAttribute(new Float32Array(col), 3))
  g.setAttribute('along', new BufferAttribute(new Float32Array(along), 1))
  g.setAttribute('flow', new BufferAttribute(new Float32Array(index), 1))
  g.setAttribute('across', new BufferAttribute(new Float32Array(across), 1))
  g.setIndex(idx)
  g.computeBoundingSphere()
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false, side: DoubleSide,
    uniforms: { uTime: { value: 0 }, uPick: { value: -1 } },
    vertexShader: /* glsl */`
      attribute vec3 side; attribute vec3 tint; attribute float along; attribute float flow; attribute float across;
      varying float vAlong; varying vec3 vTint; varying float vFlow; varying float vScale; varying float vAcross;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // wider from farther away, so a route stays a few pixels wide
        float k = max(1.0, distance(cameraPosition, wp.xyz) / 320.0);
        wp.xyz += side * k;
        vAlong = along; vTint = tint; vFlow = flow; vScale = k; vAcross = across;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uPick;
      varying float vAlong; varying vec3 vTint; varying float vFlow; varying float vScale; varying float vAcross;
      void main() {
        // arrows that move the way the goods go, spaced by how far away the camera is
        // chevrons: the middle of each runs ahead of its edges
        float t = fract(vAlong / (24.0 * vScale) - uTime * 0.6 + abs(vAcross) * 0.15);
        float arrow = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.15, 0.19, t));
        bool picked = uPick >= 0.0 && abs(vFlow - uPick) < 0.5;
        float dim = uPick >= 0.0 && !picked ? 0.3 : 1.0;
        // a dark edge, so crossing routes stay apart
        float edge = smoothstep(0.7, 0.85, abs(vAcross));
        vec3 c = mix(vTint, vec3(1.0), arrow * 0.45 + (picked ? 0.15 : 0.0));
        c = mix(c, vTint * 0.35, edge);
        gl_FragColor = vec4(c, 0.88 * dim);
      }`,
  })
  const m = new Mesh(g, mat)
  m.renderOrder = 20
  m.frustumCulled = false
  return m
}

/** the flow whose route passes nearest a point on the screen (pixels), within maxPx; -1 if none */
export function pickFlow(flows: Flow[], nodes: Float32Array, px: number, py: number, camera: Camera, width: number, height: number, maxPx = 12): number {
  const v = new Vector3()
  let best = -1, bd = maxPx * maxPx
  const proj = (n: number): [number, number] | null => {
    v.set(nodes[n * 3], nodes[n * 3 + 1] + 2.2, nodes[n * 3 + 2]).project(camera)
    if (v.z > 1 || v.z < -1) return null
    return [(v.x * 0.5 + 0.5) * width, (-v.y * 0.5 + 0.5) * height]
  }
  flows.forEach((f, fi) => {
    const path = f.path
    if (!path || path.length < 2) return
    let prev = proj(path[0])
    for (let i = 1; i < path.length; i++) {
      const cur = proj(path[i])
      if (prev && cur) {
        const d = segDist2(px, py, prev, cur)
        if (d < bd) { bd = d; best = fi }
      }
      prev = cur
    }
  })
  return best
}

function segDist2(px: number, py: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const L = dx * dx + dy * dy
  const t = L ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L)) : 0
  const x = a[0] + dx * t - px, y = a[1] + dy * t - py
  return x * x + y * y
}
