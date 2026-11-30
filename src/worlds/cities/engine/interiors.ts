import type { GeneratedCity } from './generate'
import type { V2 } from './geo'
import { paletteFor } from './palette'
import { makeRng, type Rng } from './rng'
import { seedOf } from './society'
import { MASONRY, PAVING, shade, SURF, type Solid, type Surface } from './solids'
import type { Life } from './time'
import type { Culture } from './types'

export interface InteriorDestination { lot?: number; siteId?: string; floor: number; room: string; roomShown: string; x: number; y: number; z: number }
export interface InteriorRoom { name: string; nameShown: string; kind: string; center: V2; w: number; d: number; solids: Solid[] }
export interface InteriorFloor { index: number; y: number; rooms: InteriorRoom[] }
export interface RomanInterior { key: string; lot?: number; siteId?: string; center: V2; w: number; d: number; rot: number; floors: InteriorFloor[] }

const PLAIN: Surface = { k: SURF.plain }
const STONE: Surface = { k: SURF.masonry, s: MASONRY.ashlar, a: 0.3, b: 0.72 }
const RUSTIC: Surface = { k: SURF.masonry, s: MASONRY.rustic, a: 0.24, b: 0.56 }
const BRICK: Surface = { k: SURF.masonry, s: MASONRY.brick, a: 0.22, b: 0.48 }
const WOOD: Surface = { k: SURF.wood, s: 0, a: 0.24 }
const CLOTH: Surface = { k: SURF.cloth }
const MARBLE: Surface = { k: SURF.paving, s: PAVING.marble, a: 0.72 }
const MOSAIC: Surface = { k: SURF.paving, s: PAVING.pattern, a: 0.32 }
const BRICK_FLOOR: Surface = { k: SURF.paving, s: PAVING.brick, a: 0.48 }
const COBBLE: Surface = { k: SURF.paving, s: PAVING.cobbles, a: 0.55 }
const EARTH: Surface = { k: SURF.paving, s: PAVING.earth, a: 0.9 }
const LEAVES: Surface = { k: SURF.foliage }

const C = {
  stone: '#d6c9b4', marble: '#eee5d5', brick: '#aa674b', darkBrick: '#74483b', plaster: '#dfc6a4',
  red: '#9c4938', wood: '#765136', darkWood: '#493426', iron: '#3f3c3b', bronze: '#80704a',
  water: '#4b91a6', hotWater: '#669ca0', coldWater: '#477f9c', ember: '#d66b32', coal: '#403632',
  clay: '#bb704c', clayLight: '#cf8a5e', bread: '#cf9348', flour: '#e9ddc2', linen: '#d9c9a9',
  madder: '#9b493e', woad: '#4a6980', saffron: '#c69a43', leaves: '#59733d', moss: '#71834a',
  fish: '#729694', meat: '#a75748', produce: '#81934b', wax: '#9b6045', papyrus: '#d9c38f',
  ochre: '#c49a57', ivory: '#e8dbc2', frescoBlue: '#6c8e91', frescoGreen: '#87966c', soot: '#5b4c43',
  signinum: '#bd806b', soil: '#817148', rose: '#b96862', straw: '#bfa56f', wool: '#c7b592',
}

const ROOM_FINISH: Record<string, { floor: string; wall: string }> = {
  cenaculum: { floor: '#bba27b', wall: '#d7c09d' }, cubiculum: { floor: '#d9c8ad', wall: '#d9b99b' },
  culina: { floor: '#a88668', wall: '#bda17f' }, store: { floor: '#b49a74', wall: '#ccb590' },
  pistrinum: { floor: '#8f8172', wall: '#a96c50' }, thermopolium: { floor: '#b77c60', wall: '#d8b68c' },
  fullonica: { floor: '#bd806b', wall: '#d2b18e' }, faber: { floor: '#756b60', wall: '#986148' },
  figulus: { floor: '#aa765a', wall: '#c99771' }, librarius: { floor: '#c7aa7e', wall: '#dbc49e' },
  argentarius: { floor: '#d4c5ab', wall: '#d7b896' }, market: { floor: '#b3946d', wall: '#d2b48e' },
  taberna: { floor: '#b99a73', wall: '#d7bd98' }, schola: { floor: '#d2c1a4', wall: '#dbc4a3' },
  atrium: { floor: '#dfd4bf', wall: '#d7b59a' }, tablinum: { floor: '#d8c6a7', wall: '#d7b18f' },
  triclinium: { floor: '#cbb694', wall: '#bd826e' }, fauces: { floor: '#a89780', wall: '#c5a47e' },
  peristyle: { floor: '#7e8952', wall: '#d2b18e' }, palaestra: { floor: '#c5ae7e', wall: '#d0b28d' },
  apodyterium: { floor: '#d7c5a8', wall: '#d8bd9c' }, tepidarium: { floor: '#c99e83', wall: '#b76d5b' },
  caldarium: { floor: '#d0ac8b', wall: '#c79572' }, frigidarium: { floor: '#bdcbc0', wall: '#b7c5b3' },
  praefurnium: { floor: '#796556', wall: '#8e5d49' }, stairs: { floor: '#b4a58e', wall: '#c8b18e' },
}

type DoorSide = 'front' | 'back' | 'left' | 'right'
type RoomSpec = { name: string; nameShown: string; kind: string; u: number; v: number; w: number; d: number; door?: DoorSide; open?: DoorSide[]; doorWidth?: number }

class SolidBrush {
  constructor(readonly center: V2, readonly rot: number, readonly ground: number, readonly life: Life, readonly out: Solid[], readonly emit = true) {}

  at(u: number, v: number): V2 {
    const c = Math.cos(this.rot), s = Math.sin(this.rot)
    return [this.center[0] + u * c - v * s, this.center[1] + u * s + v * c]
  }

  box(u: number, v: number, y: number, w: number, d: number, h: number, color: string, surf: Surface = PLAIN, turn = 0, detail = true) {
    if (!this.emit || w <= 0 || d <= 0 || h <= 0) return
    const [x, z] = this.at(u, v)
    this.out.push({ t: 'box', x, y, z, w, d, h, rot: this.rot + turn, c: color, surf, life: this.life, g: this.ground, detail })
  }

  polygon(u: number, v: number, y: number, points: V2[], h: number, color: string, surf: Surface = PLAIN, turn = 0, detail = true) {
    if (!this.emit || h <= 0 || points.length < 3 || ![u, v, y, h, turn].every(Number.isFinite)) return
    const [x, z] = this.at(u, v), c = Math.cos(this.rot + turn), s = Math.sin(this.rot + turn)
    const pts = points.map(([px, pz]) => [x + px * c - pz * s, z + px * s + pz * c] as V2)
    this.out.push({ t: 'ext', pts, y, h, c: color, surf, life: this.life, g: this.ground, detail })
  }

  softBox(u: number, v: number, y: number, w: number, d: number, h: number, color: string, surf: Surface = PLAIN, turn = 0, bevel = 0.045, detail = true) {
    if (w <= 0 || d <= 0 || h <= 0 || ![w, d, h, bevel].every(Number.isFinite)) return
    const cut = Math.max(0.001, Math.min(bevel, w * 0.22, d * 0.22))
    const x = w / 2, z = d / 2
    this.polygon(u, v, y, [
      [-x + cut, -z], [x - cut, -z], [x, -z + cut], [x, z - cut],
      [x - cut, z], [-x + cut, z], [-x, z - cut], [-x, -z + cut],
    ], h, color, surf, turn, detail)
  }

  cyl(u: number, v: number, y: number, r: number, h: number, color: string, r2 = r, seg = 10, surf: Surface = PLAIN) {
    if (!this.emit || r <= 0 || r2 < 0 || h <= 0) return
    const [x, z] = this.at(u, v)
    this.out.push({ t: 'cyl', x, y, z, r, r2, h, seg, c: color, surf, life: this.life, g: this.ground, detail: true })
  }

  ellipseRing(u: number, v: number, y: number, rx: number, rz: number, th: number, h: number, color: string, surf: Surface = STONE, a0 = 0, a1 = Math.PI * 2) {
    if (!this.emit || rx <= th || rz <= th || th <= 0 || h <= 0 || a1 <= a0) return
    const [x, z] = this.at(u, v)
    this.out.push({ t: 'ring', x, y, z, rx, rz, th, h, seg: 24, a0, a1, rot: this.rot, c: color, surf, life: this.life, g: this.ground, detail: true })
  }

  vault(u: number, v: number, y: number, w: number, d: number, h: number, color: string, surf: Surface = PLAIN, turn = 0) {
    if (!this.emit || w <= 0 || d <= 0 || h <= 0 || ![w, d, h].every(Number.isFinite)) return
    const [x, z] = this.at(u, v)
    this.out.push({ t: 'vault', x, y, z, w, d, h, seg: 12, rot: this.rot + turn, c: color, surf, life: this.life, g: this.ground, detail: true })
  }

  dome(u: number, v: number, y: number, r: number, h: number, color: string, surf: Surface = PLAIN) {
    if (!this.emit || r <= 0 || h <= 0) return
    const [x, z] = this.at(u, v)
    this.out.push({ t: 'dome', x, y, z, r, h, seg: 10, c: color, surf, life: this.life, g: this.ground, detail: true })
  }

  ring(u: number, v: number, y: number, r: number, th: number, h: number, color: string, surf: Surface = STONE) {
    if (!this.emit || r <= th || th <= 0 || h <= 0) return
    const [x, z] = this.at(u, v)
    this.out.push({ t: 'ring', x, y, z, rx: r, rz: r, th, h, seg: 12, c: color, surf, life: this.life, g: this.ground, detail: true })
  }

  frustum(u: number, v: number, y: number, w: number, d: number, h: number, w2: number, d2: number, color: string, surf: Surface = BRICK) {
    if (!this.emit || w <= 0 || d <= 0 || h <= 0 || w2 <= 0 || d2 <= 0) return
    const [x, z] = this.at(u, v)
    this.out.push({ t: 'frustum', x, y, z, w, d, h, w2, d2, rot: this.rot, c: color, surf, life: this.life, g: this.ground, detail: true })
  }

  column(u: number, v: number, y: number, r: number, h: number, color = C.marble) {
    if (!this.emit || r <= 0 || h <= 0) return
    const [x, z] = this.at(u, v)
    this.out.push({ t: 'column', x, y, z, r, h, order: 'tuscan', c: color, paint: C.red, life: this.life, g: this.ground, detail: true })
  }
}

class RoomBrush {
  constructor(readonly b: SolidBrush, readonly spec: RoomSpec, readonly y: number, readonly floorHeight: number) {}
  box(u: number, v: number, y: number, w: number, d: number, h: number, color: string, surf: Surface = PLAIN, turn = 0) {
    this.b.box(this.spec.u + u, this.spec.v + v, this.y + y, w, d, h, color, surf, turn)
  }
  softBox(u: number, v: number, y: number, w: number, d: number, h: number, color: string, surf: Surface = PLAIN, turn = 0, bevel = 0.045) {
    this.b.softBox(this.spec.u + u, this.spec.v + v, this.y + y, w, d, h, color, surf, turn, bevel)
  }
  polygon(u: number, v: number, y: number, points: V2[], h: number, color: string, surf: Surface = PLAIN, turn = 0) {
    this.b.polygon(this.spec.u + u, this.spec.v + v, this.y + y, points, h, color, surf, turn)
  }
  ellipseRing(u: number, v: number, y: number, rx: number, rz: number, th: number, h: number, color: string, surf: Surface = STONE, a0 = 0, a1 = Math.PI * 2) {
    this.b.ellipseRing(this.spec.u + u, this.spec.v + v, this.y + y, rx, rz, th, h, color, surf, a0, a1)
  }
  vault(u: number, v: number, y: number, w: number, d: number, h: number, color: string, surf: Surface = PLAIN, turn = 0) {
    this.b.vault(this.spec.u + u, this.spec.v + v, this.y + y, w, d, h, color, surf, turn)
  }
  cyl(u: number, v: number, y: number, r: number, h: number, color: string, r2 = r, seg = 10, surf: Surface = PLAIN) {
    this.b.cyl(this.spec.u + u, this.spec.v + v, this.y + y, r, h, color, r2, seg, surf)
  }
  dome(u: number, v: number, y: number, r: number, h: number, color: string, surf: Surface = PLAIN) {
    this.b.dome(this.spec.u + u, this.spec.v + v, this.y + y, r, h, color, surf)
  }
  ring(u: number, v: number, y: number, r: number, th: number, h: number, color: string, surf: Surface = STONE) {
    this.b.ring(this.spec.u + u, this.spec.v + v, this.y + y, r, th, h, color, surf)
  }
  frustum(u: number, v: number, y: number, w: number, d: number, h: number, w2: number, d2: number, color: string, surf: Surface = BRICK) {
    this.b.frustum(this.spec.u + u, this.spec.v + v, this.y + y, w, d, h, w2, d2, color, surf)
  }
  column(u: number, v: number, y: number, r: number, h: number, color = C.marble) {
    this.b.column(this.spec.u + u, this.spec.v + v, this.y + y, r, h, color)
  }
}

function addRoom(b: SolidBrush, spec: RoomSpec, floorY: number): InteriorRoom {
  const start = b.out.length
  const finish = ROOM_FINISH[spec.kind] ?? { floor: '#c8b28e', wall: C.plaster }
  const floorSurface = spec.kind === 'palaestra' || spec.kind === 'peristyle' ? EARTH
    : ['apodyterium', 'tepidarium', 'caldarium', 'frigidarium', 'atrium', 'tablinum', 'triclinium', 'cubiculum', 'argentarius'].includes(spec.kind) ? MOSAIC
      : ['faber', 'praefurnium'].includes(spec.kind) ? COBBLE : BRICK_FLOOR
  b.softBox(spec.u, spec.v, floorY, spec.w, spec.d, 0.12, finish.floor, floorSurface, 0, 0.025, false)
  return { name: spec.name, nameShown: spec.nameShown, kind: spec.kind, center: b.at(spec.u, spec.v), w: spec.w, d: spec.d, solids: b.out.slice(start) }
}

