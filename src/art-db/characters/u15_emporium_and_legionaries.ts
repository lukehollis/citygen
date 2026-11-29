// Central Tiny Glade Art Database — Character Wardrobe Shard u15
// R15 × Tiny Glade Emporium Dockworkers, Circus Maximus Factions, Urban Vigiles & Praetorian Cohort.
// Grounds Mused crowd slots (`roman-slave-m`, `roman-legionary-m`) and R15 couture rigs (`romanCharacterRig.ts`)
// in excavated Roman archaeology, epigraphy (CIL VI), and exact `rome.json` landmark provenance.

import type { BufferGeometry } from "three";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { CharacterWardrobeBlueprint } from "../types";

/**
 * Mineral & plant-derived matte gouache dye swatches (`roughness = 0.89`) calibrated for
 * Tiny Glade × R15 couture shading (`aWearData` / `aPatinaData`) with zero toy-plastic saturation.
 */
const U15_GOUACHE_DYES = {
  coarseWoolRusset: "#a66c44",
  coarseWoolWalnut: "#7d5c43",
  oilStainedSienna: "#9c6442",
  rawHempLinen: "#cfc0a2",
  madderCrimson: "#8f382e",
  madderDeep: "#7a2c26",
  madderSweatband: "#964234",
  prasinaGreen: "#5a7644",
  prasinaCap: "#465e34",
  venetaBlue: "#486580",
  venetaCape: "#39526a",
  russataRed: "#9b4335",
  albataChalk: "#e6dbc6",
  ochreTrim: "#c29248",
  oiledLeather: "#6c482e",
  scorteaTan: "#9c6e44",
  bootHide: "#4d3322",
  caligaeHide: "#462b1c",
  ironPlate: "#7c8289",
  ironMail: "#686e75",
  burnishedBronze: "#b28a46",
  hairEspresso: "#241610",
  hairChestnut: "#341e14",
  hairWalnut: "#452718",
  hairAuburn: "#562c18",
} as const;

/**
 * Character Shard `u15` (`roman-slave-m`, `roman-legionary-m`):
 * Ordered so the flagship Emporium *Saccarius* (`roman-slave-m`) and flagship
 * *Miles Praetorianus* (`roman-legionary-m`) register cleanly as the canonical lookup entries
 * while exposing all 9 specialized dockworker, circus faction, and urban garrison wardrobes
 * inside the Central Art Database Inspector (`/art-db`).
 */
