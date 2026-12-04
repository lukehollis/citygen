// Real visitor identity & civs.mused.com conversation memory store.
// Strictly hydrated from real Mused accounts, explicit visitor profile entries, and real
// civs.mused.com message transcripts — never fabricated or mock memories.
import type {
  CityUser,
  CivsCharacterProfile,
  TalkInteractionContext,
  TalkMemoryContext,
  TalkMessage,
  TalkPersona,
  TalkVisitorContext,
} from './musedClient'

const VISITOR_STORAGE_KEY = 'rome_civs_visitor_v1'
const MEMORY_STORAGE_KEY = 'rome_civs_memories_v1'
const MAX_STORED_CHARACTERS = 200
const MAX_VISITOR_FACTS = 12
const MAX_CHAR_DETAILS = 8

export interface VisitorIdentity {
  name?: string
  nameSource?: 'mused' | 'manual' | 'chat'
  bio?: string
  musedUserId?: number
  musedUserName?: string
  rememberedFacts: string[]
  updatedAt: string
}

export interface CompactTurn {
  role: 'user' | 'assistant'
  text: string
}

export interface CharacterMemoryRecord {
  characterKey: string
  ref?: string
  name: string
  occupation?: string
  messageCount: number
  meetingsCount: number
  lastSpokeAt: string
  lastYear?: number
  lastPlace?: string
  lastClock?: string
  lastUserText?: string
  lastAssistantText?: string
  recentTurns: CompactTurn[]
  knownVisitorDetails: string[]
  discussedTopics: string[]
  civsReveriesCount?: number
  civsLifeStorySnippet?: string
}

export interface CharacterMemoryStore {
  version: 1
  byKey: Record<string, CharacterMemoryRecord>
  keyByRef: Record<string, string>
}

export interface LiveVisitorRuntime {
  carrying?: string[]
  activeErrand?: string
  currentPlace?: string
}

type MemoryListener = () => void
const listeners = new Set<MemoryListener>()

export function subscribeConversationMemory(listener: MemoryListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function notifyMemoryChanged() {
  for (const listener of listeners) {
    listener()
  }
}

function safeStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function slugKeyPart(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'someone'
}

/** Deterministic fallback hash matching hex shape when ref is absent (pure JS, no node:crypto). */
function fallbackRefHash(parts: string[]): string {
  const joined = parts.join('|')
  let h1 = 0x811c9dc5
  let h2 = 0x1000193
  for (let i = 0; i < joined.length; i++) {
    const ch = joined.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.slice(0, 12)
}

/** Canonical civs.mused.com resident key matching src/app/api/mused/handler.ts. */
export function computeResidentKey(
  cityId: string,
  persona: Pick<TalkPersona, 'name' | 'ref' | 'occupation' | 'home' | 'era_name' | 'sex'>,
): string {
  const ref = persona.ref && persona.ref.trim()
    ? persona.ref.trim()
    : fallbackRefHash([persona.occupation ?? '', persona.home ?? '', persona.era_name ?? '', persona.sex ?? ''])
  return `city:${cityId}:${slugKeyPart(ref)}:${slugKeyPart(persona.name)}`
}

function cleanSnippet(text: string, limit: number): string {
  const collapsed = text.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (collapsed.length <= limit) return collapsed
  return `${collapsed.slice(0, Math.max(1, limit - 1)).trimEnd()}…`
}

function dedupeStrings(items: string[], maxCount: number): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of items) {
    const cleaned = cleanSnippet(raw, 140)
    if (!cleaned) continue
    const norm = cleaned.toLowerCase()
    if (seen.has(norm)) continue
    seen.add(norm)
    out.push(cleaned)
    if (out.length >= maxCount) break
  }
  return out
}

