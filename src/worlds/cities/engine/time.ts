// A city through time. Every feature of a plan has a lifetime; the city of a given year is what stands
// then. The generator builds one era at a time with each feature's lifetime written into its vertices,
// so the shader can raise, show, ruin and remove buildings as the year changes without rebuilding.
import { t } from './i18n'
import type { CityEvent, CityPlan, Culture, Dated, Era, PopulationEstimate, Timeline } from './types'

/** A year beyond any timeline: "since always" and "still standing" */
export const ALWAYS = 100000

/** When a feature (or its ruin) can be seen: rising from `begun`, complete from `from`, gone at `to` */
export interface Life {
  begun: number
  from: number
  to: number
}

export const FOREVER: Life = { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS }

/** How long a building without a recorded construction start takes to go up, in years */
const RISE_YEARS = 2

/** The lifetime of a feature standing intact (until it falls to ruin or is gone) */
export function lifeOf(f: Dated): Life {
  const from = f.from ?? -ALWAYS
  const begun = f.begun ?? (f.from !== undefined ? f.from - RISE_YEARS : -ALWAYS)
  const to = f.ruin ?? f.to ?? ALWAYS
  return { begun: Math.min(begun, from), from, to }
}

/** The lifetime of its ruin, if it fell to one */
export function ruinLifeOf(f: Dated): Life | null {
  if (f.ruin === undefined) return null
  return { begun: f.ruin, from: f.ruin, to: f.to ?? ALWAYS }
}

/** Whether a lifetime (from its start of construction) touches the window [w0, w1) */
export function overlaps(life: Life, w0: number, w1: number): boolean {
  return life.begun < w1 && life.to > w0
}

/** Whether a dated feature stands at all (intact or ruined) during [w0, w1) */
export function present(f: Dated, w0: number, w1: number): boolean {
  const begun = f.begun ?? f.from ?? -ALWAYS
  const to = f.to ?? ALWAYS
  return begun < w1 && to > w0
}

export function stands(life: Life, year: number): boolean {
  return year >= life.begun && year < life.to
}

/** The part of a lifetime inside another: a house on a lot that a later street cuts through */
export function clip(life: Life, to: number): Life {
  return { ...life, to: Math.min(life.to, to) }
}

// --- eras -----------------------------------------------------------------------------------------

/** A plan without a timeline is one moment: a single era around its year */
export function timelineOf(plan: CityPlan): Timeline {
  if (plan.timeline?.eras?.length) return plan.timeline
  const y = plan.year ?? 0
  return {
    start: -ALWAYS, end: ALWAYS, default: y,
    eras: [{ id: 'now', name: plan.era ?? '', from: -ALWAYS, to: ALWAYS, culture: plan.culture }],
  }
}

export function hasTimeline(plan: CityPlan): boolean {
  return !!plan.timeline?.eras?.length
}

export function eraAt(tl: Timeline, year: number): Era {
  const eras = tl.eras
  for (const e of eras) if (year >= e.from && year < e.to) return e
  return year < eras[0].from ? eras[0] : eras[eras.length - 1]
}

/** The culture whose look a feature has: its own, or the era's when it was built */
export function cultureOf(tl: Timeline, f: Dated & { culture?: Culture }, fallback: Culture): Culture {
  if (f.culture) return f.culture
  if (!tl.eras.length) return fallback
  const y = f.from ?? f.begun
  return y === undefined ? fallback : eraAt(tl, y).culture
}

// --- people ---------------------------------------------------------------------------------------

/** People living in the city in a year: log-linear between estimates, flat beyond the ends */
export function populationAt(tl: Timeline, year: number, fallback = 20000): number {
  const pts = (tl.population ?? []).filter(p => p.value > 0)
  if (!pts.length) return fallback
  if (year <= pts[0].year) return pts[0].value
  const last = pts[pts.length - 1]
  if (year >= last.year) return last.value
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    if (year <= b.year) {
      const t = (year - a.year) / Math.max(1, b.year - a.year)
      return Math.exp(Math.log(a.value) + (Math.log(b.value) - Math.log(a.value)) * t)
    }
  }
  return last.value
}

export function estimateNear(tl: Timeline, year: number): PopulationEstimate | null {
  let best: PopulationEstimate | null = null
  for (const p of tl.population ?? []) if (!best || Math.abs(p.year - year) < Math.abs(best.year - year)) best = p
  return best
}

/** Events that happened within `span` years of a year, the nearest first */
export function eventsNear(tl: Timeline, year: number, span: number): CityEvent[] {
  return (tl.events ?? [])
    .filter(e => year >= e.year - span && year <= (e.to ?? e.year) + span)
    .sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year))
}

// --- words ----------------------------------------------------------------------------------------

/** 753 BC, AD 80, 1666 (in the visitor's language; English in the worker) */
export function formatYear(y: number): string {
  const r = Math.round(y)
  if (r < 0) return t('{year} BC', { year: -r })
  if (r < 1000) return t('AD {year}', { year: Math.max(1, r) })
  // a year on its own: 1770 (Japanese and Chinese write 1770年, Korean 1770년)
  return t('{year}', { year: r })
}

/** Whether a year is a projection rather than history */
export function isProjection(tl: Timeline, year: number): boolean {
  return tl.present !== undefined && year > tl.present
}
