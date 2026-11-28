// Complete typed catalog MUSED_FARMS porting Mused's 4 ancient civilization farm simulators
// (civs-farms/src/farms/config.ts + exported Unity world.json character/entity metadata)
// with direct linkage to citygen's live Tiny Glade Roman Villa Rustica and full 3D conversion specs.

export type FarmId = 'roman' | 'egyptian' | 'greek' | 'maya'

export interface FarmPage {
  /** Document title of the original Unity WebGL page */
  title: string
  /** Tiled page background asset */
  background: string
  backgroundSize: string
  /** Info box under the game (HTML from the Unity build's page) */
  infoHtml: string
  /** Optional second paragraph (e.g. Edit Avatar link) */
  extraHtml?: string
}

export interface FarmConfig {
  id: FarmId
  /** Unity scene name (save data SceneName & Timeline date selector) */
  scene: string
  /** Timeline.SetDateBasedOnScene: [year (negative = BCE), month, day, hour, minute, second] */
  startDate: [number, number, number, number, number, number]
  /** Player.Awake starting inventory: [itemDisplayName, quantity][] */
  startingItems: [string, number][]
  /** StartScreenController's 25 typed historical loading messages */
  loadingMessages: string[]
  /** True if the build opens on StartScreen_<scene> before entering the farm */
  titleScene?: boolean
  /** Farm index card metadata */
  card: { title: string; subtitle: string; image: string }
  page: FarmPage
  /**
   * Post-load corrections to exported Unity scene data (each documents a real Unity scene bug):
   * maps Civs API character ID -> corrected display name.
   */
  characterNames?: Record<number, string>
}

export interface MusedFarmResident {
  /** Civs API character ID from AgenticCharacter.ID */
  civsCharacterId: number
  /** Canonical historical display name (after applying characterNames corrections) */
  name: string
  /** Raw CharacterName serialized on AgenticCharacter in Unity world.json */
  rawSceneCharacterName: string
  /** Raw GameObject name in Unity world.json */
  entityName: string
  /** Exported 2D world spawn position [x, y] in world units (16 px/unit) */
  spawnPosition: [number, number]
  /** Initial stats from AgenticCharacter in world.json */
  initialStats: { money: number; health: number; stamina: number }
  /** Literary/historical note or bug correction note */
  note?: string
}

export interface MusedFarmLiveVillaLink {
  /** True when rendered natively in citygen as a live interactive 3D Tiny Glade scene */
  isLiveInCitygen: boolean
  glbUrl: string
  anchorsUrl: string
  sceneBuilderModule: string
  characterRigModule: string
  farmAnimalsModule: string
  r15RoleIds: readonly string[]
  liveLivestockSpecies: readonly string[]
}

export interface MusedFarmTinyGladeSpec {
  culturalThemeId: 'roman' | 'egyptian_new_kingdom' | 'greek' | 'maya_classic'
  historicalSetting: string
  /** Procedural Blender BMesh / Three.js building forms, roofs, and masonry */
  architectureAndRoofs: string
  /** Waterworks, wells, canals, presses, and agricultural infrastructure */
  waterAndIrrigation: string
  /** Period-accurate crops, orchard trees, and surrounding wild flora */
  cropsAndBotany: string
  /** 11-joint Roblox R15 gouache villager wardrobe and held agricultural tools */
  r15VillagerOutfitsAndTools: string[]
  /** Felted-gouache farm livestock and ambient woodland/riverbank fauna */
  livestockAndFauna: string[]
}

export interface MusedFarmManifest extends FarmConfig {
  /** Formatted human-readable historical start date */
  formattedStartDate: string
  /** Approximate geographic coordinates [lat, lng] of the historical farmstead */
  coordinates: [number, number]
  /** Exported Unity world.json entity count */
  exportedEntityCount: number
  /** Exported livestock counts directly present in world.json */
  exportedSceneLivestock: Record<string, number>
  /** Real AgenticCharacter NPC roster extracted from world.json */
  residents: MusedFarmResident[]
  /** Direct link to live 3D Tiny Glade Villa Rustica when available (Roman FarmAurelia) */
  liveTinyGladeScene: MusedFarmLiveVillaLink | null
  /** Complete Tiny Glade 3D miniature conversion specification */
  tinyGlade3DSpec: MusedFarmTinyGladeSpec
}

