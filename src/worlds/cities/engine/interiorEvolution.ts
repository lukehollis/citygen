// Historical purpose-evolution rules and room taxonomies for every Roman lot and monument.
// Every room carries a unique ID, Latin + English label, current-year purpose, and multi-century
// purposeHistory so scrubbing Rome's timeline transforms room usage, labels, and furnishings.
import { makeRng } from './rng'
import { seedOf, tradeIn } from './society'
import type { Culture } from './types'

export interface RoomEvolutionPhase {
  from: number
  to: number
  kind: string
  name: string
  nameShown: string
  purpose: string
}

export interface RoomEvolutionState {
  kind: string
  name: string
  nameShown: string
  purpose: string
  history: RoomEvolutionPhase[]
}

export function interiorEpochBucket(year: number): number {
  if (year < -509) return -600
  if (year < -133) return -250
  if (year < 30) return -40
  if (year < 212) return 117
  if (year < 313) return 260
  if (year < 391) return 350
  if (year < 476) return 430
  if (year < 537) return 505
  if (year < 1000) return 750
  if (year < 1420) return 1250
  if (year < 1600) return 1500
  if (year < 1870) return 1750
  return 1950
}

const SHOP_META: Record<string, { latin: string; label: string; purpose: string }> = {
  pistrinum: { latin: 'pistrinum', label: 'Bakery & Donkey-Mill (Pistrinum)', purpose: 'Milling grain in basalt hourglass mills and baking daily loaves in the brick furnus' },
  thermopolium: { latin: 'thermopolium', label: 'Hot-Food Bar & Tavern (Thermopolium)', purpose: 'Serving hot lentil stew, spiced wine, and warm bread from inset counter dolia' },
  fullonica: { latin: 'fullonica', label: 'Fullery & Cloth Press (Fullonica)', purpose: 'Scouring, treading, bleaching, and pressing woolen togas and tunics in stone vats' },
  tinctoria: { latin: 'officina tinctoria', label: 'Purple & Wool Dyeworks (Officina Tinctoria)', purpose: 'Boiling madder, saffron, woad, and murex dye cauldrons and hanging fresh dyed wool skeins' },
  vestiaria: { latin: 'taberna vestiaria', label: 'Linen, Silk & Cloak Draper (Taberna Vestiaria)', purpose: 'Cutting, folding, and retailing fine Egyptian linen tunics, eastern silk bolts, and woolen cloaks' },
  coriaria: { latin: 'coriaria', label: 'Tannery & Leatherworks (Coriaria)', purpose: 'Liming, scraping, oak-bark tanning, and cutting hides for military sandals, harnesses, and waterskins' },
  faber: { latin: 'fabrica ferraria', label: 'Iron Smithy & Forge (Fabrica Ferraria)', purpose: 'Forging iron tools, cart rims, nails, scythes, and architectural cramps over charcoal hearths' },
  aeraria: { latin: 'officina aeraria', label: 'Bronzesmith & Coppersmith (Officina Aeraria)', purpose: 'Casting bronze lamps, tableware, military buckles, strigils, and portrait fittings in clay moulds' },
  aurifex: { latin: 'officina aurificis', label: 'Goldsmith & Pearl-Dealer (Officina Aurificis)', purpose: 'Hammering gold leaf, setting Indian pearls and engraved carnelians, and chasing silver vessels' },
  plumbaria: { latin: 'officina plumbaria', label: 'Lead-Pipe & Hydraulic Foundry (Officina Plumbaria)', purpose: 'Rolling stamped lead fistulae water-pipes, bronze stopcocks, and waterproof pozzolana mortar' },
  figulus: { latin: 'officina figuli', label: "Potter's & Lamp Workshop (Officina Figuli)", purpose: 'Throwing terracotta vessels and oil lamps on kick-wheels and firing them in the updraft kiln' },
  marmoraria: { latin: 'officina marmoraria', label: 'Marble & Stonecutter Yard (Officina Marmoraria)', purpose: 'Sawing imported marble drums, carving travertine capitals, and chiseling epigraphic tablets' },
  pictoria: { latin: 'officina pictoris', label: 'Fresco Painter & Mosaicist Atelier (Officina Pictoris)', purpose: 'Grinding ochre, cinnabar, and Egyptian blue pigments and cutting marble tesserae for domus floors' },
  medica: { latin: 'taberna medica', label: 'Physician & Apothecary (Taberna Medica)', purpose: 'Compounding herbal remedies, weighing spices and theriac, and tending patients with bronze surgical probes' },
  coronaria: { latin: 'taberna coronaria', label: 'Garland, Flower & Incense Shop (Taberna Coronaria)', purpose: 'Weaving laurel, myrtle, and rose garlands and weighing Arabian frankincense for temple rites' },
  vitraria: { latin: 'officina vitraria', label: 'Glassmaker Furnace (Officina Vitraria)', purpose: 'Melting Levantine natron-silica glass into blown unguentaria phials, tableware, and window panes' },
  librarius: { latin: 'taberna libraria', label: 'Bookshop & Scriptorium (Taberna Libraria)', purpose: 'Copying papyrus scrolls and parchment codices and selling poetry, law, and rhetoric' },
  scriba: { latin: 'taberna scribae', label: "Legal Scribe & Notary's Office (Taberna Scribae)", purpose: 'Drafting contracts, petitions, wills, and civic decrees on wax tabulae and sealed papyrus' },
  argentarius: { latin: 'mensa argentaria', label: "Banker's & Money-Changer's Table (Mensa Argentaria)", purpose: 'Testing silver denarii, weighing bullion, and recording credit ledgers on wax tabulae' },
  horreum: { latin: 'horreum annonarium', label: 'Grain Measurer & Warehouse Office (Horreum)', purpose: 'Measuring Egyptian and African grain with official bronze modii and sealing freight manifests' },
  salinae: { latin: 'taberna cetaria', label: 'Salt & Garum Fish-Sauce Depot (Salinae & Cetaria)', purpose: 'Storing Ostian sea-salt cakes, Spanish garum amphorae, and brined Mediterranean tuna' },
  carpentaria: { latin: 'officina carpentaria', label: 'Wheelwright & Harness Workshop (Carpentaria)', purpose: 'Bending wooden chariot felloes, fitting iron tires, and stitching mule and ox yokes' },
  navalia_shop: { latin: 'officina navalis', label: 'Boatbuilder & Rope-Maker Loft (Navalia & Restio)', purpose: 'Planking Tiber barges, boiling pitch caulking, and twisting hemp tow-ropes for river haulage' },
  market: { latin: 'taberna annonaria', label: 'Provision Stall (Taberna Annonaria)', purpose: 'Weighing and selling fresh produce, salted fish, butchered meat, olives, and oil' },
  taberna: { latin: 'taberna', label: 'Artisan Shop & Workshop (Taberna)', purpose: 'Crafting and retailing leather sandals, woven wool, perfumes, or household wares' },
  schola: { latin: 'schola', label: 'Guild Hall & Meeting Room (Schola)', purpose: 'Collegium guild assemblies, shared banquets, and mutual burial-fund bookkeeping' },
  cella_deserta: { latin: 'cella deserta', label: 'Contracted Storage Loft (Cella Deserta)', purpose: 'Quiet storage loft after Late Antique depopulation consolidated families onto lower storeys' },
  oratorium: { latin: 'oratorium', label: 'Household Christian Chapel (Oratorium)', purpose: 'Private family prayers, lamps before Scripture, and neighborhood agape gatherings' },
}

