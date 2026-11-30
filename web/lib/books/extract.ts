import { execFile } from 'node:child_process'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { findFen, pageNeedsOcr, proposeChapters, treeFromMoveText, validateFen } from '@atelier/chess'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookPages, books, chapters } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure'
import { fenFromImage, ocrPageWithGroq } from '@/lib/research/explain'
import { isInsideUpload, uploadDir } from '@/lib/books/store'
import { extractEpubChapters } from '@/lib/books/epub'

const exec = promisify(execFile)

export type ExtractOptions = {
  pageFrom?: number
  pageTo?: number
  maxPages?: number
  forceOcr?: boolean
}

async function pdfText(bytes: Buffer, options: ExtractOptions = {}) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const document = await pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true }).promise
  const from = Math.max(1, options.pageFrom ?? 1)
  const hardCap = options.maxPages ?? (options.pageTo ? 500 : 80)
  const to = Math.min(document.numPages, options.pageTo ?? from + hardCap - 1, from + hardCap - 1)
  const pages: { pageNumber: number; text: string }[] = []
  for (let pageNumber = from; pageNumber <= to; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const content = await page.getTextContent()
    const text = content.items.map((item) => ('str' in item ? String(item.str) : '')).join(' ')
    pages.push({ pageNumber, text })
  }
  return { pages, totalPages: document.numPages }
}

async function renderPdfPage(pdfPath: string, pageNumber: number, dir: string) {
  const prefix = path.join(dir, `page-${pageNumber}`)
  try {
    await exec('pdftoppm', ['-png', '-f', String(pageNumber), '-l', String(pageNumber), '-r', '140', '-singlefile', pdfPath, prefix], { timeout: 20000 })
    return `${prefix}.png`
  } catch {
    return null
  }
}

async function ocrImage(filePath: string) {
  try {
    const { createWorker } = await import('tesseract.js')
    const worker = await createWorker('eng')
    const result = await worker.recognize(filePath)
    await worker.terminate()
    return result.data.text ?? ''
  } catch {
    return ''
  }
}

async function extractPdfBook(book: { id: string; sourceFilename: string; title: string }, userId: string, options: ExtractOptions) {
  const dir = uploadDir(userId, book.id)
  const source = path.join(dir, path.basename(book.sourceFilename))
  if (!isInsideUpload(userId, source)) throw new Error('Upload path is not valid.')
  const bytes = await readFile(source)
  const extracted = await pdfText(bytes, options)
  const pages: { id: string; pageNumber: number; text: string; imagePath: string | null }[] = []
  let ocrBudget = options.forceOcr ? 40 : 12

  for (const page of extracted.pages) {
    let text = page.text
    const imagePath = await renderPdfPage(source, page.pageNumber, dir)
    if ((pageNeedsOcr(text) || options.forceOcr) && imagePath && ocrBudget > 0) {
      ocrBudget -= 1
      const recognized = await ocrImage(imagePath)
      if (recognized.trim()) text = recognized.trim()
    }
    const id = crypto.randomUUID()
    await db.insert(bookPages).values({
      id,
      bookId: book.id,
      pageNumber: page.pageNumber,
      text,
      imagePath,
      diagramStatus: 'none',
      diagramConfidence: 0,
    })
    pages.push({ id, pageNumber: page.pageNumber, text, imagePath })
  }
  return pages
}

async function extractEpubBook(book: { id: string; sourceFilename: string; title: string }, userId: string) {
  const dir = uploadDir(userId, book.id)
  const source = path.join(dir, path.basename(book.sourceFilename))
  if (!isInsideUpload(userId, source)) throw new Error('Upload path is not valid.')
  const { title, chapters: epubChapters } = await extractEpubChapters(source)
  const pages: { id: string; pageNumber: number; text: string; imagePath: string | null }[] = []
  for (const [index, chapter] of epubChapters.entries()) {
    const pageNumber = index + 1
    const id = crypto.randomUUID()
    const text = `${chapter.title}\n\n${chapter.text}`.slice(0, 50000)
    await db.insert(bookPages).values({
      id,
      bookId: book.id,
      pageNumber,
      text,
      imagePath: null,
      diagramStatus: 'none',
      diagramConfidence: 0,
      headingGuess: chapter.title.slice(0, 120),
    })
    pages.push({ id, pageNumber, text, imagePath: null })
  }
  if (title && book.title === book.sourceFilename.replace(/\.[^.]+$/, '')) {
    await db.update(books).set({ title: title.slice(0, 160) }).where(eq(books.id, book.id))
  }
  return pages
}

