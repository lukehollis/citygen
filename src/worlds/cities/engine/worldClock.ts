// Canonical lightweight networked clock for shared living cities (e.g. Rome).
// All clients derive the same Roman time-of-day from a single UTC anchor (corrected by a
// lightweight NTP-style RTT ping to `/api/rome/world-clock`), eliminating per-NPC position packets.

/** Fixed UTC epoch anchor for Rome's shared 24-hour cycle (2026-01-01T00:00:00Z). */
export const WORLD_CLOCK_EPOCH_MS = Date.UTC(2026, 0, 1, 0, 0, 0)

/**
 * Duration of one full 24-hour Roman day in real seconds (12 real minutes = 30s per Roman hour).
 * Long enough for natural-pace pedestrian commutes along street routes, short enough to enjoy
 * dawn, midday, golden sunset, and lamp-lit night within a single visit.
 */
export const WORLD_DAY_SECONDS = 12 * 60

export type WorldClockMode = 'live' | 'local'

export interface EngagedNpcLease {
  year: number
  agentIndex: number
  citizenCode?: string
  expiresAtMs: number
}

export interface SharedRumor {
  id: string
  year: number
  district: string
  residentName: string
  text: string
  createdAtMs: number
  expiresAtMs: number
}

export interface WorldClockSyncPayload {
  serverNowMs: number
  epochMs: number
  daySeconds: number
  worldHour: number
  worldDayIndex: number
  activeSessions: number
  engagedNpcs: EngagedNpcLease[]
  rumors: SharedRumor[]
}

/** Deterministic shared Roman day counter from the canonical UTC epoch. */
export function worldDayIndexAt(
  worldNowMs: number,
  daySeconds = WORLD_DAY_SECONDS,
  epochMs = WORLD_CLOCK_EPOCH_MS,
): number {
  const safeDayMs = Math.max(60, daySeconds) * 1000
  return Math.floor((worldNowMs - epochMs) / safeDayMs)
}

/** Deterministic Roman hour in [0, 24) for any UTC timestamp in milliseconds. */
export function worldHourAt(
  worldNowMs: number,
  daySeconds = WORLD_DAY_SECONDS,
  epochMs = WORLD_CLOCK_EPOCH_MS,
): number {
  const safeDaySec = Math.max(60, daySeconds)
  const elapsedSec = (worldNowMs - epochMs) * 0.001
  const daySec = ((elapsedSec % safeDaySec) + safeDaySec) % safeDaySec
  return (daySec / safeDaySec) * 24
}

/** Continuous deterministic animation seconds (wraps cleanly every 24 real hours for GPU float precision). */
export function worldAnimSecondsAt(
  worldNowMs: number,
  epochMs = WORLD_CLOCK_EPOCH_MS,
): number {
  const elapsedSec = (worldNowMs - epochMs) * 0.001
  return ((elapsedSec % 86400) + 86400) % 86400
}

/** Estimate `serverNowMs - localNowMs` using classic NTP midpoint latency compensation. */
export function estimateClockOffsetMs(
  clientSendMs: number,
  clientRecvMs: number,
  serverNowMs: number,
): number {
  const rttMs = Math.max(0, clientRecvMs - clientSendMs)
  return Math.round(serverNowMs + rttMs * 0.5 - clientRecvMs)
}
