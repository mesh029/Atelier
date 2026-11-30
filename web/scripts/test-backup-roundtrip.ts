import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { Client, Pool } from 'pg'
import { readFileSync } from 'node:fs'

function loadEnv() {
  try {
    for (const line of readFileSync(path.join(process.cwd(), '.env'), 'utf8').split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eq = trimmed.indexOf('=')
      if (eq <= 0) continue
      const key = trimmed.slice(0, eq).trim()
      let value = trimmed.slice(eq + 1).trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      if (!(key in process.env)) process.env[key] = value
    }
  } catch { /* optional */ }
}

const SOURCE_URL = process.env.DATABASE_URL || 'postgres://atelier:atelier@127.0.0.1:54329/atelier'
const BLANK_DB = 'atelier_blank'
const blankUrl = SOURCE_URL.replace(/\/[^/?]+(\?.*)?$/, `/${BLANK_DB}$1`)

async function ensureBlankDatabase() {
  const admin = new Client({ connectionString: SOURCE_URL })
  await admin.connect()
  try {
    await admin.query(`DROP DATABASE IF EXISTS ${BLANK_DB}`)
    await admin.query(`CREATE DATABASE ${BLANK_DB}`)
    console.log(`Created blank database ${BLANK_DB}`)
  } finally {
    await admin.end()
  }
}

async function migrateBlank(url: string) {
  process.env.DATABASE_URL = url
  // Fresh module graph so ensureSchema hits the blank pool.
  const { Pool: PgPool } = await import('pg')
  const migratePool = new PgPool({ connectionString: url })
  const statements = [
    `CREATE TABLE IF NOT EXISTS "user" (
      id text PRIMARY KEY,
      name text NOT NULL,
      email text NOT NULL UNIQUE,
      "emailVerified" boolean NOT NULL DEFAULT false,
      image text,
      "createdAt" timestamp NOT NULL DEFAULT now(),
      "updatedAt" timestamp NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS chess_progress (
      "userId" text PRIMARY KEY,
      "completedLessons" integer NOT NULL DEFAULT 0,
      accuracy integer NOT NULL DEFAULT 0,
      attempts integer NOT NULL DEFAULT 0,
      "correctMoves" integer NOT NULL DEFAULT 0,
      "solvedExercises" integer NOT NULL DEFAULT 0,
      "completedChapters" text[] NOT NULL DEFAULT ARRAY[]::text[],
      "completedLessonIds" text[] NOT NULL DEFAULT ARRAY[]::text[],
      "updatedAt" timestamp NOT NULL DEFAULT now()
    )`,
  ]
  for (const statement of statements) await migratePool.query(statement)

  // Run the same curriculum DDL as ensure.ts via a temporary pool swap is hard —
  // import ensure with DATABASE_URL already set BEFORE @/lib/db is first loaded.
  const ensureMod = await import('../lib/db/ensure')
  // Patch: ensureSchema uses default pool created at import of lib/db.
  // Force schema by executing ensure statements on migratePool directly.
  const ensureSource = readFileSync(path.join(process.cwd(), 'lib/db/ensure.ts'), 'utf8')
  // Fallback: call ensure after setting env, but lib/db may already be cached with source URL.
  // So duplicate curriculum CREATE from ensure by querying via dynamic eval of statements array.
  void ensureMod
  void ensureSource

  const { ensureSchema: _unused } = ensureMod
  void _unused

  // Execute curriculum DDL on blank pool by reading statements from ensure module's side effect.
  // Instead, re-run the known DDL list inline (kept in sync with ensure.ts).
  const curriculum = [
    `CREATE TABLE IF NOT EXISTS books (
      id text PRIMARY KEY,
      "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      title text NOT NULL,
      "sourceFilename" text NOT NULL,
      status text NOT NULL DEFAULT 'uploaded',
      error text,
      "createdAt" timestamp NOT NULL DEFAULT now(),
      "updatedAt" timestamp NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS book_pages (
      id text PRIMARY KEY,
      "bookId" text NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      "pageNumber" integer NOT NULL,
      text text NOT NULL DEFAULT '',
      "imagePath" text,
      "headingGuess" text,
      "diagramFen" text,
      "diagramConfidence" integer NOT NULL DEFAULT 0,
      "diagramStatus" text NOT NULL DEFAULT 'none'
    )`,
    `CREATE TABLE IF NOT EXISTS chapters (
      id text PRIMARY KEY,
      "bookId" text NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      title text NOT NULL,
      "startPage" integer NOT NULL,
      "endPage" integer NOT NULL,
      "sortOrder" integer NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS lessons (
      id text PRIMARY KEY,
      "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      "bookId" text,
      "chapterId" text,
      title text NOT NULL,
      subtitle text NOT NULL DEFAULT '',
      copy text NOT NULL DEFAULT '',
      takeaway text NOT NULL DEFAULT '',
      "startFen" text NOT NULL,
      "pageStart" integer,
      "pageEnd" integer,
      "createdAt" timestamp NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS study_nodes (
      id text PRIMARY KEY,
      "lessonId" text NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      "parentId" text,
      san text,
      "fromSquare" text,
      "toSquare" text,
      fen text NOT NULL,
      "isMainline" boolean NOT NULL DEFAULT false,
      comment text NOT NULL DEFAULT '',
      arrows jsonb NOT NULL DEFAULT '[]'::jsonb,
      marks jsonb NOT NULL DEFAULT '[]'::jsonb,
      notes jsonb NOT NULL DEFAULT '[]'::jsonb,
      "sortOrder" integer NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS puzzles (
      id text PRIMARY KEY,
      "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      "lessonId" text,
      fen text NOT NULL,
      solution jsonb NOT NULL DEFAULT '[]'::jsonb,
      prompt text NOT NULL,
      verified boolean NOT NULL DEFAULT false,
      origin text NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS attempts (
      id text PRIMARY KEY,
      "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      "lessonId" text,
      "puzzleId" text,
      san text NOT NULL,
      correct boolean NOT NULL,
      "createdAt" timestamp NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS jobs (
      id text PRIMARY KEY,
      "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      kind text NOT NULL,
      payload jsonb NOT NULL DEFAULT '{}'::jsonb,
      status text NOT NULL DEFAULT 'queued',
      error text,
      "createdAt" timestamp NOT NULL DEFAULT now(),
      "updatedAt" timestamp NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS research_cache (
      "fenKey" text PRIMARY KEY,
      explorer jsonb,
      engine jsonb,
      explanation text,
      "expiresAt" timestamp NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS lichess_links (
      "userId" text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
      username text NOT NULL,
      "accessToken" text,
      "updatedAt" timestamp NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS imported_games (
      id text PRIMARY KEY,
      "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      "lessonId" text,
      source text NOT NULL,
      "externalId" text,
      title text NOT NULL,
      opening text,
      eco text,
      result text,
      "playedAt" timestamp,
      pgn text NOT NULL,
      "createdAt" timestamp NOT NULL DEFAULT now()
    )`,
  ]
  for (const statement of curriculum) await migratePool.query(statement)
  await migratePool.end()
  console.log('Blank schema ready.')
}

