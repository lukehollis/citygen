import type { GeneratedCity } from './generate'
import type { V2 } from './geo'
import { evolveDomesticRoom, evolveLotShopRoom, evolveSiteRoom, isChristianBasilica, ROOM_PURPOSE_DEFAULTS, type RoomEvolutionPhase } from './interiorEvolution'
import { paletteFor } from './palette'
import { makeRng, type Rng } from './rng'
import { seedOf } from './society'
import { MASONRY, PAVING, shade, SURF, type Solid, type Surface } from './solids'
import type { Life } from './time'
import type { Culture } from './types'

export type { RoomEvolutionPhase } from './interiorEvolution'

export type InteriorActivity =
  | 'home' | 'work' | 'gym' | 'market' | 'leisure'
  | 'worship' | 'civic' | 'school' | 'meal' | 'patrol' | 'freight'

export interface InteriorDestination {
  buildingKey?: string
  lot?: number
  siteId?: string
  floor: number
  roomId?: string
  room: string
  roomShown: string
  roomKind?: string
  purpose?: string
  x: number
  y: number
  z: number
}
export interface InteriorRoom {
  id: string
  name: string
  nameShown: string
  kind: string
  purpose: string
  purposeHistory: RoomEvolutionPhase[]
  center: V2
  w: number
  d: number
  solids: Solid[]
}
export interface InteriorFloor { index: number; y: number; rooms: InteriorRoom[] }
export interface RomanInterior {
  key: string
  title?: string
  buildingKind?: string
  year?: number
  lot?: number
  siteId?: string
  center: V2
  w: number
  d: number
  rot: number
  floors: InteriorFloor[]
}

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
  fullonica: { floor: '#bd806b', wall: '#d2b18e' }, coriaria: { floor: '#9c7860', wall: '#bfa184' },
  tinctoria: { floor: '#a66b6e', wall: '#cfa999' }, vestiaria: { floor: '#cbb89c', wall: '#dfd0b8' },
  faber: { floor: '#756b60', wall: '#986148' }, aeraria: { floor: '#847463', wall: '#a87d5c' },
  aurifex: { floor: '#d6c49e', wall: '#e2d0ae' }, plumbaria: { floor: '#7e7d78', wall: '#a49b8d' },
  marmoraria: { floor: '#cfc5b4', wall: '#dcd2c0' }, pictoria: { floor: '#c9b89c', wall: '#d6a98d' },
  figulus: { floor: '#aa765a', wall: '#c99771' }, vitraria: { floor: '#8f725c', wall: '#b88f6e' },
  medica: { floor: '#c5b08a', wall: '#d9c6a3' }, coronaria: { floor: '#b9b489', wall: '#d6cfa8' },
  librarius: { floor: '#c7aa7e', wall: '#dbc49e' }, scriba: { floor: '#cbb997', wall: '#ded0b4' },
  argentarius: { floor: '#d4c5ab', wall: '#d7b896' }, market: { floor: '#b3946d', wall: '#d2b48e' },
  horreum: { floor: '#9f8c73', wall: '#b99f80' }, salinae: { floor: '#b8b09f', wall: '#cfc6b3' },
  carpentaria: { floor: '#967c5f', wall: '#b89b79' }, navalia_shop: { floor: '#8b7a68', wall: '#ab947c' },
  taberna: { floor: '#b99a73', wall: '#d7bd98' }, schola: { floor: '#d2c1a4', wall: '#dbc4a3' },
  atrium: { floor: '#dfd4bf', wall: '#d7b59a' }, tablinum: { floor: '#d8c6a7', wall: '#d7b18f' },
  triclinium: { floor: '#cbb694', wall: '#bd826e' }, fauces: { floor: '#a89780', wall: '#c5a47e' },
  peristyle: { floor: '#7e8952', wall: '#d2b18e' }, palaestra: { floor: '#c5ae7e', wall: '#d0b28d' },
  apodyterium: { floor: '#d7c5a8', wall: '#d8bd9c' }, tepidarium: { floor: '#c99e83', wall: '#b76d5b' },
  caldarium: { floor: '#d0ac8b', wall: '#c79572' }, frigidarium: { floor: '#bdcbc0', wall: '#b7c5b3' },
  praefurnium: { floor: '#796556', wall: '#8e5d49' }, stairs: { floor: '#b4a58e', wall: '#c8b18e' },
  oratorium: { floor: '#d9cbb4', wall: '#e2d3bd' },
  pronaos: { floor: '#e5dac7', wall: '#e6dccb' }, cella_templi: { floor: '#dfd2bc', wall: '#cca889' },
  thesaurus: { floor: '#cbc0ad', wall: '#bfa991' }, porticus: { floor: '#dad0be', wall: '#dccbb0' },
  vestibulum: { floor: '#d8ccb7', wall: '#d9c4a6' }, navis: { floor: '#e0d6c4', wall: '#dfd0b8' },
  tribunal: { floor: '#e5dccb', wall: '#c98f76' }, tabularium: { floor: '#cfbfa6', wall: '#d7c2a3' },
  area_fori: { floor: '#dfd6c5', wall: '#d8cbb7' }, rostra: { floor: '#e4dac8', wall: '#d2b698' },
  tholus: { floor: '#d7cebe', wall: '#d4be9f' }, mensa_ponderaria: { floor: '#d2c5ae', wall: '#d5bea0' },
  horreum_vault: { floor: '#9c8c79', wall: '#a86e54' }, cortile: { floor: '#b7a68d', wall: '#c29c7c' },
  custodia: { floor: '#a8967f', wall: '#b89476' }, crepido: { floor: '#c7baa5', wall: '#b79c7d' },
  statio: { floor: '#cab99f', wall: '#cfa987' }, navalia: { floor: '#968776', wall: '#9f7256' },
  principia: { floor: '#d2c6b2', wall: '#c48a72' }, contubernium: { floor: '#a99984', wall: '#ba9a7a' },
  armamentarium: { floor: '#8d8276', wall: '#9f775d' }, valetudinarium: { floor: '#d4cab7', wall: '#dfd1ba' },
  aula_regia: { floor: '#e7dfd0', wall: '#cfa28b' }, cavea: { floor: '#d2c7b4', wall: '#cdbda6' },
  arena_orchestra: { floor: '#cfb88c', wall: '#c4a987' }, scaena_carceres: { floor: '#d7c8b0', wall: '#c88c72' },
  ambulacrum: { floor: '#beb19d', wall: '#c9b498' }, spoliarium: { floor: '#8b7d70', wall: '#9a7158' },
  narthex: { floor: '#d9cfbe', wall: '#d8c5ab' }, presbyterium: { floor: '#e5dccb', wall: '#d8b48c' },
  baptisterium: { floor: '#c5d3ca', wall: '#c4cfbe' }, diaconicon: { floor: '#cbbca5', wall: '#d3be9f' },
  aula_lectoria: { floor: '#dfd3be', wall: '#d6bfa1' }, armaria: { floor: '#cbb89b', wall: '#cca886' },
  scriptorium: { floor: '#d4c3a7', wall: '#dac4a3' }, exedra: { floor: '#ddd0ba', wall: '#cfad8c' },
  columbarium: { floor: '#cfc3b0', wall: '#c59d82' }, castellum_aquae: { floor: '#b7c7c5', wall: '#b79f89' },
  hut_hearth: { floor: '#8e7758', wall: '#b5946d' }, hut_storage: { floor: '#856e51', wall: '#ac8b64' },
}

type DoorSide = 'front' | 'back' | 'left' | 'right'
type RoomSpec = {
  id?: string
  name: string
  nameShown: string
  kind: string
  purpose?: string
  purposeHistory?: RoomEvolutionPhase[]
  u: number
  v: number
  w: number
  d: number
  door?: DoorSide
  open?: DoorSide[]
  doorWidth?: number
}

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
    if (!this.emit || w <= 0 || d <= 0 || h <= 0 || ![w, d, h, bevel].every(Number.isFinite)) return
    const [x, z] = this.at(u, v)
    this.out.push({ t: 'bevel', x, y, z, w, d, h, rot: this.rot + turn, bevel, c: color, surf, life: this.life, g: this.ground, detail })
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
  constructor(
    readonly b: SolidBrush,
    readonly spec: RoomSpec,
    readonly y: number,
    readonly floorHeight: number,
    readonly year = 100,
    readonly culture: Culture = 'roman',
  ) {}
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

