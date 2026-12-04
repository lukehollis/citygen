/**
 * End-to-end verification suite for:
 *   1. Visitor identity & civs.mused.com conversation memory extraction, persistence,
 *      ref-continuity (e.g. Octavian -> Augustus), and prioritized persona enrichment.
 *   2. /api/mused/handler.ts direct civs.mused.com context & rules injection, sanitization,
 *      residentKey parity, and >60 message window safety.
 *   3. 3D walk-and-talk companion steering, wall avoidance, Look-At / body facing,
 *      wait_here tracking, personal-space courtesy, teleport catch-up, and expressive emotes.
 */
import {
  buildDirectCivsTalkPayload,
  cleanPersona,
  cleanTalkExtras,
  residentKey,
} from '../src/app/api/mused/handler'
import {
  buildEnrichedTalkContext,
  computeResidentKey,
  extractVisitorFactsFromMessages,
  getCharacterMemory,
  loadVisitorIdentity,
  recordConversationTurn,
  syncMemoryFromCivsHistory,
  syncMusedUserIdentity,
  updateVisitorProfileManual,
} from '../src/worlds/cities/api/conversationMemory'
import type { TalkMessage, TalkPersona } from '../src/worlds/cities/api/musedClient'
import {
  detectReplyEmote,
  stepWalkAndTalkBody,
  type WalkAndTalkBodyState,
} from '../src/components/rome-hud/companionController'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`)
}

// Install an isolated in-memory localStorage for Node/Bun test execution
const memStorage = new Map<string, string>()
const fakeStorage: Storage = {
  get length() {
    return memStorage.size
  },
  clear() {
    memStorage.clear()
  },
  getItem(key: string) {
    return memStorage.get(key) ?? null
  },
  key(index: number) {
    return Array.from(memStorage.keys())[index] ?? null
  },
  removeItem(key: string) {
    memStorage.delete(key)
  },
  setItem(key: string, value: string) {
    memStorage.set(key, String(value))
  },
}
;(globalThis as unknown as { window?: { localStorage: Storage } }).window = {
  localStorage: fakeStorage,
}

const CITY_ID = 'cXNFjbGOE44r'

// 1. Visitor self-disclosure parsing & false-positive rejection
{
  const noisyMessages: TalkMessage[] = [
    { role: 'user', text: "I'm curious about bread prices and I'm walking near the Forum." },
    { role: 'assistant', text: 'Prices have risen since winter closed the sea.' },
    { role: 'user', text: "I'm fine, thanks! Remember what we talked about?" },
  ]
  const clean = extractVisitorFactsFromMessages(noisyMessages)
  assert(clean.name === undefined, `Should not misparse adjective as name, got "${clean.name}"`)
  assert(clean.facts.length === 0, `Should not invent facts from questions, got ${JSON.stringify(clean.facts)}`)

  const introMessages: TalkMessage[] = [
    {
      role: 'user',
      text: "Hello! My name is Luke Hollis. I'm from Boston and I work as an architect. Remember that I am sketching the arches of the Forum.",
    },
    { role: 'assistant', text: 'Salve Luke, welcome to the Forum Romanum.' },
  ]
  const parsed = extractVisitorFactsFromMessages(introMessages)
  assert(parsed.name === 'Luke Hollis', `Expected "Luke Hollis", got "${parsed.name}"`)
  assert(parsed.facts.some(f => f.includes('Boston')), `Expected origin Boston in ${JSON.stringify(parsed.facts)}`)
  assert(parsed.facts.some(f => f.toLowerCase().includes('architect')), `Expected architect role in ${JSON.stringify(parsed.facts)}`)
  assert(
    parsed.facts.some(f => f.includes('sketching the arches')),
    `Expected explicit remember note in ${JSON.stringify(parsed.facts)}`,
  )
  console.log('✓ Visitor self-disclosure extraction & false-positive rejection verified')
}

// 2. Resident key parity + civs.mused.com history sync + cross-name continuity (Octavian -> Augustus)
{
  memStorage.clear()
  const octavianPersona: TalkPersona = {
    name: 'Gaius Julius Caesar Octavianus',
    ref: 'notable-augustus',
    year: -34,
    city_name: 'Rome',
    occupation: "Caesar's heir",
    home: 'the Palatine',
    clock: '10:15',
    facts: ['Living on the Palatine'],
  }
  const serverClean = cleanPersona(octavianPersona)!
  assert(
    computeResidentKey(CITY_ID, octavianPersona) === residentKey(CITY_ID, serverClean),
    'Client computeResidentKey must match server residentKey identically',
  )

  const civsHistory: TalkMessage[] = [
    { role: 'user', text: 'My name is Luke. I am studying Roman aqueducts and marble temples.' },
    { role: 'assistant', text: 'Glad to meet you Luke. Agrippa and I have great plans for the Campus Martius.' },
    { role: 'user', text: 'Tell me about the temple of Apollo you are building on the Palatine.' },
    { role: 'assistant', text: 'White Carrara marble is already arriving by barge up the Tiber, Luke.' },
  ]
  const synced = syncMemoryFromCivsHistory({
    cityId: CITY_ID,
    persona: octavianPersona,
    messages: civsHistory,
    character: {
      name: octavianPersona.name,
      life_story: 'Born Gaius Octavius, adopted heir of Julius Caesar.',
      reveries: '### Memory 1: Meeting Luke\nSpoke with Luke about Carrara marble on the Palatine.',
    },
    currentPlace: 'House of Augustus',
  })
  assert(synced && synced.messageCount === 4, 'Expected 4 synced messages from civs.mused.com')
  assert(loadVisitorIdentity().name === 'Luke', 'Expected auto-learned visitor name "Luke"')

  // Jump forward to 2 BCE when his display name becomes "Imperator Caesar Augustus" (same ref!)
  const augustusPersona: TalkPersona = {
    name: 'Imperator Caesar Augustus',
    ref: 'notable-augustus',
    year: -2,
    city_name: 'Rome',
    occupation: 'First emperor',
    home: 'the Palatine',
    clock: '14:40',
    nearby: ['Forum of Augustus (forum)', 'Curia Julia (town hall)'],
    facts: ['Pontifex Maximus'],
  }
  const rememberedAsAugustus = getCharacterMemory(CITY_ID, augustusPersona)
  assert(rememberedAsAugustus !== null, 'Augustus should recall earlier conversation via stable ref')
  assert(
    rememberedAsAugustus.lastUserText?.includes('temple of Apollo'),
    'Augustus should remember the exact last user message',
  )

  // Verify Mused account hydration & manual override precedence
  syncMusedUserIdentity({ id: 42, name: 'Luke Mused', email: 'luke@example.com', can_build: true })
  assert(loadVisitorIdentity().name === 'Luke Mused', 'Signed-in Mused name should override chat-inferred name')
  updateVisitorProfileManual({ name: 'Lucius', bio: 'traveling architect' })
  syncMusedUserIdentity({ id: 42, name: 'Luke Mused', email: 'luke@example.com', can_build: true })
  assert(loadVisitorIdentity().name === 'Lucius', 'Manual visitor name should not be overwritten by Mused sync')

  // Build enriched live talk payload while walking together in Rome
  const enriched = buildEnrichedTalkContext({
    cityId: CITY_ID,
    persona: augustusPersona,
    messages: civsHistory,
    runtime: {
      carrying: ['12 sestertii', 'Wax tablet', 'Favour of Cicero'],
      activeErrand: 'Learn the city (Visit Forum of Augustus)',
      currentPlace: 'Forum of Augustus',
    },
    interaction: {
      mode: 'walking_together',
      distance_m: 1.9,
      player_moving: true,
      companion_following: true,
      current_place: 'Forum of Augustus',
    },
  })
  assert(enriched.visitor.name === 'Lucius', 'Enriched visitor name missing')
  assert(enriched.memory.met_before && enriched.memory.message_count === 4, 'Enriched memory count missing')
  assert(
    enriched.persona.activity_now?.includes('walking alongside Lucius'),
    `Expected live walking_together activity_now, got "${enriched.persona.activity_now}"`,
  )
  assert(
    (enriched.persona.facts?.length ?? 0) <= 20 &&
      enriched.persona.facts!.some(f => f.includes('Lucius')) &&
      enriched.persona.facts!.some(f => f.includes('4 saved messages')) &&
      enriched.persona.facts!.some(f => f.includes('temple of Apollo')),
    'Prioritized visitor identity & last details must sit at the top of persona.facts for upstream Mused parity',
  )

  // Verify direct civs.mused.com server payload & rules injection
  const cleanedExtras = cleanTalkExtras({
    visitor: enriched.visitor,
    memory: enriched.memory,
    interaction: enriched.interaction,
  })
  const directPayload = buildDirectCivsTalkPayload({
    cityId: CITY_ID,
    persona: cleanPersona(enriched.persona)!,
    question: 'Do you remember what we discussed when you were still building the temple of Apollo?',
    language: 'en',
    extras: cleanedExtras,
  })
  const ctx = directPayload.context as { lines: string[] }
  const rules = String(directPayload.rules)
  assert(
    ctx.lines.some(l => l.includes('Lucius') && l.includes('traveling architect')),
    'Direct civs context must include visitor name and bio',
  )
  assert(
    ctx.lines.some(l => l.includes('walking side by side') && l.includes('Forum of Augustus')),
    'Direct civs context must include live walking-together spatial state',
  )
  assert(
    ctx.lines.some(l => l.includes('4 prior messages saved on civs.mused.com')),
    'Direct civs context must include prior civs.mused.com message history',
  )
  assert(
    ctx.lines.some(l => l.includes('temple of Apollo')),
    'Direct civs context must include exact last user message',
  )
  assert(
    rules.includes('REMEMBER Lucius') && rules.includes('walking beside you'),
    'Direct civs rules must instruct character to remember visitor and react to walking together',
  )

  // Record a new turn and verify messageCount increments cleanly beyond 60
  const longHistory: TalkMessage[] = Array.from({ length: 64 }, (_, i) => ({
    role: i % 2 === 0 ? 'user' : 'assistant',
    text: i % 2 === 0 ? `Question #${i + 1}` : `Answer #${i + 1}`,
  }))
  const afterLongTurn = recordConversationTurn({
    cityId: CITY_ID,
    persona: augustusPersona,
    allMessages: longHistory,
    isNewMeetingSession: true,
    currentPlace: 'Forum of Augustus',
  })
  assert(afterLongTurn.messageCount === 64, `Expected 64 tracked messages, got ${afterLongTurn.messageCount}`)
  console.log('✓ civs.mused.com memory sync, Octavian->Augustus continuity & direct payload verified')
}

