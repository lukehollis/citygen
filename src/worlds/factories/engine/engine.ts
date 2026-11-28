import { definition } from "./catalog";
import { mark, t } from "./i18n";
import { cargoPath } from "./navigation";
import { better, scoreContract } from "./report";
import { siteObstacles } from "./site";
import type {
  DisruptionChoice,
  FactoryNode,
  GameState,
  Link,
  Scenario,
  Stock,
} from "./types";

export const STEP = 0.1;

export const sum = (s: Stock): number =>
  Object.values(s).reduce((a, b) => a + b, 0);

const has = (s: Stock, need: Stock): boolean =>
  Object.entries(need).every(([k, v]) => (s[k] || 0) >= v);

const add = (s: Stock, more: Stock, f = 1): void => {
  for (const [k, v] of Object.entries(more)) {
    s[k] = Math.max(0, (s[k] || 0) + v * f);
  }
};

export function notice(g: GameState, text: string): void {
  g.notices.push({ at: g.tick, text });
  if (g.notices.length > 20) g.notices.shift();
}

const freshNode = (
  id: number,
  type: string,
  x: number,
  z: number
): FactoryNode => ({
  id,
  type,
  x,
  z,
  rotation: 0,
  level: 1,
  stock: {},
  progress: 0,
  job: null,
  enabled: true,
  wear: 0,
  produced: 0,
  status: mark("Ready"),
  minBuffer: 0,
});

export function createGame(
  s: Scenario,
  options?: { completeStarter?: boolean }
): GameState {
  const g: GameState = {
    version: 1,
    finds: [],
    scenario: s.id,
    tick: 0,
    credits: s.startingCredits || 1800,
    inventory: {},
    nodes: [],
    links: [],
    nextId: 1,
    sold: {},
    spoiled: 0,
    rejected: 0,
    stage: 0,
    paused: !!s.startEmpty,
    speed: 1,
    welfare: 100,
    eventUntil: 0,
    eventIndex: 0,
    nextEvent: 150,
    notices: [],
    history: [],
    player: { x: 8, z: 30, yaw: 0, pitch: 0 },
    completed: false,
    introSeen: false,
    beats: [],
    contract: { start: 0, spoiled: 0, rejected: 0, welfare: 100 },
    reports: [],
  };
  if (s.startEmpty) {
    notice(
      g,
      t(
        "Your new yard is paused. Build receiving stations, production workshops, a warehouse and dispatch, then connect cargo routes and start production."
      )
    );
    return g;
  }
  installLine(g, s);
  const plot = options?.completeStarter ? null : starterPlot(s);
  if (plot) {
    // The featured yard opens one workshop short and paused: building and connecting it is the first job.
    const gap = g.nodes.find((n) => n.type === plot.type)!;
    g.nodes = g.nodes.filter((n) => n !== gap);
    g.links = g.links.filter((l) => l.from !== gap.id && l.to !== gap.id);
    g.paused = true;
    g.player = starterSpawn(plot);
    notice(
      g,
      t(
        "Your yard is paused and one workshop short. Build the {name} on the marked plot, connect its routes, then start production.",
        { name: plot.label }
      )
    );
    return g;
  }
  notice(
    g,
    t(
      "Starter line connected. Walk the yard, inspect the workshops, then expand and build reserves."
    )
  );
  return g;
}

/** A complete small line: every source and production workshop, power if needed, a store and
 * dispatch, connected. Expansion and buffering make it resilient and profitable. */
