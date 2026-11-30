import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { and, asc, eq } from 'drizzle-orm'
import { createTree, rowsToTree, treeToRows, type StudyTree } from '@atelier/chess'
import { db } from '@/lib/db'
import { bookPages, books, chapters, lessons, studyNodes } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure'

export function uploadDir(userId: string, bookId: string) {
  return path.join(process.cwd(), 'data', 'uploads', userId, bookId)
}

export async function saveUpload(userId: string, bookId: string, filename: string, bytes: Buffer) {
  const dir = uploadDir(userId, bookId)
  await mkdir(dir, { recursive: true })
  const safe = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_')
  const full = path.join(dir, safe)
  await writeFile(full, bytes)
  return full
}

export function isInsideUpload(userId: string, filePath: string) {
  const root = path.resolve(uploadDir(userId, ''))
  const resolved = path.resolve(filePath)
  return resolved.startsWith(root + path.sep)
}

export async function listBooks(userId: string) {
  await ensureSchema()
  return db.select().from(books).where(eq(books.userId, userId)).orderBy(asc(books.createdAt))
}

export async function getBook(userId: string, bookId: string) {
  await ensureSchema()
  const [book] = await db.select().from(books).where(and(eq(books.id, bookId), eq(books.userId, userId))).limit(1)
  if (!book) return null
  const pages = await db.select().from(bookPages).where(eq(bookPages.bookId, bookId)).orderBy(asc(bookPages.pageNumber))
  const chapterRows = await db.select().from(chapters).where(eq(chapters.bookId, bookId)).orderBy(asc(chapters.sortOrder))
  return { book, pages, chapters: chapterRows }
}

export async function listLessons(userId: string) {
  await ensureSchema()
  return db.select().from(lessons).where(eq(lessons.userId, userId)).orderBy(asc(lessons.createdAt))
}

export async function loadLessonTree(userId: string, lessonId: string) {
  await ensureSchema()
  const [lesson] = await db.select().from(lessons).where(and(eq(lessons.id, lessonId), eq(lessons.userId, userId))).limit(1)
  if (!lesson) return null
  const nodes = await db.select().from(studyNodes).where(eq(studyNodes.lessonId, lessonId))
  if (!nodes.length) {
    return { lesson, tree: createTree(lesson.title, lesson.subtitle, lesson.startFen) }
  }
  const tree = rowsToTree(nodes.map((node) => ({
    id: node.id,
    parentId: node.parentId,
    san: node.san,
    fromSquare: node.fromSquare,
    toSquare: node.toSquare,
    fen: node.fen,
    isMainline: node.isMainline,
    comment: node.comment,
    arrows: node.arrows as StudyTree['nodes'][string]['arrows'],
    marks: node.marks as StudyTree['nodes'][string]['marks'],
    notes: node.notes as StudyTree['nodes'][string]['notes'],
    sortOrder: node.sortOrder,
  })), lesson.title, lesson.subtitle)
  return { lesson, tree }
}

export async function saveLessonTree(userId: string, lessonId: string, tree: StudyTree) {
  const existing = await loadLessonTree(userId, lessonId)
  if (!existing) return null
  await db.delete(studyNodes).where(eq(studyNodes.lessonId, lessonId))
  const rows = treeToRows(tree, lessonId)
  if (rows.length) {
    await db.insert(studyNodes).values(rows.map((row) => ({
      id: row.id,
      lessonId,
      parentId: row.parentId,
      san: row.san,
      fromSquare: row.fromSquare,
      toSquare: row.toSquare,
      fen: row.fen,
      isMainline: row.isMainline,
      comment: row.comment,
      arrows: row.arrows,
      marks: row.marks,
      notes: row.notes,
      sortOrder: row.sortOrder,
    })))
  }
  return tree
}

export async function createLessonFromTree(input: {
  userId: string
  title: string
  subtitle?: string
  copy?: string
  takeaway?: string
  tree: StudyTree
  bookId?: string | null
  chapterId?: string | null
  pageStart?: number | null
  pageEnd?: number | null
}) {
  await ensureSchema()
  const id = crypto.randomUUID()
  const root = input.tree.nodes[input.tree.rootId]
  await db.insert(lessons).values({
    id,
    userId: input.userId,
    bookId: input.bookId ?? null,
    chapterId: input.chapterId ?? null,
    title: input.title,
    subtitle: input.subtitle ?? '',
    copy: input.copy ?? '',
    takeaway: input.takeaway ?? '',
    startFen: root?.fen ?? input.tree.nodes[input.tree.rootId].fen,
    pageStart: input.pageStart ?? null,
    pageEnd: input.pageEnd ?? null,
  })
  await saveLessonTree(input.userId, id, input.tree)
  return id
}