export const CHAR_SHARD_U15: CharacterWardrobeBlueprint[] = [
  // =========================================================================
  // 1. EMPORIUM & MONTE TESTACCIO STEVEDORES / RIVER PORT CREW
  // =========================================================================
  {
    meta: {
      id: "character:rome:u15-testaccio-phalangarius",
      title: "Testaccio Amphora Stevedore",
      latinName: "Phalangarius Olearius",
      category: "character",
      culture: "roman",
      eraSpan: [-20, 260],
      landmarkIds: ["a2-monte-testaccio", "a2-emporium", "a2-horrea-galbae"],
      dimensionsM: [0.72, 0.58, 1.54],
      materials: [
        "coarse unbleached wool exomis",
        "quilted hemp shoulder pad (centunculus)",
        "oiled ox-hide sling straps",
        "madder-dyed linen brow fascia",
        "terracotta Baetican Dressel 20 amphora",
      ],
      tinyGladeDetails: [
        "R15 chamfered-block torso (1.02x scale) grounded flush at y = 0.000 m with +2 cm #2c1c30 sandal contact puddle",
        "Minkowski 3-zone C1 head-clearance espresso curls (>= +6 mm SDF) with flush madder linen fascia sweatband",
        "Conformal rounded-rectangle hemp shoulder pad & waist apron shaded in 0.89 roughness warp-weft gouache",
        "Crushed-amphora terracotta dust & olive-oil patina on lower hem and strapped leather soleae",
      ],
      historicalSources: [
        "Rodríguez Almeida, Il Monte Testaccio: ambiente, storia, materiali (1984) — ~53M Dressel 20 oil amphorae dumped c. 20 BCE–260 CE",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome (1929), s.v. Emporium & Mons Testaceus",
        "LTUR II (1995), s.v. Emporium; Lanciani FUR Sheet 40",
        "Vitruvius, De Architectura 10.3.7 (phalangarii carrying poles); CIL VI.9717 (collegium phalangariorum)",
      ],
      districtTag: "Emporium & Monte Testaccio",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 1428,
        triangleCount: 476,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added watertight outward-CCW Dressel 20 amphora & phalanga sling-cradle 3D prop grounded at y = 0; replaced post-260 CE Pons Probi haunt with contemporaneous Porticus Aemilia; verified Rodríguez Almeida & CIL VI.9717 citations.",
      },
    },
    musedCharacterId: "roman-slave-m",
    r15RoleId: "cellarius",
    body: "male",
    socialClass: "servile",
    garmentSummary:
      "Knee-length oil-darkened sienna wool tunica with rolled sleeves, coarse hemp waist apron and padded shoulder centunculus, madder brow fascia, and strapped soleae.",
    palette: {
      tunicHex: U15_GOUACHE_DYES.oilStainedSienna,
      overgarmentHex: U15_GOUACHE_DYES.rawHempLinen,
      trimHex: U15_GOUACHE_DYES.oiledLeather,
      headwearHex: U15_GOUACHE_DYES.madderSweatband,
      footwearHex: U15_GOUACHE_DYES.bootHide,
      hairHex: U15_GOUACHE_DYES.hairEspresso,
    },
    signatureProp:
      "Two-handled Baetican Dressel 20 globular olive-oil amphora (70 L) with ink tituli picti and pine-pitch stopper",
    haunts: ["a2-emporium", "a2-horrea-galbae", "a2-monte-testaccio", "a2-porticus-aemilia"],
  },
  {
    meta: {
      id: "character:rome:u15-tiber-helciarius",
      title: "Tiber Barge Haulageman",
      latinName: "Helciarius Caudicarius",
      category: "character",
      culture: "roman",
      eraSpan: [-193, 500],
      landmarkIds: ["a2-emporium", "a2-porticus-aemilia", "a4-pons-sublicius", "a4-pons-aemilius"],
      dimensionsM: [0.7, 0.56, 1.56],
      materials: [
        "homespun walnut wool tunica",
        "split ox-hide scortea harness jerkin",
        "3-strand braided hemp tow-rope (helcium)",
        "woad-dyed linen headband",
        "rawhide ankle-laced perones",
      ],
      tinyGladeDetails: [
        "Conformal laced tan split-leather scortea jerkin with scooped armholes and zero protruding box corners",
        "3-loop coiled hemp barge tow-line slung across hip with seasoned ash chest-yoke bar",
        "3D relief eyes, angled brows, rosy cheeks, and low trimmed jaw beard strictly <= headY - 0.070 m below smile",
        "Heavy Tiber river-silt hem wear (mudWear = 0.68) and #3b263e plum kolpos fold-crease AO",
      ],
      historicalSources: [
        "Martial, Epigrams 4.64.22 (chants of the helciarii towing river barges up the Tiber)",
        "Procopius, History of the Wars 5.26.9-12 (caudicariae towed from Portus along the Tiber bank)",
        "Platner-Ashby (1929), s.v. Emporium, Pons Sublicius & Pons Aemilius",
        "Aldrete, Floods of the Tiber in Ancient Rome (2007); Claridge, Rome (2010), Aventine & Riverbank",
      ],
      districtTag: "Emporium & Tiber Quays",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 1656,
        triangleCount: 552,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added watertight outward-CCW 3-coil braided hemp helcium, ash chest-yoke, and turned oak mooring-pin prop grounded at y = 0 inside [-0.35, +0.35] x [-0.28, +0.28]; verified Martial 4.64.22 & Procopius 5.26 citations and rome.json quay landmarks.",
      },
    },
    musedCharacterId: "roman-slave-m",
    r15RoleId: "bubulcus",
    body: "male",
    socialClass: "servile",
    garmentSummary:
      "Sun-weathered walnut wool tunica bloused high for towpath wading, conformal laced split-leather scortea harness jerkin, woad linen sweatband, and mud-caked rawhide perones.",
    palette: {
      tunicHex: U15_GOUACHE_DYES.coarseWoolWalnut,
      overgarmentHex: U15_GOUACHE_DYES.scorteaTan,
      trimHex: U15_GOUACHE_DYES.rawHempLinen,
      headwearHex: U15_GOUACHE_DYES.venetaBlue,
      footwearHex: U15_GOUACHE_DYES.bootHide,
      hairHex: U15_GOUACHE_DYES.hairChestnut,
    },
    signatureProp:
      "Coiled 3-loop braided hemp barge tow-line (helcium) with ash-wood chest yoke and oak mooring-pin",
    haunts: ["a2-emporium", "a2-porticus-aemilia", "a2-portunus", "a4-pons-sublicius", "a4-pons-aemilius"],
  },

  // =========================================================================
  // 2. CIRCUS MAXIMUS FACTIONS (PRASINA, VENETA, RUSSATA & ALBATA)
  // =========================================================================
  {
    meta: {
      id: "character:rome:u15-circus-prasina",
      title: "Circus Maximus Green Faction Supporter",
      latinName: "Factionarius Prasinus",
      category: "character",
      culture: "roman",
      eraSpan: [-46, 549],
      landmarkIds: ["a2-circus-maximus", "a2-obelisk-ramesses", "a2-arch-titus-circus", "a4-circus-flaminius"],
      dimensionsM: [0.66, 0.52, 1.51],
      materials: [
        "weld-and-woad overdyed leek-green wool tunica",
        "unbleached linen cheer-scarf (sudarium)",
        "felted moss-green wool pilleus cap",
        "woven ochre sleeve bands (orbiculi)",
        "calfskin ankle-laced perones",
      ],
      tinyGladeDetails: [
        "Bloused kolpos tunic in muted mineral leek-green gouache (#5a7644) with cross-stitched linen hem patch",
        "Minkowski C1 fitted wool pilleus cap pivoted at local hatband [0, headY + 0.094, -0.002] with topSunBleach <= 0.05",
        "Conformal knotted linen shoulder sudarium draped smoothly across the rounded-rectangle torso contour",
        "Golden Murcia-valley harena sand patina dusted along calfskin perones and pleated skirt hem",
      ],
      historicalSources: [
        "Humphrey, Roman Circuses: Arenas for Chariot Racing (1986), Circus Maximus 595.6 × 149.9 m & faction seating",
        "Juvenal, Satires 11.197-201 ('eventum viridis quo colligo panni', roar for the Green cloth)",
        "Martial, Epigrams 10.48 & 11.33 (Factio Prasina); Pliny the Elder, NH 7.186",
        "Platner-Ashby (1929), s.v. Circus Maximus & Stabula IIII Factionum; CIL VI.10048 (Diocles)",
      ],
      districtTag: "Circus Maximus & Murcia Valley",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 1128,
        triangleCount: 376,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added watertight outward-CCW oak plinth, leek-green felted pilleus on peg, folded linen mappa, lead horse-tally tessera, and victory palm frond prop grounded at y = 0; verified Humphrey (1986), Juvenal 11.197-201 & CIL VI.10048.",
      },
    },
    musedCharacterId: "roman-slave-m",
    r15RoleId: "vindemiator",
    body: "male",
    socialClass: "plebeian",
    garmentSummary:
      "Weld-and-woad leek-green kolpos tunica with rolled cuffs and ochre weave bands, knotted white linen cheer-scarf, moss-green felted pilleus cap, and harena-dusted perones.",
    palette: {
      tunicHex: U15_GOUACHE_DYES.prasinaGreen,
      overgarmentHex: U15_GOUACHE_DYES.albataChalk,
      trimHex: U15_GOUACHE_DYES.ochreTrim,
      headwearHex: U15_GOUACHE_DYES.prasinaCap,
      footwearHex: U15_GOUACHE_DYES.oiledLeather,
      hairHex: U15_GOUACHE_DYES.hairEspresso,
    },
    signatureProp:
      "Waved white-linen circus kerchief (mappa), stamped lead horse-tally token (tessera), and braided palm frond",
    haunts: ["a2-circus-maximus", "a2-obelisk-ramesses", "a2-arch-titus-circus", "a4-circus-flaminius"],
  },
  {
    meta: {
      id: "character:rome:u15-circus-veneta",
      title: "Circus Maximus Blue Faction Partisan",
      latinName: "Factionarius Venetus",
      category: "character",
      culture: "roman",
      eraSpan: [-46, 549],
      landmarkIds: ["a2-circus-maximus", "a2-arch-titus-circus", "a2-ceres", "a4-circus-flaminius"],
      dimensionsM: [0.68, 0.54, 1.53],
      materials: [
        "woad-indigo sea-blue wool tunica",
        "hooded deep-blue wool cucullus weather capelet",
        "cross-gartered linen fasciae crurales",
        "carved oak cloak toggle",
        "tanned ox-hide perones",
      ],
      tinyGladeDetails: [
        "Conformal hooded cucullus capelet in desaturated woad-indigo (#39526a) with turned oak throat toggle",
        "Cross-gartered calf wraps (fasciae crurales) over ankle-laced perones grounded cleanly at y = 0.000 m",
        "Tapered U-curved skirt panels eliminating waist-hinge clipping during animated cheering and striding",
        "Matte gouache wool micro-grain with #3b263e plum fold AO under the shoulder hood drape",
      ],
      historicalSources: [
        "Humphrey, Roman Circuses (1986), rivalry of the Veneti (Blues) and Prasini (Greens) in the Circus Maximus",
        "Tertullian, De Spectaculis 9 (colors of the four circus factions dedicated to sky/sea, earth, summer, winter)",
        "Suetonius, Vitellius 7 & 14 (imperial patronage of the Veneta factio); Cassius Dio 78.10",
        "Platner-Ashby (1929), s.v. Circus Maximus; Claridge, Rome (2010), Circus Maximus",
      ],
      districtTag: "Circus Maximus & Murcia Valley",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 1116,
        triangleCount: 372,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added watertight outward-CCW Veneta woad-blue pennant on ash staff, leather pera satchel, bone wager dice, rolled hooded cucullus, and betting diptych prop grounded at y = 0; verified Tertullian De Spectaculis 9 & Suetonius Vitellius 7.",
      },
    },
    musedCharacterId: "roman-slave-m",
    r15RoleId: "pastor",
    body: "male",
    socialClass: "plebeian",
    garmentSummary:
      "Woad-blue wool tunica paired with a conformal hooded deep-blue cucullus capelet for open-air cavea benches, slung leather racing-tally satchel, and cross-gartered perones.",
    palette: {
      tunicHex: U15_GOUACHE_DYES.venetaBlue,
      overgarmentHex: U15_GOUACHE_DYES.venetaCape,
      trimHex: U15_GOUACHE_DYES.albataChalk,
      headwearHex: U15_GOUACHE_DYES.venetaCape,
      footwearHex: U15_GOUACHE_DYES.bootHide,
      hairHex: U15_GOUACHE_DYES.hairAuburn,
    },
    signatureProp:
      "Woad-dyed linen faction pennant on ash staff and leather racing-programme satchel (pera) with bone wager dice",
    haunts: ["a2-circus-maximus", "a2-arch-titus-circus", "a2-ceres", "a4-circus-flaminius"],
  },
  {
    meta: {
      id: "character:rome:u15-circus-russata-groom",
      title: "Circus Carceres Red & White Stable-Groom",
      latinName: "Stabularis Factionis Russatae et Albatae",
      category: "character",
      culture: "roman",
      eraSpan: [-329, 549],
      landmarkIds: ["a2-circus-maximus", "a2-ceres", "a4-circus-flaminius", "a4-circus-gaius-nero"],
      dimensionsM: [0.7, 0.56, 1.54],
      materials: [
        "madder-red coarse wool stable tunica",
        "chalk-white bleached linen sparsor apron",
        "braided rawhide leather waist belt",
        "terracotta wheel-cooling lagona pitcher",
        "rawhide soleae",
      ],
      tinyGladeDetails: [
        "Two-tone historic livery pairing madder-red Russata wool with chalk-white Albata linen apron and neckband",
        "Two-handed vessel carry posture aligned to the R15 cellarius rig for splashing overheated quadriga axles",
        "Flush madder-crimson brow fascia projected cleanly onto the beveled Roblox cylinder head SDF",
        "Warm chalk-dust & arena-sand lower-hem patina with zero glossy specular highlights",
      ],
      historicalSources: [
        "Livy 8.20 (first permanent carceres starting gates of the Circus Maximus, 329 BCE)",
        "Humphrey, Roman Circuses (1986), sparsor water-carriers & Stabula Quattuor Factionum in Regio IX",
        "LTUR IV (1999), s.v. Stabula Quattuor Factionum; Lanciani FUR Sheet 21 (Campus Martius stables)",
        "CIL VI.10046–10056 (circus familiae: stabulares, sparsores, conditores, and agitatores of Russata & Albata)",
      ],
      districtTag: "Circus Maximus & Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 1440,
        triangleCount: 480,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added watertight outward-CCW terracotta sparsor lagona water-pitcher with twin arched handles, oak ring-pad, and folded Albata cloth grounded at y = 0; verified Livy 8.20, LTUR IV Stabula Quattuor Factionum & CIL VI.10046-10056.",
      },
    },
    musedCharacterId: "roman-slave-m",
    r15RoleId: "cellarius",
    body: "male",
    socialClass: "servile",
    garmentSummary:
      "Madder-red Russata wool tunica with rolled sleeves, chalk-white Albata linen sparsor apron and waist belt, flush red brow band, and dust-caked leather soleae.",
    palette: {
      tunicHex: U15_GOUACHE_DYES.russataRed,
      overgarmentHex: U15_GOUACHE_DYES.albataChalk,
      trimHex: U15_GOUACHE_DYES.oiledLeather,
      headwearHex: U15_GOUACHE_DYES.madderDeep,
      footwearHex: U15_GOUACHE_DYES.bootHide,
      hairHex: U15_GOUACHE_DYES.hairWalnut,
    },
    signatureProp:
      "Terracotta sparsor water-jar (lagona) for cooling quadriga wheel-hubs and horses around the spina turning posts",
    haunts: ["a2-circus-maximus", "a2-ceres", "a4-circus-flaminius", "a4-circus-gaius-nero"],
  },

  // Canonical flagship `roman-slave-m` lookup entry (Emporium grain-porter)
  {
    meta: {
      id: "character:rome:u15-emporium-saccarius",
      title: "Emporium Grain-Porter",
      latinName: "Saccarius Frumentarius",
      category: "character",
      culture: "roman",
      eraSpan: [-193, 500],
      landmarkIds: ["a2-emporium", "a2-porticus-aemilia", "a2-horrea-galbae", "a-horrea-agrippiana"],
      dimensionsM: [0.68, 0.56, 1.56],
      materials: [
        "sun-bleached russet coarse wool tunica",
        "wide oiled ox-hide lumbar belt",
        "recessed madder-dyed linen brow cloth",
        "woven flax grain-sack (saccus frumentarius)",
        "mud-dusted ankle-laced perones",
      ],
      tinyGladeDetails: [
        "Flagship roman-slave-m dockworker rig (1.01x scale) with stitched knee patch and flour-dusted shoulder chalk",
        "Wide oiled-hide lumbar support belt with slung terracotta canteen (laguncula) and brass tally-token hook",
        "Minkowski 3-zone C1 walnut hair shell with recessed madder brow sweatband (zero forehead clipping)",
        "High hem mud/chaff wear (0.72) and sole-flush y = 0.000 m stance across Emporium travertine ramps",
      ],
      historicalSources: [
        "Livy 35.10.12 & 41.27.8 (Emporium 500 × 90 m & Porticus Aemilia 487 × 60 m laid out 193–174 BCE)",
        "Platner-Ashby (1929), s.v. Emporium, Porticus Aemilia & Horrea Galbae (200 × 155 m, 140 ground vaults)",
        "LTUR III (1996), s.v. Horrea Galbana & Horrea Agrippiana; Lanciani FUR Sheets 34 & 40",
        "CIL VI.9801 & XIV.4285 (corpus saccariorum); Ostia Piazzale delle Corporazioni & Isis Giminiana fresco",
      ],
      districtTag: "Emporium & Horrea Galbana",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 1452,
        triangleCount: 484,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added watertight outward-CCW 40 kg flax saccus frumentarius with Annona seal and slung terracotta laguncula canteen grounded at y = 0; verified Livy 35.10.12, LTUR III Horrea Galbana & CIL VI.9801.",
      },
    },
    musedCharacterId: "roman-slave-m",
    r15RoleId: "agricola",
    body: "male",
    socialClass: "servile",
    garmentSummary:
      "Sun-bleached russet wool work-tunica with rolled cuffs and stitched knee patch, wide oiled ox-hide lumbar belt with terracotta canteen, madder brow sweatband, and rawhide perones.",
    palette: {
      tunicHex: U15_GOUACHE_DYES.coarseWoolRusset,
      overgarmentHex: U15_GOUACHE_DYES.rawHempLinen,
      trimHex: U15_GOUACHE_DYES.oiledLeather,
      headwearHex: U15_GOUACHE_DYES.madderSweatband,
      footwearHex: U15_GOUACHE_DYES.bootHide,
      hairHex: U15_GOUACHE_DYES.hairWalnut,
    },
    signatureProp:
      "Stitched 40 kg woven flax sack of Alexandrian wheat (saccus frumentarius) stamped with Prefect of the Annona seal",
    haunts: ["a2-emporium", "a2-porticus-aemilia", "a2-horrea-galbae", "a-horrea-agrippiana"],
  },

  // =========================================================================
  // 3. URBAN VIGILES, URBAN COHORT & PRAETORIAN GUARD (`roman-legionary-m`)
  // =========================================================================
  {
    meta: {
      id: "character:rome:u15-urban-vigiles",
      title: "Urban Vigiles Night-Watchman",
      latinName: "Miles Cohortis Vigilum (Sparteolus)",
      category: "character",
      culture: "roman",
      eraSpan: [6, 330],
      landmarkIds: ["a2-insula-aracoeli", "a3-forum-augustus", "a3-trajan-markets", "a2-emporium", "a-forum-square"],
      dimensionsM: [0.7, 0.56, 1.57],
      materials: [
        "dark madder-brown wool tunica",
        "boiled ox-hide subarmalis fire-jerkin",
        "forged iron Montefortino-style watch galea",
        "pitched stave-built oak fire-bucket (hama)",
        "hobnailed leather caligae",
      ],
      tinyGladeDetails: [
        "Conformal laced boiled-leather subarmalis jerkin protecting chest from falling insula embers",
        "Stave-built oak & pitched-esparto hama water-bucket carried via R15 bubulcus bail-handle grip",
        "Matte forged-iron galea helmet with whetstone-brightened rim bevels (roughness 0.52 metalness 0.0 gouache)",
        "Subura hearth-soot & wet ash patina brushed onto boots and lower tunic folds",
      ],
      historicalSources: [
        "Cassius Dio 55.26.4 & Suetonius, Augustus 30 (Augustus creates 7 Cohortes Vigilum in 6 CE)",
        "Juvenal, Satires 14.305 (hamae fire-buckets); Petronius, Satyricon 78 (vigiles with water & axes)",
        "Sablayrolles, Libertinus Miles: les cohortes de vigiles (1996); CIL VI.1056–1058 (Vigiles cohort rolls)",
        "Platner-Ashby (1929), s.v. Cohortes Vigilum (excubitoria across the 14 Augustan regiones); Claridge, Rome (2010)",
      ],
      districtTag: "Subura, Insulae & Forum Boarium",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 1362,
        triangleCount: 454,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added watertight outward-CCW pitched oak hama fire-bucket, iron dolabra fire-axe, and dusk-glowing bronze horn night lantern (glow = 0.65) grounded at y = 0; verified Cassius Dio 55.26.4, Juvenal 14.305 & CIL VI.1056-1058.",
      },
    },
    musedCharacterId: "roman-legionary-m",
    r15RoleId: "bubulcus",
    body: "male",
    socialClass: "military",
    garmentSummary:
      "Dark madder-brown wool tunica beneath a conformal boiled-leather fire-watch jerkin, forged iron watch-galea, coiled wet-blanket sling, and hobnailed leather caligae.",
    palette: {
      tunicHex: U15_GOUACHE_DYES.madderDeep,
      overgarmentHex: U15_GOUACHE_DYES.oiledLeather,
      trimHex: U15_GOUACHE_DYES.burnishedBronze,
      headwearHex: U15_GOUACHE_DYES.ironMail,
      footwearHex: U15_GOUACHE_DYES.caligaeHide,
      hairHex: U15_GOUACHE_DYES.hairChestnut,
    },
    signatureProp:
      "Pitched oak-and-esparto fire-bucket (hama), iron dolabra fire-axe, and bronze horn-paned night lantern",
    haunts: ["a2-insula-aracoeli", "a3-forum-augustus", "a3-trajan-markets", "a2-emporium", "a-forum-square"],
  },
  {
    meta: {
      id: "character:rome:u15-castra-peregrina-speculator",
      title: "Urban Cohort & Castra Peregrina Patrolman",
      latinName: "Miles Cohortis Urbanae et Frumentarius",
      category: "character",
      culture: "roman",
      eraSpan: [13, 410],
      landmarkIds: ["a2-castra-peregrina", "a2-arch-dolabella", "a-forum-square", "a3-colosseum", "a3-macellum-liviae"],
      dimensionsM: [0.7, 0.56, 1.56],
      materials: [
        "off-white & madder-trimmed wool tunica militaris",
        "iron ring-mail lorica hamata",
        "conformal rust-ochre wool sagum cloak",
        "bronze penannular fibula & cingulum studs",
        "hinged boxwood dispatch tabula & bronze stilus",
      ],
      tinyGladeDetails: [
        "Conformal wool sagum cloak clasped at right shoulder with bronze penannular fibula (R15 vilicus silhouette)",
        "Textured iron-grey lorica hamata gouache micro-stipple with tin-brightened shoulder doubling rim",
        "Leather dispatch satchel (marsupium) & hinged wax tabula inspected on beat via inspect_tablet state",
        "Warm travertine road-dust hem shading and sole-flush closed military calcei / caligae",
      ],
      historicalSources: [
        "Platner-Ashby (1929), s.v. Castra Peregrina (150 × 90 m Caelian camp under S. Stefano Rotondo) & Cohortes Urbanae",
        "LTUR I (1993), s.v. Castra Peregrina; Tacitus, Annals 4.5 & Histories 3.64 (Urban Cohorts under Praefectus Urbi)",
        "Bishop & Coulston, Roman Military Equipment from the Punic Wars to the Fall of Rome (2nd ed., 2006)",
        "CIL VI.354 & 3328 (frumentarii & milites cohortium urbanarum in Rome)",
      ],
      districtTag: "Caelian Hill & Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 1032,
        triangleCount: 344,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added watertight outward-CCW travertine dispatch plinth, hinged wax tabula diptych & bronze stilus, upright hasta lance, and Prefect pass-badge grounded at y = 0; verified LTUR I Castra Peregrina, Tacitus Annals 4.5 & CIL VI.354.",
      },
    },
    musedCharacterId: "roman-legionary-m",
    r15RoleId: "vilicus",
    body: "male",
    socialClass: "military",
    garmentSummary:
      "Off-white wool tunica militaris under knee-length iron lorica hamata mail, conformal rust wool sagum fastened by a right-shoulder bronze fibula, leather dispatch pouch, and hobnailed boots.",
    palette: {
      tunicHex: U15_GOUACHE_DYES.albataChalk,
      overgarmentHex: U15_GOUACHE_DYES.ironMail,
      trimHex: U15_GOUACHE_DYES.madderCrimson,
      headwearHex: U15_GOUACHE_DYES.burnishedBronze,
      footwearHex: U15_GOUACHE_DYES.caligaeHide,
      hairHex: U15_GOUACHE_DYES.hairChestnut,
    },
    signatureProp:
      "Sealed boxwood wax dispatch diptych (tabula), iron-tipped hasta lance, and bronze Prefect of the City pass-badge",
    haunts: ["a2-castra-peregrina", "a2-arch-dolabella", "a-forum-square", "a3-colosseum", "a3-macellum-liviae"],
  },

  // Canonical flagship `roman-legionary-m` lookup entry (Praetorian Cohort Guardsman)
  {
    meta: {
      id: "character:rome:u15-praetorian-guardsman",
      title: "Praetorian Cohort Guardsman",
      latinName: "Miles Cohortis Praetoriae",
      category: "character",
      culture: "roman",
      eraSpan: [-27, 312],
      landmarkIds: [
        "a3-castra-praetoria",
        "a2-domus-tiberiana",
        "a2-severan-palace",
        "a-forum-square",
        "a3-forum-trajan",
        "a3-trajan-column",
      ],
      dimensionsM: [0.78, 0.64, 1.66],
      materials: [
        "madder-crimson wool tunica militaris",
        "articulated iron lorica segmentata & brass hinges",
        "bronze-trimmed Attic / Imperial-Gallic galea with horsehair crista",
        "conformal wool sagum / urban paenula cloak",
        "laminated birch oval scutum with rawhide rim & iron umbo",
      ],
      tinyGladeDetails: [
        "Flagship roman-legionary-m Praetorian silhouette: layered lorica plate bevels with whetstone-bright edges",
        "Sculpted Attic-style galea pivoted around local hatband [0, headY + 0.094, -0.002] topped by madder crista crest",
        "Conformal right-shoulder sagum cloak with bronze fibula & studded cingulum militare leather pteryges apron",
        "Matte gouache crimson-and-ochre scorpion/thunderbolt scutum blazon and plum-shadowed hobnailed caligae",
      ],
      historicalSources: [
        "Tacitus, Annals 4.2 & Suetonius, Tiberius 37 (Castra Praetoria 440 × 380 m built 21–23 CE; disbanded 312 CE)",
        "Platner-Ashby (1929), s.v. Castra Praetoria; Claridge, Rome (2010), Viminal & Castra Praetoria",
        "Trajan's Column reliefs (113 CE, a3-trajan-column) & Louvre Praetorian Relief (Claudius/Trajanic, scorpion scutum)",
        "Bishop & Coulston, Roman Military Equipment (2006); Bingham, The Praetorian Guard: A History of Rome's Elite Special Forces (2013)",
      ],
      districtTag: "Castra Praetoria, Palatine & Forum",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 1500,
        triangleCount: 500,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Replaced post-312 CE Arch of Constantine landmark with contemporaneous Severan Palace; added watertight outward-CCW curved oval scorpion-blazon scutum, crested Attic galea on stand, and weighted pilum grounded at y = 0.",
      },
    },
    musedCharacterId: "roman-legionary-m",
    r15RoleId: "vilicus",
    body: "male",
    socialClass: "military",
    garmentSummary:
      "Madder-crimson tunica militaris beneath articulated iron lorica segmentata (or urban paenula cloak inside the pomerium), bronze-trimmed Attic galea with crimson horsehair crest, studded cingulum belt, and hobnailed caligae.",
    palette: {
      tunicHex: U15_GOUACHE_DYES.madderCrimson,
      overgarmentHex: U15_GOUACHE_DYES.ironPlate,
      trimHex: U15_GOUACHE_DYES.burnishedBronze,
      headwearHex: U15_GOUACHE_DYES.burnishedBronze,
      footwearHex: U15_GOUACHE_DYES.caligaeHide,
      hairHex: U15_GOUACHE_DYES.hairEspresso,
    },
    signatureProp:
      "Curved oval Praetorian scutum painted with gilded scorpion & thunderbolt blazon, weighted pilum javelin, and Pompeii-type gladius",
    haunts: ["a3-castra-praetoria", "a2-domus-tiberiana", "a2-severan-palace", "a-forum-square", "a3-forum-trajan", "a3-colosseum"],
  },
];

