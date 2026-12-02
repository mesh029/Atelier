import { readFileSync } from 'node:fs'
import path from 'node:path'
import { mainlineSans } from '@atelier/chess'
import { and, eq, ilike, or, sql } from 'drizzle-orm'
import { getReassessExamples, treeFromReassessExample } from '../lib/books/reassess-examples'
import { assertAllReassessReadable, plyCommentMap } from '../lib/books/reassess-reading-standard'

function loadEnv() {
  try {
    for (const line of readFileSync(path.join(process.cwd(), '.env'), 'utf8').split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqSign = trimmed.indexOf('=')
      if (eqSign <= 0) continue
      const key = trimmed.slice(0, eqSign).trim()
      let value = trimmed.slice(eqSign + 1).trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
      if (!(key in process.env)) process.env[key] = value
    }
  } catch { /* optional */ }
}

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'

  const { db } = await import('../lib/db')
  const { lessons, studyNodes } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  const { createLessonFromTree, saveLessonTree } = await import('../lib/books/store')

  await ensureSchema()
  await ensureGuestUser()

  const REASSESS_EXAMPLES = getReassessExamples()

  // Hard gate: every mainline ply must carry a readable note.
  assertAllReassessReadable(REASSESS_EXAMPLES)

  // Validate every chapter builds before touching the DB.
  for (const example of REASSESS_EXAMPLES) {
    const tree = treeFromReassessExample(example)
    const plies = mainlineSans(tree).length
    // Short forcing finishes (e.g. Short–Timman Kf4-Kg5) are allowed if fully annotated.
    if (plies < 3) throw new Error(`Too thin: ${example.title} (${plies} plies)`)
    const map = plyCommentMap(tree)
    const silent = map.filter((row) => row.flag === '----')
    if (silent.length) throw new Error(`Silent plies in ${example.title}: ${silent.map((s) => s.san).join(', ')}`)
  }

  // Purge thin stale stubs that compete with the real curated chapters in the shelf.
  const reassessRows = await db.select().from(lessons).where(and(
    eq(lessons.userId, GUEST_USER_ID),
    or(
      ilike(lessons.subtitle, '%Reassess%'),
      ilike(lessons.title, '%Imbalance%'),
      ilike(lessons.title, '%Bishops vs%'),
      ilike(lessons.title, '%Annexation%'),
      ilike(lessons.title, '%Philosophy of Greed%'),
      ilike(lessons.title, '%Homes for Horses%'),
      ilike(lessons.title, '%Calling the Shots%'),
      ilike(lessons.title, '%Isolani%'),
      ilike(lessons.title, '%Passed Pawns%'),
    ),
  ))

  const removed: string[] = []
  for (const row of reassessRows) {
    const nodes = await db.select({ id: studyNodes.id }).from(studyNodes).where(eq(studyNodes.lessonId, row.id))
    const isCuratedTitle = REASSESS_EXAMPLES.some((ex) =>
      ex.matchTitles.some((pattern) => {
        const re = new RegExp('^' + pattern.replace(/%/g, '.*') + '$', 'i')
        return re.test(row.title)
      }),
    )
    // Delete tiny stubs, or short-titled duplicates that aren't the curated full title.
    if (nodes.length > 0 && nodes.length < 8) {
      await db.delete(studyNodes).where(eq(studyNodes.lessonId, row.id))
      await db.delete(lessons).where(eq(lessons.id, row.id))
      removed.push(`stub ${row.title} (${nodes.length}n)`)
      continue
    }
    if (!isCuratedTitle && /^(Bishops vs\. Knights|Knight outpost|Space —|Material —|Control of|Initiative —|King Safety|Statics|Planning —)/i.test(row.title) && nodes.length < 12) {
      await db.delete(studyNodes).where(eq(studyNodes.lessonId, row.id))
      await db.delete(lessons).where(eq(lessons.id, row.id))
      removed.push(`dup ${row.title} (${nodes.length}n)`)
    }
  }

  // Deduplicate exact curated titles — keep the newest/largest tree.
  for (const example of REASSESS_EXAMPLES) {
    const hits = await db.select().from(lessons).where(and(eq(lessons.userId, GUEST_USER_ID), eq(lessons.title, example.title)))
    if (hits.length <= 1) continue
    const ranked = []
    for (const hit of hits) {
      const nodes = await db.select({ id: studyNodes.id }).from(studyNodes).where(eq(studyNodes.lessonId, hit.id))
      ranked.push({ hit, count: nodes.length })
    }
    ranked.sort((a, b) => b.count - a.count)
    for (const extra of ranked.slice(1)) {
      await db.delete(studyNodes).where(eq(studyNodes.lessonId, extra.hit.id))
      await db.delete(lessons).where(eq(lessons.id, extra.hit.id))
      removed.push(`dup-title ${extra.hit.title}`)
    }
  }

  const results = []
  for (const example of REASSESS_EXAMPLES) {
    const tree = treeFromReassessExample(example)
    let found: { id: string; title: string } | undefined
    for (const pattern of example.matchTitles) {
      const [hit] = await db.select().from(lessons).where(and(eq(lessons.userId, GUEST_USER_ID), ilike(lessons.title, pattern))).limit(1)
      if (hit) {
        found = hit
        break
      }
    }

    let id: string
    if (found) {
      id = found.id
      await db.update(lessons).set({
        title: example.title,
        subtitle: example.subtitle,
        copy: example.copy,
        takeaway: example.takeaway,
        startFen: example.fen,
      }).where(eq(lessons.id, found.id))
      await saveLessonTree(GUEST_USER_ID, found.id, tree)
    } else {
      id = await createLessonFromTree({
        userId: GUEST_USER_ID,
        title: example.title,
        subtitle: example.subtitle,
        copy: example.copy,
        takeaway: example.takeaway,
        tree,
      })
    }

    const comments = Object.values(tree.nodes).filter((n) => n.comment?.trim()).length
    results.push({
      id,
      title: example.title,
      nodes: Object.keys(tree.nodes).length,
      comments,
      mainline: mainlineSans(tree).join(' '),
      branches: example.branches?.length ?? 0,
    })
  }

  console.log(JSON.stringify({ removed, results }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
