// Canonical offline-generated historical narratives for every street, building, and room across time.
// Generated deterministically during offline city baking and saved inside the baked era bundles so
// every user and session reads the exact same curated story for every street, house, shop, and room.
import { hashString, makeRng } from './rng'
import { formatYear } from './time'
import type { Culture } from './types'

export interface RoomStoryInfo {
  /** Clear human-readable category pill ("Streetfront Shop", "Family Living Area", "Kitchen & Hearth", etc.) */
  role: string
  /** Vivid lived-in story describing what happens in this room in the active historical era */
  story: string
}

const TRADE_LABELS: Record<string, { singular: string; plural: string }> = {
  pistrinum: { singular: 'Bakery & Mill', plural: 'bakeries and mills' },
  baker: { singular: 'Bakery', plural: 'bakeries' },
  fornaio: { singular: 'Medieval Bakery', plural: 'bakeries' },
  thermopolium: { singular: 'Hot-Food Cookshop', plural: 'hot-food cookshops' },
  caupona: { singular: 'Wayside Inn & Tavern', plural: 'taverns and inns' },
  vinarius: { singular: 'Wine Merchant', plural: 'wine merchants' },
  osteria: { singular: 'Medieval Tavern', plural: 'taverns and wine cellars' },
  fullonica: { singular: 'Fullery & Laundry', plural: 'fulleries and laundries' },
  tinctor: { singular: 'Wool & Purple Dyer', plural: 'dyeworks' },
  tinctoria: { singular: 'Wool & Purple Dyer', plural: 'dyeworks' },
  tintore: { singular: 'Medieval Dyer', plural: 'dyeworks' },
  lanarius: { singular: 'Wool Weaver', plural: 'wool-weavers' },
  lintearius: { singular: 'Linen & Silk Draper', plural: 'linen and silk drapers' },
  drappiere: { singular: 'Cloth Draper', plural: 'cloth drapers' },
  tessitore: { singular: 'Weaver', plural: 'weavers' },
  coriarius: { singular: 'Tanner & Leatherworker', plural: 'tanneries and leatherworkers' },
  coriaria: { singular: 'Tannery', plural: 'tanneries' },
  conciatore: { singular: 'Medieval Tanner', plural: 'tanneries' },
  sutor: { singular: 'Shoemaker & Cobbler', plural: 'shoemakers' },
  calzolaio: { singular: 'Cobbler', plural: 'cobblers' },
  faber: { singular: 'Ironmonger & Smith', plural: 'ironmongers and smithies' },
  fabbro: { singular: 'Blacksmith', plural: 'blacksmiths' },
  aerarius: { singular: 'Bronzesmith', plural: 'bronzesmiths' },
  bronzista: { singular: 'Bronze Founder', plural: 'bronze founders' },
  aurifex: { singular: 'Goldsmith & Jeweler', plural: 'goldsmiths and pearl-dealers' },
  orefice: { singular: 'Goldsmith', plural: 'goldsmiths' },
  plumbarius: { singular: 'Lead-Pipe Plumber', plural: 'lead-pipe foundries' },
  figulus: { singular: 'Potter & Lamp-Maker', plural: 'potteries and lamp kilns' },
  vasaio: { singular: 'Potter', plural: 'potters' },
  marmorarius: { singular: 'Marble & Stonecutter', plural: 'marble-cutters' },
  scalpellino: { singular: 'Stonecutter', plural: 'stonecutters' },
  pictor: { singular: 'Fresco Painter & Mosaicist', plural: 'painters and mosaicists' },
  pittore: { singular: 'Painter', plural: 'painters' },
  medicus: { singular: 'Physician & Apothecary', plural: 'physicians and apothecaries' },
  unguentarius: { singular: 'Perfumer & Spice Dealer', plural: 'perfumers and spice dealers' },
  speziale: { singular: 'Apothecary & Herbalist', plural: 'apothecaries' },
  coronarius: { singular: 'Garland & Incense Seller', plural: 'garland and incense shops' },
  vitrarius: { singular: 'Glassblower', plural: 'glassblowing furnaces' },
  vetraio: { singular: 'Glassmaker', plural: 'glassmakers' },
  librarius: { singular: 'Bookseller & Copyist', plural: 'bookshops and scriptoria' },
  scriba: { singular: 'Notary & Scribe', plural: 'legal notaries and scribes' },
  notaio: { singular: 'Communal Notary', plural: 'notaries' },
  argentarius: { singular: 'Banker & Money-Changer', plural: 'bankers and money-changers' },
  cambiavalute: { singular: 'Money-Changer', plural: 'money-changers and bankers' },
  horrearius: { singular: 'Grain Warehouseman', plural: 'grain depots' },
  salinator: { singular: 'Salt & Garum Merchant', plural: 'salt and garum depots' },
  salumaio: { singular: 'Salted-Provision Seller', plural: 'provision dealers' },
  carpentarius: { singular: 'Wheelwright & Cart-Maker', plural: 'wheelwrights' },
  carpentiere: { singular: 'Carpenter', plural: 'carpenters' },
  lignarius: { singular: 'Timber Merchant', plural: 'timber yards' },
  navicularius: { singular: 'Tiber Boatman & Shipwright', plural: 'shipwrights and barge yards' },
  barcaiolo: { singular: 'River Boatman', plural: 'Tiber boatmen' },
  lanius: { singular: 'Butcher', plural: 'butchers' },
  macellaio: { singular: 'Butcher', plural: 'butchers' },
  piscarius: { singular: 'Fishmonger', plural: 'fishmongers' },
  pescivendolo: { singular: 'Fishmonger', plural: 'fishmongers' },
  holitor: { singular: 'Herb & Produce Seller', plural: 'produce and herb stalls' },
  ortolano: { singular: 'Market Gardener', plural: 'vegetable stalls' },
  olearius: { singular: 'Olive-Oil Merchant', plural: 'olive-oil dealers' },
  tonsor: { singular: 'Barber', plural: 'barbers' },
  tavern: { singular: 'Tavern', plural: 'taverns' },
}

