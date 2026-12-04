// Curated live historical events staged directly inside 3D Rome across 2,100 years.
// Every event uses real dates, real standing landmarks from `public/worlds/cities/plans/rome.json`,
// real baked eras (`-1000` to `1419`), and can be watched from above OR played in first person.
import type { ArenaMatchKind } from "./combatCatalog";

export type HistoricalEventCategory =
  | "triumph"
  | "disaster"
  | "political"
  | "spectacle"
  | "siege"
  | "religious"
  | "founding";

export type EventFormationKind =
  | "forum_vignettes_44bc"
  | "triumph_march"
  | "fire_spread"
  | "senate_conspiracy"
  | "colosseum_games"
  | "city_sack"
  | "temple_vigil"
  | "parilia_rite"
  | "coronation"
  | "capitol_rally";

export type BespokeCostumeId =
  | "caesar_toga_picta"
  | "senator_praetexta"
  | "lictor_fasces"
  | "vestal_virgin"
  | "haruspex_priest"
  | "orator_scroll"
  | "baker_bread_basket"
  | "citizen_tablet"
  | "torchbearer_vigil"
  | "emperor_purple"
  | "medieval_herald";

export interface EventVignetteCameraDef {
  /** Offset from the vignette's resolved world center for cinematic watching from above */
  distance: number;
  pitch: number;
  heading: number;
}

export interface EventVignetteDef {
  id: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  /** Desired offset (m) relative to the parent event center; snapped to clearest nearby arena via SceneSpatialSolver */
  offsetX: number;
  offsetZ: number;
  /** Open paving radius (m) needed for zero-clipping choreography */
  arenaRadius: number;
  /** Optional smooth watch camera preset from above */
  watchCamera: EventVignetteCameraDef;
}

export interface EventActDef {
  title: string;
  /** Normalized progress start [0..1) */
  start: number;
  headline: string;
  narration: string;
  /** Short reactive line spoken by Aurelia at the bottom when this act begins */
  aureliaLine: string;
}

export interface EventVisualTheme {
  formation: EventFormationKind;
  bannerColor: string;
  bannerTrim: string;
  smokeKind: "conflagration" | "incense" | "bonfire";
  /** 0 = no open flames, 1 = blazing inferno */
  fireIntensity: number;
  particleKind: "embers" | "petals" | "ash" | "none";
  barricades: boolean;
  braziers: boolean;
}

export interface EventCombatHook {
  label: string;
  kind: ArenaMatchKind;
  opponentArchetype?: string;
  jumpToColosseum?: boolean;
}

export interface HistoricalEventDef {
  id: string;
  title: string;
  shortTitle: string;
  dateLabel: string;
  year: number;
  /** Authentic hour of day [0..24) for dramatic lighting and atmosphere */
  hour: number;
  eraId: string;
  eraLabel: string;
  category: HistoricalEventCategory;
  /** Standing landmark ID in `plans/rome.json` */
  landmarkId: string;
  secondaryLandmarkId?: string;
  /** [lat, lng] fallback matching the landmark's real site */
  fallbackLatLng: [number, number];
  /** Aerial vantage overlooking the full unfolding spectacle */
  aerialCamera: {
    distance: number;
    pitch: number;
    heading: number;
    offsetX?: number;
    offsetZ?: number;
  };
  /** Street-level front-row offset from event center for First Person entry */
  firstPersonOffset: { dx: number; dz: number };
  /** Full loop duration in seconds */
  durationSec: number;
  summary: string;
  aureliaIntro: string;
  aureliaTip: string;
  /** Optional real staged notable ID from `notables.ts` present at this year */
  notableId?: string;
  notableName?: string;
  combatHook?: EventCombatHook;
  eyewitnessLines: { role: string; name: string; lines: string[] }[];
  objective: {
    title: string;
    reachText: string;
    witnessText: string;
    rewardCoins: number;
  };
  visual: EventVisualTheme;
  acts: [EventActDef, EventActDef, EventActDef];
  /** Optional multi-vignette mini-scenes playing concurrently inside this event (clickable from above & walkable in first person). */
  vignettes?: EventVignetteDef[];
  /** Optional suggested sequel event (e.g., 13 March 44 BC -> 15 March 44 BC Ides of March). */
  nextEventId?: string;
}

