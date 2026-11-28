import { measured } from "./art";
import { definition } from "./catalog";
import {
  landscapeBuildings,
  riverBanks,
  sceneryClear,
  settingId,
} from "./landscape";
import { cargoPath } from "./navigation";
import { detailFits, scenicDetails } from "./scenicDetails";
import { siteObstacles } from "./site";
import type { FactoryNode, GameState, Scenario } from "./types";

export interface Dress {
  asset: string;
  x: number;
  z: number;
  rotation: number;
  scale: number;
}

export interface FieldBed {
  x: number;
  z: number;
  w: number;
  d: number;
  rotation: number;
  tone: "soil" | "green" | "ripe";
}

export interface Animal {
  asset: string;
  x: number;
  z: number;
  rotation: number;
  clip: "Idle" | "Eat" | "Walk";
  to?: [number, number];
  phase: number;
}

const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const hash = (x: number, z: number): number => {
  const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return h - Math.floor(h);
};

const GOODS: Record<string, [string, number][]> = {
  stone: [
    ["cozy-limestone", 0.9],
    ["empire-rubble", 0.6],
  ],
  block: [
    ["cozy-limestone", 0.8],
    ["cozy-limestone", 0.65],
  ],
  placed: [["cozy-limestone", 0.75]],
  grain: [
    ["empire-sacks", 0.8],
    ["empire-sack", 1.1],
    ["empire-basket-set4", 0.8],
  ],
  fuel: [
    ["cozy-log-stack", 0.6],
    ["empire-straw-bundle", 0.9],
  ],
  timber: [
    ["cozy-log-stack", 0.7],
    ["cozy-log-stack", 0.55],
  ],
  water: [
    ["cozy-pots", 0.7],
    ["empire-bowl", 0.8],
  ],
  beer: [
    ["cozy-pots", 0.65],
    ["cozy-pots", 0.55],
  ],
  bread: [
    ["cozy-bread", 0.7],
    ["empire-basket-set2", 0.7],
  ],
  tea: [
    ["crate", 0.6],
    ["empire-sack-upright", 0.9],
  ],
  chest: [
    ["crate", 0.55],
    ["crate", 0.6],
  ],
  cargo: [
    ["crate", 0.65],
    ["crate", 0.55],
  ],
  thread: [
    ["empire-basket-set2", 0.8],
    ["empire-basket", 0.9],
  ],
  cloth: [
    ["empire-rug-stack", 0.9],
    ["empire-rug-folded", 1],
  ],
  spice: [
    ["empire-sacks2", 0.8],
    ["empire-basket", 0.9],
  ],
  caravan: [
    ["empire-sacks2", 0.85],
    ["empire-rug-stack", 0.85],
  ],
  clay: [
    ["empire-sacks", 0.8],
    ["empire-sack", 1],
  ],
  pigment: [
    ["empire-bowl", 0.9],
    ["cozy-pots", 0.55],
  ],
  lacquer: [
    ["cozy-pots", 0.6],
    ["empire-bowl", 0.8],
  ],
  formed: [
    ["qin-figure", 0.7],
    ["qin-figure", 0.7],
  ],
  fired: [
    ["qin-figure", 0.7],
    ["qin-figure", 0.7],
  ],
  warrior: [
    ["qin-painted-figure", 0.7],
    ["qin-painted-figure", 0.7],
  ],
};

const ACCENTS: Record<string, [string, number][]> = {
  giza: [
    ["empire-straw-bundle", 0.9],
    ["cozy-pots", 0.6],
    ["empire-basket", 0.85],
    ["empire-bowl", 0.8],
  ],
  eic: [
    ["barrel", 0.65],
    ["crate", 0.55],
    ["empire-sack", 1],
    ["empire-straw-bundle", 0.9],
  ],
  silk: [
    ["empire-rug-folded", 1],
    ["cozy-pots", 0.6],
    ["empire-basket", 0.9],
    ["empire-sack-upright", 0.9],
  ],
  qin: [
    ["cozy-log-stack", 0.5],
    ["empire-basket", 0.9],
    ["cozy-pots", 0.6],
    ["empire-straw-bundle", 0.9],
  ],
};

const accentsFor = (s: Scenario) => ACCENTS[settingId(s)] ?? ACCENTS.eic;

function local(n: FactoryNode, lx: number, lz: number): [number, number] {
  const a = (n.rotation * Math.PI) / 2;
  return [
    n.x + lx * Math.cos(a) + lz * Math.sin(a),
    n.z - lx * Math.sin(a) + lz * Math.cos(a),
  ];
}

const footprint = (s: Scenario, n: FactoryNode): [number, number] => {
  const d = definition(s, n);
  return n.rotation % 2 ? [d.size[1], d.size[0]] : d.size;
};