export const ROMAN_LOADING: string[] = [
  '...Consulting Cato...',
  '...Reading the Georgics...',
  '...Checking the Fasti...',
  '...Preparing for the Ambarvalia...',
  '...Consulting the calendar...',
  '...Awaiting favorable omens...',
  '...Making offerings to Ceres...',
  '...Observing the sacred birds...',
  '...Calibrating the gnomon...',
  '...Consulting the haruspex...',
  '...Preparing the sacrificial grain...',
  '...Checking the Pleiades...',
  "...Listening to the shepherds' songs...",
  '...Consulting with the Pontifex...',
  '...Examining the entrails...',
  '...Preparing the ritual flour...',
  '...Aligning the sundial...',
  '...Consulting Varro...',
  '...Reading Columella...',
  '...Preparing libations...',
  '...Consulting the vilicus...',
  '...Reviewing Pliny...',
  '...Preparing the mola...',
  '...Propitiating the Lares...',
  '...Interpreting lunar phases...',
]

export const EGYPTIAN_LOADING: string[] = [
  '...Consulting the scribes...',
  '...Reading the nilometer...',
  '...Awaiting the inundation...',
  '...Making offerings to Renenutet...',
  '...Watching for the rising of Sopdet...',
  '...Consulting the House of Life...',
  '...Sharpening the reed pens...',
  '...Mixing the ink...',
  '...Counting the granary stores...',
  '...Surveying the field boundaries...',
  '...Recording the harvest tax...',
  '...Consulting the priests of Amun...',
  '...Calibrating the shadow clock...',
  '...Honoring Hapi...',
  '...Repairing the shaduf...',
  '...Clearing the irrigation canals...',
  '...Grinding the emmer...',
  '...Brewing the beer...',
  '...Weaving the linen...',
  '...Reciting the Instructions of Ptahhotep...',
  '...Consulting the calendar of lucky days...',
  '...Feeding the cattle...',
  '...Paying respects to Thoth...',
  '...Pouring libations for the ancestors...',
  "...Weighing the heart against Ma'at...",
]

export const GREEK_LOADING: string[] = [
  '...Consulting Hesiod...',
  '...Reading the Works and Days...',
  '...Listening to Theocritus...',
  '...Checking the parapegma...',
  '...Observing the Pleiades...',
  '...Watching for Arcturus...',
  '...Making offerings to Demeter...',
  '...Preparing for the Thesmophoria...',
  '...Awaiting favorable omens...',
  '...Consulting the oracle...',
  '...Honoring Pan...',
  '...Sacrificing to the Nymphs...',
  '...Tuning the syrinx...',
  "...Singing the herdsmen's songs...",
  '...Calibrating the gnomon...',
  '...Consulting Archimedes...',
  "...Reading Xenophon's Oeconomicus...",
  '...Preparing libations...',
  '...Pouring wine for Dionysus...',
  '...Pressing the olives...',
  '...Treading the grapes...',
  '...Threshing the barley...',
  '...Herding the goats...',
  '...Mending the fishing nets...',
  '...Following the stars of Orion...',
]

export const MAYA_LOADING: string[] = [
  "...Consulting the Tzolk'in...",
  '...Counting the Long Count...',
  "...Reading the Haab'...",
  '...Consulting the daykeeper...',
  '...Making offerings to the Maize God...',
  '...Praying to Chaak for rain...',
  '...Burning copal incense...',
  '...Awaiting the rains...',
  '...Observing Venus...',
  '...Watching the Pleiades...',
  '...Preparing the milpa...',
  '...Planting maize, beans and squash...',
  '...Checking the terraces...',
  '...Grinding the maize...',
  '...Preparing the atole...',
  '...Tending the cacao trees...',
  '...Weaving the cotton...',
  '...Honoring the ancestors...',
  '...Preparing the ballcourt...',
  '...Recounting the deeds of the Hero Twins...',
  '...Sharpening the obsidian blades...',
  '...Carving the stela...',
  '...Painting the codex...',
  '...Honoring the new king of Copan...',
  '...Consulting the stars...',
]

const SEPT_INFO =
  "Experimental. Click to navigate and on characters to talk. <br><br> At night, click on the fire to sleep until morning. We're still building this! Give us feedback at hello@mused.com. "

const SEPT_EXTRA = `<a href="https://mused.com/avatar" style="text-decoration: underline; color:#444;" rel="noopener noreferrer" target="_blank">
            Edit Avatar
          </a>`

