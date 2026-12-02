import { existsSync } from 'node:fs'
import path from 'node:path'
import { connection } from 'next/server'

interface SqliteStatement {
  get: (...params: unknown[]) => Record<string, unknown> | undefined
  all: (...params: unknown[]) => Record<string, unknown>[]
}

interface SqliteDatabase {
  prepare: (sql: string) => SqliteStatement
  close: () => void
}

const SQLITE_FILE = path.join(process.cwd(), 'data', 'rome_population.sqlite')

let cachedDb: SqliteDatabase | null = null

function openDb(): SqliteDatabase | null {
  if (cachedDb) return cachedDb
  if (!existsSync(SQLITE_FILE)) return null
  const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule
  const mod = getBuiltin?.('node:sqlite') as { DatabaseSync: new (filename: string, opts?: { readOnly?: boolean }) => SqliteDatabase } | undefined
  if (!mod?.DatabaseSync) return null
  cachedDb = new mod.DatabaseSync(SQLITE_FILE, { readOnly: true })
  return cachedDb
}

function hydrateRow(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    code: String(row.code),
    name: String(row.full_name),
    given: String(row.given_name),
    nomen: String(row.nomen),
    sex: String(row.sex) as 'm' | 'f',
    status: String(row.status),
    birthYear: Number(row.birth_year),
    deathYear: Number(row.death_year),
    causeOfDeath: String(row.cause_of_death),
    gensId: String(row.gens_id),
    generation: Number(row.generation),
    fatherId: row.father_id === null || row.father_id === undefined ? null : Number(row.father_id),
    motherId: row.mother_id === null || row.mother_id === undefined ? null : Number(row.mother_id),
    spouseId: row.spouse_id === null || row.spouse_id === undefined ? null : Number(row.spouse_id),
    marriageYear: row.marriage_year === null || row.marriage_year === undefined ? null : Number(row.marriage_year),
    manumissionYear: row.manumission_year === null || row.manumission_year === undefined ? null : Number(row.manumission_year),
    district: String(row.district),
    lotSeed: Number(row.lot_seed),
    tradeId: String(row.trade_id),
    occupation: String(row.occupation),
    religion: String(row.religion),
    archetypeId: String(row.archetype_id),
    eraId: String(row.era_id),
    childrenIds: JSON.parse(String(row.children_json || '[]')) as number[],
    lifeEvents: JSON.parse(String(row.life_events_json || '[]')) as [number, string][],
  }
}

