// A building after it fell to ruin: the roofs fall in, walls break to uneven heights, columns topple,
// rubble piles up and plants take hold. Applied to the solids a landmark, wall or house is made of.
// A great ring of arcades (an amphitheater, a theater) collapses along one side and stands on the
// other, as the Colosseum's outer wall did.
import type { Rng } from './rng'
import { mix, shade, type Solid } from './solids'

const WEATHER = '#8d8576'
const SCRUB = '#6f7f4a'

export function ruinify(solids: Solid[], rng: Rng, ground: number, decay = 0.5): Solid[] {
  const out: Solid[] = []
  const tint = (c: string) => mix(c, WEATHER, 0.22)
  let mounds = 0
  let fallen = 0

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

  for (const s of solids) {
    switch (s.t) {
      case 'gable': case 'hip': case 'pyr': case 'dome': case 'vault':
        // roofs and vaults fall first; a great dome or vault may survive (the Pantheon, the Basilica of Maxentius)
        if ((s.t === 'dome' || s.t === 'vault') && s.h > 12 && rng.chance(0.35 * (1 - decay))) out.push({ ...s, c: tint(s.c) })
        break
      case 'column': case 'cyl': {
        if (s.t === 'cyl' && s.r > 6) {
          // round buildings: towers and drums stand broken
          out.push({ ...s, h: s.h * rng.range(0.45, 0.85) * (1 - decay * 0.4), r2: undefined, c: tint(s.c) })
          break
        }
        if (sector) {
          // the engaged columns of a ring go with their wall
          if (inSector(s.x, s.z) && s.y > sector.base + 1) break
          out.push({ ...s, c: tint(s.c) })
          break
        }
        const r = rng()
        if (r < 0.3 + decay * 0.3) {
          // fallen: a few drums lying on the ground
          if (s.r >= 0.5 && s.h > 4 && fallen < 14 && rng.chance(0.6)) {
            fallen++
            const ang = rng() * Math.PI
            out.push({ t: 'box', x: s.x + Math.cos(ang) * s.h * 0.3, y: s.y, z: s.z + Math.sin(ang) * s.h * 0.3, w: s.h * 0.45, d: s.r * 1.7, h: s.r * 1.6, rot: ang, c: tint(s.c) })
          }
        } else if (r < 0.62 + decay * 0.2) {
          out.push({ t: 'cyl', x: s.x, y: s.y, z: s.z, r: s.r, r2: s.r * 0.92, h: s.h * rng.range(0.25, 0.7), seg: 8, c: tint(s.c) })
        } else out.push({ ...s, c: tint(s.c) })
        break
      }
      case 'box':
      case 'bevel': {
        // walls break into stretches of different heights
        if (s.h < 1.2) { out.push({ ...s, c: tint(s.c) }); break }
        const pieces = s.w > 10 ? rng.int(2, 4) : 1
        const rot = s.rot ?? 0, cs = Math.cos(rot), sn = Math.sin(rot)
        for (let i = 0; i < pieces; i++) {
          const k = rng.range(0.25, 0.85) * (1 - decay * 0.45)
          if (rng.chance(0.15 + decay * 0.25)) continue
          const u = -s.w / 2 + (s.w / pieces) * (i + 0.5)
          const piece = {
            x: s.x + u * cs, y: s.y, z: s.z + u * sn, w: (s.w / pieces) * 0.98, d: s.d, h: Math.max(0.6, s.h * k), rot,
            c: tint(s.c), surf: s.surf, top: s.top,
          }
          if (s.t === 'bevel') out.push({ ...piece, t: 'bevel', bevel: s.bevel, life: s.life, g: s.g, detail: s.detail })
          else out.push({ ...piece, t: 'box' })
        }
        if (s.w * s.d > 60 && mounds < 8) { mounds++; out.push(...mound(s.x, s.z, ground, Math.min(s.w, s.d) * 0.5, rng)) }
        break
      }
      case 'frustum': {
        out.push({ ...s, h: s.h * rng.range(0.5, 0.85), c: tint(s.c) })
        break
      }
      case 'ext': {
        out.push({ ...s, h: Math.max(0.6, s.h * rng.range(0.3, 0.7) * (1 - decay * 0.4)), c: tint(s.c) })
        break
      }
      case 'arcade': {
        if (sector) {
          // on the fallen side only the lowest tier stands, broken; elsewhere the arcades stand whole
          if (inSector(s.x, s.z)) {
            if (s.y > sector.base + 1) break
            out.push({ ...s, h: s.h * rng.range(0.55, 0.85), c: tint(s.c) })
          } else out.push({ ...s, c: tint(s.c) })
          break
        }
        // an arcade loses its upper courses; some bays fall entirely
        const keep = rng.range(0.45, 0.9) * (1 - decay * 0.35)
        out.push({ ...s, h: Math.max(s.ah + s.aw * 0.6, s.h * keep), c: tint(s.c) })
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
          if (hi - lo > 0.01 && h > 0) out.push({ ...s, a0: lo, a1: hi, h, c: tint(s.c) })
        }
        const fallen = (b0: number, b1: number) => { if (!raised) piece(b0, b1, stump) }
        if (f1 <= a0 + TAU || span < TAU - 0.01) {
          piece(a0, f0, s.h)
          fallen(f0, f1)
          piece(f1, a1, later)
        } else {
          // the fallen stretch wraps past the end of a full ring
          fallen(f0, a1)
          fallen(a0, f1 - TAU)
          piece(f1 - TAU, f0, s.h)
        }
        break
      }
    }
  }
  // scrub growing out of the rubble
  const plants = Math.min(14, Math.max(2, Math.round(solids.length / 6)))
  for (let i = 0; i < plants; i++) {
    const s = solids[rng.int(0, solids.length - 1)]
    if (!('x' in s)) continue
    const x = s.x + rng.range(-4, 4), z = s.z + rng.range(-4, 4)
    out.push({ t: 'dome', x, y: ground, z, r: rng.range(0.8, 2.2), h: rng.range(0.6, 1.6), seg: 6, c: shade(SCRUB, rng.range(0.85, 1.1)) })
  }
  return out
}

function mound(x: number, z: number, y: number, r: number, rng: Rng): Solid[] {
  return [{ t: 'pyr', x: x + rng.range(-2, 2), y: y - 0.2, z: z + rng.range(-2, 2), w: r * 2, d: r * 1.6, h: Math.min(3, r * 0.35), rot: rng() * Math.PI, c: shade(WEATHER, rng.range(0.85, 1)) }]
}
