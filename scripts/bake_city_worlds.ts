#!/usr/bin/env bun
/**
 * Offline Canonical City World Baker
 *
 * Generates and packs deterministic, pre-meshed era bundles so browsers NEVER run
 * procedural city generation at runtime. Every user and browser session loads the
 * exact same canonical, checksummed world across every historical year.
 *
 * Usage:
 *   pnpm bake:rome                                     # Bake all Rome eras through 1419 CE
 *   bun scripts/bake_city_worlds.ts --city rome --era a-era-late-antiquity
 *   bun scripts/bake_city_worlds.ts --city rome --until 1419
 *   bun scripts/bake_city_worlds.ts --city rome --all
 *   bun scripts/bake_city_worlds.ts --city rome --verify
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { registerAllTinyGladeArtShards } from '../src/art-db/shards'
import {
  BAKED_SCHEMA_VERSION,
  packBakedEra,
  unpackBakedEra,
  unpackChunkDetail,
  type BakedCityManifest,
  type BakedEraManifestEntry,
  type BakedEraMeta,
} from '../src/worlds/cities/engine/bakedCity'
import { generateCity } from '../src/worlds/cities/engine/generate'
import { timelineOf } from '../src/worlds/cities/engine/time'
import type { CityPlan } from '../src/worlds/cities/engine/types'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)

function argValue(flag: string): string | undefined {
  const idx = args.indexOf(flag)
  return idx >= 0 ? args[idx + 1] : undefined
}

const citySlug = (argValue('--city') ?? 'rome').toLowerCase()
const verifyOnly = args.includes('--verify')
const bakeAll = args.includes('--all')
const eraFilterRaw = argValue('--era')
const eraFilter = eraFilterRaw ? new Set(eraFilterRaw.split(',').map(s => s.trim()).filter(Boolean)) : null
const untilRaw = argValue('--until')
const untilYear = bakeAll ? Infinity : untilRaw !== undefined ? Number(untilRaw) : citySlug === 'rome' ? 1419 : Infinity
const maxBuildingsRaw = argValue('--max-buildings')
const maxBuildings = maxBuildingsRaw !== undefined ? Number(maxBuildingsRaw) : 26000

const planPath = path.join(ROOT, 'public/worlds/cities/plans', `${citySlug}.json`)
if (!existsSync(planPath)) {
  throw new Error(`City plan not found: ${planPath}`)
}
const planRaw = readFileSync(planPath, 'utf8')
const planHash = createHash('sha256').update(planRaw).digest('hex')
const plan = JSON.parse(planRaw) as CityPlan
const tl = timelineOf(plan)

const outRoot = path.join(ROOT, 'public/worlds/cities/baked', citySlug)
const manifestPath = path.join(outRoot, 'manifest.json')

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function fmtMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function verifyBakedWorld() {
  if (!existsSync(manifestPath)) {
    throw new Error(`Manifest missing at ${manifestPath}. Run \`pnpm bake:${citySlug}\` first.`)
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as BakedCityManifest
  if (manifest.schemaVersion !== BAKED_SCHEMA_VERSION) {
    throw new Error(`Manifest schemaVersion mismatch: ${manifest.schemaVersion} != ${BAKED_SCHEMA_VERSION}`)
  }
  if (!manifest.eras.length) {
    throw new Error(`Manifest at ${manifestPath} has 0 baked eras`)
  }
  console.log(`Verifying ${manifest.eras.length} canonical baked eras for ${manifest.city} (planHash=${manifest.planHash.slice(0, 12)})...`)
  for (const entry of manifest.eras) {
    if (eraFilter && !eraFilter.has(entry.id)) continue
    const metaGzPath = path.join(outRoot, `${entry.metaPath}.gz`)
    const binGzPath = path.join(outRoot, `${entry.binPath}.gz`)
    if (!existsSync(metaGzPath) || !existsSync(binGzPath)) {
      throw new Error(`Missing baked files for era ${entry.id}: ${metaGzPath} / ${binGzPath}`)
    }
    const metaBytes = gunzipSync(readFileSync(metaGzPath))
    const binBytes = gunzipSync(readFileSync(binGzPath))
    const digest = sha256Hex(binBytes)
    if (digest !== entry.sha256) {
      throw new Error(`SHA-256 mismatch for era ${entry.id}: expected ${entry.sha256}, got ${digest}`)
    }
    const meta = JSON.parse(metaBytes.toString('utf8')) as BakedEraMeta
    const buf = binBytes.buffer.slice(binBytes.byteOffset, binBytes.byteOffset + binBytes.byteLength)
    const city = unpackBakedEra(meta, buf, file => path.join(outRoot, entry.id, 'chunks', `${file}.gz`))
    let checkedChunks = 0
    for (const ch of city.chunks) {
      if (!ch.bakedDetailUrl) continue
      if (!existsSync(ch.bakedDetailUrl)) {
        throw new Error(`Missing baked chunk detail file: ${ch.bakedDetailUrl}`)
      }
      if (checkedChunks < 3) {
        const cBytes = gunzipSync(readFileSync(ch.bakedDetailUrl))
        const cBuf = cBytes.buffer.slice(cBytes.byteOffset, cBytes.byteOffset + cBytes.byteLength)
        unpackChunkDetail(cBuf)
        checkedChunks++
      }
    }
    console.log(
      `  ✓ ${entry.id.padEnd(26)} ${String(entry.from).padStart(5)}..${String(entry.to).padEnd(5)} | lots=${city.lots.f.length / 8} | sites=${city.sites.length} | chunks=${city.chunks.length} | sha256=${digest.slice(0, 12)}`,
    )
  }
  console.log('✓ All verified canonical baked eras passed integrity and unpack checks.')
}

if (verifyOnly) {
  verifyBakedWorld()
  process.exit(0)
}

registerAllTinyGladeArtShards()
mkdirSync(outRoot, { recursive: true })

// Preserve untouched eras in manifest when baking a targeted subset with `--era`
const existingEntries = new Map<string, BakedEraManifestEntry>()
if (existsSync(manifestPath)) {
  const prev = JSON.parse(readFileSync(manifestPath, 'utf8')) as BakedCityManifest
  if (prev.schemaVersion === BAKED_SCHEMA_VERSION && prev.city === citySlug) {
    for (const e of prev.eras) existingEntries.set(e.id, e)
  }
}

const targetEras = tl.eras.filter(era => {
  if (eraFilter) return eraFilter.has(era.id)
  return era.from <= untilYear
})
if (!targetEras.length) {
  throw new Error(`No matching eras found in ${planPath} for filter=${eraFilterRaw ?? `until ${untilYear}`}`)
}

console.log(
  `Baking ${targetEras.length} canonical era(s) for ${plan.name} (${citySlug}) into ${path.relative(ROOT, outRoot)} (maxBuildings=${maxBuildings})...`,
)

for (const era of targetEras) {
  const tStart = performance.now()
  const sampleYear = Number.isFinite(era.from) && Math.abs(era.from) < 1e6 ? era.from : tl.default
  const city = generateCity(plan, {
    year: sampleYear,
    maxBuildings,
  })
  const { meta, bin, chunkBins } = packBakedEra(citySlug, city)

  const eraDir = path.join(outRoot, era.id)
  const chunksDir = path.join(eraDir, 'chunks')
  if (existsSync(eraDir)) rmSync(eraDir, { recursive: true, force: true })
  mkdirSync(chunksDir, { recursive: true })

  const metaJsonBytes = Buffer.from(JSON.stringify(meta), 'utf8')
  const metaGz = gzipSync(metaJsonBytes, { level: 6 })
  const binGz = gzipSync(bin, { level: 6 })
  const digest = sha256Hex(bin)

  writeFileSync(path.join(eraDir, 'era.meta.json.gz'), metaGz)
  writeFileSync(path.join(eraDir, 'era.bin.gz'), binGz)

  let detailBytesTotal = 0
  for (const [fileName, cBin] of chunkBins) {
    const cGz = gzipSync(cBin, { level: 6 })
    detailBytesTotal += cGz.byteLength
    writeFileSync(path.join(chunksDir, `${fileName}.gz`), cGz)
  }

  const entry: BakedEraManifestEntry = {
    id: era.id,
    name: era.name,
    culture: era.culture,
    from: era.from,
    to: era.to,
    metaPath: `${era.id}/era.meta.json`,
    binPath: `${era.id}/era.bin`,
    metaBytes: metaGz.byteLength,
    binBytes: binGz.byteLength,
    detailChunks: chunkBins.size,
    detailBytes: detailBytesTotal,
    sha256: digest,
    stats: city.stats,
  }
  existingEntries.set(era.id, entry)

  const elapsedSec = ((performance.now() - tStart) / 1000).toFixed(1)
  console.log(
    `  ✓ ${era.id.padEnd(26)} (${String(era.from).padStart(5)}..${String(era.to).padEnd(5)}) | lots=${String(city.stats.buildings).padStart(5)} | meta=${fmtMB(metaGz.byteLength)} | bin=${fmtMB(binGz.byteLength)} | detail=${chunkBins.size} chunks (${fmtMB(detailBytesTotal)}) | ${elapsedSec}s`,
  )
}

const orderedEras = tl.eras
  .map(e => existingEntries.get(e.id))
  .filter((e): e is BakedEraManifestEntry => Boolean(e))

const manifest: BakedCityManifest = {
  schemaVersion: BAKED_SCHEMA_VERSION,
  city: citySlug,
  cityName: plan.name,
  planHash,
  generatedAt: new Date().toISOString(),
  defaultYear: tl.default,
  eras: orderedEras,
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
console.log(`\n✓ Canonical manifest written to ${path.relative(ROOT, manifestPath)} (${orderedEras.length} eras).`)