function wallThickness(spec: RoomSpec, fh: number) {
  return Math.min(0.44, Math.max(0.2, Math.min(spec.w, spec.d) * 0.055, fh * 0.115))
}

type PartitionRequest = { spec: RoomSpec; side: DoorSide; gap: number }
type WallSeed = PartitionRequest & { u: number; v: number; length: number; horizontal: boolean }
type Partition = { u: number; v: number; length: number; horizontal: boolean; requests: PartitionRequest[]; gap: number }

function addPartitions(b: SolidBrush, specs: RoomSpec[], floorY: number, fh: number) {
  const q = (n: number) => Math.round(n * 1000) / 1000
  const lines = new Map<string, WallSeed[]>()
  for (const spec of specs) for (const side of ['front', 'back', 'left', 'right'] as DoorSide[]) {
    if (spec.open?.includes(side)) continue
    const horizontal = side === 'front' || side === 'back'
    const length = horizontal ? spec.w : spec.d
    const u = spec.u + (side === 'left' ? -spec.w / 2 : side === 'right' ? spec.w / 2 : 0)
    const v = spec.v + (side === 'back' ? -spec.d / 2 : side === 'front' ? spec.d / 2 : 0)
    const key = horizontal ? `h:${q(v)}` : `v:${q(u)}`
    const gap = side === (spec.door ?? 'front') ? Math.min(spec.doorWidth ?? 1.05, Math.max(0.55, length - 0.48)) : 0
    const seeds = lines.get(key) ?? []
    seeds.push({ spec, side, gap, u, v, length, horizontal })
    lines.set(key, seeds)
  }
  const partitions: Partition[] = []
  for (const seeds of lines.values()) {
    seeds.sort((a, b) => ((a.horizontal ? a.u : a.v) - a.length / 2) - ((b.horizontal ? b.u : b.v) - b.length / 2))
    let current: Partition | undefined
    for (const seed of seeds) {
      const start = (seed.horizontal ? seed.u : seed.v) - seed.length / 2
      const end = start + seed.length
      const currentStart = current ? (current.horizontal ? current.u : current.v) - current.length / 2 : 0
      if (current && start < currentStart + current.length - 0.01) {
        const mergedEnd = Math.max(currentStart + current.length, end), mergedStart = Math.min(currentStart, start)
        if (current.horizontal) current.u = (mergedStart + mergedEnd) / 2
        else current.v = (mergedStart + mergedEnd) / 2
        current.length = mergedEnd - mergedStart
        current.requests.push(seed)
        current.gap = Math.max(current.gap, seed.gap)
      } else {
        current = { u: seed.u, v: seed.v, length: seed.length, horizontal: seed.horizontal, requests: [seed], gap: seed.gap }
        partitions.push(current)
      }
    }
  }
  const base = floorY + 0.12
  const low = Math.min(0.68, Math.max(0.42, fh * 0.19))
  const high = Math.max(low + 0.4, fh - 0.28)
  for (const p of partitions.values()) {
    const t = Math.max(...p.requests.map(r => wallThickness(r.spec, fh)))
    const cutaway = p.requests.some(r => r.side === 'front' || r.side === 'left')
    const h = cutaway ? low : high
    const bath = p.requests.some(r => ['palaestra', 'apodyterium', 'tepidarium', 'caldarium', 'frigidarium'].includes(r.spec.kind))
    const limewash = p.requests.some(r => ['apodyterium', 'tepidarium', 'caldarium', 'frigidarium'].includes(r.spec.kind))
    const rough = p.requests.some(r => ['pistrinum', 'thermopolium', 'fullonica', 'faber', 'figulus', 'store', 'culina', 'praefurnium'].includes(r.spec.kind))
    const poor = p.requests.some(r => r.spec.kind === 'cenaculum')
    const wallSurf = rough || poor ? (p.requests.some(r => r.spec.kind === 'praefurnium' || r.spec.kind === 'faber') ? RUSTIC : BRICK) : limewash ? PLAIN : bath || p.requests.some(r => r.spec.kind === 'stairs') ? STONE : PLAIN
    const finish = ROOM_FINISH[p.requests[0].spec.kind] ?? { floor: '#c8b28e', wall: C.plaster }
    const color = rough || poor ? shade(p.requests.some(r => r.spec.kind === 'praefurnium') ? C.darkBrick : C.brick, 1.08) : finish.wall
    const place = (along: number, y: number, length: number, height: number, depth: number, c: string, surf: Surface) => {
      if (length <= 0.035 || height <= 0) return
      b.softBox(p.u + (p.horizontal ? along : 0), p.v + (p.horizontal ? 0 : along), y,
        p.horizontal ? length : depth, p.horizontal ? depth : length, height, c, surf, 0, Math.min(0.055, t * 0.16), false)
    }
    const cap = (along: number, length: number, y: number) => {
      const ch = Math.min(0.16, fh * 0.045)
      place(along, y, length + 0.045, ch * 0.55, t + 0.07, C.stone, STONE)
      place(along, y + ch * 0.55, Math.max(0.04, length - 0.025), ch * 0.45, t + 0.13, C.stone, STONE)
    }
    const segment = (along: number, length: number, withCap = true) => {
      if (length <= 0.035) return
      if (cutaway) {
        place(along, base, length, h, t, color, wallSurf)
        if (withCap) place(along, base + h, length + 0.035, Math.min(0.1, fh * 0.03), t + 0.09, C.stone, STONE)
        return
      }
      const foot = Math.min(0.2, h * 0.22)
      place(along, base, length, foot, t + 0.055, C.stone, STONE)
      place(along, base + foot, length, h - foot, t, color, wallSurf)
      if (withCap) cap(along, length, base + h)
    }
    if (!p.gap) {
      segment(0, p.length)
      continue
    }
    const gap = Math.min(p.gap, p.length - 0.12)
    const sideLength = (p.length - gap) / 2
    for (const sign of [-1, 1]) segment(sign * (gap / 2 + sideLength / 2), sideLength, cutaway)
    const doorH = Math.min(high - 0.3, Math.max(1.55, fh * 0.62))
    const jambW = Math.min(0.34, Math.max(0.18, p.length * 0.045))
    const lintelH = Math.min(0.3, fh * 0.085)
    for (const sign of [-1, 1]) {
      const along = sign * (gap / 2 + jambW / 2)
      place(along, base, jambW, doorH, t * 1.5, C.stone, STONE)
      place(along, base + doorH - 0.1, jambW + 0.1, 0.1, t * 1.68, C.marble, bath ? MARBLE : STONE)
    }
    place(0, base + doorH, gap + jambW * 2, lintelH, t * 1.62, C.stone, STONE)
    place(0, base - 0.025, gap, 0.065, t * 1.72, bath ? C.marble : C.stone, bath ? MARBLE : STONE)
    if (!cutaway && high > doorH + lintelH + 0.04) {
      place(0, base + doorH + lintelH, gap, high - doorH - lintelH, t, color, wallSurf)
      cap(0, p.length, base + high)
    }
  }
}

function addStructuralBase(b: SolidBrush, W: number, D: number, y: number, fh: number, upper: boolean) {
  b.softBox(0, 0, y - 0.18, W, D, 0.18, C.stone, STONE, 0, 0.06, false)
  if (!upper) return
  const foot = y - fh + 0.12, h = fh - 0.3
  const support = supportThickness(W, D)
  b.softBox(0, -D / 2 + support / 2, foot, W, support, h, C.brick, BRICK, 0, 0.055, false)
  b.softBox(W / 2 - support / 2, 0, foot, support, D, h, C.brick, BRICK, 0, 0.055, false)
  b.softBox(0, -D * 0.18, foot, Math.min(2.2, W * 0.18), Math.min(3.8, D * 0.3), h, C.stone, STONE, 0, 0.065, false)
  for (const u of [-W * 0.36, W * 0.36]) for (const v of [-D * 0.28, D * 0.08, D * 0.36]) {
    b.softBox(u, v, foot, support * 1.25, support * 1.25, h, C.stone, STONE, 0, 0.07, false)
    b.softBox(u, v, y - 0.36, support * 1.55, support * 1.55, 0.18, C.stone, STONE, 0, 0.04, false)
  }
  for (const v of [-D * 0.28, D * 0.08, D * 0.36]) b.softBox(0, v, y - 0.3, W * 0.82, 0.2, 0.12, C.darkWood, WOOD, 0, 0.025, false)
}

function supportThickness(W: number, D: number) {
  return Math.min(0.44, Math.max(0.28, Math.min(W, D) * 0.035))
}

function wallFace(r: RoomBrush, side: DoorSide, along: number, y: number, width: number, height: number, color: string, depth = 0.028) {
  const horizontal = side === 'back' || side === 'front'
  const offset = wallThickness(r.spec, r.floorHeight) / 2 + depth * 0.6
  const u = side === 'left' ? -r.spec.w / 2 + offset : side === 'right' ? r.spec.w / 2 - offset : along
  const v = side === 'back' ? -r.spec.d / 2 + offset : side === 'front' ? r.spec.d / 2 - offset : along
  r.softBox(u, v, y, horizontal ? width : depth, horizontal ? depth : width, height, color, PLAIN, 0, 0.008)
}

function decorateRoom(r: RoomBrush, rng: Rng, year: number, wealthy: boolean) {
  const kind = r.spec.kind, w = r.spec.w, d = r.spec.d
  const bath = ['apodyterium', 'tepidarium', 'caldarium', 'frigidarium'].includes(kind)
  const workshop = ['pistrinum', 'thermopolium', 'fullonica', 'faber', 'figulus', 'market', 'taberna', 'librarius', 'argentarius'].includes(kind)
  const elaborate = !earlyRepublic(year) && (wealthy || bath || ['librarius', 'argentarius', 'schola'].includes(kind))
  const sides = (['back', 'left', 'right', 'front'] as DoorSide[]).filter(side => side !== (r.spec.door ?? 'front') && !r.spec.open?.includes(side))
  const dado = kind === 'frigidarium' ? '#76918a' : kind === 'tepidarium' || kind === 'triclinium' ? '#873f35'
    : kind === 'caldarium' ? '#a66549' : kind === 'praefurnium' || kind === 'faber' ? C.soot
      : kind === 'cenaculum' || kind === 'store' || kind === 'culina' ? rng.pick(['#a98d67', '#b19670', '#b48a67']) : rng.pick([C.red, C.ochre, '#a86148'])
  const fh = r.floorHeight
  const dadoH = Math.min(0.34, Math.max(0.17, fh * 0.085))
  for (const side of sides.slice(0, 3)) {
    const length = side === 'back' || side === 'front' ? w : d
    wallFace(r, side, 0, 0.025, Math.max(0.2, length - 0.22), dadoH, dado)
  }
  const retained = sides.filter(side => side === 'back' || side === 'right').slice(0, 1)
  if (elaborate) {
    const panel = kind === 'frigidarium' ? C.frescoBlue : kind === 'caldarium' ? '#c78e61'
      : kind === 'apodyterium' ? '#b66550' : kind === 'tepidarium' || kind === 'triclinium' ? '#a44e43'
        : rng.pick([C.red, C.ochre, C.frescoGreen, C.frescoBlue])
    for (const side of retained) {
      const length = side === 'back' ? w : d
      const count = length > 1.8 ? 2 : 1
      const span = Math.min(length - 0.3, count * Math.max(0.85, fh * 0.38))
      const panelY = dadoH + fh * 0.09, panelH = fh * 0.2
      for (let i = 0; i < count; i++) {
        const along = count === 1 ? 0 : -span / 2 + i * span / (count - 1)
        const pw = Math.min(fh * 0.36, span / count * 0.72)
        wallFace(r, side, along, panelY, pw + 0.1, panelH + 0.08, C.ivory, 0.032)
        wallFace(r, side, along, panelY + 0.04, pw, panelH, panel, 0.041)
        if (year >= 150 && count > 1 && i % 2 === 0) wallFace(r, side, along, panelY + panelH * 0.35, pw * 0.16, panelH * 0.34, shade(panel, 0.72), 0.047)
      }
    }
  } else if (retained.length && (kind === 'cenaculum' || kind === 'store' || kind === 'culina')) {
    const side = retained[0], length = side === 'back' ? w : d
    wallFace(r, side, -length * 0.18, dadoH + fh * 0.07, Math.min(1.25, length * 0.38), fh * 0.13, shade(dado, 1.12))
  }

  if (kind === 'palaestra' || kind === 'peristyle') {
    const path = kind === 'palaestra' ? 0.72 : Math.min(0.85, w * 0.14)
    r.box(0, -d / 2 + path / 2, 0.006, w, path, 0.025, C.stone, MARBLE)
    r.box(0, d / 2 - path / 2, 0.006, w, path, 0.025, C.stone, MARBLE)
    r.box(-w / 2 + path / 2, 0, 0.006, path, Math.max(0.2, d - path * 2), 0.025, C.stone, MARBLE)
    r.box(w / 2 - path / 2, 0, 0.006, path, Math.max(0.2, d - path * 2), 0.025, C.stone, MARBLE)
  }
  if (kind === 'peristyle') {
    r.box(0, 0, 0.008, Math.max(0.4, w - 1.5), Math.max(0.4, d - 1.5), 0.035, '#72804a', LEAVES)
    for (const side of [-1, 1]) pottedHerb(r, side * w * 0.16, d * 0.38, 0.72 + rng() * 0.18, rng.chance(0.5))
  }
  if (kind === 'cenaculum' || kind === 'cubiculum') {
    const outer = r.spec.u < 0 ? -1 : 1
    const mat = wealthy ? rng.pick(['#a65c4d', '#b58a53', '#7c8b78']) : rng.pick([C.straw, '#aa9267', '#b39a73'])
    r.box(outer * w * 0.13, d * 0.18, 0.008, Math.min(0.9, w * 0.24), Math.min(1.25, d * 0.32), 0.022, mat)
    r.box(outer * w * 0.13, d * 0.18, 0.031, Math.min(0.72, w * 0.2), 0.035, 0.008, shade(mat, 0.78))
  }
  if (kind === 'triclinium' || kind === 'tablinum') {
    r.box(0, 0, 0.006, Math.min(3.2, w * 0.72), Math.min(2.8, d * 0.72), 0.024, kind === 'triclinium' ? '#a9896c' : '#c4b292', MOSAIC)
    for (const side of [-1, 1]) r.box(side * Math.min(1.35, w * 0.3), 0, 0.032, 0.07, Math.min(2.5, d * 0.64), 0.012, C.ivory)
  }
  if (workshop) {
    r.box(0, d / 2 - 0.18, 0.008, Math.min(2.2, w * 0.48), 0.34, 0.025, C.stone, STONE)
    const stain = kind === 'fullonica' ? '#9f6d62' : kind === 'pistrinum' ? '#c6b99e' : kind === 'faber' || kind === 'figulus' ? '#6d5a4e' : '#a88967'
    r.box(-w * 0.18, -d * 0.21, 0.008, Math.min(1.1, w * 0.24), Math.min(0.8, d * 0.2), 0.018, stain)
    if (kind === 'fullonica' || kind === 'thermopolium') r.box(w * 0.34, 0, 0.012, 0.12, d * 0.68, 0.025, '#756f65', STONE)
  }
  if (['culina', 'faber', 'pistrinum', 'figulus', 'praefurnium'].includes(kind)) {
    r.box(-w * 0.25, -d * 0.27, 0.009, Math.min(1.65, w * 0.4), Math.min(1.25, d * 0.3), 0.02, kind === 'pistrinum' ? '#9e9380' : C.soot)
  }
}