// =========================================================================
// WATERTIGHT OUTWARD-CCW SIGNATURE PROP GEOMETRY BUILDERS FOR SHARD `u15`
// =========================================================================

const U15_PROP_SWATCHES = {
  oakDark: "#5a3d28",
  oakWarm: "#7b5638",
  ashWood: "#a48256",
  terraDark: "#9c563a",
  terraMid: "#b86b48",
  terraWarm: "#cb7c54",
  pitchDark: "#382c26",
  inkPanel: "#d8c9aa",
  hempLight: "#c4ae86",
  hempDark: "#b09870",
  sackDark: "#b59f7c",
  sackLight: "#ccb896",
  waxDark: "#46362c",
  waterBlue: "#4f7282",
  lanternAmber: "#e8a84a",
  travertineDark: "#b8aa92",
  travertineWarm: "#d2c6b0",
} as const;

/**
 * Outward-CCW watertight vertical frustum/cone for Three.js `FrontSide` rendering.
 * Replaces `TgGeoBuilder.cylinder` (which traverses XZ clockwise and emits inward normals).
 */
function addOutwardCylinder(
  g: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  rBottom: number,
  rTop: number,
  h: number,
  hex: string,
  segs = 12,
  glow = 0.0
): void {
  const n = Math.max(4, Math.round(segs));
  const safeH = Math.max(0.001, h);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const b0: [number, number, number] = [cx + c0 * rBottom, baseY, cz + s0 * rBottom];
    const b1: [number, number, number] = [cx + c1 * rBottom, baseY, cz + s1 * rBottom];
    const t0: [number, number, number] = [cx + c0 * rTop, baseY + safeH, cz + s0 * rTop];
    const t1: [number, number, number] = [cx + c1 * rTop, baseY + safeH, cz + s1 * rTop];
    const sh = 0.94 + 0.08 * Math.cos(a0 - 0.6);
    if (rTop > 0.002) {
      g.quad(b1, b0, t0, t1, hex, sh, glow);
      g.tri(cx, baseY + safeH, cz, t1[0], t1[1], t1[2], t0[0], t0[1], t0[2], hex, 1.05, glow);
    } else {
      g.tri(b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], cx, baseY + safeH, cz, hex, sh, glow);
    }
    if (rBottom > 0.002) {
      g.tri(cx, baseY, cz, b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], hex, 0.78, glow);
    }
  }
}