export function formatTradeLabel(tradeId: string): string {
  const hit = TRADE_LABELS[tradeId.toLowerCase()]
  if (hit) return hit.singular
  return tradeId.replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase())
}

export function formatTradePlural(tradeId: string): string {
  const hit = TRADE_LABELS[tradeId.toLowerCase()]
  if (hit) return hit.plural
  return tradeId.replace(/_/g, ' ')
}

const ROOM_ROLE_MAP: Record<string, { role: string; stories: string[] }> = {
  // Shops & workshops
  pistrinum: {
    role: 'Bakery & Mill Shop',
    stories: [
      'A ground-floor neighborhood bakery (pistrinum): twin volcanic-stone donkey mills grind wheat before dawn while hot round panis quadratus loaves slide from the vaulted brick oven onto the street counter.',
      'Flour dust coats the timber counter of this working bakery; apprentices knead dough along stone troughs while neighbors queue at sunrise with clay tokens and bronze asses.',
    ],
  },
  thermopolium: {
    role: 'Streetfront Cookshop',
    stories: [
      'A lively corner cookshop (thermopolium) with marble-faced serving counter and sunken terracotta dolia steaming with spiced lentil stew, salted olives, and warm resinated wine.',
      'Local workers and travelers crowd this open-front tavern counter for hot barley porridge, roasted chickpeas, and watered wine poured from hanging amphorae.',
    ],
  },
  fullonica: {
    role: 'Laundry & Fullery Shop',
    stories: [
      'A busy fullery (fullonica): sunken stone treading vats scour woolen togas and tunics with fuller’s earth before garments dry on roof poles and get flattened in the screw press.',
      'Steam and lye rise from the tiled scouring basins of this neighborhood laundry, where weavers’ apprentices brush nap onto fresh wool with teasel combs.',
    ],
  },
  tinctoria: {
    role: 'Dyeing Workshop',
    stories: [
      'A colorful dyeworks (officina tinctoria) lined with brick-heated lead vats steeping madder root, saffron, woad, and costly Tyrian purple beside racks of dripping wool skeins.',
    ],
  },
  vestiaria: {
    role: 'Cloth & Silk Shop',
    stories: [
      'A refined textile shop (taberna vestiaria) where bolted Egyptian linen, dyed wool cloaks, and eastern silks are unfolded across cedar tables for inspecting buyers.',
    ],
  },
  coriaria: {
    role: 'Tannery & Leather Shop',
    stories: [
      'A working leather shop and tannery (coriaria): oak-bark tanning pits, scraping beams, and hanging ox hides supply sturdy caligae sandals, mule harnesses, and wine skins.',
    ],
  },
  faber: {
    role: 'Blacksmith & Forge',
    stories: [
      'A soot-darkened iron smithy (fabrica ferraria): glowing charcoal forge, iron anvil, and quenching trough ring with hammer blows shaping nails, locks, cart rims, and chisels.',
    ],
  },
  aeraria: {
    role: 'Bronzesmith Workshop',
    stories: [
      'A bronzesmith’s foundry (officina aeraria) casting oil lamps, bath strigils, tableware, and harness buckles in clay moulds beside burnishing benches.',
    ],
  },
  aurifex: {
    role: 'Goldsmith & Jeweler',
    stories: [
      'A guarded goldsmith’s atelier (officina aurificis) with delicate balance scales, chasing hammers, and locked chests holding gold leaf, engraved carnelians, and pearls.',
    ],
  },
  plumbaria: {
    role: 'Plumber & Pipe Foundry',
    stories: [
      'A hydraulic workshop (officina plumbaria) rolling stamped sheet-lead fistulae water pipes, bronze valves, and waterproof mortar for Roman fountains and baths.',
    ],
  },
  figulus: {
    role: 'Pottery & Kiln Workshop',
    stories: [
      'A potter’s workshop (officina figuli) with spinning kick-wheels, shelves of drying red-slip bowls and oil lamps, and a brick updraft kiln firing daily wares.',
    ],
  },
  marmoraria: {
    role: 'Marble & Stonecutters’ Yard',
    stories: [
      'A stonecutter’s shop (officina marmoraria) dusted in white travertine and Luna marble powder, where chisels carve moldings, threshold blocks, and inscribed dedication plaques.',
    ],
  },
  pictoria: {
    role: 'Painter & Mosaic Atelier',
    stories: [
      'An artist’s atelier (officina pictoris) stacked with bowls of yellow ochre, red cinnabar, Egyptian blue frit, and cut marble tesserae for frescoed walls and mosaic pavements.',
    ],
  },
  medica: {
    role: 'Physician & Apothecary',
    stories: [
      'A physician’s clinic and herbalist shop (taberna medica) stocked with dried Mediterranean herbs, glass phials of salves, bronze surgical instruments, and compounding mortars.',
    ],
  },
  coronaria: {
    role: 'Flower & Incense Shop',
    stories: [
      'A fragrant garland shop (taberna coronaria) weaving fresh laurel, myrtle, and rose crowns alongside brass scales weighing Arabian frankincense and myrrh.',
    ],
  },
  vitraria: {
    role: 'Glassblowing Workshop',
    stories: [
      'A glowing glassmaker’s studio (officina vitraria) where iron blowpipes draw molten natron glass into iridescent perfume flasks, beakers, and pale window panes.',
    ],
  },
  librarius: {
    role: 'Bookshop & Scriptorium',
    stories: [
      'A quiet bookshop (taberna libraria) with pigeonhole shelves of papyrus scrolls and parchment codices copied by scribes on low oak desks for senators and students.',
    ],
  },
  scriba: {
    role: 'Notary & Scribe Office',
    stories: [
      'A legal scribe’s office (taberna scribae) filled with bound wax writing tablets, bronze styli, and sealed contracts drafted for merchants, landlords, and petitioners.',
    ],
  },
  argentarius: {
    role: 'Banker & Money-Changer',
    stories: [
      'A money-changer’s counter (mensa argentaria) where silver denarii and gold solidi are tested on touchstones, weighed on brass balances, and logged in wax credit ledgers.',
    ],
  },
  horreum: {
    role: 'Grain & Freight Depot',
    stories: [
      'A ventilated grain and freight depot (horreum) storing stacked Ostian sacks, oil amphorae, and official bronze modius measures tracked on tally boards.',
    ],
  },
  salinae: {
    role: 'Salt & Fish-Sauce Depot',
    stories: [
      'A pungent riverfront depot (salinae & cetaria) trading coastal salt cakes, sealed amphorae of Spanish garum fish sauce, and barrels of salted Mediterranean tuna.',
    ],
  },
  carpentaria: {
    role: 'Wheelwright & Cart Shop',
    stories: [
      'A busy wheelwright’s shop (officina carpentaria) bending seasoned ash rims, fitting iron tires, and repairing wooden ox-yokes and heavy transport carts.',
    ],
  },
  navalia_shop: {
    role: 'Boatbuilder & Rope Loft',
    stories: [
      'A riverside shipwright and rope-maker’s loft (officina navalis) smelling of hot pine pitch, fresh oak ribs, and coiled hemp tow-lines for Tiber cargo barges.',
    ],
  },
  market: {
    role: 'Market Provision Stall',
    stories: [
      'A bustling streetfront provision shop selling fresh Latium greens, cured pork, salted Tiber fish, olives, and seasonal fruit weighed from wicker baskets.',
    ],
  },
  taberna: {
    role: 'Streetfront Shop',
    stories: [
      'A single-bay Roman streetfront shop (taberna) opening wide beneath a timber shutter onto the passing crowd, with workbench in front and a wooden mezzanine ladder behind.',
    ],
  },
  // Domestic & family living spaces
  atrium: {
    role: 'Family Reception Hall',
    stories: [
      'The bright central reception hall (atrium) of the household: rainwater falls through the open compluvium into a shallow marble basin (impluvium), flanked by family portraits and benches for morning visitors.',
      'Heart of the Roman home (atrium), where the paterfamilias greets clients at dawn and family members cross between the living quarters and the shaded garden beyond.',
    ],
  },
  peristylium: {
    role: 'Courtyard Garden',
    stories: [
      'A tranquil colonnaded inner garden (peristylium) planted with rosemary, laurel, and potted citrus around a trickling stone fountain — the private outdoor living room of the household.',
    ],
  },
  triclinium: {
    role: 'Family Dining Room',
    stories: [
      'The family dining room (triclinium): three cushioned couches arranged around a low mosaic-bordered table where evening meals of bread, olives, stew, and watered wine are shared by oil-lamp light.',
    ],
  },
  tablinum: {
    role: 'Family Study & Archive',
    stories: [
      'The household study and archive (tablinum) bridging atrium and garden, housing locked bronze strongboxes, estate ledgers, family seals, and wax-tablet records.',
    ],
  },
  cubiculum: {
    role: 'Family Bedroom',
    stories: [
      'A quiet private sleeping chamber (cubiculum) furnished with a timber bedframe, woven wool coverlets, a clothing chest, and a shuttered window overlooking the courtyard or street.',
    ],
  },
  culina: {
    role: 'Kitchen & Hearth',
    stories: [
      'The household kitchen (culina): a raised masonry hearth glowing with charcoal beneath bronze cauldrons and terracotta cooking pots, flanked by olive-oil amphorae and hanging herb bundles.',
    ],
  },
  lararium: {
    role: 'Household Shrine',
    stories: [
      'The domestic shrine (lararium) dedicated to the Lares and ancestral Penates, bearing small bronze figurines, fresh laurel sprigs, and daily offerings of incense, grain, and wine.',
    ],
  },
  oratorium: {
    role: 'Family Chapel',
    stories: [
      'A quiet Late Antique household prayer room (oratorium) lit by hanging glass oil lamps before a timber reading lectern and painted wall cross.',
    ],
  },
  cenaculum: {
    role: 'Family Living Area',
    stories: [
      'An upper-storey family living room (cenaculum) in this tenement block: wooden table, woven stools, sleeping alcoves behind linen curtains, and a portable charcoal brazier warming the family flat.',
      'A sunlit upstairs apartment living area where a working Roman family cooks simple lentil stews over a brazier, mends wool tunics by the shuttered window, and gathers by oil-lamp light after dusk.',
      'A tight-knit artisan household’s upstairs flat: a woven reed rug covers the timber boards beside a painted cedar dowry chest, hanging salt-fish baskets, and wax school tablets belonging to the children.',
      'Quiet corner living quarters rented by a river-dock porter and his family — wooden benches flank a scrubbed pine table set with red-slip bowls, figs, and a terracotta pitcher drawn from the street fountain below.',
      'A cheerful upper-floor family flat where a weaver’s wife works an upright warp-weighted loom by the open shutters while terracotta flowerpots of basil and rue line the wooden sill.',
      'An elderly veteran’s modest walk-up apartment with neatly stowed bronze discharge diplomas, a stout travel trunk, woven wool blankets on two narrow beds, and a small lararium shelf near the door.',
      'A scribe’s tidy rented chamber overlooking the neighborhood street: reed pens, inkhorns, and bundled wax accounts occupy a sunlit desk opposite the family sleeping pallets and pantry chest.',
      'A lively multi-generational tenement flat buzzing with laundry baskets, stacked wicker cradles, earthenware oil lamps, and neighbors trading bread and gossip across the timber balcony outside.',
    ],
  },
  garret: {
    role: 'Attic Tenant Living Area',
    stories: [
      'A modest timber-framed attic living room under the terracotta eaves, rented by day-laborers or young apprentices with straw mattresses, storage chests, and a small high window.',
    ],
  },
  cella_deserta: {
    role: 'Upper Storage Loft',
    stories: [
      'A quiet upper-storey storage room stacked with empty amphorae, spare timber, and dried grain after Late Antique population decline consolidated residents onto the lower floors.',
    ],
  },
  vestibulum: {
    role: 'Entrance Hall & Stair',
    stories: [
      'The street entry vestibule and tiled passage leading past the porter’s bench into the central courtyard and up the steep timber staircase to the family flats above.',
    ],
  },
  stairs: {
    role: 'Stairs & Landing',
    stories: [
      'A steep stone-and-timber stairwell (scalae) rising from the street vestibule to the upper residential floors, worn smooth in the center by tenants hauling water jugs, bread baskets, and firewood.',
      'A narrow internal flight of steps and timber landing connecting the busy ground-floor shop to the quieter family living quarters stacked overhead.',
    ],
  },
  scalae: {
    role: 'Stairs & Landing',
    stories: [
      'A steep stone-and-timber stairwell (scalae) linking the street vestibule to the upper floors, lit by a narrow shaft window and stacked with clay water jars along the landing.',
    ],
  },
  cella: {
    role: 'Storeroom & Pantry',
    stories: [
      'A cool stone-floored household pantry and storeroom lined with tall wine amphorae, olive-oil jars, salt pork barrels, and sacks of milled emmer wheat.',
    ],
  },
  store: {
    role: 'Storeroom & Pantry',
    stories: [
      'A dry stone-walled rear storeroom stacked with grain sacks, terracotta oil jars, spare trade stock, and household provisions kept cool behind the streetfront room.',
    ],
  },
  hut_hearth: {
    role: 'Family Hearth Room',
    stories: [
      'The warm central hearth room of an Iron Age hilltop hut: a sunken clay firepit bakes emmer flatbreads beneath the smoke-hole, flanked by sheepskin sleeping pallets, handmade impasto pots, and spinning spindles.',
      'Beaten-earth family living hall inside a thatched Latial cabin: glowing oak embers warm the wattle-and-daub interior as elders mend wooden herding crooks and women weave coarse wool cloth.',
    ],
  },
  hut_storage: {
    role: 'Grain & Loom Alcove',
    stories: [
      'A sheltered rear alcove inside the wattle-and-daub hut storing tall terracotta dolia of emmer wheat, dried figs, salted cheese, terracotta loom weights, and bronze sickles safely off the damp valley floor.',
      'The family’s dry pantry and tool corner beside the curved timber wall, lined with woven willow grain-baskets, spindle whorls, clay milk pitchers, and bundles of cured hill herbs.',
    ],
  },
  // Monumental rooms
  cella_templi: {
    role: 'Temple Sanctuary',
    stories: [
      'The sacred inner sanctuary (cella) housing the marble cult statue, votive bronze tripods, and fragrant frankincense drifting toward the coffered ceiling.',
    ],
  },
  presbyterium: {
    role: 'Church Sanctuary & Altar',
    stories: [
      'A consecrated Christian apse and altar sanctuary gleaming with gold-ground mosaics, marble chancel screens, and hanging bronze polycandelon lamps.',
    ],
  },
  navis: {
    role: 'Basilica Nave',
    stories: [
      'A soaring columned nave where citizens, petitioners, or worshippers gather beneath sunlit clerestory windows and polychrome marble pavements.',
    ],
  },
  narthex: {
    role: 'Church Entrance Porch',
    stories: [
      'A sheltered colonnaded entrance porch (narthex) where pilgrims, catechumens, and worshippers pause beside marble basins before entering the nave.',
    ],
  },
  baptisterium: {
    role: 'Baptistery & Chapel',
    stories: [
      'An octagonal marble baptistery and instruction chamber centered on a stepped immersion font beneath mosaic vaults and bronze oil lamps.',
    ],
  },
  diaconicon: {
    role: 'Vestry & Charity Pantry',
    stories: [
      'The church vestry and ecclesiastical charity storehouse (diaconicon), keeping liturgical vessels, registers, and bread and olive oil for the poor.',
    ],
  },
  pronaos: {
    role: 'Temple Columned Porch',
    stories: [
      'The marble-columned front porch (pronaos) where priests pour libations and citizens leave votive tablets beneath the temple pediment.',
    ],
  },
  porticus: {
    role: 'Shaded Colonnade',
    stories: [
      'A cool marble-columned gallery (porticus) sheltering strolling citizens, advocates, scholars, and civic inscriptions from noon sun and rain.',
    ],
  },
  tribunal: {
    role: 'Magistrate Dais',
    stories: [
      'A raised marble judicial tribunal where praetors and magistrates hear civil suits, seal contracts, and pronounce decrees before assembled citizens.',
    ],
  },
  rostra: {
    role: 'Speakers’ Platform',
    stories: [
      'A stepped travertine orators’ platform overlooking the Forum square where magistrates and senators address public assemblies.',
    ],
  },
  tabularium: {
    role: 'Civic Archive',
    stories: [
      'A vaulted masonry archive lined with timber scroll cupboards (armaria) preserving bronze law tablets, census rolls, and treasury ledgers.',
    ],
  },
  principia: {
    role: 'Garrison Command Hall',
    stories: [
      'The garrison headquarters (principia) housing unit standards, duty rosters, signal horns, and the legionary pay chest.',
    ],
  },
  armamentarium: {
    role: 'Armory & Weapons Vault',
    stories: [
      'A stoutly guarded military armory storing painted scuta shields, iron-tipped pila, helmets, and bronze fire-fighting gear in neat timber racks.',
    ],
  },
  valetudinarium: {
    role: 'Garrison Infirmary',
    stories: [
      'A clean garrison infirmary ward with linen-draped cots, herbal poultices, surgical bronze instruments, and ration stores.',
    ],
  },
  nave: {
    role: 'Public Assembly Hall',
    stories: [
      'A soaring columned nave where citizens, litigants, or worshippers gather beneath sunlit clerestory windows and polychrome marble pavements.',
    ],
  },
  caldarium: {
    role: 'Hot Bath Hall',
    stories: [
      'The vaulted steam-filled hot bath hall (caldarium), heated from below by hypocaust brick piers so bathers relax in steaming marble immersion pools.',
    ],
  },
  tepidarium: {
    role: 'Warm Bath Hall',
    stories: [
      'The warm transition hall (tepidarium) where Roman bathers pause on heated marble benches for olive-oil anointing and strigil scraping.',
    ],
  },
  frigidarium: {
    role: 'Cold Plunge Basilica',
    stories: [
      'The monumental cross-vaulted cold bath hall (frigidarium) centered on crystal-clear plunge pools framed by towering granite columns.',
    ],
  },
  palaestra: {
    role: 'Exercise Courtyard',
    stories: [
      'A sunlit colonnaded exercise court (palaestra) where citizens wrestle on raked sand, toss handballs, and debate philosophy in the portico shade.',
    ],
  },
  schola: {
    role: 'Guild Hall & Council Room',
    stories: [
      'A collegium guild meeting hall with marble membership plaques, shared banquet benches, and locked coffers holding the artisans’ mutual-aid fund.',
    ],
  },
  contubernium: {
    role: 'Soldiers’ Barrack Room',
    stories: [
      'An eight-man legionary barrack chamber (contubernium) divided into an outer armor-and-shield vestibule and an inner sleeping room with bunk frames and ration chest.',
    ],
  },
}

