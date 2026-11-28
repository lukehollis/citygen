import { scenarioById } from "./catalog";
import { mark, serverText } from "./i18n";
import type { Scenario } from "./types";

export interface OwnWorld {
  id: string;
  title: string;
  template: string;
  hero: string;
  year: string;
  location: string;
  description: string;
  path: string;
  created_at: string;
}

export interface CreationQuote {
  cost: number;
  credits?: number;
  school_credits?: number;
  creator?: boolean;
}

export interface CustomWorldCreationInput {
  idempotencyKey?: string;
  title: string;
  template: string;
  targets: [number, number, number];
  pace?: "standard" | "slower" | "faster";
  startingCredits?: 1800 | 3000 | 6000;
}

export class FactoryError extends Error {
  constructor(
    public data: Record<string, unknown>,
    public status: number
  ) {
    super(
      serverText(
        (typeof data.error === "string" ? data.error : null) ||
          mark("Could not reach Mused. Please try again.")
      )
    );
  }
}

export async function factoryRequest(
  token: string,
  path: string,
  options: RequestInit = {},
  loginRedirectUrl?: string
): Promise<unknown> {
  const response = await fetch(`/city/api/supply/${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      Authorization: `Token ${token}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  if (response.status === 401 && typeof window !== "undefined" && loginRedirectUrl) {
    window.location.replace(loginRedirectUrl);
  }
  const data = (await response
    .json()
    .catch(() => ({ error: mark("Could not reach Mused. Please try again.") }))) as Record<
    string,
    unknown
  >;
  if (!response.ok) throw new FactoryError(data, response.status);
  return data;
}

/** Pure client/headless port of backend/cities/supply_worlds.py `make_definition` so players
 * can instantiate custom empty production yards directly in citygen without a backend call. */
export function createCustomWorldScenario(input: CustomWorldCreationInput): Scenario {
  const title = input.title.trim();
  if (!title || title.length > 120 || Array.from(title).some((c) => c.charCodeAt(0) < 32)) {
    throw new Error("Give your factory a name of up to 120 characters.");
  }
  const base = scenarioById(input.template);
  if (!base) {
    throw new Error("Choose an existing historical setting.");
  }
  const targets = input.targets;
  if (
    !Array.isArray(targets) ||
    targets.length !== 3 ||
    targets.some((n) => !Number.isInteger(n) || n < 1 || n > 10000) ||
    !(targets[0] < targets[1] && targets[1] < targets[2])
  ) {
    throw new Error("Use three increasing delivery targets between 1 and 10,000.");
  }
  const pace = input.pace ?? "standard";
  if (!["standard", "slower", "faster"].includes(pace)) {
    throw new Error("Choose a production pace.");
  }
  const budget = input.startingCredits ?? 3000;
  if (![1800, 3000, 6000].includes(budget)) {
    throw new Error("Choose a starting operating budget.");
  }
  const hexKey = (input.idempotencyKey ?? `${Date.now().toString(16)}`)
    .replace(/[^a-f0-9]/gi, "")
    .toLowerCase()
    .padEnd(12, "0")
    .slice(0, 32);
  const factor = pace === "slower" ? 2 : pace === "faster" ? 0.5 : 1;
  const clone = structuredClone(base);
  return {
    ...clone,
    id: `f-${hexKey}`,
    templateId: input.template,
    startEmpty: true,
    startingCredits: budget,
    title,
    subtitle: "Your production yard",
    targets: [targets[0], targets[1], targets[2]],
    description: `Your own production yard in the ${base.title} setting. Build its workshops and routes from an empty site.`,
    creationSettings: {
      title,
      template: input.template,
      targets: [targets[0], targets[1], targets[2]],
      pace,
      starting_credits: budget,
    },
    recipes: clone.recipes.map((r) => ({ ...r, seconds: r.seconds * factor })),
    buildings: clone.buildings.map((b) => ({
      ...b,
      ...(b.interval !== undefined ? { interval: b.interval * factor } : {}),
      ...(b.kind === "power" ? { unlock: 0 } : {}),
    })),
  };
}