function addProfileStack(
  g: TgGeoBuilder,
  cx: number,
  cz: number,
  bands: ReadonlyArray<readonly [number, number, number, number, string]>,
  segs: number
): void {
  for (const [baseY, h, rBottom, rTop, hex] of bands) {
    addOutwardCylinder(g, cx, baseY, cz, rBottom, rTop, h, hex, segs);
  }
}

function buildPhalangariusProp(): BufferGeometry {
  const g = new TgGeoBuilder();
  // Grounded oak unloading cradle: 2 runners + 4 corner posts (72 tris)
  for (const sz of [-0.13, 0.13]) {
    g.box(0, 0, sz, 0.34, 0.045, 0.055, U15_PROP_SWATCHES.oakDark);
    for (const sx of [-0.14, 0.14]) {
      g.box(sx, 0.045, sz, 0.05, 0.2, 0.05, U15_PROP_SWATCHES.oakWarm);
    }
  }
  // Globular Baetican Dressel 20 oil amphora (6 x cyl12 = 288 tris) + pitch stopper (cyl10 = 40 tris)
  addProfileStack(
    g,
    0,
    0,
    [
      [0.03, 0.12, 0.032, 0.135, U15_PROP_SWATCHES.terraDark],
      [0.15, 0.16, 0.135, 0.235, U15_PROP_SWATCHES.terraMid],
      [0.31, 0.15, 0.235, 0.245, U15_PROP_SWATCHES.terraWarm],
      [0.46, 0.13, 0.245, 0.145, U15_PROP_SWATCHES.terraWarm],
      [0.59, 0.11, 0.145, 0.082, U15_PROP_SWATCHES.terraMid],
      [0.7, 0.07, 0.082, 0.102, U15_PROP_SWATCHES.terraWarm],
    ],
    12
  );
  addOutwardCylinder(g, 0, 0.77, 0, 0.072, 0.064, 0.045, U15_PROP_SWATCHES.pitchDark, 10);
  // Twin Dressel 20 loop handles (4 x limb6 = 48 tris)
  for (const sx of [-1, 1]) {
    g.limb([sx * 0.18, 0.52, 0], [sx * 0.235, 0.65, 0], 0.024, 0.022, U15_PROP_SWATCHES.terraMid, 6);
    g.limb([sx * 0.235, 0.65, 0], [sx * 0.088, 0.695, 0], 0.022, 0.022, U15_PROP_SWATCHES.terraMid, 6);
  }
  // Ash phalanga carrying pole (limb8 = 16 tris) + painted tituli picti panel (1 box = 12 tris)
  g.limb([-0.33, 0.025, 0.2], [0.33, 0.86, 0.2], 0.024, 0.022, U15_PROP_SWATCHES.ashWood, 8);
  g.box(0, 0.44, 0.232, 0.11, 0.085, 0.018, U15_PROP_SWATCHES.inkPanel);
  return g.build();
}

