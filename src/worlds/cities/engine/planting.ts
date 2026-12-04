// The planting of the dense quarters: weeds, ivy and pots at the feet of the houses' real walls, and figs and vine
// pergolas in the light courts behind them. Placed by the foliage rules (tiny-glade-foliage-ivy-and-meadow): in broken
// clusters at wall feet, corners and tree bases, never as uniform tufts, never in a door's approach or a street's
// middle. Everything here is an instanced foliage prop (the Art DB's flora/u17_urban_planting.ts) drawn only near the
// camera, or a yard tree; nothing is meshed citywide.
import type { V2 } from './geo'
import type { Ground } from './ground'
import type { Obstacles } from './obstacles'
import type { PropInstance } from './props'
import { hashString, makeRng, type Rng } from './rng'
import { corners, type Solid } from './solids'
import type { Life } from './time'
import type { Culture } from './types'

/** A house's ground-floor walls as built: its frame and how far its real walls stand from its centre */
export interface HouseWalls {
  c: V2
  rot: number
  /** unit vector toward its street */
  front: V2
  /** the planes of its front and rear walls along `front`, and of its sides along (cos rot, sin rot), in metres */
  f: number
  b: number
  l: number
  r: number
  /** where its lot meets the street, along `front` (the kerb of the footway) */
  edge: number
  /** the foot of its walls */
  y: number
  life: Life
  /** a shop front: its whole width is counters and shutters */
  shop: boolean
  culture: Culture
  /** the district's wealth, density and planting (District.trees) */
  wealth: number
  density: number
  green: number
}

/**
 * Measure where a house's ground-floor walls actually stand (a blueprint sets back, recesses its shops, wraps a court):
 * the extent of its structural blocks rising from the ground, in the lot's frame.
 */
export function houseWallsOf(parts: Solid[], c: V2, rot: number, front: V2, w: number, d: number): { f: number; b: number; l: number; r: number } | null {
  const ax = Math.cos(rot), az = Math.sin(rot)
  let f = -Infinity, b = Infinity, l = Infinity, r = -Infinity
  const groundY = parts.length ? parts[0].g ?? 0 : 0
  for (const s of parts) {
    if (s.detail || s.lod === 'far' || (s.t !== 'box' && s.t !== 'bevel')) continue
    if (s.h < 2.2 || s.y - groundY > 0.9) continue
    for (const [x, z] of corners(s.x, s.z, s.w, s.d, s.rot)) {
      const dx = x - c[0], dz = z - c[1]
      const pf = dx * front[0] + dz * front[1], pa = dx * ax + dz * az
      f = Math.max(f, pf); b = Math.min(b, pf); l = Math.min(l, pa); r = Math.max(r, pa)
    }
  }
  if (!Number.isFinite(f) || f - b < 2 || r - l < 2) return null
  // never past the lot
  return { f: Math.min(f, d / 2 + 0.5), b: Math.max(b, -d / 2 - 0.5), l: Math.max(l, -w / 2 - 0.5), r: Math.min(r, w / 2 + 0.5) }
}

export interface PlantingInput {
  houses: HouseWalls[]
  ground: Ground
  obstacles: Obstacles
  seed: number
  w0: number
  w1: number
  /** plants a courtyard tree (a fig in a light court) */
  plantTree: (x: number, z: number, s: number, life: Life) => void
}

const PLANTED: Culture[] = ['roman', 'byzantine', 'greek', 'medieval', 'renaissance', 'early_modern', 'levantine']

/** A spatial index of the houses' footprints, to tell a party wall or a court from an open lane. */
class FootIndex {
  private cells = new Map<string, number[]>()
  constructor(private houses: HouseWalls[], private size = 24) {
    houses.forEach((h, i) => {
      const reach = Math.max(h.f - h.b, h.r - h.l)
      for (let x = Math.floor((h.c[0] - reach) / size); x <= Math.floor((h.c[0] + reach) / size); x++) {
        for (let z = Math.floor((h.c[1] - reach) / size); z <= Math.floor((h.c[1] + reach) / size); z++) {
          const k = `${x},${z}`
          let a = this.cells.get(k)
          if (!a) this.cells.set(k, (a = []))
          a.push(i)
        }
      }
    })
  }
  /** is p inside a house (other than `skip`) standing in the years of `life` */
  covered(p: V2, life: Life, skip: number): boolean {
    const a = this.cells.get(`${Math.floor(p[0] / this.size)},${Math.floor(p[1] / this.size)}`)
    if (!a) return false
    for (const i of a) {
      if (i === skip) continue
      const h = this.houses[i]
      if (h.life.to <= life.from || h.life.from >= life.to) continue
      const dx = p[0] - h.c[0], dz = p[1] - h.c[1]
      const pf = dx * h.front[0] + dz * h.front[1], pa = dx * Math.cos(h.rot) + dz * Math.sin(h.rot)
      if (pf < h.f + 0.15 && pf > h.b - 0.15 && pa > h.l - 0.15 && pa < h.r + 0.15) return true
    }
    return false
  }
}

