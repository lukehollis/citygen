import { createHash, createHmac } from 'node:crypto'

const MUSED_ORIGIN = (process.env.MUSED_ORIGIN ?? 'https://mused.com').replace(/\/$/, '')
const CITY_API = (process.env.MUSED_CITY_API_BASE ?? `${MUSED_ORIGIN}/city/api`).replace(/\/$/, '')
const CIVS_API_URL = (process.env.CIVS_API_URL ?? 'https://civs.mused.com').replace(/\/$/, '')
const CIVS_API_SECRET = process.env.CIVS_API_SECRET ?? ''

const DIRECT_ACCOUNT_ID = Number.isFinite(Number(process.env.CIVS_DIRECT_ACCOUNT_ID))
  ? Math.trunc(Number(process.env.CIVS_DIRECT_ACCOUNT_ID))
  : 0
const DIRECT_ACCOUNT_USERNAME = (process.env.CIVS_DIRECT_ACCOUNT_USERNAME ?? 'rome-visitor').trim().slice(0, 64) || 'rome-visitor'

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

export interface CleanPersona {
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

export interface CleanVisitor {
  name?: string
  bio?: string
  known_details?: string[]
  carrying?: string[]
  active_errand?: string
  location?: string
}

export interface CleanMemory {
  met_before: boolean
  message_count: number
  meetings_count?: number
  last_place?: string
  last_year?: number
  last_clock?: string
  last_user_message?: string
  last_assistant_message?: string
  recent_summary?: string[]
  known_about_visitor?: string[]
}

export interface CleanInteraction {
  mode: 'walking_together' | 'standing_together' | 'strolling' | 'aerial'
  distance_m?: number
  player_moving?: boolean
  companion_following?: boolean
  current_place?: string
}

export interface CleanTalkExtras {
  visitor?: CleanVisitor
  memory?: CleanMemory
  interaction?: CleanInteraction
}

function textVal(v: unknown, limit = 200): string {
  if (typeof v !== 'string' && typeof v !== 'number') return ''
  return String(v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit)
}

function cleanStringList(raw: unknown, maxItems: number, itemLimit: number): string[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const kept = raw.map(v => textVal(v, itemLimit)).filter(Boolean).slice(0, maxItems)
  return kept.length ? kept : undefined
}

export function cleanPersona(raw: unknown): CleanPersona | null {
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
  const nearby = cleanStringList(obj.nearby, 12, 300)
  if (nearby) out.nearby = nearby
  const facts = cleanStringList(obj.facts, 24, 300)
  if (facts) out.facts = facts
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

export function cleanTalkExtras(input: Record<string, unknown>): CleanTalkExtras {
  const out: CleanTalkExtras = {}

  if (input.visitor && typeof input.visitor === 'object') {
    const v = input.visitor as Record<string, unknown>
    const cleaned: CleanVisitor = {}
    const name = textVal(v.name, 60)
    const bio = textVal(v.bio, 180)
    const errand = textVal(v.active_errand, 120)
    const location = textVal(v.location, 100)
    const known_details = cleanStringList(v.known_details, 8, 160)
    const carrying = cleanStringList(v.carrying, 6, 80)
    if (name) cleaned.name = name
    if (bio) cleaned.bio = bio
    if (errand) cleaned.active_errand = errand
    if (location) cleaned.location = location
    if (known_details) cleaned.known_details = known_details
    if (carrying) cleaned.carrying = carrying
    if (Object.keys(cleaned).length > 0) out.visitor = cleaned
  }

  if (input.memory && typeof input.memory === 'object') {
    const m = input.memory as Record<string, unknown>
    const msgCount = Number(m.message_count)
    const safeCount = Number.isFinite(msgCount) && msgCount > 0 ? Math.min(10000, Math.trunc(msgCount)) : 0
    const metBefore = m.met_before === true || safeCount > 0
    const cleaned: CleanMemory = {
      met_before: metBefore,
      message_count: safeCount,
    }
    const meetingsCount = Number(m.meetings_count)
    if (Number.isFinite(meetingsCount) && meetingsCount > 0) {
      cleaned.meetings_count = Math.min(5000, Math.trunc(meetingsCount))
    }
    const lastPlace = textVal(m.last_place, 120)
    if (lastPlace) cleaned.last_place = lastPlace
    const lastYear = Number(m.last_year)
    if (Number.isFinite(lastYear)) cleaned.last_year = Math.trunc(lastYear)
    if (typeof m.last_clock === 'string' && /^\d{2}:\d{2}$/.test(m.last_clock)) {
      cleaned.last_clock = m.last_clock
    }
    const lastUser = textVal(m.last_user_message, 220)
    if (lastUser) cleaned.last_user_message = lastUser
    const lastAssistant = textVal(m.last_assistant_message, 240)
    if (lastAssistant) cleaned.last_assistant_message = lastAssistant
    const recentSummary = cleanStringList(m.recent_summary, 6, 120)
    if (recentSummary) cleaned.recent_summary = recentSummary
    const knownAbout = cleanStringList(m.known_about_visitor, 8, 160)
    if (knownAbout) cleaned.known_about_visitor = knownAbout
    if (cleaned.met_before || cleaned.known_about_visitor?.length) out.memory = cleaned
  }

  if (input.interaction && typeof input.interaction === 'object') {
    const it = input.interaction as Record<string, unknown>
    const mode = it.mode
    if (mode === 'walking_together' || mode === 'standing_together' || mode === 'strolling' || mode === 'aerial') {
      const cleaned: CleanInteraction = { mode }
      const dist = Number(it.distance_m)
      if (Number.isFinite(dist) && dist >= 0) cleaned.distance_m = Math.round(Math.min(500, dist) * 10) / 10
      if (typeof it.player_moving === 'boolean') cleaned.player_moving = it.player_moving
      if (typeof it.companion_following === 'boolean') cleaned.companion_following = it.companion_following
      const place = textVal(it.current_place, 120)
      if (place) cleaned.current_place = place
      out.interaction = cleaned
    }
  }

  return out
}

function cleanLanguage(raw: unknown): string {
  const code = String(raw ?? '').trim().toLowerCase().replace(/_/g, '-').slice(0, 12)
  return code in LANGUAGES ? code : ''
}

export function residentKey(cityId: string, persona: CleanPersona): string {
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

function contextOf(cityId: string, persona: CleanPersona, extras?: CleanTalkExtras) {
  const lines: string[] = []
  const visitorName = extras?.visitor?.name
  const whoLabel = visitorName ?? 'this visitor'

  if (extras?.visitor) {
    const v = extras.visitor
    if (v.name && v.bio) {
      lines.push(`The person speaking with you is ${v.name} (${v.bio}).`)
    } else if (v.name) {
      lines.push(`The person speaking with you is named ${v.name}.`)
    } else if (v.bio) {
      lines.push(`About the visitor speaking with you: ${v.bio}.`)
    }
    if (v.carrying?.length) {
      lines.push(`You notice ${whoLabel} is carrying: ${v.carrying.join(', ')}.`)
    }
    if (v.active_errand) {
      lines.push(`${whoLabel} is currently running an errand across the city: ${v.active_errand}.`)
    }
  }

  if (extras?.memory?.met_before) {
    const m = extras.memory
    const whenWhere: string[] = []
    if (m.last_place) whenWhere.push(`near ${m.last_place}`)
    if (m.last_year !== undefined && m.last_year !== persona.year) whenWhere.push(`in ${yearLabel(m.last_year)}`)
    if (m.last_clock) whenWhere.push(`around ${m.last_clock}`)
    const suffix = whenWhere.length ? `, last speaking ${whenWhere.join(' ')}` : ''
    lines.push(
      `You have met and spoken with ${whoLabel} before (${m.message_count} prior messages saved on civs.mused.com${suffix}).`,
    )
    if (m.known_about_visitor?.length) {
      lines.push(`Personal details you remember about ${whoLabel}: ${m.known_about_visitor.join('; ')}.`)
    } else if (extras.visitor?.known_details?.length) {
      lines.push(`Personal details you remember about ${whoLabel}: ${extras.visitor.known_details.join('; ')}.`)
    }
    if (m.recent_summary?.length) {
      lines.push(`Topics you and ${whoLabel} discussed before: ${m.recent_summary.join(', ')}.`)
    }
    if (m.last_user_message) {
      lines.push(`The last thing ${whoLabel} said to you earlier was: "${m.last_user_message}"`)
    }
    if (m.last_assistant_message) {
      lines.push(`Your last reply to ${whoLabel} was: "${m.last_assistant_message}"`)
    }
  } else if (extras?.visitor?.known_details?.length) {
    lines.push(`Details ${whoLabel} has shared about themselves: ${extras.visitor.known_details.join('; ')}.`)
  }

  if (extras?.interaction) {
    const it = extras.interaction
    const placePart = it.current_place ? ` near ${it.current_place}` : ''
    if (it.mode === 'walking_together') {
      lines.push(
        it.player_moving
          ? `Right now you and ${whoLabel} are walking side by side along the streets of ${persona.city_name}${placePart}.`
          : `You have been walking alongside ${whoLabel} through ${persona.city_name} and have paused together${placePart}.`,
      )
    } else if (it.mode === 'standing_together') {
      lines.push(`Right now you are standing face to face in the street talking with ${whoLabel}${placePart}.`)
    } else if (it.mode === 'strolling') {
      lines.push(`Right now you are continuing your walk through ${persona.city_name}${placePart} while ${whoLabel} walks along beside you.`)
    }
  }

  if (persona.activity_now) lines.push(`Right now you are: ${persona.activity_now}.`)
  if (persona.carrying) lines.push(`You are carrying: ${persona.carrying}.`)
  if (persona.home) lines.push(`You live: ${persona.home}.`)
  if (persona.workplace) lines.push(`You work: ${persona.workplace}.`)
  if (persona.family) lines.push(`Your family: ${persona.family}.`)
  if (persona.nearby?.length) lines.push(`Near you right now stand: ${persona.nearby.join('; ')}.`)
  if (persona.recent_events?.length) {
    lines.push(`What has happened here lately, as people talk about it: ${persona.recent_events.map(e => `${yearLabel(e.year)}: ${e.title}`).join('; ')}.`)
  }
  if (persona.facts?.length) lines.push(`Things that are true of your life and city: ${persona.facts.join('; ')}.`)

  const ctx: Record<string, unknown> = {
    date_time: yearLabel(persona.year),
    lines,
    year: persona.year,
    era: persona.era_name ?? '',
    place: extras?.interaction?.current_place ?? persona.home ?? '',
    city: persona.city_name,
    city_id: cityId,
  }
  if (persona.clock) ctx.clock = persona.clock
  if (extras?.visitor) ctx.visitor = extras.visitor
  if (extras?.memory) ctx.memory = extras.memory
  if (extras?.interaction) ctx.interaction = extras.interaction
  return ctx
}

function talkRules(persona: CleanPersona, language: string, extras?: CleanTalkExtras): string {
  const yr = yearLabel(persona.year)
  const culture = persona.culture ? ` (${persona.culture} culture)` : ''
  const langLine = language && LANGUAGES[language]
    ? `- Answer in ${LANGUAGES[language]}, the language of the visitor's page, unless they clearly write to you in another language: then answer in theirs.`
    : '- Answer in the language the visitor writes in.'
  const visitorName = extras?.visitor?.name
  const encounterIntro = extras?.interaction?.mode === 'walking_together'
    ? `A visitor${visitorName ? ` named ${visitorName}` : ''} is walking beside you through the streets of ${persona.city_name} and talking with you.`
    : extras?.interaction?.mode === 'strolling'
      ? `A visitor${visitorName ? ` named ${visitorName}` : ''} is keeping pace with you on your route through ${persona.city_name}.`
      : `A visitor${visitorName ? ` named ${visitorName}` : ''} has met you in the street to talk.`

  const memoryRule = extras?.memory?.met_before
    ? `- You REMEMBER ${visitorName ?? 'this visitor'} from your earlier conversations here. Never greet them like a total stranger; naturally recall who they are, what they told you about themselves, and the last details you were talking about whenever it fits the conversation.\n`
    : visitorName
      ? `- You know this visitor is ${visitorName}; use their name naturally when it fits rather than repeating it stiffly.\n`
      : ''

  const walkRule = extras?.interaction?.mode === 'walking_together' || extras?.interaction?.mode === 'strolling'
    ? '- Because you are walking together in the city right now, you can glance at and mention the nearby streets, monuments, crowds, or carried items around you naturally.\n'
    : ''

  return (
    "You are a resident of a historical city in Mused's City Simulator, an educational model used in schools. " +
    `${encounterIntro}\n\n` +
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
    memoryRule +
    walkRule +
    `- You know only what someone in ${yr} could know. Asked about the future, machines, countries or ideas ` +
    "that don't exist yet, answer as you would: puzzled, curious, perhaps with a guess from your own world.\n" +
    '- Your listeners include school students. No graphic violence, no sexual content, no cruelty dwelt on; if asked, ' +
    'decline politely in character and steer back to your life and city.\n' +
    '- If the visitor steps out of the story and asks about the simulation itself ("is this accurate?", "are you real?"), ' +
    'you may step out briefly: say you are an imagined resident, say what is known and what is imagined, then offer to go on.\n' +
    langLine
  )
}

const DIRECT_ACCOUNT = {
  id: DIRECT_ACCOUNT_ID,
  username: DIRECT_ACCOUNT_USERNAME,
  email: '',
}

export function buildDirectCivsTalkPayload(opts: {
  cityId: string
  persona: CleanPersona
  question: string
  language: string
  extras?: CleanTalkExtras
}): Record<string, unknown> {
  const spec = residentSpec(opts.cityId, opts.persona)
  const payload: Record<string, unknown> = {
    character: spec,
    account: DIRECT_ACCOUNT,
    message: opts.question,
    source: 'city',
    context: contextOf(opts.cityId, opts.persona, opts.extras),
    rules: talkRules(opts.persona, opts.language, opts.extras),
    max_tokens: 1500,
  }
  if (opts.language) payload.language = opts.language
  return payload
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
    const rawMessages = input.messages
    const language = cleanLanguage(input.language)
    if (!validCityId(cityId) || !persona || !Array.isArray(rawMessages) || rawMessages.length === 0) {
      return Response.json({ error: 'A city id, persona, and short message history are required.' }, { status: 400 })
    }
    const messages = rawMessages.slice(-60)
    const extras = cleanTalkExtras(input)
    const hasAuth = Boolean(request.headers.get('authorization'))
    if (!hasAuth && CIVS_API_SECRET) {
      const last = messages[messages.length - 1] as { role?: string; text?: string } | undefined
      const question = textVal(last?.text, 1000)
      if (!question || last?.role !== 'user') {
        return Response.json({ error: 'The last message must be the visitor question.' }, { status: 400 })
      }
      try {
        const payload = buildDirectCivsTalkPayload({
          cityId,
          persona,
          question,
          language,
          extras,
        })
        const talked = await postDirectCivs('/api/v1/characters/talk/', payload)
        if (!talked.ok || typeof talked.data.reply !== 'string') {
          return Response.json({ error: 'civs.mused.com could not answer right now.' }, { status: 502 })
        }
        const responseBody: Record<string, unknown> = { reply: talked.data.reply.slice(0, 1200) }
        if (talked.data.character && typeof talked.data.character === 'object') {
          responseBody.character = talked.data.character
        }
        return Response.json(responseBody)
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
