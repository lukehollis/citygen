// The ground between the houses. Where the generator leaves open ground inside the built fabric (the middle of a
// block, the land between a lane and the river, a corner the streets miss), a city had its kitchen gardens and
// orchards, its work yards, woodpiles and hens, its wharves by the water, and in the modern city its car parks and
// lawns. Each open cell of some 11 m among the houses gets one of these, for as long as the houses round it stand,
// after the comparanda's gardens (Kingdoms and Castles' hedged plots, Settlement Survival's yards).
import type { V2 } from './geo'
import type { Ground } from './ground'
import type { Lot } from './houses'
import type { TreeInstance } from './land'
import type { Obstacles } from './obstacles'
import type { PropSpot } from './props'
import { hashString, makeRng } from './rng'
import { shade, SURF, PAVING, ROOF, type Solid } from './solids'
import type { Life } from './time'
import type { Culture, TreeKind } from './types'

const CELL = 11

/** the lots in a grid of 40 m cells, for quick tests of what stands near a point */
export class LotIndex {
  private cells = new Map<number, Lot[]>()
  private key(i: number, j: number) { return (i + 32768) * 65536 + (j + 32768) }
  add(l: Lot) {
    const r = Math.hypot(l.w, l.d) / 2
    for (let i = Math.floor((l.c[0] - r) / 40); i <= Math.floor((l.c[0] + r) / 40); i++) {
      for (let j = Math.floor((l.c[1] - r) / 40); j <= Math.floor((l.c[1] + r) / 40); j++) {
        const k = this.key(i, j), list = this.cells.get(k)
        if (list) list.push(l); else this.cells.set(k, [l])
      }
    }
  }
  /** the lots whose cell holds p */
  near(p: V2): Lot[] { return this.cells.get(this.key(Math.floor(p[0] / 40), Math.floor(p[1] / 40))) ?? [] }
}
const MED: Culture[] = ['roman', 'greek', 'byzantine', 'levantine', 'egyptian', 'islamic', 'ottoman', 'persian', 'mesopotamian', 'renaissance']
const DRY: Culture[] = ['egyptian', 'mesopotamian', 'persian', 'islamic', 'levantine']

export interface GapInput {
  lots: Lot[]
  lotCulture: (i: number) => Culture
  lotUse: (i: number) => string
  obstacles: Obstacles
  /** Auto-generated district lanes so gap gardens, sheds, woodpiles, and trees never land inside streets */
  laneIndex?: Obstacles
  ground: Ground
  /** the water of the era, for wharves */
  waters: { kind: string; pts: V2[]; width: number }[]
  radius: number
  seed: number
  w0: number
  w1: number
  biome: string
  eraTrees: TreeKind[]
}

export interface GapOutput { solids: Solid[]; trees: TreeInstance[]; spots: PropSpot[]; cells: number }

const MAX_CELLS = 26000