function earlyRepublic(year: number) {
  return year < -50
}

function drapedTextile(r: RoomBrush, u: number, v: number, y: number, w: number, d: number, color: string, turn = 0, drop = 0.26) {
  r.softBox(u, v, y, w, d, 0.055, color, CLOTH, turn, Math.min(0.1, d * 0.12))
  const du = -Math.sin(turn) * (d / 2 - 0.018), dv = Math.cos(turn) * (d / 2 - 0.018)
  r.softBox(u + du, v + dv, y - drop, w * 0.94, 0.055, drop + 0.025, shade(color, 0.92), CLOTH, turn, 0.018)
  const su = Math.cos(turn) * (w / 2 - 0.018), sv = Math.sin(turn) * (w / 2 - 0.018)
  r.softBox(u + su, v + sv, y - drop * 0.72, 0.05, d * 0.82, drop * 0.74, shade(color, 0.98), CLOTH, turn, 0.016)
}

function table(r: RoomBrush, u: number, v: number, w = 1.25, d = 0.72, h = 0.72) {
  r.softBox(u, v, h, w, d, 0.09, C.wood, WOOD, 0, 0.065)
  for (const su of [-1, 1]) for (const sv of [-1, 1]) r.softBox(u + su * (w / 2 - 0.09), v + sv * (d / 2 - 0.09), 0, 0.1, 0.1, h, C.darkWood, WOOD, 0, 0.022)
}

function bench(r: RoomBrush, u: number, v: number, w = 1.5, turn = 0) {
  r.softBox(u, v, 0.4, w, 0.38, 0.1, C.wood, WOOD, turn, 0.07)
  for (const s of [-1, 1]) {
    const du = Math.cos(turn) * s * (w / 2 - 0.16), dv = Math.sin(turn) * s * (w / 2 - 0.16)
    r.softBox(u + du, v + dv, 0, 0.16, 0.3, 0.4, C.stone, STONE, turn, 0.035)
  }
}

function bed(r: RoomBrush, u: number, v: number, wealthy: boolean, turn = 0, blanket = wealthy ? C.linen : C.wool) {
  for (const end of [-1, 1]) r.softBox(u - Math.sin(turn) * end * 0.72, v + Math.cos(turn) * end * 0.72, 0, 0.9, 0.18, 0.27, C.darkWood, WOOD, turn, 0.035)
  r.softBox(u, v, 0.24, 1.02, 2.0, 0.22, C.wood, WOOD, turn, 0.075)
  r.softBox(u, v, 0.46, 0.94, 1.9, 0.16, wealthy ? C.linen : '#b9a581', CLOTH, turn, 0.09)
  r.softBox(u + Math.sin(turn) * 0.69, v - Math.cos(turn) * 0.69, 0.62, 0.72, 0.42, 0.12, C.linen, CLOTH, turn, 0.1)
  drapedTextile(r, u - Math.sin(turn) * 0.27, v + Math.cos(turn) * 0.27, 0.625, 0.96, 0.82, blanket, turn, wealthy ? 0.34 : 0.24)
  r.softBox(u + Math.sin(turn) * 0.94, v - Math.cos(turn) * 0.94, 0.38, 1.04, 0.09, 0.55, C.darkWood, WOOD, turn, 0.035)
}

function chest(r: RoomBrush, u: number, v: number, scale = 1) {
  r.softBox(u, v, 0, 0.82 * scale, 0.52 * scale, 0.5 * scale, C.darkWood, WOOD, 0, 0.065 * scale)
  r.softBox(u, v, 0.5 * scale, 0.86 * scale, 0.56 * scale, 0.09 * scale, C.wood, WOOD, 0, 0.075 * scale)
  r.softBox(u, v, 0.08 * scale, 0.07 * scale, 0.57 * scale, 0.5 * scale, C.iron, PLAIN, 0, 0.012 * scale)
}

function lamp(r: RoomBrush, u: number, v: number, y = 0) {
  r.cyl(u, v, y, 0.045, 0.56, C.bronze, 0.035, 7)
  r.cyl(u, v, y + 0.56, 0.115, 0.075, C.clay, 0.09, 8)
  r.dome(u + 0.065, v, y + 0.635, 0.035, 0.065, '#e5ae52')
}

function amphora(r: RoomBrush, u: number, v: number, scale = 1, color = C.clay, base = 0) {
  r.cyl(u, v, base, 0.055 * scale, 0.14 * scale, color, 0.12 * scale, 8)
  r.cyl(u, v, base + 0.13 * scale, 0.16 * scale, 0.4 * scale, color, 0.19 * scale, 9)
  r.cyl(u, v, base + 0.51 * scale, 0.13 * scale, 0.26 * scale, color, 0.055 * scale, 8)
}

function hearth(r: RoomBrush, u: number, v: number, scale = 1) {
  r.softBox(u, v, 0, 1.25 * scale, 0.9 * scale, 0.76 * scale, C.brick, BRICK, 0, 0.09 * scale)
  r.softBox(u, v, 0.76 * scale, 0.88 * scale, 0.58 * scale, 0.06 * scale, C.ember, PLAIN, 0, 0.055 * scale)
  for (const side of [-1, 1]) r.softBox(u + side * 0.22 * scale, v + 0.37 * scale, 0.04, 0.12 * scale, 0.58 * scale, 0.12 * scale, C.darkWood, WOOD, side * 0.12, 0.025 * scale)
  r.cyl(u, v, 0.82 * scale, 0.23 * scale, 0.28 * scale, C.bronze, 0.19 * scale, 9)
}

function coldPlunge(r: RoomBrush, u: number, v: number, w: number, d: number) {
  const rx = w / 2, rz = d / 2, t = Math.min(0.3, Math.max(0.16, Math.min(w, d) * 0.075))
  const points = (ix: number, iz: number) => Array.from({ length: 20 }, (_, i) => {
    const a = i * Math.PI * 2 / 20
    return [Math.cos(a) * ix, Math.sin(a) * iz] as V2
  })
  r.polygon(u, v, 0.025, points(rx - t, rz - t), 0.08, C.signinum, MOSAIC)
  r.ellipseRing(u, v, 0, rx, rz, t, 0.5, C.stone, STONE)
  r.ellipseRing(u, v, 0.5, rx + 0.055, rz + 0.055, t + 0.055, 0.09, C.marble, MARBLE)
  r.polygon(u, v, 0.105, points(rx - t, rz - t), 0.28, C.coldWater)
  for (let i = 0; i < 3; i++) r.softBox(u, v + rz - 0.2 - i * 0.29, 0.06, Math.min(1.35, w * 0.35), 0.34, 0.4 - i * 0.09, C.marble, MARBLE, 0, 0.055)
  r.cyl(u, v - rz + t * 0.45, 0.22, 0.055, 0.18, C.bronze, 0.045, 8)
}

function pool(r: RoomBrush, u: number, v: number, w: number, d: number, hot = false, round = false) {
  if (round) {
    coldPlunge(r, u, v, w, d)
    return
  }
  const t = Math.min(0.28, Math.max(0.15, Math.min(w, d) * 0.09))
  const h = 0.52
  r.softBox(u, v, 0.025, w - t * 2, d - t * 2, 0.075, C.signinum, MOSAIC, 0, 0.04)
  r.softBox(u, v - d / 2 + t / 2, 0, w, t, h, C.stone, STONE, 0, 0.07)
  r.softBox(u, v + d / 2 - t / 2, 0, w, t, h, C.stone, STONE, 0, 0.07)
  r.softBox(u - w / 2 + t / 2, v, 0, t, d - t * 2, h, C.stone, STONE, 0, 0.055)
  r.softBox(u + w / 2 - t / 2, v, 0, t, d - t * 2, h, C.stone, STONE, 0, 0.055)
  r.softBox(u, v, 0.1, w - t * 2, d - t * 2, 0.27, hot ? C.hotWater : C.coldWater, PLAIN, 0, 0.05)
  for (const side of [-1, 1]) {
    r.softBox(u, v + side * (d / 2 - t / 2), h, w + 0.08, t + 0.1, 0.09, C.marble, MARBLE, 0, 0.055)
    r.softBox(u + side * (w / 2 - t / 2), v, h, t + 0.1, d - t * 2, 0.09, C.marble, MARBLE, 0, 0.055)
  }
  const stepW = Math.min(1.25, w * 0.42)
  for (let i = 0; i < 3; i++) r.softBox(u, v + d / 2 - 0.24 - i * 0.31, 0.06, stepW, 0.35, 0.43 - i * 0.1, C.marble, MARBLE, 0, 0.045)
  r.cyl(u, v - d / 2 + t * 0.48, 0.22, 0.055, 0.18, C.bronze, 0.045, 8)
  for (let i = 0; i < 2; i++) r.softBox(u - w * 0.16 + i * w * 0.24, v - d * 0.12 + i * 0.16, 0.372, w * 0.15, 0.025, 0.012, '#78aeb5', PLAIN, 0, 0.006)
}

function bathMosaic(r: RoomBrush) {
  const w = r.spec.w, d = r.spec.d
  const dark = r.spec.kind === 'frigidarium' ? '#597a77' : r.spec.kind === 'tepidarium' ? '#784d45' : '#766b60'
  const light = r.spec.kind === 'caldarium' ? '#dfc49d' : C.ivory
  const inset = Math.min(0.42, w * 0.055, d * 0.055), bw = Math.min(0.3, w * 0.04, d * 0.04)
  for (const side of [-1, 1]) {
    r.softBox(0, side * (d / 2 - inset - bw / 2), 0.006, w - inset * 2, bw, 0.018, dark, MOSAIC, 0, 0.018)
    r.softBox(side * (w / 2 - inset - bw / 2), 0, 0.006, bw, d - inset * 2, 0.018, dark, MOSAIC, 0, 0.018)
    r.softBox(0, side * (d / 2 - inset - bw - 0.055), 0.025, w - (inset + bw) * 2, 0.055, 0.012, light, MOSAIC, 0, 0.008)
    r.softBox(side * (w / 2 - inset - bw - 0.055), 0, 0.025, 0.055, d - (inset + bw) * 2, 0.012, light, MOSAIC, 0, 0.008)
  }
  if (earlyRepublic(r.b.life.from)) return
  const pw = w * 0.46, pd = Math.min(2.1, d * 0.2), pv = d * 0.34
  r.softBox(0, pv, 0.008, pw, pd, 0.022, dark, MOSAIC, 0, 0.04)
  r.softBox(0, pv, 0.031, Math.max(0.2, pw - 0.14), Math.max(0.2, pd - 0.14), 0.015, light, MOSAIC, 0, 0.025)
  r.softBox(0, pv, 0.047, pw * 0.72, 0.065, 0.012, dark, MOSAIC, 0, 0.008)
  const diamond = Math.min(pw * 0.22, pd * 0.34)
  r.softBox(0, pv, 0.059, diamond, diamond, 0.012, r.spec.kind === 'frigidarium' ? C.frescoBlue : C.ochre, MOSAIC, Math.PI / 4, 0.025)
}

function labrum(r: RoomBrush, u: number, v: number) {
  r.cyl(u, v, 0, 0.42, 0.18, C.marble, 0.38, 12, STONE)
  r.cyl(u, v, 0.18, 0.3, 0.58, C.marble, 0.36, 12, STONE)
  r.cyl(u, v, 0.72, 0.46, 0.12, C.marble, 0.5, 12, STONE)
  r.ring(u, v, 0.78, 0.54, 0.11, 0.16, C.marble, MARBLE)
  r.cyl(u, v, 0.82, 0.42, 0.065, C.coldWater, 0.42, 12)
  r.cyl(u + 0.38, v, 0.79, 0.045, 0.32, C.bronze, 0.035, 7)
}

function linenStack(r: RoomBrush, u: number, v: number, y = 0) {
  for (let i = 0; i < 3; i++) r.softBox(u + i * 0.025, v, y + i * 0.055, 0.46, 0.34, 0.05, i % 2 ? C.linen : '#c2ae8b', CLOTH, i * 0.035, 0.055)
}

