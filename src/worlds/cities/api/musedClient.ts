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
}

export interface TalkMessage {
  role: 'user' | 'assistant'
  text: string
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

export function getMusedToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(TOKEN_KEY)
}

function setMusedToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token)
}

export class MusedApiError extends Error {
  constructor(readonly status: number, message: string, readonly code?: string) {
    super(message)
    this.name = 'MusedApiError'
  }
}

async function request<T>(path: string, init: RequestInit = {}, authorize = false): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Content-Type', 'application/json')
  const token = getMusedToken()
  if (authorize && token) headers.set('Authorization', `Token ${token}`)
  let response: Response
  try {
    response = await fetch(`/api/mused${path}`, { ...init, headers, cache: 'no-store' })
  } catch {
    throw new MusedApiError(0, 'Could not reach the Mused city service.')
  }
  const data = await response.json().catch(() => null) as { error?: string; code?: string } | null
  if (!response.ok) throw new MusedApiError(response.status, data?.error ?? `The Mused city service answered ${response.status}.`, data?.code)
  return data as T
}

export async function signInWithMused(): Promise<SignInResult> {
  const session = await request<{ user: unknown; token: string | null }>('/session', { method: 'POST', body: JSON.stringify({ action: 'session' }) })
    .catch((error: unknown) => error instanceof MusedApiError ? error : new MusedApiError(0, String(error)))
  if (session instanceof MusedApiError) return { state: 'error', message: session.message }
  if (!session.user || !session.token) {
    window.localStorage.removeItem(TOKEN_KEY)
    return { state: 'signed-out' }
  }
  const result = await request<{ user: CityUser; token: string }>('/auth', { method: 'POST', body: JSON.stringify({ action: 'auth', token: session.token }) })
    .catch((error: unknown) => error instanceof MusedApiError ? error : new MusedApiError(0, String(error)))
  if (result instanceof MusedApiError) return { state: 'error', message: result.message }
  setMusedToken(result.token)
  return { state: 'signed-in', user: result.user, token: result.token }
}

export function musedLoginUrl(): string {
  const returnTo = `${window.location.pathname}${window.location.search}`
  return `https://mused.com/login/?redirect_to=${encodeURIComponent(returnTo)}`
}

export function talkToResident(cityId: string, persona: TalkPersona, messages: TalkMessage[]): Promise<{ reply: string }> {
  return request('/talk', { method: 'POST', body: JSON.stringify({ action: 'talk', cityId, persona, messages }) }, true)
}

export function getMusedCity(cityId: string): Promise<MusedCityDetail> {
  return request(`/city?id=${encodeURIComponent(cityId)}`, {}, true)
}