export function tradeToRoomKind(tradeId: string, use: string): string {
  if (['pistrinum', 'baker', 'fornaio', 'panificio', 'khabbaz'].includes(tradeId)) return 'pistrinum'
  if (['thermopolium', 'caupona', 'vinarius', 'cookshop', 'tavern', 'inn', 'osteria', 'caffe', 'bar', 'trattoria'].includes(tradeId)) return 'thermopolium'
  if (['coriarius', 'conciatore'].includes(tradeId)) return 'coriaria'
  if (['tinctor', 'tintore', 'sabbagh', 'dyer', 'tinctoria'].includes(tradeId)) return 'tinctoria'
  if (['lintearius', 'drappiere', 'sartoria', 'boutique', 'bazzaz', 'silk'].includes(tradeId)) return 'vestiaria'
  if (['fullonica', 'fuller', 'lanarius', 'tessitore', 'weaver'].includes(tradeId)) return 'fullonica'
  if (['aurifex', 'orefice'].includes(tradeId)) return 'aurifex'
  if (['aerarius', 'bronzista'].includes(tradeId)) return 'aeraria'
  if (['plumbarius'].includes(tradeId)) return 'plumbaria'
  if (['marmorarius', 'scalpellino'].includes(tradeId)) return 'marmoraria'
  if (['pictor', 'pittore'].includes(tradeId)) return 'pictoria'
  if (['coronarius'].includes(tradeId)) return 'coronaria'
  if (['medicus', 'unguentarius', 'speziale', 'attar', 'medicine', 'farmacia'].includes(tradeId)) return 'medica'
  if (['vitrarius', 'vetraio'].includes(tradeId)) return 'vitraria'
  if (['faber', 'smith', 'fabbro', 'officina', 'iron'].includes(tradeId)) return 'faber'
  if (['figulus', 'potter', 'vasaio'].includes(tradeId)) return 'figulus'
  if (['scriba', 'notaio', 'scribe', 'ufficio'].includes(tradeId)) return 'scriba'
  if (['librarius', 'libraio', 'warraq', 'edicola'].includes(tradeId)) return 'librarius'
  if (['argentarius', 'cambiavalute'].includes(tradeId)) return 'argentarius'
  if (['horrearius', 'shop'].includes(tradeId)) return 'horreum'
  if (['salinator', 'salumaio'].includes(tradeId)) return 'salinae'
  if (['carpentarius', 'carpentiere', 'lignarius'].includes(tradeId)) return 'carpentaria'
  if (['navicularius', 'barcaiolo'].includes(tradeId)) return 'navalia_shop'
  if (['lanius', 'piscarius', 'holitor', 'olearius', 'macellaio', 'pescivendolo', 'ortolano', 'drogheria', 'alimentari'].includes(tradeId) || use === 'market') return 'market'
  return 'taberna'
}

