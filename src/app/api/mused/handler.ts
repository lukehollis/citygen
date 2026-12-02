import { createHash, createHmac } from 'node:crypto'

const MUSED_ORIGIN = (process.env.MUSED_ORIGIN ?? 'https://mused.com').replace(/\/$/, '')
const CITY_API = (process.env.MUSED_CITY_API_BASE ?? `${MUSED_ORIGIN}/city/api`).replace(/\/$/, '')
const CIVS_API_URL = (process.env.CIVS_API_URL ?? 'https://civs.mused.com').replace(/\/$/, '')
const CIVS_API_SECRET = process.env.CIVS_API_SECRET ?? ''

const LANGUAGES: Record<string, string> = {
  en: 'English', ar: 'Arabic', bn: 'Bengali', de: 'German', el: 'Greek', es: 'Spanish',
  fr: 'French', hi: 'Hindi', id: 'Indonesian', it: 'Italian', ja: 'Japanese', ko: 'Korean',
  pt: 'European Portuguese', ru: 'Russian', tr: 'Turkish', 'zh-hans': 'Simplified Chinese',
}

function upstream(path: string): string {
  return `${CITY_API}${path}`
}

function rawResponse(body: BodyInit | null, status: number, contentType: string | null): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': contentType ?? 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

async function forward(url: string, request: Request, body?: string, method?: 'GET' | 'POST'): Promise<Response> {
  const headers = new Headers()
  const authorization = request.headers.get('authorization')
  if (authorization) headers.set('Authorization', authorization)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  try {
    const result = await fetch(url, {
      method: method ?? (body !== undefined ? 'POST' : 'GET'),
      headers,
      body,
      cache: 'no-store',
    })
    return rawResponse(result.body, result.status, result.headers.get('content-type'))
  } catch {
    return Response.json({ error: 'The Mused city service could not be reached.' }, { status: 502 })
  }
}

export function validCityId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value)
}

function yearLabel(year: number): string {
  return year < 0 ? `${Math.abs(year)} BCE` : `${year} CE`
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'someone'
}

interface CleanPersona {
  name: string
  year: number
  city_name: string
  age?: number
  sex?: string
  occupation?: string
  social_class?: string
  home?: string
  workplace?: string
  family?: string
  activity_now?: string
  carrying?: string
  era_name?: string
  culture?: string
  ref?: string
  clock?: string
  nearby?: string[]
  recent_events?: { year: number; title: string }[]
  facts?: string[]
}

function textVal(v: unknown, limit = 200): string {
  if (typeof v !== 'string' && typeof v !== 'number') return ''
  return String(v).trim().slice(0, limit)
}

function cleanPersona(raw: unknown): CleanPersona | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const name = textVal(obj.name)
  const city_name = textVal(obj.city_name)
  const yearNum = Number(obj.year)
  if (!name || !city_name || !Number.isFinite(yearNum)) return null

  const out: CleanPersona = { name, city_name, year: Math.trunc(yearNum) }
  if (obj.age !== undefined && obj.age !== null) {
    const ageNum = Number(obj.age)
    if (Number.isFinite(ageNum)) out.age = Math.max(1, Math.min(110, Math.trunc(ageNum)))
  }
  const textFields = ['sex', 'occupation', 'social_class', 'home', 'workplace', 'family', 'activity_now', 'carrying', 'era_name', 'culture', 'ref'] as const
  for (const field of textFields) {
    const val = textVal(obj[field])
    if (val) out[field] = val
  }
  if (typeof obj.clock === 'string' && /^\d{2}:\d{2}$/.test(obj.clock)) {
    out.clock = obj.clock
  }
  if (Array.isArray(obj.nearby)) {
    const kept = obj.nearby.map(v => textVal(v, 300)).filter(Boolean).slice(0, 12)
    if (kept.length) out.nearby = kept
  }
  if (Array.isArray(obj.facts)) {
    const kept = obj.facts.map(v => textVal(v, 300)).filter(Boolean).slice(0, 20)
    if (kept.length) out.facts = kept
  }
  if (Array.isArray(obj.recent_events)) {
    const events: { year: number; title: string }[] = []
    for (const ev of obj.recent_events.slice(0, 12)) {
      if (ev && typeof ev === 'object') {
        const rec = ev as Record<string, unknown>
        const title = textVal(rec.title)
        const yr = Number(rec.year)
        if (title && Number.isFinite(yr)) events.push({ year: Math.trunc(yr), title })
      }
    }
    if (events.length) out.recent_events = events
  }
  return out
}

function cleanLanguage(raw: unknown): string {
  const code = String(raw ?? '').trim().toLowerCase().replace(/_/g, '-').slice(0, 12)
  return code in LANGUAGES ? code : ''
}

function residentKey(cityId: string, persona: CleanPersona): string {
  const ref = persona.ref || createHash('sha1')
    .update([persona.occupation ?? '', persona.home ?? '', persona.era_name ?? '', persona.sex ?? ''].join('|'))
    .digest('hex')
    .slice(0, 12)
  return `city:${cityId}:${slug(ref)}:${slug(persona.name)}`
}