function buildHelciariusProp(): BufferGeometry {
  const g = new TgGeoBuilder();
  // 3 stacked braided hemp barge tow-line coils (3 x 12 x limb6 = 432 tris)
  const coilRadii = [0.22, 0.205, 0.19] as const;
  const segs = 12;
  for (let k = 0; k < coilRadii.length; k++) {
    const r = coilRadii[k];
    const cy = 0.028 + k * 0.05;
    const phase = k * 0.18;
    const hex = k % 2 === 0 ? U15_PROP_SWATCHES.hempLight : U15_PROP_SWATCHES.hempDark;
    for (let i = 0; i < segs; i++) {
      const a0 = phase + (i / segs) * Math.PI * 2;
      const a1 = phase + ((i + 1) / segs) * Math.PI * 2;
      g.limb(
        [Math.cos(a0) * r, cy, Math.sin(a0) * r],
        [Math.cos(a1) * r, cy, Math.sin(a1) * r],
        0.028,
        0.028,
        hex,
        6
      );
    }
  }
  // Ash chest-yoke bar (limb8 = 16 tris) + twin oiled-leather harness collars (2 boxes = 24 tris)
  g.limb([-0.31, 0.18, 0.04], [0.31, 0.22, -0.04], 0.026, 0.026, U15_PROP_SWATCHES.ashWood, 8);
  g.box(-0.18, 0.155, 0.022, 0.07, 0.065, 0.068, U15_GOUACHE_DYES.oiledLeather, 0.12);
  g.box(0.18, 0.175, -0.022, 0.07, 0.065, 0.068, U15_GOUACHE_DYES.oiledLeather, 0.12);
  // Turned oak mooring-pin grounded at y = 0 (2 x cyl10 = 80 tris)
  addOutwardCylinder(g, 0, 0, 0, 0.044, 0.036, 0.44, U15_PROP_SWATCHES.oakDark, 10);
  addOutwardCylinder(g, 0, 0.44, 0, 0.062, 0.046, 0.08, U15_PROP_SWATCHES.oakWarm, 10);
  return g.build();
}

