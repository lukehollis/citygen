// Rich Cultural Adaptation & Registry Manifest for all 11 Mused Historical Cities,
// paired with the pure vanilla Three.js city generation & crowd/economy simulation engine.

export * from './engine'

import type { Biome, Culture, LandmarkType, LatLng } from './engine/types'

export type MusedCitySlug =
  | 'rome'
  | 'athens'
  | 'alexandria'
  | 'babylon'
  | 'jerusalem'
  | 'constantinople'
  | 'changan'
  | 'tenochtitlan'
  | 'london'
  | 'paris'
  | 'new-york'

export type CulturalThemeId =
  | 'roman'
  | 'greek'
  | 'babylonian'
  | 'levantine'
  | 'byzantine'
  | 'tang_ming'
  | 'mesoamerican'
  | 'georgian_british'
  | 'victorian_industrial'

export interface MusedCityLandmarkHighlight {
  id: string
  name: string
  type: LandmarkType
  /** Year built/attested (negative = BCE) */
  from: number | null
  /** Year demolished/lost, or null if extant across timeline end */
  to: number | null
}

export interface MusedCityPeakEra {
  id: string
  name: string
  from: number
  to: number
  defaultYear: number
  populationEstimate: number
  populationRange?: [number, number]
  populationNote?: string
}

export interface MusedCityTourGuideSummary {
  name: string
  age: number
  sex: 'male' | 'female'
  occupation: string
  home: string
  greeting: string
  characterAsset: string
  tourYear: number
  stopCount: number
}

export interface MusedCityTinyGladeRestyling {
  /** Shared procedural BMesh / Three.js roof family & eave/ridge treatment */
  roofSystem: string
  /** Shared multi-stone / brick / plaster masonry & micro-weathering shader setup */
  masonryAndWalls: string
  /** Shared pillowy gouache canopy trees, climbing flora, and groundcover */
  foliageAndTrees: string
  /** Shared 11-joint Roblox R15 matte-gouache resident rig & period wardrobe */
  residentR15Outfits: string[]
  /** Shared felted-gouache street livestock, draft animals, and woodland/harbor fauna */
  streetAnimalsAndFauna: string[]
  /** Water meniscus, volumetric god-rays, chimney smoke, and Dusk window glow */
  waterAndAtmosphere: string
}

export interface MusedCityManifest {
  slug: MusedCitySlug
  name: string
  subtitle: string
  description: string
  center: LatLng
  radiusMeters: number
  planCulture: Culture
  culturalThemeId: CulturalThemeId
  biome: Biome
  defaultYear: number
  timelineSpan: {
    start: number
    end: number
    present: number
    eraCount: number
  }
  peakHistoricalEra: MusedCityPeakEra
  planUrl: string
  variantPlanUrls?: Record<string, string>
  notesUrl: string | null
  tourUrl: string
  tourGuide: MusedCityTourGuideSummary
  counts: {
    landmarks: number
    districts: number
    streets: number
    walls: number
    waterBodies: number
    sources: number
  }
  landmarkHighlights: MusedCityLandmarkHighlight[]
  tinyGladeRestyling: MusedCityTinyGladeRestyling
}

