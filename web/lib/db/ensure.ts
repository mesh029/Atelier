import { pool } from '@/lib/db'

const statements = [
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

let ready: Promise<void> | null = null

export function ensureSchema() {
  if (!process.env.DATABASE_URL) return Promise.resolve()
  // Memoize — re-running every call exhausted Aiven’s tiny pool and blew up RSC navigations.
  if (!ready) {
    ready = (async () => {
      for (const statement of statements) await pool.query(statement)
    })().catch((error) => {
      ready = null
      throw error
    })
  }
  return ready
}