export function workshopDressing(g: GameState, s: Scenario): Dress[] {
  const out: Dress[] = [];
  const accents = accentsFor(s);
  for (const n of g.nodes) {
    const d = definition(s, n);
    const recipe = s.recipes.find((r) => r.id === d.recipe);
    const inputs =
      d.kind === "source" ? [d.item!] : Object.keys(recipe?.inputs ?? {});
    const outputs =
      d.kind === "source" ? [] : Object.keys(recipe?.outputs ?? {});
    const goods =
      d.kind === "storage" || d.kind === "dispatch"
        ? [s.goal, ...Object.keys(s.items).slice(0, 2)]
        : inputs;
    const [w, depth] = d.size;
    const side = w / 2 + 0.8;
    const back = depth / 2 + 0.8;
    const put = (
      asset: string,
      scale: number,
      lx: number,
      lz: number,
      turn = 0
    ) => {
      const [x, z] = local(n, lx, lz);
      out.push({
        asset,
        x,
        z,
        rotation: (n.rotation * Math.PI) / 2 + turn,
        scale,
      });
    };
    if (d.kind === "welfare") continue;
    goods.slice(0, 2).forEach((item, i) => {
      const [asset, scale] = (GOODS[item] ?? [["crate", 0.6]])[0];
      put(asset, scale, -side, -depth / 4 + i * 1.9, 0.3 * i);
      const second = GOODS[item]?.[1];
      if (second) put(second[0], second[1], -side - 0.2, depth / 6 + i * 1.2, -0.4);
    });
    outputs.slice(0, 2).forEach((item, i) => {
      const [asset, scale] = (GOODS[item] ?? [["crate", 0.6]])[0];
      put(asset, scale, side, -depth / 4 + i * 1.9, -0.25);
    });
    const r = hash(n.x, n.z);
    const a = accents[Math.floor(r * accents.length)];
    const b = accents[Math.floor(r * 7.3) % accents.length];
    put(a[0], a[1], -w / 4, -back, r * 2);
    put(b[0], b[1], w / 4 + 0.4, -back - 0.1, -r);
    if (!outputs.length && d.kind === "source") {
      put(b[0], b[1] * 0.9, side, depth / 8, r * 3);
    }
  }
  return out;
}

export function courtDressing(g: GameState, s: Scenario): Dress[] {
  return courtLayout(g, s).dress;
}

export function courtLayout(
  g: GameState,
  s: Scenario
): {
  dress: Dress[];
  groups: [number, number, number, number][];
  track: [number, number][][];
} {
  const id = settingId(s);
  const keepOut = g.nodes.map((n) => {
    const [w, d] = footprint(s, n);
    return { x: n.x, z: n.z, w: w + 3.2, d: d + 3.2 };
  });
  for (const n of g.nodes) {
    const [x, z] = local(n, 0, definition(s, n).size[1] / 2 + 2);
    keepOut.push({ x, z, w: 4, d: 4 });
  }
  const track: [number, number][] = [];
  const paths: [number, number][][] = [];
  for (const l of g.links) {
    const a = g.nodes.find((n) => n.id === l.from);
    const b = g.nodes.find((n) => n.id === l.to);
    if (!a || !b) continue;
    const path = cargoPath(g, s, a, b);
    if (path.clear) paths.push(path.points);
    for (let i = 1; i < path.points.length; i++) {
      const [x0, z0] = path.points[i - 1];
      const [x1, z1] = path.points[i];
      for (let t = 0; t <= 1; t += 0.5) {
        track.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
      }
    }
  }

  const free = (x: number, z: number, r: number): boolean =>
    Math.abs(x) < 62 - r &&
    z > -20 + r &&
    z < 58 - r &&
    !keepOut.some(
      (k) => Math.abs(x - k.x) < k.w / 2 + r && Math.abs(z - k.z) < k.d / 2 + r
    ) &&
    !siteObstacles.some(
      (o) =>
        Math.abs(x - o.x) < o.w / 2 + r + 0.6 &&
        Math.abs(z - o.z) < o.d / 2 + r + 0.6
    ) &&
    !track.some(
      ([tx, tz]) => Math.abs(x - tx) < 1.6 + r && Math.abs(z - tz) < 1.6 + r
    );

  const out: Dress[] = [];
  const groups: [number, number, number, number][] = [];
  const random = rng(911 + s.rank);

  for (const group of WORK_GROUPS[id] ?? []) {
    const [cx, cz, turn] = group.at;
    if (!free(cx, cz, group.radius)) continue;
    for (const [asset, lx, lz, scale, rot] of group.items) {
      const c = Math.cos(turn);
      const sn = Math.sin(turn);
      out.push({
        asset,
        x: cx + lx * c + lz * sn,
        z: cz - lx * sn + lz * c,
        rotation: turn + rot,
        scale,
      });
    }
    keepOut.push({ x: cx, z: cz, w: group.radius * 2, d: group.radius * 2 });
    groups.push([...group.at, group.crew]);
  }

  const floor = FLOOR[id] ?? FLOOR.eic;
  for (let x = -60; x < 61; x += 3.2) {
    for (let z = -18; z < 57; z += 3.2) {
      const px = x + (random() - 0.5) * 2.6;
      const pz = z + (random() - 0.5) * 2.6;
      const roll = random();
      const patch =
        0.5 +
        0.5 *
          Math.sin(px * 0.13 + Math.sin(pz * 0.07) * 2) *
          Math.cos(pz * 0.11);
      if (patch < 0.32) continue;
      let acc = 0;
      const pick = floor.find(([, p]) => (acc += p) > roll);
      if (!pick) continue;
      const [asset, , scale] = pick;
      if (!free(px, pz, 0.6)) continue;
      out.push({
        asset,
        x: px,
        z: pz,
        rotation: random() * Math.PI * 2,
        scale: scale * (0.8 + random() * 0.45),
      });
    }
  }
  return { dress: out, groups, track: paths };
}