function addRoom(b: SolidBrush, spec: RoomSpec, floorY: number, floorIndex = 0): InteriorRoom {
  const start = b.out.length
  const finish = ROOM_FINISH[spec.kind] ?? { floor: '#c8b28e', wall: C.plaster }
  const floorSurface = spec.kind === 'palaestra' || spec.kind === 'peristyle' || spec.kind === 'arena_orchestra' ? EARTH
    : ['apodyterium', 'tepidarium', 'caldarium', 'frigidarium', 'atrium', 'tablinum', 'triclinium', 'cubiculum', 'argentarius',
      'cella_templi', 'pronaos', 'navis', 'tribunal', 'aula_regia', 'presbyterium', 'baptisterium', 'aula_lectoria', 'tholus'].includes(spec.kind) ? MOSAIC
      : ['faber', 'praefurnium', 'horreum_vault', 'crepido', 'cortile', 'spoliarium', 'navalia'].includes(spec.kind) ? COBBLE : BRICK_FLOOR
  b.softBox(spec.u, spec.v, floorY, spec.w, spec.d, 0.12, finish.floor, floorSurface, 0, 0.025, false)
  const purpose = spec.purpose ?? ROOM_PURPOSE_DEFAULTS[spec.kind] ?? 'Roman building interior chamber'
  const purposeHistory = spec.purposeHistory?.length
    ? spec.purposeHistory
    : [{ from: Math.round(b.life.from), to: Math.round(Math.min(2050, b.life.to)), kind: spec.kind, name: spec.name, nameShown: spec.nameShown, purpose }]
  return {
    id: spec.id ?? `f${floorIndex}:${spec.name}`,
    name: spec.name,
    nameShown: spec.nameShown,
    kind: spec.kind,
    purpose,
    purposeHistory,
    center: b.at(spec.u, spec.v),
    w: spec.w,
    d: spec.d,
    solids: b.out.slice(start),
  }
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

function clampRoom(v: number, halfSpan: number, halfObj: number, pad = 0.14): number {
  const lim = Math.max(0, halfSpan - pad - halfObj)
  return Math.max(-lim, Math.min(lim, v))
}

function table(r: RoomBrush, u: number, v: number, w = 1.25, d = 0.72, h = 0.72, baseY = 0) {
  r.softBox(u, v, baseY + h, w, d, 0.09, C.wood, WOOD, 0, 0.065)
  for (const su of [-1, 1]) for (const sv of [-1, 1]) r.softBox(u + su * (w / 2 - 0.09), v + sv * (d / 2 - 0.09), baseY, 0.1, 0.1, h, C.darkWood, WOOD, 0, 0.022)
}

function bench(r: RoomBrush, u: number, v: number, w = 1.5, turn = 0) {
  r.softBox(u, v, 0.4, w, 0.38, 0.1, C.wood, WOOD, turn, 0.07)
  for (const s of [-1, 1]) {
    const du = Math.cos(turn) * s * (w / 2 - 0.16), dv = Math.sin(turn) * s * (w / 2 - 0.16)
    r.softBox(u + du, v + dv, 0, 0.16, 0.3, 0.4, C.stone, STONE, turn, 0.035)
  }
}

function bed(r: RoomBrush, u: number, v: number, wealthy: boolean, turn = 0, blanket = wealthy ? C.linen : C.wool) {
  const rot90 = Math.abs(Math.sin(turn)) > 0.5
  const availL = (rot90 ? r.spec.w : r.spec.d) - 0.32
  const availW = (rot90 ? r.spec.d : r.spec.w) - 0.32
  const L = Math.max(0.92, Math.min(2.0, availL))
  const BW = Math.max(0.58, Math.min(1.02, availW))
  const sL = L / 2.0
  const sW = BW / 1.02
  const extU = (rot90 ? L / 2 : BW / 2) + 0.02
  const extV = (rot90 ? BW / 2 : L / 2) + 0.02
  const cu = clampRoom(u, r.spec.w / 2, extU, 0.14)
  const cv = clampRoom(v, r.spec.d / 2, extV, 0.14)
  const st = Math.sin(turn), ct = Math.cos(turn)
  for (const end of [-1, 1]) r.softBox(cu - st * end * 0.72 * sL, cv + ct * end * 0.72 * sL, 0, 0.9 * sW, 0.18 * sL, 0.27, C.darkWood, WOOD, turn, 0.035)
  r.softBox(cu, cv, 0.24, BW, L, 0.22, C.wood, WOOD, turn, Math.min(0.075, BW * 0.08))
  r.softBox(cu, cv, 0.46, 0.94 * sW, 1.9 * sL, 0.16, wealthy ? C.linen : '#b9a581', CLOTH, turn, Math.min(0.09, BW * 0.09))
  r.softBox(cu + st * 0.69 * sL, cv - ct * 0.69 * sL, 0.62, 0.72 * sW, 0.42 * sL, 0.12, C.linen, CLOTH, turn, 0.08)
  drapedTextile(r, cu - st * 0.27 * sL, cv + ct * 0.27 * sL, 0.625, 0.96 * sW, 0.82 * sL, blanket, turn, wealthy ? 0.34 : 0.24)
  r.softBox(cu + st * 0.94 * sL, cv - ct * 0.94 * sL, 0.38, Math.min(BW + 0.02, 1.04 * sW), 0.09, 0.55, C.darkWood, WOOD, turn, 0.035)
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

function furnishHutHearth(r: RoomBrush, rng: Rng) {
  const s = Math.max(0.65, Math.min(1, Math.min(r.spec.w, r.spec.d) / 4.2))
  // Latian Iron Age circular fieldstone hearth ring + charcoal embers + tripod cauldron
  r.ring(0, -r.spec.d * 0.06, 0, 0.56 * s, 0.14 * s, 0.18 * s, C.stone, RUSTIC)
  r.cyl(0, -r.spec.d * 0.06, 0.02, 0.4 * s, 0.07, C.coal, 0.36 * s, 9)
  r.cyl(0, -r.spec.d * 0.06, 0.09, 0.26 * s, 0.05, C.ember, 0.18 * s, 8)
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.3
    r.cyl(Math.cos(a) * 0.36 * s, -r.spec.d * 0.06 + Math.sin(a) * 0.36 * s, 0, 0.035 * s, 0.92 * s, C.darkWood, 0.025 * s, 6, WOOD)
  }
  r.cyl(0, -r.spec.d * 0.06, 0.24 * s, 0.19 * s, 0.26 * s, '#4c3e35', 0.15 * s, 9)
  // Woven reed sleeping mats along one side, rough hewn log bench on the other
  const matW = Math.min(0.82, r.spec.w * 0.26), matD = Math.min(1.55, r.spec.d * 0.48)
  r.softBox(-r.spec.w * 0.31, r.spec.d * 0.08, 0.01, matW, matD, 0.06, C.straw, CLOTH, 0, 0.025)
  r.softBox(-r.spec.w * 0.31, r.spec.d * 0.08 + matD * 0.26, 0.07, matW * 0.85, matD * 0.42, 0.05, C.wool, CLOTH, 0, 0.025)
  r.softBox(r.spec.w * 0.3, r.spec.d * 0.12, 0, 0.34, Math.min(1.25, r.spec.d * 0.38), 0.36, C.darkWood, WOOD, 0, 0.04)
  // Hand-built dark impasto cooking vessels & bundled firewood
  for (let i = 0; i < 2; i++) {
    r.cyl(r.spec.w * (0.26 + i * 0.1), -r.spec.d * 0.3, 0, (0.14 - i * 0.02) * s, (0.28 - i * 0.04) * s, i === 0 ? '#5c4a3e' : '#6c5646', (0.11 - i * 0.01) * s, 8)
  }
  if (rng.chance(0.85)) fuelStack(r, -r.spec.w * 0.28, -r.spec.d * 0.32)
}

function furnishHutStorage(r: RoomBrush, rng: Rng) {
  const s = Math.max(0.65, Math.min(1, Math.min(r.spec.w, r.spec.d) / 3.8))
  // Squat impasto grain dolia instead of Greco-Roman wine amphorae
  for (let i = 0; i < 2; i++) {
    const u = -r.spec.w * 0.3 + i * Math.min(0.68 * s, r.spec.w * 0.24)
    r.cyl(u, -r.spec.d * 0.14, 0, 0.22 * s, 0.48 * s, i === 0 ? '#654f3f' : '#735a47', 0.16 * s, 9)
    r.dome(u, -r.spec.d * 0.14, 0.46 * s, 0.16 * s, 0.08 * s, C.saffron)
  }
  // Vertical warp-weighted wooden loom against the back wall
  const lu = r.spec.w * 0.24, lv = -r.spec.d * 0.22, lw = Math.min(1.15 * s, r.spec.w * 0.34)
  for (const side of [-1, 1]) r.box(lu + side * (lw / 2), lv, 0, 0.07, 0.07, 1.48 * s, C.darkWood, WOOD)
  r.box(lu, lv, 1.42 * s, lw + 0.1, 0.08, 0.07, C.wood, WOOD)
  r.box(lu, lv, 0.54 * s, lw * 0.84, 0.03, 0.86 * s, C.wool, CLOTH)
  for (let i = 0; i < 3; i++) r.cyl(lu + (i - 1) * lw * 0.26, lv, 0.28 * s, 0.045, 0.12, C.clay, 0.035, 6)
  // Woven willow grain & wool baskets
  basket(r, -r.spec.w * 0.04, r.spec.d * 0.18, rng.pick([C.saffron, C.wool, C.straw]), 0.82 * s)
  if (rng.chance(0.75)) basket(r, r.spec.w * 0.32, r.spec.d * 0.18, C.wool, 0.72 * s)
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
  const isMed = r.culture === 'medieval' || r.year >= 600
  if (isMed) {
    // Medieval Roman Forno: brick wood-fired bread oven, oak firewood stack, timber dough trough (madia), bread counter
    const ou = r.spec.w * 0.24, ov = -r.spec.d * 0.25
    r.softBox(ou, ov, 0, 1.85 * s, 1.6 * s, 0.76 * s, C.brick, BRICK, 0, 0.05)
    r.dome(ou, ov, 0.76 * s, 0.8 * s, 0.74 * s, C.darkBrick, BRICK)
    r.box(ou, ov + 0.76 * s, 0.28 * s, 0.64 * s, 0.12 * s, 0.48 * s, C.coal)
    r.box(ou, ov + 0.82 * s, 0.31 * s, 0.42 * s, 0.06 * s, 0.14 * s, C.ember)
    r.cyl(ou, ov, 1.44 * s, 0.18 * s, 0.62 * s, C.darkBrick, 0.15 * s, 8, BRICK)
    // Timber dough-kneading trough (madia)
    const mu = -r.spec.w * 0.24, mv = -r.spec.d * 0.14, mw = Math.min(1.55 * s, r.spec.w * 0.38)
    r.softBox(mu, mv, 0.42 * s, mw, 0.68 * s, 0.44 * s, C.wood, WOOD, 0, 0.04)
    for (const su of [-1, 1]) for (const sv of [-1, 1]) r.box(mu + su * (mw / 2 - 0.08), mv + sv * 0.26 * s, 0, 0.09, 0.09, 0.44 * s, C.darkWood, WOOD)
    r.softBox(mu, mv, 0.84 * s, mw * 0.84, 0.52 * s, 0.06 * s, C.flour, PLAIN, 0, 0.02)
    fuelStack(r, -r.spec.w * 0.3, -r.spec.d * 0.34)
    const tx = -r.spec.w * 0.12, tv = r.spec.d * 0.28, tw = Math.min(1.55, r.spec.w * 0.38), th = 0.72 * s
    table(r, tx, tv, tw, 0.65 * s, th)
    const step = Math.min(0.32 * s, tw * 0.26)
    for (let i = 0; i < 3; i++) {
      r.dome(tx + (i - 1) * step, tv, th + 0.09, 0.13 * s, 0.09 * s, C.bread)
      r.box(tx + (i - 1) * step, tv, th + 0.17, 0.16 * s, 0.018 * s, 0.012 * s, C.flour, PLAIN, 0.18)
    }
    for (let i = 0; i < 2; i++) r.cyl(r.spec.w * (0.26 + i * 0.1), r.spec.d * 0.26, 0, 0.2 * s, 0.52 * s, C.linen, 0.14 * s, 8)
    if (rng.chance(0.7)) r.box(ou - 0.96 * s, ov + 0.25 * s, 0, 0.07 * s, 0.09 * s, 1.55 * s, C.wood, WOOD)
    return
  }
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
  const tx = -r.spec.w * 0.18, tv = r.spec.d * 0.36, tw = Math.min(1.5, r.spec.w * 0.35), th = 0.72 * s
  table(r, tx, tv, tw, 0.65 * s, th)
  const step = Math.min(0.3 * s, tw * 0.26)
  for (let i = 0; i < 3; i++) {
    r.dome(tx + (i - 1) * step, tv, th + 0.09, 0.12 * s, 0.08 * s, C.bread)
    r.box(tx + (i - 1) * step, tv, th + 0.16, 0.16 * s, 0.018 * s, 0.012 * s, C.flour, PLAIN, 0.18)
  }
  amphora(r, r.spec.w * 0.37, r.spec.d * 0.29, 0.72 * s)
  if (rng.chance(0.65)) r.cyl(-r.spec.w * 0.39, -r.spec.d * 0.32, 0, 0.2 * s, 0.48 * s, C.linen, 0.15 * s, 8)
}

function furnishTavern(r: RoomBrush, rng: Rng) {
  const s = Math.max(0.62, Math.min(1, Math.min(r.spec.w, r.spec.d) / 6))
  const isMed = r.culture === 'medieval' || r.year >= 600
  if (isMed) {
    // Medieval Roman Osteria: heavy oak trestle tables, timber wine-cask stillage, earthenware boccali, stone hearth
    const tu = -r.spec.w * 0.12, tv = r.spec.d * 0.16, tw = Math.min(1.85 * s, r.spec.w * 0.46)
    table(r, tu, tv, tw, 0.76 * s, 0.74 * s)
    const topY = 0.74 * s + 0.09
    const step = Math.min(0.42 * s, tw * 0.26)
    for (let i = 0; i < 3; i++) r.cyl(tu + (i - 1) * step, tv, topY, 0.065 * s, 0.15 * s, i === 1 ? C.clayLight : C.clay, 0.045 * s, 8)
    bench(r, tu, tv + 0.56 * s, Math.min(1.65 * s, tw * 0.92))
    bench(r, tu, tv - 0.56 * s, Math.min(1.65 * s, tw * 0.92))
    // Oak wine barrels on timber stillage along back-left wall
    const bu = -r.spec.w * 0.24, bv = -r.spec.d * 0.31, bw = Math.min(1.65 * s, r.spec.w * 0.4)
    r.box(bu, bv, 0, bw, 0.52 * s, 0.22 * s, C.darkWood, WOOD)
    for (let i = 0; i < 2; i++) {
      const cu = bu + (i - 0.5) * Math.min(0.68 * s, bw * 0.46)
      r.cyl(cu, bv, 0.22 * s, 0.26 * s, 0.76 * s, C.wood, 0.25 * s, 10, WOOD)
      r.ring(cu, bv, 0.42 * s, 0.275 * s, 0.025 * s, 0.05 * s, C.iron)
      r.ring(cu, bv, 0.76 * s, 0.27 * s, 0.025 * s, 0.05 * s, C.iron)
    }
    hearth(r, r.spec.w * 0.28, -r.spec.d * 0.28, 0.74 * s)
    if (rng.chance(0.75)) lamp(r, r.spec.w * 0.32, r.spec.d * 0.12)
    return
  }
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
    r.cyl(u + (i - 1) * Math.min(0.48 * s, cw * 0.24), v - 0.18 * s, 0.98 * s, 0.065 * s, 0.12 * s, C.clay, 0.08 * s, 8)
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
  for (const side of [-1, 1]) r.box(bu + side * 0.24 * s, bv, 0, 0.1 * s, 0.44 * s, 0.18 * s, C.darkWood, WOOD)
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
  const su = -r.spec.w * 0.23, sv = -r.spec.d * 0.35, sw = Math.min(1.8 * s, r.spec.w * 0.45), sh = 1.55 * s
  shelves(r, su, sv, sw, sh)
  const shelfY0 = 0.35 + 0.08, shelfY1 = 0.35 + (sh - 0.4) / 2 + 0.08
  const shelfStep = Math.min(0.35 * s, sw * 0.2)
  for (let i = 0; i < 4; i++) amphora(r, su + (i - 1.5) * shelfStep, sv, 0.38 * s, i % 2 ? C.clay : C.clayLight, i < 2 ? shelfY0 : shelfY1)
  const tu = r.spec.w * 0.19, tv = r.spec.d * 0.29, tw = Math.min(1.35 * s, r.spec.w * 0.34), th = 0.72 * s
  table(r, tu, tv, tw, 0.65 * s, th)
  const potStep = Math.min(0.3 * s, tw * 0.28)
  for (let i = 0; i < 3; i++) r.cyl(tu + (i - 1) * potStep, tv, th + 0.09, 0.11 * s, 0.16 * s, C.clayLight, 0.07 * s, 8)
  if (rng.chance(0.6)) r.box(-r.spec.w * 0.4, r.spec.d * 0.32, 0, 0.48 * s, 0.55 * s, 0.38 * s, C.clay)
}

function furnishBooks(r: RoomBrush) {
  const su = -r.spec.w * 0.25, sv = -r.spec.d * 0.32, sw = Math.min(2.0, r.spec.w * 0.5)
  shelves(r, su, sv, sw, 1.75)
  const scrollStep = Math.min(0.31, sw * 0.2)
  for (let i = 0; i < 8; i++) {
    const row = Math.floor(i / 4), col = i % 4
    r.cyl(su + (col - 1.5) * scrollStep, sv, 0.43 + row * 0.675, 0.055, 0.42, i % 3 ? C.papyrus : C.linen, 0.05, 7)
  }
  const tu = r.spec.w * 0.15, tv = r.spec.d * 0.13, tw = Math.min(1.45, r.spec.w * 0.38), td = Math.min(0.78, r.spec.d * 0.3)
  table(r, tu, tv, tw, td, 0.72)
  const topY = 0.81
  r.box(tu - tw * 0.16, tv, topY, Math.min(0.42, tw * 0.32), Math.min(0.31, td * 0.44), 0.035, C.wax)
  r.box(tu + tw * 0.22, tv - td * 0.06, topY, Math.min(0.38, tw * 0.28), Math.min(0.29, td * 0.42), 0.035, C.wax)
  r.box(tu - tw * 0.12, tv, topY + 0.035, 0.025, Math.min(0.32, td * 0.42), 0.025, C.bronze, PLAIN, 0.25)
  r.cyl(tu + tw * 0.32, tv + td * 0.24, topY, 0.055, 0.09, C.iron, 0.045, 7)
  r.box(tu - tw * 0.3, tv + td * 0.06, topY, Math.min(0.3, tw * 0.24), Math.min(0.42, td * 0.56), 0.025, C.papyrus, PLAIN, -0.12)
  bench(r, tu, tv + td * 0.5 + 0.32, Math.min(1.05, tw * 0.85))
  chest(r, -r.spec.w * 0.3, r.spec.d * 0.26, 0.82)
  pottedHerb(r, r.spec.w * 0.37, -r.spec.d * 0.3, 0.58, false)
}

function furnishBank(r: RoomBrush) {
  const tu = 0, tv = r.spec.d * 0.08, tw = Math.min(1.8, r.spec.w * 0.5), td = Math.min(0.84, r.spec.d * 0.32)
  table(r, tu, tv, tw, td, 0.78)
  const topY = 0.87
  scales(r, tu - tw * 0.22, tv, topY)
  for (let i = 0; i < 4; i++) {
    const cu = tu + tw * 0.08 + (i % 2) * Math.min(0.22, tw * 0.14)
    const cv = tv - td * 0.18 + Math.floor(i / 2) * Math.min(0.19, td * 0.26)
    r.cyl(cu, cv, topY, 0.085, 0.025 + i * 0.012, C.bronze, 0.085, 9)
  }
  r.box(tu + tw * 0.26, tv + td * 0.16, topY, Math.min(0.42, tw * 0.26), Math.min(0.3, td * 0.38), 0.035, C.wax)
  chest(r, -r.spec.w * 0.28, -r.spec.d * 0.29, 1.15)
  r.box(r.spec.w * 0.29, -r.spec.d * 0.29, 0, 0.9, 0.62, 0.65, C.darkWood, WOOD)
  r.box(r.spec.w * 0.29, -r.spec.d * 0.29, 0.65, 0.94, 0.66, 0.1, C.iron)
  bench(r, -r.spec.w * 0.22, r.spec.d * 0.34, Math.min(1.1, r.spec.w * 0.35))
}

function furnishMarket(r: RoomBrush, rng: Rng) {
  const w = Math.min(1.65, r.spec.w * 0.4)
  table(r, -r.spec.w * 0.22, r.spec.d * 0.12, w, 0.78, 0.8)
  table(r, r.spec.w * 0.23, -r.spec.d * 0.12, w, 0.78, 0.8)
  const step = Math.min(0.38, w * 0.28)
  for (let i = 0; i < 6; i++) {
    const left = i < 3
    const u = (left ? -r.spec.w * 0.22 : r.spec.w * 0.23) + (i % 3 - 1) * step
    const v = left ? r.spec.d * 0.12 : -r.spec.d * 0.12
    r.dome(u, v, 0.89, 0.13, 0.1, [C.produce, C.meat, C.fish][i % 3])
  }
  for (let i = 0; i < 3; i++) r.cyl(-r.spec.w * 0.3 + i * Math.min(0.48, r.spec.w * 0.2), -r.spec.d * 0.34, 0, 0.24, 0.28, '#a88b58', 0.28, 9, WOOD)
  amphora(r, r.spec.w * 0.35, r.spec.d * 0.3, 0.85)
  amphora(r, r.spec.w * 0.23, r.spec.d * 0.34, 0.7, C.clayLight)
  scales(r, r.spec.w * 0.23, -r.spec.d * 0.12, 0.89)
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
  let turn = variant === 1 || variant === 3 ? Math.PI / 2 : 0
  if (r.spec.w < 2.25 && r.spec.d >= r.spec.w) turn = 0
  else if (r.spec.d < 2.25 && r.spec.w > r.spec.d) turn = Math.PI / 2
  const clearance = turn ? 1.05 : 0.58
  const bedU = outer * Math.max(0.1, Math.min(r.spec.w * 0.25, Math.max(0, r.spec.w / 2 - clearance)))
  const bedV = -r.spec.d * (variant === 2 ? 0.16 : 0.11)
  const blanket = rng.pick(wealthy ? [C.linen, C.madder, C.frescoGreen] : [C.wool, '#a99170', '#a47d62'])
  bed(r, bedU, bedV, wealthy, turn, blanket)
  lamp(r, clampRoom(outer * r.spec.w * 0.34, r.spec.w / 2, 0.18), clampRoom(r.spec.d * 0.07, r.spec.d / 2, 0.18))
  const chestScale = wealthy ? 0.9 : Math.min(0.72, Math.min(r.spec.w, r.spec.d) * 0.26)
  if ((variant !== 1 || wealthy) && r.spec.w >= 2.0 && r.spec.d >= 2.0) {
    chest(r, clampRoom(outer * r.spec.w * 0.28, r.spec.w / 2, 0.45 * chestScale), clampRoom(-r.spec.d * 0.32, r.spec.d / 2, 0.3 * chestScale), chestScale)
  }
  const tight = r.spec.w < 2.2 || r.spec.d < 2.2
  if (variant === 0 && !tight) {
    const cu = clampRoom(outer * r.spec.w * 0.04, r.spec.w / 2, 0.35), cv = clampRoom(-r.spec.d * 0.32, r.spec.d / 2, 0.48)
    for (const end of [-1, 1]) r.softBox(cu, cv + end * 0.32, 0, 0.66, 0.12, 0.18, C.darkWood, WOOD, 0, 0.03)
    r.box(cu, cv, 0.18, 0.62, 0.9, 0.28, C.wood, WOOD)
    r.box(cu, cv, 0.46, 0.52, 0.77, 0.09, C.linen)
    basket(r, clampRoom(outer * r.spec.w * 0.3, r.spec.w / 2, 0.28), clampRoom(r.spec.d * 0.3, r.spec.d / 2, 0.28), C.produce, 0.82)
  } else if (variant === 1 && !tight) {
    distaff(r, clampRoom(outer * r.spec.w * 0.25, r.spec.w / 2, 0.25), clampRoom(r.spec.d * 0.24, r.spec.d / 2, 0.25))
    basket(r, clampRoom(outer * r.spec.w * 0.34, r.spec.w / 2, 0.28), clampRoom(r.spec.d * 0.32, r.spec.d / 2, 0.28), C.wool, 0.9)
    stool(r, clampRoom(outer * r.spec.w * 0.08, r.spec.w / 2, 0.28), clampRoom(r.spec.d * 0.28, r.spec.d / 2, 0.28))
    for (let i = 0; i < 3; i++) wallFace(r, 'back', clampRoom(outer * r.spec.w * 0.22 + i * 0.16, r.spec.w / 2, 0.1), 0.46, 0.06, 0.16, C.wood)
  } else if (variant === 2 && !tight) {
    const tw = Math.min(1.05, r.spec.w * 0.28), td = Math.min(0.58, r.spec.d * 0.24)
    const tu = clampRoom(outer * r.spec.w * 0.23, r.spec.w / 2, tw / 2), tv = clampRoom(r.spec.d * 0.27, r.spec.d / 2, td / 2)
    table(r, tu, tv, tw, td, 0.64)
    r.box(tu, tv, 0.73, Math.min(0.36, tw * 0.38), Math.min(0.28, td * 0.5), 0.035, C.wax)
    r.box(tu + tw * 0.15, tv, 0.765, 0.025, Math.min(0.26, td * 0.46), 0.025, C.bronze, PLAIN, 0.2)
    r.cyl(tu - tw * 0.24, tv, 0.73, 0.05, 0.34, C.papyrus, 0.045, 7)
    stool(r, clampRoom(outer * r.spec.w * 0.06, r.spec.w / 2, 0.28), clampRoom(r.spec.d * 0.3, r.spec.d / 2, 0.28))
  } else if (!tight) {
    const tw = Math.min(1.0, r.spec.w * 0.26), td = Math.min(0.58, r.spec.d * 0.24)
    const tu = clampRoom(outer * r.spec.w * 0.25, r.spec.w / 2, tw / 2), tv = clampRoom(r.spec.d * 0.28, r.spec.d / 2, td / 2)
    table(r, tu, tv, tw, td, 0.62)
    r.cyl(tu - tw * 0.2, tv, 0.71, 0.11, 0.15, C.clay, 0.085, 8)
    r.cyl(tu + tw * 0.2, tv, 0.71, 0.085, 0.1, C.clayLight, 0.065, 8)
    basket(r, clampRoom(outer * r.spec.w * 0.32, r.spec.w / 2, 0.26), clampRoom(-r.spec.d * 0.02, r.spec.d / 2, 0.26), C.straw, 0.8)
    linenStack(r, clampRoom(outer * r.spec.w * 0.25, r.spec.w / 2, 0.28), clampRoom(-r.spec.d * 0.32, r.spec.d / 2, 0.24), 0.52 * chestScale)
  }
  if (wealthy) {
    if (variant !== 0) pottedHerb(r, -outer * r.spec.w * 0.25, -r.spec.d * 0.31, 0.68, variant % 2 === 0)
    wallFace(r, 'back', -outer * r.spec.w * 0.15, 0.37, 0.42, 0.28, variant % 2 ? C.frescoBlue : C.red)
  }
}

function furnishKitchen(r: RoomBrush, rng: Rng, wealthy: boolean) {
  hearth(r, -r.spec.w * 0.25, -r.spec.d * 0.28, wealthy ? 1 : 0.78)
  const tu = r.spec.w * 0.17, tv = r.spec.d * 0.15, tw = Math.min(1.4, r.spec.w * 0.38)
  table(r, tu, tv, tw, 0.68, 0.72)
  amphora(r, r.spec.w * 0.33, -r.spec.d * 0.27, 0.82)
  r.cyl(tu - tw * 0.24, tv, 0.81, 0.15, 0.2, C.clay, 0.12, 8)
  r.cyl(tu + tw * 0.24, tv, 0.81, 0.12, 0.12, C.clayLight, 0.09, 8)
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
  const th = 0.48 * s, topY = th + 0.09
  table(r, 0, 0.15 * s, 0.9 * s, 0.75 * s, th)
  r.cyl(0, 0.15 * s, topY, 0.12 * s, 0.19 * s, C.bronze, 0.08 * s, 8)
  for (const side of [-1, 1]) r.cyl(side * 0.27 * s, 0.18 * s, topY, 0.09 * s, 0.045, C.clayLight, 0.1 * s, 8)
  lamp(r, r.spec.w * 0.32, r.spec.d * 0.3)
}

function furnishAtrium(r: RoomBrush) {
  const w = Math.min(2.6, r.spec.w * 0.5), d = Math.min(2.1, r.spec.d * 0.45)
  pool(r, 0, 0, w, d)
  for (const su of [-1, 1]) for (const sv of [-1, 1]) r.column(su * (w / 2 + 0.22), sv * (d / 2 + 0.22), 0, 0.13, r.floorHeight * 0.74)
  chest(r, -r.spec.w * 0.33, -r.spec.d * 0.3, 0.85)
  // Grounded, flush back-wall household shrine (pagan Lararium before 392 CE, Christian Oratorium niche thereafter)
  const lu = r.spec.w * 0.32, lv = -r.spec.d / 2 + 0.24
  r.softBox(lu, lv, 0, 0.76, 0.38, 0.72, C.stone, STONE, 0, 0.04)
  r.box(lu, lv - 0.04, 0.72, 0.66, 0.18, 0.74, r.year >= 392 ? C.frescoBlue : C.red)
  r.box(lu, lv, 1.46, 0.8, 0.36, 0.1, C.stone, STONE)
  if (r.year < 392) {
    for (const side of [-1, 1]) {
      r.cyl(lu + side * 0.17, lv + 0.02, 0.74, 0.045, 0.18, C.bronze, 0.065, 7)
      r.dome(lu + side * 0.17, lv + 0.02, 0.91, 0.06, 0.07, C.bronze)
    }
  } else {
    // Post-Theodosian Christian household cross plaque inside the grounded niche
    r.box(lu, lv + 0.04, 0.82, 0.07, 0.05, 0.48, C.saffron)
    r.box(lu, lv + 0.04, 1.1, 0.3, 0.05, 0.07, C.saffron)
  }
  r.ring(-w / 2 - 0.38, 0, 0, 0.3, 0.09, 0.62, C.marble, STONE)
  lamp(r, lu, lv + 0.04, 1.56)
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
    for (let i = 0; i < 3; i++) r.box(-w * 0.3 + (i - 1) * 0.24, -d * 0.02, 0.75, 0.07, 0.52, 0.06, C.iron)
    if (rng.chance(0.5)) amphora(r, w * 0.3, d * 0.3, 0.8)
  }
}

