import { definition } from "./catalog";
import { chronicleFor } from "./chronicle";
import { discoveriesFor } from "./discoveries";
import { t } from "./i18n";
import { walkBounds } from "./site";
import type { GameState, Scenario } from "./types";

export const KEY = "mused-supply-v1:";

const finite = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x);

const count = (x: unknown): boolean => finite(x) && x >= 0 && x <= 1e9;

const record = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === "object" && !Array.isArray(x);

export function validateSave(value: unknown, s: Scenario): GameState {
  if (!record(value) || value.version !== 1 || value.scenario !== s.id) {
    throw new Error(t("This save belongs to another scenario or format."));
  }
  const g = value as unknown as GameState;
  const stock = (v: unknown) =>
    record(v) &&
    Object.entries(v).every(
      ([k, q]) => Object.prototype.hasOwnProperty.call(s.items, k) && count(q)
    );

  if (
    !count(g.tick) ||
    !finite(g.credits) ||
    Math.abs(g.credits) > 1e9 ||
    !stock(g.inventory) ||
    !stock(g.sold) ||
    !count(g.spoiled) ||
    !count(g.rejected) ||
    !Number.isInteger(g.stage) ||
    g.stage < 0 ||
    g.stage > 3 ||
    !count(g.welfare) ||
    g.welfare > 100 ||
    !Number.isInteger(g.nextId) ||
    g.nextId < 1 ||
    ![1, 2, 4].includes(g.speed) ||
    typeof g.paused !== "boolean" ||
    typeof g.completed !== "boolean" ||
    !count(g.eventUntil) ||
    !count(g.eventIndex) ||
    !count(g.nextEvent)
  ) {
    throw new Error(t("Invalid simulation state."));
  }
  if (
    !Array.isArray(g.nodes) ||
    g.nodes.length > 120 ||
    !Array.isArray(g.links) ||
    g.links.length > 300
  ) {
    throw new Error(t("Invalid site size."));
  }

  const ids = new Set<number>();
  let largest = 0;
  for (const n of g.nodes) {
    const d = s.buildings.find((b) => b.id === n.type);
    if (
      !d ||
      !Number.isInteger(n.id) ||
      n.id < 1 ||
      ids.has(n.id) ||
      !finite(n.x) ||
      Math.abs(n.x) > 62 ||
      !finite(n.z) ||
      n.z < -20 ||
      n.z > 58 ||
      !Number.isInteger(n.rotation) ||
      n.rotation < 0 ||
      n.rotation > 3 ||
      !Number.isInteger(n.level) ||
      n.level < 1 ||
      n.level > 3 ||
      !stock(n.stock) ||
      !count(n.progress) ||
      !count(n.produced) ||
      !count(n.wear) ||
      n.wear > 100 ||
      !count(n.minBuffer) ||
      n.minBuffer > 12 ||
      typeof n.enabled !== "boolean" ||
      typeof n.status !== "string" ||
      n.status.length > 80 ||
      !(n.job === null || n.job === d.recipe)
    ) {
      throw new Error(t("Invalid building in save."));
    }
    ids.add(n.id);
    largest = Math.max(largest, n.id);
  }

  for (const l of g.links) {
    if (
      !Number.isInteger(l.id) ||
      l.id < 1 ||
      ids.has(l.id) ||
      !g.nodes.some((n) => n.id === l.from) ||
      !g.nodes.some((n) => n.id === l.to) ||
      l.from === l.to ||
      !Object.prototype.hasOwnProperty.call(s.items, l.item) ||
      !Number.isInteger(l.level) ||
      l.level < 1 ||
      l.level > 3 ||
      !count(l.progress) ||
      !count(l.moved) ||
      typeof l.enabled !== "boolean" ||
      !Array.isArray(l.packets) ||
      l.packets.length > 200
    ) {
      throw new Error(t("Invalid transport route."));
    }
    ids.add(l.id);
    largest = Math.max(largest, l.id);
    for (const p of l.packets) {
      if (
        p.item !== l.item ||
        !count(p.amount) ||
        p.amount > 6 ||
        !count(p.duration) ||
        p.duration > 5000 ||
        !count(p.remaining) ||
        p.remaining > p.duration
      ) {
        throw new Error(t("Invalid cargo in transit."));
      }
    }
  }

  if (
    g.nextId <= largest ||
    !record(g.player) ||
    !finite(g.player.x) ||
    g.player.x < walkBounds.minX ||
    g.player.x > walkBounds.maxX ||
    !finite(g.player.z) ||
    g.player.z < walkBounds.minZ ||
    g.player.z > walkBounds.maxZ ||
    !finite(g.player.yaw) ||
    !finite(g.player.pitch) ||
    Math.abs(g.player.pitch) > 1.5 ||
    !Array.isArray(g.notices) ||
    g.notices.length > 20 ||
    !g.notices.every(
      (n) =>
        record(n) &&
        count(n.at) &&
        typeof n.text === "string" &&
        n.text.length < 500
    ) ||
    !Array.isArray(g.history) ||
    g.history.length > 180 ||
    !g.history.every(
      (h) => record(h) && count(h.at) && count(h.delivered) && finite(h.credits)
    )
  ) {
    throw new Error(t("Invalid save metadata."));
  }

  const allowedFinds = new Set(discoveriesFor(s).map((d) => d.id));
  if (
    g.finds !== undefined &&
    (!Array.isArray(g.finds) ||
      g.finds.length > allowedFinds.size ||
      new Set(g.finds).size !== g.finds.length ||
      g.finds.some((id) => !allowedFinds.has(id)))
  ) {
    throw new Error(t("Invalid exploration journal."));
  }
  if (g.introSeen !== undefined && typeof g.introSeen !== "boolean") {
    throw new Error(t("Invalid save metadata."));
  }
  if (
    g.beats !== undefined &&
    (!Array.isArray(g.beats) ||
      g.beats.length > 32 ||
      new Set(g.beats).size !== g.beats.length ||
      g.beats.some(
        (id) => typeof id !== "string" || !/^[a-z0-9-]{1,40}$/.test(id)
      ))
  ) {
    throw new Error(t("Invalid chronicle."));
  }
  if (
    g.disruption !== undefined &&
    (!record(g.disruption) ||
      !count(g.disruption.index) ||
      !["wait", "alternative"].includes(g.disruption.choice))
  ) {
    throw new Error(t("Invalid save metadata."));
  }
  if (
    g.contract !== undefined &&
    (!record(g.contract) ||
      !count(g.contract.start) ||
      !count(g.contract.spoiled) ||
      !count(g.contract.rejected) ||
      !count(g.contract.welfare) ||
      g.contract.welfare > 100 ||
      (g.contract.resumed !== undefined &&
        typeof g.contract.resumed !== "boolean"))
  ) {
    throw new Error(t("Invalid save metadata."));
  }
  const report = (r: unknown) =>
    record(r) &&
    Number.isInteger(r.stage) &&
    (r.stage as number) >= 1 &&
    (r.stage as number) <= 3 &&
    count(r.seconds) &&
    count(r.welfare) &&
    (r.welfare as number) <= 100 &&
    count(r.lost) &&
    Number.isInteger(r.stars) &&
    (r.stars as number) >= 1 &&
    (r.stars as number) <= 3 &&
    (r.resumed === undefined || typeof r.resumed === "boolean");

  if (
    g.reports !== undefined &&
    (!Array.isArray(g.reports) ||
      g.reports.length > 3 ||
      !g.reports.every(report) ||
      new Set(g.reports.map((r) => r.stage)).size !== g.reports.length)
  ) {
    throw new Error(t("Invalid contract reports."));
  }
  if (g.lastReport !== undefined && !report(g.lastReport)) {
    throw new Error(t("Invalid contract reports."));
  }

  for (const n of g.nodes) definition(s, n);
  return { ...structuredClone(g), finds: g.finds ? [...g.finds] : [] };
}