export interface Crewman {
  era: string;
  path: [number, number][];
  phase: number;
  rotation: number;
}

export function crewFor(g: GameState, s: Scenario): Crewman[] {
  const id = settingId(s);
  const eras =
    id === "giza"
      ? [
          "egyptian-worker-m",
          "egyptian-farmer-m",
          "egyptian-worker-m",
          "egyptian-woman-f",
        ]
      : ["worker", "worker", "clerk"];
  const { groups, track } = courtLayout(g, s);
  const out: Crewman[] = [];
  groups.forEach(([x, z, turn, crew], i) => {
    if (crew > 0) {
      out.push({
        era: eras[i % eras.length],
        path: [[x + 2 * Math.cos(turn), z - 2 * Math.sin(turn) + 1.2]],
        phase: 0,
        rotation: turn + 2.2,
      });
    }
    if (crew > 1) {
      out.push({
        era: eras[(i + 1) % eras.length],
        path: [[x - 1.8, z + 2.1]],
        phase: 0,
        rotation: turn - 0.9,
      });
    }
  });
  track.slice(0, 8).forEach((points, i) => {
    if (points.length < 3) return;
    const side = points.map(([x, z], k) => {
      const [nx, nz] = points[Math.min(points.length - 1, k + 1)];
      const [px, pz] = points[Math.max(0, k - 1)];
      const dx = nx - px;
      const dz = nz - pz;
      const len = Math.hypot(dx, dz) || 1;
      return [x - (dz / len) * 1.3, z + (dx / len) * 1.3] as [number, number];
    });
    out.push({
      era: eras[i % eras.length],
      path: side,
      phase: i * 0.37,
      rotation: 0,
    });
  });
  return out;
}

const FLOOR: Record<string, [string, number, number][]> = {
  giza: [
    ["cozy-steppe-tuft", 0.2, 0.8],
    ["cozy-limestone", 0.07, 0.32],
    ["empire-rubble", 0.05, 0.45],
    ["cozy-pots", 0.015, 0.5],
    ["empire-basket", 0.015, 0.8],
  ],
  eic: [
    ["empire-grass3", 0.26, 1],
    ["empire-garden-plants3", 0.05, 0.7],
    ["empire-straw-bundle", 0.02, 0.8],
    ["barrel", 0.01, 0.55],
  ],
  silk: [
    ["cozy-steppe-tuft", 0.28, 0.9],
    ["empire-grass3", 0.06, 0.8],
    ["empire-straw-bundle", 0.02, 0.8],
    ["cozy-pots", 0.015, 0.5],
  ],
  qin: [
    ["empire-grass3", 0.3, 1.1],
    ["empire-garden-plants3", 0.06, 0.8],
    ["empire-straw-bundle", 0.03, 0.8],
    ["empire-basket", 0.01, 0.8],
  ],
};

interface WorkGroup {
  at: [number, number, number];
  radius: number;
  crew: number;
  items: [string, number, number, number, number][];
}

type Lot = { crew: number; items: WorkGroup["items"] };

const brickRows = (rows: number, per: number): WorkGroup["items"] => {
  const out: WorkGroup["items"] = [];
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < per; i++) {
      out.push([
        "brick",
        (i - (per - 1) / 2) * 0.48,
        (r - (rows - 1) / 2) * 0.62,
        1,
        0,
      ]);
    }
  }
  return out;
};

const wallPen = (w: number): WorkGroup["items"] => [
  ["cozy-garden-wall", 0, -w / 2, w / 6, 0],
  ["cozy-garden-wall", -w / 2, 0, w / 6, Math.PI / 2],
  ["cozy-garden-wall", w / 2, 0, w / 6, Math.PI / 2],
];

