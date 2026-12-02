// Authentic Roman Calendar, Nundinal 8-Day Market Cycle, Seasonal Variable Horae,
// Ludi / Christian Feast Days, and Mediterranean Mare Clausum Shipping Seasonality.
//
// Pure & deterministic from `(year, dayIndex)` so every connected session on the shared
// Rome world clock experiences the exact same season, daylight length, market rhythm,
// shipping closure, and civic festival schedule.

export type RomanSeason = 'spring' | 'summer' | 'autumn' | 'winter'

export type RomanDayKind =
  | 'pastoral'
  | 'nundinae'
  | 'ludi'
  | 'feast'
  | 'fasti'
  | 'nefasti'

export interface RomanCalendarDay {
  year: number
  dayIndex: number
  nundinalLetter: string
  season: RomanSeason
  seasonLabel: string
  dayKind: RomanDayKind
  dayLabel: string
  latinLabel: string
  /** Sunrise hour [0..24) on this seasonal day */
  dawnHour: number
  /** Sunset hour [0..24) on this seasonal day */
  duskHour: number
  /** Length of one Roman daytime hora in minutes (~75m summer, ~60m equinox, ~46m winter) */
  dayHoraMinutes: number
  /** Length of one Roman nighttime hora in minutes */
  nightHoraMinutes: number
  /** True in winter when Mediterranean sea lanes close (Vegetius IV.39, Nov 11 - Mar 10) */
  mareClausum: boolean
  /** Whether praetorian / civic law courts are in session */
  courtsOpen: boolean
  /** True on public Ludi spectacles or major Christian feast days */
  spectacleActive: boolean
  /** Multiplier on market/stall visitor turnout */
  marketTrafficMult: number
  /** Multiplier on maritime/Emporium harbor supply throughput */
  harborFlowMult: number
  /** Multiplier on grain, bread, wine, and oil prices (winter Mare Clausum surge vs harvest) */
  grainPriceMult: number
  /** Period-accurate headline woven into street gossip & civs.mused.com context */
  gossipHeadline: string
}

const NUNDINAL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const
const SEASONS: readonly RomanSeason[] = ['spring', 'summer', 'autumn', 'winter']

const SEASON_HOURS: Record<RomanSeason, { dawn: number; dusk: number; latin: string; medieval: string; en: string }> = {
  spring: { dawn: 6.0, dusk: 18.0, latin: 'Ver', medieval: 'Primavera', en: 'Spring' },
  summer: { dawn: 4.6, dusk: 19.6, latin: 'Aestas', medieval: 'Estate', en: 'Summer' },
  autumn: { dawn: 6.1, dusk: 17.9, latin: 'Autumnus', medieval: 'Autunno', en: 'Autumn' },
  winter: { dawn: 7.4, dusk: 16.6, latin: 'Hiems', medieval: 'Inverno', en: 'Winter' },
}

const CLASSICAL_LUDI_BY_SEASON: Record<RomanSeason, { latin: string; label: string; gossip: string }> = {
  spring: {
    latin: 'Ludi Megalenses',
    label: 'Ludi Megalenses · Spring Games',
    gossip: 'chariot teams and stage troupes drawing crowds for the Ludi Megalenses',
  },
  summer: {
    latin: 'Ludi Apollinares',
    label: 'Ludi Apollinares · Midsummer Games',
    gossip: 'midsummer chariot heats at the Circus Maximus for the Ludi Apollinares',
  },
  autumn: {
    latin: 'Ludi Romani',
    label: 'Ludi Romani · Great Circus Games',
    gossip: 'the grand pompa procession and Circus races of the Ludi Romani',
  },
  winter: {
    latin: 'Saturnalia',
    label: 'Saturnalia · Midwinter Festival',
    gossip: 'Saturnalia feasting, candle gifts, and closed law courts across the hills',
  },
}

const CHRISTIAN_FEAST_BY_SEASON: Record<RomanSeason, { latin: string; label: string; gossip: string }> = {
  spring: {
    latin: 'Pascha · Eastertide',
    label: 'Paschal Feast · Basilica Procession',
    gossip: 'pilgrims and choirs processing toward the Lateran and St. Peter’s',
  },
  summer: {
    latin: 'SS. Petri et Pauli',
    label: 'Feast of Saints Peter & Paul',
    gossip: 'bell-ringing and pilgrim crowds honoring Saints Peter and Paul along the Tiber',
  },
  autumn: {
    latin: 'Festum Sancti Michaelis',
    label: 'Michaelmas · Autumn Feast & Fair',
    gossip: 'autumn guild banners and parish almsgiving around the basilicas',
  },
  winter: {
    latin: 'Nativitas Domini',
    label: 'Winter Feast · Vigils & Alms',
    gossip: 'winter vigils, candlelit processions, and parish bread alms',
  },
}

function posMod(n: number, m: number): number {
  return ((n % m) + m) % m
}

/**
 * Resolve the canonical Roman calendar day for `(year, worldDayIndex)`.
 * Seasons advance cleanly every 4 simulated Roman days (~48 real minutes per season at 12 min/day),
 * while the 8-day Nundinae market cycle repeats every 8 simulated days.
 */
