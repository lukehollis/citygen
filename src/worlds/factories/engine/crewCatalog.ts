import { scenarios } from "./catalog";
import { t } from "./i18n";
import { personArchetype } from "./people";
import type { Building, FactoryNode, Scenario, Stock } from "./types";

/** Ported from backend/cities/supply_crew.py and client/src/supply/Crew.tsx.
 * Each building's crew (`building.workers * Math.max(1, node.level)`) are period-informed
 * historical workers whose work and world come strictly from mainstream scholarship and
 * the scenario's documented history & caveats. */

export interface CrewMemberSeed {
  simulation: string;
  place: string;
  year: string;
  workplace: string;
  the_work: string;
  crew: string;
  history: string;
  imagined: string;
}

export interface CrewMemberSpec {
  key: string;
  source: "factory";
  setting: string;
  seed: CrewMemberSeed;
}

export interface CrewDayAction {
  time: string;
  emoji: string;
  action: string;
  location: string;
}

export interface CrewMemory {
  title: string;
  text: string;
}

export interface CrewCharacterProfile {
  key: string;
  worldId: string;
  buildingId: string;
  slot: number;
  name: string;
  profession: string;
  age: number;
  outfitArchetype: string;
  life_story: string;
  reveries: string;
  memories: CrewMemory[];
  day_plan: {
    day_overview: string;
    actions: CrewDayAction[];
  };
  spec: CrewMemberSpec;
  systemRules: string;
}

export interface CrewNodeSnapshot {
  status: string;
  level: number;
  produced: number;
  wear: number;
  stock: Stock;
}

export const CREW_STARTER_QUESTIONS: readonly string[] = [
  t("What is your work like?"),
  t("Who do you work for?"),
  t("What do you eat?"),
  t("What worries you?"),
];

export const MAX_CREW_MESSAGE_CHARS = 1000;
export const MAX_CREW_REPLY_CHARS = 1200;

/** Exact port of `crew_member(scenario, building, slot)` from backend/cities/supply_crew.py. */
export function crewMemberSpec(
  scenario: Scenario,
  building: Building,
  slot: number
): CrewMemberSpec {
  const worldId = scenario.templateId || scenario.id;
  const year = scenario.year || "";
  const place = (scenario.location || "").replace(" · ", ", ");
  const setting = `${place}, ${year}: ${scenario.title}, ${scenario.subtitle}`.replace(
    /^[, ]+|[, ]+$/g,
    ""
  );
  return {
    key: `factory:${worldId}:${building.id}:${slot}`,
    source: "factory",
    setting,
    seed: {
      simulation: `${scenario.title}: ${scenario.subtitle}`,
      place,
      year,
      workplace: building.label,
      the_work: building.description || "",
      crew: `one of ${building.workers || 1} on the ${building.label.toLowerCase()} crew (number ${slot})`,
      history: scenario.history || "",
      imagined:
        "an invented but typical worker of this place and time in Mused's factory simulations, which students run; the person is made up, their work and world are what historians know",
    },
  };
}

/** Exact port of `crew_rules(scenario, building, language)` from backend/cities/supply_crew.py. */
export function crewSystemRules(
  scenario: Scenario,
  building: Building,
  language = "en"
): string {
  const year = scenario.year || "";
  const caveat = scenario.caveat || "";
  const place = (scenario.location || "").replace(" · ", ", ");
  const langInstruction =
    language && language !== "en"
      ? `\n- Reply in the visitor's language (${language}).`
      : "";
  return (
    `You work at the ${building.label} in Mused's factory simulation of ${scenario.title} ` +
    `(${scenario.subtitle}), ${place}, ${year}. Students run the simulation, and one has stopped by your work to talk with you.\n\n` +
    `You are an imagined but typical worker of your time and place: your name and life are invented, your work and ` +
    `world are what historians know, so everything you say about them must be grounded in mainstream scholarship ` +
    `and in the facts above. Never invent specific famous people, dates or events; speak of what someone in your ` +
    `job would know. ${caveat}\n\n` +
    `How to answer:\n` +
    `- First person, in character, warm and vivid, with the sights, sounds, smells and worries of your work. ` +
    `Short: two to five sentences, in plain words: no asterisks, markdown or stage directions.\n` +
    `- You know only what someone in ${year} could know. Asked about the future or things that don't exist yet, ` +
    `answer as you would: puzzled, curious, perhaps with a guess from your own world.\n` +
    `- Your listeners are school students. No graphic violence, no sexual content, no cruelty dwelt on; be honest ` +
    `about hardship, coercion and injustice in your world without dwelling on it.\n` +
    `- If the student asks about the simulation itself ("is this accurate?"), you may step out briefly: say you ` +
    `are an imagined worker, that the game's recipes, prices and timings are simplified, and what is known.` +
    langInstruction
  );
}