function lotsFor(id: string, lots: Lot[], skip = 0.18): WorkGroup[] {
  const out: WorkGroup[] = [];
  for (let x = -55; x <= 55; x += 10) {
    for (let z = -15; z <= 54; z += 9.5) {
      const h = hash(x * 1.3 + id.length, z * 0.7);
      if (h < skip) continue;
      const jx = (hash(x, z + 9) - 0.5) * 4;
      const jz = (hash(x + 4, z) - 0.5) * 3;
      const lot = lots[Math.floor(hash(z, x) * lots.length)];
      out.push({
        at: [x + jx, z + jz, (hash(x - 2, z - 3) - 0.5) * 1.2],
        radius: 3.4,
        crew: lot.crew,
        items: lot.items,
      });
    }
  }
  return out;
}

const WORK_GROUPS: Record<string, WorkGroup[]> = {
  giza: lotsFor("giza", [
    {
      crew: 2,
      items: [
        ["cozy-limestone", 0, 0, 1, 0],
        ["cozy-limestone", 1.5, 0.6, 0.85, 0.7],
        ["cozy-limestone", -1.3, 0.9, 0.75, 1.9],
        ["empire-rubble", 0.4, -1.3, 0.6, 0],
        ["empire-rubble", -1.5, -0.8, 0.5, 1.4],
        ["sledge", 2.6, -1.4, 0.8, 1.4],
      ],
    },
    {
      crew: 2,
      items: [
        ["cozy-canopy", 0, 0, 0.75, 0],
        ["cozy-pots", -1, 0.4, 0.65, 0],
        ["cozy-pots", -1.5, -0.5, 0.5, 0.6],
        ["empire-basket-set2", 1, -0.3, 0.7, 0.5],
        ["empire-bowl", 0.2, 1.2, 0.8, 0],
        ["cozy-bread", 1.3, 1, 0.55, 0.2],
      ],
    },
    {
      crew: 1,
      items: [
        ...brickRows(6, 9),
        ["empire-straw-stack", 3, 0.6, 0.6, 0.4],
        ["empire-basket", -3, 1.1, 0.85, 0],
      ],
    },
    {
      crew: 1,
      items: [
        ...wallPen(5),
        ["cozy-pots", -1.2, -0.8, 0.7, 0],
        ["cozy-pots", 0, -1.1, 0.6, 0.4],
        ["empire-sacks", 1.2, -0.4, 0.75, 0],
        ["empire-basket-set4", 0.2, 0.9, 0.75, 0.3],
      ],
    },
    {
      crew: 0,
      items: [
        ["empire-straw-stack2", 0, 0, 0.75, 0],
        ["empire-straw-stack", 1.6, 0.8, 0.7, 0.4],
        ["empire-basket", -1.3, 0.9, 0.85, 0],
        ["empire-basket-set4", 1.2, -1.2, 0.7, 0.5],
      ],
    },
    {
      crew: 2,
      items: [
        ["empire-palm", 0, 0, 0.75, 0],
        ["empire-palm-young", 1.6, 1.2, 1.1, 1],
        ["cozy-pots", -1.2, 0.9, 0.6, 0],
        ["empire-bowl", 0.9, -1.1, 0.8, 0],
        ["cozy-bread", -0.4, -1.4, 0.55, 0.3],
      ],
    },
    {
      crew: 1,
      items: [
        ["empire-sacks", 0, 0, 0.8, 0],
        ["empire-sacks2", 1.6, 0.4, 0.75, 0.6],
        ["empire-basket-set4", -1.5, 0.7, 0.8, 0],
        ["cozy-pots", -1, -1.2, 0.6, 0],
        ["empire-bowl", 0.8, -1.3, 0.8, 0],
      ],
    },
  ]),
  eic: lotsFor(
    "eic",
    [
      {
        crew: 1,
        items: [
          ["empire-cart2", 0, 0, 0.95, 0],
          ["crate", 1.5, 0.8, 0.6, 0.2],
          ["crate", 1.4, -0.6, 0.55, 0.9],
          ["barrel", -1.4, 1.1, 0.65, 0],
          ["empire-straw-bundle", -1.6, -0.8, 0.9, 0],
        ],
      },
      {
        crew: 1,
        items: [
          ["barrel", 0, 0, 0.7, 0],
          ["barrel", 0.9, 0.4, 0.65, 0.4],
          ["barrel", 0.4, -0.9, 0.7, 1],
          ["barrel", -0.6, 0.8, 0.65, 0],
          ["cozy-log-stack", -1.7, -0.6, 0.55, 0.3],
        ],
      },
      {
        crew: 2,
        items: [
          ["crate", 0, 0, 0.65, 0],
          ["crate", 0.8, 0.2, 0.6, 0.3],
          ["crate", 0.3, 0.9, 0.55, 0.1],
          ["empire-sack-upright", 1.6, 0.9, 0.9, 0],
          ["empire-sack", 1.5, -0.7, 1, 0.8],
          ["empire-straw-bundle", -1.4, -0.8, 0.9, 0],
        ],
      },
      {
        crew: 0,
        items: [
          ["cozy-log-stack", 0, 0, 0.75, 0],
          ["cozy-log-stack", 0.3, 1.4, 0.6, 0.2],
          ["crate", -1.6, 0.3, 0.55, 0.5],
          ["empire-haystack", 2.4, -1.5, 0.45, 0],
        ],
      },
    ],
    0.35
  ),
  silk: lotsFor("silk", [
    {
      crew: 1,
      items: [
        ["bactrian-camel", 0, 0, 1, 0.3],
        ["empire-sacks2", 1.8, 0.8, 0.8, 0.5],
        ["empire-rug-folded", -1.6, 1.2, 1, 0],
        ["cozy-pots", -1.2, -1.3, 0.6, 0],
      ],
    },
    {
      crew: 2,
      items: [
        ["empire-rug", 0, 0, 0.9, 0.2],
        ["empire-basket-set2", 0.6, 1.4, 0.75, 0],
        ["empire-rug-stack", -1.4, 0.8, 0.85, 0.4],
        ["cozy-pots", 1.5, -0.9, 0.6, 0],
        ["empire-bowl", -0.6, -1.1, 0.8, 0],
      ],
    },
    {
      crew: 1,
      items: [
        ["silk-camp-tent-0", 0, 0, 0.6, 0],
        ["empire-rug-folded", 1.9, 1.3, 1, 0.4],
        ["cozy-pots", -2, 1.2, 0.6, 0],
      ],
    },
    {
      crew: 0,
      items: [
        ["empire-sacks2", 0, 0, 0.85, 0],
        ["empire-sack-upright", 1.1, 0.6, 0.9, 0.3],
        ["empire-basket", -1.2, 0.5, 0.9, 0],
        ["empire-straw-bundle", 0.4, -1.4, 0.9, 1.1],
        ["empire-haystack", -2.2, -1.6, 0.4, 0],
      ],
    },
  ]),
  qin: lotsFor("qin", [
    {
      crew: 1,
      items: [
        ["empire-straw-stack2", 0, 0, 0.75, 0],
        ["cozy-log-stack", 1.6, 0.6, 0.55, 0.3],
        ["cozy-log-stack", 1.3, -0.9, 0.5, 1.2],
        ["empire-basket", -1.4, 0.8, 0.85, 0],
      ],
    },
    {
      crew: 2,
      items: [
        ["empire-sacks", 0, 0, 0.8, 0],
        ["empire-sack", 1.3, 0.8, 1, 1],
        ["empire-sack", -1.2, 0.9, 1, 0.4],
        ["cozy-pots", 1.4, -1.1, 0.6, 0],
        ["empire-basket-set4", -1, -1.2, 0.8, 0],
      ],
    },
    {
      crew: 1,
      items: [
        ["qin-figure", 0, 0, 0.7, 0],
        ["qin-figure", 1, 0.2, 0.7, 0],
        ["qin-figure", -1, 0.1, 0.7, 0],
        ["qin-figure", 0, 1.3, 0.7, 0],
        ["empire-straw-bundle", 0.3, -1.5, 0.9, 0],
        ["cozy-pots", -1.5, -1, 0.55, 0],
      ],
    },
    {
      crew: 1,
      items: [
        ["empire-cart2", 0, 0, 0.95, 0.4],
        ["empire-sacks", 1.5, 0.8, 0.75, 0],
        ["empire-basket-set2", -1.5, 0.9, 0.75, 0],
      ],
    },
  ]),
};