function furnishMonumentRoom(r: RoomBrush, rng: Rng) {
  const w = r.spec.w, d = r.spec.d, kind = r.spec.kind
  const isMed = r.culture === 'medieval' || r.year >= 550
  const colH = Math.min(r.floorHeight * 0.72, 4.4)
  switch (kind) {
    case 'oratorium': {
      r.softBox(0, -d * 0.28, 0, Math.min(1.6, w * 0.42), 0.72, 0.88, C.marble, MARBLE, 0, 0.05)
      drapedTextile(r, 0, -d * 0.28, 0.89, Math.min(1.4, w * 0.36), 0.62, C.linen, 0, 0.3)
      r.box(0, -d * 0.28 - 0.14, 0.94, 0.07, 0.05, 0.52, C.saffron)
      r.box(0, -d * 0.28 - 0.14, 1.24, 0.32, 0.05, 0.07, C.saffron)
      lamp(r, -w * 0.28, -d * 0.28)
      lamp(r, w * 0.28, -d * 0.28)
      bench(r, 0, d * 0.22, Math.min(2.2, w * 0.56))
      break
    }
    case 'pronaos': case 'porticus': case 'vestibulum': case 'narthex': {
      const n = Math.max(2, Math.min(5, Math.floor(w / 3.4)))
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : -w * 0.38 + (i * w * 0.76) / (n - 1)
        r.column(u, d * 0.32, 0, Math.min(0.24, w * 0.03), colH)
      }
      if (kind === 'pronaos') {
        r.softBox(0, 0, 0, Math.min(1.5, w * 0.22), Math.min(1.1, d * 0.24), 0.92, C.marble, MARBLE, 0, 0.05)
        r.cyl(0, 0, 0.92, 0.24, 0.14, C.bronze, 0.2, 9)
        r.dome(0, 0, 1.04, 0.16, 0.12, C.ember)
      } else {
        bench(r, -w * 0.24, -d * 0.24, Math.min(2.2, w * 0.34))
        bench(r, w * 0.24, -d * 0.24, Math.min(2.2, w * 0.34))
      }
      break
    }
    case 'cella_templi': case 'presbyterium': {
      r.softBox(0, -d * 0.26, 0, Math.min(3.4, w * 0.44), Math.min(2.2, d * 0.3), 0.65, C.marble, MARBLE, 0, 0.06)
      if (kind === 'cella_templi') {
        r.softBox(0, -d * 0.26, 0.65, Math.min(1.4, w * 0.22), Math.min(1.2, d * 0.18), 0.95, C.stone, STONE, 0, 0.05)
        r.cyl(0, -d * 0.26, 1.6, 0.34, 1.35, C.ivory, 0.28, 10, MARBLE)
        r.dome(0, -d * 0.26, 2.95, 0.26, 0.32, C.bronze)
      } else {
        r.softBox(0, -d * 0.24, 0.65, Math.min(2.1, w * 0.3), 0.95, 0.85, C.marble, MARBLE, 0, 0.05)
        drapedTextile(r, 0, -d * 0.24, 1.5, Math.min(1.9, w * 0.26), 0.88, C.madder, 0, 0.35)
        r.box(0, -d * 0.24 - 0.16, 1.56, 0.09, 0.06, 0.68, C.saffron)
        r.box(0, -d * 0.24 - 0.16, 1.96, 0.42, 0.06, 0.09, C.saffron)
        for (const side of [-1, 1]) lamp(r, side * Math.min(1.4, w * 0.26), -d * 0.12)
      }
      for (const side of [-1, 1]) {
        r.column(side * w * 0.34, -d * 0.12, 0, 0.2, colH)
        r.column(side * w * 0.34, d * 0.22, 0, 0.2, colH)
      }
      break
    }
    case 'thesaurus': case 'tabularium': case 'armaria': case 'diaconicon': {
      shelves(r, -w * 0.26, -d * 0.32, Math.min(2.2, w * 0.42), 1.7)
      shelves(r, w * 0.26, -d * 0.32, Math.min(2.2, w * 0.42), 1.7)
      table(r, 0, d * 0.1, Math.min(2.0, w * 0.44), 0.85)
      chest(r, -w * 0.3, d * 0.26, 1.05)
      chest(r, w * 0.3, d * 0.26, 0.95)
      lamp(r, 0, d * 0.1, 0.81)
      break
    }
    case 'navis': case 'aula_regia': case 'aula_lectoria': {
      const rows = Math.max(2, Math.min(4, Math.floor(d / 3.8)))
      for (const side of [-1, 1]) for (let i = 0; i < rows; i++) {
        const v = -d * 0.34 + (i * d * 0.68) / Math.max(1, rows - 1)
        r.column(side * w * 0.34, v, 0, 0.2, colH)
      }
      for (const v of [-d * 0.16, d * 0.16]) {
        bench(r, -w * 0.14, v, Math.min(2.2, w * 0.22))
        bench(r, w * 0.14, v, Math.min(2.2, w * 0.22))
      }
      if (kind === 'aula_regia') {
        r.softBox(0, -d * 0.34, 0, Math.min(3.2, w * 0.34), 1.6, 0.45, C.marble, MARBLE, 0, 0.05)
        r.softBox(0, -d * 0.36, 0.45, 1.1, 0.9, 1.05, C.madder, CLOTH, 0, 0.06)
      }
      break
    }
    case 'tribunal': case 'rostra': case 'exedra': {
      r.softBox(0, -d * 0.22, 0, Math.min(4.6, w * 0.68), Math.min(2.4, d * 0.44), 0.72, C.marble, MARBLE, 0, 0.06)
      table(r, 0, -d * 0.22, Math.min(2.2, w * 0.38), 0.85, 0.72, 0.72)
      bench(r, -w * 0.24, d * 0.26, Math.min(2.0, w * 0.32))
      bench(r, w * 0.24, d * 0.26, Math.min(2.0, w * 0.32))
      break
    }
    case 'area_fori': case 'cortile': case 'crepido': {
      r.softBox(0, 0, 0.01, Math.min(4.2, w * 0.45), Math.min(3.2, d * 0.4), 0.08, C.marble, MARBLE, 0, 0.02)
      for (const side of [-1, 1]) {
        r.cyl(side * w * 0.32, -d * 0.24, 0, 0.22, 1.35, C.stone, 0.18, 8, STONE)
        amphora(r, side * w * 0.34, d * 0.22, 0.95)
      }
      if (kind === 'crepido') {
        for (let i = 0; i < 4; i++) r.cyl(-w * 0.36 + i * w * 0.24, d * 0.36, 0, 0.16, 0.72, C.darkWood, 0.14, 8, WOOD)
        r.softBox(-w * 0.2, 0, 0, 1.6, 1.2, 0.85, C.wood, WOOD, 0, 0.05)
      }
      break
    }
    case 'tholus': case 'baptisterium': case 'castellum_aquae': {
      const rx = Math.min(3.2, w * 0.32), rz = Math.min(2.8, d * 0.32)
      coldPlunge(r, 0, 0, rx * 2, rz * 2)
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6
        r.column(Math.cos(a) * Math.min(w * 0.38, rx + 0.75), Math.sin(a) * Math.min(d * 0.38, rz + 0.75), 0, 0.16, colH * 0.9)
      }
      break
    }
    case 'mensa_ponderaria': case 'statio': case 'custodia': {
      const tw = Math.min(2.2, w * 0.52)
      table(r, 0, 0, tw, 0.9, 0.82)
      scales(r, -tw * 0.22, 0, 0.91)
      chest(r, w * 0.3, -d * 0.28, 0.9)
      amphora(r, -w * 0.32, -d * 0.26, 0.82)
      bench(r, 0, d * 0.32, Math.min(1.6, w * 0.4))
      break
    }
    case 'horreum_vault': case 'navalia': case 'spoliarium': {
      for (let i = 0; i < 4; i++) {
        const u = -w * 0.34 + i * (w * 0.68) / 3
        amphora(r, u, -d * 0.28, 0.92, i % 2 ? C.clay : C.clayLight)
        r.softBox(u, d * 0.16, 0, Math.min(1.1, w * 0.16), Math.min(0.95, d * 0.24), 0.72, i % 2 ? C.straw : C.linen, CLOTH, 0, 0.08)
      }
      shelves(r, 0, -d * 0.38, Math.min(2.8, w * 0.55), 1.65)
      break
    }
    case 'principia': case 'contubernium': case 'armamentarium': {
      if (kind === 'principia') {
        table(r, 0, -d * 0.1, Math.min(2.4, w * 0.45), 1.1, 0.82)
        chest(r, -w * 0.32, -d * 0.28, 1.05)
        if (isMed) {
          // Medieval Captain's Hall (Sala del Capitano): stone hearth + baronial heraldic tapestry on back wall
          hearth(r, w * 0.28, -d * 0.28, 0.9)
          const bv = -d / 2 + 0.18
          r.box(0, bv, 2.35, 1.1, 0.07, 0.08, C.iron)
          r.box(0, bv, 1.25, 0.92, 0.05, 1.1, C.madder, CLOTH)
          r.box(0, bv + 0.03, 1.5, 0.24, 0.04, 0.68, C.ochre, CLOTH)
        } else {
          r.cyl(0, -d * 0.34, 0, 0.05, 2.2, C.bronze, 0.04, 8)
          r.box(0, -d * 0.34, 1.85, 0.65, 0.08, 0.45, C.red, CLOTH)
        }
      } else if (kind === 'contubernium') {
        bed(r, -w * 0.26, -d * 0.14, false, 0, isMed ? C.wool : C.red)
        bed(r, w * 0.26, -d * 0.14, false, 0, C.wool)
        chest(r, 0, d * 0.26, 0.85)
      } else if (isMed) {
        // Medieval Armory & Crossbow Vault (Camera d'Armi): timber weapon rack, kite shields, crossbows & bolt chests
        shelves(r, -w * 0.25, -d * 0.3, Math.min(2.0, w * 0.4), 1.75)
        const ru = w * 0.2, rv = -d * 0.18, rw = Math.min(1.6, w * 0.36)
        r.box(ru, rv, 0, rw, 0.38, 0.14, C.darkWood, WOOD)
        for (let i = 0; i < 3; i++) {
          const su = ru + (i - 1) * Math.min(0.42, rw * 0.3)
          r.frustum(su, rv, 0.14, 0.12, 0.2, 0.98, 0.32, 0.42, i % 2 ? C.madder : C.stone, STONE)
          r.cyl(su, rv + 0.42, 0, 0.03, 2.05, C.darkWood, 0.025, 6, WOOD)
          r.box(su, rv + 0.42, 1.92, 0.09, 0.16, 0.26, C.iron)
        }
        table(r, w * 0.18, d * 0.24, Math.min(1.4, w * 0.36), 0.68, 0.74)
        for (let i = 0; i < 2; i++) {
          const cu = w * 0.18 + (i - 0.5) * 0.42
          r.box(cu, d * 0.24, 0.83, 0.07, 0.56, 0.06, C.darkWood, WOOD)
          r.box(cu, d * 0.24 - 0.18, 0.85, 0.42, 0.05, 0.04, C.iron)
        }
      } else {
        shelves(r, -w * 0.25, -d * 0.3, Math.min(2.0, w * 0.4), 1.75)
        for (let i = 0; i < 4; i++) {
          r.box(w * 0.12 + i * 0.26, -d * 0.2, 0, 0.14, 0.55, 1.05, C.red)
          r.cyl(w * 0.12 + i * 0.26, d * 0.22, 0, 0.035, 1.9, C.darkWood, 0.03, 6, WOOD)
        }
      }
      break
    }
    case 'valetudinarium': {
      if (r.spec.name === 'dispensa') {
        // Medieval Garrison Pantry & Cistern (Dispensa)
        r.ring(-w * 0.22, -d * 0.18, 0, Math.min(0.9, w * 0.18), 0.18, 0.78, C.stone, STONE)
        r.cyl(-w * 0.22, -d * 0.18, 0.12, Math.min(0.7, w * 0.14), 0.52, C.coldWater, Math.min(0.7, w * 0.14), 10)
        for (let i = 0; i < 3; i++) {
          const cu = w * 0.08 + i * Math.min(0.62, w * 0.14)
          r.cyl(cu, -d * 0.26, 0, 0.24, 0.74, C.wood, 0.22, 9, WOOD)
          r.ring(cu, -d * 0.26, 0.52, 0.25, 0.025, 0.05, C.iron)
        }
        for (let i = 0; i < 3; i++) r.cyl(-w * 0.24 + i * 0.5, d * 0.24, 0, 0.22, 0.55, C.linen, 0.16, 8)
        chest(r, w * 0.26, d * 0.22, 0.95)
      } else {
        bed(r, -w * 0.26, -d * 0.16, true, 0, C.linen)
        bed(r, w * 0.26, -d * 0.16, true, 0, C.linen)
        table(r, 0, d * 0.26, Math.min(1.4, w * 0.35), 0.68)
        pottedHerb(r, -w * 0.34, d * 0.28, 0.72, true)
      }
      break
    }
    case 'cavea': case 'ambulacrum': {
      const tiers = 4
      for (let i = 0; i < tiers; i++) {
        const td = (d * 0.68) / tiers
        r.softBox(0, -d * 0.34 + (i + 0.5) * td, 0, w * 0.86, td * 0.9, 0.45 + (tiers - 1 - i) * 0.38, C.stone, STONE, 0, 0.04)
      }
      break
    }
    case 'arena_orchestra': case 'scaena_carceres': {
      if (kind === 'arena_orchestra') {
        r.softBox(0, 0, 0.01, w * 0.65, Math.min(1.6, d * 0.22), 0.55, C.marble, MARBLE, 0, 0.08)
        for (const side of [-1, 1]) r.cyl(side * w * 0.28, 0, 0.56, 0.18, 1.2, C.bronze, 0.06, 8)
      } else {
        const n = Math.max(3, Math.min(6, Math.floor(w / 2.8)))
        for (let i = 0; i < n; i++) {
          const u = -w * 0.38 + (i * w * 0.76) / Math.max(1, n - 1)
          r.column(u, -d * 0.24, 0, 0.18, colH)
        }
        r.softBox(0, -d * 0.32, 0, w * 0.84, 0.8, 0.9, C.stone, STONE, 0, 0.05)
      }
      break
    }
    case 'scriptorium': {
      for (const side of [-1, 1]) {
        table(r, side * w * 0.24, 0, Math.min(1.5, w * 0.34), 0.75)
        bench(r, side * w * 0.24, d * 0.26, Math.min(1.3, w * 0.3))
      }
      shelves(r, 0, -d * 0.34, Math.min(2.2, w * 0.48), 1.65)
      break
    }
    case 'columbarium': {
      // Grounded, flush back-wall masonry niche bank with ash-urn recesses
      const nv = -d / 2 + 0.28
      r.softBox(0, nv, 0, w * 0.82, 0.46, 0.62, C.brick, BRICK, 0, 0.03)
      for (let i = 0; i < 4; i++) {
        const u = -w * 0.34 + (i * w * 0.68) / 3
        r.softBox(u, nv - 0.02, 0.62, 0.62, 0.42, 0.78, C.brick, BRICK, 0, 0.03)
        r.cyl(u, nv + 0.06, 0.66, 0.14, 0.26, C.marble, 0.12, 8, MARBLE)
      }
      r.softBox(0, nv, 1.4, w * 0.84, 0.5, 0.09, C.stone, STONE, 0, 0.03)
      r.softBox(0, d * 0.1, 0, Math.min(1.6, w * 0.35), 0.9, 0.75, C.marble, MARBLE, 0, 0.05)
      lamp(r, w * 0.28, d * 0.1)
      break
    }
    default:
      furnishGeneric(r, rng)
      break
  }
}