function installLine(g: GameState, s: Scenario): void {
  const types = s.buildings.filter((b) =>
    ["source", "process"].includes(b.kind)
  );
  types.forEach((d) => {
    const isSource = d.kind === "source";
    const j = types.filter((b) => b.kind === d.kind).indexOf(d);
    g.nodes.push(
      freshNode(
        g.nextId++,
        d.id,
        (isSource ? -48 : -34) + j * 14,
        isSource ? 18 : 0
      )
    );
  });
  if (s.recipes.some((r) => r.energy > 0)) {
    g.nodes.push(freshNode(g.nextId++, "power", -34, 36));
  }
  const store = freshNode(g.nextId++, "store", 36, 18);
  g.nodes.push(store);
  const dispatch = freshNode(g.nextId++, "dispatch", 36, 0);
  g.nodes.push(dispatch);

  // Auto-connect only the starter. New construction must be routed explicitly by the player.
  for (const n of g.nodes) {
    const d = definition(s, n);
    if (d.kind !== "process") continue;
    const r = s.recipes.find((rec) => rec.id === d.recipe)!;
    for (const item of Object.keys(r.inputs)) {
      const sources = g.nodes.filter((o) => {
        const od = definition(s, o);
        return (
          od.item === item ||
          s.recipes.find((rec) => rec.id === od.recipe)?.outputs[item]
        );
      });
      for (const src of sources) g.links.push(makeLink(g, src.id, n.id, item));
    }
  }
  const last = g.nodes.find(
    (n) =>
      s.recipes.find((r) => r.id === definition(s, n).recipe)?.outputs[s.goal]
  )!;
  g.links.push(
    makeLink(g, last.id, store.id, s.goal),
    makeLink(g, store.id, dispatch.id, s.goal)
  );
}

export interface StarterPlot {
  type: string;
  label: string;
  x: number;
  z: number;
  rotation: number;
  /** The routes the complete line gives this workshop, by building type. */
  inputs: { item: string; from: string }[];
  outputs: { item: string; to: string }[];
}

const plots = new WeakMap<Scenario, StarterPlot | null>();

/** Where a featured world's missing workshop stands in the complete line, and the routes it needs. */
export function starterPlot(s: Scenario): StarterPlot | null {
  if (!s.starter || s.startEmpty) return null;
  if (plots.has(s)) return plots.get(s)!;
  const full = { nodes: [], links: [], nextId: 1 } as unknown as GameState;
  installLine(full, s);
  const n = full.nodes.find((node) => node.type === s.starter!.workshop);
  const typeOf = (id: number) => full.nodes.find((o) => o.id === id)!.type;
  const plot = n
    ? {
        type: n.type,
        label: definition(s, n).label,
        x: n.x,
        z: n.z,
        rotation: n.rotation,
        inputs: full.links
          .filter((l) => l.to === n.id)
          .map((l) => ({ item: l.item, from: typeOf(l.from) })),
        outputs: full.links
          .filter((l) => l.from === n.id)
          .map((l) => ({ item: l.item, to: typeOf(l.to) })),
      }
    : null;
  plots.set(s, plot);
  return plot;
}

/** Stand between the receiving row and the empty plot, the crosshair on its centre. */
export function starterSpawn(plot: { x: number; z: number }) {
  return { x: plot.x, z: plot.z + 11, yaw: 0, pitch: -Math.atan2(1.75, 11) };
}

function makeLink(g: GameState, from: number, to: number, item: string): Link {
  return {
    id: g.nextId++,
    from,
    to,
    item,
    level: 1,
    packets: [],
    progress: 0,
    moved: 0,
    enabled: true,
  };
}

export function placementError(
  g: GameState,
  s: Scenario,
  type: string,
  x: number,
  z: number,
  rotation = 0
): string | null {
  const d = s.buildings.find((b) => b.id === type);
  if (!d) return mark("Unknown building.");
  if (!Number.isFinite(x) || !Number.isFinite(z))
    return mark("Choose a position in the yard.");
  if (Math.abs(x) > 62 || z < -20 || z > 58)
    return mark("Build inside the work yard.");
  if (g.nodes.length >= 120)
    return mark("The yard has reached its 120-building capacity.");
  if ((d.unlock || 0) > g.stage)
    return mark("Complete the first delivery contract to unlock this.");
  if (g.credits < d.cost) return mark("Insufficient operating credits.");
  const size = rotation % 2 ? [d.size[1], d.size[0]] : d.size;
  for (const o of siteObstacles) {
    if (
      Math.abs(x - o.x) < (size[0] + o.w) / 2 &&
      Math.abs(z - o.z) < (size[1] + o.d) / 2
    ) {
      return mark("This ground belongs to a rest garden.");
    }
  }
  for (const n of g.nodes) {
    const nd = definition(s, n);
    const ns = n.rotation % 2 ? [nd.size[1], nd.size[0]] : nd.size;
    if (
      Math.abs(x - n.x) < (size[0] + ns[0]) / 2 + 1 &&
      Math.abs(z - n.z) < (size[1] + ns[1]) / 2 + 1
    ) {
      return mark("Footprint overlaps an existing building.");
    }
  }
  return null;
}

