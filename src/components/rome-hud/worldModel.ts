// What the HUD's panels show, derived from the running city: the plan's own timeline (population
// estimates, events, eras), the generated era (lots, landmarks, gates), the supply flows, the crowd and
// the simulated cohorts. Nothing here is invented: every number is counted from those sources, and the
// two estimates (growth, grain need) say how they are reckoned.
import {
  GOODS,
  estimateNear,
  eventsNear,
  formatYear,
  isChristianBasilica,
  populationAt,
  type CityEconomySummary,
  type CityEvent,
  type Flow,
  type MusedCitySceneController,
  type RomanCalendarDay,
} from "@/worlds/cities/engine";

export function toAUC(year: number): number | null {
  const y = Math.round(year);
  const auc = y > 0 ? y + 753 : y + 754;
  return auc >= 1 ? auc : null;
}

const ROMAN_NUMERALS: [number, string][] = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

export function toRoman(n: number): string {
  let rest = Math.max(1, Math.min(3999, Math.round(n)));
  let out = "";
  for (const [value, glyph] of ROMAN_NUMERALS) {
    while (rest >= value) {
      out += glyph;
      rest -= value;
    }
  }
  return out;
}

/** Era- and season-accurate time-of-day label (Iron Age sun phases, Roman seasonal horae, Medieval canonical bells). */
export function romanHour(hour: number, year?: number, calendar?: RomanCalendarDay): string {
  const h = ((hour % 24) + 24) % 24;
  if (year !== undefined && year < -625) {
    if (h < 5.2 || h >= 20.5) return "night watch";
    if (h < 7.5) return "first light";
    if (h < 10.5) return "morning sun";
    if (h < 13.5) return "high sun";
    if (h < 17.0) return "afternoon";
    return "dusk";
  }
  if (year !== undefined && year >= 550) {
    if (h < 4.5) return "Matins";
    if (h < 6.0) return "Lauds";
    if (h < 8.5) return "Prime";
    if (h < 11.2) return "Terce";
    if (h < 14.2) return "Sext";
    if (h < 16.8) return "Nones";
    if (h < 19.5) return "Vespers";
    return "Compline";
  }
  const ORD = [
    "prima",
    "secunda",
    "tertia",
    "quarta",
    "quinta",
    "sexta",
    "septima",
    "octava",
    "nona",
    "decima",
    "undecima",
    "duodecima",
  ];
  const dawn = calendar?.dawnHour ?? 6;
  const dusk = calendar?.duskHour ?? 18;
  if (h >= dawn && h < dusk) {
    const idx = Math.max(0, Math.min(11, Math.floor(((h - dawn) / Math.max(1, dusk - dawn)) * 12)));
    return `hora ${ORD[idx]}`;
  }
  const nightSpan = Math.max(1, 24 - (dusk - dawn));
  const sinceDusk = h >= dusk ? h - dusk : h + (24 - dusk);
  const vIdx = Math.max(0, Math.min(3, Math.floor((sinceDusk / nightSpan) * 4)));
  return `vigilia ${ORD[vIdx]}`;
}

export function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 2)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

export function roundPopulation(n: number): number {
  const mag = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1));
  return Math.round(n / mag) * mag;
}

export interface WorldStatus {
  year: number;
  yearLabel: string;
  auc: number | null;
  era: { id: string; name: string; summary?: string; culture: string; from: number; to: number };
  population: number;
  popLow?: number;
  popHigh?: number;
  popNote?: string;
  popYear?: number;
  /** percent change per decade, from the plan's estimates either side of the year */
  growthPerDecade: number;
  buildings: number;
  landmarks: number;
  ruins: number;
  rising: number;
  streetsKm: number;
  outdoors: number;
  simulated: number;
  cohort: number;
  crisis: { label: string; from: number; to: number } | null;
  events: CityEvent[];
  living: CityEconomySummary | null;
  demo: {
    avgLifespan: number;
    adultAvgLifespan: number;
    religions: string[];
    concerns: string[];
    foods: string[];
  } | null;
}

