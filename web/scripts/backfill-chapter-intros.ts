import { readFileSync } from 'node:fs'
import path from 'node:path'
import { and, eq } from 'drizzle-orm'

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

/** Enrich thin lesson.copy so every study chapter has a real author intro. */
const INTRO_BY_TITLE: Array<{ match: RegExp; copy: string; takeaway?: string }> = [
  {
    match: /^Bird Opening repertoire/i,
    copy: 'Before the moves: MCO’s Bird (1.f4) — claim kingside space, meet ...d5 with e3/b3 ideas, know From’s Gambit, and stay flexible vs ...c5. Step the main line first; side lines live under the early branches.',
    takeaway: 'Play 1.f4 with a clear plan — classical centre or sharp From’s theory when Black gambits ...e5.',
  },
  {
    match: /^Bird Opening — From/i,
    copy: 'Chapter intro: From’s Gambit (1.f4 e5) is the sharp answer to the Bird. Accept only if you know the forcing lines — otherwise decline and transpose.',
  },
  {
    match: /^Bird Opening — Sicilian/i,
    copy: 'Chapter intro: vs 1.f4 c5, keep normal Bird development (Nf3/e3) and restrain the queenside; do not force the centre too early.',
  },
  {
    match: /^London System repertoire/i,
    copy: 'Before the moves: London System from MCO’s Queen’s Pawn family — Bf4 early, solid e3–c3 shell, and the queen dance vs ...Qb6/...c4.',
  },
  {
    match: /^London System vs King/i,
    copy: 'Chapter intro: when Black fianchettos against the London, keep Bf4 useful and meet ...e5 calmly without surrendering the dark squares.',
  },
  {
    match: /^Caro-Kann Defense repertoire/i,
    copy: 'Before the moves: Capablanca-solid Caro-Kann from MCO — ...c6 and ...d5. Get the light-squared bishop out in the Classical, or chip the Advance with ...c5.',
  },
  {
    match: /^Caro-Kann Defense — Advance/i,
    copy: 'Chapter intro: Advance Caro (3.e5) — develop ...Bf5 and break with ...c5 before White freezes the queenside.',
  },
  {
    match: /^French Defense repertoire/i,
    copy: 'Before the moves: French Defense from MCO — counter 1.e4 with ...e6/...d5. Know Classical, Advance, Tarrasch, and Winawer forks before you commit.',
  },
  {
    match: /^French Defense — Advance/i,
    copy: 'Chapter intro: Advance French — hit d4 with ...c5/...Qb6/...Nf5 and do not let White’s space advantage freeze you.',
  },
  {
    match: /^Queen'?s Gambit repertoire/i,
    copy: 'Before the moves: Queen’s Gambit from MCO — 1.d4 d5 2.c4. Declined main line first; Accepted and Exchange ideas live in the side branches.',
  },
  {
    match: /^Queen'?s Gambit Accepted/i,
    copy: 'Chapter intro: QGA — Black snatches on c4 and aims for ...c5; White gets easy development and often an isolani middlegame.',
  },
  {
    match: /^Sicilian Defense repertoire/i,
    copy: 'Before the moves: Open Sicilian from MCO — 1.e4 c5. Know your ...e5 vs ...e6 choice; the Najdorf English Attack is the main skeleton here.',
  },
  {
    match: /^Sicilian Defense — Open/i,
    copy: 'Chapter intro: Open Sicilian development drill — piece pressure before the queenside expands; meet early Nb5 ideas in time.',
  },
  {
    match: /^King'?s Indian Defense repertoire/i,
    copy: 'Before the moves: Classical King’s Indian from MCO — fianchetto, castle, then strike with ...e5/...f5 while White expands on the queenside.',
  },
  {
    match: /^King'?s Indian — S/i,
    copy: 'Chapter intro: Sämisch (5.f3) — White clamps e4 and often castles long; expect a pawn-storm race after ...e5/...f5.',
  },
  {
    match: /^Slav Defense repertoire/i,
    copy: 'Before the moves: Slav from MCO — support d5 with ...c6 and free the light-squared bishop. Main line ...dxc4 and Bf5 is the spine.',
  },
  {
    match: /^Slav Defense — Exchange/i,
    copy: 'Chapter intro: Exchange Slav — symmetrical pawns, unequal ambitions. Play for good-knight vs bad-bishop and minority pressure.',
  },
  {
    match: /^English Opening repertoire/i,
    copy: 'Before the moves: English Opening from MCO — 1.c4. Vs ...e5 know the ...Bb4/...e4 ideas; vs ...c5 the Symmetrical/Botvinnik plans apply.',
  },
  {
    match: /^English Opening — Symmetrical/i,
    copy: 'Chapter intro: Symmetrical English with an early ...e5 Botvinnik setup — restrain b4 with ...a5, then choose your break.',
  },
]

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'

  const { db } = await import('../lib/db')
  const { lessons, studyNodes } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')

  await ensureSchema()
  await ensureGuestUser()

  const rows = await db.select().from(lessons).where(eq(lessons.userId, GUEST_USER_ID))
  const report: unknown[] = []

  for (const row of rows) {
    // Skip raw Lichess game dumps — they are not authored book chapters.
    if (/lichess|vs |imported/i.test(`${row.subtitle} ${row.title}`) && !/mco|reassess|bird|london|gambit|defense|opening/i.test(row.title)) {
      continue
    }

    let copy = (row.copy || '').trim()
    let takeaway = (row.takeaway || '').trim()
    const enrich = INTRO_BY_TITLE.find((item) => item.match.test(row.title))
    if (enrich && copy.length < 80) copy = enrich.copy
    if (enrich?.takeaway && takeaway.length < 40) takeaway = enrich.takeaway

    // Reassess / strategy: ensure copy starts with a clear intro cue if missing.
    if (/reassess|diagram|imbalance|silman/i.test(`${row.subtitle} ${row.title}`) && copy && !/^before |^chapter intro|^diagram |^silman/i.test(copy)) {
      copy = `Chapter intro: ${copy}`
    }

    const nodes = await db.select().from(studyNodes).where(eq(studyNodes.lessonId, row.id))
    const root = nodes.find((n) => !n.parentId) ?? nodes.sort((a, b) => a.sortOrder - b.sortOrder)[0]
    if (!root) continue

    const rootComment = (root.comment || '').trim()
    const introForRoot = copy.length >= 40 ? copy : takeaway
    let nextRoot = rootComment
    if (introForRoot && rootComment.length < 40) {
      nextRoot = introForRoot.slice(0, 1400)
    } else if (introForRoot && rootComment && !rootComment.includes(introForRoot.slice(0, 32))) {
      // Keep existing move-prep note, but prepend the chapter intro once.
      nextRoot = `${introForRoot}\n${rootComment}`.slice(0, 1400)
    }

    const lessonPatch: Record<string, string> = {}
    if (copy && copy !== (row.copy || '').trim()) lessonPatch.copy = copy
    if (takeaway && takeaway !== (row.takeaway || '').trim()) lessonPatch.takeaway = takeaway

    if (Object.keys(lessonPatch).length) {
      await db.update(lessons).set(lessonPatch).where(eq(lessons.id, row.id))
    }
    if (nextRoot !== rootComment) {
      await db.update(studyNodes).set({ comment: nextRoot }).where(and(eq(studyNodes.id, root.id), eq(studyNodes.lessonId, row.id)))
    }

    if (Object.keys(lessonPatch).length || nextRoot !== rootComment) {
      report.push({
        title: row.title,
        copyLen: (lessonPatch.copy ?? copy).length,
        rootLen: nextRoot.length,
        updatedCopy: Boolean(lessonPatch.copy),
        updatedRoot: nextRoot !== rootComment,
      })
    }
  }

  console.log(JSON.stringify({ updated: report.length, report }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
