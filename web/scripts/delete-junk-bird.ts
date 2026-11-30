import { and, eq, ilike } from 'drizzle-orm'
import { db } from '@/lib/db'
import { lessons, studyNodes } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure'
import { GUEST_USER_ID, ensureGuestUser } from '@/lib/current-user'

async function main() {
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'
  await ensureSchema()
  await ensureGuestUser()
  const rows = await db.select().from(lessons).where(and(eq(lessons.userId, GUEST_USER_ID), ilike(lessons.title, "BIRD'S OPENING")))
  for (const row of rows) {
    await db.delete(studyNodes).where(eq(studyNodes.lessonId, row.id))
    await db.delete(lessons).where(eq(lessons.id, row.id))
    console.log('deleted', row.id, row.title)
  }
  if (!rows.length) console.log('no junk lesson')
}
main().catch((e) => { console.error(e); process.exit(1) })
