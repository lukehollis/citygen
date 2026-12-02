import type { GeneratedCity } from './generate'
import { interiorEpochBucket } from './interiorEvolution'
import {
  buildLotInterior,
  buildSiteInterior,
  interiorDestination,
  type InteriorActivity,
  type InteriorDestination,
  type RomanInterior,
} from './interiors'

export class RomanInteriorLibrary {
  private plans = new Map<string, RomanInterior>()
  private lightPlans = new Map<string, RomanInterior>()
  private currentYear: number

  constructor(private city: GeneratedCity, private heightAt: (x: number, z: number) => number, year?: number) {
    this.currentYear = year ?? Math.round((city.window[0] + city.window[1]) / 2)
  }

  setYear(year: number) {
    const prevBucket = interiorEpochBucket(this.currentYear)
    this.currentYear = year
    if (interiorEpochBucket(year) !== prevBucket) {
      this.plans.clear()
      this.lightPlans.clear()
    }
  }

  lot(index: number, year = this.currentYear): RomanInterior {
    const bucket = interiorEpochBucket(year)
    const cacheKey = `lot:${index}@${bucket}`
    let plan = this.plans.get(cacheKey)
    if (!plan) {
      plan = buildLotInterior(this.city, index, this.heightAt, true, year)
      plan.key = `lot:${index}`
      plan.lot = index
      this.plans.set(cacheKey, plan)
    }
    return plan
  }

  site(id: string, year = this.currentYear): RomanInterior {
    const bucket = interiorEpochBucket(year)
    const cacheKey = `site:${id}@${bucket}`
    let plan = this.plans.get(cacheKey)
    if (!plan) {
      plan = buildSiteInterior(this.city, id, this.heightAt, true, year)
      plan.key = `site:${id}`
      plan.siteId = id
      this.plans.set(cacheKey, plan)
    }
    return plan
  }

  private lightLot(index: number, year = this.currentYear): RomanInterior {
    const bucket = interiorEpochBucket(year)
    const cacheKey = `lot:${index}@${bucket}`
    let plan = this.lightPlans.get(cacheKey)
    if (!plan) {
      plan = buildLotInterior(this.city, index, this.heightAt, false, year)
      plan.key = `lot:${index}`
      plan.lot = index
      this.lightPlans.set(cacheKey, plan)
    }
    return plan
  }

  private lightSite(id: string, year = this.currentYear): RomanInterior {
    const bucket = interiorEpochBucket(year)
    const cacheKey = `site:${id}@${bucket}`
    let plan = this.lightPlans.get(cacheKey)
    if (!plan) {
      plan = buildSiteInterior(this.city, id, this.heightAt, false, year)
      plan.key = `site:${id}`
      plan.siteId = id
      this.lightPlans.set(cacheKey, plan)
    }
    return plan
  }

  lotDestination(
    index: number,
    activity: InteriorActivity,
    seed: number,
    year = this.currentYear,
    preferredRoomKind?: string,
  ): InteriorDestination | undefined {
    if (index < 0 || index >= this.city.lots.trade.length) return undefined
    const light = this.lightLot(index, year)
    if (!light.floors.length) return undefined
    return interiorDestination(light, activity, seed, preferredRoomKind)
  }

  /** Every standing monument/site now resolves to a real labeled interior room! */
  siteDestination(
    id: string,
    seed: number,
    activity: InteriorActivity = 'leisure',
    year = this.currentYear,
    preferredRoomKind?: string,
  ): InteriorDestination | undefined {
    const site = this.city.sites.find(candidate => candidate.id === id)
    if (!site) return undefined
    const resolvedActivity: InteriorActivity =
      activity === 'leisure' && ['baths', 'thermae', 'gymnasium'].includes(site.type) ? 'gym'
        : activity === 'leisure' && ['temple', 'round_temple', 'shrine', 'altar', 'church', 'cathedral', 'monastery', 'synagogue'].includes(site.type) ? 'worship'
          : activity === 'leisure' && ['basilica', 'forum', 'agora', 'town_hall', 'palace'].includes(site.type) ? 'civic'
            : activity === 'leisure' && ['market', 'macellum'].includes(site.type) ? 'market'
              : activity === 'leisure' && ['warehouse', 'granary', 'harbor', 'dock'].includes(site.type) ? 'freight'
                : activity === 'leisure' && ['barracks', 'fortress', 'castle', 'gate'].includes(site.type) ? 'patrol'
                  : activity === 'leisure' && ['library', 'school', 'university'].includes(site.type) ? 'school'
                    : activity
    const light = this.lightSite(id, year)
    if (!light.floors.length) return undefined
    return interiorDestination(light, resolvedActivity, seed, preferredRoomKind)
  }

  clear() {
    this.plans.clear()
    this.lightPlans.clear()
  }
}
