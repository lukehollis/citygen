import type { InteriorDestination } from './interiors'
import { makeRng } from './rng'

export type PlannedActivity = 'home' | 'work' | 'market' | 'leisure' | 'patrol'

export interface PlanPlace {
  node: number
  activity: PlannedActivity
  label: string
  labelShown: string
  interior?: InteriorDestination
}

export interface DayPlanStop extends PlanPlace {
  from: number
  to: number
}

export interface DayPlanInput {
  seed: number
  home: PlanPlace
  work?: PlanPlace
  shopping: PlanPlace[]
  leisure: PlanPlace[]
  patrol?: PlanPlace[]
  nightWork?: boolean
}

function choose<T>(items: T[], rng: () => number): T | undefined {
  return items.length ? items[Math.floor(rng() * items.length)] : undefined
}

/** A stable individual day, with varied waking, work, errands, leisure, and night hours. */
export function buildDailyPlan(input: DayPlanInput): DayPlanStop[] {
  const rng = makeRng(input.seed)
  const wake = input.nightWork ? rng.range(17.5, 19.5) : rng.range(5.1, 7.1)
  const workStart = input.nightWork ? rng.range(19.0, 21.0) : rng.range(6.7, 8.6)
  const workEnd = input.nightWork ? rng.range(4.0, 5.7) : rng.range(16.0, 18.6)
  const evening = input.nightWork ? rng.range(7.0, 9.0) : rng.range(18.7, 21.4)
  const shopping = choose(input.shopping, rng)
  const leisure = choose(input.leisure, rng) ?? shopping ?? input.home
  const patrol = choose(input.patrol ?? [], rng)
  const work = patrol ?? input.work
  const stops: DayPlanStop[] = []
  const add = (from: number, to: number, place: PlanPlace) => {
    if (to > from) stops.push({ ...place, from, to })
  }
  if (input.nightWork && work) {
    add(0, workEnd, work)
    add(workEnd, evening, input.home)
    add(evening, wake, leisure)
    add(wake, workStart, shopping ?? leisure)
    add(workStart, 24, work)
  } else {
    add(0, wake, input.home)
    add(wake, workStart, shopping ?? leisure)
    const lunch = Math.min(workEnd - 0.5, workStart + rng.range(3.8, 5.6))
    add(workStart, lunch, work ?? leisure)
    if (work && shopping && rng.chance(0.48)) {
      const lunchEnd = Math.min(workEnd, lunch + rng.range(0.5, 1.1))
      add(lunch, lunchEnd, shopping)
      add(lunchEnd, workEnd, work)
    } else add(lunch, workEnd, work ?? leisure)
    add(workEnd, evening, leisure)
    add(evening, 24, input.home)
  }
  return stops
}

export function dayPlanStopAt(plan: DayPlanStop[], hour: number): DayPlanStop | undefined {
  const h = ((hour % 24) + 24) % 24
  return plan.find(stop => h >= stop.from && h < stop.to) ?? plan[plan.length - 1]
}
