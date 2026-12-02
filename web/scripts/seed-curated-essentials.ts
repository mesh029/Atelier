/**
 * Upsert the 12 curated essential chapters (4 Tournament + 4 Reassess + 4 MCO)
 * with annotated trees. Slides/puzzles resolve from catalogs at runtime.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { mainlineSans } from '@atelier/chess'
import { and, eq, ilike } from 'drizzle-orm'
import {
  TOURNAMENT_EXAMPLES,
  assertTournamentReadable,
  treeFromTournamentExample,
  type TournamentExample,
} from '../lib/books/tournament-examples'
import { REASSESS_EXAMPLES, treeFromReassessExample } from '../lib/books/reassess-examples'
import { CURATED_MCO, CURATED_REASSESS, CURATED_TOURNAMENT } from '../lib/books/curated-essentials'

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

async function upsertExample(
  example: {
    matchTitles: string[]
    title: string
    subtitle: string
    copy: string
    takeaway: string
    fen: string
  },
  tree: ReturnType<typeof treeFromTournamentExample>,
  helpers: {
    db: typeof import('../lib/db').db
    lessons: typeof import('../lib/db/schema').lessons
    GUEST_USER_ID: string
    createLessonFromTree: typeof import('../lib/books/store').createLessonFromTree
    saveLessonTree: typeof import('../lib/books/store').saveLessonTree
  },
) {
  const { db, lessons, GUEST_USER_ID, createLessonFromTree, saveLessonTree } = helpers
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
    return { id: foundId, title: example.title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' '), action: 'update' as const }
  }
  const id = await createLessonFromTree({
    userId: GUEST_USER_ID,
    title: example.title,
    subtitle: example.subtitle,
    copy: example.copy,
    takeaway: example.takeaway,
    tree,
  })
  return { id, title: example.title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' '), action: 'create' as const }
}

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'

  const { db } = await import('../lib/db')
  const { lessons } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  const { createLessonFromTree, saveLessonTree } = await import('../lib/books/store')
  const helpers = { db, lessons, GUEST_USER_ID, createLessonFromTree, saveLessonTree }

  await ensureSchema()
  await ensureGuestUser()

  assertTournamentReadable(TOURNAMENT_EXAMPLES)

  const tournamentResults = []
  for (const example of CURATED_TOURNAMENT) {
    const tree = treeFromTournamentExample(example)
    tournamentResults.push(await upsertExample(example, tree, helpers))
  }

  const reassessResults = []
  for (const example of CURATED_REASSESS) {
    // Ensure curated rows are present inside REASSESS_EXAMPLES for puzzle generation.
    if (!REASSESS_EXAMPLES.some((ex) => ex.title === example.title)) {
      throw new Error(`CURATED_REASSESS not wired into REASSESS_EXAMPLES: ${example.title}`)
    }
    const tree = treeFromReassessExample(example)
    reassessResults.push(await upsertExample(example, tree, helpers))
  }

  const mcoResults = []
  for (const example of CURATED_MCO) {
    const asTournament: TournamentExample = {
      matchTitles: example.matchTitles,
      title: example.title,
      subtitle: example.subtitle,
      copy: example.copy,
      takeaway: example.takeaway,
      fen: example.fen,
      rootComment: example.rootComment,
      steps: example.steps,
    }
    const tree = treeFromTournamentExample(asTournament)
    mcoResults.push(await upsertExample(asTournament, tree, helpers))
  }

  console.log(JSON.stringify({
    tournament: tournamentResults.length,
    reassess: reassessResults.length,
    mco: mcoResults.length,
    results: [...tournamentResults, ...reassessResults, ...mcoResults],
  }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