function buildPrasinaProp(): BufferGeometry {
  const g = new TgGeoBuilder();
  // Grounded oak bench plinth & peg (2 boxes + cyl10 = 64 tris)
  g.box(0, 0, 0, 0.46, 0.055, 0.34, U15_PROP_SWATCHES.oakDark);
  g.box(0, 0.055, 0, 0.4, 0.035, 0.28, U15_PROP_SWATCHES.oakWarm);
  addOutwardCylinder(g, -0.09, 0.09, -0.02, 0.026, 0.018, 0.24, U15_PROP_SWATCHES.oakWarm, 10);
  // Felted leek-green pilleus cap on peg (3 x cyl14 = 168 tris)
  addProfileStack(
    g,
    -0.09,
    -0.02,
    [
      [0.27, 0.06, 0.125, 0.118, U15_GOUACHE_DYES.prasinaCap],
      [0.33, 0.09, 0.118, 0.086, U15_GOUACHE_DYES.prasinaGreen],
      [0.42, 0.08, 0.086, 0.024, U15_GOUACHE_DYES.prasinaGreen],
    ],
    14
  );
  // Folded white-linen mappa kerchief + ochre trim + lead horse-tally tessera (3 boxes = 36 tris)
  g.box(0.11, 0.09, 0.04, 0.15, 0.028, 0.13, U15_GOUACHE_DYES.albataChalk, 0.18);
  g.box(0.11, 0.118, 0.04, 0.12, 0.016, 0.095, U15_GOUACHE_DYES.ochreTrim, 0.28);
  g.box(0.13, 0.134, 0.05, 0.042, 0.012, 0.032, U15_GOUACHE_DYES.ironPlate, -0.15);
  // Braided victory palm frond (limb6 + 8 leaflet boxes = 108 tris)
  g.limb([0.04, 0.09, -0.07], [0.24, 0.56, -0.09], 0.011, 0.005, U15_GOUACHE_DYES.prasinaCap, 6);
  for (let i = 0; i < 4; i++) {
    const t = 0.28 + i * 0.19;
    const lx = 0.04 + 0.2 * t;
    const ly = 0.09 + 0.47 * t;
    const lz = -0.07 - 0.02 * t;
    const leafLen = 0.092 - i * 0.012;
    for (const side of [-1, 1]) {
      g.box(
        lx + side * 0.032,
        ly,
        lz + side * 0.012,
        leafLen,
        0.014,
        0.022,
        U15_GOUACHE_DYES.prasinaGreen,
        side * 0.52
      );
    }
  }
  return g.build();
}

function buildVenetaProp(): BufferGeometry {
  const g = new TgGeoBuilder();
  // Grounded oak stand, ash pennant staff & bronze finial (2 boxes + limb8 + cyl10 = 80 tris)
  g.box(0, 0, 0, 0.5, 0.05, 0.36, U15_PROP_SWATCHES.oakDark);
  g.box(-0.195, 0.05, -0.06, 0.075, 0.055, 0.075, U15_PROP_SWATCHES.oakWarm);
  g.limb([-0.195, 0.05, -0.06], [-0.195, 1.18, -0.06], 0.018, 0.014, U15_PROP_SWATCHES.ashWood, 8);
  addOutwardCylinder(g, -0.195, 1.18, -0.06, 0.022, 0.008, 0.09, U15_GOUACHE_DYES.burnishedBronze, 10);
  // Woad-blue Veneta faction pennant (3 boxes = 36 tris)
  g.box(-0.025, 0.86, -0.06, 0.32, 0.24, 0.018, U15_GOUACHE_DYES.venetaBlue, 0.04);
  g.box(-0.025, 0.94, -0.058, 0.3, 0.065, 0.024, U15_GOUACHE_DYES.albataChalk, 0.04);
  g.box(0.165, 0.88, -0.045, 0.11, 0.19, 0.016, U15_GOUACHE_DYES.venetaCape, -0.14);
  // Leather pera satchel & strap loops (3 boxes + 2 x limb6 = 60 tris)
  g.box(0.085, 0.05, 0.065, 0.2, 0.16, 0.082, U15_GOUACHE_DYES.oiledLeather, -0.1);
  g.box(0.085, 0.14, 0.09, 0.21, 0.085, 0.054, U15_GOUACHE_DYES.scorteaTan, -0.1);
  g.box(0.09, 0.15, 0.118, 0.036, 0.036, 0.016, U15_GOUACHE_DYES.burnishedBronze, -0.1);
  g.limb([-0.015, 0.19, 0.055], [-0.035, 0.06, 0.145], 0.011, 0.011, U15_GOUACHE_DYES.oiledLeather, 6);
  g.limb([0.185, 0.19, 0.075], [0.21, 0.06, 0.145], 0.011, 0.011, U15_GOUACHE_DYES.oiledLeather, 6);
  // Bone wager dice & brass faction tally token (2 boxes + cyl10 = 64 tris)
  g.box(-0.09, 0.05, 0.105, 0.028, 0.028, 0.028, U15_GOUACHE_DYES.albataChalk, 0.35);
  g.box(-0.04, 0.05, 0.125, 0.028, 0.028, 0.028, U15_GOUACHE_DYES.albataChalk, -0.52);
  addOutwardCylinder(g, -0.12, 0.05, 0.04, 0.034, 0.034, 0.012, U15_GOUACHE_DYES.burnishedBronze, 10);
  // Rolled hooded cucullus capelet & oak toggle (2 x cyl12 + 1 box = 108 tris)
  addOutwardCylinder(g, 0.08, 0.05, -0.092, 0.08, 0.076, 0.11, U15_GOUACHE_DYES.venetaCape, 12);
  addOutwardCylinder(g, 0.08, 0.16, -0.092, 0.072, 0.05, 0.085, U15_GOUACHE_DYES.venetaBlue, 12);
  g.box(0.08, 0.155, -0.012, 0.055, 0.022, 0.022, U15_PROP_SWATCHES.oakWarm, 0.25);
  // Wooden betting diptych (2 boxes = 24 tris)
  g.box(-0.075, 0.05, -0.095, 0.115, 0.016, 0.092, U15_PROP_SWATCHES.oakWarm, 0.14);
  g.box(-0.075, 0.066, -0.095, 0.09, 0.008, 0.068, U15_PROP_SWATCHES.waxDark, 0.14);
  return g.build();
}

