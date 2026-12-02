import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { connection } from 'next/server'

const BAKED_ROOT = path.resolve(process.cwd(), 'public/worlds/cities/baked/rome')
const SAFE_SEGMENT = /^[A-Za-z0-9._-]+$/

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  await connection()
  const { path: segments } = await context.params
  if (!segments?.length || segments.length > 4) {
    return Response.json({ error: 'Invalid baked asset path.' }, { status: 400 })
  }
  for (const seg of segments) {
    if (!SAFE_SEGMENT.test(seg) || seg === '.' || seg === '..') {
      return Response.json({ error: 'Invalid baked asset path segment.' }, { status: 400 })
    }
  }

  const relPath = segments.join('/')
  const gzTarget = path.resolve(BAKED_ROOT, `${relPath}.gz`)
  const rawTarget = path.resolve(BAKED_ROOT, relPath)
  if (!gzTarget.startsWith(BAKED_ROOT + path.sep) || !rawTarget.startsWith(BAKED_ROOT + path.sep)) {
    return Response.json({ error: 'Path outside canonical baked root.' }, { status: 403 })
  }

  const cacheControl = 'public, max-age=31536000, immutable'

  // Serve pre-compressed .gz bytes as raw application/octet-stream with X-Baked-Encoding: gzip
  // so Next.js/proxy middleware never double-gzips it, and the client decodes natively via DecompressionStream('gzip').
  if (existsSync(gzTarget)) {
    const gzBytes = readFileSync(gzTarget)
    return new Response(gzBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Baked-Encoding': 'gzip',
        'Content-Length': String(gzBytes.byteLength),
        'Cache-Control': cacheControl,
      },
    })
  }

  if (existsSync(rawTarget)) {
    const rawBytes = readFileSync(rawTarget)
    return new Response(rawBytes, {
      status: 200,
      headers: {
        'Content-Type': relPath.endsWith('.json')
          ? 'application/json; charset=utf-8'
          : 'application/octet-stream',
        'X-Baked-Encoding': 'identity',
        'Content-Length': String(rawBytes.byteLength),
        'Cache-Control': cacheControl,
      },
    })
  }

  return Response.json(
    {
      error: `Canonical baked asset not found: ${relPath}. Run \`pnpm bake:rome\` offline to generate it.`,
    },
    { status: 404, headers: { 'Cache-Control': 'no-store' } },
  )
}