export function computeWorldStatus(ctrl: MusedCitySceneController, year: number): WorldStatus {
  const y = Math.round(year);
  const tl = ctrl.timeline;
  const era = tl.eras.find((e) => y >= e.from && y < e.to) ?? tl.eras[0];
  const population = populationAt(tl, y);
  const before = populationAt(tl, y - 10);
  const after = populationAt(tl, y + 10);
  const growthPerDecade = before > 0 ? (Math.sqrt(after / before) - 1) * 100 : 0;
  const near = estimateNear(tl, y);
  let buildings = 0;
  const lots = ctrl.city.lots.f;
  for (let i = 0; i < lots.length; i += 8) {
    if (y >= lots[i + 5] && y < lots[i + 6]) buildings++;
  }
  let landmarks = 0;
  let ruins = 0;
  let rising = 0;
  for (const s of ctrl.city.sites) {
    if (y < s.from || y >= s.to) continue;
    if (y < s.built) rising++;
    else if (s.ruin !== undefined && y >= s.ruin) ruins++;
    else landmarks++;
  }
  const summary = ctrl.demographics.summary;
  const crisis = summary?.crises.find((c) => y >= c.from && y <= c.to) ?? null;
  const stats = ctrl.demographics.eraStatsAt(y);
  return {
    year: y,
    yearLabel: formatYear(y),
    auc: toAUC(y),
    era: {
      id: era.id,
      name: era.name,
      summary: era.summary,
      culture: era.culture,
      from: era.from,
      to: era.to,
    },
    population,
    popLow: near?.low,
    popHigh: near?.high,
    popNote: near?.note,
    popYear: near?.year,
    growthPerDecade,
    buildings,
    landmarks,
    ruins,
    rising,
    streetsKm: ctrl.city.stats.streetsKm,
    outdoors: ctrl.crowd.visibleCount(),
    simulated: ctrl.crowd.size,
    cohort: stats?.simulated_total ?? 0,
    crisis,
    events: eventsNear(tl, y, 40)
      .slice(0, 9)
      .sort((a, b) => a.year - b.year),
    living: ctrl.cityEconomy(),
    demo: stats
      ? {
          avgLifespan: stats.avg_lifespan,
          adultAvgLifespan: stats.adult_avg_lifespan,
          religions: stats.religions,
          concerns: stats.historical_concerns,
          foods: stats.daily_foods,
        }
      : null,
  };
}

// --- economy ------------------------------------------------------------------------------------------

export interface GoodSummary {
  id: string;
  label: string;
  color: string;
  routes: number;
  /** shops and building sites this good is carried to */
  places: number;
  sources: string[];
  modes: Partial<Record<Flow["mode"], number>>;
  movingNow: boolean;
  /** index into ctrl.flows of its largest route */
  topFlow: number;
}

export interface EconomySummary {
  goods: GoodSummary[];
  routes: number;
  places: number;
  nodes: { id: string; name: string; kind: string; x: number; z: number; sends: string[]; routes: number }[];
  trades: { id: string; label: string; count: number }[];
  shops: number;
  workshopsShare: number;
  nightCarts: boolean;
  living: CityEconomySummary | null;
}

export function flowMovesAt(flow: Flow, hour: number): boolean {
  const [a, b] = flow.hours;
  return a <= b ? hour >= a && hour < b : hour >= a || hour < b;
}

export function computeEconomy(
  ctrl: MusedCitySceneController,
  year: number,
  hour: number
): EconomySummary {
  const y = Math.round(year);
  const byGood = new Map<string, GoodSummary>();
  const nodes = new Map<string, EconomySummary["nodes"][number]>();
  ctrl.flows.forEach((flow, index) => {
    let g = byGood.get(flow.good);
    if (!g) {
      const good = GOODS[flow.good];
      g = {
        id: flow.good,
        label: good?.label ?? flow.good,
        color: good?.color ?? "#cccccc",
        routes: 0,
        places: 0,
        sources: [],
        modes: {},
        movingNow: false,
        topFlow: index,
      };
      byGood.set(flow.good, g);
    }
    g.routes++;
    g.places += flow.volume;
    g.modes[flow.mode] = (g.modes[flow.mode] ?? 0) + 1;
    if (!g.sources.includes(flow.from.name)) g.sources.push(flow.from.name);
    if (flowMovesAt(flow, hour)) g.movingNow = true;
    let node = nodes.get(flow.from.id);
    if (!node) {
      node = {
        id: flow.from.id,
        name: flow.from.name,
        kind: flow.from.kind,
        x: flow.from.x,
        z: flow.from.z,
        sends: flow.from.sends,
        routes: 0,
      };
      nodes.set(flow.from.id, node);
    }
    node.routes++;
  });
  const goods = [...byGood.values()].sort((a, b) => b.places - a.places);

  const tradeCount = new Map<string, { id: string; label: string; count: number }>();
  const L = ctrl.city.lots;
  let shops = 0;
  let standing = 0;
  for (let i = 0; i < L.trade.length; i++) {
    const from = L.f[i * 8 + 5];
    const to = L.f[i * 8 + 6];
    if (y < from || y >= to) continue;
    standing++;
    if (!L.trade[i]) continue;
    const trade = ctrl.places.tradeOfLot(i, y);
    if (!trade) continue;
    shops++;
    const entry = tradeCount.get(trade.id);
    if (entry) entry.count++;
    else tradeCount.set(trade.id, { id: trade.id, label: trade.label, count: 1 });
  }
  return {
    goods,
    routes: ctrl.flows.length,
    places: goods.reduce((sum, g) => sum + g.places, 0),
    nodes: [...nodes.values()].sort((a, b) => b.routes - a.routes),
    trades: [...tradeCount.values()].sort((a, b) => b.count - a.count),
    shops,
    workshopsShare: standing ? shops / standing : 0,
    nightCarts: ctrl.city.era.culture === "roman" && y >= -45 && y < 550,
    living: ctrl.cityEconomy(),
  };
}

