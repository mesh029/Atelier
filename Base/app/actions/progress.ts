'use server'

import { eq } from 'drizzle-orm'
import { Chess } from 'chess.js'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { chessProgress } from '@/lib/db/schema'
import { EMPTY_CHESS_PROGRESS, type ChessProgress } from '@/lib/progress'

const CHAPTER_IDS = ['italian', 'principles', 'tactics'] as const
export type ProgressEvent =
  | { type: 'attempt'; move: string }
  | { type: 'exerciseSolved'; move: string }
  | { type: 'lessonComplete'; lessonId: string; chapterId: (typeof CHAPTER_IDS)[number] }

async function currentUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Sign in to save your chess progress.')
  return session.user.id
}

export async function recordChessProgress(event: ProgressEvent): Promise<ChessProgress> {
  const userId = await currentUserId()
  if (!event || typeof event !== 'object' || !['attempt', 'exerciseSolved', 'lessonComplete'].includes(event.type)) {
    throw new Error('Invalid progress update.')
  }
  if (event.type === 'attempt' || event.type === 'exerciseSolved') {
    if (typeof event.move !== 'string' || event.move.length > 12) throw new Error('Invalid move result.')
    const puzzle = new Chess()
    let played: ReturnType<Chess['move']> | null = null
    try {
      played = puzzle.move(event.move)
    } catch {
      played = null
    }
    const isSolution = played?.san === 'e4'
    // The server confirms the exercise line instead of trusting a client-supplied score.
    if (!played || (event.type === 'exerciseSolved' && !isSolution) || (event.type === 'attempt' && isSolution)) {
      throw new Error('Invalid move result.')
    }
  }
  if (
    event.type === 'lessonComplete' &&
    (!['italian', 'principles', 'tactics'].includes(event.chapterId) ||
      !/^[a-z0-9-]{1,60}$/.test(event.lessonId))
  ) {
    throw new Error('Invalid lesson.')
  }

  const [stored] = await db
    .select()
    .from(chessProgress)
    .where(eq(chessProgress.userId, userId))
    .limit(1)

  const current = stored ?? { ...EMPTY_CHESS_PROGRESS }
  const attempts = current.attempts + (event.type === 'attempt' || event.type === 'exerciseSolved' ? 1 : 0)
  const correctMoves = current.correctMoves + (event.type === 'exerciseSolved' ? 1 : 0)
  const completedLessonIds = event.type === 'lessonComplete'
    ? Array.from(new Set([...current.completedLessonIds, event.lessonId]))
    : current.completedLessonIds
  const completedChapters = event.type === 'lessonComplete'
    ? Array.from(new Set([...current.completedChapters, event.chapterId]))
    : current.completedChapters
  const next = {
    userId,
    attempts,
    correctMoves,
    accuracy: attempts === 0 ? 0 : Math.round((correctMoves / attempts) * 100),
    completedLessons: completedLessonIds.length,
    completedChapters,
    completedLessonIds,
    solvedExercises: current.solvedExercises + (event.type === 'exerciseSolved' ? 1 : 0),
    updatedAt: new Date(),
  }

  await db
    .insert(chessProgress)
    .values(next)
    .onConflictDoUpdate({
      target: chessProgress.userId,
      set: {
        attempts: next.attempts,
        correctMoves: next.correctMoves,
        accuracy: next.accuracy,
        completedLessons: next.completedLessons,
        completedChapters: next.completedChapters,
        completedLessonIds: next.completedLessonIds,
        solvedExercises: next.solvedExercises,
        updatedAt: next.updatedAt,
      },
    })

  return {
    completedLessons: next.completedLessons,
    accuracy: next.accuracy,
    attempts: next.attempts,
    correctMoves: next.correctMoves,
    solvedExercises: next.solvedExercises,
    completedChapters: next.completedChapters,
    completedLessonIds: next.completedLessonIds,
  }
}
