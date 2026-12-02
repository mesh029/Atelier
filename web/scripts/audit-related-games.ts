/**
 * Smoke-test masters explorer + chapter sample games for key openings (Aiven).
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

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

async function main() {
  loadEnv()
  const { Pool } = await import('pg')
  const { Chess } = await import('chess.js')
  const { fetchExplorer } = await import('../lib/research/sources')
  const { positionResearch } = await import('../lib/jobs')
  const { sampleGamesForTopic, topicIdForLesson, mcoChaptersForTopic } = await import('../lib/openings/topics')

  let cs = process.env.DATABASE_URL!
  if (!/uselibpqcompat=/i.test(cs) && /sslmode=require|aivencloud/i.test(cs)) {
    cs += (cs.includes('?') ? '&' : '?') + 'uselibpqcompat=true'
  }
  const pool = new Pool({
    connectionString: cs,
    ssl: /aiven|sslmode=require|uselibpqcompat/i.test(cs) ? { rejectUnauthorized: false } : undefined,
    connectionTimeoutMillis: 20000,
  })
  const r = await pool.query<{ id: string; title: string; subtitle: string | null; copy: string | null; takeaway: string | null }>(
    'SELECT id, title, subtitle, copy, takeaway FROM lessons',
  )
  const lessons = r.rows.map((row) => ({
    id: row.id,
    title: row.title,
    subtitle: row.subtitle || '',
    copy: row.copy || '',
    takeaway: row.takeaway || '',
    origin: 'user' as const,
  }))

  for (const topicId of ['bird', 'london', 'ruy', 'scandinavian'] as const) {
    const chapters = mcoChaptersForTopic(lessons as never, topicId)
    const samples = sampleGamesForTopic(lessons as never, topicId)
    console.log(`\n${topicId}: chapters=${chapters.length} sampleGames=${samples.length} first=${chapters[0]?.title}`)
    for (const s of samples) console.log('  sample', s.title)
  }

  // Bird first move FEN
  const bird = new Chess()
  bird.move('f4')
  const fen = bird.fen()
  console.log('\nExplorer FEN after 1.f4:', fen)
  const explorer = await fetchExplorer(fen)
  console.log('Lichess masters games:', explorer.games.length, explorer.games.map((g) => `${g.white}-${g.black}`).join(' | '))
  const research = await positionResearch(fen)
  console.log('positionResearch games:', research.explorer.games.length)

  // Misroute sweep
  let bad = 0
  for (const lesson of lessons) {
    if (!/^Bird Opening/i.test(lesson.title)) continue
    if (/^Sample game/i.test(lesson.title)) continue
    const topic = topicIdForLesson(lesson as never)
    if (topic !== 'bird') {
      console.log('BAD', lesson.title, '->', topic)
      bad += 1
    }
  }
  console.log(bad ? `\nFAIL bird misroutes=${bad}` : '\nOK bird classifications')
  await pool.end()
  if (!explorer.games.length || !research.explorer.games.length) process.exit(2)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
