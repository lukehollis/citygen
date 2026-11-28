// The visitor's language. mused.com serves this app's pages in Mused's languages, with the language in the path
// (/es/city/<id>/<slug>/, /ar/factory/giza/; no prefix is English) and on <html lang dir>. The app reads the
// language from <html lang> (?lang=xx overrides it in dev), loads that language's strings before the app's own
// modules run (load.ts, from main.tsx), and keeps the /<code>/ prefix on every link to a Mused page.
//
// Strings are keyed by their English: t('Build') looks 'Build' up in locales/<code>.json and falls back to the
// English. {name} in a string is filled from vars. tp() picks a plural form with Intl.PluralRules. mark() only
// marks a string for scripts/i18n/extract.mjs, for strings translated later with t(variable).
//
// This module has no import.meta.glob (vite.config.ts imports the factory catalog, which uses t(), outside Vite),
// and outside a browser (vite.config, workers, tests) it is English.

export const LANGUAGES = ['en', 'ar', 'bn', 'de', 'el', 'es', 'fr', 'hi', 'id', 'it', 'ja', 'ko', 'pt', 'ru', 'tr', 'zh-hans'] as const
export type Lang = (typeof LANGUAGES)[number]

/** Mused's URL code for a language tag: zh-Hans, zh-CN → zh-hans; pt-PT, pt-BR → pt; es-419 → es; unknown → null */
export function normalizeLang(code: string | null | undefined): Lang | null {
  const c = (code || '').trim().toLowerCase().replace(/_/g, '-')
  if (!c) return null
  if ((LANGUAGES as readonly string[]).includes(c)) return c as Lang
  if (c === 'zh' || c.startsWith('zh-')) return /hant|tw|hk|mo/.test(c) ? null : 'zh-hans'
  const base = c.split('-')[0]
  return (LANGUAGES as readonly string[]).includes(base) ? (base as Lang) : null
}

/** the page's language: ?lang=xx (for local dev), else <html lang>, else English */
export function detectLang(): Lang {
  if (typeof document === 'undefined' || typeof window === 'undefined') return 'en'
  const override = normalizeLang(new URLSearchParams(window.location.search).get('lang'))
  return override ?? normalizeLang(document.documentElement.getAttribute('lang')) ?? 'en'
}

/** the /<code> a page's path starts with ('' for none): /es/city/... → /es. Case is kept as in the address. */
export function prefixOf(pathname: string): string {
  const m = /^\/([A-Za-z]{2}(?:-[A-Za-z]+)?)(?=\/|$)/.exec(pathname)
  return m && normalizeLang(m[1]) === m[1].toLowerCase() ? `/${m[1]}` : ''
}

export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>>
export type Catalog = Record<string, string | PluralForms>

let current: Lang = 'en'
let catalog: Catalog = {}
let plural: Intl.PluralRules | null = null
let prefix = typeof window === 'undefined' ? '' : prefixOf(window.location.pathname)

/** the visitor's language (Mused's URL code) */
export const lang = () => current
/** right to left (Arabic) */
export const isRtl = () => current === 'ar'
export const dir = () => (isRtl() ? 'rtl' : 'ltr')
/** the BCP 47 locale for Intl. Arabic and Bengali keep Western digits, as mused.com's own pages do. */
export function locale(): string {
  switch (current) {
    case 'zh-hans': return 'zh-Hans'
    case 'pt': return 'pt-PT'
    case 'ar': return 'ar-u-nu-latn'
    case 'bn': return 'bn-u-nu-latn'
    default: return current
  }
}

/** set the language and its strings (load.ts does it once at start; tests may call it) */
export function setLanguage(code: Lang, strings: Catalog = {}) {
  current = code
  catalog = strings
  plural = null
}

/** add strings (a lazily loaded part, such as the tours) */
export function addStrings(strings: Catalog) {
  catalog = { ...catalog, ...strings }
}

function fill(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s
  return s.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole))
}

/** the string in the visitor's language ({name} filled from vars) */
export function t(english: string, vars?: Record<string, string | number>): string {
  if (current === 'en' || !english) return fill(english, vars)
  const found = catalog[english]
  const s = typeof found === 'string' ? found : found?.other ?? english
  return fill(s, vars)
}

/** a counted string: tp(n, '{count} house', '{count} houses'). {count} is the number in the visitor's digits. */
export function tp(count: number, one: string, other: string, vars?: Record<string, string | number>): string {
  const all = { count: formatNumber(count), ...vars }
  if (current === 'en') return fill(count === 1 ? one : other, all)
  plural ??= new Intl.PluralRules(locale())
  const category = plural.select(count)
  const found = catalog[other]
  if (found && typeof found === 'object') return fill(found[category] ?? found.other ?? other, all)
  // a string (or nothing): the catalog's single translation of the English form that fits
  return t(category === 'one' ? one : other, all)
}

/** marks a string for the extractor without translating it here (it's translated later with t(variable)) */
export function mark<T extends string>(english: T): T {
  return english
}

const numberFormats = new Map<string, Intl.NumberFormat>()
/** a number in the visitor's language: 1,234.5 / 1.234,5 / 1 234,5 */
export function formatNumber(n: number, options?: Intl.NumberFormatOptions): string {
  const key = JSON.stringify(options ?? {})
  let f = numberFormats.get(key)
  if (!f) {
    f = new Intl.NumberFormat(current === 'en' ? 'en-US' : locale(), options)
    numberFormats.set(key, f)
  }
  return f.format(n)
}

/** a date in the visitor's language */
export function formatDate(d: Date | number | string, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(current === 'en' ? 'en-US' : locale(), options).format(new Date(d))
}

/** a list in the visitor's language: a, b and c */
export function formatList(items: string[], type: 'conjunction' | 'disjunction' = 'conjunction'): string {
  return new Intl.ListFormat(current === 'en' ? 'en-US' : locale(), { style: 'long', type }).format(items)
}

/** an item name inside a sentence ("Route silk thread: ..."): lower case where the language writes it so
 * (German keeps its capital nouns; scripts without case are unchanged) */
export function lowerName(s: string): string {
  if (current === 'de') return s
  return s.toLocaleLowerCase(current === 'en' ? 'en-US' : locale())
}

/** the /<code> this page's path starts with ('' on an English page) */
export const pathPrefix = () => prefix
/** for tests */
export function setPathPrefix(p: string) {
  prefix = p
}

/** a Mused page's path with the visitor's language prefix: /plans/ → /es/plans/. API, socket, media and static
 * paths, full URLs and paths that already have it are left alone. */
export function localePath(path: string): string {
  if (!prefix || !path.startsWith('/') || path.startsWith('//')) return path
  if (prefixOf(path)) return path
  if (/^\/(?:city\/(?:api|ws|media)\/|static\/|m-api\/|media\/)/.test(path)) return path
  return prefix + path
}