function furnish(r: RoomBrush, rng: Rng, floorHeight: number, top: boolean, wealthy: boolean) {
  switch (r.spec.kind) {
    case 'pistrinum': furnishBakery(r, rng); break
    case 'thermopolium': furnishTavern(r, rng); break
    case 'fullonica': case 'coriaria': case 'tinctoria': furnishFullonica(r, rng); break
    case 'faber': case 'aeraria': case 'plumbaria': case 'marmoraria': furnishSmith(r); break
    case 'figulus': case 'vitraria': furnishPotter(r, rng); break
    case 'librarius': case 'scriba': furnishBooks(r); break
    case 'argentarius': case 'aurifex': furnishBank(r); break
    case 'market': case 'medica': case 'coronaria': case 'salinae': furnishMarket(r, rng); break
    case 'vestiaria': case 'pictoria': case 'taberna': case 'schola': furnishGeneric(r, rng); break
    case 'horreum': case 'carpentaria': case 'navalia_shop': case 'store': furnishStore(r, rng); break
    case 'hut_storage': furnishHutStorage(r, rng); break
    case 'hut_hearth': furnishHutHearth(r, rng); break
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
    default:
      furnishMonumentRoom(r, rng); break
  }
}

function furnishedRoom(
  b: SolidBrush, spec: RoomSpec, y: number, rng: Rng, fh: number, top: boolean, wealthy: boolean, floorIndex = 0,
  year = 100, culture: Culture = 'roman',
): InteriorRoom {
  const room = addRoom(b, spec, y, floorIndex)
  const detailStart = b.out.length, brush = new RoomBrush(b, spec, y + 0.12, fh, year, culture)
  decorateRoom(brush, rng, b.life.from, wealthy)
  furnish(brush, rng, fh, top, wealthy)
  room.solids.push(...b.out.slice(detailStart))
  return room
}

