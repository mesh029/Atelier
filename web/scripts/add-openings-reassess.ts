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
  } catch { /* optional */ }
}

const CARO = `[Event "Caro-Kann Defense repertoire"]
[Opening "Caro-Kann Defense"]

1. e4 { Claim the centre. } 1... c6 { Caro-Kann — prepare ...d5 without blocking the light-squared bishop. } 2. d4 d5 3. Nc3 { Classical. } ( 3. e5 { Advance Variation. } 3... Bf5 4. Nf3 e6 5. Be2 c5 6. Be3 Nd7 { Black chips at the head of the pawn chain. } ) ( 3. exd5 { Exchange. } 3... cxd5 4. Bd3 Nc6 5. c3 Nf6 6. Bf4 Bg4 { Quiet structure; White aims for minority ideas later. } ) 3... dxe4 4. Nxe4 Bf5 { Main Classical — develop the bishop outside the pawn chain. } 5. Ng3 Bg6 6. h4 h6 7. Nf3 Nd7 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 e6 { Solid Caro shell — next: Ngf6, Bd6/Be7, O-O. } *

[Event "Caro-Kann Defense — Advance"]
[Opening "Caro-Kann Defense: Advance Variation"]

1. e4 c6 2. d4 d5 3. e5 Bf5 4. Nf3 e6 5. Be2 c5 6. Be3 cxd4 7. Nxd4 Ne7 8. O-O Nbc6 { Advance structures — fight the d4/e5 clamp with ...c5 and piece pressure. } *
`

