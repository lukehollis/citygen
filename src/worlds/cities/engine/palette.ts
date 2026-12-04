// What a culture's city and people look like: building colors and shapes, street and ground colors,
// lot sizes, and how each kind of person dresses.
import type { Culture, PopulationRole } from './types'

export type Garment =
  | 'toga' | 'tunic' | 'long_tunic' | 'robe' | 'dress' | 'armor' | 'kilt' | 'loincloth' | 'coat'
  | 'suit' | 'jumpsuit'
export type Headwear = 'none' | 'helmet' | 'veil' | 'hat' | 'cap' | 'turban' | 'hood' | 'crown' | 'headdress'
export type Carry = 'none' | 'shield' | 'spear' | 'basket' | 'staff' | 'jar' | 'bag' | 'scroll'

export interface RoleLook {
  garment: Garment
  colors: string[]
  trim?: string
  head?: Headwear
  carry?: Carry
  scale?: number
  /** places this kind of person goes during the day */
  haunts?: string[]
  /** walks the walls and gates instead of the streets */
  patrol?: boolean
}

export interface Palette {
  walls: string[]
  roofs: string[]
  /** share of houses with flat roofs (the rest are gabled or hipped) */
  flatRoofs: number
  domes?: number
  stone: string
  marble: string
  accent: string[]
  grass: string
  dirt: string
  field: string
  sand: string
  water: string
  streetMajor: string
  streetMinor: string
  plaza: string
  floorHeight: number
  floors: [number, number]
  frontage: [number, number]
  depth: [number, number]
  streetSpacing: number
  pattern: 'grid' | 'organic'
  trees: string[]
  skin: string[]
  hair: string[]
  roles: Record<string, RoleLook>
  defaultRoles: PopulationRole[]
}

const EARTH = ['#8a6a4a', '#7a5c3e', '#9a7b55', '#6e5a44', '#a08463']
const PUBLIC = ['forum', 'plaza', 'market', 'temple', 'baths', 'basilica', 'harbor', 'church', 'mosque', 'station']

const roman: Palette = {
  walls: ['#f0e2ce', '#e8d0ae', '#ebd8be', '#dfc29c', '#e6c6a2', '#d9b28c', '#eedec8', '#dfb992'],
  // quiet Mediterranean clay patchwork: sun-bleached buff, dusty rose-ochre, faded sienna, and weathered terracotta
  roofs: ['#b8714f', '#c28862', '#aa6348', '#b58464', '#9e5d45', '#c89b74'],
  flatRoofs: 0.15,
  stone: '#d7cdbb', marble: '#f3efe7', accent: ['#a8432f', '#c9a227', '#2f5f8f'],
  grass: '#8a9a4e', dirt: '#d6c6a4', field: '#d0bc72', sand: '#e6d6ae', water: '#4a8fa8',
  streetMajor: '#8f8a80', streetMinor: '#dccdac', plaza: '#e3dccd',
  floorHeight: 3.4, floors: [2, 5], frontage: [7, 14], depth: [10, 20], streetSpacing: 48, pattern: 'organic',
  trees: ['#4f6b33', '#5d7a3a', '#3f5a2c'],
  skin: ['#e0b48c', '#c99872', '#b07d58', '#d8a77f', '#8d5e3c'],
  hair: ['#2a1d14', '#3b2a1c', '#5a3d25', '#1b1410', '#8a6a4a'],
  roles: {
    senator: { garment: 'toga', colors: ['#f4f0e6'], trim: '#6b2a6b', haunts: ['forum', 'basilica', 'temple', 'baths'] },
    citizen: { garment: 'toga', colors: ['#ece6d6', '#e6dfcc'], haunts: ['forum', 'baths', 'market', 'temple', 'theater', 'amphitheater', 'circus'] },
    plebeian: { garment: 'tunic', colors: ['#a0522d', '#8b7d6b', '#6b8e23', '#b8860b', '#7f6a4f', '#9c6b4f'], haunts: ['market', 'baths', 'forum', 'circus', 'amphitheater'] },
    woman: { garment: 'dress', colors: ['#c4572c', '#5f7f9f', '#9b6a9b', '#d8b45a', '#7f9f5f', '#e8dccb'], head: 'veil', haunts: ['market', 'temple', 'baths', 'forum'] },
    merchant: { garment: 'long_tunic', colors: ['#2f5f8f', '#8f2f2f', '#5f4f8f'], carry: 'bag', haunts: ['market', 'harbor', 'forum', 'warehouse'] },
    slave: { garment: 'tunic', colors: ['#8a7356', '#7a6650', '#9a8668'], carry: 'basket', haunts: ['market', 'warehouse', 'harbor', 'baths'] },
    legionary: { garment: 'armor', colors: ['#a3262a'], trim: '#9aa0a6', head: 'helmet', carry: 'shield', patrol: true },
    priest: { garment: 'robe', colors: ['#f6f2ea'], head: 'veil', haunts: ['temple'] },
    child: { garment: 'tunic', colors: ['#e8dccb', '#c4572c', '#5f7f9f'], scale: 0.62, haunts: ['forum', 'market'] },
  },
  defaultRoles: [
    { role: 'plebeian', share: 0.305 }, { role: 'woman', share: 0.24 }, { role: 'citizen', share: 0.1 },
    { role: 'slave', share: 0.14 }, { role: 'merchant', share: 0.06 }, { role: 'child', share: 0.08 },
    { role: 'legionary', share: 0.045 }, { role: 'senator', share: 0.015 }, { role: 'priest', share: 0.015 },
  ],
}

