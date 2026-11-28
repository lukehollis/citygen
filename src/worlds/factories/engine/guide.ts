import { definition } from "./catalog";
import { contractRequirements, placementError, starterPlot } from "./engine";
import { lang, lowerName, t } from "./i18n";
import { cargoPath } from "./navigation";
import type { FactoryNode, GameState, Scenario } from "./types";

export type GuideFocus =
  | { kind: "build"; type: string; x: number; z: number; rotation: number }
  | { kind: "route"; from: number | null; to: number | null; item: string }
  | { kind: "start" }
  | { kind: "deliver"; node: number | null }
  | {
      kind: "node";
      node: number | null;
      label: string;
      action: "buffer" | "upgrade" | "watch";
    };

export interface GuideStep {
  id: string;
  label: string;
  hint: string;
  inPanel: string;
  met: boolean;
  focus: GuideFocus;
}

export interface Guide {
  contract: number;
  steps: GuideStep[];
  current: GuideStep | null;
}

export function guideFor(
  g: GameState,
  s: Scenario,
  touch = false
): Guide | null {
  const plot = starterPlot(s);
  if (!plot || g.stage > 0) return null;
  const done = (g.sold[s.goal] || 0) > 0;
  const shops = g.nodes.filter((n) => n.type === plot.type);
  const shop = shops[0] ?? null;
  const nodeOf = (type: string) =>
    g.nodes.find((n) => n.type === type) ?? null;
  const label = (type: string) =>
    s.buildings.find((b) => b.id === type)?.label ?? type;
  const item = (id: string) => s.items[id]?.label ?? id;

  const steps: GuideStep[] = [
    {
      id: "build",
      label: t("Build the {name}", { name: plot.label }),
      hint: touch
        ? t("Tap Build, choose the {name}, then tap the marked plot.", {
            name: plot.label,
          })
        : t("Press Q (Build), choose the {name}, then click the marked plot.", {
            name: plot.label,
          }),
      inPanel: touch
        ? t("Choose the {name}, then tap the marked plot in the yard.", {
            name: plot.label,
          })
        : t("Choose the {name}, then click the marked plot in the yard.", {
            name: plot.label,
          }),
      met: done || shops.length > 0,
      focus: {
        kind: "build",
        type: plot.type,
        x: plot.x,
        z: plot.z,
        rotation: plot.rotation,
      },
    },
  ];

  const inputs = plot.inputs.filter(
    (r, i) => plot.inputs.findIndex((o) => o.item === r.item) === i
  );
  const routeHint = (from: string, to: string, cargo: string) =>
    touch
      ? t("Tap Routes. From {from}, to {to}, cargo {cargo}. Then Connect route.", {
          from,
          to,
          cargo,
        })
      : t(
          "Press C (Routes). From {from}, to {to}, cargo {cargo}. Then Connect route.",
          { from, to, cargo }
        );

  for (const r of inputs) {
    steps.push({
      id: `in-${r.item}`,
      label: t("Route {cargo}: {from} → {to}", {
        cargo: lowerName(item(r.item)),
        from: label(r.from),
        to: plot.label,
      }),
      hint: routeHint(label(r.from), plot.label, lowerName(item(r.item))),
      inPanel: t(
        "Filled in below: from {from} to {to}, carrying {cargo}. Connect the route.",
        {
          from: label(r.from),
          to: plot.label,
          cargo: lowerName(item(r.item)),
        }
      ),
      met:
        done ||
        g.links.some(
          (l) => l.item === r.item && shops.some((n) => n.id === l.to)
        ),
      focus: {
        kind: "route",
        from: nodeOf(r.from)?.id ?? null,
        to: shop?.id ?? null,
        item: r.item,
      },
    });
  }

  for (const r of plot.outputs) {
    steps.push({
      id: `out-${r.item}`,
      label: t("Route {cargo}: {from} → {to}", {
        cargo: lowerName(item(r.item)),
        from: plot.label,
        to: label(r.to),
      }),
      hint: routeHint(plot.label, label(r.to), lowerName(item(r.item))),
      inPanel: t(
        "Filled in below: from {from} to {to}, carrying {cargo}. Connect the route.",
        {
          from: plot.label,
          to: label(r.to),
          cargo: lowerName(item(r.item)),
        }
      ),
      met:
        done ||
        g.links.some(
          (l) => l.item === r.item && shops.some((n) => n.id === l.from)
        ),
      focus: {
        kind: "route",
        from: shop?.id ?? null,
        to: nodeOf(r.to)?.id ?? null,
        item: r.item,
      },
    });
  }

  const dispatch =
    g.nodes.find((n) => definition(s, n).kind === "dispatch") ?? null;
  const depot = dispatch ? definition(s, dispatch).label : t("Dispatch depot");
  const start = touch
    ? t("Tap ▶ at the bottom left to start the clock.")
    : t("Press P, or ▶ at the bottom left, to start the clock.");
  const watch = t(
    "Watch cargo move along your routes. The first {cargo} leaves from the {depot}.",
    { cargo: lowerName(item(s.goal)), depot }
  );

  steps.push(
    {
      id: "start",
      label: t("Start production"),
      hint: start,
      inPanel: start,
      met: done || (!g.paused && steps.every((st) => st.met)),
      focus: { kind: "start" },
    },
    {
      id: "deliver",
      label: t("First delivery from the {depot}", { depot }),
      hint: watch,
      inPanel: watch,
      met: done,
      focus: { kind: "deliver", node: dispatch?.id ?? null },
    }
  );
  return {
    contract: 1,
    steps,
    current: steps.find((st) => !st.met) ?? null,
  };
}

