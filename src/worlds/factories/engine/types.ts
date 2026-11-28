export const FACTORY_WORLD_IDS = [
  "eic",
  "giza",
  "silk",
  "voc",
  "qin",
  "hanse",
  "canal",
  "toyota",
  "mint",
  "venice",
  "woolwich",
] as const;

export type FactoryWorldId = (typeof FACTORY_WORLD_IDS)[number];

export type Stock = Record<string, number>;

export type NodeKind =
  | "source"
  | "process"
  | "storage"
  | "dispatch"
  | "power"
  | "welfare";

export interface Recipe {
  id: string;
  label: string;
  inputs: Stock;
  outputs: Stock;
  seconds: number;
  energy: number;
}

export interface Building {
  id: string;
  label: string;
  asset: string;
  kind: NodeKind;
  size: [number, number];
  cost: number;
  workers: number;
  capacity: number;
  recipe?: string;
  item?: string;
  interval?: number;
  supplyCost?: number;
  power?: number;
  unlock?: number;
  description: string;
}

export interface Source {
  title: string;
  url: string;
}

export interface Scenario {
  templateId?: string;
  startEmpty?: boolean;
  startingCredits?: number;
  creationSettings?: {
    title: string;
    template: string;
    targets: [number, number, number];
    pace: "standard" | "slower" | "faster";
    starting_credits: number;
  };
  id: string;
  rank: number;
  title: string;
  subtitle: string;
  year: string;
  location: string;
  article: string;
  views: number;
  wave: 1 | 2;
  hero: string;
  color: string;
  ground: string;
  water: boolean;
  carrier: string;
  transport: string;
  description: string;
  history: string;
  caveat: string;
  sources: Source[];
  items: Record<
    string,
    { label: string; color: string; price: number; shelfLife?: number }
  >;
  recipes: Recipe[];
  buildings: Building[];
  goal: string;
  targets: [number, number, number];
  mechanic:
    | "warehouse"
    | "provision"
    | "caravan"
    | "quality"
    | "canal"
    | "assembly";
  event: {
    title: string;
    detail: string;
    source?: string;
    /** The two answers a featured world offers when its disruption starts. With them, a waiting
     * yard also holds cargo at the disrupted source; without them (withheld worlds, custom yards)
     * the source only stops receiving, as before. */
    wait?: { label: string; detail: string };
    alternative?: { label: string; detail: string };
  };
  /** The goal in one sentence, for the first-load introduction. */
  objective?: string;
  /** Featured worlds open unfinished: the complete small line without this one workshop and its
   * routes, paused, so a new player's first job is to build and connect it. */
  starter?: { workshop: string };
}

export interface FactoryNode {
  id: number;
  type: string;
  x: number;
  z: number;
  rotation: number;
  level: number;
  stock: Stock;
  progress: number;
  job: string | null;
  enabled: boolean;
  wear: number;
  produced: number;
  status: string;
  minBuffer: number;
}

export interface Packet {
  item: string;
  amount: number;
  remaining: number;
  duration: number;
}

export interface Link {
  id: number;
  from: number;
  to: number;
  item: string;
  level: number;
  packets: Packet[];
  progress: number;
  moved: number;
  enabled: boolean;
}

export interface Notice {
  at: number;
  text: string;
}

export interface GameState {
  version: 1;
  scenario: string;
  tick: number;
  credits: number;
  inventory: Stock;
  nodes: FactoryNode[];
  links: Link[];
  nextId: number;
  sold: Stock;
  spoiled: number;
  rejected: number;
  stage: number;
  paused: boolean;
  speed: 1 | 2 | 4;
  welfare: number;
  eventUntil: number;
  eventIndex: number;
  nextEvent: number;
  notices: Notice[];
  history: { at: number; delivered: number; credits: number }[];
  player: { x: number; z: number; yaw: number; pitch: number };
  completed: boolean;
  /** Optional for existing version-one saves; normalized on load. */
  finds?: string[];
  /** False until the player dismisses the introduction. Saves made before it existed omit it and
   * load without one. */
  introSeen?: boolean;
  /** Chronicle beats earned, in the order they happened (chronicle.ts). Saves made before the
   * Chronicle omit it; the game fills it in quietly from what the save has already done. */
  beats?: string[];
  /** The player's answer to the current disruption. Without one, the yard waits it out. */
  disruption?: { index: number; choice: DisruptionChoice };
  /** The contract under way: when it began and the losses and lowest welfare since, for its report
   * card. Saves made before report cards start timing when they're next played. */
  contract?: ContractProgress;
  /** The best report card for each finished contract. Kept when the world is started again. */
  reports?: ContractReport[];
  /** The most recently finished contract's report card. */
  lastReport?: ContractReport;
}

export type DisruptionChoice = "wait" | "alternative";

export interface ContractProgress {
  start: number;
  spoiled: number;
  rejected: number;
  /** Lowest crew welfare since the contract began. */
  welfare: number;
  /** Timing began when an older save was resumed, not when the contract began. */
  resumed?: boolean;
}

export interface ContractReport {
  stage: number;
  /** Game-clock seconds from the contract's start to its completion. */
  seconds: number;
  /** Lowest crew welfare during the contract, in percent. */
  welfare: number;
  /** Cargo spoiled or rejected during the contract. */
  lost: number;
  stars: number;
  resumed?: boolean;
}