const FRENCH = `[Event "French Defense repertoire"]
[Opening "French Defense"]

1. e4 e6 { French Defense — counter with ...d5 and a later ...c5 break. } 2. d4 d5 3. Nc3 { Classical. } ( 3. e5 { Advance. } 3... c5 4. c3 Nc6 5. Nf3 Qb6 6. a3 { Typical Advance queenside clamp. } 6... c4 7. Nbd2 Na5 { Black expands on the queenside. } ) ( 3. Nd2 { Tarrasch. } 3... c5 4. exd5 exd5 5. Ngf3 Nc6 6. Bb5 Bd6 { IQP-style play for both sides. } ) 3... Nf6 { Classical / Winawer fork. } ( 3... Bb4 { Winawer. } 4. e5 c5 5. a3 Bxc3+ 6. bxc3 Ne7 7. Qg4 { Sharp Winawer main line start. } ) 4. Bg5 Be7 5. e5 Nfd7 6. Bxe7 Qxe7 7. f4 O-O 8. Nf3 c5 { Classical French — pressure d4 and prepare ...f6 later. } *

[Event "French Defense — Advance"]
[Opening "French Defense: Advance Variation"]

1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. a3 Nh6 7. Bd3 cxd4 8. cxd4 Nf5 { Advance French — hit d4; White often meets ...Nf5 with Bxf5 or Be3. } *
`

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'

  const { createTree, mainlineSans, rekeyTree, treeFromPgn, treeFromMoveText } = await import('@atelier/chess')
  const { and, eq, ilike } = await import('drizzle-orm')
  const { db } = await import('../lib/db')
  const { lessons } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  const { createLessonFromTree, saveLessonTree } = await import('../lib/books/store')
  const { readFile, mkdir, copyFile, mkdtemp, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { execFile } = await import('node:child_process')
  const { promisify } = await import('node:util')
  const exec = promisify(execFile)
  const { books } = await import('../lib/db/schema')
  const { extractEpubChapters } = await import('../lib/books/epub')
  const { uploadDir } = await import('../lib/books/store')

  await ensureSchema()
  await ensureGuestUser()

  function parse(pgn: string) {
    try { return rekeyTree(treeFromPgn(pgn)) } catch {
      return rekeyTree(treeFromMoveText(pgn, 'line') || createTree('line'))
    }
  }

  function treesFromBlob(blob: string) {
    return blob
      .split(/(?=\[Event )/g)
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((chunk) => parse(chunk))
  }

  async function upsert(matchTitle: string, title: string, subtitle: string, copy: string, takeaway: string, treeIn: ReturnType<typeof parse>) {
    const { updateNode } = await import('@atelier/chess')
    let tree = treeIn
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

  const results: unknown[] = []

  const caroTrees = treesFromBlob(CARO)
  results.push(await upsert(
    'Caro-Kann Defense repertoire%',
    'Caro-Kann Defense repertoire (MCO-15)',
    'Modern Chess Openings · Semi-Open Games',
    'Before the moves: Capablanca-solid Caro-Kann from MCO — ...c6 and ...d5. Get the light-squared bishop out in the Classical, or chip the Advance with ...c5.',
    'Get the light-squared bishop out in the Classical, or chip the Advance chain with ...c5.',
    caroTrees[0]!,
  ))
  if (caroTrees[1]) {
    results.push(await upsert(
      'Caro-Kann Defense — Advance%',
      'Caro-Kann Defense — Advance Variation (MCO-15)',
      'Modern Chess Openings · Caro-Kann',
      'Chapter intro: Advance Caro (3.e5) — develop ...Bf5 and break with ...c5 before White freezes the queenside.',
      'Do not lock the bishop inside; meet the space grab with timely ...c5 pressure.',
      caroTrees[1]!,
    ))
  }

  const frenchTrees = treesFromBlob(FRENCH)
  results.push(await upsert(
    'French Defense repertoire%',
    'French Defense repertoire (MCO-15)',
    'Modern Chess Openings · Semi-Open Games',
    'Before the moves: French Defense from MCO — counter 1.e4 with ...e6/...d5. Know Classical, Advance, Tarrasch, and Winawer forks before you commit.',
    'Strike with ...c5; in the Classical, know the ...Nfd7 / ...f6 ideas against the e5 wedge.',
    frenchTrees[0]!,
  ))
  if (frenchTrees[1]) {
    results.push(await upsert(
      'French Defense — Advance%',
      'French Defense — Advance Variation (MCO-15)',
      'Modern Chess Openings · French Defense',
      'Chapter intro: Advance French — hit d4 with ...c5/...Qb6/...Nf5 and do not let White’s space advantage freeze you.',
      'Keep pressure on d4; do not let White’s space advantage freeze the queenside.',
      frenchTrees[1]!,
    ))
  }

  // Two Reassess chapters (Part One imbalances).
  const ROOT = path.resolve(process.cwd(), '..')
  const BRAIN = path.join(ROOT, 'Brain')
  const REASSESS_EPUB = 'dokumen.pub_how-to-reassess-your-chess-fourth-edition-4nbsped-1890085138-9781890085131.epub'
  const epubSource = path.join(BRAIN, REASSESS_EPUB)

  let reassessBookId: string
  {
    const [existing] = await db.select().from(books).where(and(eq(books.userId, GUEST_USER_ID), eq(books.sourceFilename, REASSESS_EPUB))).limit(1)
    if (existing) reassessBookId = existing.id
    else {
      reassessBookId = crypto.randomUUID()
      await db.insert(books).values({
        id: reassessBookId,
        userId: GUEST_USER_ID,
        title: 'How to Reassess Your Chess (4th Edition)',
        sourceFilename: REASSESS_EPUB,
        status: 'uploaded',
        error: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      await mkdir(uploadDir(GUEST_USER_ID, reassessBookId), { recursive: true })
      await copyFile(epubSource, path.join(uploadDir(GUEST_USER_ID, reassessBookId), path.basename(REASSESS_EPUB)))
    }
  }

  function stripHtml(html: string) {
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&[a-z]+;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  const TWO_REASSESS = [
    { title: 'Superior Minor Piece — Bishops vs. Knights', anchor: '_idParaDest-9', next: '_idParaDest-10' },
    { title: 'Pawn Structure — Weak Pawns, Passed Pawns, etc.', anchor: '_idParaDest-10', next: '_idParaDest-11' },
  ] as const

  const epubPath = path.join(uploadDir(GUEST_USER_ID, reassessBookId), path.basename(REASSESS_EPUB))
  await extractEpubChapters(epubPath).catch(() => ({ chapters: [] }))
  const tmp = await mkdtemp(path.join(tmpdir(), 'reassess-two-'))
  try {
    await exec('unzip', ['-qq', '-o', epubPath, 'text/part0008.html', '-d', tmp], { timeout: 30000 })
    const html = await readFile(path.join(tmp, 'text/part0008.html'), 'utf8')
    for (const lesson of TWO_REASSESS) {
      const start = html.indexOf(`id="${lesson.anchor}"`)
      const end = html.indexOf(`id="${lesson.next}"`)
      let chunk = start >= 0 ? html.slice(start, end > start ? end : start + 12000) : ''
      const tagEnd = chunk.indexOf('>')
      if (tagEnd >= 0) chunk = chunk.slice(tagEnd + 1)
      const text = stripHtml(chunk) || lesson.title
      const parsed = treeFromMoveText(text, lesson.title)
      const tree = rekeyTree(parsed ?? createTree(lesson.title, 'How to Reassess Your Chess'))
      tree.nodes[tree.rootId].comment = text.slice(0, 900)
      results.push(await upsert(
        lesson.title.slice(0, 40) + '%',
        lesson.title,
        'How to Reassess Your Chess · Part One / Imbalances',
        text.slice(0, 700),
        'Name the imbalance before you calculate — Silman’s ABC of positional chess.',
        tree,
      ))
    }
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }

  console.log(JSON.stringify(results, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