export function contractGuide(
  g: GameState,
  s: Scenario,
  touch = false
): Guide | null {
  if (
    !starterPlot(s) ||
    (g.stage !== 1 && g.stage !== 2) ||
    s.mechanic === "assembly"
  ) {
    return null;
  }
  const target = s.targets[g.stage];
  const delivered = Math.floor(g.sold[s.goal] || 0);
  const goal = goods(s);
  const dispatch =
    g.nodes.find((n) => definition(s, n).kind === "dispatch") ?? null;
  const reqs = contractRequirements(g, s);

  const deliver: GuideStep = {
    id: `c${g.stage + 1}-deliver`,
    label: t("Reach {target} deliveries", { target }),
    hint: t(
      "{delivered} / {target} delivered. Keep the line running; the contract completes when every step is done.",
      { delivered, target }
    ),
    inPanel: t("{delivered} / {target} delivered so far.", {
      delivered,
      target,
    }),
    met: delivered >= target,
    focus: { kind: "deliver", node: dispatch?.id ?? null },
  };

  let steps: GuideStep[];
  if (g.stage === 1) {
    const stores = g.nodes.filter(
      (n) => n.enabled && definition(s, n).kind === "storage"
    );
    const set = stores.find((n) => n.minBuffer >= 6);
    const store = set ?? stores[0] ?? null;
    const name = store ? definition(s, store).label : t("Warehouse");
    steps = [
      {
        id: "c2-buffer",
        label: t("Set the {name}’s safety buffer to 6", {
          name: lowerName(name),
        }),
        hint: touch
          ? t("Tap the {name}, then drag Safety buffer to 6.", {
              name: lowerName(name),
            })
          : t(
              "Click the {name} (on foot, press E at it), then drag Safety buffer to 6.",
              { name: lowerName(name) }
            ),
        inPanel: t(
          "Drag Safety buffer, below, to 6. The warehouse then keeps 6 back from dispatch."
        ),
        met: reqs[0].met || !!set,
        focus: {
          kind: "node",
          node: store?.id ?? null,
          label: t("Set the safety buffer to 6"),
          action: "buffer",
        },
      },
      {
        id: "c2-reserve",
        label: t("Build up a reserve of 6 {goods}", { goods: goal }),
        hint: t(
          "Finished cargo now gathers in the {name} until 6 are held back. When a disruption stops a supply, a reserve keeps deliveries going.",
          { name: lowerName(name) }
        ),
        inPanel: t("Watch the {goods} gather here until 6 are held back.", {
          goods: goal,
        }),
        met: reqs[0].met,
        focus: {
          kind: "node",
          node: store?.id ?? null,
          label: t("Your reserve of {goods}", { goods: goal }),
          action: "watch",
        },
      },
      deliver,
    ];
  } else {
    const baseline = s.buildings.filter((b) => b.kind === "process").length;
    const workshops = g.nodes.filter(
      (n) => n.enabled && definition(s, n).kind === "process"
    );
    const added = Math.max(
      0,
      Math.min(2, workshops.reduce((v, n) => v + n.level, 0) - baseline)
    );
    const cell = upgradeTarget(s, workshops);
    const cellName = cell ? definition(s, cell).label : t("workshop");
    const cost = cell ? definition(s, cell).cost * cell.level : 0;
    const rest = s.buildings.find((b) => b.kind === "welfare");
    const restName = rest?.label ?? t("Rest station");
    const spot = rest ? restPlot(g, s) : null;
    const station =
      g.nodes.find((n) => n.enabled && definition(s, n).kind === "welfare") ??
      null;
    steps = [
      {
        id: "c3-capacity",
        label: t("Add 2 workshop capacity ({added} / 2)", { added }),
        hint: touch
          ? t(
              "Tap the {name}, then Upgrade ({cost} credits). Each upgrade, or each new workshop, adds 1.",
              { name: cellName, cost }
            )
          : t(
              "Click the {name} (on foot, press E at it), then Upgrade ({cost} credits). Each upgrade, or each new workshop, adds 1.",
              { name: cellName, cost }
            ),
        inPanel: t(
          "Press Upgrade ({cost} credits). Each upgrade adds 1 capacity; you need 2.",
          { cost }
        ),
        met: reqs[0].met,
        focus: {
          kind: "node",
          node: cell?.id ?? null,
          label: t("Upgrade the {name}", { name: cellName }),
          action: "upgrade",
        },
      },
      {
        id: "c3-rest",
        label: t("Build a {name}", { name: lowerName(restName) }),
        hint: touch
          ? t("Tap Build, choose the {name}, then tap the marked plot.", {
              name: restName,
            })
          : t("Press Q (Build), choose the {name}, then click the marked plot.", {
              name: restName,
            }),
        inPanel: touch
          ? t("Choose the {name}, then tap the marked plot in the yard.", {
              name: restName,
            })
          : t("Choose the {name}, then click the marked plot in the yard.", {
              name: restName,
            }),
        met: reqs[1].met,
        focus: spot
          ? { kind: "build", type: rest!.id, x: spot.x, z: spot.z, rotation: 0 }
          : { kind: "node", node: null, label: "", action: "watch" },
      },
      {
        id: "c3-welfare",
        label: t("Keep crew welfare at 80% or more"),
        hint: t(
          "Welfare is {welfare}%. It falls when the yard has more crew than its rest stations support; each station supports 12 more.",
          { welfare: Math.floor(g.welfare) }
        ),
        inPanel: t("Welfare is {welfare}%.", {
          welfare: Math.floor(g.welfare),
        }),
        met: reqs[2].met,
        focus: {
          kind: "node",
          node: station?.id ?? null,
          label: t("Rest keeps crews working"),
          action: "watch",
        },
      },
      deliver,
    ];
  }
  return {
    contract: g.stage + 1,
    steps,
    current: steps.find((st) => !st.met) ?? null,
  };
}

