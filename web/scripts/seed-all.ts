/**
 * Full library seed against DATABASE_URL (Aiven or local).
 * Runs each seed module’s main pipeline by spawning isolated tsx processes
 * with an explicit env file load (avoids stale module caches between steps).
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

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

function run(script: string) {
  return new Promise<void>((resolve, reject) => {
    console.log(`\n▶ ${script}`)
    const child = spawn(
      process.execPath,
      ['--import', 'tsx', script],
      {
        cwd: process.cwd(),
        env: { ...process.env },
        stdio: 'inherit',
      },
    )
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${script} exited ${code}`))
    })
  })
}

async function main() {
  loadEnv()
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL missing')
    process.exit(1)
  }
  console.log('Target DB:', process.env.DATABASE_URL.replace(/:[^:@/]+@/, ':***@'))

  const steps = [
    'scripts/bootstrap-db.ts',
    'scripts/seed-curated-essentials.ts',
    'scripts/seed-tournament-player.ts',
    'scripts/add-mco-openings.ts',
    'scripts/add-essential-openings.ts',
    'scripts/add-mco-chapter-games.ts',
    'scripts/import-brain.ts',
  ]

  for (const step of steps) {
    await run(step)
  }

  // Fresh import after children finished
  const { Pool } = await import('pg')
  const url = process.env.DATABASE_URL!
  const needsSsl = /sslmode=require|aivencloud|uselibpqcompat/i.test(url)
  let connectionString = url
  if (needsSsl && !/uselibpqcompat=/i.test(connectionString)) {
    connectionString += (connectionString.includes('?') ? '&' : '?') + 'uselibpqcompat=true'
  }
  const pool = new Pool({
    connectionString,
    ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  })
  const lessons = await pool.query('SELECT count(*)::int AS n FROM lessons')
  const nodes = await pool.query('SELECT count(*)::int AS n FROM study_nodes')
  console.log(`\n✓ Seed complete — lessons=${lessons.rows[0]?.n ?? 0} study_nodes=${nodes.rows[0]?.n ?? 0}`)
  await pool.end()
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