export function worldDressing(s: Scenario): {
  props: Dress[];
  fields: FieldBed[];
} {
  const id = settingId(s);
  const houses = landscapeBuildings(s);
  const placed = scenicDetails(s);
  const out: Dress[] = [];
  const fields: FieldBed[] = [];

  const add = (
    asset: string,
    x: number,
    z: number,
    scale = 1,
    rotation = 0
  ): boolean => {
    const bounds = measured[asset];
    if (!bounds) throw new Error(`Missing dressing mesh ${asset}`);
    const w0 =
      2 * Math.max(Math.abs(bounds.min[0]), Math.abs(bounds.max[0])) * scale;
    const d0 =
      2 * Math.max(Math.abs(bounds.min[2]), Math.abs(bounds.max[2])) * scale;
    const w = Math.abs(Math.cos(rotation)) * w0 + Math.abs(Math.sin(rotation)) * d0;
    const d = Math.abs(Math.sin(rotation)) * w0 + Math.abs(Math.cos(rotation)) * d0;
    const p = { asset, x, z, scale, rotation, w, d };
    if (!detailFits(p, s, houses, placed) || !sceneryClear(x, z, s, houses, 0.3))
      return false;
    placed.push({ ...p, y: 0 });
    out.push({ asset, x, z, rotation, scale });
    return true;
  };

  const random = rng(4271 + s.rank);

  const field = (
    cx: number,
    cz: number,
    rows: number,
    kind: string,
    turn = 0
  ) => {
    const c = Math.cos(turn);
    const sn = Math.sin(turn);
    const w = rows * 0.68 + 0.5;
    const probe = { asset: kind, x: cx, z: cz, scale: 1, rotation: turn, w, d: 9.6 };
    if (!detailFits(probe, s, houses, placed) || !sceneryClear(cx, cz, s, houses, w / 2))
      return;
    const tone =
      kind === "empire-ground-row"
        ? "soil"
        : kind === "empire-crop-rows3"
          ? "ripe"
          : random() < 0.3
            ? "soil"
            : "green";
    fields.push({ x: cx, z: cz, w, d: 9.6, rotation: turn, tone });
    placed.push({ ...probe, y: 0 });
    for (let i = 0; i < rows; i++) {
      const lx = (i - (rows - 1) / 2) * 0.68;
      out.push({
        asset: kind,
        x: cx + lx * c,
        z: cz - lx * sn,
        rotation: turn,
        scale: 1,
      });
    }
  };

  const grove = (cx: number, cz: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2;
      const r = 1.5 + random() * 4;
      const tall = i % 3 === 0;
      add(
        tall
          ? random() < 0.5
            ? "empire-palm3"
            : "empire-palm"
          : random() < 0.5
            ? "empire-palm-young"
            : "empire-palm-young2",
        cx + Math.cos(a) * r,
        cz + Math.sin(a) * r,
        tall ? 0.55 + random() * 0.25 : 0.9 + random() * 0.5,
        random() * 6
      );
    }
  };

  const crops = [
    "empire-crop-rows",
    "empire-crop-rows2",
    "empire-crop-rows3",
    "empire-ground-row",
  ];

  const edge =
    id === "giza" || id === "silk" ? "cozy-garden-wall" : "empire-fence2";
  const span = edge === "cozy-garden-wall" ? 6 : 2.5;
  const lanes = [10, 29, -62, 37];

  for (let z = -18; z < 58; z += span + 0.3) {
    for (const x of [-65.5, 65.5]) {
      if (!lanes.some((l) => Math.abs(z + span / 2 - l) < 3)) {
        out.push({
          asset: edge,
          x,
          z: z + span / 2,
          rotation: Math.PI / 2,
          scale: 1,
        });
      }
    }
  }
  for (let x = -60; x < 62; x += span + 0.3) {
    if (
      !lanes.some((l) => Math.abs(x + span / 2 - l) < 3) &&
      Math.abs(x + span / 2) > 4
    ) {
      out.push({
        asset: edge,
        x: x + span / 2,
        z: 61.5,
        rotation: 0,
        scale: 1,
      });
    }
  }

  const edgeTree =
    id === "giza"
      ? "empire-palm"
      : id === "silk"
        ? "cozy-shade-tree"
        : "empire-tree3";
  for (let z = -14; z < 58; z += 13) {
    for (const x of [-69.5, 69.5]) {
      out.push({
        asset: edgeTree,
        x,
        z: z + (x > 0 ? 4 : 0),
        rotation: z,
        scale: id === "giza" ? 0.7 : 0.75,
      });
    }
  }

  if (id === "giza") {
    for (let z = -40; z < 250; z += 10.4) {
      const [west] = riverBanks(z, s);
      for (let x = 74; x < west - 9; x += 10.2) {
        const r = random();
        if (r < 0.12) add("empire-straw-field", x, z, 0.75, 0);
        else field(x, z, 13, crops[Math.floor(random() * crops.length)]);
      }
      if (random() < 0.45) grove(west - 5, z + 5, 3 + Math.floor(random() * 3));
    }
    for (const [x, z] of [
      [-74, 84],
      [-72, 124],
      [54, 70],
      [64, 150],
      [-40, 162],
      [20, 162],
      [80, 84],
    ]) {
      grove(x, z, 4);
    }
    for (const [x, z] of [
      [90, 96],
      [91, 118],
      [-74, 150],
      [-78, 92],
      [66, 160],
      [-30, 166],
    ]) {
      add("empire-haystack", x, z, 0.7, random() * 6);
    }
    for (const [x, z] of [
      [94, 106],
      [-70, 158],
      [10, 166],
      [36, 164],
    ]) {
      add("empire-straw-stack", x, z, 0.85, random() * 6);
    }
    for (let i = 0; i < 60; i++) {
      const x = -130 + random() * 200;
      const z = -95 + random() * 60;
      add(
        random() < 0.6 ? "cozy-limestone" : "empire-rubble",
        x,
        z,
        0.35 + random() * 0.4,
        random() * 6
      );
    }
  } else if (id === "eic") {
    for (const [cx, cz] of [
      [-20, 96],
      [10, 96],
      [40, 96],
      [-20, 112],
      [10, 112],
      [40, 112],
    ]) {
      field(cx, cz, 9, crops[Math.floor(random() * 3)]);
    }
    for (const [x, z] of [
      [-52, 100],
      [62, 104],
      [-40, 120],
      [74, 92],
    ]) {
      add("empire-tree-cluster2", x, z, 0.55, random() * 6);
    }
    for (const [x, z] of [
      [-30, -40],
      [30, -42],
      [0, 84],
      [-62, 84],
      [66, 84],
    ]) {
      add("empire-haystack", x, z, 0.55, random() * 6);
    }
    for (let i = 0; i < 40; i++) {
      add(
        "empire-bush3",
        -60 + random() * 140,
        80 + random() * 60,
        0.35 + random() * 0.3,
        random() * 6
      );
    }
  } else if (id === "silk") {
    for (let x = -196; x < -80; x += 10.6) {
      for (let z = -70; z < 140; z += 11) {
        const r = random();
        if (r < 0.12) {
          add("empire-tree-cluster", x, z, 0.45 + random() * 0.15, random() * 6);
        } else if (r < 0.2) {
          add("empire-straw-field", x, z, 0.7, 0);
        } else if (r < 0.3) {
          for (let k = 0; k < 4; k++) {
            add(
              "empire-garden-plants",
              x + (random() - 0.5) * 7,
              z + (random() - 0.5) * 7,
              0.9 + random() * 0.3,
              random() * 6
            );
          }
        } else {
          field(x, z, 13, crops[Math.floor(random() * crops.length)]);
        }
      }
    }
    for (let z = -60; z < 130; z += 9) {
      add(
        random() < 0.5 ? "empire-tree3" : "empire-tree4",
        -76 + random() * 3,
        z,
        0.7 + random() * 0.2,
        random() * 6
      );
    }
    for (const [x, z] of [
      [-60, 48],
      [-60, 62],
      [-96, 76],
      [-66, 76],
    ]) {
      add("empire-garden-plants", x, z, 1, random() * 6);
    }
    for (const [x, z] of [
      [-86, -40],
      [86, -40],
      [-92, 104],
      [90, 100],
    ]) {
      add("empire-haystack", x, z, 0.6, random() * 6);
    }
    for (let i = 0; i < 160; i++) {
      add(
        "cozy-steppe-tuft",
        -200 + random() * 400,
        -90 + random() * 280,
        0.8 + random() * 0.6,
        random() * 6
      );
    }
  } else if (id === "qin") {
    for (let x = 108; x < 196; x += 10) {
      for (let z = 76; z < 184; z += 11) {
        if (random() < 0.15) add("empire-straw-field2", x, z, 0.8, 0);
        else field(x, z, 10, crops[Math.floor(random() * crops.length)]);
      }
    }
    for (let x = -120; x < -84; x += 10) {
      for (let z = -40; z < 120; z += 11) {
        field(x, z, 10, crops[Math.floor(random() * 3)]);
      }
    }
    for (const [x, z] of [
      [98, 80],
      [100, 130],
      [202, 120],
      [-80, 100],
      [-78, 20],
      [80, -60],
      [-70, -70],
    ]) {
      add("empire-haystack", x, z, 0.65, random() * 6);
    }
    for (const [x, z] of [
      [96, 190],
      [-96, 150],
      [-96, -70],
      [80, 120],
      [210, 60],
    ]) {
      add("empire-tree-cluster", x, z, 0.55, random() * 6);
    }
  }
  return { props: out, fields };
}