/** Verbatim FarmConfig map matching civs-farms/src/farms/config.ts */
export const FARMS: Record<FarmId, FarmConfig> = {
  roman: {
    id: 'roman',
    scene: 'FarmAurelia',
    startDate: [-44, 6, 19, 9, 0, 0],
    startingItems: [
      ['Wheat', 6],
      ['Hoe', 1],
      ['Watering Can', 1],
    ],
    loadingMessages: ROMAN_LOADING,
    card: {
      title: 'Ancient Roman Farm Simulator',
      subtitle: 'Aurelia, outside Rome, 44 BCE',
      image: '/page/cards/roman.png',
    },
    page: {
      title: 'Unity WebGL Player | C.I.V.S. - Ancient Civilization Simulations',
      background: '/page/summer_treewall_tile.jpg',
      backgroundSize: '10%',
      infoHtml: `
          Experimental digital twin of a Late Republic Roman farm. Click to navigate and on characters to talk. Click and hold to see their details and neural state.
          <br><br>At night, click on the fire to sleep until morning.
          <br><br>We're still building this! Please give us feedback at <a href="mailto:hello@mused.com">hello@mused.com</a>.
        `,
    },
    // FarmAurelia's Galatea (character 14 on the Civs API) was named "Amaryllis" in the scene, so her
    // dialog showed Amaryllis's name and the characters' plans saw two Amaryllises and no Galatea.
    characterNames: { 14: 'Galatea' },
  },
  egyptian: {
    id: 'egyptian',
    scene: 'FarmKheti',
    titleScene: true,
    startDate: [-1394, 10, 4, 9, 0, 0],
    startingItems: [
      ['Emmer Wheat', 6],
      ['Hoe', 1],
      ['Watering Can', 1],
      ['Egyptian lettuce', 6],
      ['Red Grapes', 6],
      ['Lentils', 6],
      ['Garlic', 2],
      ['Onion', 2],
      ['Carrot', 2],
      ['Cabbage', 2],
      ['Chickpea', 2],
    ],
    loadingMessages: EGYPTIAN_LOADING,
    card: {
      title: 'Ancient Egyptian Farm Simulator',
      subtitle: 'Thebes, 1394 BCE',
      image: '/page/cards/egyptian.png',
    },
    page: {
      title: 'Unity WebGL Player | CIVS - Ancient Civilization Simulations',
      background: '/page/sand_background_tile.webp',
      backgroundSize: '25%',
      infoHtml: SEPT_INFO,
      extraHtml: SEPT_EXTRA,
    },
  },
  greek: {
    id: 'greek',
    scene: 'FarmLycidas',
    titleScene: true,
    startDate: [-229, 7, 21, 9, 0, 0],
    startingItems: [
      ['Emmer Wheat', 6],
      ['Hoe', 1],
      ['Watering Can', 1],
      ['Red Grapes', 6],
      ['Lentils', 6],
      ['Garlic', 2],
      ['Onion', 2],
      ['Carrot', 2],
      ['Cabbage', 2],
      ['Chickpea', 2],
    ],
    loadingMessages: GREEK_LOADING,
    card: {
      title: 'Ancient Greek Farm Simulator',
      subtitle: 'Sicily, 229 BCE',
      image: '/page/cards/greek.png',
    },
    page: {
      title: 'Unity WebGL Player | CIVS - Ancient Civilization Simulations',
      background: '/page/waves_background_tile.webp',
      backgroundSize: '25%',
      infoHtml: SEPT_INFO,
      extraHtml: SEPT_EXTRA,
    },
  },
  maya: {
    id: 'maya',
    scene: 'FarmHunahpuXbalanque',
    titleScene: true,
    startDate: [628, 4, 14, 9, 0, 0],
    startingItems: [
      ['Maya corn', 6],
      ['Hoe', 1],
      ['Watering Can', 1],
      ['Squash', 6],
      ['Tomato', 4],
      ['Sweet potatoes', 4],
      ['Tobacco', 4],
      ['Chili peppers', 4],
    ],
    loadingMessages: MAYA_LOADING,
    card: {
      title: 'Ancient Maya Farm Simulator',
      subtitle: 'Rastrojon, Copan, 628 CE',
      image: '/page/cards/maya.png',
    },
    page: {
      title: 'Unity WebGL Player | CIVS - Ancient Civilization Simulations',
      background: '/page/maya_jungle_background_tile.webp',
      backgroundSize: '25%',
      infoHtml: SEPT_INFO,
      extraHtml: SEPT_EXTRA,
    },
  },
}

