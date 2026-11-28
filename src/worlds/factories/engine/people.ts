import type { Scenario } from "./types";

export const WORKER_ARCHETYPE_BY_WORLD: Record<string, string> = {
  eic: "georgian-worker",
  voc: "dutch-worker",
  qin: "qin-craftsman",
  canal: "ming-worker",
  silk: "silk-merchant",
  toyota: "japanese-worker",
  mint: "industrial-worker",
  woolwich: "industrial-worker",
  giza: "egyptian-worker-m",
  hanse: "medieval-peasant-m",
  venice: "venetian-shipwright",
};

/** Resolve the period worker outfit archetype key for a scenario and role (zero Vite import.meta.env). */
export function personArchetype(s: Scenario, role = "worker"): string {
  const id = s.templateId || s.id;
  if (id === "eic" && role === "clerk") return "georgian-clerk";
  if (id === "giza" && role.startsWith("egyptian-")) return role;
  return WORKER_ARCHETYPE_BY_WORLD[id] ?? "medieval-peasant-m";
}

/** Legacy URL helper ported without Vite import.meta.env; Tiny Glade scenes use procedural Roblox R15 rigs. */
export function personUrl(
  s: Scenario,
  role = "worker",
  baseUrl = "/worlds/factories/"
): string {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const id = s.templateId || s.id;
  const original =
    id === "eic" && role === "clerk"
      ? "georgian-clerk"
      : (
          {
            eic: "georgian-worker",
            voc: "dutch-worker",
            qin: "qin-craftsman",
            canal: "ming-worker",
            silk: "silk-merchant",
            toyota: "japanese-worker",
            mint: "industrial-worker",
            woolwich: "industrial-worker",
          } as Record<string, string>
        )[id];
  return original
    ? `${normalizedBase}people/${original}.glb`
    : `${normalizedBase}characters/${
        id === "giza" ? "egyptian-worker-m" : "medieval-peasant-m"
      }.glb`;
}