export function build(
  g: GameState,
  s: Scenario,
  type: string,
  x: number,
  z: number,
  rotation = 0
): string | null {
  const err = placementError(g, s, type, x, z, rotation);
  if (err) return err;
  const d = s.buildings.find((b) => b.id === type)!;
  g.credits -= d.cost;
  g.nodes.push({
    id: g.nextId++,
    type,
    x,
    z,
    rotation,
    level: 1,
    stock: {},
    progress: 0,
    job: null,
    enabled: true,
    wear: 0,
    produced: 0,
    status: mark("Ready"),
    minBuffer: 0,
  });
  notice(
    g,
    t("{name} built. Connect input and output routes.", { name: d.label })
  );
  return null;
}

export function connect(
  g: GameState,
  s: Scenario,
  from: number,
  to: number,
  item: string
): string | null {
  const a = g.nodes.find((n) => n.id === from);
  const b = g.nodes.find((n) => n.id === to);
  if (!a || !b || a === b || !Object.prototype.hasOwnProperty.call(s.items, item))
    return mark("Choose two different buildings and a cargo.");
  if (g.links.length >= 300)
    return mark("The yard has reached its 300-route capacity.");
  if (g.links.some((l) => l.from === from && l.to === to && l.item === item))
    return mark("This cargo route already exists.");
  const bd = definition(s, b);
  const br = s.recipes.find((r) => r.id === bd.recipe);
  if (bd.kind === "source" || ["power", "welfare"].includes(bd.kind))
    return mark("This building does not receive cargo.");
  if (bd.kind === "process" && !br?.inputs[item])
    return mark("The destination recipe does not use this cargo.");
  if (bd.kind === "dispatch" && item !== s.goal)
    return mark("Dispatch accepts the final product only.");
  if (!cargoPath(g, s, a, b).clear)
    return mark("No clear cargo path. Leave access to the loading aprons.");
  const cost = routeCost(a, b);
  if (g.credits < cost) return mark("Insufficient credits for this route.");
  g.credits -= cost;
  g.links.push(makeLink(g, from, to, item));
  notice(g, t("{cargo} route connected.", { cargo: s.items[item].label }));
  return null;
}

export function routeCost(a: FactoryNode, b: FactoryNode): number {
  return Math.ceil(12 + Math.hypot(a.x - b.x, a.z - b.z) * 0.6);
}

export function removeLink(g: GameState, id: number): void {
  const l = g.links.find((link) => link.id === id);
  if (!l) return;
  // Every in-flight unit is returned before a route is dismantled.
  const src = g.nodes.find((n) => n.id === l.from);
  for (const p of l.packets) {
    add(src?.stock || g.inventory, { [p.item]: p.amount });
  }
  g.links = g.links.filter((x) => x.id !== id);
  g.credits += 10;
}

export function dismantle(g: GameState, s: Scenario, id: number): void {
  const n = g.nodes.find((node) => node.id === id);
  if (!n) return;
  for (const l of [...g.links]) {
    if (l.from === id || l.to === id) removeLink(g, l.id);
  }
  // Refund reserved work-in-progress inputs as well as all stored cargo.
  if (n.job) {
    const r = s.recipes.find((rec) => rec.id === n.job);
    if (r) add(n.stock, r.inputs);
  }
  add(g.inventory, n.stock);
  g.credits += Math.floor(definition(s, n).cost * 0.75);
  g.nodes = g.nodes.filter((x) => x.id !== id);
  notice(
    g,
    t("Building dismantled. Stored and reserved cargo returned to your inventory.")
  );
}