export function fillGaps(inp: GapInput): GapOutput {
  const out: GapOutput = { solids: [], trees: [], spots: [], cells: 0 }
  const { lots, ground, obstacles, laneIndex } = inp
  // the lots in cells of 30 m
  const H = 30
  const hash = new Map<number, number[]>()
  const key = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768)
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
  const lim = inp.radius * 1.3
  for (const [i, l] of lots.entries()) {
    if (l.life.to <= inp.w0 || l.life.begun >= inp.w1) continue
    const r = Math.hypot(l.w, l.d) / 2
    if (Math.abs(l.c[0]) > lim || Math.abs(l.c[1]) > lim) continue
    x0 = Math.min(x0, l.c[0]); x1 = Math.max(x1, l.c[0]); z0 = Math.min(z0, l.c[1]); z1 = Math.max(z1, l.c[1])
    for (let a = Math.floor((l.c[0] - r) / H); a <= Math.floor((l.c[0] + r) / H); a++) {
      for (let b = Math.floor((l.c[1] - r) / H); b <= Math.floor((l.c[1] + r) / H); b++) {
        const k = key(a, b)
        const list = hash.get(k)
        if (list) list.push(i); else hash.set(k, [i])
      }
    }
  }
  if (!Number.isFinite(x0)) return out
  const inLot = (p: V2, l: Lot, pad: number) => {
    const dx = p[0] - l.c[0], dz = p[1] - l.c[1]
    const c = Math.cos(l.rot), s = Math.sin(l.rot)
    const u = dx * c + dz * s, v = -dx * s + dz * c
    return Math.abs(u) <= l.w / 2 + pad && Math.abs(v) <= l.d / 2 + pad
  }
  const near = (p: V2, r: number) => {
    const found = new Set<number>()
    for (let a = Math.floor((p[0] - r) / H); a <= Math.floor((p[0] + r) / H); a++) {
      for (let b = Math.floor((p[1] - r) / H); b <= Math.floor((p[1] + r) / H); b++) {
        for (const i of hash.get(key(a, b)) ?? []) {
          const l = lots[i]
          if (Math.hypot(l.c[0] - p[0], l.c[1] - p[1]) < r + Math.max(l.w, l.d) / 2) found.add(i)
        }
      }
    }
    return [...found]
  }
  const nearWater = (p: V2, d: number) => inp.waters.some(w => {
    if (w.kind === 'river') {
      for (let i = 1; i < w.pts.length; i++) {
        const a = w.pts[i - 1], b = w.pts[i], ab: V2 = [b[0] - a[0], b[1] - a[1]]
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / Math.max(1e-6, ab[0] * ab[0] + ab[1] * ab[1])))
        if (Math.hypot(a[0] + ab[0] * t - p[0], a[1] + ab[1] * t - p[1]) < w.width / 2 + d) return true
      }
      return false
    }
    return w.pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < d + 30)
  })

  // outward from the centre, so a city with more open ground than the scene can hold fills its heart first
  const order: [number, number][] = []
  for (let gx = Math.floor(x0 / CELL) * CELL; gx < x1; gx += CELL) for (let gz = Math.floor(z0 / CELL) * CELL; gz < z1; gz += CELL) order.push([gx, gz])
  order.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))
  for (const [gx, gz] of order) {
    if (out.cells >= MAX_CELLS) break
    {
      const c: V2 = [gx + CELL / 2, gz + CELL / 2]
      const nb = near(c, 34)
      if (nb.length < 4) continue
      if (nb.some(i => inLot(c, lots[i], 3))) continue
      // open only where nothing else stands (a street, auto lane, landmark, wall, water, park, or mapped building)
      const life = neighbourhoodLife(nb.map(i => lots[i].life))
      if (obstacles.at(c).some(o => o.life.to > life.from && o.life.begun < life.to)) continue
      if (laneIndex?.at(c).some(o => o.life.to > life.from && o.life.begun < life.to)) continue
      if (ground.wet(c[0], c[1])) continue
      // the corners too: a cell half over a street or lane is no garden
      const corners: V2[] = [[c[0] - 4.4, c[1] - 4.4], [c[0] + 4.4, c[1] - 4.4], [c[0] + 4.4, c[1] + 4.4], [c[0] - 4.4, c[1] + 4.4]]
      if (corners.some(q => obstacles.at(q).some(o => (o.kind === 'street' || o.kind === 'landmark' || o.kind === 'building') && o.life.to > life.from && o.life.begun < life.to))) continue
      if (laneIndex && corners.some(q => laneIndex.at(q).some(o => o.life.to > life.from && o.life.begun < life.to))) continue
      if (corners.some(q => nb.some(i => inLot(q, lots[i], 0.5)))) continue
      out.cells++
      // the nearest house sets the culture, the use and the lie of the plot
      let best = nb[0], bd = Infinity
      for (const i of nb) { const d = Math.hypot(lots[i].c[0] - c[0], lots[i].c[1] - c[1]); if (d < bd) { bd = d; best = i } }
      const culture = inp.lotCulture(best), use = inp.lotUse(best), rot = lots[best].rot
      const rng = makeRng(hashString(`${inp.seed}|gap|${gx},${gz}`))
      plot(out, inp, c, rot, culture, use, life, rng, nearWater(c, 45))
    }
  }
  return out
}

/** the years a garden among these houses lasts: from when most of them stand to when the last goes */
function neighbourhoodLife(lives: Life[]): Life {
  const froms = lives.map(l => l.from).sort((a, b) => a - b)
  const from = froms[Math.floor(froms.length * 0.3)]
  const to = Math.max(...lives.map(l => l.to))
  return { begun: from, from, to }
}