/** Exact port of `_state_lines(building, state)` from backend/cities/supply_crew.py. */
export function crewStateLines(
  building: Building,
  state?: Partial<CrewNodeSnapshot> | FactoryNode | null
): string[] {
  if (!state) return [];
  const parts: string[] = [];
  const fields: [keyof CrewNodeSnapshot, string][] = [
    ["status", "status"],
    ["level", "level"],
    ["produced", "made so far"],
    ["wear", "wear %"],
  ];
  for (const [key, label] of fields) {
    const val = state[key];
    if (
      (typeof val === "number" || typeof val === "string") &&
      String(val).trim().length > 0
    ) {
      const formatted =
        key === "wear" && typeof val === "number"
          ? String(Math.floor(val))
          : String(val).slice(0, 40);
      parts.push(`${label} ${formatted}`);
    }
  }
  const stock = state.stock ?? {};
  const goods = Object.entries(stock)
    .slice(0, 8)
    .filter(([, v]) => typeof v === "number" && v > 0)
    .map(([k, v]) => `${k.slice(0, 30)} ${Math.round(v * 10) / 10}`);

  const lines: string[] = parts.length
    ? [
        `In the student's simulation your ${building.label.toLowerCase()} is at: ${parts.join(", ")}.`,
      ]
    : [];
  if (goods.length) {
    lines.push(`Stock on hand: ${goods.join(", ")}.`);
  }
  return lines;
}

/** Exact port of `memoriesOf(reveries)` from client/src/supply/Crew.tsx. */
export function parseCrewMemories(reveries = ""): CrewMemory[] {
  return reveries
    .split(/^###\s*/m)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [head, ...rest] = p.split("\n");
      return {
        title: head.replace(/^Memory \d+:\s*/, ""),
        text: rest.join(" ").trim(),
      };
    })
    .filter((m) => m.text.length > 0);
}