const MEDIEVAL_ROOM_ROLE_MAP: Record<string, { role: string; stories: string[] }> = {
  pistrinum: {
    role: 'Medieval Bakery (Forno)',
    stories: [
      'A vaulted medieval brick bakehouse (forno) built against ancient stone footings: bakers shovel crusty wheat loaves from a wood-fired stone oven onto wooden trays for morning parishioners.',
    ],
  },
  thermopolium: {
    role: 'Medieval Tavern (Osteria)',
    stories: [
      'A bustling medieval osteria and wine cellar with heavy chestnut tables, oak casks tapped for Castelli wine, and simmering iron cauldrons of bean soup and salted pork.',
    ],
  },
  taberna: {
    role: 'Medieval Workshop (Bottega)',
    stories: [
      'A stone-arched medieval artisan bottega opening directly onto the narrow lane beneath hinged wooden shutters, where master and apprentice shape goods at a scarred oak bench.',
    ],
  },
  faber: {
    role: 'Medieval Blacksmith (Fabbro)',
    stories: [
      'A soot-blackened medieval smithy (bottega del fabbro) glowing with charcoal embers as ironmongers forge door hinges, horseshoes, wagon bands, and dagger blades.',
    ],
  },
  fullonica: {
    role: 'Medieval Cloth & Dye Shop',
    stories: [
      'A medieval weaver and dyer’s workshop lined with wooden dye tubs, bolts of heavy wool cloth, and timber drying racks overlooking the cobbled lane.',
    ],
  },
  market: {
    role: 'Medieval Provision Stall',
    stories: [
      'A lively medieval neighborhood provision shop selling Tiber fish, fresh greens from the Disabitato gardens, salted cheese, and loaves piled in wicker hampers.',
    ],
  },
  cenaculum: {
    role: 'Medieval Family Living Hall',
    stories: [
      'An upper-storey medieval family living hall (sala) with heavy chestnut ceiling beams, a long trestle table, iron candlesticks, and shuttered windows looking down onto the rione lane.',
      'A warm timber-floored medieval family chamber (camera) furnished with a carved walnut wedding chest (cassone), woven wool wall hangings, and beds tucked behind heavy linen curtains.',
      'A sunlit medieval household hall where women spin linen thread beside the stone window seat while wooden cradles, copper water jugs, and loaves of country bread line the sideboard.',
      'An upper living room inside this medieval stone house: oak stools circle a glowing wall fireplace while glazed majolica bowls and leather-bound family ledgers rest on timber shelves.',
    ],
  },
  cubiculum: {
    role: 'Medieval Family Chamber',
    stories: [
      'A quiet medieval sleeping chamber (camera) furnished with a stout oak bedframe, wool coverlets, a locked iron-bound cassone chest, and wooden window shutters bolted at curfew.',
    ],
  },
  culina: {
    role: 'Medieval Kitchen & Hearth',
    stories: [
      'A smoke-darkened medieval kitchen (cucina): an open brick hearth hangs blackened iron cauldrons over oak logs beside glazed earthenware pitchers, dried sausages, and copper skillets.',
    ],
  },
  store: {
    role: 'Vaulted Cellar & Pantry',
    stories: [
      'A cool vaulted medieval cellar (cantina) built from reused brick and tufa, stacked with banded oak wine barrels, sacks of grain, cured hams, and firewood for winter.',
    ],
  },
  stairs: {
    role: 'Stone & Timber Stairwell',
    stories: [
      'A steep medieval stone-and-timber staircase (scala) climbing inside thick masonry walls from the vaulted street bottega to the protected family living rooms above.',
    ],
  },
  scalae: {
    role: 'Stone & Timber Stairwell',
    stories: [
      'A steep medieval stone-and-timber staircase (scala) linking the vaulted street cellar to the shuttered family living hall upstairs.',
    ],
  },
  principia: {
    role: 'Garrison Command Hall',
    stories: [
      'The fortified Captain’s Hall (Sala del Capitano) hung with baronial banners beside a stone hearth, iron-bound war chest, and watch rosters for the river bridge and walls.',
    ],
  },
  contubernium: {
    role: 'Medieval Guardroom',
    stories: [
      'A vaulted medieval guardroom (Corpo di Guardia) where Rione militia watchmen and papal men-at-arms share timber cots, oak benches, and iron-banded gear chests between shifts.',
    ],
  },
  armamentarium: {
    role: 'Armory & Weapons Vault',
    stories: [
      'A secure medieval armory vault (Camera d’Armi) racked with painted kite shields, steel-prod crossbows, iron halberds, and bolted arrow chests.',
    ],
  },
  valetudinarium: {
    role: 'Garrison Pantry & Cistern',
    stories: [
      'A stone-vaulted garrison pantry and rainwater cistern (Dispensa) stocked with oak provision casks, flour sacks, salted pork, and siege rations.',
    ],
  },
}