export function upgrade(g: GameState, s: Scenario, id: number): string | null {
  const n = g.nodes.find((node) => node.id === id);
  if (!n) return mark("Building not found.");
  if (n.level >= 3) return mark("Maximum upgrade reached.");
  const cost = definition(s, n).cost * n.level;
  if (g.credits < cost) return mark("Insufficient credits.");
  g.credits -= cost;
  n.level++;
  return null;
}

export function upgradeRoute(g: GameState, id: number): string | null {
  const l = g.links.find((link) => link.id === id);
  if (!l) return mark("Route not found.");
  if (l.level >= 3) return mark("Maximum upgrade reached.");
  const cost = 45 * l.level;
  if (g.credits < cost) return mark("Insufficient credits.");
  g.credits -= cost;
  l.level++;
  return null;
}

export function repair(g: GameState, id: number): string | null {
  const n = g.nodes.find((node) => node.id === id);
  if (!n) return mark("Building not found.");
  const cost = Math.ceil(n.wear / 3);
  if (g.credits < cost) return mark("Insufficient credits.");
  g.credits -= cost;
  n.wear = 0;
  return null;
}

export function transfer(
  g: GameState,
  s: Scenario,
  id: number,
  item: string,
  amount: number,
  take: boolean
): string | null {
  const n = g.nodes.find((node) => node.id === id);
  if (
    !n ||
    !Object.prototype.hasOwnProperty.call(s.items, item) ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return mark("Choose a valid cargo quantity.");
  }
  const from = take ? n.stock : g.inventory;
  const to = take ? g.inventory : n.stock;
  if ((from[item] || 0) < amount) return mark("Not enough cargo.");
  if (!take) {
    const d = definition(s, n);
    if (
      sum(n.stock) +
        amount +
        g.links
          .filter((l) => l.to === id)
          .flatMap((l) => l.packets)
          .reduce((q, p) => q + p.amount, 0) >
      d.capacity * n.level
    ) {
      return mark("The destination buffer is full.");
    }
  }
  add(from, { [item]: amount }, -1);
  add(to, { [item]: amount });
  return null;
}

/** While a disruption pauses a source, the player can wait it out (the default) or pay for an
 * alternative supply: the source keeps receiving, at this multiple of its usual supply cost, until
 * the disruption ends. One answer per disruption. */
export const ALTERNATIVE_SUPPLY_COST = 3;

export function disruptionActive(g: GameState): boolean {
  return g.tick < g.eventUntil;
}

/** Featured worlds answer their disruptions; withheld worlds and custom yards keep the old event. */
export function answerable(s: Scenario): boolean {
  return !!s.event.alternative && !!s.event.source && !s.startEmpty;
}

export function disruptionChoice(g: GameState): DisruptionChoice | null {
  return g.disruption?.index === g.eventIndex ? g.disruption.choice : null;
}

export function chooseDisruption(
  g: GameState,
  s: Scenario,
  choice: DisruptionChoice
): string | null {
  if (!answerable(s) || !disruptionActive(g) || !g.eventIndex)
    return mark("There is no disruption to answer.");
  if (choice !== "wait" && choice !== "alternative")
    return mark("Choose to wait or to pay for another supply.");
  if (disruptionChoice(g))
    return mark("You have already answered this disruption.");
  g.disruption = { index: g.eventIndex, choice };
  const source = s.buildings.find((b) => b.id === s.event.source);
  notice(
    g,
    choice === "alternative"
      ? t(
          "Alternative supply arranged: the {name} keeps receiving at {times}× the usual cost until the disruption ends.",
          {
            name: source?.label ?? t("source"),
            times: ALTERNATIVE_SUPPLY_COST,
          }
        )
      : t(
          "Waiting it out: the line runs on its reserves until the disruption ends."
        )
  );
  return null;
}

/** The most a chosen alternative supply could add to costs over the rest of the disruption. */
export function alternativeCostEstimate(g: GameState, s: Scenario): number {
  const d = s.buildings.find((b) => b.id === s.event.source);
  if (!d || d.kind !== "source") return 0;
  const left = Math.max(0, g.eventUntil - g.tick);
  return g.nodes
    .filter((n) => n.type === d.id && n.enabled)
    .reduce(
      (v, n) =>
        v +
        Math.ceil((left * n.level) / (d.interval || 3)) *
          2 *
          (d.supplyCost || 0) *
          (ALTERNATIVE_SUPPLY_COST - 1),
      0
    );
}

