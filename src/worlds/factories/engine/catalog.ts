import { gizaSite } from "./gizaSite";
import { historicallyGrounded } from "./history";
import { t } from "./i18n";
import type { Building, FactoryWorldId, Recipe, Scenario, Stock } from "./types";

const raw = (
  id: string,
  label: string,
  asset: string,
  item: string,
  cost = 70,
  interval = 3
): Building => ({
  id,
  label,
  asset,
  item,
  cost,
  interval,
  kind: "source",
  size: [6, 6],
  workers: 1,
  capacity: 40,
  supplyCost: 1,
  description: t(
    "Supplies finite resource batches. Connect a route to a workshop or store."
  ),
});

const process = (
  id: string,
  label: string,
  asset: string,
  recipe: string,
  cost = 120
): Building => ({
  id,
  label,
  asset,
  recipe,
  cost,
  kind: "process",
  size: [7, 7],
  workers: 2,
  capacity: 36,
  description: t(
    "Consumes the listed inputs, reserves them for a production cycle, then places finished goods in its output buffer."
  ),
});

const recipe = (
  id: string,
  label: string,
  inputs: Stock,
  outputs: Stock,
  seconds = 6,
  energy = 0
): Recipe => ({ id, label, inputs, outputs, seconds, energy });

const common = (_transport: string): Building[] => {
  void _transport;
  return [
  {
    id: "store",
    label: t("Warehouse"),
    asset: "warehouse",
    kind: "storage",
    size: [9, 9],
    cost: 110,
    workers: 1,
    capacity: 140,
    description: t(
      "Buffers any cargo. Set routes for each item; storage capacity is shared."
    ),
  },
  {
    id: "dispatch",
    label: t("Dispatch depot"),
    asset: "market",
    kind: "dispatch",
    size: [7, 7],
    cost: 100,
    workers: 1,
    capacity: 60,
    description: t(
      "Delivers the scenario’s final product against orders and earns operating credits."
    ),
  },
  {
    id: "welfare",
    label: t("Rest & provision station"),
    asset: "well",
    kind: "welfare",
    size: [4, 4],
    cost: 90,
    workers: 0,
    capacity: 0,
    description: t(
      "Improves crew welfare, reduces wear and prevents the throughput penalty from overstretched shifts."
    ),
  },
  {
    id: "power",
    label: t("Power station"),
    asset: "powerhouse",
    kind: "power",
    size: [7, 7],
    cost: 160,
    workers: 1,
    capacity: 0,
    power: 12,
    unlock: 1,
    description: t(
      "Provides 12 units of site power. Powered machinery shares the available supply."
    ),
  },
  ];
};

const S = (
  s: Omit<Scenario, "buildings"> & { buildings: Building[] }
): Scenario =>
  historicallyGrounded({
    ...s,
    buildings: [
      ...s.buildings,
      ...common(s.transport).map((b) =>
        s.id === "toyota" && b.id === "power"
          ? { ...b, asset: "electric-power" }
          : b
      ),
    ],
  });

