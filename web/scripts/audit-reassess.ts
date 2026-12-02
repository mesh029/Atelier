import { readFileSync } from 'node:fs'
import path from 'node:path'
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
  } catch {}
}
async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'
  const { REASSESS_EXAMPLES, treeFromReassessExample, describeExample } = await import('../lib/books/reassess-examples')
  const { and, eq, ilike } = await import('drizzle-orm')
  const { db } = await import('../lib/db')
  const { lessons, studyNodes } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  await ensureSchema()
  await ensureGuestUser()
  for (const ex of REASSESS_EXAMPLES) {
    const tree = treeFromReassessExample(ex)
    const d = describeExample(tree)
    const plies = d.mainline.split(/\s+/).filter(Boolean).length
    const withComment = Object.values(tree.nodes).filter((n) => Boolean(n.comment?.trim())).length
    let found: { id: string } | undefined
    for (const pattern of ex.matchTitles) {
      const [row] = await db.select().from(lessons).where(and(eq(lessons.userId, GUEST_USER_ID), ilike(lessons.title, pattern))).limit(1)
      if (row) { found = row; break }
    }
    let dbInfo = 'MISSING'
    if (found) {
      const nodes = await db.select().from(studyNodes).where(eq(studyNodes.lessonId, found.id))
      const dbComments = nodes.filter((n) => Boolean(n.comment?.trim())).length
      // compare mainline length roughly by counting non-root with san
      const withSan = nodes.filter((n) => n.san).length
      dbInfo = `${nodes.length}n san=${withSan} cmt=${dbComments}`
      if (nodes.length < d.nodes - 2) dbInfo += ' STALE'
    }
    const thin = plies < 12 && !/King Safety/.test(ex.title)
    console.log(`${thin ? 'THIN' : 'ok  '} ${String(plies).padStart(2)}ply/${d.nodes}n/${withComment}c | DB ${dbInfo} | ${ex.title.slice(0,42)}`)
  }
}
main().catch((e) => { console.error(e); process.exit(1) })