/** Return a plain-language role pill + rich lived-in room story for any interior room. */
export function roomRoleAndStory(
  kind: string,
  roomNameShown: string,
  purpose: string,
  floorIndex: number,
  seedKey: string,
  opts?: { culture?: Culture; year?: number },
): RoomStoryInfo {
  const isMedieval = opts?.culture === 'medieval' || (opts?.year !== undefined && opts.year >= 600 && opts.culture !== 'prehistoric')
  if (isMedieval && MEDIEVAL_ROOM_ROLE_MAP[kind]) {
    const entry = MEDIEVAL_ROOM_ROLE_MAP[kind]
    const pick = entry.stories[hashString(seedKey) % entry.stories.length]
    return { role: entry.role, story: pick }
  }
  const entry = ROOM_ROLE_MAP[kind]
  if (entry) {
    const pick = entry.stories[hashString(seedKey) % entry.stories.length]
    return { role: entry.role, story: pick }
  }
  if (/stair|scala/i.test(kind + ' ' + roomNameShown)) {
    return { role: 'Stairs & Landing', story: purpose }
  }
  if (/shop|taberna|bottega|forno|market|stall|workshop|officina|bakery|forge/i.test(kind + ' ' + roomNameShown)) {
    return { role: 'Shop & Workshop', story: purpose }
  }
  if (/bed|cubic|camera|sleep/i.test(kind + ' ' + roomNameShown)) {
    return { role: 'Family Bedroom', story: purpose }
  }
  if (/living|cenacul|sala|hall|salon|solar/i.test(kind + ' ' + roomNameShown)) {
    return { role: floorIndex > 0 ? 'Upper Family Living Area' : 'Family Living Area', story: purpose }
  }
  if (/kitchen|culin|cucin|hearth/i.test(kind + ' ' + roomNameShown)) {
    return { role: 'Kitchen & Hearth', story: purpose }
  }
  if (/court|garden|peristyl|cloister|yard/i.test(kind + ' ' + roomNameShown)) {
    return { role: 'Courtyard & Garden', story: purpose }
  }
  if (/store|cellar|cantin|pantry|horre|loft/i.test(kind + ' ' + roomNameShown)) {
    return { role: 'Storage & Pantry', story: purpose }
  }
  return {
    role: floorIndex === 0 ? 'Ground-Floor Room' : `Floor ${floorIndex + 1} Room`,
    story: purpose,
  }
}

