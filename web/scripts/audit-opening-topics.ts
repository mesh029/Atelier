/**
 * Audit lesson → topic classification against DATABASE_URL (Aiven or local).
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
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL missing')

  const { Pool } = await import('pg')
  const { topicIdForLesson, mcoChaptersForTopic, OPENING_TOPICS } = await import('../lib/openings/topics')
  const { chapterKindForLesson, bookIdForLesson, lessonsForBook, MCO_TOPIC_IDS, mcoTopicsPresent } = await import('../lib/openings/books')

  let cs = process.env.DATABASE_URL
  if (!/uselibpqcompat=/i.test(cs) && /sslmode=require|aivencloud/i.test(cs)) {
    cs += (cs.includes('?') ? '&' : '?') + 'uselibpqcompat=true'
  }
  const needsSsl = /sslmode=require|aivencloud|uselibpqcompat/i.test(cs)
  const pool = new Pool({
    connectionString: cs,
    ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    connectionTimeoutMillis: 20000,
  })

  const r = await pool.query<{ id: string; title: string; subtitle: string | null; copy: string | null }>(
    'SELECT id, title, subtitle, copy FROM lessons ORDER BY title',
  )
  console.log('Target:', cs.replace(/:[^:@/]+@/, ':***@'))
  console.log('Lessons:', r.rows.length)

  type Lesson = { id: string; title: string; subtitle: string; copy: string; origin: 'builtin' | 'user' | 'import' }
  const lessons: Lesson[] = r.rows.map((row) => ({
    id: row.id,
    title: row.title,
    subtitle: row.subtitle || '',
    copy: row.copy || '',
    origin: 'user',
  }))

  const byTopic = new Map<string, string[]>()
  for (const lesson of lessons) {
    const id = topicIdForLesson(lesson)
    const list = byTopic.get(id) ?? []
    list.push(lesson.title)
    byTopic.set(id, list)
  }

  for (const topic of OPENING_TOPICS) {
    const mco = mcoChaptersForTopic(lessons as never, topic.id)
    const all = byTopic.get(topic.id) ?? []
    if (!all.length && !mco.length) continue
    console.log(`\n== ${topic.id} (${topic.short}) all=${all.length} mcoChapters=${mco.length}`)
    for (const title of mco.map((l) => l.title)) console.log('  MCO', title)
    for (const title of all.filter((t) => !mco.some((l) => l.title === t)).slice(0, 8)) {
      console.log('  other', title)
    }
  }

  // Misroutes: title says Bird but topic isn't bird
  console.log('\n== MISROUTE checks ==')
  for (const lesson of lessons) {
    const topic = topicIdForLesson(lesson)
    const title = lesson.title.toLowerCase()
    if (/\bbird\b/.test(title) && topic !== 'bird' && !/^sample game/i.test(lesson.title)) {
      console.log('BIRD MISROUTE', lesson.title, '->', topic)
    }
    if (/ruy|spanish|berlin/.test(title) && topic !== 'ruy' && !/^sample game/i.test(lesson.title)) {
      console.log('RUY MISROUTE', lesson.title, '->', topic)
    }
    if (/\blondon\b/.test(title) && topic !== 'london' && !/^sample game/i.test(lesson.title)) {
      console.log('LONDON MISROUTE', lesson.title, '->', topic)
    }
  }

  // First chapter that openTopic(bird) would show
  for (const id of ['bird', 'ruy', 'london', 'italian', 'scandinavian'] as const) {
    const chapters = mcoChaptersForTopic(lessons as never, id)
    console.log(`\nopenTopic(${id}) first:`, chapters[0]?.title ?? '(empty — click would show nothing)')
  }

  // Kind sanity
  const kinds = new Map<string, number>()
  for (const lesson of lessons) {
    const k = chapterKindForLesson(lesson as never)
    kinds.set(k, (kinds.get(k) ?? 0) + 1)
  }
  console.log('\nchapter kinds', Object.fromEntries(kinds))

  console.log('\nMCO_TOPIC_IDS', MCO_TOPIC_IDS.join(', '))
  console.log('mcoTopicsPresent', mcoTopicsPresent(lessons as never).join(', '))
  console.log('mco book lessons', lessonsForBook(lessons as never, 'mco').length)
  for (const lesson of lessonsForBook(lessons as never, 'mco').slice(0, 5)) {
    console.log('  sample mco', lesson.title, 'book=', bookIdForLesson(lesson as never), 'topic=', topicIdForLesson(lesson as never))
  }

  await pool.end()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