async function counts(pool: Pool) {
  const tables = ['user', 'lessons', 'study_nodes', 'books', 'puzzles', 'imported_games', 'chess_progress']
  const out: Record<string, number> = {}
  for (const table of tables) {
    const quoted = table === 'user' ? '"user"' : `"${table}"`
    const result = await pool.query(`SELECT count(*)::int AS n FROM ${quoted}`)
    out[table] = result.rows[0]?.n ?? 0
  }
  return out
}

async function main() {
  loadEnv()
  process.env.DATABASE_URL = SOURCE_URL

  const sourcePool = new Pool({ connectionString: SOURCE_URL })
  const { exportAtelierBackup, importAtelierBackup, backupFilename } = await import('../lib/backup/atelier-backup')

  console.log('Exporting from source…')
  const backup = await exportAtelierBackup({ pool: sourcePool })
  const outDir = path.join(process.cwd(), 'data', 'backups')
  mkdirSync(outDir, { recursive: true })
  const filePath = path.join(outDir, backupFilename(backup))
  writeFileSync(filePath, JSON.stringify(backup, null, 2))
  console.log(`Wrote ${filePath}`)
  console.log('Source counts:', backup.counts)

  await sourcePool.end()

  await ensureBlankDatabase()
  await migrateBlank(blankUrl)

  const blankPool = new Pool({ connectionString: blankUrl })
  const before = await counts(blankPool)
  console.log('Blank before import:', before)

  console.log('Importing into blank database…')
  const result = await importAtelierBackup(backup, { pool: blankPool, wipe: true, skipEnsure: true })
  const after = await counts(blankPool)
  console.log('Blank after import:', after)
  console.log('Import result inserted:', result.inserted)

  const checks = ['lessons', 'study_nodes', 'books', 'imported_games'] as const
  const failures: string[] = []
  for (const key of checks) {
    const expected = backup.counts[key] ?? 0
    const got = after[key] ?? 0
    if (got !== expected) failures.push(`${key}: expected ${expected}, got ${got}`)
  }

  await blankPool.end()

  if (failures.length) {
    console.error('ROUNDTRIP FAILED')
    for (const line of failures) console.error(' -', line)
    process.exit(1)
  }

  console.log('ROUNDTRIP OK — blank database matches export counts.')
  console.log(`Backup file: ${filePath}`)
  console.log(`Blank DB URL: ${blankUrl}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
