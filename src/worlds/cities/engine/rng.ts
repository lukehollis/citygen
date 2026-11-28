// Seeded randomness, so a plan always generates the same city
export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export type Rng = {
  (): number
  range: (a: number, b: number) => number
  int: (a: number, b: number) => number
  pick: <T>(items: readonly T[]) => T
  chance: (p: number) => boolean
}

export function makeRng(seed: number): Rng {
  let a = seed >>> 0 || 1
  const next = (() => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }) as Rng
  next.range = (lo, hi) => lo + (hi - lo) * next()
  next.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * next())
  next.pick = items => items[Math.floor(next() * items.length)]
  next.chance = p => next() < p
  return next
}

/** A stable value in [0, 1) for a grid cell, for color noise */
export function cellNoise(x: number, y: number, z = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