// --- resources ----------------------------------------------------------------------------------------

export interface InfrastructureCount {
  id: string;
  label: string;
  count: number;
  names: string[];
}

export interface ResourceSummary {
  infrastructure: InfrastructureCount[];
  /** tonnes of grain a year at about 200 kg a head (a common estimate for a Mediterranean city) */
  grainTonnes: number;
  gates: number;
}

const INFRA: { id: string; label: string; types: string[]; match?: (lm: { type: string; name?: string; id?: string }) => boolean }[] = [
  { id: "aqueduct", label: "Aqueducts", types: ["aqueduct"] },
  { id: "fountain", label: "Fountains and nymphaea", types: ["fountain", "nymphaeum", "well"] },
  { id: "baths", label: "Public baths", types: ["baths"] },
  { id: "harbor", label: "River ports", types: ["harbor", "dock"] },
  { id: "store", label: "Warehouses and granaries", types: ["warehouse", "granary"] },
  { id: "market", label: "Markets and fora", types: ["market", "forum", "agora"] },
  { id: "mill", label: "Mills", types: ["mill"] },
  { id: "bridge", label: "Bridges", types: ["bridge"] },
  { id: "military", label: "Barracks, fortresses and towers", types: ["barracks", "fortress", "castle", "tower"] },
  {
    id: "civic_basilica",
    label: "Civic basilicas and law halls",
    types: ["basilica", "town_hall"],
    match: (lm) => lm.type === "town_hall" || !isChristianBasilica(lm),
  },
  {
    id: "worship",
    label: "Temples and churches",
    types: ["temple", "round_temple", "church", "basilica", "cathedral", "shrine", "altar", "synagogue"],
    match: (lm) => lm.type !== "basilica" || isChristianBasilica(lm),
  },
  { id: "games", label: "Theatres and arenas", types: ["theater", "amphitheater", "circus", "stadium", "odeon", "arena"] },
];

export function computeResources(
  ctrl: MusedCitySceneController,
  year: number,
  population: number
): ResourceSummary {
  const y = Math.round(year);
  // counted from the plan itself: aqueducts and bridges are drawn along their paths and are not
  // among the generated city's footprint sites
  const landmarks = ctrl.plan.landmarks ?? [];
  const infrastructure = INFRA.map((row) => {
    const standing = landmarks.filter(
      (lm) =>
        row.types.includes(lm.type) &&
        (!row.match || row.match(lm)) &&
        (lm.from === undefined || y >= lm.from) &&
        (lm.to === undefined || y < lm.to) &&
        (lm.ruin === undefined || y < lm.ruin)
    );
    return {
      id: row.id,
      label: row.label,
      count: standing.length,
      names: standing.slice(0, 6).map((lm) => lm.name.replace(/\s*\(.*\)$/, "")),
    };
  });
  return {
    infrastructure,
    grainTonnes: Math.round((population * 0.2) / 100) * 100,
    gates: ctrl.city.gateList.filter((g) => y >= g.from && y < g.to).length,
  };
}

// --- people -------------------------------------------------------------------------------------------

export interface CitizenRow {
  index: number;
  ref: string;
  name: string;
  occupation: string;
  rank: string;
  activity: string;
  where: string;
  out: boolean;
  x: number;
  z: number;
  distance: number;
}

/** Clean any legacy truncated or unbalanced-parenthesis occupation string for crisp display. */
function cleanOccupationLabel(raw: string): string {
  let s = raw.trim();
  // Remove stray trailing unmatched ')'
  const opens = (s.match(/\(/g) ?? []).length;
  const closes = (s.match(/\)/g) ?? []).length;
  if (closes > opens && s.endsWith(")")) s = s.slice(0, -1).trim();
  // Repair known mid-word slice suffixes if present
  s = s.replace(/\bfire-watc$/i, "fire-watchman");
  s = s.replace(/\bin Latin and Greek monasteries on t$/i, "in Latin and Greek monasteries");
  s = s.replace(/\bSwiss Guard halb$/i, "Swiss Guard halberdier");
  s = s.replace(/\bsacred civic hearth and mola$/i, "sacred civic hearth");
  return s;
}