export function step(g: GameState, s: Scenario, dt = STEP): void {
  if (g.paused) return;
  if (!Number.isFinite(dt) || dt <= 0 || dt > 0.5) {
    throw new Error("Step must be at most 0.5 seconds");
  }
  // A save from before report cards times its current contract from here.
  g.contract ??= {
    start: g.tick,
    spoiled: g.spoiled,
    rejected: g.rejected,
    welfare: g.welfare,
    resumed: true,
  };
  g.tick += dt;
  const active = g.nodes.filter((n) => n.enabled);
  const power = active.reduce(
    (a, n) => a + (definition(s, n).power || 0) * n.level,
    0
  );
  const demand = active.reduce(
    (a, n) =>
      a +
      (s.recipes.find((r) => r.id === definition(s, n).recipe)?.energy || 0) *
        n.level,
    0
  );
  const powerRatio = demand ? Math.min(1, power / demand) : 1;
  const crews = active.reduce(
    (a, n) => a + definition(s, n).workers * n.level,
    0
  );
  const stations = active.filter(
    (n) => definition(s, n).kind === "welfare"
  ).length;
  const welfareTarget = Math.max(
    30,
    100 - Math.max(0, crews - 18 - stations * 12) * 2
  );
  g.welfare += (welfareTarget - g.welfare) * dt * 0.02;
  g.contract.welfare = Math.min(g.contract.welfare, g.welfare);
  const speed = g.welfare < 60 ? 0.6 : 1;

  if (g.tick >= g.nextEvent) {
    g.eventUntil = g.tick + 35;
    g.nextEvent = g.tick + 180;
    g.eventIndex++;
    notice(g, s.event.title + ": " + s.event.detail);
  }

  const event = g.tick < g.eventUntil;
  const alternative =
    event && answerable(s) && disruptionChoice(g) === "alternative";
  // Waiting it out in a featured world: nothing arrives at the disrupted source and nothing leaves
  // it, so the line runs on what workshops and the warehouse have stored.
  const held = event && answerable(s) && !alternative ? s.event.source : null;

  // Transport arrivals reserve destination capacity, including all in-flight deliveries.
  for (const l of g.links) {
    const a = g.nodes.find((n) => n.id === l.from);
    const b = g.nodes.find((n) => n.id === l.to);
    if (!a || !b) continue;
    for (const p of l.packets) {
      p.remaining -= dt;
      if (p.remaining <= 0) {
        add(b.stock, { [p.item]: p.amount });
        l.moved += p.amount;
      }
    }
    l.packets = l.packets.filter((p) => p.remaining > 0);
    if (!l.enabled || !a.enabled || !b.enabled || a.type === held) continue;
    l.progress += dt * l.level * speed;
    if (l.progress >= 1.8) {
      l.progress -= 1.8;
      const reserved = g.links
        .filter((x) => x.to === b.id)
        .reduce((v, x) => v + x.packets.reduce((q, p) => q + p.amount, 0), 0);
      const r = s.recipes.find((rec) => rec.id === definition(s, b).recipe);
      const use = r?.inputs[l.item] || 1;
      // Pull production in the Toyota scenario: replenish only one cycle's input plus player-set safety stock.
      const pull = r
        ? Math.max(
            0,
            use * ((s.mechanic === "assembly" ? 1 : 3) + b.minBuffer) -
              ((b.stock[l.item] || 0) +
                g.links
                  .filter((x) => x.to === b.id)
                  .flatMap((x) => x.packets)
                  .filter((p) => p.item === l.item)
                  .reduce((v, p) => v + p.amount, 0))
          )
        : Infinity;
      const space =
        definition(s, b).capacity * b.level - sum(b.stock) - reserved;
      const amount = Math.min(
        2 * l.level,
        Math.max(0, (a.stock[l.item] || 0) - a.minBuffer),
        Math.max(0, space),
        pull
      );
      if (
        s.mechanic === "canal" &&
        g.links.reduce((v, x) => v + x.packets.length, 0) >= 4
      ) {
        continue;
      }
      if (amount > 0) {
        const path = cargoPath(g, s, a, b);
        if (!path.clear) continue;
        a.stock[l.item] -= amount;
        const duration = Math.max(
          1,
          path.length / (s.mechanic === "caravan" ? 3 : 6)
        );
        l.packets.push({ item: l.item, amount, duration, remaining: duration });
      }
    }
  }

  for (const n of g.nodes) {
    const d = definition(s, n);
    const cap = d.capacity * n.level;
    if (!n.enabled) {
      n.status = mark("Paused");
      continue;
    }
    if (d.kind === "source") {
      const disrupted = event && d.id === s.event.source;
      if (disrupted && !alternative) {
        n.status = mark("Supply delayed");
        continue;
      }
      n.progress += dt * speed * n.level;
      if (n.progress >= (d.interval || 3)) {
        if (sum(n.stock) + 2 <= cap && g.credits > 0) {
          n.progress -= d.interval || 3;
          add(n.stock, { [d.item!]: 2 });
          g.credits -=
            (d.supplyCost || 0) *
            2 *
            (disrupted ? ALTERNATIVE_SUPPLY_COST : 1);
          n.produced += 2;
          n.status = disrupted
            ? mark("Alternative supply")
            : mark("Receiving");
        } else {
          n.progress = Math.min(n.progress, d.interval || 3);
          n.status =
            g.credits <= 0 ? mark("Awaiting funds") : mark("Output full");
        }
      }
    } else if (d.kind === "process") {
      const r = s.recipes.find((rec) => rec.id === d.recipe)!;
      if (n.wear >= 100) {
        n.status = mark("Needs maintenance");
        continue;
      }
      if (r.energy && powerRatio === 0) {
        n.status = mark("No site power");
        continue;
      }
      if (!n.job) {
        if (has(n.stock, r.inputs)) {
          add(n.stock, r.inputs, -1);
          n.job = r.id;
          n.progress = 0;
        } else {
          n.status = mark("Missing inputs");
          continue;
        }
      }
      n.progress += dt * n.level * speed * (r.energy ? powerRatio : 1);
      n.status =
        r.energy && powerRatio < 1
          ? mark("Power constrained")
          : mark("Producing");
      n.wear = Math.min(100, n.wear + dt * (g.welfare < 60 ? 0.07 : 0.012));
      if (n.progress >= r.seconds) {
        const reserved = g.links
          .filter((l) => l.to === n.id)
          .flatMap((l) => l.packets)
          .reduce((a, p) => a + p.amount, 0);
        if (sum(n.stock) + sum(r.outputs) + reserved > cap) {
          n.status = mark("Output full");
          continue;
        }
        const quality = s.mechanic === "quality" && n.wear > 65;
        if (quality) {
          g.rejected += sum(r.outputs);
          notice(
            g,
            t("{name} rejected a worn-tool batch. Repair to restore quality.", {
              name: d.label,
            })
          );
        } else {
          add(n.stock, r.outputs);
          n.produced += sum(r.outputs);
        }
        n.job = null;
        n.progress = 0;
      }
    } else if (d.kind === "dispatch") {
      n.progress += dt * n.level;
      const interval = 2.5;
      if (n.progress >= interval) {
        n.progress -= interval;
        const amount = Math.min(n.stock[s.goal] || 0, 2 * n.level);
        if (amount && !g.sold[s.goal]) {
          notice(
            g,
            t(
              "The first delivery has left the dispatch depot. Keep the line running to fulfil contract 1."
            )
          );
        }
        if (amount) {
          n.stock[s.goal] -= amount;
          add(g.sold, { [s.goal]: amount });
          g.credits += amount * s.items[s.goal].price;
          n.status = mark("Delivering");
        } else {
          n.status = mark("Awaiting final product");
        }
      }
    } else {
      n.status =
        d.kind === "power"
          ? mark("Supplying site power")
          : d.kind === "welfare"
            ? mark("Supporting crews")
            : mark("Storing cargo");
    }

    for (const [item, q] of Object.entries(n.stock)) {
      const life = s.items[item]?.shelfLife;
      if (life && q > 0) {
        const loss = Math.min(q, ((q * dt) / life) * 0.08);
        n.stock[item] -= loss;
        g.spoiled += loss;
      }
    }
  }

  g.credits -= crews * dt * 0.006;
  const delivered = g.sold[s.goal] || 0;

  while (
    g.stage < 3 &&
    delivered >= s.targets[g.stage] &&
    contractRequirements(g, s).every((r) => r.met)
  ) {
    g.stage++;
    g.credits += 300 * g.stage;
    const c = g.contract;
    const report = scoreContract(s, g.stage, {
      seconds: g.tick - c.start,
      welfare: c.welfare,
      lost: g.spoiled - c.spoiled + (g.rejected - c.rejected),
      resumed: c.resumed,
    });
    g.lastReport = report;
    g.reports = [
      ...(g.reports ?? []).filter((r) => r.stage !== report.stage),
      better(
        g.reports?.find((r) => r.stage === report.stage),
        report
      ),
    ].sort((a, b) => a.stage - b.stage);
    g.contract = {
      start: g.tick,
      spoiled: g.spoiled,
      rejected: g.rejected,
      welfare: g.welfare,
    };
    notice(
      g,
      g.stage === 1 && s.recipes.some((r) => r.energy > 0)
        ? t(
            "Contract {stage} fulfilled. +{credits} credits; additional power plants unlocked.",
            { stage: g.stage, credits: 300 * g.stage }
          )
        : t("Contract {stage} fulfilled. +{credits} credits.", {
            stage: g.stage,
            credits: 300 * g.stage,
          })
    );
  }

  if (g.stage === 3 && !g.completed) {
    g.completed = true;
    notice(
      g,
      t(
        "All three contracts fulfilled. Continue in free play or start another historical supply chain."
      )
    );
  }

  if (Math.floor(g.tick / 10) > Math.floor((g.tick - dt) / 10)) {
    g.history.push({
      at: Math.floor(g.tick),
      delivered,
      credits: Math.round(g.credits),
    });
    if (g.history.length > 180) g.history.shift();
  }
}