export const MUSED_CITIES: Record<MusedCitySlug, MusedCityManifest> = {
  rome: {
    slug: 'rome',
    name: 'Rome',
    subtitle: 'Imperial & Constantinian Urbs Aeterna on the Seven Hills, 320 CE',
    description:
      'Rome from the Iron Age villages on the Palatine (c. 1000 BCE) through Republican, High Imperial, and Constantinian Rome to 2100, researched from Lanciani’s Forma Urbis Romae, the Severan Marble Plan, Platner-Ashby, Steinby’s LTUR, and the Regionary Catalogues.',
    center: [41.8925, 12.4853],
    radiusMeters: 4500,
    planCulture: 'roman',
    culturalThemeId: 'roman',
    biome: 'mediterranean',
    defaultYear: 320,
    timelineSpan: { start: -1000, end: 2100, present: 2026, eraCount: 23 },
    peakHistoricalEra: {
      id: 'a-era-late-antiquity',
      name: 'Late antique Christian Rome (Constantinian Peak)',
      from: 312,
      to: 476,
      defaultYear: 320,
      populationEstimate: 800000,
      populationRange: [500000, 1000000],
      populationNote:
        'The Regionary Catalogues (c. 312–315 CE) record 46,602 insulae and 1,790 domus; Imperial peak c. 100–200 CE reached ~1,000,000.',
    },
    planUrl: '/worlds/cities/plans/rome.json',
    variantPlanUrls: {
      imperial100Agent: '/worlds/cities/plans/rome-100-agent.json',
      imperial100Hand: '/worlds/cities/plans/rome-100-hand.json',
      timelineTest: '/worlds/cities/plans/test-rome-timeline.json',
    },
    notesUrl: '/worlds/cities/plans/rome.notes.md',
    tourUrl: '/worlds/cities/tours/rome.json',
    tourGuide: {
      name: 'Aurelia Severa',
      age: 32,
      sex: 'female',
      occupation: 'Bakes and sells bread with her husband at their bakery in the Subura',
      home: 'An apartment above the family bakery on the Clivus Suburanus, in the Subura',
      greeting:
        "Salve, stranger. You've got the face of somebody who hasn't eaten since yesterday. Stay close and I'll show you Rome, and there'll be bread at the end of it.",
      characterAsset: 'roman-woman-f',
      tourYear: 320,
      stopCount: 7,
    },
    counts: {
      landmarks: 463,
      districts: 347,
      streets: 56,
      walls: 9,
      waterBodies: 8,
      sources: 128,
    },
    landmarkHighlights: [
      { id: 'a3-colosseum', name: 'Colosseum (Flavian Amphitheatre)', type: 'amphitheater', from: 80, to: null },
      { id: 'a-forum-square', name: 'Forum Romanum (the paved square)', type: 'plaza', from: -625, to: 1100 },
      { id: 'a2-emporium', name: 'Emporium (the river port of Rome)', type: 'harbor', from: -193, to: null },
      { id: 'a3-lateran-baptistery', name: 'Lateran Baptistery', type: 'round_temple', from: 320, to: null },
      { id: 'a-rostra-augusti', name: 'Rostra of Caesar and Augustus', type: 'monument', from: -42, to: null },
      { id: 'a-curia-hostilia', name: 'Curia Hostilia (the old senate house)', type: 'building', from: -600, to: -44 },
      { id: 'a-lapis-niger', name: 'Lapis Niger and the archaic shrine of the Comitium', type: 'shrine', from: -570, to: null },
      { id: 'a-umbilicus', name: 'Umbilicus Urbis Romae (the navel of Rome)', type: 'monument', from: 203, to: null },
    ],
    tinyGladeRestyling: {
      roofSystem:
        'Low-pitched 18°–22° tegulae-and-imbrices terracotta tile roofs (#C66745 -> #9B472C) with gentle ridge sag (0.04m) on Subura insulae and shallow coffered travertine/lead domes on baths and rotundas.',
      masonryAndWalls:
        'Warm ochre/cream limewash plaster (#EFE3CE) over exposed opus testaceum Roman brick courses at ground-floor tabernae, travertine ashlar quoins and radial arch voussoirs (#E5DAC3), and dark leucititic basalt (silex) Voronoi street paving.',
      foliageAndTrees:
        'Columnar Mediterranean cypresses, umbrella stone pines (Pinus pinea) on the Pincian and Palatine crests, courtyard olive/fig trees, and 3D cordate Hedera ivy climbing aqueduct piers and garden walls.',
      residentR15Outfits: [
        'Unbleached linen tunica with rope belt & terracotta baker apron (Subura guilds)',
        'Senatorial toga praetexta with Tyrian clavi & calcei boots',
        'Draped saffron/sage stola & palla with braided hair bun',
        'Late Imperial chlamys & tunic with cingulum militare',
      ],
      streetAnimalsAndFauna: [
        'Bakery mill donkeys & two-wheeled plaustrum ox carts',
        'Perched terracotta-roof doves & Forum songbirds',
        'Tiber harbor gulls & sunlit garden butterflies',
      ],
      waterAndAtmosphere:
        'Silty olive-jade Tiber current with stone Emporium quay meniscus, warm Mediterranean golden-hour crepuscular sunbeams across Forum columns, bakery oven smoke plumes, and Dusk oil-lamp taberna glow.',
    },
  },

  athens: {
    slug: 'athens',
    name: 'Athens',
    subtitle: 'Periclean Classical Polis & Acropolis Sanctuary, 430 BCE',
    description:
      'Athens from the Mycenaean citadel on the Acropolis (c. 1300 BCE) through the Classical democracy of Pericles, Hellenistic, Roman, Byzantine, and Ottoman eras to 2100.',
    center: [37.9715, 23.7257],
    radiusMeters: 4500,
    planCulture: 'greek',
    culturalThemeId: 'greek',
    biome: 'mediterranean',
    defaultYear: -430,
    timelineSpan: { start: -1300, end: 2100, present: 2026, eraCount: 17 },
    peakHistoricalEra: {
      id: 'ancient-era-classical',
      name: 'Classical Athens',
      from: -480,
      to: -323,
      defaultYear: -430,
      populationEstimate: 40000,
      populationRange: [30000, 60000],
      populationNote:
        'Walled asty c. 40,000–60,000 swollen with rural refugees in 431–430 BCE (Thucydides 2.17); Attica as a whole c. 250,000–300,000.',
    },
    planUrl: '/worlds/cities/plans/athens.json',
    variantPlanUrls: {
      classical430Agent: '/worlds/cities/plans/athens-430bce-agent.json',
    },
    notesUrl: null,
    tourUrl: '/worlds/cities/tours/athens.json',
    tourGuide: {
      name: 'Philinos son of Sostratos',
      age: 15,
      sex: 'male',
      occupation: "Works at his father's potter's wheel in the Kerameikos and carries cups to the Agora",
      home: "A house and pottery workshop in the Kerameikos by the Dipylon Gate",
      greeting:
        "Chaire, stranger. You've picked a bad year to visit Athens, but a good guide. I know every lane from my father's kiln up to the Acropolis, and the short cuts.",
      characterAsset: 'greek-craftsman-m',
      tourYear: -430,
      stopCount: 7,
    },
    counts: {
      landmarks: 99,
      districts: 30,
      streets: 14,
      walls: 8,
      waterBodies: 3,
      sources: 27,
    },
    landmarkHighlights: [
      { id: 'ancient-parthenon', name: 'Parthenon', type: 'temple', from: -438, to: null },
      { id: 'ancient-propylaia', name: 'Propylaia', type: 'gate', from: -432, to: null },
      { id: 'ancient-erechtheion', name: 'Erechtheion', type: 'temple', from: -406, to: null },
      { id: 'ancient-athena-nike', name: 'Temple of Athena Nike', type: 'temple', from: -424, to: null },
      { id: 'ancient-athena-promachos', name: 'Athena Promachos', type: 'statue', from: -456, to: 465 },
      { id: 'ancient-agora', name: 'Agora of Athens (the square)', type: 'agora', from: -600, to: null },
      { id: 'ancient-stoa-poikile', name: 'Stoa Poikile (the Painted Stoa)', type: 'stoa', from: -460, to: null },
      { id: 'ancient-archaios-naos', name: 'Old Temple of Athena Polias (Archaios Naos)', type: 'temple', from: -525, to: -480 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        '16°–20° Corinthian & Laconian baked clay pan-and-cover roofs (#D17652) with palmette antefixes on courtyard houses and crisp Pentelic marble simas on Doric/Ionic temples.',
      masonryAndWalls:
        'Sun-bleached whitewashed mudbrick over polygonal limestone socles (#F4EFE4) in the Kerameikos and honey-warm Pentelic marble ashlar with muted vermilion/ochre/cobalt triglyph accents on the Acropolis.',
      foliageAndTrees:
        'Gnarled silver-green sacred olives (Olea europaea), cypresses along the Kerameikos road, plane trees shading Agora stoas, and dry-hillside thyme/wildflowers.',
      residentR15Outfits: [
        'Pinned linen chiton & draped wool himation with woven Greek-key border',
        'One-shoulder artisan exomis tunic for Kerameikos potters & masons',
        'Peplos with overfold (apoptygma) & fillet headband',
        'Bronze Corinthian helmet, linothorax & round hoplon shield',
      ],
      streetAnimalsAndFauna: [
        'Pack donkeys laden with black-glaze amphora panniers',
        'Attic hillside goats & sheep along the Ilissos',
        'Acropolis owls, doves, and wild thyme butterflies',
      ],
      waterAndAtmosphere:
        'Clear shallow Eridanos & Ilissos streams, Kerameikos pottery kiln smoke curls, crisp Aegean azure sky with high sunlit cumulus, and warm olive-oil lamp glow under stoa colonnades at Dusk.',
    },
  },

  alexandria: {
    slug: 'alexandria',
    name: 'Alexandria',
    subtitle: 'Ptolemaic Royal Harbors, Pharos & Great Library, 48 BCE',
    description:
      "Alexandria from the Egyptian village of Rhakotis and Alexander's foundation (331 BCE) through the Ptolemaic metropolis of Cleopatra VII, Roman, Arab, and Khedival Alexandria to 2100.",
    center: [31.199, 29.904],
    radiusMeters: 4500,
    planCulture: 'greek',
    culturalThemeId: 'greek',
    biome: 'desert',
    defaultYear: -48,
    timelineSpan: { start: -400, end: 2100, present: 2026, eraCount: 16 },
    peakHistoricalEra: {
      id: 'ancient-era-ptolemaic',
      name: 'Ptolemaic Alexandria',
      from: -331,
      to: -30,
      defaultYear: -48,
      populationEstimate: 500000,
      populationRange: [300000, 600000],
      populationNote:
        'Diodorus Siculus (17.52) records >300,000 free citizens c. 60 BCE; total population ~500,000 across the five Greek/Egyptian/Jewish quarters.',
    },
    planUrl: '/worlds/cities/plans/alexandria.json',
    notesUrl: '/worlds/cities/plans/alexandria.notes.md',
    tourUrl: '/worlds/cities/tours/alexandria.json',
    tourGuide: {
      name: 'Isidora, daughter of Petosiris',
      age: 24,
      sex: 'female',
      occupation: "Sells papyrus rolls from her family's workshop at a stall near the harbour",
      home: 'Rhakotis, the Egyptian quarter, below the hill of the temple of Serapis',
      greeting:
        "Chaire! That's Greek. I save it for customers, so now you're one. Come up where it's quiet. Down at the harbour they're all shouting about the Roman.",
      characterAsset: 'greek-woman-f',
      tourYear: -48,
      stopCount: 7,
    },
    counts: {
      landmarks: 156,
      districts: 140,
      streets: 70,
      walls: 3,
      waterBodies: 11,
      sources: 36,
    },
    landmarkHighlights: [
      { id: 'ancient-pharos', name: 'Pharos of Alexandria (the Lighthouse)', type: 'lighthouse', from: -280, to: 1477 },
      { id: 'ancient-mouseion', name: 'Mouseion and the Great Library', type: 'library', from: -290, to: 300 },
      { id: 'ancient-heptastadion', name: 'Heptastadion (the causeway to Pharos)', type: 'mole', from: -280, to: 1300 },
      { id: 'ancient-royal-harbour', name: 'Royal Harbour (the closed harbour of the palaces)', type: 'harbor', from: -290, to: 800 },
      { id: 'ancient-kibotos', name: "Kibotos (the 'Box', the dug harbour on the Eunostos)", type: 'harbor', from: -280, to: 900 },
      { id: 'ancient-basileia', name: 'Royal palaces of the Ptolemies (the Basileia)', type: 'palace', from: -300, to: 365 },
      { id: 'ancient-lochias-palace', name: 'Palace on the Lochias promontory', type: 'palace', from: -290, to: 500 },
      { id: 'ancient-isis-pharia', name: 'Temple of Isis Pharia', type: 'temple', from: -270, to: 400 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        'Hybrid Hellenistic terracotta colonnade roofs in the Basileia Royal Quarter paired with flat lime-plastered parapet roofs shaded by woven linen rooftop pergolas in Rhakotis.',
      masonryAndWalls:
        'Pale coastal oolitic limestone ashlar (#EDE5D2) with rose Aswan granite obelisks/columns, salt-spray basal weathering along the Heptastadion, and battered mudbrick court houses in Rhakotis.',
      foliageAndTrees:
        'Clustered Nile date palms (Phoenix dactylifera), papyrus sedge fringes along the Mareotis canal, coastal tamarisk, and royal palace peristyle gardens.',
      residentR15Outfits: [
        'Hellenistic linen chiton & saffron market shawl with papyrus scroll basket',
        'Egyptian pleated white linen schenti & broad faience-bead collar',
        'Ptolemaic scholar himation with wax tablet & reed stylus',
        'Harbor stevedore waist-cloth carrying grain sacks & amphorae',
      ],
      streetAnimalsAndFauna: [
        'Harbor pack donkeys & camel/ox grain trains from Mareotis',
        'Soaring Mediterranean gulls & sacred ibises by the canal',
        'Perched quay doves & sunlit palace garden butterflies',
      ],
      waterAndAtmosphere:
        'Turquoise-cerulean twin harbor water with white limestone quay foam meniscus, towering Pharos fire-beacon smoke & warm mirror glare, and breezy sea-mist volumetrics.',
    },
  },

  babylon: {
    slug: 'babylon',
    name: 'Babylon',
    subtitle: "Nebuchadnezzar II's Glazed-Brick Metropolis on the Euphrates, 570 BCE",
    description:
      "Babylon from the Akkadian river town (c. 2300 BCE) through Hammurabi's Old Babylonian capital and Nebuchadnezzar II's city of the Ishtar Gate, Etemenanki, and Esagila to 2100.",
    center: [32.54, 44.423],
    radiusMeters: 4500,
    planCulture: 'mesopotamian',
    culturalThemeId: 'babylonian',
    biome: 'desert',
    defaultYear: -570,
    timelineSpan: { start: -2300, end: 2100, present: 2026, eraCount: 18 },
    peakHistoricalEra: {
      id: 'ancient-era-neo-babylonian',
      name: "Nebuchadnezzar's Babylon",
      from: -626,
      to: -539,
      defaultYear: -570,
      populationEstimate: 150000,
      populationRange: [100000, 250000],
      populationNote:
        'Year 35 of Nebuchadnezzar II (570 BCE): largest walled city of the Near East spanning both banks of the Arahtu/Euphrates.',
    },
    planUrl: '/worlds/cities/plans/babylon.json',
    notesUrl: '/worlds/cities/plans/babylon.notes.md',
    tourUrl: '/worlds/cities/tours/babylon.json',
    tourGuide: {
      name: 'Iddin-Nabu',
      age: 14,
      sex: 'male',
      occupation: 'Apprentice cuneiform scribe at the school of the temple of Nabu-sha-hare in Merkes',
      home: 'A mud-brick courtyard house in Merkes, the residential quarter east of Esagila',
      greeting:
        "Shulmu, stranger! Good health to you. I'm Iddin-Nabu, and I'm meant to be running errands for my teacher, so you'll have to keep up.",
      characterAsset: 'mesopotamian-scribe-m',
      tourYear: -570,
      stopCount: 7,
    },
    counts: {
      landmarks: 45,
      districts: 21,
      streets: 6,
      walls: 5,
      waterBodies: 4,
      sources: 26,
    },
    landmarkHighlights: [
      { id: 'ancient-ishtar-gate', name: 'Ishtar Gate', type: 'gate', from: -570, to: 1903 },
      { id: 'ancient-etemenanki', name: "Etemenanki (the ziggurat, the 'Tower of Babel')", type: 'ziggurat', from: -590, to: -250 },
      { id: 'ancient-esagila', name: 'Esagila, temple of Marduk', type: 'temple', from: -670, to: 100 },
      { id: 'ancient-southern-palace', name: 'Southern Palace (Südburg)', type: 'palace', from: -570, to: 1000 },
      { id: 'ancient-vaulted-building', name: "Vaulted Building (Koldewey's 'Hanging Gardens')", type: 'building', from: -590, to: 1000 },
      { id: 'ancient-bridge', name: 'Bridge over the Euphrates', type: 'bridge', from: -590, to: 0 },
      { id: 'ancient-lion-of-babylon', name: 'Lion of Babylon', type: 'statue', from: -600, to: null },
      { id: 'ancient-e-mah', name: 'E-mah, temple of Ninmah', type: 'temple', from: -590, to: 1000 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        'Flat tamped-earth roofs over split date-palm beams with stepped crenellated mudbrick parapets, rooftop sleeping mats/awnings, and stepped 7-stage ziggurat terraces crowned by lapis-glazed sanctuary brickwork.',
      masonryAndWalls:
        'Sun-baked buff/ochre mudbrick (#D5B68A) with recessed pilaster-and-niche buttressing, bitumen mortar courses, and cobalt/lapis-glazed brick reliefs (#1F4E8C) with gold/white muškḫuššu dragons and aurochs along the Processional Way.',
      foliageAndTrees:
        'Dense Euphrates date-palm groves, irrigated pomegranate and fig orchards, canal reedbeds, and lush tiered terrace plantings on palace vaults.',
      residentR15Outfits: [
        'Fringed woollen Neo-Babylonian long tunic with diagonal shawl & clay tablet + reed stylus',
        'Quayside merchant wrapped mantle & leather sandals',
        'Temple priestess pleated linen robe with lapis bead necklace',
        'Palace spear-guard fringed tunic with conical bronze helmet',
      ],
      streetAnimalsAndFauna: [
        'Euphrates quay pack donkeys & barley-cart oxen',
        'Round woven reed coracles (quffa) & timber riverboats',
        'Palm-grove doves, river herons, and evening swallows',
      ],
      waterAndAtmosphere:
        'Warm amber-green Euphrates & moat canals with baked-brick quay embankments, incense & bread-oven smoke in Merkes, and golden Mesopotamian sunset dust motes.',
    },
  },

  jerusalem: {
    slug: 'jerusalem',
    name: 'Jerusalem',
    subtitle: "Herodian Second Temple Limestone Hill City, 30 CE",
    description:
      "Jerusalem from the Chalcolithic settlement by the Gihon spring (c. 4000 BCE) through the City of David, First and Second Temples, Herod's monumental rebuilding, Aelia Capitolina, Byzantine, Islamic, Crusader, and Ottoman Jerusalem to 2100.",
    center: [31.7767, 35.23],
    radiusMeters: 4000,
    planCulture: 'levantine',
    culturalThemeId: 'levantine',
    biome: 'mediterranean',
    defaultYear: 30,
    timelineSpan: { start: -4000, end: 2100, present: 2026, eraCount: 21 },
    peakHistoricalEra: {
      id: 'ancient-era-herodian',
      name: "Herod's Jerusalem",
      from: -37,
      to: 70,
      defaultYear: 30,
      populationEstimate: 80000,
      populationRange: [60000, 80000],
      populationNote:
        'Resident population c. 60,000–80,000 (Broshi / Levine), swelling dramatically with diaspora pilgrims during Passover, Shavuot, and Sukkot.',
    },
    planUrl: '/worlds/cities/plans/jerusalem.json',
    notesUrl: '/worlds/cities/plans/jerusalem.notes.md',
    tourUrl: '/worlds/cities/tours/jerusalem.json',
    tourGuide: {
      name: 'Shelamzion',
      age: 31,
      sex: 'female',
      occupation: 'Weaves woollen mantles and cloaks at home and sells them inside the Second Wall',
      home: 'A small stone house in the Lower City on the slope south of the Temple Mount',
      greeting:
        "Shalom, shalom. You look like you've walked a long way. Rest a moment, then I'll show you my city before the market fills up.",
      characterAsset: 'roman-woman-f',
      tourYear: 30,
      stopCount: 7,
    },
    counts: {
      landmarks: 152,
      districts: 167,
      streets: 78,
      walls: 11,
      waterBodies: 0,
      sources: 42,
    },
    landmarkHighlights: [
      { id: 'ancient-herods-temple', name: "Herod's Temple", type: 'temple', from: -10, to: 70 },
      { id: 'ancient-herodian-street', name: 'Herodian street along the Western Wall', type: 'plaza', from: 20, to: 70 },
      { id: 'ancient-antonia', name: 'Antonia Fortress', type: 'fortress', from: -35, to: 70 },
      { id: 'ancient-phasael', name: "Tower of Phasael (the 'Tower of David')", type: 'tower', from: -25, to: 2100 },
      { id: 'ancient-first-temple', name: "The First Temple (Solomon's Temple)", type: 'temple', from: -960, to: -586 },
      { id: 'ancient-stepped-stone', name: 'Stepped Stone Structure', type: 'monument', from: -1200, to: -150 },
      { id: 'ancient-gihon', name: 'Gihon spring', type: 'well', from: -4000, to: null },
      { id: 'ancient-large-stone-structure', name: "Large Stone Structure ('David's palace')", type: 'palace', from: -1000, to: -586 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        'Terraced flat lime-plastered stone roofs with low parapets (maakeh), stepped Upper City courtyard vaults, and gilded Corinthian Royal Stoa colonnade roofs on the Temple Mount.',
      masonryAndWalls:
        'Golden-cream Judean meleke & mizzi Jerusalem limestone ashlar (#EAE0CA) with crisp drafted Herodian margins and flat bosses, stepped flagstone hill alleys, and rock-cut cisterns.',
      foliageAndTrees:
        'Ancient gnarled Mount of Olives groves, Kidron fig and pomegranate trees, Judean cypresses, and rock-wall caper bushes.',
      residentR15Outfits: [
        'Undyed woollen mantle (tallit/himation) with corner fringes over striped linen tunic',
        'Terracotta/indigo woven head-scarf & Lower City weaver shawl with spindle',
        'Stonemason belted tunic with limestone mallet & square',
        'Pilgrim travel cloak with water-gourd & woven basket',
      ],
      streetAnimalsAndFauna: [
        'Stepped-lane pack donkeys carrying stone water jars & wool bales',
        'Festival sheep & turtledoves near the market courts',
        'Hilltop swifts, doves, and olive-grove butterflies',
      ],
      waterAndAtmosphere:
        'Rock-cut Pool of Siloam & Bethesda spring basins, temple altar incense rising vertically into crisp highland light, and warm golden reflection off Jerusalem stone at sunrise and Dusk.',
    },
  },

  constantinople: {
    slug: 'constantinople',
    name: 'Constantinople',
    subtitle: "Justinian's New Rome on the Golden Horn & Bosporus, 540 CE",
    description:
      "Constantinople and Istanbul from the Neolithic harbor settlement at Yenikapı (c. 6400 BCE) and Greek Byzantion through Constantine's New Rome, Justinian's Hagia Sophia, Middle Byzantine, and Ottoman Istanbul to 2100.",
    center: [41.015, 28.965],
    radiusMeters: 4500,
    planCulture: 'byzantine',
    culturalThemeId: 'byzantine',
    biome: 'mediterranean',
    defaultYear: 540,
    timelineSpan: { start: -6400, end: 2100, present: 2026, eraCount: 17 },
    peakHistoricalEra: {
      id: 'byzantine-era-new-rome',
      name: 'New Rome (Justinianic Golden Age)',
      from: 330,
      to: 541,
      defaultYear: 540,
      populationEstimate: 450000,
      populationRange: [250000, 500000],
      populationNote:
        'Eve of the 541–542 plague in year 14 of Justinian (3 years after Hagia Sophia was dedicated at Christmas 537 CE; post-plague ~250,000).',
    },
    planUrl: '/worlds/cities/plans/constantinople.json',
    notesUrl: '/worlds/cities/plans/constantinople.notes.md',
    tourUrl: '/worlds/cities/tours/constantinople.json',
    tourGuide: {
      name: 'Euphemia',
      age: 34,
      sex: 'female',
      occupation: "Sells her husband's catch at the fish stalls by the Harbour of Julian",
      home: 'Rented rooms in a brick house near the Harbour of Julian, below the Hippodrome',
      greeting:
        "Chaire, stranger! Mind the basket, that one still bites. Come on, I'll show you New Rome before my fish get warm.",
      characterAsset: 'roman-woman-f',
      tourYear: 540,
      stopCount: 7,
    },
    counts: {
      landmarks: 123,
      districts: 214,
      streets: 20,
      walls: 8,
      waterBodies: 8,
      sources: 48,
    },
    landmarkHighlights: [
      { id: 'byzantine-hagia-sophia', name: 'Hagia Sophia (Church of the Holy Wisdom)', type: 'church', from: 537, to: 1453 },
      { id: 'byzantine-forum-of-constantine', name: 'Forum of Constantine', type: 'forum', from: 330, to: 1500 },
      { id: 'byzantine-valens-aqueduct', name: 'Aqueduct of Valens (Bozdoğan Kemeri)', type: 'aqueduct', from: 378, to: null },
      { id: 'byzantine-golden-gate', name: 'Golden Gate', type: 'triumphal_arch', from: 391, to: null },
      { id: 'ancient-zeuxippus', name: 'Baths of Zeuxippus', type: 'baths', from: 330, to: 800 },
      { id: 'ancient-strategion', name: 'Strategion', type: 'plaza', from: -400, to: 900 },
      { id: 'ancient-column-of-the-goths', name: 'Column of the Goths', type: 'column', from: 270, to: null },
      { id: 'ancient-kynegion', name: 'Kynegion (the amphitheatre)', type: 'amphitheater', from: 203, to: 1200 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        'Scalloped lead-sheathed pendentive domes (#6A727B) ringed with clerestory arched windows on basilicas/churches, paired with warm curved Roman/Byzantine terracotta tiles on Mese porticoes and harbor houses.',
      masonryAndWalls:
        'Signature Theodosian & Justinianic banded opus mixtum — alternating five-course Proconnesian white-grey marble ashlar (#E6E3DC) and three-course rose-red Roman brick (#B6533E) with thick pinkish crushed-brick horasan mortar.',
      foliageAndTrees:
        'Tall dark cemetery/monastery cypresses, Judas trees (Cercis siliquastrum) with spring magenta blossoms along the Bosporus slopes, fig trees, and wall ivy on the Valens Aqueduct.',
      residentR15Outfits: [
        'Embroidered dalmatica tunic with woven silk clavus & pearl-trimmed collar',
        'Harbor fishwife linen tunic, apron & woven bonito basket',
        'Imperial purple/blue silk chlamys with tablion & fibula clasp',
        'Bosporus fisherman belted wool tunic with coiled net',
      ],
      streetAnimalsAndFauna: [
        'Lateen-rigged Marmara fishing boats & Egyptian grain dromons',
        'Mese pack mules & Hippodrome chariot horses',
        'Bosporus shearwaters, harbor gulls, and dome-roosting pigeons',
      ],
      waterAndAtmosphere:
        'Deep sapphire Sea of Marmara & Golden Horn currents with harbor sea-wall foam, Hagia Sophia clerestory sunbeam curtains, and shimmering gold-mosaic window warmth at Dusk.',
    },
  },

  changan: {
    slug: 'changan',
    name: "Chang'an",
    subtitle: 'High Tang Cosmopolitan Capital of 108 Walled Wards, 742 CE',
    description:
      "Chang'an and Xi'an from Han Chang'an (202 BCE) through Emperor Xuanzong's High Tang metropolis of a million inhabitants, the East and West Markets, Daming and Xingqing Palaces, and Ming Xi'an's walls to 2100.",
    center: [34.26, 108.935],
    radiusMeters: 6000,
    planCulture: 'east_asian',
    culturalThemeId: 'tang_ming',
    biome: 'continental',
    defaultYear: 742,
    timelineSpan: { start: -202, end: 2100, present: 2026, eraCount: 12 },
    peakHistoricalEra: {
      id: 'tang-era-high-tang',
      name: "Tang Chang'an at its height (Tianbao Era)",
      from: 618,
      to: 756,
      defaultYear: 742,
      populationEstimate: 1000000,
      populationRange: [800000, 1000000],
      populationNote:
        'First year of Tianbao under Emperor Xuanzong (742 CE): ~1,000,000 residents inside the 84 km² outer rammed-earth walls.',
    },
    planUrl: '/worlds/cities/plans/changan.json',
    notesUrl: '/worlds/cities/plans/changan.notes.md',
    tourUrl: '/worlds/cities/tours/changan.json',
    tourGuide: {
      name: 'Wang Sanniang',
      age: 19,
      sex: 'female',
      occupation: "Measures out and sells silk at her family's shop in the West Market",
      home: 'A courtyard house in Liquan ward, just north of the West Market',
      greeting:
        "Oh, a guest. Please, come in out of the sun. You're not from Chang'an, are you? I can always tell by the shoes.",
      characterAsset: 'east_asian-woman-f',
      tourYear: 742,
      stopCount: 7,
    },
    counts: {
      landmarks: 51,
      districts: 241,
      streets: 33,
      walls: 116,
      waterBodies: 2,
      sources: 23,
    },
    landmarkHighlights: [
      { id: 'tang-big-wild-goose', name: "Big Wild Goose Pagoda (Ci'en monastery)", type: 'pagoda', from: 704, to: null },
      { id: 'tang-xingqing-palace', name: 'Xingqing Palace (Huaxiang Xianghui & Qinzheng Wuben towers)', type: 'temple', from: 716, to: 950 },
      { id: 'tang-chengtian-gate', name: 'Chengtian Gate', type: 'gate', from: 583, to: 950 },
      { id: 'tang-kaiyuan-gate', name: '開遠門 Kaiyuan Gate', type: 'gate', from: 583, to: 950 },
      { id: 'tang-mingde-gate', name: '明德門 Mingde Gate', type: 'gate', from: 583, to: 950 },
      { id: 'tang-guozijian', name: 'Imperial Academy (Guozijian)', type: 'school', from: 583, to: 950 },
      { id: 'tang-persian-temple', name: 'Persian temple (Liquan ward)', type: 'temple', from: 677, to: 850 },
      { id: 'tang-jinguang-gate', name: '金光門 Jinguang Gate', type: 'gate', from: 583, to: 950 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        'Sweeping concave hip-and-gable (xieshan) grey semi-cylindrical tile roofs (#4B5259) with upturned corner flying eaves, layered crimson dougong bracket sets under deep overhangs, and glazed celadon/amber owl-tail chiwen ridge finials.',
      masonryAndWalls:
        'Battered ochre-taupe hangtu rammed-earth ward walls (#B99E7C), whitewashed plaster courtyard walls between vermilion-lacquered timber columns (#9E3329), and grey-brick multi-eave Tang pagoda masonry.',
      foliageAndTrees:
        'Scholar trees (Styphnolobium japonicum) lining Vermilion Bird Avenue, weeping willows along ward canals, courtyard peonies, plum blossoms, and bamboo groves.',
      residentR15Outfits: [
        'High-waisted Tang ruqun silk skirt in madder/apricot with flowing披帛 (pibo) shawl & silk bolt',
        'Round-collar Tang yuanlingpao official robe with black幞頭 (futou) gauze cap',
        'Sogdian Silk Road merchant caftan with peaked felt hat & camel-pack saddlebag',
        'Monastery novice grey-ochre kasaya robe near Ci’en pagoda',
      ],
      streetAnimalsAndFauna: [
        'Bactrian Silk Road camels & Ferghana saddle horses entering Kaiyuan Gate',
        'Two-wheeled ox carts & canal mill donkeys',
        'Pagoda swallows, courtyard magpies, and peony butterflies',
      ],
      waterAndAtmosphere:
        'Straight tree-lined Tang ward canals with arched stone bridges, misty Guanzhong morning golden light, temple incense & steaming West Market bun stalls, and warm red-silk paper lanterns at Dusk.',
    },
  },

  tenochtitlan: {
    slug: 'tenochtitlan',
    name: 'Tenochtitlan',
    subtitle: 'Mexica Island Capital of Chinampas, Causeways & Templo Mayor, 1519 CE',
    description:
      "Tenochtitlan and Mexico City from the Mexica island foundation in Lake Texcoco (1325 CE) through Motecuhzoma II's lacustrine metropolis of canals, chinampas, and the Templo Mayor to colonial and modern Mexico City.",
    center: [19.432, -99.145],
    radiusMeters: 5500,
    planCulture: 'mesoamerican',
    culturalThemeId: 'mesoamerican',
    biome: 'highland',
    defaultYear: 1519,
    timelineSpan: { start: 1200, end: 2100, present: 2026, eraCount: 12 },
    peakHistoricalEra: {
      id: 'mexica-era-moctezuma',
      name: "Moctezuma II's city",
      from: 1502,
      to: 1521,
      defaultYear: 1519,
      populationEstimate: 212500,
      populationRange: [150000, 300000],
      populationNote:
        'Survey estimate ~212,500 across 13.5 km² of artificial island and chinampas in 1519 CE — one of the largest cities in the 16th-century world.',
    },
    planUrl: '/worlds/cities/plans/tenochtitlan.json',
    notesUrl: '/worlds/cities/plans/tenochtitlan.notes.md',
    tourUrl: '/worlds/cities/tours/tenochtitlan.json',
    tourGuide: {
      name: 'Tiacapan',
      age: 15,
      sex: 'female',
      occupation: "Grows vegetables and flowers on her family's chinampa and paddles them to Tlatelolco market",
      home: "A farmer's house on the chinampas of Moyotlan, the south-west quarter",
      greeting:
        "Get in slowly. My canoe tips if you even think about it. Sit in the middle by the chilies, and don't rub your eyes afterwards.",
      characterAsset: 'mesoamerican-woman-f',
      tourYear: 1519,
      stopCount: 7,
    },
    counts: {
      landmarks: 57,
      districts: 151,
      streets: 9,
      walls: 1,
      waterBodies: 10,
      sources: 26,
    },
    landmarkHighlights: [
      { id: 'mexica-templo-mayor', name: 'Templo Mayor (Huey Teocalli, stage VII)', type: 'step_pyramid', from: 1502, to: 1523 },
      { id: 'mexica-ehecatl', name: 'Temple of Ehecatl-Quetzalcoatl', type: 'round_temple', from: 1486, to: 1523 },
      { id: 'mexica-tlatelolco-market', name: 'Market of Tlatelolco', type: 'market', from: 1473, to: 1523 },
      { id: 'mexica-palace-moctezuma', name: 'Palace of Moctezuma II (the new houses)', type: 'palace', from: 1505, to: 1522 },
      { id: 'mexica-palace-axayacatl', name: 'Palace of Axayacatl', type: 'palace', from: 1475, to: 1521 },
      { id: 'mexica-calmecac', name: 'Calmecac (school of the priests)', type: 'school', from: 1480, to: 1523 },
      { id: 'mexica-ball-court', name: 'Ball court (teotlachco)', type: 'plaza', from: 1486, to: 1523 },
      { id: 'mexica-eagles-house', name: 'House of the Eagle Warriors', type: 'temple', from: 1480, to: 1523 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        'Crisp flat lime-stuccoed beam roofs crowned with openwork stepped roof-combs and circular disk friezes on palaces/calmecac, twin high-pitched shrines (Tlaloc blue & Huitzilopochtli red) atop stepped pyramids, and woven reed-thatch roofs on outer chinampa cottages.',
      masonryAndWalls:
        'Dazzling burnished white lime stucco (#F5F1E6) over red-black porous volcanic tezontle (#7E3931) and grey basalt talud-tablero platforms, accented with Maya-blue (#3E8295) and cochineal-red (#A8382F) painted bands.',
      foliageAndTrees:
        'Slender ahuejote canal willows (Salix bonplandiana) anchoring rectangular chinampa beds, Montezuma bald cypresses (ahuehuete), maize/amaranth/marigold beds, and prickly-pear nopales.',
      residentR15Outfits: [
        'Embroidered white cotton huipil & indigo cueitl wrap skirt with chili/marigold canoe basket',
        'Knotted white/bordered cotton tilmatli cloak & maxtlatl loincloth',
        'Tlatelolco pochteca merchant cloak with woven tumpline (mecapal) cacao pack',
        'Feathered cotton ichcahuipilli tunic & turquoise headband in Sacred Precinct',
      ],
      streetAnimalsAndFauna: [
        'Flat-bottomed wooden acalli dugout canoes gliding along every chinampa canal',
        'Domesticated Mexica turkeys (huexolotl) & xoloitzcuintli courtyard dogs',
        'Lake Texcoco snowy egrets, ducks, hummingbirds, and monarch butterflies',
      ],
      waterAndAtmosphere:
        'Mirror-calm jade-turquoise Lake Texcoco & chinampa canals with willow-root bank menisci, twin Chapultepec aqueduct channels, copal-incense & temple brazier plumes, and crisp 2,240m Valley of Mexico highland sunlight.',
    },
  },

  london: {
    slug: 'london',
    name: 'London',
    subtitle: "Georgian Mercantile Metropolis of Wren's Spires & the Pool, 1750 CE",
    description:
      "London from Roman Londinium's bridge and forum (c. 50 CE) through Saxon Lundenwic, Medieval London Bridge, Wren's post-1666 rebuilding, Georgian, Victorian, and modern London to 2100.",
    center: [51.5075, -0.095],
    radiusMeters: 5500,
    planCulture: 'roman',
    culturalThemeId: 'georgian_british',
    biome: 'temperate',
    defaultYear: 1750,
    timelineSpan: { start: -100, end: 2100, present: 2026, eraCount: 22 },
    peakHistoricalEra: {
      id: 'earlymodern-era-georgian',
      name: 'Georgian London',
      from: 1714,
      to: 1800,
      defaultYear: 1750,
      populationEstimate: 675000,
      populationNote:
        'Mid-Georgian London in 1750 CE (the year Westminster Bridge opened): ~675,000 inhabitants, the largest city in Europe.',
    },
    planUrl: '/worlds/cities/plans/london.json',
    notesUrl: '/worlds/cities/plans/london.notes.md',
    tourUrl: '/worlds/cities/tours/london.json',
    tourGuide: {
      name: 'Samuel Turner',
      age: 28,
      sex: 'male',
      occupation: 'Licensed Thames waterman rowing passengers in his wherry from Southwark stairs',
      home: 'Two rooms off the Borough High Street in Southwark, near the foot of London Bridge',
      greeting:
        "Oars! You there, on the stairs. Step down careful, it's all weed at low water, and sit in the middle. I'll show you London from the best road in it.",
      characterAsset: 'early_modern-worker-m',
      tourYear: 1750,
      stopCount: 7,
    },
    counts: {
      landmarks: 259,
      districts: 244,
      streets: 2273,
      walls: 3,
      waterBodies: 41,
      sources: 62,
    },
    landmarkHighlights: [
      { id: 'earlymodern-st-pauls-cathedral', name: "St Paul's Cathedral", type: 'cathedral', from: 1710, to: 2100 },
      { id: 'medieval-old-london-bridge', name: 'Old London Bridge', type: 'bridge', from: 1209, to: 1831 },
      { id: 'earlymodern-westminster-bridge-1750', name: "Westminster Bridge (Labelye's)", type: 'bridge', from: 1750, to: 1861 },
      { id: 'earlymodern-royal-exchange-2', name: "The Royal Exchange (Jerman's)", type: 'market', from: 1669, to: 1839 },
      { id: 'earlymodern-covent-garden-piazza', name: 'Covent Garden piazza', type: 'plaza', from: 1637, to: 2100 },
      { id: 'earlymodern-custom-house', name: 'The Custom House', type: 'building', from: 1671, to: 2100 },
      { id: 'roman-basilica', name: 'The Roman basilica of Londinium', type: 'basilica', from: 120, to: 320 },
      { id: 'roman-amphitheatre', name: 'The Roman amphitheatre', type: 'amphitheater', from: 74, to: 400 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        'Steep Welsh slate & red clay pantile M-shaped Georgian roofs hidden behind brick fire-parapets with dormers and clustered terracotta chimney pots, punctuated by Wren’s pale Portland-stone church steeples and St Paul’s lead dome.',
      masonryAndWalls:
        'Warm yellow-brown London stock brick & rubbed red-brick window gauged arches (#A4573E / #B99B72) with crisp white-painted 6-over-6 Georgian sash frames, Portland stone quoins/cornices (#EAE6DD), and rounded river-cobble lanes.',
      foliageAndTrees:
        'London plane trees (Platanus × hispanica) in Covent Garden and Georgian squares, clipped boxwood hedges, Southwark kitchen-garden elms, and mossy Thames river-stair stonework.',
      residentR15Outfits: [
        'Thames waterman red/blue wool coat, breeches, white stockings & tricorne hat',
        'Georgian coffee-house merchant waistcoated frock coat & powdered wig',
        'Covent Garden market woman quilted petticoat, linen fichu & mob cap',
        'Pool lighterman canvas smock & tarred leather hat',
      ],
      streetAnimalsAndFauna: [
        'Thames passenger wherries, spritsail barges & tall-masted colliers in the Pool',
        'Hackney coach horse-pairs & Smithfield drover cattle/sheep',
        'Wheelings flocks of Thames gulls, bridge starlings, and square sparrows',
      ],
      waterAndAtmosphere:
        'Tidal pewter-olive Thames rushing through Old London Bridge’s starlings with whitewater foam, soft sea-coal chimney smoke wisps, silvery maritime cloud light, and warm multi-pane coffee-house & oil street-lamp glow at Dusk.',
    },
  },

  paris: {
    slug: 'paris',
    name: 'Paris',
    subtitle: 'Limestone Mansards, Seine Bridges & Revolutionary Les Halles, 1790 CE',
    description:
      "Paris from the Parisii's island and Roman Lutetia (before 52 BCE) through Medieval Notre-Dame, Enlightenment & Revolutionary Paris of 1790, and Haussmann's boulevards to 2100.",
    center: [48.857, 2.346],
    radiusMeters: 5500,
    planCulture: 'roman',
    culturalThemeId: 'victorian_industrial',
    biome: 'temperate',
    defaultYear: 1790,
    timelineSpan: { start: -250, end: 2100, present: 2026, eraCount: 24 },
    peakHistoricalEra: {
      id: 'earlymodern-era-revolution',
      name: 'Enlightenment & Revolutionary Paris (to Haussmann)',
      from: 1789,
      to: 1800,
      defaultYear: 1790,
      populationEstimate: 640000,
      populationRange: [600000, 700000],
      populationNote:
        'c. 640,000 inhabitants inside Ledoux’s Farmers-General wall in 1789–1790 (growing to 2.91M by 1921 across Haussmann’s 20 arrondissements).',
    },
    planUrl: '/worlds/cities/plans/paris.json',
    notesUrl: '/worlds/cities/plans/paris.notes.md',
    tourUrl: '/worlds/cities/tours/paris.json',
    tourGuide: {
      name: 'Geneviève Royer',
      age: 36,
      sex: 'female',
      occupation: 'Sells herring and sea fish from a stall in Les Halles',
      home: 'Two rooms four flights up in rue de la Cossonnerie, beside Les Halles',
      greeting:
        'Bonjour, citizen! Mind the mud, it never comes out. Stay by me and nobody will cheat you.',
      characterAsset: 'early_modern-woman-f',
      tourYear: 1790,
      stopCount: 7,
    },
    counts: {
      landmarks: 285,
      districts: 199,
      streets: 3971,
      walls: 9,
      waterBodies: 54,
      sources: 53,
    },
    landmarkHighlights: [
      { id: 'earlymodern-tuileries-palace', name: 'The Tuileries Palace', type: 'palace', from: 1610, to: 1883 },
      { id: 'earlymodern-halles-henri-ii', name: "Les Halles (Henri II's)", type: 'market', from: 1572, to: 1854 },
      { id: 'earlymodern-ecole-militaire', name: 'The École Militaire', type: 'palace', from: 1780, to: null },
      { id: 'earlymodern-observatoire', name: 'The Observatoire', type: 'palace', from: 1672, to: null },
      { id: 'earlymodern-barriere-barriere-de-la-villette-the-rotonde', name: 'Barrière de la Villette (Ledoux Rotonde)', type: 'gate', from: 1788, to: null },
      { id: 'lutetia-petit-pont', name: 'The Petit-Pont', type: 'bridge', from: 0, to: 886 },
      { id: 'lutetia-nautes', name: 'The Pillar of the Boatmen', type: 'column', from: 20, to: 300 },
      { id: 'lutetia-palatium', name: 'The Palace on the Île de la Cité', type: 'palace', from: 330, to: 1000 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        'Double-pitched French mansard roofs in blue-grey Loire slate and weathered zinc (#58636E) studded with oval oeil-de-boeuf and pedimental dormers plus clustered ochre clay chimney pots.',
      masonryAndWalls:
        'Creamy golden Lutetian limestone (pierre de taille, #EBE2CE) with horizontal rustication, forged charcoal-iron balcony railings (#2F3337), wooden louvered shutters, and fan-patterned pavé du Roi sandstone cobbles.',
      foliageAndTrees:
        'Pleached chestnut and lime (Tilia) allées in the Tuileries and Palais-Royal, Île de la Cité bank willows, and wrought-iron balcony geranium boxes.',
      residentR15Outfits: [
        'Les Halles poissarde striped skirt, linen apron, neckerchief & tricolore cockade cap',
        'Sans-culotte artisan carmagnole jacket, striped trousers & red Phrygian bonnet',
        'National Guard blue-white-red coat with crossbelts & bicorne',
        'Bourgeois frock coat & walking cane along the Palais-Royal arcades',
      ],
      streetAnimalsAndFauna: [
        'Fast Dieppe chasse-marée fish carts & Seine timber/wine barges',
        'Fiacre cabriolet horses & market porters’ handcarts',
        'Île de la Cité pigeons, Seine swans/ducks, and Tuileries butterflies',
      ],
      waterAndAtmosphere:
        'Celadon-slate Seine wrapping the Île de la Cité and Île Saint-Louis with arched stone bridge reflections, bakery chimney plumes, luminous Parisian pastel cumulus skies, and suspended street réverbère lanterns at Dusk.',
    },
  },

  'new-york': {
    slug: 'new-york',
    name: 'New York',
    subtitle: 'Art Deco Setback Towers, Tenements & Hudson Piers, 1931 CE',
    description:
      'New York from Lenape Mannahatta (1500 CE) and Dutch New Amsterdam through Gilded Age brownstones and tenements to the 1931 Art Deco skyline of the Empire State Building, Penn Station, and Hudson piers.',
    center: [40.723, -73.999],
    radiusMeters: 6000,
    planCulture: 'native_american',
    culturalThemeId: 'victorian_industrial',
    biome: 'temperate',
    defaultYear: 1931,
    timelineSpan: { start: 1500, end: 2100, present: 2026, eraCount: 16 },
    peakHistoricalEra: {
      id: 'modern-era-deco',
      name: 'Art Deco and the Depression',
      from: 1929,
      to: 1945,
      defaultYear: 1931,
      populationEstimate: 6930446,
      populationNote:
        '1930 U.S. Census: 6,930,446 residents as the Empire State Building opened on 1 May 1931.',
    },
    planUrl: '/worlds/cities/plans/new-york.json',
    notesUrl: '/worlds/cities/plans/new-york.notes.md',
    tourUrl: '/worlds/cities/tours/new-york.json',
    tourGuide: {
      name: "Salvatore 'Sal' Russo",
      age: 36,
      sex: 'male',
      occupation: 'Drives a taxicab for a fleet garage out of Greenwich Village',
      home: 'A fourth-floor tenement flat on Carmine Street, Greenwich Village',
      greeting: "Hello there, pal! Hop in the front. For you the meter's off today.",
      characterAsset: 'modern-resident-m',
      tourYear: 1931,
      stopCount: 7,
    },
    counts: {
      landmarks: 104,
      districts: 133,
      streets: 887,
      walls: 1,
      waterBodies: 380,
      sources: 41,
    },
    landmarkHighlights: [
      { id: 'modern-empire-state', name: 'The Empire State Building', type: 'skyscraper', from: 1931, to: null },
      { id: 'modern-woolworth', name: 'The Woolworth Building', type: 'skyscraper', from: 1913, to: null },
      { id: 'modern-penn-station', name: 'Pennsylvania Station (McKim, Mead & White)', type: 'station', from: 1910, to: 1963 },
      { id: 'modern-nypl', name: 'The New York Public Library', type: 'library', from: 1911, to: null },
      { id: 'city19-jefferson-market', name: 'The Jefferson Market Courthouse', type: 'town_hall', from: 1877, to: null },
      { id: 'manahatta-marckvelt', name: 'The Marckvelt (Bowling Green)', type: 'plaza', from: 1638, to: null },
      { id: 'manahatta-fort-amsterdam', name: 'Fort Amsterdam', type: 'fortress', from: 1626, to: 1664 },
      { id: 'manahatta-stadt-huys', name: 'The Stadt Herberg (Stadt Huys)', type: 'town_hall', from: 1642, to: 1699 },
    ],
    tinyGladeRestyling: {
      roofSystem:
        '1916-Zoning-Law wedding-cake Art Deco stepped setbacks crowned with brushed nickel/copper spires, paired with corbelled tenement cornices and conical cedar rooftop water tanks on steel trestles.',
      masonryAndWalls:
        'Indiana buff limestone & glazed terracotta skyscraper spandrels (#DFD5C0), Greenwich Village Connecticut brownstone & Hudson red-brick walkups (#8D4536) with wrought-iron fire escapes, and Belgian-block pier streets.',
      foliageAndTrees:
        'Washington Square & Bryant Park American elms and London planes, Greenwich Village backyard ailanthus trees, and tenement window-sill flowerpots.',
      residentR15Outfits: [
        '1931 taxi driver wool newsboy cap, leather-trimmed jacket & cuffed trousers',
        'Midtown office clerk double-breasted wool suit & felt fedora with newspaper',
        'Cloche-hatted wool coat & scarf in Fifth Avenue / Village tones',
        'Hudson pier longshoreman peacoat, watch cap & cargo hook',
      ],
      streetAnimalsAndFauna: [
        '1930s yellow-and-ochre checker taxicabs, Hudson steam tugboats & car-float barges',
        'Tenth Avenue mounted red-flag freight outriders & pushcart peddlers',
        'Rooftop pigeon flocks, Upper Bay harbor gulls, and park sparrows',
      ],
      waterAndAtmosphere:
        'Deep slate-blue Hudson & East River finger-pier slips with tugboat wake foam, white Manhattan district-steam plumes rising from street grates and setbacks, dramatic canyon sunbeams, and thousands of warm golden skyscraper windows at Dusk.',
    },
  },
}

export const MUSED_CITY_SLUGS: readonly MusedCitySlug[] = [
  'rome',
  'athens',
  'alexandria',
  'babylon',
  'jerusalem',
  'constantinople',
  'changan',
  'tenochtitlan',
  'london',
  'paris',
  'new-york',
] as const

export const MUSED_CITY_LIST: readonly MusedCityManifest[] = MUSED_CITY_SLUGS.map(
  slug => MUSED_CITIES[slug],
)

export function isMusedCitySlug(value: string): value is MusedCitySlug {
  return Object.prototype.hasOwnProperty.call(MUSED_CITIES, value)
}

export function getMusedCity(slug: MusedCitySlug): MusedCityManifest {
  return MUSED_CITIES[slug]
}

export function getMusedCitiesByTheme(themeId: CulturalThemeId): MusedCityManifest[] {
  return MUSED_CITY_LIST.filter(city => city.culturalThemeId === themeId)
}