function buildRussataGroomProp(): BufferGeometry {
  const g = new TgGeoBuilder();
  // Grounded oak ring-pad (cyl12 = 48 tris)
  addOutwardCylinder(g, 0, 0, 0, 0.165, 0.145, 0.048, U15_PROP_SWATCHES.oakDark, 12);
  // Terracotta sparsor water-jar lagona (6 x cyl14 = 336 tris)
  addProfileStack(
    g,
    0,
    0,
    [
      [0.048, 0.062, 0.105, 0.135, U15_PROP_SWATCHES.terraDark],
      [0.11, 0.16, 0.135, 0.215, U15_PROP_SWATCHES.terraMid],
      [0.27, 0.17, 0.215, 0.195, U15_PROP_SWATCHES.terraWarm],
      [0.44, 0.12, 0.195, 0.078, U15_PROP_SWATCHES.terraWarm],
      [0.56, 0.16, 0.078, 0.068, U15_PROP_SWATCHES.terraMid],
      [0.72, 0.06, 0.068, 0.098, U15_PROP_SWATCHES.terraWarm],
    ],
    14
  );
  // Twin arched pitcher handles (2 x 3 x limb6 = 72 tris)
  for (const sx of [-1, 1]) {
    g.limb([sx * 0.165, 0.45, 0], [sx * 0.225, 0.56, 0], 0.02, 0.018, U15_PROP_SWATCHES.terraMid, 6);
    g.limb([sx * 0.225, 0.56, 0], [sx * 0.195, 0.69, 0], 0.018, 0.018, U15_PROP_SWATCHES.terraWarm, 6);
    g.limb([sx * 0.195, 0.69, 0], [sx * 0.075, 0.7, 0], 0.018, 0.019, U15_PROP_SWATCHES.terraWarm, 6);
  }
  // Folded Albata wiping cloth with Russata hem stripe (2 boxes = 24 tris)
  g.box(0.21, 0, 0.14, 0.14, 0.036, 0.12, U15_GOUACHE_DYES.albataChalk, 0.32);
  g.box(0.21, 0.036, 0.14, 0.11, 0.018, 0.085, U15_GOUACHE_DYES.russataRed, 0.38);
  return g.build();
}

function buildSaccariusProp(): BufferGeometry {
  const g = new TgGeoBuilder();
  // Grounded 40 kg woven flax wheat sack (4 x cyl14 + 2 x cyl10 = 304 tris)
  addProfileStack(
    g,
    -0.04,
    0,
    [
      [0, 0.14, 0.215, 0.235, U15_PROP_SWATCHES.sackDark],
      [0.14, 0.2, 0.235, 0.22, U15_PROP_SWATCHES.sackLight],
      [0.34, 0.18, 0.22, 0.145, U15_PROP_SWATCHES.sackLight],
      [0.52, 0.08, 0.145, 0.068, U15_PROP_SWATCHES.sackDark],
    ],
    14
  );
  addOutwardCylinder(g, -0.04, 0.59, 0, 0.078, 0.078, 0.035, U15_PROP_SWATCHES.hempDark, 10);
  addOutwardCylinder(g, -0.04, 0.625, 0, 0.065, 0.105, 0.085, U15_PROP_SWATCHES.sackLight, 10);
  // Prefect of the Annona crimson stamp + twin sewn sack ears (3 boxes = 36 tris)
  g.box(-0.04, 0.28, 0.225, 0.095, 0.095, 0.018, U15_GOUACHE_DYES.madderCrimson);
  g.box(-0.22, 0.01, 0.1, 0.075, 0.075, 0.065, U15_PROP_SWATCHES.sackDark, 0.45);
  g.box(0.14, 0.01, -0.1, 0.075, 0.075, 0.065, U15_PROP_SWATCHES.sackDark, -0.45);
  // Grounded terracotta laguncula canteen + leather carry-straps (3 x cyl10 + 2 boxes = 144 tris)
  addProfileStack(
    g,
    0.22,
    0.06,
    [
      [0, 0.11, 0.065, 0.088, U15_PROP_SWATCHES.terraWarm],
      [0.11, 0.1, 0.088, 0.032, U15_PROP_SWATCHES.terraMid],
      [0.21, 0.065, 0.032, 0.038, U15_PROP_SWATCHES.terraWarm],
    ],
    10
  );
  g.box(0.22, 0.08, 0.06, 0.185, 0.022, 0.022, U15_GOUACHE_DYES.oiledLeather);
  g.box(0.22, 0.08, 0.06, 0.022, 0.022, 0.185, U15_GOUACHE_DYES.oiledLeather);
  return g.build();
}

function buildVigilesProp(): BufferGeometry {
  const g = new TgGeoBuilder();
  // Pitched stave-built oak hama fire-bucket (3 x cyl14 + cyl12 + 4 x limb6 = 264 tris)
  addOutwardCylinder(g, -0.1, 0, 0, 0.135, 0.172, 0.34, U15_PROP_SWATCHES.oakDark, 14);
  addOutwardCylinder(g, -0.1, 0.065, 0, 0.147, 0.151, 0.03, U15_GOUACHE_DYES.ironMail, 14);
  addOutwardCylinder(g, -0.1, 0.255, 0, 0.168, 0.172, 0.03, U15_GOUACHE_DYES.ironMail, 14);
  addOutwardCylinder(g, -0.1, 0.295, 0, 0.152, 0.155, 0.023, U15_PROP_SWATCHES.waterBlue, 12);
  g.limb([-0.27, 0.31, 0], [-0.24, 0.45, 0], 0.011, 0.011, U15_GOUACHE_DYES.ironPlate, 6);
  g.limb([-0.24, 0.45, 0], [-0.1, 0.51, 0], 0.011, 0.011, U15_GOUACHE_DYES.ironPlate, 6);
  g.limb([-0.1, 0.51, 0], [0.04, 0.45, 0], 0.011, 0.011, U15_GOUACHE_DYES.ironPlate, 6);
  g.limb([0.04, 0.45, 0], [0.07, 0.31, 0], 0.011, 0.011, U15_GOUACHE_DYES.ironPlate, 6);
  // Leaning iron dolabra fire-axe (limb8 + 2 boxes = 40 tris)
  g.limb([0.16, 0.018, -0.13], [0.02, 0.72, -0.05], 0.018, 0.018, U15_PROP_SWATCHES.ashWood, 8);
  g.box(-0.04, 0.62, -0.05, 0.13, 0.095, 0.024, U15_GOUACHE_DYES.ironPlate, -0.12);
  g.box(0.08, 0.65, -0.05, 0.12, 0.038, 0.026, U15_GOUACHE_DYES.ironMail, -0.12);
  // Grounded bronze horn-paned night lantern with dusk glow (3 x cyl10 + 3 x limb5 = 150 tris)
  addOutwardCylinder(g, 0.18, 0, 0.09, 0.088, 0.082, 0.04, U15_GOUACHE_DYES.burnishedBronze, 10);
  addOutwardCylinder(g, 0.18, 0.04, 0.09, 0.074, 0.074, 0.18, U15_PROP_SWATCHES.lanternAmber, 10, 0.65);
  addOutwardCylinder(g, 0.18, 0.22, 0.09, 0.09, 0.024, 0.075, U15_GOUACHE_DYES.burnishedBronze, 10);
  for (let k = 0; k < 3; k++) {
    const ang = (k / 3) * Math.PI * 2;
    const rx = 0.18 + Math.cos(ang) * 0.079;
    const rz = 0.09 + Math.sin(ang) * 0.079;
    g.limb([rx, 0.035, rz], [rx, 0.23, rz], 0.008, 0.008, U15_GOUACHE_DYES.burnishedBronze, 5);
  }
  return g.build();
}