/** Culturally grounded invented worker names per world (clearly framed as typical period names, never historical VIPs). */
const PERIOD_NAMES_BY_WORLD: Record<string, readonly string[]> = {
  eic: [
    "Thomas Marsh",
    "Samuel Finch",
    "Hannah Barrow",
    "Edward Croft",
    "George Alder",
    "Martha Pimm",
    "William Tagg",
    "John Hollis",
    " Caleb Reeve",
    "Arthur Cobb",
    "Daniel Wren",
    "Joseph Slater",
  ],
  giza: [
    "Khenty",
    "ankhu",
    "Nefret",
    "Ipi",
    "Sebek",
    "Meres",
    "Henu",
    "Djedi",
    "Pesesh",
    "Rudj",
    "Seshu",
    "Teti",
  ].map((s) => s.charAt(0).toUpperCase() + s.slice(1)),
  silk: [
    "Farrukh",
    "Shirin",
    "Bahram",
    "Zaynab",
    "Rustam",
    "Nasir",
    "Marjan",
    "Tariq",
    "Yusuf",
    "Dilshad",
    "Kamil",
    "Layla",
  ],
  voc: [
    "Hendrik Pietersz",
    "Jan Dirksz",
    "Grietje Jans",
    "Willem Bakker",
    "Pieter Vos",
    "Cornelis de Wit",
    "Aaltje Visser",
    "Claes Mulder",
    "Dirk Kuiper",
    "Jacob Smit",
    "Maarten Boon",
    "Barent Dekker",
  ],
  qin: [
    "Hei",
    "Bu",
    "Zao",
    "Geng",
    "Shao",
    "Liang",
    "Qiu",
    "Wu",
    "Dan",
    "Zheng",
    "Yan",
    "Fu",
  ],
  hanse: [
    "Hinrik Rode",
    "Claus Witte",
    "Grete Kröger",
    "Marquard Buck",
    "Tidemann Solt",
    "Hans Böttcher",
    "Elsebeth Holm",
    "BerndVogt",
    "Detlef Kruse",
    "Lutke Smed",
    "Gerd Pape",
    "Kunne Meyer",
  ].map((s) => s.replace("BerndVogt", "Bernd Vogt")),
  canal: [
    "Chen Liang",
    "Zhou Shun",
    "Lin A-mei",
    "Xu De",
    "Sun Fu",
    "Ma Yong",
    "Wu Ping",
    "Zhao He",
    "Liu Cheng",
    "Qian Gui",
    "Shen Tai",
    "Gao Ren",
  ],
  toyota: [
    "Kenji Sato",
    "Hiroshi Takahashi",
    "Masako Ito",
    "Shigeru Suzuki",
    "Kazuo Watanabe",
    "Fumio Kato",
    "Yoshio Yamada",
    "Toshio Hayashi",
    "Akira Mori",
    "Haruo Kondo",
    "Saburo Ota",
    "Minoru杉山".replace("杉山", " Sugiyama"),
  ],
  mint: [
    "James Sawyer",
    "henry Watts",
    "Sarah Wilkins",
    "charles Kemp",
    "Robert Trigg",
    "Benjamin Hale",
    "george Norris",
    "Richard Poole",
    "Stephen Dyer",
    "Philip Moss",
    "Walter Bates",
    "uke Carter".replace("uke", "Luke"),
  ].map((s) => s.charAt(0).toUpperCase() + s.slice(1)),
  venice: [
    "Zuane Marangon",
    "Marco Calafato",
    "Lucia Filacanevo",
    "Piero Remer",
    "Alvise Fabbro",
    "Bortolo Tagliapietra",
    "NicolòSquero".replace("NicolòSquero", "Nicolò da Castello"),
    "Giacomo Sarto",
    "Domenico Barca",
    "Andrea Cordaro",
    "Tonin Moro",
    "Battista Zane",
  ],
  woolwich: [
    "Alfred Hughes",
    "Walter Briggs",
    "Clara Jennings",
    "Ernest Turner",
    "Arthur Webb",
    "Sidney Cooper",
    "Frederick Mason",
    "Albert Payne",
    "Thomas Ward",
    "Herbert Clarke",
    "Edwin Barker",
    " Frank Ellis".trim(),
  ],
};

const DIET_BY_WORLD: Record<string, string> = {
  eic: "small beer, dark bread, salt beef or cheese from a tavern lane behind the Thames wharves",
  giza: "warm bedja-pot emmer bread and thick crew beer rations issued from the southern settlement",
  silk: "flatbread baked in a clay oven, dried apricots, mutton broth and water drawn from the covered cistern",
  voc: "rye bread, salted herring, peas and small beer near the Amsterdam harbour",
  qin: "steamed millet, coarse wheat cakes, pickled greens and water beside the Lishan craft courts",
  hanse: "dark rye bread, salted Baltic herring, pottage and small beer in the rear alleys of Lübeck",
  canal: "steamed grain, salted vegetables and hot water along the Grand Canal towpath",
  toyota: "a canteen tray of steamed rice, miso soup, grilled fish and pickled radish between shifts",
  mint: "mutton pie, crusty bread and porter outside the Tower Hill gates",
  venice: "polenta or wheat bread, lagoon fish, onions and watered wine served at the Arsenal break",
  woolwich: "bread, dripping or cheese and hot tea carried in a tin can to the Woolwich yard",
};