/** Guild-coherent craft families so specialized vici stay faithful to their historical trade across Imperial rebuilds. */
const RELATED_ROOM_KINDS: Record<string, readonly string[]> = {
  coriaria: ['coriaria', 'taberna'],
  pistrinum: ['pistrinum', 'thermopolium', 'horreum'],
  thermopolium: ['thermopolium', 'market', 'pistrinum'],
  fullonica: ['fullonica', 'tinctoria', 'vestiaria'],
  tinctoria: ['tinctoria', 'fullonica', 'vestiaria'],
  vestiaria: ['vestiaria', 'tinctoria', 'fullonica'],
  faber: ['faber', 'aeraria', 'carpentaria'],
  aeraria: ['aeraria', 'faber', 'aurifex'],
  aurifex: ['aurifex', 'argentarius', 'aeraria'],
  plumbaria: ['plumbaria', 'marmoraria', 'faber'],
  marmoraria: ['marmoraria', 'pictoria', 'plumbaria'],
  pictoria: ['pictoria', 'marmoraria', 'medica'],
  figulus: ['figulus', 'vitraria', 'market'],
  vitraria: ['vitraria', 'figulus', 'medica'],
  medica: ['medica', 'coronaria', 'vestiaria'],
  coronaria: ['coronaria', 'medica', 'market'],
  librarius: ['librarius', 'scriba', 'taberna'],
  scriba: ['scriba', 'librarius', 'argentarius'],
  argentarius: ['argentarius', 'aurifex', 'scriba'],
  horreum: ['horreum', 'salinae', 'market'],
  salinae: ['salinae', 'market', 'horreum'],
  carpentaria: ['carpentaria', 'faber', 'navalia_shop'],
  navalia_shop: ['navalia_shop', 'carpentaria', 'horreum'],
  market: ['market', 'salinae', 'thermopolium'],
  taberna: ['taberna', 'thermopolium', 'market'],
}

const MEDIEVAL_SHOP_META: Partial<Record<string, { latin: string; label: string; purpose: string }>> = {
  pistrinum: { latin: 'forno', label: 'Medieval Bakery (Forno)', purpose: 'Wood-fired brick bread oven baking daily wheat loaves and hearth flatbreads for the rione' },
  thermopolium: { latin: 'osteria', label: 'Medieval Tavern & Wine Cellar (Osteria)', purpose: 'Pouring Castelli wine from banded oak casks and ladling hot bean stew at wooden trestle tables' },
  fullonica: { latin: 'tintoria', label: 'Medieval Cloth & Dye Workshop (Bottega)', purpose: 'Washing, carding, dyeing, and pressing wool cloth for neighborhood tailors' },
  tinctoria: { latin: 'tintoria', label: 'Medieval Dyeworks (Tintoria)', purpose: 'Steeping wool and linen bolts in madder, woad, and weld dye vats' },
  vestiaria: { latin: 'drapperia', label: 'Medieval Cloth & Tailor Shop (Bottega)', purpose: 'Measuring woven wool, linen, and merchant silk for cloaks and tunics' },
  coriaria: { latin: 'conceria', label: 'Medieval Tannery & Cobbler Shop (Conceria)', purpose: 'Tanning hides in river-fed pits and stitching sturdy leather boots and belts' },
  faber: { latin: 'bottega del fabbro', label: 'Medieval Blacksmith Forge (Fabbro)', purpose: 'Hammering iron door fittings, horseshoes, wagon rims, and tools over a charcoal hearth' },
  aeraria: { latin: 'fonderia', label: 'Medieval Bronze & Bell Foundry (Fonderia)', purpose: 'Casting bronze church bells, oil lamps, hardware, and household basins' },
  aurifex: { latin: 'oreficeria', label: 'Medieval Goldsmith Workshop (Oreficeria)', purpose: 'Chasing silver chalices, reliquary fittings, rings, and guild seals' },
  figulus: { latin: 'bottega del vasaio', label: 'Medieval Potter & Tile Shop (Vasaio)', purpose: 'Throwing glazed majolica pitchers, cooking pots, and roof tiles' },
  marmoraria: { latin: 'bottega dello scalpellino', label: 'Medieval Stonecutter & Lime Yard (Scalpellino)', purpose: 'Recutting ancient marble spolia for parish churches, door lintels, and lime mortar' },
  medica: { latin: 'spezieria', label: 'Medieval Apothecary (Spezieria)', purpose: 'Compounding dried herbs, spices, salves, and wax candles in a stone-arched shop' },
  scriba: { latin: 'studio notarile', label: 'Medieval Notary Office (Notaio)', purpose: 'Drafting parchment property charters, dowries, and guild contracts with iron-gall ink' },
  argentarius: { latin: 'banco', label: 'Medieval Money-Changer Bench (Banco)', purpose: 'Weighing silver grossi and gold florins on brass scales for pilgrims and merchants' },
  market: { latin: 'bottega alimentare', label: 'Medieval Provision Shop (Bottega)', purpose: 'Selling Tiber fish, garden vegetables, salted cheese, and oil from vaulted street bays' },
  taberna: { latin: 'bottega', label: 'Medieval Artisan Workshop (Bottega)', purpose: 'Vaulted streetfront artisan shop crafting and retailing wares beneath wooden shutters' },
  store: { latin: 'cantina', label: 'Vaulted Storage Cellar (Cantina)', purpose: 'Cool masonry cellar storing wine barrels, grain sacks, olive oil, and salvaged building stone' },
}

