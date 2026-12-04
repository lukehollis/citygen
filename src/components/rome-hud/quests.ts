// Errands for the street-level player, drawn from the city as it stands in the year shown: the
// goods routes the economy actually runs, the landmarks actually standing, and the named figures
// actually in town. Pure data and reducers; the HUD owns the state.
import { GOODS, type MusedCitySceneController } from "@/worlds/cities/engine";
import type { IconName } from "./icons";
import { shortName as shortNotable } from "./notables";
import type { StagedNotable } from "./notableStage";
import { coinName } from "./worldModel";

export interface InventoryItem {
  id: string;
  name: string;
  icon: IconName;
  qty: number;
  note: string;
  /** carried for a quest: handed over when it completes */
  quest?: string;
}

export type ObjectiveKind = "goto" | "pickup" | "deliver" | "talk" | "notable";

export interface QuestObjective {
  id: string;
  kind: ObjectiveKind;
  text: string;
  x?: number;
  z?: number;
  radius?: number;
  notableId?: string;
  /** talk objectives: conversations needed, and had */
  need?: number;
  have?: number;
  item?: InventoryItem;
  done: boolean;
}

export interface Quest {
  id: string;
  title: string;
  giver: string;
  brief: string;
  icon: IconName;
  objectives: QuestObjective[];
  reward: number;
  rewardItem?: InventoryItem;
  state: "offered" | "active" | "done";
}

export type QuestEvent =
  | { type: "position"; x: number; z: number }
  | { type: "talk"; agentIndex: number }
  | { type: "notable"; id: string };

export interface QuestStep {
  quest: Quest;
  /** objectives completed by this event */
  completed: QuestObjective[];
  finished: boolean;
}

const shortName = (name: string) => name.replace(/\s*\(.*\)$/, "");