function completeFloor(
  b: SolidBrush, specs: RoomSpec[], y: number, fh: number, top: boolean, wealthy: boolean, rng: Rng, upper = false, floorIndex = 0,
  year = 100, culture: Culture = 'roman',
): InteriorRoom[] {
  const rooms = specs.map(spec => furnishedRoom(b, spec, y, rng, fh, top, wealthy, floorIndex, year, culture))
  const architecturalStart = b.out.length
  addStructuralBase(b, Math.max(...specs.map(s => Math.abs(s.u) + s.w / 2)) * 2,
    Math.max(...specs.map(s => Math.abs(s.v) + s.d / 2)) * 2, y, fh, upper)
  addPartitions(b, specs, y, fh)
  if (rooms.length) rooms[0].solids.push(...b.out.slice(architecturalStart))
  return rooms
}

function buildHutFloor(
  b: SolidBrush, rng: Rng, W: number, D: number, y: number, fh: number, fromYear: number, toYear: number,
): InteriorRoom[] {
  const rearD = Math.min(2.1, Math.max(1.15, D * 0.32)), mainD = D - rearD
  const lo = Math.max(-1000, Math.round(fromYear)), hi = Math.min(2050, Math.round(toYear))
  const specs: RoomSpec[] = [
    {
      id: 'f0:hut-hearth',
      name: 'focus',
      nameShown: 'Family Hearth Room (Focus)',
      kind: 'hut_hearth',
      purpose: ROOM_PURPOSE_DEFAULTS.hut_hearth,
      purposeHistory: [{ from: lo, to: hi, kind: 'hut_hearth', name: 'focus', nameShown: 'Family Hearth Room (Focus)', purpose: ROOM_PURPOSE_DEFAULTS.hut_hearth }],
      u: 0,
      v: -D / 2 + rearD + mainD / 2,
      w: W,
      d: mainD,
      door: 'front',
      doorWidth: Math.min(1.2, W * 0.34),
    },
    {
      id: 'f0:hut-storage',
      name: 'penus',
      nameShown: 'Grain & Loom Alcove',
      kind: 'hut_storage',
      purpose: ROOM_PURPOSE_DEFAULTS.hut_storage,
      purposeHistory: [{ from: lo, to: hi, kind: 'hut_storage', name: 'penus', nameShown: 'Grain & Loom Alcove', purpose: ROOM_PURPOSE_DEFAULTS.hut_storage }],
      u: 0,
      v: -D / 2 + rearD / 2,
      w: W,
      d: rearD,
      door: 'front',
    },
  ]
  const rooms = specs.map(spec => furnishedRoom(b, spec, y, rng, fh, true, false, 0, fromYear, 'prehistoric'))
  const architecturalStart = b.out.length
  addStructuralBase(b, W, D, y, fh, false)
  addPartitions(b, specs, y, fh)
  if (rooms.length) rooms[0].solids.push(...b.out.slice(architecturalStart))
  return rooms
}

function buildShopFloor(
  b: SolidBrush, rng: Rng, W: number, D: number, y: number, fh: number, hasUp: boolean, dwelling: boolean,
  shopEvo: ReturnType<typeof evolveLotShopRoom>, rearEvo: ReturnType<typeof evolveDomesticRoom>, culture: Culture, year: number,
): InteriorRoom[] {
  const stairW = hasUp ? Math.min(2.1, Math.max(1.35, W * 0.22)) : 0
  const mainW = W - stairW, rearD = Math.min(2.7, Math.max(1.3, D * 0.25)), mainD = D - rearD
  const mainU = -W / 2 + mainW / 2, mainV = -D / 2 + rearD + mainD / 2
  const rooms: InteriorRoom[] = []
  const specs: RoomSpec[] = [
    {
      id: 'f0:front-shop', name: shopEvo.name, nameShown: shopEvo.nameShown, kind: shopEvo.kind,
      purpose: shopEvo.purpose, purposeHistory: shopEvo.history,
      u: mainU, v: mainV, w: mainW, d: mainD, door: 'front', doorWidth: Math.min(1.8, mainW * 0.35),
    },
    {
      id: 'f0:rear-room', name: rearEvo.name, nameShown: rearEvo.nameShown, kind: rearEvo.kind,
      purpose: rearEvo.purpose, purposeHistory: rearEvo.history,
      u: mainU, v: -D / 2 + rearD / 2, w: mainW, d: rearD, door: 'front',
    },
  ]
  if (hasUp) {
    const isMed = culture === 'medieval' || year >= 600
    specs.push({
      id: 'f0:scalae', name: isMed ? 'scala' : 'scalae', nameShown: isMed ? 'Stone & Timber Stairwell (Scala)' : 'Stairs and landing (Scalae)', kind: 'stairs',
      purpose: isMed ? 'Steep masonry-and-timber staircase rising from the vaulted street bottega to the upper family hall' : ROOM_PURPOSE_DEFAULTS.stairs,
      u: W / 2 - stairW / 2, v: 0, w: stairW, d: D, door: 'front', open: ['left'],
    })
  }
  void dwelling
  for (const spec of specs) rooms.push(furnishedRoom(b, spec, y, rng, fh, !hasUp, false, 0, year, culture))
  const architecturalStart = b.out.length
  addStructuralBase(b, W, D, y, fh, false)
  addPartitions(b, specs, y, fh)
  if (rooms.length) rooms[0].solids.push(...b.out.slice(architecturalStart))
  return rooms
}

function buildUpperFloor(
  b: SolidBrush, rng: Rng, W: number, D: number, y: number, fh: number, top: boolean, wealthy: boolean,
  floorIndex: number, lotIndex: number, fromYear: number, toYear: number, year: number, culture: Culture,
): InteriorRoom[] {
  const isMed = culture === 'medieval' || year >= 600
  const corridor = Math.min(1.35, Math.max(1.0, W * 0.1)), rearD = Math.min(3.7, Math.max(2.2, D * 0.25))
  const sideW = (W - corridor) / 2, apartmentD = (D - rearD) / 2
  const leftU = -corridor / 2 - sideW / 2, rightU = corridor / 2 + sideW / 2
  const specs: RoomSpec[] = []
  for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
    const n = row * 2 + col + 1, left = col === 0
    const baseKind = wealthy ? 'cubiculum' : 'cenaculum'
    const baseName = `${baseKind}-${n}`
    const baseLabel = wealthy ? `Bedchamber ${n} (Cubiculum)` : `Apartment ${n} (Cenaculum)`
    const evo = evolveDomesticRoom(baseKind, baseName, baseLabel, floorIndex, wealthy, lotIndex, fromYear, toYear, year, culture)
    specs.push({
      id: `f${floorIndex}:${baseName}`, name: evo.name, nameShown: evo.nameShown, kind: evo.kind,
      purpose: evo.purpose, purposeHistory: evo.history,
      u: left ? leftU : rightU, v: -D / 2 + rearD + (row + 0.5) * apartmentD, w: sideW, d: apartmentD,
      door: left ? 'right' : 'left',
    })
  }
  const backLeftKind = wealthy ? 'triclinium' : 'culina'
  const backLeftName = wealthy ? 'triclinium-superius' : 'culina-communis'
  const backLeftEvo = evolveDomesticRoom(backLeftKind, backLeftName, wealthy ? 'Upper Dining Hall (Triclinium)' : 'Shared Upstairs Kitchen (Culina)', floorIndex, wealthy, lotIndex, fromYear, toYear, year, culture)
  const backRightKind = wealthy ? 'tablinum' : 'store'
  const backRightName = wealthy ? 'tablinum-superius' : 'cella-communis'
  const backRightEvo = evolveDomesticRoom(backRightKind, backRightName, wealthy ? 'Upstairs Study (Tablinum)' : 'Shared Store Room (Cella)', floorIndex, wealthy, lotIndex, fromYear, toYear, year, culture)
  specs.push(
    { id: `f${floorIndex}:${backLeftName}`, name: backLeftEvo.name, nameShown: backLeftEvo.nameShown, kind: backLeftEvo.kind, purpose: backLeftEvo.purpose, purposeHistory: backLeftEvo.history, u: leftU, v: -D / 2 + rearD / 2, w: sideW, d: rearD, door: 'right' },
    { id: `f${floorIndex}:${backRightName}`, name: backRightEvo.name, nameShown: backRightEvo.nameShown, kind: backRightEvo.kind, purpose: backRightEvo.purpose, purposeHistory: backRightEvo.history, u: rightU, v: -D / 2 + rearD / 2, w: sideW, d: rearD, door: 'left' },
    { id: `f${floorIndex}:scalae`, name: isMed ? 'scala' : 'scalae', nameShown: isMed ? 'Stone & Timber Stairwell (Scala)' : 'Stairs and landing (Scalae)', kind: 'stairs', purpose: isMed ? 'Steep medieval stairwell linking lower workshops to upper family living chambers' : ROOM_PURPOSE_DEFAULTS.stairs, u: 0, v: 0, w: corridor, d: D, door: 'front', open: ['left', 'right'] },
  )
  return completeFloor(b, specs, y, fh, top, wealthy, rng, true, floorIndex, year, culture)
}

function buildDomusGround(
  b: SolidBrush, rng: Rng, W: number, D: number, y: number, fh: number, hasUp: boolean,
  lotIndex: number, fromYear: number, toYear: number, year: number, culture: Culture,
): InteriorRoom[] {
  const isMed = culture === 'medieval' || year >= 600
  const atriumW = W * 0.46, sideW = (W - atriumW) / 2, atriumD = D * 0.3, atriumV = D * 0.13
  const atriumBack = atriumV - atriumD / 2, periD = D * 0.25, periV = -D / 2 + periD / 2, periFront = -D / 2 + periD
  const faucesD = D / 2 - (atriumV + atriumD / 2), rearD = atriumBack + D / 2
  const leftU = -atriumW / 2 - sideW / 2, rightU = atriumW / 2 + sideW / 2
  const serviceD = rearD / 2
  const mk = (kind: string, name: string, label: string, u: number, v: number, w: number, d: number, door: DoorSide, doorWidth?: number): RoomSpec => {
    const evo = evolveDomesticRoom(kind, name, label, 0, true, lotIndex, fromYear, toYear, year, culture)
    return { id: `f0:${name}`, name: evo.name, nameShown: evo.nameShown, kind: evo.kind, purpose: evo.purpose, purposeHistory: evo.history, u, v, w, d, door, doorWidth }
  }
  const specs: RoomSpec[] = [
    mk('fauces', 'fauces', 'Entrance Passage (Fauces)', 0, atriumV + atriumD / 2 + faucesD / 2, Math.min(2.5, W * 0.2), faucesD, 'front', 1.45),
    mk('atrium', 'atrium', 'Atrium & Impluvium', 0, atriumV, atriumW, atriumD, 'front', 1.45),
    mk('cubiculum', 'cubiculum-1', 'West Atrium Bedchamber (Cubiculum)', leftU, atriumV, sideW, atriumD, 'right'),
    mk('cubiculum', 'cubiculum-2', 'East Atrium Bedchamber (Cubiculum)', rightU, atriumV, sideW, atriumD, 'left'),
    mk('tablinum', 'tablinum', 'Master Study & Reception (Tablinum)', 0, (atriumBack + periFront) / 2, atriumW, atriumBack - periFront, 'front', 1.5),
    mk('peristyle', 'peristylium', 'Peristyle Garden (Peristylium)', 0, periV, atriumW, periD, 'front', 1.4),
    mk('triclinium', 'triclinium', 'Dining Hall (Triclinium)', rightU, -D / 2 + rearD / 2, sideW, rearD, 'left'),
    mk('culina', 'culina', 'Kitchen & Hearth (Culina)', leftU, atriumBack - serviceD / 2, sideW, serviceD, 'right'),
    hasUp
      ? { id: 'f0:scalae', name: isMed ? 'scala' : 'scalae', nameShown: isMed ? 'Stone & Timber Stairwell (Scala)' : 'Stairs and landing (Scalae)', kind: 'stairs', purpose: ROOM_PURPOSE_DEFAULTS.stairs, u: leftU, v: -D / 2 + serviceD / 2, w: sideW, d: serviceD, door: 'right' }
      : mk('cubiculum', 'cubiculum-3', 'Rear Bedchamber (Cubiculum)', leftU, -D / 2 + serviceD / 2, sideW, serviceD, 'right'),
  ]
  return completeFloor(b, specs, y, fh, !hasUp, true, rng, false, 0, year, culture)
}

function siteRoom(
  siteType: string, kind: string, name: string, label: string,
  fromYear: number, toYear: number, year: number,
  u: number, v: number, w: number, d: number, door: DoorSide = 'front', doorWidth?: number,
  siteName?: string,
): RoomSpec {
  const evo = evolveSiteRoom(siteType, kind, name, label, fromYear, toYear, year, siteName)
  return {
    id: `f0:${name}`, name: evo.name, nameShown: evo.nameShown, kind: evo.kind,
    purpose: evo.purpose, purposeHistory: evo.history,
    u, v, w, d, door, doorWidth,
  }
}

function buildBaths(b: SolidBrush, rng: Rng, W: number, D: number, y: number, fh: number, gym: boolean, early: boolean, fromYear: number, toYear: number, year: number): InteriorRoom[] {
  const palD = D * (gym ? 0.34 : 0.3), apoD = D * 0.16, rearD = D * 0.3, tepD = D - palD - apoD - rearD
  const palV = D / 2 - palD / 2, apoV = D / 2 - palD - apoD / 2, tepV = -D / 2 + rearD + tepD / 2
  const rearV = -D / 2 + rearD / 2, axisW = W * 0.46
  const calW = W * (early ? 0.5 : 0.46), serviceW = early ? 0 : W * 0.27, frigW = W - calW - serviceW
  const st = gym ? 'gymnasium' : 'baths'
  const specs: RoomSpec[] = [
    siteRoom(st, 'palaestra', 'palaestra', 'Exercise Court (Palaestra)', fromYear, toYear, year, 0, palV, W, palD, 'front', 2.4),
    siteRoom(st, 'apodyterium', 'apodyterium', 'Changing Hall (Apodyterium)', fromYear, toYear, year, 0, apoV, axisW, apoD, 'front', 1.7),
    siteRoom(st, 'tepidarium', 'tepidarium', 'Warm Room (Tepidarium)', fromYear, toYear, year, 0, tepV, axisW * 0.9, tepD, 'front', 1.5),
    siteRoom(st, 'caldarium', 'caldarium', 'Hot Bath & Apsidal Plunge (Caldarium)', fromYear, toYear, year, early ? W / 2 - calW / 2 : 0, rearV, calW, rearD, 'front', 1.8),
    siteRoom(st, 'frigidarium', 'frigidarium', 'Cold Hall & Plunge (Frigidarium)', fromYear, toYear, year, -W / 2 + frigW / 2, rearV, frigW, rearD, 'front', 1.65),
    ...(early ? [] : [siteRoom(st, 'praefurnium', 'praefurnium', 'Furnace & Boiler Hall (Praefurnium)', fromYear, toYear, year, W / 2 - serviceW / 2, rearV, serviceW, rearD, 'left', 1.25)]),
  ]
  return completeFloor(b, specs, y, fh, true, true, rng, false, 0, year, 'roman')
}

