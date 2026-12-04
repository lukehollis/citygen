/**
 * Tiny Glade Living City Society — Automated 7-Gate Quality Harness
 *
 * Enforces hard pass/fail engineering and historical fidelity gates across:
 *   Gate 1 — Multi-session lockstep & zero-drift determinism (warm vs cold cache, varied FPS/cameras)
 *   Gate 2 — Year-jump path independence (same-era & cross-era)
 *   Gate 3 — Multi-era historical non-anachronism (-800 BCE, -146 BCE, 117 CE, 320 CE, 550 CE, 1350 CE)
 *   Gate 4 — Roman calendar, variable seasonal horae, Nundinae, Ludi & Mare Clausum seasonality
 *   Gate 5 — Closed-loop economy, shop stock depletion/restock, and inventory lifecycle
 *   Gate 6 — Bidirectional social graphs, 3D physical clustering, natural walk speeds & carried props
 *   Gate 7 — Real-interior schedules, valid lifespans, soft talk hold, and zero-PII world-clock API
 *   Gate 8 — Daytime street & landmark outdoor crowd density (prevents deserted plazas in walk mode)
 *
 * Usage:
 *   bun .agents/skills/tiny-glade-living-city-society/scripts/living_city_quality_gate.ts
 */
import fs from 'node:fs'
import path from 'node:path'
import { PerspectiveCamera, Vector3 } from 'three'
import {
  buildMusedCityScene,
  buildSanitizedDistrictRumor,
  romanCalendarFor,
  scaleRomanHora,
  worldDayIndexAt,
  worldHourAt,
  WORLD_CLOCK_EPOCH_MS,
  WORLD_DAY_SECONDS,
  type CityPlan,
  type MusedCitySceneController,
} from '../../../../src/worlds/cities/engine'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`QUALITY GATE FAILED: ${msg}`)
  }
}

const PLAN_PATH = path.resolve(process.cwd(), 'public/worlds/cities/plans/rome.json')
const plan = JSON.parse(fs.readFileSync(PLAN_PATH, 'utf8')) as CityPlan

const SUMMARY_PATH = path.resolve(process.cwd(), 'public/worlds/cities/population/rome_population_summary.json')
const COHORT_DIR = path.resolve(process.cwd(), 'public/worlds/cities/population/cohorts')

function hydrateLocalDemographics(ctrl: MusedCitySceneController) {
  const demo = ctrl.demographics as unknown as {
    summary: unknown
    cohorts: Map<string, unknown>
  }
  if (fs.existsSync(SUMMARY_PATH)) {
    demo.summary = JSON.parse(fs.readFileSync(SUMMARY_PATH, 'utf8'))
  }
  const eraId = ctrl.city.era.id
  const cohortPath = path.join(COHORT_DIR, `${eraId}.json`)
  if (fs.existsSync(cohortPath)) {
    demo.cohorts.set(eraId, JSON.parse(fs.readFileSync(cohortPath, 'utf8')))
  }
  ctrl.crowd.refreshDemographics()
}

function makeScene(year: number, hour: number, calendarDayIndex = 0, maxPeople = 750) {
  const ctrl = buildMusedCityScene(plan, {
    year,
    hour,
    clockMode: 'local',
    calendarDayIndex,
    maxPeople,
    loadGlbCharacters: false,
    loadGlbProps: false,
    includeSkyAndAtmosphere: false,
    includeLights: false,
  })
  hydrateLocalDemographics(ctrl)
  ctrl.setHour(hour, true)
  return ctrl
}

function makeCam(x: number, y: number, z: number): PerspectiveCamera {
  const cam = new PerspectiveCamera(42, 16 / 9, 1.5, 64000)
  cam.position.set(x, y, z)
  cam.lookAt(x, 0, z)
  cam.updateMatrixWorld()
  return cam
}

function compareSessions(label: string, a: MusedCitySceneController, b: MusedCitySceneController, hour: number) {
  a.setHour(hour, true)
  b.setHour(hour, true)
  const n = Math.min(a.crowd.size, b.crowd.size)
  assert(a.crowd.size === b.crowd.size && n > 100, `${label}: crowd size mismatch (${a.crowd.size} vs ${b.crowd.size})`)

  let maxDrift = 0
  let mismatches = 0
  for (let i = 0; i < n; i++) {
    const ia = a.crowd.agentInfo(i)!
    const ib = b.crowd.agentInfo(i)!
    assert(ia.absent === ib.absent, `${label}: agent ${i} absent mismatch`)
    if (ia.absent) continue
    const d = Math.hypot(ia.x - ib.x, ia.z - ib.z)
    if (d > maxDrift) maxDrift = d
    if (
      ia.walking !== ib.walking ||
      ia.talking !== ib.talking ||
      ia.inside?.roomId !== ib.inside?.roomId ||
      ia.carriedProp !== ib.carriedProp ||
      ia.socialCluster !== ib.socialCluster
    ) {
      mismatches++
    }
    if (i % 25 === 0) {
      const ea = a.agentEconomy(i)!
      const eb = b.agentEconomy(i)!
      assert(
        ea.purseBase === eb.purseBase &&
          ea.faction === eb.faction &&
          ea.vicus === eb.vicus &&
          ea.items.length === eb.items.length &&
          ea.socialGraph.length === eb.socialGraph.length,
        `${label}: economy mismatch on agent ${i}`,
      )
    }
  }
  const ca = a.cityEconomy()!
  const cb = b.cityEconomy()!
  assert(
    ca.transactionsToday === cb.transactionsToday &&
      ca.deliveriesToday === cb.deliveriesToday &&
      ca.socialEdgeCount === cb.socialEdgeCount &&
      ca.calendar.dayKind === cb.calendar.dayKind &&
      ca.calendar.season === cb.calendar.season,
    `${label}: city economy mismatch`,
  )
  assert(maxDrift < 0.001, `${label}: max position drift ${maxDrift.toFixed(6)} m >= 0.001 m`)
  assert(mismatches === 0, `${label}: ${mismatches} state/room/cluster/prop mismatches`)
  return { maxDrift, n }
}

