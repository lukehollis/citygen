/**
 * Comprehensive verification suite for Counterfactual Reality Branching & 3D Visual States:
 *   1. Baseline invariance: toggling through multiple realities and returning to `'baseline'`
 *      restores 0 active reality shader flags, 0 overlay instances, and identical crowd/economy.
 *   2. Enemy invasion: advancing spatial breach from an outer gate, burning/invaded/ruined lots,
 *      war mortality, supply blockade, price spike, and 3D war banners/barricades/tents/invaders/flames.
 *   3. Plague outbreak: spatial SEIR wave across districts, excess mortality, quarantined lots,
 *      post-plague disrepair, emptied crowd streets, rising real wages, and 3D quarantine markers/smoke.
 *   4. Infinite money (Real Abundance vs Supply-Constrained Hyperinflation): unbounded treasury,
 *      construction boom (`under_construction` -> `flourishing`), 3D scaffolding/cranes/banners,
 *      contrasting low-price abundance against runaway nominal hyperinflation.
 *   5. Great fire lifecycle: `burning` (flames/embers/smoke) -> charred `ruined` -> `under_construction`.
 *   6. Nested recursive fork & strict pre-fork causal consistency (`baseline -> plague -> plague+infinite_money`):
 *      identical bit-for-bit to parent before `forkYear`, measurably rescues urban decay & population after.
 *   7. Full scenario coverage: famine/aqueduct cut, civil unrest, earthquake, flood, custom policy.
 *   8. Path-independence, cross-session determinism, JSON tree serialization round-trip, and
 *      counterfactual diff + tidy CSV panel exports.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PerspectiveCamera, Vector3 } from 'three'
import {
  BASELINE_REALITY_ID,
  buildMusedCityScene,
  cityUniforms,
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
const cohort320 = JSON.parse(
  readFileSync(path.join(ROOT, 'public/worlds/cities/population/cohorts/a-era-late-antiquity.json'), 'utf8'),
) as RomanEraCohort

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`)
}

const realityShaderActive = (): number => cityUniforms.uRealityActive.value

function makeSession(year = 320, hour = 14.5): MusedCitySceneController {
  const ctrl = buildMusedCityScene(plan, {
    year,
    hour,
    clockMode: 'local',
    maxBuildings: 16000,
    maxPeople: 360,
    loadGlbCharacters: false,
    loadGlbProps: false,
    includeSkyAndAtmosphere: true,
    includeLights: true,
  })
  ctrl.demographics.hydrateSummary(summary)
  ctrl.demographics.hydrateCohort(cohort320)
  ctrl.crowd.refreshDemographics()
  ctrl.setHour(hour, true)
  return ctrl
}

const cam = new PerspectiveCamera(50, 16 / 9, 1, 20000)
const focus = new Vector3(0, 20, 0)
cam.position.set(160, 180, 240)
cam.lookAt(focus)

const ctrl = makeSession(320, 14.5)
ctrl.update(0.016, cam, focus)

// 1. Capture pristine baseline state
const baseActiveCrowd = ctrl.crowd.activeCount()
const baseEcon = ctrl.cityEconomy()!
const baseFogColorHex = ctrl.fog.color.getHexString()
const baseSunIntensity = ctrl.sunLight!.intensity
const baseStats0 = ctrl.realityVisualStats()
assert(!baseStats0.active && baseStats0.flames === 0 && baseStats0.scaffolding === 0, 'Baseline must start with 0 reality visuals')
assert(realityShaderActive() === 0, 'Baseline must keep uRealityActive === 0')
console.log(`✓ Baseline 320 CE captured: activeCrowd=${baseActiveCrowd}, priceIndexPct=${baseEcon.priceIndexPct}, fog=#${baseFogColorHex}`)

// 2. Enemy Invasion & Siege
const invBranch = ctrl.forkRealityPreset('enemy_invasion', {
  id: 'inv-320',
  forkYear: 320,
  name: 'Gothic Breach at Porta Asinaria',
})
ctrl.setReality(invBranch.id)
ctrl.setYear(322)
ctrl.update(0.016, cam, focus)
const invState322 = ctrl.realityState!
const invVisuals322 = ctrl.realityVisualStats()
const invEcon322 = ctrl.cityEconomy()!
assert(!invState322.isBaseline, 'Invasion state must be non-baseline')
assert(invState322.metrics.buildingCounts.invaded > 20, `Expected >20 invaded lots, got ${invState322.metrics.buildingCounts.invaded}`)
assert(invState322.metrics.buildingCounts.burning > 5, `Expected >5 burning lots during invasion, got ${invState322.metrics.buildingCounts.burning}`)
assert(invState322.metrics.warDeaths > 0 && invState322.metrics.excessDeaths > 0, 'Invasion must drive warDeaths & excessDeaths')
assert(invState322.metrics.population < invState322.metrics.baselinePopulation, 'Invasion must shrink population vs baseline')
assert(invState322.metrics.priceIndex > 1.3, `Invasion blockade should raise prices, got ${invState322.metrics.priceIndex}`)
assert(invEcon322.priceIndexPct > baseEcon.priceIndexPct, 'LivingRomanWorld priceIndexPct must rise during invasion')
assert(realityShaderActive() === 1, 'Invasion must enable uRealityActive GPU shader path')
assert(
  invVisuals322.fieldNonZeroCells > 50 &&
    invVisuals322.banners > 0 &&
    invVisuals322.barricades > 0 &&
    invVisuals322.tents > 0 &&
    invVisuals322.invaders > 0 &&
    invVisuals322.flames > 0 &&
    invVisuals322.smokePlumes > 0,
  `Invasion 3D visuals incomplete: ${JSON.stringify(invVisuals322)}`,
)
console.log(
  `✓ Enemy Invasion (322 CE): pop=${invState322.metrics.population.toLocaleString()} (ratio=${invState322.metrics.populationRatio}), ` +
    `warDeaths=${invState322.metrics.warDeaths.toLocaleString()}, invaded=${invState322.metrics.buildingCounts.invaded}, ` +
    `burning=${invState322.metrics.buildingCounts.burning}, 3D[banners=${invVisuals322.banners}, barricades=${invVisuals322.barricades}, invaders=${invVisuals322.invaders}, flames=${invVisuals322.flames}]`,
)

// 3. Plague Outbreak (spatial SEIR + mortality + post-plague disrepair + labor-scarcity real wage surge)
const plagueBranch = ctrl.forkRealityPreset('plague_outbreak', {
  id: 'plague-320',
  forkYear: 320,
  name: 'Constantinian Great Pestilence',
})
ctrl.setYear(321)
ctrl.setReality(plagueBranch.id)
ctrl.update(0.016, cam, focus)
const plague321 = ctrl.realityState!
const plagueVis321 = ctrl.realityVisualStats()
assert(plague321.metrics.infectedShare > 0.04, `Plague 321 should have active epidemic wave, got infectedShare=${plague321.metrics.infectedShare}`)
assert(plague321.metrics.plagueDeaths > 0, 'Plague 321 must record plagueDeaths')
assert(plague321.metrics.buildingCounts.quarantined > 20, `Plague 321 should quarantine lots, got ${plague321.metrics.buildingCounts.quarantined}`)
assert(plagueVis321.quarantineMarkers > 0 && plagueVis321.smokePlumes > 0, `Plague 3D quarantine visuals missing: ${JSON.stringify(plagueVis321)}`)

ctrl.setYear(325)
ctrl.update(0.016, cam, focus)
const plague325 = ctrl.realityState!
const plagueCrowd325 = ctrl.crowd.activeCount()
assert(plague325.metrics.cumulativeExcessDeaths > 50_000, `Expected major cumulative plague excess deaths by 325, got ${plague325.metrics.cumulativeExcessDeaths}`)
assert(plague325.metrics.populationRatio < 0.85, `Plague should reduce population ratio by 325, got ${plague325.metrics.populationRatio}`)
assert(plague325.metrics.realWageIndex > 1.02, `Post-plague labor scarcity should raise real wages, got ${plague325.metrics.realWageIndex}`)
assert(plague325.metrics.buildingCounts.disrepair > 50, `Depopulation must trigger post-plague disrepair, got ${plague325.metrics.buildingCounts.disrepair}`)
assert(plagueCrowd325 < baseActiveCrowd, `Plague mortality must reduce live crowd headcount (${plagueCrowd325} vs ${baseActiveCrowd})`)
console.log(
  `✓ Plague Outbreak (321→325 CE): peakInf=${(plague321.metrics.infectedShare * 100).toFixed(1)}%, ` +
    `cumExcessDeaths=${plague325.metrics.cumulativeExcessDeaths.toLocaleString()}, popRatio=${plague325.metrics.populationRatio}, ` +
    `realWage=${plague325.metrics.realWageIndex}, disrepair=${plague325.metrics.buildingCounts.disrepair}, liveCrowd=${plagueCrowd325}/${baseActiveCrowd}`,
)

// 4. Infinite Money: Real Abundance vs Supply-Constrained Hyperinflation
const infRich = ctrl.forkRealityPreset('infinite_money', {
  id: 'infinite-rich-320',
  forkYear: 320,
})
const infHyper = ctrl.forkRealityPreset('infinite_money_hyperinflation', {
  id: 'infinite-hyper-320',
  forkYear: 320,
})

ctrl.setYear(321)
ctrl.setReality(infRich.id)
ctrl.update(0.016, cam, focus)
const rich321 = ctrl.realityState!
const richVis321 = ctrl.realityVisualStats()
assert(rich321.metrics.treasuryMode === 'infinite' && rich321.metrics.treasuryReserve === Infinity, 'Infinite money must unlock infinite treasury')
assert(rich321.metrics.buildingCounts.under_construction > 100, `Expected active construction boom in 321, got ${rich321.metrics.buildingCounts.under_construction}`)
assert(richVis321.scaffolding > 50 && richVis321.cranes > 5, `Construction boom 3D scaffolding/cranes missing: ${JSON.stringify(richVis321)}`)

ctrl.setYear(325)
ctrl.update(0.016, cam, focus)
const rich325 = ctrl.realityState!
const richVis325 = ctrl.realityVisualStats()
assert(rich325.metrics.buildingCounts.flourishing > 500, `Expected widespread flourishing lots by 325, got ${rich325.metrics.buildingCounts.flourishing}`)
assert(rich325.metrics.population > rich325.metrics.baselinePopulation, `Real-abundance boom should grow population above baseline (${rich325.metrics.population} vs ${rich325.metrics.baselinePopulation})`)
assert(rich325.metrics.priceIndex < 1.35, `Real-abundance infinite money should keep prices calm, got ${rich325.metrics.priceIndex}`)
assert(richVis325.banners > 0, 'Flourishing boom should render festive civic banners')

// Compare against supply-constrained hyperinflation at 325
ctrl.setReality(infHyper.id)
ctrl.update(0.016, cam, focus)
const hyper325 = ctrl.realityState!
assert(
  hyper325.metrics.priceIndex > rich325.metrics.priceIndex * 2.5,
  `Supply-constrained infinite money must trigger hyperinflation (${hyper325.metrics.priceIndex} vs ${rich325.metrics.priceIndex})`,
)
assert(
  hyper325.metrics.giniIndex > rich325.metrics.giniIndex,
  `Hyperinflation should widen inequality (${hyper325.metrics.giniIndex} vs ${rich325.metrics.giniIndex})`,
)
console.log(
  `✓ Infinite Money Contrast (325 CE): realAbundance[pop=${rich325.metrics.population.toLocaleString()}, price=${rich325.metrics.priceIndex}, flourishing=${rich325.metrics.buildingCounts.flourishing}, scaffolding321=${richVis321.scaffolding}, cranes321=${richVis321.cranes}] ` +
    `vs hyperinflation[price=${hyper325.metrics.priceIndex}, gini=${hyper325.metrics.giniIndex}]`,
)

// 5. Great Fire Lifecycle: burning (320) -> charred ruined (322) -> under_construction recovery (323)
const fireBranch = ctrl.forkRealityPreset('great_fire', {
  id: 'fire-320',
  forkYear: 320,
})
ctrl.setYear(320)
ctrl.setReality(fireBranch.id)
ctrl.update(0.016, cam, focus)
const fire320 = ctrl.realityState!
const fireVis320 = ctrl.realityVisualStats()
assert(fire320.metrics.buildingCounts.burning > 50, `Great fire 320 should burn >50 lots, got ${fire320.metrics.buildingCounts.burning}`)
assert(fireVis320.flames > 20 && fireVis320.embers > 10 && fireVis320.smokePlumes > 10, `Great fire 3D flames/embers/smoke missing: ${JSON.stringify(fireVis320)}`)

ctrl.setYear(322)
ctrl.update(0.016, cam, focus)
const fire322 = ctrl.realityState!
const fireVis322 = ctrl.realityVisualStats()
assert(fire322.metrics.buildingCounts.ruined > 20, `Great fire 322 should leave charred ruins, got ${fire322.metrics.buildingCounts.ruined}`)
assert(fire322.metrics.buildingCounts.under_construction > 5, `Great fire 322 should begin rebuilding, got ${fire322.metrics.buildingCounts.under_construction}`)
assert(fireVis322.rubble > 10 && fireVis322.scaffolding > 0, `Fire aftermath should display 3D rubble + scaffolding`)
console.log(
  `✓ Great Fire Lifecycle: 320[burning=${fire320.metrics.buildingCounts.burning}, flames3D=${fireVis320.flames}] → ` +
    `322[ruined=${fire322.metrics.buildingCounts.ruined}, rebuilding=${fire322.metrics.buildingCounts.under_construction}, rubble3D=${fireVis322.rubble}]`,
)

// 6. Nested Multi-Generation Fork + Strict Pre-Fork Causal Consistency
const rescueBranch = ctrl.forkRealityPreset('infinite_money', {
  id: 'plague-320-rescue-323',
  parentId: plagueBranch.id,
  forkYear: 323,
  name: 'Imperial Relief After Plague (323 CE)',
})
const lineage = ctrl.realities.getLineage(rescueBranch.id)
assert(
  lineage.map(b => b.id).join('>') === `${BASELINE_REALITY_ID}>${plagueBranch.id}>${rescueBranch.id}`,
  `Unexpected lineage: ${lineage.map(b => b.id).join('>')}`,
)
// Pre-fork year 322 MUST be bit-for-bit identical to parent `plague-320`!
const parent322 = ctrl.realities.evaluate(plagueBranch.id, 322)
const child322 = ctrl.realities.evaluate(rescueBranch.id, 322)
assert(
  parent322.metrics.population === child322.metrics.population &&
    parent322.metrics.deaths === child322.metrics.deaths &&
    parent322.metrics.averageDisrepair === child322.metrics.averageDisrepair &&
    parent322.lotBuffers.condition.every((v, idx) => v === child322.lotBuffers.condition[idx]),
  'Nested child branch MUST match parent bit-for-bit prior to child forkYear!',
)
// Post-fork year 327 MUST measurably rescue disrepair, integrity, and population!
const parent327 = ctrl.realities.evaluate(plagueBranch.id, 327)
const child327 = ctrl.realities.evaluate(rescueBranch.id, 327)
assert(
  child327.metrics.averageDisrepair < parent327.metrics.averageDisrepair &&
    child327.metrics.averageIntegrity > parent327.metrics.averageIntegrity &&
    child327.metrics.population > parent327.metrics.population,
  `Nested infinite-money rescue failed to outperform pure plague at 327 CE: child=${JSON.stringify(child327.metrics.buildingCounts)} vs parent=${JSON.stringify(parent327.metrics.buildingCounts)}`,
)
console.log(
  `✓ Nested Fork Causal Consistency: pre-fork 322 CE bit-for-bit identical; ` +
    `327 CE rescue pop=${child327.metrics.population.toLocaleString()} vs pure-plague ${parent327.metrics.population.toLocaleString()}, ` +
    `disrepair=${child327.metrics.averageDisrepair} vs ${parent327.metrics.averageDisrepair}`,
)

// 7. Additional Scenario Presets & Custom Composable Intervention
const famineB = ctrl.forkRealityPreset('aqueduct_siege_famine', { id: 'famine-320', forkYear: 320 })
const unrestB = ctrl.forkRealityPreset('civil_unrest', { id: 'unrest-320', forkYear: 320 })
const quakeB = ctrl.forkRealityPreset('earthquake', { id: 'quake-320', forkYear: 320 })
const floodB = ctrl.forkRealityPreset('tiber_flood', { id: 'flood-320', forkYear: 320 })
const customB = ctrl.forkReality({
  id: 'custom-policy-320',
  forkYear: 320,
  name: 'Sanitation & Pro-Natalist Tax Cut + Localized Riot',
  interventions: [
    {
      kind: 'policy',
      label: 'Sanitation & Tax Relief',
      startYear: 320,
      intensity: 1.0,
      params: { birthRateMult: 1.3, mortalityRateMult: 0.8, sanitationIndex: 0.5, taxRate: -0.35, migrationRate: 0.04 },
    },
    {
      kind: 'unrest',
      label: 'Localized Market Riot',
      startYear: 321,
      durationYears: 1,
      intensity: 0.65,
      target: { scope: 'point', x: 100, z: -80, radiusM: 280 },
    },
  ],
})

const mFamine = ctrl.realities.evaluate(famineB.id, 322).metrics
const mUnrest = ctrl.realities.evaluate(unrestB.id, 321).metrics
const mQuake = ctrl.realities.evaluate(quakeB.id, 320).metrics
const mFlood = ctrl.realities.evaluate(floodB.id, 320).metrics
const mCustom = ctrl.realities.evaluate(customB.id, 325).metrics
assert(mFamine.famineDeaths > 0 && mFamine.foodSecurity < 0.65 && mFamine.priceIndex > 1.8, 'Famine shock failed assertions')
assert(mUnrest.unrestIndex > 0.35 && (mUnrest.buildingCounts.burning + mUnrest.buildingCounts.disrepair) > 20, 'Civil unrest failed assertions')
assert(mQuake.buildingCounts.ruined + mQuake.buildingCounts.disrepair > 50, 'Earthquake shock failed assertions')
assert(mFlood.buildingCounts.disrepair + mFlood.buildingCounts.ruined > 10, 'Flood shock failed assertions')
assert(mCustom.population > mCustom.baselinePopulation, 'Custom pro-natalist sanitation policy should expand population')
console.log(
  `✓ All Additional Scenarios Verified: famineDeaths=${mFamine.famineDeaths}, unrest=${mUnrest.unrestIndex}, ` +
    `quakeDamaged=${mQuake.buildingCounts.ruined + mQuake.buildingCounts.disrepair}, floodDamaged=${mFlood.buildingCounts.disrepair + mFlood.buildingCounts.ruined}, ` +
    `customPolicyPopRatio=${mCustom.populationRatio}`,
)

// 8. Return to Baseline — verify 100% clean restoration
ctrl.setYear(320)
ctrl.setReality(BASELINE_REALITY_ID)
ctrl.update(0.016, cam, focus)
const restoredStats = ctrl.realityVisualStats()
assert(!restoredStats.active && restoredStats.flames === 0 && restoredStats.banners === 0 && restoredStats.fieldNonZeroCells === 0, 'Returning to baseline must zero all 3D overlays')
assert(realityShaderActive() === 0, 'Returning to baseline must set uRealityActive = 0')
assert(ctrl.crowd.activeCount() === baseActiveCrowd, `Returning to baseline must restore exact crowd count (${ctrl.crowd.activeCount()} vs ${baseActiveCrowd})`)
assert(ctrl.fog.color.getHexString() === baseFogColorHex, `Returning to baseline must restore exact fog color (#${ctrl.fog.color.getHexString()} vs #${baseFogColorHex})`)
assert(Math.abs(ctrl.sunLight!.intensity - baseSunIntensity) < 1e-6, 'Returning to baseline must restore exact sun intensity')
console.log('✓ Baseline Restoration: 0 overlays, uRealityActive=0, exact fog/sun/crowd identity restored')

// 9. Serialization Round-Trip & Cross-Session Determinism + Counterfactual Comparison & CSV Exports
const exportedJson = JSON.stringify(ctrl.realities.exportTree())
const ctrl2 = makeSession(325, 14.5)
ctrl2.realities.importTree(JSON.parse(exportedJson))
const s1 = ctrl.realities.evaluate(rescueBranch.id, 325)
const s2 = ctrl2.setReality(rescueBranch.id)
assert(
  s1.metrics.population === s2.metrics.population &&
    s1.metrics.cumulativeExcessDeaths === s2.metrics.cumulativeExcessDeaths &&
    s1.metrics.priceIndex === s2.metrics.priceIndex &&
    s1.lotBuffers.condition.every((v, idx) => v === s2.lotBuffers.condition[idx]),
  'Cross-session serialized tree replay diverged!',
)

const diff = ctrl.compareRealities(plagueBranch.id, BASELINE_REALITY_ID, [320, 321, 322, 323, 324, 325])
assert(diff.yearly.length === 6, 'Expected 6 years in counterfactual diff')
assert(diff.summary.finalDeltaPopulation < 0 && diff.summary.cumulativeLivesDelta < 0, 'Plague vs baseline diff should show negative population & lives delta')

const macroCsv = ctrl.realities.exportPanelCSV([BASELINE_REALITY_ID, plagueBranch.id, infRich.id, rescueBranch.id], [320, 322, 325])
const macroLines = macroCsv.trim().split('\n')
assert(macroLines.length === 1 + 4 * 3, `Expected 13 CSV rows (header + 4 branches × 3 years), got ${macroLines.length}`)

const distCsv = ctrl.realities.exportDistrictPanelCSV([BASELINE_REALITY_ID, invBranch.id], 322)
const distLines = distCsv.trim().split('\n')
assert(distLines.length > 5, `Expected multi-district spatial CSV rows, got ${distLines.length}`)
console.log(
  `✓ Serialization, Determinism & Scientific Exports Passed: diff(plague-baseline 325 Δpop=${diff.summary.finalDeltaPopulation.toLocaleString()}), ` +
    `macroCSV=${macroLines.length} rows, districtCSV=${distLines.length} rows`,
)

ctrl.dispose()
ctrl2.dispose()
console.log('\nALL COUNTERFACTUAL REALITY BRANCHING & 3D VISUAL CHECKS PASSED WITH 0 ERRORS!')