function hashSlot(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function professionFor(worldId: string, b: Building): string {
  if (b.kind === "source") {
    if (b.asset.includes("dock") || b.asset.includes("landing"))
      return "Quay & landing porter";
    if (b.asset.includes("well") || b.asset.includes("cistern") || b.asset.includes("water"))
      return "Water & cistern tender";
    if (b.asset.includes("quarry")) return "Quarry & yard labourer";
    return "Receiving court hand";
  }
  if (b.kind === "storage") return "Storehouse tally hand";
  if (b.kind === "dispatch")
    return worldId === "eic" ? "Auction dispatch clerk" : "Dispatch yard tallyman";
  if (b.kind === "power")
    return worldId === "toyota"
      ? "Substation electrician"
      : "Boiler & engine tender";
  if (b.kind === "welfare") return "Provision & rest attendant";
  return `${b.label} craftsperson`;
}

/** Deterministic, historically grounded crew biography & schedule builder for any building slot (1..workers*3). */
export function buildCrewCharacterProfile(
  scenario: Scenario,
  building: Building,
  slot: number
): CrewCharacterProfile {
  const worldId = scenario.templateId || scenario.id;
  const spec = crewMemberSpec(scenario, building, slot);
  const h = hashSlot(spec.key);
  const names = PERIOD_NAMES_BY_WORLD[worldId] ?? PERIOD_NAMES_BY_WORLD.eic;
  const name = names[(h + slot * 5) % names.length].trim();
  const age = 19 + (h % 29);
  const isClerk =
    worldId === "eic" &&
    (building.kind === "dispatch" || building.id === "packing") &&
    slot === 1;
  const outfitArchetype = personArchetype(
    scenario,
    isClerk ? "clerk" : "worker"
  );
  const profession = professionFor(worldId, building);
  const diet = DIET_BY_WORLD[worldId] ?? DIET_BY_WORLD.eic;

  const lifeStory =
    `${name} is an imagined worker at the ${building.label.toLowerCase()} in ${scenario.location.replace(" · ", ", ")} (${scenario.year}). ` +
    `${building.description} ${scenario.history}\n\n` +
    `${scenario.caveat}`;

  const reveries =
    `### Memory 1: Learning the pace of the ${building.label.toLowerCase()}\n` +
    `Keeping the ${building.label.toLowerCase()} clear and watching incoming batches so the next stage in the yard never stalls.\n` +
    `### Memory 2: Midday rations and rest\n` +
    `Sharing ${diet} with the rest of the crew when the shift eases.\n` +
    `### Memory 3: Supply delays\n` +
    `Remembering what happens during "${scenario.event.title.toLowerCase()}" — ${scenario.event.detail}`;

  return {
    key: spec.key,
    worldId,
    buildingId: building.id,
    slot,
    name,
    profession,
    age,
    outfitArchetype,
    life_story: lifeStory,
    reveries,
    memories: parseCrewMemories(reveries),
    day_plan: {
      day_overview: `Working crew slot ${slot} at the ${building.label} (${scenario.title}, ${scenario.year}).`,
      actions: [
        {
          time: "Dawn",
          emoji: "🌅",
          action: `Arrive at the ${building.label.toLowerCase()} and check tools and buffers`,
          location: building.label,
        },
        {
          time: "Morning",
          emoji: "📦",
          action: building.description,
          location: building.label,
        },
        {
          time: "Midday",
          emoji: "🥣",
          action: `Eat ${diet}`,
          location: "Crew rest court",
        },
        {
          time: "Afternoon",
          emoji: "🛠️",
          action: `Hand off cargo along ${scenario.transport.toLowerCase()} routes toward ${scenario.items[scenario.goal]?.label.toLowerCase() ?? "dispatch"}`,
          location: scenario.title,
        },
      ],
    },
    spec,
    systemRules: crewSystemRules(scenario, building),
  };
}

export function crewRosterForBuilding(
  scenario: Scenario,
  building: Building,
  level = 1
): CrewCharacterProfile[] {
  if (building.workers < 1) return [];
  const count = building.workers * Math.max(1, Math.min(3, level));
  return Array.from({ length: count }, (_, idx) =>
    buildCrewCharacterProfile(scenario, building, idx + 1)
  );
}

export function crewRosterForWorld(
  scenarioOrId: Scenario | string,
  level = 1
): CrewCharacterProfile[] {
  const scenario =
    typeof scenarioOrId === "string"
      ? scenarios.find((s) => s.id === scenarioOrId)
      : scenarioOrId;
  if (!scenario) throw new Error(`Unknown scenario: ${String(scenarioOrId)}`);
  return scenario.buildings.flatMap((b) =>
    crewRosterForBuilding(scenario, b, level)
  );
}
