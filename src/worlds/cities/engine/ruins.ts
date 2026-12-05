// A building after it fell to ruin: the roofs fall in, walls break to uneven heights, columns topple,
// rubble piles up and plants take hold. Applied to the solids a landmark, wall or house is made of.
// A great ring of arcades (an amphitheater, a theater) collapses along one side and stands on the
// other, as the Colosseum's outer wall did.
//
// Structural physics invariants enforced across every ruined monument, wall, and house:
//   1. Living vegetation (stone pines, cypresses, plane trees, grounded garden beds & moss) stays intact
//      instead of getting its canopy stripped off into bare poles or half-cones.
//   2. Perishable materials (roof tiles, timber roof plates/balconies, linen awnings) and elevated
//      decorative ornaments / bronze statues / tympanum shadow panels / antefixes collapse cleanly.
//   3. Elevated horizontal slabs, architraves, entablatures, upper walls, and climbing ivy MUST pass
//      an iterative gravity / load-bearing support-graph pass down to grounded masonry — zero floating
//      beams, roof decks, finials, or statues anywhere.
//   4. A hall, a cella or a block of rooms is a volume, not a wall. It is never cut down to a flat-topped block (a grey
//      lid over the whole plan, from the air): its outer walls stand, broken to uneven stepped heights and open to the
//      sky. A round hall stands as a broken ring, an arcade falls in runs, and rubble lies in low overgrown heaps at
//      the walls' feet, never as a pyramid (art review 2026-12-03).
import type { V2 } from './geo'
import type { Rng } from './rng'
import { MASONRY, mix, PAVING, shade, SURF, type Solid } from './solids'

const WEATHER = '#8d8576'
const SCRUB = '#6f7f4a'
const TURF = '#737452'
/** the top of a broken wall: its rubble core, not a dressed face */
const CORE_TOP = { k: SURF.paving, s: PAVING.cobbles, a: 0.26 } as const
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
type BlockSolid = Extract<Solid, { t: 'box' | 'bevel' }>

type BoxLike = Extract<Solid, { t: 'box' | 'bevel' | 'arcade' | 'frustum' | 'vault' | 'gable' | 'hip' | 'pyr' }>

function isFoliage(s: Solid): boolean {
  return s.surf?.k === SURF.foliage || s.top?.k === SURF.foliage
}

function isPerishable(s: Solid): boolean {
  const k = s.surf?.k
  const tk = s.top?.k
  return (
    k === SURF.roof || tk === SURF.roof ||
    k === SURF.wood || tk === SURF.wood ||
    k === SURF.cloth || tk === SURF.cloth
  )
}

function solidGround(s: Solid, fallbackGround: number): number {
  return s.g !== undefined ? s.g : fallbackGround
}

/** 2D bounding circle (center + max horizontal radius) for fast rejection in support checks. */
function bounds2D(s: Solid): { cx: number; cz: number; r: number } {
  switch (s.t) {
    case 'cyl':
    case 'column':
    case 'dome':
      return { cx: s.x, cz: s.z, r: Math.max(s.r, s.t === 'cyl' ? (s.r2 ?? s.r) : s.r) }
    case 'ring':
      return { cx: s.x, cz: s.z, r: Math.max(s.rx, s.rz) }
    case 'ext': {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
      for (const p of s.pts) {
        if (p[0] < minX) minX = p[0]
        if (p[0] > maxX) maxX = p[0]
        if (p[1] < minZ) minZ = p[1]
        if (p[1] > maxZ) maxZ = p[1]
      }
      const cx = (minX + maxX) * 0.5
      const cz = (minZ + maxZ) * 0.5
      return { cx, cz, r: Math.hypot((maxX - minX) * 0.5, (maxZ - minZ) * 0.5) }
    }
    default: {
      const w = s.t === 'frustum' ? Math.max(s.w, s.w2) : s.w
      const d = s.t === 'frustum' ? Math.max(s.d, s.d2) : s.d
      return { cx: s.x, cz: s.z, r: Math.hypot(w * 0.5, d * 0.5) }
    }
  }
}

function pointInPoly2D(px: number, pz: number, pts: readonly [number, number][]): boolean {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], zi = pts[i][1]
    const xj = pts[j][0], zj = pts[j][1]
    if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi)) {
      inside = !inside
    }
  }
  return inside
}