function plot(out: GapOutput, inp: GapInput, c: V2, rot: number, culture: Culture, use: string, life: Life, rng: ReturnType<typeof makeRng>, water: boolean) {
  const { ground } = inp
  const along: V2 = [Math.cos(rot), Math.sin(rot)], across: V2 = [-along[1], along[0]]
  const at = (u: number, v: number): V2 => [c[0] + along[0] * u + across[0] * v, c[1] + along[1] * u + across[1] * v]
  const y = ground.height(c[0], c[1])
  const S = CELL - 0.8
  const modern = culture === 'modern' || culture === 'future' || inp.w0 >= 1900
  const med = MED.includes(culture), dry = DRY.includes(culture)
  const noKitchenBeds = culture === 'industrial' || culture === 'mesoamerican' || ['market', 'commercial', 'port', 'industrial', 'slum', 'religious', 'civic', 'palace'].includes(use)
  const g: Solid[] = []
  const spot = (slot: PropSpot['slot'], p: V2, r = rng() * 6.28) => out.spots.push({ slot, x: p[0], z: p[1], r, life, culture })
  const tree = (p: V2, s: number, fruit: boolean) => {
    const kind: TreeKind = fruit
      ? (dry ? rng.pick(['date_palm', 'fig', 'olive'] as TreeKind[]) : med ? rng.pick(['olive', 'fig', 'citrus'] as TreeKind[]) : culture === 'east_asian' ? rng.pick(['mulberry', 'cherry'] as TreeKind[]) : 'apple')
      : rng.pick(inp.eraTrees.length ? inp.eraTrees : ['plane'] as TreeKind[])
    out.trees.push({ kind, x: p[0], y: ground.height(p[0], p[1]), z: p[1], s, r: rng() * 6.28, from: life.from, to: life.to })
  }
  const pick = rng()
  if (water && (use === 'port' || use === 'commercial' || use === 'industrial' || use === 'market') && pick < 0.7) {
    // Only modern waterfront industrial yards extrude a raised slab; historic Roman/medieval stone quays & plazas
    // (such as Tiber Island) already sit on travertine/cobble paving, so never stamp raised brown dirt octagons on top.
    if (modern) {
      const h = S / 2, cut = S * 0.09
      const outline = [
        at(-h + cut, -h), at(h - cut * 0.8, -h + 0.12), at(h, -h + cut), at(h - 0.10, h - cut),
        at(h - cut, h), at(-h + cut * 0.9, h - 0.08), at(-h, h - cut), at(-h + 0.09, -h + cut),
      ]
      g.push({ t: 'ext', pts: outline, y: y - 0.25, h: 0.4, c: '#9a968e', top: { k: SURF.paving, s: PAVING.cobbles, a: 0.4 } })
    }
    for (let i = 0; i < 3; i++) spot('goods', at(rng.range(-S / 3, S / 3), rng.range(-S / 3, S / 3)), rot)
  } else if (modern) {
    if (pick < 0.62 && use !== 'garden') {
      // a paved urban court / car park
      g.push({ t: 'box', x: c[0], y: y - 0.25, z: c[1], w: S, d: S, h: 0.38, rot, c: '#8c8880', top: { k: SURF.paving, s: PAVING.asphalt, a: 0.4 } })
      for (const v of [-S / 4, S / 4]) for (const u of [-S / 3, 0, S / 3]) if (rng.chance(0.55)) spot('parked', at(u, v), rot + Math.PI / 2 + (rng() < 0.5 ? 0 : Math.PI))
    } else {
      // a small urban court with a tree or two
      g.push({ t: 'box', x: c[0], y: y - 0.25, z: c[1], w: S, d: S, h: 0.35, rot, c: '#9e9a90', top: { k: SURF.paving, s: PAVING.cobbles, a: 0.3 } })
      if (rng.chance(0.65)) tree(at(rng.range(-2, 2), rng.range(-2, 2)), rng.range(0.8, 1.1), false)
    }
  } else if (!noKitchenBeds && pick < 0.42) {
    // a kitchen garden: 2-3 soft irregular tilled-earth patches with typed earth surface (never dark SURF.plain planks)
    // and varied multi-lobe sage/olive herb & brassica clumps plus an organic grown hedgerow.
    const beds = Math.max(2, Math.min(3, Math.floor((S - 0.8) / 2.9)))
    const greens = dry ? ['#7c8a55', '#889460', '#6d7c4c'] : ['#5d7648', '#6e8250', '#6a8060', '#546c44', '#788856']
    const earthSurf = { k: SURF.paving, s: PAVING.earth, a: 0.4 }
    for (let i = 0; i < beds; i++) {
      const v = -S / 2 + 1.4 + i * ((S - 2.6) / Math.max(1, beds - 1)) * 0.86 + rng.range(-0.55, 0.55)
      const parts: [number, number][] = rng.chance(0.55)
        ? [[-S / 2 + 0.9 + rng.range(0, 0.7), -0.45 + rng.range(-0.4, 0.3)], [0.65 + rng.range(-0.2, 0.5), S / 2 - 0.9 - rng.range(0, 0.8)]]
        : [[-S / 2 + 1.0 + rng.range(0, 1.8), S / 2 - 1.0 - rng.range(0, 1.8)]]
      const crop = rng.pick(greens), fallow = rng.chance(0.24)
      for (const [u0, u1] of parts) {
        const len = u1 - u0
        if (len < 1.3) continue
        const hw = rng.range(0.48, 0.72)
        const outline: V2[] = ([[u0 + 0.22, -hw * 0.85], [u1 - 0.24, -hw * 0.92], [u1, -hw * 0.38], [u1 - 0.08, hw * 0.56], [u1 - 0.26, hw * 0.92], [u0 + 0.24, hw * 0.88], [u0 + 0.02, hw * 0.42], [u0 + 0.06, -hw * 0.46]] as [number, number][])
          .map(([du, dv]) => at(du, v + dv))
        g.push({ t: 'ext', pts: outline, y: y - 0.06, h: 0.09, c: shade('#8a775c', rng.range(0.92, 1.08)), top: earthSurf, surf: earthSurf, detail: true })
        if (fallow) continue
        const n = Math.max(3, Math.min(7, Math.round(len / rng.range(0.65, 0.95))))
        for (let j = 0; j < n; j++) {
          if (rng.chance(0.14)) continue
          const p = at(u0 + 0.24 + ((len - 0.48) * (j + 0.5)) / n + rng.range(-0.22, 0.22), v + rng.range(-0.28, 0.28))
          const r = rng.range(0.14, 0.26)
          g.push({ t: 'dome', x: p[0], y: y + 0.015, z: p[1], r, h: r * rng.range(0.55, 0.95), seg: 7, c: shade(crop, rng.range(0.86, 1.14)), surf: { k: SURF.foliage, s: 0, a: 0 }, detail: true })
        }
      }
    }
    const side = at(0, S / 2)
    const hedge = culture === 'prehistoric' || (!med && rng.chance(0.65))
    if (hedge) {
      // Irregular grown hedgerow: real painterly brush-leaf shrub instances (never giant faceted solid plastic domes!)
      let u = -S / 2 + 0.7
      while (u < S / 2 - 0.6) {
        const step = rng.range(1.15, 1.85)
        if (!rng.chance(0.22)) {
          const p = at(u, S / 2 + rng.range(-0.35, 0.35))
          if (!ground.wet(p[0], p[1])) {
            out.trees.push({ kind: 'shrub', x: p[0], y: ground.height(p[0], p[1]), z: p[1], s: rng.range(0.85, 1.35), r: rng() * 6.28, from: life.from, to: life.to })
          }
        }
        u += step
      }
    } else {
      // Weathered stone garden wall for Mediterranean plots
      g.push({ t: 'box', x: side[0], y: y - 0.1, z: side[1], w: S * 0.85, d: 0.34, h: med ? 1.55 : 1.05, rot, c: '#c5b79c', surf: { k: SURF.masonry, s: 0, a: 0.55, b: 1.1 }, detail: true })
    }
    if (rng.chance(0.45)) tree(at(rng.range(-S / 3, S / 3), S / 2 - 2), rng.range(0.55, 0.8), true)
    if (rng.chance(0.2)) spot('hens', at(rng.range(-S / 3, S / 3), -S / 3))
  } else if (pick < 0.62) {
    // an orchard corner: fruit trees in grass
    tree(at(-S / 4, -S / 4), rng.range(0.6, 0.85), true)
    tree(at(S / 4, S / 4), rng.range(0.6, 0.85), true)
    for (let i = 0; i < 3; i++) spot('lawn', at(rng.range(-S / 2.5, S / 2.5), rng.range(-S / 2.5, S / 2.5)))
    if (rng.chance(0.25)) spot('hens', at(0, 0))
  } else if (pick < 0.84) {
    // a work yard of beaten earth: a woodpile, a cart, washing, hens, a shed
    // (its trodden ground an irregular patch that lies on the ground, where the ground is level)
    if (culture !== 'prehistoric' && ground.slope(c[0], c[1]) < 0.08) spot('earth', c, rot)
    if (!dry) spot('woodpile', at(-S / 3, S / 3), rot)
    if (rng.chance(0.6)) spot('yard', at(rng.range(-1, 1), rng.range(-1.5, 1.5)), rot)
    if (rng.chance(0.4)) spot('hens', at(S / 4, -S / 4))
    if (rng.chance(0.5)) spot('goods', at(S / 3, S / 3), rot)
    if (rng.chance(0.35)) {
      const sp = at(-S / 4, -S / 4)
      if (culture === 'prehistoric') {
        // Open-sided Iron Age timber & reed-thatch hay/wood shelter (eaves >= 2.25 m so walking cameras clear cleanly)
        const postC = '#6b5139'
        for (const [pu, pv] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]]) {
          const pp = at(-S / 4 + pu, -S / 4 + pv)
          g.push({ t: 'cyl', x: pp[0], y, z: pp[1], r: 0.11, h: 2.28, seg: 6, c: postC, surf: { k: SURF.wood, s: 0, a: 0 }, detail: true })
        }
        g.push({ t: 'box', x: sp[0], y: y + 2.18, z: sp[1], w: 2.45, d: 2.05, h: 0.14, rot, c: postC, surf: { k: SURF.wood, s: 0, a: 0 }, detail: true })
        g.push({ t: 'gable', x: sp[0], y: y + 2.28, z: sp[1], w: 2.8, d: 2.3, h: 1.05, rot, c: '#a48e5e', surf: { k: SURF.roof, s: ROOF.thatch, a: 0.4, b: 1.05 } })
        g.push({ t: 'box', x: sp[0], y, z: sp[1], w: 1.6, d: 1.1, h: 0.72, rot, c: '#8b7148', surf: { k: SURF.wood, s: 0, a: 0 }, detail: true })
      } else {
        g.push({ t: 'box', x: sp[0], y, z: sp[1], w: 3, d: 2.4, h: 2.3, rot, c: med ? '#d4c6ab' : '#9c8669', surf: { k: SURF.plaster, s: 1, a: 0.3 } })
        g.push({ t: med ? 'hip' : 'gable', x: sp[0], y: y + 2.3, z: sp[1], w: 3.4, d: 2.8, h: 0.9, rot, c: med ? '#b5724e' : '#8a745b', surf: { k: SURF.roof, s: med ? ROOF.terracotta : ROOF.thatch, a: 0.4, b: 0.9 } })
      }
    }
  } else {
    // rough grass with a bush, a tree, flowers
    for (let i = 0; i < 5; i++) spot('lawn', at(rng.range(-S / 2.5, S / 2.5), rng.range(-S / 2.5, S / 2.5)))
    if (rng.chance(0.5)) tree(at(rng.range(-2, 2), rng.range(-2, 2)), rng.range(0.7, 1.0), false)
  }
  for (const s of g) { s.life = life; s.g = y }
  out.solids.push(...g)
}

