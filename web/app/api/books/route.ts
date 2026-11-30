import { after } from 'next/server'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookPages, books } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure'
import { requireUser } from '@/lib/current-user'
import { listBooks, saveUpload } from '@/lib/books/store'
import { enqueue, processNextJob } from '@/lib/jobs'

export const runtime = 'nodejs'

const LIMIT = 64 * 1024 * 1024

export async function GET() {
  const user = await requireUser()
  const rows = await listBooks(user.id)
  return Response.json({ books: rows })
}

export async function POST(request: Request) {
  const user = await requireUser()
  if (!process.env.DATABASE_URL) return Response.json({ error: 'Database is not configured.' }, { status: 503 })
  await ensureSchema()
  const form = await request.formData()
  const files = form.getAll('file').filter((item): item is File => item instanceof File && item.size > 0)
  if (!files.length) return Response.json({ error: 'Choose a PDF, EPUB, or one or more page images.' }, { status: 400 })
  if (files.length > 40) return Response.json({ error: 'Upload up to 40 pages at a time.' }, { status: 400 })
  for (const file of files) {
    if (file.size > LIMIT) return Response.json({ error: 'Each file must be 64 MB or smaller.' }, { status: 400 })
  }
  const pdfs = files.filter((file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'))
  const epubs = files.filter((file) => file.type === 'application/epub+zip' || file.name.toLowerCase().endsWith('.epub'))
  const images = files.filter((file) => /^image\/(png|jpeg|webp)$/.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name))
  if (pdfs.length + epubs.length > 1 || ((pdfs.length || epubs.length) && images.length)) {
    return Response.json({ error: 'Upload one PDF, one EPUB, or a set of page images.' }, { status: 400 })
  }
  if (!pdfs.length && !epubs.length && images.length !== files.length) {
    return Response.json({ error: 'Use a PDF, EPUB, PNG, JPEG, or WebP file.' }, { status: 400 })
  }

  const bookId = crypto.randomUUID()
  const source = (pdfs[0] ?? epubs[0] ?? images[0]).name
  await db.insert(books).values({
    id: bookId,
    userId: user.id,
    title: source.replace(/\.[^.]+$/, ''),
    sourceFilename: source,
    status: 'uploaded',
    error: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  if (pdfs[0]) {
    const bytes = Buffer.from(await pdfs[0].arrayBuffer())
    if (bytes.subarray(0, 4).toString() !== '%PDF') {
      await db.delete(books).where(eq(books.id, bookId))
      return Response.json({ error: 'That file is not a PDF.' }, { status: 400 })
    }
    await saveUpload(user.id, bookId, source, bytes)
  } else if (epubs[0]) {
    const bytes = Buffer.from(await epubs[0].arrayBuffer())
    // EPUB is a zip; PK\x03\x04
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      await db.delete(books).where(eq(books.id, bookId))
      return Response.json({ error: 'That file is not an EPUB.' }, { status: 400 })
    }
    await saveUpload(user.id, bookId, source, bytes)
  } else {
    let pageNumber = 1
    for (const image of images) {
      const bytes = Buffer.from(await image.arrayBuffer())
      const stored = await saveUpload(user.id, bookId, `${pageNumber}-${image.name}`, bytes)
      await db.insert(bookPages).values({
        id: crypto.randomUUID(),
        bookId,
        pageNumber,
        text: '',
        imagePath: stored,
        diagramStatus: 'needs_review',
        diagramConfidence: 0,
      })
      pageNumber += 1
    }
  }
  await enqueue(user.id, 'extract-book', { bookId })
  after(() => { void processNextJob() })
  return Response.json({ id: bookId })
}
