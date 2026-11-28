// Pure TypeScript, SSR- and headless-safe localization helpers ported from Mused's factory i18n layer.
// Strings are keyed by their English text; {name} placeholders fill from vars. Outside a browser or
// when no locale catalog is loaded, English strings render directly.

export const LANGUAGES = [
  "en",
  "ar",
  "bn",
  "de",
  "el",
  "es",
  "fr",
  "hi",
  "id",
  "it",
  "ja",
  "ko",
  "pt",
  "ru",
  "tr",
  "zh-hans",
] as const;

export type Lang = (typeof LANGUAGES)[number];

export function normalizeLang(code: string | null | undefined): Lang | null {
  const c = (code || "").trim().toLowerCase().replace(/_/g, "-");
  if (!c) return null;
  if ((LANGUAGES as readonly string[]).includes(c)) return c as Lang;
  if (c === "zh" || c.startsWith("zh-")) return /hant|tw|hk|mo/.test(c) ? null : "zh-hans";
  const base = c.split("-")[0];
  return (LANGUAGES as readonly string[]).includes(base) ? (base as Lang) : null;
}

export function detectLang(): Lang {
  if (typeof document === "undefined" || typeof window === "undefined") return "en";
  const override = normalizeLang(new URLSearchParams(window.location.search).get("lang"));
  return override ?? normalizeLang(document.documentElement.getAttribute("lang")) ?? "en";
}

export function prefixOf(pathname: string): string {
  const m = /^\/([A-Za-z]{2}(?:-[A-Za-z]+)?)(?=\/|$)/.exec(pathname);
  return m && normalizeLang(m[1]) === m[1].toLowerCase() ? `/${m[1]}` : "";
}

export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>>;
export type Catalog = Record<string, string | PluralForms>;

let current: Lang = "en";
let catalog: Catalog = {};
let pluralRules: Intl.PluralRules | null = null;
let prefix = typeof window === "undefined" ? "" : prefixOf(window.location.pathname);

export const lang = (): Lang => current;
export const isRtl = (): boolean => current === "ar";
export const dir = (): "rtl" | "ltr" => (isRtl() ? "rtl" : "ltr");

export function locale(): string {
  switch (current) {
    case "zh-hans":
      return "zh-Hans";
    case "pt":
      return "pt-PT";
    case "ar":
      return "ar-u-nu-latn";
    case "bn":
      return "bn-u-nu-latn";
    default:
      return current;
  }
}

export function setLanguage(code: Lang, strings: Catalog = {}): void {
  current = code;
  catalog = strings;
  pluralRules = null;
}

export function addStrings(strings: Catalog): void {
  catalog = { ...catalog, ...strings };
}

function fill(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
}

export function t(english: string, vars?: Record<string, string | number>): string {
  if (current === "en" || !english) return fill(english, vars);
  const found = catalog[english];
  const s = typeof found === "string" ? found : found?.other ?? english;
  return fill(s, vars);
}

export function tp(
  count: number,
  one: string,
  other: string,
  vars?: Record<string, string | number>
): string {
  const all = { count: formatNumber(count), ...vars };
  if (current === "en") return fill(count === 1 ? one : other, all);
  pluralRules ??= new Intl.PluralRules(locale());
  const category = pluralRules.select(count);
  const found = catalog[other];
  if (found && typeof found === "object") {
    return fill(found[category] ?? found.other ?? other, all);
  }
  return t(category === "one" ? one : other, all);
}

export function mark<T extends string>(english: T): T {
  return english;
}

const numberFormats = new Map<string, Intl.NumberFormat>();

export function formatNumber(n: number, options?: Intl.NumberFormatOptions): string {
  const key = `${current}:${JSON.stringify(options ?? {})}`;
  let f = numberFormats.get(key);
  if (!f) {
    f = new Intl.NumberFormat(current === "en" ? "en-US" : locale(), options);
    numberFormats.set(key, f);
  }
  return f.format(n);
}

export function formatDate(
  d: Date | number | string,
  options?: Intl.DateTimeFormatOptions
): string {
  return new Intl.DateTimeFormat(current === "en" ? "en-US" : locale(), options).format(
    new Date(d)
  );
}

export function formatList(
  items: string[],
  type: "conjunction" | "disjunction" = "conjunction"
): string {
  const intlWithList = Intl as unknown as {
    ListFormat?: new (
      locales?: string,
      options?: { style?: string; type?: string }
    ) => { format: (list: string[]) => string };
  };
  if (intlWithList.ListFormat) {
    return new intlWithList.ListFormat(current === "en" ? "en-US" : locale(), {
      style: "long",
      type,
    }).format(items);
  }
  if (items.length <= 1) return items[0] ?? "";
  const joiner = type === "disjunction" ? " or " : " and ";
  return `${items.slice(0, -1).join(", ")}${joiner}${items[items.length - 1]}`;
}

export function lowerName(s: string): string {
  if (current === "de") return s;
  return s.toLocaleLowerCase(current === "en" ? "en-US" : locale());
}

export const pathPrefix = (): string => prefix;

export function setPathPrefix(p: string): void {
  prefix = p;
}

export function localePath(path: string): string {
  if (!prefix || !path.startsWith("/") || path.startsWith("//")) return path;
  if (prefixOf(path)) return path;
  if (/^\/(?:city\/(?:api|ws|media)\/|static\/|m-api\/|media\/)/.test(path)) return path;
  return prefix + path;
}

export const SERVER_MESSAGES = [
  mark("Sign in on mused.com."),
  mark("Sign in on mused.com again."),
  mark("Sign in on mused.com to talk with the crews."),
  mark("They didn't hear you over the noise of the work; try again in a moment."),
  mark("They're busy right now; try again in a moment."),
  mark("You've used today's free messages. A Mused plan gives you more."),
  mark("The crews aren't taking visitors right now."),
  mark("Ask them something."),
  mark("No such crew member."),
  mark("No such factory."),
  mark("Sign in to see Factory and Supply Chain simulations."),
  mark("Sign in to see this simulation."),
  mark("Sign in to see your simulations."),
  mark("Sign in to create your own simulation."),
  mark("Sign in to save to your Mused account."),
  mark("Verify your Mused account to create your own simulation."),
  mark("Unknown simulation."),
  mark("Unknown historical world."),
  mark("Play existing simulations directly. Use Create your own to create a new one."),
  mark("A newer account save exists. Load it before saving again."),
  mark("Another device created this save. Load it before saving again."),
  mark("No account save for this world yet."),
  mark("Save exceeds 1.5 MB."),
  mark("Creation settings are too large."),
  mark("This creation key belongs to different settings. Start a new creation."),
  mark("A creation key is required. Reload the creation page."),
  mark("Check your creation price before creating."),
  mark("Choose a production pace."),
  mark("Choose a starting operating budget."),
  mark("Choose an existing historical setting."),
  mark("Give your factory a name of up to 120 characters."),
  mark("Send a factory name and production settings."),
  mark("Use three increasing delivery targets between 1 and 10,000."),
] as const;

export function serverText(message: string | null | undefined): string {
  if (!message) return "";
  return t(message);
}