function residentSpec(cityId: string, persona: CleanPersona) {
  const yr = yearLabel(persona.year)
  const setting = persona.era_name
    ? `${persona.city_name} in ${yr}, in the period historians call ${persona.era_name}`
    : `${persona.city_name} in ${yr}`
  const seed: Record<string, unknown> = {
    city_id: cityId,
    city_name: persona.city_name,
    year: persona.year,
    imagined: "an invented but typical resident of the city in Mused's City Simulator; the person is made up, their world is what historians and archaeologists know of daily life then",
  }
  for (const k of ['era_name', 'culture', 'social_class', 'home', 'workplace', 'family'] as const) {
    if (persona[k]) seed[k] = persona[k]
  }
  const spec: Record<string, unknown> = {
    key: residentKey(cityId, persona),
    source: 'city',
    name: persona.name,
    setting,
    seed,
  }
  if (persona.age !== undefined) spec.age = persona.age
  if (persona.sex) spec.sex = persona.sex
  if (persona.occupation) spec.profession = persona.occupation
  return spec
}

function contextOf(cityId: string, persona: CleanPersona) {
  const lines: string[] = []
  if (persona.activity_now) lines.push(`Right now you are: ${persona.activity_now}.`)
  if (persona.carrying) lines.push(`You are carrying: ${persona.carrying}.`)
  if (persona.home) lines.push(`You live: ${persona.home}.`)
  if (persona.workplace) lines.push(`You work: ${persona.workplace}.`)
  if (persona.family) lines.push(`Your family: ${persona.family}.`)
  if (persona.nearby?.length) lines.push(`Near you stand: ${persona.nearby.join('; ')}.`)
  if (persona.recent_events?.length) {
    lines.push(`What has happened here lately, as people talk about it: ${persona.recent_events.map(e => `${yearLabel(e.year)}: ${e.title}`).join('; ')}.`)
  }
  if (persona.facts?.length) lines.push(`Things that are true of your life and city: ${persona.facts.join('; ')}.`)
  const ctx: Record<string, unknown> = {
    date_time: yearLabel(persona.year),
    lines,
    year: persona.year,
    era: persona.era_name ?? '',
    place: persona.home ?? '',
    city: persona.city_name,
    city_id: cityId,
  }
  if (persona.clock) ctx.clock = persona.clock
  return ctx
}

function talkRules(persona: CleanPersona, language: string): string {
  const yr = yearLabel(persona.year)
  const culture = persona.culture ? ` (${persona.culture} culture)` : ''
  const langLine = language && LANGUAGES[language]
    ? `- Answer in ${LANGUAGES[language]}, the language of the student's page, unless the student clearly writes to you in another language: then answer in theirs.`
    : '- Answer in the language the student writes in.'
  return (
    "You are a resident of a historical city in Mused's City Simulator, an educational model used in schools. " +
    'A student has stopped you in the street to talk.\n\n' +
    `You are an imagined but typical person of your time and place${culture}: your name and life are invented, ` +
    'your world is what historians and archaeologists know of daily life then, so everything you say about it must ' +
    'be grounded in mainstream scholarship and in the facts above. Never invent specific people, dates or events ' +
    "beyond what's given; speak of what ordinary people would know.\n\n" +
    'How to answer:\n' +
    '- First person, in character, warm and vivid, with the sights, sounds, smells and worries of your day. Short: ' +
    'two to five sentences, in plain words: no asterisks, markdown or stage directions.\n' +
    '- Talk the way a person talks out loud, not the way a book or an assistant writes: plain sentences of different ' +
    "lengths, contractions, your own turns of phrase. Never use dashes, colons, semicolons, lists or headings, don't " +
    "stack things in threes, and don't end on a tidy summing-up line.\n" +
    `- You know only what someone in ${yr} could know. Asked about the future, machines, countries or ideas ` +
    "that don't exist yet, answer as you would: puzzled, curious, perhaps with a guess from your own world.\n" +
    '- Your listeners are school students. No graphic violence, no sexual content, no cruelty dwelt on; if asked, ' +
    'decline politely in character and steer back to your life and city.\n' +
    '- If the student steps out of the story and asks about the simulation itself ("is this accurate?", "are you real?"), ' +
    'you may step out briefly: say you are an imagined resident, say what is known and what is imagined, then offer to go on.\n' +
    langLine
  )
}

