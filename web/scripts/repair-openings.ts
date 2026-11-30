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
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
      if (!(key in process.env)) process.env[key] = value
    }
  } catch {}
}

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'
  // Patch importBrainLibrary path: call only repertoire upserts by importing helpers through a focused repair.
  const { createTree, mainlineSans, rekeyTree, treeFromPgn, treeFromMoveText } = await import('@atelier/chess')
  const { and, eq, ilike } = await import('drizzle-orm')
  const { db } = await import('../lib/db')
  const { lessons } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  const { createLessonFromTree, saveLessonTree } = await import('../lib/books/store')

  await ensureSchema()
  await ensureGuestUser()

  const BIRD = `[Event "Bird Opening repertoire"]
[Opening "Bird Opening"]

1. f4 { Bird Opening. Claim kingside space and aim for a Dutch-with-colours-reversed setup. } 1... d5 { The classical answer — Black occupies the centre. } ( 1... e5 { From's Gambit. Accept only if you know the forcing lines. } 2. fxe5 d6 3. exd6 Bxd6 4. Nf3 g5 { Sharp try. } 5. d4 g4 6. Ne5 ) ( 1... c5 { Sicilian-style flank reply. } 2. Nf3 Nc6 3. e3 g6 4. Be2 Bg7 5. O-O ) 2. Nf3 Nf6 3. e3 { Solid: support f4 and prepare b3/Bb2 or Be2. } 3... c5 ( 3... g6 4. b3 Bg7 5. Bb2 O-O 6. Be2 c5 7. O-O Nc6 { Fianchetto plan vs the Bird. } ) 4. b3 Nc6 5. Bb5 { Pin the knight and fight for e5/d4 ideas. } 5... Bd7 6. Bb2 e6 7. O-O Be7 8. d3 O-O { Main classical Bird structure — next plans: Nbd2, Qe1-h4 or Ne5. } *`

  const FROM = `[Event "Bird Opening — From's Gambit"]
[Opening "Bird Opening: From's Gambit"]

1. f4 e5 { From's Gambit. } 2. fxe5 d6 3. exd6 Bxd6 4. Nf3 g5 { The thematic kingside grab. } ( 4... Nf6 { Quieter development. } 5. d4 O-O 6. Bg5 ) 5. d4 g4 6. Ne5 Bxe5 7. dxe5 Qxd1+ 8. Kxd1 { Endgame after the queen trade — White keeps the extra pawn for now. } *`

  const C5 = `[Event "Bird Opening — Sicilian-style"]
[Opening "Bird Opening"]

1. f4 c5 2. Nf3 Nc6 3. e3 g6 4. Be2 Bg7 5. O-O d6 6. d3 e5 { Black stakes the centre; White keeps a flexible kingside clamp. } 7. Nc3 Nge7 8. a4 { Useful queenside restraint before deciding on e4 or b3. } *`

  const LONDON = `[Event "London System repertoire"]
[Opening "London System"]

1. d4 { Queen's pawn start. } 1... d5 2. Nf3 Nf6 3. Bf4 { London bishop — develop, castle short, keep a solid e3-c3 shell. } 3... c5 ( 3... e6 4. e3 Bd6 5. Bg3 O-O 6. Nbd2 c5 7. c3 Nc6 8. Bd3 { Classical London vs ...e6. } ) ( 3... Bf5 4. e3 e6 5. c4 c6 6. Nc3 Nbd7 7. Qb3 Qb6 { Solid Slav-like London. } ) 4. e3 Nc6 5. c3 Qb6 6. Qb3 c4 7. Qc2 Bf5 8. Qc1 { Standard London queen dance after ...c4. } *`

  const KI = `[Event "London System vs King's Indian"]
[Opening "London System"]

1. d4 Nf6 2. Nf3 g6 3. Bf4 Bg7 4. e3 O-O 5. Be2 d6 6. O-O Nbd7 7. h3 Qe8 8. c4 e5 { Meet the break calmly — trade on e5 or keep the bishop useful on the h2-b8 diagonal. } *`

  function parse(pgn: string) {
    try { return rekeyTree(treeFromPgn(pgn)) } catch {
      return rekeyTree(treeFromMoveText(pgn, 'line') || createTree('line'))
    }
  }

  async function upsert(matchTitle: string, title: string, subtitle: string, copy: string, takeaway: string, pgn: string) {
    const { updateNode } = await import('@atelier/chess')
    let tree = parse(pgn)
    const intro = copy.trim()
    if (intro && !(tree.nodes[tree.rootId]?.comment || '').trim()) {
      tree = updateNode(tree, tree.rootId, { comment: intro.slice(0, 1400) })
    }
    const [found] = await db.select().from(lessons).where(and(eq(lessons.userId, GUEST_USER_ID), ilike(lessons.title, matchTitle))).limit(1)
    if (found) {
      await db.update(lessons).set({ title, subtitle, copy, takeaway }).where(eq(lessons.id, found.id))
      await saveLessonTree(GUEST_USER_ID, found.id, tree)
      return { id: found.id, title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' ') }
    }
    const id = await createLessonFromTree({ userId: GUEST_USER_ID, title, subtitle, copy, takeaway, tree })
    return { id, title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' ') }
  }

  const results = []
  results.push(await upsert('Bird Opening repertoire%', 'Bird Opening repertoire (MCO-15)', 'Modern Chess Openings · Flank Openings', 'Before the moves: MCO’s Bird (1.f4) — claim kingside space, meet ...d5 with e3/b3 ideas, know From’s Gambit, and stay flexible vs ...c5. Step the main line first; side lines live under the early branches.', 'Step the main line first. Side lines under move 1 and 3 cover From’s and the fianchetto plan.', BIRD))
  results.push(await upsert('Bird Opening — From%Gambit%', 'Bird Opening — From’s Gambit (MCO-15)', 'Modern Chess Openings · Bird’s Opening', 'Chapter intro: From’s Gambit (1.f4 e5) is the sharp answer to the Bird. Accept only if you know the forcing lines — otherwise decline and transpose.', 'Know the forcing From’s lines before you play 1.f4.', FROM))
  results.push(await upsert('Bird Opening — Sicilian%', 'Bird Opening — Sicilian-style ...c5 (MCO-15)', 'Modern Chess Openings · Bird’s Opening', 'Chapter intro: vs 1.f4 c5, keep normal Bird development (Nf3/e3) and restrain the queenside; do not force the centre too early.', 'Meet ...c5 with normal Bird development and keep queenside restraint with a4.', C5))
  results.push(await upsert('London System repertoire%', 'London System repertoire (MCO Queen’s Pawn family)', 'Modern Chess Openings · Queen’s Pawn Games', 'Before the moves: London System from MCO’s Queen’s Pawn family — Bf4 early, solid e3–c3 shell, and the queen dance vs ...Qb6/...c4.', 'Develop the London bishop early and keep the solid shell.', LONDON))
  results.push(await upsert('London System vs King%Indian%', 'London System vs King’s Indian setups', 'Modern Chess Openings · Queen’s Pawn Games', 'Chapter intro: when Black fianchettos against the London, keep Bf4 useful and meet ...e5 calmly without surrendering the dark squares.', 'Meet ...e5 calmly; keep the bishop useful.', KI))

  // Remove empty atlas / reference stubs — sample games now live inside the repertoire study screen.
  const { studyNodes } = await import('../lib/db/schema')
  for (const match of [
    'Bird Opening variation atlas%',
    'London System variation atlas%',
    'Bird Opening reference map%',
    'London System reference map%',
  ]) {
    const rows = await db.select().from(lessons).where(and(eq(lessons.userId, GUEST_USER_ID), ilike(lessons.title, match)))
    for (const found of rows) {
      await db.delete(studyNodes).where(eq(studyNodes.lessonId, found.id))
      await db.delete(lessons).where(eq(lessons.id, found.id))
      results.push({ id: found.id, title: `removed ${found.title}`, nodes: 0, mainline: '' })
    }
  }

  console.log(JSON.stringify(results, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