/** True if point (px, pz) lies within `pad` meters of solid `b`'s horizontal footprint. */
function footprintCovers(b: Solid, px: number, pz: number, pad: number): boolean {
  switch (b.t) {
    case 'cyl':
    case 'column':
    case 'dome': {
      const r = Math.max(b.r, b.t === 'cyl' ? (b.r2 ?? b.r) : b.r)
      return Math.hypot(px - b.x, pz - b.z) <= r + pad
    }
    case 'ring': {
      const rot = b.rot ?? 0
      const cs = Math.cos(rot), sn = Math.sin(rot)
      const dx = px - b.x, dz = pz - b.z
      const lx = dx * cs + dz * sn
      const lz = -dx * sn + dz * cs
      const rxOut = Math.max(0.1, b.rx + pad)
      const rzOut = Math.max(0.1, b.rz + pad)
      const normOut = (lx * lx) / (rxOut * rxOut) + (lz * lz) / (rzOut * rzOut)
      if (normOut > 1.0) return false
      const rxIn = Math.max(0, b.rx - b.th - pad)
      const rzIn = Math.max(0, b.rz - b.th - pad)
      if (rxIn > 0.05 && rzIn > 0.05) {
        const normIn = (lx * lx) / (rxIn * rxIn) + (lz * lz) / (rzIn * rzIn)
        if (normIn < 1.0) return false
      }
      if (b.a0 !== undefined || b.a1 !== undefined) {
        const a0 = b.a0 ?? 0
        const a1 = b.a1 ?? Math.PI * 2
        const TAU = Math.PI * 2
        if (a1 - a0 < TAU - 0.02) {
          let ang = Math.atan2(lz / Math.max(0.1, b.rz), lx / Math.max(0.1, b.rx))
          while (ang < a0) ang += TAU
          while (ang >= a0 + TAU) ang -= TAU
          const tol = pad / Math.max(1.5, Math.min(b.rx, b.rz))
          if (ang > a1 + tol && ang < a0 + TAU - tol) return false
        }
      }
      return true
    }
    case 'ext': {
      if (pointInPoly2D(px, pz, b.pts)) return true
      if (pad <= 0) return false
      const pad2 = pad * pad
      for (let i = 0; i < b.pts.length; i++) {
        const a = b.pts[i]
        const c = b.pts[(i + 1) % b.pts.length]
        const abx = c[0] - a[0], abz = c[1] - a[1]
        const len2 = abx * abx + abz * abz
        const t = len2 > 1e-8 ? Math.max(0, Math.min(1, ((px - a[0]) * abx + (pz - a[1]) * abz) / len2)) : 0
        const qx = a[0] + abx * t - px
        const qz = a[1] + abz * t - pz
        if (qx * qx + qz * qz <= pad2) return true
      }
      return false
    }
    default: {
      const rot = b.rot ?? 0
      const cs = Math.cos(rot), sn = Math.sin(rot)
      const dx = px - b.x, dz = pz - b.z
      const lx = dx * cs + dz * sn
      const lz = -dx * sn + dz * cs
      const hw = (b.t === 'frustum' ? Math.max(b.w, b.w2) : b.w) * 0.5 + pad
      const hd = (b.t === 'frustum' ? Math.max(b.d, b.d2) : b.d) * 0.5 + pad
      return Math.abs(lx) <= hw && Math.abs(lz) <= hd
    }
  }
}

/** Sample support test points on the underside of solid `s`. */
function supportSamplePoints(s: Solid): { pts: [number, number][]; minRatio: number; requireEnds?: boolean; requireBothSides?: boolean } {
  switch (s.t) {
    case 'cyl':
    case 'column':
      return { pts: [[s.x, s.z]], minRatio: 1 }
    case 'dome': {
      if (s.r <= 2.5) return { pts: [[s.x, s.z]], minRatio: 1 }
      const pts: [number, number][] = []
      const ringR = s.r * 0.88
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        pts.push([s.x + Math.cos(a) * ringR, s.z + Math.sin(a) * ringR])
      }
      return { pts, minRatio: 0.66 }
    }
    case 'ring': {
      const a0 = s.a0 ?? 0
      const a1 = s.a1 ?? Math.PI * 2
      const rot = s.rot ?? 0
      const cs = Math.cos(rot), sn = Math.sin(rot)
      const rx = Math.max(0.2, s.rx - s.th * 0.5)
      const rz = Math.max(0.2, s.rz - s.th * 0.5)
      const n = 6
      const pts: [number, number][] = []
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n
        const a = a0 + (a1 - a0) * t
        const lx = Math.cos(a) * rx
        const lz = Math.sin(a) * rz
        pts.push([s.x + lx * cs - lz * sn, s.z + lx * sn + lz * cs])
      }
      return { pts, minRatio: 0.65 }
    }
    case 'ext': {
      let cx = 0, cz = 0
      for (const p of s.pts) { cx += p[0]; cz += p[1] }
      cx /= Math.max(1, s.pts.length)
      cz /= Math.max(1, s.pts.length)
      const pts: [number, number][] = [[cx, cz]]
      const step = Math.max(1, Math.floor(s.pts.length / 4))
      for (let i = 0; i < s.pts.length; i += step) {
        pts.push([cx + (s.pts[i][0] - cx) * 0.72, cz + (s.pts[i][1] - cz) * 0.72])
      }
      return { pts, minRatio: 0.6 }
    }
    default: {
      const b = s as BoxLike
      const rot = b.rot ?? 0
      const cs = Math.cos(rot), sn = Math.sin(rot)
      const toW = (lx: number, lz: number): [number, number] => [b.x + lx * cs - lz * sn, b.z + lx * sn + lz * cs]
      const w = b.t === 'frustum' ? b.w : b.w
      const d = b.t === 'frustum' ? b.d : b.d
      const maxSpan = Math.max(w, d)
      const minSpan = Math.min(w, d)

      if (maxSpan <= 4.5) {
        return { pts: [[b.x, b.z]], minRatio: 1 }
      }
      // Wide 2D horizontal deck / portico roof / gateway entablature slab (both axes > 4.5 m):
      // Require BOTH opposite bearing sides along its shorter span to be supported (prevents portico
      // ceilings from hovering over deleted colonnade rows or broken double-arcade gateways!).
      if (minSpan > 4.5) {
        const insetW = Math.max(0.4, Math.min(1.1, w * 0.12))
        const insetD = Math.max(0.4, Math.min(1.1, d * 0.12))
        const hw = w * 0.5 - insetW
        const hd = d * 0.5 - insetD
        const pts: [number, number][] = []
        if (w >= d) {
          // Longer along local x: sample 4 points along +z edge and 4 along -z edge
          for (const sz of [-1, 1]) {
            for (const f of [-0.9, -0.3, 0.3, 0.9]) pts.push(toW(f * hw, sz * hd))
          }
        } else {
          // Longer along local z: sample 4 points along +x edge and 4 along -x edge
          for (const sx of [-1, 1]) {
            for (const f of [-0.9, -0.3, 0.3, 0.9]) pts.push(toW(sx * hw, f * hd))
          }
        }
        return { pts, minRatio: 0.75, requireBothSides: true }
      }

      // Linear wall / beam / architrave / arcade (> 4.5 m long, narrow width):
      // Sample 5 points along the long axis and require BOTH ends + majority of span supported.
      const pts: [number, number][] = []
      const halfLen = maxSpan * 0.5 - Math.min(0.9, maxSpan * 0.08)
      const alongX = w >= d
      for (const f of [-1, -0.5, 0, 0.5, 1]) {
        pts.push(alongX ? toW(f * halfLen, 0) : toW(0, f * halfLen))
      }
      return { pts, minRatio: 0.75, requireEnds: true }
    }
  }
}

