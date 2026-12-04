// Authentic Roman horae 24-hour daily itineraries: every resident moves strictly between
// real buildings and real labeled interior rooms (home, taberna/workshop, macellum/market,
// thermae/baths, temple/church, forum/basilica, ludus/school, barracks/gates, or horrea).
//
// Adapts strictly to historical era (Iron Age hill villages < -625 BCE, Classical/Late Antique
// Rome -625..549 CE, Medieval Rome >= 550 CE) and the shared Roman calendar (variable seasonal
// horae, 8-day Nundinae market days, Ludi spectacles, Christian feasts, and Dies Nefasti).
import type { InteriorActivity, InteriorDestination } from './interiors'
import { makeRng } from './rng'
import { scaleRomanHora, type RomanCalendarDay } from './romanCalendar'
import type { Status } from './society'

export type PlannedActivity =
  | 'home'
  | 'work'
  | 'market'
  | 'leisure'
  | 'gym'
  | 'worship'
  | 'civic'
  | 'school'
  | 'meal'
  | 'patrol'
  | 'freight'

export type LifeStage = 'child' | 'youth' | 'adult' | 'elder'

export interface PlanPlace {
  node: number
  activity: PlannedActivity
  label: string
  labelShown: string
  /** Every scheduled place resolves to a concrete labeled interior room inside a real building. */
  interior: InteriorDestination
}

export interface DayPlanStop extends PlanPlace {
  from: number
  to: number
  /** Roman time-of-day label (e.g., "Hora I · Dawn", "Hora VIII · Baths") */
  horaLabel: string
  /** Short historical description of what the citizen does inside this room */
  note: string
}

export interface ArchetypeHoraSlot {
  from_hour: number
  to_hour: number
  activity: string
  room_kind?: string
  summary?: string
}

export interface DayPlanInput {
  seed: number
  year: number
  role: string
  sex: 'm' | 'f'
  status: Status
  lifeStage: LifeStage
  home: PlanPlace
  homeMeal?: PlanPlace
  homeMorning?: PlanPlace
  work?: PlanPlace
  shopping: PlanPlace[]
  baths: PlanPlace[]
  leisure: PlanPlace[]
  worship: PlanPlace[]
  civic: PlanPlace[]
  school: PlanPlace[]
  patrol?: PlanPlace[]
  freight?: PlanPlace[]
  nightWork?: boolean
  /** Optional Gemini-authored horae template slots for this citizen's archetype */
  archetypeSlots?: ArchetypeHoraSlot[]
  /** Shared seasonal Roman calendar day (Nundinae, Ludi, feasts, variable horae, Mare Clausum) */
  calendar?: RomanCalendarDay
}

export const ACTIVITY_COLORS: Record<PlannedActivity, string> = {
  home: '#f3b848',
  meal: '#f09446',
  work: '#e85d3f',
  market: '#4ec978',
  gym: '#36b5e8',
  leisure: '#48c6d8',
  worship: '#c86be8',
  civic: '#9a7cf0',
  school: '#f2d45c',
  patrol: '#e84858',
  freight: '#5888f0',
}

export function activityToInterior(activity: PlannedActivity): InteriorActivity {
  return activity
}

export function romanHoraLabel(fromHour: number, toHour: number, calendar?: RomanCalendarDay): string {
  const mid = ((fromHour + toHour) * 0.5) % 24
  const dawn = calendar?.dawnHour ?? 6.0
  const dusk = calendar?.duskHour ?? 18.0
  const year = calendar?.year ?? 117
  const span = Math.max(4, dusk - dawn)
  const rel = (mid - dawn) / span

  if (year < -625) {
    if (mid < dawn - 0.5 || mid >= dusk + 2.5) return 'Night · Hearth Rest'
    if (rel < 0.16) return 'First Light · Hilltop'
    if (rel < 0.45) return 'Morning · Pasture & Ford'
    if (rel < 0.65) return 'High Sun · Midday'
    if (rel < 0.95) return 'Late Sun · Village Hearth'
    return 'Dusk · Supper Fire'
  }
  if (year >= 550) {
    if (mid < dawn - 0.6 || mid >= dusk + 3.0) return 'Matins / Night Watch'
    if (rel < 0.14) return 'Lauds · Dawn Bells'
    if (rel < 0.35) return 'Prime–Terce · Morning'
    if (rel < 0.62) return 'Sext · Midday'
    if (rel < 0.88) return 'None · Afternoon'
    if (mid < dusk + 1.8) return 'Vespers · Dusk'
    return 'Compline · Evening'
  }

  if (mid < dawn - 0.8) return 'Vigilia III–IV · Night'
  if (rel < 0.1) return 'Prima Luce · Dawn'
  if (rel < 0.28) return 'Hora I–III · Morning'
  if (rel < 0.46) return 'Hora IV–V · Forenoon'
  if (rel < 0.62) return 'Meridies · Noon Rest'
  if (rel < 0.82) return year >= 537 ? 'Hora VIII–IX · Afternoon' : 'Hora VIII–IX · Baths'
  if (rel < 1.02) return 'Hora X–XII · Late Day'
  if (mid < dusk + 2.5) return 'Cena · Evening Meal'
  if (mid < dusk + 4.0) return 'Vespera · Dusk'
  return 'Vigilia I–II · Night'
}

function choose<T>(items: readonly T[], rng: () => number): T | undefined {
  return items.length ? items[Math.floor(rng() * items.length) % items.length] : undefined
}