const greek: Palette = {
  ...roman,
  walls: ['#f3eee4', '#eee6d6', '#f2e8d8', '#e9dcc4', '#f5f1e8'],
  roofs: ['#c96a3e', '#bf6038', '#d07646'],
  flatRoofs: 0.25,
  streetSpacing: 42, pattern: 'grid', floors: [1, 2],
  roles: {
    citizen: { garment: 'robe', colors: ['#f2ece0', '#e8dcc4', '#c9b48a'], haunts: ['forum', 'stoa', 'temple', 'theater', 'stadium'] },
    woman: { garment: 'dress', colors: ['#c4572c', '#5f7f9f', '#e8dccb', '#9b6a9b'], head: 'veil', haunts: ['market', 'temple'] },
    craftsman: { garment: 'tunic', colors: ['#8b7d6b', '#a0522d', '#6b6b4f'], haunts: ['market', 'forum'] },
    slave: { garment: 'tunic', colors: ['#8a7356', '#7a6650'], carry: 'jar', haunts: ['market', 'harbor'] },
    hoplite: { garment: 'armor', colors: ['#7a2a1a'], trim: '#c9a227', head: 'helmet', carry: 'shield', patrol: true },
    philosopher: { garment: 'robe', colors: ['#d9cfb8'], carry: 'scroll', haunts: ['stoa', 'forum', 'library'] },
    priest: { garment: 'robe', colors: ['#f6f2ea'], head: 'crown', haunts: ['temple'] },
    child: { garment: 'tunic', colors: ['#e8dccb', '#5f7f9f'], scale: 0.62, haunts: ['forum', 'market'] },
  },
  defaultRoles: [
    { role: 'citizen', share: 0.22 }, { role: 'woman', share: 0.25 }, { role: 'craftsman', share: 0.2 },
    { role: 'slave', share: 0.18 }, { role: 'child', share: 0.08 }, { role: 'hoplite', share: 0.04 },
    { role: 'philosopher', share: 0.015 }, { role: 'priest', share: 0.015 },
  ],
}