export function romanCalendarFor(year: number, dayIndex = 0): RomanCalendarDay {
  const yr = Math.round(year)
  const dIdx = Math.floor(Number.isFinite(dayIndex) ? dayIndex : 0)
  const season = SEASONS[posMod(Math.floor(dIdx / 4), 4)]
  const sInfo = SEASON_HOURS[season]
  const daySpanH = sInfo.dusk - sInfo.dawn
  const dayHoraMinutes = Math.round((daySpanH * 60) / 12)
  const nightHoraMinutes = Math.round(((24 - daySpanH) * 60) / 12)
  const cycle8 = posMod(dIdx, 8)
  const cycle7 = posMod(dIdx, 7)

  const isIronAge = yr < -625
  const isMedieval = yr >= 550
  const isChristian = yr >= 391
  const mareClausum = season === 'winter' && !isIronAge
  const seasonLabel = isIronAge
    ? sInfo.en
    : isMedieval
      ? `${sInfo.medieval} · ${sInfo.en}`
      : `${sInfo.latin} · ${sInfo.en}`

  const harborFlowMult = mareClausum ? 0.52 : season === 'summer' ? 1.16 : season === 'autumn' ? 1.08 : 1.0

  // 1. Iron Age Hill Villages (-1000 .. -626 BCE): pastoral barter rhythm, no written Fasti or coinage
  if (isIronAge) {
    const isBarterDay = cycle8 === 0
    const isHearthRite = cycle8 === 4
    const dayKind: RomanDayKind = isBarterDay ? 'nundinae' : isHearthRite ? 'feast' : 'pastoral'
    const dayLabel = isBarterDay
      ? 'Ford Barter Day · Salt & Flocks'
      : isHearthRite
        ? 'Hill-Clan Hearth Rite'
        : `${sInfo.en} Pastoral Day`
    const latinLabel = isBarterDay ? 'Mercatus Vadi' : isHearthRite ? 'Sacra Collis' : 'Dies Pagi'
    const grainPriceMult = season === 'winter' ? 1.24 : season === 'autumn' ? 0.92 : 1.0
    const gossipHeadline = isBarterDay
      ? 'Sabine and Latin herdsmen bartering salt, wool, and spelt down at the Tiber ford'
      : isHearthRite
        ? 'hilltop hearth libations and clan elders settling grazing boundaries'
        : season === 'winter'
          ? 'lean winter grain stores and wolves prowling the wooded Tiber slopes'
          : 'shepherds moving flocks between the Palatine clearings and river pasture'
    return {
      year: yr,
      dayIndex: dIdx,
      nundinalLetter: '—',
      season,
      seasonLabel,
      dayKind,
      dayLabel,
      latinLabel,
      dawnHour: sInfo.dawn,
      duskHour: sInfo.dusk,
      dayHoraMinutes,
      nightHoraMinutes,
      mareClausum: false,
      courtsOpen: false,
      spectacleActive: isHearthRite,
      marketTrafficMult: isBarterDay ? 1.35 : 1.0,
      harborFlowMult: 1.0,
      grainPriceMult,
      gossipHeadline,
    }
  }

  // 2. Medieval Rome (550 .. 1419+ CE): 7-day Christian calendar, Sunday feasts, weekly Campo/Capitol market
  if (isMedieval) {
    const isSundayFeast = cycle7 === 0
    const isMarketDay = cycle7 === 3
    const feast = CHRISTIAN_FEAST_BY_SEASON[season]
    const dayKind: RomanDayKind = isSundayFeast ? 'feast' : isMarketDay ? 'nundinae' : 'fasti'
    const dayLabel = isSundayFeast
      ? feast.label
      : isMarketDay
        ? 'Mercato del Campidoglio · Market Day'
        : 'Workday · Arti & Guilds'
    const latinLabel = isSundayFeast ? feast.latin : isMarketDay ? 'Dies Mercati' : 'Feria'
    const grainPriceMult = mareClausum
      ? 1.28
      : isMarketDay
        ? 0.94
        : season === 'autumn'
          ? 0.95
          : 1.0
    const gossipHeadline = isSundayFeast
      ? feast.gossip
      : mareClausum
        ? 'winter Mare Clausum storms stalling coastal grain barges at Ripa Grande'
        : isMarketDay
          ? 'Campagna peasants crowding the Capitol market with oil, cheeses, and wool'
          : 'baronial retainers watching the towers and guild masters setting daily rates'
    return {
      year: yr,
      dayIndex: dIdx,
      nundinalLetter: '—',
      season,
      seasonLabel,
      dayKind,
      dayLabel,
      latinLabel,
      dawnHour: sInfo.dawn,
      duskHour: sInfo.dusk,
      dayHoraMinutes,
      nightHoraMinutes,
      mareClausum,
      courtsOpen: !isSundayFeast,
      spectacleActive: isSundayFeast,
      marketTrafficMult: isMarketDay ? 1.32 : isSundayFeast ? 0.72 : 1.0,
      harborFlowMult,
      grainPriceMult,
      gossipHeadline,
    }
  }

  // 3. Archaic, Republican, Imperial & Late Antique Rome (-625 .. 549 CE):
  // Canonical 8-day Nundinal cycle (A..H), seasonal Ludi (or Christian feasts post-391), Dies Fasti / Nefasti
  const nundinalLetter = NUNDINAL_LETTERS[cycle8]
  const isNundinae = cycle8 === 0
  const isSpectacle = cycle8 === 4
  const isNefastus = cycle8 === 6

  if (isNundinae) {
    const grainPriceMult = mareClausum ? 1.24 : 0.93
    return {
      year: yr,
      dayIndex: dIdx,
      nundinalLetter,
      season,
      seasonLabel,
      dayKind: 'nundinae',
      dayLabel: 'Nundinae · 8th-Day Market',
      latinLabel: 'Nundinae',
      dawnHour: sInfo.dawn,
      duskHour: sInfo.dusk,
      dayHoraMinutes,
      nightHoraMinutes,
      mareClausum,
      // Lex Hortensia (287 BCE) made Nundinae fasti so country citizens could settle lawsuits in town
      courtsOpen: yr >= -287,
      spectacleActive: false,
      marketTrafficMult: 1.38,
      harborFlowMult,
      grainPriceMult,
      gossipHeadline: mareClausum
        ? 'Nundinae country wagons rolling in while winter Mare Clausum keeps African grain ships in port'
        : 'Nundinae market day filling the Forum Boarium and Macellum with country produce and livestock',
    }
  }

  if (isSpectacle) {
    const ev = isChristian ? CHRISTIAN_FEAST_BY_SEASON[season] : CLASSICAL_LUDI_BY_SEASON[season]
    return {
      year: yr,
      dayIndex: dIdx,
      nundinalLetter,
      season,
      seasonLabel,
      dayKind: isChristian ? 'feast' : 'ludi',
      dayLabel: ev.label,
      latinLabel: ev.latin,
      dawnHour: sInfo.dawn,
      duskHour: sInfo.dusk,
      dayHoraMinutes,
      nightHoraMinutes,
      mareClausum,
      courtsOpen: false,
      spectacleActive: true,
      marketTrafficMult: 0.8,
      harborFlowMult,
      grainPriceMult: mareClausum ? 1.32 : 1.02,
      gossipHeadline: ev.gossip,
    }
  }

  if (isNefastus) {
    return {
      year: yr,
      dayIndex: dIdx,
      nundinalLetter,
      season,
      seasonLabel,
      dayKind: 'nefasti',
      dayLabel: isChristian ? 'Dies Vigiliae · Solemn Observance' : 'Dies Nefastus · Courts Closed',
      latinLabel: isChristian ? 'Vigilia' : 'Dies Nefastus (N)',
      dawnHour: sInfo.dawn,
      duskHour: sInfo.dusk,
      dayHoraMinutes,
      nightHoraMinutes,
      mareClausum,
      courtsOpen: false,
      spectacleActive: false,
      marketTrafficMult: 0.94,
      harborFlowMult,
      grainPriceMult: mareClausum ? 1.31 : 1.0,
      gossipHeadline: mareClausum
        ? 'winter Mare Clausum closing Mediterranean shipping lanes and pushing Emporium grain prices up'
        : isChristian
          ? 'solemn church observance keeping civic courts quiet across the Forum'
          : 'a Dies Nefastus keeping the praetor’s courts silent while priests attend the altars',
    }
  }

  return {
    year: yr,
    dayIndex: dIdx,
    nundinalLetter,
    season,
    seasonLabel,
    dayKind: 'fasti',
    dayLabel: 'Dies Fastus · Civic Courts Open',
    latinLabel: 'Dies Fastus (F)',
    dawnHour: sInfo.dawn,
    duskHour: sInfo.dusk,
    dayHoraMinutes,
    nightHoraMinutes,
    mareClausum,
    courtsOpen: true,
    spectacleActive: false,
    marketTrafficMult: 1.0,
    harborFlowMult,
    grainPriceMult: mareClausum ? 1.3 : season === 'autumn' ? 0.95 : 1.0,
    gossipHeadline: mareClausum
      ? 'winter Mare Clausum shuttering Ostia grain voyages until spring navigation resumes'
      : 'praetors hearing pleadings in the basilicas and grain ships unloading down at the Emporium',
  }
}

/**
 * Scale an equinox Roman schedule hour (`6.0 = sunrise`, `18.0 = sunset`) to the active
 * seasonal Roman horae (`dawnHour` .. `duskHour`), staying strictly monotonic in `[0, 24)`.
 */
export function scaleRomanHora(equinoxHour: number, calendar?: RomanCalendarDay): number {
  const h = Math.max(0, Math.min(24, equinoxHour))
  if (!calendar) return h
  const { dawnHour, duskHour } = calendar
  if (Math.abs(dawnHour - 6) < 0.01 && Math.abs(duskHour - 18) < 0.01) return h
  if (h <= 6) return (h / 6) * dawnHour
  if (h <= 18) return dawnHour + ((h - 6) / 12) * (duskHour - dawnHour)
  return duskHour + ((h - 18) / 6) * (24 - duskHour)
}