function buildPantheonRotunda(
  b: SolidBrush, rng: Rng, W: number, D: number, y: number, fh: number,
  fromYear: number, toYear: number, year: number, siteName?: string,
): InteriorRoom[] {
  // Hadrian's Pantheon cutaway: octastyle marble pronaos (+v), bronze portal vestibule, and great circular
  // rotunda with polychrome opus sectile floor, seven alternating columned exedrae, sunlit oculus focus,
  // and cutaway rear drum + coffered dome spring-ring. Reconsecrated as Santa Maria ad Martyres in 609 CE.
  const pronaosD = Math.min(D * 0.28, 10.5)
  const rotAvailD = Math.max(8, D - pronaosD)
  const rotR = Math.max(4.5, Math.min(W * 0.48, rotAvailD * 0.48))
  const rotV = -D / 2 + rotR + 0.4
  const pronaosV = rotV + rotR + pronaosD * 0.5 - 0.6
  const pronaosW = Math.min(W * 0.78, rotR * 1.56)
  const wallH = Math.min(6.4, Math.max(4.6, fh * 1.18))
  const isChurch = year >= 609
  const isClosed = year >= 391 && year < 609
  const marble = '#efe6d5', porphyry = '#75383e', giallo = '#d9b574', bronze = '#7d6844'

  const makeRoom = (
    spec: RoomSpec,
    draw: () => void,
  ): InteriorRoom => {
    const startIdx = b.out.length
    draw()
    const solids = b.out.slice(startIdx)
    const evo = evolveSiteRoom('round_temple', spec.kind, spec.name, spec.nameShown, fromYear, toYear, year, siteName ?? 'Pantheon')
    return {
      id: `f0:${evo.name}`,
      name: evo.name,
      nameShown: evo.nameShown,
      kind: evo.kind,
      purpose: evo.purpose,
      purposeHistory: evo.history,
      center: b.at(spec.u, spec.v),
      w: spec.w,
      d: spec.d,
      solids,
    }
  }

  const rooms: InteriorRoom[] = []

  // 1. Octastyle Pronaos (+v entrance)
  rooms.push(makeRoom(
    { name: 'pronaos', nameShown: 'Octastyle Porch (Pronaos)', kind: 'pronaos', u: 0, v: pronaosV, w: pronaosW, d: pronaosD },
    () => {
      // Three-stepped travertine stylobate & marble porch deck
      b.box(0, pronaosV, y, pronaosW + 0.8, pronaosD + 0.6, 0.16, C.stone, MARBLE)
      b.box(0, pronaosV - 0.1, y + 0.16, pronaosW + 0.2, pronaosD, 0.16, marble, MARBLE)
      // Eight monolithic granite columns across the front + two inner aisle pairs
      const frontCols = 8
      for (let i = 0; i < frontCols; i++) {
        const cu = -pronaosW * 0.44 + (pronaosW * 0.88 * i) / (frontCols - 1)
        b.column(cu, pronaosV + pronaosD * 0.36, y + 0.32, 0.36, wallH * 0.78, i % 2 === 0 ? '#a8a096' : '#b7afa4')
      }
      for (const side of [-1, 1]) {
        for (const row of [0.06, -0.22]) {
          b.column(side * pronaosW * 0.44, pronaosV + pronaosD * row, y + 0.32, 0.36, wallH * 0.78, '#b5ada1')
          b.column(side * pronaosW * 0.18, pronaosV + pronaosD * row, y + 0.32, 0.34, wallH * 0.78, '#afa69b')
        }
      }
      // Bronze-studded monumental portal flanked by marble vestibule piers
      const doorV = rotV + rotR - 0.1
      for (const side of [-1, 1]) {
        b.softBox(side * (pronaosW * 0.32), doorV, y + 0.32, pronaosW * 0.28, 1.5, wallH * 0.88, marble, STONE)
      }
      b.box(0, doorV + 0.1, y + 0.32, 2.8, 0.32, wallH * 0.72, bronze, WOOD)
    },
  ))

  // 2. Great Circular Rotunda (opus sectile floor, open front cutaway drum, coffered spring-ring, sunlit oculus)
  rooms.push(makeRoom(
    { name: 'rotunda', nameShown: 'Great Domed Rotunda (Pantheon)', kind: 'cella_templi', u: 0, v: rotV, w: rotR * 1.9, d: rotR * 1.9 },
    () => {
      // Circular marble floor slab (32-sided polygon)
      const floorPts: V2[] = Array.from({ length: 32 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2
        return [Math.cos(a) * rotR, Math.sin(a) * rotR]
      })
      b.polygon(0, rotV, y, floorPts, 0.24, marble, MARBLE)
      // Polychrome opus sectile alternating porphyry & giallo antico geometric floor squares/discs
      const tileStep = Math.max(2.2, rotR * 0.28)
      const gridN = Math.min(3, Math.floor((rotR * 0.68) / tileStep))
      for (let gx = -gridN; gx <= gridN; gx++) {
        for (let gz = -gridN; gz <= gridN; gz++) {
          const tu = gx * tileStep, tv = gz * tileStep
          if (Math.hypot(tu, tv) > rotR * 0.72) continue
          const even = ((gx + gz) & 1) === 0
          if (even) {
            b.box(tu, rotV + tv, y + 0.24, tileStep * 0.56, tileStep * 0.56, 0.03, giallo, MARBLE)
          } else {
            b.cyl(tu, rotV + tv, y + 0.24, tileStep * 0.28, 0.03, porphyry, tileStep * 0.28, 12, MARBLE)
          }
        }
      }
      // Sunlit oculus light-disc in the center of the rotunda floor
      b.cyl(0, rotV, y + 0.265, rotR * 0.21, 0.02, '#f7f0db', rotR * 0.21, 20, MARBLE)

      // Cutaway circular masonry drum: rear 250° sweep left standing so the front stays wide open for inspection
      // (a0..a1 leaves the +v front arc open toward the pronaos/camera)
      const drumTh = Math.max(1.25, rotR * 0.14)
      const outerR = rotR + drumTh
      b.ellipseRing(0, rotV, y, outerR, outerR, drumTh, wallH, C.brick, BRICK, Math.PI * 0.72, Math.PI * 2.28)
      // Inner marble revetment cornice ring & attic frieze
      b.ellipseRing(0, rotV, y + wallH * 0.56, rotR + 0.35, rotR + 0.35, 0.45, 0.34, marble, STONE, Math.PI * 0.72, Math.PI * 2.28)
      b.ellipseRing(0, rotV, y + wallH, outerR + 0.2, outerR + 0.2, drumTh + 0.4, 0.42, marble, STONE, Math.PI * 0.72, Math.PI * 2.28)
      // Stepped cutaway coffered dome spring-ring curving inward over the rear half (shows the dome's curve cleanly)
      for (let tier = 0; tier < 3; tier++) {
        const tierR = outerR - tier * (drumTh * 0.55 + 0.55)
        const tierTh = Math.max(0.65, drumTh * 0.72 - tier * 0.14)
        b.ellipseRing(0, rotV, y + wallH + 0.42 + tier * 0.72, tierR, tierR, tierTh, 0.68, tier === 1 ? '#dfd3be' : '#d5c7b0', STONE, Math.PI * 0.96, Math.PI * 2.04)
      }
      // Central altar / focus beneath the oculus
      if (isChurch) {
        // Christian Santa Maria ad Martyres marble choir enclosure & high altar toward rear apse
        b.box(0, rotV - rotR * 0.52, y + 0.24, 4.6, 2.8, 0.38, marble, MARBLE)
        b.softBox(0, rotV - rotR * 0.56, y + 0.62, 2.4, 1.15, 1.05, marble, STONE)
        b.box(0, rotV - rotR * 0.56, y + 1.67, 2.48, 1.22, 0.08, C.linen, CLOTH)
        b.cyl(0, rotV - rotR * 0.56, y + 1.75, 0.08, 0.75, C.ochre, 0.06, 8)
        b.box(0, rotV - rotR * 0.56, y + 2.26, 0.48, 0.08, 0.10, C.ochre)
      } else {
        // Classical marble incense altar & bronze tripods
        b.softBox(0, rotV - rotR * 0.48, y + 0.24, 2.2, 1.4, 0.34, marble, MARBLE)
        b.softBox(0, rotV - rotR * 0.48, y + 0.58, 1.4, 0.95, 1.08, marble, STONE)
        if (!isClosed) {
          b.cyl(0, rotV - rotR * 0.48, y + 1.66, 0.34, 0.22, bronze, 0.26, 10)
          b.cyl(0, rotV - rotR * 0.48, y + 1.88, 0.22, 0.14, C.ember, 0.08, 8)
        }
      }
    },
  ))

  // 3. Seven Columned Exedrae & Aediculae ringing the drum perimeter
  rooms.push(makeRoom(
    { name: 'exedrae', nameShown: 'Seven Columned Niches (Exedrae)', kind: 'porticus', u: 0, v: rotV - rotR * 0.45, w: rotR * 1.55, d: rotR * 0.9 },
    () => {
      // 7 niches positioned around the rear & flank circumference (angles from 150° to 390° = -150° to +30° on -v rear arc)
      const nicheAngles = [Math.PI * 0.85, Math.PI * 1.08, Math.PI * 1.28, Math.PI * 1.5, Math.PI * 1.72, Math.PI * 1.92, Math.PI * 2.15]
      for (let ni = 0; ni < nicheAngles.length; ni++) {
        const a = nicheAngles[ni]
        const nu = Math.cos(a) * (rotR - 0.65), nv = rotV + Math.sin(a) * (rotR - 0.65)
        const tangU = -Math.sin(a), tangV = Math.cos(a)
        const colColor = ni % 2 === 0 ? giallo : '#dcd0c4'
        // Paired fluted columns screening each exedra
        for (const s of [-1, 1]) {
          b.column(nu + tangU * s * 0.95, nv + tangV * s * 0.95, y + 0.24, 0.24, wallH * 0.56, colColor)
        }
        // Statue pedestal + gilt-bronze / marble figure inside the niche
        const pedU = Math.cos(a) * (rotR - 0.15), pedV = rotV + Math.sin(a) * (rotR - 0.15)
        b.softBox(pedU, pedV, y + 0.24, 1.05, 0.85, 1.15, marble, STONE, a + Math.PI / 2)
        b.cyl(pedU, pedV, y + 1.39, 0.28, 1.45, ni === 3 ? C.ochre : marble, 0.22, 8)
        b.cyl(pedU, pedV, y + 2.84, 0.18, 0.28, ni === 3 ? C.ochre : marble, 0.16, 8)
      }
      // Subtle votive marble benches around the perimeter
      for (const side of [-1, 1]) {
        b.softBox(side * rotR * 0.62, rotV - rotR * 0.20, y + 0.24, 2.2, 0.62, 0.52, marble, STONE, side * 0.35)
      }
      void rng
    },
  ))

  return rooms
}