const egyptian: Palette = {
  ...roman,
  walls: ['#d8c39a', '#cdb486', '#e2cfa4', '#c2a77a', '#d1b98c'],
  roofs: ['#c2a77a', '#b89c6e'],
  flatRoofs: 1,
  stone: '#d6c49b', marble: '#e9dcbc', accent: ['#2f6f8f', '#c9a227', '#a33a2a'],
  grass: '#7f9a4a', dirt: '#c9ae7c', field: '#9bab52', sand: '#e3cf98',
  streetMajor: '#bda57a', streetMinor: '#c9b088', plaza: '#e1d2ab',
  floors: [1, 3], frontage: [6, 12], depth: [8, 16], streetSpacing: 40,
  trees: ['#4f7a33', '#5d8a3a'],
  skin: ['#b07d58', '#8d5e3c', '#9c6a45', '#7a4f32'],
  hair: ['#1b1410', '#2a1d14'],
  roles: {
    farmer: { garment: 'kilt', colors: ['#f2ece0'], carry: 'basket', haunts: ['market', 'harbor'] },
    scribe: { garment: 'kilt', colors: ['#f6f2ea'], carry: 'scroll', haunts: ['temple', 'palace', 'market'] },
    woman: { garment: 'dress', colors: ['#f2ece0', '#e8dcc4'], haunts: ['market', 'temple'] },
    priest: { garment: 'robe', colors: ['#f6f2ea'], haunts: ['temple'] },
    soldier: { garment: 'kilt', colors: ['#efe6cf'], head: 'headdress', carry: 'spear', patrol: true },
    worker: { garment: 'loincloth', colors: ['#efe6cf'], carry: 'jar', haunts: ['harbor', 'warehouse', 'market'] },
    noble: { garment: 'robe', colors: ['#fbf8f0'], trim: '#c9a227', head: 'headdress', haunts: ['temple', 'palace'] },
    child: { garment: 'loincloth', colors: ['#efe6cf'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'farmer', share: 0.3 }, { role: 'woman', share: 0.25 }, { role: 'worker', share: 0.18 },
    { role: 'scribe', share: 0.05 }, { role: 'child', share: 0.1 }, { role: 'soldier', share: 0.05 },
    { role: 'priest', share: 0.04 }, { role: 'noble', share: 0.03 },
  ],
}

const mesopotamian: Palette = {
  ...egyptian,
  walls: ['#c9a876', '#bf9b68', '#d4b585', '#b38d5c'], roofs: ['#b38d5c'], flatRoofs: 1,
  roles: {
    citizen: { garment: 'robe', colors: ['#e8dcc4', '#c9b48a', '#8b5a3a', '#5f6f8f'], haunts: ['market', 'temple'] },
    woman: { garment: 'dress', colors: ['#8f2f2f', '#2f5f8f', '#e8dcc4', '#9b6a2a'], head: 'veil', haunts: ['market', 'temple'] },
    priest: { garment: 'robe', colors: ['#f2ece0'], head: 'cap', haunts: ['temple', 'ziggurat'] },
    soldier: { garment: 'armor', colors: ['#8a6a3a'], trim: '#5a5f66', head: 'helmet', carry: 'spear', patrol: true },
    scribe: { garment: 'robe', colors: ['#d9cfb8'], carry: 'scroll', haunts: ['palace', 'temple'] },
    noble: { garment: 'robe', colors: ['#6b2a6b', '#2f3f6f'], trim: '#c9a227', head: 'cap', haunts: ['palace', 'temple'] },
    child: { garment: 'tunic', colors: ['#e8dcc4', '#c9b48a'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'citizen', share: 0.4 }, { role: 'woman', share: 0.3 }, { role: 'scribe', share: 0.04 }, { role: 'priest', share: 0.04 },
    { role: 'soldier', share: 0.06 }, { role: 'noble', share: 0.03 }, { role: 'child', share: 0.13 },
  ],
}

const medieval: Palette = {
  ...roman,
  walls: ['#e8dcc4', '#d9c8a6', '#cbb894', '#b9a27f', '#efe5d0', '#c9b08a'],
  // red and brown tile, stone slate and thatch-brown, light enough to keep their courses in shade
  roofs: ['#a4533a', '#8e5a42', '#b0603f', '#6f7076', '#97503a'],
  flatRoofs: 0,
  stone: '#a59d8e', marble: '#d6d0c4', accent: ['#2f4f8f', '#8f2f2f', '#c9a227'],
  grass: '#7a9a4a', dirt: '#8f7a5a', field: '#b8a85a',
  streetMajor: '#8a8478', streetMinor: '#8f7a5a', plaza: '#bdb4a4',
  floors: [2, 4], frontage: [5, 9], depth: [8, 14], streetSpacing: 36, pattern: 'organic',
  roles: {
    peasant: { garment: 'tunic', colors: ['#6b5a3a', '#7f6a4f', '#5a6b3a', '#8b7d6b'], carry: 'basket', haunts: ['market', 'church'] },
    woman: { garment: 'dress', colors: ['#5f4f8f', '#8f2f2f', '#2f5f4f', '#a08463', '#e8dccb'], head: 'veil', haunts: ['market', 'church'] },
    merchant: { garment: 'coat', colors: ['#2f4f8f', '#8f2f2f', '#4f2f5f'], head: 'hat', carry: 'bag', haunts: ['market', 'harbor', 'warehouse'] },
    monk: { garment: 'robe', colors: ['#4a3a2a', '#2a2a2a', '#d9cfb8'], head: 'hood', haunts: ['church', 'cathedral'] },
    guard: { garment: 'armor', colors: ['#5a5f66'], trim: '#8f2f2f', head: 'helmet', carry: 'spear', patrol: true },
    noble: { garment: 'coat', colors: ['#6b2a6b', '#8f2f2f'], trim: '#c9a227', head: 'hat', haunts: ['castle', 'cathedral', 'market'] },
    child: { garment: 'tunic', colors: ['#7f6a4f', '#5a6b3a'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'peasant', share: 0.38 }, { role: 'woman', share: 0.27 }, { role: 'merchant', share: 0.1 },
    { role: 'child', share: 0.12 }, { role: 'monk', share: 0.04 }, { role: 'guard', share: 0.06 }, { role: 'noble', share: 0.03 },
  ],
}

const islamic: Palette = {
  ...medieval,
  walls: ['#e9dcc0', '#dcc9a3', '#efe6d2', '#d2bb8f', '#f2ece0'],
  roofs: ['#d2bb8f'], flatRoofs: 0.9, domes: 0.05,
  accent: ['#2f7f8f', '#2f4f8f', '#c9a227'],
  roles: {
    citizen: { garment: 'robe', colors: ['#f2ece0', '#d9cfb8', '#5f7f9f'], head: 'turban', haunts: ['mosque', 'market'] },
    woman: { garment: 'dress', colors: ['#2a2a2a', '#5f4f8f', '#e8dccb'], head: 'veil', haunts: ['market'] },
    merchant: { garment: 'robe', colors: ['#8f2f2f', '#2f5f8f'], head: 'turban', carry: 'bag', haunts: ['market', 'harbor'] },
    scholar: { garment: 'robe', colors: ['#2f3f3f', '#f2ece0'], head: 'turban', carry: 'scroll', haunts: ['mosque', 'school', 'library'] },
    guard: { garment: 'armor', colors: ['#5a5f66'], head: 'helmet', carry: 'spear', patrol: true },
    child: { garment: 'tunic', colors: ['#e8dccb'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'citizen', share: 0.38 }, { role: 'woman', share: 0.3 }, { role: 'merchant', share: 0.11 }, { role: 'scholar', share: 0.03 },
    { role: 'child', share: 0.13 }, { role: 'guard', share: 0.05 },
  ],
}

const eastAsian: Palette = {
  ...medieval,
  walls: ['#e8dcc4', '#d9c8a6', '#c9a27f', '#efe5d0', '#a33a2a'],
  // (grey tile, a light warm grey: darker or cooler greys are pulled to navy-black by the Apollo grade and the tile shading)
  roofs: ['#928d84', '#88857e', '#9d978c', '#83847e'],
  // courtyard compounds rather than narrow street houses: halls round a court on lots of some 16-26 m by 18-28 m (the
  // excavated Tang compounds of Chang'an's wards and the later siheyuan)
  flatRoofs: 0, floors: [1, 2], frontage: [16, 26], depth: [18, 28], streetSpacing: 60, pattern: 'grid',
  roles: {
    commoner: { garment: 'robe', colors: ['#5f6b7a', '#7a6b5a', '#3f4f5f', '#8b7d6b'], head: 'cap', haunts: ['market', 'temple'] },
    woman: { garment: 'dress', colors: ['#8f2f2f', '#2f5f8f', '#c9a227', '#5f8f5f'], haunts: ['market', 'temple'] },
    official: { garment: 'robe', colors: ['#2f3f6f', '#6b2a2a'], head: 'hat', haunts: ['palace', 'temple'] },
    monk: { garment: 'robe', colors: ['#c98f2f', '#8a5a2a'], haunts: ['temple', 'pagoda'] },
    soldier: { garment: 'armor', colors: ['#3f3f3f'], trim: '#8f2f2f', head: 'helmet', carry: 'spear', patrol: true },
    merchant: { garment: 'robe', colors: ['#2f5f8f', '#6b4a2a'], head: 'cap', carry: 'bag', haunts: ['market'] },
    child: { garment: 'robe', colors: ['#8b7d6b'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'commoner', share: 0.38 }, { role: 'woman', share: 0.3 }, { role: 'official', share: 0.05 }, { role: 'merchant', share: 0.06 },
    { role: 'monk', share: 0.04 }, { role: 'soldier', share: 0.05 }, { role: 'child', share: 0.12 },
  ],
}

const mesoamerican: Palette = {
  ...egyptian,
  walls: ['#e8e0cc', '#d9cfb8', '#efe9da', '#c9b896'],
  roofs: ['#b8a272', '#a8925f'],
  flatRoofs: 0.7,
  stone: '#d9d2c2', marble: '#efe9dc', accent: ['#a33a2a', '#2f7f6f', '#c9a227'],
  grass: '#6f9a4a', field: '#9bab52', water: '#3f8f9f',
  roles: {
    commoner: { garment: 'loincloth', colors: ['#efe6cf', '#d9cfb8'], carry: 'basket', haunts: ['market', 'plaza'] },
    woman: { garment: 'dress', colors: ['#efe6cf', '#c4572c', '#2f7f6f'], haunts: ['market'] },
    noble: { garment: 'robe', colors: ['#2f7f6f', '#a33a2a'], trim: '#c9a227', head: 'headdress', haunts: ['palace', 'temple', 'plaza'] },
    priest: { garment: 'robe', colors: ['#2a2a2a', '#7a2a1a'], head: 'headdress', haunts: ['temple', 'step_pyramid'] },
    warrior: { garment: 'armor', colors: ['#efe6cf'], trim: '#a33a2a', head: 'headdress', carry: 'shield', patrol: true },
    child: { garment: 'loincloth', colors: ['#efe6cf'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'commoner', share: 0.4 }, { role: 'woman', share: 0.3 }, { role: 'warrior', share: 0.08 },
    { role: 'noble', share: 0.05 }, { role: 'priest', share: 0.04 }, { role: 'child', share: 0.13 },
  ],
}

const earlyModern: Palette = {
  ...medieval,
  walls: ['#e8dcc4', '#d9a77f', '#c9b08a', '#efe5d0', '#b8735a', '#d6c6a0', '#9fb0b8'],
  roofs: ['#a4533a', '#6a7280', '#b0603f', '#767a80'],
  // Georgian terraces drawn in segments of two or three houses (the facade keeps its bays and windows)
  floors: [3, 5], frontage: [6, 11], depth: [10, 16], streetSpacing: 70, pattern: 'grid',
  streetMajor: '#7d776d', streetMinor: '#8f8878',
  roles: {
    worker: { garment: 'coat', colors: ['#4f4a44', '#5f5a4f', '#3f4a5f'], head: 'cap', haunts: ['market', 'harbor', 'warehouse', 'station'] },
    woman: { garment: 'dress', colors: ['#2f3f5f', '#6b2a2a', '#4f5f4f', '#8b7d6b'], head: 'hat', haunts: ['market', 'church'] },
    gentleman: { garment: 'suit', colors: ['#1f2228', '#3a3328'], head: 'hat', haunts: ['plaza', 'station', 'church'] },
    lady: { garment: 'dress', colors: ['#6b2a4a', '#2f4f6f', '#8a6a3a'], head: 'hat', haunts: ['plaza', 'church', 'palace'] },
    clergy: { garment: 'robe', colors: ['#1f1f22', '#8f2f2f'], head: 'hat', haunts: ['church', 'cathedral'] },
    soldier: { garment: 'coat', colors: ['#8f2f2f', '#2f3f6f'], head: 'hat', carry: 'spear', patrol: true },
    child: { garment: 'tunic', colors: ['#5f5a4f'], scale: 0.62, haunts: ['market', 'plaza'] },
  },
  defaultRoles: [
    { role: 'worker', share: 0.38 }, { role: 'woman', share: 0.27 }, { role: 'gentleman', share: 0.08 }, { role: 'lady', share: 0.06 },
    { role: 'clergy', share: 0.03 }, { role: 'soldier', share: 0.04 }, { role: 'child', share: 0.14 },
  ],
}

// the nineteenth-century city: brick and stucco, slate and zinc roofs; frock coats, bustles, flat caps
const industrial: Palette = {
  ...earlyModern,
  walls: ['#9b4a35', '#8a3f2f', '#a8553a', '#e2d2b8', '#d6c6a0', '#b8735a', '#6b6660'], roofs: ['#5c626a', '#6a6660', '#747880'], flatRoofs: 0.4,
  // terraces and warehouses drawn in segments of several houses: the metropolis is far bigger than any scene
  frontage: [12, 22], depth: [10, 18],
  roles: {
    worker: { garment: 'coat', colors: ['#3f3a34', '#4f4a44', '#2f3a4f'], head: 'cap', haunts: ['factory', 'station', 'market', 'harbor'] },
    woman: { garment: 'dress', colors: ['#2f3f5f', '#4f2a2a', '#3f4f3f', '#6b5f4f'], head: 'hat', haunts: ['market', 'church'] },
    gentleman: { garment: 'suit', colors: ['#1a1c20', '#2e2a24'], head: 'hat', haunts: ['plaza', 'station', 'museum', 'palace'] },
    lady: { garment: 'dress', colors: ['#5f2a4f', '#2f4f6f', '#7a5a3a'], head: 'hat', haunts: ['plaza', 'museum', 'church'] },
    soldier: { garment: 'coat', colors: ['#2f3f5f', '#3f4a3a'], head: 'hat', carry: 'spear', patrol: true },
    child: { garment: 'coat', colors: ['#4f4a44'], scale: 0.62, haunts: ['market', 'plaza'] },
  },
  defaultRoles: [
    { role: 'worker', share: 0.42 }, { role: 'woman', share: 0.28 }, { role: 'gentleman', share: 0.08 }, { role: 'lady', share: 0.06 },
    { role: 'soldier', share: 0.03 }, { role: 'child', share: 0.13 },
  ],
}

const modern: Palette = {
  ...earlyModern,
  walls: ['#d8d4cc', '#c9c2b8', '#b8b2a8', '#e2ddd4', '#a8b4bf', '#9fa8a3', '#d9b48f', '#c98f62'],
  roofs: ['#6b6b70', '#5a5a5f', '#7a7a7f'],
  flatRoofs: 0.85,
  stone: '#bdb8ae', marble: '#e8e6e0', accent: ['#2f6f9f', '#d9a227', '#c43a3a'],
  grass: '#7fa35a', dirt: '#a08a6a', water: '#3f7fa8',
  streetMajor: '#4a4c50', streetMinor: '#5f6166', plaza: '#cfcac0',
  floors: [3, 12], frontage: [12, 30], depth: [14, 30], streetSpacing: 90, pattern: 'grid',
  roles: {
    commuter: { garment: 'suit', colors: ['#1f2228', '#2f3f5f', '#3a3a3a', '#5f5f66'], carry: 'bag', haunts: ['station', 'plaza', 'market'] },
    resident: { garment: 'coat', colors: ['#c43a3a', '#2f6f9f', '#d9a227', '#4f8f5f', '#e8e6e0', '#3a3a3a'], haunts: ['market', 'plaza', 'park'] },
    student: { garment: 'coat', colors: ['#5f4f8f', '#2f8f8f', '#d9a227'], carry: 'bag', haunts: ['library', 'plaza', 'station'] },
    child: { garment: 'coat', colors: ['#c43a3a', '#2f6f9f'], scale: 0.62, haunts: ['plaza', 'park'] },
  },
  defaultRoles: [
    { role: 'commuter', share: 0.35 }, { role: 'resident', share: 0.4 }, { role: 'student', share: 0.13 }, { role: 'child', share: 0.12 },
  ],
}

const future: Palette = {
  ...modern,
  walls: ['#e8eef2', '#cfd8e0', '#b8c6d4', '#f2f4f6', '#9fb8c8', '#d4e4e0'],
  roofs: ['#8fa8b8', '#6f8f9f'],
  flatRoofs: 1,
  accent: ['#3fd0c9', '#7f5fff', '#ff6fa8', '#ffd04f'],
  grass: '#6fb36a', streetMajor: '#3a4048', streetMinor: '#4f5660', plaza: '#e2e8ec',
  floors: [6, 40], frontage: [20, 40], depth: [20, 40], streetSpacing: 120,
  trees: ['#3f8f5a', '#4fa36a', '#2f7a5a'],
  roles: {
    citizen: { garment: 'jumpsuit', colors: ['#e8eef2', '#3fd0c9', '#7f5fff', '#2f3f5f'], haunts: ['plaza', 'station', 'park', 'market'] },
    engineer: { garment: 'jumpsuit', colors: ['#ffd04f', '#ff8f3f'], head: 'cap', carry: 'bag', haunts: ['station', 'warehouse'] },
    child: { garment: 'jumpsuit', colors: ['#ff6fa8', '#3fd0c9'], scale: 0.62, haunts: ['park', 'plaza'] },
  },
  defaultRoles: [{ role: 'citizen', share: 0.75 }, { role: 'engineer', share: 0.12 }, { role: 'child', share: 0.13 }],
}

const indian: Palette = {
  ...islamic,
  walls: ['#e8c9a0', '#d9a77f', '#efe0c4', '#c98f62', '#e2b48c'],
  roofs: ['#b5502f', '#a6462c'], flatRoofs: 0.7, domes: 0.03,
  roles: {
    citizen: { garment: 'robe', colors: ['#f2ece0', '#d9a227', '#c4572c'], head: 'turban', haunts: ['temple', 'market'] },
    woman: { garment: 'dress', colors: ['#c43a3a', '#d9a227', '#2f6f8f', '#8f2f6f'], head: 'veil', haunts: ['market', 'temple'] },
    merchant: { garment: 'robe', colors: ['#8f2f2f', '#2f5f8f'], head: 'turban', carry: 'bag', haunts: ['market', 'harbor'] },
    soldier: { garment: 'armor', colors: ['#7a5a3a'], head: 'turban', carry: 'spear', patrol: true },
    child: { garment: 'tunic', colors: ['#e8dccb'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'citizen', share: 0.4 }, { role: 'woman', share: 0.3 }, { role: 'merchant', share: 0.12 },
    { role: 'child', share: 0.13 }, { role: 'soldier', share: 0.05 },
  ],
}

// Iron Age and Bronze Age villages: warm lime-washed & ochre clay wattle-and-daub huts under bundled reed thatch
const prehistoric: Palette = {
  ...roman,
  walls: ['#d8c7a8', '#cbb48e', '#dfd0b4', '#c2aa84', '#cfb996'],
  roofs: ['#b69e6a', '#a8905c', '#c1aa76', '#9a8455', '#8f7b52'],
  flatRoofs: 0, floors: [1, 1], frontage: [5, 8], depth: [5, 8], streetSpacing: 60, pattern: 'organic',
  streetMajor: '#8f7a5a', streetMinor: '#8f7a5a', plaza: '#9a8a6a',
  roles: {
    farmer: { garment: 'tunic', colors: ['#8a6a4a', '#7a6650', '#9a8668', '#6b5a3a'], haunts: ['market', 'shrine'] },
    woman: { garment: 'dress', colors: ['#8a5a3a', '#6b5a3a', '#9a7a4a', '#5f6f4a'], head: 'veil', carry: 'jar', haunts: ['market', 'shrine'] },
    warrior: { garment: 'tunic', colors: ['#6b4a2a', '#5a5040'], carry: 'spear', patrol: true },
    elder: { garment: 'robe', colors: ['#8a7356', '#e8dccb'], carry: 'staff', haunts: ['shrine', 'altar'] },
    child: { garment: 'tunic', colors: ['#9a8668'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'farmer', share: 0.42 }, { role: 'woman', share: 0.32 }, { role: 'warrior', share: 0.08 },
    { role: 'elder', share: 0.04 }, { role: 'child', share: 0.14 },
  ],
}

// Constantinople's brick-and-stone banded walls, lead domes and tile roofs
const byzantine: Palette = {
  ...roman,
  walls: ['#c98f62', '#d9b48f', '#b8735a', '#e2c7a1', '#a8553a', '#efe0c4'],
  roofs: ['#9b4a30', '#a6462c', '#7d7f84'],
  domes: 0.04,
  roles: {
    citizen: { garment: 'long_tunic', colors: ['#e8dccb', '#5f7f9f', '#8b5a3a', '#7a6650'], haunts: ['forum', 'market', 'church', 'hippodrome'] },
    woman: { garment: 'dress', colors: ['#6b2a4a', '#2f5f8f', '#c9a227', '#e8dccb'], head: 'veil', haunts: ['market', 'church'] },
    merchant: { garment: 'long_tunic', colors: ['#8f2f2f', '#2f4f6f'], carry: 'bag', haunts: ['market', 'harbor', 'forum'] },
    priest: { garment: 'robe', colors: ['#1f1f22', '#f2ece0'], head: 'hood', haunts: ['church', 'cathedral', 'monastery'] },
    soldier: { garment: 'armor', colors: ['#7a5a3a'], trim: '#9aa0a6', head: 'helmet', carry: 'shield', patrol: true },
    noble: { garment: 'robe', colors: ['#5f2a6b', '#8f2f2f'], trim: '#c9a227', haunts: ['palace', 'church', 'hippodrome'] },
    child: { garment: 'tunic', colors: ['#e8dccb', '#8b5a3a'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'citizen', share: 0.38 }, { role: 'woman', share: 0.3 }, { role: 'merchant', share: 0.08 }, { role: 'priest', share: 0.05 },
    { role: 'soldier', share: 0.04 }, { role: 'noble', share: 0.02 }, { role: 'child', share: 0.13 },
  ],
}

// stone houses with flat roofs of the Levant
const levantine: Palette = {
  ...mesopotamian,
  walls: ['#e6d8b8', '#dccaa4', '#efe4cc', '#d2bf96', '#c9b48a'],
  roofs: ['#d2bf96'],
}

// Ottoman cities: whitewashed and painted timber houses, lead-domed mosques
const ottoman: Palette = {
  ...islamic,
  walls: ['#efe6d2', '#d9b48f', '#c98f62', '#e8dcc4', '#b8735a', '#d9c8a6'],
  // (the Turkish tile, a brownish red weathered dull: the old city's roofscape in the photographs of the 1850s)
  roofs: ['#a8583a', '#b5653f', '#9b5236', '#ad6a48'],
  flatRoofs: 0.1, domes: 0.03,
}

// Eastern Woodlands towns: bark longhouses and wigwams inside palisades, among fields of maize
const nativeAmerican: Palette = {
  ...mesoamerican,
  walls: ['#7a6248', '#8a7055', '#6b5640', '#947a5c'],
  roofs: ['#6b5640', '#7a6248', '#5f4c38'],
  flatRoofs: 0, floors: [1, 1], frontage: [6, 18], depth: [5, 7], streetSpacing: 70, pattern: 'organic',
  streetMajor: '#7a6a4a', streetMinor: '#7a6a4a', plaza: '#8a7a5a',
  roles: {
    hunter: { garment: 'loincloth', colors: ['#8a6a4a'], carry: 'spear', haunts: ['market'] },
    woman: { garment: 'dress', colors: ['#9a7a5a', '#8a6a4a'], carry: 'basket', haunts: ['market'] },
    farmer: { garment: 'loincloth', colors: ['#8a6a4a', '#7a5a3a'], carry: 'basket', haunts: ['market'] },
    elder: { garment: 'robe', colors: ['#6b4a2a', '#8a6a4a'], head: 'headdress', haunts: ['plaza'] },
    child: { garment: 'loincloth', colors: ['#8a6a4a'], scale: 0.62, haunts: ['market'] },
  },
  defaultRoles: [
    { role: 'hunter', share: 0.22 }, { role: 'farmer', share: 0.2 }, { role: 'woman', share: 0.36 },
    { role: 'elder', share: 0.06 }, { role: 'child', share: 0.16 },
  ],
}

export const PALETTES: Record<Culture, Palette> = {
  prehistoric, roman, greek, egyptian, mesopotamian, levantine, persian: mesopotamian, indian, east_asian: eastAsian,
  mesoamerican, andean: mesoamerican, native_american: nativeAmerican, byzantine, islamic, ottoman, medieval,
  renaissance: earlyModern, early_modern: earlyModern,
  industrial,
  modern, future,
}

export function paletteFor(culture: string | undefined): Palette {
  return PALETTES[(culture as Culture) ?? 'roman'] ?? roman
}

/** The look of a role, falling back to the culture's most common kind of person */
export function lookFor(p: Palette, role: string): RoleLook {
  return p.roles[role] ?? p.roles[p.defaultRoles[0]?.role] ?? { garment: 'tunic', colors: EARTH }
}

export { PUBLIC as PUBLIC_PLACES }