/** Build a concise, non-duplicative (activity, where) pair for resident directory rows. */
function formatResidentActivityAndWhere(info: {
  activity: string;
  activityShown: string;
  walking: boolean;
  inside?: { roomShown: string; place?: string } | null;
}): { activity: string; where: string } {
  if (info.inside) {
    const room = info.inside.roomShown.trim();
    const raw = info.activityShown.trim();
    const act = info.activity;
    let concise = raw;
    if (act === "home") concise = "At home";
    else if (act === "work") concise = "At work";
    else if (act === "market") concise = "Shopping & trading";
    else if (act === "temple" || act === "church") concise = "At prayer";
    else if (act === "bath") concise = "At the baths";
    else if (act === "forum") concise = "Civic business";
    else if (act === "tavern" || act === "dine") concise = "Dining & rest";
    else if (room && raw.toLowerCase().includes(room.toLowerCase())) {
      concise = raw.replace(new RegExp(`\\s*(?:in|inside|at)\\s+${room.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}.*$`, "i"), "").trim() || "Indoors";
    }
    // Extract outer place name from `at <Place>` or `(<Place>)` if distinct from room
    let placeSuffix = "";
    const atMatch = raw.match(/\bat\s+([^()]+?)(?:\s*\(|$)/i);
    if (atMatch && atMatch[1]) {
      const candidate = atMatch[1].trim();
      if (candidate && !room.toLowerCase().includes(candidate.toLowerCase())) {
        placeSuffix = ` · ${candidate}`;
      }
    }
    return { activity: concise, where: `${room}${placeSuffix}` };
  }
  return {
    activity: info.activityShown,
    where: info.walking ? "on the street" : "outdoors",
  };
}

/** The simulated residents nearest a point, optionally filtered by a search string. */
export function listCitizens(
  ctrl: MusedCitySceneController,
  near: { x: number; z: number },
  query: string,
  limit = 80
): { rows: CitizenRow[]; total: number; outdoors: number } {
  const q = query.trim().toLowerCase();
  const candidates: CitizenRow[] = [];
  let outdoors = 0;
  const total = ctrl.crowd.size;
  for (let i = 0; i < total; i++) {
    const info = ctrl.crowd.agentSummary(i);
    if (!info || info.absent) continue;
    if (info.active) outdoors++;
    const rawName = info.citizen?.name ?? `${info.role} ${i + 1}`;
    const shortName = rawName.split(",")[0].trim();
    const occupation = cleanOccupationLabel(info.citizen?.occupation ?? info.work?.occupation ?? info.role);
    const { activity, where } = formatResidentActivityAndWhere(info);
    if (q && !`${shortName} ${occupation} ${activity} ${where}`.toLowerCase().includes(q)) continue;
    candidates.push({
      index: i,
      ref: info.citizen?.code ?? `agent-${i}`,
      name: shortName,
      occupation,
      rank: info.citizen?.status ?? "",
      activity,
      where,
      out: info.active,
      x: info.x,
      z: info.z,
      distance: Math.hypot(info.x - near.x, info.z - near.z),
    });
  }
  candidates.sort((a, b) => a.distance - b.distance);
  // Deduplicate displayed resident names so the directory never shows the same citizen twice with two jobs
  const rows: CitizenRow[] = [];
  const seenNames = new Set<string>();
  for (const row of candidates) {
    const key = row.name.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    rows.push(row);
    if (rows.length >= limit) break;
  }
  return { rows, total, outdoors };
}

/** What the coin or barter unit in a purse was called (synced with coinageForYear). */
export function coinName(year: number): string {
  if (year < -625) return "salt cakes";
  if (year < -289) return "aes rude (bronze)";
  if (year < -211) return "asses";
  if (year < 294) return "sestertii";
  if (year < 550) return "solidi & folles";
  return "denari";
}

/** Compact era-authentic label for the top HUD status bar (never generic "Coins" in barter-only 700 BC). */
export function coinShortName(year: number): string {
  if (year < -625) return "Salt cakes";
  if (year < -289) return "Bronze";
  if (year < -211) return "Asses";
  if (year < 294) return "Sestertii";
  if (year < 550) return "Solidi";
  return "Denari";
}
