import { existsSync } from 'node:fs'
import path from 'node:path'
import { Client } from 'pg'
import EmbeddedPostgres from 'embedded-postgres'

const root = path.join(process.cwd(), 'data', 'postgres')
const databaseDir = path.join(root, 'cluster')
const port = Number(process.env.ATELIER_DB_PORT || 54329)
const user = 'atelier'
const password = 'atelier'
const database = 'atelier'
const connectionString = `postgres://${user}:${password}@127.0.0.1:${port}/${database}`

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

async function migrate(url: string) {
  const client = new Client({ connectionString: url })
  await client.connect()
  try {
    for (const statement of authTables) await client.query(statement)
    process.env.DATABASE_URL = url
    const { ensureSchema } = await import('../lib/db/ensure')
    await ensureSchema()
  } finally {
    await client.end()
  }
}

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir,
    user,
    password,
    port,
    persistent: true,
    autoRehydrateSymlinks: true,
  })

  if (!existsSync(path.join(databaseDir, 'PG_VERSION'))) {
    console.log(`Initialising local Postgres in ${databaseDir}`)
    await pg.initialise()
  }

  console.log(`Starting local Postgres on 127.0.0.1:${port}`)
  await pg.start()

  try {
    await pg.createDatabase(database)
    console.log(`Created database ${database}`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!/already exists/i.test(message)) throw error
    console.log(`Database ${database} already exists`)
  }

  await migrate(connectionString)
  console.log('Schema ready.')
  console.log(`DATABASE_URL=${connectionString}`)
  console.log('Local database is running. Leave this process open while you develop.')

  const stop = async () => {
    console.log('\nStopping local Postgres…')
    await pg.stop()
    process.exit(0)
  }
  process.on('SIGINT', () => { void stop() })
  process.on('SIGTERM', () => { void stop() })
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