export interface LotStoryInput {
  index: number
  culture: Culture
  kind: string
  floors: number
  wealth: number
  districtName: string
  districtId: string
  streetName?: string
  zoneName?: string
  tradeLabel?: string
  tradeWorker?: string
  from: number
  to: number
  eraMidYear: number
}

/** Generate a deterministic, historically grounded canonical building story saved in the baked era bundle. */
export function buildCanonicalLotStory(inp: LotStoryInput): string {
  const rng = makeRng(hashString(`lot-story|${inp.index}|${inp.districtId}|${inp.culture}|${inp.floors}`))
  const where = inp.streetName
    ? `along ${inp.streetName}`
    : inp.zoneName
      ? `in ${inp.zoneName.split('—')[0].trim()}`
      : inp.districtName
        ? `in ${inp.districtName}`
        : 'within the city fabric'
  const span =
    inp.from > -2000 && inp.to < 3000
      ? ` Standing from ${formatYear(inp.from)} to ${formatYear(inp.to)}.`
      : inp.from > -2000
        ? ` Built around ${formatYear(inp.from)}.`
        : ''

  if (inp.culture === 'prehistoric' || inp.kind === 'hut') {
    const flavors = [
      `Wattle-and-daub hilltop family hut ${where}: timber posts and a steeped thatch roof shelter a single smoky clay hearth room where grain is ground, wool is spun, and the family sleeps together above the marshy valleys below.`,
      `Oval Latial family cabin ${where} with beaten-earth floor, woven twig walls daubed in ochre clay, and storage dolia of emmer wheat and dried figs tucked beside the family hearth.`,
    ]
    return `${rng.pick(flavors)}${span}`
  }

  if (inp.districtId.startsWith('suburb-belt-') || (inp.wealth >= 0.72 && inp.floors <= 2 && inp.culture === 'roman')) {
    const flavors = [
      `Terraced Roman suburban villa ${where}: white limewashed porticoes and terracotta eaves frame a sunny peristyle garden, mosaic dining room (triclinium), and quiet upstairs family bedrooms overlooking olive and cypress slopes inside the Aurelian Wall.`,
      `Aristocratic courtyard domus ${where} set amid walled kitchen orchards: the ground floor receives guests in a painted atrium and study (tablinum), while the upper floor houses private family chambers and servants’ quarters.`,
    ]
    return `${rng.pick(flavors)}${span}`
  }

  if (inp.tradeLabel) {
    if (inp.floors >= 3) {
      const upperNote =
        inp.culture === 'medieval'
          ? `Above the vaulted stone workshop, ${inp.floors - 1} storeys of timber-beamed family living quarters and storage lofts rise toward the tiled eaves.`
          : `Above the streetfront shop, the first floor holds spacious family living quarters (cenacula) while the upper ${Math.max(1, inp.floors - 2)} storey${inp.floors - 2 === 1 ? '' : 's'} house working tenant families.`
      return `${inp.floors}-storey ${inp.kind} ${where} anchored by a busy ground-floor ${inp.tradeLabel}${inp.tradeWorker ? ` run by a neighborhood ${inp.tradeWorker}` : ''}. ${upperNote}${span}`
    }
    return `Streetfront ${inp.tradeLabel} and attached family house ${where}: the front bay opens directly to passing customers and carts, while the rear hearth room and upstairs sleeping loft serve as the ${inp.tradeWorker ? `${inp.tradeWorker}’s` : 'shopkeeper’s'} family living quarters.${span}`
  }

  if (inp.floors >= 3) {
    if (inp.culture === 'medieval') {
      return `${inp.floors}-storey medieval ${inp.kind} ${where}: thick brick-and-tufa ground vaults protect wine cellars and stables, with family solar halls and shuttered sleeping rooms stacked safely above the narrow lane.${span}`
    }
    return `${inp.floors}-storey residential ${inp.kind} ${where}: a shared street vestibule and steep interior staircase connect multiple stacked family living flats (cenacula) lit by shuttered windows and an inner lightwell.${span}`
  }

  if (inp.wealth >= 0.6) {
    if (inp.culture === 'medieval') {
      return `Substantial medieval stone ${inp.kind} ${where} built over ancient brick foundations: a vaulted cellar and reception courtyard below, with a timber-beamed family living hall (sala), kitchen hearth, and shuttered upper chambers.${span}`
    }
    return `Well-appointed courtyard ${inp.kind} ${where} with reception atrium, family dining room, domestic lararium shrine, kitchen hearth, and quiet family sleeping rooms arranged around a sunlit garden court.${span}`
  }

  if (inp.culture === 'medieval') {
    return `${inp.floors}-storey medieval neighborhood ${inp.kind} ${where} housing a Roman artisan family: vaulted ground cellar and entry, timber-beamed family living hall (sala), open hearth kitchen, and shuttered sleeping rooms overlooking the cobbled lane.${span}`
  }

  return `${inp.floors}-storey neighborhood ${inp.kind} ${where} housing a Roman working family: street entry passage, central hearth and living area, pantry storeroom, and modest sleeping chambers under terracotta tiles.${span}`
}