export const firstWave: Scenario[] = [
  S({
    id: "eic",
    rank: 1,
    title: t("East India Company"),
    subtitle: "The tea warehouse",
    year: t("c. 1770"),
    location: t("London · Britain"),
    article: "East India Company",
    views: 1473643,
    wave: 1,
    hero: "eic",
    color: "#b77851",
    ground: "#a69e7f",
    water: true,
    carrier: "cart",
    transport: "Cargo lane",
    mechanic: "warehouse",
    description: t(
      "Unload tea, sort cargo and clear a crowded warehouse before the next auction."
    ),
    history: t(
      "The Company began in Asian spice trading and developed a large tea trade. Maritime cargo handling, storage and auctions linked distant producers to London consumers. Its commercial system also depended on colonial domination; later illegal opium exports helped finance tea and led to war."
    ),
    caveat: t(
      "This compact warehouse is an interpreted layout. Recipes, prices, batch sizes and time are game abstractions. Colonial violence and exploitation are historical context, never an efficiency upgrade."
    ),
    sources: [
      {
        title: "Royal Museums Greenwich · The Company and Asia",
        url: "https://www.rmg.co.uk/national-maritime-museum/attractions/traders-east-india-company-asia",
      },
      {
        title: "Boston Tea Party Ships & Museum · London tea auctions",
        url: "https://www.bostonteapartyship.com/tea-blog/the-london-tea-auction-1679-1998",
      },
      {
        title: "Library of Congress · Rocque’s London plan, 1746",
        url: "https://www.loc.gov/item/76696823/",
      },
    ],
    items: {
      tea: { label: t("Inbound tea"), color: "#738554", price: 2, shelfLife: 240 },
      timber: { label: t("Chest timber"), color: "#a8895c", price: 2 },
      chest: { label: t("Replacement packing case"), color: "#be9a65", price: 5 },
      cargo: { label: t("Auction tea chest"), color: "#59765c", price: 28 },
    },
    recipes: [
      recipe(
        "chests",
        t("Repair & replace packing cases"),
        { timber: 2 },
        { chest: 2 },
        7
      ),
      recipe("pack", t("Weigh & pack tea"), { tea: 3, chest: 1 }, { cargo: 1 }, 8),
    ],
    buildings: [
      raw("tea-port", t("Tea quay"), "dock", "tea", 90, 2),
      raw("timber", t("Timber yard"), "quarry", "timber"),
      process("chest-shop", t("Packing-case repair shop"), "sawmill", "chests"),
      process("packing", t("Tea weighing room"), "workshop", "pack"),
    ],
    goal: "cargo",
    targets: [12, 40, 100],
    event: {
      title: t("Late inbound vessel"),
      detail: t(
        "The tea quay pauses for 35 seconds. Keep a reserve in your warehouse."
      ),
      source: "tea-port",
      wait: {
        label: t("Wait for the ship"),
        detail: t(
          "Pack from the tea already in your workshops and warehouse until the vessel docks. No extra cost."
        ),
      },
      alternative: {
        label: t("Cart tea from another store"),
        detail: t(
          "Pay porters to cart chests already landed at another riverside warehouse. Tea keeps coming, at 3× the usual supply cost."
        ),
      },
    },
    objective: t(
      "Pack inbound tea into sound chests and send them to the Company’s London auctions."
    ),
    starter: { workshop: "chest-shop" },
  }),
  S({
    id: "giza",
    rank: 2,
    title: t("Giza pyramid works"),
    subtitle: "Stone, bread & the Nile",
    year: t("c. 2550 BCE"),
    location: t("Giza · Egypt"),
    article: "Great Pyramid of Giza",
    views: 1406193,
    wave: 1,
    hero: "giza",
    color: "#d3b57a",
    ground: "#cfb786",
    water: true,
    carrier: "sledge",
    transport: "Sledge route",
    mechanic: "provision",
    description: t(
      "Move limestone through the work yards and keep construction crews supplied with bread and beer."
    ),
    history: t(
      "Excavations at Giza reveal a substantial settlement serving pyramid construction, including bakeries. Bread and beer were staples in rations for royal labour projects. The logistics challenge joins stone preparation with food provisioning; the precise workforce and construction methods remain debated."
    ),
    caveat: t(
      "The geography follows archaeological plans, with distances compressed for play. The southern settlement combines Fourth Dynasty evidence; its exact Khufu-period plan, gallery roofs, construction methods and workforce totals remain uncertain."
    ),
    sources: [
      {
        title: "Ancient Egypt Research Associates · Feeding pyramid workers",
        url: "https://aeraweb.org/feeding-pyramid-workers/",
      },
      {
        title: "AERA · The workers’ settlement",
        url: "https://aeraweb.org/projects/",
      },
      {
        title: "AERA · Merer and waterborne limestone",
        url: "https://aeraweb.org/wp-content/uploads/2022/08/aeragram18_1.pdf",
      },
      {
        title: "National Museums Scotland · Great Pyramid casing stone",
        url: "https://www.nms.ac.uk/discover-catalogue/casing-stone-from-the-great-pyramid-of-giza",
      },
      ...gizaSite.sources,
    ],
    items: {
      water: { label: t("Water jar"), color: "#6b929f", price: 1 },
      beer: { label: t("Beer ration"), color: "#b18b4d", price: 4 },
      fuel: { label: t("Acacia fuel"), color: "#826244", price: 1 },
      stone: { label: t("Rough limestone"), color: "#ddd1b4", price: 2 },
      grain: { label: t("Emmer grain"), color: "#d5b369", price: 2 },
      bread: {
        label: t("Bread ration"),
        color: "#be8750",
        price: 5,
        shelfLife: 100,
      },
      block: { label: t("Dressed block"), color: "#eee4ca", price: 8 },
      placed: { label: t("Delivered stone course"), color: "#ebd9ae", price: 30 },
    },
    recipes: [
      recipe(
        "bread",
        t("Bake in heated bedja molds"),
        { grain: 2, fuel: 1 },
        { bread: 3 },
        6
      ),
      recipe(
        "brew",
        t("Prepare crew beer rations"),
        { grain: 1, water: 1 },
        { beer: 2 },
        7
      ),
      recipe("dress", t("Dress limestone"), { stone: 2 }, { block: 1 }, 7),
      recipe(
        "build",
        t("Supply the construction crew"),
        { block: 1, bread: 1, beer: 1 },
        { placed: 1 },
        8
      ),
    ],
    buildings: [
      raw("quarry", t("Limestone quarry"), "quarry", "stone", 60, 2),
      raw("grain", t("Grain receiving court"), "egypt-store", "grain"),
      raw("acacia", t("Acacia fuel store"), "market", "fuel", 60, 4),
      raw("stone-landing", t("Tura stone receiving court"), "egypt-store", "stone", 80, 5),
      raw("water", t("Water provisioning"), "well", "water", 50, 3),
      process("brewery", t("Workers’ brewery"), "egypt-brewery", "brew"),
      process("bakery", t("Workers’ bakery"), "egypt-bakery", "bread"),
      process("masons", t("Stone dressing yard"), "egypt-workshop", "dress"),
      process("construction", t("Construction crew"), "quarry", "build", 140),
    ],
    goal: "placed",
    targets: [12, 36, 90],
    event: {
      title: t("Nile delivery interruption"),
      detail: t(
        "Incoming grain pauses for 35 seconds. Feed the crews from stored reserves."
      ),
      source: "grain",
      wait: {
        label: t("Ration from the stores"),
        detail: t(
          "Bake and brew from the grain already in your workshops and stores until the boats return. No extra cost."
        ),
      },
      alternative: {
        label: t("Haul grain overland"),
        detail: t(
          "Pay porters to carry grain by land from other stores. Grain keeps coming, at 3× the usual supply cost."
        ),
      },
    },
    objective: t(
      "Feed the crews and deliver dressed stone to the pyramid, course by course."
    ),
    starter: { workshop: "masons" },
  }),
  S({
    id: "silk",
    rank: 3,
    title: t("Silk Road caravanserai"),
    subtitle: "An oasis between worlds",
    year: t("c. 1300"),
    location: t("Bukhara–Samarkand · Interpreted caravanserai"),
    article: "Silk Road",
    views: 907142,
    wave: 1,
    hero: "silk",
    color: "#83a9a6",
    ground: "#c8b089",
    water: false,
    carrier: "bactrian-camel",
    transport: "Caravan route",
    mechanic: "caravan",
    description: t(
      "Weave, pack and provision caravans. Water and transport capacity decide how far the trade can go."
    ),
    history: t(
      "Silk Roads cities and caravanserais served as places of rest, trade and exchange. The network carried textiles, ceramics, spices and many other goods. In arid regions, water management helped sustain trading settlements and travel."
    ),
    caveat: t(
      "This is a composite caravanserai, not a reconstruction of one named site. Caravans relayed goods through networks; the game compresses distances and trading times."
    ),
    sources: [
      {
        title: "UNESCO · Cities along the Silk Roads",
        url: "https://whc.unesco.org/en/list/1442/",
      },
      {
        title: "Uzbekistan UNESCO nomination · Rabati Malik",
        url: "https://whc.unesco.org/en/tentativelists/5308/",
      },
      {
        title: "IICAS · Rabati Malik heritage assessment, 2020, pp. 23–31, figures 14 & 16",
        url: "https://iicas.int/uploads/fit-books/1668723151-book.pdf",
      },
    ],
    items: {
      thread: { label: t("Silk thread"), color: "#ece4ce", price: 2 },
      water: { label: t("Water flask"), color: "#6094aa", price: 1 },
      cloth: { label: t("Silk bolt"), color: "#ad6561", price: 8 },
      spice: { label: t("Spice pouch"), color: "#c58c53", price: 3 },
      caravan: { label: t("Provisioned trade bale"), color: "#897595", price: 36 },
    },
    recipes: [
      recipe("weave", t("Weave silk bolts"), { thread: 2 }, { cloth: 1 }, 6),
      recipe(
        "pack",
        t("Pack & provision caravan"),
        { cloth: 1, spice: 1, water: 2 },
        { caravan: 1 },
        9
      ),
    ],
    buildings: [
      raw("silk-import", t("Silk receiving yard"), "market", "thread"),
      raw("spice-import", t("Spice receiving yard"), "market", "spice"),
      raw("water", t("Oasis well"), "well", "water", 60, 2),
      process("weaving", t("Weavers’ court"), "silk-loom", "weave"),
      process("packing", t("Caravan packing court"), "silk-workshop", "pack", 140),
    ],
    goal: "caravan",
    targets: [10, 30, 80],
    event: {
      title: t("Dry-season well rationing"),
      detail: t(
        "The well closes for 35 seconds. Water reserves keep caravans moving."
      ),
      source: "water",
      wait: {
        label: t("Keep to the ration"),
        detail: t(
          "Provision caravans from the water already stored in the courts until the well reopens. No extra cost."
        ),
      },
      alternative: {
        label: t("Hire water carriers"),
        detail: t(
          "Pay carriers to bring water from farther away. Water keeps coming, at 3× the usual supply cost."
        ),
      },
    },
    objective: t(
      "Weave silk, provision caravans with water and spice, and send trade bales on along the road."
    ),
    starter: { workshop: "weaving" },
  }),
];

