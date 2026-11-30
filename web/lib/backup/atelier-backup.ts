import type { Pool } from 'pg'
import { pool as defaultPool } from '@/lib/db'
import { ensureSchema } from '@/lib/db/ensure'
import { ensureGuestUser, GUEST_USER_ID } from '@/lib/current-user'

export const BACKUP_FORMAT = 'atelier-backup'
export const BACKUP_VERSION = 1

/** Curriculum + progress tables. Auth sessions/tokens stay out of restore. */
const CURRICULUM_TABLES = [
  'user',
  'chess_progress',
  'books',
  'book_pages',
  'chapters',
  'lessons',
  'study_nodes',
  'puzzles',
  'attempts',
  'jobs',
  'research_cache',
  'lichess_links',
  'imported_games',
] as const

type TableName = (typeof CURRICULUM_TABLES)[number]

export type AtelierBackup = {
  format: typeof BACKUP_FORMAT
  version: typeof BACKUP_VERSION
  exportedAt: string
  source: { databaseUrlHost?: string; guestUserId: string }
  counts: Record<string, number>
  tables: Record<TableName, unknown[]>
}

function activePool(override?: Pool) {
  return override || defaultPool
}

function serializeRow(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    if (value instanceof Date) out[key] = value.toISOString()
    else out[key] = value
  }
  return out
}

function quoteIdent(name: string) {
  return `"${name.replace(/"/g, '""')}"`
}

function tableSql(table: TableName) {
  return table === 'user' ? '"user"' : quoteIdent(table)
}

export async function exportAtelierBackup(opts?: { pool?: Pool }): Promise<AtelierBackup> {
  const db = activePool(opts?.pool)
  process.env.DATABASE_URL ||= ''
  // ensureSchema uses default pool — only call when using default.
  if (!opts?.pool) {
    await ensureSchema()
    await ensureGuestUser()
  }

  const tables = {} as Record<TableName, unknown[]>
  const counts: Record<string, number> = {}

  for (const table of CURRICULUM_TABLES) {
    const result = await db.query(`SELECT * FROM ${tableSql(table)}`)
    tables[table] = result.rows.map((row) => serializeRow(row as Record<string, unknown>))
    counts[table] = result.rows.length
  }

  let host: string | undefined
  try {
    host = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).host : undefined
  } catch {
    host = undefined
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    source: { databaseUrlHost: host, guestUserId: GUEST_USER_ID },
    counts,
    tables,
  }
}

function assertBackup(payload: unknown): AtelierBackup {
  if (!payload || typeof payload !== 'object') throw new Error('Backup payload must be a JSON object.')
  const data = payload as Partial<AtelierBackup>
  if (data.format !== BACKUP_FORMAT) throw new Error(`Unsupported backup format: ${String(data.format)}`)
  if (data.version !== BACKUP_VERSION) throw new Error(`Unsupported backup version: ${String(data.version)}`)
  if (!data.tables || typeof data.tables !== 'object') throw new Error('Backup is missing tables.')
  return data as AtelierBackup
}

async function wipeCurriculum(db: Pool) {
  const wipeOrder = [
    'study_nodes',
    'attempts',
    'puzzles',
    'imported_games',
    'lessons',
    'book_pages',
    'chapters',
    'books',
    'jobs',
    'research_cache',
    'lichess_links',
    'chess_progress',
  ]
  for (const table of wipeOrder) {
    await db.query(`DELETE FROM ${quoteIdent(table)}`)
  }
}

const TEXT_ARRAY_COLUMNS = new Set(['completedChapters', 'completedLessonIds'])
const JSONB_COLUMNS = new Set([
  'arrows', 'marks', 'notes', 'solution', 'payload', 'explorer', 'engine',
])

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)
}

/** text[] stays as JS string arrays; jsonb columns become JSON text + ::jsonb. */
function bindValue(key: string, value: unknown): { sql: string; value: unknown } {
  if (value === null || value === undefined) return { sql: '?', value: null }
  if (value instanceof Date) return { sql: '?', value: value.toISOString() }
  if (TEXT_ARRAY_COLUMNS.has(key) && Array.isArray(value)) return { sql: '?', value }
  if (JSONB_COLUMNS.has(key) || isPlainObject(value) || (Array.isArray(value) && value.some((item) => item !== null && typeof item === 'object'))) {
    return { sql: '?::jsonb', value: JSON.stringify(value ?? null) }
  }
  if (Array.isArray(value)) {
    // String arrays on jsonb columns (e.g. puzzles.solution) still need jsonb.
    return { sql: '?::jsonb', value: JSON.stringify(value) }
  }
  return { sql: '?', value }
}

async function insertRows(db: Pool, table: TableName, rows: unknown[]) {
  if (!rows.length) return 0
  let inserted = 0
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue
    const row = raw as Record<string, unknown>
    const keys = Object.keys(row)
    if (!keys.length) continue
    const cols = keys.map(quoteIdent).join(', ')
    const bound = keys.map((key) => bindValue(key, row[key]))
    const placeholders = bound.map((item, index) => item.sql.replace('?', `$${index + 1}`)).join(', ')
    const values = bound.map((item) => item.value)
    await db.query(
      `INSERT INTO ${tableSql(table)} (${cols}) VALUES (${placeholders})
       ON CONFLICT DO NOTHING`,
      values,
    )
    inserted += 1
  }
  return inserted
}

export async function importAtelierBackup(
  payload: unknown,
  opts?: { wipe?: boolean; pool?: Pool; skipEnsure?: boolean },
) {
  const backup = assertBackup(payload)
  const db = activePool(opts?.pool)

  if (!opts?.pool && !opts?.skipEnsure) {
    await ensureSchema()
  }

  if (opts?.wipe !== false) {
    await wipeCurriculum(db)
  }

  if (!opts?.pool && !opts?.skipEnsure) {
    await ensureGuestUser()
  } else {
    // Minimal guest upsert for alternate pools (restore tests).
    await db.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
       VALUES ($1, 'Guest', 'guest@local', false, now(), now())
       ON CONFLICT (id) DO NOTHING`,
      [GUEST_USER_ID],
    )
  }

  const inserted: Record<string, number> = {}
  const order: TableName[] = [
    'user',
    'chess_progress',
    'books',
    'book_pages',
    'chapters',
    'lessons',
    'study_nodes',
    'puzzles',
    'attempts',
    'jobs',
    'research_cache',
    'lichess_links',
    'imported_games',
  ]

  for (const table of order) {
    const rows = backup.tables[table] || []
    inserted[table] = await insertRows(db, table, rows)
  }

  if (!opts?.pool && !opts?.skipEnsure) {
    await ensureGuestUser()
  }

  return {
    importedAt: new Date().toISOString(),
    exportedAt: backup.exportedAt,
    counts: backup.counts,
    inserted,
  }
}

export function backupFilename(backup: AtelierBackup) {
  const stamp = backup.exportedAt.replace(/[:.]/g, '-').slice(0, 19)
  return `atelier-backup-${stamp}.json`
}