export function herdsFor(s: Scenario): Animal[] {
  const id = settingId(s);
  const houses = landscapeBuildings(s);
  const random = rng(77 + s.rank);
  const out: Animal[] = [];

  const herd = (
    asset: string,
    cx: number,
    cz: number,
    count: number,
    spread: number,
    walkers = 0
  ) => {
    for (let i = 0, tries = 0; i < count && tries < count * 8; tries++) {
      const x = cx + (random() - 0.5) * spread * 2;
      const z = cz + (random() - 0.5) * spread * 2;
      if (!sceneryClear(x, z, s, houses, 0.8)) continue;
      const walk = i < walkers;
      const to: [number, number] = [
        x + (random() - 0.5) * 10,
        z + (random() - 0.5) * 10,
      ];
      out.push({
        asset,
        x,
        z,
        rotation: random() * Math.PI * 2,
        clip: walk ? "Walk" : random() < 0.55 ? "Eat" : "Idle",
        to: walk ? to : undefined,
        phase: random() * 10,
      });
      i++;
    }
  };

  if (id === "giza") {
    herd("animal-cow", 88, 200, 5, 8, 1);
    herd("animal-bull", 92, 222, 2, 5);
    herd("animal-calf", 86, 206, 2, 5);
    herd("animal-goat", -20, 172, 6, 7, 1);
    herd("animal-sheep", 34, 176, 6, 7, 1);
    const [west] = riverBanks(40, s);
    herd("animal-goose", west - 3, 40, 5, 4, 1);
    herd("animal-dog", 0, 90, 2, 30, 1);
  } else if (id === "eic") {
    herd("animal-horse", -40, -42, 2, 6, 1);
    herd("animal-horse", 50, 84, 2, 6);
    herd("animal-dog", 0, -40, 2, 30, 1);
    herd("animal-chicken", -30, 104, 6, 5, 2);
    herd("animal-chicken", 40, 120, 5, 5, 1);
    herd("animal-pig", 62, 112, 2, 3);
    herd("animal-cow", 0, 130, 3, 8);
  } else if (id === "silk") {
    herd("animal-horse", 48, -96, 3, 6, 1);
    herd("animal-goat", 80, 60, 7, 9, 1);
    herd("animal-sheep", 100, 76, 9, 10, 1);
    herd("animal-dog", 90, 66, 1, 2);
    herd("animal-chicken", -100, -70, 6, 5, 1);
    herd("animal-cow", -112, 88, 2, 5);
  } else if (id === "qin") {
    herd("animal-bull", 150, 66, 2, 6, 1);
    herd("animal-cow", 160, 196, 3, 7);
    herd("animal-pig", -78, 60, 4, 4, 1);
    herd("animal-chicken", 90, 30, 7, 6, 2);
    herd("animal-chicken", -80, -30, 5, 5, 1);
    herd("animal-duck", -144, 30, 6, 5, 2);
    herd("animal-goose", -144, -20, 4, 4, 1);
    herd("animal-dog", 0, 80, 2, 30, 1);
    herd("animal-horse", 100, -140, 2, 5);
  }
  return out;
}