export function readSave(s: Scenario, accountId = 0): GameState | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(`${KEY}${accountId}:${s.id}`);
  if (!raw) return null;
  return validateSave(JSON.parse(raw), s);
}

export function writeSave(g: GameState, accountId = 0): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(`${KEY}${accountId}:${g.scenario}`, JSON.stringify(g));
}

export function exportSave(g: GameState): void {
  if (typeof document === "undefined") return;
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(g, null, 2)], { type: "application/json" })
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `citygen-${g.scenario}-save.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportPreservedSave(s: Scenario, accountId = 0): void {
  if (typeof localStorage === "undefined" || typeof document === "undefined")
    return;
  const raw = localStorage.getItem(`${KEY}${accountId}:${s.id}`);
  if (raw === null) return;
  const url = URL.createObjectURL(
    new Blob([raw], { type: "application/json" })
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `citygen-${s.id}-preserved-save.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** How far an account has got in a world, from its save on this device, for the gallery. */
export function worldProgress(s: Scenario, account = 0) {
  if (typeof localStorage === "undefined") return { state: "new" as const };
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(`${KEY}${account}:${s.id}`);
  } catch {
    return { state: "new" as const };
  }
  if (!raw) return { state: "new" as const };
  let g: GameState;
  try {
    g = validateSave(JSON.parse(raw), s);
  } catch {
    return { state: "recover" as const };
  }
  const chronicle = chronicleFor(s);
  const delivered = Math.floor(g.sold[s.goal] || 0);
  return {
    state: "started" as const,
    stage: g.stage,
    completed: g.completed,
    delivered,
    target: s.targets[Math.min(2, g.stage)],
    stars: (g.reports ?? []).reduce((v, r) => v + r.stars, 0),
    beats: chronicle
      ? (g.beats ?? []).filter((id) =>
          chronicle.beats.some((b) => b.id === id)
        ).length
      : 0,
    beatsOf: chronicle?.beats.length ?? 0,
  };
}