export const HISTORICAL_EVENTS: HistoricalEventDef[] = [
  {
    id: "eve-of-ides-44bc",
    title: "Two Days Before the Ides: Rumors in the Forum",
    shortTitle: "Forum · 13 March, 44 BC",
    dateLabel: "13 March, 44 BC",
    year: -44,
    hour: 10.25,
    eraId: "a-era-late-republic",
    eraLabel: "Late Republic",
    category: "political",
    landmarkId: "a-forum-square",
    secondaryLandmarkId: "a-rostra-augusti",
    fallbackLatLng: [41.8924, 12.4853],
    aerialCamera: { distance: 138, pitch: -33, heading: 28 },
    firstPersonOffset: { dx: 10, dz: 14 },
    durationSec: 90,
    summary:
      "Two mornings before the Ides of March, the Forum Romanum hums with tension. Caesar crosses the Via Sacra with his lictors, Brutus and Cassius whisper in the shadows, Spurinna reads dark omens beside Vesta's fire, Cicero debates liberty before the Rostra, and Aurelia sells warm spelt loaves.",
    aureliaIntro:
      "Salve! It is 13 March, 44 BC—two days before the Ides! Look down into the Forum Romanum: Caesar's lictors, Brutus's whispered huddle, Spurinna at Vesta's flame, and Cicero by the Rostra are all playing out live right now. Click any scene to watch up close, or drop straight onto the flagstones in First Person!",
    aureliaTip:
      "Click any of the five Forum scenes on the top bar to swoop right in, or switch to First Person and walk from Caesar's retinue to Brutus's huddle!",
    notableId: "caesar",
    notableName: "Julius Caesar",
    nextEventId: "ides-of-march-44bc",
    eyewitnessLines: [
      {
        role: "Forum Baker",
        name: "Aurelia",
        lines: [
          "Fresh spelt loaves, still steaming from the brick oven! Everyone in the Forum is whispering about the Senate meeting two days from now.",
          "Did you see Caesar in his purple toga crossing the Via Sacra? Even the Vestals say the sacred fire is restless today.",
        ],
      },
      {
        role: "Haruspex",
        name: "Titus Vestricius Spurinna",
        lines: [
          "Look at the smoke from the altar—no heart in the sacrificial bull! I have warned Caesar twice already: beware the Ides of March.",
        ],
      },
      {
        role: "Roman Orator",
        name: "Marcus Tullius Cicero",
        lines: [
          "Listen to the lictors clearing the stones. One man holds the Republic in his palm—and sixty senators are sharpening their tongues in the porticoes.",
        ],
      },
    ],
    objective: {
      title: "Walk the Forum Before the Ides",
      reachText: "Step onto the Forum flagstones beside Caesar's retinue",
      witnessText: "Watch the five Forum scenes unfold before 15 March",
      rewardCoins: 35,
    },
    visual: {
      formation: "forum_vignettes_44bc",
      bannerColor: "#7e2531",
      bannerTrim: "#d6b05c",
      smokeKind: "incense",
      fireIntensity: 0.14,
      particleKind: "petals",
      barricades: false,
      braziers: true,
    },
    vignettes: [
      {
        id: "caesar-lictor-procession",
        label: "Caesar & Lictors on the Via Sacra",
        shortLabel: "Caesar & Lictors",
        subtitle: "Julius Caesar in Tyrian purple crosses the Forum with his fasces-bearing lictors as citizens offer petitions.",
        offsetX: 8,
        offsetZ: 12,
        arenaRadius: 6.2,
        watchCamera: { distance: 18, pitch: -24, heading: 38 },
      },
      {
        id: "conspirators-huddle",
        label: "Brutus & Cassius's Whispered Pact",
        shortLabel: "Conspirators",
        subtitle: "Brutus, Cassius, Casca, and Decimus confer in hushed voices, glancing nervously toward Caesar's escort.",
        offsetX: 34,
        offsetZ: 24,
        arenaRadius: 4.8,
        watchCamera: { distance: 14, pitch: -22, heading: -34 },
      },
      {
        id: "spurinna-vesta-omen",
        label: "Spurinna & Vestals at Vesta's Altar",
        shortLabel: "Vesta's Omen",
        subtitle: "Haruspex Spurinna and white-veiled Vestal Virgins read ominous smoke above a bronze tripod altar.",
        offsetX: 56,
        offsetZ: 46,
        arenaRadius: 5.0,
        watchCamera: { distance: 15, pitch: -23, heading: -55 },
      },
      {
        id: "cicero-rostra-debate",
        label: "Cicero & Citizens by the Rostra",
        shortLabel: "Cicero's Debate",
        subtitle: "Marcus Tullius Cicero gestures over an unrolled scroll, debating Caesar's Parthian war with gathered citizens.",
        offsetX: -28,
        offsetZ: -8,
        arenaRadius: 5.4,
        watchCamera: { distance: 16, pitch: -22, heading: 46 },
      },
      {
        id: "aurelia-bread-gossip",
        label: "Aurelia's Warm Loaves & Gossip",
        shortLabel: "Aurelia's Loaves",
        subtitle: "Aurelia greets passersby with warm spelt bread and trades Forum whispers beside a smoking hearth brazier.",
        offsetX: 12,
        offsetZ: 44,
        arenaRadius: 4.6,
        watchCamera: { distance: 12.5, pitch: -21, heading: 148 },
      },
    ],
    acts: [
      {
        title: "Morning in the Forum",
        start: 0,
        headline: "Five live Forum scenes unfold in the morning sun",
        narration:
          "Bakeries vent warm hearth smoke, Cicero addresses listeners near the Rostra, and lictors clear the Via Sacra ahead of Julius Caesar.",
        aureliaLine:
          "Welcome to the Forum Romanum on 13 March, 44 BC! Watch Caesar's purple toga cross the flagstones—or click any scene pill above to zoom right in!",
      },
      {
        title: "Whispers & Dark Omens",
        start: 0.34,
        headline: "Brutus's circle tightens as Spurinna warns of the Ides",
        narration:
          "Conspirators lower their heads as Caesar passes, while beside Vesta's precinct Spurinna raises his hand over dark altar smoke: 'Beware the Ides of March!'",
        aureliaLine:
          "See Brutus and Cassius glancing over their shoulders? And listen by Vesta's altar—Spurinna is shouting his warning!",
      },
      {
        title: "Two Days Till the Senate Meets",
        start: 0.68,
        headline: "The city holds its breath before 15 March",
        narration:
          "Caesar accepts petitions on the Via Sacra, Cicero presses his argument for the Republic, and Rome counts down forty-eight hours to the Curia of Pompey.",
        aureliaLine:
          "Whenever you're ready to see what happens two mornings from now, jump straight to 15 March, 44 BC—the Ides of March!",
      },
    ],
  },
  {
    id: "constantine-triumph-312",
    title: "Constantine's Triumphal Entry",
    shortTitle: "Constantine's Triumph",
    dateLabel: "29 October, AD 312",
    year: 312,
    hour: 10.6,
    eraId: "a-era-late-antiquity",
    eraLabel: "Late Antique Rome",
    category: "triumph",
    landmarkId: "a-forum-square",
    secondaryLandmarkId: "a-rostra-augusti",
    fallbackLatLng: [41.8924, 12.4853],
    aerialCamera: { distance: 155, pitch: -34, heading: 34 },
    firstPersonOffset: { dx: 18, dz: -12 },
    durationSec: 78,
    summary:
      "The morning after victory at the Milvian Bridge, Constantine's legions march along the Via Sacra into the Forum beneath golden standards while citizens line the flagstones.",
    aureliaIntro:
      "29 October, AD 312! Hear the horns on the Via Sacra? Constantine won at the Milvian Bridge yesterday—step right into the Forum or watch the banners sweep past from above!",
    aureliaTip:
      "Walk beside the legionary column along the Forum flagstones, or press E near a herald to hear the mood in the crowd.",
    notableId: "constantine",
    notableName: "Constantine",
    eyewitnessLines: [
      {
        role: "Triumphal Herald",
        name: "Gaius Valerius Priscus",
        lines: [
          "Make way on the Via Sacra! The victor of the Milvian Bridge enters the Forum—Maxentius's horse guards are broken!",
          "Look at the shields of the vanguard—new emblems painted in gold before the bridge! The Senate has already voted him first rank.",
        ],
      },
      {
        role: "Forum Baker",
        name: "Lucia Aurelia",
        lines: [
          "Half the Subura left the ovens cold to see the procession! They say he will spare the senators and disband the Praetorians.",
          "Look at the incense rising from the braziers—you can smell cedar and frankincense clear up the Palatine steps.",
        ],
      },
    ],
    objective: {
      title: "Witness the Entry into the Forum",
      reachText: "Step beside the Via Sacra procession",
      witnessText: "Watch all 3 acts of the triumph unfold",
      rewardCoins: 35,
    },
    visual: {
      formation: "triumph_march",
      bannerColor: "#9f2a22",
      bannerTrim: "#e0b65c",
      smokeKind: "incense",
      fireIntensity: 0.16,
      particleKind: "petals",
      barricades: false,
      braziers: true,
    },
    acts: [
      {
        title: "The Eagles Enter",
        start: 0,
        headline: "Legions march down the Via Sacra",
        narration:
          "Twin files of armored legionaries advance into the Forum beneath crimson and gold standards as incense braziers kindle.",
        aureliaLine:
          "Here come the vanguard shields down the Via Sacra—watch the standards catch the autumn sun!",
      },
      {
        title: "Acclamation at the Rostra",
        start: 0.34,
        headline: "Citizens cheer & laurel petals fall",
        narration:
          "Crowds press along the colonnades waving laurel branches while golden petals drift over the Forum flagstones.",
        aureliaLine:
          "Listen to the Forum roar! Laurel petals are falling over the column right by the Rostra.",
      },
      {
        title: "Dawn of a New Empire",
        start: 0.68,
        headline: "Heralds proclaim peace in the city",
        narration:
          "Heralds announce the disbanding of Maxentius's guards and liberty for the Senate; Rome turns toward a Christian imperial age.",
        aureliaLine:
          "The proclamation is read—Constantine has Rome, and nothing on these seven hills will look quite the same again.",
      },
    ],
  },
  {
    id: "great-fire-64",
    title: "The Great Fire of Rome",
    shortTitle: "Great Fire of Rome",
    dateLabel: "19 July, AD 64",
    year: 64,
    hour: 19.65,
    eraId: "a-era-early-empire",
    eraLabel: "Early Empire",
    category: "disaster",
    landmarkId: "a2-circus-maximus",
    secondaryLandmarkId: "a2-domus-tiberiana",
    fallbackLatLng: [41.8861, 12.4854],
    aerialCamera: { distance: 260, pitch: -35, heading: 48 },
    firstPersonOffset: { dx: 26, dz: -22 },
    durationSec: 84,
    summary:
      "At dusk on 19 July, flames erupt in the wooden oil and timber stalls beside the Circus Maximus and sweep up the Palatine slopes before the summer wind.",
    aureliaIntro:
      "19 July, AD 64—stay upwind! Fire just broke out in the oil-merchant shops along the Circus Maximus. Watch the smoke columns tower from above, or run the firebreak in first person!",
    aureliaTip:
      "In First Person you can stand right at the edge of the ember storm while vigiles rush water jars past fleeing citizens.",
    notableId: "nero",
    notableName: "Nero",
    eyewitnessLines: [
      {
        role: "Vigiles Watchman",
        name: "Quintus Fabius Niger",
        lines: [
          "Clear the lane! The lamp-oil stalls under the Circus arches went up like dry straw—pass the buckets and pull down the timber eaves!",
          "The southerly wind is driving sparks straight up toward the Palatine! Stay back from the smoke!",
        ],
      },
      {
        role: "Fleeing Shopkeeper",
        name: "Marcia Tertia",
        lines: [
          "We grabbed our silver cup and the bread chest and ran! Ten quarters of the city are glowing red against the sky!",
        ],
      },
    ],
    objective: {
      title: "Survive the Night of Flames",
      reachText: "Reach the Circus Maximus firebreak",
      witnessText: "Follow the fire from spark to containment",
      rewardCoins: 45,
    },
    visual: {
      formation: "fire_spread",
      bannerColor: "#7e2218",
      bannerTrim: "#e88a3c",
      smokeKind: "conflagration",
      fireIntensity: 1.0,
      particleKind: "embers",
      barricades: true,
      braziers: false,
    },
    acts: [
      {
        title: "Sparks at the Circus",
        start: 0,
        headline: "Oil stalls ignite beneath the Circus Maximus",
        narration:
          "Flames burst from timber merchant booths along the Circus flank; vigiles blow alarm horns and sprint with water jars.",
        aureliaLine:
          "Fire in the merchant stalls below the Circus! See that first black plume curling into the twilight?",
      },
      {
        title: "The Wind Turns Fierce",
        start: 0.34,
        headline: "Conflagration climbs toward the Palatine",
        narration:
          "Dry July gusts whip glowing embers across the valley; towering charcoal smoke columns rise over the terracotta roofs as citizens evacuate.",
        aureliaLine:
          "The wind caught the timber eaves—embers are drifting clear over the rooftops!",
      },
      {
        title: "Holding the Firebreak",
        start: 0.68,
        headline: "Vigiles tear down roofs to halt the blaze",
        narration:
          "Watchmen stack barricades and clear timber roofs to starve the flames; Nero's courtiers rush emergency grain to the homeless crowds.",
        aureliaLine:
          "The vigiles are cutting a firebreak—four days from now, Rome will begin rising anew in brick and travertine.",
      },
    ],
  },
  {
    id: "ides-of-march-44bc",
    title: "The Ides of March: Caesar's Assassination",
    shortTitle: "The Ides of March",
    dateLabel: "15 March, 44 BC",
    year: -44,
    hour: 11.15,
    eraId: "a-era-late-republic",
    eraLabel: "Late Republic",
    category: "political",
    landmarkId: "a4-curia-pompey",
    secondaryLandmarkId: "a4-porticus-pompey",
    fallbackLatLng: [41.8954, 12.4769],
    aerialCamera: { distance: 155, pitch: -38, heading: 22 },
    firstPersonOffset: { dx: 18, dz: 14 },
    durationSec: 78,
    summary:
      "The Senate convenes in the Curia of Pompey. Conspirators gather under the portico in white togas concealing iron daggers as Julius Caesar arrives.",
    aureliaIntro:
      "15 March, 44 BC—the Ides of March! The Senate is meeting inside Pompey's portico today. Watch the white togas close around Caesar from above, or stand at the colonnade steps in first person.",
    aureliaTip:
      "Watch closely as Act I turns into Act II—senators crowd the entrance, daggers flash, and the colonnade erupts in panic.",
    notableId: "caesar",
    notableName: "Julius Caesar",
    eyewitnessLines: [
      {
        role: "Senator",
        name: "Publius Servilius",
        lines: [
          "Why did Cimber pull at Caesar's purple toga? By the gods—Casca has a dagger! Run to the portico!",
          "Brutus and Cassius are calling out 'Liberty!' and marching toward the Capitol—nobody knows what Mark Antony will do next!",
        ],
      },
      {
        role: "Colonnade Scribe",
        name: "Titus Tiro",
        lines: [
          "The soothsayer Spurinna warned him this very morning. The Ides of March are come—and not yet gone!",
        ],
      },
    ],
    objective: {
      title: "Witness the Ides of March",
      reachText: "Approach the Curia of Pompey portico",
      witnessText: "Witness the conspiracy and flight to the Capitol",
      rewardCoins: 45,
    },
    visual: {
      formation: "senate_conspiracy",
      bannerColor: "#7a2330",
      bannerTrim: "#dfd2b4",
      smokeKind: "incense",
      fireIntensity: 0.1,
      particleKind: "none",
      barricades: false,
      braziers: true,
    },
    acts: [
      {
        title: "The Senate Convenes",
        start: 0,
        headline: "Caesar approaches the Curia of Pompey",
        narration:
          "Senators in purple-striped togas fill Pompey's garden colonnade; conspirators draw close as Caesar enters without his bodyguard.",
        aureliaLine:
          "Look at the senators clustering tightly under Pompey's colonnade—nobody brought a scribe, only petitioners.",
      },
      {
        title: "Steel Beneath the Togas",
        start: 0.34,
        headline: "The conspirators strike at Pompey's hall",
        narration:
          "A sudden surge of bronze and iron! Shouts echo through the portico as startled senators bolt into the Campus Martius.",
        aureliaLine:
          "Daggers! The senators are spilling out of the hall in panic—Caesar has fallen!",
      },
      {
        title: "March for the Capitol",
        start: 0.68,
        headline: "The Liberators rally eastward crying 'Liberty!'",
        narration:
          "Brutus and Cassius raise blades and march toward the Capitoline citadel while stunned citizens gather in the square.",
        aureliaLine:
          "They shout 'Liberty!' as they climb toward the Capitol—yet the Republic will burn in civil war before dawn.",
      },
    ],
  },
  {
    id: "colosseum-opening-80",
    title: "Inaugural Games of the Colosseum",
    shortTitle: "Colosseum Opening",
    dateLabel: "June, AD 80",
    year: 80,
    hour: 15.1,
    eraId: "a-era-early-empire",
    eraLabel: "Early Empire",
    category: "spectacle",
    landmarkId: "a3-colosseum",
    secondaryLandmarkId: "a-forum-square",
    fallbackLatLng: [41.8902, 12.4922],
    aerialCamera: { distance: 225, pitch: -36, heading: -38 },
    firstPersonOffset: { dx: -56, dz: -26 },
    durationSec: 80,
    summary:
      "Emperor Titus opens the newly completed Flavian Amphitheatre with one hundred days of games—crimson banners fly, gladiators clash, and gifts shower the plaza.",
    aureliaIntro:
      "June, AD 80! Emperor Titus just threw open the Colosseum for a hundred days of games! Watch the gladiators from the sky, walk the roaring plaza, or jump straight onto the arena sand to fight!",
    aureliaTip:
      "Click 'Fight in the Arena' on the event bar to step right onto the golden sand in your own inaugural match!",
    notableId: "titus",
    notableName: "Emperor Titus",
    combatHook: {
      label: "Fight in the Inaugural Games",
      kind: "waves",
      opponentArchetype: "murmillo",
      jumpToColosseum: true,
    },
    eyewitnessLines: [
      {
        role: "Arena Lanista",
        name: "Decimus Iulius Verus",
        lines: [
          "Fifty thousand voices shaking the travertine arches! Titus spared no coin—saffron perfume is misting down from the upper tiers!",
          "Want to test your steel on the inaugural sand? Step through the Porta Triumphalis—even the Emperor is watching!",
        ],
      },
      {
        role: "Spectator",
        name: "Gaius Martialis",
        lines: [
          "Where Nero's private lake once drowned this valley, the people of Rome now hold the greatest theatre on earth!",
        ],
      },
    ],
    objective: {
      title: "Join the Hundred Days of Games",
      reachText: "Walk to the Colosseum triumphal approach",
      witnessText: "Watch the pompa, duels, and imperial missilia",
      rewardCoins: 40,
    },
    visual: {
      formation: "colosseum_games",
      bannerColor: "#b83624",
      bannerTrim: "#eac066",
      smokeKind: "incense",
      fireIntensity: 0.2,
      particleKind: "petals",
      barricades: false,
      braziers: true,
    },
    acts: [
      {
        title: "Pompa of the Gladiators",
        start: 0,
        headline: "Armored fighters parade before the arches",
        narration:
          "Crested murmillo and net-bearing retiarius fighters circle the travertine bays beneath fluttering imperial pennants.",
        aureliaLine:
          "Look at the bronze crests gleaming outside the arches—the inaugural procession has begun!",
      },
      {
        title: "Bronze Meets Steel",
        start: 0.34,
        headline: "Paired gladiators clash as the crowd roars",
        narration:
          "Shields slam and blades ring across the sand while fragrant incense drifts skyward from the amphitheatre rim.",
        aureliaLine:
          "Sparks and cheers! You can jump right into the sand yourself whenever you're ready!",
      },
      {
        title: "Titus's Missilia",
        start: 0.68,
        headline: "Gilded gift tokens rain onto the cheering crowd",
        narration:
          "Wooden spheres stamped with prizes of grain, wine, and coin scatter across the plaza beneath golden petals.",
        aureliaLine:
          "Catch one of Titus's gift tokens! A hundred days of spectacle—Rome has never seen a roofed wonder like this.",
      },
    ],
  },
  {
    id: "alaric-sack-410",
    title: "Alaric's Goths Sack Rome",
    shortTitle: "Alaric Sacks Rome",
    dateLabel: "24 August, AD 410",
    year: 410,
    hour: 20.1,
    eraId: "a-era-late-antiquity",
    eraLabel: "Late Antique Rome",
    category: "siege",
    landmarkId: "a-forum-square",
    secondaryLandmarkId: "a-curia-julia",
    fallbackLatLng: [41.8924, 12.4853],
    aerialCamera: { distance: 185, pitch: -36, heading: -28 },
    firstPersonOffset: { dx: -20, dz: 16 },
    durationSec: 84,
    summary:
      "After two years of siege, the Porta Salaria opens in the dark. For the first time in 800 years, foreign warriors march into the Forum while fires flicker by the Senate House.",
    aureliaIntro:
      "24 August, AD 410... the Porta Salaria has fallen! Alaric's Goths are pouring into the Forum by torchlight. Watch the night fires from above, or drop into the street to hold the line!",
    aureliaTip:
      "Alaric ordered the great basilicas spared as sanctuary—watch citizens flee past the barricades, or click 'Defend the Forum' to clash with raiders!",
    combatHook: {
      label: "Defend the Forum Street",
      kind: "skirmish",
      opponentArchetype: "thraex",
      jumpToColosseum: false,
    },
    eyewitnessLines: [
      {
        role: "City Guardsman",
        name: "Flavius Ursus",
        lines: [
          "The gate opened at midnight! They burned the houses by the Sallustian Gardens and now raiders are pushing right into the Forum!",
          "Guide the families toward St. Peter's and St. Paul's—Alaric's heralds swore anyone inside the basilicas will be spared!",
        ],
      },
      {
        role: "Roman Matron",
        name: "Proba Anicia",
        lines: [
          "Eight hundred years since a foreign army walked these stones... the whole world will tremble when word reaches Carthage and Bethlehem.",
        ],
      },
    ],
    objective: {
      title: "Endure the Night of 410",
      reachText: "Reach the Forum barricades by torchlight",
      witnessText: "Witness the Gothic entry and sanctuary column",
      rewardCoins: 50,
    },
    visual: {
      formation: "city_sack",
      bannerColor: "#5e1c1a",
      bannerTrim: "#c88a48",
      smokeKind: "conflagration",
      fireIntensity: 0.85,
      particleKind: "embers",
      barricades: true,
      braziers: true,
    },
    acts: [
      {
        title: "Porta Salaria Opens",
        start: 0,
        headline: "Gothic warbands enter under nightfall",
        narration:
          "Armed Visigothic columns push past overturned barricades under dark crimson banners while alarm flames kindle.",
        aureliaLine:
          "Horns in the dark—Gothic standards are crossing into the Forum for the first time in eight centuries!",
      },
      {
        title: "Flames by the Curia",
        start: 0.34,
        headline: "Fires glow near the Basilica Aemilia & Senate",
        narration:
          "Sparks and charcoal plumes rise over the marble columns as urban guards clash with raiders beside the timber barricades.",
        aureliaLine:
          "Smoke is rising off the Basilica Aemilia—keep clear of the raiders or draw steel beside the guard!",
      },
      {
        title: "Procession to Sanctuary",
        start: 0.68,
        headline: "Citizens reach the spared basilicas",
        narration:
          "Bearing silver vessels, Romans cross the city under truce toward St. Peter's; three days later Alaric marches south, leaving Rome changed forever.",
        aureliaLine:
          "The sanctuaries hold! Rome survives the night, though the empire will never feel invincible again.",
      },
    ],
  },
  {
    id: "temples-closed-391",
    title: "Theodosius Closes the Temples",
    shortTitle: "Temples Closed",
    dateLabel: "24 February, AD 391",
    year: 391,
    hour: 16.5,
    eraId: "a-era-late-antiquity",
    eraLabel: "Late Antique Rome",
    category: "religious",
    landmarkId: "a-temple-vesta",
    secondaryLandmarkId: "a-forum-square",
    fallbackLatLng: [41.8917, 12.4862],
    aerialCamera: { distance: 145, pitch: -35, heading: 40 },
    firstPersonOffset: { dx: -16, dz: -14 },
    durationSec: 74,
    summary:
      "Emperor Theodosius forbids pagan sacrifice across the empire. Imperial officers post the decree by the Temple of Vesta as its thousand-year sacred fire dims.",
    aureliaIntro:
      "24 February, AD 391. Remember my mother's little shrine to the old gods? Today imperial heralds arrived at the Temple of Vesta to enforce Theodosius's edict.",
    aureliaTip:
      "Stand between the white-robed Vestals and the imperial magistrates in First Person to watch the quiet turning of an age.",
    eyewitnessLines: [
      {
        role: "Senior Vestal",
        name: "Coelia Concordia",
        lines: [
          "For more than a thousand years this hearth has never gone cold. They seal the bronze doors, yet the city still remembers its vows.",
        ],
      },
      {
        role: "Prefect's Clerk",
        name: "Marcus Symmachus",
        lines: [
          "The edict from Milan is explicit: no blood sacrifice, no temple entries. Half the Senate whispers protest; the other half chants psalms.",
        ],
      },
    ],
    objective: {
      title: "Witness the Last Flame of Vesta",
      reachText: "Walk to the steps of the Temple of Vesta",
      witnessText: "Observe the edict, the dimming hearth, and the procession",
      rewardCoins: 35,
    },
    visual: {
      formation: "temple_vigil",
      bannerColor: "#8c5c2e",
      bannerTrim: "#e8d5a4",
      smokeKind: "incense",
      fireIntensity: 0.25,
      particleKind: "ash",
      barricades: false,
      braziers: true,
    },
    acts: [
      {
        title: "The Imperial Edict",
        start: 0,
        headline: "Magistrates read Theodosius's law in the Forum",
        narration:
          "Escorted officials unroll the imperial rescript forbidding temple rites while citizens crowd the marble steps.",
        aureliaLine:
          "The prefect's escort is reading the decree aloud—no more public sacrifices anywhere in Rome.",
      },
      {
        title: "The Eternal Hearth Dims",
        start: 0.34,
        headline: "Vestals keep a final vigil around the hearth smoke",
        narration:
          "White-veiled attendants stand beside the Temple of Vesta as its thin ribbon of sacred smoke curls into the winter sun.",
        aureliaLine:
          "A thousand years of hearth-fire fading in one afternoon... even Christians in the crowd have fallen quiet.",
      },
      {
        title: "Two Romes Diverge",
        start: 0.68,
        headline: "Processions turn toward the Christian basilicas",
        narration:
          "Chanting banner-bearers move eastward toward the Lateran while old marble porticoes settle into evening hush.",
        aureliaLine:
          "The temples close, the basilicas fill—you just watched ancient Rome hand the keys to medieval Rome.",
      },
    ],
  },
  {
    id: "founding-753bc",
    title: "The Founding of Rome (Parilia Rite)",
    shortTitle: "Founding of Rome",
    dateLabel: "21 April, 753 BC",
    year: -753,
    hour: 7.5,
    eraId: "a-era-villages",
    eraLabel: "Iron Age Villages",
    category: "founding",
    landmarkId: "a2-huts",
    fallbackLatLng: [41.8891, 12.4852],
    aerialCamera: { distance: 165, pitch: -34, heading: 30 },
    firstPersonOffset: { dx: 18, dz: 14 },
    durationSec: 74,
    summary:
      "At sunrise on the festival of Parilia, shepherd-warriors kindle straw bonfires on the Palatine crest and pace out the sacred furrow of the first settlement.",
    aureliaIntro:
      "21 April, 753 BC—the birthday of Rome! No marble yet, just thatched huts on the Palatine and Parilia bonfires smoking into the dawn mist. Come walk the first furrow!",
    aureliaTip:
      "Look around from the Palatine crest—below you the future Forum is still a quiet grassy valley between wooded hills!",
    notableId: "romulus",
    notableName: "Romulus",
    eyewitnessLines: [
      {
        role: "Palatine Elder",
        name: "Faustulus",
        lines: [
          "Leap the straw-fire for healthy flocks! Twelve vultures circled the crest at dawn—the gods favor this hilltop above the Tiber ford.",
        ],
      },
      {
        role: "Shepherd Warrior",
        name: "Titus Tatius's Envoy",
        lines: [
          "They cut a turf wall around the Germalus huts and call it Roma Quadrata. Small now—let us see if it lasts a generation!",
        ],
      },
    ],
    objective: {
      title: "Walk the Sacred Furrow",
      reachText: "Climb to the Palatine Parilia bonfires",
      witnessText: "Witness all 3 stages of the founding rite",
      rewardCoins: 35,
    },
    visual: {
      formation: "parilia_rite",
      bannerColor: "#9d4a26",
      bannerTrim: "#e6c88a",
      smokeKind: "bonfire",
      fireIntensity: 0.55,
      particleKind: "embers",
      barricades: false,
      braziers: true,
    },
    acts: [
      {
        title: "Parilia Bonfires at Dawn",
        start: 0,
        headline: "Straw fires send woodsmoke above the Palatine huts",
        narration:
          "Shepherds ignite rings of straw and laurel on the hilltop as sunrise breaks over the misty Tiber valley.",
        aureliaLine:
          "See the dawn woodsmoke curling above the thatch roofs? Every Roman for a thousand years will celebrate this morning.",
      },
      {
        title: "Tracing the Pomerium",
        start: 0.34,
        headline: "Villagers pace the sacred boundary around the hill",
        narration:
          "Carrying ash spears and wool garlands, clan warriors circle the hilltop crest marking where the first turf wall will stand.",
        aureliaLine:
          "They are walking the sacred boundary furrow—lift the plough only where the gates will open!",
      },
      {
        title: "Oath of the First Hearth",
        start: 0.68,
        headline: "Hilltop clans raise spears to acclaim the new town",
        narration:
          "Cheers echo down toward the Tiber marsh as the Palatine settlement swears common defense and hearth.",
        aureliaLine:
          "From a handful of shepherd huts and woodsmoke—an eternal city begins!",
      },
    ],
  },
  {
    id: "gauls-sack-390bc",
    title: "Brennus & the Gauls at the Capitol",
    shortTitle: "Gauls at the Capitol",
    dateLabel: "18 July, 390 BC",
    year: -390,
    hour: 18.2,
    eraId: "a-era-early-republic",
    eraLabel: "Early Republic",
    category: "siege",
    landmarkId: "a-forum-square",
    secondaryLandmarkId: "a2-jupiter-archaic",
    fallbackLatLng: [41.8924, 12.4853],
    aerialCamera: { distance: 195, pitch: -36, heading: 56 },
    firstPersonOffset: { dx: 18, dz: -16 },
    durationSec: 78,
    summary:
      "After the disaster at the River Allia, Brennus's Senones Gauls occupy the smoking Forum while Roman defenders cling to the steep Capitoline citadel above.",
    aureliaIntro:
      "18 July, 390 BC—dark days for the young Republic! Senones warriors hold the Forum below the Temple of Jupiter while Romans barricade the Capitol ascent.",
    aureliaTip:
      "Look up toward the terracotta roof of the Archaic Temple of Jupiter, or click 'Challenge a Raider' to test your spear!",
    combatHook: {
      label: "Clash with Gallic Raiders",
      kind: "skirmish",
      opponentArchetype: "provocator",
      jumpToColosseum: false,
    },
    eyewitnessLines: [
      {
        role: "Capitoline Defender",
        name: "Marcus Manlius",
        lines: [
          "Keep watch on the cliffs! Even Juno's sacred geese cackled louder than our sentries last night!",
          "Brennus threw his iron sword onto the gold scales and laughed 'Vae victis!'—never again will Rome leave herself without stone walls!",
        ],
      },
    ],
    objective: {
      title: "Hold Beneath the Capitoline",
      reachText: "Approach the smoking Forum below the Capitol",
      witnessText: "Witness the occupation, clash, and ransom",
      rewardCoins: 45,
    },
    visual: {
      formation: "city_sack",
      bannerColor: "#6d3b20",
      bannerTrim: "#d9b062",
      smokeKind: "conflagration",
      fireIntensity: 0.72,
      particleKind: "embers",
      barricades: true,
      braziers: true,
    },
    acts: [
      {
        title: "Fires Below the Citadel",
        start: 0,
        headline: "Gallic bands occupy the lower Forum valley",
        narration:
          "Wood-roofed shrines smolder in the sunset while Senones warriors patrol the Forum flagstones beneath the Capitol cliffs.",
        aureliaLine:
          "Smoke rises across the early Republic's Forum—only the steep Capitoline citadel still holds out above!",
      },
      {
        title: "Skirmish on the Ascent",
        start: 0.34,
        headline: "Roman defenders repel probes along the barricades",
        narration:
          "Bronze shields lock against iron blades beside the timber barricades as shouts ring off the Temple of Jupiter.",
        aureliaLine:
          "Shields clash along the lower ramp—watch the defenders push them back!",
      },
      {
        title: "Vae Victis",
        start: 0.68,
        headline: "A bitter truce—and a vow to build the Servian Wall",
        narration:
          "Gold is weighed beneath the cliffs; as the raiders depart, Rome resolves to ring all seven hills in cut tufa stone.",
        aureliaLine:
          "Within twelve years Rome will raise the great stone Servian Wall—this trauma forged an iron city.",
      },
    ],
  },
  {
    id: "charlemagne-800",
    title: "Coronation of Charlemagne",
    shortTitle: "Charlemagne Crowned",
    dateLabel: "25 December, AD 800",
    year: 800,
    hour: 10.2,
    eraId: "m3-era-carolingian",
    eraLabel: "Carolingian & Papal Rome",
    category: "triumph",
    landmarkId: "a4-old-st-peters",
    secondaryLandmarkId: "a4-pons-aelius",
    fallbackLatLng: [41.9022, 12.4539],
    aerialCamera: { distance: 185, pitch: -35, heading: -32 },
    firstPersonOffset: { dx: 42, dz: 10 },
    durationSec: 76,
    summary:
      "On Christmas morning before Old St. Peter's Basilica, Pope Leo III places the imperial crown on Charlemagne's head as Frankish knights and Romans shout 'Imperator Romanorum!'",
    aureliaIntro:
      "25 December, AD 800! Come to the steps of Old St. Peter's across the Tiber—Frankish banners fill the winter courtyard as Pope Leo crowns King Charles emperor!",
    aureliaTip:
      "Walk right up to the basilica forecourt in First Person as incense plumes rise into the crisp Christmas sky.",
    notableId: "charlemagne",
    notableName: "Charlemagne",
    eyewitnessLines: [
      {
        role: "Frankish Chronicler",
        name: "Einhard",
        lines: [
          "Three times the basilica shook with the cry: 'To Charles Augustus, crowned by God, great and peace-giving Emperor of the Romans, life and victory!'",
        ],
      },
      {
        role: "Roman Pilgrim",
        name: "Stephanus of Trastevere",
        lines: [
          "Three hundred years without an emperor in the West—and look at all these tall Frankish cloaks crowding the Vatican steps!",
        ],
      },
    ],
    objective: {
      title: "Attend the Christmas Coronation",
      reachText: "Reach the forecourt of Old St. Peter's",
      witnessText: "Watch the royal arrival, acclamation, and celebration",
      rewardCoins: 40,
    },
    visual: {
      formation: "coronation",
      bannerColor: "#9c2529",
      bannerTrim: "#edc566",
      smokeKind: "incense",
      fireIntensity: 0.14,
      particleKind: "petals",
      barricades: false,
      braziers: true,
    },
    acts: [
      {
        title: "Christmas Morning Assembly",
        start: 0,
        headline: "Frankish honor guard lines Old St. Peter's steps",
        narration:
          "Armored Frankish escorts and Roman clergy form a gilded corridor before the atrium of Old St. Peter's.",
        aureliaLine:
          "Look at the scarlet and gold banners outside Old St. Peter's—half of Europe is packed onto those steps!",
      },
      {
        title: "Carolo Augusto!",
        start: 0.34,
        headline: "The imperial acclamation rings across the Vatican",
        narration:
          "Incense rises in shimmering plumes while knights raise spears and crowds cheer the newly crowned Western Emperor.",
        aureliaLine:
          "Hear that triple acclamation? 'Carolo Augusto!'—a Western Emperor walks Rome again!",
      },
      {
        title: "Feast Across the Tiber",
        start: 0.68,
        headline: "Processions spill back toward Ponte Sant'Angelo",
        narration:
          "Banners dip in salute and golden blossoms drift over the square as pilgrims carry the news across the bridges.",
        aureliaLine:
          "A new Christian empire born on Christmas morning right before your eyes.",
      },
    ],
  },
  {
    id: "cola-di-rienzo-1347",
    title: "Cola di Rienzo Proclaims the Republic",
    shortTitle: "Cola di Rienzo's Uprising",
    dateLabel: "20 May, AD 1347",
    year: 1347,
    hour: 11.5,
    eraId: "m3-era-avignon",
    eraLabel: "Avignon & Commune Rome",
    category: "political",
    landmarkId: "m1-palazzo-senatorio-medieval",
    secondaryLandmarkId: "m1-s-angelo-pescheria",
    fallbackLatLng: [41.8931, 12.4829],
    aerialCamera: { distance: 165, pitch: -36, heading: 38 },
    firstPersonOffset: { dx: -24, dz: 18 },
    durationSec: 76,
    summary:
      "With the popes away in Avignon and noble barons feuding from brick towers, the notary Cola di Rienzo marches up the Capitoline steps to proclaim the 'Good Estate' of Rome.",
    aureliaIntro:
      "20 May, AD 1347! The popes are in Avignon and the barons' brick towers overshadow the ruins—watch Cola di Rienzo march up the Capitol with painted banners of Justice and Peace!",
    aureliaTip:
      "Notice how medieval Rome has transformed around the Capitol—brick fortresses and sheep-grazed ruins where marble temples once stood.",
    notableId: "cola",
    notableName: "Cola di Rienzo",
    eyewitnessLines: [
      {
        role: "Roman Notary",
        name: "Matteo di Rione Regola",
        lines: [
          "The Colonna and Orsini barons thought they owned every street! Listen to Cola read the statutes of the Buono Stato—one law for baron and baker alike!",
        ],
      },
      {
        role: "Militia Bannerman",
        name: "Lorenzo dei Capocci",
        lines: [
          "Three great silk standards: Liberty, Justice, and Peace! Even the poet Petrarch wrote from afar praising our Tribune!",
        ],
      },
    ],
    objective: {
      title: "Rally at the Medieval Capitol",
      reachText: "Reach the Palazzo Senatorio steps",
      witnessText: "Witness the march, proclamation, and baronial retreat",
      rewardCoins: 40,
    },
    visual: {
      formation: "capitol_rally",
      bannerColor: "#a83328",
      bannerTrim: "#e2be68",
      smokeKind: "incense",
      fireIntensity: 0.14,
      particleKind: "petals",
      barricades: false,
      braziers: true,
    },
    acts: [
      {
        title: "Ascent of the Three Banners",
        start: 0,
        headline: "Citizen militia climbs toward the Capitoline palace",
        narration:
          "Bearing crimson banners of Liberty, Justice, and Peace, unarmed citizens and guards surge toward the medieval Senate house.",
        aureliaLine:
          "Here comes Cola's procession climbing from the fish market up to the Capitol steps!",
      },
      {
        title: "Statutes of the Good Estate",
        start: 0.34,
        headline: "Crowds acclaim Cola as Tribune of Rome",
        narration:
          "Heralds announce peace between rival noble clans, fair grain prices, and citizen militia patrols as cheers echo over the ruins.",
        aureliaLine:
          "The square erupts! For one blazing summer, medieval Rome dreams again of the ancient Republic.",
      },
      {
        title: "Shadow of the Baronial Towers",
        start: 0.68,
        headline: "Nobles withdraw behind their brick fortresses",
        narration:
          "Guards take up stations around the Palazzo Senatorio while banners fly high over the medieval skyline.",
        aureliaLine:
          "Enjoy the cheering while it lasts—the Colonna and Orsini barons have long memories.",
      },
    ],
  },
];