function pottedHerb(r: RoomBrush, u: number, v: number, scale = 1, flowers = false) {
  r.cyl(u, v, 0, 0.18 * scale, 0.34 * scale, C.clay, 0.25 * scale, 9)
  r.dome(u, v, 0.32 * scale, 0.32 * scale, 0.42 * scale, C.leaves, LEAVES)
  if (flowers) for (const side of [-1, 1]) r.dome(u + side * 0.16 * scale, v, 0.63 * scale, 0.09 * scale, 0.1 * scale, side > 0 ? C.rose : C.ivory, LEAVES)
}

function basket(r: RoomBrush, u: number, v: number, color = C.wool, scale = 1) {
  r.cyl(u, v, 0, 0.22 * scale, 0.28 * scale, '#a88b58', 0.28 * scale, 9, WOOD)
  r.dome(u, v, 0.27 * scale, 0.23 * scale, 0.13 * scale, color)
}

function stool(r: RoomBrush, u: number, v: number) {
  r.cyl(u, v, 0.4, 0.25, 0.09, C.wood, 0.25, 9, WOOD)
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3
    r.box(u + Math.cos(a) * 0.15, v + Math.sin(a) * 0.15, 0, 0.07, 0.07, 0.4, C.darkWood, WOOD)
  }
}

function distaff(r: RoomBrush, u: number, v: number) {
  r.cyl(u, v, 0, 0.035, 1.05, C.wood, 0.028, 7, WOOD)
  r.dome(u, v, 0.78, 0.16, 0.32, C.wool)
  r.cyl(u + 0.25, v, 0.04, 0.045, 0.26, C.clay, 0.035, 7)
}

function fuelStack(r: RoomBrush, u: number, v: number) {
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
    r.box(u + (i - (3 - row) / 2) * 0.16, v, row * 0.13, 0.12, 0.72, 0.12, i % 2 ? C.wood : C.darkWood, WOOD, row % 2 ? 0.08 : -0.06)
  }
}

function scales(r: RoomBrush, u: number, v: number, y = 0.78) {
  r.cyl(u, v, y, 0.035, 0.55, C.bronze, 0.028, 7)
  r.box(u, v, y + 0.52, 0.86, 0.045, 0.045, C.bronze)
  for (const s of [-1, 1]) {
    r.box(u + s * 0.34, v, y + 0.18, 0.018, 0.018, 0.34, C.bronze)
    r.cyl(u + s * 0.34, v, y + 0.14, 0.13, 0.035, C.bronze, 0.15, 8)
  }
}

function shelves(r: RoomBrush, u: number, v: number, w: number, h = 1.65) {
  for (const s of [-1, 1]) r.softBox(u + s * (w / 2 - 0.06), v, 0, 0.11, 0.35, h, C.darkWood, WOOD, 0, 0.025)
  for (let i = 0; i < 3; i++) r.softBox(u, v, 0.35 + i * (h - 0.4) / 2, w, 0.42, 0.08, C.wood, WOOD, 0, 0.035)
}

function furnishStore(r: RoomBrush, rng: Rng) {
  const w = Math.min(1.7, r.spec.w * 0.55)
  shelves(r, -r.spec.w * 0.22, -r.spec.d * 0.32, w, 1.45)
  amphora(r, r.spec.w * 0.24, -r.spec.d * 0.25, 0.85)
  amphora(r, r.spec.w * 0.33, -r.spec.d * 0.12, 0.72, C.clayLight)
  chest(r, r.spec.w * 0.2, r.spec.d * 0.25, 0.8)
  basket(r, -r.spec.w * 0.34, r.spec.d * 0.12, rng.pick([C.saffron, C.produce, C.wool]), 0.85)
  if (rng.chance(0.5)) r.box(-r.spec.w * 0.18, r.spec.d * 0.22, 0, 0.65, 0.55, 0.55, C.wood, WOOD)
}

function furnishBakery(r: RoomBrush, rng: Rng) {
  const s = Math.max(0.55, Math.min(0.92, Math.min(r.spec.w, r.spec.d) / 6))
  const mills = r.spec.w > 4.8 && r.spec.d > 4.5 ? 2 : 1
  for (let i = 0; i < mills; i++) {
    const u = -r.spec.w * 0.27 + i * 1.65 * s, v = r.spec.d * 0.12
    r.cyl(u, v, 0, 0.54 * s, 0.32 * s, C.brick, 0.5 * s, 12, BRICK)
    r.cyl(u, v, 0.32 * s, 0.43 * s, 0.52 * s, '#555153', 0.13 * s, 10)
    r.cyl(u, v, 0.72 * s, 0.46 * s, 0.36 * s, '#625e5d', 0.2 * s, 10)
    r.cyl(u, v, 1.05 * s, 0.2 * s, 0.38 * s, '#625e5d', 0.43 * s, 10)
    r.dome(u, v, 1.38 * s, 0.32 * s, 0.12 * s, C.saffron)
    r.box(u, v, 0.95 * s, 1.5 * s, 0.11 * s, 0.12 * s, C.darkWood, WOOD, i * 0.4)
    r.ring(u, v, 0.3 * s, 0.58 * s, 0.07 * s, 0.08 * s, C.flour, PLAIN)
  }
  const ou = r.spec.w * 0.29, ov = -r.spec.d * 0.27
  r.box(ou, ov, 0, 1.65 * s, 1.5 * s, 0.72 * s, C.brick, BRICK)
  r.dome(ou, ov, 0.72 * s, 0.72 * s, 0.68 * s, C.darkBrick, BRICK)
  r.box(ou, ov + 0.7 * s, 0.25 * s, 0.62 * s, 0.12 * s, 0.48 * s, C.coal)
  r.box(ou, ov + 0.77 * s, 0.29 * s, 0.4 * s, 0.06 * s, 0.12 * s, C.ember)
  r.box(ou + 0.92 * s, ov + 0.25 * s, 0, 0.07 * s, 0.09 * s, 1.55 * s, C.wood, WOOD)
  const ku = -r.spec.w * 0.03, kv = -r.spec.d * 0.28
  r.ring(ku, kv, 0, 0.47 * s, 0.1 * s, 0.55 * s, C.darkBrick)
  r.cyl(ku, kv, 0.08 * s, 0.34 * s, 0.34 * s, C.flour, 0.34 * s, 10)
  r.cyl(ku, kv, 0.18 * s, 0.045 * s, 0.95 * s, C.wood, 0.04 * s, 7, WOOD)
  const tx = -r.spec.w * 0.18, tv = r.spec.d * 0.36
  table(r, tx, tv, Math.min(1.5, r.spec.w * 0.35), 0.65 * s, 0.72 * s)
  for (let i = 0; i < 3; i++) {
    r.dome(tx + (i - 1) * 0.3 * s, tv, 0.81 * s, 0.12 * s, 0.08 * s, C.bread)
    r.box(tx + (i - 1) * 0.3 * s, tv, 0.88 * s, 0.16 * s, 0.018 * s, 0.012 * s, C.flour, PLAIN, 0.18)
  }
  amphora(r, r.spec.w * 0.37, r.spec.d * 0.29, 0.72 * s)
  if (rng.chance(0.65)) r.cyl(-r.spec.w * 0.39, -r.spec.d * 0.32, 0, 0.2 * s, 0.48 * s, C.linen, 0.15 * s, 8)
}

function furnishTavern(r: RoomBrush, rng: Rng) {
  const s = Math.max(0.62, Math.min(1, Math.min(r.spec.w, r.spec.d) / 6))
  const u = -r.spec.w * 0.08, v = r.spec.d * 0.22
  const cw = Math.min(2.8 * s, r.spec.w * 0.62), cd = Math.min(2.0 * s, r.spec.d * 0.42)
  r.softBox(u, v, 0, cw, 0.58 * s, 0.9 * s, C.stone, STONE, 0, 0.08)
  r.softBox(u - cw / 2 + 0.29 * s, v - cd / 2, 0, 0.58 * s, cd, 0.9 * s, C.stone, STONE, 0, 0.08)
  r.softBox(u, v, 0.9 * s, cw + 0.08, 0.64 * s, 0.08 * s, C.marble, MARBLE, 0, 0.055)
  r.softBox(u - cw / 2 + 0.29 * s, v - cd / 2, 0.9 * s, 0.64 * s, cd, 0.08 * s, C.marble, MARBLE, 0, 0.055)
  for (let i = 0; i < 3; i++) {
    const du = u + (i - 1) * Math.min(0.65 * s, cw * 0.25)
    r.ring(du, v, 0.94 * s, 0.19 * s, 0.055 * s, 0.06 * s, C.clay, PLAIN)
    r.cyl(du, v, 0.94 * s, 0.13 * s, 0.035 * s, i === 0 ? '#6d3429' : i === 1 ? '#98733e' : '#74713d', 0.13 * s, 9)
  }
  hearth(r, r.spec.w * 0.3, -r.spec.d * 0.3, 0.72 * s)
  shelves(r, -r.spec.w * 0.32, -r.spec.d * 0.36, Math.min(1.55 * s, r.spec.w * 0.35), 1.4 * s)
  for (let i = 0; i < 3; i++) amphora(r, -r.spec.w * 0.32 + (i - 1) * 0.4 * s, -r.spec.d * 0.34, 0.58 * s)
  bench(r, r.spec.w * 0.24, r.spec.d * 0.32, Math.min(1.45 * s, r.spec.w * 0.35))
  for (let i = 0; i < 3; i++) {
    r.cyl(u + (i - 1) * 0.48 * s, v - 0.18 * s, 0.99 * s, 0.065 * s, 0.12 * s, C.clay, 0.08 * s, 8)
    r.box(u + (i - 1) * cw * 0.27, v + 0.3 * s, 0.16 * s, cw * 0.2, 0.025, 0.54 * s, [C.red, C.ochre, C.frescoGreen][i])
  }
  pottedHerb(r, -r.spec.w * 0.4, r.spec.d * 0.3, 0.65 * s, rng.chance(0.5))
  if (rng.chance(0.75)) lamp(r, r.spec.w * 0.34, -r.spec.d * 0.05)
}

function furnishFullonica(r: RoomBrush, rng: Rng) {
  const s = Math.max(0.58, Math.min(0.95, Math.min(r.spec.w, r.spec.d) / 6))
  for (let i = 0; i < 3; i++) {
    const u = (i - 1) * 1.25 * s, v = -r.spec.d * 0.12
    r.ring(u, v, 0, 0.5 * s, 0.12 * s, 0.68 * s, C.stone)
    r.cyl(u, v, 0.12 * s, 0.36 * s, 0.39 * s, i === 0 ? '#77776a' : i === 1 ? C.woad : C.madder, 0.36 * s, 10)
    r.box(u, v - 0.52 * s, 0, 0.95 * s, 0.13 * s, 0.82 * s, C.stone, STONE)
  }
  const rackV = r.spec.d * 0.32, rackW = Math.min(3.1 * s, r.spec.w * 0.72)
  for (const su of [-1, 1]) r.box(su * (rackW / 2 - 0.1), rackV, 0, 0.12, 0.14, 1.95 * s, C.wood, WOOD)
  r.box(0, rackV, 1.85 * s, rackW, 0.12, 0.12, C.darkWood, WOOD)
  r.box(0, rackV, 0.92 * s, rackW, 0.09, 0.09, C.wood, WOOD)
  for (let i = 0; i < 3; i++) {
    const u = (i - 1) * rackW * 0.24, color = [C.madder, C.woad, C.saffron][i]
    drapedTextile(r, u, rackV, 1.72 * s, rackW * 0.18, 0.18 * s, color, 0, 1.02 * s)
    r.softBox((i - 1) * 1.25 * s, -r.spec.d * 0.12 + 0.62 * s, 0, 0.62 * s, 0.28 * s, 0.18 * s, C.wood, WOOD, 0, 0.04)
  }
  r.cyl(-r.spec.w * 0.4, r.spec.d * 0.18, 0, 0.26 * s, 0.36 * s, C.straw, 0.22 * s, 9, WOOD)
  r.dome(-r.spec.w * 0.4, r.spec.d * 0.18, 0.34 * s, 0.28 * s, 0.28 * s, C.linen)
  hearth(r, r.spec.w * 0.32, -r.spec.d * 0.35, 0.72 * s)
  bench(r, -r.spec.w * 0.31, -r.spec.d * 0.34, Math.min(1.4 * s, r.spec.w * 0.34))
  if (rng.chance(0.6)) amphora(r, -r.spec.w * 0.4, r.spec.d * 0.08, 0.72 * s)
}