function defaultNote(activity: PlannedActivity, place: PlanPlace, year: number): string {
  const room = place.interior.roomShown
  if (year < -625) {
    switch (activity) {
      case 'home': return `Resting beside the banked wattle-and-daub hearth inside ${room}`
      case 'meal': return `Sharing boiled spelt porridge, curds, and roasted meat in ${room}`
      case 'work': return `Tending flocks, spinning wool, and shaping coarse impasto pottery at ${room}`
      case 'market': return `Bartering Tiber salt, hides, wool, and bronze pins at ${room}`
      case 'worship': return `Pouring milk and spelt offerings at the hilltop clan shrine of ${room}`
      case 'leisure': case 'civic': case 'school': case 'gym':
        return `Gathering with hill-clan elders and kin around ${room}`
      case 'patrol': return `Keeping watch along the palisade and river ford near ${room}`
      case 'freight': return `Hauling salt cakes, timber, and river clay from the Tiber ford to ${room}`
    }
  }
  if (year >= 550) {
    switch (activity) {
      case 'home': return `Resting inside the shuttered stone quarters of ${room}`
      case 'meal': return `Taking rustic bread, bean pottage, and Castelli wine in ${room}`
      case 'work': return `Working a medieval guild craft and counting denari inside ${room}`
      case 'market': return `Bargaining for cheese, oil, wool, and grain at ${room}`
      case 'worship': return `Attending Mass, vespers, and candle prayers inside ${room}`
      case 'civic': return `Attending communal council notices or baronial retainers at ${room}`
      case 'school': return `Copying Latin charters and psalms in ${room}`
      case 'patrol': return `Keeping watch on the tower gate and rione lanes around ${room}`
      case 'freight': return `Unloading coastal barges and pack-mules at ${room}`
      default: return `Conversing with pilgrims and neighbors near ${room}`
    }
  }
  switch (activity) {
    case 'home': return `Resting and tending domestic duties inside ${room}`
    case 'meal': return `Taking bread, olives, puls, or evening cena inside ${room}`
    case 'work': return `Working the day's trade and accounts inside ${room}`
    case 'market': return `Bargaining for grain, oil, produce, and provisions in ${room}`
    case 'gym': return year >= 537
      ? `Meeting neighbors among the dry vaulted halls of ${room}`
      : `Exercising, anointing, and bathing through the heated halls of ${room}`
    case 'leisure': return `Attending public spectacle, conversation, and strolling at ${room}`
    case 'worship': return year >= 391
      ? `Attending prayers, lamps, and scripture inside ${room}`
      : `Offering incense, vows, and libations at ${room}`
    case 'civic': return `Hearing legal pleadings, petitions, and civic notices in ${room}`
    case 'school': return `Practicing wax-tablet letters, rhetoric, and reckoning in ${room}`
    case 'patrol': return `Standing watch, checking street fires, and inspecting tallies at ${room}`
    case 'freight': return `Loading and tallying grain sacks, oil amphorae, and timber at ${room}`
  }
}

function mapArchetypeActivity(raw: string): PlannedActivity {
  const s = raw.toLowerCase()
  if (s.includes('bath') || s.includes('thermae') || s.includes('gym') || s.includes('palaestra')) return 'gym'
  if (s.includes('market') || s.includes('shop') || s.includes('errand') || s.includes('buy') || s.includes('macellum')) return 'market'
  if (s.includes('temple') || s.includes('church') || s.includes('worship') || s.includes('pray') || s.includes('sacrif') || s.includes('liturg')) return 'worship'
  if (s.includes('forum') || s.includes('civic') || s.includes('senate') || s.includes('court') || s.includes('salutatio') || s.includes('basilica')) return 'civic'
  if (s.includes('school') || s.includes('ludus') || s.includes('study') || s.includes('library')) return 'school'
  if (s.includes('patrol') || s.includes('watch') || s.includes('guard') || s.includes('vigil')) return 'patrol'
  if (s.includes('freight') || s.includes('cart') || s.includes('cargo') || s.includes('port') || s.includes('deliver') || s.includes('horrea')) return 'freight'
  if (s.includes('meal') || s.includes('cena') || s.includes('prandium') || s.includes('dine') || s.includes('eat') || s.includes('tavern') || s.includes('thermopolium')) return 'meal'
  if (s.includes('leisure') || s.includes('spectacle') || s.includes('circus') || s.includes('theater') || s.includes('stroll')) return 'leisure'
  if (s.includes('work') || s.includes('craft') || s.includes('bake') || s.includes('forge') || s.includes('trade') || s.includes('weave') || s.includes('labor')) return 'work'
  return 'home'
}