export const HISTORICAL_EVENT_BY_ID: Record<string, HistoricalEventDef> = Object.fromEntries(
  HISTORICAL_EVENTS.map((ev) => [ev.id, ev])
);

export const DEFAULT_OPENING_EVENT_ID = "eve-of-ides-44bc";

export function getHistoricalEvent(id: string | null | undefined): HistoricalEventDef | null {
  if (!id) return null;
  return HISTORICAL_EVENT_BY_ID[id] ?? null;
}

export function defaultOpeningEvent(): HistoricalEventDef {
  return HISTORICAL_EVENT_BY_ID[DEFAULT_OPENING_EVENT_ID] ?? HISTORICAL_EVENTS[0];
}

export function actIndexForProgress(ev: HistoricalEventDef, progress: number): number {
  const p = ((progress % 1) + 1) % 1;
  if (p >= ev.acts[2].start) return 2;
  if (p >= ev.acts[1].start) return 1;
  return 0;
}

export function eventForYear(year: number): HistoricalEventDef {
  const rounded = Math.round(year);
  let best = HISTORICAL_EVENTS[0];
  let bestDist = Infinity;
  for (const ev of HISTORICAL_EVENTS) {
    const d = Math.abs(ev.year - rounded);
    if (d < bestDist) {
      bestDist = d;
      best = ev;
    }
  }
  return best;
}

export function eventCategoryLabel(cat: HistoricalEventCategory): string {
  switch (cat) {
    case "triumph":
      return "Triumph";
    case "disaster":
      return "Catastrophe";
    case "political":
      return "Turning Point";
    case "spectacle":
      return "Spectacle";
    case "siege":
      return "Siege & Sack";
    case "religious":
      return "Sacred Rite";
    case "founding":
      return "Founding";
  }
}