function furnishSmith(r: RoomBrush) {
  const s = Math.max(0.62, Math.min(1, Math.min(r.spec.w, r.spec.d) / 6))
  hearth(r, -r.spec.w * 0.28, -r.spec.d * 0.27, 0.95 * s)
  r.frustum(-r.spec.w * 0.28, -r.spec.d * 0.27, 1.03 * s, 1.15 * s, 0.85 * s, 0.72 * s, 0.65 * s, 0.55 * s, C.darkBrick)
  const au = r.spec.w * 0.03, av = r.spec.d * 0.02
  r.cyl(au, av, 0, 0.28 * s, 0.55 * s, C.darkWood, 0.25 * s, 9, WOOD)
  r.box(au, av, 0.55 * s, 0.38 * s, 0.68 * s, 0.22 * s, C.iron)
  r.frustum(au, av + 0.4 * s, 0.61 * s, 0.25 * s, 0.34 * s, 0.13 * s, 0.08 * s, 0.08 * s, C.iron, PLAIN)
  const bu = -r.spec.w * 0.02, bv = -r.spec.d * 0.32
  r.box(bu, bv, 0.18 * s, 0.72 * s, 0.48 * s, 0.26 * s, C.darkWood, WOOD)
  r.box(bu, bv, 0.46 * s, 0.62 * s, 0.4 * s, 0.16 * s, C.linen)
  r.box(bu + 0.48 * s, bv, 0.3 * s, 0.36 * s, 0.09 * s, 0.09 * s, C.bronze)
  r.box(bu, bv, 0.62 * s, 0.09 * s, 0.55 * s, 0.07 * s, C.wood, WOOD)
  r.box(r.spec.w * 0.31, -r.spec.d * 0.23, 0, 0.75 * s, 1.2 * s, 0.58 * s, C.stone, STONE)
  r.box(r.spec.w * 0.31, -r.spec.d * 0.23, 0.48 * s, 0.55 * s, 0.98 * s, 0.12 * s, C.water)
  table(r, r.spec.w * 0.23, r.spec.d * 0.3, Math.min(1.4 * s, r.spec.w * 0.35), 0.65 * s)
  for (let i = 0; i < 3; i++) r.box(-r.spec.w * 0.28 + i * 0.18 * s, r.spec.d * 0.32, 0, 0.09 * s, 0.75 * s, 0.09 * s, C.iron)
  r.box(-r.spec.w * 0.08, r.spec.d * 0.36, 1.05 * s, 1.25 * s, 0.09, 0.1, C.wood, WOOD)
  for (let i = 0; i < 3; i++) {
    r.box(-r.spec.w * 0.08 + (i - 1) * 0.34 * s, r.spec.d * 0.34, 0.65 * s, 0.055, 0.07, 0.72 * s, C.wood, WOOD)
    r.box(-r.spec.w * 0.08 + (i - 1) * 0.34 * s, r.spec.d * 0.34, 1.28 * s, 0.24 * s, 0.1, 0.1, C.iron)
  }
  basket(r, -r.spec.w * 0.37, r.spec.d * 0.06, C.coal, 0.9 * s)
}

function furnishPotter(r: RoomBrush, rng: Rng) {
  const s = Math.max(0.6, Math.min(0.95, Math.min(r.spec.w, r.spec.d) / 6))
  const u = -r.spec.w * 0.24, v = r.spec.d * 0.12
  r.cyl(u, v, 0, 0.34 * s, 0.18 * s, C.stone, 0.34 * s, 10, STONE)
  r.cyl(u, v, 0.18 * s, 0.06 * s, 0.55 * s, C.wood, 0.05 * s, 7, WOOD)
  r.cyl(u, v, 0.67 * s, 0.39 * s, 0.09 * s, C.wood, 0.39 * s, 12, WOOD)
  r.cyl(u, v, 0.76 * s, 0.13 * s, 0.24 * s, C.clayLight, 0.09 * s, 9)
  const ku = r.spec.w * 0.28, kv = -r.spec.d * 0.28
  r.cyl(ku, kv, 0, 0.72 * s, 0.72 * s, C.brick, 0.67 * s, 12, BRICK)
  r.dome(ku, kv, 0.72 * s, 0.67 * s, 0.62 * s, C.darkBrick, BRICK)
  r.box(ku, kv + 0.62 * s, 0.18 * s, 0.48 * s, 0.12 * s, 0.42 * s, C.coal)
  r.cyl(ku, kv, 1.22 * s, 0.18 * s, 0.58 * s, C.darkBrick, 0.15 * s, 8, BRICK)
  const su = -r.spec.w * 0.23, sv = -r.spec.d * 0.35
  shelves(r, su, sv, Math.min(1.8 * s, r.spec.w * 0.45), 1.55 * s)
  for (let i = 0; i < 4; i++) amphora(r, su + (i - 1.5) * 0.35 * s, sv, 0.38 * s, i % 2 ? C.clay : C.clayLight, i < 2 ? 0.43 : 1.01)
  table(r, r.spec.w * 0.19, r.spec.d * 0.29, Math.min(1.35 * s, r.spec.w * 0.34), 0.65 * s)
  for (let i = 0; i < 3; i++) r.cyl(r.spec.w * 0.19 + (i - 1) * 0.3 * s, r.spec.d * 0.29, 0.81 * s, 0.11 * s, 0.16 * s, C.clayLight, 0.07 * s, 8)
  if (rng.chance(0.6)) r.box(-r.spec.w * 0.4, r.spec.d * 0.32, 0, 0.48 * s, 0.55 * s, 0.38 * s, C.clay)
}

function furnishBooks(r: RoomBrush) {
  const su = -r.spec.w * 0.25, sv = -r.spec.d * 0.32
  shelves(r, su, sv, Math.min(2.0, r.spec.w * 0.5), 1.75)
  for (let i = 0; i < 8; i++) {
    const row = Math.floor(i / 4), col = i % 4
    r.cyl(su + (col - 1.5) * 0.31, sv, 0.43 + row * 0.66, 0.055, 0.42, i % 3 ? C.papyrus : C.linen, 0.05, 7)
  }
  table(r, r.spec.w * 0.15, r.spec.d * 0.13, Math.min(1.45, r.spec.w * 0.38), 0.78)
  r.box(r.spec.w * 0.1, r.spec.d * 0.13, 0.875, 0.42, 0.31, 0.035, C.wax)
  r.box(r.spec.w * 0.28, r.spec.d * 0.13, 0.875, 0.38, 0.29, 0.035, C.wax)
  r.box(r.spec.w * 0.11, r.spec.d * 0.13, 0.915, 0.025, 0.32, 0.025, C.bronze, PLAIN, 0.25)
  r.cyl(r.spec.w * 0.31, r.spec.d * 0.25, 0.875, 0.055, 0.09, C.iron, 0.045, 7)
  bench(r, r.spec.w * 0.12, r.spec.d * 0.35, 1.05)
  chest(r, -r.spec.w * 0.3, r.spec.d * 0.26, 0.82)
  pottedHerb(r, r.spec.w * 0.37, -r.spec.d * 0.3, 0.58, false)
  r.box(r.spec.w * 0.04, r.spec.d * 0.13, 0.875, 0.32, 0.44, 0.025, C.papyrus, PLAIN, -0.12)
}

function furnishBank(r: RoomBrush) {
  table(r, 0, r.spec.d * 0.08, Math.min(1.8, r.spec.w * 0.5), 0.84, 0.78)
  scales(r, -0.35, r.spec.d * 0.08, 0.87)
  for (let i = 0; i < 4; i++) r.cyl(0.25 + (i % 2) * 0.22, r.spec.d * 0.08 + Math.floor(i / 2) * 0.19, 0.87, 0.09, 0.025 + i * 0.012, C.bronze, 0.09, 9)
  chest(r, -r.spec.w * 0.28, -r.spec.d * 0.29, 1.15)
  r.box(r.spec.w * 0.29, -r.spec.d * 0.29, 0, 0.9, 0.62, 0.65, C.darkWood, WOOD)
  r.box(r.spec.w * 0.29, -r.spec.d * 0.29, 0.65, 0.94, 0.66, 0.1, C.iron)
  r.box(0.35, r.spec.d * 0.27, 0.875, 0.46, 0.32, 0.035, C.wax)
  bench(r, -r.spec.w * 0.22, r.spec.d * 0.34, 1.1)
}

function furnishMarket(r: RoomBrush, rng: Rng) {
  const w = Math.min(1.65, r.spec.w * 0.4)
  table(r, -r.spec.w * 0.22, r.spec.d * 0.12, w, 0.78, 0.8)
  table(r, r.spec.w * 0.23, -r.spec.d * 0.12, w, 0.78, 0.8)
  for (let i = 0; i < 6; i++) {
    const left = i < 3
    const u = (left ? -r.spec.w * 0.22 : r.spec.w * 0.23) + (i % 3 - 1) * 0.38
    const v = left ? r.spec.d * 0.12 : -r.spec.d * 0.12
    r.dome(u, v, 0.89, 0.13, 0.1, [C.produce, C.meat, C.fish][i % 3])
  }
  for (let i = 0; i < 3; i++) r.cyl(-r.spec.w * 0.3 + i * 0.48, -r.spec.d * 0.34, 0, 0.24, 0.28, '#a88b58', 0.28, 9, WOOD)
  amphora(r, r.spec.w * 0.35, r.spec.d * 0.3, 0.85)
  amphora(r, r.spec.w * 0.23, r.spec.d * 0.34, 0.7, C.clayLight)
  scales(r, r.spec.w * 0.24, -r.spec.d * 0.12, 0.89)
  if (rng.chance(0.5)) r.box(-r.spec.w * 0.32, r.spec.d * 0.33, 0, 0.62, 0.5, 0.42, C.wood, WOOD)
}

function furnishGeneric(r: RoomBrush, rng: Rng) {
  const variant = rng.int(0, 2), shift = (variant - 1) * r.spec.w * 0.055
  table(r, -r.spec.w * 0.12 + shift, r.spec.d * (variant === 2 ? 0.08 : 0.18), Math.min(1.8, r.spec.w * 0.45), 0.72, 0.82)
  shelves(r, -r.spec.w * 0.24, -r.spec.d * 0.34, Math.min(1.75, r.spec.w * 0.42), 1.35 + variant * 0.15)
  amphora(r, r.spec.w * 0.28, -r.spec.d * 0.28, 0.9)
  if (variant !== 1) amphora(r, r.spec.w * 0.36, -r.spec.d * 0.08, 0.7, C.clayLight)
  chest(r, r.spec.w * (variant === 0 ? 0.3 : 0.22), r.spec.d * 0.28, 0.72 + variant * 0.1)
  bench(r, -r.spec.w * 0.24, r.spec.d * 0.35, Math.min(1.25, r.spec.w * 0.3))
  if (variant === 2) drapedTextile(r, -r.spec.w * 0.12 + shift, r.spec.d * 0.08, 0.92, Math.min(1.2, r.spec.w * 0.3), 0.64, C.frescoGreen, 0, 0.24)
  if (rng.chance(0.65)) lamp(r, 0, -r.spec.d * 0.12)
}

function furnishBedroom(r: RoomBrush, rng: Rng, wealthy: boolean) {
  const variant = rng.int(0, 3), outer = r.spec.u < 0 ? -1 : 1
  const turn = variant === 1 || variant === 3 ? Math.PI / 2 : 0
  const clearance = turn ? 1.12 : 0.62
  const bedU = outer * Math.max(0.15, Math.min(r.spec.w * 0.27, r.spec.w / 2 - clearance))
  const bedV = -r.spec.d * (variant === 2 ? 0.2 : 0.13)
  const blanket = rng.pick(wealthy ? [C.linen, C.madder, C.frescoGreen] : [C.wool, '#a99170', '#a47d62'])
  bed(r, bedU, bedV, wealthy, turn, blanket)
  lamp(r, outer * r.spec.w * 0.34, r.spec.d * 0.07)
  if (variant !== 1 || wealthy) chest(r, outer * r.spec.w * 0.29, -r.spec.d * 0.34, wealthy ? 0.95 : 0.72)
  if (variant === 0) {
    const cu = outer * r.spec.w * 0.04, cv = -r.spec.d * 0.33
    r.box(cu, cv, 0.18, 0.62, 0.9, 0.28, C.wood, WOOD)
    r.box(cu, cv, 0.46, 0.52, 0.77, 0.09, C.linen)
    basket(r, outer * r.spec.w * 0.3, r.spec.d * 0.3, C.produce, 0.82)
  } else if (variant === 1) {
    distaff(r, outer * r.spec.w * 0.25, r.spec.d * 0.24)
    basket(r, outer * r.spec.w * 0.34, r.spec.d * 0.32, C.wool, 0.9)
    stool(r, outer * r.spec.w * 0.08, r.spec.d * 0.28)
    for (let i = 0; i < 3; i++) wallFace(r, 'back', outer * r.spec.w * 0.24 + i * 0.18, 0.46, 0.06, 0.16, C.wood)
  } else if (variant === 2) {
    const tu = outer * r.spec.w * 0.23, tv = r.spec.d * 0.27
    table(r, tu, tv, Math.min(1.05, r.spec.w * 0.28), 0.58, 0.64)
    r.box(tu, tv, 0.735, 0.38, 0.28, 0.035, C.wax)
    r.box(tu + 0.15, tv, 0.775, 0.025, 0.28, 0.025, C.bronze, PLAIN, 0.2)
    r.cyl(tu - 0.25, tv, 0.73, 0.05, 0.36, C.papyrus, 0.045, 7)
    stool(r, outer * r.spec.w * 0.08, r.spec.d * 0.3)
  } else {
    const tu = outer * r.spec.w * 0.25, tv = r.spec.d * 0.28
    table(r, tu, tv, Math.min(1.0, r.spec.w * 0.26), 0.58, 0.62)
    r.cyl(tu - 0.18, tv, 0.71, 0.12, 0.15, C.clay, 0.09, 8)
    r.cyl(tu + 0.17, tv, 0.71, 0.09, 0.1, C.clayLight, 0.07, 8)
    basket(r, outer * r.spec.w * 0.32, -r.spec.d * 0.02, C.straw, 0.8)
    linenStack(r, outer * r.spec.w * 0.25, -r.spec.d * 0.35, 0.52)
  }
  if (wealthy) {
    if (variant !== 0) pottedHerb(r, -outer * r.spec.w * 0.25, -r.spec.d * 0.31, 0.68, variant % 2 === 0)
    wallFace(r, 'back', -outer * r.spec.w * 0.15, 0.37, 0.42, 0.28, variant % 2 ? C.frescoBlue : C.red)
  }
}

function furnishKitchen(r: RoomBrush, rng: Rng, wealthy: boolean) {
  hearth(r, -r.spec.w * 0.25, -r.spec.d * 0.28, wealthy ? 1 : 0.78)
  table(r, r.spec.w * 0.17, r.spec.d * 0.15, Math.min(1.4, r.spec.w * 0.38), 0.68, 0.72)
  amphora(r, r.spec.w * 0.33, -r.spec.d * 0.27, 0.82)
  r.cyl(r.spec.w * 0.07, r.spec.d * 0.15, 0.81, 0.16, 0.2, C.clay, 0.12, 8)
  r.cyl(r.spec.w * 0.25, r.spec.d * 0.15, 0.81, 0.12, 0.12, C.clayLight, 0.09, 8)
  r.box(-r.spec.w * 0.3, r.spec.d * 0.27, 0, 0.75, 0.52, 0.52, C.stone, STONE)
  r.box(-r.spec.w * 0.3, r.spec.d * 0.27, 0.43, 0.57, 0.36, 0.1, C.water)
  basket(r, r.spec.w * 0.32, r.spec.d * 0.3, C.produce, 0.82)
  if (wealthy) pottedHerb(r, 0, -r.spec.d * 0.36, 0.62, true)
  if (!wealthy && rng.chance(0.5)) shelves(r, r.spec.w * 0.24, -r.spec.d * 0.35, Math.min(1.1, r.spec.w * 0.3), 1.35)
}