export interface StreetStoryInput {
  name: string
  latinName: string
  kind: 'consular_via' | 'guild_vicus' | 'clivus' | 'avenue' | 'alley'
  major: boolean
  zoneName?: string
  dominantTrades: string[]
  from: number
  to: number
  baseSummary: string
  eraYear?: number
  stage?: string
}

/** Generate a rich canonical street chronicle saved on every AtlasStreet in the baked world. */
export function buildCanonicalStreetStory(inp: StreetStoryInput): string {
  const isPrehistoric =
    inp.stage === 'village' ||
    (inp.eraYear !== undefined && inp.eraYear < -550) ||
    (inp.from < -550 && inp.to <= -450) ||
    /semita pagi|via collis/i.test(inp.latinName)
  const isMedieval =
    !isPrehistoric &&
    (inp.stage === 'medieval' ||
      (inp.eraYear !== undefined && inp.eraYear >= 600) ||
      inp.from >= 600)

  const tradeNames = [...new Set(inp.dominantTrades.slice(0, 3).map(formatTradePlural))]
  const tradeText = isPrehistoric
    ? ' Used daily by herders, potters, and hilltop families carrying water, firewood, and grain.'
    : tradeNames.length
      ? isMedieval
        ? ` Lined with medieval ${tradeNames.join(', ')} tucked into vaulted ground-floor botteghe.`
        : ` Known for ${tradeNames.join(', ')} opening under striped shop awnings.`
      : ''

  const traffic = isPrehistoric
    ? 'A packed-earth ridge footpath winding between thatched wattle-and-daub family huts, woven livestock pens, and hilltop hearths high above the marshy Tiber valleys.'
    : isMedieval
      ? inp.major
        ? 'Cobbled medieval thoroughfare weaving past repurposed ancient marble columns, fortified noble tower-houses, and parish workshops.'
        : 'Narrow cobbled medieval vicolo shaded by stone archways, timber upper balconies, and vaulted streetfront botteghe.'
      : inp.kind === 'consular_via'
        ? 'Heavy iron-rimmed supply wagons rumble along its polygonal basalt paving by night while litters, couriers, and merchants stream through by day.'
        : inp.kind === 'clivus'
          ? 'Steep stepped flagstones climb the hillside between retaining arches, vaulted shops, and terraced residences.'
          : inp.kind === 'guild_vicus'
            ? 'Crowded daylong with apprentices, guild masters, hawkers, and shoppers stepping under striped shop awnings.'
            : inp.major
              ? 'Wide paved thoroughfare lined with raised stone footways, public fountains, and busy ground-floor tabernae.'
              : 'Intimate neighborhood lane shaded by overhanging upper timber balconies, laundry lines, and corner compitum shrines.'
  const eraSpan =
    inp.from > -2000 && inp.to < 2000
      ? ` Active from ${formatYear(inp.from)} to ${formatYear(inp.to)}.`
      : ''
  return `${inp.baseSummary} ${traffic}${tradeText}${eraSpan}`
}