/** Rich Tiny Glade 3D & historical manifest for all 4 Mused ancient farms */
export const MUSED_FARMS: Record<FarmId, MusedFarmManifest> = {
  roman: {
    ...FARMS.roman,
    formattedStartDate: '19 June 44 BCE, 09:00 (3 months after the Ides of March, along the Via Aurelia)',
    coordinates: [41.915, 12.392],
    exportedEntityCount: 953,
    exportedSceneLivestock: { Sheep: 2, Goat: 3 },
    residents: [
      {
        civsCharacterId: 9,
        name: 'Tityrus',
        rawSceneCharacterName: 'Tityrus',
        entityName: 'Tityrus',
        spawnPosition: [13.2, 0.8],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: "Named after Vergil's Eclogue 1 herdsman tending his estate near Rome.",
      },
      {
        civsCharacterId: 10,
        name: 'Amaryllis',
        rawSceneCharacterName: 'Amaryllis',
        entityName: 'Amaryllis',
        spawnPosition: [-22.8, 13.9],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
      {
        civsCharacterId: 11,
        name: 'Faustus',
        rawSceneCharacterName: 'Faustus',
        entityName: 'Faustus',
        spawnPosition: [29.55, 2.91],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
      {
        civsCharacterId: 12,
        name: 'Livia',
        rawSceneCharacterName: 'Livia',
        entityName: 'Livia',
        spawnPosition: [-27.85, -8.79],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
      {
        civsCharacterId: 13,
        name: 'Meliboeus',
        rawSceneCharacterName: 'Meliboeus',
        entityName: 'Meliboeus',
        spawnPosition: [21.93, 22.02],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: "Paired with Tityrus from Vergil's first Eclogue amid the post-44 BCE land turbulence.",
      },
      {
        civsCharacterId: 14,
        name: 'Galatea',
        rawSceneCharacterName: 'Amaryllis',
        entityName: 'Galatea',
        spawnPosition: [7.52, -15.59],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: 'Unity bug corrected via characterNames[14]: GameObject was Galatea (Civs API ID 14), but AgenticCharacter.CharacterName had been left as "Amaryllis".',
      },
    ],
    liveTinyGladeScene: {
      isLiveInCitygen: true,
      glbUrl: '/models/roman_villa.glb',
      anchorsUrl: '/models/villa_anchors.json',
      sceneBuilderModule: '@/scene/romanVillaScene',
      characterRigModule: '@/scene/romanCharacterRig',
      farmAnimalsModule: '@/scene/romanFarmAnimals',
      r15RoleIds: [
        'vilicus',
        'vilica',
        'vindemiator',
        'agricola',
        'cellarius',
        'aquaria',
        'pastor',
        'bubulcus',
        'dominus',
        'puella',
      ],
      liveLivestockSpecies: [
        'sheep',
        'goats',
        'horses',
        'cows',
        'pigs',
        'chickens',
        'ducks',
        'geese',
      ],
    },
    tinyGlade3DSpec: {
      culturalThemeId: 'roman',
      historicalSetting:
        'Late Republican Villa Rustica (Cato De Agri Cultura / Varro Res Rusticae) on the Via Aurelia outside Rome, June 44 BCE.',
      architectureAndRoofs:
        'Live Tiny Glade Villa Rustica (`/models/roman_villa.glb`): warm limewash plaster walls (#EFE3CE) over travertine stone quoins and radial arch voussoirs, porticoed peristyle courtyard with impluvium, cella vinaria press wing, horreum granary, and gently sagging terracotta tegulae roofs.',
      waterAndIrrigation:
        'Courtyard impluvium & arched aqueduct-fed stone cistern trough with calm meniscus shoreline shader, amphora racks, and stone-curbed well.',
      cropsAndBotany:
        'Staked vitis vinifera vineyard rows, golden emmer/bread wheat plots, gnarled olive grove, columnar Italian cypresses, umbrella stone pines, 270k-blade FBM wind meadow, and 3D Hedera climbing ivy.',
      r15VillagerOutfitsAndTools: [
        'Vilicus & Vilica: belted russet/ochre wool tunica, waxed wooden tabula & bunch of iron villa keys',
        'Agricola & Bubulcus: knee-length unbleached linen tunica, broad straw petasos & iron sarculum hoe',
        'Vindemiator & Cellarius: stained leather apron, wicker corbis grape basket & terracotta amphora',
        'Pastor & Aquaria: sheepskin shoulder cape with pedum crook; sage palla with carried shoulder hydria',
      ],
      livestockAndFauna: [
        'Live 8-species Roman farmyard: wool sheep, bearded goats, Roman draft horses, cattle, pigs, hens, mallard ducks, and white Roman geese (sacred to Juno)',
        'Woodland & courtyard doves, songbirds, cottontail rabbits, scampering red squirrels, and flowerbox butterflies',
      ],
    },
  },

  egyptian: {
    ...FARMS.egyptian,
    formattedStartDate: '4 October 1394 BCE, 09:00 (18th Dynasty New Kingdom under Amenhotep III, West Bank / Floodplain of Thebes)',
    coordinates: [25.719, 32.639],
    exportedEntityCount: 959,
    exportedSceneLivestock: {},
    residents: [
      {
        civsCharacterId: 16,
        name: 'Kheti',
        rawSceneCharacterName: 'Kheti',
        entityName: 'Kheti',
        spawnPosition: [8.4, 7.19],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: 'Eponymous head of the Theban floodplain farmstead.',
      },
      {
        civsCharacterId: 15,
        name: 'Neferet',
        rawSceneCharacterName: 'Neferet',
        entityName: 'Neferet',
        spawnPosition: [-6.2, 8.5],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
      {
        civsCharacterId: 17,
        name: 'Tiy',
        rawSceneCharacterName: 'Tiy',
        entityName: 'Tiy',
        spawnPosition: [-17.01, -0.75],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: 'Shares the name of Queen Tiye, Great Royal Wife of reigning Pharaoh Amenhotep III.',
      },
      {
        civsCharacterId: 18,
        name: 'Ankhaf',
        rawSceneCharacterName: 'Ankhaf',
        entityName: 'Ankh',
        spawnPosition: [19.6, -11.4],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: 'GameObject named "Ankh" in Unity hierarchy; AgenticCharacter.CharacterName & Civs API ID 18 resolve to "Ankhaf".',
      },
      {
        civsCharacterId: 19,
        name: 'Seneb',
        rawSceneCharacterName: 'Seneb',
        entityName: 'Seneb',
        spawnPosition: [-0.25, -13.1],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
      {
        civsCharacterId: 20,
        name: 'Merit',
        rawSceneCharacterName: 'Merit',
        entityName: 'Merit',
        spawnPosition: [2.9, -12.7],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
    ],
    liveTinyGladeScene: null,
    tinyGlade3DSpec: {
      culturalThemeId: 'egyptian_new_kingdom',
      historicalSetting:
        'New Kingdom 18th Dynasty temple-estate & family tenured plot at Waset (Thebes), 4 October 1394 BCE, as the Akhet Nile inundation recedes into Peret sowing season.',
      architectureAndRoofs:
        'Battered sun-dried Nile mudbrick walls (#C8AE86) coated in smooth whitewashed gypsum plaster (#F2EBDC) with cavetto cornices and torus-molded corners, flat split-palm-log roofs with woven reed sun-canopies and exterior mudbrick stairs, beehived domed mudbrick grain silos (following Meketre & Sennedjem tomb models), and a small limestone household shrine to Renenutet.',
      waterAndIrrigation:
        'Counterweighted timber-and-mud shaduf (introduced in the 18th Dynasty) lifting water from a Nile feeder canal into gridded earthen basin dykes, plus a stepped limestone nilometer stair with meniscus water.',
      cropsAndBotany:
        'Black kemet alluvial silt beds planted with emmer wheat (bdt), tall cos/Egyptian lettuce (sacred to Min), trellised red wine grapes, lentils, chickpeas, onions, garlic, sycamore figs, date & doum palms, and canal-edge papyrus & blue lotus.',
      r15VillagerOutfitsAndTools: [
        'Pleated bleached-linen knee kilt (schenti) with turquoise/carnelian wesekh bead collar & wooden mr hoe',
        'Sheath linen kalasiris dress with braided wig, lotus hair-pin & woven winnowing basket',
        'Estate scribe kilt with rush-pen palette & papyrus harvest-tax roll',
        'Canal cultivator waist-linen carrying dual ceramic water jars on a shoulder yoke',
      ],
      livestockAndFauna: [
        'Long-horned dappled Egyptian cattle, threshing donkeys, Nile geese, and pintail ducks',
        'Sacred white ibises wading in irrigation basins, hoopoes, barn cats, and lotus dragonflies/butterflies',
      ],
    },
  },

  greek: {
    ...FARMS.greek,
    formattedStartDate: '21 July 229 BCE, 09:00 (Hellenistic Sicily under Hieron II of Syracuse — age of Archimedes & Theocritus)',
    coordinates: [37.075, 15.242],
    exportedEntityCount: 748,
    exportedSceneLivestock: {},
    residents: [
      {
        civsCharacterId: 5,
        name: 'Lycidas',
        rawSceneCharacterName: 'Lycidas',
        entityName: 'Lycidas',
        spawnPosition: [9.5, -19],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: "Named after the smiling Cretan goatherd-poet of Theocritus's Idyll 7 (Thalysia).",
      },
      {
        civsCharacterId: 8,
        name: 'Simaetha',
        rawSceneCharacterName: 'Simaetha',
        entityName: 'Simaetha',
        spawnPosition: [4.403, -5.55],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: "Named after the protagonist of Theocritus's Idyll 2 (Pharmakeutria).",
      },
    ],
    liveTinyGladeScene: null,
    tinyGlade3DSpec: {
      culturalThemeId: 'greek',
      historicalSetting:
        'Hellenistic Sicilian rural kleros & pastoral homestead near Syracuse during Hieron II’s Lex Hieronica grain-tithe prosperity, high summer (rising of Sirius / threshing season), 229 BCE.',
      architectureAndRoofs:
        'Courtyard pastas farmhouse (aulē) with a two-story corner pyrgoi storage tower: rubble-and-ashlar Hyblaean pale limestone socles (#EAE2CE), warm cream lime-stucco upper walls, timber pastas verandah posts, and low-pitched Laconian/Corinthian terracotta pan-and-cover roofs (#CE734E), plus a circular stone-paved threshing floor (halōs) and rustic roadside herm/nymph grotto.',
      waterAndIrrigation:
        'Spring-fed limestone nymph fountainhouse (krēnē) overflowing into a mossy stone livestock trough, dry-stone terrace retaining walls (haimasiai), and lever-and-weight olive press + stone wine treading vat (lēnos).',
      cropsAndBotany:
        'Sunlit emmer & six-row barley stubble being threshed, terraced gnarled olive trees, low-trained Sicilian red grapevines, lentils, chickpeas, garlic, onions, wild oregano/thyme garrigue, figs, and coastal stone pines.',
      r15VillagerOutfitsAndTools: [
        'Lycidas: rustic one-shoulder wool exomis, goatskin chlamys, wide-brimmed sun petasos & wax-bound panpipes (syrinx) / crook (lagōbolon)',
        'Simaetha: saffron-bordered linen chiton with woven girdle, terracotta spindle/herb basket & bronze libation phiale',
        'Harvester & presser roles with wooden winnowing fan (liknon) and amphorae',
      ],
      livestockAndFauna: [
        'Bearded Sicilian crag goats, fat-tailed grazing sheep, pannier donkeys, and terracotta horizontal-hive honeybees (Hyblaean honey)',
        'Courtyard hens, cicada-warm olive-grove songbirds, white doves, and meadow swallowtail butterflies',
      ],
    },
  },

  maya: {
    ...FARMS.maya,
    formattedStartDate: '14 April 628 CE, 09:00 (Late Classic Copán Valley, Rastrojón — 2 months after Smoke Imix acceded as 12th k’uhul ajaw)',
    coordinates: [14.849, -89.131],
    exportedEntityCount: 1062,
    exportedSceneLivestock: {},
    residents: [
      {
        civsCharacterId: 21,
        name: 'Hunahpu',
        rawSceneCharacterName: 'Hunahpu',
        entityName: 'Hunahpu',
        spawnPosition: [-2.7, -33.8],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: 'Named for Hunahpu of the Maya Hero Twins (Popol Vuh).',
      },
      {
        civsCharacterId: 22,
        name: 'Xbalanque',
        rawSceneCharacterName: 'Xbalanque',
        entityName: 'Xbalanque',
        spawnPosition: [16.08, 10.01],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: 'Named for Xbalanque, twin brother of Hunahpu.',
      },
      {
        civsCharacterId: 23,
        name: 'Ix Chel',
        rawSceneCharacterName: 'Ix Chel',
        entityName: 'Ix Chel',
        spawnPosition: [19.2, 20.7],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
      {
        civsCharacterId: 24,
        name: 'Ix Kan',
        rawSceneCharacterName: 'Ix Kan',
        entityName: 'Ix Kan',
        spawnPosition: [-17.8, -24.8],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
      {
        civsCharacterId: 25,
        name: 'Blood Moon (Xquic)',
        rawSceneCharacterName: 'Blood Moon (Xquic)',
        entityName: 'Blood Moon (Xquic)',
        spawnPosition: [-2.4, 36.7],
        initialStats: { money: 9, health: 10, stamina: 10 },
        note: 'Mother of the Hero Twins in the Popol Vuh.',
      },
      {
        civsCharacterId: 26,
        name: 'One Hunahpu',
        rawSceneCharacterName: 'One Hunahpu',
        entityName: 'One Hunahpu',
        spawnPosition: [-28.4, 9.4],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
      {
        civsCharacterId: 27,
        name: 'Seven Hunahpu',
        rawSceneCharacterName: 'Seven Hunahpu',
        entityName: 'Seven Hunahpu',
        spawnPosition: [25.1, -7.9],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
      {
        civsCharacterId: 28,
        name: 'Lady Blood',
        rawSceneCharacterName: 'Lady Blood',
        entityName: 'Lady Blood',
        spawnPosition: [10.7, 5],
        initialStats: { money: 9, health: 10, stamina: 10 },
      },
    ],
    liveTinyGladeScene: null,
    tinyGlade3DSpec: {
      culturalThemeId: 'maya_classic',
      historicalSetting:
        'Late Classic Maya hillside patio-group & terraced milpa at Rastrojón (1.8 km NE of the Copán Acropolis, Honduras), 14 April 628 CE (Long Count 9.9.15.2.9, start of the spring planting rains).',
      architectureAndRoofs:
        'Four-building Maya plazuela patio group raised on greenish-buff Copán volcanic tuff (toba) stepped masonry platforms (#C6C2AC) coated in cream lime stucco with red-specular hematite dado bands (#9E362B), bajareque wattle-and-daub walls, and steep 48°–52° rounded-hipped guano/corozo palm-thatch roofs (#B89958) with lashed ridge poles, plus a carved ancestor stela + altar and three-stone hearth kitchen hut.',
      waterAndIrrigation:
        'Plastered limestone rainwater reservoir (aguada / chultun) and hillside stone contour terraces channeling Copán River valley spring runoff into lower cacao/maize plots.',
      cropsAndBotany:
        'Classic Maya polyculture milpa (Three Sisters: tall Maya maize stalks supporting climbing phaseolus beans above broad squash vines), chili peppers, tomatoes, sweet potatoes, Nicotiana rustica tobacco, understory Theobroma cacao trees shaded by sacred ceiba & ramón breadnut trees, and copal incense trees.',
      r15VillagerOutfitsAndTools: [
        'Embroidered white/cochineal-brocaded cotton huipil & indigo pik skirt with jadeite earspools & basalt metate/mano',
        'Woven cotton ex loincloth & knotted pati shoulder cape with fire-hardened uictli/coa planting stick & obsidian blade',
        'Daykeeper (aj k’in) bark-paper screenfold codex, copal brazier & feathered headband',
        'Backstrap-loom cotton weaver & cacao-pod harvester with woven tumpline basket',
      ],
      livestockAndFauna: [
        'Iridescent ocellated & domesticated Maya turkeys, hollow-log Melipona beecheii stingless beehives under thatch eaves, and plump hairless/short-haired Maya courtyard dogs',
        'Resplendent quetzals & scarlet macaws in the ceiba canopy, cottontail rabbits along milpa edges, and blue morpho butterflies',
      ],
    },
  },
}

export const FARM_IDS: FarmId[] = Object.keys(FARMS) as FarmId[]

export const MUSED_FARM_LIST: readonly MusedFarmManifest[] = FARM_IDS.map(
  id => MUSED_FARMS[id],
)

export function isFarmId(id: string): id is FarmId {
  return Object.prototype.hasOwnProperty.call(FARMS, id)
}

export function getMusedFarm(id: FarmId): MusedFarmManifest {
  return MUSED_FARMS[id]
}
