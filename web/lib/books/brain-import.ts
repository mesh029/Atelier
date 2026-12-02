import { readFile, copyFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { createTree, rekeyTree, treeFromMoveText, treeFromPgn, updateNode, type StudyTree } from '@atelier/chess'
import { and, eq, ilike } from 'drizzle-orm'
import { db } from '@/lib/db'
import { books, lessons } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure'
import { GUEST_USER_ID, ensureGuestUser } from '@/lib/current-user'
import { createLessonFromTree, saveUpload, uploadDir } from '@/lib/books/store'
import { extractBook } from '@/lib/books/extract'
import { fetchExplorer } from '@/lib/research/sources'

const ROOT = path.resolve(process.cwd(), '..')
const BRAIN = path.join(ROOT, 'Brain')

const MCO_PDF = 'kupdfnet_modern-chess-openings-15th-edition_261129_110037.pdf'
const REASSESS_EPUB = 'dokumen.pub_how-to-reassess-your-chess-fourth-edition-4nbsped-1890085138-9781890085131.epub'

/** MCO-15 PDF page numbers (book page + 17 offset calibrated on King's Gambit). */
const MCO_RANGES = {
  bird: { from: 749, to: 751 },
  londonFamily: { from: 523, to: 529 },
}

const BIRD_PGN = `[Event "Bird Opening repertoire"]
[Opening "Bird Opening"]
[White "White"]
[Black "Black"]

1. f4 { Bird Opening. Claim kingside space and aim for a Dutch-with-colours-reversed setup. } 1... d5 { The classical answer — Black occupies the centre. } ( 1... e5 { From's Gambit. Accept only if you know the forcing lines. } 2. fxe5 d6 3. exd6 Bxd6 4. Nf3 g5 { Sharp try. } 5. d4 g4 6. Ne5 ) ( 1... c5 { Sicilian-style flank reply. } 2. Nf3 Nc6 3. e3 g6 4. Be2 Bg7 5. O-O ) 2. Nf3 Nf6 3. e3 { Solid: support f4 and prepare b3/Bb2 or Be2. } 3... c5 ( 3... g6 4. b3 Bg7 5. Bb2 O-O 6. Be2 c5 7. O-O Nc6 { Fianchetto plan vs the Bird. } ) 4. b3 Nc6 5. Bb5 { Pin the knight and fight for e5/d4 ideas. } 5... Bd7 6. Bb2 e6 7. O-O Be7 8. d3 O-O { Main classical Bird structure — next plans: Nbd2, Qe1-h4 or Ne5. } *

[Event "Bird Opening — From's Gambit"]
[Opening "Bird Opening: From's Gambit"]

1. f4 e5 { From's Gambit. } 2. fxe5 d6 3. exd6 Bxd6 4. Nf3 g5 { The thematic kingside grab. } ( 4... Nf6 { Quieter development. } 5. d4 O-O 6. Bg5 ) 5. d4 g4 6. Ne5 Bxe5 7. dxe5 Qxd1+ 8. Kxd1 { Endgame after the queen trade — White keeps the extra pawn for now. } *

[Event "Bird Opening — Sicilian-style"]
[Opening "Bird Opening"]

1. f4 c5 2. Nf3 Nc6 3. e3 g6 4. Be2 Bg7 5. O-O d6 6. d3 e5 { Black stakes the centre; White keeps a flexible kingside clamp. } 7. Nc3 Nge7 8. a4 { Useful queenside restraint before deciding on e4 or b3. } *
`

const LONDON_PGN = `[Event "London System repertoire"]
[Opening "London System"]
[White "White"]
[Black "Black"]

1. d4 { Queen's pawn start. } 1... d5 2. Nf3 Nf6 3. Bf4 { London bishop — develop, castle short, keep a solid e3-c3 shell. } 3... c5 ( 3... e6 4. e3 Bd6 5. Bg3 O-O 6. Nbd2 c5 7. c3 Nc6 8. Bd3 { Classical London vs ...e6. } ) ( 3... Bf5 4. e3 e6 5. c4 c6 6. Nc3 Nbd7 7. Qb3 Qb6 { Solid Slav-like London. } ) 4. e3 Nc6 5. c3 Qb6 6. Qb3 c4 7. Qc2 Bf5 8. Qc1 { Standard London queen dance after ...c4. } 8... e6 9. Nbd2 Be7 10. Be2 O-O 11. O-O h6 12. h3 Rfc8 13. Ne5 { Classical London middlegame — Ne5 clamp with the bishop pair still useful. } *

[Event "London System vs King's Indian"]
[Opening "London System"]

1. d4 Nf6 2. Nf3 g6 3. Bf4 Bg7 4. e3 O-O 5. Be2 d6 6. O-O Nbd7 7. h3 Qe8 8. c4 e5 { Meet the break calmly — trade on e5 or keep the bishop useful on the h2-b8 diagonal. } 9. Bh2 { Keep the London bishop on the long diagonal. } 9... Qe7 10. Nc3 c6 11. Qc2 Re8 { Typical London vs KID shell — calm centre, useful dark-squared bishop. } *

[Event "London System vs ...e6"]
[Opening "London System"]

1. d4 d5 2. Nf3 Nf6 3. Bf4 e6 { Classical solid reply. } 4. e3 Bd6 5. Bg3 O-O 6. Nbd2 c5 7. c3 Nc6 8. Bd3 { Classical London vs ...e6 — develop, castle, then decide between Ne5 and e4 ideas. } 8... b6 9. O-O Bb7 10. Qe2 { Flexible queen — support e4 or Ne5. } *
`

function appendComment(tree: StudyTree, nodeId: string, text: string) {
  const node = tree.nodes[nodeId]
  if (!node) return tree
  if (!text.trim()) return tree
  const merged = node.comment ? `${node.comment}\n${text}` : text
  return updateNode(tree, nodeId, { comment: merged.slice(0, 1400) })
}

async function fetchExplorerWithTimeout(fen: string, timeoutMs = 3500) {
  return await Promise.race([
    fetchExplorer(fen),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ])
}

/** Attach master sample-game notes onto an existing repertoire tree — no extra atlas chapter. */
async function annotateRepertoireWithSampleGames(tree: StudyTree, opts?: { everyPly?: number; maxNodes?: number }) {
  let next = tree
  const everyPly = opts?.everyPly ?? 2
  const maxNodes = opts?.maxNodes ?? 24
  const queue: Array<{ nodeId: string; ply: number }> = [{ nodeId: tree.rootId, ply: 0 }]
  const seen = new Set<string>()
  let annotated = 0

  while (queue.length && annotated < maxNodes) {
    const current = queue.shift()!
    const node = next.nodes[current.nodeId]
    if (!node || seen.has(node.fen)) continue
    seen.add(node.fen)

    for (const childId of node.childIds) queue.push({ nodeId: childId, ply: current.ply + 1 })

    if (current.ply === 0 || current.ply % everyPly !== 0) continue
    const explorer = await fetchExplorerWithTimeout(node.fen).catch(() => null)
    if (!explorer?.games?.length) continue
    annotated += 1
    const names = explorer.games
      .slice(0, 3)
      .map((game) => `${game.white}–${game.black}${game.year ? ` ${game.year}` : ''}`)
      .join('; ')
    next = appendComment(next, current.nodeId, `Games on this line: ${names}.`)
  }

  return rekeyTree(next)
}

async function ensureBookFromFile(input: {
  userId: string
  filename: string
  title: string
  extract?: Parameters<typeof extractBook>[2]
}) {
  const sourcePath = path.join(BRAIN, input.filename)
  const bytes = await readFile(sourcePath)
  const existing = await db.select().from(books).where(and(eq(books.userId, input.userId), eq(books.sourceFilename, input.filename))).limit(1)
  let bookId = existing[0]?.id
  if (!bookId) {
    bookId = crypto.randomUUID()
    await db.insert(books).values({
      id: bookId,
      userId: input.userId,
      title: input.title,
      sourceFilename: input.filename,
      status: 'uploaded',
      error: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    await saveUpload(input.userId, bookId, input.filename, bytes)
  } else {
    await saveUpload(input.userId, bookId, input.filename, bytes)
  }
  await extractBook(bookId, input.userId, input.extract)
  return bookId
}

async function upsertLesson(input: Parameters<typeof createLessonFromTree>[0] & { matchTitle: string }) {
  const [found] = await db.select().from(lessons).where(and(
    eq(lessons.userId, input.userId),
    ilike(lessons.title, input.matchTitle),
  )).limit(1)
  if (found) {
    await db.update(lessons).set({
      title: input.title,
      subtitle: input.subtitle ?? '',
      copy: input.copy ?? '',
      takeaway: input.takeaway ?? '',
      bookId: input.bookId ?? found.bookId,
      chapterId: input.chapterId ?? found.chapterId,
      pageStart: input.pageStart ?? found.pageStart,
      pageEnd: input.pageEnd ?? found.pageEnd,
    }).where(eq(lessons.id, found.id))
    const { saveLessonTree } = await import('@/lib/books/store')
    await saveLessonTree(input.userId, found.id, input.tree)
    return found.id
  }
  return createLessonFromTree(input)
}

function treesFromPgnBlob(pgn: string) {
  const chunks = pgn.split(/\n\n(?=\[Event )/g).map((chunk) => chunk.trim()).filter(Boolean)
  return chunks.map((chunk) => {
    try {
      return treeFromPgn(chunk)
    } catch {
      return treeFromMoveText(chunk, 'line') || createTree('line')
    }
  })
}

export async function importBrainLibrary(userId = GUEST_USER_ID) {
  await ensureSchema()
  await ensureGuestUser()

  const created: { kind: string; id: string; title: string }[] = []

  const mcoBirdId = await ensureBookFromFile({
    userId,
    filename: MCO_PDF,
    title: 'Modern Chess Openings 15th Edition',
    extract: { pageFrom: MCO_RANGES.bird.from, pageTo: MCO_RANGES.bird.to, forceOcr: true, maxPages: 8 },
  })

  const londonAlias = `mco-london-pages-${MCO_RANGES.londonFamily.from}-${MCO_RANGES.londonFamily.to}.pdf`
  const londonBytes = await readFile(path.join(BRAIN, MCO_PDF))
  let londonBookId: string
  {
    const [existing] = await db.select().from(books).where(and(eq(books.userId, userId), eq(books.sourceFilename, londonAlias))).limit(1)
    if (existing) londonBookId = existing.id
    else {
      londonBookId = crypto.randomUUID()
      await db.insert(books).values({
        id: londonBookId,
        userId,
        title: 'MCO-15 — Queen’s Pawn Games (London family)',
        sourceFilename: londonAlias,
        status: 'uploaded',
        error: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      await mkdir(uploadDir(userId, londonBookId), { recursive: true })
      await copyFile(path.join(BRAIN, MCO_PDF), path.join(uploadDir(userId, londonBookId), path.basename(londonAlias)))
    }
    await extractBook(londonBookId, userId, {
      pageFrom: MCO_RANGES.londonFamily.from,
      pageTo: MCO_RANGES.londonFamily.to,
      forceOcr: true,
      maxPages: 12,
    })
  }

  const birdTrees = treesFromPgnBlob(BIRD_PGN)
  const birdMain = rekeyTree(birdTrees[0]!)
  birdMain.nodes[birdMain.rootId].comment = [
    birdMain.nodes[birdMain.rootId].comment,
    'Source: Modern Chess Openings, 15th ed. (de Firmian), Bird’s Opening chapter.',
  ].filter(Boolean).join(' ')
  const birdId = await upsertLesson({
    userId,
    matchTitle: 'Bird Opening repertoire%',
    title: 'Bird Opening repertoire (MCO-15)',
    subtitle: 'Modern Chess Openings · Flank Openings',
    copy: 'A practical Bird repertoire: meet ...d5 with e3/b3 ideas, know From’s Gambit, and stay flexible vs ...c5.',
    takeaway: 'Play 1.f4 with a clear plan — classical centre with e3/b3/Bb2, or accept sharp From’s theory when Black gambits with ...e5.',
    tree: birdMain,
    bookId: mcoBirdId,
    pageStart: MCO_RANGES.bird.from,
    pageEnd: MCO_RANGES.bird.to,
  })
  created.push({ kind: 'opening', id: birdId, title: 'Bird Opening repertoire (MCO-15)' })

  if (birdTrees[1]) {
    const id = await upsertLesson({
      userId,
      matchTitle: 'Bird Opening — From%Gambit%',
      title: 'Bird Opening — From’s Gambit (MCO-15)',
      subtitle: 'Modern Chess Openings · Bird’s Opening',
      copy: 'Sharp reply 1.f4 e5. MCO notes many players decline and transpose to a King’s Gambit with 2.e4.',
      takeaway: 'Know the forcing From’s lines before you play 1.f4 in tournament games.',
      tree: rekeyTree(birdTrees[1]!),
      bookId: mcoBirdId,
      pageStart: MCO_RANGES.bird.from,
      pageEnd: MCO_RANGES.bird.to,
    })
    created.push({ kind: 'opening', id, title: 'Bird Opening — From’s Gambit (MCO-15)' })
  }

  if (birdTrees[2]) {
    const id = await upsertLesson({
      userId,
      matchTitle: 'Bird Opening — Sicilian%',
      title: 'Bird Opening — Sicilian-style ...c5 (MCO-15)',
      subtitle: 'Modern Chess Openings · Bird’s Opening',
      copy: 'Flank reply 1.f4 c5 from MCO’s Bird columns, expanded with master variations and sample games.',
      takeaway: 'Meet ...c5 with normal Bird development (Nf3/e3/b3) and keep queenside pressure without forcing the centre too early.',
      tree: rekeyTree(birdTrees[2]!),
      bookId: mcoBirdId,
      pageStart: MCO_RANGES.bird.from,
      pageEnd: MCO_RANGES.bird.to,
    })
    created.push({ kind: 'opening', id, title: 'Bird Opening — Sicilian-style ...c5 (MCO-15)' })
  }

  const londonTrees = treesFromPgnBlob(LONDON_PGN)
  const londonMain = rekeyTree(londonTrees[0]!)
  londonMain.nodes[londonMain.rootId].comment = [
    londonMain.nodes[londonMain.rootId].comment,
    'MCO-15 does not isolate a modern “London System” chapter; this repertoire is built from the Queen’s Pawn Games family (Colle / Torre / Trompowski) as the classical neighbours of 1.d4 + Bf4.',
  ].filter(Boolean).join(' ')
  const londonId = await upsertLesson({
    userId,
    matchTitle: 'London System repertoire%',
    title: 'London System repertoire (MCO Queen’s Pawn family)',
    subtitle: 'Modern Chess Openings · Queen’s Pawn Games',
    copy: 'London System starter: Bf4, e3, c3, and the typical queen dance vs ...Qb6/...c4.',
    takeaway: 'Against ...d5 and ...Nf6 setups, develop the London bishop early, keep the solid e3–c3 shell, and know the ...Qb6 / ...c4 queen dance.',
    tree: londonMain,
    bookId: londonBookId,
    pageStart: MCO_RANGES.londonFamily.from,
    pageEnd: MCO_RANGES.londonFamily.to,
  })
  created.push({ kind: 'opening', id: londonId, title: 'London System repertoire (MCO Queen’s Pawn family)' })

  if (londonTrees[1]) {
    const id = await upsertLesson({
      userId,
      matchTitle: 'London System vs King%Indian%',
      title: 'London System vs King’s Indian setups',
      subtitle: 'Modern Chess Openings · Queen’s Pawn Games',
      copy: 'London structures when Black fianchettos — keep Bf4 useful and meet ...e5 without giving up the dark squares.',
      takeaway: 'Do not rush; the London’s edge is a durable bishop and a safe king while Black tries to break with ...e5.',
      tree: rekeyTree(londonTrees[1]!),
      bookId: londonBookId,
      pageStart: MCO_RANGES.londonFamily.from,
      pageEnd: MCO_RANGES.londonFamily.to,
    })
    created.push({ kind: 'opening', id, title: 'London System vs King’s Indian setups' })
  }

  if (londonTrees[2]) {
    const id = await upsertLesson({
      userId,
      matchTitle: 'London System vs %e6%',
      title: 'London System vs …e6 (MCO Queen’s Pawn family)',
      subtitle: 'Modern Chess Openings · Queen’s Pawn Games',
      copy: 'Classical London vs …e6: Bg3, Bd3, c3/Nbd2, castle, then Ne5 or e4 ideas without rushing.',
      takeaway: 'Against …e6 setups, develop calmly — the London bishop and Ne5 clamp are the long-term edge.',
      tree: rekeyTree(londonTrees[2]!),
      bookId: londonBookId,
      pageStart: MCO_RANGES.londonFamily.from,
      pageEnd: MCO_RANGES.londonFamily.to,
    })
    created.push({ kind: 'opening', id, title: 'London System vs …e6 (MCO Queen’s Pawn family)' })
  }

  // Sample games belong inside the repertoire study screen — never as a separate atlas stub.
  {
    const birdAnnotated = await annotateRepertoireWithSampleGames(birdMain)
    await upsertLesson({
      userId,
      matchTitle: 'Bird Opening repertoire%',
      title: 'Bird Opening repertoire (MCO-15)',
      subtitle: 'Modern Chess Openings · Flank Openings',
      copy: 'A practical Bird repertoire: meet ...d5 with e3/b3 ideas, know From’s Gambit, and stay flexible vs ...c5. Master games appear on the line as you study.',
      takeaway: 'Play 1.f4 with a clear plan — classical centre with e3/b3/Bb2, or accept sharp From’s theory when Black gambits with ...e5.',
      tree: birdAnnotated,
      bookId: mcoBirdId,
      pageStart: MCO_RANGES.bird.from,
      pageEnd: MCO_RANGES.bird.to,
    })
    const londonAnnotated = await annotateRepertoireWithSampleGames(londonMain)
    await upsertLesson({
      userId,
      matchTitle: 'London System repertoire%',
      title: 'London System repertoire (MCO Queen’s Pawn family)',
      subtitle: 'Modern Chess Openings · Queen’s Pawn Games',
      copy: 'London System starter: Bf4, e3, c3, and the typical queen dance vs ...Qb6/...c4. Sample games merge in as you reach each position.',
      takeaway: 'Against ...d5 and ...Nf6 setups, develop the London bishop early, keep the solid e3–c3 shell, and know the ...Qb6 / ...c4 queen dance.',
      tree: londonAnnotated,
      bookId: londonBookId,
      pageStart: MCO_RANGES.londonFamily.from,
      pageEnd: MCO_RANGES.londonFamily.to,
    })
  }

  // Drop legacy atlas / reference stubs if a prior import created them.
  {
    const { studyNodes } = await import('@/lib/db/schema')
    for (const match of [
      'Bird Opening variation atlas%',
      'London System variation atlas%',
      'Bird Opening reference map%',
      'London System reference map%',
    ]) {
      const rows = await db.select().from(lessons).where(and(eq(lessons.userId, userId), ilike(lessons.title, match)))
      for (const row of rows) {
        await db.delete(studyNodes).where(eq(studyNodes.lessonId, row.id))
        await db.delete(lessons).where(eq(lessons.id, row.id))
        created.push({ kind: 'removed', id: row.id, title: row.title })
      }
    }
  }

  const reassessBookId = await ensureBookFromFile({
    userId,
    filename: REASSESS_EPUB,
    title: 'How to Reassess Your Chess (4th Edition)',
  })

  // Diagram FENs + Silman’s actual move lines (prose-only parse was inventing junk like 1.f4).
  const { getReassessExamples, treeFromReassessExample } = await import('@/lib/books/reassess-examples')
  for (const example of getReassessExamples()) {
    const tree = treeFromReassessExample(example)
    for (const matchTitle of example.matchTitles) {
      const id = await upsertLesson({
        userId,
        matchTitle,
        title: example.title,
        subtitle: example.subtitle,
        copy: example.copy,
        takeaway: example.takeaway,
        tree,
        bookId: reassessBookId,
      })
      created.push({ kind: 'reassess', id, title: example.title })
      break
    }
  }

  return { created, books: { mcoBirdId, londonBookId, reassessBookId } }
}
