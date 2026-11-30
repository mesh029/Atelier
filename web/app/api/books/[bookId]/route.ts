import { and, eq } from 'drizzle-orm'
import { createTree, findFen, rekeyTree, treeFromMoveText, validateFen, START_FEN } from '@atelier/chess'
import { db } from '@/lib/db'
import { bookPages, chapters } from '@/lib/db/schema'
import { requireUser } from '@/lib/current-user'
import { createLessonFromTree, getBook } from '@/lib/books/store'

type Context = { params: Promise<{ bookId: string }> }

export async function GET(_request: Request, context: Context) {
  const user = await requireUser()
  const { bookId } = await context.params
  const detail = await getBook(user.id, bookId)
  if (!detail) return Response.json({ error: 'Book not found.' }, { status: 404 })
  return Response.json({
    book: detail.book,
    chapters: detail.chapters,
    pages: detail.pages.map((page) => ({
      id: page.id,
      pageNumber: page.pageNumber,
      text: page.text,
      headingGuess: page.headingGuess,
      diagramFen: page.diagramFen,
      diagramConfidence: page.diagramConfidence,
      diagramStatus: page.diagramStatus,
      imageUrl: page.imagePath ? `/api/books/${bookId}/pages/${page.id}` : null,
    })),
  })
}

export async function PATCH(request: Request, context: Context) {
  const user = await requireUser()
  const { bookId } = await context.params
  const detail = await getBook(user.id, bookId)
  if (!detail) return Response.json({ error: 'Book not found.' }, { status: 404 })
  const body = await request.json() as {
    chapters?: { id: string; title: string; startPage: number; endPage: number }[]
    pages?: { id: string; text: string; diagramFen: string | null }[]
  }
  for (const chapter of body.chapters ?? []) {
    const owned = detail.chapters.some((item) => item.id === chapter.id)
    if (!owned || !chapter.title.trim()) continue
    await db.update(chapters).set({
      title: chapter.title.trim().slice(0, 160),
      startPage: chapter.startPage,
      endPage: chapter.endPage,
    }).where(and(eq(chapters.id, chapter.id), eq(chapters.bookId, bookId)))
  }
  for (const page of body.pages ?? []) {
    const owned = detail.pages.some((item) => item.id === page.id)
    if (!owned) continue
    const fen = page.diagramFen ? validateFen(page.diagramFen) : null
    if (page.diagramFen && !fen) return Response.json({ error: `Page position is not a legal FEN.` }, { status: 400 })
    await db.update(bookPages).set({
      text: page.text.slice(0, 20000),
      diagramFen: fen,
      diagramStatus: fen ? 'confirmed' : 'none',
      diagramConfidence: fen ? 100 : 0,
    }).where(and(eq(bookPages.id, page.id), eq(bookPages.bookId, bookId)))
  }
  return Response.json({ ok: true })
}

export async function POST(request: Request, context: Context) {
  const user = await requireUser()
  const { bookId } = await context.params
  const detail = await getBook(user.id, bookId)
  if (!detail) return Response.json({ error: 'Book not found.' }, { status: 404 })
  const body = await request.json() as { chapterId?: string; startPage?: number; endPage?: number }
  const chapter = detail.chapters.find((item) => item.id === body.chapterId)
  const startPage = body.startPage ?? chapter?.startPage
  const endPage = body.endPage ?? chapter?.endPage
  if (!startPage || !endPage || endPage < startPage) return Response.json({ error: 'Choose a chapter or a page range.' }, { status: 400 })
  const selected = detail.pages.filter((page) => page.pageNumber >= startPage && page.pageNumber <= endPage)
  if (!selected.length) return Response.json({ error: 'That range has no pages.' }, { status: 400 })
  const text = selected.map((page) => page.text).join('\n')
  const fen = selected.map((page) => page.diagramFen).find((item) => item && validateFen(item)) || findFen(text) || START_FEN
  const title = chapter?.title || `Pages ${startPage}–${endPage}`
  const parsed = treeFromMoveText(text, title, fen) ?? createTree(title, detail.book.title, fen)
  if (!parsed.nodes[parsed.rootId].comment) parsed.nodes[parsed.rootId].comment = text.replace(/\s+/g, ' ').trim().slice(0, 700)
  const id = await createLessonFromTree({
    userId: user.id,
    title,
    subtitle: detail.book.title,
    copy: text.replace(/\s+/g, ' ').trim().slice(0, 700),
    takeaway: 'Step through the moves that could be read, and correct anything the extraction missed.',
    tree: rekeyTree(parsed),
    bookId,
    chapterId: chapter?.id ?? null,
    pageStart: startPage,
    pageEnd: endPage,
  })
  return Response.json({ id })
}