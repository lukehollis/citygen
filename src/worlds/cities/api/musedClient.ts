import { withBasePath } from '../../../lib/appBasePath'
import type { CityPlan } from '../engine/types'

export interface CityUser {
  id: number
  name: string
  email: string
  can_build: boolean
}

export type SignInResult =
  | { state: 'signed-in'; user: CityUser; token: string }
  | { state: 'signed-out' }
  | { state: 'error'; message: string }

export interface TalkVisitorContext {
  name?: string
  bio?: string
  known_details?: string[]
  carrying?: string[]
  active_errand?: string
  location?: string
}

export interface TalkMemoryContext {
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

export type CompanionInteractionMode = 'walking_together' | 'standing_together' | 'strolling' | 'aerial'

export interface TalkInteractionContext {
  mode: CompanionInteractionMode
  distance_m?: number
  player_moving?: boolean
  companion_following?: boolean
  current_place?: string
}

/** Full persona matching mused/city/backend/cities/talk.py & civs.py */
export interface TalkPersona {
  name: string
  age?: number
  sex?: string
  occupation?: string
  social_class?: string
  home?: string
  workplace?: string
  family?: string
  activity_now?: string
  carrying?: string
  year: number
  era_name?: string
  culture?: string
  city_name: string
  nearby?: string[]
  recent_events?: { year: number; title: string }[]
  facts?: string[]
  /** Stable identifier (e.g. crowd citizen id, lot resident ref, notable-<id>, or "guide") used as civs key */
  ref?: string
  /** Current city clock "HH:MM" */
  clock?: string
  /** Display-only short name (stripped before sending to civs) */
  called?: string
  /** Optional local historical dossier passed for immediate UI display alongside civs profile */
  localLifespan?: string
  localLineage?: string[]
  localSchedule?: { time: string; room: string; place: string; note?: string }[]
  localPurse?: string
  localInventory?: string[]
  localSocialGraph?: string[]
  localFaction?: string
  localVicus?: string
  localCalendar?: string
}

export interface TalkMessage {
  role: 'user' | 'assistant'
  text: string
  createdAt?: string
}

export interface CivsCharacterProfile {
  name: string
  life_story?: string
  reveries?: string
  day_plan?: {
    day_overview?: string
    actions?: { time?: string; emoji?: string; action: string; location?: string }[]
  } | null
}

export interface ResidentMeeting {
  character: CivsCharacterProfile | null
  messages: { role: 'user' | 'assistant'; content: string; created_at?: string }[]
  directCivs?: boolean
}

export interface TalkReplyResult {
  reply: string
  character?: CivsCharacterProfile | null
}

export interface TalkResidentOptions {
  visitor?: TalkVisitorContext
  memory?: TalkMemoryContext
  interaction?: TalkInteractionContext
}

export interface MusedCityDetail {
  id: string
  slug: string
  path: string
  title: string
  plan: Partial<CityPlan>
  status: 'idle' | 'building' | 'done' | 'error'
}

const TOKEN_KEY = 'city_token'
const MAX_SENT_MESSAGES = 60
export const MUSED_PLANS_URL = 'https://mused.com/plans/'

export function getMusedToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(TOKEN_KEY)
}

function setMusedToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token)
}

export function clearMusedToken() {
  if (typeof window !== 'undefined') window.localStorage.removeItem(TOKEN_KEY)
}

export class MusedApiError extends Error {
  constructor(readonly status: number, message: string, readonly code?: string) {
    super(message)
    this.name = 'MusedApiError'
  }
}

function sendablePersona(persona: TalkPersona) {
  const {
    called: _c,
    localLifespan: _ls,
    localLineage: _ll,
    localSchedule: _lsc,
    localPurse: _lp,
    localInventory: _li,
    localSocialGraph: _lsg,
    localFaction: _lf,
    localVicus: _lv,
    localCalendar: _lc,
    ...rest
  } = persona
  void _c
  void _ls
  void _ll
  void _lsc
  void _lp
  void _li
  void _lsg
  void _lf
  void _lv
  void _lc
  return rest
}

async function request<T>(path: string, init: RequestInit = {}, authorize = false): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Content-Type', 'application/json')
  const token = getMusedToken()
  if (authorize && token) headers.set('Authorization', `Token ${token}`)
  let response: Response
  try {
    response = await fetch(withBasePath(`/api/mused${path}`), { ...init, headers, cache: 'no-store' })
  } catch {
    throw new MusedApiError(0, 'Could not reach the Mused city service.')
  }
  const data = await response.json().catch(() => null) as { error?: string; code?: string } | null
  if (!response.ok) {
    throw new MusedApiError(response.status, data?.error ?? `The Mused city service answered ${response.status}.`, data?.code)
  }
  return data as T
}

export async function signInWithMused(): Promise<SignInResult> {
  const session = await request<{ user: unknown; token: string | null }>('/session', {
    method: 'POST',
    body: JSON.stringify({ action: 'session' }),
  }).catch((error: unknown) => (error instanceof MusedApiError ? error : new MusedApiError(0, String(error))))

  if (session instanceof MusedApiError) return { state: 'error', message: session.message }
  if (!session.user || !session.token) {
    clearMusedToken()
    return { state: 'signed-out' }
  }
  const result = await request<{ user: CityUser; token: string }>('/auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'auth', token: session.token }),
  }).catch((error: unknown) => (error instanceof MusedApiError ? error : new MusedApiError(0, String(error))))
  if (result instanceof MusedApiError) return { state: 'error', message: result.message }
  setMusedToken(result.token)
  return { state: 'signed-in', user: result.user, token: result.token }
}

export function musedLoginUrl(): string {
  const returnTo = `${window.location.pathname}${window.location.search}`
  return `https://mused.com/login/?redirect_to=${encodeURIComponent(returnTo)}`
}

export function getResidentProfile(cityId: string, persona: TalkPersona): Promise<ResidentMeeting> {
  return request<ResidentMeeting>(
    '/talk/profile',
    { method: 'POST', body: JSON.stringify({ action: 'talk/profile', cityId, persona: sendablePersona(persona) }) },
    true,
  )
}

export function talkToResident(
  cityId: string,
  persona: TalkPersona,
  messages: TalkMessage[],
  language = 'en',
  options?: TalkResidentOptions,
): Promise<TalkReplyResult> {
  // Always keep the sent turn window <= 60 so long civs.mused.com histories never trip the 60-message API guard.
  const windowed = messages
    .slice(-MAX_SENT_MESSAGES)
    .map(m => ({ role: m.role, text: m.text }))
  const body: Record<string, unknown> = {
    action: 'talk',
    cityId,
    persona: sendablePersona(persona),
    messages: windowed,
    language,
  }
  if (options?.visitor) body.visitor = options.visitor
  if (options?.memory) body.memory = options.memory
  if (options?.interaction) body.interaction = options.interaction
  return request<TalkReplyResult>(
    '/talk',
    { method: 'POST', body: JSON.stringify(body) },
    true,
  )
}

export function getMusedMe(): Promise<{ user: CityUser }> {
  return request<{ user: CityUser }>('/me', { method: 'GET' }, true)
}

export function getMusedCity(cityId: string): Promise<MusedCityDetail> {
  return request<MusedCityDetail>(`/city?id=${encodeURIComponent(cityId)}`, {}, true)
}