function capitalise(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export function startingInventory(year: number): InventoryItem[] {
  const isIronAge = year < -625;
  const bread =
    year < -300
      ? { name: "Spelt cake", note: "Far, the old grain of Latium, baked on the hearth." }
      : year < 600
        ? { name: "Loaf of bread", note: "A round loaf scored into eight wedges, still warm from the pistrinum." }
        : { name: "Loaf of bread", note: "Coarse bread from a bakehouse by the river mills." };
  return [
    {
      id: "purse",
      name: isIronAge ? `Barter pouch (${coinName(year)})` : `Purse (${coinName(year)})`,
      icon: "coins",
      qty: 12,
      note: isIronAge
        ? "Salt cakes and hearth goods traded along the Tiber ford."
        : "What you earn from errands goes in here.",
    },
    {
      id: "tablet",
      name: isIronAge ? "Notched tally stick" : year < 600 ? "Wax tablet" : "Scrap of parchment",
      icon: "tablet",
      qty: 1,
      note: isIronAge
        ? "Your errands are notched onto a seasoned oak tally stick."
        : "Your errands are scratched on it. Open the quest log to read it.",
    },
    { id: "bread", icon: "bread", qty: 2, ...bread },
  ];
}

/** Fresh errands near a point. Deterministic for a given place, year and round. */
export function generateQuests(
  ctrl: MusedCitySceneController,
  year: number,
  origin: { x: number; z: number },
  notables: StagedNotable[],
  round: number
): Quest[] {
  const y = Math.round(year);
  const quests: Quest[] = [];
  const coin = coinName(y);
  const dist = (x: number, z: number) => Math.hypot(x - origin.x, z - origin.z);

  // 1. Pay a call on someone whose name will outlive them.
  const callers = notables
    .filter((n) => n.now.inRome)
    .sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z));
  const caller = callers[round % Math.max(1, callers.length)];
  if (caller) {
    const n = caller.now.notable;
    quests.push({
      id: `call-${n.id}-${y}`,
      title: `Call on ${shortNotable(n)}`,
      giver: "Word in the street",
      brief: `${caller.now.name} (${n.title}) is at ${caller.place}. ${caller.now.status.text}. Find them and pay your respects.`,
      icon: "laurel",
      objectives: [
        {
          id: "meet",
          kind: "notable",
          text: `Find ${caller.now.name} at ${caller.place} and greet them`,
          x: caller.x,
          z: caller.z,
          radius: 7,
          notableId: n.id,
          done: false,
        },
      ],
      reward: 20,
      rewardItem: {
        id: `favour-${n.id}`,
        name: `Favour of ${shortNotable(n)}`,
        icon: "seal",
        qty: 1,
        note: `${caller.now.name} knows your face now.`,
      },
      state: "offered",
    });
  }

  // 2. A porter's errand along one of the supply routes the city is running this year.
  const routes = ctrl.flows
    .filter((f) => {
      const d0 = dist(f.from.x, f.from.z);
      const run = Math.hypot(f.to.x - f.from.x, f.to.z - f.from.z);
      return d0 < 1400 && run > 90 && run < 1100;
    })
    .sort((a, b) => dist(a.from.x, a.from.z) - dist(b.from.x, b.from.z));
  const route = routes[(round * 3) % Math.max(1, routes.length)];
  if (route) {
    const good = GOODS[route.good]?.label ?? route.good;
    const fromName = shortName(route.from.name);
    const toName = shortName(route.to.name);
    const run = Math.hypot(route.to.x - route.from.x, route.to.z - route.from.z);
    const load: InventoryItem = {
      id: `load-${route.id}`,
      name: capitalise(good),
      icon: route.good === "wine" || route.good === "oil" ? "amphora" : route.good === "grain" || route.good === "flour" ? "grain" : "sack",
      qty: 1,
      note: `For ${toName}. Carried by ${route.mode === "cart" ? "cart" : "porters"}.`,
      quest: `carry-${route.id}`,
    };
    quests.push({
      id: `carry-${route.id}`,
      title: `Carry ${good}`,
      giver: fromName,
      brief: `${capitalise(toName)} are waiting on ${good} from ${fromName}. Fetch a load and carry it there (${Math.round(run)} m).`,
      icon: load.icon,
      objectives: [
        {
          id: "fetch",
          kind: "pickup",
          text: `Collect ${good} at ${fromName}`,
          x: route.from.x,
          z: route.from.z,
          radius: 18,
          item: load,
          done: false,
        },
        {
          id: "bring",
          kind: "deliver",
          text: `Bring it to ${toName}`,
          x: route.to.x,
          z: route.to.z,
          radius: 22,
          item: load,
          done: false,
        },
      ],
      reward: 8 + Math.round(run / 60),
      state: "offered",
    });
  }

  // 3. Learn the city: three standing monuments within a walk.
  const sights = ctrl.city.sites
    .filter(
      (s) =>
        y >= s.built &&
        y < s.to &&
        (s.ruin === undefined || y < s.ruin) &&
        Math.max(s.L, s.W) > 18
    )
    .map((s) => ({ s, d: dist(s.x, s.z) }))
    .filter((e) => e.d > 40 && e.d < 900)
    .sort((a, b) => a.d - b.d);
  const picks = [0, 2, 5]
    .map((k) => sights[(k + round * 2) % Math.max(1, sights.length)])
    .filter((e, i, arr) => e && arr.indexOf(e) === i);
  if (picks.length >= 2) {
    quests.push({
      id: `sights-${y}-${round}-${picks.map((p) => p.s.id).join("-")}`,
      title: "Learn the city",
      giver: "A visitor's curiosity",
      brief: `Walk to ${picks.map((p) => shortName(p.s.name)).join(", ")} and see each for yourself.`,
      icon: "column",
      objectives: picks.map((p, i) => ({
        id: `see-${i}`,
        kind: "goto" as const,
        text: `Visit ${shortName(p.s.name)}`,
        x: p.s.x,
        z: p.s.z,
        radius: Math.max(16, Math.min(60, Math.max(p.s.L, p.s.W) / 2 + 8)),
        done: false,
      })),
      reward: 6 * picks.length,
      state: "offered",
    });
  }

  // 4. Listen to the street.
  quests.push({
    id: `voices-${y}-${round}`,
    title: "The talk of the street",
    giver: "Your own ears",
    brief: "Stop three passers-by and ask what they are about today.",
    icon: "people",
    objectives: [
      {
        id: "talk",
        kind: "talk",
        text: "Talk with three residents",
        need: 3,
        have: 0,
        done: false,
      },
    ],
    reward: 9,
    rewardItem: {
      id: "gossip",
      name: "Street gossip",
      icon: "scroll",
      qty: 1,
      note: `What ${coin} cannot buy: who owes whom, and whose roof is leaking.`,
    },
    state: "offered",
  });

  return quests;
}

