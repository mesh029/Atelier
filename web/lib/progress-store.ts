import { eq } from 'drizzle-orm'
import { builtinLessons, gradeMove } from '@atelier/chess'
import { db } from '@/lib/db'
import { attempts, chessProgress, puzzles } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure'
import { EMPTY_CHESS_PROGRESS, type ChessProgress } from '@/lib/progress'

export async function readProgress(userId: string): Promise<ChessProgress> {
  await ensureSchema()
  const [record] = await db.select().from(chessProgress).where(eq(chessProgress.userId, userId)).limit(1)
  if (!record) return EMPTY_CHESS_PROGRESS
  return {
    completedLessons: record.completedLessons,
    accuracy: record.accuracy,
    attempts: record.attempts,
    correctMoves: record.correctMoves,
    solvedExercises: record.solvedExercises,
    completedChapters: record.completedChapters,
    completedLessonIds: record.completedLessonIds,
  }
}

async function writeProgress(userId: string, lessonId: string | null, correct: boolean | null) {
  const rows = await db.select().from(attempts).where(eq(attempts.userId, userId))
  const [stored] = await db.select().from(chessProgress).where(eq(chessProgress.userId, userId)).limit(1)
  const solvedLessons = rows.filter((row) => row.correct && row.lessonId).map((row) => row.lessonId as string)
  const marked = new Set([...(stored?.completedLessonIds ?? []), ...solvedLessons])
  if (lessonId && correct) marked.add(lessonId)
  const completedLessonIds = [...marked]
  const attemptCount = rows.length
  const correctMoves = rows.filter((row) => row.correct).length
  const next = {
    userId,
    attempts: attemptCount,
    correctMoves,
    accuracy: attemptCount === 0 ? 0 : Math.round((correctMoves / attemptCount) * 100),
    completedLessons: completedLessonIds.length,
    completedChapters: completedLessonIds,
    completedLessonIds,
    solvedExercises: correctMoves,
    updatedAt: new Date(),
  }
  await db.insert(chessProgress).values(next).onConflictDoUpdate({
    target: chessProgress.userId,
    set: next,
  })
  return readProgress(userId)
}

export async function markLessonComplete(userId: string, lessonId: string) {
  if (!/^[a-z0-9-]{1,80}$/i.test(lessonId)) throw new Error('Invalid lesson.')
  const known = builtinLessons.some((lesson) => lesson.summary.id === lessonId)
  if (!known) {
    const { lessons } = await import('@/lib/db/schema')
    const [owned] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1)
    if (!owned || owned.userId !== userId) throw new Error('Invalid lesson.')
  }
  return writeProgress(userId, lessonId, true)
}

export async function gradeAndStore(input: { userId: string; fen: string; san: string; puzzleId?: string | null; lessonId?: string | null }) {
  await ensureSchema()
  let solution: string[] | null = null
  if (input.puzzleId) {
    const [puzzle] = await db.select().from(puzzles).where(eq(puzzles.id, input.puzzleId)).limit(1)
    if (!puzzle || puzzle.userId !== input.userId || !puzzle.verified) throw new Error('That exercise is not verified.')
    solution = puzzle.solution as string[]
  } else {
    const authored = builtinLessons.find((lesson) => lesson.puzzle && lesson.puzzle.fen.split(' ').slice(0, 4).join(' ') === input.fen.split(' ').slice(0, 4).join(' '))
    solution = authored?.puzzle?.solution ?? null
  }
  if (!solution?.length) throw new Error('No verified exercise for this position.')
  const result = gradeMove(input.fen, input.san, solution)
  if (result === 'illegal') throw new Error('That move is not legal.')
  await db.insert(attempts).values({
    id: crypto.randomUUID(),
    userId: input.userId,
    lessonId: input.lessonId ?? null,
    puzzleId: input.puzzleId ?? null,
    san: input.san,
    correct: result === 'correct',
  })
  const progress = await writeProgress(input.userId, input.lessonId ?? null, result === 'correct')
  return { result, progress }
}