/**
 * Chinampas: the raised beds of the lake towns (Tenochtitlan's margins, Xochimilco), long and narrow between channels of
 * water, planted with maize, beans, squash, amaranth, chillies and flowers (cempasúchil), and staked at their edges with
 * willows (the columnar ahuejote, Salix bonplandiana); the farmers' canoes in the channels. Laid out across a farmland
 * quarter of a lake city in its own lines
 */
export function chinampas(poly: V2[], angle: number, life: Life, ground: Ground, obstacles: Obstacles, lots: LotIndex, seed: string, owns: (p: V2) => boolean): GapOutput {
  const out: GapOutput = { solids: [], trees: [], spots: [], cells: 0 }
  const rng = makeRng(hashString(`chinampas|${seed}`))
  const along: V2 = [Math.cos(angle), Math.sin(angle)], across: V2 = [-along[1], along[0]]
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
  for (const p of poly) {
    const u = p[0] * along[0] + p[1] * along[1], v = p[0] * across[0] + p[1] * across[1]
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v)
  }
  const at = (u: number, v: number): V2 => [along[0] * u + across[0] * v, along[1] * u + across[1] * v]
  const BED_W = 6, CH = 3, BED_L = 42, CROSS = 5
  const near = (p: V2) => lots.near(p).some(l => l.life.to > life.from && l.life.from < life.to && Math.abs(l.c[0] - p[0]) < l.w / 2 + 6 && Math.abs(l.c[1] - p[1]) < l.d / 2 + 6)
  const CROPS = ['#6f8a3e', '#7f9a44', '#5f7f3a', '#8faa4c', '#6f8a3e', '#7f9a44', '#9a3a3a', '#e0a020', '#a8b050']
  for (let v = v0 + 2; v + BED_W < v1 && out.cells < 9000; v += BED_W + CH) {
    for (let u = u0 + 2; u + BED_L < u1 && out.cells < 9000; u += BED_L + CROSS) {
      const c = at(u + BED_L / 2, v + BED_W / 2)
      const corners = [at(u, v), at(u + BED_L, v), at(u + BED_L, v + BED_W), at(u, v + BED_W)]
      if (!corners.every(q => owns(q) && !ground.wet(q[0], q[1]))) continue
      if (corners.some(q => obstacles.at(q).some(o => o.kind !== 'green' && o.life.to > life.from && o.life.begun < life.to))) continue
      if (near(c)) continue
      out.cells++
      const y = ground.height(c[0], c[1])
      // the bed, raised above its channel, planted in rows of one crop or two
      const crop = rng.pick(CROPS), crop2 = rng.chance(0.4) ? rng.pick(CROPS) : crop
      out.solids.push({ t: 'box', x: c[0], y: y - 0.2, z: c[1], w: BED_L, d: BED_W, h: 0.75, rot: angle, c: '#6b5a42', life, g: y - 0.2 })
      for (let r = 0; r < 3; r++) {
        const rc = at(u + BED_L / 2, v + 1 + r * 2)
        out.solids.push({ t: 'box', x: rc[0], y: y + 0.55, z: rc[1], w: BED_L - 1.5, d: 1.1, h: crop === '#e0a020' ? 0.35 : 0.6, rot: angle, c: shade(r % 2 ? crop2 : crop, rng.range(0.94, 1.06)), surf: { k: SURF.foliage }, life, g: y, detail: r !== 1 })
      }
      // the channel beside it, and the cross channel at its end
      const ch = at(u + BED_L / 2, v + BED_W + CH / 2), cr = at(u + BED_L + CROSS / 2, v + BED_W / 2)
      out.solids.push({ t: 'box', x: ch[0], y: y - 0.25, z: ch[1], w: BED_L + CROSS, d: CH, h: 0.2, rot: angle, c: '#4f8f92', life, g: y - 0.25 })
      out.solids.push({ t: 'box', x: cr[0], y: y - 0.25, z: cr[1], w: CROSS, d: BED_W, h: 0.2, rot: angle, c: '#4f8f92', life, g: y - 0.25 })
      // willows staked along the bed's edges
      for (let k = 0; k < 3; k++) {
        if (!rng.chance(0.6)) continue
        const p = at(u + 3 + k * (BED_L - 6) / 2, v + (rng() < 0.5 ? 0.3 : BED_W - 0.3))
        out.trees.push({ kind: 'poplar', x: p[0], y: ground.height(p[0], p[1]), z: p[1], s: rng.range(0.7, 0.95), r: rng() * 6.28, from: life.from, to: life.to })
      }
      // a canoe in the channel now and then
      if (rng.chance(0.12)) {
        const p = at(u + rng.range(6, BED_L - 6), v + BED_W + CH / 2)
        out.spots.push({ slot: 'boat', x: p[0], z: p[1], r: -angle + (rng() < 0.5 ? 0 : Math.PI), life, culture: 'mesoamerican' })
      }
    }
  }
  return out
}
