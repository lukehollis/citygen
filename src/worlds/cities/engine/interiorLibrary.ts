import type { GeneratedCity } from './generate'
import { buildLotInterior, buildSiteInterior, interiorDestination, type InteriorDestination, type RomanInterior } from './interiors'

export class RomanInteriorLibrary {
  private plans = new Map<string, RomanInterior>()
  private lightPlans = new Map<string, RomanInterior>()

  constructor(private city: GeneratedCity, private heightAt: (x: number, z: number) => number) {}

  lot(index: number): RomanInterior {
    const key = `lot:${index}`
    let plan = this.plans.get(key)
    if (!plan) {
      plan = buildLotInterior(this.city, index, this.heightAt)
      plan.key = key
      plan.lot = index
      this.plans.set(key, plan)
    }
    return plan
  }

  site(id: string): RomanInterior {
    const key = `site:${id}`
    let plan = this.plans.get(key)
    if (!plan) {
      plan = buildSiteInterior(this.city, id, this.heightAt)
      plan.key = key
      plan.siteId = id
      this.plans.set(key, plan)
    }
    return plan
  }

  private lightLot(index: number): RomanInterior {
    const key = `lot:${index}`
    let plan = this.lightPlans.get(key)
    if (!plan) {
      plan = buildLotInterior(this.city, index, this.heightAt, false)
      plan.key = key
      plan.lot = index
      this.lightPlans.set(key, plan)
    }
    return plan
  }

  private lightSite(id: string): RomanInterior {
    const key = `site:${id}`
    let plan = this.lightPlans.get(key)
    if (!plan) {
      plan = buildSiteInterior(this.city, id, this.heightAt, false)
      plan.key = key
      plan.siteId = id
      this.lightPlans.set(key, plan)
    }
    return plan
  }

  lotDestination(index: number, activity: 'home' | 'work', seed: number): InteriorDestination | undefined {
    if (index < 0 || index >= this.city.lots.trade.length) return undefined
    return interiorDestination(this.lightLot(index), activity, seed)
  }

  siteDestination(id: string, seed: number): InteriorDestination | undefined {
    const site = this.city.sites.find(candidate => candidate.id === id)
    if (!site || !['baths', 'gymnasium'].includes(site.type)) return undefined
    return interiorDestination(this.lightSite(id), 'gym', seed)
  }

  clear() {
    this.plans.clear()
    this.lightPlans.clear()
  }
}