async function postDirectCivs(path: string, payload: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const body = JSON.stringify(payload)
  const timestamp = Math.floor(Date.now() / 1000)
  const signature = createHmac('sha256', CIVS_API_SECRET)
    .update(`${timestamp}.${body}`)
    .digest('hex')
  const result = await fetch(`${CIVS_API_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Civs-Signature': `t=${timestamp},v1=${signature}`,
    },
    body,
    cache: 'no-store',
  })
  const data = await result.json().catch(() => ({})) as Record<string, unknown>
  return { ok: result.ok, status: result.status, data }
}

const DIRECT_ACCOUNT = { id: 0, username: 'rome-visitor', email: '' }

export async function handleMusedGet(request: Request, actionPath: string): Promise<Response> {
  if (actionPath === 'me') {
    return forward(upstream('/me/'), request, undefined, 'GET')
  }
  if (actionPath === 'city' || actionPath === '') {
    const cityId = new URL(request.url).searchParams.get('id')
    if (!validCityId(cityId)) return Response.json({ error: 'A valid city id is required.' }, { status: 400 })
    return forward(upstream(`/cities/${encodeURIComponent(cityId)}/`), request, undefined, 'GET')
  }
  return Response.json({ error: `Unsupported Mused GET action: ${actionPath}` }, { status: 404 })
}

export async function handleMusedPost(request: Request, actionPath: string): Promise<Response> {
  const input = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!input) return Response.json({ error: 'Invalid JSON.' }, { status: 400 })
  const action = actionPath || (typeof input.action === 'string' ? input.action : '')

  if (action === 'session') {
    try {
      const result = await fetch(`${MUSED_ORIGIN}/m-api/map-session/`, {
        headers: { Cookie: request.headers.get('cookie') ?? '' },
        cache: 'no-store',
      })
      return rawResponse(result.body, result.status, result.headers.get('content-type'))
    } catch {
      return Response.json({ error: 'Mused could not be reached for sign-in.' }, { status: 502 })
    }
  }

  if (action === 'auth') {
    if (typeof input.token !== 'string' || input.token.length > 4096) {
      return Response.json({ error: 'Invalid session token.' }, { status: 400 })
    }
    return forward(upstream('/auth/mused/'), request, JSON.stringify({ token: input.token }), 'POST')
  }

  if (action === 'talk/profile' || action === 'talk-profile') {
    const cityId = input.cityId
    const persona = cleanPersona(input.persona)
    if (!validCityId(cityId) || !persona) {
      return Response.json({ error: 'A valid city id and resident persona are required.' }, { status: 400 })
    }
    const hasAuth = Boolean(request.headers.get('authorization'))
    if (!hasAuth && CIVS_API_SECRET) {
      try {
        const spec = residentSpec(cityId, persona)
        const ensured = await postDirectCivs('/api/v1/characters/ensure/', { character: spec })
        if (!ensured.ok) {
          return Response.json({ error: 'civs.mused.com could not introduce this resident.' }, { status: 502 })
        }
        const history = await postDirectCivs('/api/v1/characters/history/', {
          character: { key: spec.key },
          account: DIRECT_ACCOUNT,
          limit: 60,
        })
        return Response.json({
          character: ensured.data.character ?? null,
          messages: Array.isArray(history.data.messages) ? history.data.messages : [],
          directCivs: true,
        })
      } catch {
        return Response.json({ error: 'civs.mused.com could not be reached.' }, { status: 502 })
      }
    }
    return forward(
      upstream(`/cities/${encodeURIComponent(cityId)}/talk/profile/`),
      request,
      JSON.stringify({ persona }),
      'POST',
    )
  }

  if (action === 'talk') {
    const cityId = input.cityId
    const persona = cleanPersona(input.persona)
    const messages = input.messages
    const language = cleanLanguage(input.language)
    if (!validCityId(cityId) || !persona || !Array.isArray(messages) || messages.length === 0 || messages.length > 60) {
      return Response.json({ error: 'A city id, persona, and short message history are required.' }, { status: 400 })
    }
    const hasAuth = Boolean(request.headers.get('authorization'))
    if (!hasAuth && CIVS_API_SECRET) {
      const last = messages[messages.length - 1] as { role?: string; text?: string } | undefined
      const question = textVal(last?.text, 1000)
      if (!question || last?.role !== 'user') {
        return Response.json({ error: 'The last message must be the visitor question.' }, { status: 400 })
      }
      try {
        const spec = residentSpec(cityId, persona)
        const payload: Record<string, unknown> = {
          character: spec,
          account: DIRECT_ACCOUNT,
          message: question,
          source: 'city',
          context: contextOf(cityId, persona),
          rules: talkRules(persona, language),
          max_tokens: 1500,
        }
        if (language) payload.language = language
        const talked = await postDirectCivs('/api/v1/characters/talk/', payload)
        if (!talked.ok || typeof talked.data.reply !== 'string') {
          return Response.json({ error: 'civs.mused.com could not answer right now.' }, { status: 502 })
        }
        return Response.json({ reply: talked.data.reply.slice(0, 1200) })
      } catch {
        return Response.json({ error: 'civs.mused.com could not be reached.' }, { status: 502 })
      }
    }
    const payload: Record<string, unknown> = { persona, messages }
    if (language) payload.language = language
    return forward(
      upstream(`/cities/${encodeURIComponent(cityId)}/talk/`),
      request,
      JSON.stringify(payload),
      'POST',
    )
  }

  return Response.json({ error: `Unsupported Mused action: ${action}` }, { status: 400 })
}
