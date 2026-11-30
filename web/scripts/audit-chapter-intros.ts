import { readFileSync } from 'node:fs'
import path from 'node:path'
import { eq } from 'drizzle-orm'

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

function isBookChapter(title: string, subtitle: string) {
  // Raw Lichess dumps: "handle vs handle" (both sides look like usernames, no book markers).
  const lichessGame = /^[\w.-]+\s+vs\s+[\w.-]+$/i.test(title.trim())
  if (lichessGame) return false
  if (/lichess|imported game/i.test(`${title} ${subtitle}`)) return false
  const blob = `${title} ${subtitle}`.toLowerCase()
  return /mco|reassess|modern chess|silman|bird|london|caro|french|gambit|sicilian|slav|english|indian|diagram|imbalance|annexation|bishop|knight|space|pawn|initiative|king safety|isolani|development|planning|material|statics|superior|control|lead in/i.test(blob)
    || /repertoire|variation|sketch|system|setups/i.test(title)
}

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'

  const { db } = await import('../lib/db')
  const { lessons, studyNodes } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  const { capablancaLesson } = await import('../lib/samples/catalog')

  await ensureSchema()
  await ensureGuestUser()

  const rows = await db.select().from(lessons).where(eq(lessons.userId, GUEST_USER_ID))
  const report: Array<{ flag: string; title: string; copy: number; root: number; takeaway: number }> = []

  for (const row of rows) {
    if (!isBookChapter(row.title, row.subtitle || '')) continue
    const nodes = await db.select().from(studyNodes).where(eq(studyNodes.lessonId, row.id))
    const root = nodes.find((n) => !n.parentId) ?? nodes.sort((a, b) => a.sortOrder - b.sortOrder)[0]
    const copyLen = (row.copy || '').trim().length
    const rootLen = (root?.comment || '').trim().length
    const takeLen = (row.takeaway || '').trim().length
    let flag = 'ok'
    if (copyLen < 80 && rootLen < 40) flag = 'MISSING'
    else if (copyLen < 80) flag = 'THIN_COPY'
    else if (rootLen < 40) flag = 'NOROOT'
    else if (copyLen >= 80 && rootLen >= 40 && !(root?.comment || '').includes((row.copy || '').trim().slice(0, 24))) flag = 'BOTH'
    report.push({ flag, title: row.title, copy: copyLen, root: rootLen, takeaway: takeLen })
  }

  const cap = capablancaLesson()
  const capRoot = (cap.tree.nodes[cap.tree.rootId]?.comment || '').trim().length
  report.push({
    flag: cap.summary.copy.length >= 80 && capRoot >= 40 ? 'ok' : 'MISSING',
    title: `[sample] ${cap.summary.title}`,
    copy: cap.summary.copy.length,
    root: capRoot,
    takeaway: (cap.summary.takeaway || '').length,
  })

  const bad = report.filter((r) => r.flag !== 'ok' && r.flag !== 'BOTH')
  const both = report.filter((r) => r.flag === 'BOTH')
  for (const row of report.sort((a, b) => a.flag.localeCompare(b.flag) || a.title.localeCompare(b.title))) {
    console.log(`${row.flag.padEnd(10)} copy=${String(row.copy).padStart(3)} root=${String(row.root).padStart(3)} | ${row.title}`)
  }
  console.log(JSON.stringify({
    chapters: report.length,
    ok: report.filter((r) => r.flag === 'ok').length,
    bothAligned: both.length,
    needsWork: bad.length,
    bad: bad.map((r) => r.title),
  }, null, 2))
  if (bad.length) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