export function placeUrbanPlanting(inp: PlantingInput): PropInstance[] {
  const out: PropInstance[] = []
  const index = new FootIndex(inp.houses)
  const { ground, obstacles } = inp
  const courts = new Set<string>()

  const open = (p: V2, life: Life, skip: number) => {
    if (ground.wet(p[0], p[1]) || index.covered(p, life, skip)) return false
    const hits = obstacles.covering([p], o => o.kind === 'street' || o.kind === 'green')
    return !hits.some(o => o.life.to > life.from && o.life.begun < life.to)
  }
  const put = (kind: string, p: V2, r: number, s: number, life: Life) => {
    out.push({ kind, x: p[0], y: ground.height(p[0], p[1]), z: p[1], s, r, from: life.from, to: life.to })
  }
  /** a broken wall-foot cluster: one lead plant/ivy/moss and smaller tufts/moss cushions strung along the wall */
  const cluster = (p: V2, along: V2, out_: V2, life: Life, lead: string, rr: Rng) => {
    const yaw = Math.atan2(out_[0], out_[1])
    put(
      lead,
      p,
      yaw + (lead === 'wall-ivy' ? (rr() - 0.5) * 0.14 : (rr() - 0.5) * 0.3),
      lead === 'wall-ivy' ? 0.90 + rr() * 0.42 : lead === 'moss-cushion' ? 0.85 + rr() * 0.55 : 0.8 + rr() * 0.45,
      life,
    )
    const n = rr.int(1, lead === 'wall-weeds' || lead === 'wall-acanthus' ? 3 : 4)
    for (let i = 0; i < n; i++) {
      const t = (rr() < 0.5 ? -1 : 1) * (0.3 + rr() * 0.85)
      const q: V2 = [p[0] + along[0] * t + out_[0] * rr() * 0.14, p[1] + along[1] * t + out_[1] * rr() * 0.14]
      if (!open(q, life, -1)) continue
      const pick = rr()
      const kind = pick < 0.34 ? 'moss-cushion'
        : pick < 0.62 ? 'wall-grass'
          : pick < 0.78 ? 'wall-acanthus'
            : pick < 0.92 ? 'wall-weeds'
              : 'wildflowers'
      put(kind, q, yaw + (rr() - 0.5) * 0.8, 0.65 + rr() * 0.52, life)
    }
  }

  inp.houses.forEach((h, i) => {
    if (!PLANTED.includes(h.culture)) return
    const life: Life = { begun: h.life.begun, from: Math.max(h.life.from, inp.w0 - 1), to: Math.min(h.life.to, inp.w1 + 1) }
    if (life.to <= life.from) return
    const rr = makeRng(hashString(`${inp.seed}|plant|${h.c[0].toFixed(1)}|${h.c[1].toFixed(1)}`))
    const a: V2 = [Math.cos(h.rot), Math.sin(h.rot)]
    const fr = h.front
    const at = (pf: number, pa: number): V2 => [h.c[0] + fr[0] * pf + a[0] * pa, h.c[1] + fr[1] * pf + a[1] * pa]
    // how planted the quarter is: dense poor quarters have their weeds & moss; gardened ones their ivy, pots & vines
    const green = Math.min(1, 0.32 + h.green * 0.58 + (1 - h.density) * 0.35)
    const potLike = h.wealth * 0.5 + (h.shop ? -0.15 : 0.1)

    // the front: only at its two corners (the door and the shop counters take the middle)
    for (const side of [-1, 1]) {
      if (rr() > 0.52 + green * 0.38) continue
      const pa = side < 0 ? h.l + 0.3 + rr() * 0.45 : h.r - 0.3 - rr() * 0.45
      const probe = at(h.f + 0.20, pa)
      if (!open(probe, life, i)) continue
      const roll = rr()
      const lead = roll < 0.24 + green * 0.14 ? 'wall-ivy'
        : roll < 0.36 ? 'moss-cushion'
        : roll < 0.54 + potLike * 0.36 ? (rr() < 0.30 + h.wealth * 0.4 ? 'pot-rose' : 'pot-myrtle')
          : roll < 0.58 + potLike * 0.36 + h.wealth * 0.12 && !h.shop ? 'pot-laurel'
            : rr() < 0.45 ? 'wall-acanthus' : 'wall-weeds'
      // Seat climbing `wall-ivy` flush on the wall plane (+0.02m, not +0.20m floating!)
      const p = lead === 'wall-ivy' ? at(h.f + 0.02, pa) : probe
      cluster(p, a, fr, life, lead, rr)
    }

    // the kerb: grass, moss cushions and pellitory in the joint where the footway meets the street, off the door's line
    if (rr() < 0.38 + green * 0.35) {
      const k = rr.int(1, 3)
      const span = h.r - h.l
      const pa = (rr() < 0.5 ? h.l + span * (0.05 + rr() * 0.25) : h.r - span * (0.05 + rr() * 0.25))
      for (let j = 0; j < k; j++) {
        const p = at(Math.max(h.f + 0.4, h.edge) + 0.15 + rr() * 0.2, pa + (j - (k - 1) / 2) * (0.35 + rr() * 0.3))
        if (open(p, life, i)) {
          const rK = rr()
          put(rK < 0.38 ? 'moss-cushion' : rK < 0.78 ? 'wall-grass' : 'wall-weeds', p, rr() * Math.PI * 2, 0.55 + rr() * 0.4, life)
        }
      }
    }

    // the sides: where a lane or a gap runs beside the house (not a party wall), ivy, moss & weeds strung along wall foot
    for (const side of [-1, 1]) {
      const pa = side < 0 ? h.l : h.r
      const out_: V2 = [a[0] * side, a[1] * side]
      const probe = at((h.f + h.b) / 2, pa + side * 0.6)
      if (index.covered(probe, life, i)) continue
      const len = h.f - h.b
      const n = Math.floor(len / 5.5) + (rr() < 0.55 ? 1 : 0)
      for (let k = 0; k < n; k++) {
        if (rr() > 0.42 + green * 0.35) continue
        const pf = h.b + 0.5 + rr() * Math.max(0.1, len - 1.0)
        const probe = at(pf, pa + side * 0.20)
        if (!open(probe, life, i)) continue
        const rS = rr()
        const lead = rS < 0.34 + green * 0.14 ? 'wall-ivy' : rS < 0.54 ? 'moss-cushion' : rS < 0.74 ? 'wall-acanthus' : 'wall-weeds'
        const p = lead === 'wall-ivy' ? at(pf, pa + side * 0.02) : probe
        cluster(p, fr, out_, life, lead, rr)
      }
    }

    // the rear: a light court or a yard behind the house gets a fig or a vine pergola, wildflowers & climbing ivy
    const back: V2 = [-fr[0], -fr[1]]
    const mid = at(h.b - 0.6, (h.l + h.r) / 2)
    if (!index.covered(mid, life, i) && open(mid, life, i)) {
      const courtCentre = at(h.b - 2.2, (h.l + h.r) / 2)
      const key = `${Math.round(courtCentre[0] / 7)},${Math.round(courtCentre[1] / 7)}`
      const roomy = open(courtCentre, life, i) && open(at(h.b - 3.4, (h.l + h.r) / 2), life, i)
      if (roomy && !courts.has(key) && rr() < 0.55 + green * 0.35) {
        courts.add(key)
        if (rr() < 0.55) inp.plantTree(courtCentre[0], courtCentre[1], 0.5 + rr() * 0.25, life)
        else if (open(at(h.b - 2.4, (h.l + h.r) / 2 - 1.2), life, i) && open(at(h.b - 2.4, (h.l + h.r) / 2 + 1.2), life, i)) {
          put('vine-pergola', at(h.b - 1.9, (h.l + h.r) / 2), Math.atan2(back[0], back[1]), 0.9 + rr() * 0.15, life)
        }
        const wf = at(h.b - 1.4, (h.l + h.r) / 2 + (rr() - 0.5) * 1.4)
        if (open(wf, life, i)) put(rr() < 0.65 ? 'wildflowers' : 'poppies', wf, rr() * Math.PI * 2, 0.72 + rr() * 0.38, life)
      }
      for (let n = rr() < 0.45 + green * 0.3 ? 2 : 1; n > 0; n--) {
        if (rr() > 0.48 + green * 0.38) continue
        const pa = h.l + 0.4 + rr() * Math.max(0.1, h.r - h.l - 0.8)
        const probe = at(h.b - 0.20, pa)
        if (!open(probe, life, i)) continue
        const lead = rr() < 0.38 ? 'wall-ivy' : rr() < 0.58 ? 'moss-cushion' : rr() < 0.78 ? 'pot-myrtle' : 'wall-weeds'
        const p = lead === 'wall-ivy' ? at(h.b - 0.02, pa) : probe
        cluster(p, a, back, life, lead, rr)
      }
    }
  })
  return out
}