/** Apply something the player did to the active quest. Returns null when nothing changed. */
export function stepQuest(quest: Quest, event: QuestEvent, talked: ReadonlySet<number>): QuestStep | null {
  if (quest.state !== "active") return null;
  const index = quest.objectives.findIndex((o) => !o.done);
  if (index < 0) return null;
  const current = quest.objectives[index];
  let next: QuestObjective | null = null;
  if (event.type === "position") {
    // `goto` objectives can be done in any order; the others run in sequence
    if (current.kind === "goto") {
      const hit = quest.objectives.find(
        (o) =>
          !o.done &&
          o.kind === "goto" &&
          o.x !== undefined &&
          o.z !== undefined &&
          Math.hypot(o.x - event.x, o.z - event.z) <= (o.radius ?? 15)
      );
      if (hit) next = { ...hit, done: true };
    } else if (
      (current.kind === "pickup" || current.kind === "deliver") &&
      current.x !== undefined &&
      current.z !== undefined &&
      Math.hypot(current.x - event.x, current.z - event.z) <= (current.radius ?? 15)
    ) {
      next = { ...current, done: true };
    }
  } else if (event.type === "talk" && current.kind === "talk") {
    if (talked.has(event.agentIndex)) return null;
    const have = (current.have ?? 0) + 1;
    next = { ...current, have, done: have >= (current.need ?? 1) };
  } else if (event.type === "notable" && current.kind === "notable" && current.notableId === event.id) {
    next = { ...current, done: true };
  }
  if (!next) return null;
  const objectives = quest.objectives.map((o) => (o.id === next.id ? next : o));
  const finished = objectives.every((o) => o.done);
  return {
    quest: { ...quest, objectives, state: finished ? "done" : "active" },
    completed: next.done ? [next] : [],
    finished,
  };
}

/** The objective the waypoint should point at. */
export function currentObjective(quest: Quest | null): QuestObjective | null {
  if (!quest || quest.state !== "active") return null;
  return quest.objectives.find((o) => !o.done) ?? null;
}

export function addItem(items: InventoryItem[], item: InventoryItem, qty = item.qty): InventoryItem[] {
  const found = items.find((i) => i.id === item.id);
  if (found) return items.map((i) => (i.id === item.id ? { ...i, qty: i.qty + qty } : i));
  return [...items, { ...item, qty }];
}

export function removeItem(items: InventoryItem[], id: string): InventoryItem[] {
  return items.filter((i) => i.id !== id);
}

export function addCoins(items: InventoryItem[], amount: number): InventoryItem[] {
  return items.map((i) => (i.id === "purse" ? { ...i, qty: i.qty + amount } : i));
}

/** A line a resident might say, built only from what the simulation knows about them. */
export function residentLine(info: {
  name: string;
  occupation: string;
  activity: string;
  worry?: string;
  food?: string;
  gens?: string;
  carrying?: string | null;
}): string[] {
  const lines: string[] = [];
  lines.push(`${info.name.split(",")[0]}, ${info.occupation}. Just now: ${info.activity}.`);
  if (info.carrying) lines.push(`Carrying ${info.carrying}.`);
  if (info.worry) lines.push(`On their mind: ${info.worry}`);
  if (info.food) lines.push(`Their usual meal: ${info.food}`);
  if (info.gens) lines.push(`Of the gens ${info.gens}.`);
  return lines;
}
