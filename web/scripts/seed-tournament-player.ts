import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { mainlineSans } from '@atelier/chess'
import { and, eq, ilike, or } from 'drizzle-orm'
import {
  TOURNAMENT_EXAMPLES,
  assertTournamentReadable,
  treeFromTournamentExample,
} from '../lib/books/tournament-examples'

function loadEnv() {
  try {
    for (const line of readFileSync(path.join(process.cwd(), '.env'), 'utf8').split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqSign = trimmed.indexOf('=')
      if (eqSign <= 0) continue
      const key = trimmed.slice(0, eqSign).trim()
      let value = trimmed.slice(eqSign + 1).trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      if (!(key in process.env)) process.env[key] = value
    }
  } catch { /* optional */ }
}

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'

  const { db } = await import('../lib/db')
  const { lessons } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  const { createLessonFromTree, saveLessonTree } = await import('../lib/books/store')

  await ensureSchema()
  await ensureGuestUser()
  assertTournamentReadable()

  const results = []
  for (const example of TOURNAMENT_EXAMPLES) {
    const tree = treeFromTournamentExample(example)
    let foundId: string | null = null
    for (const pattern of example.matchTitles) {
      const [found] = await db.select().from(lessons).where(and(
        eq(lessons.userId, GUEST_USER_ID),
        ilike(lessons.title, pattern),
      )).limit(1)
      if (found) {
        foundId = found.id
        break
      }
    }
    if (foundId) {
      await db.update(lessons).set({
        title: example.title,
        subtitle: example.subtitle,
        copy: example.copy,
        takeaway: example.takeaway,
        startFen: example.fen,
      }).where(eq(lessons.id, foundId))
      await saveLessonTree(GUEST_USER_ID, foundId, tree)
      results.push({ id: foundId, title: example.title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' '), action: 'update' })
    } else {
      const id = await createLessonFromTree({
        userId: GUEST_USER_ID,
        title: example.title,
        subtitle: example.subtitle,
        copy: example.copy,
        takeaway: example.takeaway,
        tree,
      })
      results.push({ id, title: example.title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' '), action: 'create' })
    }
  }

  // Ensure PDF book row exists for the shelf/library metadata.
  const { books } = await import('../lib/db/schema')
  const [existing] = await db.select().from(books).where(or(
    ilike(books.title, '%Tournament Player%'),
    ilike(books.sourceFilename, '%tournament%'),
  )).limit(1)
  if (!existing) {
    await db.insert(books).values({
      id: randomUUID(),
      userId: GUEST_USER_ID,
      title: 'Training for the Tournament Player',
      sourceFilename: 'kupdf_net_training_for_the_tournament.pdf',
      status: 'ready',
    })
  }

  console.log(JSON.stringify({ tournamentChapters: results.length, results }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