function upgradeTarget(s: Scenario, workshops: FactoryNode[]) {
  const final = (n: FactoryNode) =>
    s.recipes.find((r) => r.id === definition(s, n).recipe)?.outputs[s.goal]
      ? 0
      : 1;
  return (
    workshops
      .filter((n) => n.level < 3)
      .sort((a, b) => a.level - b.level || final(a) - final(b) || a.id - b.id)[0] ??
    null
  );
}

const REST_PLOTS: [number, number][] = [
  [20, 45],
  [-20, 45],
  [34, 42],
  [-34, 42],
  [8, 42],
  [-8, 40],
  [46, 34],
  [-46, 34],
];

const restPlots = new WeakMap<
  GameState,
  { topology: string; spot: { x: number; z: number } | null }
>();

export function restPlot(g: GameState, s: Scenario) {
  const topology = g.nodes
    .map((n) => `${n.id}:${n.x}:${n.z}:${n.rotation}`)
    .join("|");
  const known = restPlots.get(g);
  if (known?.topology === topology) return known.spot;
  const rest = s.buildings.find((b) => b.kind === "welfare");
  let spot: { x: number; z: number } | null = null;
  if (rest) {
    for (const [x, z] of REST_PLOTS) {
      if (
        placementError({ ...g, credits: Infinity, stage: 3 }, s, rest.id, x, z)
      )
        continue;
      const sample = g.nodes[0] ?? {
        id: -1,
        type: rest.id,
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
        status: "Ready",
        minBuffer: 0,
      };
      const trial: GameState = {
        ...g,
        nodes: [
          ...g.nodes,
          { ...sample, id: -1, type: rest.id, x, z, rotation: 0 },
        ],
      };
      const clear = g.links.every((l) => {
        const a = trial.nodes.find((n) => n.id === l.from);
        const b = trial.nodes.find((n) => n.id === l.to);
        return !a || !b || cargoPath(trial, s, a, b).clear;
      });
      if (clear) {
        spot = { x, z };
        break;
      }
    }
  }
  restPlots.set(g, { topology, spot });
  return spot;
}

export const plural = (label: string): string =>
  lang() !== "en" || /s$/.test(label) ? label : `${label}s`;

export const goods = (s: Scenario): string =>
  plural(lowerName(s.items[s.goal].label).replace(/^delivered /, ""));

export function guideTarget(
  g: GameState,
  s: Scenario,
  focus: GuideFocus
): { x: number; z: number; label: string } | null {
  const at = (id: number | null) => {
    const n = id === null ? null : g.nodes.find((node) => node.id === id);
    return n ? { x: n.x, z: n.z, label: definition(s, n).label } : null;
  };
  if (focus.kind === "build") {
    return {
      x: focus.x,
      z: focus.z,
      label: t("{name} plot", {
        name:
          s.buildings.find((b) => b.id === focus.type)?.label ?? t("Workshop"),
      }),
    };
  }
  if (focus.kind === "route") return at(focus.from) ?? at(focus.to);
  if (focus.kind === "deliver" || focus.kind === "node") return at(focus.node);
  return null;
}