function furnishTablinum(r: RoomBrush) {
  table(r, 0, r.spec.d * 0.12, Math.min(1.55, r.spec.w * 0.4), 0.78)
  chest(r, -r.spec.w * 0.3, -r.spec.d * 0.28, 0.95)
  for (let i = 0; i < 4; i++) r.cyl(-r.spec.w * 0.18 + i * 0.22, -r.spec.d * 0.3, 0, 0.055, 0.46, C.papyrus, 0.05, 7)
  bench(r, r.spec.w * 0.2, r.spec.d * 0.3, Math.min(1.2, r.spec.w * 0.3))
  lamp(r, r.spec.w * 0.3, -r.spec.d * 0.12)
}

function furnishTriclinium(r: RoomBrush) {
  const s = Math.max(0.65, Math.min(1, Math.min(r.spec.w, r.spec.d) / 5))
  for (const [u, v, turn] of [[-0.85 * s, 0, Math.PI / 2], [0.85 * s, 0, Math.PI / 2], [0, -0.9 * s, 0]] as const) {
    for (const end of [-1, 1]) r.softBox(u - Math.sin(turn) * end * 0.58 * s, v + Math.cos(turn) * end * 0.58 * s, 0, 0.55 * s, 0.16 * s, 0.28, C.darkWood, WOOD, turn, 0.04)
    r.softBox(u, v, 0.25, 0.72 * s, 1.75 * s, 0.25, C.wood, WOOD, turn, 0.08)
    drapedTextile(r, u, v, 0.5, 0.68 * s, 1.68 * s, C.madder, turn, 0.24)
    r.softBox(u + Math.sin(turn) * 0.66 * s, v - Math.cos(turn) * 0.66 * s, 0.66, 0.52 * s, 0.36 * s, 0.12, C.linen, CLOTH, turn, 0.09)
  }
  table(r, 0, 0.15 * s, 0.9 * s, 0.75 * s, 0.48 * s)
  r.cyl(0, 0.15 * s, 0.57 * s, 0.12 * s, 0.19 * s, C.bronze, 0.08 * s, 8)
  for (const side of [-1, 1]) r.cyl(side * 0.27 * s, 0.18 * s, 0.57 * s, 0.09 * s, 0.045, C.clayLight, 0.1 * s, 8)
  lamp(r, r.spec.w * 0.32, r.spec.d * 0.3)
}

function furnishAtrium(r: RoomBrush) {
  const w = Math.min(2.6, r.spec.w * 0.5), d = Math.min(2.1, r.spec.d * 0.45)
  pool(r, 0, 0, w, d)
  for (const su of [-1, 1]) for (const sv of [-1, 1]) r.column(su * (w / 2 + 0.22), sv * (d / 2 + 0.22), 0, 0.13, r.floorHeight * 0.74)
  chest(r, -r.spec.w * 0.33, -r.spec.d * 0.3, 0.85)
  r.box(r.spec.w * 0.33, -r.spec.d * 0.34, 0.7, 0.65, 0.18, 0.75, C.red)
  r.box(r.spec.w * 0.33, -r.spec.d * 0.28, 1.45, 0.78, 0.35, 0.1, C.stone, STONE)
  for (const side of [-1, 1]) {
    r.cyl(r.spec.w * 0.33 + side * 0.17, -r.spec.d * 0.28, 1.5, 0.045, 0.18, C.bronze, 0.065, 7)
    r.dome(r.spec.w * 0.33 + side * 0.17, -r.spec.d * 0.28, 1.67, 0.06, 0.07, C.bronze)
  }
  r.ring(-w / 2 - 0.38, 0, 0, 0.3, 0.09, 0.62, C.marble, STONE)
  lamp(r, r.spec.w * 0.33, -r.spec.d * 0.22, 1.5)
}

function furnishPeristyle(r: RoomBrush) {
  const n = 2
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const u = -r.spec.w * 0.36 + i * (r.spec.w * 0.72) / Math.max(1, n - 1)
    r.column(u, side * r.spec.d * 0.34, 0, 0.14, r.floorHeight * 0.72)
  }
  const basinW = Math.min(1.8, r.spec.w * 0.32), basinD = Math.min(1.6, r.spec.d * 0.32)
  r.box(0, 0, 0.012, basinW + 0.5, basinD + 0.5, 0.05, C.stone, MARBLE)
  pool(r, 0, 0, basinW, basinD)
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const u = su * r.spec.w * 0.3, v = sv * r.spec.d * 0.16
    r.box(u, v, 0, Math.min(1.1, r.spec.w * 0.2), Math.min(0.8, r.spec.d * 0.2), 0.28, '#697b42', LEAVES)
  }
}

function bathPier(r: RoomBrush, u: number, v: number, spring: number, size: number, cold: boolean) {
  r.softBox(u, v, 0, size * 1.42, size * 1.42, 0.18, C.stone, STONE, 0, 0.06)
  r.frustum(u, v, 0.18, size, size, spring - 0.34, size * 0.84, size * 0.84, cold ? C.marble : C.stone, cold ? MARBLE : STONE)
  r.softBox(u, v, spring - 0.16, size * 1.22, size * 1.22, 0.16, C.stone, STONE, 0, 0.055)
  r.softBox(u, v, spring, size * 1.52, size * 1.52, 0.12, cold ? C.marble : C.stone, cold ? MARBLE : STONE, 0, 0.055)
}

function bathArchitecture(r: RoomBrush) {
  const kind = r.spec.kind
  if (kind === 'palaestra' || kind === 'apodyterium' || kind === 'praefurnium') return
  const w = r.spec.w, d = r.spec.d, fh = r.floorHeight
  const spring = fh * 0.56, size = Math.min(0.62, Math.max(0.4, Math.min(w, d) * 0.055))
  const cold = kind === 'frigidarium'
  const rows = cold ? [-d * 0.28, 0, d * 0.24] : [-d * 0.27, d * 0.08]
  for (const side of [-1, 1]) {
    for (const v of rows) bathPier(r, side * w * 0.34, v, spring, size, cold)
    r.softBox(side * w * 0.34, -d * 0.03, spring + 0.12, size * 1.28, d * 0.64, 0.2, C.stone, STONE, 0, 0.055)
  }
  r.softBox(0, -d * 0.28, spring + 0.12, w * 0.76, size * 1.32, 0.22, C.stone, STONE, 0, 0.055)
  const length = Math.min(3.1, d * 0.34), span = w * (cold ? 0.8 : 0.74)
  const rise = Math.min(span * 0.43, fh * 0.3)
  r.vault(0, -d / 2 + length / 2 + 0.16, spring + 0.34, length, span, rise, cold ? '#c6d0bd' : '#d5b89a', PLAIN, Math.PI / 2)
  if (kind === 'caldarium') {
    r.ellipseRing(0, -d * 0.28, 0, w * 0.32, d * 0.2, Math.min(0.38, w * 0.055), spring, '#c79572', PLAIN, Math.PI, Math.PI * 2)
    r.ellipseRing(0, -d * 0.28, spring, w * 0.32 + 0.05, d * 0.2 + 0.05, Math.min(0.43, w * 0.06), 0.16, C.stone, STONE, Math.PI, Math.PI * 2)
  }
}

function furnishBathRoom(r: RoomBrush, rng: Rng) {
  const w = r.spec.w, d = r.spec.d
  bathArchitecture(r)
  if (r.spec.kind === 'palaestra') {
    const columnH = r.floorHeight * 0.72
    r.softBox(0, 0, 0.008, Math.min(1.35, w * 0.08), d * 0.7, 0.025, '#b9a77f', MOSAIC, 0, 0.035)
    for (const side of [-1, 1]) r.softBox(side * Math.min(0.72, w * 0.043), 0, 0.034, 0.065, d * 0.7, 0.012, C.ivory, MOSAIC, 0, 0.008)
    const n = Math.max(3, Math.min(6, Math.floor(w / 4)))
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) r.column(-w * 0.4 + i * w * 0.8 / (n - 1), side * d * 0.39, 0, 0.18, columnH)
      r.softBox(0, side * d * 0.39, columnH - 0.08, w * 0.84, 0.36, 0.2, C.stone, STONE, 0, 0.055)
      r.softBox(0, side * d * 0.39, columnH + 0.12, w * 0.86, 0.44, 0.09, C.marble, STONE, 0, 0.045)
      pottedHerb(r, side * w * 0.42, -d * 0.3, 0.95, side > 0)
    }
    bench(r, -w * 0.28, d * 0.25, Math.min(2.2, w * 0.2))
    bench(r, w * 0.28, -d * 0.25, Math.min(2.2, w * 0.2))
    for (let i = 0; i < 3; i++) r.cyl(-0.5 + i * 0.45, -d * 0.24, 0, 0.12 + i * 0.025, 0.16, C.stone, 0.1, 8, STONE)
    r.ring(w * 0.24, d * 0.12, 0, 0.32, 0.07, 0.07, C.bronze, PLAIN)
    r.ring(-w * 0.12, d * 0.06, 0.02, Math.min(2.2, d * 0.18), 0.035, 0.025, '#d4c5a2', PLAIN)
    for (let i = 0; i < 4; i++) {
      const u = -w * 0.2 + i * 0.42
      r.cyl(u, -d * 0.12, 0, 0.11, 0.18, C.stone, 0.09, 8, STONE)
      r.box(u + 0.16, -d * 0.12, 0.12, 0.3, 0.08, 0.07, C.bronze)
    }
    for (const u of [-w * 0.34, w * 0.34]) {
      r.box(u, -d * 0.34, 0, 1.2, 0.55, 0.16, '#6b7846', LEAVES)
      r.box(u, -d * 0.34, 0.16, 1.05, 0.42, 0.08, '#839055', LEAVES)
    }
    table(r, -w * 0.28, -d * 0.24, 1.6, 0.68, 0.58)
    amphora(r, -w * 0.28 - 0.35, -d * 0.24, 0.5, C.clay, 0.67)
    linenStack(r, -w * 0.28 + 0.32, -d * 0.24, 0.67)
    for (let i = 0; i < 6; i++) r.cyl(-w * 0.04 + i * 0.19, d * 0.3, 0, 0.07, 0.035, C.stone, 0.07, 7, STONE)
    return
  }
  if (r.spec.kind === 'apodyterium') {
    bathMosaic(r)
    bench(r, -w * 0.27, -d * 0.29, Math.min(2.4, w * 0.36))
    bench(r, w * 0.27, -d * 0.29, Math.min(2.4, w * 0.36))
    bench(r, -w * 0.4, 0, Math.min(1.8, d * 0.4), Math.PI / 2)
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) * Math.min(0.85, w * 0.14)
      for (const side of [-1, 1]) r.softBox(u + side * 0.24, -d / 2 + 0.12, 0.55, 0.055, 0.18, 0.95, C.stone, STONE, 0, 0.015)
      r.softBox(u, -d / 2 + 0.12, 1.48, 0.54, 0.18, 0.08, C.stone, STONE, 0, 0.025)
      r.softBox(u, -d / 2 + 0.13, 1.08, 0.07, 0.22, 0.07, C.wood, WOOD, 0, 0.015)
      if (i === 0 || i === 2) {
        r.softBox(u, -d / 2 + 0.12, 0.56, 0.54, 0.3, 0.06, C.wood, WOOD, 0, 0.025)
        linenStack(r, u, -d / 2 + 0.23, 0.62)
      }
    }
    chest(r, -w * 0.34, d * 0.18, 0.85)
    lamp(r, w * 0.34, d * 0.18)
    amphora(r, w * 0.32, -d * 0.18, 0.58)
    linenStack(r, w * 0.27, -d * 0.29, 0.5)
    for (let i = 0; i < 3; i++) r.softBox(-w * 0.4, -0.28 + i * 0.28, 0.51, 0.28, 0.19, 0.05, C.linen, CLOTH, i * 0.4, 0.04)
    return
  }
  if (r.spec.kind === 'tepidarium') {
    bathMosaic(r)
    bench(r, -w * 0.26, -d * 0.25, Math.min(2.1, w * 0.35))
    bench(r, w * 0.26, d * 0.22, Math.min(2.1, w * 0.35))
    hearth(r, 0, -d * 0.28, 0.68)
    table(r, -w * 0.17, d * 0.22, Math.min(1.2, w * 0.25), 0.65, 0.62)
    amphora(r, w * 0.32, -d * 0.12, 0.62)
    amphora(r, w * 0.24, -d * 0.12, 0.48, C.clayLight)
    linenStack(r, -w * 0.17, d * 0.22, 0.71)
    fuelStack(r, -w * 0.3, -d * 0.28)
    return
  }
  if (r.spec.kind === 'caldarium' || r.spec.kind === 'frigidarium') {
    const hot = r.spec.kind === 'caldarium'
    bathMosaic(r)
    pool(r, 0, -d * (hot ? 0.13 : 0.1), Math.min(hot ? 6.5 : 7.4, w * (hot ? 0.66 : 0.72)), Math.min(hot ? 4.4 : 6.2, d * (hot ? 0.5 : 0.64)), hot, !hot)
    bench(r, w * 0.28, d * 0.3, Math.min(1.8, w * 0.3))
    drapedTextile(r, w * 0.28, d * 0.3, 0.52, Math.min(1.2, w * 0.22), 0.32, hot ? C.linen : C.woad, 0, 0.2)
    amphora(r, w * 0.34, -d * 0.24, 0.55)
    r.softBox(0, -d * 0.46, 0.02, w * 0.7, 0.12, 0.035, '#56646a', PLAIN, 0, 0.015)
    if (hot) {
      labrum(r, -w * 0.34, d * 0.27)
      hearth(r, w * 0.32, -d * 0.34, 0.62)
      fuelStack(r, w * 0.25, -d * 0.35)
    } else {
      bench(r, -w * 0.3, d * 0.34, Math.min(1.65, w * 0.28))
      linenStack(r, -w * 0.3, d * 0.34, 0.52)
    }
    return
  }
  if (r.spec.kind === 'praefurnium') {
    hearth(r, -w * 0.18, -d * 0.22, Math.min(1.35, w * 0.16))
    r.frustum(-w * 0.18, -d * 0.22, 1.0, 1.35, 1.05, 1.2, 0.72, 0.62, C.darkBrick)
    for (let i = 0; i < 3; i++) {
      const v = -d * 0.28 + i * 0.75
      r.cyl(w * 0.24, v, 0, 0.32, 0.85, C.bronze, 0.36, 10)
      r.cyl(w * 0.24, v, 0.85, 0.39, 0.1, C.iron, 0.39, 10)
      r.box(w * 0.24 - 0.45, v, 0.35, 0.9, 0.07, 0.07, C.bronze)
    }
    fuelStack(r, -w * 0.28, d * 0.28)
    fuelStack(r, -w * 0.08, d * 0.3)
    for (let i = 0; i < 4; i++) r.box(-w * 0.3 + i * 0.22, d * 0.3, 0, 0.14, 0.72, 0.14, C.darkWood, WOOD)
    for (let i = 0; i < 4; i++) r.cyl(-w * 0.35 + i * 0.45, d * 0.08, 0, 0.11, 0.38, C.brick, 0.1, 8, BRICK)
    r.box(0, d * 0.1, 0.03, w * 0.58, 0.12, 0.04, '#56646a')
    table(r, -w * 0.3, -d * 0.02, 1.1, 0.62, 0.66)
    for (let i = 0; i < 3; i++) r.box(-w * 0.3 + i * 0.18, -d * 0.02, 0.73, 0.07, 0.52, 0.06, C.iron)
    if (rng.chance(0.5)) amphora(r, w * 0.3, d * 0.3, 0.8)
  }
}