export async function extractBook(bookId: string, userId: string, options: ExtractOptions = {}) {
  await ensureSchema()
  const [book] = await db.select().from(books).where(and(eq(books.id, bookId), eq(books.userId, userId))).limit(1)
  if (!book) throw new Error('Book not found.')
  await db.update(books).set({ status: 'extracting', updatedAt: new Date(), error: null }).where(eq(books.id, bookId))
  const existing = await db.select().from(bookPages).where(eq(bookPages.bookId, bookId))
  const lower = book.sourceFilename.toLowerCase()
  const refresh = Boolean(options.pageFrom || options.pageTo || options.forceOcr) && existing.length > 0
  if (refresh) {
    await db.delete(bookPages).where(eq(bookPages.bookId, bookId))
  }
  let pages = refresh ? [] : existing.map((page) => ({ id: page.id, pageNumber: page.pageNumber, text: page.text, imagePath: page.imagePath }))

  if (!pages.length && lower.endsWith('.pdf')) {
    pages = await extractPdfBook(book, userId, options)
  } else if (!pages.length && (lower.endsWith('.epub') || lower.endsWith('.epub'))) {
    pages = await extractEpubBook(book, userId)
  }

  let ocrBudget = 8
  for (const page of pages) {
    let text = page.text
    if (page.imagePath && pageNeedsOcr(text) && ocrBudget > 0 && isInsideUpload(userId, page.imagePath)) {
      ocrBudget -= 1
      const bytes = await readFile(page.imagePath)
      const mime = page.imagePath.endsWith('.png') ? 'image/png' : page.imagePath.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
      const groqText = await ocrPageWithGroq(bytes, mime)
      const recognized = groqText.trim() || await ocrImage(page.imagePath)
      if (recognized.trim()) text = `${text}\n${recognized}`.trim()
    }
    const printed = findFen(text)
    let diagramFen = printed
    let confidence = printed ? 100 : 0
    let diagramStatus = printed ? 'guessed' : 'none'
    if (!diagramFen && page.imagePath && isInsideUpload(userId, page.imagePath)) {
      const bytes = await readFile(page.imagePath)
      const mime = page.imagePath.endsWith('.png') ? 'image/png' : 'image/jpeg'
      const vision = await fenFromImage(bytes, mime)
      if (vision.fen) {
        diagramFen = vision.fen
        confidence = vision.confidence
        diagramStatus = 'guessed'
      } else if (pageNeedsOcr(text)) diagramStatus = 'needs_review'
    }
    const line = treeFromMoveText(text, 'page')
    if (!diagramFen && !line && diagramStatus === 'none' && page.imagePath) diagramStatus = 'needs_review'
    await db.update(bookPages).set({
      text,
      diagramFen,
      diagramConfidence: confidence,
      diagramStatus,
      headingGuess: text.split('\n').map((line) => line.trim()).find(Boolean)?.slice(0, 120) ?? null,
    }).where(eq(bookPages.id, page.id))
    page.text = text
  }

  await db.delete(chapters).where(eq(chapters.bookId, bookId))
  const drafts = proposeChapters(pages.map((page) => ({ pageNumber: page.pageNumber, text: page.text })))
  for (const draft of drafts) {
    await db.insert(chapters).values({
      id: crypto.randomUUID(),
      bookId,
      title: draft.title,
      startPage: draft.startPage,
      endPage: draft.endPage,
      sortOrder: draft.order,
    })
  }
  await db.update(books).set({ status: 'ready', updatedAt: new Date(), title: book.title === book.sourceFilename.replace(/\.[^.]+$/, '') ? drafts[0]?.title || book.title : book.title }).where(eq(books.id, bookId))
  return { pages: pages.length, chapters: drafts.length }
}

export async function listUploadFiles(dir: string) {
  const entries = await readdir(dir)
  return entries
}

export function acceptedFen(value: string | null | undefined) {
  if (!value) return null
  return validateFen(value)
}
