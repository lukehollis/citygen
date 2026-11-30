const MUSED_ORIGIN = process.env.MUSED_ORIGIN ?? 'https://mused.com'
const CITY_API = process.env.MUSED_CITY_API_BASE ?? `${MUSED_ORIGIN}/city/api`

function upstream(path: string): string {
  return `${CITY_API.replace(/\/$/, '')}${path}`
}

function response(body: BodyInit | null, status: number, contentType: string | null): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': contentType ?? 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

async function forward(path: string, request: Request, body?: BodyInit): Promise<Response> {
  const headers = new Headers()
  const authorization = request.headers.get('authorization')
  if (authorization) headers.set('Authorization', authorization)
  if (body) headers.set('Content-Type', 'application/json')
  try {
    const result = await fetch(path, { method: body ? 'POST' : 'GET', headers, body, cache: 'no-store' })
    return response(result.body, result.status, result.headers.get('content-type'))
  } catch {
    return Response.json({ error: 'The Mused city service could not be reached.' }, { status: 502 })
  }
}

function validCityId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value)
}

export async function GET(request: Request) {
  const cityId = new URL(request.url).searchParams.get('id')
  if (!validCityId(cityId)) return Response.json({ error: 'A valid city id is required.' }, { status: 400 })
  return forward(upstream(`/cities/${encodeURIComponent(cityId)}/`), request)
}

export async function POST(request: Request) {
  const input = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!input) return Response.json({ error: 'Invalid JSON.' }, { status: 400 })
  const action = input.action
  if (action === 'session') {
    try {
      const result = await fetch(`${MUSED_ORIGIN.replace(/\/$/, '')}/m-api/map-session/`, {
        headers: { Cookie: request.headers.get('cookie') ?? '' },
        cache: 'no-store',
      })
      return response(result.body, result.status, result.headers.get('content-type'))
    } catch {
      return Response.json({ error: 'Mused could not be reached for sign-in.' }, { status: 502 })
    }
  }
  if (action === 'auth') {
    if (typeof input.token !== 'string' || input.token.length > 4096) return Response.json({ error: 'Invalid session token.' }, { status: 400 })
    return forward(upstream('/auth/mused/'), request, JSON.stringify({ token: input.token }))
  }
  if (action === 'talk') {
    if (!validCityId(input.cityId) || typeof input.persona !== 'object' || input.persona === null || !Array.isArray(input.messages) || input.messages.length > 60) {
      return Response.json({ error: 'A city id, persona, and short message history are required.' }, { status: 400 })
    }
    return forward(upstream(`/cities/${encodeURIComponent(input.cityId)}/talk/`), request, JSON.stringify({ persona: input.persona, messages: input.messages }))
  }
  return Response.json({ error: 'Unsupported Mused action.' }, { status: 400 })
}