/** Evolving ground-floor shop purpose across the building's lifespan. */
export function evolveLotShopRoom(
  baseTradeId: string,
  use: string,
  culture: Culture,
  lotIndex: number,
  fromYear: number,
  toYear: number,
  year: number,
): RoomEvolutionState {
  const rng = makeRng(seedOf('lot-room-evolve', lotIndex, baseTradeId, fromYear))
  const start = Math.max(-1000, Math.round(fromYear))
  const end = Math.min(2050, Math.round(toYear))
  const resolved = tradeIn(baseTradeId, culture, year, seedOf('lot-trade', lotIndex))
  const baseKind = tradeToRoomKind(resolved?.id ?? baseTradeId, use)

  // Breakpoints where a shop naturally changed hands or era phase (post-64 CE rebuild, 3rd c., post-415 CE, Medieval)
  const pivots = [-133, 65, 220, 415, 600, 1100, 1500, 1870].filter(p => p > start + 25 && p < end - 15)
  const bounds = [start, ...pivots, end]
  const history: RoomEvolutionPhase[] = []
  let prevKind = baseKind
  const family = RELATED_ROOM_KINDS[baseKind] ?? [baseKind, 'taberna']
  for (let i = 0; i < bounds.length - 1; i++) {
    const segFrom = bounds[i], segTo = bounds[i + 1]
    const isActiveSeg = year >= segFrom && year < segTo
    let kind = i === 0 ? baseKind : prevKind
    if (isActiveSeg) {
      // Keep the active era's ground-floor shop room strictly synchronized with the building's active trade, keeper, and economy ledger!
      kind = baseKind
    } else if (i > 0 && segFrom >= 415 && segFrom < 1100 && rng.chance(0.32)) {
      kind = 'store'
    } else if (i > 0 && rng.chance(0.24)) {
      kind = family[Math.floor(rng() * family.length)]
    }
    prevKind = kind
    const isMedievalPhase = segFrom >= 600 || culture === 'medieval'
    const meta = (isMedievalPhase ? MEDIEVAL_SHOP_META[kind] : undefined) ?? SHOP_META[kind] ?? {
      latin: kind === 'store' ? (isMedievalPhase ? 'cantina' : 'cella mercis') : isMedievalPhase ? 'bottega' : 'taberna',
      label: kind === 'store'
        ? (isMedievalPhase ? 'Vaulted Storage Cellar (Cantina)' : 'Converted Storage Cellar (Cella)')
        : isMedievalPhase ? 'Medieval Artisan Workshop (Bottega)' : 'Shop & Workshop (Taberna)',
      purpose: kind === 'store'
        ? (isMedievalPhase
          ? 'Cool stone-vaulted medieval cellar storing wine casks, grain sacks, and firewood'
          : 'Repurposed streetfront vault storing grain sacks, wine amphorae, and salvaged timber')
        : isMedievalPhase
          ? 'Medieval streetfront artisan bottega opening onto the cobbled lane beneath wooden shutters'
          : 'Neighborhood craft workshop and retail counter opening onto the street',
    }
    const eraTag = segFrom < -27 ? 'Republican' : segFrom < 212 ? 'High Imperial' : segFrom < 476 ? 'Late Antique' : segFrom < 1420 ? 'Medieval' : 'Later'
    const label = (isActiveSeg || i === 0 || kind === baseKind) && resolved
      ? (resolved.label.includes('(') ? cap(resolved.label) : `${cap(resolved.label)} (${meta.latin})`)
      : meta.label
    history.push({
      from: segFrom,
      to: segTo,
      kind,
      name: meta.latin,
      nameShown: label,
      purpose: i === 0 || isActiveSeg ? meta.purpose : `${eraTag} phase: ${meta.purpose}`,
    })
  }
  const active = history.find(h => year >= h.from && year < h.to) ?? history[history.length - 1]
  return { kind: active.kind, name: active.name, nameShown: active.nameShown, purpose: active.purpose, history }
}