export function ruinify(solids: Solid[], rng: Rng, ground: number, decay = 0.5): Solid[] {
  const out: Solid[] = []
  const tint = (c: string) => mix(c, WEATHER, 0.28)
  let mounds = 0
  let fallen = 0
  /** turf that takes the top of a platform, kept only if the platform is */
  const turf: { host: Solid; patch: Solid }[] = []

  // --- Pre-pass 1: Identify living trees (stone pines, cypresses, plane trees) so ruins NEVER strip
  //     canopies off trunks into bare telephone poles or chop cypresses into half-cones.
  const foliageInputs = solids.filter(isFoliage)
  const livingTreeParts = new Set<Solid>()
  const treeCrownOwner = new Map<Solid, Solid>()
  const treeTrunks = new Set<Solid>()

  for (const s of solids) {
    if (s.t !== 'cyl' || s.surf?.k !== SURF.wood || s.r > 0.85) continue
    const trunkTop = s.y + s.h
    const hasCrown = foliageInputs.some(f => {
      if (!('x' in f)) return false
      const dHoriz = Math.hypot(f.x - s.x, f.z - s.z)
      return dHoriz <= Math.max(1.8, s.r * 4.5) && f.y >= s.y + s.h * 0.15 && f.y <= trunkTop + 1.8
    })
    if (!hasCrown) continue
    treeTrunks.add(s)
    livingTreeParts.add(s)
    // Claim all foliage puffs/cones belonging strictly to this tree's own canopy
    const crownRad = s.h < 3.5 ? Math.max(2.4, s.h * 1.25) : Math.max(3.6, s.h * 0.62)
    for (const f of foliageInputs) {
      if (!('x' in f)) continue
      if (f.t !== 'dome' && f.t !== 'cyl') continue
      const dHoriz = Math.hypot(f.x - s.x, f.z - s.z)
      if (dHoriz <= crownRad && f.y >= s.y + s.h * 0.1 && f.y <= s.y + Math.max(14, s.h * 6.5)) {
        livingTreeParts.add(f)
        if (!treeCrownOwner.has(f)) treeCrownOwner.set(f, s)
      }
    }
  }

  // a ring of many arcades: find its center and choose the side that falls
  const arcades = solids.filter(s => s.t === 'arcade')
  let sector: { cx: number; cz: number; a0: number; span: number; base: number } | null = null
  if (arcades.length > 30) {
    let cx = 0, cz = 0, base = Infinity
    for (const a of arcades) { if (a.t === 'arcade') { cx += a.x; cz += a.z; base = Math.min(base, a.y) } }
    sector = { cx: cx / arcades.length, cz: cz / arcades.length, a0: rng() * Math.PI * 2, span: Math.PI * rng.range(0.45, 0.8), base }
  }
  const inSector = (x: number, z: number) => {
    if (!sector) return false
    let a = Math.atan2(z - sector.cz, x - sector.cx) - sector.a0
    while (a < 0) a += Math.PI * 2
    while (a >= Math.PI * 2) a -= Math.PI * 2
    return a < sector.span
  }

  const outToInput = new Map<Solid, Solid>()
  const inputToOut = new Map<Solid, Solid>()
  const moundSolids = new Set<Solid>()
  const pushOut = (res: Solid, src?: Solid) => {
    out.push(res)
    if (src) {
      outToInput.set(res, src)
      inputToOut.set(src, res)
    }
  }

  // What stands on each block (columns, an upper wall): a block that carries a building is a podium, solid through
  const carried = solids.filter(o => !o.detail && !isFoliage(o) && !isPerishable(o) && 'x' in o && o.h >= 1.5)
  const carries = (s: BlockSolid): boolean => {
    const top = s.y + s.h
    const rot = s.rot ?? 0, cs = Math.cos(rot), sn = Math.sin(rot)
    let n = 0
    for (const o of carried) {
      if (o === s || !('x' in o) || Math.abs(o.y - top) > 0.35) continue
      const dx = o.x - s.x, dz = o.z - s.z
      if (Math.abs(dx * cs + dz * sn) <= s.w / 2 + 0.2 && Math.abs(-dx * sn + dz * cs) <= s.d / 2 + 0.2 && ++n >= 2) return true
    }
    return false
  }
  // The face of a ruined wall: painted render and its drawn windows are gone, the rubble core shows
  const stripped = (s: Solid): { c: string; surf: Solid['surf'] } => {
    const k = s.surf?.k
    if (k === SURF.facade || k === SURF.plaster) return { c: mix(tint(s.c), WEATHER, 0.35), surf: { k: SURF.masonry, s: MASONRY.rustic, a: 0.5, b: 0.9 } }
    return { c: tint(s.c), surf: s.surf }
  }
  // A pavement nobody keeps: the paving shader robs slabs out of it in patches (the surface's `b` says how far gone)
  const robbed = (s: BlockSolid): Solid['top'] => {
    const face = s.top ?? s.surf
    return face?.k === SURF.paving ? { ...face, b: rng.range(0.55, 1) } : s.top
  }
  const heap = (x: number, z: number, y: number, r: number, g: number | undefined) => {
    for (const m of rubbleHeap(x, z, y, r, rng)) {
      m.g = g ?? y
      moundSolids.add(m)
      out.push(m)
    }
  }
  /** A wall in stretches of uneven height along its length, some down to nothing, a broken end stepping down in courses */
  const brokenWall = (s: BlockSolid, gY: number) => {
    const rot = s.rot ?? 0, cs = Math.cos(rot), sn = Math.sin(rot)
    const alongX = s.w >= s.d
    const long = alongX ? s.w : s.d
    const face = stripped(s)
    const n = long > 6 ? clamp(Math.round(long / 4.4), 2, 8) : 1
    let k = rng.range(0.3, 0.85)
    for (let i = 0; i < n; i++) {
      k = n === 1 ? rng.range(0.25, 0.85) : clamp(k + rng.range(-0.26, 0.26), 0.15, 0.9)
      if (rng.chance(0.15 + decay * 0.25)) continue
      const a = -long / 2 + (long / n) * (i + 0.5)
      const pieceH = Math.max(0.6, s.h * k * (1 - decay * 0.45))
      const segLen = (long / n) * 0.98
      const px = s.x + (alongX ? a * cs : -a * sn)
      const pz = s.z + (alongX ? a * sn : a * cs)
      const piece = {
        x: px, y: s.y, z: pz,
        w: alongX ? segLen : s.w, d: alongX ? s.d : segLen, h: pieceH, rot,
        c: n > 1 ? shade(face.c, rng.range(0.95, 1.04)) : face.c, surf: face.surf, top: s.top ?? CORE_TOP, g: s.g, life: s.life,
      }
      if (s.t === 'bevel') pushOut({ ...piece, t: 'bevel', bevel: s.bevel, detail: s.detail }, s)
      else pushOut({ ...piece, t: 'box' }, s)
      // Jagged masonry cresting courses on top of broken stretches so wall tops step naturally instead of flat lids
      if (pieceH > 1.8 && segLen > 2.2 && rng.chance(0.55)) {
        const crestLen = segLen * rng.range(0.32, 0.56)
        const shift = (rng.chance(0.5) ? -1 : 1) * (segLen * 0.5 - crestLen * 0.5)
        const crestH = Math.min(1.15, Math.max(0.38, pieceH * rng.range(0.14, 0.28)))
        pushOut({
          t: 'box',
          x: px + (alongX ? shift * cs : -shift * sn),
          y: s.y + pieceH,
          z: pz + (alongX ? shift * sn : shift * cs),
          w: alongX ? crestLen : s.w * 0.92,
          d: alongX ? s.d * 0.92 : crestLen,
          h: crestH,
          rot,
          c: shade(face.c, rng.range(0.92, 1.02)),
          surf: face.surf,
          top: CORE_TOP,
          g: s.g,
          life: s.life,
        }, s)
      }
    }
    if (s.w * s.d > 42 && mounds < 18 && s.y <= gY + 0.7) {
      mounds++
      heap(s.x + rng.range(-2, 2), s.z + rng.range(-2, 2), gY, Math.min(Math.min(s.w, s.d) * 0.5, 4.6), s.g)
    }
  }
  /** The outer walls of a hall, open to the sky: corners outlast the middles, one side is often down to its footing */
  const brokenShell = (s: BlockSolid, gY: number) => {
    const rot = s.rot ?? 0, cs = Math.cos(rot), sn = Math.sin(rot)
    const th = clamp(Math.min(s.w, s.d) * 0.09, 0.7, 1.5)
    const face = stripped(s)
    const sides: [number, number, number, boolean][] = [
      [0, -s.d / 2 + th / 2, s.w, true], [0, s.d / 2 - th / 2, s.w, true],
      [-s.w / 2 + th / 2, 0, s.d - th * 2, false], [s.w / 2 - th / 2, 0, s.d - th * 2, false],
    ]
    let level = rng.range(0.35, 0.85)
    for (const [cu, cv, len, alongU] of sides) {
      if (len < 1) continue
      level = clamp(level + rng.range(-0.35, 0.3), 0.12, 0.9)
      const n = clamp(Math.round(len / 4.6), 2, 7)
      const seg = len / n
      let k = level
      for (let i = 0; i < n; i++) {
        k = clamp(k + rng.range(-0.24, 0.24), 0.08, 0.95)
        const corner = i === 0 || i === n - 1
        const breach = !corner && rng.chance(0.14 + decay * 0.12)
        const f = (corner ? Math.min(0.95, k + 0.18) : k) * (1 - decay * 0.4)
        // (whole courses: a broken wall ends on a bed joint)
        const h = breach ? rng.range(0.5, 1.1) : Math.max(0.8, Math.round(s.h * f * 2) / 2)
        const a = -len / 2 + seg * (i + 0.5)
        const place = (along: number, y: number, length: number, height: number) => {
          const u = alongU ? cu + along : cu, v = alongU ? cv : cv + along
          pushOut({
            t: 'box', x: s.x + u * cs - v * sn, y, z: s.z + u * sn + v * cs, w: alongU ? length : th, d: alongU ? th : length, h: height, rot,
            c: shade(face.c, rng.range(0.94, 1.04)), surf: face.surf, top: CORE_TOP, g: s.g, life: s.life,
          }, s)
        }
        place(a, s.y, seg + 0.02, h)
        // the broken end of a stretch steps down in courses rather than in one cliff
        if (!breach && h > 2.2 && rng.chance(0.55)) {
          const sl = seg * rng.range(0.3, 0.5)
          place(a + (rng.chance(0.5) ? -1 : 1) * (seg / 2 - sl / 2), s.y + h, sl, Math.min(1.5, Math.max(0.5, Math.round(h * rng.range(0.14, 0.3) * 2) / 2)))
        }
      }
    }
    if (s.w * s.d > 48 && mounds < 18 && s.y <= gY + 0.7) {
      mounds++
      // fallen vault and wall lie against the inside of a standing side
      const side = rng.chance(0.5) ? -1 : 1
      const r = clamp(Math.min(s.w, s.d) * 0.28, 1.8, 5.2)
      const u = rng.range(-0.28, 0.28) * s.w, v = side * (s.d / 2 - th - r * 0.45)
      heap(s.x + u * cs - v * sn, s.z + u * sn + v * cs, gY, r, s.g)
    }
  }
  /**
   * Subtle soil and moss drifts tucked into corners of a ruined platform or pavement: compact irregular patches
   * (never giant 10-20m flat discs) in dull olive-earth tones.
   */
  const turfOn = (host: BlockSolid) => {
    const rot = host.rot ?? 0, cs = Math.cos(rot), sn = Math.sin(rot)
    const area = host.w * host.d
    const patches = area > 1500 ? rng.int(3, 5) : area > 400 ? rng.int(2, 4) : rng.int(1, 2)
    const size = Math.min(host.w, host.d)
    for (let p = 0; p < patches; p++) {
      // Bias drifts near edges/corners where windblown soil gathers against broken curbs
      const edgeU = (rng.chance(0.5) ? -1 : 1) * rng.range(0.20, 0.44)
      const edgeV = (rng.chance(0.5) ? -1 : 1) * rng.range(0.18, 0.44)
      const cu = edgeU * host.w, cv = edgeV * host.d
      const r = clamp(size * rng.range(0.035, 0.085), 0.55, 1.85)
      const stretch = rng.range(0.8, 1.4)
      const pts: V2[] = []
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, rr = r * rng.range(0.72, 1.16)
        const u = clamp(cu + Math.cos(a) * rr * stretch, -host.w / 2 + 0.2, host.w / 2 - 0.2)
        const v = clamp(cv + Math.sin(a) * rr / stretch, -host.d / 2 + 0.2, host.d / 2 - 0.2)
        pts.push([host.x + u * cs - v * sn, host.z + u * sn + v * cs])
      }
      turf.push({ host, patch: { t: 'ext', pts, y: host.y + host.h - 0.015, h: 0.035, c: shade(TURF, rng.range(0.86, 1.04)), surf: { k: SURF.paving, s: PAVING.earth, a: 0.5 }, g: host.g, life: host.life } })
    }
  }

  for (const s of solids) {
    const gY = solidGround(s, ground)

    // Preserve intact living trees (trunk + full canopy; elevated terrace trees still face gravity pass!)
    if (livingTreeParts.has(s)) {
      pushOut({ ...s }, s)
      continue
    }

    // Preserve grounded vegetation (curbed lawn beds, ground moss cushions); let elevated ivy face wall-support pass
    if (isFoliage(s)) {
      if (s.y <= gY + 1.6) pushOut({ ...s }, s)
      else if (s.surf?.s === 1) pushOut({ ...s }, s) // climbing ivy: kept only if backing wall survives
      continue
    }

    // Drop perishable roofs, timber soffits/wall-plates/balconies/counters, and cloth awnings
    // (preserve rare monumental concrete/lead domes & vaults h > 12 via the switch below)
    if (isPerishable(s) && !((s.t === 'dome' || s.t === 'vault') && s.h > 12)) {
      continue
    }

    // Drop decorative / ornamental detail solids (statues, quadrigas, tympanum shadow panels, acroteria,
    // antefixes, clipei shields, merlons, window boxes). Grounded ashlar/paving curbs & empty statue pedestals stay.
    if (s.detail) {
      const groundedMasonry =
        s.y <= gY + 1.45 &&
        (s.surf?.k === SURF.masonry || s.surf?.k === SURF.paving || s.top?.k === SURF.paving) &&
        (s.t === 'box' || s.t === 'bevel')
      if (groundedMasonry) {
        pushOut({ ...s, c: tint(s.c) }, s)
      }
      continue
    }

    switch (s.t) {
      case 'gable': case 'hip': case 'pyr': case 'dome': case 'vault':
        // roofs and vaults fall first; a great dome or vault may survive (the Pantheon, the Basilica of Maxentius)
        if ((s.t === 'dome' || s.t === 'vault') && s.h > 12 && rng.chance(0.35 * (1 - decay))) {
          pushOut({ ...s, c: tint(s.c) }, s)
        }
        break
      case 'column': case 'cyl': {
        if (s.t === 'cyl' && s.r > 6) {
          // A round hall or drum stands as a broken ring of wall, open to the sky: lengths of it at different heights,
          // one down to its footing. Cut flat as a solid drum it was a coloured disc from the air.
          const th = clamp(s.r * 0.12, 0.9, 2.2)
          const n = clamp(Math.round(s.r * 0.8), 6, 12)
          let k = rng.range(0.45, 0.85)
          for (let i = 0; i < n; i++) {
            k = clamp(k + rng.range(-0.3, 0.28), 0.14, 0.92)
            const low = rng.chance(0.16)
            const h = low ? rng.range(0.6, 1.2) : Math.max(0.8, Math.round(s.h * k * (1 - decay * 0.4) * 2) / 2)
            pushOut({
              t: 'ring', x: s.x, y: s.y, z: s.z, rx: s.r, rz: s.r, th, h, seg: Math.max(24, s.seg ?? 32),
              a0: (i / n) * Math.PI * 2, a1: ((i + 1) / n) * Math.PI * 2, c: shade(tint(s.c), rng.range(0.95, 1.04)), surf: s.surf, g: s.g, life: s.life,
            }, s)
          }
          if (mounds < 8 && s.y <= gY + 0.7) {
            mounds++
            const a = rng() * Math.PI * 2, r = clamp(s.r * 0.4, 2.2, 6)
            heap(s.x + Math.cos(a) * (s.r - th - r * 0.5), s.z + Math.sin(a) * (s.r - th - r * 0.5), gY, r, s.g)
          }
          break
        }
        // Small un-surfaced elevated cylinders (e.g. non-detail statue figures / finials in generic landmarks)
        if (s.t === 'cyl' && s.r < 0.32 && s.y > gY + 1.45 && !s.surf) break
        if (sector) {
          // the engaged columns of a ring go with their wall
          if (inSector(s.x, s.z) && s.y > sector.base + 1) break
          pushOut({ ...s, c: tint(s.c) }, s)
          break
        }
        const r = rng()
        if (r < 0.3 + decay * 0.3) {
          // fallen: a few drums lying on the ground / deck
          if (s.r >= 0.5 && s.h > 4 && fallen < 14 && rng.chance(0.6)) {
            fallen++
            const ang = rng() * Math.PI
            pushOut({ t: 'box', x: s.x + Math.cos(ang) * s.h * 0.3, y: s.y, z: s.z + Math.sin(ang) * s.h * 0.3, w: s.h * 0.45, d: s.r * 1.7, h: s.r * 1.6, rot: ang, c: tint(s.c), g: s.g, surf: s.surf }, s)
          }
        } else if (r < 0.62 + decay * 0.2) {
          pushOut({ t: 'cyl', x: s.x, y: s.y, z: s.z, r: s.r, r2: s.r * 0.92, h: s.h * rng.range(0.25, 0.7), seg: 8, c: tint(s.c), g: s.g, surf: s.surf }, s)
        } else {
          pushOut({ ...s, c: tint(s.c) }, s)
        }
        break
      }
      case 'box':
      case 'bevel': {
        // Grounded paving slabs, podium steps, stylobates, and low curbs stay intact. A wide pavement is no longer
        // swept: soil lies on it, its colour goes toward the earth and turf takes it in patches.
        if (s.h < 1.2 && s.y <= gY + 1.45) {
          if (s.w * s.d > 120 && Math.min(s.w, s.d) > 6) {
            const kept: BlockSolid = { ...s, c: mix(tint(s.c), '#8f8a68', 0.3), top: robbed(s) }
            pushOut(kept, s)
            if (!s.detail) turfOn(kept)
          } else pushOut({ ...s, c: tint(s.c) }, s)
          break
        }
        // Elevated thin slabs/entablatures/cornices/architraves (y > ground + 1.45, h < 1.2):
        // Drop decorative/un-textured friezes, copings & statue fragments immediately; keep structural
        // masonry/paving decks ONLY if they pass the strict load-bearing support pass below.
        if (s.h < 1.2) {
          const structuralStone = s.surf?.k === SURF.masonry || s.top?.k === SURF.paving
          if (structuralStone && Math.max(s.w, s.d) >= 1.2) {
            pushOut({ ...s, c: tint(s.c) }, s)
          }
          break
        }
        if (Math.min(s.w, s.d) > 5.5) {
          // wide both ways: a podium or platform if it is low or carries a building (solid through: it stands, worn,
          // and turf takes its top), otherwise a hall, whose outer walls stand open to the sky
          if (s.h < 3.2 || (s.h <= 7.5 && s.y <= gY + 0.7 && carries(s))) {
            const kept: BlockSolid = { ...s, c: mix(tint(s.c), '#8f8a68', 0.2), top: robbed(s) }
            pushOut(kept, s)
            if (s.w * s.d > 30 && rng.chance(0.8)) turfOn(kept)
          } else brokenShell(s, gY)
          break
        }
        brokenWall(s, gY)
        break
      }
      case 'frustum': {
        // Wide monumental battered halls/substructures (e.g. Tabularium): never leave a giant smooth flat grey lid
        // from the air; preserve a weathered turf-overgrown base terrace ringed by uneven broken outer masonry walls.
        if (Math.min(s.w, s.d) > 6 && Math.min(s.w2, s.d2) > 5 && s.h > 4.5) {
          const baseH = Math.min(3.0, s.h * 0.32)
          const rawBase: BlockSolid = {
            t: 'box', x: s.x, y: s.y, z: s.z, w: s.w, d: s.d, h: baseH, rot: s.rot,
            c: mix(tint(s.c), '#8f8a68', 0.22), surf: s.surf, top: s.top, g: s.g, life: s.life,
          }
          const kept: BlockSolid = { ...rawBase, top: robbed(rawBase) }
          pushOut(kept, s)
          if (s.w * s.d > 30) turfOn(kept)
          const shellBox: BlockSolid = {
            t: 'box', x: s.x, y: s.y + baseH, z: s.z,
            w: (s.w + s.w2) * 0.5, d: (s.d + s.d2) * 0.5, h: s.h - baseH,
            rot: s.rot, c: s.c, surf: s.surf, g: s.g, life: s.life,
          }
          brokenShell(shellBox, gY)
        } else {
          pushOut({ ...s, h: s.h * rng.range(0.5, 0.85), c: tint(s.c) }, s)
        }
        break
      }
      case 'ext': {
        pushOut({ ...s, h: Math.max(0.6, s.h * rng.range(0.3, 0.7) * (1 - decay * 0.4)), c: tint(s.c) }, s)
        break
      }
      case 'arcade': {
        if (sector) {
          // on the fallen side only the lowest tier stands, broken; elsewhere the arcades stand whole
          if (inSector(s.x, s.z)) {
            if (s.y > sector.base + 1) break
            pushOut({ ...s, h: s.h * rng.range(0.55, 0.85), c: tint(s.c) }, s)
          } else pushOut({ ...s, c: tint(s.c) }, s)
          break
        }
        // an arcade loses its upper courses, and falls in runs: a few bays stand to one height, the next to another,
        // and of a run that fell only the stumps of its piers are left (never one level top from end to end)
        if (s.n < 4) {
          const keep = rng.range(0.45, 0.9) * (1 - decay * 0.35)
          pushOut({ ...s, h: Math.max(s.ah + s.aw * 0.6, s.h * keep), c: tint(s.c) }, s)
          break
        }
        const rot = s.rot ?? 0, cs = Math.cos(rot), sn = Math.sin(rot)
        const bay = s.w / s.n
        const runs = s.n >= 9 ? 3 : 2
        let first = 0
        for (let r = 0; r < runs; r++) {
          const bays = r === runs - 1 ? s.n - first : Math.max(1, Math.round((s.n / runs) * rng.range(0.7, 1.3)))
          if (bays <= 0 || first >= s.n) break
          const count = Math.min(bays, s.n - first)
          const u = -s.w / 2 + bay * (first + count / 2)
          if (rng.chance(0.2 + decay * 0.15)) {
            const pier = Math.max(0.5, bay - s.aw)
            for (let b = 0; b <= count; b++) {
              if (rng.chance(0.3)) continue
              const pu = -s.w / 2 + bay * (first + b)
              pushOut({ t: 'box', x: s.x + pu * cs, y: s.y, z: s.z + pu * sn, w: pier, d: s.d, h: Math.max(0.5, s.ah * rng.range(0.2, 0.7)), rot, c: tint(s.c), surf: s.surf, g: s.g, life: s.life }, s)
            }
          } else {
            const keep = rng.range(0.45, 0.95) * (1 - decay * 0.35)
            pushOut({ ...s, x: s.x + u * cs, z: s.z + u * sn, w: bay * count, n: count, h: Math.max(s.ah + s.aw * 0.6, s.h * keep), c: tint(s.c) }, s)
          }
          first += count
        }
        break
      }
      case 'ring': {
        // the ring's wall: part stands, part is a broken stump (the fallen side for a great ring)
        const a0 = s.a0 ?? 0, a1 = s.a1 ?? Math.PI * 2
        const span = a1 - a0
        const TAU = Math.PI * 2
        let f0: number, f1: number
        if (sector) {
          f0 = sector.a0 - (s.rot ?? 0)
          while (f0 < a0) f0 += TAU
          while (f0 >= a0 + TAU) f0 -= TAU
          f1 = f0 + sector.span
        } else {
          f0 = a0 + span * rng.range(0.15, 0.45)
          f1 = f0 + span * rng.range(0.2, 0.4)
        }
        // what stands on the fallen side: nothing above the ground tier, a stump at the ground
        const raised = !!sector && s.y > sector.base + 1
        const stump = s.h * rng.range(0.2, 0.45)
        const later = sector ? s.h : s.h * rng.range(0.6, 0.95) * (1 - decay * 0.3)
        const piece = (b0: number, b1: number, h: number) => {
          const lo = Math.max(a0, b0), hi = Math.min(a1, b1)
          if (hi - lo > 0.01 && h > 0) pushOut({ ...s, a0: lo, a1: hi, h, c: tint(s.c) }, s)
        }
        const fallenSide = (b0: number, b1: number) => { if (!raised) piece(b0, b1, stump) }
        if (f1 <= a0 + TAU || span < TAU - 0.01) {
          piece(a0, f0, s.h)
          fallenSide(f0, f1)
          piece(f1, a1, later)
        } else {
          // the fallen stretch wraps past the end of a full ring
          fallenSide(f0, a1)
          fallenSide(a0, f1 - TAU)
          piece(f1 - TAU, f0, s.h)
        }
        break
      }
    }
  }

  // --- Post-pass: Exact bottom-up y-sorted DAG gravity & load-bearing support pruning ---
  // Because every load-bearing support strictly satisfies `b.y < s.y - 0.04`, processing structural
  // solids in ascending `s.y` order converges to the exact global fixed point in ONE pass — even
  // for 40-step hillside staircases or multi-tier towers — guaranteeing ZERO floating solids.
  const structuralSorted = out
    .filter(s => !moundSolids.has(s) && !isFoliage(s))
    .sort((a, b) => a.y - b.y)

  const keptStructural: Solid[] = []
  const keptBounds: { cx: number; cz: number; r: number }[] = []
  const keptSet = new Set<Solid>()

  for (const s of structuralSorted) {
    const gY = solidGround(s, ground)
    const sb = bounds2D(s)
    // Directly grounded solids (within 0.70 m of local ground/step) need no lower solid
    if (s.y <= gY + 0.70) {
      keptStructural.push(s)
      keptBounds.push(sb)
      keptSet.add(s)
      continue
    }

    // Structural solid above ground: check physical support strictly below s.y among already-kept solids
    const { pts, minRatio, requireEnds, requireBothSides } = supportSamplePoints(s)
    const pad = (s.t === 'box' || s.t === 'bevel') && s.h < 1.2 ? 0.55 : 0.75

    const candidates: number[] = []
    for (let j = 0; j < keptStructural.length; j++) {
      const b = keptStructural[j]
      const bSrc = outToInput.get(b)
      if (bSrc && treeTrunks.has(bSrc)) continue
      if (b.y >= s.y - 0.04) continue
      if (b.y + b.h < s.y - 0.28) continue
      const bb = keptBounds[j]
      if (Math.hypot(sb.cx - bb.cx, sb.cz - bb.cz) > sb.r + bb.r + pad + 0.5) continue
      candidates.push(j)
    }

    if (candidates.length === 0) continue

    let supportedCount = 0
    const hitFlags: boolean[] = new Array(pts.length).fill(false)
    for (let pIdx = 0; pIdx < pts.length; pIdx++) {
      const [px, pz] = pts[pIdx]
      for (let ci = 0; ci < candidates.length; ci++) {
        if (footprintCovers(keptStructural[candidates[ci]], px, pz, pad)) {
          hitFlags[pIdx] = true
          supportedCount++
          break
        }
      }
    }

    let ok = supportedCount / pts.length >= minRatio
    if (ok && requireEnds && pts.length >= 2) {
      if (!hitFlags[0] || !hitFlags[pts.length - 1]) ok = false
    }
    if (ok && requireBothSides && pts.length === 8) {
      const sideA = (hitFlags[0] ? 1 : 0) + (hitFlags[1] ? 1 : 0) + (hitFlags[2] ? 1 : 0) + (hitFlags[3] ? 1 : 0)
      const sideB = (hitFlags[4] ? 1 : 0) + (hitFlags[5] ? 1 : 0) + (hitFlags[6] ? 1 : 0) + (hitFlags[7] ? 1 : 0)
      if (sideA < 3 || sideB < 3) ok = false
    }

    if (ok) {
      keptStructural.push(s)
      keptBounds.push(sb)
      keptSet.add(s)
    }
  }

  // Second linear sweep: keep mounds, grounded foliage, crowns of surviving tree trunks, and wall-supported ivy
  const active: Solid[] = [...keptStructural]
  for (const s of out) {
    if (moundSolids.has(s)) {
      active.push(s)
      continue
    }
    if (!isFoliage(s)) continue
    const src = outToInput.get(s)
    if (src && treeCrownOwner.has(src)) {
      const trunkSrc = treeCrownOwner.get(src)!
      const trunkOut = inputToOut.get(trunkSrc)
      if (trunkOut && keptSet.has(trunkOut)) active.push(s)
      continue
    }
    const gY = solidGround(s, ground)
    if (s.y <= gY + 1.6) {
      active.push(s)
      continue
    }
    // Elevated climbing ivy: require a surviving structural solid directly behind it at height s.y
    const sb = bounds2D(s)
    for (let j = 0; j < keptStructural.length; j++) {
      const b = keptStructural[j]
      if (b.y > s.y + 0.25 || b.y + b.h < s.y + s.h * 0.25) continue
      const bb = keptBounds[j]
      if (Math.hypot(sb.cx - bb.cx, sb.cz - bb.cz) > sb.r + bb.r + 1.35) continue
      if (footprintCovers(b, sb.cx, sb.cz, 1.25)) {
        active.push(s)
        break
      }
    }
  }

  for (const t of turf) if (keptSet.has(t.host)) active.push(t.patch)

  // scrub growing out of the rubble (placed on each solid's actual local ground gY with foliage shader)
  const plants = Math.min(14, Math.max(2, Math.round(solids.length / 6)))
  for (let i = 0; i < plants; i++) {
    const s = solids[rng.int(0, solids.length - 1)]
    if (!('x' in s)) continue
    const gY = solidGround(s, ground)
    const x = s.x + rng.range(-4, 4), z = s.z + rng.range(-4, 4)
    active.push({
      t: 'dome', x, y: gY, z, r: rng.range(0.8, 2.2), h: rng.range(0.6, 1.6), seg: 8,
      c: shade(SCRUB, rng.range(0.85, 1.1)), surf: { k: SURF.foliage, s: 0, a: 0.5 }, g: s.g,
    })
  }
  return active
}

/**
 * Fallen masonry after centuries: two to four low rounded heaps run together, earthed over and going green, never a
 * pyramid (which reads as a tent pitched in the ruin).
 */
function rubbleHeap(x: number, z: number, y: number, r: number, rng: Rng): Solid[] {
  const heaps: Solid[] = []
  const n = rng.int(2, 4)
  for (let i = 0; i < n; i++) {
    const rr = r * rng.range(0.34, 0.62)
    heaps.push({
      t: 'dome', x: x + rng.range(-0.45, 0.45) * r, y: y - 0.25, z: z + rng.range(-0.45, 0.45) * r, r: rr, h: Math.min(2.2, rr * rng.range(0.3, 0.55)) + 0.25, seg: 7,
      c: mix(shade(WEATHER, rng.range(0.9, 1.04)), '#7a7b55', rng.range(0.2, 0.62)), surf: { k: SURF.paving, s: PAVING.earth, a: 0.5 }, g: y,
    })
  }
  return heaps
}