/** Ensure a daily itinerary strictly tiles [0, 24) with no gaps, no overlaps, and every stop inside a real room. */
export function normalizeDayPlan(
  rawStops: DayPlanStop[],
  fallbackHome: PlanPlace,
  year: number,
  calendar?: RomanCalendarDay,
): DayPlanStop[] {
  const sorted = rawStops
    .map(s => ({
      ...s,
      from: Math.max(0, Math.min(24, Number(s.from.toFixed(2)))),
      to: Math.max(0, Math.min(24, Number(s.to.toFixed(2)))),
    }))
    .filter(s => s.to > s.from + 0.04 && !!s.interior)
    .sort((a, b) => a.from - b.from)

  const out: DayPlanStop[] = []
  let cursor = 0
  for (const stop of sorted) {
    const start = Math.max(cursor, stop.from)
    if (start > cursor + 0.04) {
      out.push({
        ...fallbackHome,
        from: Number(cursor.toFixed(2)),
        to: Number(start.toFixed(2)),
        horaLabel: romanHoraLabel(cursor, start, calendar),
        note: defaultNote('home', fallbackHome, year),
      })
    }
    if (stop.to <= start + 0.04) continue
    out.push({
      ...stop,
      from: Number(start.toFixed(2)),
      to: Number(stop.to.toFixed(2)),
      horaLabel: stop.horaLabel || romanHoraLabel(start, stop.to, calendar),
      note: stop.note || defaultNote(stop.activity, stop, year),
    })
    cursor = stop.to
  }
  if (cursor < 23.96) {
    out.push({
      ...fallbackHome,
      from: Number(cursor.toFixed(2)),
      to: 24,
      horaLabel: romanHoraLabel(cursor, 24, calendar),
      note: defaultNote('home', fallbackHome, year),
    })
  }
  if (!out.length) {
    out.push({
      ...fallbackHome,
      from: 0,
      to: 24,
      horaLabel: year < -625 ? 'All Day · Hilltop Hearth' : 'All Day · Domus',
      note: defaultNote('home', fallbackHome, year),
    })
  }
  out[0].from = 0
  out[out.length - 1].to = 24
  return out
}

/**
 * Build a historically realistic Roman 24-hour itinerary following the seasonal horae system.
 * Every stop enters a real labeled interior room in an existing building or monument.
 */