function buildSpeculatorProp(): BufferGeometry {
  const g = new TgGeoBuilder();
  // Stepped travertine dispatch plinth (2 boxes = 24 tris)
  g.box(0, 0, 0, 0.48, 0.06, 0.36, U15_PROP_SWATCHES.travertineDark);
  g.box(0, 0.06, 0, 0.42, 0.05, 0.3, U15_PROP_SWATCHES.travertineWarm);
  // Hinged boxwood wax tabula diptych (2 x 5 leaf boxes + 2 hinges + bronze stilus = 156 tris)
  for (const lx of [-0.08, 0.075]) {
    g.box(lx, 0.11, 0.01, 0.11, 0.014, 0.145, U15_PROP_SWATCHES.waxDark);
    g.box(lx, 0.11, -0.068, 0.136, 0.024, 0.018, U15_PROP_SWATCHES.oakWarm);
    g.box(lx, 0.11, 0.088, 0.136, 0.024, 0.018, U15_PROP_SWATCHES.oakWarm);
    g.box(lx - 0.06, 0.11, 0.01, 0.018, 0.024, 0.14, U15_PROP_SWATCHES.oakWarm);
    g.box(lx + 0.06, 0.11, 0.01, 0.018, 0.024, 0.14, U15_PROP_SWATCHES.oakWarm);
  }
  g.box(-0.002, 0.114, -0.045, 0.022, 0.02, 0.026, U15_GOUACHE_DYES.burnishedBronze);
  g.box(-0.002, 0.114, 0.065, 0.022, 0.02, 0.026, U15_GOUACHE_DYES.burnishedBronze);
  g.limb([0.02, 0.145, 0.07], [0.16, 0.145, -0.05], 0.008, 0.003, U15_GOUACHE_DYES.burnishedBronze, 6);
  // Upright iron-tipped hasta lance grounded at y = 0 cleanly outside plinth (2 x cyl8 + limb8 + 2 blade boxes = 104 tris)
  addOutwardCylinder(g, -0.285, 0, -0.1, 0.012, 0.02, 0.09, U15_GOUACHE_DYES.ironMail, 8);
  g.limb([-0.285, 0.09, -0.1], [-0.285, 1.28, -0.1], 0.018, 0.016, U15_PROP_SWATCHES.ashWood, 8);
  addOutwardCylinder(g, -0.285, 1.28, -0.1, 0.021, 0.015, 0.07, U15_GOUACHE_DYES.ironPlate, 8);
  g.box(-0.285, 1.35, -0.1, 0.048, 0.11, 0.014, U15_GOUACHE_DYES.ironPlate);
  g.box(-0.285, 1.46, -0.1, 0.024, 0.07, 0.01, U15_GOUACHE_DYES.ironPlate);
  // Bronze Prefect of the City pass-badge & madder lanyard (cyl12 + 1 box = 60 tris)
  addOutwardCylinder(g, 0.14, 0.11, 0.1, 0.046, 0.044, 0.014, U15_GOUACHE_DYES.burnishedBronze, 12);
  g.box(0.14, 0.11, 0.035, 0.028, 0.012, 0.065, U15_GOUACHE_DYES.madderCrimson);
  return g.build();
}

function buildPraetorianProp(): BufferGeometry {
  const g = new TgGeoBuilder();
  // Curved oval Praetorian scutum grounded at y = 0 (5 staves + 2 rims + umbo cyl12 + 5 blazon = 192 tris)
  g.box(-0.11, 0, 0.1, 0.12, 1.02, 0.032, U15_GOUACHE_DYES.madderCrimson);
  for (const sx of [-1, 1]) {
    g.box(-0.11 + sx * 0.115, 0.04, 0.084, 0.115, 0.94, 0.03, U15_GOUACHE_DYES.madderCrimson, sx * 0.24);
    g.box(-0.11 + sx * 0.215, 0.12, 0.048, 0.1, 0.78, 0.028, U15_GOUACHE_DYES.madderDeep, sx * 0.46);
  }
  g.box(-0.11, 0, 0.1, 0.24, 0.026, 0.042, U15_GOUACHE_DYES.burnishedBronze);
  g.box(-0.11, 1.01, 0.1, 0.24, 0.026, 0.042, U15_GOUACHE_DYES.burnishedBronze);
  addOutwardCylinder(g, -0.11, 0.46, 0.112, 0.068, 0.068, 0.095, U15_GOUACHE_DYES.burnishedBronze, 12);
  g.box(-0.11, 0.22, 0.12, 0.032, 0.58, 0.016, U15_GOUACHE_DYES.ochreTrim);
  for (const sx of [-1, 1]) {
    g.box(-0.11 + sx * 0.09, 0.63, 0.116, 0.14, 0.032, 0.014, U15_GOUACHE_DYES.ochreTrim, sx * 0.42);
    g.box(-0.11 + sx * 0.09, 0.31, 0.116, 0.14, 0.032, 0.014, U15_GOUACHE_DYES.ochreTrim, -sx * 0.42);
  }
  // Attic galea with crimson crista crest on oak stand (cyl10 + 2 x cyl14 + 2 cheek + 5 crista = 236 tris)
  addOutwardCylinder(g, 0.21, 0, -0.14, 0.085, 0.032, 0.42, U15_PROP_SWATCHES.oakDark, 10);
  addOutwardCylinder(g, 0.21, 0.38, -0.14, 0.128, 0.118, 0.1, U15_GOUACHE_DYES.burnishedBronze, 14);
  addOutwardCylinder(g, 0.21, 0.48, -0.14, 0.118, 0.048, 0.11, U15_GOUACHE_DYES.burnishedBronze, 14);
  for (const sx of [-1, 1]) {
    g.box(0.21 + sx * 0.112, 0.27, -0.115, 0.024, 0.14, 0.078, U15_GOUACHE_DYES.burnishedBronze, sx * 0.16);
  }
  for (let i = 0; i < 5; i++) {
    const dz = -0.09 + i * 0.045;
    const archH = 0.125 - Math.abs(i - 2) * 0.02;
    const baseY = 0.56 + (2 - Math.abs(i - 2)) * 0.016;
    g.box(0.21, baseY, -0.14 + dz, 0.034, archH, 0.044, U15_GOUACHE_DYES.madderCrimson);
  }
  // Weighted Roman pilum javelin grounded at y = 0 cleanly beside scutum (limb8 + cyl8 + limb6 + cone cyl6 = 72 tris)
  g.limb([0.26, 0, 0.12], [0.26, 0.92, 0.12], 0.017, 0.017, U15_PROP_SWATCHES.ashWood, 8);
  addOutwardCylinder(g, 0.26, 0.92, 0.12, 0.028, 0.024, 0.1, U15_GOUACHE_DYES.ironMail, 8);
  g.limb([0.26, 1.02, 0.12], [0.26, 1.48, 0.12], 0.008, 0.007, U15_GOUACHE_DYES.ironPlate, 6);
  addOutwardCylinder(g, 0.26, 1.48, 0.12, 0.015, 0.001, 0.1, U15_GOUACHE_DYES.ironPlate, 6);
  return g.build();
}

export const U15_PROP_BUILDERS: Record<string, () => BufferGeometry> = {
  "character:rome:u15-testaccio-phalangarius": buildPhalangariusProp,
  "character:rome:u15-tiber-helciarius": buildHelciariusProp,
  "character:rome:u15-circus-prasina": buildPrasinaProp,
  "character:rome:u15-circus-veneta": buildVenetaProp,
  "character:rome:u15-circus-russata-groom": buildRussataGroomProp,
  "character:rome:u15-emporium-saccarius": buildSaccariusProp,
  "character:rome:u15-urban-vigiles": buildVigilesProp,
  "character:rome:u15-castra-peregrina-speculator": buildSpeculatorProp,
  "character:rome:u15-praetorian-guardsman": buildPraetorianProp,
};

/**
 * Builds the watertight outward-CCW 3D signature prop vignette for any `u15` archetype ID,
 * grounded flush at `y = 0.000` and bounded within each blueprint's `dimensionsM` footprint.
 */
export function buildU15SignaturePropGeo(assetId: string): BufferGeometry {
  const fn = U15_PROP_BUILDERS[assetId] ?? buildSaccariusProp;
  return fn();
}