function furnish(r: RoomBrush, rng: Rng, floorHeight: number, top: boolean, wealthy: boolean) {
  switch (r.spec.kind) {
    case 'pistrinum': furnishBakery(r, rng); break
    case 'thermopolium': furnishTavern(r, rng); break
    case 'fullonica': furnishFullonica(r, rng); break
    case 'faber': furnishSmith(r); break
    case 'figulus': furnishPotter(r, rng); break
    case 'librarius': furnishBooks(r); break
    case 'argentarius': furnishBank(r); break
    case 'market': furnishMarket(r, rng); break
    case 'taberna': case 'schola': furnishGeneric(r, rng); break
    case 'store': furnishStore(r, rng); break
    case 'cenaculum': furnishBedroom(r, rng, false); break
    case 'cubiculum': furnishBedroom(r, rng, wealthy); break
    case 'culina': furnishKitchen(r, rng, wealthy); break
    case 'triclinium': furnishTriclinium(r); break
    case 'tablinum': furnishTablinum(r); break
    case 'atrium': furnishAtrium(r); break
    case 'peristyle': furnishPeristyle(r); break
    case 'fauces': {
      bench(r, 0, -r.spec.d * 0.22, Math.min(1.35, r.spec.w * 0.65))
      r.box(0, 0, 0.008, Math.min(0.8, r.spec.w * 0.42), r.spec.d * 0.82, 0.022, '#9c7963', MOSAIC)
      for (const side of [-1, 1]) r.cyl(side * Math.min(0.58, r.spec.w * 0.27), r.spec.d / 2 - 0.18, 0.01, 0.075, 0.035, C.bronze, 0.075, 8)
      break
    }
    case 'stairs': {
      const run = Math.min(3.6, r.spec.d * 0.44), width = Math.max(0.75, Math.min(1.25, r.spec.w - 0.22))
      if (!top) {
        const n = Math.max(10, Math.min(12, Math.round(floorHeight / 0.27)))
        for (let i = 0; i < n; i++) {
          const h = floorHeight * (i + 1) / n
          r.box(0, -r.spec.d / 2 + 0.18 + (i + 0.5) * run / n, 0, width, run / n + 0.015, h, shade(C.stone, 0.95 + (i % 3) * 0.035), STONE)
        }
        r.box(0, -r.spec.d / 2 + run + 0.55, 0, width, 1.1, floorHeight, C.stone, STONE)
        for (const side of [-1, 1]) r.box(side * width * 0.47, -r.spec.d / 2 + run + 0.55, floorHeight, 0.07, 1.1, 0.72, C.wood, WOOD)
      } else {
        r.box(0, -r.spec.d / 2 + 0.65, 0, width, 1.3, 0.16, C.stone, STONE)
        for (const side of [-1, 1]) r.box(side * width * 0.47, -r.spec.d / 2 + 0.65, 0.16, 0.07, 1.3, 0.72, C.wood, WOOD)
      }
      break
    }
    case 'palaestra': case 'apodyterium': case 'tepidarium': case 'caldarium': case 'frigidarium': case 'praefurnium':
      furnishBathRoom(r, rng); break
  }
}

function furnishedRoom(b: SolidBrush, spec: RoomSpec, y: number, rng: Rng, fh: number, top: boolean, wealthy: boolean): InteriorRoom {
  const room = addRoom(b, spec, y)
  const detailStart = b.out.length, brush = new RoomBrush(b, spec, y + 0.12, fh)
  decorateRoom(brush, rng, b.life.from, wealthy)
  furnish(brush, rng, fh, top, wealthy)
  room.solids.push(...b.out.slice(detailStart))
  return room
}

function completeFloor(b: SolidBrush, specs: RoomSpec[], y: number, fh: number, top: boolean, wealthy: boolean, rng: Rng, upper = false): InteriorRoom[] {
  const rooms = specs.map(spec => furnishedRoom(b, spec, y, rng, fh, top, wealthy))
  const architecturalStart = b.out.length
  addStructuralBase(b, Math.max(...specs.map(s => Math.abs(s.u) + s.w / 2)) * 2,
    Math.max(...specs.map(s => Math.abs(s.v) + s.d / 2)) * 2, y, fh, upper)
  addPartitions(b, specs, y, fh)
  if (rooms.length) rooms[0].solids.push(...b.out.slice(architecturalStart))
  return rooms
}

function tradeKind(id: string, use: string): string {
  if (['pistrinum', 'baker'].includes(id)) return 'pistrinum'
  if (['thermopolium', 'caupona', 'vinarius', 'cookshop', 'tavern', 'inn'].includes(id)) return 'thermopolium'
  if (['fullonica', 'fuller', 'dyer', 'tinctoria'].includes(id)) return 'fullonica'
  if (['faber', 'smith'].includes(id)) return 'faber'
  if (['figulus', 'potter'].includes(id)) return 'figulus'
  if (['librarius', 'scribe'].includes(id)) return 'librarius'
  if (id === 'argentarius') return 'argentarius'
  if (['lanius', 'piscarius', 'holitor', 'olearius'].includes(id) || use === 'market') return 'market'
  return 'taberna'
}

const SHOP_NAMES: Record<string, [string, string]> = {
  pistrinum: ['pistrinum', 'Bakery and mill'], thermopolium: ['thermopolium', 'Hot-food bar and tavern'],
  fullonica: ['fullonica', 'Fullery and dye works'], faber: ['fabrica ferraria', 'Smithy'],
  figulus: ['officina figuli', "Potter's workshop"], librarius: ['taberna libraria', 'Bookshop and scriptorium'],
  argentarius: ['mensa argentaria', "Banker's table"], market: ['taberna annonaria', 'Food market'],
  taberna: ['taberna', 'Shop and workshop'], schola: ['schola', 'Meeting hall'],
}

function buildShopFloor(b: SolidBrush, rng: Rng, kind: string, W: number, D: number, y: number, fh: number, hasUp: boolean, dwelling: boolean): InteriorRoom[] {
  const stairW = hasUp ? Math.min(2.1, Math.max(1.35, W * 0.22)) : 0
  const mainW = W - stairW, rearD = Math.min(2.7, Math.max(1.3, D * 0.25)), mainD = D - rearD
  const mainU = -W / 2 + mainW / 2, mainV = -D / 2 + rearD + mainD / 2
  const [name, shown] = SHOP_NAMES[kind] ?? SHOP_NAMES.taberna
  const rooms: InteriorRoom[] = []
  const specs: RoomSpec[] = [
    { name, nameShown: shown, kind, u: mainU, v: mainV, w: mainW, d: mainD, door: 'front', doorWidth: Math.min(1.8, mainW * 0.35) },
    { name: dwelling ? 'cenaculum' : 'cella', nameShown: dwelling ? 'Living and sleeping room' : 'Store and preparation room', kind: dwelling ? 'cenaculum' : 'store', u: mainU, v: -D / 2 + rearD / 2, w: mainW, d: rearD, door: 'front' },
  ]
  if (hasUp) specs.push({ name: 'scalae', nameShown: 'Stairs and landing', kind: 'stairs', u: W / 2 - stairW / 2, v: 0, w: stairW, d: D, door: 'front', open: ['left'] })
  for (const spec of specs) rooms.push(furnishedRoom(b, spec, y, rng, fh, !hasUp, false))
  const architecturalStart = b.out.length
  addStructuralBase(b, W, D, y, fh, false)
  addPartitions(b, specs, y, fh)
  if (rooms.length) rooms[0].solids.push(...b.out.slice(architecturalStart))
  return rooms
}

function buildUpperFloor(b: SolidBrush, rng: Rng, W: number, D: number, y: number, fh: number, top: boolean, wealthy: boolean): InteriorRoom[] {
  const corridor = Math.min(1.35, Math.max(1.0, W * 0.1)), rearD = Math.min(3.7, Math.max(2.2, D * 0.25))
  const sideW = (W - corridor) / 2, apartmentD = (D - rearD) / 2
  const leftU = -corridor / 2 - sideW / 2, rightU = corridor / 2 + sideW / 2
  const specs: RoomSpec[] = []
  for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
    const n = row * 2 + col + 1, left = col === 0
    specs.push({
      name: `${wealthy ? 'cubiculum' : 'cenaculum'}-${n}`,
      nameShown: wealthy ? `Bedchamber ${n}` : `Apartment ${n}: living and sleeping room`,
      kind: wealthy ? 'cubiculum' : 'cenaculum', u: left ? leftU : rightU,
      v: -D / 2 + rearD + (row + 0.5) * apartmentD, w: sideW, d: apartmentD,
      door: left ? 'right' : 'left',
    })
  }
  specs.push(
    { name: wealthy ? 'triclinium-superius' : 'culina-communis', nameShown: wealthy ? 'Upper dining room' : 'Shared upstairs kitchen', kind: wealthy ? 'triclinium' : 'culina', u: leftU, v: -D / 2 + rearD / 2, w: sideW, d: rearD, door: 'right' },
    { name: wealthy ? 'tablinum-superius' : 'cella-communis', nameShown: wealthy ? 'Upstairs study' : 'Shared store room', kind: wealthy ? 'tablinum' : 'store', u: rightU, v: -D / 2 + rearD / 2, w: sideW, d: rearD, door: 'left' },
    { name: 'scalae', nameShown: 'Stairs and landing', kind: 'stairs', u: 0, v: 0, w: corridor, d: D, door: 'front', open: ['left', 'right'] },
  )
  return completeFloor(b, specs, y, fh, top, wealthy, rng, true)
}

function buildDomusGround(b: SolidBrush, rng: Rng, W: number, D: number, y: number, fh: number, hasUp: boolean): InteriorRoom[] {
  const atriumW = W * 0.46, sideW = (W - atriumW) / 2, atriumD = D * 0.3, atriumV = D * 0.13
  const atriumBack = atriumV - atriumD / 2, periD = D * 0.25, periV = -D / 2 + periD / 2, periFront = -D / 2 + periD
  const faucesD = D / 2 - (atriumV + atriumD / 2), rearD = atriumBack + D / 2
  const leftU = -atriumW / 2 - sideW / 2, rightU = atriumW / 2 + sideW / 2
  const serviceD = rearD / 2
  const specs: RoomSpec[] = [
    { name: 'fauces', nameShown: 'Entrance passage', kind: 'fauces', u: 0, v: atriumV + atriumD / 2 + faucesD / 2, w: Math.min(2.5, W * 0.2), d: faucesD, door: 'front', doorWidth: 1.45 },
    { name: 'atrium', nameShown: 'Atrium and impluvium', kind: 'atrium', u: 0, v: atriumV, w: atriumW, d: atriumD, door: 'front', doorWidth: 1.45 },
    { name: 'cubiculum-1', nameShown: 'Atrium bedchamber', kind: 'cubiculum', u: leftU, v: atriumV, w: sideW, d: atriumD, door: 'right' },
    { name: 'cubiculum-2', nameShown: 'Atrium bedchamber', kind: 'cubiculum', u: rightU, v: atriumV, w: sideW, d: atriumD, door: 'left' },
    { name: 'tablinum', nameShown: 'Tablinum: study and reception', kind: 'tablinum', u: 0, v: (atriumBack + periFront) / 2, w: atriumW, d: atriumBack - periFront, door: 'front', doorWidth: 1.5 },
    { name: 'peristylium', nameShown: 'Peristyle garden', kind: 'peristyle', u: 0, v: periV, w: atriumW, d: periD, door: 'front', doorWidth: 1.4 },
    { name: 'triclinium', nameShown: 'Dining room with three couches', kind: 'triclinium', u: rightU, v: -D / 2 + rearD / 2, w: sideW, d: rearD, door: 'left' },
    { name: 'culina', nameShown: 'Kitchen and hearth', kind: 'culina', u: leftU, v: atriumBack - serviceD / 2, w: sideW, d: serviceD, door: 'right' },
    hasUp
      ? { name: 'scalae', nameShown: 'Stairs and landing', kind: 'stairs', u: leftU, v: -D / 2 + serviceD / 2, w: sideW, d: serviceD, door: 'right' }
      : { name: 'cubiculum-3', nameShown: 'Rear bedchamber', kind: 'cubiculum', u: leftU, v: -D / 2 + serviceD / 2, w: sideW, d: serviceD, door: 'right' },
  ]
  return completeFloor(b, specs, y, fh, !hasUp, true, rng)
}