export function buildDailyPlan(input: DayPlanInput): DayPlanStop[] {
  const rng = makeRng(input.seed)
  const cal = input.calendar
  // Secondary calendar-day whim RNG: varies daily errands, meal spots, and ±15m timing across days
  // while remaining 100% deterministic and lockstep-identical for any shared UTC dayIndex.
  const daySalt = Math.imul((cal?.dayIndex ?? 0) + 17, 0x45d9f3b)
  const whimRng = makeRng((input.seed ^ daySalt) >>> 0)
  const yr = Math.round(input.year)
  const isIronAge = yr < -625
  const isMedieval = yr >= 550
  const hasPublicBaths = yr >= -264 && yr < 537
  const home = input.home
  const homeMeal = input.homeMeal ?? home
  const homeMorning = input.homeMorning ?? home

  const shopping = choose(input.shopping, whimRng) ?? home
  const secondShop = choose(input.shopping.length > 1 ? input.shopping.filter(s => s !== shopping) : input.shopping, whimRng) ?? shopping
  const baths = choose(input.baths, whimRng) ?? choose(input.leisure, whimRng) ?? shopping
  const leisure = choose(input.leisure, whimRng) ?? baths
  const worship = choose(input.worship, whimRng) ?? leisure
  const civic = choose(input.civic, whimRng) ?? leisure
  const school = choose(input.school, whimRng) ?? civic ?? home
  const patrol = choose(input.patrol ?? [], whimRng) ?? civic
  const freight = choose(input.freight ?? [], rng) ?? input.work ?? shopping
  const work = input.work ?? (input.role === 'priest' || input.role === 'monk' || input.role === 'clergy'
    ? worship
    : input.role === 'senator' || input.role === 'official' || input.role === 'citizen'
      ? civic
      : shopping)

  /** Scale an equinox hour into seasonal Roman horae while clamping safely in [0, 24]. */
  const dayDrift = (whimRng() - 0.5) * 0.36
  const sh = (eqHour: number): number => {
    const shifted = eqHour <= 0.05 ? 0 : eqHour >= 23.95 ? 24 : Math.max(0.15, Math.min(23.85, eqHour + dayDrift))
    return scaleRomanHora(shifted, cal)
  }

  const stops: DayPlanStop[] = []
  const add = (fromEq: number, toEq: number, activity: PlannedActivity, place: PlanPlace, note?: string) => {
    const from = sh(fromEq)
    const to = sh(toEq)
    if (to <= from + 0.05) return
    // Enforce hard non-anachronism: no wet public thermae bathing in Iron Age or after 537 CE aqueduct cut
    const safeAct: PlannedActivity = activity === 'gym' && !hasPublicBaths ? 'leisure' : activity
    const safePlace = activity === 'gym' && !hasPublicBaths ? leisure : place
    stops.push({
      ...safePlace,
      activity: safeAct,
      from,
      to,
      horaLabel: romanHoraLabel(from, to, cal),
      note: note ?? defaultNote(safeAct, safePlace, yr),
    })
  }

  // 0A. Iron Age Latin/Sabine Hill Villages (-1000 .. -626 BCE):
  // Pastoral herding, Tiber ford salt-barter, hilltop clan hearth & communal rites — zero coins, baths, or senate.
  if (isIronAge) {
    const wake = rng.range(5.4, 6.2)
    const morningEnd = rng.range(8.4, 9.6)
    const workEnd = rng.range(12.2, 13.4)
    const middayEnd = rng.range(14.0, 15.0)
    const afternoonEnd = rng.range(17.4, 18.4)
    const supperEnd = rng.range(20.0, 21.0)
    const isBarterDay = cal?.dayKind === 'nundinae'
    const isHearthRite = cal?.dayKind === 'feast'

    add(0, wake, 'home', home, `Sleeping beside the banked embers inside ${home.interior.roomShown}`)
    if (input.lifeStage === 'child') {
      add(wake, morningEnd, 'meal', homeMeal, `Morning spelt porridge and goat’s milk in ${homeMeal.interior.roomShown}`)
      add(morningEnd, workEnd, 'work', work, `Helping drive sheep and carry river water near ${work.interior.roomShown}`)
      add(workEnd, middayEnd, 'meal', homeMeal, `Midday flatbread and cheese inside ${homeMeal.interior.roomShown}`)
      add(middayEnd, afternoonEnd, isHearthRite ? 'worship' : 'leisure', isHearthRite ? worship : leisure,
        isHearthRite
          ? `Listening to hill-clan elders chant around ${worship.interior.roomShown}`
          : `Playing knucklebones and watching shepherds near ${leisure.interior.roomShown}`)
      add(afternoonEnd, supperEnd, 'meal', homeMeal, `Evening hearth supper with clan kin inside ${homeMeal.interior.roomShown}`)
      add(supperEnd, 24, 'home', home)
      return normalizeDayPlan(stops, home, yr, cal)
    }

    if (isBarterDay) {
      add(wake, morningEnd, 'market', shopping, `Bartering Tiber salt cakes, hides, and wool at ${shopping.interior.roomShown}`)
      add(morningEnd, workEnd, 'market', secondShop, `Trading spelt grain and bronze clasps down by ${secondShop.interior.roomShown}`)
    } else {
      add(wake, morningEnd, 'worship', worship, `Pouring dawn milk and spelt libation at ${worship.interior.roomShown}`)
      add(morningEnd, workEnd, input.patrol?.length ? 'patrol' : 'work', input.patrol?.length ? patrol : work,
        input.patrol?.length
          ? `Guarding the timber palisade and Tiber ford track from ${patrol.interior.roomShown}`
          : `Tending upland flocks, timber, and kiln clay around ${work.interior.roomShown}`)
    }
    add(workEnd, middayEnd, 'meal', homeMeal, `Midday emmer cakes, curds, and spring water in ${homeMeal.interior.roomShown}`)
    if (isHearthRite) {
      add(middayEnd, afternoonEnd, 'worship', worship, `Hill-clan hearth sacrifice and elder council at ${worship.interior.roomShown}`)
    } else {
      add(middayEnd, afternoonEnd, rng.chance(0.42) ? 'market' : 'work', rng.chance(0.42) ? shopping : work)
    }
    add(afternoonEnd, supperEnd, 'meal', homeMeal, `Sharing roasted mutton and spelt puls by the evening fire in ${homeMeal.interior.roomShown}`)
    add(supperEnd, 24, 'home', home)
    return normalizeDayPlan(stops, home, yr, cal)
  }

  // 0B. Medieval Rome (550 .. 1419 CE):
  // Baronial casa-torre retainers, Capitol market, Via Francigena pilgrimage & basilicas, Arti guilds.
  if (isMedieval && !input.nightWork) {
    const isFeast = cal?.dayKind === 'feast'
    const isMarketDay = cal?.dayKind === 'nundinae'

    if (input.lifeStage === 'child') {
      const wake = rng.range(5.8, 6.6)
      const schoolEnd = rng.range(11.8, 12.8)
      const mealEnd = rng.range(14.0, 14.8)
      const aftEnd = rng.range(17.4, 18.4)
      const vespersEnd = rng.range(20.0, 20.8)
      add(0, wake, 'home', home)
      add(wake, schoolEnd, isFeast ? 'worship' : 'school', isFeast ? worship : school,
        isFeast
          ? `Singing feast-day hymns with the parish choir inside ${worship.interior.roomShown}`
          : `Learning psalms, Latin letters, and guild tallies inside ${school.interior.roomShown}`)
      add(schoolEnd, mealEnd, 'meal', homeMeal)
      add(mealEnd, aftEnd, isMarketDay ? 'market' : 'leisure', isMarketDay ? shopping : leisure,
        isMarketDay
          ? `Running errands through the Capitol market stalls at ${shopping.interior.roomShown}`
          : `Watching pilgrim banners and artisans around ${leisure.interior.roomShown}`)
      add(aftEnd, vespersEnd, 'meal', homeMeal)
      add(vespersEnd, 24, 'home', home)
      return normalizeDayPlan(stops, home, yr, cal)
    }

    if (input.status === 'elite' || input.role === 'senator' || input.role === 'noble') {
      const wake = rng.range(5.8, 6.6)
      const massEnd = rng.range(8.2, 9.0)
      const councilEnd = rng.range(12.2, 13.2)
      const dineEnd = rng.range(14.6, 15.6)
      const aftEnd = rng.range(17.6, 18.6)
      const supperEnd = rng.range(20.8, 21.8)
      add(0, wake, 'home', home, `Resting inside the fortified casa-torre chamber (${home.interior.roomShown})`)
      add(wake, massEnd, 'worship', worship, `Morning Mass and family chapel prayers inside ${worship.interior.roomShown}`)
      add(massEnd, councilEnd, isFeast ? 'worship' : 'civic', isFeast ? worship : civic,
        isFeast
          ? `Leading noble retainers in the feast-day basilica procession at ${worship.interior.roomShown}`
          : `Inspecting tower retainers, rents, and Roman Commune affairs at ${civic.interior.roomShown}`)
      add(councilEnd, dineEnd, 'meal', homeMeal, `Midday table of spiced wine, mutton, and bread inside ${homeMeal.interior.roomShown}`)
      add(dineEnd, aftEnd, isMarketDay ? 'market' : 'leisure', isMarketDay ? shopping : leisure,
        `Conferring with kin and faction allies near ${isMarketDay ? shopping.interior.roomShown : leisure.interior.roomShown}`)
      add(aftEnd, supperEnd, 'meal', homeMeal, `Evening hall supper behind barred tower shutters in ${homeMeal.interior.roomShown}`)
      add(supperEnd, 24, 'home', home)
      return normalizeDayPlan(stops, home, yr, cal)
    }

    if (input.status === 'clergy' || input.role === 'priest' || input.role === 'monk' || input.role === 'clergy') {
      const wake = rng.range(4.8, 5.5)
      const laudsEnd = rng.range(8.4, 9.5)
      const scriptEnd = rng.range(12.4, 13.4)
      const mealEnd = rng.range(14.2, 15.0)
      const almsEnd = rng.range(17.4, 18.4)
      const vespersEnd = rng.range(19.8, 20.8)
      add(0, wake, 'home', home)
      add(wake, laudsEnd, 'worship', worship, `Chanting Lauds and greeting Via Francigena pilgrims inside ${worship.interior.roomShown}`)
      add(laudsEnd, scriptEnd, isFeast ? 'worship' : 'school', isFeast ? worship : school,
        isFeast
          ? `Celebrating solemn feast-day Mass and relic veneration in ${worship.interior.roomShown}`
          : `Copying Latin charters and tending parish ledgers in ${school.interior.roomShown}`)
      add(scriptEnd, mealEnd, 'meal', homeMeal)
      add(mealEnd, almsEnd, 'market', shopping, `Distributing bread alms and buying lamp oil and wax at ${shopping.interior.roomShown}`)
      add(almsEnd, vespersEnd, 'worship', worship, `Evening Vespers and candle lighting inside ${worship.interior.roomShown}`)
      add(vespersEnd, 24, 'home', home)
      return normalizeDayPlan(stops, home, yr, cal)
    }

    // Medieval artisans, pilgrims, guild workers, militia watch, and Tiber boatmen
    const wake = rng.range(5.2, 6.2)
    const morningEnd = rng.range(7.2, 8.2)
    const lunchStart = rng.range(12.0, 13.0)
    const lunchEnd = lunchStart + rng.range(0.7, 1.1)
    const workEnd = isFeast ? rng.range(13.8, 14.8) : rng.range(16.2, 17.4)
    const eveActEnd = rng.range(18.2, 19.2)
    const supperEnd = rng.range(20.4, 21.4)
    const mainWorkAct: PlannedActivity = input.patrol?.length ? 'patrol' : input.freight?.length ? 'freight' : 'work'
    const mainWorkPlace = mainWorkAct === 'patrol' ? patrol : mainWorkAct === 'freight' ? freight : work

    add(0, wake, 'home', home)
    add(wake, morningEnd, isMarketDay ? 'market' : 'worship', isMarketDay ? shopping : worship,
      isMarketDay
        ? `Early buying at the weekly Capitol market stalls (${shopping.interior.roomShown})`
        : `Morning bell prayers before opening the shutters at ${worship.interior.roomShown}`)
    if (isFeast) {
      add(morningEnd, lunchStart, 'worship', worship, `Joining the feast-day basilica pilgrimage at ${worship.interior.roomShown}`)
      add(lunchStart, lunchEnd, 'meal', secondShop, `Feast-day bread, wine, and roasted pork at ${secondShop.interior.roomShown}`)
      add(lunchEnd, eveActEnd, 'leisure', leisure, `Gathering with rione neighbors and guild brothers at ${leisure.interior.roomShown}`)
    } else {
      add(morningEnd, lunchStart, mainWorkAct, mainWorkPlace)
      add(lunchStart, lunchEnd, 'meal', secondShop, `Midday bowl of bean pottage and tavern wine at ${secondShop.interior.roomShown}`)
      add(lunchEnd, workEnd, isMarketDay && rng.chance(0.4) ? 'market' : mainWorkAct, isMarketDay && rng.chance(0.4) ? secondShop : mainWorkPlace)
      add(workEnd, eveActEnd, rng.chance(0.48) ? 'worship' : 'leisure', rng.chance(0.48) ? worship : leisure,
        `Evening bells and news along the rione near ${leisure.interior.roomShown}`)
    }
    add(eveActEnd, supperEnd, 'meal', homeMeal, `Evening supper by tallow lamp inside ${homeMeal.interior.roomShown}`)
    add(supperEnd, 24, 'home', home)
    return normalizeDayPlan(stops, home, yr, cal)
  }

  // Classical, Republican, Imperial & Late Antique Rome (-625 .. 549 CE)
  const resolvePlace = (activity: PlannedActivity, slotIndex: number): PlanPlace => {
    switch (activity) {
      case 'home': return slotIndex <= 1 ? homeMorning : home
      case 'meal': return rng.chance(0.55) ? homeMeal : secondShop
      case 'work': return work
      case 'market': return slotIndex % 2 === 0 ? shopping : secondShop
      case 'gym': return hasPublicBaths ? baths : leisure
      case 'leisure': return leisure
      case 'worship': return worship
      case 'civic': return cal && !cal.courtsOpen ? (cal.spectacleActive ? leisure : worship) : civic
      case 'school': return school
      case 'patrol': return patrol
      case 'freight': return freight
    }
  }

  // If this citizen matches a Gemini-authored archetype schedule, map its horae slots to real local rooms
  // with seasonal horae scaling and strict calendar / era non-anachronism rules!
  if (input.archetypeSlots && input.archetypeSlots.length >= 4 && !input.nightWork) {
    const jitter = rng.range(-0.28, 0.28)
    const mapped: DayPlanStop[] = []
    input.archetypeSlots.forEach((slot, idx) => {
      let act = mapArchetypeActivity(slot.activity)
      if (act === 'gym' && !hasPublicBaths) act = 'leisure'
      if (cal?.spectacleActive && act === 'work' && slot.from_hour >= 13) {
        act = yr >= 391 ? 'worship' : 'leisure'
      }
      if (cal?.dayKind === 'nundinae' && act === 'leisure' && slot.from_hour < 14) {
        act = 'market'
      }
      if (cal && !cal.courtsOpen && act === 'civic') {
        act = cal.spectacleActive ? 'leisure' : 'worship'
      }
      const place = resolvePlace(act, idx)
      const fromEq = idx === 0 ? 0 : Math.max(0, Math.min(23.5, slot.from_hour + jitter))
      const toEq = idx === input.archetypeSlots!.length - 1 ? 24 : Math.max(fromEq + 0.4, Math.min(24, slot.to_hour + jitter))
      const from = sh(fromEq)
      const to = sh(toEq)
      mapped.push({
        ...place,
        activity: act,
        from,
        to,
        horaLabel: romanHoraLabel(from, to, cal),
        note: slot.summary ? `${slot.summary} (${place.interior.roomShown})` : defaultNote(act, place, yr),
      })
    })
    return normalizeDayPlan(mapped, home, yr, cal)
  }

  // 1. Night freight carriers (Lex Iulia Municipalis banned daytime wheeled carts in -45..549 CE) & night watch
  if (input.nightWork) {
    const endShift = rng.range(4.4, 5.8)
    const sleepEnd = rng.range(12.2, 13.8)
    const bathEnd = rng.range(15.2, 16.8)
    const mealEnd = rng.range(18.2, 19.6)
    const workAct: PlannedActivity = input.patrol?.length ? 'patrol' : 'freight'
    const workPlace = workAct === 'patrol' ? patrol : freight
    const lexIulia = yr >= -45 && yr < 550
    const nightWatchNote = isMedieval
      ? `Night rione curfew watch checking lane chains and lanterns at ${workPlace.interior.roomShown}`
      : yr < 6
        ? `Triumviri Nocturni lantern and fire watch around ${workPlace.interior.roomShown}`
        : `Vigiles nocturnal watch checking lanterns and fire buckets at ${workPlace.interior.roomShown}`
    const nightFreightNote = lexIulia
      ? `Nighttime carting under the Lex Iulia Municipalis unloading at ${workPlace.interior.roomShown}`
      : isMedieval
        ? `Pre-dawn mule pack train and barrow haulage unloading at ${workPlace.interior.roomShown}`
        : `Before-dawn ox-cart haulage unloading provisions at ${workPlace.interior.roomShown}`
    const eveningDutyNote = workAct === 'patrol'
      ? (isMedieval
        ? `Evening rione bell muster and gate watch starting at ${workPlace.interior.roomShown}`
        : `Evening muster and gate watch starting at ${workPlace.interior.roomShown}`)
      : (isMedieval
        ? `Evening loading of wine casks and flour sacks at ${workPlace.interior.roomShown}`
        : `Evening loading of amphorae and grain wagons at ${workPlace.interior.roomShown}`)
    add(0, endShift, workAct, workPlace, workAct === 'patrol' ? nightWatchNote : nightFreightNote)
    add(endShift, sleepEnd, 'home', home, `Daytime sleep inside ${home.interior.roomShown} after the night shift`)
    add(sleepEnd, bathEnd, hasPublicBaths ? 'gym' : 'leisure', hasPublicBaths ? baths : leisure,
      hasPublicBaths
        ? `Washing off road dust and soot inside ${baths.interior.roomShown}`
        : `Resting and hearing market news near ${leisure.interior.roomShown}`)
    add(bathEnd, mealEnd, 'meal', secondShop,
      isMedieval
        ? `Warm bean pottage and Castelli wine before curfew watch at ${secondShop.interior.roomShown}`
        : `Warm stew and watered wine before dusk duty at ${secondShop.interior.roomShown}`)
    add(mealEnd, 24, workAct, workPlace, eveningDutyNote)
    return normalizeDayPlan(stops, home, yr, cal)
  }

  const isLudiOrFeast = Boolean(cal?.spectacleActive)
  const isNundinae = cal?.dayKind === 'nundinae'
  const courtsOpen = cal ? cal.courtsOpen : true

  // 2. Children (ludus litterarius morning school, afternoon errands/play, home cena)
  if (input.lifeStage === 'child') {
    const wake = rng.range(6.0, 6.8)
    const schoolStart = rng.range(7.0, 7.6)
    const schoolEnd = rng.range(12.2, 13.4)
    const lunchEnd = rng.range(14.0, 14.8)
    const playEnd = rng.range(17.5, 18.8)
    const dinnerEnd = rng.range(20.0, 20.8)
    add(0, wake, 'home', home, `Sleeping in the family quarters (${home.interior.roomShown})`)
    add(wake, schoolStart, 'meal', homeMeal, `Morning ientaculum of bread and figs in ${homeMeal.interior.roomShown}`)
    add(schoolStart, schoolEnd, isLudiOrFeast ? 'leisure' : 'school', isLudiOrFeast ? leisure : school,
      isLudiOrFeast
        ? `Watching the ${cal?.latinLabel ?? 'festival'} procession around ${leisure.interior.roomShown}`
        : `Reciting Latin letters and sums on wax tablets inside ${school.interior.roomShown}`)
    add(schoolEnd, lunchEnd, 'market', shopping, `Fetching midday bread and fruit with family at ${shopping.interior.roomShown}`)
    add(lunchEnd, playEnd, 'leisure', leisure, `Watching neighborhood crowds and games around ${leisure.interior.roomShown}`)
    add(playEnd, dinnerEnd, 'meal', homeMeal, `Family evening cena inside ${homeMeal.interior.roomShown}`)
    add(dinnerEnd, 24, 'home', home)
    return normalizeDayPlan(stops, home, yr, cal)
  }

  // 3. Senators, magistrates, and wealthy domus patrons/matrons (salutatio -> Forum -> prandium -> thermae -> cena)
  if (input.status === 'elite' || input.role === 'senator' || input.role === 'noble') {
    const wake = rng.range(5.6, 6.4)
    const salutatioEnd = rng.range(8.2, 9.0)
    const forumEnd = rng.range(12.2, 13.2)
    const prandiumEnd = rng.range(14.0, 14.8)
    const bathEnd = rng.range(16.8, 17.8)
    const worshipEnd = rng.range(18.2, 19.0)
    const cenaEnd = rng.range(21.4, 22.4)
    add(0, wake, 'home', home, `Resting in the private bedchamber (${home.interior.roomShown})`)
    add(wake, salutatioEnd, 'civic', homeMorning, `Receiving morning salutatio clients and sportula petitions in ${homeMorning.interior.roomShown}`)
    if (isLudiOrFeast) {
      const specAct: PlannedActivity = yr >= 391 ? 'worship' : 'leisure'
      const specPlace = yr >= 391 ? worship : leisure
      add(salutatioEnd, forumEnd, specAct, specPlace,
        `Attending the ${cal?.latinLabel ?? 'public games'} from the senatorial seats at ${specPlace.interior.roomShown}`)
    } else if (!courtsOpen) {
      add(salutatioEnd, forumEnd, 'worship', worship,
        `Observing ${cal?.latinLabel ?? 'Dies Nefastus'} vows while courts stand adjourned at ${worship.interior.roomShown}`)
    } else {
      add(salutatioEnd, forumEnd, 'civic', civic, input.sex === 'f'
        ? `Overseeing family property contracts and civic patronage at ${civic.interior.roomShown}`
        : `Attending senatorial business, legal advocacy, and civic decrees inside ${civic.interior.roomShown}`)
    }
    add(forumEnd, prandiumEnd, 'meal', homeMeal, `Light midday prandium and siesta inside ${homeMeal.interior.roomShown}`)
    add(prandiumEnd, bathEnd, hasPublicBaths ? 'gym' : 'leisure', hasPublicBaths ? baths : leisure,
      hasPublicBaths
        ? `Afternoon exercise and hot-to-cold bathing circuit inside ${baths.interior.roomShown}`
        : `Afternoon stroll and political conversation at ${leisure.interior.roomShown}`)
    add(bathEnd, worshipEnd, 'worship', worship, yr >= 391
      ? `Evening prayers and almsgiving inside ${worship.interior.roomShown}`
      : `Offering incense and vows at ${worship.interior.roomShown}`)
    add(worshipEnd, cenaEnd, 'meal', homeMeal, `Hosting the formal evening cena banquet in ${homeMeal.interior.roomShown}`)
    add(cenaEnd, 24, 'home', home)
    return normalizeDayPlan(stops, home, yr, cal)
  }

  // 4. Priests, Vestals, Christian clergy, scholars
  if (input.status === 'clergy' || input.role === 'priest' || input.role === 'monk' || input.role === 'clergy') {
    const wake = rng.range(5.0, 5.8)
    const matinsEnd = rng.range(8.5, 9.8)
    const studyEnd = rng.range(12.4, 13.5)
    const mealEnd = rng.range(14.2, 15.0)
    const charityEnd = rng.range(17.5, 18.6)
    const vespersEnd = rng.range(20.0, 21.0)
    add(0, wake, 'home', home)
    add(wake, matinsEnd, 'worship', worship, yr >= 313
      ? `Morning psalms, lamps, and liturgical service inside ${worship.interior.roomShown}`
      : `Opening the sanctuary, tending the altar fire, and morning libations in ${worship.interior.roomShown}`)
    add(matinsEnd, studyEnd, isLudiOrFeast ? 'worship' : 'school', isLudiOrFeast ? worship : school,
      isLudiOrFeast
        ? `Officiating ${cal?.latinLabel ?? 'festival'} rites inside ${worship.interior.roomShown}`
        : `Consulting rolls, liturgical registers, and council records in ${school.interior.roomShown}`)
    add(studyEnd, mealEnd, 'meal', homeMeal, `Simple midday bread, olives, and watered wine in ${homeMeal.interior.roomShown}`)
    add(mealEnd, charityEnd, 'market', shopping, `Distributing bread tokens and securing oil and incense at ${shopping.interior.roomShown}`)
    add(charityEnd, vespersEnd, 'worship', worship, `Evening prayers, incense, and closing the sanctuary at ${worship.interior.roomShown}`)
    add(vespersEnd, 24, 'home', home)
    return normalizeDayPlan(stops, home, yr, cal)
  }

  // 5. Elders (slower morning, temple/church, market, baths/porticus conversation, early home cena)
  if (input.lifeStage === 'elder') {
    const wake = rng.range(6.2, 7.2)
    const worshipEnd = rng.range(9.2, 10.4)
    const marketEnd = rng.range(12.0, 13.0)
    const restEnd = rng.range(14.6, 15.6)
    const bathEnd = rng.range(17.6, 18.8)
    const cenaEnd = rng.range(20.2, 21.2)
    add(0, wake, 'home', home)
    add(wake, worshipEnd, 'worship', worship, `Morning devotions and greetings with old neighbors inside ${worship.interior.roomShown}`)
    add(worshipEnd, marketEnd, 'market', shopping,
      isNundinae
        ? `Browsing Nundinae country stalls for fresh bread, figs, and greens at ${shopping.interior.roomShown}`
        : `Slowly choosing fresh bread, figs, and greens at ${shopping.interior.roomShown}`)
    add(marketEnd, restEnd, 'home', homeMeal, `Midday meal and quiet rest out of the sun inside ${homeMeal.interior.roomShown}`)
    add(restEnd, bathEnd, isLudiOrFeast ? 'leisure' : hasPublicBaths ? 'gym' : 'leisure',
      isLudiOrFeast ? leisure : hasPublicBaths ? baths : leisure,
      isLudiOrFeast
        ? `Watching the ${cal?.latinLabel ?? 'festival'} crowds near ${leisure.interior.roomShown}`
        : hasPublicBaths
          ? `Warm bath and afternoon conversation beneath the arches of ${baths.interior.roomShown}`
          : `Afternoon conversation beneath the shade of ${leisure.interior.roomShown}`)
    add(bathEnd, cenaEnd, 'meal', homeMeal, `Evening supper with family and grandchildren in ${homeMeal.interior.roomShown}`)
    add(cenaEnd, 24, 'home', home)
    return normalizeDayPlan(stops, home, yr, cal)
  }

  // 6. Working Roman citizens, freedpeople, artisans, merchants, enslaved workers, and soldiers
  const wake = rng.range(5.1, 6.3)
  const errandEnd = rng.range(7.0, 8.2)
  const lunchStart = rng.range(12.0, 13.1)
  const lunchEnd = lunchStart + rng.range(0.7, 1.2)
  const workEnd = isLudiOrFeast ? rng.range(14.0, 15.0) : rng.range(15.6, 17.2)
  const bathEnd = rng.range(17.8, 19.2)
  const eveningEnd = rng.range(20.4, 21.6)
  const mainWorkAct: PlannedActivity = input.patrol?.length ? 'patrol' : input.freight?.length ? 'freight' : 'work'
  const mainWorkPlace = mainWorkAct === 'patrol' ? patrol : mainWorkAct === 'freight' ? freight : work

  add(0, wake, 'home', home, `Sleeping in ${home.interior.roomShown} before sunrise`)
  if (!isNundinae && rng.chance(0.32)) {
    add(wake, errandEnd, 'worship', worship, `Brief dawn vow and greeting before the working hours at ${worship.interior.roomShown}`)
  } else {
    add(wake, errandEnd, 'market', shopping,
      isNundinae
        ? `Nundinae morning market run for warm loaves, country produce, and oil at ${shopping.interior.roomShown}`
        : `Morning market run for warm loaves, oil, and provisions at ${shopping.interior.roomShown}`)
  }
  add(errandEnd, lunchStart, mainWorkAct, mainWorkPlace)
  add(lunchStart, lunchEnd, 'meal', secondShop, `Midday prandium of hot chickpea stew and diluted wine at ${secondShop.interior.roomShown}`)
  if (isNundinae && rng.chance(0.45)) {
    add(lunchEnd, workEnd, 'market', secondShop, `Bargaining through the crowded Nundinae stalls at ${secondShop.interior.roomShown}`)
  } else if (isLudiOrFeast) {
    const specAct: PlannedActivity = yr >= 391 ? 'worship' : 'leisure'
    const specPlace = yr >= 391 ? worship : leisure
    add(lunchEnd, bathEnd, specAct, specPlace,
      `Leaving the workshop early for the ${cal?.latinLabel ?? 'public games'} at ${specPlace.interior.roomShown}`)
  } else {
    add(lunchEnd, workEnd, mainWorkAct, mainWorkPlace)
  }
  if (!isLudiOrFeast) {
    if (hasPublicBaths && rng.chance(0.76)) {
      add(workEnd, bathEnd, 'gym', baths, `Hora VIII–IX public bathing and gossip inside ${baths.interior.roomShown}`)
    } else {
      add(workEnd, bathEnd, 'leisure', leisure, `Late-afternoon gathering and news inside ${leisure.interior.roomShown}`)
    }
  }
  add(bathEnd, eveningEnd, 'meal', homeMeal, `Evening cena supper by oil lamp inside ${homeMeal.interior.roomShown}`)
  add(eveningEnd, 24, 'home', home, `Settling in for the night inside ${home.interior.roomShown}`)

  return normalizeDayPlan(stops, home, yr, cal)
}

export function dayPlanStopAt(plan: DayPlanStop[], hour: number): DayPlanStop | undefined {
  const h = ((hour % 24) + 24) % 24
  return plan.find(stop => h >= stop.from && h < stop.to) ?? plan[plan.length - 1]
}