const NAME_STOP_WORDS = new Set([
  'a', 'an', 'the', 'just', 'here', 'from', 'not', 'very', 'so', 'too', 'really', 'quite', 'pretty',
  'going', 'walking', 'looking', 'trying', 'asking', 'wondering', 'visiting', 'traveling', 'travelling',
  'passing', 'stopping', 'staying', 'talking', 'speaking', 'learning', 'studying', 'working', 'reading',
  'curious', 'interested', 'happy', 'glad', 'sorry', 'fine', 'good', 'well', 'tired', 'hungry', 'thirsty',
  'lost', 'new', 'old', 'back', 'ready', 'sure', 'afraid', 'worried', 'excited', 'amazed', 'impressed',
  'still', 'also', 'already', 'always', 'never', 'only', 'almost', 'actually', 'honestly', 'currently',
  'someone', 'somebody', 'nobody', 'anyone', 'everyone', 'stranger', 'visitor', 'traveler', 'traveller',
  'student', 'friend', 'citizen', 'roman', 'person', 'human', 'man', 'woman', 'boy', 'girl',
  'in', 'at', 'on', 'by', 'with', 'about', 'for', 'of', 'to', 'out', 'up', 'down', 'over', 'under',
  'your', 'my', 'our', 'his', 'her', 'their', 'this', 'that', 'these', 'those', 'what', 'who', 'where',
])

const NAME_TRAILING_STOPS = new Set([
  'and', 'from', 'in', 'of', 'at', 'who', 'here', 'visiting', 'walking', 'studying', 'working', 'to', 'for', 'but', 'so',
])

