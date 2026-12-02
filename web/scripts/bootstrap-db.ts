/**
 * Create auth + app tables on whatever DATABASE_URL points at (local or Aiven).
 * Safe to re-run (IF NOT EXISTS). Uses a single Client to stay under low connection limits.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { Client } from 'pg'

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
      process.env[key] = value
    }
  } catch {
    /* optional */
  }
}

function connectionOptions(url: string) {
  const needsSsl = /sslmode=require|aivencloud\.com|neon\.tech|supabase\.co|ssl=true|uselibpqcompat/i.test(url)
  let connectionString = url
  if (needsSsl && !/uselibpqcompat=/i.test(connectionString)) {
    connectionString += (connectionString.includes('?') ? '&' : '?') + 'uselibpqcompat=true'
  }
  return {
    connectionString,
    ...(needsSsl ? { ssl: { rejectUnauthorized: false as const } } : {}),
  }
}

const authTables = [
  `CREATE TABLE IF NOT EXISTS "user" (
    id text PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL UNIQUE,
    "emailVerified" boolean NOT NULL DEFAULT false,
    image text,
    "createdAt" timestamp NOT NULL DEFAULT now(),
    "updatedAt" timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS session (
    id text PRIMARY KEY,
    "expiresAt" timestamp NOT NULL,
    token text NOT NULL UNIQUE,
    "createdAt" timestamp NOT NULL DEFAULT now(),
    "updatedAt" timestamp NOT NULL DEFAULT now(),
    "ipAddress" text,
    "userAgent" text,
    "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS account (
    id text PRIMARY KEY,
    "accountId" text NOT NULL,
    "providerId" text NOT NULL,
    "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    "accessToken" text,
    "refreshToken" text,
    "idToken" text,
    "accessTokenExpiresAt" timestamp,
    "refreshTokenExpiresAt" timestamp,
    scope text,
    password text,
    "createdAt" timestamp NOT NULL DEFAULT now(),
    "updatedAt" timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS verification (
    id text PRIMARY KEY,
    identifier text NOT NULL,
    value text NOT NULL,
    "expiresAt" timestamp NOT NULL,
    "createdAt" timestamp DEFAULT now(),
    "updatedAt" timestamp DEFAULT now()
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

async function main() {
  loadEnv()
  const url = process.env.DATABASE_URL
  if (!url) {
    console.error('DATABASE_URL missing — set it in web/.env')
    process.exit(1)
  }

  const client = new Client(connectionOptions(url))
  console.log('Connecting…', url.replace(/:[^:@/]+@/, ':***@'))
  await client.connect()

  try {
    for (const statement of authTables) await client.query(statement)
    console.log('Auth tables ready.')

    // Inline app schema (same as lib/db/ensure) so we don't open a second Pool.
    const { readFileSync: readFs } = await import('node:fs')
    void readFs
    const ensurePath = path.join(process.cwd(), 'lib/db/ensure.ts')
    // Prefer shared statements via dynamic import of the statements array by re-querying ensure after setting a one-connection pool.
    // Simplest: execute ensure schema SQL duplicated from ensure.ts via importing the module with a monkey-patched pool.
    const statements = await loadEnsureStatements()
    for (const statement of statements) await client.query(statement)
    console.log('App schema ready.')

    const count = await client.query('SELECT count(*)::int AS n FROM lessons')
    console.log(`Lessons currently: ${count.rows[0]?.n ?? 0}`)
  } finally {
    await client.end()
  }
}

async function loadEnsureStatements(): Promise<string[]> {
  // Keep in sync with web/lib/db/ensure.ts
  return [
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
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : error)
  process.exit(1)
})