export async function GET(request: Request) {
  await connection()
  const url = new URL(request.url)
  const sp = url.searchParams
  const db = openDb()
  if (!db) {
    return Response.json(
      { error: 'Roman population ledger not generated yet. Run `uv run python scripts/build_rome_population.py`.' },
      { status: 503 },
    )
  }

  // 1. Summary endpoint
  if (sp.get('summary') === '1') {
    const total = db.prepare('SELECT COUNT(*) AS n FROM citizens').get()
    const gentesCount = db.prepare('SELECT COUNT(*) AS n FROM gentes').get()
    const eras = db.prepare('SELECT * FROM era_stats ORDER BY from_year ASC').all()
    return Response.json(
      {
        totalSimulatedRomans: Number(total?.n ?? 0),
        gentesCount: Number(gentesCount?.n ?? 0),
        eras,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }

  // 2. Single citizen + multi-generation family tree by numeric id or code
  const idParam = sp.get('id')
  const codeParam = sp.get('code')
  if (idParam || codeParam) {
    const row = idParam
      ? db.prepare('SELECT * FROM citizens WHERE id = ?').get(Number(idParam))
      : db.prepare('SELECT * FROM citizens WHERE code = ?').get(String(codeParam))
    if (!row) {
      return Response.json({ error: 'Citizen not found in Roman population ledger.' }, { status: 404 })
    }
    const citizen = hydrateRow(row)
    const getById = (cid: number | null) => {
      if (!cid) return null
      const r = db.prepare('SELECT * FROM citizens WHERE id = ?').get(cid)
      return r ? hydrateRow(r) : null
    }
    const father = getById(citizen.fatherId)
    const mother = getById(citizen.motherId)
    const spouse = getById(citizen.spouseId)
    const children = citizen.childrenIds.slice(0, 8).map(cid => getById(cid)).filter(Boolean)
    const siblings = citizen.fatherId
      ? db.prepare('SELECT * FROM citizens WHERE father_id = ? AND id != ? LIMIT 6').all(citizen.fatherId, citizen.id).map(hydrateRow)
      : []
    const grandparents = [
      father?.fatherId ? getById(father.fatherId) : null,
      father?.motherId ? getById(father.motherId) : null,
      mother?.fatherId ? getById(mother.fatherId) : null,
      mother?.motherId ? getById(mother.motherId) : null,
    ].filter(Boolean)
    const gens = db.prepare('SELECT * FROM gentes WHERE gens_id = ?').get(citizen.gensId)

    return Response.json(
      {
        citizen,
        gens: gens ? JSON.parse(String(gens.data_json)) : null,
        lineage: { father, mother, spouse, children, siblings, grandparents },
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }

  // 3. Gens dynasty lineage across centuries
  const gensParam = sp.get('gens')
  if (gensParam) {
    const gens = db.prepare('SELECT * FROM gentes WHERE gens_id = ?').get(gensParam)
    if (!gens) return Response.json({ error: 'Gens not found.' }, { status: 404 })
    const yearParam = sp.get('year')
    const members = yearParam !== null
      ? db.prepare('SELECT * FROM citizens WHERE gens_id = ? AND birth_year <= ? AND death_year > ? ORDER BY birth_year ASC LIMIT 50')
          .all(gensParam, Number(yearParam), Number(yearParam))
          .map(hydrateRow)
      : db.prepare('SELECT * FROM citizens WHERE gens_id = ? ORDER BY birth_year ASC LIMIT 80')
          .all(gensParam)
          .map(hydrateRow)
    const totalMembers = db.prepare('SELECT COUNT(*) AS n FROM citizens WHERE gens_id = ?').get(gensParam)
    return Response.json(
      {
        gens: JSON.parse(String(gens.data_json)),
        totalMembers: Number(totalMembers?.n ?? 0),
        members,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }

  // 4. Living citizens at a given historical year (optionally filtered by district or search query)
  const yearNum = Number(sp.get('year') ?? 320)
  const limit = Math.max(1, Math.min(100, Number(sp.get('limit') ?? 30)))
  const district = sp.get('district')
  const q = sp.get('q')?.trim()

  let rows: Record<string, unknown>[]
  let aliveTotal: Record<string, unknown> | undefined
  if (q) {
    const like = `%${q}%`
    rows = db.prepare(
      'SELECT * FROM citizens WHERE birth_year <= ? AND death_year > ? AND (full_name LIKE ? OR occupation LIKE ? OR district LIKE ?) ORDER BY generation DESC, id ASC LIMIT ?',
    ).all(yearNum, yearNum, like, like, like, limit)
    aliveTotal = db.prepare(
      'SELECT COUNT(*) AS n FROM citizens WHERE birth_year <= ? AND death_year > ? AND (full_name LIKE ? OR occupation LIKE ? OR district LIKE ?)',
    ).get(yearNum, yearNum, like, like, like)
  } else if (district) {
    rows = db.prepare(
      'SELECT * FROM citizens WHERE birth_year <= ? AND death_year > ? AND district = ? ORDER BY generation DESC, id ASC LIMIT ?',
    ).all(yearNum, yearNum, district, limit)
    aliveTotal = db.prepare(
      'SELECT COUNT(*) AS n FROM citizens WHERE birth_year <= ? AND death_year > ? AND district = ?',
    ).get(yearNum, yearNum, district)
  } else {
    rows = db.prepare(
      'SELECT * FROM citizens WHERE birth_year <= ? AND death_year > ? ORDER BY generation DESC, id ASC LIMIT ?',
    ).all(yearNum, yearNum, limit)
    aliveTotal = db.prepare(
      'SELECT COUNT(*) AS n FROM citizens WHERE birth_year <= ? AND death_year > ?',
    ).get(yearNum, yearNum)
  }

  return Response.json(
    {
      year: yearNum,
      livingInLedger: Number(aliveTotal?.n ?? 0),
      citizens: rows.map(hydrateRow),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