function parseCandidateName(raw: string): string | null {
  const tokens = raw
    .trim()
    .replace(/^[^A-Za-zÀ-ÖØ-öø-ÿ]+|[^A-Za-zÀ-ÖØ-öø-ÿ'-]+$/g, '')
    .split(/\s+/)
    .filter(Boolean)
  const kept: string[] = []
  for (const tok of tokens) {
    const clean = tok.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ'-]/g, '')
    if (!clean) break
    const lower = clean.toLowerCase()
    if (kept.length === 0) {
      if (NAME_STOP_WORDS.has(lower) || clean.length < 2 || clean.length > 24) return null
      kept.push(clean)
    } else {
      if (NAME_TRAILING_STOPS.has(lower) || NAME_STOP_WORDS.has(lower) || clean.length > 24) break
      // Only keep a second word if capitalized (e.g. "Luke Hollis") so we don't swallow trailing verbs
      if (!/^[A-ZÀ-ÖØ-Þ]/.test(clean)) break
      kept.push(clean)
      if (kept.length >= 2) break
    }
  }
  if (!kept.length) return null
  const formatted = kept.map(w => w[0].toUpperCase() + w.slice(1)).join(' ')
  return formatted.length >= 2 && formatted.length <= 42 ? formatted : null
}

/**
 * Extract real self-disclosed name & facts strictly from the user's own messages.
 * Conservative patterns with stop-word guards avoid hallucinating or misparsing normal phrases.
 */
export function extractVisitorFactsFromMessages(messages: readonly TalkMessage[]): {
  name?: string
  facts: string[]
} {
  let detectedName: string | undefined
  const facts: string[] = []

  for (const msg of messages) {
    if (msg.role !== 'user') continue
    const text = msg.text.replace(/\s+/g, ' ').trim()
    if (!text) continue

    // 1. Explicit name introductions
    const explicitNamePatterns = [
      /\bmy name is\s+([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'-]*(?:\s+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'-]*)?)/i,
      /\bcall me\s+([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'-]*(?:\s+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'-]*)?)/i,
      /\bi am called\s+([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'-]*(?:\s+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'-]*)?)/i,
      /\bname['’]s\s+([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'-]*(?:\s+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'-]*)?)/i,
    ]
    for (const pat of explicitNamePatterns) {
      const m = text.match(pat)
      if (m?.[1]) {
        const parsed = parseCandidateName(m[1])
        if (parsed) detectedName = parsed
      }
    }
    // Capitalized "I'm <ProperName>" / "I am <ProperName>" (requires explicit uppercase first letter to avoid adjectives)
    const imMatch = text.match(/\b(?:I'm|I’m|I am)\s+([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'-]{1,22}(?:\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'-]{1,22})?)(?=\s*[,!.?;\n]|\s+(?:and|from|here|visiting|a|an)\b|$)/)
    if (imMatch?.[1]) {
      const parsed = parseCandidateName(imMatch[1])
      if (parsed) detectedName = parsed
    }

    // 2. Origin / residence
    const originMatch = text.match(/\b(?:i(?:'m|’m| am)?\s+(?:come\s+)?from|i come from|i live in|i grew up in)\s+([A-Za-z0-9À-ÖØ-öø-ÿ ,'-]{2,48})(?=[.!?;]|$|\s+(?:and|but|so)\b)/i)
    if (originMatch?.[1]) {
      const loc = cleanSnippet(originMatch[1].replace(/[,.]+$/, ''), 56)
      if (loc.length >= 2 && !/^(here|there|far|near|away|around)$/i.test(loc)) {
        facts.push(`From ${loc}`)
      }
    }

    // 3. Role / vocation / study
    const roleMatch = text.match(/\b(?:i(?:'m|’m| am)\s+(?:a|an)|i work as\s+(?:a|an)?|i study)\s+([A-Za-z0-9À-ÖØ-öø-ÿ ,'-]{2,54})(?=[.!?;]|$|\s+(?:and|but|who|trying|looking)\b)/i)
    if (roleMatch?.[1]) {
      const phrase = cleanSnippet(roleMatch[1].replace(/[,.]+$/, ''), 64)
      if (phrase.length >= 3 && !/^(bit|little|lot|moment|second|minute|friend of)$/i.test(phrase)) {
        const prefix = /\bi study\b/i.test(roleMatch[0]) ? 'Studies' : 'Is a'
        facts.push(`${prefix} ${phrase}`)
      }
    }

    // 4. Explicit "remember that..." / "don't forget..." details
    const rememberMatch = text.match(/\b(?:remember(?: that)?|don['’]t forget(?: that)?)\s+([^.!?\n]{4,110})/i)
    if (rememberMatch?.[1]) {
      const note = cleanSnippet(rememberMatch[1].replace(/^to\s+/i, ''), 110)
      // Skip questions like "remember what we talked about" or "remember me"
      if (note.length >= 5 && !/^(me|my name|who i am|what we|where we|when we)\b/i.test(note)) {
        facts.push(`Asked to remember: ${note}`)
      }
    }

    // 5. Explicit interests / favorite / goal
    const goalMatch = text.match(/\b(?:i(?:'m|’m| am)\s+looking for|i want to (?:see|visit|find|learn about)|i love)\s+([^.!?;,\n]{3,64})/i)
    if (goalMatch?.[1]) {
      const target = cleanSnippet(goalMatch[1], 68)
      if (target.length >= 3 && !/^(you|it|this|that|to talk|talking)$/i.test(target)) {
        facts.push(`Interested in ${target}`)
      }
    }
  }

  return {
    name: detectedName,
    facts: dedupeStrings(facts, MAX_CHAR_DETAILS),
  }
}

const TOPIC_PATTERNS: readonly [RegExp, string][] = [
  [/\b(forum|rostra|curia|senate|comitium)\b/i, 'the Forum and politics'],
  [/\b(colosseum|amphitheat|gladiator|circus|chariot|games|ludi)\b/i, 'the games and arenas'],
  [/\b(pantheon|temple|vesta|jupiter|church|basilica|gods?|pray|shrine)\b/i, 'temples and worship'],
  [/\b(bread|grain|wheat|bakery|pistrinum|wine|oil|food|meal|cena|tavern|market|shop|price|coin|sesterti|denari)\b/i, 'food, trade, and market prices'],
  [/\b(family|father|mother|wife|husband|child|children|son|daughter|gens|lineage|ancestors?)\b/i, 'family and household'],
  [/\b(bath|thermae|aqueduct|water|fountain|tiber|bridge|harbor|port)\b/i, 'baths, water, and the Tiber'],
  [/\b(emperor|caesar|augustus|nero|trajan|hadrian|constantine|pope|consul|king|war|legion|army|soldier)\b/i, 'rulers and public events'],
  [/\b(house|home|domus|insula|room|rent|subura|palatine|trastevere|capitol|esquiline|street|neighborhood)\b/i, 'neighborhood and daily home life'],
  [/\b(work|trade|craft|guild|collegi|patron|client|debt|wage|salutatio)\b/i, 'work, patrons, and guilds'],
  [/\b(errand|deliver|letter|scroll|tablet|favor|favour|quest)\b/i, 'errands across the city'],
]

export function extractTopicsFromMessages(messages: readonly TalkMessage[]): string[] {
  const topics: string[] = []
  const recent = messages.slice(-16)
  for (const [regex, label] of TOPIC_PATTERNS) {
    if (recent.some(m => regex.test(m.text))) {
      topics.push(label)
    }
  }
  return topics.slice(0, 4)
}

function defaultVisitor(): VisitorIdentity {
  return {
    rememberedFacts: [],
    updatedAt: new Date(0).toISOString(),
  }
}

export function loadVisitorIdentity(): VisitorIdentity {
  const storage = safeStorage()
  if (!storage) return defaultVisitor()
  const raw = storage.getItem(VISITOR_STORAGE_KEY)
  if (!raw) return defaultVisitor()
  try {
    const parsed = JSON.parse(raw) as Partial<VisitorIdentity>
    return {
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 60) : undefined,
      nameSource: parsed.nameSource === 'mused' || parsed.nameSource === 'manual' || parsed.nameSource === 'chat'
        ? parsed.nameSource
        : undefined,
      bio: typeof parsed.bio === 'string' && parsed.bio.trim() ? parsed.bio.trim().slice(0, 180) : undefined,
      musedUserId: typeof parsed.musedUserId === 'number' && Number.isFinite(parsed.musedUserId) ? parsed.musedUserId : undefined,
      musedUserName: typeof parsed.musedUserName === 'string' && parsed.musedUserName.trim() ? parsed.musedUserName.trim().slice(0, 60) : undefined,
      rememberedFacts: Array.isArray(parsed.rememberedFacts)
        ? dedupeStrings(parsed.rememberedFacts.filter((f): f is string => typeof f === 'string'), MAX_VISITOR_FACTS)
        : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    }
  } catch {
    return defaultVisitor()
  }
}

export function saveVisitorIdentity(next: VisitorIdentity): VisitorIdentity {
  const cleaned: VisitorIdentity = {
    name: next.name?.trim() ? cleanSnippet(next.name, 60) : undefined,
    nameSource: next.name?.trim() ? next.nameSource : undefined,
    bio: next.bio?.trim() ? cleanSnippet(next.bio, 180) : undefined,
    musedUserId: next.musedUserId,
    musedUserName: next.musedUserName?.trim() ? cleanSnippet(next.musedUserName, 60) : undefined,
    rememberedFacts: dedupeStrings(next.rememberedFacts, MAX_VISITOR_FACTS),
    updatedAt: new Date().toISOString(),
  }
  const storage = safeStorage()
  if (storage) {
    try {
      storage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(cleaned))
    } catch {
      // ignore storage quota errors
    }
  }
  notifyMemoryChanged()
  return cleaned
}

export function syncMusedUserIdentity(user: CityUser): VisitorIdentity {
  const current = loadVisitorIdentity()
  const musedName = user.name?.trim() ? cleanSnippet(user.name, 60) : undefined
  const shouldAdoptName = Boolean(musedName && current.nameSource !== 'manual')
  return saveVisitorIdentity({
    ...current,
    musedUserId: user.id,
    musedUserName: musedName,
    name: shouldAdoptName ? musedName : current.name,
    nameSource: shouldAdoptName ? 'mused' : current.nameSource,
  })
}

export function updateVisitorProfileManual(patch: {
  name?: string
  bio?: string
  rememberedFacts?: string[]
}): VisitorIdentity {
  const current = loadVisitorIdentity()
  const nextName = patch.name !== undefined ? patch.name.trim() : (current.name ?? '')
  return saveVisitorIdentity({
    ...current,
    name: nextName || undefined,
    nameSource: nextName ? 'manual' : undefined,
    bio: patch.bio !== undefined ? (patch.bio.trim() || undefined) : current.bio,
    rememberedFacts: patch.rememberedFacts !== undefined ? patch.rememberedFacts : current.rememberedFacts,
  })
}

function emptyStore(): CharacterMemoryStore {
  return { version: 1, byKey: {}, keyByRef: {} }
}

export function loadMemoryStore(): CharacterMemoryStore {
  const storage = safeStorage()
  if (!storage) return emptyStore()
  const raw = storage.getItem(MEMORY_STORAGE_KEY)
  if (!raw) return emptyStore()
  try {
    const parsed = JSON.parse(raw) as Partial<CharacterMemoryStore>
    if (!parsed || typeof parsed !== 'object' || typeof parsed.byKey !== 'object' || !parsed.byKey) {
      return emptyStore()
    }
    return {
      version: 1,
      byKey: parsed.byKey,
      keyByRef: parsed.keyByRef && typeof parsed.keyByRef === 'object' ? parsed.keyByRef : {},
    }
  } catch {
    return emptyStore()
  }
}

function saveMemoryStore(store: CharacterMemoryStore) {
  const entries = Object.values(store.byKey)
  if (entries.length > MAX_STORED_CHARACTERS) {
    entries.sort((a, b) => (b.lastSpokeAt || '').localeCompare(a.lastSpokeAt || ''))
    const keep = new Set(entries.slice(0, MAX_STORED_CHARACTERS).map(e => e.characterKey))
    for (const key of Object.keys(store.byKey)) {
      if (!keep.has(key)) delete store.byKey[key]
    }
    for (const [ref, key] of Object.entries(store.keyByRef)) {
      if (!keep.has(key)) delete store.keyByRef[ref]
    }
  }
  const storage = safeStorage()
  if (storage) {
    try {
      storage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(store))
    } catch {
      // ignore storage quota errors
    }
  }
  notifyMemoryChanged()
}

export function getCharacterMemory(
  cityId: string,
  lookup: { ref?: string; name?: string; occupation?: string; home?: string; era_name?: string; sex?: string },
): CharacterMemoryRecord | null {
  const store = loadMemoryStore()
  if (lookup.name) {
    const key = computeResidentKey(cityId, {
      name: lookup.name,
      ref: lookup.ref,
      occupation: lookup.occupation,
      home: lookup.home,
      era_name: lookup.era_name,
      sex: lookup.sex,
    })
    if (store.byKey[key]) return store.byKey[key]
  }
  if (lookup.ref) {
    const mappedKey = store.keyByRef[lookup.ref]
    if (mappedKey && store.byKey[mappedKey]) return store.byKey[mappedKey]
  }
  return null
}

export function getMemoryByRef(ref: string | undefined): CharacterMemoryRecord | null {
  if (!ref) return null
  const store = loadMemoryStore()
  const key = store.keyByRef[ref]
  return key ? (store.byKey[key] ?? null) : null
}

export function listKnownCharacterMemories(): CharacterMemoryRecord[] {
  const store = loadMemoryStore()
  return Object.values(store.byKey)
    .filter(rec => rec.messageCount > 0)
    .sort((a, b) => (b.lastSpokeAt || '').localeCompare(a.lastSpokeAt || ''))
}

function countReverieBlocks(reveries?: string): number {
  if (!reveries?.trim()) return 0
  return reveries
    .split(/^###\s*/m)
    .map(part => part.trim())
    .filter(Boolean).length
}

function absorbVisitorSelfDisclosures(extracted: { name?: string; facts: string[] }) {
  if (!extracted.name && !extracted.facts.length) return
  const current = loadVisitorIdentity()
  const adoptName = Boolean(extracted.name && !current.name)
  const mergedFacts = dedupeStrings([...extracted.facts, ...current.rememberedFacts], MAX_VISITOR_FACTS)
  const factsChanged = mergedFacts.length !== current.rememberedFacts.length
  if (!adoptName && !factsChanged) return
  saveVisitorIdentity({
    ...current,
    name: adoptName ? extracted.name : current.name,
    nameSource: adoptName ? 'chat' : current.nameSource,
    rememberedFacts: mergedFacts,
  })
}

/**
 * Reconcile real civs.mused.com history + character profile into the local acquaintance memory.
 * Called when getResidentProfile returns from civs.mused.com.
 */
export function syncMemoryFromCivsHistory(opts: {
  cityId: string
  persona: TalkPersona
  messages: readonly TalkMessage[]
  character: CivsCharacterProfile | null
  currentPlace?: string
}): CharacterMemoryRecord | null {
  const { cityId, persona, messages, character, currentPlace } = opts
  const key = computeResidentKey(cityId, persona)
  const store = loadMemoryStore()
  const existing = store.byKey[key] ?? (persona.ref && store.keyByRef[persona.ref] ? store.byKey[store.keyByRef[persona.ref]] : undefined)

  if (!messages.length && !existing) {
    return null
  }

  const extracted = extractVisitorFactsFromMessages(messages)
  absorbVisitorSelfDisclosures(extracted)

  const lastUser = [...messages].reverse().find(m => m.role === 'user')
  const lastAssistant = [...messages].reverse().find(m => m.role === 'assistant')
  const recentTurns: CompactTurn[] = messages.slice(-4).map(m => ({
    role: m.role,
    text: cleanSnippet(m.text, m.role === 'user' ? 180 : 220),
  }))

  const count = Math.max(existing?.messageCount ?? 0, messages.length)
  const record: CharacterMemoryRecord = {
    characterKey: key,
    ref: persona.ref ?? existing?.ref,
    name: persona.name,
    occupation: persona.occupation ?? existing?.occupation,
    messageCount: count,
    meetingsCount: Math.max(1, existing?.meetingsCount ?? (count > 0 ? 1 : 0)),
    lastSpokeAt: existing?.lastSpokeAt || new Date().toISOString(),
    lastYear: existing?.lastYear ?? persona.year,
    lastPlace: existing?.lastPlace ?? currentPlace ?? persona.home,
    lastClock: existing?.lastClock ?? persona.clock,
    lastUserText: lastUser ? cleanSnippet(lastUser.text, 200) : existing?.lastUserText,
    lastAssistantText: lastAssistant ? cleanSnippet(lastAssistant.text, 240) : existing?.lastAssistantText,
    recentTurns: recentTurns.length ? recentTurns : (existing?.recentTurns ?? []),
    knownVisitorDetails: dedupeStrings(
      [...extracted.facts, ...(existing?.knownVisitorDetails ?? [])],
      MAX_CHAR_DETAILS,
    ),
    discussedTopics: dedupeStrings(
      [...extractTopicsFromMessages(messages), ...(existing?.discussedTopics ?? [])],
      4,
    ),
    civsReveriesCount: character?.reveries ? countReverieBlocks(character.reveries) : existing?.civsReveriesCount,
    civsLifeStorySnippet: character?.life_story
      ? cleanSnippet(character.life_story, 220)
      : existing?.civsLifeStorySnippet,
  }

  store.byKey[key] = record
  if (record.ref) store.keyByRef[record.ref] = key
  saveMemoryStore(store)
  return record
}

/**
 * Record a completed live conversation turn after civs.mused.com replies.
 */
export function recordConversationTurn(opts: {
  cityId: string
  persona: TalkPersona
  allMessages: readonly TalkMessage[]
  isNewMeetingSession: boolean
  currentPlace?: string
  character?: CivsCharacterProfile | null
}): CharacterMemoryRecord {
  const { cityId, persona, allMessages, isNewMeetingSession, currentPlace, character } = opts
  const key = computeResidentKey(cityId, persona)
  const store = loadMemoryStore()
  const existing = store.byKey[key] ?? (persona.ref && store.keyByRef[persona.ref] ? store.byKey[store.keyByRef[persona.ref]] : undefined)

  const extracted = extractVisitorFactsFromMessages(allMessages)
  absorbVisitorSelfDisclosures(extracted)

  const lastUser = [...allMessages].reverse().find(m => m.role === 'user')
  const lastAssistant = [...allMessages].reverse().find(m => m.role === 'assistant')
  const recentTurns: CompactTurn[] = allMessages.slice(-4).map(m => ({
    role: m.role,
    text: cleanSnippet(m.text, m.role === 'user' ? 180 : 220),
  }))

  const prevCount = existing?.messageCount ?? 0
  const nextCount = Math.max(prevCount + 2, allMessages.length)
  const record: CharacterMemoryRecord = {
    characterKey: key,
    ref: persona.ref ?? existing?.ref,
    name: persona.name,
    occupation: persona.occupation ?? existing?.occupation,
    messageCount: nextCount,
    meetingsCount: (existing?.meetingsCount ?? 0) + (isNewMeetingSession ? 1 : existing ? 0 : 1),
    lastSpokeAt: new Date().toISOString(),
    lastYear: persona.year,
    lastPlace: currentPlace ?? existing?.lastPlace ?? persona.home,
    lastClock: persona.clock ?? existing?.lastClock,
    lastUserText: lastUser ? cleanSnippet(lastUser.text, 200) : existing?.lastUserText,
    lastAssistantText: lastAssistant ? cleanSnippet(lastAssistant.text, 240) : existing?.lastAssistantText,
    recentTurns,
    knownVisitorDetails: dedupeStrings(
      [...extracted.facts, ...(existing?.knownVisitorDetails ?? [])],
      MAX_CHAR_DETAILS,
    ),
    discussedTopics: dedupeStrings(
      [...extractTopicsFromMessages(allMessages), ...(existing?.discussedTopics ?? [])],
      4,
    ),
    civsReveriesCount: character?.reveries ? countReverieBlocks(character.reveries) : existing?.civsReveriesCount,
    civsLifeStorySnippet: character?.life_story
      ? cleanSnippet(character.life_story, 220)
      : existing?.civsLifeStorySnippet,
  }

  store.byKey[key] = record
  if (record.ref) store.keyByRef[record.ref] = key
  saveMemoryStore(store)
  return record
}

function formatYearShort(year: number): string {
  return year < 0 ? `${Math.abs(year)} BCE` : `${year} CE`
}

/**
 * Build structured visitor, memory, and interaction payloads + prioritized persona facts
 * so BOTH direct civs.mused.com AND mused.com/city/api remember who you are and your last details.
 */
export function buildEnrichedTalkContext(opts: {
  cityId: string
  persona: TalkPersona
  messages?: readonly TalkMessage[]
  visitor?: VisitorIdentity
  memory?: CharacterMemoryRecord | null
  runtime?: LiveVisitorRuntime
  interaction?: TalkInteractionContext
}): {
  persona: TalkPersona
  visitor: TalkVisitorContext
  memory: TalkMemoryContext
  interaction?: TalkInteractionContext
} {
  const visitorIdentity = opts.visitor ?? loadVisitorIdentity()
  const storedMemory = opts.memory !== undefined
    ? opts.memory
    : getCharacterMemory(opts.cityId, opts.persona)

  const liveExtracted = opts.messages?.length
    ? extractVisitorFactsFromMessages(opts.messages)
    : { facts: [] as string[] }

  const visitorName = visitorIdentity.name ?? liveExtracted.name
  const knownAboutVisitor = dedupeStrings(
    [
      ...(storedMemory?.knownVisitorDetails ?? []),
      ...liveExtracted.facts,
      ...visitorIdentity.rememberedFacts,
    ],
    8,
  )

  const visitor: TalkVisitorContext = {
    name: visitorName,
    bio: visitorIdentity.bio,
    known_details: knownAboutVisitor.length ? knownAboutVisitor : undefined,
    carrying: opts.runtime?.carrying?.length ? opts.runtime.carrying.slice(0, 6) : undefined,
    active_errand: opts.runtime?.activeErrand,
    location: opts.runtime?.currentPlace ?? opts.interaction?.current_place,
  }

  const msgCount = Math.max(storedMemory?.messageCount ?? 0, opts.messages?.length ?? 0)
  const metBefore = Boolean(storedMemory && storedMemory.messageCount > 0) || (opts.messages?.length ?? 0) > 0

  const memory: TalkMemoryContext = {
    met_before: metBefore,
    message_count: msgCount,
    meetings_count: storedMemory?.meetingsCount,
    last_place: storedMemory?.lastPlace,
    last_year: storedMemory?.lastYear,
    last_clock: storedMemory?.lastClock,
    last_user_message: storedMemory?.lastUserText,
    last_assistant_message: storedMemory?.lastAssistantText,
    recent_summary: storedMemory?.discussedTopics.length ? storedMemory.discussedTopics : undefined,
    known_about_visitor: knownAboutVisitor.length ? knownAboutVisitor : undefined,
  }

  // Build prioritized facts prepended to persona.facts so upstream mused.com/city/api ALSO receives
  // who the visitor is, live walking-together context, and last conversation details within the 20-fact cap.
  const priorityFacts: string[] = []
  const whoLabel = visitorName ? visitorName : 'this visitor'

  if (visitorName || visitorIdentity.bio) {
    const bioPart = visitorIdentity.bio ? ` — ${visitorIdentity.bio}` : ''
    priorityFacts.push(
      visitorName
        ? `Visitor speaking with you: ${visitorName}${bioPart}. Use their name naturally when appropriate.`
        : `Visitor speaking with you: ${visitorIdentity.bio}.`,
    )
  }
  if (knownAboutVisitor.length > 0) {
    priorityFacts.push(
      `Details you remember about ${whoLabel}: ${knownAboutVisitor.slice(0, 5).join('; ')}.`,
    )
  }
  if (metBefore && storedMemory) {
    const whereWhen: string[] = []
    if (storedMemory.lastPlace) whereWhen.push(`near ${storedMemory.lastPlace}`)
    if (storedMemory.lastYear !== undefined && storedMemory.lastYear !== opts.persona.year) {
      whereWhen.push(`in ${formatYearShort(storedMemory.lastYear)}`)
    }
    const locSuffix = whereWhen.length ? ` (last spoke ${whereWhen.join(' ')})` : ''
    priorityFacts.push(
      `You have spoken with ${whoLabel} before (${storedMemory.messageCount} saved messages on civs.mused.com${locSuffix}) — remember them warmly instead of treating them like a stranger.`,
    )
    if (storedMemory.lastUserText) {
      priorityFacts.push(`Last thing ${whoLabel} told you earlier: "${cleanSnippet(storedMemory.lastUserText, 160)}"`)
    }
    if (storedMemory.lastAssistantText) {
      priorityFacts.push(`Your last reply to ${whoLabel}: "${cleanSnippet(storedMemory.lastAssistantText, 160)}"`)
    }
  }
  if (opts.interaction) {
    const placePart = opts.interaction.current_place ? ` near ${opts.interaction.current_place}` : ''
    if (opts.interaction.mode === 'walking_together') {
      priorityFacts.push(
        opts.interaction.player_moving
          ? `Right now you and ${whoLabel} are walking side by side through Rome${placePart}.`
          : `You have been walking through Rome alongside ${whoLabel} and have just paused together${placePart}.`,
      )
    } else if (opts.interaction.mode === 'standing_together') {
      priorityFacts.push(`Right now you are standing face to face in the street speaking with ${whoLabel}${placePart}.`)
    } else if (opts.interaction.mode === 'strolling') {
      priorityFacts.push(`Right now you are continuing your walk through Rome${placePart} while ${whoLabel} walks along and talks with you.`)
    }
  }
  if (visitor.carrying?.length || visitor.active_errand) {
    const parts: string[] = []
    if (visitor.carrying?.length) parts.push(`carrying ${visitor.carrying.slice(0, 4).join(', ')}`)
    if (visitor.active_errand) parts.push(`running an errand: ${visitor.active_errand}`)
    priorityFacts.push(`You notice ${whoLabel} is ${parts.join(' and ')}.`)
  }

  let activityNow = opts.persona.activity_now
  if (opts.interaction?.mode === 'walking_together') {
    const place = opts.interaction.current_place ? ` near ${opts.interaction.current_place}` : ' through Rome'
    activityNow = opts.interaction.player_moving
      ? `walking alongside ${whoLabel}${place} while conversing`
      : `paused with ${whoLabel}${place} during your walk together`
  } else if (opts.interaction?.mode === 'standing_together') {
    const place = opts.interaction.current_place ? ` near ${opts.interaction.current_place}` : ''
    activityNow = `speaking face to face with ${whoLabel}${place}`
  }

  const baseFacts = opts.persona.facts ?? []
  const mergedFacts = [...priorityFacts, ...baseFacts].slice(0, 20)

  return {
    persona: {
      ...opts.persona,
      activity_now: activityNow,
      facts: mergedFacts,
    },
    visitor,
    memory,
    interaction: opts.interaction,
  }
}