export const secondWave: Scenario[] = [
  S({
    id: "voc",
    rank: 4,
    title: t("Dutch East India Company"),
    subtitle: "The spice warehouses",
    year: t("c. 1650"),
    location: t("Amsterdam · Netherlands"),
    article: "Dutch East India Company",
    views: 869005,
    wave: 2,
    hero: "voc",
    color: "#ad805f",
    ground: "#9d9e7a",
    water: true,
    carrier: "cart",
    transport: "Harbour cargo lane",
    mechanic: "warehouse",
    description: t(
      "Dry pepper, build barrels and consolidate maritime spice cargo before dispatch."
    ),
    history: t(
      "The VOC expanded Asian trading networks and controlled spice-producing territories through violence. Cargoes of spices and other goods passed through maritime ports and warehouses. Colonial slavery and coercion were part of this trading system."
    ),
    caveat: t(
      "This warehouse game compresses an international network. Its fictional contracts do not represent fair historical trading conditions; the context of slavery and colonial violence remains visible."
    ),
    sources: [
      {
        title: "Rijksmuseum · Colonial trade",
        url: "https://www.rijksmuseum.nl/nl/collectie/node/Koloniale-handel--cdb1c6c24821429e98dca0e4264e9172",
      },
      {
        title: "Blaeu · Amsterdam plan, 1649 (BNE print)",
        url: "https://commons.wikimedia.org/wiki/File:Map_of_Amsterdam_-_Amstelodami_Celeberrimi_Hollandiae_Emporii_Delineatio_Nova_(J.Blaeu,_1649).jpg",
      },
      {
        title: "Amsterdam City Archives · Changes between 1649 and 1657",
        url: "https://www.amsterdam.nl/stadsarchief/stukken/kaarten/amsterdam-1657/",
      },
    ],
    items: {
      pepper: {
        label: t("Pepper sacks"),
        color: "#635743",
        price: 2,
        shelfLife: 220,
      },
      timber: { label: t("Stave timber"), color: "#ab895e", price: 2 },
      dry: { label: t("Dried pepper"), color: "#7c644c", price: 8 },
      barrel: { label: t("Spice barrel"), color: "#98754f", price: 6 },
      cargo: { label: t("Export spice lot"), color: "#bd8851", price: 34 },
    },
    recipes: [
      recipe(
        "dry",
        t("Inspect & grade received pepper"),
        { pepper: 2 },
        { dry: 1 },
        7
      ),
      recipe("cooper", t("Cooperage"), { timber: 2 }, { barrel: 2 }, 7),
      recipe(
        "pack",
        t("Pack spice cargo"),
        { dry: 1, barrel: 1 },
        { cargo: 1 },
        8
      ),
    ],
    buildings: [
      raw("pepper-port", t("Spice unloading quay"), "dock", "pepper", 90, 2),
      raw("timber", t("Stave timber yard"), "quarry", "timber"),
      process("drying", t("Pepper grading court"), "workshop", "dry"),
      process("cooper", t("Barrel cooperage"), "sawmill", "cooper"),
      process("packing", t("Cargo consolidation"), "warehouse", "pack"),
    ],
    goal: "cargo",
    targets: [12, 36, 90],
    event: {
      title: t("Harbour congestion"),
      detail: t("The spice quay pauses for 35 seconds. Keep a dry-cargo reserve."),
      source: "pepper-port",
    },
  }),
  S({
    id: "qin",
    rank: 5,
    title: t("Terracotta Army workshops"),
    subtitle: "Clay, fire & inspection",
    year: t("c. 220 BCE"),
    location: t("Lishan · Qin China"),
    article: "Terracotta Army",
    views: 841206,
    wave: 2,
    hero: "qin",
    color: "#c07b5b",
    ground: "#ac9973",
    water: false,
    carrier: "cart",
    transport: "Workshop haulage",
    mechanic: "quality",
    description: t(
      "Prepare clay, form figures, fire batches and finish them under a strict inspection regime."
    ),
    history: t(
      "The Terracotta Army formed part of the First Qin Emperor’s mausoleum. Archaeological research investigates the organisation of the workshops and the methods behind its clay figures and bronze equipment. This game explores coordination between craft stages."
    ),
    caveat: t(
      "The recipes are an interpreted teaching model, not a recovered workshop schedule. The imperial project involved coercive labour; the game does not reward coercion."
    ),
    sources: [
      {
        title: "UCL · Imperial Logistics research project",
        url: "https://www.ucl.ac.uk/terracotta-army/the-terracotta-army",
      },
      {
        title: "UNESCO · Mausoleum of the First Qin Emperor",
        url: "https://whc.unesco.org/en/list/441",
      },
      {
        title: "UCL · Lacquer and pigments research",
        url: "https://www.ucl.ac.uk/news/2019/apr/scientists-shed-light-preservation-mystery-terracotta-army-weapons",
      },
      {
        title: "Quinn et al. · Mausoleum site and geological plan, figure 1",
        url: "https://discovery.ucl.ac.uk/1570749/1/Quinn-P_building%20the%20Terracotta%20Army_.pdf",
      },
    ],
    items: {
      lacquer: { label: t("Lacquer ground"), color: "#734732", price: 2 },
      clay: { label: t("Raw clay"), color: "#b88b68", price: 1 },
      fuel: { label: t("Kiln fuel"), color: "#66503d", price: 1 },
      pigment: { label: t("Pigment"), color: "#b45f4c", price: 2 },
      formed: { label: t("Formed clay figure"), color: "#b3896b", price: 6 },
      fired: { label: t("Fired figure"), color: "#ac7456", price: 12 },
      warrior: { label: t("Finished warrior"), color: "#a78168", price: 40 },
    },
    recipes: [
      recipe("form", t("Form & assemble figure"), { clay: 3 }, { formed: 1 }, 7),
      recipe(
        "fire",
        t("Fire a kiln batch"),
        { formed: 1, fuel: 2 },
        { fired: 1 },
        9
      ),
      recipe(
        "finish",
        t("Lacquer, paint & inspect"),
        { fired: 1, lacquer: 1, pigment: 1 },
        { warrior: 1 },
        8
      ),
    ],
    buildings: [
      raw("clay-pit", t("Clay preparation yard"), "quarry", "clay", 60, 2),
      raw("fuel", t("Fuel store"), "market", "fuel", 60, 2),
      raw("pigment", t("Pigment store"), "market", "pigment"),
      raw("lacquer", t("Lacquer store"), "market", "lacquer"),
      process("forming", t("Figure forming workshop"), "qin-workshop", "form"),
      process("kilns", t("Firing kiln"), "kiln", "fire"),
      process("finishing", t("Finishing & inspection"), "qin-workshop", "finish"),
    ],
    goal: "warrior",
    targets: [10, 30, 75],
    event: {
      title: t("Kiln fuel delay"),
      detail: t(
        "Fuel deliveries pause for 35 seconds. Inspect tool wear while the kilns wait."
      ),
      source: "fuel",
      wait: {
        label: t("Let the kilns wait"),
        detail: t(
          "Fire with the fuel already at the kilns, and use the pause to repair worn tools. No extra cost."
        ),
      },
      alternative: {
        label: t("Buy fuel from farther away"),
        detail: t(
          "Pay for fuel from a more distant supply. The kilns keep firing, at 3× the usual supply cost."
        ),
      },
    },
    objective: t(
      "Form, fire, paint and inspect clay figures for the First Emperor’s mausoleum."
    ),
    starter: { workshop: "forming" },
  }),
  S({
    id: "hanse",
    rank: 6,
    title: t("Hanseatic trading port"),
    subtitle: "Salt, fish & merchant houses",
    year: t("c. 1350"),
    location: t("Lübeck · Baltic network"),
    article: "Hanseatic League",
    views: 486732,
    wave: 2,
    hero: "hanse",
    color: "#a17e59",
    ground: "#939b77",
    water: true,
    carrier: "cart",
    transport: "Kontor cargo lane",
    mechanic: "warehouse",
    description: t(
      "Preserve fish, consolidate cloth and provision outbound merchant cargoes."
    ),
    history: t(
      "The Hanse connected merchants and trading towns across northern Europe. Ports and merchant houses organised goods moving through a network of maritime and inland routes. This scenario models a compact port serving that trade."
    ),
    caveat: t(
      "The port is an interpretation of the network, rather than a surveyed reconstruction of medieval Lübeck. Fish preservation and quantities are simplified gameplay recipes."
    ),
    sources: [
      {
        title: "European Hansemuseum · The museum and Hanse research",
        url: "https://www.hansemuseum.eu/en/the-museum/",
      },
      {
        title: "Lübeck museums · Salt storage and herring trade",
        url: "https://museen.luebeck.de/de/stadtleben/tourismus/luebeck/sehenswuerdigkeiten/historische-gebaeude/die-salzspeicher.html",
      },
      {
        title: "UNESCO · Lübeck’s medieval street and courtyard structure",
        url: "https://whc.unesco.org/en/list/272",
      },
      {
        title: "St Mary’s parish · Construction completed in 1351",
        url: "https://www.kirche-ll.de/gemeinden/innenstadtgemeinden/st-marien/geschichte.html",
      },
    ],
    items: {
      fish: {
        label: t("Fresh herring"),
        color: "#7f999b",
        price: 1,
        shelfLife: 70,
      },
      salt: { label: t("Salt sack"), color: "#e7dfcf", price: 1 },
      cloth: { label: t("Cloth bale"), color: "#879ba2", price: 3 },
      cured: { label: t("Salted herring barrel"), color: "#a58460", price: 10 },
      cargo: { label: t("Merchant cargo lot"), color: "#b09b71", price: 32 },
    },
    recipes: [
      recipe(
        "cure",
        t("Salt & barrel fish"),
        { fish: 3, salt: 1 },
        { cured: 1 },
        7
      ),
      recipe(
        "trade",
        t("Consolidate merchant cargo"),
        { cured: 1, cloth: 1 },
        { cargo: 1 },
        7
      ),
    ],
    buildings: [
      raw("fish-quay", t("Fishing quay"), "dock", "fish", 70, 2),
      raw("salt", t("Salt receiving house"), "market", "salt"),
      raw("cloth", t("Cloth receiving house"), "warehouse", "cloth"),
      process("curing", t("Fish salting house"), "workshop", "cure"),
      process("packing", t("Merchant packing house"), "warehouse", "trade"),
    ],
    goal: "cargo",
    targets: [12, 36, 90],
    event: {
      title: t("Fishing fleet held in harbour"),
      detail: t(
        "Fish landings pause for 35 seconds. Stored salted barrels maintain trade."
      ),
      source: "fish-quay",
    },
  }),
  S({
    id: "canal",
    rank: 7,
    title: t("Grand Canal grain network"),
    subtitle: "The imperial granaries",
    year: t("c. 1415"),
    location: t("China · Interpreted canal port"),
    article: "Grand Canal (China)",
    views: 167150,
    wave: 2,
    hero: "canal",
    color: "#779a96",
    ground: "#9eab7d",
    water: true,
    carrier: "cart",
    transport: "Port transfer lane",
    mechanic: "canal",
    description: t(
      "Load grain barges, pass lock crews and dry the cargo before it reaches the granaries."
    ),
    history: t(
      "The Grand Canal linked major river basins and served the imperial transport of grain and strategic materials. Its Caoyun system coordinated grain transport, taxation and traffic control over a large waterway network."
    ),
    caveat: t(
      "One compact canal yard represents a much larger system. The lock’s water consumption, grain drying recipe and four-barge traffic limit are teaching abstractions."
    ),
    sources: [
      {
        title: "UNESCO · The Grand Canal",
        url: "https://whc.unesco.org/en/list/1443",
      },
      {
        title: "Tan et al. · Nanwang hydraulic landscape and historical map comparator",
        url: "https://www.nature.com/articles/s40494-025-02109-8",
      },
    ],
    items: {
      grain: {
        label: t("Tribute grain"),
        color: "#d2b673",
        price: 2,
        shelfLife: 220,
      },
      water: { label: t("Lock water"), color: "#639aab", price: 1 },
      passed: { label: t("Lock-cleared grain"), color: "#c9b176", price: 7 },
      dry: { label: t("Dried granary grain"), color: "#d1b77e", price: 26 },
    },
    recipes: [
      recipe(
        "lock",
        t("Lock & account for barge cargo"),
        { grain: 3, water: 1 },
        { passed: 2 },
        8
      ),
      recipe("dry", t("Dry & store imperial grain"), { passed: 2 }, { dry: 2 }, 8),
    ],
    buildings: [
      raw("grain-quay", t("Grain barge landing"), "dock", "grain", 70, 2),
      raw("water", t("Lock reservoir"), "well", "water", 70, 3),
      process("locks", t("Lock & tally station"), "dock", "lock"),
      process("drying", t("Granary drying floor"), "granary", "dry"),
    ],
    goal: "dry",
    targets: [20, 60, 150],
    event: {
      title: t("Upstream delivery interruption"),
      detail: t(
        "The grain landing pauses for 35 seconds. Storage absorbs the interruption."
      ),
      source: "grain-quay",
    },
  }),
  S({
    id: "toyota",
    rank: 8,
    title: t("Toyota production system"),
    subtitle: "Build only what comes next",
    year: t("c. 1965"),
    location: t("Toyota City · Japan"),
    article: "Toyota Production System",
    views: 89400,
    wave: 2,
    hero: "toyota",
    color: "#8eaaa0",
    ground: "#a3ad90",
    water: false,
    carrier: "parts-trolley",
    transport: "Parts transfer lane",
    mechanic: "assembly",
    description: t(
      "Balance stamping, engines and final assembly using pull replenishment and small safety buffers."
    ),
    history: t(
      "Toyota developed pull replenishment and Kanban to supply the next process with the parts it needed. During the 1950s and 1960s, set-quantity delivery, synchronised processes and continuous flow reduced intermediate stocks. The game models a small production cell."
    ),
    caveat: t(
      "This is an interpretation of the production system, not a replica of a specific plant. Power, cycle times and component counts are abstract. Pull routes replenish one cycle plus the safety buffer you choose."
    ),
    sources: [
      {
        title: "Toyota · Production system historical timeline",
        url: "https://www.toyota-global.com/company/history_of_toyota/75years/common/pdf/production_system.pdf",
      },
      {
        title: "Toyota Corporate Archives · Motomachi 1959 and Kamigo 1965 aerial photographs",
        url: "https://global.toyota/en/downloadable-assets/corporate-archives/facility/",
      },
    ],
    items: {
      steel: { label: t("Steel sheet"), color: "#82979d", price: 2 },
      parts: { label: t("Engine components"), color: "#6c7f82", price: 2 },
      body: { label: t("Stamped body"), color: "#879baa", price: 9 },
      engine: { label: t("Assembled engine"), color: "#688181", price: 10 },
      car: { label: t("Completed car"), color: "#638697", price: 48 },
    },
    recipes: [
      recipe("stamp", t("Stamp body panels"), { steel: 3 }, { body: 1 }, 7, 2),
      recipe(
        "engine",
        t("Assemble powertrain"),
        { parts: 3 },
        { engine: 1 },
        8,
        2
      ),
      recipe(
        "assembly",
        t("Final vehicle assembly"),
        { body: 1, engine: 1 },
        { car: 1 },
        10,
        3
      ),
    ],
    buildings: [
      raw("steel", t("Steel receiving bay"), "market", "steel", 70, 2),
      raw("parts", t("Parts receiving bay"), "warehouse", "parts", 70, 2),
      process("stamping", t("Body stamping press"), "industrial-press", "stamp"),
      process("engines", t("Engine assembly cell"), "industrial-engine", "engine"),
      process(
        "assembly",
        t("Final assembly line"),
        "industrial-assembly",
        "assembly",
        150
      ),
    ],
    goal: "car",
    targets: [10, 30, 75],
    event: {
      title: t("Supplier interruption"),
      detail: t(
        "Engine components pause for 35 seconds. Adjust the Kanban safety buffer."
      ),
      source: "parts",
    },
  }),
  S({
    id: "mint",
    rank: 9,
    title: t("Royal Mint at Tower Hill"),
    subtitle: "Metal to money",
    year: t("c. 1810"),
    location: t("London · Britain"),
    article: "Royal Mint",
    views: 89070,
    wave: 2,
    hero: "mint",
    color: "#c4b17e",
    ground: "#a3a18d",
    water: false,
    carrier: "cart",
    transport: "Mint transfer lane",
    mechanic: "quality",
    description: t(
      "Melt metal, roll coin blanks and strike inspected batches with steam-driven presses."
    ),
    history: t(
      "The Royal Mint moved to purpose-built premises at Tower Hill in 1810. The move provided room for steam-powered machinery and expanded coin production. This game follows a simplified sequence from metal to coin blanks and inspected coins."
    ),
    caveat: t(
      "The generic metal and coin recipes do not reproduce a particular historical alloy, denomination or minting tolerance. Inspection and maintenance represent process quality at game scale."
    ),
    sources: [
      {
        title: "Royal Mint Museum · The Royal Mint at Tower Hill",
        url: "https://www.royalmintmuseum.org.uk/collection/regency-collection/the-royal-mint-at-tower-hill/",
      },
      {
        title: "Royal Mint Museum · Evolution of coinage",
        url: "https://production.royalmintmuseum.org.uk/stories/collect/the-evolution-of-coinage/",
      },
      {
        title: "Royal Mint Museum · Proposed offices and assay-wing plan, 1804",
        url: "https://artsandculture.google.com/asset/plans-for-the-new-royal-mint-building-at-tower-hill-unknown/1gFhmQn0pflRpQ",
      },
      {
        title: "Royal Mint Museum · Tower Hill frontage, 1810",
        url: "https://www.royalmintmuseum.org.uk/journal/british-monarchs/george-iii/",
      },
    ],
    items: {
      metal: { label: t("Coinage metal"), color: "#bdb4a0", price: 2 },
      fuel: { label: t("Furnace fuel"), color: "#66574c", price: 1 },
      ingot: { label: t("Rolled strip"), color: "#bcb39a", price: 7 },
      blank: { label: t("Coin blanks"), color: "#c6b992", price: 8 },
      coin: { label: t("Inspected coin batch"), color: "#d4b76c", price: 38 },
    },
    recipes: [
      recipe(
        "melt",
        t("Melt & roll metal"),
        { metal: 3, fuel: 1 },
        { ingot: 1 },
        7
      ),
      recipe("cut", t("Cut coin blanks"), { ingot: 1 }, { blank: 2 }, 7, 2),
      recipe(
        "strike",
        t("Strike & inspect coins"),
        { blank: 2 },
        { coin: 1 },
        8,
        3
      ),
    ],
    buildings: [
      raw("metal", t("Bullion receiving yard"), "market", "metal", 70, 2),
      raw("fuel", t("Furnace fuel yard"), "quarry", "fuel"),
      process("rolling", t("Melting & rolling shop"), "foundry", "melt"),
      process("blanks", t("Blank cutting press"), "press", "cut"),
      process("striking", t("Coin striking room"), "press", "strike"),
    ],
    goal: "coin",
    targets: [12, 36, 90],
    event: {
      title: t("Bullion delivery delay"),
      detail: t(
        "Metal receipts pause for 35 seconds. Keep a controlled blank reserve."
      ),
      source: "metal",
    },
  }),
  S({
    id: "venice",
    rank: 10,
    title: t("Venetian Arsenal"),
    subtitle: "Build a fleet, one craft at a time",
    year: t("c. 1560"),
    location: t("Venice · Republic of Venice"),
    article: "Venetian Arsenal",
    views: 76536,
    wave: 2,
    hero: "venice",
    color: "#ba7e5c",
    ground: "#a4a18a",
    water: true,
    carrier: "cart",
    transport: "Arsenal transfer lane",
    mechanic: "provision",
    description: t(
      "Coordinate carpenters, rope makers and shipwrights to outfit a vessel at the basin."
    ),
    history: t(
      "The Venetian Arsenal brought together shipbuilding and related crafts. Blacksmiths, rope makers, carpenters and shipbuilders supplied vessels for the Republic. Changes in naval techniques later altered its docks, canals and sheds."
    ),
    caveat: t(
      "The game uses a compressed workshop yard. A vessel takes a small symbolic set of components; the often-repeated one-ship-a-day claim is not assumed as an ordinary historical production rate."
    ),
    sources: [
      {
        title: "City of Venice · History of the Arsenal",
        url: "https://saloneartigianato.venezia.it/en/larsenale-di-venezia/",
      },
      {
        title: "City of Venice · Castello and the 1460 land gate",
        url: "https://www.veneziaunica.it/it/cosa-fare-a-venezia/itinerari/castello-arte-navale-e-tradizioni",
      },
      {
        title: "Italian Navy · Arsenal gateway chronology",
        url: "https://www.marina.difesa.it/media-cultura/Notiziario-online/Pagine/20170530_orologio_arsenale.aspx",
      },
      {
        title: "Italian Navy · The later monumental enclosure",
        url: "https://www.marina.difesa.it/media-cultura/Notiziario-online/Pagine/20241004_Il-restauro-del-cancello-monumentale-dell%E2%80%99Arsenale-di-Venezia.aspx",
      },
      {
        title: "Italian Navy Historical Office · Venetian vessels, pp. 3 and 29–30",
        url: "https://www.marina.difesa.it/media-cultura/editoria/bollettino/Documents/2011/dicembre/santarini.pdf",
      },
      {
        title: "National Gallery of Art · De’ Barbari’s Arsenal and Castello, 1500",
        url: "https://www.nga.gov/artworks/37055-view-venice-lower-right-block",
      },
    ],
    items: {
      timber: { label: t("Ship timber"), color: "#9d7a55", price: 2 },
      hemp: { label: t("Hemp fibre"), color: "#af9e6e", price: 2 },
      iron: { label: t("Iron fittings"), color: "#70858a", price: 2 },
      hull: { label: t("Hull section"), color: "#98724d", price: 10 },
      rig: { label: t("Rigging kit"), color: "#c0ab80", price: 9 },
      ship: { label: t("Outfitted vessel"), color: "#bc9668", price: 50 },
    },
    recipes: [
      recipe(
        "hull",
        t("Shape & assemble hull"),
        { timber: 3, iron: 1 },
        { hull: 1 },
        8
      ),
      recipe("rig", t("Twist rope & prepare rigging"), { hemp: 3 }, { rig: 1 }, 7),
      recipe(
        "outfit",
        t("Outfit at the basin"),
        { hull: 1, rig: 1 },
        { ship: 1 },
        12
      ),
    ],
    buildings: [
      raw("timber", t("Timber landing"), "dock", "timber", 70, 2),
      raw("hemp", t("Hemp warehouse"), "market", "hemp", 70, 2),
      raw("iron", t("Fittings store"), "warehouse", "iron"),
      process("hulls", t("Shipwrights’ shed"), "sawmill", "hull"),
      process("ropes", t("Rope walk"), "loom", "rig"),
      process("outfitting", t("Outfitting basin"), "dock", "outfit", 150),
    ],
    goal: "ship",
    targets: [10, 30, 75],
    event: {
      title: t("Timber fleet delay"),
      detail: t(
        "Timber landings pause for 35 seconds. Hull and rigging buffers keep outfitting moving."
      ),
      source: "timber",
    },
  }),
  S({
    id: "woolwich",
    rank: 11,
    title: t("Royal Arsenal, Woolwich"),
    subtitle: "Foundry, machine shop & proof",
    year: t("c. 1850"),
    location: t("Woolwich · Britain"),
    article: "Royal Arsenal",
    views: 66111,
    wave: 2,
    hero: "woolwich",
    color: "#a37c5e",
    ground: "#a29e83",
    water: true,
    carrier: "cart",
    transport: "Foundry transfer lane",
    mechanic: "quality",
    description: t(
      "Cast blanks, machine them and inspect finished ordnance before it enters the stores."
    ),
    history: t(
      "The Royal Arsenal combined manufacture, proof, inspection and storage of cannon and shot. Workshops and factories developed around the Woolwich site. This scenario explores the logistics of that industrial sequence."
    ),
    caveat: t(
      "This is a logistics simulation with abstract ordnance units. The recipes contain no weapon-making measurements, compositions or instructions, and the site layout is interpreted."
    ),
    sources: [
      {
        title: "Visit Greenwich · Royal Arsenal",
        url: "https://www.visitgreenwich.org.uk/woolwich/royal-arsenal",
      },
      {
        title: "Survey of London · Royal Arsenal dated plans and buildings, volume 48 chapter 3",
        url: "https://www.ucl.ac.uk/bartlett/architecture/research/histories-and-theories-architecture/survey-london/woolwich",
      },
    ],
    items: {
      iron: { label: t("Foundry metal"), color: "#7f8e91", price: 2 },
      fuel: { label: t("Foundry fuel"), color: "#5f5246", price: 1 },
      cast: { label: t("Cast blank"), color: "#857f72", price: 8 },
      machined: { label: t("Machined unit"), color: "#7f969c", price: 12 },
      ordnance: { label: t("Inspected ordnance"), color: "#74888c", price: 40 },
    },
    recipes: [
      recipe(
        "cast",
        t("Cast foundry blanks"),
        { iron: 3, fuel: 2 },
        { cast: 1 },
        8
      ),
      recipe("machine", t("Machine castings"), { cast: 1 }, { machined: 1 }, 8, 2),
      recipe(
        "proof",
        t("Inspect & release to stores"),
        { machined: 1 },
        { ordnance: 1 },
        9
      ),
    ],
    buildings: [
      raw("metal", t("Metal receiving quay"), "dock", "iron", 70, 2),
      raw("fuel", t("Fuel yard"), "quarry", "fuel", 70, 2),
      process("foundry", t("Casting foundry"), "foundry", "cast"),
      process("machine", t("Machining shop"), "press", "machine"),
      process("inspection", t("Inspection & proof yard"), "cannon", "proof"),
    ],
    goal: "ordnance",
    targets: [10, 30, 80],
    event: {
      title: t("Foundry fuel interruption"),
      detail: t(
        "Fuel deliveries pause for 35 seconds. Keep casting buffers and repair worn tools."
      ),
      source: "fuel",
    },
  }),
];

export const scenarios: Scenario[] = [...firstWave, ...secondWave];

/** Withheld from the original 4-world featured Mused listing; all 11 definitions remain active in citygen. */
export const hiddenScenarios = new Set([
  "voc",
  "hanse",
  "canal",
  "toyota",
  "mint",
  "woolwich",
  "venice",
]);

export const listedScenarios = scenarios.filter((s) => !hiddenScenarios.has(s.id));

export function scenarioById(id: string): Scenario | undefined {
  return scenarios.find((s) => s.id === id);
}

export function requireScenario(id: FactoryWorldId | string): Scenario {
  const found = scenarioById(id);
  if (!found) throw new Error(`Unknown factory scenario: ${id}`);
  return found;
}

export function definition(s: Scenario, n: { type: string }): Building {
  const d = s.buildings.find((b) => b.id === n.type);
  if (!d) throw new Error(`Unknown building ${n.type}`);
  return d;
}
