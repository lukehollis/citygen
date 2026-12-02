/**
 * Verification suite for lightweight networked NPC & day-plan synchronization in Rome:
 *   1. Two independent sessions with different join times, camera paths, and frame rates (`dt`)
 *      place 100% of active NPCs at identical coordinates, headings, rooms, and day-plan stops
 *      for any shared world-clock timestamp.
 *   2. Same-era year jumps are 100% path-independent (scrubbing 320 → 335 → 350 → 360 CE produces
 *      the exact same NPCs, jobs, schedules, and positions as opening directly on 360 CE).
 *   3. Cross-era year jumps are 100% path-independent (jumping 320 CE → -146 BCE → 117 CE produces
 *      the exact same NPCs, schedules, and positions as opening directly on 117 CE).
 *   4. Outdoor walking speeds stay natural (no supersonic sprinting), streets have lively walking
 *      and talking crowds, and interiors have real scheduled occupants.
 *   5. Soft networked talk-engagement pauses an outdoor NPC in Talk pose and cleanly releases
 *      them back onto their canonical day-plan trajectory.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PerspectiveCamera, Vector3 } from 'three'
import {
  WORLD_CLOCK_EPOCH_MS,
  WORLD_DAY_SECONDS,
  buildMusedCityScene,
  estimateClockOffsetMs,
  worldHourAt,
  type CityPlan,
  type MusedCitySceneController,
  type RomanEraCohort,
  type RomanPopulationSummary,
} from '../src/worlds/cities/engine'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const plan = JSON.parse(readFileSync(path.join(ROOT, 'public/worlds/cities/plans/rome.json'), 'utf8')) as CityPlan
const summary = JSON.parse(
  readFileSync(path.join(ROOT, 'public/worlds/cities/population/rome_demographics_summary.json'), 'utf8'),
) as RomanPopulationSummary

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`)
}

function hydrateEra(ctrl: MusedCitySceneController) {
  ctrl.demographics.hydrateSummary(summary)
  const eraId = ctrl.city.era.id
  const cohortPath = path.join(ROOT, `public/worlds/cities/population/cohorts/${eraId}.json`)
  const cohort = JSON.parse(readFileSync(cohortPath, 'utf8')) as RomanEraCohort
  ctrl.demographics.hydrateCohort(cohort)
  ctrl.crowd.refreshDemographics()
}

function makeSession(year: number, hour: number): MusedCitySceneController {
  const ctrl = buildMusedCityScene(plan, {
    year,
    hour,
    clockMode: 'local',
    daySeconds: WORLD_DAY_SECONDS,
    maxBuildings: 16000,
    maxPeople: 360,
    loadGlbCharacters: false,
    loadGlbProps: false,
    includeSkyAndAtmosphere: false,
    includeLights: false,
  })
  hydrateEra(ctrl)
  ctrl.setHour(hour, true)
  return ctrl
}

function assertCrowdsMatch(
  a: MusedCitySceneController,
  b: MusedCitySceneController,
  label: string,
) {
  assert(a.crowd.size === b.crowd.size, `${label}: size mismatch ${a.crowd.size} vs ${b.crowd.size}`)
  let checked = 0
  let maxDist = 0
  for (let i = 0; i < a.crowd.size; i++) {
    const ia = a.crowd.agentInfo(i)
    const ib = b.crowd.agentInfo(i)
    assert(ia && ib, `${label}: missing agentInfo(${i})`)
    assert(ia.absent === ib.absent, `${label}: agent ${i} absent mismatch`)
    if (ia.absent) continue
    assert(ia.citizen?.id === ib.citizen?.id, `${label}: agent ${i} citizen mismatch (${ia.citizen?.id} vs ${ib.citizen?.id})`)
    assert(ia.body === ib.body, `${label}: agent ${i} body mismatch`)
    assert(ia.schedule.length === ib.schedule.length, `${label}: agent ${i} schedule length mismatch`)
    assert(ia.work?.lot === ib.work?.lot && ia.work?.node === ib.work?.node, `${label}: agent ${i} work mismatch`)
    assert(ia.inside?.buildingKey === ib.inside?.buildingKey && ia.inside?.roomId === ib.inside?.roomId, `${label}: agent ${i} room mismatch`)
    assert(ia.activity === ib.activity, `${label}: agent ${i} activity mismatch (${ia.activity} vs ${ib.activity})`)
    const dist = Math.hypot(ia.x - ib.x, ia.y - ib.y, ia.z - ib.z)
    if (dist > maxDist) maxDist = dist
    assert(dist < 1e-3, `${label}: agent ${i} position diverged by ${dist.toFixed(4)} m`)

    // Verify social graph, personal inventory, coin purse & daily ledger match identically across sessions!
    const ea = a.agentEconomy(i)
    const eb = b.agentEconomy(i)
    assert(ea && eb, `${label}: missing agentEconomy(${i})`)
    assert(ea.purseBase === eb.purseBase, `${label}: agent ${i} purse mismatch (${ea.purseBase} vs ${eb.purseBase})`)
    assert(ea.collegium === eb.collegium, `${label}: agent ${i} collegium mismatch`)
    assert(ea.items.length === eb.items.length, `${label}: agent ${i} inventory count mismatch`)
    assert(
      ea.items.every((it, idx) => it.id === eb.items[idx].id && it.qty === eb.items[idx].qty),
      `${label}: agent ${i} inventory item mismatch`,
    )
    assert(ea.socialGraph.length === eb.socialGraph.length, `${label}: agent ${i} socialGraph length mismatch`)
    assert(
      ea.socialGraph.every((e, idx) => e.targetIndex === eb.socialGraph[idx].targetIndex && e.relation === eb.socialGraph[idx].relation),
      `${label}: agent ${i} socialGraph edge mismatch`,
    )
    assert(ea.ledgerToday.length === eb.ledgerToday.length, `${label}: agent ${i} ledger count mismatch`)
    assert(ea.encountersToday.length === eb.encountersToday.length, `${label}: agent ${i} encounters count mismatch`)
    checked++
  }
  const ca = a.cityEconomy()
  const cb = b.cityEconomy()
  assert(ca && cb, `${label}: missing cityEconomy()`)
  assert(
    ca.socialEdgeCount === cb.socialEdgeCount &&
      ca.transactionsToday === cb.transactionsToday &&
      ca.deliveriesToday === cb.deliveriesToday &&
      ca.encountersToday === cb.encountersToday,
    `${label}: cityEconomy summary mismatch`,
  )
  console.log(
    `✓ ${label}: ${checked}/${a.crowd.size} NPCs matched identically (max Δpos = ${maxDist.toFixed(6)} m, ${ca.socialEdgeCount} social ties, ${ca.transactionsToday} tx, ${ca.deliveriesToday} carts)`,
  )
}

// 0. Clock math & NTP offset check
const offset = estimateClockOffsetMs(1000, 1080, 1540)
assert(offset === 500, `Expected NTP offset 500ms, got ${offset}`)
const h0 = worldHourAt(WORLD_CLOCK_EPOCH_MS)
const hHalf = worldHourAt(WORLD_CLOCK_EPOCH_MS + (WORLD_DAY_SECONDS * 1000) / 2)
assert(Math.abs(h0) < 1e-9 && Math.abs(hHalf - 12) < 1e-9, `worldHourAt sanity check failed: ${h0}, ${hHalf}`)
console.log(`✓ World clock anchor math & NTP RTT compensation verified (daySeconds=${WORLD_DAY_SECONDS}s)`)

// 1. Two independent sessions with different join times, camera targets, and FPS/dt steps
const camA = new PerspectiveCamera(42, 1.6, 1.5, 64000)
camA.position.set(120, 140, 180)
camA.lookAt(0, 0, 0)
camA.updateMatrixWorld()

const camB = new PerspectiveCamera(42, 1.6, 1.5, 64000)
camB.position.set(420, 110, -260)
camB.lookAt(380, 0, -300)
camB.updateMatrixWorld()

const targetHour = 10.375
const sessA = makeSession(320, 8.2)
// Session A ticks 45 frames at 60fps from 08:12 while roaming around the Forum
for (let f = 0; f < 45; f++) {
  sessA.update(0.016, camA, new Vector3(0, 0, 0))
}
// Then jumps to the shared target hour (simulating live clock advancing over 90s while tab slept)
sessA.setHour(targetHour, false)
sessA.update(0, camA, new Vector3(0, 0, 0))

const sessB = makeSession(320, targetHour)
// Session B joins fresh at targetHour looking at Subura, ticking 6 coarse frames with dt=0
for (let f = 0; f < 6; f++) {
  sessB.update(0, camB, new Vector3(380, 0, -300))
}
assertCrowdsMatch(sessA, sessB, 'Two independent sessions (320 CE, different join time/FPS/camera)')

// 2. Same-era year jump path-independence (320 -> 335 -> 350 -> 360 vs direct 360)
sessA.setYear(335)
sessA.setYear(350)
sessA.setYear(360)
sessA.setHour(14.75, true)
const sess360Direct = makeSession(360, 14.75)
assertCrowdsMatch(sessA, sess360Direct, 'Same-era year jump (320→335→350→360 CE vs direct 360 CE)')
sess360Direct.dispose()

// 3. Cross-era year jump path-independence (360 CE -> -146 BCE -> 117 CE vs direct 117 CE)
sessA.setYear(-146)
hydrateEra(sessA)
sessA.setYear(117)
hydrateEra(sessA)
sessA.setHour(16.1, true)

const sess117Direct = makeSession(117, 16.1)
assertCrowdsMatch(sessA, sess117Direct, 'Cross-era year jump (360 CE→146 BCE→117 CE vs direct 117 CE)')

// 4. Natural pedestrian speeds, lively outdoor streets, and populated interiors
let outdoors = 0
let indoors = 0
let walkingCount = 0
let talkingCount = 0
let maxStepSpeed = 0
const sampleCount = Math.min(180, sess117Direct.crowd.size)
const prevPos = new Map<number, { x: number; z: number; inside: boolean; stopIndex: number; activity: string }>()

for (let step = 0; step < 20; step++) {
  const hr = (15.5 + (step * 1.5 * 24) / WORLD_DAY_SECONDS) % 24
  sess117Direct.setHour(hr, false)
  sess117Direct.update(0, camA, new Vector3(0, 0, 0))
  for (let i = 0; i < sampleCount; i++) {
    const info = sess117Direct.crowd.agentInfo(i)
    if (!info || info.absent) continue
    if (step === 10) {
      if (info.inside) indoors++
      else outdoors++
      if (info.walking) walkingCount++
      if (info.talking) talkingCount++
    }
    const prev = prevPos.get(i)
    if (
      prev &&
      !prev.inside &&
      !info.inside &&
      info.walking &&
      prev.stopIndex === info.stopIndex &&
      prev.activity === info.activity
    ) {
      const d = Math.hypot(info.x - prev.x, info.z - prev.z)
      const speed = d / 1.5
      if (speed > maxStepSpeed) maxStepSpeed = speed
    }
    prevPos.set(i, {
      x: info.x,
      z: info.z,
      inside: Boolean(info.inside),
      stopIndex: info.stopIndex,
      activity: info.activity,
    })
  }
}
assert(outdoors >= 25, `Expected lively outdoor crowd, got ${outdoors}`)
assert(indoors >= 25, `Expected populated interiors, got ${indoors}`)
assert(walkingCount >= 10, `Expected visibly walking Romans, got ${walkingCount}`)
assert(maxStepSpeed <= 3.3, `Expected natural pedestrian speed <= 3.3 m/s, got ${maxStepSpeed.toFixed(2)} m/s`)
console.log(`✓ Natural kinematics (117 CE, 15:30): outdoors=${outdoors}, indoors=${indoors}, walking=${walkingCount}, talking=${talkingCount}, maxWalkSpeed=${maxStepSpeed.toFixed(2)} m/s`)

// 5. Soft networked talk-engagement pause + clean release back to synced day-plan
let outdoorIdx = -1
for (let i = 0; i < sess117Direct.crowd.size; i++) {
  const info = sess117Direct.crowd.agentInfo(i)
  if (info && !info.absent && !info.inside && info.walking) {
    outdoorIdx = i
    break
  }
}
assert(outdoorIdx >= 0, 'Expected at least one walking outdoor resident for engagement test')
const beforeEngage = sess117Direct.crowd.agentInfo(outdoorIdx)!
sess117Direct.setEngagedAgents([outdoorIdx])
sess117Direct.setHour(15.65, false)
sess117Direct.update(0, camA, new Vector3(0, 0, 0))
const duringEngage = sess117Direct.crowd.agentInfo(outdoorIdx)!
assert(duringEngage.talking && !duringEngage.walking, 'Engaged NPC should pause in Talk pose')
assert(Math.hypot(duringEngage.x - beforeEngage.x, duringEngage.z - beforeEngage.z) < 0.01, 'Engaged NPC should stay held while talking')

sess117Direct.setEngagedAgents([])
sess117Direct.setHour(15.72, false)
sess117Direct.update(0, camA, new Vector3(0, 0, 0))
sessA.setHour(15.72, false)
sessA.update(0, camA, new Vector3(0, 0, 0))
const afterRelease = sess117Direct.crowd.agentInfo(outdoorIdx)!
const peerCanonical = sessA.crowd.agentInfo(outdoorIdx)!
assert(
  Math.hypot(afterRelease.x - peerCanonical.x, afterRelease.z - peerCanonical.z) < 1e-3,
  'Released NPC must resync cleanly with peer session',
)
console.log(`✓ Soft talk-engagement pause & release resync verified on agent #${outdoorIdx} (${afterRelease.citizen?.name})`)

// 6. Verify bidirectional social graph integrity, live 24h inventory/purse progression, shop stock dynamics & historical coinage/crises
sess117Direct.setHour(5.2, true)
const cityDawn = sess117Direct.cityEconomy()!
sess117Direct.setHour(15.2, true)
const cityMid = sess117Direct.cityEconomy()!
sess117Direct.setHour(21.4, true)
const cityNight = sess117Direct.cityEconomy()!
assert(cityDawn.coinage.id === 'imperial_hs', `Expected Imperial HS coinage in 117 CE, got ${cityDawn.coinage.id}`)
assert(cityMid.transactionsToday > cityDawn.transactionsToday, 'Expected economic transactions to grow from dawn to afternoon')
assert(cityNight.transactionsToday >= cityMid.transactionsToday, 'Expected transactions to keep accruing into evening')
assert(cityMid.deliveriesToday > 0, 'Expected real carrier deliveries restocking shops')
assert(cityMid.encountersToday > 0, 'Expected mutual social encounters logged when linked NPCs cross paths')

const seenRelations = new Set<string>()
let agentsWithDynamicPurchases = 0
let agentsWhosePurseChanged = 0
let totalSocialEdgesChecked = 0
for (let i = 0; i < sess117Direct.crowd.size; i++) {
  const dawnSnap = sess117Direct.crowd.agentEconomy(i, 5.2)
  const midSnap = sess117Direct.crowd.agentEconomy(i, 15.2)
  const nightSnap = sess117Direct.crowd.agentEconomy(i, 21.4)
  if (!dawnSnap || !midSnap || !nightSnap) continue
  assert(midSnap.socialGraph.length >= 1, `Active agent ${i} should have at least 1 living social tie`)
  assert(midSnap.items.length >= 1, `Active agent ${i} should have personal gear/inventory items`)
  if (midSnap.items.some(it => it.id.startsWith('bought:'))) agentsWithDynamicPurchases++
  if (nightSnap.purseBase !== dawnSnap.purseBase) agentsWhosePurseChanged++
  for (const edge of midSnap.socialGraph) {
    seenRelations.add(edge.relation)
    const peer = sess117Direct.crowd.agentEconomy(edge.targetIndex, 15.2)
    assert(peer !== null, `Social edge ${i} -> ${edge.targetIndex} points to inactive/missing agent`)
    assert(peer.socialGraph.some(pe => pe.targetIndex === i), `Social edge ${i} <-> ${edge.targetIndex} is not bidirectional`)
    totalSocialEdgesChecked++
  }
}
assert(seenRelations.has('patron') && seenRelations.has('client'), 'Expected patron-client (clientela) social ties')
assert(seenRelations.has('collegium') && seenRelations.has('neighbor'), 'Expected collegium and neighbor social ties')
assert(agentsWithDynamicPurchases >= 40, `Expected >=40 citizens carrying purchased items mid-day, got ${agentsWithDynamicPurchases}`)
assert(agentsWhosePurseChanged >= 120, `Expected >=120 citizens with live daily purse changes, got ${agentsWhosePurseChanged}`)

// Verify at least one active shop has live sales/stock/regulars
let shopsWithSales = 0
const lotCount = Math.floor(sess117Direct.city.lots.f.length / 8)
for (let lot = 0; lot < lotCount; lot++) {
  const sh = sess117Direct.crowd.shopEconomy(lot, 18.5)
  if (sh && sh.salesToday > 0 && sh.stock.length > 0) shopsWithSales++
}
assert(shopsWithSales >= 15, `Expected >=15 shops with live sales & stock tracking, got ${shopsWithSales}`)
console.log(
  `✓ Living economy & social graph verified (117 CE): ${totalSocialEdgesChecked} bidirectional links (${Array.from(seenRelations).join(', ')}), ${agentsWithDynamicPurchases} mid-day shoppers with live items, ${agentsWhosePurseChanged} purse updates, ${shopsWithSales} shops with live sales/stock, tx dawn=${cityDawn.transactionsToday}→mid=${cityMid.transactionsToday}→night=${cityNight.transactionsToday}`,
)

// Verify coinage & crisis adaptation across eras (320 CE Solidus vs 550 CE Gothic Wars Aqueduct Cut)
const c320 = sessB.cityEconomy()!
assert(c320.coinage.id === 'solidus', `Expected Solidus coinage in 320 CE, got ${c320.coinage.id}`)
sessA.setYear(550)
hydrateEra(sessA)
sessA.setHour(14.0, true)
const c550 = sessA.cityEconomy()!
assert(c550.coinage.crisisLabel?.includes('Gothic Wars'), `Expected Gothic Wars crisis in 550 CE, got ${c550.coinage.crisisLabel}`)
assert(c550.priceIndexPct >= 200, `Expected crisis price surge >=200% in 550 CE, got ${c550.priceIndexPct}%`)
console.log(`✓ Historical coinage & crisis adaptation verified (117 CE: ${cityMid.coinage.eraLabel}, 320 CE: ${c320.coinage.eraLabel}, 550 CE: ${c550.coinage.crisisLabel} @ ${c550.priceIndexPct}% prices)`)

sessA.dispose()
sessB.dispose()
sess117Direct.dispose()
console.log('\nALL NETWORKED NPC, SOCIAL GRAPH, INVENTORY & ECONOMY SYNC CHECKS PASSED!')