// 3. 3D walk-and-talk companion steering, wall avoidance, facing & emotes
{
  const wallBlocked = (x: number, z: number) => x >= 4 && x <= 6 && z >= -2 && z <= 2
  const flatGround = () => 12.0

  // 3A. walk_with_me follows a moving player while staying out of walls, then stops and faces player
  const body: WalkAndTalkBodyState = {
    x: 0,
    y: 12,
    z: 0,
    heading: 0,
    speed: 0,
    idleWanderTimer: 0,
    wanderGoalX: null,
    wanderGoalZ: null,
  }
  let walkedAnyStep = false
  for (let i = 0; i < 90; i++) {
    const px = 1.5 + i * 0.1
    const pz = 2.6 + i * 0.04
    const res = stepWalkAndTalkBody(body, {
      dt: 0.04,
      time: i * 0.04,
      phase: 0.3,
      mode: 'walk_with_me',
      player: { x: px, y: 12, z: pz, facing: Math.atan2(0.1, 0.04), moving: true, running: false },
      emote: 'none',
      emoteRemaining: 0,
      baseIdle: 'chat',
      heightAt: flatGround,
      blocked: wallBlocked,
    })
    if (res.walking) walkedAnyStep = true
    assert(!wallBlocked(body.x, body.z), `Companion entered blocked wall at (${body.x.toFixed(2)}, ${body.z.toFixed(2)})`)
  }
  assert(walkedAnyStep, 'Companion should walk alongside moving player in walk_with_me mode')

  // Player stops -> companion catches up and turns directly toward player
  const stopPx = 10.5
  const stopPz = 6.2
  let lastRes = stepWalkAndTalkBody(body, {
    dt: 0.04,
    time: 4.0,
    phase: 0.3,
    mode: 'walk_with_me',
    player: { x: stopPx, y: 12, z: stopPz, facing: 0, moving: false, running: false },
    emote: 'speaking',
    emoteRemaining: 3.0,
    baseIdle: 'chat',
    heightAt: flatGround,
    blocked: wallBlocked,
  })
  for (let i = 0; i < 65; i++) {
    lastRes = stepWalkAndTalkBody(body, {
      dt: 0.04,
      time: 4.04 + i * 0.04,
      phase: 0.3,
      mode: 'walk_with_me',
      player: { x: stopPx, y: 12, z: stopPz, facing: 0, moving: false, running: false },
      emote: 'speaking',
      emoteRemaining: 3.0,
      baseIdle: 'chat',
      heightAt: flatGround,
      blocked: wallBlocked,
    })
  }
  const distAfterStop = Math.hypot(stopPx - body.x, stopPz - body.z)
  assert(
    distAfterStop >= 1.1 && distAfterStop <= 2.8,
    `Companion should settle at comfortable conversation distance, got ${distAfterStop.toFixed(2)} m`,
  )
  assert(!lastRes.walking && lastRes.anim === 'chat', `Expected stopped chat animation, got ${lastRes.anim}`)
  const toPlayerX = (stopPx - body.x) / distAfterStop
  const toPlayerZ = (stopPz - body.z) / distAfterStop
  const facingDot = Math.sin(body.heading) * toPlayerX + Math.cos(body.heading) * toPlayerZ
  assert(facingDot > 0.94, `Companion should face the player when paused (dot=${facingDot.toFixed(2)})`)

  // 3B. Thinking & greeting emotes + teleport catch-up
  const thinkRes = stepWalkAndTalkBody(body, {
    dt: 0.04,
    time: 7.0,
    phase: 0.3,
    mode: 'walk_with_me',
    player: { x: stopPx, y: 12, z: stopPz, facing: 0, moving: false, running: false },
    emote: 'thinking',
    emoteRemaining: 10,
    baseIdle: 'idle',
    heightAt: flatGround,
    blocked: wallBlocked,
  })
  assert(thinkRes.anim === 'inspect_tablet', `Expected inspect_tablet while thinking, got ${thinkRes.anim}`)
  assert(detectReplyEmote('Salve Luke, good to see you again!') === 'greet', 'Greeting reply should trigger greet wave')
  assert(detectReplyEmote('That arch over there is the Arch of Titus.') === 'speaking', 'Normal reply should trigger speaking chat')

  // Player teleports 120 m away -> companion catches up near them
  stepWalkAndTalkBody(body, {
    dt: 0.04,
    time: 7.1,
    phase: 0.3,
    mode: 'walk_with_me',
    player: { x: 130, y: 12, z: 40, facing: 0, moving: false, running: false },
    emote: 'none',
    emoteRemaining: 0,
    baseIdle: 'idle',
    heightAt: flatGround,
    blocked: wallBlocked,
  })
  assert(
    Math.hypot(130 - body.x, 40 - body.z) < 4.5,
    'Companion should catch up smoothly if player teleports far away',
  )

  // 3C. wait_here stays anchored while turning to face orbiting player
  const waitBody: WalkAndTalkBodyState = {
    x: 20,
    y: 12,
    z: 20,
    heading: 0,
    speed: 0,
    idleWanderTimer: 0,
    wanderGoalX: null,
    wanderGoalZ: null,
  }
  for (let i = 0; i < 40; i++) {
    stepWalkAndTalkBody(waitBody, {
      dt: 0.04,
      time: i * 0.04,
      phase: 0.1,
      mode: 'wait_here',
      player: { x: 20, y: 12, z: 17, facing: 0, moving: false, running: false },
      emote: 'greet',
      emoteRemaining: 2.0,
      baseIdle: 'idle',
      heightAt: flatGround,
      blocked: wallBlocked,
    })
  }
  assert(Math.hypot(waitBody.x - 20, waitBody.z - 20) < 0.05, 'wait_here should stay anchored')
  const waitDot = Math.sin(waitBody.heading) * 0 + Math.cos(waitBody.heading) * -1
  assert(waitDot > 0.94, `wait_here should rotate to face player behind them (dot=${waitDot.toFixed(2)})`)

  console.log('✓ 3D companion walk_with_me, wall avoidance, facing, catch-up & wait_here verified')
}

console.log('\nALL CHARACTER MEMORY & WALKING COMPANION CHECKS PASSED!')
