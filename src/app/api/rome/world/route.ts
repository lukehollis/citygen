import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { connection } from 'next/server'
import { withBasePath } from '@/lib/appBasePath'
import {
  BAKED_SCHEMA_VERSION,
  type BakedCityManifest,
  type BakedWorldStatePayload,
} from '@/worlds/cities/engine/bakedCity'
import {
  WORLD_CLOCK_EPOCH_MS,
  WORLD_DAY_SECONDS,
  worldHourAt,
} from '@/worlds/cities/engine/worldClock'

const MANIFEST_PATH = path.join(
  process.cwd(),
  'public/worlds/cities/baked/rome/manifest.json',
)

export async function GET() {
  await connection()
  if (!existsSync(MANIFEST_PATH)) {
    return Response.json(
      {
        error:
          'Canonical baked Rome world not found on disk. Run `pnpm bake:rome` offline to generate it.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as BakedCityManifest
  if (manifest.schemaVersion !== BAKED_SCHEMA_VERSION || !manifest.eras?.length) {
    return Response.json(
      {
        error: `Canonical baked Rome manifest is invalid or empty (schemaVersion=${manifest.schemaVersion}). Re-run \`pnpm bake:rome\` offline.`,
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  const nowMs = Date.now()
  const payload: BakedWorldStatePayload = {
    manifest,
    assetBaseUrl: withBasePath('/api/rome/world/asset'),
    worldClock: {
      serverNowMs: nowMs,
      epochMs: WORLD_CLOCK_EPOCH_MS,
      daySeconds: WORLD_DAY_SECONDS,
      worldHour: worldHourAt(nowMs, WORLD_DAY_SECONDS, WORLD_CLOCK_EPOCH_MS),
    },
  }
  return Response.json(payload, {
    headers: { 'Cache-Control': 'no-store' },
  })
}
