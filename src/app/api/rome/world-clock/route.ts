import { connection } from 'next/server'
import {
  buildSanitizedDistrictRumor,
  WORLD_CLOCK_EPOCH_MS,
  WORLD_DAY_SECONDS,
  worldDayIndexAt,
  worldHourAt,
  type EngagedNpcLease,
  type SharedRumor,
  type WorldClockSyncPayload,
} from '@/worlds/cities/engine/worldClock'

interface SessionRecord {
  id: string
  year: number
  engagedAgentIndex: number | null
  citizenCode?: string
  expiresAtMs: number
  lastRumorAtMs?: number
}

const SESSION_TTL_MS = 35_000
const MAX_TRACKED_SESSIONS = 2000
const RUMOR_TTL_MS = 10 * 60_000
const MAX_TRACKED_RUMORS = 30
const RUMOR_COOLDOWN_MS = 20_000

// Lightweight process-local soft state for session count, NPC talk pauses, and district rumors.
// Core NPC positions, day plans, inventories, and social graphs are 100% deterministic from UTC
// time, so multi-instance or cold starts stay synchronized even without shared memory.
const globalStore = globalThis as unknown as {
  __romeWorldClockSessions?: Map<string, SessionRecord>
  __romeWorldClockRumors?: SharedRumor[]
}
const sessions: Map<string, SessionRecord> =
  globalStore.__romeWorldClockSessions ??
  (globalStore.__romeWorldClockSessions = new Map<string, SessionRecord>())
const rumors: SharedRumor[] =
  globalStore.__romeWorldClockRumors ??
  (globalStore.__romeWorldClockRumors = [])

function pruneState(nowMs: number) {
  for (const [key, rec] of sessions) {
    if (rec.expiresAtMs <= nowMs) sessions.delete(key)
  }
  if (sessions.size > MAX_TRACKED_SESSIONS) {
    const excess = sessions.size - MAX_TRACKED_SESSIONS
    let removed = 0
    for (const key of sessions.keys()) {
      sessions.delete(key)
      if (++removed >= excess) break
    }
  }
  for (let i = rumors.length - 1; i >= 0; i--) {
    if (rumors[i].expiresAtMs <= nowMs) rumors.splice(i, 1)
  }
  if (rumors.length > MAX_TRACKED_RUMORS) {
    rumors.splice(0, rumors.length - MAX_TRACKED_RUMORS)
  }
}

function cleanSessionId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(trimmed)) return null
  return trimmed
}

function buildPayload(nowMs: number, filterYear?: number | null): WorldClockSyncPayload {
  pruneState(nowMs)
  const engagedByKey = new Map<string, EngagedNpcLease>()
  for (const rec of sessions.values()) {
    if (rec.engagedAgentIndex === null) continue
    if (filterYear !== null && filterYear !== undefined && rec.year !== filterYear) continue
    const key = `${rec.year}:${rec.engagedAgentIndex}`
    const prev = engagedByKey.get(key)
    if (!prev || rec.expiresAtMs > prev.expiresAtMs) {
      engagedByKey.set(key, {
        year: rec.year,
        agentIndex: rec.engagedAgentIndex,
        citizenCode: rec.citizenCode,
        expiresAtMs: rec.expiresAtMs,
      })
    }
  }
  const matchingRumors = rumors
    .filter(r => filterYear === null || filterYear === undefined || r.year === filterYear)
    .slice(-10)
  return {
    serverNowMs: nowMs,
    epochMs: WORLD_CLOCK_EPOCH_MS,
    daySeconds: WORLD_DAY_SECONDS,
    worldHour: worldHourAt(nowMs, WORLD_DAY_SECONDS, WORLD_CLOCK_EPOCH_MS),
    worldDayIndex: worldDayIndexAt(nowMs, WORLD_DAY_SECONDS, WORLD_CLOCK_EPOCH_MS),
    activeSessions: sessions.size,
    engagedNpcs: Array.from(engagedByKey.values()),
    rumors: matchingRumors,
  }
}

export async function GET(request: Request) {
  await connection()
  const nowMs = Date.now()
  const sp = new URL(request.url).searchParams
  const yearRaw = sp.get('year')
  const yearNum = yearRaw !== null && yearRaw.trim() !== '' ? Number(yearRaw) : null
  const filterYear = yearNum !== null && Number.isFinite(yearNum) ? Math.round(yearNum) : null

  const sid = cleanSessionId(sp.get('session'))
  if (sid) {
    const existing = sessions.get(sid)
    sessions.set(sid, {
      id: sid,
      year: filterYear ?? existing?.year ?? 320,
      engagedAgentIndex: existing?.engagedAgentIndex ?? null,
      citizenCode: existing?.citizenCode,
      expiresAtMs: nowMs + SESSION_TTL_MS,
      lastRumorAtMs: existing?.lastRumorAtMs,
    })
  }

  return Response.json(buildPayload(nowMs, filterYear), {
    headers: { 'Cache-Control': 'no-store' },
  })
}

export async function POST(request: Request) {
  await connection()
  const nowMs = Date.now()
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') {
    return Response.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }
  const sid = cleanSessionId(body.sessionId)
  if (!sid) {
    return Response.json({ error: 'A valid sessionId is required.' }, { status: 400 })
  }

  if (body.leave === true) {
    sessions.delete(sid)
    return Response.json(buildPayload(nowMs, null), {
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  const yearNum = Number(body.year)
  const year = Number.isFinite(yearNum) ? Math.round(yearNum) : 320
  const agentRaw = body.engagedAgentIndex
  const engagedAgentIndex =
    typeof agentRaw === 'number' && Number.isInteger(agentRaw) && agentRaw >= 0 && agentRaw < 100_000
      ? agentRaw
      : null
  const citizenCode =
    typeof body.citizenCode === 'string' && body.citizenCode.trim().length > 0
      ? body.citizenCode.trim().slice(0, 64)
      : undefined

  const existing = sessions.get(sid)
  let lastRumorAtMs = existing?.lastRumorAtMs

  // Optional sanitized cross-visitor district rumor ripple (template-bound, zero raw user PII)
  if (body.rumor && typeof body.rumor === 'object' && (!lastRumorAtMs || nowMs - lastRumorAtMs >= RUMOR_COOLDOWN_MS)) {
    const rObj = body.rumor as Record<string, unknown>
    rumors.push(
      buildSanitizedDistrictRumor({
        year,
        district: rObj.district,
        residentName: rObj.residentName,
        topic: rObj.topic,
        nowMs,
        ttlMs: RUMOR_TTL_MS,
        seq: rumors.length,
      }),
    )
    lastRumorAtMs = nowMs
  }

  sessions.set(sid, {
    id: sid,
    year,
    engagedAgentIndex,
    citizenCode,
    expiresAtMs: nowMs + SESSION_TTL_MS,
    lastRumorAtMs,
  })

  return Response.json(buildPayload(nowMs, year), {
    headers: { 'Cache-Control': 'no-store' },
  })
}