export function totalCargo(g: GameState): Stock {
  const out: Stock = {};
  add(out, g.inventory);
  add(out, g.sold);
  for (const n of g.nodes) add(out, n.stock);
  for (const l of g.links) {
    for (const p of l.packets) add(out, { [p.item]: p.amount });
  }
  return out;
}

export function contractRequirements(
  g: GameState,
  s: Scenario,
  stage = g.stage
): { label: string; met: boolean }[] {
  if (stage === 0 || stage === 3) return [];
  if (stage === 1) {
    if (s.mechanic === "assembly") {
      return [
        {
          label: mark("Set an input safety buffer on an assembly cell"),
          met: g.nodes.some(
            (n) =>
              definition(s, n).kind === "process" &&
              n.minBuffer >= 1 &&
              n.enabled
          ),
        },
      ];
    }
    return [
      {
        label: mark("Reserve 6 finished goods in a warehouse"),
        met: g.nodes.some(
          (n) =>
            definition(s, n).kind === "storage" &&
            n.minBuffer >= 6 &&
            (n.stock[s.goal] || 0) >= 6 &&
            n.enabled
        ),
      },
    ];
  }
  const baseline = s.buildings.filter((b) => b.kind === "process").length;
  return [
    {
      label: mark("Add 2 workshop capacity through construction or upgrades"),
      met:
        g.nodes
          .filter((n) => n.enabled && definition(s, n).kind === "process")
          .reduce((v, n) => v + n.level, 0) >=
        baseline + 2,
    },
    {
      label: mark("Build a crew rest or provision station"),
      met: g.nodes.some(
        (n) => n.enabled && definition(s, n).kind === "welfare"
      ),
    },
    { label: mark("Keep crew welfare above 80%"), met: g.welfare >= 80 },
  ];
}