/** Evolving domestic room (domus chamber or insula apartment) across centuries. */
export function evolveDomesticRoom(
  baseKind: string,
  baseName: string,
  baseLabel: string,
  floorIndex: number,
  wealthy: boolean,
  lotIndex: number,
  fromYear: number,
  toYear: number,
  year: number,
  culture?: Culture,
): RoomEvolutionState {
  const rng = makeRng(seedOf('dom-room-evolve', lotIndex, floorIndex, baseName))
  const start = Math.max(-900, Math.round(fromYear))
  const end = Math.min(2050, Math.round(toYear))
  const history: RoomEvolutionPhase[] = []
  const isMedieval = culture === 'medieval' || year >= 600

  const pushPhase = (f: number, t: number, kind: string, name: string, nameShown: string, purpose: string) => {
    const lo = Math.max(start, f), hi = Math.min(end, t)
    if (hi > lo) history.push({ from: lo, to: hi, kind, name, nameShown, purpose })
  }

  if (isMedieval && start >= 550) {
    if (baseKind === 'cenaculum') {
      const medLabel = baseName.endsWith('-1') ? 'Main Family Hall (Sala)' : `Family Chamber (${baseName.replace('cenaculum', 'camera')})`
      pushPhase(start, end, 'cenaculum', baseName.replace('cenaculum', 'sala'), medLabel, 'Timber-beamed medieval family living hall and sleeping chamber above the rione lane')
    } else if (baseKind === 'culina') {
      pushPhase(start, end, 'culina', 'cucina', 'Medieval Kitchen & Hearth (Cucina)', 'Open stone hearth with iron cauldrons, firewood stack, and earthenware pitchers')
    } else if (baseKind === 'store') {
      pushPhase(start, end, 'store', 'cantina', 'Vaulted Cellar & Pantry (Cantina)', 'Cool stone-vaulted cellar holding oak wine barrels, grain sacks, and dried provisions')
    } else if (baseKind === 'cubiculum') {
      pushPhase(start, end, 'cubiculum', baseName.replace('cubiculum', 'camera'), baseLabel.replace('Cubiculum', 'Camera'), 'Shuttered medieval family bedchamber with oak bedframe and cassone dowry chest')
    } else {
      pushPhase(start, end, baseKind, baseName, baseLabel, ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Medieval domestic chamber')
    }
  } else if (baseKind === 'cenaculum' && floorIndex >= 2) {
    pushPhase(start, 420, 'cenaculum', baseName, baseLabel, 'Walk-up rental apartment housing a working Roman family under timber eaves')
    pushPhase(420, 1050, 'store', `${baseName}-deserta`, `Upper Storage Loft (${baseName})`, 'Vacated upper tenement converted to dry storage as Late Antique Rome shrank into the river bend')
    pushPhase(1050, end, 'cenaculum', baseName.replace('cenaculum', 'sala'), `Medieval Family Chamber (${baseName.replace('cenaculum', 'camera')})`, 'Rebuilt medieval family quarters with chestnut beams and shuttered lane windows')
  } else if (wealthy && baseKind === 'cubiculum' && baseName.endsWith('-2') && rng.chance(0.45)) {
    pushPhase(start, 313, 'cubiculum', baseName, `${baseLabel} (Cubiculum)`, 'Private painted bedchamber opening off the atrium with woven hangings and bronze lamp')
    pushPhase(313, 600, 'oratorium', 'oratorium', 'Household Christian Chapel (Oratorium)', 'Former atrium bedchamber rededicated after 313 CE for household Christian prayer and scripture reading')
    pushPhase(600, end, 'cubiculum', baseName.replace('cubiculum', 'camera'), `Medieval Family Chamber`, 'Subdivided domestic chamber in the enduring masonry core')
  } else if (wealthy && baseKind === 'atrium') {
    pushPhase(start, 391, 'atrium', 'atrium', 'Atrium, Impluvium & Lararium', 'Formal reception hall where the paterfamilias greets morning salutatio clients beside the ancestral lararium')
    pushPhase(391, 600, 'atrium', 'atrium', 'Christianized Atrium Court', 'Rain-catching court where the pagan lararium has been plastered over and clients gather beneath Christian frescoes')
    pushPhase(600, end, 'atrium', 'cortile', 'Subdivided Medieval Courtyard Hall', 'Ancient atrium partitioned into workshops and family dwellings around the old stone cistern')
  } else if (wealthy && baseKind === 'tablinum') {
    pushPhase(start, 313, 'tablinum', 'tablinum', 'Master Study & Archive (Tablinum)', 'Family archive of wax-tablet accounts, ancestral wax masks (imagines), and client petitions')
    pushPhase(313, end, 'tablinum', 'tablinum', 'Reception & Estate Ledger Room (Tablinum)', 'Estate stewardship desk overseeing rents, grain distributions, and family charters')
  } else {
    const defaultPurpose = ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Living and working chamber inside this Roman building'
    pushPhase(start, end, baseKind, baseName, baseLabel, defaultPurpose)
  }

  if (!history.length) {
    history.push({ from: start, to: end, kind: baseKind, name: baseName, nameShown: baseLabel, purpose: ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Domestic room' })
  }
  const active = history.find(h => year >= h.from && year < h.to) ?? history[history.length - 1]
  return { kind: active.kind, name: active.name, nameShown: active.nameShown, purpose: active.purpose, history }
}

export function isChristianBasilica(site: { type: string; name?: string; id?: string }): boolean {
  if (site.type !== 'basilica') return false
  const text = `${site.name ?? ''} ${site.id ?? ''}`
  return /\b(st\.?\s|san\b|santa\b|santi\b|sant'|ss\.|lateran|peter|paolo|maria|sabina|croce|cecilia|crisogono|pudenziana|clemente|giovanni|anastasia)/i.test(text)
}

/** Evolving monument/site room across historical turning points (391 CE temple closure, 312 CE Praetorian disbanding, 537 CE aqueduct cut, etc.). */
export function evolveSiteRoom(
  siteType: string,
  baseKind: string,
  baseName: string,
  baseLabel: string,
  fromYear: number,
  toYear: number,
  year: number,
  siteName?: string,
): RoomEvolutionState {
  const start = Math.max(-900, Math.round(fromYear))
  const end = Math.min(2050, Math.round(toYear))
  const history: RoomEvolutionPhase[] = []
  const pushPhase = (f: number, t: number, kind: string, name: string, nameShown: string, purpose: string) => {
    const lo = Math.max(start, f), hi = Math.min(end, t)
    if (hi > lo) history.push({ from: lo, to: hi, kind, name, nameShown, purpose })
  }
  const effectiveType = isChristianBasilica({ type: siteType, name: siteName }) ? 'church' : siteType

  if (['temple', 'round_temple', 'shrine', 'altar'].includes(effectiveType)) {
    // Pantheon was reconsecrated as Santa Maria ad Martyres in 609 CE; earlier Forum temples converted c. 527 CE
    const isPantheon = effectiveType === 'round_temple' || /\bpantheon\b/i.test(siteName ?? '')
    const churchYear = isPantheon ? 609 : 527
    if (baseKind === 'cella_templi') {
      pushPhase(start, 391, 'cella_templi', isPantheon ? 'rotunda' : 'cella',
        isPantheon ? 'Great Domed Rotunda (Pantheon)' : 'Temple Sanctuary (Cella)',
        isPantheon
          ? 'Circular coffered rotunda open to the sunlit oculus, lined with seven polychrome marble exedrae to all the gods'
          : 'Inner sanctuary housing the cult statue, incense brazier, and votive offerings to the gods of Rome')
      pushPhase(391, churchYear, 'cella_templi', 'cella-clausa',
        isPantheon ? 'Closed Imperial Rotunda (Templum Clausum)' : 'Shuttered Sanctuary (Templum Clausum)',
        'Closed to pagan sacrifice by Theodosius in 391 CE; preserved as a civic marble monument')
      pushPhase(churchYear, end, 'presbyterium', 'ecclesia-sanctuarium',
        isPantheon ? 'Santa Maria ad Martyres Rotunda' : 'Converted Christian Sanctuary',
        isPantheon
          ? 'Hadrian’s circular rotunda reconsecrated in 609 CE as the church of Santa Maria ad Martyres with high altar and choir'
          : 'Ancient temple cella reconsecrated as a Christian sanctuary with altar and choir screen')
    } else if (baseKind === 'pronaos') {
      pushPhase(start, 391, 'pronaos', 'pronaos', 'Columned Porch & Altar (Pronaos)', 'Forecourt where priests perform libations and citizens leave votive tablets beneath the pediment')
      pushPhase(391, churchYear, 'pronaos', 'porticus-publica', 'Civic Columned Porch', 'Public shaded porch beside the shuttered sanctuary where townsfolk meet and read notices')
      pushPhase(churchYear, end, 'narthex', 'narthex', 'Church Narthex Porch', 'Christian entrance porch sheltering pilgrims and penitents before the converted nave')
    } else {
      pushPhase(start, end, baseKind, baseName, baseLabel, ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Sacred precinct chamber')
    }
  } else if (['baths', 'thermae', 'gymnasium'].includes(effectiveType)) {
    pushPhase(start, 537, baseKind, baseName, baseLabel, ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Public Roman bath hall fed by the aqueducts')
    pushPhase(537, end, 'store', `${baseName}-sicca`, `Dry Bath Vaults (${baseName})`, 'Aqueducts severed in the 537 CE Gothic siege; vaulted masonry reused for lime-burning, storage, and shelter')
  } else if (['church', 'cathedral', 'monastery', 'synagogue'].includes(effectiveType)) {
    const churchPurpose = baseKind === 'navis'
      ? 'Soaring columned congregation nave where the faithful gather beneath clerestory mosaics and timber trusses for liturgy'
      : ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Christian basilica sanctuary and liturgical hall'
    pushPhase(start, end, baseKind, baseName, baseLabel, churchPurpose)
  } else if (['basilica', 'town_hall'].includes(effectiveType)) {
    pushPhase(start, 476, baseKind, baseName, baseLabel, ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Civic law court and commercial hall')
    pushPhase(476, end, baseKind, `${baseName}-civica`, `Civic & Notarial Hall (${baseName})`, 'Enduring masonry hall hosting municipal scribes, church courts, and urban trade')
  } else if (['barracks', 'fortress', 'castle', 'tower', 'gate'].includes(effectiveType)) {
    const isPraetorianCamp = /praetoria/i.test(siteName ?? '')
    const medFortPurpose = baseKind === 'principia'
      ? 'Fortified command hall hung with baronial banners beside a hearth, pay chest, and bridge watch rosters'
      : baseKind === 'contubernium'
        ? 'Medieval guardroom and watch quarters for Rione militia and papal men-at-arms between wall patrols'
        : baseKind === 'armamentarium'
          ? 'Vaulted medieval armory storing kite shields, steel-prod crossbows, halberds, and bolt chests'
          : 'Stone-vaulted garrison pantry and rainwater cistern stocked with provision casks and siege rations'
    if (isPraetorianCamp) {
      pushPhase(start, 312, baseKind, baseName, baseLabel, ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Praetorian Guard barracks, standards vault, and watch quarters')
      pushPhase(312, 550, baseKind, `${baseName}-murus`, `Aurelian Wall Bastion (${baseName})`, 'Praetorian Guard disbanded by Constantine after Milvian Bridge (312 CE); outer ramparts retained as an Aurelian Wall bastion')
      pushPhase(550, end, 'store', `${baseName}-hortus`, `Walled Ruin & Garrison Yard (${baseName})`, 'Collapsed ancient barracks enclosing medieval watch posts, hay lofts, and vineyard plots')
    } else if (start < 550 && end > 550) {
      pushPhase(start, 550, baseKind, baseName, baseLabel, ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Roman garrison headquarters, armory, and watch quarters')
      pushPhase(550, end, baseKind, `${baseName}-guardia`,
        baseKind === 'principia' ? "Captain's Hall (Sala del Capitano)"
          : baseKind === 'contubernium' ? 'Guardroom & Watch Quarters (Corpo di Guardia)'
            : baseKind === 'armamentarium' ? "Armory & Crossbow Vault (Camera d'Armi)"
              : 'Garrison Pantry & Cistern (Dispensa)',
        medFortPurpose)
    } else if (start >= 550 || effectiveType === 'castle') {
      pushPhase(start, end, baseKind, baseName, baseLabel, medFortPurpose)
    } else {
      pushPhase(start, end, baseKind, baseName, baseLabel, ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Fortified garrison and watch chamber')
    }
  } else if (['warehouse', 'granary', 'harbor', 'dock'].includes(effectiveType)) {
    pushPhase(start, 476, baseKind, baseName, baseLabel, ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Imperial annona storage and Tiber port logistics')
    pushPhase(476, end, baseKind, `${baseName}-diaconia`, `Ecclesiastical Grain Vault (${baseName})`, 'Riverfront vaults repurposed as papal diaconia charity granaries and lime yards')
  } else {
    pushPhase(start, end, baseKind, baseName, baseLabel, ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Public Roman monument chamber')
  }

  if (!history.length) {
    history.push({ from: start, to: end, kind: baseKind, name: baseName, nameShown: baseLabel, purpose: ROOM_PURPOSE_DEFAULTS[baseKind] ?? 'Roman building room' })
  }
  const active = history.find(h => year >= h.from && year < h.to) ?? history[history.length - 1]
  return { kind: active.kind, name: active.name, nameShown: active.nameShown, purpose: active.purpose, history }
}

export const ROOM_PURPOSE_DEFAULTS: Record<string, string> = {
  fauces: 'Narrow street entrance passage watched by the ostiarius doorkeeper',
  atrium: 'Central reception hall with rainwater impluvium and household lararium shrine',
  tablinum: 'Family study, estate ledger archive, and formal client reception room',
  triclinium: 'Three-couch dining hall for evening cena banquets and family meals',
  cubiculum: 'Private sleeping chamber with wooden bedstead, chest, and oil lamp',
  cenaculum: 'Multi-storey insula apartment where an urban family sleeps, eats, and stores wares',
  culina: 'Hearth kitchen for boiling puls porridge, baking flatbreads, and simmering stews',
  peristyle: 'Colonnaded garden court with herbs, rainwater basin, and shaded walkways',
  store: 'Dry storage chamber for grain sacks, oil amphorae, charcoal, and trade stock',
  stairs: 'Stone and timber stairwell linking streetfront shops to upper tenement flats',
  pistrinum: 'Commercial bakery and rotary donkey-mill baking daily loaves before dawn',
  thermopolium: 'Streetfront hot-food bar serving stews, mulsum, and watered wine',
  fullonica: 'Fullery workshop scouring, bleaching, and dyeing wool garments',
  faber: 'Blacksmith forge and anvil producing iron hardware, tools, and fittings',
  figulus: 'Potter and lamp-maker studio with throwing wheel and updraft kiln',
  librarius: 'Bookshop and copying room shelving papyrus rolls and writing tablets',
  argentarius: 'Money-changer and banker bench testing coins and keeping credit accounts',
  market: 'Covered food-market stalls selling produce, meat, fish, and olive oil',
  taberna: 'Streetfront artisan workshop and retail counter',
  schola: 'Guild or association meeting hall for crafts, feasts, and decrees',
  palaestra: 'Open exercise yard for wrestling, ball games, and oiling before the bath',
  apodyterium: 'Bathhouse changing hall with stone benches and clothing niches',
  tepidarium: 'Hypocaust-warmed acclimatization hall for resting and anointing with oil',
  caldarium: 'Steaming hot bath hall with apsidal plunge pool and cold-water labrum',
  frigidarium: 'Vaulted cold hall with marble plunge pool to close the pores after bathing',
  praefurnium: 'Subterranean furnace and bronze boiler hall stoked by bath attendants',
  pronaos: 'Columned temple porch where worshippers gather and priests offer incense',
  cella_templi: 'Inner sacred cella housing the deity statue and temple votive offerings',
  thesaurus: 'Locked temple treasury chamber storing civic funds and silver vessels',
  porticus: 'Colonnaded shaded gallery for strolling, philosophical talk, and rain shelter',
  vestibulum: 'Formal public vestibule opening from the street into the civic hall',
  navis: 'Broad colonnaded nave hosting judicial trials, public petitions, or worship',
  tribunal: 'Raised apsidal magistrate dais where praetors and advocates try cases',
  tabularium: 'Public archive of bronze laws, census rolls, and contract tablets',
  area_fori: 'Travertine-paved civic forum floor alive with speeches, bargains, and news',
  rostra: 'Elevated speakers platform where magistrates and orators address the Roman people',
  tholus: 'Central domed fountain pavilion washing fresh fish and meats in the Macellum',
  mensa_ponderaria: 'Official marble standards table verifying Roman weights and liquid measures',
  horreum_vault: 'Ventilated brick warehouse bay storing Egyptian and African annona grain and oil',
  cortile: 'Internal loading courtyard where night carts and porters stack amphorae',
  custodia: 'Gatekeeper and tally-clerk lodge guarding warehouse seals',
  crepido: 'Travertine river quay where Tiber barges moor and treadwheel cranes unload cargo',
  statio: 'Port customs office assessing river tolls and checking amphora stamps',
  navalia: 'Riverfront boat-shed caulking hulls and repairing tow-ropes',
  principia: 'Garrison headquarters housing unit standards, duty rosters, and pay chests',
  contubernium: 'Eight-man soldiers or vigiles barrack room with armor racks and fire buckets',
  armamentarium: 'Secure weapons, helmets, and fire-fighting siphon storeroom',
  valetudinarium: 'Infirmary ward with herbal salves, bandages, and quiet cots',
  aula_regia: 'Grand marble reception hall for imperial audiences and diplomatic delegations',
  cavea: 'Tiered stone seating filled with cheering factions and hawkers of figs and wine',
  arena_orchestra: 'Central performance floor, racetrack, or orchestra seen from every tier',
  scaena_carceres: 'Elaborate stage backdrop or chariot starting stalls behind the arena',
  ambulacrum: 'Vaulted crowd concourse with refreshment counters and stairways to seating',
  spoliarium: 'Backstage equipment, costume, or stable chambers beneath the seating',
  narthex: 'Entrance porch welcoming the faithful and catechumens into the basilica',
  presbyterium: 'Choir and altar sanctuary where bishops and presbyters celebrate liturgy',
  baptisterium: 'Octagonal baptismal font chamber and instruction hall',
  diaconicon: 'Vestry and charitable annona pantry distributing bread and oil to the poor',
  aula_lectoria: 'Quiet reading and lecture hall lined with marble benches and busts',
  armaria: 'Recessed wooden scroll cupboards holding Greek and Latin literary rolls',
  scriptorium: 'Copying room where scribes rule parchment and transcribe books',
  exedra: 'Semicircular conversation alcove for rhetoricians, pupils, and elders',
  columbarium: 'Funerary chamber lined with arched urn niches and family memorial tablets',
  castellum_aquae: 'Aqueduct distribution tank settling silt and feeding public neighborhood basins',
  oratorium: 'Household Christian prayer room lit by suspended bronze oil lamps',
  hut_hearth: 'Central beaten-earth hearth room for baking emmer flatbread, spinning wool, and family shelter',
  hut_storage: 'Wattle-and-daub rear alcove holding emmer wheat dolia, dried figs, loom weights, and herding tools',
}

function cap(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s
}