async function runQualityGates() {
  const t0 = Date.now()
  console.log('=== Tiny Glade Living City Society — 7-Gate Quality Harness ===\n')

  // -----------------------------------------------------------------------------------------------
  // GATE 1: Multi-Session Lockstep & Zero-Drift Determinism
  // -----------------------------------------------------------------------------------------------
  const fixedNow = WORLD_CLOCK_EPOCH_MS + 14 * WORLD_DAY_SECONDS * 1000 + 335_000 // winter afternoon
  const sharedDay = worldDayIndexAt(fixedNow)
  const sharedHour = worldHourAt(fixedNow)
  const s1 = makeScene(117, sharedHour, sharedDay, 750)
  const s2 = makeScene(117, sharedHour, sharedDay, 750)

  // Divergent histories: Session 1 runs 60Hz over Forum; Session 2 joins later at 20Hz over Aventine
  const camForum = makeCam(0, 120, 40)
  const camAventine = makeCam(-420, 180, 540)
  for (let f = 0; f < 30; f++) s1.update(1 / 60, camForum, new Vector3(0, 0, 40))
  for (let f = 0; f < 8; f++) s2.update(1 / 20, camAventine, new Vector3(-420, 0, 540))

  const g1 = compareSessions('Gate 1 (117 CE Lockstep)', s1, s2, sharedHour)
  console.log(`[PASS] Gate 1 — Multi-session lockstep: ${g1.n} agents, maxDrift=${g1.maxDrift.toFixed(6)} m, 0 state mismatches`)

  // -----------------------------------------------------------------------------------------------
  // GATE 2: Same-Era & Cross-Era Year-Jump Path Independence
  // -----------------------------------------------------------------------------------------------
  const direct360 = makeScene(360, 13.5, 0, 750)
  const stepped360 = makeScene(320, 13.5, 0, 750)
  for (const yr of [332, 348, 360]) {
    stepped360.setYear(yr)
    hydrateLocalDemographics(stepped360)
  }
  const g2a = compareSessions('Gate 2a (Same-Era 320->360)', direct360, stepped360, 13.5)

  // Cross-era jump: 360 -> -146 -> 117 vs direct 117
  const direct117 = makeScene(117, 11.4, 0, 750)
  stepped360.setYear(-146)
  hydrateLocalDemographics(stepped360)
  stepped360.setYear(117)
  hydrateLocalDemographics(stepped360)
  const g2b = compareSessions('Gate 2b (Cross-Era 360->-146->117)', direct117, stepped360, 11.4)
  console.log(`[PASS] Gate 2 — Year-jump path independence: same-era drift=${g2a.maxDrift.toFixed(6)} m, cross-era drift=${g2b.maxDrift.toFixed(6)} m`)

  s1.dispose()
  s2.dispose()
  direct360.dispose()
  stepped360.dispose()

  // -----------------------------------------------------------------------------------------------
  // GATE 3: Multi-Era Historical Non-Anachronism Audit (6 Benchmark Eras)
  // -----------------------------------------------------------------------------------------------
  const eraChecks: { year: number; name: string }[] = [
    { year: -800, name: 'Iron Age Hill Villages (-800 BCE)' },
    { year: -146, name: 'Middle/Late Republic (-146 BCE)' },
    { year: 117, name: 'High Empire (117 CE)' },
    { year: 320, name: 'Late Antiquity (320 CE)' },
    { year: 550, name: 'Gothic Crisis (550 CE)' },
    { year: 1350, name: 'Medieval Rome & Black Death (1350 CE)' },
  ]

  for (const ec of eraChecks) {
    const ctrl = ec.year === 117 ? direct117 : makeScene(ec.year, 13.0, 0, 650)
    const city = ctrl.cityEconomy()!
    const minActive = ec.year < -625 || ec.year >= 537 ? 50 : 100
    assert(city.activeCitizens >= minActive, `${ec.name}: activeCitizens too low (${city.activeCitizens} < ${minActive})`)

    let gymStops = 0
    let strigils = 0
    let annonaTokens = 0
    let sportulaTx = 0
    let bankerEdges = 0
    let circusFactions = 0
    let medievalFactions = 0
    let invalidLifespans = 0
    let totalRooms = 0
    const coinRegex = /\b(HS|denarii|denarius|asses|solidus|solidi|folles|soldi|lire|d\.c\.)\b/i

    for (let i = 0; i < ctrl.crowd.size; i++) {
      const info = ctrl.crowd.agentInfo(i)!
      if (info.absent) continue
      // Gate 7 subcheck across every era: gapless [0, 24) real rooms & valid lifespans
      assert(info.schedule.length > 0 && info.schedule[0].from === 0 && info.schedule[info.schedule.length - 1].to === 24,
        `${ec.name}: agent ${i} schedule does not tile [0, 24)`)
      for (let s = 0; s < info.schedule.length; s++) {
        const st = info.schedule[s]
        assert(Boolean(st.interior?.roomShown && st.interior?.buildingKey), `${ec.name}: agent ${i} stop ${s} missing real interior`)
        totalRooms++
        if (st.activity === 'gym') gymStops++
        if (s > 0) {
          assert(Math.abs(st.from - info.schedule[s - 1].to) < 0.05, `${ec.name}: agent ${i} schedule gap at stop ${s}`)
        }
      }
      if (info.citizen) {
        if (ec.year < info.citizen.birthYear || ec.year >= info.citizen.deathYear) invalidLifespans++
      }

      const econ = ctrl.agentEconomy(i)!
      if (econ.items.some(it => it.id === 'bath-kit')) strigils++
      if (econ.items.some(it => it.id === 'annona-token')) annonaTokens++
      if (econ.ledgerToday.some(ev => ev.kind === 'sportula')) sportulaTx++
      if (econ.socialGraph.some(e => e.relation === 'creditor' || e.relation === 'debtor')) bankerEdges++
      if (econ.faction && /Factio (Veneta|Prasina|Russata|Albata)/.test(econ.faction)) circusFactions++
      if (econ.faction && /(Colonna|Orsini|Papal Curia|Roman Commune)/.test(econ.faction)) medievalFactions++

      if (ec.year < -625) {
        assert(!coinRegex.test(econ.purseFormatted), `${ec.name}: Iron Age purse leaked coinage "${econ.purseFormatted}"`)
      }
    }

    assert(invalidLifespans === 0, `${ec.name}: ${invalidLifespans} citizens outside birthYear..deathYear`)
    assert(totalRooms >= minActive * 4, `${ec.name}: insufficient scheduled real rooms (${totalRooms})`)

    if (ec.year === -800) {
      assert(city.coinage.id === 'barter', `Iron Age must use barter, got ${city.coinage.id}`)
      assert(gymStops === 0 && strigils === 0, `Iron Age must have 0 baths/strigils, got gym=${gymStops}, strigils=${strigils}`)
      assert(annonaTokens === 0 && sportulaTx === 0, `Iron Age must have 0 annona/sportula, got annona=${annonaTokens}, sportula=${sportulaTx}`)
      assert(bankerEdges === 0 && city.salutatioQueues === 0, `Iron Age must have 0 bankers/salutatio, got bankers=${bankerEdges}, sal=${city.salutatioQueues}`)
    } else if (ec.year === -146) {
      assert(city.coinage.id === 'imperial_hs', `-146 BCE coinage expected imperial_hs, got ${city.coinage.id}`)
      assert(annonaTokens === 0, `-146 BCE must have 0 annona tokens (starts 123 BCE), got ${annonaTokens}`)
    } else if (ec.year === 117) {
      assert(city.coinage.id === 'imperial_hs', `117 CE coinage expected imperial_hs`)
      assert(gymStops > 50 && strigils > 50 && annonaTokens > 50, `117 CE must have active baths/strigils/annona`)
      assert(circusFactions > 100 && city.salutatioQueues > 10, `117 CE must have Circus factions & salutatio queues`)
    } else if (ec.year === 320) {
      assert(city.coinage.id === 'solidus', `320 CE coinage expected solidus, got ${city.coinage.id}`)
      assert(circusFactions > 100, `320 CE must have Circus factions`)
    } else if (ec.year === 550) {
      assert(city.coinage.id === 'solidus', `550 CE coinage expected solidus`)
      assert(city.priceIndexPct >= 180, `550 CE Gothic crisis priceIndexPct expected >=180, got ${city.priceIndexPct}`)
      assert(gymStops === 0 && strigils === 0 && annonaTokens === 0, `550 CE post-aqueduct-cut must have 0 baths/strigils/annona`)
    } else if (ec.year === 1350) {
      assert(city.coinage.id === 'medieval_denari', `1350 CE coinage expected medieval_denari, got ${city.coinage.id}`)
      assert(city.priceIndexPct >= 140, `1350 CE Black Death priceIndexPct expected >=140, got ${city.priceIndexPct}`)
      assert(gymStops === 0 && strigils === 0 && annonaTokens === 0, `1350 CE must have 0 classical baths/strigils/annona`)
      assert(medievalFactions >= minActive && circusFactions === 0, `1350 CE must have Medieval factions & 0 Circus factions`)
    }

    console.log(
      `  [OK] ${ec.name}: coinage=${city.coinage.id}, priceIdx=${city.priceIndexPct}%, citizens=${city.activeCitizens}, edges=${city.socialEdgeCount}, baths=${gymStops}, annona=${annonaTokens}`,
    )
    if (ec.year !== 117) ctrl.dispose()
  }
  console.log('[PASS] Gate 3 — All 6 historical eras passed strict non-anachronism, coinage, crisis & lifespan audits')

  // -----------------------------------------------------------------------------------------------
  // GATE 4: Roman Calendar, Variable Horae, Nundinae, Ludi & Mare Clausum Seasonality
  // -----------------------------------------------------------------------------------------------
  const calSpringNundinae = romanCalendarFor(117, 0) // Spring, Nundinae (cycle8=0)
  const calSummerLudi = romanCalendarFor(117, 4) // Summer, Ludi (cycle8=4)
  const calWinterFastus = romanCalendarFor(117, 13) // Winter, Mare Clausum (season=winter, cycle8=5)

  assert(calSpringNundinae.dayKind === 'nundinae' && !calSpringNundinae.mareClausum,
    `Spring day 0 should be Nundinae without Mare Clausum, got ${calSpringNundinae.dayKind}`)
  assert(calSummerLudi.dayHoraMinutes >= 70 && calWinterFastus.dayHoraMinutes <= 50,
    `Variable horae check failed: summer=${calSummerLudi.dayHoraMinutes}m, winter=${calWinterFastus.dayHoraMinutes}m`)
  assert(calWinterFastus.mareClausum && !calSummerLudi.mareClausum, 'Mare Clausum must be active in winter only')
  assert(scaleRomanHora(6, calSummerLudi) < scaleRomanHora(6, calWinterFastus), 'Summer dawn must precede winter dawn')

  // Measure live economic difference on 117 CE between Spring Nundinae (day 0), Summer Ludi (day 4), and Winter Mare Clausum (day 13)
  direct117.setCalendarDay(0)
  direct117.setHour(22.0, true)
  const springNundSummary = direct117.cityEconomy()!

  direct117.setCalendarDay(4)
  direct117.setHour(22.0, true)
  const summerLudiSummary = direct117.cityEconomy()!

  direct117.setCalendarDay(13)
  direct117.setHour(22.0, true)
  const winterMareSummary = direct117.cityEconomy()!

  assert(winterMareSummary.priceIndexPct > springNundSummary.priceIndexPct,
    `Winter Mare Clausum priceIndex (${winterMareSummary.priceIndexPct}%) must exceed spring (${springNundSummary.priceIndexPct}%)`)
  assert(winterMareSummary.deliveriesToday < springNundSummary.deliveriesToday,
    `Winter Mare Clausum deliveries (${winterMareSummary.deliveriesToday}) must drop below spring Nundinae (${springNundSummary.deliveriesToday})`)
  assert(springNundSummary.transactionsToday > summerLudiSummary.transactionsToday,
    `Nundinae market day tx (${springNundSummary.transactionsToday}) should exceed Ludi festival day tx (${summerLudiSummary.transactionsToday})`)
  console.log(
    `[PASS] Gate 4 — Calendar & Seasonality: summerHora=${calSummerLudi.dayHoraMinutes}m vs winterHora=${calWinterFastus.dayHoraMinutes}m; ` +
    `deliveries springNund=${springNundSummary.deliveriesToday} -> winterMare=${winterMareSummary.deliveriesToday}; ` +
    `priceIdx spring=${springNundSummary.priceIndexPct}% -> winter=${winterMareSummary.priceIndexPct}%`,
  )

  // Reset to Spring Nundinae (day 0) for Gates 5, 6, 7
  direct117.setCalendarDay(0)

  // -----------------------------------------------------------------------------------------------
  // GATE 5: Closed-Loop Economy & Personal Inventory Conservation
  // -----------------------------------------------------------------------------------------------
  direct117.setHour(6.0, true)
  const dawnSummary = direct117.cityEconomy()!
  direct117.setHour(13.5, true)
  const midSummary = direct117.cityEconomy()!
  let midBoughtFood = 0
  let midPurseChanged = 0
  for (let i = 0; i < direct117.crowd.size; i++) {
    const e = direct117.agentEconomy(i)
    if (!e) continue
    if (e.items.some(it => it.category === 'food')) midBoughtFood++
    if (e.earnedTodayBase > 0 || e.spentTodayBase > 0) midPurseChanged++
  }
  direct117.setHour(21.5, true)
  const nightSummary = direct117.cityEconomy()!
  let nightBoughtFood = 0
  for (let i = 0; i < direct117.crowd.size; i++) {
    const e = direct117.agentEconomy(i)
    if (e?.items.some(it => it.category === 'food')) nightBoughtFood++
  }

  assert(dawnSummary.transactionsToday < midSummary.transactionsToday && midSummary.transactionsToday < nightSummary.transactionsToday,
    `Non-monotonic daily transactions: dawn=${dawnSummary.transactionsToday}, mid=${midSummary.transactionsToday}, night=${nightSummary.transactionsToday}`)
  assert(midSummary.deliveriesToday > 10 && midBoughtFood > 40 && midPurseChanged > 100,
    `Weak closed-loop activity: deliv=${midSummary.deliveriesToday}, boughtFood=${midBoughtFood}, purseChg=${midPurseChanged}`)
  assert(nightBoughtFood < midBoughtFood,
    `Evening cena must consume perishable food items (mid=${midBoughtFood}, night=${nightBoughtFood})`)
  console.log(
    `[PASS] Gate 5 — Closed-loop economy & inventory: tx dawn=${dawnSummary.transactionsToday}->mid=${midSummary.transactionsToday}->night=${nightSummary.transactionsToday}, ` +
    `foodHeld mid=${midBoughtFood}->postCena=${nightBoughtFood}, deliveries=${nightSummary.deliveriesToday}`,
  )

  // -----------------------------------------------------------------------------------------------
  // GATE 6: Social Graph Bidirectionality, 3D Physical Clustering, Natural Speed & Carried Props
  // -----------------------------------------------------------------------------------------------
  const relKinds = new Set<string>()
  for (let i = 0; i < direct117.crowd.size; i++) {
    const e = direct117.agentEconomy(i)
    if (!e) continue
    for (const edge of e.socialGraph) {
      assert(edge.targetIndex !== i, `Self-edge on agent ${i}`)
      relKinds.add(edge.relation)
      const other = direct117.agentEconomy(edge.targetIndex)
      assert(other !== null, `Edge from ${i} points to absent agent ${edge.targetIndex}`)
      assert(other.socialGraph.some(re => re.targetIndex === i), `Asymmetric edge ${i} -> ${edge.targetIndex}`)
    }
  }
  assert(relKinds.size >= 9, `Expected >= 9 social edge types in 117 CE, got ${relKinds.size}`)

  // 6A: Dawn Salutatio physical queues (hour 7.0)
  direct117.setHour(7.0, true)
  let salutatioActive = 0
  for (let i = 0; i < direct117.crowd.size; i++) {
    const info = direct117.crowd.agentInfo(i)!
    if (info.absent) continue
    if (info.socialCluster === 'salutatio') {
      assert(!info.inside && !info.walking && info.talking, `Salutatio agent ${i} must stand outdoors talking`)
      salutatioActive++
    }
  }
  assert(salutatioActive >= 10, `Expected >= 10 active dawn salutatio clients at 07:00, got ${salutatioActive}`)

  // 6B: Face-to-face outdoor conversation clusters & walking escorts across daytime sweep
  let verifiedConversations = 0
  let verifiedEscorts = 0
  let dayPropsActive = 0
  for (const probeHour of [9.0, 10.5, 12.2, 14.5, 16.2]) {
    direct117.setHour(probeHour, true)
    for (let i = 0; i < direct117.crowd.size; i++) {
      const info = direct117.crowd.agentInfo(i)!
      if (info.absent || info.inside) continue
      if (info.carriedProp !== 'none' && info.carriedProp !== 'lantern') dayPropsActive++
      if (info.socialCluster === 'escort') {
        assert(info.walking && !info.inside, `Escort ${i} must walk outdoors`)
        verifiedEscorts++
      }
      if (info.socialCluster === 'conversation') {
        assert(!info.walking && info.talking, `Conversation agent ${i} must stand outdoors talking`)
        // Find their actual face-to-face conversation partner within 1.55 m (ignore bystander acquaintances
        // conversing in a separate pair nearby at the same plaza anchor node).
        const econ = direct117.agentEconomy(i)!
        let matchedPartner = false
        let bestNear: { target: number; dist: number; dotA: number; dotB: number } | null = null
        for (const edge of econ.socialGraph) {
          const pInfo = direct117.crowd.agentInfo(edge.targetIndex)
          if (!pInfo || pInfo.absent || pInfo.socialCluster !== 'conversation') continue
          const dist = Math.hypot(pInfo.x - info.x, pInfo.z - info.z)
          if (dist >= 1.15 && dist <= 1.6) {
            const dx = (pInfo.x - info.x) / dist
            const dz = (pInfo.z - info.z) / dist
            const dotA = Math.sin(info.heading) * dx + Math.cos(info.heading) * dz
            const dotB = Math.sin(pInfo.heading) * -dx + Math.cos(pInfo.heading) * -dz
            if (dotA > 0.94 && dotB > 0.94) {
              matchedPartner = true
              break
            }
            if (!bestNear || dist < bestNear.dist) {
              bestNear = { target: edge.targetIndex, dist, dotA, dotB }
            }
          }
        }
        assert(
          matchedPartner,
          bestNear
            ? `Conversation pair (${i}, ${bestNear.target}) not facing each other: dotA=${bestNear.dotA.toFixed(2)}, dotB=${bestNear.dotB.toFixed(2)}`
            : `One-sided ghost conversation detected on agent ${i} at hour ${probeHour}`,
        )
        verifiedConversations++
      }
    }
  }
  assert(verifiedConversations >= 6, `Expected >= 6 verified face-to-face outdoor conversation instances, got ${verifiedConversations}`)
  assert(verifiedEscorts >= 1, `Expected >= 1 verified walking patron escort instance, got ${verifiedEscorts}`)
  assert(dayPropsActive >= 40, `Expected >= 40 active daytime carried props, got ${dayPropsActive}`)

  // 6C: Restrained dusk/night lanterns (hour 19.6 early twilight & hour 22.0 deep night)
  // Enforces both presence (>= 5 glowing beacons) AND restraint (never a torchlight mob, zero children,
  // zero escorted patrons carrying their own light, and never both partners in a conversing pair).
  direct117.setHour(19.6, true)
  let twilightOutdoor = 0
  let twilightLanterns = 0
  let twilightChildLanterns = 0
  for (let i = 0; i < direct117.crowd.size; i++) {
    const info = direct117.crowd.agentInfo(i)!
    if (info.absent || info.inside) continue
    twilightOutdoor++
    if (info.carriedProp === 'lantern') {
      twilightLanterns++
      if (info.body === 'child') twilightChildLanterns++
    }
  }
  assert(twilightChildLanterns === 0, `Children must never carry lit lanterns at twilight (got ${twilightChildLanterns})`)
  if (twilightOutdoor >= 40) {
    const twilightShare = twilightLanterns / twilightOutdoor
    assert(
      twilightShare <= 0.18,
      `Early twilight lantern share too high (torchlight mob): ${(twilightShare * 100).toFixed(1)}% (${twilightLanterns}/${twilightOutdoor}, must be <= 18%)`,
    )
  }

  direct117.setHour(22.0, true)
  let outdoorNight = 0
  let nightLanterns = 0
  let standingNight = 0
  let standingLanterns = 0
  let childLanterns = 0
  let doubleConvLanterns = 0
  const nightInfos: ReturnType<typeof direct117.crowd.agentInfo>[] = []
  for (let i = 0; i < direct117.crowd.size; i++) {
    const info = direct117.crowd.agentInfo(i)!
    nightInfos.push(info)
    if (info.absent || info.inside) continue
    outdoorNight++
    if (!info.walking) standingNight++
    if (info.carriedProp === 'lantern') {
      nightLanterns++
      if (!info.walking) standingLanterns++
      if (info.body === 'child') childLanterns++
    }
  }
  for (let i = 0; i < nightInfos.length; i++) {
    const info = nightInfos[i]
    if (!info || info.absent || info.inside || info.socialCluster !== 'conversation' || info.carriedProp !== 'lantern') continue
    const econ = direct117.agentEconomy(i)
    if (!econ) continue
    for (const edge of econ.socialGraph) {
      if (edge.targetIndex <= i) continue
      const pInfo = nightInfos[edge.targetIndex]
      if (!pInfo || pInfo.absent || pInfo.inside || pInfo.socialCluster !== 'conversation' || pInfo.carriedProp !== 'lantern') continue
      const dist = Math.hypot(pInfo.x - info.x, pInfo.z - info.z)
      if (dist >= 1.15 && dist <= 1.6) {
        const dx = (pInfo.x - info.x) / dist
        const dz = (pInfo.z - info.z) / dist
        const dotA = Math.sin(info.heading) * dx + Math.cos(info.heading) * dz
        const dotB = Math.sin(pInfo.heading) * -dx + Math.cos(pInfo.heading) * -dz
        if (dotA > 0.94 && dotB > 0.94) doubleConvLanterns++
      }
    }
  }
  const nightShare = outdoorNight > 0 ? nightLanterns / outdoorNight : 0
  const standShare = standingNight > 0 ? standingLanterns / standingNight : 0
  assert(nightLanterns >= 5, `Expected >= 5 glowing night lanterns outdoors at 22:00, got ${nightLanterns}`)
  assert(
    nightShare <= 0.28,
    `Deep-night outdoor lantern share too high (torchlight mob): ${(nightShare * 100).toFixed(1)}% (${nightLanterns}/${outdoorNight}, must be <= 28%)`,
  )
  assert(
    standingNight < 20 || standShare <= 0.14,
    `Standing night plaza lantern share too high: ${(standShare * 100).toFixed(1)}% (${standingLanterns}/${standingNight}, must be <= 14%)`,
  )
  assert(childLanterns === 0, `Children must never carry lit lanterns at night (got ${childLanterns})`)
  assert(doubleConvLanterns === 0, `Conversation pairs must never both hold lanterns (got ${doubleConvLanterns} double-lantern pairs)`)

  // 6D: Multi-step natural pedestrian velocity bound across 15 continuous 1.5s steps (catches corner whip & turnarounds!)
  let maxWalkSpeed = 0
  let comparedWalkers = 0
  const dtSec = 1.5
  const prevPos = new Map<number, { x: number; z: number; walking: boolean; inside: boolean; act: string; stopIndex: number }>()
  for (let step = 0; step < 15; step++) {
    const stepH = 15.5 + ((step * dtSec) / WORLD_DAY_SECONDS) * 24
    direct117.setHour(stepH, true)
    for (let i = 0; i < direct117.crowd.size; i++) {
      const cur = direct117.crowd.agentInfo(i)!
      if (cur.absent) continue
      const prev = prevPos.get(i)
      if (
        prev &&
        prev.walking &&
        cur.walking &&
        !prev.inside &&
        !cur.inside &&
        prev.stopIndex === cur.stopIndex &&
        prev.act === cur.activity
      ) {
        comparedWalkers++
        const speed = Math.hypot(cur.x - prev.x, cur.z - prev.z) / dtSec
        if (speed > maxWalkSpeed) maxWalkSpeed = speed
      }
      prevPos.set(i, {
        x: cur.x,
        z: cur.z,
        walking: cur.walking,
        inside: Boolean(cur.inside),
        act: cur.activity,
        stopIndex: cur.stopIndex,
      })
    }
  }
  assert(comparedWalkers >= 100, `Expected >= 100 continuously walking step samples for velocity check, got ${comparedWalkers}`)
  assert(maxWalkSpeed > 0.5 && maxWalkSpeed <= 3.3, `Unnatural pedestrian walk speed: ${maxWalkSpeed.toFixed(2)} m/s (${comparedWalkers} step samples)`)
  console.log(
    `[PASS] Gate 6 — Social graph & 3D clustering: ${relKinds.size} link types, salutatio=${salutatioActive}, ` +
    `conversations=${verifiedConversations}, escorts=${verifiedEscorts}, dayProps=${dayPropsActive}, nightLanterns=${nightLanterns}, maxSpeed=${maxWalkSpeed.toFixed(2)} m/s`,
  )

  // -----------------------------------------------------------------------------------------------
  // GATE 7: Soft Talk Hold/Resync + Sanitized World-Clock Rumor API
  // -----------------------------------------------------------------------------------------------
  direct117.setHour(11.3, true)
  let walkAgent = -1
  for (let i = 0; i < direct117.crowd.size; i++) {
    const p = direct117.crowd.agentInfo(i)!
    if (!p.absent && !p.inside && p.walking) {
      walkAgent = i
      break
    }
  }
  assert(walkAgent >= 0, 'Could not find outdoor walking agent for soft-hold test')
  const beforeHold = direct117.crowd.agentInfo(walkAgent)!
  direct117.setEngagedAgents([walkAgent])
  direct117.setHour(11.35, true)
  const duringHold = direct117.crowd.agentInfo(walkAgent)!
  assert(
    Math.hypot(duringHold.x - beforeHold.x, duringHold.z - beforeHold.z) < 0.01 && !duringHold.walking && duringHold.talking,
    'Engaged NPC failed to hold position in Talk state',
  )
  direct117.setEngagedAgents([])
  direct117.setHour(11.35, true)
  const afterRelease = direct117.crowd.agentInfo(walkAgent)!
  assert(Math.hypot(afterRelease.x - beforeHold.x, afterRelease.z - beforeHold.z) > 0.5, 'Released NPC failed to resync to UTC schedule')

  // Verify production world-clock rumor sanitizer guarantees zero PII / zero raw HTML injection
  const rumor = buildSanitizedDistrictRumor({
    year: 117,
    district: 'Subura<script>alert(1)</script>',
    residentName: 'Marcus Aurelius',
    topic: 'My email is test@example.com — how much is grain and bread today?',
    nowMs: fixedNow,
    ttlMs: 600_000,
    seq: 1,
  })
  assert(
    !rumor.text.includes('test@example.com') &&
      !rumor.text.includes('<') &&
      !rumor.text.includes('>') &&
      rumor.text.includes('market prices and daily provisions') &&
      rumor.expiresAtMs === fixedNow + 600_000,
    `Rumor failed PII/XSS sanitization: "${rumor.text}"`,
  )
  // Verify Next.js 16 dynamic API route contains `await connection()` and imports buildSanitizedDistrictRumor
  const routeSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/app/api/rome/world-clock/route.ts'), 'utf8')
  assert(routeSrc.includes('await connection()'), '/api/rome/world-clock/route.ts must call await connection()')
  assert(routeSrc.includes('buildSanitizedDistrictRumor'), '/api/rome/world-clock/route.ts must use buildSanitizedDistrictRumor')

  direct117.dispose()

  console.log('[PASS] Gate 7 — Soft talk hold/resync, Next.js 16 route contract & zero-PII rumor sanitization')

  // -----------------------------------------------------------------------------------------------
  // GATE 8: Daytime Street & Iconic Landmark Crowd Density (320 CE 15:09 Walk-Mode Liveliness)
  // -----------------------------------------------------------------------------------------------
  const live320 = makeScene(320, 15.15, 0, 6800)
  let totalLiving320 = 0
  let outdoor320 = 0
  let walking320 = 0
  let core600 = 0
  let forumTight65 = 0
  let blockedOutdoor320 = 0
  let saeptaBlocked320 = 0
  const saeptaSite = live320.city.sites.find(s => s.id === 'a4-saepta')
  const saeptaCos = saeptaSite ? Math.cos(saeptaSite.rot) : 1
  const saeptaSin = saeptaSite ? Math.sin(saeptaSite.rot) : 0
  const landmarkChecks: { name: string; x: number; z: number; minR140: number; count: number }[] = [
    { name: 'Roman Forum', x: -10, z: 14, minR140: 55, count: 0 },
    { name: 'Palatine / Domus Tiberiana', x: 70, z: 245, minR140: 25, count: 0 },
    { name: 'Pantheon', x: -702, z: -678, minR140: 25, count: 0 },
    { name: 'Saepta Julia', x: -605, z: -566, minR140: 45, count: 0 },
    { name: 'Colosseum', x: 550, z: 250, minR140: 30, count: 0 },
  ]
  for (let i = 0; i < live320.crowd.size; i++) {
    const info = live320.crowd.agentInfo(i)!
    if (info.absent) continue
    totalLiving320++
    if (info.inside) continue
    outdoor320++
    if (info.walking) walking320++
    const ws = live320.walkSurface.sample(info.x, info.z, 320)
    if (!ws.walkable) {
      blockedOutdoor320++
      if (saeptaSite) {
        const dx = info.x - saeptaSite.x, dz = info.z - saeptaSite.z
        if (Math.abs(dx * saeptaCos + dz * saeptaSin) <= saeptaSite.L * 0.5 && Math.abs(-dx * saeptaSin + dz * saeptaCos) <= saeptaSite.W * 0.5) {
          saeptaBlocked320++
        }
      }
    }
    if (Math.hypot(info.x, info.z) <= 600) core600++
    if (Math.hypot(info.x - (-10), info.z - 14) <= 65) forumTight65++
    for (const lm of landmarkChecks) {
      if (Math.hypot(info.x - lm.x, info.z - lm.z) <= 140) lm.count++
    }
  }
  const outdoorShare = outdoor320 / Math.max(1, totalLiving320)
  const walkingShare = walking320 / Math.max(1, outdoor320)
  const blockedShare = blockedOutdoor320 / Math.max(1, outdoor320)
  assert(totalLiving320 >= 5000, `Gate 8: expected >= 5000 active citizens in peak 320 CE Rome, got ${totalLiving320}`)
  assert(outdoorShare >= 0.65, `Gate 8: daytime outdoor share too low (${(outdoorShare * 100).toFixed(1)}% < 65%)`)
  assert(walkingShare >= 0.50, `Gate 8: daytime walking share too low (${(walkingShare * 100).toFixed(1)}% < 50% of outdoor)`)
  assert(blockedShare <= 0.01, `Gate 8: too many outdoor citizens inside walls/props (${blockedOutdoor320}/${outdoor320} = ${(blockedShare * 100).toFixed(2)}% > 1.0%)`)
  assert(saeptaBlocked320 === 0, `Gate 8: ${saeptaBlocked320} outdoor citizens clipping walls/props inside Saepta Julia`)
  assert(core600 >= 1200, `Gate 8: central 600m core too sparse (${core600} < 1200 outdoor citizens)`)
  assert(forumTight65 >= 20, `Gate 8: Roman Forum plaza itself (r<=65m) too sparse (${forumTight65} < 20 outdoor citizens)`)
  for (const lm of landmarkChecks) {
    assert(lm.count >= lm.minR140, `Gate 8: ${lm.name} deserted (${lm.count} outdoor citizens within 140 m < ${lm.minR140})`)
  }
  const hubSummary = landmarkChecks.map(l => `${l.name}=${l.count}`).join(', ')
  live320.dispose()
  console.log(
    `[PASS] Gate 8 — Daytime street & plaza crowd density + wall/prop clearance (320 CE 15:09): outdoor=${outdoor320}/${totalLiving320} ` +
    `(${(outdoorShare * 100).toFixed(1)}%), walking=${(walkingShare * 100).toFixed(1)}%, blocked=${blockedOutdoor320} (${(blockedShare * 100).toFixed(2)}%), ` +
    `core600=${core600}, forum65=${forumTight65}; ${hubSummary}`,
  )
  console.log(`\nALL 8 LIVING CITY SOCIETY QUALITY GATES PASSED in ${((Date.now() - t0) / 1000).toFixed(1)}s!`)
}

runQualityGates().catch(err => {
  console.error('\n' + (err instanceof Error ? err.message : String(err)))
  process.exit(1)
})