function buildMonumentPlan(
  b: SolidBrush, rng: Rng, siteType: string, W: number, D: number, y: number, fh: number,
  fromYear: number, toYear: number, year: number, siteName?: string, siteCulture?: Culture,
): InteriorRoom[] {
  const effectiveType = isChristianBasilica({ type: siteType, name: siteName }) ? 'church' : siteType
  const cul: Culture = siteCulture ?? (year >= 550 ? 'medieval' : 'roman')
  const finish = (specs: RoomSpec[], wealthy: boolean) => completeFloor(b, specs, y, fh, true, wealthy, rng, false, 0, year, cul)
  const mk = (kind: string, name: string, label: string, u: number, v: number, w: number, d: number, door: DoorSide = 'front', doorWidth?: number) =>
    siteRoom(effectiveType, kind, name, label, fromYear, toYear, year, u, v, w, d, door, doorWidth, siteName)

  if (effectiveType === 'round_temple' || /\bpantheon\b/i.test(siteName ?? '')) {
    return buildPantheonRotunda(b, rng, W, D, y, fh, fromYear, toYear, year, siteName)
  }

  if (['temple', 'shrine', 'altar'].includes(effectiveType)) {
    const pronaosD = D * 0.28, cellaD = D * 0.46, rearD = D - pronaosD - cellaD
    const sideW = W * 0.22, midW = W - sideW * 2
    const specs: RoomSpec[] = [
      mk('pronaos', 'pronaos', 'Columned Porch (Pronaos)', 0, D / 2 - pronaosD / 2, W, pronaosD, 'front', 2.2),
      mk('cella_templi', 'cella', 'Sacred Sanctuary (Cella)', 0, -D / 2 + rearD + cellaD / 2, midW, cellaD, 'front', 1.8),
      mk('porticus', 'porticus-west', 'West Sacred Colonnade (Porticus)', -midW / 2 - sideW / 2, -D / 2 + rearD + cellaD / 2, sideW, cellaD, 'right'),
      mk('porticus', 'porticus-east', 'East Sacred Colonnade (Porticus)', midW / 2 + sideW / 2, -D / 2 + rearD + cellaD / 2, sideW, cellaD, 'left'),
      mk('thesaurus', 'thesaurus', 'Temple Treasury (Thesaurus)', 0, -D / 2 + rearD / 2, W, rearD, 'front', 1.3),
    ]
    return finish(specs, true)
  }

  if (['basilica', 'town_hall'].includes(effectiveType)) {
    const vestD = D * 0.18, tribD = D * 0.24, naveD = D - vestD - tribD
    const aisleW = W * 0.22, naveW = W - aisleW * 2
    const specs: RoomSpec[] = [
      mk('vestibulum', 'vestibulum', 'Civic Vestibule (Vestibulum)', 0, D / 2 - vestD / 2, W, vestD, 'front', 2.4),
      mk('navis', 'navis', 'Central Judicial Nave (Navis)', 0, -D / 2 + tribD + naveD / 2, naveW, naveD, 'front', 2.2),
      mk('porticus', 'porticus-advocates', 'Advocates Aisle (Porticus)', -naveW / 2 - aisleW / 2, -D / 2 + tribD + naveD / 2, aisleW, naveD, 'right'),
      mk('tabularium', 'tabularium', 'Civic Archive (Tabularium)', naveW / 2 + aisleW / 2, -D / 2 + tribD + naveD / 2, aisleW, naveD, 'left'),
      mk('tribunal', 'tribunal', 'Magistrate Dais (Tribunal)', 0, -D / 2 + tribD / 2, W, tribD, 'front', 2.0),
    ]
    return finish(specs, true)
  }

  if (['forum', 'agora', 'plaza', 'colonnade', 'portico'].includes(siteType)) {
    const rostraD = D * 0.24, sideW = W * 0.24, midW = W - sideW * 2, bodyD = D - rostraD
    const specs: RoomSpec[] = [
      mk('area_fori', 'area-fori', 'Paved Forum Square (Area Fori)', 0, D / 2 - bodyD / 2, midW, bodyD, 'front', 2.6),
      mk('porticus', 'porticus-fori', 'Shaded Civic Colonnade (Porticus)', -midW / 2 - sideW / 2, D / 2 - bodyD / 2, sideW, bodyD, 'right'),
      mk('argentarius', 'tabernae-argentariae', 'Forum Bankers Arcades (Tabernae Argentariae)', midW / 2 + sideW / 2, D / 2 - bodyD / 2, sideW, bodyD, 'left'),
      mk('rostra', 'rostra', 'Speakers Platform (Rostra)', 0, -D / 2 + rostraD / 2, W, rostraD, 'front', 2.2),
    ]
    return finish(specs, true)
  }

  if (['market', 'macellum'].includes(siteType)) {
    const rearD = D * 0.28, frontD = D - rearD, sideW = W * 0.28, midW = W - sideW * 2
    const specs: RoomSpec[] = [
      mk('tholus', 'tholus', 'Central Fountain Pavilion (Tholus)', 0, D / 2 - frontD / 2, midW, frontD, 'front', 2.2),
      mk('market', 'tabernae-macelli-w', 'Butcher & Fish Stalls (Tabernae Macelli)', -midW / 2 - sideW / 2, D / 2 - frontD / 2, sideW, frontD, 'right'),
      mk('market', 'tabernae-macelli-e', 'Produce & Oil Stalls (Tabernae Annonariae)', midW / 2 + sideW / 2, D / 2 - frontD / 2, sideW, frontD, 'left'),
      mk('mensa_ponderaria', 'mensa-ponderaria', 'Weights & Measures Office (Mensa Ponderaria)', -W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
      mk('store', 'cella-frigorifica', 'Cold Provision Vault (Cella Frigorifica)', W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
    ]
    return finish(specs, true)
  }

  if (['warehouse', 'granary'].includes(siteType)) {
    const frontD = D * 0.24, rearD = D - frontD, bayW = W / 3
    const specs: RoomSpec[] = [
      mk('cortile', 'cortile', 'Wagon Loading Court (Cortile)', -W * 0.16, D / 2 - frontD / 2, W * 0.68, frontD, 'front', 2.4),
      mk('custodia', 'custodia', 'Gatekeeper & Tally Lodge (Custodia)', W * 0.34, D / 2 - frontD / 2, W * 0.32, frontD, 'front'),
      mk('horreum_vault', 'cella-frumentaria', 'Grain Vault (Cella Frumentaria)', -bayW, -D / 2 + rearD / 2, bayW, rearD, 'front'),
      mk('horreum_vault', 'cella-olearia', 'Oil & Amphora Bay (Cella Olearia)', 0, -D / 2 + rearD / 2, bayW, rearD, 'front'),
      mk('tabularium', 'tabularium-annonae', 'Annona Clerk Office (Tabularium)', bayW, -D / 2 + rearD / 2, bayW, rearD, 'front'),
    ]
    return finish(specs, false)
  }

  if (['harbor', 'dock'].includes(siteType)) {
    const quayD = D * 0.34, rearD = D - quayD, bayW = W / 3
    const specs: RoomSpec[] = [
      mk('crepido', 'crepido', 'Travertine River Quay (Crepido)', 0, D / 2 - quayD / 2, W, quayD, 'front', 2.8),
      mk('horreum_vault', 'horreum-fluviatile', 'Riverfront Cargo Shed (Horreum)', -bayW, -D / 2 + rearD / 2, bayW, rearD, 'front'),
      mk('statio', 'statio-portorii', 'Customs & Toll Desk (Statio Portorii)', 0, -D / 2 + rearD / 2, bayW, rearD, 'front'),
      mk('thermopolium', 'taberna-nautarum', "Rivermen's Cookshop (Taberna Nautarum)", bayW, -D / 2 + rearD / 2, bayW, rearD, 'front'),
    ]
    return finish(specs, false)
  }

  if (['barracks', 'fortress', 'castle', 'tower', 'gate'].includes(effectiveType)) {
    const frontD = D * 0.45, rearD = D - frontD
    const isMedFort = year >= 550 || siteCulture === 'medieval' || effectiveType === 'castle'
    const specs: RoomSpec[] = isMedFort
      ? [
          mk('principia', 'sala-capitano', "Captain's Hall (Sala del Capitano)", -W * 0.25, D / 2 - frontD / 2, W * 0.5, frontD, 'front', 1.8),
          mk('contubernium', 'corpo-guardia', 'Guardroom & Watch Quarters (Corpo di Guardia)', W * 0.25, D / 2 - frontD / 2, W * 0.5, frontD, 'front', 1.5),
          mk('armamentarium', 'camera-armi', "Armory & Crossbow Vault (Camera d'Armi)", -W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
          mk('valetudinarium', 'dispensa', 'Garrison Pantry & Cistern (Dispensa)', W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
        ]
      : [
          mk('principia', 'principia', 'Command Headquarters (Principia)', -W * 0.25, D / 2 - frontD / 2, W * 0.5, frontD, 'front', 1.8),
          mk('contubernium', 'contubernium', 'Watch & Squad Quarters (Contubernium)', W * 0.25, D / 2 - frontD / 2, W * 0.5, frontD, 'front', 1.5),
          mk('armamentarium', 'armamentarium', 'Armory & Fire Gear (Armamentarium)', -W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
          mk('valetudinarium', 'valetudinarium', 'Garrison Infirmary & Rations (Valetudinarium)', W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
        ]
    return finish(specs, false)
  }

  if (['theater', 'odeon', 'amphitheater', 'arena', 'circus', 'stadium', 'hippodrome'].includes(effectiveType)) {
    const ambD = D * 0.22, caveaD = D * 0.28, arenaD = D * 0.28, backD = D - ambD - caveaD - arenaD
    const specs: RoomSpec[] = [
      mk('ambulacrum', 'ambulacrum', 'Vaulted Crowd Concourse (Ambulacrum)', 0, D / 2 - ambD / 2, W, ambD, 'front', 2.4),
      mk('cavea', 'cavea', 'Spectator Seating Tiers (Cavea)', 0, D / 2 - ambD - caveaD / 2, W, caveaD, 'front', 2.4),
      mk('arena_orchestra', 'arena', 'Performance Floor & Track (Arena)', 0, -D / 2 + backD + arenaD / 2, W, arenaD, 'front', 2.4),
      mk('scaena_carceres', 'scaena', 'Stage House / Starting Gates (Scaena)', -W * 0.22, -D / 2 + backD / 2, W * 0.56, backD, 'front'),
      mk('spoliarium', 'spoliarium', 'Backstage & Stables Vault (Spoliarium)', W * 0.28, -D / 2 + backD / 2, W * 0.44, backD, 'front'),
    ]
    return finish(specs, true)
  }

  if (['church', 'cathedral', 'monastery', 'synagogue'].includes(effectiveType)) {
    const narD = D * 0.2, sanctD = D * 0.26, naveD = D - narD - sanctD
    const sideW = W * 0.22, midW = W - sideW * 2
    const specs: RoomSpec[] = [
      mk('narthex', 'narthex', 'Entrance Porch (Narthex)', 0, D / 2 - narD / 2, W, narD, 'front', 2.2),
      mk('navis', 'navis', 'Congregation Nave (Navis)', 0, -D / 2 + sanctD + naveD / 2, midW, naveD, 'front', 2.0),
      mk('baptisterium', 'baptisterium', 'Baptistery & Study Hall (Baptisterium)', -midW / 2 - sideW / 2, -D / 2 + sanctD + naveD / 2, sideW, naveD, 'right'),
      mk('diaconicon', 'diaconicon', 'Vestry & Charity Pantry (Diaconicon)', midW / 2 + sideW / 2, -D / 2 + sanctD + naveD / 2, sideW, naveD, 'left'),
      mk('presbyterium', 'presbyterium', 'Altar Sanctuary (Presbyterium)', 0, -D / 2 + sanctD / 2, W, sanctD, 'front', 1.8),
    ]
    return finish(specs, true)
  }

  if (['library', 'school', 'university', 'museum'].includes(siteType)) {
    const frontD = D * 0.48, rearD = D - frontD
    const specs: RoomSpec[] = [
      mk('aula_lectoria', 'aula-lectoria', 'Reading & Lecture Hall (Aula Lectoria)', -W * 0.16, D / 2 - frontD / 2, W * 0.68, frontD, 'front', 1.9),
      mk('exedra', 'exedra', 'Debating Alcove (Exedra)', W * 0.34, D / 2 - frontD / 2, W * 0.32, frontD, 'front'),
      mk('armaria', 'armaria', 'Scroll Cupboards Hall (Armaria)', -W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
      mk('scriptorium', 'scriptorium', 'Copyists Scriptorium (Scriptorium)', W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
    ]
    return finish(specs, true)
  }

  if (['palace', 'villa', 'domus'].includes(siteType)) {
    const frontD = D * 0.34, midD = D * 0.34, rearD = D - frontD - midD
    const specs: RoomSpec[] = [
      mk('atrium', 'atrium', 'State Atrium & Reception (Atrium)', -W * 0.16, D / 2 - frontD / 2, W * 0.68, frontD, 'front', 2.2),
      mk('tabularium', 'scrinium', 'Chancery & Archive (Scrinium)', W * 0.34, D / 2 - frontD / 2, W * 0.32, frontD, 'front'),
      mk('aula_regia', 'aula-regia', 'Grand Audience Hall (Aula Regia)', 0, -D / 2 + rearD + midD / 2, W, midD, 'front', 2.4),
      mk('triclinium', 'cenatio', 'State Banqueting Hall (Triclinium)', -W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
      mk('peristyle', 'peristylium', 'Palace Garden Court (Peristylium)', W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
    ]
    return finish(specs, true)
  }

  if (['mill', 'factory'].includes(siteType)) {
    const frontD = D * 0.6, rearD = D - frontD
    const specs: RoomSpec[] = [
      mk('pistrinum', 'mola', 'Millstone & Workshop Hall (Mola)', 0, D / 2 - frontD / 2, W, frontD, 'front', 2.0),
      mk('store', 'horreum-farinae', 'Flour & Grain Store (Cella Farinae)', -W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
      mk('cenaculum', 'taberna-molitoris', "Miller's Quarters (Cenaculum)", W * 0.25, -D / 2 + rearD / 2, W * 0.5, rearD, 'front'),
    ]
    return finish(specs, false)
  }

  if (['tomb', 'mausoleum', 'pyramid'].includes(siteType)) {
    const frontD = D * 0.35, rearD = D - frontD
    const specs: RoomSpec[] = [
      mk('vestibulum', 'vestibulum-sepulcri', 'Memorial Forecourt (Vestibulum)', 0, D / 2 - frontD / 2, W, frontD, 'front', 1.6),
      mk('columbarium', 'columbarium', 'Urn Niche Chamber (Columbarium)', 0, -D / 2 + rearD / 2, W, rearD, 'front', 1.4),
    ]
    return finish(specs, true)
  }

  if (['fountain', 'nymphaeum', 'aqueduct', 'bridge'].includes(siteType)) {
    const frontD = D * 0.55, rearD = D - frontD
    const specs: RoomSpec[] = [
      mk('castellum_aquae', 'castellum-aquae', 'Water Settling Basin (Castellum Aquae)', 0, D / 2 - frontD / 2, W, frontD, 'front', 2.0),
      mk('porticus', 'porticus-aquae', 'Public Basin & Portico (Lacus)', 0, -D / 2 + rearD / 2, W, rearD, 'front', 2.0),
    ]
    return finish(specs, true)
  }

  if (siteType === 'hospital') {
    const frontD = D * 0.5, rearD = D - frontD
    const specs: RoomSpec[] = [
      mk('valetudinarium', 'valetudinarium-w', 'Patient Ward (Valetudinarium)', -W * 0.25, D / 2 - frontD / 2, W * 0.5, frontD, 'front'),
      mk('valetudinarium', 'valetudinarium-e', 'Convalescent Ward (Valetudinarium)', W * 0.25, D / 2 - frontD / 2, W * 0.5, frontD, 'front'),
      mk('store', 'apotheca-medica', 'Herbal Dispensary (Apotheca)', 0, -D / 2 + rearD / 2, W, rearD, 'front'),
    ]
    return finish(specs, true)
  }

  // Remaining civic/honorific/residential landmark types (insula, house, hut, arch, column, statue, obelisk, station, ruins, building, monument, stairs)
  const frontD = D * 0.58, rearD = D - frontD
  const specs: RoomSpec[] = [
    mk('porticus', 'porticus-monumenti', 'Public Precinct & Gallery (Porticus)', 0, D / 2 - frontD / 2, W, frontD, 'front', 2.0),
    mk('schola', 'cella-custodis', 'Keeper & Custodian Hall (Schola)', 0, -D / 2 + rearD / 2, W, rearD, 'front', 1.5),
  ]
  return finish(specs, true)
}

function floorHeight(culture: Culture): number {
  return Math.max(2.7, Math.min(4.2, paletteFor(culture).floorHeight))
}

function safeGround(heightAt: (x: number, z: number) => number, center: V2): number {
  const y = heightAt(center[0], center[1])
  return Number.isFinite(y) ? y : 0
}

/** Sample center, 4 corners, and 4 edge midpoints of a rotated lot so sloped hills never poke through floor 0. */
function footprintGround(
  heightAt: (x: number, z: number) => number,
  center: V2,
  w: number,
  d: number,
  rot: number,
): { floorY: number; minY: number } {
  const cy = safeGround(heightAt, center)
  let maxY = cy
  let minY = cy
  const cs = Math.cos(rot), sn = Math.sin(rot)
  const hw = w * 0.48, hd = d * 0.48
  for (const su of [-1, 0, 1]) {
    for (const sv of [-1, 0, 1]) {
      if (su === 0 && sv === 0) continue
      const u = su * hw, v = sv * hd
      const y = heightAt(center[0] + u * cs - v * sn, center[1] + u * sn + v * cs)
      if (!Number.isFinite(y)) continue
      if (y > maxY) maxY = y
      if (y < minY) minY = y
    }
  }
  const floorY = Math.min(cy + 2.2, maxY > cy + 0.04 ? maxY + 0.08 : cy)
  return { floorY, minY }
}

function emptyInterior(key: string, ids: { lot?: number; siteId?: string }): RomanInterior {
  return { key, ...ids, center: [0, 0], w: 0, d: 0, rot: 0, floors: [] }
}

export function buildLotInterior(city: GeneratedCity, index: number, heightAt: (x: number, z: number) => number, emitGeometry = true, year?: number): RomanInterior {
  if (!Number.isInteger(index) || index < 0 || index >= city.lots.name.length) return emptyInterior(`lot:${index}`, { lot: index })
  const f = city.lots.f, o = index * 8
  const center: V2 = [f[o], f[o + 1]], rot = f[o + 2], w = f[o + 3], d = f[o + 4]
  const from = f[o + 5], to = f[o + 6], count = Math.max(0, Math.round(f[o + 7]))
  if (![...center, rot, w, d, from, to].every(Number.isFinite) || w <= 0 || d <= 0 || count < 1) return { ...emptyInterior(`lot:${index}`, { lot: index }), center, w, d, rot }
  const activeYear = year ?? Math.round((city.window[0] + city.window[1]) / 2)
  const di = city.lots.district[index], district = city.districts[di], culture = district?.culture ?? city.era.culture
  const use = district?.use ?? 'residential', wealth = district?.wealth ?? 0.35
  const { floorY: ground, minY: minGround } = footprintGround(heightAt, center, w, d, rot)
  const life: Life = { begun: from - 2, from, to }
  const fh = floorHeight(culture), rng = makeRng(seedOf(city.era.id, 'roman-interior-lot', index, center[0], center[1], from))
  const isHut = culture === 'prehistoric'
  const wealthy = !isHut && wealth >= 0.62 && count <= 2 && w >= 12 && d >= 12
  const baseTrade = city.lots.trade[index] ?? ''
  const shopEvo = evolveLotShopRoom(baseTrade, use, culture, index, from, to, activeYear)
  const dwellingGround = !baseTrade && count === 1
  const rearEvo = evolveDomesticRoom(
    dwellingGround ? 'cenaculum' : 'store',
    dwellingGround ? 'cenaculum' : 'cella',
    dwellingGround ? 'Living & Sleeping Room (Cenaculum)' : 'Back Store & Prep Room (Cella)',
    0, false, index, from, to, activeYear, culture,
  )
  const floors: InteriorFloor[] = []
  for (let indexFloor = 0; indexFloor < count; indexFloor++) {
    const out: Solid[] = [], b = new SolidBrush(center, rot, ground, life, out, emitGeometry), y = ground + indexFloor * fh
    const W = Math.max(2.8, w - 0.56), D = Math.max(3.2, d - 0.56)
    const rooms = isHut
      ? buildHutFloor(b, rng, W, D, y, fh, from, to)
      : indexFloor === 0
        ? wealthy
          ? buildDomusGround(b, rng, W, D, y, fh, count > 1, index, from, to, activeYear, culture)
          : buildShopFloor(b, rng, W, D, y, fh, count > 1, dwellingGround, shopEvo, rearEvo, culture, activeYear)
        : buildUpperFloor(b, rng, W, D, y, fh, indexFloor === count - 1, wealthy, indexFloor, index, from, to, activeYear, culture)
    // Add solid masonry foundation plinth under floor 0 on sloped lots so downhill edges never float above terrain
    if (indexFloor === 0 && emitGeometry && ground - minGround > 0.08 && rooms.length > 0) {
      const skirtH = Math.min(3.5, (ground - minGround) + 0.45)
      const [sx, sz] = b.at(0, 0)
      rooms[0].solids.unshift({
        t: 'box', x: sx, y: ground - skirtH, z: sz, w: W + 0.36, d: D + 0.36, h: skirtH + 0.02, rot,
        c: C.stone, surf: STONE, life, g: minGround - 0.4, detail: true,
      })
    }
    floors.push({ index: indexFloor, y, rooms })
  }
  const title = city.lots.name[index] || (
    isHut ? `Hilltop Hut #${index}`
      : culture === 'medieval'
        ? (count >= 4 ? `Medieval Tower House #${index}` : `Medieval House #${index}`)
        : wealthy ? `Patrician Domus #${index}` : count >= 3 ? `Roman Insula #${index}` : `Taberna & Dwelling #${index}`
  )
  return {
    key: `lot:${index}`, title,
    buildingKind: isHut ? 'hut' : culture === 'medieval' ? (count >= 4 ? 'tower_house' : 'house') : wealthy ? 'domus' : count >= 3 ? 'insula' : 'taberna',
    year: activeYear, lot: index, center, w, d, rot, floors,
  }
}

export function buildSiteInterior(city: GeneratedCity, siteId: string, heightAt: (x: number, z: number) => number, emitGeometry = true, year?: number): RomanInterior {
  const site = city.sites.find(s => s.id === siteId)
  if (!site) return emptyInterior(`site:${siteId}`, { siteId })
  const activeYear = year ?? Math.round((city.window[0] + city.window[1]) / 2)
  const center: V2 = [site.x, site.z]
  const W = Math.max(6, Math.min(48, site.L - 0.8)), D = Math.max(8, Math.min(44, site.W - 0.8))
  const { floorY: ground, minY: minGround } = footprintGround(heightAt, center, W, D, site.rot)
  const life: Life = { begun: site.from, from: site.built, to: site.ruin ?? site.to }
  const rng = makeRng(seedOf(city.era.id, 'roman-interior-site', site.id, site.x, site.z, site.built))
  const out: Solid[] = [], b = new SolidBrush(center, site.rot, ground, life, out, emitGeometry)
  const baths = ['baths', 'thermae', 'gymnasium'].includes(site.type)
  const fh = floorHeight(site.culture)
  const rooms = baths
    ? buildBaths(b, rng, W, D, ground, Math.min(6.4, Math.max(4.8, fh * 1.45)), site.type === 'gymnasium', site.from < -50, site.built, site.to, activeYear)
    : buildMonumentPlan(b, rng, site.type, W, D, ground, Math.min(5.8, Math.max(3.6, fh * 1.25)), site.built, site.to, activeYear, site.name, site.culture)
  if (emitGeometry && ground - minGround > 0.08 && rooms.length > 0) {
    const skirtH = Math.min(3.5, (ground - minGround) + 0.45)
    const [sx, sz] = b.at(0, 0)
    rooms[0].solids.unshift({
      t: 'box', x: sx, y: ground - skirtH, z: sz, w: W + 0.5, d: D + 0.5, h: skirtH + 0.02, rot: site.rot,
      c: C.stone, surf: STONE, life, g: minGround - 0.4, detail: true,
    })
  }
  return {
    key: `site:${site.id}`, title: site.name, buildingKind: site.type, year: activeYear,
    siteId: site.id, center, w: site.L, d: site.W, rot: site.rot, floors: [{ index: 0, y: ground, rooms }],
  }
}

const ACTIVITY_ROOM_KINDS: Record<InteriorActivity, Set<string>> = {
  home: new Set(['cenaculum', 'cubiculum', 'triclinium', 'tablinum', 'atrium', 'culina', 'oratorium', 'hut_hearth', 'hut_storage']),
  work: new Set(['pistrinum', 'thermopolium', 'fullonica', 'faber', 'figulus', 'librarius', 'argentarius', 'market', 'taberna', 'schola', 'store', 'culina', 'tablinum', 'praefurnium', 'horreum_vault', 'crepido', 'statio', 'navalia', 'scriptorium', 'tabularium', 'mensa_ponderaria', 'principia', 'valetudinarium', 'diaconicon', 'hut_hearth', 'hut_storage']),
  gym: new Set(['palaestra', 'apodyterium', 'tepidarium', 'caldarium', 'frigidarium', 'peristyle']),
  market: new Set(['market', 'tholus', 'mensa_ponderaria', 'taberna', 'thermopolium', 'pistrinum', 'argentarius', 'librarius', 'porticus']),
  leisure: new Set(['palaestra', 'apodyterium', 'tepidarium', 'caldarium', 'frigidarium', 'cavea', 'arena_orchestra', 'ambulacrum', 'porticus', 'exedra', 'aula_lectoria', 'thermopolium', 'peristyle', 'area_fori']),
  worship: new Set(['cella_templi', 'pronaos', 'navis', 'presbyterium', 'narthex', 'baptisterium', 'oratorium', 'atrium', 'columbarium']),
  civic: new Set(['navis', 'tribunal', 'area_fori', 'rostra', 'aula_regia', 'tabularium', 'porticus', 'schola', 'atrium', 'tablinum']),
  school: new Set(['aula_lectoria', 'exedra', 'scriptorium', 'armaria', 'porticus', 'tablinum', 'schola']),
  meal: new Set(['thermopolium', 'triclinium', 'cenaculum', 'culina', 'ambulacrum', 'taberna', 'hut_hearth']),
  patrol: new Set(['principia', 'contubernium', 'armamentarium', 'custodia', 'crepido', 'porticus']),
  freight: new Set(['horreum_vault', 'cortile', 'crepido', 'statio', 'store', 'pistrinum', 'market', 'taberna', 'hut_storage']),
}

export function interiorDestination(
  interior: RomanInterior,
  activity: InteriorActivity,
  seed: number,
  preferredRoomKind?: string,
): InteriorDestination {
  const rng = makeRng(seedOf(interior.key, activity, preferredRoomKind ?? '', seed))
  const allNonStairs = interior.floors.flatMap(floor => floor.rooms.filter(room => room.kind !== 'stairs').map(room => ({ floor, room })))
  let candidates = preferredRoomKind
    ? allNonStairs.filter(c => c.room.kind === preferredRoomKind)
    : []
  if (!candidates.length) {
    const wanted = ACTIVITY_ROOM_KINDS[activity] ?? ACTIVITY_ROOM_KINDS.work
    candidates = allNonStairs.filter(c => wanted.has(c.room.kind))
  }
  if (activity === 'home' && !preferredRoomKind) {
    const bedrooms = candidates.filter(c => c.room.kind === 'cenaculum' || c.room.kind === 'cubiculum')
    if (bedrooms.length) candidates = bedrooms
  } else if (activity === 'work' && !preferredRoomKind) {
    const workshops = candidates.filter(c => !['store', 'culina', 'tablinum'].includes(c.room.kind))
    if (workshops.length) candidates = workshops
  } else if (activity === 'gym' && !preferredRoomKind) {
    const exercise = candidates.filter(c => ['palaestra', 'caldarium', 'frigidarium', 'tepidarium', 'apodyterium'].includes(c.room.kind))
    if (exercise.length) candidates = exercise
  }
  if (!candidates.length) {
    const nonStore = allNonStairs.filter(c => c.room.kind !== 'store')
    candidates = nonStore.length ? nonStore : allNonStairs
  }
  const ids = {
    buildingKey: interior.key,
    ...(interior.lot !== undefined ? { lot: interior.lot } : {}),
    ...(interior.siteId !== undefined ? { siteId: interior.siteId } : {}),
  }
  if (!candidates.length) {
    return { ...ids, floor: 0, roomId: 'f0:main', room: 'main', roomShown: 'Main Hall', roomKind: 'taberna', purpose: 'Interior space', x: interior.center[0], y: 0, z: interior.center[1] }
  }
  const { floor, room } = rng.pick(candidates)
  const poolRoom = ['atrium', 'peristyle', 'caldarium', 'frigidarium', 'tholus', 'baptisterium', 'castellum_aquae'].includes(room.kind)
  const du = rng.range(-1, 1) * Math.min(0.65, room.w * 0.16)
  const dv = Math.min(room.d * 0.28, poolRoom ? 1.45 : 0.95) * (rng.chance(0.5) ? 1 : 0.55) + rng.range(-0.12, 0.12)
  const clampedU = Math.max(-room.w * 0.36, Math.min(room.w * 0.36, du))
  const clampedV = Math.max(-room.d * 0.36, Math.min(room.d * 0.36, dv))
  const c = Math.cos(interior.rot), s = Math.sin(interior.rot)
  return {
    ...ids,
    floor: floor.index,
    roomId: room.id,
    room: room.name,
    roomShown: room.nameShown,
    roomKind: room.kind,
    purpose: room.purpose,
    x: room.center[0] + clampedU * c - clampedV * s,
    y: floor.y + 0.15,
    z: room.center[1] + clampedU * s + clampedV * c,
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
    const solidBudget = bathFloor ? 900 : 650
    if (floorSolidCount > solidBudget) fail(`floor ${floor.index} exceeds its ${solidBudget}-solid budget (${floorSolidCount})`)
    const roomNames = new Set<string>()
    for (const room of floor.rooms) {
      const label = `floor ${floor.index} room ${room.name || '<unnamed>'}`
      if (!room.id) fail(`${label} has no id`)
      if (!room.name) fail(`${label} has no name`)
      if (!room.nameShown) fail(`${label} has no display label`)
      if (!room.purpose) fail(`${label} has no purpose`)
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
  for (const activity of ['home', 'work', 'gym', 'market', 'leisure', 'worship', 'civic'] as const) {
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
