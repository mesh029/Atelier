/**
 * Ensure Sample game — London System vs …e6 exists on DATABASE_URL.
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
      process.env[key] = value
    }
  } catch { /* optional */ }
}

const PGN = `[Event "Sample game — London System vs …e6"]
[Opening "London System"]
1. d4 { Queen’s pawn. } 1... d5 { Classical. } 2. Nf3 { Develop. } 2... Nf6 { Mirror. } 3. Bf4 { London. } 3... e6 { Solid. } 4. e3 { Support. } 4... Bd6 { Challenge. } 5. Bg3 { Keep. } 5... O-O { Castle. } 6. Nbd2 { Develop. } 6... c5 { Chip. } 7. c3 { Triangle. } 7... Nc6 { Pressure. } 8. Bd3 { Classical London vs …e6. } *`

async function main() {
  loadEnv()
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --dns-result-order=ipv4first`.trim()

  const { createTree, mainlineSans, rekeyTree, treeFromPgn, treeFromMoveText, updateNode } = await import('@atelier/chess')
  const { and, eq, ilike, or } = await import('drizzle-orm')
  const { db, pool } = await import('../lib/db')
  const { lessons } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  const { createLessonFromTree, saveLessonTree } = await import('../lib/books/store')

  await ensureSchema()
  await ensureGuestUser()

  let tree
  try {
    tree = rekeyTree(treeFromPgn(PGN))
  } catch {
    tree = rekeyTree(treeFromMoveText(PGN, 'line') || createTree('line'))
  }

  const title = 'Sample game — London System vs …e6'
  const copy = 'Sample game for the MCO chapter “London System vs …e6”. Classical London shell vs …e6 — Bg3, Bd3, c3/Nbd2.'
  const takeaway = 'After this sample, return to London System vs …e6 and compare the plans.'
  tree = updateNode(tree, tree.rootId, { comment: copy.slice(0, 1400) })

  const [existing] = await db.select().from(lessons).where(and(
    eq(lessons.userId, GUEST_USER_ID),
    or(
      ilike(lessons.title, 'Sample game — London System vs% e6%'),
      ilike(lessons.title, 'Sample game — London System vs%…e6%'),
      eq(lessons.title, title),
    ),
  )).limit(1)

  if (existing) {
    await db.update(lessons).set({
      title,
      subtitle: 'MODEL GAME · London System vs …e6',
      copy,
      takeaway,
    }).where(eq(lessons.id, existing.id))
    await saveLessonTree(GUEST_USER_ID, existing.id, tree)
    console.log(JSON.stringify({ action: 'update', id: existing.id, title, mainline: mainlineSans(tree).join(' ') }))
  } else {
    const id = await createLessonFromTree({
      userId: GUEST_USER_ID,
      title,
      subtitle: 'MODEL GAME · London System vs …e6',
      copy,
      takeaway,
      tree,
    })
    console.log(JSON.stringify({ action: 'create', id, title, mainline: mainlineSans(tree).join(' ') }))
  }

  await pool.end()
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