export interface Procession {
  loop: [number, number][];
  speed: number;
  phase: number;
  members: {
    kind: "person" | "model" | "animal";
    asset: string;
    behind: number;
    side: number;
    scale?: number;
    loaded?: boolean;
    bob?: boolean;
  }[];
}

const loopOf = (out: [number, number][], gap: number): [number, number][] => {
  const back = out.map(([x, z], i) => {
    const [nx, nz] = out[Math.min(out.length - 1, i + 1)];
    const [px, pz] = out[Math.max(0, i - 1)];
    const dx = nx - px;
    const dz = nz - pz;
    const len = Math.hypot(dx, dz) || 1;
    return [x - (dz / len) * gap, z + (dx / len) * gap] as [number, number];
  });
  return [...out, ...back.reverse()];
};

export function processionsFor(s: Scenario): Procession[] {
  const id = settingId(s);
  if (id === "giza") {
    const team = (phase: number) => ({
      speed: 1.05,
      phase,
      members: [
        ...[0, 1, 2, 3].flatMap((i) => [
          {
            kind: "person" as const,
            asset: "egyptian-worker-m",
            behind: i * 1.15,
            side: -0.75,
          },
          {
            kind: "person" as const,
            asset: i % 2 ? "egyptian-farmer-m" : "egyptian-worker-m",
            behind: i * 1.15 + 0.4,
            side: 0.75,
          },
        ]),
        {
          kind: "person" as const,
          asset: "egyptian-worker-m",
          behind: 5.2,
          side: 1.5,
        },
        {
          kind: "model" as const,
          asset: "sledge",
          behind: 6.6,
          side: 0,
          scale: 0.85,
        },
        {
          kind: "model" as const,
          asset: "cozy-limestone",
          behind: 6.6,
          side: 0,
          scale: 0.95,
          loaded: true,
        },
        {
          kind: "person" as const,
          asset: "egyptian-farmer-m",
          behind: 9,
          side: -0.6,
        },
      ],
    });
    return [
      {
        loop: loopOf(
          [
            [-45, -46],
            [-44, -60],
            [-42, -72],
            [-41, -84],
          ],
          3.4
        ),
        ...team(0),
      },
      {
        loop: loopOf(
          [
            [-14, -30],
            [-24, -42],
            [-30, -56],
            [-33, -70],
            [-34, -84],
          ],
          3.4
        ),
        ...team(31),
      },
    ];
  }
  if (id === "silk") {
    return [
      {
        loop: loopOf(
          [
            [210, -78],
            [150, -92],
            [90, -104],
            [40, -114],
            [14, -120],
          ],
          5
        ),
        speed: 1.25,
        phase: 0,
        members: [
          { kind: "person", asset: "worker", behind: 0, side: -1 },
          ...[0, 1, 2, 3, 4].map((i) => ({
            kind: "model" as const,
            asset: "bactrian-camel",
            behind: 2.4 + i * 3.4,
            side: 0,
            scale: 1,
            bob: true,
          })),
          ...[0, 1, 2].map((i) => ({
            kind: "model" as const,
            asset: "empire-sacks2",
            behind: 2.4 + i * 3.4,
            side: 0,
            scale: 0.5,
            loaded: true,
            bob: true,
          })),
          { kind: "person", asset: "worker", behind: 9.5, side: 1.3 },
          { kind: "animal", asset: "animal-horse", behind: 19.5, side: 0 },
          { kind: "animal", asset: "animal-dog", behind: 4, side: 2.2 },
        ],
      },
    ];
  }
  return [];
}