function buildBaths(b: SolidBrush, rng: Rng, W: number, D: number, y: number, fh: number, gym: boolean, early = false): InteriorRoom[] {
  const palD = D * (gym ? 0.34 : 0.3), apoD = D * 0.16, rearD = D * 0.3, tepD = D - palD - apoD - rearD
  const palV = D / 2 - palD / 2, apoV = D / 2 - palD - apoD / 2, tepV = -D / 2 + rearD + tepD / 2
  const rearV = -D / 2 + rearD / 2, axisW = W * 0.46
  const calW = W * (early ? 0.5 : 0.46), serviceW = early ? 0 : W * 0.27, frigW = W - calW - serviceW
  const specs: RoomSpec[] = [
    { name: 'palaestra', nameShown: 'Exercise court', kind: 'palaestra', u: 0, v: palV, w: W, d: palD, door: 'front', doorWidth: 2.4 },
    { name: 'apodyterium', nameShown: 'Changing room', kind: 'apodyterium', u: 0, v: apoV, w: axisW, d: apoD, door: 'front', doorWidth: 1.7 },
    { name: 'tepidarium', nameShown: 'Warm room', kind: 'tepidarium', u: 0, v: tepV, w: axisW * 0.9, d: tepD, door: 'front', doorWidth: 1.5 },
    { name: 'caldarium', nameShown: 'Hot room and apsidal hot plunge', kind: 'caldarium', u: early ? W / 2 - calW / 2 : 0, v: rearV, w: calW, d: rearD, door: 'front', doorWidth: 1.8 },
    { name: 'frigidarium', nameShown: 'Cold hall and elliptical plunge', kind: 'frigidarium', u: -W / 2 + frigW / 2, v: rearV, w: frigW, d: rearD, door: 'front', doorWidth: 1.65 },
    ...(early ? [] : [{ name: 'praefurnium', nameShown: 'Furnace and boiler room', kind: 'praefurnium', u: W / 2 - serviceW / 2, v: rearV, w: serviceW, d: rearD, door: 'left' as DoorSide, doorWidth: 1.25 }]),
  ]
  return completeFloor(b, specs, y, fh, true, true, rng)
}

function floorHeight(culture: Culture): number {
  return Math.max(2.7, Math.min(4.2, paletteFor(culture).floorHeight))
}

function safeGround(heightAt: (x: number, z: number) => number, center: V2): number {
  const y = heightAt(center[0], center[1])
  return Number.isFinite(y) ? y : 0
}

function emptyInterior(key: string, ids: { lot?: number; siteId?: string }): RomanInterior {
  return { key, ...ids, center: [0, 0], w: 0, d: 0, rot: 0, floors: [] }
}

export function buildLotInterior(city: GeneratedCity, index: number, heightAt: (x: number, z: number) => number, emitGeometry = true): RomanInterior {
  if (!Number.isInteger(index) || index < 0 || index >= city.lots.name.length) return emptyInterior(`lot:${index}`, { lot: index })
  const f = city.lots.f, o = index * 8
  const center: V2 = [f[o], f[o + 1]], rot = f[o + 2], w = f[o + 3], d = f[o + 4]
  const from = f[o + 5], to = f[o + 6], count = Math.max(0, Math.round(f[o + 7]))
  if (![...center, rot, w, d, from, to].every(Number.isFinite) || w <= 0 || d <= 0 || count < 1) return { ...emptyInterior(`lot:${index}`, { lot: index }), center, w, d, rot }
  const di = city.lots.district[index], district = city.districts[di], culture = district?.culture ?? city.era.culture
  const use = district?.use ?? 'residential', wealth = district?.wealth ?? 0.35
  const ground = safeGround(heightAt, center), life: Life = { begun: from - 2, from, to }
  const fh = floorHeight(culture), rng = makeRng(seedOf(city.era.id, 'roman-interior-lot', index, center[0], center[1], from))
  const kind = tradeKind(city.lots.trade[index] ?? '', use)
  const wealthy = wealth >= 0.62 && count <= 2 && w >= 12 && d >= 12
  const floors: InteriorFloor[] = []
  for (let indexFloor = 0; indexFloor < count; indexFloor++) {
    const out: Solid[] = [], b = new SolidBrush(center, rot, ground, life, out, emitGeometry), y = ground + indexFloor * fh
    const W = Math.max(2.8, w - 0.56), D = Math.max(3.2, d - 0.56)
    const rooms = indexFloor === 0
      ? wealthy ? buildDomusGround(b, rng, W, D, y, fh, count > 1) : buildShopFloor(b, rng, kind, W, D, y, fh, count > 1, !city.lots.trade[index] && count === 1)
      : buildUpperFloor(b, rng, W, D, y, fh, indexFloor === count - 1, wealthy)
    floors.push({ index: indexFloor, y, rooms })
  }
  return { key: `lot:${index}`, lot: index, center, w, d, rot, floors }
}

export function buildSiteInterior(city: GeneratedCity, siteId: string, heightAt: (x: number, z: number) => number, emitGeometry = true): RomanInterior {
  const site = city.sites.find(s => s.id === siteId)
  if (!site) return emptyInterior(`site:${siteId}`, { siteId })
  const center: V2 = [site.x, site.z], ground = safeGround(heightAt, center)
  const life: Life = { begun: site.from, from: site.built, to: site.ruin ?? site.to }
  const rng = makeRng(seedOf(city.era.id, 'roman-interior-site', site.id, site.x, site.z, site.built))
  const out: Solid[] = [], b = new SolidBrush(center, site.rot, ground, life, out, emitGeometry)
  const W = Math.max(6, Math.min(48, site.L - 0.8)), D = Math.max(8, Math.min(44, site.W - 0.8))
  const baths = ['baths', 'thermae', 'gymnasium'].includes(site.type)
  const market = ['market', 'agora', 'macellum'].includes(site.type)
  const fh = floorHeight(site.culture)
  const rooms = baths ? buildBaths(b, rng, W, D, ground, Math.min(6.4, Math.max(4.8, fh * 1.45)), site.type === 'gymnasium', site.from < -50)
    : buildShopFloor(b, rng, market ? 'market' : 'schola', W, D, ground, fh, false, false)
  return { key: `site:${site.id}`, siteId: site.id, center, w: site.L, d: site.W, rot: site.rot, floors: [{ index: 0, y: ground, rooms }] }
}

const HOME = new Set(['cenaculum', 'cubiculum', 'triclinium', 'tablinum', 'atrium'])
const WORK = new Set(['pistrinum', 'thermopolium', 'fullonica', 'faber', 'figulus', 'librarius', 'argentarius', 'market', 'taberna', 'schola', 'store', 'culina', 'tablinum', 'praefurnium'])
const GYM = new Set(['palaestra', 'apodyterium', 'tepidarium', 'caldarium', 'frigidarium', 'peristyle'])

export function interiorDestination(interior: RomanInterior, activity: 'home' | 'work' | 'gym', seed: number): InteriorDestination {
  const rng = makeRng(seedOf(interior.key, activity, seed))
  const wanted = activity === 'home' ? HOME : activity === 'work' ? WORK : GYM
  let candidates = interior.floors.flatMap(floor => floor.rooms.filter(room => wanted.has(room.kind)).map(room => ({ floor, room })))
  if (activity === 'home') {
    const bedrooms = candidates.filter(c => c.room.kind === 'cenaculum' || c.room.kind === 'cubiculum')
    if (bedrooms.length) candidates = bedrooms
  } else if (activity === 'work') {
    const workshops = candidates.filter(c => !['store', 'culina', 'tablinum'].includes(c.room.kind))
    if (workshops.length) candidates = workshops
  } else {
    const exercise = candidates.filter(c => c.room.kind === 'palaestra')
    if (exercise.length) candidates = exercise
  }
  if (!candidates.length) candidates = interior.floors.flatMap(floor => floor.rooms.filter(room => room.kind !== 'stairs').map(room => ({ floor, room })))
  const ids = { ...(interior.lot !== undefined ? { lot: interior.lot } : {}), ...(interior.siteId !== undefined ? { siteId: interior.siteId } : {}) }
  if (!candidates.length) return { ...ids, floor: 0, room: '', roomShown: '', x: interior.center[0], y: 0, z: interior.center[1] }
  const { floor, room } = rng.pick(candidates)
  const poolRoom = ['atrium', 'peristyle', 'caldarium', 'frigidarium'].includes(room.kind)
  const du = rng.range(-1, 1) * Math.min(0.3, room.w * 0.06)
  const dv = Math.min(room.d * 0.27, poolRoom ? 1.45 : 0.9) + rng.range(-0.12, 0.12)
  const c = Math.cos(interior.rot), s = Math.sin(interior.rot)
  return {
    ...ids, floor: floor.index, room: room.name, roomShown: room.nameShown,
    x: room.center[0] + du * c - dv * s, y: floor.y + 0.15, z: room.center[1] + du * s + dv * c,
  }
}

export function validateRomanInterior(interior: RomanInterior): string[] {
  const errors: string[] = []
  const fail = (message: string) => { if (errors.length < 200) errors.push(message) }
  if (!interior.key) fail('missing interior key')
  if (interior.lot === undefined && interior.siteId === undefined) fail('missing lot or siteId')
  if (![...interior.center, interior.w, interior.d, interior.rot].every(Number.isFinite)) fail('nonfinite interior frame')
  if (interior.w <= 0 || interior.d <= 0) fail('interior dimensions must be positive')
  if (!Number.isInteger(interior.floors.length) || interior.floors.length < 1) fail('interior must have at least one floor')
  if (interior.floors.length > 64) fail('interior has an unreasonable floor count')
  const floorIndices = new Set<number>()
  for (const floor of interior.floors) {
    if (!Number.isInteger(floor.index) || floor.index < 0) fail(`invalid floor index ${floor.index}`)
    if (floorIndices.has(floor.index)) fail(`duplicate floor ${floor.index}`)
    floorIndices.add(floor.index)
    if (!Number.isFinite(floor.y)) fail(`floor ${floor.index} has nonfinite y`)
    if (floor.rooms.length < 1) fail(`floor ${floor.index} has no rooms`)
    if (floor.rooms.length > 32) fail(`floor ${floor.index} has too many rooms`)
    const floorSolidCount = floor.rooms.reduce((sum, room) => sum + room.solids.length, 0)
    const bathFloor = floor.rooms.some(room => ['palaestra', 'apodyterium', 'tepidarium', 'caldarium', 'frigidarium', 'praefurnium'].includes(room.kind))
    const solidBudget = bathFloor ? 900 : 500
    if (floorSolidCount > solidBudget) fail(`floor ${floor.index} exceeds its ${solidBudget}-solid budget`)
    const roomNames = new Set<string>()
    for (const room of floor.rooms) {
      const label = `floor ${floor.index} room ${room.name || '<unnamed>'}`
      if (!room.name) fail(`${label} has no name`)
      if (roomNames.has(room.name)) fail(`${label} is duplicated`)
      roomNames.add(room.name)
      if (!room.kind) fail(`${label} has no kind`)
      if (![...room.center, room.w, room.d].every(Number.isFinite)) fail(`${label} has nonfinite geometry`)
      if (room.w <= 0 || room.d <= 0) fail(`${label} dimensions must be positive`)
      if (room.solids.length < 1) fail(`${label} has no geometry`)
      if (room.solids.length > 512) fail(`${label} has unbounded geometry`)
      room.solids.forEach((solid, solidIndex) => {
        const visit = (value: unknown, path: string) => {
          if (typeof value === 'number' && !Number.isFinite(value)) fail(`${label} solid ${solidIndex} has nonfinite ${path}`)
          else if (Array.isArray(value)) value.forEach((v, i) => visit(v, `${path}[${i}]`))
          else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value as Record<string, unknown>)) visit(v, path ? `${path}.${k}` : k)
        }
        visit(solid, '')
        if ('w' in solid && solid.w <= 0 || 'd' in solid && solid.d <= 0 || 'h' in solid && solid.h <= 0) fail(`${label} solid ${solidIndex} has nonpositive dimensions`)
      })
    }
  }
  for (const activity of ['home', 'work', 'gym'] as const) {
    const destination = interiorDestination(interior, activity, 0)
    if (![destination.x, destination.y, destination.z, destination.floor].every(Number.isFinite)) {
      fail(`${activity} destination is nonfinite`)
      continue
    }
    const floor = interior.floors.find(f => f.index === destination.floor)
    const room = floor?.rooms.find(r => r.name === destination.room)
    if (!floor || !room) {
      fail(`${activity} destination does not identify a real room and floor`)
      continue
    }
    const dx = destination.x - room.center[0], dz = destination.z - room.center[1]
    const c = Math.cos(interior.rot), s = Math.sin(interior.rot)
    const u = dx * c + dz * s, v = -dx * s + dz * c
    if (Math.abs(u) > room.w / 2 || Math.abs(v) > room.d / 2) fail(`${activity} destination lies outside ${room.name}`)
    if (Math.abs(destination.y - floor.y) > 1) fail(`${activity} destination has an invalid height`)
  }
  return errors
}
